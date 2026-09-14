<template>
  <view class="page">
    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">品质人员工作台</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
      <agent-notification-bell ref="notificationBell" role-resident="quality_user" @open="handleNotificationOpen" />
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
            <text class="view-title">品质人员待办事项</text>
          </view>

          <view
            v-if="qualityDispatchLoading || qualityDispatchError || qualityDispatchRows.length"
            :class="['quality-dispatch-panel', { expanded: qualityDispatchExpanded }]"
          >
            <view class="panel-head">
              <view>
                <text class="panel-title">品质分发待办</text>
                <text class="panel-subtitle">{{ qualityDispatchLoading ? '正在读取' : qualityDispatchStatusSummary }}</text>
              </view>
              <view class="quality-dispatch-panel-actions">
                <button class="small-btn" :disabled="qualityDispatchLoading" @click="loadQualityDispatchTodos">
                  <uni-icons type="refreshempty" size="15" color="#334155" />
                  <text>刷新</text>
                </button>
                <button class="small-btn" :aria-expanded="qualityDispatchExpanded" @click="qualityDispatchExpanded = !qualityDispatchExpanded">
                  <text>{{ qualityDispatchExpanded ? '收起' : '展开' }}</text>
                  <uni-icons :type="qualityDispatchExpanded ? 'top' : 'bottom'" size="15" color="#334155" />
                </button>
              </view>
            </view>
            <template v-if="qualityDispatchExpanded">
            <view class="quality-dispatch-filters">
              <view class="quality-dispatch-filter-grid">
                <view class="quality-dispatch-filter-field">
                  <text>上报月份</text>
                  <picker :range="qualityDispatchMonthOptions" range-key="label" :value="qualityDispatchPickerIndex(qualityDispatchMonthOptions, qualityDispatchFilterMonth)" @change="changeQualityDispatchFilter('month', $event)">
                    <view class="quality-dispatch-picker-value">{{ qualityDispatchFilterMonth || '全部月份' }}</view>
                  </picker>
                </view>
                <view class="quality-dispatch-filter-field">
                  <text>处理状态</text>
                  <picker :range="QUALITY_DISPATCH_STATUS_OPTIONS" range-key="label" :value="qualityDispatchPickerIndex(QUALITY_DISPATCH_STATUS_OPTIONS, qualityDispatchFilterStatus)" @change="changeQualityDispatchFilter('processStatus', $event)">
                    <view class="quality-dispatch-picker-value">{{ qualityDispatchStatusFilterLabel }}</view>
                  </picker>
                </view>
                <view class="quality-dispatch-filter-field">
                  <text>模具号</text>
                  <input v-model="qualityDispatchFilterMoldNo" placeholder="输入模具号" />
                </view>
                <view class="quality-dispatch-filter-field">
                  <text>责任部门</text>
                  <picker :range="qualityDispatchDepartmentOptions" range-key="label" :value="qualityDispatchPickerIndex(qualityDispatchDepartmentOptions, qualityDispatchFilterDepartment)" @change="changeQualityDispatchFilter('department', $event)">
                    <view class="quality-dispatch-picker-value">{{ qualityDispatchFilterDepartment || '全部部门' }}</view>
                  </picker>
                </view>
                <view class="quality-dispatch-filter-field">
                  <text>当前节点</text>
                  <picker :range="QUALITY_DISPATCH_STAGE_OPTIONS" range-key="label" :value="qualityDispatchPickerIndex(QUALITY_DISPATCH_STAGE_OPTIONS, qualityDispatchFilterStage)" @change="changeQualityDispatchFilter('stage', $event)">
                    <view class="quality-dispatch-picker-value">{{ qualityDispatchStageFilterLabel }}</view>
                  </picker>
                </view>
              </view>
              <view class="quality-dispatch-filter-footer">
                <text>显示 {{ filteredQualityDispatchRows.length }}/{{ qualityDispatchRows.length }} 条</text>
                <button class="small-btn" :disabled="!qualityDispatchHasFilters" @click="resetQualityDispatchFilters">重置筛选</button>
              </view>
            </view>
            <view v-if="qualityDispatchError" class="state-card error">{{ qualityDispatchError }}</view>
            <view v-else-if="filteredQualityDispatchRows.length" class="quality-dispatch-list">
              <view v-for="item in filteredQualityDispatchRows" :key="qualityDispatchKey(item)" class="quality-dispatch-card">
                <view class="quality-dispatch-card-top">
                  <view class="quality-dispatch-title-row">
                    <text class="quality-dispatch-title">{{ qualityDispatchTitle(item) }}</text>
                    <text :class="['quality-dispatch-status', qualityDispatchProcessStatus(item)]">{{ qualityDispatchStatusLabel(item) }}</text>
                  </view>
                  <text
                    v-if="!qualityDispatchCanActForViewer(item)"
                    :class="['quality-dispatch-follow-status', qualityDispatchProcessStatus(item)]"
                  >{{ qualityDispatchFollowLabel(item) }}</text>
                </view>
                <text class="quality-dispatch-content">{{ qualityDispatchContent(item) }}</text>
                <view v-if="qualityDispatchItemExpanded(item)" class="quality-dispatch-detail">
                  <view class="quality-dispatch-meta">
                    <view v-for="meta in qualityDispatchMeta(item)" :key="meta.label">
                      <text>{{ meta.label }}</text>
                      <text>{{ meta.value }}</text>
                    </view>
                  </view>
                  <view v-if="qualityDispatchAttachments(item).length" class="quality-dispatch-attachments">
                    <text class="quality-dispatch-attachments-title">图纸（{{ qualityDispatchAttachments(item).length }}）</text>
                    <view v-for="attachment in qualityDispatchAttachments(item)" :key="qualityDispatchAttachmentKey(attachment)" class="quality-dispatch-attachment">
                      <text class="quality-dispatch-attachment-name">{{ attachment.name }}</text>
                      <view class="quality-dispatch-attachment-actions">
                        <button class="small-btn" @click.stop="previewQualityDispatchAttachment(attachment)">查看</button>
                        <button class="small-btn" @click.stop="downloadQualityDispatchAttachment(attachment)">下载</button>
                      </view>
                    </view>
                  </view>
                  <view class="quality-dispatch-timeline">
                    <view v-for="step in qualityDispatchTimeline(item)" :key="step.key" :class="step.className">
                      <text>{{ step.label }}</text>
                      <text>{{ step.note }}</text>
                    </view>
                  </view>
                  <view v-if="qualityDispatchWorkflowEvents(item).length" class="quality-dispatch-events">
                    <text class="quality-dispatch-events-title">完整流程事件</text>
                    <view v-for="event in qualityDispatchWorkflowEvents(item)" :key="event.key" class="quality-dispatch-event">
                      <view>
                        <text>{{ event.stageLabel }} · {{ event.eventName }}</text>
                        <text v-if="event.operatorName">处理人：{{ event.operatorName }}</text>
                      </view>
                      <view>
                        <text>{{ event.time }}</text>
                        <text v-if="event.dueTime">截止：{{ event.dueTime }}</text>
                      </view>
                    </view>
                  </view>
                </view>
                <view class="quality-dispatch-card-actions">
                  <button
                    v-if="qualityDispatchCanActForViewer(item)"
                    class="quality-dispatch-action"
                    :disabled="qualityDispatchEnsuring(item)"
                    @click.stop="openQualityDispatchTodo(item)"
                  >{{ qualityDispatchEnsuring(item) ? '正在准备...' : qualityDispatchActionText(item) }}</button>
                  <button class="quality-dispatch-toggle" @click.stop="toggleQualityDispatchItem(item)">
                    <text>{{ qualityDispatchItemExpanded(item) ? '收起详情' : '展开详情' }}</text>
                    <uni-icons :type="qualityDispatchItemExpanded(item) ? 'top' : 'bottom'" size="15" color="#64748b" />
                  </button>
                </view>
              </view>
            </view>
            <view v-else-if="qualityDispatchHasFilters" class="state-card">当前筛选条件下暂无品质分发记录。</view>
            <view v-else-if="qualityDispatchLoading" class="state-card">正在读取待办...</view>
            <view v-else class="state-card">暂无品质分发待办</view>
            </template>
          </view>

          <view class="todo-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">当前待办任务</text>
                <text class="panel-subtitle">{{ roleQueueItems.length > 0 ? `${roleQueueItems.length} 项需要处理` : '没有需要处理的任务卡' }}</text>
              </view>
              <button class="small-btn" :disabled="todoLoading" @click="loadTodoPage">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>

            <view class="todo-panel-body">
              <view v-if="roleQueueError" class="state-card error">{{ roleQueueError }}</view>
              <view v-else-if="roleQueueLoading && !roleQueueItems.length" class="state-card">正在读取待办...</view>
              <view v-else-if="!roleQueueItems.length" class="todo-empty">
                <uni-icons type="compose" size="22" color="#334155" />
                <view>
                  <text>暂无待办任务</text>
                  <text>当前没有需要及时处理的任务，系统提醒请查看右上角铃铛。</text>
                </view>
              </view>

              <view v-else class="task-list">
                <view v-if="qualityReconcileTasks.length" class="reconcile-group-card">
                  <view class="reconcile-group-head" @click="toggleQualityReconcileGroup">
                    <view>
                      <text>对账待处理</text>
                      <text>{{ qualityReconcileTasks.length }} 项对账任务，展开后处理</text>
                    </view>
                    <uni-icons :type="qualityReconcileOpen ? 'up' : 'down'" size="16" color="#334155" />
                  </view>
                  <view v-if="qualityReconcileOpen" class="reconcile-task-list">
                    <view v-for="task in qualityReconcileTasks" :key="taskKey(task)" class="reconcile-task-card">
                      <view class="reconcile-task-head">
                        <view>
                          <text>{{ reconcileBusinessTitle(task) }}</text>
                          <text>{{ reconcileStepName(task) }}：{{ reconcileStatementNo(task) }}</text>
                        </view>
                        <view>
                          <text class="tag warning">待处理</text>
                          <button class="reconcile-preview-button" :disabled="reconcileTaskLoading(task)" @click="openReconcilePreview(task)">
                            <uni-icons type="eye" size="15" color="#1d4ed8" />
                            <text>{{ reconcileTaskLoading(task) ? '读取中' : '预览' }}</text>
                          </button>
                        </view>
                      </view>
                      <view class="reconcile-task-meta">
                        <view>
                          <text>对账单</text>
                          <text>{{ reconcileStatementNo(task) }}</text>
                        </view>
                        <view>
                          <text>当前节点</text>
                          <text>{{ reconcileStepName(task) }}</text>
                        </view>
                        <view>
                          <text>复核范围</text>
                          <text>品质仅查看退货及协商异常</text>
                        </view>
                        <view>
                          <text>数据来源</text>
                          <text>实时业务数据</text>
                        </view>
                      </view>
                      <view v-if="reconcileTaskError(task)" class="reconcile-task-message error">{{ reconcileTaskError(task) }}</view>
                      <view v-else-if="reconcileTaskLoading(task)" class="reconcile-task-message">正在读取品质对账明细...</view>
                      <view v-else-if="reconcileTaskDetail(task)" class="reconcile-review-summary">
                        <view class="reconcile-review-summary-head">
                          <text>品质仅查看退货及协商异常</text>
                          <text>{{ reconcileQualityGroups(task).length }} 组 / {{ reconcileDetailRows(task).length }} 条</text>
                        </view>
                        <view v-for="group in reconcileQualityGroups(task)" :key="group.key" class="reconcile-review-group">
                          <text>{{ group.documentType }} {{ group.documentNo }}</text>
                          <text>{{ reconcileGroupTimeSummary(group.rows) }}</text>
                          <text>{{ reconcileGroupPartSummary(group.rows) }}</text>
                          <text>{{ group.rows.length }} 条 / {{ reconcileGroupQuantitySummary(group.rows) }} / {{ reconcileGroupPendingCount(task, group) ? `待复核 ${reconcileGroupPendingCount(task, group)} 条` : '已复核' }}</text>
                        </view>
                        <view v-if="!reconcileDetailRows(task).length" class="reconcile-task-message">当前对账单没有品质需确认的退货或协商异常。</view>
                      </view>
                      <view class="reconcile-task-actions">
                        <button class="primary-action" :disabled="reconcileTaskSubmitting(task) || reconcileTaskLoading(task)" @click="handleReconcilePrimaryAction(task)">
                          {{ reconcileTaskReviewed(task) ? '通过' : '复核并审批' }}
                        </button>
                        <button class="reconcile-reject-button" :disabled="reconcileTaskSubmitting(task) || reconcileTaskLoading(task)" @click="openReconcileReject(task)">整单退回</button>
                      </view>
                    </view>
                  </view>
                </view>

                <view v-for="task in qualityOperationalTasks" :key="taskKey(task)" class="task-card">
                  <view class="task-card-head">
                    <view>
                      <view class="tag-row">
                        <text class="tag warning">{{ taskStageText(task) }}</text>
                        <text class="tag orange">{{ qualityStatusText(task) }}</text>
                      </view>
                      <text class="task-kind">{{ isQualityIssue(task) ? '质量异常' : '品质质检' }}</text>
                      <text class="task-title">{{ taskCardTitle(task) }}</text>
                      <text v-if="!isQualityIssue(task)" class="task-summary">{{ qualityTaskSummary(task) }}</text>
                      <text v-else class="task-summary">{{ task.summary || task.description || '质量异常待处理' }}</text>
                    </view>
                    <text class="task-time">{{ formatTime(task.updated_at || task.updatedAt || task.created_at || task.createdAt) }}</text>
                  </view>

                  <view class="task-meta">
                    <view v-for="meta in taskMeta(task)" :key="meta.label">
                      <text>{{ meta.label }}</text>
                      <text>{{ meta.value }}</text>
                    </view>
                  </view>

                  <view v-if="!isQualityIssue(task)" class="quality-metric-grid">
                    <view v-for="metric in qualityTaskMetrics(task)" :key="metric.label" class="quality-metric-cell">
                      <text>{{ metric.label }}</text>
                      <text>{{ metric.value }}</text>
                    </view>
                  </view>

                  <view class="task-card-toolbar">
                    <button v-if="!isQualityIssue(task)" class="quality-fold-button" @click="openQualityDetail(task)">
                      <uni-icons type="list" size="15" color="#334155" />
                      <text>查看明细</text>
                    </button>
                    <button class="task-refresh-button" :disabled="todoLoading" @click="loadTodoPage">
                      <uni-icons type="refreshempty" size="15" color="#334155" />
                      <text>{{ todoLoading ? '刷新中' : '刷新' }}</text>
                    </button>
                  </view>

                  <view v-if="canClaimQualityTask(task)" class="agent-actions">
                    <view>
                      <text>Agent 内操作</text>
                      <text>领取后进入质检中</text>
                    </view>
                    <button class="primary-action" :disabled="workflowSubmitting" @click="claimQualityTask(task)">
                      <uni-icons type="checkbox" size="15" color="#fff" />
                      <text>{{ workflowSubmitting ? '领取中' : '领取质检' }}</text>
                    </button>
                  </view>
                  <view v-else class="agent-actions">
                    <view>
                      <text>{{ isQualityIssue(task) ? '异常处理' : '质检处理' }}</text>
                      <text>{{ isQualityIssue(task) ? '进入异常中心查看详情' : '进入质检任务填写结果' }}</text>
                    </view>
                    <button class="primary-action" @click="isQualityIssue(task) ? openQualityTask(task) : openQualityHandling(task)">
                      <uni-icons :type="isQualityIssue(task) ? 'eye' : 'list'" size="15" color="#fff" />
                      <text>{{ isQualityIssue(task) ? '查看异常' : '明细 / 办理' }}</text>
                    </button>
                  </view>
                </view>
              </view>
          </view>
          </view>
        </view>

        <view v-else-if="currentMode === 'orderCenter'" class="order-page">
          <view class="order-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input v-model="orderTraceQueryDraft" confirm-type="search" placeholder="查询设计单、模号、采购申请、订单、零件、供应商" @confirm="applyOrderTraceQuery" />
            <button class="query-btn" @click="applyOrderTraceQuery">查询</button>
          </view>

          <view class="order-panel">
            <text class="panel-title">当前角色暂未接入流程追踪</text>
            <text class="panel-subtitle">可通过待办事项处理任务，或新建对话查询具体业务单据。</text>
          </view>
        </view>

        <view v-else class="chat-page">
          <view v-if="!messages.length && !loading" class="new-chat-home">
            <view class="new-chat-greeting">
              <text class="new-chat-title">有什么我能帮你的吗？</text>
              <view v-for="group in qualityPromptGroups" :key="group.title" class="prompt-group">
                <text class="prompt-group-title">• {{ group.title }}</text>
                <view class="prompt-list">
                  <button v-for="prompt in group.prompts" :key="prompt" class="prompt-chip" :disabled="sending" @click="sendPrompt(prompt)">
                    <text>{{ prompt }}</text>
                  </button>
                </view>
              </view>
            </view>
            <view class="composer-card">
              <textarea v-model="inputText" class="home-input" auto-height maxlength="-1" :show-confirm-bar="false" placeholder="可查询质检待办、验收结果或质量异常..." />
              <button class="round-send" :disabled="sending || !inputText.trim()" @touchend.stop.prevent="sendMessage" @click.stop="sendMessage">
                <uni-icons type="arrow-up" size="20" color="#fff" />
              </button>
            </view>
          </view>

          <view v-if="loading && !messages.length" class="state-card">加载会话中...</view>

          <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
            <view class="avatar"><text>{{ message.role === 'user' ? '我' : 'AI' }}</text></view>
            <view class="bubble-wrap">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '品质人员' : '品质助手' }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
              </view>
              <view v-if="message.content" class="bubble">
                <view class="message-content">
                  <view v-for="(block, blockIndex) in messageContentBlocks(message.content)" :key="`block-${blockIndex}`" :class="['message-block', block.type === 'bullet' ? 'is-bullet' : 'is-paragraph']">
                    <text v-if="block.type === 'bullet'" class="message-bullet-dot">•</text>
                    <view class="message-block-text">
                      <text v-for="(part, partIndex) in block.parts" :key="`part-${partIndex}`" :class="['message-part', part.strong ? 'is-strong' : '']">{{ part.text }}</text>
                    </view>
                  </view>
                </view>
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
              <ai-ui-action-list :items="message.uiActions" :busy="sending" @action="handleUiAction" />
              <ai-interaction-card v-if="message.interaction" :interaction="message.interaction" :busy="workflowSubmitting" @submit="submitMessageInteraction" />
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
            <textarea v-model="inputText" class="message-input" auto-height :adjust-position="true" maxlength="-1" :show-confirm-bar="false" confirm-type="send" placeholder="输入品质人员相关问题..." placeholder-class="message-input-placeholder" />
      </view>
      <button class="send-btn" :disabled="sending || !inputText.trim()" @touchend.stop.prevent="sendMessage" @click.stop="sendMessage">{{ sending ? '发送中' : '发送' }}</button>
    </view>

    <uni-popup ref="qualityDetailPopup" type="bottom" background-color="#ffffff">
      <view class="quality-detail-dialog">
        <view class="quality-detail-head">
          <view>
            <text>{{ qualityDetailHandling ? '质检明细与办理' : '质检明细' }}</text>
            <text>{{ activeQualityDetailTask ? `${taskCardTitle(activeQualityDetailTask)} · 入库单 ${displayValue(qualityPayload(activeQualityDetailTask).inboundNo || qualityPayload(activeQualityDetailTask).inbound_no)}` : '' }}</text>
          </view>
          <button class="quality-detail-close" @click="closeQualityDetail">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>
        <scroll-view class="quality-detail-scroll" scroll-y :show-scrollbar="false">
          <view v-if="activeQualityDetailTask" class="quality-detail-content">
            <view class="quality-detail-summary">
              <view v-for="meta in qualityDetailSummary(activeQualityDetailTask)" :key="meta.label">
                <text>{{ meta.label }}</text>
                <text>{{ meta.value }}</text>
              </view>
            </view>
            <view :class="['quality-detail-notice', qualityDetailHandling ? 'is-active' : (canClaimQualityTask(activeQualityDetailTask) ? 'is-pending' : 'is-active')]">
              <view class="quality-detail-notice-icon">
                <uni-icons type="checkbox" size="17" :color="canClaimQualityTask(activeQualityDetailTask) ? '#28725f' : '#2563eb'" />
              </view>
              <view class="quality-detail-notice-copy">
                <text class="quality-detail-notice-title">{{ qualityDetailHandling ? '填写质检结果' : (canClaimQualityTask(activeQualityDetailTask) ? '待领取提示' : '办理提示') }}</text>
                <text>{{ qualityDetailHandling ? '请按实际检验结果填写合格与不合格数量；提交后系统仅将合格数量转为可用库存。' : (canClaimQualityTask(activeQualityDetailTask) ? '当前任务尚未领取。确认明细后，请在卡片上点击“领取质检”。' : '当前任务已领取，可从卡片点击“明细 / 办理”进入质检处理。') }}</text>
              </view>
            </view>
            <view v-if="qualityDetailHandling" class="quality-handle-form">
              <view class="quality-handle-field">
                <text>质检类型</text>
                <view class="quality-handle-options">
                  <button v-for="option in qualityInspectionTypeOptions" :key="option.value" :class="qualityHandlingForm.inspectionType === option.value ? 'active' : ''" :disabled="qualityHandlingSubmitting" @click="setQualityInspectionType(option.value)">{{ option.label }}</button>
                </view>
              </view>
              <view class="quality-handle-field">
                <text>质检结论</text>
                <view class="quality-handle-options">
                  <button v-for="option in qualityInspectionResultOptions" :key="option.value" :class="qualityHandlingForm.result === option.value ? 'active' : ''" :disabled="qualityHandlingSubmitting || qualityHandlingForm.inspectionType === 'exempt'" @click="setQualityInspectionResult(option.value)">{{ option.label }}</button>
                </view>
              </view>
              <view class="quality-handle-remark">
                <text>备注</text>
                <input v-model="qualityHandlingForm.remark" :disabled="qualityHandlingSubmitting" :placeholder="qualityHandlingForm.inspectionType === 'exempt' ? '请输入免检说明' : '可选'" />
              </view>
            </view>
            <view class="quality-detail-section-head">
              <text>质检明细</text>
              <text>{{ qualityTaskDetailSummary(activeQualityDetailTask) }}</text>
            </view>
            <view class="quality-detail-list">
              <view v-if="!qualityTaskDetails(activeQualityDetailTask).length" class="quality-detail-empty">当前质检任务没有返回明细。</view>
              <view v-for="(row, rowIndex) in qualityDetailRows" :key="`quality-detail-${rowIndex}`" class="quality-detail-card">
                <view class="quality-detail-card-head">
                  <view class="quality-detail-card-index">{{ rowIndex + 1 }}</view>
                  <view class="quality-detail-card-material">
                    <text>{{ detailName(row) }}</text>
                    <text v-if="detailCode(row) !== '-'">编号：{{ detailCode(row) }}</text>
                  </view>
                </view>
                <view class="quality-detail-card-meta">
                  <view>
                    <text>规格</text>
                    <text>{{ detailSpec(row) }}</text>
                  </view>
                  <view>
                    <text>入库数量</text>
                    <text>{{ detailInboundQty(row) }}</text>
                  </view>
                  <view>
                    <text>单位</text>
                    <text>{{ detailUnit(row) }}</text>
                  </view>
                </view>
                <view v-if="qualityDetailHandling && qualityHandlingForm.inspectionType !== 'exempt'" class="quality-handle-row-fields">
                  <view><text>抽检</text><input v-model="qualityHandlingForm.details[rowIndex].sampleQty" :disabled="qualityHandlingSubmitting || qualityHandlingForm.inspectionType === 'full'" type="digit" /></view>
                  <view><text>合格</text><input v-model="qualityHandlingForm.details[rowIndex].qualifiedQty" :disabled="qualityHandlingSubmitting" type="digit" /></view>
                  <view><text>不合格</text><input v-model="qualityHandlingForm.details[rowIndex].unqualifiedQty" :disabled="qualityHandlingSubmitting" type="digit" /></view>
                  <view class="quality-handle-reason"><text>不合格原因</text><input v-model="qualityHandlingForm.details[rowIndex].reason" :disabled="qualityHandlingSubmitting" placeholder="不合格时填写" /></view>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>
        <view :class="['quality-detail-footer', activeQualityDetailTask && !canClaimQualityTask(activeQualityDetailTask) ? '' : 'single']">
          <button class="reconcile-secondary-action" :disabled="qualityHandlingSubmitting" @click="closeQualityDetail">关闭</button>
          <button v-if="activeQualityDetailTask && !canClaimQualityTask(activeQualityDetailTask)" class="primary-action" :disabled="qualityHandlingSubmitting" @click="qualityDetailHandling ? submitQualityHandling() : openQualityTaskFromDetail()">
            <uni-icons :type="qualityDetailHandling ? 'checkbox' : 'list'" size="15" color="#fff" />
            <text>{{ qualityDetailHandling ? (qualityHandlingSubmitting ? '提交中' : '提交质检') : '办理' }}</text>
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="reconcilePreviewPopup" type="bottom" background-color="#ffffff">
      <view class="reconcile-dialog">
        <view class="reconcile-dialog-head">
          <view>
            <text>对账单预览</text>
            <text>{{ activeReconcileStatementNo }}</text>
          </view>
          <button class="reconcile-dialog-close" @click="closeReconcilePreview">
            <uni-icons type="closeempty" size="18" color="#64748b" />
          </button>
        </view>
        <scroll-view class="reconcile-dialog-scroll" scroll-y :show-scrollbar="false">
          <view v-if="activeReconcileDetail" class="reconcile-dialog-content">
            <view class="reconcile-preview-overview">
              <text>{{ activeReconcileDetail.statement?.businessTitle || reconcileBusinessTitle(activeReconcileTask) }}</text>
              <view class="reconcile-task-meta">
                <view>
                  <text>对账单</text>
                  <text>{{ activeReconcileStatementNo }}</text>
                </view>
                <view>
                  <text>对账月份</text>
                  <text>{{ activeReconcileDetail.statement?.statementMonth || '-' }}</text>
                </view>
                <view>
                  <text>对账对象</text>
                  <text>{{ activeReconcileDetail.statement?.partnerName || '-' }}</text>
                </view>
                <view>
                  <text>当前状态</text>
                  <text>{{ activeReconcileDetail.statement?.statusLabel || '内部确认中' }}</text>
                </view>
              </view>
            </view>
            <view class="reconcile-dialog-section">
              <view class="reconcile-dialog-section-head">
                <text>品质退货/协商异常</text>
                <text>{{ activeReconcileDetailRows.length }} 条</text>
              </view>
              <view v-if="!activeReconcileDetailRows.length" class="reconcile-empty-detail">当前对账单没有品质需确认的退货或协商异常。</view>
              <view v-for="(row, index) in activeReconcileDetailRows" :key="`preview-${reconcileDetailId(row) || 'row'}-${index}`" class="reconcile-preview-row">
                <view>
                  <text>{{ reconcileQualityReferenceLabel(row) }}</text>
                  <text>模具/组装：{{ reconcileMoldAssemblyLabel(row) }}</text>
                  <template v-if="reconcileRowIsOutsource(row)">
                    <text>零件号：{{ reconcilePartNo(row) }}</text>
                    <text>零件名称：{{ reconcilePartName(row) }}</text>
                  </template>
                  <text v-else>物料：{{ reconcileMaterialName(row) }}</text>
                </view>
                <view>
                  <text>{{ reconcileQuantityLabel(row) }}</text>
                  <text>{{ reconcileDate(row.occurTime || row.occur_time) }}</text>
                  <button class="reconcile-chain-entry" :disabled="reconcileChainLoading" @click="openReconcileDocumentChain(row)">查看单据链</button>
                </view>
              </view>
            </view>
            <view class="reconcile-dialog-section">
              <view class="reconcile-dialog-section-head">
                <text>审批流程</text>
                <text>{{ activeReconcileApprovalSteps.length }} 个节点</text>
              </view>
              <view class="reconcile-flow-list">
                <view v-for="step in activeReconcileApprovalSteps" :key="`${step.stepCode || step.step_code}-${step.id || step.stepOrder}`" class="reconcile-flow-step">
                  <view>
                    <text>{{ step.stepName || step.step_name || '流程节点' }}</text>
                    <text>{{ reconcileApproverNames(step) }}</text>
                  </view>
                  <text>{{ step.statusLabel || reconcileStepStatusLabel(step.status) }}</text>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="reconcile-dialog-footer reconcile-preview-footer">
          <button class="reconcile-secondary-action" @click="closeReconcilePreview">关闭</button>
          <button class="reconcile-secondary-action" :disabled="reconcileDownloadBusy || !reconcileStatementId(activeReconcileTask)" @click="downloadActiveReconcileStatement">
            {{ reconcileDownloadBusy ? '下载中' : '下载' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="reconcileChainPopup" type="bottom" background-color="#ffffff">
      <view class="reconcile-chain-dialog">
        <view class="reconcile-dialog-head">
          <view>
            <text>业务单据链</text>
            <text>当前流水 · {{ reconcileChainTitle }}</text>
          </view>
          <button class="reconcile-dialog-close" @click="closeReconcileDocumentChain">
            <uni-icons type="closeempty" size="18" color="#64748b" />
          </button>
        </view>
        <scroll-view class="reconcile-dialog-scroll" scroll-y :show-scrollbar="false">
          <view class="reconcile-dialog-content">
            <view class="reconcile-chain-evidence">
              <text>业务单据链</text>
              <text>当前流水 · {{ reconcileChainTitle }}</text>
              <view>
                <view>
                  <text>物料/零件</text>
                  <text>{{ reconcileChainMaterial }}</text>
                </view>
                <view>
                  <text>模具/组装</text>
                  <text>{{ reconcileChainMoldAssembly }}</text>
                </view>
                <view>
                  <text>含税金额</text>
                  <text>{{ reconcileChainAmount }}</text>
                </view>
              </view>
            </view>
            <view class="reconcile-chain-overview">
              <text>流转概览</text>
              <text>{{ reconcileChainFlowLabel }}</text>
              <text>共关联 {{ reconcileChainNodes.length }} 个业务节点，单号用于追溯原始业务单据。</text>
            </view>
            <view v-if="reconcileChainLoading" class="state-card">正在读取 ERP 单据节点...</view>
            <view v-else-if="reconcileChainError" class="state-card error">
              <text>{{ reconcileChainError }}</text>
              <button @click="retryReconcileDocumentChain">重试</button>
            </view>
            <view v-else-if="!reconcileChainNodes.length" class="state-card">当前流水没有返回单据链节点。</view>
            <view v-else class="reconcile-chain-list">
              <view v-for="(node, index) in reconcileChainNodes" :key="firstText(node.id, node.no, node.documentNo, node.document_no, index)" :class="['reconcile-chain-node', { 'tone-deduction': node.tone === 'deduction', 'tone-exception': node.tone === 'exception' }]">
                <view class="reconcile-chain-index">{{ index + 1 }}</view>
                <view class="reconcile-chain-node-body">
                  <view>
                    <text>{{ reconcileChainNodeTitle(node) }}</text>
                    <text>{{ reconcileChainNodeStatus(node) }}</text>
                  </view>
                  <text class="reconcile-chain-document-no">{{ reconcileChainNodeNo(node) }}</text>
                  <text>{{ reconcileChainNodeMeta(node) }}</text>
                  <text v-if="node.note" class="reconcile-chain-node-note">{{ node.note }}</text>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="reconcile-chain-footer">
          <button class="primary-action" @click="closeReconcileDocumentChain">关闭</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="reconcileReviewPopup" type="bottom" background-color="#ffffff">
      <view class="reconcile-dialog review">
        <view class="reconcile-dialog-head">
          <view>
            <text>品质退货/协商异常</text>
            <text>共 {{ activeReconcileDetailRows.length }} 条，待复核 {{ activeReconcileMissingRows.length }} 条</text>
          </view>
          <button class="reconcile-dialog-close" @click="closeReconcileReview">
            <uni-icons type="closeempty" size="18" color="#64748b" />
          </button>
        </view>
        <scroll-view class="reconcile-dialog-scroll" scroll-y :show-scrollbar="false">
          <view class="reconcile-dialog-content">
            <view v-for="(row, index) in activeReconcileDetailRows" :key="`review-${reconcileDetailId(row) || 'row'}-${index}`" class="reconcile-review-row">
              <view class="reconcile-review-row-head">
                <view>
                  <text>{{ reconcileQualityReferenceLabel(row) }}</text>
                  <text>模具/组装：{{ reconcileMoldAssemblyLabel(row) }}</text>
                  <text>物料/零件：{{ reconcileMaterialPartLabel(row) }}</text>
                </view>
                <text :class="reconcileRowReviewed(row) ? 'tag reviewed' : 'tag warning'">{{ reconcileRowReviewed(row) ? '已复核' : '待复核' }}</text>
              </view>
              <view class="reconcile-review-row-meta">
                <text>{{ reconcileQuantityLabel(row) }}</text>
                <text>{{ reconcileDate(row.occurTime || row.occur_time) }}</text>
              </view>
              <textarea
                v-model="reconcileReviewRemarks[reconcileDetailId(row)]"
                class="reconcile-review-input"
                :disabled="reconcileRowReviewed(row)"
                placeholder="无异议可留空；驳回必填原因"
              />
              <view v-if="!reconcileRowReviewed(row)" class="reconcile-review-row-actions">
                <button :disabled="reconcileRowSaving(row)" @click="saveReconcileRow(row, true)">确认</button>
                <button :disabled="reconcileRowSaving(row)" @click="saveReconcileRow(row, false)">驳回</button>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="reconcile-dialog-footer review-footer">
          <button class="reconcile-secondary-action" :disabled="Boolean(reconcileSubmitting) || !activeReconcileMissingRows.length" @click="confirmAllReconcileRows">
            {{ reconcileSubmitting === 'review-all' ? '正在确认' : '全部无异议确认' }}
          </button>
          <button class="primary-action" :disabled="Boolean(reconcileSubmitting) || activeReconcileMissingRows.length > 0" @click="approveActiveReconcile">
            {{ reconcileSubmitting === 'approve' ? '提交中' : '确认通过' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="reconcileRejectPopup" type="center" background-color="transparent">
      <view class="reconcile-reject-dialog">
        <text>整单退回</text>
        <text>将结束当前审批流程，并把整张对账单标记为内部退回。</text>
        <textarea v-model="reconcileRejectReason" placeholder="请输入整单退回原因" />
        <view>
          <button class="reconcile-secondary-action" @click="closeReconcileReject">取消</button>
          <button class="reconcile-reject-confirm" :disabled="reconcileSubmitting === 'reject'" @click="rejectActiveReconcile">
            {{ reconcileSubmitting === 'reject' ? '提交中' : '确认退回' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <QualityDispatchPopup ref="qualityDispatchPopup" @updated="loadQualityDispatchTodos" />
    <QualityArchivePopup ref="qualityArchivePopup" @updated="loadQualityDispatchTodos" />

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">品质人员</text>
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
                <text class="session-title">{{ item.title || '品质人员对话' }}</text>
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
        </view>
      </view>
    </uni-popup>

  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS, STORAGE_KEY_USER_INFO } from '../constants/app'
import { qualityAiConversationApi } from '../api/quality/aiConversation'
import { exceptionApi } from '../api/quality/exception'
import QualityDispatchPopup from '../components/QualityDispatchPopup.vue'
import QualityArchivePopup from '../components/QualityArchivePopup.vue'
import { REPAIR_ENTRY_TYPE, resolveRepairMobilePath } from '../../../utils/repairNavigation'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { assertAgentReconcileAction } from '../api/reconcile/agentContinuation'
import { isReconcileConversationSession } from '../../../api/reconcile/conversationNavigation'
import AiUiActionList from '../../../components/ai-conversation/ai-ui-action-list.vue'
import AiInteractionCard from '../../../components/ai-conversation/ai-interaction-card.vue'
import { normalizeAiMessage, normalizeRoleTask, resolveSessionId, resolveSessionState } from '../utils/aiConversationContract'
import { AI_ACTION_FALLBACK_MESSAGE, executeAiAction } from '../services/aiActionRouter'
import { openAiNotification } from '../services/aiNotificationRouter'
import { useRoleAiConversation } from '../hooks/useRoleAiConversation'
import {
  buildReconcileDocumentChain,
  reconcileDocumentChainExceptions,
  reconcileDocumentChainNodeNo,
  reconcileDocumentChainNodeStatus,
  reconcileDocumentChainNodeTime,
  reconcileDocumentChainNodeTitle
} from '../utils/reconcileDocumentChain'
import {
  reconcileWorkflowErrorMessage
} from '../utils/reconcileWorkflowApproval'
import {
  dedupeReconcileRoleTasks,
  isReconcileRoleTask
} from '../utils/reconcileRoleTask.js'
import {
  QUALITY_DISPATCH_STAGE_OPTIONS,
  QUALITY_DISPATCH_STATUS_OPTIONS,
  qualityDispatchActionLabel,
  qualityDispatchActionMode,
  qualityDispatchCanAct,
  qualityDispatchEventDueTime,
  qualityDispatchEventList,
  qualityDispatchEventName,
  qualityDispatchEventOperator,
  qualityDispatchEventStage,
  qualityDispatchEventTime,
  qualityDispatchAttachmentList,
  qualityDispatchFilterOptions,
  qualityDispatchMatchesFilters,
  qualityDispatchProcessStatus,
  qualityDispatchStatusLabel
} from '../utils/qualityDispatch'

const QUALITY_DISPATCH_EXCEPTION_TYPE_LABELS = {
  outsourcing_delay: '委外延期',
  outsourcing_quality_issue: '委外质量异常',
  outsourcing_issue: '委外单据异常',
  outsourcing_material_margin: '材料余量异常',
  outsourcing_material_tolerance: '材料公差异常',
  outsourcing_material_quality: '材料材质异常',
  outsourcing_material_can_use: '材料可用性确认',
  outsourcing_material_issue: '委外材料异常',
  post_inbound_return: '入库后退货',
  material_short: '数量短缺',
  assembly_issue: '组装异常',
  mold_repair_modify: '修模改模',
  machine_fault: '机台故障',
  quality_issue: '质量异常',
  design_wrong_material: '买错料',
  design_excess_quantity: '多买料',
  design_specification_error: '规格/材质选错',
  design_duplicate_purchase: '重复申请采购',
  design_procurement_other: '其他设计采购责任',
  other_issue: '其他异常'
}
const QUALITY_DISPATCH_EXCEPTION_LEVEL_LABELS = {
  low: '一般',
  medium: '重要',
  high: '严重',
  critical: '紧急',
  normal: '一般',
  important: '重要',
  urgent: '紧急'
}
const QUALITY_DISPATCH_SOURCE_MODULE_LABELS = {
  outsourcing: '委外管理',
  warehouse: '仓储管理',
  assembly: '装配管理',
  quality: '品质管理',
  mold_repair_modify: '设计修模改模',
  outsource_quality_test_data: '委外异常测试数据'
}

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
const roleQueueSummary = ref(null)
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const qualityDispatchRows = ref([])
const qualityDispatchLoading = ref(false)
const qualityDispatchError = ref('')
const qualityDispatchExpanded = ref(false)
const expandedQualityDispatchItems = ref({})
const qualityDispatchFilterMonth = ref('')
const qualityDispatchFilterStatus = ref('')
const qualityDispatchFilterMoldNo = ref('')
const qualityDispatchFilterDepartment = ref('')
const qualityDispatchFilterStage = ref('')
const ensuringQualityDispatchKey = ref('')
const qualityDispatchPopup = ref(null)
const qualityArchivePopup = ref(null)
const workflowSubmitting = ref(false)
const qualityDetailPopup = ref(null)
const activeQualityDetailTask = ref(null)
const qualityDetailHandling = ref(false)
const qualityHandlingSubmitting = ref(false)
const qualityHandlingForm = ref({ inspectionType: 'sampling', result: 'qualified', remark: '', details: [] })
const qualityReconcileOpen = ref(false)
const reconcileTaskDetails = ref({})
const reconcileTaskLoadingState = ref({})
const reconcileTaskErrors = ref({})
const reconcilePreviewPopup = ref(null)
const reconcileChainPopup = ref(null)
const reconcileReviewPopup = ref(null)
const reconcileRejectPopup = ref(null)
const activeReconcileTask = ref(null)
const reconcileChainRow = ref(null)
const reconcileChainNodes = ref([])
const reconcileChainLoading = ref(false)
const reconcileChainError = ref('')
const reconcileReviewRemarks = ref({})
const reconcileRowSavingState = ref({})
const reconcileSubmittingState = ref({})
const reconcileSubmitting = computed(() => reconcileTaskSubmittingAction(activeReconcileTask.value))
const reconcileDownloadBusy = ref(false)
const reconcileRejectReason = ref('')
const orderTraceQueryDraft = ref('')
const notificationBell = ref(null)
let queueTimer = null
let queueRefreshing = false

const qualityPromptGroups = [
  {
    title: '项目对话',
    prompts: ['问一下青岛韩跃 M250238-P4 这单接不接', '订单 PO20260716007 货发了吗？', '订单 PO20260716007 的物流单号是多少？']
  },
  {
    title: '通用对话',
    prompts: ['我要拆单', '说明一下待接单和催单中的区别']
  },
  {
    title: '采购状态查询',
    prompts: ['查一下 M250238-P4 的钢料采购状态', '查看 M250238-P4 的采购订单到货进度', '青岛韩跃当前有哪些未完成订单？', '查看我负责的待接单采购订单', '哪些钢料订单交期临近？']
  }
]
const qualityInspectionTypeOptions = [{ value: 'exempt', label: '免检' }, { value: 'sampling', label: '抽检' }, { value: 'full', label: '全检' }]
const qualityInspectionResultOptions = [{ value: 'qualified', label: '合格' }, { value: 'partial', label: '部分合格' }, { value: 'unqualified', label: '不合格' }]

const LOCAL_SESSIONS_KEY = 'quality_ai_conversation_sessions'
const {
  sessions: localSessions,
  readCache: readHistoryCache,
  syncHistory: syncSharedHistory,
  upsertSession: sharedUpsertSession,
  removeSession: sharedRemoveSession,
  togglePinned: sharedTogglePinned
} = useRoleAiConversation({
  roleKey: 'quality_user',
  storageKey: LOCAL_SESSIONS_KEY,
  filterSession: (item) => !isQualityReconcileHistorySession(item)
})

function isQualityResidentSession(item = {}) {
  const text = [
    item.sessionId,
    item.id,
    item.title,
    item.name,
    item.sessionTitle,
    item.conversationTitle,
    item.summary,
    item.displayTitle,
    item.type,
    item.kind,
    item.roleResident,
    item.roleResidentKey
  ].map((value) => String(value ?? '')).join(' ')
  return /(\u54c1\u8d28\u4eba\u5458|\u54c1\u8d28).*(\u5e38\u9a7b\u4f1a\u8bdd|\u5e38\u9a7b\u5bf9\u8bdd|\u5e38\u9a7b)/.test(text) || /quality[_-]?resident/i.test(text)
}

function isQualityReconcileHistorySession(item = {}) {
  if (isReconcileConversationSession(item)) return true
  const text = [
    item.title,
    item.name,
    item.sessionTitle,
    item.session_title,
    item.conversationTitle,
    item.conversation_title,
    item.businessTitle,
    item.business_title
  ].map((value) => String(value ?? '')).join(' ')
  return /\u5bf9\u8d26|reconcile/i.test(text)
}

function filterQualityHistorySessions(sessions = []) {
  return (Array.isArray(sessions) ? sessions : []).filter((item) => (
    item && !isQualityResidentSession(item) && !isQualityReconcileHistorySession(item)
  ))
}

const roleQueueItems = computed(() => dedupeReconcileRoleTasks(
  normalizeList(roleQueueSummary.value).map(normalizeRoleTask),
  'quality_user'
))
const qualityReconcileTasks = computed(() => roleQueueItems.value.filter(isQualityReconcileTask))
const qualityOperationalTasks = computed(() => roleQueueItems.value.filter((task) => !isQualityReconcileTask(task)))
const activeReconcileDetail = computed(() => reconcileTaskDetail(activeReconcileTask.value))
const qualityDetailRows = computed(() => qualityDetailHandling.value ? qualityHandlingForm.value.details : qualityTaskDetails(activeQualityDetailTask.value))
const activeReconcileStatementNo = computed(() => reconcileStatementNo(activeReconcileTask.value))
const activeReconcileDetailRows = computed(() => reconcileRowsFromDetail(activeReconcileDetail.value))
const activeReconcileApprovalSteps = computed(() => normalizeList(
  activeReconcileDetail.value?.approvalSteps
  || activeReconcileDetail.value?.approval_steps
  || activeReconcileDetail.value?.conversationFlowSteps
  || activeReconcileDetail.value?.conversation_flow_steps
))
const activeReconcileMissingRows = computed(() => activeReconcileDetailRows.value.filter((row) => !reconcileRowReviewed(row)))
const reconcileChainTitle = computed(() => firstText(
  reconcileChainRow.value?.ledgerNo,
  reconcileChainRow.value?.ledger_no,
  reconcileChainRow.value?.returnNo,
  reconcileChainRow.value?.return_no,
  reconcileChainRow.value?.inspectionNo,
  reconcileChainRow.value?.inspection_no,
  '当前流水'
))
const reconcileChainMaterial = computed(() => reconcileMaterialPartLabel(reconcileChainRow.value || {}))
const reconcileChainMoldAssembly = computed(() => reconcileMoldAssemblyLabel(reconcileChainRow.value || {}))
const reconcileChainAmount = computed(() => {
  const amount = Number(reconcileChainRow.value?.amountWithTax ?? reconcileChainRow.value?.amount_with_tax)
  return Number.isFinite(amount) ? `¥${amount.toFixed(2)}` : '¥-'
})
const reconcileChainFlowLabel = computed(() => (
  reconcileChainNodes.value.map(reconcileChainNodeTitle).join(' → ') || '-'
))
const todoLoading = computed(() => roleQueueLoading.value || qualityDispatchLoading.value)
const qualityDispatchFilterData = computed(() => qualityDispatchFilterOptions(qualityDispatchRows.value))
const qualityDispatchMonthOptions = computed(() => [
  { label: '全部月份', value: '' },
  ...qualityDispatchFilterData.value.months.map((value) => ({ label: value, value }))
])
const qualityDispatchDepartmentOptions = computed(() => [
  { label: '全部部门', value: '' },
  ...qualityDispatchFilterData.value.departments.map((value) => ({ label: value, value }))
])
const filteredQualityDispatchRows = computed(() => qualityDispatchRows.value.filter((item) => qualityDispatchMatchesFilters(item, {
  month: qualityDispatchFilterMonth.value,
  processStatus: qualityDispatchFilterStatus.value,
  moldNo: qualityDispatchFilterMoldNo.value,
  department: qualityDispatchFilterDepartment.value,
  stage: qualityDispatchFilterStage.value
})))
const qualityDispatchHasFilters = computed(() => Boolean(
  qualityDispatchFilterMonth.value
  || qualityDispatchFilterStatus.value
  || qualityDispatchFilterMoldNo.value.trim()
  || qualityDispatchFilterDepartment.value
  || qualityDispatchFilterStage.value
))
const qualityDispatchStatusFilterLabel = computed(() => QUALITY_DISPATCH_STATUS_OPTIONS.find((item) => item.value === qualityDispatchFilterStatus.value)?.label || '全部状态')
const qualityDispatchStageFilterLabel = computed(() => QUALITY_DISPATCH_STAGE_OPTIONS.find((item) => item.value === qualityDispatchFilterStage.value)?.label || '全部节点')
const qualityDispatchStatusSummary = computed(() => {
  const rows = qualityDispatchRows.value
  const pending = rows.filter((item) => qualityDispatchProcessStatus(item) === 'pending_dispatch').length
  const processing = rows.filter((item) => qualityDispatchProcessStatus(item) === 'processing').length
  const archived = rows.filter((item) => qualityDispatchProcessStatus(item) === 'archived').length
  if (!rows.length) return '暂无品质分发待办'
  return `${pending + processing} 条待处理 · ${archived} 条已归档`
})

const visibleLocalSessions = computed(() => filterQualityHistorySessions(localSessions.value))

const groupedLocalSessions = computed(() => {
  const groups = []
  const today = []
  const earlier = []
  visibleLocalSessions.value.forEach((item) => (isToday(item.updatedAt) ? today : earlier).push(item))
  if (today.length) groups.push({ label: '正在对话中的会话 · 今天', sessions: today })
  if (earlier.length) groups.push({ label: '更早', sessions: earlier })
  return groups
})

const isAwaitingAiReply = computed(() => sending.value && messages.value.length > 0)

function modeClass(mode, base = 'mode-tab') {
  return currentMode.value === mode ? `${base} active` : base
}

function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.tasks)) return value.tasks
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.list)) return value.list
  if (Array.isArray(value?.activeTasks)) return value.activeTasks
  if (Array.isArray(value?.active_tasks)) return value.active_tasks
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.data?.items)) return value.data.items
  if (Array.isArray(value?.data?.tasks)) return value.data.tasks
  if (Array.isArray(value?.data?.rows)) return value.data.rows
  if (Array.isArray(value?.data?.list)) return value.data.list
  return []
}

