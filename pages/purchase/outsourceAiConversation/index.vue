<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">委外 AI 对话</text>
        <text class="chat-subtitle">待办中心 / 订单中心 / 新对话</text>
      </view>
      <agent-notification-bell ref="notificationBell" role-resident="outsource_manager" @open="handleNotificationOpen" />
    </view>

    <view class="mode-tabs">
      <button :class="modeClass('todo')" @click="openTodo">
        <uni-icons type="checkbox" size="16" color="#334155" />
        <text>待办中心</text>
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
        <view v-if="currentMode === 'chat' && !messages.length && !loading" class="new-chat-home">
          <view class="new-chat-topbar">
            <text>新对话</text>
            <text>AI 可能会犯错，请核实重要信息。</text>
          </view>
          <view class="new-chat-center">
            <view class="new-chat-composer">
              <textarea
                v-model="inputText"
                class="new-chat-input"
                auto-height
                maxlength="-1"
                confirm-type="send"
                placeholder="可查询委外项目、工单批次、加工商匹配或交付风险..."
                placeholder-class="new-chat-input-placeholder"
                @confirm="sendMessage"
              />
              <view class="new-chat-composer-footer">
                <button :class="chatToolsVisible ? 'chat-tool-button active' : 'chat-tool-button'" @click="chatToolsVisible = !chatToolsVisible">
                  <uni-icons type="gear" size="15" color="#334155" />
                  <text>工具</text>
                </button>
                <button class="new-chat-send" :disabled="busy || !inputText.trim()" @click="sendMessage">
                  <uni-icons type="up" size="20" color="#fff" />
                </button>
              </view>
              <view v-if="chatToolsVisible" class="chat-tools-panel">
                <view class="chat-tools-head"><text>快捷查询</text><text>委外主管</text></view>
                <button v-for="item in quickPrompts" :key="item.prompt" @click="fillToolPrompt(item.prompt)">
                  <uni-icons :type="item.icon" size="16" color="#2563eb" />
                  <view><text>{{ item.label }}</text><text>{{ item.description }}</text></view>
                </button>
              </view>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'resident'" class="todo-home">
          <text class="todo-home-title">委外主管待办事项</text>
          <view class="approval-panel">
            <view class="approval-head">
              <view class="approval-icon">
                <uni-icons type="checkbox" size="18" color="#64748b" />
              </view>
              <view class="approval-heading">
                <text class="panel-title">审批工具</text>
                <text class="panel-subtitle">{{ approvalStatusText }}</text>
              </view>
              <button class="approval-refresh" :disabled="approvalLoading" @click="loadApprovalInbox">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
            <view v-if="approvalError && !approvalRows.length" class="approval-empty error">
              <uni-icons type="info" size="18" color="#dc2626" />
              <view><text>审批待办读取失败</text><text>{{ approvalError }}</text></view>
            </view>
            <view v-else-if="!approvalRows.length" class="approval-empty">
              <uni-icons type="paperclip" size="18" color="#64748b" />
              <view>
                <text>{{ approvalLoading ? '正在读取审批待办' : '暂无待办任务' }}</text>
                <text>{{ approvalLoading ? '正在从 ERP 工作流读取当前审批任务。' : '当前角色没有需要及时处理的审批任务。' }}</text>
              </view>
            </view>
            <view v-else class="approval-list">
              <view class="approval-group-title">
                <view><text>待审批单据</text><text>点击单据进入审批详情</text></view>
                <text>{{ approvalRows.length }} 项</text>
              </view>
              <button v-for="row in approvalRows" :key="approvalKey(row)" class="approval-card" :disabled="approvalLoading" @click="openApprovalDetail(row)">
                <text>{{ approvalNo(row) }}</text>
                <text>{{ approvalTitle(row) }}</text>
              </button>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'orderCenter'" class="order-center-page">
          <view class="order-center-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input v-model="traceKeyword" confirm-type="search" placeholder="查询项目号、模号、项目名称" @confirm="loadOrderCenter" />
            <button :disabled="traceLoading" @click="loadOrderCenter">查询</button>
          </view>

          <view class="trace-panel">
            <view class="trace-panel-head">
              <view>
                <text class="panel-title">委外流程追踪</text>
                <text class="panel-subtitle">{{ traceSummaryText }}</text>
              </view>
              <button class="trace-refresh" :disabled="traceLoading" @click="loadOrderCenter">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>

            <view class="trace-metrics">
              <view><text>流程数</text><text>{{ traceRows.length }}</text></view>
              <view><text>模具数</text><text>{{ traceGroups.length }}</text></view>
              <view><text>待处理/阻塞</text><text>{{ traceBlockerCount }}</text></view>
              <view><text>最新状态</text><text>{{ traceLatestStatus }}</text></view>
            </view>

            <view v-if="traceError" class="trace-state error">{{ traceError }}</view>
            <view v-else-if="traceLoading && !traceRows.length" class="trace-state">正在加载委外流程...</view>
            <view v-else-if="!traceRows.length" class="trace-state">{{ traceKeyword.trim() ? '未找到匹配项目。' : '暂无委外流程记录。' }}</view>
            <view v-else class="trace-groups">
              <view v-for="group in traceGroups" :key="group.key" class="trace-group">
                <view class="trace-group-head">
                  <text>{{ group.moldNo }}</text>
                  <text>{{ group.rows.length }} 条流程</text>
                </view>
                <view class="trace-project-list">
                  <view v-for="row in group.rows" :key="row.traceKey" class="trace-project">
                    <button class="trace-project-head" @click="toggleTrace(row)">
                      <view>
                        <text>{{ row.projectNo }}</text>
                        <text>{{ row.projectName || '委外项目' }}</text>
                      </view>
                      <view class="trace-project-status">
                        <text>{{ row.flowStatusLabel || row.flowStatus || '待跟进' }}</text>
                        <uni-icons :type="expandedTraceKey === row.traceKey ? 'top' : 'bottom'" size="14" color="#64748b" />
                      </view>
                    </button>
                    <view v-if="expandedTraceKey === row.traceKey" class="trace-detail">
                      <view class="trace-next-action">
                        <text>下一步</text>
                        <text>{{ row.nextAction || '跟进项目进度' }}</text>
                      </view>
                      <view class="trace-detail-grid">
                        <view><text>项目号</text><text>{{ row.projectNo }}</text></view>
                        <view><text>模号</text><text>{{ row.moldNo || '-' }}</text></view>
                        <view v-if="row.orderNo"><text>工单号</text><text>{{ row.orderNo }}</text></view>
                        <view v-if="row.inquiryId"><text>询价单</text><text>#{{ row.inquiryId }}</text></view>
                        <view v-if="row.orchestrationStageLabel"><text>自动化阶段</text><text>{{ row.orchestrationStageLabel }}</text></view>
                        <view v-if="row.orchestrationStatusLabel"><text>编排状态</text><text>{{ row.orchestrationStatusLabel }}</text></view>
                      </view>
                      <text v-if="row.blocker" class="trace-blocker">{{ row.blocker }}</text>
                      <view class="trace-history">
                        <text>流程记录</text>
                        <view v-if="!row.events.length" class="trace-history-empty">暂无流程记录</view>
                        <view v-for="(event, eventIndex) in row.events" :key="`${row.traceKey}-${eventIndex}`" class="trace-event">
                          <view><text>{{ event.label || event.step || '流程更新' }}</text><text>{{ formatTraceTime(event.occurredAt) }}</text></view>
                          <text>{{ event.content || '-' }}</text>
                        </view>
                      </view>
                    </view>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'chat' && loading && !messages.length" class="empty-state">
          <text>加载委外 AI 对话中...</text>
        </view>

        <view
          v-if="currentMode === 'chat'"
          v-for="(message, index) in visibleMessages"
          :id="`msg-${index}`"
          :key="messageKey(message, index)"
          :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']"
        >
          <view class="avatar">
            <text>{{ message.role === 'user' ? '委' : 'AI' }}</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>{{ message.role === 'user' ? '委外主管' : '委外助手' }}</text>
              <text>{{ formatTime(message.createdAt) }}</text>
            </view>
            <view v-if="message.content" class="bubble">
              <text class="message-content">{{ message.content }}</text>
            </view>

            <view v-if="messageWidgets(message).length" class="widget-stack">
              <view v-for="(widget, widgetIndex) in messageWidgets(message)" :key="widget.id || `${widget.type || 'widget'}-${widgetIndex}`" :class="['ai-widget-card', widgetTypeClass(widget)]">
                <view class="ai-widget-head">
                  <view class="ai-widget-icon">
                    <uni-icons type="shop" size="16" color="#2563eb" />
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
                  <view v-for="(stat, statIndex) in widgetStats(widget)" :key="`${stat.label}-${statIndex}`">
                    <text>{{ displayValue(stat.value) }}</text>
                    <text>{{ stat.label }}</text>
                  </view>
                </view>

                <text v-if="widgetMessage(widget)" class="ai-widget-message">{{ widgetMessage(widget) }}</text>

                <view v-for="(section, sectionIndex) in widgetSections(widget)" :key="`${section.title || 'section'}-${sectionIndex}`" class="ai-widget-section">
                  <view class="ai-widget-section-head">
                    <text>{{ section.title || '明细' }}</text>
                    <text v-if="section.total || section.meta">{{ section.meta || `${section.total} 条` }}</text>
                  </view>
                  <scroll-view v-if="sectionRows(section).length" class="ai-widget-table-scroll" scroll-x>
                    <view class="ai-widget-table" :style="tableStyle(section)">
                      <view class="ai-widget-row ai-widget-row-head" :style="rowStyle(section)">
                        <text v-for="column in sectionColumns(section)" :key="column.key">{{ column.label }}</text>
                      </view>
                      <view v-for="(row, rowIndex) in sectionRows(section)" :key="`row-${rowIndex}`" class="ai-widget-row" :style="rowStyle(section)">
                        <text v-for="column in sectionColumns(section)" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                      </view>
                    </view>
                  </scroll-view>
                  <text v-else class="ai-widget-empty">暂无明细</text>
                </view>
              </view>
            </view>

            <view v-if="messageActions(message).length" class="ui-action-list">
              <view
                v-for="(action, actionIndex) in messageActions(message)"
                :key="action.id || `${action.actionType || 'action'}-${actionIndex}`"
                :class="['ui-action-chip', riskClass(action.riskLevel), canRunUiAction(action) ? 'clickable' : '']"
                @click="handleUiAction(action)"
              >
                <view class="ui-action-icon">
                  <uni-icons type="compose" size="15" color="#2563eb" />
                </view>
                <view class="ui-action-body">
                  <text class="ui-action-title">{{ action.title || action.label || '结果操作' }}</text>
                  <text v-if="action.description" class="ui-action-desc">{{ action.description }}</text>
                </view>
              </view>
            </view>

            <view v-if="message.interaction" :class="['interaction-card', riskClass(message.interaction.riskLevel)]">
              <view class="interaction-head">
                <view>
                  <text class="interaction-title">{{ message.interaction.title || '交互确认' }}</text>
                  <text v-if="message.interaction.message" class="interaction-message">{{ message.interaction.message }}</text>
                </view>
                <text class="interaction-risk">{{ riskLabel(message.interaction.riskLevel) }}</text>
              </view>
              <view v-if="interactionSummary(message.interaction).length" class="interaction-summary">
                <view v-for="(item, itemIndex) in interactionSummary(message.interaction)" :key="`${item.label}-${itemIndex}`">
                  <text>{{ item.label }}</text>
                  <text>{{ displayValue(item.value) }}</text>
                </view>
              </view>
              <scroll-view v-if="interactionRows(message.interaction).length" class="ai-widget-table-scroll" scroll-x>
                <view class="ai-widget-table" :style="interactionTableStyle(message.interaction)">
                  <view class="ai-widget-row ai-widget-row-head" :style="interactionRowStyle(message.interaction)">
                    <text v-for="column in interactionColumns(message.interaction)" :key="column.key">{{ column.label }}</text>
                  </view>
                  <view v-for="(row, rowIndex) in interactionRows(message.interaction)" :key="`interaction-row-${rowIndex}`" class="ai-widget-row" :style="interactionRowStyle(message.interaction)">
                    <text v-for="column in interactionColumns(message.interaction)" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                  </view>
                </view>
              </scroll-view>
              <view v-if="isAwardInteraction(message.interaction)" class="card-actions">
                <button class="primary-action" :disabled="workflowSubmitting" @click="openAwardApproval(message.interaction)">
                  {{ message.interaction.submitLabel || '提交委外下单审批' }}
                </button>
              </view>
              <view v-else-if="interactionOptions(message.interaction).length" class="interaction-options">
                <button
                  v-for="(option, optionIndex) in interactionOptions(message.interaction)"
                  :key="`${option.value}-${optionIndex}`"
                  :disabled="workflowSubmitting || !canSubmitInteraction(message.interaction)"
                  @click="submitInteraction(message.interaction, option.value)"
                >
                  <text>{{ option.label || option.value }}</text>
                  <text v-if="option.description">{{ option.description }}</text>
                </button>
              </view>
              <view v-else-if="canSubmitInteraction(message.interaction)" class="card-actions">
                <button class="primary-action" :disabled="workflowSubmitting" @click="submitInteraction(message.interaction, true)">
                  {{ message.interaction.submitLabel || '确认提交' }}
                </button>
              </view>
              <view v-else class="card-actions">
                <button class="primary-action" @click="handleUiAction(message.interaction)">前往业务页面处理</button>
              </view>
              <text class="interaction-foot">确认后提交到 Agent 后端，ERP/排产服务会再次鉴权。</text>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'chat' && isAwaitingAiReply" class="message-row is-assistant typing-row">
          <view class="avatar"><text>AI</text></view>
          <view class="bubble-wrap">
            <view class="message-meta"><text>委外助手</text><text>正在回复</text></view>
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

    <view v-if="currentMode === 'chat' && messages.length" class="input-bar">
      <view class="textbox">
        <textarea
          v-model="inputText"
          class="message-input"
          auto-height
          :adjust-position="false"
          maxlength="-1"
          :show-confirm-bar="false"
          confirm-type="send"
          placeholder="可查询委外项目、工单批次、加工商匹配或交付风险..."
          placeholder-class="message-input-placeholder"
          @confirm="sendMessage"
        />
      </view>
      <button class="send-btn" :disabled="busy || !inputText.trim()" @click="sendMessage">
        {{ sending ? '发送中' : '发送' }}
      </button>
    </view>

    <uni-popup ref="approvalPopup" type="bottom">
      <view class="approval-popup">
        <view class="approval-popup-head">
          <view><text>审批详情</text><text>{{ selectedApproval ? approvalNo(selectedApproval) : '' }}</text></view>
          <button @click="closeApprovalDetail"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="approval-popup-scroll">
          <view v-if="approvalDetailLoading" class="approval-detail-state">正在读取审批详情...</view>
          <view v-else>
            <view v-if="approvalDetailEntries.length" class="approval-detail-grid">
              <view v-for="entry in approvalDetailEntries" :key="entry.key"><text>{{ entry.label }}</text><text>{{ entry.value }}</text></view>
            </view>
            <view v-if="approvalDetailRows.length" class="approval-detail-rows">
              <text class="approval-detail-title">明细</text>
              <view v-for="(row, index) in approvalDetailRows.slice(0, 20)" :key="index"><text>{{ approvalDetailRowText(row) }}</text></view>
            </view>
            <textarea v-model="approvalComment" class="approval-comment" auto-height maxlength="500" placeholder="审批意见（驳回时请填写）" />
          </view>
        </scroll-view>
        <view class="approval-popup-actions">
          <button class="reject" :disabled="approvalDetailLoading || approvalSubmitting" @click="submitApproval('reject')">驳回</button>
          <button class="approve" :disabled="approvalDetailLoading || approvalSubmitting" @click="submitApproval('approve')">{{ approvalSubmitting ? '提交中...' : '通过' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="awardPopup" type="bottom" :is-mask-click="!workflowSubmitting">
      <view class="award-approval-popup">
        <view class="award-approval-head">
          <view>
            <text>提交委外下单审批</text>
            <text>采购主管审批后流转至总经理，全部通过后通知加工商接单。</text>
          </view>
          <button :disabled="workflowSubmitting" @click="closeAwardApproval">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="award-approval-scroll">
          <view class="award-business-summary">
            <view><text>项目</text><text>{{ awardValue('projectNo') || '-' }}</text></view>
            <view><text>加工商</text><text>{{ awardValue('supplierName') || '-' }}</text></view>
            <view><text>单价</text><text>{{ awardValue('unitPrice') || '-' }}</text></view>
            <view><text>报价单</text><text>{{ awardValue('quotationId') || awardValue('inquiryId') || '-' }}</text></view>
          </view>

          <view v-if="awardConfigLoading" class="award-config-state">正在读取审批流程...</view>
          <view v-else-if="awardConfigError && !awardApprovalNodes.length" class="award-config-state error">{{ awardConfigError }}</view>
          <view v-else class="award-flow">
            <view v-if="awardConfigError" class="award-config-state error">{{ awardConfigError }}</view>
            <view v-for="node in awardApprovalNodes" :key="awardNodeCode(node)" class="award-flow-node">
              <view class="award-flow-marker"></view>
              <view class="award-flow-main">
                <text class="award-flow-title">{{ awardNodeName(node) }}</text>
                <text class="award-flow-help">{{ awardNodeSelectable(node) ? '请选择本节点审批人' : '按流程角色自动匹配' }}</text>
                <picker
                  v-if="awardNodeSelectable(node)"
                  :range="awardCandidateNames(node)"
                  :value="awardCandidateIndex(node)"
                  :disabled="workflowSubmitting || !awardCandidateUsers(node).length"
                  @change="selectAwardCandidate(node, $event)"
                >
                  <view :class="['award-person-picker', !awardCandidateUsers(node).length ? 'disabled' : '']">
                    <view>
                      <text>{{ selectedAwardCandidateLabel(node) }}</text>
                      <text>{{ awardCandidateMeta(selectedAwardCandidate(node)) || awardNodeName(node) }}</text>
                    </view>
                    <text>{{ awardCandidateUsers(node).length ? '更换' : '暂无可选人员' }}</text>
                  </view>
                </picker>
                <view v-else class="award-auto-match">由系统根据流程角色自动分配</view>
              </view>
            </view>
            <view class="award-flow-node terminal">
              <view class="award-flow-marker"></view>
              <view class="award-flow-main">
                <text class="award-flow-title">审批通过后通知加工商接单</text>
                <view class="award-auto-match success">加工商待接单</view>
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="award-approval-actions">
          <button :disabled="workflowSubmitting" @click="closeAwardApproval">取消</button>
          <button class="submit" :disabled="workflowSubmitting || awardConfigLoading || !awardApprovalNodes.length" @click="submitAwardApproval">
            {{ workflowSubmitting ? '提交中...' : '提交委外下单审批' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">委外AI对话</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>
        <view class="drawer-nav">
          <button :class="modeClass('todo', 'drawer-link')" @click="openTodo">
            <uni-icons type="calendar" size="17" color="#334155" />
            <text>待办中心</text>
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
            <text>历史会话</text>
          </view>
          <view v-if="historyLoading" class="session-empty">正在读取历史...</view>
          <view v-else-if="!localSessions.length" class="session-empty">暂无历史会话</view>
          <template v-else>
            <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
              <text class="session-group-label">{{ group.label }}</text>
              <view
                v-for="item in group.sessions"
                :key="item.sessionId"
                :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'"
                @click="openHistorySession(item)"
              >
                <view class="session-item-main">
                  <text class="session-title">{{ item.title || '委外主管对话' }}</text>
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
          </template>
        </view>
        <view class="drawer-foot">
          <uni-icons type="gear" size="17" color="#64748b" />
          <text>设置</text>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { outsourceAiConversationApi } from '../../../api/purchase/outsourceAiConversation'
import { entrustInquiryApi } from '../../../api/entrust/inquiry'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'
import { AI_ROLE_PROFILES } from '../../../config/aiRoleProfiles'
import { normalizeAiMessage as contractNormalizeMessage, resolveSessionId, resolveSessionState } from '../../../utils/aiConversationContract'
import { AI_ACTION_FALLBACK_MESSAGE, executeAiAction } from '../../../services/aiActionRouter'
import { openAiNotification } from '../../../services/aiNotificationRouter'
import { useRoleAiConversation } from '../../../hooks/useRoleAiConversation'

const toast = useToast()
const sessionId = ref('')
const residentSessionId = ref('')
const currentMode = ref('resident')
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const workflowSubmitting = ref(false)
const initialized = ref(false)
const scrollIntoView = ref('')
const sessionDrawer = ref(null)
const roleQueueSummary = ref(null)
const notificationBell = ref(null)
const approvalPopup = ref(null)
const awardPopup = ref(null)
const awardInteraction = ref(null)
const awardLaunchConfig = ref({})
const awardApproverValues = ref({})
const awardConfigLoading = ref(false)
const awardConfigError = ref('')
const approvalStateData = ref({})
const approvalLoading = ref(false)
const approvalError = ref('')
const selectedApproval = ref(null)
const approvalDetail = ref({})
const approvalComment = ref('')
const approvalDetailLoading = ref(false)
const approvalSubmitting = ref(false)
const traceKeyword = ref('')
const traceRows = ref([])
const traceLoading = ref(false)
const traceError = ref('')
const expandedTraceKey = ref('')
const chatToolsVisible = ref(false)
let queueTimer = null
let queueRefreshing = false

const STORAGE_KEY = 'outsource_ai_conversation_sessions'
const ROLE_PROFILE = AI_ROLE_PROFILES.outsource_manager
const ROLE_LABEL = ROLE_PROFILE.label
const ROLE_TITLE = ROLE_PROFILE.title
const {
  sessions: localSessions,
  historyLoading,
  readCache: readHistoryCache,
  syncHistory: syncSharedHistory,
  upsertSession: sharedUpsertSession,
  removeSession: sharedRemoveSession,
  togglePinned: sharedTogglePinned
} = useRoleAiConversation({ roleKey: ROLE_PROFILE.key, residentSessionId, storageKey: STORAGE_KEY })

const busy = computed(() => loading.value || sending.value || workflowSubmitting.value || approvalSubmitting.value)
const visibleMessages = computed(() => messages.value)
const approvalRows = computed(() => normalizeList(approvalStateData.value.rows || approvalStateData.value.items || approvalStateData.value.tasks))
const approvalTotal = computed(() => Math.max(approvalRows.value.length, Number(approvalStateData.value.total || approvalStateData.value.totalCount || approvalStateData.value.total_count) || 0))
const approvalStatusText = computed(() => approvalRows.value.length
  ? `委外下单审批待处理 ${approvalRows.value.length} / ${approvalTotal.value}`
  : approvalLoading.value ? '委外下单审批正在读取待办...' : '委外下单审批暂无待处理审批')
const approvalDetailEntries = computed(() => detailEntries(approvalDetail.value))
const approvalDetailRows = computed(() => normalizeList(approvalDetail.value.items || approvalDetail.value.rows || approvalDetail.value.details || approvalDetail.value.materials))
const awardApprovalNodes = computed(() => normalizeList(awardLaunchConfig.value.nodes)
  .filter((node) => text(node.nodeType || node.node_type) === 'approval')
  .sort((left, right) => Number(left.nodeOrder || left.node_order || 0) - Number(right.nodeOrder || right.node_order || 0)))
const traceGroups = computed(() => groupOutsourceTraces(traceRows.value))
const traceBlockerCount = computed(() => traceRows.value.filter((row) => row.blocker).length)
const traceLatestStatus = computed(() => firstText(traceRows.value[0]?.flowStatusLabel, traceRows.value[0]?.flowStatus, '-'))
const traceSummaryText = computed(() => {
  if (traceLoading.value && !traceRows.value.length) return '正在同步委外流程'
  if (traceError.value) return '同步失败'
  if (!traceRows.value.length) return '暂无项目'
  return traceBlockerCount.value
    ? `${traceRows.value.length} 个项目，${traceBlockerCount.value} 个需关注`
    : `${traceRows.value.length} 个项目`
})
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const groupedLocalSessions = computed(() => {
  const groups = []
  ;['今天', '昨天', '近七天', '更早'].forEach((label) => {
    const sessions = localSessions.value.filter((item) => dateGroup(item.updatedAt) === label)
    if (sessions.length) groups.push({ label, sessions })
  })
  return groups
})

function modeClass(mode, base = 'mode-tab') {
  const activeMode = currentMode.value === 'resident' ? 'todo' : currentMode.value
  return activeMode === mode ? `${base} active` : base
}

const quickPrompts = [
  { label: '查看项目', prompt: '查看全部委外项目', description: '列出当前可见的全部委外项目', icon: 'list' },
  { label: '查看所有异常', prompt: '有哪些委外异常', description: '列出委外异常记录', icon: 'info' },
  { label: '查看图纸', prompt: '查看零件图纸', description: '查图纸，可在对话中补充模号或零件号', icon: 'image' }
]
const suggestedPromptGroups = [
  {
    title: '项目对话',
    prompts: [
      '问一下青岛韩跃 M250238-P4 这单接不接',
      '催一下青岛韩跃确认交期',
      '查一下 M250238-P4 的采购状态',
      '跟进 PO202607080001 的到货进度',
      '汇总 M250238 五金供应商的跟单风险'
    ]
  },
  {
    title: '通用对话',
    prompts: [
      '看一下今天有哪些待接单供应商',
      '帮我整理需要催单的订单',
      '查询库存是否满足 M250238-P4',
      '说明一下待接单和催单中的区别',
      '汇总采购异常和下一步建议'
    ]
  }
]
function getRecord(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function getArray(value) {
  return Array.isArray(value) ? value : []
}

function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.tasks)) return value.tasks
  return []
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim()
  }
  return ''
}

function text(value, fallback = '') {
  const result = value === undefined || value === null ? '' : String(value).trim()
  return result || fallback
}

function displayValue(value, fallback = '-') {
  if (value === undefined || value === null || value === '') return fallback
  return String(value)
}

function normalizeMessage(raw = {}) {
  const normalized = contractNormalizeMessage(raw)
  const record = getRecord(normalized) || {}
  const role = text(record.role || 'assistant')
  const content = text(record.content)
  return {
    ...record,
    role: role === 'human' ? 'user' : role,
    content,
    createdAt: record.createdAt || record.created_at || record.time || new Date().toISOString(),
    uiActions: normalizeUiActions(record),
    widgets: normalizeWidgets(record),
    interaction: normalizeInteraction(record)
  }
}

function normalizeUiActions(message = {}) {
  return getArray(message.uiActions || message.ui_actions || message.actions)
    .map((action, index) => {
      const record = getRecord(action)
      if (!record) return null
      const payload = getRecord(record.payload) || {}
      return {
        ...record,
        id: text(record.id || record.key, `action-${index}`),
        title: text(record.title || record.label || record.name),
        label: text(record.label || record.title || record.name),
        description: text(record.description || record.desc || record.summary),
        actionType: text(record.actionType || record.action_type || record.type),
        prompt: text(record.prompt || record.question || record.content || payload.prompt || payload.question || payload.content),
        riskLevel: text(record.riskLevel || record.risk_level || 'low'),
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
    actionType: text(raw.actionType || raw.action_type || raw.type),
    riskLevel: text(raw.riskLevel || raw.risk_level || 'low'),
    submitLabel: raw.submitLabel || raw.submit_label,
    summaryItems: getArray(raw.summaryItems || raw.summary_items),
    previewRows: getArray(raw.previewRows || raw.preview_rows),
    tableColumns: getArray(raw.tableColumns || raw.table_columns),
    options: getArray(raw.options),
    values: getRecord(raw.values) || getRecord(raw.draftData) || getRecord(raw.draft_data) || {}
  }
}

function normalizeWidgets(message = {}) {
  return getArray(message.widgets || message.messageWidgets || message.message_widgets || message.dataWidgets || message.data_widgets)
    .map((widget, index) => {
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
        id: text(record.id || record.key, `${record.type || 'widget'}-${index}`),
        type: text(record.type || record.widgetType || record.widget_type),
        title: text(record.title || record.name),
        subtitle: text(record.subtitle || record.description),
        message: text(record.message || record.summary),
        badges: getArray(record.badges || record.tags).map((item) => text(item)).filter(Boolean),
        stats: getArray(record.stats || record.metrics)
          .map((stat) => {
            const item = getRecord(stat)
            return item ? { label: text(item.label || item.name || item.key), value: item.value } : null
          })
          .filter(Boolean),
        sections: sections.map(normalizeSection).filter(Boolean)
      }
    })
    .filter(Boolean)
}

function normalizeSection(section = {}) {
  const record = getRecord(section)
  if (!record) return null
  return {
    ...record,
    title: text(record.title || record.name || record.label, '明细'),
    meta: text(record.meta || record.subtitle),
    total: record.total || getArray(record.rows).length,
    rows: getArray(record.rows),
    columns: getArray(record.columns || record.tableColumns || record.table_columns)
  }
}

function applySession(res = {}) {
  const data = res.data || {}
  const state = resolveSessionState(res)
  const rawMessages = getArray(state.messages || data.messages || data.data?.messages)
  messages.value = rawMessages.map(normalizeMessage)
  const resolvedId = resolveSessionId(res)
  if (currentMode.value === 'resident') {
    residentSessionId.value = resolvedId || residentSessionId.value
  } else {
    sessionId.value = resolvedId || sessionId.value
  }
  scrollBottom()
}

function approvalKey(row = {}) {
  return firstText(row.requestId, row.request_id, row.taskId, row.task_id, row.id, row.businessNo, JSON.stringify(row))
}

function approvalNo(row = {}) {
  return firstText(row.requestNo, row.request_no, row.businessNo, row.business_no, row.orderNo, row.order_no, row.title, '待审批单据')
}

function approvalTitle(row = {}) {
  return firstText(row.title, row.summary, row.description, row.businessTypeLabel, row.businessType, '委外下单审批')
}

function applyApprovalResponse(response = {}) {
  const data = getRecord(response.data) || {}
  const payload = getRecord(data.data) || {}
  const state = getRecord(response.state || data.state) || {}
  const approval = getRecord(
    data.approvalState || data.approval_state ||
    payload.approvalState || payload.approval_state ||
    state.approvalState || state.approval_state
  )
  if (approval) approvalStateData.value = approval
  const detail = getRecord(data.detail || data.detailWidget || payload.detail || payload.detailWidget || state.detail)
  if (detail) approvalDetail.value = detail
}

function detailEntries(detail = {}) {
  const labels = {
    requestNo: '申请单号', request_no: '申请单号', orderNo: '订单号', order_no: '订单号',
    moldNo: '模号', mold_no: '模号', supplierName: '加工商', supplier_name: '加工商',
    status: '状态', totalAmount: '总金额', total_amount: '总金额',
    expectedDate: '期望交期', expected_date: '期望交期'
  }
  return Object.entries(getRecord(detail) || {})
    .filter(([key, value]) => value !== undefined && value !== null && value !== '' && typeof value !== 'object' && !['id', 'requestId', 'request_id', 'taskId', 'task_id'].includes(key))
    .slice(0, 12)
    .map(([key, value]) => ({ key, label: labels[key] || key, value: String(value) }))
}

function approvalDetailRowText(row) {
  if (typeof row !== 'object' || row === null) return String(row ?? '-')
  return Object.entries(row)
    .filter(([, value]) => value !== undefined && value !== null && typeof value !== 'object')
    .slice(0, 5)
    .map(([key, value]) => `${key}: ${value}`)
    .join(' · ') || '-'
}

function normalizeOutsourceTrace(raw = {}, index = 0) {
  const row = getRecord(raw) || {}
  const events = normalizeList(row.events).map((item) => {
    const event = getRecord(item) || {}
    return {
      step: firstText(event.step),
      label: firstText(event.label),
      content: firstText(event.content),
      occurredAt: firstText(event.occurredAt, event.occurred_at),
      isBlocker: Boolean(event.isBlocker ?? event.is_blocker)
    }
  })
  return {
    ...row,
    traceKey: firstText(row.traceKey, row.trace_key, `outsource-trace-${index}`),
    projectId: row.projectId ?? row.project_id,
    projectNo: firstText(row.projectNo, row.project_no, '未关联项目'),
    projectName: firstText(row.projectName, row.project_name),
    moldNo: firstText(row.moldNo, row.mold_no, '未关联模号'),
    projectStatus: firstText(row.projectStatus, row.project_status),
    flowStatus: firstText(row.flowStatus, row.flow_status),
    flowStatusLabel: firstText(row.flowStatusLabel, row.flow_status_label),
    orderNo: firstText(row.orderNo, row.order_no),
    inquiryId: row.inquiryId ?? row.inquiry_id,
    orchestrationStageLabel: firstText(row.orchestrationStageLabel, row.orchestration_stage_label),
    orchestrationStatusLabel: firstText(row.orchestrationStatusLabel, row.orchestration_status_label),
    nextAction: firstText(row.nextAction, row.next_action),
    blocker: firstText(row.blocker, row.orchestrationError, row.orchestration_error),
    updatedAt: firstText(row.updatedAt, row.updated_at),
    events
  }
}

function groupOutsourceTraces(rows = []) {
  const groups = new Map()
  rows.forEach((row) => {
    const moldNo = firstText(row.moldNo, '未关联模号')
    const key = moldNo.toLowerCase()
    if (!groups.has(key)) groups.set(key, { key, moldNo, rows: [] })
    groups.get(key).rows.push(row)
  })
  return Array.from(groups.values())
}

function formatTraceTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).replace('T', ' ').slice(0, 16)
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function messageWidgets(message) {
  return getArray(message.widgets)
}

function messageActions(message) {
  return getArray(message.uiActions)
}

function messageKey(message, index) {
  return message.id || `${message.role}-${message.createdAt || index}-${index}`
}

function widgetTypeClass(widget = {}) {
  return widget.type ? `widget-type-${String(widget.type).replace(/[^a-zA-Z0-9_-]/g, '-')}` : ''
}

function widgetTitle(widget = {}) {
  return widget.title || widget.name || '委外查询结果'
}

function widgetSubtitle(widget = {}) {
  return widget.subtitle || widget.description || ''
}

function widgetBadges(widget = {}) {
  return getArray(widget.badges || widget.tags)
}

function widgetStats(widget = {}) {
  return getArray(widget.stats || widget.metrics)
}

function widgetMessage(widget = {}) {
  return widget.message || widget.summary || ''
}

function widgetSections(widget = {}) {
  return getArray(widget.sections)
}

function sectionRows(section = {}) {
  return getArray(section.rows)
}

function sectionColumns(section = {}) {
  const row = sectionRows(section)[0] || {}
  const explicit = getArray(section.columns)
    .map((column) => normalizeColumn(column))
    .filter(Boolean)
  if (explicit.length) return explicit.slice(0, 8)
  const preferred = ['projectNo', 'moldNo', 'orderNo', 'batchNo', 'partName', 'supplierName', 'statusLabel', 'status', 'outsourceTypeLabel', 'deliveryDate', 'quantity']
  const keys = preferred.filter((key) => Object.prototype.hasOwnProperty.call(row, key))
  Object.keys(row).forEach((key) => {
    if (!keys.includes(key) && keys.length < 8) keys.push(key)
  })
  return keys.map((key) => ({ key, label: columnLabel(key) }))
}

function normalizeColumn(column) {
  const record = getRecord(column)
  if (!record) return null
  const key = text(record.key || record.prop || record.field || record.name)
  if (!key) return null
  return { key, label: text(record.label || record.title || key) }
}

function columnLabel(key) {
  const labels = {
    projectNo: '项目号',
    project_no: '项目号',
    moldNo: '模具号',
    mold_no: '模具号',
    orderNo: '工单号',
    order_no: '工单号',
    batchNo: '批次号',
    batch_no: '批次号',
    partName: '零件',
    part_name: '零件',
    supplierName: '加工商',
    supplier_name: '加工商',
    statusLabel: '状态',
    status: '状态',
    outsourceTypeLabel: '委外类型',
    deliveryDate: '交期',
    quantity: '数量'
  }
  return labels[key] || key
}

function tableStyle(section) {
  return `width:${Math.max(sectionColumns(section).length * 170, 680)}rpx`
}

function rowStyle(section) {
  return `grid-template-columns:repeat(${Math.max(sectionColumns(section).length, 1)}, minmax(150rpx, 1fr))`
}

function cellText(value, key = '') {
  if (Array.isArray(value)) return value.join('、') || '-'
  if (getRecord(value)) return value.label || value.name || JSON.stringify(value)
  if (String(key).toLowerCase().includes('date') && typeof value === 'string') return value.slice(0, 10)
  return displayValue(value)
}

function interactionSummary(interaction = {}) {
  const explicit = getArray(interaction.summaryItems)
  if (explicit.length) return explicit
  const values = getRecord(interaction.values) || {}
  return Object.keys(values).slice(0, 6).map((key) => ({ label: columnLabel(key), value: values[key] }))
}

function interactionRows(interaction = {}) {
  return getArray(interaction.previewRows).slice(0, 5)
}

function interactionColumns(interaction = {}) {
  const fakeSection = {
    rows: interactionRows(interaction),
    columns: getArray(interaction.tableColumns)
  }
  return sectionColumns(fakeSection)
}

function interactionTableStyle(interaction) {
  return `width:${Math.max(interactionColumns(interaction).length * 170, 680)}rpx`
}

function interactionRowStyle(interaction) {
  return `grid-template-columns:repeat(${Math.max(interactionColumns(interaction).length, 1)}, minmax(150rpx, 1fr))`
}

function interactionOptions(interaction = {}) {
  return getArray(interaction.options)
}

function canSubmitInteraction(interaction = {}) {
  const actionType = text(interaction.actionType || interaction.action_type)
  return ['scheduling.outsource.select', 'scheduling.outsource.confirm'].includes(actionType)
}

function isAwardInteraction(interaction = {}) {
  return text(interaction.actionType || interaction.action_type) === 'outsource.award.confirm'
}

function awardInteractionValues() {
  return getRecord(awardInteraction.value?.values) || {}
}

function awardValue(key) {
  const values = awardInteractionValues()
  const snakeKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
  return values[key] ?? values[snakeKey] ?? ''
}

function unwrapAwardLaunchConfig(response = {}) {
  let current = getRecord(response)
  for (let index = 0; index < 4 && current; index += 1) {
    if (Array.isArray(current.nodes)) return current
    current = getRecord(current.data)
  }
  return {}
}

function awardNodeCode(node = {}) {
  return text(node.nodeCode || node.node_code)
}

function awardNodeName(node = {}) {
  return text(node.nodeName || node.node_name, '审批节点')
}

function awardCandidateUsers(node = {}) {
  const users = []
  const seen = new Set()
  const addUser = (candidate = {}, roleName = '') => {
    const value = text(candidate.userId || candidate.user_id)
    if (!/^\d+$/.test(value) || seen.has(value)) return
    seen.add(value)
    users.push({
      value,
      label: text(candidate.nickName || candidate.nick_name || candidate.userName || candidate.user_name, value),
      roleName: text(roleName || candidate.roleName || candidate.role_name),
      deptName: text(candidate.deptName || candidate.dept_name),
      postNames: getArray(candidate.postNames || candidate.post_names).map((item) => text(item)).filter(Boolean)
    })
  }
  getArray(node.candidateUsers || node.candidate_users).forEach((candidate) => addUser(candidate))
  getArray(node.roles).forEach((role) => {
    const roleName = text(role.roleName || role.role_name)
    getArray(role.candidateUsers || role.candidate_users).forEach((candidate) => addUser(candidate, roleName))
  })
  return users
}

function awardNodeSelectable(node = {}) {
  const selectionMode = text(node.selectionMode || node.selection_mode, 'role_auto')
  const allowOverride = node.allowSubmitterOverride === true || node.allow_submitter_override === true
  const approverType = text(node.approverType || node.approver_type)
  return selectionMode === 'role_user_select' || ((allowOverride || approverType === 'role') && awardCandidateUsers(node).length > 0)
}

function awardNodeRequiresUser(node = {}) {
  const selectionMode = text(node.selectionMode || node.selection_mode, 'role_auto')
  return selectionMode === 'role_user_select' || node.allowSubmitterOverride === true || node.allow_submitter_override === true
}

function awardCandidateNames(node = {}) {
  return awardCandidateUsers(node).map((candidate) => candidate.label)
}

function selectedAwardCandidate(node = {}) {
  const selectedId = text(awardApproverValues.value[awardNodeCode(node)])
  return awardCandidateUsers(node).find((candidate) => candidate.value === selectedId) || null
}

function selectedAwardCandidateLabel(node = {}) {
  return selectedAwardCandidate(node)?.label || '请选择审批人'
}

function awardCandidateIndex(node = {}) {
  const candidates = awardCandidateUsers(node)
  const selectedId = text(awardApproverValues.value[awardNodeCode(node)])
  return Math.max(candidates.findIndex((candidate) => candidate.value === selectedId), 0)
}

function selectAwardCandidate(node = {}, event = {}) {
  const candidate = awardCandidateUsers(node)[Number(event.detail?.value || 0)]
  if (!candidate) return
  awardApproverValues.value = { ...awardApproverValues.value, [awardNodeCode(node)]: candidate.value }
  awardConfigError.value = ''
}

function awardCandidateMeta(candidate) {
  if (!candidate) return ''
  return Array.from(new Set([candidate.deptName, ...candidate.postNames, candidate.roleName].filter(Boolean))).join(' / ')
}

async function openAwardApproval(interaction = {}) {
  if (workflowSubmitting.value) return
  awardInteraction.value = interaction
  awardLaunchConfig.value = {}
  awardApproverValues.value = {}
  awardConfigError.value = ''
  awardPopup.value?.open('bottom')
  awardConfigLoading.value = true
  try {
    const response = await entrustInquiryApi.launchConfig('outsource_order_approval')
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '审批流程配置读取失败')
    const config = unwrapAwardLaunchConfig(response)
    const nodes = normalizeList(config.nodes).filter((node) => text(node.nodeType || node.node_type) === 'approval')
    if (!nodes.length) throw new Error('未读取到委外下单审批节点，请检查流程配置')
    awardLaunchConfig.value = config
    awardApproverValues.value = nodes.reduce((result, node) => {
      const firstCandidate = awardCandidateUsers(node)[0]
      if (firstCandidate) result[awardNodeCode(node)] = firstCandidate.value
      return result
    }, {})
  } catch (error) {
    awardConfigError.value = error?.message || '审批流程配置读取失败'
  } finally {
    awardConfigLoading.value = false
  }
}

