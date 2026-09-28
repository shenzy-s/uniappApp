<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">生产计划工作台</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
      <agent-notification-bell role-resident="production_planner" />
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

    <scroll-view
      :class="['content-scroll', !contentScrollable ? 'is-static' : '']"
      :scroll-y="contentScrollable"
      :show-scrollbar="false"
      :scroll-top="contentScrollTop"
      :scroll-into-view="scrollIntoView"
      :scroll-with-animation="contentScrollable"
      @scroll="handleContentScroll"
    >
      <view class="content-inner">
        <view v-if="currentMode === 'todo'" class="todo-page">
          <view class="page-title-row">
            <text class="view-title">排产人员待办事项</text>
            <button class="small-btn app-refresh-button" :disabled="roleQueueLoading" @click="loadRoleQueue">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>

          <view class="agent-task-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">{{ todoPanelTitle }}</text>
                <text class="panel-subtitle">{{ todoPanelSubtitle }}</text>
              </view>
            </view>
            <view v-if="roleQueueError" class="state-card error">{{ roleQueueError }}</view>
            <view v-else-if="roleQueueLoading && !todoDisplayItems.length" class="state-card">正在读取待办...</view>
            <view v-else-if="!todoDisplayItems.length" class="agent-empty-card">
              <uni-icons type="list" size="19" color="#64748b" />
              <view>
                <text>暂无生产计划待办</text>
                <text>当前没有需要处理的排产任务。</text>
              </view>
            </view>

            <view v-else class="task-list">
              <view v-for="task in todoDisplayItems" :key="taskKey(task)" class="task-card">
                <view class="task-card-head">
                  <view>
                    <view class="tag-row">
                      <text :class="['tag', productionTaskRiskClass(task)]">{{ taskStageText(task) }}</text>
                      <text v-if="productionTaskRiskLabel(task)" class="tag danger">{{ productionTaskRiskLabel(task) }}</text>
                      <text class="tag blue">{{ productionTaskResourceLabel(task) }}</text>
                    </view>
                    <text class="task-kind">{{ productionTaskKind(task) }}</text>
                    <text class="task-title">{{ taskTitle(task) }}</text>
                  </view>
                  <view class="task-card-actions">
                    <text class="task-time">{{ formatTime(firstText(task.updatedAt, task.updated_at, task.createdAt, task.created_at)) }}</text>
                    <button v-if="productionTaskAction(task)" class="task-card-action" @click="openProductionTaskAction(task)">
                      <uni-icons type="gear" size="15" color="#ffffff" />
                      <text>{{ productionTaskAction(task).label }}</text>
                    </button>
                  </view>
                </view>
                <view class="task-meta">
                  <view v-for="meta in taskMeta(task)" :key="meta.label">
                    <text>{{ meta.label }}</text>
                    <text>{{ meta.value }}</text>
                  </view>
                </view>
                <view class="task-note">
                  <text v-for="note in productionTaskNotes(task)" :key="note">{{ note }}</text>
                </view>
                <view v-if="productionTaskMetrics(task).length" class="task-impact-grid">
                  <view v-for="metric in productionTaskMetrics(task)" :key="metric.label">
                    <text>{{ metric.label }}</text>
                    <text>{{ metric.value }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else-if="currentMode === 'orderCenter'" class="order-page">
          <view class="order-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input v-model="orderQueryDraft" confirm-type="search" placeholder="查询工单、模号、零件、工序、设备" @confirm="applyOrderQuery" />
            <button class="query-btn" :disabled="orderLoading" @click="applyOrderQuery">查询</button>
          </view>

          <view class="order-panel">
            <view class="order-panel-head">
              <view>
                <text class="panel-title">排产工单中心</text>
                <text class="panel-subtitle">按排产人员身份读取 ERP 已排产工单和工序明细。</text>
              </view>
              <button class="icon-refresh app-refresh-button" :disabled="orderLoading" @click="loadProductionOrders">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>

            <view class="metrics-grid">
              <view><text>排产明细</text><text>{{ orderMetrics.details }}</text></view>
              <view><text>工单数</text><text>{{ orderMetrics.workOrders }}</text></view>
              <view><text>工序明细</text><text>{{ orderMetrics.operations }}</text></view>
              <view><text>设备数</text><text>{{ orderMetrics.devices }}</text></view>
              <view><text>可撤销</text><text>{{ orderMetrics.cancelable }}</text></view>
            </view>

            <view v-if="orderError" class="state-card error">{{ orderError }}</view>
            <view v-else-if="orderLoading && !orderRows.length" class="state-card">正在加载排产工单...</view>
            <scroll-view v-else class="table-scroll" scroll-x>
              <view class="schedule-table">
                <view class="schedule-row schedule-head">
                  <text>工单</text>
                  <text>模号 / 零件</text>
                  <text>工序</text>
                  <text>设备</text>
                  <text>计划时间</text>
                  <text>状态</text>
                </view>
                <view v-if="!orderRows.length" class="schedule-empty">暂无已排产工单。</view>
                <view v-for="row in orderRows" :key="orderRowKey(row)" class="schedule-row">
                  <text>{{ scheduleWorkOrderText(row) }}</text>
                  <text>{{ scheduleMoldPartText(row) }}</text>
                  <text>{{ scheduleOperationText(row) }}</text>
                  <text>{{ scheduleDeviceText(row) }}</text>
                  <text>{{ schedulePlanTimeText(row) }}</text>
                  <text>{{ scheduleStatusText(row) }}</text>
                </view>
              </view>
            </scroll-view>
          </view>
        </view>

        <view v-else :class="['chat-page', !messages.length && !loading ? 'is-empty-chat' : '']">
          <view v-if="!messages.length && !loading" class="new-chat-home">
            <view class="new-chat-title-wrap">
              <image class="new-chat-logo" src="/static/logo2.png" mode="aspectFit" />
              <text class="new-chat-title">有什么我能帮你的吗？</text>
              <text class="new-chat-subtitle">选择工具、上传资料，或直接输入排产问题开始处理</text>
              <view class="conversation-prompt-groups">
                <view class="conversation-prompt-group">
                  <text class="conversation-prompt-label">项目对话</text>
                  <view class="conversation-prompt-list">
                    <button class="conversation-prompt-chip" @click="useSuggestion('查看今天需要排产的急单')">查看今天需要排产的急单</button>
                    <button class="conversation-prompt-chip" @click="useSuggestion('给 WO202607080001 做预排产')">给 WO202607080001 做预排产</button>
                    <button class="conversation-prompt-chip" @click="useSuggestion('查询 M250238-P4 的工序进度')">查询 M250238-P4 的工序进度</button>
                    <button class="conversation-prompt-chip" @click="useSuggestion('查看成品未发货项目')">查看成品未发货项目</button>
                  </view>
                </view>
                <view class="conversation-prompt-group">
                  <text class="conversation-prompt-label">通用对话</text>
                  <view class="conversation-prompt-list">
                    <button class="conversation-prompt-chip" @click="useSuggestion('生成可排产工单建议')">生成可排产工单建议</button>
                    <button class="conversation-prompt-chip" @click="useSuggestion('打开产能占位分析')">打开产能占位分析</button>
                  </view>
                </view>
              </view>
            </view>
            <view v-if="false" class="composer-card new-chat-inline-composer">
              <view class="quick-action-row">
                <button class="quick-action-btn" @click="openWorkOrderPicker">
                  <uni-icons type="search" size="15" color="#334155" />
                  <text>选择工单/设备</text>
                </button>
                <button class="quick-action-btn" @click="openGanttView()">
                  <uni-icons type="list" size="15" color="#334155" />
                  <text>查看甘特图</text>
                </button>
                <button class="quick-action-btn" @click="openMachineSchedule()">
                  <uni-icons type="monitor" size="15" color="#334155" />
                  <text>查看机台排程</text>
                </button>
                <button class="quick-action-btn" @click="togglePlannerTools">
                  <uni-icons type="more-filled" size="15" color="#334155" />
                  <text>排产工具</text>
                </button>
              </view>
              <textarea v-model="inputText" class="home-input" auto-height :focus="composerFocused" placeholder="可直接上传模具 ZIP 或核算清单，导入/预览结果会在会话卡片里显示，也可以输入排产侧问题..." />
              <view v-if="selectedUploadFileLabel" class="file-chip">
                <uni-icons type="paperclip" size="16" color="#64748b" />
                <text>{{ selectedUploadFileLabel }}</text>
                <button @click="clearSelectedUploadFiles"><uni-icons type="closeempty" size="16" color="#64748b" /></button>
              </view>
              <view class="composer-footer">
                <view class="sheet-toggle">
                  <button :class="uploadType === 'moldZip' ? 'active' : ''" @click="changeUploadType('moldZip')">模具 ZIP</button>
                  <button :class="uploadType === 'costSheet' ? 'active' : ''" @click="changeUploadType('costSheet')">核算清单</button>
                </view>
                <view v-if="uploadType === 'costSheet'" class="sheet-toggle cost-sheet-business-toggle">
                  <button
                    v-for="option in COST_SHEET_MOLD_BUSINESS_TYPES"
                    :key="option.value"
                    :class="costSheetMoldBusinessType === option.value ? 'active' : ''"
                    @click="changeCostSheetMoldBusinessType(option.value)"
                  >
                    {{ option.label }}
                  </button>
                </view>
                <button class="attach-btn" @click="chooseFile"><uni-icons type="paperclip" size="19" color="#334155" /></button>
                <button class="round-send" :disabled="!canSend" @click="sendMessage">
                  <uni-icons type="arrow-up" size="19" color="#ffffff" />
                </button>
              </view>
            </view>
          </view>

          <view v-if="loading && !messages.length" class="state-card">加载会话中...</view>
          <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
            <view class="avatar"><text>{{ message.role === 'user' ? '我' : 'AI' }}</text></view>
            <view :class="['bubble-wrap', messageHasWideCard(message) ? 'has-wide-card' : '']">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '排产人员' : (message.meta || '排产助手') }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
              </view>
              <view :class="['bubble', messageHasWideCard(message) ? 'has-wide-card' : '']">
                <view v-if="message.content" class="message-content">
                  <block v-for="(block, blockIndex) in messageContentBlocks(message.content)" :key="`message-block-${blockIndex}`">
                    <view v-if="block.type === 'bullet'" class="message-bullet">
                      <text class="bullet-dot">•</text>
                      <view class="message-inline">
                        <template v-for="(part, partIndex) in block.parts" :key="`message-part-${blockIndex}-${partIndex}`">
                          <text v-if="!part.href" :class="part.className">{{ part.text }}</text>
                          <text v-else class="message-link" @click="handleMessageLink(part.href)">{{ part.text }}</text>
                        </template>
                      </view>
                    </view>
                    <view v-else-if="block.type === 'heading'" class="message-heading">
                      <template v-for="(part, partIndex) in block.parts" :key="`message-part-${blockIndex}-${partIndex}`">
                        <text v-if="!part.href" :class="part.className">{{ part.text }}</text>
                        <text v-else class="message-link" @click="handleMessageLink(part.href)">{{ part.text }}</text>
                      </template>
                    </view>
                    <view v-else-if="block.type === 'divider'" class="message-divider" />
                    <view v-else class="message-paragraph">
                      <template v-for="(part, partIndex) in block.parts" :key="`message-part-${blockIndex}-${partIndex}`">
                        <text v-if="!part.href" :class="part.className">{{ part.text }}</text>
                        <text v-else class="message-link" @click="handleMessageLink(part.href)">{{ part.text }}</text>
                      </template>
                    </view>
                  </block>
                </view>
                <view v-if="message.moldZipImportProgress" :class="['mold-zip-progress-card', moldZipProgressStatusClass(message.moldZipImportProgress)]">
                  <view class="mold-zip-progress-head">
                    <view class="cost-sheet-preplan-icon">
                      <uni-icons type="folder-add" size="17" color="#2563eb" />
                    </view>
                    <view>
                      <text>{{ moldZipProgressTitle(message.moldZipImportProgress) }}</text>
                      <text>模具 ZIP 导入进度</text>
                    </view>
                    <text class="mold-zip-status">{{ moldZipStatusLabel(message.moldZipImportProgress) }}</text>
                  </view>
                  <view class="cost-sheet-progress-track mold-zip-progress-track">
                    <view :style="{ width: `${moldZipProgressPercent(message.moldZipImportProgress)}%` }" />
                  </view>
                  <view class="cost-sheet-progress-meta">
                    <text>{{ moldZipStageLabel(message.moldZipImportProgress) }}</text>
                    <text>{{ moldZipProgressPercentLabel(message.moldZipImportProgress) }}</text>
                  </view>
                  <view class="mold-zip-progress-grid">
                    <view v-for="item in moldZipProgressStats(message.moldZipImportProgress)" :key="item.label">
                      <text>{{ item.label }}</text>
                      <text>{{ item.value }}</text>
                    </view>
                  </view>
                  <view v-if="moldZipProgressError(message.moldZipImportProgress)" class="mold-zip-progress-error">
                    {{ moldZipProgressError(message.moldZipImportProgress) }}
                  </view>
                </view>
                <view v-if="message.costSheetPreview && !message.costSheetPreplanResult" class="cost-sheet-preplan-card">
                  <view class="cost-sheet-preplan-head">
                    <view class="cost-sheet-preplan-icon">
                      <uni-icons type="list" size="17" color="#2f7a68" />
                    </view>
                    <view>
                      <text>{{ message.costSheetPreview.fileName }}</text>
                      <text>核算清单预览</text>
                    </view>
                    <button class="cost-sheet-open-btn" @click="openCostSheetPreview(message.costSheetPreview)">预览查看</button>
                  </view>
                  <view v-if="costSheetPreviewStats(message.costSheetPreview).length" class="cost-sheet-preview-stat-row">
                    <text v-for="item in costSheetPreviewStats(message.costSheetPreview).slice(0, 3)" :key="item.label">{{ item.label }} {{ item.value }}</text>
                  </view>
                  <scroll-view v-if="costSheetCardColumns(message.costSheetPreview).length && costSheetCardRows(message.costSheetPreview).length" scroll-x class="cost-sheet-card-table-scroll">
                    <view class="cost-sheet-card-table" :style="{ minWidth: `${Math.max(costSheetCardColumns(message.costSheetPreview).length * 150, 620)}rpx` }">
                      <view class="cost-sheet-card-table-row head">
                        <text v-for="column in costSheetCardColumns(message.costSheetPreview)" :key="column.key">{{ column.label }}</text>
                      </view>
                      <view v-for="(row, rowIndex) in costSheetCardRows(message.costSheetPreview)" :key="`cost-sheet-row-${rowIndex}`" class="cost-sheet-card-table-row">
                        <text v-for="(column, columnIndex) in costSheetCardColumns(message.costSheetPreview)" :key="column.key">{{ costSheetCellText(costSheetRowCell(row, column, columnIndex)) }}</text>
                      </view>
                    </view>
                  </scroll-view>
                  <view v-else class="cost-sheet-preview-empty">暂未识别到可预览明细</view>
                  <text class="cost-sheet-preview-foot">{{ costSheetPreviewFootText(message.costSheetPreview) }}</text>
                  <view class="cost-sheet-card-actions">
                    <button @click="openCostSheetPreview(message.costSheetPreview)">提前零件委外</button>
                    <button class="primary" :disabled="costSheetLaunching || !costSheetCanLaunchPreplan(message.costSheetPreview)" @click="launchCostSheetAutoPreplan(message.costSheetPreview)">
                      {{ costSheetLaunching ? '启动中' : '自动预排产' }}
                    </button>
                  </view>
                </view>
                <view v-if="message.costSheetPreplanProgress" class="cost-sheet-progress-card">
                  <view class="cost-sheet-preplan-head">
                    <view class="cost-sheet-preplan-icon">
                      <uni-icons type="list" size="17" color="#2f7a68" />
                    </view>
                    <view>
                      <text>{{ costSheetPreplanFileName(message.costSheetPreplanProgress) }}</text>
                      <text>{{ costSheetProgressSubtitle(message.costSheetPreplanProgress) }}</text>
                    </view>
                  </view>
                  <view class="cost-sheet-progress-track">
                    <view :style="{ width: `${costSheetProgressPercent(message.costSheetPreplanProgress)}%` }" />
                  </view>
                  <view class="cost-sheet-progress-meta">
                    <text>{{ costSheetProgressStatus(message.costSheetPreplanProgress) }}</text>
                    <text>{{ costSheetProgressMeta(message.costSheetPreplanProgress) }}</text>
                  </view>
                </view>
                <view v-if="costSheetPreplanUsesReceiptLayout(message.costSheetPreplanResult)" class="cost-sheet-preplan-card cost-sheet-result-receipt-card">
                  <view class="cost-sheet-preplan-head">
                    <view class="cost-sheet-preplan-icon">
                      <uni-icons type="list" size="17" color="#2f7a68" />
                    </view>
                    <view>
                      <text>{{ costSheetPreplanFileName(message.costSheetPreplanResult) }}</text>
                      <text>预排产回执</text>
                    </view>
                  </view>
                  <view class="cost-sheet-result-overview">
                    <view class="cost-sheet-result-overview-main">
                      <view class="cost-sheet-result-overview-counts">
                        <text>{{ costSheetPreplanOverviewText(message.costSheetPreplanResult) }}</text>
                      </view>
                      <view v-if="costSheetPreplanWarningText(message.costSheetPreplanResult)" class="cost-sheet-result-warning">
                        <text class="cost-sheet-result-warning-label">风险</text>
                        <text>{{ costSheetPreplanWarningText(message.costSheetPreplanResult) }}</text>
                      </view>
                    </view>
                    <view class="cost-sheet-result-overview-meta">
                      <text>项目交期：{{ costSheetPreplanProjectDueDate(message.costSheetPreplanResult) || '未设置' }}</text>
                      <text>{{ costSheetPreplanGranularityLabel(message.costSheetPreplanResult) }}</text>
                    </view>
                  </view>
                  <view class="cost-sheet-result-receipt-list">
                    <view class="cost-sheet-result-receipt-row" @click="openPreplanDialog(costSheetPreplanReceiptDetailSection(message.costSheetPreplanResult))">
                      <text>预排产明细与处理详情</text>
                      <view>
                        <text>{{ costSheetPreplanGeneratedCount(message.costSheetPreplanResult) }} 个预排单</text>
                        <text>查看详情</text>
                      </view>
                    </view>
                    <view class="cost-sheet-result-receipt-row is-action" @click="openPreplanDialog(costSheetPreplanApprovalSection(message.costSheetPreplanResult))">
                      <text>确认委外与转正式排产</text>
                      <view>
                        <text>{{ costSheetPreplanGeneratedCount(message.costSheetPreplanResult) }} 个预排产工单</text>
                        <text>核对并确认</text>
                      </view>
                    </view>
                  </view>
                </view>
                <view v-else-if="message.costSheetPreplanResult" class="cost-sheet-preplan-card">
                  <view class="cost-sheet-preplan-head">
                    <view class="cost-sheet-preplan-icon">
                      <uni-icons type="list" size="17" color="#2f7a68" />
                    </view>
                    <view>
                      <text>{{ costSheetPreplanFileName(message.costSheetPreplanResult) }}</text>
                      <text>核算清单自动预排产结果</text>
                    </view>
                    <button v-if="message.costSheetPreview" class="cost-sheet-open-btn" @click="openCostSheetPreview(message.costSheetPreview)">打开大表</button>
                  </view>
                  <view v-if="message.costSheetPreview" class="cost-sheet-preview-summary" @click="openCostSheetPreview(message.costSheetPreview)">
                    <text>核算清单预览</text>
                    <text>{{ costSheetPreviewSummary(message.costSheetPreview) }}</text>
                    <uni-icons type="down" size="15" color="#64748b" />
                  </view>
                  <view class="cost-sheet-stat-grid">
                    <view v-for="stat in costSheetPreplanStats(message.costSheetPreplanResult)" :key="stat.label">
                      <text>{{ stat.value }}</text>
                      <text>{{ stat.label }}</text>
                    </view>
                  </view>
                  <view class="cost-sheet-preplan-context">
                    <text>实际求解：{{ costSheetPreplanSolverModeLabel(message.costSheetPreplanResult) }}</text>
                    <text v-if="costSheetPreplanSessionCount(message.costSheetPreplanResult)">预排会话：{{ costSheetPreplanSessionCount(message.costSheetPreplanResult) }} 个会话</text>
                  </view>
                  <view
                    v-if="costSheetPreplanDetailSection(message.costSheetPreplanResult).rows.length"
                    class="cost-sheet-section cost-sheet-preplan-detail-summary"
                    @click="openPreplanDialog(costSheetPreplanDetailSection(message.costSheetPreplanResult))"
                  >
                    <view class="cost-sheet-section-head">
                      <text>预排产明细</text>
                      <view>
                        <text>{{ costSheetPreplanDetailSection(message.costSheetPreplanResult).count }} 个</text>
                        <text>打开弹窗</text>
                      </view>
                    </view>
                  </view>
                  <view v-if="costSheetPreplanReceipt(message.costSheetPreplanResult)" class="cost-sheet-operation-details">
                    <view class="cost-sheet-operation-summary" @click="togglePreplanReceipt(messageKey(message, index))">
                      <text>工序级预排结果回执</text>
                      <view>
                        <text>{{ costSheetPreplanOccupationCount(message.costSheetPreplanResult) }} 道占用 · {{ costSheetPreplanAffectedOrderCount(message.costSheetPreplanResult) }} 张受影响工单</text>
                        <uni-icons :type="isPreplanReceiptExpanded(messageKey(message, index)) ? 'up' : 'down'" size="15" color="#64748b" />
                      </view>
                    </view>
                    <view v-if="isPreplanReceiptExpanded(messageKey(message, index))" class="cost-sheet-operation-list">
                      <text v-if="costSheetPreplanReceipt(message.costSheetPreplanResult).message" class="cost-sheet-operation-empty">{{ costSheetPreplanReceipt(message.costSheetPreplanResult).message }}</text>
                      <view v-for="group in costSheetPreplanReceiptMoldGroups(message.costSheetPreplanResult)" :key="`${messageKey(message, index)}-${group.key}`" class="cost-sheet-operation-group">
                        <view class="cost-sheet-operation-group-summary" @click="togglePreplanReceipt(`${messageKey(message, index)}-${group.key}`)">
                          <text>模具号：{{ group.moldNo }}</text>
                          <view>
                            <text>{{ group.rows.length }} 道工序 · {{ group.workOrderCount }} 张工单</text>
                            <uni-icons :type="isPreplanReceiptExpanded(`${messageKey(message, index)}-${group.key}`) ? 'up' : 'down'" size="15" color="#64748b" />
                          </view>
                        </view>
                        <view v-if="isPreplanReceiptExpanded(`${messageKey(message, index)}-${group.key}`)" class="cost-sheet-operation-rows">
                          <view v-for="(row, receiptIndex) in group.rows" :key="`${group.key}-${receiptIndex}`" class="cost-sheet-operation-row">
                            <text>预排单：{{ firstText(row.workOrderNo, row.work_order_no, '-') }} · 工序：{{ costSheetPreplanReceiptOperationLabel(row) }}</text>
                            <text>设备：{{ firstText(row.equipmentId, row.equipment_id, '未分配设备') }}<text v-if="row.productionLineId || row.production_line_id"> · 产线：{{ firstText(row.productionLineId, row.production_line_id) }}</text></text>
                            <text>时间：{{ formatPreplanDateTimeText(firstText(row.startTime, row.start_time)) }} ~ {{ formatPreplanDateTimeText(firstText(row.endTime, row.end_time)) }}<text v-if="row.occupationResult || row.occupation_result"> · {{ costSheetPreplanReceiptResultLabel(row) }}</text></text>
                          </view>
                        </view>
                      </view>
                      <view class="cost-sheet-operation-group cost-sheet-operation-affected">
                        <view class="cost-sheet-operation-group-summary" @click="togglePreplanReceipt(`${messageKey(message, index)}-affected`)">
                          <text>受影响的模具工单</text>
                          <view>
                            <text>{{ costSheetPreplanAffectedOrderCount(message.costSheetPreplanResult) }} 张</text>
                            <uni-icons :type="isPreplanReceiptExpanded(`${messageKey(message, index)}-affected`) ? 'up' : 'down'" size="15" color="#64748b" />
                          </view>
                        </view>
                        <view v-if="isPreplanReceiptExpanded(`${messageKey(message, index)}-affected`)" class="cost-sheet-operation-rows">
                          <view v-for="(row, receiptIndex) in costSheetPreplanReceiptAffectedRows(message.costSheetPreplanResult)" :key="`affected-${receiptIndex}`" class="cost-sheet-operation-row">
                            <text>工单：{{ firstText(row.workOrderNo, row.work_order_no, '-') }} · 模具：{{ firstText(row.moldNo, row.mold_no, '-') }}</text>
                            <text>影响：{{ row.deliveryAffected === true ? '影响交期' : '工序顺延' }} · 顺延 {{ numberValue(row.delayMinutes ?? row.delay_minutes, 0) }} 分钟</text>
                            <text>调整后：{{ formatPreplanDateTimeText(firstText(row.adjustedStartTime, row.adjusted_start_time)) }} ~ {{ formatPreplanDateTimeText(firstText(row.adjustedEndTime, row.adjusted_end_time)) }}</text>
                          </view>
                          <text v-if="!costSheetPreplanReceiptAffectedRows(message.costSheetPreplanResult).length" class="cost-sheet-operation-empty">本次预排未挤占或顺延其他模具工单</text>
                        </view>
                      </view>
                      <text v-if="!costSheetPreplanReceiptMoldGroups(message.costSheetPreplanResult).length" class="cost-sheet-operation-empty">暂无工序资源占用结果</text>
                      <view class="cost-sheet-operation-dialog-link" @click="openPreplanDialog(costSheetPreplanReceiptSection(message.costSheetPreplanResult))">打开弹窗查看全部明细</view>
                    </view>
                  </view>
                  <view v-if="costSheetPreformalSuggestionResult(message.costSheetPreplanResult)" class="cost-sheet-preformal-suggestions">
                    <view class="cost-sheet-preformal-head">
                      <view>
                        <text>转正式前资源建议</text>
                        <text>{{ costSheetPreformalSuggestionStatus(message.costSheetPreplanResult) }}</text>
                      </view>
                      <text>{{ costSheetPreformalSuggestionStageLabel(message.costSheetPreplanResult) }}</text>
                    </view>
                    <view class="cost-sheet-preformal-counts">
                      <text>设备建议 {{ costSheetPreformalSuggestionCount(message.costSheetPreplanResult, 'equipmentSuggestionCount') }}</text>
                      <text>自动排班 {{ costSheetPreformalSuggestionCount(message.costSheetPreplanResult, 'autoScheduledPersonnelCount') }}</text>
                      <text>人员建议 {{ costSheetPreformalSuggestionCount(message.costSheetPreplanResult, 'personnelSuggestionCount') }}</text>
                      <text>委外建议 {{ costSheetPreformalSuggestionCount(message.costSheetPreplanResult, 'outsourceSuggestionCount') }}</text>
                    </view>
                    <view v-if="costSheetPreformalSuggestionDetails(message.costSheetPreplanResult).length" class="cost-sheet-preformal-details">
                      <text v-for="(item, detailIndex) in costSheetPreformalSuggestionDetails(message.costSheetPreplanResult).slice(0, 8)" :key="`preformal-detail-${detailIndex}`">
                        {{ firstText(item.preplanNo, item.preplan_no, item.partNo, item.part_no, item.resourceId, item.resource_id, '预排工序') }}：{{ firstText(item.reason, item.operationName, item.operation_name, '请在排产人员待办中确认处理') }}
                      </text>
                    </view>
                  </view>
                  <view class="cost-sheet-section-list">
                    <view
                      v-for="section in costSheetPreplanSecondarySections(message.costSheetPreplanResult)"
                      :key="section.title"
                      class="cost-sheet-section"
                      @click="openPreplanDialog(section)"
                    >
                      <view class="cost-sheet-section-head">
                        <text>{{ section.title }}</text>
                        <view>
                          <text>{{ section.count }} 个</text>
                          <text>{{ section.actionText }}</text>
                        </view>
                      </view>
                    </view>
                  </view>
                </view>
                <view v-if="message.widgets.length" class="widget-stack">
                  <view v-for="(widget, widgetIndex) in message.widgets" :key="`${messageKey(message, index)}-${widgetIndex}`" class="ai-result-card">
                    <view class="ai-result-head">
                      <view>
                        <text class="ai-result-title">{{ widgetTitle(widget) }}</text>
                        <text v-if="widgetSubtitle(widget)" class="ai-result-subtitle">{{ widgetSubtitle(widget) }}</text>
                      </view>
                      <text v-if="widgetBadge(widget)" class="ai-result-badge">{{ widgetBadge(widget) }}</text>
                    </view>
                    <text v-if="widgetMessage(widget)" class="ai-result-message">{{ widgetMessage(widget) }}</text>
                    <view v-if="widgetStats(widget).length" class="widget-stat-grid">
                      <view v-for="stat in widgetStats(widget)" :key="stat.label">
                        <text>{{ stat.value }}</text>
                        <text>{{ stat.label }}</text>
                      </view>
                    </view>
                    <view v-if="widgetSections(widget).length" class="widget-section-list">
                      <view v-for="section in widgetSections(widget)" :key="section.title" class="widget-section">
                        <view class="widget-section-title">
                          <text>{{ section.title }}</text>
                          <text>{{ section.rows.length }} 条</text>
                        </view>
                        <view v-for="(row, rowIndex) in section.rows.slice(0, 3)" :key="`widget-row-${rowIndex}`" class="widget-row">
                          <text>{{ widgetRowTitle(row) }}</text>
                          <text>{{ widgetRowSubtitle(row) }}</text>
                        </view>
                      </view>
                    </view>
                    <view v-if="widgetActions(widget).length" class="widget-action-row">
                      <button v-for="action in widgetActions(widget)" :key="action.label" @click="handleWidgetAction(action)">{{ action.label }}</button>
                    </view>
                  </view>
                </view>
                <view v-if="message.uiActions.length" class="message-action-block">
                  <button v-if="isSchedulingViewOpenAction(message.uiActions[0]) && message.uiActions.length === 1" class="message-primary-button" @click="handlePrimaryUiAction(message.uiActions[0])">
                    {{ message.uiActions[0].label }}
                  </button>
                  <view v-else :class="['agent-primary-action', isQuoteInquiryAction(message.uiActions[0]) ? 'is-inquiry-link' : '', isCostSheetDirectorySelectorOpenAction(message.uiActions[0]) ? 'is-directory-action' : '']" @click="handlePrimaryUiAction(message.uiActions[0])">
                    <view>
                      <view class="agent-primary-icon"><uni-icons type="list" size="16" :color="isCostSheetDirectorySelectorOpenAction(message.uiActions[0]) ? '#2f7a68' : '#334155'" /></view>
                      <view class="agent-primary-copy">
                        <view v-if="isCostSheetDirectorySelectorOpenAction(message.uiActions[0])" class="directory-action-kicker">
                          <text>排产目录监测</text>
                          <text>待选择</text>
                        </view>
                        <text class="agent-primary-label">{{ uiActionDisplayLabel(message.uiActions[0]) }}</text>
                        <text class="agent-primary-subtitle">{{ uiActionDisplaySubtitle(message.uiActions[0]) }}</text>
                      </view>
                      <view v-if="isCostSheetDirectorySelectorOpenAction(message.uiActions[0])" class="directory-action-arrow">
                        <uni-icons type="right" size="15" color="#2f7a68" />
                      </view>
                      <uni-icons v-else-if="isQuoteInquiryAction(message.uiActions[0])" type="right" size="14" color="#64748b" />
                    </view>
                    <view v-if="isCostSheetDirectorySelectorOpenAction(message.uiActions[0])" class="directory-action-footer">
                      <text>选择目录并开始处理</text>
                      <uni-icons type="arrow-right" size="13" color="#648078" />
                    </view>
                  </view>
                  <view v-if="message.uiActions.length > 1" class="message-suggestion-title">
                    <uni-icons type="list" size="14" color="#94a3b8" />
                    <text>下一步建议</text>
                  </view>
                  <view v-if="message.uiActions.length > 1" class="message-action-row">
                    <button v-for="action in message.uiActions.slice(1)" :key="action.label" @click="handleWidgetAction(action, 'suggestion')">{{ action.label }}</button>
                  </view>
                </view>
              </view>
            </view>
          </view>
          <view v-if="sending && !uploadSubmitting && messages.length" class="message-row is-assistant">
            <view class="avatar"><text>AI</text></view>
            <view class="bubble-wrap">
              <view class="message-meta"><text>排产助手</text><text>正在思考</text></view>
              <view class="bubble typing-bubble"><view class="typing-dots"><view /><view /><view /></view></view>
            </view>
          </view>
          <view id="message-bottom" class="bottom-anchor" />
        </view>
      </view>
    </scroll-view>

    <view v-if="currentMode === 'chat'" class="input-bar">
      <view class="history-composer">
        <view class="quick-action-row input-quick-actions">
          <button class="quick-action-btn" @click="openWorkOrderPicker">
            <uni-icons type="search" size="15" color="#334155" />
            <text>选择工单/设备</text>
          </button>
          <button class="quick-action-btn" @click="openGanttView()">
            <uni-icons type="list" size="15" color="#334155" />
            <text>查看甘特图</text>
          </button>
          <button class="quick-action-btn" @click="openMachineSchedule()">
            <uni-icons type="monitor" size="15" color="#334155" />
            <text>查看机台排程</text>
          </button>
          <button class="quick-action-btn" @click="togglePlannerTools">
            <uni-icons type="more-filled" size="15" color="#334155" />
            <text>排产工具</text>
          </button>
        </view>
        <textarea v-model="inputText" class="message-input" auto-height :focus="composerFocused" placeholder="输入排产人员相关问题..." @focus="onComposerFocus" @blur="onComposerBlur" />
        <view v-if="selectedUploadFileLabel" class="file-chip">
          <uni-icons type="paperclip" size="16" color="#64748b" />
          <text>{{ selectedUploadFileLabel }}</text>
          <button @click="clearSelectedUploadFiles"><uni-icons type="closeempty" size="16" color="#64748b" /></button>
        </view>
        <view class="composer-footer">
          <view class="sheet-toggle">
            <button :class="uploadType === 'moldZip' ? 'active' : ''" @click="changeUploadType('moldZip')">模具 ZIP</button>
            <button :class="uploadType === 'costSheet' ? 'active' : ''" @click="changeUploadType('costSheet')">核算清单</button>
          </view>
          <view v-if="uploadType === 'costSheet'" class="sheet-toggle cost-sheet-business-toggle">
            <button
              v-for="option in COST_SHEET_MOLD_BUSINESS_TYPES"
              :key="option.value"
              :class="costSheetMoldBusinessType === option.value ? 'active' : ''"
              @click="changeCostSheetMoldBusinessType(option.value)"
            >
              {{ option.label }}
            </button>
          </view>
          <button class="attach-btn" @click="chooseFile"><uni-icons type="paperclip" size="19" color="#334155" /></button>
          <button class="round-send" :disabled="!canSend" @click="sendMessage">
            <uni-icons type="arrow-up" size="19" color="#ffffff" />
          </button>
        </view>
      </view>
    </view>

    <uni-popup ref="plannerToolsDialog" type="center" background-color="transparent" @change="plannerToolsOpen = $event.show">
      <view class="planner-tools-popover">
        <view class="planner-tools-head">
          <view><text>排产工具</text><text>排产人员</text></view>
          <button @click="closePlannerTools"><image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" /></button>
        </view>
        <scroll-view scroll-y class="planner-tools-scroll" :show-scrollbar="true">
          <view class="planner-tools-grid">
            <view v-for="group in plannerToolGroups" :key="group.title" class="planner-tool-group">
              <text class="planner-tool-group-title">{{ group.title }}</text>
              <button v-for="tool in group.tools" :key="tool.key" class="planner-tool-item" @click="runPlannerTool(tool)">
                <view class="planner-tool-icon"><uni-icons :type="tool.icon" size="17" color="#2f7a68" /></view>
                <view><text>{{ tool.label }}</text><text>{{ tool.description }}</text></view>
              </button>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="workOrderPickerPopup" type="center" background-color="transparent">
      <view class="planner-picker-dialog">
        <view class="planner-picker-head">
          <view>
            <text>排产工具</text>
            <text>选择工单/设备</text>
          </view>
          <button class="modal-close" @click="closeWorkOrderPicker"><image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" /></button>
          </view>
          <view class="planner-picker-body">
          <view class="planner-picker-left">
            <view v-if="hasPickerSelection" class="picker-context">
              <text>已带入：{{ pickerSelectionSummary }}</text>
              <button @click="clearPickerSelection"><uni-icons type="closeempty" size="16" color="#64748b" /></button>
            </view>
            <view class="planner-picker-tabs">
              <button :class="pickerMode === 'workOrder' ? 'active' : ''" @click="switchPickerMode('workOrder')">工单</button>
              <button :class="pickerMode === 'device' ? 'active' : ''" @click="switchPickerMode('device')">机台</button>
            </view>
            <view class="picker-search">
              <uni-icons type="search" size="17" color="#64748b" />
              <input v-model="pickerSearch" confirm-type="search" placeholder="搜索工单 / 模具 / 零件 / 设备" @confirm="searchPickerItems" />
              <button v-if="pickerSearch" @click="clearPickerSearch"><uni-icons type="closeempty" size="18" color="#94a3b8" /></button>
                <button v-else class="app-refresh-button" :disabled="orderLoading" @click="searchPickerItems"><uni-icons type="reload" size="18" color="#64748b" /><text>刷新</text></button>
            </view>
            <view class="picker-list-head">
              <text>{{ pickerMode === 'workOrder' ? '工单候选' : '机台候选' }}</text>
              <text>{{ (pickerMode === 'workOrder' ? pickerOrderRows : pickerDeviceRows).length }} 项</text>
            </view>
            <scroll-view scroll-y class="picker-list">
              <view v-if="orderLoading" class="picker-state">正在加载候选项...</view>
              <view v-else-if="orderError" class="picker-state picker-state-error">
                <text>{{ orderError }}</text>
                <button @click="searchPickerItems">重新加载</button>
              </view>
              <view v-else-if="pickerMode === 'workOrder' && !pickerOrderRows.length" class="picker-state">暂无匹配工单。</view>
              <view v-else-if="pickerMode === 'device' && !pickerDeviceRows.length" class="picker-state">暂无匹配设备。</view>
              <button
                v-for="item in pickerMode === 'workOrder' ? pickerOrderRows : pickerDeviceRows"
                :key="pickerItemKey(item)"
                :class="['picker-item', isPickerItemSelected(item) ? 'active' : '']"
                @click="selectPickerItem(item)"
              >
                <view class="picker-item-indicator"><uni-icons :type="isPickerItemSelected(item) ? 'checkbox-filled' : 'circle'" size="16" :color="isPickerItemSelected(item) ? '#2f7a68' : '#94a3b8'" /></view>
                <view class="picker-item-copy">
                  <text>{{ pickerItemTitle(item) }}</text>
                  <text>{{ pickerItemSubtitle(item) }}</text>
                </view>
                <uni-icons type="right" size="15" :color="isPickerItemSelected(item) ? '#2f7a68' : '#64748b'" />
              </button>
            </scroll-view>
          </view>
          <view :class="['planner-picker-right', !hasPickerSelection ? 'is-empty' : '']">
            <view :class="['picker-current', hasPickerSelection ? 'has-selection' : '']">
              <view class="picker-current-copy">
                <text>当前选择</text>
                <text>{{ hasPickerSelection ? pickerSelectionSummary : '请先在左侧选择工单或设备。' }}</text>
              </view>
              <button v-if="hasPickerSelection" class="picker-current-insert" @click="insertPickerPrompt">
                <uni-icons type="compose" size="15" color="#2f7a68" />插入输入
              </button>
            </view>
            <view :class="['picker-detail-card', !hasPickerSelection ? 'is-empty' : '']">
              <view class="picker-detail-head">
                <text>{{ pickerMode === 'device' ? '关联工单' : '工单零件' }}</text>
                <text>{{ selectedPickerRows.length ? `${selectedPickerRows.length} 项` : '未选择' }}</text>
              </view>
              <scroll-view scroll-y class="picker-detail-list">
                <view v-if="!selectedPickerRows.length" class="picker-state">选择后会在这里展示对应明细。</view>
                <view v-else class="picker-detail-table-head">
                  <text>工单</text><text>模具</text><text>零件</text><text>数量</text><text>状态</text>
                </view>
                <view v-for="row in selectedPickerRows" :key="orderRowKey(row)" class="picker-detail-row">
                  <view class="picker-detail-cell"><text>工单</text><text>{{ displayValue(firstText(row.workOrder, row.work_order, row.orderNo, row.order_no, row.order)) }}</text></view>
                  <view class="picker-detail-cell"><text>模具</text><text>{{ displayValue(firstText(row.moldNo, row.mold_no, row.mold)) }}</text></view>
                  <view class="picker-detail-cell"><text>零件</text><text>{{ displayValue(firstText(row.partNo, row.part_no, row.partName, row.part_name, row.item)) }}</text></view>
                  <view class="picker-detail-cell"><text>数量</text><text>{{ displayValue(firstText(row.quantity, row.qty, row.count, row.planQty, row.plan_qty), '1') }}</text></view>
                  <view class="picker-detail-cell"><text>状态</text><text>{{ displayValue(firstText(row.statusName, row.status_name, row.status), '-') }}</text></view>
                </view>
              </scroll-view>
            </view>
            <view class="picker-desktop-actions">
              <button :disabled="!hasPickerSelection" @click="openPickerGantt">
                <view class="picker-desktop-action-icon"><uni-icons type="bars" size="19" color="#2f7a68" /></view>
                <view><text>甘特图</text><text>按当前工单、模具或零件上下文筛选</text></view>
                <text class="picker-open-label">打开</text>
              </button>
              <button :disabled="!hasPickerSelection" @click="openPickerMachine">
                <view class="picker-desktop-action-icon"><uni-icons type="settings" size="19" color="#2f7a68" /></view>
                <view><text>机台排程</text><text>按当前设备或工单查看排程</text></view>
                <text class="picker-open-label">打开</text>
              </button>
            </view>
            <view class="picker-action-grid">
              <button :disabled="!hasPickerSelection" @click="insertPickerPrompt"><uni-icons type="compose" size="16" color="currentColor" />插入到输入</button>
              <button :disabled="!hasPickerSelection" @click="openPickerGantt"><uni-icons type="bars" size="16" color="currentColor" />打开甘特图</button>
              <button :disabled="!hasPickerSelection" @click="openPickerMachine"><uni-icons type="settings" size="16" color="currentColor" />打开机台排程</button>
            </view>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="ganttDialog" type="center" background-color="transparent">
      <view class="gantt-dialog">
        <view class="gantt-dialog-head">
          <text>甘特图</text>
          <button @click="closeGanttView"><image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" /></button>
        </view>
        <view class="gantt-dialog-tabs">
          <button class="wide active">排产甘特图</button>
          <button>二维图</button>
          <button class="active">甘特图</button>
          <view class="gantt-dialog-filters">
            <picker class="gantt-filter-picker" mode="selector" :range="ganttProjectPickerOptions" :value="ganttProjectPickerIndex" @change="onGanttProjectChange">
              <view :class="['gantt-filter-select', !ganttProject ? 'placeholder' : '']">
                <text>{{ ganttProject || '项目' }}</text>
                <uni-icons type="down" size="12" color="#64748b" />
              </view>
            </picker>
            <picker class="gantt-filter-picker" mode="selector" :range="ganttMoldPickerOptions" :value="ganttMoldPickerIndex" :disabled="!ganttMoldPickerOptions.length" @change="onGanttMoldChange">
              <view :class="['gantt-filter-select', !ganttMold ? 'placeholder' : '', !ganttMoldPickerOptions.length ? 'disabled' : '']">
                <text>{{ ganttMold || '模具' }}</text>
                <uni-icons type="down" size="12" color="#64748b" />
              </view>
            </picker>
            <view class="gantt-part-filter">
              <button class="gantt-filter-select gantt-part-trigger" :class="!ganttSelectedParts.length ? 'placeholder' : ''" :disabled="!ganttPartOptions.length" @click="toggleGanttPartFilter">
                <text>{{ ganttPartFilterLabel }}</text>
                <uni-icons type="down" size="12" color="#64748b" />
              </button>
            </view>
            <button class="gantt-filter-refresh app-refresh-button" :disabled="ganttLoading || ganttBarsLoading" @click="reloadGanttView">
              <uni-icons type="refreshempty" size="15" color="#0f172a" />
              <text>刷新</text>
            </button>
          </view>
        </view>
        <view class="gantt-dialog-body">
          <view class="gantt-dialog-toolbar">
            <view>
              <text>甘特图</text>
              <text>{{ ganttScopeText }}</text>
            </view>
            <view class="gantt-scale-control">
              <text>刻度</text>
              <view class="gantt-scale-stepper">
                <button :disabled="ganttScaleValue <= 1" @click="changeGanttScale(-1)">-</button>
                <text>{{ ganttScaleValue }}</text>
                <button @click="changeGanttScale(1)">+</button>
              </view>
              <view class="gantt-scale-units">
                <button :class="ganttScaleUnit === 'hour' ? 'active' : ''" @click="setGanttScaleUnit('hour')">小时</button>
                <button :class="ganttScaleUnit === 'day' ? 'active' : ''" @click="setGanttScaleUnit('day')">天</button>
                <button :class="ganttScaleUnit === 'week' ? 'active' : ''" @click="setGanttScaleUnit('week')">周</button>
              </view>
              <text class="readonly-chip">只读查看</text>
            </view>
          </view>
          <view v-if="ganttLoading || ganttBarsLoading" class="gantt-empty">
            <uni-icons type="spinner-cycle" size="30" color="#2563eb" />
            <text>正在加载甘特图...</text>
          </view>
          <view v-else-if="!ganttChartRows.length" class="gantt-empty">
            <uni-icons type="list" size="34" color="#cbd5e1" />
            <text>{{ ganttSelectedParts.length ? '当前范围暂无排产数据' : '请选择零件查看甘特图' }}</text>
          </view>
          <scroll-view
            v-else
            scroll-x
            scroll-y
            class="gantt-chart-scroll"
            enhanced
            show-scrollbar
          >
            <view
              class="gantt-chart-table"
              :style="{
                '--gantt-timeline-width': `${ganttTimelineWidth}rpx`,
                '--gantt-mobile-timeline-width': `${ganttMobileTimelineWidth}rpx`
              }"
            >
              <view class="gantt-chart-head">
                <text>工序名称</text>
                <view class="gantt-time-head">
                  <text
                    v-for="label in ganttTimelineLabels"
                    :key="label.key"
                    class="gantt-time-label"
                    :style="{ left: `${label.left}%`, width: `${label.width}%` }"
                  >{{ label.text }}</text>
                </view>
              </view>
              <view class="gantt-section-row">
                <text>{{ ganttSectionTitle }}</text>
                <text>{{ ganttSectionTitle }}</text>
              </view>
              <view v-for="row in ganttChartRows" :key="row.key" class="gantt-chart-row">
                <view class="gantt-operation-cell">
                  <text>{{ row.startText }}</text>
                  <text>{{ row.operation }}</text>
                  <text v-if="row.resource" class="gantt-resource-chip">{{ row.resource }}</text>
                </view>
                <view class="gantt-timeline-cell">
                  <view
                    v-for="label in ganttTimelineLabels"
                    :key="`${row.key}-${label.key}`"
                    class="gantt-time-gridline"
                    :style="{ left: `${label.left}%` }"
                  />
                  <view
                    class="gantt-time-bar"
                    :class="row.barClass"
                    :style="{ left: `${row.left}%`, width: `${row.width}%`, background: row.barColor }"
                    :title="ganttRowTooltip(row)"
                    @click.stop="showGanttRowInfo(row)"
                  />
                </view>
              </view>
            </view>
          </scroll-view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="ganttPartPickerDialog" type="bottom" background-color="#ffffff" @change="onGanttPartPickerChange">
      <view class="gantt-part-picker-panel">
        <view class="gantt-part-picker-head">
          <button @click="closeGanttPartPicker">取消</button>
          <view>
            <text>选择零件</text>
            <text>{{ ganttPartDraftParts.length ? `已选 ${ganttPartDraftParts.length} 个` : '可多选' }}</text>
          </view>
          <button class="primary" @click="applyGanttPartPicker">完成</button>
        </view>
        <view class="gantt-part-picker-tools">
          <text>{{ ganttMold ? `模具 ${ganttMold}` : '全部模具' }}</text>
          <button :disabled="!ganttPartDraftParts.length" @click="clearGanttDraftParts">清空</button>
        </view>
        <scroll-view scroll-y class="gantt-part-picker-list">
          <button v-for="part in ganttPartOptions" :key="part" :class="isGanttDraftPartSelected(part) ? 'selected' : ''" @click="toggleGanttDraftPart(part)">
            <text class="gantt-part-check">{{ isGanttDraftPartSelected(part) ? '✓' : '' }}</text>
            <text>{{ formatGanttSelectedPart(part) }}</text>
          </button>
          <view v-if="!ganttPartOptions.length" class="gantt-part-filter-empty">当前范围暂无零件</view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="ganttInfoDialog" type="center" background-color="transparent">
      <view v-if="ganttActiveRow" class="gantt-info-dialog">
        <view class="gantt-info-head">
          <view>
            <text>工序详情</text>
            <text>{{ ganttActiveRow.operation }}</text>
          </view>
          <button @click="closeGanttRowInfo"><image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" /></button>
        </view>
        <scroll-view scroll-y class="gantt-info-body">
          <view class="gantt-info-grid">
            <view><text>来源</text><text>{{ ganttActiveRow.source }}</text></view>
            <view><text>状态</text><text>{{ ganttActiveRow.status }}</text></view>
            <view><text>机台</text><text>{{ ganttActiveRow.resource || '-' }}</text></view>
            <view><text>工时</text><text>{{ ganttActiveRow.duration }}</text></view>
            <view class="wide"><text>开始时间</text><text>{{ ganttActiveRow.startText }}</text></view>
            <view class="wide"><text>结束时间</text><text>{{ ganttActiveRow.endText }}</text></view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="machineScheduleDialog" type="center" background-color="transparent">
      <view class="machine-schedule-dialog">
        <view class="machine-schedule-head">
          <text>机台排程</text>
          <button @click="closeMachineSchedule"><image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" /></button>
        </view>
        <view class="machine-schedule-toolbar">
          <button v-if="machineFocusSnapshot" class="machine-back-btn" @click="returnMachineTaskContext">返回</button>
          <view class="machine-search">
            <uni-icons type="search" size="16" color="#64748b" />
            <input v-model="machineSearch" confirm-type="search" placeholder="搜索模具号 / 零件 / 任务号" @confirm="reloadMachineSchedule(true)" />
          </view>
          <button class="machine-search-btn" :disabled="machineLoading" @click="reloadMachineSchedule(true)">
            <uni-icons type="search" size="15" color="currentColor" />
            <text>搜索</text>
          </button>
          <view class="machine-scale-tabs">
            <button v-for="item in machineScaleOptions" :key="item.value" :class="machineScale === item.value ? 'active' : ''" @click="changeMachineScale(item.value)">{{ item.label }}</button>
          </view>
          <picker class="machine-date-picker" mode="date" :value="machineDateFrom" @change="changeMachineDateFrom">
            <view class="machine-date-input">{{ machineDateFrom }}</view>
          </picker>
          <text class="machine-date-separator">至</text>
          <picker class="machine-date-picker" mode="date" :value="machineDateTo" @change="changeMachineDateTo">
            <view class="machine-date-input">{{ machineDateTo }}</view>
          </picker>
          <view v-if="machineLoadRate > 0" class="machine-load-chip">
            <text>负荷率:</text><text :class="machineLoadRate > 80 ? 'high' : 'ok'">{{ machineLoadRate }}%</text>
          </view>
          <button v-if="machineFocusedContext.order || machineFocusedContext.resource" class="machine-context-chip" @click="clearMachineTaskContext">
            <text>筛选:</text><text>{{ machineFocusedContextLabel }}</text>
            <uni-icons type="closeempty" size="13" color="#2563eb" />
          </button>
          <text class="readonly-chip">只读查看</text>
          <button class="machine-reload app-refresh-button" :disabled="machineLoading" @click="reloadMachineSchedule"><uni-icons type="reload" size="16" color="#334155" /><text>刷新</text></button>
          <view class="machine-pager">
            <button :disabled="machineLoading || machinePage <= 1" @click="changeMachinePage(machinePage - 1)"><uni-icons type="left" size="13" color="#64748b" /></button>
            <text>{{ machinePage }}</text>
            <button :disabled="machineLoading || machinePage >= machinePageTotal" @click="changeMachinePage(machinePage + 1)"><uni-icons type="right" size="13" color="#64748b" /></button>
            <picker mode="selector" :range="machinePageSizeLabels" :value="machinePageSizeIndex" @change="changeMachinePageSize">
              <view>{{ machinePageSize }} / page</view>
            </picker>
          </view>
        </view>
        <view class="machine-schedule-body">
          <view class="machine-task-panel">
            <view class="machine-panel-title">
              <text>机台任务明细</text>
              <view>
                <text>{{ machineScheduleRows.length }} 台</text>
                <button @click="toggleAllMachineGroups">{{ machineAllExpanded ? '收起全部 ▲' : '展开全部 ▼' }}</button>
              </view>
            </view>
            <scroll-view scroll-y class="machine-list-scroll">
              <view v-if="machineLoading" class="machine-empty"><text>正在加载机台排程...</text></view>
              <view v-else-if="machineError" class="machine-empty error"><text>{{ machineError }}</text><button @click="reloadMachineSchedule">重新加载</button></view>
              <view v-else-if="!machineScheduleRows.length" class="machine-empty"><uni-icons type="info" size="34" color="#cbd5e1" /><text>暂无数据</text></view>
              <view v-for="machine in machineScheduleRows" :key="machine.key" class="machine-list-group">
                <view class="machine-list-group-head" @click="toggleMachineGroup(machine.key)">
                  <text v-if="machine.tasks.length" class="machine-expand-symbol">{{ machine.expanded ? '▼' : '▶' }}</text>
                  <text v-else class="machine-expand-symbol ghost"></text>
                  <text class="machine-group-name">{{ machine.name }}</text>
                  <text v-if="machine.statusText" :class="machine.statusBlocked ? 'machine-status-chip blocked' : 'machine-status-chip'">{{ machine.statusText }}</text>
                  <text class="machine-group-count">{{ machine.tasks.length }}件 / {{ machineTaskHours(machine) }}h</text>
                </view>
                <view v-if="machine.expanded" class="machine-task-list">
                  <view v-for="task in machine.tasks" :key="task.key" :class="activeMachineTaskKey === task.key ? 'machine-task-row active' : 'machine-task-row'" @click="focusMachineTaskContext(machine, task)">
                    <view><text>{{ task.itemText }}</text><text>{{ task.processText }}</text></view>
                    <view><text>模具: {{ displayValue(task.moldCode) }}</text><text>项目: {{ displayValue(task.projectCode) }}</text></view>
                    <view><text>工单: {{ displayValue(task.reference) }}</text><text>数量: {{ displayValue(task.quantity) }}</text></view>
                    <view><text>工时: {{ displayValue(task.hoursText) }}</text><text>{{ task.statusText }}</text></view>
                    <text>{{ task.timeText }}</text>
                  </view>
                </view>
              </view>
            </scroll-view>
          </view>
          <scroll-view scroll-x scroll-y class="machine-timeline-scroll" :scroll-left="machineTimelineScrollLeft" scroll-with-animation>
            <view class="machine-timeline" :style="{ minWidth: `${machineTimelineMinWidth}rpx` }">
              <view class="machine-timeline-header">
                <view class="machine-timeline-label-head"></view>
                <view class="machine-timeline-header-track">
                  <view v-for="tick in machineTimeTicks" :key="tick.key" :class="tick.dayStart ? 'machine-time-tick day-start' : 'machine-time-tick'" :style="{ left: `${tick.left}rpx`, width: `${tick.width}rpx` }">
                    <text>{{ tick.text }}</text>
                  </view>
                  <view v-if="machineNowLineVisible" class="machine-now-line header" :style="machineNowLineStyle" />
                </view>
              </view>
              <view v-if="!machineLoading && !machineScheduleRows.length" class="machine-timeline-empty">暂无排程数据</view>
              <view v-for="row in machineTimelineRows" :key="row.key" :class="row.type === 'machine' ? 'machine-timeline-row machine-row' : 'machine-timeline-row task-row'">
                <text :class="row.type === 'task' ? 'task-label' : ''">{{ row.label }}</text>
                <view class="machine-timeline-track">
                  <view v-for="tick in machineTimeTicks" :key="`${row.key}-grid-${tick.key}`" :class="tick.dayStart ? 'machine-time-grid day-start' : 'machine-time-grid'" :style="{ left: `${tick.left}rpx` }" />
                  <view v-if="machineNowLineVisible" class="machine-now-line" :style="machineNowLineStyle" />
                  <view v-for="segment in machineRowSummarySegments(row)" :key="segment.key" :class="[segment.active ? 'machine-timeline-bar summary active' : 'machine-timeline-bar summary', segment.className]" :style="segment.style" @click.stop="openMachineTaskDetail(row.machine, segment.task)"></view>
                  <view v-if="machineTimelineTaskVisible(row) && machineTaskBarTotalWidth(row.task) > 0 && machineTaskBarTotalWidth(row.task) <= 90" class="machine-bar-time-label" :style="machineTaskLabelStyle(row.task)">
                    {{ machineCompactTaskTime(row.task) }}
                  </view>
                  <view v-for="segment in machineRowTaskSegments(row)" :key="segment.key" :class="[machineTimelineTaskActive(row) ? 'machine-timeline-bar active' : 'machine-timeline-bar', segment.className]" :style="segment.style" @click.stop="openMachineTaskDetail(row.machine, row.task)">
                    <text v-if="segment.showText">{{ machineCompactTaskTime(row.task) }}</text>
                  </view>
                </view>
              </view>
            </view>
          </scroll-view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="machineDetailDialog" type="center" background-color="transparent">
      <view class="machine-detail-dialog">
        <view class="machine-detail-head">
          <view>
            <text>零件详情</text>
            <text>{{ displayValue(machineDetailPartItem || machineDetailTaskItem || machineDetailTask.reference, '任务详情') }}</text>
          </view>
          <button @click="closeMachineTaskDetail"><image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" /></button>
        </view>
        <view v-if="machineDetailLoading" class="machine-detail-loading">
          <uni-icons type="spinner-cycle" size="30" color="#2563eb" />
          <text>详情加载中...</text>
        </view>
        <scroll-view v-else scroll-y class="machine-detail-body">
          <view class="machine-detail-section">
            <text class="machine-detail-title">工件信息</text>
            <view class="machine-detail-grid">
              <view><text>零件</text><text>{{ displayValue(machineDetailPartItem) }}</text></view>
              <view><text>零件说明</text><text>{{ displayValue(machineDetailPartDesc) }}</text></view>
              <view><text>模具</text><text>{{ displayValue(machineDetailMoldCode) }}</text></view>
              <view><text>项目</text><text>{{ displayValue(machineDetailProjectCode) }}</text></view>
              <view><text>分类</text><text>{{ displayValue(machineDetailPartCategory) }}</text></view>
              <view><text>计划类型</text><text>{{ displayValue(machineDetailPlanType) }}</text></view>
            </view>
          </view>

          <view class="machine-detail-section">
            <text class="machine-detail-title">当前工序</text>
            <view class="machine-detail-grid">
              <view><text>工单</text><text>{{ displayValue(machineDetailOrderCode) }}</text></view>
              <view><text>工序</text><text>{{ machineStageLabel(machineDetailProcessCode) }}</text></view>
              <view><text>当前工序面别</text><text>{{ displayValue(machineDetailFaceName) }}</text></view>
              <view><text>设备</text><text>{{ displayValue(machineDetailResourceName, '委外/未分配') }}</text></view>
              <view><text>设备说明</text><text>{{ displayValue(machineDetailResourceDesc) }}</text></view>
              <view><text>设备类型</text><text>{{ displayValue(machineDetailResourceCategory) }}</text></view>
              <view><text>所属车间</text><text>{{ displayValue(machineDetailResourceWorkshop) }}</text></view>
              <view><text>数量</text><text>{{ displayValue(machineDetailQuantity) }}</text></view>
              <view><text>工时</text><text>{{ formatMachineHours(machineDetailHours) || '-' }}</text></view>
              <view><text>状态</text><text>{{ machineDetailStatusText }}</text></view>
              <view><text>开始时间</text><text>{{ formatTime(machineDetailStartTime) || '-' }}</text></view>
              <view><text>结束时间</text><text>{{ formatTime(machineDetailEndTime) || '-' }}</text></view>
            </view>
          </view>

          <view class="machine-detail-section">
            <text class="machine-detail-title">所用设备</text>
            <view v-if="machineDetailResources.length" class="machine-detail-resource-list">
              <view v-for="resource in machineDetailResources" :key="resource.name || resource.resource || resource.id" class="machine-detail-resource">
                <text>{{ displayValue(resource.name || resource.resource) }}</text>
                <text>{{ [resource.workshop, resource.category].filter(Boolean).join(' / ') || '未维护设备信息' }}</text>
                <text v-if="resource.description">{{ resource.description }}</text>
              </view>
            </view>
            <view v-else class="machine-detail-empty">暂无设备信息</view>
          </view>

          <view class="machine-detail-section">
            <text class="machine-detail-title">工序设备清单</text>
            <view v-if="machineDetailOperations.length" class="machine-detail-operation-list">
              <view v-for="operation in machineDetailOperations" :key="`${operation.reference || operation.gongdan_id}-${operation.process_type}-${operation.resource || 'na'}`" class="machine-detail-operation">
                <view>
                  <text>{{ machineStageLabel(operation.process_type) }}</text>
                  <text>{{ displayValue(operation.resource || (operation.is_outsourced ? '委外' : '未分配')) }}</text>
                </view>
                <text>工单: {{ displayValue(operation.reference || operation.gongdan_id) }}</text>
                <text>面别: {{ displayValue(operation.face_name || operation.faceName) }}</text>
                <text>状态: {{ machineStatusText(operation.status) }}</text>
                <text>时间: {{ formatTime(operation.startdate) || '-' }} ~ {{ formatTime(operation.enddate) || '-' }}</text>
                <text>数量: {{ displayValue(operation.quantity) }} / 工时: {{ formatMachineHours(operation.hours) || '-' }}</text>
              </view>
            </view>
            <view v-else class="machine-detail-empty">暂无工序记录</view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="undoScheduleDialog" type="center" background-color="transparent">
      <view class="undo-schedule-dialog">
        <view class="undo-schedule-head">
          <view>
            <text>排产工具</text>
            <text>撤销排产</text>
          </view>
          <button :disabled="undoSaving" @click="closeUndoScheduleDialog"><image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" /></button>
        </view>
        <view class="undo-schedule-toolbar">
          <view class="undo-field">
            <text>工单号 / 零件 / 设备号</text>
            <input v-model="undoKeyword" confirm-type="search" placeholder="输入工单号、零件号/名称或设备号" @confirm="reloadUndoScheduleRows" />
          </view>
          <view class="undo-field">
            <text>撤销原因</text>
            <input v-model="undoReason" placeholder="说明为什么撤销" />
          </view>
          <button class="undo-reload-btn app-refresh-button" :disabled="undoLoading || undoSaving" @click="reloadUndoScheduleRows">
            <uni-icons type="refreshempty" size="15" color="#334155" />
            <text>刷新</text>
          </button>
        </view>
        <view v-if="undoError" class="undo-notice error">{{ undoError }}</view>
        <view v-if="undoNotice" class="undo-notice success">{{ undoNotice }}</view>
        <view v-if="undoGroups.some((group) => !group.canUndo)" class="undo-notice error">已开工或已完成的工序不可撤销，仅支持撤销已排未开工工序。</view>
        <view class="undo-schedule-body">
          <view class="undo-tree-title">
            <text>{{ undoLoading ? '正在加载...' : `已排工序 共 ${undoGroups.length} 项` }}</text>
            <text>{{ selectedUndoGroups.length ? `已选 ${selectedUndoGroups.length} 项` : '未选择' }}</text>
          </view>
          <scroll-view scroll-y class="undo-tree-scroll">
            <view v-if="undoLoading" class="undo-empty">正在加载可撤销排程...</view>
            <view v-else-if="!undoTree.length" class="undo-empty">暂无已排产明细</view>
            <view v-else>
            <view v-for="project in undoTree" :key="project.key" class="undo-tree-group level-project">
              <view class="undo-tree-row" @click="toggleUndoNode(project.key)">
                <uni-icons :type="isUndoNodeCollapsed(project.key) ? 'right' : 'down'" size="15" color="#64748b" />
                <text class="undo-tree-tag">项目</text>
                <text class="undo-tree-name">{{ project.name }}</text>
                <text class="undo-tree-count">{{ project.moldCount }} 个模具 · {{ project.operationCount }} 个工序</text>
              </view>
              <view v-if="!isUndoNodeCollapsed(project.key)" class="undo-tree-children">
                <view v-for="mold in project.children" :key="mold.key" class="undo-tree-group level-mold">
                  <view class="undo-tree-row" @click="toggleUndoNode(mold.key)">
                    <uni-icons :type="isUndoNodeCollapsed(mold.key) ? 'right' : 'down'" size="15" color="#64748b" />
                    <text class="undo-tree-tag mold">模具</text>
                    <text class="undo-tree-name">{{ mold.name }}</text>
                    <text class="undo-tree-count">{{ mold.orderCount }} 个工单 · {{ mold.operationCount }} 个工序</text>
                  </view>
                  <view v-if="!isUndoNodeCollapsed(mold.key)" class="undo-tree-children">
                    <view v-for="order in mold.children" :key="order.key" class="undo-tree-group level-order">
                      <view class="undo-tree-row" @click="toggleUndoNode(order.key)">
                        <uni-icons :type="isUndoNodeCollapsed(order.key) ? 'right' : 'down'" size="15" color="#64748b" />
                        <text class="undo-tree-tag order">工单</text>
                        <text class="undo-tree-name">{{ order.name }}</text>
                        <text class="undo-tree-count">{{ order.partCount }} 个零件 · {{ order.operationCount }} 个工序</text>
                      </view>
                      <view v-if="!isUndoNodeCollapsed(order.key)" class="undo-tree-children">
                        <view v-for="part in order.children" :key="part.key" class="undo-tree-group level-part">
                          <view class="undo-tree-row selectable" @click="toggleUndoNode(part.key)">
                            <uni-icons :type="isUndoNodeCollapsed(part.key) ? 'right' : 'down'" size="15" color="#64748b" />
                            <button :class="['undo-check-btn', isUndoNodeSelected(part) ? 'active' : '', isUndoNodePartialSelected(part) ? 'partial' : '']" :disabled="undoSaving || !undoNodeOperationKeys(part).length" @click.stop="toggleUndoNodeSelection(part)">
                              <uni-icons v-if="isUndoNodeSelected(part)" type="checkmarkempty" size="16" color="#ffffff" />
                              <view v-else-if="isUndoNodePartialSelected(part)" class="undo-check-dot"></view>
                            </button>
                            <text class="undo-tree-tag part">零件</text>
                            <text class="undo-tree-name">{{ part.name }}</text>
                            <text class="undo-tree-count">{{ part.operationCount }} 个工序</text>
                          </view>
                          <view v-if="!isUndoNodeCollapsed(part.key)" class="undo-tree-children">
                            <view
                              v-for="operation in part.children"
                              :key="operation.key"
                              :class="['undo-operation-node', selectedUndoIds.includes(operation.group.key) ? 'active' : '', !operation.group.canUndo ? 'disabled' : '']"
                            >
                              <view class="undo-operation-node-row">
                                <button :class="['undo-check-btn', selectedUndoIds.includes(operation.group.key) ? 'active' : '']" :disabled="undoSaving || !operation.group.canUndo" @click.stop="toggleUndoGroup(operation.group.key)">
                                  <uni-icons v-if="selectedUndoIds.includes(operation.group.key)" type="checkmarkempty" size="16" color="#ffffff" />
                                </button>
                                <view class="undo-operation-toggle" @click="toggleUndoNode(operation.key)">
                                  <text class="undo-tree-tag operation">工序</text>
                                  <text class="undo-tree-name">{{ operation.group.operationName }}</text>
                                  <text class="undo-tree-count">{{ operation.group.faceCount }} 个面别 · {{ operation.group.equipmentNos || '-' }} · {{ operation.group.canUndo ? operation.group.status : '不可撤销' }}</text>
                                </view>
                                <button class="undo-expand-btn" @click.stop="toggleUndoNode(operation.key)">
                                  <uni-icons :type="isUndoNodeCollapsed(operation.key) ? 'right' : 'down'" size="14" color="#64748b" />
                                </button>
                              </view>
                              <view v-if="!isUndoNodeCollapsed(operation.key)" class="undo-face-list">
                                <view v-for="row in operation.group.rows" :key="undoRowKey(row)" class="undo-face-row">
                                  <text class="undo-face-label">{{ undoFaceName(row) }}</text>
                                  <text class="undo-face-device">{{ undoFaceDevice(row) }}</text>
                                  <text class="undo-face-status">{{ undoFaceStatus(row) }}</text>
                                </view>
                              </view>
                            </view>
                          </view>
                        </view>
                      </view>
                    </view>
                  </view>
                </view>
              </view>
            </view>
            </view>
          </scroll-view>
        </view>
        <view class="undo-schedule-foot">
          <button class="undo-cancel-btn" :disabled="undoSaving" @click="closeUndoScheduleDialog">取消</button>
          <button class="undo-submit-btn" :disabled="!selectedUndoIds.length || undoSaving" @click="submitUndoSchedule">
            {{ undoSaving ? '撤销中...' : `撤销 ${selectedUndoIds.length} 个工序` }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="outsourceBatchDialog" type="center" background-color="transparent">
      <view class="outsource-batch-dialog">
        <view class="outsource-batch-head">
          <view>
            <text>排产工具</text>
            <text>批量委外</text>
          </view>
          <view class="outsource-batch-head-stats">
            <text>{{ outsourceBatchTreeStats.operationCount }} 工序</text>
            <text>{{ outsourceBatchStats.leafCount }} 已选</text>
            <text>{{ outsourceBatchStats.operationCount }} 工序已选</text>
          </view>
          <button @click="closeOutsourceBatchDialog"><image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" /></button>
        </view>
        <view class="outsource-batch-toolbar">
          <view class="outsource-batch-field">
            <text>项目</text>
            <picker mode="selector" :range="outsourceBatchProjectLabels" :value="outsourceBatchProjectIndex" :disabled="outsourceBatchLoading || outsourceBatchSaving || !outsourceBatchProjectOptions.length" @change="changeOutsourceBatchProject">
              <view class="outsource-batch-select">{{ outsourceBatchProjectLabel }}</view>
            </picker>
          </view>
          <view class="outsource-batch-field">
            <text>模具</text>
            <picker mode="selector" :range="outsourceBatchMoldLabels" :value="outsourceBatchMoldIndex" :disabled="outsourceBatchLoading || outsourceBatchSaving || !outsourceBatchProjectNo || !outsourceBatchMoldOptions.length" @change="changeOutsourceBatchMold">
              <view class="outsource-batch-select">{{ outsourceBatchMoldLabel }}</view>
            </picker>
          </view>
          <view class="outsource-batch-field">
            <text>工单</text>
            <picker mode="selector" :range="outsourceBatchOrderLabels" :value="outsourceBatchOrderIndex" :disabled="outsourceBatchLoading || outsourceBatchSaving || !outsourceBatchProjectNo || !outsourceBatchMoldNo || !outsourceBatchOrderOptions.length" @change="changeOutsourceBatchOrder">
              <view class="outsource-batch-select">{{ outsourceBatchOrderLabel }}</view>
            </picker>
          </view>
          <view class="outsource-batch-field">
            <text>工序类型</text>
            <picker mode="selector" :range="outsourceBatchProcessLabels" :value="outsourceBatchProcessIndex" :disabled="outsourceBatchLoading || outsourceBatchSaving || !outsourceBatchProcessOptions.length" @change="changeOutsourceBatchProcessType">
              <view class="outsource-batch-select">{{ outsourceBatchProcessLabel }}</view>
            </picker>
          </view>
          <button class="outsource-batch-reload" :disabled="outsourceBatchLoading || outsourceBatchSaving" @click="applyOutsourceBatchSearch">
            <uni-icons type="search" size="15" color="#334155" />
            <text>{{ outsourceBatchLoading ? '查询中...' : '查询工序' }}</text>
          </button>
        </view>
        <view class="outsource-batch-preview">
          <text>批次号：{{ outsourceBatchNo || '-' }}</text>
          <text>{{ outsourceBatchHelpText }}</text>
        </view>
        <view v-if="outsourceBatchError" class="outsource-batch-notice error">{{ outsourceBatchError }}</view>
        <view class="outsource-batch-tree-panel">
          <view class="outsource-batch-tree-title">
            <text>{{ outsourceBatchLoading ? '加载中...' : '工序明细 ' + outsourceBatchTreeStats.operationCount + ' 项' }}</text>
            <view>
              <button :disabled="outsourceBatchLoading || outsourceBatchSaving || !outsourceBatchCheckedKeys.length" @click="clearOutsourceBatchSelection">清除建议</button>
              <button :disabled="outsourceBatchLoading || outsourceBatchSaving || !outsourceBatchLeafKeys.length" @click="selectAllOutsourceBatchLeaves">{{ outsourceBatchAllSelected ? '取消全选' : '全选工序' }}</button>
            </view>
          </view>
          <scroll-view scroll-y class="outsource-batch-tree-scroll">
            <view v-if="outsourceBatchLoading" class="outsource-batch-empty">正在加载批量委外候选...</view>
            <view v-else-if="!outsourceBatchVisibleRows.length" class="outsource-batch-empty">当前条件下暂无可批量委外工序</view>
            <view v-else>
              <view
                v-for="row in outsourceBatchVisibleRows"
                :key="row.key"
                :class="['outsource-batch-node', 'level-' + row.level, !canToggleOutsourceBatchRow(row) && !row.children.length ? 'disabled' : '', isOutsourceBatchRowChecked(row) ? 'active' : '']"
                :style="{ paddingLeft: (12 + row.level * 22) + 'rpx' }"
              >
                <button v-if="row.children.length" class="outsource-batch-expand" @click.stop="toggleOutsourceBatchNode(row.key)">
                  <uni-icons :type="outsourceBatchCollapsedKeys.includes(row.key) ? 'right' : 'down'" size="14" color="#64748b" />
                </button>
                <view v-else class="outsource-batch-expand ghost"></view>
                <button v-if="canToggleOutsourceBatchRow(row)" class="outsource-batch-check" :disabled="outsourceBatchLoading || outsourceBatchSaving" @click.stop="toggleOutsourceBatchRow(row)">
                  <uni-icons v-if="isOutsourceBatchRowChecked(row)" type="checkmarkempty" size="15" color="#ffffff" />
                </button>
                <view v-else class="outsource-batch-check ghost"></view>
                <view class="outsource-batch-copy" @click="canToggleOutsourceBatchRow(row) ? toggleOutsourceBatchRow(row) : (row.children.length ? toggleOutsourceBatchNode(row.key) : null)">
                  <view>
                    <text :class="['outsource-batch-tag', row.type]">{{ outsourceBatchNodeTypeLabel(row.type) }}</text>
                    <text>{{ row.title || '-' }}</text>
                  </view>
                  <view>
                    <text v-if="row.meta">{{ row.meta }}</text>
                    <text v-if="row.completed">已完成</text>
                    <text v-if="row.alreadyBatched">已入批次</text>
                    <text v-if="row.disabledReason">{{ row.disabledReason }}</text>
                  </view>
                </view>
              </view>
            </view>
          </scroll-view>
        </view>
        <view class="outsource-batch-submit-panel">
          <view class="outsource-batch-field">
            <text>计划交期日期</text>
            <picker mode="date" :value="outsourceBatchDueDate" :start="outsourceBatchMinDate" :disabled="outsourceBatchSaving" @change="changeOutsourceBatchDueDate">
              <view :class="outsourceBatchDueDate ? 'outsource-batch-select' : 'outsource-batch-select placeholder'">{{ outsourceBatchDueDate || '请选择交期日期' }}</view>
            </picker>
          </view>
          <view class="outsource-batch-field">
            <text>计划交期小时</text>
            <picker :range="outsourceBatchDueHourOptions" :value="outsourceBatchDueHourIndex" :disabled="outsourceBatchSaving" @change="changeOutsourceBatchDueHour">
              <view :class="outsourceBatchDueHour ? 'outsource-batch-select' : 'outsource-batch-select placeholder'">{{ outsourceBatchDueHour ? outsourceBatchDueHour + ':00' : '请选择交期小时' }}</view>
            </picker>
          </view>
          <view class="outsource-batch-field">
            <text>委外原因</text>
            <input v-model="outsourceBatchRemark" maxlength="500" placeholder="说明为什么批量委外" />
          </view>
        </view>
        <view class="outsource-batch-foot">
          <button class="outsource-batch-cancel" :disabled="outsourceBatchSaving" @click="closeOutsourceBatchDialog">取消</button>
          <button class="outsource-batch-submit" :disabled="outsourceBatchSaving || outsourceBatchLoading || !outsourceBatchCheckedLeafKeys.length || !outsourceBatchDueDate || !outsourceBatchDueHour" @click="submitOutsourceBatch">
            {{ outsourceBatchSaving ? '提交中...' : '批量委外 ' + outsourceBatchStats.leafCount + ' 项（' + outsourceBatchStats.operationCount + ' 工序）' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="routeAdjustDialog" type="center" background-color="transparent">
      <view class="route-adjust-dialog">
        <view class="route-adjust-head">
          <text>工艺路线调整</text>
          <view>
            <view class="route-adjust-search">
              <input v-model="routeAdjustSearch" confirm-type="search" placeholder="搜索工单 / 模号 / 订单 / 零件" @confirm="searchRouteAdjustWorkOrders" />
              <button :disabled="routeAdjustLoading" @click="searchRouteAdjustWorkOrders">
                <uni-icons type="search" size="16" color="#64748b" />
              </button>
            </view>
            <button :disabled="routeAdjustInitLoading" @click="initializeRouteAdjust">{{ routeAdjustInitLoading ? '初始化中...' : '初始化路线' }}</button>
          <button class="app-refresh-button" :disabled="routeAdjustDetailLoading || !routeAdjustSelectedWorkId" @click="refreshRouteAdjustDetail"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新当前</text></button>
            <button @click="closeRouteAdjustDialog"><image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" /></button>
          </view>
        </view>

        <view v-if="routeAdjustError" class="route-adjust-alert error">{{ routeAdjustError }}</view>
        <view v-if="routeAdjustNotice" class="route-adjust-alert">{{ routeAdjustNotice }}</view>

        <scroll-view scroll-y class="route-adjust-body">
          <view class="route-adjust-orders">
            <view class="route-adjust-panel-title">
              <text>工单列表</text>
              <text>共 {{ routeAdjustTotal || routeAdjustWorkOrders.length }} 条</text>
            </view>
            <scroll-view scroll-y class="route-adjust-order-scroll">
              <view v-if="routeAdjustLoading" class="route-adjust-empty">正在加载工单...</view>
              <view v-else-if="routeAdjustNeedsInit" class="route-adjust-empty">需要先初始化路线数据</view>
              <view v-else-if="!routeAdjustWorkOrders.length" class="route-adjust-empty">暂无匹配工单</view>
              <view
                v-for="row in routeAdjustWorkOrders"
                :key="routeWorkId(row)"
                :class="routeWorkId(row) === routeAdjustSelectedWorkId ? 'route-adjust-order active' : 'route-adjust-order'"
                @click="selectRouteAdjustWorkOrder(row)"
              >
                <view>
                  <text>{{ displayValue(routeWorkId(row)) }}</text>
                  <view>
                    <text>{{ numberValue(row.step_count) }} 道</text>
                    <text>历史 {{ numberValue(row.history_count) }}</text>
                    <text v-if="routeWorkId(row) === routeAdjustSelectedWorkId" class="selected">已选</text>
                  </view>
                </view>
                <text>订单：{{ displayValue(row.order_id) }}</text>
                <text>模号：{{ displayValue(row.mold_code || row.sub_project_id) }}</text>
                <text>零件：{{ displayValue(row.product_id) }}</text>
                <view>
                  <text>交期 {{ formatRouteDate(row.required_delivery_date) }}</text>
                  <text>数量 {{ displayValue(row.quantity) }}</text>
                </view>
              </view>
            </scroll-view>
            <view class="route-adjust-order-pager">
              <button :disabled="routeAdjustLoading || routeAdjustPage <= 1" @click="changeRouteAdjustPage(-1)">上一页</button>
              <text>{{ routeAdjustPage }} / {{ routeAdjustPageCount }}</text>
              <button :disabled="routeAdjustLoading || routeAdjustPage >= routeAdjustPageCount" @click="changeRouteAdjustPage(1)">下一页</button>
            </view>
          </view>

          <view class="route-adjust-main">
            <view class="route-adjust-work-detail">
              <view class="route-adjust-work-head">
                <view>
                  <text>{{ displayValue(routeAdjustSelectedWorkId) }}</text>
                  <text>{{ displayValue(routeSelectedPartName) }}</text>
                </view>
                <view>
                  <text>当前 {{ routeAdjustSteps.length }} 道工序</text>
                  <text>备选工艺 {{ routeAdjustProcesses.length }}</text>
                  <text v-if="routeAdjustPreview">已有预览</text>
                </view>
              </view>
              <view class="route-adjust-work-grid">
                <view v-for="item in routeSelectedWorkDetails" :key="item.label">
                  <text>{{ item.label }}</text>
                  <text>{{ item.value }}</text>
                </view>
              </view>
            </view>
            <view class="route-adjust-route">
              <view class="route-adjust-panel-title">
                <text>当前工艺路线</text>
                <text>{{ displayValue(routeAdjustSelectedWorkId) }}</text>
              </view>
              <scroll-view scroll-x scroll-y class="route-adjust-step-scroll">
                <view class="route-adjust-step-table">
                  <view class="route-adjust-step-row head">
                    <text>序号</text><text>工序</text><text>工艺</text><text>工时</text><text>设备</text><text>状态</text><text>计划时间</text>
                  </view>
                  <view v-if="routeAdjustDetailLoading" class="route-adjust-step-empty">正在加载路线...</view>
                  <view v-else-if="!routeAdjustSteps.length" class="route-adjust-step-empty">暂无工艺路线</view>
                  <view v-for="step in routeAdjustSteps" :key="step.operation_id || step.sequence" class="route-adjust-step-row">
                    <text>{{ displayValue(step.sequence) }}</text>
                    <view><text>{{ displayValue(step.process_label || step.display_name) }}</text><text>{{ displayValue(step.operation_id) }}</text></view>
                    <text>{{ displayValue(step.process_type) }}</text>
                    <text>{{ formatRouteHours(step.duration_hours) }}</text>
                    <text>{{ formatRouteMachines(step.candidate_machine_ids) }}</text>
                    <text><text :class="['route-adjust-status', routeStepStatusClass(step)]">{{ routeStepStatusLabel(step) }}</text></text>
                    <text>{{ formatRouteDateTime(step.planned_start) }} - {{ formatRouteDateTime(step.planned_end) }}</text>
                  </view>
                </view>
              </scroll-view>
            </view>

            <view class="route-adjust-bottom">
              <view class="route-adjust-action">
                <view class="route-adjust-panel-title"><text>调整动作</text></view>
                <view class="route-adjust-hint">替换当前工序的工艺类型，不改工序编码，系统会重新预测工时和设备能力。</view>
                <view class="route-adjust-tabs">
                  <button v-for="item in routeAdjustActionOptions" :key="item.value" :class="routeAdjustForm.action === item.value ? 'active' : ''" @click="changeRouteAdjustAction(item.value)">{{ item.text }}</button>
                </view>
                <view class="route-adjust-form">
                  <view v-if="routeAdjustRequiresOperation">
                    <text>当前工序</text>
                    <picker mode="selector" :range="routeAdjustStepLabels" :value="routeAdjustStepIndex" @change="changeRouteAdjustStep">
                      <view>{{ routeAdjustStepLabel }}</view>
                    </picker>
                  </view>
                  <view v-if="routeAdjustRequiresProcessType">
                    <text>目标工艺</text>
                    <picker mode="selector" :range="routeAdjustProcessLabels" :value="routeAdjustProcessIndex" @change="changeRouteAdjustProcess">
                      <view>{{ routeAdjustProcessLabel }}</view>
                    </picker>
                  </view>
                  <view v-if="routeAdjustRequiresTargetIndex">
                    <text>目标序号</text>
                    <input v-model="routeAdjustForm.target_index" type="number" />
                  </view>
                  <view class="wide">
                    <text>调整原因</text>
                    <textarea v-model="routeAdjustForm.reason" maxlength="200" placeholder="例如：交期压缩、设备不可用、工艺切换试验" />
                  </view>
                  <view>
                    <text>调整人</text>
                    <view class="route-adjust-readonly">{{ displayValue(routeAdjustForm.requested_by) }}</view>
                  </view>
                </view>
                <view class="route-adjust-actions">
                  <button :disabled="routeAdjustDetailLoading || routeAdjustPreviewLoading || routeAdjustApplyLoading || !routeAdjustSelectedWorkId" @click="resetRouteAdjustForm">重置表单</button>
                  <button :disabled="routeAdjustPreviewLoading || !routeAdjustSelectedWorkId" @click="previewRouteAdjust">{{ routeAdjustPreviewLoading ? '预览中...' : '先预览' }}</button>
                  <button class="danger" :disabled="routeAdjustApplyLoading || !routeAdjustPreview?.success" @click="applyRouteAdjust">{{ routeAdjustApplyLoading ? '应用中...' : '应用调整' }}</button>
                </view>
              </view>

              <view class="route-adjust-preview">
                <view class="route-adjust-panel-title"><text>预览结果</text></view>
                <view v-if="!routeAdjustPreview" class="route-adjust-preview-empty">先执行一次预览，确认影响后再应用</view>
                <view v-else class="route-adjust-preview-result">
                  <view class="route-adjust-metrics">
                    <view><text>调整前</text><text>{{ formatRouteHours(routeAdjustPreview.original_total_hours) }}h</text></view>
                    <view><text>预览后</text><text>{{ formatRouteHours(routeAdjustPreview.preview_total_hours) }}h</text></view>
                    <view><text>变化</text><text>{{ formatRouteSignedHours(routeAdjustPreview.hours_diff) }}h</text></view>
                  </view>
                  <view v-if="routeAdjustPreview.errors?.length" class="route-adjust-preview-errors">
                    <text v-for="item in routeAdjustPreview.errors" :key="item.message">{{ item.message }}</text>
                  </view>
                  <scroll-view scroll-y class="route-adjust-preview-list">
                    <view v-for="step in routeAdjustPreview.route_steps || []" :key="step.operation_id || step.sequence" class="route-adjust-preview-row">
                      <text>{{ displayValue(step.sequence) }}. {{ displayValue(step.process_label || step.display_name) }}</text>
                      <text>{{ displayValue(step.process_type) }} · {{ formatRouteHours(step.duration_hours) }}h</text>
                    </view>
                  </scroll-view>
                </view>
              </view>
            </view>
          </view>
          <view class="route-adjust-history">
            <view class="route-adjust-panel-title">
              <text>调整历史</text>
              <view class="route-adjust-history-tools">
                <text>{{ routeAdjustHistoryRows.length }} 条</text>
                <button
                  :disabled="routeAdjustHistoryClearing || !routeAdjustSelectedWorkId || !routeAdjustHistoryRows.length"
                  @click="clearRouteAdjustHistory"
                >
                  {{ routeAdjustHistoryClearing ? '清空中...' : '清空历史' }}
                </button>
              </view>
            </view>
            <view v-if="routeAdjustHistoryLoading" class="route-adjust-empty">正在加载调整历史...</view>
            <view v-else-if="!routeAdjustHistoryRows.length" class="route-adjust-empty">暂无调整历史</view>
            <view v-else class="route-adjust-history-list">
              <view v-for="item in routeAdjustHistoryRows" :key="item.log_id || item.id || item.modify_time" class="route-adjust-history-row">
                <view>
                  <text>{{ routeModifyTypeLabel(item.modify_type) }}</text>
                  <text>{{ formatRouteDateTime(item.modify_time || item.created_at) }}</text>
                </view>
                <view>
                  <text>工序：{{ displayValue(item.operation_id) }}</text>
                  <text>调整人：{{ displayValue(item.requested_by || item.operator || item.created_by) }}</text>
                </view>
                <text>变化：{{ displayValue(item.old_value) }} -> {{ displayValue(item.new_value) }}</text>
                <text>原因：{{ displayValue(item.modify_reason || item.reason) }}</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="capacityReserveDialog" type="center" background-color="transparent">
      <view class="capacity-reserve-dialog">
        <view class="capacity-reserve-head">
          <view>
            <text>排产工具</text>
            <text>产能调节</text>
          </view>
          <button @click="closeCapacityReserveDialog">
            <image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" />
          </button>
        </view>

        <view class="capacity-reserve-control">
          <view class="capacity-reserve-summary">
            <text>余量比例</text>
            <text>{{ capacityReservePercent }}%</text>
            <text>拖动滑块即可预留设备产能</text>
          </view>
          <view class="capacity-reserve-slider">
            <slider
              :value="capacityReservePercent"
              :min="0"
              :max="100"
              :step="5"
              active-color="#2f7a68"
              background-color="#d8e2ec"
              block-color="#ffffff"
              :block-size="28"
              @changing="dragCapacityReservePercent"
              @change="changeCapacityReservePercent"
            />
          </view>
        </view>

        <view class="capacity-reserve-stats">
          <view><text>{{ capacityReserveStatValue(capacityReservePreview?.reservedCount || capacityReservePreview?.reserved_count, capacityReserveReservedRows.length) }}</text><text>预留设备</text></view>
          <view><text>{{ capacityReserveStatValue(capacityReservePreview?.enabledCount || capacityReservePreview?.enabled_count, capacityReserveEnabledRows.length) }}</text><text>在用设备</text></view>
          <view><text>{{ capacityReserveStatValue(capacityReservePreview?.unavailableCount || capacityReservePreview?.unavailable_count, capacityReserveUnavailableRows.length) }}</text><text>不可用</text></view>
          <view><text>{{ capacityReserveStatValue(capacityReservePreview?.totalEquipment || capacityReservePreview?.total_equipment, capacityReserveAllRows.length || '-') }}</text><text>总设备</text></view>
        </view>

        <view v-if="capacityReserveError" class="capacity-reserve-alert error">{{ capacityReserveError }}</view>
        <view v-if="capacityReserveNotice" class="capacity-reserve-alert">{{ capacityReserveNotice }}</view>

        <scroll-view scroll-y class="capacity-reserve-body">
          <view class="capacity-reserve-lists">
            <view class="capacity-reserve-list">
              <view><text>保留/停用设备</text><text>显示前 {{ Math.min(capacityReserveReservedRows.length, 8) }} / {{ capacityReserveReservedRows.length }} 台</text></view>
              <view v-if="capacityReserveLoading && !capacityReservePreview" class="capacity-reserve-empty">正在预览产能...</view>
              <view v-else-if="!capacityReserveReservedRows.length" class="capacity-reserve-empty">暂无设备</view>
              <view v-else class="capacity-reserve-device-wrap">
                <view class="capacity-reserve-device" v-for="row in capacityReserveReservedRows.slice(0, 8)" :key="capacityReserveDeviceKey(row)">
                  <text>{{ capacityReserveDeviceCode(row) }}</text>
                  <text>{{ displayValue(row.category) }}</text>
                  <text>{{ capacityReserveDeviceStatus(row) }}</text>
                </view>
              </view>
            </view>
            <view class="capacity-reserve-list">
              <view><text>在用设备</text><text>显示前 {{ Math.min(capacityReserveEnabledRows.length, 8) }} / {{ capacityReserveEnabledRows.length }} 台</text></view>
              <view v-if="capacityReserveLoading && !capacityReservePreview" class="capacity-reserve-empty">正在预览产能...</view>
              <view v-else-if="!capacityReserveEnabledRows.length" class="capacity-reserve-empty">暂无设备</view>
              <view v-else class="capacity-reserve-device-wrap">
                <view class="capacity-reserve-device" v-for="row in capacityReserveEnabledRows.slice(0, 8)" :key="capacityReserveDeviceKey(row)">
                  <text>{{ capacityReserveDeviceCode(row) }}</text>
                  <text>{{ displayValue(row.category) }}</text>
                  <text>{{ capacityReserveDeviceStatus(row) }}</text>
                </view>
              </view>
            </view>
            <view class="capacity-reserve-list">
              <view><text>原停用/不可用设备</text><text>显示前 {{ Math.min(capacityReserveUnavailableRows.length, 8) }} / {{ capacityReserveUnavailableRows.length }} 台</text></view>
              <view v-if="capacityReserveLoading && !capacityReservePreview" class="capacity-reserve-empty">正在预览产能...</view>
              <view v-else-if="!capacityReserveUnavailableRows.length" class="capacity-reserve-empty">暂无设备</view>
              <view v-else class="capacity-reserve-device-wrap">
                <view class="capacity-reserve-device" v-for="row in capacityReserveUnavailableRows.slice(0, 8)" :key="capacityReserveDeviceKey(row)">
                  <text>{{ capacityReserveDeviceCode(row) }}</text>
                  <text>{{ displayValue(row.category) }}</text>
                  <text>{{ capacityReserveDeviceStatus(row) }}</text>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="capacity-reserve-foot">
          <button :disabled="capacityReserveSaving" @click="closeCapacityReserveDialog">取消</button>
          <button :disabled="capacityReserveSaving || capacityReserveLoading" @click="applyCapacityReserve">{{ capacityReserveSaving ? '提交中...' : '确认调整' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="exceptionReportDialog" type="center" background-color="transparent">
      <view class="exception-report-dialog">
        <view class="exception-report-head">
          <view>
            <text>排产工具</text>
            <text>上报异常</text>
          </view>
          <button @click="closeExceptionReportDialog">
            <image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" />
          </button>
        </view>

        <view v-if="exceptionReportError" class="exception-report-alert error">{{ exceptionReportError }}</view>
        <view v-if="exceptionReportNotice" class="exception-report-alert">{{ exceptionReportNotice }}</view>

        <scroll-view scroll-y class="exception-report-body">
          <view class="exception-report-section">
            <view class="exception-report-section-title"><text>来源与对象</text></view>
            <view class="exception-report-grid">
              <view class="exception-report-field">
                <text>异常环节</text>
                <picker mode="selector" :range="exceptionStageLabels" :value="exceptionStageIndex" @change="changeExceptionStage">
                  <view>{{ exceptionStageLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field">
                <text>来源模块</text>
                <picker mode="selector" :range="exceptionSourceModuleLabels" :value="exceptionSourceModuleIndex" @change="changeExceptionSourceModule">
                  <view>{{ exceptionSourceModuleLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field">
                <text>项目号</text>
                <picker mode="selector" :range="exceptionProjectLabels" :value="exceptionProjectIndex" @change="changeExceptionProject">
                  <view>{{ exceptionProjectLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field">
                <text>模具号</text>
                <picker mode="selector" :range="exceptionMoldLabels" :value="exceptionMoldIndex" @change="changeExceptionMold">
                  <view>{{ exceptionMoldLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field">
                <text>图纸版本</text>
                <input v-model="exceptionReportForm.drawingVersion" placeholder="版本" />
              </view>
              <view class="exception-report-field">
                <text>关联单据</text>
                <picker mode="selector" :range="exceptionDocTypeLabels" :value="exceptionDocTypeIndex" @change="changeExceptionDocType">
                  <view>{{ exceptionDocTypeLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field">
                <text>单据号</text>
                <picker mode="selector" :range="exceptionRelatedDocLabels" :value="exceptionRelatedDocIndex" @change="changeExceptionRelatedDoc">
                  <view>{{ exceptionRelatedDocLabel }}</view>
                </picker>
              </view>
            </view>
          </view>

          <view class="exception-report-section">
            <view class="exception-report-section-title"><text>异常信息</text></view>
            <view class="exception-report-grid">
              <view class="exception-report-field required">
                <text>异常类型</text>
                <picker mode="selector" :range="exceptionTypeLabels" :value="exceptionTypeIndex" @change="changeExceptionType">
                  <view>{{ exceptionTypeLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field required">
                <text>严重程度</text>
                <picker mode="selector" :range="exceptionLevelLabels" :value="exceptionLevelIndex" @change="changeExceptionLevel">
                  <view>{{ exceptionLevelLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field">
                <text>关联工单</text>
                <picker mode="selector" :range="exceptionWorkOrderLabels" :value="exceptionWorkOrderIndex" @change="changeExceptionWorkOrder">
                  <view>{{ exceptionWorkOrderLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field">
                <text>零件</text>
                <picker mode="selector" :range="exceptionPartLabels" :value="exceptionPartIndex" @change="changeExceptionPart">
                  <view>{{ exceptionPartLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field">
                <text>源单明细</text>
                <picker mode="selector" :range="exceptionSourceLineLabels" :value="exceptionSourceLineIndex" @change="changeExceptionSourceLine">
                  <view>{{ exceptionSourceLineLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field">
                <text>影响数量</text>
                <input v-model.number="exceptionReportForm.affectedQty" type="number" placeholder="影响数量" />
              </view>
              <view class="exception-report-field">
                <text>单位</text>
                <input v-model="exceptionReportForm.unit" placeholder="件" />
              </view>
              <view class="exception-report-field wide">
                <text>影响资源</text>
                <picker mode="selector" :range="exceptionResourceLabels" :value="exceptionResourceIndex" @change="changeExceptionResource">
                  <view>{{ exceptionResourceLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field wide required">
                <text>异常描述</text>
                <textarea v-model="exceptionReportForm.description" maxlength="300" placeholder="填写异常现象、背景和影响说明" />
              </view>
            </view>
          </view>

          <view class="exception-report-section">
            <view class="exception-report-section-title"><text>处理与责任</text></view>
            <view class="exception-report-handle-tabs">
              <button v-for="item in exceptionHandleOptions" :key="item.value" :class="exceptionReportForm.handleType === item.value ? 'active' : ''" @click="exceptionReportForm.handleType = item.value">{{ item.text }}</button>
            </view>
            <view class="exception-report-grid">
              <view class="exception-report-field">
                <text>预估工时</text>
                <view class="exception-report-stepper">
                  <button @click="stepExceptionHours(-0.5)">-</button>
                  <input v-model.number="exceptionReportForm.estHours" type="digit" />
                  <button @click="stepExceptionHours(0.5)">+</button>
                </view>
              </view>
              <view class="exception-report-field required">
                <text>责任部门</text>
                <picker mode="selector" :range="exceptionDeptLabels" :value="exceptionDeptIndex" @change="changeExceptionDept">
                  <view>{{ exceptionDeptLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field required">
                <text>责任人</text>
                <picker mode="selector" :range="exceptionUserLabels" :value="exceptionUserIndex" @change="changeExceptionUser">
                  <view>{{ exceptionUserLabel }}</view>
                </picker>
              </view>
              <view class="exception-report-field">
                <text>需整修</text>
                <picker mode="selector" :range="exceptionDecisionLabels" :value="exceptionDecisionIndex(exceptionReportForm.needRepair)" @change="changeExceptionDecision('needRepair', $event)">
                  <view>{{ exceptionDecisionLabel(exceptionReportForm.needRepair) }}</view>
                </picker>
              </view>
              <view class="exception-report-field">
                <text>需修模改模</text>
                <picker mode="selector" :range="exceptionDecisionLabels" :value="exceptionDecisionIndex(exceptionReportForm.needRemold)" @change="changeExceptionDecision('needRemold', $event)">
                  <view>{{ exceptionDecisionLabel(exceptionReportForm.needRemold) }}</view>
                </picker>
              </view>
              <view class="exception-report-field">
                <text>需排产</text>
                <picker mode="selector" :range="exceptionDecisionLabels" :value="exceptionDecisionIndex(exceptionReportForm.needPlan)" @change="changeExceptionDecision('needPlan', $event)">
                  <view>{{ exceptionDecisionLabel(exceptionReportForm.needPlan) }}</view>
                </picker>
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="exception-report-foot">
          <button :disabled="exceptionReportSubmitting" @click="closeExceptionReportDialog">取消</button>
          <button :disabled="exceptionReportSubmitting" @click="submitExceptionReport">{{ exceptionReportSubmitting ? '提交中...' : '提交' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">排产人员</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>
        <view class="drawer-nav">
          <button :class="modeClass('todo', 'drawer-link')" @click="openTodo"><uni-icons type="checkbox" size="17" color="#334155" /><text>待办事项</text></button>
          <button :class="modeClass('orderCenter', 'drawer-link')" @click="openOrderCenter"><uni-icons type="list" size="17" color="#334155" /><text>订单中心</text></button>
          <button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat"><uni-icons type="plusempty" size="17" color="#334155" /><text>新对话</text></button>
        </view>
        <view class="drawer-section">
          <view class="drawer-section-title">
            <view class="drawer-section-title-copy"><uni-icons type="chatbubble" size="17" color="#64748b" /><text>历史记录</text></view>
              <button class="history-refresh app-refresh-button" :disabled="historyRefreshing" @click.stop="refreshHistorySessions">
                <uni-icons :class="{ 'history-refresh-icon': historyRefreshing }" type="refreshempty" size="17" color="#2563eb" />
                <text>刷新</text>
              </button>
          </view>
          <view v-if="!localSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-title">{{ group.label }}</text>
            <view v-for="item in group.items" :key="item.sessionId" :class="sessionItemClass(item)" @click="openHistorySession(item)">
              <view class="session-item-main">
                <view class="session-title-row">
                  <text v-if="item.pinnedAt" class="session-pin-mark">置顶</text>
                  <text class="session-title">{{ item.title || '排产人员对话' }}</text>
                </view>
                <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
              </view>
              <view class="session-action-wrap">
                <button class="session-more" @click.stop="toggleSessionMenu(item.sessionId)">
                  <uni-icons type="more-filled" size="16" color="#64748b" />
                </button>
                <view v-if="openSessionMenuId === item.sessionId" class="session-menu">
                  <button @click.stop="togglePinSession(item)">
                    <uni-icons type="star" size="15" color="#334155" />
                    <text>{{ item.pinnedAt ? '取消置顶' : '置顶' }}</text>
                  </button>
                  <button @click.stop="toggleArchiveSession(item)">
                    <uni-icons type="folder-add" size="15" color="#334155" />
                    <text>{{ isArchivedSession(item) ? '取消归档' : '归档' }}</text>
                  </button>
                  <button class="danger" @click.stop="deleteHistorySession(item)">
                    <uni-icons type="trash" size="15" color="#dc2626" />
                    <text>删除</text>
                  </button>
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="costSheetPreviewDialog" type="center" background-color="transparent">
      <view class="cost-sheet-preview-dialog">
        <view class="preview-dialog-head">
          <view>
            <text>核算清单预览与处理</text>
            <text>{{ activeCostSheetPreview.fileName || '核算清单' }}</text>
          </view>
          <button @click="closeCostSheetPreview">
            <image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" />
          </button>
        </view>
        <view class="preview-dialog-tip">
          <text>选择整件委外零件</text>
          <text>按项目号和模具号展开查看；勾选零件并设置委外交期后，系统将立即发送委外数据并通知仓储小铃铛。</text>
        </view>
        <scroll-view class="preview-dialog-body" scroll-y :show-scrollbar="true">
          <view v-if="activeInspectionItems.length" class="cost-sheet-inspection-panel">
            <view class="cost-sheet-inspection-head">
              <view>
                <text>项目零件</text>
                <text>本批 {{ activeCostSheetPreview.fileCount || 1 }} 份清单 · {{ activeInspectionProjectCount }} 个项目 · {{ activeInspectionMoldCount }} 个模具 · 共 {{ activeInspectionItems.length }} 个零件（含子板） · 可选 {{ costSheetSelectableItemCount }} 个 · 已发送 {{ costSheetSubmittedPartKeys.length }} 个 · 已选 {{ costSheetSelectedPartKeys.length }} 个</text>
              </view>
              <text>全部项目、模具和零件均在当前清单中展示</text>
            </view>
            <view class="cost-sheet-inspection-search">
              <view><text>项目号</text><input v-model="costSheetOutsourceSearch.projectNo" placeholder="项目号" /></view>
              <view><text>模具号</text><input v-model="costSheetOutsourceSearch.moldNo" placeholder="模具号" /></view>
              <view class="cost-sheet-inspection-search-part"><text>零件</text><input v-model="costSheetOutsourceSearch.part" placeholder="编号 / 名称 / 种类" /></view>
            </view>
            <view class="cost-sheet-inspection-tree">
              <view v-for="group in activeInspectionGroups" :key="group.key" class="cost-sheet-inspection-group">
                <view class="cost-sheet-inspection-group-head" @click="toggleCostSheetInspectionGroup(group.key)">
                  <uni-icons :type="costSheetInspectionGroupCollapsed(group.key) ? 'right' : 'bottom'" size="15" color="#4b6f91" />
                  <text>项目号</text>
                  <text>{{ group.projectNo || '-' }}</text>
                  <view>
                    <text>{{ group.totalMoldCount }} 个模具 · {{ group.totalItemCount }} 个零件（含子板）</text>
                    <text>已选 {{ costSheetSelectedCountForItems(group.items) }} 个零件</text>
                  </view>
                </view>
                <block v-if="!costSheetInspectionGroupCollapsed(group.key)">
                  <view v-for="mold in group.molds" :key="mold.key" class="cost-sheet-inspection-mold">
                    <view class="cost-sheet-inspection-mold-head" @click="toggleCostSheetInspectionMold(mold.key)">
                      <view class="cost-sheet-mold-select" @click.stop="toggleCostSheetMoldSelection(mold)">
                        <view :class="costSheetMoldAllSelected(mold) ? 'cost-sheet-check active' : 'cost-sheet-check'"></view>
                      </view>
                      <uni-icons :type="costSheetInspectionMoldCollapsed(mold.key) ? 'right' : 'bottom'" size="15" color="#4b6f91" />
                      <text>模具号</text>
                      <text>{{ mold.moldNo || '-' }}</text>
                      <view>
                        <text>{{ mold.totalItemCount }} 个零件（含子板）</text>
                        <text>已选 {{ costSheetSelectedCountForItems(mold.items) }}</text>
                        <text>本页核算价 {{ costSheetMoldReferenceTotal(mold) }}</text>
                      </view>
                    </view>
                    <view class="cost-sheet-mold-due" @click.stop>
                      <text>委外交期</text>
                      <picker mode="date" :value="costSheetDueDatePart(costSheetPartOutsourceDueValue(mold))" @change="costSheetSetOutsourceDueDate(mold, $event)"><view>{{ costSheetDueDatePart(costSheetPartOutsourceDueValue(mold)) || '年/月/日' }}</view></picker>
                      <picker mode="time" :value="costSheetDueTimePart(costSheetPartOutsourceDueValue(mold))" @change="costSheetSetOutsourceDueTime(mold, $event)"><view>{{ costSheetDueTimePart(costSheetPartOutsourceDueValue(mold)) || '--:--' }}</view></picker>
                      <text>模具交期</text>
                      <picker mode="date" :value="costSheetDueDatePart(costSheetMoldDueValue(mold))" @change="costSheetSetMoldDueDate(mold, $event)"><view>{{ costSheetDueDatePart(costSheetMoldDueValue(mold)) || '年/月/日' }}</view></picker>
                      <picker mode="time" :value="costSheetDueTimePart(costSheetMoldDueValue(mold))" @change="costSheetSetMoldDueTime(mold, $event)"><view>{{ costSheetDueTimePart(costSheetMoldDueValue(mold)) || '--:--' }}</view></picker>
                    </view>
                    <scroll-view v-if="!costSheetInspectionMoldCollapsed(mold.key)" class="cost-sheet-inspection-table-scroll" scroll-x :scroll-left="costSheetInspectionScrollLeft" :show-scrollbar="true">
                      <view class="cost-sheet-inspection-table">
                        <view class="cost-sheet-inspection-row head">
                          <text>选择</text>
                          <text>序号</text>
                          <text>零件编号</text>
                          <text>零件名称</text>
                          <text>材料</text>
                          <text>规格</text>
                        <text>数量</text>
                        <text>重量</text>
                        <text>工艺路线</text>
                        <text>工序数</text>
                        <text>工时</text>
                        <text>核算总价</text>
                        <text>拼料子件</text>
                      </view>
                      <block v-for="item in mold.items" :key="item.key">
                        <view :class="['cost-sheet-inspection-row', costSheetPartSelected(item) ? 'selected' : '']">
                            <view class="cost-sheet-check-cell" @click="toggleCostSheetPart(item)">
                              <view :class="costSheetPartSelected(item) ? 'cost-sheet-check active' : 'cost-sheet-check'"></view>
                              <text v-if="costSheetItemDefaultsToPartOutsource(item) && !costSheetSubmittedPartKeySet.has(costSheetPartKey(item))" class="cost-sheet-default-outsource-label">无有效工时，默认委外</text>
                            </view>
                            <text>{{ item.displaySequence }}</text>
                            <text>{{ item.partNo || '-' }}</text>
                            <text>{{ item.partName || '-' }}</text>
                            <text>{{ item.material || '-' }}</text>
                            <text class="cost-sheet-specification-cell">{{ item.specification || '-' }}</text>
                            <text>{{ item.quantity || '-' }}</text>
                            <text>{{ item.weight || '-' }}</text>
                            <text>{{ item.processRoute || '-' }}</text>
                            <button class="cost-sheet-operation-count-button" @click="toggleCostSheetPartOperations(item)">
                              <text>{{ item.operationCount || '-' }}</text>
                              <uni-icons :type="expandedCostSheetPartKey === item.key ? 'up' : 'down'" size="13" color="#2563eb" />
                            </button>
                            <text>{{ item.accountingHours || '未提供' }}</text>
                            <text>{{ item.referenceTotalAmount || '-' }}</text>
                            <button v-if="costSheetInspectionSharedChildCount(item)" @click="toggleCostSheetInspectionSharedBoard(item)">
                              {{ costSheetInspectionSharedBoardExpanded(item) ? '收起' : '展开' }} {{ costSheetInspectionSharedChildCount(item) }} 个子板
                            </button>
                            <text v-else>{{ costSheetInspectionBoardLabel(item) }}</text>
                          </view>
                          <view v-if="expandedCostSheetPartKey === item.key" class="cost-sheet-operation-detail">
                            <view class="cost-sheet-operation-title">{{ item.partNo || item.partName || '零件' }} 工序明细</view>
                          <view class="cost-sheet-operation-row head">
                            <text>工序序号</text>
                            <text>工序中文名称</text>
                            <text>英文编码</text>
                            <text>工序工时</text>
                            <text>工序参考价格</text>
                          </view>
                          <view v-for="(operation, opIndex) in item.operations" :key="`${item.key}-op-${opIndex}`" class="cost-sheet-operation-row">
                            <text>{{ operation.sequence || opIndex + 1 }}</text>
                            <text>{{ operation.name || '-' }}</text>
                            <text>{{ operation.code || '-' }}</text>
                            <text>{{ operation.hours || '未提供' }}</text>
                            <text>{{ operation.referencePrice || '-' }}</text>
                          </view>
                          <view v-if="!item.operations.length" class="cost-sheet-operation-empty">暂无工序明细</view>
                          </view>
                          <template v-if="costSheetInspectionSharedBoardExpanded(item)">
                            <block v-for="child in costSheetInspectionSharedChildren(item)" :key="child.key">
                              <view :class="['cost-sheet-inspection-row', 'shared-child', costSheetPartSelected(child) ? 'selected' : '']">
                                <view class="cost-sheet-check-cell" @click="toggleCostSheetPart(child)">
                                  <view :class="costSheetPartSelected(child) ? 'cost-sheet-check active' : 'cost-sheet-check'"></view>
                                  <text v-if="costSheetItemDefaultsToPartOutsource(child) && !costSheetSubmittedPartKeySet.has(costSheetPartKey(child))" class="cost-sheet-default-outsource-label">无有效工时，默认委外</text>
                                </view>
                                <text>{{ child.displaySequence }}</text>
                                <text>{{ child.partNo || '-' }}</text>
                                <text>{{ child.partName || '-' }}</text>
                                <text>{{ child.material || '-' }}</text>
                                <text class="cost-sheet-specification-cell">{{ child.specification || '-' }}</text>
                                <text>{{ child.quantity || '-' }}</text>
                                <text>{{ child.weight || '-' }}</text>
                                <text>{{ child.processRoute || '-' }}</text>
                                <button class="cost-sheet-operation-count-button" @click="toggleCostSheetPartOperations(child)">
                                  <text>{{ child.operationCount || '-' }}</text>
                                  <uni-icons :type="expandedCostSheetPartKey === child.key ? 'up' : 'down'" size="13" color="#2563eb" />
                                </button>
                                <text>{{ child.accountingHours || '未提供' }}</text>
                                <text>{{ child.referenceTotalAmount || '-' }}</text>
                                <text>子板（随主板）</text>
                              </view>
                              <view v-if="expandedCostSheetPartKey === child.key" class="cost-sheet-operation-detail">
                                <view class="cost-sheet-operation-title">{{ child.partNo || child.partName || '零件' }} 工序明细</view>
                                <view class="cost-sheet-operation-row head">
                                  <text>工序序号</text>
                                  <text>工序中文名称</text>
                                  <text>英文编码</text>
                                  <text>工序工时</text>
                                  <text>工序参考价格</text>
                                </view>
                                <view v-for="(operation, opIndex) in child.operations" :key="`${child.key}-op-${opIndex}`" class="cost-sheet-operation-row">
                                  <text>{{ operation.sequence || opIndex + 1 }}</text>
                                  <text>{{ operation.name || '-' }}</text>
                                  <text>{{ operation.code || '-' }}</text>
                                  <text>{{ operation.hours || '未提供' }}</text>
                                  <text>{{ operation.referencePrice || '-' }}</text>
                                </view>
                                <view v-if="!child.operations.length" class="cost-sheet-operation-empty">暂无工序明细</view>
                              </view>
                            </block>
                          </template>
                        </block>
                      </view>
                    </scroll-view>
                  </view>
                </block>
              </view>
            </view>
          </view>
          <view v-else class="preview-sheet" :style="{ minWidth: `${Math.max(activePreviewColumns.length * 160, 900)}rpx` }">
            <view class="preview-sheet-head">
              <text>{{ activePreviewSheet.name || '报价单' }}</text>
              <text>{{ costSheetPreviewFootText(activeCostSheetPreview, true) }}</text>
            </view>
            <scroll-view class="preview-table-scroll" scroll-x :show-scrollbar="true">
              <view class="preview-table">
                <view class="preview-row preview-head">
                  <text v-for="column in activePreviewColumns" :key="column.key">{{ column.label }}</text>
                </view>
                <view v-for="(row, rowIndex) in activePreviewRows" :key="`preview-row-${rowIndex}`" class="preview-row">
                  <text v-for="(column, columnIndex) in activePreviewColumns" :key="`${rowIndex}-${column.key}`">{{ costSheetCellText(costSheetRowCell(row, column, columnIndex)) }}</text>
                </view>
              </view>
            </scroll-view>
          </view>
        </scroll-view>
        <view class="preview-dialog-foot">
          <view v-if="costSheetOutsourceError" class="preview-dialog-error">{{ costSheetOutsourceError }}</view>
          <view class="preview-dialog-foot-main">
            <view class="preview-dialog-workflow-summary">
              <text>委外交期与模具交期按模具设置</text>
              <text>已选 {{ costSheetSelectedPartKeys.length }} 个零件 · 涉及 {{ costSheetSelectedMoldNos.length }} 个模具 · {{ costSheetDueSummary }}</text>
            </view>
            <view class="preview-dialog-actions">
              <button :disabled="costSheetLaunching || costSheetDueTimesSaving" @click="confirmCostSheetDueTimes">{{ costSheetDueTimesSaving ? '保存中...' : '确认交期' }}</button>
              <button class="primary" :disabled="!costSheetSelectedPartKeys.length || !costSheetDueTimesConfirmed || costSheetLaunching || costSheetDueTimesSaving" @click="launchSelectedCostSheetOutsource">委外（{{ costSheetSelectedPartKeys.length }}）</button>
            </view>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="costSheetDueDialog" type="center" background-color="transparent" :is-mask-click="false">
      <view class="cost-sheet-due-dialog">
        <view class="cost-sheet-due-head">
          <view>
            <text class="cost-sheet-due-kicker">核算清单统一预排产</text>
            <text class="cost-sheet-due-title">选择预排方式</text>
          </view>
          <button @click="cancelCostSheetPreplanOptions">
            <image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" />
          </button>
        </view>
        <view class="cost-sheet-due-body">
          <view class="cost-sheet-due-field">
            <text>预排方式</text>
            <view class="cost-sheet-mode-options">
              <button
                v-for="item in costSheetPreplanGranularityOptions"
                :key="item.value"
                :class="costSheetPreplanGranularity === item.value ? 'active' : ''"
                @click="costSheetPreplanGranularity = item.value"
              >
                <view></view>
                <text>{{ item.label }}</text>
              </button>
            </view>
          </view>
          <text class="cost-sheet-due-tip">本批 {{ activeCostSheetPreview.fileCount || 1 }} 份核算清单将使用提前零件委外卡片中设置的各模具交期；按工序会为每道工序生成预排产工单，确认审批并批量排程时再转正式工单并执行 APS 排程。</text>
        </view>
        <view class="cost-sheet-due-foot">
          <button @click="cancelCostSheetPreplanOptions">取消</button>
          <button class="primary" @click="confirmCostSheetPreplanOptions">开始统一预排产</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="preplanDialog" type="center" background-color="transparent">
      <view class="preplan-dialog">
        <view class="preplan-dialog-head">
          <view>
            <text class="preplan-dialog-kicker">{{ activePreplanSection.variant === 'session' ? '与预排产工作台共用同一结果' : '排产工具' }}</text>
            <text class="preplan-dialog-title">{{ activePreplanSection.title || '预排产明细' }}</text>
          </view>
          <button class="preplan-dialog-close" @click="closePreplanDialog">
            <image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" />
          </button>
        </view>
        <view class="preplan-dialog-toolbar">
          <text>{{ preplanDialogToolbarText(activePreplanSection) }}</text>
          <text v-if="activePreplanSection.variant === 'approval'" class="preplan-dialog-project-due">
            项目交期：{{ activePreplanSection.projectDueDate || '未设置' }}
          </text>
          <view v-if="activePreplanSection.variant === 'approval'" class="preplan-dialog-actions">
            <button @click="preplanDueOpen = !preplanDueOpen">委外交期</button>
            <button @click="togglePreplanAddPanel">添加委外</button>
          </view>
          <text v-else-if="activePreplanSection.extra">{{ activePreplanSection.extra }}</text>
        </view>
        <scroll-view class="preplan-dialog-body" scroll-y :show-scrollbar="true">
          <view v-if="activePreplanSection.variant === 'receiptDetail'" class="preplan-dialog-section preplan-result-detail-section">
            <view class="preplan-result-detail-tabs">
              <button
                v-for="tab in preplanResultDetailTabs"
                :key="tab.key"
                :class="preplanResultDetailTab === tab.key ? 'active' : ''"
                @click="preplanResultDetailTab = tab.key"
              >{{ tab.title }}</button>
            </view>
            <view v-if="preplanResultDetailTab === 'parts'" class="preplan-result-detail-panel">
              <view v-if="activeReceiptPreplanRows.length" class="preplan-result-preplan-list">
                <view v-for="(displayRow, index) in activeReceiptPreplanDisplayRows" :key="costSheetReceiptPreplanDisplayKey(displayRow, index)" :class="['preplan-result-preplan-card', displayRow.isChild ? 'is-child' : '']">
                  <view class="preplan-result-preplan-head" @click="toggleReceiptPreplanRow(displayRow.row, index)">
                    <view>
                      <text>{{ costSheetPreplanRowTitle(displayRow.row) }}</text>
                      <text>{{ displayRow.sequence }} · {{ costSheetReceiptPreplanBoardLabel(displayRow.row, displayRow.children, displayRow.isChild) }}</text>
                    </view>
                    <view>
                      <text>{{ costSheetPreplanOperations(displayRow.row).length }} 道工序</text>
                      <uni-icons :type="isReceiptPreplanRowExpanded(displayRow.row, index) ? 'up' : 'down'" size="14" color="#64748b" />
                    </view>
                  </view>
                  <view class="preplan-result-preplan-meta">
                    <text>交期：{{ costSheetReceiptPreplanDueText(displayRow.row) }}</text>
                    <text>物料：{{ costSheetReceiptPreplanMaterialText(displayRow.row) }}</text>
                  </view>
                  <text v-if="costSheetReceiptPreplanNoteText(displayRow.row)" class="preplan-result-preplan-note">说明：{{ costSheetReceiptPreplanNoteText(displayRow.row) }}</text>
                  <text class="preplan-result-preplan-route">工艺路线：{{ costSheetReceiptPreplanRouteText(displayRow.row) }}</text>
                  <view v-if="displayRow.children.length" class="preplan-result-child-toggle" @click.stop="toggleReceiptPreplanChildren(displayRow.groupKey)">
                    <text>{{ isReceiptPreplanChildrenOpen(displayRow.groupKey) ? '收起' : '展开' }}子板</text>
                    <text>{{ displayRow.children.length }} 个</text>
                  </view>
                  <view v-if="isReceiptPreplanRowExpanded(displayRow.row, index)" class="preplan-result-operation-list">
                    <template v-if="costSheetPreplanOperations(displayRow.row).length">
                      <view v-for="(operation, operationIndex) in costSheetPreplanOperations(displayRow.row)" :key="`receipt-operation-${index}-${operationIndex}`" class="preplan-result-operation-card">
                        <view>
                          <text>{{ operationIndex + 1 }} · {{ costSheetOperationText(operation) }}</text>
                          <text>{{ costSheetReceiptOperationModeText(operation) }}</text>
                        </view>
                        <text>设备：{{ costSheetReceiptOperationEquipmentText(operation) }}</text>
                        <text>工时：{{ costSheetReceiptOperationHoursText(operation) }}</text>
                      </view>
                    </template>
                    <view v-else class="preplan-result-operation-empty">暂无工序明细</view>
                  </view>
                </view>
              </view>
              <view v-else class="preplan-dialog-empty">暂无预排产明细</view>
            </view>
            <view v-else-if="preplanResultDetailTab === 'schedule'" class="preplan-result-detail-panel">
              <text v-if="activePreplanSection.scheduleSummary" class="preplan-result-schedule-summary">{{ activePreplanSection.scheduleSummary }}</text>
              <view v-if="activeReceiptScheduleRows.length" class="preplan-result-schedule-list">
                <view class="preplan-result-schedule-heading">
                  <text>设备时间安排</text>
                  <text>{{ activeReceiptScheduleRows.length }} 条</text>
                </view>
                <view v-for="(row, index) in activeReceiptScheduleRows" :key="`receipt-schedule-${index}`" class="preplan-result-schedule-card">
                  <view>
                    <text>{{ costSheetReceiptScheduleMoldText(row) }} · {{ costSheetReceiptScheduleOrderText(row) }}</text>
                    <text>{{ costSheetReceiptScheduleResultText(row) }}</text>
                  </view>
                  <text>{{ costSheetPreplanReceiptOperationLabel(row) }}</text>
                  <view>
                    <text>设备：{{ costSheetReceiptScheduleDeviceText(row) }}</text>
                    <text>产线：{{ costSheetReceiptScheduleLineText(row) }}</text>
                  </view>
                  <view>
                    <text>开始：{{ costSheetReceiptScheduleTimeText(row, 'start') }}</text>
                    <text>结束：{{ costSheetReceiptScheduleTimeText(row, 'end') }}</text>
                  </view>
                </view>
              </view>
              <view v-else class="preplan-dialog-empty">暂无设备排程与交期记录</view>
            </view>
            <view v-else-if="preplanResultDetailTab === 'processing'" class="preplan-result-detail-panel preplan-processing-panel">
              <view class="preplan-processing-group">
                <text>文件处理</text>
                <view v-if="activeReceiptFileRows.length" class="preplan-result-row-list">
                  <view v-for="(row, index) in activeReceiptFileRows" :key="`receipt-file-${index}`" class="preplan-receipt-row">
                    <text>{{ firstText(row.fileName, row.file_name, row.originalFilename, row.original_filename, '核算清单文件') }}</text>
                    <text>{{ costSheetPreplanFileStatusLabel(row) }}：{{ firstText(row.message, row.reason, row.error, '已处理') }}</text>
                  </view>
                </view>
                <view v-else class="preplan-dialog-empty compact">暂无文件处理记录</view>
              </view>
              <view class="preplan-processing-group">
                <text>未单独生成预排单的清单行（{{ activeReceiptSkippedRows.length }} 条）</text>
                <view v-if="activeReceiptSkippedRows.length" class="preplan-result-row-list">
                  <view v-for="(row, index) in activeReceiptSkippedRows" :key="`receipt-skipped-${index}`" class="preplan-receipt-row">
                    <text>{{ costSheetPreplanRowTitle(row) }}</text>
                    <text>{{ costSheetPreplanRowDesc(row, 'skipped') }}</text>
                  </view>
                </view>
                <view v-else class="preplan-dialog-empty compact">没有未生成记录</view>
              </view>
            </view>
            <view v-else class="preplan-result-detail-panel preplan-technical-panel">
              <view class="preplan-session-stat-grid">
                <view v-for="stat in activeReceiptStats" :key="`receipt-stat-${stat.label}`">
                  <text>{{ stat.value }}</text>
                  <text>{{ stat.label }}</text>
                </view>
              </view>
              <text>这里展示本次清单的处理结果，帮助确认哪些零件已识别、哪些工序已安排，以及是否有交期或委外事项需要跟进。</text>
              <text>人员排班：已为 {{ activeReceiptPersonnelCount }} 道工序安排人员；设备建议 {{ activeReceiptEquipmentCount }} 条；委外建议 {{ activeReceiptOutsourceCount }} 条。</text>
            </view>
          </view>
          <view v-else-if="activePreplanSection.variant === 'resourceCheck'" class="preplan-dialog-section preplan-resource-check-section">
            <text class="preplan-resource-summary">{{ activePreplanSection.summary }}</text>
            <text class="preplan-resource-hint">{{ activePreplanSection.hint }}</text>
            <view class="preplan-resource-opinions">
              <text>检查意见</text>
              <view v-for="(row, index) in activeResourceCheckRows" :key="`resource-check-${index}`" class="preplan-resource-opinion-card">
                <view>
                  <text>{{ row.label }}</text>
                  <text>{{ row.count }} 项</text>
                </view>
                <text>{{ row.reason }}</text>
              </view>
              <view v-if="!activeResourceCheckRows.length" class="preplan-resource-opinion-empty">
                <text>没有返回检查明细</text>
                <text>本次检查未返回可展示的设备、零件或预排单明细。</text>
              </view>
            </view>
          </view>
          <view v-else-if="!activePreplanRows.length && activePreplanSection.variant !== 'approval'" class="preplan-dialog-empty">{{ activePreplanSection.emptyText || '暂无明细' }}</view>
          <view v-else-if="activePreplanSection.variant === 'approval'" class="preplan-dialog-section">
            <view v-if="preplanDueOpen" class="preplan-due-panel">
              <view class="preplan-due-field-head">
                <text>委外交期 <text class="preplan-required-mark">*</text></text>
                <text>必填；应用于本次确认的全部委外工单</text>
              </view>
              <picker mode="date" :value="preplanDefaultDueDate" @change="changePreplanDefaultDueDate">
                <view :class="preplanDefaultDueDate ? 'preplan-date-picker' : 'preplan-date-picker placeholder'">
                  {{ preplanDefaultDueDate || '年 / 月 / 日' }}
                </view>
              </picker>
              <button class="preplan-due-clear" :disabled="!preplanDefaultDueDate" @click="setPreplanDefaultDueDate('')">清空</button>
              <text class="preplan-due-project-hint">
                无委外项时自动使用项目交期 {{ activePreplanSection.projectDueDate || '（未设置）' }}；有委外项时请单独填写委外交期。
              </text>
            </view>
            <view v-if="preplanDueTaskFailureText(preplanDueTask)" class="preplan-due-failure">
              <text>{{ preplanDueTaskFailureText(preplanDueTask) }}</text>
            </view>
            <view v-if="preplanDueTask" class="preplan-due-progress">
              <view class="preplan-due-progress-head">
                <text>{{ preplanDueTaskStageText(preplanDueTask) }}</text>
                <view class="preplan-due-progress-head-meta">
                  <text>{{ preplanDueTaskPercent(preplanDueTask) }}%</text>
                  <text>耗时 {{ preplanDueTaskElapsedText(preplanDueTask, preplanDueTaskClock) }}</text>
                </view>
              </view>
              <view class="preplan-due-progress-track">
                <view class="preplan-due-progress-fill" :style="{ width: `${preplanDueTaskBarPercent(preplanDueTask)}%` }"></view>
              </view>
              <view class="preplan-due-progress-meta">
                <text>正式工单排程处理 {{ preplanDueTaskFormalProgressValue(preplanDueTask) }}</text>
                <text>已排定 {{ preplanDueTaskScheduledProgressValue(preplanDueTask) }}</text>
                <text>未排定 {{ preplanDueTaskUnscheduledCount(preplanDueTask) }}</text>
                <text>失败 {{ preplanDueTaskNumber(preplanDueTask, 'failedCount', 'failed_count') }}</text>
              </view>
            </view>
            <view v-if="preplanAddOpen" class="preplan-add-selector">
              <view class="preplan-add-type-row">
                <text>委外类型</text>
                <view class="preplan-add-type-tabs">
                  <button :class="preplanAddScope === 'part' ? 'active' : ''" @click="changePreplanAddScope('part')">零件委外</button>
                  <button :class="preplanAddScope === 'operation' ? 'active' : ''" @click="changePreplanAddScope('operation')">工序委外</button>
                </view>
              </view>
              <view class="preplan-add-picker-grid">
                <view class="preplan-add-column">
                  <text class="preplan-add-column-title">选择工单</text>
                  <scroll-view class="preplan-add-list" scroll-y>
                    <button
                      v-for="(row, index) in preplanAddRows"
                      :key="`preplan-add-row-${index}`"
                      :class="costSheetPreplanRowKey(row) === preplanAddSelectedRowKey ? 'active' : ''"
                      @click="selectPreplanAddRow(row)"
                    >
                      {{ costSheetApprovalOrderTitle(row) }}
                    </button>
                  </scroll-view>
                </view>
                <view class="preplan-add-column">
                  <text class="preplan-add-column-title">选择工序</text>
                  <scroll-view class="preplan-add-list" scroll-y>
                    <button
                      v-for="(operation, opIndex) in preplanAddOperations"
                      :key="`preplan-add-operation-${opIndex}`"
                      :class="preplanAddScope === 'operation' && preplanAddOperationSelected(operation, opIndex) ? 'active' : ''"
                      @click="togglePreplanAddOperation(operation, opIndex)"
                    >
                      {{ costSheetOperationText(operation) }}
                    </button>
                  </scroll-view>
                </view>
              </view>
              <view class="preplan-add-selector-actions">
                <button @click="cancelPreplanAddOutsource">取消</button>
                <button class="primary" :disabled="!preplanAddConfirmable" @click="confirmPreplanAddOutsource">确认添加</button>
              </view>
            </view>
            <view class="preplan-approval-filter">
              <view class="preplan-approval-filter-field">
                <text>搜索零件</text>
                <view class="preplan-approval-search-input">
                  <uni-icons type="search" size="15" color="#64748b" />
                  <input v-model="preplanApprovalPartSearch" confirm-type="search" placeholder="零件号或零件名称" />
                </view>
              </view>
              <view class="preplan-approval-filter-field preplan-approval-filter-select">
                <text>筛选</text>
                <picker mode="selector" :range="preplanApprovalFilterLabels" :value="preplanApprovalFilterIndex" @change="changePreplanApprovalFilter">
                  <view class="preplan-approval-filter-picker">
                    <text>{{ preplanApprovalFilterLabel }}</text>
                    <uni-icons type="down" size="14" color="#64748b" />
                  </view>
                </picker>
              </view>
              <text class="preplan-approval-filter-count">显示 {{ activeApprovalDisplayedRowCount }} / {{ activeApprovalTotalRowCount }} 个零件</text>
            </view>
            <view v-if="activeApprovalProjectGroups.length" class="preplan-approval-group-list">
              <view
                v-for="projectGroup in activeApprovalProjectGroups"
                :key="projectGroup.key"
                class="preplan-approval-group project"
              >
                <view class="preplan-approval-group-head" @click="toggleSkippedGroup(projectGroup.key)">
                  <view>
                    <text>项目号：{{ projectGroup.projectNo }}</text>
                    <text>{{ projectGroup.moldGroups.length }} 个模具 · {{ projectGroup.rows.length }} 个预排产工单</text>
                  </view>
                  <view>
                    <uni-icons :type="openedSkippedGroups.includes(projectGroup.key) ? 'up' : 'down'" size="15" color="#2563eb" />
                  </view>
                </view>
                <view v-if="openedSkippedGroups.includes(projectGroup.key)" class="preplan-approval-order-list">
                  <view
                    v-for="moldGroup in projectGroup.moldGroups"
                    :key="moldGroup.key"
                    class="preplan-approval-mold-group"
                  >
                    <view class="preplan-approval-mold-head" @click="toggleSkippedGroup(moldGroup.key)">
                      <view>
                        <text>模具号：{{ moldGroup.moldNo }}</text>
                        <text>{{ moldGroup.rows.length }} 个预排产工单</text>
                      </view>
                      <view>
                        <text>交期：{{ preplanMoldDueDate(moldGroup) || '未设置' }}</text>
                        <button class="preplan-mold-due-button" :disabled="preplanMoldDueRefreshing" @click.stop="openPreplanMoldDueEditor(moldGroup)">更改交期</button>
                        <uni-icons :type="openedSkippedGroups.includes(moldGroup.key) ? 'up' : 'down'" size="15" color="#2563eb" />
                      </view>
                    </view>
                    <view v-if="openedSkippedGroups.includes(moldGroup.key)" class="preplan-approval-order-list">
                      <view
                        v-for="boardGroup in moldGroup.boardGroups"
                        :key="boardGroup.key"
                        :class="boardGroup.rawKey === 'shared' ? 'preplan-approval-group shared' : 'preplan-approval-group independent'"
                      >
                        <view class="preplan-approval-group-head" @click="toggleSkippedGroup(boardGroup.key)">
                          <view>
                            <text>{{ boardGroup.label }}</text>
                            <text>{{ boardGroup.rows.length }} 个预排产工单</text>
                          </view>
                          <view>
                            <uni-icons :type="openedSkippedGroups.includes(boardGroup.key) ? 'up' : 'down'" size="15" color="#2563eb" />
                          </view>
                        </view>
                        <view v-if="openedSkippedGroups.includes(boardGroup.key)" class="preplan-approval-row-list">
                          <view v-for="(row, index) in boardGroup.rows" :key="`approval-${boardGroup.key}-${index}`" class="preplan-approval-card">
                            <view class="preplan-approval-head" @click="toggleSkippedGroup(costSheetApprovalRowToggleKey(boardGroup.key, row, index))">
                              <view>
                                <text>{{ costSheetApprovalOrderTitle(row) }}</text>
                                <text>{{ costSheetApprovalScopeSummary(row) }}</text>
                              </view>
                              <view>
                                <text>{{ costSheetApprovalStatusText(row) }}</text>
                                <uni-icons :type="openedSkippedGroups.includes(costSheetApprovalRowToggleKey(boardGroup.key, row, index)) ? 'up' : 'down'" size="15" color="#2563eb" />
                              </view>
                            </view>
                            <view v-if="openedSkippedGroups.includes(costSheetApprovalRowToggleKey(boardGroup.key, row, index))" class="preplan-approval-detail">
                              <text class="preplan-approval-process">{{ costSheetApprovalProcessText(row) }}</text>
                              <text v-if="costSheetApprovalSourceText(row)" class="preplan-approval-source">来源预排产：{{ costSheetApprovalSourceText(row) }}</text>
                              <label class="preplan-reason-field">
                                <text>委外原因</text>
                                <input
                                  :value="costSheetApprovalReasonValue(row)"
                                  :disabled="costSheetPreplanApprovalDone(row) || !costSheetSelectedOutsourceItems(row).length"
                                  @input="updatePreplanApprovalReason(row, $event)"
                                />
                              </label>
                              <view v-if="costSheetPreplanOperations(row).length" class="preplan-operation-choice-list">
                                <button
                                  v-for="(operation, opIndex) in costSheetPreplanOperations(row)"
                                  :key="`approval-op-${boardGroup.key}-${index}-${opIndex}`"
                                  :class="costSheetOperationSelected(row, operation, opIndex) ? 'preplan-operation-choice active' : 'preplan-operation-choice'"
                                  @click.stop="togglePreplanOperationSelection(row, operation, opIndex)"
                                >
                                  {{ costSheetOperationText(operation) }}
                                </button>
                              </view>
                              <view v-else class="preplan-operation-empty">暂无可选择工序</view>
                              <view class="preplan-approval-actions">
                                <button @click.stop="togglePreplanWholeOutsource(row)">{{ costSheetApprovalWholeSelected(row) ? '取消委外' : '设为整体委外' }}</button>
                                <button @click.stop="clearPreplanOperationSelection(row)">删除建议</button>
                              </view>
                            </view>
                          </view>
                        </view>
                      </view>
                    </view>
                  </view>
                </view>
              </view>
            </view>
            <view v-else class="preplan-dialog-empty">{{ activePreplanRows.length ? '没有匹配的零件' : (activePreplanSection.emptyText || '暂无可审批转正式排产的工单') }}</view>
          </view>
          <view v-else-if="activePreplanSection.variant === 'session'" class="preplan-dialog-section preplan-session-section">
            <view class="preplan-session-toolbar">
              <view>
                <text>预排会话</text>
                <picker mode="selector" :range="activePreplanSessionOptions" :value="selectedPreplanSessionIndex" @change="changePreplanSession">
                  <view class="preplan-session-picker">
                    <text>{{ selectedPreplanSessionId || '请选择预排会话' }}</text>
                    <uni-icons type="down" size="14" color="#64748b" />
                  </view>
                </picker>
              </view>
              <button :disabled="!selectedPreplanSessionId" @click="openSelectedPreplanWorkbench">打开预排产工作台</button>
            </view>
            <view v-if="preplanSessionLoading" class="preplan-dialog-empty">正在读取预排会话...</view>
            <view v-else-if="preplanSessionError" class="preplan-dialog-empty">{{ preplanSessionError }}</view>
            <view v-else-if="preplanSessionResult" class="preplan-session-result">
              <view class="preplan-session-stat-grid">
                <view v-for="stat in preplanSessionStats(preplanSessionResult)" :key="stat.label">
                  <text>{{ stat.value }}</text>
                  <text>{{ stat.label }}</text>
                </view>
              </view>
              <scroll-view scroll-x class="preplan-session-table-scroll" :show-scrollbar="true">
                <view class="preplan-session-table">
                  <view class="preplan-session-tr preplan-session-th">
                    <text>序号</text>
                    <text>工序</text>
                    <text>面别</text>
                    <text>设备</text>
                    <text>开始</text>
                    <text>结束</text>
                    <text>类型</text>
                    <text>未排原因</text>
                  </view>
                  <view v-for="(task, index) in preplanSessionTasks(preplanSessionResult)" :key="preplanSessionTaskKey(task, index)" class="preplan-session-tr">
                    <text>{{ displayValue(firstText(task.sequence, task.seq, index + 1)) }}</text>
                    <text>{{ displayValue(firstText(task.operation, task.operation_name, task.process_type, task.processName, task.process_name)) }}</text>
                    <text>{{ displayValue(firstText(task.face_name, task.faceName, task.face), '-') }}</text>
                    <text>{{ displayValue(firstText(task.resource_id, task.resourceId, task.resource, task.device, task.deviceName, task.device_name, task.is_outsourced ? '委外' : ''), '-') }}</text>
                    <text>{{ displayValue(firstText(task.startdate, task.startDate, task.start_time, task.startTime), '-') }}</text>
                    <text>{{ displayValue(firstText(task.enddate, task.endDate, task.end_time, task.endTime), '-') }}</text>
                    <text>{{ preplanSessionTaskType(task) }}</text>
                    <text>{{ displayValue(firstText(task.unscheduled_reason, task.unscheduledReason, task.reason, task.message), '-') }}</text>
                  </view>
                </view>
              </scroll-view>
              <view v-if="!preplanSessionTasks(preplanSessionResult).length" class="preplan-dialog-empty">该会话暂无工序任务</view>
              <view class="preplan-session-suggestions">
                <text>委外建议</text>
                <view v-if="preplanSessionSuggestions(preplanSessionResult).length">
                  <text v-for="(suggestion, index) in preplanSessionSuggestions(preplanSessionResult)" :key="`session-suggestion-${index}`">
                    {{ displayValue(firstText(suggestion.operation_name, suggestion.operationName, suggestion.target_name, suggestion.targetName), '-') }}：{{ displayValue(firstText(suggestion.reason, suggestion.outsourceReason, suggestion.outsource_reason), '-') }}
                  </text>
                </view>
                <view v-else><text>暂无委外建议</text></view>
              </view>
            </view>
          </view>
          <view v-else-if="activePreplanSection.variant === 'operationReceipt'" class="preplan-dialog-section preplan-receipt-section">
            <view v-if="activePreplanSection.extra" class="preplan-receipt-summary">{{ activePreplanSection.extra }}</view>
            <view v-for="(row, index) in activePreplanRows" :key="`receipt-${index}`" class="preplan-receipt-row">
              <text>{{ firstText(row.workOrderNo, row.work_order_no, row.orderNo, row.order_no, '预排工单') }} · {{ firstText(row.operationName, row.operation_name, row.operationNo, row.operation_no, row.operation, '工序') }}</text>
              <text v-if="row.equipmentId || row.equipment_id">设备：{{ firstText(row.equipmentId, row.equipment_id) }}</text>
              <text v-if="row.startTime || row.start_time || row.endTime || row.end_time">时间：{{ formatPreplanDateTimeText(firstText(row.startTime, row.start_time)) }} ~ {{ formatPreplanDateTimeText(firstText(row.endTime, row.end_time)) }}</text>
            </view>
          </view>
          <view v-else-if="activePreplanSection.variant === 'skipped'" class="preplan-dialog-section">
            <view v-for="group in activeSkippedGroups" :key="group.reason" class="preplan-skip-group">
              <view class="preplan-skip-summary" @click="toggleSkippedGroup(group.reason)">
                <text>{{ group.reason }}</text>
                <view>
                  <text>{{ group.rows.length }} 个</text>
                  <uni-icons :type="openedSkippedGroups.includes(group.reason) ? 'up' : 'down'" size="15" color="#64748b" />
                </view>
              </view>
              <view v-if="openedSkippedGroups.includes(group.reason)" class="preplan-skip-list">
                <view v-for="(row, index) in group.rows" :key="`skip-${group.reason}-${index}`" class="preplan-skip-row">
                  <text>{{ costSheetPreplanRowTitle(row) }}</text>
                </view>
              </view>
            </view>
          </view>
          <view v-else-if="activePreplanSection.variant === 'preplan'" class="preplan-dialog-section">
            <view v-for="group in activePreplanReasonGroups" :key="group.reason" class="preplan-skip-group">
              <view class="preplan-skip-summary" @click="toggleSkippedGroup(group.reason)">
                <text>{{ group.reason }}</text>
                <view>
                  <text>{{ group.rows.length }} 个工单</text>
                  <uni-icons :type="openedSkippedGroups.includes(group.reason) ? 'up' : 'down'" size="15" color="#64748b" />
                </view>
              </view>
              <view v-if="openedSkippedGroups.includes(group.reason)" class="preplan-skip-list">
                <view v-for="(row, index) in group.rows" :key="`preplan-${group.reason}-${index}`" class="preplan-detail-card">
                  <view class="preplan-detail-summary" @click="toggleSkippedGroup(costSheetPreplanDialogRowKey(group.reason, row, index))">
                    <text>{{ costSheetPreplanDialogOrderLabel(row) }}</text>
                    <view>
                      <text>{{ costSheetPreplanDialogPartLabel(row) }}</text>
                      <uni-icons :type="openedSkippedGroups.includes(costSheetPreplanDialogRowKey(group.reason, row, index)) ? 'up' : 'down'" size="15" color="#64748b" />
                    </view>
                  </view>
                  <view v-if="openedSkippedGroups.includes(costSheetPreplanDialogRowKey(group.reason, row, index))" class="preplan-detail-body">
                    <text class="preplan-detail-title">{{ costSheetPreplanDialogPrimaryLabel(row) }}</text>
                    <text v-if="costSheetPreplanDialogStatus(row)" class="preplan-detail-subtitle">{{ costSheetPreplanDialogStatus(row) }}</text>
                    <text v-if="costSheetPreplanDialogSharedText(row)" class="preplan-detail-subtitle">{{ costSheetPreplanDialogSharedText(row) }}</text>
                    <view class="preplan-detail-meta">
                      <text v-if="costSheetPreplanDialogPreplanNo(row)">预排产编号：{{ costSheetPreplanDialogPreplanNo(row) }}</text>
                      <text>零件号：{{ costSheetPreplanDialogPartLabel(row) }}</text>
                    </view>
                    <view class="preplan-operation-fold">
                      <view class="preplan-operation-fold-summary" @click="toggleSkippedGroup(costSheetPreplanDialogOperationKey(group.reason, row, index))">
                        <text>工序明细</text>
                        <view>
                          <text>{{ costSheetPreplanOperations(row).length }} 道</text>
                          <uni-icons :type="openedSkippedGroups.includes(costSheetPreplanDialogOperationKey(group.reason, row, index)) ? 'up' : 'down'" size="15" color="#64748b" />
                        </view>
                      </view>
                      <view v-if="openedSkippedGroups.includes(costSheetPreplanDialogOperationKey(group.reason, row, index)) && costSheetPreplanOperations(row).length" class="preplan-operation-list">
                        <view v-for="(operation, opIndex) in costSheetPreplanOperations(row)" :key="`preplan-operation-${index}-${opIndex}`" class="preplan-operation-row">
                          <text>工序：{{ costSheetOperationText(operation) }}</text>
                          <text>设备：{{ costSheetOperationDeviceText(operation) }}</text>
                        </view>
                      </view>
                      <view v-else-if="openedSkippedGroups.includes(costSheetPreplanDialogOperationKey(group.reason, row, index))" class="preplan-operation-empty">暂无工序明细</view>
                    </view>
                  </view>
                </view>
              </view>
            </view>
          </view>
          <view v-else class="preplan-dialog-section">
            <view v-for="(row, index) in activePreplanRows" :key="`preplan-dialog-${index}`" class="preplan-detail-card">
              <text class="preplan-detail-title">{{ costSheetPreplanRowTitle(row) }}</text>
              <text class="preplan-detail-part">{{ costSheetPreplanPartLabel(row) }}</text>
              <view v-if="costSheetPreplanOperations(row).length" class="preplan-operation-list">
                <view v-for="(operation, opIndex) in costSheetPreplanOperations(row)" :key="`operation-${index}-${opIndex}`" class="preplan-operation-row">
                  <text>工序：{{ costSheetOperationText(operation) }}</text>
                  <text>设备：{{ costSheetOperationDeviceText(operation) }}</text>
                </view>
              </view>
              <view v-else class="preplan-operation-empty">暂无工序明细</view>
            </view>
          </view>
        </scroll-view>
        <view v-if="activePreplanSection.variant === 'approval'" class="preplan-approval-footer">
          <button class="preplan-footer-action" :disabled="preplanDueSubmitting || preplanDueTaskRunning" @click="openPreplanMaterialReminderEditor">
            备料提醒：{{ preplanMaterialReminderTime || '18:00' }}
          </button>
          <button class="preplan-footer-action" :disabled="preplanDueSubmitting || preplanDueTaskRunning" @click="openPreplanScheduleTriggerEditor">
            排产时间：{{ preplanScheduleTriggerText() }}
          </button>
          <button
            :class="canSubmitPreplanDue || preplanDueSubmitting || preplanDueTaskRunning ? 'preplan-due-submit active' : 'preplan-due-submit'"
            :disabled="!canSubmitPreplanDue || preplanDueSubmitting || preplanDueTaskRunning"
            @click="submitPreplanDueConfirmation"
          >
            {{ preplanDueSubmitting || preplanDueTaskRunning ? preplanDueSubmitText : '确认审批并批量排程' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="preplanMoldDueDialog" type="center" background-color="transparent" :is-mask-click="false">
      <view class="preplan-mini-dialog">
        <view class="preplan-mini-head">
          <view>
            <text>模具交期</text>
            <text>更改模具交期</text>
          </view>
          <button :disabled="preplanMoldDueRefreshing" @click="closePreplanMoldDueEditor">
            <image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" />
          </button>
        </view>
        <view class="preplan-mini-body">
          <label class="preplan-mini-field">
            <text>模具号：{{ preplanMoldDueEditor.moldNo || '-' }}</text>
            <picker mode="date" :value="preplanMoldDueEditor.dueDate" :disabled="preplanMoldDueRefreshing" @change="changePreplanMoldDueDate">
              <view :class="preplanMoldDueEditor.dueDate ? 'preplan-date-picker' : 'preplan-date-picker placeholder'">
                {{ preplanMoldDueEditor.dueDate || '年 / 月 / 日' }}
              </view>
            </picker>
            <text>确认后覆盖该模具号的预排产交期，并按新交期刷新委外建议。</text>
          </label>
        </view>
        <view class="preplan-mini-footer">
          <button :disabled="preplanMoldDueRefreshing" @click="closePreplanMoldDueEditor">取消</button>
            <button class="active app-refresh-button" :disabled="preplanMoldDueRefreshing || !preplanMoldDueEditor.dueDate" @click="refreshPreplanMoldDueSuggestions">
              <uni-icons type="refreshempty" size="15" color="#ffffff" />
              <text>{{ preplanMoldDueRefreshing ? '按新交期正排中...' : '确认并刷新建议' }}</text>
            </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="preplanMaterialReminderDialog" type="center" background-color="transparent">
      <view class="preplan-mini-dialog">
        <view class="preplan-mini-head">
          <view>
            <text>物料班次提醒</text>
            <text>设置每日提前备料时间</text>
          </view>
          <button @click="closePreplanMaterialReminderEditor">
            <image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" />
          </button>
        </view>
        <view class="preplan-mini-body">
          <label class="preplan-mini-field">
            <text>白班内提醒时间</text>
            <picker mode="time" :value="preplanMaterialReminderDraft" start="08:00" end="19:59" @change="changePreplanMaterialReminderDraft">
              <view class="preplan-date-picker">{{ preplanMaterialReminderDraft || '18:00' }}</view>
            </picker>
            <text>确认审批并批量排程后立即通知当前所在班次物料；以后每天到达该时间，一次通知当晚夜班和次日白班所需物料。</text>
          </label>
        </view>
        <view class="preplan-mini-footer">
          <button @click="closePreplanMaterialReminderEditor">取消</button>
          <button class="active" :disabled="preplanMaterialReminderSaving || !preplanMaterialReminderDraft" @click="savePreplanMaterialReminderTime">
            {{ preplanMaterialReminderSaving ? '保存中...' : '确认时间' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="preplanScheduleTriggerDialog" type="center" background-color="transparent">
      <view class="preplan-mini-dialog">
        <view class="preplan-mini-head">
          <view>
            <text>预约排产时间</text>
            <text>留空则立即执行</text>
          </view>
          <button @click="closePreplanScheduleTriggerEditor">
            <image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" />
          </button>
        </view>
        <view class="preplan-mini-body">
          <label class="preplan-mini-field">
            <text>排产日期</text>
            <picker mode="date" :value="preplanScheduleTriggerDraftDate" @change="changePreplanScheduleTriggerDraftDate">
              <view :class="preplanScheduleTriggerDraftDate ? 'preplan-date-picker' : 'preplan-date-picker placeholder'">
                {{ preplanScheduleTriggerDraftDate || '年 / 月 / 日' }}
              </view>
            </picker>
          </label>
          <label class="preplan-mini-field">
            <text>排产时间</text>
            <picker mode="time" :value="preplanScheduleTriggerDraftTime" @change="changePreplanScheduleTriggerDraftTime">
              <view :class="preplanScheduleTriggerDraftTime ? 'preplan-date-picker' : 'preplan-date-picker placeholder'">
                {{ preplanScheduleTriggerDraftTime || '--:--' }}
              </view>
            </picker>
          </label>
        </view>
        <view class="preplan-mini-footer">
          <button @click="clearPreplanScheduleTrigger">立即执行</button>
          <button class="active" @click="savePreplanScheduleTrigger">确认预约</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="urgentOrderDialog" type="center" background-color="transparent" :is-mask-click="false">
      <view class="urgent-order-dialog">
        <view class="urgent-order-head">
          <view>
            <text class="urgent-order-title">确认紧急插单</text>
            <text class="urgent-order-subtitle">已按当前上下文预填信息，可直接修改字段，确认后提交排产插单。</text>
          </view>
          <button class="urgent-order-close" @click="closeUrgentOrderDialog">
            <image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" />
          </button>
        </view>
        <scroll-view scroll-y class="urgent-order-body">
          <view class="urgent-form-grid">
            <label class="urgent-field">
              <text>项目号</text>
              <input v-model="urgentForm.project_code" placeholder="M250XXX" />
            </label>
            <label class="urgent-field">
              <text>模具号</text>
              <input v-model="urgentForm.mold_code" placeholder="M250XXX.P1" />
            </label>
            <label class="urgent-field required">
              <text>零件/物料</text>
              <input v-model="urgentForm.item" placeholder="零件名称" />
            </label>
            <label class="urgent-field required">
              <text>数量</text>
              <input v-model.number="urgentForm.quantity" type="number" min="1" placeholder="1" />
            </label>
            <label class="urgent-field required">
              <text>交付日期</text>
              <picker mode="date" :value="urgentForm.due || todayDateText()" :disabled="urgentSubmitting" @change="changeUrgentDueDate">
                <view :class="urgentForm.due ? 'urgent-picker urgent-date-picker' : 'urgent-picker urgent-date-picker placeholder'">
                  <uni-icons type="calendar" size="18" color="#94a3b8" />
                  <text>{{ urgentForm.due || '选择日期' }}</text>
                </view>
              </picker>
            </label>
            <label class="urgent-field">
              <text>插单依据</text>
              <picker :range="urgentBasisOptions" range-key="label" @change="onUrgentBasisChange">
                <view class="urgent-picker">{{ urgentOptionLabel(urgentBasisOptions, urgentForm.insertion_basis) }}</view>
              </picker>
            </label>
            <label class="urgent-field">
              <text>模号优先级</text>
              <picker :range="urgentModelPriorityOptions" range-key="label" @change="onUrgentModelPriorityChange">
                <view class="urgent-picker">{{ urgentOptionLabel(urgentModelPriorityOptions, urgentForm.model_priority) }}</view>
              </picker>
            </label>
            <label class="urgent-field">
              <text>高/中/低优先级</text>
              <picker :range="urgentPriorityOptions" range-key="label" @change="onUrgentPriorityChange">
                <view class="urgent-picker">{{ urgentOptionLabel(urgentPriorityOptions, urgentForm.priority) }}</view>
              </picker>
            </label>
            <label class="urgent-field">
              <text>零件类型</text>
              <picker :range="urgentPartTypeOptions" range-key="label" @change="onUrgentPartTypeChange">
                <view class="urgent-picker">{{ urgentOptionLabel(urgentPartTypeOptions, urgentForm.part_type) }}</view>
              </picker>
            </label>
            <label class="urgent-field">
              <text>钢料</text>
              <input v-model="urgentForm.steel_material" placeholder="如 S136 / 718H" />
            </label>
            <label class="urgent-field urgent-field-wide">
              <text>分类</text>
              <input v-model="urgentForm.classification" placeholder="如 镶件 / 模仁 / 滑块" />
            </label>
          </view>

          <view class="urgent-size-section">
            <text class="urgent-section-label">尺寸</text>
            <view class="urgent-size-grid">
              <input v-model.number="urgentForm.dimension_x" type="number" placeholder="X" />
              <input v-model.number="urgentForm.dimension_y" type="number" placeholder="Y" />
              <input v-model.number="urgentForm.dimension_z" type="number" placeholder="Z" />
            </view>
          </view>

          <view class="urgent-route-section">
            <view class="urgent-route-head">
              <view>
                <text class="urgent-section-label required">插单工序</text>
                <text class="urgent-route-help">切换零件类型会重置默认工序模板，可手动调整工时。</text>
              </view>
              <view class="urgent-route-actions">
                <button @click="resetUrgentRoute">重置模板</button>
                <button class="primary" @click="addUrgentRoute">新增工序</button>
              </view>
            </view>
            <view v-for="(row, index) in urgentForm.process_route" :key="row.uid" class="urgent-route-row">
              <text class="urgent-route-index">#{{ index + 1 }}</text>
              <picker :range="urgentProcessOptions" range-key="label" @change="onUrgentProcessChange(index, $event)">
                <view class="urgent-picker urgent-process-picker">{{ urgentOptionLabel(urgentProcessOptions, row.type) }}</view>
              </picker>
              <input v-model.number="row.hours" type="number" min="0.1" step="0.1" placeholder="工时" />
              <input v-model="row.operation_name" placeholder="工序名称" />
              <input v-model="row.face_name" placeholder="面位" />
              <button class="urgent-route-delete" @click="removeUrgentRoute(index)">删除</button>
            </view>
          </view>

          <label class="urgent-reason required">
            <text>插单原因</text>
            <textarea v-model="urgentForm.reason" placeholder="说明为什么需要插单" />
          </label>
        </scroll-view>
        <view class="urgent-order-foot">
          <button :disabled="urgentSubmitting" @click="closeUrgentOrderDialog">取消</button>
          <button class="primary" :disabled="urgentSubmitting" @click="submitUrgentOrder">
            {{ urgentSubmitting ? '提交中' : '提交紧急插单' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="awardDialog" type="bottom" background-color="transparent">
      <view class="award-dialog">
        <view class="award-dialog-head">
          <view>
            <text class="award-dialog-kicker">委外定标</text>
            <text class="award-dialog-title">提交定标审批</text>
          </view>
          <button class="award-dialog-close" @click="closeAwardDialog">
            <image class="dialog-close-icon" src="/static/close.png" mode="aspectFit" />
          </button>
        </view>
        <view class="award-dialog-body">
          <view class="award-summary">
            <view>
              <text>项目</text>
              <text>{{ awardValues.projectNo || '-' }}</text>
            </view>
            <view>
              <text>供应商</text>
              <text>{{ awardValues.supplierName || '-' }}</text>
            </view>
            <view>
              <text>单价</text>
              <text>{{ awardValues.unitPrice || '-' }}</text>
            </view>
            <view>
              <text>报价</text>
              <text>{{ awardValues.quotationId || awardValues.inquiryId || '-' }}</text>
            </view>
          </view>
          <view class="award-flow-card">
            <text>定标审批流</text>
            <text>提交后将按 ERP 委外定标流程进入审批。</text>
          </view>
          <label class="award-note">
            <text>审批说明</text>
            <textarea v-model="awardForm.note" auto-height placeholder="填写定标说明，提交后同步到审批记录" />
          </label>
        </view>
        <view class="award-dialog-foot">
          <button class="award-cancel" :disabled="awardSubmitting" @click="closeAwardDialog">取消</button>
          <button class="award-submit" :disabled="awardSubmitting || !awardValues.projectNo" @click="submitAwardConfirm">
            {{ awardSubmitting ? '提交中' : '提交定标审批' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="scheduleAdjustmentDialog" type="bottom" background-color="transparent">
      <view class="schedule-adjustment-dialog">
        <view class="schedule-adjustment-head">
          <view>
            <text class="schedule-adjustment-kicker">排产设备调整</text>
            <text class="schedule-adjustment-title">确认调整方案</text>
          </view>
          <button class="schedule-adjustment-close" @click="closeScheduleAdjustmentDialog">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <scroll-view class="schedule-adjustment-body" scroll-y>
          <view v-if="scheduleAdjustmentLoading" class="schedule-adjustment-state">正在加载调整方案...</view>
          <view v-else-if="scheduleAdjustmentError" class="schedule-adjustment-state error">{{ scheduleAdjustmentError }}</view>
          <template v-else-if="scheduleAdjustmentCase">
            <view class="schedule-adjustment-summary">
              <view><text>设备</text><text>{{ displayValue(scheduleAdjustmentCase.resourceId, '待匹配') }}</text></view>
              <view><text>状态</text><text>{{ scheduleAdjustmentStatusLabel(scheduleAdjustmentCase.taskStatus) }}</text></view>
              <view><text>影响工序</text><text>{{ Number(scheduleAdjustmentCase.affectedOperationCount || 0) }} 道</text></view>
              <view><text>预计延期</text><text>{{ Number(scheduleAdjustmentCase.delayedCount || 0) }} 道</text></view>
            </view>
            <view class="schedule-adjustment-cause">
              <text>触发原因</text>
              <text>{{ displayValue(scheduleAdjustmentCase.causeMessage, '排程条件发生变化，需要重新确认。') }}</text>
            </view>
            <view v-if="scheduleAdjustmentCase.staleReason" class="schedule-adjustment-warning">
              {{ scheduleAdjustmentCase.staleReason }}
            </view>
            <view class="schedule-adjustment-section-title">选择执行方案</view>
            <view class="schedule-strategy-list">
              <button
                v-for="strategy in scheduleAdjustmentStrategies"
                :key="strategy.id"
                :class="['schedule-strategy', { selected: selectedScheduleAdjustmentStrategyId === scheduleStrategyId(strategy), disabled: !scheduleStrategyFeasible(strategy) }]"
                :disabled="!scheduleStrategyFeasible(strategy) || scheduleAdjustmentSubmitting"
                @click="selectedScheduleAdjustmentStrategyId = scheduleStrategyId(strategy)"
              >
                <view class="schedule-strategy-title-row">
                  <text>{{ strategy.title }}</text>
                  <text v-if="scheduleStrategyId(strategy) === scheduleAdjustmentCase.recommendedStrategyId" class="schedule-strategy-recommended">推荐</text>
                  <text v-else-if="!scheduleStrategyFeasible(strategy)" class="schedule-strategy-unavailable">不可执行</text>
                </view>
                <text class="schedule-strategy-reason">{{ displayValue(strategy.reason, '已生成仿真方案') }}</text>
                <text class="schedule-strategy-metrics">{{ scheduleStrategyMetrics(strategy) }}</text>
              </button>
            </view>
            <view v-if="selectedScheduleAdjustmentStrategy && scheduleStrategyRequiresExternalAction(selectedScheduleAdjustmentStrategy)" class="schedule-adjustment-warning">
              该方案需要先在人员设备排班配置中确认人员和班次。
            </view>
          </template>
        </scroll-view>
        <view class="schedule-adjustment-foot">
          <button class="schedule-adjustment-cancel" :disabled="scheduleAdjustmentSubmitting" @click="closeScheduleAdjustmentDialog">取消</button>
          <button
            v-if="scheduleAdjustmentCanRefresh"
            class="schedule-adjustment-refresh"
            :disabled="scheduleAdjustmentSubmitting"
            @click="refreshScheduleAdjustmentCase"
          >重新仿真</button>
          <button
            class="schedule-adjustment-submit"
            :disabled="!canApplyScheduleAdjustment || scheduleAdjustmentSubmitting"
            @click="confirmScheduleAdjustment"
          >{{ scheduleAdjustmentSubmitting ? '确认中...' : '确认并更新排程' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="costSheetDirectoryDialog" type="bottom" background-color="transparent" :is-mask-click="false">
      <view class="cost-sheet-directory-dialog">
        <view class="cost-sheet-directory-head">
          <view>
            <text>排产工作台</text>
            <text>选择要处理的核算清单</text>
            <text>先选上级目录，再读取下一层并勾选清单目录。</text>
          </view>
          <button :disabled="costSheetDirectorySelecting" @click="closeCostSheetDirectoryDialog">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view v-if="costSheetDirectoryLoading" class="cost-sheet-directory-state">正在读取可选上级目录...</view>
        <template v-else>
          <view v-if="costSheetDirectoryOptions" class="cost-sheet-directory-receipt">
            <view class="cost-sheet-directory-receipt-title">
              <uni-icons type="checkbox-filled" size="16" color="#0f8a63" />
              <text>目录读取完成</text>
            </view>
            <text>已识别新模目录 {{ costSheetDirectoryOptionCount('newMolds') }} 个，修模/改模日期目录 {{ costSheetDirectoryOptionCount('repairDates') }} 个。</text>
          </view>
          <view class="cost-sheet-directory-filter">
            <uni-icons type="search" size="17" color="#64748b" />
            <input v-model="costSheetDirectoryQuery" placeholder="输入 M26000 或 2026-09-15" />
          </view>
          <scroll-view scroll-y class="cost-sheet-directory-body">
            <view class="cost-sheet-directory-group">
              <view class="cost-sheet-directory-group-title"><text>新模核算清单上级目录</text><text>{{ filteredCostSheetNewMoldDirectories.length }} 个</text></view>
              <view v-if="filteredCostSheetNewMoldDirectories.length" class="cost-sheet-directory-options">
                <button v-for="directory in filteredCostSheetNewMoldDirectories" :key="costSheetDirectoryKey(directory)" :class="['cost-sheet-directory-option', { active: costSheetDirectoryActiveKey === costSheetDirectoryKey(directory) }]" :disabled="costSheetDirectorySelecting" @click="openCostSheetDirectory(directory)">
                  <text>{{ directory.option.moldPrefix }}</text>
                  <text>{{ costSheetDirectoryLoadingKey === costSheetDirectoryKey(directory) ? '正在读取下一级目录...' : costSheetDirectoryChildrenMap[costSheetDirectoryKey(directory)] ? `${costSheetDirectoryChildrenMap[costSheetDirectoryKey(directory)].childDirectoryCount || costSheetDirectoryChildrenMap[costSheetDirectoryKey(directory)].childDirectories?.length || 0} 个下一级目录` : '点击读取下一级目录' }}</text>
                </button>
              </view>
              <text v-else class="cost-sheet-directory-empty">没有匹配的新模目录。</text>
            </view>
            <view class="cost-sheet-directory-group">
              <view class="cost-sheet-directory-group-title"><text>修模/改模核算清单上级目录</text><text>{{ filteredCostSheetRepairDirectories.length }} 个</text></view>
              <view v-if="filteredCostSheetRepairDirectories.length" class="cost-sheet-directory-options">
                <button v-for="directory in filteredCostSheetRepairDirectories" :key="costSheetDirectoryKey(directory)" :class="['cost-sheet-directory-option', { active: costSheetDirectoryActiveKey === costSheetDirectoryKey(directory) }]" :disabled="costSheetDirectorySelecting" @click="openCostSheetDirectory(directory)">
                  <text>{{ directory.option.businessDate }}</text>
                  <text>{{ costSheetDirectoryLoadingKey === costSheetDirectoryKey(directory) ? '正在读取下一级目录...' : costSheetDirectoryChildrenMap[costSheetDirectoryKey(directory)] ? `${costSheetDirectoryChildrenMap[costSheetDirectoryKey(directory)].childDirectoryCount || costSheetDirectoryChildrenMap[costSheetDirectoryKey(directory)].childDirectories?.length || 0} 个下一级目录` : '点击读取下一级目录' }}</text>
                </button>
              </view>
              <text v-else class="cost-sheet-directory-empty">没有匹配的修模/改模日期目录。</text>
            </view>
            <view v-if="costSheetDirectoryActive" class="cost-sheet-directory-group">
              <view class="cost-sheet-directory-group-title"><text>{{ costSheetDirectoryLabel(costSheetDirectoryActive) }} 的下一级目录</text><text>可多选</text></view>
              <view v-if="costSheetDirectoryLoadingKey === costSheetDirectoryActiveKey && !costSheetDirectoryChildrenMap[costSheetDirectoryActiveKey]" class="cost-sheet-directory-state">正在读取下一级目录...</view>
              <view v-else-if="costSheetDirectoryActiveChildren.length" class="cost-sheet-directory-options">
                <view v-for="child in costSheetDirectoryActiveChildren" :key="costSheetChildKey(costSheetDirectoryActive, child)" :class="['cost-sheet-directory-child', { active: costSheetDirectorySelectedKeys.includes(costSheetChildKey(costSheetDirectoryActive, child)) }]" @click="toggleCostSheetDirectoryChild(costSheetDirectoryActive, child)">
                  <view class="cost-sheet-directory-child-check"><uni-icons :type="costSheetDirectorySelectedKeys.includes(costSheetChildKey(costSheetDirectoryActive, child)) ? 'checkbox-filled' : 'circle'" size="18" :color="costSheetDirectorySelectedKeys.includes(costSheetChildKey(costSheetDirectoryActive, child)) ? '#2f7a68' : '#94a3b8'" /></view>
                  <view><text>{{ child.directoryName }}</text><text>{{ costSheetDirectoryChildLoadingKey === costSheetChildKey(costSheetDirectoryActive, child) ? '正在读取目录内核算清单...' : costSheetDirectoryChildFilesMap[costSheetChildKey(costSheetDirectoryActive, child)] ? `${costSheetDirectoryChildFilesMap[costSheetChildKey(costSheetDirectoryActive, child)].fileCount || costSheetDirectoryChildFilesMap[costSheetChildKey(costSheetDirectoryActive, child)].files?.length || 0} 份可排产核算清单` : '点击加载目录内核算清单' }}</text></view>
                </view>
              </view>
              <text v-else class="cost-sheet-directory-empty">该上级目录当前没有可选择的下一级目录。</text>
            </view>
            <view v-if="costSheetDirectoryError" class="cost-sheet-directory-error">{{ costSheetDirectoryError }}</view>
          </scroll-view>
        </template>
        <view class="cost-sheet-directory-foot">
          <button :disabled="costSheetDirectorySelecting" @click="closeCostSheetDirectoryDialog">关闭</button>
          <button class="primary" :disabled="costSheetDirectorySelecting || !costSheetDirectorySelectedFileCount" @click="confirmCostSheetDirectorySelection">{{ costSheetDirectorySelecting ? '正在确认排产...' : `确认排产${costSheetDirectorySelectedFileCount ? `（${costSheetDirectorySelectedEntries.length}个目录 / ${costSheetDirectorySelectedFileCount}份）` : ''}` }}</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS, CAIGOU_API_URL, STORAGE_KEY_TOKEN, STORAGE_KEY_USER_INFO } from '../constants/app'
import { productionPlannerAiConversationApi } from '../api/production/plannerAiConversation'
import { orderSchedulingApi } from '../api/scheduling/orderScheduling'
import { ganttApi } from '../api/scheduling/gantt'
import { machineScheduleApi } from '../api/scheduling/machineSchedule'
import { schedulingDashboardApi } from '../api/scheduling/dashboard'
import { routeAdjustmentApi } from '../api/scheduling/routeAdjustment'
import { capacityReserveApi } from '../api/scheduling/capacityReserve'
import { urgentOrderApi } from '../api/scheduling/urgentOrder'
import { schedulingPreplanApi } from '../api/scheduling/preplan'
import { schedulingExceptionApi } from '../api/scheduling/exceptions'
import { exceptionApi } from '../api/quality/exception'
import { equipmentApi } from '../api/system/equipment'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'

const toast = useToast()
// Keep production planner notices text-only; native error/success icons obscure
// long scheduling feedback in the compact mobile conversation view.
toast.error = (title, duration) => toast.showToast(title, 'none', duration)
const currentMode = ref('todo')
const sessionId = ref('')
const messages = ref([])
const inputText = ref('')
const composerFocused = ref(false)
const composerInputFocused = ref(false)
const loading = ref(false)
const sending = ref(false)
const activeUploadCount = ref(0)
const uploadSubmitting = computed(() => activeUploadCount.value > 0)
const initialized = ref(false)
const scrollIntoView = ref('')
const contentScrollTop = ref(0)
const contentAtBottom = ref(true)
const sessionDrawer = ref(null)
const localSessions = ref([])
const historyRefreshing = ref(false)
const openSessionMenuId = ref('')
const activeUploadViewToken = ref('')
const PAGE_NAV_TITLE = '生产计划工作台'
const roleQueueSummary = ref(null)
const qualityDispatchTodos = ref([])
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const orderRows = ref([])
const pickerOrderRowsRaw = ref([])
const pickerScheduleRows = ref([])
const orderLoading = ref(false)
const orderError = ref('')
const orderQueryDraft = ref('')
const orderQuery = ref('')
const selectedFile = ref(null)
const selectedFiles = ref([])
const uploadType = ref('moldZip')
const costSheetMoldBusinessType = ref('')
const MOLD_ZIP_MAX_SELECT_COUNT = 20
const COST_SHEET_MAX_SELECT_COUNT = 20
const MOLD_ZIP_UPLOAD_CONCURRENCY = 3
const COST_SHEET_MOLD_BUSINESS_TYPES = [
  { value: 'new_mold', label: '新模' },
  { value: 'repair_modify', label: '修模改模' }
]
const UPLOAD_FILE_RULES = {
  moldZip: { label: '模具 ZIP', extensions: ['zip'] },
  costSheet: { label: '核算清单', extensions: ['xls', 'xlsx'] }
}
const workOrderPickerPopup = ref(null)
const ganttDialog = ref(null)
const ganttPartPickerDialog = ref(null)
const ganttInfoDialog = ref(null)
const machineScheduleDialog = ref(null)
const machineDetailDialog = ref(null)
const undoScheduleDialog = ref(null)
const plannerToolsDialog = ref(null)
const plannerToolsOpen = ref(false)
const urgentOrderDialog = ref(null)
const urgentSubmitting = ref(false)
const machineLoading = ref(false)
const machineError = ref('')
const machineRows = ref([])
const machineSearch = ref('')
const machineDateFrom = ref(todayDateText())
const machineDateTo = ref(todayDateText())
const machineScale = ref('day')
const machineCollapsedKeys = ref([])
const machinePage = ref(1)
const machinePageSize = ref(8)
const machineTotal = ref(0)
const machineWindowDays = ref(1)
const machineLoadSummary = ref({})
const machineNowTime = ref(Date.now())
const activeMachineTaskKey = ref('')
const machineTimelineScrollLeft = ref(0)
const machineFocusSnapshot = ref(null)
const machineFocusedContext = ref({})
const machineDetailLoading = ref(false)
const machineDetailData = ref({})
const machineDetailFallbackTask = ref({})
const machineDetailFallbackMachine = ref({})
const undoKeyword = ref('')
const undoReason = ref('')
const undoRows = ref([])
const selectedUndoIds = ref([])
const undoCollapsedNodeKeys = ref([])
const undoLoading = ref(false)
const undoSaving = ref(false)
const undoError = ref('')
const undoNotice = ref('')
const outsourceBatchDialog = ref(null)
const outsourceBatchScope = ref('operation')
const outsourceBatchNo = ref('')
const outsourceBatchTree = ref([])
const outsourceBatchRows = ref([])
const outsourceBatchCheckedKeys = ref([])
const outsourceBatchCollapsedKeys = ref([])
const outsourceBatchLoading = ref(false)
const outsourceBatchSaving = ref(false)
const outsourceBatchError = ref('')
const outsourceBatchDueDate = ref('')
const outsourceBatchDueHour = ref('')
const outsourceBatchMinDate = computed(() => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
})
const outsourceBatchDueHourOptions = computed(() => {
  const now = new Date()
  const minimumHour = outsourceBatchDueDate.value === outsourceBatchMinDate.value ? now.getHours() : 0
  return Array.from({ length: 24 - minimumHour }, (_, index) => `${String(index + minimumHour).padStart(2, '0')}:00`)
})
const outsourceBatchDueHourIndex = computed(() => Math.max(0, outsourceBatchDueHourOptions.value.findIndex((item) => item.startsWith(`${outsourceBatchDueHour.value}:`))))
const outsourceBatchRemark = ref('')
const outsourceBatchProcessType = ref('')
const outsourceBatchProcessOptions = ref([])
const outsourceBatchProjectNo = ref('')
const outsourceBatchMoldNo = ref('')
const outsourceBatchOrderNo = ref('')
const routeAdjustDialog = ref(null)
const routeAdjustSearch = ref('')
const routeAdjustPage = ref(1)
const routeAdjustPageSize = ref(10)
const routeAdjustTotal = ref(0)
const routeAdjustWorkOrders = ref([])
const routeAdjustSelectedWorkId = ref('')
const routeAdjustSelectedOrderId = ref('')
const routeAdjustDetail = ref(null)
const routeAdjustHistoryRows = ref([])
const routeAdjustPreview = ref(null)
const routeAdjustLoading = ref(false)
const routeAdjustDetailLoading = ref(false)
const routeAdjustHistoryLoading = ref(false)
const routeAdjustHistoryClearing = ref(false)
const routeAdjustPreviewLoading = ref(false)
const routeAdjustApplyLoading = ref(false)
const routeAdjustInitLoading = ref(false)
const routeAdjustNeedsInit = ref(false)
const routeAdjustError = ref('')
const routeAdjustNotice = ref('')
const routeAdjustForm = ref({
  action: 'replace',
  operation_id: '',
  new_process_type: '',
  target_index: 1,
  reason: '',
  requested_by: '',
})
const capacityReserveDialog = ref(null)
const capacityReservePercent = ref(50)
const capacityReservePreview = ref(null)
const capacityReserveLoading = ref(false)
const capacityReserveSaving = ref(false)
const capacityReserveError = ref('')
const capacityReserveNotice = ref('')
let capacityReserveTimer = null
const exceptionReportDialog = ref(null)
const exceptionReportSubmitting = ref(false)
const exceptionReportLoading = ref(false)
const exceptionReportError = ref('')
const exceptionReportNotice = ref('')
const exceptionProjects = ref([])
const exceptionMolds = ref([])
const exceptionParts = ref([])
const exceptionWorkOrders = ref([])
const exceptionResources = ref([])
const exceptionDepartments = ref([])
const exceptionUsers = ref([])
const exceptionRelatedDocs = ref([])
const exceptionSourceLines = ref([])
const exceptionReportForm = ref(createExceptionReportForm())
const pickerMode = ref('workOrder')
const pickerSearch = ref('')
const selectedPickerItem = ref(null)
const selectedPickerItems = ref([])
const costSheetPreviewDialog = ref(null)
const activeCostSheetPreview = ref({})
const costSheetDirectoryDialog = ref(null)
const costSheetDirectoryOptions = ref(null)
const costSheetDirectoryLoading = ref(false)
const costSheetDirectorySelecting = ref(false)
const costSheetDirectoryError = ref('')
const costSheetDirectoryQuery = ref('')
const costSheetDirectoryActiveKey = ref('')
const costSheetDirectoryLoadingKey = ref('')
const costSheetDirectoryChildLoadingKey = ref('')
const costSheetDirectoryChildrenMap = ref({})
const costSheetDirectoryChildFilesMap = ref({})
const costSheetDirectorySelectedKeys = ref([])
const costSheetDirectoryRefreshTimer = ref(null)
const costSheetSelectedPartKeys = ref([])
const collapsedCostSheetProjectKeys = ref([])
const collapsedCostSheetMoldKeys = ref([])
const expandedCostSheetPartKey = ref('')
const costSheetInspectionScrollLeft = ref(0)
const expandedCostSheetSharedPartKeys = ref([])
const costSheetOutsourceSearch = ref({ projectNo: '', moldNo: '', part: '' })
const costSheetPartOutsourceDueTimes = ref({})
const costSheetMoldDueTimes = ref({})
const costSheetDueDialog = ref(null)
// Keep the optional batch-level due time empty until the user explicitly sets it.
// Per-mold due fields must not inherit the time at which the dialog was opened.
const costSheetDueDate = ref('')
const costSheetDueTime = ref('')
const costSheetPreplanGranularity = ref('operation')
const costSheetLaunching = ref(false)
const costSheetDueTimesSaving = ref(false)
const costSheetDueTimesConfirmed = ref(false)
const costSheetOutsourceError = ref('')
const costSheetPreplanGranularityOptions = [
  { label: '按面别', value: 'face' },
  { label: '按工序（默认）', value: 'operation' }
]
const preplanDialog = ref(null)
const preplanMoldDueDialog = ref(null)
const preplanMaterialReminderDialog = ref(null)
const preplanScheduleTriggerDialog = ref(null)
const activePreplanSection = ref({})
const preplanResultDetailTab = ref('parts')
const expandedReceiptPreplanKeys = ref([])
const expandedReceiptPreplanChildrenKeys = ref([])
const preplanResultDetailTabs = [
  { key: 'parts', title: '预排产明细' },
  { key: 'schedule', title: '设备排程与交期' },
  { key: 'processing', title: '处理记录' },
  { key: 'technical', title: '排产说明' }
]
const selectedPreplanSessionId = ref('')
const preplanSessionResult = ref(null)
const preplanSessionLoading = ref(false)
const preplanSessionError = ref('')
const preplanSessionRequestToken = ref(0)
const preplanDueOpen = ref(false)
const preplanDefaultDueDate = ref('')
const preplanDueDateMap = ref({})
const preplanMoldDueEditor = ref({ moldNo: '', dueDate: '' })
const preplanMoldDueRefreshing = ref(false)
const preplanOperationSelectionMap = ref({})
const preplanReasonOverrides = ref({})
const preplanApprovalPartSearch = ref('')
const preplanApprovalPartFilter = ref('all')
const preplanApprovalFilterOptions = [
  { value: 'all', label: '全部零件' },
  { value: 'independent', label: '独料板' },
  { value: 'shared', label: '共料板' },
  { value: 'pending', label: '待处理' },
  { value: 'outsource', label: '已选择委外' },
  { value: 'internal', label: '不委外' },
  { value: 'approved', label: '已审批' }
]
const preplanApprovalFilterLabels = preplanApprovalFilterOptions.map((option) => option.label)
const preplanAddOpen = ref(false)
const preplanAddScope = ref('operation')
const preplanAddSelectedRowKey = ref('')
const preplanAddSelectedOperationKeys = ref([])
const preplanDueSubmitting = ref(false)
const preplanDueSubmitText = ref('确认审批并批量排程')
const preplanDueTask = ref(null)
const preplanDuePolling = ref(false)
const preplanDueTaskClock = ref(Date.now())
const preplanDueTaskRunning = computed(() => {
  const task = preplanDueTask.value
  return Boolean(preplanDueTaskId(task))
    && !isUploadTaskDone(preplanDueTaskStatus(task))
    && !isUploadTaskFailed(preplanDueTaskStatus(task))
})
const preplanMaterialReminderTime = ref('18:00')
const preplanMaterialReminderDraft = ref('18:00')
const preplanMaterialReminderSaving = ref(false)
const preplanScheduleTriggerDate = ref('')
const preplanScheduleTriggerTime = ref('')
const preplanScheduleTriggerDraftDate = ref('')
const preplanScheduleTriggerDraftTime = ref('')
const openedSkippedGroups = ref([])
const expandedPreplanReceiptKeys = ref([])
const awardDialog = ref(null)
const scheduleAdjustmentDialog = ref(null)
const scheduleAdjustmentCase = ref(null)
const scheduleAdjustmentLoading = ref(false)
const scheduleAdjustmentSubmitting = ref(false)
const scheduleAdjustmentError = ref('')
const selectedScheduleAdjustmentStrategyId = ref('')
const activeAwardAction = ref({})
const awardSubmitting = ref(false)
const awardForm = ref({ note: '' })
let costSheetDueResolver = null
let preplanDuePollToken = 0
let preplanDueTaskClockTimer = null
const PREPLAN_DUE_TASK_STORAGE_PREFIX = 'agent.productionOutsourceApprovalTask.v1'
const PREPLAN_DUE_TASK_STORAGE_TTL_MS = 7 * 24 * 60 * 60 * 1000
const costSheetProgressTimers = new Map()
let costSheetPreplanPollToken = 0
let chatMessageRefreshTimer = null
let chatMessageRefreshInFlight = false
let chatMessageRefreshGeneration = 0
const ganttLoading = ref(false)
const ganttBarsLoading = ref(false)
const ganttPlanRows = ref([])
const ganttBars = ref([])
const ganttProject = ref('')
const ganttMold = ref('')
const ganttSelectedParts = ref([])
const ganttPartDraftParts = ref([])
const ganttPendingContext = ref({})
const ganttPartFilterOpen = ref(false)
const ganttScaleValue = ref(1)
const ganttScaleUnit = ref('day')
const ganttActiveRow = ref(null)
const GANTT_UNIT_MS = {
  hour: 3600000,
  day: 86400000,
  week: 86400000 * 7
}
const GANTT_STATUS_COLOR_MAP = {
  running: '#52c41a',
  started: '#52c41a',
  paused: '#fa8c16',
  scheduled: '#1677ff',
  sendback: '#d4b106',
  completed: '#8c8c8c',
  canceled: '#ff4d4f',
  confirmed: '#52c41a',
  proposed: '#1677ff',
  closed: '#ff4d4f',
  outsourced: '#ff4d4f',
  outsource_ready: '#ff4d4f',
  outsource_in_progress: '#ff4d4f',
  '已排产': '#1677ff',
  '计划中': '#1677ff',
  '执行中': '#52c41a',
  '已开始': '#52c41a',
  '暂停': '#fa8c16',
  '已完成': '#8c8c8c',
  '已取消': '#ff4d4f',
  '委外': '#ff4d4f'
}
const LOCAL_SESSIONS_KEY = 'production_planner_ai_sessions'

let urgentRouteSeed = 0
const urgentBasisOptions = [
  { label: '按交付日期插单', value: 'due_date' },
  { label: '按当前顺序插单', value: 'current_order' }
]
const urgentModelPriorityOptions = [
  { label: '按模号优先级插单', value: 'mold_priority' },
  { label: '忽略模号优先级', value: 'ignore_mold_priority' }
]
const urgentPriorityOptions = [
  { label: '高优先级', value: 1 },
  { label: '中优先级', value: 2 },
  { label: '低优先级', value: 3 }
]
const urgentPartTypeOptions = [
  { label: '默认', value: 'default' },
  { label: '模板类', value: 'template' },
  { label: '标准件', value: 'standard' },
  { label: '成型件', value: 'formed' },
  { label: '滑块类', value: 'sliding' }
]
const urgentProcessOptions = [
  { label: 'S / CNC开粗', value: 'S' },
  { label: 'SS / CNC精铣', value: 'SS' },
  { label: 'M / 大水磨', value: 'M' },
  { label: 'JM / 精磨', value: 'JM' },
  { label: 'CM / 粗磨', value: 'CM' },
  { label: 'YM / 小磨床', value: 'YM' },
  { label: 'WZ / 中丝', value: 'WZ' },
  { label: 'WE / 慢丝', value: 'WE' },
  { label: 'EDM / 放电加工', value: 'EDM' },
  { label: 'Z / 钻床', value: 'Z' },
  { label: 'DG / 攻牙', value: 'DG' },
  { label: 'PTR / 普通热处理', value: 'PTR' },
  { label: 'ZKR / 真空热处理', value: 'ZKR' }
]
const urgentProcessTemplateMap = {
  template: [{ type: 'S', hours: 4 }, { type: 'M', hours: 2 }, { type: 'SS', hours: 6 }, { type: 'Z', hours: 0.5 }, { type: 'DG', hours: 0.3 }],
  standard: [{ type: 'S', hours: 2 }, { type: 'PTR', hours: 48 }, { type: 'JM', hours: 1.5 }],
  formed: [{ type: 'S', hours: 3 }, { type: 'SS', hours: 8 }, { type: 'EDM', hours: 5 }, { type: 'YM', hours: 1.5 }],
  sliding: [{ type: 'S', hours: 3 }, { type: 'SS', hours: 5 }, { type: 'WZ', hours: 6 }, { type: 'M', hours: 1.5 }],
  default: [{ type: 'S', hours: 3 }, { type: 'SS', hours: 5 }, { type: 'M', hours: 1.5 }]
}
const urgentForm = ref(createUrgentForm())

const machineScaleOptions = [
  { value: '4h', label: '4小时' },
  { value: 'half', label: '半天' },
  { value: 'day', label: '按天' }
]
const MACHINE_TIMELINE_LABEL_WIDTH = 150
const MACHINE_TIMELINE_MOBILE_LABEL_WIDTH = 210
const MACHINE_TIMELINE_END_PADDING = 160
const MACHINE_TIMELINE_MOBILE_END_PADDING = 180
const MACHINE_PROCESS_COLOR_MAP = {
  S: '#1677ff', SS: '#2f54eb', SS_PIN: '#4096ff',
  Z: '#8c8c8c', X: '#597ef7',
  CM: '#52c41a', JM: '#73d13d', M: '#389e0d', PM: '#95de64',
  YM: '#b7eb8f', MZ: '#d9f7be',
  PTR: '#cf1322', ZKR: '#a8071a', SL: '#ff4d4f', CSL: '#ff7875',
  CK: '#13c2c2',
  WZ: '#faad14', WC: '#ffc53d', WE: '#fa8c16',
  DK: '#722ed1', EDM: '#9254de',
  QC: '#bfbfbf', BH: '#d48806', DH: '#d48806', PG: '#eb2f96', DG: '#8c8c8c',
  NH: '#cf1322', CJNH: '#cf1322', PVD: '#cf1322', DYG: '#cf1322', DLC: '#cf1322', NHGL: '#cf1322'
}
const machinePageSizeOptions = [6, 8, 12, 16, 50]
const plannerToolGroups = [
  {
    title: '查看类',
    tools: [
      { key: 'gantt', label: '查看甘特图', description: '只读打开甘特计划弹窗', icon: 'list' },
      { key: 'machine', label: '查看机台排程', description: '只读打开设备排程弹窗', icon: 'gear' }
    ]
  },
  {
    title: '预排产类',
    tools: [
      { key: 'pending', label: '查看待排产工单', description: '查询当前待排产工单', icon: 'calendar' },
      { key: 'preplan', label: '生成预排产', description: '按当前待排产范围生成预排方案', icon: 'compose' },
      { key: 'outsource', label: '查看委外建议', description: '读取最近一次预排产委外建议', icon: 'flag' }
    ]
  },
  {
    title: '处理类',
    tools: [
      { key: 'urgent', label: '紧急插单', description: '打开紧急插单功能', icon: 'info' },
      { key: 'undo', label: '撤销排产', description: '查询并处理可撤销排程', icon: 'undo' },
      { key: 'batchOutsource', label: '工序批量委外', description: '按工单和工序类型选择委外工序', icon: 'paperplane' },
      { key: 'route', label: '工艺路线调整', description: '打开工艺路线调整功能', icon: 'settings' },
      { key: 'capacity', label: '产能调节', description: '打开设备产能余量设置', icon: 'tune' },
      { key: 'exception', label: '异常上报', description: '打开生产异常上报功能', icon: 'info' }
    ]
  }
]

const selectedUploadFileLabel = computed(() => {
  const files = selectedFiles.value.length ? selectedFiles.value : (selectedFile.value ? [selectedFile.value] : [])
  if (!files.length) return ''
  const firstName = uploadFileName(files[0])
  return files.length > 1 ? `${firstName} 等 ${files.length} 个文件` : firstName
})
const canSend = computed(() => {
  const hasFile = Boolean(selectedFile.value || selectedFiles.value.length)
  return Boolean(inputText.value.trim() || hasFile) && (!sending.value || (hasFile && uploadSubmitting.value))
})
const contentScrollable = computed(() => currentMode.value !== 'chat' || messages.value.length > 0 || loading.value || composerInputFocused.value)
const roleQueueItems = computed(() => normalizeList(roleQueueSummary.value?.items || roleQueueSummary.value?.tasks || roleQueueSummary.value?.queue || roleQueueSummary.value))
const qualityDispatchTodoItems = computed(() => normalizeList(qualityDispatchTodos.value))
const todoDisplayItems = computed(() => roleQueueItems.value)
const todoPanelTitle = computed(() => '生产计划待处理')
const todoPanelSubtitle = computed(() => `${todoDisplayItems.value.length} 项需要处理`)
const scheduleAdjustmentStrategies = computed(() => normalizeList(scheduleAdjustmentCase.value?.strategies))
const selectedScheduleAdjustmentStrategy = computed(() => scheduleAdjustmentStrategies.value.find((item) => scheduleStrategyId(item) === selectedScheduleAdjustmentStrategyId.value) || null)
const scheduleAdjustmentCanRefresh = computed(() => ['pending', 'stale', 'failed'].includes(String(scheduleAdjustmentCase.value?.taskStatus || '').toLowerCase()))
const canApplyScheduleAdjustment = computed(() => {
  const selected = selectedScheduleAdjustmentStrategy.value
  return Boolean(scheduleAdjustmentCase.value?.caseId && scheduleStrategyId(selected) && scheduleStrategyFeasible(selected) && !scheduleStrategyRequiresExternalAction(selected) && scheduleAdjustmentCanRefresh.value)
})
const groupedLocalSessions = computed(() => {
  const groups = []
  const activeSessions = []
  const pinnedSessions = []
  const archivedSessions = []
  localSessions.value.forEach((item) => {
    if (isArchivedSession(item)) {
      archivedSessions.push(item)
      return
    }
    if (item.pinnedAt) {
      pinnedSessions.push(item)
      return
    }
    activeSessions.push(item)
  })
  if (pinnedSessions.length) {
    groups.push({ label: '置顶', items: sortHistorySessions(pinnedSessions) })
  }
  sortHistorySessions(activeSessions).forEach((item) => {
    const label = sessionGroupLabel(item.updatedAt)
    let group = groups.find((entry) => entry.label === label)
    if (!group) {
      group = { label, items: [] }
      groups.push(group)
    }
    group.items.push(item)
  })
  if (archivedSessions.length) {
    groups.push({ label: '已归档', items: sortHistorySessions(archivedSessions) })
  }
  return groups
})
const orderMetrics = computed(() => {
  const operations = orderRows.value.reduce((sum, row) => sum + normalizeList(row.operations || row.operationList || row.operation_list).length, 0)
  const devices = new Set(orderRows.value.map((row) => firstText(row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource)).filter(Boolean)).size
  const cancelable = orderRows.value.filter((row) => ['scheduled', '已排产', '可撤销'].includes(firstText(row.status, row.statusLabel, row.status_label))).length
  return {
    details: orderRows.value.length,
    workOrders: new Set(orderRows.value.map((row) => firstText(row.workOrder, row.work_order, row.orderNo, row.order_no, row.order)).filter(Boolean)).size || orderRows.value.length,
    operations,
    devices,
    cancelable
  }
})
const pickerOrderRows = computed(() => {
  const keyword = pickerSearch.value.trim().toLowerCase()
  const sourceRows = pickerOrderRowsRaw.value.length ? pickerOrderRowsRaw.value : orderRows.value
  const rows = keyword ? sourceRows.filter((row) => pickerSearchText(row).includes(keyword)) : sourceRows
  const uniqueRows = new Map()
  rows.forEach((row) => {
    const orderNo = firstText(row.workOrder, row.work_order, row.orderNo, row.order_no, row.order)
    const key = String(orderNo || orderRowKey(row)).trim().toLowerCase()
    if (!uniqueRows.has(key)) uniqueRows.set(key, row)
  })
  return Array.from(uniqueRows.values())
})
const ganttParts = computed(() => {
  const set = new Set()
  ganttBars.value.forEach((item) => {
    const part = ganttPartName(item)
    if (part) set.add(part)
    normalizeList(item.shared_parts || item.sharedParts).forEach((entry) => set.add(String(entry || '').trim()))
  })
  return Array.from(set).filter(Boolean).sort()
})
const ganttProjectOptions = computed(() => uniqueGanttValues(ganttPlanRows.value.map((row) => firstText(row.project))))
const ganttMoldOptions = computed(() => uniqueGanttValues(ganttPlanRows.value
  .filter((row) => !ganttProject.value || firstText(row.project) === ganttProject.value)
  .map((row) => firstText(row.mold))))
const ganttPlanParts = computed(() => uniqueGanttValues(ganttPlanRows.value
  .filter((row) => (!ganttProject.value || firstText(row.project) === ganttProject.value)
    && (!ganttMold.value || firstText(row.mold) === ganttMold.value))
  .flatMap((row) => normalizeGanttSelections(row.parts || row.part_list || row.partList || row.part))))
const ganttPartOptions = computed(() => uniqueGanttValues([...ganttPlanParts.value, ...ganttParts.value]))
const ganttProjectPickerOptions = computed(() => ['项目', ...ganttProjectOptions.value])
const ganttMoldPickerOptions = computed(() => ['模具', ...ganttMoldOptions.value])
const ganttProjectPickerIndex = computed(() => Math.max(0, ganttProjectPickerOptions.value.indexOf(ganttProject.value)))
const ganttMoldPickerIndex = computed(() => Math.max(0, ganttMoldPickerOptions.value.indexOf(ganttMold.value)))
const ganttPartFilterLabel = computed(() => {
  if (ganttSelectedParts.value.length === 1) return formatGanttSelectedPart(ganttSelectedParts.value[0])
  return ganttSelectedParts.value.length ? `${ganttSelectedParts.value.length} 个零件` : '选择零件'
})
const ganttSelectedPartKeys = computed(() => new Set(ganttSelectedParts.value.map(normalizeGanttPart)))
const ganttPartDraftKeys = computed(() => new Set(ganttPartDraftParts.value.map(normalizeGanttPart)))
const ganttScaleMs = computed(() => {
  const value = Math.max(1, Number(ganttScaleValue.value) || 1)
  return value * (GANTT_UNIT_MS[ganttScaleUnit.value] || GANTT_UNIT_MS.day)
})
const ganttVisibleRange = computed(() => {
  const sourceRows = ganttChartSourceRows()
  return ganttTimelineRange(sourceRows)
})
const ganttChartRows = computed(() => {
  const rows = ganttChartSourceRows()
  const { min, max } = ganttVisibleRange.value
  const range = Math.max(max - min, 1)
  return rows
    .slice()
    .sort((left, right) => ganttTimeValue(left, 'start') - ganttTimeValue(right, 'start'))
    .filter((item) => {
      const start = ganttTimeValue(item, 'start')
      const parsedEnd = ganttTimeValue(item, 'end')
      const end = parsedEnd > start ? parsedEnd : start + ganttDurationValue(item) * 3600000
      return end > min && start < max
    })
    .map((item, index) => {
      const start = ganttTimeValue(item, 'start')
      const rawEnd = ganttTimeValue(item, 'end')
      const end = rawEnd > start ? rawEnd : start + ganttDurationValue(item) * 3600000
      const partName = ganttPartName(item)
      const operationName = firstText(item.operation_name, item.operation, item.label, item.name)
      const operation = partName && operationName && !normalizeGanttPart(partName).includes(normalizeGanttPart(operationName))
        ? `${partName} ${operationName}`
        : firstText(partName, operationName)
      const visibleStart = Math.max(start, min)
      const visibleEnd = Math.min(end, max)
      const left = Math.max(0, Math.min(99, ((visibleStart - min) / range) * 100))
      const width = Math.max(1.8, Math.min(100 - left, ((visibleEnd - visibleStart) / range) * 100))
      const outsourced = Boolean(item.is_outsourced || item.isOutsourced || item.is_outsource || item.outsourced)
        || /outsource|委外/i.test(firstText(item.status, item.status_label, item.operation_type, item.operationType))
      const barColor = ganttBarColor(item, outsourced)
      const resource = firstText(item.resource, item.resource_id, item.machine, item.machine_id)
      const status = firstText(item.status_label, item.statusLabel, item.status, outsourced ? '委外' : '已排产')
      const source = firstText(item.source_label, item.sourceLabel, item.source, item.origin, outsourced ? '委外排产' : '正式排产')
      const durationHours = Math.max((end - start) / 3600000, 0)
      return {
        key: `${firstText(item.reference, item.gongdan_id, item.operation_name, item.label, index)}-${index}`,
        operation: displayValue(operation, '未命名工序'),
        resource,
        source,
        status,
        duration: firstText(item.duration_display, item.duration) || `${formatGanttDuration(durationHours)}`,
        startText: formatGanttTime(start),
        endText: formatGanttTime(end),
        left,
        width,
        barClass: outsourced ? 'outsourced' : 'formal',
        barColor
      }
    })
})
const ganttTimelineLabels = computed(() => {
  const { min, max } = ganttVisibleRange.value
  const range = Math.max(max - min, 1)
  const labels = []
  const step = ganttScaleMs.value
  let timestamp = floorGanttScaleTime(min)
  while (timestamp < max && labels.length < 96) {
    const next = timestamp + step
    const visibleStart = Math.max(timestamp, min)
    const visibleEnd = Math.min(next, max)
    if (visibleEnd > visibleStart) {
      labels.push({
        key: timestamp,
        text: formatGanttScaleLabel(timestamp),
        left: ((visibleStart - min) / range) * 100,
        width: ((visibleEnd - visibleStart) / range) * 100
      })
    }
    timestamp = next
  }
  if (!labels.length) labels.push({ key: min, text: formatGanttScaleLabel(min), left: 0, width: 100 })
  return labels
})
const ganttTimelineWidth = computed(() => {
  const columnWidth = ganttScaleUnit.value === 'hour' ? 128 : (ganttScaleUnit.value === 'week' ? 300 : 220)
  return Math.max(820, ganttTimelineLabels.value.length * columnWidth)
})
const ganttMobileTimelineWidth = computed(() => {
  const columnWidth = ganttScaleUnit.value === 'hour' ? 160 : (ganttScaleUnit.value === 'week' ? 840 : 640)
  return Math.max(640, ganttTimelineLabels.value.length * columnWidth)
})
const ganttSectionTitle = computed(() => {
  const order = firstText(ganttChartSourceRows()[0]?.reference, ganttChartSourceRows()[0]?.gongdan_id)
  return `正式排产${order ? ` · 工单 ${order}` : ''}${ganttMold.value ? ` · 模具 ${ganttMold.value}` : ''}`
})
const ganttScopeText = computed(() => {
  if (ganttMold.value && ganttSelectedParts.value.length) return `模具 ${ganttMold.value} · ${ganttSelectedParts.value.length} 个零件`
  if (ganttMold.value) return `模具 ${ganttMold.value} · 请选择零件`
  if (ganttSelectedParts.value.length) return `全部模具 · ${ganttSelectedParts.value.length} 个零件`
  return '全部模具 · 请选择零件'
})
const pickerDeviceRows = computed(() => {
  const map = new Map()
  const sourceRows = pickerScheduleRows.value.length ? pickerScheduleRows.value : orderRows.value
  sourceRows.forEach((row) => {
    const device = firstText(row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource)
    if (!device) return
    const key = device.toLowerCase()
    const entry = map.get(key) || { type: 'device', deviceName: device, rows: [] }
    entry.rows.push(row)
    map.set(key, entry)
  })
  const keyword = pickerSearch.value.trim().toLowerCase()
  return Array.from(map.values()).filter((item) => !keyword || pickerSearchText(item).includes(keyword))
})
const selectedPickerKey = computed(() => selectedPickerItem.value ? pickerItemKey(selectedPickerItem.value) : '')
const selectedPickerKeys = computed(() => new Set(selectedPickerItems.value.map(pickerItemKey)))
const hasPickerSelection = computed(() => pickerMode.value === 'workOrder' ? selectedPickerItems.value.length > 0 : Boolean(selectedPickerItem.value))
const pickerSelectionSummary = computed(() => {
  if (pickerMode.value === 'device') {
    return selectedPickerItem.value ? `当前机台：${pickerItemTitle(selectedPickerItem.value)}` : '未选择'
  }
  const titles = selectedPickerItems.value.map(pickerItemTitle).filter(Boolean)
  if (!titles.length) return '未选择'
  const visibleTitles = titles.slice(0, 3).join('、')
  return titles.length > 3 ? `已选工单：${visibleTitles} 等 ${titles.length} 个` : `已选工单：${visibleTitles}`
})
const selectedPickerRows = computed(() => {
  if (pickerMode.value === 'device') {
    const item = selectedPickerItem.value
    return item ? normalizeList(item.rows) : []
  }
  const selected = normalizeList(selectedPickerItems.value)
  if (!selected.length) return []
  const workOrders = new Set(selected.map((item) => firstText(item.workOrder, item.work_order, item.orderNo, item.order_no, item.order)).filter(Boolean))
  const sourceRows = pickerScheduleRows.value.length ? pickerScheduleRows.value : orderRows.value
  let rows = workOrders.size
    ? sourceRows.filter((row) => workOrders.has(firstText(row.workOrder, row.work_order, row.orderNo, row.order_no, row.order)))
    : selected
  if (!rows.length) rows = selected
  const byKey = new Map()
  rows.forEach((row) => byKey.set(orderRowKey(row), row))
  return Array.from(byKey.values())
})
const activePreplanRows = computed(() => normalizeList(activePreplanSection.value?.rows))
const activeReceiptPreplanRows = computed(() => normalizeList(activePreplanSection.value?.preplanRows))
const activeReceiptPreplanDisplayRows = computed(() => costSheetReceiptPreplanDisplayRows(
  activeReceiptPreplanRows.value,
  expandedReceiptPreplanChildrenKeys.value
))
const activeReceiptScheduleRows = computed(() => normalizeList(activePreplanSection.value?.scheduleRows))
const activeReceiptFileRows = computed(() => normalizeList(activePreplanSection.value?.fileRows))
const activeReceiptSkippedRows = computed(() => normalizeList(activePreplanSection.value?.skippedRows))
const activeReceiptStats = computed(() => normalizeList(activePreplanSection.value?.stats))
const activeReceiptPersonnelCount = computed(() => numberValue(activePreplanSection.value?.personnelCount, 0))
const activeReceiptEquipmentCount = computed(() => numberValue(activePreplanSection.value?.equipmentCount, 0))
const activeReceiptOutsourceCount = computed(() => numberValue(activePreplanSection.value?.outsourceCount, 0))
const activeResourceCheckRows = computed(() => normalizeList(activePreplanSection.value?.checkRows))
const activeSkippedGroups = computed(() => costSheetPreplanGroupSkippedRows(activePreplanRows.value))
const activePreplanReasonGroups = computed(() => costSheetPreplanGroupRowsByReason(activePreplanRows.value))
const activeApprovalDisplayedRows = computed(() => {
  const relatedRows = activePreplanRows.value
  return relatedRows.filter((row) => !costSheetApprovalIsSharedBoardChild(row, relatedRows))
})
const filteredApprovalPreplanRows = computed(() => {
  const keyword = normalizeMatchText(preplanApprovalPartSearch.value)
  return activeApprovalDisplayedRows.value.filter((row) => {
    const matchesSearch = !keyword || [
      firstText(row.partNo, row.part_no, row.partCode, row.part_code),
      firstText(row.partName, row.part_name)
    ].some((value) => normalizeMatchText(value).includes(keyword))
    if (!matchesSearch) return false
    if (preplanApprovalPartFilter.value === 'independent') return costSheetApprovalBoardType(row) === 'independent'
    if (preplanApprovalPartFilter.value === 'shared') return costSheetApprovalBoardType(row) === 'shared'
    if (preplanApprovalPartFilter.value === 'pending') return !costSheetPreplanApprovalDone(row)
    if (preplanApprovalPartFilter.value === 'outsource') return costSheetSelectedOutsourceItems(row).length > 0
    if (preplanApprovalPartFilter.value === 'internal') return costSheetSelectedOutsourceItems(row).length === 0
    if (preplanApprovalPartFilter.value === 'approved') return costSheetPreplanApprovalDone(row)
    return true
  })
})
const activeApprovalMoldGroups = computed(() => costSheetApprovalMoldGroups(filteredApprovalPreplanRows.value))
const activeApprovalProjectGroups = computed(() => costSheetApprovalProjectGroups(filteredApprovalPreplanRows.value))
const activeApprovalDisplayedRowCount = computed(() => filteredApprovalPreplanRows.value.length)
const activeApprovalTotalRowCount = computed(() => activeApprovalDisplayedRows.value.length)
const preplanApprovalFilterIndex = computed(() => Math.max(preplanApprovalFilterOptions.findIndex((option) => option.value === preplanApprovalPartFilter.value), 0))
const preplanApprovalFilterLabel = computed(() => preplanApprovalFilterOptions[preplanApprovalFilterIndex.value]?.label || '全部零件')
const preplanAddRows = computed(() => activePreplanRows.value.filter((row) => costSheetPreplanOperations(row).length > 0))
const preplanAddSelectedRow = computed(() => {
  const rows = preplanAddRows.value
  return rows.find((row) => costSheetPreplanRowKey(row) === preplanAddSelectedRowKey.value) || rows[0] || {}
})
const preplanAddOperations = computed(() => costSheetPreplanOperations(preplanAddSelectedRow.value))
const preplanAddConfirmable = computed(() => {
  if (!costSheetPreplanRowKey(preplanAddSelectedRow.value)) return false
  return preplanAddScope.value === 'part' || preplanAddSelectedOperationKeys.value.length > 0
})
const activePreplanSessionOptions = computed(() => activePreplanRows.value.map(costSheetPreplanSessionRowId).filter(Boolean))
const selectedPreplanSessionIndex = computed(() => Math.max(activePreplanSessionOptions.value.indexOf(selectedPreplanSessionId.value), 0))
const canSubmitPreplanDue = computed(() => {
  if (preplanDueSubmitting.value) return false
  const rows = activePreplanRows.value
  if (!rows.length) return false
  const actionableRows = preplanActionableDueRows(rows)
  if (!actionableRows.length) return false
  const needsDueDate = actionableRows.some((row) => costSheetSelectedOutsourceItems(row).length > 0)
  const hasMoldDueOverrides = Object.keys(preplanMoldDueOverridesPayload(actionableRows)).length > 0
  return !needsDueDate || Boolean(preplanDefaultDueDate.value) || hasMoldDueOverrides
})
const activePreviewSheet = computed(() => normalizeList(activeCostSheetPreview.value?.sheets)[0] || {})
const activePreviewColumns = computed(() => normalizeList(activePreviewSheet.value?.columns))
const activePreviewRows = computed(() => normalizeList(activePreviewSheet.value?.rows))
const activeInspectionItems = computed(() => normalizeCostSheetInspectionItems(activeCostSheetPreview.value?.inspectionItems))
const activeInspectionProjectCount = computed(() => new Set(activeInspectionItems.value.map((item) => firstText(item.projectNo)).filter(Boolean)).size)
const activeInspectionMoldCount = computed(() => new Set(activeInspectionItems.value.map((item) => `${firstText(item.projectNo)}::${firstText(item.moldNo)}`).filter((key) => key !== '::')).size)
const costSheetDirectoryList = computed(() => {
  const options = costSheetDirectoryOptions.value || {}
  return [
    ...normalizeList(options.newMolds).map((option) => ({ kind: 'new_mold', option })),
    ...normalizeList(options.repairDates).map((option) => ({ kind: 'repair_modify', option }))
  ]
})
const filteredCostSheetNewMoldDirectories = computed(() => costSheetDirectoryList.value.filter((directory) => directory.kind === 'new_mold' && costSheetDirectoryMatches(directory, costSheetDirectoryQuery.value)))
const filteredCostSheetRepairDirectories = computed(() => costSheetDirectoryList.value.filter((directory) => directory.kind === 'repair_modify' && costSheetDirectoryMatches(directory, costSheetDirectoryQuery.value)).slice(0, 240))
const costSheetDirectoryActive = computed(() => costSheetDirectoryList.value.find((directory) => costSheetDirectoryKey(directory) === costSheetDirectoryActiveKey.value) || null)
const costSheetDirectoryActiveChildren = computed(() => normalizeList(costSheetDirectoryChildrenMap.value[costSheetDirectoryActiveKey.value]?.childDirectories))
const costSheetDirectorySelectedEntries = computed(() => costSheetDirectorySelectedKeys.value.map((key) => {
  const splitIndex = key.indexOf('::')
  const directory = costSheetDirectoryList.value.find((item) => costSheetDirectoryKey(item) === key.slice(0, splitIndex))
  const child = directory ? normalizeList(costSheetDirectoryChildrenMap.value[costSheetDirectoryKey(directory)]?.childDirectories).find((item) => costSheetChildKey(directory, item) === key) : null
  const files = costSheetDirectoryChildFilesMap.value[key]
  return directory && child && files ? { key, directory, child, files } : null
}).filter(Boolean))
const costSheetDirectorySelectedFileCount = computed(() => costSheetDirectorySelectedEntries.value.reduce((total, entry) => total + Number(entry.files.fileCount || normalizeList(entry.files.files).length || 0), 0))
const activeInspectionTopLevelItems = computed(() => activeInspectionItems.value.filter((item) => !costSheetInspectionIsSharedChild(item)))
const costSheetSubmittedPartKeys = computed(() => Array.from(new Set([
  ...normalizeList(activeCostSheetPreview.value?.partOutsourceSubmittedKeys || activeCostSheetPreview.value?.part_outsource_submitted_keys),
  ...activeInspectionItems.value.filter((item) => item.partOutsourceSubmitted).map((item) => item.key)
].map((item) => firstText(item).toUpperCase()).filter(Boolean))))
const costSheetSubmittedPartKeySet = computed(() => new Set(costSheetSubmittedPartKeys.value))
const costSheetSelectableItemCount = computed(() => activeInspectionItems.value.filter((item) => !costSheetSubmittedPartKeySet.value.has(item.key)).length)
const costSheetSelectedMoldNos = computed(() => Array.from(new Set(
  activeInspectionItems.value
    .filter((item) => costSheetSelectedPartKeys.value.includes(costSheetPartKey(item)))
    .map((item) => firstText(item.moldNo))
    .filter(Boolean)
)))
const costSheetDueSummary = computed(() => {
  if (!costSheetSelectedMoldNos.value.length) return '尚未选择零件'
  const missing = costSheetSelectedMoldNos.value.filter((moldNo) => !firstText(costSheetMoldDueTimes.value[moldNo]))
  if (missing.length) return `${missing.length} 个模具尚未设置交期`
  return costSheetDueTimesConfirmed.value ? '交期已确认并落库' : '请先确认交期，落库后才可委外'
})
const filteredInspectionTopLevelItems = computed(() => {
  const query = costSheetOutsourceSearch.value || {}
  const projectNo = String(query.projectNo || '').trim().toLowerCase()
  const moldNo = String(query.moldNo || '').trim().toLowerCase()
  const part = String(query.part || '').trim().toLowerCase()
  if (!projectNo && !moldNo && !part) return activeInspectionTopLevelItems.value
  const matches = (item) => {
    const projectText = String(item.projectNo || '').toLowerCase()
    const moldText = String(item.moldNo || '').toLowerCase()
    const partText = [item.partNo, item.partName, item.material, item.specification, item.partType, item.part_type, item.partCategory, item.part_category, item.category, item['零件种类'], item['种类']]
      .filter(Boolean).join(' ').toLowerCase()
    return (!projectNo || projectText.includes(projectNo))
      && (!moldNo || moldText.includes(moldNo))
      && (!part || partText.includes(part))
  }
  return activeInspectionTopLevelItems.value.filter((item) => matches(item) || costSheetInspectionSharedChildren(item).some(matches))
})
const activeInspectionProjectGroups = computed(() => {
  const groups = new Map()
  filteredInspectionTopLevelItems.value.forEach((item) => {
    const key = firstText(item.projectNo, '-')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  })
  return Array.from(groups.entries()).map(([projectNo, items]) => ({ projectNo, items }))
})
const activeInspectionGroups = computed(() => {
  return activeInspectionProjectGroups.value.map((projectGroup) => {
    const projectKey = projectGroup.projectNo || '-'
    const allItems = projectGroup.items
    const moldMap = new Map()
    allItems.forEach((item) => {
      const moldKey = `${projectKey}::${item.moldNo || '-'}`
      if (!moldMap.has(moldKey)) {
        moldMap.set(moldKey, {
          key: moldKey,
          moldNo: item.moldNo,
          allItems: []
        })
      }
      moldMap.get(moldKey).allItems.push(item)
    })
    const molds = Array.from(moldMap.values()).map((mold) => ({
      ...mold,
      items: mold.allItems,
      totalItemCount: costSheetInspectionItemsIncludingSharedChildren(mold.allItems).length
    }))
    return {
      key: projectKey,
      projectNo: projectGroup.projectNo,
      items: allItems,
      totalItemCount: costSheetInspectionItemsIncludingSharedChildren(allItems).length,
      totalMoldCount: molds.length,
      molds
    }
  })
})
const awardValues = computed(() => buildAwardValues(activeAwardAction.value))
const machineScheduleRows = computed(() => normalizeList(machineRows.value).map(record).filter(Boolean).map((machine, machineIndex) => {
  const tasks = normalizeList(machine.tasks || machine.items || machine.assignments).map(record).filter(Boolean).map((task, taskIndex) => {
    const start = firstText(task.startdate, task.startDate, task.visible_startdate, task.startTime, task.start_time, task.start)
    const end = firstText(task.enddate, task.endDate, task.visible_enddate, task.endTime, task.end_time, task.end)
    const process = firstText(task.process_type, task.processType, task.operationCode, task.operation_code, task.operationName, task.operation_name, task.processName, task.process_name)
    const hours = firstText(task.hours, task.visible_hours, task.duration, task.workHours, task.work_hours)
    const item = firstText(task.item, task.partNo, task.part_no, task.partName, task.part_name, task.operationName, task.operation_name, task.reference, '未命名任务')
    const orderCode = firstText(task.workOrder, task.work_order, task.work_order_no, task.workOrderNo, task.gongdan_id, task.order_id, task.orderNo, task.order_no, task.order)
    return {
      ...task,
      key: firstText(task.key, task.id, task.assignmentId, task.assignment_id, task.taskId, task.task_id, task.reference, `${machineIndex}-${taskIndex}`),
      itemText: item,
      barText: `${shortMachineTaskName(item)} ${formatMachineHours(hours)}`.trim(),
      processCode: process,
      processText: machineStageLabel(process),
      moldCode: firstText(task.mold_code, task.moldCode, task.mold, task.mould_code, task.mouldCode),
      projectCode: firstText(task.project_code, task.projectCode, task.project, task.projectName, task.project_name),
      orderCode,
      gongdan_id: firstText(task.gongdan_id, orderCode),
      reference: firstText(task.reference, task.operationplan_reference, task.operationPlanReference),
      quantity: firstText(task.quantity, task.qty, task.count),
      hours,
      hoursText: formatMachineHours(hours),
      statusText: machineStatusText(task.status),
      startText: start,
      endText: end,
      timeText: [formatTime(start), formatTime(end)].filter(Boolean).join(' ~ ') || '-'
    }
  })
  const key = firstText(machine.key, machine.id, machine.resourceId, machine.resource_id, machine.name, machine.machineName, machine.machine_name, machineIndex)
  const resourceStatus = machineResourceStatus(machine)
  return {
    ...machine,
    key,
    name: firstText(machine.name, machine.machineName, machine.machine_name, machine.resource, machine.resourceName, machine.resource_name, '未命名机台'),
    statusText: resourceStatus.text,
    statusBlocked: resourceStatus.blocked,
    expanded: !machineCollapsedKeys.value.map((item) => firstText(item)).includes(firstText(key)),
    tasks
  }
}))
const machineAllExpanded = computed(() => machineScheduleRows.value.length > 0 && machineScheduleRows.value.every((machine) => machine.expanded))
const machinePageTotal = computed(() => Math.max(Math.ceil((machineTotal.value || machineScheduleRows.value.length || 0) / Math.max(machinePageSize.value, 1)), 1))
const machinePageSizeLabels = computed(() => machinePageSizeOptions.map((item) => `${item} / page`))
const machinePageSizeIndex = computed(() => Math.max(machinePageSizeOptions.indexOf(Number(machinePageSize.value)), 0))
const machineFocusedContextLabel = computed(() => [machineFocusedContext.value.resource, machineFocusedContext.value.order].filter(Boolean).join(' / '))
const machineLoadRate = computed(() => {
  const summary = record(machineLoadSummary.value)
  const explicitRate = machineNumericValue(firstText(
    summary.loadRate,
    summary.load_rate,
    summary.utilization,
    summary.utilizationRate,
    summary.utilization_rate,
    summary.rate,
    summary.percent,
    summary.load_percent
  ), NaN)
  if (Number.isFinite(explicitRate)) {
    const normalizedRate = explicitRate > 0 && explicitRate <= 1 ? explicitRate * 100 : explicitRate
    return Math.round(normalizedRate * 10) / 10
  }
  const usedHours = machineNumericValue(firstText(summary.usedHours, summary.used_hours, summary.scheduledHours, summary.scheduled_hours, summary.totalHours, summary.total_hours), NaN)
  const capacityHours = machineNumericValue(firstText(summary.capacityHours, summary.capacity_hours, summary.availableHours, summary.available_hours), NaN)
  if (Number.isFinite(usedHours) && Number.isFinite(capacityHours) && capacityHours > 0) {
    return Math.round((usedHours / capacityHours) * 1000) / 10
  }
  const days = machineSelectedWindowDays()
  const used = machineScheduleRows.value.reduce((sum, machine) => {
    const explicitHours = machineNumericValue(firstText(machine.total_hours, machine.totalHours, machine.usedHours, machine.used_hours), NaN)
    return sum + (Number.isFinite(explicitHours) ? explicitHours : Number(machineTaskHours(machine) || 0))
  }, 0)
  const capacity = machineScheduleRows.value.length * 24 * days
  return capacity > 0 ? Math.round((used / capacity) * 1000) / 10 : 0
})
const machineDetailPart = computed(() => record(machineDetailData.value?.part) || {})
const machineDetailTask = computed(() => ({
  ...machineDetailFallbackTask.value,
  ...(record(machineDetailData.value?.current_task) || {})
}))
const machineDetailMachine = computed(() => record(machineDetailFallbackMachine.value) || {})
const machineDetailPartItem = computed(() => shortMachineTaskName(firstText(machineDetailPart.value.item, machineDetailPart.value.part_no, machineDetailPart.value.partNo, machineDetailTask.value.item, machineDetailTask.value.itemText)))
const machineDetailTaskItem = computed(() => shortMachineTaskName(firstText(machineDetailTask.value.item, machineDetailTask.value.itemText, machineDetailTask.value.part_no, machineDetailTask.value.partNo)))
const machineDetailPartDesc = computed(() => firstText(machineDetailPart.value.description, machineDetailPart.value.item_description, machineDetailPart.value.itemDescription, machineDetailTask.value.description, machineDetailTask.value.part_description, machineDetailTask.value.partDescription, machineDetailPartItem.value))
const machineDetailMoldCode = computed(() => firstText(machineDetailPart.value.mold_code, machineDetailPart.value.moldCode, machineDetailTask.value.mold_code, machineDetailTask.value.moldCode))
const machineDetailProjectCode = computed(() => firstText(machineDetailPart.value.project_code, machineDetailPart.value.projectCode, machineDetailTask.value.project_code, machineDetailTask.value.projectCode))
const machineDetailPartCategory = computed(() => firstText(machineDetailPart.value.category, machineDetailPart.value.subcategory, machineDetailTask.value.category, machineDetailTask.value.subcategory))
const machineDetailPlanType = computed(() => firstText(machineDetailPart.value.plan_type, machineDetailPart.value.planType, machineDetailPart.value.source, machineDetailTask.value.plan_type, machineDetailTask.value.planType, machineDetailTask.value.source))
const machineDetailOrderCode = computed(() => firstText(machineDetailTask.value.reference, machineDetailTask.value.operationplan_reference, machineDetailTask.value.operationPlanReference, machineDetailTask.value.gongdan_id, machineDetailTask.value.work_order, machineDetailTask.value.workOrder, machineDetailTask.value.work_order_no, machineDetailTask.value.orderCode, machineDetailTask.value.order_id, machineDetailTask.value.orderNo, machineDetailTask.value.order_no))
const machineDetailProcessCode = computed(() => firstText(machineDetailTask.value.process_type, machineDetailTask.value.processCode, machineDetailTask.value.processType, machineDetailTask.value.operationCode, machineDetailTask.value.operation_code, machineDetailTask.value.processText))
const machineDetailFaceName = computed(() => firstText(machineDetailTask.value.face_name, machineDetailTask.value.faceName))
const machineDetailResourceName = computed(() => firstText(machineDetailTask.value.resource, machineDetailTask.value.resource_id, machineDetailTask.value.resourceId, machineDetailMachine.value.name))
const machineDetailResourceDesc = computed(() => firstText(machineDetailTask.value.resource_desc, machineDetailTask.value.resourceDesc, machineDetailTask.value.resource_description, machineDetailTask.value.resourceDescription, machineDetailResourceName.value))
const machineDetailResourceCategory = computed(() => firstText(machineDetailTask.value.resource_category, machineDetailTask.value.resourceCategory, machineDetailTask.value.machine_category, machineDetailTask.value.machineCategory, machineDetailTask.value.resource_type, machineDetailTask.value.resourceType))
const machineDetailResourceWorkshop = computed(() => firstText(machineDetailTask.value.resource_workshop, machineDetailTask.value.resourceWorkshop, machineDetailTask.value.workshop))
const machineDetailQuantity = computed(() => firstText(machineDetailTask.value.quantity, machineDetailTask.value.qty, machineDetailTask.value.count))
const machineDetailHours = computed(() => firstText(machineDetailTask.value.hours, machineDetailTask.value.visible_hours, machineDetailTask.value.visibleHours, machineDetailTask.value.duration_hours, machineDetailTask.value.durationHours, machineDetailTask.value.duration))
const machineDetailStatusText = computed(() => machineDetailTask.value.is_outsourced || machineDetailTask.value.isOutsourced ? '委外' : machineStatusText(machineDetailTask.value.status))
const machineDetailStartTime = computed(() => firstText(machineDetailTask.value.startdate, machineDetailTask.value.startDate, machineDetailTask.value.startText, machineDetailTask.value.visible_startdate, machineDetailTask.value.visibleStartdate))
const machineDetailEndTime = computed(() => firstText(machineDetailTask.value.enddate, machineDetailTask.value.endDate, machineDetailTask.value.endText, machineDetailTask.value.visible_enddate, machineDetailTask.value.visibleEnddate))
const machineDetailResources = computed(() => normalizeList(machineDetailData.value?.resources))
const machineDetailOperations = computed(() => normalizeList(machineDetailData.value?.operations))
const machineTimelineRows = computed(() => machineScheduleRows.value.flatMap((machine) => {
  const rows = [{
    key: `machine-${machine.key}`,
    type: 'machine',
    machine,
    label: machine.name,
    summarySegments: machineTimelineSummarySegments(machine)
  }]
  if (machine.expanded) {
    normalizeList(machine.tasks).map(record).filter(Boolean).forEach((task, index) => {
      rows.push({ key: `task-${machine.key}-${task.key}-${index}`, type: 'task', machine, task, label: machineTimelineTaskLabel(task) })
    })
  }
  return rows
}))
function machineTimelineTaskVisible(row = {}) {
  if (row.type !== 'task') return false
  const key = firstText(row.machine?.key)
  if (!key) return true
  return !machineCollapsedKeys.value.map((item) => firstText(item)).includes(key)
}

function machineRowSummarySegments(row = {}) {
  if (row.type !== 'machine') return []
  return normalizeList(row.summarySegments).map(record).filter((segment) => segment?.key)
}

function machineRowTaskSegments(row = {}) {
  if (row.type !== 'task') return []
  return machineTaskBarSegments(row.task).map(record).filter((segment) => segment?.key)
}

function machineTimelineTaskActive(row = {}) {
  return row.type === 'task' && activeMachineTaskKey.value === firstText(row.task?.key)
}

function machineTimelineSummaryTasks(row = {}) {
  if (row.type !== 'machine') return []
  return normalizeList(row.machine?.tasks).filter((task) => machineTaskBarTotalWidth(task) > 0)
}

function machineTimelineSummarySegments(machine = {}) {
  if (machine.expanded) return []
  return normalizeList(machine.tasks).map(record).filter(Boolean).flatMap((task) => machineTaskBarSegments(task).map((segment) => ({
    ...segment,
    task,
    key: `summary-${firstText(machine.key, machine.name)}-${firstText(task.key, task.reference)}-${segment.key}`,
    active: activeMachineTaskKey.value === task.key
  })))
}

function isMachineCompactScreen() {
  try {
    return Number(uni.getSystemInfoSync?.().windowWidth) <= 430
  } catch (error) {
    return false
  }
}

const machineTimelineLabelWidth = computed(() => isMachineCompactScreen() ? MACHINE_TIMELINE_MOBILE_LABEL_WIDTH : MACHINE_TIMELINE_LABEL_WIDTH)
const machineTimelineEndPadding = computed(() => isMachineCompactScreen() ? MACHINE_TIMELINE_MOBILE_END_PADDING : MACHINE_TIMELINE_END_PADDING)
const machineTimelineTrackWidth = computed(() => {
  const minWidth = isMachineCompactScreen() ? 492 : 680
  return Math.max(minWidth, machineTimeTickCount.value * machineTickWidth.value)
})
const machineTimelineMinWidth = computed(() => {
  return machineTimelineLabelWidth.value + machineTimelineTrackWidth.value + machineTimelineEndPadding.value
})
const machineTimeRange = computed(() => {
  const from = new Date(`${machineDateFrom.value}T00:00:00`).getTime()
  const to = new Date(`${machineDateTo.value}T23:59:59`).getTime()
  const rawMin = Number.isFinite(from) ? from : Date.now()
  const min = alignMachineRangeStart(rawMin)
  const maxValue = Number.isFinite(to) ? alignMachineRangeEnd(to) : min + 86400000
  const max = maxValue > min ? maxValue : min + 86400000
  return { min, max }
})
const machineTickStep = computed(() => ({ '4h': 4 * 3600000, half: 12 * 3600000, day: 24 * 3600000 }[machineScale.value] || 24 * 3600000))
const machineTickWidth = computed(() => ({ '4h': 210, half: 170, day: 150 }[machineScale.value] || 150))
const machineTimeTickCount = computed(() => {
  const count = Math.ceil((machineTimeRange.value.max - machineTimeRange.value.min) / machineTickStep.value) + 1
  return Math.max(count, isMachineCompactScreen() ? 1 : 4)
})
const machineTimeTicks = computed(() => {
  const ticks = []
  let cursor = alignMachineTick(machineTimeRange.value.min)
  while (cursor < machineTimeRange.value.max) {
    const date = new Date(cursor)
    const left = machineTimeToX(cursor)
    const next = Math.min(cursor + machineTickStep.value, machineTimeRange.value.max)
    const width = Math.max(machineTimeToX(next) - left, 80)
    ticks.push({
      key: cursor,
      left,
      width,
      text: machineScale.value === 'day' ? formatDateLabel(cursor, 'MM/DD') : formatDateLabel(cursor, 'MM/DD HH:mm'),
      dayStart: date.getHours() === 0
    })
    cursor += machineTickStep.value
  }
  return ticks
})
const machineNowLineVisible = computed(() => {
  if (machineRangeStartCrossingTask.value) return true
  const now = Number(machineNowTime.value)
  const { min, max } = machineTimeRange.value
  return Number.isFinite(now) && now >= min && now <= max
})
const machineNowLineStyle = computed(() => ({
  left: `${machineNowLineLeft()}rpx`
}))
const machineRangeStartCrossingTask = computed(() => {
  const { min } = machineTimeRange.value
  return machineScheduleRows.value.flatMap((machine) => normalizeList(machine.tasks))
    .find((task) => {
      const start = parseMachineTime(task.startText)
      const end = parseMachineTime(task.endText)
      return start && end && start < min && end > min
    }) || null
})
const undoGroups = computed(() => groupUndoScheduleRows(undoRows.value))
const undoTree = computed(() => buildUndoScheduleTree(undoGroups.value))
const selectedUndoGroups = computed(() => undoGroups.value.filter((group) => selectedUndoIds.value.includes(group.key)))
const outsourceBatchProcessLabels = computed(() => ['全部工序类型', ...outsourceBatchProcessOptions.value.map((item) => item.label)])
const outsourceBatchProcessIndex = computed(() => {
  const index = outsourceBatchProcessOptions.value.findIndex((item) => item.value === outsourceBatchProcessType.value)
  return index >= 0 ? index + 1 : 0
})
const outsourceBatchProcessLabel = computed(() => outsourceBatchProcessOptions.value.find((item) => item.value === outsourceBatchProcessType.value)?.label || '全部工序类型')
const outsourceBatchProjectOptions = computed(() => {
  if (outsourceBatchRows.value.length) {
    return Array.from(new Set(outsourceBatchRows.value.map((row) => row.projectNo).filter(Boolean))).sort(compareUndoText)
  }
  const treeOptions = collectOutsourceBatchProjectOptionsFromTree(buildOutsourceBatchHierarchyTree(outsourceBatchTree.value))
  if (treeOptions.length || normalizeList(outsourceBatchTree.value).length) return treeOptions
  return []
})
const outsourceBatchProjectLabels = computed(() => ['请选择项目', ...outsourceBatchProjectOptions.value])
const outsourceBatchProjectIndex = computed(() => {
  const index = outsourceBatchProjectOptions.value.indexOf(outsourceBatchProjectNo.value)
  return index >= 0 ? index + 1 : 0
})
const outsourceBatchProjectLabel = computed(() => outsourceBatchProjectNo.value || '请选择项目')
const outsourceBatchMoldOptions = computed(() => {
  if (outsourceBatchRows.value.length) {
    return Array.from(new Set(outsourceBatchRows.value
      .filter((row) => !outsourceBatchProjectNo.value || row.projectNo === outsourceBatchProjectNo.value)
      .map((row) => row.moldNo)
      .filter(Boolean))).sort(compareUndoText)
  }
  const treeOptions = collectOutsourceBatchMoldOptionsFromTree(buildOutsourceBatchHierarchyTree(outsourceBatchTree.value), outsourceBatchProjectNo.value)
  if (treeOptions.length || normalizeList(outsourceBatchTree.value).length) return treeOptions
  return []
})
const outsourceBatchMoldLabels = computed(() => ['请选择模具', ...outsourceBatchMoldOptions.value])
const outsourceBatchMoldIndex = computed(() => {
  const index = outsourceBatchMoldOptions.value.indexOf(outsourceBatchMoldNo.value)
  return index >= 0 ? index + 1 : 0
})
const outsourceBatchMoldLabel = computed(() => outsourceBatchMoldNo.value || '请选择模具')
const outsourceBatchOrderOptions = computed(() => {
  if (outsourceBatchRows.value.length) {
    return Array.from(new Set(outsourceBatchRows.value
      .filter((row) => (!outsourceBatchProjectNo.value || row.projectNo === outsourceBatchProjectNo.value)
        && (!outsourceBatchMoldNo.value || row.moldNo === outsourceBatchMoldNo.value))
      .map((row) => row.orderNo)
      .filter(Boolean))).sort(compareUndoText)
  }
  const treeOptions = collectOutsourceBatchOrderOptionsFromTree(buildOutsourceBatchHierarchyTree(outsourceBatchTree.value), outsourceBatchProjectNo.value, outsourceBatchMoldNo.value)
  if (treeOptions.length || normalizeList(outsourceBatchTree.value).length) return treeOptions
  return []
})
const outsourceBatchOrderLabels = computed(() => ['请选择工单', ...outsourceBatchOrderOptions.value])
const outsourceBatchOrderIndex = computed(() => {
  const index = outsourceBatchOrderOptions.value.indexOf(outsourceBatchOrderNo.value)
  return index >= 0 ? index + 1 : 0
})
const outsourceBatchOrderLabel = computed(() => outsourceBatchOrderNo.value || '请选择工单')
const outsourceBatchFilteredRows = computed(() => outsourceBatchRows.value.filter((row) => {
  const projectMatched = !outsourceBatchProjectNo.value || row.projectNo === outsourceBatchProjectNo.value
  const moldMatched = !outsourceBatchMoldNo.value || row.moldNo === outsourceBatchMoldNo.value
  const orderMatched = !outsourceBatchOrderNo.value || row.orderNo === outsourceBatchOrderNo.value
  const processMatched = !outsourceBatchProcessType.value || row.operationType === outsourceBatchProcessType.value
  return projectMatched && moldMatched && orderMatched && processMatched
}))
const outsourceBatchGroups = computed(() => groupBatchOutsourceOperations(outsourceBatchFilteredRows.value))
const outsourceBatchTreeData = computed(() => {
  const serverTree = normalizeList(outsourceBatchTree.value)
  const sourceTree = serverTree.length ? buildOutsourceBatchHierarchyTree(serverTree) : buildBatchOutsourceTree(outsourceBatchGroups.value)
  return filterOutsourceBatchTree(normalizeOutsourceBatchDisplayTree(sourceTree))
})
const outsourceBatchLeafKeys = computed(() => collectOutsourceBatchLeafKeys(outsourceBatchTreeData.value))
const outsourceBatchSelectableKeys = computed(() => collectOutsourceBatchSelectableKeys(outsourceBatchTreeData.value))
const outsourceBatchLeafKeySet = computed(() => new Set(outsourceBatchLeafKeys.value))
const outsourceBatchCheckedLeafKeys = computed(() => outsourceBatchCheckedKeys.value.filter((key) => outsourceBatchLeafKeySet.value.has(String(key || '').trim())))
const outsourceBatchVisibleRows = computed(() => flattenOutsourceBatchRows(outsourceBatchTreeData.value))
const outsourceBatchSelectedParts = computed(() => collectOutsourceBatchSelectedNodes(outsourceBatchTreeData.value, 'part'))
const outsourceBatchSelectedPartGroupKeys = computed(() => new Set(outsourceBatchSelectedParts.value.flatMap((part) => normalizeList(part.groups).map((group) => group.key))))
const outsourceBatchSelectedGroups = computed(() => outsourceBatchGroups.value.filter((group) => (
  outsourceBatchCheckedKeys.value.includes(group.key) && !outsourceBatchSelectedPartGroupKeys.value.has(group.key)
)))
const outsourceBatchSelectedVisibleCount = computed(() => outsourceBatchCheckedKeys.value.length)
const outsourceBatchSelectedLeafNodes = computed(() => collectOutsourceBatchSelectedLeafNodes(outsourceBatchTreeData.value))
const outsourceBatchSelectedOperationCount = computed(() => outsourceBatchSelectedLeafNodes.value.reduce((total, node) => total + numberValue(node.faceCount, node.type === 'part' ? normalizeList(node.groups).length : 1), 0))
const outsourceBatchAllSelected = computed(() => outsourceBatchLeafKeys.value.length > 0 && outsourceBatchLeafKeys.value.every((key) => outsourceBatchCheckedKeys.value.includes(key)))
const outsourceBatchTreeStats = computed(() => ({
  leafCount: outsourceBatchLeafKeys.value.length,
  operationCount: countOutsourceBatchOperationNodes(outsourceBatchTreeData.value) || outsourceBatchGroups.value.length,
}))
const outsourceBatchStats = computed(() => collectOutsourceBatchStats(outsourceBatchTreeData.value, outsourceBatchCheckedLeafKeys.value))
const outsourceBatchHelpText = computed(() => (
  outsourceBatchScope.value === 'part'
    ? '零件委外仅展示到零件层；勾选零件表示该零件全部未完成工序一起委外。'
    : '批量委外等同于多选执行工单进度报表的委外操作：各零件首道工序立即进入委外中，其余工序等待上一道完成后自动委外。'
))
const routeAdjustPageCount = computed(() => Math.max(1, Math.ceil(Number(routeAdjustTotal.value || routeAdjustWorkOrders.value.length || 0) / Math.max(Number(routeAdjustPageSize.value) || 1, 1))))
const routeAdjustSteps = computed(() => normalizeList(routeAdjustDetail.value?.steps))
const routeAdjustProcesses = computed(() => normalizeList(routeAdjustDetail.value?.available_processes))
const capacityReserveReservedRows = computed(() => normalizeList(capacityReservePreview.value?.reservedEquipment || capacityReservePreview.value?.reserved_equipment))
const capacityReserveEnabledRows = computed(() => normalizeList(capacityReservePreview.value?.enabledEquipment || capacityReservePreview.value?.enabled_equipment))
const capacityReserveUnavailableRows = computed(() => normalizeList(capacityReservePreview.value?.unavailableEquipment || capacityReservePreview.value?.unavailable_equipment))
const capacityReserveAllRows = computed(() => normalizeList(capacityReservePreview.value?.allEquipment || capacityReservePreview.value?.all_equipment))
const routeSelectedWorkOrder = computed(() => routeAdjustDetail.value?.work_order || routeAdjustWorkOrders.value.find((row) => routeWorkId(row) === routeAdjustSelectedWorkId.value) || {})
const routeSelectedPartName = computed(() => firstText(routeSelectedWorkOrder.value.product_id, routeSelectedWorkOrder.value.part_no, routeSelectedWorkOrder.value.partNo))
const routeSelectedWorkDetails = computed(() => {
  const row = routeSelectedWorkOrder.value || {}
  return [
    { label: '订单', value: displayValue(row.order_id || routeAdjustSelectedOrderId.value) },
    { label: '模号', value: displayValue(row.mold_code || row.sub_project_id) },
    { label: '零件', value: displayValue(row.product_id || row.part_no) },
    { label: '数量', value: displayValue(row.quantity) },
    { label: '计划开工', value: formatRouteDateTime(row.planned_start_time) },
    { label: '计划完工', value: formatRouteDateTime(row.planned_end_time) },
    { label: '要求交期', value: formatRouteDate(row.required_delivery_date) },
    { label: '优先级', value: displayValue(row.priority) },
    { label: '精度等级', value: displayValue(row.precision_level) },
    { label: '材料硬度', value: displayValue(row.material_hardness) },
    { label: '加工余量', value: displayValue(row.machining_allowance) },
    { label: '工艺模板', value: displayValue(row.process_id) },
  ]
})
const routeAdjustActionOptions = [
  { text: '替换', value: 'replace' },
  { text: '插入', value: 'insert' },
  { text: '删除', value: 'delete' },
  { text: '移动', value: 'move' },
]
const exceptionStageOptions = [
  { text: '设计/设变', value: 'design', ownerDept: '设计' },
  { text: '采购', value: 'purchase', ownerDept: '采购' },
  { text: '原材料', value: 'material', ownerDept: '采购/仓库' },
  { text: '五金件', value: 'hardware', ownerDept: '采购/仓库' },
  { text: '仓库', value: 'warehouse', ownerDept: '仓库' },
  { text: '委外', value: 'outsourcing', ownerDept: '委外' },
  { text: '品质', value: 'quality', ownerDept: '品质' },
  { text: '加工', value: 'production', ownerDept: '生产/排产' },
  { text: '装配', value: 'assembly', ownerDept: '装配' },
  { text: '试模', value: 'trial', ownerDept: '试模/项目' },
  { text: '报废/返修', value: 'scrap_rework', ownerDept: '生产/排产' },
  { text: '人工跟进', value: 'manual', ownerDept: '项目' },
]
const exceptionTypeBaseOptions = [
  { text: '修图改图', value: 'mold_repair_modify', sourceTypes: ['design'] },
  { text: '图纸/版本变更', value: 'design_change', sourceTypes: ['design'] },
  { text: '资料缺失/不一致', value: 'design_data_issue', sourceTypes: ['design'] },
  { text: '采购延期', value: 'purchase_delay', sourceTypes: ['purchase', 'material', 'hardware'] },
  { text: '供应商异常', value: 'supplier_issue', sourceTypes: ['purchase', 'material', 'hardware'] },
  { text: '采购单据异常', value: 'purchase_doc_issue', sourceTypes: ['purchase'] },
  { text: '到货异常', value: 'delivery_exception', sourceTypes: ['warehouse', 'material', 'hardware'] },
  { text: '仓库签收异常', value: 'warehouse_receipt', sourceTypes: ['warehouse'] },
  { text: '入库/复核异常', value: 'warehouse_check_issue', sourceTypes: ['warehouse'] },
  { text: '委外延期', value: 'outsourcing_delay', sourceTypes: ['outsourcing'] },
  { text: '委外质量异常', value: 'outsourcing_quality_issue', sourceTypes: ['outsourcing'] },
  { text: '委外单据异常', value: 'outsourcing_issue', sourceTypes: ['outsourcing'] },
  { text: '材料余量异常', value: 'outsourcing_material_margin', sourceTypes: ['outsourcing'] },
  { text: '材料公差异常', value: 'outsourcing_material_tolerance', sourceTypes: ['outsourcing'] },
  { text: '材料材质异常', value: 'outsourcing_material_quality', sourceTypes: ['outsourcing'] },
  { text: '材料可用性确认', value: 'outsourcing_material_can_use', sourceTypes: ['outsourcing'] },
  { text: '委外材料异常', value: 'outsourcing_material_issue', sourceTypes: ['outsourcing'] },
  { text: '机台故障', value: 'machine_fault', sourceTypes: ['production'] },
  { text: '刀具异常', value: 'tool_broken', sourceTypes: ['production'] },
  { text: '刀具不兼容预警', value: 'tool_incompatible', sourceTypes: ['production'] },
  { text: '物料短缺', value: 'material_short', sourceTypes: ['production', 'material', 'hardware'] },
  { text: '入库后退货', value: 'post_inbound_return', sourceTypes: ['purchase', 'material', 'hardware', 'warehouse'] },
  { text: '工序延期', value: 'delay', sourceTypes: ['production'] },
  { text: '内部质量异常', value: 'quality_issue', sourceTypes: ['quality', 'production'] },
  { text: '装配缺件/干涉', value: 'assembly_issue', sourceTypes: ['assembly'] },
  { text: '试模异常', value: 'trial_issue', sourceTypes: ['trial'] },
  { text: '零件报废', value: 'scrap', sourceTypes: ['scrap_rework'] },
  { text: '零件返修', value: 'rework', sourceTypes: ['scrap_rework'] },
  { text: '人工跟进事项', value: 'manual_followup_issue', sourceTypes: ['manual'] },
  { text: '其他异常', value: 'other_issue', sourceTypes: ['manual', 'design', 'purchase', 'material', 'hardware', 'warehouse', 'outsourcing', 'quality', 'production', 'assembly', 'trial', 'scrap_rework'] },
]
const exceptionLevelOptions = [
  { text: '一般', value: 'normal' },
  { text: '重要', value: 'important' },
  { text: '紧急', value: 'urgent' },
]
const exceptionDocTypeOptions = [
  { text: '采购单', value: 'purchase_order' },
  { text: '采购交付计划', value: 'purchase_delivery_plan' },
  { text: '送货单', value: 'supplier_delivery' },
  { text: '到货签收', value: 'arrival_confirm' },
  { text: '退货单', value: 'purchase_supplier_return' },
  { text: '委外单', value: 'outsourcing_order' },
  { text: '委外批次', value: 'outsource_batch' },
  { text: '仓库单据', value: 'warehouse_doc' },
  { text: '零件库存', value: 'part_inventory' },
  { text: '生产工单', value: 'work_order' },
  { text: '报工记录', value: 'work_report' },
  { text: '整修单', value: 'repair_order' },
  { text: '设变单', value: 'design_change' },
  { text: '试模单', value: 'trial_order' },
  { text: '设计上传', value: 'design_upload' },
  { text: '采购对账单', value: 'purchase_reconcile_statement' },
  { text: '仓库流水', value: 'warehouse_mold_ledger' },
  { text: '对账异议', value: 'purchase_reconcile_dispute' },
  { text: '手工记录', value: 'manual_record' },
]
const exceptionHandleOptions = [
  { text: '人工跟进', value: 'manual_followup' },
  { text: '自动排产', value: 'auto_schedule' },
  { text: '生产工单重排', value: 'work_order_reschedule' },
  { text: '协商扣款', value: 'deduction' },
]
const exceptionSourceModuleMap = {
  design: ['设计清单', '设计上传-修图改图', '图纸版本', '设变申请'],
  purchase: ['采购聊天', '采购单', '供应商交期', '采购工作台'],
  material: ['原材料采购', '钢料入库', '物料齐套'],
  hardware: ['五金件采购', '五金件入库', '物料齐套'],
  warehouse: ['仓库签收', '入库复核', '库存盘点'],
  outsourcing: ['委外订单', '委外供应商', '委外回厂', '材料异常上报'],
  quality: ['品质检验', '质量判定', '让步接收'],
  production: ['加工报工', '工单执行', '设备点检', '排产执行'],
  assembly: ['装配现场', '装配检验'],
  trial: ['试模现场', '试模报告'],
  scrap_rework: ['报废申请', '返修申请', '整修单'],
  manual: ['人工记录', '现场反馈', '客户沟通'],
}
const exceptionDecisionOptions = [
  { text: '否', value: 0 },
  { text: '是', value: 1 },
]
const exceptionDecisionLabels = computed(() => exceptionDecisionOptions.map((item) => item.text))
const routeAdjustRequiresOperation = computed(() => ['replace', 'delete', 'move'].includes(routeAdjustForm.value.action))
const routeAdjustRequiresProcessType = computed(() => ['replace', 'insert'].includes(routeAdjustForm.value.action))
const routeAdjustRequiresTargetIndex = computed(() => ['insert', 'move'].includes(routeAdjustForm.value.action))
const routeAdjustStepLabels = computed(() => routeAdjustSteps.value.map((step) => `${displayValue(step.sequence)}. ${displayValue(step.process_label || step.display_name || routeStepOperationId(step))}`))
const routeAdjustStepIndex = computed(() => Math.max(0, routeAdjustSteps.value.findIndex((step) => routeStepOperationId(step) === routeAdjustForm.value.operation_id)))
const routeAdjustStepLabel = computed(() => routeAdjustStepLabels.value[routeAdjustStepIndex.value] || '请选择当前工序')
const routeAdjustProcessLabels = computed(() => routeAdjustProcesses.value.map((item) => `${routeProcessValue(item)} - ${routeProcessLabel(item)}`.replace(/ - $/, '')))
const routeAdjustProcessIndex = computed(() => Math.max(0, routeAdjustProcesses.value.findIndex((item) => routeProcessValue(item) === routeAdjustForm.value.new_process_type)))
const routeAdjustProcessLabel = computed(() => routeAdjustProcessLabels.value[routeAdjustProcessIndex.value] || '请选择目标工艺')
const exceptionStageLabels = computed(() => exceptionStageOptions.map((item) => item.text))
const exceptionStageIndex = computed(() => Math.max(0, exceptionStageOptions.findIndex((item) => item.value === exceptionReportForm.value.stage)))
const exceptionStageLabel = computed(() => exceptionStageOptions[exceptionStageIndex.value]?.text || '人工跟进')
const exceptionSourceModuleOptions = computed(() => [{ text: '请选择或输入来源模块', value: '' }, ...(exceptionSourceModuleMap[exceptionReportForm.value.stage] || exceptionSourceModuleMap.manual).map((value) => ({ text: value, value }))])
const exceptionSourceModuleLabels = computed(() => exceptionSourceModuleOptions.value.map((item) => item.text))
const exceptionSourceModuleIndex = computed(() => Math.max(0, exceptionSourceModuleOptions.value.findIndex((item) => item.value === exceptionReportForm.value.sourceModule)))
const exceptionSourceModuleLabel = computed(() => exceptionSourceModuleOptions.value[exceptionSourceModuleIndex.value]?.text || '请选择或输入来源模块')
const exceptionTypeOptions = computed(() => [
  { text: '请先按环节选择类型', value: '' },
  ...exceptionTypeBaseOptions.filter((item) => !item.sourceTypes?.length || item.sourceTypes.includes(exceptionReportForm.value.stage))
])
const exceptionTypeLabels = computed(() => exceptionTypeOptions.value.map((item) => item.text))
const exceptionTypeIndex = computed(() => Math.max(0, exceptionTypeOptions.value.findIndex((item) => item.value === exceptionReportForm.value.type)))
const exceptionTypeLabel = computed(() => exceptionTypeOptions.value[exceptionTypeIndex.value]?.text || '请选择异常类型')
const exceptionLevelLabels = computed(() => exceptionLevelOptions.map((item) => item.text))
const exceptionLevelIndex = computed(() => Math.max(0, exceptionLevelOptions.findIndex((item) => item.value === exceptionReportForm.value.level)))
const exceptionLevelLabel = computed(() => exceptionLevelOptions[exceptionLevelIndex.value]?.text || '一般')
const exceptionDocTypePickerOptions = computed(() => [{ text: '单据类型', value: '' }, ...exceptionDocTypeOptions])
const exceptionDocTypeLabels = computed(() => exceptionDocTypePickerOptions.value.map((item) => item.text))
const exceptionDocTypeIndex = computed(() => Math.max(0, exceptionDocTypePickerOptions.value.findIndex((item) => item.value === exceptionReportForm.value.relatedDocType)))
const exceptionDocTypeLabel = computed(() => exceptionDocTypePickerOptions.value[exceptionDocTypeIndex.value]?.text || '单据类型')
const exceptionProjectOptions = computed(() => [{ text: '请选择项目号', value: '', row: null }, ...exceptionProjects.value.map((row) => ({ text: exceptionProjectLabelText(row), value: exceptionProjectValue(row), row })).filter((item) => item.value)])
const exceptionProjectLabels = computed(() => exceptionProjectOptions.value.map((item) => item.text))
const exceptionProjectIndex = computed(() => Math.max(0, exceptionProjectOptions.value.findIndex((item) => item.value === exceptionReportForm.value.projectNo)))
const exceptionProjectLabel = computed(() => exceptionProjectOptions.value[exceptionProjectIndex.value]?.text || '请选择项目号')
const exceptionMoldOptions = computed(() => {
  const projectNo = exceptionReportForm.value.projectNo
  if (!projectNo) return [{ text: '请先选择项目号', value: '', row: null }]
  const rows = exceptionMolds.value
    .filter((row) => !exceptionMoldProjectValue(row) || exceptionMoldProjectValue(row) === projectNo)
    .map((row) => ({ text: exceptionMoldLabelText(row), value: exceptionMoldValue(row), row }))
    .filter((item) => item.value)
  return [{ text: rows.length ? '请选择模具号' : '当前项目暂无模具', value: '', row: null }, ...rows]
})
const exceptionMoldLabels = computed(() => exceptionMoldOptions.value.map((item) => item.text))
const exceptionMoldIndex = computed(() => Math.max(0, exceptionMoldOptions.value.findIndex((item) => item.value === exceptionReportForm.value.moldNo)))
const exceptionMoldLabel = computed(() => exceptionMoldOptions.value[exceptionMoldIndex.value]?.text || '请选择模具号')
const exceptionPartOptions = computed(() => {
  const workId = exceptionReportForm.value.workId
  if (!workId) return [{ text: '请先选择关联工单', value: '', row: null }]
  const workOrder = exceptionWorkOrderOptions.value.find((item) => item.value === workId)?.row || {}
  const workPart = exceptionWorkOrderPartValue(workOrder)
  const rows = exceptionParts.value
    .filter((row) => !workPart || exceptionPartValue(row) === workPart)
    .map((row) => ({ text: exceptionPartLabelText(row), value: exceptionPartValue(row), row }))
    .filter((item) => item.value)
  if (!rows.length && workPart) rows.push({ text: workPart, value: workPart, row: workOrder })
  return [{ text: rows.length ? '请选择零件号' : '当前工单暂无零件', value: '', row: null }, ...rows]
})
const exceptionPartLabels = computed(() => exceptionPartOptions.value.map((item) => item.text))
const exceptionPartIndex = computed(() => Math.max(0, exceptionPartOptions.value.findIndex((item) => item.value === exceptionReportForm.value.partNo)))
const exceptionPartLabel = computed(() => exceptionPartOptions.value[exceptionPartIndex.value]?.text || (exceptionReportForm.value.workId ? '请选择零件号' : '请先选择关联工单'))
const exceptionWorkOrderOptions = computed(() => [{ text: '请选择关联工单', value: '', row: null }, ...exceptionWorkOrders.value.map((row) => ({ text: exceptionWorkOrderLabelText(row), value: exceptionWorkOrderValue(row), row })).filter((item) => item.value)])
const exceptionWorkOrderLabels = computed(() => exceptionWorkOrderOptions.value.map((item) => item.text))
const exceptionWorkOrderIndex = computed(() => Math.max(0, exceptionWorkOrderOptions.value.findIndex((item) => item.value === exceptionReportForm.value.workId)))
const exceptionWorkOrderLabel = computed(() => exceptionWorkOrderOptions.value[exceptionWorkOrderIndex.value]?.text || '请选择关联工单')
const exceptionResourceOptions = computed(() => [{ text: '机台、工序或资源名称', value: '' }, ...exceptionResources.value.map((row) => ({ text: exceptionResourceLabelText(row), value: firstText(row.equipmentCode, row.equipment_code, row.equipmentNo, row.equipment_no, row.code, row.name, row.id) }))])
const exceptionResourceLabels = computed(() => exceptionResourceOptions.value.map((item) => item.text))
const exceptionResourceIndex = computed(() => Math.max(0, exceptionResourceOptions.value.findIndex((item) => item.value === exceptionReportForm.value.affectedResource)))
const exceptionResourceLabel = computed(() => exceptionResourceOptions.value[exceptionResourceIndex.value]?.text || '机台、工序或资源名称')
const exceptionRelatedDocOptions = computed(() => {
  const docType = exceptionReportForm.value.relatedDocType
  if (!docType) return [{ text: '请选择单据类型', value: '', row: null }]
  const rows = docType === 'work_order'
    ? exceptionWorkOrders.value.map((row) => ({ text: exceptionWorkOrderLabelText(row), value: exceptionWorkOrderValue(row), row }))
    : exceptionRelatedDocs.value.map((row) => ({ text: exceptionRelatedDocLabelText(row), value: exceptionRelatedDocValue(row), row }))
  return [{ text: docType === 'manual_record' ? '手工记录' : '请选择或输入单据号', value: '', row: null }, ...rows.filter((item) => item.value)]
})
const exceptionRelatedDocLabels = computed(() => exceptionRelatedDocOptions.value.map((item) => item.text))
const exceptionRelatedDocIndex = computed(() => Math.max(0, exceptionRelatedDocOptions.value.findIndex((item) => item.value === exceptionReportForm.value.relatedDocNo)))
const exceptionRelatedDocLabel = computed(() => exceptionRelatedDocOptions.value[exceptionRelatedDocIndex.value]?.text || '请选择或输入单据号')
const exceptionSourceLineOptions = computed(() => [{ text: '选择源单后自动匹配', value: '', row: null }, ...exceptionSourceLines.value.map((row) => ({ text: exceptionSourceLineLabelText(row), value: exceptionSourceLineValue(row), row })).filter((item) => item.value)])
const exceptionSourceLineLabels = computed(() => exceptionSourceLineOptions.value.map((item) => item.text))
const exceptionSourceLineIndex = computed(() => Math.max(0, exceptionSourceLineOptions.value.findIndex((item) => item.value === exceptionReportForm.value.sourceLineId)))
const exceptionSourceLineLabel = computed(() => exceptionSourceLineOptions.value[exceptionSourceLineIndex.value]?.text || '选择源单后自动匹配')
const exceptionDeptOptions = computed(() => [{ text: '请选择责任部门', value: '', row: null }, ...exceptionDepartments.value.map((row) => ({ text: exceptionDeptLabelText(row), value: exceptionDeptValue(row), row })).filter((item) => item.value)])
const exceptionDeptLabels = computed(() => exceptionDeptOptions.value.map((item) => item.text))
const exceptionDeptIndex = computed(() => Math.max(0, exceptionDeptOptions.value.findIndex((item) => item.value === exceptionReportForm.value.ownerDept)))
const exceptionDeptLabel = computed(() => exceptionDeptOptions.value[exceptionDeptIndex.value]?.text || '请选择责任部门')
const exceptionUserOptions = computed(() => {
  if (!exceptionReportForm.value.ownerDept) return [{ text: '请先选择责任部门', value: '', row: null }]
  return [{ text: '请选择责任人', value: '', row: null }, ...exceptionUsers.value.map((row) => ({ text: exceptionUserLabelText(row), value: exceptionUserValue(row), row })).filter((item) => item.value)]
})
const exceptionUserLabels = computed(() => exceptionUserOptions.value.map((item) => item.text))
const exceptionUserIndex = computed(() => Math.max(0, exceptionUserOptions.value.findIndex((item) => item.value === exceptionReportForm.value.ownerUser)))
const exceptionUserLabel = computed(() => exceptionUserOptions.value[exceptionUserIndex.value]?.text || '请选择责任人')
function modeClass(mode, base = 'mode-tab') {
  return currentMode.value === mode ? `${base} active` : base
}
function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.data?.rows)) return value.data.rows
  if (Array.isArray(value?.data?.items)) return value.data.items
  if (Array.isArray(value?.data?.tasks)) return value.data.tasks
  if (Array.isArray(value?.data?.list)) return value.data.list
  if (Array.isArray(value?.data?.records)) return value.data.records
  if (Array.isArray(value?.data?.assignments)) return value.data.assignments
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.tasks)) return value.tasks
  if (Array.isArray(value?.orders)) return value.orders
  if (Array.isArray(value?.operations)) return value.operations
  if (Array.isArray(value?.list)) return value.list
  if (Array.isArray(value?.records)) return value.records
  if (Array.isArray(value?.assignments)) return value.assignments
  return []
}
function normalizeGanttSelections(value) {
  if (Array.isArray(value)) return value
  const nested = normalizeList(value)
  if (nested.length) return nested
  if (typeof value === 'number') return [value]
  if (typeof value !== 'string') return []
  return value.split(/[,，、]/).map((item) => item.trim()).filter(Boolean)
}
function firstText(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue
    const text = String(value).trim()
    if (text) return text
  }
  return ''
}
function displayValue(value, fallback = '-') {
  const text = firstText(value)
  return text || fallback
}
function numberValue(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}
function extractState(response = {}) {
  return response.state || response.data?.state || response.data || {}
}
function normalizeMessage(raw = {}) {
  const role = raw.role || raw.sender || raw.messageRole || 'assistant'
  const sourceWidgets = normalizeList(raw.widgets || raw.messageWidgets || raw.message_widgets || raw.dataWidgets || raw.data_widgets)
  const moldZipImportProgress = sourceWidgets.map(moldZipImportProgressDataFromWidget).find(Boolean) || null
  const costSheetPreview = sourceWidgets.map(costSheetPreviewDataFromWidget).find(Boolean)
  const costSheetDueConfirmationResult = sourceWidgets.map(costSheetDueConfirmationResultDataFromWidget).find(Boolean) || null
  const costSheetPreplanResult = costSheetDueConfirmationResult ? null : sourceWidgets.map(costSheetPreplanResultDataFromWidget).find(Boolean) || null
  const costSheetPreplanProgress = sourceWidgets.map(costSheetPreplanProgressDataFromWidget).find(Boolean) || null
  let widgets = sourceWidgets
    .filter((widget) => !moldZipImportProgressDataFromWidget(widget) && !costSheetPreviewDataFromWidget(widget) && !costSheetPreplanResultDataFromWidget(widget) && !costSheetPreplanProgressDataFromWidget(widget) && !costSheetDueConfirmationResultDataFromWidget(widget))
    .map(normalizeSchedulingDisplayWidget)
  const uiActions = normalizeMessageUiActions(raw, widgets)
  if (uiActions.some(isSchedulingViewOpenAction)) widgets = []
  const content = normalizeSchedulingViewContent(
    normalizeSchedulingDisplayContent(firstText(raw.content, raw.text, raw.displayContent), widgets),
    uiActions
  )
  return {
    ...raw,
    role,
    content,
    createdAt: raw.createdAt || raw.created_at || raw.timestamp || new Date().toISOString(),
    widgets,
    uiActions,
    moldZipImportProgress,
    costSheetPreview,
    costSheetPreplanResult,
    costSheetPreplanProgress
  }
}
function messageHasDisplayContent(message) {
  return Boolean(message.content || message.widgets.length || message.uiActions.length || message.moldZipImportProgress || message.costSheetPreview || message.costSheetPreplanResult || message.costSheetPreplanProgress)
}
function messageHasWideCard(message = {}) {
  return Boolean(message.moldZipImportProgress || message.costSheetPreview || message.costSheetPreplanResult || message.costSheetPreplanProgress)
}
function applySessionState(state = {}, options = {}) {
  messages.value = mergeMoldZipStateProgressMessages(
    normalizeSchedulingViewHistoryMessages(normalizeList(state.messages).map(normalizeMessage)).filter(messageHasDisplayContent),
    state
  )
  sessionId.value = firstText(state.id, state.sessionId, state.session_id, sessionId.value)
  saveLocalSession({
    sessionId: sessionId.value,
    title: firstText(options.title, state.title, messages.value[0]?.content, '排产人员对话'),
    updatedAt: firstText(state.updatedAt, state.updated_at, new Date().toISOString())
  })
  if (options.scroll !== false) scrollToBottom()
}
function messageListSignature(items = []) {
  return normalizeList(items).map((item) => [
    firstText(item.id, item.messageId, item.message_id),
    firstText(item.role, item.sender, item.messageRole, item.message_role),
    firstText(item.content, item.text, item.displayContent),
    JSON.stringify(item.widgets || item.messageWidgets || item.message_widgets || [])
  ].join('|')).join('\n')
}
async function ensureSession(title = '排产人员对话') {
  if (sessionId.value) return sessionId.value
  const res = await productionPlannerAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '创建对话失败')
  const state = extractState(res)
  sessionId.value = firstText(state.id, state.sessionId, state.session_id, res.data?.id, res.data?.sessionId, res.data?.session_id)
  if (!sessionId.value) throw new Error('创建对话失败')
  saveLocalSession({ sessionId: sessionId.value, title, updatedAt: new Date().toISOString() })
  return sessionId.value
}
async function createUploadSession(title = '排产人员对话') {
  const res = await productionPlannerAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '创建对话失败')
  const state = extractState(res)
  const newSessionId = firstText(state.id, state.sessionId, state.session_id, res.data?.id, res.data?.sessionId, res.data?.session_id)
  if (!newSessionId) throw new Error('创建对话失败')
  saveLocalSession({ sessionId: newSessionId, title, updatedAt: new Date().toISOString() })
  return newSessionId
}
async function sendMessage() {
  const content = inputText.value.trim()
  const files = selectedFiles.value.length ? [...selectedFiles.value] : (selectedFile.value ? [selectedFile.value] : [])
  const hasFile = files.length > 0
  if ((!content && !hasFile) || (!hasFile && sending.value) || (hasFile && sending.value && !uploadSubmitting.value)) return
  if (hasFile) {
    await uploadFilesAsNewChats(files, content)
    return
  }
  const schedulingView = schedulingViewIntentFromText(content)
  if (schedulingView) {
    await sendSchedulingViewOpenMessage(content, schedulingView)
    return
  }
  inputText.value = ''
  currentMode.value = 'chat'
  messages.value = [...messages.value, normalizeMessage({ role: 'user', content, createdAt: new Date().toISOString() })]
  const assistantCountBefore = messages.value.filter((message) => message.role === 'assistant').length
  sending.value = true
  scrollToBottom()
  try {
    await ensureSession(content.slice(0, 30) || '排产人员对话')
    const res = await productionPlannerAiConversationApi.sendMessage(sessionId.value, content)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '发送失败')
    await refreshCurrentSessionMessages(assistantCountBefore)
    syncSidebarSummaries()
  } catch (error) {
    toast.error(error?.message || '发送失败')
  } finally {
    sending.value = false
    if (sessionId.value && currentMode.value === 'chat') startChatMessagePolling(sessionId.value)
    scrollToBottom()
  }
}
async function uploadFilesAsNewChats(files = [], content = '') {
  const uploadFiles = files.filter(Boolean)
  if (!uploadFiles.length) return
  if (uploadType.value === 'moldZip' && uploadFiles.length > 1) {
    await uploadMoldZipFilesAsSingleChat(uploadFiles, content)
    return
  }
  if (uploadType.value === 'costSheet' && uploadFiles.length > 1) {
    await uploadCostSheetFilesAsSingleChat(uploadFiles, content)
    return
  }
  clearSelectedUploadFiles()
  for (let index = 0; index < uploadFiles.length; index += 1) {
    await uploadFileAsNewChat(uploadFiles[index], index === 0 ? content : '')
  }
}

async function uploadCostSheetFilesAsSingleChat(files = [], content = '') {
  const uploadFiles = files.filter(Boolean)
  if (!uploadFiles.length || (sending.value && !uploadSubmitting.value)) return
  const currentUploadType = 'costSheet'
  const currentRule = uploadFileRule(currentUploadType)
  if (!validateCostSheetMoldBusinessType(currentUploadType)) return
  for (const file of uploadFiles) {
    if (!uploadFileSource(file)) {
      toast.error('文件路径无效，请重新选择文件')
      return
    }
    if (!validateUploadFile(file, currentUploadType)) return
  }

  const uploadViewToken = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const fileNames = uploadFiles.map(uploadFileName)
  const displayName = `核算清单批次（${uploadFiles.length}份）`
  const userText = `${currentRule.label}：${fileNames.join('、')}${content ? `\n${content}` : ''}`
  activeUploadViewToken.value = uploadViewToken
  inputText.value = ''
  clearSelectedUploadFiles()
  currentMode.value = 'chat'
  sessionId.value = ''
  messages.value = [normalizeMessage({ role: 'user', content: userText, createdAt: new Date().toISOString() })]
  activeUploadCount.value += 1
  sending.value = true
  scrollToBottom()
  let uploadSessionId = ''
  let progressMessageId = ''
  let progressStartedAt = 0
  try {
    uploadSessionId = await createUploadSession(displayName.slice(0, 30) || currentRule.label)
    await persistMessageToSession(uploadSessionId, normalizeMessage({
      id: `local-user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      role: 'user',
      content: userText,
      createdAt: new Date().toISOString()
    }))
    if (activeUploadViewToken.value === uploadViewToken) sessionId.value = uploadSessionId
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      const progress = appendCostSheetPreviewProgressMessage(displayName)
      progressMessageId = progress.messageId
      progressStartedAt = progress.startedAt
    }

    const uploadRes = await productionPlannerAiConversationApi.inspectCostSheet(uploadSessionId, uploadFiles, {
      fileName: displayName,
      moldBusinessType: costSheetMoldBusinessType.value
    })
    if (uploadRes.code !== API_CODE_SUCCESS) {
      const error = new Error(uploadRes.message || '核算清单批量上传失败')
      error.payload = uploadRes.data
      throw error
    }
    if (progressMessageId && isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      const remaining = COST_SHEET_PREVIEW_PROGRESS_MIN_VISIBLE_MS - (Date.now() - progressStartedAt)
      if (remaining > 0) await wait(remaining)
      completeCostSheetProgressMessage(progressMessageId, '批量核算清单预览完成')
      await wait(250)
      removeLocalMessage(progressMessageId)
      progressMessageId = ''
    }

    const data = uploadData(uploadRes)
    const batchPreviews = normalizeList(data.batchPreviews)
    if (batchPreviews.length) {
      batchPreviews.forEach((item, index) => {
        const response = record(item.response) || item
        appendCostSheetPreviewMessage(response, firstText(item.fileName, fileNames[index], '核算清单'))
      })
    } else {
      const handled = await finishCostSheetUpload(uploadRes, displayName, uploadSessionId, uploadViewToken)
      if (!handled && isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
        appendCostSheetPreviewMessage(uploadRes, displayName)
      }
    }
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      await refreshCurrentSessionMessages(0, { attempts: 8, delay: 800 })
    }
    syncSidebarSummaries()
  } catch (error) {
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      if (progressMessageId) {
        const remaining = COST_SHEET_PREVIEW_PROGRESS_MIN_VISIBLE_MS - (Date.now() - progressStartedAt)
        if (remaining > 0) await wait(remaining)
        completeCostSheetProgressMessage(progressMessageId, '批量核算清单预览失败')
        await wait(250)
        removeLocalMessage(progressMessageId)
        progressMessageId = ''
      }
      toast.error(error?.message || '核算清单批量上传失败')
    }
  } finally {
    if (progressMessageId && isCurrentUploadSession(uploadSessionId, uploadViewToken)) removeLocalMessage(progressMessageId)
    activeUploadCount.value = Math.max(0, activeUploadCount.value - 1)
    if (!activeUploadCount.value) sending.value = false
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) scrollToBottom()
  }
}
async function uploadMoldZipFilesAsSingleChat(files = [], content = '') {
  const uploadFiles = files.filter(Boolean)
  if (!uploadFiles.length || (sending.value && !uploadSubmitting.value)) return
  const currentUploadType = 'moldZip'
  const currentRule = uploadFileRule(currentUploadType)
  for (const file of uploadFiles) {
    if (!uploadFilePath(file)) {
      toast.error('文件路径无效，请重新选择文件')
      return
    }
    if (!validateUploadFile(file, currentUploadType)) return
  }
  const uploadViewToken = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const firstFileName = uploadFileName(uploadFiles[0])
  const title = uploadFiles.length > 1 ? `上传模具 ZIP：${uploadFiles.length} 套` : firstFileName.slice(0, 30)
  activeUploadViewToken.value = uploadViewToken
  inputText.value = ''
  clearSelectedUploadFiles()
  currentMode.value = 'chat'
  sessionId.value = ''
  messages.value = []
  activeUploadCount.value += 1
  sending.value = true
  scrollToBottom()
  let uploadSessionId = ''
  try {
    uploadSessionId = await createUploadSession(title || currentRule.label)
    if (activeUploadViewToken.value === uploadViewToken) {
      sessionId.value = uploadSessionId
    }
    const uploadItems = uploadFiles.map((file, index) => {
      const fileName = uploadFileName(file)
      return {
        file,
        fileName,
        filePath: uploadFilePath(file),
        userMessage: normalizeMessage({
          id: `local-user-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
          role: 'user',
          content: `${currentRule.label}：${fileName}${index === 0 && content ? `\n${content}` : ''}`,
          createdAt: new Date().toISOString()
        })
      }
    })
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      messages.value = [...messages.value, ...uploadItems.map((item) => item.userMessage)].filter(messageHasDisplayContent)
      scrollToBottom()
    }
    for (const item of uploadItems) {
      await persistMessageToSession(uploadSessionId, item.userMessage)
    }
    let nextUploadIndex = 0
    const runUploadWorker = async () => {
      while (nextUploadIndex < uploadItems.length) {
        const item = uploadItems[nextUploadIndex]
        nextUploadIndex += 1
        const { filePath, fileName } = item
        try {
          const moldNo = moldNoFromZipFileName(fileName)
          if (moldNo) {
            const checkRes = await productionPlannerAiConversationApi.checkMoldZipImport(uploadSessionId, moldNo)
            const checkData = record(checkRes.data) || {}
            if (checkRes.code !== API_CODE_SUCCESS || checkData.allowed === false) {
              const error = new Error(moldZipCheckErrorMessage(checkRes, moldNo))
              error.payload = checkData
              error.moldZipCheckFailed = true
              throw error
            }
          }
          let uploadRes = await productionPlannerAiConversationApi.importMoldZip(uploadSessionId, filePath)
          if (uploadRes.code !== API_CODE_SUCCESS) {
            const recoveredRes = await recoverMoldZipUploadResult(uploadSessionId, fileName).catch(() => null)
            if (recoveredRes) uploadRes = recoveredRes
          }
          if (uploadRes.code !== API_CODE_SUCCESS) {
            const error = new Error(uploadRes.message || `${currentRule.label}上传失败`)
            error.payload = uploadRes.data
            throw error
          }
          const uploadHandled = await finishMoldZipUpload(uploadRes, fileName, uploadSessionId, uploadViewToken)
          const uploadState = extractState(uploadRes)
          if (isCurrentUploadSession(uploadSessionId, uploadViewToken) && !uploadHandled && normalizeList(uploadState.messages).length) {
            applySessionState(uploadState)
          }
        } catch (error) {
          if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
            await appendMoldZipUploadFailureMessage(error, fileName, uploadSessionId)
          }
        }
      }
    }
    await Promise.all(
      Array.from(
        { length: Math.min(MOLD_ZIP_UPLOAD_CONCURRENCY, uploadItems.length) },
        () => runUploadWorker()
      )
    )
    syncSidebarSummaries()
  } catch (error) {
    toast.error(error?.message || '模具 ZIP 批量导入失败')
  } finally {
    activeUploadCount.value = Math.max(0, activeUploadCount.value - 1)
    if (!activeUploadCount.value) sending.value = false
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      scrollToBottom()
    }
  }
}
function uploadFileRule(type = uploadType.value) {
  return UPLOAD_FILE_RULES[type] || UPLOAD_FILE_RULES.moldZip
}
function uploadFilePath(file = {}) {
  return firstText(file.path, file.tempFilePath, file.url)
}
function uploadFileSource(file = {}) {
  return uploadFilePath(file) || file.file || file.rawFile || null
}
function uploadFileName(file = {}) {
  const path = uploadFilePath(file)
  return firstText(file.name, file.fileName, path.split(/[\\/]/).pop(), '上传文件')
}
function uploadFileExt(file = {}) {
  const fileName = uploadFileName(file).split(/[?#]/)[0]
  const index = fileName.lastIndexOf('.')
  return index >= 0 ? fileName.slice(index + 1).toLowerCase() : ''
}
function isAllowedUploadFile(file, type = uploadType.value) {
  return uploadFileRule(type).extensions.includes(uploadFileExt(file))
}
function validateUploadFile(file, type = uploadType.value) {
  const rule = uploadFileRule(type)
  if (isAllowedUploadFile(file, type)) return true
  toast.error(`${rule.label}仅支持 ${rule.extensions.map((ext) => `.${ext}`).join('、')} 文件`)
  return false
}
function clearSelectedUploadFiles() {
  selectedFile.value = null
  selectedFiles.value = []
}
function changeUploadType(type) {
  uploadType.value = type
  if (type !== 'costSheet') {
    costSheetMoldBusinessType.value = ''
  }
  const files = selectedFiles.value.length ? selectedFiles.value : (selectedFile.value ? [selectedFile.value] : [])
  if (files.some((file) => !isAllowedUploadFile(file, type))) {
    clearSelectedUploadFiles()
  }
}
function changeCostSheetMoldBusinessType(type) {
  costSheetMoldBusinessType.value = type
}
function validateCostSheetMoldBusinessType(type = uploadType.value) {
  if (type !== 'costSheet') return true
  if (costSheetMoldBusinessType.value) return true
  toast.error('请先选择新模或修模改模')
  return false
}
function changeCostSheetDueDate(event) {
  costSheetDueDate.value = event?.detail?.value || ''
}
function changeCostSheetDueTime(event) {
  costSheetDueTime.value = event?.detail?.value || ''
}
function costSheetPlannedDueTimeText() {
  if (!costSheetDueDate.value || !costSheetDueTime.value) return ''
  return `${costSheetDueDate.value} ${costSheetDueTime.value}:00`
}
function closeCostSheetDueDialog() {
  costSheetDueDialog.value?.close?.()
}
function cancelCostSheetPreplanOptions() {
  const resolve = costSheetDueResolver
  costSheetDueResolver = null
  closeCostSheetDueDialog()
  resolve?.(null)
}
function confirmCostSheetPreplanOptions() {
  const resolve = costSheetDueResolver
  costSheetDueResolver = null
  closeCostSheetDueDialog()
  resolve?.({
    plannedDueTime: '',
    preplanGranularity: costSheetPreplanGranularity.value || 'operation'
  })
}
function requestCostSheetPreplanOptions() {
  costSheetDueResolver?.(null)
  costSheetDueResolver = null
  costSheetDueDate.value = ''
  costSheetDueTime.value = ''
  costSheetPreplanGranularity.value = 'operation'
  return new Promise((resolve) => {
    costSheetDueResolver = resolve
    costSheetDueDialog.value?.open?.()
  })
}
async function uploadFileAsNewChat(file, content = '') {
  if (!file || (sending.value && !uploadSubmitting.value)) return
  const filePath = uploadFilePath(file)
  if (!filePath) {
    toast.error('文件路径无效，请重新选择文件')
    return
  }
  const currentUploadType = uploadType.value
  if (!validateUploadFile(file, currentUploadType)) return
  if (!validateCostSheetMoldBusinessType(currentUploadType)) return
  const currentRule = uploadFileRule(currentUploadType)
  const fileName = uploadFileName(file)
  const fileLabel = currentRule.label
  const userText = `${fileLabel}：${fileName}${content ? `\n${content}` : ''}`
  const uploadViewToken = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  activeUploadViewToken.value = uploadViewToken
  inputText.value = ''
  clearSelectedUploadFiles()
  currentMode.value = 'chat'
  sessionId.value = ''
  messages.value = [normalizeMessage({ role: 'user', content: userText, createdAt: new Date().toISOString() })]
  activeUploadCount.value += 1
  sending.value = true
  scrollToBottom()
  let uploadSessionId = ''
  let costSheetPreviewProgressMessageId = ''
  let costSheetPreviewProgressStartedAt = 0
  try {
    uploadSessionId = await createUploadSession(fileName.slice(0, 30) || fileLabel)
    await persistMessageToSession(uploadSessionId, normalizeMessage({
      id: `local-user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      role: 'user',
      content: userText,
      createdAt: new Date().toISOString()
    }))
    if (activeUploadViewToken.value === uploadViewToken) {
      sessionId.value = uploadSessionId
    }
    if (currentUploadType === 'costSheet' && isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      const progress = appendCostSheetPreviewProgressMessage(fileName)
      costSheetPreviewProgressMessageId = progress.messageId
      costSheetPreviewProgressStartedAt = progress.startedAt
    }
    if (currentUploadType === 'moldZip') {
      const moldNo = moldNoFromZipFileName(fileName)
      if (moldNo) {
        const checkRes = await productionPlannerAiConversationApi.checkMoldZipImport(uploadSessionId, moldNo)
        const checkData = record(checkRes.data) || {}
        if (checkRes.code !== API_CODE_SUCCESS || checkData.allowed === false) {
          const error = new Error(moldZipCheckErrorMessage(checkRes, moldNo))
          error.payload = checkData
          error.moldZipCheckFailed = true
          throw error
        }
      }
    }
    let uploadRes = currentUploadType === 'moldZip'
      ? await productionPlannerAiConversationApi.importMoldZip(uploadSessionId, filePath)
      : await productionPlannerAiConversationApi.inspectCostSheet(uploadSessionId, filePath, {
          fileName,
          moldBusinessType: costSheetMoldBusinessType.value
        })
    if (uploadRes.code !== API_CODE_SUCCESS) {
      if (currentUploadType === 'moldZip') {
        const recoveredRes = await recoverMoldZipUploadResult(uploadSessionId, fileName).catch(() => null)
        if (recoveredRes) uploadRes = recoveredRes
      }
    }
    if (uploadRes.code !== API_CODE_SUCCESS) {
      const error = new Error(uploadRes.message || `${fileLabel}上传失败`)
      error.payload = uploadRes.data
      throw error
    }
    if (costSheetPreviewProgressMessageId && isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      const remaining = COST_SHEET_PREVIEW_PROGRESS_MIN_VISIBLE_MS - (Date.now() - costSheetPreviewProgressStartedAt)
      if (remaining > 0) await wait(remaining)
      completeCostSheetProgressMessage(costSheetPreviewProgressMessageId, '提前委外卡片生成完成')
      await wait(250)
      removeLocalMessage(costSheetPreviewProgressMessageId)
      costSheetPreviewProgressMessageId = ''
    }
    const uploadHandled = currentUploadType === 'moldZip'
      ? await finishMoldZipUpload(uploadRes, fileName, uploadSessionId, uploadViewToken)
      : await finishCostSheetUpload(uploadRes, fileName, uploadSessionId, uploadViewToken)
    const uploadState = extractState(uploadRes)
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken) && !uploadHandled && normalizeList(uploadState.messages).length) applySessionState(uploadState)
    const refreshed = uploadHandled || normalizeList(uploadState.messages).length > 0 || (isCurrentUploadSession(uploadSessionId, uploadViewToken) && await refreshCurrentSessionMessages(0, { attempts: 12, delay: 1000 }))
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken) && !refreshed) {
      messages.value = [...messages.value, normalizeMessage({ role: 'assistant', content: '文件已上传，正在导入/预览排产结果；请稍后在会话卡片中查看。', createdAt: new Date().toISOString() })]
    }
    syncSidebarSummaries()
  } catch (error) {
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      if (currentUploadType === 'moldZip') {
        await appendMoldZipUploadFailureMessage(error, fileName, uploadSessionId)
      } else {
        if (costSheetPreviewProgressMessageId) {
          const remaining = COST_SHEET_PREVIEW_PROGRESS_MIN_VISIBLE_MS - (Date.now() - costSheetPreviewProgressStartedAt)
          if (remaining > 0) await wait(remaining)
          completeCostSheetProgressMessage(costSheetPreviewProgressMessageId, '提前委外卡片生成失败')
          await wait(250)
          removeLocalMessage(costSheetPreviewProgressMessageId)
          costSheetPreviewProgressMessageId = ''
        }
        toast.error(error?.message || '上传失败')
      }
    }
  } finally {
    if (costSheetPreviewProgressMessageId && isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      removeLocalMessage(costSheetPreviewProgressMessageId)
    }
    activeUploadCount.value = Math.max(0, activeUploadCount.value - 1)
    if (!activeUploadCount.value) sending.value = false
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      scrollToBottom()
    }
  }
}
function uploadData(response = {}) {
  return record(response.data) || record(response) || {}
}
function uploadTask(response = {}) {
  const data = uploadData(response)
  return record(data.task) || record(data.data) || data
}
function uploadTaskId(response = {}) {
  const data = uploadData(response)
  const task = uploadTask(response)
  return firstText(task.taskId, task.task_id, task.id, data.taskId, data.task_id, data.id)
}
function uploadTaskStatus(task = {}) {
  return firstText(task.status, task.state, task.taskStatus, task.task_status).toLowerCase()
}
function uploadTaskNumeric(task = {}, ...keys) {
  for (const key of keys) {
    const value = task?.[key]
    if (value === undefined || value === null || value === '') continue
    const number = typeof value === 'string' ? parseFloat(value.replace('%', '')) : Number(value)
    if (Number.isFinite(number)) return number
  }
  return NaN
}
const COST_SHEET_PREPLAN_PROGRESS_STEPS = [
  '上传完成',
  '正在进行预排产',
  '正在生成委外建议',
  '正在检测物料齐套和 NC 程序齐套',
  '正在生成委外审批清单'
]
const COST_SHEET_PREVIEW_PROGRESS_STEPS = [
  '正在读取数据清单',
  '正在解析零件数据',
  '正在识别工序与委外项目',
  '正在整理提前委外选项',
  '正在生成提前委外卡片'
]
const COST_SHEET_PREVIEW_PROGRESS_MIN_VISIBLE_MS = 3200
function costSheetProgressStepIndex(value, fallback = 0) {
  return Math.max(0, Math.min(COST_SHEET_PREPLAN_PROGRESS_STEPS.length - 1, Math.floor(numberValue(value, fallback))))
}
function costSheetElapsedProgressPatch(startedAt = Date.now(), options = {}) {
  const steps = Array.isArray(options.steps) && options.steps.length ? options.steps : COST_SHEET_PREPLAN_PROGRESS_STEPS
  const elapsedSeconds = Math.max(0, Date.now() - numberValue(startedAt, Date.now())) / 1000
  const stepIndex = Math.max(0, Math.min(steps.length - 1, Math.floor(elapsedSeconds / 1.4)))
  const rawPercent = Math.max(8, Math.min(92, 8 + elapsedSeconds * 13))
  const percent = options.directory ? Math.max(8, Math.min(90, Math.round(rawPercent * 0.92 * 10) / 10)) : Math.round(rawPercent * 10) / 10
  const statusText = steps[stepIndex]
  return {
    percent,
    status: statusText,
    statusText,
    currentStageText: statusText,
    stepIndex,
    steps
  }
}
function mergeCostSheetPreplanProgress(current = {}, incoming = {}) {
  const steps = Array.isArray(incoming.steps) && incoming.steps.length
    ? incoming.steps
    : (Array.isArray(current.steps) && current.steps.length ? current.steps : COST_SHEET_PREPLAN_PROGRESS_STEPS)
  const currentStep = Math.max(0, Math.min(steps.length - 1, Math.floor(numberValue(current.stepIndex, 0))))
  const incomingStep = Math.max(0, Math.min(steps.length - 1, Math.floor(numberValue(incoming.stepIndex, currentStep))))
  const currentPercent = Math.max(4, Math.min(100, numberValue(current.percent, 8)))
  const incomingPercent = Math.max(4, Math.min(100, numberValue(incoming.percent, currentPercent)))
  const advancesStage = incomingStep > currentStep
  const advancesWithinStage = incomingStep === currentStep && incomingPercent >= currentPercent
  const acceptsIncomingText = advancesStage || advancesWithinStage
  const currentText = firstText(current.statusText, current.currentStageText, current.status, steps[currentStep])
  const incomingText = firstText(incoming.statusText, incoming.currentStageText, incoming.status, steps[incomingStep])
  const statusText = acceptsIncomingText ? incomingText : currentText
  return {
    stepIndex: Math.max(currentStep, incomingStep),
    percent: Math.max(currentPercent, incomingPercent),
    status: statusText,
    statusText,
    currentStageText: statusText,
    steps,
    subtitle: firstText(incoming.subtitle, current.subtitle)
  }
}
function costSheetTaskProgressPercent(task = {}, fallback = 8) {
  const direct = uploadTaskNumeric(
    task,
    'percent',
    'progressPercent',
    'progress_percent',
    'progressRate',
    'progress_rate',
    'percentage',
    'rate',
    'progress'
  )
  if (Number.isFinite(direct)) {
    const percent = direct > 0 && direct <= 1 ? direct * 100 : direct
    return Math.max(4, Math.min(100, Math.round(percent * 10) / 10))
  }
  const processed = uploadTaskNumeric(task, 'processedStep', 'processed_step', 'currentStep', 'current_step', 'processedCount', 'processed_count', 'processed')
  const total = uploadTaskNumeric(task, 'totalStep', 'total_step', 'stepCount', 'step_count', 'totalCount', 'total_count', 'total')
  if (Number.isFinite(processed) && Number.isFinite(total) && total > 0) {
    return Math.max(4, Math.min(96, Math.round((processed / total) * 1000) / 10))
  }
  return Math.max(4, Math.min(96, fallback))
}
function costSheetTaskProgressPatch(task = {}, attempt = 0) {
  const status = firstText(task.currentStage, task.current_stage, task.status, task.state, 'processing').toLowerCase()
  const fallbackPercent = Math.min(90, 12 + attempt * 2)
  const statusText = firstText(
    task.statusText,
    task.status_text,
    task.currentStageText,
    task.current_stage_text,
    task.message,
    task.stepName,
    task.step_name,
    COST_SHEET_PREPLAN_STAGE_LABELS[status],
    '正在进行预排产'
  )
  return {
    taskId: firstText(task.taskId, task.task_id, task.id),
    progressKind: 'main',
    percent: costSheetTaskProgressPercent(task, fallbackPercent),
    status,
    statusText,
    currentStageText: statusText,
    stepIndex: Math.min(4, Math.floor(attempt / 8))
  }
}
function readableErrorText(value, fallback = '') {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value === 'string') return value.trim() || fallback
  if (Array.isArray(value)) return value.map((item) => readableErrorText(item)).filter(Boolean).join('; ') || fallback
  if (typeof value === 'object') {
    const nested = readableErrorText(value.errorSummary)
      || readableErrorText(value.error_summary)
      || readableErrorText(value.detail)
      || readableErrorText(value.message)
      || readableErrorText(value.msg)
      || readableErrorText(value.error)
      || readableErrorText(value.reason)
    if (nested) return nested
    try {
      return JSON.stringify(value)
    } catch (error) {
      return fallback
    }
  }
  return String(value)
}
function uploadTaskError(task = {}) {
  return readableErrorText(task.errorSummary)
    || readableErrorText(task.error_summary)
    || readableErrorText(task.error)
    || readableErrorText(task.message)
    || readableErrorText(task.msg)
}
function isUploadTaskDone(status) {
  return ['completed', 'success', 'succeeded', 'done', 'finished', 'partial_failed'].includes(status)
}
function isUploadTaskFailed(status) {
  return ['failed', 'error', 'cancelled', 'canceled'].includes(status)
}
function schedulingViewIntentFromText(content = '') {
  const text = String(content || '').trim()
  if (!text || !/(查看|打开|看|弹窗|窗口|页面|图|计划|排程|插单|急单)/.test(text)) return ''
  if (/(紧急)?插单|急单/.test(text)) return 'urgent_order'
  if (/甘特图|甘特计划|甘特/.test(text)) return 'gantt'
  if (/机台排程|机台计划|设备排程|设备计划|机器排程|资源排程/.test(text)) return 'machine_schedule'
  return ''
}
function schedulingViewTitle(view = '') {
  if (view === 'gantt') return '甘特图'
  if (view === 'machine_schedule') return '机台排程'
  if (view === 'urgent_order') return '紧急插单'
  return '排产视图'
}
function schedulingViewSubmitLabel(view = '') {
  const title = schedulingViewTitle(view)
  return `${view === 'urgent_order' ? '打开' : '查看'}${title}`
}
function schedulingViewOpenAction(view = '') {
  const title = schedulingViewTitle(view)
  return {
    id: `scheduling-view-open-${view}-${Date.now()}`,
    label: schedulingViewSubmitLabel(view),
    title: schedulingViewSubmitLabel(view),
    description: view === 'urgent_order' ? '在当前页面打开紧急插单弹窗' : '在当前页面打开只读查看窗口',
    actionType: 'scheduling.view.open',
    values: {
      view,
      title,
      query: {
        fromAgent: '1',
        ...(view === 'urgent_order' ? {} : { readOnly: '1' })
      }
    }
  }
}
function schedulingViewReplyText(view = '') {
  const title = schedulingViewTitle(view)
  return `可以，点击下方按钮即可在弹窗中${view === 'urgent_order' ? '打开' : '查看'}${title}。`
}
async function sendSchedulingViewOpenMessage(content = '', view = '') {
  inputText.value = ''
  currentMode.value = 'chat'
  const userMessage = normalizeMessage({ role: 'user', content, createdAt: new Date().toISOString() })
  messages.value = [...messages.value, userMessage]
  sending.value = true
  scrollToBottom()
  try {
    await ensureSession(content.slice(0, 30) || '排产人员对话')
    await productionPlannerAiConversationApi.persistLocalMessage(sessionId.value, {
      id: `local-user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      role: 'user',
      content
    })
    await persistAssistantMessage(schedulingViewReplyText(view), {
      uiActions: [schedulingViewOpenAction(view)]
    })
    syncSidebarSummaries()
  } catch (error) {
    appendAssistantMessage(schedulingViewReplyText(view), {
      uiActions: [schedulingViewOpenAction(view)]
    })
    toast.error(error?.message || '保存会话失败，已在本地打开操作入口')
  } finally {
    sending.value = false
    scrollToBottom()
  }
}
function appendAssistantMessage(content, options = {}) {
  const message = normalizeMessage({
    id: options.id || `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role: 'assistant',
    content,
    meta: options.meta,
    createdAt: new Date().toISOString(),
    widgets: options.widgets || [],
    uiActions: options.uiActions || options.ui_actions || []
  })
  messages.value = [...messages.value, message]
  scrollToBottom()
  return message.id
}
function appendCostSheetPreviewProgressMessage(fileName = '核算清单') {
  const startedAt = Date.now()
  const messageId = appendAssistantMessage('核算清单已上传，正在生成提前委外卡片。', {
    widgets: [{
      type: 'production_cost_sheet_preplan_progress',
      data: {
        fileName,
        startedAt,
        percent: 8,
        status: COST_SHEET_PREVIEW_PROGRESS_STEPS[0],
        statusText: COST_SHEET_PREVIEW_PROGRESS_STEPS[0],
        currentStageText: COST_SHEET_PREVIEW_PROGRESS_STEPS[0],
        stepIndex: 0,
        steps: COST_SHEET_PREVIEW_PROGRESS_STEPS,
        subtitle: '正在生成提前委外卡片'
      }
    }]
  })
  startCostSheetProgressTimer(messageId, { startedAt, steps: COST_SHEET_PREVIEW_PROGRESS_STEPS })
  return { messageId, startedAt }
}
async function persistAssistantMessage(content, options = {}) {
  const id = options.id || `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const widgets = options.widgets || []
  const uiActions = options.uiActions || options.ui_actions || []
  const meta = options.meta || ''
  if (sessionId.value) {
    const res = await productionPlannerAiConversationApi.persistLocalMessage(sessionId.value, {
      id,
      role: 'assistant',
      content,
      meta,
      widgets,
      uiActions
    })
    if (res.code === API_CODE_SUCCESS || res.code === 200) {
      const payload = record(res.data?.payload) || null
      if (payload) {
        const message = normalizeMessage(payload)
        messages.value = [
          ...messages.value.filter((item) => firstText(item.id, item.messageId) !== firstText(message.id, message.messageId)),
          message
        ].filter(messageHasDisplayContent)
        scrollToBottom()
        return message.id
      }
      return id
    }
  }
  return appendAssistantMessage(content, { id, meta, widgets, uiActions })
}
function removeLocalMessage(messageId) {
  if (!messageId) return
  clearCostSheetProgressTimer(messageId)
  messages.value = messages.value.filter((message) => firstText(message.id, message.messageId) !== messageId)
}
function removeCostSheetProgressByTask(taskId = '') {
  const key = firstText(taskId)
  if (!key) return
  messages.value = messages.value.filter((message) => {
    const progress = record(message.costSheetPreplanProgress)
    const shouldRemove = progress && firstText(progress.taskId, progress.task_id) === key
    if (shouldRemove) clearCostSheetProgressTimer(firstText(message.id, message.messageId))
    return !shouldRemove
  })
}
function updateCostSheetProgressMessage(messageId, patch = {}) {
  if (!messageId) return
  messages.value = messages.value.map((message) => {
    if (firstText(message.id, message.messageId) !== messageId) return message
    const existing = record(message.costSheetPreplanProgress) || {}
    const merged = mergeCostSheetPreplanProgress(existing, patch)
    return normalizeMessage({
      ...message,
      widgets: [{ type: 'production_cost_sheet_preplan_progress', data: { ...existing, ...patch, ...merged } }]
    })
  })
}
function startCostSheetProgressTimer(messageId, options = {}) {
  if (!messageId || costSheetProgressTimers.has(messageId)) return
  const startedAt = numberValue(options.startedAt, Date.now())
  const timer = setInterval(() => {
    updateCostSheetProgressMessage(messageId, costSheetElapsedProgressPatch(startedAt, options))
  }, 300)
  costSheetProgressTimers.set(messageId, timer)
}
function clearCostSheetProgressTimer(messageId) {
  if (!messageId) return
  const timer = costSheetProgressTimers.get(messageId)
  if (timer) {
    clearInterval(timer)
    costSheetProgressTimers.delete(messageId)
  }
}
function completeCostSheetProgressMessage(messageId, statusText = '处理完成') {
  if (!messageId) return
  clearCostSheetProgressTimer(messageId)
  updateCostSheetProgressMessage(messageId, {
    percent: 100,
    status: statusText,
    statusText,
    currentStageText: statusText,
    stepIndex: COST_SHEET_PREPLAN_PROGRESS_STEPS.length - 1
  })
}
function appendCostSheetPreplanProgressMessage(content, data = {}) {
  return appendAssistantMessage(content, {
    widgets: [{
      type: 'production_cost_sheet_preplan_progress',
      data
    }]
  })
}
function appendCostSheetMainPreplanProgressMessage(taskId, fileName, startedAt) {
  return appendCostSheetPreplanProgressMessage('核算清单已上传，自动预排产处理中。', {
    taskId,
    fileName,
    progressKind: 'main',
    percent: 8,
    status: '上传完成',
    statusText: '上传完成',
    currentStageText: '上传完成',
    stepIndex: 0,
    startedAt
  })
}
function clearAllCostSheetProgressTimers() {
  Array.from(costSheetProgressTimers.keys()).forEach(clearCostSheetProgressTimer)
}
function updateMoldZipProgressMessage(messageId, patch = {}) {
  if (!messageId) return
  messages.value = messages.value.map((message) => {
    if (firstText(message.id, message.messageId) !== messageId) return message
    const existing = record(message.moldZipImportProgress) || {}
    return normalizeMessage({
      ...message,
      widgets: [{ type: 'production_mold_zip_import_progress', data: normalizeMoldZipProgress({ ...existing, ...patch }, existing) }]
    })
  })
}
function moldNoFromZipFileName(fileName = '') {
  const baseName = String(fileName || '').split(/[\\/]/).pop().replace(/\.zip$/i, '')
  const match = baseName.match(/[A-Z]\d{4,}-P\d+/i)
  return match ? match[0].toUpperCase() : baseName
}
function moldZipCheckErrorMessage(response = {}, moldNo = '') {
  const data = record(response.data) || {}
  return readableErrorText(data.errorSummary)
    || readableErrorText(data.error_summary)
    || readableErrorText(data.message)
    || readableErrorText(data.msg)
    || readableErrorText(data.detail)
    || readableErrorText(response.message)
    || (moldNo ? `模具[${moldNo}]已完成导入，请勿重复提交模具资料` : '模具 ZIP 导入检查失败')
}
async function recoverMoldZipUploadResult(targetSessionId, fileName = '') {
  const moldNo = moldNoFromZipFileName(fileName)
  if (!targetSessionId || !moldNo) return null
  const checkRes = await productionPlannerAiConversationApi.checkMoldZipImport(targetSessionId, moldNo)
  const data = record(checkRes.data) || {}
  const status = firstText(data.status, data.state).toLowerCase()
  const recoverableStatuses = ['pending', 'importing', 'part_enriching', 'requirement_syncing', 'completed', 'partial_failed']
  if (checkRes.code === API_CODE_SUCCESS && data.allowed === false && recoverableStatuses.includes(status)) {
    return { code: API_CODE_SUCCESS, message: 'success', data }
  }
  return null
}
async function appendMoldZipUploadFailureMessage(error, fileName = '模具 ZIP', targetSessionId = sessionId.value) {
  const payload = record(error?.payload) || {}
  const errorSummary = readableErrorText(payload.errorSummary)
    || readableErrorText(payload.error_summary)
    || readableErrorText(payload.message)
    || readableErrorText(payload.msg)
    || readableErrorText(payload.detail)
    || readableErrorText(error?.payload)
    || readableErrorText(error?.message)
    || '模具 ZIP 导入失败'
  const progress = normalizeMoldZipProgress({
    ...payload,
    taskId: `upload-failed-${Date.now()}`,
    moldNo: firstText(payload.moldNo, payload.mold_no, moldNoFromZipFileName(fileName)),
    zipFileName: fileName,
    fileName,
    status: 'failed',
    currentStage: 'failed',
    statusText: '导入失败',
    totalJsonFiles: 0,
    processedPartCount: 0,
    successPartCount: 0,
    failedPartCount: 0,
    errorSummary
  })
  const content = `${moldZipProgressTitle(progress)} 导入失败：${errorSummary}`
  const progressMessage = normalizeMessage({
    id: `mold-zip-upload-failed-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role: 'assistant',
    content: '',
    createdAt: new Date().toISOString(),
    widgets: [{ type: 'production_mold_zip_import_progress', data: progress }]
  })
  const textMessage = normalizeMessage({
    id: `mold-zip-upload-failed-text-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role: 'assistant',
    content,
    createdAt: new Date().toISOString()
  })
  if (targetSessionId) {
    await persistMessageToSession(targetSessionId, progressMessage).catch(() => progressMessage)
    const persistedText = await persistMessageToSession(targetSessionId, textMessage).catch(() => textMessage)
    messages.value = [...messages.value, progressMessage, persistedText].filter(messageHasDisplayContent)
  } else {
    messages.value = [...messages.value, progressMessage, textMessage].filter(messageHasDisplayContent)
  }
  syncSidebarSummaries()
}
function isCurrentUploadSession(uploadSessionId, uploadViewToken = '') {
  const sameSession = Boolean(currentMode.value === 'chat' && uploadSessionId && sessionId.value === uploadSessionId)
  if (!uploadViewToken) return sameSession
  return sameSession && (!activeUploadViewToken.value || activeUploadViewToken.value === uploadViewToken)
}
async function persistMessageToSession(targetSessionId, message) {
  if (!targetSessionId || !message) return message
  const res = await productionPlannerAiConversationApi.persistLocalMessage(targetSessionId, {
    id: firstText(message.id, message.messageId) || `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role: message.role || 'assistant',
    content: message.content || '',
    widgets: message.widgets || [],
    uiActions: message.uiActions || message.ui_actions || []
  })
  if (res.code === API_CODE_SUCCESS || res.code === 200) {
    const payload = record(res.data?.payload) || null
    if (payload) return normalizeMessage(payload)
  }
  return message
}
function appendCostSheetPreviewMessage(response = {}, fileName = '核算清单') {
  const data = uploadData(response)
  const messageRecord = record(data.message)
  if (messageRecord) {
    messages.value = [...messages.value, normalizeMessage(messageRecord)].filter(messageHasDisplayContent)
    return true
  }
  const preview = record(data.preview) || record(response.preview)
  if (!preview) return false
  appendAssistantMessage(firstText(data.assistantMessage, '核算清单已成功上传。请预览查看并处理。'), {
    widgets: [{ type: 'production_cost_sheet_preview', data: normalizeCostSheetPreview(preview, fileName) }]
  })
  return true
}
function buildCostSheetResultMessage(response = {}, fileName = '核算清单') {
  const data = uploadData(response)
  const messageRecord = record(data.message)
  const result = record(data.result) || record(uploadTask(response).result)
  const assistantMessage = firstText(
    data.assistantMessage,
    messageRecord?.content,
    `已完成核算清单《${fileName}》自动预排产。`
  )
  if (messageRecord) {
    return normalizeMessage({
      ...messageRecord,
      content: firstText(messageRecord.content, assistantMessage, `已完成核算清单《${fileName}》自动预排产。`)
    })
  }
  if (!result) return null
  return normalizeMessage({
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role: 'assistant',
    content: assistantMessage,
    widgets: [{ type: 'production_cost_sheet_preplan_result', data: result }]
  })
}
function appendCostSheetResultMessage(response = {}, fileName = '核算清单') {
  const message = buildCostSheetResultMessage(response, fileName)
  if (!message) return false
  messages.value = [...messages.value, message].filter(messageHasDisplayContent)
  return true
}
async function finishCostSheetUpload(uploadRes, fileName, uploadSessionId = sessionId.value, uploadViewToken = '') {
  const taskId = uploadTaskId(uploadRes)
  if (!uploadSessionId) return false
  if (!taskId) {
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      return appendCostSheetPreviewMessage(uploadRes, fileName)
    }
    return Boolean(record(uploadData(uploadRes).preview))
  }
  if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
    removeCostSheetProgressByTask(taskId)
  }
  const progressMessageIds = []
  const progressStartedAt = Date.now()
  if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
    progressMessageIds.push(appendCostSheetMainPreplanProgressMessage(taskId, fileName, progressStartedAt))
    startCostSheetProgressTimer(progressMessageIds[0], { startedAt: progressStartedAt })
  }
  const pollToken = ++costSheetPreplanPollToken
  for (let attempt = 0; pollToken === costSheetPreplanPollToken; attempt += 1) {
    if (attempt > 0) await wait(1200)
    const res = await productionPlannerAiConversationApi.getCostSheetPreplanTask(uploadSessionId, taskId)
    if (res.code !== API_CODE_SUCCESS) continue
    const task = uploadTask(res)
    const status = uploadTaskStatus(task)
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      updateCostSheetProgressMessage(progressMessageIds[0], costSheetTaskProgressPatch(task, attempt))
    }
    if (isUploadTaskFailed(status)) {
      if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
        progressMessageIds.forEach((messageId) => completeCostSheetProgressMessage(messageId, '预排产失败'))
      }
      throw new Error(uploadTaskError(task) || '核算清单自动预排产失败')
    }
    if (isUploadTaskDone(status)) {
      if (!isCurrentUploadSession(uploadSessionId, uploadViewToken)) return true
      progressMessageIds.forEach((messageId) => completeCostSheetProgressMessage(messageId, '处理完成'))
      const visibleElapsed = Date.now() - progressStartedAt
      await wait(Math.max(700, 2600 - visibleElapsed))
      progressMessageIds.forEach(removeLocalMessage)
      if (appendCostSheetResultMessage(res, fileName)) return true
      return await refreshCurrentSessionMessages(0, { attempts: 8, delay: 800 })
    }
  }
  if (pollToken !== costSheetPreplanPollToken) {
    progressMessageIds.forEach((messageId) => {
      clearCostSheetProgressTimer(messageId)
      removeLocalMessage(messageId)
    })
    return false
  }
  if (pollToken === costSheetPreplanPollToken && isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
    progressMessageIds.forEach((messageId) => {
      clearCostSheetProgressTimer(messageId)
      updateCostSheetProgressMessage(messageId, { percent: 96, status: 'processing', statusText: '后台仍在处理中', currentStageText: '后台仍在处理中', stepIndex: 4 })
    })
  }
  return true
}
async function finishMoldZipUpload(uploadRes, fileName, uploadSessionId = sessionId.value, uploadViewToken = '') {
  const taskId = uploadTaskId(uploadRes)
  if (!uploadSessionId || !taskId) return false
  let lastProgress = normalizeMoldZipProgress(uploadTask(uploadRes), {
    taskId,
    zipFileName: fileName,
    fileName,
    status: 'uploading',
    currentStage: 'uploading'
  })
  const progressMessageId = isCurrentUploadSession(uploadSessionId, uploadViewToken)
    ? appendAssistantMessage('模具 ZIP 已上传，正在导入模具、零件与工序数据。', {
        widgets: [{
          type: 'production_mold_zip_import_progress',
          data: lastProgress
        }]
      })
    : ''
  for (let attempt = 0; attempt < 360; attempt += 1) {
    if (attempt > 0) await wait(1500)
    const res = await productionPlannerAiConversationApi.getMoldZipImportTask(uploadSessionId, taskId)
    if (res.code !== API_CODE_SUCCESS) continue
    const task = uploadTask(res)
    const status = uploadTaskStatus(task)
    lastProgress = normalizeMoldZipProgress(task, lastProgress)
    if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
      updateMoldZipProgressMessage(progressMessageId, lastProgress)
    }
    if (isUploadTaskFailed(status)) throw new Error(uploadTaskError(task) || '模具 ZIP 导入失败')
    if (isUploadTaskDone(status)) {
      if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
        const doneProgress = normalizeMoldZipProgress(task, {
          ...lastProgress,
          status,
          currentStage: status
        })
        updateMoldZipProgressMessage(progressMessageId, doneProgress)
        upsertMoldZipSummaryMessage(doneProgress)
      }
      return true
    }
  }
  if (isCurrentUploadSession(uploadSessionId, uploadViewToken)) {
    updateMoldZipProgressMessage(progressMessageId, {
      ...lastProgress,
      status: firstText(lastProgress.status, 'part_enriching'),
      currentStage: firstText(lastProgress.currentStage, 'part_enriching'),
      statusText: '导入中'
    })
    refreshCurrentSessionMessages(0, { attempts: 2, delay: 800 })
  }
  return true
}
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
async function refreshCurrentSessionMessages(minAssistantCount = 0, options = {}) {
  const targetSessionId = firstText(options.sessionId, sessionId.value)
  if (!targetSessionId) return false
  const attempts = options.attempts || 5
  const delay = options.delay || 700
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (attempt > 0) await wait(delay)
    const res = await productionPlannerAiConversationApi.getSession(targetSessionId)
    if (res.code !== API_CODE_SUCCESS) continue
    const state = extractState(res)
    if (!normalizeList(state.messages).length) continue
    if (currentMode.value !== 'chat' || sessionId.value !== targetSessionId) return false
    const normalizedMessages = normalizeList(state.messages).map(normalizeMessage).filter(messageHasDisplayContent)
    if (messageListSignature(normalizedMessages) !== messageListSignature(messages.value)) {
      applySessionState(state, { scroll: contentAtBottom.value })
    }
    if (messages.value.filter((message) => message.role === 'assistant').length > minAssistantCount) return true
  }
  return false
}
function stopChatMessagePolling() {
  chatMessageRefreshGeneration += 1
  if (chatMessageRefreshTimer) clearInterval(chatMessageRefreshTimer)
  chatMessageRefreshTimer = null
  chatMessageRefreshInFlight = false
}
function startChatMessagePolling(targetSessionId = sessionId.value) {
  stopChatMessagePolling()
  const target = firstText(targetSessionId)
  if (!target || currentMode.value !== 'chat') return
  const generation = chatMessageRefreshGeneration
  chatMessageRefreshTimer = setInterval(async () => {
    if (generation !== chatMessageRefreshGeneration || currentMode.value !== 'chat' || sessionId.value !== target) {
      stopChatMessagePolling()
      return
    }
    if (sending.value || chatMessageRefreshInFlight) return
    chatMessageRefreshInFlight = true
    try {
      if (await refreshCurrentSessionMessages(messages.value.filter((message) => message.role === 'assistant').length, { attempts: 1, delay: 0, sessionId: target }) && generation === chatMessageRefreshGeneration) syncSidebarSummaries()
    } finally {
      chatMessageRefreshInFlight = false
    }
  }, 3000)
}
function useSuggestion(text) {
  inputText.value = text
  composerFocused.value = false
  nextTick(() => {
    composerFocused.value = true
  })
}
function onComposerFocus() {
  composerInputFocused.value = true
}
function onComposerBlur() {
  composerInputFocused.value = false
}
async function sendPrompt(prompt) {
  inputText.value = prompt
  await sendMessage()
}
function cleanFileText(value = '') {
  return String(value === undefined || value === null ? '' : value).trim()
}
function isAndroidApp() {
  const info = uni.getSystemInfoSync?.() || {}
  return info.platform === 'android' && typeof plus !== 'undefined' && plus.android
}
function chooseFileErrorMessage(error) {
  const message = cleanFileText(error?.errMsg || error?.message || error)
  if (!message || /cancel|取消/i.test(message)) return ''
  return message
}
function uploadFileSelectCount(type = uploadType.value) {
  return type === 'moldZip' ? MOLD_ZIP_MAX_SELECT_COUNT : COST_SHEET_MAX_SELECT_COUNT
}
function chooseFileCompat() {
  return new Promise((resolve, reject) => {
    const allowMultiple = true
    if (isAndroidApp()) {
      chooseAndroidFile(allowMultiple).then(resolve).catch(reject)
      return
    }
    const rule = uploadFileRule()
    const options = {
      count: uploadFileSelectCount(),
      type: 'file',
      extension: rule.extensions,
      multiple: allowMultiple,
      success: resolve,
      fail: reject
    }
    if (typeof uni.chooseFile === 'function') {
      uni.chooseFile(options)
      return
    }
    if (typeof uni.chooseMessageFile === 'function') {
      uni.chooseMessageFile(options)
      return
    }
    reject(new Error('当前端不支持选择文件'))
  })
}
function chooseAndroidFile(allowMultiple = false) {
  return new Promise((resolve, reject) => {
    try {
      const main = plus.android.runtimeMainActivity()
      const Intent = plus.android.importClass('android.content.Intent')
      const intent = new Intent(Intent.ACTION_OPEN_DOCUMENT || Intent.ACTION_GET_CONTENT)
      intent.addCategory(Intent.CATEGORY_OPENABLE)
      intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      intent.setType('*/*')
      if (allowMultiple) {
        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE || 'android.intent.extra.ALLOW_MULTIPLE', true)
      }
      const requestCode = 8139
      const previousHandler = main.onActivityResult
      let settled = false
      const finish = (callback, value) => {
        if (settled) return
        settled = true
        main.onActivityResult = previousHandler
        callback(value)
      }
      main.onActivityResult = (code, resultCode, data) => {
        if (code !== requestCode) {
          if (typeof previousHandler === 'function') previousHandler(code, resultCode, data)
          return
        }
        try {
          if (resultCode !== -1 || !data) {
            finish(reject, new Error('已取消选择文件'))
            return
          }
          plus.android.importClass(data)
          const clipData = allowMultiple && typeof data.getClipData === 'function' ? data.getClipData() : null
          if (clipData && typeof clipData.getItemCount === 'function' && clipData.getItemCount() > 0) {
            plus.android.importClass(clipData)
            const tasks = []
            const count = Math.min(clipData.getItemCount(), uploadFileSelectCount())
            for (let index = 0; index < count; index += 1) {
              const item = clipData.getItemAt(index)
              plus.android.importClass(item)
              const itemUri = item.getUri()
              if (itemUri) tasks.push(resolveAndroidFileUri(itemUri))
            }
            if (!tasks.length) {
              finish(reject, new Error('未获取到文件路径'))
              return
            }
            Promise.all(tasks)
              .then((results) => {
                const tempFiles = []
                results.forEach((result) => {
                  const resultFiles = result.tempFiles || []
                  resultFiles.forEach((file) => tempFiles.push(file))
                })
                finish(resolve, { tempFiles })
              })
              .catch((error) => finish(reject, error))
            return
          }
          const uri = data.getData()
          if (!uri) {
            finish(reject, new Error('未获取到文件路径'))
            return
          }
          resolveAndroidFileUri(uri).then((res) => finish(resolve, res)).catch((error) => finish(reject, error))
        } catch (error) {
          finish(reject, error)
        }
      }
      main.startActivityForResult(intent, requestCode)
      setTimeout(() => {
        if (!settled) main.onActivityResult = previousHandler
      }, 60000)
    } catch (error) {
      reject(error)
    }
  })
}
function androidUriDisplayName(uri) {
  try {
    const main = plus.android.runtimeMainActivity()
    const resolver = main.getContentResolver()
    plus.android.importClass(resolver)
    const OpenableColumns = plus.android.importClass('android.provider.OpenableColumns')
    const cursor = resolver.query(uri, null, null, null, null)
    if (!cursor) return ''
    plus.android.importClass(cursor)
    try {
      const index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
      if (index >= 0 && cursor.moveToFirst()) return cleanFileText(cursor.getString(index))
    } finally {
      cursor.close()
    }
  } catch (error) {
    return ''
  }
  return ''
}
function androidFileName(uri) {
  const displayName = androidUriDisplayName(uri)
  if (displayName) return displayName
  const raw = cleanFileText(uri?.getLastPathSegment?.() || uri)
  try {
    const decoded = decodeURIComponent(raw)
    return decoded.split('/').pop() || decoded || `production-upload-${Date.now()}`
  } catch (error) {
    return raw.split('/').pop() || `production-upload-${Date.now()}`
  }
}
function sanitizeAndroidCacheFileName(fileName = '') {
  return cleanFileText(fileName || `production-upload-${Date.now()}`).replace(/[\\/:*?"<>|]+/g, '_')
}
function copyAndroidUriToCache(uri, fileName) {
  return new Promise((resolve, reject) => {
    let inputStream
    let outputStream
    let inputChannel
    let outputChannel
    try {
      const main = plus.android.runtimeMainActivity()
      const resolver = main.getContentResolver()
      plus.android.importClass(resolver)
      try {
        inputStream = resolver.openInputStream(uri)
      } catch (streamError) {
        inputStream = plus.android.invoke(resolver, 'openInputStream', uri)
      }
      if (!inputStream) {
        reject(new Error('无法读取所选文件'))
        return
      }
      const File = plus.android.importClass('java.io.File')
      const FileOutputStream = plus.android.importClass('java.io.FileOutputStream')
      const outFile = new File(main.getCacheDir(), sanitizeAndroidCacheFileName(fileName))
      outputStream = new FileOutputStream(outFile)
      try {
        const Channels = plus.android.importClass('java.nio.channels.Channels')
        inputChannel = Channels.newChannel(inputStream)
        outputChannel = plus.android.invoke(outputStream, 'getChannel')
        let position = 0
        let copied = plus.android.invoke(outputChannel, 'transferFrom', inputChannel, position, 1024 * 1024)
        while (copied > 0) {
          position += copied
          copied = plus.android.invoke(outputChannel, 'transferFrom', inputChannel, position, 1024 * 1024)
        }
      } catch (channelError) {
        let value = plus.android.invoke(inputStream, 'read')
        while (value !== -1) {
          plus.android.invoke(outputStream, 'write', value)
          value = plus.android.invoke(inputStream, 'read')
        }
      }
      plus.android.invoke(outputStream, 'flush')
      resolve(outFile.getAbsolutePath())
    } catch (error) {
      reject(new Error(error?.message || error?.toString?.() || '复制所选文件失败'))
    } finally {
      try { if (inputChannel) plus.android.invoke(inputChannel, 'close') } catch (error) {}
      try { if (outputChannel) plus.android.invoke(outputChannel, 'close') } catch (error) {}
      try { if (inputStream) plus.android.invoke(inputStream, 'close') } catch (error) {}
      try { if (outputStream) plus.android.invoke(outputStream, 'close') } catch (error) {}
    }
  })
}
async function resolveAndroidFileUri(uri) {
  const name = androidFileName(uri)
  const scheme = cleanFileText(uri?.getScheme?.()).toLowerCase()
  if (scheme === 'file') return { tempFiles: [{ path: uri.getPath(), name }] }
  const path = await copyAndroidUriToCache(uri, name)
  return { tempFiles: [{ path: `file://${path}`, name }] }
}
async function normalizeChosenUploadFile(res = {}) {
  const file = res.tempFiles?.[0] || (res.tempFilePaths?.[0] ? { path: res.tempFilePaths[0] } : null)
  if (!file) return null
  if (typeof file === 'string') return { path: file, name: file.split(/[\\/]/).pop() || '上传文件' }
  const path = uploadFilePath(file)
  if (isAndroidApp() && /^content:\/\//i.test(path)) {
    const Uri = plus.android.importClass('android.net.Uri')
    const resolved = await resolveAndroidFileUri(Uri.parse(path))
    return resolved.tempFiles?.[0] || null
  }
  return {
    path,
    tempFilePath: file.tempFilePath,
    name: file.name || file.fileName || path.split(/[\\/]/).pop() || '上传文件',
    type: file.type,
    file: file.file || file.rawFile || (typeof file.arrayBuffer === 'function' ? file : null)
  }
}
function chosenUploadRawFiles(res = {}) {
  const tempFiles = Array.isArray(res.tempFiles) ? res.tempFiles : []
  if (tempFiles.length) return tempFiles
  const tempFilePaths = Array.isArray(res.tempFilePaths) ? res.tempFilePaths : []
  return tempFilePaths.map((path) => ({ path }))
}
async function normalizeChosenUploadFiles(res = {}) {
  const rawFiles = chosenUploadRawFiles(res)
  const files = []
  for (const rawFile of rawFiles) {
    const file = await normalizeChosenUploadFile({ tempFiles: [rawFile] })
    if (file) files.push(file)
  }
  return files
}
async function chooseFile() {
  let loadingShown = false
  try {
    if (!validateCostSheetMoldBusinessType(uploadType.value)) return
    const res = await chooseFileCompat()
    uni.showLoading({ title: '正在处理文件...', mask: true })
    loadingShown = true
    const normalizedFiles = await normalizeChosenUploadFiles(res)
    const files = normalizedFiles.slice(0, uploadFileSelectCount(uploadType.value))
    if (!files.length || !files.every((file) => uploadFileSource(file))) {
      toast.error('未获取到可上传的文件，请重新选择')
      return
    }
    if (!files.every((file) => validateUploadFile(file, uploadType.value))) return
    if (loadingShown) {
      uni.hideLoading()
      loadingShown = false
    }
    await uploadFilesAsNewChats(files, inputText.value.trim())
  } catch (error) {
    if (loadingShown) {
      uni.hideLoading()
      loadingShown = false
    }
    const message = chooseFileErrorMessage(error)
    if (message) toast.error(message)
  } finally {
    if (loadingShown) uni.hideLoading()
  }
}
function goPage(url) {
  uni.navigateTo({ url })
}
function routeWithQuery(path, query = {}) {
  const queryText = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return queryText ? `${path}${path.includes('?') ? '&' : '?'}${queryText}` : path
}
function ganttPartName(item = {}) {
  const direct = firstText(
    item.item,
    item.item_name,
    item.part_no,
    item.partNo,
    item.part_code,
    item.partCode,
    item.part_name,
    item.partName,
    item.part,
    item.material
  )
  if (direct) return direct
  const operation = firstText(item.operation_id, item.operationId, item.operation_name, item.operationName, item.operation, item.label)
  return operation.match(/^([A-Za-z0-9]+(?:-[A-Za-z0-9()]+)+)/)?.[1] || ''
}
function ganttPartMatches(item = {}, part = '') {
  const target = String(part || '').trim()
  if (!target) return false
  const names = [ganttPartName(item), ...normalizeList(item.shared_parts || item.sharedParts)]
    .map((value) => String(value || '').trim())
    .filter(Boolean)
  return names.includes(target)
}
function normalizeGanttPart(value = '') {
  return String(value || '').trim().replace(/\s+/g, '').toUpperCase()
}
function uniqueGanttValues(values = []) {
  const result = []
  const keys = new Set()
  normalizeGanttSelections(values).forEach((value) => {
    const text = String(value || '').trim()
    const key = normalizeGanttPart(text)
    if (!key || keys.has(key)) return
    keys.add(key)
    result.push(text)
  })
  return result.sort((left, right) => left.localeCompare(right, 'zh-CN', { numeric: true }))
}
function ganttPartOptionMatches(candidate, part) {
  const normalizedCandidate = normalizeGanttPart(candidate)
  const normalizedPart = normalizeGanttPart(part)
  return normalizedCandidate === normalizedPart
    || normalizedCandidate.endsWith(`-${normalizedPart}`)
    || normalizedPart.endsWith(`-${normalizedCandidate}`)
    || normalizedCandidate.includes(normalizedPart)
    || normalizedPart.includes(normalizedCandidate)
}
function formatGanttSelectedPart(part = '') {
  const value = String(part || '').trim()
  if (!value || !ganttMold.value || normalizeGanttPart(value).includes(normalizeGanttPart(ganttMold.value))) return value
  return `${ganttMold.value}-${value.replace(/^-+/, '')}`
}
function parseGanttTime(value) {
  if (!value) return 0
  let timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp)) {
    timestamp = new Date(String(value).replace(/-/g, '/').replace('T', ' ')).getTime()
  }
  return Number.isFinite(timestamp) ? timestamp : 0
}
function ganttTimeValue(item = {}, type = 'start') {
  const value = type === 'end'
    ? firstText(item.occupied_enddate, item.occupiedEndDate, item.occupied_end, item.enddate, item.endDate, item.visible_enddate, item.visibleEnddate, item.visibleEndDate, item.end, item.end_time, item.endTime)
    : firstText(item.startdate, item.startDate, item.occupied_startdate, item.occupiedStartDate, item.occupied_start, item.visible_startdate, item.visibleStartdate, item.visibleStartDate, item.start, item.start_time, item.startTime)
  return parseGanttTime(value)
}
function ganttChartSourceRows() {
  const selected = ganttSelectedParts.value
  const timedRows = ganttBars.value.filter((item) => ganttTimeValue(item, 'start') > 0)
  const selectedRows = (selected.length
    ? ganttBars.value.filter((item) => selected.some((part) => ganttPartMatches(item, part)))
    : []).filter((item) => ganttTimeValue(item, 'start') > 0)
  return selectedRows.length ? selectedRows : (selected.length ? timedRows : [])
}
function selectDrawableGanttParts(preferredParts = []) {
  const barParts = uniqueGanttValues(ganttParts.value)
  if (!barParts.length) return []
  const requestedParts = uniqueGanttValues(preferredParts)
  if (!requestedParts.length) return barParts
  const matchedBarParts = barParts.filter((candidate) => requestedParts.some((part) => ganttPartOptionMatches(candidate, part)))
  const nextParts = matchedBarParts.length ? matchedBarParts : barParts
  const hasDrawableRows = ganttBars.value.some((item) => nextParts.some((part) => ganttPartMatches(item, part)) && ganttTimeValue(item, 'start') > 0)
  return hasDrawableRows ? nextParts : barParts
}
function ganttTimelineRange(rows = []) {
  const timedRows = normalizeList(rows).map((item) => {
    const start = ganttTimeValue(item, 'start')
    const parsedEnd = ganttTimeValue(item, 'end')
    return { start, end: parsedEnd > start ? parsedEnd : start + ganttDurationValue(item) * 3600000 }
  }).filter((item) => item.start > 0 && item.end > item.start)
  if (!timedRows.length) {
    const now = Date.now()
    return { min: now, max: now + 86400000 }
  }
  const first = Math.min(...timedRows.map((item) => item.start))
  const last = Math.max(...timedRows.map((item) => item.end))
  const padding = Math.max((last - first) * 0.05, 30 * 60000)
  return { min: first - padding, max: last + padding }
}
function formatGanttDate(timestamp) {
  const date = new Date(timestamp)
  return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`
}
function formatGanttTime(timestamp) {
  if (!timestamp) return '未排'
  const date = new Date(timestamp)
  return `${formatGanttDate(timestamp)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
function ganttBarColor(item = {}, outsourced = false) {
  const blocked = Boolean(item.resource_blocked || item.resourceBlocked || item.capacity_blocked || item.capacityBlocked)
  if (blocked || outsourced) return '#ff4d4f'
  const statusKey = String(firstText(item.status, item.status_label, item.statusLabel, item.business_status, item.businessStatus)).trim().toLowerCase()
  return GANTT_STATUS_COLOR_MAP[statusKey] || '#1677ff'
}
function floorGanttScaleTime(timestamp) {
  const date = new Date(timestamp)
  if (ganttScaleUnit.value === 'day' || ganttScaleUnit.value === 'week') {
    date.setHours(0, 0, 0, 0)
    if (ganttScaleUnit.value === 'week') {
      const day = date.getDay() || 7
      date.setDate(date.getDate() - day + 1)
    }
    return date.getTime()
  }
  const step = Math.max(1, Number(ganttScaleValue.value) || 1)
  date.setMinutes(0, 0, 0)
  date.setHours(Math.floor(date.getHours() / step) * step)
  return date.getTime()
}
function formatGanttScaleLabel(timestamp) {
  const date = new Date(timestamp)
  if (ganttScaleUnit.value === 'day' || ganttScaleUnit.value === 'week') return formatGanttDate(timestamp)
  return `${formatGanttDate(timestamp)} ${String(date.getHours()).padStart(2, '0')}:00`
}
function formatGanttDuration(hours) {
  if (!Number.isFinite(hours) || hours <= 0) return '-'
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} 分钟`
  return `${Number(hours.toFixed(2))} 小时`
}
function changeGanttScale(delta) {
  const limit = ganttScaleUnit.value === 'hour' ? 24 : (ganttScaleUnit.value === 'week' ? 12 : 14)
  ganttScaleValue.value = Math.max(1, Math.min(limit, ganttScaleValue.value + delta))
}
function setGanttScaleUnit(unit) {
  if (!['hour', 'day', 'week'].includes(unit)) return
  ganttScaleUnit.value = unit
  ganttScaleValue.value = 1
}
function showGanttRowInfo(row) {
  ganttActiveRow.value = row
  nextTick(() => ganttInfoDialog.value?.open())
}
function closeGanttRowInfo() {
  ganttInfoDialog.value?.close()
  ganttActiveRow.value = null
}
function ganttRowTooltip(row) {
  return [row.operation, `来源：${row.source}`, `机台：${row.resource || '-'}`, `开始：${row.startText}`, `结束：${row.endText}`, `工时：${row.duration}`, `状态：${row.status}`].join('\n')
}
function ganttDurationValue(item = {}) {
  const direct = Number(firstText(item.duration_hours, item.durationHour, item.duration_hour))
  if (Number.isFinite(direct) && direct > 0) return direct
  const start = ganttTimeValue(item, 'start')
  const end = ganttTimeValue(item, 'end')
  if (Number.isFinite(start) && Number.isFinite(end) && end > start) return (end - start) / 3600000
  const textNum = Number(String(firstText(item.duration_display, item.duration) || '').match(/\d+(?:\.\d+)?/)?.[0])
  return Number.isFinite(textNum) && textNum > 0 ? textNum : 1
}
function normalizeGanttBars(rows = []) {
  return normalizeList(rows).map((item) => {
    const partName = ganttPartName(item)
    const startdate = firstText(item.startdate, item.startDate, item.occupied_startdate, item.occupiedStartDate, item.occupied_start, item.visible_startdate, item.visibleStartdate, item.visibleStartDate, item.start, item.start_time, item.startTime)
    const enddate = firstText(item.enddate, item.endDate, item.visible_enddate, item.visibleEnddate, item.visibleEndDate, item.end, item.end_time, item.endTime)
    return {
      ...item,
      item: partName,
      label: firstText(item.label, item.operation_label, item.operation_name, item.name),
      operation_name: firstText(item.operation_name, item.operation, item.name, item.label),
      startdate,
      enddate,
      occupied_enddate: firstText(item.occupied_enddate, item.occupiedEndDate, item.occupied_end, enddate),
      duration_display: firstText(item.duration_display, item.duration, item.duration_hours, '-'),
      resource: firstText(item.resource, item.resource_id, item.machine, item.machine_id),
      status: firstText(item.status, item.business_status, item.mo_status),
      shared_parts: normalizeList(item.shared_parts || item.sharedParts),
      mold_code: firstText(item.mold_code, item.mold, ganttMold.value),
      project_code: firstText(item.project_code, item.project, ganttProject.value),
      reference: firstText(item.reference, item.mo_ref, item.order_ref, item.gongdan_id)
    }
  })
}
function resolveGanttPlanContext(context = {}) {
  const keyword = [context.keyword, context.mold, context.project, context.part].filter(Boolean).join(' ').toLowerCase()
  const matched = ganttPlanRows.value.find((row) => {
    const rowText = [row.project, row.mold, row.customer, row.name, row.title].filter(Boolean).join(' ').toLowerCase()
    return (context.mold && firstText(row.mold) === context.mold) || (keyword && rowText.includes(keyword))
  })
  return {
    project: firstText(context.project, matched?.project),
    mold: firstText(context.mold, matched?.mold),
    part: firstText(context.part)
  }
}
async function loadGanttPlan(context = {}) {
  ganttLoading.value = true
  try {
    const res = await ganttApi.plan()
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.msg || '加载甘特计划失败')
    ganttPlanRows.value = normalizeList(res.data?.plan_rows)
    const target = resolveGanttPlanContext(context)
    if (!target.mold && ganttPlanRows.value.length) {
      target.project = firstText(ganttPlanRows.value[0].project)
      target.mold = firstText(ganttPlanRows.value[0].mold)
    }
    ganttProject.value = target.project || ''
    ganttMold.value = target.mold || ''
    ganttPendingContext.value = { ...context, ...target }
    await loadGanttBars(normalizeGanttSelections(context.parts || context.selectedParts || target.part))
  } catch (error) {
    toast.error(error?.message || '加载甘特图失败')
  } finally {
    ganttLoading.value = false
  }
}
async function loadGanttBars(preferredParts = []) {
  ganttBarsLoading.value = true
  try {
    const pending = ganttPendingContext.value || {}
    const params = {
      project: ganttProject.value,
      mold: ganttMold.value,
      order: firstText(pending.order),
      orders: firstText(pending.orders),
      resource: firstText(pending.resource, pending.machine),
      resources: firstText(pending.resources)
    }
    let res = await ganttApi.bars(params)
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.msg || '加载甘特工序失败')
    let bars = normalizeGanttBars(res.data?.bars || res.data)
    if (!bars.length && (params.project || params.mold) && (params.order || params.orders || params.resource || params.resources)) {
      res = await ganttApi.bars({
        order: params.order,
        orders: params.orders,
        resource: params.resource,
        resources: params.resources
      })
      if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.msg || '加载甘特工序失败')
      bars = normalizeGanttBars(res.data?.bars || res.data)
    }
    if (!bars.length && (params.project || params.mold)) {
      res = await ganttApi.bars({})
      if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.msg || '加载甘特工序失败')
      bars = normalizeGanttBars(res.data?.bars || res.data)
    }
    ganttBars.value = bars
    const requestedParts = uniqueGanttValues([
      ...normalizeGanttSelections(preferredParts),
      ...normalizeGanttSelections(ganttPendingContext.value?.parts),
      firstText(ganttPendingContext.value?.part)
    ])
    const matchedParts = ganttPartOptions.value.filter((candidate) => requestedParts.some((part) => ganttPartOptionMatches(candidate, part)))
    ganttSelectedParts.value = selectDrawableGanttParts(requestedParts.length ? requestedParts : matchedParts)
    ganttPartDraftParts.value = [...ganttSelectedParts.value]
  } catch (error) {
    toast.error(error?.message || '加载甘特工序失败')
  } finally {
    ganttBarsLoading.value = false
  }
}
function closeGanttView() {
  ganttPartFilterOpen.value = false
  ganttPartPickerDialog.value?.close()
  ganttInfoDialog.value?.close()
  ganttActiveRow.value = null
  ganttDialog.value?.close()
}
async function reloadGanttView() {
  ganttActiveRow.value = null
  ganttPartFilterOpen.value = false
  await loadGanttPlan({
    ...ganttPendingContext.value,
    project: ganttProject.value,
    mold: ganttMold.value,
    parts: [...ganttSelectedParts.value],
    part: ''
  })
}
async function onGanttProjectChange(event) {
  const index = Number(event?.detail?.value || 0)
  ganttProject.value = ganttProjectPickerOptions.value[index] === '项目' ? '' : (ganttProjectPickerOptions.value[index] || '')
  ganttMold.value = ''
  ganttBars.value = []
  ganttSelectedParts.value = []
  ganttPartDraftParts.value = []
  ganttPartFilterOpen.value = false
  ganttPendingContext.value = { project: ganttProject.value }
  await loadGanttBars([])
}
async function onGanttMoldChange(event) {
  const index = Number(event?.detail?.value || 0)
  ganttMold.value = ganttMoldPickerOptions.value[index] === '模具' ? '' : (ganttMoldPickerOptions.value[index] || '')
  ganttSelectedParts.value = []
  ganttPartDraftParts.value = []
  ganttPartFilterOpen.value = false
  ganttPendingContext.value = { project: ganttProject.value, mold: ganttMold.value }
  await loadGanttBars([])
}
function toggleGanttPartFilter() {
  if (!ganttPartOptions.value.length) return
  ganttPartDraftParts.value = [...ganttSelectedParts.value]
  ganttPartFilterOpen.value = true
  ganttPartPickerDialog.value?.open()
}
function closeGanttPartPicker() {
  ganttPartFilterOpen.value = false
  ganttPartPickerDialog.value?.close()
}
function onGanttPartPickerChange(event) {
  ganttPartFilterOpen.value = Boolean(event?.show)
}
function isGanttDraftPartSelected(part) {
  return ganttPartDraftKeys.value.has(normalizeGanttPart(part))
}
function toggleGanttDraftPart(part) {
  const key = normalizeGanttPart(part)
  if (isGanttDraftPartSelected(part)) {
    ganttPartDraftParts.value = ganttPartDraftParts.value.filter((value) => normalizeGanttPart(value) !== key)
  } else {
    ganttPartDraftParts.value = [...ganttPartDraftParts.value, part]
  }
}
function clearGanttDraftParts() {
  ganttPartDraftParts.value = []
}
function applyGanttPartPicker() {
  ganttSelectedParts.value = [...ganttPartDraftParts.value]
  ganttPendingContext.value = {
    project: ganttProject.value,
    mold: ganttMold.value,
    parts: [...ganttSelectedParts.value]
  }
  closeGanttPartPicker()
}
function isGanttPartSelected(part) {
  return ganttSelectedPartKeys.value.has(normalizeGanttPart(part))
}
function toggleGanttPart(part) {
  if (isGanttPartSelected(part)) {
    ganttSelectedParts.value = ganttSelectedParts.value.filter((value) => normalizeGanttPart(value) !== normalizeGanttPart(part))
  } else {
    ganttSelectedParts.value = [...ganttSelectedParts.value, part]
  }
  ganttPendingContext.value = {
    project: ganttProject.value,
    mold: ganttMold.value,
    parts: [...ganttSelectedParts.value]
  }
}
function clearGanttParts() {
  ganttSelectedParts.value = []
  ganttPartDraftParts.value = []
  ganttPendingContext.value = { project: ganttProject.value, mold: ganttMold.value, parts: [] }
}
function latestGanttContext() {
  const context = {}
  const rows = [...messages.value].reverse()
  for (const message of rows) {
    const result = message.costSheetPreplanResult || {}
    const fileName = costSheetPreplanFileName(result)
    const summary = costSheetPreplanSummary(result)
    const approvalRows = costSheetApprovalRows(result)
    const firstRow = approvalRows[0] || normalizeList(result.generatedDetails || result.generated_details || result.retainedDetails || result.retained_details)[0] || {}
    const fileMold = fileName.match(/M\d{6,}-P\d+/i)?.[0] || ''
    const mold = firstText(result.moldNo, result.mold_no, result.mold, summary.moldNo, summary.mold_no, summary.mold, firstRow.moldNo, firstRow.mold_no, firstRow.mold, fileMold)
    const project = firstText(result.projectNo, result.project_no, result.project, summary.projectNo, summary.project_no, summary.project, firstRow.projectNo, firstRow.project_no, firstRow.project)
    if (mold || project) {
      context.mold = mold
      context.project = project
      break
    }
  }
  if (!context.mold && orderQuery.value) context.keyword = orderQuery.value
  return context
}
function openGanttView(context = {}) {
  const query = { ...latestGanttContext() }
  Object.entries(context).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query[key] = value
  })
  ganttPendingContext.value = query
  ganttActiveRow.value = null
  ganttDialog.value?.open()
  loadGanttPlan(query)
}
async function openWorkOrderPicker() {
  pickerSearch.value = orderQuery.value || ''
  selectedPickerItem.value = selectedPickerItem.value || null
  workOrderPickerPopup.value?.open?.()
  await loadPickerCandidates()
}
function closeWorkOrderPicker() {
  workOrderPickerPopup.value?.close?.()
}
function switchPickerMode(mode) {
  pickerMode.value = mode
  selectedPickerItem.value = null
  selectedPickerItems.value = []
}
async function searchPickerItems() {
  await loadPickerCandidates()
}
async function clearPickerSearch() {
  pickerSearch.value = ''
  await searchPickerItems()
}
function pickerSearchText(item = {}) {
  const values = [
    item.deviceName,
    item.workOrder,
    item.work_order,
    item.orderNo,
    item.order_no,
    item.order,
    item.moldNo,
    item.mold_no,
    item.mold,
    item.partName,
    item.part_name,
    item.item,
    item.operationName,
    item.operation_name,
    item.processName,
    item.process_name,
    item.machineName,
    item.machine_name,
    item.deviceName,
    item.device_name,
    item.resource
  ]
  normalizeList(item.rows).forEach((row) => {
    values.push(
      row.workOrder,
      row.work_order,
      row.orderNo,
      row.order_no,
      row.moldNo,
      row.mold_no,
      row.partName,
      row.part_name,
      row.machineName,
      row.machine_name,
      row.deviceName,
      row.device_name,
      row.resource
    )
  })
  return values.filter(Boolean).join(' ').toLowerCase()
}
function pickerItemKey(item = {}) {
  if (item.type === 'device') return `device:${item.deviceName}`
  return `workOrder:${orderRowKey(item)}`
}
function pickerItemTitle(item = {}) {
  if (item.type === 'device') return displayValue(item.deviceName, '未命名设备')
  return displayValue(firstText(item.workOrder, item.work_order, item.orderNo, item.order_no, item.order), '未命名工单')
}
function pickerItemSubtitle(item = {}) {
  if (item.type === 'device') return `${normalizeList(item.rows).length} 个关联工单`
  return [
    firstText(item.moldNo, item.mold_no, item.mold),
    firstText(item.partName, item.part_name, item.item),
    firstText(item.operationName, item.operation_name, item.processName, item.process_name, item.operation),
    firstText(item.machineName, item.machine_name, item.deviceName, item.device_name, item.resource)
  ].filter(Boolean).join(' / ') || '暂无明细'
}
function scheduleWorkOrderText(row = {}) {
  return displayValue(firstText(row.workOrder, row.work_order, row.orderNo, row.order_no, row.workOrderNo, row.work_order_no, row.order))
}
function scheduleMoldPartText(row = {}) {
  const mold = firstText(row.moldNo, row.mold_no, row.mold, row.moldCode, row.mold_code)
  const part = firstText(row.partName, row.part_name, row.partNo, row.part_no, row.item, row.itemName, row.item_name)
  return displayValue([mold, part].filter(Boolean).join(' / '))
}
function scheduleOperationText(row = {}) {
  return displayValue(firstText(row.operationName, row.operation_name, row.processName, row.process_name, row.operation, row.process))
}
function scheduleDeviceText(row = {}) {
  return displayValue(firstText(row.machineName, row.machine_name, row.deviceName, row.device_name, row.equipmentName, row.equipment_name, row.resource))
}

function normalizePickerOrderRow(row = {}) {
  const orderNo = firstText(row.workOrder, row.work_order, row.orderNo, row.order_no, row.order, row.name)
  return {
    ...row,
    workOrder: orderNo,
    orderNo,
    moldNo: firstText(row.moldNo, row.mold_no, row.mold, row.moldCode, row.mold_code, row.project_code),
    partName: firstText(row.partName, row.part_name, row.item, row.itemId, row.item_id, row.partNo, row.part_no, row.partCode, row.part_code),
    partNo: firstText(row.partNo, row.part_no, row.partCode, row.part_code, row.itemId, row.item_id),
    operationName: firstText(row.operationName, row.operation_name, row.processName, row.process_name),
    machineName: firstText(row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource),
    quantity: firstText(row.quantity, row.qty, row.count, row.planQty, row.plan_qty),
    statusLabel: firstText(row.statusName, row.status_name, row.statusLabel, row.status_label, row.status),
    orderType: firstText(row.orderType, row.order_type),
    scheduledCount: firstText(row.scheduledCount, row.scheduled_count),
    operationCount: firstText(row.operationCount, row.operation_count),
    latestReference: firstText(row.latestReference, row.latest_reference)
  }
}

function schedulePlanTimeText(row = {}) {
  const direct = firstText(row.planTime, row.plan_time, row.scheduleTime, row.schedule_time)
  if (direct) return displayValue(direct)
  const start = formatTime(firstText(row.plannedStartTime, row.planned_start_time, row.startTime, row.start_time))
  const end = formatTime(firstText(row.plannedEndTime, row.planned_end_time, row.endTime, row.end_time))
  return displayValue([start, end].filter((item) => item && item !== '-').join(' - '))
}
function scheduleStatusText(row = {}) {
  const status = firstText(row.statusLabel, row.status_label, row.status, row.schedulingStatus, row.scheduling_status, row.state)
  const map = {
    scheduled: '已排产',
    cancelled: '已撤销',
    pending: '待排产',
    processing: '排产中',
    completed: '已完成'
  }
  return displayValue(map[status] || status)
}
function isPickerItemSelected(item = {}) {
  const key = pickerItemKey(item)
  return pickerMode.value === 'workOrder' ? selectedPickerKeys.value.has(key) : selectedPickerKey.value === key
}
function clearPickerSelection() {
  selectedPickerItem.value = null
  selectedPickerItems.value = []
}
function selectPickerItem(item) {
  if (pickerMode.value !== 'workOrder') {
    selectedPickerItem.value = item
    return
  }
  const key = pickerItemKey(item)
  const selected = selectedPickerItems.value
  if (selected.some((entry) => pickerItemKey(entry) === key)) {
    selectedPickerItems.value = selected.filter((entry) => pickerItemKey(entry) !== key)
    selectedPickerItem.value = selectedPickerItems.value[0] || null
    return
  }
  selectedPickerItems.value = [...selected, item]
  selectedPickerItem.value = item
}
function pickerTargetText() {
  if (pickerMode.value === 'workOrder') {
    return selectedPickerItems.value.map(pickerItemTitle).filter(Boolean).join('、')
  }
  const item = selectedPickerItem.value
  return item?.type === 'device' ? item.deviceName : ''
}
function pickerGanttPartText(row = {}) {
  return firstText(
    row.partNo, row.part_no, row.partCode, row.part_code, row.materialCode, row.material_code,
    row.itemCode, row.item_code, row.partName, row.part_name, row.item
  )
}
function pickerGanttContextRows(project = '', mold = '') {
  const rows = selectedPickerRows.value.length ? selectedPickerRows.value : selectedPickerItems.value
  return rows.filter((row) => {
    const rowProject = firstText(row.projectNo, row.project_no, row.project)
    const rowMold = firstText(row.moldNo, row.mold_no, row.mold)
    return (!project || !rowProject || rowProject === project) && (!mold || !rowMold || rowMold === mold)
  })
}
function pickerGanttContext() {
  if (pickerMode.value !== 'workOrder') {
    return { keyword: pickerTargetText() }
  }
  const rows = selectedPickerRows.value.length ? selectedPickerRows.value : selectedPickerItems.value
  const primary = rows[0] || selectedPickerItems.value[0] || {}
  const project = firstText(primary.projectNo, primary.project_no, primary.project)
  const mold = firstText(primary.moldNo, primary.mold_no, primary.mold)
  const scopeRows = pickerGanttContextRows(project, mold)
  const parts = uniqueGanttValues(scopeRows.map(pickerGanttPartText))
  const orders = uniqueGanttValues(selectedPickerItems.value.map((item) => firstText(item.workOrder, item.work_order, item.orderNo, item.order_no, item.order)))
  return {
    keyword: selectedPickerItems.value.length === 1 ? pickerItemTitle(selectedPickerItems.value[0]) : '',
    project,
    mold,
    order: orders.length === 1 ? orders[0] : '',
    orders: orders.length > 1 ? orders.join(',') : '',
    parts,
    part: parts[0] || pickerGanttPartText(primary)
  }
}
function insertPickerPrompt() {
  const target = pickerTargetText()
  if (!target) return
  inputText.value = pickerMode.value === 'device' ? `查看 ${target} 的机台排程` : `查询 ${target} 的工序进度`
  closeWorkOrderPicker()
}
function openPickerGantt() {
  closeWorkOrderPicker()
  openGanttView(pickerGanttContext())
}
function openPickerMachine() {
  const target = pickerTargetText()
  closeWorkOrderPicker()
  openMachineSchedule({ keyword: target })
}

function todayDateText() {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function currentTimeText() {
  const date = new Date()
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${hour}:${minute}`
}

function togglePlannerTools() {
  if (plannerToolsOpen.value) {
    closePlannerTools()
    return
  }
  plannerToolsOpen.value = true
  plannerToolsDialog.value?.open?.()
}

function closePlannerTools() {
  plannerToolsOpen.value = false
  plannerToolsDialog.value?.close?.()
}

function createUrgentProcessRow(row = {}) {
  urgentRouteSeed += 1
  return {
    uid: row.uid || `urgent-route-${urgentRouteSeed}`,
    type: firstText(row.type, 'S').toUpperCase(),
    hours: numberValue(row.hours, 1),
    operation_name: firstText(row.operation_name, row.name),
    face_name: firstText(row.face_name)
  }
}

function buildUrgentRoute(partType = 'default') {
  const template = urgentProcessTemplateMap[partType] || urgentProcessTemplateMap.default
  return template.map(createUrgentProcessRow)
}

function createUrgentForm() {
  return {
    project_code: '',
    mold_code: '',
    item: '',
    quantity: 1,
    due: '',
    insertion_basis: 'due_date',
    model_priority: 'mold_priority',
    priority: 1,
    part_type: 'default',
    steel_material: '',
    classification: '',
    dimension_x: '',
    dimension_y: '',
    dimension_z: '',
    reason: '',
    process_route: buildUrgentRoute('default')
  }
}

function urgentOptionLabel(options, value) {
  return options.find((item) => String(item.value) === String(value))?.label || options[0]?.label || '-'
}

function urgentPickerValue(options, event) {
  const index = Number(event?.detail?.value || 0)
  return options[index]?.value
}

function onUrgentBasisChange(event) {
  urgentForm.value.insertion_basis = urgentPickerValue(urgentBasisOptions, event)
}

function onUrgentModelPriorityChange(event) {
  urgentForm.value.model_priority = urgentPickerValue(urgentModelPriorityOptions, event)
}

function onUrgentPriorityChange(event) {
  urgentForm.value.priority = urgentPickerValue(urgentPriorityOptions, event)
}

function changeUrgentDueDate(event) {
  urgentForm.value.due = datePickerValue(event)
}

function onUrgentPartTypeChange(event) {
  const value = urgentPickerValue(urgentPartTypeOptions, event) || 'default'
  urgentForm.value.part_type = value
  urgentForm.value.process_route = buildUrgentRoute(value)
}

function onUrgentProcessChange(index, event) {
  const row = urgentForm.value.process_route[index]
  if (row) row.type = urgentPickerValue(urgentProcessOptions, event) || 'S'
}

function resetUrgentRoute() {
  urgentForm.value.process_route = buildUrgentRoute(urgentForm.value.part_type)
}

function addUrgentRoute() {
  urgentForm.value.process_route.push(createUrgentProcessRow({ type: 'S', hours: 1 }))
}

function removeUrgentRoute(index) {
  if (urgentForm.value.process_route.length <= 1) {
    return uni.showToast({ title: '至少保留一道工序', icon: 'none' })
  }
  urgentForm.value.process_route.splice(index, 1)
}

function urgentContextValues() {
  const selected = selectedPickerItem.value || {}
  const detail = selectedPickerRows.value[0] || selected
  return {
    project_code: firstText(detail.projectNo, detail.project_no, detail.project, selected.projectNo, selected.project_no, selected.project),
    mold_code: firstText(detail.moldNo, detail.mold_no, detail.mold, selected.moldNo, selected.mold_no, selected.mold),
    item: firstText(
      detail.partName, detail.part_name, detail.item, detail.materialName, detail.material_name,
      detail.partNo, detail.part_no, detail.partCode, detail.part_code, detail.materialCode, detail.material_code,
      selected.partName, selected.part_name, selected.item, selected.partNo, selected.part_no
    ),
    quantity: Math.max(1, numberValue(firstText(detail.quantity, detail.qty, detail.count, detail.planQty, detail.plan_qty), 1))
  }
}

function openUrgentOrderDialog() {
  urgentForm.value = { ...createUrgentForm(), ...urgentContextValues() }
  urgentOrderDialog.value?.open?.()
}

function closeUrgentOrderDialog() {
  if (urgentSubmitting.value) return
  urgentOrderDialog.value?.close?.()
}

function urgentRoutePayload() {
  return urgentForm.value.process_route
    .filter((row) => firstText(row.type) && numberValue(row.hours) > 0)
    .map((row, index) => ({
      type: firstText(row.type).toUpperCase(),
      hours: numberValue(row.hours),
      operation_name: firstText(row.operation_name) || undefined,
      face_name: firstText(row.face_name) || undefined,
      sequence: (index + 1) * 10
    }))
}

async function submitUrgentOrder() {
  const form = urgentForm.value
  if (!firstText(form.item)) return uni.showToast({ title: '请填写零件或物料', icon: 'none' })
  if (numberValue(form.quantity) <= 0) return uni.showToast({ title: '数量必须大于 0', icon: 'none' })
  if (!firstText(form.due)) return uni.showToast({ title: '请选择交付日期', icon: 'none' })
  if (!firstText(form.reason)) return uni.showToast({ title: '请填写插单原因', icon: 'none' })
  const processRoute = urgentRoutePayload()
  if (!processRoute.length) return uni.showToast({ title: '请至少配置一道有效工序', icon: 'none' })

  urgentSubmitting.value = true
  try {
    const response = await urgentOrderApi.schedule({
      project_code: firstText(form.project_code),
      mold_code: firstText(form.mold_code, form.project_code),
      item: firstText(form.item),
      quantity: numberValue(form.quantity, 1),
      due: firstText(form.due),
      priority: numberValue(form.priority, 1),
      reason: firstText(form.reason),
      steel_material: firstText(form.steel_material),
      classification: firstText(form.classification),
      dimension_x: form.dimension_x === '' ? null : numberValue(form.dimension_x),
      dimension_y: form.dimension_y === '' ? null : numberValue(form.dimension_y),
      dimension_z: form.dimension_z === '' ? null : numberValue(form.dimension_z),
      part_type: firstText(form.part_type, 'default'),
      process_route: processRoute
    })
    if (response?.code !== undefined && response.code !== API_CODE_SUCCESS) {
      throw new Error(response.message || response.msg || '提交紧急插单失败')
    }
    if (response?.data?.success === false || response?.success === false) {
      throw new Error(response?.data?.message || response?.message || response?.msg || '提交紧急插单失败')
    }
    urgentOrderDialog.value?.close?.()
    uni.showToast({ title: '紧急插单已提交', icon: 'none' })
  } catch (error) {
    toast.error(error?.message || '提交紧急插单失败')
  } finally {
    urgentSubmitting.value = false
  }
}

async function runPlannerTool(tool = {}) {
  closePlannerTools()
  switch (tool.key) {
    case 'gantt':
      await openGanttView()
      return
    case 'machine':
      await openMachineSchedule()
      return
    case 'pending':
      preparePlannerToolPrompt('看看现在有哪些工单待排产')
      return
    case 'preplan':
      preparePlannerToolPrompt('对当前待排产工单做预排产')
      return
    case 'outsource':
      preparePlannerToolPrompt('查看刚才预排产方案里的委外建议')
      return
    case 'urgent':
      openUrgentOrderDialog()
      return
    case 'undo':
      openUndoScheduleDialog()
      return
    case 'batchOutsource':
      openOutsourceBatchDialog()
      return
    case 'route':
      openRouteAdjustDialog()
      return
    case 'capacity':
      openCapacityReserveDialog()
      return
    case 'exception':
      openExceptionReportDialog()
      return
    default:
      uni.showToast({ title: '该排产工具暂不可用', icon: 'none' })
  }
}

function preparePlannerToolPrompt(prompt) {
  if (!prompt || sending.value) return
  inputText.value = prompt
  nextTick(() => scrollToBottom())
}

async function openMachineSchedule(context = {}) {
  closePlannerTools()
  refreshMachineNowTime()
  const keyword = firstText(context.keyword, context.machine, context.resource)
  if (keyword) machineSearch.value = keyword
  machineFocusSnapshot.value = null
  machineFocusedContext.value = {}
  machinePage.value = 1
  machineLoadSummary.value = {}
  machineScheduleDialog.value?.open?.()
  await reloadMachineSchedule()
}

function refreshMachineNowTime() {
  machineNowTime.value = Date.now()
}

function resetMachineTimelineScroll() {
  machineTimelineScrollLeft.value = 0
}

function closeMachineSchedule() {
  machineScheduleDialog.value?.close?.()
}

async function openUndoScheduleDialog() {
  closePlannerTools()
  undoKeyword.value = orderQuery.value || ''
  undoReason.value = ''
  selectedUndoIds.value = []
  undoCollapsedNodeKeys.value = []
  undoNotice.value = ''
  undoError.value = ''
  undoScheduleDialog.value?.open?.()
  await reloadUndoScheduleRows()
}

function closeUndoScheduleDialog() {
  if (!undoSaving.value) undoScheduleDialog.value?.close?.()
}

async function reloadUndoScheduleRows() {
  undoLoading.value = true
  undoError.value = ''
  try {
    const response = await productionPlannerAiConversationApi.listProductionOrders({
      keyword: undoKeyword.value.trim() || null,
      pageSize: 300
    })
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) {
      throw new Error(response.message || '加载可撤销排程失败')
    }
    undoRows.value = normalizeList(response.data)
    const nextKeys = new Set(groupUndoScheduleRows(undoRows.value).map((group) => group.key))
    selectedUndoIds.value = selectedUndoIds.value.filter((key) => nextKeys.has(key))
    const treeKeys = new Set(flatUndoTreeNodeKeys(buildUndoScheduleTree(groupUndoScheduleRows(undoRows.value))))
    undoCollapsedNodeKeys.value = undoCollapsedNodeKeys.value.filter((key) => treeKeys.has(key))
  } catch (error) {
    undoRows.value = []
    undoError.value = error?.message || '加载可撤销排程失败'
  } finally {
    undoLoading.value = false
  }
}

function toggleUndoGroup(key) {
  if (!key || undoSaving.value) return
  selectedUndoIds.value = selectedUndoIds.value.includes(key)
    ? selectedUndoIds.value.filter((item) => item !== key)
    : [...selectedUndoIds.value, key]
}

function undoNodeOperationKeys(node = {}) {
  if (node.type === 'operation') {
    return node.group?.canUndo && node.group?.key ? [node.group.key] : []
  }
  return normalizeList(node.children).flatMap(undoNodeOperationKeys).filter(Boolean)
}

function isUndoNodeSelected(node = {}) {
  const keys = undoNodeOperationKeys(node)
  return keys.length > 0 && keys.every((key) => selectedUndoIds.value.includes(key))
}

function isUndoNodePartialSelected(node = {}) {
  const keys = undoNodeOperationKeys(node)
  if (!keys.length || isUndoNodeSelected(node)) return false
  return keys.some((key) => selectedUndoIds.value.includes(key))
}

function toggleUndoNodeSelection(node = {}) {
  if (undoSaving.value) return
  const keys = undoNodeOperationKeys(node)
  if (!keys.length) return
  const next = new Set(selectedUndoIds.value)
  const selected = keys.every((key) => next.has(key))
  keys.forEach((key) => {
    if (selected) next.delete(key)
    else next.add(key)
  })
  selectedUndoIds.value = Array.from(next)
}

function undoAssignmentId(row = {}) {
  return firstText(row.assignmentId, row.assignment_id, row.id, row.detailId, row.detail_id, row.scheduleDetailId, row.schedule_detail_id)
}

function undoRowKey(row = {}) {
  return firstText(undoAssignmentId(row), rowRowIdentity(row), JSON.stringify(row))
}

function undoFaceText(row = {}) {
  return [firstText(row.faceDetail, row.face_detail, row.faceName, row.face_name, row.faceCode, row.face_code, '面别'), firstText(row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource), firstText(row.statusLabel, row.status_label, row.status)].filter(Boolean).join(' / ')
}

function undoFaceName(row = {}) {
  return firstText(row.faceDetail, row.face_detail, row.faceName, row.face_name, row.faceCode, row.face_code, '面别')
}

function undoFaceDevice(row = {}) {
  return firstText(row.equipmentNo, row.equipment_no, row.equipmentId, row.equipment_id, row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource, '-')
}

function undoFaceStatus(row = {}) {
  return firstText(row.statusLabel, row.status_label, row.status, '已排')
}

function rowRowIdentity(row = {}) {
  return [
    firstText(row.workOrder, row.work_order, row.orderNo, row.order_no, row.order),
    firstText(row.partNo, row.part_no, row.partName, row.part_name, row.item),
    firstText(row.operationName, row.operation_name, row.processName, row.process_name, row.operation),
    firstText(row.startTime, row.start_time, row.plannedStartTime, row.planned_start_time)
  ].filter(Boolean).join('|')
}

function undoOperationIdentity(row = {}) {
  const rawOperationName = firstText(row.operationName, row.operation_name, row.processName, row.process_name, row.operation)
  const explicitPart = firstText(row.partNo, row.part_no, row.partName, row.part_name, row.item)
  const operationTokens = rawOperationName.split(/\s+/).filter(Boolean)
  const partName = explicitPart || (operationTokens.length > 1 ? operationTokens[0] : '')
  let operationName = rawOperationName
  if (partName && operationName.startsWith(`${partName} `)) {
    operationName = operationName.slice(partName.length).trim()
  }
  const faceDetail = firstText(row.faceDetail, row.face_detail, row.faceName, row.face_name)
  if (faceDetail && operationName.endsWith(faceDetail)) {
    operationName = operationName.slice(0, -faceDetail.length).trim()
  }
  return {
    partName,
    operationName: operationName || rawOperationName || '-'
  }
}

function compareUndoText(left = '', right = '') {
  return String(left || '').localeCompare(String(right || ''), 'zh-Hans-CN', { numeric: true, sensitivity: 'base' })
}

function isUndoRowAllowed(row = {}) {
  const value = row.canUndo ?? row.can_undo
  return value !== false && value !== 0 && value !== '0' && String(value).toLowerCase() !== 'false'
}

function isUndoNodeCollapsed(key) {
  return undoCollapsedNodeKeys.value.includes(key)
}

function toggleUndoNode(key) {
  if (!key) return
  undoCollapsedNodeKeys.value = isUndoNodeCollapsed(key)
    ? undoCollapsedNodeKeys.value.filter((item) => item !== key)
    : [...undoCollapsedNodeKeys.value, key]
}

function undoProjectName(group = {}) {
  const explicit = firstText(group.projectNo, group.project_no, group.project)
  if (explicit) return explicit
  const mold = firstText(group.moldNo, group.mold_no, group.mold)
  const match = mold.match(/^(.*?)-P\d+$/i)
  return firstText(match?.[1], mold, '未归属项目')
}

function createUndoTreeNode(key, name, type) {
  return {
    key,
    name: displayValue(name, '-'),
    type,
    children: [],
    childMap: new Map(),
    operationCount: 0,
    faceCount: 0
  }
}

function undoChildNode(parent, type, name) {
  const safeName = displayValue(name, '-')
  const key = `${parent.key}/${type}:${safeName}`
  if (!parent.childMap.has(key)) {
    const node = createUndoTreeNode(key, safeName, type)
    parent.childMap.set(key, node)
    parent.children.push(node)
  }
  return parent.childMap.get(key)
}

function finalizeUndoTreeNode(node) {
  node.children.forEach(finalizeUndoTreeNode)
  node.operationCount = node.type === 'operation'
    ? 1
    : node.children.reduce((sum, child) => sum + child.operationCount, 0)
  node.faceCount = node.type === 'operation'
    ? Number(node.group?.faceCount || 0)
    : node.children.reduce((sum, child) => sum + child.faceCount, 0)
  node.moldCount = node.type === 'project' ? node.children.length : 0
  node.orderCount = node.type === 'mold' ? node.children.length : 0
  node.partCount = node.type === 'order' ? node.children.length : 0
  delete node.childMap
  return node
}

function buildUndoScheduleTree(groups = []) {
  const root = new Map()
  normalizeList(groups).forEach((group) => {
    const projectName = undoProjectName(group)
    const projectKey = `project:${projectName}`
    if (!root.has(projectKey)) root.set(projectKey, createUndoTreeNode(projectKey, projectName, 'project'))
    const project = root.get(projectKey)
    const mold = undoChildNode(project, 'mold', firstText(group.moldNo, '未归属模具'))
    const order = undoChildNode(mold, 'order', firstText(group.orderNo, '未归属工单'))
    const part = undoChildNode(order, 'part', firstText(group.partName, '未归属零件'))
    const operation = createUndoTreeNode(`${part.key}/operation:${group.key}`, group.operationName, 'operation')
    operation.group = group
    part.children.push(operation)
  })
  return Array.from(root.values()).map(finalizeUndoTreeNode)
}

function flatUndoTreeNodeKeys(nodes = []) {
  return normalizeList(nodes).flatMap((node) => [
    node.key,
    ...flatUndoTreeNodeKeys(node.children)
  ]).filter(Boolean)
}

function groupUndoScheduleRows(rows = []) {
  const grouped = new Map()
  normalizeList(rows).forEach((row) => {
    const identity = undoOperationIdentity(row)
    const assignmentType = firstText(row.assignmentType, row.assignment_type)
    const aggregateByProcess = !['external_order', 'external_part', 'work_order'].includes(assignmentType)
    const orderNo = firstText(row.workOrder, row.work_order, row.orderNo, row.order_no, row.order)
    const key = aggregateByProcess
      ? JSON.stringify([orderNo, identity.partName, identity.operationName])
      : `assignment:${undoAssignmentId(row)}`
    grouped.set(key, [...(grouped.get(key) || []), row])
  })
  return Array.from(grouped.entries()).map(([key, rows]) => {
    const first = rows[0] || {}
    const identity = undoOperationIdentity(first)
    const equipmentNos = Array.from(new Set(rows.map((row) => firstText(row.equipmentNo, row.equipment_no, row.equipmentId, row.equipment_id, row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource)).filter(Boolean))).join(' / ')
    return {
      key,
      orderNo: firstText(first.workOrder, first.work_order, first.orderNo, first.order_no, first.order),
      projectNo: firstText(first.projectNo, first.project_no, first.project),
      moldNo: firstText(first.moldNo, first.mold_no, first.mold),
      partName: identity.partName,
      operationName: identity.operationName,
      equipmentNos,
      status: firstText(first.statusLabel, first.status_label, first.status, '已排未开工'),
      canUndo: rows.every(isUndoRowAllowed),
      faceCount: rows.length,
      rows: [...rows].sort((left, right) => String(firstText(left.startTime, left.start_time, left.plannedStartTime, left.planned_start_time)).localeCompare(String(firstText(right.startTime, right.start_time, right.plannedStartTime, right.planned_start_time))) || compareUndoText(undoFaceText(left), undoFaceText(right)))
    }
  }).sort((left, right) => compareUndoText(left.orderNo, right.orderNo) || compareUndoText(left.partName, right.partName) || compareUndoText(left.operationName, right.operationName))
}

async function submitUndoSchedule() {
  const groups = selectedUndoGroups.value
  if (!groups.length || undoSaving.value) return
  const selectedRows = groups.flatMap((group) => group.rows)
  const machineAssignmentRows = selectedRows.filter((row) => firstText(row.assignmentType, row.assignment_type) === 'operationplanresource')
  const assignmentIds = selectedRows
    .filter((row) => firstText(row.assignmentType, row.assignment_type) !== 'operationplanresource')
    .map(undoAssignmentId)
    .filter(Boolean)
  if (!assignmentIds.length && !machineAssignmentRows.length) {
    undoError.value = '缺少排产明细编号，无法撤销'
    return
  }
  undoSaving.value = true
  undoError.value = ''
  undoNotice.value = ''
  try {
    const reason = undoReason.value.trim() || '排产工具撤销排产'
    const response = assignmentIds.length
      ? await productionPlannerAiConversationApi.undoSchedulingAssignments({
        assignmentIds,
        reason
      })
      : { code: API_CODE_SUCCESS, data: { undoCount: 0 } }
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) {
      throw new Error(response.message || '撤销排产失败')
    }
    const result = response.data || response.raw?.data || response.raw || {}
    let undoCount = Number(result.undoCount ?? result.undo_count ?? assignmentIds.length) || assignmentIds.length
    for (const row of machineAssignmentRows) {
      const reference = undoAssignmentId(row)
      if (!reference) continue
      const machineResponse = await machineScheduleApi.removeTask({
        reference,
        resource_id: firstText(row.equipmentId, row.equipment_id, row.equipmentNo, row.equipment_no, row.machineName, row.machine_name, row.deviceName, row.device_name),
        reason
      })
      if (machineResponse.code !== API_CODE_SUCCESS && machineResponse.code !== 200) {
        throw new Error(machineResponse.msg || machineResponse.message || '撤销排产失败')
      }
      undoCount += 1
    }
    undoNotice.value = `已撤销 ${groups.length} 个工序，共影响 ${undoCount} 条排产记录。`
    selectedUndoIds.value = []
    await reloadUndoScheduleRows()
    if (currentMode.value === 'orderCenter') await loadProductionOrders()
  } catch (error) {
    undoError.value = error?.message || '撤销排产失败'
  } finally {
    undoSaving.value = false
  }
}

function normalizeOutsourceBatchProcessOptions(options = []) {
  const seen = new Set()
  return normalizeList(options).map((option) => {
    const value = firstText(option.value, option.process_type, option.processType, option)
    if (!value || seen.has(value)) return null
    seen.add(value)
    return { value, label: firstText(option.label, option.process_label, option.processLabel, value) }
  }).filter(Boolean)
}

function normalizeOutsourceBatchRow(row = {}, index = 0) {
  const raw = row.raw && typeof row.raw === 'object' ? row.raw : row
  const orderNo = firstText(row.orderNo, row.order_no, row.workOrderNo, row.work_order_no, row.demand_id, raw.orderNo, raw.order_no, raw.work_order_no, raw.demand_id)
  const partNo = firstText(row.partNo, row.part_no, row.partCode, row.part_code, row.item_id, row.product_id, raw.partNo, raw.part_no, raw.item_id, raw.product_id)
  const partName = firstText(row.partName, row.part_name, row.part, row.description, raw.partName, raw.part_name, raw.description, partNo)
  const operationName = firstText(row.operationName, row.operation_name, row.processName, row.process_name, raw.operationName, raw.operation_name, raw.processName, raw.process_name)
  const operationType = firstText(row.operationType, row.operation_type, row.processType, row.process_type, row.processCategory, row.process_category, operationName)
  const faceDetail = firstText(row.faceDetail, row.face_detail, row.faceName, row.face_name, raw.faceDetail, raw.face_detail, raw.face_name)
  const reference = firstText(row.reference, row.id, row.assignmentId, row.assignment_id, row.operationId, row.operation_id, raw.reference, raw.id, raw.operation_id, index)
  return {
    ...row,
    reference,
    orderNo,
    projectNo: firstText(row.projectNo, row.project_no, row.project, row.projectCode, row.project_code, raw.projectNo, raw.project_no, raw.projectCode, raw.project_code),
    moldNo: firstText(row.moldNo, row.mold_no, row.mold, row.moldCode, row.mold_code, raw.moldNo, raw.mold_no, raw.moldCode, raw.mold_code),
    partNo,
    partName,
    operationName,
    operationType,
    faceDetail,
    equipmentNo: firstText(row.equipmentNo, row.equipment_no, row.machineNo, row.machine_no, raw.equipmentNo, raw.equipment_no),
    equipmentName: firstText(row.equipmentName, row.equipment_name, row.machineName, row.machine_name, raw.equipmentName, raw.equipment_name),
    status: firstText(row.status, row.state, raw.status, raw.state, '已排未开工'),
  }
}

function outsourceBatchHierarchyLabel(value, fallback) {
  const text = firstText(value)
  return text && text !== '-' ? text : fallback
}

function groupBatchOutsourceOperations(rows = []) {
  return normalizeList(rows).map((row, index) => {
    const first = row || {}
    const key = first.key || first.reference || ['operation', first.orderNo || '', first.partNo || first.partName || '', first.operationType || first.operationName || '', first.faceDetail || '', index].join(':')
    const equipmentNos = first.equipmentNo || first.equipmentName || ''
    const operationTitle = outsourceBatchOperationTitle(first)
    return {
      key,
      orderNo: first.orderNo || '',
      projectNo: first.projectNo || '',
      moldNo: first.moldNo || '',
      partName: first.partNo || first.partName || '',
      operationName: operationTitle || first.operationName || '',
      operationType: first.operationType || '',
      equipmentNos,
      faceCount: 1,
      status: first.status || '',
      row: first,
      rows: [first],
    }
  }).sort((left, right) => {
    const orderComparison = compareUndoText(left.orderNo, right.orderNo)
    if (orderComparison) return orderComparison
    const partComparison = compareUndoText(left.partName, right.partName)
    if (partComparison) return partComparison
    return compareUndoText(left.operationName, right.operationName)
  })
}

function outsourceBatchOperationTitle(row = {}) {
  const face = firstText(row.faceDetail, row.face_detail, row.faceName, row.face_name, row.faceCode, row.face_code)
  const operation = firstText(row.operationName, row.operation_name, row.processName, row.process_name, row.operation, row.process)
  return outsourceBatchOperationDisplayTitle(face, operation)
}

function outsourceBatchOperationDisplayTitle(operationType = '', operationName = '') {
  const type = firstText(operationType)
  const name = firstText(operationName)
  if (!type) return name || '-'
  if (!name || type.toUpperCase() === name.toUpperCase()) return type
  return [type, name].join(' / ')
}

function buildBatchOutsourceTree(groups = []) {
  const projects = new Map()
  normalizeList(groups).forEach((group) => {
    const project = outsourceBatchHierarchyLabel(group.projectNo, '未关联项目')
    const mold = outsourceBatchHierarchyLabel(group.moldNo, '未关联模具')
    const order = outsourceBatchHierarchyLabel(group.orderNo, '未关联工单')
    const part = outsourceBatchHierarchyLabel(group.partName, '未关联零件')
    const molds = projects.get(project) || new Map()
    const orders = molds.get(mold) || new Map()
    const parts = orders.get(order) || new Map()
    parts.set(part, [...(parts.get(part) || []), group])
    orders.set(order, parts)
    molds.set(mold, orders)
    projects.set(project, molds)
  })
  return Array.from(projects.entries()).sort(([left], [right]) => compareUndoText(left, right)).map(([project, molds]) => {
    const projectGroups = Array.from(molds.values()).flatMap((orders) => Array.from(orders.values()).flatMap((parts) => Array.from(parts.values()).flat()))
    return {
      key: 'project:' + project,
      type: 'project',
      title: project,
      meta: new Set(projectGroups.map((group) => group.moldNo).filter(Boolean)).size + ' 个模具 · ' + projectGroups.length + ' 个工序',
      selectable: false,
      children: Array.from(molds.entries()).sort(([left], [right]) => compareUndoText(left, right)).map(([mold, orders]) => {
        const moldGroups = Array.from(orders.values()).flatMap((parts) => Array.from(parts.values()).flat())
        return {
          key: 'mold:' + project + ':' + mold,
          type: 'mold',
          title: mold,
          meta: new Set(moldGroups.map((group) => group.orderNo).filter(Boolean)).size + ' 个工单 · ' + moldGroups.length + ' 个工序',
          selectable: false,
          children: Array.from(orders.entries()).sort(([left], [right]) => compareUndoText(left, right)).map(([order, parts]) => {
            const orderGroups = Array.from(parts.values()).flat()
            return {
              key: 'order:' + project + ':' + mold + ':' + order,
              type: 'order',
              title: order,
              meta: new Set(orderGroups.map((group) => group.partName).filter(Boolean)).size + ' 个零件 · ' + orderGroups.length + ' 个工序',
              selectable: false,
              children: Array.from(parts.entries()).sort(([left], [right]) => compareUndoText(left, right)).map(([part, partGroups]) => ({
                key: 'part:' + order + ':' + part,
                type: 'part',
                title: part,
                meta: partGroups.length + ' 个工序',
                selectable: true,
                groups: partGroups,
                children: partGroups.map((group) => ({
                  key: group.key,
                  type: 'operation',
                  title: group.operationName || '-',
                  meta: [group.equipmentNos, group.status || '已排未开工'].filter(Boolean).join(' · '),
                  selectable: true,
                  group,
                  row: group.row || normalizeList(group.rows)[0] || null,
                  children: [],
                })),
              })),
            }
          }),
        }
      }),
    }
  })
}

function visitOutsourceBatchNodes(nodes = [], visitor) {
  normalizeList(nodes).forEach((node) => {
    visitor(node)
    if (normalizeList(node.children).length) visitOutsourceBatchNodes(node.children, visitor)
  })
}

function normalizeOutsourceBatchTreeNodes(nodes = []) {
  return normalizeList(nodes).map((node) => {
    const children = normalizeOutsourceBatchTreeNodes(node.children || [])
    const key = firstText(node.key, node.id, node.value)
    const type = firstText(node.type, node.node_type, node.nodeType)
    const rawTitle = firstText(node.title, node.label, node.name)
    const processType = firstText(node.processType, node.process_type, node.operationType, node.operation_type)
    const processName = firstText(node.processName, node.process_name, node.operationName, node.operation_name, rawTitle)
    const faceSuffix = type === 'operation' ? firstText(rawTitle.match(/（[^）]*面[^）]*）$/)?.[0], rawTitle.match(/\([^)]*面[^)]*\)$/)?.[0]) : ''
    const title = type === 'operation'
      ? outsourceBatchOperationDisplayTitle(processType, processName).replace(faceSuffix, '') + faceSuffix
      : rawTitle
    const disabledReason = firstText(node.disabledReason, node.disabled_reason)
    const alreadyBatched = Boolean(node.alreadyBatched || node.already_batched)
    const projectNo = firstText(node.projectNo, node.project_no, node.project, node.projectCode, node.project_code)
    const moldNo = firstText(node.moldNo, node.mold_no, node.mold, node.moldCode, node.mold_code)
    const orderNo = firstText(node.orderNo, node.order_no, node.workOrderNo, node.work_order_no)
    const selectable = Boolean(node.selectable) && isOutsourceBatchNodeTypeSelectable(type)
    return {
      ...node,
      key,
      type,
      title,
      meta: firstText(node.meta, node.description, node.status_label, node.statusLabel),
      selectable,
      completed: Boolean(node.completed),
      alreadyBatched,
      already_batched: alreadyBatched,
      disabledReason,
      disabled_reason: disabledReason,
      statusLabel: firstText(node.statusLabel, node.status_label),
      status_label: firstText(node.statusLabel, node.status_label),
      processType,
      process_type: processType,
      processName,
      process_name: processName,
      projectNo,
      project_no: projectNo,
      moldNo,
      mold_no: moldNo,
      orderNo,
      order_no: orderNo,
      faceCount: numberValue(node.faceCount, node.face_count || 1),
      children,
    }
  }).filter((node) => node.key || node.title || normalizeList(node.children).length)
}

function isOutsourceBatchNodeTypeSelectable(type = '') {
  if (outsourceBatchScope.value === 'operation') return ['part', 'operation'].includes(type)
  if (outsourceBatchScope.value === 'part') return type === 'part'
  return false
}

function normalizeOutsourceBatchDisplayTree(nodes = []) {
  function visit(node = {}, context = {}) {
    const nodeType = firstText(node.type)
    const nodeTitle = firstText(node.title)
    if (outsourceBatchScope.value === 'operation' && nodeType === 'face') return []
    const nextContext = {
      projectNo: firstText(node.projectNo, node.project_no, context.projectNo, nodeType === 'project' ? nodeTitle : ''),
      moldNo: firstText(node.moldNo, node.mold_no, context.moldNo, nodeType === 'mold' ? nodeTitle : ''),
      orderNo: firstText(node.orderNo, node.order_no, node.workOrderNo, node.work_order_no, context.orderNo, nodeType === 'order' ? nodeTitle : ''),
      partNo: firstText(node.partNo, node.part_no, context.partNo, nodeType === 'part' ? nodeTitle : ''),
      partName: firstText(node.partName, node.part_name, context.partName, nodeType === 'part' ? nodeTitle : ''),
    }
    const children = normalizeList(node.children).flatMap((child) => visit(child, nextContext))
    const visibleChildren = outsourceBatchScope.value === 'operation' && nodeType === 'operation' ? [] : children
    const bulkSelectablePart = outsourceBatchScope.value === 'operation' && nodeType === 'part' && hasOutsourceBatchOperationDescendant({ children })

    return [{
      ...node,
      projectNo: firstText(node.projectNo, node.project_no, nextContext.projectNo),
      project_no: firstText(node.projectNo, node.project_no, nextContext.projectNo),
      moldNo: firstText(node.moldNo, node.mold_no, nextContext.moldNo),
      mold_no: firstText(node.moldNo, node.mold_no, nextContext.moldNo),
      orderNo: firstText(node.orderNo, node.order_no, node.workOrderNo, node.work_order_no, nextContext.orderNo),
      order_no: firstText(node.orderNo, node.order_no, node.workOrderNo, node.work_order_no, nextContext.orderNo),
      partNo: firstText(node.partNo, node.part_no, nextContext.partNo),
      part_no: firstText(node.partNo, node.part_no, nextContext.partNo),
      partName: firstText(node.partName, node.part_name, nextContext.partName),
      part_name: firstText(node.partName, node.part_name, nextContext.partName),
      selectable: (Boolean(node.selectable) || bulkSelectablePart) && isOutsourceBatchNodeTypeSelectable(nodeType),
      children: visibleChildren,
    }]
  }

  return normalizeList(nodes).flatMap((node) => visit(node))
}

function hasOutsourceBatchOperationDescendant(node = {}) {
  if (node.type === 'operation') return true
  return normalizeList(node.children).some(hasOutsourceBatchOperationDescendant)
}

function buildOutsourceBatchHierarchyTree(nodes = []) {
  const sourceNodes = normalizeList(nodes)
  if (sourceNodes.length && sourceNodes.every((node) => node.type === 'project')) return sourceNodes
  const projects = new Map()

  function ensureProject(projectNo) {
    const key = projectNo || '未关联项目'
    if (!projects.has(key)) {
      projects.set(key, {
        key: 'project:' + key,
        type: 'project',
        title: key,
        projectNo: key,
        project_no: key,
        selectable: false,
        children: [],
      })
    }
    return projects.get(key)
  }

  function ensureMold(project, moldNo) {
    const key = moldNo || '未关联模具'
    let mold = project.children.find((item) => item.type === 'mold' && item.title === key)
    if (!mold) {
      mold = {
        key: project.key + ':mold:' + key,
        type: 'mold',
        title: key,
        projectNo: project.projectNo,
        project_no: project.projectNo,
        moldNo: key,
        mold_no: key,
        selectable: false,
        children: [],
      }
      project.children.push(mold)
    }
    return mold
  }

  function addOrder(orderNode, context = {}) {
    const orderNo = firstText(orderNode.orderNo, orderNode.order_no, orderNode.workOrderNo, orderNode.work_order_no, orderNode.title, context.orderNo)
    const projectNo = firstText(orderNode.projectNo, orderNode.project_no, context.projectNo, findOutsourceBatchDescendantValue(orderNode, ['projectNo', 'project_no', 'project']))
    const moldNo = firstText(orderNode.moldNo, orderNode.mold_no, context.moldNo, findOutsourceBatchDescendantValue(orderNode, ['moldNo', 'mold_no', 'mold']))
    const project = ensureProject(projectNo)
    const mold = ensureMold(project, moldNo)
    const order = {
      ...orderNode,
      key: orderNode.key || mold.key + ':order:' + orderNo,
      type: 'order',
      title: orderNo,
      orderNo,
      order_no: orderNo,
      projectNo: project.title,
      project_no: project.title,
      moldNo: mold.title,
      mold_no: mold.title,
      selectable: false,
      children: normalizeList(orderNode.children),
    }
    if (!mold.children.some((item) => item.key === order.key)) mold.children.push(order)
  }

  function visit(node = {}, context = {}) {
    const next = {
      projectNo: firstText(node.projectNo, node.project_no, context.projectNo, node.type === 'project' ? node.title : ''),
      moldNo: firstText(node.moldNo, node.mold_no, context.moldNo, node.type === 'mold' ? node.title : ''),
      orderNo: firstText(node.orderNo, node.order_no, context.orderNo, node.type === 'order' ? node.title : ''),
    }
    if (node.type === 'order') {
      addOrder(node, next)
      return
    }
    normalizeList(node.children).forEach((child) => visit(child, next))
  }

  sourceNodes.forEach((node) => visit(node))
  return Array.from(projects.values()).map((project) => {
    project.children.sort((left, right) => compareUndoText(left.title, right.title))
    project.children.forEach((mold) => mold.children.sort((left, right) => compareUndoText(left.title, right.title)))
    project.meta = project.children.length + ' 个模具 · ' + project.children.reduce((total, mold) => total + normalizeList(mold.children).length, 0) + ' 个工单'
    project.children.forEach((mold) => { mold.meta = mold.children.length + ' 个工单' })
    return project
  }).sort((left, right) => compareUndoText(left.title, right.title))
}

function findOutsourceBatchDescendantValue(node = {}, keys = []) {
  const stack = [...normalizeList(node.children)]
  while (stack.length) {
    const current = stack.shift()
    const value = firstText(...keys.map((key) => current?.[key]))
    if (value) return value
    stack.push(...normalizeList(current?.children))
  }
  return ''
}

function filterOutsourceBatchTree(nodes = []) {
  const projectNo = outsourceBatchProjectNo.value
  const moldNo = outsourceBatchMoldNo.value
  const orderNo = outsourceBatchOrderNo.value
  const visit = (node) => {
    const nodeProject = firstText(node.projectNo, node.project_no, node.title)
    if (projectNo && node.type === 'project' && nodeProject !== projectNo) return null
    const nodeMold = firstText(node.moldNo, node.mold_no, node.title)
    if (moldNo && node.type === 'mold' && nodeMold !== moldNo) return null
    const nodeOrder = firstText(node.orderNo, node.order_no, node.workOrderNo, node.work_order_no, node.title)
    if (orderNo && node.type === 'order' && nodeOrder !== orderNo) return null
    const children = normalizeList(node.children).map(visit).filter(Boolean)
    const hasFilter = Boolean(projectNo || moldNo || orderNo)
    const isFilterLevel = ['project', 'mold', 'order'].includes(node.type)
    if (children.length || !hasFilter || !isFilterLevel) return { ...node, children }
    return null
  }
  return normalizeList(nodes).map(visit).filter(Boolean)
}

function collectOutsourceBatchProcessOptionsFromTree(nodes = []) {
  const values = []
  visitOutsourceBatchNodes(nodes, (node) => {
    if (node.type !== 'operation' || !hasOutsourceBatchSelectableDescendant(node)) return
    values.push(firstText(node.processType, node.process_type, node.operationType, node.operation_type, node.title))
  })
  return normalizeOutsourceBatchProcessOptions(Array.from(new Set(values.filter(Boolean))).sort(compareUndoText))
}

function collectOutsourceBatchProjectOptionsFromTree(nodes = []) {
  const values = []
  visitOutsourceBatchNodes(nodes, (node) => {
    if (node.type !== 'project' || !hasOutsourceBatchSelectableDescendant(node)) return
    values.push(firstText(node.projectNo, node.project_no, node.title))
  })
  return Array.from(new Set(values.filter(Boolean))).sort(compareUndoText)
}

function collectOutsourceBatchMoldOptionsFromTree(nodes = [], projectNo = '') {
  const values = []
  let currentProject = ''
  function visit(nodes = []) {
    normalizeList(nodes).forEach((node) => {
      const previousProject = currentProject
      if (node.type === 'project') currentProject = firstText(node.projectNo, node.project_no, node.title)
      if (node.type === 'mold' && (!projectNo || currentProject === projectNo) && hasOutsourceBatchSelectableDescendant(node)) {
        values.push(firstText(node.moldNo, node.mold_no, node.title))
      }
      if (normalizeList(node.children).length) visit(node.children)
      currentProject = previousProject
    })
  }
  visit(nodes)
  return Array.from(new Set(values.filter(Boolean))).sort(compareUndoText)
}

function collectOutsourceBatchOrderOptionsFromTree(nodes = [], projectNo = '', moldNo = '') {
  const values = []
  let currentProject = ''
  let currentMold = ''
  function visit(nodes = []) {
    normalizeList(nodes).forEach((node) => {
      const previousProject = currentProject
      const previousMold = currentMold
      if (node.type === 'project') currentProject = firstText(node.projectNo, node.project_no, node.title)
      if (node.type === 'mold') currentMold = firstText(node.moldNo, node.mold_no, node.title)
      if (node.type === 'order'
        && (!projectNo || currentProject === projectNo)
        && (!moldNo || currentMold === moldNo)
        && hasOutsourceBatchSelectableDescendant(node)) {
        values.push(firstText(node.orderNo, node.order_no, node.workOrderNo, node.work_order_no, node.title))
      }
      if (normalizeList(node.children).length) visit(node.children)
      currentProject = previousProject
      currentMold = previousMold
    })
  }
  visit(nodes)
  return Array.from(new Set(values.filter(Boolean))).sort(compareUndoText)
}

function hasOutsourceBatchSelectableDescendant(node = {}) {
  if (isOutsourceBatchSelectableTarget(node)) return true
  return normalizeList(node.children).some(hasOutsourceBatchSelectableDescendant)
}

function isOutsourceBatchSelectableTarget(node = {}) {
  if (!node.selectable || !node.key) return false
  return isOutsourceBatchNodeTypeSelectable(node.type)
}

function collectOutsourceBatchTargetKeys(nodes = []) {
  const keys = []
  visitOutsourceBatchNodes(nodes, (node) => {
    if (isOutsourceBatchSelectableTarget(node)) keys.push(node.key)
  })
  return keys
}

function canToggleOutsourceBatchRow(row = {}) {
  if (outsourceBatchScope.value === 'operation' && row.type === 'part') {
    return collectOutsourceBatchOperationLeafKeys(row.children).length > 0
  }
  return isOutsourceBatchSelectableTarget(row)
}

function collectOutsourceBatchLeafKeys(nodes = []) {
  const keys = []
  visitOutsourceBatchNodes(nodes, (node) => {
    if (outsourceBatchScope.value === 'operation' && node.type === 'operation' && isOutsourceBatchSelectableTarget(node)) keys.push(node.key)
    if (outsourceBatchScope.value === 'part' && node.type === 'part' && isOutsourceBatchSelectableTarget(node)) keys.push(node.key)
  })
  return keys
}

function collectOutsourceBatchSelectableKeys(nodes = []) {
  const keys = []
  visitOutsourceBatchNodes(nodes, (node) => {
    if (isOutsourceBatchSelectableTarget(node)) keys.push(node.key)
  })
  return keys
}

function collectOutsourceBatchRowLeafKeys(row = {}) {
  if (outsourceBatchScope.value === 'operation' && row.type === 'part') {
    return collectOutsourceBatchOperationLeafKeys(row.children)
  }
  if (isOutsourceBatchSelectableTarget(row)) return [row.key]
  return normalizeList(row.children).flatMap(collectOutsourceBatchRowLeafKeys)
}

function collectOutsourceBatchOperationLeafKeys(nodes = []) {
  const keys = []
  visitOutsourceBatchNodes(nodes, (node) => {
    if (node.type === 'operation' && isOutsourceBatchSelectableTarget(node)) keys.push(node.key)
  })
  return keys
}

function collectOutsourceBatchPartAncestorKeys(targetKey = '') {
  const normalizedTarget = String(targetKey || '').trim()
  const ancestors = []
  function visit(nodes = [], partKey = '', operationKey = '') {
    normalizeList(nodes).forEach((node) => {
      const nodeKey = String(node.key || '').trim()
      const nextPartKey = node.type === 'part' && nodeKey ? nodeKey : partKey
      const nextOperationKey = node.type === 'operation' && nodeKey ? nodeKey : operationKey
      if (nodeKey === normalizedTarget) {
        if (nextPartKey && nextPartKey !== normalizedTarget) ancestors.push(nextPartKey)
        if (nextOperationKey && nextOperationKey !== normalizedTarget) ancestors.push(nextOperationKey)
      }
      if (normalizeList(node.children).length) visit(node.children, nextPartKey, nextOperationKey)
    })
  }
  visit(outsourceBatchTreeData.value)
  return ancestors
}

function findOutsourceBatchNodeByKey(nodes = [], targetKey = '') {
  const normalizedTarget = String(targetKey || '').trim()
  if (!normalizedTarget) return null
  for (const node of normalizeList(nodes)) {
    if (String(node.key || '').trim() === normalizedTarget) return node
    const child = findOutsourceBatchNodeByKey(node.children, normalizedTarget)
    if (child) return child
  }
  return null
}

function hasOutsourceBatchSelectedAncestor(row = {}) {
  const rowKey = String(row.key || '').trim()
  if (!rowKey) return false
  return collectOutsourceBatchPartAncestorKeys(rowKey).some((key) => {
    const ancestor = findOutsourceBatchNodeByKey(outsourceBatchTreeData.value, key)
    return ancestor?.type === 'operation' && outsourceBatchCheckedKeys.value.includes(key)
  })
}

function normalizeOutsourceBatchCheckedKeys(keys = []) {
  const selected = new Set(normalizeList(keys).map((key) => String(key || '').trim()).filter(Boolean))

  function visit(node = {}) {
    const nodeKey = String(node.key || '').trim()
    const children = normalizeList(node.children)
    children.forEach(visit)

    if (outsourceBatchScope.value !== 'operation' && node.type === 'part' && isOutsourceBatchSelectableTarget(node) && selected.has(nodeKey)) {
      collectOutsourceBatchTargetKeys(children).forEach((key) => selected.delete(key))
      return
    }

    if (node.type === 'operation' && isOutsourceBatchSelectableTarget(node)) {
      const childKeys = collectOutsourceBatchTargetKeys(children)
      if (!childKeys.length) return
      if (selected.has(nodeKey)) {
        childKeys.forEach((key) => selected.delete(key))
        return
      }
      if (childKeys.every((key) => selected.has(key))) {
        childKeys.forEach((key) => selected.delete(key))
        selected.add(nodeKey)
      }
    }
  }

  normalizeList(outsourceBatchTreeData.value).forEach(visit)
  return Array.from(selected).filter((key) => outsourceBatchSelectableKeys.value.includes(key))
}

function collectOutsourceBatchSelectedLeafNodes(nodes = []) {
  const selected = []
  const selectedKeys = new Set(outsourceBatchCheckedKeys.value)
  visitOutsourceBatchNodes(nodes, (node) => {
    if (isOutsourceBatchSelectableTarget(node) && selectedKeys.has(node.key)) selected.push(node)
  })
  return selected
}

function countOutsourceBatchOperationNodes(nodes = []) {
  let total = 0
  visitOutsourceBatchNodes(nodes, (node) => {
    if (node.type === 'operation') total += 1
  })
  return total
}

function collectOutsourceBatchStats(nodes = [], checkedKeys = []) {
  const selectedLeaves = new Set(checkedKeys.map((key) => String(key || '').trim()).filter(Boolean))
  const selectedOrders = new Set()
  const selectedParts = new Set()
  let operationCount = 0

  function visit(nodes = [], orderKey = '', partKey = '') {
    normalizeList(nodes).forEach((node) => {
      const nodeKey = String(node.key || '').trim()
      const nodeType = String(node.type || '').trim()
      const children = normalizeList(node.children)
      const nextOrderKey = nodeType === 'order' ? nodeKey : orderKey
      const nextPartKey = nodeType === 'part' ? nodeKey : partKey

      if (nodeType === 'part' && isOutsourceBatchSelectableTarget(node) && selectedLeaves.has(nodeKey)) {
        if (nextOrderKey) selectedOrders.add(nextOrderKey)
        if (nodeKey) selectedParts.add(nodeKey)
      } else if (isOutsourceBatchSelectableTarget(node) && selectedLeaves.has(nodeKey)) {
        if (nextOrderKey) selectedOrders.add(nextOrderKey)
        if (nextPartKey) selectedParts.add(nextPartKey)
        operationCount += 1
      }

      if (children.length) visit(children, nextOrderKey, nextPartKey)
    })
  }

  visit(nodes)
  return {
    orderCount: selectedOrders.size,
    partCount: selectedParts.size,
    leafCount: selectedLeaves.size,
    operationCount,
  }
}

function collectOutsourceBatchSelectedNodes(nodes = [], type = '') {
  const selected = []
  visitOutsourceBatchNodes(nodes, (node) => {
    if (node.type === type && node.key && outsourceBatchCheckedKeys.value.includes(node.key)) selected.push(node)
  })
  return selected
}

function flattenOutsourceBatchRows(nodes = [], level = 0) {
  return normalizeList(nodes).flatMap((node) => {
    const row = { ...node, level, children: normalizeList(node.children) }
    if (outsourceBatchCollapsedKeys.value.includes(node.key)) return [row]
    return [row, ...flattenOutsourceBatchRows(row.children, level + 1)]
  })
}

function collectOutsourceBatchExpandableKeys(nodes = []) {
  const keys = []
  normalizeList(nodes).forEach((node) => {
    if (node.key && normalizeList(node.children).length) keys.push(node.key)
    keys.push(...collectOutsourceBatchExpandableKeys(node.children))
  })
  return keys
}

function collapseAllOutsourceBatchNodes() {
  nextTick(() => {
    outsourceBatchCollapsedKeys.value = collectOutsourceBatchExpandableKeys(outsourceBatchTreeData.value)
  })
}

function outsourceBatchNodeTypeLabel(type = '') {
  return { project: '项目', mold: '模具', order: '工单', part: '零件', operation: '工序', face: '面别' }[type] || '节点'
}

function isOutsourceBatchRowChecked(row = {}) {
  if (!canToggleOutsourceBatchRow(row)) return false
  if (row.type === 'face' && hasOutsourceBatchSelectedAncestor(row)) return true
  const keys = collectOutsourceBatchRowLeafKeys(row)
  return keys.length > 0 && keys.every((key) => outsourceBatchCheckedKeys.value.includes(key))
}

function toggleOutsourceBatchNode(key) {
  outsourceBatchCollapsedKeys.value = outsourceBatchCollapsedKeys.value.includes(key)
    ? outsourceBatchCollapsedKeys.value.filter((item) => item !== key)
    : [...outsourceBatchCollapsedKeys.value, key]
}

function toggleOutsourceBatchRow(row = {}) {
  const keys = collectOutsourceBatchRowLeafKeys(row)
  if (!keys.length) return
  const selected = new Set(outsourceBatchCheckedKeys.value)
  const allChecked = keys.every((key) => selected.has(key))
  const shouldClearChildTargetKeys = row.type === 'operation' || (row.type === 'part' && outsourceBatchScope.value !== 'operation')
  const childTargetKeys = shouldClearChildTargetKeys ? collectOutsourceBatchTargetKeys(row.children) : []
  keys.forEach((key) => {
    if (allChecked) selected.delete(key)
    else {
      selected.add(key)
      collectOutsourceBatchPartAncestorKeys(key).forEach((ancestorKey) => selected.delete(ancestorKey))
    }
  })
  if (shouldClearChildTargetKeys && !allChecked) {
    childTargetKeys.forEach((key) => selected.delete(key))
  }
  outsourceBatchCheckedKeys.value = normalizeOutsourceBatchCheckedKeys(Array.from(selected))
}

function selectAllOutsourceBatchLeaves() {
  outsourceBatchCheckedKeys.value = outsourceBatchAllSelected.value ? [] : normalizeOutsourceBatchCheckedKeys([...outsourceBatchLeafKeys.value])
}

function clearOutsourceBatchSelection() {
  outsourceBatchCheckedKeys.value = []
}

async function openOutsourceBatchDialog() {
  closePlannerTools()
  outsourceBatchScope.value = 'operation'
  outsourceBatchNo.value = ''
  outsourceBatchTree.value = []
  outsourceBatchRows.value = []
  outsourceBatchCheckedKeys.value = []
  outsourceBatchCollapsedKeys.value = []
  outsourceBatchError.value = ''
  outsourceBatchRemark.value = ''
  outsourceBatchDueDate.value = ''
  outsourceBatchDueHour.value = ''
  outsourceBatchProcessType.value = ''
  outsourceBatchProjectNo.value = ''
  outsourceBatchMoldNo.value = ''
  outsourceBatchOrderNo.value = ''
  outsourceBatchProcessOptions.value = []
  outsourceBatchDialog.value?.open?.()
  await loadOutsourceBatchCandidates()
}

function closeOutsourceBatchDialog() {
  if (!outsourceBatchSaving.value) outsourceBatchDialog.value?.close?.()
}

async function loadOutsourceBatchCandidates({ keepSelection = false } = {}) {
  outsourceBatchLoading.value = true
  outsourceBatchError.value = ''
  if (!keepSelection) outsourceBatchCheckedKeys.value = []
  try {
    const params = { outsource_scope: outsourceBatchScope.value }
    if (outsourceBatchScope.value === 'operation' && outsourceBatchProcessType.value) params.process_type = outsourceBatchProcessType.value
    if (outsourceBatchProjectNo.value) params.project_no = outsourceBatchProjectNo.value
    if (outsourceBatchMoldNo.value) params.mold_no = outsourceBatchMoldNo.value
    if (outsourceBatchOrderNo.value) {
      params.order_no = outsourceBatchOrderNo.value
      params.work_order_no = outsourceBatchOrderNo.value
    }
    const response = await schedulingDashboardApi.outsourceBatchCandidates(params)
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '加载批量委外候选失败')
    const data = response.data || {}
    outsourceBatchTree.value = normalizeOutsourceBatchTreeNodes(data.tree || data.nodes || [])
    const sourceRows = Array.isArray(data) ? data : normalizeList(data.candidates || data.rows || data.items || [])
    const rows = sourceRows.map(normalizeOutsourceBatchRow).filter((row) => row.reference && row.operationName)
    outsourceBatchRows.value = rows
    collapseAllOutsourceBatchNodes()
    outsourceBatchNo.value = firstText(data.batch_no_preview, data.batchNoPreview, data.batch_no)
    const serverOptions = normalizeOutsourceBatchProcessOptions(data.process_options || data.processOptions)
    const treeOptions = collectOutsourceBatchProcessOptionsFromTree(outsourceBatchTree.value)
    const rowOptions = normalizeOutsourceBatchProcessOptions(Array.from(new Set(rows.map((row) => row.operationType).filter(Boolean))).sort(compareUndoText))
    outsourceBatchProcessOptions.value = serverOptions.length ? serverOptions : (treeOptions.length ? treeOptions : rowOptions)
    if (!outsourceBatchProjectOptions.value.includes(outsourceBatchProjectNo.value)) {
      outsourceBatchProjectNo.value = ''
      outsourceBatchMoldNo.value = ''
      outsourceBatchOrderNo.value = ''
    }
    if (!outsourceBatchMoldOptions.value.includes(outsourceBatchMoldNo.value)) {
      outsourceBatchMoldNo.value = ''
      outsourceBatchOrderNo.value = ''
    }
    if (!outsourceBatchOrderOptions.value.includes(outsourceBatchOrderNo.value)) outsourceBatchOrderNo.value = ''
    if (!outsourceBatchProcessOptions.value.some((option) => option.value === outsourceBatchProcessType.value)) outsourceBatchProcessType.value = ''
    if (keepSelection) {
      outsourceBatchCheckedKeys.value = outsourceBatchCheckedKeys.value.filter((key) => outsourceBatchLeafKeys.value.includes(key))
    }
  } catch (error) {
    outsourceBatchTree.value = []
    outsourceBatchRows.value = []
    outsourceBatchNo.value = ''
    outsourceBatchError.value = error?.message || '加载批量委外候选失败'
  } finally {
    outsourceBatchLoading.value = false
  }
}

async function applyOutsourceBatchSearch() {
  await loadOutsourceBatchCandidates({ keepSelection: false })
  collapseAllOutsourceBatchNodes()
}

function changeOutsourceBatchProject(event) {
  const index = Number(event?.detail?.value || 0)
  outsourceBatchProjectNo.value = index > 0 ? outsourceBatchProjectOptions.value[index - 1] || '' : ''
  outsourceBatchMoldNo.value = ''
  outsourceBatchOrderNo.value = ''
  outsourceBatchCheckedKeys.value = []
  collapseAllOutsourceBatchNodes()
}

function changeOutsourceBatchMold(event) {
  const index = Number(event?.detail?.value || 0)
  outsourceBatchMoldNo.value = index > 0 ? outsourceBatchMoldOptions.value[index - 1] || '' : ''
  outsourceBatchOrderNo.value = ''
  outsourceBatchCheckedKeys.value = []
  collapseAllOutsourceBatchNodes()
}

function changeOutsourceBatchOrder(event) {
  const index = Number(event?.detail?.value || 0)
  outsourceBatchOrderNo.value = index > 0 ? outsourceBatchOrderOptions.value[index - 1] || '' : ''
  outsourceBatchCheckedKeys.value = []
  collapseAllOutsourceBatchNodes()
}

async function changeOutsourceBatchProcessType(event) {
  const index = Number(event?.detail?.value || 0)
  outsourceBatchProcessType.value = index > 0 ? outsourceBatchProcessOptions.value[index - 1]?.value || '' : ''
  outsourceBatchCheckedKeys.value = []
  await loadOutsourceBatchCandidates({ keepSelection: false })
}

function changeOutsourceBatchDueDate(event) {
  outsourceBatchDueDate.value = event?.detail?.value || outsourceBatchDueDate.value
  if (!outsourceBatchDueHourOptions.value.some((item) => item.startsWith(`${outsourceBatchDueHour.value}:`))) outsourceBatchDueHour.value = ''
}

function changeOutsourceBatchDueHour(event) {
  const option = outsourceBatchDueHourOptions.value[Number(event?.detail?.value || 0)] || ''
  outsourceBatchDueHour.value = option.slice(0, 2)
}

function getOutsourceBatchConflictMessage(conflicts = []) {
  const rows = normalizeList(conflicts).slice(0, 3).map((item) => {
    const parts = [
      firstText(item.part_no, item.partNo, item.part, item.key),
      firstText(item.process_type, item.processType, item.operation_name, item.operationName),
      firstText(item.batch_no, item.batchNo),
    ].filter(Boolean)
    return parts.join(' / ')
  }).filter(Boolean)
  if (!rows.length) return ''
  const more = normalizeList(conflicts).length > rows.length ? ` 等 ${normalizeList(conflicts).length} 项` : ''
  return `存在冲突：${rows.join('；')}${more}`
}

async function submitOutsourceBatch() {
  if (!outsourceBatchCheckedLeafKeys.value.length) {
    uni.showToast({ title: '请至少选择一个委外工序', icon: 'none' })
    return
  }
  if (!outsourceBatchDueDate.value) {
    uni.showToast({ title: '请选择计划交期日期', icon: 'none' })
    return
  }
  if (!outsourceBatchDueHour.value) {
    uni.showToast({ title: '请选择计划交期小时', icon: 'none' })
    return
  }
  const selectedDue = new Date(`${outsourceBatchDueDate.value}T${outsourceBatchDueHour.value}:00:00`)
  if (Number.isNaN(selectedDue.getTime()) || selectedDue.getTime() < Date.now() - 60 * 60 * 1000) {
    uni.showToast({ title: '计划交期不能早于当前小时', icon: 'none' })
    return
  }
  outsourceBatchSaving.value = true
  outsourceBatchError.value = ''
  try {
    const payload = {
      outsource_scope: outsourceBatchScope.value,
      selected_keys: [...outsourceBatchCheckedLeafKeys.value],
      due_date: `${outsourceBatchDueDate.value} ${outsourceBatchDueHour.value}:00:00`,
    }
    const remark = outsourceBatchRemark.value.trim()
    if (remark) payload.remark = remark
    const response = await schedulingDashboardApi.createOutsourceBatch(payload)
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '批量委外提交失败')
    const data = response.data || {}
    const conflictMessage = getOutsourceBatchConflictMessage(data.conflicts)
    if (data.success === false || data.error) throw new Error([data.error || data.message || '批量委外提交失败', conflictMessage].filter(Boolean).join('；'))
    uni.showToast({ title: data.message || '批量委外提交成功', icon: 'none' })
    outsourceBatchCheckedKeys.value = []
    outsourceBatchRemark.value = ''
    await loadOutsourceBatchCandidates({ keepSelection: false })
  } catch (error) {
    outsourceBatchError.value = error?.message || '批量委外提交失败'
  } finally {
    outsourceBatchSaving.value = false
  }
}
function routeWorkId(row = {}) {
  return firstText(row.work_id, row.workId, row.work_order, row.workOrder)
}

function routeOrderId(row = {}) {
  return firstText(row.order_id, row.orderId, row.order_no, row.orderNo)
}

function routeStepOperationId(step = {}) {
  return firstText(step.operation_id, step.operationId, step.id)
}

function routeProcessValue(item = {}) {
  return firstText(item.value, item.process_type, item.processType, item.type, item.code, item)
}

function routeProcessLabel(item = {}) {
  return firstText(item.label, item.process_label, item.processLabel, item.name, item.title, routeProcessValue(item))
}

function formatRouteDate(value) {
  const text = firstText(value)
  return text ? text.slice(0, 10) : '-'
}

function formatRouteDateTime(value) {
  const text = firstText(value).replace('T', ' ')
  return text ? text.slice(0, 16) : '-'
}

function formatRouteHours(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(2) : '-'
}

function formatRouteSignedHours(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '-'
  return `${number > 0 ? '+' : ''}${number.toFixed(2)}`
}

function formatRouteMachines(value) {
  const list = Array.isArray(value) ? value : normalizeList(value)
  return list.length ? list.join(' / ') : '-'
}

function routeStepStatusKey(step = {}) {
  const status = firstText(step.business_status, step.status).toLowerCase()
  if (status) return status
  if (step.completed) return 'completed'
  if (step.started) return 'running'
  return 'pending'
}

function routeStepStatusLabel(step = {}) {
  return {
    pending: '待排产',
    proposed: '待排产',
    approved: '待确认',
    scheduled: '已排未开工',
    confirmed: '执行中',
    running: '执行中',
    paused: '已暂停',
    outsourced: '已外协',
    sendback: '已退回',
    canceled: '已取消',
    completed: '已完成',
    closed: '已关闭',
  }[routeStepStatusKey(step)] || routeStepStatusKey(step)
}

function routeStepStatusClass(step = {}) {
  const status = routeStepStatusKey(step)
  if (['completed', 'closed'].includes(status)) return 'success'
  if (['approved', 'scheduled', 'confirmed', 'running'].includes(status)) return 'processing'
  if (['paused', 'outsourced', 'sendback'].includes(status)) return 'warning'
  if (status === 'canceled') return 'danger'
  return 'default'
}

function currentRouteAdjustUser() {
  const user = uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}
  return firstText(user.userName, user.username, user.nickName, user.name, '排产人员')
}

function routeModifyTypeLabel(type = '') {
  return {
    process_change: '工艺替换',
    route_insert: '工序插入',
    route_delete: '工序删除',
    route_move: '顺序调整',
  }[firstText(type)] || displayValue(type)
}

function normalizeRouteAdjustPreview(data = {}) {
  return {
    ...data,
    success: data.success !== false && !normalizeList(data.errors).length,
    errors: normalizeList(data.errors),
    effects: normalizeList(data.effects),
    route_steps: normalizeList(data.route_steps || data.routeSteps),
  }
}

function resetRouteAdjustForm() {
  const firstStep = routeAdjustSteps.value[0] || {}
  const currentType = firstText(firstStep.process_type)
  const targetProcess = routeAdjustProcesses.value.find((item) => routeProcessValue(item) && routeProcessValue(item) !== currentType) || routeAdjustProcesses.value[0] || {}
  const requestedBy = firstText(routeAdjustForm.value.requested_by, currentRouteAdjustUser())
  routeAdjustForm.value = {
    action: 'replace',
    operation_id: routeStepOperationId(firstStep),
    new_process_type: routeProcessValue(targetProcess),
    target_index: Math.max(routeAdjustSteps.value.length + 1, 1),
    reason: '',
    requested_by: requestedBy,
  }
  routeAdjustPreview.value = null
}

function changeRouteAdjustAction(action) {
  routeAdjustForm.value.action = action
  if (!routeAdjustRequiresOperation.value) routeAdjustForm.value.operation_id = ''
  if (routeAdjustRequiresOperation.value && !routeAdjustForm.value.operation_id) {
    routeAdjustForm.value.operation_id = routeStepOperationId(routeAdjustSteps.value[0])
  }
  if (!routeAdjustRequiresProcessType.value) routeAdjustForm.value.new_process_type = ''
  if (routeAdjustRequiresProcessType.value && !routeAdjustForm.value.new_process_type) {
    routeAdjustForm.value.new_process_type = routeProcessValue(routeAdjustProcesses.value[0])
  }
  if (action === 'insert') routeAdjustForm.value.target_index = Math.max(routeAdjustSteps.value.length + 1, 1)
  if (action === 'move') routeAdjustForm.value.target_index = 1
  routeAdjustPreview.value = null
}

function changeRouteAdjustStep(event) {
  const index = Number(event?.detail?.value || 0)
  routeAdjustForm.value.operation_id = routeStepOperationId(routeAdjustSteps.value[index])
  routeAdjustPreview.value = null
}

function changeRouteAdjustProcess(event) {
  const index = Number(event?.detail?.value || 0)
  routeAdjustForm.value.new_process_type = routeProcessValue(routeAdjustProcesses.value[index])
  routeAdjustPreview.value = null
}

function buildRouteAdjustPayload(requireReason = false) {
  if (!routeAdjustSelectedWorkId.value) throw new Error('请先选择工单')
  const reason = firstText(routeAdjustForm.value.reason)
  const requestedBy = firstText(routeAdjustForm.value.requested_by, currentRouteAdjustUser())
  if (requireReason && !reason) throw new Error('应用调整前请填写调整原因')
  if (requireReason && !requestedBy) throw new Error('应用调整前请填写调整人')
  if (routeAdjustRequiresOperation.value && !routeAdjustForm.value.operation_id) throw new Error('请选择当前工序')
  if (routeAdjustRequiresProcessType.value && !routeAdjustForm.value.new_process_type) throw new Error('请选择目标工艺')
  if (routeAdjustRequiresTargetIndex.value && Number(routeAdjustForm.value.target_index) < 1) throw new Error('目标序号必须大于等于 1')
  const action = {
    action: routeAdjustForm.value.action,
    reason,
    requested_by: requestedBy,
  }
  if (routeAdjustSelectedOrderId.value) action.order_id = routeAdjustSelectedOrderId.value
  if (routeAdjustRequiresOperation.value) action.operation_id = routeAdjustForm.value.operation_id
  if (routeAdjustRequiresProcessType.value) action.new_process_type = routeAdjustForm.value.new_process_type
  if (routeAdjustRequiresTargetIndex.value) action.target_index = Number(routeAdjustForm.value.target_index)
  return {
    work_id: routeAdjustSelectedWorkId.value,
    order_id: routeAdjustSelectedOrderId.value || undefined,
    actions: [action],
    reason,
    requested_by: requestedBy,
  }
}

function normalizeRouteAdjustCount(value) {
  const count = Number(value)
  return Number.isFinite(count) && count > 0 ? Math.trunc(count) : 0
}

function describeRouteAdjustAutoApsResult(autoAps, prefix) {
  const actualRescheduledCount = normalizeRouteAdjustCount(autoAps?.actual_rescheduled_count ?? autoAps?.realigned_count)
  const routeOperationCount = Math.max(
    normalizeRouteAdjustCount(autoAps?.route_operation_count ?? autoAps?.operation_count),
    actualRescheduledCount
  )
  const notRescheduledCount = normalizeRouteAdjustCount(
    autoAps?.not_rescheduled_count ?? Math.max(routeOperationCount - actualRescheduledCount, 0)
  )
  return `${prefix}；路线总工序 ${routeOperationCount} 道，本次 APS 实际重排 ${actualRescheduledCount} 道未开工工序，${notRescheduledCount} 道未重排`
}

function describeRouteAdjustApplyMessage(data = {}, action = {}) {
  const autoAps = data?.auto_aps_result || {}
  const syncResult = data?.sync_result || {}
  if (autoAps.triggered && autoAps.status === 'succeeded') {
    return describeRouteAdjustAutoApsResult(autoAps, '调整已应用，已自动完成当前工单 APS 排程')
  }
  if (autoAps.triggered) {
    return `调整已应用，但当前工单没有生成可用排程${autoAps.message ? `：${autoAps.message}` : ''}`
  }
  if (action.action === 'delete') {
    return `工序已删除，已释放 ${syncResult.released_assignment_count || 0} 条机台占用并同步排程视图`
  }
  if (action.action === 'move') {
    return `工序顺序和计划时间已互换，已同步 ${syncResult.moved_window_count || 0} 条工序明细`
  }
  return data?.message || '工艺路线调整已应用'
}

async function openRouteAdjustDialog() {
  closePlannerTools()
  routeAdjustError.value = ''
  routeAdjustNotice.value = ''
  routeAdjustPreview.value = null
  routeAdjustSearch.value = firstText(routeAdjustSearch.value)
  routeAdjustPage.value = 1
  routeAdjustDialog.value?.open?.()
  await loadRouteAdjustWorkOrders()
}

function closeRouteAdjustDialog() {
  if (!routeAdjustApplyLoading.value) routeAdjustDialog.value?.close?.()
}

function clampCapacityReservePercent(value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return 0
  return Math.max(0, Math.min(100, Math.round(parsed)))
}

function capacityReserveStatValue(value, fallback = '-') {
  return value === undefined || value === null || value === '' ? fallback : value
}

function capacityReserveDeviceCode(row = {}) {
  return displayValue(firstText(row.equipmentCode, row.equipment_code, row.code, row.equipmentId, row.equipment_id))
}

function capacityReserveDeviceStatus(row = {}) {
  return displayValue(firstText(row.capacityStatusText, row.capacity_status_text, row.statusText, row.status_text, row.status))
}

function capacityReserveDeviceKey(row = {}) {
  return firstText(row.equipmentId, row.equipment_id, row.equipmentCode, row.equipment_code, row.code, row.id, JSON.stringify(row))
}

function normalizeCapacityReserveNumber(value) {
  if (value === undefined || value === null || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function normalizeCapacityReserveRows(value) {
  return normalizeList(value).map((row = {}) => ({
    ...row,
    equipmentId: firstText(row.equipmentId, row.equipment_id),
    equipmentCode: firstText(row.equipmentCode, row.equipment_code, row.code),
    equipmentName: firstText(row.equipmentName, row.equipment_name),
    capacityStatusText: firstText(row.capacityStatusText, row.capacity_status_text),
    statusText: firstText(row.statusText, row.status_text)
  }))
}

function normalizeCapacityReserveResult(value = {}) {
  const result = value && typeof value === 'object' ? value : {}
  return {
    ...result,
    message: firstText(result.message, result.msg),
    reservePercent: normalizeCapacityReserveNumber(result.reservePercent ?? result.reserve_percent),
    defaultReservePercent: normalizeCapacityReserveNumber(result.defaultReservePercent ?? result.default_reserve_percent),
    reservedCount: normalizeCapacityReserveNumber(result.reservedCount ?? result.reserved_count),
    enabledCount: normalizeCapacityReserveNumber(result.enabledCount ?? result.enabled_count),
    unavailableCount: normalizeCapacityReserveNumber(result.unavailableCount ?? result.unavailable_count),
    totalEquipment: normalizeCapacityReserveNumber(result.totalEquipment ?? result.total_equipment),
    reservedEquipment: normalizeCapacityReserveRows(result.reservedEquipment ?? result.reserved_equipment),
    enabledEquipment: normalizeCapacityReserveRows(result.enabledEquipment ?? result.enabled_equipment),
    unavailableEquipment: normalizeCapacityReserveRows(result.unavailableEquipment ?? result.unavailable_equipment),
    allEquipment: normalizeCapacityReserveRows(result.allEquipment ?? result.all_equipment),
    requiresBatchSchedule: Boolean(result.requiresBatchSchedule ?? result.requires_batch_schedule)
  }
}

async function openCapacityReserveDialog(initialPercent = null) {
  closePlannerTools()
  capacityReservePreview.value = null
  capacityReserveError.value = ''
  capacityReserveNotice.value = ''
  capacityReserveDialog.value?.open?.()
  capacityReserveLoading.value = true
  try {
    const response = await capacityReserveApi.policy()
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '产能余量策略读取失败')
    const result = normalizeCapacityReserveResult(response.data || {})
    capacityReservePreview.value = result
    const policyPercent = initialPercent ?? result.reservePercent ?? result.defaultReservePercent ?? 30
    capacityReservePercent.value = clampCapacityReservePercent(policyPercent)
    if (initialPercent !== null && initialPercent !== undefined) {
      await previewCapacityReserve()
    }
  } catch (error) {
    capacityReserveError.value = error?.message || '产能余量策略读取失败'
  } finally {
    capacityReserveLoading.value = false
  }
}

function closeCapacityReserveDialog() {
  if (capacityReserveTimer) {
    clearTimeout(capacityReserveTimer)
    capacityReserveTimer = null
  }
  if (!capacityReserveSaving.value) capacityReserveDialog.value?.close?.()
}

function dragCapacityReservePercent(event = {}) {
  const value = clampCapacityReservePercent(event.detail?.value ?? event.target?.value ?? event)
  capacityReservePercent.value = value
}

function changeCapacityReservePercent(event = {}) {
  dragCapacityReservePercent(event)
  scheduleCapacityReservePreview()
}

function scheduleCapacityReservePreview() {
  if (capacityReserveTimer) clearTimeout(capacityReserveTimer)
  capacityReserveTimer = setTimeout(() => {
    capacityReserveTimer = null
    previewCapacityReserve()
  }, 220)
}

function showCapacityReserveResult(message, requiresBatchSchedule = false) {
  uni.showToast({
    title: firstText(message, requiresBatchSchedule ? '产能调节已提交' : '产能调节完成'),
    icon: 'none',
    duration: 3000,
    complete: () => {
      capacityReserveDialog.value?.close?.()
    }
  })
}

async function previewCapacityReserve() {
  capacityReserveLoading.value = true
  capacityReserveError.value = ''
  try {
    const response = await capacityReserveApi.preview({ reservePercent: capacityReservePercent.value })
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '产能余量预览失败')
    capacityReservePreview.value = normalizeCapacityReserveResult(response.data || {})
  } catch (error) {
    capacityReserveError.value = error?.message || '产能余量预览失败'
  } finally {
    capacityReserveLoading.value = false
  }
}

async function applyCapacityReserve() {
  capacityReserveSaving.value = true
  capacityReserveError.value = ''
  capacityReserveNotice.value = ''
  try {
    const response = await capacityReserveApi.apply({
      reservePercent: capacityReservePercent.value,
      reason: '排产工具产能余量调节',
    })
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '产能余量调整失败')
    const result = normalizeCapacityReserveResult(response.data || {})
    capacityReservePreview.value = result
    if (Number.isFinite(result.reservePercent)) {
      capacityReservePercent.value = clampCapacityReservePercent(result.reservePercent)
    }
    capacityReserveNotice.value = result.message || response.msg || '产能调节完成'
    showCapacityReserveResult(capacityReserveNotice.value, Boolean(result.requiresBatchSchedule))
    await loadProductionOrders()
    if (ganttPlanRows.value.length || ganttBars.value.length) {
      await reloadGanttView()
    }
  } catch (error) {
    capacityReserveError.value = error?.message || '产能余量调整失败'
    uni.showToast({ title: capacityReserveError.value, icon: 'none', duration: 3000 })
  } finally {
    capacityReserveSaving.value = false
  }
}

function createExceptionReportForm() {
  return {
    stage: 'manual',
    sourceModule: '',
    projectNo: '',
    moldNo: '',
    drawingVersion: '',
    relatedDocType: '',
    relatedDocNo: '',
    relatedDocId: undefined,
    sourceLineId: '',
    sourceLineName: '',
    type: '',
    level: 'normal',
    workId: '',
    partNo: '',
    affectedQty: '',
    unit: '件',
    affectedResource: '',
    description: '',
    handleType: 'manual_followup',
    estHours: 0,
    ownerDept: '',
    ownerUser: '',
    needRepair: 0,
    needRemold: 0,
    needPlan: 0,
  }
}

function exceptionProjectLabelText(row = {}) {
  return [firstText(row.projectNo, row.project_no, row.projectCode, row.project_code, row.code), firstText(row.projectName, row.project_name, row.name)].filter(Boolean).join(' / ') || '未命名项目'
}

function exceptionMoldLabelText(row = {}) {
  return [firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code, row.code), firstText(row.moldName, row.mold_name, row.name)].filter(Boolean).join(' / ') || '未命名模具'
}

function exceptionPartLabelText(row = {}) {
  return [firstText(row.partNo, row.part_no, row.partCode, row.part_code, row.item), firstText(row.partName, row.part_name, row.name)].filter(Boolean).join(' / ') || '未命名零件'
}

function exceptionWorkOrderLabelText(row = {}) {
  return [firstText(row.orderNo, row.order_no, row.workOrderNo, row.work_order_no, row.gongdanId, row.gongdan_id), firstText(row.moldNo, row.mold_no), firstText(row.partNo, row.part_no, row.item)].filter(Boolean).join(' / ') || '未命名工单'
}

function exceptionResourceLabelText(row = {}) {
  return [firstText(row.equipmentCode, row.equipment_code, row.equipmentNo, row.equipment_no, row.code), firstText(row.equipmentName, row.equipment_name, row.name), firstText(row.category, row.type)].filter(Boolean).join(' / ') || '未命名资源'
}

function exceptionProjectValue(row = {}) {
  return firstText(row.projectNo, row.project_no, row.projectCode, row.project_code, row.no, row.number, row.code, row.name, row.id)
}

function exceptionMoldValue(row = {}) {
  return firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code, row.no, row.number, row.code, row.name, row.id)
}

function exceptionMoldProjectValue(row = {}) {
  return firstText(row.projectNo, row.project_no, row.projectCode, row.project_code, row.project_id, row.projectId, row.project, row.projectName, row.project_name)
}

function exceptionPartValue(row = {}) {
  return firstText(row.partNo, row.part_no, row.partId, row.part_id, row.partCode, row.part_code, row.item, row.item_id, row.product_id, row.productId, row.code, row.name)
}

function exceptionPartMoldValue(row = {}) {
  return firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code, row.mold_id, row.moldId)
}

function exceptionWorkOrderValue(row = {}) {
  return firstText(row.orderNo, row.order_no, row.workOrderNo, row.work_order_no, row.workId, row.work_id, row.gongdanId, row.gongdan_id, row.reference, row.name, row.code, row.id)
}

function exceptionWorkOrderPartValue(row = {}) {
  return firstText(row.partNo, row.part_no, row.partId, row.part_id, row.partCode, row.part_code, row.item, row.item_id, row.materialNo, row.material_no, row.product_id, row.productId)
}

function exceptionDeptValue(row = {}) {
  return firstText(row.deptName, row.dept_name, row.name, row.label)
}

function exceptionDeptLabelText(row = {}) {
  return firstText(row.deptName, row.dept_name, row.name, row.label, row.deptId, row.dept_id, row.id) || '未命名部门'
}

function exceptionUserValue(row = {}) {
  return firstText(row.nickName, row.nick_name, row.name, row.userName, row.user_name, row.loginName, row.login_name)
}

function exceptionUserLabelText(row = {}) {
  return [firstText(row.nickName, row.nick_name, row.name), firstText(row.userName, row.user_name, row.loginName, row.login_name)].filter(Boolean).join(' / ') || '未命名责任人'
}

function exceptionRelatedDocValue(row = {}) {
  const docType = exceptionReportForm.value.relatedDocType
  const fieldMap = {
    purchase_order: ['orderNo', 'order_no', 'purchaseOrderNo', 'purchase_order_no'],
    purchase_delivery_plan: ['planNo', 'plan_no', 'externalOrderNo', 'external_order_no', 'deliveryNo', 'delivery_no'],
    supplier_delivery: ['deliveryNo', 'delivery_no'],
    arrival_confirm: ['arrivalConfirmNo', 'arrival_confirm_no', 'deliveryNo', 'delivery_no'],
    outsourcing_order: ['orderNo', 'order_no', 'outsourceOrderNo', 'outsource_order_no'],
    outsource_batch: ['batchNo', 'batch_no', 'orderNo', 'order_no'],
    work_order: ['orderNo', 'order_no', 'workOrderNo', 'work_order_no', 'gongdanId', 'gongdan_id'],
    work_report: ['reportNo', 'report_no', 'orderNo', 'order_no'],
    repair_order: ['repairNo', 'repair_no'],
    design_change: ['changeNo', 'change_no'],
    trial_order: ['trialNo', 'trial_no'],
  }
  for (const field of fieldMap[docType] || ['docNo', 'doc_no', 'orderNo', 'order_no', 'no', 'number', 'code', 'name']) {
    const value = firstText(row[field])
    if (value) return value
  }
  return ''
}

function exceptionRelatedDocLabelText(row = {}) {
  const docType = exceptionReportForm.value.relatedDocType
  const docNo = exceptionRelatedDocValue(row)
  if (docType === 'work_order') {
    return [docNo, firstText(row.moldNo, row.mold_no), firstText(row.partNo, row.part_no), firstText(row.operationName, row.operation_name)].filter(Boolean).join(' / ') || docNo
  }
  if (docType === 'purchase_order') {
    return [docNo, firstText(row.moldNo, row.mold_no), firstText(row.projectNo, row.project_no)].filter(Boolean).join(' / ') || docNo
  }
  if (['supplier_delivery', 'arrival_confirm'].includes(docType)) {
    return [docNo, firstText(row.purchaseOrderNo, row.purchase_order_no), firstText(row.partnerName, row.partner_name)].filter(Boolean).join(' / ') || docNo
  }
  if (docType === 'purchase_delivery_plan') {
    return [docNo, firstText(row.purchaseOrderNo, row.purchase_order_no), firstText(row.supplierName, row.supplier_name)].filter(Boolean).join(' / ') || docNo
  }
  if (['outsourcing_order', 'outsource_batch'].includes(docType)) {
    return [docNo, firstText(row.moldNo, row.mold_no), firstText(row.supplierName, row.supplier_name)].filter(Boolean).join(' / ') || docNo
  }
  return [docNo, firstText(row.projectNo, row.project_no, row.moldNo, row.mold_no, row.partNo, row.part_no)].filter(Boolean).join(' / ') || '未命名单据'
}

function exceptionSourceLineValue(row = {}) {
  return firstText(row.lineId, row.line_id, row.id)
}

function exceptionSourceLineLabelText(row = {}) {
  const qty = firstText(row.qty, row.quantity, row.planQty, row.plan_qty)
  const unit = firstText(row.unit, row.uom, exceptionReportForm.value.unit)
  const qtyText = qty ? `${qty}${unit || ''}` : ''
  return [
    firstText(row.docNo, row.doc_no, row.relatedDocNo, row.related_doc_no),
    firstText(row.moldNo, row.mold_no),
    firstText(row.partNo, row.part_no, row.partId, row.part_id, row.itemNo, row.item_no, row.materialNo, row.material_no),
    firstText(row.partName, row.part_name, row.itemName, row.item_name, row.materialName, row.material_name, row.name),
    qtyText,
    firstText(row.statusLabel, row.status_label)
  ].filter(Boolean).join(' / ') || (exceptionSourceLineValue(row) ? `明细 ${exceptionSourceLineValue(row)}` : '源单明细')
}

function normalizeExceptionSourceLine(row = {}) {
  return {
    ...row,
    lineId: firstText(row.lineId, row.line_id, row.id),
    docId: firstText(row.docId, row.doc_id, row.relatedDocId, row.related_doc_id),
    docNo: firstText(row.docNo, row.doc_no, row.relatedDocNo, row.related_doc_no),
    moldNo: firstText(row.moldNo, row.mold_no),
    partNo: firstText(row.partNo, row.part_no, row.partId, row.part_id, row.itemNo, row.item_no, row.materialNo, row.material_no),
    partName: firstText(row.partName, row.part_name, row.itemName, row.item_name, row.materialName, row.material_name, row.name),
    projectNo: firstText(row.projectNo, row.project_no),
    qty: firstText(row.qty, row.quantity, row.planQty, row.plan_qty),
    unit: firstText(row.unit, row.uom),
    batchNo: firstText(row.batchNo, row.batch_no),
  }
}

function firstNumericText(...values) {
  for (const value of values) {
    if (value === null || value === undefined || value === '') continue
    const text = String(value).trim()
    if (/^-?\d+(\.\d+)?$/.test(text)) return text
  }
  return ''
}

function exceptionQuantityValue(row = {}) {
  if (!row || typeof row !== 'object') return ''
  const direct = firstNumericText(row.qty, row.quantity, row.affectedQty, row.affected_qty, row.planQty, row.plan_qty, row.plannedQty, row.planned_qty, row.requiredQty, row.required_qty, row.orderQty, row.order_qty, row.workQty, row.work_qty, row.totalQty, row.total_qty, row.itemQty, row.item_qty, row.productQty, row.product_qty, row.demandQty, row.demand_qty, row.count, row.num)
  if (direct) return direct
  for (const nested of [row.workOrder, row.work_order, row.order, row.demand, row.detail, row.line, row.part]) {
    const nestedQty = exceptionQuantityValue(nested)
    if (nestedQty) return nestedQty
  }
  return ''
}

function exceptionResponseRows(response = {}) {
  const data = response?.rows ? response : (response?.data || response)
  return normalizeList(data?.rows || data?.items || data?.list || data?.lines || data)
}

function flattenExceptionTreeRows(rows = []) {
  const result = []
  normalizeList(rows).forEach((row) => {
    result.push(row)
    result.push(...flattenExceptionTreeRows(row.children))
  })
  return result
}

function defaultExceptionOwnerDept(sourceType) {
  if (!sourceType || sourceType === 'manual') return ''
  const defaultDept = exceptionStageOptions.find((item) => item.value === sourceType)?.ownerDept || ''
  const candidates = defaultDept.split('/').map((item) => item.trim()).filter(Boolean)
  const deptNames = exceptionDepartments.value.map(exceptionDeptValue).filter(Boolean)
  return candidates.find((item) => deptNames.includes(item))
    || deptNames.find((name) => candidates.some((item) => name.includes(item) || item.includes(name)))
    || candidates[0]
    || ''
}

async function openExceptionReportDialog() {
  closePlannerTools()
  exceptionReportError.value = ''
  exceptionReportNotice.value = ''
  exceptionReportForm.value = createExceptionReportForm()
  exceptionReportDialog.value?.open?.()
  await loadExceptionReportOptions()
}

function closeExceptionReportDialog() {
  if (!exceptionReportSubmitting.value) exceptionReportDialog.value?.close?.()
}

async function loadExceptionReportOptions() {
  exceptionReportLoading.value = true
  try {
    const [projectRes, moldRes, partRes, workRes, equipmentRes, deptRes, userRes] = await Promise.allSettled([
      exceptionApi.listProjects({ pageNum: 1, pageSize: 1000 }),
      exceptionApi.listMolds({ pageNum: 1, pageSize: 1000 }),
      exceptionApi.listParts({ pageNum: 1, pageSize: 1000 }),
      exceptionApi.listWorkOrders({ pageNum: 1, pageSize: 1000 }),
      equipmentApi.list({ pageNum: 1, pageSize: 80, status: 1 }),
      exceptionApi.listDepartments({ pageNum: 1, pageSize: 1000 }),
      exceptionApi.listUsers({ pageNum: 1, pageSize: 1000, status: '0' }),
    ])
    exceptionProjects.value = projectRes.status === 'fulfilled' ? exceptionResponseRows(projectRes.value) : []
    exceptionMolds.value = moldRes.status === 'fulfilled' ? exceptionResponseRows(moldRes.value) : []
    exceptionParts.value = partRes.status === 'fulfilled' ? exceptionResponseRows(partRes.value) : []
    exceptionWorkOrders.value = workRes.status === 'fulfilled' ? exceptionResponseRows(workRes.value) : []
    exceptionResources.value = equipmentRes.status === 'fulfilled' ? exceptionResponseRows(equipmentRes.value) : []
    exceptionDepartments.value = deptRes.status === 'fulfilled' ? flattenExceptionTreeRows(exceptionResponseRows(deptRes.value)) : []
    exceptionUsers.value = userRes.status === 'fulfilled' ? exceptionResponseRows(userRes.value) : []
    exceptionReportForm.value.ownerDept = defaultExceptionOwnerDept(exceptionReportForm.value.stage)
    await loadExceptionUsersByDept(exceptionReportForm.value.ownerDept)
    await loadExceptionRelatedDocs(exceptionReportForm.value.relatedDocType)
  } catch (error) {
    exceptionReportError.value = error?.message || '加载异常上报候选失败'
  } finally {
    exceptionReportLoading.value = false
  }
}

async function loadExceptionUsersByDept(ownerDept = exceptionReportForm.value.ownerDept) {
  const deptName = firstText(ownerDept)
  const dept = exceptionDepartments.value.find((row) => exceptionDeptValue(row) === deptName)
  const deptId = firstText(dept?.deptId, dept?.dept_id, dept?.id)
  if (!deptId) return
  try {
    const response = await exceptionApi.listUsers({ pageNum: 1, pageSize: 1000, deptId, status: '0' })
    exceptionUsers.value = exceptionResponseRows(response)
  } catch {
    // Keep the existing user list when department filtering is unavailable.
  }
}

async function loadExceptionRelatedDocs(docType = exceptionReportForm.value.relatedDocType) {
  exceptionRelatedDocs.value = []
  const params = { pageNum: 1, pageSize: 1000 }
  const loaders = {
    purchase_order: exceptionApi.listPurchaseOrders,
    purchase_delivery_plan: exceptionApi.listPurchaseDeliveryPlans,
    supplier_delivery: exceptionApi.listSupplierDeliveries,
    arrival_confirm: exceptionApi.listArrivalConfirms,
    outsourcing_order: exceptionApi.listOutsourceOrders,
    outsource_batch: exceptionApi.listOutsourceBatches,
    repair_order: exceptionApi.listRepairs,
    design_change: exceptionApi.listDesignChanges,
    trial_order: exceptionApi.listTrialOrders,
  }
  const loader = loaders[docType]
  if (!loader) return
  try {
    const response = await loader(params)
    exceptionRelatedDocs.value = exceptionResponseRows(response)
  } catch {
    exceptionRelatedDocs.value = []
  }
}

function changeExceptionStage(event) {
  const index = Number(event?.detail?.value || 0)
  const option = exceptionStageOptions[index] || exceptionStageOptions.find((item) => item.value === 'manual')
  const previousDefaultDept = defaultExceptionOwnerDept(exceptionReportForm.value.stage)
  exceptionReportForm.value.stage = option?.value || 'manual'
  if (!exceptionTypeOptions.value.some((item) => item.value === exceptionReportForm.value.type)) exceptionReportForm.value.type = ''
  if (!exceptionSourceModuleOptions.value.some((item) => item.value === exceptionReportForm.value.sourceModule)) exceptionReportForm.value.sourceModule = ''
  if (!exceptionReportForm.value.ownerDept || exceptionReportForm.value.ownerDept === previousDefaultDept) {
    exceptionReportForm.value.ownerDept = defaultExceptionOwnerDept(exceptionReportForm.value.stage)
    exceptionReportForm.value.ownerUser = ''
    loadExceptionUsersByDept(exceptionReportForm.value.ownerDept)
  }
  if (exceptionReportForm.value.stage === 'purchase' && !exceptionReportForm.value.relatedDocType) exceptionReportForm.value.relatedDocType = 'purchase_order'
  if (exceptionReportForm.value.stage === 'outsourcing' && !exceptionReportForm.value.relatedDocType) exceptionReportForm.value.relatedDocType = 'outsourcing_order'
  if (exceptionReportForm.value.relatedDocType) loadExceptionRelatedDocs(exceptionReportForm.value.relatedDocType)
}

function changeExceptionSourceModule(event) {
  const index = Number(event?.detail?.value || 0)
  exceptionReportForm.value.sourceModule = exceptionSourceModuleOptions.value[index]?.value || ''
}

function changeExceptionType(event) {
  const index = Number(event?.detail?.value || 0)
  const value = exceptionTypeOptions.value[index]?.value || ''
  exceptionReportForm.value.type = value
  if (value === 'scrap' || value === 'rework') {
    exceptionReportForm.value.relatedDocType = 'work_order'
    exceptionReportForm.value.handleType = 'work_order_reschedule'
  }
  if (value === 'rework') exceptionReportForm.value.needRepair = 1
  if (['delay', 'scrap', 'rework'].includes(value)) exceptionReportForm.value.needPlan = 1
}

function changeExceptionLevel(event) {
  const index = Number(event?.detail?.value || 0)
  exceptionReportForm.value.level = exceptionLevelOptions[index]?.value || 'normal'
}

function changeExceptionDocType(event) {
  const index = Number(event?.detail?.value || 0)
  exceptionReportForm.value.relatedDocType = exceptionDocTypePickerOptions.value[index]?.value || ''
  exceptionReportForm.value.relatedDocNo = ''
  exceptionReportForm.value.relatedDocId = undefined
  exceptionReportForm.value.sourceLineId = ''
  exceptionReportForm.value.sourceLineName = ''
  exceptionReportForm.value.workId = ''
  exceptionReportForm.value.partNo = ''
  exceptionReportForm.value.affectedQty = ''
  exceptionSourceLines.value = []
  loadExceptionRelatedDocs(exceptionReportForm.value.relatedDocType)
}

async function changeExceptionProject(event) {
  const option = exceptionProjectOptions.value[Number(event?.detail?.value || 0)]
  exceptionReportForm.value.projectNo = option?.value || ''
  exceptionReportForm.value.moldNo = ''
  exceptionReportForm.value.partNo = ''
  if (exceptionReportForm.value.projectNo) await reloadExceptionMoldsByProject()
}

async function changeExceptionMold(event) {
  const option = exceptionMoldOptions.value[Number(event?.detail?.value || 0)]
  exceptionReportForm.value.moldNo = option?.value || ''
  exceptionReportForm.value.partNo = ''
  exceptionReportForm.value.sourceLineId = ''
  exceptionReportForm.value.sourceLineName = ''
  if (exceptionReportForm.value.moldNo) await reloadExceptionPartsByMold()
  await loadExceptionSourceLines(false)
}

async function reloadExceptionMoldsByProject() {
  try {
    const response = await exceptionApi.listMolds({ pageNum: 1, pageSize: 1000, projectNo: exceptionReportForm.value.projectNo })
    const rows = exceptionResponseRows(response)
    if (rows.length) exceptionMolds.value = rows
  } catch {
    // Keep existing mold candidates when scoped query is unavailable.
  }
}

async function reloadExceptionPartsByMold() {
  try {
    const response = await exceptionApi.listParts({ pageNum: 1, pageSize: 1000, moldNo: exceptionReportForm.value.moldNo })
    exceptionParts.value = exceptionResponseRows(response)
  } catch {
    // Keep existing part candidates when scoped query is unavailable.
  }
}

async function changeExceptionPart(event) {
  if (!exceptionReportForm.value.workId) {
    exceptionReportForm.value.partNo = ''
    return
  }
  const option = exceptionPartOptions.value[Number(event?.detail?.value || 0)]
  exceptionReportForm.value.partNo = option?.value || ''
  exceptionReportForm.value.sourceLineId = ''
  exceptionReportForm.value.sourceLineName = ''
  applyExceptionQuantityFallback(option?.row || {})
  await loadExceptionSourceLines(true, option?.row || {})
}

async function changeExceptionWorkOrder(event) {
  const index = Number(event?.detail?.value || 0)
  const option = exceptionWorkOrderOptions.value[index]
  const row = option?.row || {}
  exceptionReportForm.value.workId = option?.value || ''
  exceptionReportForm.value.relatedDocType = exceptionReportForm.value.workId ? 'work_order' : exceptionReportForm.value.relatedDocType
  exceptionReportForm.value.relatedDocNo = exceptionReportForm.value.workId || ''
  exceptionReportForm.value.relatedDocId = firstText(row.id, row.workOrderId, row.work_order_id) || undefined
  exceptionReportForm.value.moldNo = firstText(row.moldNo, row.mold_no, exceptionReportForm.value.moldNo)
  exceptionReportForm.value.partNo = firstText(exceptionWorkOrderPartValue(row), exceptionReportForm.value.partNo)
  exceptionReportForm.value.projectNo = firstText(row.projectNo, row.project_no, exceptionReportForm.value.projectNo)
  exceptionReportForm.value.sourceLineId = ''
  exceptionReportForm.value.sourceLineName = ''
  exceptionReportForm.value.affectedQty = ''
  if (exceptionReportForm.value.moldNo) await reloadExceptionPartsByMold()
  await loadExceptionSourceLines(true, row)
}

async function changeExceptionRelatedDoc(event) {
  const option = exceptionRelatedDocOptions.value[Number(event?.detail?.value || 0)]
  exceptionReportForm.value.relatedDocNo = option?.value || ''
  exceptionReportForm.value.relatedDocId = firstText(option?.row?.id, option?.row?.docId, option?.row?.doc_id) || undefined
  exceptionReportForm.value.sourceLineId = ''
  exceptionReportForm.value.sourceLineName = ''
  exceptionReportForm.value.affectedQty = ''
  if (exceptionReportForm.value.relatedDocType === 'work_order') {
    const workIndex = exceptionWorkOrderOptions.value.findIndex((item) => item.value === option?.value)
    await changeExceptionWorkOrder({ detail: { value: workIndex >= 0 ? workIndex : 0 } })
    return
  }
  const row = option?.row || {}
  exceptionReportForm.value.projectNo = firstText(row.projectNo, row.project_no, exceptionReportForm.value.projectNo)
  exceptionReportForm.value.moldNo = firstText(row.moldNo, row.mold_no, exceptionReportForm.value.moldNo)
  exceptionReportForm.value.partNo = firstText(row.partNo, row.part_no, row.materialNo, row.material_no, exceptionReportForm.value.partNo)
  await loadExceptionSourceLines(true, row)
}

function changeExceptionSourceLine(event) {
  const option = exceptionSourceLineOptions.value[Number(event?.detail?.value || 0)]
  applyExceptionSourceLine(option)
}

function changeExceptionResource(event) {
  const option = exceptionResourceOptions.value[Number(event?.detail?.value || 0)]
  exceptionReportForm.value.affectedResource = option?.value || ''
}

function changeExceptionDept(event) {
  const option = exceptionDeptOptions.value[Number(event?.detail?.value || 0)]
  exceptionReportForm.value.ownerDept = option?.value || ''
  exceptionReportForm.value.ownerUser = ''
  loadExceptionUsersByDept(exceptionReportForm.value.ownerDept)
}

function changeExceptionUser(event) {
  const option = exceptionUserOptions.value[Number(event?.detail?.value || 0)]
  exceptionReportForm.value.ownerUser = option?.value || ''
}

function exceptionDecisionIndex(value) {
  const index = exceptionDecisionOptions.findIndex((item) => Number(item.value) === Number(value))
  return Math.max(0, index)
}

function exceptionDecisionLabel(value) {
  return exceptionDecisionOptions[exceptionDecisionIndex(value)]?.text || '否'
}

function changeExceptionDecision(key, event) {
  const option = exceptionDecisionOptions[Number(event?.detail?.value || 0)] || exceptionDecisionOptions[0]
  exceptionReportForm.value[key] = option.value
}

function stepExceptionHours(delta) {
  exceptionReportForm.value.estHours = Math.max(0, Math.round((numberValue(exceptionReportForm.value.estHours) + delta) * 10) / 10)
}

async function loadExceptionSourceLines(autoPick = true, fallbackRow = {}) {
  const form = exceptionReportForm.value
  const relatedDocType = firstText(form.relatedDocType)
  const relatedDocNo = firstText(form.relatedDocNo, form.workId)
  if (!relatedDocType || !relatedDocNo || relatedDocType === 'manual_record') {
    exceptionSourceLines.value = []
    if (autoPick) applyExceptionQuantityFallback(fallbackRow)
    return []
  }
  try {
    const response = await exceptionApi.listSourceLines({
      sourceType: form.stage || undefined,
      sourceModule: form.sourceModule || undefined,
      relatedDocType,
      relatedDocNo,
      moldNo: form.moldNo || undefined,
      partNo: form.partNo || undefined,
    })
    exceptionSourceLines.value = exceptionResponseRows(response)
      .map(normalizeExceptionSourceLine)
      .filter((row) => exceptionSourceLineValue(row) && exceptionSourceLineLabelText(row))
    if (autoPick) {
      const current = exceptionSourceLines.value.find((row) => exceptionSourceLineValue(row) === form.sourceLineId)
      const matched = current || findAutoExceptionSourceLine(fallbackRow)
      if (matched) applyExceptionSourceLine({ row: matched, value: exceptionSourceLineValue(matched), text: exceptionSourceLineLabelText(matched) })
      else applyExceptionQuantityFallback(fallbackRow)
    }
    return exceptionSourceLines.value
  } catch {
    exceptionSourceLines.value = []
    if (autoPick) applyExceptionQuantityFallback(fallbackRow)
    return []
  }
}

function findAutoExceptionSourceLine(fallbackRow = {}) {
  const partNo = firstText(exceptionReportForm.value.partNo, exceptionWorkOrderPartValue(fallbackRow))
  const docNo = firstText(exceptionReportForm.value.relatedDocNo, exceptionReportForm.value.workId)
  const rows = exceptionSourceLines.value
  return rows.find((row) => {
    const rowPart = firstText(row.partNo, row.part_no)
    const rowDoc = firstText(row.docNo, row.doc_no, row.relatedDocNo, row.related_doc_no, row.orderNo, row.order_no, row.workOrderNo, row.work_order_no, row.workId, row.work_id, row.gongdanId, row.gongdan_id)
    return (!partNo || rowPart === partNo) && (!docNo || !rowDoc || rowDoc === docNo)
  }) || (rows.length === 1 ? rows[0] : null)
}

function applyExceptionSourceLine(option = {}) {
  const row = option?.row || {}
  exceptionReportForm.value.sourceLineId = option?.value || ''
  exceptionReportForm.value.sourceLineName = option?.text || ''
  exceptionReportForm.value.relatedDocId = firstText(row.docId, row.doc_id, exceptionReportForm.value.relatedDocId) || undefined
  exceptionReportForm.value.projectNo = firstText(row.projectNo, row.project_no, exceptionReportForm.value.projectNo)
  exceptionReportForm.value.partNo = firstText(row.partNo, row.part_no, exceptionReportForm.value.partNo)
  exceptionReportForm.value.moldNo = firstText(row.moldNo, row.mold_no, exceptionReportForm.value.moldNo)
  exceptionReportForm.value.affectedQty = firstText(row.qty, exceptionQuantityValue(row), exceptionReportForm.value.affectedQty)
  exceptionReportForm.value.unit = firstText(row.unit, row.uom, exceptionReportForm.value.unit)
}

function applyExceptionQuantityFallback(row = {}) {
  const workId = firstText(exceptionReportForm.value.workId, exceptionWorkOrderValue(row))
  const qty = exceptionQuantityValue(row) || (workId ? '1' : '')
  if (qty) exceptionReportForm.value.affectedQty = qty
}

function buildExceptionReportPayload() {
  const form = exceptionReportForm.value
  const payload = {
    sourceType: form.stage || 'manual',
    sourceModule: form.sourceModule || undefined,
    type: form.type,
    level: form.level || 'normal',
    handleType: form.handleType || 'manual_followup',
    relatedDocType: form.relatedDocType || (form.workId ? 'work_order' : 'manual_record'),
    relatedDocNo: firstText(form.relatedDocNo, form.workId) || undefined,
    relatedDocId: form.relatedDocId || undefined,
    relatedDocLineId: form.sourceLineId || undefined,
    projectNo: form.projectNo || undefined,
    moldNo: form.moldNo || undefined,
    drawingVersion: form.drawingVersion || undefined,
    workId: form.workId || undefined,
    partNo: form.partNo || undefined,
    partId: form.partNo || undefined,
    objectType: form.partNo ? 'part' : undefined,
    objectNo: form.partNo || undefined,
    affectedResource: form.affectedResource || undefined,
    affectedQty: form.affectedQty !== '' ? Number(form.affectedQty) : undefined,
    unit: form.unit || '件',
    description: form.description,
    ownerDept: form.ownerDept || undefined,
    ownerUser: form.ownerUser || undefined,
    estHours: Number(form.estHours) || undefined,
    needRepair: Number(form.needRepair) || 0,
    needRemold: Number(form.needRemold) || 0,
    needPlan: Number(form.needPlan) || 0,
  }
  Object.keys(payload).forEach((key) => {
    if (payload[key] === undefined || payload[key] === null || payload[key] === '') delete payload[key]
  })
  return payload
}

async function submitExceptionReport() {
  exceptionReportError.value = ''
  exceptionReportNotice.value = ''
  const payload = buildExceptionReportPayload()
  if (!payload.type) {
    exceptionReportError.value = '请选择异常类型'
    return
  }
  if (!payload.description) {
    exceptionReportError.value = '请填写异常描述'
    return
  }
  exceptionReportSubmitting.value = true
  try {
    const response = await exceptionApi.report(payload)
    exceptionReportNotice.value = response?.msg || response?.message || '异常已上报成功'
    uni.showToast({ title: '异常已上报', icon: 'none' })
    exceptionReportDialog.value?.close?.()
    exceptionReportForm.value = createExceptionReportForm()
  } catch (error) {
    exceptionReportError.value = error?.message || '异常上报失败'
  } finally {
    exceptionReportSubmitting.value = false
  }
}

async function loadRouteAdjustWorkOrders() {
  routeAdjustLoading.value = true
  routeAdjustError.value = ''
  routeAdjustNotice.value = ''
  try {
    const response = await routeAdjustmentApi.workOrders({
      page: routeAdjustPage.value,
      page_size: routeAdjustPageSize.value,
      q: routeAdjustSearch.value.trim(),
    })
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '加载工单列表失败')
    const data = response.data || {}
    routeAdjustNeedsInit.value = Boolean(data.needs_init)
    const rows = normalizeList(data.rows || data.items || data)
    routeAdjustTotal.value = Number(data.total || data.count || rows.length || 0)
    routeAdjustWorkOrders.value = rows
    if (routeAdjustSelectedWorkId.value && !rows.some((row) => routeWorkId(row) === routeAdjustSelectedWorkId.value)) {
      routeAdjustSelectedWorkId.value = ''
      routeAdjustSelectedOrderId.value = ''
      routeAdjustDetail.value = null
      routeAdjustHistoryRows.value = []
    }
    if (!routeAdjustSelectedWorkId.value && rows.length && !routeAdjustNeedsInit.value) {
      await selectRouteAdjustWorkOrder(rows[0])
    }
  } catch (error) {
    routeAdjustWorkOrders.value = []
    routeAdjustTotal.value = 0
    routeAdjustError.value = error?.message || '加载工单列表失败'
  } finally {
    routeAdjustLoading.value = false
  }
}

async function searchRouteAdjustWorkOrders() {
  routeAdjustPage.value = 1
  routeAdjustSelectedWorkId.value = ''
  routeAdjustSelectedOrderId.value = ''
  routeAdjustDetail.value = null
  routeAdjustHistoryRows.value = []
  routeAdjustPreview.value = null
  await loadRouteAdjustWorkOrders()
}

async function changeRouteAdjustPage(delta) {
  const nextPage = Math.min(Math.max(routeAdjustPage.value + delta, 1), routeAdjustPageCount.value)
  if (nextPage === routeAdjustPage.value) return
  routeAdjustPage.value = nextPage
  routeAdjustSelectedWorkId.value = ''
  routeAdjustSelectedOrderId.value = ''
  routeAdjustDetail.value = null
  routeAdjustHistoryRows.value = []
  routeAdjustPreview.value = null
  await loadRouteAdjustWorkOrders()
}

async function initializeRouteAdjust() {
  routeAdjustInitLoading.value = true
  routeAdjustError.value = ''
  try {
    const response = await routeAdjustmentApi.init({ batch_size: 200 })
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '初始化路线失败')
    routeAdjustNotice.value = response.data?.message || '初始化完成'
    routeAdjustPage.value = 1
    await loadRouteAdjustWorkOrders()
  } catch (error) {
    routeAdjustError.value = error?.message || '初始化路线失败'
  } finally {
    routeAdjustInitLoading.value = false
  }
}

async function selectRouteAdjustWorkOrder(row = {}) {
  const workId = routeWorkId(row)
  if (!workId) return
  routeAdjustSelectedWorkId.value = workId
  routeAdjustSelectedOrderId.value = routeOrderId(row)
  routeAdjustPreview.value = null
  await refreshRouteAdjustDetail()
  await loadRouteAdjustHistory()
}

async function refreshRouteAdjustDetail() {
  if (!routeAdjustSelectedWorkId.value) return
  routeAdjustDetailLoading.value = true
  routeAdjustError.value = ''
  try {
    const response = await routeAdjustmentApi.detail({
      work_id: routeAdjustSelectedWorkId.value,
      order_id: routeAdjustSelectedOrderId.value || undefined,
    })
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '加载工艺路线失败')
    routeAdjustDetail.value = response.data || null
    routeAdjustHistoryRows.value = normalizeList(response.data?.history)
    resetRouteAdjustForm()
  } catch (error) {
    routeAdjustDetail.value = null
    routeAdjustHistoryRows.value = []
    routeAdjustError.value = error?.message || '加载工艺路线失败'
  } finally {
    routeAdjustDetailLoading.value = false
  }
}

async function loadRouteAdjustHistory() {
  if (!routeAdjustSelectedWorkId.value) {
    routeAdjustHistoryRows.value = []
    return
  }
  routeAdjustHistoryLoading.value = true
  try {
    const response = await routeAdjustmentApi.history({ work_id: routeAdjustSelectedWorkId.value })
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '加载调整历史失败')
    routeAdjustHistoryRows.value = normalizeList(response.data?.rows || response.data?.items || response.data)
  } catch (error) {
    routeAdjustError.value = error?.message || '加载调整历史失败'
  } finally {
    routeAdjustHistoryLoading.value = false
  }
}

async function clearRouteAdjustHistory() {
  if (!routeAdjustSelectedWorkId.value || !routeAdjustHistoryRows.value.length || routeAdjustHistoryClearing.value) return
  uni.showModal({
    title: '确认清空当前工单历史？',
    content: '这只会清空历史记录，不会撤销已经应用的工艺路线调整。',
    confirmText: '确认清空',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      routeAdjustHistoryClearing.value = true
      routeAdjustError.value = ''
      routeAdjustNotice.value = ''
      try {
        const response = await routeAdjustmentApi.deleteHistory({
          work_id: routeAdjustSelectedWorkId.value,
        })
        if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '清空调整历史失败')
        routeAdjustHistoryRows.value = normalizeList(response.data?.rows || response.data?.items || [])
        routeAdjustNotice.value = `已清空 ${numberValue(response.data?.deleted_count)} 条调整历史`
        await loadRouteAdjustWorkOrders()
      } catch (error) {
        routeAdjustError.value = error?.message || '清空调整历史失败'
      } finally {
        routeAdjustHistoryClearing.value = false
      }
    },
  })
}

async function previewRouteAdjust() {
  routeAdjustPreviewLoading.value = true
  routeAdjustError.value = ''
  try {
    const response = await routeAdjustmentApi.preview(buildRouteAdjustPayload(false))
    routeAdjustPreview.value = normalizeRouteAdjustPreview(response.data || {})
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '预览调整失败')
    if (routeAdjustPreview.value.errors.length) routeAdjustError.value = firstText(routeAdjustPreview.value.errors[0]?.message, '预览存在错误')
  } catch (error) {
    routeAdjustPreview.value = null
    routeAdjustError.value = error?.message || '预览调整失败'
  } finally {
    routeAdjustPreviewLoading.value = false
  }
}

async function applyRouteAdjust() {
  let payload
  try {
    payload = buildRouteAdjustPayload(true)
  } catch (error) {
    routeAdjustError.value = error?.message || '请完善调整信息'
    return
  }
  if (!routeAdjustPreview.value?.success) {
    await previewRouteAdjust()
    if (!routeAdjustPreview.value?.success) return
  }
  uni.showModal({
    title: '确认应用调整',
    content: '将直接改写工艺路线、资源和排程相关数据，确认继续？',
    confirmText: '应用',
    success: async (res) => {
      if (!res.confirm) return
      routeAdjustApplyLoading.value = true
      routeAdjustError.value = ''
      try {
        const response = await routeAdjustmentApi.apply(payload)
        if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '应用调整失败')
        const successMessage = describeRouteAdjustApplyMessage(response.data || {}, payload.actions?.[0] || {})
        routeAdjustNotice.value = successMessage
        uni.showToast({ title: successMessage, icon: 'none' })
        routeAdjustDetail.value = response.data?.detail || routeAdjustDetail.value
        routeAdjustHistoryRows.value = normalizeList(response.data?.detail?.history || routeAdjustHistoryRows.value)
        routeAdjustPreview.value = null
        resetRouteAdjustForm()
        await loadRouteAdjustWorkOrders()
        await loadRouteAdjustHistory()
      } catch (error) {
        routeAdjustError.value = error?.message || '应用调整失败'
        uni.showToast({ title: routeAdjustError.value, icon: 'none' })
      } finally {
        routeAdjustApplyLoading.value = false
      }
    },
  })
}

function changeMachineDateFrom(event) {
  refreshMachineNowTime()
  resetMachineTimelineScroll()
  machineDateFrom.value = event?.detail?.value || machineDateFrom.value
  if (machineDateTo.value < machineDateFrom.value) machineDateTo.value = machineDateFrom.value
  machinePage.value = 1
  reloadMachineSchedule()
}

function changeMachineDateTo(event) {
  refreshMachineNowTime()
  resetMachineTimelineScroll()
  machineDateTo.value = event?.detail?.value || machineDateTo.value
  if (machineDateFrom.value > machineDateTo.value) machineDateFrom.value = machineDateTo.value
  machinePage.value = 1
  reloadMachineSchedule()
}

function changeMachineScale(value) {
  if (machineScale.value === value) return
  machineScale.value = value
  resetMachineTimelineScroll()
}

async function reloadMachineSchedule(resetPage = false) {
  refreshMachineNowTime()
  resetMachineTimelineScroll()
  if (resetPage) machinePage.value = 1
  machineLoading.value = true
  machineError.value = ''
  try {
    const focusedOrder = firstText(machineFocusedContext.value.order)
    const focusedResource = firstText(machineFocusedContext.value.resource)
    const res = await machineScheduleApi.list({
      from: machineDateFrom.value,
      to: machineDateTo.value,
      search: machineSearch.value.trim() || undefined,
      resource: focusedResource || undefined,
      order: focusedOrder || undefined,
      page: focusedOrder ? 1 : machinePage.value,
      page_size: focusedOrder ? Math.max(machinePageSize.value, 50) : machinePageSize.value
    })
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.msg || '加载机台排程失败')
    const data = res.data || {}
    const rows = normalizeList(data.machines || data.resources || data.rows || data.items || data).map(record).filter(Boolean)
    machineLoadSummary.value = record(data.summary) || record(data.load) || record(data.loadSummary) || record(data.load_summary) || data || {}
    machineRows.value = rows.map((machine) => ({
      ...machine,
      tasks: normalizeList(machine.tasks || machine.items || machine.assignments || machine.schedules || machine.taskList || machine.task_list).map(record).filter(Boolean)
    }))
    if (focusedOrder) {
      machineRows.value = machineRows.value.map((machine) => ({
        ...machine,
        tasks: normalizeList(machine.tasks).map(record).filter(Boolean).filter((task) => machineTaskOrder(task) === focusedOrder)
      })).filter((machine) => normalizeList(machine.tasks).length)
    }
    machineTotal.value = Number(data.total || data.count || rows.length || 0)
    if (focusedOrder) machineTotal.value = machineRows.value.length
    machineWindowDays.value = Number(data.window_days || data.windowDays || machineWindowDays.value || 1)
    if (data.error && !rows.length) machineError.value = firstText(data.error, data.message)
  } catch (error) {
    machineRows.value = []
    machineTotal.value = 0
    machineLoadSummary.value = {}
    machineError.value = error?.message || '加载机台排程失败'
  } finally {
    machineLoading.value = false
  }
}

function changeMachinePage(page) {
  const nextPage = Math.min(Math.max(Number(page) || 1, 1), machinePageTotal.value)
  if (nextPage === machinePage.value || machineLoading.value) return
  machinePage.value = nextPage
  reloadMachineSchedule()
}

function changeMachinePageSize(event) {
  const nextSize = machinePageSizeOptions[Number(event?.detail?.value)] || machinePageSize.value
  if (nextSize === machinePageSize.value) return
  machinePageSize.value = nextSize
  machinePage.value = 1
  reloadMachineSchedule()
}

function focusMachineTask(task = {}) {
  activeMachineTaskKey.value = task.key || ''
  machineTimelineScrollLeft.value = Math.max(machineTaskBarLeft(task) - 120, 0)
}

function machineTaskOrder(task = {}) {
  return firstText(task.orderCode, task.workOrder, task.work_order, task.work_order_no, task.workOrderNo, task.gongdan_id, task.order_id, task.orderNo, task.order_no, task.order)
}

function machineTimelineTaskLabel(task = {}) {
  const item = firstText(task.item, task.partNo, task.part_no, task.partName, task.part_name)
  if (item) return shortMachineTaskName(item)
  return '-'
}

function machineResourceName(machine = {}, task = {}) {
  return firstText(machine.name, machine.machineName, machine.machine_name, machine.resource, task.resource)
}

function machineTaskMatchesContext(task = {}, context = {}) {
  const order = firstText(context.order)
  if (!order) return true
  return machineTaskOrder(task) === order
}

function buildMachineFocusedRows(rows = [], context = {}) {
  const resource = firstText(context.resource)
  return normalizeList(rows).map(record).filter(Boolean).map((machine) => {
    const machineName = machineResourceName(machine)
    if (resource && machineName !== resource) return null
    const tasks = normalizeList(machine.tasks || machine.items || machine.assignments || machine.schedules || machine.taskList || machine.task_list).map(record).filter(Boolean)
      .filter((task) => machineTaskMatchesContext(task, context))
    return tasks.length ? { ...machine, tasks } : null
  }).filter(Boolean)
}

async function focusMachineTaskContext(machine = {}, task = {}) {
  focusMachineTask(task)
  if (!machineFocusSnapshot.value) {
    machineFocusSnapshot.value = {
      search: machineSearch.value,
      dateFrom: machineDateFrom.value,
      dateTo: machineDateTo.value,
      page: machinePage.value,
      pageSize: machinePageSize.value,
      context: { ...machineFocusedContext.value },
      collapsedKeys: [...machineCollapsedKeys.value],
      rows: normalizeList(machineRows.value),
      total: machineTotal.value,
      windowDays: machineWindowDays.value,
      loadSummary: record(machineLoadSummary.value)
    }
  }
  const context = {
    resource: machineResourceName(machine, task),
    order: machineTaskOrder(task),
    part: firstText(task.item, task.itemText),
    process: firstText(task.process_type, task.processText)
  }
  machineFocusedContext.value = context
  machinePage.value = 1
  machineCollapsedKeys.value = []
  const sourceRows = machineFocusSnapshot.value?.rows || machineRows.value
  const focusedRows = buildMachineFocusedRows(sourceRows, context)
  machineRows.value = focusedRows.length ? focusedRows : [{ ...machine, tasks: [task] }]
  machineTotal.value = machineRows.value.length
  nextTick(() => {
    const focusedTask = machineScheduleRows.value.flatMap((row) => row.tasks).find((row) => {
      return row.key === task.key || (machineFocusedContext.value.order && machineTaskOrder(row) === machineFocusedContext.value.order)
    })
    focusMachineTask(focusedTask || task)
  })
}

function returnMachineTaskContext() {
  const snapshot = machineFocusSnapshot.value
  if (!snapshot) return
  machineFocusSnapshot.value = null
  machineFocusedContext.value = snapshot.context || {}
  machineSearch.value = snapshot.search || ''
  machineDateFrom.value = snapshot.dateFrom || todayDateText()
  machineDateTo.value = snapshot.dateTo || machineDateFrom.value
  machinePage.value = Number(snapshot.page) || 1
  machinePageSize.value = Number(snapshot.pageSize) || machinePageSize.value
  machineCollapsedKeys.value = normalizeList(snapshot.collapsedKeys)
  machineRows.value = normalizeList(snapshot.rows)
  machineTotal.value = Number(snapshot.total) || machineRows.value.length
  machineWindowDays.value = Number(snapshot.windowDays) || machineWindowDays.value
  machineLoadSummary.value = record(snapshot.loadSummary) || {}
  activeMachineTaskKey.value = ''
  machineTimelineScrollLeft.value = 0
}

function clearMachineTaskContext() {
  if (machineFocusSnapshot.value) {
    returnMachineTaskContext()
    return
  }
  machineFocusedContext.value = {}
  activeMachineTaskKey.value = ''
  machineTimelineScrollLeft.value = 0
}

async function openMachineTaskDetail(machine = {}, task = {}) {
  focusMachineTask(task)
  machineDetailFallbackMachine.value = machine || {}
  machineDetailFallbackTask.value = {
    ...task,
    item: firstText(task.item, task.itemText),
    process_type: firstText(task.process_type, task.processCode, task.processText),
    moldCode: task.moldCode,
    projectCode: task.projectCode,
    gongdan_id: firstText(task.gongdan_id, task.orderCode, task.workOrder, task.work_order, task.order_id),
    quantity: firstText(task.quantity, task.qty, task.count),
    hours: firstText(task.hours, task.visible_hours, task.duration),
    resource: firstText(task.resource, machine.name),
    startdate: firstText(task.startdate, task.startText),
    enddate: firstText(task.enddate, task.endText)
  }
  machineDetailData.value = {
    part: {
      item: firstText(task.item, task.itemText),
      mold_code: task.moldCode,
      project_code: task.projectCode
    },
    current_task: machineDetailFallbackTask.value,
    resources: [],
    operations: []
  }
  machineDetailDialog.value?.open?.()
  machineDetailLoading.value = true
  try {
    const response = await machineScheduleApi.detail({
      reference: firstText(task.reference, task.operationplan_reference, task.operationPlanReference),
      item: firstText(task.item, task.itemText, task.partNo, task.part_no),
      resource: firstText(machine.name, task.resource)
    })
    if (response?.code === API_CODE_SUCCESS || response?.code === 200) {
      const data = response.data || {}
      if (!data.error) machineDetailData.value = data
      else uni.showToast({ title: firstText(data.error, data.message, '加载详情失败'), icon: 'none' })
    } else {
      uni.showToast({ title: response?.msg || '加载详情失败', icon: 'none' })
    }
  } catch (error) {
    uni.showToast({ title: error?.message || '加载详情失败', icon: 'none' })
  } finally {
    machineDetailLoading.value = false
  }
}

function closeMachineTaskDetail() {
  machineDetailDialog.value?.close?.()
}

function toggleMachineGroup(key) {
  const textKey = firstText(key)
  machineCollapsedKeys.value = machineCollapsedKeys.value.map((item) => firstText(item)).includes(textKey)
    ? machineCollapsedKeys.value.filter((item) => firstText(item) !== textKey)
    : [...machineCollapsedKeys.value, textKey]
}

function toggleAllMachineGroups() {
  if (machineAllExpanded.value) {
    machineCollapsedKeys.value = machineScheduleRows.value.map((machine) => machine.key)
  } else {
    machineCollapsedKeys.value = []
  }
}

function parseMachineTime(value) {
  if (!value) return 0
  const raw = String(value)
  let time = new Date(raw).getTime()
  if (!Number.isFinite(time)) {
    time = new Date(raw.replace(/-/g, '/').replace('T', ' ')).getTime()
  }
  return Number.isFinite(time) ? time : 0
}

function alignMachineRangeStart(time) {
  const date = new Date(time)
  date.setMinutes(0, 0, 0)
  if (machineScale.value === 'day') date.setHours(0)
  else if (machineScale.value === 'half') date.setHours(date.getHours() < 12 ? 0 : 12)
  else date.setHours(Math.floor(date.getHours() / 4) * 4)
  return date.getTime()
}

function alignMachineRangeEnd(time) {
  const start = alignMachineRangeStart(time)
  return start >= time ? start : start + machineTickStep.value
}

function alignMachineTick(min) {
  const date = new Date(min)
  date.setMinutes(0, 0, 0)
  if (machineScale.value === 'day') date.setHours(0)
  else if (machineScale.value === 'half') date.setHours(date.getHours() < 12 ? 0 : 12)
  else date.setHours(Math.floor(date.getHours() / 4) * 4)
  const value = date.getTime()
  return value >= min ? value : value + machineTickStep.value
}

function machineTimeToX(time) {
  const { min, max } = machineTimeRange.value
  const span = Math.max(max - min, 1)
  return Math.max(0, Math.round(((time - min) / span) * machineTimelineTrackWidth.value))
}

function machineTaskBarLeft(task = {}) {
  const start = parseMachineTime(task.startText)
  if (!start) return 0
  return Math.max(0, Math.min(machineTimeToX(Math.max(start, machineTimeRange.value.min)), machineTimelineTrackWidth.value))
}

function machineTaskBarWidth(task = {}) {
  const start = parseMachineTime(task.startText)
  const end = parseMachineTime(task.endText)
  if (!start || !end || end <= start) return 0
  const { min, max } = machineTimeRange.value
  if (end < min || start > max) return 0
  const safeStart = Math.max(start, min)
  const safeEnd = Math.min(end, max)
  if (safeEnd <= safeStart) return 0
  return Math.max(machineTimeToX(safeEnd) - machineTimeToX(safeStart), 14)
}

function machineTaskDurationWidth(start = 0, end = 0) {
  const { min, max } = machineTimeRange.value
  const span = Math.max(max - min, 1)
  return Math.max(Math.round(((end - start) / span) * machineTimelineTrackWidth.value), 14)
}

function machineTaskCrossesRangeStart(task = {}) {
  const start = parseMachineTime(task.startText)
  const end = parseMachineTime(task.endText)
  const { min } = machineTimeRange.value
  return Boolean(start && end && start < min && end > min)
}

function machineTaskBarTotalWidth(task = {}) {
  const start = parseMachineTime(task.startText)
  const end = parseMachineTime(task.endText)
  if (!start || !end || end <= start) return 0
  const { min, max } = machineTimeRange.value
  if (end < min || start > max) return 0
  if (machineTaskCrossesRangeStart(task)) {
    return Math.min(machineTaskDurationWidth(start, end), machineTimelineTrackWidth.value)
  }
  return machineTaskBarWidth(task)
}

function machineTaskBarStyle(task) {
  const background = machineTaskBarColor(task)
  return {
    left: `${machineTaskBarLeft(task)}rpx`,
    width: `${Math.min(machineTaskBarWidth(task), machineTimelineTrackWidth.value - machineTaskBarLeft(task))}rpx`,
    background,
    borderColor: background
  }
}

function machineTaskLabelStyle(task = {}) {
  return {
    left: `${machineTaskCrossesRangeStart(task) ? 0 : machineTaskBarLeft(task)}rpx`
  }
}

function machineTaskBarSegments(task = {}) {
  if (!machineTaskBarTotalWidth(task)) return []
  const start = parseMachineTime(task.startText)
  const end = parseMachineTime(task.endText)
  const { min } = machineTimeRange.value
  if (!machineTaskCrossesRangeStart(task)) {
    const width = machineTaskBarWidth(task)
    return [{
      key: 'current',
      className: '',
      style: machineTaskBarStyle(task),
      showText: width > 90
    }]
  }
  const totalWidth = machineTaskBarTotalWidth(task)
  const pastRatio = Math.max(0, Math.min((min - start) / Math.max(end - start, 1), 1))
  const pastWidth = Math.min(Math.max(Math.round(totalWidth * pastRatio), 16), Math.max(totalWidth - 14, 0))
  const currentWidth = Math.max(totalWidth - pastWidth, 14)
  return [
    {
      key: 'past',
      className: 'past',
      style: {
        left: '0rpx',
        width: `${pastWidth}rpx`,
        background: machineTaskPastBarColor(task),
        borderColor: machineTaskPastBarColor(task)
      },
      showText: false
    },
    {
      key: 'current',
      className: 'current-slice',
      style: {
        left: `${pastWidth}rpx`,
        width: `${currentWidth}rpx`,
        background: machineTaskBarColor(task),
        borderColor: machineTaskBarColor(task)
      },
      showText: totalWidth > 90 && currentWidth > 72
    }
  ]
}

function machineTaskBarColor(task = {}) {
  if (task.is_outsourced || task.isOutsourced) return '#cf1322'
  if (task.status_blocked || task.blocked) return '#ff4d4f'
  const code = normalizeMachineProcessCode(firstText(
    task.processCode,
    task.process_type,
    task.processType,
    task.operationCode,
    task.operation_code,
    task.operationType,
    task.operation_type,
    task.processText,
    task.operationName,
    task.operation_name,
    task.processName,
    task.process_name
  ))
  return MACHINE_PROCESS_COLOR_MAP[code] || '#1677ff'
}

function machineTaskPastBarColor(task = {}) {
  const color = machineTaskBarColor(task)
  const lightMap = {
    '#1677ff': '#e8f1ff',
    '#2f54eb': '#edf1ff',
    '#4096ff': '#edf6ff',
    '#8c8c8c': '#f3f4f6',
    '#597ef7': '#eef2ff',
    '#52c41a': '#ecfdf3',
    '#73d13d': '#f0fdf4',
    '#389e0d': '#eaf7e5',
    '#95de64': '#f4fde8',
    '#b7eb8f': '#f7fee7',
    '#d9f7be': '#f7fee7',
    '#cf1322': '#fff1f0',
    '#a8071a': '#fff1f0',
    '#ff4d4f': '#fff1f0',
    '#ff7875': '#fff2f0',
    '#13c2c2': '#e6fffb',
    '#faad14': '#fff7e6',
    '#ffc53d': '#fffbe6',
    '#fa8c16': '#fff7e6',
    '#722ed1': '#f9f0ff',
    '#9254de': '#f9f0ff',
    '#bfbfbf': '#f5f5f5',
    '#d48806': '#fff7e6',
    '#eb2f96': '#fff0f6'
  }
  return lightMap[color] || '#e8f1ff'
}

function normalizeMachineProcessCode(value) {
  const text = firstText(value).trim()
  if (!text) return ''
  const upper = text.toUpperCase()
  if (MACHINE_PROCESS_COLOR_MAP[upper]) return upper
  if (/CNC\s*开粗|开粗/.test(text)) return 'S'
  if (/CNC\s*钻孔|钻孔|钻/.test(text)) return 'Z'
  if (/CNC\s*精铣|精铣/.test(text)) return 'SS'
  if (/大水磨|水磨/.test(text)) return 'M'
  if (/快丝|线切割/.test(text)) return 'WC'
  if (/中丝/.test(text)) return 'WZ'
  if (/电火花|火花机/.test(text)) return 'EDM'
  if (/热处理/.test(text)) return 'PTR'
  if (/车床/.test(text)) return 'CK'
  if (/质检|检验/.test(text)) return 'QC'
  return upper
}

function machineNowLineLeft() {
  const crossingTask = machineRangeStartCrossingTask.value
  if (crossingTask) {
    const start = parseMachineTime(crossingTask.startText)
    const end = parseMachineTime(crossingTask.endText)
    const { min } = machineTimeRange.value
    const totalWidth = machineTaskBarTotalWidth(crossingTask)
    const pastRatio = Math.max(0, Math.min((min - start) / Math.max(end - start, 1), 1))
    return Math.min(Math.max(Math.round(totalWidth * pastRatio), 16), Math.max(totalWidth - 14, 0))
  }
  return machineTimeToX(machineNowTime.value)
}

function machineCompactTaskTime(task = {}) {
  const start = formatTime(firstText(task.startdate, task.startText))
  const end = formatTime(firstText(task.enddate, task.endText))
  if (!start || !end) return shortMachineTaskName(task.itemText)
  const startTime = start.split(' ').pop()
  const endTime = end.split(' ').pop()
  return `${startTime}-${endTime}`
}

function machineTaskHours(machine = {}) {
  const total = normalizeList(machine.tasks).reduce((sum, task) => sum + (Number(firstText(task.hours, task.visible_hours, task.duration, task.workHours, task.work_hours)) || 0), 0)
  return Number.isFinite(total) ? total.toFixed(1) : '0.0'
}

function machineNumericValue(value, fallback = 0) {
  const text = firstText(value)
  if (!text) return fallback
  const number = Number(String(text).replace('%', '').trim())
  return Number.isFinite(number) ? number : fallback
}

function machineSelectedWindowDays() {
  const from = new Date(`${machineDateFrom.value}T00:00:00`).getTime()
  const to = new Date(`${machineDateTo.value}T00:00:00`).getTime()
  if (Number.isFinite(from) && Number.isFinite(to) && to >= from) {
    return Math.max(Math.floor((to - from) / 86400000) + 1, 1)
  }
  return Math.max(Number(machineWindowDays.value) || 1, 1)
}

function shortMachineTaskName(name) {
  const text = displayValue(name)
  const parts = text.split('-')
  return parts.length > 1 ? parts.slice(1).join('-') : text
}

function formatMachineHours(value) {
  const number = Number(value)
  return Number.isFinite(number) ? `${number.toFixed(1)}h` : ''
}

function machineStageLabel(value) {
  const code = firstText(value).toUpperCase()
  const map = {
    S: 'CNC开粗',
    SS: 'CNC精铣',
    SS_PIN: 'CNC精铣-拼料',
    Z: '钻床',
    X: '铣床',
    CM: '粗磨',
    JM: '精磨',
    M: '大水磨',
    PM: '拼磨',
    YM: '小磨床',
    MZ: '磨直角',
    PTR: '普通热处理',
    ZKR: '真空热处理',
    SL: '深冷热处理',
    CSL: '超深冷热处理',
    CK: '车床',
    WZ: '中丝',
    WC: '快丝',
    WE: '慢丝',
    DK: '雕刻',
    EDM: '放电加工',
    QC: '质检'
  }
  return map[code] || displayValue(value)
}

function machineStatusText(value) {
  const map = {
    pending: '待排',
    scheduled: '已排',
    running: '执行中',
    paused: '暂停',
    sendback: '已派回',
    completed: '完成',
    canceled: '已取消',
    proposed: '待排',
    approved: '已批',
    confirmed: '确认',
    closed: '关闭'
  }
  return map[firstText(value)] || displayValue(value, '待排')
}

function machineResourceStatus(machine = {}) {
  const raw = firstText(
    machine.machine_status,
    machine.machineStatus,
    machine.status_text,
    machine.statusText,
    machine.status,
    machine.resource_status,
    machine.resourceStatus,
    machine.state
  )
  const normalized = raw.toLowerCase()
  const blocked = Boolean(machine.status_blocked || machine.statusBlocked || machine.blocked || machine.disabled || /停用|维修|故障|异常|不可用|blocked|disabled|down|repair|maintenance|inactive/.test(normalized))
  if (blocked) {
    if (/维修|repair|maintenance/.test(normalized)) return { text: '维修', blocked: true }
    if (/故障|异常|down/.test(normalized)) return { text: '故障', blocked: true }
    return { text: '停用', blocked: true }
  }
  if (/在用|运行|启用|可用|active|available|running|enabled|normal/.test(normalized)) return { text: '在用', blocked: false }
  if (/空闲|idle/.test(normalized)) return { text: '空闲', blocked: false }
  return raw ? { text: displayValue(raw), blocked: false } : { text: '', blocked: false }
}

function formatDateLabel(value, pattern = 'MM/DD HH:mm') {
  const date = new Date(value)
  const time = date.getTime()
  if (!Number.isFinite(time)) return '-'
  const map = {
    YYYY: date.getFullYear(),
    MM: String(date.getMonth() + 1).padStart(2, '0'),
    DD: String(date.getDate()).padStart(2, '0'),
    HH: String(date.getHours()).padStart(2, '0'),
    mm: String(date.getMinutes()).padStart(2, '0')
  }
  return pattern.replace(/YYYY|MM|DD|HH|mm/g, (key) => map[key])
}
async function loadRoleQueue() {
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const res = await productionPlannerAiConversationApi.getRoleQueueSummary(undefined, { itemLimit: 100, forceRefresh: true, syncErpState: true })
    if (res.code !== API_CODE_SUCCESS) {
      roleQueueError.value = res.message || '加载生产计划待办失败'
      return
    }
    qualityDispatchTodos.value = []
    roleQueueSummary.value = res.data || {}
  } catch (error) {
    roleQueueError.value = error?.message || '排产待办读取失败'
  } finally {
    roleQueueLoading.value = false
  }
}
async function hydrateQualityTodoAttachments(rows = []) {
  const sourceRows = normalizeList(rows)
  if (!sourceRows.length) return []
  const nextRows = [...sourceRows]
  const targets = nextRows
    .map((row, index) => ({ row, index, repairOrderId: firstText(row.repairOrderId, row.repair_order_id) }))
    .filter(({ row, repairOrderId }) => repairOrderId && !qualityTodoAttachments(row).length)
    .slice(0, 12)
  if (!targets.length) return nextRows
  const contextRows = await Promise.all(targets.map(async ({ repairOrderId }) => {
    const res = await productionPlannerAiConversationApi.getQualityDispatchContext(repairOrderId)
    return res.code === API_CODE_SUCCESS ? (res.data || {}) : {}
  }))
  targets.forEach(({ index }, targetIndex) => {
    const context = contextRows[targetIndex] || {}
    nextRows[index] = {
      ...nextRows[index],
      ...context,
      repairOrderId: firstText(nextRows[index].repairOrderId, nextRows[index].repair_order_id, context.repairOrderId, context.repair_order_id),
      repairNo: firstText(nextRows[index].repairNo, nextRows[index].repair_no, context.repairNo, context.repair_no),
      attachments: firstText(nextRows[index].attachments, context.attachments, nextRows[index].evidenceFiles, context.evidenceFiles),
      attachmentCount: Number(firstText(nextRows[index].attachmentCount, nextRows[index].attachment_count, context.attachmentCount, context.attachment_count) || 0)
        || qualityTodoAttachments(context).length
        || qualityTodoAttachments(nextRows[index]).length
    }
  })
  return nextRows
}
async function loadProductionOrders() {
  orderLoading.value = true
  orderError.value = ''
  try {
    const aiRes = await productionPlannerAiConversationApi.listProductionOrders({ keyword: orderQuery.value || null })
    let rows = aiRes.code === API_CODE_SUCCESS ? normalizeList(aiRes.data) : []
    if (!rows.length) {
      const fallback = await orderSchedulingApi.orders({ search: orderQuery.value || null, keyword: orderQuery.value || null })
      if (fallback.code === API_CODE_SUCCESS) {
        const data = fallback.data || {}
        rows = normalizeList(data.orders || data.rows || data.items || data)
      }
    }
    orderRows.value = rows
  } catch (error) {
    orderError.value = error?.message || '排产工单中心读取失败'
  } finally {
    orderLoading.value = false
  }
}

async function loadPickerCandidates() {
  orderLoading.value = true
  orderError.value = ''
  const keyword = pickerSearch.value.trim()
  try {
    const [orderRes, scheduleRes] = await Promise.all([
      orderSchedulingApi.orders({
        search: keyword || null,
        keyword: keyword || null,
        page: 1,
        page_size: 500,
        pageSize: 500
      }),
      productionPlannerAiConversationApi.listProductionOrders({
        keyword: keyword || null,
        pageSize: 500
      })
    ])
    if (orderRes.code !== API_CODE_SUCCESS) throw new Error(orderRes.msg || '加载排产工单失败')
    const orderData = orderRes.data || {}
    pickerOrderRowsRaw.value = normalizeList(orderData.orders || orderData.rows || orderData.items || orderData).map(normalizePickerOrderRow)
    pickerScheduleRows.value = scheduleRes.code === API_CODE_SUCCESS ? normalizeList(scheduleRes.data) : []
  } catch (error) {
    orderError.value = error?.message || '加载选择候选失败'
  } finally {
    orderLoading.value = false
  }
}

function applyOrderQuery() {
  orderQuery.value = orderQueryDraft.value.trim()
  loadProductionOrders()
}
async function openTodo() {
  stopChatMessagePolling()
  currentMode.value = 'todo'
  composerInputFocused.value = false
  resetContentScroll()
  closeSessionDrawer()
  await loadRoleQueue()
}
async function openOrderCenter() {
  stopChatMessagePolling()
  currentMode.value = 'orderCenter'
  composerInputFocused.value = false
  resetContentScroll()
  closeSessionDrawer()
  await loadProductionOrders()
}
function startNewChat() {
  stopChatMessagePolling()
  currentMode.value = 'chat'
  composerInputFocused.value = false
  resetContentScroll()
  activeUploadViewToken.value = ''
  sessionId.value = ''
  messages.value = []
  inputText.value = ''
  selectedFile.value = null
  closeSessionDrawer()
}
async function openHistorySession(item) {
  openSessionMenuId.value = ''
  setPageNavigationTitle()
  currentMode.value = 'chat'
  composerInputFocused.value = false
  resetContentScroll()
  activeUploadViewToken.value = ''
  sessionId.value = item.sessionId
  closeSessionDrawer()
  loading.value = true
  try {
    const res = await productionPlannerAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载会话失败')
    applySessionState(extractState(res), { title: item.title })
    startChatMessagePolling(item.sessionId)
    setPageNavigationTitle()
  } catch (error) {
    toast.error(error?.message || '加载会话失败')
  } finally {
    loading.value = false
  }
}
async function deleteHistorySession(item) {
  openSessionMenuId.value = ''
  const res = await productionPlannerAiConversationApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS) return toast.error(res.message || '删除失败')
  localSessions.value = localSessions.value.filter((session) => session.sessionId !== item.sessionId)
  persistLocalSessions()
}
function sessionSortValue(value) {
  const timestamp = new Date(value || 0).getTime()
  return Number.isFinite(timestamp) ? timestamp : 0
}
function sortHistorySessions(items = []) {
  return [...items].sort((a, b) => {
    const pinnedDiff = sessionSortValue(b.pinnedAt) - sessionSortValue(a.pinnedAt)
    if (pinnedDiff) return pinnedDiff
    return sessionSortValue(b.updatedAt) - sessionSortValue(a.updatedAt)
  })
}
function isArchivedSession(item = {}) {
  const state = firstText(item.archiveState, item.archive_state, item.status, item.state?.status).toLowerCase()
  return state === 'archived' || state === 'archive' || state.includes('archived')
}
function sessionItemClass(item = {}) {
  return [
    'session-item',
    sessionId.value === item.sessionId && currentMode.value === 'chat' ? 'active' : '',
    item.pinnedAt ? 'pinned' : '',
    isArchivedSession(item) ? 'archived' : ''
  ].filter(Boolean).join(' ')
}
function toggleSessionMenu(id) {
  openSessionMenuId.value = openSessionMenuId.value === id ? '' : id
}
function persistLocalSessions() {
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value.filter(isVisibleHistorySession).slice(0, 50))
}
function updateLocalSession(sessionIdValue, patch = {}) {
  localSessions.value = localSessions.value.map((session) => {
    if (session.sessionId !== sessionIdValue) return session
    return normalizeSessionSummary({ ...session, ...patch })
  }).filter(isVisibleHistorySession)
  persistLocalSessions()
}
function togglePinSession(item) {
  const pinnedAt = item.pinnedAt ? '' : new Date().toISOString()
  updateLocalSession(item.sessionId, { pinnedAt })
  openSessionMenuId.value = ''
}
async function toggleArchiveSession(item) {
  const archived = !isArchivedSession(item)
  const res = await productionPlannerAiConversationApi.archiveSession(item.sessionId, archived)
  if (res.code !== API_CODE_SUCCESS) return toast.error(res.message || (archived ? '归档失败' : '取消归档失败'))
  updateLocalSession(item.sessionId, {
    archiveState: archived ? 'archived' : 'active',
    status: archived ? 'archived' : 'active',
    updatedAt: item.updatedAt || new Date().toISOString()
  })
  openSessionMenuId.value = ''
}
function openSessionDrawer() {
  sessionDrawer.value?.open?.()
}
function closeSessionDrawer() {
  openSessionMenuId.value = ''
  sessionDrawer.value?.close?.()
}
function loadLocalSessions() {
  const stored = uni.getStorageSync(LOCAL_SESSIONS_KEY)
  localSessions.value = Array.isArray(stored) ? stored.map(normalizeSessionSummary).filter(isVisibleHistorySession) : []
  persistLocalSessions()
  syncSidebarSummaries()
}
async function syncSidebarSummaries() {
  const res = await productionPlannerAiConversationApi.listSidebarSummaries()
  if (res.code !== API_CODE_SUCCESS) return
  const localById = new Map(localSessions.value.map((session) => [session.sessionId, session]))
  const remote = normalizeList(res.data).map((item) => {
    const normalized = normalizeSessionSummary(item)
    const local = localById.get(normalized.sessionId)
    return normalizeSessionSummary({
      ...normalized,
      pinnedAt: normalized.pinnedAt || local?.pinnedAt || '',
      archiveState: normalized.archiveState || local?.archiveState || '',
      status: normalized.status || local?.status || ''
    })
  }).filter(isVisibleHistorySession)
  const remoteIds = new Set(remote.map((session) => session.sessionId))
  const preservedLocal = localSessions.value.filter((session) => !remoteIds.has(session.sessionId) && (session.pinnedAt || isArchivedSession(session)))
  localSessions.value = remote.length ? [...remote, ...preservedLocal].slice(0, 50) : preservedLocal
  persistLocalSessions()
}
async function refreshHistorySessions() {
  if (historyRefreshing.value) return
  historyRefreshing.value = true
  try {
    await syncSidebarSummaries()
  } finally {
    historyRefreshing.value = false
  }
}
function saveLocalSession(item) {
  const normalized = normalizeSessionSummary(item)
  if (!isVisibleHistorySession(normalized)) return
  const existing = localSessions.value.find((session) => session.sessionId === normalized.sessionId)
  const next = normalizeSessionSummary({
    ...existing,
    ...normalized,
    pinnedAt: existing?.pinnedAt || normalized.pinnedAt || '',
    archiveState: existing?.archiveState || normalized.archiveState || '',
    status: existing?.status || normalized.status || ''
  })
  localSessions.value = [next, ...localSessions.value.filter((session) => session.sessionId !== next.sessionId && isVisibleHistorySession(session))].slice(0, 50)
  persistLocalSessions()
}
const DEFAULT_HISTORY_TITLES = ['生产计划工作台', '排产人员AI对话', '排产人员 AI 对话', '排产人员对话']
function isDefaultHistoryTitle(title = '') {
  const normalized = firstText(title).replace(/\.\.\.$/, '').replace(/\s+/g, '')
  return DEFAULT_HISTORY_TITLES.some((item) => item.replace(/\s+/g, '') === normalized)
}
function meaningfulSessionTitle(item = {}) {
  const candidates = [item.title, item.summary, item.preview, item.lastMessage, item.last_message, item.name]
  const meaningful = candidates.map((value) => firstText(value)).find((value) => value && !isDefaultHistoryTitle(value))
  return meaningful || firstText(...candidates, '排产人员对话')
}
function normalizeSessionSummary(item = {}) {
  const title = meaningfulSessionTitle(item)
  return {
    sessionId: firstText(item.sessionId, item.session_id, item.id, item.conversationId, item.conversation_id),
    title: title.length > 18 ? `${title.slice(0, 18)}...` : title,
    updatedAt: firstText(item.updatedAt, item.updated_at, item.lastMessageAt, item.last_message_at, item.createdAt, item.created_at, new Date().toISOString()),
    roleContextKey: firstText(item.roleContextKey, item.role_context_key, item.roleResident, item.role_resident),
    pinnedAt: firstText(item.pinnedAt, item.pinned_at),
    archiveState: firstText(item.archiveState, item.archive_state),
    status: firstText(item.status, item.state?.status)
  }
}
function isResidentSessionSummary(item = {}) {
  const title = firstText(item.title, item.name)
  const roleKey = firstText(item.roleContextKey, item.role_context_key, item.roleResident, item.role_resident)
  return title.includes('常驻会话') || roleKey === 'production_planner_resident'
}
function isVisibleHistorySession(item = {}) {
  return Boolean(item.sessionId && !isResidentSessionSummary(item) && !isDefaultHistoryTitle(item.title))
}
function hasTodoText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}
const QUALITY_STAGE_STEPS = [
  { key: 'pending_quality_dispatch', label: '待品质分发' },
  { key: 'pending_solution', label: '待填解决方法' },
  { key: 'pending_reporter_confirm', label: '待上报方确认' },
  { key: 'pending_quality_archive', label: '待品质归档' }
]
const QUALITY_SUPPLIER_STEPS = [
  { key: 'pending_quality_dispatch', label: '待品质分发' },
  { key: 'pending_procurement_review', label: '待采购发起' },
  { key: 'pending_supplier_reply', label: '待供应商回复' },
  { key: 'pending_buyer_confirmation', label: '待采购确认' },
  { key: 'pending_supplier_ack', label: '待供应商确认' },
  { key: 'pending_procurement_archive', label: '待采购归档' },
  { key: 'pending_quality_archive', label: '待品质归档' }
]
const QUALITY_STAGE_LABELS = {
  pending_quality_dispatch: '待品质分发',
  pending_solution: '待填解决方法',
  pending_reporter_confirm: '待上报方确认',
  pending_quality_archive: '待品质归档',
  pending_procurement_review: '待采购发起',
  pending_supplier_reply: '待供应商回复',
  pending_buyer_confirmation: '待采购确认',
  pending_supplier_ack: '待供应商确认',
  pending_procurement_archive: '待采购归档'
}
const QUALITY_EXCEPTION_TYPE_LABELS = {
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
}
const QUALITY_LEVEL_LABELS = {
  normal: '一般',
  important: '重要',
  urgent: '紧急'
}
function qualityWorkflowType(item = {}) {
  return firstText(item.workflowType, item.workflow_type) === 'supplier_collaboration' ? 'supplier_collaboration' : 'department'
}
function qualityTodoSteps(item = {}) {
  return qualityWorkflowType(item) === 'supplier_collaboration' ? QUALITY_SUPPLIER_STEPS : QUALITY_STAGE_STEPS
}
function qualityTodoStage(item = {}) {
  return firstText(item.stage, item.currentNode, item.current_node, 'pending_quality_dispatch')
}
function qualityTodoStageLabel(item = {}) {
  const stage = qualityTodoStage(item)
  return QUALITY_STAGE_LABELS[stage] || displayValue(stage, '品质处理')
}
function qualityTodoStageIndex(item = {}) {
  const stage = qualityTodoStage(item)
  const index = qualityTodoSteps(item).findIndex((step) => step.key === stage)
  return index >= 0 ? index : 0
}
function qualityTodoKey(item = {}) {
  return firstText(item.repairOrderId, item.repair_order_id, item.repairNo, item.repair_no, item.exceptionId, item.exception_id, JSON.stringify(item))
}
function qualityTodoNo(item = {}) {
  return displayValue(firstText(item.repairNo, item.repair_no, item.repairOrderNo, item.repair_order_no), '品质分发单')
}
function mapLabel(value, map = {}) {
  const text = firstText(value)
  return map[text] || text
}
function qualityTodoContent(item = {}) {
  const type = mapLabel(firstText(item.exceptionType, item.exception_type, item.type), QUALITY_EXCEPTION_TYPE_LABELS)
  const moldNo = firstText(item.moldNo, item.mold_no)
  const partNo = firstText(item.partNo, item.part_no)
  const desc = firstText(item.abnormalDesc, item.abnormal_desc, item.abnormalReason, item.abnormal_reason)
  const title = [type ? `【${type}】` : '', moldNo ? `模号 ${moldNo}` : '', partNo ? `零件 ${partNo}` : ''].filter(Boolean).join('，')
  return firstText(title, desc, '品质分发待处理')
}
function qualityTodoDetailLines(item = {}) {
  const lines = []
  const sourceFile = firstText(item.sourceFileName, item.source_file_name, item.sourceFile, item.source_file, item.fileName, item.file_name)
  const desc = firstText(item.abnormalDesc, item.abnormal_desc, item.abnormalReason, item.abnormal_reason)
  const material = firstText(item.material, item.materialName, item.material_name, item.materialNo, item.material_no)
  if (sourceFile) lines.push(`来源文件：${sourceFile}`)
  if (desc && desc !== qualityTodoContent(item)) lines.push(desc)
  if (material) lines.push(`材质：${material}`)
  return Array.from(new Set(lines)).slice(0, 3)
}
function qualityTodoMeta(item = {}) {
  const rows = [
    { label: '上报方', value: [firstText(item.reporterDeptName, item.reporter_dept_name), firstText(item.reporterUserName, item.reporter_user_name)].filter(Boolean).join(' / ') },
    { label: '项目号', value: firstText(item.projectNo, item.project_no) },
    { label: '关联单号', value: firstText(item.relatedDocNo, item.related_doc_no, item.orderNo, item.order_no) },
    { label: '模具/零件', value: [firstText(item.moldNo, item.mold_no), firstText(item.partNo, item.part_no)].filter(Boolean).join(' / ') },
    { label: '异常类型', value: mapLabel(firstText(item.exceptionType, item.exception_type, item.type), QUALITY_EXCEPTION_TYPE_LABELS) },
    { label: '严重程度', value: mapLabel(firstText(item.exceptionLevel, item.exception_level, item.level), QUALITY_LEVEL_LABELS) },
    { label: '来源模块', value: firstText(item.sourceModule, item.source_module) },
    { label: '异常编号', value: firstText(item.exceptionId, item.exception_id) ? `#${firstText(item.exceptionId, item.exception_id)}` : '' }
  ]
  return rows.filter((row) => hasTodoText(row.value)).slice(0, 8)
}
function qualityTodoAttachments(item = {}) {
  const seen = new Set()
  const rows = []

  function fileNameOf(value) {
    const text = String(value || '').trim()
    if (!text) return ''
    const normalized = text.split('?')[0].replace(/\\/g, '/')
    const name = normalized.slice(normalized.lastIndexOf('/') + 1) || text
    try {
      return decodeURIComponent(name)
    } catch (error) {
      return name
    }
  }
  function cleanAttachmentName(value) {
    const text = String(value || '').trim()
    if (!text) return ''
    const withoutLabel = text.replace(/^(来源文件|源文件|附件|文件)\s*[：:]\s*/i, '').trim()
    return fileNameOf(withoutLabel)
  }
  function appendEntry(urlValue, nameValue) {
    const url = String(urlValue || '').trim()
    const name = cleanAttachmentName(firstText(nameValue, url))
    if (!name || !isAttachmentLike(name)) return
    if (isSourceAttachmentName(name)) return
    const key = name.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    rows.push({
      key: `${rows.length}-${key}`,
      name,
      url: isAttachmentLike(url) ? url : ''
    })
  }
  function isSourceAttachmentName(name) {
    const sourceNames = [
      item.relatedDocNo,
      item.related_doc_no,
      item.sourceFileName,
      item.source_file_name,
      item.sourceFile,
      item.source_file,
      item.fileName,
      item.file_name
    ].map(cleanAttachmentName).filter(Boolean)
    const target = cleanAttachmentName(name).toLowerCase()
    return sourceNames.some((sourceName) => sourceName.toLowerCase() === target)
  }
  function isAttachmentLike(value) {
    const text = String(value || '').trim()
    if (!text || text === '[object File]' || text === '[object Object]') return false
    if (/^(https?:)?\/\//i.test(text)) return true
    if (/^(\/profile\/|\/upload\/|\/design\/upload\/|\/prod-api\/|\/dev-api\/)/i.test(text)) return true
    if (/[\\\/][^\\\/]+\.(?:dxf|png|jpg|jpeg|pdf|bmp|gif|webp|xlsx?|docx?|pptx?)$/i.test(text)) return true
    return /[\w\u4e00-\u9fa5().（）\-]+?\.(?:dxf|png|jpg|jpeg|pdf|bmp|gif|webp|xlsx?|docx?|pptx?)$/i.test(text)
  }

  function append(urlValue, nameValue) {
    const url = String(urlValue || '').trim()
    if (!isAttachmentLike(url)) return
    appendEntry(url, firstText(nameValue, fileNameOf(url)))
  }
  function appendName(nameValue) {
    appendEntry('', nameValue)
  }

  function appendMoldRepairArtifacts(record = {}) {
    const exceptionId = firstText(item.exceptionId, item.exception_id)
    const specs = [
      { path: record.dxfPath, name: record.dxfName, kind: 'dxf' },
      { path: record.newPngPath || record.pngPath, name: record.newPngName || record.pngName, kind: 'new-png' },
      { path: record.oldPngPath, name: record.oldPngName, kind: 'old-png' }
    ]
    specs.forEach((spec) => {
      if (hasTodoText(spec.path)) {
        const url = exceptionId ? `/design/upload/mold-repair/${encodeURIComponent(exceptionId)}/drawing/${spec.kind}` : spec.path
        append(url, spec.name)
        return
      }
      if (hasTodoText(spec.name)) appendName(spec.name)
    })
  }

  function parse(value) {
    if (!value) return
    if (Array.isArray(value)) {
      value.forEach(parse)
      return
    }
    if (typeof value === 'object') {
      const record = value || {}
      if (record.moldRepair && typeof record.moldRepair === 'object' && !Array.isArray(record.moldRepair)) {
        appendMoldRepairArtifacts(record.moldRepair)
        return
      }
      const url = record.url || record.fileUrl || record.file_url || record.path || record.filePath || record.file_path
      if (url) {
        append(url, record.name || record.fileName || record.file_name || record.originalName || record.original_name)
      }
      ;[
        record.attachments,
        record.files,
        record.drawingFiles,
        record.drawing_files,
        record.solutionAttachments,
        record.solution_attachments,
        record.payload,
        record.data,
        record.meta,
        record.context,
        record.evidenceFiles,
        record.evidence_files,
        record.dxfPath,
        record.newPngPath,
        record.pngPath,
        record.oldPngPath
      ].forEach(parse)
      ;[
        record.dxfName,
        record.newPngName,
        record.pngName,
        record.oldPngName
      ].forEach((name) => {
        if (hasTodoText(name)) appendName(name)
      })
      return
    }
    const text = String(value).trim()
    if (!text) return
    if (text.startsWith('{') || text.startsWith('[')) {
      try {
        parse(JSON.parse(text))
        return
      } catch (error) {
        // Mixed legacy values may contain plain paths plus a JSON object.
      }
    }
    const moldRepairJsonIndex = text.search(/\{\s*"moldRepair"\s*:/)
    if (moldRepairJsonIndex > 0) {
      parse(text.slice(0, moldRepairJsonIndex).replace(/,+$/, ''))
      try {
        parse(JSON.parse(text.slice(moldRepairJsonIndex)))
      } catch (error) {}
      return
    }
    const fileMatches = text.match(/[\w\u4e00-\u9fa5().（）\-]+?\.(?:dxf|png|jpg|jpeg|pdf|bmp|gif|webp|xlsx?|docx?|pptx?)/gi)
    if (fileMatches && fileMatches.length) {
      fileMatches.forEach((name) => appendName(name))
    }
    text.split(/[,;，；\n]/)
      .map((part) => part.trim())
      .filter(isAttachmentLike)
      .forEach((part) => append(part))
  }

  ;[
    item.attachments,
    item.attachmentList,
    item.attachment_list,
    item.files,
    item.drawingFiles,
    item.drawing_files,
    item.evidenceFiles,
    item.evidence_files
  ].forEach(parse)
  normalizeList(item.dispatchAssignees || item.dispatch_assignees).forEach((assignee) => {
    parse(assignee.solutionAttachments || assignee.solution_attachments)
  })
  if (qualityLooksLikeDrawingChange(item)) {
    const moldNo = firstText(item.moldNo, item.mold_no)
    const partNo = firstText(item.partNo, item.part_no)
    const declaredCount = Number(firstText(item.attachmentCount, item.attachment_count, item.attachmentsCount, item.attachments_count) || 0)
    if (moldNo && partNo && rows.length < 3 && declaredCount > rows.length) {
      const candidates = [
        `${partNo}-${moldNo}改.dxf`,
        `${partNo}-${moldNo}改.png`,
        `subdrawing-001-${moldNo}.png`
      ]
      candidates.slice(0, Math.min(3, declaredCount) - rows.length).forEach(appendName)
    }
  }
  return rows
}
function qualityTodoAttachmentCount(item = {}) {
  const parsedCount = qualityTodoAttachments(item).length
  if (parsedCount) return parsedCount
  const declaredCount = Number(firstText(item.attachmentCount, item.attachment_count, item.attachmentsCount, item.attachments_count) || 0)
  return Number.isFinite(declaredCount) ? Math.min(declaredCount, 3) : 0
}
function qualityTodoVisibleAttachments(item = {}) {
  const parsed = qualityTodoAttachments(item)
  if (parsed.length) return parsed.slice(0, 6)
  const generated = qualityTodoGeneratedDrawingAttachments(item)
  if (generated.length) return generated
  return qualityTodoAttachmentPlaceholders(item)
}
function qualityTodoAttachmentPlaceholders(item = {}) {
  const parsedCount = qualityTodoAttachments(item).length
  if (parsedCount) return []
  const count = qualityTodoAttachmentCount(item)
  return Array.from({ length: Math.max(0, count - parsedCount) }).map((_, index) => ({
    key: `placeholder-${index}`,
    name: `附件${parsedCount + index + 1}`
  }))
}
function qualityTodoGeneratedDrawingAttachments(item = {}) {
  if (!qualityLooksLikeDrawingChange(item)) return []
  const moldNo = firstText(item.moldNo, item.mold_no)
  const partNo = firstText(item.partNo, item.part_no)
  if (!moldNo || !partNo) return []
  const names = [
    `${partNo}-${moldNo}改.dxf`,
    `${partNo}-${moldNo}改.png`,
    `subdrawing-001-${moldNo}.png`
  ]
  return names.map((name, index) => ({
    key: `generated-${index}-${name}`,
    name
  }))
}
function qualityLooksLikeDrawingChange(item = {}) {
  const text = [
    item.exceptionType,
    item.exception_type,
    item.sourceModule,
    item.source_module,
    item.abnormalDesc,
    item.abnormal_desc,
    item.abnormalReason,
    item.abnormal_reason
  ].map((value) => String(value || '')).join(' ').toLowerCase()
  return /mold_repair|drawing_change|修模|改模|图纸/.test(text)
}
function taskKey(task) {
  return firstText(task.id, task.taskId, task.task_id, task.businessId, task.business_id, JSON.stringify(task))
}
function productionTaskPayload(task = {}) {
  return record(task.payload) || {}
}
function isProductionScheduleAdjustmentTask(task = {}) {
  const payload = productionTaskPayload(task)
  const type = firstText(task.taskType, task.task_type, task.type, task.kind, payload.todoType, payload.todo_type, payload.businessType, payload.business_type).toLowerCase()
  return /schedule_adjustment|scheduling_adjustment|设备调整|排程调整/.test(type)
}
function productionTaskKind(task = {}) {
  const payload = productionTaskPayload(task)
  if (isProductionScheduleAdjustmentTask(task)) return '排产设备调整'
  return firstText(task.typeName, task.type_name, task.kind, payload.businessType, payload.business_type, '排产任务')
}
function productionTaskRiskClass(task = {}) {
  const payload = productionTaskPayload(task)
  return firstText(payload.riskLevel, payload.risk_level).toLowerCase() === 'high' ? 'danger' : 'warning'
}
function productionTaskRiskLabel(task = {}) {
  const payload = productionTaskPayload(task)
  return firstText(payload.riskLevel, payload.risk_level).toLowerCase() === 'high' ? '高风险' : ''
}
function productionTaskResourceLabel(task = {}) {
  const payload = productionTaskPayload(task)
  return firstText(payload.resourceId, payload.resource_id, '多设备')
}
function productionTaskAction(task = {}) {
  const payload = productionTaskPayload(task)
  const action = normalizeList(payload.uiActions || payload.ui_actions)[0]
  const isAdjustment = isProductionScheduleAdjustmentTask(task)
  const caseId = firstText(
    payload.caseId,
    payload.case_id,
    payload.adjustmentCaseId,
    payload.adjustment_case_id,
    task.caseId,
    task.case_id,
    task.sourceBizId,
    task.source_biz_id
  )
  if (!action) {
    return isAdjustment && caseId
      ? {
          id: `schedule-adjustment-${caseId}`,
          label: '处理设备调整',
          title: '查看并确认调整方案',
          actionType: 'erp.page.open',
          routePath: '/scheduling/planning/exception',
          routeQuery: { adjustmentCase: caseId }
        }
      : null
  }
  const label = firstText(action.label, action.title, action.name)
  if (!label && !isAdjustment) return null
  return {
    ...action,
    routeQuery: isAdjustment ? { ...actionQuery(action), adjustmentCase: firstText(actionQuery(action).adjustmentCase, caseId) } : action.routeQuery,
    label: isAdjustment ? '处理设备调整' : label
  }
}
function scheduleAdjustmentStatusLabel(status) {
  return ({ pending: '待确认', stale: '需重新仿真', failed: '执行失败', resolved: '已执行', rolled_back: '已回退' })[String(status || '').toLowerCase()] || '待确认'
}
function scheduleStrategyId(strategy = {}) {
  return firstText(strategy.id, strategy.strategyId, strategy.strategy_id)
}
function scheduleStrategyFeasible(strategy = {}) {
  const value = strategy.feasible ?? strategy.isFeasible ?? strategy.is_feasible
  return value === undefined || value === null ? true : value === true || value === 1 || String(value).toLowerCase() === 'true'
}
function scheduleStrategyRequiresExternalAction(strategy = {}) {
  const value = strategy.requiresExternalAction ?? strategy.requires_external_action
  return value === true || value === 1 || String(value).toLowerCase() === 'true'
}
function normalizeScheduleAdjustmentCase(value = {}) {
  const source = record(value) || {}
  const strategies = normalizeList(source.strategies).map((strategy) => ({
    ...strategy,
    id: scheduleStrategyId(strategy),
    title: firstText(strategy.title, strategy.name, '调整方案'),
    reason: firstText(strategy.reason, strategy.description),
    feasible: scheduleStrategyFeasible(strategy),
    requiresExternalAction: scheduleStrategyRequiresExternalAction(strategy)
  }))
  return {
    ...source,
    caseId: firstText(source.caseId, source.case_id, source.adjustmentCaseId, source.adjustment_case_id),
    taskStatus: firstText(source.taskStatus, source.task_status, source.status, 'pending'),
    resourceId: firstText(source.resourceId, source.resource_id),
    causeMessage: firstText(source.causeMessage, source.cause_message),
    recommendedStrategyId: firstText(source.recommendedStrategyId, source.recommended_strategy_id),
    affectedOperationCount: source.affectedOperationCount ?? source.affected_operation_count ?? 0,
    affectedOrderCount: source.affectedOrderCount ?? source.affected_order_count ?? 0,
    delayedCount: source.delayedCount ?? source.delayed_count ?? 0,
    staleReason: firstText(source.staleReason, source.stale_reason),
    strategies
  }
}
function firstFeasibleScheduleStrategyId(strategies = []) {
  const strategy = strategies.find(scheduleStrategyFeasible)
  return strategy ? scheduleStrategyId(strategy) : ''
}
function scheduleStrategyMetrics(strategy = {}) {
  const values = [`工序 ${Number(strategy.operationCount ?? strategy.operation_count ?? 0)}`]
  if (strategy.delayedCount ?? strategy.delayed_count) values.push(`延期 ${Number(strategy.delayedCount ?? strategy.delayed_count)}`)
  if (strategy.personnelGapCount ?? strategy.personnel_gap_count) values.push(`人员缺口 ${Number(strategy.personnelGapCount ?? strategy.personnel_gap_count)}`)
  if (strategy.missingResourceCount ?? strategy.missing_resource_count) values.push(`无设备 ${Number(strategy.missingResourceCount ?? strategy.missing_resource_count)}`)
  return values.join(' · ')
}
function scheduleAdjustmentCaseId(task = {}) {
  const payload = productionTaskPayload(task)
  const action = productionTaskAction(task) || {}
  const query = actionQuery(action)
  return firstText(
    payload.caseId,
    payload.case_id,
    payload.adjustmentCaseId,
    payload.adjustment_case_id,
    query.adjustmentCase,
    query.adjustment_case,
    query.adjustmentCaseId,
    query.adjustment_case_id,
    task.caseId,
    task.case_id,
    task.sourceBizId,
    task.source_biz_id
  )
}
async function openScheduleAdjustmentDialog(task = {}) {
  const caseId = scheduleAdjustmentCaseId(task)
  if (!caseId) {
    uni.showToast({ title: '待办缺少调整案例编号', icon: 'none' })
    return
  }
  goPage(routeWithQuery('/pages/scheduling/planning/exception/index', { adjustmentCase: caseId }))
  return
  // Kept below for compatibility with older callers; adjustment handling now lives on the exception page.
  scheduleAdjustmentDialog.value?.open()
  scheduleAdjustmentLoading.value = true
  scheduleAdjustmentError.value = ''
  scheduleAdjustmentCase.value = null
  selectedScheduleAdjustmentStrategyId.value = ''
  try {
    const response = await schedulingExceptionApi.scheduleAdjustments({ include_resolved: true })
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '加载排程调整案例失败')
    const rows = normalizeList(response.data?.rows || response.data?.items || response.data?.data || response.data)
    const current = rows.find((item) => firstText(item.caseId, item.case_id, item.adjustmentCaseId, item.adjustment_case_id) === caseId)
    if (!current) throw new Error('调整案例不存在或已失效，请刷新待办后重试')
    scheduleAdjustmentCase.value = normalizeScheduleAdjustmentCase(current)
    selectedScheduleAdjustmentStrategyId.value = firstText(scheduleAdjustmentCase.value.recommendedStrategyId, firstFeasibleScheduleStrategyId(scheduleAdjustmentStrategies.value))
  } catch (error) {
    scheduleAdjustmentError.value = error?.message || '加载排程调整案例失败'
  } finally {
    scheduleAdjustmentLoading.value = false
  }
}
function closeScheduleAdjustmentDialog() {
  if (!scheduleAdjustmentSubmitting.value) scheduleAdjustmentDialog.value?.close()
}
async function refreshScheduleAdjustmentCase() {
  const caseId = scheduleAdjustmentCase.value?.caseId
  if (!caseId || scheduleAdjustmentSubmitting.value) return
  scheduleAdjustmentSubmitting.value = true
  try {
    const response = await schedulingExceptionApi.refreshScheduleAdjustment(caseId)
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '重新仿真失败')
    scheduleAdjustmentCase.value = normalizeScheduleAdjustmentCase(response.data?.data || response.data || scheduleAdjustmentCase.value)
    selectedScheduleAdjustmentStrategyId.value = firstText(scheduleAdjustmentCase.value.recommendedStrategyId, firstFeasibleScheduleStrategyId(scheduleAdjustmentStrategies.value))
    uni.showToast({ title: '已按最新排程重新仿真', icon: 'none' })
  } catch (error) {
    scheduleAdjustmentError.value = error?.message || '重新仿真失败'
  } finally {
    scheduleAdjustmentSubmitting.value = false
  }
}
function confirmScheduleAdjustment() {
  const record = scheduleAdjustmentCase.value
  const strategy = selectedScheduleAdjustmentStrategy.value
  if (!record || !strategy || !canApplyScheduleAdjustment.value) return
  uni.showModal({
    title: '确认更新正式排程',
    content: `将执行“${strategy.title || '选定方案'}”，并更新受影响工序的设备与时间。确认继续？`,
    confirmText: '确认执行',
    success: async (result) => {
      if (!result.confirm) return
      scheduleAdjustmentSubmitting.value = true
      try {
        const response = await schedulingExceptionApi.applyScheduleAdjustment(record.caseId, strategy.id)
        if (response.code !== API_CODE_SUCCESS && response.code !== 200) throw new Error(response.msg || '确认排程调整失败')
        scheduleAdjustmentDialog.value?.close()
        uni.showToast({ title: '调整方案已更新正式排程', icon: 'none' })
        await loadRoleQueue()
      } catch (error) {
        scheduleAdjustmentError.value = error?.message || '确认排程调整失败'
      } finally {
        scheduleAdjustmentSubmitting.value = false
      }
    }
  })
}
async function openProductionTaskAction(task = {}) {
  if (isProductionScheduleAdjustmentTask(task)) {
    await openScheduleAdjustmentDialog(task)
    return
  }
  const action = productionTaskAction(task)
  if (action) await handleWidgetAction(action)
}
function taskTitle(task) {
  return displayValue(firstText(task.title, task.name, task.businessNo, task.business_no, task.workOrder, task.work_order, task.moldNo, task.mold_no), '排产待办')
}
function taskStageText(task) {
  const stage = firstText(task.statusLabel, task.status_label, task.stageName, task.stage_name, task.status).toLowerCase()
  return ({ pending: '待处理', todo: '待处理', processing: '处理中', resolved: '已处理', completed: '已处理' })[stage] || displayValue(stage, '待处理')
}
function productionTaskRecommendedStrategy(task = {}) {
  const payload = productionTaskPayload(task)
  const strategies = normalizeList(payload.strategies)
  const recommendedId = firstText(payload.recommendedStrategyId, payload.recommended_strategy_id)
  return strategies.find((item) => scheduleStrategyId(item) === recommendedId) || {}
}
function productionTaskCapabilitySummary(task = {}) {
  const changes = normalizeList(productionTaskRecommendedStrategy(task).capabilityChanges || productionTaskRecommendedStrategy(task).capability_changes)
  const labels = changes.map((item) => {
    const target = firstText(item.afterCapability, item.after_capability) === 'repair_modify' ? '修模改模' : '新模'
    return `${firstText(item.resourceId, item.resource_id, '设备')}→${target}`
  }).filter(Boolean)
  return labels.join('、') || '无需变更设备类型'
}
function productionTaskCoverageSummary(task = {}) {
  const changes = normalizeList(productionTaskRecommendedStrategy(task).capabilityChanges || productionTaskRecommendedStrategy(task).capability_changes)
  const preplans = Array.from(new Set(changes.flatMap((item) => normalizeList(item.affectedPreplans || item.affected_preplans))
    .map((item) => firstText(item.preplanNo, item.preplan_no, item.orderNo, item.order_no)).filter(Boolean)))
  if (!preplans.length) return '按当前工单处理'
  return preplans.length > 3 ? `${preplans.slice(0, 3).join('、')}等${preplans.length}张` : preplans.join('、')
}
function productionTaskSharedTimeWindow(task = {}) {
  const recommended = productionTaskRecommendedStrategy(task)
  const checked = Boolean(recommended.sharedTimeWindowChecked ?? recommended.shared_time_window_checked)
  if (!checked) return '待重新校验'
  return (recommended.sharedTimeWindowFeasible ?? recommended.shared_time_window_feasible) ? '整批校验通过' : '整批校验后仍有缺口'
}
function taskMeta(task) {
  const payload = productionTaskPayload(task)
  const strategies = normalizeList(payload.strategies)
  const recommended = productionTaskRecommendedStrategy(task)
  return [
    { label: '触发原因', value: displayValue(firstText(payload.causeMessage, payload.cause_message, task.summary)) },
    { label: '设备', value: displayValue(firstText(payload.resourceId, payload.resource_id, task.machineName, task.machine_name, '多设备 / 待匹配')) },
    { label: '方案数', value: `${strategies.length} 个` },
    { label: '推荐方案', value: displayValue(firstText(recommended.title, recommended.name), '待排产人员选择') },
    { label: '能力变更', value: productionTaskCapabilitySummary(task) },
    { label: '可共同覆盖', value: productionTaskCoverageSummary(task) },
    { label: '共享时间窗', value: productionTaskSharedTimeWindow(task) }
  ]
}
function productionTaskNotes(task = {}) {
  const payload = productionTaskPayload(task)
  const cause = firstText(payload.causeMessage, payload.cause_message, task.summary, '设备能力或可用状态已改变，原排程需要重新核对。')
  if (!isProductionScheduleAdjustmentTask(task)) return [cause]
  return [
    `⚠ ${cause}`,
    `⇄ 优先建议设备能力变更：${productionTaskCapabilitySummary(task)}；确认后重新正排并继续检查人员覆盖。`,
    '✓ 确认方案后立即执行对应调整；案例状态更新后，本待办自动关闭。'
  ]
}
function productionTaskMetrics(task = {}) {
  const payload = productionTaskPayload(task)
  return [
    { label: '影响工序', value: `${Number(payload.affectedOperationCount ?? payload.affected_operation_count ?? 0) || 0} 道` },
    { label: '影响工单', value: `${Number(payload.affectedOrderCount ?? payload.affected_order_count ?? 0) || 0} 张` },
    { label: '预计延期', value: `${Number(payload.delayedCount ?? payload.delayed_count ?? 0) || 0} 道` },
    { label: '正式工单', value: payload.formalWorkOrderCreated ? '已生成' : '处理后转正式工单' }
  ]
}
function orderRowKey(row) {
  return firstText(row.id, row.workOrder, row.work_order, row.orderNo, row.order_no, row.item, JSON.stringify(row))
}
function inlineMessageParts(text = '') {
  const source = String(text ?? '')
  const parts = []
  const tokenPattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s]+)/g
  let cursor = 0
  let match
  while ((match = tokenPattern.exec(source))) {
    if (match.index > cursor) parts.push({ text: source.slice(cursor, match.index), className: '' })
    const token = match[0]
    if (token.startsWith('**')) {
      parts.push({ text: token.slice(2, -2), className: 'inline-strong' })
    } else if (token.startsWith('`')) {
      parts.push({ text: token.slice(1, -1), className: 'inline-code' })
    } else if (token.startsWith('[')) {
      const labelEnd = token.indexOf('](')
      parts.push({ text: token.slice(1, labelEnd), className: 'inline-link', href: token.slice(labelEnd + 2, -1) })
    } else {
      parts.push({ text: token, className: 'inline-link', href: token })
    }
    cursor = match.index + token.length
  }
  if (cursor < source.length) parts.push({ text: source.slice(cursor), className: '' })
  return parts.length ? parts : [{ text: source, className: '' }]
}

function messageContentBlocks(content = '') {
  const text = String(content ?? '').replace(/\r\n?/g, '\n')
  const blocks = []
  let paragraph = []
  const flushParagraph = () => {
    if (!paragraph.length) return
    blocks.push({ type: 'paragraph', parts: inlineMessageParts(paragraph.join('\n')) })
    paragraph = []
  }

  text.split('\n').forEach((rawLine) => {
    const line = rawLine.trim()
    if (!line) {
      flushParagraph()
      return
    }
    if (/^-{3,}$/.test(line)) {
      flushParagraph()
      blocks.push({ type: 'divider', parts: [] })
      return
    }
    const bullet = line.match(/^[-*•]\s+(.+)$/)
    if (bullet) {
      flushParagraph()
      blocks.push({ type: 'bullet', parts: inlineMessageParts(bullet[1]) })
      return
    }
    const heading = line.match(/^(#{1,3})\s+(.+)$/)
    if (heading) {
      flushParagraph()
      blocks.push({ type: 'heading', level: heading[1].length, parts: inlineMessageParts(heading[2]) })
      return
    }
    paragraph.push(rawLine)
  })
  flushParagraph()
  return blocks.length ? blocks : [{ type: 'paragraph', parts: inlineMessageParts(text) }]
}

function resolveMessageLinkUrl(href = '') {
  const value = String(href || '').trim()
  if (!value.startsWith('/api/')) return value
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return `${base}${value}`
}

async function handleMessageLink(href = '') {
  const value = String(href || '').trim()
  if (!value || value.startsWith('agent-action:')) return
  if (!value.startsWith('/api/')) {
    const url = resolveMessageLinkUrl(value)
    if (typeof plus !== 'undefined' && plus.runtime?.openURL && /^https?:\/\//i.test(url)) {
      plus.runtime.openURL(url)
      return
    }
    if (typeof globalThis?.window?.open === 'function' && /^https?:\/\//i.test(url)) {
      globalThis.window.open(url, '_blank')
      return
    }
    if (url.startsWith('/pages/')) uni.navigateTo({ url })
    return
  }

  if (typeof uni.downloadFile !== 'function') {
    uni.showToast({ title: '当前设备不支持下载', icon: 'none' })
    return
  }
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = token
    ? { Authorization: `Bearer ${token}`, 'x-procurement-token': `Bearer ${token}` }
    : {}
  uni.showLoading({ title: '正在下载', mask: true })
  try {
    const result = await new Promise((resolve, reject) => {
      uni.downloadFile({
        url: resolveMessageLinkUrl(value),
        header,
        timeout: 120000,
        success: (response) => {
          if (response.statusCode >= 200 && response.statusCode < 300 && response.tempFilePath) {
            resolve(response)
            return
          }
          reject(new Error(`下载失败 (${response.statusCode})`))
        },
        fail: reject
      })
    })
    await new Promise((resolve, reject) => {
      uni.openDocument({
        filePath: result.tempFilePath,
        showMenu: true,
        success: resolve,
        fail: reject
      })
    })
  } catch (error) {
    uni.showToast({ title: error?.message || '下载失败', icon: 'none' })
  } finally {
    uni.hideLoading()
  }
}

function messageKey(message, index) {
  return firstText(message.id, message.messageId, `${message.role}-${index}`)
}
function widgetData(widget = {}) {
  return record(widget.data) || widget || {}
}
function isSchedulingPreplanWidget(widget = {}) {
  const data = widgetData(widget)
  const type = firstText(widget.type, data.type)
  const intent = firstText(widget.intent, data.intent)
  const title = firstText(widget.title, data.title)
  return type === 'scheduling.preplan.preview' || ['preplan_preview', 'preplan_result'].includes(intent) || /预排产方案/.test(title)
}
function preplanStatValue(widget = {}, labels = []) {
  const data = widgetData(widget)
  const stats = normalizeList(widget.stats || widget.metrics || data.stats || data.metrics)
  const target = stats.find((item) => labels.includes(firstText(item.label, item.title, item.name)))
  return target ? firstText(target.value, target.count, target.total) : ''
}
function preplanStatNumber(widget = {}, labels = [], fallback = 0) {
  const text = preplanStatValue(widget, labels)
  return text ? numberValue(text, fallback) : fallback
}
function schedulingPreplanSections(widget = {}) {
  const data = widgetData(widget)
  return normalizeList(widget.sections || data.sections || widget.groups || data.groups)
}
function schedulingPreplanRows(widget = {}) {
  const data = widgetData(widget)
  const directRows = normalizeList(data.rows || data.tasks || widget.rows || widget.tasks)
  if (directRows.length) return directRows
  const sections = schedulingPreplanSections(widget)
  const section = sections.find((item) => /工序|安排|明细/.test(firstText(item.title, item.name, item.label))) || sections[0]
  return normalizeList(section?.rows || section?.items || section?.data)
}
function schedulingPreplanSummary(widget = {}) {
  const data = widgetData(widget)
  return record(data.summary) || record(widget.summary) || record(data.riskSummary) || record(data.risk_summary) || {}
}
function schedulingPreplanSessionId(widget = {}) {
  const data = widgetData(widget)
  const statValue = preplanStatValue(widget, ['会话', '预排会话'])
  const subtitle = firstText(widget.subtitle, data.subtitle)
  const subtitleMatch = subtitle.match(/(?:预排产?会话|会话)\s*[:：]?\s*(\d+)/)
  const idMatch = firstText(widget.id, data.id).match(/(?:preplan|preview)-(\d+)$/i)
  return firstText(data.sessionId, data.session_id, data.preplanSessionId, data.preplan_session_id, widget.sessionId, widget.session_id, statValue, subtitleMatch?.[1], idMatch?.[1])
}
function schedulingPreplanOrderNo(widget = {}) {
  const data = widgetData(widget)
  const title = firstText(widget.title, data.title)
  const titleMatch = title.match(/\b(?:WO|URG)-[A-Za-z0-9-]+|\bWO\d{8,}\b/i)
  const rows = schedulingPreplanRows(widget)
  const rowOrder = rows.map((row) => firstText(row.order, row.orderNo, row.order_no, row.workOrderNo, row.work_order_no)).find(Boolean)
  return firstText(data.order, data.orderNo, data.order_no, data.workOrderNo, data.work_order_no, widget.order, widget.orderNo, titleMatch?.[0], rowOrder)
}
function schedulingPreplanNumber(widget = {}, keys = [], fallback = 0) {
  const data = widgetData(widget)
  const summary = schedulingPreplanSummary(widget)
  for (const source of [data, widget, summary]) {
    for (const key of keys) {
      const value = source?.[key]
      if (value !== undefined && value !== null && value !== '') return numberValue(value, fallback)
    }
  }
  return fallback
}
function formatPreplanDateTimeText(value) {
  const text = firstText(value)
  if (!text || text === '-') return '-'
  const date = new Date(text.includes('T') ? text : text.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return text.replace('T', ' ').replace(/([+-]\d{2}:?\d{2}|Z)$/i, '').trim()
  const year = date.getFullYear()
  const currentYear = new Date().getFullYear()
  const day = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  return `${year !== currentYear ? `${year}-` : ''}${day} ${time}`
}
function formatPreplanRiskText(value) {
  const text = firstText(value).toLowerCase()
  if (text === 'low') return '低'
  if (text === 'medium') return '中'
  if (text === 'high') return '高'
  return firstText(value, '-')
}
function schedulingPreplanExpectedFinish(widget = {}) {
  const data = widgetData(widget)
  const summary = schedulingPreplanSummary(widget)
  return firstText(
    data.expectedFinish,
    data.expected_finish,
    data.estimatedFinish,
    data.estimated_finish,
    data.estimatedCompletion,
    data.estimated_completion,
    summary.expectedFinish,
    summary.expected_finish,
    summary.estimatedCompletionTime,
    summary.estimated_completion_time,
    preplanStatValue(widget, ['完成时间', '预计完成'])
  )
}
function schedulingPreplanStats(widget = {}) {
  const data = widgetData(widget)
  const rows = schedulingPreplanRows(widget)
  const sessionIdValue = schedulingPreplanSessionId(widget)
  const success = schedulingPreplanNumber(widget, ['successCount', 'success_count', 'successOrderCount', 'success_order_count'], preplanStatNumber(widget, ['成功工单'], rows.length ? 1 : 0))
  const failure = schedulingPreplanNumber(widget, ['failureCount', 'failure_count', 'failedCount', 'failed_count', 'failureOrderCount', 'failure_order_count'], preplanStatNumber(widget, ['失败工单'], 0))
  const operationCount = schedulingPreplanNumber(widget, ['taskCount', 'task_count', 'operationCount', 'operation_count', 'totalCount', 'total_count'], preplanStatNumber(widget, ['工序数'], rows.length))
  const outsourceSuggestions = normalizeList(data.outsourceSuggestions || data.outsource_suggestions || data.suggestions || widget.outsourceSuggestions || widget.outsource_suggestions)
  const outsourceRows = normalizeList(data.outsourceRows || data.outsource_rows || data.outsourceOperations || data.outsource_operations)
  const supplierRows = normalizeList(data.outsourceSupplierCandidates || data.outsource_supplier_candidates || data.candidateSuppliers || data.candidate_suppliers)
  const risk = firstText(data.riskLevel, data.risk_level, schedulingPreplanSummary(widget).riskLevel, schedulingPreplanSummary(widget).risk_level, preplanStatValue(widget, ['风险', '风险等级']))
  const finish = schedulingPreplanExpectedFinish(widget)
  return [
    ...(sessionIdValue ? [{ label: '会话', value: sessionIdValue }] : []),
    { label: '成功工单', value: success },
    { label: '失败工单', value: failure },
    { label: '工序数', value: operationCount },
    { label: '完成时间', value: formatPreplanDateTimeText(finish) },
    { label: '风险', value: formatPreplanRiskText(risk) },
    { label: '委外工序', value: schedulingPreplanNumber(widget, ['outsourceOperationCount', 'outsource_operation_count'], preplanStatNumber(widget, ['委外工序'], outsourceRows.length)) },
    { label: '额外建议', value: schedulingPreplanNumber(widget, ['outsourceSuggestionCount', 'outsource_suggestion_count'], preplanStatNumber(widget, ['额外建议', '委外建议'], outsourceSuggestions.length)) },
    { label: '候选供应商', value: preplanStatNumber(widget, ['候选供应商'], supplierRows.length) }
  ]
}
function normalizeSchedulingPreplanWidget(widget = {}) {
  const data = widgetData(widget)
  const order = schedulingPreplanOrderNo(widget)
  const mode = firstText(data.modeText, data.mode_text, data.mode, widget.mode, preplanStatValue(widget, ['模式']))
  const modeText = mode === 'forward' ? '正排' : mode === 'backward' ? '倒排' : firstText(mode, '自动')
  return {
    ...widget,
    type: firstText(widget.type, data.type, 'scheduling.preplan.preview'),
    title: order ? `${order} 预排产方案` : firstText(widget.title, data.title, '预排产方案'),
    subtitle: firstText(widget.subtitle, data.subtitle, 'management-system 内嵌排产通道返回的预排产结果'),
    badge: firstText(widget.badge, data.badge, `预排产 · ${modeText}`),
    stats: schedulingPreplanStats(widget)
  }
}
function normalizeSchedulingDisplayWidget(widget = {}) {
  return isSchedulingPreplanWidget(widget) ? normalizeSchedulingPreplanWidget(widget) : widget
}
function normalizeSchedulingDisplayContent(content = '', widgets = []) {
  const preplan = widgets.find(isSchedulingPreplanWidget)
  if (!preplan) return content
  if (/management-system|内嵌排产通道/.test(content)) return content
  const order = schedulingPreplanOrderNo(preplan)
  const stats = schedulingPreplanStats(preplan)
  const valueOf = (label, fallback = '0') => firstText(stats.find((item) => item.label === label)?.value, fallback)
  const mode = firstText(widgetBadge(preplan).replace(/^预排产\s*·\s*/, ''), '自动')
  const finish = valueOf('完成时间', '-')
  const finishText = finish && finish !== '-' ? finish : '未返回完整时间窗'
  return [
    `已通过 management-system 内嵌排产通道生成${order ? `工单 ${order} 的` : ''}预排分析。`,
    `模式：${mode}，成功 ${valueOf('成功工单')} 个，失败 ${valueOf('失败工单')} 个；共排出 ${valueOf('工序数')} 道工序。`,
    `排程落点：${finishText}；设备/资源：未返回设备分配。`,
    `风险判断：风险 ${valueOf('风险', '-')}；延期工序 0；未排工序 0。`,
    `委外判断：${Number(valueOf('额外建议')) > 0 ? `额外委外建议 ${valueOf('额外建议')} 条` : '暂无委外工序，也没有额外委外建议'}。`,
    `预排会话：${valueOf('会话', '-')}。`
  ].join('\n')
}
function normalizeMessageUiActions(raw = {}, widgets = []) {
  const actions = widgetActions(raw)
  if (actions.some(isSchedulingViewOpenAction)) return actions.filter(isSchedulingViewOpenAction)
  if (!widgets.some(isSchedulingPreplanWidget)) return actions
  return actions.filter((action) => {
    const text = firstText(action.label, action.title, action.description, action.prompt)
    return !/正式排产确认|查看委外建议|发起工序委外|发起零件委外|读取预排结果|读取预排产方案/.test(text)
  })
}
function schedulingActionView(action = {}) {
  const payload = actionPayload(action)
  const query = actionQuery(action)
  const text = firstText(action.label, action.title, action.description, action.prompt, action.message)
  return firstText(
    action.view,
    action.schedulingView,
    action.scheduling_view,
    payload.view,
    payload.schedulingView,
    payload.scheduling_view,
    query.view,
    /紧急插单|急单/.test(text) ? 'urgent_order' : '',
    /甘特/.test(text) ? 'gantt' : '',
    /机台|设备排程|资源排程/.test(text) ? 'machine_schedule' : ''
  )
}
function isSchedulingViewOpenAction(action = {}) {
  const actionType = firstText(action.actionType, action.action_type, action.type, action.action)
  return actionType === 'scheduling.view.open' || Boolean(schedulingActionView(action))
}
function isCostSheetDirectorySelectorOpenAction(action = {}) {
  const actionType = firstText(action.actionType, action.action_type, action.type, action.action)
  return actionType === 'production.cost_sheet.directory_selector.open'
}
function normalizeSchedulingViewContent(content = '', actions = []) {
  const action = actions.find(isSchedulingViewOpenAction)
  if (!action) return content
  const view = schedulingActionView(action)
  if (/点击下方按钮|弹窗中打开|弹窗中查看/.test(content)) return content
  if (view) return schedulingViewReplyText(view)
  return content
}
function isSchedulingListOrdersWidget(widget = {}) {
  const data = widgetData(widget)
  return firstText(widget.type, data.type) === 'scheduling.list_orders' || firstText(widget.intent, data.intent) === 'list_orders'
}
function normalizeSchedulingViewHistoryMessages(rows = []) {
  let lastUserContent = ''
  return rows.map((message) => {
    if (message.role === 'user') {
      lastUserContent = firstText(message.content)
      return message
    }
    const view = schedulingViewIntentFromText(lastUserContent)
    if (view && message.role === 'assistant' && normalizeList(message.widgets).some(isSchedulingListOrdersWidget)) {
      return {
        ...message,
        content: schedulingViewReplyText(view),
        widgets: [],
        uiActions: [schedulingViewOpenAction(view)]
      }
    }
    return message
  })
}
function widgetTitle(widget) {
  if (isSchedulingPreplanWidget(widget)) return normalizeSchedulingPreplanWidget(widget).title
  return displayValue(firstText(widget.title, widget.name, widget.label), '排产结果')
}
function widgetSubtitle(widget) {
  if (isSchedulingPreplanWidget(widget)) return normalizeSchedulingPreplanWidget(widget).subtitle
  return firstText(widget.subtitle, widget.description, widget.summary)
}
function widgetBadge(widget) {
  if (isSchedulingPreplanWidget(widget)) {
    const badges = normalizeList(widget.badges || widgetData(widget).badges).map((item) => firstText(item)).filter(Boolean)
    return firstText(widget.badge, badges.join(' · '), normalizeSchedulingPreplanWidget(widget).badge)
  }
  return firstText(widget.badge, widget.status, widget.mode)
}
function widgetMessage(widget) {
  if (isSchedulingPreplanWidget(widget)) return ''
  return firstText(widget.message, widget.content, widget.note)
}
function widgetStats(widget = {}) {
  if (isSchedulingPreplanWidget(widget)) return schedulingPreplanStats(widget)
  return normalizeList(widget.stats || widget.metrics).map((item) => ({
    label: firstText(item.label, item.title, item.name),
    value: displayValue(firstText(item.value, item.count, item.total), '0')
  })).filter((item) => item.label)
}
function widgetSections(widget = {}) {
  if (isSchedulingPreplanWidget(widget)) return []
  return normalizeList(widget.sections || widget.groups).map((section) => ({
    title: firstText(section.title, section.name, section.label, '结果'),
    rows: normalizeList(section.rows || section.items || section.data)
  })).filter((section) => section.rows.length)
}
function widgetActions(widget = {}) {
  if (isSchedulingPreplanWidget(widget)) return []
  return normalizeList(widget.actions || widget.uiActions || widget.ui_actions).map((action) => ({
    ...action,
    id: firstText(action.id, action.actionId, action.action_id, action.key),
    label: uiActionDisplayLabel(action),
    title: firstText(action.title, action.label, action.name, action.text),
    description: firstText(action.description, action.subtitle, action.summary),
    prompt: firstText(action.prompt, action.message),
    url: firstText(action.url, action.href, action.path, action.route),
    routePath: firstText(action.routePath, action.route_path),
    actionType: firstText(action.actionType, action.action_type, action.type, action.action),
    type: firstText(action.type, action.action)
  })).filter((action) => action.label)
}
function widgetRowTitle(row = {}) {
  return displayValue(firstText(row.title, row.name, row.orderNo, row.order_no, row.workOrderNo, row.work_order_no, row.projectNo, row.project_no, row.moldNo, row.mold_no), '记录')
}
function widgetRowSubtitle(row = {}) {
  return firstText(row.subtitle, row.description, row.summary, row.statusLabel, row.status_label, row.status, row.message)
}
function uiActionDisplayLabel(action = {}) {
  if (isCostSheetDirectorySelectorOpenAction(action)) {
    return firstText(action.title, action.label, '选择新模和修模/改模核算清单')
  }
  return firstText(action.label, action.title, action.name, action.text)
}
function uiActionDisplaySubtitle(action = {}) {
  if (isCostSheetDirectorySelectorOpenAction(action)) {
    return firstText(action.description, action.subtitle, '点击打开目录选择弹窗')
  }
  return actionSubtitle(action)
}
function actionSubtitle(action = {}) {
  return firstText(action.description, action.subtitle, action.summary, action.prompt, action.url, action.routePath, '点击继续处理')
}
function actionQuery(action = {}) {
  return record(action.routeQuery || action.route_query || action.query || action.params) || {}
}
function actionPayload(action = {}) {
  return record(action.payload) || record(action.values) || record(action.value) || {}
}
function actionProjectNo(action = {}) {
  const query = actionQuery(action)
  const payload = actionPayload(action)
  const text = firstText(
    query.projectNo,
    query.project_no,
    payload.projectNo,
    payload.project_no,
    action.projectNo,
    action.project_no,
    action.label,
    action.title,
    action.description,
    action.subtitle,
    action.summary,
    action.prompt,
    action.message,
    action.content,
    action.url,
    action.href,
    action.path,
    action.route,
    action.routePath,
    action.route_path
  )
  const match = String(text || '').match(/\bE\d{2}-\d{4}\b/i)
  return firstText(query.projectNo, query.project_no, payload.projectNo, payload.project_no, action.projectNo, action.project_no, match?.[0])
}
function isAwardAction(action = {}) {
  const actionType = firstText(action.actionType, action.action_type, action.type, action.action)
  const text = firstText(action.label, action.title, action.description, action.subtitle, action.summary, action.prompt, action.message, action.content)
  return actionType === 'outsource.award.open'
    || actionType === 'outsource.award.confirm'
    || (/定标|选标|提交定标审批|定标审批/.test(text) && Boolean(actionProjectNo(action)))
}
function buildAwardValues(action = {}) {
  const query = actionQuery(action)
  const payload = actionPayload(action)
  return {
    confirm: true,
    projectNo: firstText(query.projectNo, query.project_no, payload.projectNo, payload.project_no, action.projectNo, action.project_no, actionProjectNo(action)),
    inquiryId: firstText(query.inquiryId, query.inquiry_id, payload.inquiryId, payload.inquiry_id, action.inquiryId, action.inquiry_id),
    quotationId: firstText(query.quotationId, query.quotation_id, payload.quotationId, payload.quotation_id, action.quotationId, action.quotation_id),
    supplierName: firstText(query.supplierName, query.supplier_name, payload.supplierName, payload.supplier_name, action.supplierName, action.supplier_name),
    unitPrice: firstText(query.unitPrice, query.unit_price, payload.unitPrice, payload.unit_price, action.unitPrice, action.unit_price)
  }
}
function openAwardDialog(action = {}) {
  activeAwardAction.value = action
  awardForm.value = { note: '' }
  awardDialog.value?.open()
}
function closeAwardDialog() {
  if (!awardSubmitting.value) awardDialog.value?.close()
}
async function submitAwardConfirm() {
  const values = buildAwardValues(activeAwardAction.value)
  if (!values.projectNo) {
    uni.showToast({ title: '缺少项目号，无法提交定标', icon: 'none' })
    return
  }
  awardSubmitting.value = true
  try {
    const payload = {
      ...values,
      note: awardForm.value.note,
      approvalNote: awardForm.value.note
    }
    const res = await productionPlannerAiConversationApi.confirmOutsourceAward(sessionId.value, payload)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '提交定标失败')
    const state = extractState(res)
    if (normalizeList(state.messages).length) applySessionState(state)
    else await refreshCurrentSessionMessages(messages.value.filter((message) => message.role === 'assistant').length)
    awardDialog.value?.close()
    uni.showToast({ title: '已提交定标审批', icon: 'none' })
  } catch (error) {
    toast.error(error?.message || '提交定标失败')
  } finally {
    awardSubmitting.value = false
    scrollToBottom()
  }
}
async function handleWidgetAction(action = {}, source = 'primary') {
  const actionType = firstText(action.actionType, action.action_type, action.type, action.action)
  const prompt = firstText(action.prompt, action.description)
  if (actionType === 'production.cost_sheet.part_outsource_receipt.open') {
    if (activeCostSheetPreview.value?.inspectionItems?.length) openCostSheetPreview(activeCostSheetPreview.value)
    else uni.showToast({ title: '当前会话没有可查看的委外明细', icon: 'none' })
    return
  }
  if (isCostSheetDirectorySelectorOpenAction(action)) {
    await openCostSheetDirectoryDialog()
    return
  }
  if (isSchedulingViewOpenAction(action)) {
    const view = schedulingActionView(action)
    if (view === 'urgent_order') {
      openUrgentOrderDialog()
      return
    }
    if (view === 'gantt') {
      openGanttView(actionQuery(action))
      return
    }
    if (view === 'machine_schedule') {
      openMachineSchedule(actionQuery(action))
      return
    }
  }
  if (source === 'suggestion') {
    const suggestionText = firstText(action.prompt, action.message, action.label, action.title, action.description)
    if (suggestionText) {
      inputText.value = suggestionText
      await sendMessage()
      return
    }
  }
  if (isAwardAction(action)) {
    openAwardDialog(action)
    return
  }

  if (actionType === 'chat.suggested_question.send' && prompt) {
    inputText.value = prompt
    await sendMessage()
    return
  }

  const nativeRoute = routeFromAction(action)
  if (nativeRoute) {
    if (isGanttRoute(nativeRoute)) {
      openGanttView(actionQuery(action))
      return
    }
    if (isMachineRoute(nativeRoute)) {
      openMachineSchedule(actionQuery(action))
      return
    }
    goPage(nativeRoute)
    return
  }

  if (prompt) {
    inputText.value = prompt
    await sendMessage()
    return
  }

  if (sessionId.value && actionType) {
    sending.value = true
    try {
      const res = await productionPlannerAiConversationApi.submitSchedulingAction(sessionId.value, {
        actionType,
        actionId: firstText(action.id, action.actionId, action.action_id),
        value: action.value,
        payload: record(action.payload) || record(action.values) || action
      })
      if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '操作失败')
      const state = extractState(res)
      if (normalizeList(state.messages).length) applySessionState(state)
      else await refreshCurrentSessionMessages(messages.value.filter((message) => message.role === 'assistant').length)
    } catch (error) {
      toast.error(error?.message || '操作失败')
    } finally {
      sending.value = false
      scrollToBottom()
    }
    return
  }

  uni.showToast({ title: '当前操作没有可执行信息', icon: 'none' })
}
async function handlePrimaryUiAction(action = {}) {
  if (isQuoteInquiryAction(action)) {
    const nativeRoute = routeFromAction(action)
    if (nativeRoute) {
      if (isGanttRoute(nativeRoute)) {
        openGanttView(actionQuery(action))
        return
      }
      if (isMachineRoute(nativeRoute)) {
        openMachineSchedule(actionQuery(action))
        return
      }
      goPage(nativeRoute)
      return
    }
  }
  await handleWidgetAction(action)
}
function routeFromAction(action = {}) {
  const routePath = firstText(action.routePath, action.route_path)
  const url = firstText(action.url, action.href, action.path, action.route)
  const text = firstText(action.label, action.title, action.description, action.prompt)
  if (url && !url.startsWith('agent-action:')) {
    if (url.startsWith('/pages/')) {
      if (/entrust\/quotation|entrust\/inquiry|quotation|quote|inquiry/.test(url) || (/报价|询价/.test(text) && actionProjectNo(action))) {
        return nativeRouteFromErpPath(url, action)
      }
      return url
    }
    if (url.startsWith('/')) return nativeRouteFromErpPath(url, action)
  }
  if (routePath) return nativeRouteFromErpPath(routePath.startsWith('/') ? routePath : `/${routePath}`, action)
  if (/甘特|gantt/i.test(text)) return '/pages/scheduling/planning/gantt/index'
  if (/机台|设备|machine/i.test(text)) return '/pages/scheduling/planning/machine/index'
  if (/排产工具|预排|preplan/i.test(text)) return '/pages/scheduling/planning/preplan/index'
  if (/工单|work.?order/i.test(text)) return '/pages/scheduling/planning/order/index'
  const projectMatch = text.match(/\bE\d{2}-\d{4}\b/i)
  if (/报价/.test(text) && !/定标|选标/.test(text) && projectMatch) {
    const projectNo = actionProjectNo(action) || projectMatch[0]
    return `/pages/entrust/inquiry/index?projectNo=${encodeURIComponent(projectNo)}&keyword=${encodeURIComponent(projectNo)}`
  }
  const outsourceMatch = text.match(/\b(?:EO|SO)-\d{10}-\d{4}\b/i)
  if (outsourceMatch) return `/pages/entrust/workbench/index?keyword=${encodeURIComponent(outsourceMatch[0])}`
  return ''
}
function isGanttRoute(route = '') {
  return /scheduling\/planning\/gantt|gantt|甘特/i.test(String(route || ''))
}
function isMachineRoute(route = '') {
  return /scheduling\/planning\/machine|machine|机台排程/i.test(String(route || ''))
}
function isQuoteInquiryAction(action = {}) {
  const text = firstText(action.label, action.title, action.description, action.prompt, action.message, action.content)
  const routeText = firstText(action.url, action.href, action.path, action.route, action.routePath, action.route_path)
  const hasProject = Boolean(actionProjectNo(action) || /\bE\d{2}-\d{4}\b/i.test(text))
  const isQuoteText = /查看.*报价|报价|询价/.test(text) && !/定标|选标/.test(text)
  const isQuoteRoute = /entrust\/quotation|entrust\/inquiry|outsource\/inquiry|quotation|quote|inquiry/.test(routeText)
  return hasProject && (isQuoteText || isQuoteRoute)
}
function nativeRouteFromErpPath(path = '', action = {}) {
  const normalized = String(path || '').replace(/^\/outsource\//, '/entrust/')
  const query = actionQuery(action)
  const appendQuery = (base) => {
    const projectNo = actionProjectNo(action)
    if (projectNo && !query.projectNo && !query.project_no && /entrust\/inquiry/.test(base)) {
      query.projectNo = projectNo
      query.keyword = query.keyword || projectNo
    }
    const queryText = Object.entries(query).filter(([, value]) => value !== undefined && value !== null && value !== '').map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`).join('&')
    return queryText ? `${base}${base.includes('?') ? '&' : '?'}${queryText}` : base
  }
  if (/gantt/i.test(normalized) || /甘特/.test(normalized)) return appendQuery('/pages/scheduling/planning/gantt/index')
  if (/machine|resource/i.test(normalized) || /机台|设备/.test(normalized)) return appendQuery('/pages/scheduling/planning/machine/index')
  if (/preplan|排产/.test(normalized)) return appendQuery('/pages/scheduling/planning/preplan/index')
  if (/work[-_]?order|order/.test(normalized) || /工单/.test(normalized)) return appendQuery('/pages/scheduling/planning/order/index')
  if (/inquiry|quotation|quote|询价|报价/.test(normalized)) return appendQuery('/pages/entrust/inquiry/index')
  if (/entrust|outsource/.test(normalized)) return appendQuery('/pages/entrust/workbench/index')
  return ''
}
function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null
}
const MOLD_ZIP_STAGE_PERCENT = {
  uploading: 1,
  pending: 1,
  importing: 2,
  processing: 2,
  in_progress: 2,
  preparing_workspace: 3,
  extracting_zip: 4,
  merging_workspace: 5,
  resolving_json_root: 5,
  collecting_json_files: 7,
  building_sheet_index: 8,
  building_nc_index: 9,
  awaiting_first_part: 10
}
const MOLD_ZIP_STAGE_LABELS = {
  uploading: '上传 ZIP',
  pending: '等待后台任务启动',
  importing: '后台导入中',
  processing: '后台处理中',
  in_progress: '后台处理中',
  preparing_workspace: '准备导入工作区',
  extracting_zip: '解压 ZIP 文件',
  merging_workspace: '整理模具工作区',
  resolving_json_root: '识别零件 JSON 目录',
  collecting_json_files: '收集零件 JSON 文件',
  building_sheet_index: '建立工程表索引',
  building_nc_index: '建立 NC 程序索引',
  awaiting_first_part: '等待进入零件补齐',
  part_enriching: '逐零件补齐工艺与工时',
  requirement_syncing: '同步共享物料',
  completed: '全部完成',
  partial_failed: '部分失败',
  failed: '任务失败'
}
const MOLD_ZIP_STATUS_LABELS = {
  uploading: '上传中',
  pending: '导入中',
  importing: '导入中',
  processing: '导入中',
  in_progress: '导入中',
  preparing_workspace: '导入中',
  extracting_zip: '导入中',
  merging_workspace: '导入中',
  resolving_json_root: '导入中',
  collecting_json_files: '导入中',
  building_sheet_index: '导入中',
  building_nc_index: '导入中',
  awaiting_first_part: '导入中',
  part_enriching: '补齐中',
  requirement_syncing: '同步物料',
  completed: '导入成功',
  partial_failed: '部分失败',
  failed: '导入失败'
}
function moldZipImportProgressDataFromWidget(widget) {
  const source = record(widget)
  if (!source) return null
  const type = firstText(source.type, source.widgetType, source.widget_type)
  if (!['production_mold_zip_import_progress', 'production.mold_zip.import_progress', 'mold_zip_import_progress'].includes(type)) return null
  return normalizeMoldZipProgress(record(source.data) || source)
}
function moldZipStateImports(state = {}) {
  const source = state.productionMoldZipImports
    || state.production_mold_zip_imports
    || state.productionMoldZipImport
    || state.production_mold_zip_import
  if (Array.isArray(source)) return source.map((item) => normalizeMoldZipProgress(item)).filter(moldZipProgressKey)
  const item = record(source)
  return item ? [normalizeMoldZipProgress(item)].filter(moldZipProgressKey) : []
}
function moldZipProgressKey(progress = {}) {
  return firstText(progress.taskId, progress.task_id, progress.moldNo, progress.mold_no, progress.zipFileName, progress.zip_file_name)
}
function mergeMoldZipStateProgressMessages(sourceMessages = [], state = {}) {
  const imports = moldZipStateImports(state)
  if (!imports.length) return sourceMessages
  let merged = [...sourceMessages]
  imports.forEach((progress) => {
    const progressKey = moldZipProgressKey(progress)
    const index = merged.findIndex((message) => {
      const existing = record(message.moldZipImportProgress)
      return existing && moldZipProgressKey(existing) === progressKey
    })
    const message = normalizeMessage({
      id: `mold-zip-progress-${progressKey}`,
      role: 'assistant',
      content: '',
      widgets: [{ type: 'production_mold_zip_import_progress', data: progress }]
    })
    if (index >= 0) {
      merged[index] = normalizeMessage({
        ...merged[index],
        widgets: [{ type: 'production_mold_zip_import_progress', data: progress }]
      })
    } else {
      merged = [...merged, message]
    }
    merged = upsertMoldZipSummaryIntoMessages(merged, progress)
  })
  return merged.filter(messageHasDisplayContent)
}
function moldZipSummaryMessageId(progress = {}) {
  const key = moldZipProgressKey(progress)
  const status = normalizeMoldZipStatus(progress)
  return key && ['completed', 'partial_failed', 'failed'].includes(status)
    ? `mold-zip-summary-${key}-${status}`
    : ''
}
function moldZipSummaryContent(progress = {}) {
  const source = normalizeMoldZipProgress(progress)
  const status = normalizeMoldZipStatus(source)
  const name = moldZipProgressTitle(source)
  const failed = numberValue(source.failedPartCount, 0)
  if (status === 'completed') return `${name} 导入成功，已补齐 ${numberValue(source.successPartCount, 0)}/${numberValue(source.totalJsonFiles, 0)} 个零件。`
  if (status === 'partial_failed') return `${name} 部分导入，失败 ${failed} 个，请查看失败摘要后处理。`
  if (status === 'failed') return `${name} 导入失败，请查看失败摘要后处理。`
  return ''
}
function moldZipSummaryCreatedAt(progress = {}) {
  return firstText(progress.completedAt, progress.completed_at, progress.updatedAt, progress.updated_at, progress.createdAt, progress.created_at, new Date().toISOString())
}
function upsertMoldZipSummaryIntoMessages(sourceMessages = [], progress = {}) {
  const id = moldZipSummaryMessageId(progress)
  const content = moldZipSummaryContent(progress)
  if (!id || !content) return sourceMessages
  const message = normalizeMessage({
    id,
    role: 'assistant',
    content,
    createdAt: moldZipSummaryCreatedAt(progress)
  })
  const existingIndex = sourceMessages.findIndex((item) => firstText(item.id, item.messageId) === id)
  if (existingIndex >= 0) {
    const next = [...sourceMessages]
    next[existingIndex] = message
    return next
  }
  const name = moldZipProgressTitle(progress)
  const hasBackendSummary = sourceMessages.some((item) => {
    const text = firstText(item.content, item.text)
    return text.includes(name) && /导入成功|部分导入|导入失败/.test(text)
  })
  if (hasBackendSummary) return sourceMessages
  const progressIndex = sourceMessages.findIndex((item) => {
    const existing = record(item.moldZipImportProgress)
    return existing && moldZipProgressKey(existing) === moldZipProgressKey(progress)
  })
  if (progressIndex < 0) return [...sourceMessages, message]
  const next = [...sourceMessages]
  next.splice(progressIndex + 1, 0, message)
  return next
}
function upsertMoldZipSummaryMessage(progress = {}) {
  messages.value = upsertMoldZipSummaryIntoMessages(messages.value, progress).filter(messageHasDisplayContent)
  scrollToBottom()
}
function moldZipField(source = {}, fallback = {}, ...keys) {
  for (const key of keys) {
    const value = source[key]
    if (value !== undefined && value !== null && value !== '') return value
  }
  for (const key of keys) {
    const value = fallback[key]
    if (value !== undefined && value !== null && value !== '') return value
  }
  return ''
}
function normalizeMoldZipStatus(progress = {}) {
  const status = firstText(progress.status, progress.state, 'pending').toLowerCase()
  const stage = firstText(progress.currentStage, progress.current_stage)
  const total = numberValue(progress.totalJsonFiles ?? progress.total_json_files, 0)
  const success = numberValue(progress.successPartCount ?? progress.success_part_count, 0)
  const failed = numberValue(progress.failedPartCount ?? progress.failed_part_count, 0)
  const processed = numberValue(progress.processedPartCount ?? progress.processed_part_count, success + failed)
  const hasUnfinished = total > 0 && success + failed < total
  const hasPartSignal = stage === 'part_enriching' || Boolean(firstText(progress.currentPartNo, progress.current_part_no)) || processed > 0
  const error = firstText(progress.errorSummary, progress.error_summary, progress.error)
  if (status === 'partial_failed' && !hasUnfinished) return 'partial_failed'
  if (status === 'completed' && !hasUnfinished) return 'completed'
  if ((status === 'completed' || status === 'partial_failed') && hasUnfinished && hasPartSignal && !error) return 'part_enriching'
  if (status === 'failed' && total > 0 && processed < total && failed <= 0 && !error) return 'part_enriching'
  return status
}
function normalizeMoldZipStage(progress = {}) {
  const status = normalizeMoldZipStatus(progress)
  const stage = firstText(progress.currentStage, progress.current_stage)
  if (['completed', 'partial_failed', 'failed'].includes(status)) return status
  if (status === 'part_enriching' && ['completed', 'partial_failed', 'failed'].includes(stage)) return 'part_enriching'
  return stage || status
}
function normalizeMoldZipProgress(source = {}, fallback = {}) {
  const success = numberValue(moldZipField(source, fallback, 'successPartCount', 'success_part_count'), 0)
  const failed = numberValue(moldZipField(source, fallback, 'failedPartCount', 'failed_part_count'), 0)
  const rawStatus = firstText(moldZipField(source, fallback, 'status', 'state'), 'pending').toLowerCase()
  const terminalStatus = ['completed', 'partial_failed'].includes(rawStatus)
  const sourceStatusText = firstText(source.statusText, source.status_text)
  const fallbackStatusText = rawStatus === firstText(fallback.status, fallback.state).toLowerCase()
    ? firstText(fallback.statusText, fallback.status_text)
    : ''
  const sourceCurrentPartNo = firstText(source.currentPartNo, source.current_part_no)
  const progress = {
    taskId: firstText(moldZipField(source, fallback, 'taskId', 'task_id', 'id')),
    moldId: moldZipField(source, fallback, 'moldId', 'mold_id'),
    moldNo: firstText(moldZipField(source, fallback, 'moldNo', 'mold_no')),
    zipFileName: firstText(moldZipField(source, fallback, 'zipFileName', 'zip_file_name', 'fileName', 'file_name', 'name')),
    status: rawStatus,
    statusText: firstText(sourceStatusText, fallbackStatusText),
    currentStage: firstText(moldZipField(source, fallback, 'currentStage', 'current_stage')),
    currentPartNo: terminalStatus && !sourceCurrentPartNo ? '' : firstText(sourceCurrentPartNo, moldZipField(source, fallback, 'currentPartNo', 'current_part_no')),
    totalJsonFiles: numberValue(moldZipField(source, fallback, 'totalJsonFiles', 'total_json_files'), 0),
    skeletonCreatedCount: numberValue(moldZipField(source, fallback, 'skeletonCreatedCount', 'skeleton_created_count'), 0),
    processedPartCount: numberValue(moldZipField(source, fallback, 'processedPartCount', 'processed_part_count'), success + failed),
    successPartCount: success,
    failedPartCount: failed,
    errorSummary: firstText(moldZipField(source, fallback, 'errorSummary', 'error_summary', 'error', 'reason'))
  }
  progress.status = normalizeMoldZipStatus(progress)
  progress.currentStage = normalizeMoldZipStage(progress)
  return progress
}
function moldZipProgressPercent(progress = {}) {
  const source = normalizeMoldZipProgress(progress)
  const status = normalizeMoldZipStatus(source)
  const stage = normalizeMoldZipStage(source)
  if (['completed', 'partial_failed', 'failed'].includes(status)) return 100
  if (stage === 'requirement_syncing' || status === 'requirement_syncing') return 99
  if (Object.prototype.hasOwnProperty.call(MOLD_ZIP_STAGE_PERCENT, stage)) return MOLD_ZIP_STAGE_PERCENT[stage]
  const total = numberValue(source.totalJsonFiles, 0)
  if (stage === 'part_enriching' || status === 'part_enriching') {
    if (total <= 0) return 10
    const done = Math.max(numberValue(source.processedPartCount, 0), numberValue(source.successPartCount, 0) + numberValue(source.failedPartCount, 0))
    return Math.round(Math.min(95, Math.max(10, 10 + (done / total) * 85)) * 10) / 10
  }
  if (total <= 0) return 1
  return Math.round(Math.min(99, Math.max(1, (numberValue(source.processedPartCount, 0) / total) * 100)) * 10) / 10
}
function moldZipProgressPercentLabel(progress = {}) {
  const percent = moldZipProgressPercent(progress)
  return percent >= 100 || Number.isInteger(percent) ? `${Math.round(percent)}%` : `${percent.toFixed(1)}%`
}
function moldZipProgressTitle(progress = {}) {
  return displayValue(firstText(progress.moldNo, progress.zipFileName, progress.fileName, progress.file_name), '模具 ZIP')
}
function moldZipStageLabel(progress = {}) {
  return MOLD_ZIP_STAGE_LABELS[normalizeMoldZipStage(progress)] || '导入中'
}
function moldZipStatusLabel(progress = {}) {
  return firstText(progress.statusText, progress.status_text, MOLD_ZIP_STATUS_LABELS[normalizeMoldZipStatus(progress)], '导入中')
}
function moldZipProgressStatusClass(progress = {}) {
  const status = normalizeMoldZipStatus(progress)
  if (status === 'completed') return 'is-success'
  if (status === 'partial_failed') return 'is-warning'
  if (status === 'failed') return 'is-error'
  return 'is-running'
}
function moldZipProgressStats(progress = {}) {
  const source = normalizeMoldZipProgress(progress)
  return [
    { label: '当前零件', value: displayValue(source.currentPartNo, '-') },
    { label: '骨架落库', value: `${numberValue(source.skeletonCreatedCount, 0)}/${numberValue(source.totalJsonFiles, 0)}` },
    { label: '已补齐', value: `${numberValue(source.successPartCount, 0)}/${numberValue(source.totalJsonFiles, 0)}` },
    { label: '失败数', value: numberValue(source.failedPartCount, 0) }
  ]
}
function moldZipProgressError(progress = {}) {
  return firstText(progress.errorSummary, progress.error_summary)
}
function costSheetPreviewDataFromWidget(widget) {
  const source = record(widget)
  if (!source || firstText(source.type) !== 'production_cost_sheet_preview') return null
  return normalizeCostSheetPreview(record(source.data) || source, '核算清单')
}
function costSheetPreplanResultDataFromWidget(widget) {
  const source = record(widget)
  if (!source || firstText(source.type) !== 'production_cost_sheet_preplan_result') return null
  return record(source.data) || source
}
function costSheetDueConfirmationResultDataFromWidget(widget) {
  const source = record(widget)
  if (!source) return null
  const type = firstText(source.type)
  const data = record(source.data) || source
  if (type === 'production_cost_sheet_due_confirmation_result') return data
  if (type === 'production_cost_sheet_preplan_result') {
    const kind = firstText(data.resultKind, data.result_kind, data.confirmationType, data.confirmation_type, data.source)
    if (kind === 'due_confirmation' || kind === 'outsource_due_confirmation' || data.isDueConfirmation === true || data.is_due_confirmation === true) return data
  }
  return null
}
function costSheetPreplanProgressDataFromWidget(widget) {
  const source = record(widget)
  if (!source || firstText(source.type) !== 'production_cost_sheet_preplan_progress') return null
  const data = record(source.data) || source
  const status = firstText(data.status, data.statusText, data.status_text, data.currentStage, data.current_stage).toLowerCase()
  return {
    ...data,
    statusText: firstText(data.statusText, data.status_text, COST_SHEET_PREPLAN_STAGE_LABELS[status]),
    currentStageText: firstText(data.currentStageText, data.current_stage_text, COST_SHEET_PREPLAN_STAGE_LABELS[status])
  }
}
function normalizeCostSheetPreview(response = {}, fallbackFileName = '核算清单') {
  const source = record(response.data) || record(response.preview) || record(response.workbook) || response
  const fileInfo = record(source.file) || {}
  const workflow = record(source.workflow) || {}
  const directSheets = normalizeList(source.sheets || source.sheetList || source.sheet_list || source.worksheets)
  const fileSources = normalizeList(source.files)
  const batchSheets = fileSources.flatMap((fileSource, fileIndex) => {
    const batchFileName = firstText(
      fileSource.fileName,
      fileSource.file_name,
      fileSource.originalFilename,
      fileSource.original_filename,
      fileSource.name,
      `核算清单 ${fileIndex + 1}`
    )
    return normalizeList(fileSource.sheets || fileSource.sheetList || fileSource.sheet_list || fileSource.worksheets)
      .map((sheet, sheetIndex) => ({
        ...sheet,
        name: `${batchFileName} / ${firstText(sheet.name, sheet.sheetName, sheet.sheet_name, sheet.title, `Sheet ${sheetIndex + 1}`)}`
      }))
  })
  const sheetsValue = directSheets.length > 0 ? directSheets : batchSheets
  const fallbackRows = normalizeList(source.rows || source.previewRows || source.preview_rows || source.dataRows || source.data_rows || source.records || source.tableRows || source.table_rows)
  const fallbackSheet = !sheetsValue.length && fallbackRows.length ? [source] : []
  const sheets = (sheetsValue.length ? sheetsValue : fallbackSheet).map(normalizeCostSheetSheet)
  return {
    id: firstText(source.id, source.previewId, source.preview_id, workflow.uploadId, workflow.upload_id, source.uploadId, source.upload_id, fileInfo.id),
    uploadId: firstText(workflow.uploadId, workflow.upload_id, source.uploadId, source.upload_id, source.fileId, source.file_id, fileInfo.uploadId, fileInfo.upload_id, fileInfo.id),
    fileName: firstText(source.fileName, source.file_name, source.originalFilename, source.original_filename, source.name, source.title, fileInfo.fileName, fileInfo.file_name, fileInfo.originalFilename, fileInfo.original_filename, fallbackFileName),
    workflowStatus: firstText(workflow.status, workflow.workflowStatus, workflow.workflow_status, source.workflowStatus, source.workflow_status),
    fileCount: numberValue(workflow.fileCount ?? workflow.file_count ?? source.fileCount ?? source.file_count, fileSources.length || (sheets.length ? 1 : 0)),
    files: fileSources,
    inspectionItems: normalizeList(workflow.inspectionItems || workflow.inspection_items || source.inspectionItems || source.inspection_items),
    partOutsourceSubmittedKeys: normalizeList(workflow.partOutsourceSubmittedKeys || workflow.part_outsource_submitted_keys || source.partOutsourceSubmittedKeys || source.part_outsource_submitted_keys),
    partOutsourceSubmittedDetails: normalizeList(workflow.partOutsourceSubmittedDetails || workflow.part_outsource_submitted_details || source.partOutsourceSubmittedDetails || source.part_outsource_submitted_details),
    partOutsourceDueTimes: record(workflow.partOutsourceDueTimes || workflow.part_outsource_due_times || source.partOutsourceDueTimes || source.part_outsource_due_times) || {},
    moldDueTimes: record(workflow.moldDueTimes || workflow.mold_due_times || source.moldDueTimes || source.mold_due_times) || {},
    outsourceDueConfirmedAt: firstText(workflow.outsourceDueConfirmedAt, workflow.outsource_due_confirmed_at, source.outsourceDueConfirmedAt, source.outsource_due_confirmed_at),
    summary: record(source.summary) || record(source.totals) || record(sheets[0]?.summary) || {},
    sheets
  }
}
function normalizeCostSheetSheet(sheet = {}, index = 0) {
  const table = record(sheet.table) || record(sheet.data) || {}
  const rows = normalizeList(sheet.rows || sheet.previewRows || sheet.preview_rows || sheet.dataRows || sheet.data_rows || sheet.records || sheet.tableRows || sheet.table_rows || table.rows || table.data)
  const rawColumns = normalizeList(sheet.columns || sheet.headers || sheet.fields || sheet.schema?.columns || table.columns || table.headers)
  const keys = rawColumns.length
    ? rawColumns.map((column, columnIndex) => {
      const raw = typeof column === 'string' ? { key: column, label: column } : column
      return firstText(raw.key, raw.dataIndex, raw.data_index, raw.prop, raw.field, raw.name, raw.label, raw.title, `col_${columnIndex}`)
    })
    : Array.isArray(rows[0])
      ? rows[0].map((_, columnIndex) => `col_${columnIndex}`)
      : Object.keys(record(rows[0]) || {})
  const columns = keys.map((key, columnIndex) => {
    const raw = typeof rawColumns[columnIndex] === 'string'
      ? { label: rawColumns[columnIndex], key: rawColumns[columnIndex] }
      : rawColumns[columnIndex] || {}
    return {
      key,
      label: firstText(raw.label, raw.title, raw.name, raw.header, key)
    }
  })
  const normalizedRows = normalizeCostSheetRows(rows, columns)
  return {
    name: firstText(sheet.name, sheet.sheetName, sheet.sheet_name, sheet.title, `Sheet ${index + 1}`),
    summary: record(sheet.summary) || {},
    rowCount: numberValue(sheet.rowCount || sheet.row_count || sheet.totalRows || sheet.total_rows, normalizedRows.length),
    columnCount: numberValue(sheet.columnCount || sheet.column_count || sheet.totalColumns || sheet.total_columns, columns.length),
    columns,
    rows: normalizedRows
  }
}
function normalizeCostSheetRows(rows = [], columns = []) {
  return normalizeList(rows).flatMap((row) => {
    if (Array.isArray(row)) {
      const next = {}
      row.forEach((value, index) => {
        next[columns[index]?.key || `col_${index}`] = value
        next[`col_${index + 1}`] = value
      })
      return [next]
    }
    const source = record(row)
    if (!source) return row === undefined || row === null ? [] : [{ value: row }]
    const values = record(source.values) || record(source.valueMap) || record(source.value_map) || record(source.cells) || record(source.data)
    if (values) {
      const next = {}
      columns.forEach((column, index) => {
        const key = firstText(column.key)
        const label = firstText(column.label)
        next[key] = values[key] ?? values[label] ?? values[String(index)] ?? values[String(index + 1)] ?? values[`col_${index}`] ?? values[`col_${index + 1}`] ?? source[key] ?? source[label]
      })
      return [next]
    }
    const cells = normalizeList(source.cells || source.values || source.row || source.items)
    if (cells.length) {
      const next = {}
      cells.forEach((cell, index) => {
        const value = costSheetCellRawValue(cell)
        next[columns[index]?.key || `col_${index}`] = value
        next[`col_${index + 1}`] = value
      })
      return [next]
    }
    return [source]
  })
}
function normalizeCostSheetInspectionItem(item = {}, index = 0) {
  const source = record(item) || {}
  const part = record(source.part) || {}
  const mold = record(source.mold) || {}
  const project = record(source.project) || {}
  const operations = normalizeCostSheetInspectionOperations(source).map((operation, opIndex) => {
    const raw = record(operation) || {}
    return {
      sequence: firstText(raw.sequence, raw.seq, raw.no, raw.index, raw.orderNo, raw.order_no, opIndex + 1),
      name: firstText(raw.operationNameZh, raw.operation_name_zh, raw.operationNameCn, raw.operation_name_cn, raw.nameZh, raw.name_zh, raw.name, raw.operationName, raw.operation_name, raw.processName, raw.process_name, raw.cnName, raw.cn_name, raw.label),
      code: firstText(raw.code, raw.operationCode, raw.operation_code, raw.processCode, raw.process_code, raw.enCode, raw.en_code),
      hours: formatCostSheetHour(firstText(raw.accountingHours, raw.accounting_hours, raw.standardHours, raw.standard_hours, raw.workHours, raw.work_hours, raw.hours, raw.duration)),
      referencePrice: formatCostSheetMoney(firstText(raw.referencePrice, raw.reference_price, raw.referenceAmount, raw.reference_amount, raw.price, raw.amount))
    }
  })
  const moldNo = firstText(source.moldNo, source.mold_no, source.mouldNo, source.mould_no, source.moldCode, source.mold_code, mold.moldNo, mold.mold_no, mold.code, mold.name)
  const projectNo = firstText(
    source.projectNo,
    source.project_no,
    source.projectCode,
    source.project_code,
    project.projectNo,
    project.project_no,
    project.code,
    project.name,
    moldNo.match(/^M\d+/i)?.[0],
    moldNo
  )
  const partNo = firstText(source.partNo, source.part_no, source.partCode, source.part_code, source.itemNo, source.item_no, source.code, part.partNo, part.part_no, part.code)
  const partName = firstText(source.partName, source.part_name, source.itemName, source.item_name, source.name, part.partName, part.part_name, part.name)
  const sequence = firstText(source.sourceSequence, source.source_sequence, source.sequence, source.seq, source.rowIndex, source.row_index, source.rowNo, source.row_no, source.index, index + 1)
  // The service accepts this canonical key. Keeping it aligned with Web prevents
  // a row from appearing selectable but being ignored when the outsource action submits.
  const key = moldNo && partNo ? `${moldNo}::${partNo}`.toUpperCase() : ''
  const operationCount = numberValue(firstText(source.operationCount, source.operation_count, source.processCount, source.process_count), operations.length)
  return {
    ...source,
    key,
    outsourceKey: key,
    projectNo,
    moldNo,
    partNo,
    partName,
    sequence,
    material: firstText(source.material, source.materialName, source.material_name, part.material),
    specification: firstText(source.specification, source.spec, source.size, source.model, part.specification, part.spec),
    quantity: firstText(source.quantity, source.qty, source.count, part.quantity, part.qty),
    weight: formatCostSheetWeight(firstText(source.weight, source.weightKg, source.weight_kg, source.totalWeight, source.total_weight, part.weight)),
    processRoute: firstText(source.processRoute, source.process_route, source.route, source.routeText, source.route_text, source.processPath, source.process_path),
    operationCount,
    accountingHours: formatCostSheetHour(firstText(source.accountingHours, source.accounting_hours, source.totalHours, source.total_hours, source.workHours, source.work_hours)),
    referenceTotalAmount: formatCostSheetMoney(firstText(source.referenceTotalAmount, source.reference_total_amount, source.accountingTotalAmount, source.accounting_total_amount, source.totalAmount, source.total_amount)),
    isSharedBoard: Boolean(source.isSharedBoard || source.is_shared_board),
    isSharedBoardChild: Boolean(source.isSharedBoardChild || source.is_shared_board_child),
    sharedGroupCode: firstText(source.sharedGroupCode, source.shared_group_code, source.sharedParentPartNo, source.shared_parent_part_no, partNo),
    sharedParentPartNo: firstText(source.sharedParentPartNo, source.shared_parent_part_no),
    sharedMembers: normalizeList(source.sharedMembers || source.shared_members),
    operations
  }
}
function normalizeCostSheetInspectionItems(items = []) {
  const normalizedByKey = new Map()
  normalizeList(items).forEach((item, index) => {
    const normalized = normalizeCostSheetInspectionItem(item, index)
    if (normalized.key && !normalizedByKey.has(normalized.key)) normalizedByKey.set(normalized.key, normalized)
  })
  // Old records contain child boards only under the master board. Add them only
  // when the API did not already return the dedicated child row.
  Array.from(normalizedByKey.values()).forEach((parent) => {
    if (costSheetInspectionIsSharedChild(parent)) return
    parent.sharedMembers.forEach((member, index) => {
      const child = normalizeCostSheetInspectionItem({
        ...member,
        projectNo: parent.projectNo,
        moldNo: parent.moldNo,
        isSharedBoardChild: true,
        sharedParentPartNo: parent.partNo,
        sharedGroupCode: parent.sharedGroupCode || parent.partNo
      }, index)
      if (child.key && !normalizedByKey.has(child.key)) normalizedByKey.set(child.key, child)
    })
  })
  return Array.from(normalizedByKey.values()).map((item, index) => ({ ...item, displaySequence: index + 1 }))
}
function costSheetInspectionIsSharedChild(item = {}) {
  return Boolean(item.isSharedBoardChild || item.is_shared_board_child)
}
function costSheetInspectionSharedGroupKey(item = {}) {
  if (!item.moldNo) return ''
  const groupCode = firstText(item.sharedGroupCode, item.shared_group_code, item.sharedParentPartNo, item.shared_parent_part_no)
  return groupCode ? `${item.moldNo}::${groupCode}`.toUpperCase() : ''
}
function costSheetInspectionSharedChildren(item = {}) {
  const groupKey = costSheetInspectionSharedGroupKey(item)
  if (!groupKey || costSheetInspectionIsSharedChild(item)) return []
  return activeInspectionItems.value.filter((candidate) => (
    costSheetInspectionIsSharedChild(candidate)
    && costSheetInspectionSharedGroupKey(candidate) === groupKey
  ))
}
function costSheetInspectionItemsIncludingSharedChildren(items = []) {
  return normalizeList(items).flatMap((item) => [item, ...costSheetInspectionSharedChildren(item)])
}
function costSheetInspectionSharedChildCount(item = {}) {
  return costSheetInspectionSharedChildren(item).length
}
function costSheetInspectionBoardLabel(item = {}) {
  return costSheetInspectionIsSharedChild(item) ? '子板（随主板）' : '否'
}
function costSheetInspectionSharedBoardExpanded(item = {}) {
  return expandedCostSheetSharedPartKeys.value.includes(item.key)
}
function toggleCostSheetInspectionSharedBoard(item = {}) {
  const key = firstText(item.key)
  if (!key) return
  const next = new Set(expandedCostSheetSharedPartKeys.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedCostSheetSharedPartKeys.value = Array.from(next)
}
function normalizeCostSheetInspectionOperations(source = {}) {
  const explicit = normalizeList(
    source.operations
      || source.operationDetails
      || source.operation_details
      || source.operationList
      || source.operation_list
      || source.processOperations
      || source.process_operations
      || source.processDetails
      || source.process_details
      || source.procedureDetails
      || source.procedure_details
  )
  if (explicit.length) return explicit
  const nestedPart = record(source.part) || {}
  const nested = normalizeList(
    nestedPart.operations
      || nestedPart.operationDetails
      || nestedPart.operation_details
      || nestedPart.operationList
      || nestedPart.operation_list
      || nestedPart.processOperations
      || nestedPart.process_operations
  )
  return nested
}
function formatCostSheetWeight(value) {
  const text = firstText(value)
  if (!text) return ''
  return /kg$/i.test(text) ? text : `${text} kg`
}
function formatCostSheetHour(value) {
  const text = firstText(value)
  if (!text && text !== 0) return ''
  return /h$/i.test(String(text)) ? String(text) : `${text} h`
}
function formatCostSheetMoney(value) {
  const text = firstText(value)
  if (!text && text !== 0) return ''
  return text
}
function costSheetNumericValue(value) {
  if (value === undefined || value === null || value === '') return null
  const number = Number(typeof value === 'number' ? value : String(value).replace(/[^0-9.+-]/g, ''))
  return Number.isFinite(number) ? number : null
}
function costSheetItemHasPositiveProcessHours(item = {}) {
  const explicit = item.hasPositiveProcessHours ?? item.has_positive_process_hours
  if (typeof explicit === 'boolean') return explicit
  if (typeof explicit === 'string' && ['true', 'false', '1', '0'].includes(explicit.trim().toLowerCase())) {
    return ['true', '1'].includes(explicit.trim().toLowerCase())
  }
  const totalHours = costSheetNumericValue(firstText(item.totalHours, item.total_hours, item.accountingHours, item.accounting_hours))
  if (totalHours !== null && totalHours > 0) return true
  return normalizeList(item.operations || item.operationDetails || item.operation_details).some((operation) => {
    const raw = record(operation) || {}
    const hours = costSheetNumericValue(firstText(raw.accountingHours, raw.accounting_hours, raw.standardHours, raw.standard_hours, raw.workHours, raw.work_hours, raw.hours, raw.duration))
    return hours !== null && hours > 0
  })
}
function costSheetItemHasSchedulableOperations(item = {}) {
  const operationCount = costSheetNumericValue(firstText(item.operationCount, item.operation_count, item.processCount, item.process_count)) || 0
  if (operationCount > 0 || normalizeList(item.operations || item.operationDetails || item.operation_details).length > 0) return true
  return Boolean(firstText(item.processRoute, item.process_route, item.individualProcessRoute, item.individual_process_route))
}
function costSheetItemDefaultsToPartOutsource(item = {}) {
  if (costSheetInspectionIsSharedChild(item) && !costSheetItemHasSchedulableOperations(item)) return false
  const explicit = item.defaultPartOutsourceSelected ?? item.default_part_outsource_selected
  if (typeof explicit === 'boolean') return explicit
  if (typeof explicit === 'string' && ['true', 'false', '1', '0'].includes(explicit.trim().toLowerCase())) {
    return ['true', '1'].includes(explicit.trim().toLowerCase())
  }
  return !costSheetItemHasPositiveProcessHours(item)
}
function costSheetDefaultPartOutsourceSelectionKeys(items = [], submittedKeys = []) {
  const submitted = new Set(normalizeList(submittedKeys).map((key) => firstText(key).toUpperCase()).filter(Boolean))
  items.forEach((item) => {
    if (item.partOutsourceSubmitted) submitted.add(costSheetPartKey(item))
  })
  const selected = new Set(items.filter(costSheetItemDefaultsToPartOutsource).map(costSheetPartKey).filter(Boolean))
  const groupKeys = new Set()
  items.forEach((item) => {
    const key = costSheetPartKey(item)
    const groupKey = costSheetInspectionSharedGroupKey(item)
    if (key && groupKey && selected.has(key)) groupKeys.add(groupKey)
  })
  items.forEach((item) => {
    const key = costSheetPartKey(item)
    const groupKey = costSheetInspectionSharedGroupKey(item)
    if (key && groupKey && groupKeys.has(groupKey)) selected.add(key)
  })
  return Array.from(selected).filter((key) => !submitted.has(key))
}
function costSheetInspectionDefaultCollapsedKeys(items = []) {
  const projectKeys = new Set()
  const moldKeys = new Set()
  normalizeList(items).forEach((item) => {
    if (costSheetInspectionIsSharedChild(item)) return
    const projectKey = firstText(item.projectNo, '-')
    projectKeys.add(projectKey)
    moldKeys.add(`${projectKey}::${firstText(item.moldNo, '-')}`)
  })
  return {
    projectKeys: Array.from(projectKeys),
    moldKeys: Array.from(moldKeys)
  }
}
function openCostSheetPreview(preview = {}) {
  activeCostSheetPreview.value = preview
  costSheetOutsourceError.value = ''
  const normalizedItems = normalizeCostSheetInspectionItems(preview.inspectionItems)
  const submittedKeys = [
    ...normalizeList(preview.partOutsourceSubmittedKeys || preview.part_outsource_submitted_keys),
    ...normalizedItems.filter((item) => item.partOutsourceSubmitted).map((item) => item.key)
  ]
  costSheetSelectedPartKeys.value = costSheetDefaultPartOutsourceSelectionKeys(normalizedItems, submittedKeys)
  const defaultCollapsedKeys = costSheetInspectionDefaultCollapsedKeys(normalizedItems)
  collapsedCostSheetProjectKeys.value = defaultCollapsedKeys.projectKeys
  collapsedCostSheetMoldKeys.value = defaultCollapsedKeys.moldKeys
  expandedCostSheetPartKey.value = ''
  expandedCostSheetSharedPartKeys.value = []
  costSheetOutsourceSearch.value = { projectNo: '', moldNo: '', part: '' }
  costSheetPartOutsourceDueTimes.value = record(preview.partOutsourceDueTimes || preview.part_outsource_due_times) || {}
  costSheetMoldDueTimes.value = costSheetPreviewMoldDueTimes(preview)
  costSheetDueTimesConfirmed.value = Boolean(firstText(preview.outsourceDueConfirmedAt, preview.outsource_due_confirmed_at))
  costSheetDueDate.value = ''
  costSheetDueTime.value = ''
  costSheetPreviewDialog.value?.open?.()
}
function costSheetDirectoryData(response = {}) {
  return record(response?.data?.data) || record(response?.data) || record(response) || {}
}
function costSheetDirectoryKey(directory = {}) {
  if (!directory) return ''
  const option = directory.option || directory
  return directory.kind === 'new_mold'
    ? `new_mold:${option.year || ''}:${option.moldPrefix || option.mold_prefix || ''}`
    : `repair_modify:${option.businessDate || option.business_date || ''}`
}
function costSheetDirectoryLabel(directory = {}) {
  const option = directory.option || directory
  return directory.kind === 'new_mold'
    ? `${option.year || ''}年 ${option.moldPrefix || option.mold_prefix || ''}`
    : `修模/改模 ${option.businessDate || option.business_date || ''}`
}
function costSheetDirectoryRequest(directory = {}) {
  const option = directory.option || directory
  return directory.kind === 'new_mold'
    ? { sourceType: 'new_mold', year: option.year, moldPrefix: option.moldPrefix || option.mold_prefix }
    : { sourceType: 'repair_modify', businessDate: option.businessDate || option.business_date }
}
function costSheetChildKey(directory = {}, child = {}) {
  return `${costSheetDirectoryKey(directory)}::${firstText(child.directoryKey, child.directory_key, child.directoryValue, child.directory_value, child.directoryName, child.directory_name)}`
}
function costSheetDirectoryMatches(directory = {}, query = '') {
  const normalized = String(query || '').trim().toLowerCase()
  return !normalized || costSheetDirectoryLabel(directory).toLowerCase().includes(normalized)
}
function costSheetDirectoryOptionCount(key) {
  const options = costSheetDirectoryOptions.value || {}
  return normalizeList(options[key]).length
}
async function loadCostSheetDirectoryOptions(showLoading = true) {
  if (!sessionId.value || (showLoading && costSheetDirectoryLoading.value)) return
  if (showLoading) {
    costSheetDirectoryLoading.value = true
    costSheetDirectoryError.value = ''
  }
  try {
    const res = await productionPlannerAiConversationApi.listCostSheetDirectoryOptions(sessionId.value)
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.message || '读取核算清单目录失败')
    costSheetDirectoryOptions.value = costSheetDirectoryData(res)
  } catch (error) {
    if (showLoading) costSheetDirectoryError.value = error?.message || '读取核算清单目录失败'
  } finally {
    if (showLoading) costSheetDirectoryLoading.value = false
  }
}
async function refreshCostSheetDirectoryChildren(directory, showLoading = true) {
  const key = costSheetDirectoryKey(directory)
  if (!key || costSheetDirectoryLoadingKey.value === key) return
  costSheetDirectoryError.value = ''
  if (showLoading) costSheetDirectoryLoadingKey.value = key
  try {
    const res = await productionPlannerAiConversationApi.listCostSheetDirectoryChildren(sessionId.value, costSheetDirectoryRequest(directory))
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.message || '读取下一级目录失败')
    costSheetDirectoryChildrenMap.value = { ...costSheetDirectoryChildrenMap.value, [key]: costSheetDirectoryData(res) }
  } catch (error) {
    if (showLoading) costSheetDirectoryError.value = error?.message || '读取下一级目录失败'
  } finally {
    if (showLoading && costSheetDirectoryLoadingKey.value === key) costSheetDirectoryLoadingKey.value = ''
  }
}
async function refreshCostSheetDirectoryChildFiles(directory, child, showLoading = true) {
  const key = costSheetChildKey(directory, child)
  if (!key || costSheetDirectoryChildLoadingKey.value === key) return null
  costSheetDirectoryError.value = ''
  if (showLoading) costSheetDirectoryChildLoadingKey.value = key
  try {
    const res = await productionPlannerAiConversationApi.listCostSheetDirectoryFiles(sessionId.value, { ...costSheetDirectoryRequest(directory), childDirectory: firstText(child.directoryValue, child.directory_value, child.directoryName, child.directory_name) })
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.message || '读取目录内核算清单失败')
    const data = costSheetDirectoryData(res)
    costSheetDirectoryChildFilesMap.value = { ...costSheetDirectoryChildFilesMap.value, [key]: data }
    return data
  } catch (error) {
    if (showLoading) costSheetDirectoryError.value = error?.message || '读取目录内核算清单失败'
    return null
  } finally {
    if (showLoading && costSheetDirectoryChildLoadingKey.value === key) costSheetDirectoryChildLoadingKey.value = ''
  }
}
async function openCostSheetDirectory(directory) {
  costSheetDirectoryActiveKey.value = costSheetDirectoryKey(directory)
  await refreshCostSheetDirectoryChildren(directory, true)
}
async function toggleCostSheetDirectoryChild(directory, child) {
  if (costSheetDirectorySelecting.value) return
  const key = costSheetChildKey(directory, child)
  if (costSheetDirectorySelectedKeys.value.includes(key)) {
    costSheetDirectorySelectedKeys.value = costSheetDirectorySelectedKeys.value.filter((item) => item !== key)
    return
  }
  const files = costSheetDirectoryChildFilesMap.value[key] || await refreshCostSheetDirectoryChildFiles(directory, child, true)
  if (!files) return
  const count = Number(files.fileCount || normalizeList(files.files).length || 0)
  if (!count) {
    costSheetDirectoryError.value = `${child.directoryName || '该目录'} 当前没有符合排产格式且尚可处理的核算清单。`
    return
  }
  costSheetDirectorySelectedKeys.value = [...costSheetDirectorySelectedKeys.value, key]
}
async function confirmCostSheetDirectorySelection() {
  if (costSheetDirectorySelecting.value || !costSheetDirectorySelectedEntries.value.length) return
  costSheetDirectorySelecting.value = true
  costSheetDirectoryError.value = ''
  try {
    for (const entry of costSheetDirectorySelectedEntries.value) {
      const files = normalizeList(entry.files.files)
      const res = await productionPlannerAiConversationApi.inspectCostSheetDirectory(sessionId.value, {
        ...costSheetDirectoryRequest(entry.directory),
        childDirectory: firstText(entry.child.directoryValue, entry.child.directory_value, entry.child.directoryName, entry.child.directory_name),
        fileKeys: files.map((file) => firstText(file.fileKey, file.file_key)).filter(Boolean)
      })
      if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.message || '核算清单目录校验失败')
      const displayName = `${costSheetDirectoryLabel(entry.directory)} / ${entry.child.directoryName || '目录'}（${files.length}份）`
      await finishCostSheetUpload(res, displayName, sessionId.value)
    }
    closeCostSheetDirectoryDialog()
    syncSidebarSummaries()
  } catch (error) {
    costSheetDirectoryError.value = error?.message || '核算清单目录校验失败'
  } finally {
    costSheetDirectorySelecting.value = false
  }
}
async function openCostSheetDirectoryDialog() {
  costSheetDirectoryOptions.value = null
  costSheetDirectoryError.value = ''
  costSheetDirectoryQuery.value = ''
  costSheetDirectoryActiveKey.value = ''
  costSheetDirectoryChildrenMap.value = {}
  costSheetDirectoryChildFilesMap.value = {}
  costSheetDirectorySelectedKeys.value = []
  costSheetDirectoryDialog.value?.open?.()
  await loadCostSheetDirectoryOptions(true)
  if (costSheetDirectoryRefreshTimer.value) clearInterval(costSheetDirectoryRefreshTimer.value)
  costSheetDirectoryRefreshTimer.value = setInterval(() => {
    if (!costSheetDirectoryDialog.value || !costSheetDirectoryOptions.value) return
    loadCostSheetDirectoryOptions(false)
    if (costSheetDirectoryActive.value) refreshCostSheetDirectoryChildren(costSheetDirectoryActive.value, false)
    costSheetDirectorySelectedEntries.value.forEach((entry) => refreshCostSheetDirectoryChildFiles(entry.directory, entry.child, false))
  }, 5000)
}
function closeCostSheetDirectoryDialog() {
  if (costSheetDirectorySelecting.value) return
  if (costSheetDirectoryRefreshTimer.value) {
    clearInterval(costSheetDirectoryRefreshTimer.value)
    costSheetDirectoryRefreshTimer.value = null
  }
  costSheetDirectoryDialog.value?.close?.()
}
function closeCostSheetPreview() {
  costSheetPreviewDialog.value?.close?.()
}
function costSheetPartKey(item = {}) {
  return firstText(item.key, item.outsourceKey, item.partOutsourceKey, item.part_outsource_key).toUpperCase()
}
function costSheetPartSelected(item = {}) {
  const key = costSheetPartKey(item)
  return Boolean(key && costSheetSelectedPartKeys.value.includes(key))
}
function toggleCostSheetPart(item = {}) {
  const key = costSheetPartKey(item)
  if (!key || costSheetSubmittedPartKeySet.value.has(key)) return
  const selected = new Set(costSheetSelectedPartKeys.value)
  const groupKey = costSheetInspectionSharedGroupKey(item)
  const relatedItems = groupKey
    ? activeInspectionItems.value.filter((candidate) => costSheetInspectionSharedGroupKey(candidate) === groupKey)
    : [item]
  const relatedKeys = relatedItems
    .map((candidate) => costSheetPartKey(candidate))
    .filter((candidateKey) => candidateKey && !costSheetSubmittedPartKeySet.value.has(candidateKey))
  const shouldSelect = !relatedKeys.every((candidateKey) => selected.has(candidateKey))
  relatedKeys.forEach((candidateKey) => {
    if (shouldSelect) selected.add(candidateKey)
    else selected.delete(candidateKey)
  })
  costSheetSelectedPartKeys.value = Array.from(selected)
}
function toggleCostSheetPartOperations(item = {}) {
  const key = costSheetPartKey(item)
  expandedCostSheetPartKey.value = expandedCostSheetPartKey.value === key ? '' : key
  if (expandedCostSheetPartKey.value) {
    costSheetInspectionScrollLeft.value = 1
    nextTick(() => { costSheetInspectionScrollLeft.value = 0 })
  }
}
function costSheetSelectedCountForItems(items = []) {
  return costSheetInspectionItemsIncludingSharedChildren(items).filter((item) => costSheetPartSelected(item)).length
}
function costSheetMoldReferenceTotal(mold = {}) {
  const total = costSheetInspectionItemsIncludingSharedChildren(mold.items)
    .reduce((sum, item) => sum + (costSheetNumericValue(item.referenceTotalAmount) || 0), 0)
  return total > 0 ? `¥${total.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '-'
}
function costSheetMoldDueValue(mold = {}) {
  return firstText(costSheetMoldDueTimes.value[firstText(mold.moldNo)], '')
}
function costSheetPartOutsourceDueValue(mold = {}) {
  const firstItem = normalizeList(mold.items)[0] || {}
  return firstText(
    costSheetPartOutsourceDueTimes.value[firstText(mold.moldNo)],
    costSheetPartOutsourceDueTimes.value[costSheetPartKey(firstItem)]
  )
}
function costSheetDueDatePart(value = '') {
  const text = firstText(value)
  return text ? text.slice(0, 10) : ''
}
function costSheetDueTimePart(value = '') {
  const text = firstText(value)
  return text.length >= 16 ? text.slice(11, 16) : ''
}
function costSheetSetMoldDueDate(mold = {}, event = {}) {
  const key = firstText(mold.moldNo)
  if (!key) return
  const date = event?.detail?.value || ''
  const current = costSheetMoldDueValue(mold)
  const time = costSheetDueTimePart(current) || currentTimeText()
  costSheetMoldDueTimes.value = { ...costSheetMoldDueTimes.value, [key]: date ? `${date} ${time}:00` : '' }
  costSheetDueTimesConfirmed.value = false
  persistCostSheetMoldDueTimes()
}
function costSheetSetMoldDueTime(mold = {}, event = {}) {
  const key = firstText(mold.moldNo)
  if (!key) return
  const time = event?.detail?.value || ''
  const current = costSheetMoldDueValue(mold)
  const date = costSheetDueDatePart(current) || todayDateText()
  costSheetMoldDueTimes.value = { ...costSheetMoldDueTimes.value, [key]: time ? `${date} ${time}:00` : '' }
  costSheetDueTimesConfirmed.value = false
  persistCostSheetMoldDueTimes()
}
function persistCostSheetMoldDueTimes() {
  const previousPreview = activeCostSheetPreview.value
  if (!previousPreview) return
  const updatedPreview = {
    ...previousPreview,
    moldDueTimes: { ...record(previousPreview.moldDueTimes || previousPreview.mold_due_times), ...costSheetMoldDueTimes.value }
  }
  activeCostSheetPreview.value = updatedPreview
  messages.value = messages.value.map((message) => (
    message.costSheetPreview === previousPreview ? { ...message, costSheetPreview: updatedPreview } : message
  ))
}
function costSheetSetOutsourceDueDate(mold = {}, event = {}) {
  const key = firstText(mold.moldNo)
  if (!key) return
  const date = event?.detail?.value || ''
  const current = costSheetPartOutsourceDueValue(mold)
  const time = costSheetDueTimePart(current) || currentTimeText()
  costSheetPartOutsourceDueTimes.value = { ...costSheetPartOutsourceDueTimes.value, [key]: date ? `${date} ${time}:00` : '' }
  costSheetDueTimesConfirmed.value = false
}
function costSheetSetOutsourceDueTime(mold = {}, event = {}) {
  const key = firstText(mold.moldNo)
  if (!key) return
  const time = event?.detail?.value || ''
  const current = costSheetPartOutsourceDueValue(mold)
  const date = costSheetDueDatePart(current) || todayDateText()
  costSheetPartOutsourceDueTimes.value = { ...costSheetPartOutsourceDueTimes.value, [key]: time ? `${date} ${time}:00` : '' }
  costSheetDueTimesConfirmed.value = false
}
function costSheetMoldSelectableItems(mold = {}) {
  return costSheetInspectionItemsIncludingSharedChildren(mold.items).filter((item) => !costSheetSubmittedPartKeySet.value.has(costSheetPartKey(item)))
}
function costSheetMoldAllSelected(mold = {}) {
  const items = costSheetMoldSelectableItems(mold)
  return items.length > 0 && items.every((item) => costSheetPartSelected(item))
}
function toggleCostSheetMoldSelection(mold = {}) {
  const items = costSheetMoldSelectableItems(mold)
  const shouldSelect = !costSheetMoldAllSelected(mold)
  const selected = new Set(costSheetSelectedPartKeys.value)
  items.forEach((item) => {
    const key = costSheetPartKey(item)
    if (!key) return
    if (shouldSelect) selected.add(key)
    else selected.delete(key)
  })
  costSheetSelectedPartKeys.value = Array.from(selected)
}
function costSheetInspectionGroupCollapsed(key) {
  return collapsedCostSheetProjectKeys.value.includes(firstText(key))
}
function costSheetInspectionMoldCollapsed(key) {
  return collapsedCostSheetMoldKeys.value.includes(firstText(key))
}
function toggleCostSheetCollapsedKey(listRef, key) {
  const value = firstText(key)
  if (!value) return
  const next = new Set(listRef.value)
  if (next.has(value)) next.delete(value)
  else next.add(value)
  listRef.value = Array.from(next)
}
function toggleCostSheetInspectionGroup(key) {
  toggleCostSheetCollapsedKey(collapsedCostSheetProjectKeys, key)
  expandedCostSheetPartKey.value = ''
}
function toggleCostSheetInspectionMold(key) {
  toggleCostSheetCollapsedKey(collapsedCostSheetMoldKeys, key)
  expandedCostSheetPartKey.value = ''
}
function costSheetDueConfirmationPayload() {
  const items = activeInspectionItems.value
  const moldDueTimes = {}
  const partOutsourceDueTimes = {}
  const missingMolds = []
  const missingParts = []
  const invalidMolds = []
  const plannedDueTime = costSheetPlannedDueTimeText()
  const moldNos = Array.from(new Set(items.map((item) => firstText(item.moldNo)).filter(Boolean)))

  moldNos.forEach((moldNo) => {
    const moldDueTime = firstText(costSheetMoldDueTimes.value[moldNo])
    if (!moldDueTime) missingMolds.push(moldNo)
    else moldDueTimes[moldNo] = moldDueTime
  })
  items.forEach((item) => {
    const partKey = costSheetPartKey(item)
    const moldNo = firstText(item.moldNo)
    const outsourceDueTime = firstText(
      costSheetPartOutsourceDueTimes.value[partKey],
      costSheetPartOutsourceDueTimes.value[moldNo],
      plannedDueTime
    )
    const moldDueTime = firstText(costSheetMoldDueTimes.value[moldNo])
    if (!partKey || !outsourceDueTime) {
      if (partKey) missingParts.push(partKey)
      return
    }
    partOutsourceDueTimes[partKey] = outsourceDueTime
    if (moldDueTime && outsourceDueTime > moldDueTime && !invalidMolds.includes(moldNo)) {
      invalidMolds.push(moldNo)
    }
  })
  return { plannedDueTime, moldDueTimes, partOutsourceDueTimes, missingMolds, missingParts, invalidMolds }
}
async function confirmCostSheetDueTimes() {
  costSheetOutsourceError.value = ''
  const preview = activeCostSheetPreview.value
  const uploadId = firstText(preview.uploadId, preview.upload_id)
  if (!uploadId) {
    costSheetOutsourceError.value = '当前核算清单缺少上传标识，请重新上传'
    return
  }
  if (!sessionId.value) {
    costSheetOutsourceError.value = '当前会话不存在，请重新进入会话'
    return
  }
  const payload = costSheetDueConfirmationPayload()
  if (payload.missingMolds.length || payload.missingParts.length) {
    const messages = []
    if (payload.missingMolds.length) messages.push(`缺少模具交期：${payload.missingMolds.slice(0, 5).join('、')}`)
    if (payload.missingParts.length) messages.push(`缺少委外交期：${payload.missingParts.slice(0, 5).join('、')}`)
    costSheetOutsourceError.value = `请先补齐交期后再确认：${messages.join('；')}`
    return
  }
  if (payload.invalidMolds.length) {
    costSheetOutsourceError.value = `委外交期不能晚于模具交期：${payload.invalidMolds.slice(0, 3).join('、')}`
    return
  }
  if (costSheetDueTimesSaving.value || costSheetLaunching.value) return
  costSheetDueTimesSaving.value = true
  try {
    const res = await productionPlannerAiConversationApi.saveCostSheetDueTimes(sessionId.value, uploadId, payload)
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.message || '确认交期失败')
    const updatedPreview = {
      ...preview,
      moldDueTimes: payload.moldDueTimes,
      partOutsourceDueTimes: payload.partOutsourceDueTimes,
      partOutsourceDueTime: payload.plannedDueTime,
      outsourceDueConfirmedAt: new Date().toISOString()
    }
    activeCostSheetPreview.value = updatedPreview
    messages.value = messages.value.map((message) => (
      message.costSheetPreview === preview ? { ...message, costSheetPreview: updatedPreview } : message
    ))
    costSheetDueTimesConfirmed.value = true
    toast.showSuccessToast('交期已确认')
  } catch (error) {
    costSheetOutsourceError.value = error?.message || '确认交期失败'
  } finally {
    costSheetDueTimesSaving.value = false
  }
}
async function launchSelectedCostSheetOutsource() {
  costSheetOutsourceError.value = ''
  const uploadId = firstText(activeCostSheetPreview.value.uploadId, activeCostSheetPreview.value.upload_id)
  if (!uploadId) {
    costSheetOutsourceError.value = '当前核算清单缺少上传标识，请重新上传'
    return
  }
  if (!sessionId.value) {
    costSheetOutsourceError.value = '当前会话不存在，请重新进入会话'
    return
  }
  if (!costSheetSelectedPartKeys.value.length) {
    costSheetOutsourceError.value = '请先选择需要委外的零件'
    return
  }
  if (!costSheetDueTimesConfirmed.value) {
    costSheetOutsourceError.value = '请先点击“确认交期”，待委外交期落库后再进行委外'
    return
  }
  const selectedItems = activeInspectionItems.value.filter((item) => costSheetSelectedPartKeys.value.includes(costSheetPartKey(item)))
  const plannedDueTime = costSheetPlannedDueTimeText()
  const partOutsourceDueTimes = {}
  const selectedMoldNos = Array.from(new Set(selectedItems.map((item) => firstText(item.moldNo)).filter(Boolean)))
  const missingMoldDue = selectedMoldNos.filter((moldNo) => !firstText(costSheetMoldDueTimes.value[moldNo]))
  if (missingMoldDue.length) {
    costSheetOutsourceError.value = `请先填写模具交期：${missingMoldDue.slice(0, 3).join('、')}`
    return
  }
  selectedItems.forEach((item) => {
    const moldDue = firstText(costSheetPartOutsourceDueTimes.value[item.moldNo], plannedDueTime)
    if (moldDue) partOutsourceDueTimes[costSheetPartKey(item)] = moldDue
  })
  if (!plannedDueTime && !Object.keys(partOutsourceDueTimes).length) {
    costSheetOutsourceError.value = '请先填写委外交期'
    return
  }
  const invalidDueMold = selectedMoldNos.find((moldNo) => {
    const outsourceDue = firstText(costSheetPartOutsourceDueTimes.value[moldNo], plannedDueTime)
    const moldDue = firstText(costSheetMoldDueTimes.value[moldNo])
    return outsourceDue && moldDue && outsourceDue > moldDue
  })
  if (invalidDueMold) {
    costSheetOutsourceError.value = `委外交期不能晚于模具交期：${invalidDueMold}`
    return
  }
  if (costSheetLaunching.value) return
  costSheetLaunching.value = true
  const fileName = firstText(activeCostSheetPreview.value.fileName, activeCostSheetPreview.value.file_name, '核算清单')
  try {
    const res = await productionPlannerAiConversationApi.launchCostSheetPartOutsource(sessionId.value, uploadId, {
      selectedPartKeys: costSheetSelectedPartKeys.value,
      plannedDueTime,
      partOutsourceDueTimes,
      moldDueTimes: costSheetMoldDueTimes.value,
      partPricing: selectedItems.map((item) => ({
        partKey: costSheetPartKey(item),
        moldNo: item.moldNo,
        partNo: item.partNo,
        referenceTotalAmount: item.referenceTotalAmount,
        plannedDueTime: partOutsourceDueTimes[costSheetPartKey(item)] || plannedDueTime
      }))
    })
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.message || '提交委外预排产失败')
    const responseData = record(res.data) || {}
    const submittedKeys = normalizeList(responseData.submittedPartKeys || responseData.submitted_part_keys)
      .map((item) => firstText(item).toUpperCase()).filter(Boolean)
    const submittedDetails = normalizeList(responseData.partOutsourceDetails || responseData.part_outsource_details)
      .map((item) => record(item))
      .filter(Boolean)
    const previousPreview = activeCostSheetPreview.value
    const previousDetails = normalizeList(previousPreview.partOutsourceSubmittedDetails || previousPreview.part_outsource_submitted_details)
    const detailByKey = new Map()
    for (const item of [...previousDetails, ...submittedDetails]) {
      const key = firstText(item.partKey, item.part_key).toUpperCase()
      if (key) detailByKey.set(key, item)
    }
    const updatedPreview = {
      ...previousPreview,
      partOutsourceSubmittedKeys: Array.from(new Set([
        ...normalizeList(previousPreview.partOutsourceSubmittedKeys),
        ...(submittedKeys.length ? submittedKeys : costSheetSelectedPartKeys.value)
      ])),
      partOutsourceSubmittedDetails: Array.from(detailByKey.values()),
      partOutsourceDueTime: plannedDueTime,
      partOutsourceDueTimes: {
        ...record(previousPreview.partOutsourceDueTimes || previousPreview.part_outsource_due_times),
        ...partOutsourceDueTimes
      },
      moldDueTimes: { ...costSheetMoldDueTimes.value }
    }
    activeCostSheetPreview.value = updatedPreview
    messages.value = messages.value.map((message) => (
      message.costSheetPreview === previousPreview ? { ...message, costSheetPreview: updatedPreview } : message
    ))
    const launchResult = record(responseData.result?.launchResult) || record(responseData.result) || {}
    const report = record(responseData.result?.report) || {}
    const projectCount = numberValue(
      launchResult.projectCount
        ?? report.projectCount
        ?? (Array.isArray(launchResult.projects) ? launchResult.projects.length : 0),
      0
    )
    const submittedCount = submittedKeys.length || costSheetSelectedPartKeys.value.length
    const selectedCount = costSheetSelectedPartKeys.value.length
    const receiptMessage = `提前零件委外已发送 ${submittedCount}/${selectedCount} 个，已按模具号生成 ${projectCount} 个委外项目。点击消息卡片查看发送的委外数据和生成的委外项目内容。`
    await persistAssistantMessage(
      receiptMessage,
      {
        id: `cost-sheet-part-outsource-${uploadId}-${Date.now()}`,
        widgets: [{
          type: 'scheduling.cost_sheet.part_outsource_receipt',
          title: '提前零件委外回执',
          subtitle: `已发送 ${submittedCount}/${selectedCount} 个零件，按模具号生成 ${projectCount} 个委外项目`,
          stats: [
            { label: '发送零件', value: `${submittedCount}/${selectedCount}` },
            { label: '委外项目', value: projectCount }
          ],
          actions: [{
            label: '查看发送的委外数据',
            actionType: 'production.cost_sheet.part_outsource_receipt.open'
          }],
          data: { receipt: responseData }
        }]
      }
    )
    closeCostSheetPreview()
    toast.showSuccessToast('已发送提前零件委外')
    syncSidebarSummaries()
  } catch (error) {
    costSheetOutsourceError.value = error?.message || '提交委外预排产失败'
  } finally {
    costSheetLaunching.value = false
  }
}
function costSheetVisibleColumns(columns = []) {
  return normalizeList(columns).filter((column) => {
    const label = `${firstText(column.label)} ${firstText(column.key)}`.trim()
    return label && !label.includes('异常')
  })
}
function costSheetCardSheet(preview = {}) {
  return normalizeList(preview.sheets)[0] || {}
}
function costSheetCardColumns(preview = {}) {
  return costSheetVisibleColumns(costSheetCardSheet(preview).columns).slice(0, 5)
}
function costSheetCardRows(preview = {}) {
  return normalizeList(costSheetCardSheet(preview).rows).slice(0, 5)
}
function costSheetCanLaunchPreplan(preview = {}) {
  return Boolean(firstText(preview.uploadId, preview.upload_id))
}
function costSheetPreviewMoldDueTimes(preview = {}) {
  const explicit = record(preview.moldDueTimes || preview.mold_due_times) || {}
  const dueKeys = [
    'moldDueTime', 'mold_due_time', 'moldDueDate', 'mold_due_date',
    'projectDueTime', 'project_due_time', 'projectDueDate', 'project_due_date',
    'plannedDueTime', 'planned_due_time', 'plannedDueDate', 'planned_due_date'
  ]
  const molds = new Map()
  Object.entries(explicit).forEach(([moldNo, dueTime]) => {
    const displayMoldNo = String(moldNo || '').trim()
    const key = displayMoldNo.toUpperCase()
    if (!key) return
    molds.set(key, { moldNo: displayMoldNo, dueTime: firstText(dueTime) })
  })
  normalizeList(preview.inspectionItems || preview.inspection_items).forEach((item) => {
    const moldNo = firstText(item?.moldNo, item?.mold_no, item?.mold, item?.moldCode, item?.mold_code).trim()
    if (!moldNo) return
    const key = moldNo.toUpperCase()
    const current = molds.get(key) || { moldNo, dueTime: '' }
    if (!current.dueTime) {
      current.dueTime = firstText(...dueKeys.map((dueKey) => item?.[dueKey]))
    }
    molds.set(key, current)
  })
  return Array.from(molds.values()).reduce((result, { moldNo, dueTime }) => {
    result[moldNo] = dueTime
    return result
  }, {})
}
function costSheetPreviewMissingMoldDueNos(preview = {}) {
  const dueTimes = costSheetPreviewMoldDueTimes(preview)
  return Object.entries(dueTimes)
    .filter(([, dueTime]) => !firstText(dueTime))
    .map(([moldNo]) => moldNo)
}
async function launchCostSheetAutoPreplan(preview = {}) {
  const uploadId = firstText(preview.uploadId, preview.upload_id)
  if (!uploadId) {
    await persistAssistantMessage('当前核算清单缺少会话上传标识，请重新上传后再处理。', {
      meta: '核算清单预排产'
    })
    syncSidebarSummaries()
    return
  }
  if (!sessionId.value) {
    toast.error('当前会话不存在，请重新进入会话')
    return
  }
  const missingMoldDueNos = costSheetPreviewMissingMoldDueNos(preview)
  if (missingMoldDueNos.length) {
    await persistAssistantMessage(
      `请先在提前零件委外卡片中设置模具交期：${missingMoldDueNos.slice(0, 8).join('、')}${missingMoldDueNos.length > 8 ? '等' : ''}。`,
      { meta: '核算清单预排产' }
    )
    syncSidebarSummaries()
    return
  }
  if (costSheetLaunching.value) return
  closeCostSheetPreview()
  const options = await requestCostSheetPreplanOptions()
  if (!options) return
  costSheetLaunching.value = true
  const fileName = firstText(preview.fileName, preview.file_name, '核算清单')
  try {
    const res = await productionPlannerAiConversationApi.launchCostSheetPreplan(sessionId.value, uploadId, {
      ...options,
      moldDueOverrides: costSheetPreviewMoldDueTimes(preview)
    })
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.message || '启动核算清单自动预排产失败')
    await finishCostSheetUpload(res, fileName, sessionId.value)
    syncSidebarSummaries()
  } catch (error) {
    toast.error(error?.message || '启动核算清单自动预排产失败')
  } finally {
    costSheetLaunching.value = false
  }
}
function costSheetPreviewSummary(preview = {}) {
  const sheets = normalizeList(preview.sheets)
  const firstSheet = sheets[0] || {}
  const rowCount = sheets.reduce((sum, sheet) => sum + numberValue(sheet.rowCount || sheet.row_count, normalizeList(sheet.rows).length), 0)
  const columnCount = sheets.reduce((max, sheet) => Math.max(max, numberValue(sheet.columnCount || sheet.column_count, normalizeList(sheet.columns).length)), 0)
  return [`${sheets.length || 0} 个 sheet`, `${rowCount} 行`, `${columnCount} 列`, firstText(firstSheet.name)].filter(Boolean).join(' · ')
}
function costSheetPreviewStats(preview = {}) {
  const sheet = normalizeList(preview.sheets)[0] || {}
  const summary = record(preview.summary) || record(sheet.summary) || {}
  const totals = record(summary.totals)
  if (totals) {
    return Object.values(totals).map((value) => {
      const item = record(value)
      if (!item) return null
      const label = firstText(item.label, item.name, item.title)
      const amount = costSheetCellText(item.sum ?? item.value ?? item.amount)
      const unit = costSheetSummaryUnit(label)
      return label && amount !== '-' ? { label, value: unit ? `${amount} ${unit}` : amount } : null
    }).filter(Boolean).slice(0, 8)
  }
  return [
    { label: '数量', value: displayValue(firstText(summary.quantity, summary.totalQuantity, summary.total_quantity, summary.count, summary.totalCount, summary.total_count), '-') },
    { label: '材料费', value: displayValue(firstText(summary.materialFee, summary.material_fee, summary.materialCost, summary.material_cost, summary.materialAmount, summary.material_amount), '-') },
    { label: '费用总计', value: displayValue(firstText(summary.totalFee, summary.total_fee, summary.totalCost, summary.total_cost, summary.totalAmount, summary.total_amount, summary.amount), '-') },
    { label: '热处理费', value: displayValue(firstText(summary.heatTreatmentFee, summary.heat_treatment_fee, summary.heatCost, summary.heat_cost), '-') },
    { label: '加工费合计', value: displayValue(firstText(summary.processingFeeTotal, summary.processing_fee_total, summary.processingFee, summary.processing_fee, summary.processCost, summary.process_cost), '-') }
  ].filter((item) => item.value !== '-')
}
function costSheetSummaryUnit(label = '') {
  if (label.includes('数量') || label.includes('件数')) return '件'
  if (label.includes('费') || label.includes('金额') || label.includes('总计') || label.includes('合计')) return '元'
  return ''
}
function costSheetPreviewFootText(preview = {}, sheetHeading = false) {
  const sheet = normalizeList(preview.sheets)[0] || {}
  const text = `显示 ${normalizeList(sheet.rows).length} 行 / 原表 ${numberValue(sheet.rowCount, normalizeList(sheet.rows).length)} 行，${numberValue(sheet.columnCount, normalizeList(sheet.columns).length)} 列`
  return sheetHeading ? text : `当前${text}`
}
function costSheetCellText(value) {
  if (value === undefined || value === null || value === '') return '-'
  if (typeof value === 'object') return firstText(value.label, value.name, value.text, value.display, value.value, value.rawValue, value.raw_value, value.content, JSON.stringify(value))
  return String(value)
}
function costSheetRowCell(row, column = {}, columnIndex = 0) {
  if (Array.isArray(row)) return row[columnIndex]
  const source = record(row) || {}
  const key = firstText(column.key)
  const label = firstText(column.label)
  return source[key] ?? source[label] ?? source[String(columnIndex)] ?? source[String(columnIndex + 1)] ?? source[`col_${columnIndex}`] ?? source[`col_${columnIndex + 1}`]
}
function costSheetCellRawValue(value) {
  const source = record(value)
  if (!source) return value
  return source.value ?? source.text ?? source.display ?? source.rawValue ?? source.raw_value ?? source.label ?? source.name ?? source.content ?? value
}
const COST_SHEET_PREPLAN_STAGE_LABELS = {
  auto_preplanning: '正在进行预排产',
  auto_preplan: '正在进行预排产',
  preplanning: '正在进行预排产',
  processing: '正在进行预排产',
  running: '正在进行预排产',
  pending: '等待开始',
  queued: '等待开始',
  completed: '预排产完成',
  success: '预排产完成',
  failed: '预排产失败',
  error: '预排产失败',
  partial_failed: '部分完成',
  partial_success: '部分完成'
}
function costSheetProgressPercent(progress = {}) {
  return Math.max(4, Math.min(100, numberValue(progress.percent || progress.progress || progress.rate, 8)))
}
function costSheetProgressSubtitle(progress = {}) {
  return firstText(progress.subtitle, progress.subTitle, progress.sub_title, '核算清单自动预排产处理中')
}
function costSheetProgressMeta(progress = {}) {
  const percent = costSheetProgressPercent(progress)
  const steps = Array.isArray(progress.steps) && progress.steps.length ? progress.steps : []
  if (!steps.length) return `${percent}%`
  const stepIndex = Math.max(0, Math.min(steps.length - 1, Math.floor(numberValue(progress.stepIndex, 0))))
  return `${stepIndex + 1}/${steps.length} · ${percent}%`
}
function costSheetProgressStatus(progress = {}) {
  const status = firstText(progress.status, progress.currentStage, progress.current_stage).toLowerCase()
  return firstText(
    progress.statusText,
    progress.status_text,
    progress.currentStageText,
    progress.current_stage_text,
    COST_SHEET_PREPLAN_STAGE_LABELS[status],
    progress.message,
    progress.stepName,
    progress.step_name,
    '正在进行预排产'
  )
}
function costSheetPreplanSummary(result = {}) {
  return record(result.summary) || {}
}
function costSheetPreplanGeneratedCount(result = {}) {
  const summary = costSheetPreplanSummary(result)
  return costSheetOptionalCount(summary, 'generatedPreplanCount', 'generated_preplan_count') ?? costSheetPreplanDetailRows(result).length
}
function costSheetPreplanUsesReceiptLayout(result = {}) {
  return Boolean(record(result))
}
function costSheetPreplanGranularityLabel(result = {}) {
  const summary = costSheetPreplanSummary(result)
  return firstText(result.preplanGranularity, result.preplan_granularity, summary.preplanGranularity, summary.preplan_granularity) === 'face' ? '按面别' : '按工序'
}
function costSheetPreplanOverviewText(result = {}) {
  const summary = costSheetPreplanSummary(result)
  const generated = costSheetPreplanGeneratedCount(result)
  const outsourceCounts = costSheetPreplanOutsourceCategoryCounts(costSheetApprovalRows(result))
  const mandatory = outsourceCounts.mandatory || costSheetOptionalCount(summary, 'outsourceApprovalCount', 'outsource_approval_count') || 0
  const suggested = outsourceCounts.capacitySuggested
  return [
    generated > 0 ? `已生成 ${generated} 个预排单` : '未生成新预排单',
    mandatory > 0 ? `需委外 ${mandatory} 道工序` : '',
    suggested > 0 ? `建议委外 ${suggested} 道工序` : ''
  ].filter(Boolean).join('  ')
}
function costSheetPreplanProjectDueDate(result = {}) {
  return costSheetProjectDueDate(result, costSheetApprovalRows(result))
}
function costSheetPreplanWarningText(result = {}) {
  const summary = costSheetPreplanSummary(result)
  const receipt = costSheetPreplanReceipt(result) || {}
  const syncResult = record(result.preplanSyncResult || result.preplan_sync_result) || {}
  const formalResult = costSheetFormalResult(result)
  const convertResult = record(result.convertResult || result.convert_result) || {}
  const batchScheduleResult = record(formalResult.batchScheduleResult || formalResult.batch_schedule_result) || {}
  const failedScheduleRows = [
    ...normalizeList(result.batchScheduleFailedOrders || result.batch_schedule_failed_orders),
    ...normalizeList(convertResult.batchScheduleFailedOrders || convertResult.batch_schedule_failed_orders),
    ...normalizeList(formalResult.batchScheduleFailedOrders || formalResult.batch_schedule_failed_orders),
    ...normalizeList(batchScheduleResult.failedOrders || batchScheduleResult.failed_orders)
  ]
  const deliveryRiskCount = costSheetOptionalCount(
    receipt,
    'affectedDeliveryWorkOrderCount',
    'affected_delivery_work_order_count'
  ) ?? costSheetOptionalCount(
    summary,
    'affectedDeliveryWorkOrderCount',
    'affected_delivery_work_order_count',
    'deliveryRiskCount',
    'delivery_risk_count'
  ) ?? 0
  const failedFileCount = costSheetOptionalCount(summary, 'failedFileCount', 'failed_file_count') ?? costSheetFailedFileRows(result).length
  const failedPreplanCount = costSheetOptionalCount(syncResult, 'failedCount', 'failed_count') ?? 0
  return [
    deliveryRiskCount > 0 ? `${deliveryRiskCount} 张已有工单有延期风险` : '',
    failedFileCount > 0 ? `${failedFileCount} 个文件处理失败` : '',
    failedPreplanCount > 0 ? `${failedPreplanCount} 个预排单未排完` : '',
    failedScheduleRows.length > 0 ? `${failedScheduleRows.length} 张工单排产失败` : ''
  ].filter(Boolean).join('；')
}
function costSheetResourceCheckSummary(result = {}) {
  const suggestions = costSheetPreformalSuggestionResult(result)
  if (!suggestions) return '暂无检查结果'
  const feedback = costSheetResourceFeedback(result)
  return `${costSheetPreformalSuggestionCount(result, 'autoScheduledPersonnelCount')} 道工序已排班 · ${feedback.badge}`
}
function costSheetPreplanReceipt(result = {}) {
  const syncResult = record(result.preplanSyncResult || result.preplan_sync_result) || {}
  const receipt = record(result.preplanReceipt || result.preplan_receipt || syncResult.preplanReceipt || syncResult.preplan_receipt) || {}
  return Object.keys(receipt).length ? receipt : null
}
function costSheetPreformalSuggestionResult(result = {}) {
  const syncResult = record(result.preplanSyncResult || result.preplan_sync_result) || {}
  const suggestions = record(result.preFormalSuggestionResult || result.preformal_suggestion_result || syncResult.preFormalSuggestionResult || syncResult.preformal_suggestion_result) || {}
  return Object.keys(suggestions).length ? suggestions : null
}
function costSheetPreplanReceiptRows(result = {}) {
  const receipt = costSheetPreplanReceipt(result) || {}
  return [
    ...normalizeList(receipt.operationOccupations || receipt.operation_occupations),
    ...normalizeList(receipt.affectedMoldWorkOrders || receipt.affected_mold_work_orders)
  ]
}
function costSheetPreplanReceiptOccupationRows(result = {}) {
  const receipt = costSheetPreplanReceipt(result) || {}
  return normalizeList(receipt.operationOccupations || receipt.operation_occupations)
}
function costSheetPreplanReceiptAffectedRows(result = {}) {
  const receipt = costSheetPreplanReceipt(result) || {}
  return normalizeList(receipt.affectedMoldWorkOrders || receipt.affected_mold_work_orders)
}
function costSheetPreplanReceiptScheduleSummary(result = {}) {
  const receipt = costSheetPreplanReceipt(result) || {}
  const message = firstText(receipt.message)
  if (message) return message
  const occupations = costSheetPreplanReceiptOccupationRows(result)
  const devices = new Set(occupations.map((row) => firstText(row.equipmentId, row.equipment_id)).filter(Boolean))
  const affected = costSheetPreplanReceiptAffectedRows(result)
  const deliveryAffected = numberValue(firstText(receipt.affectedDeliveryWorkOrderCount, receipt.affected_delivery_work_order_count), 0)
  return `工序级预排回执：软占用 ${occupations.length} 道工序，涉及 ${devices.size} 台设备，影响 ${affected.length} 张模具工单，其中 ${deliveryAffected} 张影响交期。`
}
function costSheetPreplanReceiptMoldGroups(result = {}) {
  const groups = new Map()
  costSheetPreplanReceiptOccupationRows(result).forEach((row, index) => {
    const moldNo = firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code, '未关联模具')
    const key = `${moldNo}-${index}`
    const group = groups.get(moldNo) || { key, moldNo, rows: [], workOrderNos: new Set() }
    group.rows.push(row)
    const workOrderNo = firstText(row.workOrderNo, row.work_order_no, row.orderNo, row.order_no)
    if (workOrderNo) group.workOrderNos.add(workOrderNo)
    groups.set(moldNo, group)
  })
  return Array.from(groups.values()).map((group) => ({
    key: group.key,
    moldNo: group.moldNo,
    rows: group.rows,
    workOrderCount: group.workOrderNos.size
  }))
}
function costSheetPreplanReceiptResultLabel(row = {}) {
  const result = firstText(row.occupationResult, row.occupation_result).toLowerCase()
  if (result === 'occupied') return '已占用设备'
  if (result === 'outsourced') return '委外'
  if (result) return '未分配'
  return ''
}
function costSheetPreplanReceiptOperationLabel(row = {}) {
  return [
    firstText(row.operationNo, row.operation_no),
    firstText(row.operationName, row.operation_name)
  ].filter(Boolean).join(' / ') || '-'
}
function togglePreplanReceipt(key = '') {
  const value = String(key || '')
  if (!value) return
  expandedPreplanReceiptKeys.value = expandedPreplanReceiptKeys.value.includes(value)
    ? expandedPreplanReceiptKeys.value.filter((item) => item !== value)
    : [...expandedPreplanReceiptKeys.value, value]
}
function isPreplanReceiptExpanded(key = '') {
  return expandedPreplanReceiptKeys.value.includes(String(key || ''))
}
function costSheetPreplanOccupationCount(result = {}) {
  const receipt = costSheetPreplanReceipt(result) || {}
  return numberValue(receipt.occupationCount ?? receipt.occupation_count, normalizeList(receipt.operationOccupations || receipt.operation_occupations).length)
}
function costSheetPreplanAffectedOrderCount(result = {}) {
  const receipt = costSheetPreplanReceipt(result) || {}
  return numberValue(receipt.affectedMoldWorkOrderCount ?? receipt.affected_mold_work_order_count, normalizeList(receipt.affectedMoldWorkOrders || receipt.affected_mold_work_orders).length)
}
function costSheetPreformalSuggestionCount(result = {}, key = '') {
  const suggestions = costSheetPreformalSuggestionResult(result) || {}
  const snake = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
  return numberValue(suggestions[key] ?? suggestions[snake], 0)
}
function costSheetPreformalSuggestionDetails(result = {}) {
  return normalizeList((costSheetPreformalSuggestionResult(result) || {}).details)
}
function costSheetPreformalSuggestionSummaries(details = []) {
  const summaries = new Map()
  normalizeList(details).forEach((item) => {
    const label = firstText(item.partNo, item.part_no, item.resourceId, item.resource_id, item.preplanNo, item.preplan_no, '预排工序')
    const reason = firstText(item.reason, item.operationName, item.operation_name, '请在排产人员待办中确认处理')
    const key = `${label}\u0000${reason}`
    const existing = summaries.get(key)
    if (existing) {
      existing.count += 1
      return
    }
    summaries.set(key, { key, label, reason, count: 1 })
  })
  return Array.from(summaries.values())
}
function costSheetResourceFeedback(result = {}) {
  const suggestions = costSheetPreformalSuggestionResult(result) || {}
  const auto = record(suggestions.autoScheduleResult || suggestions.auto_schedule_result) || {}
  const details = costSheetPreformalSuggestionDetails(result)
  const unresolved = normalizeList(auto.unresolvedOperations || auto.unresolved_operations)
  const unmatched = normalizeList(auto.unmatchedResources || auto.unmatched_resources)
  const issueDetails = details.filter((item) => /没有可|未形成|缺口|未覆盖|不足|失败|异常|无效/.test(firstText(item.reason)))
  const stage = firstText(suggestions.stage).toLowerCase()
  const hasWarning = numberValue(suggestions.autoScheduleWarningCount ?? suggestions.auto_schedule_warning_count, 0) > 0
    || unresolved.length > 0
    || unmatched.length > 0
    || issueDetails.length > 0
    || auto.success === false
    || ['auto_personnel_warning', 'check_failed'].includes(stage)
  const ready = suggestions.readyForFormalization === true || suggestions.ready_for_formalization === true
  const covered = costSheetPreformalSuggestionCount(result, 'autoScheduledPersonnelCount')
  return {
    needsAttention: hasWarning || !ready,
    badge: hasWarning || stage === 'auto_personnel_warning' ? '仍有缺口' : !ready ? '待检查处理' : '本次检查通过',
    summary: covered > 0
      ? `${covered} 道工序已安排人员${hasWarning ? '，仍有人员缺口待核对。' : '。'}`
      : hasWarning ? '部分工序未能安排合适人员。' : ready ? '本次预排资源检查通过。' : '资源检查尚未通过，请查看检查明细。',
    hint: ready ? '本次为预排检查；正式排程后的人员安排以工单进度报表为准。' : '存在尚未解决的资源检查项。',
    details: [...issueDetails, ...details.filter((item) => !issueDetails.includes(item))]
  }
}
function costSheetPreformalSuggestionStatus(result = {}) {
  const suggestions = costSheetPreformalSuggestionResult(result) || {}
  if (costSheetPreformalSuggestionCount(result, 'autoScheduledPersonnelCount') > 0) {
    return `系统已自动完成 ${costSheetPreformalSuggestionCount(result, 'autoScheduledPersonnelCount')} 道工序、${costSheetPreformalSuggestionCount(result, 'autoScheduledWorkerCount')} 名人员的排班和设备绑定`
  }
  return firstText(suggestions.message, suggestions.statusText, suggestions.status_text, '请先在排产人员待办中处理建议；提交转正式时服务端会再次复核')
}
function costSheetPreformalSuggestionStageLabel(result = {}) {
  const stage = firstText((costSheetPreformalSuggestionResult(result) || {}).stage).toLowerCase()
  if (stage === 'equipment') return '设备优先'
  if (stage === 'personnel') return '人员异常'
  if (stage === 'auto_personnel') return '自动排班完成'
  if (stage === 'outsource') return '委外确认'
  if (stage === 'ready' || (costSheetPreformalSuggestionResult(result) || {}).readyForFormalization === true) return '可转正式'
  return '等待检查'
}
function costSheetPreplanSolverModeLabel(result = {}) {
  const summary = costSheetPreplanSummary(result)
  const execution = record(result.solverExecution || result.solver_execution || summary.solverExecution || summary.solver_execution)
  const solver = firstText(result.actualSolverMode, result.actual_solver_mode, summary.actualSolverMode, summary.actual_solver_mode, execution.actualMode, execution.actual_mode, result.solverMode, result.solver_mode)
  if (solver.toLowerCase() === 'enhanced' || solver.includes('增强')) return '增强求解器'
  if (solver.toLowerCase() === 'legacy' || solver.includes('基础')) return '基础求解器'
  return solver || '增强求解器'
}
function costSheetCount(summary, ...keys) {
  for (const key of keys) {
    const number = numberValue(summary?.[key], NaN)
    if (Number.isFinite(number)) return number
  }
  return 0
}
function costSheetOptionalCount(summary, ...keys) {
  for (const key of keys) {
    const number = numberValue(summary?.[key], NaN)
    if (Number.isFinite(number)) return number
  }
  return null
}
function costSheetPreplanFileName(result = {}) {
  return displayValue(firstText(result.fileName, result.file_name, result.name), '核算清单')
}
function costSheetFormalResult(result = {}) {
  const formalResult = record(result.formalResult || result.formal_result) || {}
  return record(formalResult.formalResult || formalResult.formal_result) || formalResult
}
function costSheetFormalRows(result = {}) {
  const formalResult = costSheetFormalResult(result)
  const rows = [
    ...normalizeList(formalResult.generatedDetails || formalResult.generated_details),
    ...normalizeList(formalResult.convertedPreplanOrderDetails || formalResult.converted_preplan_order_details)
  ]
  if (rows.length) return rows
  return normalizeList(formalResult.generatedOrderNos || formalResult.generated_order_nos).map((orderNo) => ({ orderNo }))
}
function costSheetPreplanSessionCount(result = {}) {
  const summary = costSheetPreplanSummary(result)
  return costSheetOptionalCount(
    summary,
    'preplanSessionCount',
    'preplan_session_count',
    'sessionCount',
    'session_count',
    'generatedSessionCount',
    'generated_session_count'
  ) ?? costSheetPreplanSessionRows(result).length
}
function costSheetPreplanStats(result = {}) {
  const summary = costSheetPreplanSummary(result)
  const generated = costSheetPreplanDetailRows(result)
  const formalRows = costSheetFormalRows(result)
  const formalCount = costSheetOptionalCount(summary, 'formalScheduleCount', 'formal_schedule_count')
  const approvalRows = costSheetApprovalRows(result)
  const fileRows = costSheetPreplanFileRows(result)
  const receipt = costSheetPreplanReceipt(result)
  const outsourceCounts = costSheetPreplanOutsourceCategoryCounts(approvalRows)
  const summaryFileCount = costSheetOptionalCount(summary, 'fileCount', 'file_count', 'totalFiles', 'total_files')
  const fileCount = Math.max(summaryFileCount ?? 0, fileRows.length)
  const failedFileCount = costSheetOptionalCount(summary, 'failedFileCount', 'failed_file_count', 'fileFailedCount', 'file_failed_count') ?? costSheetFailedFileRows(result).length
  const preplanGranularity = firstText(result.preplanGranularity, result.preplan_granularity, summary.preplanGranularity, summary.preplan_granularity) === 'operation' ? '按工序' : '按面别'
  const solverLabel = costSheetPreplanSolverLabel(result, summary)
  const generatedCount = costSheetOptionalCount(summary, 'generatedPreplanCount', 'generated_preplan_count') ?? generated.length
  const occupationCount = costSheetOptionalCount(receipt, 'occupationCount', 'occupation_count') ?? normalizeList(receipt?.operationOccupations || receipt?.operation_occupations).length
  const affectedOrderCount = costSheetOptionalCount(receipt, 'affectedMoldWorkOrderCount', 'affected_mold_work_order_count') ?? normalizeList(receipt?.affectedMoldWorkOrders || receipt?.affected_mold_work_orders).length
  const skippedCount = costSheetOptionalCount(summary, 'skippedCount', 'skipped_count') ?? normalizeList(result.skippedDetails || result.skipped_details).length
  return [
    { label: '预排方式', value: preplanGranularity },
    { label: '求解器', value: solverLabel },
    { label: '预排会话', value: costSheetPreplanSessionCount(result) },
    { label: '文件', value: fileCount },
    { label: '文件失败', value: failedFileCount },
    { label: '识别', value: costSheetCount(summary, 'totalRows', 'total_rows') },
    { label: '命中', value: costSheetCount(summary, 'matchedPartCount', 'matched_part_count') },
    { label: '预排产生成', value: generatedCount },
    { label: '工序占用', value: occupationCount },
    { label: '影响工单', value: affectedOrderCount },
    { label: '正式工单', value: formalCount ?? formalRows.length },
    { label: '必定委外', value: outsourceCounts.mandatory || costSheetCount(summary, 'outsourceApprovalCount', 'outsource_approval_count') || 0 },
    { label: '产能建议', value: outsourceCounts.capacitySuggested },
    { label: '跳过', value: skippedCount }
  ].filter((item) => item.value !== '-' && item.value !== '')
}
function costSheetPreplanSolverLabel(result = {}, summary = {}) {
  const solverExecution = record(summary.solverExecution || summary.solver_execution || result.solverExecution || result.solver_execution) || {}
  const explicitLabel = firstText(
    result.solverLabel,
    result.solver_label,
    result.actualSolverLabel,
    result.actual_solver_label,
    summary.solverLabel,
    summary.solver_label,
    summary.actualSolverLabel,
    summary.actual_solver_label,
    solverExecution.label,
    solverExecution.actualLabel,
    solverExecution.actual_label
  )
  if (explicitLabel) return explicitLabel.replace(/求解器$/, '')
  const solverMode = firstText(
    result.actualSolverMode,
    result.actual_solver_mode,
    result.solverMode,
    result.solver_mode,
    result.actualSolver,
    result.actual_solver,
    result.solver,
    summary.actualSolverMode,
    summary.actual_solver_mode,
    summary.solverMode,
    summary.solver_mode,
    summary.actualSolver,
    summary.actual_solver,
    summary.solver,
    solverExecution.actualMode,
    solverExecution.actual_mode,
    solverExecution.mode
  ).toLowerCase()
  if (solverMode === 'enhanced' || solverMode.includes('enhanced') || solverMode.includes('增强')) return '增强'
  if (solverMode === 'basic' || solverMode === 'fallback' || solverMode.includes('base') || solverMode.includes('基础')) return '基础'
  return solverMode ? displayValue(solverMode, '-') : '增强'
}
function costSheetPreplanFileRows(result = {}) {
  const rows = [
    ...normalizeList(result.files || result.fileList || result.file_list),
    ...normalizeList(result.fileResults || result.file_results),
    ...normalizeList(result.processedFiles || result.processed_files)
  ].filter(Boolean)
  if (rows.length) return rows
  const fileName = firstText(result.fileName, result.file_name, result.name)
  return fileName ? [{ fileName, status: firstText(result.status, result.state) }] : []
}
function costSheetFailedFileRows(result = {}) {
  const rows = [
    ...normalizeList(result.failedFiles || result.failed_files),
    ...normalizeList(result.fileErrors || result.file_errors)
  ]
  if (rows.length) return rows
  return costSheetPreplanFileRows(result).filter((row) => {
    const status = firstText(row.status, row.state, row.result, row.stage).toLowerCase()
    return /fail|error|失败|异常/.test(status)
  })
}
function costSheetPreplanSessionRows(result = {}) {
  const rows = normalizeList(result.preplanSessions || result.preplan_sessions || result.sessions)
  if (rows.length) return rows
  return normalizeList(result.preplanSessionIds || result.preplan_session_ids || result.sessionCodes || result.session_codes).map((session, index) => ({
    session,
    sessionCode: session,
    name: session,
    sequence: index + 1
  }))
}
function costSheetPreplanSessionRowId(row = {}) {
  return firstText(row.sessionId, row.session_id, row.sessionCode, row.session_code, row.session, row.id, row.name)
}
async function loadPreplanSessionResult(sessionId = '') {
  const targetSessionId = firstText(sessionId)
  if (!targetSessionId) return
  const token = preplanSessionRequestToken.value + 1
  preplanSessionRequestToken.value = token
  preplanSessionLoading.value = true
  preplanSessionError.value = ''
  preplanSessionResult.value = null
  try {
    const response = await schedulingPreplanApi.result(targetSessionId)
    if (preplanSessionRequestToken.value !== token) return
    if (response.code !== API_CODE_SUCCESS && response.code !== 200) {
      throw new Error(response.msg || '完整预排结果加载失败')
    }
    preplanSessionResult.value = response.data || null
    if (!preplanSessionResult.value) preplanSessionError.value = '没有读取到该预排会话，请确认排产服务已登录且会话仍然存在。'
  } catch (error) {
    if (preplanSessionRequestToken.value !== token) return
    preplanSessionError.value = error?.message || '完整预排结果加载失败'
  } finally {
    if (preplanSessionRequestToken.value === token) preplanSessionLoading.value = false
  }
}
function changePreplanSession(event = {}) {
  const index = numberValue(event?.detail?.value, 0)
  const sessionIdValue = activePreplanSessionOptions.value[index] || ''
  selectedPreplanSessionId.value = sessionIdValue
  if (sessionIdValue) loadPreplanSessionResult(sessionIdValue)
}
function openSelectedPreplanWorkbench() {
  if (!selectedPreplanSessionId.value) return
  uni.navigateTo({
    url: `/pages/scheduling/planning/preplan/index?preplan_session=${encodeURIComponent(selectedPreplanSessionId.value)}`
  })
}
function preplanSessionSession(result = {}) {
  return record(result.session) || {}
}
function preplanSessionSummary(result = {}) {
  const session = preplanSessionSession(result)
  return record(session.summary) || {}
}
function preplanSessionTasks(result = {}) {
  return normalizeList(result.tasks || result.taskList || result.task_list)
}
function preplanSessionSuggestions(result = {}) {
  return normalizeList(result.outsource_suggestions || result.outsourceSuggestions || result.suggestions)
}
function preplanSessionStats(result = {}) {
  const session = preplanSessionSession(result)
  const summary = preplanSessionSummary(result)
  const solverExecution = record(summary.solver_execution || summary.solverExecution) || {}
  const actualMode = firstText(solverExecution.actual_mode, solverExecution.actualMode, session.solver_mode, session.solverMode, 'unknown')
  return [
    { label: '工序任务', value: preplanSessionTasks(result).length },
    { label: '委外建议', value: preplanSessionSuggestions(result).length },
    { label: '实际求解', value: actualMode === 'enhanced' ? '增强' : actualMode },
    { label: '预排方式', value: firstText(session.preplan_granularity, session.preplanGranularity) === 'operation' ? '按工序' : '按面别' }
  ]
}
function preplanSessionTaskKey(task = {}, index = 0) {
  return firstText(task.task_id, task.taskId, task.operation_key, task.operationKey, task.id, `${selectedPreplanSessionId.value}-${index}`)
}
function preplanSessionTaskType(task = {}) {
  if (task.is_outsourced) return '必定委外'
  if (task.suggest_outsource || task.suggestOutsource) return '建议委外'
  return '内制'
}
function costSheetPreplanDetailRows(result = {}) {
  const syncResult = record(result.preplanSyncResult || result.preplan_sync_result) || {}
  const nestedResult = record(result.preplanResult || result.preplan_result || result.result) || {}
  const formalResult = record(result.formalResult || result.formal_result || nestedResult.formalResult || nestedResult.formal_result) || {}
  const sources = [result, nestedResult, syncResult]
  const listFromSources = (...keys) => {
    for (const source of sources) {
      for (const key of keys) {
        const rows = normalizeList(source[key])
        if (rows.length) return rows
      }
    }
    return []
  }
  const topLevel = listFromSources('preplanDetails', 'preplan_details', 'details')
  const generated = listFromSources('generatedPreplans', 'generated_preplans', 'generatedDetails', 'generated_details')
  const retained = listFromSources('retainedPreplans', 'retained_preplans', 'retainedDetails', 'retained_details').length
    ? listFromSources('retainedPreplans', 'retained_preplans', 'retainedDetails', 'retained_details')
    : normalizeList(formalResult.retainedDetails || formalResult.retained_details)
  const primary = topLevel.length ? topLevel : generated
  return costSheetMergePreplanRows(primary, retained)
}
function costSheetMergePreplanRows(...groups) {
  const rows = new Map()
  let fallbackIndex = 0
  groups.forEach((group) => {
    normalizeList(group).forEach((row) => {
      const preplanNo = firstText(row.preplanNo, row.preplan_no, row.preplanOrderNo, row.preplan_order_no)
      const preplanId = firstText(row.preplanOrderId, row.preplan_order_id, row.preplanId, row.preplan_id, row.orderId, row.order_id, row.id)
      const partId = firstText(row.partId, row.part_id)
      const key = preplanNo
        ? `preplan:${preplanNo}`
        : preplanId
          ? `preplan-id:${preplanId}`
          : partId
            ? `part:${partId}`
            : `row:${fallbackIndex++}`
      rows.set(key, { ...(rows.get(key) || {}), ...row })
    })
  })
  return Array.from(rows.values())
}
function costSheetApprovalRows(result = {}) {
  const generated = costSheetPreplanDetailRows(result)
  const formalResult = record(result.formalResult || result.formal_result) || {}
  const retained = normalizeList(result.retainedPreplans || result.retained_preplans).length
    ? normalizeList(result.retainedPreplans || result.retained_preplans)
    : normalizeList(formalResult.retainedDetails || formalResult.retained_details)
  const approvals = normalizeList(result.outsourceApprovals || result.outsource_approvals)
  const approvalSource = approvals.length ? approvals : retained
  if (approvalSource.length) return costSheetMergePreplanRows(generated, approvalSource)
  return generated
}
function costSheetPreplanDetailSection(result = {}) {
  const rows = costSheetPreplanDetailRows(result)
  return {
    title: '预排产明细',
    rows,
    count: rows.length,
    actionText: '打开弹窗',
    emptyText: '暂无预排产明细',
    variant: 'preplan'
  }
}
function costSheetPreplanReceiptDetailSection(result = {}) {
  const generated = costSheetPreplanDetailRows(result)
  const files = costSheetPreplanFileRows(result)
  const skipped = normalizeList(result.skippedDetails || result.skipped_details)
  return {
    title: '预排产明细与处理详情',
    rows: generated,
    count: costSheetPreplanGeneratedCount(result),
    preplanRows: generated,
    scheduleRows: costSheetPreplanReceiptOccupationRows(result),
    scheduleSummary: costSheetPreplanReceiptScheduleSummary(result),
    fileRows: files,
    skippedRows: skipped,
    stats: costSheetPreplanStats(result),
    personnelCount: costSheetPreformalSuggestionCount(result, 'autoScheduledPersonnelCount'),
    equipmentCount: costSheetPreformalSuggestionCount(result, 'equipmentSuggestionCount'),
    outsourceCount: costSheetPreformalSuggestionCount(result, 'outsourceSuggestionCount'),
    summary: `${costSheetPreplanGeneratedCount(result)} 个预排单，${files.length} 个处理文件，${skipped.length} 条跳过记录。`,
    emptyText: '暂无预排产明细。',
    variant: 'receiptDetail'
  }
}
function costSheetResourceCheckSection(result = {}) {
  const feedback = costSheetResourceFeedback(result)
  const rows = feedback.details
  return {
    title: '人员与设备检查',
    rows,
    checkRows: costSheetPreformalSuggestionSummaries(rows),
    count: rows.length,
    summary: feedback.summary,
    hint: feedback.hint,
    emptyText: '没有返回检查明细。',
    variant: 'resourceCheck'
  }
}
function costSheetPreplanApprovalSection(result = {}) {
  const approval = costSheetPreplanSections(result).find((section) => section.variant === 'approval')
  const rows = normalizeList(approval?.rows)
  const counts = costSheetPreplanOutsourceCategoryCounts(rows)
  return {
    ...(approval || {}),
    title: '确认委外与转正式排产',
    actionText: '核对并确认',
    count: costSheetPreplanGeneratedCount(result),
    generatedPreplanCount: costSheetPreplanGeneratedCount(result),
    rows,
    mandatoryOutsourceCount: counts.mandatory,
    capacitySuggestedCount: counts.capacitySuggested,
    relatedWorkOrderCount: rows.length,
    projectDueDate: costSheetProjectDueDate(result, rows),
    emptyText: '暂无可审批转正式排产的工单',
    variant: 'approval'
  }
}
function costSheetPreplanSections(result = {}) {
  const summary = costSheetPreplanSummary(result)
  const generated = costSheetPreplanDetailRows(result)
  const sessions = costSheetPreplanSessionRows(result)
  const sessionCount = costSheetPreplanSessionCount(result)
  const fileRows = costSheetPreplanFileRows(result)
  const approvals = costSheetApprovalRows(result)
  const skipped = normalizeList(result.skippedDetails || result.skipped_details)
  const suggested = approvals.filter((row) => normalizeList(row.outsourceItems || row.outsource_items).length > 0).length
  const approvalItemCount = approvals.reduce((total, row) => total + costSheetOutsourceItems(row).length, 0) || approvals.length
  const generatedCount = costSheetOptionalCount(summary, 'generatedPreplanCount', 'generated_preplan_count') ?? generated.length
  const defaultApprovalDueDate = costSheetDefaultApprovalDueDate(result, approvals)
  const sections = [
    costSheetPreplanDetailSection(result),
    { title: '完整预排结果', rows: sessions, count: sessions.length || sessionCount, actionText: '读取权威会话', emptyText: '暂无完整预排结果', variant: 'session' },
    { title: '批次文件处理结果', rows: fileRows, count: fileRows.length, actionText: '打开弹窗', emptyText: '暂无批次文件处理结果', variant: 'file' },
    {
      title: '批次审批与正式排程',
      rows: approvals,
      count: approvalItemCount,
      actionText: suggested ? `${approvals.length} 个关联工单` : '打开弹窗',
      extra: suggested ? `${approvals.length} 个关联工单` : '',
      emptyText: '暂无可审批转正式排产的工单',
      variant: 'approval',
      batchId: firstText(result.batchId, result.batch_id),
      generatedPreplanCount: generatedCount,
      defaultDueDate: defaultApprovalDueDate
    },
    { title: '跳过原因', rows: skipped, count: skipped.length, actionText: '打开弹窗', emptyText: '暂无跳过原因', variant: 'skipped' }
  ]
  return sections.filter((section) => {
    if (section.variant === 'file') return fileRows.length > 1
    if (section.variant === 'preplan') return generated.length > 0
    if (section.variant === 'session') return sessions.length > 0 || sessionCount > 0
    return true
  })
}
function costSheetPreplanSecondarySections(result = {}) {
  return costSheetPreplanSections(result).filter((section) => section.variant !== 'preplan')
}
function costSheetPreplanReceiptSection(result = {}) {
  const receipt = costSheetPreplanReceipt(result) || {}
  return {
    title: '工序级预排结果回执',
    rows: costSheetPreplanReceiptRows(result),
    count: costSheetPreplanOccupationCount(result),
    extra: `${costSheetPreplanAffectedOrderCount(result)} 张受影响工单`,
    emptyText: firstText(receipt.message, '暂无工序资源占用结果'),
    variant: 'operationReceipt'
  }
}
function preplanDueTaskStorageKey(section = activePreplanSection.value) {
  const session = firstText(sessionId.value)
  if (!session) return ''
  const rows = normalizeList(section?.rows)
  const rowScope = rows
    .map((row) => {
      const orderId = costSheetPreplanOrderId(row)
      return Number.isFinite(orderId) ? String(orderId) : costSheetPreplanRowKey(row)
    })
    .filter(Boolean)
    .sort()
    .join(',')
  const scope = firstText(section?.batchId, section?.batch_id, rowScope)
  return scope ? `${PREPLAN_DUE_TASK_STORAGE_PREFIX}:${session}:${scope}` : ''
}
function readStoredPreplanDueTask(section = activePreplanSection.value) {
  const storageKey = preplanDueTaskStorageKey(section)
  if (!storageKey) return null
  try {
    const stored = uni.getStorageSync(storageKey)
    const state = typeof stored === 'string' ? JSON.parse(stored) : record(stored)
    if (!state || !Number.isFinite(Number(state.savedAt)) || Date.now() - Number(state.savedAt) > PREPLAN_DUE_TASK_STORAGE_TTL_MS) {
      uni.removeStorageSync(storageKey)
      return null
    }
    const task = record(state.task)
    if (!preplanDueTaskId(task)) return null
    return { ...task, status: 'restoring', currentStage: 'restoring', current_stage: 'restoring' }
  } catch (error) {
    try { uni.removeStorageSync(storageKey) } catch (removeError) {}
    return null
  }
}
function persistPreplanDueTask(task = preplanDueTask.value, section = activePreplanSection.value) {
  const storageKey = preplanDueTaskStorageKey(section)
  if (!storageKey) return
  const source = record(task) || {}
  if (!preplanDueTaskId(source) || isUploadTaskDone(preplanDueTaskStatus(source)) || isUploadTaskFailed(preplanDueTaskStatus(source))) {
    try { uni.removeStorageSync(storageKey) } catch (error) {}
    return
  }
  const progressPercent = preplanDueTaskDirectPercent(source)
  const storedTask = {
    taskId: preplanDueTaskId(source),
    status: preplanDueTaskStatus(source),
    currentStage: preplanDueTaskStage(source),
    startedAt: firstText(source.startedAt, source.started_at),
    finishedAt: firstText(source.finishedAt, source.finished_at),
    scheduledFor: firstText(source.scheduledFor, source.scheduled_for),
    totalPreplanCount: preplanDueTaskNumber(source, 'totalPreplanCount', 'total_preplan_count'),
    processedPreplanCount: preplanDueTaskNumber(source, 'processedPreplanCount', 'processed_preplan_count'),
    approvedCount: preplanDueTaskNumber(source, 'approvedCount', 'approved_count'),
    convertedCount: preplanDueTaskNumber(source, 'convertedCount', 'converted_count'),
    scheduledCount: preplanDueTaskNumber(source, 'scheduledCount', 'scheduled_count'),
    scheduleProcessedCount: preplanDueTaskNumber(source, 'scheduleProcessedCount', 'schedule_processed_count'),
    partialScheduledCount: preplanDueTaskNumber(source, 'partialScheduledCount', 'partial_scheduled_count'),
    materialWaitingCount: preplanDueTaskNumber(source, 'materialWaitingCount', 'material_waiting_count'),
    failedCount: preplanDueTaskNumber(source, 'failedCount', 'failed_count')
  }
  if (Number.isFinite(progressPercent)) storedTask.progressPercent = progressPercent
  try {
    uni.setStorageSync(storageKey, {
      savedAt: Date.now(),
      task: storedTask
    })
  } catch (error) {
    // Persistence is only used to resume the durable server task after a reload.
  }
}
function setPreplanDueTask(task, section = activePreplanSection.value) {
  preplanDueTask.value = task
  persistPreplanDueTask(task, section)
  if (task && !isUploadTaskDone(preplanDueTaskStatus(task)) && !isUploadTaskFailed(preplanDueTaskStatus(task))) {
    startPreplanDueTaskClock()
  } else {
    stopPreplanDueTaskClock()
  }
}
async function openPreplanDialog(section = {}) {
  activePreplanSection.value = {
    ...section,
    rows: normalizeList(section.rows)
  }
  preplanDueOpen.value = section.variant === 'approval'
  preplanDefaultDueDate.value = normalizeDateText(firstText(section.defaultDueDate, section.default_due_date))
  preplanDueDateMap.value = {}
  preplanMoldDueEditor.value = { moldNo: '', dueDate: '' }
  preplanOperationSelectionMap.value = {}
  preplanApprovalPartSearch.value = ''
  preplanApprovalPartFilter.value = 'all'
  preplanReasonOverrides.value = {}
  preplanAddOpen.value = false
  preplanAddScope.value = 'operation'
  preplanAddSelectedRowKey.value = ''
  preplanAddSelectedOperationKeys.value = []
  preplanDuePollToken += 1
  preplanDuePolling.value = false
  preplanDueTask.value = null
  preplanScheduleTriggerDate.value = ''
  preplanScheduleTriggerTime.value = ''
  selectedPreplanSessionId.value = ''
  preplanSessionResult.value = null
  preplanSessionError.value = ''
  preplanResultDetailTab.value = 'parts'
  const firstPreplanRow = costSheetReceiptPreplanGroups(normalizeList(section.preplanRows))[0]?.row
  expandedReceiptPreplanKeys.value = section.variant === 'receiptDetail' && firstPreplanRow
    ? [costSheetReceiptPreplanRowKey(firstPreplanRow, 0)]
    : []
  expandedReceiptPreplanChildrenKeys.value = []
  // Let the approval footer mount before uni-popup measures this flex layout.
  await nextTick()
  // The approval dialog must remain responsive when its auxiliary settings
  // request is slow or temporarily unavailable.
  preplanDialog.value?.open?.()
  if (section.variant === 'approval') {
    const approvalRows = normalizeList(section.rows)
    void loadPreplanMaterialReminderTime()
    setPreplanScheduleTrigger(costSheetSuggestedFormalScheduleTrigger(approvalRows))
    const nextDueMap = {}
    approvalRows.forEach((row) => {
      const key = costSheetPreplanRowKey(row)
      if (!key) return
      const dueDate = costSheetApprovalDueDate(row)
      if (dueDate) nextDueMap[key] = dueDate
    })
    preplanDueDateMap.value = nextDueMap
    preplanOperationSelectionMap.value = buildPreplanOperationSelectionMap(approvalRows)
    const restoredTask = readStoredPreplanDueTask(activePreplanSection.value)
    if (restoredTask) {
      setPreplanDueTask(restoredTask)
      setPreplanScheduleTrigger(firstText(restoredTask.scheduledFor, restoredTask.scheduled_for), {
        allowPast: true,
        clearWhenEmpty: true
      })
      preplanDueSubmitText.value = preplanDueTaskText(restoredTask)
      void resumePreplanDueTaskPolling(restoredTask)
    }
  }
  if (section.variant === 'session') {
    selectedPreplanSessionId.value = costSheetPreplanSessionRowId(normalizeList(section.rows)[0] || {})
    if (selectedPreplanSessionId.value) loadPreplanSessionResult(selectedPreplanSessionId.value)
  }
  const approvalMoldGroups = section.variant === 'approval'
    ? costSheetApprovalMoldGroups(normalizeList(section.rows))
    : []
  openedSkippedGroups.value = approvalMoldGroups.flatMap((group) => [
    group.key,
    ...group.boardGroups.map((boardGroup) => boardGroup.key)
  ])
  const approvalProjectGroups = section.variant === 'approval'
    ? costSheetApprovalProjectGroups(normalizeList(section.rows))
    : []
  openedSkippedGroups.value = Array.from(new Set([
    ...approvalProjectGroups.map((group) => group.key),
    ...openedSkippedGroups.value
  ]))
}
function closePreplanDialog() {
  if (!preplanDueSubmitting.value) {
    preplanDuePollToken += 1
    preplanDuePolling.value = false
    persistPreplanDueTask()
    preplanDueTask.value = null
    stopPreplanDueTaskClock()
  }
  preplanDialog.value?.close?.()
}
function preplanDialogToolbarText(section = {}) {
  if (section.variant === 'approval') {
    return `必定委外 ${numberValue(section.mandatoryOutsourceCount, 0)}，产能建议 ${numberValue(section.capacitySuggestedCount, 0)}，${numberValue(section.relatedWorkOrderCount, normalizeList(section.rows).length)} 个关联工单`
  }
  if (section.variant === 'session') return `${numberValue(section.count, 0)} 个会话`
  return `${numberValue(section.count, 0)} 条明细`
}
function costSheetPreplanFileStatusLabel(row = {}) {
  const status = firstText(row.status, row.result, row.state).toLowerCase()
  return ({ success: '成功', failed: '失败', completed: '完成' })[status] || firstText(row.status, row.result, row.state, '已处理')
}
function costSheetReceiptScheduleMoldText(row = {}) {
  return firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code, '未关联模具')
}
function costSheetReceiptScheduleOrderText(row = {}) {
  return firstText(row.workOrderNo, row.work_order_no, row.orderNo, row.order_no, row.preplanNo, row.preplan_no, '预排工单')
}
function costSheetReceiptScheduleDeviceText(row = {}) {
  const equipment = firstText(row.equipmentId, row.equipment_id, row.equipmentCode, row.equipment_code, row.resourceId, row.resource_id)
  if (equipment) return equipment
  return firstText(row.occupationResult, row.occupation_result).toLowerCase() === 'outsourced' ? '委外' : '未分配设备'
}
function costSheetReceiptScheduleLineText(row = {}) {
  return firstText(row.productionLineId, row.production_line_id, row.productionLine, row.production_line, row.workstation, '—')
}
function costSheetReceiptScheduleTimeText(row = {}, edge = 'start') {
  const value = edge === 'end'
    ? firstText(row.endTime, row.end_time)
    : firstText(row.startTime, row.start_time)
  return value ? formatPreplanDateTimeText(value) : '—'
}
function costSheetReceiptScheduleResultText(row = {}) {
  const result = firstText(row.occupationResult, row.occupation_result).toLowerCase()
  if (result === 'occupied') return '已安排'
  if (result === 'outsourced') return '委外'
  return result ? '未分配' : '未返回结果'
}
function costSheetPreplanRowKey(row = {}) {
  return firstText(row.preplanOrderId, row.preplan_order_id, row.preplanId, row.preplan_id, row.orderId, row.order_id, row.id, row.preplanNo, row.preplan_no)
}
function costSheetApprovalGroupKey(row = {}) {
  const projectNo = firstText(row.projectNo, row.project_no, row.projectCode, row.project_code)
  const moldNo = firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code, row.mouldNo, row.mould_no)
  return [projectNo, moldNo].filter(Boolean).join('::') || moldNo || projectNo || '未关联模具'
}
function costSheetApprovalGroupMoldNo(row = {}) {
  return firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code, row.mouldNo, row.mould_no, '未关联模具')
}
function costSheetApprovalProjectNo(row = {}) {
  const moldNo = costSheetApprovalGroupMoldNo(row)
  return firstText(row.projectNo, row.project_no, row.projectCode, row.project_code)
    || moldNo.match(/^M\d+/i)?.[0]
    || '未识别项目'
}
function costSheetApprovalGroups(rows = []) {
  const groups = new Map()
  normalizeList(rows).forEach((row) => {
    const key = costSheetApprovalGroupKey(row)
    if (!groups.has(key)) {
      groups.set(key, {
        key: `approval-group-${key}`,
        rawKey: key,
        moldNo: costSheetApprovalGroupMoldNo(row),
        rows: [],
        itemCount: 0,
        dueDate: ''
      })
    }
    const group = groups.get(key)
    group.rows.push(row)
    group.itemCount += costSheetSelectedOutsourceItems(row).length
    if (!group.dueDate) group.dueDate = costSheetApprovalDueDate(row)
  })
  return Array.from(groups.values())
}
function costSheetApprovalPositiveFlag(value) {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value > 0
  const text = String(value ?? '').trim().toLowerCase()
  if (!text) return false
  return ['1', 'true', 'yes', 'y', '是', '共料板', '共料', 'shared', 'shared_group', 'shared_board'].includes(text)
}
function costSheetApprovalBoardType(row = {}) {
  const sharedMembers = normalizeList(row.sharedMembers || row.shared_members)
  const sharedCount = Math.max(numberValue(firstText(row.sharedMemberCount, row.shared_member_count), 0), sharedMembers.length)
  const explicitShared = [
    row.isSharedBoard,
    row.is_shared_board,
    row.isSharedMaterialOrder,
    row.is_shared_material_order,
    row.isSharedBoardChild,
    row.is_shared_board_child,
    row.sharedMaterial,
    row.shared_material
  ].some(costSheetApprovalPositiveFlag)
  const structuredType = firstText(
    row.boardType,
    row.board_type,
    row.materialBoardType,
    row.material_board_type,
    row.materialScopeType,
    row.material_scope_type,
    row.scopeType,
    row.scope_type
  ).trim().toLowerCase()
  const sharedGroupCode = firstText(row.sharedGroupCode, row.shared_group_code, row.sharedBoardPartCode, row.shared_board_part_code)
  return explicitShared || sharedCount > 0 || Boolean(sharedGroupCode) || ['shared', 'shared_group', 'shared_board', '共料', '共料板'].includes(structuredType)
    ? 'shared'
    : 'independent'
}
function costSheetApprovalIsSharedBoardChild(row = {}, relatedRows = []) {
  const explicitChild = [row.isSharedBoardChild, row.is_shared_board_child].some(costSheetApprovalPositiveFlag)
  const parentPartNo = firstText(row.sharedParentPartNo, row.shared_parent_part_no, row.sharedParentPartId, row.shared_parent_part_id)
  if (explicitChild || parentPartNo) return true
  const targetMold = normalizeMatchText(costSheetApprovalGroupMoldNo(row))
  const targetPart = normalizeMatchText(firstText(row.partNo, row.part_no, row.partCode, row.part_code))
  if (!targetPart) return false
  return normalizeList(relatedRows).some((candidate) => {
    if (normalizeMatchText(costSheetApprovalGroupMoldNo(candidate)) !== targetMold) return false
    const candidatePart = normalizeMatchText(firstText(candidate.partNo, candidate.part_no, candidate.partCode, candidate.part_code))
    if (!candidatePart || candidatePart === targetPart) return false
    return normalizeList(candidate.sharedMembers || candidate.shared_members).some((member) => (
      normalizeMatchText(firstText(member.partNo, member.part_no, member.partCode, member.part_code)) === targetPart
    ))
  })
}
function costSheetApprovalBoardGroups(rows = []) {
  const groups = new Map([
    ['independent', { key: 'approval-board-independent', rawKey: 'independent', label: '独料板', rows: [], moldGroups: [] }],
    ['shared', { key: 'approval-board-shared', rawKey: 'shared', label: '共料板', rows: [], moldGroups: [] }]
  ])
  const relatedRows = normalizeList(rows)
  relatedRows
    .filter((row) => !costSheetApprovalIsSharedBoardChild(row, relatedRows))
    .forEach((row) => {
      const type = costSheetApprovalBoardType(row)
      groups.get(type).rows.push(row)
    })
  return Array.from(groups.values())
    .filter((group) => group.rows.length > 0)
    .map((group) => ({
      ...group,
      moldGroups: costSheetApprovalGroups(group.rows).map((moldGroup) => ({
        ...moldGroup,
        key: `${group.key}::${moldGroup.rawKey}`
      }))
    }))
}
function costSheetApprovalMoldGroups(rows = []) {
  const relatedRows = normalizeList(rows)
  return costSheetApprovalGroups(
    relatedRows.filter((row) => !costSheetApprovalIsSharedBoardChild(row, relatedRows))
  ).map((moldGroup) => {
    const boardRows = new Map([
      ['independent', []],
      ['shared', []]
    ])
    moldGroup.rows.forEach((row) => boardRows.get(costSheetApprovalBoardType(row)).push(row))
    return {
      ...moldGroup,
      key: `approval-mold:${moldGroup.rawKey}`,
      boardGroups: [
        { rawKey: 'independent', label: '独料板', rows: boardRows.get('independent') },
        { rawKey: 'shared', label: '共料板', rows: boardRows.get('shared') }
      ]
        .filter((group) => group.rows.length > 0)
        .map((group) => ({ ...group, key: `${moldGroup.rawKey}:approval-board:${group.rawKey}` }))
    }
  })
}
function costSheetApprovalProjectGroups(rows = []) {
  const groups = new Map()
  costSheetApprovalMoldGroups(rows).forEach((moldGroup) => {
    const projectNo = costSheetApprovalProjectNo(moldGroup.rows[0] || {})
    const projectKey = normalizeMatchText(projectNo) || 'unknown'
    const group = groups.get(projectKey) || {
      key: `approval-project:${projectKey}`,
      projectNo,
      rows: [],
      moldGroups: []
    }
    group.rows.push(...moldGroup.rows)
    group.moldGroups.push(moldGroup)
    groups.set(projectKey, group)
  })
  return Array.from(groups.values())
}
function costSheetApprovalRowToggleKey(groupKey = '', row = {}, index = 0) {
  return `${groupKey}::${costSheetPreplanRowKey(row) || index}`
}
function costSheetApprovalOrderTitle(row = {}) {
  return costSheetPreplanRowTitle(row)
}
function costSheetApprovalPartText(row = {}) {
  const project = firstText(row.projectNo, row.project_no, row.projectCode, row.project_code)
  const part = firstText(row.partNo, row.part_no, row.partName, row.part_name, row.partCode, row.part_code)
  const mold = costSheetApprovalGroupMoldNo(row)
  return [project, part].filter(Boolean).join(' / ') || mold
}
function costSheetApprovalScopeSummary(row = {}) {
  const selectedItems = costSheetSelectedOutsourceItems(row)
  const operations = costSheetPreplanOperations(row)
  if (!selectedItems.length) return '转内部正式排产'
  if (operations.length && selectedItems.length >= operations.length) return '整体委外'
  const names = selectedItems
    .map((item) => {
      const code = firstText(item.operationNo, item.operation_no, item.targetCode, item.target_code)
      const name = firstText(item.operationName, item.operation_name, item.targetName, item.target_name, item.operation, item.processName, item.process_name, item.name, item.process)
      return [code, name].filter(Boolean).join(' / ')
    })
    .filter(Boolean)
  return names.length ? `部分工序委外：${names.join('；')}` : `委外 ${selectedItems.length} 项`
}
function costSheetIsSyntheticApprovalReason(reason = '') {
  const text = String(reason || '').trim()
  if (!text || text === '-') return true
  return [
    '整体委外',
    '部分工序委外',
    '转内部正式排产',
    '已识别委外工序',
    '等待委外交期确认',
    '随整批预排产转正式排产',
    '暂不能转正式工单',
    '暂不能转正式排产',
    '生管审批选择了委外',
    '生管审批选择委外',
    '生管审批选择工序委外',
    '生产审批选择委外',
    '生产审批选择工序委外'
  ].some((keyword) => text.includes(keyword))
}
function costSheetSplitApprovalReasons(reason = '') {
  return String(reason || '')
    .split(/[；;。]/)
    .map((item) => item.trim())
    .filter(Boolean)
}
function costSheetApprovalReasonCandidates(row = {}) {
  const collectItemReason = (item = {}) => firstText(
    item.reason,
    item.outsourceReason,
    item.outsource_reason,
    item.blockReason,
    item.block_reason,
    item.formalBlockReason,
    item.formal_block_reason,
    item.message,
    item.remark,
    item.note
  )
  return [
    firstText(
      row.outsourceReason,
      row.outsource_reason,
      row.formalBlockReason,
      row.formal_block_reason,
      row.blockReason,
      row.block_reason,
      row.skipReason,
      row.skip_reason,
      row.reason,
      row.message,
      row.remark,
      row.note
    ),
    ...costSheetOutsourceItems(row).map(collectItemReason),
    ...costSheetSelectedOutsourceItems(row).map(collectItemReason)
  ]
}
function costSheetApprovalDecisionReasonCandidates(row = {}) {
  const collectItemReason = (item = {}) => firstText(
    item.reason,
    item.outsourceReason,
    item.outsource_reason,
    item.message
  )
  return [
    ...costSheetSelectedOutsourceItems(row).map(collectItemReason),
    ...costSheetOutsourceItems(row).map(collectItemReason),
    firstText(row.reason, row.outsourceReason, row.outsource_reason, row.message)
  ]
}
function costSheetPreplanOrderId(row = {}) {
  return numberValue(firstText(row.preplanOrderId, row.preplan_order_id, row.preplanId, row.preplan_id, row.orderId, row.order_id, row.id), NaN)
}
function normalizeDateText(value) {
  const text = firstText(value)
  if (!text) return ''
  const match = text.match(/\d{4}-\d{1,2}-\d{1,2}/)
  if (!match) return text
  return match[0].split('-').map((item, index) => index === 0 ? item : item.padStart(2, '0')).join('-')
}
function costSheetApprovalDueDate(row = {}) {
  const direct = firstText(
    row.plannedDueDate,
    row.planned_due_date,
    row.plannedDueTime,
    row.planned_due_time,
    row.requiredReceiveDate,
    row.required_receive_date,
    row.dueDate,
    row.due_date
  )
  if (direct) return normalizeDateText(direct)
  const item = costSheetOutsourceItems(row).find((entry) => firstText(entry.plannedDueDate, entry.planned_due_date, entry.plannedDueTime, entry.planned_due_time, entry.requiredReceiveDate, entry.required_receive_date, entry.dueDate, entry.due_date))
  return normalizeDateText(firstText(item?.plannedDueDate, item?.planned_due_date, item?.plannedDueTime, item?.planned_due_time, item?.requiredReceiveDate, item?.required_receive_date, item?.dueDate, item?.due_date))
}
function costSheetDefaultApprovalDueDate(result = {}, rows = []) {
  const dueKeys = [
    'plannedDueTime',
    'planned_due_time',
    'plannedDueDate',
    'planned_due_date',
    'requiredReceiveDate',
    'required_receive_date',
    'dueDate',
    'due_date'
  ]
  const sources = [
    record(result),
    record(result.summary),
    record(result.preplanSummary),
    record(result.preplan_summary),
    record(result.data)
  ]
  for (const source of sources) {
    const dueDate = normalizeDateText(firstText(...dueKeys.map((key) => source?.[key])))
    if (dueDate) return dueDate
  }
  const rowDueDates = Array.from(new Set(normalizeList(rows).map((row) => costSheetApprovalDueDate(row)).filter(Boolean)))
  return rowDueDates.length === 1 ? rowDueDates[0] : ''
}
function costSheetProjectDueDate(result = {}, rows = []) {
  const dueKeys = [
    'projectDueDate',
    'project_due_date',
    'plannedDueTime',
    'planned_due_time',
    'plannedDueDate',
    'planned_due_date'
  ]
  const resultSources = [result, record(result.summary), record(result.preplanSummary), record(result.preplan_summary), record(result.data)].filter(Boolean)
  const resultDueDate = normalizeDateText(firstText(...resultSources.flatMap((source) => dueKeys.map((key) => source?.[key]))))
  if (resultDueDate) return resultDueDate
  const rowDueDates = Array.from(new Set(normalizeList(rows)
    .map((row) => normalizeDateText(firstText(...dueKeys.map((key) => row?.[key]))))
    .filter(Boolean)))
  return rowDueDates.length === 1 ? rowDueDates[0] : ''
}
function costSheetSuggestedFormalScheduleTrigger(rows = []) {
  const candidates = normalizeList(rows)
    .filter((row) => firstText(row.materialStatus, row.material_status).toLowerCase() !== 'arrived')
    .map((row) => firstText(
      row.suggestedFormalScheduleTriggerAt,
      row.suggested_formal_schedule_trigger_at,
      row.latestMaterialTime,
      row.latest_material_time
    ))
    .map((value) => firstText(value).replace(' ', 'T').slice(0, 16))
    .filter((value) => Number.isFinite(new Date(value).getTime()) && new Date(value).getTime() > Date.now())
    .sort()
  return candidates[candidates.length - 1] || ''
}
function setPreplanScheduleTrigger(value = '', options = {}) {
  const trigger = firstText(value).replace(' ', 'T').slice(0, 16)
  if (!trigger) {
    if (options.clearWhenEmpty) {
      preplanScheduleTriggerDate.value = ''
      preplanScheduleTriggerTime.value = ''
    }
    return
  }
  if (!Number.isFinite(new Date(trigger).getTime()) || (!options.allowPast && new Date(trigger).getTime() <= Date.now())) return
  const [date, time] = trigger.split('T')
  if (!date || !time) return
  preplanScheduleTriggerDate.value = normalizeDateText(date)
  preplanScheduleTriggerTime.value = time
}
function preplanDueDateForRow(row = {}) {
  const key = costSheetPreplanRowKey(row)
  return key ? firstText(preplanDueDateMap.value[key]) : ''
}
function preplanMoldDueDate(group = {}) {
  return normalizeList(group.rows)
    .map((row) => preplanDueDateForRow(row) || costSheetApprovalDueDate(row) || preplanDefaultDueDate.value)
    .find(Boolean) || ''
}
function effectivePreplanDueDate(row = {}) {
  return preplanDueDateForRow(row) || preplanDefaultDueDate.value
}
function datePickerValue(eventOrValue = '') {
  return normalizeDateText(
    eventOrValue?.detail?.value ??
    eventOrValue?.target?.value ??
    eventOrValue
  )
}
function setPreplanDefaultDueDate(value = '') {
  preplanDefaultDueDate.value = normalizeDateText(value)
}
function changePreplanDefaultDueDate(event) {
  setPreplanDefaultDueDate(datePickerValue(event))
}
function changePreplanApprovalFilter(event = {}) {
  const index = Number(event?.detail?.value || 0)
  preplanApprovalPartFilter.value = preplanApprovalFilterOptions[index]?.value || 'all'
}
function setPreplanDueDate(row = {}, value = '') {
  const key = costSheetPreplanRowKey(row)
  if (!key) return
  preplanDueDateMap.value = {
    ...preplanDueDateMap.value,
    [key]: normalizeDateText(value)
  }
}
function changePreplanDueDate(row = {}, event) {
  setPreplanDueDate(row, datePickerValue(event))
}
function openPreplanMoldDueEditor(group = {}) {
  const moldNo = firstText(group.moldNo)
  if (!moldNo || moldNo === '未关联模具') {
    uni.showToast({ title: '当前分组没有有效模具号', icon: 'none' })
    return
  }
  preplanMoldDueEditor.value = {
    moldNo,
    dueDate: preplanMoldDueDate(group)
  }
  preplanMoldDueDialog.value?.open?.()
}
function closePreplanMoldDueEditor(force = false) {
  if (preplanMoldDueRefreshing.value && !force) return
  preplanMoldDueDialog.value?.close?.()
  preplanMoldDueEditor.value = { moldNo: '', dueDate: '' }
}
function changePreplanMoldDueDate(event) {
  preplanMoldDueEditor.value = {
    ...preplanMoldDueEditor.value,
    dueDate: datePickerValue(event)
  }
}
function mergePreplanSuggestionRows(rows = [], details = []) {
  const detailMap = new Map(
    normalizeList(details)
      .map((detail) => [costSheetPreplanOrderId(detail), detail])
      .filter(([id]) => Number.isFinite(id))
  )
  return normalizeList(rows).map((row) => {
    const detail = detailMap.get(costSheetPreplanOrderId(row))
    return detail ? { ...row, ...detail } : row
  })
}
async function refreshPreplanMoldDueSuggestions() {
  if (preplanMoldDueRefreshing.value) return
  const moldNo = firstText(preplanMoldDueEditor.value?.moldNo)
  const dueDate = normalizeDateText(preplanMoldDueEditor.value?.dueDate)
  if (!moldNo || !dueDate) {
    uni.showToast({ title: '请选择模具交期', icon: 'none' })
    return
  }
  const targetRows = activePreplanRows.value.filter((row) => (
    normalizeMatchText(costSheetApprovalGroupMoldNo(row)) === normalizeMatchText(moldNo) &&
    Number.isFinite(costSheetPreplanOrderId(row)) &&
    !costSheetPreplanApprovalDone(row)
  ))
  const ids = Array.from(new Set(targetRows.map(costSheetPreplanOrderId)))
  if (!ids.length) {
    uni.showToast({ title: `模具 ${moldNo} 没有可重新排产的预排产工单`, icon: 'none' })
    return
  }
  const moldDueOverrides = {
    ...preplanMoldDueOverridesPayload(activePreplanRows.value),
    [moldNo]: preplanDueTimeText(dueDate)
  }
  preplanMoldDueRefreshing.value = true
  try {
    const res = await productionPlannerAiConversationApi.previewCostSheetOutsourceSuggestions({
      ids,
      plannedDueTime: preplanDueTimeText(preplanDefaultDueDate.value),
      moldDueOverrides,
      formalScheduleTriggerAt: preplanScheduleTriggerPayload()
    })
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.message || '按新交期重新计算委外建议失败')
    const preview = record(res.data) || {}
    const details = normalizeList(preview.details || preview.preplanDetails || preview.preplan_details)
    const refreshedIds = new Set(details.map(costSheetPreplanOrderId).filter(Number.isFinite))
    const failedCount = numberValue(firstText(preview.failedCount, preview.failed_count), 0)
    if (details.length === 0 || ids.some((id) => !refreshedIds.has(id)) || failedCount > 0) {
      const failure = normalizeList(preview.failedPreplans || preview.failed_preplans || preview.blockedDetails || preview.blocked_details)[0] || {}
      throw new Error(firstText(failure.reason, failure.error, failure.message) || '按新交期重新计算委外建议失败')
    }
    const nextRows = mergePreplanSuggestionRows(activePreplanRows.value, details)
    const nextDueDateMap = { ...preplanDueDateMap.value }
    targetRows.forEach((row) => {
      const key = costSheetPreplanRowKey(row)
      if (key) nextDueDateMap[key] = dueDate
    })
    const targetKeys = new Set(targetRows.map(costSheetPreplanRowKey).filter(Boolean))
    const refreshedSelections = buildPreplanOperationSelectionMap(nextRows.filter((row) => targetKeys.has(costSheetPreplanRowKey(row))))
    const nextSelectionMap = { ...preplanOperationSelectionMap.value }
    targetKeys.forEach((key) => delete nextSelectionMap[key])
    preplanDueDateMap.value = nextDueDateMap
    preplanOperationSelectionMap.value = { ...nextSelectionMap, ...refreshedSelections }
    activePreplanSection.value = { ...activePreplanSection.value, rows: nextRows }
    closePreplanMoldDueEditor(true)
    uni.showToast({ title: '模具交期已更新，建议已刷新', icon: 'none' })
  } catch (error) {
    uni.showToast({ title: error?.message || '按新交期重新计算委外建议失败', icon: 'none' })
  } finally {
    preplanMoldDueRefreshing.value = false
  }
}
function preplanAddOperationKeys(row = {}) {
  return costSheetPreplanOperations(row)
    .map((operation, index) => costSheetOperationKey(operation, index))
    .filter(Boolean)
}
function ensurePreplanAddSelection() {
  const rows = preplanAddRows.value
  if (!rows.length) {
    preplanAddSelectedRowKey.value = ''
    preplanAddSelectedOperationKeys.value = []
    return false
  }
  if (!rows.some((row) => costSheetPreplanRowKey(row) === preplanAddSelectedRowKey.value)) {
    preplanAddSelectedRowKey.value = costSheetPreplanRowKey(rows[0])
  }
  const validKeys = new Set(preplanAddOperationKeys(preplanAddSelectedRow.value))
  preplanAddSelectedOperationKeys.value = preplanAddSelectedOperationKeys.value.filter((key) => validKeys.has(key))
  if (preplanAddScope.value === 'operation' && !preplanAddSelectedOperationKeys.value.length) {
    preplanAddSelectedOperationKeys.value = Array.from(validKeys)
  }
  return true
}
function togglePreplanAddPanel() {
  if (preplanAddOpen.value) {
    preplanAddOpen.value = false
    return
  }
  if (!ensurePreplanAddSelection()) {
    uni.showToast({ title: '暂无可添加委外的工单', icon: 'none' })
    return
  }
  preplanAddOpen.value = true
}
function changePreplanAddScope(scope = 'operation') {
  preplanAddScope.value = scope === 'part' ? 'part' : 'operation'
  ensurePreplanAddSelection()
}
function selectPreplanAddRow(row = {}) {
  preplanAddSelectedRowKey.value = costSheetPreplanRowKey(row)
  preplanAddSelectedOperationKeys.value = preplanAddOperationKeys(row)
}
function preplanAddOperationSelected(operation = {}, index = 0) {
  return preplanAddSelectedOperationKeys.value.includes(costSheetOperationKey(operation, index))
}
function togglePreplanAddOperation(operation = {}, index = 0) {
  if (preplanAddScope.value === 'part') return
  const key = costSheetOperationKey(operation, index)
  preplanAddSelectedOperationKeys.value = preplanAddSelectedOperationKeys.value.includes(key)
    ? preplanAddSelectedOperationKeys.value.filter((item) => item !== key)
    : [...preplanAddSelectedOperationKeys.value, key]
}
function cancelPreplanAddOutsource() {
  preplanAddOpen.value = false
}
function openApprovalGroupForRow(row = {}) {
  const rowKey = costSheetPreplanRowKey(row)
  const moldGroup = activeApprovalMoldGroups.value.find((item) => item.rows.some((entry) => costSheetPreplanRowKey(entry) === rowKey))
  const boardGroup = moldGroup?.boardGroups?.find((item) => item.rows.some((entry) => costSheetPreplanRowKey(entry) === rowKey))
  const projectGroup = activeApprovalProjectGroups.value.find((item) => item.rows.some((entry) => costSheetPreplanRowKey(entry) === rowKey))
  const nextKeys = new Set(openedSkippedGroups.value)
  if (projectGroup) nextKeys.add(projectGroup.key)
  if (moldGroup) nextKeys.add(moldGroup.key)
  if (boardGroup) nextKeys.add(boardGroup.key)
  if (nextKeys.size !== openedSkippedGroups.value.length) {
    openedSkippedGroups.value = Array.from(nextKeys)
  }
}
function confirmPreplanAddOutsource() {
  const row = preplanAddSelectedRow.value
  const rowKey = costSheetPreplanRowKey(row)
  if (!rowKey) {
    uni.showToast({ title: '请选择工单', icon: 'none' })
    return
  }
  const operationKeys = preplanAddScope.value === 'part'
    ? preplanAddOperationKeys(row)
    : preplanAddSelectedOperationKeys.value
  if (!operationKeys.length) {
    uni.showToast({ title: '请选择委外工序', icon: 'none' })
    return
  }
  const currentKeys = costSheetSelectedOperationKeys(row)
  const mergedKeys = Array.from(new Set([...currentKeys, ...operationKeys]))
  const addedCount = mergedKeys.length - currentKeys.length
  setPreplanOperationSelection(row, mergedKeys)
  openApprovalGroupForRow(row)
  preplanAddOpen.value = false
  uni.showToast({ title: addedCount > 0 ? `已添加 ${addedCount} 个委外工序` : '所选工序已在委外列表中', icon: 'none' })
}
function preplanDueTimeText(value) {
  const date = normalizeDateText(value)
  return date ? `${date}T00:00:00` : ''
}
function preplanConfirmableDueRows(rows = []) {
  return normalizeList(rows).filter((row) => {
    const preplanOrderId = costSheetPreplanOrderId(row)
    return Number.isFinite(preplanOrderId) && costSheetSelectedOutsourceItems(row).length > 0
  })
}
function preplanActionableDueRows(rows = []) {
  return normalizeList(rows).filter((row) => {
    const preplanOrderId = costSheetPreplanOrderId(row)
    return Number.isFinite(preplanOrderId) && !costSheetPreplanApprovalDone(row)
  })
}
function preplanMoldDueOverridesPayload(rows = []) {
  const entries = normalizeList(rows)
    .map((row) => {
      const rowKey = costSheetPreplanRowKey(row)
      const moldNo = firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code, row.mouldNo, row.mould_no)
      const dueDate = rowKey ? firstText(preplanDueDateMap.value[rowKey]) : ''
      return moldNo && dueDate ? [moldNo, preplanDueTimeText(dueDate)] : null
    })
    .filter(Boolean)
  return Object.fromEntries(entries)
}
function buildPreplanDueItems(rows = []) {
  return normalizeList(rows).flatMap((row) => {
    const preplanOrderId = costSheetPreplanOrderId(row)
    if (!Number.isFinite(preplanOrderId)) return []
    const reason = costSheetApprovalReasonValue(row)
    const selectedItems = costSheetSelectedOutsourceItems(row)
    if (!selectedItems.length) {
      const rowKey = costSheetPreplanRowKey(row)
      const suggestionRemoved = rowKey && Object.prototype.hasOwnProperty.call(preplanOperationSelectionMap.value, rowKey)
      if (!suggestionRemoved) return []
      return [{
        preplanOrderId,
        preplan_order_id: preplanOrderId,
        targetType: 'none',
        target_type: 'none',
        removeOutsource: true,
        remove_outsource: true,
        reason,
        outsourceReason: reason,
        outsource_reason: reason
      }]
    }
    const dueDate = effectivePreplanDueDate(row)
    const plannedDueTime = preplanDueTimeText(dueDate)
    const plannedDueDate = normalizeDateText(dueDate)
    return selectedItems.map((item) => {
      const suggested = costSheetMatchingOutsourceItem(row, item)
      const selectionSource = suggested
        ? (costSheetMandatoryOutsourceItem(suggested) ? 'mandatory' : 'system_suggestion')
        : 'manual'
      return {
        ...item,
        preplanOrderId,
        preplan_order_id: preplanOrderId,
        reason,
        outsourceReason: reason,
        outsource_reason: reason,
        selectionSource,
        selection_source: selectionSource,
        manuallySelected: selectionSource === 'manual',
        manually_selected: selectionSource === 'manual',
        ...(plannedDueTime ? {
          plannedDueTime,
          planned_due_time: plannedDueTime,
          plannedDueDate,
          planned_due_date: plannedDueDate,
          requiredReceiveDate: plannedDueDate,
          required_receive_date: plannedDueDate,
          dueDate: plannedDueDate,
          due_date: plannedDueDate
        } : {})
      }
    })
  })
}
const PREPLAN_DUE_TASK_STAGE_RANK = {
  submitting: 0,
  pending: 1,
  scheduled: 1,
  running: 2,
  confirming_due: 3,
  approving: 4,
  converting: 5,
  syncing: 6,
  materializing: 6,
  scheduling: 7,
  awaiting_formal_schedule: 7,
  promoting: 7,
  writing_back: 8,
  postprocessing: 8,
  completed: 8,
  partial_failed: 8,
  failed: 8
}
const PREPLAN_DUE_TASK_STAGE_MIN_PERCENT = {
  submitting: 4,
  pending: 8,
  scheduled: 8,
  running: 12,
  confirming_due: 16,
  approving: 32,
  converting: 48,
  syncing: 72,
  materializing: 72,
  scheduling: 80,
  awaiting_formal_schedule: 82,
  promoting: 90,
  writing_back: 94,
  postprocessing: 94,
  completed: 100,
  partial_failed: 100,
  failed: 100
}
const PREPLAN_DUE_TASK_TERMINAL_STATUSES = new Set(['completed', 'partial_failed', 'failed'])
const PREPLAN_DUE_TASK_COUNT_KEYS = [
  ['totalPreplanCount', 'total_preplan_count'],
  ['processedPreplanCount', 'processed_preplan_count'],
  ['approvedCount', 'approved_count'],
  ['convertedCount', 'converted_count'],
  ['scheduledCount', 'scheduled_count'],
  ['scheduleProcessedCount', 'schedule_processed_count'],
  ['partialScheduledCount', 'partial_scheduled_count'],
  ['materialWaitingCount', 'material_waiting_count'],
  ['failedCount', 'failed_count']
]
function preplanDueTaskRecord(task) {
  return record(task) || {}
}
function preplanDueTaskId(task = {}) {
  const source = preplanDueTaskRecord(task)
  return firstText(source.taskId, source.task_id, source.id)
}
function preplanDueTaskStatus(task = {}) {
  return uploadTaskStatus(preplanDueTaskRecord(task))
}
function preplanDueTaskStage(task = {}) {
  const source = preplanDueTaskRecord(task)
  return firstText(source.currentStage, source.current_stage, source.status, source.state).toLowerCase()
}
function preplanDueTaskDirectPercent(task = {}) {
  const source = preplanDueTaskRecord(task)
  const value = numberValue(firstText(source.progressPercent, source.progress_percent, source.percent, source.progress), NaN)
  if (!Number.isFinite(value)) return NaN
  const normalized = value > 0 && value <= 1 ? value * 100 : value
  return Math.max(0, Math.min(100, Math.round(normalized)))
}
function preplanDueTaskStageFloor(task = {}) {
  return PREPLAN_DUE_TASK_STAGE_MIN_PERCENT[preplanDueTaskStage(task)] ?? 4
}
function preplanDueTaskElapsedText(task = {}, now = Date.now()) {
  const source = preplanDueTaskRecord(task)
  const startedAt = firstText(source.startedAt, source.started_at)
  const finishedAt = firstText(source.finishedAt, source.finished_at)
  const startedMs = startedAt ? new Date(startedAt).getTime() : NaN
  if (!Number.isFinite(startedMs)) return '等待开始'
  const finishedMs = finishedAt ? new Date(finishedAt).getTime() : now
  const elapsedSeconds = Math.max(0, Math.floor((finishedMs - startedMs) / 1000))
  const minutes = Math.floor(elapsedSeconds / 60)
  const seconds = elapsedSeconds % 60
  return minutes > 0 ? `${minutes}分${String(seconds).padStart(2, '0')}秒` : `${seconds}秒`
}
function startPreplanDueTaskClock() {
  preplanDueTaskClock.value = Date.now()
  if (preplanDueTaskClockTimer) return
  preplanDueTaskClockTimer = setInterval(() => {
    preplanDueTaskClock.value = Date.now()
  }, 1000)
}
function stopPreplanDueTaskClock() {
  if (preplanDueTaskClockTimer) clearInterval(preplanDueTaskClockTimer)
  preplanDueTaskClockTimer = null
}
function preplanDueTaskHasRealProgress(task = {}) {
  const count = Math.max(
    preplanDueTaskNumber(task, 'processedPreplanCount', 'processed_preplan_count'),
    preplanDueTaskNumber(task, 'approvedCount', 'approved_count'),
    preplanDueTaskNumber(task, 'convertedCount', 'converted_count'),
    preplanDueTaskNumber(task, 'scheduledCount', 'scheduled_count'),
    preplanDueTaskNumber(task, 'scheduleProcessedCount', 'schedule_processed_count'),
    preplanDueTaskNumber(task, 'partialScheduledCount', 'partial_scheduled_count'),
    preplanDueTaskNumber(task, 'materialWaitingCount', 'material_waiting_count'),
    preplanDueTaskNumber(task, 'failedCount', 'failed_count')
  )
  const direct = preplanDueTaskDirectPercent(task)
  return count > 0 || (Number.isFinite(direct) && direct > 0 && preplanDueTaskStatus(task) !== 'failed')
}
function mergePreplanDueTask(current = {}, incoming = {}) {
  const currentRecord = record(current) || {}
  const incomingRecord = record(incoming) || {}
  if (!Object.keys(currentRecord).length) return incomingRecord
  if (!Object.keys(incomingRecord).length) return currentRecord
  const currentId = preplanDueTaskId(currentRecord)
  const incomingId = preplanDueTaskId(incomingRecord)
  if (currentId && incomingId && currentId !== incomingId) return incomingRecord
  const currentStatus = preplanDueTaskStatus(currentRecord)
  const incomingStatus = preplanDueTaskStatus(incomingRecord)
  if (PREPLAN_DUE_TASK_TERMINAL_STATUSES.has(currentStatus) && !PREPLAN_DUE_TASK_TERMINAL_STATUSES.has(incomingStatus)) {
    return currentRecord
  }
  const currentStage = preplanDueTaskStage(currentRecord)
  const incomingStage = preplanDueTaskStage(incomingRecord)
  const selectedStage = (PREPLAN_DUE_TASK_STAGE_RANK[incomingStage] ?? -1) >= (PREPLAN_DUE_TASK_STAGE_RANK[currentStage] ?? -1)
    ? incomingStage
    : currentStage
  const selectedStatus = PREPLAN_DUE_TASK_TERMINAL_STATUSES.has(incomingStatus) || !PREPLAN_DUE_TASK_TERMINAL_STATUSES.has(currentStatus)
    ? incomingStatus || currentStatus
    : currentStatus
  const merged = {
    ...currentRecord,
    ...incomingRecord,
    status: selectedStatus,
    currentStage: selectedStage,
    current_stage: selectedStage
  }
  PREPLAN_DUE_TASK_COUNT_KEYS.forEach(([camelKey, snakeKey]) => {
    const count = Math.max(
      preplanDueTaskNumber(currentRecord, camelKey, snakeKey),
      preplanDueTaskNumber(incomingRecord, camelKey, snakeKey)
    )
    merged[camelKey] = count
    merged[snakeKey] = count
  })
  const progressPercent = Math.max(
    Number.isFinite(preplanDueTaskDirectPercent(currentRecord)) ? preplanDueTaskDirectPercent(currentRecord) : 0,
    Number.isFinite(preplanDueTaskDirectPercent(incomingRecord)) ? preplanDueTaskDirectPercent(incomingRecord) : 0,
    preplanDueTaskPercent(currentRecord),
    preplanDueTaskPercent(incomingRecord),
    preplanDueTaskPercent(merged)
  )
  merged.progressPercent = progressPercent
  merged.progress_percent = progressPercent
  return merged
}
function preplanDueTaskText(task = {}) {
  const source = preplanDueTaskRecord(task)
  const stage = firstText(source.currentStage, source.current_stage, source.status)
  const stageText = {
    restoring: '正在恢复后台审批任务状态...',
    pending: '等待确认...',
    scheduled: '等待预约排程时间...',
    running: '审批排程中...',
    confirming_due: '正在确认批次审批范围',
    approving: '转正式中...',
    converting: '转正式中...',
    syncing: '正在同步工单到排产系统',
    scheduling: '正在批量排程',
    completed: '确认完成',
    partial_failed: '部分完成',
    failed: '确认失败'
  }[stage] || '审批排程中...'
  const total = numberValue(firstText(source.totalPreplanCount, source.total_preplan_count), 0)
  const processed = numberValue(firstText(source.processedPreplanCount, source.processed_preplan_count), 0)
  return total ? `${stageText} ${Math.min(processed, total)}/${total}` : stageText
}
function preplanDueTaskStageText(task = {}) {
  const source = preplanDueTaskRecord(task)
  const stage = firstText(source.currentStage, source.current_stage, source.status).toLowerCase()
  return {
    restoring: '正在恢复后台审批任务状态',
    submitting: '正在提交后台任务',
    pending: '等待后台审批任务启动',
    scheduled: '等待预约排程时间',
    running: '后台审批处理中',
    confirming_due: '正在确认批次审批范围',
    approving: '正在写入审批并转正式排产',
    converting: '正在生成正式工单',
    syncing: '正在同步工单到排产系统',
    scheduling: '正在批量排程',
    awaiting_formal_schedule: '正式工单已生成，等待预约排产时间',
    promoting: '正在检查物料并转正式排程',
    completed: '审批排程完成',
    partial_failed: '审批排程部分完成',
    failed: '审批排程失败'
  }[stage] || '审批排程处理中'
}
function preplanDueTaskFailureText(task = {}) {
  if (!isUploadTaskFailed(preplanDueTaskStatus(task))) return ''
  const source = preplanDueTaskRecord(task)
  const result = record(source.result) || record(source.data?.result) || record(source.data) || {}
  const summary = readableErrorText(source.errorSummary)
    || readableErrorText(source.error_summary)
    || readableErrorText(result.errorSummary)
    || readableErrorText(result.error_summary)
  if (summary) return summary
  const failures = normalizeList(source.failures || source.failureDetails || source.failure_details || result.failures || result.failureDetails || result.failure_details)
  const details = failures.map((failure) => readableErrorText(failure)).filter(Boolean).join('；')
  return details || '批次审批排程失败，请检查资源建议、交期和工艺配置后重试。'
}
function preplanDueTaskNumber(task = {}, camelKey, snakeKey) {
  return numberValue(firstText(task?.[camelKey], task?.[snakeKey]), 0)
}
function preplanDueTaskTotal(task = {}) {
  return preplanDueTaskNumber(task, 'totalPreplanCount', 'total_preplan_count') || preplanActionableDueRows(activePreplanRows.value).length || 1
}
function preplanDueTaskProcessed(task = {}) {
  return Math.max(
    preplanDueTaskNumber(task, 'processedPreplanCount', 'processed_preplan_count'),
    preplanDueTaskNumber(task, 'approvedCount', 'approved_count'),
    preplanDueTaskNumber(task, 'convertedCount', 'converted_count'),
    preplanDueTaskNumber(task, 'scheduledCount', 'scheduled_count'),
    preplanDueTaskNumber(task, 'scheduleProcessedCount', 'schedule_processed_count'),
    preplanDueTaskNumber(task, 'partialScheduledCount', 'partial_scheduled_count'),
    preplanDueTaskNumber(task, 'materialWaitingCount', 'material_waiting_count'),
    preplanDueTaskNumber(task, 'failedCount', 'failed_count')
  )
}
function preplanDueTaskStageDisplay(task = {}) {
  const stage = preplanDueTaskStage(task)
  if (stage === 'confirming_due') return { label: '确认交期', count: preplanDueTaskNumber(task, 'processedPreplanCount', 'processed_preplan_count') }
  if (stage === 'approving') return { label: '审批', count: preplanDueTaskNumber(task, 'approvedCount', 'approved_count') }
  if (stage === 'converting' || stage === 'syncing') return { label: '转正式', count: preplanDueTaskNumber(task, 'convertedCount', 'converted_count') }
  if (stage === 'scheduling') return { label: 'APS 处理', count: preplanDueTaskNumber(task, 'scheduleProcessedCount', 'schedule_processed_count') }
  return { label: '已处理', count: preplanDueTaskProcessed(task) }
}
const PREPLAN_DUE_TASK_STAGE_PROGRESS_RANGE = {
  confirming_due: [16, 28],
  approving: [32, 44],
  converting: [48, 64],
  syncing: [68, 76],
  materializing: [68, 76],
  scheduling: [80, 94],
  writing_back: [94, 98],
  postprocessing: [94, 98]
}
function preplanDueTaskFormalProgress(task = {}) {
  const processed = preplanDueTaskNumber(task, 'scheduleProcessedCount', 'schedule_processed_count')
  const scheduled = preplanDueTaskNumber(task, 'scheduledCount', 'scheduled_count')
  const total = Math.max(processed, scheduled)
  return { processed: Math.min(Math.max(processed, scheduled), total), scheduled: Math.min(scheduled, total), total }
}
function preplanDueTaskFormalProgressValue(task = {}) {
  const progress = preplanDueTaskFormalProgress(task)
  return progress.total > 0 ? `${progress.processed}/${progress.total}` : `${progress.processed}`
}
function preplanDueTaskScheduledProgressValue(task = {}) {
  const progress = preplanDueTaskFormalProgress(task)
  return progress.total > 0 ? `${progress.scheduled}/${progress.total}` : `${progress.scheduled}`
}
function preplanDueTaskUnscheduledCount(task = {}) {
  const progress = preplanDueTaskFormalProgress(task)
  return Math.max(progress.total - progress.scheduled, 0)
}
function preplanDueTaskPercent(task = {}) {
  const status = preplanDueTaskStatus(task)
  if (isUploadTaskDone(status) || isUploadTaskFailed(status)) return 100
  const stageFloor = preplanDueTaskStageFloor(task)
  const total = preplanDueTaskNumber(task, 'totalPreplanCount', 'total_preplan_count')
  if (total <= 0) return stageFloor
  const approved = preplanDueTaskNumber(task, 'approvedCount', 'approved_count')
  const converted = preplanDueTaskNumber(task, 'convertedCount', 'converted_count')
  const scheduled = preplanDueTaskNumber(task, 'scheduledCount', 'scheduled_count')
  const processed = preplanDueTaskNumber(task, 'processedPreplanCount', 'processed_preplan_count')
  const scheduleProcessed = Math.max(
    preplanDueTaskNumber(task, 'scheduleProcessedCount', 'schedule_processed_count'),
    scheduled
  )
  const stage = preplanDueTaskStage(task)
  const stageCount = stage === 'confirming_due'
    ? processed
    : stage === 'approving'
      ? approved
      : stage === 'converting' || stage === 'syncing' || stage === 'materializing'
        ? converted
        : stage === 'scheduling'
          ? scheduleProcessed
          : stage === 'writing_back' || stage === 'postprocessing'
            ? Math.max(scheduleProcessed, scheduled, processed, approved)
            : 0
  const range = PREPLAN_DUE_TASK_STAGE_PROGRESS_RANGE[stage]
  if (!range) return stageFloor
  const ratio = Math.max(0, Math.min(1, stageCount / Math.max(total, 1)))
  const stagePercent = Math.floor(range[0] + (range[1] - range[0]) * ratio)
  return Math.min(99, Math.max(stageFloor, stagePercent))
}
function preplanDueTaskBarPercent(task = {}) {
  return Math.max(preplanDueTaskPercent(task), preplanDueSubmitting.value ? 4 : 0)
}
function preplanDueReadCount(...values) {
  for (const value of values) {
    const parsed = numberValue(value, NaN)
    if (Number.isFinite(parsed)) return parsed
  }
  return 0
}
function preplanScheduleTriggerPayload() {
  if (!preplanScheduleTriggerDate.value || !preplanScheduleTriggerTime.value) return ''
  return `${preplanScheduleTriggerDate.value}T${preplanScheduleTriggerTime.value}:00`
}
function preplanScheduleTriggerText() {
  return preplanScheduleTriggerPayload()
    ? `${preplanScheduleTriggerDate.value} ${preplanScheduleTriggerTime.value}`
    : '立即执行'
}
function openPreplanMaterialReminderEditor() {
  preplanMaterialReminderDraft.value = preplanMaterialReminderTime.value || '18:00'
  preplanMaterialReminderDialog.value?.open?.()
}
function closePreplanMaterialReminderEditor() {
  preplanMaterialReminderDialog.value?.close?.()
}
function changePreplanMaterialReminderDraft(event) {
  preplanMaterialReminderDraft.value = firstText(event?.detail?.value, event?.target?.value, event, preplanMaterialReminderDraft.value, '18:00')
}
async function loadPreplanMaterialReminderTime() {
  const res = await productionPlannerAiConversationApi.getMaterialHandoffReminderConfig()
  if (res.code !== API_CODE_SUCCESS && res.code !== 200) return
  const data = record(res.data) || {}
  const nestedData = record(data.data) || {}
  const value = firstText(data.reminderTime, data.reminder_time, nestedData.reminderTime, nestedData.reminder_time, '18:00')
  preplanMaterialReminderTime.value = value
  preplanMaterialReminderDraft.value = value
}
async function savePreplanMaterialReminderTime() {
  const reminderTime = firstText(preplanMaterialReminderDraft.value)
  if (!reminderTime) {
    uni.showToast({ title: '请选择备料提醒时间', icon: 'none' })
    return
  }
  preplanMaterialReminderSaving.value = true
  try {
    const res = await productionPlannerAiConversationApi.updateMaterialHandoffReminderConfig(reminderTime)
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.message || '保存失败')
    const data = record(res.data) || {}
    const nestedData = record(data.data) || {}
    const value = firstText(data.reminderTime, data.reminder_time, nestedData.reminderTime, nestedData.reminder_time, reminderTime)
    preplanMaterialReminderTime.value = value
    preplanMaterialReminderDraft.value = value
    closePreplanMaterialReminderEditor()
  } catch (error) {
    toast.error(error?.message || '保存备料提醒时间失败')
  } finally {
    preplanMaterialReminderSaving.value = false
  }
}
function openPreplanScheduleTriggerEditor() {
  preplanScheduleTriggerDraftDate.value = preplanScheduleTriggerDate.value
  preplanScheduleTriggerDraftTime.value = preplanScheduleTriggerTime.value
  preplanScheduleTriggerDialog.value?.open?.()
}
function closePreplanScheduleTriggerEditor() {
  preplanScheduleTriggerDialog.value?.close?.()
}
function changePreplanScheduleTriggerDraftDate(event) {
  preplanScheduleTriggerDraftDate.value = datePickerValue(event)
}
function changePreplanScheduleTriggerDraftTime(event) {
  preplanScheduleTriggerDraftTime.value = firstText(event?.detail?.value, event?.target?.value, event)
}
function clearPreplanScheduleTrigger() {
  preplanScheduleTriggerDate.value = ''
  preplanScheduleTriggerTime.value = ''
  preplanScheduleTriggerDraftDate.value = ''
  preplanScheduleTriggerDraftTime.value = ''
  closePreplanScheduleTriggerEditor()
}
function savePreplanScheduleTrigger() {
  if (!preplanScheduleTriggerDraftDate.value || !preplanScheduleTriggerDraftTime.value) {
    uni.showToast({ title: '请选择完整排产日期和时间', icon: 'none' })
    return
  }
  const value = `${preplanScheduleTriggerDraftDate.value}T${preplanScheduleTriggerDraftTime.value}:00`
  if (new Date(value).getTime() <= Date.now()) {
    uni.showToast({ title: '预约排产时间必须晚于当前时间', icon: 'none' })
    return
  }
  preplanScheduleTriggerDate.value = preplanScheduleTriggerDraftDate.value
  preplanScheduleTriggerTime.value = preplanScheduleTriggerDraftTime.value
  closePreplanScheduleTriggerEditor()
}
function preplanDueApprovalCompleteMessage(response = {}, task = {}) {
  const convertResult = record(response.convertResult || response.convert_result) || {}
  const formalResult = record(response.formalResult || response.formal_result) || record(convertResult.formalResult || convertResult.formal_result) || {}
  const backendMessage = firstText(response.message, response.msg, convertResult.message, convertResult.msg)
  const confirmedDetails = normalizeList(response.confirmedDetails || response.confirmed_details)
  const deferredDetails = normalizeList(response.deferredOutsourceDetails || response.deferred_outsource_details)
  const confirmedCount = preplanDueReadCount(response.confirmedCount, response.confirmed_count, confirmedDetails.length)
  const formalScheduleCount = preplanDueReadCount(response.formalScheduleCount, response.formal_schedule_count, convertResult.formalScheduleCount, convertResult.formal_schedule_count)
  const generatedWorkOrderCount = preplanDueReadCount(
    response.generatedWorkOrderCount,
    response.generated_work_order_count,
    convertResult.generatedWorkOrderCount,
    convertResult.generated_work_order_count,
    formalResult.generatedWorkOrderCount,
    formalResult.generated_work_order_count,
    formalScheduleCount
  )
  const scheduledCount = preplanDueReadCount(response.batchScheduleCount, response.batch_schedule_count, convertResult.batchScheduleCount, convertResult.batch_schedule_count)
  const materialShortageCount = preplanDueReadCount(response.materialShortageCount, response.material_shortage_count, deferredDetails.filter((item) => firstText(item.reasonCategory, item.reason_category) === 'material_shortage').length)
  const processedPreplanCount = Math.max(
    confirmedCount,
    preplanDueReadCount(response.processedPreplanCount, response.processed_preplan_count, response.expandedPreplanCount, response.expanded_preplan_count)
  )
  const totalPreplanCount = Math.max(
    processedPreplanCount,
    preplanDueReadCount(response.totalPreplanCount, response.total_preplan_count, response.generatedPreplanCount, response.generated_preplan_count)
  )
  const taskId = firstText(response.taskId, response.task_id, task.taskId, task.task_id, task.id)
  const hasStructuredResult = processedPreplanCount > 0 || totalPreplanCount > 0 || confirmedCount > 0 || generatedWorkOrderCount > 0 || scheduledCount > 0
  if (!hasStructuredResult) return backendMessage
  return [
    `委外交期确认完成：本次处理预排产 ${processedPreplanCount || totalPreplanCount}/${totalPreplanCount || processedPreplanCount} 个`,
    `确认委外 ${confirmedCount} 个`,
    `生成正式工单记录 ${generatedWorkOrderCount} 条`,
    `APS 已排程 ${scheduledCount} 张`,
    materialShortageCount > 0 ? `未到料但可生成正式工单 ${materialShortageCount} 个，本次已生成，等待到料后可开工` : '',
    taskId ? `任务编号 ${taskId}` : ''
  ].filter(Boolean).join('；') + '。'
}
async function waitPreplanDueTask(taskId) {
  if (!taskId) return { status: 'completed' }
  const pollToken = ++preplanDuePollToken
  preplanDuePolling.value = true
  try {
    for (let attempt = 0; pollToken === preplanDuePollToken; attempt += 1) {
      if (attempt > 0) await wait(1200)
      const res = await productionPlannerAiConversationApi.getCostSheetOutsourceApprovalTask(taskId)
      if (res.code !== API_CODE_SUCCESS && res.code !== 200) {
        // The server task is durable. A temporary query failure must not turn a
        // completed approval into a client-side failure state.
        continue
      }
      const task = mergePreplanDueTask(preplanDueTask.value, uploadTask(res))
      setPreplanDueTask(task)
      const status = uploadTaskStatus(task)
      preplanDueSubmitText.value = preplanDueTaskText(task)
      if (isUploadTaskFailed(status)) {
        throw new Error(uploadTaskError(task) || '确认审批并批量排程失败')
      }
      if (isUploadTaskDone(status)) {
        return task
      }
    }
    return null
  } finally {
    if (pollToken === preplanDuePollToken) preplanDuePolling.value = false
  }
}
async function resumePreplanDueTaskPolling(task = preplanDueTask.value) {
  const taskId = preplanDueTaskId(task)
  if (!taskId || isUploadTaskDone(preplanDueTaskStatus(task)) || isUploadTaskFailed(preplanDueTaskStatus(task))) return
  try {
    const completedTask = await waitPreplanDueTask(taskId)
    if (completedTask) await finishRestoredPreplanDueTask(completedTask)
  } catch (error) {
    // The next dialog open retries the durable task; never erase recoverable progress.
    persistPreplanDueTask()
  }
}
async function appendPreplanDueResultMessage(task = {}) {
  const result = record(task.result) || record(task.data?.result) || record(task.data) || record(task) || {}
  const message = preplanDueApprovalCompleteMessage(result, task)
  if (!message) return false
  const taskId = firstText(task.taskId, task.task_id, result.taskId, result.task_id, result.id, Date.now())
  await persistAssistantMessage(message, {
    // Keep the server's proactive receipt id so either delivery path is idempotent.
    id: `production-outsource-approval-receipt-${taskId}`
  })
  return true
}
async function finishRestoredPreplanDueTask(task = {}) {
  const status = uploadTaskStatus(task)
  if (!isUploadTaskDone(status) || isUploadTaskFailed(status)) return
  preplanDuePolling.value = false
  preplanDueSubmitting.value = false
  preplanDueSubmitText.value = status === 'partial_failed' ? '部分排程完成' : '审批排程完成'
  preplanDialog.value?.close?.()
  preplanDueTask.value = null
  stopPreplanDueTaskClock()
  const assistantCountBeforeRefresh = messages.value.filter((message) => message.role === 'assistant').length
  await appendPreplanDueResultMessage(task)
  await refreshCurrentSessionMessages(assistantCountBeforeRefresh, { attempts: 4, delay: 500 })
}
async function submitPreplanDueConfirmation() {
  if (preplanDueSubmitting.value || preplanDueTaskRunning.value) return
  const rows = preplanActionableDueRows(activePreplanRows.value)
  const ids = rows.map(costSheetPreplanOrderId).filter(Number.isFinite)
  if (!ids.length) {
    uni.showToast({ title: '没有可审批转正式的预排产工单', icon: 'none' })
    return
  }
  const needsDueDate = rows.some((row) => costSheetSelectedOutsourceItems(row).length > 0)
  const dueItems = buildPreplanDueItems(rows)
  if (!dueItems.length) {
    uni.showToast({ title: '缺少审批排程明细，无法确认', icon: 'none' })
    return
  }
  const moldDueOverrides = preplanMoldDueOverridesPayload(rows)
  if (needsDueDate && !preplanDefaultDueDate.value && !Object.keys(moldDueOverrides).length) {
    uni.showToast({ title: '请先设置默认委外交期', icon: 'none' })
    preplanDueOpen.value = true
    return
  }
  const formalScheduleTriggerAt = preplanScheduleTriggerPayload()
  if (formalScheduleTriggerAt && new Date(formalScheduleTriggerAt).getTime() <= Date.now()) {
    uni.showToast({ title: '预约排产时间必须晚于当前时间', icon: 'none' })
    openPreplanScheduleTriggerEditor()
    return
  }
  preplanDueSubmitting.value = true
  const waitsForSchedule = Boolean(formalScheduleTriggerAt)
  setPreplanDueTask({
    status: waitsForSchedule ? 'scheduled' : 'pending',
    currentStage: waitsForSchedule ? 'scheduled' : 'submitting',
    startedAt: new Date().toISOString(),
    scheduledFor: formalScheduleTriggerAt || '',
    scheduled_for: formalScheduleTriggerAt || '',
    totalPreplanCount: rows.length,
    processedPreplanCount: 0,
    approvedCount: 0,
    convertedCount: 0,
    scheduledCount: 0,
    partialScheduledCount: 0,
    failedCount: 0
  })
  preplanDueSubmitText.value = '批量排程中...'
  try {
    const defaultDueTime = preplanDueTimeText(preplanDefaultDueDate.value)
    const batchId = firstText(activePreplanSection.value?.batchId, activePreplanSection.value?.batch_id) || undefined
    const generatedPreplanCount = numberValue(firstText(activePreplanSection.value?.generatedPreplanCount, activePreplanSection.value?.generated_preplan_count), rows.length)
    const payload = {
      ids: Array.from(new Set(ids)),
      batchId,
      batch_id: batchId,
      generatedPreplanCount,
      generated_preplan_count: generatedPreplanCount,
      outsourceItems: dueItems,
      outsource_items: dueItems,
      plannedDueTime: defaultDueTime,
      planned_due_time: defaultDueTime,
      moldDueOverrides,
      mold_due_overrides: moldDueOverrides,
      formalScheduleTriggerAt: formalScheduleTriggerAt || undefined,
      formal_schedule_trigger_at: formalScheduleTriggerAt || undefined,
      comment: '移动端排产人员确认审批并批量排程',
      agentSessionId: sessionId.value || undefined
    }
    const res = await productionPlannerAiConversationApi.approveCostSheetOutsourceAndSchedule(payload)
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.message || '确认审批并批量排程失败')
    const responseTask = uploadTask(res)
    if (isUploadTaskFailed(uploadTaskStatus(responseTask)) && !preplanDueTaskHasRealProgress(responseTask)) {
      throw new Error(uploadTaskError(responseTask) || res.message || '确认审批并批量排程失败')
    }
    setPreplanDueTask(mergePreplanDueTask(preplanDueTask.value, responseTask))
    const taskId = uploadTaskId(res)
    const task = await waitPreplanDueTask(taskId)
    if (!task) return
    setPreplanDueTask(mergePreplanDueTask(preplanDueTask.value, task))
    preplanDialog.value?.close?.()
    const status = uploadTaskStatus(task)
    uni.showToast({ title: status === 'partial_failed' ? '部分排程完成' : '审批排程完成', icon: 'none' })
    const assistantCountBeforeRefresh = messages.value.filter((message) => message.role === 'assistant').length
    // The server sends a proactive receipt for AI sessions, but its delivery
    // is asynchronous. Persist the same id locally as a fallback so the
    // completed approval always leaves a visible conversation reply.
    await appendPreplanDueResultMessage(task)
    await refreshCurrentSessionMessages(assistantCountBeforeRefresh, { attempts: 4, delay: 500 })
  } catch (error) {
    const currentTask = record(preplanDueTask.value) || {}
    // Do not manufacture a failed terminal state when polling or the app
    // lifecycle interrupts a task that the backend has already accepted.
    setPreplanDueTask(preplanDueTaskId(currentTask) ? currentTask : null)
    toast.error(error?.message || '确认审批并批量排程失败')
  } finally {
    preplanDuePolling.value = false
    preplanDueSubmitting.value = false
    preplanDueSubmitText.value = '确认审批并批量排程'
  }
}
function toggleSkippedGroup(reason) {
  const key = String(reason || '未说明原因')
  openedSkippedGroups.value = openedSkippedGroups.value.includes(key)
    ? openedSkippedGroups.value.filter((item) => item !== key)
    : [...openedSkippedGroups.value, key]
}
function costSheetPreplanGroupSkippedRows(rows = []) {
  const map = new Map()
  normalizeList(rows).forEach((row) => {
    const reason = firstText(row.reason, row.skipReason, row.skip_reason, row.message, '未说明原因')
    const group = map.get(reason) || { reason, rows: [] }
    group.rows.push(row)
    map.set(reason, group)
  })
  return Array.from(map.values()).sort((left, right) => right.rows.length - left.rows.length)
}
function costSheetPreplanReasonCategory(row = {}) {
  const reason = firstText(
    row.reasonCategory,
    row.reason_category,
    row.formalBlockReason,
    row.formal_block_reason,
    row.blockReason,
    row.block_reason,
    row.reason,
    row.message,
    row.status,
    '未说明原因'
  )
  const normalized = reason.replace(/\s+/g, '')
  const materialStatus = firstText(row.materialStatus, row.material_status).toLowerCase()
  if (materialStatus.includes('shortage') || materialStatus.includes('not_ready') || /物料.*(未齐套|非齐套|缺口|不足)|缺料/.test(normalized)) {
    return { key: 'material_shortage', label: '物料未齐套' }
  }
  if (/等待委外.*交期|委外交期.*(待确认|未确认)/.test(normalized)) {
    return { key: 'outsource_due_pending', label: '等待委外交期确认' }
  }
  if (/NC.*(缺少|未上传|不存在)|缺少.*NC/.test(normalized)) {
    return { key: 'nc_missing', label: '缺少 NC 数据' }
  }
  if (/工艺.*(缺少|未配置|不存在)|缺少.*工艺/.test(normalized)) {
    return { key: 'process_missing', label: '缺少工艺路线' }
  }
  if (/已转正式|转正式.*(成功|完成)|正式工单/.test(normalized)) {
    return { key: 'formalized', label: '已转正式工单' }
  }
  return { key: `reason:${reason}`, label: reason }
}
function costSheetPreplanGroupRowsByReason(rows = []) {
  const map = new Map()
  normalizeList(rows).forEach((row) => {
    const category = costSheetPreplanReasonCategory(row)
    const group = map.get(category.key) || { key: category.key, reason: category.label, rows: [] }
    group.rows.push(row)
    map.set(category.key, group)
  })
  return Array.from(map.values()).sort((left, right) => right.rows.length - left.rows.length)
}
function costSheetPreplanOperations(row = {}) {
  return normalizeList(row.operationItems || row.operation_items || row.operations || row.operationDetails || row.operation_details || row.operationList || row.operation_list || row.processes || row.process_list || row.routeOperations || row.route_operations)
}
function costSheetOutsourceItems(row = {}) {
  return normalizeList(row.outsourceItems || row.outsource_items || row.outsourceOperations || row.outsource_operations || row.suggestions || row.suggestionItems)
}
function costSheetPreplanOutsourceCategoryCounts(rows = []) {
  let mandatory = 0
  let capacitySuggested = 0
  normalizeList(rows).forEach((row) => {
    costSheetOutsourceItems(row).forEach((item) => {
      if (costSheetMandatoryOutsourceItem(item)) mandatory += 1
      else capacitySuggested += 1
    })
  })
  return { mandatory, capacitySuggested, total: mandatory + capacitySuggested }
}
function costSheetOperationKey(operation = {}, index = 0) {
  return firstText(
    operation.operationKey,
    operation.operation_key,
    operation.operationId,
    operation.operation_id,
    operation.operationNo,
    operation.operation_no,
    operation.targetCode,
    operation.target_code,
    operation.processCode,
    operation.process_code,
    costSheetOperationText(operation),
    `operation-${index}`
  )
}
function costSheetMatchingOutsourceItem(row = {}, operation = {}, items = costSheetOutsourceItems(row)) {
  const operationCode = normalizeMatchText(firstText(operation.operationNo, operation.operation_no, operation.targetCode, operation.target_code))
  const operationName = normalizeMatchText(firstText(operation.operationName, operation.operation_name, operation.operation))
  const operationText = normalizeMatchText(costSheetOperationText(operation))
  return normalizeList(items).find((item) => {
    const suggestionCode = normalizeMatchText(firstText(item.operationNo, item.operation_no, item.targetCode, item.target_code))
    const suggestionName = normalizeMatchText(firstText(item.operationName, item.operation_name, item.targetName, item.target_name, item.operation))
    const suggestionText = normalizeMatchText(costSheetOutsourceItemText(item))
    return Boolean(
      (operationCode && suggestionCode && operationCode === suggestionCode) ||
      (operationName && suggestionName && operationName === suggestionName) ||
      (operationText && suggestionText && suggestionText.includes(operationText)) ||
      (operationCode && suggestionText && suggestionText.includes(operationCode))
    )
  })
}
function costSheetMandatoryOutsourceItem(item = {}) {
  const itemType = firstText(item.type, item.itemType, item.item_type, item.suggestionType, item.suggestion_type).toLowerCase()
  const selectionSource = firstText(item.selectionSource, item.selection_source).toLowerCase()
  const reason = firstText(item.reason, item.outsourceReason, item.outsource_reason)
  return item.mandatoryOutsource === true ||
    item.mandatory_outsource === true ||
    ['mandatory', 'required', 'must_outsource'].includes(selectionSource) ||
    ['mandatory_outsource', 'must_outsource', 'heat_treatment_mandatory_outsource'].includes(itemType) ||
    /必定委外|必须委外/.test(reason)
}
function buildPreplanOperationSelectionMap(rows = []) {
  const selection = {}
  normalizeList(rows).forEach((row) => {
    const rowKey = costSheetPreplanRowKey(row)
    if (!rowKey) return
    const operations = costSheetPreplanOperations(row)
    if (!operations.length) return
    const mandatorySuggestions = costSheetOutsourceItems(row).filter(costSheetMandatoryOutsourceItem)
    selection[rowKey] = operations
      .map((operation, index) => costSheetOperationSuggested(row, operation, mandatorySuggestions) ? costSheetOperationKey(operation, index) : '')
      .filter(Boolean)
  })
  return selection
}
function costSheetSelectedOperationKeys(row = {}) {
  const rowKey = costSheetPreplanRowKey(row)
  if (!rowKey) return []
  if (Object.prototype.hasOwnProperty.call(preplanOperationSelectionMap.value, rowKey)) {
    return normalizeList(preplanOperationSelectionMap.value[rowKey]).map((item) => String(item))
  }
  return buildPreplanOperationSelectionMap([row])[rowKey] || []
}
function costSheetOperationSelected(row = {}, operation = {}, index = 0) {
  return costSheetSelectedOperationKeys(row).includes(costSheetOperationKey(operation, index))
}
function costSheetOperationToOutsourceItem(row = {}, operation = {}, index = 0) {
  const matched = costSheetMatchingOutsourceItem(row, operation)
  if (matched) return matched
  const operationName = firstText(operation.operationName, operation.operation_name, operation.operation, operation.processName, operation.process_name, operation.name, operation.process)
  const operationNo = firstText(operation.operationNo, operation.operation_no, operation.targetCode, operation.target_code, operation.processCode, operation.process_code)
  return {
    ...operation,
    operationName,
    operation_name: operationName,
    operationNo,
    operation_no: operationNo,
    targetName: operationName,
    target_name: operationName,
    reason: '生管审批选择工序委外',
    outsourceReason: '生管审批选择工序委外',
    outsource_reason: '生管审批选择工序委外',
    sequence: firstText(operation.sequence, operation.seq, index + 1)
  }
}
function costSheetSelectedOutsourceItems(row = {}) {
  const operations = costSheetPreplanOperations(row)
  if (!operations.length) return costSheetOutsourceItems(row)
  const selectedKeys = new Set(costSheetSelectedOperationKeys(row))
  return operations
    .map((operation, index) => selectedKeys.has(costSheetOperationKey(operation, index)) ? costSheetOperationToOutsourceItem(row, operation, index) : null)
    .filter(Boolean)
}
function setPreplanOperationSelection(row = {}, keys = []) {
  const rowKey = costSheetPreplanRowKey(row)
  if (!rowKey) return
  preplanOperationSelectionMap.value = {
    ...preplanOperationSelectionMap.value,
    [rowKey]: Array.from(new Set(normalizeList(keys).map((item) => String(item)).filter(Boolean)))
  }
}
function togglePreplanOperationSelection(row = {}, operation = {}, index = 0) {
  const key = costSheetOperationKey(operation, index)
  const keys = costSheetSelectedOperationKeys(row)
  setPreplanOperationSelection(row, keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key])
}
function selectAllPreplanOperations(row = {}) {
  setPreplanOperationSelection(row, costSheetPreplanOperations(row).map(costSheetOperationKey).filter(Boolean))
}
function clearPreplanOperationSelection(row = {}) {
  setPreplanOperationSelection(row, [])
}
function costSheetApprovalWholeSelected(row = {}) {
  const operations = costSheetPreplanOperations(row)
  return operations.length > 0 && costSheetSelectedOutsourceItems(row).length >= operations.length
}
function togglePreplanWholeOutsource(row = {}) {
  if (costSheetApprovalWholeSelected(row)) {
    clearPreplanOperationSelection(row)
    return
  }
  selectAllPreplanOperations(row)
}
function costSheetIsOutsourceApprovalDone(row = {}) {
  const status = firstText(row.approvalStatus, row.approval_status, row.status, row.preplanStatus, row.preplan_status).toLowerCase()
  return ['approved', 'done', 'completed', 'converted', '已审批', '已完成', '已转正式'].some((keyword) => status.includes(keyword)) ||
    Boolean(row.convertedWorkOrderId || row.converted_work_order_id || firstText(row.convertedWorkOrderNo, row.converted_work_order_no, row.workOrderNo, row.work_order_no))
}
function costSheetPreplanApprovalDone(row = {}) {
  const status = firstText(
    row.approvalStatus,
    row.approval_status,
    row.outsourceApprovalStatus,
    row.outsource_approval_status,
    row.convertStatus,
    row.convert_status,
    row.formalStatus,
    row.formal_status
  ).toLowerCase()
  return ['approved', 'done', 'completed', 'converted', 'formal', '已审批', '已完成', '已转正式'].some((keyword) => status.includes(keyword)) ||
    Boolean(row.convertedWorkOrderId || row.converted_work_order_id || firstText(row.convertedWorkOrderNo, row.converted_work_order_no))
}
function costSheetApprovalStatusText(row = {}) {
  if (costSheetIsOutsourceApprovalDone(row)) return '已审批'
  const selected = costSheetSelectedOutsourceItems(row).length
  return selected > 0 ? `委外 ${selected} 项` : '不委外'
}
function costSheetOutsourceItemText(item = {}) {
  const target = firstText(item.targetName, item.target_name, item.operationName, item.operation_name, item.operation)
  const reason = firstText(item.reason, item.outsourceReason, item.outsource_reason)
  return [target, reason].filter(Boolean).join('：') || '-'
}
function costSheetApprovalProcessText(row = {}) {
  return costSheetApprovalScopeSummary(row)
}
function costSheetApprovalSourceText(row = {}) {
  return firstText(
    row.sourcePreplanNo,
    row.source_preplan_no,
    row.sourcePreplanOrderNo,
    row.source_preplan_order_no,
    row.sourcePreplanId,
    row.source_preplan_id
  )
}
function costSheetApprovalReasonValue(row = {}) {
  const key = costSheetPreplanRowKey(row)
  return (key && preplanReasonOverrides.value[key]) || costSheetApprovalReason(row)
}
function updatePreplanApprovalReason(row = {}, event = {}) {
  const key = costSheetPreplanRowKey(row)
  if (!key) return
  const value = firstText(event?.detail?.value, event?.target?.value)
  preplanReasonOverrides.value = { ...preplanReasonOverrides.value, [key]: value }
}
function costSheetApprovalReason(row = {}) {
  if (costSheetApprovalWholeSelected(row)) return '生管审批选择委外'
  if (costSheetSelectedOutsourceItems(row).length > 0) {
    const selectedOperationReasons = costSheetPreplanOperations(row)
      .filter((operation, index) => costSheetOperationSelected(row, operation, index))
      .flatMap((operation) => costSheetSplitApprovalReasons(firstText(operation.reason, operation.outsourceReason, operation.outsource_reason)))
      .filter((item) => !costSheetIsSyntheticApprovalReason(item))
    const uniqueOperationReasons = Array.from(new Set(selectedOperationReasons))
    if (uniqueOperationReasons.length) return uniqueOperationReasons.join('；')
    return '生管审批选择工序委外'
  }
  const suggestionReasons = costSheetApprovalDecisionReasonCandidates(row)
    .flatMap((item) => costSheetSplitApprovalReasons(firstText(item)))
    .filter((item) => !costSheetIsSyntheticApprovalReason(item))
  const uniqueSuggestionReasons = Array.from(new Set(suggestionReasons))
  if (uniqueSuggestionReasons.length) return uniqueSuggestionReasons.join('；')
  return '保留为内部正式排产'
}
function costSheetOperationText(operation = {}) {
  const code = firstText(operation.operationNo, operation.operation_no, operation.targetCode, operation.target_code)
  const name = firstText(operation.operationName, operation.operation_name, operation.operation, operation.processName, operation.process_name, operation.name, operation.process)
  return displayValue([code, name].filter(Boolean).join(' / '), '-')
}
function costSheetOperationDeviceText(operation = {}) {
  const direct = firstText(
    operation.equipment,
    operation.equipmentName,
    operation.equipment_name,
    operation.equipmentCode,
    operation.equipment_code,
    operation.assignedEquipment,
    operation.assigned_equipment,
    operation.machine,
    operation.machineName,
    operation.machine_name,
    operation.device,
    operation.deviceName,
    operation.device_name,
    operation.resourceName,
    operation.resource_name,
    operation.resource,
    operation.workstation
  )
  if (direct) return direct
  const candidates = normalizeList(operation.candidateEquipments || operation.candidate_equipments || operation.candidateDevices || operation.candidate_devices)
  const names = candidates.map((item) => firstText(item.equipmentName, item.equipment_name, item.equipmentCode, item.equipment_code, item.name, item.code)).filter(Boolean)
  return names.length ? names.join('、') : '-'
}
function normalizeMatchText(value) {
  return String(value || '').replace(/\s+/g, '').toLowerCase()
}
function costSheetOperationSuggested(row = {}, operation = {}, suggestions = costSheetOutsourceItems(row)) {
  return Boolean(costSheetMatchingOutsourceItem(row, operation, suggestions))
}
function costSheetPreplanRowTitle(row = {}) {
  return [
    firstText(row.fileName, row.file_name, row.filename),
    firstText(row.sessionCode, row.session_code, row.session),
    firstText(row.moldNo, row.mold_no),
    firstText(row.partNo, row.part_no),
    firstText(row.partName, row.part_name),
    firstText(row.preplanNo, row.preplan_no, row.orderNo, row.order_no, row.workOrderNo, row.work_order_no)
  ]
    .filter(Boolean)
    .join(' / ') || displayValue(firstText(row.title, row.name), '-')
}
function costSheetPreplanDialogOrderLabel(row = {}) {
  const workOrderNo = firstText(row.workOrderNo, row.work_order_no, row.convertedWorkOrderNo, row.converted_work_order_no, row.orderNo, row.order_no)
  const preplanNo = firstText(row.preplanNo, row.preplan_no, row.preplanOrderNo, row.preplan_order_no)
  if (workOrderNo) return `正式工单 ${workOrderNo}`
  if (preplanNo) return `预排产工单 ${preplanNo}`
  return costSheetPreplanRowTitle(row)
}
function costSheetPreplanDialogPartLabel(row = {}) {
  return firstText(row.partNo, row.part_no, row.partCode, row.part_code, row.itemNo, row.item_no, row.itemCode, row.item_code, '-')
}
function costSheetPreplanDialogPreplanNo(row = {}) {
  return firstText(row.preplanNo, row.preplan_no, row.preplanOrderNo, row.preplan_order_no)
}
function costSheetPreplanDialogPrimaryLabel(row = {}) {
  return [
    firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code),
    costSheetPreplanDialogPartLabel(row),
    firstText(row.partName, row.part_name, row.itemName, row.item_name),
    costSheetPreplanDialogPreplanNo(row)
  ].filter((item) => item && item !== '-').join(' / ') || costSheetPreplanDialogOrderLabel(row)
}
function costSheetPreplanDialogStatus(row = {}) {
  const raw = firstText(
    row.reason,
    row.formalBlockReason,
    row.formal_block_reason,
    row.blockReason,
    row.block_reason,
    row.message,
    row.status
  )
  if (!raw) return ''
  const text = /等待委外.*转正式排产/.test(raw)
    ? '等待委外交期确认后随整批预排产转正式排产'
    : raw
  return firstText(row.workOrderNo, row.work_order_no, row.convertedWorkOrderNo, row.converted_work_order_no)
    ? `转正式结果：${text}`
    : `暂不能转正式工单：${text}`
}
function costSheetPreplanDialogSharedText(row = {}) {
  const members = normalizeList(row.sharedMembers || row.shared_members)
  const count = Math.max(numberValue(firstText(row.sharedMemberCount, row.shared_member_count), 0), members.length)
  if (!count) return ''
  const codes = members
    .map((item) => firstText(item.partNo, item.part_no, item.partCode, item.part_code))
    .filter(Boolean)
  const suffix = codes.length ? `（${codes.slice(0, 6).join('、')}${codes.length > 6 ? '...' : ''}）` : ''
  return `拼料成员：已随共料主板纳入 ${count} 个${suffix}`
}
function costSheetPreplanDialogRowKey(groupReason = '', row = {}, index = 0) {
  return [
    'preplan-row',
    groupReason,
    firstText(row.preplanNo, row.preplan_no, row.preplanOrderNo, row.preplan_order_no),
    firstText(row.preplanOrderId, row.preplan_order_id, row.preplanId, row.preplan_id, row.orderId, row.order_id, row.id),
    firstText(row.partNo, row.part_no, row.partId, row.part_id),
    index
  ].filter((item) => item !== '').join(':')
}
function costSheetPreplanDialogOperationKey(groupReason = '', row = {}, index = 0) {
  return `operation:${costSheetPreplanDialogRowKey(groupReason, row, index)}`
}
function costSheetPreplanPartLabel(row = {}) {
  const partNo = firstText(row.partNo, row.part_no, row.partCode, row.part_code, row.itemNo, row.item_no, row.itemCode, row.item_code)
  if (partNo) return `零件号：${partNo}`
  const status = firstText(row.statusLabel, row.status_label, row.status, row.state)
  if (status) return `状态：${status}`
  return displayValue(firstText(row.description, row.summary, row.note, row.message, row.error), '暂无明细')
}
function costSheetPreplanRowDesc(row = {}, variant = '') {
  if (variant === 'skipped') return displayValue(firstText(row.reason, row.skipReason, row.skip_reason, row.message), '暂无原因')
  const process = firstText(row.processName, row.process_name, row.operationName, row.operation_name, row.process)
  const device = firstText(row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource)
  const status = firstText(row.statusLabel, row.status_label, row.status)
  return [process, device, status].filter(Boolean).join(' · ') || displayValue(firstText(row.description, row.summary, row.note), '暂无明细')
}
function costSheetPreplanReceiptPartSummary(row = {}) {
  const part = [
    firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code),
    firstText(row.partNo, row.part_no, row.partCode, row.part_code),
    firstText(row.partName, row.part_name, row.itemName, row.item_name)
  ].filter(Boolean).join(' / ')
  const process = firstText(row.processName, row.process_name, row.process, '工艺路线')
  return [part, process].filter(Boolean).join(' ') || costSheetPreplanRowDesc(row, 'preplan')
}
function costSheetReceiptPreplanRowKey(row = {}, index = 0) {
  const identity = [
    firstText(row.preplanNo, row.preplan_no, row.preplanOrderNo, row.preplan_order_no),
    firstText(row.id, row.preplanId, row.preplan_id, row.preplanOrderId, row.preplan_order_id),
    firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code),
    firstText(row.partNo, row.part_no, row.partCode, row.part_code)
  ].filter(Boolean)
  return identity.length ? ['receipt-preplan', ...identity].join(':') : `receipt-preplan:index:${index}`
}
function costSheetReceiptPreplanPartKey(row = {}) {
  return normalizeMatchText(firstText(row.partNo, row.part_no, row.partCode, row.part_code, row.partId, row.part_id))
}
function costSheetReceiptPreplanSameMold(left = {}, right = {}) {
  return normalizeMatchText(costSheetApprovalGroupMoldNo(left)) === normalizeMatchText(costSheetApprovalGroupMoldNo(right))
}
function costSheetReceiptPreplanGroups(rows = []) {
  const relatedRows = normalizeList(rows)
  const attached = new Set()
  const groups = relatedRows
    .filter((row) => !costSheetApprovalIsSharedBoardChild(row, relatedRows))
    .map((row, index) => {
      const children = []
      const addChild = (child = {}) => {
        const partKey = costSheetReceiptPreplanPartKey(child)
        if (!partKey || partKey === costSheetReceiptPreplanPartKey(row)) return
        if (!children.some((item) => costSheetReceiptPreplanPartKey(item) === partKey)) children.push(child)
      }
      normalizeList(row.sharedMembers || row.shared_members).forEach((member) => {
        const child = relatedRows.find((candidate) => candidate !== row && costSheetReceiptPreplanSameMold(candidate, row) && costSheetReceiptPreplanPartKey(candidate) === costSheetReceiptPreplanPartKey(member))
        if (child) attached.add(child)
        addChild(child || {
          moldNo: costSheetApprovalGroupMoldNo(row),
          projectNo: firstText(row.projectNo, row.project_no),
          isSharedBoardChild: true,
          sharedParentPartNo: firstText(row.partNo, row.part_no, row.partCode, row.part_code),
          ...member
        })
      })
      relatedRows.forEach((candidate) => {
        if (candidate === row || !costSheetReceiptPreplanSameMold(candidate, row)) return
        const parentPart = normalizeMatchText(firstText(candidate.sharedParentPartNo, candidate.shared_parent_part_no))
        const parentId = firstText(candidate.sharedParentPartId, candidate.shared_parent_part_id)
        const rowPart = costSheetReceiptPreplanPartKey(row)
        const rowId = firstText(row.partId, row.part_id)
        if ((parentPart && parentPart === rowPart) || (parentId && rowId && parentId === rowId)) {
          attached.add(candidate)
          addChild(candidate)
        }
      })
      return {
        key: `receipt-preplan-group:${costSheetReceiptPreplanRowKey(row, index)}`,
        row,
        children
      }
    })
  const roots = new Set(groups.map((group) => group.row))
  return [
    ...groups.filter((group) => !attached.has(group.row)),
    ...relatedRows
      .filter((row) => !roots.has(row) && !attached.has(row))
      .map((row, index) => ({
        key: `receipt-preplan-detached:${costSheetReceiptPreplanRowKey(row, index)}`,
        row,
        children: []
      }))
  ]
}
function isReceiptPreplanChildrenOpen(groupKey = '') {
  return expandedReceiptPreplanChildrenKeys.value.includes(groupKey)
}
function toggleReceiptPreplanChildren(groupKey = '') {
  if (!groupKey) return
  expandedReceiptPreplanChildrenKeys.value = isReceiptPreplanChildrenOpen(groupKey)
    ? expandedReceiptPreplanChildrenKeys.value.filter((item) => item !== groupKey)
    : [...expandedReceiptPreplanChildrenKeys.value, groupKey]
}
function costSheetReceiptPreplanDisplayRows(rows = [], expandedChildKeys = []) {
  const expandedKeys = new Set(normalizeList(expandedChildKeys))
  return costSheetReceiptPreplanGroups(rows).flatMap((group, groupIndex) => {
    const parent = {
      row: group.row,
      children: group.children,
      groupKey: group.key,
      sequence: String(groupIndex + 1),
      isChild: false
    }
    if (!expandedKeys.has(group.key)) return [parent]
    return [parent, ...group.children.map((row, childIndex) => ({
      row,
      children: [],
      groupKey: group.key,
      sequence: `${groupIndex + 1}.${childIndex + 1}`,
      isChild: true
    }))]
  })
}
function costSheetReceiptPreplanDisplayKey(displayRow = {}, index = 0) {
  return `${displayRow.groupKey || 'receipt-preplan'}:${costSheetReceiptPreplanRowKey(displayRow.row, index)}:${displayRow.isChild ? 'child' : 'parent'}`
}
function costSheetReceiptPreplanBoardLabel(row = {}, children = [], isChild = false) {
  if (isChild || costSheetApprovalIsSharedBoardChild(row)) return '拼料子板'
  return normalizeList(children).length || costSheetApprovalBoardType(row) === 'shared' ? '共料主板' : '独料板'
}
function isReceiptPreplanRowExpanded(row = {}, index = 0) {
  return expandedReceiptPreplanKeys.value.includes(costSheetReceiptPreplanRowKey(row, index))
}
function toggleReceiptPreplanRow(row = {}, index = 0) {
  const key = costSheetReceiptPreplanRowKey(row, index)
  expandedReceiptPreplanKeys.value = expandedReceiptPreplanKeys.value.includes(key)
    ? expandedReceiptPreplanKeys.value.filter((item) => item !== key)
    : [...expandedReceiptPreplanKeys.value, key]
}
function costSheetReceiptPreplanDueText(row = {}) {
  const due = firstText(row.plannedDueTime, row.planned_due_time, row.plannedDueDate, row.planned_due_date, row.dueDate, row.due_date)
  return due ? formatPreplanDateTimeText(due) : '未设置'
}
function costSheetReceiptPreplanMaterialText(row = {}) {
  const status = firstText(row.materialStatusLabel, row.material_status_label, row.materialStatus, row.material_status)
  if (/^(pending_material|not_arrived|unavailable|missing|pending)$/i.test(status)) return '未到料'
  if (/^(partial)$/i.test(status)) return '部分到料'
  if (/^(shortage|not_ready)$/i.test(status)) return '未齐套'
  if (/^(arrived|ready|available)$/i.test(status)) return status.toLowerCase() === 'ready' ? '已齐套' : '已到料'
  return status || '未同步'
}
function costSheetReceiptPreplanQuantityText(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return firstText(value, '0')
  return Number.isInteger(number) ? String(number) : String(Number(number.toFixed(3)))
}
function costSheetReceiptPreplanNoteText(row = {}) {
  const direct = firstText(row.reason, row.formalBlockReason, row.formal_block_reason, row.blockReason, row.block_reason, row.message)
  if (direct && direct !== '-') return direct
  const required = firstText(row.materialRequiredQuantity, row.material_required_quantity)
  const available = firstText(row.materialAvailableQuantity, row.material_available_quantity)
  const shortage = firstText(row.materialShortageQuantity, row.material_shortage_quantity)
  if (required || available || shortage) {
    return `物料尚未齐套，所需 ${costSheetReceiptPreplanQuantityText(required)}，有效可用 ${costSheetReceiptPreplanQuantityText(available)}，缺口为 ${costSheetReceiptPreplanQuantityText(shortage)}`
  }
  return ''
}
function costSheetReceiptPreplanRouteText(row = {}) {
  const route = Array.from(new Set(costSheetPreplanOperations(row)
    .map((operation) => firstText(operation.operationNo, operation.operation_no, operation.targetCode, operation.target_code, operation.operationName, operation.operation_name))
    .filter(Boolean)))
  return route.length ? route.join(' → ') : firstText(row.processName, row.process_name, row.process, row.routeName, row.route_name, '未返回工艺路线')
}
function costSheetReceiptOperationEquipmentText(operation = {}) {
  const equipment = costSheetOperationDeviceText(operation)
  return equipment === '-' ? '未分配设备' : equipment
}
function costSheetReceiptOperationHoursText(operation = {}) {
  const hours = firstText(operation.hours, operation.workHours, operation.work_hours, operation.duration, operation.planHours, operation.plan_hours)
  return hours ? `${hours} 小时` : '待确认'
}
function costSheetReceiptOperationModeText(operation = {}) {
  return firstText(operation.processingMethod, operation.processing_method, operation.processingMode, operation.processing_mode, operation.processMode, operation.process_mode, operation.isOutsourced || operation.is_outsourced || operation.outsource ? '委外' : '', '内制')
}
function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16)
  return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
function sessionGroupLabel(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '正在对话中的会话'
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const startOfDate = new Date(date)
  startOfDate.setHours(0, 0, 0, 0)
  const diffDays = Math.floor((startOfToday.getTime() - startOfDate.getTime()) / 86400000)
  if (diffDays <= 0) return '正在对话中的会话 · 今天'
  if (diffDays === 1) return '正在对话中的会话 · 昨天'
  if (diffDays < 7) return '正在对话中的会话 · 近七天'
  return '正在对话中的会话 · 更早'
}
function formatRelativeTime(value) {
  const diff = Date.now() - new Date(value).getTime()
  if (!Number.isFinite(diff)) return ''
  const minute = Math.max(Math.floor(diff / 60000), 0)
  if (minute < 1) return '刚刚'
  if (minute < 60) return `${minute} 分钟`
  const hour = Math.floor(minute / 60)
  return hour < 24 ? `${hour} 小时` : `${Math.floor(hour / 24)} 天`
}
function scrollToBottom() {
  contentAtBottom.value = true
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => { scrollIntoView.value = 'message-bottom' })
  })
}
function handleContentScroll(event = {}) {
  const top = Number(event?.detail?.scrollTop)
  if (!Number.isFinite(top)) return
  const detail = event?.detail || {}
  const scrollHeight = Number(detail.scrollHeight)
  const clientHeight = Number(detail.clientHeight || detail.height)
  if (Number.isFinite(scrollHeight) && Number.isFinite(clientHeight)) {
    contentAtBottom.value = scrollHeight - clientHeight - top <= 80
    return
  }
  const query = typeof uni.createSelectorQuery === 'function' ? uni.createSelectorQuery() : null
  if (!query) return
  query.select('.content-scroll').scrollOffset((offset = {}) => {
    const total = Number(offset.scrollHeight)
    const viewport = Number(offset.height)
    contentAtBottom.value = Number.isFinite(total) && Number.isFinite(viewport)
      ? total - viewport - top <= 80
      : contentAtBottom.value
  }).exec()
}
function resetContentScroll() {
  scrollIntoView.value = ''
  contentScrollTop.value = 1
  nextTick(() => { contentScrollTop.value = 0 })
}
function setPageNavigationTitle() {
  if (typeof uni.setNavigationBarTitle === 'function') {
    uni.setNavigationBarTitle({ title: PAGE_NAV_TITLE })
  }
}
async function initPage() {
  setPageNavigationTitle()
  const ok = await authGuard(['ai:procurementConversation:productionPlanner'], ['production_planner'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await openTodo()
}
onLoad(initPage)
onShow(() => {
  setPageNavigationTitle()
  if (preplanDueTask.value) startPreplanDueTaskClock()
  if (initialized.value && currentMode.value === 'todo') loadRoleQueue()
  if (initialized.value && currentMode.value === 'orderCenter') loadProductionOrders()
  if (initialized.value && currentMode.value === 'chat' && sessionId.value) {
    startChatMessagePolling(sessionId.value)
    refreshCurrentSessionMessages(0, { attempts: 5, delay: 700 }).then(() => syncSidebarSummaries())
  }
})
onHide(() => {
  stopChatMessagePolling()
  stopPreplanDueTaskClock()
  if (costSheetDirectoryRefreshTimer.value) {
    clearInterval(costSheetDirectoryRefreshTimer.value)
    costSheetDirectoryRefreshTimer.value = null
  }
})
onUnload(() => {
  preplanDuePollToken += 1
  costSheetPreplanPollToken += 1
  stopChatMessagePolling()
  stopPreplanDueTaskClock()
  preplanDuePolling.value = false
  clearAllCostSheetProgressTimers()
  if (costSheetDirectoryRefreshTimer.value) {
    clearInterval(costSheetDirectoryRefreshTimer.value)
    costSheetDirectoryRefreshTimer.value = null
  }
})
</script>

<style scoped>
.page { width:100vw; height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#f4f7fb; overflow:hidden; color:#0f172a; box-sizing:border-box; }
:global(html),:global(body),:global(uni-page-body),:global(uni-page-wrapper),:global(uni-page) { width:100%; height:100%; overflow:hidden !important; }
:global(::-webkit-scrollbar) { width:0 !important; height:0 !important; display:none !important; }
.chat-head { position:fixed; left:0; right:0; top:var(--window-top, 0px); z-index:80; min-height:108rpx; padding:18rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; gap:14rpx; box-sizing:border-box; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:4rpx; font-size:22rpx; color:#64748b; }
.icon-btn { width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:0; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.menu-btn { background:transparent; }
.mode-tabs { position:fixed; left:0; right:0; top:calc(var(--window-top, 0px) + 108rpx); z-index:79; height:112rpx; padding:24rpx 20rpx 14rpx; background:#eef3f9; border-bottom:1rpx solid #dbe4ef; display:grid; grid-template-columns:repeat(3,1fr); gap:10rpx; box-sizing:border-box; }
.mode-tab { min-width:0; height:70rpx; min-height:70rpx; margin:0; padding:0 8rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.mode-tab text { color:#334155; font-size:24rpx; font-weight:800; }
.mode-tab.active { background:#dde7f3; }
.content-scroll { position:fixed; left:0; right:0; top:calc(var(--window-top, 0px) + 220rpx); bottom:0; z-index:1; height:auto; min-height:0; margin-top:0; box-sizing:border-box; overflow:hidden; scrollbar-width:none; -ms-overflow-style:none; overscroll-behavior:contain; }
.content-scroll.is-static { touch-action:none; overscroll-behavior:none; }
.content-scroll::-webkit-scrollbar { width:0; height:0; display:none; }
.content-inner { width:100%; min-height:100%; padding:20rpx; box-sizing:border-box; overflow-x:hidden; }
.page-title-row,.task-card-head,.order-panel-head { display:flex; align-items:center; justify-content:space-between; gap:16rpx; min-width:0; }
.view-title { display:block; font-size:38rpx; line-height:1.25; font-weight:900; }
.small-btn,.query-btn,.icon-refresh { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; color:#334155; font-size:22rpx; font-weight:800; }
.icon-refresh { width:58rpx; padding:0; }
.agent-task-panel { margin-top:18rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; overflow:hidden; }
.panel-head { padding:18rpx 22rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.panel-head > view { flex:1; min-width:0; }
.panel-title { display:block; color:#0f172a; font-size:28rpx; font-weight:900; }
.panel-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.state-card { margin-top:18rpx; padding:24rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; color:#64748b; font-size:23rpx; }
.agent-task-panel .state-card { margin:14rpx; }
.state-card.error { border-color:#fecaca; background:#fef2f2; color:#b91c1c; }
.agent-empty-card { margin:18rpx 22rpx; padding:18rpx; border:1rpx dashed #cbd5e1; border-radius:12rpx; background:#f8fafc; display:flex; align-items:flex-start; gap:14rpx; }
.agent-empty-card view { flex:1; min-width:0; display:grid; gap:5rpx; }
.agent-empty-card text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.agent-empty-card text:last-child { color:#64748b; font-size:21rpx; line-height:1.4; }
.task-list { margin:18rpx 22rpx; display:grid; gap:18rpx; }
.quality-todo-list { padding:18rpx 22rpx 22rpx; display:grid; gap:18rpx; min-width:0; overflow:hidden; box-sizing:border-box; }
.quality-todo-card { width:100%; max-width:100%; min-width:0; padding:22rpx; border:1rpx solid #cbd5e1; border-left:5rpx solid #0f172a; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 22rpx rgba(15,23,42,.045); box-sizing:border-box; overflow:hidden; }
.quality-todo-top { display:grid; grid-template-columns:minmax(0, 1fr); gap:14rpx; min-width:0; }
.quality-todo-title-wrap { flex:1; min-width:0; display:grid; gap:12rpx; }
.quality-todo-title-row { display:flex; align-items:center; gap:10rpx; flex-wrap:wrap; min-width:0; }
.quality-todo-no { min-width:0; color:#0f172a; font-size:28rpx; line-height:1.25; font-weight:900; word-break:break-all; overflow-wrap:anywhere; }
.quality-stage-pill,.quality-follow-pill { flex:0 0 auto; padding:5rpx 12rpx; border-radius:999rpx; font-size:20rpx; line-height:1.2; font-weight:900; }
.quality-stage-pill { border:1rpx solid #bfdbfe; color:#1d4ed8; background:#eff6ff; }
.quality-follow-pill { justify-self:start; border:1rpx solid #dbe4ef; color:#334155; background:#f8fafc; }
.quality-todo-desc { display:block; width:100%; max-width:100%; color:#0f172a; font-size:25rpx; line-height:1.45; font-weight:800; white-space:normal; word-break:break-all; overflow-wrap:anywhere; }
.quality-todo-detail-lines { display:grid; gap:5rpx; color:#334155; font-size:22rpx; line-height:1.42; }
.quality-todo-detail-lines text { white-space:normal; word-break:break-all; overflow-wrap:anywhere; }
.quality-meta-grid { margin-top:18rpx; display:grid; grid-template-columns:1fr; gap:8rpx; }
.quality-meta-cell { min-width:0; display:grid; grid-template-columns:120rpx minmax(0, 1fr); align-items:start; gap:8rpx; }
.quality-meta-cell text:first-child { color:#64748b; font-size:21rpx; line-height:1.35; }
.quality-meta-cell text:last-child { min-width:0; color:#334155; font-size:22rpx; line-height:1.35; font-weight:700; white-space:normal; word-break:break-all; overflow-wrap:anywhere; }
.quality-attachment-row { margin-top:16rpx; display:flex; align-items:flex-start; gap:12rpx; color:#64748b; font-size:21rpx; line-height:1.35; }
.quality-attachment-row > text { flex:0 0 auto; padding-top:6rpx; }
.quality-attachment-row > view { flex:1; min-width:0; display:flex; gap:8rpx; flex-wrap:wrap; }
.quality-attachment-chip { max-width:100%; padding:5rpx 12rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; color:#2563eb; background:#eff6ff; font-size:21rpx; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.quality-stage-scroll { width:100%; max-width:100%; margin-top:20rpx; overflow:hidden; }
.quality-stage-line { min-width:620rpx; display:flex; border-top:4rpx solid #cbd5e1; }
.quality-stage-step { position:relative; flex:1 0 150rpx; min-width:0; padding:16rpx 8rpx 0 0; color:#334155; font-size:21rpx; line-height:1.3; font-weight:800; box-sizing:border-box; }
.quality-stage-bar { position:absolute; left:0; right:0; top:-4rpx; height:4rpx; background:#cbd5e1; }
.quality-stage-step.done .quality-stage-bar,.quality-stage-step.current .quality-stage-bar { background:#0f172a; }
.quality-stage-step.current text:first-of-type { color:#0f172a; }
.quality-stage-time { display:block; margin-top:5rpx; color:#2563eb; font-size:20rpx; font-weight:700; }
.task-card,.order-panel,.composer-card { width:100%; max-width:100%; min-width:0; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; box-shadow:0 10rpx 28rpx rgba(15,23,42,.05); box-sizing:border-box; overflow:hidden; }
.task-card { padding:20rpx; }
.task-card-head { align-items:flex-start; }
.task-card-head > view { flex:1; min-width:0; }
.tag-row { display:flex; gap:8rpx; margin-bottom:10rpx; flex-wrap:wrap; }
.tag { padding:4rpx 12rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; }
.tag.warning { border:1rpx solid #fed7aa; color:#c2410c; background:#fff7ed; }
.tag.danger { border:1rpx solid #fecaca; color:#b91c1c; background:#fef2f2; }
.tag.blue { border:1rpx solid #bfdbfe; color:#1d4ed8; background:#eff6ff; }
.task-title { display:block; color:#0f172a; font-size:27rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.task-kind,.task-time { display:block; margin-top:6rpx; color:#64748b; font-size:21rpx; }
.task-time { flex:0 1 150rpx; max-width:150rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-align:right; }
.task-meta { margin-top:18rpx; display:grid; grid-template-columns:1fr; border-left:1rpx solid #e2e8f0; }
.task-meta view { min-width:0; padding:8rpx 16rpx; border-bottom:1rpx solid #e2e8f0; }
.task-meta text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.task-meta text:first-child { color:#64748b; font-size:20rpx; }
.task-meta text:last-child { margin-top:4rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.task-note { margin-top:16rpx; padding:14rpx; border-radius:12rpx; background:#f8fafc; color:#64748b; font-size:22rpx; line-height:1.45; }
.task-note text { display:block; }
.task-note text + text { margin-top:8rpx; }
.task-card-actions { flex:0 0 auto; display:grid; justify-items:end; gap:10rpx; }
.task-card-action { width:auto; height:54rpx; min-height:54rpx; margin:0; padding:0 14rpx; border:0; border-radius:9rpx; background:#3f7568; color:#fff; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:20rpx; font-weight:900; }
.task-impact-grid { margin-top:14rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8rpx; }
.task-impact-grid > view { min-width:0; padding:11rpx 12rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#f1f5f9; }
.task-impact-grid text { display:block; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.task-impact-grid text:first-child { color:#64748b; font-size:18rpx; }
.task-impact-grid text:last-child { margin-top:4rpx; color:#0f172a; font-size:21rpx; font-weight:900; }
.schedule-adjustment-dialog { width:min(92vw, 760rpx); max-height:86vh; border-radius:18rpx 18rpx 0 0; background:#fff; overflow:hidden; box-sizing:border-box; }
.schedule-adjustment-head { padding:22rpx 24rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.schedule-adjustment-head > view { min-width:0; flex:1; }
.schedule-adjustment-kicker { display:block; color:#3f7568; font-size:21rpx; font-weight:900; }
.schedule-adjustment-title { display:block; margin-top:5rpx; color:#0f172a; font-size:31rpx; font-weight:900; }
.schedule-adjustment-close { width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.schedule-adjustment-body { max-height:calc(86vh - 250rpx); padding:18rpx 22rpx; box-sizing:border-box; }
.schedule-adjustment-state { padding:34rpx 12rpx; color:#64748b; text-align:center; font-size:23rpx; }
.schedule-adjustment-state.error { color:#b91c1c; }
.schedule-adjustment-summary { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); border:1rpx solid #dbe4ef; border-radius:12rpx; overflow:hidden; }
.schedule-adjustment-summary view { min-width:0; padding:14rpx; border-right:1rpx solid #e2e8f0; border-bottom:1rpx solid #e2e8f0; }
.schedule-adjustment-summary view:nth-child(2n) { border-right:0; }
.schedule-adjustment-summary view:nth-last-child(-n+2) { border-bottom:0; }
.schedule-adjustment-summary text,.schedule-adjustment-cause text { display:block; min-width:0; word-break:break-word; }
.schedule-adjustment-summary text:first-child,.schedule-adjustment-cause text:first-child { color:#64748b; font-size:20rpx; }
.schedule-adjustment-summary text:last-child,.schedule-adjustment-cause text:last-child { margin-top:5rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.schedule-adjustment-cause { margin-top:14rpx; padding:14rpx; border-radius:10rpx; background:#f8fafc; }
.schedule-adjustment-warning { margin-top:12rpx; padding:13rpx 14rpx; border:1rpx solid #fed7aa; border-radius:10rpx; background:#fff7ed; color:#9a3412; font-size:21rpx; line-height:1.45; }
.schedule-adjustment-section-title { margin-top:18rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.schedule-strategy-list { margin-top:10rpx; display:grid; gap:10rpx; }
.schedule-strategy { width:100%; min-height:0; margin:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; text-align:left; box-sizing:border-box; }
.schedule-strategy.selected { border-color:#3f7568; background:#f0fdf4; box-shadow:0 0 0 2rpx rgba(63,117,104,.12); }
.schedule-strategy.disabled { background:#f8fafc; opacity:.68; }
.schedule-strategy-title-row { display:flex; align-items:center; gap:8rpx; }
.schedule-strategy-title-row > text:first-child { min-width:0; flex:1; font-size:23rpx; font-weight:900; }
.schedule-strategy-recommended,.schedule-strategy-unavailable { flex:0 0 auto; padding:3rpx 8rpx; border-radius:999rpx; font-size:18rpx; font-weight:900; }
.schedule-strategy-recommended { color:#166534; background:#dcfce7; }
.schedule-strategy-unavailable { color:#64748b; background:#e2e8f0; }
.schedule-strategy-reason,.schedule-strategy-metrics { display:block; margin-top:6rpx; color:#64748b; font-size:20rpx; line-height:1.4; word-break:break-word; }
.schedule-adjustment-foot { padding:14rpx 22rpx calc(14rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; display:flex; align-items:center; gap:10rpx; background:#fff; }
.schedule-adjustment-foot button { height:66rpx; min-height:66rpx; margin:0; padding:0 16rpx; border-radius:10rpx; font-size:21rpx; font-weight:900; white-space:nowrap; }
.schedule-adjustment-cancel { flex:0 0 128rpx; border:1rpx solid #dbe4ef; background:#fff; color:#334155; }
.schedule-adjustment-refresh { flex:0 0 150rpx; border:1rpx solid #bfdbfe; background:#eff6ff; color:#1d4ed8; }
.schedule-adjustment-submit { flex:1; border:0; background:#3f7568; color:#fff; }
.schedule-adjustment-submit[disabled],.schedule-adjustment-refresh[disabled] { opacity:.5; }
.order-search { height:68rpx; min-height:68rpx; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.order-search input { flex:1; min-width:0; height:64rpx; color:#0f172a; font-size:23rpx; }
.query-btn { background:#eff6ff; border-color:#bfdbfe; color:#1d4ed8; }
.order-panel { margin-top:14rpx; padding:20rpx; }
.metrics-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(5, minmax(0, 1fr)); gap:10rpx; }
.metrics-grid view { min-width:0; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; }
.metrics-grid text { display:block; color:#64748b; font-size:20rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metrics-grid text:last-child { margin-top:5rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.table-scroll { width:100%; max-width:100%; margin-top:16rpx; overflow:hidden; }
.schedule-table { min-width:980rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.schedule-row { min-height:62rpx; display:grid; grid-template-columns:1.25fr 1.35fr 1fr 1fr 1.2fr 1fr; border-bottom:1rpx solid #e2e8f0; }
.schedule-row text { min-width:0; padding:14rpx 12rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.35; word-break:break-word; overflow-wrap:anywhere; }
.schedule-head { background:#f8fafc; }
.schedule-head text { color:#64748b; font-weight:900; }
.schedule-empty { padding:22rpx; color:#0f172a; font-size:23rpx; font-weight:800; }
.new-chat-home { width:100%; min-height:calc(100vh - 44px - 520rpx - env(safe-area-inset-bottom) - 40rpx); margin:0 auto; display:flex; flex-direction:column; box-sizing:border-box; }
.new-chat-title-wrap { flex:1; min-height:0; padding:70rpx 28rpx 36rpx; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:center; box-sizing:border-box; }
.new-chat-logo { display:block; width:92rpx; height:92rpx; margin:0 auto 18rpx; }
.new-chat-title { display:block; color:#0f172a; font-size:44rpx; line-height:1.24; font-weight:900; }
.new-chat-subtitle { display:block; max-width:560rpx; margin:18rpx auto 0; color:#64748b; font-size:24rpx; line-height:1.45; font-weight:700; }
.conversation-prompt-groups { width:100%; max-width:920rpx; margin:44rpx auto 0; display:grid; gap:22rpx; box-sizing:border-box; }
.conversation-prompt-group { min-width:0; display:grid; grid-template-columns:128rpx minmax(0, 1fr); align-items:center; gap:18rpx; }
.conversation-prompt-group + .conversation-prompt-group { margin-top:22rpx; padding-top:22rpx; border-top:1rpx solid #e2e8f0; }
.conversation-prompt-label { position:relative; margin-right:18rpx; padding-left:18rpx; color:#475569; font-size:23rpx; line-height:1.35; font-weight:900; text-align:left; white-space:nowrap; }
.conversation-prompt-label::before { content:''; position:absolute; left:0; top:50%; width:7rpx; height:7rpx; margin-top:-3.5rpx; border-radius:50%; background:#2563eb; }
.conversation-prompt-list { min-width:0; display:flex; align-items:center; justify-content:center; gap:14rpx; flex-wrap:wrap; }
.conversation-prompt-chip { width:auto; max-width:100%; min-height:56rpx; margin:7rpx; padding:10rpx 24rpx; border:1rpx solid #d8e4f2; border-radius:999rpx; background:#fff; color:#0f172a; font-size:22rpx; font-weight:800; line-height:1.25; box-shadow:0 8rpx 18rpx rgba(15,23,42,.055); white-space:normal; word-break:keep-all; overflow-wrap:anywhere; }
.conversation-prompt-chip:active { border-color:#93c5fd; background:#eff6ff; color:#1d4ed8; transform:translateY(1rpx); }
.composer-card { width:100%; max-width:none; margin-top:auto; margin-bottom:18rpx; padding:18rpx 22rpx; min-height:210rpx; border:1rpx solid #dbe4ef; border-radius:28rpx; background:#fff; display:grid; gap:14rpx; box-sizing:border-box; box-shadow:0 10rpx 28rpx rgba(15,23,42,.06); }
.quick-action-row { display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; }
.quick-action-btn { width:auto; height:58rpx; min-height:58rpx; margin:0; padding:0 20rpx; border:1rpx solid #d6e2f0; border-radius:999rpx; background:linear-gradient(180deg,#ffffff 0%,#f7faff 100%); color:#334155; font-size:22rpx; font-weight:900; line-height:1; display:flex; align-items:center; justify-content:center; gap:8rpx; box-shadow:0 6rpx 14rpx rgba(15,23,42,.05); }
.quick-action-btn text { white-space:nowrap; }
.home-input { width:100%; min-height:108rpx; padding-top:0; color:#334155; font-size:28rpx; line-height:1.45; }
.composer-footer { display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; justify-content:flex-start; }
.sheet-toggle { flex:0 0 auto; min-width:0; height:58rpx; padding:5rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#eef3f9; display:flex; gap:4rpx; box-sizing:border-box; }
.sheet-toggle button { width:auto; height:46rpx; min-height:46rpx; margin:0; padding:0 18rpx; border:0; border-radius:999rpx; background:transparent; color:#64748b; font-size:21rpx; font-weight:900; line-height:1; display:flex; align-items:center; justify-content:center; white-space:nowrap; }
.sheet-toggle button.active { background:#fff; color:#1d4ed8; box-shadow:0 5rpx 12rpx rgba(15,23,42,.08); }
.cost-sheet-business-toggle { background:#f8fafc; }
.cost-sheet-business-toggle button { padding:0 14rpx; font-size:20rpx; }
.attach-btn,.round-send { flex:0 0 auto; width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:0; border-radius:50%; display:flex; align-items:center; justify-content:center; }
.attach-btn { margin-left:auto; background:#eff6ff; }
.round-send { background:#111827; }
.round-send[disabled] { background:#e5e7eb; opacity:1; }
.file-chip { display:flex; align-items:center; gap:8rpx; padding:10rpx 12rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; }
.file-chip text { flex:1; min-width:0; color:#334155; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.file-chip button { width:42rpx; height:42rpx; min-height:42rpx; margin:0; padding:0; border:0; background:transparent; }
.hint-text { display:block; margin-top:18rpx; color:#64748b; font-size:21rpx; }
.chat-page { min-height:100%; padding-bottom:calc(300rpx + env(safe-area-inset-bottom)); box-sizing:border-box; }
.chat-page.is-empty-chat { min-height:auto; padding-bottom:calc(300rpx + env(safe-area-inset-bottom)); }

/* #ifdef MP-WEIXIN */
.chat-head { top:0; }
.mode-tabs { top:108rpx; }
.content-scroll { top:220rpx; }
.new-chat-home { min-height:calc(100vh - 520rpx - env(safe-area-inset-bottom) - 40rpx); }
/* #endif */

/* #ifdef APP-PLUS */
.chat-head { top:0; }
.mode-tabs { top:108rpx; }
.content-scroll { top:220rpx; }
.new-chat-home { min-height:calc(100vh - 520rpx - env(safe-area-inset-bottom) - 40rpx); }
/* #endif */

/* App 页面原点已位于原生导航栏下方，无需再次预留 44px。 */
/* #ifdef APP-PLUS */
.chat-head { top:0; }
.mode-tabs { top:108rpx; }
.content-scroll { top:220rpx; }
.chat-page.is-empty-chat { padding-bottom:calc(360rpx + env(safe-area-inset-bottom)); }
.new-chat-home { min-height:calc(100vh - 220rpx - 360rpx - env(safe-area-inset-bottom)); }
/* #endif */

.message-row { display:flex; align-items:flex-start; margin-bottom:26rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { width:62rpx; height:62rpx; margin:0 12rpx; border-radius:50%; background:#3f7568; display:flex; align-items:center; justify-content:center; flex:0 0 auto; }
.is-user .avatar { background:#2563eb; }
.avatar text { color:#fff; font-size:22rpx; font-weight:900; }
.bubble-wrap { max-width:86%; min-width:0; }
.bubble-wrap.has-wide-card { flex:1; max-width:calc(100% - 86rpx); }
.is-user .bubble-wrap { display:flex; flex-direction:column; align-items:flex-end; }
.message-meta { display:flex; gap:10rpx; margin-bottom:8rpx; color:#64748b; font-size:20rpx; }
.bubble { display:inline-block; max-width:100%; padding:18rpx 22rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; }
.bubble.has-wide-card { display:block; width:100%; }
.is-user .bubble { background:#2563eb; }
.message-content { display:grid; gap:12rpx; color:#334155; font-size:26rpx; line-height:1.55; word-break:break-word; }
.message-paragraph,.message-inline { display:block; color:inherit; font-size:26rpx; line-height:1.55; white-space:pre-wrap; word-break:break-word; }
.message-bullet { display:flex; align-items:flex-start; gap:10rpx; }
.bullet-dot { width:18rpx; flex:0 0 18rpx; color:#334155; font-size:26rpx; line-height:1.55; font-weight:900; }
.message-inline { flex:1; min-width:0; }
.message-heading { display:block; color:#0f172a; font-size:28rpx; line-height:1.45; font-weight:900; white-space:pre-wrap; word-break:break-word; }
.message-divider { height:1rpx; margin:2rpx 0; background:#dbe4ef; }
.inline-strong { color:#0f172a; font-weight:900; }
.inline-code { margin:0 4rpx; padding:1rpx 8rpx; border-radius:6rpx; background:#eef2f7; color:#334155; font-family:monospace; font-size:24rpx; }
.message-link { color:#2563eb; text-decoration:underline; }
.is-user .message-content,.is-user .message-paragraph,.is-user .message-inline { color:#fff; }
.is-user .inline-strong { color:#fff; }
.is-user .inline-code { background:rgba(255,255,255,.18); color:#fff; }
.is-user .message-link { color:#dbeafe; }
.widget-stack { margin-top:12rpx; display:grid; gap:10rpx; }
.ai-result-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-sizing:border-box; box-shadow:0 8rpx 18rpx rgba(15,23,42,.04); }
.ai-result-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.ai-result-head > view { flex:1; min-width:0; }
.ai-result-title { display:block; color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.ai-result-subtitle,.ai-result-message { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; line-height:1.4; word-break:break-word; }
.ai-result-badge { flex:0 0 auto; padding:4rpx 12rpx; border-radius:999rpx; border:1rpx solid #bfdbfe; background:#eff6ff; color:#1d4ed8; font-size:19rpx; font-weight:900; }
.widget-stat-grid { margin-top:12rpx; display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8rpx; }
.widget-stat-grid view { min-width:0; padding:10rpx 8rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; }
.widget-stat-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.widget-stat-grid text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.widget-stat-grid text:last-child { margin-top:3rpx; color:#64748b; font-size:18rpx; }
.widget-section-list { margin-top:12rpx; display:grid; gap:10rpx; }
.widget-section { padding:12rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; }
.widget-section-title { display:flex; justify-content:space-between; gap:12rpx; margin-bottom:8rpx; }
.widget-section-title text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.widget-section-title text:last-child { color:#64748b; font-size:20rpx; }
.widget-row { padding:10rpx 0; border-top:1rpx solid #e2e8f0; display:grid; gap:3rpx; }
.widget-row text:first-child { color:#0f172a; font-size:21rpx; font-weight:800; line-height:1.35; word-break:break-word; }
.widget-row text:last-child { color:#64748b; font-size:19rpx; line-height:1.35; word-break:break-word; }
.widget-action-row,.message-action-row { margin-top:12rpx; display:flex; flex-wrap:wrap; gap:10rpx; }
.widget-action-row button,.message-action-row button { width:auto; height:44rpx; min-height:44rpx; margin:0; padding:0 16rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#1d4ed8; font-size:20rpx; font-weight:900; line-height:44rpx; }
.message-action-block { margin-top:12rpx; padding-top:12rpx; border-top:1rpx dashed #dbe4ef; }
.message-primary-button { width:auto; min-width:180rpx; height:58rpx; min-height:58rpx; margin:0 0 0 auto; padding:0 24rpx; border:0; border-radius:12rpx; background:#2f7a68; color:#fff; font-size:24rpx; font-weight:900; line-height:58rpx; box-shadow:0 10rpx 24rpx rgba(47,122,104,.2); }
.agent-primary-action { width:100%; padding:14rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f1f5f9; box-sizing:border-box; text-align:left; }
.agent-primary-action.is-inquiry-link { border-color:#c7d7ec; background:#f7fafd; box-shadow:0 6rpx 14rpx rgba(15,23,42,.04); }
.agent-primary-action:active { background:#eaf2ff; }
.agent-primary-action > view { width:100%; display:flex; align-items:flex-start; justify-content:flex-start !important; gap:10rpx; min-width:0; }
.agent-primary-icon { flex:0 0 42rpx; width:42rpx; height:42rpx; border-radius:10rpx; background:#e4f4ee; display:flex; align-items:center; justify-content:center; }
.agent-primary-copy { flex:1 1 auto; min-width:0; display:grid; gap:4rpx; }
.agent-primary-action > view .agent-primary-label { display:block; flex:0 1 auto; min-width:0; width:auto; margin:0; padding:0; color:#0f172a; font-size:22rpx; line-height:1.35; font-weight:900; text-align:left !important; overflow:visible; text-overflow:clip; white-space:normal; word-break:break-word; }
.agent-primary-action.is-inquiry-link > view text { color:#061a38; }
.agent-primary-action > view .agent-primary-subtitle { display:block; margin:0; padding:0; color:#64748b; font-size:19rpx; line-height:1.35; text-align:left; overflow:visible; text-overflow:clip; white-space:normal; word-break:break-word; }
.agent-primary-action.is-directory-action { position:relative; overflow:hidden; padding:18rpx 18rpx 0 20rpx; border-color:#b9d8ce; border-left:6rpx solid #2f7a68; background:linear-gradient(135deg,#f8fcfa 0%,#f0f8f5 100%); box-shadow:0 8rpx 18rpx rgba(47,122,104,.09); }
.agent-primary-action.is-directory-action:active { background:#e8f5ef; }
.agent-primary-action.is-directory-action > view:first-child { gap:12rpx; }
.agent-primary-action.is-directory-action .agent-primary-icon { flex-basis:46rpx; width:46rpx; height:46rpx; border:1rpx solid #c5e1d7; border-radius:13rpx; background:#e1f2eb; }
.agent-primary-action.is-directory-action .agent-primary-copy { gap:5rpx; padding-top:1rpx; }
.directory-action-kicker { display:flex; align-items:center; gap:10rpx; min-width:0; margin-bottom:1rpx; }
.directory-action-kicker text:first-child { color:#2f7a68; font-size:18rpx; line-height:1.25; font-weight:900; }
.directory-action-kicker text:last-child { padding:3rpx 10rpx; border:1rpx solid #b9d8ce; border-radius:999rpx; background:#e7f4ef; color:#4f766b; font-size:17rpx; line-height:1.2; white-space:nowrap; }
.agent-primary-action.is-directory-action .agent-primary-label { color:#173b34; font-size:23rpx; line-height:1.35; }
.agent-primary-action.is-directory-action .agent-primary-subtitle { color:#648078; font-size:19rpx; }
.directory-action-arrow { flex:0 0 42rpx; width:42rpx; height:42rpx; border-radius:50%; background:#e1f2eb; display:flex; align-items:center; justify-content:center; }
.directory-action-footer { margin-top:16rpx; padding:12rpx 0 14rpx; border-top:1rpx solid #d8ebe4; display:flex; align-items:center; justify-content:space-between; gap:8rpx; color:#648078; }
.directory-action-footer text { color:#648078; font-size:18rpx; line-height:1.3; }
.message-suggestion-title { margin-top:12rpx; display:flex; align-items:center; gap:6rpx; color:#94a3b8; }
.message-suggestion-title text { color:#94a3b8; font-size:20rpx; line-height:1.35; }
.planner-picker-dialog { width:calc(100vw - 64rpx); max-width:1040rpx; height:70vh; max-height:70vh; border-radius:18rpx; background:#fff; box-shadow:0 30rpx 90rpx rgba(15,23,42,.28); display:flex; flex-direction:column; overflow:hidden; }
.planner-picker-head { flex:0 0 auto; padding:22rpx 28rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.planner-picker-head > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.planner-picker-head text:first-child { color:#64748b; font-size:21rpx; line-height:1.25; }
.planner-picker-head text:last-child { color:#0f172a; font-size:33rpx; line-height:1.25; font-weight:900; }
.modal-close { flex:0 0 auto; width:62rpx; height:62rpx; min-height:62rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.planner-picker-body { flex:1; min-height:0; display:grid; grid-template-columns:42% 58%; background:#eef3f8; }
.planner-picker-left,.planner-picker-right { min-width:0; min-height:0; padding:24rpx; box-sizing:border-box; }
.planner-picker-left { border-right:1rpx solid #dbe4ef; background:#fff; display:flex; flex-direction:column; gap:16rpx; }
.picker-context { flex:0 0 auto; min-height:58rpx; padding:0 12rpx 0 16rpx; border:1rpx solid #b7d4cf; border-radius:11rpx; background:#f3f9f7; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.picker-context > text { flex:1; min-width:0; color:#496477; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-context button { flex:0 0 auto; width:42rpx; height:42rpx; min-height:42rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.planner-picker-tabs { width:max-content; padding:4rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#f8fafc; display:flex; gap:4rpx; }
.planner-picker-tabs button { width:auto; height:42rpx; min-height:42rpx; margin:0; padding:0 22rpx; border:0; border-radius:999rpx; background:transparent; color:#64748b; font-size:21rpx; font-weight:900; line-height:42rpx; }
.planner-picker-tabs button.active { background:#fff; color:#166534; box-shadow:0 2rpx 8rpx rgba(15,23,42,.08); }
.picker-search { height:66rpx; min-height:66rpx; padding:0 14rpx; border:1rpx solid #cbd5e1; border-radius:12rpx; background:#fff; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.picker-search input { flex:1; min-width:0; height:62rpx; color:#0f172a; font-size:22rpx; }
.picker-search button { flex:0 0 auto; width:46rpx; height:46rpx; min-height:46rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.picker-list-head { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.picker-list-head text:first-child { color:#334155; font-size:21rpx; font-weight:900; }
.picker-list-head text:last-child { color:#94a3b8; font-size:20rpx; }
.picker-list { flex:1; min-height:0; height:100%; }
.picker-item { width:100%; min-height:84rpx; margin:0 0 10rpx; padding:13rpx 14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; text-align:left; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.picker-item.active { border-color:#7fb4a7; background:#f0f7f5; box-shadow:inset 3rpx 0 #2f7a68; }
.picker-item-indicator { flex:0 0 auto; width:28rpx; display:flex; align-items:center; justify-content:center; }
.picker-item-copy { flex:1; min-width:0; display:grid; gap:4rpx; }
.picker-item-copy text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-item-copy text:last-child { color:#64748b; font-size:19rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.planner-picker-right { display:flex; flex-direction:column; gap:18rpx; }
.picker-current,.picker-detail-card { border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-sizing:border-box; }
.picker-current { flex:0 0 auto; padding:16rpx 18rpx; display:flex; align-items:center; gap:16rpx; }
.picker-current-copy { flex:1; min-width:0; display:grid; gap:6rpx; }
.picker-current-copy text:first-child,.picker-detail-head text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.picker-current-copy text:last-child { color:#64748b; font-size:21rpx; line-height:1.4; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-current-insert { flex:0 0 auto; height:50rpx; min-height:50rpx; margin:0; padding:0 14rpx; border:1rpx solid #b7d4cf; border-radius:10rpx; background:#f3f9f7; color:#2f7a68; font-size:19rpx; line-height:1; font-weight:900; display:flex; align-items:center; justify-content:center; gap:6rpx; }
.picker-detail-card { flex:1; min-height:0; padding:18rpx; display:flex; flex-direction:column; }
.picker-detail-head { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.picker-detail-head text:last-child { color:#64748b; font-size:21rpx; }
.picker-detail-list { flex:1; min-height:0; height:100%; margin-top:14rpx; }
.picker-detail-table-head,.picker-detail-row { display:grid; grid-template-columns:1.25fr 1fr 1.1fr .65fr .65fr; align-items:center; gap:0; }
.picker-detail-table-head { position:sticky; top:0; z-index:1; min-height:52rpx; border:1rpx solid #dbe4ef; border-radius:9rpx 9rpx 0 0; background:#eef3f8; }
.picker-detail-table-head text { padding:0 10rpx; color:#475569; font-size:19rpx; font-weight:900; box-sizing:border-box; }
.picker-detail-row { min-height:62rpx; padding:0; border:1rpx solid #e2e8f0; border-top:0; background:#fff; box-sizing:border-box; }
.picker-detail-cell { min-width:0; display:grid; gap:4rpx; }
.picker-detail-cell { padding:8rpx 10rpx; border-right:1rpx solid #e2e8f0; box-sizing:border-box; }
.picker-detail-cell:last-child { border-right:0; }
.picker-detail-cell text { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-detail-cell text:first-child { display:none; color:#94a3b8; font-size:18rpx; }
.picker-detail-cell text:last-child { color:#0f172a; font-size:20rpx; font-weight:900; }
.picker-state { padding:22rpx; border:1rpx dashed #cbd5e1; border-radius:12rpx; background:#f8fafc; color:#64748b; font-size:22rpx; line-height:1.45; }
.picker-state-error { border-color:#fecaca; background:#fff7f7; color:#b91c1c; display:grid; gap:14rpx; }
.picker-state-error button { width:max-content; height:48rpx; min-height:48rpx; margin:0; padding:0 18rpx; border:1rpx solid #fecaca; border-radius:10rpx; background:#fff; color:#b91c1c; font-size:20rpx; line-height:48rpx; }
.picker-desktop-actions { flex:0 0 auto; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:12rpx; }
.picker-desktop-actions > button { min-height:92rpx; margin:0; padding:14rpx 14rpx; border:1rpx solid #dbe4ef; border-radius:13rpx; background:#fff; display:flex; align-items:center; gap:12rpx; text-align:left; box-sizing:border-box; }
.picker-desktop-actions > button:active { border-color:#9ec8bd; background:#f6faf9; }
.picker-desktop-actions > button:disabled { opacity:.48; }
.picker-desktop-action-icon { flex:0 0 auto; width:50rpx; height:50rpx; border-radius:12rpx; background:#e8f4f0; display:flex; align-items:center; justify-content:center; }
.picker-desktop-actions > button > view:nth-child(2) { flex:1; min-width:0; display:grid; gap:4rpx; }
.picker-desktop-actions > button > view:nth-child(2) text:first-child { color:#0f172a; font-size:21rpx; font-weight:900; }
.picker-desktop-actions > button > view:nth-child(2) text:last-child { color:#64748b; font-size:18rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-open-label { flex:0 0 auto; width:48rpx; height:48rpx; border:1rpx solid #bfdbfe; border-radius:50%; background:#eff6ff; color:#1d4ed8; font-size:18rpx; line-height:48rpx; font-weight:900; text-align:center; }
.picker-action-grid { flex:0 0 auto; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:12rpx; }
.picker-action-grid button { height:64rpx; min-height:64rpx; margin:0; border:1rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; color:#1d4ed8; font-size:22rpx; line-height:1; font-weight:900; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.picker-action-grid button:disabled { border-color:#e2e8f0; background:#f1f5f9; color:#94a3b8; }
@media (min-width: 769px) {
  .picker-action-grid { display:none; }
}
.gantt-dialog { width:min(92vw, 1760rpx); height:min(88vh, 980rpx); border-radius:18rpx; background:#fff; overflow:hidden; box-shadow:0 30rpx 90rpx rgba(15,23,42,.24); display:flex; flex-direction:column; }
.gantt-dialog-head { height:72rpx; padding:0 28rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.gantt-dialog-head text { color:#0f172a; font-size:28rpx; font-weight:900; }
.gantt-dialog-head button { width:52rpx; height:52rpx; margin:0; padding:0; border:0; border-radius:50%; background:#fff; display:flex; align-items:center; justify-content:center; }
.gantt-dialog-tabs { padding:18rpx 28rpx 12rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; display:flex; align-items:center; gap:8rpx; box-sizing:border-box; }
.gantt-dialog-tabs button { height:46rpx; min-height:46rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#0f172a; font-size:22rpx; line-height:46rpx; font-weight:900; }
.gantt-dialog-tabs button.wide { padding:0 24rpx; }
.gantt-dialog-tabs button.active { background:#2f7a68; border-color:#2f7a68; color:#fff; }
.gantt-dialog-filters { position:relative; margin-left:auto; display:flex; align-items:center; gap:10rpx; min-width:0; }
.gantt-filter-picker { width:210rpx; min-width:0; }
.gantt-filter-select { width:100%; height:42rpx; min-height:42rpx; margin:0; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; color:#334155; font-size:20rpx; line-height:42rpx; display:flex; align-items:center; justify-content:space-between; gap:8rpx; box-sizing:border-box; }
.gantt-filter-select > text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.gantt-filter-select.placeholder { color:#94a3b8; }
.gantt-filter-select.disabled { background:#f8fafc; color:#cbd5e1; }
.gantt-part-filter { position:relative; width:320rpx; min-width:0; }
.gantt-part-trigger { padding:0 14rpx; text-align:left; }
.gantt-part-picker-panel { height:72vh; max-height:72vh; padding-bottom:0; border-radius:22rpx 22rpx 0 0; background:#fff; overflow:hidden; box-shadow:0 -18rpx 60rpx rgba(15,23,42,.18); display:flex; flex-direction:column; box-sizing:border-box; }
.gantt-part-picker-head { flex:0 0 auto; min-height:92rpx; padding:16rpx 24rpx; border-bottom:1rpx solid #e2e8f0; display:grid; grid-template-columns:96rpx minmax(0, 1fr) 96rpx; align-items:center; gap:12rpx; box-sizing:border-box; }
.gantt-part-picker-head > view { min-width:0; display:grid; justify-items:center; gap:5rpx; }
.gantt-part-picker-head text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; line-height:1.2; }
.gantt-part-picker-head text:last-child { color:#64748b; font-size:20rpx; line-height:1.2; }
.gantt-part-picker-head button { width:96rpx; height:56rpx; min-height:56rpx; margin:0; padding:0; border:0; background:transparent; color:#64748b; font-size:25rpx; line-height:56rpx; text-align:left; }
.gantt-part-picker-head button.primary { color:#2563eb; text-align:right; }
.gantt-part-picker-tools { flex:0 0 auto; min-height:72rpx; padding:0 24rpx; border-bottom:1rpx solid #eef2f7; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.gantt-part-picker-tools text { flex:1; min-width:0; color:#64748b; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.gantt-part-picker-tools button { width:auto; height:48rpx; min-height:48rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#2563eb; font-size:21rpx; line-height:48rpx; }
.gantt-part-picker-tools button[disabled] { opacity:.45; }
.gantt-part-picker-list { flex:1; min-height:0; height:calc(72vh - 164rpx); padding:10rpx 16rpx 18rpx; box-sizing:border-box; }
.gantt-part-picker-list button { width:100%; min-height:68rpx; margin:8rpx 0 0; padding:12rpx 16rpx; border:1rpx solid transparent; border-radius:10rpx; background:#fff; color:#334155; font-size:22rpx; line-height:1.35; display:flex; align-items:center; gap:14rpx; text-align:left; box-sizing:border-box; }
.gantt-part-picker-list button.selected { border-color:#b7dfd0; background:#eef8f5; color:#175d4e; }
.gantt-part-picker-list button:active { background:#f1f5f9; }
.gantt-part-check { flex:0 0 auto !important; width:34rpx; height:34rpx; min-width:34rpx !important; border:3rpx solid #cbd5e1; border-radius:50%; background:#fff; color:transparent; font-size:23rpx; line-height:30rpx; font-weight:900; text-align:center !important; box-sizing:border-box; }
.gantt-part-picker-list button.selected .gantt-part-check { border-color:#2f7a68; background:#2f7a68; color:#fff; }
.gantt-part-picker-list button text { flex:1; min-width:0; word-break:break-all; text-align:left; font-weight:800; }
.gantt-part-picker-list button:last-of-type { margin-bottom:calc(42rpx + env(safe-area-inset-bottom)); }
.gantt-part-filter-empty { padding:28rpx 12rpx; color:#94a3b8; font-size:20rpx; text-align:center; }
.gantt-filter-refresh { flex:0 0 auto; width:42rpx; height:42rpx; min-height:42rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; display:flex; align-items:center; justify-content:center; }
.gantt-dialog-body { flex:1; min-height:0; margin:14rpx 28rpx 28rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; overflow:hidden; display:flex; flex-direction:column; }
.gantt-dialog-toolbar { min-height:64rpx; padding:18rpx 22rpx; display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.gantt-dialog-toolbar text { display:block; }
.gantt-dialog-toolbar text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.gantt-dialog-toolbar text:last-child { margin-top:6rpx; color:#64748b; font-size:20rpx; }
.gantt-dialog-toolbar button { height:38rpx; min-height:38rpx; margin:0; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#334155; font-size:20rpx; line-height:38rpx; }
.gantt-scale-control { display:flex; align-items:center; justify-content:flex-end; gap:10rpx; }
.gantt-scale-control > text:first-child { margin:0; color:#64748b; font-size:20rpx; font-weight:700; }
.gantt-scale-stepper,.gantt-scale-units { display:flex; align-items:center; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; overflow:hidden; }
.gantt-scale-stepper button,.gantt-scale-units button { height:40rpx; min-height:40rpx; margin:0; padding:0 13rpx; border:0; border-radius:0; background:#fff; color:#334155; font-size:20rpx; line-height:40rpx; }
.gantt-scale-stepper button + text,.gantt-scale-stepper text + button,.gantt-scale-units button + button { border-left:1rpx solid #dbe4ef; }
.gantt-scale-stepper > text { min-width:50rpx; height:40rpx; margin:0; color:#0f172a; font-size:20rpx; font-weight:900; line-height:40rpx; text-align:center; }
.gantt-scale-units button.active { background:#2f7a68; color:#fff; }
.gantt-scale-control .readonly-chip { height:40rpx; margin:0; padding:0 12rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; color:#475569; font-size:19rpx; line-height:40rpx; }
.gantt-info-dialog { width:min(720rpx, calc(100vw - 48rpx)); max-height:72vh; border-radius:16rpx; background:#fff; overflow:hidden; box-shadow:0 28rpx 80rpx rgba(15,23,42,.28); display:flex; flex-direction:column; }
.gantt-info-head { flex:0 0 auto; min-height:88rpx; padding:18rpx 22rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.gantt-info-head > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.gantt-info-head text:first-child { color:#64748b; font-size:19rpx; }
.gantt-info-head text:last-child { color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.gantt-info-head button { flex:0 0 auto; width:50rpx; height:50rpx; min-height:50rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.gantt-info-body { flex:1; min-height:0; max-height:calc(72vh - 88rpx); }
.gantt-info-grid { padding:20rpx 22rpx 24rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:12rpx; box-sizing:border-box; }
.gantt-info-grid > view { min-width:0; min-height:82rpx; padding:13rpx 15rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; display:grid; align-content:center; gap:6rpx; box-sizing:border-box; }
.gantt-info-grid > view.wide { grid-column:1 / -1; }
.gantt-info-grid text:first-child { color:#64748b; font-size:18rpx; }
.gantt-info-grid text:last-child { color:#0f172a; font-size:21rpx; font-weight:900; line-height:1.4; word-break:break-word; }
.gantt-empty { flex:1; min-height:420rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14rpx; color:#334155; font-size:23rpx; }
.gantt-chart-scroll { flex:1; min-height:0; width:100%; border-top:1rpx solid #e2e8f0; background:#fff; }
.gantt-chart-table { width:calc(520rpx + var(--gantt-timeline-width)); min-width:calc(520rpx + var(--gantt-timeline-width)); padding:18rpx; box-sizing:content-box; }
.gantt-chart-head,.gantt-chart-row,.gantt-section-row { display:grid; grid-template-columns:520rpx var(--gantt-timeline-width); align-items:stretch; }
.gantt-chart-head { position:sticky; top:0; z-index:4; min-height:56rpx; border:1rpx solid #dbe4ef; background:#f8fafc; }
.gantt-chart-head > text { padding:0 16rpx; border-right:1rpx solid #dbe4ef; color:#475569; font-size:21rpx; font-weight:900; line-height:56rpx; box-sizing:border-box; }
.gantt-time-head { position:relative; min-width:0; height:56rpx; overflow:hidden; }
.gantt-time-label { position:absolute; top:0; bottom:0; min-width:120rpx; border-right:1rpx solid #dbe4ef; color:#64748b; font-size:19rpx; line-height:56rpx; text-align:center; box-sizing:border-box; }
.gantt-section-row { min-height:48rpx; border-right:1rpx solid #b7dfd0; border-bottom:1rpx solid #b7dfd0; border-left:1rpx solid #b7dfd0; background:#ecf8f3; }
.gantt-section-row text { min-width:0; padding:0 16rpx; color:#087443; font-size:20rpx; font-weight:900; line-height:48rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.gantt-section-row text:first-child { border-right:1rpx solid #b7dfd0; }
.gantt-chart-row { min-height:58rpx; border-right:1rpx solid #e2e8f0; border-bottom:1rpx solid #e2e8f0; border-left:1rpx solid #e2e8f0; }
.gantt-operation-cell { min-width:0; padding:0 12rpx; border-right:1rpx solid #e2e8f0; display:grid; grid-template-columns:110rpx minmax(0, 1fr) auto; align-items:center; gap:12rpx; box-sizing:border-box; }
.gantt-operation-cell > text { min-width:0; color:#334155; font-size:18rpx; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.gantt-operation-cell > text:nth-child(2) { font-size:19rpx; }
.gantt-resource-chip { max-width:92rpx; padding:3rpx 8rpx; border:1rpx solid #93c5fd; border-radius:5rpx; background:#eff6ff; color:#2563eb !important; font-size:16rpx !important; text-align:center; }
.gantt-timeline-cell { position:relative; min-width:0; height:58rpx; overflow:hidden; background:#fff; }
.gantt-time-gridline { position:absolute; top:0; bottom:0; border-left:1rpx solid #edf1f5; }
.gantt-time-bar { position:absolute; top:14rpx; min-width:18rpx; height:30rpx; border-radius:8rpx; box-shadow:0 3rpx 8rpx rgba(15,23,42,.12); box-sizing:border-box; cursor:pointer; }
.gantt-time-bar:active { transform:scaleY(.9); }
.gantt-time-bar.formal { background:#1677ff; }
.gantt-time-bar.outsourced { background:#ff4d4f; }
.cost-sheet-preplan-card { margin-top:14rpx; padding:16rpx; border:1rpx solid #d8e2ee; border-radius:14rpx; background:#f0f5fa; box-sizing:border-box; box-shadow:0 8rpx 18rpx rgba(15,23,42,.04); }
.cost-sheet-result-receipt-card { padding:14rpx; background:#f3f7fb; }
.cost-sheet-result-overview { min-height:56rpx; margin-top:12rpx; padding:0 2rpx 10rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.cost-sheet-result-overview-main { flex:1; min-width:0; display:grid; gap:6rpx; }
.cost-sheet-result-overview-counts { min-width:0; }
.cost-sheet-result-overview-counts text { color:#0f172a; font-size:22rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.cost-sheet-result-overview-meta { flex:0 0 auto; min-width:0; display:grid; justify-items:end; gap:5rpx; }
.cost-sheet-result-overview-meta text { color:#64748b; font-size:19rpx; line-height:1.35; text-align:right; white-space:nowrap; }
.cost-sheet-result-overview-meta text:last-child { padding:2rpx 8rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:18rpx; font-weight:800; }
.cost-sheet-result-warning { min-width:0; min-height:30rpx; display:flex; align-items:center; gap:7rpx; box-sizing:border-box; }
.cost-sheet-result-warning-label { flex:0 0 auto; padding:2rpx 7rpx; border-radius:4rpx; background:#fff0e5; color:#ea580c; font-size:17rpx; line-height:1.25; font-weight:900; }
.cost-sheet-result-warning text:last-child { min-width:0; color:#c2410c; font-size:19rpx; line-height:1.4; font-weight:800; word-break:break-word; }
.cost-sheet-result-receipt-list { margin-top:10rpx; display:grid; gap:8rpx; }
.cost-sheet-result-receipt-row { min-height:64rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-left:5rpx solid #94a3b8; border-radius:9rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.cost-sheet-result-receipt-row:active { background:#f8fafc; }
.cost-sheet-result-receipt-row > text { flex:1; min-width:0; color:#0f172a; font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-result-receipt-row > view { flex:0 0 auto; min-width:0; display:flex; align-items:center; gap:10rpx; }
.cost-sheet-result-receipt-row > view text:first-child { color:#334155; font-size:19rpx; white-space:nowrap; }
.cost-sheet-result-receipt-row > view text:last-child { color:#64748b; font-size:19rpx; white-space:nowrap; }
.cost-sheet-result-receipt-row.is-warning { border-left-color:#f59e0b; }
.cost-sheet-result-receipt-row.is-warning > text,.cost-sheet-result-receipt-row.is-warning > view text:first-child { color:#c2410c; }
.cost-sheet-result-receipt-row.is-action { border-left-color:#16a34a; }
.cost-sheet-result-receipt-row.is-action > text,.cost-sheet-result-receipt-row.is-action > view text:last-child { color:#15803d; }
.cost-sheet-preplan-head { display:flex; align-items:center; gap:12rpx; min-width:0; }
.cost-sheet-preplan-icon { flex:0 0 auto; width:52rpx; height:52rpx; margin-right:12rpx; border-radius:13rpx; background:#dcefe8; display:flex; align-items:center; justify-content:center; }
.cost-sheet-preplan-head > view:nth-child(2) { flex:1; min-width:0; display:grid; gap:4rpx; }
.cost-sheet-preplan-head > view:nth-child(2):not(:last-child) { margin-right:12rpx; }
.cost-sheet-preplan-head text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-preplan-head > view:nth-child(2) text:first-child { margin-bottom:4rpx; }
.cost-sheet-preplan-head text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; }
.cost-sheet-open-btn { flex:0 0 auto; width:auto; height:52rpx; min-height:52rpx; margin:0 0 0 12rpx; padding:0 16rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#dbeafe; color:#1d4ed8; font-size:20rpx; font-weight:900; line-height:52rpx; }
.cost-sheet-preview-summary { min-height:58rpx; margin-top:14rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.cost-sheet-preview-summary text:first-child { flex:0 0 auto; color:#0f172a; font-size:21rpx; font-weight:900; }
.cost-sheet-preview-summary text:nth-child(2) { flex:1; min-width:0; color:#64748b; font-size:20rpx; text-align:right; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-preview-stat-row { margin-top:12rpx; display:flex; flex-wrap:wrap; gap:8rpx; }
.cost-sheet-preview-stat-row text { padding:5rpx 10rpx; border:1rpx solid #dbeafe; border-radius:999rpx; background:#eff6ff; color:#1d4ed8; font-size:19rpx; line-height:1.3; font-weight:800; }
.cost-sheet-card-table-scroll { width:100%; margin-top:12rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; box-sizing:border-box; overflow:hidden; }
.cost-sheet-card-table { display:grid; min-width:620rpx; }
.cost-sheet-card-table-row { min-height:54rpx; display:grid; grid-auto-flow:column; grid-auto-columns:minmax(120rpx, 1fr); border-top:1rpx solid #e2e8f0; }
.cost-sheet-card-table-row:first-child { border-top:0; }
.cost-sheet-card-table-row.head { background:#f8fafc; }
.cost-sheet-card-table-row text { min-width:0; padding:0 12rpx; color:#0f172a; font-size:20rpx; line-height:54rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.cost-sheet-card-table-row.head text { color:#64748b; font-weight:900; }
.cost-sheet-preview-empty { margin-top:12rpx; padding:18rpx 12rpx; border:1rpx dashed #cbd5e1; border-radius:10rpx; background:#fff; color:#64748b; font-size:21rpx; line-height:1.4; text-align:center; }
.cost-sheet-preview-foot { display:block; margin-top:8rpx; color:#64748b; font-size:19rpx; line-height:1.35; }
.cost-sheet-card-actions { margin-top:14rpx; padding-top:14rpx; border-top:1rpx solid #dbe4ef; display:flex; justify-content:flex-end; gap:12rpx; }
.cost-sheet-card-actions button { width:auto; height:54rpx; min-height:54rpx; margin:0; padding:0 18rpx; border:1rpx solid #d6e0eb; border-radius:10rpx; background:#fff; color:#0f172a; font-size:20rpx; line-height:54rpx; font-weight:900; }
.cost-sheet-card-actions button.primary { border-color:#2563eb; background:#2563eb; color:#fff; }
.cost-sheet-card-actions button[disabled] { opacity:.55; }
.cost-sheet-stat-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8rpx; }
.cost-sheet-stat-grid view { min-width:0; padding:10rpx 8rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; box-sizing:border-box; }
.cost-sheet-stat-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-stat-grid text:first-child { color:#64748b; font-size:25rpx; line-height:1.1; font-weight:900; }
.cost-sheet-stat-grid text:last-child { margin-top:4rpx; color:#64748b; font-size:18rpx; line-height:1.2; }
.cost-sheet-preplan-context { margin-top:10rpx; display:flex; flex-wrap:wrap; gap:8rpx 18rpx; color:#64748b; font-size:20rpx; line-height:1.4; }
.cost-sheet-receipt-summary { margin-top:12rpx; }
.cost-sheet-operation-details { margin-top:12rpx; border:1rpx solid #d6e2ee; border-radius:10rpx; background:#f1f6fb; overflow:hidden; }
.cost-sheet-operation-summary,.cost-sheet-operation-group-summary { min-height:62rpx; padding:0 14rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.cost-sheet-operation-summary { background:#f1f6fb; }
.cost-sheet-operation-summary > text:first-child,.cost-sheet-operation-group-summary > text:first-child { min-width:0; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-operation-summary > view,.cost-sheet-operation-group-summary > view { flex:0 0 auto; display:flex; align-items:center; gap:10rpx; }
.cost-sheet-operation-summary > view text,.cost-sheet-operation-group-summary > view text { color:#64748b; font-size:19rpx; }
.cost-sheet-operation-list { border-top:1rpx solid #d6e2ee; padding:8rpx; }
.cost-sheet-operation-group { border:1rpx solid #d6e2ee; border-radius:8rpx; background:#f8fbfe; overflow:hidden; }
.cost-sheet-operation-group + .cost-sheet-operation-group { margin-top:8rpx; }
.cost-sheet-operation-group-summary { min-height:56rpx; }
.cost-sheet-operation-rows { border-top:1rpx solid #d6e2ee; }
.cost-sheet-operation-details .cost-sheet-operation-row { min-height:0; padding:9rpx 10rpx; display:grid; grid-template-columns:1fr; gap:4rpx; border-top:1rpx solid #e3ebf3; background:#fff; }
.cost-sheet-operation-details .cost-sheet-operation-row text { min-width:0; padding:0; border:0; color:#64748b; font-size:19rpx; line-height:1.4; white-space:normal; word-break:break-word; }
.cost-sheet-operation-details .cost-sheet-operation-row text:first-child { color:#334155; font-weight:800; }
.cost-sheet-operation-empty { display:block; padding:12rpx 10rpx; color:#64748b; font-size:19rpx; line-height:1.4; }
.cost-sheet-operation-dialog-link { padding:10rpx 4rpx 4rpx; color:#2563eb; font-size:19rpx; text-align:right; }
.cost-sheet-preformal-suggestions { margin-top:12rpx; padding:14rpx; border:1rpx solid #a7e3cc; border-radius:12rpx; background:#ecfbf5; }
.cost-sheet-preformal-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.cost-sheet-preformal-head > view { min-width:0; display:grid; gap:4rpx; }
.cost-sheet-preformal-head text:first-child { color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; }
.cost-sheet-preformal-head text:nth-child(2) { color:#6b8b80; font-size:19rpx; line-height:1.4; }
.cost-sheet-preformal-head > text { flex:0 0 auto; color:#00875a; font-size:20rpx; font-weight:900; }
.cost-sheet-preformal-counts { margin-top:12rpx; display:flex; flex-wrap:wrap; gap:8rpx 18rpx; }
.cost-sheet-preformal-counts text { color:#0f766e; font-size:20rpx; font-weight:800; }
.cost-sheet-preformal-details { margin-top:10rpx; display:grid; gap:5rpx; }
.cost-sheet-preformal-details text { color:#6b8b80; font-size:19rpx; line-height:1.4; word-break:break-word; }
.cost-sheet-section-list { margin-top:14rpx; display:grid; gap:10rpx; }
.cost-sheet-section { border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; overflow:hidden; }
.cost-sheet-section + .cost-sheet-section { margin-top:10rpx; }
.cost-sheet-section:active { background:#f8fafc; }
.cost-sheet-section-head { min-height:64rpx; padding:0 16rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.cost-sheet-section-head > text { flex:1; min-width:0; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-section-head > view { flex:0 0 auto; display:flex; align-items:center; gap:12rpx; }
.cost-sheet-section-head > view text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.cost-sheet-section-head > view text:last-child { color:#64748b; font-size:20rpx; }
.cost-sheet-progress-card { margin-top:14rpx; padding:16rpx; border:1rpx solid #d8e2ee; border-radius:14rpx; background:#f8fafc; box-sizing:border-box; }
.cost-sheet-progress-track { height:12rpx; margin-top:16rpx; border-radius:999rpx; background:#e2e8f0; overflow:hidden; }
.cost-sheet-progress-track view { height:100%; border-radius:999rpx; background:#2563eb; }
.cost-sheet-progress-meta { margin-top:10rpx; display:flex; justify-content:space-between; gap:16rpx; }
.cost-sheet-progress-meta text { color:#64748b; font-size:20rpx; font-weight:800; }
.preplan-receipt-summary { margin-bottom:12rpx; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#f8fafc; color:#64748b; font-size:21rpx; }
.preplan-receipt-row { margin-bottom:10rpx; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; display:grid; gap:5rpx; }
.preplan-receipt-row text { color:#334155; font-size:21rpx; line-height:1.45; word-break:break-word; }
.preplan-receipt-row text:first-child { color:#0f172a; font-weight:900; }
.mold-zip-progress-card { margin-top:14rpx; padding:16rpx; border:1rpx solid #bfdbfe; border-radius:14rpx; background:#eff6ff; box-sizing:border-box; }
.mold-zip-progress-card.is-success { border-color:#bbf7d0; background:#f0fdf4; }
.mold-zip-progress-card.is-warning { border-color:#fde68a; background:#fffbeb; }
.mold-zip-progress-card.is-error { border-color:#fecaca; background:#fef2f2; }
.mold-zip-progress-head { display:flex; align-items:center; gap:12rpx; }
.mold-zip-progress-head > view:nth-child(2) { flex:1; min-width:0; display:grid; gap:4rpx; }
.mold-zip-progress-head > view:nth-child(2) text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mold-zip-progress-head > view:nth-child(2) text:first-child { margin-bottom:4rpx; }
.mold-zip-progress-head > view:nth-child(2) text:last-child { color:#64748b; font-size:19rpx; font-weight:800; }
.mold-zip-status { flex:0 0 auto; max-width:150rpx; height:40rpx; margin-left:12rpx; padding:0 12rpx; border:1rpx solid rgba(37,99,235,.22); border-radius:999rpx; background:#fff; color:#2563eb; font-size:19rpx; font-weight:900; line-height:38rpx; text-align:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.mold-zip-progress-card.is-success .mold-zip-status { border-color:#bbf7d0; color:#16a34a; }
.mold-zip-progress-card.is-warning .mold-zip-status { border-color:#fde68a; color:#d97706; }
.mold-zip-progress-card.is-error .mold-zip-status { border-color:#fecaca; color:#dc2626; }
.mold-zip-progress-track view { background:#2563eb; }
.mold-zip-progress-card.is-success .mold-zip-progress-track view { background:#16a34a; }
.mold-zip-progress-card.is-warning .mold-zip-progress-track view { background:#f59e0b; }
.mold-zip-progress-card.is-error .mold-zip-progress-track view { background:#dc2626; }
.mold-zip-progress-grid { margin-top:14rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; }
.mold-zip-progress-grid > view { min-width:0; padding:10rpx 12rpx; border:1rpx solid rgba(148,163,184,.25); border-radius:10rpx; background:rgba(255,255,255,.72); display:grid; gap:4rpx; box-sizing:border-box; }
.mold-zip-progress-grid text:first-child { color:#64748b; font-size:18rpx; font-weight:800; }
.mold-zip-progress-grid text:last-child { color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mold-zip-progress-error { margin-top:12rpx; padding:10rpx 12rpx; border:1rpx solid #fecaca; border-radius:10rpx; background:#fff7f7; color:#b91c1c; font-size:20rpx; line-height:1.45; word-break:break-word; box-sizing:border-box; }
.cost-sheet-preview-dialog { width:calc(100vw - 64rpx); max-width:1500rpx; height:82vh; max-height:82vh; border-radius:18rpx; background:#fff; box-shadow:0 30rpx 90rpx rgba(15,23,42,.28); display:flex; flex-direction:column; overflow:hidden; }
.cost-sheet-directory-dialog { position:relative; width:100%; max-width:none; height:86vh; max-height:86vh; min-height:0; margin:0; border-radius:22rpx 22rpx 0 0; background:#f7f9fb; box-shadow:0 -18rpx 70rpx rgba(15,23,42,.24); display:flex; flex-direction:column; overflow:hidden; box-sizing:border-box; }
.cost-sheet-directory-dialog::before { content:''; position:absolute; z-index:2; top:10rpx; left:50%; width:72rpx; height:7rpx; border-radius:999rpx; background:#c7d3df; transform:translateX(-50%); }
.cost-sheet-directory-head { width:100%; padding:30rpx 28rpx 18rpx; border-bottom:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:flex-start; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.cost-sheet-directory-head > view { min-width:0; display:grid; gap:6rpx; }
.cost-sheet-directory-head > view text:first-child { color:#2f7a68; font-size:20rpx; line-height:1.3; font-weight:900; }
.cost-sheet-directory-head > view text:nth-child(2) { color:#0f172a; font-size:31rpx; line-height:1.25; font-weight:900; }
.cost-sheet-directory-head > view text:last-child { color:#64748b; font-size:19rpx; line-height:1.5; }
.cost-sheet-directory-head > button { flex:0 0 auto; width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:1rpx solid #c7d4e1; border-radius:50%; background:#f7fafc; display:flex; align-items:center; justify-content:center; }
.cost-sheet-directory-receipt { margin:16rpx 28rpx 0; padding:13rpx 16rpx; border:1rpx solid #a9dec7; border-left:5rpx solid #25a675; border-radius:10rpx; background:#effaf5; display:grid; gap:5rpx; }
.cost-sheet-directory-receipt-title { display:flex; align-items:center; gap:7rpx; }
.cost-sheet-directory-receipt-title text { color:#087f5b; font-size:21rpx; line-height:1.3; font-weight:900; }
.cost-sheet-directory-receipt > text { color:#477263; font-size:19rpx; line-height:1.45; }
.cost-sheet-directory-filter { margin:14rpx 28rpx 0; height:60rpx; padding:0 14rpx; border:1rpx solid #c2d2e1; border-radius:10rpx; background:#fff; display:flex; align-items:center; gap:9rpx; box-sizing:border-box; box-shadow:0 2rpx 8rpx rgba(15,23,42,.03); }
.cost-sheet-directory-filter input { flex:1; min-width:0; height:58rpx; color:#0f172a; font-size:21rpx; }
.cost-sheet-directory-body { flex:1; min-height:0; max-height:none; padding:0 28rpx 20rpx; background:#f7f9fb; box-sizing:border-box; }
.cost-sheet-directory-group { margin-top:18rpx; }
.cost-sheet-directory-group-title { display:flex; align-items:center; justify-content:space-between; gap:8rpx; color:#1e293b; font-size:21rpx; line-height:1.35; font-weight:900; }
.cost-sheet-directory-group-title > text:first-child { display:flex; align-items:center; gap:8rpx; }
.cost-sheet-directory-group-title > text:first-child::before { content:''; width:6rpx; height:22rpx; border-radius:999rpx; background:#2f7a68; }
.cost-sheet-directory-group-title > text:last-child { color:#7b8b9b; font-size:18rpx; font-weight:700; }
.cost-sheet-directory-options { margin-top:10rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; }
.cost-sheet-directory-option { min-width:0; min-height:78rpx; margin:0; padding:12rpx 14rpx; border:1rpx solid #cad9e8; border-radius:10rpx; background:#fff; display:grid; align-content:center; justify-items:center; gap:5rpx; text-align:center; box-sizing:border-box; box-shadow:0 2rpx 7rpx rgba(15,23,42,.035); transition:background-color .15s ease,border-color .15s ease; }
.cost-sheet-directory-option:active { border-color:#79b9a4; background:#f0faf5; }
.cost-sheet-directory-option.active { border-color:#2f8d72; background:#eaf7f1; box-shadow:0 0 0 2rpx rgba(47,122,104,.12); }
.cost-sheet-directory-option.active text:first-child { color:#17624f; }
.cost-sheet-directory-option text:first-child { width:100%; color:#0f172a; font-size:21rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-directory-option text:last-child { width:100%; color:#718196; font-size:18rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-directory-child { margin-top:10rpx; padding:13rpx 14rpx; border:1rpx solid #d2deeb; border-radius:11rpx; background:#fff; display:flex; align-items:center; gap:10rpx; box-shadow:0 2rpx 8rpx rgba(15,23,42,.035); }
.cost-sheet-directory-child.active { border-color:#2f8d72; background:#eaf7f1; box-shadow:0 0 0 2rpx rgba(47,122,104,.1); }
.cost-sheet-directory-child-check { flex:0 0 auto; width:30rpx; display:flex; align-items:center; justify-content:center; }
.cost-sheet-directory-child > view:last-child { min-width:0; display:grid; gap:4rpx; }
.cost-sheet-directory-child text:first-child { color:#0f172a; font-size:21rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-directory-child text:last-child { color:#64748b; font-size:18rpx; line-height:1.35; }
.cost-sheet-directory-state,.cost-sheet-directory-empty { display:block; padding:20rpx 0; color:#64748b; font-size:20rpx; line-height:1.5; }
.cost-sheet-directory-error { margin-top:14rpx; padding:12rpx 14rpx; border:1rpx solid #fecaca; border-radius:10rpx; background:#fff1f2; color:#b42318; font-size:20rpx; line-height:1.5; }
.cost-sheet-directory-foot { width:100%; padding:14rpx 28rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #d5e0eb; background:rgba(255,255,255,.98); display:flex; justify-content:flex-end; gap:10rpx; box-sizing:border-box; box-shadow:0 -8rpx 20rpx rgba(15,23,42,.06); }
.cost-sheet-directory-foot button { height:58rpx; min-height:58rpx; margin:0; padding:0 24rpx; border:1rpx solid #c6d4e2; border-radius:9rpx; background:#fff; color:#334155; font-size:21rpx; line-height:58rpx; font-weight:900; }
.cost-sheet-directory-foot button.primary { border-color:#2f7a68; background:#2f7a68; color:#fff; box-shadow:0 5rpx 12rpx rgba(47,122,104,.2); }
.cost-sheet-directory-foot button.primary[disabled] { border-color:#b7d9cf; background:#b7d9cf; color:#fff; box-shadow:none; opacity:1; }
.cost-sheet-directory-foot button.primary:not([disabled]):active { background:#256653; border-color:#256653; }
.preview-dialog-head { flex:0 0 auto; padding:24rpx 28rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.preview-dialog-head > view { flex:1; min-width:0; display:grid; gap:6rpx; }
.preview-dialog-head text:first-child { color:#15803d; font-size:21rpx; font-weight:900; }
.preview-dialog-head text:last-child { color:#0f172a; font-size:32rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preview-dialog-head button { width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.preview-dialog-tip { flex:0 0 auto; padding:18rpx 28rpx; border-bottom:1rpx solid #dbe4ef; background:#f8fbff; display:flex; align-items:center; gap:14rpx; box-sizing:border-box; }
.preview-dialog-tip text:first-child { flex:0 0 auto; color:#0f2d52; font-size:21rpx; font-weight:900; }
.preview-dialog-tip text:last-child { min-width:0; color:#31506f; font-size:19rpx; line-height:1.45; }
.preview-dialog-stats { flex:0 0 auto; padding:16rpx 28rpx; border-bottom:1rpx solid #e2e8f0; display:flex; flex-wrap:wrap; gap:12rpx; }
.preview-dialog-stats text { padding:8rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#f8fafc; color:#334155; font-size:21rpx; font-weight:800; }
.preview-dialog-body { flex:1; min-height:0; height:100%; padding:18rpx 28rpx; box-sizing:border-box; background:#f8fbff; }
.cost-sheet-inspection-panel { min-height:100%; border:1rpx solid #d6e5f3; border-radius:16rpx; background:#fff; overflow:hidden; box-sizing:border-box; }
.cost-sheet-inspection-head { min-height:82rpx; padding:18rpx 24rpx; border-bottom:1rpx solid #dbe8f5; display:flex; align-items:center; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.cost-sheet-inspection-head > view { min-width:0; display:grid; gap:5rpx; }
.cost-sheet-inspection-head > view text:first-child { color:#0f2d52; font-size:24rpx; font-weight:900; }
.cost-sheet-inspection-head > view text:last-child { color:#64748b; font-size:19rpx; }
.cost-sheet-inspection-head > text { flex:0 0 auto; height:48rpx; padding:0 18rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#fff; color:#1d4ed8; font-size:19rpx; line-height:46rpx; font-weight:800; }
.cost-sheet-inspection-search { padding:12rpx 18rpx; border-bottom:1rpx solid #dbe8f5; background:#f8fbff; display:flex; align-items:flex-end; gap:12rpx; }
.cost-sheet-inspection-search > view { flex:0 0 190rpx; min-width:0; display:grid; gap:5rpx; }
.cost-sheet-inspection-search > view.cost-sheet-inspection-search-part { flex:1; }
.cost-sheet-inspection-search text { color:#45627f; font-size:18rpx; font-weight:800; }
.cost-sheet-inspection-search input { width:100%; height:52rpx; padding:0 12rpx; border:1rpx solid #c8d9e8; border-radius:8rpx; background:#fff; color:#0f2d52; font-size:19rpx; box-sizing:border-box; }
.cost-sheet-inspection-tree { padding:0 18rpx 18rpx; }
.cost-sheet-inspection-group { margin-top:16rpx; border:1rpx solid #cfe0f1; border-radius:14rpx; background:#f8fbff; overflow:hidden; }
.cost-sheet-inspection-group-head,.cost-sheet-inspection-mold-head { min-height:66rpx; padding:0 18rpx; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.cost-sheet-inspection-group-head { background:#eaf4ff; }
.cost-sheet-inspection-mold-head { border-top:1rpx solid #dbe8f5; background:#f8fbff; }
.cost-sheet-inspection-group-head:active,.cost-sheet-inspection-mold-head:active { background:#dbeafe; }
.cost-sheet-inspection-group-head > text:nth-child(2),.cost-sheet-inspection-mold-head > text:nth-child(2) { flex:0 0 auto; color:#45627f; font-size:20rpx; font-weight:900; }
.cost-sheet-inspection-group-head > text:nth-child(3),.cost-sheet-inspection-mold-head > text:nth-child(3) { flex:1; min-width:0; color:#0f2d52; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-inspection-group-head > view,.cost-sheet-inspection-mold-head > view { flex:0 0 auto; display:flex; align-items:center; gap:18rpx; color:#4b6f91; }
.cost-sheet-inspection-group-head > view text,.cost-sheet-inspection-mold-head > view text { color:#4b6f91; font-size:19rpx; }
.cost-sheet-mold-select { flex:0 0 auto !important; width:32rpx; display:flex !important; align-items:center; justify-content:center; }
.cost-sheet-mold-due { padding:10rpx 18rpx 12rpx 62rpx; border-top:1rpx solid #e4edf6; background:#fff; display:grid; grid-template-columns:auto minmax(150rpx, 1fr) minmax(130rpx, 1fr) auto minmax(150rpx, 1fr) minmax(130rpx, 1fr); align-items:center; gap:8rpx; }
.cost-sheet-mold-due > text { color:#64748b; font-size:18rpx; font-weight:800; white-space:nowrap; }
.cost-sheet-mold-due picker view { height:46rpx; padding:0 10rpx; border:1rpx solid #c8d9e8; border-radius:7rpx; background:#fff; color:#31506f; font-size:18rpx; line-height:44rpx; text-align:center; }
.cost-sheet-inspection-table-scroll { width:100%; background:#fff; }
.cost-sheet-inspection-table { min-width:2140rpx; }
.cost-sheet-inspection-row { min-height:64rpx; display:grid; grid-template-columns:78rpx 86rpx 190rpx 220rpx 140rpx 240rpx 110rpx 150rpx 250rpx 120rpx 150rpx 170rpx 190rpx; border-top:1rpx solid #e2e8f0; }
.cost-sheet-inspection-row.head { min-height:58rpx; background:#f1f7fd; border-top:0; }
.cost-sheet-inspection-row.shared-child { background:#f8fbff; }
.cost-sheet-inspection-row.selected { background:#e4f0ff; }
.cost-sheet-inspection-row.shared-child > text:nth-child(3) { padding-left:30rpx; color:#31506f; }
.cost-sheet-inspection-row > text,.cost-sheet-inspection-row > button,.cost-sheet-check-cell { min-width:0; padding:0 14rpx; border-right:1rpx solid #e2e8f0; color:#0f2d52; font-size:20rpx; line-height:64rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.cost-sheet-inspection-row.head > text { color:#345371; font-size:19rpx; font-weight:900; line-height:58rpx; }
.cost-sheet-inspection-row > button { width:auto; height:42rpx; min-height:42rpx; margin:11rpx auto 0; padding:0 18rpx; border:1rpx solid #bfdbfe; border-radius:9rpx; background:#eff6ff; color:#1d4ed8; line-height:40rpx; font-weight:900; }
.cost-sheet-inspection-row > .cost-sheet-specification-cell { display:flex; align-items:center; white-space:normal; overflow:visible; text-overflow:clip; word-break:break-all; line-height:1.25; }
.cost-sheet-operation-count-button { display:flex; align-items:center; justify-content:center; gap:4rpx; }
.cost-sheet-operation-count-button text { color:#1d4ed8; font-size:20rpx; line-height:1; }
.cost-sheet-check-cell { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3rpx; padding:5rpx 4rpx; line-height:1.1; }
.cost-sheet-check { width:28rpx; height:28rpx; border:2rpx solid #94a3b8; border-radius:5rpx; background:#fff; box-sizing:border-box; }
.cost-sheet-check.active { border-color:#2563eb; background:#2563eb; box-shadow:inset 0 0 0 6rpx #fff; }
.cost-sheet-default-outsource-label { display:block; max-width:76rpx; color:#315b86; font-size:17rpx; line-height:1.15; text-align:center; white-space:normal; }
.cost-sheet-operation-detail { width:710rpx; min-width:710rpx; margin:18rpx 18rpx 18rpx 210rpx; border:1rpx solid #cfe0f1; border-radius:12rpx; background:#eef6ff; overflow:hidden; box-sizing:border-box; }
.cost-sheet-operation-title { height:56rpx; padding:0 18rpx; color:#0f2d52; font-size:22rpx; font-weight:900; line-height:56rpx; }
.cost-sheet-operation-row { min-height:54rpx; display:grid; grid-template-columns:150rpx 1fr 1fr 170rpx 170rpx; border-top:1rpx solid #d6e5f3; background:#fff; }
.cost-sheet-operation-detail > .cost-sheet-operation-row { grid-template-columns:120rpx 180rpx 120rpx 140rpx 150rpx; }
.cost-sheet-operation-row.head { background:#f1f7fd; }
.cost-sheet-operation-row text { min-width:0; padding:0 18rpx; border-right:1rpx solid #d6e5f3; color:#0f2d52; font-size:20rpx; line-height:54rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.cost-sheet-operation-detail > .cost-sheet-operation-row text { padding-left:10rpx; padding-right:10rpx; }
.cost-sheet-operation-row.head text { color:#345371; font-weight:900; }
.cost-sheet-operation-empty { padding:26rpx 18rpx; border-top:1rpx solid #d6e5f3; background:#fff; color:#64748b; font-size:20rpx; text-align:center; }
.cost-sheet-operation-details .cost-sheet-operation-empty { display:block; padding:12rpx 10rpx; border-top:0; font-size:19rpx; line-height:1.4; text-align:left; }
.preview-sheet { display:grid; gap:12rpx; }
.preview-sheet-head { min-height:54rpx; display:flex; align-items:center; justify-content:space-between; gap:20rpx; }
.preview-sheet-head text:first-child { flex:0 0 auto; color:#0f172a; font-size:25rpx; font-weight:900; }
.preview-sheet-head text:last-child { flex:1; min-width:0; color:#64748b; font-size:21rpx; text-align:right; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preview-table-scroll { width:100%; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; box-sizing:border-box; overflow:hidden; }
.preview-table { border:1rpx solid #dbe4ef; border-radius:12rpx; overflow:hidden; background:#fff; }
.preview-row { min-height:56rpx; display:grid; grid-auto-flow:column; grid-auto-columns:minmax(150rpx, 1fr); border-bottom:1rpx solid #e2e8f0; }
.preview-row text { min-width:0; padding:12rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preview-head { background:#f8fafc; }
.preview-head text { color:#64748b; font-weight:900; }
.preview-dialog-foot { flex:0 0 auto; padding:14rpx 28rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; background:#fff; display:flex; flex-direction:column; align-items:stretch; gap:10rpx; box-sizing:border-box; }
.preview-dialog-foot-main { display:flex; align-items:center; justify-content:space-between; gap:18rpx; min-width:0; }
.preview-dialog-foot text { color:#64748b; font-size:20rpx; }
.preview-dialog-workflow-summary { min-width:0; display:grid; gap:5rpx; }
.preview-dialog-workflow-summary text:first-child { color:#0f2d52; font-size:20rpx; font-weight:900; }
.preview-dialog-workflow-summary text:last-child { color:#64748b; font-size:18rpx; }
.preview-dialog-pages,.preview-dialog-actions,.preview-dialog-due { display:flex; align-items:center; gap:12rpx; }
.preview-dialog-pages button,.preview-dialog-actions button { width:auto; height:52rpx; min-height:52rpx; margin:0; padding:0 18rpx; border:1rpx solid #d6e0eb; border-radius:9rpx; background:#fff; color:#334155; font-size:20rpx; line-height:50rpx; font-weight:900; }
.preview-dialog-pages button[disabled],.preview-dialog-actions button[disabled] { opacity:.5; }
.preview-dialog-pages text { min-width:116rpx; color:#475569; font-weight:800; text-align:center; }
.preview-dialog-actions { margin-left:auto; justify-content:flex-end; }
.preview-dialog-actions button.primary { border-color:#2563eb; background:#2563eb; color:#fff; }
.preview-dialog-error { width:100%; padding:10rpx 14rpx; border:1rpx solid #fecaca; border-radius:8rpx; background:#fff1f2; color:#dc2626; font-size:19rpx; line-height:1.45; font-weight:800; box-sizing:border-box; word-break:break-word; }
.preview-dialog-due { min-width:0; }
.preview-dialog-due > text { flex:0 0 auto; color:#334155; font-weight:900; }
.preview-dialog-due picker { min-width:0; }
.preview-dialog-due picker view { min-width:130rpx; height:52rpx; padding:0 16rpx; border:1rpx solid #d6e0eb; border-radius:9rpx; background:#fff; color:#0f172a; font-size:20rpx; line-height:50rpx; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-due-dialog { width:calc(100vw - 64rpx); max-width:760rpx; border-radius:18rpx; background:#fff; box-shadow:0 30rpx 90rpx rgba(15,23,42,.28); overflow:hidden; }
.cost-sheet-due-head { padding:24rpx 28rpx 18rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:flex-start; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.cost-sheet-due-head > view { flex:1; min-width:0; display:grid; gap:6rpx; }
.cost-sheet-due-kicker { color:#64748b; font-size:21rpx; line-height:1.25; font-weight:800; }
.cost-sheet-due-title { color:#0f172a; font-size:32rpx; line-height:1.25; font-weight:900; }
.cost-sheet-due-head > button { flex:0 0 auto; width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.cost-sheet-due-body { padding:22rpx 28rpx 24rpx; display:grid; gap:18rpx; box-sizing:border-box; }
.cost-sheet-due-field { display:grid; gap:10rpx; }
.cost-sheet-due-field > text { color:#334155; font-size:22rpx; line-height:1.3; font-weight:900; }
.cost-sheet-due-picker-row { display:grid; grid-template-columns:1.2fr .8fr; gap:14rpx; }
.cost-sheet-due-picker-row picker { min-width:0; }
.cost-sheet-due-picker { width:100%; height:62rpx; padding:0 18rpx; border:1rpx solid #d6e0eb; border-radius:10rpx; background:#fff; color:#0f172a; font-size:23rpx; line-height:62rpx; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-due-picker.placeholder { color:#94a3b8; }
.cost-sheet-mode-options { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:12rpx; }
.cost-sheet-mode-options button { height:64rpx; min-height:64rpx; margin:0; padding:0 18rpx; border:1rpx solid #d6e0eb; border-radius:10rpx; background:#fff; display:flex; align-items:center; justify-content:flex-start; gap:12rpx; color:#475569; font-size:22rpx; line-height:64rpx; font-weight:800; box-sizing:border-box; }
.cost-sheet-mode-options button view { flex:0 0 auto; width:22rpx; height:22rpx; border:2rpx solid #cbd5e1; border-radius:50%; box-sizing:border-box; }
.cost-sheet-mode-options button text { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-mode-options button.active { border-color:#93c5fd; background:#eff6ff; color:#1d4ed8; }
.cost-sheet-mode-options button.active view { border:7rpx solid #1d4ed8; background:#fff; }
.cost-sheet-due-tip { color:#64748b; font-size:21rpx; line-height:1.55; }
.cost-sheet-due-foot { padding:16rpx 28rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; background:#f8fafc; display:flex; justify-content:flex-end; gap:12rpx; box-sizing:border-box; }
.cost-sheet-due-foot button { height:58rpx; min-height:58rpx; margin:0; padding:0 24rpx; border:1rpx solid #d6e0eb; border-radius:10rpx; background:#fff; color:#334155; font-size:22rpx; line-height:58rpx; font-weight:900; }
.cost-sheet-due-foot button.primary { border-color:#2563eb; background:#2563eb; color:#fff; }
.cost-sheet-due-foot button[disabled] { opacity:.55; }
.preplan-dialog { width:calc(100vw - 64rpx); max-width:980rpx; height:70vh; max-height:70vh; border-radius:18rpx; background:#fff; box-shadow:0 30rpx 90rpx rgba(15,23,42,.28); display:flex; flex-direction:column; overflow:hidden; }
.preplan-dialog-head { flex:0 0 auto; padding:22rpx 26rpx 20rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:20rpx; }
.preplan-dialog-kicker { display:block; color:#64748b; font-size:21rpx; line-height:1.3; }
.preplan-dialog-title { display:block; margin-top:6rpx; color:#0f172a; font-size:34rpx; line-height:1.25; font-weight:900; }
.preplan-dialog-close { flex:0 0 auto; width:62rpx; height:62rpx; min-height:62rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.preplan-dialog-toolbar { flex:0 0 auto; min-height:82rpx; padding:0 26rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.preplan-dialog-toolbar text { color:#0f172a; font-size:24rpx; font-weight:900; }
.preplan-dialog-toolbar text + text { color:#64748b; font-size:22rpx; font-weight:700; }
.preplan-dialog-project-due { flex:0 0 auto; color:#64748b !important; font-size:20rpx !important; font-weight:700 !important; white-space:nowrap; }
.preplan-dialog-actions { flex:0 0 auto; display:flex; align-items:center; gap:12rpx; }
.preplan-dialog-actions button { height:44rpx; min-height:44rpx; margin:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:20rpx; font-weight:800; line-height:44rpx; }
.preplan-dialog-body { flex:1; min-height:0; height:100%; padding:18rpx 26rpx 24rpx; box-sizing:border-box; background:#fff; }
.preplan-dialog-empty { padding:40rpx 24rpx; border:1rpx dashed #cbd5e1; border-radius:14rpx; background:#f8fafc; color:#64748b; font-size:24rpx; text-align:center; }
.preplan-dialog-empty.compact { padding:22rpx 20rpx; font-size:21rpx; }
.preplan-result-detail-section { min-height:100%; display:grid; align-content:start; gap:18rpx; }
.preplan-result-detail-tabs { display:flex; align-items:flex-end; gap:30rpx; border-bottom:1rpx solid #e2e8f0; overflow-x:auto; }
.preplan-result-detail-tabs button { flex:0 0 auto; height:54rpx; min-height:54rpx; margin:0; padding:0 4rpx; border:0; border-bottom:3rpx solid transparent; border-radius:0; background:transparent; color:#64748b; font-size:22rpx; line-height:54rpx; font-weight:800; }
.preplan-result-detail-tabs button.active { border-bottom-color:#0f172a; color:#0f172a; font-weight:900; }
.preplan-result-detail-panel { min-width:0; }
.preplan-result-row-list { display:grid; gap:10rpx; }
.preplan-result-detail-panel .preplan-receipt-row { margin:0; }
.preplan-result-preplan-list { display:grid; gap:12rpx; }
.preplan-result-preplan-card { overflow:hidden; border:1rpx solid #d6e4f3; border-radius:10rpx; background:#fff; box-sizing:border-box; }
.preplan-result-preplan-card.is-child { margin-left:18rpx; border-left:5rpx solid #93c5fd; }
.preplan-result-preplan-head { padding:14rpx; display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.preplan-result-preplan-head > view:first-child { min-width:0; display:grid; gap:7rpx; }
.preplan-result-preplan-head > view:first-child text:first-child { color:#0f172a; font-size:22rpx; line-height:1.4; font-weight:900; word-break:break-word; }
.preplan-result-preplan-head > view:first-child text:last-child { color:#64748b; font-size:19rpx; line-height:1.4; word-break:break-word; }
.preplan-result-preplan-head > view:last-child { flex:0 0 auto; display:flex; align-items:center; gap:6rpx; color:#475569; }
.preplan-result-preplan-head > view:last-child text { color:#475569; font-size:19rpx; font-weight:800; white-space:nowrap; }
.preplan-result-preplan-meta { padding:0 14rpx 10rpx; display:flex; flex-wrap:wrap; gap:8rpx 16rpx; }
.preplan-result-preplan-meta text { color:#475569; font-size:19rpx; line-height:1.4; }
.preplan-result-preplan-note { display:block; padding:0 14rpx 10rpx; color:#64748b; font-size:19rpx; line-height:1.45; word-break:break-word; }
.preplan-result-preplan-route { display:block; padding:10rpx 14rpx; border-top:1rpx solid #e2e8f0; background:#f8fafc; color:#334155; font-size:19rpx; line-height:1.45; word-break:break-word; }
.preplan-result-child-toggle { min-height:48rpx; padding:0 14rpx; border-top:1rpx solid #e2e8f0; background:#eff6ff; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.preplan-result-child-toggle text:first-child { color:#1d4ed8; font-size:19rpx; font-weight:900; }
.preplan-result-child-toggle text:last-child { color:#64748b; font-size:18rpx; }
.preplan-result-operation-list { padding:10rpx; border-top:1rpx solid #dbe4ef; background:#eef4f8; display:grid; gap:8rpx; }
.preplan-result-operation-card { padding:11rpx 12rpx; border:1rpx solid #d6e0eb; border-radius:8rpx; background:#fff; display:grid; gap:6rpx; box-sizing:border-box; }
.preplan-result-operation-card > view { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.preplan-result-operation-card > view text:first-child { min-width:0; color:#0f172a; font-size:20rpx; line-height:1.4; font-weight:800; word-break:break-word; }
.preplan-result-operation-card > view text:last-child { flex:0 0 auto; color:#0369a1; font-size:18rpx; font-weight:800; }
.preplan-result-operation-card > text { color:#64748b; font-size:18rpx; line-height:1.4; word-break:break-word; }
.preplan-result-operation-empty { padding:18rpx 14rpx; border:1rpx dashed #cbd5e1; border-radius:8rpx; background:#fff; color:#64748b; font-size:20rpx; text-align:center; }
.preplan-result-schedule-summary { display:block; margin-bottom:12rpx; color:#64748b; font-size:20rpx; line-height:1.45; word-break:break-word; }
.preplan-result-schedule-list { overflow:hidden; border:1rpx solid #d6e4f3; border-radius:10rpx; background:#f8fafc; display:grid; gap:8rpx; padding:10rpx; box-sizing:border-box; }
.preplan-result-schedule-heading { min-height:44rpx; padding:0 4rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.preplan-result-schedule-heading text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.preplan-result-schedule-heading text:last-child { color:#64748b; font-size:19rpx; }
.preplan-result-schedule-card { padding:12rpx; border:1rpx solid #d6e0eb; border-radius:8rpx; background:#fff; display:grid; gap:7rpx; box-sizing:border-box; }
.preplan-result-schedule-card > view { min-width:0; display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.preplan-result-schedule-card > view:first-child text:first-child { min-width:0; color:#0f172a; font-size:20rpx; line-height:1.4; font-weight:900; word-break:break-word; }
.preplan-result-schedule-card > view:first-child text:last-child { flex:0 0 auto; min-width:54rpx; padding:3rpx 7rpx; border-radius:999rpx; background:#eff6ff; color:#1d4ed8; font-size:17rpx; font-weight:900; line-height:1.25; text-align:center; }
.preplan-result-schedule-card > text { color:#334155; font-size:19rpx; font-weight:800; line-height:1.4; word-break:break-word; }
.preplan-result-schedule-card > view:not(:first-child) { flex-wrap:wrap; gap:5rpx 14rpx; }
.preplan-result-schedule-card > view:not(:first-child) text { color:#64748b; font-size:18rpx; line-height:1.4; word-break:break-word; }
.preplan-processing-panel { display:grid; gap:18rpx; }
.preplan-processing-group { display:grid; gap:10rpx; }
.preplan-processing-group > text { color:#0f172a; font-size:22rpx; font-weight:900; }
.preplan-technical-panel { display:grid; gap:16rpx; }
.preplan-technical-panel > text { color:#475569; font-size:21rpx; line-height:1.5; word-break:break-word; }
.preplan-resource-check-section { display:grid; gap:16rpx; }
.preplan-resource-summary,.preplan-resource-hint { color:#64748b; font-size:21rpx; line-height:1.5; word-break:break-word; }
.preplan-resource-opinions { display:grid; gap:10rpx; }
.preplan-resource-opinions > text { color:#0f172a; font-size:24rpx; font-weight:900; }
.preplan-resource-opinion-card { padding:14rpx; border:1rpx solid #dbe4ef; border-left:5rpx solid #f59e0b; border-radius:10rpx; background:#fff; display:grid; gap:9rpx; box-sizing:border-box; }
.preplan-resource-opinion-card > view { min-width:0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.preplan-resource-opinion-card > view text:first-child { min-width:0; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-resource-opinion-card > view text:last-child { flex:0 0 auto; min-width:54rpx; padding:4rpx 8rpx; border-radius:999rpx; background:#fff7ed; color:#c2410c; font-size:18rpx; font-weight:900; text-align:center; }
.preplan-resource-opinion-card > text { color:#475569; font-size:20rpx; line-height:1.45; word-break:break-word; }
.preplan-resource-opinion-empty { padding:28rpx 20rpx; border:1rpx dashed #bfdbfe; border-radius:10rpx; background:#f8fbff; display:grid; justify-items:center; gap:8rpx; text-align:center; }
.preplan-resource-opinion-empty text:first-child { color:#334155; font-size:21rpx; font-weight:900; }
.preplan-resource-opinion-empty text:last-child { color:#64748b; font-size:19rpx; line-height:1.45; }
.preplan-session-section { display:grid; gap:16rpx; }
.preplan-session-toolbar { padding:16rpx; border-radius:14rpx; background:#f8fafc; display:flex; align-items:flex-end; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.preplan-session-toolbar > view { flex:1; min-width:0; display:grid; gap:8rpx; }
.preplan-session-toolbar > view > text { color:#334155; font-size:21rpx; font-weight:900; }
.preplan-session-picker { height:58rpx; padding:0 16rpx; border:1rpx solid #d6e0eb; border-radius:10rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.preplan-session-picker text { min-width:0; color:#0f172a; font-size:22rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-session-toolbar button { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; color:#1d4ed8; font-size:21rpx; line-height:58rpx; font-weight:900; }
.preplan-session-toolbar button[disabled] { opacity:.55; }
.preplan-session-result { display:grid; gap:16rpx; }
.preplan-session-stat-grid { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:12rpx; }
.preplan-session-stat-grid view { min-height:78rpx; padding:12rpx 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; display:grid; align-content:center; gap:4rpx; box-sizing:border-box; }
.preplan-session-stat-grid text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-session-stat-grid text:last-child { color:#64748b; font-size:20rpx; }
.preplan-session-table-scroll { width:100%; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; box-sizing:border-box; }
.preplan-session-table { min-width:1380rpx; }
.preplan-session-tr { display:grid; grid-template-columns:80rpx 180rpx 120rpx 170rpx 260rpx 260rpx 150rpx 160rpx; border-bottom:1rpx solid #e2e8f0; }
.preplan-session-tr:last-child { border-bottom:0; }
.preplan-session-tr text { min-height:64rpx; padding:0 14rpx; color:#0f172a; font-size:22rpx; line-height:64rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.preplan-session-th { background:#f1f5f9; }
.preplan-session-th text { color:#334155; font-size:21rpx; font-weight:900; }
.preplan-session-suggestions { padding:16rpx; border-radius:12rpx; background:#fff; display:grid; gap:12rpx; }
.preplan-session-suggestions > text { color:#0f172a; font-size:24rpx; font-weight:900; }
.preplan-session-suggestions view { display:grid; gap:10rpx; }
.preplan-session-suggestions view text { color:#334155; font-size:22rpx; line-height:1.45; }
.preplan-detail-card { padding:18rpx; margin-bottom:14rpx; border-radius:14rpx; background:#f1f5f9; box-sizing:border-box; }
.preplan-detail-summary { min-height:58rpx; padding:0 14rpx; border-radius:10rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.preplan-detail-summary > text { flex:1; min-width:0; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-detail-summary > view { flex:0 0 auto; display:flex; align-items:center; gap:8rpx; }
.preplan-detail-summary > view text { max-width:150rpx; color:#64748b; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-detail-body { margin-top:10rpx; padding:14rpx; border-radius:12rpx; background:#eef3f8; box-sizing:border-box; }
.preplan-detail-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.preplan-detail-subtitle { display:block; margin-top:8rpx; color:#334155; font-size:21rpx; line-height:1.35; word-break:break-word; }
.preplan-detail-part { display:block; margin-top:10rpx; color:#0f172a; font-size:22rpx; line-height:1.35; font-weight:800; word-break:break-word; }
.preplan-detail-meta { margin-top:12rpx; display:flex; flex-wrap:wrap; gap:8rpx 18rpx; }
.preplan-detail-meta text { color:#0f172a; font-size:21rpx; font-weight:800; line-height:1.35; }
.preplan-operation-fold { margin-top:14rpx; border:1rpx solid #d6e4f3; border-radius:10rpx; background:#fff; overflow:hidden; }
.preplan-operation-fold-summary { min-height:58rpx; padding:0 14rpx; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.preplan-operation-fold-summary > text { color:#0f172a; font-size:22rpx; font-weight:900; }
.preplan-operation-fold-summary > view { display:flex; align-items:center; gap:8rpx; }
.preplan-operation-fold-summary > view text { color:#64748b; font-size:21rpx; }
.preplan-operation-list { margin-top:14rpx; padding-left:12rpx; border-left:2rpx solid #d6e4f3; display:grid; gap:8rpx; }
.preplan-operation-row { min-height:56rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; align-items:center; box-sizing:border-box; }
.preplan-operation-row + .preplan-operation-row { margin-top:8rpx; }
.preplan-operation-row text { min-width:0; color:#64748b; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-operation-empty { margin-top:14rpx; padding:14rpx; border:1rpx dashed #cbd5e1; border-radius:10rpx; background:#fff; color:#94a3b8; font-size:21rpx; }
.preplan-outsource-list { margin-top:14rpx; display:grid; gap:8rpx; }
.preplan-outsource-list view { padding:12rpx 14rpx; border:1rpx solid #fed7aa; border-radius:10rpx; background:#fff7ed; display:grid; gap:4rpx; }
.preplan-outsource-list view + view { margin-top:8rpx; }
.preplan-outsource-list text:first-child { color:#0f172a; font-size:21rpx; font-weight:900; }
.preplan-outsource-list text:last-child { color:#9a3412; font-size:20rpx; }
.preplan-due-panel { margin-bottom:14rpx; padding:16rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; display:grid; gap:10rpx; }
.preplan-due-panel text { color:#64748b; font-size:21rpx; font-weight:800; }
.preplan-due-panel text:last-child { font-size:19rpx; font-weight:700; color:#64748b; }
.preplan-due-field-head { display:flex; align-items:baseline; justify-content:space-between; gap:12rpx; }
.preplan-due-field-head > text:first-child { color:#334155; font-size:22rpx; font-weight:900; }
.preplan-due-field-head > text:last-child { color:#64748b; font-size:19rpx; font-weight:700; }
.preplan-required-mark { color:#dc2626 !important; font-size:22rpx !important; }
.preplan-due-clear { width:max-content; height:42rpx; min-height:42rpx; margin:0; padding:0 18rpx; border:1rpx solid #d6e0eb; border-radius:9rpx; background:#fff; color:#334155; font-size:20rpx; line-height:40rpx; font-weight:800; }
.preplan-due-clear[disabled] { opacity:.45; }
.preplan-due-project-hint { display:block; font-size:19rpx !important; line-height:1.45; font-weight:700 !important; }
.preplan-due-panel input { width:50%; min-width:360rpx; height:48rpx; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:22rpx; box-sizing:border-box; }
.preplan-due-panel picker { width:50%; min-width:360rpx; }
.preplan-date-picker { height:48rpx; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:22rpx; line-height:48rpx; box-sizing:border-box; }
.preplan-date-picker.placeholder { color:#94a3b8; }
.preplan-due-failure { margin-bottom:14rpx; padding:14rpx 16rpx; border:1rpx solid #fecaca; border-radius:10rpx; background:#fef2f2; box-sizing:border-box; }
.preplan-due-failure text { display:block; color:#dc2626; font-size:20rpx; font-weight:800; line-height:1.45; word-break:break-word; }
.preplan-due-progress { margin-bottom:14rpx; padding:16rpx; border:1rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; box-sizing:border-box; }
.preplan-due-progress-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.preplan-due-progress-head > text { min-width:0; flex:1; color:#0f172a; font-size:22rpx; font-weight:900; line-height:30rpx; }
.preplan-due-progress-head-meta { flex:none; display:flex; align-items:flex-end; gap:10rpx; color:#2563eb; font-size:20rpx; font-weight:900; line-height:30rpx; white-space:nowrap; }
.preplan-due-progress-head-meta text:last-child { color:#475569; font-size:19rpx; }
.preplan-due-progress-track { height:10rpx; margin-top:12rpx; border-radius:999rpx; background:#dbeafe; overflow:hidden; }
.preplan-due-progress-fill { height:100%; border-radius:999rpx; background:#2563eb; transition:width .2s ease; }
.preplan-due-progress-meta { margin-top:12rpx; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8rpx 12rpx; }
.preplan-due-progress-meta text { min-width:0; color:#475569; font-size:19rpx; font-weight:800; line-height:28rpx; white-space:normal; overflow-wrap:anywhere; }
.preplan-add-panel { margin-bottom:14rpx; padding:14rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; gap:12rpx; }
.preplan-add-panel text { color:#64748b; font-size:21rpx; font-weight:800; }
.preplan-add-panel button { height:44rpx; min-height:44rpx; margin:0; padding:0 18rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; color:#334155; font-size:20rpx; line-height:44rpx; }
.preplan-add-panel button.active { border-color:#93c5fd; background:#eff6ff; color:#1d4ed8; }
.preplan-add-selector { margin-bottom:14rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#f8fafc; display:grid; gap:14rpx; box-sizing:border-box; }
.preplan-add-type-row { display:flex; align-items:center; gap:12rpx; }
.preplan-add-type-row > text { flex:0 0 auto; color:#64748b; font-size:20rpx; font-weight:900; }
.preplan-add-type-tabs { display:flex; align-items:center; gap:8rpx; }
.preplan-add-type-tabs button { height:42rpx; min-height:42rpx; margin:0; padding:0 16rpx; border:1rpx solid #cbd5e1; border-radius:999rpx; background:#fff; color:#334155; font-size:20rpx; font-weight:800; line-height:42rpx; }
.preplan-add-type-tabs button.active { border-color:#2563eb; background:#eff6ff; color:#1d4ed8; }
.preplan-add-picker-grid { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:14rpx; }
.preplan-add-column { min-width:0; display:grid; gap:8rpx; }
.preplan-add-column-title { color:#0f172a; font-size:22rpx; font-weight:900; }
.preplan-add-list { height:220rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; box-sizing:border-box; overflow:hidden; }
.preplan-add-list button { width:100%; min-height:52rpx; margin:0; padding:0 14rpx; border:0; border-radius:0; background:#fff; color:#0f172a; font-size:20rpx; font-weight:800; line-height:52rpx; text-align:left; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.preplan-add-list button + button { border-top:1rpx solid #edf2f7; }
.preplan-add-list button.active { background:#eff6ff; color:#1d4ed8; box-shadow:inset 0 0 0 1rpx #60a5fa; }
.preplan-add-selector-actions { display:flex; justify-content:flex-end; align-items:center; gap:10rpx; }
.preplan-add-selector-actions button { height:44rpx; min-height:44rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#334155; font-size:20rpx; font-weight:800; line-height:44rpx; }
.preplan-add-selector-actions button.primary { border-color:#2563eb; background:#2563eb; color:#fff; }
.preplan-add-selector-actions button[disabled] { opacity:.45; }
.preplan-approval-filter { margin-bottom:14rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#f8fafc; display:flex; align-items:flex-end; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.preplan-approval-filter-field { min-width:0; flex:1; display:grid; gap:7rpx; }
.preplan-approval-filter-field > text { color:#64748b; font-size:20rpx; font-weight:900; }
.preplan-approval-search-input { height:52rpx; padding:0 12rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; display:flex; align-items:center; gap:8rpx; box-sizing:border-box; }
.preplan-approval-search-input input { min-width:0; flex:1; color:#0f172a; font-size:21rpx; }
.preplan-approval-filter-select { flex:0 0 180rpx; }
.preplan-approval-filter-picker { height:52rpx; padding:0 12rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:8rpx; box-sizing:border-box; color:#0f172a; font-size:21rpx; }
.preplan-approval-filter-count { flex:0 0 auto; padding-bottom:2rpx; color:#64748b; font-size:19rpx; line-height:1.4; text-align:right; }
.preplan-approval-group-list { display:grid; gap:12rpx; }
.preplan-approval-group { border:1rpx solid #dbe4ef; border-radius:14rpx; background:#f8fafc; overflow:hidden; }
.preplan-approval-group.project { border-color:#bfdbfe; background:#f8fafc; }
.preplan-approval-group.project > .preplan-approval-group-head { background:#eaf2ff; }
.preplan-approval-group.independent { border-color:#99f6e4; background:#eefdf9; }
.preplan-approval-group.shared { border-color:#fed7aa; background:#fff8ed; }
.preplan-approval-group-head { min-height:66rpx; padding:12rpx 14rpx; border-bottom:1rpx solid #e2e8f0; background:#eaf2ff; display:flex; align-items:center; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.preplan-approval-group.independent .preplan-approval-group-head { border-bottom-color:#99f6e4; background:#dff7f5; }
.preplan-approval-group.shared .preplan-approval-group-head { border-bottom-color:#fed7aa; background:#fff3df; }
.preplan-approval-group-head > view:first-child { min-width:0; display:grid; gap:4rpx; }
.preplan-approval-group-head > view:first-child text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-approval-group-head > view:first-child text:last-child { color:#64748b; font-size:19rpx; line-height:1.3; }
.preplan-approval-group-head > view:last-child { flex:0 0 auto; display:flex; align-items:center; gap:8rpx; }
.preplan-approval-group-head > view:last-child text { color:#64748b; font-size:19rpx; font-weight:800; }
.preplan-approval-order-list { padding:10rpx; display:grid; gap:10rpx; }
.preplan-approval-mold-group { border:1rpx solid #bfdbfe; border-radius:12rpx; background:#edf5ff; overflow:hidden; }
.preplan-approval-mold-head { min-height:58rpx; padding:10rpx 12rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.preplan-approval-mold-head > view:first-child { flex:1; min-width:0; display:grid; gap:3rpx; }
.preplan-approval-mold-head > view:first-child text:first-child { color:#0f172a; font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-approval-mold-head > view:first-child text:last-child { color:#94a3b8; font-size:18rpx; line-height:1.3; }
.preplan-approval-mold-head > view:last-child { flex:0 0 auto; display:flex; align-items:center; gap:8rpx; }
.preplan-approval-mold-head > view:last-child text { color:#64748b; font-size:18rpx; font-weight:800; }
.preplan-mold-due-button { width:auto; height:38rpx; min-height:38rpx; margin:0; padding:0 12rpx; border:1rpx solid #93c5fd; border-radius:8rpx; background:#fff; color:#2563eb; font-size:18rpx; font-weight:900; line-height:38rpx; }
.preplan-mold-due-button[disabled] { opacity:.55; }
.preplan-approval-row-list { padding:8rpx; display:grid; gap:8rpx; }
.preplan-approval-row { min-height:56rpx; padding:10rpx 12rpx; border-radius:10rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.preplan-approval-row > view { flex:1; min-width:0; display:grid; gap:3rpx; }
.preplan-approval-row > view text:first-child { color:#0f172a; font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-approval-row > view text:last-child { color:#64748b; font-size:18rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-approval-row > text { flex:0 0 auto; color:#1d4ed8; font-size:19rpx; font-weight:900; white-space:nowrap; }
.preplan-approval-card { position:relative; padding:16rpx; margin-bottom:10rpx; border-radius:12rpx; background:#eef3f8; box-sizing:border-box; }
.preplan-approval-card + .preplan-approval-card { margin-top:10rpx; }
.preplan-approval-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.preplan-approval-head:active { opacity:.72; }
.preplan-approval-head text:first-child { flex:1; min-width:0; color:#0f172a; font-size:22rpx; font-weight:900; line-height:1.35; word-break:break-word; }
.preplan-approval-head text:last-child { flex:0 0 auto; color:#1d4ed8; font-size:20rpx; font-weight:900; }
.preplan-approval-head > view:first-child { flex:1; min-width:0; display:grid; gap:4rpx; }
.preplan-approval-head > view:first-child text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; line-height:1.35; word-break:break-word; }
.preplan-approval-head > view:first-child text:last-child { color:#64748b; font-size:19rpx; line-height:1.35; white-space:normal; word-break:break-word; }
.preplan-approval-head > view:last-child { flex:0 0 auto; display:flex; align-items:center; gap:8rpx; }
.preplan-approval-head > view:last-child text { color:#1d4ed8; font-size:20rpx; font-weight:900; white-space:nowrap; }
.preplan-approval-detail { margin-top:12rpx; padding-top:12rpx; border-top:1rpx dashed #cbd5e1; }
.preplan-approval-process { display:block; margin-top:8rpx; color:#64748b; font-size:21rpx; line-height:1.35; word-break:break-word; }
.preplan-approval-source { display:block; margin-top:7rpx; color:#64748b; font-size:19rpx; line-height:1.35; word-break:break-word; }
.preplan-reason-field { margin-top:12rpx; display:grid; gap:8rpx; }
.preplan-reason-field text { color:#64748b; font-size:20rpx; font-weight:800; }
.preplan-reason-field input { height:46rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#64748b; font-size:21rpx; box-sizing:border-box; }
.preplan-reason-value { min-height:46rpx; padding:10rpx 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#334155; font-size:21rpx; line-height:1.35; word-break:break-word; box-sizing:border-box; }
.preplan-reason-field picker { width:100%; }
.preplan-due-status { display:block; margin-top:6rpx; color:#64748b; font-size:19rpx; line-height:1.3; }
.preplan-operation-choice-list { margin-top:10rpx; display:flex; flex-wrap:wrap; gap:8rpx; }
.preplan-operation-choice { height:38rpx; min-height:38rpx; margin:0 8rpx 8rpx 0; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#f8fafc; color:#94a3b8; font-size:20rpx; line-height:38rpx; }
.preplan-operation-choice.active { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.preplan-approval-actions { margin-top:12rpx; display:flex; gap:10rpx; }
.preplan-approval-actions button { height:40rpx; min-height:40rpx; margin:0; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#334155; font-size:20rpx; line-height:40rpx; }
.preplan-approval-footer { flex:0 0 auto; min-height:72rpx; padding:12rpx 26rpx; border-top:1rpx solid #e2e8f0; display:flex; justify-content:flex-end; align-items:center; gap:10rpx; background:#fff; box-shadow:0 -12rpx 28rpx rgba(15,23,42,.08); box-sizing:border-box; }
.preplan-footer-action { height:48rpx; min-height:48rpx; margin:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:20rpx; font-weight:800; line-height:48rpx; }
.preplan-due-submit { height:48rpx; min-height:48rpx; margin:0; padding:0 22rpx; border:0; border-radius:10rpx; background:#cbd5e1; color:#fff; font-size:22rpx; font-weight:900; line-height:48rpx; opacity:1; }
.preplan-due-submit.active { background:#2563eb; box-shadow:0 8rpx 18rpx rgba(37,99,235,.22); }
.preplan-due-submit[disabled] { opacity:1; }
.preplan-mini-dialog { width:calc(100vw - 80rpx); max-width:640rpx; border-radius:18rpx; background:#fff; overflow:hidden; box-shadow:0 28rpx 80rpx rgba(15,23,42,.28); }
.preplan-mini-head { padding:22rpx 24rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:20rpx; }
.preplan-mini-head view { display:grid; gap:6rpx; }
.preplan-mini-head text:first-child { color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.25; }
.preplan-mini-head text:last-child { color:#64748b; font-size:22rpx; line-height:1.3; }
.preplan-mini-head button { width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.preplan-mini-body { padding:22rpx 24rpx; display:grid; gap:16rpx; }
.preplan-mini-field { display:grid; gap:10rpx; }
.preplan-mini-field text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.preplan-mini-field text:last-child { color:#64748b; font-size:20rpx; line-height:1.45; }
.preplan-mini-footer { padding:16rpx 24rpx; border-top:1rpx solid #e2e8f0; display:flex; justify-content:flex-end; gap:12rpx; }
.preplan-mini-footer button { height:48rpx; min-height:48rpx; margin:0; padding:0 22rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#334155; font-size:22rpx; font-weight:900; line-height:48rpx; }
.preplan-mini-footer button.active { border-color:#2563eb; background:#2563eb; color:#fff; }
.preplan-skip-group { margin-bottom:12rpx; }
.preplan-skip-group + .preplan-skip-group { margin-top:12rpx; }
.preplan-skip-summary { min-height:56rpx; padding:0 14rpx; border-radius:10rpx; background:#eef3f8; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.preplan-skip-summary > text { flex:1; min-width:0; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-skip-summary > view { flex:0 0 auto; display:flex; align-items:center; gap:8rpx; color:#64748b; }
.preplan-skip-summary > view text { color:#64748b; font-size:21rpx; }
.preplan-skip-list { margin-top:8rpx; display:grid; gap:8rpx; }
.preplan-skip-row { padding:14rpx 16rpx; border-radius:10rpx; background:#f8fafc; }
.preplan-skip-row + .preplan-skip-row { margin-top:8rpx; }
.preplan-skip-row text { color:#0f172a; font-size:21rpx; font-weight:800; line-height:1.35; word-break:break-word; }
.urgent-order-dialog { width:calc(100vw - 64rpx); max-width:1720rpx; height:86vh; max-height:1560rpx; border-radius:20rpx; background:#fff; box-shadow:0 28rpx 90rpx rgba(15,23,42,.28); display:flex; flex-direction:column; overflow:hidden; }
.urgent-order-head { flex:0 0 auto; padding:28rpx 32rpx 20rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:flex-start; justify-content:space-between; gap:20rpx; box-sizing:border-box; }
.urgent-order-head > view { flex:1; min-width:0; display:grid; gap:6rpx; }
.urgent-order-title { color:#0f172a; font-size:32rpx; line-height:1.25; font-weight:900; }
.urgent-order-subtitle { color:#64748b; font-size:21rpx; line-height:1.4; }
.urgent-order-close { flex:0 0 auto; width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.urgent-order-body { flex:1; min-height:0; height:100%; padding:22rpx 32rpx 28rpx; box-sizing:border-box; background:#fff; }
.urgent-form-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:18rpx 22rpx; }
.urgent-field { min-width:0; display:grid; gap:8rpx; }
.urgent-field > text,.urgent-section-label,.urgent-reason > text { color:#334155; font-size:21rpx; line-height:1.3; font-weight:900; }
.urgent-field.required > text::before,.urgent-section-label.required::before,.urgent-reason.required > text::before { content:"*"; margin-right:5rpx; color:#ef4444; }
.urgent-field input,.urgent-picker,.urgent-size-grid input,.urgent-route-row input,.urgent-reason textarea { border:1rpx solid #d6e0eb; border-radius:8rpx; background:#fff; color:#0f172a; box-sizing:border-box; }
.urgent-field input,.urgent-picker { width:100%; height:62rpx; min-height:62rpx; padding:0 16rpx; font-size:22rpx; }
.urgent-picker { display:flex; align-items:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.urgent-date-picker { gap:10rpx; }
.urgent-date-picker.placeholder text { color:#94a3b8; }
.urgent-date-picker text { min-width:0; color:#0f172a; font-size:22rpx; font-weight:400; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.urgent-field-wide { grid-column:1 / -1; }
.urgent-size-section { margin-top:18rpx; display:grid; gap:8rpx; }
.urgent-size-grid { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:16rpx; }
.urgent-size-grid input { width:100%; height:62rpx; min-height:62rpx; padding:0 14rpx; text-align:center; font-size:22rpx; }
.urgent-route-section { margin-top:24rpx; }
.urgent-route-head { display:flex; align-items:flex-end; justify-content:space-between; gap:18rpx; }
.urgent-route-head > view:first-child { min-width:0; display:grid; gap:6rpx; }
.urgent-route-help { color:#94a3b8; font-size:19rpx; line-height:1.35; }
.urgent-route-actions { flex:0 0 auto; display:flex; gap:10rpx; }
.urgent-route-actions button { height:48rpx; min-height:48rpx; margin:0; padding:0 18rpx; border:1rpx solid #d6e0eb; border-radius:8rpx; background:#fff; color:#334155; font-size:20rpx; line-height:48rpx; font-weight:800; }
.urgent-route-actions button.primary { border-color:#93c5fd; background:#eff6ff; color:#1677ff; }
.urgent-route-row { min-width:0; margin-top:10rpx; padding:10rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; display:grid; grid-template-columns:42rpx minmax(180rpx, 1.3fr) 120rpx minmax(150rpx, 1fr) minmax(120rpx, .8fr) 62rpx; gap:10rpx; align-items:center; box-sizing:border-box; }
.urgent-route-index { color:#64748b; font-size:20rpx; }
.urgent-process-picker,.urgent-route-row input { width:100%; height:54rpx; min-height:54rpx; padding:0 14rpx; border:1rpx solid #d6e0eb; border-radius:8rpx; background:#fff; color:#334155; font-size:20rpx; box-sizing:border-box; }
.urgent-process-picker { display:flex; align-items:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.urgent-route-delete { color:#ef4444; font-size:20rpx; font-weight:800; text-align:center; }
.urgent-reason { margin-top:20rpx; display:grid; gap:9rpx; }
.urgent-reason textarea { width:100%; min-height:126rpx; padding:14rpx 16rpx; font-size:21rpx; line-height:1.45; }
.urgent-order-foot { flex:0 0 auto; padding:18rpx 32rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; background:#fff; display:flex; justify-content:flex-end; gap:12rpx; box-sizing:border-box; }
.urgent-order-foot button { height:58rpx; min-height:58rpx; margin:0; padding:0 24rpx; border:1rpx solid #d6e0eb; border-radius:8rpx; background:#fff; color:#334155; font-size:21rpx; line-height:58rpx; font-weight:900; }
.urgent-order-foot button.primary { border-color:#1677ff; background:#1677ff; color:#fff; }
.urgent-order-foot button[disabled] { opacity:.55; }
.award-dialog { width:100vw; max-height:82vh; border-radius:24rpx 24rpx 0 0; background:#fff; box-shadow:0 -24rpx 70rpx rgba(15,23,42,.24); display:flex; flex-direction:column; overflow:hidden; }
.award-dialog-head { flex:0 0 auto; padding:24rpx 28rpx 18rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:flex-start; justify-content:space-between; gap:18rpx; }
.award-dialog-head > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.award-dialog-kicker { color:#15803d; font-size:21rpx; line-height:1.25; font-weight:900; }
.award-dialog-title { color:#0f172a; font-size:34rpx; line-height:1.25; font-weight:900; }
.award-dialog-close { flex:0 0 auto; width:62rpx; height:62rpx; min-height:62rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.award-dialog-body { flex:1; min-height:0; padding:22rpx 28rpx; overflow:auto; box-sizing:border-box; }
.award-summary { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; }
.award-summary view { min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:grid; gap:5rpx; box-sizing:border-box; }
.award-summary text:first-child { color:#64748b; font-size:20rpx; line-height:1.25; }
.award-summary text:last-child { color:#0f172a; font-size:23rpx; line-height:1.3; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.award-flow-card { margin-top:16rpx; padding:18rpx; border:1rpx solid #fed7aa; border-radius:14rpx; background:#fff7ed; display:grid; gap:6rpx; }
.award-flow-card text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.award-flow-card text:last-child { color:#9a3412; font-size:21rpx; line-height:1.4; }
.award-note { margin-top:18rpx; display:grid; gap:10rpx; }
.award-note text { color:#334155; font-size:22rpx; font-weight:900; }
.award-note textarea { width:100%; min-height:130rpx; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; color:#0f172a; font-size:23rpx; line-height:1.45; box-sizing:border-box; }
.award-dialog-foot { flex:0 0 auto; padding:18rpx 28rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; background:#fff; display:grid; grid-template-columns:1fr 1.35fr; gap:14rpx; box-sizing:border-box; }
.award-dialog-foot button { height:68rpx; min-height:68rpx; margin:0; border-radius:12rpx; font-size:24rpx; line-height:68rpx; font-weight:900; }
.award-cancel { border:1rpx solid #fecaca; background:#fff; color:#dc2626; }
.award-submit { border:0; background:#2f7a68; color:#fff; }
.award-submit[disabled],.award-cancel[disabled] { opacity:.55; }
.typing-bubble { min-width:104rpx; }
.typing-dots { height:18rpx; display:flex; align-items:center; gap:8rpx; }
.typing-dots view { width:10rpx; height:10rpx; border-radius:50%; background:#94a3b8; animation:typingPulse 1.2s ease-in-out infinite; }
.typing-dots view:nth-child(2) { animation-delay:.16s; }
.typing-dots view:nth-child(3) { animation-delay:.32s; }
@keyframes typingPulse { 0%,80%,100% { opacity:.35; transform:translateY(0); } 40% { opacity:1; transform:translateY(-5rpx); } }
.bottom-anchor { height:24rpx; }
.input-bar { position:fixed; left:0; right:0; bottom:0; z-index:40; padding:14rpx 20rpx calc(14rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; box-shadow:0 -8rpx 24rpx rgba(15,23,42,.06); }
.history-composer { width:100%; padding:14rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:22rpx; background:#fff; box-shadow:0 8rpx 22rpx rgba(15,23,42,.05); box-sizing:border-box; display:grid; gap:12rpx; }
.input-quick-actions { gap:10rpx; }
.input-quick-actions .quick-action-btn { height:50rpx; min-height:50rpx; padding:0 16rpx; font-size:20rpx; box-shadow:none; }
.message-input { width:100%; min-height:52rpx; max-height:150rpx; padding:0; border:0; background:transparent; font-size:25rpx; line-height:1.45; color:#334155; box-sizing:border-box; }
.session-drawer { width:560rpx; max-width:82vw; height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.drawer-head { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.drawer-title { font-size:30rpx; font-weight:900; color:#0f172a; }
.drawer-nav { flex:0 0 auto; padding:18rpx 0; border-bottom:1rpx solid #e2e8f0; }
.drawer-link { width:100%; height:72rpx; min-height:72rpx; margin:0 0 10rpx; padding:0 18rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:flex-start; }
.drawer-link.active { background:#dde7f3; }
.drawer-link text { margin-left:12rpx; font-size:25rpx; font-weight:800; color:#334155; }
.drawer-section { flex:1; min-height:0; padding:0 0 calc(36rpx + env(safe-area-inset-bottom)); overflow:auto; box-sizing:border-box; }
.drawer-section-title { position:sticky; top:0; z-index:20; min-height:68rpx; display:flex; align-items:center; justify-content:space-between; padding:10rpx 8rpx 10rpx 14rpx; background:#f8fafc; box-shadow:0 1rpx 0 #e2e8f0; box-sizing:border-box; }
.drawer-section-title-copy { min-width:0; display:flex; align-items:center; }
.drawer-section-title-copy text { margin-left:10rpx; color:#64748b; font-size:24rpx; font-weight:900; }
.history-refresh { flex:0 0 auto; width:52rpx; height:52rpx; min-height:52rpx; margin:0; padding:0; border:0; border-radius:50%; background:transparent; display:flex; align-items:center; justify-content:center; }
.history-refresh:active { background:#eaf2ff; }.history-refresh[disabled] { opacity:.55; }
.history-refresh-icon { animation:historyRefreshSpin .8s linear infinite; }
@keyframes historyRefreshSpin { to { transform:rotate(360deg); } }
.session-empty { padding:24rpx 14rpx; color:#94a3b8; font-size:23rpx; }
.session-group { margin-bottom:18rpx; overflow:visible; }
.session-group-title { display:block; padding:8rpx 14rpx 10rpx; color:#94a3b8; font-size:21rpx; line-height:1.35; }
.session-item { position:relative; min-height:72rpx; padding:12rpx 8rpx 12rpx 18rpx; border-radius:14rpx; display:flex; align-items:center; gap:8rpx; background:transparent; overflow:visible; }
.session-item.active { background:#eaf2ff; }
.session-item.pinned { background:#f8fbff; }
.session-item.archived { opacity:.72; }
.session-item-main { flex:1; min-width:0; }
.session-title-row { display:flex; align-items:center; gap:8rpx; min-width:0; }
.session-pin-mark { flex:0 0 auto; height:28rpx; padding:0 8rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:17rpx; line-height:26rpx; font-weight:900; box-sizing:border-box; }
.session-title { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.session-title-row .session-title { flex:1; min-width:0; }
.session-time { display:block; margin-top:4rpx; color:#94a3b8; font-size:21rpx; }
.session-action-wrap { position:relative; flex:0 0 auto; width:54rpx; height:54rpx; display:flex; align-items:center; justify-content:center; }
.session-more { width:48rpx; height:48rpx; min-height:48rpx; margin:0; padding:0; border:0; border-radius:50%; background:transparent; display:flex; align-items:center; justify-content:center; }
.session-more::after,.session-menu button::after { display:none; }
.session-more:active { background:#e2e8f0; }
.session-menu { position:absolute; top:52rpx; right:0; z-index:30; width:178rpx; padding:8rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 16rpx 42rpx rgba(15,23,42,.16); box-sizing:border-box; }
.session-menu button { width:100%; height:58rpx; min-height:58rpx; margin:0; padding:0 12rpx; border:0; border-radius:10rpx; background:transparent; display:flex; align-items:center; justify-content:flex-start; gap:10rpx; color:#334155; font-size:23rpx; line-height:58rpx; font-weight:800; box-sizing:border-box; }
.session-menu button:active { background:#f1f5f9; }
.session-menu button text { color:#334155; font-size:23rpx; font-weight:800; }
.session-menu button.danger text { color:#dc2626; }
.planner-tools-popover { width:calc(100vw - 32rpx); max-width:720rpx; max-height:76vh; margin:0; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; box-shadow:0 24rpx 64rpx rgba(15,23,42,.24); display:flex; flex-direction:column; overflow:hidden; }
.planner-tools-head { flex:0 0 auto; min-height:68rpx; padding:0 16rpx 0 20rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.planner-tools-head > view { flex:1; min-width:0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.planner-tools-head text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.planner-tools-head text:last-child { color:#64748b; font-size:20rpx; }
.planner-tools-head button { flex:0 0 auto; width:48rpx; height:48rpx; min-height:48rpx; margin:0 0 0 10rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.planner-tools-scroll { flex:1; min-height:0; max-height:calc(76vh - 68rpx); padding:12rpx 14rpx 18rpx; box-sizing:border-box; }
.planner-tools-grid { display:block; }
.planner-tool-group { margin-bottom:14rpx; }
.planner-tool-group:last-child { margin-bottom:0; }
.planner-tool-group-title { display:block; padding:2rpx 2rpx 9rpx; color:#64748b; font-size:20rpx; font-weight:800; }
.planner-tool-item { width:100%; min-height:62rpx; margin:0 0 8rpx; padding:9rpx 12rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; display:flex; align-items:center; gap:10rpx; text-align:left; box-sizing:border-box; }
.planner-tool-item:active { border-color:#93c5fd; background:#eff6ff; }
.planner-tool-icon { flex:0 0 auto; width:42rpx; height:42rpx; border-radius:9rpx; background:#e7f3ef; display:flex; align-items:center; justify-content:center; }
.planner-tool-item > view:last-child { flex:1; min-width:0; display:grid; gap:2rpx; }
.planner-tool-item text:first-child { color:#0f172a; font-size:21rpx; line-height:1.25; font-weight:900; }
.planner-tool-item text:last-child { color:#64748b; font-size:18rpx; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.machine-schedule-dialog { width:min(92vw, 1760rpx); height:86vh; max-height:86vh; border-radius:16rpx; background:#fff; box-shadow:0 28rpx 80rpx rgba(15,23,42,.24); display:flex; flex-direction:column; overflow:hidden; }
.machine-schedule-head { flex:0 0 auto; height:72rpx; padding:0 20rpx 0 28rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.machine-schedule-head text { color:#0f172a; font-size:27rpx; font-weight:900; }
.machine-schedule-head button { width:50rpx; height:50rpx; min-height:50rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.machine-schedule-toolbar { flex:0 0 auto; min-height:72rpx; padding:12rpx 20rpx; border-bottom:1rpx solid #dbe4ef; background:#f8fafc; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.machine-back-btn { flex:0 0 auto; height:44rpx; min-height:44rpx; margin:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#0f172a; font-size:19rpx; line-height:44rpx; font-weight:900; }
.machine-search { flex:1 1 330rpx; min-width:240rpx; height:48rpx; padding:0 13rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; display:flex; align-items:center; gap:8rpx; box-sizing:border-box; }
.machine-search input { flex:1; min-width:0; height:44rpx; color:#0f172a; font-size:20rpx; }
.machine-search-btn { flex:0 0 auto; height:48rpx; min-height:48rpx; margin:0; padding:0 16rpx; border:1rpx solid #bfdbfe; border-radius:9rpx; background:#eff6ff; color:#1d4ed8; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:20rpx; line-height:48rpx; font-weight:900; box-sizing:border-box; }
.machine-search-btn[disabled] { opacity:.55; }
.machine-scale-tabs { flex:0 0 auto; height:48rpx; padding:3rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; display:flex; box-sizing:border-box; }
.machine-scale-tabs button { height:40rpx; min-height:40rpx; margin:0; padding:0 12rpx; border:0; border-radius:7rpx; background:transparent; color:#475569; font-size:19rpx; line-height:40rpx; }
.machine-scale-tabs button.active { background:#2f7a68; color:#fff; }
.machine-date-picker { flex:0 0 170rpx; width:170rpx; }
.machine-date-input { width:100%; height:48rpx; padding:0 10rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; color:#334155; font-size:19rpx; line-height:48rpx; box-sizing:border-box; }
.machine-date-separator { color:#94a3b8; font-size:19rpx; }
.machine-load-chip { flex:0 0 auto; height:42rpx; padding:0 12rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#fff; display:flex; align-items:center; gap:4rpx; color:#334155; font-size:18rpx; line-height:42rpx; }
.machine-load-chip .ok { color:#16a34a; font-weight:900; }
.machine-load-chip .high { color:#dc2626; font-weight:900; }
.machine-context-chip { flex:0 1 300rpx; min-width:0; height:42rpx; min-height:42rpx; margin:0; padding:0 10rpx 0 12rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; display:flex; align-items:center; gap:5rpx; color:#2563eb; font-size:18rpx; line-height:42rpx; box-sizing:border-box; }
.machine-context-chip::after { display:none; }
.machine-context-chip text:first-child { flex:0 0 auto; font-weight:900; }
.machine-context-chip text:nth-child(2) { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:800; text-align:left; }
.readonly-chip { flex:0 0 auto; height:42rpx; padding:0 13rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#475569; font-size:19rpx; line-height:42rpx; }
.machine-reload { flex:0 0 auto; height:46rpx; min-height:46rpx; margin:0; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; display:flex; align-items:center; gap:6rpx; color:#334155; font-size:19rpx; line-height:46rpx; }
.machine-pager { flex:0 0 auto; height:46rpx; display:flex; align-items:center; gap:5rpx; }
.machine-pager button { width:38rpx; height:38rpx; min-height:38rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; display:flex; align-items:center; justify-content:center; }
.machine-pager button[disabled] { opacity:.42; background:#f8fafc; }
.machine-pager > text { min-width:36rpx; height:38rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:18rpx; line-height:36rpx; text-align:center; font-weight:900; box-sizing:border-box; }
.machine-pager picker view { height:38rpx; min-width:94rpx; padding:0 8rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#334155; font-size:17rpx; line-height:36rpx; text-align:center; box-sizing:border-box; }
.machine-schedule-body { flex:1; min-height:0; display:grid; grid-template-columns:390rpx minmax(0, 1fr); background:#fff; }
.machine-task-panel { min-width:0; min-height:0; border-right:1rpx solid #dbe4ef; display:flex; flex-direction:column; }
.machine-panel-title { flex:0 0 auto; height:54rpx; padding:0 16rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:8rpx; }
.machine-panel-title > text { color:#0f172a; font-size:21rpx; font-weight:900; }
.machine-panel-title > view { display:flex; align-items:center; gap:8rpx; }
.machine-panel-title > view text { color:#2563eb; font-size:19rpx; font-weight:800; }
.machine-panel-title button { height:36rpx; min-height:36rpx; margin:0; padding:0 8rpx; border:0; border-radius:7rpx; background:transparent; color:#0f172a; font-size:18rpx; line-height:36rpx; }
.machine-list-scroll { flex:1; min-height:0; height:100%; padding:12rpx; box-sizing:border-box; }
.machine-empty { min-height:300rpx; padding:30rpx; color:#64748b; font-size:21rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12rpx; text-align:center; }
.machine-empty.error { color:#dc2626; }
.machine-empty button { height:44rpx; min-height:44rpx; margin:0; padding:0 18rpx; border:1rpx solid #fecaca; border-radius:8rpx; background:#fff; color:#dc2626; font-size:19rpx; line-height:44rpx; }
.machine-list-group { margin-bottom:10rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; overflow:hidden; }
.machine-list-group-head { min-height:50rpx; padding:0 12rpx; background:#f1f5f9; display:grid; grid-template-columns:auto minmax(0, 1fr) auto auto; align-items:center; gap:8rpx; }
.machine-expand-symbol { width:24rpx; height:24rpx; display:flex; align-items:center; justify-content:center; color:#64748b; font-size:18rpx; line-height:24rpx; font-weight:900; }
.machine-expand-symbol.ghost { visibility:hidden; }
.machine-group-name { color:#0f172a; font-size:20rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.machine-status-chip { min-width:54rpx; padding:2rpx 8rpx; border:1rpx solid #b7eb8f; border-radius:7rpx; background:#f6ffed; color:#389e0d; font-size:17rpx; line-height:24rpx; text-align:center; font-weight:900; box-sizing:border-box; }
.machine-status-chip.blocked { border-color:#ffccc7; background:#fff1f0; color:#ff4d4f; }
.machine-group-count { color:#64748b; font-size:18rpx; white-space:nowrap; }
.machine-task-list { padding:8rpx; display:grid; gap:6rpx; }
.machine-task-row { padding:9rpx 10rpx; border:1rpx solid #e2e8f0; border-radius:8rpx; background:#fff; display:grid; gap:4rpx; }
.machine-task-row.active { border-color:#2563eb; background:#eff6ff; box-shadow:0 0 0 2rpx rgba(37,99,235,.12); }
.machine-task-row > view { min-width:0; display:flex; align-items:center; gap:8rpx; color:#64748b; font-size:17rpx; line-height:1.28; }
.machine-task-row > view:first-child text:first-child { flex:1; min-width:0; color:#0f172a; font-size:19rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.machine-task-row > view:first-child text:last-child { flex:0 0 auto; max-width:120rpx; padding:1rpx 7rpx; border-radius:6rpx; background:#eff6ff; color:#2563eb; font-size:16rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.machine-task-row > view:not(:first-child) text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.machine-task-row > text { color:#2563eb; font-size:17rpx; font-weight:800; }
.machine-timeline-scroll { min-width:0; min-height:0; width:100%; height:100%; background:#fff; }
.machine-timeline { min-height:100%; padding-bottom:18rpx; box-sizing:border-box; }
.machine-timeline-header { position:sticky; top:0; z-index:3; height:54rpx; display:grid; grid-template-columns:150rpx minmax(680rpx, 1fr); border-bottom:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; }
.machine-timeline-label-head { position:sticky; left:0; z-index:12; border-right:1rpx solid #dbe4ef; background:#f8fafc; box-shadow:8rpx 0 12rpx rgba(255,255,255,.96); }
.machine-timeline-header-track { position:relative; min-width:0; height:54rpx; overflow:hidden; }
.machine-time-tick { position:absolute; top:0; bottom:0; min-width:108rpx; padding:0 8rpx; border-left:1rpx solid #e2e8f0; color:#64748b; font-size:17rpx; line-height:54rpx; text-align:center; box-sizing:border-box; }
.machine-time-tick text { display:block; width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.machine-time-tick.day-start { border-left:2rpx solid #94a3b8; color:#334155; font-weight:900; }
.machine-timeline-empty { min-height:420rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:22rpx; }
.machine-timeline-row { height:68rpx; min-height:68rpx; border-bottom:1rpx solid #e2e8f0; display:grid; grid-template-columns:150rpx minmax(680rpx, 1fr); align-items:stretch; }
.machine-timeline-row.machine-row { height:48rpx; min-height:48rpx; background:#f8fafc; }
.machine-timeline-row > text { position:sticky; left:0; z-index:10; width:100%; min-width:0; padding:0 14rpx; border-right:1rpx solid #e2e8f0; background:#fff; display:block; color:#334155; font-size:19rpx; font-weight:800; line-height:68rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; box-shadow:8rpx 0 12rpx rgba(255,255,255,.96); }
.machine-timeline-row.machine-row > text { z-index:11; background:#f8fafc; }
.machine-timeline-row.machine-row > text { line-height:48rpx; }
.machine-timeline-row > text.task-label { color:#64748b; font-size:17rpx; font-weight:700; }
.machine-timeline-track { position:relative; height:68rpx; min-height:68rpx; overflow:hidden; }
.machine-row .machine-timeline-track { height:48rpx; min-height:48rpx; }
.machine-time-grid { position:absolute; top:0; bottom:0; border-left:1rpx solid rgba(226,232,240,.9); pointer-events:none; }
.machine-time-grid.day-start { border-left:2rpx solid rgba(148,163,184,.75); }
.machine-now-line { position:absolute; top:0; bottom:0; width:0; border-left:3rpx solid #2563eb; transform:translateX(-1rpx); z-index:5; pointer-events:none; box-shadow:0 0 0 1rpx rgba(37,99,235,.12); }
.machine-now-line.header { z-index:8; }
.machine-now-line.header::before { content:''; position:absolute; top:6rpx; left:-7rpx; width:12rpx; height:12rpx; border-radius:50%; background:#2563eb; box-shadow:0 0 0 4rpx rgba(37,99,235,.14); }
.machine-bar-time-label { position:absolute; top:4rpx; transform:none; max-width:180rpx; margin-left:8rpx; padding:0 6rpx; border-radius:5rpx; background:rgba(255,255,255,.92); color:#334155; font-size:15rpx; line-height:20rpx; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; z-index:3; pointer-events:none; }
.machine-timeline-bar { position:absolute; top:22rpx; height:24rpx; min-width:14rpx; margin-left:2rpx; padding:0 8rpx; border:1rpx solid #1677ff; border-radius:7rpx; background:#1677ff; color:#fff; opacity:.9; font-size:15rpx; line-height:24rpx; text-align:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; z-index:2; }
.machine-timeline-bar.past { border-color:#e5e7eb; border-right:0; border-radius:7rpx 0 0 7rpx; background:#f3f4f6; color:#9ca3af; opacity:.7; box-shadow:none; }
.machine-timeline-bar.current-slice { border-radius:0 7rpx 7rpx 0; }
.machine-timeline-bar.active { color:#fff; opacity:1; box-shadow:0 0 0 4rpx rgba(15,23,42,.08); z-index:4; }
.machine-timeline-bar.active.past { border-color:#e5e7eb; background:#f3f4f6; color:#9ca3af; opacity:.7; }
.machine-timeline-bar.summary { top:17rpx; height:16rpx; min-width:8rpx; padding:0; border-radius:5rpx; line-height:16rpx; opacity:.78; }
.machine-timeline-bar.summary.current-slice { border-radius:0 5rpx 5rpx 0; }
.machine-timeline-bar.summary.past { border-radius:5rpx 0 0 5rpx; opacity:.58; }
.machine-timeline-bar.summary.active { opacity:1; box-shadow:0 0 0 3rpx rgba(15,23,42,.1); }
.machine-detail-dialog { width:min(88vw, 920rpx); max-height:78vh; border-radius:14rpx; background:#fff; box-shadow:0 28rpx 80rpx rgba(15,23,42,.28); display:flex; flex-direction:column; overflow:hidden; }
.machine-detail-head { flex:0 0 auto; min-height:72rpx; padding:12rpx 18rpx 12rpx 24rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.machine-detail-head > view { flex:1; min-width:0; display:grid; gap:2rpx; }
.machine-detail-head text:first-child { color:#64748b; font-size:18rpx; line-height:1.2; }
.machine-detail-head text:last-child { color:#0f172a; font-size:25rpx; line-height:1.25; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.machine-detail-head button { width:46rpx; height:46rpx; min-height:46rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.machine-detail-loading { min-height:360rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14rpx; color:#64748b; font-size:21rpx; }
.machine-detail-body { flex:1; min-height:0; max-height:calc(78vh - 72rpx); padding:16rpx 18rpx 20rpx; box-sizing:border-box; }
.machine-detail-section { margin-bottom:14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; overflow:hidden; }
.machine-detail-title { display:block; padding:12rpx 14rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; color:#0f172a; font-size:21rpx; font-weight:900; }
.machine-detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:0; }
.machine-detail-grid > view { min-height:48rpx; padding:9rpx 12rpx; border-right:1rpx solid #eef2f7; border-bottom:1rpx solid #eef2f7; display:grid; grid-template-columns:132rpx minmax(0, 1fr); gap:8rpx; align-items:center; box-sizing:border-box; }
.machine-detail-grid > view:nth-child(2n) { border-right:0; }
.machine-detail-grid text:first-child { color:#64748b; font-size:18rpx; font-weight:800; }
.machine-detail-grid text:last-child { min-width:0; color:#0f172a; font-size:19rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.machine-detail-resource-list,.machine-detail-operation-list { padding:10rpx 12rpx; display:grid; gap:8rpx; }
.machine-detail-resource,.machine-detail-operation { padding:10rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:9rpx; background:#fbfdff; display:grid; gap:5rpx; box-sizing:border-box; }
.machine-detail-resource text:first-child { color:#0f172a; font-size:20rpx; font-weight:900; }
.machine-detail-resource text:not(:first-child),.machine-detail-operation > text { color:#64748b; font-size:18rpx; line-height:1.35; }
.machine-detail-operation > view { display:flex; align-items:center; justify-content:space-between; gap:10rpx; }
.machine-detail-operation > view text:first-child { min-width:0; color:#0f172a; font-size:20rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.machine-detail-operation > view text:last-child { flex:0 0 auto; max-width:180rpx; padding:2rpx 8rpx; border-radius:6rpx; background:#eff6ff; color:#2563eb; font-size:17rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.machine-detail-empty { min-height:120rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:20rpx; }

.outsource-batch-dialog { width:min(92vw, 1560rpx); height:82vh; max-height:82vh; border-radius:14rpx; background:#fff; box-shadow:0 28rpx 80rpx rgba(15,23,42,.24); display:flex; flex-direction:column; overflow:hidden; }
.outsource-batch-head { flex:0 0 auto; min-height:72rpx; padding:12rpx 20rpx 12rpx 28rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; gap:14rpx; box-sizing:border-box; }
.outsource-batch-head > view:first-child { flex:1; min-width:0; display:grid; gap:2rpx; }
.outsource-batch-head > view:first-child text:first-child { color:#64748b; font-size:18rpx; line-height:1.2; }
.outsource-batch-head > view:first-child text:last-child { color:#0f172a; font-size:27rpx; line-height:1.2; font-weight:900; }
.outsource-batch-head-stats { flex:0 0 auto; display:flex; align-items:center; gap:8rpx; }
.outsource-batch-head-stats text { height:42rpx; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#1e3a8a; font-size:19rpx; line-height:40rpx; font-weight:900; }
.outsource-batch-head button { width:48rpx; height:48rpx; min-height:48rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.outsource-batch-toolbar { flex:0 0 auto; padding:12rpx 20rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)) auto; gap:10rpx; align-items:end; box-sizing:border-box; }
.outsource-batch-field { min-width:0; display:grid; gap:7rpx; }
.outsource-batch-field > text { color:#334155; font-size:18rpx; font-weight:900; }
.outsource-batch-tabs { height:50rpx; padding:3rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; display:grid; grid-template-columns:1fr 1fr; gap:3rpx; box-sizing:border-box; }
.outsource-batch-tabs button { height:42rpx; min-height:42rpx; margin:0; padding:0 8rpx; border:0; border-radius:6rpx; background:transparent; color:#334155; font-size:18rpx; line-height:42rpx; font-weight:800; }
.outsource-batch-tabs button.active { background:#2f7a68; color:#fff; }
.outsource-batch-select { height:50rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#0f172a; font-size:20rpx; line-height:48rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.outsource-batch-select.placeholder { color:#94a3b8; }
.outsource-batch-reload { height:50rpx; min-height:50rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:6rpx; color:#334155; font-size:18rpx; line-height:50rpx; }
.outsource-batch-preview { flex:0 0 auto; padding:10rpx 20rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; display:grid; grid-template-columns:auto minmax(0, 1fr); gap:14rpx; color:#64748b; font-size:18rpx; line-height:1.35; }
.outsource-batch-preview text:first-child { color:#0f172a; font-weight:900; white-space:nowrap; }
.outsource-batch-notice { flex:0 0 auto; margin:10rpx 20rpx 0; padding:9rpx 14rpx; border-radius:8rpx; font-size:19rpx; line-height:1.35; font-weight:800; }
.outsource-batch-notice.error { border:1rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.outsource-batch-tree-panel { flex:1; min-height:0; margin:10rpx 20rpx 0; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:flex; flex-direction:column; overflow:hidden; }
.outsource-batch-tree-title { flex:0 0 auto; height:54rpx; padding:0 16rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.outsource-batch-tree-title > text { color:#0f172a; font-size:21rpx; font-weight:900; }
.outsource-batch-tree-title > view { display:flex; align-items:center; gap:8rpx; }
.outsource-batch-tree-title button { height:36rpx; min-height:36rpx; margin:0; padding:0 12rpx; border:1rpx solid #bfdbfe; border-radius:7rpx; background:#fff; color:#2563eb; font-size:18rpx; line-height:34rpx; font-weight:800; }
.outsource-batch-tree-scroll { flex:1; min-height:0; height:100%; padding:10rpx 12rpx 14rpx; box-sizing:border-box; }
.outsource-batch-empty { min-height:320rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:22rpx; }
.outsource-batch-node { min-height:52rpx; margin-bottom:6rpx; border:1rpx solid #e2e8f0; border-radius:9rpx; background:#fff; display:grid; grid-template-columns:34rpx 34rpx minmax(0, 1fr); align-items:center; gap:7rpx; box-sizing:border-box; }
.outsource-batch-node.level-5 { background:#fbfdff; }
.outsource-batch-node.active { border-color:#2563eb; background:#eff6ff; }
.outsource-batch-node.disabled { opacity:.62; }
.outsource-batch-expand,.outsource-batch-check { width:30rpx; height:30rpx; min-height:30rpx; margin:0; padding:0; border:0; border-radius:7rpx; background:transparent; display:flex; align-items:center; justify-content:center; }
.outsource-batch-expand.ghost,.outsource-batch-check.ghost { opacity:0; pointer-events:none; }
.outsource-batch-check { border:1rpx solid #94a3b8; background:#fff; }
.outsource-batch-node.active .outsource-batch-check { border-color:#2563eb; background:#2563eb; }
.outsource-batch-copy { min-width:0; padding:8rpx 10rpx 8rpx 0; display:grid; gap:4rpx; }
.outsource-batch-copy > view { min-width:0; display:flex; align-items:center; gap:7rpx; }
.outsource-batch-copy > view:first-child text:last-child { min-width:0; color:#0f172a; font-size:20rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.outsource-batch-copy > view:last-child text { max-width:210rpx; padding:2rpx 7rpx; border-radius:6rpx; background:#f1f5f9; color:#64748b; font-size:16rpx; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.outsource-batch-tag { flex:0 0 auto; height:30rpx; padding:0 9rpx; border-radius:999rpx; background:#eaf2ff; color:#2563eb; font-size:17rpx; line-height:30rpx; font-weight:900; }
.outsource-batch-tag.part { background:#ecfdf5; color:#2f7a68; }
.outsource-batch-tag.operation { background:#f3e8ff; color:#7c3aed; }
.outsource-batch-submit-panel { flex:0 0 auto; padding:12rpx 20rpx; border-top:1rpx solid #e2e8f0; background:#f8fafc; display:grid; grid-template-columns:minmax(0, .55fr) minmax(0, 1.65fr); gap:12rpx; box-sizing:border-box; }
.outsource-batch-submit-panel input { height:50rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#0f172a; font-size:20rpx; box-sizing:border-box; }
.outsource-batch-foot { flex:0 0 auto; padding:12rpx 20rpx calc(12rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; background:#fff; display:grid; grid-template-columns:120rpx minmax(0, 1fr); gap:10rpx; align-items:center; box-sizing:border-box; }
.outsource-batch-foot button { height:52rpx; min-height:52rpx; margin:0; padding:0 14rpx; border-radius:8rpx; font-size:20rpx; line-height:52rpx; font-weight:900; }
.outsource-batch-cancel { border:1rpx solid #dbe4ef; background:#f8fafc; color:#0f172a; }
.outsource-batch-submit { border:0; background:#2f7a68; color:#fff; }
.outsource-batch-submit[disabled] { background:#cbd5e1; color:#fff; }

.capacity-reserve-dialog { width:min(88vw, 980rpx); height:70vh; max-height:70vh; border-radius:14rpx; background:#fff; box-shadow:0 28rpx 80rpx rgba(15,23,42,.24); display:flex; flex-direction:column; overflow:hidden; }
.capacity-reserve-head { flex:0 0 auto; min-height:82rpx; padding:14rpx 22rpx 14rpx 30rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.capacity-reserve-head > view { display:grid; gap:2rpx; }
.capacity-reserve-head text:first-child { color:#64748b; font-size:21rpx; line-height:1.2; }
.capacity-reserve-head text:last-child { color:#0f172a; font-size:32rpx; line-height:1.2; font-weight:900; }
.capacity-reserve-head button { width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.capacity-reserve-control { flex:0 0 auto; margin:18rpx 30rpx 14rpx; padding:20rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:grid; grid-template-columns:220rpx minmax(0, 1fr); align-items:center; gap:22rpx; box-sizing:border-box; }
.capacity-reserve-summary { min-width:0; padding:18rpx; border-radius:10rpx; background:#fff; display:grid; align-content:center; gap:8rpx; box-sizing:border-box; }
.capacity-reserve-summary text:first-child { color:#64748b; font-size:23rpx; line-height:1.2; font-weight:800; }
.capacity-reserve-summary text:nth-child(2) { color:#0f172a; font-size:56rpx; line-height:1.05; font-weight:900; }
.capacity-reserve-summary text:last-child { color:#64748b; font-size:21rpx; line-height:1.35; }
.capacity-reserve-slider { min-width:0; padding:10rpx 0 2rpx; display:grid; gap:18rpx; box-sizing:border-box; }
.capacity-reserve-slider-top { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.capacity-reserve-slider-top text:first-child { color:#334155; font-size:24rpx; font-weight:900; }
.capacity-reserve-slider-top text:last-child { color:#2f7a68; font-size:22rpx; font-weight:900; }
.capacity-reserve-slider slider { width:100%; margin:0; padding:12rpx 0; }
.capacity-reserve-stats { flex:0 0 auto; padding:0 30rpx 18rpx; display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:12rpx; box-sizing:border-box; }
.capacity-reserve-stats view { min-width:0; padding:16rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; display:grid; gap:5rpx; box-sizing:border-box; }
.capacity-reserve-stats text:first-child { color:#0f172a; font-size:34rpx; line-height:1.1; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.capacity-reserve-stats text:last-child { color:#64748b; font-size:21rpx; line-height:1.2; font-weight:800; }
.capacity-reserve-alert { flex:0 0 auto; margin:0 30rpx 12rpx; padding:12rpx 16rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; line-height:1.35; font-weight:800; white-space:normal; word-break:break-word; overflow:visible; }
.capacity-reserve-alert.error { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.capacity-reserve-body { flex:1 1 auto; min-height:0; height:0; padding:0 30rpx 20rpx; box-sizing:border-box; overflow:hidden; }
.capacity-reserve-lists { min-height:100%; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:16rpx; }
.capacity-reserve-list { min-width:0; min-height:0; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; overflow:hidden; }
.capacity-reserve-list > view:first-child { height:62rpx; padding:0 16rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:10rpx; box-sizing:border-box; }
.capacity-reserve-list > view:first-child text:first-child { min-width:0; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.capacity-reserve-list > view:first-child text:last-child { flex:0 0 auto; color:#64748b; font-size:20rpx; }
.capacity-reserve-device-wrap { padding:8rpx 12rpx 12rpx; display:grid; gap:0; box-sizing:border-box; }
.capacity-reserve-device { min-height:52rpx; border-bottom:1rpx solid #e2e8f0; display:grid; grid-template-columns:1.1fr 1.2fr .9fr; align-items:center; gap:10rpx; }
.capacity-reserve-device:last-child { border-bottom:0; }
.capacity-reserve-device text { min-width:0; color:#334155; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.capacity-reserve-device text:first-child { color:#0f172a; font-weight:800; }
.capacity-reserve-empty { min-height:260rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; text-align:center; }
.capacity-reserve-foot { flex:0 0 auto; padding:16rpx 30rpx calc(16rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; background:#fff; display:flex; align-items:center; justify-content:flex-end; gap:14rpx; box-sizing:border-box; }
.capacity-reserve-foot button { height:62rpx; min-height:62rpx; margin:0; padding:0 30rpx; border-radius:10rpx; font-size:25rpx; line-height:60rpx; font-weight:900; }
.capacity-reserve-foot button:first-child { border:1rpx solid #dbe4ef; background:#f8fafc; color:#0f172a; }
.capacity-reserve-foot button:last-child { border:0; background:#2f5ea8; color:#fff; }
.capacity-reserve-foot button[disabled] { background:#cbd5e1; color:#fff; }

.exception-report-dialog { width:min(92vw, 1660rpx); height:82vh; max-height:82vh; border-radius:14rpx; background:#fff; box-shadow:0 28rpx 80rpx rgba(15,23,42,.24); display:flex; flex-direction:column; overflow:hidden; }
.exception-report-head { flex:0 0 auto; min-height:78rpx; padding:13rpx 22rpx 13rpx 28rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.exception-report-head > view { display:grid; gap:2rpx; }
.exception-report-head text:first-child { color:#64748b; font-size:20rpx; line-height:1.2; }
.exception-report-head text:last-child { color:#0f172a; font-size:30rpx; line-height:1.2; font-weight:900; }
.exception-report-head button { width:52rpx; height:52rpx; min-height:52rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.exception-report-alert { flex:0 0 auto; margin:10rpx 28rpx 0; padding:10rpx 14rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; line-height:1.35; font-weight:800; }
.exception-report-alert.error { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.exception-report-body { flex:1; min-height:0; height:100%; padding:14rpx 28rpx 20rpx; background:#f8fafc; box-sizing:border-box; }
.exception-report-section { margin-bottom:14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; overflow:hidden; }
.exception-report-section-title { height:54rpx; padding:0 16rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; display:flex; align-items:center; box-sizing:border-box; }
.exception-report-section-title text { color:#0f172a; font-size:22rpx; font-weight:900; }
.exception-report-grid { padding:14rpx 16rpx 16rpx; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:14rpx 16rpx; box-sizing:border-box; }
.exception-report-field { min-width:0; display:grid; gap:7rpx; }
.exception-report-field > text { color:#334155; font-size:19rpx; font-weight:900; }
.exception-report-field.required > text::before { content:'* '; color:#dc2626; }
.exception-report-field.wide { grid-column:1 / -1; }
.exception-report-field picker view,.exception-report-field input,.exception-report-field textarea,.exception-report-readonly { width:100%; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#0f172a; font-size:20rpx; box-sizing:border-box; }
.exception-report-field picker view,.exception-report-field input,.exception-report-readonly { height:50rpx; padding:0 14rpx; line-height:48rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.exception-report-field textarea { min-height:112rpx; padding:12rpx 14rpx; line-height:1.45; }
.exception-report-readonly { background:#f8fafc; color:#64748b; }
.exception-report-handle-tabs { padding:14rpx 16rpx 0; display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:10rpx; box-sizing:border-box; }
.exception-report-handle-tabs button { height:48rpx; min-height:48rpx; margin:0; padding:0 10rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#334155; font-size:19rpx; line-height:46rpx; font-weight:900; }
.exception-report-handle-tabs button.active { border-color:#2f7a68; background:#2f7a68; color:#fff; }
.exception-report-stepper { height:50rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; display:grid; grid-template-columns:50rpx minmax(0, 1fr) 50rpx; overflow:hidden; box-sizing:border-box; }
.exception-report-stepper button { height:48rpx; min-height:48rpx; margin:0; padding:0; border:0; border-radius:0; background:#f8fafc; color:#334155; font-size:24rpx; line-height:48rpx; font-weight:900; }
.exception-report-stepper input { height:48rpx; min-height:48rpx; border:0; border-left:1rpx solid #e2e8f0; border-right:1rpx solid #e2e8f0; border-radius:0; text-align:center; }
.exception-report-field switch { transform:scale(.86); transform-origin:left center; }
.exception-report-foot { flex:0 0 auto; padding:14rpx 28rpx calc(14rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; background:#fff; display:flex; align-items:center; justify-content:flex-end; gap:12rpx; box-sizing:border-box; }
.exception-report-foot button { height:56rpx; min-height:56rpx; margin:0; padding:0 28rpx; border-radius:9rpx; font-size:22rpx; line-height:54rpx; font-weight:900; }
.exception-report-foot button:first-child { border:1rpx solid #dbe4ef; background:#f8fafc; color:#0f172a; }
.exception-report-foot button:last-child { border:0; background:#2f5ea8; color:#fff; }
.exception-report-foot button[disabled] { background:#cbd5e1; color:#fff; }

.route-adjust-dialog { width:min(92vw, 1760rpx); height:86vh; max-height:86vh; border-radius:16rpx; background:#fff; box-shadow:0 28rpx 80rpx rgba(15,23,42,.24); display:flex; flex-direction:column; overflow:hidden; }
.route-adjust-head { position:relative; flex:0 0 auto; min-height:88rpx; padding:16rpx 28rpx; border-bottom:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.route-adjust-head > text { flex:0 0 auto; color:#0f172a; font-size:28rpx; line-height:1.2; font-weight:900; }
.route-adjust-head > view { flex:1; min-width:0; display:flex; align-items:center; justify-content:flex-end; gap:10rpx; }
.route-adjust-head button { height:48rpx; min-height:48rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#334155; font-size:19rpx; line-height:46rpx; font-weight:800; }
.route-adjust-head > view > button:last-child { width:48rpx; padding:0; border-radius:50%; display:flex; align-items:center; justify-content:center; }
.route-adjust-search { flex:0 1 380rpx; min-width:240rpx; height:48rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; display:flex; align-items:center; overflow:hidden; box-sizing:border-box; }
.route-adjust-search input { flex:1; min-width:0; height:46rpx; padding:0 14rpx; color:#0f172a; font-size:19rpx; box-sizing:border-box; }
.route-adjust-search button { width:46rpx; height:46rpx; min-height:46rpx; padding:0; border:0; border-left:1rpx solid #e2e8f0; border-radius:0; display:flex; align-items:center; justify-content:center; }
.route-adjust-alert { flex:0 0 auto; margin:10rpx 28rpx 0; padding:10rpx 14rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; line-height:1.35; font-weight:800; }
.route-adjust-alert.error { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.route-adjust-body { flex:1; min-height:0; height:100%; padding:14rpx 28rpx 22rpx; display:grid; grid-template-columns:430rpx minmax(0, 1fr); gap:14rpx; background:#f8fafc; box-sizing:border-box; }
.route-adjust-orders,.route-adjust-route,.route-adjust-action,.route-adjust-preview,.route-adjust-history,.route-adjust-work-detail { min-width:0; min-height:0; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; overflow:hidden; }
.route-adjust-orders { display:flex; flex-direction:column; }
.route-adjust-panel-title { flex:0 0 auto; min-height:52rpx; padding:0 16rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:8rpx; box-sizing:border-box; }
.route-adjust-panel-title text:first-child { color:#0f172a; font-size:21rpx; font-weight:900; }
.route-adjust-panel-title text:last-child { color:#94a3b8; font-size:18rpx; font-weight:800; }
.route-adjust-history-tools { flex:0 0 auto; display:flex; align-items:center; gap:8rpx; }
.route-adjust-history-tools > text { color:#94a3b8; font-size:18rpx; font-weight:800; }
.route-adjust-history-tools button { height:38rpx; min-height:38rpx; margin:0; padding:0 12rpx; border:1rpx solid #fecaca; border-radius:7rpx; background:#fff; color:#dc2626; font-size:17rpx; line-height:36rpx; font-weight:800; }
.route-adjust-history-tools button[disabled] { opacity:.5; }
.route-adjust-order-scroll { flex:1; min-height:0; height:100%; padding:12rpx; box-sizing:border-box; }
.route-adjust-empty,.route-adjust-step-empty,.route-adjust-preview-empty { min-height:220rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:21rpx; text-align:center; }
.route-adjust-order { position:relative; margin-bottom:12rpx; padding:16rpx 14rpx 14rpx 18rpx; border:1rpx solid #e2e8f0; border-left:6rpx solid transparent; border-radius:9rpx; background:#fff; display:grid; gap:8rpx; box-sizing:border-box; }
.route-adjust-order:active { background:#f8fbff; transform:scale(.995); }
.route-adjust-order.active { border-color:#2563eb; border-left-color:#2563eb; background:#eff6ff; box-shadow:0 0 0 2rpx rgba(37,99,235,.12); }
.route-adjust-order > view:first-child { display:flex; align-items:center; justify-content:space-between; gap:10rpx; }
.route-adjust-order > view:first-child > text { min-width:0; color:#0f172a; font-size:20rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.route-adjust-order > view:first-child > view { flex:0 0 auto; display:flex; align-items:center; gap:6rpx; }
.route-adjust-order > view:first-child > view text { height:32rpx; padding:0 9rpx; border-radius:6rpx; background:#eff6ff; color:#2563eb; font-size:17rpx; line-height:30rpx; font-weight:800; }
.route-adjust-order > view:first-child > view text.selected { background:#2563eb; color:#fff; }
.route-adjust-order > text { min-height:28rpx; padding-left:10rpx; border-left:3rpx solid #e2e8f0; color:#64748b; font-size:18rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.route-adjust-order > view:last-child { padding-top:4rpx; border-top:1rpx dashed #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:8rpx; }
.route-adjust-order > view:last-child text { color:#64748b; font-size:18rpx; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.route-adjust-order-pager { flex:0 0 auto; min-height:54rpx; padding:8rpx 12rpx; border-top:1rpx solid #e2e8f0; background:#f8fafc; display:grid; grid-template-columns:1fr auto 1fr; align-items:center; gap:10rpx; box-sizing:border-box; }
.route-adjust-order-pager button { height:38rpx; min-height:38rpx; margin:0; padding:0 12rpx; border:1rpx solid #bfdbfe; border-radius:7rpx; background:#fff; color:#2563eb; font-size:18rpx; line-height:36rpx; font-weight:900; }
.route-adjust-order-pager button:last-child { justify-self:end; }
.route-adjust-order-pager button[disabled] { border-color:#e2e8f0; background:#f1f5f9; color:#94a3b8; }
.route-adjust-order-pager text { color:#334155; font-size:18rpx; font-weight:900; white-space:nowrap; }
.route-adjust-main { min-width:0; min-height:0; display:grid; grid-template-rows:auto minmax(260rpx, .88fr) minmax(330rpx, 1fr); gap:14rpx; }
.route-adjust-work-detail { padding:16rpx; box-sizing:border-box; }
.route-adjust-work-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.route-adjust-work-head > view:first-child { flex:1; min-width:0; display:grid; gap:7rpx; }
.route-adjust-work-head > view:first-child text:first-child { color:#0f172a; font-size:27rpx; line-height:1.2; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.route-adjust-work-head > view:first-child text:last-child { color:#334155; font-size:20rpx; line-height:1.3; }
.route-adjust-work-head > view:last-child { flex:0 0 auto; display:flex; align-items:center; gap:8rpx; }
.route-adjust-work-head > view:last-child text { height:34rpx; padding:0 10rpx; border:1rpx solid #bfdbfe; border-radius:6rpx; background:#eff6ff; color:#2563eb; font-size:17rpx; line-height:32rpx; font-weight:800; }
.route-adjust-work-head > view:last-child text:nth-child(2) { border-color:#ddd6fe; background:#f5f3ff; color:#7c3aed; }
.route-adjust-work-head > view:last-child text:nth-child(3) { border-color:#fed7aa; background:#fff7ed; color:#ea580c; }
.route-adjust-work-grid { margin-top:16rpx; border:1rpx solid #e2e8f0; border-radius:8rpx; display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); overflow:hidden; }
.route-adjust-work-grid view { min-width:0; min-height:52rpx; border-right:1rpx solid #e2e8f0; border-bottom:1rpx solid #e2e8f0; display:grid; grid-template-columns:120rpx minmax(0, 1fr); align-items:center; }
.route-adjust-work-grid view:nth-child(4n) { border-right:0; }
.route-adjust-work-grid view:nth-last-child(-n + 4) { border-bottom:0; }
.route-adjust-work-grid text { min-width:0; padding:0 12rpx; font-size:18rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.route-adjust-work-grid text:first-child { height:100%; background:#f8fafc; color:#0f172a; line-height:52rpx; font-weight:900; }
.route-adjust-work-grid text:last-child { color:#0f172a; }
.route-adjust-route { display:flex; flex-direction:column; }
.route-adjust-step-scroll { flex:1; min-height:0; height:100%; }
.route-adjust-step-table { min-width:1180rpx; padding:0 14rpx 14rpx; box-sizing:border-box; }
.route-adjust-step-row { min-height:68rpx; border-bottom:1rpx solid #eef2f7; display:grid; grid-template-columns:70rpx 230rpx 120rpx 120rpx 220rpx 150rpx 260rpx; align-items:center; gap:10rpx; color:#0f172a; font-size:19rpx; box-sizing:border-box; }
.route-adjust-step-row.head { min-height:48rpx; position:sticky; top:0; z-index:2; background:#fff; color:#64748b; font-size:18rpx; font-weight:900; }
.route-adjust-step-row > text,.route-adjust-step-row > view { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.route-adjust-step-row > view { display:grid; gap:2rpx; }
.route-adjust-step-row > view text:first-child { color:#0f172a; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.route-adjust-step-row > view text:last-child { color:#64748b; font-size:17rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.route-adjust-status { display:inline-block; max-width:132rpx; height:34rpx; padding:0 10rpx; border:1rpx solid #dbe4ef; border-radius:6rpx; background:#f8fafc; color:#64748b; font-size:18rpx; line-height:32rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.route-adjust-status.processing { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.route-adjust-status.success { border-color:#bbf7d0; background:#ecfdf5; color:#16a34a; }
.route-adjust-status.warning { border-color:#fde68a; background:#fffbeb; color:#b45309; }
.route-adjust-status.danger { border-color:#fecaca; background:#fff1f2; color:#e11d48; }
.route-adjust-bottom { min-width:0; min-height:0; display:grid; grid-template-columns:430rpx minmax(0, 1fr); gap:14rpx; }
.route-adjust-action,.route-adjust-preview { display:flex; flex-direction:column; }
.route-adjust-hint { margin:14rpx 16rpx 0; padding:12rpx 14rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:18rpx; line-height:1.45; }
.route-adjust-tabs { margin:14rpx 16rpx 0; display:grid; grid-template-columns:repeat(4,1fr); gap:8rpx; }
.route-adjust-tabs button { height:46rpx; min-height:46rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#334155; font-size:18rpx; line-height:44rpx; font-weight:800; }
.route-adjust-tabs button.active { border-color:#2563eb; background:#2563eb; color:#fff; }
.route-adjust-form { padding:14rpx 16rpx; display:grid; grid-template-columns:1fr; gap:12rpx; box-sizing:border-box; }
.route-adjust-form > view { min-width:0; display:grid; gap:7rpx; }
.route-adjust-form text { color:#0f172a; font-size:18rpx; font-weight:900; }
.route-adjust-form picker view,.route-adjust-form input,.route-adjust-form textarea,.route-adjust-readonly { width:100%; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#0f172a; font-size:19rpx; box-sizing:border-box; }
.route-adjust-form picker view,.route-adjust-form input,.route-adjust-readonly { height:48rpx; padding:0 12rpx; line-height:46rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.route-adjust-readonly { background:#f8fafc; color:#64748b; }
.route-adjust-form textarea { min-height:96rpx; padding:10rpx 12rpx; line-height:1.4; }
.route-adjust-actions { margin-top:auto; padding:0 16rpx 16rpx; display:grid; grid-template-columns:1fr 1fr 1fr; gap:10rpx; }
.route-adjust-actions button { height:50rpx; min-height:50rpx; margin:0; padding:0; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; line-height:48rpx; font-weight:900; }
.route-adjust-actions button.danger { border-color:#e11d48; background:#e11d48; color:#fff; }
.route-adjust-actions button[disabled] { border-color:#e2e8f0; background:#f1f5f9; color:#94a3b8; }
.route-adjust-preview-empty { flex:1; min-height:0; }
.route-adjust-preview-result { flex:1; min-height:0; display:flex; flex-direction:column; }
.route-adjust-metrics { padding:14rpx 16rpx; display:grid; grid-template-columns:repeat(3,1fr); gap:10rpx; }
.route-adjust-metrics view { min-width:0; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:8rpx; background:#f8fafc; }
.route-adjust-metrics text:first-child { display:block; color:#64748b; font-size:17rpx; font-weight:800; }
.route-adjust-metrics text:last-child { display:block; margin-top:5rpx; color:#0f172a; font-size:20rpx; font-weight:900; }
.route-adjust-preview-errors { margin:0 16rpx 12rpx; padding:10rpx 12rpx; border-radius:8rpx; background:#fff1f2; color:#e11d48; font-size:18rpx; line-height:1.4; display:grid; gap:4rpx; }
.route-adjust-preview-list { flex:1; min-height:0; height:100%; padding:0 16rpx 16rpx; box-sizing:border-box; }
.route-adjust-preview-row { padding:9rpx 0; border-bottom:1rpx solid #eef2f7; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.route-adjust-preview-row text:first-child { min-width:0; color:#0f172a; font-size:19rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.route-adjust-preview-row text:last-child { flex:0 0 auto; color:#64748b; font-size:18rpx; }
.route-adjust-history { grid-column:1 / -1; }
.route-adjust-history-list { padding:12rpx 16rpx 16rpx; display:grid; gap:10rpx; box-sizing:border-box; }
.route-adjust-history-row { padding:12rpx 14rpx; border:1rpx solid #e2e8f0; border-radius:8rpx; background:#f8fafc; display:grid; gap:7rpx; box-sizing:border-box; }
.route-adjust-history-row + .route-adjust-history-row { margin-top:10rpx; }
.route-adjust-history-row > view { min-width:0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.route-adjust-history-row > view:first-child text:first-child { color:#7c3aed; font-size:19rpx; font-weight:900; }
.route-adjust-history-row > view:first-child text:last-child { color:#64748b; font-size:17rpx; }
.route-adjust-history-row > view:nth-child(2) text,.route-adjust-history-row > text { min-width:0; color:#475569; font-size:18rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.route-adjust-history-row > text:last-child { color:#0f172a; font-weight:800; }

.undo-schedule-dialog { width:min(92vw, 1560rpx); height:80vh; max-height:80vh; border-radius:14rpx; background:#fff; box-shadow:0 28rpx 80rpx rgba(15,23,42,.24); display:flex; flex-direction:column; overflow:hidden; }
.undo-schedule-head { flex:0 0 auto; min-height:72rpx; padding:12rpx 20rpx 12rpx 28rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.undo-schedule-head > view { display:grid; gap:2rpx; }
.undo-schedule-head text:first-child { color:#64748b; font-size:18rpx; line-height:1.2; }
.undo-schedule-head text:last-child { color:#0f172a; font-size:27rpx; line-height:1.2; font-weight:900; }
.undo-schedule-head button { width:48rpx; height:48rpx; min-height:48rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.undo-schedule-toolbar { flex:0 0 auto; padding:12rpx 20rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr) auto; gap:10rpx; align-items:end; box-sizing:border-box; }
.undo-field { min-width:0; display:grid; gap:7rpx; }
.undo-field text { color:#334155; font-size:18rpx; font-weight:900; }
.undo-field input { height:50rpx; min-height:50rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#0f172a; font-size:20rpx; box-sizing:border-box; }
.undo-reload-btn { height:50rpx; min-height:50rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:6rpx; color:#334155; font-size:18rpx; line-height:50rpx; }
.undo-notice { flex:0 0 auto; margin:10rpx 20rpx 0; padding:9rpx 14rpx; border-radius:8rpx; font-size:19rpx; line-height:1.35; font-weight:800; }
.undo-notice.error { border:1rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.undo-notice.success { border:1rpx solid #bbf7d0; background:#f0fdf4; color:#15803d; }
.undo-schedule-body { flex:1; min-height:0; margin:10rpx 20rpx 0; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:flex; flex-direction:column; overflow:hidden; }
.undo-tree-title { flex:0 0 auto; height:54rpx; padding:0 16rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.undo-tree-title text:first-child { color:#0f172a; font-size:21rpx; font-weight:900; }
.undo-tree-title text:last-child { color:#2563eb; font-size:19rpx; font-weight:800; }
.undo-tree-scroll { flex:1; min-height:0; height:100%; padding:10rpx 12rpx 14rpx; box-sizing:border-box; }
.undo-empty { min-height:320rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:22rpx; }
.undo-tree-group { margin-bottom:8rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; overflow:hidden; }
.undo-tree-group .undo-tree-group { margin:6rpx 0 0; border:0; border-radius:0; background:transparent; overflow:visible; }
.undo-tree-children { padding:0 10rpx 10rpx 20rpx; border-left:2rpx solid #e2e8f0; margin-left:16rpx; }
.undo-tree-row { min-height:52rpx; padding:0 10rpx; border-radius:8rpx; display:grid; grid-template-columns:auto auto minmax(0, 1fr) auto; align-items:center; gap:7rpx; box-sizing:border-box; }
.undo-tree-row.selectable { grid-template-columns:auto 34rpx auto minmax(0, 1fr) auto; }
.undo-tree-row:active { background:#eef6ff; }
.undo-tree-tag { height:30rpx; padding:0 9rpx; border-radius:999rpx; background:#eaf2ff; color:#2563eb; font-size:17rpx; line-height:30rpx; font-weight:900; }
.undo-tree-tag.mold { background:#e7f3ef; color:#2f7a68; }
.undo-tree-tag.order { background:#eff6ff; color:#0369a1; }
.undo-tree-tag.part { background:#fff7ed; color:#c2410c; }
.undo-tree-tag.operation { background:#f3e8ff; color:#7e22ce; }
.undo-tree-name { min-width:0; color:#0f172a; font-size:20rpx; line-height:1.3; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.undo-tree-count { color:#475569; font-size:17rpx; line-height:1.3; font-weight:800; white-space:nowrap; }
.undo-operation-node { position:relative; margin-top:6rpx; padding:8rpx 10rpx 9rpx 14rpx; border:1rpx solid #dbe4ef; border-left:5rpx solid #cbd5e1; border-radius:9rpx; background:#fbfdff; box-sizing:border-box; box-shadow:0 3rpx 10rpx rgba(15,23,42,.035); }
.undo-operation-node.active { border-color:#b7e4d6; border-left-color:#2f7a68; background:#effcf7; }
.undo-operation-node.disabled { opacity:.62; background:#f8fafc; }
.undo-operation-node-row { min-height:44rpx; display:grid; grid-template-columns:34rpx minmax(0, 1fr) 36rpx; gap:8rpx; align-items:center; }
.undo-check-btn { width:30rpx; height:30rpx; min-height:30rpx; margin:0; padding:0; border:2rpx solid #cbd5e1; border-radius:7rpx; background:#fff; display:flex; align-items:center; justify-content:center; justify-self:center; }
.undo-check-btn.active { border-color:#2f7a68; background:#2f7a68; box-shadow:0 0 0 4rpx rgba(47,122,104,.12); }
.undo-check-btn.partial { border-color:#2f7a68; background:#e7f3ef; }
.undo-check-btn[disabled] { opacity:.55; }
.undo-check-dot { width:14rpx; height:14rpx; border-radius:50%; background:#2f7a68; }
.undo-operation-toggle { min-width:0; display:grid; grid-template-columns:auto minmax(0, 1fr); align-items:center; gap:7rpx; }
.undo-expand-btn { width:34rpx; height:34rpx; min-height:34rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eef2f7; display:flex; align-items:center; justify-content:center; justify-self:end; }
.undo-expand-btn:active { background:#dbeafe; }
.undo-operation-toggle .undo-tree-name { font-size:21rpx; color:#0f172a; }
.undo-operation-toggle .undo-tree-count { grid-column:2; white-space:normal; color:#64748b; font-size:16rpx; font-weight:800; }
.undo-operation-card { width:100%; min-height:92rpx; margin:0 0 10rpx; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; text-align:left; box-sizing:border-box; }
.undo-operation-card.active { border-color:#2f7a68; background:#f0fdfa; }
.undo-operation-card.disabled { opacity:.6; background:#f8fafc; }
.undo-operation-main { display:grid; grid-template-columns:34rpx minmax(0, 1fr); gap:10rpx; }
.undo-check { padding-top:3rpx; }
.undo-operation-title { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.undo-operation-title text:first-child { min-width:0; color:#0f172a; font-size:22rpx; line-height:1.3; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.undo-operation-title text:last-child { flex:0 0 auto; color:#475569; font-size:18rpx; line-height:1.3; font-weight:800; }
.undo-operation-meta { margin-top:6rpx; display:flex; flex-wrap:wrap; gap:6rpx; }
.undo-operation-meta text { max-width:100%; padding:4rpx 8rpx; border-radius:7rpx; background:#eef2f7; color:#475569; font-size:17rpx; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.undo-face-list { margin:8rpx 0 0 44rpx; border:1rpx solid #e2e8f0; border-radius:8rpx; background:#fff; overflow:hidden; }
.undo-face-row { min-height:42rpx; padding:0 10rpx; border-bottom:1rpx solid #eef2f7; display:grid; grid-template-columns:minmax(92rpx, 1fr) minmax(120rpx, 1.2fr) auto; align-items:center; gap:8rpx; box-sizing:border-box; }
.undo-face-row:last-child { border-bottom:0; }
.undo-face-row text { min-width:0; color:#475569; font-size:17rpx; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.undo-face-label { font-weight:900; color:#0f172a !important; }
.undo-face-status { justify-self:end; padding:3rpx 8rpx; border-radius:999rpx; background:#eef6ff; color:#2563eb !important; font-weight:800; }
.undo-schedule-foot { flex:0 0 auto; padding:12rpx 20rpx calc(12rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; background:#fff; display:flex; justify-content:flex-end; gap:12rpx; box-sizing:border-box; box-shadow:0 -8rpx 20rpx rgba(15,23,42,.05); }
.undo-schedule-foot button { height:56rpx; min-height:56rpx; margin:0; padding:0 22rpx; border-radius:9rpx; font-size:21rpx; line-height:56rpx; font-weight:900; }
.undo-cancel-btn { border:1rpx solid #dbe4ef; background:#f8fafc; color:#0f172a; }
.undo-submit-btn { border:0; background:#2f7a68; color:#fff; }
.undo-submit-btn[disabled],.undo-cancel-btn[disabled],.undo-reload-btn[disabled] { opacity:.55; }
button::after { border:0; }
.planner-tools-head > button,
.modal-close,
.gantt-dialog-head > button,
.gantt-info-head > button,
.machine-schedule-head > button,
.machine-detail-head > button,
.undo-schedule-head > button,
.outsource-batch-head > button,
.capacity-reserve-head > button,
.exception-report-head > button,
.route-adjust-head > view > button:last-child,
.preview-dialog-head > button,
.preplan-dialog-close,
.urgent-order-close,
.award-dialog-close {
  flex:0 0 auto;
  width:56rpx;
  height:56rpx;
  min-height:56rpx;
  margin:0;
  padding:0;
  border:1rpx solid #dbe4ef;
  border-radius:50%;
  background:#f8fafc;
  display:flex;
  align-items:center;
  justify-content:center;
  box-sizing:border-box;
  line-height:1;
  position:relative;
  overflow:hidden;
}
.planner-tools-head > button uni-icons,
.modal-close uni-icons,
.gantt-dialog-head > button uni-icons,
.gantt-info-head > button uni-icons,
.machine-schedule-head > button uni-icons,
.machine-detail-head > button uni-icons,
.undo-schedule-head > button uni-icons,
.outsource-batch-head > button uni-icons,
.capacity-reserve-head > button uni-icons,
.exception-report-head > button uni-icons,
.route-adjust-head > view > button:last-child uni-icons,
.preview-dialog-head > button uni-icons,
.preplan-dialog-close uni-icons,
.urgent-order-close uni-icons,
.award-dialog-close uni-icons,
.planner-tools-head > button .uni-icons,
.modal-close .uni-icons,
.gantt-dialog-head > button .uni-icons,
.gantt-info-head > button .uni-icons,
.machine-schedule-head > button .uni-icons,
.machine-detail-head > button .uni-icons,
.undo-schedule-head > button .uni-icons,
.outsource-batch-head > button .uni-icons,
.capacity-reserve-head > button .uni-icons,
.exception-report-head > button .uni-icons,
.route-adjust-head > view > button:last-child .uni-icons,
.preview-dialog-head > button .uni-icons,
.preplan-dialog-close .uni-icons,
.urgent-order-close .uni-icons,
.award-dialog-close .uni-icons {
  display:none;
}
.dialog-close-icon {
  width:26rpx;
  height:26rpx;
  display:block;
}
.planner-tools-head > button:active,
.modal-close:active,
.gantt-dialog-head > button:active,
.gantt-info-head > button:active,
.machine-schedule-head > button:active,
.machine-detail-head > button:active,
.undo-schedule-head > button:active,
.outsource-batch-head > button:active,
.capacity-reserve-head > button:active,
.exception-report-head > button:active,
.route-adjust-head > view > button:last-child:active,
.preview-dialog-head > button:active,
.preplan-dialog-close:active,
.urgent-order-close:active,
.award-dialog-close:active {
  border-color:#bfdbfe;
  background-color:#eff6ff;
}
@media screen and (max-width: 430px) {
  .metrics-grid { grid-template-columns:1fr; }
  .widget-stat-grid { grid-template-columns:repeat(2, minmax(0, 1fr)); }
  .cost-sheet-stat-grid { grid-template-columns:repeat(2, minmax(0, 1fr)); }
  .cost-sheet-result-overview { display:grid; gap:8rpx; }
  .cost-sheet-result-overview-meta { grid-template-columns:auto auto; justify-content:space-between; justify-items:start; }
  .cost-sheet-result-overview-meta text { text-align:left; }
  .cost-sheet-preplan-head { align-items:flex-start; }
  .cost-sheet-open-btn { height:46rpx; min-height:46rpx; padding:0 12rpx; font-size:19rpx; line-height:46rpx; }
  .cost-sheet-preview-summary { align-items:flex-start; min-height:64rpx; padding:10rpx 12rpx; }
  .cost-sheet-preview-summary text:nth-child(2) { text-align:left; white-space:normal; }
  .cost-sheet-preview-dialog { width:calc(100vw - 36rpx); height:78vh; max-height:78vh; border-radius:16rpx; }
  .cost-sheet-directory-dialog { width:100%; max-width:none; max-height:90vh; border-radius:16rpx 16rpx 0 0; }
  .cost-sheet-directory-head { padding:18rpx 18rpx 14rpx; gap:10rpx; }
  .cost-sheet-directory-head > view text:nth-child(2) { font-size:27rpx; }
  .cost-sheet-directory-head > view text:last-child { font-size:18rpx; }
  .cost-sheet-directory-receipt { margin:12rpx 18rpx 0; padding:11rpx 12rpx; }
  .cost-sheet-directory-filter { margin:11rpx 18rpx 0; }
  .cost-sheet-directory-body { max-height:59vh; padding:0 18rpx 14rpx; }
  .cost-sheet-directory-options { gap:8rpx; }
  .cost-sheet-directory-option { padding:9rpx 10rpx; }
  .cost-sheet-directory-foot { padding:11rpx 18rpx calc(13rpx + env(safe-area-inset-bottom)); }
  .preview-dialog-head { padding:20rpx 22rpx; }
  .preview-dialog-head text:last-child { font-size:28rpx; }
  .preview-dialog-tip { padding:14rpx 22rpx; align-items:flex-start; display:grid; gap:6rpx; }
  .preview-dialog-tip text:last-child { font-size:18rpx; }
  .preview-dialog-stats { padding:14rpx 22rpx; gap:8rpx; }
  .preview-dialog-stats text { font-size:19rpx; padding:7rpx 12rpx; }
  .preview-dialog-body { padding:14rpx 22rpx; }
  .cost-sheet-inspection-head { padding:14rpx 16rpx; align-items:flex-start; display:grid; gap:10rpx; }
  .cost-sheet-inspection-head > text { justify-self:start; }
  .cost-sheet-inspection-search { padding:10rpx 12rpx; align-items:stretch; flex-wrap:wrap; }
  .cost-sheet-inspection-search > view,.cost-sheet-inspection-search > view.cost-sheet-inspection-search-part { flex:1 1 calc(50% - 8rpx); }
  .cost-sheet-inspection-search > view.cost-sheet-inspection-search-part { flex-basis:100%; }
  .cost-sheet-inspection-tree { padding:0 12rpx 12rpx; }
  .cost-sheet-inspection-group-head,.cost-sheet-inspection-mold-head { min-height:60rpx; padding:0 12rpx; gap:8rpx; }
  .cost-sheet-inspection-group-head > view,.cost-sheet-inspection-mold-head > view { display:none; }
  .cost-sheet-inspection-mold-head .cost-sheet-mold-select { display:flex !important; }
  .cost-sheet-mold-due { padding:10rpx 12rpx 12rpx 42rpx; grid-template-columns:auto minmax(0, 1fr) minmax(0, 1fr); }
  .cost-sheet-inspection-table { min-width:2220rpx; }
  .cost-sheet-operation-detail { margin:12rpx; }
  .preview-dialog-foot { align-items:stretch; display:flex; flex-direction:column; gap:12rpx; padding:12rpx 22rpx calc(16rpx + env(safe-area-inset-bottom)); }
  .preview-dialog-foot-main { align-items:stretch; flex-direction:column; gap:12rpx; }
  .preview-dialog-workflow-summary { width:100%; }
  .preview-dialog-pages,.preview-dialog-actions { width:100%; justify-content:flex-end; }
  .preview-dialog-actions { align-self:flex-end; flex-wrap:wrap; width:auto; margin-left:auto; justify-content:flex-end; }
  .preview-dialog-due { width:100%; display:grid; grid-template-columns:auto 1fr 1fr; }
  .preview-dialog-due picker view { min-width:0; }
  .preview-sheet-head { min-height:48rpx; align-items:flex-start; display:grid; gap:4rpx; }
  .preplan-approval-footer { min-height:auto; padding:10rpx 22rpx calc(12rpx + env(safe-area-inset-bottom)); flex-wrap:wrap; justify-content:flex-end; }
  .preplan-footer-action { flex:1 1 calc(50% - 6rpx); min-width:0; padding:0 10rpx; font-size:19rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .preplan-due-submit { flex:1 1 100%; min-width:0; }
  .preplan-mini-dialog { width:calc(100vw - 56rpx); max-width:none; }
  .preview-sheet-head text:first-child { font-size:23rpx; }
  .preview-sheet-head text:last-child { text-align:left; white-space:normal; font-size:19rpx; }
  .preview-row { grid-auto-columns:minmax(140rpx, 1fr); }
  .cost-sheet-section-head { align-items:flex-start; padding:14rpx 16rpx; }
  .cost-sheet-section-head > view { display:grid; justify-items:end; gap:4rpx; }
  .bubble-wrap { max-width:88%; }
  .preplan-dialog { width:calc(100vw - 56rpx); height:78vh; max-height:78vh; border-radius:18rpx; }
  .preplan-dialog-toolbar { min-height:72rpx; padding:0 22rpx; }
  .preplan-dialog-actions { gap:8rpx; }
  .preplan-dialog-actions button { padding:0 12rpx; font-size:19rpx; }
  .preplan-session-section,.preplan-session-result { width:100%; min-width:0; overflow:hidden; }
  .preplan-session-toolbar { width:100%; min-width:0; align-items:stretch; flex-direction:column; gap:12rpx; padding:14rpx; overflow:hidden; }
  .preplan-session-toolbar button { width:100%; height:56rpx; min-height:56rpx; padding:0 12rpx; line-height:56rpx; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .preplan-session-stat-grid { width:100%; min-width:0; display:flex; flex-wrap:wrap; gap:10rpx; }
  .preplan-session-stat-grid view { flex:0 0 calc(50% - 5rpx); width:calc(50% - 5rpx); min-width:0; min-height:72rpx; padding:10rpx 12rpx; }
  .preplan-session-stat-grid text:first-child { font-size:24rpx; }
  .preplan-session-table-scroll { max-width:100%; border:0; background:transparent; }
  .preplan-session-table { min-width:0; display:grid; gap:10rpx; }
  .preplan-session-tr.preplan-session-th { display:none; }
  .preplan-session-tr { position:relative; padding:18rpx 14rpx 14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:12rpx; box-shadow:0 4rpx 12rpx rgba(15,23,42,.04); }
  .preplan-session-tr text { min-height:auto; padding:0; color:#0f172a; font-size:21rpx; line-height:1.35; white-space:normal; word-break:break-word; }
  .preplan-session-tr text::before { display:block; margin-bottom:3rpx; color:#64748b; font-size:18rpx; font-weight:700; line-height:1.2; }
  .preplan-session-tr text:first-child { position:absolute; top:14rpx; right:14rpx; padding:3rpx 10rpx; border-radius:999rpx; background:#eff6ff; color:#1d4ed8; font-size:18rpx; font-weight:900; line-height:1.3; }
  .preplan-session-tr text:first-child::before { content:'#'; display:inline; margin:0 2rpx 0 0; color:#1d4ed8; font-size:18rpx; }
  .preplan-session-tr text:nth-child(2) { grid-column:1 / -1; padding-right:72rpx; font-size:24rpx; font-weight:900; }
  .preplan-session-tr text:nth-child(2)::before { content:'工序'; }
  .preplan-session-tr text:nth-child(3)::before { content:'面别'; }
  .preplan-session-tr text:nth-child(4)::before { content:'设备'; }
  .preplan-session-tr text:nth-child(5),.preplan-session-tr text:nth-child(6),.preplan-session-tr text:nth-child(8) { grid-column:1 / -1; padding-top:10rpx; border-top:1rpx dashed #dbe4ef; }
  .preplan-session-tr text:nth-child(5)::before { content:'开始'; }
  .preplan-session-tr text:nth-child(6)::before { content:'结束'; }
  .preplan-session-tr text:nth-child(7)::before { content:'类型'; }
  .preplan-session-tr text:nth-child(8)::before { content:'未排原因'; }
  .preplan-session-suggestions { padding:14rpx; }
  .preplan-due-panel input { width:100%; min-width:0; }
  .preplan-due-panel picker { width:100%; min-width:0; }
  .preplan-due-progress-head-meta { gap:6rpx; font-size:19rpx; }
  .preplan-due-progress-head-meta text:last-child { font-size:18rpx; }
  .preplan-due-progress-meta { grid-template-columns:repeat(2, minmax(0, 1fr)); gap:6rpx 12rpx; }
  .preplan-add-panel { align-items:flex-start; flex-wrap:wrap; }
  .preplan-add-selector { padding:12rpx; gap:12rpx; }
  .preplan-add-type-row { align-items:flex-start; flex-direction:column; }
  .preplan-add-picker-grid { grid-template-columns:1fr; gap:12rpx; }
  .preplan-add-list { height:190rpx; }
  .preplan-add-selector-actions { justify-content:stretch; }
  .preplan-add-selector-actions button { flex:1; }
  .preplan-approval-filter { align-items:stretch; flex-direction:column; gap:10rpx; }
  .preplan-approval-filter-select { flex-basis:auto; }
  .preplan-approval-filter-count { padding-bottom:0; text-align:left; }
  .preplan-approval-card { padding:14rpx; }
  .preplan-approval-head { gap:10rpx; }
  .preplan-operation-choice-list { gap:7rpx; }
  .preplan-operation-choice { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .preplan-detail-card { padding:16rpx; }
  .bubble-wrap.has-wide-card { max-width:calc(100% - 86rpx); }
  .preplan-detail-part { margin-top:8rpx; font-size:21rpx; }
  .preplan-operation-list { margin-top:12rpx; gap:6rpx; }
  .preplan-operation-row { min-height:auto; padding:9rpx 12rpx; grid-template-columns:1fr; gap:4rpx; border-radius:8rpx; }
  .preplan-operation-row text { white-space:normal; word-break:break-word; }
  .urgent-order-dialog { width:calc(100vw - 48rpx); height:84vh; max-height:84vh; border-radius:20rpx; }
  .urgent-order-head { padding:22rpx 24rpx 18rpx; gap:14rpx; }
  .urgent-order-title { font-size:30rpx; }
  .urgent-order-subtitle { font-size:20rpx; }
  .urgent-order-close { width:56rpx; height:56rpx; min-height:56rpx; }
  .urgent-order-body { padding:20rpx 24rpx 28rpx; background:#f8fafc; }
  .urgent-form-grid { grid-template-columns:repeat(2, minmax(0, 1fr)); gap:16rpx 14rpx; }
  .urgent-field { gap:7rpx; }
  .urgent-field > text,.urgent-section-label,.urgent-reason > text { font-size:20rpx; }
  .urgent-field-wide { grid-column:1 / -1; }
  .urgent-field input,.urgent-picker,.urgent-size-grid input { height:60rpx; min-height:60rpx; padding:0 14rpx; font-size:20rpx; background:#fff; }
  .urgent-size-section,.urgent-route-section,.urgent-reason { padding:18rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-sizing:border-box; }
  .urgent-size-section { margin-top:18rpx; }
  .urgent-size-grid { gap:10rpx; }
  .urgent-route-section { margin-top:16rpx; }
  .urgent-route-head { align-items:flex-start; flex-direction:column; gap:14rpx; }
  .urgent-route-actions { width:100%; }
  .urgent-route-actions button { flex:1; height:54rpx; min-height:54rpx; line-height:54rpx; }
  .urgent-route-row { position:relative; grid-template-columns:34rpx minmax(0, 1fr) 96rpx 72rpx; grid-template-rows:54rpx 54rpx; gap:9rpx; padding:12rpx; border-color:#dbe4ef; border-radius:12rpx; background:#f8fafc; }
  .urgent-route-index { grid-column:1; grid-row:1; align-self:center; padding:0; font-weight:800; }
  .urgent-route-row > picker { grid-column:2; grid-row:1; min-width:0; }
  .urgent-route-row > input:nth-of-type(1) { grid-column:3; grid-row:1; }
  .urgent-route-row > input:nth-of-type(2) { grid-column:2; grid-row:2; }
  .urgent-route-row > input:nth-of-type(3) { grid-column:3 / 5; grid-row:2; }
  .urgent-process-picker,.urgent-route-row input { height:54rpx; min-height:54rpx; padding:0 12rpx; font-size:19rpx; }
  .urgent-route-delete { grid-column:4; grid-row:1; width:100%; height:54rpx; min-height:54rpx; margin:0; padding:0; border:1rpx solid #fecaca; border-radius:8rpx; background:#fff; font-size:19rpx; line-height:54rpx; display:flex; align-items:center; justify-content:center; }
  .urgent-reason { margin-top:16rpx; }
  .urgent-reason textarea { min-height:104rpx; background:#f8fafc; }
  .urgent-order-foot { padding:14rpx 24rpx calc(14rpx + env(safe-area-inset-bottom)); display:grid; grid-template-columns:1fr 1.35fr; box-shadow:0 -8rpx 24rpx rgba(15,23,42,.06); }
  .urgent-order-foot button { width:100%; height:62rpx; min-height:62rpx; padding:0 10rpx; line-height:62rpx; }
  .planner-picker-dialog { width:calc(100vw - 28rpx); height:78vh; max-height:78vh; border-radius:18rpx; }
  .gantt-dialog { width:calc(100vw - 28rpx); height:76vh; max-height:76vh; border-radius:18rpx; }
  .gantt-dialog-head { height:66rpx; padding:0 22rpx; }
  .gantt-dialog-head text { font-size:28rpx; }
  .gantt-dialog-tabs { padding:14rpx 22rpx 12rpx; flex-wrap:wrap; gap:8rpx; }
  .gantt-dialog-tabs button { height:42rpx; min-height:42rpx; padding:0 14rpx; font-size:20rpx; line-height:42rpx; }
  .gantt-dialog-tabs button.wide { padding:0 16rpx; }
  .gantt-dialog-filters { width:100%; margin-left:0; gap:7rpx; }
  .gantt-filter-picker { flex:1; width:auto; }
  .gantt-filter-select { height:40rpx; min-height:40rpx; padding:0 9rpx; font-size:18rpx; line-height:40rpx; }
  .gantt-part-filter { flex:1.25; width:auto; }
  .gantt-part-picker-panel { height:68vh; max-height:68vh; }
  .gantt-part-picker-list { height:calc(68vh - 164rpx); }
  .gantt-filter-refresh { width:40rpx; height:40rpx; min-height:40rpx; }
  .gantt-dialog-body { margin:0 22rpx 22rpx; }
  .gantt-dialog-toolbar { padding:14rpx 16rpx; }
  .gantt-dialog-toolbar text:first-child { font-size:22rpx; }
  .gantt-dialog-toolbar text:last-child { font-size:19rpx; }
  .gantt-empty { min-height:360rpx; font-size:22rpx; }
  .gantt-scale-control { width:100%; justify-content:flex-start; flex-wrap:wrap; }
  .gantt-scale-control .readonly-chip { margin-left:auto; }
  .gantt-chart-table { width:calc(430rpx + var(--gantt-mobile-timeline-width)); min-width:calc(430rpx + var(--gantt-mobile-timeline-width)); padding:12rpx; }
  .gantt-chart-head,.gantt-chart-row,.gantt-section-row { grid-template-columns:430rpx var(--gantt-mobile-timeline-width); }
  .gantt-operation-cell { grid-template-columns:92rpx minmax(0, 1fr) auto; gap:8rpx; padding:0 9rpx; }
  .gantt-operation-cell > text { font-size:17rpx; }
  .gantt-operation-cell > text:nth-child(2) { font-size:18rpx; }
  .gantt-resource-chip { max-width:76rpx; padding:2rpx 6rpx; font-size:15rpx !important; }
  .planner-picker-head { padding:18rpx 22rpx; }
  .planner-picker-head text:first-child { font-size:20rpx; }
  .planner-picker-head text:last-child { font-size:30rpx; }
  .planner-picker-body { display:flex; flex-direction:column; overflow:hidden; background:#f3f7fb; }
  .planner-picker-left,.planner-picker-right { padding:14rpx 18rpx; }
  .planner-picker-left { flex:1 1 auto; min-height:250rpx; max-height:none; gap:10rpx; border-right:0; border-bottom:1rpx solid #dbe4ef; }
  .planner-picker-right { flex:0 0 38%; min-height:0; gap:10rpx; overflow:hidden; }
  .planner-picker-right.is-empty { flex:0 0 auto; padding-top:14rpx; }
  .picker-context { min-height:50rpx; }
  .planner-picker-tabs button { height:44rpx; min-height:44rpx; padding:0 20rpx; line-height:44rpx; }
  .picker-search { height:62rpx; min-height:62rpx; }
  .picker-list { max-height:none; }
  .picker-item { min-height:68rpx; margin-bottom:8rpx; padding:9rpx 10rpx; }
  .picker-item-copy text:first-child { font-size:21rpx; }
  .picker-item-copy text:last-child { font-size:18rpx; }
  .picker-current { padding:10rpx 12rpx; gap:10rpx; }
  .picker-current-copy { display:flex; align-items:center; gap:8rpx; }
  .picker-current-copy text:first-child { font-size:19rpx; }
  .picker-current-copy text:last-child { flex:1; min-width:0; font-size:18rpx; text-align:right; }
  .picker-current-insert { display:none; }
  .picker-detail-card.is-empty { display:none; }
  .picker-detail-table-head { display:none; }
  .picker-detail-row { min-height:auto; margin-bottom:8rpx; padding:10rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx 12rpx; }
  .picker-detail-cell { padding:0; border:0; gap:2rpx; }
  .picker-detail-cell text:first-child { display:block; }
  .picker-detail-cell text:last-child { font-size:18rpx; }
  .planner-picker-right.is-empty .picker-action-grid { display:none; }
  .picker-desktop-actions { display:none; }
  .picker-action-grid { grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8rpx; }
  .picker-action-grid button { height:54rpx; min-height:54rpx; padding:0 4rpx; font-size:18rpx; line-height:1; gap:4rpx; }
  .new-chat-title-wrap { padding-top:60rpx; padding-bottom:30rpx; }
  .new-chat-title { font-size:42rpx; }
  .new-chat-subtitle { max-width:520rpx; margin-top:16rpx; font-size:23rpx; }
  .conversation-prompt-groups { max-width:100%; margin-top:30rpx; gap:16rpx; }
  .conversation-prompt-group { grid-template-columns:1fr; justify-items:center; gap:12rpx; }
  .conversation-prompt-group + .conversation-prompt-group { margin-top:16rpx; padding-top:16rpx; }
  .conversation-prompt-label { margin-right:0; margin-bottom:12rpx; padding-left:16rpx; font-size:22rpx; }
  .conversation-prompt-list { justify-content:center; gap:10rpx; }
  .conversation-prompt-chip { min-height:50rpx; margin:5rpx; padding:8rpx 18rpx; font-size:20rpx; line-height:1.22; box-shadow:0 6rpx 14rpx rgba(15,23,42,.05); }
  .composer-card { margin-top:auto; }
  .planner-tools-popover { width:calc(100vw - 32rpx); max-width:none; max-height:78vh; margin:0; border-radius:16rpx; }
  .planner-tools-scroll { max-height:calc(78vh - 68rpx); padding-bottom:calc(18rpx + env(safe-area-inset-bottom)); }
  .capacity-reserve-dialog { width:calc(100vw - 22rpx); height:74vh; max-height:74vh; border-radius:14rpx; }
  .capacity-reserve-head { min-height:70rpx; padding:9rpx 12rpx; }
  .capacity-reserve-head text:first-child { font-size:18rpx; }
  .capacity-reserve-head text:last-child { font-size:27rpx; }
  .capacity-reserve-head button { width:48rpx; height:48rpx; min-height:48rpx; }
  .capacity-reserve-control { margin:12rpx 14rpx; padding:14rpx; grid-template-columns:1fr; gap:12rpx; align-items:stretch; border-radius:10rpx; }
  .capacity-reserve-summary { padding:14rpx 16rpx; display:grid; grid-template-columns:auto auto minmax(0, 1fr); align-items:center; gap:12rpx; }
  .capacity-reserve-summary text:first-child { font-size:20rpx; }
  .capacity-reserve-summary text:nth-child(2) { font-size:34rpx; }
  .capacity-reserve-summary text:last-child { font-size:18rpx; text-align:right; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .capacity-reserve-slider { padding:12rpx 12rpx 14rpx; gap:12rpx; border-radius:9rpx; background:#fff; }
  .capacity-reserve-slider-top text:first-child { font-size:21rpx; }
  .capacity-reserve-slider-top text:last-child { font-size:19rpx; }
  .capacity-reserve-slider slider { padding:12rpx 0; }
  .capacity-reserve-stats { padding:0 14rpx 12rpx; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
  .capacity-reserve-stats view { padding:12rpx 10rpx; }
  .capacity-reserve-stats text:first-child { font-size:28rpx; }
  .capacity-reserve-stats text:last-child { font-size:20rpx; }
  .capacity-reserve-alert { margin:0 12rpx 9rpx; padding:9rpx 10rpx; font-size:20rpx; }
  .capacity-reserve-body { height:0; padding:0 12rpx 12rpx; }
  .capacity-reserve-lists { display:block; }
  .capacity-reserve-list { margin-bottom:10rpx; }
  .capacity-reserve-list > view:first-child { height:54rpx; padding:0 10rpx; }
  .capacity-reserve-list > view:first-child text:first-child { font-size:23rpx; }
  .capacity-reserve-list > view:first-child text:last-child { font-size:19rpx; }
  .capacity-reserve-device-wrap { padding:7rpx 10rpx 9rpx; }
  .capacity-reserve-device { min-height:46rpx; grid-template-columns:1fr 1.2fr .8fr; gap:7rpx; }
  .capacity-reserve-device text { font-size:21rpx; }
  .capacity-reserve-empty { min-height:130rpx; font-size:20rpx; }
  .capacity-reserve-foot { padding:10rpx 12rpx calc(10rpx + env(safe-area-inset-bottom)); display:grid; grid-template-columns:150rpx minmax(0, 1fr); gap:10rpx; }
  .capacity-reserve-foot button { height:54rpx; min-height:54rpx; padding:0 10rpx; font-size:21rpx; line-height:52rpx; }
  .exception-report-dialog { width:calc(100vw - 48rpx); height:84vh; max-height:84vh; border-radius:16rpx; }
  .exception-report-head { min-height:76rpx; padding:10rpx 18rpx; }
  .exception-report-head text:first-child { font-size:19rpx; }
  .exception-report-head text:last-child { font-size:30rpx; }
  .exception-report-head button { width:50rpx; height:50rpx; min-height:50rpx; }
  .exception-report-alert { margin:10rpx 16rpx 0; padding:10rpx 12rpx; font-size:21rpx; }
  .exception-report-body { padding:14rpx 16rpx 16rpx; }
  .exception-report-section { margin-bottom:10rpx; border-radius:10rpx; }
  .exception-report-section-title { height:54rpx; padding:0 14rpx; }
  .exception-report-section-title text { font-size:25rpx; }
  .exception-report-grid { padding:13rpx 14rpx 15rpx; grid-template-columns:1fr; gap:14rpx; }
  .exception-report-field { gap:9rpx; }
  .exception-report-field > text { font-size:22rpx; }
  .exception-report-field picker view,.exception-report-field input,.exception-report-readonly { height:56rpx; padding:0 14rpx; font-size:22rpx; line-height:54rpx; }
  .exception-report-field textarea { min-height:124rpx; padding:13rpx 14rpx; font-size:22rpx; line-height:1.45; }
  .exception-report-handle-tabs { padding:13rpx 14rpx 0; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; }
  .exception-report-handle-tabs button { height:50rpx; min-height:50rpx; font-size:21rpx; line-height:48rpx; }
  .exception-report-stepper { height:56rpx; grid-template-columns:56rpx minmax(0, 1fr) 56rpx; }
  .exception-report-stepper button,.exception-report-stepper input { height:54rpx; min-height:54rpx; line-height:54rpx; font-size:22rpx; }
  .exception-report-foot { padding:12rpx 16rpx calc(12rpx + env(safe-area-inset-bottom)); display:grid; grid-template-columns:160rpx minmax(0, 1fr); gap:10rpx; }
  .exception-report-foot button { height:58rpx; min-height:58rpx; padding:0 10rpx; font-size:23rpx; line-height:56rpx; }
  .machine-schedule-dialog { width:calc(100vw - 48rpx); height:78vh; max-height:78vh; border-radius:18rpx; }
  .machine-schedule-head { height:66rpx; padding:0 16rpx 0 20rpx; }
  .machine-schedule-toolbar { min-height:auto; padding:12rpx 14rpx; flex-wrap:wrap; gap:8rpx; }
  .machine-search { flex:1 1 calc(100% - 122rpx); min-width:0; height:54rpx; padding:0 14rpx; }
  .machine-search input { height:50rpx; font-size:22rpx; }
  .machine-search-btn { flex:0 0 112rpx; height:54rpx; min-height:54rpx; padding:0 12rpx; font-size:22rpx; line-height:54rpx; }
  .machine-scale-tabs { flex:1 1 auto; }
  .machine-scale-tabs button { flex:1; padding:0 8rpx; font-size:21rpx; }
  .machine-date-picker { flex:1 1 130rpx; width:auto; min-width:0; }
  .machine-date-input { height:52rpx; font-size:21rpx; line-height:50rpx; }
  .machine-date-separator { font-size:21rpx; }
  .machine-load-chip { order:8; height:42rpx; line-height:42rpx; font-size:20rpx; }
  .machine-reload { height:52rpx; min-height:52rpx; font-size:21rpx; line-height:52rpx; }
  .readonly-chip { display:none; }
  .machine-pager { order:9; margin-left:auto; }
  .machine-pager picker view { min-width:86rpx; }
  .machine-schedule-body { grid-template-columns:1fr; grid-template-rows:minmax(210rpx, 42%) minmax(0, 1fr); }
  .machine-task-panel { border-right:0; border-bottom:1rpx solid #dbe4ef; }
  .machine-panel-title { height:60rpx; padding:0 16rpx; }
  .machine-panel-title > text { font-size:24rpx; }
  .machine-panel-title > view text { font-size:21rpx; }
  .machine-panel-title button { height:42rpx; min-height:42rpx; font-size:20rpx; line-height:42rpx; }
  .machine-list-scroll { padding:10rpx 12rpx; }
  .machine-list-group-head { min-height:58rpx; padding:0 14rpx; }
  .machine-group-name { font-size:23rpx; }
  .machine-status-chip { min-width:62rpx; padding:2rpx 10rpx; font-size:20rpx; line-height:28rpx; }
  .machine-group-count { font-size:21rpx; }
  .machine-task-row { padding:13rpx 14rpx; gap:7rpx; border-radius:10rpx; }
  .machine-task-row > view { font-size:20rpx; line-height:1.35; }
  .machine-task-row > view:first-child text:first-child { font-size:23rpx; }
  .machine-task-row > view:first-child text:last-child { max-width:150rpx; font-size:19rpx; }
  .machine-task-row > text { font-size:20rpx; }
  .machine-timeline-header { grid-template-columns:210rpx minmax(492rpx, 1fr); }
  .machine-timeline-row { height:62rpx; min-height:62rpx; grid-template-columns:210rpx minmax(492rpx, 1fr); }
  .machine-timeline-row.machine-row { height:46rpx; min-height:46rpx; }
  .machine-time-tick { font-size:19rpx; }
  .machine-timeline-row > text { padding:0 10rpx; font-size:20rpx; line-height:62rpx; }
  .machine-timeline-row.machine-row > text { line-height:46rpx; }
  .machine-timeline-row > text.task-label { font-size:18rpx; }
  .machine-timeline-label-head,
  .machine-timeline-row > text { box-shadow:12rpx 0 16rpx rgba(255,255,255,.98); }
  .machine-timeline-track { height:62rpx; min-height:62rpx; }
  .machine-row .machine-timeline-track { height:46rpx; min-height:46rpx; }
  .machine-bar-time-label { top:3rpx; max-width:170rpx; font-size:17rpx; line-height:22rpx; }
  .machine-timeline-bar { top:23rpx; height:28rpx; line-height:28rpx; font-size:17rpx; }
  .machine-timeline-bar.summary { top:15rpx; height:16rpx; line-height:16rpx; }
  .machine-detail-dialog { width:calc(100vw - 28rpx); max-height:82vh; border-radius:14rpx; }
  .machine-detail-head { min-height:64rpx; padding:10rpx 12rpx 10rpx 16rpx; }
  .machine-detail-head text:last-child { font-size:23rpx; }
  .machine-detail-body { max-height:calc(82vh - 64rpx); padding:12rpx; }
  .machine-detail-grid { grid-template-columns:1fr; }
  .machine-detail-grid > view { grid-template-columns:122rpx minmax(0, 1fr); border-right:0; }
  .outsource-batch-dialog { width:calc(100vw - 24rpx); height:calc(100vh - 220rpx); max-height:86vh; border-radius:16rpx; }
  .outsource-batch-head { position:relative; min-height:126rpx; padding:10rpx 72rpx 10rpx 18rpx; align-items:flex-start; flex-direction:column; flex-wrap:nowrap; justify-content:center; }
  .outsource-batch-head > view:first-child { width:100%; min-width:0; display:grid; gap:2rpx; }
  .outsource-batch-head > view:first-child text { display:block; width:100%; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; word-break:normal; }
  .outsource-batch-head > view:first-child text:first-child { font-size:19rpx; line-height:1.2; }
  .outsource-batch-head > view:first-child text:last-child { font-size:30rpx; line-height:1.2; }
  .outsource-batch-head-stats { width:100%; flex:0 0 auto; margin-top:8rpx; gap:6rpx; flex-wrap:wrap; }
  .outsource-batch-head-stats text { height:36rpx; padding:0 10rpx; font-size:19rpx; line-height:34rpx; }
  .outsource-batch-head button { position:absolute; top:12rpx; right:14rpx; width:54rpx; height:54rpx; min-height:54rpx; }
  .outsource-batch-toolbar { padding:10rpx 12rpx; grid-template-columns:1fr 1fr; gap:8rpx; }
  .outsource-batch-field { gap:6rpx; }
  .outsource-batch-field > text { font-size:22rpx; }
  .outsource-batch-tabs,.outsource-batch-select,.outsource-batch-reload { height:58rpx; min-height:58rpx; }
  .outsource-batch-tabs button { height:58rpx; min-height:58rpx; line-height:58rpx; font-size:24rpx; }
  .outsource-batch-select { padding:0 12rpx; font-size:22rpx; line-height:56rpx; }
  .outsource-batch-reload { grid-column:1 / -1; padding:0 12rpx; font-size:22rpx; line-height:58rpx; }
  .outsource-batch-preview { padding:9rpx 12rpx; grid-template-columns:1fr; gap:4rpx; font-size:21rpx; line-height:1.35; }
  .outsource-batch-preview text:last-child { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  .outsource-batch-notice { margin:8rpx 12rpx 0; padding:9rpx 12rpx; font-size:21rpx; }
  .outsource-batch-tree-panel { flex:1 1 auto; min-height:0; margin:8rpx 12rpx 0; border-radius:11rpx; }
  .outsource-batch-tree-title { height:58rpx; padding:0 12rpx; }
  .outsource-batch-tree-title > text { font-size:25rpx; }
  .outsource-batch-tree-title button { height:42rpx; min-height:42rpx; padding:0 10rpx; font-size:20rpx; line-height:40rpx; }
  .outsource-batch-tree-scroll { padding:10rpx; }
  .outsource-batch-node { min-height:70rpx; grid-template-columns:42rpx 42rpx minmax(0, 1fr); gap:8rpx; margin-bottom:8rpx; }
  .outsource-batch-expand,.outsource-batch-check { width:40rpx; height:40rpx; min-height:40rpx; border-radius:9rpx; }
  .outsource-batch-copy { padding:12rpx 10rpx 12rpx 0; gap:6rpx; }
  .outsource-batch-copy > view { gap:8rpx; }
  .outsource-batch-copy > view:first-child text:last-child { font-size:26rpx; }
  .outsource-batch-copy > view:last-child text { max-width:210rpx; font-size:21rpx; line-height:1.35; }
  .outsource-batch-tag { height:38rpx; padding:0 11rpx; font-size:21rpx; line-height:38rpx; }
  .outsource-batch-submit-panel { padding:9rpx 12rpx; grid-template-columns:230rpx minmax(0, 1fr); gap:10rpx; }
  .outsource-batch-submit-panel input { height:58rpx; font-size:22rpx; }
  .outsource-batch-foot { padding:10rpx 12rpx calc(10rpx + env(safe-area-inset-bottom)); grid-template-columns:1fr 1.7fr; gap:10rpx; }
  .outsource-batch-foot button { height:62rpx; min-height:62rpx; padding:0 8rpx; font-size:22rpx; line-height:62rpx; }
  .route-adjust-dialog { width:calc(100vw - 48rpx); height:86vh; max-height:86vh; border-radius:16rpx; }
  .route-adjust-head { min-height:0; padding:12rpx 62rpx 12rpx 12rpx; align-items:flex-start; flex-direction:column; gap:10rpx; }
  .route-adjust-head > text { font-size:30rpx; }
  .route-adjust-head > view { width:100%; justify-content:flex-start; flex-wrap:wrap; gap:8rpx; }
  .route-adjust-search { flex:1 1 100%; min-width:0; height:52rpx; }
  .route-adjust-search input { height:50rpx; font-size:22rpx; }
  .route-adjust-search button { width:50rpx; height:50rpx; min-height:50rpx; }
  .route-adjust-head button { height:46rpx; min-height:46rpx; padding:0 14rpx; font-size:20rpx; line-height:44rpx; }
  .route-adjust-head > view > button:last-child { position:absolute; top:8rpx; right:10rpx; width:42rpx; height:42rpx; min-height:42rpx; padding:0; }
  .route-adjust-alert { margin:8rpx 10rpx 0; padding:10rpx 12rpx; font-size:21rpx; }
  .route-adjust-body { height:100%; padding:14rpx 16rpx 22rpx; display:block; box-sizing:border-box; }
  .route-adjust-orders,.route-adjust-route,.route-adjust-action,.route-adjust-preview,.route-adjust-history,.route-adjust-work-detail { margin-bottom:10rpx; overflow:hidden; }
  .route-adjust-orders { height:470rpx; }
  .route-adjust-panel-title { min-height:54rpx; padding:0 12rpx; }
  .route-adjust-panel-title text:first-child { font-size:24rpx; }
  .route-adjust-panel-title text:last-child { font-size:20rpx; }
  .route-adjust-history-tools { gap:7rpx; }
  .route-adjust-history-tools > text { font-size:20rpx; }
  .route-adjust-history-tools button { height:42rpx; min-height:42rpx; padding:0 12rpx; font-size:19rpx; line-height:40rpx; }
  .route-adjust-order-scroll { height:356rpx; padding:8rpx; }
  .route-adjust-order { padding:14rpx 12rpx 12rpx 14rpx; gap:7rpx; }
  .route-adjust-order > view:first-child > text { font-size:23rpx; }
  .route-adjust-order > view:first-child > view text { height:32rpx; padding:0 8rpx; font-size:18rpx; line-height:30rpx; }
  .route-adjust-order > text,.route-adjust-order > view:last-child text { font-size:21rpx; line-height:1.55; }
  .route-adjust-order-pager { min-height:64rpx; padding:9rpx 10rpx; gap:9rpx; }
  .route-adjust-order-pager button { height:44rpx; min-height:44rpx; font-size:21rpx; line-height:42rpx; }
  .route-adjust-order-pager text { font-size:21rpx; }
  .route-adjust-main { display:block; }
  .route-adjust-work-detail { padding:12rpx; }
  .route-adjust-work-head { align-items:flex-start; flex-direction:column; gap:9rpx; }
  .route-adjust-work-head > view:first-child text:first-child { font-size:27rpx; }
  .route-adjust-work-head > view:first-child text:last-child { font-size:22rpx; }
  .route-adjust-work-head > view:last-child { flex-wrap:wrap; gap:7rpx; }
  .route-adjust-work-head > view:last-child text { height:34rpx; padding:0 9rpx; font-size:19rpx; line-height:32rpx; }
  .route-adjust-work-grid { margin-top:12rpx; grid-template-columns:repeat(2, minmax(0, 1fr)); }
  .route-adjust-work-grid view { min-height:54rpx; grid-template-columns:98rpx minmax(0, 1fr); }
  .route-adjust-work-grid view:nth-child(4n) { border-right:1rpx solid #e2e8f0; }
  .route-adjust-work-grid view:nth-child(2n) { border-right:0; }
  .route-adjust-work-grid view:nth-last-child(-n + 4) { border-bottom:1rpx solid #e2e8f0; }
  .route-adjust-work-grid view:nth-last-child(-n + 2) { border-bottom:0; }
  .route-adjust-work-grid text { padding:0 9rpx; font-size:20rpx; }
  .route-adjust-work-grid text:first-child { line-height:54rpx; }
  .route-adjust-route { height:340rpx; }
  .route-adjust-bottom { display:block; }
  .route-adjust-preview { min-height:260rpx; }
  .route-adjust-step-table { min-width:1120rpx; padding:0 12rpx 12rpx; }
  .route-adjust-step-row { min-height:68rpx; grid-template-columns:64rpx 230rpx 120rpx 110rpx 190rpx 150rpx 250rpx; gap:9rpx; font-size:21rpx; }
  .route-adjust-step-row.head { min-height:48rpx; font-size:19rpx; }
  .route-adjust-step-row > view text:last-child { font-size:19rpx; }
  .route-adjust-hint { margin:12rpx 12rpx 0; padding:11rpx 12rpx; font-size:21rpx; line-height:1.55; }
  .route-adjust-tabs { margin:12rpx 12rpx 0; gap:7rpx; }
  .route-adjust-tabs button { height:48rpx; min-height:48rpx; font-size:21rpx; line-height:46rpx; }
  .route-adjust-form { padding:12rpx; gap:11rpx; }
  .route-adjust-form text { font-size:21rpx; }
  .route-adjust-form picker view,.route-adjust-form input,.route-adjust-readonly { height:54rpx; font-size:21rpx; line-height:52rpx; }
  .route-adjust-form textarea { min-height:96rpx; font-size:21rpx; line-height:1.5; }
  .route-adjust-actions { padding:0 12rpx 14rpx; grid-template-columns:1fr 1fr 1fr; }
  .route-adjust-actions button { height:52rpx; min-height:52rpx; font-size:21rpx; line-height:50rpx; }
  .route-adjust-metrics { padding:12rpx; gap:8rpx; }
  .route-adjust-metrics view { padding:10rpx; }
  .route-adjust-metrics text:first-child { font-size:18rpx; }
  .route-adjust-metrics text:last-child { font-size:23rpx; }
  .route-adjust-preview-list { padding:0 12rpx 12rpx; }
  .route-adjust-preview-row text:first-child { font-size:21rpx; }
  .route-adjust-preview-row text:last-child { font-size:20rpx; }
  .route-adjust-history-list { padding:9rpx 10rpx 12rpx; gap:9rpx; }
  .route-adjust-history-row { padding:12rpx; gap:6rpx; }
  .route-adjust-history-row + .route-adjust-history-row { margin-top:9rpx; }
  .route-adjust-history-row > view { align-items:flex-start; flex-direction:column; gap:5rpx; }
  .route-adjust-history-row > view:first-child text:first-child { font-size:21rpx; }
  .route-adjust-history-row > view:first-child text:last-child { font-size:19rpx; }
  .route-adjust-history-row > view:nth-child(2) text,.route-adjust-history-row > text { font-size:20rpx; white-space:normal; word-break:break-word; }
  .undo-schedule-dialog { width:calc(100vw - 48rpx); height:82vh; max-height:82vh; border-radius:18rpx; }
  .undo-schedule-head { min-height:68rpx; padding:10rpx 16rpx 10rpx 20rpx; }
  .undo-schedule-head text:first-child { font-size:18rpx; }
  .undo-schedule-head text:last-child { font-size:29rpx; }
  .undo-schedule-head button { width:44rpx; height:44rpx; min-height:44rpx; }
  .undo-schedule-toolbar { padding:12rpx 16rpx; grid-template-columns:minmax(0, 1fr) 120rpx; gap:10rpx; }
  .undo-field { gap:7rpx; }
  .undo-field:nth-child(1) { grid-column:1; grid-row:1; }
  .undo-field:nth-child(2) { grid-column:1 / -1; grid-row:2; }
  .undo-field text { font-size:21rpx; }
  .undo-field input,.undo-reload-btn { height:58rpx; min-height:58rpx; line-height:58rpx; font-size:22rpx; }
  .undo-reload-btn { grid-column:2; grid-row:1; padding:0 8rpx; justify-content:center; }
  .undo-notice { margin:10rpx 16rpx 0; padding:10rpx 12rpx; font-size:21rpx; }
  .undo-schedule-body { margin:10rpx 16rpx 0; border-radius:12rpx; }
  .undo-tree-title { height:58rpx; padding:0 14rpx; }
  .undo-tree-title text:first-child { font-size:23rpx; }
  .undo-tree-title text:last-child { font-size:21rpx; }
  .undo-tree-scroll { padding:10rpx; }
  .undo-tree-group { margin-bottom:9rpx; border-radius:10rpx; }
  .undo-tree-group .undo-tree-group { margin-top:7rpx; }
  .undo-tree-children { padding:0 7rpx 10rpx 14rpx; margin-left:12rpx; border-left-color:#dbe4ef; }
  .undo-tree-row { min-height:56rpx; padding:7rpx 9rpx; grid-template-columns:auto auto minmax(0, 1fr); gap:7rpx; }
  .undo-tree-row.selectable { grid-template-columns:auto 34rpx auto minmax(0, 1fr); }
  .undo-tree-row.selectable .undo-tree-count { grid-column:4; }
  .undo-tree-tag { height:32rpx; padding:0 10rpx; font-size:18rpx; line-height:32rpx; }
  .undo-tree-name { font-size:22rpx; }
  .undo-tree-count { grid-column:3; font-size:18rpx; white-space:normal; font-weight:800; }
  .undo-operation-node { margin-top:7rpx; padding:10rpx 10rpx 11rpx 13rpx; border-left-width:5rpx; border-radius:10rpx; box-shadow:none; }
  .undo-operation-node-row { min-height:48rpx; grid-template-columns:34rpx minmax(0, 1fr) 36rpx; gap:8rpx; }
  .undo-check-btn { width:32rpx; height:32rpx; min-height:32rpx; border-radius:8rpx; }
  .undo-operation-toggle { grid-template-columns:auto minmax(0, 1fr); gap:7rpx; }
  .undo-expand-btn { width:34rpx; height:34rpx; min-height:34rpx; }
  .undo-operation-toggle .undo-tree-name { font-size:22rpx; line-height:1.28; }
  .undo-operation-toggle .undo-tree-count { grid-column:2; font-size:18rpx; }
  .undo-operation-card { min-height:86rpx; padding:10rpx; }
  .undo-operation-title { align-items:flex-start; }
  .undo-operation-title text:first-child { white-space:normal; word-break:break-word; }
  .undo-operation-meta text { font-size:18rpx; white-space:normal; word-break:break-word; }
  .undo-face-list { margin:9rpx 0 0 42rpx; border-radius:8rpx; }
  .undo-face-row { min-height:48rpx; padding:7rpx 9rpx; grid-template-columns:minmax(76rpx, .8fr) minmax(0, 1fr) auto; gap:7rpx; }
  .undo-face-row text { font-size:18rpx; white-space:normal; word-break:break-word; }
  .undo-face-status { padding:3rpx 8rpx; white-space:nowrap !important; }
  .undo-schedule-foot { padding:12rpx 16rpx calc(12rpx + env(safe-area-inset-bottom)); display:grid; grid-template-columns:1fr 1.35fr; gap:10rpx; }
  .undo-schedule-foot button { width:100%; height:62rpx; min-height:62rpx; padding:0 12rpx; line-height:62rpx; border-radius:10rpx; font-size:23rpx; }
  .planner-tools-head > button,
  .modal-close,
  .gantt-dialog-head > button,
  .gantt-info-head > button,
  .machine-schedule-head > button,
  .machine-detail-head > button,
  .undo-schedule-head > button,
  .outsource-batch-head > button,
  .capacity-reserve-head > button,
  .exception-report-head > button,
  .preview-dialog-head > button,
  .preplan-dialog-close,
  .urgent-order-close,
  .award-dialog-close {
    width:54rpx;
    height:54rpx;
    min-height:54rpx;
  }
  .dialog-close-icon { width:28rpx; height:28rpx; }
  .route-adjust-head > view > button:last-child {
    position:absolute;
    top:9rpx;
    right:10rpx;
    width:54rpx;
    height:54rpx;
    min-height:54rpx;
  }
}
@media screen and (min-width: 769px) {
  .planner-tools-popover { width:min(980px, calc(100vw - 64px)); max-width:none; max-height:min(78vh, 720px); margin:0; border:1px solid #dbe4ef; border-radius:8px; box-shadow:0 24px 70px rgba(15,23,42,.24); }
  .planner-tools-head { min-height:64px; padding:0 20px 0 24px; border-bottom-width:1px; }
  .planner-tools-head > view { gap:12px; }
  .planner-tools-head text:first-child { font-size:18px; }
  .planner-tools-head text:last-child { font-size:13px; }
  .planner-tools-head button { width:36px; height:36px; min-height:36px; margin-left:12px; }
  .planner-tools-scroll { max-height:calc(min(78vh, 720px) - 64px); padding:18px 20px 22px; }
  .planner-tools-grid { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:0 20px; align-items:start; }
  .planner-tool-group { min-width:0; margin:0; }
  .planner-tool-group + .planner-tool-group { padding-left:20px; border-left:1px solid #e2e8f0; }
  .planner-tool-group-title { padding:0 2px 9px; font-size:13px; }
  .planner-tool-item { min-height:64px; margin-bottom:10px; padding:10px 12px; border-width:1px; border-radius:6px; gap:12px; }
  .planner-tool-icon { width:38px; height:38px; border-radius:6px; }
  .planner-tool-item > view:last-child { gap:3px; }
  .planner-tool-item text:first-child { font-size:15px; }
  .planner-tool-item text:last-child { font-size:12px; }
  .planner-tools-head > button,
  .modal-close,
  .gantt-dialog-head > button,
  .gantt-info-head > button,
  .machine-schedule-head > button,
  .machine-detail-head > button,
  .undo-schedule-head > button,
  .outsource-batch-head > button,
  .capacity-reserve-head > button,
  .exception-report-head > button,
  .route-adjust-head > view > button:last-child,
  .preview-dialog-head > button,
  .preplan-dialog-close,
  .urgent-order-close,
  .award-dialog-close {
    width:34px;
    height:34px;
    min-height:34px;
    border-width:1px;
  }
  .dialog-close-icon { width:18px; height:18px; }
}
</style>
