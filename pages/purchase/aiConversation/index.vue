<template>
  <view class="page">
    <workbench-reminder />
    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer"><uni-icons type="bars" size="22" color="#334155" /></button>
      <view class="chat-title-wrap">
        <text class="chat-title">采购人员 AI 对话</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话 · 采购任务、询价报价和订单跟进</text>
      </view>
      <button class="icon-btn" @click="startNewChat"><uni-icons type="plusempty" size="18" color="#2563eb" /></button>
    </view>

    <scroll-view class="message-scroll" scroll-y :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="message-content-inner">
        <view class="intro-panel">
          <text class="entry-badge">{{ entryBadgeText }}</text>
          <text class="intro-title">{{ introTitle }}</text>
          <text class="intro-desc">{{ introDesc }}</text>
        </view>

        <view v-if="currentMode === 'chat' && !sessionId && !messages.length && !loading" class="new-chat-panel">
          <view class="new-chat-head">
            <view class="workbench-head-icon"><uni-icons type="plusempty" size="16" color="#2563eb" /></view>
            <view>
              <text class="new-chat-title">新对话</text>
              <text class="new-chat-subtitle">先输入问题或选择常用入口，发送后自动创建采购人员 AI 会话。</text>
            </view>
          </view>
          <view class="new-chat-actions">
            <button v-for="item in newChatQuickPrompts" :key="item.prompt" class="new-chat-action" @click="fillNewChatPrompt(item.prompt)">
              <text>{{ item.title }}</text>
              <text>{{ item.desc }}</text>
            </button>
          </view>
        </view>

        <view v-if="currentMode === 'resident'" class="workbench-panel task-queue-panel">
          <view class="workbench-head">
            <view class="purchase-todo-head-main">
              <view class="workbench-head-icon"><uni-icons type="checkbox" size="15" color="#2563eb" /></view>
              <view>
                <text class="workbench-title">当前待办任务</text>
                <text class="workbench-subtitle">{{ taskQueueSubtitle }}</text>
              </view>
            </view>
            <button class="workbench-refresh" :disabled="taskQueueLoading" @click="loadAgentTasks"><uni-icons type="refreshempty" size="15" color="#334155" /></button>
          </view>
          <view v-if="taskQueueSummary.total > 0" class="task-stats">
            <view><text>待处理</text><text>{{ taskQueueSummary.pending }}</text></view>
            <view><text>处理中</text><text>{{ taskQueueSummary.inProgress }}</text></view>
            <view><text>外部等待</text><text>{{ taskQueueSummary.waitingExternal }}</text></view>
          </view>
          <view v-if="taskQueueError" class="task-state error">
            <uni-icons type="info" size="16" color="#dc2626" />
            <view>
              <text>待办任务读取失败</text>
              <text>{{ taskQueueError }}</text>
            </view>
          </view>
          <view v-else-if="!taskQueueLoading && taskQueueSummary.total === 0" class="task-state">
            <uni-icons type="checkbox" size="16" color="#64748b" />
            <view>
              <text>暂无待办任务</text>
              <text>当前筛选条件下没有待办任务：role_key=purchase_user</text>
            </view>
          </view>
          <view v-else class="task-card-list">
            <view v-for="task in activeAgentTasks" :key="task.id" class="agent-task-card">
              <view class="agent-task-head">
                <view>
                  <text class="agent-task-title">{{ agentTaskTitle(task) }}</text>
                  <text class="agent-task-subtitle">{{ agentTaskSubtitle(task) }}</text>
                </view>
                <text :class="['status-pill', agentTaskStatusTone(task.status)]">{{ agentTaskStatusLabel(task.status) }}</text>
              </view>
              <view class="agent-task-grid">
                <view><text>类型</text><text>{{ agentTaskTypeLabel(task) }}</text></view>
                <view><text>来源</text><text>{{ agentTaskSource(task) }}</text></view>
                <view><text>负责人</text><text>{{ agentTaskAssignee(task) }}</text></view>
                <view><text>更新时间</text><text>{{ formatTaskDateTime(task.updated_at || task.updatedAt || task.created_at || task.createdAt) }}</text></view>
              </view>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'resident'" class="workbench-panel purchase-todo-panel">
          <view class="workbench-head">
            <view class="purchase-todo-head-main">
              <view class="workbench-head-icon"><uni-icons type="compose" size="15" color="#2563eb" /></view>
              <view>
                <text class="workbench-title">{{ purchaseTodoPanelTitle }}</text>
                <text class="workbench-subtitle">{{ purchaseTodoPanelSubtitle }}</text>
              </view>
            </view>
            <button class="workbench-refresh" :disabled="busy" @click="refreshResidentTodo"><uni-icons type="refreshempty" size="15" color="#334155" /></button>
          </view>
          <view v-if="purchaseWorkbenchError" class="purchase-error-box">
            <text>{{ purchaseWorkbenchError }}</text>
          </view>
          <view v-if="!workbenchDisplayItems.length" class="purchase-empty-box">
            <text>{{ purchaseWorkbenchLoading || loading ? '订单数据同步中，请稍候。' : '当前还没有可展示的订单、采购任务或报价。' }}</text>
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
                <view v-for="designOrder in project.designOrders" :key="designOrder.id" class="workbench-design-order">
                  <view class="workbench-node design-order" @click="toggleWorkbenchDesignOrder(designOrder.id)">
                    <view class="node-main">
                      <uni-icons :type="isWorkbenchDesignOrderExpanded(designOrder.id) ? 'down' : 'right'" size="14" color="#64748b" />
                      <text class="node-title">{{ designOrder.label }}</text>
                      <text v-for="tag in designOrder.materialTags" :key="tag" class="material-tag">{{ tag }}</text>
                    </view>
                    <view class="node-side">
                      <text>{{ designOrder.progressLabel }}</text>
                      <text :class="['status-pill', designOrder.tone]">{{ designOrder.statusLabel }}</text>
                    </view>
                  </view>
                  <template v-if="isWorkbenchDesignOrderExpanded(designOrder.id)">
                    <view v-for="order in designOrder.orders" :key="order.id" class="workbench-order">
                      <view class="workbench-node order" @click="toggleWorkbenchOrder(order.id)">
                        <view class="node-main">
                          <uni-icons :type="isWorkbenchOrderExpanded(order.id) ? 'down' : 'right'" size="14" color="#64748b" />
                          <text class="node-title">{{ order.label }}</text>
                          <text v-for="tag in order.materialTags" :key="tag" class="material-tag">{{ tag }}</text>
                        </view>
                        <view class="node-side">
                          <text>{{ order.progressLabel }}</text>
                          <text :class="['status-pill', order.tone]">{{ order.statusLabel }}</text>
                          <button v-if="order.canCompare" class="mini-action-btn" :disabled="busy" @click.stop="submitOrderCompare(order)">
                            <uni-icons type="checkbox" size="13" color="#1d4ed8" />
                            <text>比价</text>
                          </button>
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
                              <view class="supplier-action-cell">
                                <button v-if="supplier.quoteNotification || supplier.hasQuote" class="plain-action mini" @click.stop="openSupplierQuoteDetail(supplier)">查看明细</button>
                                <button v-else-if="supplier.canSendInquiry" class="plain-action mini" :disabled="busy" @click.stop="sendSupplierInquiry(order, supplier)">询价</button>
                                <button v-else-if="supplier.canRemindQuote" class="plain-action mini" :disabled="busy" @click.stop="remindSupplierQuote(order, supplier)">提醒报价</button>
                                <button v-if="supplier.canFollowup" class="plain-action mini" :disabled="busy" @click.stop="followupSupplierOrder(order, supplier)">跟单</button>
                                <button v-if="supplier.canFollowup" class="plain-action mini danger" :disabled="busy" @click.stop="reportSupplierException(order, supplier)">异常上报</button>
                                <text v-if="!supplier.canFollowup && !supplier.canSendInquiry && !supplier.canRemindQuote && !supplier.quoteNotification && !supplier.hasQuote" class="supplier-placeholder">{{ supplier.actionLabel || '-' }}</text>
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
                            <view class="group-actions">
                              <button class="plain-action mini" @click.stop="openWorkbenchGroupDetail(group)">明细</button>
                              <button class="plain-action mini" :disabled="busy" @click.stop="analyzeWorkbenchGroup(group.item)">分析</button>
                              <button class="primary-action compact-action" :disabled="busy" @click.stop="handleWorkbenchPrimary(group.item)">{{ group.actionLabel }}</button>
                            </view>
                          </view>
                        </template>
                        <view v-if="orderMaterialRows(order).length" class="supplier-material-list order-material-list">
                          <view class="supplier-material-head">
                            <text>物料</text>
                            <text>总数</text>
                            <text>已发</text>
                            <text>已入</text>
                          </view>
                          <view v-for="(material, materialIndex) in orderMaterialRows(order)" :key="`${order.id}-material-${materialIndex}`" class="supplier-material-row">
                            <view>
                              <text>{{ material.name }}</text>
                              <text>{{ material.meta }}</text>
                              <text :class="['material-status-chip', material.statusTone]">{{ material.statusLabel }}</text>
                              <view v-if="material.previewUrl || material.downloadUrl" class="material-drawing-actions">
                                <button v-if="material.previewUrl" class="plain-action mini" @click.stop="previewQuoteDrawing(material)">预览</button>
                                <button v-if="material.downloadUrl" class="plain-action mini" @click.stop="downloadQuoteDrawing(material)">下载</button>
                              </view>
                            </view>
                            <text>{{ material.total }}</text>
                            <text>{{ material.delivered }}</text>
                            <text>{{ material.inbound }}</text>
                          </view>
                        </view>
                      </template>
                    </view>
                  </template>
                </view>
              </template>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'orderCenter'" class="workbench-panel purchase-todo-panel">
          <view class="workbench-head">
            <view class="purchase-todo-head-main">
              <view class="workbench-head-icon"><uni-icons type="list" size="15" color="#2563eb" /></view>
              <view>
                <text class="workbench-title">订单流程追踪</text>
                <text class="workbench-subtitle">{{ orderTraceSummary.title }}</text>
              </view>
            </view>
            <button class="workbench-refresh" :disabled="busy" @click="refreshWorkbench"><uni-icons type="refreshempty" size="15" color="#334155" /></button>
          </view>
          <view v-if="orderTraceError" class="purchase-error-box">
            <text>{{ orderTraceError }}</text>
          </view>
          <view class="order-center-toolbar">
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
          </view>
          <view v-if="!orderTraceError && !orderTraceGroups.length" class="purchase-empty-box">
            <text>{{ orderTraceLoading ? '正在加载订单中心' : (orderTraceQuery ? '未找到匹配订单' : orderTraceSummary.emptyText) }}</text>
          </view>
          <view v-if="orderTraceGroups.length" class="order-trace-workspace">
            <view class="order-trace-groups">
              <view v-for="group in orderTraceGroups" :key="group.key" class="order-trace-group">
                <view class="order-trace-group-head" @click="toggleOrderTraceGroup(group.key)">
                  <uni-icons :type="isOrderTraceGroupExpanded(group.key) ? 'down' : 'right'" size="14" color="#64748b" />
                  <text>{{ group.label }}</text>
                  <text>{{ group.total }} 条流程</text>
                </view>
                <view v-if="isOrderTraceGroupExpanded(group.key)" class="order-trace-party-list">
                  <view v-for="party in group.partyGroups" :key="party.key" class="order-trace-party">
                    <view class="order-trace-party-head">
                      <text>{{ party.label }}</text>
                      <text>{{ party.items.length }} 条流程</text>
                    </view>
                    <view v-for="trace in party.items" :key="trace.trace_key" :class="['order-trace-row', selectedOrderTrace?.trace_key === trace.trace_key ? 'active' : '']" @click="selectOrderTrace(trace.trace_key)">
                      <view>
                        <text class="order-trace-row-title">{{ traceDocumentDisplay(trace).title }}</text>
                        <text class="order-trace-row-subtitle">{{ traceDocumentDisplay(trace).typeLabel }}{{ traceDocumentDisplay(trace).secondaryText ? ' / ' + traceDocumentDisplay(trace).secondaryText : '' }}</text>
                      </view>
                      <view>
                        <text class="order-trace-row-stage">{{ stageLabel(trace.current_stage) }}</text>
                        <text :class="['order-trace-row-status', traceDisplayState(trace).actionKind]">{{ traceDisplayState(trace).statusLabel }}</text>
                      </view>
                      <text class="order-trace-row-next">{{ traceDisplayState(trace).actionText }}</text>
                    </view>
                  </view>
                </view>
              </view>
            </view>
            <view v-if="selectedOrderTrace" class="order-trace-detail">
              <view class="order-trace-detail-title">
                <text>{{ traceDocumentDisplay(selectedOrderTrace).typeLabel }}</text>
                <text>{{ traceDocumentDisplay(selectedOrderTrace).title }}</text>
                <text>{{ traceDisplayState(selectedOrderTrace).actionText }}</text>
              </view>
              <view class="order-trace-detail-grid">
                <view v-for="item in traceIdentifierItems(selectedOrderTrace)" :key="item.key">
                  <text>{{ item.label }}</text>
                  <text>{{ item.value }}</text>
                </view>
              </view>
              <view class="order-trace-history">
                <text class="order-trace-history-title">最近记录</text>
                <view v-if="traceDetailTimelineItems(traceEvents(selectedOrderTrace)).length">
                  <view v-for="event in traceDetailTimelineItems(traceEvents(selectedOrderTrace))" :key="event.id" class="order-trace-history-row">
                    <view>
                      <text>{{ event.label }}</text>
                      <text>{{ event.actionText || '-' }}</text>
                    </view>
                    <text>{{ formatTraceTime(event.occurredAt) }}</text>
                  </view>
                </view>
                <text v-else class="order-trace-empty-text">暂无进度记录</text>
              </view>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'chat' && loading && !messages.length" class="empty-state"><text>加载采购人员 AI 对话中...</text></view>
        <view v-for="(message, index) in chatMessages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
          <view class="avatar"><text>{{ message.role === 'user' ? '采' : 'AI' }}</text></view>
          <view class="bubble-wrap">
            <view class="message-meta"><text>{{ message.role === 'user' ? '采购人员' : '采购助手' }}</text><text>{{ formatTime(message.createdAt) }}</text></view>
            <view v-if="message.content && !shouldMergeContentIntoInteraction(message)" class="bubble"><text class="message-content">{{ message.content }}</text></view>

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
                  <text v-if="shouldMergeContentIntoInteraction(message)" class="interaction-message">{{ message.content }}</text>
                  <text v-if="interactionMessage(message.interaction)" class="interaction-message">{{ interactionMessage(message.interaction) }}</text>
                </view>
                <text class="interaction-risk">{{ interactionRiskLabel(message.interaction) }}</text>
              </view>
              <view v-if="interactionFormFields(message.interaction).length" class="interaction-form-grid">
                <view
                  v-for="field in interactionFormFields(message.interaction)"
                  :key="field.name"
                  :class="['interaction-form-field', field.multiline ? 'wide' : '']"
                >
                  <text>{{ field.label }}</text>
                  <textarea
                    v-if="field.multiline"
                    :value="interactionDraftValue(message, field)"
                    class="interaction-form-control textarea"
                    auto-height
                    :maxlength="-1"
                    :show-confirm-bar="false"
                    @input="updateInteractionDraftValue(message, field, $event.detail.value)"
                  />
                  <picker
                    v-else-if="field.selectable"
                    :range="field.options"
                    range-key="label"
                    :value="interactionPickerIndex(message, field)"
                    @change="updateInteractionPickerValue(message, field, $event.detail.value)"
                  >
                    <view class="interaction-form-control select">
                      <text>{{ interactionDraftDisplayValue(message, field) }}</text>
                      <uni-icons type="down" size="13" color="#64748b" />
                    </view>
                  </picker>
                  <input
                    v-else
                    :value="interactionDraftValue(message, field)"
                    :class="['interaction-form-control', field.type]"
                    @input="updateInteractionDraftValue(message, field, $event.detail.value)"
                  />
                </view>
              </view>
              <view v-else-if="interactionSummaryItems(message.interaction).length" class="interaction-summary">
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
              <view v-if="interactionSubmitLabel(message.interaction)" class="interaction-submit-row">
                <button class="interaction-submit-btn" :disabled="workflowSubmitting" @click="submitInteractionCard(message)">{{ interactionSubmitLabel(message.interaction) }}</button>
              </view>
              <text class="interaction-foot">该确认项已单独展示，请按提示在 ERP 或当前业务页面继续处理。</text>
            </view>
          </view>
        </view>
        <view v-if="currentMode === 'chat' && isAwaitingAiReply" class="message-row is-assistant typing-row">
          <view class="avatar"><text>AI</text></view>
          <view class="bubble-wrap">
            <view class="message-meta"><text>采购助手</text><text>正在回复</text></view>
            <view class="bubble typing-bubble"><view class="typing-dots"><view class="typing-dot"></view><view class="typing-dot"></view><view class="typing-dot"></view></view></view>
          </view>
        </view>
        <view id="message-bottom" class="bottom-anchor"></view>
      </view>
    </scroll-view>

    <view v-if="currentMode === 'chat'" class="input-bar">
      <view class="textbox">
        <textarea v-model="inputText" class="message-input" auto-height :adjust-position="false" maxlength="-1" :show-confirm-bar="false" confirm-type="send" placeholder="可查询采购待办、报价、询价或跟单状态..." placeholder-class="message-input-placeholder" />
      </view>
      <button class="send-btn" :disabled="busy || !inputText.trim()" @click="sendMessage">{{ sending ? '发送中' : '发送' }}</button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">采购人员AI对话</text>
          <button class="icon-btn" @click="closeSessionDrawer"><uni-icons type="closeempty" size="19" color="#64748b" /></button>
        </view>
        <view class="drawer-nav">
          <button :class="currentMode === 'orderCenter' ? 'drawer-link active' : 'drawer-link'" @click="openOrderCenter"><uni-icons type="list" size="17" color="#334155" /><text>订单中心</text></button>
          <button :class="currentMode === 'resident' ? 'drawer-link active' : 'drawer-link'" @click="openResidentSession"><uni-icons type="checkbox" size="17" color="#334155" /><text>待办事项</text></button>
          <button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat"><uni-icons type="plusempty" size="17" color="#334155" /><text>新对话</text></button>
        </view>
        <view class="drawer-section">
          <view class="drawer-section-title"><uni-icons type="chatbubble" size="17" color="#64748b" /><text>历史记录</text></view>
          <scroll-view class="session-scroll" scroll-y :show-scrollbar="true">
            <view v-if="sessionHistoryError" class="session-empty">{{ sessionHistoryError }}</view>
            <view v-else-if="sessionHistoryLoading && !localSessions.length" class="session-empty">正在加载历史会话...</view>
            <view v-else-if="!localSessions.length" class="session-empty">暂无历史会话</view>
            <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
              <text class="session-group-label">{{ group.label }}</text>
              <view v-for="item in group.sessions" :key="item.sessionId" :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'" @click="openHistorySession(item)">
                <view class="session-item-main">
                  <text class="session-title">{{ item.title || '采购人员对话' }}</text>
                  <text v-if="isArchivedHistorySession(item)" class="session-pill">归档</text>
                </view>
                <view class="session-item-meta">
                  <view v-if="item.hasUnread && !(sessionId === item.sessionId && currentMode === 'chat')" class="session-unread-dot"></view>
                  <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
                </view>
              </view>
            </view>
            <button v-if="historyHiddenCount > 0 || historyExpanded" class="session-history-toggle" @click="toggleHistoryExpanded">
              {{ historyToggleText }}
            </button>
          </scroll-view>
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
            <view v-if="popupMode === 'split'" class="split-task-panel">
              <view class="split-task-summary">
                <text>选择每个固定分组的收货地区后提交，系统会按 ERP 规则自动进入询价或已有价直采派单。</text>
                <view class="split-task-metrics">
                  <view v-for="metric in splitPopupMetrics" :key="metric.label">
                    <text>{{ metric.label }}</text>
                    <text>{{ metric.value }}</text>
                  </view>
                </view>
              </view>
              <view class="split-task-group-list">
                <view v-for="(group, index) in splitPopupGroups" :key="group.key" class="split-task-group">
                  <view class="split-task-group-head" @click="togglePopupSplitGroup(group.key)">
                    <view class="split-task-group-title">
                      <uni-icons :type="isPopupSplitGroupExpanded(group.key) ? 'down' : 'right'" size="15" color="#64748b" />
                      <view>
                        <text>{{ group.name }}</text>
                        <text>{{ group.details.length }} 条明细 · {{ group.supplierCount ? `${group.supplierCount} 家候选供应商` : '暂无候选供应商' }}</text>
                      </view>
                    </view>
                  </view>
                  <view class="split-site-toggle">
                    <button
                      v-for="site in normalizedReceiveSites()"
                      :key="`${group.key}-${site.value}`"
                      :class="selectedPopupReceiveSite(group.key) === site.value ? 'site-option active' : 'site-option'"
                      :disabled="splitPopupPublished"
                      @click="selectPopupReceiveSite(group.key, site.value)"
                    >
                      {{ site.label || site.receiveSiteName }}
                    </button>
                  </view>
                  <view v-if="isPopupSplitGroupExpanded(group.key)" class="split-detail-table">
                    <view class="split-detail-row header">
                      <text>序号</text>
                      <text>名称</text>
                      <text>规格</text>
                      <text>数量</text>
                      <text>备注</text>
                    </view>
                    <view v-for="(detail, detailIndex) in group.details" :key="`${group.key}-${detailIndex}`" class="split-detail-row">
                      <text>{{ detailIndex + 1 }}</text>
                      <text>{{ splitDetailName(detail) }}</text>
                      <text>{{ splitDetailSpec(detail) }}</text>
                      <text>{{ splitDetailQuantity(detail) }}</text>
                      <text>{{ splitDetailRemark(detail, group) }}</text>
                    </view>
                    <text v-if="!group.details.length" class="preview-empty compact">当前分组暂无明细。</text>
                  </view>
                </view>
              </view>
            </view>
            <view v-else-if="popupMode === 'quoteApproval'" class="quote-approval-panel">
              <view class="quote-summary-grid">
                <view v-for="item in quoteApprovalSummary" :key="item.label">
                  <text>{{ item.label }}</text>
                  <text>{{ item.value }}</text>
                </view>
              </view>
              <view class="quote-mobile-list">
                <view v-for="(line, index) in quoteApprovalLines" :key="`quote-line-${index}`" class="quote-mobile-card">
                  <view class="quote-mobile-card-head">
                    <text>{{ index + 1 }}</text>
                    <text>{{ line.materialName }}</text>
                  </view>
                  <view v-if="line.previewUrl || line.downloadUrl" class="drawing-action-row">
                    <button v-if="line.previewUrl" class="plain-action mini" @click="previewQuoteDrawing(line)">预览</button>
                    <button v-if="line.downloadUrl" class="plain-action mini" @click="downloadQuoteDrawing(line)">下载</button>
                  </view>
                  <view class="quote-mobile-grid">
                    <view><text>规格</text><text>{{ line.specification }}</text></view>
                    <view><text>数量</text><text>{{ line.quantity }}</text></view>
                    <view><text>报价</text><text>{{ line.quotedPrice }}</text></view>
                  </view>
                </view>
              </view>
              <view v-if="quoteApprovalCanSubmit" class="price-approval-panel">
                <view class="price-approval-head">
                  <text>五金报价审批</text>
                  <text>{{ quoteApprovalReason }}</text>
                </view>
                <view class="price-approval-field">
                  <text>报价供应商</text>
                  <text>{{ quoteApprovalSupplier }}</text>
                </view>
                <view class="approval-mobile-list">
                  <view v-for="(line, index) in quoteApprovalLines" :key="`approval-line-${index}`" class="approval-mobile-card">
                    <view class="quote-mobile-card-head">
                      <text>{{ index + 1 }}</text>
                      <text>{{ line.materialName }}</text>
                    </view>
                    <view v-if="line.previewUrl || line.downloadUrl" class="drawing-action-row">
                      <button v-if="line.previewUrl" class="plain-action mini" @click="previewQuoteDrawing(line)">预览</button>
                      <button v-if="line.downloadUrl" class="plain-action mini" @click="downloadQuoteDrawing(line)">下载</button>
                    </view>
                    <view class="quote-mobile-grid">
                      <view><text>规格</text><text>{{ line.specification }}</text></view>
                      <view><text>数量</text><text>{{ line.quantity }}</text></view>
                      <view><text>报价参考</text><text>{{ line.quotedPrice }}</text></view>
                      <view><text>最低单价</text><text>{{ line.lowestUnitPrice }}</text></view>
                      <view class="wide"><text>最低供应商</text><text>{{ line.lowestSupplierName }}</text></view>
                    </view>
                    <view class="approval-mobile-input">
                      <text>审批单价</text>
                      <input v-model="line.approvalUnitPrice" class="approval-price-input" type="number" />
                    </view>
                  </view>
                </view>
                <view class="price-approval-field">
                  <text>备注</text>
                  <textarea v-model="quoteApprovalRemark" class="approval-remark-input" auto-height :show-confirm-bar="false" />
                </view>
              </view>
            </view>
            <template v-else>
              <view v-for="(row, index) in popupRows" :key="`detail-${index}`" class="detail-line"><text>{{ row.title }}</text><text>{{ row.subtitle }}</text></view>
              <text v-if="!popupRows.length" class="preview-empty">暂无明细</text>
            </template>
          </view>
        </scroll-view>
        <view v-if="popupActions.length" class="popup-actions">
          <button
            v-for="action in popupActions"
            :key="action.key"
            :class="action.primary ? 'primary-action popup-action' : 'plain-action popup-action'"
            :disabled="busy || popupActionDisabled(action)"
            @click="runPopupAction(action)"
          >
            {{ action.label }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="drawingPreviewPopup" type="center" background-color="transparent">
      <view class="drawing-preview-popup">
        <view class="drawing-preview-head">
          <view>
            <text class="drawing-preview-title">{{ drawingPreviewTitle }}</text>
            <text class="drawing-preview-subtitle">{{ drawingPreviewSubtitle }}</text>
          </view>
          <button class="popup-close" @click="closeDrawingPreview"><uni-icons type="closeempty" size="20" color="#64748b" /></button>
        </view>
        <view class="drawing-preview-body">
          <image
            v-if="drawingPreviewImageUrl"
            :src="drawingPreviewImageUrl"
            class="drawing-preview-image"
            mode="aspectFit"
            @click="openDrawingPreviewImage"
          />
          <view v-else class="drawing-preview-loading">
            <text>{{ drawingPreviewLoading ? '图纸加载中...' : '暂无可预览图纸' }}</text>
          </view>
        </view>
      </view>
    </uni-popup>

  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS, CAIGOU_API_URL, STORAGE_KEY_TOKEN, STORAGE_KEY_USER_INFO } from '../../../constants/app'