function closeAwardApproval() {
  if (workflowSubmitting.value) return
  awardPopup.value?.close()
}

async function submitAwardApproval() {
  if (workflowSubmitting.value || !awardInteraction.value) return
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) {
    toast.showErrorToast('当前会话未加载，请刷新后重试')
    return
  }
  const missingNode = awardApprovalNodes.value.find((node) => awardNodeRequiresUser(node) && !awardApproverValues.value[awardNodeCode(node)])
  if (missingNode) {
    awardConfigError.value = `请先选择${awardNodeName(missingNode)}人员`
    return
  }
  const approverOverrides = awardApprovalNodes.value
    .filter(awardNodeSelectable)
    .map((node) => ({
      nodeCode: awardNodeCode(node),
      userIds: [Number(awardApproverValues.value[awardNodeCode(node)])].filter(Number.isFinite),
      roleIds: []
    }))
    .filter((item) => item.nodeCode && item.userIds.length)
  workflowSubmitting.value = true
  try {
    const response = await outsourceAiConversationApi.confirmOutsourceAward(id, {
      ...awardInteractionValues(),
      confirm: true,
      approverOverrides
    })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '委外下单审批提交失败')
    applySession(response)
    awardPopup.value?.close()
    awardInteraction.value = null
    toast.showSuccessToast('已提交委外下单审批')
    scrollBottom()
  } catch (error) {
    awardConfigError.value = error?.message || '委外下单审批提交失败'
  } finally {
    workflowSubmitting.value = false
  }
}