function numberValue(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim()
  }
  return ''
}

function displayValue(value, fallback = '-') {
  const text = firstText(value)
  return text || fallback
}

function inlineMessageParts(text) {
  const value = String(text ?? '')
  const parts = []
  const pattern = /\*\*([^*]+)\*\*/g
  let lastIndex = 0
  let match
  while ((match = pattern.exec(value))) {
    if (match.index > lastIndex) parts.push({ text: value.slice(lastIndex, match.index), strong: false })
    parts.push({ text: match[1], strong: true })
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < value.length) parts.push({ text: value.slice(lastIndex), strong: false })
  return parts.length ? parts : [{ text: value, strong: false }]
}

function messageContentBlocks(content) {
  const text = String(content ?? '').replace(/\r\n/g, '\n')
  const blocks = []
  let paragraph = []

  const pushParagraph = () => {
    if (!paragraph.length) return
    blocks.push({
      type: 'paragraph',
      parts: inlineMessageParts(paragraph.join('\n'))
    })
    paragraph = []
  }

  text.split('\n').forEach((rawLine) => {
    const line = rawLine.trim()
    if (!line) {
      pushParagraph()
      return
    }
    const bulletMatch = line.match(/^[-*•]\s+(.+)$/)
    if (bulletMatch) {
      pushParagraph()
      blocks.push({
        type: 'bullet',
        parts: inlineMessageParts(bulletMatch[1])
      })
      return
    }
    paragraph.push(rawLine)
  })

  pushParagraph()
  return blocks.length ? blocks : [{ type: 'paragraph', parts: inlineMessageParts(text) }]
}

function compactNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? String(number) : displayValue(value)
}

function isQualityReconcileTask(task = {}) {
  return isReconcileRoleTask(task, 'quality_user')
}

function reconcileTaskPayload(task = {}) {
  return record(task?.payload)
}

function reconcileStatementRecord(task = {}) {
  return record(reconcileTaskPayload(task).statement)
}

function reconcileWorkflowRecord(task = {}) {
  return record(reconcileTaskPayload(task).workflow)
}

function reconcileStatementId(task = {}) {
  const source = record(task)
  const payload = reconcileTaskPayload(source)
  const statement = reconcileStatementRecord(source)
  return firstText(
    statement.statementId,
    statement.statement_id,
    payload.businessId,
    payload.business_id,
    source.source_biz_id,
    source.sourceBizId,
    source.id
  )
}

function reconcileStatementNo(task = {}) {
  if (!task) return '-'
  const payload = reconcileTaskPayload(task)
  const statement = reconcileStatementRecord(task)
  return firstText(
    statement.statementNo,
    statement.statement_no,
    payload.businessNo,
    payload.business_no,
    payload.orderNo,
    payload.order_no,
    task.source_biz_id,
    task.id,
    '-'
  )
}

function reconcileWorkflowTaskId(task = {}) {
  const payload = reconcileTaskPayload(task)
  const workflow = reconcileWorkflowRecord(task)
  return firstText(workflow.taskId, workflow.task_id, payload.taskId, payload.task_id)
}

function reconcileStepName(task = {}) {
  const payload = reconcileTaskPayload(task)
  const workflow = reconcileWorkflowRecord(task)
  return firstText(workflow.stepName, workflow.step_name, payload.nodeName, payload.node_name, '品质确认')
}

function reconcileBusinessTitle(task = {}) {
  const source = record(task)
  const payload = reconcileTaskPayload(source)
  const statement = reconcileStatementRecord(source)
  return firstText(
    statement.businessTitle,
    statement.business_title,
    payload.businessTitle,
    payload.business_title,
    source.subtitle,
    source.title,
    '对账确认'
  )
}

function reconcileTaskStateKey(task = {}) {
  const source = record(task)
  return Object.keys(source).length ? (reconcileStatementId(source) || taskKey(source)) : ''
}

function reconcileTaskDetail(task = {}) {
  const key = reconcileTaskStateKey(task)
  return key ? (reconcileTaskDetails.value[key] || null) : null
}

function reconcileTaskLoading(task = {}) {
  const key = reconcileTaskStateKey(task)
  return Boolean(key && reconcileTaskLoadingState.value[key])
}

function reconcileTaskSubmittingAction(task = {}) {
  const key = reconcileTaskStateKey(task)
  return key ? (reconcileSubmittingState.value[key] || '') : ''
}

function reconcileTaskSubmitting(task = {}, action = '') {
  const submittingAction = reconcileTaskSubmittingAction(task)
  return action ? submittingAction === action : Boolean(submittingAction)
}

function setReconcileTaskSubmitting(task = {}, action = '') {
  const key = reconcileTaskStateKey(task)
  if (!key) return
  const next = { ...reconcileSubmittingState.value }
  if (action) next[key] = action
  else delete next[key]
  reconcileSubmittingState.value = next
}

function reconcileTaskError(task = {}) {
  const key = reconcileTaskStateKey(task)
  return key ? (reconcileTaskErrors.value[key] || '') : ''
}

function reconcileRowsFromDetail(detail = {}) {
  const statement = record(detail?.statement)
  return normalizeList(detail?.details || detail?.rows || statement.details || statement.rows)
}

function reconcileBizType(detail = {}, row = {}) {
  const statement = record(detail?.statement)
  return firstText(
    row.purchaseType,
    row.purchase_type,
    row.bizType,
    row.biz_type,
    statement.bizType,
    statement.biz_type,
    detail.bizType,
    detail.biz_type
  ).toLowerCase()
}

function reconcileRowIsOutsource(row = {}) {
  return ['part_outsource', 'process_outsource', 'outsource'].includes(reconcileBizType(activeReconcileDetail.value, row))
}

function reconcilePartNo(row = {}) {
  return firstText(row.partNo, row.part_no, '-')
}

function reconcilePartName(row = {}) {
  return firstText(row.partName, row.part_name, '-')
}

function reconcileMaterialName(row = {}) {
  return firstText(row.materialName, row.material_name, row.partName, row.part_name, '-')
}

function reconcileDetailRows(task = {}) {
  return reconcileRowsFromDetail(reconcileTaskDetail(task))
}

function reconcileStatementRevision(detail = {}) {
  const statement = record(detail?.statement)
  const revision = Number(statement.statementRevision ?? statement.statement_revision ?? detail.statementRevision ?? detail.statement_revision)
  return Number.isInteger(revision) && revision > 0 ? revision : 0
}

function reconcileDetailId(row = {}) {
  return firstText(row.id, row.detailId, row.detail_id)
}

function reconcileReviews(detail = {}) {
  return normalizeList(detail?.detailReviews || detail?.detail_reviews)
}

function reconcileReviewForRow(detail = {}, row = {}) {
  const detailId = reconcileDetailId(row)
  const revision = reconcileStatementRevision(detail)
  return reconcileReviews(detail).find((review) => (
    firstText(review.reviewRole, review.review_role) === 'quality'
    && Number(review.statementRevision ?? review.statement_revision) === revision
    && firstText(review.detailId, review.detail_id) === detailId
  )) || null
}

function reconcileRowReviewed(row = {}) {
  const review = reconcileReviewForRow(activeReconcileDetail.value, row)
  return Boolean(review && (review.confirmed === true || review.confirmed === 1 || review.confirmed === '1'))
}

function reconcileTaskReviewed(task = {}) {
  const detail = reconcileTaskDetail(task)
  if (!detail) return false
  return reconcileRowsFromDetail(detail).every((row) => {
    const review = reconcileReviewForRow(detail, row)
    return review && (review.confirmed === true || review.confirmed === 1 || review.confirmed === '1')
  })
}

function reconcileQualityReferenceNo(row = {}) {
  return firstText(
    row.qualityReferenceNo,
    row.quality_reference_no,
    row.returnNo,
    row.return_no,
    row.inspectionNo,
    row.inspection_no,
    row.ledgerNo,
    row.ledger_no,
    '-'
  )
}

function reconcileQualityReferenceLabel(row = {}) {
  const issue = firstText(row.qualityIssueLabel, row.quality_issue_label, '异常处理')
  return `${issue} ${reconcileQualityReferenceNo(row)}`
}

function reconcileQualityGroups(task = {}) {
  const groups = new Map()
  reconcileDetailRows(task).forEach((row, index) => {
    const documentType = firstText(row.qualityIssueLabel, row.quality_issue_label, '异常处理')
    const documentNo = reconcileQualityReferenceNo(row) || `异常明细-${index + 1}`
    const key = `${documentType}:${documentNo}`
    if (!groups.has(key)) groups.set(key, { key, documentType, documentNo, rows: [] })
    groups.get(key).rows.push(row)
  })
  return [...groups.values()]
}

function reconcileMoldAssemblyLabel(row = {}) {
  return [
    firstText(row.moldNo, row.mold_no),
    firstText(row.assemblyNo, row.assembly_no)
  ].filter(Boolean).join(' / ') || '-'
}

function reconcileMaterialPartLabel(row = {}) {
  return firstText(
    row.materialName,
    row.material_name,
    row.partName,
    row.part_name,
    row.partNo,
    row.part_no,
    '-'
  )
}

function reconcileCardPartLabel(row = {}) {
  return firstText(
    row.partName,
    row.part_name,
    row.materialName,
    row.material_name,
    row.partNo,
    row.part_no,
    row.materialCode,
    row.material_code,
    '-'
  )
}

function reconcileGroupPartSummary(rows = []) {
  const parts = [...new Set(rows.map(reconcileCardPartLabel).filter((value) => value !== '-'))]
  if (!parts.length) return '零件 -'
  const visible = parts.slice(0, 3).join('、')
  return parts.length > 3 ? `${visible} 等 ${parts.length} 种` : visible
}

function reconcileGroupTimeSummary(rows = []) {
  const values = rows
    .map((row) => reconcileDate(row.occurTime ?? row.occur_time))
    .filter((value) => value !== '-')
    .sort()
  if (!values.length) return '时间 -'
  return values[0] === values[values.length - 1] ? values[0] : `${values[0]} 至 ${values[values.length - 1]}`
}

function reconcileGroupQuantitySummary(rows = []) {
  const totals = new Map()
  rows.forEach((row) => {
    const quantity = Number(row.quantity)
    if (!Number.isFinite(quantity)) return
    const unit = firstText(row.unit, '件')
    totals.set(unit, (totals.get(unit) || 0) + quantity)
  })
  const labels = [...totals.entries()].map(([unit, quantity]) => `${Number.isInteger(quantity) ? quantity : quantity.toFixed(2)}${unit}`)
  return labels.length ? `合计 ${labels.join('、')}` : '数量 -'
}

function reconcileGroupPendingCount(task = {}, group = {}) {
  const detail = reconcileTaskDetail(task)
  return normalizeList(group.rows).filter((row) => {
    const review = reconcileReviewForRow(detail, row)
    return !(review && (review.confirmed === true || review.confirmed === 1 || review.confirmed === '1'))
  }).length
}

function reconcileQuantityLabel(row = {}) {
  const quantity = row.quantity
  return quantity !== undefined && quantity !== null && quantity !== '' ? `${quantity}${firstText(row.unit, '件')}` : '-'
}