import { purchaseAiWorkbenchApi } from '../../../api/purchase/aiWorkbench'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const sessionId = ref('')
const residentSessionId = ref('')
const currentMode = ref('chat')
const sessionState = ref({})
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const workflowSubmitting = ref(false)
const initialized = ref(false)
const userInfo = ref({})
const purchaseWorkbenchOpen = ref(true)
const purchaseWorkbenchOrders = ref([])
const purchaseWorkbenchLoading = ref(false)
const purchaseWorkbenchError = ref('')
const orderTraceRows = ref([])
const orderTraceLoading = ref(false)
const orderTraceError = ref('')
const orderTraceQuery = ref('')
const orderTraceQueryDraft = ref('')
const orderTraceView = ref('all')
const orderTraceShipmentStatus = ref('all')
const selectedOrderTraceKey = ref('')
const expandedOrderTraceGroups = ref({})
const expandedWorkbenchProjects = ref({})
const expandedWorkbenchDesignOrders = ref({})
const expandedWorkbenchOrders = ref({})
const scrollIntoView = ref('')
const localSessions = ref([])
const sessionHistoryLoading = ref(false)
const sessionHistoryError = ref('')
const historyExpanded = ref(false)
const sessionDrawer = ref(null)
const detailPopup = ref(null)
const popupTitle = ref('明细')
const popupSubtitle = ref('')
const popupRows = ref([])
const popupActions = ref([])
const popupMode = ref('detail')
const popupTaskItem = ref(null)
const drawingPreviewPopup = ref(null)
const drawingPreviewImageUrl = ref('')
const drawingPreviewTitle = ref('图纸预览')
const drawingPreviewSubtitle = ref('')
const drawingPreviewLoading = ref(false)
const quoteApprovalSummary = ref([])
const quoteApprovalLines = ref([])
const quoteApprovalSupplier = ref('')
const quoteApprovalReason = ref('')
const quoteApprovalRemark = ref('')
const quoteApprovalCanSubmit = ref(false)
const popupExpandedGroups = ref({})
const popupGroupReceiveSites = ref({})
const roleQueueSummary = ref(null)
const agentTasks = ref([])
const taskQueueLoading = ref(false)
const taskQueueError = ref('')
const buyerReceiveSites = ref([])
const interactionDrafts = ref({})
const STORAGE_KEY = 'purchase_user_ai_conversation_sessions'
const SESSION_DISPLAY_LIMIT = 10
const newChatQuickPrompts = [
  { title: '查询采购待办', desc: '汇总当前采购任务', prompt: '请汇总我当前需要处理的采购待办，并按紧急程度排序。' },
  { title: '跟进订单', desc: '查看供应商接单发货', prompt: '请帮我查看当前需要跟进的供应商接单和发货异常。' },
  { title: '报价分析', desc: '整理询价报价状态', prompt: '请分析当前询价和报价进度，指出需要催办的供应商。' },
  { title: '订单流程', desc: '追踪订单状态', prompt: '请按模具号和订单号汇总当前采购订单流程状态。' }
]