function riskClass(level = '') {
  const risk = text(level, 'low')
  return risk ? `risk-${risk}` : ''
}

function riskLabel(level = '') {
  if (level === 'high') return '高风险'
  if (level === 'medium') return '需确认'
  return '低风险'
}

function canRunUiAction() {
  return true
}

async function handleUiAction(action = {}) {
  if (busy.value) return
  const result = await executeAiAction({ roleKey: ROLE_PROFILE.key, sessionId: currentMode.value === 'resident' ? residentSessionId.value : sessionId.value, action, sendPrompt: sendQuickPrompt })
  if (!result.handled) (result.error ? toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE) : toast.showToast(AI_ACTION_FALLBACK_MESSAGE))
}

function fillPrompt(prompt) {
  inputText.value = text(prompt)
  scrollBottom()
}

async function ensureChatSession(title = '委外主管对话') {
  if (currentMode.value === 'chat' && sessionId.value) return sessionId.value
  const res = await outsourceAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '创建委外 AI 对话失败')
    return ''
  }
  const id = resolveSessionId(res)
  if (!id) {
    toast.showErrorToast('创建会话成功，但响应缺少 session_id')
    return ''
  }
  currentMode.value = 'chat'
  sessionId.value = id
  return id
}

async function ensureResidentSession() {
  if (residentSessionId.value) return residentSessionId.value
  const res = await loadResidentSession()
  if (res) return residentSessionId.value
  return ''
}