function reconcileDate(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const pad = (part) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function reconcileApproverNames(step = {}) {
  const names = normalizeList(step.approverNames || step.approver_names).filter(Boolean)
  return names.join('、') || firstText(step.operatorName, step.operator_name, '暂无更多信息')
}

function reconcileStepStatusLabel(status) {
  const labels = {
    pending: '待处理',
    waiting: '未开始',
    not_started: '未开始',
    approved: '已通过',
    completed: '已完成',
    rejected: '已退回'
  }
  return labels[firstText(status)] || firstText(status, '未开始')
}

function withSavedReconcileReview(detail = {}, saved = {}) {
  const savedId = firstText(saved.detailId, saved.detail_id)
  const savedRole = firstText(saved.reviewRole, saved.review_role, 'quality')
  const current = reconcileReviews(detail).filter((review) => !(
    firstText(review.detailId, review.detail_id) === savedId
    && firstText(review.reviewRole, review.review_role) === savedRole
  ))
  return { ...detail, detailReviews: [...current, saved] }
}

function qualityPayload(task) {
  const payload = record(task?.payload)
  const nested = record(payload.quality)
  return Object.keys(nested).length ? nested : payload
}

function qualityTaskDetails(task) {
  const payload = qualityPayload(task)
  return normalizeList(payload.details).length ? normalizeList(payload.details) : normalizeList(payload.detailList)
}

function qualityTaskTitle(task) {
  const payload = qualityPayload(task)
  const bizNo = firstText(payload.inspectionNo, payload.inspection_no, payload.qualityNo, payload.qcNo, payload.inboundNo, task?.source_biz_id, task?.sourceBizId)
  return bizNo ? `质检任务：${bizNo}` : displayValue(task?.title, '质检任务')
}

function taskType(task) {
  return firstText(task?.taskType, task?.task_type, task?.kind, task?.payload?.todoType)
}

function isQualityIssue(task) { return taskType(task) === 'quality_issue' }

function taskCardTitle(task) {
  if (!isQualityIssue(task)) return qualityTaskTitle(task)
  const payload = qualityPayload(task)
  return firstText(payload.exceptionNo, payload.exception_no, task.title, '质量异常')
}

function qualityIssueMeta(task) {
  const payload = qualityPayload(task)
  return [
    { label: '异常单号', value: displayValue(firstText(payload.exceptionNo, payload.exception_no, task.sourceBizId)) },
    { label: '对象 / 零件', value: displayValue(firstText(payload.objectName, payload.materialName, payload.partName, payload.partNo)) },
    { label: '异常类型', value: displayValue(firstText(payload.exceptionType, payload.exception_type, payload.type)) },
    { label: '异常数量', value: displayValue(firstText(payload.quantity, payload.qty)) },
    { label: '责任方', value: displayValue(firstText(payload.responsibleParty, payload.responsible_party, payload.supplierName)) },
    { label: '截止时间', value: displayValue(firstText(payload.deadline, payload.dueAt, payload.due_at)) },
    { label: '原因', value: displayValue(firstText(payload.reason, payload.description)) }
  ]
}

function taskMeta(task) { return isQualityIssue(task) ? qualityIssueMeta(task) : qualityTaskMeta(task) }

function qualityTaskMeta(task) {
  const payload = qualityPayload(task)
  return [
    { label: '入库单', value: displayValue(firstText(payload.inboundNo, payload.inbound_no, payload.inboundId)) },
    { label: '来源', value: qualityTaskSourceType(task) },
    { label: '供应商/加工方', value: displayValue(firstText(payload.partnerName, payload.supplierName, payload.processorName, payload.companyName, payload.partnerId)) },
    { label: '仓库', value: displayValue(normalizedWarehouseName(payload.warehouse, payload.warehouseName, payload.warehouse_name, payload.targetWarehouse, payload.target_warehouse)) },
  ]
}

function qualityTaskSourceType(task) {
  const payload = qualityPayload(task)
  const explicit = firstText(payload.sourceTypeLabel, payload.source_type_label)
  if (explicit) return explicit
  const sourceType = firstText(payload.sourceType, payload.source_type, task?.source_biz_type)
  const labels = {
    supplier_inbound: '供应商送货入库',
    supplier: '供应商送货入库',
    purchase_inbound: '采购入库',
    processor_inbound: '加工方送货入库',
    processor: '加工方送货入库',
    outsource_inbound: '委外入库',
    material_inbound: '入库',
    return_replenishment_inbound: '退货补发入库',
    production_operation: '生产工序完工'
  }
  if (labels[sourceType]) return labels[sourceType]
  return /[\u4e00-\u9fff]/.test(sourceType) ? sourceType : '业务入库'
}

function qualityTaskTotalQty(task) {
  return qualityTaskDetails(task).reduce(
    (sum, row) => sum + numberValue(row.inboundQty ?? row.inbound_qty ?? row.quantity ?? row.qty, 0),
    0
  )
}

function qualityTaskSummary(task) {
  const payload = qualityPayload(task)
  const summary = firstText(task?.summary, task?.subtitle, task?.description, payload.summary, payload.subtitle)
  if (summary) return summary
  const partner = firstText(payload.partnerName, payload.supplierName, payload.processorName, payload.companyName)
  const inboundNo = firstText(payload.inboundNo, payload.inbound_no, payload.inboundId)
  const count = qualityTaskDetails(task).length
  const prefix = [partner, inboundNo].filter(Boolean).join(' · ')
  return `${prefix ? `${prefix} · ` : ''}${count} 条待质检`
}

function qualityTaskMetrics(task) {
  const payload = qualityPayload(task)
  const inspectionTypeLabels = { exempt: '免检', sampling: '抽检', full: '全检' }
  const resultLabels = { qualified: '合格', partial: '部分合格', unqualified: '不合格' }
  const inspectionType = firstText(payload.inspectionType, payload.inspection_type, payload.checkType, payload.check_type)
  const result = firstText(payload.result, payload.inspectionResult, payload.inspection_result)
  return [
    { label: '质检类型', value: displayValue(inspectionTypeLabels[inspectionType] || inspectionType) },
    { label: '质检结论', value: displayValue(resultLabels[result] || result) },
    { label: '明细/数量', value: qualityTaskDetailSummary(task) }
  ]
}

function normalizedWarehouseName(...values) {
  const raw = firstText(...values)
  if (!raw) return ''
  const compact = raw.replace(/\s+/g, '')
  const lower = compact.toLowerCase()
  if (compact.includes('半成品') || lower.includes('semi')) return '半成品库'
  if (compact.includes('成品') || lower.includes('finished')) return '成品库'
  if (compact.includes('物料') || compact.includes('材料') || compact.includes('原料') || lower.includes('material') || lower.includes('raw')) return '物料库'
  return raw
}

function qualityTaskDetailSummary(task) {
  const rows = qualityTaskDetails(task)
  const total = qualityTaskTotalQty(task)
  return total > 0 ? `${rows.length} 条 / ${compactNumber(total)}` : `${rows.length} 条`
}

function qualityDetailSummary(task) {
  const payload = qualityPayload(task)
  return [
    { label: '入库单', value: displayValue(firstText(payload.inboundNo, payload.inbound_no, payload.inboundId)) },
    { label: '来源', value: qualityTaskSourceType(task) },
    { label: '供应商/加工方', value: displayValue(firstText(payload.partnerName, payload.supplierName, payload.processorName, payload.companyName, payload.partnerId)) },
    { label: '仓库', value: displayValue(normalizedWarehouseName(payload.warehouse, payload.warehouseName, payload.warehouse_name, payload.targetWarehouse, payload.target_warehouse)) },
    { label: '明细/数量', value: qualityTaskDetailSummary(task) }
  ]
}

function detailName(row) {
  return displayValue(firstText(row.materialName, row.material_name, row.partName, row.part_name, row.name))
}

function detailSpec(row) {
  return displayValue(firstText(row.specification, row.spec, row.materialSpec, row.material_spec))
}

function detailCode(row) {
  return displayValue(firstText(row.boardPartCode, row.board_part_code, row.partNo, row.part_no, row.materialNo, row.material_no, row.materialCode, row.material_code, row.code))
}

function openQualityDetail(task) {
  if (!task || isQualityIssue(task)) return
  activeQualityDetailTask.value = task
  qualityDetailHandling.value = false
  qualityDetailPopup.value?.open?.()
}

function closeQualityDetail() {
  if (qualityHandlingSubmitting.value) return
  qualityDetailPopup.value?.close?.()
  activeQualityDetailTask.value = null
  qualityDetailHandling.value = false
}

function openQualityTaskFromDetail() {
  const task = activeQualityDetailTask.value
  if (!task) return
  beginQualityHandling(task)
}

function openQualityHandling(task) {
  if (!task || isQualityIssue(task)) return
  activeQualityDetailTask.value = task
  qualityDetailPopup.value?.open?.()
  beginQualityHandling(task)
}

function beginQualityHandling(task) {
  const payload = qualityPayload(task)
  qualityHandlingForm.value = {
    inspectionType: firstText(payload.inspectionType, payload.inspection_type, 'sampling'),
    result: firstText(payload.result, payload.inspectionResult, payload.inspection_result, 'qualified'),
    remark: firstText(payload.remark),
    details: qualityTaskDetails(task).map((row) => {
      const inboundQty = numberValue(row.inboundQty ?? row.inbound_qty ?? row.quantity ?? row.qty, 0)
      return {
        ...row,
        inboundQty,
        sampleQty: numberValue(row.sampleQty ?? row.sample_qty, inboundQty),
        qualifiedQty: numberValue(row.qualifiedQty ?? row.qualified_qty, inboundQty),
        unqualifiedQty: numberValue(row.unqualifiedQty ?? row.unqualified_qty, 0),
        reason: firstText(row.reason),
        remark: firstText(row.remark)
      }
    })
  }
  qualityDetailHandling.value = true
  setQualityInspectionType(qualityHandlingForm.value.inspectionType)
}

function setQualityInspectionType(value) {
  if (qualityHandlingSubmitting.value) return
  qualityHandlingForm.value.inspectionType = value === 'exempt' || value === 'full' ? value : 'sampling'
  if (value === 'exempt') qualityHandlingForm.value.result = 'qualified'
  if (value === 'full') qualityHandlingForm.value.details.forEach((row) => { row.sampleQty = row.inboundQty })
  setQualityInspectionResult(qualityHandlingForm.value.result)
}

function setQualityInspectionResult(value) {
  if (qualityHandlingSubmitting.value) return
  qualityHandlingForm.value.result = value === 'partial' || value === 'unqualified' ? value : 'qualified'
  qualityHandlingForm.value.details.forEach((row) => {
    if (qualityHandlingForm.value.result === 'qualified') {
      row.qualifiedQty = row.inboundQty
      row.unqualifiedQty = 0
    } else if (qualityHandlingForm.value.result === 'unqualified') {
      row.qualifiedQty = 0
      row.unqualifiedQty = row.inboundQty
    }
  })
}

function qualityHandlingPayload() {
  const form = qualityHandlingForm.value
  const result = form.inspectionType === 'exempt' ? 'qualified' : form.result
  return {
    taskId: taskIdValue(activeQualityDetailTask.value),
    inspectionType: form.inspectionType,
    result,
    handlingAction: result === 'qualified' ? 'inbound' : result === 'partial' ? 'partial' : 'reject_return',
    remark: form.remark,
    details: form.inspectionType === 'exempt' ? [] : form.details.map((row) => {
      const inboundQty = numberValue(row.inboundQty, 0)
      const qualifiedQty = numberValue(row.qualifiedQty, 0)
      const unqualifiedQty = numberValue(row.unqualifiedQty, 0)
      const detailResult = unqualifiedQty <= 0 ? 'qualified' : qualifiedQty <= 0 ? 'unqualified' : 'partial'
      return {
        inboundDetailId: firstText(row.inboundDetailId, row.inbound_detail_id, row.id),
        materialName: detailName(row), materialNo: detailCode(row), inboundQty,
        sampleQty: form.inspectionType === 'full' ? inboundQty : numberValue(row.sampleQty, 0),
        qualifiedQty, unqualifiedQty, result: detailResult, reason: firstText(row.reason), remark: firstText(row.remark),
        handlingAction: detailResult === 'qualified' ? 'inbound' : detailResult === 'partial' ? 'partial' : 'reject_return'
      }
    })
  }
}

function validateQualityHandling(payload) {
  if (payload.inspectionType === 'exempt') return payload.remark ? '' : '请输入免检说明'
  if (!payload.details.length) return '当前质检任务没有可提交的明细'
  for (const row of payload.details) {
    const name = row.materialName || row.materialNo || '物料'
    if (!row.inboundDetailId) return `${name}缺少入库明细 ID`
    if (row.inboundQty <= 0) return `${name}入库数量必须大于 0`
    if (payload.inspectionType === 'sampling' && row.sampleQty <= 0) return `${name}抽检数量必须大于 0`
    if (row.sampleQty > row.inboundQty) return `${name}抽检数量不能大于入库数量`
    if (row.qualifiedQty + row.unqualifiedQty !== row.inboundQty) return `${name}合格与不合格数量之和需等于入库数量`
    if (payload.result === 'qualified' && (row.qualifiedQty !== row.inboundQty || row.unqualifiedQty !== 0)) return `${name}合格结论下必须全部合格`
    if (payload.result === 'unqualified' && (row.qualifiedQty !== 0 || row.unqualifiedQty !== row.inboundQty)) return `${name}不合格结论下必须全部不合格`
    if (row.unqualifiedQty > 0 && !row.reason && !payload.remark) return `${name}存在不合格数量，请填写原因`
  }
  return ''
}

async function submitQualityHandling() {
  const payload = qualityHandlingPayload()
  const errorMessage = validateQualityHandling(payload)
  if (errorMessage) { toast.showErrorToast(errorMessage); return }
  qualityHandlingSubmitting.value = true
  try {
    const response = await qualityAiConversationApi.submitQualityInspection(payload)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '提交质检失败')
    toast.showSuccessToast(response.data?.message || response.message || '质检结果已提交')
    qualityDetailPopup.value?.close?.()
    activeQualityDetailTask.value = null
    qualityDetailHandling.value = false
    await loadTodoPage()
    notificationBell.value?.refresh?.()
  } catch (error) {
    toast.showErrorToast(error?.message || '提交质检失败')
  } finally {
    qualityHandlingSubmitting.value = false
  }
}

function detailInboundQty(row) {
  return compactNumber(firstText(row.inboundQty, row.inbound_qty, row.quantity, row.qty))
}

function detailUnit(row) {
  return displayValue(firstText(row.unit, row.unitName, row.unit_name))
}

function taskStageText(task) {
  const status = firstText(task?.status)
  if (status === 'in_progress') return '进行中'
  if (status === 'waiting_external') return '外部等待'
  if (status === 'done' || status === 'completed') return '已完成'
  return '待处理'
}

function qualityStatusText(task) {
  const status = firstText(qualityPayload(task).status, qualityPayload(task).inspectionStatus)
  const labels = { pending: '待检', inspecting: '质检中', completed: '已完成', partial: '部分合格', reject_return: '拒收退货' }
  return labels[status] || displayValue(status, '待检')
}

function taskIdValue(task) {
  const payload = qualityPayload(task)
  return firstText(payload.taskId, payload.task_id, payload.id, task?.source_biz_id, task?.id)
}

function canClaimQualityTask(task) {
  if (isQualityIssue(task)) return false
  const status = firstText(task?.status)
  const inspectionStatus = firstText(qualityPayload(task).status, qualityPayload(task).inspectionStatus)
  return status !== 'done' && status !== 'completed' && status !== 'in_progress' && inspectionStatus !== 'inspecting'
}

function openQualityTask(task) {
  const payload = qualityPayload(task)
  if (isQualityIssue(task)) {
    const exceptionId = firstText(payload.exceptionId, payload.exception_id, task.sourceBizId, task.id)
    uni.navigateTo({ url: `/pages/quality/exceptionCenter/index?exceptionId=${encodeURIComponent(exceptionId)}&keyword=${encodeURIComponent(firstText(payload.exceptionNo, payload.exception_no))}&autoOpen=1` })
    return
  }
  const taskId = taskIdValue(task)
  const inspectionNo = firstText(payload.inspectionNo, payload.inspection_no)
  uni.navigateTo({ url: `/pages/quality/inspectionTask/index?taskId=${encodeURIComponent(taskId)}&inspectionNo=${encodeURIComponent(inspectionNo)}&autoOpen=1` })
}

async function claimQualityTask(task) {
  const taskId = taskIdValue(task)
  if (!taskId) {
    toast.showErrorToast('质检任务缺少 ERP 任务 ID，不能领取')
    return
  }
  workflowSubmitting.value = true
  try {
    const response = await qualityAiConversationApi.claimQualityInspection({ taskId })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '领取质检失败')
    toast.showSuccessToast(response.data?.message || response.message || '质检任务已领取')
    await loadTodoPage()
  } catch (error) {
    toast.showErrorToast(error?.message || '领取质检失败')
  } finally {
    workflowSubmitting.value = false
  }
}

function taskKey(task) {
  return firstText(task?.id, task?.task_id, task?.source_biz_id, task?.title, Math.random())
}

function qualityDispatchKey(item = {}) {
  return firstText(
    item.exceptionId,
    item.exception_id,
    item.repairOrderId,
    item.repair_order_id,
    item.repairNo,
    item.repair_no,
    item.requestNo,
    item.request_no,
    [
      firstText(item.moldNo, item.mold_no),
      firstText(item.partNo, item.part_no, item.partName, item.part_name),
      firstText(item.reporterDeptName, item.reporter_dept_name, item.reporterDept),
      firstText(item.reporterUserName, item.reporter_user_name, item.reporterName)
    ].filter(Boolean).join('|')
  )
}

function qualityDispatchTitle(item = {}) {
  return displayValue(firstText(item.repairNo, item.repair_no, item.requestNo, item.request_no, item.exceptionNo, item.exception_no), '品质分发单')
}

function qualityDispatchMoldPart(item = {}) {
  return displayValue([firstText(item.moldNo, item.mold_no), firstText(item.partNo, item.part_no, item.partName, item.part_name)].filter(Boolean).join(' / '))
}

function qualityDispatchReporter(item = {}) {
  return displayValue([firstText(item.reporterDeptName, item.reporter_dept_name, item.reporterDept), firstText(item.reporterUserName, item.reporter_user_name, item.reporterName)].filter(Boolean).join(' / '))
}

function qualityDispatchItemExpanded(item) {
  return Boolean(expandedQualityDispatchItems.value[qualityDispatchKey(item)])
}

function toggleQualityDispatchItem(item) {
  const key = qualityDispatchKey(item)
  expandedQualityDispatchItems.value = {
    ...expandedQualityDispatchItems.value,
    [key]: !expandedQualityDispatchItems.value[key]
  }
}

function qualityDispatchStage(item = {}) {
  return firstText(item.stage, item.currentNode, item.current_node, item.status)
}

function qualityDispatchPickerIndex(options = [], value = '') {
  const index = options.findIndex((item) => item.value === value)
  return index >= 0 ? index : 0
}

function changeQualityDispatchFilter(field, event = {}) {
  const options = {
    month: qualityDispatchMonthOptions.value,
    processStatus: QUALITY_DISPATCH_STATUS_OPTIONS,
    department: qualityDispatchDepartmentOptions.value,
    stage: QUALITY_DISPATCH_STAGE_OPTIONS
  }[field] || []
  const targets = {
    month: qualityDispatchFilterMonth,
    processStatus: qualityDispatchFilterStatus,
    department: qualityDispatchFilterDepartment,
    stage: qualityDispatchFilterStage
  }
  const index = Number(event.detail?.value)
  if (targets[field]) targets[field].value = options[index]?.value || ''
}

function resetQualityDispatchFilters() {
  qualityDispatchFilterMonth.value = ''
  qualityDispatchFilterStatus.value = ''
  qualityDispatchFilterMoldNo.value = ''
  qualityDispatchFilterDepartment.value = ''
  qualityDispatchFilterStage.value = ''
}

function qualityDispatchCurrentUserId() {
  const user = record(uni.getStorageSync(STORAGE_KEY_USER_INFO))
  return firstText(user.userId, user.user_id, user.id)
}

function qualityDispatchCanActForViewer(item) {
  return qualityDispatchCanAct(item, { viewerRoleKey: 'quality_user', viewerUserId: qualityDispatchCurrentUserId() })
}

function qualityDispatchActionText(item) {
  return qualityDispatchActionLabel(item, { viewerRoleKey: 'quality_user', viewerUserId: qualityDispatchCurrentUserId() })
}

function qualityDispatchFollowLabel(item) {
  return qualityDispatchProcessStatus(item) === 'archived' ? '已归档' : '跟进中'
}

function qualityDispatchEnsuring(item) {
  const key = qualityDispatchKey(item)
  return Boolean(key && ensuringQualityDispatchKey.value === key)
}