const busy = computed(() => sending.value || workflowSubmitting.value || loading.value || orderTraceLoading.value)
const priceApprovalReady = computed(() => {
  if (!quoteApprovalCanSubmit.value) return false
  const rows = getArray(quoteApprovalLines.value)
  if (!rows.length) return false
  return rows.every((line) => {
    const value = String(line.approvalUnitPrice ?? '').trim()
    return value !== '' && Number.isFinite(Number(value)) && Number(value) > 0
  })
})
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const chatMessages = computed(() => currentMode.value === 'chat' ? messages.value : [])
const quoteItems = computed(() => getArray(sessionState.value.buyer_quote_notifications).map(quoteToItem).filter(Boolean))
const workbenchItems = computed(() => getArray(sessionState.value.buyer_procurement_tasks).map(taskToWorkbenchItem).filter(Boolean))
const purchaseOrderItems = computed(() => purchaseWorkbenchOrders.value.map(orderToWorkbenchItem).filter(Boolean))
const workbenchDisplayItems = computed(() => mergeWorkbenchItems(workbenchItems.value, purchaseOrderItems.value))
const workbenchProjects = computed(() => buildWorkbenchProjects(workbenchDisplayItems.value))
const supplierReplyItems = computed(() => getArray(sessionState.value.buyer_supplier_reply_notifications).map(supplierReplyToItem).filter(Boolean))
const supplierOrderItems = computed(() => getArray(sessionState.value.buyer_supplier_order_notifications).map(supplierOrderToItem).filter(Boolean))
const activeAgentTasks = computed(() => agentTasks.value.filter((task) => ['pending', 'in_progress', 'waiting_external'].includes(compactText(task.status))))
const taskQueueSummary = computed(() => activeAgentTasks.value.reduce((summary, task) => {
  const status = compactText(task.status)
  summary.total += 1
  if (status === 'pending') summary.pending += 1
  else if (status === 'in_progress') summary.inProgress += 1
  else if (status === 'waiting_external') summary.waitingExternal += 1
  return summary
}, { total: 0, pending: 0, inProgress: 0, waitingExternal: 0 }))
const taskQueueSubtitle = computed(() => {
  if (taskQueueLoading.value) return '正在读取'
  return taskQueueSummary.value.total > 0 ? `${taskQueueSummary.value.total} 项需要处理` : '没有需要处理的任务卡'
})
const workbenchOrders = computed(() => workbenchProjects.value.flatMap((project) => project.designOrders).flatMap((designOrder) => designOrder.orders))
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
const orderTraceViewIndex = computed(() => Math.max(orderTraceViewOptions.findIndex((item) => item.value === orderTraceView.value), 0))
const orderTraceShipmentIndex = computed(() => Math.max(orderTraceShipmentOptions.findIndex((item) => item.value === orderTraceShipmentStatus.value), 0))
const orderTraceGroups = computed(() => groupOrderTracesByMold(orderTraceRows.value))
const selectedOrderTrace = computed(() => orderTraceRows.value.find((trace) => trace.trace_key === selectedOrderTraceKey.value) || orderTraceRows.value[0] || null)
const orderTraceSummary = computed(() => buildOrderTraceSummary(orderTraceRows.value, orderTraceLoading.value, orderTraceError.value, orderTraceView.value))
const orderTraceStats = computed(() => ([
  { label: '流程数', value: orderTraceSummary.value.total },
  { label: '模具数', value: orderTraceSummary.value.moldCount },
  { label: '待处理/阻塞', value: orderTraceSummary.value.blockerCount },
  { label: '最新状态', value: orderTraceSummary.value.latestStatus }
]))
const followupCount = computed(() => workbenchOrders.value.filter((order) => (order.groups.length > 0 || order.supplierQueue.length > 0) && order.tone !== 'done').length)
const totalTodoCount = computed(() => followupCount.value + quoteItems.value.length + supplierReplyItems.value.length + supplierOrderItems.value.length)
const materialGroupCount = computed(() => workbenchOrders.value.reduce((sum, order) => sum + Math.max(order.groups.length, order.supplierQueue.length ? 1 : 0), 0))
const workbenchTodoCount = computed(() => workbenchProjects.value.flatMap((project) => project.designOrders).filter((designOrder) => designOrder.orders.some((order) => order.groups.length > 0)).length)
const todoSummaryTitle = computed(() => {
  if (loading.value) return '采购数据同步中'
  const queueCount = Number(roleQueueSummary.value?.pendingCount || 0)
  const count = Math.max(queueCount, totalTodoCount.value)
  return count > 0 ? `${count} 项待办` : '当前没有待处理事项'
})
const todoSummarySubtitle = computed(() => roleQueueSummary.value?.label || '采购人员')
const todoSummaryChips = computed(() => {
  const queueItems = getArray(roleQueueSummary.value?.items)
  if (queueItems.length) {
    return queueItems.slice(0, 3).map((item) => ({
      title: [item.title, item.subtitle].filter(Boolean).join(' 路 ')
    }))
  }
  return workbenchDisplayItems.value.slice(0, 3).map((item) => ({
    title: `${item.statusLabel} · ${item.orderLabel} · ${item.detailCount} 条明细`
  }))
})
const purchaseTodoPanelTitle = computed(() => {
  if (loading.value || purchaseWorkbenchLoading.value) return '正在同步订单数据'
  return followupCount.value > 0 ? `${followupCount.value} 个采购待办` : '当前没有待处理采购待办'
})
const purchaseTodoPanelSubtitle = computed(() => (loading.value || purchaseWorkbenchLoading.value) ? '请稍候' : `共 ${materialGroupCount.value} 个物料组`)
const workbenchPanelTitle = computed(() => {
  if (orderTraceLoading.value) return '正在同步订单流程'
  return orderTraceRows.value.length > 0 ? `${orderTraceRows.value.length} 条订单流程` : '暂无订单流程'
})
const workbenchPanelSubtitle = computed(() => orderTraceLoading.value ? '请稍候' : orderTraceSummary.value.title)
const introTitle = computed(() => {
  if (currentMode.value === 'resident') return '采购人员待办事项'
  if (currentMode.value === 'orderCenter') return '订单中心'
  return '采购人员工作台'
})
const introDesc = computed(() => (
  currentMode.value === 'resident'
    ? '采购角色待办任务独立展示，集中处理当前需要跟进的事项。'
    : currentMode.value === 'orderCenter'
      ? '按模号、申请号、订单号关联流程，追踪供应商和加工方进度。'
    : '保留通用对话能力，按当前角色边界组织回复。'
))
const entryBadgeText = computed(() => {
  const profile = getRecord(userInfo.value) || {}
  const dept = getRecord(profile.dept) || getRecord(profile.department) || {}
  const actor = compactText(profile.nickName || profile.nick_name || profile.userName || profile.username)
  const deptName = compactText(dept.deptName || dept.dept_name || dept.name || profile.departmentName || profile.department)
  const suffix = [actor || '采购人员', deptName].filter(Boolean).join(' · ')
  return `ERP 采购人员入口 · ${suffix}`
})
const sortedHistorySessions = computed(() => [...localSessions.value].sort(compareHistorySessions))
const visibleHistorySessions = computed(() => historyExpanded.value ? sortedHistorySessions.value : sortedHistorySessions.value.slice(0, SESSION_DISPLAY_LIMIT))
const historyHiddenCount = computed(() => Math.max(sortedHistorySessions.value.length - visibleHistorySessions.value.length, 0))
const groupedLocalSessions = computed(() => buildHistoryGroups(visibleHistorySessions.value))
const historyToggleText = computed(() => historyExpanded.value ? `收起到 ${SESSION_DISPLAY_LIMIT} 条` : `展开全部 ${sortedHistorySessions.value.length} 条`)
function getRecord(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : null }
function getArray(value) { return Array.isArray(value) ? value : [] }
function text(value, fallback = '') { const result = value === undefined || value === null ? '' : String(value).trim(); return result || fallback }
function compactText(value) { return text(value, '') }
function first(source, keys, fallback = '') { for (const key of keys) { const value = source?.[key]; if (text(value)) return text(value) } return fallback }
function agentTaskPayload(task = {}) { return getRecord(task.payload) || getRecord(task.data) || {} }
function agentTaskTitle(task = {}) {
  const payload = agentTaskPayload(task)
  return compactText(task.title || payload.title || payload.orderNo || payload.order_no || payload.requestNo || payload.request_no || task.id) || '待办任务'
}
function agentTaskSubtitle(task = {}) {
  const payload = agentTaskPayload(task)
  return compactText(task.description || task.summary || payload.description || payload.summary || payload.message) || '请在待办事项中处理当前任务。'
}
function agentTaskTypeLabel(task = {}) {
  const payload = agentTaskPayload(task)
  const value = compactText(task.task_type || task.taskType || task.type || payload.task_type || payload.type)
  const map = {
    procurement_intake: '采购任务',
    buyer_task: '采购任务',
    purchase_approval: '采购审批',
    quote_followup: '报价跟进',
    supplier_order_followup: '供应商接单'
  }
  return map[value] || value || '任务卡'
}
function agentTaskSource(task = {}) {
  const payload = agentTaskPayload(task)
  return compactText(task.source || payload.source || payload.orderNo || payload.order_no || payload.requestNo || payload.request_no) || '采购系统'
}
function agentTaskAssignee(task = {}) {
  const payload = agentTaskPayload(task)
  return compactText(task.assignee_name || task.assigneeName || task.assignee || payload.assignee_name || payload.assigneeName) || '采购人员'
}
function agentTaskStatusLabel(status) {
  const map = { pending: '待处理', in_progress: '处理中', waiting_external: '外部等待', completed: '已完成', cancelled: '已取消', failed: '失败' }
  return map[compactText(status)] || compactText(status) || '待处理'
}
function agentTaskStatusTone(status) {
  const value = compactText(status)
  if (value === 'pending') return 'pending'
  if (value === 'in_progress') return 'active'
  if (value === 'waiting_external') return 'accepting'
  if (value === 'completed') return 'done'
  return ''
}
function formatTaskDateTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return compactText(value)
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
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
  const raw = getRecord(message.interaction || message.interaction_request) || (message.actionType || message.action_type ? getRecord(message) : null)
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
      ? [{ title: record.title || '鏄庣粏', rows, columns: record.columns, total: rows.length }]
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
  const preferred = ['orderNo', 'purchaseOrderNo', 'status', 'supplier', 'supplierName', 'requestNo', 'detailCount', 'name', 'materialName', 'specification', 'quantity', 'materialNo']
  return [
    ...preferred.filter((key) => keys.includes(key)),
    ...keys.filter((key) => !preferred.includes(key))
  ].slice(0, 8).map((key) => ({ key, label: smartColumnLabel(key) }))
}
function smartColumnLabel(key) {
  const labels = {
    orderNo: '订单号',
    purchaseOrderNo: '采购订单',
    status: '状态',
    supplier: '供应商',
    supplierName: '供应商',
    partnerName: '供应商',
    requestNo: '采购申请',
    detailCount: '明细',
    delivery: '送货',
    arrival: '到货',
    inbound: '入库',
    no: '单号',
    name: '名称',
    materialName: '名称',
    itemName: '名称',
    materialNo: '物料号',
    itemCode: '物料号',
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
    message: '返回信息',
    success: '结果',
    action: '动作'
  }
  return labels[key] || key
}
function normalizeMessage(message = {}) {
  return {
    id: message.id || message.message_id || '',
    role: String(message.role || 'assistant'),
    content: text(message.content ?? message.assistant_message ?? message.message),
    createdAt: message.createdAt || message.created_at || message.timestamp || '',
    interaction: normalizeInteraction(message),
    uiActions: normalizeUiActions(message),
    widgets: normalizeMessageWidgets(message),
    buyerQuoteNotificationId: text(message.buyerQuoteNotificationId || message.buyer_quote_notification_id),
    buyerSupplierReplyNotificationId: text(message.buyerSupplierReplyNotificationId || message.buyer_supplier_reply_notification_id),
    buyerSupplierOrderNotificationId: text(message.buyerSupplierOrderNotificationId || message.buyer_supplier_order_notification_id)
  }
}
function eventPayload(event = {}) {
  return getRecord(event.payload) || getRecord(event.data) || {}
}
function eventSeq(event = {}, fallback = 0) {
  const value = Number(event.seq ?? event.sequence ?? event.event_seq ?? fallback)
  return Number.isFinite(value) ? value : fallback
}
function eventTime(event = {}, payload = {}) {
  return event.created_at || event.createdAt || event.timestamp || payload.created_at || payload.createdAt || payload.timestamp || ''
}
function eventAssistantContent(payload = {}) {
  return text(payload.content ?? payload.assistant_message ?? payload.message)
}
function eventFromState(type, seq, payload = {}) {
  return { type, seq, payload }
}
function buildSnapshotEventsFromState(state = {}) {
  let seq = -10000
  return getArray(state.messages)
    .map((message) => getRecord(message))
    .filter(Boolean)
    .map((message) => {
      const role = message.role === 'user' ? 'user' : 'assistant'
      return eventFromState(`message.${role}.created`, seq++, message)
    })
}
function snapshotMergeKey(event = {}) {
  const payload = eventPayload(event)
  const id = compactText(payload.id || payload.message_id)
  return id ? `${event.type || event.event_type}:${id}` : `${event.type || event.event_type}:${eventSeq(event)}`
}
function mergePersistedAndSnapshotEvents(persistedEvents = [], snapshotEvents = []) {
  const persisted = getArray(persistedEvents)
  const snapshot = getArray(snapshotEvents)
  if (!snapshot.length) return persisted
  const persistedKeys = new Set(persisted.map(snapshotMergeKey))
  return [
    ...snapshot.filter((event) => !persistedKeys.has(snapshotMergeKey(event))),
    ...persisted
  ].sort((left, right) => eventSeq(left) - eventSeq(right))
}
function mergeEventMessagePatch(message = {}, patch = {}) {
  return {
    ...message,
    ...patch,
    content: patch.content !== undefined ? patch.content : message.content,
    createdAt: patch.createdAt || message.createdAt,
    widgets: getArray(patch.widgets).length ? patch.widgets : getArray(message.widgets),
    uiActions: getArray(patch.uiActions).length ? patch.uiActions : getArray(message.uiActions),
    interaction: patch.interaction || message.interaction,
    reasoningContent: patch.reasoningContent || message.reasoningContent
  }
}
function buildEventMessages(events = []) {
  const result = []
  const streamIndexes = new Map()
  const messageIndexes = new Map()
  function rememberMessage(message, index) {
    if (message?.id) messageIndexes.set(message.id, index)
  }
  function upsertAssistantStream(id, patch, seq) {
    const index = streamIndexes.get(id)
    if (index === undefined) {
      const message = normalizeMessage({
        id: `assistant:stream:${id}:${seq}`,
        role: 'assistant',
        content: patch.content ?? '',
        createdAt: patch.createdAt,
        reasoningContent: patch.reasoningContent,
        uiActions: patch.uiActions,
        widgets: patch.widgets,
        interaction: patch.interaction
      })
      streamIndexes.set(id, result.length)
      result.push(message)
      rememberMessage(message, result.length - 1)
      return
    }
    result[index] = mergeEventMessagePatch(result[index], normalizeMessage({ role: 'assistant', ...patch }))
    rememberMessage(result[index], index)
  }
  getArray(events)
    .map((event, index) => ({ event, seq: eventSeq(event, index) }))
    .sort((a, b) => a.seq - b.seq)
    .forEach(({ event, seq }) => {
      const type = compactText(event.type || event.event_type)
      const payload = eventPayload(event)
      const role = type === 'message.user.created' ? 'user' : 'assistant'
      const streamId = compactText(payload.id || payload.message_id || payload.stream_id || payload.streamId || `stream-${seq}`)
      const delta = text(payload.delta)
      const content = eventAssistantContent(payload)
      const base = {
        id: payload.id || `${role}:event:${seq}`,
        role,
        content: role === 'assistant' ? content : text(payload.content ?? payload.message),
        createdAt: eventTime(event, payload),
        interaction: normalizeInteraction(payload),
        uiActions: normalizeUiActions(payload),
        widgets: normalizeMessageWidgets(payload),
        reasoningContent: text(payload.reasoningContent ?? payload.reasoning_content)
      }
      if (type === 'message.user.created') {
        const message = normalizeMessage(base)
        result.push(message)
        rememberMessage(message, result.length - 1)
        return
      }
      if (type === 'message.assistant.created') {
        const id = compactText(payload.id || payload.message_id)
        const patch = normalizeMessage(base)
        const streamIndex = id ? streamIndexes.get(id) : undefined
        const existingIndex = id ? messageIndexes.get(id) : undefined
        if (streamIndex !== undefined) {
          result[streamIndex] = mergeEventMessagePatch(result[streamIndex], patch)
          rememberMessage(result[streamIndex], streamIndex)
        } else if (existingIndex !== undefined) {
          result[existingIndex] = mergeEventMessagePatch(result[existingIndex], patch)
          rememberMessage(result[existingIndex], existingIndex)
        } else {
          result.push(patch)
          rememberMessage(patch, result.length - 1)
        }
        return
      }
      if (!type.startsWith('message.assistant.')) return
      const index = streamIndexes.get(streamId)
      const previous = index === undefined ? null : result[index]
      if (type === 'message.assistant.reasoning_delta') {
        const reasoningDelta = text(payload.delta)
        const reasoningContent = text(payload.content ?? payload.reasoningContent ?? payload.reasoning_content) || (reasoningDelta && previous ? `${previous.reasoningContent || ''}${reasoningDelta}` : previous?.reasoningContent || '')
        upsertAssistantStream(streamId, { ...base, content: previous?.content || '', reasoningContent }, seq)
        return
      }
      if (type === 'message.assistant.ui_actions') {
        upsertAssistantStream(streamId, { ...base, content: previous?.content || content || '', uiActions: normalizeUiActions(payload) }, seq)
        return
      }
      if (type === 'message.assistant.interaction_requested') {
        upsertAssistantStream(streamId, { ...base, content: previous?.content || content || '', interaction: normalizeInteraction(payload) }, seq)
        return
      }
      if (type === 'message.assistant.metrics') {
        upsertAssistantStream(streamId, { ...base, content: previous?.content || content || '' }, seq)
        return
      }
      const nextContent = content || (delta && previous ? `${previous.content || ''}${delta}` : previous?.content || '')
      upsertAssistantStream(streamId, { ...base, content: nextContent }, seq)
    })
  return result.filter(messageHasDisplayContent)
}
function applySession(payload = {}) {
  const data = getRecord(payload.data) || {}
  const state = getRecord(payload.state) || getRecord(data.state) || getRecord(payload) || {}
  sessionState.value = { ...state, messages: getArray(state.messages).length ? state.messages : getArray(data.messages), events: getArray(state.events).length ? state.events : getArray(data.events) }
  const snapshotEvents = buildSnapshotEventsFromState(sessionState.value)
  const mergedEvents = mergePersistedAndSnapshotEvents(sessionState.value.events, snapshotEvents)
  sessionState.value = { ...sessionState.value, events: mergedEvents }
  messages.value = buildEventMessages(mergedEvents)
  scrollBottom()
}
function appendAssistantResponseFromSendResult(payload = {}) {
  const data = getRecord(payload.data) || getRecord(payload) || {}
  const content = text(data.assistant_message ?? data.assistantMessage ?? data.content ?? data.message)
  if (!content) return
  const message = normalizeMessage({
    id: data.message_id || data.messageId || `assistant-response-${Date.now()}`,
    role: 'assistant',
    content,
    createdAt: data.created_at || data.createdAt || new Date().toISOString()
  })
  if (!messageHasDisplayContent(message)) return
  const exists = messages.value.some((item) => (message.id && item.id === message.id) || (item.role === 'assistant' && item.content === message.content))
  if (!exists) {
    messages.value = [...messages.value, message]
    scrollBottom()
  }
}
function messageHasDisplayContent(message) {
  return Boolean(
    message.content ||
    getArray(message.widgets).length ||
    getArray(message.uiActions).length ||
    message.interaction ||
    message.buyerQuoteNotificationId ||
    message.buyerSupplierReplyNotificationId ||
    message.buyerSupplierOrderNotificationId
  )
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
function defaultReceiveSites() {
  return [
    { value: '1', receiveSiteId: 1, receiveSiteName: '青岛', receiveSiteType: 'factory', receiveAddressSnapshot: '青岛', siteTypeLabel: '本厂' },
    { value: '2', receiveSiteId: 2, receiveSiteName: '江苏', receiveSiteType: 'outsource', receiveAddressSnapshot: '江苏', siteTypeLabel: '委外点' }
  ]
}
function receiveSiteTypeLabel(site = {}) {
  const explicit = first(site, ['siteTypeLabel', 'site_type_label'], '')
  if (explicit) return explicit
  const type = compactText(first(site, ['receiveSiteType', 'receive_site_type', 'siteType', 'site_type'], '')).toLowerCase()
  if (type === 'factory') return '本厂'
  if (type === 'outsource' || type === 'outsourced' || type === 'external') return '委外点'
  return ''
}
function normalizeReceiveSite(site = {}, index = 0) {
  const name = first(site, ['receiveSiteName', 'receive_site_name', 'siteName', 'name'], '')
  if (!name) return null
  const id = site.receiveSiteId ?? site.receive_site_id ?? site.siteId ?? site.site_id ?? site.id ?? name
  const receiveSiteType = first(site, ['receiveSiteType', 'receive_site_type', 'siteType', 'site_type'], '')
  const receiveAddressSnapshot = first(site, ['receiveAddressSnapshot', 'receive_address_snapshot', 'addressSnapshot', 'address'], name)
  const siteTypeLabel = receiveSiteTypeLabel(site)
  const value = String(id ?? index)
  const aliases = [value, name, receiveAddressSnapshot, receiveSiteType, site.siteCode || site.site_code]
    .map((item) => compactText(item).toLowerCase())
    .filter(Boolean)
  return {
    ...site,
    value,
    receiveSiteId: id,
    receiveSiteName: name,
    receiveSiteType,
    receiveAddressSnapshot,
    siteTypeLabel,
    aliases,
    label: siteTypeLabel ? `${name}（${siteTypeLabel}）` : name
  }
}
function normalizedReceiveSites() {
  const rows = getArray(buyerReceiveSites.value).map(normalizeReceiveSite).filter(Boolean)
  return rows.length ? rows : defaultReceiveSites().map(normalizeReceiveSite).filter(Boolean)
}
function receiveSiteForGroup(group = {}, index = 0) {
  const sites = normalizedReceiveSites()
  const receiveSiteId = group.receiveSiteId ?? group.receive_site_id
  if (receiveSiteId !== undefined && receiveSiteId !== null && receiveSiteId !== '') {
    const matched = sites.find((site) => String(site.receiveSiteId) === String(receiveSiteId))
    if (matched) return matched
  }
  const region = compactText(group.receiveSiteName || group.receive_site_name || group.receiveAddressSnapshot || group.receive_address_snapshot || group.region || group.area).toLowerCase()
  if (region) {
    const matched = sites.find((site) => [site.value, site.receiveSiteName, site.receiveAddressSnapshot, site.label, ...(site.aliases || [])].map((value) => compactText(value).toLowerCase()).some((value) => value && region.includes(value)))
    if (matched) return matched
  }
  return sites[0]
}
function taskEffectiveGroupDetails(group = {}, allDetails = []) {
  const groupDetails = getArray(group.details || group.detailRows || group.detail_rows)
  if (groupDetails.length) return groupDetails
  const indexes = getArray(group.detailIndexes || group.detail_indexes)
  if (indexes.length) {
    return indexes.map((value) => allDetails[Number(value)]).filter(Boolean)
  }
  return allDetails
}
function splitGroupSortText(group = {}, details = []) {
  return [
    group.groupName,
    group.group_name,
    group.name,
    group.groupNo,
    group.group_no,
    group.ruleLabel,
    group.rule_label,
    group.materialTypeLabel,
    group.material_type_label,
    group.materialType,
    group.material_type,
    ...details.flatMap((detail) => [
      detail.materialTypeLabel,
      detail.material_type_label,
      detail.materialType,
      detail.material_type,
      detail.category,
      detail.classification,
      detail.partType,
      detail.part_type,
      detail.itemName,
      detail.item_name,
      detail.materialName,
      detail.material_name,
      detail.partName,
      detail.part_name,
      detail.name
    ])
  ].map((value) => compactText(value)).filter(Boolean).join(' ')
}
function splitGroupSortRank(group = {}, details = []) {
  const value = splitGroupSortText(group, details).toLowerCase()
  if (/闆朵欢|閮ㄤ欢|浠跺彿|part|component/.test(value)) return 10
  if (/妯℃灦|妯¤儦|妯℃澘|mold\s*base|moldbase|die\s*set/.test(value)) return 90
  return 50
}
function sortedSplitGroups(task = {}) {
  const allDetails = taskDetails(task)
  const groups = taskSplitGroups(task).length ? taskSplitGroups(task) : [{ groupKey: 'group-1', groupName: '榛樿鎷嗗崟鍒嗙粍', detailIndexes: allDetails.map((_, index) => index), details: allDetails }]
  return groups
    .map((group, index) => ({
      group,
      originalIndex: index,
      details: taskEffectiveGroupDetails(group, allDetails),
      rank: splitGroupSortRank(group, taskEffectiveGroupDetails(group, allDetails))
    }))
    .sort((left, right) => left.rank - right.rank || left.originalIndex - right.originalIndex)
}
function buildPublishGroups(task = {}, selectedSites = {}) {
  const allDetails = taskDetails(task)
  return sortedSplitGroups(task).map(({ group, originalIndex }) => {
    const key = splitGroupKey(group, originalIndex)
    const selectedSiteValue = selectedSites[key]
    const site = selectedSiteValue ? normalizedReceiveSites().find((row) => row.value === selectedSiteValue) || receiveSiteForGroup(group, originalIndex) : receiveSiteForGroup(group, originalIndex)
    return {
      ...group,
      groupKey: group.groupKey || group.group_key || key,
      groupName: group.groupName || group.group_name || group.groupNo || group.group_no || `鎷嗗崟鍒嗙粍 ${originalIndex + 1}`,
      detailIndexes: getArray(group.detailIndexes || group.detail_indexes).length ? getArray(group.detailIndexes || group.detail_indexes) : allDetails.map((_, detailIndex) => detailIndex),
      details: taskEffectiveGroupDetails(group, allDetails).map((detail) => ({
        ...detail,
        receiveSiteId: site.receiveSiteId,
        receiveSiteName: site.receiveSiteName,
        receiveSiteType: site.receiveSiteType,
        receiveAddressSnapshot: site.receiveAddressSnapshot || site.receiveSiteName
      })),
      receiveSiteId: site.receiveSiteId,
      receiveSiteName: site.receiveSiteName,
      receiveSiteType: site.receiveSiteType,
      receiveAddressSnapshot: site.receiveAddressSnapshot || site.receiveSiteName
    }
  })
}
function splitGroupKey(group = {}, index = 0) {
  return compactText(group.groupKey || group.group_key || group.erpGroupKey || group.erp_group_key || group.erpSplitGroupId || group.erp_split_group_id || group.groupNo || group.group_no || group.groupName || group.group_name) || `group-${index + 1}`
}
function splitGroupName(group = {}, index = 0) {
  return compactText(group.groupName || group.group_name || group.name || group.groupNo || group.group_no) || `鎷嗗崟鍒嗙粍 ${index + 1}`
}
function groupSupplierRows(group = {}, task = {}) {
  const rows = getArray(group.suppliers || group.candidateSuppliers || group.candidate_suppliers)
  if (rows.length) return rows
  return getArray(task.suppliers || task.candidateSuppliers || task.candidate_suppliers)
}
const splitPopupPublished = computed(() => compactText(popupTaskItem.value?.task?.status).toLowerCase() === 'inquiry_published')
const splitPopupGroups = computed(() => {
  const item = popupTaskItem.value
  const task = item?.task || {}
  return sortedSplitGroups(task).map(({ group, originalIndex, details }) => {
    const key = splitGroupKey(group, originalIndex)
    return {
      key,
      raw: group,
      name: splitGroupName(group, originalIndex),
      details,
      supplierCount: groupSupplierRows(group, task).length,
      receiveSite: receiveSiteForGroup(group, originalIndex)
    }
  })
})
const splitPopupMetrics = computed(() => {
  const item = popupTaskItem.value || {}
  const task = item.task || {}
  const groups = splitPopupGroups.value
  const detailCount = groups.reduce((sum, group) => sum + group.details.length, 0) || item.detailCount || taskDetails(task).length
  return [
    { label: '明细', value: `${detailCount} 条` },
    { label: '固定分组', value: `${groups.length} 个` },
    { label: '询价时效', value: `${task.quoteTtlHours || task.quote_ttl_hours || 24} 小时` },
    { label: '后续流向', value: splitPopupRouteStatusLabel(item) }
  ]
})
function boolLike(value) {
  if (typeof value === 'boolean') return value
  const normalized = compactText(value).toLowerCase()
  if (['true', '1', 'yes', 'y'].includes(normalized)) return true
  if (['false', '0', 'no', 'n'].includes(normalized)) return false
  return null
}
function firstFromRecords(records = [], keys = []) {
  for (const record of records) {
    const source = getRecord(record)
    if (!source) continue
    for (const key of keys) {
      const value = source[key]
      if (text(value)) return compactText(value)
    }
  }
  return ''
}
function firstBoolFromRecords(records = [], keys = []) {
  for (const record of records) {
    const source = getRecord(record)
    if (!source) continue
    for (const key of keys) {
      const parsed = boolLike(source[key])
      if (parsed !== null) return parsed
    }
  }
  return null
}
function splitPopupRouteStatusLabel(item = {}) {
  const task = item.task || {}
  const groupRecords = splitPopupGroups.value.map((group) => group.raw)
  const records = [task, getRecord(task.erpPayload), getRecord(task.erp_payload), ...groupRecords].filter(Boolean)
  const status = firstFromRecords(records, [
    'routeStatus',
    'route_status',
    'purchaseStatus',
    'purchase_status',
    'businessStage',
    'business_stage',
    'status'
  ]).toLowerCase()
  const priceStatus = firstFromRecords(records, [
    'priceStatus',
    'price_status',
    'priceStatusCode',
    'price_status_code'
  ]).toLowerCase()
  const shouldDispatchQuote = firstBoolFromRecords(records, [
    'shouldDispatchQuote',
    'should_dispatch_quote',
    'requiresQuote',
    'requires_quote'
  ])
  if (
    shouldDispatchQuote === false ||
    ['direct_award', 'priced_ready', 'direct_purchase', 'direct_procurement'].includes(status) ||
    ['priced', 'has_price', 'price_ready'].includes(priceStatus)
  ) {
    return '已有价格，可直接采购'
  }
  if (
    shouldDispatchQuote === true ||
    ['inquiry_required', 'quote_required', 'requires_quote', 'awaiting_quote'].includes(status) ||
    ['requires_quote', 'quote_required', 'unpriced', 'missing_price'].includes(priceStatus)
  ) {
    return '需询价'
  }
  if (status === 'preview_error') return '路由预览失败'
  if (item.tone === 'pending') return '确认拆单后判定'
  if (item.tone === 'active') return '等待供应商报价，到期或截单后提交比价'
  if (item.tone === 'success') return '待采购决策'
  if (item.tone === 'accepting') return '待供应商接单'
  if (item.tone === 'done') return '跟单中'
  return 'ERP判定'
}
function initializePopupSplitState(item = {}) {
  popupTaskItem.value = item
  const expanded = {}
  const sites = {}
  splitPopupGroups.value.forEach((group, index) => {
    expanded[group.key] = index === 0
    sites[group.key] = group.receiveSite?.value || normalizedReceiveSites()[0]?.value || ''
  })
  popupExpandedGroups.value = expanded
  popupGroupReceiveSites.value = sites
}
function isPopupSplitGroupExpanded(key) {
  return popupExpandedGroups.value[key] !== false
}
function togglePopupSplitGroup(key) {
  popupExpandedGroups.value = { ...popupExpandedGroups.value, [key]: !isPopupSplitGroupExpanded(key) }
}
function selectedPopupReceiveSite(key) {
  return popupGroupReceiveSites.value[key] || normalizedReceiveSites()[0]?.value || ''
}
function selectPopupReceiveSite(key, siteValue) {
  popupGroupReceiveSites.value = { ...popupGroupReceiveSites.value, [key]: siteValue }
}
function splitDetailName(detail = {}) {
  return first(detail, ['materialName', 'material_name', 'partName', 'part_name', 'itemName', 'item_name', 'name', '名称'], '未命名物料')
}
function splitDetailSpec(detail = {}) {
  return first(detail, ['specification', 'spec', 'model', '规格'], '-')
}
function splitDetailQuantity(detail = {}) {
  const qty = detail.quantity ?? detail.qty ?? detail.remainingQuantity ?? detail.remaining_quantity ?? detail['数量']
  const unit = first(detail, ['unit', '单位'], '')
  return qty === undefined || qty === null || qty === '' ? '-' : `${qty}${unit ? ` ${unit}` : ''}`
}
function splitDetailRemark(detail = {}, group = {}) {
  return first(detail, ['remark', 'note', 'partNo', 'part_no', 'materialType', 'material_type'], first(group, ['groupNo', 'group_no', 'ruleLabel', 'rule_label'], '-'))
}
function supplierNames(task = {}) {
  const names = new Set()
  getArray(task.suppliers || task.candidateSuppliers || task.candidate_suppliers).forEach((item) => names.add(first(item, ['name', 'supplierName', 'partnerName'], '')))
  taskSplitGroups(task).forEach((group) => getArray(group.suppliers || group.candidateSuppliers || group.candidate_suppliers).forEach((item) => names.add(first(item, ['name', 'supplierName', 'partnerName'], ''))))
  return Array.from(names).filter(Boolean)
}
function actionLabel(tone) { return tone === 'pending' ? '拆单处理' : tone === 'active' ? '询价跟进' : tone === 'success' ? '下单决策' : tone === 'accepting' ? '接单跟进' : tone === 'done' ? '跟单处理' : '分析' }
function statusLabel(tone, source = {}) {
  const explicit = first(source, ['statusLabel', 'status_label'], '')
  const status = compactText(source.status || source.priceStatus || source.price_status || source.businessStage || source.business_stage || getRecord(source.payload)?.status).toLowerCase()
  const priceStatus = compactText(source.priceStatus || source.price_status || getRecord(source.payload)?.priceStatus || getRecord(source.payload)?.price_status).toLowerCase()
  const stage = compactText(source.businessStage || source.business_stage || getRecord(source.payload)?.businessStage || getRecord(source.payload)?.business_stage).toLowerCase()
  if (stage === 'price_approval' || ['price_approval', 'price_approval_pending', 'pending_price_approval'].includes(status) || ['price_approval', 'price_approval_pending', 'pending_price_approval'].includes(priceStatus)) return '待审批'
  if (['quote_replied', 'quote_submitted', 'quoted', 'submitted_to_erp', 'quote_submitted_to_erp'].includes(status) || priceStatus === 'quote_replied') return '待提交价格审批'
  if (explicit && !['询价中', '待询价'].includes(explicit)) return explicit
  return tone === 'pending' ? '待拆单' : tone === 'active' ? '待询价' : tone === 'success' ? '待下单' : tone === 'accepting' ? '待接单' : tone === 'done' ? '跟单中' : '待同步'
}
function purchaseProgressLabel(completedCount, totalCount, tone) {
  if (tone === 'pending') return `拆单明细 ${totalCount}条`
  if (tone === 'active') return `询价明细 ${totalCount}条`
  if (tone === 'success') return `待下单 ${totalCount}条`
  if (tone === 'accepting') return `接单进度 ${completedCount}/${totalCount}件`
  return `发货进度 ${completedCount}/${totalCount}件`
}
function aggregateWorkbenchStatus(groups = []) {
  if (!groups.length) return { label: '暂无状态', tone: 'muted' }
  if (groups.some((group) => group.tone === 'pending')) return { label: '待拆单', tone: 'pending' }
  const activeGroups = groups.filter((group) => group.tone === 'active')
  if (activeGroups.length) {
    const approvalGroup = activeGroups.find((group) => group.statusLabel === '待审批')
    if (approvalGroup) return { label: '待审批', tone: 'active' }
    const submitApprovalGroup = activeGroups.find((group) => group.statusLabel === '待提交价格审批')
    if (submitApprovalGroup) return { label: '待提交价格审批', tone: 'active' }
    return { label: '待询价', tone: 'active' }
  }
  if (groups.some((group) => group.tone === 'success')) return { label: '待下单', tone: 'success' }
  if (groups.some((group) => group.tone === 'accepting')) return { label: '待接单', tone: 'accepting' }
  if (groups.some((group) => group.tone === 'done')) return { label: '跟单中', tone: 'done' }
  return { label: groups[0]?.statusLabel || '待同步', tone: groups[0]?.tone || 'muted' }
}
function nextStepLabel(tone) { return tone === 'pending' ? '确认拆单后进入询价或直采' : tone === 'active' ? '等待供应商报价或截单比价' : tone === 'success' ? '核对报价并生成采购订单' : tone === 'accepting' ? '等待供应商接单确认' : tone === 'done' ? '跟进接单、发货和入库' : '查询 ERP 最新状态' }
function taskToWorkbenchItem(task = {}) {
  const id = text(task.id || task.taskId || task.requestKey || task.requestNo)
  if (!id) return null
  const tone = taskStatusTone(task)
  const details = taskDetails(task)
  const groups = taskSplitGroups(task)
  const suppliers = supplierNames(task)
  return { id, task, title: tone === 'pending' ? '拆单处理' : first(task, ['title', 'name'], actionLabel(tone)), orderLabel: first(task, ['requestNo', 'orderNo', 'externalRequestId', 'requestKey'], '当前订单'), detailCount: details.length || Number(task.detailCount || task.detail_count || 0), statusLabel: statusLabel(tone, task), tone, supplierLabel: suppliers.slice(0, 3).join('、') || (tone === 'pending' ? '确认拆单后匹配' : '-'), priceStatusLabel: first(task, ['priceStatusLabel', 'price_status_label', 'priceStatus'], tone === 'active' ? '等待报价' : '-'), nextStepLabel: nextStepLabel(tone), receiveLabel: first(groups[0] || task, ['receiveSiteName', 'receiveAddressSnapshot', 'receive_site_name'], receiveSiteForGroup(groups[0] || {}).receiveSiteName || '待确认'), actionLabel: actionLabel(tone), canPublish: tone === 'pending' && details.length > 0 }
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
    getRecord(order.payload)?.status,
    getRecord(order.payload)?.businessStage
  ].map((value) => compactText(value).toLowerCase()).filter(Boolean).join(' ')
  if (stage.includes('price_approval') || stage.includes('quote') || stage.includes('inquiry') || stage.includes('published')) return 'active'
  if (stage.includes('closed') || stage.includes('done') || stage.includes('deliver') || stage.includes('inbound') || stage.includes('received')) return 'done'
  if (stage.includes('accept') || stage.includes('supplier') || stage.includes('purchase')) return 'accepting'
  if (stage.includes('decision') || stage.includes('priced') || stage.includes('quoted')) return 'success'
  return 'muted'
}
function orderDetails(order = {}) {
  const payload = getRecord(order.payload) || {}
  const erpProgress = getRecord(order.erpProgress || order.erp_progress) || {}
  return getArray(order.details || order.detailRows || payload.details || payload.detailRows || erpProgress.details || erpProgress.detailRows)
}
function orderAssignments(order = {}) {
  const payload = getRecord(order.payload) || {}
  return getArray(order.assignments || order.orderAssignments || order.order_assignments || order.orderSuppliers || order.order_suppliers || order.supplierTasks || order.supplier_tasks || payload.assignments || payload.orderSuppliers || payload.supplierTasks)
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
function canComparePurchaseOrder(order = {}) {
  const payload = getRecord(order.payload) || {}
  const erpExecutionItem = getRecord(payload.erpExecutionItem) || {}
  const stage = compactText(order.businessStage || order.business_stage || payload.businessStage || payload.business_stage || erpExecutionItem.stage).toLowerCase()
  const status = compactText(order.status || payload.status || erpExecutionItem.status).toLowerCase()
  const hasQuotedSupplier = orderAssignments(order).some((assignment) => {
    const assignmentStatus = compactText(assignment.status).toLowerCase()
    const reply = getRecord(assignment.reply) || {}
    return ['quoted', 'submitted_to_erp'].includes(assignmentStatus) || reply.finalConfirmedPrice !== undefined || reply.final_confirmed_price !== undefined || Array.isArray(reply.linePrices) || Array.isArray(reply.line_prices)
  })
  return hasQuotedSupplier && (stage === 'quote' || stage === 'inquiry' || ['quote_collecting', 'awaiting_backend_order', 'quote_expired'].includes(status))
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
  const supplierName = first(assignment, ['supplierName', 'supplier_name', 'partnerName', 'supplier', 'name'], first(payload, ['supplierName', 'supplier_name'], `供应商${index + 1}`))
  const supplierCode = first(assignment, ['supplierCode', 'supplier_code', 'externalSupplierId', 'external_supplier_id', 'supplierId', 'supplier_id'], first(payload, ['supplierCode', 'supplier_code'], ''))
  const finalConfirmedPrice = first(reply, ['finalConfirmedPrice', 'final_confirmed_price', 'price', 'unitPrice'], first(payload, ['finalConfirmedPrice', 'final_confirmed_price', 'price', 'unitPrice'], ''))
  const deliveryDays = first(reply, ['deliveryDays', 'delivery_days'], first(payload, ['deliveryDays', 'delivery_days'], ''))
  const deliveryDate = first(reply, ['deliveryDate', 'delivery_date'], first(payload, ['deliveryDate', 'delivery_date'], ''))
  const linePrices = getArray(reply.linePrices || reply.line_prices || payload.linePrices || payload.line_prices)
  const details = getArray(reply.details || reply.detailRows || payload.details || payload.detailRows)
  return {
    id: text(assignment.id || assignment.orderSupplierId || assignment.order_supplier_id || assignment.taskId || assignment.task_id || supplierCode || supplierName || index),
    supplierName,
    supplierCode,
    supplierId: assignment.supplierId || assignment.supplier_id || payload.supplierId || payload.supplier_id || supplierCode,
    dispatchId: assignment.dispatchId || assignment.dispatch_id || assignment.taskId || assignment.task_id || assignment.id,
    orderSupplierId: assignment.orderSupplierId || assignment.order_supplier_id || assignment.id,
    priorityIndex: assignment.priorityIndex || assignment.priority_index || payload.priorityIndex || payload.priority_index,
    status,
    statusLabel: supplierTaskStatusLabel(status),
    finalConfirmedPrice,
    deliveryDate,
    deliveryDays,
    quotedAt: assignment.repliedAt || assignment.replied_at || reply.quotedAt || reply.quoted_at,
    deadlineAt: assignment.deadlineAt || assignment.deadline_at || payload.deadlineAt || payload.deadline_at,
    submittedAt: assignment.submittedAt || assignment.submitted_at || payload.submittedAt || payload.submitted_at,
    closedAt: assignment.closedAt || assignment.closed_at,
    linePrices,
    details,
    reply,
    payload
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
    supplierName: first(notification, ['supplierName', 'supplier_name', 'partnerName'], `供应商${index + 1}`),
    supplierCode: first(notification, ['supplierCode', 'supplier_code'], ''),
    priorityIndex: notification.priorityIndex || notification.priority_index,
    status: notification.status || 'quoted',
    statusLabel: '已报价',
    finalConfirmedPrice: quoteResult.finalConfirmedPrice || quoteResult.final_confirmed_price || quoteResult.price,
    deliveryDate: quoteResult.deliveryDate || quoteResult.delivery_date,
    deliveryDays: quoteResult.deliveryDays || quoteResult.delivery_days,
    quotedAt: notification.quotedAt || notification.quoted_at || quoteResult.quotedAt || quoteResult.quoted_at,
    deadlineAt: notification.deadlineAt || notification.deadline_at,
    purchaseOrderId: notification.purchaseOrderId || notification.purchase_order_id,
    groupId: notification.groupId || notification.group_id || quoteResult.groupId || quoteResult.group_id,
    supplierId: notification.supplierId || notification.supplier_id || quoteResult.supplierId || quoteResult.supplier_id || notification.supplierCode,
    linePrices: getArray(notification.linePrices || notification.line_prices || quoteResult.linePrices || quoteResult.line_prices),
    details: getArray(notification.details || quoteResult.details),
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
  const hasQuote = supplierTaskHasQuote(task)
  const accepted = supplierTaskAccepted(task)
  const status = compactText(task.status).toLowerCase()
  const hasSupplierId = Boolean(task.supplierId || task.supplier_id || task.supplierCode)
  const alreadyInquired = Boolean(task.inquiryDispatched) || (['published', 'quote_pending', 'quote_collecting', 'pending_quote'].includes(status) && Boolean(task.submittedAt || task.deadlineAt || task.closedAt))
  const canRemindQuote = hasSupplierId && alreadyInquired && ['published', 'quote_pending', 'quote_collecting', 'pending_quote'].includes(status) && !hasQuote && !supplierTaskRejectedOrClosed(task)
  return {
    ...task,
    orderNo: task.orderNo || task.order_no || task.requestNo || task.request_no,
    supplierMeta: [task.supplierCode, task.priorityIndex ? `优先级 ${task.priorityIndex}` : ''].filter(Boolean).join(' / ') || '-',
    timeLabel: task.quotedAt ? `报价 ${formatSupplierTime(task.quotedAt)}` : task.deadlineAt ? `截止 ${formatSupplierTime(task.deadlineAt)}` : '-',
    priceLabel: task.finalConfirmedPrice ? String(task.finalConfirmedPrice) : '-',
    deliveryLabel: task.deliveryDate || (task.deliveryDays ? `${task.deliveryDays} 天` : task.submittedAt ? `提交 ${formatSupplierTime(task.submittedAt)}` : task.closedAt ? `关闭 ${formatSupplierTime(task.closedAt)}` : '-'),
    canSendInquiry: hasSupplierId && !hasQuote && !accepted && !alreadyInquired,
    canRemindQuote,
    canFollowup: accepted,
    hasQuote
  }
}
function supplierQueueProgress(tone, tasks = []) {
  const done = tone === 'accepting' || tone === 'done' ? tasks.filter(supplierTaskAccepted).length : tasks.filter(supplierTaskHasQuote).length
  return `${done}/${tasks.length} ${tone === 'accepting' || tone === 'done' ? '已接单' : '已完成'}`
}
function orderToWorkbenchItem(order = {}) {
  const id = text(order.id || order.orderNo || order.order_no || order.requestNo || order.request_no)
  if (!id) return null
  const tone = orderStatusTone(order)
  const details = orderDetails(order)
  const orderLabel = first(order, ['orderNo', 'order_no', 'requestNo', 'request_no', 'externalOrderId', 'external_order_id', 'requestKey', 'request_key'], '当前订单')
  return {
    id: `order-${id}`,
    order,
    task: order,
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
    canPublish: false,
    source: 'purchase_order'
  }
}
function workbenchItemKey(item = {}) {
  const source = item.task || item.order || {}
  return [item.source || 'task', source.id || item.id, source.orderNo || source.order_no, source.requestNo || source.request_no, source.externalOrderId || source.external_order_id, source.requestKey || source.request_key].map(compactText).filter(Boolean).join(':')
}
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
function itemDesignOrderLabel(item = {}) {
  const source = item.task || item.order || {}
  const payload = getRecord(source.payload || source.erpPayload || source.erp_payload) || {}
  const requestNo = first(source, ['requestNo', 'request_no', 'requestKey', 'request_key'], first(payload, ['requestNo', 'request_no', 'requestKey', 'request_key'], ''))
  if (requestNo) return requestNo
  const rawOrderLabel = compactText(item.orderLabel || source.orderNo || source.order_no || source.externalOrderId || source.external_order_id)
  return rawOrderLabel.toUpperCase().startsWith('PR') ? rawOrderLabel : '未关联设计订单'
}
function itemOrderNodeLabel(item = {}) {
  const source = item.task || item.order || {}
  const payload = getRecord(source.payload || source.erpPayload || source.erp_payload) || {}
  return first(source, ['orderNo', 'order_no', 'externalOrderId', 'external_order_id', 'purchaseOrderNo', 'purchase_order_no'], first(payload, ['orderNo', 'order_no', 'externalOrderId', 'external_order_id', 'purchaseOrderNo', 'purchase_order_no'], item.orderLabel || '当前订单'))
}
function materialTagsForItem(item = {}) {
  const source = item.task || item.order || {}
  const details = item.source === 'purchase_order' ? orderDetails(source) : taskDetails(source)
  const tags = new Set()
  details.forEach((row) => {
    const tag = first(row, ['materialType', 'material_type', 'category', 'type', 'classification'], '')
    if (tag) tags.add(tag)
  })
  return Array.from(tags).slice(0, 3)
}
function fixedGroupCount(item = {}) {
  const source = item.task || item.order || {}
  const groups = item.source === 'purchase_order' ? getArray(source.splitGroups || getRecord(source.payload)?.splitGroups) : taskSplitGroups(source)
  return groups.length || (item.detailCount ? 1 : 0)
}
function workbenchGroupDetails(item = {}) {
  const source = item.task || item.order || {}
  return item.source === 'purchase_order' ? orderDetails(source) : taskDetails(source)
}
function workbenchGroupSupplierLabel(item = {}) {
  return item.supplierLabel && item.supplierLabel !== '-' ? item.supplierLabel : (item.tone === 'pending' ? '确认拆单后匹配' : '-')
}
function workbenchGroupReceiveLabel(item = {}) {
  return item.receiveLabel || '待确认'
}
function workbenchPrimaryAction(tone) {
  if (tone === 'pending') return 'split'
  if (tone === 'active') return 'inquiry'
  if (tone === 'success') return 'order'
  if (tone === 'accepting') return 'acceptance'
  if (tone === 'done') return 'followup'
  return 'materials'
}
function workbenchGroupFocusTitle(tone) {
  if (tone === 'pending') return '拆单关注'
  if (tone === 'active') return '询价关注'
  if (tone === 'success') return '下单关注'
  if (tone === 'accepting') return '接单关注'
  if (tone === 'done') return '跟单关注'
  return '当前关注'
}
function workbenchGroupFocusItems(item = {}) {
  const supplierLabel = workbenchGroupSupplierLabel(item)
  if (item.tone === 'pending') {
    return [
      { label: '拆单依据', value: item.title || '拆单分组' },
      { label: '收货点', value: workbenchGroupReceiveLabel(item) },
      { label: '候选供应商', value: supplierLabel },
      { label: '后续流向', value: item.nextStepLabel || '确认后判定' }
    ]
  }
  if (item.tone === 'active') {
    return [
      { label: '询价对象', value: supplierLabel },
      { label: '报价截止', value: item.deadlineLabel || '-' },
      { label: '价格状态', value: item.priceStatusLabel || '等待报价' },
      { label: '后续流向', value: item.nextStepLabel }
    ]
  }
  if (item.tone === 'success') {
    return [
      { label: '当前供应商', value: supplierLabel },
      { label: '价格状态', value: item.priceStatusLabel || '报价已回收' },
      { label: '系统流向', value: item.routeStatusLabel || '待采购决策' },
      { label: '后续流向', value: item.nextStepLabel }
    ]
  }
  if (item.tone === 'accepting') {
    return [
      { label: '当前供应商', value: supplierLabel },
      { label: '接单状态', value: item.statusLabel },
      { label: '供应商任务', value: item.supplierLabel || '-' },
      { label: '后续流向', value: item.nextStepLabel }
    ]
  }
  return [
    { label: '当前供应商', value: supplierLabel },
    { label: '供应商任务', value: item.supplierLabel || '-' },
    { label: '发货进度', value: item.progressLabel || '-' },
    { label: '入库状态', value: item.statusLabel || '待同步' }
  ]
}
function buildWorkbenchProjects(items = []) {
  const projectMap = new Map()
  items.forEach((item) => {
    const projectLabel = itemProjectLabel(item)
    const designOrderLabel = itemDesignOrderLabel(item)
    const orderLabel = itemOrderNodeLabel(item)
    if (!projectMap.has(projectLabel)) projectMap.set(projectLabel, new Map())
    const designOrderMap = projectMap.get(projectLabel)
    if (!designOrderMap.has(designOrderLabel)) designOrderMap.set(designOrderLabel, new Map())
    const orderMap = designOrderMap.get(designOrderLabel)
    if (!orderMap.has(orderLabel)) orderMap.set(orderLabel, [])
    orderMap.get(orderLabel).push(item)
  })
  return Array.from(projectMap.entries()).map(([projectLabel, designOrderMap]) => {
    const designOrders = Array.from(designOrderMap.entries()).map(([designOrderLabel, orderMap]) => {
      const orders = Array.from(orderMap.entries()).map(([orderLabel, orderItems]) => {
        const groups = orderItems.map((item) => ({
          id: item.id,
          item,
          title: item.title || item.actionLabel,
          fixedGroupLabel: `${fixedGroupCount(item)} 个固定分组`,
          detailLabel: `${item.detailCount || 0} 条明细`,
          details: workbenchGroupDetails(item),
          focusTitle: workbenchGroupFocusTitle(item.tone),
          focusItems: workbenchGroupFocusItems(item),
          supplierLabel: workbenchGroupSupplierLabel(item),
          receiveLabel: workbenchGroupReceiveLabel(item),
          nextStepLabel: item.nextStepLabel,
          statusLabel: item.statusLabel,
          tone: item.tone,
          primaryAction: workbenchPrimaryAction(item.tone),
          actionLabel: item.canPublish ? '拆单处理' : item.actionLabel
        }))
        const sourceOrderItem = orderItems.find((item) => item.source === 'purchase_order')
        const sourceOrder = sourceOrderItem?.order || null
        const status = aggregateWorkbenchStatus(groups)
        const tone = status.tone
        const supplierQueue = sourceOrder ? visibleSupplierTasks(tone, supplierTasksFromOrder(sourceOrder)).map(normalizeSupplierQueueRow) : []
        supplierQueue.forEach((supplier) => {
          supplier.orderNo = supplier.orderNo || orderLabel
          supplier.purchaseOrderId = supplier.purchaseOrderId || sourceOrder?.id || sourceOrder?.purchaseOrderId || sourceOrder?.purchase_order_id
          supplier.groupId = supplier.groupId || sourceOrder?.groupId || sourceOrder?.group_id || sourceOrder?.splitGroupId || sourceOrder?.split_group_id || getRecord(sourceOrder?.payload)?.groupId || getRecord(sourceOrder?.payload)?.splitGroupId
        })
        const totalCount = groups.reduce((sum, group) => sum + Math.max(group.details.length, group.item?.detailCount || 0), 0)
        const completedCount = tone === 'done' ? totalCount : groups.filter((group) => group.tone === 'done').reduce((sum, group) => sum + Math.max(group.details.length, group.item?.detailCount || 0), 0)
        return {
          id: `${projectLabel}:${designOrderLabel}:${orderLabel}`,
          label: orderLabel,
          sourceOrder,
          purchaseOrderId: sourceOrder?.id || sourceOrder?.purchaseOrderId || sourceOrder?.purchase_order_id || '',
          canCompare: sourceOrder ? canComparePurchaseOrder(sourceOrder) : false,
          materialTags: Array.from(new Set(orderItems.flatMap(materialTagsForItem))).slice(0, 3),
          groups,
          supplierQueue,
          supplierQueueTitle: supplierQueueTitle(tone),
          supplierQueueProgress: supplierQueue.length ? supplierQueueProgress(tone, supplierQueue) : '',
          progressLabel: purchaseProgressLabel(completedCount, totalCount || groups.length, tone),
          statusLabel: status.label,
          tone
        }
      }).sort((left, right) => left.label.localeCompare(right.label, 'zh-CN'))
      const allGroups = orders.flatMap((order) => order.groups)
      const totalCount = allGroups.reduce((sum, group) => sum + Math.max(group.details.length, group.item?.detailCount || 0), 0)
      const status = aggregateWorkbenchStatus(allGroups)
      const completedCount = status.tone === 'done' ? totalCount : allGroups.filter((group) => group.tone === 'done').reduce((sum, group) => sum + Math.max(group.details.length, group.item?.detailCount || 0), 0)
      const tone = status.tone
      return {
        id: `${projectLabel}:${designOrderLabel}`,
        label: designOrderLabel,
        materialTags: Array.from(new Set(orders.flatMap((order) => order.materialTags))).slice(0, 3),
        orders,
        progressLabel: purchaseProgressLabel(completedCount, totalCount || orders.length, tone),
        statusLabel: status.label,
        tone
      }
    }).sort((left, right) => left.label.localeCompare(right.label, 'zh-CN'))
    const allGroups = designOrders.flatMap((designOrder) => designOrder.orders).flatMap((order) => order.groups)
    const totalCount = allGroups.reduce((sum, group) => sum + Math.max(group.details.length, group.item?.detailCount || 0), 0)
    const status = aggregateWorkbenchStatus(allGroups)
    const completedCount = status.tone === 'done' ? totalCount : allGroups.filter((group) => group.tone === 'done').reduce((sum, group) => sum + Math.max(group.details.length, group.item?.detailCount || 0), 0)
    const tone = status.tone
    return {
      id: projectLabel,
      label: projectLabel,
      designOrders,
      progressLabel: purchaseProgressLabel(completedCount, totalCount || designOrders.length, tone),
      statusLabel: status.label,
      tone
    }
  }).sort((left, right) => left.label.localeCompare(right.label, 'zh-CN'))
}
function applyOrderTraceQuery() {
  orderTraceQuery.value = compactText(orderTraceQueryDraft.value)
  refreshOrderCenter()
}
function clearOrderTraceQuery() {
  orderTraceQuery.value = ''
  orderTraceQueryDraft.value = ''
  refreshOrderCenter()
}
function changeOrderTraceView(event) {
  const index = Number(event.detail?.value || 0)
  orderTraceView.value = orderTraceViewOptions[index]?.value || 'all'
  refreshOrderCenter()
}
function changeOrderTraceShipment(event) {
  const index = Number(event.detail?.value || 0)
  orderTraceShipmentStatus.value = orderTraceShipmentOptions[index]?.value || 'all'
  refreshOrderCenter()
}
function selectOrderTrace(traceKey) {
  selectedOrderTraceKey.value = traceKey || ''
}
function isOrderTraceGroupExpanded(key) {
  return expandedOrderTraceGroups.value[key] !== false
}
function toggleOrderTraceGroup(key) {
  expandedOrderTraceGroups.value = {
    ...expandedOrderTraceGroups.value,
    [key]: !isOrderTraceGroupExpanded(key)
  }
}
function groupOrderTracesByMold(traces = []) {
  const groups = new Map()
  traces.forEach((trace) => {
    const label = traceMoldNo(trace) || '待补关联'
    const group = groups.get(label) || { key: label, label, total: 0, partyGroups: new Map() }
    const partyKind = orderTracePartyKind(trace)
    const partyName = orderTracePartyName(trace)
    const partyLabel = partyName ? `${ORDER_TRACE_PARTY_LABELS[partyKind]}：${partyName}` : ORDER_TRACE_PARTY_LABELS[partyKind]
    const partyKey = `${partyKind}:${partyName || '__unknown__'}`
    const party = group.partyGroups.get(partyKey) || { key: partyKey, label: partyLabel, kind: partyKind, items: [] }
    party.items.push(trace)
    group.partyGroups.set(partyKey, party)
    group.total += 1
    groups.set(label, group)
  })
  return Array.from(groups.values()).map((group) => ({
    ...group,
    partyGroups: Array.from(group.partyGroups.values()).sort((left, right) => {
      const order = ['supplier', 'processor']
      return order.indexOf(left.kind) - order.indexOf(right.kind) || left.label.localeCompare(right.label, 'zh-CN')
    })
  }))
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
  return { statusLabel, actionKind: blocker ? 'blocker' : 'next', actionLabel: blocker ? '阻塞原因' : '下一步', actionText: nextAction }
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
      occurredAt: event.occurred_at || event.occurredAt,
      isSystemRecord: isSystemSyncEvent(event)
    })
    if (rows.length >= 5) break
  }
  return rows
}
function isSystemSyncEvent(event = {}) {
  return ['erp_callback_pending', 'erp_callback_retry', 'erp_callback_sent'].includes(event.stage)
}
function formatTraceTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return compactText(value).slice(0, 16)
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
const ORDER_TRACE_PARTY_LABELS = { supplier: '供应商', processor: '加工方' }
function orderTracePartyKind(trace = {}) {
  const content = [
    trace.current_stage,
    trace.current_status_label,
    trace.responsible_role,
    trace.next_action,
    ...traceEvents(trace).flatMap((event) => [
      event.event_type,
      event.stage,
      event.status_label,
      event.responsible_role,
      event.next_action,
      payloadText(event.payload, 'businessStage', 'business_stage', 'domain', 'sourceType', 'source_type', 'bizType', 'biz_type', 'partnerType', 'partner_type')
    ])
  ].map(compactText).join(' ').toLowerCase()
  return /(outsource|entrust|processor|加工方|加工商|外协|委外)/i.test(content) ? 'processor' : 'supplier'
}
function orderTracePartyName(trace = {}) {
  for (const event of [...traceEvents(trace)].reverse()) {
    const value = payloadText(event.payload, 'partnerName', 'partner_name', 'supplierName', 'supplier_name', 'processorName', 'processor_name')
    if (value) return value
  }
  return ''
}
function payloadText(payload, ...keys) {
  const record = getRecord(payload) || {}
  for (const key of keys) {
    const value = compactText(record[key])
    if (value) return value
  }
  return ''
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
  return '等待下一步'
}
function isWorkbenchProjectExpanded(id) {
  return expandedWorkbenchProjects.value[id] !== false
}
function isWorkbenchDesignOrderExpanded(id) {
  return expandedWorkbenchDesignOrders.value[id] === true
}
function isWorkbenchOrderExpanded(id) {
  return expandedWorkbenchOrders.value[id] !== false
}
function toggleWorkbenchProject(id) {
  expandedWorkbenchProjects.value = {
    ...expandedWorkbenchProjects.value,
    [id]: !isWorkbenchProjectExpanded(id)
  }
}
function toggleWorkbenchDesignOrder(id) {
  expandedWorkbenchDesignOrders.value = {
    ...expandedWorkbenchDesignOrders.value,
    [id]: !isWorkbenchDesignOrderExpanded(id)
  }
}
function toggleWorkbenchOrder(id) {
  expandedWorkbenchOrders.value = {
    ...expandedWorkbenchOrders.value,
    [id]: !isWorkbenchOrderExpanded(id)
  }
}
function quoteToItem(notification = {}) {
  const id = text(notification.id || notification.purchaseOrderId || notification.orderNo)
  if (!id) return null
  const supplierCount = Number(notification.supplierCount || notification.supplier_count || 0)
  const quoteCount = Number(notification.quoteCount || notification.quote_count || notification.receivedQuoteCount || 0)
  const quoteResult = getRecord(notification.quoteResult || notification.quote_result) || {}
  const details = quoteDetailRows(notification)
  return {
    id,
    raw: notification,
    purchaseOrderId: notification.purchaseOrderId || notification.purchase_order_id,
    supplierName: first(notification, ['supplierName', 'supplier_name', 'partnerName'], '供应商报价'),
    orderNo: first(notification, ['orderNo', 'order_no', 'requestNo'], '-'),
    detailCount: Number(notification.detailCount || notification.detail_count || details.length || 0),
    quoteRatio: supplierCount ? `${quoteCount}/${supplierCount}` : `${quoteCount}`,
    priceLabel: quotePriceLabel(quoteResult),
    deliveryLabel: first(quoteResult, ['deliveryDate', 'delivery_date', 'deliveryDays', 'delivery_days'], '-')
  }
}
function quoteDetailRows(notification = {}) {
  const quoteResult = getRecord(notification.quoteResult || notification.quote_result) || {}
  return getArray(notification.details || notification.detailsWithQuotes || notification.details_with_quotes || notification.linePrices || notification.line_prices || quoteResult.linePrices || quoteResult.line_prices)
}
function quotePriceLabel(quoteResult = {}) {
  const price = quoteResult.finalConfirmedPrice ?? quoteResult.final_confirmed_price ?? quoteResult.price ?? quoteResult.totalPrice ?? quoteResult.total_price
  return price === undefined || price === null || price === '' ? '-' : String(price)
}
function supplierQuoteDetailRows(supplier = {}) {
  const quote = getRecord(supplier.quoteNotification) || {}
  const quoteResult = getRecord(quote.quoteResult || quote.quote_result) || {}
  return getArray(supplier.linePrices || supplier.line_prices || quote.linePrices || quote.line_prices || quoteResult.linePrices || quoteResult.line_prices || supplier.details || quote.details || quote.detailsWithQuotes || quote.details_with_quotes)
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
  return {
    id,
    raw: notification,
    title: `${supplierName} · ${statusLabel}`,
    subtitle: [
      orderNo,
      notification.onTime === false ? '晚于订单交期' : '',
      first(reply, ['remark', 'message'], ''),
      first(exception || {}, ['reason', 'message', 'remark'], '')
    ].filter(Boolean).join(' · ') || '供应商已回复',
    statusLabel,
    tone: supplierReplyTone(notification.status, notification),
    supplierName,
    orderNo,
    deliveryLabel
  }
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
  return {
    id,
    raw: notification,
    title: `${supplierName} · ${statusLabel}`,
    subtitle: [
      orderNo,
      first(notification, ['deliveryNo', 'delivery_no', 'logisticsNo', 'logistics_no'], ''),
      first(notification, ['eventAt', 'event_at', 'publishedAt', 'published_at'], '')
    ].filter(Boolean).join(' · ') || '供应商订单动态',
    statusLabel,
    tone: supplierOrderTone(notification),
    supplierName,
    orderNo,
    eventLabel: first(notification, ['deliveryNo', 'delivery_no', 'kind', 'status'], statusLabel)
  }
}
function normalizeSessionSummary(session = {}) {
  return {
    sessionId: String(session.sessionId || session.session_id || session.id || ''),
    title: session.title || session.name || session.summary || '采购人员对话',
    updatedAt: session.updatedAt || session.updated_at || session.lastMessageAt || session.last_message_at || session.createdAt || session.created_at || new Date().toISOString(),
    pinnedAt: session.pinnedAt || session.pinned_at || '',
    hasUnread: Boolean(session.hasUnread || session.has_unread),
    conversationKind: compactText(session.conversationKind || session.conversation_kind),
    status: compactText(session.status),
    roleResidentKey: compactText(session.roleResidentKey || session.role_resident_key)
  }
}
function isChatHistorySession(item = {}) {
  const title = compactText(item.title)
  const kind = compactText(item.conversationKind).toLowerCase()
  const status = compactText(item.status).toLowerCase()
  const roleResidentKey = compactText(item.roleResidentKey)
  if (!item.sessionId) return false
  if (['审批'].includes(title)) return false
  if (kind === 'todo' || kind === 'role_resident') return false
  if (roleResidentKey && (title.endsWith('常驻会话') || title.endsWith('待办事项'))) return false
  if (status.endsWith('_resident') || status.includes('resident')) return false
  if (title.includes('常驻会话') || title.includes('常驻对话')) return false
  return true
}
function isArchivedHistorySession(session = {}) {
  const kind = compactText(session.conversationKind).toLowerCase()
  const status = compactText(session.status).toLowerCase()
  if (status === 'reconcile_flow_archived' || status.includes('reconcile_flow_archived')) return true
  return kind === 'reconcile_flow' && (status === 'archived' || status === 'reconcile_flow_archived' || status.includes('archived'))
}
function historyTime(value) {
  const time = new Date(value).getTime()
  return Number.isFinite(time) ? time : 0
}
function compareHistorySessions(left, right) {
  const leftPinned = Boolean(left?.pinnedAt)
  const rightPinned = Boolean(right?.pinnedAt)
  if (leftPinned !== rightPinned) return leftPinned ? -1 : 1
  if (leftPinned && rightPinned) return historyTime(right.pinnedAt) - historyTime(left.pinnedAt)
  return historyTime(right?.updatedAt) - historyTime(left?.updatedAt)
}
function buildHistoryGroups(sessions = []) {
  const topGroups = [
    { label: '置顶', sessions: sessions.filter((item) => item.pinnedAt) },
    { label: '正在对话中的会话', sessions: sessions.filter((item) => !item.pinnedAt && !isArchivedHistorySession(item)) },
    { label: '已归档的会话', sessions: sessions.filter((item) => !item.pinnedAt && isArchivedHistorySession(item)) }
  ].filter((group) => group.sessions.length > 0)
  return topGroups.flatMap((topGroup) => {
    if (topGroup.label === '置顶') return topGroup
    return ['今天', '昨天', '近七天', '更早'].map((label) => ({
      label: `${topGroup.label} · ${label}`,
      sessions: topGroup.sessions.filter((item) => dateGroup(item.updatedAt) === label)
    })).filter((group) => group.sessions.length > 0)
  })
}
function toggleHistoryExpanded() { historyExpanded.value = !historyExpanded.value }
function loadLocalSessions() { const rows = uni.getStorageSync(STORAGE_KEY); localSessions.value = (Array.isArray(rows) ? rows : []).map(normalizeSessionSummary).filter(isChatHistorySession).sort(compareHistorySessions); saveLocalSessions() }
function saveLocalSessions() { uni.setStorageSync(STORAGE_KEY, localSessions.value.slice(0, 50)) }
function upsertLocalSession(session = {}) { const item = normalizeSessionSummary(session); if (!isChatHistorySession(item)) return; localSessions.value = [item, ...localSessions.value.filter((row) => row.sessionId !== item.sessionId)].sort(compareHistorySessions).slice(0, 50); saveLocalSessions() }
function normalizeSessionSummaryFromResponse(res = {}, fallbackTitle = '采购人员对话') {
  const data = getRecord(res.data) || {}
  const state = getRecord(res.state) || getRecord(data.state) || {}
  return normalizeSessionSummary({
    sessionId: data.session_id || data.sessionId || state.session_id || state.sessionId || sessionId.value,
    title: data.title || state.title || fallbackTitle,
    updatedAt: data.updated_at || data.updatedAt || state.updated_at || state.updatedAt || new Date().toISOString(),
    pinnedAt: data.pinned_at || data.pinnedAt || state.pinned_at || state.pinnedAt || '',
    hasUnread: data.has_unread || data.hasUnread || state.has_unread || state.hasUnread,
    conversationKind: data.conversation_kind || data.conversationKind || state.conversation_kind || state.conversationKind || 'chat',
    status: data.status || state.status,
    roleResidentKey: data.role_resident_key || data.roleResidentKey || state.role_resident_key || state.roleResidentKey || 'purchase_user'
  })
}
function mergeSessionSummaries(sessions = []) {
  const map = new Map()
  ;sessions.map(normalizeSessionSummary).forEach((item) => {
    if (!isChatHistorySession(item)) return
    const current = map.get(item.sessionId)
    if (!current || new Date(item.updatedAt).getTime() >= new Date(current.updatedAt).getTime()) {
      map.set(item.sessionId, item)
    }
  })
  localSessions.value = Array.from(map.values()).sort(compareHistorySessions).slice(0, 50)
  saveLocalSessions()
}
async function loadRemoteSessions() {
  sessionHistoryLoading.value = true
  sessionHistoryError.value = ''
  try {
    const res = await purchaseAiWorkbenchApi.listSidebarSessionSummaries('purchase_user')
    if (res.code !== API_CODE_SUCCESS) {
      sessionHistoryError.value = localSessions.value.length ? '' : (res.message || '历史会话加载失败')
      return
    }
    mergeSessionSummaries(getArray(res.data))
  } finally {
    sessionHistoryLoading.value = false
  }
}
function removeLocalSession(value) { localSessions.value = localSessions.value.filter((item) => item.sessionId !== value); saveLocalSessions() }
function dateGroup(value) { const date = new Date(value); if (Number.isNaN(date.getTime())) return '更早'; const start = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime(); const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(); const diff = Math.floor((start - target) / 86400000); return diff <= 0 ? '今天' : diff === 1 ? '昨天' : diff <= 7 ? '近七天' : '更早' }
function formatRelativeTime(value) { const date = new Date(value); if (Number.isNaN(date.getTime())) return ''; const diff = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000)); return diff < 1 ? '刚刚' : diff < 60 ? `${diff} 分钟` : diff < 1440 ? `${Math.floor(diff / 60)} 小时` : `${Math.floor(diff / 1440)} 天` }
function formatTime(value) { if (!value) return '-'; const date = new Date(value); if (Number.isNaN(date.getTime())) return String(value).slice(0, 16); const pad = (n) => String(n).padStart(2, '0'); return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}` }

async function ensureCurrentSession(title = '采购人员对话', options = {}) {
  const applyCreatedSession = options.applyCreatedSession !== false
  if (currentMode.value === 'chat' && sessionId.value) return sessionId.value
  const res = await purchaseAiWorkbenchApi.createPurchaseChatSession(title)
  if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '创建采购人员 AI 对话失败'); return '' }
  sessionId.value = res.data?.session_id || ''
  currentMode.value = 'chat'
  upsertLocalSession(normalizeSessionSummaryFromResponse(res, title))
  if (applyCreatedSession) applySession(res)
  return sessionId.value
}
function isResidentDataMode() {
  return currentMode.value === 'resident' || currentMode.value === 'orderCenter'
}
async function ensureResidentSession(options = {}) {
  const res = await purchaseAiWorkbenchApi.getBuyerResidentSession()
  if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '加载采购人员工作台失败'); return '' }
  residentSessionId.value = res.data?.session_id || residentSessionId.value
  sessionId.value = ''
  currentMode.value = options.mode || 'resident'
  purchaseWorkbenchOpen.value = currentMode.value === 'orderCenter'
  applySession(res)
  return residentSessionId.value
}
async function loadCurrentSession() {
  const id = isResidentDataMode() ? residentSessionId.value : sessionId.value
  if (!id) return
  const res = await purchaseAiWorkbenchApi.getSession(id)
  if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '加载会话失败'); return }
  applySession(res)
  await refreshSessionEventSnapshot({ rebuildMessages: true })
}
async function loadPurchaseWorkbenchOrders() {
  purchaseWorkbenchLoading.value = true
  purchaseWorkbenchError.value = ''
  try {
    const res = await purchaseAiWorkbenchApi.listPurchaseOrders()
    if (res.code !== API_CODE_SUCCESS) {
      purchaseWorkbenchError.value = res.message || '采购订单读取失败'
      return
    }
    purchaseWorkbenchOrders.value = getArray(res.data)
  } finally {
    purchaseWorkbenchLoading.value = false
  }
}
async function loadRoleQueueSummary() {
  const res = await purchaseAiWorkbenchApi.getRoleQueueSummary('purchase_user')
  if (res.code === API_CODE_SUCCESS) {
    roleQueueSummary.value = getRecord(res.data) || null
  }
}
async function loadAgentTasks() {
  taskQueueLoading.value = true
  taskQueueError.value = ''
  try {
    const res = await purchaseAiWorkbenchApi.listAgentTasks({ role_key: 'purchase_user', limit: 100 })
    if (res.code === API_CODE_SUCCESS) {
      agentTasks.value = getArray(res.data)
      return
    }
    agentTasks.value = []
    taskQueueError.value = res.message || '加载当前待办任务失败'
  } finally {
    taskQueueLoading.value = false
  }
}
async function loadBuyerReceiveSites() {
  const res = await purchaseAiWorkbenchApi.listBuyerTaskReceiveSites()
  if (res.code === API_CODE_SUCCESS) {
    buyerReceiveSites.value = getArray(res.data)
  }
}
async function loadOrderTraces() {
  orderTraceLoading.value = true
  orderTraceError.value = ''
  try {
    const res = await purchaseAiWorkbenchApi.listProcurementTraces({
      q: orderTraceQuery.value || null,
      role_key: 'purchase_user',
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
    if (orderTraceView.value !== 'reconciled' && !orderTraceQuery.value && orderTraceRows.value.some((trace) => Number(trace.unread_count || 0) > 0)) {
      purchaseAiWorkbenchApi.markProcurementTracesRead({ role_key: 'purchase_user' })
    }
  } finally {
    orderTraceLoading.value = false
  }
}
async function refreshSessionEventSnapshot(options = {}) {
  const id = isResidentDataMode() ? residentSessionId.value : sessionId.value
  if (!id) return
  const res = await purchaseAiWorkbenchApi.getEventSnapshot(id)
  if (res.code === API_CODE_SUCCESS) {
    const events = mergePersistedAndSnapshotEvents(getArray(res.data), buildSnapshotEventsFromState(sessionState.value))
    sessionState.value = { ...sessionState.value, events }
    if (options.rebuildMessages) {
      messages.value = buildEventMessages(sessionState.value.events)
      scrollBottom()
    }
  }
}
async function refreshResidentTodo() {
  loading.value = true
  try {
    await ensureResidentSession()
    await Promise.all([loadRoleQueueSummary(), loadAgentTasks(), loadBuyerReceiveSites(), refreshSessionEventSnapshot(), loadPurchaseWorkbenchOrders()])
  } finally {
    loading.value = false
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
async function refreshCurrentRoleView() {
  if (currentMode.value === 'orderCenter') {
    await refreshOrderCenter()
    return
  }
  await refreshResidentTodo()
}
async function refreshWorkbench() {
  if (currentMode.value === 'resident') {
    await refreshCurrentRoleView()
    return
  }
  if (currentMode.value === 'orderCenter') {
    await refreshOrderCenter()
    return
  }
  await loadCurrentSession()
}
async function togglePurchaseWorkbench() {
  purchaseWorkbenchOpen.value = !purchaseWorkbenchOpen.value
  if (purchaseWorkbenchOpen.value && !purchaseWorkbenchOrders.value.length) {
    await loadPurchaseWorkbenchOrders()
  }
}
function openChatWithPrompt(prompt) {
  startNewChat()
  inputText.value = prompt
  scrollBottom()
}
function fillPrompt(item) {
  openChatWithPrompt(`请帮我处理 ${item.orderLabel} 的 ${item.actionLabel}，重点看 ${item.nextStepLabel}。`)
}
function handleWorkbenchPrimary(item) {
  if (item.canPublish || item.tone === 'pending') {
    openGroupDetail(item)
    return
  }
  fillPrompt(item)
}
function analyzeWorkbenchGroup(item) {
  openChatWithPrompt(`请分析 ${item.orderLabel} 的 ${item.title || item.actionLabel}，重点查看物料明细、供应商状态、风险和下一步动作。`)
}
function numericId(value) {
  const raw = compactText(value).replace(/^dispatch:/, '').replace(/^group:/, '').replace(/^order:/, '')
  return /^\d+$/.test(raw) ? raw : ''
}
function supplierGroupId(order = {}, supplier = {}) {
  return numericId(supplier.groupId || supplier.group_id || order.sourceOrder?.groupId || order.sourceOrder?.group_id || order.sourceOrder?.splitGroupId || order.sourceOrder?.split_group_id || getRecord(order.sourceOrder?.payload)?.groupId || getRecord(order.sourceOrder?.payload)?.splitGroupId)
}
function supplierIdValue(supplier = {}) {
  return numericId(supplier.supplierId || supplier.supplier_id || supplier.supplierCode || supplier.supplier_code)
}
function sendSupplierInquiry(order = {}, supplier = {}) {
  openChatWithPrompt(`请向 ${supplier.supplierName || '供应商'} 发起 ${order.label || '当前采购订单'} 的询价，并同步当前询价状态。`)
}
async function remindSupplierQuote(order = {}, supplier = {}) {
  const groupId = supplierGroupId(order, supplier)
  const supplierId = supplierIdValue(supplier)
  const dispatchId = numericId(supplier.dispatchId || supplier.dispatch_id || supplier.id)
  if (!groupId || !supplierId) {
    openChatWithPrompt(`请提醒 ${supplier.supplierName || '供应商'} 尽快回复 ${order.label || '当前订单'} 的报价。`)
    return
  }
  workflowSubmitting.value = true
  try {
    const res = await purchaseAiWorkbenchApi.remindQuote({ groupId, supplierId, dispatchId: dispatchId || undefined })
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '提醒报价失败')
      return
    }
    toast.showSuccessToast('已发送报价提醒')
  } finally {
    workflowSubmitting.value = false
  }
}
function followupSupplierOrder(order = {}, supplier = {}) {
  openChatWithPrompt(`请帮我跟进 ${order.label || '当前订单'} 的供应商接单和发货状态，供应商：${supplier.supplierName || '-'}。`)
}
function reportSupplierException(order = {}, supplier = {}) {
  const materials = orderMaterialRows(order)
    .slice(0, 5)
    .map((item, index) => `${index + 1}. ${item.name}，总数${item.total}，已发${item.delivered}，已入${item.inbound}`)
    .join('；')
  openChatWithPrompt(`异常上报 ${order.label || '当前订单'}，供应商：${supplier.supplierName || '-'}。请协助登记供应商发货或交付异常，并确认后续处理动作。${materials ? `物料明细：${materials}` : ''}`)
}
function orderMaterialRows(order = {}) {
  const details = orderDetails(order.sourceOrder || order)
  return details.map((detail) => {
    const total = first(detail, ['totalQuantity', 'total_quantity', 'quantity', 'qty', 'orderQty', 'order_qty', 'count'], '0')
    const delivered = first(detail, ['deliveredQuantity', 'delivered_quantity', 'shippedQuantity', 'shipped_quantity', 'deliveryQty', 'delivery_qty', 'sentQty', 'sent_qty'], '0')
    const inbound = first(detail, ['inboundQuantity', 'inbound_quantity', 'receivedQuantity', 'received_quantity', 'arrivalQty', 'arrival_qty', 'inQty', 'in_qty'], '0')
    const materialNo = first(detail, ['materialNo', 'material_no', 'itemCode', 'item_code', 'partNo', 'part_no'], '')
    const moldNo = first(detail, ['moldNo', 'mold_no', 'projectNo', 'project_no'], '')
    const name = first(detail, ['materialName', 'material_name', 'partName', 'part_name', 'itemName', 'item_name', 'name'], materialNo || '物料')
    const status = materialDeliveryStatus(total, delivered, inbound, detail)
    return {
      name,
      meta: [materialNo, moldNo].filter(Boolean).join(' / ') || '-',
      total,
      delivered,
      inbound,
      statusLabel: status.label,
      statusTone: status.tone,
      previewUrl: quoteDrawingPreviewUrl(detail, detail),
      downloadUrl: quoteDrawingDownloadUrl(detail, detail),
      fileName: first(detail, ['drawingFileName', 'drawing_file_name', 'drawingName', 'drawing_name', 'fileName', 'file_name'], name || 'drawing'),
      materialName: name,
      specification: first(detail, ['specification', 'spec', 'materialSpec', 'material_spec'], materialNo)
    }
  })
}
function materialDeliveryStatus(total, delivered, inbound, detail = {}) {
  const explicit = compactText(first(detail, ['deliveryStatus', 'delivery_status', 'shippingStatus', 'shipping_status', 'shipmentStatus', 'shipment_status', 'arrivalStatus', 'arrival_status', 'inboundStatus', 'inbound_status', 'receiveStatus', 'receive_status', 'deliveryState', 'delivery_state', 'statusLabel', 'status_label', 'status'], ''))
  const totalNumber = Number(total || 0)
  const deliveredNumber = Number(delivered || 0)
  const inboundNumber = Number(inbound || 0)
  if (totalNumber > 0 && inboundNumber >= totalNumber) return { label: '已入库', tone: 'done' }
  if (inboundNumber > 0) return { label: '部分入库', tone: 'active' }
  if (totalNumber > 0 && deliveredNumber >= totalNumber) return { label: '已发货', tone: 'active' }
  if (deliveredNumber > 0) return { label: '部分发货', tone: 'active' }
  const normalized = normalizeMaterialStatus(explicit)
  if (normalized) return normalized
  return { label: '未发货', tone: 'pending' }
}
function normalizeMaterialStatus(status) {
  const raw = compactText(status)
  if (!raw) return null
  const value = raw.toLowerCase().replace(/[\s-]+/g, '_')
  const map = {
    not_shipped: { label: '未发货', tone: 'pending' },
    unshipped: { label: '未发货', tone: 'pending' },
    pending_delivery: { label: '未发货', tone: 'pending' },
    pending_shipment: { label: '未发货', tone: 'pending' },
    waiting_shipment: { label: '未发货', tone: 'pending' },
    followup: { label: '跟单中', tone: 'active' },
    following: { label: '跟单中', tone: 'active' },
    following_up: { label: '跟单中', tone: 'active' },
    in_followup: { label: '跟单中', tone: 'active' },
    shipped: { label: '已发货', tone: 'active' },
    shipping: { label: '发货中', tone: 'active' },
    delivering: { label: '发货中', tone: 'active' },
    delivery_created: { label: '跟单中', tone: 'active' },
    supplier_delivery_created: { label: '跟单中', tone: 'active' },
    shipment_created: { label: '跟单中', tone: 'active' },
    partially_shipped: { label: '部分发货', tone: 'active' },
    partial_shipped: { label: '部分发货', tone: 'active' },
    partially_inbound: { label: '部分入库', tone: 'active' },
    partial_inbound: { label: '部分入库', tone: 'active' },
    inbound: { label: '已入库', tone: 'done' },
    received: { label: '已入库', tone: 'done' },
    inbound_completed: { label: '已入库', tone: 'done' },
    received_completed: { label: '已入库', tone: 'done' },
    all_inbound: { label: '已入库', tone: 'done' },
    completed: { label: '已入库', tone: 'done' },
    done: { label: '已入库', tone: 'done' },
    exception: { label: '异常', tone: 'danger' },
    abnormal: { label: '异常', tone: 'danger' },
    delayed: { label: '延期', tone: 'danger' },
    returned: { label: '退回', tone: 'danger' },
    rejected: { label: '拒收', tone: 'danger' }
  }
  return map[value] || { label: raw, tone: materialStatusTone(raw) }
}
function materialStatusTone(label) {
  const value = compactText(label)
  if (value.includes('入库') || value.includes('完成')) return 'done'
  if (value.includes('发') || value.includes('跟')) return 'active'
  if (value.includes('异常') || value.includes('退')) return 'danger'
  return 'pending'
}
function openSupplierQuoteDetail(supplier = {}) {
  if (supplier.quoteNotification) {
    const item = quoteToItem(supplier.quoteNotification)
    if (item) {
      openQuoteDetail(item)
      return
    }
  }
  if (supplier.hasQuote) {
    popupMode.value = 'quoteApproval'
    popupTaskItem.value = null
    popupTitle.value = supplier.orderNo || supplier.supplierName || '报价详情'
    popupSubtitle.value = '报价详情'
    quoteApprovalCanSubmit.value = false
    const summary = buildQuoteApprovalSummary({}, supplier, supplier.quoteNotification || null)
    quoteApprovalSummary.value = summary.items
    quoteApprovalSupplier.value = summary.supplier
    quoteApprovalReason.value = summary.reason
    quoteApprovalRemark.value = summary.remark
    quoteApprovalLines.value = buildQuoteApprovalLines({}, supplier, supplier.quoteNotification || null)
    popupRows.value = []
    popupActions.value = []
    detailPopup.value?.open('bottom')
    return
  }
  popupMode.value = 'detail'
  popupTaskItem.value = null
  popupTitle.value = `${supplier.supplierName || '供应商'} · ${supplier.statusLabel || '报价状态'}`
  popupSubtitle.value = supplier.supplierMeta || ''
  popupRows.value = [
    { title: '报价', subtitle: supplier.priceLabel },
    { title: '交期', subtitle: supplier.deliveryLabel },
    { title: '回复时间', subtitle: supplier.timeLabel }
  ].filter((row) => row.subtitle && row.subtitle !== '-')
  popupActions.value = []
  detailPopup.value?.open('bottom')
}
function compareSupplierForOrder(order = {}) {
  const quoted = getArray(order.supplierQueue).filter((supplier) => supplier.quoteNotification || (supplier.priceLabel && supplier.priceLabel !== '-'))
  return quoted.sort((left, right) => Number(left.priceLabel || Infinity) - Number(right.priceLabel || Infinity))[0] || getArray(order.supplierQueue)[0] || null
}
function formatQuoteTime(value) {
  const textValue = compactText(value)
  return textValue ? textValue.replace('T', ' ').slice(0, 16) : '-'
}
function buildQuoteApprovalSummary(order = {}, supplier = {}, notification = null) {
  const quoteResult = getRecord(notification?.quoteResult || notification?.quote_result) || {}
  const supplierName = supplier?.supplierName || notification?.supplierName || notification?.supplier_name || '-'
  const supplierCode = supplier?.supplierCode || notification?.supplierCode || notification?.supplier_code || ''
  const supplierLabel = [supplierCode, supplierName].filter(Boolean).join(' / ')
  const quotedAt = notification?.quotedAt || notification?.quoted_at || quoteResult.quotedAt || supplier?.quotedAt
  const delivery = quoteResult.deliveryDate || quoteResult.delivery_date || supplier?.deliveryLabel || '-'
  const totalPrice = quoteResult.finalConfirmedPrice || quoteResult.final_confirmed_price || quoteResult.totalPrice || quoteResult.total_price || supplier?.priceLabel || '-'
  const supplierCount = notification?.supplierCount || notification?.supplier_count || getArray(order.supplierQueue).length || 1
  const quoteCount = notification?.quoteCount || notification?.quote_count || getArray(order.supplierQueue).filter((item) => item.quoteNotification || item.priceLabel !== '-').length || 1
  return {
    supplier: supplierLabel || supplierName,
    reason: '当前报价需先提交价格审批，总经理审批通过后再生成采购订单。',
    remark: quoteResult.remark || '拆单完成后系统自动决策路由',
    items: [
      { label: '供应商', value: supplierLabel || supplierName },
      { label: '提交时间', value: formatQuoteTime(quotedAt) },
      { label: '已收报价', value: `${quoteCount}/${supplierCount} 家` },
      { label: '总报价', value: totalPrice },
      { label: '交期', value: delivery },
      { label: '备注', value: quoteResult.remark || '-' }
    ]
  }
}
function buildQuoteApprovalLines(order = {}, supplier = {}, notification = null) {
  const quoteResult = getRecord(notification?.quoteResult || notification?.quote_result) || {}
  const supplierRows = supplierQuoteDetailRows(supplier)
  const linePrices = supplierRows.length ? supplierRows : getArray(notification?.linePrices || notification?.line_prices || quoteResult.linePrices || quoteResult.line_prices)
  const details = notification ? quoteDetailRows(notification) : getArray(order.groups).flatMap((group) => getArray(group.details))
  const rows = linePrices.length ? linePrices : details
  return rows.map((row, index) => {
    const detail = details[index] || row
    const price = first(row, ['quotedPrice', 'quoted_price', 'unitPrice', 'unit_price', 'price'], first(detail, ['quotedPrice', 'price'], supplier?.priceLabel || '-'))
    const materialName = first(row, ['materialName', 'material_name', 'itemName', 'item_name', 'name'], first(detail, ['materialName', 'material_name', 'itemName', 'name'], `物料 ${index + 1}`))
    return {
      requestDetailId: row.requestDetailId || row.request_detail_id || row.detailId || row.detail_id || detail.requestDetailId || detail.request_detail_id || detail.id,
      materialName,
      specification: first(row, ['specification', 'spec', 'model'], first(detail, ['specification', 'spec', 'model'], '-')),
      quantity: first(row, ['quantity', 'qty'], first(detail, ['quantity', 'qty'], '-')),
      quotedPrice: price,
      lowestUnitPrice: first(row, ['lowestUnitPrice', 'lowest_unit_price'], price),
      lowestSupplierName: first(row, ['lowestSupplierName', 'lowest_supplier_name'], supplier?.supplierName || '-'),
      approvalUnitPrice: price === '-' ? '' : String(price),
      previewUrl: quoteDrawingPreviewUrl(row, detail),
      downloadUrl: quoteDrawingDownloadUrl(row, detail),
      fileName: first(row, ['drawingFileName', 'drawing_file_name', 'drawingName', 'drawing_name', 'fileName', 'file_name'], first(detail, ['drawingFileName', 'drawing_file_name', 'drawingName', 'drawing_name', 'fileName', 'file_name'], materialName || 'drawing'))
    }
  })
}
function quoteDrawingPreviewUrl(row = {}, detail = {}) {
  return first(row, ['drawingPreviewUrl', 'drawing_preview_url', 'previewUrl', 'preview_url'], first(detail, ['drawingPreviewUrl', 'drawing_preview_url', 'previewUrl', 'preview_url'], ''))
}
function quoteDrawingDownloadUrl(row = {}, detail = {}) {
  return first(row, ['drawingDownloadUrl', 'drawing_download_url', 'downloadUrl', 'download_url'], first(detail, ['drawingDownloadUrl', 'drawing_download_url', 'downloadUrl', 'download_url'], quoteDrawingPreviewUrl(row, detail)))
}
const ERP_DRAWING_FILE_PATH_PREFIXES = ['/design/upload/', '/entrust/drawing/', '/profile/']
function resolveCaigouFileUrl(url) {
  const value = compactText(url)
  if (!value) return ''
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  const proxyPath = '/api/procurement-agent'
  if (/^(blob:|data:)/i.test(value)) return value
  try {
    const parsed = new URL(value, 'http://agent.local')
    const path = `${parsed.pathname}${parsed.search}${parsed.hash}`
    const erpPath = path.replace(/^\/(?:dev-api|prod-api)(?=\/)/, '')
    if (path.startsWith(proxyPath)) return `${base}${path}`
    if (ERP_DRAWING_FILE_PATH_PREFIXES.some((prefix) => erpPath.startsWith(prefix))) return `${base}${proxyPath}${erpPath}`
    if (/^https?:\/\//i.test(value)) return value
    return `${base}${path.startsWith('/api/') ? path : `/${path.replace(/^\/+/, '')}`}`
  } catch (error) {
    if (/^https?:\/\//i.test(value)) return value
    return `${base}${value.startsWith('/') ? value : `/${value}`}`
  }
}
function caigouFileHeaders() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return token ? {
    'x-procurement-token': `Bearer ${token}`,
    'x-erp-token': `Bearer ${token}`,
    'x-erp-authorization': `Bearer ${token}`
  } : {}
}
function isPriceApprovalRequired(updated = {}) {
  const payload = getRecord(updated.payload) || {}
  return updated.status === 'price_approval_required' || updated.businessStage === 'price_approval' || updated.business_stage === 'price_approval' || payload.priceApprovalRequired === true || payload.price_approval_required === true
}
function buildPriceApprovalFromUpdated(updated = {}, order = {}, supplier = {}, notification = null) {
  const payload = getRecord(updated.payload) || {}
  const approval = getRecord(payload.priceApproval || payload.price_approval) || {}
  const lines = getArray(approval.lines).map((line, index) => {
    const price = line.quotedUnitPrice ?? line.quoted_unit_price ?? line.unitPrice ?? line.unit_price ?? ''
    return {
      requestDetailId: line.requestDetailId || line.request_detail_id || line.detailId || line.detail_id,
      materialName: first(line, ['materialName', 'material_name', 'itemName', 'item_name', 'name'], `物料 ${index + 1}`),
      specification: first(line, ['specification', 'spec', 'model'], '-'),
      quantity: line.quantity ?? line.qty ?? line.groupQuantity ?? line.group_quantity ?? '-',
      quotedPrice: price === '' ? '-' : String(price),
      lowestUnitPrice: line.lowestUnitPrice ?? line.lowest_unit_price ?? price ?? '-',
      lowestSupplierName: first(line, ['lowestSupplierName', 'lowest_supplier_name'], '-'),
      approvalUnitPrice: '',
      previewUrl: quoteDrawingPreviewUrl(line, line),
      downloadUrl: quoteDrawingDownloadUrl(line, line),
      fileName: first(line, ['drawingFileName', 'drawing_file_name', 'drawingName', 'drawing_name', 'fileName', 'file_name'], first(line, ['materialName', 'material_name'], 'drawing'))
    }
  }).filter((line) => line.requestDetailId !== undefined && line.requestDetailId !== null)
  const supplierName = first(approval, ['supplierName', 'supplier_name'], supplier?.supplierName || notification?.supplierName || notification?.supplier_name || '-')
  const supplierCode = first(approval, ['supplierCode', 'supplier_code'], supplier?.supplierCode || notification?.supplierCode || notification?.supplier_code || '')
  const supplierLabel = [supplierCode, supplierName].filter(Boolean).join(' / ') || supplierName
  return {
    groupId: approval.groupId || approval.group_id || payload.groupId || payload.splitGroupId || payload.split_group_id || supplierGroupId(order, supplier),
    supplierId: approval.supplierId || approval.supplier_id || supplierIdValue(supplier) || notification?.supplierId || notification?.supplier_id,
    supplier: supplierLabel,
    reason: approval.blockReason || approval.block_reason || payload.erpAwardError || '当前报价需先提交价格审批，总经理审批通过后再生成采购订单。',
    remark: approval.remark || '',
    summary: [
      { label: '供应商', value: supplierLabel },
      { label: '提交时间', value: formatQuoteTime(approval.quotedAt || approval.quoted_at || notification?.quotedAt || notification?.quoted_at) },
      { label: '已收报价', value: '-' },
      { label: '总报价', value: approval.finalConfirmedPrice || approval.final_confirmed_price || approval.totalPrice || approval.total_price || '-' },
      { label: '交期', value: approval.deliveryDate || approval.delivery_date || '-' },
      { label: '备注', value: approval.remark || '-' }
    ],
    lines
  }
}
function isImageDrawingUrl(url) {
  return /\.(png|jpe?g|gif|webp|bmp)$/i.test(String(url || '').split('?')[0])
}
function safeDrawingFileName(value) {
  return compactText(value)?.replace(/[\\/:*?"<>|]+/g, '_') || 'drawing'
}
function openDrawingPreviewPopup(line = {}) {
  drawingPreviewTitle.value = line.materialName || line.fileName || '图纸预览'
  drawingPreviewSubtitle.value = [line.specification, line.fileName].filter(Boolean).join(' · ')
  drawingPreviewImageUrl.value = ''
  drawingPreviewLoading.value = true
  drawingPreviewPopup.value?.open('center')
}
function closeDrawingPreview() {
  drawingPreviewPopup.value?.close()
  drawingPreviewImageUrl.value = ''
  drawingPreviewLoading.value = false
}
function openDrawingPreviewImage() {
  if (drawingPreviewImageUrl.value) {
    uni.previewImage({ urls: [drawingPreviewImageUrl.value], current: drawingPreviewImageUrl.value })
  }
}
function triggerH5DrawingDownload(url, fileName) {
  fetch(url, { headers: caigouFileHeaders() })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.blob()
    })
    .then((blob) => {
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = fileName
      anchor.rel = 'noreferrer'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000)
    })
    .catch(() => toast.showErrorToast('图纸下载失败'))
}
function previewQuoteDrawing(line = {}) {
  const url = resolveCaigouFileUrl(line.previewUrl || line.downloadUrl)
  if (!url) { toast.showErrorToast('当前明细没有可预览的图纸'); return }
  openDrawingPreviewPopup(line)
  uni.downloadFile({
    url,
    header: caigouFileHeaders(),
    success: (res) => {
      drawingPreviewLoading.value = false
      if (res.statusCode && res.statusCode >= 400) { toast.showErrorToast('图纸预览失败'); closeDrawingPreview(); return }
      if (isImageDrawingUrl(url)) {
        drawingPreviewImageUrl.value = res.tempFilePath
        return
      }
      closeDrawingPreview()
      uni.openDocument({
        filePath: res.tempFilePath,
        showMenu: true,
        fail: () => uni.setClipboardData({ data: url, success: () => toast.showSuccessToast('图纸链接已复制，请在浏览器中打开') })
      })
    },
    fail: () => {
      closeDrawingPreview()
      uni.setClipboardData({ data: url, success: () => toast.showSuccessToast('图纸链接已复制，请在浏览器中打开') })
    }
  })
}
function downloadQuoteDrawing(line = {}) {
  const url = resolveCaigouFileUrl(line.downloadUrl || line.previewUrl)
  if (!url) { toast.showErrorToast('当前明细没有可下载的图纸'); return }
  const fileName = safeDrawingFileName(line.fileName || line.materialName)
  // #ifdef H5
  triggerH5DrawingDownload(url, fileName)
  return
  // #endif
  uni.downloadFile({
    url,
    header: caigouFileHeaders(),
    success: (res) => {
      if (res.statusCode && res.statusCode >= 400) { toast.showErrorToast('图纸下载失败'); return }
      uni.saveFile({
        tempFilePath: res.tempFilePath,
        success: () => toast.showSuccessToast('图纸已保存'),
        fail: () => {
          uni.openDocument({
            filePath: res.tempFilePath,
            showMenu: true,
            fail: () => uni.setClipboardData({ data: url, success: () => toast.showSuccessToast('图纸链接已复制，请在浏览器中打开') })
          })
        }
      })
    },
    fail: () => toast.showErrorToast('图纸下载失败')
  })
}
async function submitOrderCompare(order) {
  const purchaseOrderId = order.purchaseOrderId || order.sourceOrder?.id
  if (!purchaseOrderId) { toast.showErrorToast('缺少采购订单ID'); return }
  const supplier = compareSupplierForOrder(order)
  const notification = supplier?.quoteNotification || null
  workflowSubmitting.value = true
  let updated = null
  try {
    const res = await purchaseAiWorkbenchApi.submitQuotes(purchaseOrderId)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '截单比价失败')
      return
    }
    updated = getRecord(res.data) || {}
  } finally {
    workflowSubmitting.value = false
  }
  if (!isPriceApprovalRequired(updated)) {
    toast.showSuccessToast('已截单比价')
    closeDetailPopup()
    await refreshCurrentRoleView()
    return
  }
  const approvalDraft = buildPriceApprovalFromUpdated(updated, order, supplier, notification)
  if (!approvalDraft.groupId || !approvalDraft.supplierId || !approvalDraft.lines.length) {
    toast.showErrorToast('后端未返回可提交的价格审批草稿')
    await refreshCurrentRoleView()
    return
  }
  popupMode.value = 'quoteApproval'
  popupTaskItem.value = null
  popupTitle.value = notification ? (notification.orderNo || order.label) : order.label
  popupSubtitle.value = '报价详情'
  quoteApprovalCanSubmit.value = true
  quoteApprovalSummary.value = approvalDraft.summary
  quoteApprovalSupplier.value = approvalDraft.supplier
  quoteApprovalReason.value = approvalDraft.reason
  quoteApprovalRemark.value = approvalDraft.remark
  quoteApprovalLines.value = approvalDraft.lines
  popupRows.value = []
  popupActions.value = [
    { key: 'submit-compare', label: '提交价格审批', primary: true, handler: () => submitPriceApproval(order, supplier, notification, approvalDraft) }
  ]
  detailPopup.value?.open('bottom')
}
async function submitPriceApproval(order = {}, supplier = {}, notification = null, approvalDraft = null) {
  const purchaseOrderId = order.purchaseOrderId || order.sourceOrder?.id || notification?.purchaseOrderId || notification?.purchase_order_id
  if (!purchaseOrderId) { toast.showErrorToast('缺少采购订单ID'); return }
  const groupId = approvalDraft?.groupId || supplierGroupId(order, supplier) || notification?.groupId || notification?.group_id
  const supplierId = approvalDraft?.supplierId || supplierIdValue(supplier) || notification?.supplierId || notification?.supplier_id || supplier.supplierCode
  if (!groupId || !supplierId) { toast.showErrorToast('缺少拆单组或供应商ID'); return }
  const lines = quoteApprovalLines.value
    .map((line) => ({
      requestDetailId: line.requestDetailId,
      unitPrice: Number(line.approvalUnitPrice)
    }))
    .filter((line) => line.requestDetailId !== undefined && line.requestDetailId !== null && Number.isFinite(line.unitPrice) && line.unitPrice > 0)
  if (!priceApprovalReady.value || lines.length !== quoteApprovalLines.value.length) { toast.showErrorToast('请填写每一行审批单价'); return }
  workflowSubmitting.value = true
  try {
    const res = await purchaseAiWorkbenchApi.submitPriceApproval(purchaseOrderId, {
      groupId,
      supplierId,
      remark: quoteApprovalRemark.value,
      lines
    })
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '提交价格审批失败')
      return
    }
    toast.showSuccessToast('已提交价格审批')
    closeDetailPopup()
    await refreshCurrentRoleView()
  } finally {
    workflowSubmitting.value = false
  }
}
function openWorkbenchGroupDetail(group = {}) {
  const item = group.item || {}
  if (item.canPublish || item.tone === 'pending') {
    openGroupDetail(item)
    return
  }
  popupMode.value = 'detail'
  popupTaskItem.value = null
  popupTitle.value = `${item.orderLabel || ''} · ${group.title || item.title || '明细'}`
  popupSubtitle.value = `${group.focusTitle || '当前关注'} · ${group.nextStepLabel || item.nextStepLabel || ''}`
  const detailRows = getArray(group.details).map((row) => ({
    title: first(row, ['materialName', 'material_name', 'itemName', 'item_name', 'name', '名称'], first(row, ['materialNo', 'material_no', 'itemCode', 'item_code', 'code'], '物料明细')),
    subtitle: [
      first(row, ['quantityLabel', 'quantity_label', 'quantity', 'qty', '数量'], ''),
      first(row, ['specification', 'spec', 'model', '规格'], ''),
      first(row, ['statusLabel', 'status_label', 'status'], '')
    ].filter(Boolean).join(' · ')
  }))
  popupRows.value = [
    ...getArray(group.focusItems).map((row) => ({ title: row.label, subtitle: row.value || '-' })),
    ...detailRows
  ].filter((row) => row.subtitle && row.subtitle !== '-')
  popupActions.value = [
    { key: 'analyze', label: '物料分析', handler: () => analyzeWorkbenchGroup(item) },
    { key: 'primary', label: group.actionLabel || item.actionLabel || '继续处理', primary: true, handler: () => handleWorkbenchPrimary(item) }
  ]
  detailPopup.value?.open('bottom')
}
function openGroupDetail(item) {
  if (item.canPublish || item.tone === 'pending') {
    popupMode.value = 'split'
    popupTitle.value = '拆单处理'
    popupSubtitle.value = item.orderLabel || '当前采购任务'
    popupRows.value = []
    initializePopupSplitState(item)
    popupActions.value = [
      item.task?.id ? { key: 'refresh-split', label: '刷新 ERP 拆单', handler: () => refreshSplitDetail(item) } : null,
      item.canPublish ? { key: 'publish-inquiry', label: splitPopupPublished.value ? '已发布' : '确认拆单，按 ERP 规则询价/派单', primary: true, handler: () => publishInquiry(item), disabled: splitPopupPublished.value } : null
    ].filter(Boolean)
    detailPopup.value?.open('bottom')
    return
  }
  popupMode.value = 'detail'
  popupTaskItem.value = null
  popupTitle.value = `${item.orderLabel} · ${item.title}`
  popupSubtitle.value = `${item.detailCount} 条明细`
  const groups = taskSplitGroups(item.task)
  const detailRows = groups.length
    ? groups.flatMap((group, index) => {
      const site = receiveSiteForGroup(group, index)
      return [
        { title: group.groupName || group.groupNo || `拆单分组 ${index + 1}`, subtitle: `收货点：${site.label || site.receiveSiteName}` },
        ...taskEffectiveGroupDetails(group, taskDetails(item.task)).map((row) => ({ title: first(row, ['materialName', 'itemName', 'name', '名称'], first(row, ['materialNo', 'itemCode', 'code'], '物料明细')), subtitle: [first(row, ['specification', 'spec', 'model'], ''), first(row, ['quantity', 'qty', '数量'], ''), first(row, ['unit', '单位'], ''), site.receiveSiteName].filter(Boolean).join(' · ') }))
      ]
    })
    : taskDetails(item.task).map((row) => ({ title: first(row, ['materialName', 'itemName', 'name', '名称'], first(row, ['materialNo', 'itemCode', 'code'], '物料明细')), subtitle: [first(row, ['specification', 'spec', 'model'], ''), first(row, ['quantity', 'qty', '数量'], ''), first(row, ['unit', '单位'], '')].filter(Boolean).join(' · ') }))
  popupRows.value = [
    { title: '供应商候选', subtitle: item.supplierLabel || '-' },
    { title: '下一步', subtitle: item.nextStepLabel || '-' },
    ...detailRows
  ].filter((row) => row.subtitle && row.subtitle !== '-')
  popupActions.value = [
    item.task?.id ? { key: 'refresh-split', label: '刷新 ERP 拆单', handler: () => refreshSplitDetail(item) } : null,
    item.canPublish ? { key: 'publish-inquiry', label: '发布询价', primary: true, handler: () => publishInquiry(item) } : null
  ].filter(Boolean)
  detailPopup.value?.open('bottom')
}
function openQuoteDetail(item) {
  popupMode.value = 'detail'
  popupTaskItem.value = null
  popupTitle.value = `${item.orderNo} · ${item.supplierName}`
  popupSubtitle.value = `${item.detailCount} 条报价明细`
  popupRows.value = quoteDetailRows(item.raw).map((row) => ({ title: first(row, ['materialName', 'itemName', 'name'], first(row, ['materialNo', 'itemCode', 'code'], '报价明细')), subtitle: [first(row, ['price', 'unitPrice', 'quotePrice'], ''), first(row, ['quantity', 'qty'], ''), first(row, ['deliveryDate', 'leadTime'], '')].filter(Boolean).join(' · ') }))
  popupActions.value = item.purchaseOrderId ? [{ key: 'submit-quotes', label: '截单比价', primary: true, handler: () => submitQuotes(item) }] : []
  detailPopup.value?.open('bottom')
}
function openSupplierReplyDetail(item) {
  popupMode.value = 'detail'
  popupTaskItem.value = null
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
  popupActions.value = [{ key: 'follow-reply', label: '跟进', primary: true, handler: () => fillSupplierReplyPrompt(item) }]
  detailPopup.value?.open('bottom')
}
function openSupplierOrderDetail(item) {
  popupMode.value = 'detail'
  popupTaskItem.value = null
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
  popupActions.value = [{ key: 'follow-order', label: '跟单', primary: true, handler: () => fillSupplierOrderPrompt(item) }]
  detailPopup.value?.open('bottom')
}
function fillSupplierReplyPrompt(item) {
  openChatWithPrompt(`请帮我跟进 ${item.orderNo} 的供应商回复，供应商：${item.supplierName}，状态：${item.statusLabel}。`)
}
function fillSupplierOrderPrompt(item) {
  openChatWithPrompt(`请帮我跟进 ${item.orderNo} 的供应商订单动态，供应商：${item.supplierName}，动态：${item.statusLabel}。`)
}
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
  return {
    id: `quote-${item.id}`,
    type: 'quote',
    raw: notification,
    title: `${item.supplierName} 已报价`,
    subtitle: `${item.orderNo} · 已收 ${item.quoteRatio}`,
    statusLabel: '报价',
    tone: 'success',
    actionLabel: '查看报价',
    fields: [
      { label: '明细', value: `${item.detailCount}` },
      { label: '报价', value: item.priceLabel },
      { label: '交期', value: item.deliveryLabel }
    ]
  }
}
function supplierReplyNoticeCard(notification) {
  const item = supplierReplyToItem(notification)
  if (!item) return null
  return {
    id: `reply-${item.id}`,
    type: 'reply',
    raw: notification,
    title: item.title,
    subtitle: item.subtitle,
    statusLabel: item.statusLabel,
    tone: item.tone,
    actionLabel: '查看回复',
    fields: [
      { label: '订单', value: item.orderNo },
      { label: '交期', value: item.deliveryLabel },
      { label: '供应商', value: item.supplierName }
    ]
  }
}
function supplierOrderNoticeCard(notification) {
  const item = supplierOrderToItem(notification)
  if (!item) return null
  return {
    id: `order-${item.id}`,
    type: 'supplier_order',
    raw: notification,
    title: item.title,
    subtitle: item.subtitle,
    statusLabel: item.statusLabel,
    tone: item.tone,
    actionLabel: '查看动态',
    fields: [
      { label: '订单', value: item.orderNo },
      { label: '动态', value: item.eventLabel },
      { label: '供应商', value: item.supplierName }
    ]
  }
}
function openMessageNoticeCard(card) {
  if (card.type === 'quote') {
    const item = quoteToItem(card.raw)
    if (item) openQuoteDetail(item)
    return
  }
  if (card.type === 'reply') {
    const item = supplierReplyToItem(card.raw)
    if (item) openSupplierReplyDetail(item)
    return
  }
  if (card.type === 'supplier_order') {
    const item = supplierOrderToItem(card.raw)
    if (item) openSupplierOrderDetail(item)
  }
}
function closeDetailPopup() {
  detailPopup.value?.close()
  popupActions.value = []
  popupMode.value = 'detail'
  popupTaskItem.value = null
  quoteApprovalCanSubmit.value = false
  popupExpandedGroups.value = {}
  popupGroupReceiveSites.value = {}
}
function runPopupAction(action) {
  if (popupActionDisabled(action)) return
  if (typeof action?.handler === 'function') action.handler()
}
function popupActionDisabled(action = {}) {
  if (action?.disabled) return true
  if (action?.key === 'submit-compare') return !priceApprovalReady.value
  return false
}
async function refreshSplitDetail(item) {
  const taskId = item.task?.id || item.id
  if (!taskId) { toast.showErrorToast('缺少采购任务ID'); return }
  workflowSubmitting.value = true
  try {
    const res = await purchaseAiWorkbenchApi.refreshSplitDetail(taskId)
    if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '刷新 ERP 拆单失败'); return }
    toast.showSuccessToast('已刷新 ERP 拆单')
    closeDetailPopup()
    await refreshCurrentRoleView()
  } finally { workflowSubmitting.value = false }
}
async function publishInquiry(item) {
  workflowSubmitting.value = true
  try {
    const res = await purchaseAiWorkbenchApi.publishInquiry(item.task.id || item.id, { groups: buildPublishGroups(item.task, popupGroupReceiveSites.value), quoteTtlHours: item.task.quoteTtlHours, replyTimeoutMinutes: item.task.replyTimeoutMinutes })
    if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '发布询价失败'); return }
    toast.showSuccessToast('已发布询价')
    closeDetailPopup()
    await refreshCurrentRoleView()
  } finally { workflowSubmitting.value = false }
}
async function submitQuotes(item) {
  if (!item.purchaseOrderId) { toast.showErrorToast('缺少采购订单ID'); return }
  workflowSubmitting.value = true
  try {
    const res = await purchaseAiWorkbenchApi.submitQuotes(item.purchaseOrderId)
    if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '截单比价失败'); return }
    toast.showSuccessToast('已截单比价')
    closeDetailPopup()
    await refreshCurrentRoleView()
  } finally { workflowSubmitting.value = false }
}
function cellText(value, key) {
  if (value === null || value === undefined || value === '') return '-'
  if (key === 'success' && typeof value === 'boolean') return value ? '成功' : '失败'
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.length ? value.map((item) => compactText(item) || JSON.stringify(item)).join('，') : '-'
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
function shouldShowInteractionCard(message) {
  return Boolean(message?.interaction)
}
function shouldMergeContentIntoInteraction(message) {
  return Boolean(message?.content && shouldShowInteractionCard(message))
}
function interactionIdentityForMessage(message = {}) {
  const interaction = message.interaction || {}
  return compactText(interaction.id || interaction.key || message.id || `${interaction.actionType || interaction.action_type || 'interaction'}-${message.createdAt || ''}`)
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
function interactionSubmitLabel(interaction) {
  return compactText(interaction?.submitLabel || interaction?.submit_label)
}
function interactionFieldName(field = {}, index = 0) {
  return compactText(field.name || field.prop || field.key || `field_${index}`)
}
function interactionFieldOptions(field = {}, values = {}) {
  const record = getRecord(field) || {}
  const groupMap = getRecord(record.optionGroups || record.option_groups)
  if (groupMap) {
    const dependsOn = compactText(record.dependsOn || record.depends_on || getArray(record.dependsOnKeys || record.depends_on_keys)[0])
    const groupKey = compactText(values[dependsOn])
    return getArray(groupMap[groupKey] || groupMap[''] || record.options)
  }
  return getArray(record.options)
}
function knownInteractionOptionLabel(value) {
  const map = {
    purchase_delay: '采购交期异常',
    purchase_quote_issue: '供应商报价异常',
    purchase_quality_issue: '采购质量异常',
    supplier_response_issue: '供应商响应异常',
    material_short: '物料短缺',
    purchase_issue: '其他采购异常',
    normal: '一般',
    urgent: '紧急',
    critical: '严重'
  }
  return map[compactText(value)] || ''
}
function interactionFieldDisplayValue(field = {}, value, values = {}) {
  const options = interactionFieldOptions(field, values)
  const match = options
    .map((option) => getRecord(option) || {})
    .find((option) => String(option.value ?? option.key ?? '') === String(value ?? ''))
  const optionLabel = compactText(match?.label || match?.title || match?.name)
  if (optionLabel) return optionLabel
  const knownLabel = knownInteractionOptionLabel(value)
  if (knownLabel) return knownLabel
  return cellText(value, interactionFieldName(field))
}
function interactionRawFieldValue(field = {}, values = {}) {
  const name = interactionFieldName(field)
  const value = values[name]
  return value === null || value === undefined ? '' : String(value)
}
function normalizedInteractionOptions(field = {}, values = {}) {
  const options = interactionFieldOptions(field, values)
    .map((option, index) => {
      const record = getRecord(option) || {}
      const value = record.value ?? record.key ?? record.label ?? index
      return {
        value: String(value),
        label: compactText(record.label || record.title || record.name) || knownInteractionOptionLabel(value) || String(value)
      }
    })
  if (options.length) return options
  const name = interactionFieldName(field)
  if (name === 'type') {
    return [
      { label: '采购交期异常', value: 'purchase_delay' },
      { label: '供应商报价异常', value: 'purchase_quote_issue' },
      { label: '采购质量异常', value: 'purchase_quality_issue' },
      { label: '供应商响应异常', value: 'supplier_response_issue' },
      { label: '物料短缺', value: 'material_short' },
      { label: '其他采购异常', value: 'purchase_issue' }
    ]
  }
  if (name === 'level') {
    return [
      { label: '一般', value: 'normal' },
      { label: '紧急', value: 'urgent' },
      { label: '严重', value: 'critical' }
    ]
  }
  return []
}
function ensureInteractionDraft(message = {}) {
  const key = interactionIdentityForMessage(message)
  if (!key) return {}
  const current = interactionDrafts.value[key]
  if (current) return current
  const interaction = message.interaction || {}
  const values = getRecord(interaction.values) || getRecord(interaction.draftData) || getRecord(interaction.draft_data) || {}
  const draft = {}
  getArray(interaction.schema).forEach((field, index) => {
    const record = getRecord(field) || {}
    const name = interactionFieldName(record, index)
    draft[name] = interactionRawFieldValue(record, values)
  })
  interactionDrafts.value = { ...interactionDrafts.value, [key]: draft }
  return draft
}
function interactionDraftValue(message = {}, field = {}) {
  const draft = ensureInteractionDraft(message)
  return draft[interactionFieldName(field)] ?? ''
}
function interactionDraftDisplayValue(message = {}, field = {}) {
  const value = interactionDraftValue(message, field)
  return interactionFieldDisplayValue(field, value, ensureInteractionDraft(message))
}
function updateInteractionDraftValue(message = {}, field = {}, value = '') {
  const key = interactionIdentityForMessage(message)
  if (!key) return
  const draft = { ...ensureInteractionDraft(message), [interactionFieldName(field)]: value }
  interactionDrafts.value = { ...interactionDrafts.value, [key]: draft }
}
function interactionPickerIndex(message = {}, field = {}) {
  const options = field.options || []
  const value = String(interactionDraftValue(message, field))
  const index = options.findIndex((option) => String(option.value) === value)
  return Math.max(index, 0)
}
function updateInteractionPickerValue(message = {}, field = {}, pickerIndex = 0) {
  const options = field.options || []
  const option = options[Number(pickerIndex)] || options[0]
  if (!option) return
  updateInteractionDraftValue(message, field, option.value)
}
function interactionDraftPayload(message = {}) {
  const draft = ensureInteractionDraft(message)
  const schema = getArray(message.interaction?.schema)
  const payload = {}
  schema.forEach((field, index) => {
    const record = getRecord(field) || {}
    const name = interactionFieldName(record, index)
    payload[name] = draft[name] ?? ''
  })
  return payload
}
async function submitInteractionCard(message = {}) {
  if (workflowSubmitting.value) return
  const payload = interactionDraftPayload(message)
  const description = compactText(payload.description || payload.reason)
  if (!description) {
    toast.showErrorToast('请填写异常描述')
    return
  }
  const content = `请提交采购异常上报。字段如下：${JSON.stringify(payload)}`
  inputText.value = content
  await sendMessage()
}
function interactionFormFields(interaction) {
  const schema = getArray(interaction?.schema)
  if (!schema.length) return []
  const values = getRecord(interaction?.values) || getRecord(interaction?.draftData) || getRecord(interaction?.draft_data) || {}
  return schema
    .map((field, index) => {
      const record = getRecord(field) || {}
      const name = interactionFieldName(record, index)
      const type = compactText(record.type || 'text').toLowerCase()
      const options = normalizedInteractionOptions(record, values)
      return {
        name,
        label: compactText(record.label || record.title || name) || `字段 ${index + 1}`,
        type,
        options,
        selectable: type === 'select' || options.length > 0,
        multiline: type === 'textarea' || name === 'description'
      }
    })
    .filter((field) => field.name)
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
    .slice(0, 4)
    .map((key) => ({ label: smartColumnLabel(key), value: cellText(values[key], key) }))
}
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
    const id = await ensureCurrentSession(content.slice(0, 30) || '采购人员对话', { applyCreatedSession: false })
    if (!id) return
    const res = await purchaseAiWorkbenchApi.sendMessage(id, content, [])
    if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || 'AI 回复失败'); return }
    appendAssistantResponseFromSendResult(res)
    await loadCurrentSession()
    if (currentMode.value === 'chat') upsertLocalSession(normalizeSessionSummaryFromResponse(res, content.slice(0, 30) || '采购人员对话'))
  } finally { sending.value = false }
}
function openSessionDrawer() { loadLocalSessions(); sessionDrawer.value?.open('left'); loadRemoteSessions() }
function closeSessionDrawer() { sessionDrawer.value?.close() }
async function openResidentSession() { closeSessionDrawer(); currentMode.value = 'resident'; await refreshResidentTodo() }
async function openOrderCenter() { closeSessionDrawer(); currentMode.value = 'orderCenter'; purchaseWorkbenchOpen.value = true; await refreshOrderCenter() }
function startNewChat() { currentMode.value = 'chat'; sessionId.value = ''; sessionState.value = {}; messages.value = []; inputText.value = ''; closeSessionDrawer() }
function fillNewChatPrompt(prompt) { inputText.value = prompt; scrollBottom() }
async function openHistorySession(item) { if (!item.sessionId) return; currentMode.value = 'chat'; sessionId.value = item.sessionId; closeSessionDrawer(); loading.value = true; try { await loadCurrentSession(); upsertLocalSession({ ...item, updatedAt: new Date().toISOString() }) } finally { loading.value = false } }
async function deleteHistorySession(item) { if (!item.sessionId) return; const res = await purchaseAiWorkbenchApi.deleteSession(item.sessionId); if (res.code !== API_CODE_SUCCESS && !String(res.message || '').includes('SESSION_NOT_FOUND')) { toast.showErrorToast(res.message || '删除会话失败'); return } removeLocalSession(item.sessionId); if (currentMode.value === 'chat' && sessionId.value === item.sessionId) startNewChat() }
function messageKey(message, index) { return message.id || `${message.role}-${message.createdAt || index}-${index}` }
function scrollBottom() { nextTick(() => { scrollIntoView.value = ''; nextTick(() => { scrollIntoView.value = 'message-bottom' }) }) }
function loadUserInfo() { userInfo.value = getRecord(uni.getStorageSync(STORAGE_KEY_USER_INFO)) || {} }
async function initPage() {
  const ok = await authGuard(['ai:procurementConversation:purchaseUser'])
  if (!ok) return
  initialized.value = true
  loadUserInfo()
  loadLocalSessions()
  loadRemoteSessions()
  await refreshResidentTodo()
}
onLoad(initPage)
onShow(() => { if (initialized.value) { loadUserInfo(); if (currentMode.value === 'resident') refreshResidentTodo(); else if (currentMode.value === 'orderCenter') refreshOrderCenter(); else if (sessionId.value) loadCurrentSession() } })
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top)); min-height:0; background:#eef2f7; display:flex; flex-direction:column; overflow:hidden; }
.chat-head { flex:0 0 auto; gap:12rpx; padding:20rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:6rpx; font-size:23rpx; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.icon-btn { width:64rpx; height:64rpx; min-height:64rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.menu-btn { width:58rpx; height:58rpx; min-height:58rpx; margin-left:-6rpx; border-radius:14rpx; background:transparent; }
.message-scroll { flex:1 1 0; height:0; min-height:0; background:#eef2f7; box-sizing:border-box; }
.message-content-inner { min-height:100%; max-width:980rpx; margin:0 auto; padding:80rpx 0 22rpx; box-sizing:border-box; }
.intro-panel,.workbench-panel,.new-chat-panel { margin:0 32rpx 24rpx; }
.entry-badge { display:block; width:max-content; max-width:100%; margin-bottom:8rpx; padding:5rpx 16rpx; border-radius:999rpx; background:#eaf2ff; border:1rpx solid #93c5fd; color:#1d4ed8; font-size:21rpx; font-weight:800; box-sizing:border-box; }
.intro-title { display:block; font-size:42rpx; line-height:1.22; font-weight:900; color:#0f172a; }
.intro-desc { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.45; color:#475569; }
.new-chat-panel { padding:22rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; box-shadow:0 18rpx 44rpx rgba(15,23,42,.06); }
.new-chat-head { display:flex; align-items:flex-start; gap:14rpx; }
.new-chat-title { display:block; color:#0f172a; font-size:28rpx; line-height:1.3; font-weight:900; }
.new-chat-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.new-chat-actions { margin-top:18rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.new-chat-action { min-width:0; min-height:92rpx; height:auto; margin:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; text-align:left; box-sizing:border-box; }
.new-chat-action text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.new-chat-action text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; }
.new-chat-action text:last-child { margin-top:4rpx; color:#64748b; font-size:20rpx; line-height:1.35; }
.todo-summary-card { margin-top:22rpx; padding:18rpx 20rpx; border:1rpx solid #d9e2ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-shadow:0 16rpx 40rpx rgba(15,23,42,.05); }
.todo-summary-card > view { flex:1; min-width:0; }
.todo-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.todo-chip-list { margin-top:12rpx; display:flex; flex-wrap:wrap; gap:8rpx; }
.todo-chip-list text { max-width:100%; padding:6rpx 12rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#1d4ed8; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.todo-refresh,.workbench-refresh { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.todo-refresh text { color:#334155; font-size:22rpx; }
.workbench-entry-card { margin:0 32rpx 24rpx; padding:18rpx 20rpx; border:1rpx solid #d9e2ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-shadow:0 16rpx 40rpx rgba(15,23,42,.05); }
.workbench-entry-card > view { flex:1; min-width:0; }
.workbench-entry-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.workbench-entry-desc { display:block; margin-top:6rpx; color:#475569; font-size:22rpx; line-height:1.4; }
.workbench-entry-btn { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #93c5fd; border-radius:12rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.workbench-entry-btn text { color:#1d4ed8; font-size:22rpx; font-weight:800; }
.workbench-entry-btn.active { background:#dbeafe; border-color:#60a5fa; }
.workbench-entry-btn[disabled] { opacity:.7; }
.workbench-panel { padding:18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; box-shadow:0 18rpx 44rpx rgba(15,23,42,.06); }
.workbench-head,.workbench-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.purchase-todo-head-main { flex:1; min-width:0; display:flex; align-items:flex-start; gap:14rpx; }
.workbench-head-icon { flex:0 0 auto; width:42rpx; height:42rpx; border-radius:10rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; }
.workbench-title { display:block; color:#0f172a; font-size:26rpx; font-weight:900; }
.workbench-subtitle,.workbench-card-meta { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.task-queue-panel { border-color:#d5e3f6; }
.task-stats { margin-top:16rpx; display:grid; grid-template-columns:repeat(3, 1fr); gap:10rpx; }
.task-stats view { min-width:0; padding:14rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; }
.task-stats text:first-child { display:block; color:#64748b; font-size:20rpx; }
.task-stats text:last-child { display:block; margin-top:4rpx; color:#0f172a; font-size:28rpx; font-weight:900; }
.task-state { margin-top:16rpx; padding:18rpx; border:1rpx dashed #cbd5e1; border-radius:12rpx; background:#f8fafc; display:flex; align-items:flex-start; gap:12rpx; }
.task-state.error { border-style:solid; border-color:#fecaca; background:#fef2f2; }
.task-state view { flex:1; min-width:0; }
.task-state text:first-child { display:block; color:#0f172a; font-size:23rpx; font-weight:900; }
.task-state text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.task-state.error text:first-child { color:#b91c1c; }
.task-card-list { margin-top:16rpx; display:grid; gap:14rpx; }
.agent-task-card { padding:16rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; }
.agent-task-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.agent-task-head > view { flex:1; min-width:0; }
.agent-task-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.agent-task-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.agent-task-grid { margin-top:14rpx; display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.agent-task-grid view { min-width:0; padding:10rpx; border-radius:10rpx; background:#f8fafc; }
.agent-task-grid text:first-child { display:block; color:#94a3b8; font-size:20rpx; }
.agent-task-grid text:last-child { display:block; margin-top:4rpx; color:#334155; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.purchase-empty-box { margin-top:16rpx; padding:18rpx 20rpx; border:1rpx dashed #d7e1ee; border-radius:10rpx; background:#fff; }
.purchase-empty-box text { color:#64748b; font-size:22rpx; line-height:1.45; }
.purchase-error-box { margin-top:16rpx; padding:18rpx 20rpx; border:1rpx solid #fecaca; border-radius:10rpx; background:#fef2f2; }
.purchase-error-box text { color:#b91c1c; font-size:22rpx; line-height:1.45; }
.order-center-toolbar { margin-top:16rpx; display:grid; gap:14rpx; }
.order-center-search { height:64rpx; min-height:64rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.order-center-search input { flex:1; min-width:0; height:60rpx; color:#0f172a; font-size:23rpx; }
.order-center-clear { flex:0 0 auto; width:44rpx; height:44rpx; min-height:44rpx; margin:0; padding:0; border:0; border-radius:50%; background:#e2e8f0; display:flex; align-items:center; justify-content:center; }
.order-center-query-btn { flex:0 0 auto; height:48rpx; min-height:48rpx; margin:0; padding:0 18rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; color:#1d4ed8; font-size:21rpx; font-weight:800; }
.order-trace-filters { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.order-trace-filters > view { min-width:0; display:flex; align-items:center; gap:8rpx; }
.order-trace-filters text { flex:0 0 auto; color:#64748b; font-size:21rpx; }
.order-trace-filters picker { flex:1; min-width:0; }
.order-trace-picker { min-width:0; height:54rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:22rpx; line-height:54rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.order-center-tabs { width:100%; white-space:nowrap; }
.order-center-tabs-inner { display:flex; align-items:center; gap:10rpx; padding-bottom:2rpx; }
.order-center-tab { flex:0 0 auto; height:54rpx; min-height:54rpx; margin:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.order-center-tab text:first-child { color:#334155; font-size:21rpx; font-weight:800; }
.order-center-tab text:last-child { min-width:32rpx; height:32rpx; padding:0 8rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; font-size:19rpx; line-height:32rpx; text-align:center; box-sizing:border-box; }
.order-center-tab.active { border-color:#60a5fa; background:#eff6ff; }
.order-center-tab.active text:first-child { color:#1d4ed8; }
.order-center-tab.active text:last-child { background:#dbeafe; color:#1d4ed8; }
.order-center-stats { display:grid; grid-template-columns:repeat(4, 1fr); gap:10rpx; }
.order-center-stats view { min-width:0; padding:12rpx 10rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#fff; }
.order-center-stats text:first-child { display:block; color:#64748b; font-size:20rpx; }
.order-center-stats text:last-child { display:block; margin-top:4rpx; color:#0f172a; font-size:28rpx; font-weight:900; }
.order-trace-workspace { margin-top:16rpx; display:grid; grid-template-columns:minmax(0, 1.08fr) minmax(260rpx, .92fr); gap:14rpx; align-items:start; }
.order-trace-groups { display:grid; gap:10rpx; }
.order-trace-group { border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; overflow:hidden; }
.order-trace-group-head { min-height:58rpx; padding:0 14rpx; background:#f8fafc; display:flex; align-items:center; gap:10rpx; }
.order-trace-group-head text:nth-child(2) { flex:1; min-width:0; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-trace-group-head text:last-child { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; background:#dbeafe; color:#1d4ed8; font-size:20rpx; font-weight:800; }
.order-trace-party-list { padding:10rpx; display:grid; gap:10rpx; }
.order-trace-party { display:grid; gap:8rpx; }
.order-trace-party-head { display:flex; align-items:center; justify-content:space-between; gap:10rpx; padding:4rpx 2rpx; }
.order-trace-party-head text:first-child { color:#334155; font-size:22rpx; font-weight:900; }
.order-trace-party-head text:last-child { color:#64748b; font-size:20rpx; }
.order-trace-row { padding:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#fff; display:grid; gap:8rpx; }
.order-trace-row.active { border-color:#60a5fa; background:#eff6ff; }
.order-trace-row > view:first-child, .order-trace-row > view:nth-child(2) { min-width:0; display:flex; align-items:center; justify-content:space-between; gap:10rpx; }
.order-trace-row-title { color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-trace-row-subtitle, .order-trace-row-stage, .order-trace-row-next { color:#64748b; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-trace-row-status { flex:0 0 auto; color:#1d4ed8; font-size:21rpx; font-weight:900; }
.order-trace-row-status.blocker { color:#b91c1c; }
.order-trace-detail { padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; position:sticky; top:0; }
.order-trace-detail-title text { display:block; }
.order-trace-detail-title text:first-child { color:#64748b; font-size:21rpx; font-weight:800; }
.order-trace-detail-title text:nth-child(2) { margin-top:4rpx; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.25; word-break:break-all; }
.order-trace-detail-title text:last-child { margin-top:6rpx; color:#1d4ed8; font-size:22rpx; font-weight:800; line-height:1.35; }
.order-trace-detail-grid { margin-top:14rpx; display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.order-trace-detail-grid view { min-width:0; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; }
.order-trace-detail-grid text:first-child { display:block; color:#64748b; font-size:20rpx; }
.order-trace-detail-grid text:last-child { display:block; margin-top:4rpx; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-trace-history { margin-top:16rpx; }
.order-trace-history-title { display:block; color:#0f172a; font-size:23rpx; font-weight:900; }
.order-trace-history-row { padding:12rpx 0; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.order-trace-history-row view { flex:1; min-width:0; }
.order-trace-history-row view text:first-child { display:block; color:#0f172a; font-size:22rpx; font-weight:800; }
.order-trace-history-row view text:last-child, .order-trace-history-row > text, .order-trace-empty-text { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; line-height:1.35; }
.order-trace-history-row > text { flex:0 0 auto; margin-top:0; }
.workbench-list { margin-top:14rpx; display:grid; gap:14rpx; }
.workbench-tree { margin-top:14rpx; display:grid; gap:12rpx; }
.workbench-project { display:grid; gap:8rpx; }
.workbench-design-order { margin-left:18rpx; display:grid; gap:8rpx; }
.workbench-order { margin-left:18rpx; display:grid; gap:8rpx; }
.workbench-node { min-width:0; min-height:58rpx; padding:12rpx 14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.workbench-node:active { background:#f1f5f9; }
.workbench-node.project { border:0; padding:6rpx 2rpx; background:transparent; }
.workbench-node.project:active { background:transparent; opacity:.72; }
.node-main { flex:1; min-width:0; display:flex; align-items:center; gap:10rpx; }
.node-title { min-width:0; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.node-side { flex:0 0 auto; display:flex; align-items:center; justify-content:flex-end; gap:8rpx; }
.node-side > text:first-child { color:#64748b; font-size:21rpx; }
.mini-action-btn { flex:0 0 auto; height:44rpx; min-height:44rpx; margin:0; padding:0 12rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; gap:6rpx; }
.mini-action-btn text { color:#1d4ed8; font-size:20rpx; font-weight:800; }
.mini-action-btn[disabled] { opacity:.65; }
.material-tag { flex:0 0 auto; padding:3rpx 10rpx; border:1rpx solid #93c5fd; border-radius:999rpx; background:#eff6ff; color:#1d4ed8; font-size:19rpx; font-weight:800; }
.workbench-group-row { margin-left:36rpx; padding:14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.group-main { flex:1; min-width:0; display:flex; align-items:center; gap:10rpx; flex-wrap:wrap; }
.group-title { color:#0f172a; font-size:23rpx; font-weight:900; }
.group-meta { color:#64748b; font-size:21rpx; }
.group-actions { flex:0 0 auto; display:flex; align-items:center; justify-content:flex-end; gap:8rpx; flex-wrap:wrap; }
.supplier-queue-card { margin-left:36rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; overflow:hidden; }
.supplier-queue-head { min-height:58rpx; padding:12rpx 14rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.supplier-queue-title { color:#0f172a; font-size:23rpx; font-weight:900; }
.supplier-queue-summary { flex:0 0 auto; color:#334155; font-size:21rpx; }
.supplier-queue-list { background:#fff; }
.supplier-queue-row { display:grid; grid-template-columns:minmax(150rpx, 1.35fr) minmax(100rpx, .85fr) minmax(80rpx, .7fr); gap:10rpx; padding:14rpx; border-top:1rpx solid #eef2f7; box-sizing:border-box; }
.supplier-queue-row:first-child { border-top:0; }
.supplier-queue-row view { min-width:0; }
.supplier-name,.supplier-status { display:block; color:#0f172a; font-size:22rpx; font-weight:900; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-meta { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-action-cell { grid-column:1 / -1; display:flex; align-items:center; justify-content:flex-end; min-height:46rpx; }
.supplier-placeholder { color:#94a3b8; font-size:20rpx; }
.plain-action.mini { flex:0 0 auto; min-width:112rpx; min-height:44rpx; height:44rpx; padding:0 14rpx; border-radius:10rpx; font-size:20rpx; white-space:nowrap; }
.plain-action.mini.danger { border-color:#fecaca; color:#b91c1c; background:#fff7f7; }
.supplier-material-list { grid-column:1 / -1; margin-top:8rpx; border-top:1rpx solid #e2e8f0; }
.order-material-list { margin-left:36rpx; padding:0 14rpx 8rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; }
.supplier-material-head,.supplier-material-row { display:grid; grid-template-columns:minmax(0, 1fr) 86rpx 86rpx 86rpx; gap:8rpx; align-items:start; padding:10rpx 0; border-bottom:1rpx solid #eef2f7; }
.supplier-material-head text { color:#64748b; font-size:20rpx; font-weight:900; }
.supplier-material-row:last-child { border-bottom:0; }
.supplier-material-row > view { min-width:0; }
.supplier-material-row > view text:first-child { display:block; color:#0f172a; font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-material-row > view text:nth-child(2) { display:block; margin-top:4rpx; color:#64748b; font-size:19rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-material-row > text { color:#0f172a; font-size:21rpx; font-weight:800; }
.material-status-chip { display:inline-flex !important; width:max-content; max-width:100%; margin-top:6rpx; padding:2rpx 10rpx; border-radius:999rpx; background:#e2e8f0; color:#475569 !important; font-size:18rpx !important; font-weight:800; box-sizing:border-box; }
.material-status-chip.pending { background:#f1f5f9; color:#475569 !important; }
.material-status-chip.active { background:#dbeafe; color:#1d4ed8 !important; }
.material-status-chip.done { background:#dcfce7; color:#166534 !important; }
.material-status-chip.danger { background:#fee2e2; color:#b91c1c !important; }
.material-drawing-actions { margin-top:6rpx; display:flex; align-items:center; gap:8rpx; flex-wrap:wrap; }
.material-drawing-actions .plain-action.mini { min-width:84rpx; height:38rpx; min-height:38rpx; padding:0 10rpx; font-size:19rpx; }
.drawing-chip { display:inline-flex !important; width:max-content; max-width:100%; margin-top:6rpx; padding:2rpx 10rpx; border:1rpx solid #a7f3d0; border-radius:999rpx; background:#ecfdf5; color:#047857 !important; font-size:18rpx !important; font-weight:800; box-sizing:border-box; }
.workbench-card,.quote-card { padding:16rpx; border:1rpx solid #e2e8f0; border-radius:14rpx; background:#f8fafc; }
.workbench-card-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; }
.status-pill { flex:0 0 auto; padding:6rpx 12rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; background:#e2e8f0; color:#475569; }
.status-pill.pending { background:#fef3c7; color:#92400e; }
.status-pill.active { background:#dbeafe; color:#1d4ed8; }
.status-pill.success { background:#dcfce7; color:#166534; }
.status-pill.accepting { background:#ccfbf1; color:#0f766e; }
.status-pill.done { background:#e0f2fe; color:#0369a1; }
.workbench-grid { margin-top:14rpx; display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.workbench-grid view { min-width:0; padding:10rpx; border-radius:10rpx; background:#fff; }
.workbench-grid text:first-child { display:block; color:#94a3b8; font-size:20rpx; }
.workbench-grid text:last-child { display:block; margin-top:4rpx; color:#334155; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.notice-mini-grid { margin-top:14rpx; display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.notice-mini-grid view { min-width:0; padding:10rpx; border-radius:10rpx; background:#fff; }
.notice-mini-grid text:first-child { display:block; color:#94a3b8; font-size:20rpx; }
.notice-mini-grid text:last-child { display:block; margin-top:4rpx; color:#334155; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-top:14rpx; display:flex; justify-content:flex-end; gap:10rpx; }
.plain-action,.primary-action { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border-radius:12rpx; font-size:22rpx; font-weight:900; }
.compact-action { flex:0 0 auto; height:50rpx; min-height:50rpx; padding:0 14rpx; font-size:21rpx; }
.plain-action { border:1rpx solid #dbe4ef; background:#fff; color:#334155; }
.primary-action { border:0; background:#2563eb; color:#fff; }
.primary-action[disabled] { background:#e5e7eb; color:#94a3b8; opacity:1; }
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
.message-notice-card { width:100%; margin-top:12rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.message-notice-card.success { border-color:#bbf7d0; background:#f0fdf4; }
.message-notice-card.active { border-color:#bfdbfe; background:#eff6ff; }
.message-notice-card.pending { border-color:#fed7aa; background:#fff7ed; }
.message-notice-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.message-notice-head > view { flex:1; min-width:0; }
.message-notice-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.message-notice-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:21rpx; line-height:1.4; word-break:break-word; }
.message-notice-head > text { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; background:#fff; color:#2563eb; font-size:19rpx; font-weight:900; }
.message-notice-grid { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8rpx; }
.message-notice-grid view { min-width:0; padding:10rpx; border-radius:10rpx; background:rgba(255,255,255,.76); border:1rpx solid rgba(148,163,184,.22); }
.message-notice-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.message-notice-grid text:first-child { color:#64748b; font-size:19rpx; }
.message-notice-grid text:last-child { margin-top:3rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.widget-stack { width:100%; margin-top:12rpx; display:grid; gap:12rpx; }
.ai-widget-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.ai-widget-card.widget-type-procurement-order-list { padding:0; overflow:hidden; }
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
.interaction-form-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; }
.interaction-form-field { min-width:0; display:grid; gap:6rpx; }
.interaction-form-field.wide { grid-column:1 / -1; }
.interaction-form-field > text { color:#64748b; font-size:20rpx; line-height:1.35; }
.interaction-form-control { width:100%; min-height:56rpx; height:56rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:22rpx; line-height:56rpx; box-sizing:border-box; }
.interaction-form-field picker { width:100%; min-width:0; }
.interaction-form-control.select { display:flex; align-items:center; justify-content:space-between; gap:8rpx; }
.interaction-form-control.select text { flex:1; min-width:0; color:#0f172a; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.interaction-form-control.textarea { min-height:112rpx; max-height:220rpx; height:auto; padding:12rpx 14rpx; line-height:1.45; overflow:auto; }
.interaction-submit-row { display:flex; justify-content:flex-end; }
.interaction-submit-btn { width:auto; min-width:188rpx; height:58rpx; min-height:58rpx; margin:0; padding:0 22rpx; border:0; border-radius:12rpx; background:#2f7568; color:#fff; font-size:22rpx; font-weight:900; }
.interaction-submit-btn[disabled] { opacity:.65; background:#94a3b8; color:#fff; }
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
.drawer-section { flex:1 1 0; min-height:0; padding-top:18rpx; overflow:hidden; display:flex; flex-direction:column; }
.drawer-section-title { display:flex; align-items:center; padding:0 14rpx 12rpx; }
.drawer-section-title text { margin-left:10rpx; color:#64748b; font-size:24rpx; font-weight:900; }
.session-scroll { flex:1 1 0; height:0; min-height:0; box-sizing:border-box; }
.session-empty { padding:24rpx 14rpx; color:#94a3b8; font-size:23rpx; }
.session-group { margin-bottom:18rpx; }
.session-group:last-child { padding-bottom:24rpx; }
.session-group-label { display:block; padding:8rpx 14rpx; color:#94a3b8; font-size:21rpx; }
.session-item { min-height:72rpx; padding:12rpx 16rpx 12rpx 18rpx; border-radius:14rpx; display:flex; align-items:center; gap:12rpx; background:transparent; }
.session-item.active { background:#eaf2ff; }
.session-item-main { flex:1; min-width:0; display:flex; align-items:center; gap:8rpx; }
.session-title { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.session-pill { flex:0 0 auto; padding:2rpx 8rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; font-size:18rpx; font-weight:800; }
.session-item-meta { flex:0 0 auto; display:flex; align-items:center; justify-content:flex-end; gap:8rpx; min-width:64rpx; }
.session-unread-dot { width:12rpx; height:12rpx; border-radius:50%; background:#3b82f6; box-shadow:0 0 0 4rpx rgba(59,130,246,.12); }
.session-time { display:block; color:#94a3b8; font-size:21rpx; white-space:nowrap; }
.session-history-toggle { width:100%; height:62rpx; min-height:62rpx; margin:8rpx 0 24rpx; padding:0; border:0; background:transparent; color:#94a3b8; font-size:23rpx; font-weight:700; }
.session-delete { display:none; }
.drawer-foot { flex:0 0 auto; height:70rpx; padding:0 14rpx; border-top:1rpx solid #e2e8f0; display:flex; align-items:center; color:#64748b; }
.drawer-foot text { margin-left:12rpx; font-size:25rpx; font-weight:800; }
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
.split-task-panel { display:grid; gap:16rpx; }
.split-task-summary { padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; }
.split-task-summary > text { display:block; color:#334155; font-size:22rpx; line-height:1.5; }
.split-task-metrics { margin-top:14rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; }
.split-task-metrics view { min-width:0; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#fff; }
.split-task-metrics text:first-child { display:block; color:#64748b; font-size:20rpx; }
.split-task-metrics text:last-child { display:block; margin-top:4rpx; color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.split-task-group-list { display:grid; gap:14rpx; }
.split-task-group { padding:14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; }
.split-task-group-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.split-task-group-title { flex:1; min-width:0; display:flex; align-items:flex-start; gap:10rpx; }
.split-task-group-title > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.split-task-group-title text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; line-height:1.35; }
.split-task-group-title text:last-child { color:#64748b; font-size:21rpx; line-height:1.35; }
.split-site-toggle { margin-top:12rpx; display:flex; flex-wrap:wrap; gap:10rpx; }
.site-option { height:50rpx; min-height:50rpx; margin:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; color:#334155; font-size:21rpx; font-weight:800; }
.site-option.active { border-color:#93c5fd; background:#eff6ff; color:#1d4ed8; }
.site-option[disabled] { opacity:.65; }
.split-detail-table { margin-top:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; }
.split-detail-row { display:grid; grid-template-columns:60rpx minmax(150rpx, 1.2fr) minmax(110rpx, .9fr) minmax(90rpx, .75fr) minmax(120rpx, 1fr); min-width:620rpx; border-bottom:1rpx solid #e2e8f0; }
.split-detail-row:last-child { border-bottom:0; }
.split-detail-row.header { background:#f8fafc; }
.split-detail-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:20rpx; line-height:1.4; word-break:break-word; }
.split-detail-row text:last-child { border-right:0; }
.split-detail-row.header text { color:#64748b; font-weight:900; white-space:nowrap; }
.preview-empty.compact { padding:18rpx 0; font-size:22rpx; }
.quote-approval-panel { display:grid; gap:18rpx; }
.quote-summary-grid { display:grid; grid-template-columns:1fr; gap:12rpx; }
.quote-summary-grid view { min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; }
.quote-summary-grid text:first-child { display:block; color:#64748b; font-size:20rpx; }
.quote-summary-grid text:last-child { display:block; margin-top:5rpx; color:#0f172a; font-size:23rpx; font-weight:900; line-height:1.35; word-break:break-all; }
.quote-table-scroll { width:100%; }
.quote-approval-table { min-width:920rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; }
.quote-approval-table.approval { min-width:1220rpx; }
.quote-approval-row { display:grid; grid-template-columns:90rpx 240rpx 220rpx 120rpx 120rpx; align-items:center; min-height:58rpx; border-top:1rpx solid #eef2f7; background:#fff; }
.quote-approval-table.approval .quote-approval-row { grid-template-columns:220rpx 190rpx 110rpx 150rpx 150rpx 260rpx 170rpx; }
.quote-approval-row:first-child { border-top:0; }
.quote-approval-row.header { background:#f8fafc; }
.quote-approval-row text { min-width:0; padding:12rpx; color:#334155; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.quote-approval-row.header text { color:#64748b; font-weight:900; }
.price-approval-panel { display:grid; gap:14rpx; }
.price-approval-head text:first-child { display:block; color:#0f172a; font-size:26rpx; font-weight:900; }
.price-approval-head text:last-child { display:block; margin-top:6rpx; color:#b45309; font-size:21rpx; line-height:1.4; }
.price-approval-field { display:grid; gap:8rpx; }
.price-approval-field > text:first-child { color:#334155; font-size:21rpx; font-weight:800; }
.price-approval-field > text:last-child { padding:14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:23rpx; }
.approval-price-input { width:140rpx; height:48rpx; min-height:48rpx; margin:0 12rpx; padding:0 10rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; color:#0f172a; font-size:22rpx; box-sizing:border-box; }
.approval-remark-input { min-height:90rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:23rpx; box-sizing:border-box; }
.quote-mobile-list,.approval-mobile-list { display:grid; gap:14rpx; }
.quote-mobile-card,.approval-mobile-card { padding:14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; }
.quote-mobile-card-head { display:flex; align-items:center; gap:12rpx; }
.quote-mobile-card-head text:first-child { flex:0 0 auto; min-width:38rpx; height:38rpx; border-radius:999rpx; background:#eff6ff; color:#1d4ed8; font-size:20rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.quote-mobile-card-head text:last-child { flex:1; min-width:0; color:#0f172a; font-size:24rpx; font-weight:900; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawing-action-row { margin-top:10rpx; display:flex; align-items:center; gap:10rpx; flex-wrap:wrap; }
.drawing-action-row .plain-action.mini { min-width:96rpx; }
.drawing-preview-popup { width:680rpx; max-width:92vw; max-height:86vh; border-radius:18rpx; background:#fff; overflow:hidden; box-shadow:0 28rpx 70rpx rgba(15,23,42,.2); display:flex; flex-direction:column; }
.drawing-preview-head { flex:0 0 auto; min-height:88rpx; padding:18rpx 18rpx 16rpx 22rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.drawing-preview-head > view { flex:1; min-width:0; }
.drawing-preview-title { display:block; color:#0f172a; font-size:28rpx; font-weight:900; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawing-preview-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:21rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawing-preview-body { flex:1 1 auto; min-height:420rpx; max-height:72vh; padding:14rpx; background:#0f172a; box-sizing:border-box; display:flex; align-items:center; justify-content:center; }
.drawing-preview-image { width:100%; height:68vh; max-height:960rpx; border-radius:10rpx; background:#111827; }
.drawing-preview-loading { width:100%; min-height:420rpx; display:flex; align-items:center; justify-content:center; }
.drawing-preview-loading text { color:#e2e8f0; font-size:24rpx; }
.quote-mobile-grid { margin-top:12rpx; display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.quote-mobile-grid view { min-width:0; padding:10rpx; border-radius:10rpx; background:#f8fafc; }
.quote-mobile-grid view.wide { grid-column:1 / -1; }
.quote-mobile-grid text:first-child { display:block; color:#64748b; font-size:20rpx; }
.quote-mobile-grid text:last-child { display:block; margin-top:4rpx; color:#0f172a; font-size:22rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-mobile-input { margin-top:12rpx; display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.approval-mobile-input > text { color:#334155; font-size:22rpx; font-weight:900; }
.approval-mobile-input .approval-price-input { flex:0 0 220rpx; width:220rpx; margin:0; }
@media screen and (max-width: 480px) {
  .detail-popup { height:84vh; max-height:84vh; border-radius:20rpx 20rpx 0 0; }
  .quote-summary-grid { grid-template-columns:1fr; }
  .quote-summary-grid view { padding:12rpx 14rpx; }
  .quote-mobile-grid { grid-template-columns:1fr 1fr; }
  .price-approval-head text:last-child { font-size:20rpx; }
  .popup-actions { padding-top:14rpx; border-top:1rpx solid #e2e8f0; background:#fff; }
  .order-trace-workspace { grid-template-columns:1fr; }
  .order-trace-detail { position:static; }
  .order-center-stats { grid-template-columns:1fr 1fr; }
}
.detail-line { padding:14rpx 0; border-bottom:1rpx solid #e2e8f0; }
.detail-line text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; }
.detail-line text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.4; }
.preview-empty { display:block; padding:30rpx 0; color:#94a3b8; font-size:24rpx; text-align:center; }
button::after { border:0; }
</style>