async function loadResidentSession() {
  const res = await outsourceAiConversationApi.getResidentSession()
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载委外 AI 对话失败')
    return false
  }
  applySession(res)
  return true
}

async function loadRoleQueueSummary() {
  const res = await outsourceAiConversationApi.getRoleQueueSummary()
  if (res.code === API_CODE_SUCCESS) {
    roleQueueSummary.value = res.data || {}
  }
}

async function loadApprovalInbox() {
  if (approvalLoading.value) return
  approvalLoading.value = true
  approvalError.value = ''
  try {
    const id = await ensureResidentSession()
    if (!id) throw new Error('委外主管会话未加载完成')
    const res = await outsourceAiConversationApi.bootstrapApproval(id)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '读取审批待办失败')
    applyApprovalResponse(res)
  } catch (error) {
    approvalError.value = error?.message || '读取审批待办失败'
  } finally {
    approvalLoading.value = false
  }
}

async function openApprovalDetail(row = {}) {
  const requestId = firstText(row.requestId, row.request_id, row.payload?.requestId, row.payload?.request_id)
  if (!requestId) {
    toast.showErrorToast('该待办缺少审批单据标识')
    return
  }
  selectedApproval.value = row
  approvalDetail.value = {}
  approvalComment.value = ''
  approvalDetailLoading.value = true
  approvalPopup.value?.open('bottom')
  try {
    const id = await ensureResidentSession()
    const res = await outsourceAiConversationApi.openApprovalDetail(id, {
      requestId,
      instanceId: row.instanceId || row.instance_id,
      taskId: row.taskId || row.task_id,
      sourceMode: row.sourceMode || row.source_mode,
      businessType: row.businessType || row.business_type,
      processCode: row.processCode || row.process_code
    })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '读取审批详情失败')
    applyApprovalResponse(res)
  } catch (error) {
    toast.showErrorToast(error?.message || '读取审批详情失败')
  } finally {
    approvalDetailLoading.value = false
  }
}