function qualityDispatchVisibleRows(rows = []) {
  const byException = new Map()
  normalizeList(rows).forEach((item, index) => {
    const key = firstText(
      item.exceptionId,
      item.exception_id,
      item.repairOrderId,
      item.repair_order_id,
      item.repairNo,
      item.repair_no,
      `quality:${index}`
    )
    const existing = byException.get(key)
    if (!existing) {
      byException.set(key, item)
      return
    }
    const existingTime = new Date(firstText(existing.updatedAt, existing.updated_at, existing.createdAt, existing.created_at)).getTime()
    const nextTime = new Date(firstText(item.updatedAt, item.updated_at, item.createdAt, item.created_at)).getTime()
    if ((Number.isNaN(nextTime) ? 0 : nextTime) >= (Number.isNaN(existingTime) ? 0 : existingTime)) {
      byException.set(key, item)
    }
  })
  return Array.from(byException.values()).sort((left, right) => {
    const leftTime = new Date(firstText(left.updatedAt, left.updated_at, left.createdAt, left.created_at)).getTime()
    const rightTime = new Date(firstText(right.updatedAt, right.updated_at, right.createdAt, right.created_at)).getTime()
    return (Number.isNaN(rightTime) ? 0 : rightTime) - (Number.isNaN(leftTime) ? 0 : leftTime)
  })
}

function qualityDispatchStageLabel(item = {}) {
  const stage = qualityDispatchStage(item)
  const map = {
    pending_quality_dispatch: '待品质分发',
    pending_solution: '待填解决方法',
    pending_parallel_processing: '内部与供应商同步处理中',
    pending_procurement_review: '待采购发起',
    pending_supplier_collaboration: '待采购发起',
    pending_supplier_reply: '待供应商回复',
    pending_buyer_confirmation: '待采购确认',
    pending_supplier_ack: '待供应商确认',
    pending_procurement_archive: '待采购归档',
    pending_reporter_confirm: '待上报方确认',
    pending_quality_archive: '待品质归档',
    archive: '已处理归档',
    closed: '已关闭',
    archived: '已归档'
  }
  return map[stage] || displayValue(stage, '品质处理')
}

function qualityDispatchMappedLabel(value, map, fallback = '') {
  const text = firstText(value)
  if (!text) return ''
  if (/[\u3400-\u9fff]/.test(text)) return text
  return map[text] || fallback
}

function qualityDispatchContent(item = {}) {
  const raw = firstText(
    item.abnormalDesc,
    item.abnormal_desc,
    item.abnormalReason,
    item.abnormal_reason,
    item.description,
    item.remark
  ).replace(/\bBRD_MAR_2026_RECONCILE_AGENT_TEST\b\s*[;；:：-]?\s*/gi, '').trim()
  return displayValue(raw, '品质分发待处理')
}

function qualityDispatchNested(item, ...keys) {
  for (const key of keys) {
    const value = item?.[key]
    if (value && typeof value === 'object' && !Array.isArray(value)) return value
  }
  return {}
}

function qualityDispatchAssignees(item) {
  const value = item?.dispatchAssignees ?? item?.dispatch_assignees
  return Array.isArray(value) ? value : []
}

function qualityDispatchExecutionModeLabel(item) {
  const plan = qualityDispatchNested(item, 'dispatchPlan', 'dispatch_plan')
  const explicit = firstText(item.executionModeLabel, item.execution_mode_label)
  const mode = firstText(explicit, plan.executionMode, plan.execution_mode, item.executionMode, item.execution_mode)
  return {
    internal_only: '仅内部整改',
    supplier_only: '仅供应商协商',
    internal_then_supplier: '内部整改后供应商协商',
    supplier_then_internal: '供应商协商后内部整改',
    parallel: '内部整改与供应商协商同步进行'
  }[mode] || mode
}

function qualityDispatchSolutionProgress(item) {
  const total = Number(item.solutionTotalCount ?? item.solution_total_count)
  if (!Number.isFinite(total) || total <= 0) return firstText(item.solutionContent, item.solution_content) ? '已有解决方法' : ''
  const submitted = Math.max(0, Number(item.solutionSubmittedCount ?? item.solution_submitted_count) || 0)
  const pendingValue = item.solutionPendingNames ?? item.solution_pending_names
  const pendingNames = Array.isArray(pendingValue)
    ? pendingValue.map((value) => firstText(value)).filter(Boolean)
    : firstText(pendingValue).split(/[、,，/]/).map((value) => value.trim()).filter(Boolean)
  const allSubmitted = item.solutionAllSubmitted === true
    || ['true', '1', 'yes'].includes(firstText(item.solutionAllSubmitted, item.solution_all_submitted).toLowerCase())
  if (allSubmitted || submitted >= total) return `${submitted}/${total} 已全部提交`
  if (pendingNames.length) return `${submitted}/${total} 已提交，待 ${pendingNames.join('、')}`
  return `${submitted}/${total} 已提交`
}

function qualityDispatchMeta(item = {}) {
  const supplier = qualityDispatchNested(item, 'supplierCollaboration', 'supplier_collaboration')
  const assignees = qualityDispatchAssignees(item)
  const relatedDocNo = firstText(item.relatedDocNo, item.related_doc_no, item.relatedOrderNo, item.related_order_no, item.relatedNo, item.related_no)
  const purchaseOrderNo = firstText(
    supplier.orderNo,
    supplier.order_no,
    supplier.purchaseOrderNo,
    supplier.purchase_order_no,
    item.purchaseOrderNo,
    item.purchase_order_no,
    item.orderNo,
    item.order_no
  )
  const responsibility = firstText(
    assignees.map((assignee) => [
      firstText(assignee.deptLabel, assignee.dept_label, assignee.responsibleDeptName, assignee.responsible_dept_name),
      firstText(assignee.userName, assignee.user_name, assignee.responsibleUserName, assignee.responsible_user_name)
    ].filter(Boolean).join(' / ')).filter(Boolean).join('；'),
    [
      firstText(item.dispatchDeptLabel, item.dispatch_dept_label, item.dispatchDeptKey, item.dispatch_dept_key, item.responsibleDeptName, item.responsible_dept_name),
      firstText(item.responsibleUserName, item.responsible_user_name)
    ].filter(Boolean).join(' / ')
  )
  const rows = [
    { label: '项目号', value: firstText(item.projectNo, item.project_no, item.projectCode, item.project_code) },
    { label: '模号/零件', value: [firstText(item.moldNo, item.mold_no), firstText(item.partNo, item.part_no, item.partName, item.part_name)].filter(Boolean).join(' / ') },
    { label: '上报方', value: [firstText(item.reporterDeptName, item.reporter_dept_name, item.reporterDept), firstText(item.reporterUserName, item.reporter_user_name, item.reporterName)].filter(Boolean).join(' / ') },
    { label: '关联单号', value: relatedDocNo },
    { label: '供应商', value: firstText(supplier.supplierName, supplier.supplier_name, item.supplierName, item.supplier_name, item.processorName, item.processor_name) },
    { label: '处理路径', value: qualityDispatchExecutionModeLabel(item) },
    { label: '采购单', value: purchaseOrderNo && purchaseOrderNo !== relatedDocNo ? purchaseOrderNo : '' },
    { label: '异常类型', value: qualityDispatchMappedLabel(firstText(item.exceptionType, item.exception_type, item.abnormalType, item.abnormal_type, item.type), QUALITY_DISPATCH_EXCEPTION_TYPE_LABELS, '其他异常') },
    { label: '异常等级', value: qualityDispatchMappedLabel(firstText(item.exceptionLevel, item.exception_level, item.level), QUALITY_DISPATCH_EXCEPTION_LEVEL_LABELS, '未分级') },
    { label: '异常编号', value: firstText(item.exceptionId, item.exception_id, item.exceptionNo, item.exception_no) ? `#${firstText(item.exceptionId, item.exception_id, item.exceptionNo, item.exception_no)}` : '' },
    { label: '严重程度', value: qualityDispatchMappedLabel(firstText(item.severityLabel, item.severity_label, item.severity), QUALITY_DISPATCH_EXCEPTION_LEVEL_LABELS) },
    { label: '来源模块', value: qualityDispatchMappedLabel(firstText(item.sourceModule, item.source_module), QUALITY_DISPATCH_SOURCE_MODULE_LABELS, firstText(item.sourceType, item.source_type) ? '业务异常' : '') },
    { label: '责任处理', value: responsibility },
    { label: '方案进度', value: qualityDispatchSolutionProgress(item) },
    { label: '当前节点截止', value: firstText(item.dueTime, item.due_time, item.planDeadline, item.plan_deadline, item.deadline) },
    { label: '解决方法', value: qualityDispatchStage(item) === 'pending_quality_dispatch' ? '' : firstText(item.solutionContent, item.solution_content) }
  ]
  return rows.filter((entry) => firstText(entry.value)).map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}

function qualityDispatchDetailMeta(item) {
  return qualityDispatchMeta(item)
}

function qualityDispatchTimeline(item = {}) {
  const stage = qualityDispatchStage(item) || 'pending_quality_dispatch'
  const supplierFlow = ['supplier_collaboration', 'combined'].includes(firstText(item.workflowType, item.workflow_type))
  const steps = supplierFlow
    ? [
        { key: 'quality', label: '品质分发' },
        { key: 'procurement', label: '采购处理' },
        { key: 'supplier', label: '供应商处理' },
        { key: 'archive', label: '归档' }
      ]
    : [
        { key: 'pending_quality_dispatch', label: '待品质分发' },
        { key: 'pending_solution', label: '待填解决方法' },
        { key: 'pending_reporter_confirm', label: '待上报方确认' },
        { key: 'pending_quality_archive', label: '待品质归档' },
        { key: 'archive', label: '已处理归档' }
      ]
  const timelineStage = supplierFlow
    ? stage === 'pending_quality_dispatch' ? 'quality' : ['pending_supplier_reply', 'pending_supplier_ack'].includes(stage) ? 'supplier' : ['pending_reporter_confirm', 'pending_quality_archive', 'pending_procurement_archive', 'archive', 'closed', 'archived'].includes(stage) ? 'archive' : 'procurement'
    : stage === 'pending_parallel_processing' ? 'pending_solution' : stage === 'closed' || stage === 'archived' ? 'archive' : stage
  const stageIndex = steps.findIndex((step) => step.key === timelineStage)
  const activeIndex = stageIndex >= 0 ? stageIndex : 0
  const timeText = formatTime(firstText(item.updatedAt, item.updated_at, item.createdAt, item.created_at))
  const dueTime = firstText(item.dueTime, item.due_time, item.planDeadline, item.plan_deadline, item.deadline)
  return steps.map((step, index) => ({
    ...step,
    className: index < activeIndex ? 'done' : index === activeIndex ? 'active' : '',
    note: index === activeIndex && timeText ? `到达 ${timeText}${dueTime ? ` · 截止 ${formatTime(dueTime)}` : ''}` : ''
  }))
}

function qualityDispatchAttachments(item = {}) {
  const sources = [item.attachments, item.evidenceFiles, item.evidence_files]
  qualityDispatchAssignees(item).forEach((assignee) => sources.push(assignee.solutionAttachments, assignee.solution_attachments))
  const seen = new Set()
  return sources.flatMap((source) => qualityDispatchAttachmentList(source)).filter((attachment) => {
    if (seen.has(attachment.url)) return false
    seen.add(attachment.url)
    return true
  })
}

function qualityDispatchAttachmentKey(attachment = {}) {
  return `${firstText(attachment.url)}:${firstText(attachment.name)}`
}

function qualityDispatchWorkflowEvents(item = {}) {
  const rows = qualityDispatchEventList(item)
  const currentDueTime = firstText(item.dueTime, item.due_time, item.planDeadline, item.plan_deadline, item.deadline)
  const stageLabels = { quality: '品质分发', procurement: '采购处理', supplier: '供应商处理', archive: '归档' }
  return rows.map((event, index) => {
    const stageKey = qualityDispatchEventStage(event)
    const eventTime = qualityDispatchEventTime(event)
    const dueTime = qualityDispatchEventDueTime(event) || currentDueTime
    return {
      key: `${stageKey}-${eventTime}-${index}`,
      stageKey,
      stageLabel: stageLabels[stageKey] || stageKey || '流程',
      eventName: qualityDispatchEventName(event) || '节点更新',
      operatorName: qualityDispatchEventOperator(event),
      time: formatTime(eventTime),
      dueTime: dueTime ? formatTime(dueTime) : ''
    }
  }).filter((event) => event.time)
}

function qualityDispatchAttachmentUrl(attachment = {}) {
  return firstText(attachment.url, attachment.fileUrl, attachment.file_url, attachment.path, attachment.filePath, attachment.file_path)
}

function isQualityDispatchImageAttachment(attachment = {}) {
  return /\.(png|jpe?g|gif|bmp|webp)(\?|$)/i.test(qualityDispatchAttachmentUrl(attachment) + ' ' + firstText(attachment.name))
}

function previewQualityDispatchAttachment(attachment = {}) {
  const url = qualityDispatchAttachmentUrl(attachment)
  if (!url) {
    toast.showErrorToast('附件地址无效')
    return
  }
  if (isQualityDispatchImageAttachment(attachment) && typeof uni.previewImage === 'function') {
    uni.previewImage({ current: url, urls: [url] })
    return
  }
  downloadQualityDispatchAttachment(attachment)
}

function downloadQualityDispatchAttachment(attachment = {}) {
  const url = qualityDispatchAttachmentUrl(attachment)
  if (!url) {
    toast.showErrorToast('附件地址无效')
    return
  }
  uni.downloadFile({
    url,
    success: (res) => {
      if (res.statusCode >= 200 && res.statusCode < 300 && res.tempFilePath) {
        uni.openDocument({ filePath: res.tempFilePath, showMenu: true })
        return
      }
      toast.showErrorToast('下载附件失败')
    },
    fail: () => toast.showErrorToast('下载附件失败')
  })
}

async function openQualityDispatchForm({ repairId, repairNo, exceptionId, item = {} }) {
  await qualityDispatchPopup.value?.open?.({
    repairId,
    repairNo,
    exceptionId,
    abnormalReason: firstText(item.abnormalReason, item.abnormal_reason, item.abnormalDesc, item.abnormal_desc),
    reporterDeptName: firstText(item.reporterDeptName, item.reporter_dept_name, item.reporterDept),
    reporterUserName: firstText(item.reporterUserName, item.reporter_user_name, item.reporterName),
    attachments: item.attachments ?? item.evidenceFiles ?? item.evidence_files
  })
}

async function openQualityDispatchTodo(item) {
  closeSessionDrawer()
  const key = qualityDispatchKey(item)
  let repairId = firstText(item.repairOrderId, item.repair_order_id)
  let repairNo = firstText(item.repairNo, item.repair_no)
  const exceptionId = firstText(item.exceptionId, item.exception_id)
  if (!repairId && exceptionId) {
    if (ensuringQualityDispatchKey.value) return
    ensuringQualityDispatchKey.value = key
    try {
      const response = await exceptionApi.ensureQualityDispatch(exceptionId)
      const result = response?.data || response?.result || response || {}
      repairId = firstText(result.repairOrderId, result.repair_order_id)
      repairNo = firstText(result.repairOrderNo, result.repair_order_no, result.repairNo, result.repair_no, repairNo)
      if (repairId) await loadQualityDispatchTodos()
    } catch (error) {
      toast.showErrorToast(error?.message || '创建品质分发单失败')
      return
    } finally {
      ensuringQualityDispatchKey.value = ''
    }
  }
  if (!repairId) {
    toast.showErrorToast(exceptionId ? '品质分发单创建成功，但未返回有效单据编号' : '品质分发待办缺少整修单 ID，无法进入处理页面')
    return
  }
  const actionMode = qualityDispatchActionMode(item, { viewerRoleKey: 'quality_user', viewerUserId: qualityDispatchCurrentUserId() })
  if (actionMode === 'dispatch' || qualityDispatchStage(item) === 'pending_quality_dispatch') {
    await openQualityDispatchForm({ repairId, repairNo, exceptionId, item })
    return
  }
  if (actionMode === 'archive') {
    await qualityArchivePopup.value?.open?.({ repairId, repairNo, exceptionId, item })
    return
  }
  const target = resolveRepairMobilePath({
    flowType: REPAIR_ENTRY_TYPE.QUALITY,
    repairId,
    repairNo,
    exceptionId,
    autoOpen: 1,
    from: 'quality-workbench'
  })
  uni.navigateTo({ url: target.url })
}

function normalizeMessage(raw = {}) {
  const message = normalizeAiMessage(raw)
  return { ...message, createdAt: message.createdAt || new Date().toISOString() }
}

function messageHasDisplayContent(message) {
  return Boolean(message.content || message.widgets.length || message.uiActions.length || message.interaction)
}

function extractState(response = {}) { return resolveSessionState(response) }

function applySessionState(state = {}) {
  sessionState.value = state || {}
  const stateMessages = normalizeList(state.messages)
  messages.value = stateMessages.map(normalizeMessage).filter(messageHasDisplayContent)
  sessionId.value = resolveSessionId(state) || sessionId.value
  saveLocalSession({
    sessionId: sessionId.value,
    title: firstText(state.title, messages.value[0]?.content, '品质人员对话'),
    updatedAt: firstText(state.updatedAt, state.updated_at, new Date().toISOString())
  })
  scrollToBottom()
}

async function ensureSession() {
  if (sessionId.value) return sessionId.value
  const response = await qualityAiConversationApi.createChatSession('品质人员对话')
  if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '创建对话失败')
  sessionId.value = resolveSessionId(response)
  if (!sessionId.value) throw new Error('创建会话成功，但响应缺少 session_id')
  saveLocalSession({
    sessionId: sessionId.value,
    title: '品质人员对话',
    updatedAt: new Date().toISOString()
  })
  return sessionId.value
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || sending.value) return
  inputText.value = ''
  currentMode.value = 'chat'
  const optimisticMessage = normalizeMessage({ role: 'user', content, createdAt: new Date().toISOString() })
  messages.value = [...messages.value, optimisticMessage]
  const assistantCountBefore = messages.value.filter((message) => message.role === 'assistant').length
  scrollToBottom()
  sending.value = true
  try {
    await ensureSession()
    const response = await qualityAiConversationApi.sendMessage(sessionId.value, content)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '发送失败')
    const refreshed = await refreshCurrentSessionMessages(assistantCountBefore)
    if (!refreshed) {
      const fallback = normalizeMessage({
        role: 'assistant',
        content: firstText(response.data?.assistant_message, response.data?.assistantMessage, response.data?.message),
        createdAt: new Date().toISOString(),
        widgets: response.data?.widgets || response.data?.messageWidgets || response.data?.message_widgets || [],
        uiActions: response.data?.ui_actions || response.data?.uiActions || [],
        interaction: response.data?.interaction || response.data?.interaction_request || null
      })
      if (messageHasDisplayContent(fallback)) messages.value = [...messages.value, fallback]
    }
    saveLocalSession({
      sessionId: sessionId.value,
      title: localSessions.value.find((item) => item.sessionId === sessionId.value)?.title || content.slice(0, 30) || '品质人员对话',
      updatedAt: new Date().toISOString()
    })
    syncSidebarSummaries()
  } catch (error) {
    inputText.value = content
    toast.showErrorToast(error?.message || '发送失败')
  } finally {
    sending.value = false
    scrollToBottom()
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function refreshCurrentSessionMessages(minAssistantCount = 0) {
  if (!sessionId.value) return false
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (attempt > 0) await wait(700)
    const response = await qualityAiConversationApi.getSession(sessionId.value)
    if (response.code !== API_CODE_SUCCESS) continue
    const state = extractState(response)
    const stateMessages = normalizeList(state.messages)
    if (!stateMessages.length) continue
    applySessionState(state)
    const assistantCount = messages.value.filter((message) => message.role === 'assistant').length
    if (assistantCount > minAssistantCount) return true
  }
  return false
}

async function openTodo() {
  currentMode.value = 'todo'
  closeSessionDrawer()
  await loadTodoPage()
}

function openOrderCenter() {
  currentMode.value = 'orderCenter'
  closeSessionDrawer()
}

function startNewChat() {
  currentMode.value = 'chat'
  sessionId.value = ''
  sessionState.value = {}
  messages.value = []
  inputText.value = ''
  closeSessionDrawer()
}

async function openHistorySession(item) {
  if (!item?.sessionId || isQualityResidentSession(item) || isQualityReconcileHistorySession(item)) {
    if (item?.sessionId) sharedRemoveSession(item.sessionId)
    return
  }
  currentMode.value = 'chat'
  sessionId.value = item.sessionId
  closeSessionDrawer()
  loading.value = true
  try {
    const response = await qualityAiConversationApi.getSession(item.sessionId)
    if (response.code !== API_CODE_SUCCESS) {
      if (response.code === 404 || String(response.message || '').includes('SESSION_NOT_FOUND')) sharedRemoveSession(item.sessionId)
      throw new Error(response.message || '加载会话失败')
    }
    applySessionState(response.state || response.data?.state || response.data || {})
    await qualityAiConversationApi.markSessionRead(item.sessionId)
  } catch (error) {
    if (String(error?.message || '').includes('SESSION_NOT_FOUND')) sharedRemoveSession(item.sessionId)
    toast.showErrorToast(error?.message || '加载会话失败')
  } finally {
    loading.value = false
  }
}

