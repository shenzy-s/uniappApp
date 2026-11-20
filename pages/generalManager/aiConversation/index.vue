<template>
  <view class="finance-page">
    <role-ai-workbench-header
      :title="headTitle"
      subtitle="董事长工作台"
      :active-mode="currentTab"
      :mode-items="generalManagerModeItems"
      mode-variant="chairman"
      @open-drawer="openDrawer"
      @change-mode="switchTab"
    >
      <template #notification><agent-notification-bell role-resident="general_manager" /></template>
    </role-ai-workbench-header>

    <scroll-view class="body-scroll" scroll-y :scroll-into-view="scrollIntoView" scroll-with-animation>
      <view class="body-inner">
        <view v-if="currentTab === 'todo'" class="todo-view">
          <view class="title-row">
            <text class="page-title">董事长待办事项</text>
            <button class="refresh-btn app-refresh-button" :disabled="todoLoading" @click="loadTodo"><uni-icons type="refreshempty" size="16" color="#334155" /><text>刷新</text></button>
          </view>

          <view class="general-manager-summary-scroll">
            <view class="general-manager-summary-grid">
              <view v-for="item in generalManagerSummaryCards" :key="item.key" :class="['general-manager-summary-card', `tone-${item.tone}`]">
                <text>{{ item.label }}</text>
                <text>{{ item.subtitle }}</text>
                <text>{{ item.count }}</text>
              </view>
            </view>
          </view>

          <view class="panel approval-tool-panel">
            <view class="approval-tool-head">
              <view class="approval-tool-icon">
                <uni-icons type="checkbox" size="18" color="#64748b" />
              </view>
              <view class="approval-tool-copy">
                <text class="panel-title">审批工具</text>
                <text class="panel-subtitle">{{ approvalToolSubtitle }}</text>
              </view>
            <button class="icon-refresh-btn app-refresh-button" :disabled="priceApprovalLoading" @click="loadPriceApprovalInbox">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
            </view>
            <view v-if="priceApprovalError" class="approval-tool-state error-state">
              <uni-icons type="info" size="18" color="#b91c1c" />
              <view>
                <text>审批待办读取失败</text>
                <text>{{ priceApprovalError }}</text>
              </view>
            </view>
            <view v-else-if="priceApprovalLoading && !priceApprovalRows.length" class="approval-tool-state">
              <uni-icons type="spinner-cycle" size="18" color="#64748b" />
              <view>
                <text>正在读取审批待办</text>
                <text>正在从 ERP 工作流读取当前审批任务。</text>
              </view>
            </view>
            <view v-else-if="!priceApprovalRows.length" class="approval-tool-state">
              <uni-icons type="search" size="18" color="#64748b" />
              <view>
                <text>暂无待办任务</text>
                <text>当前角色没有需要及时处理的审批任务。</text>
              </view>
            </view>
            <view v-else class="price-approval-list">
              <view v-for="row in priceApprovalRows" :key="priceApprovalKey(row)" class="price-approval-card" @click="openPriceApproval(row)">
                <view class="price-approval-card-head">
                  <view>
                    <text class="price-approval-card-title">{{ priceApprovalTitle(row) }}</text>
                    <text>{{ priceApprovalBusinessNo(row) }}</text>
                  </view>
                  <text class="price-approval-status">{{ approvalStatusText(priceApprovalStatus(row)) }}</text>
                </view>
                <text class="price-approval-supplier">业务类型：{{ approvalBusinessTypeLabel(row) }}</text>
                <view class="price-approval-card-meta">
                  <text>数据来源 ERP</text>
                  <text>待处理</text>
                </view>
                <view class="price-approval-card-foot">
                  <text>当前节点：{{ priceApprovalNode(row) }}</text>
                  <view><text>查看详情</text><uni-icons type="right" size="15" color="#64748b" /></view>
                </view>
              </view>
            </view>
          </view>

          <view class="panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">当前待办任务</text>
                <text class="panel-subtitle">{{ todoItems.length ? `${todoItems.length} 项需要处理` : '没有需要处理的任务卡' }}</text>
              </view>
              <button class="small-btn app-refresh-button" :disabled="todoLoading" @click="loadTodo"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
            </view>
            <view v-if="todoItems.length" class="todo-stats">
              <view>
                <text>待处理</text>
                <text>{{ todoTaskStats.pending }}</text>
              </view>
              <view>
                <text>处理中</text>
                <text>{{ todoTaskStats.inProgress }}</text>
              </view>
              <view>
                <text>外部等待</text>
                <text>{{ todoTaskStats.waitingExternal }}</text>
              </view>
            </view>
            <view v-if="todoItems.length" class="todo-list">
              <view v-if="generalManagerReconcileTasks.length" class="gm-reconcile-group">
                <button class="gm-reconcile-group-head" @click="generalManagerReconcileOpen = !generalManagerReconcileOpen">
                  <view>
                    <uni-icons type="paperclip" size="18" color="#2563eb" />
                    <view><text>对账待处理</text><text>{{ generalManagerReconcileTasks.length }} 项对账任务，展开后处理</text></view>
                  </view>
                  <uni-icons :type="generalManagerReconcileOpen ? 'up' : 'down'" size="17" color="#64748b" />
                </button>
                <view v-if="generalManagerReconcileOpen" class="gm-reconcile-task-list">
                  <view v-for="task in generalManagerReconcileTasks" :key="todoKey(task)" class="gm-reconcile-task-card" @click="openGeneralManagerReconcilePreview(task)">
                    <view class="gm-reconcile-task-head">
                      <view>
                        <text>{{ generalManagerReconcileBusinessTitle(task) }}</text>
                        <text>{{ generalManagerReconcileStepName(task) }}：{{ generalManagerReconcileStatementNo(task) }}</text>
                      </view>
                      <view>
                        <text class="todo-status">{{ generalManagerReconcileStatusLabel(task) }}</text>
                        <text class="gm-reconcile-stage">{{ generalManagerReconcileStepName(task) }}</text>
                        <button :disabled="generalManagerReconcileTaskBusy(task)" @click.stop="openGeneralManagerReconcilePreview(task)">
                          <uni-icons type="eye" size="15" color="#2563eb" />
                          <text>{{ generalManagerReconcileTaskLoading(task) ? '读取中' : '预览' }}</text>
                        </button>
                      </view>
                    </view>
                    <text class="gm-reconcile-task-summary">请核对完整对账明细及审批流程后，完成董事长确认。</text>
                    <view class="gm-reconcile-task-meta">
                      <view><text>对账单</text><text>{{ generalManagerReconcileStatementNo(task) }}</text></view>
                      <view><text>当前节点</text><text>{{ generalManagerReconcileStepName(task) }}</text></view>
                      <view><text>复核范围</text><text>当前节点相关明细</text></view>
                      <view><text>数据来源</text><text>实时业务数据</text></view>
                    </view>
                    <view class="gm-reconcile-task-actions">
                      <button :disabled="generalManagerReconcileTaskBusy(task)" @click.stop="approveGeneralManagerReconcile(task)">确认通过</button>
                      <button :disabled="generalManagerReconcileTaskBusy(task)" @click.stop="openGeneralManagerReconcileReject(task)">整单退回</button>
                    </view>
                  </view>
                </view>
              </view>
              <view v-for="item in generalManagerOtherTasks" :key="todoKey(item)" class="todo-row-block">
                <view v-if="isErpPriceApprovalRoleTask(item)" class="approval-task-card" @click="openPriceApproval(item)">
                  <view class="approval-task-head">
                    <view class="approval-task-tags">
                      <text class="approval-task-status">{{ todoStatus(item) }}</text>
                      <text class="approval-task-role">董事长价格审批</text>
                    </view>
                    <view class="approval-task-entry">
                      <text>去审批</text>
                      <uni-icons type="right" size="14" color="#2563eb" />
                    </view>
                  </view>
                  <text class="approval-task-kind">价格审批</text>
                  <text class="approval-task-title">{{ todoTitle(item) }}</text>
                  <text class="approval-task-subtitle">{{ todoSubtitle(item) }}</text>
                </view>
                <view v-else class="todo-card" @click="toggleTodo(item)">
                  <view class="todo-main">
                    <text>{{ todoTitle(item) }}</text>
                    <text>{{ todoSubtitle(item) }}</text>
                  </view>
                  <view class="todo-actions">
                    <text class="todo-status">{{ todoStatus(item) }}</text>
                    <text class="todo-date">{{ todoDate(item) }}</text>
                    <view class="todo-link-row">
                      <text @click.stop="openStatement(item)">预览</text>
                      <text @click.stop="toggleTodo(item)">{{ expandedTodoKey === todoKey(item) ? '收起' : '展开' }}</text>
                    </view>
                  </view>
                </view>
                <view v-if="!isErpPriceApprovalRoleTask(item) && expandedTodoKey === todoKey(item)" class="todo-detail">
                  <view class="archive-detail-grid">
                    <view>
                      <text>对账对象</text>
                      <text>{{ statementPartner(item) }}</text>
                    </view>
                    <view>
                      <text>账期</text>
                      <text>{{ statementPeriod(item) }}</text>
                    </view>
                    <view>
                      <text>当前节点</text>
                      <text>{{ statementNode(item) }}</text>
                    </view>
                    <view>
                      <text>异常数</text>
                      <text>{{ statementExceptionCount(item) }}</text>
                    </view>
                  </view>
                  <view class="archive-processing">
                    <view>
                      <text>处理说明</text>
                      <text>来自 ERP 对账流程</text>
                    </view>
                    <text>{{ statementProcessingText(item) }}</text>
                  </view>
                </view>
              </view>
            </view>
            <view v-else class="empty-card">
              <uni-icons type="list" size="18" color="#334155" />
              <view>
                <text>暂无待办任务</text>
                <text>当前角色没有需要及时处理的任务。</text>
              </view>
            </view>
          </view>

          <view class="panel processed-record-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">已处理记录</text>
                <text class="panel-subtitle">{{ readonlyRoleTasks.length ? `${readonlyRoleTasks.length} 项已处理记录` : '暂无已处理记录' }}</text>
              </view>
              <button class="expand-btn" @click="processedRecordsExpanded = !processedRecordsExpanded">
                <uni-icons :type="processedRecordsExpanded ? 'top' : 'bottom'" size="14" color="#0f172a" />
                <text>{{ processedRecordsExpanded ? '收起' : '展开' }}</text>
              </button>
            </view>
            <view v-if="processedRecordsExpanded" class="processed-record-list">
              <view v-if="todoLoading && !readonlyRoleTasks.length" class="plain-state">正在同步已处理记录...</view>
              <view v-else-if="!readonlyRoleTasks.length" class="empty-card">
                <uni-icons type="checkbox" size="18" color="#334155" />
                <view><text>暂无已处理记录</text><text>完成后的审批与对账任务会显示在这里。</text></view>
              </view>
              <view v-else v-for="item in readonlyRoleTasks" :key="todoKey(item)" class="processed-record-row" @click="openApprovalHistoryDetail(item)">
                <view><text>{{ todoTitle(item) }}</text><text>{{ todoSubtitle(item) }}</text></view>
                <view class="processed-record-side">
                  <text class="processed-status">{{ approvalStatusText(item.action || item.statusLabel) }}</text>
                  <text>{{ todoDate(item) }}</text>
                  <text class="processed-record-open">查看详情</text>
                </view>
              </view>
            </view>
          </view>

          <view class="panel archive-panel">
            <view class="archive-head">
              <view>
                <text class="panel-title">已归档对账记录</text>
                <text class="panel-subtitle">{{ archiveTotalText }}，可预览或下载 Excel</text>
              </view>
              <button class="expand-btn" @click="archiveExpanded = !archiveExpanded">
                <uni-icons :type="archiveExpanded ? 'top' : 'bottom'" size="14" color="#0f172a" />
                <text>{{ archiveExpanded ? '收起' : '展开' }}</text>
              </button>
            </view>
            <view class="archive-tools">
              <view class="tool-input">
                <uni-icons type="search" size="16" color="#64748b" />
                <input v-model="archiveKeyword" placeholder="供应商/加工方" confirm-type="search" @confirm="applyArchiveFilters" />
              </view>
              <view class="tool-input month-input">
                <uni-icons type="search" size="16" color="#64748b" />
                <input v-model="archiveMonth" placeholder="月份" confirm-type="search" @confirm="applyArchiveFilters" />
              </view>
              <button class="search-btn" :disabled="archiveLoading" @click="applyArchiveFilters"><uni-icons type="search" size="14" color="#fff" /><text>搜索</text></button>
            </view>
            <view v-if="archiveExpanded" class="archive-list">
              <view v-if="archiveLoading" class="plain-state">正在同步已归档对账记录...</view>
              <view v-else-if="!archivedRows.length" class="plain-state">暂无已归档对账记录。</view>
              <template v-else>
                <view v-for="row in archivedRows" :key="statementKey(row)" class="archive-row-block">
                  <view class="archive-row" @click="toggleStatement(row)">
                    <view class="archive-main">
                      <text>{{ statementTitle(row) }}</text>
                      <text>{{ statementSubtitle(row) }}</text>
                    </view>
                    <view class="archive-actions">
                      <text class="archive-date">{{ statementDate(row) }}</text>
                      <view class="archive-link-row">
                        <text @click.stop="openStatement(row)">预览</text>
                        <text @click.stop="toggleStatement(row)">{{ expandedStatementKey === statementKey(row) ? '收起' : '展开' }}</text>
                      </view>
                    </view>
                  </view>
                  <view v-if="expandedStatementKey === statementKey(row)" class="archive-detail">
                    <view class="archive-detail-grid">
                      <view>
                        <text>对账对象</text>
                        <text>{{ statementPartner(row) }}</text>
                      </view>
                      <view>
                        <text>账期</text>
                        <text>{{ statementPeriod(row) }}</text>
                      </view>
                      <view>
                        <text>当前节点</text>
                        <text>{{ statementNode(row) }}</text>
                      </view>
                      <view>
                        <text>开票金额</text>
                        <text>{{ statementAmount(row, 'invoice') }}</text>
                      </view>
                      <view>
                        <text>价税合计</text>
                        <text>{{ statementAmount(row, 'total') }}</text>
                      </view>
                      <view>
                        <text>调整金额</text>
                        <text>{{ statementAmount(row, 'adjust') }}</text>
                      </view>
                      <view>
                        <text>异常数</text>
                        <text>{{ statementExceptionCount(row) }}</text>
                      </view>
                    </view>
                    <view class="archive-processing">
                      <view>
                        <text>处理说明</text>
                        <text>来自 ERP 对账流程</text>
                      </view>
                      <text>{{ statementProcessingText(row) }}</text>
                    </view>
                    <view class="archive-detail-actions">
                      <button @click="openStatement(row)">预览</button>
                      <button :disabled="reconcileDownloadBusy" @click="downloadStatement(row)">{{ reconcileDownloadBusy ? '下载中' : '下载' }}</button>
                    </view>
                  </view>
                </view>
              </template>
            </view>
          </view>
        </view>

        <view v-else-if="currentTab === 'order'" class="order-view">
          <view class="order-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input v-model="traceKeyword" placeholder="查询设计单、模号、采购申请、订单、零件、供应商" confirm-type="search" @confirm="loadTraces" />
            <button :disabled="traceLoading" @click="loadTraces">查询</button>
          </view>
          <view class="panel order-panel">
            <view class="panel-head compact-panel-head">
              <view>
                <text class="panel-title">全链路查询</text>
                <text class="panel-subtitle">同步网页端董事长项目、模具和单据状态</text>
              </view>
            </view>
            <view v-if="traceLoading" class="plain-state">正在查询全链路数据...</view>
            <view v-else-if="!traceRows.length" class="empty-card">
              <uni-icons type="search" size="18" color="#334155" />
              <view>
                <text>暂无查询结果</text>
                <text>输入模号、订单号、零件号后点击查询。</text>
              </view>
            </view>
            <view v-else class="trace-list">
              <view v-for="row in traceRows" :key="traceKey(row)" class="trace-result-card">
                <view class="trace-result-head">
                  <text>{{ traceTitle(row) }}</text>
                  <text>{{ traceStatus(row) }}</text>
                </view>
                <view class="trace-result-grid">
                  <view>
                    <text>项目/模号</text>
                    <text>{{ traceProject(row) }}</text>
                  </view>
                  <view>
                    <text>业务类型</text>
                    <text>{{ traceBizType(row) }}</text>
                  </view>
                  <view>
                    <text>交期</text>
                    <text>{{ traceDate(row) }}</text>
                  </view>
                  <view>
                    <text>对象</text>
                    <text>{{ tracePartner(row) }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else class="chat-view">
          <view v-if="activeGeneralManagerReconcileConversation" class="gm-reconcile-conversation-card">
            <view class="gm-reconcile-conversation-head">
              <view>
                <text>正式对账会话</text>
                <text>{{ activeGeneralManagerReconcileConversationTitle }}</text>
              </view>
              <button class="app-refresh-button" :disabled="generalManagerReconcileConversationLoading" @click="loadGeneralManagerReconcileConversation(true)">
                <uni-icons type="refreshempty" size="15" color="#2563eb" />
                <text>刷新</text>
              </button>
            </view>
            <view v-if="generalManagerReconcileConversationLoading && !generalManagerReconcileConversationDetail" class="gm-reconcile-conversation-state">正在同步正式对账单...</view>
            <view v-else-if="generalManagerReconcileConversationError" class="gm-reconcile-conversation-state error">
              <text>{{ generalManagerReconcileConversationError }}</text>
              <button @click="loadGeneralManagerReconcileConversation(true)">重试</button>
            </view>
            <template v-else-if="generalManagerReconcileConversationDetail">
              <scroll-view
                v-if="activeGeneralManagerReconcileConversationApprovalSteps.length"
                class="gm-reconcile-conversation-flow-scroll"
                scroll-x
                :show-scrollbar="false"
              >
                <view class="gm-reconcile-conversation-flow">
                  <view
                    v-for="step in activeGeneralManagerReconcileConversationApprovalSteps"
                    :key="`${step.stepCode || step.step_code}-${step.id || step.stepOrder || step.step_order}`"
                    :class="['gm-reconcile-conversation-flow-step', { done: generalManagerReconcileConversationStepDone(step) }]"
                  >
                    <view class="gm-reconcile-conversation-flow-dot" />
                    <text>{{ chairmanDisplayText(step.stepName || step.step_name || '流程节点') }}</text>
                    <text>{{ generalManagerReconcileStepStatusLabel(step.status) }}</text>
                  </view>
                </view>
              </scroll-view>
              <view class="gm-reconcile-conversation-summary">
                <view v-for="item in activeGeneralManagerReconcileConversationSummaryItems" :key="item.label">
                  <text>{{ item.label }}</text>
                  <text>{{ item.value }}</text>
                </view>
              </view>
              <button class="gm-reconcile-conversation-open" @click="openGeneralManagerReconcileConversationDetail">
                <text>查看正式对账单与审批流程</text>
                <uni-icons type="right" size="16" color="#2563eb" />
              </button>
            </template>
          </view>
          <view v-if="!messages.length && !activeGeneralManagerReconcileConversation" class="chat-home">
            <text class="hero-title">有什么我能帮你的吗？</text>
            <view class="general-manager-prompt-groups">
              <view v-for="group in generalManagerPromptGroups" :key="group.title" class="general-manager-prompt-group">
                <text class="general-manager-prompt-title">{{ group.title }}</text>
                <view class="general-manager-prompt-list">
                  <button v-for="prompt in group.prompts" :key="prompt" @click="sendSuggestion(prompt)">{{ prompt }}</button>
                </view>
              </view>
            </view>
          </view>
          <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="message.role === 'user' ? 'message-row user-row' : 'message-row'">
            <view v-if="message.role !== 'user'" class="avatar">AI</view>
            <view class="message-main">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '董事长' : '董事长助手' }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
              </view>
              <view :class="message.role === 'user' ? 'bubble user-bubble' : 'bubble ai-bubble'">
                <template v-if="message.flowSummary">
                  <view class="finance-flow-title">
                    <text>{{ message.flowSummary.title }}</text>
                    <text>{{ message.flowSummary.subtitle }}</text>
                  </view>
                  <scroll-view v-if="message.flowSummary.steps?.length" class="finance-flow-strip" scroll-x>
                    <view class="finance-flow-steps">
                      <view v-for="step in message.flowSummary.steps" :key="step.title" class="finance-flow-step" :class="{ done: step.done }">
                        <view class="flow-dot" />
                        <text>{{ step.title }}</text>
                        <text>{{ step.time }}</text>
                      </view>
                    </view>
                  </scroll-view>
                  <view class="finance-flow-card">
                    <text class="finance-flow-intro">{{ message.flowSummary.intro }}</text>
                    <view class="finance-current-node">
                      <text>当前节点：</text>
                      <text>{{ message.flowSummary.currentNode }}</text>
                    </view>
                    <view class="finance-flow-events">
                      <text v-for="(line, lineIndex) in message.flowSummary.lines" :key="lineIndex">{{ line }}</text>
                    </view>
                  </view>
                </template>
                <template v-else>
                  <view class="message-content">
                      <block v-for="(block, blockIndex) in messageContentBlocks(message.content)" :key="blockIndex">
                      <view v-if="block.type === 'bullet'" class="message-bullet">
                        <text class="bullet-dot">•</text>
                        <view class="message-inline">
                          <text v-for="(part, partIndex) in block.parts" :key="partIndex" :class="part.className">{{ part.text }}</text>
                        </view>
                      </view>
                      <view v-else class="message-paragraph">
                        <text v-for="(part, partIndex) in block.parts" :key="partIndex" :class="part.className">{{ part.text }}</text>
                      </view>
                      </block>
                  </view>
                  <view v-if="message.cards?.length" class="message-cards">
                    <button v-for="card in message.cards" :key="card.title" class="message-card" @click="handleFinanceCard(card)">
                      <uni-icons type="list" size="17" color="#2f6f5f" />
                      <view>
                        <text>{{ card.title }}</text>
                        <text>{{ card.desc }}</text>
                      </view>
                    </button>
                  </view>
                </template>
              </view>
            </view>
            <view v-if="message.role === 'user'" class="avatar user-avatar">我</view>
          </view>
          <view id="bottom-anchor" class="bottom-anchor" />
        </view>
      </view>
    </scroll-view>

    <view v-if="currentTab === 'chat'" class="composer">
      <view class="composer-tools">
        <button class="composer-tool" @click="sendSuggestion('查 M250238 整体进度')">
          <uni-icons type="search" size="15" color="#64748b" />
          <text>全链路查询</text>
        </button>
      </view>
      <textarea v-model="inputText" class="composer-input" auto-height maxlength="-1" confirm-type="send" placeholder="可查询审批详情、整理风险或说明处理意见..." placeholder-class="composer-placeholder" @confirm="sendMessage" />
      <button class="send-btn" :disabled="!canSend" @click="sendMessage">
        <uni-icons type="up" size="22" color="#fff" />
      </button>
    </view>
    <text v-if="currentTab === 'chat'" class="risk-tip">AI 可能会犯错，请核实重要信息。</text>

    <uni-popup ref="generalManagerReconcilePreviewPopup" type="bottom" background-color="#ffffff">
      <view class="gm-reconcile-dialog">
        <view class="gm-reconcile-dialog-head">
          <view><text>对账单预览</text><text>{{ generalManagerReconcileStatementNo(activeGeneralManagerReconcileTask) }}</text></view>
          <button @click="closeGeneralManagerReconcilePreview"><uni-icons type="closeempty" size="19" color="#64748b" /></button>
        </view>
        <scroll-view class="gm-reconcile-dialog-scroll" scroll-y :show-scrollbar="false">
          <view v-if="activeGeneralManagerReconcileDetail" class="gm-reconcile-dialog-content">
            <view class="gm-reconcile-overview-card">
              <text>{{ generalManagerReconcileBusinessTitle(activeGeneralManagerReconcileTask) }}</text>
              <view class="gm-reconcile-summary-grid">
                <view><text>对账单</text><text>{{ generalManagerReconcileStatementNo(activeGeneralManagerReconcileTask) }}</text></view>
                <view><text>对账月份</text><text>{{ generalManagerReconcileStatementValue('statementMonth') }}</text></view>
                <view><text>对账对象</text><text>{{ generalManagerReconcileStatementValue('partnerName') }}</text></view>
                <view><text>当前状态</text><text>{{ generalManagerReconcileStatementValue('statusLabel') }}</text></view>
                <view><text>未税金额</text><text>{{ generalManagerReconcileMoney(generalManagerReconcileStatementValue('amountWithoutTax', 0)) }}</text></view>
                <view><text>税额</text><text>{{ generalManagerReconcileMoney(generalManagerReconcileStatementValue('taxAmount', 0)) }}</text></view>
                <view><text>价税合计</text><text>{{ generalManagerReconcileMoney(generalManagerReconcileStatementValue('amountWithTax', 0)) }}</text></view>
                <view><text>协商扣款</text><text>{{ generalManagerReconcileMoney(generalManagerReconcileStatementValue('adjustmentAmount', 0)) }}</text></view>
                <view><text>最终对账金额</text><text>{{ generalManagerReconcileMoney(generalManagerReconcileStatementValue('invoiceAmount', 0)) }}</text></view>
              </view>
              <view v-if="activeGeneralManagerReconcileDisputeComparison.hasDispute" class="gm-reconcile-dispute-summary">
                <view><text>{{ activeGeneralManagerReconcileDisputeComparison.scopeLabel }}</text><text>{{ activeGeneralManagerReconcileDisputeComparison.statusLabel }}</text></view>
                <text v-if="activeGeneralManagerReconcileDisputeComparison.hasAmount">
                  异议前 {{ generalManagerReconcileMoney(activeGeneralManagerReconcileDisputeComparison.beforeAmount) }}
                  → 异议后 {{ generalManagerReconcileMoney(activeGeneralManagerReconcileDisputeComparison.proposedAmount) }}
                  （差额 {{ generalManagerReconcileSignedMoney(activeGeneralManagerReconcileDisputeComparison.differenceAmount) }}）
                </text>
                <text v-else>本次异议只包含说明，未提出金额调整。</text>
                <text>
                  {{ activeGeneralManagerReconcileDisputeComparison.decisionText }}{{ activeGeneralManagerReconcileDisputeComparison.hasAmount ? `；当前生效 ${generalManagerReconcileMoney(activeGeneralManagerReconcileDisputeComparison.effectiveAmount)}` : '' }}
                </text>
                <text v-if="activeGeneralManagerReconcileLatestDispute?.reason">异议说明：{{ activeGeneralManagerReconcileLatestDispute.reason }}</text>
              </view>
            </view>
            <view class="gm-reconcile-dialog-section">
              <view class="gm-reconcile-section-head"><text>对账明细</text><text>{{ activeGeneralManagerReconcileRows.length }} 条</text></view>
              <view v-for="(row, index) in activeGeneralManagerReconcileRows" :key="`gm-reconcile-${generalManagerReconcileDetailId(row) || 'row'}-${index}`" :class="['gm-reconcile-preview-row', { disputed: generalManagerReconcileLineDispute(row) }]">
                <view><text>{{ index + 1 }}. {{ generalManagerReconcileRowTitle(row) }}</text><text>{{ generalManagerReconcileMoney(generalManagerReconcileLineDispute(row)?.effectiveAmount ?? row.amountWithTax ?? row.amount_with_tax) }}</text></view>
                <text>{{ generalManagerReconcileRowMeta(row) }}</text>
                <view v-if="generalManagerReconcileLineDispute(row)" class="gm-reconcile-line-dispute">
                  <text>{{ generalManagerReconcileLineDispute(row).statusLabel }}</text>
                  <text v-if="generalManagerReconcileLineDispute(row).hasAmount">
                    调整前 {{ generalManagerReconcileMoney(generalManagerReconcileLineDispute(row).originalAmount) }}
                    → 异议后 {{ generalManagerReconcileMoney(generalManagerReconcileLineDispute(row).proposedAmount) }}
                  </text>
                  <text v-if="generalManagerReconcileLineDispute(row).reason">说明：{{ generalManagerReconcileLineDispute(row).reason }}</text>
                </view>
                <text>扣款/调整：{{ generalManagerReconcileAdjustmentText(activeGeneralManagerReconcileDetail, row) }}</text>
                <button :disabled="generalManagerReconcileChainLoading" @click="openGeneralManagerReconcileDocumentChain(row)">查看单据链</button>
              </view>
            </view>
            <view class="gm-reconcile-dialog-section">
              <view class="gm-reconcile-section-head"><text>审批流程</text><text>{{ activeGeneralManagerReconcileApprovalSteps.length }} 个节点</text></view>
              <view v-for="step in activeGeneralManagerReconcileApprovalSteps" :key="`${step.stepCode || step.step_code}-${step.id || step.stepOrder}`" class="gm-reconcile-flow-row">
                <view><text>{{ chairmanDisplayText(step.stepName || step.step_name || '流程节点') }}</text><text>{{ generalManagerReconcileApproverNames(step) }}</text></view>
                <text>{{ step.statusLabel || generalManagerReconcileStepStatusLabel(step.status) }}</text>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="gm-reconcile-dialog-footer">
          <button @click="closeGeneralManagerReconcilePreview">关闭</button>
          <button class="reconcile-download-button" :disabled="reconcileDownloadBusy || !generalManagerReconcileStatementId(activeGeneralManagerReconcileTask)" @click="downloadStatement(activeGeneralManagerReconcileTask)">{{ reconcileDownloadBusy ? '下载中' : '下载' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="generalManagerReconcileChainPopup" type="bottom" background-color="#ffffff">
      <view class="gm-reconcile-chain-dialog">
        <view class="gm-reconcile-dialog-head">
          <view><text>业务单据链</text><text>{{ generalManagerReconcileChainTitle }}</text></view>
          <button @click="closeGeneralManagerReconcileDocumentChain"><uni-icons type="closeempty" size="19" color="#64748b" /></button>
        </view>
        <scroll-view class="gm-reconcile-dialog-scroll" scroll-y :show-scrollbar="false">
          <view class="gm-reconcile-dialog-content">
            <view v-if="generalManagerReconcileChainLoading" class="gm-reconcile-message">正在读取 ERP 单据节点...</view>
            <view v-else-if="generalManagerReconcileChainError" class="gm-reconcile-message error">{{ generalManagerReconcileChainError }}</view>
            <view v-else-if="!generalManagerReconcileChainNodes.length" class="gm-reconcile-message">当前流水没有返回单据链节点。</view>
            <template v-else>
              <view class="gm-reconcile-overview-card">
                <text>流转概览</text>
                <text>{{ generalManagerReconcileChainNodes.map(generalManagerReconcileChainNodeTitle).join(' → ') }}</text>
                <view class="gm-reconcile-summary-grid">
                  <view><text>物料/零件</text><text>{{ generalManagerReconcileChainSubject }}</text></view>
                  <view><text>模具/组装</text><text>{{ generalManagerReconcileChainMoldAssembly }}</text></view>
                  <view><text>含税金额</text><text>{{ generalManagerReconcileChainAmount }}</text></view>
                  <view><text>业务节点</text><text>{{ generalManagerReconcileChainNodes.length }} 个</text></view>
                </view>
              </view>
              <view v-if="generalManagerReconcileLineDispute(generalManagerReconcileChainRow || {})" class="gm-reconcile-dispute-summary">
                <view><text>单条对账异议</text><text>{{ generalManagerReconcileLineDispute(generalManagerReconcileChainRow || {}).statusLabel }}</text></view>
                <text>
                  调整前 {{ generalManagerReconcileMoney(generalManagerReconcileLineDispute(generalManagerReconcileChainRow || {}).originalAmount) }}
                  → 异议后 {{ generalManagerReconcileMoney(generalManagerReconcileLineDispute(generalManagerReconcileChainRow || {}).proposedAmount) }}
                </text>
                <text v-if="generalManagerReconcileLineDispute(generalManagerReconcileChainRow || {}).reason">说明：{{ generalManagerReconcileLineDispute(generalManagerReconcileChainRow || {}).reason }}</text>
              </view>
              <view v-for="(node, index) in generalManagerReconcileChainNodes" :key="`${generalManagerReconcileChainNodeNo(node)}-${index}`" :class="['gm-reconcile-chain-node', { 'tone-deduction': node.tone === 'deduction', 'tone-exception': node.tone === 'exception' }]">
                <text>{{ index + 1 }}</text>
                <view>
                  <text>{{ generalManagerReconcileChainNodeTitle(node) }}</text>
                  <text class="gm-reconcile-chain-meta">{{ generalManagerReconcileChainNodeNo(node) }} · {{ generalManagerReconcileChainNodeStatus(node) }}</text>
                  <text class="gm-reconcile-chain-meta">{{ generalManagerReconcileChainNodeTime(node) }}</text>
                  <text v-if="node.note" class="gm-reconcile-chain-note">{{ node.note }}</text>
                </view>
              </view>
            </template>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="generalManagerReconcileRejectPopup" type="center">
      <view class="gm-reconcile-reject-dialog">
        <view><text>整单退回</text><text>{{ generalManagerReconcileStatementNo(activeGeneralManagerReconcileTask) }}</text></view>
        <textarea v-model="generalManagerReconcileRejectReason" maxlength="500" auto-height placeholder="请输入整单退回原因" />
        <view>
          <button :disabled="generalManagerReconcileTaskSubmitting(activeGeneralManagerReconcileTask)" @click="closeGeneralManagerReconcileReject">取消</button>
          <button :disabled="generalManagerReconcileTaskSubmitting(activeGeneralManagerReconcileTask) || !generalManagerReconcileRejectReason.trim()" @click="rejectGeneralManagerReconcile">{{ generalManagerReconcileTaskSubmitting(activeGeneralManagerReconcileTask, 'reject') ? '提交中' : '确认退回' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="statementPreviewPopup" type="center">
      <view class="statement-preview-modal">
        <view class="statement-preview-head">
          <view>
            <text class="statement-preview-title">对账单预览</text>
            <text class="statement-preview-kicker">{{ previewStatementNo }}</text>
          </view>
          <view class="statement-preview-actions">
            <button class="statement-preview-action" :disabled="reconcileDownloadBusy" @click="downloadStatement(previewStatement)">{{ reconcileDownloadBusy ? '下载中' : '下载 Excel' }}</button>
            <button class="statement-preview-action" @click="showPreviewFlow">审批流</button>
            <button class="statement-preview-close" @click="closeStatementPreview">×</button>
          </view>
        </view>
        <scroll-view class="statement-preview-body" scroll-y>
          <view class="statement-preview-layout">
            <view class="statement-preview-main">
              <view v-if="previewLoading" class="statement-preview-loading">正在加载对账单详情...</view>
              <text class="statement-preview-section">预览结果</text>
              <view class="statement-summary-grid">
                <view v-for="item in previewSummaryFields" :key="item.label" :class="{ wide: item.wide }">
                  <text>{{ item.label }}</text>
                  <text>{{ item.value }}</text>
                </view>
              </view>
              <view class="statement-sheet">
                <text class="statement-sheet-company">{{ statementPartner(previewStatement) }}</text>
                <text class="statement-sheet-name">{{ statementPeriod(previewStatement) }} 对账单</text>
                <view class="statement-table">
                  <view class="statement-table-row statement-table-head">
                    <text>序号</text>
                    <text>创建时间</text>
                    <text>单据编号</text>
                    <text>业务类型</text>
                    <text>模号</text>
                    <text>金额</text>
                    <text>单据链</text>
                  </view>
                  <view v-for="row in previewRows" :key="row.key" class="statement-table-row">
                    <text>{{ row.index }}</text>
                    <text>{{ row.time }}</text>
                    <text>{{ row.no }}</text>
                    <text>{{ row.type }}</text>
                    <text>{{ row.mold }}</text>
                    <text>{{ row.amount }}</text>
                    <button class="statement-chain-link" @click.stop="openStatementChain(row)">查看</button>
                  </view>
                </view>
              </view>
            </view>
            <view v-if="previewFlowVisible" class="statement-preview-flow">
              <template v-if="previewSideMode === 'chain'">
                <view class="statement-chain-side-head">
                  <view>
                    <text>单据链</text>
                    <text>{{ selectedChainTitle }}</text>
                  </view>
                  <button @click="showPreviewFlow">×</button>
                </view>
                <view class="statement-chain-side-summary">
                  <view v-for="item in selectedChainSummary" :key="item.label">
                    <text>{{ item.label }}</text>
                    <text :class="{ danger: item.danger }">{{ item.value }}</text>
                  </view>
                </view>
                <view class="statement-chain-side-docs">
                  <view v-for="doc in selectedChainDocs" :key="doc.label">
                    <text>{{ doc.label }}</text>
                    <text>{{ doc.value }}</text>
                  </view>
                </view>
                <view class="statement-chain-side-note">
                  <text>异议说明</text>
                  <text>{{ selectedChainNote }}</text>
                </view>
              </template>
              <template v-else>
                <view class="flow-title-row">
                  <text>流程节点</text>
                  <text>仅采购内部查看</text>
                </view>
                <view v-for="node in previewFlowNodes" :key="node.key" class="statement-flow-node">
                  <view class="statement-flow-dot" />
                  <view class="statement-flow-content">
                    <text>{{ node.title }}</text>
                    <text>{{ node.status }}</text>
                    <view v-if="node.children && node.children.length" class="statement-flow-actors">
                      <view v-for="child in node.children" :key="child.key" class="statement-flow-actor-card">
                        <text class="statement-flow-role-badge">{{ child.roleShort }}</text>
                        <view class="statement-flow-actor-body">
                          <text>{{ child.actor }}</text>
                          <text>{{ child.note }}</text>
                        </view>
                      </view>
                    </view>
                    <view v-else class="statement-flow-actor-card">
                      <text class="statement-flow-role-badge">{{ node.roleShort }}</text>
                      <view class="statement-flow-actor-body">
                        <text>{{ node.actor }}</text>
                        <text>{{ node.note }}</text>
                      </view>
                    </view>
                  </view>
                  <text>{{ node.time }}</text>
                </view>
              </template>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="priceApprovalPopup" type="bottom" :safe-area="false" :is-mask-click="!priceApprovalActionLoading" @change="handlePriceApprovalPopupChange">
      <view class="price-approval-detail-popup chairman-approval-popup">
        <view class="price-approval-popup-head chairman-approval-popup-head">
          <view>
            <text class="chairman-approval-popup-title">{{ isReadonlyApprovalDetail ? '已处理详情' : isPriceApprovalTodoDetail ? '价格审批详情' : '审批详情' }}</text>
            <text class="chairman-approval-popup-subtitle">{{ normalizedPriceApprovalDetail.summary.businessNo || '-' }}</text>
          </view>
          <button :disabled="priceApprovalActionLoading" @click="closePriceApprovalPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <scroll-view class="price-approval-detail-scroll chairman-approval-popup-body" scroll-y>
          <view v-if="priceApprovalDetailLoading" class="plain-state">正在读取 ERP 审批详情...</view>
          <view v-else-if="priceApprovalDetailError" class="plain-state error-state">{{ priceApprovalDetailError }}</view>
          <view v-else class="price-approval-detail-content">
            <view v-if="isPriceApprovalTodoDetail" class="price-approval-detail-hero">
              <view>
                <text>{{ normalizedPriceApprovalDetail.summary.title || 'ERP审批' }}</text>
                <text>{{ normalizedPriceApprovalDetail.summary.businessNo || '-' }}</text>
              </view>
              <text class="price-approval-status">{{ approvalStatusText(normalizedPriceApprovalDetail.summary.status) }}</text>
            </view>
            <view v-if="isPriceApprovalTodoDetail" class="price-approval-summary-grid price-approval-todo-summary-grid">
              <view><text>明细数</text><text>{{ priceApprovalDetailRows.length }}</text></view>
              <view><text>候选供应商</text><text>{{ normalizedPriceApprovalDetail.summary.quotedSupplierCount || 0 }} 家</text></view>
              <view><text>当前节点</text><text>{{ normalizedPriceApprovalDetail.summary.nodeName || '董事长价格审批' }}</text></view>
            </view>
            <view v-else class="erp-approval-overview-grid chairman-approval-overview-grid">
              <view v-for="entry in erpApprovalOverviewEntries" :key="entry.key">
                <text>{{ entry.label }}</text>
                <text>{{ entry.value }}</text>
              </view>
            </view>

            <view v-if="isPriceApprovalTodoDetail" class="price-approval-detail-list">
              <view class="erp-approval-section-head">
                <text class="price-approval-section-title">价格明细</text>
                <text>{{ priceApprovalDetailRows.length }} 条</text>
              </view>
              <view v-if="!priceApprovalDetailRows.length" class="plain-state">暂无价格明细。</view>
              <view v-for="(row, index) in priceApprovalDetailRows" :key="priceApprovalDetailKey(row, index)" class="price-approval-detail-row price-approval-todo-row">
                <view class="price-approval-detail-row-head">
                  <view class="price-approval-material-title">
                    <text>{{ row.sequence || row.seq || index + 1 }}</text>
                    <view>
                      <text>{{ approvalDetailPrimaryText(row, index) }}</text>
                      <text>{{ firstText(row.materialNo, row.material_no) }}</text>
                    </view>
                  </view>
                  <text>{{ approvalDetailStatus(row) }}</text>
                </view>
                <view class="erp-approval-detail-grid price-approval-todo-readonly-grid">
                  <view><text>规格</text><text>{{ firstText(row.specification, row.spec, '-') }}</text></view>
                  <view><text>最低价供应商</text><text>{{ firstText(row.lowestSupplierName, row.lowest_supplier_name, '-') }}</text></view>
                  <view><text>报价参考</text><text>{{ displayApprovalValue(row.quoteReference ?? row.quote_reference) }}</text></view>
                  <view><text>审批价格</text><text>{{ displayApprovalValue(priceApprovalDecision(row, index).approvedUnitPrice) }}</text></view>
                  <view><text>订单交期</text><text>{{ priceApprovalDeliveryText(priceApprovalDecision(row, index).orderDeliveryDate) }}</text></view>
                </view>
                <view class="price-approval-decision-grid">
                  <label>
                    <text>接单价格</text>
                    <input
                      type="digit"
                      :disabled="!priceApprovalTodoPending"
                      :value="priceApprovalDecision(row, index).orderUnitPrice"
                      placeholder="请输入接单价格"
                      @input="updatePriceApprovalDecision(row, index, 'orderUnitPrice', $event)"
                    >
                  </label>
                </view>
                <view class="price-approval-supplier-field">
                  <text>接单供应商</text>
                  <picker
                    mode="selector"
                    :disabled="!priceApprovalTodoPending"
                    :range="priceApprovalSupplierOptions(row)"
                    range-key="label"
                    :value="priceApprovalSupplierIndex(row, index)"
                    @change="changePriceApprovalSupplier(row, index, $event)"
                  >
                    <view class="price-approval-supplier-picker">
                      <text>{{ priceApprovalDecision(row, index).orderSupplierName || '请选择接单供应商' }}</text>
                      <uni-icons type="bottom" size="15" color="#64748b" />
                    </view>
                  </picker>
                </view>
              </view>
            </view>

            <template v-else>
              <button class="erp-approval-detail-entry chairman-approval-detail-entry" @click="openPriceApprovalMaterialPopup">
                <view class="erp-approval-detail-entry-icon"><uni-icons type="list" size="19" color="#2563eb" /></view>
                <view class="erp-approval-detail-entry-copy">
                  <text>{{ erpApprovalDetailTitle }}</text>
                  <text>{{ erpApprovalDetailCount ? `共 ${erpApprovalDetailCount} 条，点击查看` : '点击查看审批明细' }}</text>
                </view>
                <uni-icons type="right" size="17" color="#94a3b8" />
              </button>

              <view v-if="erpApprovalWorkflowRows.length" class="erp-approval-card-section chairman-approval-section">
                <view class="chairman-approval-section-heading">
                  <text>流程节点</text>
                  <text>{{ erpApprovalWorkflowRows.length }} 个节点</text>
                </view>
                <view class="chairman-approval-timeline">
                  <view v-for="(node, index) in erpApprovalWorkflowRows" :key="approvalWorkflowKey(node, index)" :class="['chairman-approval-node', approvalWorkflowTone(node), { last: index === erpApprovalWorkflowRows.length - 1 }]">
                    <view class="chairman-approval-node-rail"><view /></view>
                    <view class="chairman-approval-node-card">
                      <view class="chairman-approval-node-head">
                        <view>
                          <text>{{ approvalWorkflowTitle(node, index) }}</text>
                          <text>{{ approvalWorkflowActorStatus(node) }}</text>
                        </view>
                        <text :class="['erp-flow-status', approvalWorkflowTone(node)]">{{ approvalWorkflowStatus(node) }}</text>
                      </view>
                      <text v-if="approvalWorkflowTime(node)" class="chairman-approval-node-time">{{ approvalWorkflowTimeLabel(node, index) }}：{{ formatApprovalTime(approvalWorkflowTime(node)) }}</text>
                      <view v-for="person in approvalWorkflowPeopleList(node)" :key="`${approvalWorkflowKey(node, index)}-${person}`" class="chairman-approval-node-person">
                        <text>{{ approvalPersonInitial(person) }}</text>
                        <view>
                          <text>{{ person }}</text>
                          <text>{{ approvalWorkflowActorStatus(node) }}</text>
                        </view>
                      </view>
                      <view v-if="approvalWorkflowComment(node)" class="chairman-approval-node-comment">
                        <text>意见</text>
                        <text>{{ approvalWorkflowComment(node) }}</text>
                      </view>
                    </view>
                  </view>
                </view>
              </view>

              <view v-if="erpApprovalHistoryRows.length" class="erp-approval-card-section chairman-approval-section">
                <view class="chairman-approval-section-heading">
                  <text>审批记录</text>
                  <text>{{ erpApprovalHistoryRows.length }} 条</text>
                </view>
                <view v-for="(history, index) in erpApprovalHistoryRows" :key="`approval-history-${index}`" class="erp-approval-workflow-card chairman-approval-record-card">
                  <view class="erp-approval-workflow-card-head">
                    <text>{{ approvalWorkflowTitle(history) }}</text>
                    <text :class="['erp-flow-status', approvalWorkflowTone(history)]">{{ approvalWorkflowStatus(history) }}</text>
                  </view>
                  <text class="erp-approval-workflow-meta">{{ approvalWorkflowMeta(history) }}</text>
                  <text v-if="approvalWorkflowComment(history)" class="erp-approval-workflow-comment">意见：{{ approvalWorkflowComment(history) }}</text>
                </view>
              </view>
            </template>
            <view v-if="canRejectErpApproval || canApproveErpApproval" class="chairman-approval-comment-section">
              <text>审批意见</text>
              <textarea v-model="priceApprovalComment" class="erp-approval-comment" maxlength="500" placeholder="请输入审批意见（选填）" placeholder-class="price-approval-comment-placeholder" />
            </view>
          </view>
        </scroll-view>
        <view v-if="canRejectErpApproval || canApproveErpApproval" class="price-approval-actions chairman-approval-actions">
          <button v-if="canRejectErpApproval" class="price-approval-reject-btn" :disabled="!canSubmitPriceApproval" @click="submitPriceApproval('reject')">驳回</button>
          <button v-if="canApproveErpApproval" class="price-approval-approve-btn" :disabled="!canSubmitPriceApproval" @click="submitPriceApproval('approve')">{{ priceApprovalActionLoading ? '提交中...' : '通过' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="priceApprovalMaterialPopup" type="bottom" :safe-area="false">
      <view class="erp-approval-material-popup">
        <view class="price-approval-popup-head">
          <view>
            <text>{{ erpApprovalDetailTitle }}</text>
            <text>{{ normalizedPriceApprovalDetail.summary.businessNo || '-' }}</text>
          </view>
          <button @click="closePriceApprovalMaterialPopup"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="erp-approval-material-scroll">
          <view v-if="isOutsourceOrderApprovalDetail" class="outsource-pricing-wrap">
            <text class="price-approval-section-title">委外价格审批依据（内部可见）</text>
            <OutsourcePricingDetail :data="priceApprovalDetail" />
          </view>
          <view v-else-if="!erpApprovalDetailCount" class="plain-state">当前审批单暂未返回明细。</view>
          <template v-else>
            <view v-for="(section, sectionIndex) in erpApprovalDetailSections" :key="approvalDetailSectionKey(section, sectionIndex)" class="price-approval-detail-list erp-approval-material-section">
              <view class="erp-approval-section-head">
                <text class="price-approval-section-title">{{ approvalDetailSectionTitle(section) }}</text>
                <text>{{ approvalDetailSectionRows(section).length }} 条</text>
              </view>
              <view v-for="(row, index) in approvalDetailSectionRows(section)" :key="priceApprovalDetailKey(row, index)" class="price-approval-detail-row">
                <view class="price-approval-detail-row-head">
                  <text>{{ approvalDetailPrimaryText(row, index) }}</text>
                  <text>{{ approvalDetailStatus(row) }}</text>
                </view>
                <view class="erp-approval-detail-grid">
                  <view v-for="field in approvalDetailFields(section, row)" :key="field.key">
                    <text>{{ field.label }}</text>
                    <text v-if="isApprovalDrawingField(field)">{{ chairmanDrawingStatusLabel(row) }}</text>
                    <text v-else>{{ field.value }}</text>
                  </view>
                </view>
                <view
                  v-if="chairmanDrawingCanPreview(row) || chairmanDrawingCanDownload(row)"
                  class="chairman-material-card-actions"
                >
                  <button v-if="chairmanDrawingCanPreview(row)" class="chairman-material-action action-preview" @click.stop="previewChairmanDrawing(row)"><uni-icons type="eye" size="15" color="#0f766e" /><text>预览图纸</text></button>
                  <button v-if="chairmanDrawingCanDownload(row)" class="chairman-material-action action-download" @click.stop="downloadChairmanDrawing(row)"><uni-icons type="download" size="15" color="#fff" /><text>下载图纸</text></button>
                </view>
              </view>
            </view>
          </template>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="chairmanMaterialItemEditPopup" type="bottom" :safe-area="false" :is-mask-click="false" @change="onChairmanMaterialItemEditPopupChange">
      <view class="chairman-material-edit-popup">
        <view class="price-approval-popup-head">
          <view>
            <text>修改物料明细</text>
            <text>{{ chairmanMaterialItemEditSubtitle }}</text>
          </view>
          <button :disabled="chairmanMaterialItemEditSubmitting" @click="closeChairmanMaterialItemEdit"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <scroll-view class="chairman-material-edit-scroll" scroll-y>
          <view class="chairman-material-edit-context">
            <view><text>物料名称</text><text>{{ approvalDetailPrimaryText(activeChairmanMaterialEditItem || {}) }}</text></view>
            <view><text>物料编码</text><text>{{ firstText(activeChairmanMaterialEditItem?.materialNo, activeChairmanMaterialEditItem?.material_no, '-') }}</text></view>
          </view>
          <view class="chairman-material-edit-field">
            <text>材质</text>
            <input v-model="chairmanMaterialItemEditForm.materialMark" maxlength="100" placeholder="请输入材质" placeholder-class="price-approval-comment-placeholder" />
          </view>
          <view class="chairman-material-edit-field">
            <text>规格</text>
            <input v-model="chairmanMaterialItemEditForm.specification" maxlength="200" placeholder="请输入规格" placeholder-class="price-approval-comment-placeholder" />
          </view>
          <view class="chairman-material-edit-field">
            <text class="chairman-material-edit-required">修改原因</text>
            <textarea v-model="chairmanMaterialItemEditForm.modifyReason" maxlength="500" :show-confirm-bar="false" placeholder="请填写修改原因" placeholder-class="price-approval-comment-placeholder" />
          </view>
        </scroll-view>
        <view class="chairman-material-edit-actions">
          <button :disabled="chairmanMaterialItemEditSubmitting" @click="closeChairmanMaterialItemEdit">取消</button>
          <button :disabled="chairmanMaterialItemEditSubmitting" @click="saveChairmanMaterialItemEdit">{{ chairmanMaterialItemEditSubmitting ? '保存中...' : '保存修改' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="fullChainPopup" type="center">
      <view class="full-chain-modal">
        <view class="full-chain-head">
          <view>
            <text class="full-chain-title">{{ fullChainWidgetTitle }}</text>
            <text class="full-chain-subtitle">{{ fullChainWidgetSubtitle }}</text>
          </view>
          <button class="full-chain-close" @click="closeFullChainDetail">×</button>
        </view>
        <scroll-view class="full-chain-body" scroll-y>
          <view v-if="fullChainStats.length" class="full-chain-stats">
            <view v-for="stat in fullChainStats" :key="stat.label">
              <text>{{ stat.label }}</text>
              <text>{{ stat.value }}</text>
            </view>
          </view>
          <view v-for="section in fullChainSections" :key="section.title" class="full-chain-section">
            <view class="full-chain-section-head">
              <text>{{ section.title }}</text>
              <text>{{ section.total }}{{ section.unit }}</text>
            </view>
            <view v-if="!section.rows.length" class="full-chain-empty">{{ section.emptyText }}</view>
            <scroll-view v-else class="full-chain-table-scroll" scroll-x>
              <view class="full-chain-table" :style="{ minWidth: fullChainTableWidth(section) }">
                <view class="full-chain-table-row full-chain-table-head" :style="{ gridTemplateColumns: fullChainGridColumns(section) }">
                  <text v-for="column in section.columns" :key="column.key">{{ column.label }}</text>
                </view>
                <view v-for="(row, rowIndex) in section.rows" :key="fullChainRowKey(row, rowIndex)" class="full-chain-table-row" :style="{ gridTemplateColumns: fullChainGridColumns(section) }">
                  <text v-for="column in section.columns" :key="column.key">{{ fullChainCell(row, column.key) }}</text>
                </view>
              </view>
            </scroll-view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="drawerPopup" type="left">
      <view class="drawer">
        <view class="drawer-head">
          <text>董事长</text>
          <button class="drawer-close-btn" @click="drawerPopup?.close()">×</button>
        </view>
        <button :class="drawerLinkClass('todo')" @click="switchTab('todo')"><uni-icons type="checkbox" size="17" color="#0f172a" /><text>待办事项</text></button>
        <button :class="drawerLinkClass('order')" @click="switchTab('order')"><uni-icons type="list" size="17" color="#0f172a" /><text>订单中心</text></button>
        <button :class="drawerLinkClass('chat')" @click="switchTab('chat')"><uni-icons type="plusempty" size="17" color="#0f172a" /><text>新对话</text></button>
        <view class="drawer-section">
          <view class="drawer-title"><uni-icons type="folder" size="18" color="#b45309" /><text>项目</text></view>
          <view v-if="projectLoading" class="session-empty">正在同步项目...</view>
          <view v-else-if="projectError" class="session-empty">{{ projectError }}</view>
          <view v-else-if="!projectRows.length" class="session-empty">暂无项目数据</view>
          <template v-else>
            <button
              v-for="node in visibleProjectTreeRows"
              :key="node.key"
              class="project-row project-tree-row"
              :class="`level-${node.level}`"
              :style="{ paddingLeft: `${14 + node.level * 24}rpx` }"
              @click="handleProjectTreeNode(node)"
            >
              <view class="project-row-main">
                <view class="project-name-line">
                  <uni-icons :type="projectTreeIcon(node)" size="15" :color="projectTreeIconColor(node)" />
                  <text>{{ node.title }}</text>
                  <uni-icons v-if="node.hasChildren" :type="node.expanded ? 'bottom' : 'right'" size="13" color="#94a3b8" />
                </view>
                <text>{{ node.subtitle }}</text>
              </view>
              <view class="project-row-side">
                <text v-if="node.badge" class="project-progress">{{ node.badge }}</text>
                <text v-if="node.date" class="project-date">{{ node.date }}</text>
              </view>
            </button>
          </template>
        </view>
        <view class="drawer-section">
          <view class="drawer-title"><uni-icons type="chat" size="18" color="#64748b" /><text>对话</text></view>
          <reconcile-statement-drawer
            role-key="general_manager"
            role-label="董事长"
            :show-header="false"
            @open-session="openReconcileStatementSession"
          />
          <view v-if="historyLoading" class="session-empty">正在读取对话...</view>
          <view v-else-if="!historyRows.length" class="session-empty">暂无其他对话</view>
          <template v-else>
            <button v-for="session in historyRows" :key="session.sessionId" class="session-row" @click="openHistory(session)">
              <text>{{ session.title }}</text>
              <text>{{ session.timeLabel }}</text>
            </button>
          </template>
        </view>
      </view>
    </uni-popup>
    <DrawingPreviewDialog ref="chairmanDrawingPreviewDialog" />
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { authGuard } from '../../../router/guard'
import { chairmanDisplayText } from '../../../utils/aiWorkbenchDisplay'
import { generalManagerAiConversationApi } from '../api/generalManager/aiConversation'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { assertAgentReconcileAction } from '../api/reconcile/agentContinuation'
import {
  isReconcileConversationSession,
  reconcileStatementReferenceKey
} from '../../../api/reconcile/conversationNavigation'
import ReconcileStatementDrawer from '../../../components/ai/reconcile-statement-drawer.vue'
import RoleAiWorkbenchHeader from '../../../components/ai/RoleAiWorkbenchHeader.vue'
import OutsourcePricingDetail from '../../../components/entrust/OutsourcePricingDetail.vue'
import DrawingPreviewDialog from '../../../components/drawing-preview-dialog/drawing-preview-dialog.vue'
import {
  drawingAuthHeader,
  drawingFileNameFromDisposition,
  drawingResourceMimeType,
  drawingResourceObjectUrl,
  drawingResourcePreviewUrl,
  drawingResourceText,
  downloadDrawingFile,
  fetchDrawingPreviewResource,
  isDxfDrawingResource,
  isImageDrawingResource,
  isPdfDrawingResource,
  resolveDrawingFileUrl
} from '../../../utils/drawingPreviewResource'
import {
  RECONCILE_CONVERSATION_POLL_INTERVAL,
  reconcileConversationIsTerminal,
  reconcileConversationProgressSignature
} from '../utils/reconcileConversationPolling'
import {
  latestReconcileDispute,
  reconcileDisputeLineComparison,
  reconcileDisputeStatementComparison
} from '../../../utils/reconcileDispute'
import {
  buildReconcileDocumentChain,
  reconcileDocumentChainExceptions,
  reconcileDocumentChainNodeNo,
  reconcileDocumentChainNodeStatus,
  reconcileDocumentChainNodeTime,
  reconcileDocumentChainNodeTitle
} from '../utils/reconcileDocumentChain'
import { reconcileWorkflowErrorMessage } from '../utils/reconcileWorkflowApproval'
import {
  dedupeReconcileRoleTasks,
  isReconcileRoleTask
} from '../utils/reconcileRoleTask.js'

const toast = useToast()
const PRICE_APPROVAL_TODO_SOURCE_MODE = 'price_approval_todo'
const currentTab = ref('todo')
const drawerPopup = ref(null)
const fullChainPopup = ref(null)
const selectedFullChainWidget = ref({})
const statementPreviewPopup = ref(null)
const generalManagerReconcilePreviewPopup = ref(null)
const generalManagerReconcileChainPopup = ref(null)
const generalManagerReconcileRejectPopup = ref(null)
const previewStatement = ref({})
const previewFlowVisible = ref(true)
const previewLoading = ref(false)
const reconcileDownloadBusy = ref(false)
const previewSideMode = ref('flow')
const selectedStatementChain = ref(null)
const inputText = ref('')
const messages = ref([])
const sessionId = ref('')
const sessionState = ref({})
const residentSessionId = ref('')
const sending = ref(false)
const todoLoading = ref(false)
const todoItems = ref([])
const readonlyRoleTasks = ref([])
const processedRecordsExpanded = ref(false)
const generalManagerReconcileOpen = ref(false)
const activeGeneralManagerReconcileTask = ref(null)
const activeGeneralManagerReconcileDetail = ref(null)
const generalManagerReconcileLoading = ref(false)
const generalManagerReconcileLoadingTaskKey = ref('')
const generalManagerReconcileSubmittingState = ref({})
const generalManagerReconcileSubmitting = computed(() => generalManagerReconcileTaskSubmittingAction(activeGeneralManagerReconcileTask.value))
const generalManagerReconcileRejectReason = ref('')
const generalManagerReconcileChainRow = ref(null)
const generalManagerReconcileChainNodes = ref([])
const generalManagerReconcileChainLoading = ref(false)
const generalManagerReconcileChainError = ref('')
const generalManagerReconcileConversationDetail = ref(null)
const generalManagerReconcileConversationDetailKey = ref('')
const generalManagerReconcileConversationLoading = ref(false)
const generalManagerReconcileConversationError = ref('')
let generalManagerReconcileConversationLoadToken = 0
let generalManagerReconcileConversationPollTimer = null
let generalManagerReconcileConversationPolling = false
let generalManagerReconcileConversationProgressKey = ''
const priceApprovalPopup = ref(null)
const priceApprovalMaterialPopup = ref(null)
const chairmanMaterialItemEditPopup = ref(null)
const chairmanDrawingPreviewDialog = ref(null)
const priceApprovalLoading = ref(false)
const priceApprovalError = ref('')
const priceApprovalState = ref({})
const selectedPriceApproval = ref(null)
const priceApprovalDetail = ref({})
const priceApprovalDetailLoading = ref(false)
const priceApprovalDetailError = ref('')
const priceApprovalActionLoading = ref(false)
const priceApprovalComment = ref('')
const priceApprovalLineDecisions = ref([])
const activeChairmanMaterialEditItem = ref(null)
const chairmanMaterialItemEditSubmitting = ref(false)
const chairmanMaterialItemEditForm = ref({
  materialMark: '',
  specification: '',
  modifyReason: ''
})
const archivedAllRows = ref([])
const archivedRows = ref([])
const archiveTotal = ref(0)
const archiveLoading = ref(false)
const archiveExpanded = ref(false)
const expandedStatementKey = ref('')
const expandedTodoKey = ref('')
const archiveKeyword = ref('')
const archiveMonth = ref('')
const traceKeyword = ref('')
const traceLoading = ref(false)
const traceRows = ref([])
const projectRows = ref([])
const projectLoading = ref(false)
const projectError = ref('')
const expandedProjectTreeKeys = ref([])
const historyRows = ref([])
const historyLoading = ref(false)
const scrollIntoView = ref('')
const initialized = ref(false)

const generalManagerPromptGroups = [
  {
    title: '全链路查询',
    prompts: [
      '查 M250238 整体进度',
      '看 M250238-P4 当前进度',
      '查看 M250238-P4 模具全链路',
      'M250238-P4 哪些零件影响交付',
      'M250238-P4 P6 卡在哪里',
      '查询 M250238-P4-U2-02 的状态'
    ]
  }
]

const canSend = computed(() => inputText.value.trim().length > 0 && !sending.value)
const priceApprovalRows = computed(() => priceApprovalRowsFromState(priceApprovalState.value))
const normalizedPriceApprovalDetail = computed(() => normalizePriceApprovalDetail(priceApprovalDetail.value))
const priceApprovalDetailRows = computed(() => normalizedPriceApprovalDetail.value.rows)
const isOutsourceOrderApprovalDetail = computed(() => (
  ['outsource_order', 'outsource_order_approval'].includes(normalizedPriceApprovalDetail.value.businessType)
))
const isPriceApprovalTodoDetail = computed(() => (
  isGeneralManagerPriceApprovalTodo(selectedPriceApproval.value)
  && Object.keys(record(record(priceApprovalDetail.value).todo)).length > 0
))
const isReadonlyApprovalDetail = computed(() => {
  const selected = record(selectedPriceApproval.value)
  const detail = normalizedPriceApprovalDetail.value
  return selected.readOnly === true
    || selected.read_only === true
    || selected.historyMode === true
    || selected.history_mode === true
    || detail.readOnly === true
    || detail.historyMode === true
})
const chairmanMaterialItemEditSubtitle = computed(() => {
  const item = activeChairmanMaterialEditItem.value || {}
  return [
    firstText(item.materialNo, item.material_no),
    approvalDetailPrimaryText(item)
  ].filter(Boolean).join(' / ') || '设计订单物料明细'
})
const priceApprovalTodoPending = computed(() => (
  isOpenPriceApprovalStatus(firstText(
    record(priceApprovalDetail.value).todo?.status,
    normalizedPriceApprovalDetail.value.summary.status
  ))
))
const erpApprovalWorkflowRows = computed(() => approvalWorkflowRows(priceApprovalDetail.value))
const erpApprovalHistoryRows = computed(() => approvalHistoryRows(priceApprovalDetail.value))
const erpApprovalDetailSections = computed(() => approvalBusinessDetailSections(priceApprovalDetail.value, priceApprovalDetailRows.value))
const erpApprovalDetailCount = computed(() => erpApprovalDetailSections.value.reduce((total, section) => (
  total + approvalDetailSectionRows(section).length
), 0))
const erpApprovalDetailTitle = computed(() => isOutsourceOrderApprovalDetail.value ? '委外明细' : '审批明细')
const erpApprovalOverviewEntries = computed(() => approvalOverviewEntries(priceApprovalDetail.value))
const erpApprovalActions = computed(() => normalizedPriceApprovalDetail.value.actions)
const outsourceApprovalPricingReady = computed(() => {
  if (normalizedPriceApprovalDetail.value.businessType !== 'outsource_order') return true
  return priceApprovalDetailRows.value.some((row) => [
    row.schedulingReferenceAmount, row.scheduling_reference_amount,
    row.buyerQuoteAmount, row.buyer_quote_amount,
    row.quoteTotalPrice, row.quote_total_price,
    row.finalDealAmount, row.final_deal_amount,
  ].some((value) => value !== undefined && value !== null && value !== ''))
})
const canApproveErpApproval = computed(() => (
  !isReadonlyApprovalDetail.value
    && (isPriceApprovalTodoDetail.value
    ? priceApprovalTodoPending.value && normalizedPriceApprovalDetail.value.summary.canApprove !== false
    : erpApprovalActions.value.includes('approve'))
))
const canRejectErpApproval = computed(() => (
  !isReadonlyApprovalDetail.value
    && (isPriceApprovalTodoDetail.value
    ? priceApprovalTodoPending.value
    : erpApprovalActions.value.includes('reject'))
))
const canSubmitPriceApproval = computed(() => {
  const detail = normalizedPriceApprovalDetail.value
  return !priceApprovalDetailLoading.value
    && !priceApprovalActionLoading.value
    && !priceApprovalDetailError.value
    && outsourceApprovalPricingReady.value
    && isValidPriceApprovalTodoId(detail.todoId || detail.taskId || detail.requestId)
    && (canApproveErpApproval.value || canRejectErpApproval.value)
})
const headTitle = computed(() => {
  if (currentTab.value === 'todo') return '董事长待办事项'
  if (currentTab.value === 'order') return '董事长订单中心'
  return '董事长工作台'
})
const approvalToolSubtitle = computed(() => {
  if (priceApprovalLoading.value && !priceApprovalRows.value.length) return '董事长审批正在读取待办...'
  if (priceApprovalRows.value.length) return `董事长审批待处理 ${priceApprovalRows.value.length} 项`
  return '董事长审批暂无待处理审批'
})
const generalManagerModeItems = computed(() => [
  { key: 'todo', label: '待办事项', icon: 'checkbox', badge: generalManagerPendingCount.value || undefined },
  { key: 'order', label: '订单中心', icon: 'list' },
  { key: 'chat', label: '新对话', icon: 'plusempty' }
])
const todoTaskStats = computed(() => {
  const stats = { pending: 0, inProgress: 0, waitingExternal: 0 }
  todoItems.value.forEach((task) => {
    const status = firstText(task.status, task.statusCode, task.status_code).toLowerCase()
    if (status === 'in_progress') stats.inProgress += 1
    else if (status === 'waiting_external') stats.waitingExternal += 1
    else stats.pending += 1
  })
  return stats
})
const generalManagerReconcileTasks = computed(() => todoItems.value.filter(isGeneralManagerReconcileTask))
const generalManagerOtherTasks = computed(() => todoItems.value.filter((task) => !isGeneralManagerReconcileTask(task)))
const generalManagerPriceApprovalRows = computed(() => priceApprovalRows.value.filter(isGeneralManagerPriceApproval))
const generalManagerAwardApprovalRows = computed(() => priceApprovalRows.value.filter(isGeneralManagerAwardApproval))
const generalManagerPendingCount = computed(() => todoTaskStats.value.pending + priceApprovalRows.value.length)
const generalManagerSummaryCards = computed(() => [
  { key: 'pending', label: '待处理', subtitle: '需要处理的董事长任务', count: generalManagerPendingCount.value, tone: 'active' },
  { key: 'price', label: '价格审批', subtitle: '采购价格与成交待审核', count: generalManagerPriceApprovalRows.value.length, tone: 'warning' },
  { key: 'award', label: '定标审批', subtitle: '委外下单与定标确认', count: generalManagerAwardApprovalRows.value.length, tone: 'warning' },
  { key: 'reconcile', label: '对账确认', subtitle: '采购对账结果待确认', count: generalManagerReconcileTasks.value.length, tone: 'teal' },
  { key: 'processed', label: '已处理记录', subtitle: '审批结果与处理意见', count: readonlyRoleTasks.value.length, tone: 'success' }
])
const activeGeneralManagerReconcileRows = computed(() => {
  const detail = activeGeneralManagerReconcileDetail.value || {}
  return normalizeList(detail.details || detail.detailList || detail.detail_list || detail.rows)
})
const activeGeneralManagerReconcileApprovalSteps = computed(() => {
  const detail = activeGeneralManagerReconcileDetail.value || {}
  return normalizeList(detail.approvalSteps || detail.approval_steps || detail.workflowSteps || detail.workflow_steps || detail.steps)
})
const activeGeneralManagerReconcileLatestDispute = computed(() => latestReconcileDispute(activeGeneralManagerReconcileDetail.value || {}))
const activeGeneralManagerReconcileDisputeComparison = computed(() => reconcileDisputeStatementComparison(activeGeneralManagerReconcileDetail.value || {}))
const activeGeneralManagerReconcileConversation = computed(() => isReconcileConversationSession(record(sessionState.value)))
const activeGeneralManagerReconcileReference = computed(() => {
  const state = record(sessionState.value)
  const procurementContext = record(state.procurementContext)
  const statementId = Number(firstText(procurementContext.statementId, procurementContext.statement_id))
  return {
    statementId: statementId > 0 ? statementId : 0,
    statementNo: firstText(procurementContext.statementNo, procurementContext.statement_no),
    taskId: firstText(
      state.currentTaskId,
      state.current_task_id,
      state.taskId,
      state.task_id,
      procurementContext.taskId,
      procurementContext.task_id
    )
  }
})
function clearGeneralManagerReconcileConversationPollTimer() {
  if (!generalManagerReconcileConversationPollTimer) return
  clearTimeout(generalManagerReconcileConversationPollTimer)
  generalManagerReconcileConversationPollTimer = null
}
function pauseGeneralManagerReconcileConversationPolling() {
  generalManagerReconcileConversationPolling = false
  clearGeneralManagerReconcileConversationPollTimer()
  generalManagerReconcileConversationLoadToken += 1
  generalManagerReconcileConversationLoading.value = false
}
function scheduleGeneralManagerReconcileConversationPoll(detail = generalManagerReconcileConversationDetail.value) {
  clearGeneralManagerReconcileConversationPollTimer()
  if (
    !generalManagerReconcileConversationPolling
    || !activeGeneralManagerReconcileConversation.value
    || (detail && reconcileConversationIsTerminal(detail))
  ) return
  generalManagerReconcileConversationPollTimer = setTimeout(() => {
    generalManagerReconcileConversationPollTimer = null
    void loadGeneralManagerReconcileConversation(true, { background: true })
  }, RECONCILE_CONVERSATION_POLL_INTERVAL)
}
function clearGeneralManagerReconcileConversationDetail() {
  generalManagerReconcileConversationPolling = false
  clearGeneralManagerReconcileConversationPollTimer()
  generalManagerReconcileConversationLoadToken += 1
  generalManagerReconcileConversationDetail.value = null
  generalManagerReconcileConversationDetailKey.value = ''
  generalManagerReconcileConversationLoading.value = false
  generalManagerReconcileConversationError.value = ''
  generalManagerReconcileConversationProgressKey = ''
}
const activeGeneralManagerReconcileConversationStatement = computed(() => record(generalManagerReconcileConversationDetail.value?.statement))
const activeGeneralManagerReconcileConversationRows = computed(() => normalizeList(
  generalManagerReconcileConversationDetail.value?.details
  || generalManagerReconcileConversationDetail.value?.detailList
  || generalManagerReconcileConversationDetail.value?.detail_list
  || generalManagerReconcileConversationDetail.value?.rows
))
const activeGeneralManagerReconcileConversationApprovalSteps = computed(() => normalizeList(
  generalManagerReconcileConversationDetail.value?.approvalSteps
  || generalManagerReconcileConversationDetail.value?.approval_steps
  || generalManagerReconcileConversationDetail.value?.workflowSteps
  || generalManagerReconcileConversationDetail.value?.workflow_steps
  || generalManagerReconcileConversationDetail.value?.steps
))
const activeGeneralManagerReconcileConversationTitle = computed(() => {
  const statement = activeGeneralManagerReconcileConversationStatement.value
  return [
    firstText(statement.statementNo, statement.statement_no, activeGeneralManagerReconcileReference.value.statementNo, '正式对账单'),
    firstText(statement.statusLabel, statement.status_label, statement.status)
  ].filter(Boolean).join(' · ')
})
const activeGeneralManagerReconcileConversationSummaryItems = computed(() => {
  const statement = activeGeneralManagerReconcileConversationStatement.value
  const rows = activeGeneralManagerReconcileConversationRows.value
  const currency = firstText(statement.currency, rows[0]?.currency, 'CNY')
  return [
    { label: '对账单号', value: firstText(statement.statementNo, statement.statement_no, activeGeneralManagerReconcileReference.value.statementNo, '-') },
    { label: '对账月份', value: firstText(statement.statementMonth, statement.statement_month, '-') },
    { label: '对账对象', value: firstText(statement.partnerName, statement.partner_name, '-') },
    { label: '明细数量', value: `${rows.length} 条` },
    { label: '价税合计', value: generalManagerReconcileMoney(statement.amountWithTax ?? statement.amount_with_tax ?? 0, currency) }
  ]
})
const generalManagerReconcileChainTitle = computed(() => displayText(
  generalManagerReconcileChainRow.value?.ledgerNo ||
  generalManagerReconcileChainRow.value?.ledger_no ||
  generalManagerReconcileChainRow.value?.partName ||
  generalManagerReconcileChainRow.value?.part_name,
  '对账流水'
))
const generalManagerReconcileChainSubject = computed(() => displayText(
  generalManagerReconcileChainRow.value?.materialName ||
  generalManagerReconcileChainRow.value?.material_name ||
  generalManagerReconcileChainRow.value?.partName ||
  generalManagerReconcileChainRow.value?.part_name ||
  generalManagerReconcileChainRow.value?.materialCode ||
  generalManagerReconcileChainRow.value?.material_code ||
  generalManagerReconcileChainRow.value?.partNo ||
  generalManagerReconcileChainRow.value?.part_no,
  '-'
))
const generalManagerReconcileChainMoldAssembly = computed(() => [
  displayText(generalManagerReconcileChainRow.value?.moldNo || generalManagerReconcileChainRow.value?.mold_no, ''),
  displayText(generalManagerReconcileChainRow.value?.assemblyNo || generalManagerReconcileChainRow.value?.assembly_no, '')
].filter(Boolean).join(' / ') || '-')
const generalManagerReconcileChainAmount = computed(() => generalManagerReconcileMoney(
  generalManagerReconcileChainRow.value?.amountWithTax ?? generalManagerReconcileChainRow.value?.amount_with_tax
))
const archiveTotalText = computed(() => `${archiveTotal.value || archivedRows.value.length || 0} 条`)
const fullChainWidgetTitle = computed(() => displayText(selectedFullChainWidget.value.title || selectedFullChainWidget.value.label, '全链路详情'))
const fullChainWidgetSubtitle = computed(() => displayText(selectedFullChainWidget.value.subtitle || selectedFullChainWidget.value.description || selectedFullChainWidget.value.desc, '项目总览（只读）'))
const fullChainStats = computed(() => normalizeList(selectedFullChainWidget.value.stats).map((stat, index) => ({
  label: displayText(stat.label || stat.name || `指标${index + 1}`, `指标${index + 1}`),
  value: displayText(stat.value ?? stat.count ?? stat.total, '0')
})))
const fullChainSections = computed(() => normalizeList(selectedFullChainWidget.value.sections).map(normalizeFullChainSection).filter((section) => section.title))
const fullChainDefaultSectionTitles = ['状态节点', '零件明细']
const previewStatementNo = computed(() => {
  const statement = statementRecord(previewStatement.value || {})
  return displayText(firstValue(statement, ['statementNo', 'statement_no', 'statementId', 'statement_id', 'no', 'code', 'id']), '对账单')
})
const previewSummaryFields = computed(() => [
  { label: '对账单号', value: previewStatementNo.value },
  { label: '月份', value: statementPeriod(previewStatement.value) },
  { label: '币种', value: statementCurrency(previewStatement.value) },
  { label: '状态', value: statementNode(previewStatement.value) },
  { label: '未税金额', value: statementAmount(previewStatement.value, 'withoutTax') },
  { label: '税额', value: statementAmount(previewStatement.value, 'tax') },
  { label: '价税合计', value: statementAmount(previewStatement.value, 'withTax') },
  { label: '税率', value: statementTaxRate(previewStatement.value) },
  { label: '抹零', value: statementAmount(previewStatement.value, 'rounding') },
  { label: '协商扣款', value: statementAmount(previewStatement.value, 'adjust') },
  { label: '最终金额', value: statementAmount(previewStatement.value, 'final') },
  { label: '金额口径', value: statementAmountBasis(previewStatement.value), wide: true },
  { label: '说明', value: statementPreviewNote(previewStatement.value), wide: true }
])
const previewDetailRows = computed(() => {
  const statement = statementRecord(previewStatement.value || {})
  return normalizeList(
    statement.details
      || statement.detailList
      || statement.detail_list
      || statement.items
      || statement.rows
      || statement.lines
      || statement.previewRows
      || statement.preview_rows
      || statement.statementDetails
      || statement.statement_details
      || statement.rawDetail?.details
      || statement.rawDetail?.detailList
      || statement.rawDetail?.detail_list
      || statement.rawDetail?.rows
  )
})
const previewRows = computed(() => {
  const statement = statementRecord(previewStatement.value || {})
  const rows = previewDetailRows.value
  if (rows.length) {
    return rows.slice(0, 12).map((row, index) => ({
      key: displayText(row.id || row.no || row.code || index, index),
      index: index + 1,
      time: formatStatementCellTime(firstValue(row, ['occurTime', 'occur_time', 'createdAt', 'created_at', 'billTime', 'bill_time'])),
      no: displayText(firstValue(row, ['documentNo', 'document_no', 'sourceNo', 'source_no', 'billNo', 'bill_no', 'inboundNo', 'inbound_no', 'returnNo', 'return_no', 'deliveryNo', 'delivery_no', 'purchaseOrderNo', 'purchase_order_no', 'ledgerNo', 'ledger_no', 'no', 'code']), '-'),
      type: bizTypeText(firstValue(row, ['bizType', 'biz_type', 'businessType', 'business_type', 'type', 'category'])),
      mold: displayText(firstValue(row, ['moldNo', 'mold_no', 'modelNo', 'model_no', 'projectNo', 'project_no']), '-'),
      amount: moneyText(firstValue(row, ['amountWithTax', 'amount_with_tax', 'amount', 'totalAmount', 'total_amount', 'payableAmount', 'payable_amount'])),
      source: row
    }))
  }
  return [
    {
      key: 'summary',
      index: 1,
      time: statementDate(statement),
      no: previewStatementNo.value,
      type: displayText(statement.bizType || statement.biz_type || statement.type, '对账单'),
      mold: displayText(statement.moldNo || statement.mold_no || statement.projectNo || statement.project_no, '-'),
      amount: statementAmount(previewStatement.value, 'final'),
      source: statement
    }
  ]
})
const selectedChainSource = computed(() => {
  return selectedStatementChain.value?.source
    || selectedStatementChain.value
    || previewRows.value[0]?.source
    || previewStatement.value
    || {}
})
const selectedChainTitle = computed(() => displayText(firstValue(selectedChainSource.value, [
  'sourceChainNo',
  'source_chain_no',
  'chainNo',
  'chain_no',
  'documentChainNo',
  'document_chain_no',
  'documentNo',
  'document_no',
  'sourceNo',
  'source_no',
  'billNo',
  'bill_no',
  'no',
  'code'
]), previewRows.value[0]?.no || previewStatementNo.value))
const selectedChainSummary = computed(() => {
  const source = selectedChainSource.value
  return [
    {
      label: '模具/零件',
      value: displayText(firstValue(source, ['moldNo', 'mold_no', 'modelNo', 'model_no', 'projectNo', 'project_no', 'partNo', 'part_no', 'itemCode', 'item_code']), '-')
    },
    {
      label: '金额',
      value: moneyText(firstValue(source, ['amountWithTax', 'amount_with_tax', 'amount', 'totalAmount', 'total_amount', 'payableAmount', 'payable_amount']))
    },
    {
      label: '异议金额',
      value: moneyText(firstValue(source, ['disputeAmount', 'dispute_amount', 'exceptionAmount', 'exception_amount', 'abnormalAmount', 'abnormal_amount', 'differenceAmount', 'difference_amount'])),
      danger: true
    }
  ]
})
const selectedChainDocs = computed(() => {
  const source = selectedChainSource.value
  const chainText = displayText(firstValue(source, [
    'sourceChainText',
    'source_chain_text',
    'documentChainText',
    'document_chain_text',
    'chainText',
    'chain_text'
  ]), '')
  const docs = [
    ['采购单', firstValue(source, ['purchaseOrderNo', 'purchase_order_no', 'poNo', 'po_no'])],
    ['发货单', firstValue(source, ['deliveryNo', 'delivery_no', 'shipmentNo', 'shipment_no', 'sendNo', 'send_no'])],
    ['入库单', firstValue(source, ['inboundNo', 'inbound_no', 'receiveNo', 'receive_no'])],
    ['退货单', firstValue(source, ['returnNo', 'return_no'])],
    ['质检单', firstValue(source, ['inspectionNo', 'inspection_no', 'qualityNo', 'quality_no', 'qcNo', 'qc_no'])],
    ['异常单', firstValue(source, ['exceptionNo', 'exception_no', 'abnormalNo', 'abnormal_no'])]
  ]
    .filter(([, value]) => value || value === 0)
    .map(([label, value]) => ({ label, value: displayText(value, '-') }))
  if (!docs.length && chainText) return [{ label: '单据链', value: chainText }]
  return docs.length ? docs : [{ label: '单据链', value: '暂无单据链明细' }]
})
const selectedChainNote = computed(() => displayText(firstValue(selectedChainSource.value, [
  'disputeReason',
  'dispute_reason',
  'exceptionReason',
  'exception_reason',
  'abnormalReason',
  'abnormal_reason',
  'remark',
  'note',
  'description'
]), '暂无异议说明。'))
const previewFlowNodes = computed(() => {
  const statement = statementRecord(previewStatement.value || {})
  const nodes = normalizeList(
    statement.workflowNodes
      || statement.workflow_nodes
      || statement.processNodes
      || statement.process_nodes
      || statement.approvalNodes
      || statement.approval_nodes
      || statement.flowNodes
      || statement.flow_nodes
      || statement.workflowProgress?.nodes
      || statement.workflowProgress?.records
      || statement.workflowProgress?.steps
      || statement.workflowProgress?.list
      || statement.workflow_progress?.nodes
      || statement.workflow_progress?.records
      || statement.workflow_progress?.steps
      || statement.workflow_progress?.list
      || statement.rawDetail?.workflowNodes
      || statement.rawDetail?.workflow_nodes
      || statement.rawDetail?.workflowProgress?.nodes
      || statement.rawDetail?.workflowProgress?.records
  )
  if (nodes.length) {
    return nodes.map((node, index) => normalizeFlowNode(node, index))
  }
  const row = previewStatement.value || {}
  const date = statementDate(row)
  const statementNo = previewStatementNo.value
  const partner = statementPartner(row)
  return [
    { key: 'purchase-submit', title: '采购主管提交对账', status: '已通过', time: date, ...flowActor('采购主管', statementNo, '采购主管通过') },
    {
      key: 'quality-warehouse',
      title: '品质/仓库并行通过',
      status: '已通过',
      time: date,
      ...flowActor('品质 / 仓库', '品质 / 仓库', '品质、仓库已同意'),
      children: [
        { key: 'warehouse', ...flowActor('仓库', '孙宁', '仓库通过，同意') },
        { key: 'quality', ...flowActor('品质', '何雅', '品质通过，同意') }
      ]
    },
    { key: 'purchase-pass', title: '采购主管通过', status: '已通过', time: date, ...flowActor('采购主管', '赵六', '采购主管通过') },
    { key: 'finance-pass', title: '财务通过', status: '已通过', time: date, ...flowActor('财务', '陈财务', '财务通过') },
    { key: 'general-pass', title: '董事长通过', status: '已通过', time: date, ...flowActor('董事长', '刘七', '董事长通过') },
    { key: 'internal-complete', title: '内部确认完成，转对账方', status: '已完成', time: date, ...flowActor('系统', '系统', '内部确认完成，转对账方') },
    { key: 'supplier-dispute', title: '对账方金额异议', status: '已提交', time: date, ...flowActor('对账方', partner, '对账方金额异议') },
    { key: 'purchase-dispute', title: '采购主管处理异议', status: '已通过', time: date, ...flowActor('采购主管', '赵六', '采购主管处理异议') },
    { key: 'finance-dispute', title: '财务人员复核异议', status: '已通过', time: date, ...flowActor('财务', '陈财务', '财务人员已通过金额异议复核') },
    { key: 'general-dispute', title: '董事长审批异议', status: '已通过', time: date, ...flowActor('董事长', '刘七', '董事长已通过金额异议审批') },
    { key: 'supplier-confirm', title: '对账方再次确认', status: statementNode(row), time: date, ...flowActor('对账方', partner, '对账方已确认对账结果') },
    { key: 'archive', title: '归档', status: '已完成', time: date, ...flowActor('系统', '系统', '对账单已归档') }
  ]
})

function drawerLinkClass(tab) {
  return currentTab.value === tab ? 'drawer-link active' : 'drawer-link'
}

function displayText(value, fallback = '-') {
  if (value === undefined || value === null || String(value).trim() === '') return fallback
  return String(value).trim()
}

function firstValue(source = {}, keys = []) {
  for (const key of keys) {
    const value = source?.[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') return value
  }
  return ''
}

function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.projects)) return value.projects
  if (Array.isArray(value?.data?.projects)) return value.data.projects
  if (Array.isArray(value?.list)) return value.list
  if (Array.isArray(value?.records)) return value.records
  if (Array.isArray(value?.activeTasks)) return value.activeTasks
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.tasks)) return value.tasks
  return []
}

function collectNestedValues(source, keys = []) {
  const result = []
  const walk = (value) => {
    if (!value || typeof value !== 'object') return
    for (const key of keys) {
      const text = firstText(value[key])
      if (text) result.push(text)
    }
    for (const childKey of ['molds', 'categories', 'splitGroups', 'suppliers', 'children', 'items']) {
      const children = Array.isArray(value[childKey]) ? value[childKey] : []
      children.forEach(walk)
    }
  }
  walk(source)
  return result
}

function firstNestedText(source, keys = []) {
  return collectNestedValues(source, keys)[0] || ''
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) {
      return String(value).trim()
    }
  }
  return ''
}

function erpApprovalDecision(response = {}) {
  const data = record(response.data)
  const nested = record(data.data)
  return firstText(response.decision, data.decision, nested.decision)
}

function isErpApprovalSubmitted(response = {}) {
  const decision = erpApprovalDecision(response)
  return decision.endsWith('.submitted') || decision.endsWith('.submitted_refresh_failed')
}

function erpApprovalResponseError(response = {}, fallback = 'ERP 审批请求失败') {
  const data = record(response.data)
  const nested = record(data.data)
  const errorCode = firstText(
    response.errorCode,
    data.errorCode,
    data.error_code,
    nested.errorCode,
    nested.error_code
  )
  const traceId = firstText(response.traceId, data.traceId, data.trace_id, nested.traceId, nested.trace_id)
  const message = firstText(
    data.assistant_message,
    data.assistantMessage,
    nested.assistant_message,
    nested.assistantMessage,
    nested.message,
    response.message,
    fallback
  )
  return Object.assign(new Error(message), { code: errorCode, traceId })
}

function erpApprovalFailureMessage(error, fallback) {
  const code = firstText(error?.code)
  const message = {
    ERP_APPROVAL_UNAUTHORIZED: '登录凭证已失效，请重新登录后读取 ERP 审批。',
    ERP_APPROVAL_FORBIDDEN: '当前 ERP 账号无权访问董事长审批，请确认 management-system 已分配董事长或代理董事长角色。',
    ERP_APPROVAL_VERSION_CONFLICT: '审批任务版本已变化，请刷新后重试。',
    ERP_APPROVAL_TASK_NOT_FOUND: '审批任务状态已变化，请刷新列表。',
    ERP_APPROVAL_COMMENT_REQUIRED: '请填写 ERP 要求的审批意见后重试。'
  }[code] || error?.message || fallback
  const traceId = firstText(error?.traceId)
  return traceId ? `${message}（追踪号：${traceId}）` : message
}

function firstNumber(...values) {
  for (const value of values) {
    if (value === undefined || value === null || value === '') continue
    const number = Number(value)
    if (Number.isFinite(number)) return number
  }
  return null
}

function cleanRecord(value = {}) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined && item !== null && item !== '')
  )
}

function extractPriceApprovalState(response = {}) {
  const data = record(response.data)
  const payload = record(data.data)
  const state = record(response.state || data.state)
  return record(
    state.approvalState
      || state.approval_state
      || state.generalManagerPriceApproval
      || state.general_manager_price_approval
      || data.approvalState
      || data.approval_state
      || payload.approvalState
      || payload.approval_state
      || (Array.isArray(state.rows) ? state : null)
  )
}

function extractPriceApprovalDetail(response = {}) {
  const data = record(response.data)
  const payload = record(data.data)
  const state = extractPriceApprovalState(response)
  const detail = record(state.detail || data.detail || payload.detail)
  if (Object.keys(detail).length) {
    const detailWidget = record(
      data.detailWidget
        || data.detail_widget
        || payload.detailWidget
        || payload.detail_widget
        || state.detailWidget
        || state.detail_widget
    )
    const interaction = record(data.interaction || payload.interaction || state.interaction)
    const selected = record(state.selected || data.selected || payload.selected)
    return {
      ...detail,
      ...(Object.keys(detailWidget).length ? { detailWidget } : {}),
      ...(Object.keys(interaction).length ? { interaction } : {}),
      ...(Object.keys(selected).length ? { selected } : {})
    }
  }
  if (data.task || data.detailWidget || data.interaction || data.selected) return data
  if (payload.task || payload.detailWidget || payload.interaction || payload.selected) return payload
  return record(
    state.detailWidget
      || state.detail_widget
      || data.detailWidget
      || data.detail_widget
      || payload.detailWidget
      || payload.detail_widget
  )
}

function priceApprovalApiMessage(response = {}, fallback = '价格审批请求失败') {
  const data = record(response.data)
  const payload = record(data.data)
  return firstText(
    data.assistant_message,
    data.assistantMessage,
    payload.assistant_message,
    payload.assistantMessage,
    payload.message,
    response.message,
    fallback
  )
}

function priceApprovalRowsFromState(state = {}) {
  const source = record(state)
  const inbox = record(source.inbox)
  return normalizeList(source.rows || source.items || source.tasks || inbox.rows)
}

function isGeneralManagerPriceApproval(row = {}) {
  const item = record(row)
  const source = record(item.payload)
  const route = record(source.routeQuery || source.route_query)
  const businessType = firstText(
    item.businessType,
    item.business_type,
    item.sourceBizType,
    item.source_biz_type,
    source.businessType,
    source.business_type,
    source.sourceBizType,
    source.source_biz_type,
    route.businessType,
    route.business_type
  ).toLowerCase()
  const profile = firstText(
    item.profile,
    item.approvalProfile,
    item.approval_profile,
    source.profile,
    source.approvalProfile,
    source.approval_profile,
    route.profile,
    route.approvalProfile,
    route.approval_profile
  ).toLowerCase()
  const title = firstText(item.title, record(item.summary).title, item.summary, source.title, record(source.summary).title)
  return businessType === 'purchase_price_approval'
    || profile === 'general_manager_price'
    || profile === 'general_manager_price_approval'
    || title.includes('价格审批')
}

function isGeneralManagerAwardApproval(row = {}) {
  const businessType = approvalBusinessTypeFromRow(row)
  const source = record(row)
  const payload = record(source.payload)
  const title = firstText(source.title, record(source.summary).title, payload.title)
  return ['outsource_order', 'outsource_order_approval', 'supplier_award', 'procurement_award'].includes(businessType)
    || /定标|委外下单/.test(title)
}

function priceApprovalSourceMode(row = {}) {
  const item = record(row)
  const payload = record(item.payload)
  const route = record(payload.routeQuery || payload.route_query || item.routeQuery || item.route_query)
  return firstText(
    item.sourceMode,
    item.source_mode,
    payload.sourceMode,
    payload.source_mode,
    route.sourceMode,
    route.source_mode
  ).toLowerCase()
}

function approvalBusinessTypeFromRow(row = {}) {
  const item = record(row)
  const payload = record(item.payload)
  const route = record(payload.routeQuery || payload.route_query || item.routeQuery || item.route_query)
  return firstText(
    item.businessType,
    item.business_type,
    item.sourceBizType,
    item.source_biz_type,
    payload.businessType,
    payload.business_type,
    payload.sourceBizType,
    payload.source_biz_type,
    route.businessType,
    route.business_type
  ).toLowerCase()
}

function approvalRequestId(row = {}) {
  const item = record(row)
  const payload = record(item.payload)
  const route = record(payload.routeQuery || payload.route_query || item.routeQuery || item.route_query)
  return firstText(
    item.requestId,
    item.request_id,
    item.businessId,
    item.business_id,
    payload.requestId,
    payload.request_id,
    payload.businessId,
    payload.business_id,
    route.requestId,
    route.request_id,
    route.businessId,
    route.business_id
  )
}

function approvalInstanceId(row = {}) {
  const item = record(row)
  const payload = record(item.payload)
  const route = record(payload.routeQuery || payload.route_query || item.routeQuery || item.route_query)
  return firstText(
    item.instanceId,
    item.instance_id,
    payload.instanceId,
    payload.instance_id,
    route.instanceId,
    route.instance_id
  )
}

function approvalProcessCode(row = {}) {
  const item = record(row)
  const payload = record(item.payload)
  const route = record(payload.routeQuery || payload.route_query || item.routeQuery || item.route_query)
  return firstText(
    item.processCode,
    item.process_code,
    item.templateCode,
    item.template_code,
    payload.processCode,
    payload.process_code,
    route.processCode,
    route.process_code
  )
}

function priceApprovalTodoId(row = {}) {
  const item = record(row)
  const payload = record(item.payload)
  const route = record(payload.routeQuery || payload.route_query || item.routeQuery || item.route_query)
  return firstText(
    item.id,
    item.taskId,
    item.task_id,
    item.todoId,
    item.todo_id,
    payload.id,
    payload.taskId,
    payload.task_id,
    payload.todoId,
    payload.todo_id,
    route.id,
    route.taskId,
    route.task_id,
    route.todoId,
    route.todo_id
  )
}

function isValidPriceApprovalTodoId(value) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0
}

function isGeneralManagerPriceApprovalTodo(row = {}) {
  const source = record(row)
  if (
    source.historyMode === true
    || source.history_mode === true
    || source.readOnly === true
    || source.read_only === true
    || firstText(source.focusSection, source.focus_section).toLowerCase() === 'approval_history'
  ) return false
  const todoId = priceApprovalTodoId(row)
  return isGeneralManagerPriceApproval(row)
    && (priceApprovalSourceMode(row) === PRICE_APPROVAL_TODO_SOURCE_MODE || isErpPriceApprovalRoleTask(row))
    && isValidPriceApprovalTodoId(todoId)
}

function normalizePriceApprovalDetail(value = {}) {
  const source = record(value)
  const data = record(source.data)
  const selected = record(selectedPriceApproval.value)
  const selectedPayload = record(selected.payload)
  const selectedRoute = record(selectedPayload.routeQuery || selectedPayload.route_query)
  const request = record(source.request || data.request)
  const todo = record(source.todo || data.todo)
  const task = record(source.task || data.task || todo)
  const authoritativeSelected = record(source.selected || data.selected)
  const summarySource = record(source.summary || data.summary)
  const detailWidget = record(source.detailWidget || source.detail_widget || data.detailWidget || data.detail_widget)
  const interaction = record(source.interaction || data.interaction)
  const widgetSections = normalizeList(detailWidget.sections)
  const widgetDetailRows = widgetSections
    .filter((section) => !isApprovalWorkflowSection(section))
    .flatMap((section) => normalizeList(section.rows))
  const workflow = record(source.workflow || data.workflow)
  const progress = record(source.progress || data.progress)
  const instance = record(source.instance || data.instance || workflow.instance || progress.instance)
  const manualDispatch = record(source.manualDispatch || source.manual_dispatch || data.manualDispatch || data.manual_dispatch)
  const rawRows = [
    source.rows,
    source.details,
    source.items,
    source.materials,
    data.rows,
    data.details,
    data.items,
    data.materials,
    widgetDetailRows
  ].map(normalizeList).reduce((longest, candidate) => (
    candidate.length > longest.length ? candidate : longest
  ), [])
  const rows = rawRows.map(normalizePriceApprovalRow)
  const nodes = normalizeList(source.nodes || source.workflowNodes || data.nodes || data.workflowNodes)
  const pendingNode = nodes.find((node) => isPendingPriceRow(node)) || {}
  const materialCount = firstNumber(
    summarySource.materialCount,
    summarySource.material_count,
    source.materialCount,
    source.material_count,
    selected.materialCount,
    record(selected.summary).materialCount,
    rows.length
  ) ?? 0
  const explicitPendingCount = firstNumber(
    summarySource.pendingCount,
    summarySource.pending_count,
    source.pendingCount,
    source.pending_count,
    selected.pendingCount,
    record(selected.summary).pendingCount
  )
  const pendingCount = explicitPendingCount ?? rows.filter(isPendingPriceRow).length
  const selectedTodoId = priceApprovalTodoId(selected)
  const todoId = firstText(
    source.todoId,
    source.todo_id,
    todo.id,
    todo.todoId,
    todo.todo_id,
    task.todoId,
    task.todo_id,
    selectedTodoId
  )
  const businessNo = firstText(
    summarySource.businessNo,
    summarySource.business_no,
    todo.businessNo,
    todo.business_no,
    source.businessNo,
    source.business_no,
    source.requestNo,
    source.request_no,
    request.businessNo,
    request.business_no,
    request.requestNo,
    request.request_no,
    selected.businessNo,
    selected.business_no,
    selected.requestNo,
    selected.request_no
  )
  const historyMode = [source, data, selected, authoritativeSelected].some((candidate) => {
    const value = record(candidate)
    return value.historyMode === true
      || value.history_mode === true
      || String(value.focusSection || value.focus_section || '').toLowerCase() === 'approval_history'
  })
  const readOnly = historyMode || [source, data, selected, authoritativeSelected].some((candidate) => {
    const value = record(candidate)
    return value.readOnly === true || value.read_only === true
  })
  return {
    summary: {
      title: firstText(summarySource.title, todo.title, source.title, request.title, selected.title, detailWidget.title, '审批详情'),
      businessNo,
      supplierName: firstText(
        summarySource.supplierName,
        summarySource.supplier_name,
        source.supplierName,
        source.supplier_name,
        request.supplierName,
        request.supplier_name,
        selected.supplierName,
        selected.supplier_name,
        rows[0]?.supplierName
      ),
      materialCount,
      pendingCount,
      quotedSupplierCount: firstNumber(
        summarySource.quotedSupplierCount,
        summarySource.quoted_supplier_count,
        source.quotedSupplierCount,
        source.quoted_supplier_count
      ) ?? 0,
      canApprove: summarySource.canApprove ?? summarySource.can_approve ?? source.canApprove ?? source.can_approve,
      status: firstText(
        summarySource.statusLabel,
        summarySource.status,
        source.statusLabel,
        source.status_label,
        source.status,
        todo.status,
        selected.statusLabel,
        selected.status_label,
        selected.status,
        '待审批'
      ),
      nodeName: chairmanDisplayText(firstText(
        summarySource.nodeName,
        summarySource.node_name,
        source.nodeName,
        source.node_name,
        todo.nodeName,
        todo.node_name,
        task.nodeName,
        task.node_name,
        selected.nodeName,
        selected.node_name,
        pendingNode.nodeName,
        pendingNode.node_name,
        instance.currentNodeName,
        instance.current_node_name,
        '董事长审批'
      )),
      processName: approvalProcessLabel(firstText(
        instance.processName,
        instance.process_name,
        source.processName,
        source.process_name,
        request.processName,
        request.process_name,
        selected.processName,
        selected.process_name,
        instance.processCode,
        instance.process_code,
        source.processCode,
        source.process_code,
        request.processCode,
        request.process_code,
        selected.processCode,
        selected.process_code,
        selectedRoute.processCode,
        selectedRoute.process_code,
        authoritativeSelected.processCode,
        authoritativeSelected.process_code,
        approvalBusinessTypeLabel({
          businessType: firstText(source.businessType, source.business_type, authoritativeSelected.businessType, authoritativeSelected.business_type, selected.businessType, selected.business_type)
        })
      )),
      initiatorName: firstText(
        instance.initiatorName,
        instance.initiator_name,
        source.initiatorName,
        source.initiator_name,
        request.initiatorName,
        request.initiator_name,
        selected.initiatorName,
        selected.initiator_name,
        selected.createdByName,
        selected.created_by_name
      ),
      startTime: firstText(
        instance.startTime,
        instance.start_time,
        source.startTime,
        source.start_time,
        request.createdAt,
        request.created_at,
        selected.createdAt,
        selected.created_at
      )
    },
    rows,
    approvalIds: normalizeList(source.approvalIds || source.approval_ids || data.approvalIds || data.approval_ids),
    taskId: firstText(source.taskId, source.task_id, task.taskId, task.task_id, task.id, todoId),
    todoId,
    requestId: firstText(source.requestId, source.request_id, request.requestId, request.request_id, request.id, todoId),
    instanceId: firstText(source.instanceId, source.instance_id, request.instanceId, request.instance_id, selected.instanceId, selected.instance_id, selectedRoute.instanceId, selectedRoute.instance_id),
    processCode: firstText(source.processCode, source.process_code, request.processCode, request.process_code, selected.processCode, selected.process_code, selectedRoute.processCode, selectedRoute.process_code),
    approvalVersion: firstText(
      source.approvalVersion,
      source.approval_version,
      source.statusVersion,
      source.status_version,
      manualDispatch.approvalVersion,
      manualDispatch.approval_version,
      manualDispatch.statusVersion,
      manualDispatch.status_version,
      request.approvalVersion,
      request.approval_version,
      request.statusVersion,
      request.status_version,
      task.version,
      task.approvalVersion,
      task.approval_version,
      task.statusVersion,
      task.status_version,
      selected.approvalVersion,
      selected.approval_version,
      selectedPayload.approvalVersion,
      selectedPayload.approval_version,
      selectedRoute.approvalVersion,
      selectedRoute.approval_version,
      authoritativeSelected.version,
      authoritativeSelected.updatedAt,
      authoritativeSelected.updated_at,
      authoritativeSelected.createdAt,
      authoritativeSelected.created_at
    ),
    businessType: firstText(
      source.businessType,
      source.business_type,
      request.businessType,
      request.business_type,
      authoritativeSelected.businessType,
      authoritativeSelected.business_type,
      selected.businessType,
      selected.business_type
    ),
    sourceMode: firstText(
      source.sourceMode,
      source.source_mode,
      task.sourceMode,
      task.source_mode,
      authoritativeSelected.sourceMode,
      authoritativeSelected.source_mode,
      selected.sourceMode,
      selected.source_mode,
      PRICE_APPROVAL_TODO_SOURCE_MODE
    ),
    readOnly,
    historyMode,
    actions: normalizeApprovalDetailActions({
      source,
      data,
      interaction,
      authoritativeSelected,
      selected
    })
  }
}

function normalizeApprovalDetailActions({
  source = {},
  data = {},
  interaction = {},
  authoritativeSelected = {},
  selected = {}
} = {}) {
  const values = record(interaction.values)
  const actionField = normalizeList(interaction.schema).find((field) => firstText(field.name, field.key).toLowerCase() === 'action')
  const candidates = [
    ...normalizeList(source.actions),
    ...normalizeList(data.actions),
    ...normalizeList(authoritativeSelected.actions),
    ...normalizeList(selected.actions),
    ...normalizeList(values.actions),
    ...normalizeList(values.allowedActions || values.allowed_actions),
    ...normalizeList(actionField?.options)
  ]
  const actions = candidates
    .map((action) => {
      const item = record(action)
      return firstText(item.value, item.action, item.key, item.name, action).toLowerCase()
    })
    .filter((action) => ['approve', 'reject'].includes(action))

  const defaultAction = firstText(values.action, interaction.action).toLowerCase()
  if (['approve', 'reject'].includes(defaultAction)) actions.push(defaultAction)
  if (values.rejectSupported === true || values.reject_supported === true) actions.push('reject')
  if (values.approveSupported === true || values.approve_supported === true) actions.push('approve')

  return [...new Set(actions)]
}

function normalizePriceApprovalRow(row = {}) {
  const source = record(row)
  const supplierCandidates = normalizeList(source.supplierCandidates || source.supplier_candidates).map((candidate) => ({
    ...candidate,
    supplierId: firstNumber(candidate.supplierId, candidate.supplier_id),
    supplierName: firstText(candidate.supplierName, candidate.supplier_name, candidate.supplierCode, candidate.supplier_code, '供应商'),
    label: firstText(candidate.supplierName, candidate.supplier_name, candidate.supplierCode, candidate.supplier_code, '供应商')
  }))
  return {
    ...source,
    id: firstNumber(source.id, source.approvalId, source.approval_id),
    approvalId: firstNumber(source.approvalId, source.approval_id, source.id),
    sequence: firstNumber(source.sequence, source.seq),
    materialName: firstText(source.materialName, source.material_name, source.itemName, source.item_name, source.name, '-'),
    specification: firstText(source.specification, source.specRaw, source.spec_raw, source.spec, source.model, source.size, '-'),
    supplierName: firstText(source.supplierName, source.supplier_name, source.supplier, source.lowestSupplierName, source.lowest_supplier_name, '-'),
    lowestSupplierName: firstText(source.lowestSupplierName, source.lowest_supplier_name, source.supplierName, source.supplier_name, '-'),
    beforePrice: source.beforePrice ?? source.before_price ?? source.referencePrice ?? source.reference_price ?? source.quotedPrice ?? source.quoted_price ?? source.accountingUnitPrice ?? source.accounting_unit_price,
    afterPrice: source.afterPrice ?? source.after_price ?? source.approvalPrice ?? source.approval_price ?? source.approvedPrice ?? source.approved_price ?? source.unitPrice ?? source.unit_price,
    approvedUnitPrice: source.approvedUnitPrice ?? source.approved_unit_price ?? source.afterPrice ?? source.after_price,
    orderSupplierId: firstNumber(source.orderSupplierId, source.order_supplier_id),
    orderSupplierName: firstText(source.orderSupplierName, source.order_supplier_name),
    orderUnitPrice: source.orderUnitPrice ?? source.order_unit_price,
    orderDeliveryDate: firstText(source.orderDeliveryDate, source.order_delivery_date),
    supplierCandidates,
    status: firstText(source.statusLabel, source.status_label, source.status, source.state, '待审批')
  }
}

function priceApprovalRowId(row = {}, index = 0) {
  return firstNumber(row.approvalId, row.approval_id, row.id) ?? index + 1
}

function initialPriceApprovalDecision(row = {}, index = 0) {
  const orderUnitPrice = row.orderUnitPrice ?? row.order_unit_price ?? ''
  return {
    approvalId: priceApprovalRowId(row, index),
    approvedUnitPrice: orderUnitPrice,
    orderSupplierId: firstNumber(row.orderSupplierId, row.order_supplier_id) ?? 0,
    orderSupplierName: firstText(row.orderSupplierName, row.order_supplier_name),
    orderUnitPrice,
    orderDeliveryDate: firstText(row.orderDeliveryDate, row.order_delivery_date) || null
  }
}

function initializePriceApprovalLineDecisions(detail = {}) {
  const normalized = normalizePriceApprovalDetail(detail)
  const requiredIds = new Set(normalized.approvalIds.map(Number).filter((value) => Number.isInteger(value) && value > 0))
  priceApprovalLineDecisions.value = normalized.rows
    .filter((row, index) => !requiredIds.size || requiredIds.has(Number(priceApprovalRowId(row, index))))
    .map(initialPriceApprovalDecision)
}

function priceApprovalDecision(row = {}, index = 0) {
  const approvalId = priceApprovalRowId(row, index)
  return priceApprovalLineDecisions.value.find((item) => Number(item.approvalId) === Number(approvalId))
    || initialPriceApprovalDecision(row, index)
}

function updatePriceApprovalDecision(row = {}, index = 0, key, event = {}) {
  const approvalId = priceApprovalRowId(row, index)
  const value = event?.detail?.value ?? event?.target?.value ?? ''
  const current = priceApprovalDecision(row, index)
  const next = { ...current, [key]: value }
  if (key === 'orderUnitPrice') next.approvedUnitPrice = value
  const decisionIndex = priceApprovalLineDecisions.value.findIndex((item) => Number(item.approvalId) === Number(approvalId))
  if (decisionIndex < 0) {
    priceApprovalLineDecisions.value = [...priceApprovalLineDecisions.value, next]
    return
  }
  priceApprovalLineDecisions.value = priceApprovalLineDecisions.value.map((item, itemIndex) => (
    itemIndex === decisionIndex ? next : item
  ))
}

function priceApprovalSupplierOptions(row = {}) {
  return normalizeList(row.supplierCandidates || row.supplier_candidates)
}

function priceApprovalSupplierIndex(row = {}, index = 0) {
  const supplierId = Number(priceApprovalDecision(row, index).orderSupplierId)
  const optionIndex = priceApprovalSupplierOptions(row).findIndex((candidate) => Number(candidate.supplierId) === supplierId)
  return optionIndex < 0 ? 0 : optionIndex
}

function changePriceApprovalSupplier(row = {}, index = 0, event = {}) {
  const option = priceApprovalSupplierOptions(row)[Number(event?.detail?.value)]
  if (!option) return
  const approvalId = priceApprovalRowId(row, index)
  const current = priceApprovalDecision(row, index)
  const orderUnitPrice = option.unitPrice ?? option.unit_price ?? current.orderUnitPrice
  const next = {
    ...current,
    orderSupplierId: Number(option.supplierId),
    orderSupplierName: option.supplierName,
    orderUnitPrice,
    approvedUnitPrice: orderUnitPrice,
    orderDeliveryDate: firstText(option.deliveryDate, option.delivery_date) || null
  }
  const decisionIndex = priceApprovalLineDecisions.value.findIndex((item) => Number(item.approvalId) === Number(approvalId))
  if (decisionIndex < 0) {
    priceApprovalLineDecisions.value = [...priceApprovalLineDecisions.value, next]
    return
  }
  priceApprovalLineDecisions.value = priceApprovalLineDecisions.value.map((item, itemIndex) => (
    itemIndex === decisionIndex ? next : item
  ))
}

function priceApprovalDeliveryText(value) {
  const text = firstText(value)
  return text ? text.replace('T', ' ') : '待确认'
}

function buildPriceApprovalSubmissionLines() {
  const detail = normalizedPriceApprovalDetail.value
  const requiredIds = new Set(detail.approvalIds.map(Number).filter((value) => Number.isInteger(value) && value > 0))
  const lines = priceApprovalLineDecisions.value.filter((line) => (
    !requiredIds.size || requiredIds.has(Number(line.approvalId))
  )).map((line) => ({ ...line, approvedUnitPrice: line.orderUnitPrice }))
  return { requiredIds, lines }
}

function approvalDetailWidget(detail = {}) {
  const source = record(detail)
  const data = record(source.data)
  return record(source.detailWidget || source.detail_widget || data.detailWidget || data.detail_widget)
}

function isApprovalWorkflowSection(section = {}) {
  const title = firstText(section.title, section.name).toLowerCase()
  const columnKeys = normalizeList(section.columns).map((column) => firstText(column.key).toLowerCase())
  return title.includes('审批流程')
    || (columnKeys.includes('nodename') && columnKeys.some((key) => ['status', 'statuslabel'].includes(key)))
}

function approvalBusinessDetailSections(detail = {}, fallbackRows = []) {
  const sections = normalizeList(approvalDetailWidget(detail).sections)
    .filter((section) => !isApprovalWorkflowSection(section))
    .map((section) => ({ ...section, rows: normalizeList(section.rows) }))
  if (sections.length) return sections
  const businessType = normalizedPriceApprovalDetail.value.businessType
  const title = businessType === 'outsource_order'
    ? '委外明细'
    : businessType === 'purchase_price_approval' ? '价格明细' : '审批明细'
  return fallbackRows.length ? [{ title, rows: fallbackRows, columns: [] }] : []
}

function approvalWorkflowRows(detail = {}) {
  const source = record(detail)
  const data = record(source.data)
  const workflow = record(source.workflow || data.workflow)
  const progress = record(source.progress || data.progress)
  const nodes = normalizeList(source.nodes || data.nodes || workflow.nodes || progress.nodes)
  const widgetSection = normalizeList(approvalDetailWidget(detail).sections).find(isApprovalWorkflowSection)
  const widgetRows = normalizeList(widgetSection?.rows)
  const rows = nodes.length
    ? nodes
    : widgetRows.filter((row) => firstText(row.source).toLowerCase() !== 'record')
  if (!rows.length || approvalWorkflowIsSubmit(rows[0]) || /提交|发起/.test(approvalWorkflowTitle(rows[0]))) return rows
  return [{
    nodeName: approvalWorkflowSubmitNodeName(detail),
    status: 'submitted',
    statusLabel: '已提交',
    approvers: approvalWorkflowSubmitterName(detail),
    actionUser: approvalWorkflowSubmitterName(detail),
    actionComment: approvalWorkflowSubmitComment(detail),
    actionTime: approvalWorkflowSubmitTime(detail, rows),
    syntheticSubmitNode: true
  }, ...rows]
}

function approvalWorkflowSubmitNodeName(detail = {}) {
  const source = record(detail)
  const data = record(source.data)
  const explicit = firstText(source.submitNodeName, source.submit_node_name, data.submitNodeName, data.submit_node_name)
  if (explicit) return explicit
  const businessType = normalizedPriceApprovalDetail.value.businessType
  if (businessType === 'outsource_order') return '委外下单申请'
  if (businessType === 'purchase_manual_dispatch') return '重采申请提交'
  return '设计上传提交'
}

function approvalWorkflowSubmitterName(detail = {}) {
  const source = record(detail)
  const data = record(source.data)
  const summary = record(source.summary || data.summary)
  const request = record(source.request || data.request)
  return firstText(
    source.submitterName,
    source.submitter_name,
    source.applyUserName,
    source.apply_user_name,
    source.applicantName,
    source.applicant_name,
    source.creatorName,
    source.creator_name,
    summary.initiatorName,
    summary.initiator_name,
    request.submitterName,
    request.submitter_name,
    request.creatorName,
    request.creator_name,
    '超级管理员'
  )
}

function approvalWorkflowSubmitTime(detail = {}, rows = []) {
  const source = record(detail)
  const data = record(source.data)
  const summary = record(source.summary || data.summary)
  const request = record(source.request || data.request)
  return firstText(
    source.submitTime,
    source.submit_time,
    source.startedAt,
    source.started_at,
    source.createdAt,
    source.created_at,
    data.submitTime,
    data.submit_time,
    summary.startTime,
    summary.start_time,
    request.submitTime,
    request.submit_time,
    request.createdAt,
    request.created_at,
    approvalWorkflowTime(rows[0])
  )
}

function approvalWorkflowSubmitComment(detail = {}) {
  const source = record(detail)
  const data = record(source.data)
  return firstText(source.submitComment, source.submit_comment, data.submitComment, data.submit_comment, approvalWorkflowSubmitNodeName(detail))
}

function approvalHistoryRows(detail = {}) {
  const source = record(detail)
  const data = record(source.data)
  const workflow = record(source.workflow || data.workflow)
  const progress = record(source.progress || data.progress)
  return normalizeList(source.records || data.records || workflow.records || progress.records)
}

function approvalOverviewValue(detail = {}, ...keys) {
  const source = record(detail)
  const data = record(source.data)
  const roots = [
    source,
    data,
    record(source.summary || data.summary),
    record(source.request || data.request),
    record(source.task || data.task),
    record(source.header || data.header),
    record(source.order || data.order),
    record(source.totals || data.totals)
  ]
  for (const root of roots) {
    for (const key of keys) {
      const value = root[key]
      if (value !== undefined && value !== null && String(value).trim() !== '') return value
    }
  }
  return ''
}

function approvalOverviewEntries(detail = {}) {
  const normalized = normalizedPriceApprovalDetail.value
  const amount = approvalOverviewValue(detail, 'totalAmount', 'total_amount', 'amount', 'finalDealAmount', 'final_deal_amount', 'quoteTotalPrice', 'quote_total_price')
  return [
    { key: 'businessNo', label: '申请单号', value: normalized.summary.businessNo || '-' },
    { key: 'amount', label: '金额', value: displayApprovalValue(amount) },
    { key: 'businessType', label: '业务类型', value: approvalBusinessTypeLabel({ businessType: normalized.businessType }) },
    { key: 'processName', label: '审批流程', value: normalized.summary.processName || '-' },
    { key: 'nodeName', label: '当前节点', value: normalized.summary.nodeName || '-' },
    { key: 'status', label: '状态', value: approvalStatusText(normalized.summary.status) },
    { key: 'initiatorName', label: '发起人', value: normalized.summary.initiatorName || '-' },
    { key: 'startTime', label: '发起时间', value: formatApprovalTime(normalized.summary.startTime) }
  ].filter((entry) => entry.value && entry.value !== '-')
}

function approvalDetailSectionKey(section = {}, index = 0) {
  return firstText(section.id, section.key, section.title, `${index}`)
}

function approvalDetailSectionTitle(section = {}) {
  return firstText(section.title, section.name, '审批明细')
}

function approvalDetailSectionRows(section = {}) {
  return normalizeList(section.rows)
}

function approvalColumnValue(row = {}, key = '') {
  if (!key) return ''
  if (row[key] !== undefined && row[key] !== null) return row[key]
  const snakeKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
  return row[snakeKey]
}

function approvalDetailFields(section = {}, row = {}) {
  const ignored = new Set(['seq', 'materialName', 'material_name', 'itemName', 'item_name', 'targetName', 'target_name', 'status', 'statusLabel', 'status_label'])
  const fields = normalizeList(section.columns)
    .filter((column) => !ignored.has(firstText(column.key)))
    .map((column) => ({
      key: firstText(column.key),
      label: firstText(column.label, column.title, column.key),
      value: displayApprovalValue(approvalColumnValue(row, firstText(column.key)))
    }))
    .filter((field) => field.key && field.value !== '-')
  if (fields.length) {
    if (normalizedPriceApprovalDetail.value.businessType === 'outsource_order') {
      const preferredKeys = new Set([
        'moldCode', 'materialNo', 'quantity',
        'schedulingReferenceAmount', 'buyerQuoteAmount', 'quoteTotalPrice', 'finalDealAmount'
      ])
      const preferred = fields.filter((field) => preferredKeys.has(field.key))
      if (preferred.length) return preferred
    }
    if (normalizedPriceApprovalDetail.value.businessType === 'design_order') {
      // 修改模审批需要完整保留材料类型、供应商和修改原因等只读核对字段。
      return fields
    }
    return fields.slice(0, 8)
  }
  return [
    { key: 'materialNo', label: '编码', value: firstText(row.materialNo, row.material_no, '-') },
    { key: 'materialMark', label: '材质', value: firstText(row.materialMark, row.material_mark, '-') },
    { key: 'specification', label: '规格', value: firstText(row.specification, row.spec, row.spec_raw, '-') },
    { key: 'quantity', label: '数量', value: displayApprovalValue(row.quantity ?? row.qty) },
    { key: 'supplierName', label: '供应商', value: firstText(row.supplierName, row.supplier_name, '-') },
    { key: 'beforePrice', label: '报价参考', value: displayApprovalValue(row.beforePrice ?? row.before_price) },
    { key: 'afterPrice', label: '审批单价', value: displayApprovalValue(row.afterPrice ?? row.after_price ?? row.unitPrice ?? row.unit_price) }
  ].filter((field) => field.value !== '-')
}

function isApprovalDrawingField(field = {}) {
  const key = firstText(field.key).toLowerCase()
  const label = firstText(field.label)
  return key.includes('drawing') || key.includes('draw_') || label.includes('图纸') || label.includes('预览')
}

function chairmanDrawingUrl(row = {}, preferred = 'preview') {
  const resourceId = firstText(row.drawingResourceId, row.drawing_resource_id)
  const drawingId = firstText(row.drawingId, row.drawing_id)
  const fallback = resourceId
    ? `/purchase/drawing/resource/${encodeURIComponent(resourceId)}/${preferred === 'download' ? 'download' : 'preview'}`
    : drawingId
      ? `/entrust/drawing/${preferred === 'download' ? 'download' : 'preview-file'}/${encodeURIComponent(drawingId)}`
      : ''
  const raw = preferred === 'download'
    ? firstText(row.drawingDownloadUrl, row.drawing_download_url, row.downloadUrl, row.download_url, row.dxfUrl, row.dxf_url, fallback)
    : firstText(row.drawingPreviewUrl, row.drawing_preview_url, row.previewUrl, row.preview_url, row.dxfUrl, row.dxf_url, fallback)
  return resolveDrawingFileUrl(raw, { transport: 'agent' })
}

function chairmanDrawingAccessStatus(row = {}) {
  return firstText(row.drawingAccessStatus, row.drawing_access_status).toLowerCase().replace(/[-\s]+/g, '_')
}

function chairmanDrawingStatusLabel(row = {}) {
  const status = firstText(row.drawingStatus, row.drawing_status, row.drawingStatusLabel, row.drawing_status_label).toLowerCase().replace(/[-\s]+/g, '_')
  if (['no_drawing', '无图', 'none', 'false', '0'].includes(status)) return '无图'
  if (['unavailable', 'denied', 'forbidden', 'blocked', 'not_allowed', 'no_access', 'unauthorized', 'expired', 'revoked', 'false', '0'].includes(chairmanDrawingAccessStatus(row))) return '图纸不可用'
  return firstText(row.drawingStatusLabel, row.drawing_status_label, row.drawingStatus, row.drawing_status, '图纸不可用')
}

function chairmanDrawingCanAccess(row = {}) {
  const status = chairmanDrawingStatusLabel(row)
  return !['无图', '图纸不可用'].includes(status)
}

function chairmanDrawingCanPreview(row = {}) {
  return chairmanDrawingCanAccess(row) && Boolean(chairmanDrawingUrl(row, 'preview'))
}

function chairmanDrawingCanDownload(row = {}) {
  return chairmanDrawingCanAccess(row) && Boolean(chairmanDrawingUrl(row, 'download'))
}

function chairmanDrawingFileName(row = {}) {
  return firstText(row.drawingFileName, row.drawing_file_name, row.materialNo, row.material_no, row.materialName, row.material_name, 'drawing')
}

function chairmanDrawingFileType(fileName = '') {
  return firstText(fileName).match(/\.([a-z0-9]{1,12})(?:[?#].*)?$/i)?.[1]?.toLowerCase() || ''
}

function openChairmanDrawingPreview(options = {}) {
  chairmanDrawingPreviewDialog.value?.open?.({
    title: firstText(options.title, '采购图纸'),
    fileName: firstText(options.fileName, 'drawing'),
    ...options
  })
}

async function previewChairmanDrawing(row = {}) {
  const url = chairmanDrawingUrl(row, 'preview')
  if (!url) {
    toast.showToast(chairmanDrawingStatusLabel(row))
    return
  }
  const fileName = chairmanDrawingFileName(row)
  uni.showLoading({ title: '加载图纸', mask: true })
  try {
    const resource = await fetchDrawingPreviewResource(url, { label: '图纸加载失败', transport: 'agent' })
    const contentType = drawingResourceMimeType(resource, 'application/octet-stream')
    const title = firstText(row.materialName, row.material_name, '采购图纸')
    uni.hideLoading()
    if (isImageDrawingResource({ ...resource, contentType, url, fileName })) {
      const preview = await drawingResourcePreviewUrl(resource, contentType, fileName)
      if (!preview.imageUrl) throw new Error('图纸图片预览失败')
      openChairmanDrawingPreview({ mode: 'image', title, fileName: drawingFileNameFromDisposition(resource, fileName), imageUrl: preview.imageUrl, releaseUrl: preview.releaseUrl })
      return
    }
    if (isPdfDrawingResource(resource, [url, fileName])) {
      const preview = await drawingResourcePreviewUrl(resource, contentType || 'application/pdf', fileName)
      if (!preview.imageUrl) throw new Error('PDF 图纸预览失败')
      openChairmanDrawingPreview({ mode: 'pdf', title, fileName, documentUrl: preview.imageUrl, releaseUrl: preview.releaseUrl })
      return
    }
    const dxfText = await drawingResourceText(resource)
    resource.text = dxfText
    if (await isDxfDrawingResource(resource, [url, fileName])) {
      openChairmanDrawingPreview({ mode: 'dxf', title, fileName, dxfText })
      return
    }
    openChairmanDrawingPreview({ title, fileName, notice: '当前图纸格式不支持预览，请下载后使用对应软件查看。' })
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸预览失败')
  }
}

async function downloadChairmanDrawing(row = {}) {
  const url = chairmanDrawingUrl(row, 'download')
  if (!url) {
    toast.showToast(chairmanDrawingStatusLabel(row))
    return
  }
  const fileName = chairmanDrawingFileName(row)
  uni.showLoading({ title: '下载图纸', mask: true })
  try {
    // #ifdef H5
    const resource = await fetchDrawingPreviewResource(url, { label: '图纸下载失败', transport: 'agent' })
    const downloadUrl = drawingResourceObjectUrl(resource, drawingResourceMimeType(resource, 'application/octet-stream'))
    if (!downloadUrl || typeof document === 'undefined') throw new Error('图纸下载失败')
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = drawingFileNameFromDisposition(resource, fileName)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 60 * 1000)
    // #endif
    // #ifndef H5
    const response = await downloadDrawingFile(url, { header: drawingAuthHeader() })
    const filePath = response.tempFilePath || response.filePath
    if (!filePath) throw new Error('图纸下载失败')
    const downloadedFileName = drawingFileNameFromDisposition(response, fileName)
    let savedFilePath = filePath
    if (typeof uni.saveFile === 'function') {
      const saved = await new Promise((resolve, reject) => uni.saveFile({ tempFilePath: filePath, success: resolve, fail: reject }))
      savedFilePath = firstText(saved?.savedFilePath, saved?.filePath, filePath)
    }
    uni.hideLoading()
    toast.showSuccessToast('图纸已下载')
    if (typeof uni.openDocument === 'function') {
      const openOptions = {
        filePath: savedFilePath,
        showMenu: true,
        fail: () => toast.showToast('图纸已保存，当前设备无法打开该格式，请使用 CAD 软件查看')
      }
      const fileType = chairmanDrawingFileType(downloadedFileName)
      if (fileType) openOptions.fileType = fileType
      try {
        uni.openDocument(openOptions)
      } catch (_error) {
        toast.showToast('图纸已保存，当前设备无法打开该格式，请使用 CAD 软件查看')
      }
    }
    // #endif
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸下载失败')
  }
}

function approvalDetailPrimaryText(row = {}, index = 0) {
  return firstText(row.materialName, row.material_name, row.itemName, row.item_name, row.targetName, row.target_name, row.title, `明细 ${index + 1}`)
}

function approvalDetailStatus(row = {}) {
  const status = firstText(row.statusLabel, row.status_label, row.status, row.state)
  return status ? approvalStatusText(status) : ''
}

function displayApprovalValue(value) {
  if (value === undefined || value === null || value === '') return '-'
  if (Array.isArray(value)) return value.map((item) => {
    const source = record(item)
    return firstText(source.name, source.label, item)
  }).filter(Boolean).join('、') || '-'
  if (typeof value === 'object') return firstText(value.name, value.label, JSON.stringify(value))
  return String(value)
}

function approvalStatusText(value) {
  const raw = firstText(value, '待审批')
  const normalized = raw.toLowerCase()
  return {
    pending: '审批中',
    waiting: '待流转',
    approved: '已通过',
    approve: '已通过',
    completed: '已完成',
    rejected: '已驳回',
    reject: '已驳回',
    cancelled: '已撤销',
    submitted: '已提交',
    submit: '已提交'
  }[normalized] || raw
}

function isOpenPriceApprovalStatus(value) {
  const status = firstText(value, 'pending').toLowerCase()
  if (
    status.includes('reject')
    || status.includes('驳回')
    || status === 'approved'
    || status === 'approve'
    || status.includes('已通过')
    || status === 'completed'
    || status === 'complete'
    || status.includes('已完成')
    || status === 'cancelled'
    || status === 'canceled'
    || status.includes('已撤销')
    || status === 'submitted'
    || status === 'submit'
    || status.includes('已提交')
  ) return false
  return status === 'pending'
    || status.includes('pending')
    || status.includes('待审批')
    || status.includes('待处理')
    || status.includes('审批中')
    || status.includes('处理中')
    || status.includes('waiting')
    || status.includes('待流转')
}

function approvalWorkflowKey(node = {}, index = 0) {
  return firstText(node.nodeCode, node.node_code, node.id, node.nodeName, node.node_name, `${index}`)
}

function approvalWorkflowTitle(node = {}, index = -1) {
  const title = firstText(node.nodeName, node.node_name, node.name, node.title, '审批节点')
  if (index === 0 && ['提交', '发起'].includes(title.trim())) return '设计上传提交'
  return title
}

function approvalWorkflowStatus(node = {}) {
  return approvalStatusText(firstText(node.statusLabel, node.status_label, node.status, node.action))
}

function approvalWorkflowRawStatus(node = {}) {
  return firstText(node.status, node.action, node.statusLabel, node.status_label).toLowerCase()
}

function approvalWorkflowTone(node = {}) {
  const status = approvalWorkflowRawStatus(node)
  if (status.includes('reject') || status.includes('驳回')) return 'rejected'
  if (['approved', 'completed', 'submitted', 'submit'].includes(status) || status.includes('已通过') || status.includes('已提交')) return 'done'
  if (status === 'pending' || status.includes('待审批') || status.includes('审批中')) return 'current'
  return 'waiting'
}

function approvalWorkflowPeople(node = {}) {
  return approvalWorkflowPeopleList(node).join('、')
}

function approvalWorkflowPeopleList(node = {}) {
  const users = normalizeList(node.actionUsers || node.action_users || node.pendingUsers || node.pending_users || node.approverUsers || node.approver_users)
  const names = users.map((user) => firstText(
    user.nickName,
    user.nick_name,
    user.userName,
    user.user_name,
    user.assigneeName,
    user.assignee_name,
    user.actionUserName,
    user.action_user_name
  )).filter(Boolean)
  if (names.length) return [...new Set(names)]
  const direct = firstText(
    node.actionUserName,
    node.action_user_name,
    node.actionUser,
    node.action_user,
    node.approvers,
    node.approverName,
    node.approver_name
  )
  return direct && direct !== '-' ? direct.split(/[、,，]/).map((name) => name.trim()).filter(Boolean) : []
}

function approvalWorkflowActorStatus(node = {}) {
  const tone = approvalWorkflowTone(node)
  if (approvalWorkflowIsSubmit(node)) return '已提交'
  if (approvalWorkflowTitle(node).includes('结束')) return tone === 'done' ? '已结束' : '待结束'
  if (tone === 'done') return '已处理'
  if (tone === 'current') return '待处理'
  if (tone === 'rejected') return '已退回'
  return '待流转'
}

function approvalWorkflowComment(node = {}) {
  return [node.actionComment, node.action_comment, node.comment, node.opinion]
    .map((value) => firstText(value))
    .find((value) => value && value !== '-') || ''
}

function approvalWorkflowTime(node = {}) {
  return firstText(
    node.actionTime,
    node.action_time,
    node.completedAt,
    node.completed_at,
    node.processedAt,
    node.processed_at,
    node.handledAt,
    node.handled_at,
    node.approvedAt,
    node.approved_at,
    node.startedAt,
    node.started_at,
    node.updatedAt,
    node.updated_at,
    node.createdAt,
    node.created_at,
    node.createTime,
    node.create_time,
    node.time
  )
}

function approvalWorkflowIsSubmit(node = {}) {
  if (node.syntheticSubmitNode === true) return true
  const code = firstText(node.nodeCode, node.node_code, node.stepCode, node.step_code).toUpperCase()
  if (code.includes('SUBMIT') || code.includes('CREATE')) return true
  return ['设计上传提交', '委外下单申请', '采购申请提交', '重采申请提交', '提交', '发起'].includes(approvalWorkflowTitle(node).trim())
}

function approvalWorkflowTimeLabel(node = {}, index = 0) {
  return index === 0 && approvalWorkflowIsSubmit(node) ? '发起日期' : '处理日期'
}

function approvalWorkflowMeta(node = {}) {
  const parts = []
  const people = approvalWorkflowPeople(node)
  const time = approvalWorkflowTime(node)
  if (people) parts.push(`处理人：${people}`)
  if (time) parts.push(`时间：${formatApprovalTime(time)}`)
  if (parts.length) return parts.join(' · ')
  return approvalWorkflowTone(node) === 'waiting' ? '等待前序节点完成' : '暂无更多信息'
}

function approvalPersonInitial(value = '') {
  const text = firstText(value, '-')
  return /^[A-Za-z0-9_ -]+$/.test(text) ? text.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() : text.slice(-2)
}

function formatApprovalTime(value) {
  const text = firstText(value)
  if (!text) return '-'
  const normalized = text.replace('T', ' ')
  const match = normalized.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  return match ? `${match[1]}-${match[2]}-${match[3]} ${match[4]}:${match[5]}` : normalized
}

function isPendingPriceRow(row = {}) {
  const status = firstText(row.statusLabel, row.status_label, row.status, row.state).toLowerCase()
  return row.pending === true
    || status.includes('pending')
    || status.includes('waiting')
    || status.includes('待审')
    || status.includes('待处理')
    || (status.includes('待') && status.includes('审批'))
}

function priceApprovalKey(row = {}) {
  const source = record(row.payload)
  const route = record(source.routeQuery || source.route_query)
  return firstText(
    row.taskId,
    row.task_id,
    row.todoId,
    row.todo_id,
    row.requestId,
    row.request_id,
    row.businessNo,
    row.business_no,
    row.requestNo,
    row.request_no,
    source.taskId,
    source.task_id,
    source.todoId,
    source.todo_id,
    source.requestId,
    source.request_id,
    route.taskId,
    route.task_id,
    route.todoId,
    route.todo_id,
    route.requestId,
    route.request_id,
    JSON.stringify(row)
  )
}

function priceApprovalBusinessNo(row = {}) {
  const summary = record(row.summary)
  const payload = record(row.payload)
  const route = record(payload.routeQuery || payload.route_query || row.routeQuery || row.route_query)
  return firstText(
    row.businessNo,
    row.business_no,
    row.requestNo,
    row.request_no,
    row.approvalNo,
    row.approval_no,
    summary.businessNo,
    summary.business_no,
    payload.businessNo,
    payload.business_no,
    payload.requestNo,
    payload.request_no,
    route.businessNo,
    route.business_no,
    route.requestNo,
    route.request_no,
    row.title,
    '-'
  )
}

function priceApprovalTitle(row = {}) {
  return firstText(row.title, record(row.summary).title, record(row.payload).title, '价格审批')
}

function priceApprovalSubtitle(row = {}) {
  const payload = record(row.payload)
  return firstText(row.subtitle, row.description, payload.subtitle, payload.description)
}

function priceApprovalSupplierFromSubtitle(row = {}) {
  const subtitle = priceApprovalSubtitle(row)
  const businessNo = priceApprovalBusinessNo(row)
  if (!subtitle || !businessNo || !subtitle.includes(businessNo)) return ''
  const tail = subtitle.slice(subtitle.indexOf(businessNo) + businessNo.length).trim()
  return tail.replace(/\s*\d+\s*条\s*$/, '').trim()
}

function priceApprovalSupplier(row = {}) {
  const summary = record(row.summary)
  const payload = record(row.payload)
  const route = record(payload.routeQuery || payload.route_query || row.routeQuery || row.route_query)
  return firstText(
    row.supplierName,
    row.supplier_name,
    summary.supplierName,
    summary.supplier_name,
    payload.supplierName,
    payload.supplier_name,
    route.supplierName,
    route.supplier_name,
    priceApprovalSupplierFromSubtitle(row),
    '-'
  )
}

function priceApprovalMaterialCount(row = {}) {
  const summary = record(row.summary)
  const payload = record(row.payload)
  const route = record(payload.routeQuery || payload.route_query || row.routeQuery || row.route_query)
  const subtitleCount = firstNumber((priceApprovalSubtitle(row).match(/(\d+)\s*条/) || [])[1])
  return firstNumber(
    row.materialCount,
    row.material_count,
    row.detailCount,
    row.detail_count,
    summary.materialCount,
    summary.material_count,
    summary.detailCount,
    summary.detail_count,
    payload.materialCount,
    payload.material_count,
    payload.detailCount,
    payload.detail_count,
    route.materialCount,
    route.material_count,
    route.detailCount,
    route.detail_count,
    normalizeList(row.approvalIds || row.approval_ids || payload.approvalIds || payload.approval_ids || route.approvalIds || route.approval_ids).length,
    normalizeList(row.rows || row.items || payload.rows || payload.items).length,
    subtitleCount
  ) ?? 0
}

function priceApprovalPendingCount(row = {}) {
  const summary = record(row.summary)
  const payload = record(row.payload)
  const route = record(payload.routeQuery || payload.route_query || row.routeQuery || row.route_query)
  return firstNumber(
    row.pendingCount,
    row.pending_count,
    summary.pendingCount,
    summary.pending_count,
    payload.pendingCount,
    payload.pending_count,
    route.pendingCount,
    route.pending_count,
    priceApprovalMaterialCount(row)
  ) ?? 0
}

function priceApprovalNode(row = {}) {
  const todo = record(row.todo)
  const payload = record(row.payload)
  return chairmanDisplayText(firstText(row.nodeName, row.node_name, todo.nodeName, todo.node_name, payload.nodeName, payload.node_name, row.nextActionLabel, row.next_action_label, '董事长价格审批'))
}

function priceApprovalStatus(row = {}) {
  const payload = record(row.payload)
  return firstText(row.statusLabel, row.status_label, row.status, row.state, payload.statusLabel, payload.status_label, payload.status, '待审批')
}

const APPROVAL_PROCESS_LABELS = Object.freeze({
  design_new_model_approval: '设计新模审批',
  design_modify_model_approval: '设计改模审批',
  outsource_order_approval: '委外订单审批',
  purchase_manual_dispatch_approval: '人工直派审批'
})

function approvalProcessLabel(value = '') {
  const text = firstText(value)
  return APPROVAL_PROCESS_LABELS[text.toLowerCase()] || text
}

function approvalBusinessTypeLabel(row = {}) {
  const payload = record(row.payload)
  const type = firstText(
    row.businessType,
    row.business_type,
    row.sourceBizType,
    row.source_biz_type,
    payload.businessType,
    payload.business_type
  ).toLowerCase()
  return {
    design_order: '设计订单审批',
    outsource_order: '委外下单审批',
    outsource_order_approval: '委外下单审批',
    purchase_price_approval: '价格审批',
    purchase_manual_dispatch: '人工直派审批'
  }[type] || 'ERP审批'
}

function priceApprovalDetailKey(row = {}, index = 0) {
  return firstText(row.approvalId, row.approval_id, row.priceId, row.price_id, row.materialNo, row.material_no, `${index}`)
}

function formatPrice(value) {
  if (value === undefined || value === null || value === '' || value === '-') return '-'
  const number = Number(value)
  return Number.isFinite(number) ? `¥${number.toFixed(4)}` : String(value)
}

function buildPriceApprovalDetailPayload(row = {}) {
  const todoId = priceApprovalTodoId(row)
  const businessType = approvalBusinessTypeFromRow(row)
  const sourceMode = priceApprovalSourceMode(row)
  const historyMode = row.historyMode === true
    || row.history_mode === true
    || firstText(row.focusSection, row.focus_section).toLowerCase() === 'approval_history'
  if (historyMode) {
    return cleanRecord({
      requestId: approvalRequestId(row),
      requestNo: firstText(row.businessNo, row.business_no, row.requestNo, row.request_no),
      instanceId: approvalInstanceId(row),
      sourceMode: sourceMode || 'workflow',
      businessType,
      processCode: approvalProcessCode(row),
      readOnly: true,
      historyMode: true,
      historyAction: firstText(row.historyAction, row.history_action, row.action),
      focusSection: 'approval_history'
    })
  }
  if (
    businessType === 'purchase_price_approval'
    && (sourceMode === PRICE_APPROVAL_TODO_SOURCE_MODE || isErpPriceApprovalRoleTask(row))
  ) {
    return cleanRecord({
      requestId: todoId,
      taskId: todoId,
      todoId,
      sourceMode: PRICE_APPROVAL_TODO_SOURCE_MODE,
      businessType: 'purchase_price_approval'
    })
  }
  return cleanRecord({
    requestId: approvalRequestId(row),
    taskId: todoId,
    instanceId: approvalInstanceId(row),
    sourceMode: sourceMode || 'workflow',
    businessType,
    processCode: approvalProcessCode(row)
  })
}

function normalizeFlowNode(node = {}, index = 0) {
  const actor = displayText(
    node.assigneeName
      || node.assignee_name
      || node.operatorName
      || node.operator_name
      || node.handlerName
      || node.handler_name
      || node.processorName
      || node.processor_name
      || node.approverName
      || node.approver_name
      || node.userName
      || node.user_name
      || node.actorName
      || node.actor_name
      || node.operator?.name
      || node.assignee?.name
      || node.user?.name
      || node.actor,
    '-'
  )
  const roleLabel = displayText(
    node.roleName
      || node.role_name
      || node.roleLabel
      || node.role_label
      || node.role
      || node.roleTitle
      || node.role_title
      || node.positionName
      || node.position_name
      || node.departmentName
      || node.department_name
      || node.operator?.roleName
      || node.assignee?.roleName
      || node.user?.roleName
      || node.nodeName
      || node.node_name
      || node.title,
    actor
  )
  return {
    key: displayText(node.id || node.nodeId || node.node_id || index, index),
    title: chairmanDisplayText(displayText(node.nodeName || node.node_name || node.name || node.title, `流程节点 ${index + 1}`)),
    status: displayText(node.statusLabel || node.status_label || node.stateLabel || node.state_label || node.status || node.state, '-'),
    actor,
    roleLabel,
    roleShort: flowRoleInitial(roleLabel || actor),
    note: displayText(node.comment || node.remark || node.note || node.description, ''),
    time: statementDate(node),
    children: normalizeFlowChildren(node, index)
  }
}

function normalizeFlowChildren(node = {}, parentIndex = 0) {
  return normalizeList(
    node.children
      || node.childNodes
      || node.child_nodes
      || node.assignees
      || node.operators
      || node.records
      || node.items
      || node.users
  ).map((child, index) => {
    const actor = displayText(
      child.assigneeName
        || child.assignee_name
        || child.operatorName
        || child.operator_name
        || child.handlerName
        || child.handler_name
        || child.processorName
        || child.processor_name
        || child.approverName
        || child.approver_name
        || child.userName
        || child.user_name
        || child.name
        || child.actorName
        || child.actor_name
        || child.operator?.name
        || child.assignee?.name
        || child.user?.name
        || child.actor,
      '-'
    )
    const roleLabel = displayText(
      child.roleName
        || child.role_name
        || child.roleLabel
        || child.role_label
        || child.role
        || child.roleTitle
        || child.role_title
        || child.positionName
        || child.position_name
        || child.departmentName
        || child.department_name,
      actor
    )
    return {
      key: displayText(child.id || child.userId || child.user_id || child.nodeId || child.node_id || `${parentIndex}-${index}`, `${parentIndex}-${index}`),
      actor,
      roleLabel,
      roleShort: flowRoleInitial(roleLabel || actor),
      note: displayText(child.comment || child.remark || child.note || child.description || child.statusLabel || child.status_label || child.status || child.state, '')
    }
  })
}

function flowActor(roleLabel, actor, note) {
  const role = displayText(roleLabel, actor || '-')
  return {
    actor: displayText(actor, role),
    roleLabel: role,
    roleShort: flowRoleInitial(role),
    note: displayText(note, '')
  }
}

function flowRoleInitial(value = '') {
  const text = displayText(value, '')
  if (!text) return '人'
  if (text.includes('采购')) return '采'
  if (text.includes('仓')) return '仓'
  if (text.includes('品')) return '品'
  if (text.includes('财')) return '财'
  if (text.includes('总')) return '总'
  if (text.includes('供应') || text.includes('青岛')) return '供'
  if (text.includes('系统')) return '系'
  return text.slice(0, 1)
}

function moneyText(value, fallback = '-') {
  if (value === undefined || value === null || value === '') return fallback
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric.toFixed(2) : displayText(value, fallback)
}

function formatStatementCellTime(value) {
  const text = displayText(value, '')
  if (!text) return '-'
  const normalized = text.replace('T', ' ')
  const full = normalized.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  if (full) return `${full[1]}-${full[2]}-${full[3]} ${full[4]}:${full[5]}`
  const day = normalized.match(/(\d{4})-(\d{2})-(\d{2})/)
  return day ? `${day[1]}-${day[2]}-${day[3]}` : text
}

function bizTypeText(value) {
  const text = displayText(value, '')
  const map = {
    material: '标准采购',
    purchase: '标准采购',
    standard_purchase: '标准采购',
    outsource: '委外',
    outsourcing: '委外',
    processor: '加工',
    processing: '加工'
  }
  return map[text.toLowerCase()] || displayText(text, '对账明细')
}

const ACTIVE_TASK_STATUSES = ['pending', 'in_progress', 'waiting_external']

function taskPayload(task = {}) {
  return task?.payload && typeof task.payload === 'object' ? task.payload : {}
}

function isActiveFinanceTask(task = {}) {
  const status = String(task?.status || '').trim().toLowerCase()
  return ACTIVE_TASK_STATUSES.includes(status)
}

function isGeneralManagerReconcileTask(task = {}) {
  return isReconcileRoleTask(task, 'general_manager')
}

function isApprovalWorkbenchCoveredTask(task = {}) {
  const payload = taskPayload(task)
  const domain = firstText(task?.domain, payload.domain).toLowerCase()
  if (domain === 'reconcile') return false
  const taskType = firstText(task?.taskType, task?.task_type, payload.taskType, payload.task_type).toLowerCase()
  const businessType = firstText(task?.sourceBizType, task?.source_biz_type, task?.businessType, task?.business_type, payload.businessType, payload.business_type).toLowerCase()
  const title = firstText(task?.title, payload.title).toLowerCase()
  return domain === 'approval'
    || taskType.includes('approval')
    || ['purchase_price_approval', 'outsource_order', 'design_order'].includes(businessType)
    || title.includes('审批')
}

function isErpPriceApprovalRoleTask(task = {}) {
  const payload = taskPayload(task)
  return firstText(task?.sourceSystem, task?.source_system, payload.sourceSystem, payload.source_system).toLowerCase() === 'erp'
    && firstText(task?.taskType, task?.task_type, payload.taskType, payload.task_type).toLowerCase() === 'approval_todo'
    && firstText(
      task?.sourceBizType,
      task?.source_biz_type,
      task?.businessType,
      task?.business_type,
      payload.sourceBizType,
      payload.source_biz_type,
      payload.businessType,
      payload.business_type
    ).toLowerCase() === 'purchase_price_approval'
}

function isGeneralManagerVisibleTask(task = {}) {
  if (firstText(task?.taskType, task?.task_type, taskPayload(task).taskType, taskPayload(task).task_type).toLowerCase() === 'approval_todo') {
    return isErpPriceApprovalRoleTask(task)
  }
  return !isApprovalWorkbenchCoveredTask(task)
}

function normalizeRoleQueueSummary(data = {}) {
  const source = data?.data && typeof data.data === 'object' ? data.data : data
  const directActive = normalizeList(source.activeTasks || source.active_tasks)
  if (directActive.length) {
    return {
      activeTasks: dedupeReconcileRoleTasks(directActive, 'general_manager').filter(isActiveFinanceTask).filter(isGeneralManagerVisibleTask)
    }
  }
  const allTasks = normalizeList(source.items || source.tasks || source)
  return {
    activeTasks: dedupeReconcileRoleTasks(allTasks, 'general_manager').filter(isActiveFinanceTask).filter(isGeneralManagerVisibleTask)
  }
}

function normalizeApprovalHistory(data = {}) {
  const source = data?.data && typeof data.data === 'object' ? data.data : data
  return normalizeList(source.items || source.rows || source)
    .map((item) => {
      const row = record(item)
      const businessNo = firstText(row.businessNo, row.business_no)
      const nodeName = firstText(row.nodeName, row.node_name)
      const initiatorName = firstText(row.initiatorName, row.initiator_name)
      const comment = firstText(row.comment)
      const detail = [
        nodeName,
        initiatorName ? `发起人：${initiatorName}` : ''
      ].filter(Boolean).join(' · ')
      return {
        ...row,
        statementNo: firstText(row.statementNo, row.statement_no, businessNo),
        statusLabel: approvalStatusText(row.action),
        subtitle: firstText(comment ? `处理意见：${comment}` : '', detail)
      }
    })
    .filter((item) => firstText(item.id, item.instanceId, item.businessNo, item.title))
}

function generalManagerReconcilePayload(task = {}) {
  return taskPayload(task)
}

function generalManagerReconcileStatementRecord(task = {}) {
  const statement = generalManagerReconcilePayload(task).statement
  return statement && typeof statement === 'object' ? statement : {}
}

function generalManagerReconcileWorkflowRecord(task = {}) {
  const workflow = generalManagerReconcilePayload(task).workflow
  return workflow && typeof workflow === 'object' ? workflow : {}
}

function generalManagerReconcileStatementId(task = {}) {
  const source = record(task)
  const payload = generalManagerReconcilePayload(source)
  const statement = generalManagerReconcileStatementRecord(source)
  const value = Number(
    statement.statementId ??
    statement.statement_id ??
    payload.statementId ??
    payload.statement_id ??
    payload.businessId ??
    payload.business_id ??
    task?.source_biz_id ??
    task?.sourceBizId
  )
  return value > 0 ? value : 0
}

function generalManagerReconcileTaskStateKey(task = {}) {
  const source = record(task)
  return Object.keys(source).length ? String(generalManagerReconcileStatementId(source) || todoKey(source)) : ''
}

function generalManagerReconcileTaskLoading(task = {}) {
  return Boolean(
    generalManagerReconcileLoading.value &&
    generalManagerReconcileLoadingTaskKey.value === generalManagerReconcileTaskStateKey(task)
  )
}

function generalManagerReconcileTaskSubmittingAction(task = {}) {
  if (!task) return ''
  return generalManagerReconcileSubmittingState.value[generalManagerReconcileTaskStateKey(task)] || ''
}

function generalManagerReconcileTaskSubmitting(task = {}, action = '') {
  const submittingAction = generalManagerReconcileTaskSubmittingAction(task)
  return action ? submittingAction === action : Boolean(submittingAction)
}

function setGeneralManagerReconcileTaskSubmitting(task = {}, action = '') {
  const key = generalManagerReconcileTaskStateKey(task)
  if (!key) return
  const next = { ...generalManagerReconcileSubmittingState.value }
  if (action) next[key] = action
  else delete next[key]
  generalManagerReconcileSubmittingState.value = next
}

function generalManagerReconcileTaskBusy(task = {}) {
  return generalManagerReconcileTaskLoading(task) || generalManagerReconcileTaskSubmitting(task)
}

function generalManagerReconcileStatementNo(task = {}) {
  const source = record(task)
  const payload = generalManagerReconcilePayload(source)
  const statement = generalManagerReconcileStatementRecord(source)
  return displayText(
    statement.statementNo ||
    statement.statement_no ||
    payload.businessNo ||
    payload.business_no ||
    task?.source_biz_id,
    '对账单'
  )
}

function generalManagerReconcileWorkflowTaskId(task = {}) {
  const payload = generalManagerReconcilePayload(task)
  const workflow = generalManagerReconcileWorkflowRecord(task)
  return displayText(workflow.taskId || workflow.task_id || payload.taskId || payload.task_id, '')
}

function generalManagerReconcileStepName(task = {}) {
  const payload = generalManagerReconcilePayload(task)
  const workflow = generalManagerReconcileWorkflowRecord(task)
  return chairmanDisplayText(displayText(workflow.stepName || workflow.step_name || payload.nodeName || payload.node_name, '董事长确认'))
}

function generalManagerReconcileBusinessTitle(task = {}) {
  const source = record(task)
  const payload = generalManagerReconcilePayload(source)
  const statement = generalManagerReconcileStatementRecord(source)
  return displayText(
    statement.businessTitle ||
    statement.business_title ||
    payload.businessTitle ||
    payload.business_title ||
    task?.subtitle ||
    task?.summary,
    '对账确认'
  )
}

function generalManagerReconcileStatusLabel(task = {}) {
  const status = firstText(task?.status).toLowerCase()
  return {
    pending: '待处理',
    in_progress: '处理中',
    waiting_external: '外部等待'
  }[status] || displayText(task?.statusLabel || task?.status_label, '待处理')
}

function generalManagerReconcileStatementRevision(detail = {}) {
  const statement = detail.statement && typeof detail.statement === 'object' ? detail.statement : {}
  const revision = Number(
    statement.statementRevision ??
    statement.statement_revision ??
    detail.statementRevision ??
    detail.statement_revision
  )
  return Number.isInteger(revision) && revision > 0 ? revision : 0
}

function generalManagerReconcileDetailId(row = {}) {
  return displayText(row.id || row.detailId || row.detail_id, '')
}

async function ensureGeneralManagerReconcileDetail(task = {}) {
  const statementId = generalManagerReconcileStatementId(task)
  if (!statementId) throw new Error('当前董事长对账待办缺少对账单信息')
  if (
    activeGeneralManagerReconcileTask.value === task &&
    activeGeneralManagerReconcileDetail.value?.statement
  ) {
    return activeGeneralManagerReconcileDetail.value
  }
  activeGeneralManagerReconcileTask.value = task
  activeGeneralManagerReconcileDetail.value = null
  generalManagerReconcileLoadingTaskKey.value = generalManagerReconcileTaskStateKey(task)
  generalManagerReconcileLoading.value = true
  try {
    const result = await generalManagerAiConversationApi.getReconcileStatement(statementId)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取董事长对账明细失败')
    const detail = result.data && typeof result.data === 'object' ? result.data : {}
    if (!detail.statement || typeof detail.statement !== 'object') throw new Error('董事长对账明细未返回正式对账单信息')
    activeGeneralManagerReconcileDetail.value = detail
    return detail
  } finally {
    if (generalManagerReconcileLoadingTaskKey.value === generalManagerReconcileTaskStateKey(task)) {
      generalManagerReconcileLoading.value = false
      generalManagerReconcileLoadingTaskKey.value = ''
    }
  }
}

async function openGeneralManagerReconcilePreview(task = {}) {
  try {
    await ensureGeneralManagerReconcileDetail(task)
    generalManagerReconcilePreviewPopup.value?.open?.('bottom')
  } catch (error) {
    toast.showErrorToast(error?.message || '读取董事长对账明细失败')
  }
}

function closeGeneralManagerReconcilePreview() {
  generalManagerReconcilePreviewPopup.value?.close?.()
  closeGeneralManagerReconcileDocumentChain()
}

function generalManagerReconcileStatementValue(key, fallback = '-') {
  const statement = activeGeneralManagerReconcileDetail.value?.statement || {}
  const snake = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
  return displayText(statement[key] ?? statement[snake], fallback)
}

function generalManagerReconcileMoney(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '—'
  return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function generalManagerReconcileSignedMoney(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount === 0) return generalManagerReconcileMoney(0)
  return `${amount > 0 ? '+' : '-'}${generalManagerReconcileMoney(Math.abs(amount))}`
}

function generalManagerReconcileLineDispute(row = {}) {
  return reconcileDisputeLineComparison(activeGeneralManagerReconcileDetail.value || {}, row)
}

function generalManagerReconcileRowIsOutsource(row = {}) {
  const statement = activeGeneralManagerReconcileDetail.value?.statement || {}
  const type = firstText(row.purchaseType, row.purchase_type, statement.bizType, statement.biz_type).toLowerCase()
  return ['part_outsource', 'process_outsource', 'outsource'].includes(type)
}

function generalManagerReconcileRowTitle(row = {}) {
  return displayText(row.ledgerNo || row.ledger_no || row.partName || row.part_name || row.materialName || row.material_name, '对账流水')
}

function generalManagerReconcileRowMeta(row = {}) {
  const outsource = generalManagerReconcileRowIsOutsource(row)
  return [
    firstText(row.moldNo, row.mold_no) ? `模具 ${firstText(row.moldNo, row.mold_no)}` : '',
    firstText(row.assemblyNo, row.assembly_no) ? `组装 ${firstText(row.assemblyNo, row.assembly_no)}` : '',
    outsource && firstText(row.partNo, row.part_no) ? `零件号 ${firstText(row.partNo, row.part_no)}` : '',
    outsource && firstText(row.partName, row.part_name) ? `零件名称 ${firstText(row.partName, row.part_name)}` : '',
    !outsource && firstText(row.materialName, row.material_name) ? `物料 ${firstText(row.materialName, row.material_name)}` : '',
    firstText(row.quantity) ? `数量 ${firstText(row.quantity)}${firstText(row.unit)}` : '',
    Number.isFinite(Number(row.unitPrice ?? row.unit_price)) ? `单价 ${generalManagerReconcileMoney(row.unitPrice ?? row.unit_price)}` : '',
    Number.isFinite(Number(row.taxRate ?? row.tax_rate)) ? `税率 ${Number(row.taxRate ?? row.tax_rate)}%` : '',
    firstText(row.occurTime, row.occur_time) ? firstText(row.occurTime, row.occur_time).replace('T', ' ').slice(0, 16) : ''
  ].filter(Boolean).join(' · ')
}

function generalManagerReconcileAdjustmentRecords(detail = {}, row = {}) {
  const ledgerId = firstText(row.ledgerId, row.ledger_id)
  return normalizeList(detail.adjustmentBreakdown || detail.adjustment_breakdown).filter((item) => {
    const itemLedgerId = firstText(item.ledgerId, item.ledger_id)
    if (ledgerId && itemLedgerId === ledgerId) return true
    const ledgerIds = Array.isArray(item.ledgerIds || item.ledger_ids) ? (item.ledgerIds || item.ledger_ids) : []
    return Boolean(ledgerId && ledgerIds.some((value) => String(value) === ledgerId))
  })
}

function generalManagerReconcileAdjustmentText(detail = {}, row = {}) {
  const records = generalManagerReconcileAdjustmentRecords(detail, row)
  const dispute = records.find((item) => firstText(item.kind) === 'supplier_dispute_adjustment')
  if (dispute) {
    const finalAmount = Number(dispute.finalAmount ?? dispute.final_amount)
    return Number.isFinite(finalAmount) ? `异议后 ${generalManagerReconcileMoney(finalAmount)}` : '对账方异议'
  }
  const amount = records.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
  if (!amount) return '—'
  return amount > 0
    ? generalManagerReconcileMoney(-amount)
    : `+${generalManagerReconcileMoney(Math.abs(amount))}`
}

function generalManagerReconcileApproverNames(step = {}) {
  const names = normalizeList(step.approverNames || step.approver_names).map((name) => displayText(name, '')).filter(Boolean)
  return displayText(step.operatorName || step.operator_name || names.join('、'), '暂未指定')
}

function generalManagerReconcileStepStatusLabel(status = '') {
  return {
    approved: '已通过',
    completed: '已完成',
    pending: '待处理',
    waiting: '未开始',
    not_started: '未开始',
    rejected: '已退回'
  }[firstText(status).toLowerCase()] || displayText(status, '未开始')
}

function generalManagerReconcileConversationStepDone(step = {}) {
  return ['approved', 'completed', 'passed', 'done'].includes(firstText(step.status).toLowerCase())
}

function generalManagerReconcileChainNodeTitle(node = {}) {
  return reconcileDocumentChainNodeTitle(node)
}

function generalManagerReconcileChainNodeNo(node = {}) {
  return reconcileDocumentChainNodeNo(node)
}

function generalManagerReconcileChainNodeStatus(node = {}) {
  return reconcileDocumentChainNodeStatus(node)
}

function generalManagerReconcileChainNodeTime(node = {}) {
  return reconcileDocumentChainNodeTime(node)
}

async function openGeneralManagerReconcileDocumentChain(row = {}) {
  if (generalManagerReconcileChainLoading.value) return
  generalManagerReconcileChainRow.value = row
  generalManagerReconcileChainNodes.value = []
  generalManagerReconcileChainError.value = ''
  generalManagerReconcileChainPopup.value?.open?.('bottom')
  generalManagerReconcileChainLoading.value = true
  try {
    const statementId = generalManagerReconcileStatementId(activeGeneralManagerReconcileTask.value)
    const detailId = generalManagerReconcileDetailId(row)
    if (!statementId || !detailId) throw new Error('当前明细缺少单据链标识')
    const result = await generalManagerAiConversationApi.getReconcileStatementDetailDocumentChain(statementId, detailId)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取对账单据链失败')
    const payload = result.data && typeof result.data === 'object' ? result.data : {}
    const chain = payload.chain && typeof payload.chain === 'object' ? payload.chain : {}
    const authoritativeRow = {
      ...row,
      ...(payload.detail && typeof payload.detail === 'object' ? payload.detail : {})
    }
    generalManagerReconcileChainRow.value = authoritativeRow
    generalManagerReconcileChainNodes.value = buildReconcileDocumentChain(
      authoritativeRow,
      normalizeList(chain.nodes || payload.nodes),
      reconcileDocumentChainExceptions(activeGeneralManagerReconcileDetail.value || {}, authoritativeRow),
      { formatMoney: generalManagerReconcileMoney }
    )
  } catch (error) {
    generalManagerReconcileChainError.value = error?.message || '读取对账单据链失败'
  } finally {
    generalManagerReconcileChainLoading.value = false
  }
}

function closeGeneralManagerReconcileDocumentChain() {
  generalManagerReconcileChainPopup.value?.close?.()
}

async function submitGeneralManagerReconcileAction(task, action, comment) {
  if (!task || generalManagerReconcileTaskSubmitting(task)) return false
  setGeneralManagerReconcileTaskSubmitting(task, action)
  try {
    const detail = await ensureGeneralManagerReconcileDetail(task)
    const taskId = generalManagerReconcileWorkflowTaskId(task)
    const businessRevision = generalManagerReconcileStatementRevision(detail)
    if (!taskId || businessRevision <= 0) throw new Error('当前董事长对账待办缺少审批任务或版本信息')
    const authority = await assertAgentReconcileAction({ statementId: generalManagerReconcileStatementId(task), taskId, roleKey: 'general_manager', action })
    const result = await generalManagerAiConversationApi.submitReconcileWorkflowTask(taskId, action, {
      businessRevision: authority.businessRevision,
      comment
    })
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '董事长对账审批提交失败')
    generalManagerReconcilePreviewPopup.value?.close?.()
    generalManagerReconcileRejectPopup.value?.close?.()
    activeGeneralManagerReconcileTask.value = null
    activeGeneralManagerReconcileDetail.value = null
    generalManagerReconcileRejectReason.value = ''
    await loadTodo()
    toast.showSuccessToast(action === 'approve' ? '董事长对账已确认，待办已刷新' : '董事长对账已退回，待办已刷新')
    return true
  } catch (error) {
    toast.showErrorToast(reconcileWorkflowErrorMessage(error, '董事长对账审批提交失败'))
    return false
  } finally {
    setGeneralManagerReconcileTaskSubmitting(task)
  }
}

async function approveGeneralManagerReconcile(task = {}) {
  if (!task) return
  await submitGeneralManagerReconcileAction(task, 'approve', '同意')
}

async function openGeneralManagerReconcileReject(task = {}) {
  try {
    const detail = await ensureGeneralManagerReconcileDetail(task)
    if (generalManagerReconcileStatementRevision(detail) <= 0) throw new Error('当前对账单缺少版本信息')
    generalManagerReconcileRejectReason.value = ''
    generalManagerReconcileRejectPopup.value?.open?.('center')
  } catch (error) {
    toast.showErrorToast(error?.message || '读取董事长对账明细失败')
  }
}

function closeGeneralManagerReconcileReject() {
  generalManagerReconcileRejectPopup.value?.close?.()
}

async function rejectGeneralManagerReconcile() {
  const reason = generalManagerReconcileRejectReason.value.trim()
  if (!reason) {
    toast.showErrorToast('请输入整单退回原因')
    return
  }
  await submitGeneralManagerReconcileAction(activeGeneralManagerReconcileTask.value, 'reject', reason)
}

function normalizeMessage(raw = {}) {
  const role = String(raw.role || raw.type || '').includes('user') ? 'user' : 'assistant'
  return {
    role,
    content: displayText(raw.content || raw.text || raw.message, ''),
    createdAt: raw.createdAt || raw.created_at || raw.time || raw.timestamp || new Date().toISOString(),
    cards: normalizeFinanceCards(raw),
    raw
  }
}

function normalizeFinanceCards(raw = {}) {
  const widgets = normalizeList(raw.widgets || raw.uiWidgets || raw.ui_widgets || raw.metadata?.widgets)
  return widgets.map((widget) => ({
    title: displayText(widget.title || widget.label, '审批查询'),
    desc: displayText(widget.description || widget.desc || widget.subtitle, '查看对账、扣款或付款确认事项'),
    action: widget.action || widget.type || '',
    type: widget.type || '',
    widget
  })).filter((card) => card.title)
}

function switchTab(tab) {
  currentTab.value = tab
  drawerPopup.value?.close()
  if (tab === 'todo') loadTodo()
  if (tab === 'order') loadTraces()
  if (tab === 'chat') {
    sessionId.value = ''
    sessionState.value = {}
    messages.value = []
    inputText.value = ''
    clearGeneralManagerReconcileConversationDetail()
  }
}

function openDrawer() {
  loadHistory()
  loadProjectSidebarTree()
  drawerPopup.value?.open('left')
}

async function ensureResidentSession() {
  if (residentSessionId.value) return residentSessionId.value
  const res = await generalManagerAiConversationApi.getResidentSession()
  if (res.code === API_CODE_SUCCESS) {
    residentSessionId.value = displayText(res.data?.session_id || res.data?.id || res.data?.session?.id, '')
  }
  return residentSessionId.value
}

async function ensureChatSession(title = '董事长工作台') {
  if (sessionId.value) return sessionId.value
  const res = await generalManagerAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '创建会话失败')
  sessionId.value = displayText(res.data?.session_id || res.data?.id, '')
  applySession(res)
  return sessionId.value
}

function applyPriceApprovalRoleQueue(summary = {}) {
  priceApprovalState.value = {
    rows: normalizeList(summary.items || summary.rows || summary.activeTasks)
  }
}

async function loadPriceApprovalInbox() {
  if (priceApprovalLoading.value) return
  priceApprovalLoading.value = true
  priceApprovalError.value = ''
  try {
    const residentId = await ensureResidentSession()
    if (!residentId) throw new Error('董事长常驻会话不可用，请稍后重试')
    const response = await generalManagerAiConversationApi.bootstrapApproval(residentId)
    if (response.code !== API_CODE_SUCCESS) {
      throw erpApprovalResponseError(response, '读取董事长审批待办失败')
    }
    priceApprovalState.value = extractPriceApprovalState(response)
  } catch (error) {
    priceApprovalState.value = {}
    priceApprovalError.value = erpApprovalFailureMessage(error, '读取董事长审批待办失败')
  } finally {
    priceApprovalLoading.value = false
  }
}

async function loadRoleQueueTodo({ syncPriceApprovals = false } = {}) {
  const response = await generalManagerAiConversationApi.listAiTodos()
  if (response.code !== API_CODE_SUCCESS) {
    throw new Error(response.message || '读取董事长待办失败')
  }
  const summary = normalizeRoleQueueSummary(response.data)
  if (syncPriceApprovals) await loadPriceApprovalInbox()
  todoItems.value = summary.activeTasks
}

async function loadApprovalHistory() {
  const response = await generalManagerAiConversationApi.getApprovalHistory({ limit: 100 })
  if (response.code !== API_CODE_SUCCESS) {
    throw new Error(response.message || '读取董事长已处理记录失败')
  }
  readonlyRoleTasks.value = normalizeApprovalHistory(response.data)
}

async function loadTodo() {
  todoLoading.value = true
  priceApprovalError.value = ''
  try {
    const results = await Promise.allSettled([
      loadRoleQueueTodo(),
      loadApprovalHistory(),
      loadPriceApprovalInbox(),
      loadArchivedStatements()
    ])
    if (results[0].status === 'rejected') {
      todoItems.value = []
    }
  } finally {
    todoLoading.value = false
  }
}

async function openPriceApproval(row = {}) {
  if (priceApprovalDetailLoading.value) return
  selectedPriceApproval.value = row
  priceApprovalDetail.value = {}
  priceApprovalDetailError.value = ''
  priceApprovalComment.value = ''
  priceApprovalLineDecisions.value = []
  priceApprovalDetailLoading.value = true
  priceApprovalPopup.value?.open('bottom')
  try {
    const detailPayload = buildPriceApprovalDetailPayload(row)
    if (!isValidPriceApprovalTodoId(detailPayload.requestId)) {
      throw new Error('该 ERP 审批缺少任务标识，无法打开详情')
    }
    let response
    let detail
    if (isGeneralManagerPriceApprovalTodo(row)) {
      response = await generalManagerAiConversationApi.getPriceApprovalTodo(detailPayload.todoId)
      if (response.code !== API_CODE_SUCCESS) {
        throw erpApprovalResponseError(response, '读取价格审批详情失败')
      }
      detail = record(response.data)
    } else {
      const residentId = await ensureResidentSession()
      if (!residentId) throw new Error('董事长常驻会话不可用，请稍后重试')
      response = await generalManagerAiConversationApi.openPriceApprovalDetail(
        residentId,
        detailPayload
      )
      if (response.code !== API_CODE_SUCCESS) {
        throw erpApprovalResponseError(response, '读取 ERP 审批详情失败')
      }
      detail = extractPriceApprovalDetail(response)
    }
    if (!Object.keys(detail).length) {
      throw new Error(priceApprovalApiMessage(response, 'ERP 审批详情为空'))
    }
    priceApprovalDetail.value = detail
    if (isGeneralManagerPriceApprovalTodo(row)) initializePriceApprovalLineDecisions(detail)
  } catch (error) {
    priceApprovalDetailError.value = erpApprovalFailureMessage(error, '读取 ERP 审批详情失败')
    toast.showErrorToast(priceApprovalDetailError.value)
  } finally {
    priceApprovalDetailLoading.value = false
  }
}

function openApprovalHistoryDetail(item = {}) {
  const source = record(item)
  const requestId = firstText(
    source.businessId,
    source.business_id,
    source.requestId,
    source.request_id
  )
  if (!isValidPriceApprovalTodoId(requestId)) {
    toast.showErrorToast('当前记录缺少业务标识，无法查看详情')
    return
  }
  openPriceApproval({
    ...source,
    requestId,
    requestNo: firstText(source.businessNo, source.business_no, source.requestNo, source.request_no),
    taskId: '',
    todoId: '',
    sourceMode: 'workflow',
    businessType: approvalBusinessTypeFromRow(source),
    processCode: firstText(source.processCode, source.process_code),
    readOnly: true,
    historyMode: true,
    historyAction: firstText(source.action, source.historyAction, source.history_action),
    focusSection: 'approval_history',
    title: firstText(source.title, source.businessNo, source.business_no)
  })
}

function resetPriceApprovalDetail() {
  selectedPriceApproval.value = null
  priceApprovalDetail.value = {}
  priceApprovalDetailError.value = ''
  priceApprovalComment.value = ''
  priceApprovalLineDecisions.value = []
}

function openPriceApprovalMaterialPopup() {
  priceApprovalMaterialPopup.value?.open('bottom')
}

function closePriceApprovalMaterialPopup() {
  priceApprovalMaterialPopup.value?.close()
}

function chairmanMaterialDetailId(row = {}) {
  return firstNumber(
    row.detailId,
    row.detail_id,
    row.purchaseRequestDetailId,
    row.purchase_request_detail_id,
    row.id
  )
}

function chairmanBooleanLike(value) {
  if (value === true || value === 1) return true
  if (value === false || value === 0) return false
  const normalized = String(value ?? '').trim().toLowerCase()
  if (['true', '1', 'yes', 'y'].includes(normalized)) return true
  if (['false', '0', 'no', 'n'].includes(normalized)) return false
  return null
}

function chairmanMaterialItemEditability(row = {}) {
  const businessType = normalizedPriceApprovalDetail.value.businessType
  if (
    isPriceApprovalTodoDetail.value
    || isOutsourceOrderApprovalDetail.value
    || businessType === 'purchase_manual_dispatch'
  ) return { editable: false, reason: '当前审批不支持修改设计订单物料' }

  const explicitEditable = chairmanBooleanLike(
    row.editable ?? row.isEditable ?? row.is_editable ?? row.canEdit ?? row.can_edit
  )
  const explicitReason = firstText(row.editBlockedReason, row.edit_blocked_reason)
  if (explicitEditable === true) return { editable: true, reason: '' }
  if (explicitEditable === false && explicitReason) return { editable: false, reason: explicitReason }

  const detail = record(priceApprovalDetail.value)
  const stageCode = firstText(
    row.requestStageCode,
    row.request_stage_code,
    row.currentStageCode,
    row.current_stage_code,
    detail.requestStageCode,
    detail.request_stage_code,
    detail.currentStageCode,
    detail.current_stage_code
  ).toLowerCase()
  if (['place_order', 'follow_up'].includes(stageCode)) {
    return { editable: false, reason: '当前阶段请先联系供应商沟通修改' }
  }
  if (['shipping_logistics', 'receiving_inspection', 'finish_inbound', 'reconcile_launch', 'reconcile_closure', 'cancelled'].includes(stageCode)) {
    return { editable: false, reason: '发货后禁止修改' }
  }
  if (['upload_import', 'approval_confirm', 'split_group', 'supplier_decision'].includes(stageCode)) {
    return { editable: true, reason: '' }
  }
  const statusLabel = firstText(row.statusLabel, row.status_label)
  const orderedQuantity = Number(row.orderedQuantity ?? row.ordered_quantity)
  if (statusLabel === '待下单' || (Number.isFinite(orderedQuantity) && orderedQuantity <= 0) || !stageCode) {
    return { editable: true, reason: '' }
  }
  return { editable: false, reason: explicitReason || '当前阶段不允许修改' }
}

function chairmanMaterialItemEditable(row = {}) {
  return chairmanMaterialItemEditability(row).editable && Boolean(chairmanMaterialDetailId(row))
}

function openChairmanMaterialItemEdit(row = {}) {
  const detailId = chairmanMaterialDetailId(row)
  if (!detailId) {
    toast.showErrorToast('物料明细缺少标识，无法修改')
    return
  }
  const editability = chairmanMaterialItemEditability(row)
  if (!editability.editable) {
    toast.showErrorToast(editability.reason || '当前物料禁止修改')
    return
  }
  activeChairmanMaterialEditItem.value = row
  chairmanMaterialItemEditForm.value = {
    materialMark: firstText(row.materialMark, row.material_mark),
    specification: firstText(row.specification, row.spec),
    modifyReason: firstText(row.modifyReason, row.modify_reason)
  }
  chairmanMaterialItemEditPopup.value?.open('bottom')
}

function resetChairmanMaterialItemEdit() {
  activeChairmanMaterialEditItem.value = null
  chairmanMaterialItemEditForm.value = { materialMark: '', specification: '', modifyReason: '' }
}

function closeChairmanMaterialItemEdit() {
  if (!chairmanMaterialItemEditSubmitting.value) chairmanMaterialItemEditPopup.value?.close()
}

function onChairmanMaterialItemEditPopupChange(event = {}) {
  if (!event.show && !chairmanMaterialItemEditSubmitting.value) resetChairmanMaterialItemEdit()
}

async function saveChairmanMaterialItemEdit() {
  if (chairmanMaterialItemEditSubmitting.value) return
  const item = activeChairmanMaterialEditItem.value
  const detailId = chairmanMaterialDetailId(item)
  const editability = chairmanMaterialItemEditability(item || {})
  if (!item || !detailId || !editability.editable) {
    toast.showErrorToast(editability.reason || '当前物料禁止修改')
    return
  }
  const materialMark = firstText(chairmanMaterialItemEditForm.value.materialMark)
  const specification = firstText(chairmanMaterialItemEditForm.value.specification)
  const modifyReason = firstText(chairmanMaterialItemEditForm.value.modifyReason)
  if (!modifyReason) {
    toast.showErrorToast('请填写修改原因')
    return
  }
  if (materialMark === firstText(item.materialMark, item.material_mark) && specification === firstText(item.specification, item.spec)) {
    toast.showErrorToast('未检测到变更')
    return
  }

  chairmanMaterialItemEditSubmitting.value = true
  try {
    const residentId = await ensureResidentSession()
    if (!residentId) throw new Error('董事长常驻会话不可用，请稍后重试')
    const response = await generalManagerAiConversationApi.updateDesignOrderItem(residentId, detailId, {
      materialMark,
      specification,
      modifyReason
    })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '修改设计订单明细失败')
    toast.showSuccessToast('修改成功')
    chairmanMaterialItemEditPopup.value?.close()
    await openPriceApproval(selectedPriceApproval.value || {})
  } catch (error) {
    toast.showErrorToast(error?.message || '修改设计订单明细失败')
  } finally {
    chairmanMaterialItemEditSubmitting.value = false
    resetChairmanMaterialItemEdit()
  }
}

function closePriceApprovalPopup() {
  if (priceApprovalActionLoading.value) return
  closeChairmanMaterialItemEdit()
  closePriceApprovalMaterialPopup()
  priceApprovalPopup.value?.close()
  resetPriceApprovalDetail()
}

function handlePriceApprovalPopupChange(event = {}) {
  if (!event.show && !priceApprovalActionLoading.value) {
    closePriceApprovalMaterialPopup()
    resetPriceApprovalDetail()
  }
}

function confirmPriceApproval(action) {
  return new Promise((resolve) => {
    uni.showModal({
      title: action === 'approve' ? '确认通过' : '确认驳回',
      content: action === 'approve' ? '确认通过当前 ERP 审批吗？' : '确认驳回当前 ERP 审批吗？',
      confirmColor: action === 'approve' ? '#2563eb' : '#dc2626',
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false)
    })
  })
}

function isStalePriceApprovalError(error) {
  const message = firstText(error?.message, error).toLowerCase()
  return [
    '已处理',
    '已审批',
    '已完成',
    '已失效',
    '不存在',
    '版本冲突',
    '状态已变更',
    'already handled',
    'already approved',
    'already rejected',
    'not found',
    'not pending',
    'no longer pending',
    'conflict',
    'stale',
    'version'
  ].some((token) => message.includes(token))
}

async function submitPriceApproval(action) {
  if (!canSubmitPriceApproval.value || priceApprovalActionLoading.value) return
  priceApprovalActionLoading.value = true
  if (!await confirmPriceApproval(action)) {
    priceApprovalActionLoading.value = false
    return
  }
  try {
    const detail = normalizedPriceApprovalDetail.value
    const selectedIdentity = buildPriceApprovalDetailPayload(selectedPriceApproval.value)
    const requestId = firstText(detail.requestId, selectedIdentity.requestId)
    const taskId = firstText(detail.taskId, detail.todoId, selectedIdentity.taskId)
    if (!isValidPriceApprovalTodoId(requestId) || !isValidPriceApprovalTodoId(taskId)) {
      throw new Error('该 ERP 审批缺少有效 taskId，请刷新待办后重试')
    }
    if (isPriceApprovalTodoDetail.value) {
      const { requiredIds, lines } = buildPriceApprovalSubmissionLines()
      if (
        action === 'approve'
        && (
          requiredIds.size === 0
          || lines.length !== requiredIds.size
          || new Set(lines.map((line) => Number(line.approvalId))).size !== requiredIds.size
          || lines.some((line) => (
            Number(line.orderSupplierId) <= 0
            || Number(line.orderUnitPrice) <= 0
          ))
        )
      ) {
        throw new Error('请完整填写每条明细的接单供应商和接单价格。')
      }
      const response = await generalManagerAiConversationApi.handlePriceApprovalTodo(
        taskId,
        action,
        {
          approvalComment: priceApprovalComment.value.trim(),
          lines: action === 'approve' ? lines : []
        }
      )
      if (response.code !== API_CODE_SUCCESS) {
        throw erpApprovalResponseError(response, priceApprovalApiMessage(response, '价格审批提交失败'))
      }
      priceApprovalPopup.value?.close()
      resetPriceApprovalDetail()
      toast.showSuccessToast(action === 'approve' ? 'ERP 审批已通过' : 'ERP 审批已驳回')
      await Promise.allSettled([loadPriceApprovalInbox(), loadRoleQueueTodo(), loadApprovalHistory()])
      return
    }
    const payload = cleanRecord({
      comment: priceApprovalComment.value.trim() || undefined,
      version: detail.approvalVersion || undefined,
      idempotencyKey: `general-manager-approval-${taskId}-${action}-${Date.now()}`
    })
    const residentId = await ensureResidentSession()
    if (!residentId) throw new Error('董事长常驻会话不可用，请稍后重试')
    const response = await generalManagerAiConversationApi.submitPriceApprovalAction(
      residentId,
      cleanRecord({
        ...payload,
        action,
        requestId,
        taskId,
        sourceMode: firstText(detail.sourceMode, selectedIdentity.sourceMode),
        businessType: firstText(detail.businessType, selectedIdentity.businessType),
        processCode: firstText(detail.processCode, selectedIdentity.processCode),
        approvalVersion: detail.approvalVersion || undefined
      })
    )
    const decision = erpApprovalDecision(response)
    if (response.code !== API_CODE_SUCCESS || !isErpApprovalSubmitted(response)) {
      throw erpApprovalResponseError(response, priceApprovalApiMessage(response, 'ERP 审批提交未生效'))
    }
    priceApprovalPopup.value?.close()
    resetPriceApprovalDetail()
    if (decision.endsWith('.submitted_refresh_failed')) {
      toast.showErrorToast('审批已提交，但列表刷新失败，请手动刷新')
    } else {
      toast.showSuccessToast(action === 'approve' ? 'ERP 审批已通过' : 'ERP 审批已驳回')
    }
    await Promise.allSettled([loadPriceApprovalInbox(), loadRoleQueueTodo(), loadApprovalHistory()])
  } catch (error) {
    toast.showErrorToast(erpApprovalFailureMessage(error, 'ERP 审批提交失败'))
    if (isStalePriceApprovalError(error)) await loadPriceApprovalInbox()
  } finally {
    priceApprovalActionLoading.value = false
  }
}

async function loadArchivedStatements() {
  archiveLoading.value = true
  try {
    const res = await generalManagerAiConversationApi.listArchivedStatements()
    if (res.code === API_CODE_SUCCESS) {
      archivedAllRows.value = normalizeList(res.data)
      applyArchiveFilters()
    } else {
      archivedAllRows.value = []
      archivedRows.value = []
      archiveTotal.value = 0
    }
  } finally {
    archiveLoading.value = false
  }
}

async function loadTraces() {
  traceLoading.value = true
  try {
    const keyword = traceKeyword.value.trim()
    const response = keyword
      ? await generalManagerAiConversationApi.searchFlowTraces({ keyword, limit: 30 })
      : await generalManagerAiConversationApi.getProjectSidebarTree({ state: 'active' })
    if (response.code !== API_CODE_SUCCESS) {
      throw new Error(response.message || '查询全链路数据失败')
    }
    const rows = keyword ? normalizeList(response.data) : normalizeProjectTreeRows(response.data)
    traceRows.value = rows
    if (keyword && !rows.length) {
      toast.showToast('没有查到匹配的全链路数据')
    }
  } catch (error) {
    traceRows.value = []
    toast.showErrorToast(error?.message || '查询全链路数据失败')
  } finally {
    traceLoading.value = false
  }
}

async function loadProjectSidebarTree() {
  projectLoading.value = true
  projectError.value = ''
  try {
    const response = await generalManagerAiConversationApi.getProjectSidebarTree({ state: 'active' })
    if (response.code !== API_CODE_SUCCESS) {
      throw new Error(response.message || '读取董事长项目列表失败')
    }
    projectRows.value = normalizeProjectTreeRows(response.data)
  } catch (error) {
    projectRows.value = []
    projectError.value = error?.message || '读取董事长项目列表失败'
  } finally {
    projectLoading.value = false
  }
}

function normalizeProjectTreeRows(data = {}) {
  return normalizeList(data)
    .map((project, index) => ({ ...record(project), _treeIndex: index }))
    .filter((project) => projectSidebarTitle(project) !== '-')
}

const visibleProjectTreeRows = computed(() => flattenProjectTreeRows(projectRows.value))

function projectSidebarKey(project = {}) {
  return displayText(project.projectNo || project.project_no || project.label || project._treeIndex, String(project._treeIndex || 0))
}

function projectSidebarTitle(project = {}) {
  return displayText(firstValue(project, ['projectNo', 'project_no', 'label', 'projectName', 'project_name']), '-')
}

function projectSidebarSubtitle(project = {}) {
  const moldCount = normalizeList(project.molds).length
  const activeCount = firstNumber(project.activeCount, project.active_count)
  if (moldCount || activeCount !== null) {
    return `${moldCount || 0} 模具 / ${activeCount || 0} 进行中`
  }
  return '点击查询项目全链路'
}

function projectSidebarProgress(project = {}) {
  const value = firstNumber(project.progressPercent, project.progress_percent, project.progress)
  if (value === null) return ''
  return `${Math.round(value)}%`
}

function projectSidebarDate(project = {}) {
  const date = firstText(
    firstValue(project, ['deliveryDate', 'delivery_date', 'updatedAt', 'updated_at']),
    firstNestedText(project, ['deliveryDate', 'delivery_date', 'lastConversationAt', 'last_conversation_at', 'updatedAt', 'updated_at'])
  )
  return date ? date.slice(0, 10) : ''
}

function projectTreeChildren(node = {}, type = 'project') {
  if (type === 'project') return normalizeList(node.molds || node.children)
  if (type === 'mold') return normalizeList(node.categories || node.categoryNodes || node.children)
  if (type === 'category') return normalizeList(node.splitGroups || node.groups || node.children || node.items)
  if (type === 'split') return normalizeList(node.suppliers || node.supplierGroups || node.children || node.items)
  if (type === 'supplier') return normalizeList(node.conversations || node.sessions || node.children || node.items)
  return normalizeList(node.children || node.items)
}

function projectTreeChildType(type = 'project') {
  return {
    project: 'mold',
    mold: 'category',
    category: 'split',
    split: 'supplier',
    supplier: 'leaf'
  }[type] || 'leaf'
}

function projectTreeNodeKey(node = {}, type = 'project', index = 0, parentKey = '') {
  const value = firstText(
    node.projectNo,
    node.project_no,
    node.moldNo,
    node.mold_no,
    node.key,
    node.groupId,
    node.group_id,
    node.groupNo,
    node.group_no,
    node.supplierId,
    node.supplier_id,
    node.sessionId,
    node.id,
    node.label,
    node.name,
    index
  )
  return `${parentKey}/${type}:${value}`
}

function projectTreeNodeTitle(node = {}, type = 'project') {
  if (type === 'project') return projectSidebarTitle(node)
  return displayText(firstText(
    node.label,
    node.title,
    node.moldNo,
    node.mold_no,
    node.categoryName,
    node.category_name,
    node.materialCategory,
    node.material_category,
    node.groupNo,
    node.group_no,
    node.supplierName,
    node.supplier_name,
    node.name,
    node.sessionTitle,
    node.session_title
  ), '-')
}

function projectTreeNodeSubtitle(node = {}, type = 'project', children = []) {
  if (type === 'project') return projectSidebarSubtitle(node)
  const status = firstText(node.statusLabel, node.status_label, node.statusName, node.status_name, node.status)
  const count = firstNumber(
    node.businessCount,
    node.business_count,
    node.detailCount,
    node.detail_count,
    node.pendingQuoteCount,
    node.pending_quote_count,
    node.total,
    children.length
  )
  if (status && count !== null) return `${status} / ${count}项业务`
  if (status) return status
  if (count !== null && count > 0) return `${count}项业务`
  return type === 'mold' ? '点击展开模具业务' : type === 'category' ? '点击展开分类业务' : '点击查看业务'
}

function projectTreeNodeBadge(node = {}, type = 'project', children = []) {
  if (type === 'project') return projectSidebarProgress(node)
  const status = firstText(node.quoteStatusLabel, node.quote_status_label, node.priceStatusLabel, node.price_status_label, node.badge, node.statusLabel, node.status_label)
  const count = firstNumber(node.pendingQuoteCount, node.pending_quote_count, node.businessCount, node.business_count, node.detailCount, node.detail_count)
  if (status && count !== null) return `${status} ${count}`
  if (status) return status
  return children.length ? `${children.length}项业务` : ''
}

function projectTreeNodeDate(node = {}, type = 'project') {
  if (type === 'project') return projectSidebarDate(node)
  const date = firstText(node.deliveryDate, node.delivery_date, node.updatedAt, node.updated_at, node.lastConversationAt, node.last_conversation_at)
  return date ? date.slice(0, 10) : ''
}

function isProjectTreeExpanded(key) {
  return expandedProjectTreeKeys.value.includes(key)
}

function flattenProjectTreeRows(nodes = [], type = 'project', parentKey = '', level = 0, context = {}) {
  return normalizeList(nodes).flatMap((raw, index) => {
    const node = record(raw)
    const key = projectTreeNodeKey(node, type, index, parentKey)
    const children = projectTreeChildren(node, type)
    const expanded = isProjectTreeExpanded(key)
    const nextContext = {
      ...context,
      projectNo: firstText(context.projectNo, node.projectNo, node.project_no),
      moldNo: firstText(context.moldNo, node.moldNo, node.mold_no)
    }
    const row = {
      key,
      type,
      level,
      raw: node,
      context: nextContext,
      title: projectTreeNodeTitle(node, type),
      subtitle: projectTreeNodeSubtitle(node, type, children),
      badge: projectTreeNodeBadge(node, type, children),
      date: projectTreeNodeDate(node, type),
      hasChildren: children.length > 0,
      expanded
    }
    const childRows = expanded
      ? flattenProjectTreeRows(children, projectTreeChildType(type), key, level + 1, nextContext)
      : []
    return [row, ...childRows]
  })
}

function toggleProjectTreeNode(key) {
  const next = new Set(expandedProjectTreeKeys.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedProjectTreeKeys.value = Array.from(next)
}

function handleProjectTreeNode(node = {}) {
  if (node.hasChildren) {
    toggleProjectTreeNode(node.key)
    return
  }
  openProjectPrompt({ ...record(node.raw), projectNo: node.context?.projectNo, moldNo: node.context?.moldNo, label: node.title })
}

function projectTreeIcon(node = {}) {
  return node.type === 'project' ? 'folder' : node.type === 'mold' ? 'gear' : node.type === 'category' ? 'list' : 'paperclip'
}

function projectTreeIconColor(node = {}) {
  return node.type === 'project' ? '#d97706' : node.type === 'mold' ? '#2563eb' : node.type === 'category' ? '#64748b' : '#94a3b8'
}

function openProjectPrompt(project = {}) {
  const projectNo = projectSidebarTitle(project)
  if (!projectNo || projectNo === '-') return
  drawerPopup.value?.close()
  currentTab.value = 'chat'
  sessionId.value = ''
  messages.value = []
  inputText.value = ''
  sendSuggestion(`查 ${projectNo} 整体进度`)
}

function traceKey(row = {}) {
  return displayText(firstValue(row, ['id', 'traceId', 'trace_id', 'businessNo', 'business_no', 'orderNo', 'order_no', 'projectNo', 'project_no', 'moldNo', 'mold_no']) || JSON.stringify(row).slice(0, 60), '')
}

function traceTitle(row = {}) {
  return displayText(firstValue(row, ['businessNo', 'business_no', 'orderNo', 'order_no', 'requestNo', 'request_no', 'projectNo', 'project_no', 'moldNo', 'mold_no', 'title', 'label']), '全链路节点')
}

function traceStatus(row = {}) {
  return chairmanDisplayText(displayText(firstValue(row, ['statusLabel', 'status_label', 'statusName', 'status_name', 'status', 'nodeName', 'node_name']), '-'))
}

function traceProject(row = {}) {
  return displayText(firstValue(row, ['projectNo', 'project_no', 'moldNo', 'mold_no', 'modelNo', 'model_no']), '-')
}

function traceBizType(row = {}) {
  return displayText(firstValue(row, ['businessType', 'business_type', 'bizType', 'biz_type', 'type', 'conversationKind', 'conversation_kind']), '-')
}

function traceDate(row = {}) {
  return displayText(firstValue(row, ['deliveryDate', 'delivery_date', 'dueDate', 'due_date', 'updatedAt', 'updated_at', 'createdAt', 'created_at']), '-').slice(0, 10)
}

function tracePartner(row = {}) {
  return displayText(firstValue(row, ['supplierName', 'supplier_name', 'supplierShortName', 'supplier_short_name', 'partnerName', 'partner_name', 'customerName', 'customer_name']), '-')
}

async function loadHistory() {
  historyLoading.value = true
  try {
    const res = await generalManagerAiConversationApi.listSidebarSummaries()
    historyRows.value = res.code === API_CODE_SUCCESS
      ? normalizeList(res.data)
        .filter((session) => !isReconcileConversationSession(session))
        .map(normalizeSessionSummary)
        .filter(isVisibleHistorySession)
      : []
  } finally {
    historyLoading.value = false
  }
}

function applySession(res = {}) {
  const data = record(res.data)
  const nextState = record(
    res.state
      || data.state
      || data.session?.state
      || data.conversation?.state
      || res.session?.state
  )
  const nextIsReconcile = isReconcileConversationSession(nextState)
  const nextReferenceKey = nextIsReconcile
    ? reconcileStatementReferenceKey(record(nextState.procurementContext))
    : ''
  if (
    generalManagerReconcileConversationDetailKey.value
    && generalManagerReconcileConversationDetailKey.value !== nextReferenceKey
  ) {
    clearGeneralManagerReconcileConversationDetail()
  }
  sessionState.value = nextState
  const rows = normalizeList(
    data.messages
      || data.message_list
      || data.conversation?.messages
      || data.session?.messages
      || nextState.messages
      || nextState.message_list
  )
  if (rows.length) {
    const normalizedRows = rows.map(normalizeMessage).filter((item) => item.content || item.cards?.length)
    messages.value = buildFinanceDisplayMessages(normalizedRows, data)
    scrollToBottom()
  } else {
    messages.value = []
  }
  if (!nextIsReconcile) clearGeneralManagerReconcileConversationDetail()
}

function buildFinanceDisplayMessages(rows = [], data = {}) {
  const meta = extractFinanceFlowMeta(data, rows)
  if (!meta) return rows
  const eventMessages = rows.filter(isFinanceFlowEventMessage)
  if (eventMessages.length < 3) return rows
  const eventSet = new Set(eventMessages)
  const firstIndex = rows.findIndex((item) => eventSet.has(item))
  const displayRows = []
  rows.forEach((item, index) => {
    if (index === firstIndex) {
      displayRows.push({
        role: 'assistant',
        content: meta.intro,
        createdAt: item.createdAt,
        cards: [],
        flowSummary: {
          ...meta,
          lines: buildFinanceFlowLines(eventMessages)
        }
      })
    }
    if (!eventSet.has(item)) displayRows.push(item)
  })
  return displayRows
}

function extractFinanceFlowMeta(data = {}, rows = []) {
  const state = data.state || data.session?.state || data.conversation?.state || {}
  const textBucket = [
    data.title,
    data.session?.title,
    data.conversation?.title,
    state.title,
    state.conversationTitle,
    state.conversation_title,
    state.statementNo,
    state.statement_no,
    ...rows.map((item) => item.content)
  ].filter(Boolean).join(' ')
  if (!/(对账|reconcile|PRS\d{6,}|金额异议|已归档)/.test(textBucket)) return null
  const title = displayText(data.title || data.session?.title || data.conversation?.title || state.title || state.conversationTitle || state.conversation_title, '')
  const statementNo = displayText(
    state.statementNo || state.statement_no || data.statementNo || data.statement_no || textBucket.match(/PRS\d{8,}/)?.[0],
    ''
  )
  const parsed = parseFinanceReconcileTitle(title || textBucket)
  const currentNode = displayText(
    state.currentNode || state.current_node || state.currentNodeLabel || state.current_node_label || state.statusLabel || state.status_label,
    textBucket.includes('已归档') ? '已归档' : '处理中'
  )
  const intro = parsed.partnerName && parsed.month
    ? `正在进行${parsed.partnerName}的${parsed.month}月${parsed.bizTypeLabel}流程。`
    : `正在进行${parsed.bizTypeLabel || '对账'}流程。`
  const flowTitle = title || [parsed.period, parsed.partnerName, parsed.partnerTypeLabel, parsed.bizTypeLabel].filter(Boolean).join(' ')
  return {
    title: flowTitle || '对账流程',
    subtitle: [statementNo, currentNode].filter(Boolean).join(' / '),
    intro,
    currentNode,
    steps: buildFinanceFlowSteps(currentNode)
  }
}

function parseFinanceReconcileTitle(text = '') {
  const normalized = displayText(text, '').replace(/\s+/g, ' ').trim()
  const match = normalized.match(/(\d{4})-(\d{1,2})\s+(.+?)(?:\s+(供应商|加工方))?\s*(原材对账|委外对账|加工方对账|对账)/)
  if (!match) {
    return {
      period: '',
      month: '',
      partnerName: '',
      partnerTypeLabel: normalized.includes('加工方') ? '加工方' : normalized.includes('供应商') ? '供应商' : '',
      bizTypeLabel: normalized.includes('委外') || normalized.includes('加工') ? '委外对账' : '原材对账'
    }
  }
  return {
    period: `${match[1]}-${match[2].padStart(2, '0')}`,
    month: String(Number(match[2])),
    partnerName: match[3].trim(),
    partnerTypeLabel: match[4] || '',
    bizTypeLabel: match[5] === '加工方对账' ? '委外对账' : match[5]
  }
}

function isFinanceFlowEventMessage(message = {}) {
  if (message.role === 'user') return false
  const content = displayText(message.content, '')
  return /(对账|审批|异议|归档|供应商|采购主管|财务人员|董事长|总经理|品质人员|仓库人员|内部审批)/.test(content)
}

function buildFinanceFlowLines(eventMessages = []) {
  const lines = []
  eventMessages.forEach((message) => {
    displayText(message.content, '').split(/\n+/).forEach((line) => {
      const normalized = line.trim()
      if (normalized && !lines.includes(normalized)) lines.push(normalized)
    })
  })
  return lines
}

function buildFinanceFlowSteps(currentNode = '') {
  const titles = [
    '采购主管提交对账',
    '品质/仓库并行通过',
    '内部审批完成',
    '供应商金额异议',
    '采购主管处理异议',
    '财务通过',
    '董事长通过',
    '异议审批完成',
    '供应商再次确认',
    '归档'
  ]
  const archived = String(currentNode).includes('归档')
  return titles.map((title) => ({
    title,
    time: archived ? '' : title === currentNode ? '处理中' : '',
    done: archived || title.includes(currentNode)
  }))
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || sending.value) return
  sending.value = true
  inputText.value = ''
  currentTab.value = 'chat'
  messages.value.push({ role: 'user', content, createdAt: new Date().toISOString(), cards: [] })
  scrollToBottom()
  try {
    const id = await ensureChatSession(content.slice(0, 28) || '董事长工作台')
    const res = await generalManagerAiConversationApi.sendMessage(id, content)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '发送失败')
    const sessionRes = await generalManagerAiConversationApi.getSession(id)
    if (sessionRes.code === API_CODE_SUCCESS) {
      const before = messages.value.length
      applySession(sessionRes)
      if (messages.value.length > before) return
    }
    messages.value.push(buildFallbackReply(content))
    scrollToBottom()
  } catch (error) {
    messages.value.push(buildFallbackReply(content))
    toast.showErrorToast(error?.message || '发送失败，已显示本地董事长建议')
    scrollToBottom()
  } finally {
    sending.value = false
  }
}

function sendSuggestion(text) {
  inputText.value = text
  sendMessage()
}

function buildFallbackReply(content) {
  const isReconcile = /对账|扣款|付款|金额|发票|结算/.test(content)
  return {
    role: 'assistant',
    createdAt: new Date().toISOString(),
    content: isReconcile
      ? `已按董事长角色梳理“${content}”：建议先核对对账单归档状态、金额口径、扣款来源和付款确认节点，再回到对账单管理查看明细。`
      : `已收到“${content}”。董事长 AI 可继续帮你查询审批详情、整理风险、说明处理意见和对账归档记录。`,
    cards: [
      { title: '采购对账', desc: '打开对账单管理，查看归档对账记录和明细', action: 'reconcile' }
    ]
  }
}

function handleFinanceCard(card) {
  if (isFullChainWidget(card)) {
    openFullChainDetail(card)
    return
  }
  if (card.action === 'reconcile' || card.title.includes('对账')) {
    uni.navigateTo({ url: '/pages/reconcile/statement/index' })
  }
}

function isFullChainWidget(card = {}) {
  const type = displayText(card.type || card.action || card.widget?.type, '')
  return type.includes('s14.mold_full_chain')
    || displayText(card.title, '').includes('项目进度详情')
    || normalizeList(card.widget?.sections).length > 0
}

function openFullChainDetail(card = {}) {
  selectedFullChainWidget.value = record(card.widget || card)
  fullChainPopup.value?.open('center')
}

function closeFullChainDetail() {
  fullChainPopup.value?.close()
}

function normalizeFullChainSection(section = {}) {
  const rows = normalizeList(section.rows)
  const columns = normalizeList(section.columns)
  const fallbackColumns = rows.length ? Object.keys(record(rows[0])).slice(0, 8).map((key) => ({ key, label: key })) : []
  return {
    title: displayText(section.title || section.label, ''),
    total: Number(section.total ?? rows.length) || 0,
    unit: displayText(section.unit, section.title?.includes('状态') ? '个' : '条'),
    emptyText: displayText(section.emptyText || section.empty_text, '暂无数据'),
    columns: (columns.length ? columns : fallbackColumns).map((column) => ({
      key: displayText(column.key || column.dataIndex || column.prop, ''),
      label: displayText(column.label || column.title || column.name || column.key, '')
    })).filter((column) => column.key),
    rows
  }
}

function fullChainGridColumns(section = {}) {
  const count = Math.max(normalizeList(section.columns).length, 1)
  return `repeat(${count}, minmax(150rpx, 1fr))`
}

function fullChainTableWidth(section = {}) {
  const count = Math.max(normalizeList(section.columns).length, 1)
  return `${Math.max(count * 150, 620)}rpx`
}

function fullChainRowKey(row = {}, index = 0) {
  return displayText(firstValue(row, ['id', 'key', 'node', 'partNo', 'part_no', 'materialNo', 'material_no', 'moldNo', 'mold_no']) || index, String(index))
}

function fullChainCell(row = {}, key = '') {
  const value = row?.[key]
  if (Array.isArray(value)) return value.map((item) => displayText(item, '')).filter(Boolean).join('、') || '-'
  if (value && typeof value === 'object') return displayText(value.label || value.name || value.title || value.value, '-')
  return displayText(value, '-')
}

function fillTodoPrompt(item) {
  currentTab.value = 'chat'
  inputText.value = `${displayText(item.title || item.statementNo, '董事长待办')} 如何处理`
}

function toggleTodo(item) {
  const key = todoKey(item)
  expandedTodoKey.value = expandedTodoKey.value === key ? '' : key
}

function todoTitle(item = {}) {
  const statement = statementRecord(item)
  const no = displayText(statement.statementNo || statement.statement_no || statement.no || statement.code || item.statementNo || item.statement_no, '')
  const title = displayText(item.title || statement.title || item.name || statement.name, '')
  if (title && no && !title.includes(no)) return `${title}： ${no}`
  return displayText(title || no, '董事长待办')
}

function todoSubtitle(item = {}) {
  const summarySource = item.summary
  const summary = typeof summarySource === 'object'
    ? firstText(summarySource.title, summarySource.description, summarySource.subtitle)
    : displayText(summarySource || item.subtitle || item.description || statementProcessingText(item), '')
  if (summary && summary !== '-') return summary
  return statementSubtitle(item)
}

function todoStatus(item = {}) {
  const status = displayText(item.statusLabel || item.status_label || item.statusName || item.status_name || item.status || statementNode(item), '待处理')
  return {
    pending: '待处理',
    in_progress: '处理中',
    waiting_external: '外部等待'
  }[status.toLowerCase()] || status
}

function todoDate(item = {}) {
  const statement = statementRecord(item)
  const text = displayText(item.actionTime || item.action_time || item.updatedAt || item.updated_at || item.createdAt || item.created_at || statement.updatedAt || statement.updated_at || statement.createdAt || statement.created_at, '')
  const normalized = text.replace('T', ' ')
  const full = normalized.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  if (full) return `${full[2]}/${full[3]} ${full[4]}:${full[5]}`
  const day = normalized.match(/(\d{4})-(\d{2})-(\d{2})/)
  return day ? `${day[2]}/${day[3]}` : ''
}

function toggleStatement(row) {
  const key = statementKey(row)
  expandedStatementKey.value = expandedStatementKey.value === key ? '' : key
}

async function openStatement(row) {
  const base = statementRecord(row || {})
  previewStatement.value = base
  previewFlowVisible.value = true
  previewSideMode.value = 'flow'
  selectedStatementChain.value = null
  statementPreviewPopup.value?.open('center')
  let statementId = firstValue(base, ['id', 'statementId', 'statement_id'])
  let resolvedBase = base

  previewLoading.value = true
  try {
    if (!statementId && previewStatementNo.value && previewStatementNo.value !== '对账单') {
      const lookup = await generalManagerAiConversationApi.findStatementByNo(previewStatementNo.value)
      if (lookup.code === API_CODE_SUCCESS && lookup.data) {
        resolvedBase = {
          ...base,
          ...statementRecord(lookup.data)
        }
        previewStatement.value = resolvedBase
        statementId = firstValue(resolvedBase, ['id', 'statementId', 'statement_id'])
      }
    }
    if (!statementId) return
    const res = await generalManagerAiConversationApi.getStatementDetail(statementId)
    if (res.code === API_CODE_SUCCESS && res.data) {
      previewStatement.value = {
        ...resolvedBase,
        ...statementRecord(res.data),
        rawDetail: res.data
      }
    }
  } catch (error) {
    console.warn('load statement detail failed', error)
  } finally {
    previewLoading.value = false
  }
}

function closeStatementPreview() {
  statementPreviewPopup.value?.close()
}

function showPreviewFlow() {
  previewSideMode.value = 'flow'
  previewFlowVisible.value = true
}

function openStatementChain(row = {}) {
  selectedStatementChain.value = row
  previewSideMode.value = 'chain'
  previewFlowVisible.value = true
}

async function downloadStatement(row = {}) {
  const statement = statementRecord(row)
  const statementId = generalManagerReconcileStatementId(row) || Number(firstValue(statement, ['id', 'statementId', 'statement_id']))
  if (!statementId) {
    toast.showErrorToast('当前对账单缺少正式单据 ID，无法下载。')
    return
  }
  if (reconcileDownloadBusy.value) return
  reconcileDownloadBusy.value = true
  try {
    const result = await generalManagerAiConversationApi.downloadReconcileStatement(statementId)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '下载对账单失败')
  } catch (error) {
    toast.showErrorToast(error?.message || '下载对账单失败')
  } finally {
    reconcileDownloadBusy.value = false
  }
}

async function resolveGeneralManagerReconcileConversationDetail(reference = {}) {
  let statementId = Number(reference.statementId || 0)
  if (!(statementId > 0) && reference.statementNo) {
    const matched = await generalManagerAiConversationApi.findStatementByNo(reference.statementNo)
    if (matched.code !== API_CODE_SUCCESS) throw new Error(matched.message || '读取正式对账单失败')
    statementId = Number(firstValue(statementRecord(matched.data), ['id', 'statementId', 'statement_id']))
  }
  if (!(statementId > 0)) throw new Error('当前对账会话缺少正式对账单引用。')
  const result = await generalManagerAiConversationApi.getReconcileStatement(statementId)
  if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取正式对账单失败')
  const detail = record(result.data)
  if (!Object.keys(record(detail.statement)).length) throw new Error('正式对账单未返回单据信息。')
  return detail
}

async function loadGeneralManagerReconcileConversation(force = false, { background = false } = {}) {
  if (!activeGeneralManagerReconcileConversation.value) {
    pauseGeneralManagerReconcileConversationPolling()
    return
  }
  if (generalManagerReconcileConversationLoading.value) return
  generalManagerReconcileConversationPolling = true
  clearGeneralManagerReconcileConversationPollTimer()
  const reference = activeGeneralManagerReconcileReference.value
  const referenceKey = reconcileStatementReferenceKey(reference)
  if (!referenceKey) {
    generalManagerReconcileConversationPolling = false
    generalManagerReconcileConversationError.value = '当前对账会话缺少正式对账单引用。'
    return
  }
  if (!force && generalManagerReconcileConversationDetail.value && generalManagerReconcileConversationDetailKey.value === referenceKey) {
    scheduleGeneralManagerReconcileConversationPoll()
    return
  }
  const requestToken = ++generalManagerReconcileConversationLoadToken
  if (!background || !generalManagerReconcileConversationDetail.value) generalManagerReconcileConversationLoading.value = true
  if (!background) generalManagerReconcileConversationError.value = ''
  try {
    const detail = await resolveGeneralManagerReconcileConversationDetail(
      reference
    )
    if (
      requestToken !== generalManagerReconcileConversationLoadToken
      || reconcileStatementReferenceKey(activeGeneralManagerReconcileReference.value) !== referenceKey
    ) return
    const nextProgressKey = reconcileConversationProgressSignature(detail)
    const progressChanged = Boolean(
      generalManagerReconcileConversationProgressKey
      && nextProgressKey
      && generalManagerReconcileConversationProgressKey !== nextProgressKey
    )
    generalManagerReconcileConversationDetail.value = detail
    generalManagerReconcileConversationDetailKey.value = referenceKey
    generalManagerReconcileConversationProgressKey = nextProgressKey
    generalManagerReconcileConversationError.value = ''
    if (progressChanged) void loadTodo()
  } catch (error) {
    if (
      requestToken === generalManagerReconcileConversationLoadToken
      && reconcileStatementReferenceKey(activeGeneralManagerReconcileReference.value) === referenceKey
    ) {
      if (!background || !generalManagerReconcileConversationDetail.value) {
        generalManagerReconcileConversationError.value = error?.message || '读取正式对账单失败'
      }
    }
  } finally {
    if (requestToken === generalManagerReconcileConversationLoadToken) {
      generalManagerReconcileConversationLoading.value = false
      scheduleGeneralManagerReconcileConversationPoll()
    }
  }
}

function openGeneralManagerReconcileConversationDetail() {
  const detail = record(generalManagerReconcileConversationDetail.value)
  const statement = record(detail.statement)
  if (!Object.keys(statement).length) return
  const reference = activeGeneralManagerReconcileReference.value
  activeGeneralManagerReconcileTask.value = {
    domain: 'reconcile',
    status: reference.taskId ? 'pending' : 'completed',
    source_biz_id: firstText(statement.id, statement.statementId, statement.statement_id, reference.statementId),
    payload: {
      domain: 'reconcile',
      statement: {
        ...statement,
        statementId: firstValue(statement, ['id', 'statementId', 'statement_id']) || reference.statementId,
        statementNo: firstText(statement.statementNo, statement.statement_no, reference.statementNo)
      },
      workflow: reference.taskId ? { taskId: reference.taskId } : {}
    }
  }
  activeGeneralManagerReconcileDetail.value = detail
  nextTick(() => generalManagerReconcilePreviewPopup.value?.open?.('bottom'))
}

async function openHistory(session) {
  const targetSessionId = firstText(session?.sessionId)
  if (!targetSessionId) return
  try {
    const res = await generalManagerAiConversationApi.getSession(targetSessionId)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载会话失败')
    const data = record(res.data)
    const state = record(res.state || data.state || data.session?.state || data.conversation?.state || res.session?.state)
    const loadedRole = firstText(
      state.roleResidentKey,
      state.role_resident_key,
      state.roleContextKey,
      state.role_context_key,
      data.roleResidentKey,
      data.role_resident_key,
      data.roleContextKey,
      data.role_context_key
    )
    if (loadedRole !== 'general_manager') throw new Error('该会话不属于董事长，已阻止打开。')
    drawerPopup.value?.close()
    currentTab.value = 'chat'
    sessionId.value = targetSessionId
    inputText.value = ''
    clearGeneralManagerReconcileConversationDetail()
    applySession(res)
    await loadGeneralManagerReconcileConversation()
  } catch (error) {
    toast.showErrorToast(error?.message || '加载历史会话失败')
  }
}
async function openReconcileStatementSession(payload = {}) {
  if (!payload.sessionId) return
  await openHistory({ sessionId: payload.sessionId, title: payload.title || payload.statement?.businessTitle })
}

function normalizeSessionSummary(session = {}) {
  const updatedAt = session.updatedAt || session.updated_at || session.lastMessageAt || session.last_message_at || session.createdAt || session.created_at || new Date().toISOString()
  return {
    sessionId: displayText(session.sessionId || session.session_id || session.id, ''),
    title: displayText(session.title || session.name, '董事长对话'),
    roleResidentKey: displayText(session.roleResidentKey || session.role_resident_key || session.roleContextKey || session.role_context_key, ''),
    conversationKind: displayText(session.conversationKind || session.conversation_kind || session.kind || session.sessionKind || session.session_kind, ''),
    timeLabel: relativeTime(updatedAt)
  }
}

function isVisibleHistorySession(session = {}) {
  if (!session.sessionId) return false
  const title = displayText(session.title, '')
  const kind = displayText(session.conversationKind, '').toLowerCase()
  if (kind === 'todo') return false
  if (kind.includes('resident')) return false
  if (title.endsWith('常驻会话') || title.endsWith('待办事项')) return false
  return true
}

function legacyStatementKey(row = {}) {
  return displayText(row.id || row.statementId || row.statementNo || JSON.stringify(row), Math.random())
}

function legacyStatementTitle(row = {}) {
  return displayText(row.statementNo || row.title || row.periodName || row.periodMonth, '已归档对账单')
}

function legacyStatementSubtitle(row = {}) {
  const partner = displayText(row.partnerName || row.supplierName || row.processorName || row.counterpartyName, '供应商/加工方')
  const amount = displayText(row.totalAmount || row.statementAmount || row.payableAmount, '')
  return amount ? `${partner} · ${amount}` : partner
}

function legacyStatementDate(row = {}) {
  const text = displayText(row.archivedAt || row.updatedAt || row.createdAt || row.periodMonth, '')
  return text ? text.slice(5, 10).replace('-', '/') : '-'
}

function statementRecord(row = {}) {
  const payload = taskPayload(row)
  const data = row.data && typeof row.data === 'object' ? row.data : {}
  const detail = row.detail && typeof row.detail === 'object' ? row.detail : {}
  const statement = payload.statement && typeof payload.statement === 'object' ? payload.statement : {}
  const rowStatement = row.statement && typeof row.statement === 'object' ? row.statement : {}
  const dataStatement = data.statement && typeof data.statement === 'object' ? data.statement : {}
  const detailStatement = detail.statement && typeof detail.statement === 'object' ? detail.statement : {}
  const preview = payload.preview && typeof payload.preview === 'object' ? payload.preview : {}
  const workflowProgress = row.workflowProgress || row.workflow_progress || row.processProgress || row.process_progress || row.approvalProgress || row.approval_progress || data.workflowProgress || data.workflow_progress || data.processProgress || data.process_progress || payload.workflowProgress || payload.workflow_progress || payload.processProgress || payload.process_progress || statement.workflowProgress || statement.workflow_progress || rowStatement.workflowProgress || rowStatement.workflow_progress || {}
  const details = row.details || row.detailList || row.detail_list || row.items || row.rows || data.details || data.detailList || data.detail_list || data.rows || detail.details || detail.detailList || detail.detail_list || detail.rows || payload.details || payload.detailList || payload.detail_list || payload.rows || statement.details || statement.detailList || statement.detail_list || statement.rows || rowStatement.details || rowStatement.detailList || rowStatement.detail_list || rowStatement.rows || dataStatement.details || detailStatement.details || preview.details || preview.rows
  const workflowNodes = row.workflowNodes || row.workflow_nodes || row.processNodes || row.process_nodes || row.approvalNodes || row.approval_nodes || row.flowNodes || row.flow_nodes || data.workflowNodes || data.workflow_nodes || data.processNodes || data.process_nodes || payload.workflowNodes || payload.workflow_nodes || payload.processNodes || payload.process_nodes || statement.workflowNodes || statement.workflow_nodes || rowStatement.workflowNodes || rowStatement.workflow_nodes || workflowProgress.nodes || workflowProgress.records || workflowProgress.steps || workflowProgress.list
  return {
    ...row,
    ...data,
    ...payload,
    ...preview,
    ...detail,
    ...statement,
    ...rowStatement,
    ...dataStatement,
    ...detailStatement,
    details,
    workflowNodes,
    workflowProgress
  }
}

function applyArchiveFilters() {
  const keyword = archiveKeyword.value.trim().toLowerCase()
  const month = archiveMonth.value.trim().toLowerCase()
  archivedRows.value = archivedAllRows.value.filter((row) => {
    const statement = statementRecord(row)
    const keywordText = [
      statementTitle(row),
      statementPartner(row),
      statement.statementNo,
      statement.statement_no,
      statement.periodName,
      statement.period_name
    ].join(' ').toLowerCase()
    const monthText = [
      statementPeriod(row),
      statement.periodMonth,
      statement.period_month,
      statement.createdAt,
      statement.created_at,
      statement.archivedAt,
      statement.archived_at
    ].join(' ').toLowerCase()
    return (!keyword || keywordText.includes(keyword)) && (!month || monthText.includes(month))
  })
  archiveTotal.value = archivedRows.value.length
  if (!archivedRows.value.some((row) => statementKey(row) === expandedStatementKey.value)) {
    expandedStatementKey.value = ''
  }
}

function statementKey(row = {}) {
  const statement = statementRecord(row)
  return displayText(statement.id || statement.statementId || statement.statement_id || statement.statementNo || statement.statement_no || row.id || JSON.stringify(row), Math.random())
}

function statementTitle(row = {}) {
  const statement = statementRecord(row)
  const no = displayText(firstValue(statement, ['statementNo', 'statement_no', 'statementId', 'statement_id', 'no', 'code', 'id']), '')
  const title = displayText(statement.title || statement.name, '')
  if (title && title.includes('已归档')) return title
  if (no) return `已归档： ${no}`
  return displayText(title || statement.periodName || statement.period_name || statement.periodMonth || statement.period_month, '已归档对账单')
}

function statementSubtitle(row = {}) {
  const partner = statementPartner(row)
  const period = statementPeriod(row)
  return period && period !== '-' ? `对账对象：${partner} / ${period}` : `对账对象：${partner}`
}

function statementDate(row = {}) {
  const statement = statementRecord(row)
  const text = displayText(firstValue(statement, ['archivedAt', 'archived_at', 'updatedAt', 'updated_at', 'createdAt', 'created_at', 'finishedAt', 'finished_at', 'periodMonth', 'period_month']), '')
  const normalized = text.replace('T', ' ')
  const full = normalized.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  if (full) return `${full[2]}/${full[3]} ${full[4]}:${full[5]}`
  const day = normalized.match(/(\d{4})-(\d{2})-(\d{2})/)
  return day ? `${day[2]}/${day[3]}` : '-'
}

function statementPartner(row = {}) {
  const statement = statementRecord(row)
  return displayText(firstValue(statement, ['partnerName', 'partner_name', 'supplierName', 'supplier_name', 'processorName', 'processor_name', 'counterpartyName', 'counterparty_name', 'companyName', 'company_name', 'vendorName', 'vendor_name', 'partner']), '供应商/加工方')
}

function statementPeriod(row = {}) {
  const statement = statementRecord(row)
  return displayText(firstValue(statement, ['periodMonth', 'period_month', 'periodName', 'period_name', 'accountPeriod', 'account_period', 'statementMonth', 'statement_month', 'billingMonth', 'billing_month', 'month', 'period']), '-')
}

function statementNode(row = {}) {
  const statement = statementRecord(row)
  return chairmanDisplayText(displayText(firstValue(statement, ['currentNode', 'current_node', 'nodeName', 'node_name', 'statusLabel', 'status_label', 'statusName', 'status_name', 'currentStatus', 'current_status', 'status']), '已归档'))
}
function statementAmount(row = {}, type = 'total') {
  const statement = statementRecord(row)
  const amountMap = {
    withoutTax: firstValue(statement, ['amountWithoutTax', 'amount_without_tax', 'untaxedAmount', 'untaxed_amount', 'noTaxAmount', 'no_tax_amount', 'netAmount', 'net_amount', 'subtotalAmount', 'subtotal_amount']),
    tax: firstValue(statement, ['taxAmount', 'tax_amount']),
    withTax: firstValue(statement, ['amountWithTax', 'amount_with_tax', 'totalAmount', 'total_amount', 'statementAmount', 'statement_amount', 'payableAmount', 'payable_amount', 'invoiceAmount', 'invoice_amount']),
    invoice: firstValue(statement, ['invoiceAmount', 'invoice_amount', 'finalAmount', 'final_amount', 'finalInvoiceAmount', 'final_invoice_amount', 'settleAmount', 'settle_amount', 'amountWithTax', 'amount_with_tax', 'totalAmount', 'total_amount']),
    total: firstValue(statement, ['finalAmount', 'final_amount', 'finalInvoiceAmount', 'final_invoice_amount', 'settleAmount', 'settle_amount', 'invoiceAmount', 'invoice_amount', 'amountWithTax', 'amount_with_tax', 'totalAmount', 'total_amount', 'statementAmount', 'statement_amount', 'payableAmount', 'payable_amount']),
    final: firstValue(statement, ['finalAmount', 'final_amount', 'finalInvoiceAmount', 'final_invoice_amount', 'settleAmount', 'settle_amount', 'invoiceAmount', 'invoice_amount', 'amountWithTax', 'amount_with_tax', 'totalAmount', 'total_amount']),
    adjust: firstValue(statement, ['adjustAmount', 'adjust_amount', 'adjustmentAmount', 'adjustment_amount', 'deductionAmount', 'deduction_amount', 'negotiatedDeduction', 'negotiated_deduction']),
    rounding: firstValue(statement, ['roundingAmount', 'rounding_amount', 'roundOffAmount', 'round_off_amount', 'roundAmount', 'round_amount'])
  }
  if ((type === 'final' || type === 'total' || type === 'invoice') && (amountMap[type] === undefined || amountMap[type] === null || amountMap[type] === '')) {
    const withTax = Number(amountMap.withTax)
    const adjust = Number(amountMap.adjust || 0)
    const rounding = Number(amountMap.rounding || 0)
    if (Number.isFinite(withTax)) return moneyText(withTax - adjust - rounding)
  }
  return moneyText(amountMap[type])
}

function statementCurrency(row = {}) {
  const statement = statementRecord(row)
  return displayText(firstValue(statement, ['currencyName', 'currency_name', 'currency', 'currencyCode', 'currency_code']), '人民币')
}

function statementTaxRate(row = {}) {
  const statement = statementRecord(row)
  const value = firstValue(statement, ['taxRate', 'tax_rate', 'rate'])
  if (!value && value !== 0) return '-'
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return displayText(value, '-')
  return `${(numeric > 1 ? numeric : numeric * 100).toFixed(2)}%`
}

function statementAmountBasis(row = {}) {
  const statement = statementRecord(row)
  return displayText(firstValue(statement, ['amountBasis', 'amount_basis', 'calculationBasis', 'calculation_basis', 'amountFormula', 'amount_formula']), '价税合计 - 协商扣款 - 抹零')
}

function statementPreviewNote(row = {}) {
  const statement = statementRecord(row)
  return displayText(firstValue(statement, ['previewNote', 'preview_note', 'description', 'remark', 'note']), '此区域仅用于系统查看，不参与供应商对账 Excel 导出；下方表格为对账模板。')
}

function statementExceptionCount(row = {}) {
  const statement = statementRecord(row)
  return displayText(statement.exceptionCount ?? statement.exception_count ?? statement.disputeCount ?? statement.dispute_count ?? statement.abnormalCount ?? statement.abnormal_count, '0')
}

function statementProcessingText(row = {}) {
  const statement = statementRecord(row)
  const text = statement.processingText || statement.processing_text || statement.handleSuggestion || statement.handle_suggestion || statement.remark || statement.note || statement.summary
  return displayText(text, '暂无处理说明。')
}

function todoKey(item = {}) {
  return displayText(item.id || item.taskId || item.statementNo || JSON.stringify(item), Math.random())
}

function messageKey(message, index) {
  return `${message.createdAt || ''}-${index}`
}

function inlineMessageParts(text = '') {
  const source = displayText(text, '')
  const parts = []
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let lastIndex = 0
  let match
  while ((match = pattern.exec(source))) {
    if (match.index > lastIndex) {
      parts.push({ text: source.slice(lastIndex, match.index), className: '' })
    }
    const token = match[0]
    if (token.startsWith('**')) {
      parts.push({ text: token.slice(2, -2), className: 'inline-strong' })
    } else {
      parts.push({ text: token.slice(1, -1), className: 'inline-code' })
    }
    lastIndex = pattern.lastIndex
  }
  if (lastIndex < source.length) {
    parts.push({ text: source.slice(lastIndex), className: '' })
  }
  return parts.length ? parts : [{ text: source, className: '' }]
}

function messageContentBlocks(content = '') {
  const lines = displayText(content, '').replace(/\r/g, '').split('\n')
  const blocks = []
  lines.forEach((line) => {
    const text = line.trim()
    if (!text) return
    const bullet = text.match(/^[-*•]\s+(.+)$/)
    blocks.push({
      type: bullet ? 'bullet' : 'paragraph',
      parts: inlineMessageParts(bullet ? bullet[1] : text)
    })
  })
  return blocks.length ? blocks : [{ type: 'paragraph', parts: inlineMessageParts(content) }]
}

function formatTime(value) {
  const text = displayText(value, '').replace('T', ' ')
  const match = text.match(/(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  return match ? `${match[1]}/${match[2]} ${match[3]}:${match[4]}` : text.slice(5, 16)
}

function relativeTime(value) {
  const diff = Date.now() - new Date(value || Date.now()).getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时`
  return `${Math.floor(diff / 86400000)} 天`
}

function scrollToBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => {
      scrollIntoView.value = 'bottom-anchor'
    })
  })
}

onLoad(async () => {
  const authorized = await authGuard(
    ['ai:procurementConversation:generalManager'],
    ['general_manager']
  )
  if (!authorized) return
  initialized.value = true
  loadTodo()
  loadHistory()
  loadProjectSidebarTree()
})

onShow(() => {
  if (!initialized.value) return
  if (activeGeneralManagerReconcileConversation.value) {
    void loadGeneralManagerReconcileConversation(true, { background: Boolean(generalManagerReconcileConversationDetail.value) })
  }
})
onHide(() => pauseGeneralManagerReconcileConversationPolling())
onUnload(() => pauseGeneralManagerReconcileConversationPolling())
</script>

<style scoped>
.page-nav {
  position: relative;
  height: 44px;
  padding: 0 8px;
  padding-top: env(safe-area-inset-top);
  background: #fff;
  border-bottom: 1rpx solid #dbe4ef;
  display: flex;
  align-items: center;
  box-sizing: content-box;
  flex-shrink: 0;
}
.nav-back-btn,
.page-nav-spacer {
  flex: 0 0 58rpx;
  width: 58rpx;
  height: 58rpx;
  margin: 0;
  padding: 0;
}
.nav-back-btn {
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
.nav-back-btn::after {
  border: 0;
}
.page-nav-title {
  flex: 1;
  min-width: 0;
  color: #0f172a;
  font-size: 31rpx;
  font-weight: 900;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.page-nav-spacer {
  opacity: 0;
  pointer-events: none;
}
.finance-page{height:100vh;max-height:100vh;background:#f3f7fb;color:#0f172a;display:flex;flex-direction:column;overflow:hidden}.role-head{padding:18rpx 20rpx;background:#fff;display:flex;align-items:center;gap:16rpx;border-bottom:1rpx solid #dbe4ef;position:sticky;top:0;z-index:20;flex-shrink:0}.icon-btn,.menu-btn{width:50rpx;height:50rpx;margin:0;padding:0;border:0;background:transparent;display:flex;align-items:center;justify-content:center}.role-title-wrap{min-width:0}.role-title{display:block;font-size:31rpx;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.role-subtitle{display:block;margin-top:4rpx;color:#64748b;font-size:23rpx}.tabs{padding:14rpx 20rpx;background:#eef3f9;border-bottom:1rpx solid #dbe4ef;display:grid;grid-template-columns:repeat(3,1fr);gap:10rpx;position:sticky;top:0;z-index:19;flex-shrink:0}.tab-item{height:70rpx;margin:0;padding:0 8rpx;border:0;border-radius:14rpx;background:transparent;display:flex;align-items:center;justify-content:center;gap:8rpx}.tab-item text{font-size:24rpx;font-weight:900}.tab-item.active{background:#dbe7f6}.body-scroll{flex:1;min-height:0;height:0;overflow:hidden}.body-inner{padding:20rpx;box-sizing:border-box}.title-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:18rpx}.page-title{font-size:38rpx;font-weight:900}.panel{width:100%;margin-bottom:20rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff;box-shadow:0 10rpx 28rpx rgba(15,23,42,.05);box-sizing:border-box;overflow:hidden}.panel-head,.archive-head{min-height:88rpx;padding:18rpx 22rpx;border-bottom:1rpx solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:14rpx;box-sizing:border-box}.panel-title{display:block;font-size:28rpx;font-weight:900}.panel-subtitle{display:block;color:#64748b;font-size:21rpx}.refresh-btn,.small-btn,.expand-btn{height:58rpx;margin:0;padding:0 18rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:flex;align-items:center;justify-content:center;gap:8rpx;color:#334155;font-size:22rpx;font-weight:800}.todo-list{padding:20rpx 22rpx;display:grid;gap:14rpx}.todo-card{width:100%;min-height:86rpx;margin:0;padding:16rpx 18rpx;border:1rpx solid #d6e1ee;border-radius:10rpx;background:#fff;display:flex;align-items:center;justify-content:space-between;text-align:left}.todo-card view{display:grid;gap:6rpx}.todo-card view text:first-child{font-size:27rpx;font-weight:900}.todo-card view text:last-child,.todo-card>text{color:#64748b;font-size:22rpx}.empty-card{margin:24rpx 22rpx;padding:24rpx;border:1rpx dashed #cbd5e1;border-radius:10rpx;background:#f8fafc;display:flex;align-items:center;gap:18rpx}.empty-card view{display:grid;gap:4rpx}.empty-card view text:first-child{font-size:26rpx;font-weight:900}.empty-card view text:last-child{color:#64748b;font-size:22rpx}.archive-tools{padding:18rpx 22rpx;border-bottom:1rpx solid #eef2f7;display:grid;grid-template-columns:1fr 150rpx 116rpx;gap:12rpx}.tool-input{height:62rpx;padding:0 14rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;display:flex;align-items:center;gap:8rpx;box-sizing:border-box}.tool-input input{flex:1;height:58rpx;font-size:23rpx}.search-btn{height:62rpx;margin:0;border:0;border-radius:10rpx;background:#2f6f5f;color:#fff;display:flex;align-items:center;justify-content:center;gap:6rpx;font-size:23rpx;font-weight:900}.archive-list{padding:12rpx 22rpx 22rpx;display:grid;gap:12rpx}.archive-row{width:100%;margin:0;padding:16rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#f8fafc;display:flex;align-items:center;justify-content:space-between;text-align:left;gap:12rpx}.archive-row view:first-child{display:grid;gap:5rpx;min-width:0}.archive-row view:first-child text:first-child{font-size:25rpx;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.archive-row view:first-child text:last-child,.archive-date{color:#64748b;font-size:21rpx}.archive-actions{display:grid;justify-items:end;gap:6rpx}.archive-actions view{display:flex;gap:10rpx;color:#2563eb;font-size:21rpx;font-weight:800}.plain-state{padding:18rpx;color:#64748b;font-size:24rpx}.order-search{margin-bottom:18rpx;min-height:66rpx;padding:0 10rpx 0 18rpx;border:1rpx solid #cbd5e1;border-radius:12rpx;background:#fff;display:flex;align-items:center;gap:12rpx}.order-search input{flex:1;height:66rpx;font-size:24rpx}.order-search button{width:86rpx;height:52rpx;margin:0;border:1rpx solid #bfdbfe;border-radius:10rpx;background:#eff6ff;color:#1d4ed8;font-size:23rpx;font-weight:900}.order-panel{padding:22rpx}.trace-list{margin-top:18rpx;display:grid;gap:10rpx}.trace-row{padding:14rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#f8fafc;display:flex;justify-content:space-between;gap:10rpx}.trace-row text{font-size:22rpx}.chat-view{min-height:100%;padding-bottom:170rpx;box-sizing:border-box}.chat-home{min-height:760rpx;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}.hero-title{font-size:44rpx;font-weight:900;margin-bottom:36rpx}.suggestions{display:flex;flex-wrap:wrap;justify-content:center;gap:14rpx}.suggestions button{width:auto;height:56rpx;margin:0;padding:0 22rpx;border:1rpx solid #dbe4ef;border-radius:999rpx;background:#f8fafc;color:#0f172a;font-size:23rpx}.message-row{display:flex;align-items:flex-start;margin-bottom:28rpx}.message-row.user-row{flex-direction:row-reverse}.avatar{width:58rpx;height:58rpx;border-radius:50%;background:#3f7d6d;color:#fff;font-size:23rpx;font-weight:900;display:flex;align-items:center;justify-content:center}.message-main{max-width:82%;min-width:0;margin-left:12rpx}.user-row .message-main{margin-left:0;margin-right:12rpx;display:flex;flex-direction:column;align-items:flex-end}.message-meta{margin-bottom:6rpx;display:flex;align-items:center;gap:8rpx;color:#64748b;font-size:20rpx}.me-badge{width:52rpx;height:52rpx;border-radius:50%;background:#2563eb;color:#fff!important;display:flex;align-items:center;justify-content:center;font-size:22rpx!important;font-weight:900}.bubble{padding:18rpx 20rpx;border-radius:14rpx;font-size:27rpx;line-height:1.55;text-align:left}.ai-bubble{background:#fff}.user-bubble{background:#2563eb;color:#fff}.message-cards{margin-top:16rpx;display:grid;gap:10rpx}.message-card{width:100%;margin:0;padding:16rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#f8fafc;display:flex;align-items:center;gap:12rpx;text-align:left}.message-card view{display:grid;gap:4rpx}.message-card view text:first-child{font-size:24rpx;font-weight:900}.message-card view text:last-child{color:#64748b;font-size:21rpx}.bottom-anchor{height:1rpx}.composer{margin:0 20rpx 10rpx;padding:18rpx 76rpx 18rpx 20rpx;border:1rpx solid #dbe4ef;border-radius:18rpx;background:#fff;box-shadow:0 -8rpx 26rpx rgba(15,23,42,.05);position:relative;box-sizing:border-box}.composer-input{width:100%;min-height:66rpx;max-height:180rpx;font-size:26rpx;line-height:1.55}.composer-placeholder{color:#64748b;font-size:26rpx}.send-btn{position:absolute;right:18rpx;bottom:18rpx;width:58rpx;height:58rpx;margin:0;padding:0;border:0;border-radius:50%;background:#111827;display:flex;align-items:center;justify-content:center}.send-btn[disabled]{background:#e5e7eb}.risk-tip{padding:0 20rpx calc(12rpx + env(safe-area-inset-bottom));color:#64748b;font-size:21rpx}.drawer{width:560rpx;max-width:82vw;height:100vh;padding:24rpx 20rpx;background:#f8fafc;box-sizing:border-box}.drawer-head{display:flex;align-items:center;justify-content:space-between;padding-bottom:18rpx;border-bottom:1rpx solid #e2e8f0}.drawer-head text{font-size:30rpx;font-weight:900}.drawer-head button{width:58rpx;height:58rpx;margin:0;padding:0;border:0;border-radius:50%;background:#eef2f7}.drawer-link{width:100%;height:72rpx;margin:12rpx 0 0;padding:0 18rpx;border:0;border-radius:10rpx;background:transparent;display:flex;align-items:center;justify-content:flex-start;gap:12rpx;font-size:25rpx;font-weight:900}.drawer-link.active{background:#dbe7f6}.drawer-section{margin-top:18rpx;padding-top:18rpx;border-top:1rpx solid #e2e8f0}.drawer-title{display:flex;gap:10rpx;padding:0 14rpx 14rpx;color:#64748b;font-size:27rpx;font-weight:900}.session-empty{padding:16rpx 14rpx;color:#94a3b8;font-size:24rpx}.session-row{width:100%;height:64rpx;margin:0;padding:0 14rpx;border:0;background:transparent;display:flex;align-items:center;justify-content:space-between;gap:10rpx;text-align:left}.session-row text:first-child{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:24rpx}.session-row text:last-child{color:#94a3b8;font-size:22rpx}
.finance-flow-title{margin-bottom:16rpx;padding-bottom:12rpx;border-bottom:1rpx solid #e2e8f0;display:grid;gap:4rpx;text-align:center}.finance-flow-title text:first-child{font-size:28rpx;font-weight:900}.finance-flow-title text:last-child{color:#64748b;font-size:21rpx}.finance-flow-strip{width:100%;margin:0 0 18rpx}.finance-flow-steps{min-width:960rpx;display:grid;grid-template-columns:repeat(10,1fr);align-items:start}.finance-flow-step{position:relative;display:grid;justify-items:center;gap:6rpx;color:#64748b;font-size:20rpx;text-align:center}.finance-flow-step:before{content:"";position:absolute;top:11rpx;left:-50%;right:50%;height:2rpx;background:#bfdbfe}.finance-flow-step:first-child:before{display:none}.flow-dot{width:22rpx;height:22rpx;border:4rpx solid #93c5fd;border-radius:50%;background:#fff;box-sizing:border-box;z-index:1}.finance-flow-step.done .flow-dot{border-color:#3b82f6;background:#dbeafe}.finance-flow-step text:nth-child(2){font-weight:800;color:#0f172a}.finance-flow-step text:nth-child(3){min-height:22rpx;color:#64748b}.finance-flow-card{display:grid;gap:16rpx}.finance-flow-intro{font-size:27rpx;line-height:1.6}.finance-current-node{display:flex;align-items:center;gap:8rpx;padding:8rpx 12rpx;border-radius:8rpx;background:#f1f5f9;width:max-content;max-width:100%;box-sizing:border-box}.finance-current-node text:first-child{font-weight:900}.finance-current-node text:last-child{color:#0f172a}.finance-flow-events{padding-top:10rpx;border-top:1rpx solid #e2e8f0;display:grid;gap:14rpx}.finance-flow-events text{font-size:25rpx;line-height:1.65}.composer{padding-top:14rpx}.composer-tools{margin-bottom:10rpx;display:flex;align-items:center;gap:10rpx}.composer-tool{width:auto;height:48rpx;margin:0;padding:0 18rpx;border:1rpx solid #dbe4ef;border-radius:999rpx;background:#f8fafc;display:flex;align-items:center;gap:8rpx;color:#334155;font-size:22rpx;font-weight:800}.archive-tools{grid-template-columns:minmax(0,1fr) 132rpx 148rpx;gap:8rpx}.tool-input{min-width:0}.search-btn{min-width:148rpx;padding:0 14rpx;white-space:nowrap;line-height:1;box-sizing:border-box}.search-btn text{display:inline-block;white-space:nowrap;word-break:keep-all;line-height:1}.search-btn .uni-icons{flex-shrink:0}
.archive-row-block{border:1rpx solid #dbe4ef;border-radius:10rpx;background:#f8fafc;overflow:hidden}.archive-row-block .archive-row{border:0;border-radius:0;background:#f8fafc}.archive-badges{display:flex;gap:8rpx;justify-content:flex-end;flex-wrap:wrap}.archive-badge{padding:3rpx 10rpx;border-radius:999rpx;font-size:20rpx;font-weight:800}.archive-badge.done{color:#047857;background:#dcfce7;border:1rpx solid #86efac}.archive-badge.status{color:#1d4ed8;background:#eff6ff;border:1rpx solid #bfdbfe}.archive-detail{padding:16rpx;border-top:1rpx solid #e2e8f0;background:#fff}.archive-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx}.archive-detail-grid view{padding:12rpx;border:1rpx solid #dbe4ef;border-radius:8rpx;background:#f8fafc;display:grid;gap:4rpx}.archive-detail-grid text:first-child{color:#64748b;font-size:20rpx}.archive-detail-grid text:last-child{font-size:24rpx;font-weight:900}.archive-processing{margin-top:14rpx;padding:14rpx;border:1rpx solid #dbe4ef;border-radius:8rpx;background:#f1f5f9;display:grid;gap:10rpx}.archive-processing view{display:flex;justify-content:space-between;gap:12rpx}.archive-processing view text:first-child{font-size:24rpx;font-weight:900}.archive-processing view text:last-child{color:#64748b;font-size:20rpx}.archive-processing>text{font-size:23rpx;line-height:1.55;font-weight:800}.archive-detail-actions{margin-top:14rpx;display:flex;justify-content:flex-end;gap:12rpx}.archive-detail-actions button{width:auto;height:52rpx;margin:0;padding:0 18rpx;border:1rpx solid #bfdbfe;border-radius:10rpx;background:#eff6ff;color:#1d4ed8;font-size:22rpx;font-weight:900}
.drawer-close-btn{width:58rpx!important;height:58rpx!important;margin:0!important;padding:0!important;border:0!important;border-radius:50%!important;background:#eef2f7!important;color:#64748b!important;display:flex!important;align-items:center!important;justify-content:center!important;font-size:46rpx!important;font-weight:300!important;line-height:54rpx!important;font-family:Arial,sans-serif!important}.finance-page button::after{border:0}.tabs{border-bottom:0;box-shadow:none}.tab-item,.drawer-link{border:0!important;box-shadow:none!important}.panel{border:0;box-shadow:none}.todo-card,.archive-row{box-shadow:none}.drawer-head,.drawer-section{border-color:#e8eef6}
.archive-row-block{background:#fff}.archive-row-block .archive-row{min-height:112rpx;padding:16rpx;background:#f8fafc;align-items:flex-start}.archive-main{min-width:0;flex:1;display:grid;gap:8rpx}.archive-actions{min-width:110rpx;display:flex!important;flex-direction:column;align-items:flex-end;justify-content:space-between;gap:12rpx}.archive-link-row{display:flex!important;gap:14rpx;color:#2563eb;font-size:22rpx;font-weight:900;white-space:nowrap}.archive-badges{display:none!important}.archive-date{white-space:nowrap}
.todo-row-block{border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;overflow:hidden}.todo-row-block .todo-card{min-height:118rpx;padding:18rpx;background:#f8fafc;border:0;border-radius:0;align-items:flex-start;gap:16rpx}.todo-main{min-width:0;flex:1;display:grid!important;gap:8rpx}.todo-main text:first-child{font-size:27rpx!important;font-weight:900;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.todo-main text:last-child{font-size:22rpx!important;color:#64748b;line-height:1.45;white-space:normal}.todo-actions{min-width:112rpx;display:flex!important;flex-direction:column;align-items:flex-end;gap:8rpx}.todo-status{padding:4rpx 12rpx;border-radius:999rpx;background:#eff6ff;color:#1d4ed8;font-size:21rpx;font-weight:900}.todo-date{color:#64748b;font-size:20rpx}.todo-link-row{display:flex!important;gap:14rpx;color:#2563eb;font-size:22rpx;font-weight:900;white-space:nowrap}.todo-detail{padding:16rpx;border-top:1rpx solid #e2e8f0;background:#fff}
.order-search{height:74rpx;min-height:74rpx;padding:0 8rpx 0 18rpx;border-color:#d7e4f3;border-radius:14rpx;box-shadow:0 6rpx 18rpx rgba(15,23,42,.04);box-sizing:border-box;overflow:hidden}.order-search .uni-icons{flex-shrink:0}.order-search input{min-width:0;height:72rpx;color:#0f172a}.order-search button{width:112rpx;min-width:112rpx;height:56rpx;padding:0;margin:0;white-space:nowrap;line-height:1;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border-color:#bfdbfe;background:#eff6ff;color:#1d4ed8}.order-search button[disabled]{opacity:.65}
.statement-preview-modal{width:92vw;max-width:1520rpx;max-height:88vh;background:#fff;border-radius:14rpx;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 32rpx 80rpx rgba(15,23,42,.28)}.statement-preview-head{min-height:96rpx;padding:18rpx 24rpx;border-bottom:1rpx solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:18rpx;box-sizing:border-box}.statement-preview-kicker{display:block;color:#047857;font-size:22rpx;font-weight:900}.statement-preview-title{display:block;margin-top:4rpx;font-size:30rpx;font-weight:900;color:#0f172a}.statement-preview-actions{display:flex;align-items:center;gap:10rpx}.statement-preview-actions button{width:auto;height:56rpx;margin:0;padding:0 18rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;color:#0f172a;font-size:22rpx;font-weight:800}.statement-preview-close{width:58rpx!important;padding:0!important;border-radius:50%!important;font-size:40rpx!important;line-height:48rpx!important;color:#334155!important}.statement-preview-body{height:calc(88vh - 96rpx);background:#fff}.statement-preview-layout{padding:20rpx;display:grid;grid-template-columns:minmax(0,1fr) 360rpx;gap:18rpx;box-sizing:border-box}.statement-preview-main,.statement-preview-flow{min-width:0}.statement-preview-loading{margin-bottom:12rpx;padding:12rpx 16rpx;border:1rpx solid #bfdbfe;border-radius:10rpx;background:#eff6ff;color:#1d4ed8;font-size:22rpx;font-weight:800}.statement-preview-section{display:block;margin-bottom:12rpx;font-size:25rpx;font-weight:900}.statement-summary-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border:1rpx solid #dbe4ef;border-radius:8rpx;overflow:hidden}.statement-summary-grid view{min-height:70rpx;padding:12rpx 16rpx;border-right:1rpx solid #e2e8f0;border-bottom:1rpx solid #e2e8f0;display:grid;gap:4rpx;background:#f8fafc;box-sizing:border-box}.statement-summary-grid view:nth-child(3n){border-right:0}.statement-summary-grid text:first-child{color:#64748b;font-size:20rpx}.statement-summary-grid text:last-child{font-size:24rpx;font-weight:900}.statement-sheet{margin-top:18rpx;padding:16rpx;border:1rpx solid #dbe4ef;background:#fff;min-height:520rpx}.statement-sheet-company{display:block;text-align:center;font-size:30rpx;font-weight:900}.statement-sheet-name{display:block;margin:10rpx 0 18rpx;text-align:center;font-size:28rpx;font-weight:900}.statement-table{border-top:1rpx solid #cbd5e1;border-left:1rpx solid #cbd5e1}.statement-table-row{display:grid;grid-template-columns:90rpx 180rpx 1.4fr 1fr 1fr 1fr}.statement-table-row text{min-height:54rpx;padding:10rpx;border-right:1rpx solid #cbd5e1;border-bottom:1rpx solid #cbd5e1;font-size:22rpx;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.statement-table-head text{background:#eef2f7;color:#475569;font-weight:900}.statement-preview-flow{padding-left:18rpx;border-left:1rpx solid #e2e8f0}.flow-title-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:12rpx}.flow-title-row text:first-child{font-size:25rpx;font-weight:900}.flow-title-row text:last-child{color:#64748b;font-size:20rpx}.statement-flow-node{position:relative;padding:0 0 24rpx 30rpx;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10rpx;border-left:2rpx solid #bbf7d0}.statement-flow-node>view:nth-child(2){display:grid;gap:6rpx}.statement-flow-node>view:nth-child(2)>text:first-child{font-size:23rpx;font-weight:900}.statement-flow-node>view:nth-child(2)>text:nth-child(2){color:#16a34a;font-size:20rpx}.statement-flow-node>view:nth-child(2)>view{padding:12rpx;border:1rpx solid #dbe4ef;border-radius:8rpx;background:#f8fafc;display:grid;gap:4rpx}.statement-flow-node>view:nth-child(2)>view text:first-child{font-weight:900}.statement-flow-node>view:nth-child(2)>view text:last-child{color:#64748b;font-size:20rpx}.statement-flow-node>text{color:#64748b;font-size:20rpx}.statement-flow-dot{position:absolute;left:-11rpx;top:0;width:20rpx;height:20rpx;border-radius:50%;background:#22c55e;border:4rpx solid #dcfce7;box-sizing:border-box}
@media (min-width: 768px){.finance-page{max-width:none}.body-inner{width:1040rpx;max-width:1040px;margin:0 auto;padding-top:56rpx}.chat-home{min-height:560rpx}.composer{width:1040rpx;max-width:1040px;margin-left:auto;margin-right:auto}.role-head,.tabs{display:none}.body-scroll{background:linear-gradient(180deg,#fff 0%,#f8fbff 100%)}.page-title{font-size:40rpx;text-align:center;display:block}.title-row{justify-content:center;position:relative}.title-row .refresh-btn{position:absolute;right:0}.hero-title{font-size:48rpx}.suggestions{max-width:760px}.message-main{max-width:920px}.finance-flow-title{margin-bottom:20px}.finance-flow-strip{overflow:hidden}.finance-flow-steps{min-width:900px}.finance-flow-events text{font-size:16px}}
@media (max-width: 767px){.statement-preview-modal{width:94vw;max-height:82vh;border-radius:14rpx}.statement-preview-head{align-items:flex-start}.statement-preview-actions button.statement-preview-action{display:none}.statement-preview-body{height:calc(82vh - 96rpx)}.statement-preview-layout{display:block;padding:16rpx}.statement-summary-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.statement-summary-grid view:nth-child(3n){border-right:1rpx solid #e2e8f0}.statement-summary-grid view:nth-child(2n){border-right:0}.statement-sheet{min-height:auto;padding:12rpx}.statement-table{overflow-x:auto}.statement-table-row{min-width:760rpx}.statement-preview-flow{margin-top:18rpx;padding-left:0;border-left:0}.statement-flow-node{margin-left:10rpx}}
.statement-summary-grid .wide{grid-column:span 3}.statement-preview-title{margin:0 0 4rpx;font-size:30rpx;font-weight:900;color:#0f172a}.statement-preview-kicker{color:#64748b;font-size:22rpx;font-weight:700}.statement-preview-main{overflow:hidden}.statement-sheet{overflow:auto}.statement-table{min-width:1040rpx}.statement-table-row{grid-template-columns:80rpx 180rpx 1.4fr 1fr 1fr 1fr}.statement-preview-body{overflow:hidden}.statement-preview-layout{min-height:100%;box-sizing:border-box}
@media (max-width: 767px){.statement-preview-modal{width:calc(100vw - 20rpx)!important;max-height:88vh!important;border-radius:18rpx!important}.statement-preview-head{min-height:92rpx!important;padding:14rpx 18rpx!important;align-items:center!important}.statement-preview-title{font-size:30rpx!important}.statement-preview-kicker{display:block!important;margin-top:2rpx!important;font-size:21rpx!important;color:#64748b!important}.statement-preview-close{width:58rpx!important;height:58rpx!important}.statement-preview-body{height:calc(88vh - 92rpx)!important}.statement-preview-layout{display:block!important;padding:14rpx!important}.statement-summary-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}.statement-summary-grid .wide{grid-column:span 2}.statement-summary-grid view{min-height:64rpx!important;padding:10rpx 12rpx!important}.statement-summary-grid text:first-child{font-size:20rpx!important}.statement-summary-grid text:last-child{font-size:23rpx!important;word-break:break-all;white-space:normal}.statement-sheet{max-width:100%;min-height:360rpx!important;padding:12rpx!important;overflow:auto!important}.statement-sheet-company{font-size:28rpx!important}.statement-sheet-name{font-size:26rpx!important}.statement-table{min-width:920rpx!important}.statement-table-row{grid-template-columns:70rpx 170rpx 1.35fr .9fr .9fr 1fr!important;min-width:920rpx!important}.statement-table-row text{min-height:52rpx!important;font-size:21rpx!important}.statement-preview-flow{margin-top:16rpx!important;padding:16rpx!important;border:1rpx solid #dbe4ef!important;border-radius:12rpx!important;background:#fff!important}.statement-flow-node{grid-template-columns:minmax(0,1fr)!important;margin-left:8rpx!important;padding-left:24rpx!important}.statement-flow-node>text{margin-left:0!important}.flow-title-row{align-items:flex-start!important}}
.statement-table{min-width:1140rpx!important}.statement-table-row{grid-template-columns:80rpx 180rpx 1.4fr 1fr 1fr 1fr 100rpx!important}.statement-table-row>text,.statement-table-row>.statement-chain-link{min-height:54rpx;padding:10rpx;border-right:1rpx solid #cbd5e1;border-bottom:1rpx solid #cbd5e1;font-size:22rpx;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.statement-table-head>text{background:#eef2f7;color:#475569;font-weight:900}.statement-chain-link{width:100%;height:54rpx;margin:0;border:0;border-radius:0;background:#fff;color:#2563eb;font-weight:900;line-height:34rpx;text-align:center}
@media (max-width: 767px){.statement-table{min-width:1080rpx!important}.statement-table-row{grid-template-columns:70rpx 170rpx 1.35fr .9fr .9fr 1fr 96rpx!important;min-width:1080rpx!important}.statement-table-row>text,.statement-table-row>.statement-chain-link{min-height:52rpx!important;font-size:21rpx!important}.statement-chain-link{height:52rpx!important;line-height:32rpx!important}}
.statement-preview-main{overflow:hidden!important}.statement-preview-body{overflow-x:hidden!important}.statement-preview-layout{overflow-x:hidden!important}.statement-sheet{overflow-x:auto!important;overflow-y:visible!important}.statement-table{width:100%;min-width:1120rpx!important;overflow:visible!important}.statement-table-row{width:100%;min-width:1120rpx!important}.statement-chain-side-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx;margin-bottom:14rpx;padding-bottom:12rpx;border-bottom:1rpx solid #e2e8f0}.statement-chain-side-head view{display:grid;gap:4rpx;min-width:0}.statement-chain-side-head text:first-child{font-size:26rpx;font-weight:900;color:#0f172a}.statement-chain-side-head text:last-child{font-size:22rpx;color:#64748b;word-break:break-all}.statement-chain-side-head button{width:44rpx;height:44rpx;margin:0;padding:0;border:0;background:transparent;color:#334155;font-size:34rpx;line-height:40rpx}.statement-chain-side-summary{display:grid;grid-template-columns:1fr;gap:8rpx;margin-bottom:14rpx}.statement-chain-side-summary view,.statement-chain-side-docs view{padding:12rpx;border:1rpx solid #e2e8f0;border-radius:8rpx;background:#f8fafc;display:grid;gap:4rpx}.statement-chain-side-summary text:first-child,.statement-chain-side-docs text:first-child,.statement-chain-side-note text:first-child{color:#64748b;font-size:20rpx}.statement-chain-side-summary text:last-child,.statement-chain-side-docs text:last-child{font-size:23rpx;font-weight:900;color:#0f172a;word-break:break-all}.statement-chain-side-summary .danger{color:#dc2626!important}.statement-chain-side-docs{display:grid;gap:8rpx;margin-bottom:14rpx}.statement-chain-side-note{padding:14rpx;border:1rpx solid #fecaca;border-radius:8rpx;background:#fff1f2;display:grid;gap:6rpx}.statement-chain-side-note text:last-child{font-size:23rpx;font-weight:800;color:#b91c1c;line-height:1.5}
@media (max-width: 767px){.statement-sheet{overflow-x:auto!important;overflow-y:visible!important}.statement-table{min-width:1080rpx!important;overflow:visible!important}.statement-table-row{min-width:1080rpx!important}.statement-preview-flow{max-height:none!important}.statement-chain-side-head text:first-child{font-size:25rpx}.statement-chain-side-head text:last-child{font-size:21rpx}}
.statement-flow-content{display:grid;gap:6rpx}.statement-flow-content>text:first-child{font-size:23rpx;font-weight:900}.statement-flow-content>text:nth-child(2){color:#16a34a;font-size:20rpx}.statement-flow-actors{display:grid!important;gap:8rpx!important;padding:0!important;border:0!important;background:transparent!important}.statement-flow-actor-card{padding:12rpx;border:1rpx solid #dbe4ef;border-radius:8rpx;background:#f8fafc;display:grid;grid-template-columns:38rpx minmax(0,1fr);align-items:start;gap:10rpx}.statement-flow-actor-card .statement-flow-role-badge{width:32rpx;height:32rpx;border-radius:50%;background:#e8f1ff;color:#2563eb;display:flex;align-items:center;justify-content:center;font-size:18rpx;font-weight:900;line-height:32rpx}.statement-flow-actor-body{display:grid;gap:4rpx;min-width:0}.statement-flow-actor-body text:first-child{font-weight:900;color:#0f172a}.statement-flow-actor-body text:last-child{color:#64748b;font-size:20rpx}
.message-row.user-row{flex-direction:row;justify-content:flex-end;align-items:flex-start}.user-row .message-main{margin-left:0;margin-right:12rpx;display:flex;flex-direction:column;align-items:flex-end}.user-row .message-meta{justify-content:flex-end}.user-avatar{flex-shrink:0;background:#2563eb}.me-badge{display:none!important}.bubble{word-break:break-word}.ai-bubble{border-top-left-radius:6rpx}.user-bubble{max-width:100%;border-top-right-radius:6rpx;box-shadow:0 8rpx 18rpx rgba(37,99,235,.18)}.message-content{display:grid;gap:12rpx}.message-paragraph,.message-inline{font-size:27rpx;line-height:1.62;color:inherit;word-break:break-word}.message-bullet{display:flex;align-items:flex-start;gap:10rpx}.bullet-dot{width:16rpx;line-height:1.62;font-size:27rpx;color:#0f172a;font-weight:900;flex-shrink:0}.message-inline{flex:1;min-width:0}.inline-strong{font-weight:900;color:#0f172a}.inline-code{margin:0 4rpx;padding:1rpx 8rpx;border-radius:6rpx;background:#eef2f7;color:#334155;font-family:monospace;font-size:24rpx}
.approval-tool-panel{overflow:hidden}.approval-tool-head{min-height:92rpx;padding:18rpx 22rpx;display:flex;align-items:center;gap:16rpx}.approval-tool-icon{width:56rpx;height:56rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;display:flex;align-items:center;justify-content:center;flex-shrink:0}.approval-tool-copy{min-width:0;flex:1}.icon-refresh-btn{width:56rpx;height:56rpx;margin:0;padding:0;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:flex;align-items:center;justify-content:center}.approval-tool-state{margin:0 22rpx 22rpx;padding:22rpx;border:1rpx dashed #cbd5e1;border-radius:10rpx;background:#f8fafc;display:flex;align-items:center;gap:18rpx}.approval-tool-state>view{display:grid;gap:4rpx}.approval-tool-state>view>text:first-child{font-size:25rpx;font-weight:900}.approval-tool-state>view>text:last-child{color:#64748b;font-size:21rpx}.todo-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-bottom:1rpx solid #e2e8f0}.todo-stats>view{padding:16rpx 22rpx;border-right:1rpx solid #e2e8f0;display:grid;gap:4rpx}.todo-stats>view:last-child{border-right:0}.todo-stats text:first-child{color:#64748b;font-size:20rpx}.todo-stats text:last-child{font-size:31rpx;font-weight:900;line-height:1}.approval-task-card{padding:18rpx;border:1rpx solid #d6e1ee;border-radius:12rpx;background:#fff;display:grid;gap:9rpx}.approval-task-head{display:flex;align-items:center;justify-content:space-between;gap:12rpx}.approval-task-tags{display:flex;align-items:center;gap:8rpx;flex-wrap:wrap}.approval-task-status,.approval-task-role{padding:4rpx 10rpx;border-radius:999rpx;font-size:19rpx;font-weight:900}.approval-task-status{border:1rpx solid #f4c96b;background:#fff7db;color:#8a5a00}.approval-task-role{border:1rpx solid #bcd0ff;background:#eff6ff;color:#2563eb}.todo-date{color:#64748b;font-size:20rpx}.approval-task-kind{color:#475569;font-size:21rpx;font-weight:800}.approval-task-title{color:#0f172a;font-size:27rpx;font-weight:900;line-height:1.35}.approval-task-subtitle{color:#64748b;font-size:22rpx;line-height:1.45}.approval-task-actions{display:flex;justify-content:flex-end;gap:10rpx;margin-top:4rpx}.approval-task-actions button{width:auto;height:58rpx;margin:0;padding:0 16rpx;border-radius:10rpx;display:flex;align-items:center;justify-content:center;gap:7rpx;font-size:21rpx;font-weight:900}.approval-detail-btn{border:1rpx solid #3f7d6d;background:#3f7d6d;color:#fff}.task-refresh-btn{border:1rpx solid #dbe4ef;background:#fff;color:#334155}.price-approval-list{padding:0 22rpx 22rpx;display:grid;gap:14rpx}.price-approval-card{width:100%;min-height:176rpx;margin:0;padding:18rpx;border:1rpx solid #d6e1ee;border-radius:12rpx;background:#fff;display:grid;gap:12rpx;text-align:left;box-sizing:border-box}.price-approval-card-head,.price-approval-card-foot,.price-approval-detail-row-head,.price-approval-popup-head,.price-approval-detail-hero{display:flex;align-items:flex-start;justify-content:space-between;gap:14rpx}.price-approval-card-head>view{min-width:0;display:grid;gap:4rpx}.price-approval-card-head>view>text:last-child{color:#64748b;font-size:21rpx;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.price-approval-card-title{color:#0f172a!important;font-size:27rpx!important;font-weight:900;white-space:normal!important}.price-approval-status{flex-shrink:0;padding:5rpx 12rpx;border:1rpx solid #f4c96b;border-radius:999rpx;background:#fff7db;color:#8a5a00;font-size:20rpx;font-weight:900}.price-approval-supplier{color:#334155;font-size:23rpx;line-height:1.45}.price-approval-card-meta{display:flex;flex-wrap:wrap;gap:10rpx 22rpx;color:#475569;font-size:22rpx}.price-approval-card-foot{align-items:center;padding-top:10rpx;border-top:1rpx solid #eef2f7;color:#64748b;font-size:21rpx}.price-approval-card-foot>view{display:flex;align-items:center;gap:4rpx;color:#2563eb;font-weight:900;white-space:nowrap}.error-state{color:#b91c1c;background:#fff1f2}.price-approval-detail-popup{width:100vw;max-width:960rpx;height:88vh;max-height:88vh;margin:0 auto;border-radius:18rpx 18rpx 0 0;background:#f4f7fb;display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box}.price-approval-popup-head{min-height:94rpx;padding:17rpx 22rpx;border-bottom:1rpx solid #dbe4ef;background:#fff;align-items:center;box-sizing:border-box}.price-approval-popup-head>view{min-width:0;display:grid;gap:4rpx}.price-approval-popup-head>view>text:first-child{font-size:30rpx;font-weight:900}.price-approval-popup-head>view>text:last-child{color:#64748b;font-size:21rpx;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.price-approval-popup-head button{width:52rpx;height:52rpx;margin:0;padding:0;border:0;border-radius:50%;background:#eef2f7;display:flex;align-items:center;justify-content:center}.price-approval-detail-scroll{flex:1;min-height:0;height:0}.price-approval-detail-content{padding:20rpx 20rpx 30rpx;display:grid;gap:18rpx;box-sizing:border-box}.price-approval-detail-hero{padding:20rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff}.price-approval-detail-hero>view{min-width:0;display:grid;gap:5rpx}.price-approval-detail-hero>view>text:first-child{font-size:28rpx;font-weight:900;line-height:1.35}.price-approval-detail-hero>view>text:last-child{color:#64748b;font-size:22rpx;word-break:break-all}.price-approval-summary-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx}.price-approval-summary-grid>view{min-height:92rpx;padding:14rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;display:grid;align-content:center;gap:5rpx;box-sizing:border-box}.price-approval-summary-grid>view>text:first-child{color:#64748b;font-size:20rpx}.price-approval-summary-grid>view>text:last-child{font-size:23rpx;font-weight:900;line-height:1.4;word-break:break-word}.price-approval-detail-list{display:grid;gap:12rpx}.price-approval-section-title{font-size:27rpx;font-weight:900}.price-approval-detail-row{padding:18rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:grid;gap:12rpx}.price-approval-detail-row-head>text:first-child{min-width:0;font-size:26rpx;font-weight:900;line-height:1.4}.price-approval-detail-row-head>text:last-child{flex-shrink:0;color:#8a5a00;font-size:20rpx;font-weight:900}.price-approval-detail-field{display:grid;grid-template-columns:110rpx minmax(0,1fr);gap:10rpx;font-size:22rpx;line-height:1.45}.price-approval-detail-field>text:first-child{color:#64748b}.price-approval-detail-field>text:last-child{color:#334155;word-break:break-word}.price-approval-price-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx}.price-approval-price-grid>view{padding:13rpx;border-radius:8rpx;background:#f1f5f9;display:grid;gap:5rpx}.price-approval-price-grid>view>text:first-child{color:#64748b;font-size:20rpx}.price-approval-price-grid>view>text:last-child{font-size:25rpx;font-weight:900;color:#0f172a;word-break:break-all}.price-approval-comment{display:grid;gap:10rpx}.price-approval-comment>text{font-size:26rpx;font-weight:900}.price-approval-comment textarea{width:100%;min-height:128rpx;padding:16rpx;border:1rpx solid #cbd5e1;border-radius:10rpx;background:#fff;font-size:24rpx;line-height:1.5;box-sizing:border-box}.price-approval-comment-placeholder{color:#94a3b8}.price-approval-actions{display:grid;grid-template-columns:1fr 1fr;gap:14rpx;padding:16rpx 20rpx calc(16rpx + env(safe-area-inset-bottom));border-top:1rpx solid #dbe4ef;background:#fff}.price-approval-actions button{width:100%;height:76rpx;margin:0;border-radius:12rpx;font-size:27rpx;font-weight:900}.price-approval-actions button[disabled]{opacity:.5}.price-approval-reject-btn{border:1rpx solid #fca5a5;background:#fff;color:#b91c1c}.price-approval-approve-btn{border:1rpx solid #2563eb;background:#2563eb;color:#fff}
.price-approval-panel{overflow:hidden}.price-approval-list{padding:20rpx 22rpx;display:grid;gap:14rpx}.price-approval-card{width:100%;min-height:176rpx;margin:0;padding:18rpx;border:1rpx solid #d6e1ee;border-radius:12rpx;background:#fff;display:grid;gap:12rpx;text-align:left;box-sizing:border-box}.price-approval-card-head,.price-approval-card-foot,.price-approval-detail-row-head,.price-approval-popup-head,.price-approval-detail-hero{display:flex;align-items:flex-start;justify-content:space-between;gap:14rpx}.price-approval-card-head>view{min-width:0;display:grid;gap:4rpx}.price-approval-card-head>view>text:last-child{color:#64748b;font-size:21rpx;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.price-approval-card-title{color:#0f172a!important;font-size:27rpx!important;font-weight:900;white-space:normal!important}.price-approval-status{flex-shrink:0;padding:5rpx 12rpx;border:1rpx solid #f4c96b;border-radius:999rpx;background:#fff7db;color:#8a5a00;font-size:20rpx;font-weight:900}.price-approval-supplier{color:#334155;font-size:23rpx;line-height:1.45}.price-approval-card-meta{display:flex;flex-wrap:wrap;gap:10rpx 22rpx;color:#475569;font-size:22rpx}.price-approval-card-foot{align-items:center;padding-top:10rpx;border-top:1rpx solid #eef2f7;color:#64748b;font-size:21rpx}.price-approval-card-foot>view{display:flex;align-items:center;gap:4rpx;color:#2563eb;font-weight:900;white-space:nowrap}.error-state{color:#b91c1c;background:#fff1f2}.price-approval-detail-popup{width:100vw;max-width:960rpx;height:88vh;max-height:88vh;margin:0 auto;border-radius:18rpx 18rpx 0 0;background:#f4f7fb;display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box}.price-approval-popup-head{min-height:94rpx;padding:17rpx 22rpx;border-bottom:1rpx solid #dbe4ef;background:#fff;align-items:center;box-sizing:border-box}.price-approval-popup-head>view{min-width:0;display:grid;gap:4rpx}.price-approval-popup-head>view>text:first-child{font-size:30rpx;font-weight:900}.price-approval-popup-head>view>text:last-child{color:#64748b;font-size:21rpx;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.price-approval-popup-head button{width:52rpx;height:52rpx;margin:0;padding:0;border:0;border-radius:50%;background:#eef2f7;display:flex;align-items:center;justify-content:center}.price-approval-detail-scroll{flex:1;min-height:0;height:0}.price-approval-detail-content{padding:20rpx 20rpx 30rpx;display:grid;gap:18rpx;box-sizing:border-box}.price-approval-detail-hero{padding:20rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff}.price-approval-detail-hero>view{min-width:0;display:grid;gap:5rpx}.price-approval-detail-hero>view>text:first-child{font-size:28rpx;font-weight:900;line-height:1.35}.price-approval-detail-hero>view>text:last-child{color:#64748b;font-size:22rpx;word-break:break-all}.price-approval-summary-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx}.price-approval-summary-grid>view{min-height:92rpx;padding:14rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;display:grid;align-content:center;gap:5rpx;box-sizing:border-box}.price-approval-summary-grid>view>text:first-child{color:#64748b;font-size:20rpx}.price-approval-summary-grid>view>text:last-child{font-size:23rpx;font-weight:900;line-height:1.4;word-break:break-word}.price-approval-detail-list{display:grid;gap:12rpx}.price-approval-section-title{font-size:27rpx;font-weight:900}.price-approval-detail-row{padding:18rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:grid;gap:12rpx}.price-approval-detail-row-head>text:first-child{min-width:0;font-size:26rpx;font-weight:900;line-height:1.4}.price-approval-detail-row-head>text:last-child{flex-shrink:0;color:#8a5a00;font-size:20rpx;font-weight:900}.price-approval-detail-field{display:grid;grid-template-columns:110rpx minmax(0,1fr);gap:10rpx;font-size:22rpx;line-height:1.45}.price-approval-detail-field>text:first-child{color:#64748b}.price-approval-detail-field>text:last-child{color:#334155;word-break:break-word}.price-approval-price-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx}.price-approval-price-grid>view{padding:13rpx;border-radius:8rpx;background:#f1f5f9;display:grid;gap:5rpx}.price-approval-price-grid>view>text:first-child{color:#64748b;font-size:20rpx}.price-approval-price-grid>view>text:last-child{font-size:25rpx;font-weight:900;color:#0f172a;word-break:break-all}.price-approval-comment{display:grid;gap:10rpx}.price-approval-comment>text{font-size:26rpx;font-weight:900}.price-approval-comment textarea{width:100%;min-height:128rpx;padding:16rpx;border:1rpx solid #cbd5e1;border-radius:10rpx;background:#fff;font-size:24rpx;line-height:1.5;box-sizing:border-box}.price-approval-comment-placeholder{color:#94a3b8}.price-approval-actions{display:grid;grid-template-columns:1fr 1fr;gap:14rpx;padding:16rpx 20rpx calc(16rpx + env(safe-area-inset-bottom));border-top:1rpx solid #dbe4ef;background:#fff}.price-approval-actions button{width:100%;height:76rpx;margin:0;border-radius:12rpx;font-size:27rpx;font-weight:900}.price-approval-actions button[disabled]{opacity:.5}.price-approval-reject-btn{border:1rpx solid #fca5a5;background:#fff;color:#b91c1c}.price-approval-approve-btn{border:1rpx solid #2563eb;background:#2563eb;color:#fff}
.drawer{overflow-y:auto}.compact-panel-head{border-bottom:1rpx solid #eef2f7}.general-manager-prompt-groups{width:100%;max-width:760rpx;display:grid;gap:18rpx}.general-manager-prompt-group{display:grid;grid-template-columns:150rpx minmax(0,1fr);align-items:center;gap:18rpx;padding-bottom:18rpx;border-bottom:1rpx solid #e2e8f0}.general-manager-prompt-title{color:#4772a8;font-size:24rpx;font-weight:800;text-align:left}.general-manager-prompt-title:before{content:"•";margin-right:10rpx}.general-manager-prompt-list{min-width:0;display:flex;flex-wrap:wrap;justify-content:center;gap:14rpx}.general-manager-prompt-list button{width:auto;min-height:56rpx;margin:0;padding:0 22rpx;border:1rpx solid #dbe4ef;border-radius:999rpx;background:#f8fafc;color:#0f172a;font-size:23rpx;line-height:1.2}.project-row{width:100%;min-height:72rpx;margin:0;padding:10rpx 14rpx;border:0;border-radius:10rpx;background:transparent;display:flex;align-items:center;justify-content:space-between;gap:10rpx;text-align:left}.project-row:active{background:#eaf2fb}.project-tree-row.level-1,.project-tree-row.level-2,.project-tree-row.level-3{background:#f8fbff;border-left:2rpx solid #dbeafe}.project-tree-row.level-2,.project-tree-row.level-3{min-height:64rpx}.project-row-main{min-width:0;display:grid;gap:4rpx}.project-name-line{min-width:0;display:flex;align-items:center;gap:8rpx}.project-name-line text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:25rpx;font-weight:900}.project-row-main>text{color:#64748b;font-size:20rpx}.project-tree-row.level-2 .project-name-line text,.project-tree-row.level-3 .project-name-line text{font-size:23rpx}.project-row-side{min-width:86rpx;display:flex;align-items:center;justify-content:flex-end;gap:8rpx;flex-wrap:wrap}.project-progress{padding:2rpx 8rpx;border-radius:999rpx;background:#dcfce7;color:#047857;font-size:19rpx;font-weight:900}.project-date{color:#334155;font-size:20rpx;font-weight:700}.trace-result-card{padding:16rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#f8fafc;display:grid;gap:12rpx}.trace-result-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.trace-result-head text:first-child{min-width:0;font-size:26rpx;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.trace-result-head text:last-child{padding:4rpx 12rpx;border-radius:999rpx;background:#eff6ff;color:#1d4ed8;font-size:20rpx;font-weight:900}.trace-result-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx}.trace-result-grid view{padding:10rpx;border:1rpx solid #e2e8f0;border-radius:8rpx;background:#fff;display:grid;gap:4rpx}.trace-result-grid text:first-child{color:#64748b;font-size:20rpx}.trace-result-grid text:last-child{font-size:22rpx;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.full-chain-modal{width:92vw;max-width:780rpx;max-height:84vh;background:#fff;border-radius:16rpx;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 28rpx 70rpx rgba(15,23,42,.28)}.full-chain-head{min-height:92rpx;padding:20rpx 24rpx;border-bottom:1rpx solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:18rpx;box-sizing:border-box}.full-chain-head>view{min-width:0;display:grid;gap:4rpx}.full-chain-title{font-size:29rpx;font-weight:900;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.full-chain-subtitle{color:#64748b;font-size:21rpx}.full-chain-close{width:56rpx;height:56rpx;margin:0;padding:0;border:1rpx solid #dbe4ef;border-radius:50%;background:#fff;color:#64748b;font-size:38rpx;line-height:48rpx}.full-chain-body{height:calc(84vh - 92rpx);background:#f8fafc}.full-chain-stats{padding:18rpx;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12rpx}.full-chain-stats view{min-height:84rpx;padding:14rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;display:grid;gap:5rpx}.full-chain-stats text:first-child{color:#64748b;font-size:20rpx}.full-chain-stats text:last-child{font-size:28rpx;font-weight:900;color:#0f172a}.full-chain-section{margin:0 18rpx 18rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;overflow:hidden}.full-chain-section-head{height:66rpx;padding:0 18rpx;border-bottom:1rpx solid #e2e8f0;background:#f1f5f9;display:flex;align-items:center;justify-content:space-between}.full-chain-section-head text:first-child{font-size:25rpx;font-weight:900}.full-chain-section-head text:last-child{color:#64748b;font-size:21rpx}.full-chain-empty{padding:26rpx;color:#64748b;font-size:23rpx}.full-chain-table-scroll{width:100%}.full-chain-table{width:max-content}.full-chain-table-row{display:grid}.full-chain-table-row text{min-height:58rpx;padding:12rpx 14rpx;border-right:1rpx solid #e2e8f0;border-bottom:1rpx solid #e2e8f0;font-size:22rpx;line-height:1.35;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.full-chain-table-head text{background:#f8fafc;color:#64748b;font-weight:900}
.erp-approval-flow-section{display:grid;gap:14rpx}.erp-approval-flow{padding:18rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff}.erp-approval-flow-node{position:relative;display:grid;grid-template-columns:34rpx minmax(0,1fr);gap:10rpx;padding-bottom:24rpx}.erp-approval-flow-node:last-child{padding-bottom:0}.erp-approval-flow-rail{position:relative}.erp-approval-flow-rail:after{content:'';position:absolute;left:10rpx;top:20rpx;bottom:-24rpx;width:2rpx;background:#cbd5e1}.erp-approval-flow-node:last-child .erp-approval-flow-rail:after{display:none}.erp-approval-flow-rail>view{position:absolute;left:1rpx;top:4rpx;width:20rpx;height:20rpx;border:4rpx solid #94a3b8;border-radius:50%;background:#fff;box-sizing:border-box}.erp-approval-flow-node.done .erp-approval-flow-rail>view{border-color:#22c55e;background:#dcfce7}.erp-approval-flow-node.current .erp-approval-flow-rail>view{border-color:#2563eb;background:#dbeafe}.erp-approval-flow-node.rejected .erp-approval-flow-rail>view{border-color:#dc2626;background:#fee2e2}.erp-approval-flow-content{min-width:0;display:grid;gap:10rpx}.erp-approval-flow-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.erp-approval-flow-head>view{min-width:0;display:grid;gap:3rpx}.erp-approval-flow-head>view>text:first-child{font-size:25rpx;font-weight:900;color:#0f172a}.erp-approval-flow-head>view>text:last-child{font-size:20rpx;color:#64748b}.erp-approval-flow-head>text{flex-shrink:0;font-size:19rpx;color:#94a3b8}.erp-approval-flow-person{padding:12rpx;border-radius:10rpx;background:#f8fafc;display:flex;align-items:center;gap:12rpx}.erp-approval-flow-person>text{flex:0 0 auto;width:42rpx;height:42rpx;border-radius:50%;background:#e8f1ff;color:#2563eb;display:flex;align-items:center;justify-content:center;font-size:18rpx;font-weight:900}.erp-approval-flow-person>view{min-width:0;display:grid;gap:3rpx}.erp-approval-flow-person>view>text:first-child{font-size:23rpx;font-weight:900;color:#0f172a;word-break:break-word}.erp-approval-flow-person>view>text:last-child{font-size:19rpx;color:#16a34a}.erp-approval-flow-comment{padding:9rpx 12rpx;border-radius:8rpx;background:#f1f5f9;color:#475569;font-size:21rpx;line-height:1.45}.erp-approval-section-head{display:flex;align-items:center;justify-content:space-between;gap:12rpx}.erp-approval-section-head>text:last-child{padding:4rpx 10rpx;border-radius:999rpx;background:#dbeafe;color:#1d4ed8;font-size:20rpx}.erp-approval-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx}.erp-approval-detail-grid>view{min-width:0;padding:11rpx;border-radius:8rpx;background:#f8fafc;display:grid;gap:4rpx}.erp-approval-detail-grid text:first-child{font-size:19rpx;color:#64748b}.erp-approval-detail-grid text:last-child{font-size:22rpx;font-weight:800;color:#334155;line-height:1.4;word-break:break-word}
.price-approval-todo-summary-grid>view:last-child{grid-column:1/-1}.price-approval-todo-row{gap:16rpx}.price-approval-material-title{min-width:0;display:flex;align-items:flex-start;gap:12rpx}.price-approval-material-title>text{flex:0 0 auto;min-width:34rpx;height:34rpx;border-radius:6rpx;background:#e8f1ff;color:#1d4ed8;display:flex;align-items:center;justify-content:center;font-size:19rpx;font-weight:900}.price-approval-material-title>view{min-width:0;display:grid;gap:3rpx}.price-approval-material-title>view>text:first-child{font-size:26rpx;font-weight:900;color:#0f172a;line-height:1.35}.price-approval-material-title>view>text:last-child{font-size:19rpx;color:#64748b;word-break:break-all}.price-approval-todo-readonly-grid>view:nth-child(2){grid-column:auto}.price-approval-decision-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:10rpx}.price-approval-decision-grid label,.price-approval-supplier-field{min-width:0;display:grid;gap:7rpx}.price-approval-decision-grid label>text,.price-approval-supplier-field>text{color:#64748b;font-size:20rpx}.price-approval-decision-grid input,.price-approval-supplier-picker{width:100%;height:68rpx;padding:0 14rpx;border:1rpx solid #cbd5e1;border-radius:8rpx;background:#fff;color:#0f172a;font-size:23rpx;box-sizing:border-box}.price-approval-decision-grid input[disabled],.price-approval-supplier-field picker[disabled] .price-approval-supplier-picker{background:#f1f5f9;color:#64748b}.price-approval-supplier-picker{display:flex;align-items:center;justify-content:space-between;gap:10rpx}.price-approval-supplier-picker>text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:22rpx;font-weight:800}
.gm-reconcile-group{overflow:hidden;border:1rpx solid #dbe4ef;border-radius:13rpx;background:#f8fafc}.gm-reconcile-group-head{width:100%;min-height:92rpx;margin:0;padding:15rpx 17rpx;border:0;background:#f1f5f9;display:flex;align-items:center;justify-content:space-between;gap:12rpx;text-align:left}.gm-reconcile-group-head>view{min-width:0;display:flex;align-items:center;gap:13rpx}.gm-reconcile-group-head>view>view{min-width:0;display:grid;gap:4rpx}.gm-reconcile-group-head text:first-child{font-size:25rpx;font-weight:900;color:#0f172a}.gm-reconcile-group-head text:last-child{font-size:20rpx;color:#64748b}.gm-reconcile-task-list{padding:13rpx;display:grid;gap:14rpx}.gm-reconcile-task-card{padding:16rpx;border:1rpx solid #dbe4ef;border-left:5rpx solid #3b82f6;border-radius:12rpx;background:#fff;display:grid;gap:13rpx}.gm-reconcile-task-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.gm-reconcile-task-head>view:first-child{min-width:0;flex:1;display:grid;gap:5rpx}.gm-reconcile-task-head>view:first-child text:first-child{font-size:20rpx;color:#475569;line-height:1.4}.gm-reconcile-task-head>view:first-child text:last-child{font-size:25rpx;font-weight:900;color:#0f172a;line-height:1.4}.gm-reconcile-task-head>view:last-child{flex:0 0 auto;max-width:46%;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:7rpx}.gm-reconcile-stage{padding:4rpx 10rpx;border-radius:999rpx;background:#eef2ff;color:#4338ca;font-size:19rpx;font-weight:900}.gm-reconcile-task-head button{width:auto;min-height:50rpx;margin:0;padding:0 12rpx;border:1rpx solid #bfdbfe;border-radius:9rpx;background:#eff6ff;color:#1d4ed8;font-size:20rpx;display:flex;align-items:center;gap:6rpx}.gm-reconcile-task-summary{font-size:20rpx;color:#64748b;line-height:1.45}.gm-reconcile-task-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9rpx}.gm-reconcile-task-meta>view{min-width:0;padding:10rpx;border:1rpx solid #e2e8f0;border-radius:9rpx;background:#f8fafc;display:grid;gap:3rpx}.gm-reconcile-task-meta text:first-child{font-size:18rpx;color:#64748b}.gm-reconcile-task-meta text:last-child{overflow:hidden;font-size:20rpx;font-weight:900;color:#0f172a;text-overflow:ellipsis;white-space:nowrap}.gm-reconcile-task-actions{display:grid;grid-template-columns:1fr 1fr;gap:10rpx}.gm-reconcile-task-actions button{min-height:62rpx;margin:0;border:1rpx solid #3f7d6d;border-radius:10rpx;background:#3f7d6d;color:#fff;font-size:22rpx;font-weight:900}.gm-reconcile-task-actions button:last-child{border-color:#ef4444;background:#fff;color:#dc2626}.gm-reconcile-task-actions button[disabled]{opacity:.45}
.gm-reconcile-dialog{width:100vw;max-width:960rpx;height:90vh;margin:0 auto;padding:22rpx 20rpx calc(18rpx + env(safe-area-inset-bottom));border-radius:22rpx 22rpx 0 0;background:#f4f7fb;box-sizing:border-box;display:flex;flex-direction:column}.gm-reconcile-chain-dialog{width:100vw;max-width:960rpx;height:68vh;margin:0 auto;padding:22rpx 20rpx calc(18rpx + env(safe-area-inset-bottom));border-radius:22rpx 22rpx 0 0;background:#f4f7fb;box-sizing:border-box;display:flex;flex-direction:column}.gm-reconcile-dialog-head{padding-bottom:14rpx;border-bottom:1rpx solid #dbe4ef;display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.gm-reconcile-dialog-head>view:first-child{min-width:0;display:grid;gap:4rpx}.gm-reconcile-dialog-head>view:first-child text:first-child{font-size:28rpx;font-weight:900;color:#0f172a}.gm-reconcile-dialog-head>view:first-child text:last-child{font-size:20rpx;color:#64748b}.gm-reconcile-dialog-head>button{flex:0 0 54rpx;width:54rpx;height:54rpx;margin:0;padding:0;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;display:flex;align-items:center;justify-content:center}.gm-reconcile-dialog-scroll{flex:1;min-height:0}.gm-reconcile-dialog-content{padding:15rpx 0;display:grid;gap:13rpx}.gm-reconcile-overview-card,.gm-reconcile-dialog-section{padding:15rpx;border:1rpx solid #dbe4ef;border-radius:13rpx;background:#fff;display:grid;gap:12rpx}.gm-reconcile-overview-card>text{font-size:24rpx;font-weight:900;color:#0f172a;line-height:1.4}.gm-reconcile-summary-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rpx;background:#e2e8f0}.gm-reconcile-summary-grid>view{min-width:0;padding:11rpx;background:#f8fafc;display:grid;gap:4rpx}.gm-reconcile-summary-grid text:first-child{font-size:18rpx;color:#64748b}.gm-reconcile-summary-grid text:last-child{font-size:20rpx;font-weight:900;color:#0f172a;word-break:break-all}.gm-reconcile-section-head{display:flex;align-items:center;justify-content:space-between;gap:12rpx}.gm-reconcile-section-head text:first-child{font-size:24rpx;font-weight:900}.gm-reconcile-section-head text:last-child{font-size:19rpx;color:#64748b}.gm-reconcile-preview-row{padding:13rpx;border:1rpx solid #e2e8f0;border-radius:10rpx;background:#f8fafc;display:grid;gap:8rpx}.gm-reconcile-preview-row>view:first-child{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.gm-reconcile-preview-row>view:first-child text:first-child{min-width:0;font-size:21rpx;font-weight:900}.gm-reconcile-preview-row>view:first-child text:last-child{flex:0 0 auto;font-size:20rpx;font-weight:900}.gm-reconcile-preview-row>text{font-size:19rpx;color:#64748b;line-height:1.45}.gm-reconcile-preview-row>button{justify-self:end;width:auto;min-height:48rpx;margin:0;padding:0 12rpx;border:1rpx solid #bfdbfe;border-radius:8rpx;background:#eff6ff;color:#1d4ed8;font-size:19rpx;font-weight:900}.gm-reconcile-flow-row{padding:12rpx;border:1rpx solid #e2e8f0;border-radius:9rpx;background:#f8fafc;display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.gm-reconcile-flow-row>view{min-width:0;display:grid;gap:3rpx}.gm-reconcile-flow-row>view text:first-child{font-size:21rpx;font-weight:900}.gm-reconcile-flow-row>view text:last-child,.gm-reconcile-flow-row>text{font-size:18rpx;color:#64748b}.gm-reconcile-dialog-footer{padding-top:14rpx;border-top:1rpx solid #dbe4ef;display:flex;gap:10rpx}.gm-reconcile-dialog-footer button{flex:1;min-height:66rpx;margin:0;border:1rpx solid #3f7d6d;border-radius:10rpx;background:#fff;color:#3f7d6d;font-size:22rpx;font-weight:900}.gm-reconcile-dialog-footer button:last-child{background:#3f7d6d;color:#fff}.gm-reconcile-dialog-footer button[disabled]{opacity:.45}.gm-reconcile-message{padding:12rpx;border:1rpx solid #dbe4ef;border-radius:9rpx;background:#f8fafc;color:#64748b;font-size:20rpx}.gm-reconcile-message.error{border-color:#fecaca;background:#fef2f2;color:#b91c1c}.gm-reconcile-chain-node{padding:13rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;display:flex;align-items:flex-start;gap:12rpx}.gm-reconcile-chain-node>text{flex:0 0 40rpx;width:40rpx;height:40rpx;border-radius:50%;background:#dbeafe;color:#1d4ed8;font-size:18rpx;font-weight:900;display:flex;align-items:center;justify-content:center}.gm-reconcile-chain-node>view{min-width:0;display:grid;gap:4rpx}.gm-reconcile-chain-node>view text:first-child{font-size:21rpx;font-weight:900}.gm-reconcile-chain-node>view>text.gm-reconcile-chain-meta{font-size:18rpx;color:#64748b}.gm-reconcile-reject-dialog{width:640rpx;max-width:88vw;padding:22rpx;border-radius:16rpx;background:#fff;display:grid;gap:18rpx}.gm-reconcile-reject-dialog>view:first-child{display:grid;gap:4rpx}.gm-reconcile-reject-dialog>view:first-child text:first-child{font-size:28rpx;font-weight:900}.gm-reconcile-reject-dialog>view:first-child text:last-child{font-size:20rpx;color:#64748b}.gm-reconcile-reject-dialog textarea{width:100%;min-height:150rpx;padding:14rpx;border:1rpx solid #cbd5e1;border-radius:10rpx;background:#f8fafc;font-size:23rpx;box-sizing:border-box}.gm-reconcile-reject-dialog>view:last-child{display:grid;grid-template-columns:1fr 1fr;gap:10rpx}.gm-reconcile-reject-dialog>view:last-child button{min-height:62rpx;margin:0;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;font-size:22rpx;font-weight:900}.gm-reconcile-reject-dialog>view:last-child button:last-child{border-color:#dc2626;background:#dc2626;color:#fff}.gm-reconcile-reject-dialog button[disabled]{opacity:.45}
.gm-reconcile-dispute-summary{padding:13rpx;border:2rpx solid #ef4444;border-radius:10rpx;background:#fff1f2;display:grid;gap:7rpx}.gm-reconcile-dispute-summary>view{display:flex;align-items:center;justify-content:space-between;gap:9rpx}.gm-reconcile-dispute-summary>view text:first-child{color:#991b1b;font-size:21rpx;font-weight:900}.gm-reconcile-dispute-summary>view text:last-child{padding:4rpx 8rpx;border-radius:999rpx;background:#fee2e2;color:#b91c1c;font-size:17rpx;font-weight:900}.gm-reconcile-dispute-summary>text{color:#7f1d1d;font-size:19rpx;line-height:1.45}.gm-reconcile-preview-row.disputed{border:2rpx solid #ef4444;background:#fff1f2}.gm-reconcile-line-dispute{padding:10rpx;border:1rpx solid #fecaca;border-radius:8rpx;background:#fff;display:grid;gap:4rpx}.gm-reconcile-line-dispute>text{color:#7f1d1d;font-size:18rpx;line-height:1.45}.gm-reconcile-line-dispute>text:first-child{font-weight:900;color:#b91c1c}
.gm-reconcile-chain-note{padding:7rpx 9rpx;border-radius:8rpx;background:#fff7ed;color:#b45309!important}
.gm-reconcile-chain-node.tone-deduction>text{background:#fff8eb;color:#9a4c08}.gm-reconcile-chain-node.tone-exception>text{background:#f7f2ff;color:#6d28d9}
.gm-reconcile-conversation-card{margin:0 0 18rpx;padding:18rpx;border:1rpx solid #bfdbfe;border-radius:16rpx;background:#f8fbff;display:grid;gap:15rpx;box-sizing:border-box}.gm-reconcile-conversation-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.gm-reconcile-conversation-head>view{min-width:0;display:grid;gap:5rpx}.gm-reconcile-conversation-head>view text:first-child{font-size:27rpx;font-weight:900;color:#1e3a8a}.gm-reconcile-conversation-head>view text:last-child{font-size:20rpx;color:#64748b;word-break:break-all}.gm-reconcile-conversation-head>button{flex:0 0 58rpx;width:58rpx;height:58rpx;margin:0;padding:0;border:1rpx solid #d6e1ee;border-radius:11rpx;background:#fff;display:flex;align-items:center;justify-content:center}.gm-reconcile-conversation-state{padding:16rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;color:#64748b;font-size:21rpx}.gm-reconcile-conversation-state.error{border-color:#fecaca;background:#fef2f2;color:#b91c1c;display:flex;align-items:center;justify-content:space-between;gap:12rpx}.gm-reconcile-conversation-state.error button{width:auto;min-height:48rpx;margin:0;padding:0 13rpx;border:1rpx solid #fecaca;border-radius:8rpx;background:#fff;color:#b91c1c;font-size:19rpx}.gm-reconcile-conversation-flow-scroll{width:100%}.gm-reconcile-conversation-flow{min-width:max-content;padding:4rpx 8rpx 7rpx;display:flex;align-items:flex-start}.gm-reconcile-conversation-flow-step{position:relative;width:150rpx;display:grid;justify-items:center;gap:5rpx;color:#64748b;text-align:center}.gm-reconcile-conversation-flow-step:before{content:"";position:absolute;top:11rpx;left:-50%;right:50%;height:2rpx;background:#cbd5e1}.gm-reconcile-conversation-flow-step:first-child:before{display:none}.gm-reconcile-conversation-flow-dot{z-index:1;width:22rpx;height:22rpx;border:4rpx solid #cbd5e1;border-radius:50%;background:#fff;box-sizing:border-box}.gm-reconcile-conversation-flow-step.done .gm-reconcile-conversation-flow-dot{border-color:#3b82f6;background:#dbeafe}.gm-reconcile-conversation-flow-step>text:nth-child(2){font-size:19rpx;font-weight:900;color:#0f172a}.gm-reconcile-conversation-flow-step>text:last-child{font-size:17rpx;color:#64748b}.gm-reconcile-conversation-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9rpx}.gm-reconcile-conversation-summary>view{min-width:0;padding:11rpx;border:1rpx solid #e2e8f0;border-radius:9rpx;background:#fff;display:grid;gap:4rpx}.gm-reconcile-conversation-summary>view:last-child:nth-child(odd){grid-column:1/-1}.gm-reconcile-conversation-summary text:first-child{font-size:18rpx;color:#64748b}.gm-reconcile-conversation-summary text:last-child{font-size:21rpx;font-weight:900;color:#0f172a;word-break:break-all}.gm-reconcile-conversation-open{width:100%;min-height:64rpx;margin:0;padding:0 15rpx;border:1rpx solid #bfdbfe;border-radius:11rpx;background:#eff6ff;color:#1d4ed8;font-size:22rpx;font-weight:900;display:flex;align-items:center;justify-content:space-between}
.gm-reconcile-dialog-footer button.reconcile-download-button{background:#fff;color:#3f7d6d}
/* Use the actual uni-app viewport when a native navigation bar or safe area is present. */
.finance-page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); max-height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); }
.drawer{height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));padding-bottom:calc(24rpx + env(safe-area-inset-bottom));box-sizing:border-box;overflow-y:auto}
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
.back-btn uni-icons {
  display: block;
  line-height: 1;
}

/* 董事长审批详情沿用设计主管工作台的标题、时间线和记录层级。 */
.chairman-approval-popup {
  height: 78vh;
  max-height: 78vh;
  padding: 24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
  background: #fff;
}
.chairman-approval-popup-head {
  min-height: auto;
  padding: 0 0 18rpx;
  background: transparent;
  align-items: flex-start;
  border-bottom: 1rpx solid #e2e8f0;
}
.chairman-approval-popup-head button {
  flex: 0 0 56rpx;
  width: 56rpx;
  min-width: 56rpx;
  height: 56rpx;
  min-height: 56rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 10rpx;
  background: #fff;
  box-sizing: border-box;
}
.chairman-approval-popup-head button::after,
.erp-approval-detail-entry::after {
  border: 0;
}
.chairman-approval-popup-body {
  padding: 18rpx 0;
  box-sizing: border-box;
}
.chairman-approval-popup .price-approval-detail-content {
  padding: 0;
  display: grid;
  gap: 24rpx;
}
.chairman-approval-overview-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}
.chairman-approval-overview-grid > view {
  min-width: 0;
  padding: 12rpx 14rpx;
  border-radius: 8rpx;
  background: #f8fafc;
  display: grid;
  gap: 6rpx;
}
.chairman-approval-overview-grid text:first-child {
  color: #64748b;
  font-size: 20rpx;
}
.chairman-approval-overview-grid text:last-child {
  color: #0f172a;
  font-size: 23rpx;
  font-weight: 800;
  line-height: 1.4;
  word-break: break-all;
}
.chairman-approval-detail-entry {
  width: 100%;
  margin: 0;
  padding: 16rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 8rpx;
  background: #eff6ff;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 14rpx;
}
.chairman-approval-detail-entry .erp-approval-detail-entry-icon {
  flex: 0 0 58rpx;
  width: 58rpx;
  height: 58rpx;
  border-radius: 8rpx;
  background: #dbeafe;
  display: flex;
  align-items: center;
  justify-content: center;
}
.erp-approval-detail-entry-copy {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 5rpx;
}
.erp-approval-detail-entry-copy text:first-child {
  color: #1e3a8a;
  font-size: 26rpx;
  font-weight: 900;
}
.erp-approval-detail-entry-copy text:last-child {
  color: #64748b;
  font-size: 21rpx;
}
.chairman-approval-section {
  display: grid;
  gap: 16rpx;
  padding-top: 22rpx;
  border-top: 1rpx solid #edf0f2;
}
.chairman-approval-section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.chairman-approval-section-heading text:first-child {
  color: #0f172a;
  font-size: 27rpx;
  font-weight: 900;
}
.chairman-approval-section-heading text:last-child {
  color: #64748b;
  font-size: 21rpx;
}
.chairman-approval-timeline {
  display: grid;
  gap: 0;
}
.chairman-approval-node {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
  padding-bottom: 18rpx;
}
.chairman-approval-node::before {
  content: '';
  position: absolute;
  left: 12rpx;
  top: 23rpx;
  bottom: -2rpx;
  width: 2rpx;
  background: #dbe4ef;
}
.chairman-approval-node.last::before { display: none; }
.chairman-approval-node-rail {
  position: relative;
  z-index: 1;
  flex: 0 0 24rpx;
  width: 24rpx;
  height: 24rpx;
  margin-top: 7rpx;
  border: 4rpx solid #94a3b8;
  border-radius: 50%;
  background: #fff;
  box-sizing: border-box;
}
.chairman-approval-node.done .chairman-approval-node-rail { border-color: #22c55e; }
.chairman-approval-node.current .chairman-approval-node-rail { border-color: #2563eb; }
.chairman-approval-node.rejected .chairman-approval-node-rail { border-color: #ef4444; }
.chairman-approval-node-card {
  flex: 1;
  min-width: 0;
  padding: 0 0 16rpx;
  border-bottom: 1rpx solid #e2e8f0;
  color: #334155;
  display: grid;
  gap: 10rpx;
}
.chairman-approval-node:last-child .chairman-approval-node-card { padding-bottom: 0; }
.chairman-approval-node-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12rpx;
}
.chairman-approval-node-head > view {
  min-width: 0;
  display: grid;
  gap: 3rpx;
}
.chairman-approval-node-head > view text:first-child {
  color: #0f172a;
  font-size: 25rpx;
  font-weight: 900;
  line-height: 1.35;
}
.chairman-approval-node-head > view text:last-child,
.chairman-approval-node-time {
  color: #64748b;
  font-size: 20rpx;
  line-height: 1.35;
}
.chairman-approval-node-person {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.chairman-approval-node-person > text {
  flex: 0 0 46rpx;
  width: 46rpx;
  height: 46rpx;
  border-radius: 50%;
  background: #eaf2ff;
  color: #2563eb;
  font-size: 20rpx;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
}
.chairman-approval-node-person > view {
  min-width: 0;
  display: grid;
  gap: 2rpx;
}
.chairman-approval-node-person > view text:first-child {
  color: #0f172a;
  font-size: 23rpx;
  font-weight: 900;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.chairman-approval-node-person > view text:last-child {
  color: #f97316;
  font-size: 20rpx;
  line-height: 1.3;
}
.chairman-approval-node.done .chairman-approval-node-person > view text:last-child { color: #16a34a; }
.chairman-approval-node.rejected .chairman-approval-node-person > view text:last-child { color: #dc2626; }
.chairman-approval-node-comment {
  padding: 10rpx 12rpx;
  border-radius: 8rpx;
  background: #f8fafc;
  display: flex;
  gap: 8rpx;
  color: #64748b;
  font-size: 20rpx;
  line-height: 1.45;
}
.chairman-approval-node-comment text:first-child { flex: 0 0 auto; color: #94a3b8; }
.chairman-approval-node-comment text:last-child { min-width: 0; overflow-wrap: anywhere; }
.chairman-approval-record-card {
  padding: 14rpx;
  border-radius: 8rpx;
  background: #f8fafc;
  color: #334155;
  display: grid;
  gap: 9rpx;
}
.erp-approval-workflow-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.erp-approval-workflow-card-head > text:first-child {
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 800;
}
.erp-flow-status {
  padding: 4rpx 10rpx;
  border-radius: 999rpx;
  font-size: 19rpx;
  white-space: nowrap;
}
.erp-flow-status.done { background: #dcfce7; color: #166534; }
.erp-flow-status.current { background: #fef3c7; color: #92400e; }
.erp-flow-status.waiting { background: #e2e8f0; color: #475569; }
.erp-flow-status.rejected { background: #fee2e2; color: #b91c1c; }
.erp-approval-workflow-meta {
  color: #64748b;
  font-size: 21rpx;
}
.erp-approval-workflow-comment {
  padding-top: 8rpx;
  border-top: 1rpx solid #f1f5f9;
  color: #334155;
  font-size: 22rpx;
  line-height: 1.5;
}
.chairman-approval-comment-section {
  display: grid;
  gap: 12rpx;
  padding-top: 22rpx;
  border-top: 1rpx solid #edf0f2;
}
.chairman-approval-comment-section > text {
  color: #0f172a;
  font-size: 27rpx;
  font-weight: 900;
}
.chairman-approval-popup .erp-approval-comment {
  width: 100%;
  min-height: 110rpx;
  padding: 16rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 8rpx;
  background: #f8fafc;
  box-sizing: border-box;
  font-size: 24rpx;
}
.chairman-approval-actions {
  padding: 16rpx 0 0;
  border-top: 1rpx solid #e2e8f0;
  background: transparent;
}
.erp-approval-material-popup {
  width: 100vw;
  max-width: 960rpx;
  height: 88vh;
  margin: 0 auto;
  padding: 24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
  background: #f4f7fb;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
.erp-approval-material-scroll {
  flex: 1;
  min-height: 0;
  padding: 18rpx 0;
  box-sizing: border-box;
}
.outsource-pricing-wrap > .price-approval-section-title {
  display: block;
  margin-bottom: 14rpx;
}
.erp-approval-material-section + .erp-approval-material-section {
  margin-top: 22rpx;
}
.chairman-material-card-actions { display:grid; grid-template-columns:repeat(auto-fit,minmax(0,1fr)); gap:10rpx; padding:14rpx 0 0; border-top:1rpx solid #e2e8f0; }
.chairman-material-action { min-width:0; height:56rpx; min-height:56rpx; margin:0; padding:0 10rpx; border-radius:8rpx; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:21rpx; font-weight:900; line-height:1; box-sizing:border-box; white-space:nowrap; }
.chairman-material-action text { font-size:21rpx; font-weight:900; line-height:1; }
.chairman-material-action.action-preview { border:1rpx solid #99f6e4; background:#f0fdfa; color:#0f766e; }
.chairman-material-action.action-download { border:1rpx solid #0f766e; background:#0f766e; color:#fff; }
.chairman-material-action:active { opacity:.78; }
.chairman-material-edit-popup { width:100vw; max-width:960rpx; height:72vh; margin:0 auto; padding:24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.chairman-material-edit-scroll { flex:1; min-height:0; padding:18rpx 0; box-sizing:border-box; }
.chairman-material-edit-context { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.chairman-material-edit-context>view { min-width:0; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:grid; gap:5rpx; }
.chairman-material-edit-context text:first-child,.chairman-material-edit-field>text { color:#64748b; font-size:20rpx; }
.chairman-material-edit-context text:last-child { overflow:hidden; color:#0f172a; font-size:22rpx; font-weight:800; text-overflow:ellipsis; white-space:nowrap; }
.chairman-material-edit-field { margin-top:14rpx; display:grid; gap:7rpx; }
.chairman-material-edit-field>text { color:#334155; font-weight:800; }
.chairman-material-edit-required::after { content:' *'; color:#dc2626; }
.chairman-material-edit-field input,.chairman-material-edit-field textarea { width:100%; min-height:66rpx; padding:0 14rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; color:#0f172a; font-size:23rpx; line-height:1.45; box-sizing:border-box; }
.chairman-material-edit-field textarea { min-height:138rpx; padding-top:12rpx; padding-bottom:12rpx; }
.chairman-material-edit-actions { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; padding-top:14rpx; }
.chairman-material-edit-actions button { height:68rpx; min-height:68rpx; margin:0; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#334155; font-size:24rpx; font-weight:900; }
.chairman-material-edit-actions button:last-child { border-color:#2563eb; background:#2563eb; color:#fff; }
.chairman-material-edit-actions button[disabled] { opacity:.55; }
.finance-page { background: #f4f7fb; }
.finance-page .agent-notification-bell { margin-left: 0; }
.body-inner { padding: 18rpx 20rpx calc(120rpx + env(safe-area-inset-bottom)); }
.todo-view { max-width: 1020rpx; margin: 0 auto; display: grid; gap: 18rpx; }
.todo-view > .panel { margin-bottom: 0; border-color: #ccd9e8; border-radius: 12rpx; box-shadow: 0 8rpx 22rpx rgba(15, 23, 42, .035); }
.title-row { margin-bottom: 0; }
.page-title { font-size: 38rpx; letter-spacing: 0; }
.general-manager-summary-scroll { width: 100%; white-space: nowrap; }
.general-manager-summary-grid { min-width: max-content; padding-bottom: 2rpx; display: flex; gap: 12rpx; }
.general-manager-summary-card { position: relative; width: 230rpx; min-height: 116rpx; padding: 16rpx 18rpx; border: 1rpx solid #d6e1ee; border-radius: 10rpx; background: #fff; display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto auto; gap: 5rpx 12rpx; box-sizing: border-box; }
.general-manager-summary-card text:first-child { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.general-manager-summary-card text:nth-child(2) { grid-column: 1; color: #64748b; font-size: 19rpx; line-height: 1.35; white-space: normal; }
.general-manager-summary-card text:last-child { grid-column: 2; grid-row: 1 / span 2; align-self: center; color: #1d4ed8; font-size: 38rpx; font-weight: 900; }
.general-manager-summary-card.tone-warning text:last-child { color: #b7791f; }
.general-manager-summary-card.tone-teal text:last-child { color: #176b4d; }
.general-manager-summary-card.tone-success text:last-child { color: #25845c; }
.approval-tool-panel > .approval-tool-head, .todo-view > .panel > .panel-head, .archive-panel > .archive-head { min-height: 102rpx; padding: 18rpx 20rpx; }
.approval-tool-panel > view, .approval-tool-panel > scroll-view, .approval-tool-panel > button, .todo-view > .panel > view, .todo-view > .panel > scroll-view, .todo-view > .panel > button, .archive-panel > view, .archive-panel > scroll-view, .archive-panel > button { margin-right: 20rpx; margin-left: 20rpx; }
.approval-tool-panel > .price-approval-list, .todo-view > .panel > .todo-list, .processed-record-panel > .processed-record-list, .archive-panel > .archive-list { margin-bottom: 20rpx; }
.empty-card { margin: 0; min-height: 104rpx; border-color: #a8c2de; border-radius: 10rpx; background: #f7fbff; box-sizing: border-box; }
.todo-stats { margin-bottom: 0; }
.todo-stats > view { border: 1rpx solid #e1eaf4; border-radius: 9rpx; background: #fbfdff; }
.price-approval-card, .todo-card, .archive-row { border-radius: 10rpx; box-shadow: none; }
.approval-tool-state { border-radius: 10rpx; }
.processed-record-list { display: grid; gap: 10rpx; }
.processed-record-row { width: 100%; min-height: 92rpx; margin: 0; padding: 16rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; display: flex; align-items: center; justify-content: space-between; gap: 14rpx; text-align: left; box-sizing: border-box; }
.processed-record-row > view { min-width: 0; display: grid; gap: 5rpx; }
.processed-record-row > view:first-child { flex: 1; }
.processed-record-row > view:first-child text:first-child { overflow: hidden; color: #0f172a; font-size: 24rpx; font-weight: 900; text-overflow: ellipsis; white-space: nowrap; }
.processed-record-row > view:first-child text:last-child, .processed-record-row > view:last-child text:last-child { overflow: hidden; color: #64748b; font-size: 20rpx; text-overflow: ellipsis; white-space: nowrap; }
.processed-record-row > view:last-child { flex: 0 0 auto; justify-items: end; }
.processed-status { padding: 3rpx 9rpx; border: 1rpx solid #9ce0bd; border-radius: 999rpx; background: #ecfdf3; color: #25845c; font-size: 18rpx; font-weight: 900; }
.processed-record-open { color: #2563eb !important; font-size: 19rpx; font-weight: 900; }
.processed-record-row:active { background: #f8fbff; }

@media (max-width: 767px) {
  .finance-page .body-inner {
    padding: 12rpx 14rpx calc(84rpx + env(safe-area-inset-bottom));
  }
  .todo-view {
    gap: 12rpx;
  }
  .title-row {
    min-height: 44rpx;
  }
  .page-title {
    font-size: 32rpx;
  }
  .refresh-btn,
  .small-btn {
    height: 48rpx;
    padding: 0 12rpx;
    border-radius: 9rpx;
    font-size: 20rpx;
  }
  .general-manager-summary-grid {
    gap: 8rpx;
  }
  .general-manager-summary-card {
    width: 210rpx;
    min-height: 92rpx;
    padding: 12rpx 14rpx;
    gap: 3rpx 8rpx;
  }
  .general-manager-summary-card text:first-child {
    font-size: 21rpx;
  }
  .general-manager-summary-card text:nth-child(2) {
    font-size: 18rpx;
  }
  .general-manager-summary-card text:last-child {
    font-size: 32rpx;
  }
  .approval-tool-panel > .approval-tool-head,
  .todo-view > .panel > .panel-head,
  .archive-panel > .archive-head {
    min-height: 76rpx;
    padding: 12rpx 14rpx;
    margin-left: 0;
    margin-right: 0;
  }
  .approval-tool-panel > view,
  .approval-tool-panel > scroll-view,
  .approval-tool-panel > button,
  .todo-view > .panel > view,
  .todo-view > .panel > scroll-view,
  .todo-view > .panel > button,
  .archive-panel > view,
  .archive-panel > scroll-view,
  .archive-panel > button {
    margin-right: 14rpx;
    margin-left: 14rpx;
  }
  .panel-title {
    font-size: 25rpx;
  }
  .panel-subtitle {
    font-size: 19rpx;
  }
  .todo-list {
    padding: 12rpx 14rpx;
    gap: 10rpx;
  }
  .todo-stats > view {
    padding: 11rpx 12rpx;
  }
  .todo-stats text:last-child {
    font-size: 27rpx;
  }
  .approval-task-card {
    padding: 13rpx;
    gap: 7rpx;
    border-radius: 10rpx;
  }
  .approval-task-title {
    font-size: 24rpx;
  }
  .approval-task-subtitle,
  .price-approval-supplier {
    font-size: 20rpx;
  }
  .approval-task-actions {
    margin-top: 2rpx;
  }
  .approval-task-actions button {
    height: 50rpx;
    padding: 0 12rpx;
    border-radius: 8rpx;
    font-size: 20rpx;
  }
  .price-approval-list {
    /* 审批卡片由面板统一留边，避免与通用子元素 margin 叠加造成两侧空白过大 */
    margin-left: 8rpx !important;
    margin-right: 8rpx !important;
    padding: 0 0 10rpx;
    gap: 10rpx;
  }
  .price-approval-card {
    min-height: 144rpx;
    padding: 10rpx 12rpx;
    gap: 8rpx;
    display: grid;
    width: 100%;
    margin: 0;
    text-align: left;
    -webkit-appearance: none;
    appearance: none;
    box-sizing: border-box;
    padding-left: 12rpx !important;
    padding-right: 12rpx !important;
    grid-template-columns: minmax(0, 1fr) !important;
  }
  button.price-approval-card::after { display: none; }
  .price-approval-card-title {
    font-size: 24rpx !important;
  }
  .price-approval-detail-popup {
    height: 86vh;
    max-height: 86vh;
    border-radius: 16rpx 16rpx 0 0;
  }
  .price-approval-popup-head {
    min-height: 76rpx;
    padding: 12rpx 14rpx;
  }
  .price-approval-popup-head > view > text:first-child {
    font-size: 26rpx;
  }
  .price-approval-detail-content {
    padding: 14rpx 14rpx 20rpx;
    gap: 12rpx;
  }
  .price-approval-detail-hero {
    padding: 14rpx;
  }
  .price-approval-detail-hero > view > text:first-child {
    font-size: 25rpx;
  }
  .price-approval-detail-row {
    padding: 14rpx;
    gap: 10rpx;
  }
  .price-approval-actions {
    gap: 10rpx;
    padding: 11rpx 14rpx calc(11rpx + env(safe-area-inset-bottom));
  }
  .price-approval-actions button {
    height: 62rpx;
    font-size: 24rpx;
  }
  .chairman-approval-popup {
    padding: 18rpx 16rpx calc(16rpx + env(safe-area-inset-bottom));
    background: #fff;
  }
  .chairman-approval-popup-head {
    min-height: auto;
    padding: 0 0 14rpx;
    align-items: flex-start;
  }
  .chairman-approval-popup-head button {
    flex-basis: 52rpx;
    width: 52rpx;
    min-width: 52rpx;
    height: 52rpx;
    min-height: 52rpx;
    border-radius: 8rpx;
  }
  .chairman-approval-popup .price-approval-detail-content {
    gap: 20rpx;
  }
  .chairman-approval-overview-grid {
    gap: 8rpx;
  }
  .chairman-approval-overview-grid > view {
    min-height: 76rpx;
    padding: 10rpx 12rpx;
  }
  .chairman-approval-detail-entry {
    padding: 14rpx;
  }
  .chairman-approval-detail-entry .erp-approval-detail-entry-icon {
    flex-basis: 52rpx;
    width: 52rpx;
    height: 52rpx;
  }
  .chairman-approval-section {
    gap: 14rpx;
    padding-top: 20rpx;
  }
  .chairman-approval-section-heading text:first-child,
  .chairman-approval-comment-section > text {
    font-size: 25rpx;
  }
  .chairman-approval-node {
    gap: 12rpx;
    padding-bottom: 16rpx;
  }
  .chairman-approval-node-card {
    padding-bottom: 14rpx;
  }
  .chairman-approval-comment-section {
    gap: 10rpx;
    padding-top: 20rpx;
  }
  .chairman-approval-actions {
    padding: 14rpx 0 0;
  }
}

.approval-task-card {
  cursor: pointer;
}
.approval-task-entry {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 2rpx;
  color: #2563eb;
  font-size: 20rpx;
  font-weight: 900;
  white-space: nowrap;
}

@media (max-width: 767px) {
  .finance-page,
  .finance-page .body-scroll,
  .finance-page .body-inner,
  .todo-view,
  .todo-view > .panel {
    width: 100%;
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
    overflow-x: hidden;
  }
  .general-manager-summary-scroll {
    width: 100%;
    white-space: normal;
  }
  .general-manager-summary-grid {
    min-width: 0;
    padding-bottom: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6rpx;
  }
  .general-manager-summary-card {
    width: auto;
    min-width: 0;
    min-height: 64rpx;
    padding: 8rpx 9rpx;
    gap: 2rpx 6rpx;
  }
  .general-manager-summary-card text:first-child {
    overflow: hidden;
    font-size: 18rpx;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .general-manager-summary-card text:nth-child(2) {
    display: none;
  }
  .general-manager-summary-card text:last-child {
    font-size: 27rpx;
  }
  .todo-stats {
    width: 100%;
    min-width: 0;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    box-sizing: border-box;
  }
  .todo-stats > view {
    min-width: 0;
    overflow: hidden;
    padding: 9rpx 10rpx;
  }
  .todo-stats text:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .approval-task-card {
    min-height: 0;
    padding: 10rpx 12rpx;
    gap: 4rpx;
  }
  .approval-task-status,
  .approval-task-role {
    padding: 3rpx 8rpx;
    font-size: 17rpx;
  }
  .approval-task-kind,
  .approval-task-entry {
    font-size: 18rpx;
  }
  .approval-task-title {
    font-size: 22rpx;
    line-height: 1.28;
  }
  .approval-task-subtitle {
    display: -webkit-box;
    overflow: hidden;
    font-size: 18rpx;
    line-height: 1.3;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
  }
}

.general-manager-summary-scroll {
  overflow-x: auto;
}

@media (max-width: 767px) {
  .general-manager-summary-scroll {
    overflow-x: hidden;
  }
}

/* H5 端 uni-button 默认文本偏左，审批操作按钮统一居中 */
.price-approval-actions button {
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
}
</style>