function closeApprovalDetail() {
  approvalPopup.value?.close()
}

async function submitApproval(action) {
  if (!selectedApproval.value || approvalSubmitting.value) return
  if (action === 'reject' && !approvalComment.value.trim()) {
    toast.showErrorToast('驳回时请填写审批意见')
    return
  }
  approvalSubmitting.value = true
  try {
    const row = selectedApproval.value
    const id = await ensureResidentSession()
    const res = await outsourceAiConversationApi.submitApprovalAction(id, {
      action,
      requestId: firstText(row.requestId, row.request_id),
      taskId: firstText(row.taskId, row.task_id),
      sourceMode: firstText(row.sourceMode, row.source_mode),
      comment: approvalComment.value.trim() || undefined,
      approvalVersion: firstText(approvalDetail.value.approvalVersion, approvalDetail.value.approval_version, row.approvalVersion, row.approval_version),
      idempotencyKey: `outsource-manager-${firstText(row.requestId, row.request_id)}-${action}-${Date.now()}`
    })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '提交审批失败')
    toast.showSuccessToast(action === 'approve' ? '审批已提交' : '驳回已提交')
    closeApprovalDetail()
    await loadApprovalInbox()
  } catch (error) {
    toast.showErrorToast(error?.message || '提交审批失败')
  } finally {
    approvalSubmitting.value = false
  }
}