async function handleUiAction(action) {
  const result = await executeAiAction({ roleKey: 'quality_user', sessionId: sessionId.value, action, sendPrompt: async (prompt) => { inputText.value = prompt; await sendMessage() } })
  if (!result.handled) (result.error ? toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE) : toast.showToast(AI_ACTION_FALLBACK_MESSAGE))
}

async function submitMessageInteraction(interaction, value) {
  const result = await executeAiAction({ roleKey: 'quality_user', sessionId: sessionId.value, interaction, action: interaction, selectedValue: value })
  if (!result.handled) (result.error ? toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE) : toast.showToast(AI_ACTION_FALLBACK_MESSAGE))
}

async function handleNotificationOpen(notification, complete) {
  const result = await openAiNotification(notification, { roleKey: 'quality_user' })
  if (!result.handled) (result.error ? toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE) : toast.showToast(AI_ACTION_FALLBACK_MESSAGE))
  await complete?.(result.handled)
}

async function refreshAfterInspection() {
  await Promise.all([loadTodoPage(), sessionId.value ? refreshCurrentSessionMessages() : Promise.resolve(), notificationBell.value?.refresh?.()])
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

async function deleteHistorySession(item) {
  const response = await qualityAiConversationApi.deleteSession(item.sessionId)
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '删除失败')
    return
  }
  sharedRemoveSession(item.sessionId)
}

async function archiveHistorySession(item) {
  const response = await qualityAiConversationApi.archiveSession(item.sessionId, !item.archived)
  if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '归档会话失败'); return }
  await syncSidebarSummaries()
}
function togglePinnedSession(item) { sharedTogglePinned(item.sessionId) }

async function loadRoleQueue() {
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const response = await qualityAiConversationApi.getRoleQueueSummary()
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '加载品质人员待办失败')
    roleQueueSummary.value = response.data || {}
  } catch (error) {
    roleQueueError.value = error?.message || '加载品质人员待办失败'
  } finally {
    roleQueueLoading.value = false
  }
}

async function loadQualityDispatchTodos() {
  qualityDispatchLoading.value = true
  qualityDispatchError.value = ''
  try {
    const response = await qualityAiConversationApi.listPendingQualityDispatch(100, true)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '品质分发待办读取失败')
    qualityDispatchRows.value = qualityDispatchVisibleRows(response.data)
  } catch (error) {
    qualityDispatchRows.value = []
    qualityDispatchError.value = error?.message || '品质分发待办读取失败'
  } finally {
    qualityDispatchLoading.value = false
  }
}

function reconcileResponseData(response) {
  const outer = record(response)
  return record(outer.data) && Object.keys(record(outer.data)).length ? record(outer.data) : outer
}

async function ensureReconcileTaskDetail(task) {
  const key = reconcileTaskStateKey(task)
  if (!key) throw new Error('当前对账待办缺少对账单信息')
  if (reconcileTaskDetails.value[key]) return reconcileTaskDetails.value[key]
  if (reconcileTaskLoadingState.value[key]) {
    while (reconcileTaskLoadingState.value[key]) {
      await new Promise((resolve) => setTimeout(resolve, 30))
    }
    if (reconcileTaskDetails.value[key]) return reconcileTaskDetails.value[key]
  }
  reconcileTaskLoadingState.value = { ...reconcileTaskLoadingState.value, [key]: true }
  reconcileTaskErrors.value = { ...reconcileTaskErrors.value, [key]: '' }
  try {
    const result = await qualityAiConversationApi.getReconcileStatement(reconcileStatementId(task))
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取品质对账明细失败')
    const detail = reconcileResponseData(result.data)
    if (!Object.keys(record(detail.statement)).length) throw new Error('对账明细未返回对账单信息')
    reconcileTaskDetails.value = { ...reconcileTaskDetails.value, [key]: detail }
    return detail
  } catch (error) {
    const message = error?.message || '读取品质对账明细失败'
    reconcileTaskErrors.value = { ...reconcileTaskErrors.value, [key]: message }
    throw error
  } finally {
    reconcileTaskLoadingState.value = { ...reconcileTaskLoadingState.value, [key]: false }
  }
}

async function openReconcilePreview(task) {
  try {
    await ensureReconcileTaskDetail(task)
    activeReconcileTask.value = task
    reconcilePreviewPopup.value?.open?.('bottom')
  } catch (error) {
    toast.showErrorToast(error?.message || '读取品质对账明细失败')
  }
}

async function toggleQualityReconcileGroup() {
  qualityReconcileOpen.value = !qualityReconcileOpen.value
  if (!qualityReconcileOpen.value) return
  await Promise.allSettled(qualityReconcileTasks.value.map((task) => ensureReconcileTaskDetail(task)))
}

function closeReconcilePreview() {
  reconcilePreviewPopup.value?.close?.()
  closeReconcileDocumentChain()
}

async function downloadActiveReconcileStatement() {
  const statementId = reconcileStatementId(activeReconcileTask.value)
  if (!statementId || reconcileDownloadBusy.value) return
  reconcileDownloadBusy.value = true
  try {
    const result = await qualityAiConversationApi.downloadReconcileStatement(statementId)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '下载对账单失败')
  } catch (error) {
    toast.showErrorToast(error?.message || '下载对账单失败')
  } finally {
    reconcileDownloadBusy.value = false
  }
}

function reconcileChainNodeTitle(node = {}) {
  return reconcileDocumentChainNodeTitle(node)
}

function reconcileChainNodeNo(node = {}) {
  return reconcileDocumentChainNodeNo(node)
}

function reconcileChainNodeStatus(node = {}) {
  return reconcileDocumentChainNodeStatus(node)
}

function reconcileChainNodeMeta(node = {}) {
  return reconcileDocumentChainNodeTime(node)
}

async function openReconcileDocumentChain(row = {}) {
  if (reconcileChainLoading.value) return
  const statementId = reconcileStatementId(activeReconcileTask.value)
  const detailId = reconcileDetailId(row)
  reconcileChainRow.value = row
  reconcileChainNodes.value = []
  reconcileChainError.value = ''
  reconcileChainPopup.value?.open?.('bottom')
  reconcileChainLoading.value = true
  try {
    if (!statementId || !detailId) throw new Error('当前明细缺少单据链标识')
    const result = await qualityAiConversationApi.getReconcileStatementDetailDocumentChain(statementId, detailId)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取对账单据链失败')
    const payload = reconcileResponseData(result.data)
    const chain = record(payload.chain)
    const authoritativeRow = {
      ...row,
      ...record(payload.detail)
    }
    reconcileChainRow.value = authoritativeRow
    reconcileChainNodes.value = buildReconcileDocumentChain(
      authoritativeRow,
      normalizeList(chain.nodes || payload.nodes),
      reconcileDocumentChainExceptions(activeReconcileDetail.value || {}, authoritativeRow)
    )
  } catch (error) {
    reconcileChainError.value = error?.message || '读取对账单据链失败'
  } finally {
    reconcileChainLoading.value = false
  }
}

function retryReconcileDocumentChain() {
  if (reconcileChainRow.value) openReconcileDocumentChain(reconcileChainRow.value)
}

function closeReconcileDocumentChain() {
  reconcileChainPopup.value?.close?.()
}

function openReconcileReview() {
  reconcileReviewRemarks.value = Object.fromEntries(activeReconcileDetailRows.value.map((row) => {
    const review = reconcileReviewForRow(activeReconcileDetail.value, row)
    return [reconcileDetailId(row), firstText(review?.remark)]
  }))
  reconcileReviewPopup.value?.open?.('bottom')
}

function closeReconcileReview() {
  reconcileReviewPopup.value?.close?.()
}

async function handleReconcilePrimaryAction(task) {
  try {
    await ensureReconcileTaskDetail(task)
    activeReconcileTask.value = task
    if (reconcileTaskReviewed(task)) {
      await approveActiveReconcile()
      return
    }
    openReconcileReview()
  } catch (error) {
    toast.showErrorToast(error?.message || '读取品质对账明细失败')
  }
}

function reconcileRowSaving(row = {}) {
  return Boolean(reconcileRowSavingState.value[reconcileDetailId(row)])
}

async function saveReconcileRow(row, confirmed) {
  const detailId = reconcileDetailId(row)
  const statementId = reconcileStatementId(activeReconcileTask.value)
  const revision = reconcileStatementRevision(activeReconcileDetail.value)
  const remark = firstText(reconcileReviewRemarks.value[detailId])
  if (!confirmed && !remark) {
    toast.showErrorToast('驳回必须填写品质异议原因')
    return false
  }
  if (!detailId || !statementId || revision <= 0) {
    toast.showErrorToast('当前品质对账明细缺少复核标识或版本')
    return false
  }
  reconcileRowSavingState.value = { ...reconcileRowSavingState.value, [detailId]: true }
  try {
    const result = await qualityAiConversationApi.saveReconcileStatementDetailReview(statementId, detailId, {
      businessRevision: revision,
      remark,
      confirmed
    })
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '保存品质对账明细复核失败')
    const saved = reconcileResponseData(result.data)
    const key = reconcileTaskStateKey(activeReconcileTask.value)
    reconcileTaskDetails.value = {
      ...reconcileTaskDetails.value,
      [key]: withSavedReconcileReview(activeReconcileDetail.value, saved)
    }
    if (!confirmed) {
      const rejected = await submitActiveReconcileAction('reject', remark)
      if (rejected) closeReconcileReview()
      return rejected
    }
    return true
  } catch (error) {
    toast.showErrorToast(error?.message || '保存品质对账明细复核失败')
    return false
  } finally {
    reconcileRowSavingState.value = { ...reconcileRowSavingState.value, [detailId]: false }
  }
}

async function confirmAllReconcileRows() {
  const task = activeReconcileTask.value
  if (reconcileTaskSubmitting(task)) return
  if (!activeReconcileMissingRows.value.length) return
  setReconcileTaskSubmitting(task, 'review-all')
  try {
    for (const row of [...activeReconcileMissingRows.value]) {
      const saved = await saveReconcileRow(row, true)
      if (!saved) break
    }
  } finally {
    setReconcileTaskSubmitting(task)
  }
}

async function submitActiveReconcileAction(action, comment) {
  const task = activeReconcileTask.value
  const taskId = reconcileWorkflowTaskId(task)
  const revision = reconcileStatementRevision(activeReconcileDetail.value)
  if (!taskId || revision <= 0) {
    toast.showErrorToast('当前品质对账待办缺少审批任务或版本信息')
    return false
  }
  if (reconcileTaskSubmitting(task)) return false
  setReconcileTaskSubmitting(task, action)
  try {
    const authority = await assertAgentReconcileAction({ statementId: reconcileStatementId(task), taskId, roleKey: 'quality_user', action })
    const result = await qualityAiConversationApi.submitReconcileWorkflowTask(taskId, action, {
      businessRevision: authority.businessRevision,
      comment
    })
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '品质对账审批提交失败')
    const key = reconcileTaskStateKey(task)
    const nextDetails = { ...reconcileTaskDetails.value }
    delete nextDetails[key]
    reconcileTaskDetails.value = nextDetails
    await loadTodoPage()
    return true
  } catch (error) {
    toast.showErrorToast(reconcileWorkflowErrorMessage(error, '品质对账审批提交失败'))
    return false
  } finally {
    setReconcileTaskSubmitting(task)
  }
}

async function approveActiveReconcile() {
  if (activeReconcileMissingRows.value.length) {
    toast.showErrorToast('请先完成品质退货及协商异常逐条复核')
    return
  }
  const submitted = await submitActiveReconcileAction('approve', '同意')
  if (!submitted) return
  closeReconcileReview()
  toast.showSuccessToast('品质对账已确认，待办已刷新')
}

async function openReconcileReject(task) {
  try {
    const detail = await ensureReconcileTaskDetail(task)
    if (reconcileStatementRevision(detail) <= 0) throw new Error('当前对账单缺少版本信息')
    activeReconcileTask.value = task
    reconcileRejectReason.value = ''
    reconcileRejectPopup.value?.open?.('center')
  } catch (error) {
    toast.showErrorToast(error?.message || '读取品质对账明细失败')
  }
}

function closeReconcileReject() {
  reconcileRejectPopup.value?.close?.()
}

async function rejectActiveReconcile() {
  const reason = reconcileRejectReason.value.trim()
  if (!reason) {
    toast.showErrorToast('请输入整单退回原因')
    return
  }
  const submitted = await submitActiveReconcileAction('reject', reason)
  if (!submitted) return
  closeReconcileReject()
  toast.showSuccessToast('对账单已整单退回，待办已刷新')
}

async function loadTodoPage() {
  await Promise.all([loadQualityDispatchTodos(), loadRoleQueue()])
  if (qualityReconcileOpen.value) {
    await Promise.allSettled(qualityReconcileTasks.value.map((task) => ensureReconcileTaskDetail(task)))
  }
}

async function sendPrompt(prompt) {
  inputText.value = prompt
  await sendMessage()
}

function applyOrderTraceQuery() {
  toast.showToast('当前角色暂未接入流程追踪')
}

function openSessionDrawer() {
  sessionDrawer.value?.open?.()
}

function closeSessionDrawer() {
  sessionDrawer.value?.close?.()
}

function loadLocalSessions() {
  readHistoryCache()
  syncSidebarSummaries()
}

async function syncSidebarSummaries() {
  await syncSharedHistory()
}

function saveLocalSession(item) {
  if (!item.sessionId || isQualityResidentSession(item) || isQualityReconcileHistorySession(item)) return
  sharedUpsertSession(item)
}

function messageKey(message, index) {
  return firstText(message.id, message.messageId, `${message.role}-${index}`)
}

function widgetTitle(widget) {
  return displayValue(firstText(widget.title, widget.name, widget.label), '查询结果')
}

function widgetSubtitle(widget) {
  return firstText(widget.subtitle, widget.description, widget.summary)
}

function widgetBadge(widget) {
  return firstText(widget.badge, widget.status, widget.mode)
}

function widgetMessage(widget) {
  return firstText(widget.message, widget.content, widget.note)
}

function widgetStats(widget) {
  return normalizeList(widget.stats || widget.metrics)
}

function widgetSections(widget) {
  const sections = normalizeList(widget.sections)
  if (sections.length) return sections
  const rows = normalizeList(widget.rows || widget.items || widget.data)
  return rows.length ? [{ title: firstText(widget.tableTitle, '明细'), rows, columns: widget.columns }] : []
}

function widgetSectionTitle(section) {
  return displayValue(firstText(section.title, section.label, section.name), '明细')
}

function widgetRows(section) {
  return normalizeList(section.rows || section.items || section.data)
}

function widgetColumns(section) {
  const explicit = normalizeList(section.columns).map((column) => ({
    key: firstText(column.key, column.dataIndex, column.field, column.name),
    label: firstText(column.label, column.title, column.name)
  })).filter((column) => column.key)
  if (explicit.length) return explicit
  const sample = widgetRows(section)[0] || {}
  return Object.keys(sample).slice(0, 4).map((key) => ({ key, label: key }))
}

function widgetTableStyle(section) {
  const count = Math.max(widgetColumns(section).length, 1)
  return `min-width:${Math.max(count * 150, 520)}rpx;`
}

function widgetRowStyle(section) {
  return `grid-template-columns: repeat(${Math.max(widgetColumns(section).length, 1)}, minmax(130rpx, 1fr));`
}

function isChipSection(section) {
  return firstText(section.type, section.variant) === 'chips'
}

function widgetRowLabel(row) {
  return displayValue(firstText(row.label, row.name, row.title, row.value))
}

function sendWidgetChipQuery(row) {
  const label = widgetRowLabel(row)
  if (!label || label === '-') return
  inputText.value = label
  sendMessage()
}