async function loadOrderCenter() {
  if (traceLoading.value) return
  traceLoading.value = true
  traceError.value = ''
  try {
    const res = await outsourceAiConversationApi.listOutsourceFlowTraces({
      q: traceKeyword.value.trim(),
      limit: 80
    })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '委外流程追踪加载失败')
    traceRows.value = normalizeList(res.data).map(normalizeOutsourceTrace)
    if (!traceRows.value.some((row) => row.traceKey === expandedTraceKey.value)) {
      expandedTraceKey.value = traceRows.value[0]?.traceKey || ''
    }
  } catch (error) {
    traceRows.value = []
    expandedTraceKey.value = ''
    traceError.value = error?.message || '委外流程追踪加载失败'
  } finally {
    traceLoading.value = false
  }
}

async function openOrderCenter() {
  closeSessionDrawer()
  stopPolling()
  currentMode.value = 'orderCenter'
  await loadOrderCenter()
}

async function openTodo() {
  await openResidentSession()
}

function toggleTrace(row = {}) {
  expandedTraceKey.value = expandedTraceKey.value === row.traceKey ? '' : row.traceKey
}

async function refreshResidentTodo() {
  currentMode.value = 'resident'
  closeSessionDrawer()
  loading.value = true
  try {
    const loaded = await loadResidentSession()
    if (loaded) await loadApprovalInbox()
  } finally {
    loading.value = false
  }
}

async function loadCurrentSession() {
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) return false
  const res = await outsourceAiConversationApi.getSession(id)
  if (res.code !== API_CODE_SUCCESS) {
    if (res.code === 404 || String(res.message || '').includes('SESSION_NOT_FOUND')) removeLocalSession(id)
    toast.showErrorToast(res.message || '加载会话失败')
    return false
  }
  applySession(res)
  return true
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || busy.value) return
  const optimisticMessage = normalizeMessage({ role: 'user', content, createdAt: new Date().toISOString() })
  const shouldReset = currentMode.value !== 'chat' || !sessionId.value
  sending.value = true
  inputText.value = ''
  messages.value = shouldReset ? [optimisticMessage] : [...messages.value, optimisticMessage]
  scrollBottom()
  try {
    const id = await ensureChatSession(content.slice(0, 30) || '委外主管对话')
    if (!id) { inputText.value = content; return }
    const res = await outsourceAiConversationApi.sendMessage(id, content, [])
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || 'AI 回复失败')
      inputText.value = content
      return
    }
    await loadCurrentSession()
    upsertLocalSession({ sessionId: id, title: content.slice(0, 30) || '委外主管对话', updatedAt: new Date().toISOString() })
  } catch (error) {
    inputText.value = content
    toast.showErrorToast(error?.message || '发送委外 AI 消息失败')
  } finally {
    sending.value = false
  }
}

async function sendQuickPrompt(prompt) {
  const content = text(prompt)
  if (!content || busy.value) return
  inputText.value = content
  await sendMessage()
}

function fillSuggestedPrompt(prompt) {
  inputText.value = text(prompt)
  chatToolsVisible.value = false
}

function fillToolPrompt(prompt) {
  inputText.value = text(prompt)
  chatToolsVisible.value = false
}

async function submitInteraction(interaction, selectedValue = true) {
  if (!canSubmitInteraction(interaction) || workflowSubmitting.value) return
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) return
  workflowSubmitting.value = true
  try {
    const payload = {
      ...(getRecord(interaction.values) || {}),
      actionType: interaction.actionType,
      selectedValue,
      value: selectedValue,
      confirmed: selectedValue === true || selectedValue === 'confirm' || String(interaction.actionType || '').endsWith('.confirm')
    }
    const res = await outsourceAiConversationApi.submitSchedulingAction(id, payload)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '委外交互提交失败')
      return
    }
    applySession(res)
    toast.showSuccessToast('已提交')
  } finally {
    workflowSubmitting.value = false
  }
}

function openSessionDrawer() {
  sessionDrawer.value?.open('left')
  loadLocalSessions()
}

function closeSessionDrawer() {
  sessionDrawer.value?.close()
}

function startNewChat() {
  stopPolling()
  currentMode.value = 'chat'
  sessionId.value = ''
  messages.value = []
  inputText.value = ''
  chatToolsVisible.value = false
  roleQueueSummary.value = null
  closeSessionDrawer()
}

async function openResidentSession() {
  await refreshResidentTodo()
  startPolling()
}

async function openHistorySession(item) {
  if (!item.sessionId) return
  stopPolling()
  currentMode.value = 'chat'
  sessionId.value = item.sessionId
  closeSessionDrawer()
  loading.value = true
  try {
    const loaded = await loadCurrentSession()
    if (loaded) {
      await outsourceAiConversationApi.markSessionRead(item.sessionId)
      upsertLocalSession({ ...item, updatedAt: new Date().toISOString() })
    }
  } finally {
    loading.value = false
  }
}

async function deleteHistorySession(item) {
  if (!item.sessionId) return
  const res = await outsourceAiConversationApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS && !String(res.message || '').includes('SESSION_NOT_FOUND')) {
    toast.showErrorToast(res.message || '删除会话失败')
    return
  }
  removeLocalSession(item.sessionId)
  if (currentMode.value === 'chat' && sessionId.value === item.sessionId) startNewChat()
}

async function loadLocalSessions() {
  readHistoryCache()
  await syncSidebarSummaries()
}

async function archiveHistorySession(item) {
  const response = await outsourceAiConversationApi.archiveSession(item.sessionId, !item.archived)
  if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '归档会话失败'); return }
  await syncSidebarSummaries()
}
function togglePinnedSession(item) { sharedTogglePinned(item.sessionId) }

async function syncSidebarSummaries() {
  await syncSharedHistory()
}

async function openOutsourceTask(task) {
  const type = task.taskType
  if (type === 'approval_todo') return handleUiAction({ actionType: 'procurement.approval_inbox.open', payload: task.payload })
  if (type === 'outsource_material_supply_task') return handleUiAction({ actionType: 'outsource.material_ship.open', payload: task.payload })
  if (type === 'outsource_exception') return handleUiAction({ actionType: 'outsource.exception.open', payload: task.payload })
  if (type === 'outsource_confirmation') return handleUiAction({ actionType: 'outsource.inquiry.open', payload: task.payload })
  return handleUiAction({ actionType: 'outsource.project.open', payload: task.payload })
}

function taskTypeLabel(task) {
  return ({ approval_todo: '委外审批', outsource_confirmation: '委外确认', outsource_material_supply_task: '委外发料', outsource_exception: '委外异常', outsource_followup: '委外跟进' })[task.taskType] || '委外待办'
}

async function handleNotificationOpen(notification, complete) {
  const result = await openAiNotification(notification, { roleKey: ROLE_PROFILE.key, sendPrompt: sendQuickPrompt })
  if (!result.handled) (result.error ? toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE) : toast.showToast(AI_ACTION_FALLBACK_MESSAGE))
  await complete?.(result.handled)
}

function startPolling() {
  stopPolling()
  if (currentMode.value === 'resident') queueTimer = setInterval(async () => {
    if (queueRefreshing) return
    queueRefreshing = true
    try { await loadApprovalInbox() } finally { queueRefreshing = false }
  }, 15000)
}

function stopPolling() {
  if (queueTimer) clearInterval(queueTimer)
  queueTimer = null
}

function upsertLocalSession(session) {
  sharedUpsertSession({ ...session, roleLabel: ROLE_LABEL, roleTitle: ROLE_TITLE })
}

function removeLocalSession(id) {
  sharedRemoveSession(id)
}

function dateGroup(value) {
  const time = value ? new Date(value).getTime() : 0
  if (!time) return '更早'
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (time >= startToday) return '今天'
  if (time >= startToday - 86400000) return '昨天'
  if (time >= startToday - 7 * 86400000) return '近七天'
  return '更早'
}

function formatRelativeTime(value) {
  const time = value ? new Date(value).getTime() : 0
  if (!time) return '-'
  const diff = Date.now() - time
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
  return formatTime(value).slice(0, 10)
}

function formatTime(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  const pad = (num) => String(num).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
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
  const ok = await authGuard([
    'ai:procurementConversation:outsourceManager',
    'entrust:project:list',
    'system:outsourceOrder:list',
    'system:outsourceBatch:list',
    'entrust:inquiry:list'
  ])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await refreshResidentTodo()
  await syncSidebarSummaries()
  startPolling()
}

onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'resident') {
    refreshResidentTodo()
  } else if (currentMode.value === 'orderCenter') {
    loadOrderCenter()
  } else if (sessionId.value) {
    loadCurrentSession()
  }
  syncSidebarSummaries()
  notificationBell.value?.refresh?.()
  startPolling()
})
onHide(stopPolling)
onUnload(stopPolling)
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top)); min-height:0; background:#eef2f7; display:flex; flex-direction:column; overflow:hidden; }
.chat-head { flex:0 0 auto; gap:12rpx; padding:20rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:6rpx; font-size:23rpx; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.icon-btn { width:64rpx; height:64rpx; min-height:64rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.menu-btn { width:58rpx; height:58rpx; min-height:58rpx; margin-left:-6rpx; border-radius:14rpx; background:transparent; }
.mode-tabs { position:relative; z-index:29; flex:0 0 auto; padding:14rpx 20rpx; background:#eef3f9; border-bottom:1rpx solid #dbe4ef; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10rpx; }
.mode-tab { min-width:0; height:70rpx; min-height:70rpx; margin:0; padding:0 8rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.mode-tab text { min-width:0; color:#334155; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mode-tab.active { background:#dde7f3; }
.message-scroll { flex:1 1 0; height:0; min-height:0; box-sizing:border-box; }
.message-content-inner { min-height:100%; padding:28rpx 0 24rpx; box-sizing:border-box; }
.hero-panel,.todo-panel,.workbench-note { margin:0 24rpx 22rpx; padding:20rpx; border:1rpx solid #d9e2ef; border-radius:16rpx; background:#fff; box-shadow:0 10rpx 26rpx rgba(15,23,42,.05); box-sizing:border-box; }
.new-chat-home { min-height:calc(100vh - 190rpx); padding:0 24rpx 40rpx; box-sizing:border-box; }
.new-chat-topbar { padding:2rpx 2rpx 22rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.new-chat-topbar text:first-child { color:#0f172a; font-size:29rpx; font-weight:900; }
.new-chat-topbar text:last-child { color:#64748b; font-size:19rpx; text-align:right; }
.new-chat-center { padding-top:52rpx; display:grid; gap:26rpx; }
.new-chat-greeting { display:block; color:#0f172a; font-size:43rpx; line-height:1.3; font-weight:900; text-align:center; }
.suggestion-panel { display:grid; gap:10rpx; }
.suggestion-group { display:flex; flex-wrap:wrap; justify-content:center; gap:10rpx; }
.suggestion-group button { width:auto; min-height:56rpx; margin:0; padding:8rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#fff; color:#475569; font-size:20rpx; line-height:1.35; }
.suggestion-group button[disabled] { color:#94a3b8; background:#f1f5f9; opacity:1; }
.new-chat-composer { position:relative; min-height:190rpx; padding:22rpx; border:1rpx solid #d9e2ef; border-radius:20rpx; background:#fff; box-shadow:0 14rpx 38rpx rgba(15,23,42,.08); box-sizing:border-box; }
.new-chat-input { width:100%; min-height:82rpx; max-height:260rpx; padding:0; border:0; background:transparent; color:#0f172a; font-size:27rpx; line-height:1.5; box-sizing:border-box; }
.new-chat-input-placeholder { color:#94a3b8; font-size:25rpx; }
.new-chat-composer-footer { margin-top:16rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.chat-tool-button { width:auto; height:58rpx; min-height:58rpx; margin:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#334155; font-size:22rpx; font-weight:800; display:flex; align-items:center; gap:8rpx; }
.chat-tool-button.active { border-color:#93c5fd; background:#eff6ff; color:#1d4ed8; }
.new-chat-send { flex:0 0 auto; width:62rpx; height:62rpx; min-height:62rpx; margin:0; padding:0; border:0; border-radius:50%; background:#111827; display:flex; align-items:center; justify-content:center; }
.new-chat-send[disabled] { background:#dbe2ea; opacity:1; }
.chat-tools-panel { position:absolute; z-index:5; left:20rpx; right:20rpx; top:calc(100% - 64rpx); padding:16rpx; border:1rpx solid #d9e2ef; border-radius:14rpx; background:#fff; box-shadow:0 18rpx 50rpx rgba(15,23,42,.16); display:grid; gap:10rpx; }
.chat-tools-head { padding:0 4rpx 8rpx; display:flex; align-items:center; justify-content:space-between; }
.chat-tools-head text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.chat-tools-head text:last-child { color:#64748b; font-size:20rpx; }
.chat-tools-panel > button { width:100%; min-height:76rpx; margin:0; padding:12rpx 14rpx; border:1rpx solid #e2e8f0; border-radius:11rpx; background:#f8fafc; text-align:left; display:flex; align-items:center; gap:13rpx; }
.chat-tools-panel > button view { min-width:0; display:grid; gap:3rpx; }
.chat-tools-panel > button text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.chat-tools-panel > button text:last-child { color:#64748b; font-size:19rpx; line-height:1.35; }
.todo-home { padding:22rpx 24rpx 40rpx; }
.todo-home-title { display:block; margin:2rpx 0 28rpx; color:#0f172a; font-size:36rpx; line-height:1.3; font-weight:900; text-align:center; }
.approval-panel { overflow:hidden; border:1rpx solid #d9e2ef; border-radius:16rpx; background:#fff; box-shadow:0 10rpx 26rpx rgba(15,23,42,.04); }
.approval-head { min-height:112rpx; padding:18rpx 20rpx; display:flex; align-items:center; gap:16rpx; box-sizing:border-box; }
.approval-icon { flex:0 0 68rpx; width:68rpx; height:68rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; display:flex; align-items:center; justify-content:center; }
.approval-heading { flex:1; min-width:0; }
.approval-refresh { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; color:#334155; font-size:22rpx; font-weight:800; display:flex; align-items:center; gap:8rpx; }
.approval-empty { min-height:104rpx; margin:0 20rpx 20rpx; padding:18rpx 20rpx; border:1rpx dashed #cbd5e1; border-radius:13rpx; background:#f8fafc; display:flex; align-items:center; gap:16rpx; box-sizing:border-box; }
.approval-empty view { min-width:0; display:grid; gap:5rpx; }
.approval-empty text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.approval-empty text:last-child { color:#64748b; font-size:21rpx; line-height:1.4; }
.approval-empty.error { border-color:#fecaca; background:#fff1f2; }
.approval-empty.error text:first-child,.approval-empty.error text:last-child { color:#dc2626; }
.approval-list { margin:0 20rpx 20rpx; border-top:1rpx solid #e2e8f0; }
.approval-group-title { padding:18rpx 0 14rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.approval-group-title view { min-width:0; display:grid; gap:4rpx; }
.approval-group-title view text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.approval-group-title view text:last-child { color:#64748b; font-size:20rpx; }
.approval-group-title > text { flex:0 0 auto; color:#64748b; font-size:21rpx; font-style:normal; }
.approval-card { width:100%; min-height:70rpx; margin:0 0 10rpx; padding:13rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:11rpx; background:#f8fafc; text-align:left; display:grid; gap:4rpx; box-sizing:border-box; }
.approval-card text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.approval-card text:last-child { color:#64748b; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.hero-topline { display:flex; align-items:center; gap:10rpx; flex-wrap:wrap; }
.hero-topline text { padding:5rpx 12rpx; border-radius:999rpx; background:#eaf2ff; border:1rpx solid #93c5fd; color:#1d4ed8; font-size:20rpx; font-weight:900; }
.hero-title { display:block; margin-top:12rpx; color:#0f172a; font-size:42rpx; line-height:1.22; font-weight:900; }
.hero-desc { display:block; margin-top:10rpx; color:#475569; font-size:24rpx; line-height:1.5; }
.chat-guide { margin-top:22rpx; padding:16rpx 18rpx; border:1rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.chat-guide-icon { flex:0 0 42rpx; width:42rpx; height:42rpx; border-radius:10rpx; background:#dbeafe; display:flex; align-items:center; justify-content:center; }
.chat-guide text { flex:1; min-width:0; color:#0f172a; font-size:23rpx; line-height:1.5; }
.panel-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.panel-title { display:block; color:#0f172a; font-size:27rpx; line-height:1.35; font-weight:900; }
.panel-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.link-btn,.refresh-btn { flex:0 0 auto; height:56rpx; min-height:56rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; color:#334155; font-size:22rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.todo-list { display:grid; gap:12rpx; margin-top:14rpx; }
.todo-item { min-width:0; padding:14rpx 16rpx; border:1rpx solid #e2e8f0; border-radius:13rpx; background:#f8fafc; box-sizing:border-box; text-align:left; }
.todo-list text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-list text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.35; }
.empty-box,.empty-state { padding:26rpx 18rpx; color:#94a3b8; font-size:23rpx; text-align:center; }
.empty-box:empty { display:none; }
.workbench-note text:first-child { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; }
.workbench-note text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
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
.widget-stack,.ui-action-list,.interaction-options { width:100%; margin-top:12rpx; display:grid; gap:10rpx; }
.ai-widget-card,.interaction-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.ai-widget-head,.interaction-head { min-width:0; display:flex; align-items:flex-start; justify-content:space-between; gap:10rpx; }
.interaction-head > view { flex:1; min-width:0; display:grid; gap:4rpx; }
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
.ui-action-chip { padding:12rpx; border:1rpx solid #dbe4ef; border-radius:13rpx; background:#fff; display:flex; align-items:flex-start; gap:10rpx; box-sizing:border-box; }
.ui-action-chip.clickable { background:#eff6ff; border-color:#bfdbfe; }
.ui-action-chip.risk-medium,.interaction-card.risk-medium { border-color:#fed7aa; background:#fff7ed; }
.ui-action-chip.risk-high,.interaction-card.risk-high { border-color:#fecaca; background:#fef2f2; }
.interaction-risk { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; font-weight:900; }
.risk-medium .interaction-risk { background:#ffedd5; color:#c2410c; }
.risk-high .interaction-risk { background:#fee2e2; color:#b91c1c; }
.interaction-summary { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
.interaction-summary view { min-width:0; padding:10rpx; border-radius:10rpx; background:#f8fafc; border:1rpx solid #e2e8f0; }
.interaction-summary text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.interaction-summary text:first-child { color:#64748b; font-size:19rpx; }
.interaction-summary text:last-child { margin-top:3rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.interaction-options button { width:100%; margin:0; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; box-sizing:border-box; text-align:left; }
.interaction-options text:first-child { display:block; color:#0f172a; font-size:22rpx; font-weight:900; }
.interaction-options text:last-child { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; line-height:1.35; }
.card-actions { display:flex; justify-content:flex-end; gap:10rpx; }
.primary-action { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:0; border-radius:12rpx; background:#2563eb; color:#fff; font-size:22rpx; font-weight:900; }
.primary-action[disabled],.interaction-options button[disabled] { background:#e5e7eb; color:#94a3b8; border-color:#e5e7eb; opacity:1; }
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
.quick-actions { margin-top:18rpx; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10rpx; }
.quick-actions button { min-width:0; min-height:66rpx; margin:0; padding:8rpx; border:2rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; color:#1d4ed8; font-size:21rpx; font-weight:800; line-height:1.35; }
.todo-open { width:auto; min-height:54rpx; margin:12rpx 0 0 auto; padding:0 16rpx; border:0; border-radius:10rpx; background:#2563eb; color:#fff; font-size:22rpx; font-weight:800; }
.order-center-page { padding:0 24rpx 40rpx; }
.order-center-search { min-height:78rpx; margin-bottom:16rpx; padding:0 12rpx 0 18rpx; border:1rpx solid #d9e2ef; border-radius:14rpx; background:#fff; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.order-center-search input { flex:1; min-width:0; height:68rpx; color:#0f172a; font-size:23rpx; }
.order-center-search button { flex:0 0 auto; height:54rpx; min-height:54rpx; margin:0; padding:0 20rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:22rpx; font-weight:900; }
.trace-panel { padding:20rpx; border:1rpx solid #d9e2ef; border-radius:16rpx; background:#fff; box-shadow:0 10rpx 26rpx rgba(15,23,42,.04); box-sizing:border-box; }
.trace-panel-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.trace-panel-head > view { flex:1; min-width:0; }
.trace-refresh { flex:0 0 auto; height:56rpx; min-height:56rpx; margin:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#334155; font-size:21rpx; font-weight:900; display:flex; align-items:center; gap:7rpx; }
.trace-metrics { margin-top:18rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.trace-metrics view { min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:grid; gap:5rpx; }
.trace-metrics text:first-child { color:#64748b; font-size:20rpx; }
.trace-metrics text:last-child { color:#0f172a; font-size:28rpx; line-height:1.25; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.trace-state { margin-top:18rpx; padding:28rpx 18rpx; border:1rpx dashed #cbd5e1; border-radius:12rpx; background:#f8fafc; color:#64748b; font-size:23rpx; text-align:center; }
.trace-state.error { border-color:#fecaca; background:#fff1f2; color:#dc2626; }
.trace-groups { margin-top:18rpx; display:grid; gap:14rpx; }
.trace-group { overflow:hidden; border:1rpx solid #dbe4ef; border-radius:13rpx; background:#fff; }
.trace-group-head { min-height:68rpx; padding:0 16rpx; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.trace-group-head text:first-child { min-width:0; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.trace-group-head text:last-child { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; background:#eaf2ff; color:#1d4ed8; font-size:19rpx; font-weight:800; }
.trace-project-list { padding:10rpx; display:grid; gap:10rpx; }
.trace-project { overflow:hidden; border:1rpx solid #e2e8f0; border-radius:11rpx; }
.trace-project-head { width:100%; min-height:78rpx; margin:0; padding:13rpx 14rpx; border:0; background:#fff; text-align:left; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.trace-project-head > view:first-child { flex:1; min-width:0; display:grid; gap:4rpx; }
.trace-project-head > view:first-child text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.trace-project-head > view:first-child text:last-child { color:#64748b; font-size:20rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.trace-project-status { flex:0 0 auto; max-width:42%; display:flex; align-items:center; gap:7rpx; }
.trace-project-status text { min-width:0; color:#2563eb; font-size:20rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.trace-detail { padding:16rpx; border-top:1rpx solid #e2e8f0; background:#f8fafc; }
.trace-next-action { padding:13rpx 14rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; display:grid; gap:4rpx; }
.trace-next-action text:first-child { color:#64748b; font-size:19rpx; }
.trace-next-action text:last-child { color:#1d4ed8; font-size:23rpx; font-weight:900; }
.trace-detail-grid { margin-top:12rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9rpx; }
.trace-detail-grid view { min-width:0; padding:11rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:9rpx; background:#fff; display:grid; gap:4rpx; }
.trace-detail-grid text:first-child { color:#64748b; font-size:19rpx; }
.trace-detail-grid text:last-child { color:#0f172a; font-size:21rpx; font-weight:800; word-break:break-all; }
.trace-blocker { display:block; margin-top:12rpx; padding:12rpx; border-radius:9rpx; background:#fff1f2; color:#dc2626; font-size:21rpx; line-height:1.45; }
.trace-history { margin-top:15rpx; display:grid; gap:9rpx; }
.trace-history > text { color:#0f172a; font-size:23rpx; font-weight:900; }
.trace-history-empty { padding:16rpx; color:#94a3b8; font-size:21rpx; text-align:center; }
.trace-event { padding:12rpx 14rpx; border-left:4rpx solid #93c5fd; border-radius:0 9rpx 9rpx 0; background:#fff; display:grid; gap:6rpx; }
.trace-event view { display:flex; justify-content:space-between; gap:10rpx; }
.trace-event view text:first-child { color:#0f172a; font-size:21rpx; font-weight:900; }
.trace-event view text:last-child { flex:0 0 auto; color:#94a3b8; font-size:18rpx; }
.trace-event > text { color:#475569; font-size:20rpx; line-height:1.4; }
.approval-popup { height:78vh; padding:24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.approval-popup-head { padding-bottom:18rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.approval-popup-head view { min-width:0; display:grid; gap:4rpx; }
.approval-popup-head text:first-child { color:#0f172a; font-size:30rpx; font-weight:900; }
.approval-popup-head text:last-child { color:#64748b; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-popup-head button { flex:0 0 auto; width:52rpx; height:52rpx; min-height:52rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eef2f7; display:flex; align-items:center; justify-content:center; }
.approval-popup-scroll { flex:1; min-height:0; padding:18rpx 0; }
.approval-detail-state { padding:26rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; color:#64748b; font-size:24rpx; text-align:center; }
.approval-detail-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.approval-detail-grid view { min-width:0; padding:14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; display:grid; gap:6rpx; }
.approval-detail-grid text:first-child { color:#64748b; font-size:20rpx; }
.approval-detail-grid text:last-child { color:#0f172a; font-size:23rpx; font-weight:800; word-break:break-all; }
.approval-detail-rows { margin-top:18rpx; display:grid; gap:10rpx; }
.approval-detail-title { color:#0f172a; font-size:26rpx; font-weight:900; }
.approval-detail-rows view { padding:14rpx; border-radius:10rpx; background:#fff; color:#334155; font-size:22rpx; line-height:1.5; }
.approval-comment { width:100%; min-height:110rpx; margin-top:18rpx; padding:16rpx; border:1rpx solid #cbd5e1; border-radius:12rpx; background:#fff; color:#0f172a; font-size:24rpx; box-sizing:border-box; }
.approval-popup-actions { padding-top:16rpx; display:flex; gap:14rpx; }
.approval-popup-actions button { flex:1; height:76rpx; min-height:76rpx; margin:0; border:0; border-radius:12rpx; font-size:27rpx; font-weight:900; }
.approval-popup-actions .reject { background:#fee2e2; color:#b91c1c; }
.approval-popup-actions .approve { background:#2563eb; color:#fff; }
.approval-popup-actions button[disabled] { background:#e5e7eb; color:#94a3b8; opacity:1; }
.award-approval-popup { height:84vh; padding:24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.award-approval-head { padding-bottom:18rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.award-approval-head > view { flex:1; min-width:0; display:grid; gap:6rpx; }
.award-approval-head text:first-child { color:#0f172a; font-size:30rpx; line-height:1.3; font-weight:900; }
.award-approval-head text:last-child { color:#64748b; font-size:22rpx; line-height:1.45; }
.award-approval-head button { flex:0 0 auto; width:52rpx; height:52rpx; min-height:52rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eef2f7; display:flex; align-items:center; justify-content:center; }
.award-approval-scroll { flex:1; min-height:0; padding:18rpx 0; }
.award-business-summary { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.award-business-summary view { min-width:0; padding:13rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:grid; gap:5rpx; }
.award-business-summary text:first-child { color:#64748b; font-size:20rpx; }
.award-business-summary text:last-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.award-config-state { margin-top:16rpx; padding:22rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; color:#64748b; font-size:23rpx; line-height:1.45; text-align:center; }
.award-config-state.error { border-color:#fecaca; background:#fef2f2; color:#b91c1c; }
.award-flow { margin-top:18rpx; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; }
.award-flow .award-config-state { margin:0 0 16rpx; }
.award-flow-node { position:relative; min-height:118rpx; padding:0 0 20rpx 42rpx; box-sizing:border-box; }
.award-flow-node:not(:last-child)::before { content:''; position:absolute; left:11rpx; top:20rpx; bottom:-4rpx; width:2rpx; background:#cbd5e1; }
.award-flow-node:last-child { min-height:70rpx; padding-bottom:0; }
.award-flow-marker { position:absolute; left:0; top:8rpx; width:22rpx; height:22rpx; border:3rpx solid #2563eb; border-radius:50%; background:#fff; box-sizing:border-box; }
.award-flow-node.terminal .award-flow-marker { border-color:#16a34a; background:#dcfce7; }
.award-flow-main { min-width:0; display:grid; gap:7rpx; }
.award-flow-title { color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; }
.award-flow-help { color:#64748b; font-size:21rpx; line-height:1.4; }
.award-person-picker { min-height:76rpx; padding:11rpx 14rpx; border:1rpx solid #bfdbfe; border-radius:11rpx; background:#f8fbff; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.award-person-picker > view { flex:1; min-width:0; display:grid; gap:3rpx; }
.award-person-picker > view text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.award-person-picker > view text:last-child { color:#64748b; font-size:19rpx; line-height:1.35; word-break:break-word; }
.award-person-picker > text { flex:0 0 auto; color:#2563eb; font-size:21rpx; font-weight:900; }
.award-person-picker.disabled { border-color:#e2e8f0; background:#f1f5f9; }
.award-person-picker.disabled > text { color:#94a3b8; }
.award-auto-match { max-width:100%; padding:8rpx 13rpx; border-radius:10rpx; background:#eef2f7; color:#64748b; font-size:21rpx; line-height:1.35; box-sizing:border-box; }
.award-auto-match.success { background:#dcfce7; color:#15803d; }
.award-approval-actions { padding-top:16rpx; border-top:1rpx solid #dbe4ef; display:flex; justify-content:flex-end; gap:14rpx; }
.award-approval-actions button { width:auto; min-width:132rpx; height:72rpx; min-height:72rpx; margin:0; padding:0 22rpx; border:1rpx solid #cbd5e1; border-radius:12rpx; background:#fff; color:#334155; font-size:24rpx; font-weight:900; }
.award-approval-actions .submit { min-width:260rpx; border-color:#2563eb; background:#2563eb; color:#fff; }
.award-approval-actions button[disabled] { border-color:#e5e7eb; background:#e5e7eb; color:#94a3b8; opacity:1; }
button::after { border:0; }
</style>