function cellText(value) {
  if (value === undefined || value === null || value === '') return '-'
  if (typeof value === 'object') return firstText(value.label, value.name, value.title, JSON.stringify(value))
  return String(value)
}

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${month}/${day} ${hour}:${minute}`
}

function formatRelativeTime(value) {
  if (!value) return ''
  const diff = Date.now() - new Date(value).getTime()
  if (!Number.isFinite(diff)) return ''
  const minute = Math.max(Math.floor(diff / 60000), 0)
  if (minute < 1) return '刚刚'
  if (minute < 60) return `${minute} 分钟`
  const hour = Math.floor(minute / 60)
  if (hour < 24) return `${hour} 小时`
  return `${Math.floor(hour / 24)} 天`
}

function isToday(value) {
  const date = new Date(value)
  const today = new Date()
  return date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth() && date.getDate() === today.getDate()
}

function scrollToBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => {
      scrollIntoView.value = 'message-bottom'
    })
  })
}

async function initPage() {
  const ok = await authGuard(['ai:procurementConversation:qualityUser'], ['quality_user'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  uni.$on('quality-inspection-updated', refreshAfterInspection)
  await openTodo()
  startPolling()
}

onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'todo') loadTodoPage()
  if (currentMode.value === 'chat' && sessionId.value) refreshCurrentSessionMessages()
  syncSidebarSummaries()
  notificationBell.value?.refresh?.()
  startPolling()
})
onHide(stopPolling)
onUnload(() => { stopPolling(); uni.$off('quality-inspection-updated', refreshAfterInspection) })
</script>

<style scoped>
.page { width: 100vw; height: calc(100vh - var(--window-top, 44px) - var(--window-bottom, 0px)); max-height: calc(100vh - var(--window-top, 44px) - var(--window-bottom, 0px)); min-height: 0; background: #f4f7fb; display: flex; flex-direction: column; overflow: hidden; color: #0f172a; }
.chat-head { position: relative; z-index: 30; flex: 0 0 auto; padding: 18rpx 24rpx; background: #fff; border-bottom: 1rpx solid #dbe4ef; display: flex; align-items: center; gap: 14rpx; box-shadow: 0 2rpx 8rpx rgba(15,23,42,.04); }
.chat-title-wrap { flex: 1; min-width: 0; }
.chat-title { display: block; font-size: 31rpx; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chat-subtitle { display: block; margin-top: 4rpx; font-size: 22rpx; color: #64748b; }
.quality-reminder-trigger { position: relative; flex: 0 0 auto; width: 66rpx; height: 66rpx; min-height: 66rpx; margin: 0; padding: 0; border: 1rpx solid #bbf7d0; border-radius: 50%; background: #ecfdf5; display: flex; align-items: center; justify-content: center; overflow: visible; box-shadow: 0 8rpx 20rpx rgba(40,114,95,.12); }
.quality-reminder-trigger::after,.quality-reminder-clear::after,.quality-reminder-action::after { border: 0; }
.quality-reminder-badge { position: absolute; top: -10rpx; right: -10rpx; z-index: 2; min-width: 34rpx; height: 34rpx; padding: 0 8rpx; border: 3rpx solid #fff; border-radius: 999rpx; background: #dc2626; color: #fff; font-size: 18rpx; line-height: 28rpx; font-weight: 900; text-align: center; box-sizing: border-box; display: flex; align-items: center; justify-content: center; }
.quality-reminder-panel { width: 660rpx; max-width: calc(100vw - 32rpx); max-height: 78vh; border: 1rpx solid #dbe4ef; border-radius: 18rpx; background: #fff; overflow: hidden; box-shadow: 0 28rpx 70rpx rgba(15,23,42,.22); }
.quality-reminder-head { padding: 20rpx 22rpx; border-bottom: 1rpx solid #e2e8f0; display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }
.quality-reminder-title { display: block; color: #0f172a; font-size: 28rpx; line-height: 1.25; font-weight: 900; }
.quality-reminder-count { display: block; margin-top: 4rpx; color: #64748b; font-size: 21rpx; }
.quality-reminder-clear { width: 58rpx; height: 58rpx; min-height: 58rpx; margin: 0; padding: 0; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #f8fafc; display: flex; align-items: center; justify-content: center; }
.quality-reminder-list { height: 62vh; max-height: 680rpx; padding: 0 22rpx; box-sizing: border-box; }
.quality-reminder-empty { margin: 32rpx 0; padding: 36rpx 20rpx; border: 1rpx dashed #cbd5e1; border-radius: 14rpx; color: #64748b; font-size: 23rpx; text-align: center; }
.quality-reminder-item { padding: 20rpx 0; border-bottom: 1rpx solid #e2e8f0; }
.quality-reminder-item:last-child { border-bottom: 0; }
.quality-reminder-item-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }
.quality-reminder-item-title { flex: 1; min-width: 0; color: #0f172a; font-size: 25rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }
.quality-reminder-time { flex: 0 0 auto; color: #64748b; font-size: 20rpx; line-height: 1.35; }
.quality-reminder-tag { display: inline-flex; max-width: 100%; margin-top: 10rpx; padding: 4rpx 12rpx; border: 1rpx solid #bbf7d0; border-radius: 999rpx; background: #f0fdf4; color: #28725f; font-size: 20rpx; line-height: 1.35; font-weight: 700; box-sizing: border-box; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-reminder-desc { display: block; margin-top: 10rpx; color: #334155; font-size: 22rpx; line-height: 1.55; word-break: break-word; }
.quality-reminder-actions { margin-top: 14rpx; display: flex; flex-wrap: wrap; gap: 10rpx; }
.quality-reminder-action { min-height: 56rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #bfdbfe; border-radius: 10rpx; background: #eff6ff; color: #1d4ed8; font-size: 22rpx; line-height: 56rpx; font-weight: 800; }
.quality-reminder-action.warning { border-color: #fed7aa; background: #fff7ed; color: #c2410c; }
.icon-btn { width: 60rpx; height: 60rpx; min-height: 60rpx; margin: 0; padding: 0; border: 0; border-radius: 14rpx; background: #eff6ff; display: flex; align-items: center; justify-content: center; }
.menu-btn { background: transparent; }
.mode-tabs { position: relative; z-index: 29; flex: 0 0 auto; padding: 14rpx 20rpx; background: #eef3f9; border-bottom: 1rpx solid #dbe4ef; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10rpx; }
.mode-tab { min-width: 0; height: 70rpx; min-height: 70rpx; margin: 0; padding: 0 8rpx; border: 0; border-radius: 14rpx; background: transparent; display: flex; align-items: center; justify-content: center; gap: 8rpx; }
.mode-tab text { color: #334155; font-size: 24rpx; font-weight: 800; }
.mode-tab.active { background: #dde7f3; }
.content-scroll { flex: 1 1 0; height: 0; min-height: 0; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; }
.content-inner { width: 100%; min-height: 100%; padding: 20rpx; box-sizing: border-box; overflow-x: hidden; }
.page-title-row,.task-card-head,.agent-actions { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; min-width: 0; }
.page-title-row { justify-content: center; padding: 12rpx 0 18rpx; }
.view-title { display: block; font-size: 38rpx; line-height: 1.25; font-weight: 900; }
.small-btn,.query-btn { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; display: flex; align-items: center; justify-content: center; gap: 8rpx; color: #334155; font-size: 22rpx; font-weight: 800; }
.todo-panel { border: 1rpx solid #dbe4ef; border-radius: 16rpx; background: #fff; overflow: hidden; box-shadow: 0 10rpx 28rpx rgba(15,23,42,.05); }
.todo-panel-body { padding: 18rpx; background: #fff; }
.todo-panel .state-card { margin-top: 0; }
.todo-empty { min-height: 98rpx; padding: 22rpx; border: 1rpx dashed #cbd5e1; border-radius: 14rpx; background: #f8fafc; display: flex; align-items: center; gap: 18rpx; box-sizing: border-box; }
.todo-empty > view { flex: 1; min-width: 0; }
.todo-empty text { display: block; color: #0f172a; font-size: 24rpx; line-height: 1.4; font-weight: 900; }
.todo-empty text:last-child { margin-top: 4rpx; color: #64748b; font-size: 21rpx; font-weight: 500; }
.state-card { margin-top: 18rpx; padding: 24rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; color: #64748b; font-size: 23rpx; }
.state-card.error { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
.task-list { margin-top: 18rpx; display: grid; gap: 18rpx; }
.reconcile-group-card { width: 100%; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; overflow: hidden; box-sizing: border-box; }
.reconcile-group-head { min-height: 88rpx; padding: 16rpx 18rpx; background: #f1f5f9; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.reconcile-group-head > view { flex: 1; min-width: 0; display: grid; gap: 4rpx; }
.reconcile-group-head > view text:first-child { color: #0f172a; font-size: 25rpx; font-weight: 900; }
.reconcile-group-head > view text:last-child,.reconcile-group-head > text { color: #64748b; font-size: 20rpx; }
.reconcile-task-list { padding: 14rpx; border-top: 1rpx solid #dbe4ef; background: #f8fafc; display: grid; gap: 14rpx; }
.reconcile-task-card { padding: 16rpx; border: 1rpx solid #dbe4ef; border-left: 5rpx solid #3b82f6; border-radius: 12rpx; background: #fff; display: grid; gap: 13rpx; box-sizing: border-box; }
.reconcile-task-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.reconcile-task-head > view:first-child { flex: 1; min-width: 0; display: grid; gap: 4rpx; }
.reconcile-task-head > view:first-child text:first-child { color: #334155; font-size: 20rpx; line-height: 1.35; }
.reconcile-task-head > view:first-child text:last-child { color: #0f172a; font-size: 26rpx; line-height: 1.35; font-weight: 900; }
.reconcile-task-head > view:last-child { flex: 0 0 auto; display: grid; justify-items: end; gap: 7rpx; }
.reconcile-preview-button { width: auto; height: 48rpx; min-height: 48rpx; margin: 0; padding: 0 12rpx; border: 1rpx solid #bfdbfe; border-radius: 9rpx; background: #eff6ff; color: #1d4ed8; font-size: 20rpx; font-weight: 900; display: flex; align-items: center; justify-content: center; gap: 5rpx; }
.reconcile-task-meta { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 9rpx; }
.reconcile-task-meta > view { min-width: 0; padding: 10rpx; border: 1rpx solid #e2e8f0; border-radius: 9rpx; background: #f8fafc; }
.reconcile-task-meta text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.reconcile-task-meta text:first-child { color: #64748b; font-size: 18rpx; }
.reconcile-task-meta text:last-child { margin-top: 3rpx; color: #0f172a; font-size: 20rpx; font-weight: 900; }
.reconcile-task-message { padding: 12rpx; border: 1rpx solid #dbe4ef; border-radius: 9rpx; background: #f8fafc; color: #64748b; font-size: 20rpx; line-height: 1.4; }
.reconcile-task-message.error { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
.reconcile-review-summary { padding: 12rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #f8fafc; display: grid; gap: 8rpx; }
.reconcile-review-summary-head { display: flex; align-items: center; justify-content: space-between; gap: 9rpx; }
.reconcile-review-summary-head text:first-child { color: #0f172a; font-size: 20rpx; font-weight: 900; }
.reconcile-review-summary-head text:last-child { color: #64748b; font-size: 18rpx; }
.reconcile-review-group { padding: 11rpx; border: 1rpx solid #e2e8f0; border-radius: 8rpx; background: #fff; display: grid; grid-template-columns: minmax(0,1.2fr) minmax(0,1fr); gap: 4rpx 9rpx; }
.reconcile-review-group text { min-width: 0; color: #64748b; font-size: 18rpx; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.reconcile-review-group text:first-child { color: #0f172a; font-size: 20rpx; font-weight: 900; }
.reconcile-review-group text:last-child { grid-column: 1/-1; }
.reconcile-task-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 9rpx; }
.reconcile-task-actions button { width: 100%; }
.reconcile-reject-button { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 16rpx; border: 1rpx solid #fecaca; border-radius: 12rpx; background: #fff; color: #b91c1c; font-size: 22rpx; font-weight: 900; }
.task-card,.order-panel,.composer-card { width: 100%; max-width: 100%; min-width: 0; border: 1rpx solid #dbe4ef; border-radius: 16rpx; background: #fff; box-shadow: 0 10rpx 28rpx rgba(15,23,42,.05); box-sizing: border-box; overflow: hidden; }
.task-card { padding: 20rpx; }
.task-card-head { align-items: flex-start; }
.task-card-head > view { flex: 1 1 auto; min-width: 0; }
.tag-row { display: flex; gap: 8rpx; margin-bottom: 10rpx; flex-wrap: wrap; }
.tag { padding: 4rpx 12rpx; border-radius: 999rpx; font-size: 20rpx; font-weight: 900; }
.tag.warning,.tag.orange { border: 1rpx solid #fed7aa; color: #c2410c; background: #fff7ed; }
.task-title { display: block; max-width: 100%; color: #0f172a; font-size: 27rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }
.task-kind,.task-time { display: block; margin-top: 6rpx; color: #64748b; font-size: 21rpx; }
.task-summary { display: block; margin-top: 8rpx; color: #64748b; font-size: 22rpx; line-height: 1.4; word-break: break-word; }
.task-time { flex: 0 1 150rpx; max-width: 150rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: right; }
.task-meta { margin-top: 18rpx; display: grid; grid-template-columns: 1fr; border-left: 1rpx solid #e2e8f0; }
.task-meta view { min-width: 0; padding: 8rpx 16rpx; border-bottom: 1rpx solid #e2e8f0; }
.task-meta view:last-child { border-bottom: 0; }
.task-meta text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.task-meta text:first-child { color: #64748b; font-size: 20rpx; }
.task-meta text:last-child { margin-top: 4rpx; color: #0f172a; font-size: 22rpx; font-weight: 900; white-space: normal; word-break: break-word; overflow-wrap: anywhere; }
.quality-metric-grid { margin-top: 14rpx; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8rpx; }
.quality-metric-cell { min-width: 0; padding: 12rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #f1f5f9; box-sizing: border-box; }
.quality-metric-cell text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-metric-cell text:first-child { color: #64748b; font-size: 20rpx; line-height: 1.35; }
.quality-metric-cell text:last-child { margin-top: 4rpx; color: #0f172a; font-size: 22rpx; line-height: 1.35; font-weight: 900; }
.task-card-toolbar { margin-top: 18rpx; display: flex; justify-content: flex-end; gap: 10rpx; flex-wrap: wrap; }
.quality-fold-button { width: auto; height: 58rpx; min-width: 170rpx; min-height: 58rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #c9d8e8; border-radius: 12rpx; background: #f8fbff; color: #294866; display: inline-flex; align-items: center; justify-content: center; gap: 8rpx; font-size: 22rpx; line-height: 1; font-weight: 900; white-space: nowrap; box-sizing: border-box; box-shadow: 0 2rpx 6rpx rgba(37, 99, 235, .06); transition: background-color .15s ease, border-color .15s ease, color .15s ease, transform .15s ease; }
.quality-fold-button:active { border-color: #93c5fd; background: #eff6ff; color: #1d4ed8; transform: translateY(1rpx); }
.task-refresh-button { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 16rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; color: #334155; display: flex; align-items: center; justify-content: center; gap: 7rpx; font-size: 22rpx; font-weight: 800; }
.task-refresh-button[disabled] { opacity: .65; }
.quality-detail-dialog { width: 100vw; height: 82vh; max-height: 82vh; border-radius: 20rpx 20rpx 0 0; background: #f8fafc; display: flex; flex-direction: column; overflow: hidden; }
.quality-detail-head { flex: 0 0 auto; min-height: 92rpx; padding: 16rpx 20rpx; border-bottom: 1rpx solid #dbe4ef; background: #fff; display: flex; align-items: center; justify-content: space-between; gap: 14rpx; box-sizing: border-box; }
.quality-detail-head > view { flex: 1; min-width: 0; display: grid; gap: 4rpx; }
.quality-detail-head text:first-child { color: #0f172a; font-size: 28rpx; line-height: 1.3; font-weight: 900; }
.quality-detail-head text:last-child { color: #64748b; font-size: 20rpx; line-height: 1.4; word-break: break-word; }
.quality-detail-close { flex: 0 0 auto; width: 56rpx; height: 56rpx; min-height: 56rpx; margin: 0; padding: 0; border: 0; border-radius: 12rpx; background: #f8fafc; display: flex; align-items: center; justify-content: center; }
.quality-detail-scroll { flex: 1 1 0; min-height: 0; height: 0; }
.quality-detail-content { padding: 16rpx; display: grid; gap: 14rpx; box-sizing: border-box; }
.quality-detail-summary { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; overflow: hidden; }
.quality-detail-summary view { min-width: 0; padding: 12rpx; border-right: 1rpx solid #e2e8f0; border-bottom: 1rpx solid #e2e8f0; }
.quality-detail-summary view:nth-child(2n) { border-right: 0; }
.quality-detail-summary view:last-child { grid-column: 1 / -1; border-right: 0; border-bottom: 0; }
.quality-detail-summary text { display: block; min-width: 0; word-break: break-word; }
.quality-detail-summary text:first-child { color: #64748b; font-size: 19rpx; }
.quality-detail-summary text:last-child { margin-top: 4rpx; color: #0f172a; font-size: 21rpx; line-height: 1.35; font-weight: 900; }
.quality-detail-notice { padding: 14rpx; border: 1rpx solid #a7f3d0; border-radius: 12rpx; background: #ecfdf5; display: flex; align-items: flex-start; gap: 10rpx; color: #28725f; box-sizing: border-box; }
.quality-detail-notice.is-active { border-color: #bfdbfe; background: #eff6ff; color: #1d4ed8; }
.quality-detail-notice-icon { flex: 0 0 auto; width: 34rpx; height: 34rpx; border-radius: 50%; background: rgba(255,255,255,.78); display: flex; align-items: center; justify-content: center; }
.quality-detail-notice-copy { flex: 1; min-width: 0; display: grid; gap: 3rpx; }
.quality-detail-notice-copy text { display: block; min-width: 0; font-size: 20rpx; line-height: 1.42; word-break: break-word; }
.quality-detail-notice-copy .quality-detail-notice-title { font-size: 21rpx; font-weight: 900; }
.quality-handle-form { display: grid; grid-template-columns: 1fr 1fr; gap: 10rpx; }
.quality-handle-field,.quality-handle-remark { min-width: 0; display: grid; gap: 7rpx; }
.quality-handle-remark { grid-column: 1 / -1; }
.quality-handle-field > text,.quality-handle-remark > text { color: #475569; font-size: 19rpx; font-weight: 800; }
.quality-handle-options { display: flex; gap: 6rpx; min-width: 0; }
.quality-handle-options button { flex: 1; min-width: 0; height: 52rpx; min-height: 52rpx; margin: 0; padding: 0 6rpx; border: 1rpx solid #dbe4ef; border-radius: 9rpx; background: #fff; color: #475569; font-size: 19rpx; font-weight: 800; line-height: 50rpx; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.quality-handle-options button.active { border-color: #86efac; background: #f0fdf4; color: #28725f; }
.quality-handle-options button[disabled] { opacity: .55; }
.quality-handle-remark input { width: 100%; height: 52rpx; padding: 0 12rpx; border: 1rpx solid #dbe4ef; border-radius: 9rpx; background: #fff; color: #0f172a; font-size: 20rpx; box-sizing: border-box; }
.quality-detail-section-head { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; color: #0f172a; }
.quality-detail-section-head text:first-child { font-size: 24rpx; font-weight: 900; }
.quality-detail-section-head text:last-child { color: #64748b; font-size: 20rpx; }
.quality-detail-list { display: grid; gap: 10rpx; }
.quality-detail-card { padding: 14rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; box-sizing: border-box; box-shadow: 0 4rpx 12rpx rgba(15,23,42,.035); }
.quality-detail-card-head { display: flex; align-items: flex-start; gap: 10rpx; min-width: 0; }
.quality-detail-card-index { flex: 0 0 auto; width: 34rpx; height: 34rpx; border-radius: 50%; background: #eff6ff; color: #2563eb; font-size: 19rpx; line-height: 34rpx; font-weight: 900; text-align: center; }
.quality-detail-card-material { flex: 1; min-width: 0; display: grid; gap: 3rpx; }
.quality-detail-card-material text { display: block; min-width: 0; color: #0f172a; font-size: 22rpx; line-height: 1.35; font-weight: 900; word-break: break-word; overflow-wrap: anywhere; }
.quality-detail-card-material text:last-child { color: #64748b; font-size: 19rpx; font-weight: 500; }
.quality-detail-card-meta { margin-top: 12rpx; display: grid; grid-template-columns: 1.2fr 1fr .7fr; gap: 8rpx; }
.quality-detail-card-meta view { min-width: 0; padding: 9rpx 10rpx; border-radius: 9rpx; background: #f8fafc; }
.quality-detail-card-meta text { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-detail-card-meta text:first-child { color: #64748b; font-size: 18rpx; }
.quality-detail-card-meta text:last-child { margin-top: 3rpx; color: #0f172a; font-size: 21rpx; line-height: 1.35; font-weight: 900; }
.quality-handle-row-fields { margin-top: 12rpx; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8rpx; }
.quality-handle-row-fields > view { min-width: 0; display: grid; gap: 5rpx; }
.quality-handle-row-fields > view > text { color: #64748b; font-size: 18rpx; }
.quality-handle-row-fields input { width: 100%; height: 50rpx; padding: 0 9rpx; border: 1rpx solid #cbd5e1; border-radius: 8rpx; background: #fff; color: #0f172a; font-size: 20rpx; font-weight: 800; box-sizing: border-box; }
.quality-handle-row-fields .quality-handle-reason { grid-column: 1 / -1; }
.quality-detail-empty { min-width: 0; padding: 18rpx; color: #64748b; font-size: 21rpx; }
.quality-detail-footer { flex: 0 0 auto; padding: 14rpx 18rpx calc(14rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #dbe4ef; background: #fff; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; }
.quality-detail-footer button { width: 100%; height: 60rpx; min-height: 60rpx; }
.quality-detail-footer.single { grid-template-columns: 1fr; }
.quality-detail-footer.single button { width: 180rpx; justify-self: end; }
.agent-actions { margin-top: 18rpx; flex-wrap: wrap; }
.agent-actions > view { min-width: 0; }
.agent-actions text { display: block; }
.agent-actions view text:first-child { color: #0f172a; font-size: 24rpx; font-weight: 900; }
.agent-actions view text:last-child { margin-top: 4rpx; color: #64748b; font-size: 20rpx; }
.primary-action { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 20rpx; border: 0; border-radius: 12rpx; background: #3f7568; color: #fff; display: flex; align-items: center; justify-content: center; gap: 8rpx; font-size: 23rpx; font-weight: 900; }
.primary-action[disabled] { opacity: .65; }
.reconcile-dialog { width: 100vw; height: 88vh; max-height: 88vh; border-radius: 20rpx 20rpx 0 0; background: #f8fafc; display: flex; flex-direction: column; overflow: hidden; }
.reconcile-dialog.review { height: 92vh; max-height: 92vh; }
.reconcile-dialog-head { flex: 0 0 auto; min-height: 92rpx; padding: 16rpx 20rpx; border-bottom: 1rpx solid #dbe4ef; background: #fff; display: flex; align-items: center; justify-content: space-between; gap: 14rpx; box-sizing: border-box; }
.reconcile-dialog-head > view { flex: 1; min-width: 0; display: grid; gap: 4rpx; }
.reconcile-dialog-head text:first-child { color: #0f172a; font-size: 28rpx; font-weight: 900; }
.reconcile-dialog-head text:last-child { color: #64748b; font-size: 21rpx; }
.reconcile-dialog-close { width: 58rpx; height: 58rpx; min-height: 58rpx; margin: 0; padding: 0; border: 0; border-radius: 12rpx; background: #f8fafc; display: flex; align-items: center; justify-content: center; }
.reconcile-dialog-scroll { flex: 1 1 0; min-height: 0; height: 0; }
.reconcile-dialog-content { padding: 16rpx; display: grid; gap: 16rpx; }
.reconcile-preview-overview,.reconcile-dialog-section { padding: 18rpx; border: 1rpx solid #dbe4ef; border-radius: 13rpx; background: #fff; display: grid; gap: 14rpx; }
.reconcile-preview-overview > text { color: #0f172a; font-size: 26rpx; line-height: 1.4; font-weight: 900; }
.reconcile-dialog-section-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.reconcile-dialog-section-head text:first-child { color: #0f172a; font-size: 24rpx; font-weight: 900; }
.reconcile-dialog-section-head text:last-child { color: #64748b; font-size: 20rpx; }
.reconcile-empty-detail { padding: 18rpx; border: 1rpx dashed #cbd5e1; border-radius: 10rpx; background: #f8fafc; color: #64748b; font-size: 21rpx; line-height: 1.4; }
.reconcile-preview-row { padding: 13rpx; border: 1rpx solid #e2e8f0; border-radius: 10rpx; background: #f8fafc; display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.reconcile-preview-row > view { min-width: 0; display: grid; gap: 4rpx; }
.reconcile-preview-row > view:first-child { flex: 1; }
.reconcile-preview-row > view:last-child { flex: 0 0 auto; text-align: right; }
.reconcile-preview-row text { color: #64748b; font-size: 20rpx; line-height: 1.35; }
.reconcile-preview-row > view:first-child text:first-child { color: #0f172a; font-size: 22rpx; font-weight: 900; }
.reconcile-chain-entry { width: auto; height: 50rpx; min-height: 50rpx; margin: 4rpx 0 0 auto; padding: 0 13rpx; border: 1rpx solid #bfdbfe; border-radius: 9rpx; background: #eff6ff; color: #1d4ed8; font-size: 20rpx; font-weight: 900; line-height: 48rpx; }
.reconcile-flow-list { display: grid; gap: 9rpx; }
.reconcile-flow-step { padding: 12rpx; border-left: 5rpx solid #93c5fd; border-radius: 8rpx; background: #f8fafc; display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.reconcile-flow-step > view { min-width: 0; display: grid; gap: 3rpx; }
.reconcile-flow-step text { color: #64748b; font-size: 20rpx; line-height: 1.35; }
.reconcile-flow-step > view text:first-child { color: #0f172a; font-size: 22rpx; font-weight: 900; }
.reconcile-dialog-footer { flex: 0 0 auto; padding: 14rpx 18rpx calc(14rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #dbe4ef; background: #fff; display: grid; grid-template-columns: 1fr 1fr; gap: 12rpx; }
.reconcile-dialog-footer.reconcile-preview-footer { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.reconcile-dialog-footer button { width: 100%; height: 64rpx; min-height: 64rpx; }
.reconcile-secondary-action { margin: 0; padding: 0 18rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; color: #334155; font-size: 22rpx; font-weight: 900; }
.reconcile-chain-dialog { width: 100vw; height: 78vh; max-height: 78vh; border-radius: 20rpx 20rpx 0 0; background: #f8fafc; display: flex; flex-direction: column; overflow: hidden; }
.reconcile-chain-evidence { padding: 17rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; display: grid; gap: 5rpx; }
.reconcile-chain-evidence > text:first-child { color: #0f172a; font-size: 24rpx; font-weight: 900; }
.reconcile-chain-evidence > text:nth-child(2) { color: #64748b; font-size: 20rpx; }
.reconcile-chain-evidence > view { margin-top: 10rpx; display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 9rpx; }
.reconcile-chain-evidence > view > view { min-width: 0; padding: 10rpx; border: 1rpx solid #e2e8f0; border-radius: 9rpx; background: #f8fafc; }
.reconcile-chain-evidence > view text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.reconcile-chain-evidence > view text:first-child { color: #64748b; font-size: 18rpx; }
.reconcile-chain-evidence > view text:last-child { margin-top: 4rpx; color: #0f172a; font-size: 21rpx; font-weight: 900; }
.reconcile-chain-overview { padding: 16rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; display: grid; gap: 5rpx; }
.reconcile-chain-overview text:first-child { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.reconcile-chain-overview text:nth-child(2) { color: #047857; font-size: 22rpx; font-weight: 900; }
.reconcile-chain-overview text:last-child { color: #64748b; font-size: 20rpx; line-height: 1.4; }
.reconcile-chain-list { padding-left: 20rpx; border-left: 4rpx solid #bfdbfe; display: grid; gap: 12rpx; }
.reconcile-chain-node { position: relative; display: flex; align-items: flex-start; gap: 12rpx; }
.reconcile-chain-index { flex: 0 0 42rpx; width: 42rpx; height: 42rpx; margin-left: -43rpx; border: 3rpx solid #bfdbfe; border-radius: 50%; background: #eff6ff; color: #1d4ed8; font-size: 19rpx; font-weight: 900; line-height: 36rpx; text-align: center; box-sizing: border-box; }
.reconcile-chain-node-body { flex: 1; min-width: 0; padding: 14rpx; border: 1rpx solid #dbe4ef; border-radius: 11rpx; background: #fff; display: grid; gap: 7rpx; }
.reconcile-chain-node-body > view { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; }
.reconcile-chain-node-body > view text:first-child { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.reconcile-chain-node-body > view text:last-child { padding: 4rpx 10rpx; border-radius: 999rpx; background: #ecfdf5; color: #047857; font-size: 18rpx; font-weight: 900; }
.reconcile-chain-document-no { width: fit-content; max-width: 100%; padding: 4rpx 9rpx; border-radius: 8rpx; background: #ede9e3; color: #334155; font-family: monospace; font-size: 19rpx; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.reconcile-chain-node-body > text:last-child { color: #64748b; font-size: 20rpx; line-height: 1.4; }
.reconcile-chain-node-note { padding: 7rpx 9rpx; border-radius: 8rpx; background: #fff7ed; color: #b45309!important; }
.reconcile-chain-node.tone-deduction .reconcile-chain-index { background:#fff8eb; color:#9a4c08; }.reconcile-chain-node.tone-exception .reconcile-chain-index { background:#f7f2ff; color:#6d28d9; }
.reconcile-chain-footer { flex: 0 0 auto; padding: 14rpx 18rpx calc(14rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #dbe4ef; background: #fff; }
.reconcile-chain-footer button { width: 100%; height: 64rpx; min-height: 64rpx; }
.reconcile-review-row { padding: 16rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; display: grid; gap: 12rpx; }
.reconcile-review-row-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.reconcile-review-row-head > view { flex: 1; min-width: 0; display: grid; gap: 4rpx; }
.reconcile-review-row-head > view text { color: #64748b; font-size: 20rpx; line-height: 1.35; }
.reconcile-review-row-head > view text:first-child { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.tag.reviewed { border: 1rpx solid #bbf7d0; background: #f0fdf4; color: #047857; }
.reconcile-review-row-meta { display: flex; justify-content: space-between; color: #475569; font-size: 20rpx; }
.reconcile-review-input { width: 100%; height: 92rpx; min-height: 92rpx; padding: 12rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #f8fafc; color: #0f172a; font-size: 21rpx; line-height: 1.4; box-sizing: border-box; }
.reconcile-review-row-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10rpx; }
.reconcile-review-row-actions button { height: 56rpx; min-height: 56rpx; margin: 0; border: 1rpx solid #86efac; border-radius: 10rpx; background: #f0fdf4; color: #047857; font-size: 21rpx; font-weight: 900; }
.reconcile-review-row-actions button:last-child { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
.reconcile-reject-dialog { width: 650rpx; max-width: 90vw; padding: 22rpx; border-radius: 16rpx; background: #fff; display: grid; gap: 13rpx; box-shadow: 0 25rpx 65rpx rgba(15,23,42,.24); box-sizing: border-box; }
.reconcile-reject-dialog > text:first-child { color: #0f172a; font-size: 28rpx; font-weight: 900; }
.reconcile-reject-dialog > text:nth-child(2) { color: #64748b; font-size: 21rpx; line-height: 1.45; }
.reconcile-reject-dialog textarea { width: 100%; height: 150rpx; padding: 14rpx; border: 1rpx solid #fecaca; border-radius: 10rpx; background: #fef2f2; color: #0f172a; font-size: 22rpx; box-sizing: border-box; }
.reconcile-reject-dialog > view { display: grid; grid-template-columns: 1fr 1fr; gap: 10rpx; }
.reconcile-reject-confirm { height: 58rpx; min-height: 58rpx; margin: 0; border: 0; border-radius: 12rpx; background: #b91c1c; color: #fff; font-size: 23rpx; font-weight: 900; }
.order-search { height: 68rpx; min-height: 68rpx; padding: 0 16rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; display: flex; align-items: center; gap: 12rpx; box-sizing: border-box; }
.order-search input { flex: 1; min-width: 0; height: 64rpx; color: #0f172a; font-size: 23rpx; }
.query-btn { background: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; }
.order-panel { margin-top: 14rpx; padding: 24rpx; }
.panel-title { display: block; color: #0f172a; font-size: 28rpx; font-weight: 900; }
.panel-subtitle { display: block; margin-top: 8rpx; color: #64748b; font-size: 22rpx; line-height: 1.45; }
.new-chat-home { max-width: 960rpx; margin: 36rpx auto 0; }
.new-chat-greeting { padding: 8rpx 0 6rpx; }
.new-chat-title { display: block; margin: 18rpx 0 34rpx; color: #0f172a; font-size: 42rpx; line-height: 1.25; font-weight: 900; text-align: center; }
.prompt-group { padding: 20rpx 0; border-bottom: 1rpx solid #e2e8f0; }
.prompt-group-title { display: block; color: #3b6ea8; font-size: 23rpx; line-height: 1.4; font-weight: 800; }
.prompt-list { margin-top: 14rpx; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 12rpx; }
.prompt-chip { width: auto; max-width: 100%; min-height: 54rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #dbe4ef; border-radius: 999rpx; background: #f8fafc; color: #0f172a; font-size: 22rpx; line-height: 54rpx; font-weight: 500; box-sizing: border-box; }
.prompt-chip text { display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-dispatch-panel { margin: 18rpx 0 24rpx; border: 1rpx solid #dbe4ef; border-radius: 16rpx; background: #fff; overflow: hidden; box-shadow: 0 10rpx 28rpx rgba(15,23,42,.05); }
.panel-head { padding: 18rpx 22rpx; border-bottom: 1rpx solid #e2e8f0; display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }
.panel-head > view { flex: 1; min-width: 0; }
.quality-dispatch-panel-actions { flex: 0 0 auto !important; display: flex; align-items: center; gap: 10rpx; }
.quality-dispatch-panel:not(.expanded) .panel-head { border-bottom: 0; }
.quality-dispatch-panel .state-card { margin: 14rpx; }
.quality-dispatch-list { padding: 18rpx 22rpx; display: grid; gap: 16rpx; }
.quality-dispatch-card { width: 100%; margin: 0; padding: 16rpx; border: 1rpx solid #cbd5e1; border-left: 5rpx solid #0f172a; border-radius: 12rpx; background: #fff; overflow: hidden; box-sizing: border-box; display: grid; gap: 12rpx; }
.quality-dispatch-card-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.quality-dispatch-title-row { flex: 1; min-width: 0; display: flex; align-items: flex-start; gap: 8rpx; }
.quality-dispatch-title { flex: 1; min-width: 0; color: #0f172a; font-size: 26rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }
.quality-dispatch-stage,.quality-dispatch-status { width: auto; max-width: 220rpx; padding: 5rpx 12rpx; border-radius: 999rpx; background: #e2e8f0; color: #334155; font-size: 20rpx; line-height: 1.3; font-weight: 900; box-sizing: border-box; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-dispatch-status { flex: 0 0 auto; margin-top: 2rpx; background: #fff3e8; color: #b54708; }
.quality-dispatch-status.pending_dispatch { background: #eaf2ff; color: #175cd3; }
.quality-dispatch-status.processing { background: #fff3e8; color: #b54708; }
.quality-dispatch-status.archived { background: #eaf7ec; color: #247a3d; }
.quality-dispatch-content { color: #334155; font-size: 22rpx; line-height: 1.5; word-break: break-word; }
.quality-dispatch-detail { padding: 12rpx 0 2rpx; border-top: 1rpx solid #e2e8f0; display: grid; gap: 14rpx; }
.quality-dispatch-card-actions { display: flex; align-items: stretch; gap: 10rpx; }
.quality-dispatch-follow-status { flex: 0 0 auto; margin-top: 2rpx; padding: 5rpx 12rpx; border-radius: 999rpx; background: #eff6ff; color: #1e3a8a; font-size: 20rpx; font-weight: 900; line-height: 1.3; box-sizing: border-box; white-space: nowrap; }
.quality-dispatch-follow-status.archived { background: #eaf7ec; color: #247a3d; }
.quality-dispatch-meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; }
.quality-dispatch-meta view { min-width: 0; padding: 10rpx 12rpx; border-radius: 10rpx; background: #f8fafc; }
.quality-dispatch-meta text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-dispatch-meta text:first-child { color: #64748b; font-size: 19rpx; }
.quality-dispatch-meta text:last-child { margin-top: 3rpx; color: #0f172a; font-size: 21rpx; font-weight: 900; }
.quality-dispatch-timeline { display: grid; grid-template-columns: 1fr; gap: 8rpx; }
.quality-dispatch-timeline view { min-width: 0; padding: 8rpx 10rpx; border-left: 4rpx solid #cbd5e1; background: #f8fafc; }
.quality-dispatch-timeline view.done { border-left-color: #0f172a; }
.quality-dispatch-timeline view.active { border-left-color: #2563eb; background: #eff6ff; }
.quality-dispatch-timeline text { display: block; color: #64748b; font-size: 19rpx; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-dispatch-timeline text:first-child { color: #0f172a; font-weight: 900; }
.quality-dispatch-action { flex: 1; width: auto; height: 62rpx; min-height: 62rpx; margin: 0; padding: 0 16rpx; border: 0; border-radius: 10rpx; background: #2563eb; color: #fff; font-size: 22rpx; font-weight: 900; display: flex; align-items: center; justify-content: center; }
.quality-dispatch-action[disabled] { opacity: .7; }
.quality-dispatch-toggle { flex: 1; width: auto; height: 62rpx; min-height: 62rpx; margin: 0; padding: 0 16rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; color: #475569; font-size: 22rpx; font-weight: 800; display: flex; align-items: center; justify-content: center; gap: 6rpx; }
.quality-dispatch-filters { padding: 14rpx 22rpx 0; display: grid; gap: 12rpx; }
.quality-dispatch-filter-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; }
.quality-dispatch-filter-field { min-width: 0; display: grid; gap: 5rpx; }
.quality-dispatch-filter-field > text { color: #64748b; font-size: 19rpx; }
.quality-dispatch-filter-field input,.quality-dispatch-picker-value { width: 100%; min-height: 58rpx; padding: 0 12rpx; border: 1rpx solid #cbd5e1; border-radius: 8rpx; background: #fff; color: #334155; font-size: 21rpx; line-height: 58rpx; box-sizing: border-box; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-dispatch-filter-field input { height: 58rpx; }
.quality-dispatch-filter-footer { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.quality-dispatch-filter-footer > text { color: #64748b; font-size: 20rpx; }
.quality-dispatch-attachments,.quality-dispatch-events { padding: 12rpx; border: 1rpx solid #e2e8f0; border-radius: 10rpx; background: #f8fafc; display: grid; gap: 8rpx; }
.quality-dispatch-attachments-title,.quality-dispatch-events-title { color: #64748b; font-size: 20rpx; font-weight: 900; }
.quality-dispatch-attachment { min-width: 0; display: flex; align-items: center; gap: 10rpx; }
.quality-dispatch-attachment-name { flex: 1; min-width: 0; color: #334155; font-size: 21rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-dispatch-attachment-actions { display: flex; justify-content: flex-end; gap: 8rpx; }
.quality-dispatch-attachment-actions .small-btn { width: auto; min-width: 76rpx; height: 48rpx; min-height: 48rpx; margin: 0; padding: 0 12rpx; border: 1rpx solid #bfdbfe; border-radius: 8rpx; background: #eff6ff; color: #2563eb; font-size: 20rpx; }
.quality-dispatch-event { min-width: 0; display: flex; align-items: flex-start; justify-content: space-between; gap: 10rpx; }
.quality-dispatch-event > view { min-width: 0; display: grid; gap: 3rpx; }
.quality-dispatch-event text { display: block; color: #64748b; font-size: 19rpx; line-height: 1.35; }
.quality-dispatch-event > view:first-child text:first-child { color: #0f172a; font-size: 20rpx; font-weight: 900; }
.guide-card { margin-top: 18rpx; padding: 18rpx; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; display: flex; gap: 12rpx; color: #0f172a; font-size: 23rpx; line-height: 1.45; }
.composer-card { margin-top: 24rpx; padding: 18rpx 22rpx; min-height: 210rpx; border-radius: 28rpx; display: flex; align-items: flex-start; gap: 18rpx; }
.home-input { flex: 1; width: auto; min-width: 0; min-height: 102rpx; padding-top: 0; color: #334155; font-size: 28rpx; line-height: 1.45; }
.composer-card .round-send { align-self: flex-end; }
.round-send { flex: 0 0 auto; width: 64rpx; height: 64rpx; min-height: 64rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: #111827; display: flex; align-items: center; justify-content: center; }
.hint-text { display: block; margin-top: 18rpx; color: #64748b; font-size: 21rpx; }
.message-row { display: flex; align-items: flex-start; margin-bottom: 26rpx; }
.message-row.is-user { flex-direction: row-reverse; }
.avatar { width: 62rpx; height: 62rpx; margin: 0 12rpx; border-radius: 50%; background: #3f7568; display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
.is-user .avatar { background: #2563eb; }
.avatar text { color: #fff; font-size: 22rpx; font-weight: 900; }
.bubble-wrap { max-width: 74%; min-width: 0; }
.is-user .bubble-wrap { display: flex; flex-direction: column; align-items: flex-end; }
.message-meta { display: flex; gap: 10rpx; margin-bottom: 8rpx; color: #64748b; font-size: 20rpx; }
.bubble { display: inline-block; max-width: 100%; padding: 18rpx 22rpx; border-radius: 18rpx; background: #fff; box-sizing: border-box; }
.is-user .bubble { background: #2563eb; }
.message-content { display: block; color: #334155; font-size: 26rpx; line-height: 1.6; word-break: break-word; }
.message-block { display: flex; align-items: flex-start; margin-top: 14rpx; }
.message-block:first-child { margin-top: 0; }
.message-block.is-paragraph { display: block; white-space: pre-wrap; }
.message-block.is-bullet { gap: 12rpx; }
.message-bullet-dot { flex: 0 0 auto; color: #0f172a; font-size: 25rpx; line-height: 1.6; font-weight: 800; }
.message-block-text { flex: 1; min-width: 0; white-space: pre-wrap; }
.message-part { color: #334155; font-size: 26rpx; line-height: 1.6; word-break: break-word; }
.message-part.is-strong { color: #0f172a; font-weight: 900; }
.is-user .message-content,
.is-user .message-part,
.is-user .message-part.is-strong,
.is-user .message-bullet-dot { color: #fff; }
.widget-stack { margin-top: 12rpx; display: grid; gap: 10rpx; }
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
.typing-bubble { min-width: 104rpx; }
.typing-dots { height: 18rpx; display: flex; align-items: center; gap: 8rpx; }
.typing-dots view { width: 10rpx; height: 10rpx; border-radius: 50%; background: #94a3b8; animation: typingPulse 1.2s ease-in-out infinite; }
.typing-dots view:nth-child(2) { animation-delay: .16s; }
.typing-dots view:nth-child(3) { animation-delay: .32s; }
@keyframes typingPulse { 0%,80%,100% { opacity: .35; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-5rpx); } }
.chat-page { padding-bottom: calc(104rpx + env(safe-area-inset-bottom)); box-sizing: border-box; }
.bottom-anchor { height: 24rpx; }
.input-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; display: flex; align-items: flex-end; gap: 18rpx; padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #dbe4ef; background: #f8fafc; box-sizing: border-box; box-shadow: 0 -8rpx 24rpx rgba(15,23,42,.06); }
.textbox { flex: 1; min-width: 0; min-height: 40px; max-height: 220px; padding: 10rpx 16rpx; border-radius: 18rpx; background: #fff; box-sizing: border-box; overflow-y: auto; }
.message-input { width: 100%; height: 24px; min-height: 24px; padding: 0; border: 0; background: transparent; font-size: 27rpx; line-height: 24px; color: #0f172a; }
.message-input-placeholder { color: #94a3b8; font-size: 27rpx; }
.send-btn { flex: 0 0 auto; width: 132rpx; height: 40px; min-height: 40px; margin: 0; padding: 0; border: 0; border-radius: 16rpx; background: #2563eb; color: #fff; font-size: 27rpx; font-weight: 900; }
.send-btn[disabled],.round-send[disabled] { background: #e5e7eb; color: #94a3b8; opacity: 1; }
.session-drawer { width: 560rpx; max-width: 82vw; height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); padding: 24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background: #f8fafc; box-sizing: border-box; display: flex; flex-direction: column; }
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
button::after { border: 0; }
@media screen and (max-width: 480px) {
  .summary-grid { grid-template-columns: 1fr; }
  .summary-grid view { border-right: 0; border-bottom: 1rpx solid #e2e8f0; }
  .summary-grid view:last-child { border-bottom: 0; }
  .bubble-wrap { max-width: calc(100% - 88rpx); }
}
</style>
