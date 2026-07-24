<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">排产人员AI对话</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
      <button class="icon-btn" @click="startNewChat"><uni-icons type="plusempty" size="18" color="#2563eb" /></button>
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
    >
      <view class="content-inner">
        <view v-if="currentMode === 'todo'" class="todo-page">
          <view class="page-title-row">
            <text class="view-title">排产人员待办事项</text>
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
            <view v-if="roleQueueError" class="state-card error">{{ roleQueueError }}</view>
            <view v-else-if="roleQueueLoading && !roleQueueItems.length" class="state-card">正在读取待办...</view>
            <view v-else-if="!roleQueueItems.length" class="agent-empty-card">
              <uni-icons type="list" size="19" color="#64748b" />
              <view>
                <text>暂无待办任务</text>
                <text>当前没有需要处理的排产任务，排产提醒请查看右上角铃铛。</text>
              </view>
            </view>

            <view v-else class="task-list">
              <view v-for="task in roleQueueItems" :key="taskKey(task)" class="task-card">
                <view class="task-card-head">
                  <view>
                    <view class="tag-row">
                      <text class="tag warning">{{ taskStageText(task) }}</text>
                      <text class="tag blue">排产任务</text>
                    </view>
                    <text class="task-kind">{{ firstText(task.typeName, task.type_name, task.kind, '排产任务') }}</text>
                    <text class="task-title">{{ taskTitle(task) }}</text>
                  </view>
                  <text class="task-time">{{ formatTime(firstText(task.updatedAt, task.updated_at, task.createdAt, task.created_at)) }}</text>
                </view>
                <view class="task-meta">
                  <view v-for="meta in taskMeta(task)" :key="meta.label">
                    <text>{{ meta.label }}</text>
                    <text>{{ meta.value }}</text>
                  </view>
                </view>
                <view class="task-note">
                  <text>{{ firstText(task.summary, task.description, task.note, '等待排产人员处理。') }}</text>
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
              <button class="icon-refresh" :disabled="orderLoading" @click="loadProductionOrders">
                <uni-icons type="refreshempty" size="15" color="#334155" />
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
              <text class="new-chat-title">有什么我能帮你的吗？</text>
              <view v-for="group in productionPromptGroups" :key="group.title" class="prompt-group">
                <text class="prompt-group-title">• {{ group.title }}</text>
                <view class="prompt-list">
                  <button v-for="prompt in group.prompts" :key="prompt" class="prompt-chip" :disabled="sending" @click="sendPrompt(prompt)">
                    <text>{{ prompt }}</text>
                  </button>
                </view>
              </view>
            </view>
            <view class="composer-card">
              <view class="quick-action-row">
                <button class="quick-action-btn" @click="openWorkOrderPicker">
                  <uni-icons type="search" size="15" color="#334155" />
                  <text>选择工单/设备</text>
                </button>
                <button class="quick-action-btn" @click="openGanttView()">
                  <uni-icons type="list" size="15" color="#334155" />
                  <text>查看甘特图</text>
                </button>
                <button class="quick-action-btn" @click="goPage('/pages/scheduling/planning/machine/index')">
                  <uni-icons type="monitor" size="15" color="#334155" />
                  <text>查看机台排程</text>
                </button>
                <button class="quick-action-btn" @click="goPage('/pages/scheduling/planning/preplan/index')">
                  <uni-icons type="more-filled" size="15" color="#334155" />
                  <text>排产工具</text>
                </button>
              </view>
              <textarea v-model="inputText" class="home-input" auto-height placeholder="可直接上传模具 ZIP 或核算清单，导入/预览结果会在会话卡片里显示，也可以输入排产侧问题..." />
              <view v-if="selectedFile" class="file-chip">
                <uni-icons type="paperclip" size="16" color="#64748b" />
                <text>{{ selectedFile.name }}</text>
                <button @click="selectedFile = null"><uni-icons type="closeempty" size="16" color="#64748b" /></button>
              </view>
              <view class="composer-footer">
                <view class="sheet-toggle">
                  <button :class="uploadType === 'moldZip' ? 'active' : ''" @click="uploadType = 'moldZip'">模具 ZIP</button>
                  <button :class="uploadType === 'costSheet' ? 'active' : ''" @click="uploadType = 'costSheet'">核算清单</button>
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
            <view class="bubble-wrap">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '排产人员' : '排产助手' }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
              </view>
              <view class="bubble">
                <text v-if="message.content" class="message-content">{{ message.content }}</text>
                <view v-if="message.costSheetPreview && !message.costSheetPreplanResult" class="cost-sheet-preplan-card">
                  <view class="cost-sheet-preplan-head">
                    <view class="cost-sheet-preplan-icon">
                      <uni-icons type="list" size="17" color="#2f7a68" />
                    </view>
                    <view>
                      <text>{{ message.costSheetPreview.fileName }}</text>
                      <text>核算清单预览</text>
                    </view>
                    <button class="cost-sheet-open-btn" @click="openCostSheetPreview(message.costSheetPreview)">打开大表</button>
                  </view>
                  <view class="cost-sheet-preview-summary" @click="openCostSheetPreview(message.costSheetPreview)">
                    <text>核算清单预览</text>
                    <text>{{ costSheetPreviewSummary(message.costSheetPreview) }}</text>
                    <uni-icons type="down" size="15" color="#64748b" />
                  </view>
                </view>
                <view v-if="message.costSheetPreplanProgress" class="cost-sheet-progress-card">
                  <view class="cost-sheet-preplan-head">
                    <view class="cost-sheet-preplan-icon">
                      <uni-icons type="list" size="17" color="#2f7a68" />
                    </view>
                    <view>
                      <text>{{ costSheetPreplanFileName(message.costSheetPreplanProgress) }}</text>
                      <text>核算清单自动预排产处理中</text>
                    </view>
                  </view>
                  <view class="cost-sheet-progress-track">
                    <view :style="{ width: `${costSheetProgressPercent(message.costSheetPreplanProgress)}%` }" />
                  </view>
                  <view class="cost-sheet-progress-meta">
                    <text>{{ costSheetProgressStatus(message.costSheetPreplanProgress) }}</text>
                    <text>{{ costSheetProgressPercent(message.costSheetPreplanProgress) }}%</text>
                  </view>
                </view>
                <view v-if="message.costSheetPreplanResult" class="cost-sheet-preplan-card">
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
                  <view class="cost-sheet-section-list">
                    <view
                      v-for="section in costSheetPreplanSections(message.costSheetPreplanResult)"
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
                  <view :class="['agent-primary-action', isQuoteInquiryAction(message.uiActions[0]) ? 'is-inquiry-link' : '']" @click="handlePrimaryUiAction(message.uiActions[0])">
                    <view>
                      <uni-icons type="list" size="16" color="#334155" />
                      <text>{{ message.uiActions[0].label }}</text>
                      <uni-icons v-if="isQuoteInquiryAction(message.uiActions[0])" type="right" size="14" color="#64748b" />
                    </view>
                    <text>{{ actionSubtitle(message.uiActions[0]) }}</text>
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
          <view v-if="sending && messages.length" class="message-row is-assistant">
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

    <view v-if="currentMode === 'chat' && messages.length" class="input-bar">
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
          <button class="quick-action-btn" @click="goPage('/pages/scheduling/planning/machine/index')">
            <uni-icons type="monitor" size="15" color="#334155" />
            <text>查看机台排程</text>
          </button>
          <button class="quick-action-btn" @click="goPage('/pages/scheduling/planning/preplan/index')">
            <uni-icons type="more-filled" size="15" color="#334155" />
            <text>排产工具</text>
          </button>
        </view>
        <textarea v-model="inputText" class="message-input" auto-height placeholder="输入排产人员相关问题..." />
        <view v-if="selectedFile" class="file-chip">
          <uni-icons type="paperclip" size="16" color="#64748b" />
          <text>{{ selectedFile.name }}</text>
          <button @click="selectedFile = null"><uni-icons type="closeempty" size="16" color="#64748b" /></button>
        </view>
        <view class="composer-footer">
          <view class="sheet-toggle">
            <button :class="uploadType === 'moldZip' ? 'active' : ''" @click="uploadType = 'moldZip'">模具 ZIP</button>
            <button :class="uploadType === 'costSheet' ? 'active' : ''" @click="uploadType = 'costSheet'">核算清单</button>
          </view>
          <button class="attach-btn" @click="chooseFile"><uni-icons type="paperclip" size="19" color="#334155" /></button>
          <button class="round-send" :disabled="!canSend" @click="sendMessage">
            <uni-icons type="arrow-up" size="19" color="#ffffff" />
          </button>
        </view>
      </view>
    </view>

    <uni-popup ref="workOrderPickerPopup" type="center" background-color="transparent">
      <view class="planner-picker-dialog">
        <view class="planner-picker-head">
          <view>
            <text>排产工具</text>
            <text>选择工单/设备</text>
          </view>
          <button class="modal-close" @click="closeWorkOrderPicker"><uni-icons type="closeempty" size="22" color="#0f172a" /></button>
        </view>
        <view class="planner-picker-body">
          <view class="planner-picker-left">
            <view class="planner-picker-tabs">
              <button :class="pickerMode === 'workOrder' ? 'active' : ''" @click="switchPickerMode('workOrder')">工单</button>
              <button :class="pickerMode === 'device' ? 'active' : ''" @click="switchPickerMode('device')">机台</button>
            </view>
            <view class="picker-search">
              <uni-icons type="search" size="17" color="#64748b" />
              <input v-model="pickerSearch" confirm-type="search" placeholder="搜索工单 / 模具 / 零件 / 设备" @confirm="searchPickerItems" />
              <button v-if="pickerSearch" @click="clearPickerSearch"><uni-icons type="closeempty" size="18" color="#94a3b8" /></button>
              <button v-else :disabled="orderLoading" @click="searchPickerItems"><uni-icons type="reload" size="18" color="#64748b" /></button>
            </view>
            <scroll-view scroll-y class="picker-list">
              <view v-if="orderLoading" class="picker-state">正在加载候选项...</view>
              <view v-else-if="pickerMode === 'workOrder' && !pickerOrderRows.length" class="picker-state">暂无匹配工单。</view>
              <view v-else-if="pickerMode === 'device' && !pickerDeviceRows.length" class="picker-state">暂无匹配设备。</view>
              <button
                v-for="item in pickerMode === 'workOrder' ? pickerOrderRows : pickerDeviceRows"
                :key="pickerItemKey(item)"
                :class="['picker-item', selectedPickerKey === pickerItemKey(item) ? 'active' : '']"
                @click="selectPickerItem(item)"
              >
                <text>{{ pickerItemTitle(item) }}</text>
                <text>{{ pickerItemSubtitle(item) }}</text>
              </button>
            </scroll-view>
          </view>
          <view class="planner-picker-right">
            <view class="picker-current">
              <text>当前选择</text>
              <text>{{ selectedPickerItem ? pickerItemTitle(selectedPickerItem) : '请先在左侧选择工单或设备。' }}</text>
            </view>
            <view class="picker-detail-card">
              <view class="picker-detail-head">
                <text>{{ pickerMode === 'device' ? '关联工单' : '工单零件' }}</text>
                <text>{{ selectedPickerRows.length ? `${selectedPickerRows.length} 项` : '未选择' }}</text>
              </view>
              <scroll-view scroll-y class="picker-detail-list">
                <view v-if="!selectedPickerRows.length" class="picker-state">选择后会在这里展示对应明细。</view>
                <view v-for="row in selectedPickerRows" :key="orderRowKey(row)" class="picker-detail-row">
                  <text>{{ displayValue(firstText(row.workOrder, row.work_order, row.orderNo, row.order_no, row.order)) }}</text>
                  <text>{{ displayValue(firstText(row.moldNo, row.mold_no, row.mold, row.partName, row.part_name, row.item)) }}</text>
                  <text>{{ displayValue(firstText(row.operationName, row.operation_name, row.processName, row.process_name, row.operation)) }}</text>
                  <text>{{ displayValue(firstText(row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource)) }}</text>
                </view>
              </scroll-view>
            </view>
            <view class="picker-action-grid">
              <button :disabled="!selectedPickerItem" @click="insertPickerPrompt">插入到输入</button>
              <button :disabled="!selectedPickerItem" @click="openPickerGantt">打开甘特图</button>
              <button :disabled="!selectedPickerItem" @click="openPickerMachine">打开机台排程</button>
            </view>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="ganttDialog" type="center" background-color="transparent">
      <view class="gantt-dialog">
        <view class="gantt-dialog-head">
          <text>甘特图</text>
          <button @click="closeGanttView"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <view class="gantt-dialog-tabs">
          <button class="wide active">排产甘特图</button>
          <button>二维图</button>
          <button class="active">甘特图</button>
          <view class="gantt-dialog-filters">
            <text>{{ ganttFilterText }}</text>
            <button :disabled="ganttLoading || ganttBarsLoading" @click="reloadGanttView">
              <uni-icons type="refreshempty" size="15" color="#0f172a" />
            </button>
          </view>
        </view>
        <view class="gantt-dialog-body">
          <view class="gantt-dialog-toolbar">
            <view>
              <text>甘特图</text>
              <text>{{ ganttScopeText }}</text>
            </view>
            <button>只读查看</button>
          </view>
          <view v-if="ganttLoading || ganttBarsLoading" class="gantt-empty">
            <uni-icons type="spinner-cycle" size="30" color="#2563eb" />
            <text>正在加载甘特图...</text>
          </view>
          <view v-else-if="!ganttChartRows.length" class="gantt-empty">
            <uni-icons type="list" size="34" color="#cbd5e1" />
            <text>{{ ganttSelectedParts.length ? '当前范围暂无排产数据' : '请选择零件查看甘特图' }}</text>
          </view>
          <scroll-view v-else scroll-x scroll-y class="gantt-chart-scroll">
            <view class="gantt-chart-table" :style="{ minWidth: `${Math.max(900, ganttChartRows.length * 20)}rpx` }">
              <view class="gantt-chart-head">
                <text>工序名称</text>
                <text>计划时间</text>
                <text>设备</text>
                <text>时长</text>
              </view>
              <view v-for="row in ganttChartRows" :key="row.key" class="gantt-chart-row">
                <text>{{ row.operation }}</text>
                <text>{{ row.timeText }}</text>
                <text>{{ displayValue(row.resource) }}</text>
                <view class="gantt-mini-track">
                  <view class="gantt-mini-bar" :style="{ width: `${row.width}%` }">
                    <text>{{ row.duration }}</text>
                  </view>
                </view>
              </view>
            </view>
          </scroll-view>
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
          <view class="drawer-section-title"><uni-icons type="chatbubble" size="17" color="#64748b" /><text>历史记录</text></view>
          <view v-if="!localSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-title">{{ group.label }}</text>
            <view v-for="item in group.items" :key="item.sessionId" :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'" @click="openHistorySession(item)">
              <view class="session-item-main">
                <text class="session-title">{{ item.title || '排产人员对话' }}</text>
                <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
              </view>
              <button class="session-delete" @click.stop="deleteHistorySession(item)"><uni-icons type="trash" size="16" color="#94a3b8" /></button>
            </view>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="costSheetPreviewDialog" type="center" background-color="transparent">
      <view class="cost-sheet-preview-dialog">
        <view class="preview-dialog-head">
          <view>
            <text>只读预览</text>
            <text>{{ activeCostSheetPreview.fileName || '核算清单' }}</text>
          </view>
          <button @click="closeCostSheetPreview">
            <uni-icons type="closeempty" size="22" color="#0f172a" />
          </button>
        </view>
        <view v-if="costSheetPreviewStats(activeCostSheetPreview).length" class="preview-dialog-stats">
          <text v-for="item in costSheetPreviewStats(activeCostSheetPreview)" :key="item.label">{{ item.label }} {{ item.value }}</text>
        </view>
        <scroll-view class="preview-dialog-body" scroll-x scroll-y :show-scrollbar="true">
          <view class="preview-sheet" :style="{ minWidth: `${Math.max(activePreviewColumns.length * 160, 900)}rpx` }">
            <view class="preview-sheet-head">
              <text>{{ activePreviewSheet.name || '报价单' }}</text>
              <text>{{ costSheetPreviewFootText(activeCostSheetPreview, true) }}</text>
            </view>
            <view class="preview-table">
              <view class="preview-row preview-head">
                <text v-for="column in activePreviewColumns" :key="column.key">{{ column.label }}</text>
              </view>
              <view v-for="(row, rowIndex) in activePreviewRows" :key="`preview-row-${rowIndex}`" class="preview-row">
                <text v-for="(column, columnIndex) in activePreviewColumns" :key="`${rowIndex}-${column.key}`">{{ costSheetCellText(costSheetRowCell(row, column, columnIndex)) }}</text>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="preview-dialog-foot">
          <text>{{ costSheetPreviewFootText(activeCostSheetPreview) }}</text>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="preplanDialog" type="center" background-color="transparent">
      <view class="preplan-dialog">
        <view class="preplan-dialog-head">
          <view>
            <text class="preplan-dialog-kicker">排产工具</text>
            <text class="preplan-dialog-title">{{ activePreplanSection.title || '预排产明细' }}</text>
          </view>
          <button class="preplan-dialog-close" @click="closePreplanDialog">
            <uni-icons type="closeempty" size="22" color="#0f172a" />
          </button>
        </view>
        <view class="preplan-dialog-toolbar">
          <text>{{ preplanDialogToolbarText(activePreplanSection) }}</text>
          <view v-if="activePreplanSection.variant === 'approval'" class="preplan-dialog-actions">
            <button @click="preplanDueOpen = !preplanDueOpen">计划交期时间</button>
            <button @click="preplanAddOpen = !preplanAddOpen">添加委外</button>
          </view>
          <text v-else-if="activePreplanSection.extra">{{ activePreplanSection.extra }}</text>
        </view>
        <scroll-view class="preplan-dialog-body" scroll-y :show-scrollbar="true">
          <view v-if="!activePreplanRows.length" class="preplan-dialog-empty">{{ activePreplanSection.emptyText || '暂无明细' }}</view>
          <view v-else-if="activePreplanSection.variant === 'approval'" class="preplan-dialog-section">
            <view v-if="preplanDueOpen" class="preplan-due-panel">
              <text>计划交期时间</text>
              <input type="date" placeholder="年 / 月 / 日" />
            </view>
            <view v-if="preplanAddOpen" class="preplan-add-panel">
              <text>委外类型</text>
              <button>零件委外</button>
              <button class="active">工序委外</button>
            </view>
            <view v-for="(row, index) in activePreplanRows" :key="`approval-${index}`" class="preplan-approval-card">
              <view class="preplan-approval-head">
                <text>{{ costSheetPreplanRowTitle(row) }}</text>
                <text>{{ costSheetApprovalStatusText(row) }}</text>
              </view>
              <text class="preplan-approval-process">{{ costSheetApprovalProcessText(row) }}</text>
              <label class="preplan-reason-field">
                <text>委外原因</text>
                <input :value="costSheetApprovalReason(row)" disabled />
              </label>
              <view v-if="costSheetPreplanOperations(row).length" class="preplan-operation-choice-list">
                <button
                  v-for="(operation, opIndex) in costSheetPreplanOperations(row)"
                  :key="`approval-op-${index}-${opIndex}`"
                  :class="costSheetOperationSuggested(row, operation) ? 'preplan-operation-choice active' : 'preplan-operation-choice'"
                >
                  {{ costSheetOperationText(operation) }}
                </button>
              </view>
              <view class="preplan-approval-actions">
                <button>设为整件委外</button>
                <button>删除建议</button>
              </view>
            </view>
            <view class="preplan-approval-footer">
              <button>全部审批</button>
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
            <uni-icons type="closeempty" size="21" color="#0f172a" />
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
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { productionPlannerAiConversationApi } from '../../../api/production/plannerAiConversation'
import { orderSchedulingApi } from '../../../api/scheduling/orderScheduling'
import { ganttApi } from '../../../api/scheduling/gantt'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const currentMode = ref('todo')
const sessionId = ref('')
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const initialized = ref(false)
const scrollIntoView = ref('')
const contentScrollTop = ref(0)
const sessionDrawer = ref(null)
const localSessions = ref([])
const roleQueueSummary = ref(null)
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const orderRows = ref([])
const orderLoading = ref(false)
const orderError = ref('')
const orderQueryDraft = ref('')
const orderQuery = ref('')
const selectedFile = ref(null)
const uploadType = ref('moldZip')
const workOrderPickerPopup = ref(null)
const ganttDialog = ref(null)
const pickerMode = ref('workOrder')
const pickerSearch = ref('')
const selectedPickerItem = ref(null)
const costSheetPreviewDialog = ref(null)
const activeCostSheetPreview = ref({})
const preplanDialog = ref(null)
const activePreplanSection = ref({})
const preplanDueOpen = ref(false)
const preplanAddOpen = ref(false)
const openedSkippedGroups = ref([])
const awardDialog = ref(null)
const activeAwardAction = ref({})
const awardSubmitting = ref(false)
const awardForm = ref({ note: '' })
const ganttLoading = ref(false)
const ganttBarsLoading = ref(false)
const ganttPlanRows = ref([])
const ganttBars = ref([])
const ganttProject = ref('')
const ganttMold = ref('')
const ganttSelectedParts = ref([])
const ganttPendingContext = ref({})
const LOCAL_SESSIONS_KEY = 'production_planner_ai_sessions'

const productionPromptGroups = [
  {
    title: '项目对话',
    prompts: ['查看今天需要排产的急单', '给 WO202607080001 做预排产', '查询 M250238-P4 的工序进度', '查看成品未发货项目']
  },
  {
    title: '通用对话',
    prompts: ['生成可排产工单建议', '打开产能占位分析']
  }
]

const canSend = computed(() => Boolean(inputText.value.trim() || selectedFile.value) && !sending.value)
const contentScrollable = computed(() => currentMode.value !== 'chat' || messages.value.length > 0 || loading.value)
const roleQueueItems = computed(() => normalizeList(roleQueueSummary.value?.items || roleQueueSummary.value?.tasks || roleQueueSummary.value?.queue || roleQueueSummary.value))
const groupedLocalSessions = computed(() => {
  const groups = []
  localSessions.value.forEach((item) => {
    const label = sessionGroupLabel(item.updatedAt)
    let group = groups.find((entry) => entry.label === label)
    if (!group) {
      group = { label, items: [] }
      groups.push(group)
    }
    group.items.push(item)
  })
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
  if (!keyword) return orderRows.value
  return orderRows.value.filter((row) => pickerSearchText(row).includes(keyword))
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
const ganttChartRows = computed(() => {
  const selected = ganttSelectedParts.value
  const rows = selected.length
    ? ganttBars.value.filter((item) => selected.some((part) => ganttPartMatches(item, part)))
    : []
  const maxDuration = Math.max(...rows.map(ganttDurationValue), 1)
  return rows.map((item, index) => ({
    key: `${firstText(item.reference, item.gongdan_id, item.operation_name, item.label, index)}-${index}`,
    operation: displayValue(firstText(item.operation_name, item.operation, item.label, item.name), '未命名工序'),
    resource: firstText(item.resource, item.resource_id, item.machine, item.machine_id),
    duration: displayValue(firstText(item.duration_display, item.duration, item.duration_hours), '-'),
    timeText: [formatTime(firstText(item.startdate, item.start, item.start_time)), formatTime(firstText(item.enddate, item.end, item.end_time))].filter(Boolean).join(' - ') || '-',
    width: Math.max(14, Math.min(100, Math.round((ganttDurationValue(item) / maxDuration) * 100)))
  }))
})
const ganttFilterText = computed(() => {
  const items = [ganttProject.value || '项目', ganttMold.value || '模具', ganttSelectedParts.value.length ? `${ganttSelectedParts.value.length} 个零件` : '选择零件']
  return items.join(' / ')
})
const ganttScopeText = computed(() => {
  if (ganttMold.value && ganttSelectedParts.value.length) return `模具 ${ganttMold.value} · ${ganttSelectedParts.value.length} 个零件`
  if (ganttMold.value) return `模具 ${ganttMold.value} · 请选择零件`
  return '全部模具 · 请选择零件'
})
const pickerDeviceRows = computed(() => {
  const map = new Map()
  orderRows.value.forEach((row) => {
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
const selectedPickerRows = computed(() => {
  const item = selectedPickerItem.value
  if (!item) return []
  if (item.type === 'device') return normalizeList(item.rows)
  const workOrder = firstText(item.workOrder, item.work_order, item.orderNo, item.order_no, item.order)
  if (!workOrder) return [item]
  return orderRows.value.filter((row) => firstText(row.workOrder, row.work_order, row.orderNo, row.order_no, row.order) === workOrder)
})
const activePreplanRows = computed(() => normalizeList(activePreplanSection.value?.rows))
const activeSkippedGroups = computed(() => costSheetPreplanGroupSkippedRows(activePreplanRows.value))
const activePreviewSheet = computed(() => normalizeList(activeCostSheetPreview.value?.sheets)[0] || {})
const activePreviewColumns = computed(() => normalizeList(activePreviewSheet.value?.columns))
const activePreviewRows = computed(() => normalizeList(activePreviewSheet.value?.rows))
const awardValues = computed(() => buildAwardValues(activeAwardAction.value))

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
  const costSheetPreview = sourceWidgets.map(costSheetPreviewDataFromWidget).find(Boolean)
  const costSheetPreplanResult = sourceWidgets.map(costSheetPreplanResultDataFromWidget).find(Boolean) || null
  const costSheetPreplanProgress = sourceWidgets.map(costSheetPreplanProgressDataFromWidget).find(Boolean) || null
  const widgets = sourceWidgets.filter((widget) => !costSheetPreviewDataFromWidget(widget) && !costSheetPreplanResultDataFromWidget(widget) && !costSheetPreplanProgressDataFromWidget(widget))
  return {
    ...raw,
    role,
    content: firstText(raw.content, raw.text, raw.displayContent),
    createdAt: raw.createdAt || raw.created_at || raw.timestamp || new Date().toISOString(),
    widgets,
    uiActions: widgetActions(raw),
    costSheetPreview,
    costSheetPreplanResult,
    costSheetPreplanProgress
  }
}
function messageHasDisplayContent(message) {
  return Boolean(message.content || message.widgets.length || message.uiActions.length || message.costSheetPreview || message.costSheetPreplanResult || message.costSheetPreplanProgress)
}
function applySessionState(state = {}) {
  messages.value = normalizeList(state.messages).map(normalizeMessage).filter(messageHasDisplayContent)
  sessionId.value = firstText(state.id, state.sessionId, state.session_id, sessionId.value)
  saveLocalSession({
    sessionId: sessionId.value,
    title: firstText(state.title, messages.value[0]?.content, '排产人员对话'),
    updatedAt: firstText(state.updatedAt, state.updated_at, new Date().toISOString())
  })
  scrollToBottom()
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
async function sendMessage() {
  const content = inputText.value.trim()
  const file = selectedFile.value
  if ((!content && !file) || sending.value) return
  inputText.value = ''
  selectedFile.value = null
  currentMode.value = 'chat'
  const userText = file ? `${uploadType.value === 'moldZip' ? '模具 ZIP' : '核算清单'}：${file.name}${content ? `\n${content}` : ''}` : content
  messages.value = [...messages.value, normalizeMessage({ role: 'user', content: userText, createdAt: new Date().toISOString() })]
  const assistantCountBefore = messages.value.filter((message) => message.role === 'assistant').length
  sending.value = true
  scrollToBottom()
  try {
    await ensureSession(content.slice(0, 30) || userText.slice(0, 30) || '排产人员对话')
    if (file && uploadType.value === 'moldZip') {
      const uploadRes = await productionPlannerAiConversationApi.importMoldZip(sessionId.value, file.path || file.tempFilePath)
      if (uploadRes.code !== API_CODE_SUCCESS) throw new Error(uploadRes.message || '模具 ZIP 上传失败')
    } else if (file) {
      const uploadRes = await productionPlannerAiConversationApi.previewCostSheet(sessionId.value, file.path || file.tempFilePath)
      if (uploadRes.code !== API_CODE_SUCCESS) throw new Error(uploadRes.message || '核算清单上传失败')
    }
    if (content) {
      const res = await productionPlannerAiConversationApi.sendMessage(sessionId.value, content)
      if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '发送失败')
    }
    const refreshed = await refreshCurrentSessionMessages(assistantCountBefore)
    if (!refreshed && file) {
      messages.value = [...messages.value, normalizeMessage({ role: 'assistant', content: '文件已上传，正在导入/预览排产结果；请稍后在会话卡片中查看。', createdAt: new Date().toISOString() })]
    }
    syncSidebarSummaries()
  } catch (error) {
    toast.error(error?.message || '发送失败')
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
    const res = await productionPlannerAiConversationApi.getSession(sessionId.value)
    if (res.code !== API_CODE_SUCCESS) continue
    const state = extractState(res)
    if (!normalizeList(state.messages).length) continue
    applySessionState(state)
    if (messages.value.filter((message) => message.role === 'assistant').length > minAssistantCount) return true
  }
  return false
}
function useSuggestion(text) {
  inputText.value = text
  sendMessage()
}
async function sendPrompt(prompt) {
  inputText.value = prompt
  await sendMessage()
}
function chooseFile() {
  const choose = uni.chooseMessageFile || uni.chooseFile
  if (!choose) {
    toast.error('当前端不支持选择文件')
    return
  }
  choose({ count: 1, type: 'file', success: (res) => { selectedFile.value = res.tempFiles?.[0] || null } })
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
  return firstText(item.item, item.item_name, item.part_name, item.part, item.material)
}
function ganttPartMatches(item = {}, part = '') {
  const target = String(part || '').trim()
  if (!target) return false
  const name = ganttPartName(item)
  const shared = normalizeList(item.shared_parts || item.sharedParts).map((entry) => String(entry || '').trim())
  return name === target || shared.includes(target)
}
function ganttDurationValue(item = {}) {
  const direct = Number(firstText(item.duration_hours, item.durationHour, item.duration_hour))
  if (Number.isFinite(direct) && direct > 0) return direct
  const start = new Date(firstText(item.startdate, item.start, item.start_time)).getTime()
  const end = new Date(firstText(item.enddate, item.end, item.end_time)).getTime()
  if (Number.isFinite(start) && Number.isFinite(end) && end > start) return (end - start) / 3600000
  const textNum = Number(String(firstText(item.duration_display, item.duration) || '').match(/\d+(?:\.\d+)?/)?.[0])
  return Number.isFinite(textNum) && textNum > 0 ? textNum : 1
}
function normalizeGanttBars(rows = []) {
  return normalizeList(rows).map((item) => ({
    ...item,
    item: ganttPartName(item),
    mold_code: firstText(item.mold_code, item.mold, ganttMold.value),
    project_code: firstText(item.project_code, item.project, ganttProject.value),
    reference: firstText(item.reference, item.mo_ref, item.order_ref, item.gongdan_id)
  }))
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
    ganttPendingContext.value = target
    await loadGanttBars()
  } catch (error) {
    toast.error(error?.message || '加载甘特图失败')
  } finally {
    ganttLoading.value = false
  }
}
async function loadGanttBars() {
  if (!ganttMold.value) {
    ganttBars.value = []
    ganttSelectedParts.value = []
    return
  }
  ganttBarsLoading.value = true
  try {
    const res = await ganttApi.bars({ project: ganttProject.value, mold: ganttMold.value })
    if (res.code !== API_CODE_SUCCESS && res.code !== 200) throw new Error(res.msg || '加载甘特工序失败')
    ganttBars.value = normalizeGanttBars(res.data?.bars)
    const part = firstText(ganttPendingContext.value?.part)
    const matched = part ? ganttParts.value.filter((item) => item === part || item.includes(part) || part.includes(item)) : []
    ganttSelectedParts.value = matched.length ? matched : [...ganttParts.value]
  } catch (error) {
    toast.error(error?.message || '加载甘特工序失败')
  } finally {
    ganttBarsLoading.value = false
  }
}
function closeGanttView() {
  ganttDialog.value?.close()
}
async function reloadGanttView() {
  await loadGanttPlan(ganttPendingContext.value)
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
    const part = firstText(firstRow.partNo, firstRow.part_no, firstRow.partName, firstRow.part_name)
    if (mold || project || part) {
      context.mold = mold
      context.project = project
      context.part = part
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
  ganttDialog.value?.open()
  loadGanttPlan(query)
}
async function openWorkOrderPicker() {
  pickerSearch.value = orderQuery.value || ''
  selectedPickerItem.value = selectedPickerItem.value || null
  workOrderPickerPopup.value?.open?.()
  if (!orderRows.value.length) await loadProductionOrders()
}
function closeWorkOrderPicker() {
  workOrderPickerPopup.value?.close?.()
}
function switchPickerMode(mode) {
  pickerMode.value = mode
  selectedPickerItem.value = null
}
async function searchPickerItems() {
  orderQuery.value = pickerSearch.value.trim()
  orderQueryDraft.value = orderQuery.value
  await loadProductionOrders()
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
function selectPickerItem(item) {
  selectedPickerItem.value = item
}
function pickerTargetText() {
  const item = selectedPickerItem.value
  if (!item) return ''
  if (item.type === 'device') return item.deviceName
  return pickerItemTitle(item)
}
function insertPickerPrompt() {
  const target = pickerTargetText()
  if (!target) return
  inputText.value = selectedPickerItem.value?.type === 'device' ? `查看 ${target} 的机台排程` : `查询 ${target} 的工序进度`
  closeWorkOrderPicker()
}
function openPickerGantt() {
  const target = pickerTargetText()
  const item = selectedPickerItem.value || {}
  closeWorkOrderPicker()
  openGanttView({
    keyword: target,
    mold: firstText(item.moldNo, item.mold_no, item.mold),
    project: firstText(item.projectNo, item.project_no, item.project),
    part: firstText(item.partNo, item.part_no, item.partName, item.part_name, item.item)
  })
}
function openPickerMachine() {
  const target = pickerTargetText()
  closeWorkOrderPicker()
  goPage(`/pages/scheduling/planning/machine/index${target ? `?keyword=${encodeURIComponent(target)}` : ''}`)
}
async function loadRoleQueue() {
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const [summaryRes, taskRes] = await Promise.all([
      productionPlannerAiConversationApi.getRoleQueueSummary(),
      productionPlannerAiConversationApi.listAgentTasks({ roleContextKey: 'production_planner', role_context_key: 'production_planner' })
    ])
    if (summaryRes.code === API_CODE_SUCCESS && normalizeList(summaryRes.data).length) {
      roleQueueSummary.value = summaryRes.data
    } else if (taskRes.code === API_CODE_SUCCESS) {
      roleQueueSummary.value = taskRes.data
    } else {
      roleQueueSummary.value = []
    }
  } catch (error) {
    roleQueueError.value = error?.message || '排产待办读取失败'
  } finally {
    roleQueueLoading.value = false
  }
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
function applyOrderQuery() {
  orderQuery.value = orderQueryDraft.value.trim()
  loadProductionOrders()
}
async function openTodo() {
  currentMode.value = 'todo'
  resetContentScroll()
  closeSessionDrawer()
  await loadRoleQueue()
}
async function openOrderCenter() {
  currentMode.value = 'orderCenter'
  resetContentScroll()
  closeSessionDrawer()
  await loadProductionOrders()
}
function startNewChat() {
  currentMode.value = 'chat'
  resetContentScroll()
  sessionId.value = ''
  messages.value = []
  inputText.value = ''
  selectedFile.value = null
  closeSessionDrawer()
}
async function openHistorySession(item) {
  currentMode.value = 'chat'
  resetContentScroll()
  sessionId.value = item.sessionId
  closeSessionDrawer()
  loading.value = true
  try {
    const res = await productionPlannerAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载会话失败')
    applySessionState(extractState(res))
  } catch (error) {
    toast.error(error?.message || '加载会话失败')
  } finally {
    loading.value = false
  }
}
async function deleteHistorySession(item) {
  const res = await productionPlannerAiConversationApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS) return toast.error(res.message || '删除失败')
  localSessions.value = localSessions.value.filter((session) => session.sessionId !== item.sessionId)
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
}
function openSessionDrawer() {
  sessionDrawer.value?.open?.()
}
function closeSessionDrawer() {
  sessionDrawer.value?.close?.()
}
function loadLocalSessions() {
  const stored = uni.getStorageSync(LOCAL_SESSIONS_KEY)
  localSessions.value = Array.isArray(stored) ? stored.map(normalizeSessionSummary).filter((item) => item.sessionId && !isResidentSessionSummary(item)) : []
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
  syncSidebarSummaries()
}
async function syncSidebarSummaries() {
  const res = await productionPlannerAiConversationApi.listSidebarSummaries()
  if (res.code !== API_CODE_SUCCESS) return
  const remote = normalizeList(res.data).map(normalizeSessionSummary).filter((item) => item.sessionId && !isResidentSessionSummary(item))
  localSessions.value = remote.length ? remote : []
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
}
function saveLocalSession(item) {
  const normalized = normalizeSessionSummary(item)
  if (!normalized.sessionId || isResidentSessionSummary(normalized)) return
  localSessions.value = [normalized, ...localSessions.value.filter((session) => session.sessionId !== normalized.sessionId && !isResidentSessionSummary(session))].slice(0, 30)
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
}
function normalizeSessionSummary(item = {}) {
  const title = firstText(item.title, item.summary, item.preview, item.lastMessage, item.last_message, item.name, '排产人员对话')
  return {
    sessionId: firstText(item.sessionId, item.session_id, item.id, item.conversationId, item.conversation_id),
    title: title.length > 18 ? `${title.slice(0, 18)}...` : title,
    updatedAt: firstText(item.updatedAt, item.updated_at, item.lastMessageAt, item.last_message_at, item.createdAt, item.created_at, new Date().toISOString()),
    roleContextKey: firstText(item.roleContextKey, item.role_context_key, item.roleResident, item.role_resident)
  }
}
function isResidentSessionSummary(item = {}) {
  const title = firstText(item.title, item.name)
  const roleKey = firstText(item.roleContextKey, item.role_context_key, item.roleResident, item.role_resident)
  return title.includes('常驻会话') || roleKey === 'production_planner_resident'
}
function taskKey(task) {
  return firstText(task.id, task.taskId, task.task_id, task.businessId, task.business_id, JSON.stringify(task))
}
function taskTitle(task) {
  return displayValue(firstText(task.title, task.name, task.businessNo, task.business_no, task.workOrder, task.work_order, task.moldNo, task.mold_no), '排产待办')
}
function taskStageText(task) {
  return displayValue(firstText(task.statusLabel, task.status_label, task.stageName, task.stage_name, task.status), '待处理')
}
function taskMeta(task) {
  return [
    { label: '工单', value: displayValue(firstText(task.workOrder, task.work_order, task.orderNo, task.order_no)) },
    { label: '模号/零件', value: displayValue(firstText(task.moldNo, task.mold_no, task.partName, task.part_name, task.item)) },
    { label: '工序/设备', value: displayValue(firstText(task.operationName, task.operation_name, task.processName, task.process_name, task.machineName, task.machine_name)) }
  ]
}
function orderRowKey(row) {
  return firstText(row.id, row.workOrder, row.work_order, row.orderNo, row.order_no, row.item, JSON.stringify(row))
}
function messageKey(message, index) {
  return firstText(message.id, message.messageId, `${message.role}-${index}`)
}
function widgetTitle(widget) {
  return displayValue(firstText(widget.title, widget.name, widget.label), '排产结果')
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
function widgetStats(widget = {}) {
  return normalizeList(widget.stats || widget.metrics).map((item) => ({
    label: firstText(item.label, item.title, item.name),
    value: displayValue(firstText(item.value, item.count, item.total), '0')
  })).filter((item) => item.label)
}
function widgetSections(widget = {}) {
  return normalizeList(widget.sections || widget.groups).map((section) => ({
    title: firstText(section.title, section.name, section.label, '结果'),
    rows: normalizeList(section.rows || section.items || section.data)
  })).filter((section) => section.rows.length)
}
function widgetActions(widget = {}) {
  return normalizeList(widget.actions || widget.uiActions || widget.ui_actions).map((action) => ({
    ...action,
    id: firstText(action.id, action.actionId, action.action_id, action.key),
    label: firstText(action.label, action.title, action.name, action.text),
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
    uni.showToast({ title: '已提交定标审批', icon: 'success' })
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
function costSheetPreplanProgressDataFromWidget(widget) {
  const source = record(widget)
  if (!source || firstText(source.type) !== 'production_cost_sheet_preplan_progress') return null
  return record(source.data) || source
}
function normalizeCostSheetPreview(response = {}, fallbackFileName = '核算清单') {
  const source = record(response.data) || record(response.preview) || record(response.workbook) || response
  const fileInfo = record(source.file) || {}
  const sheetsValue = normalizeList(source.sheets || source.sheetList || source.sheet_list || source.worksheets)
  const fallbackRows = normalizeList(source.rows || source.previewRows || source.preview_rows || source.dataRows || source.data_rows || source.records || source.tableRows || source.table_rows)
  const fallbackSheet = !sheetsValue.length && fallbackRows.length ? [source] : []
  const sheets = (sheetsValue.length ? sheetsValue : fallbackSheet).map(normalizeCostSheetSheet)
  return {
    fileName: firstText(source.fileName, source.file_name, source.originalFilename, source.original_filename, source.name, source.title, fileInfo.fileName, fileInfo.file_name, fileInfo.originalFilename, fileInfo.original_filename, fallbackFileName),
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
function openCostSheetPreview(preview = {}) {
  activeCostSheetPreview.value = preview
  costSheetPreviewDialog.value?.open?.()
}
function closeCostSheetPreview() {
  costSheetPreviewDialog.value?.close?.()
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
function costSheetProgressPercent(progress = {}) {
  return Math.max(4, Math.min(100, numberValue(progress.percent || progress.progress || progress.rate, 8)))
}
function costSheetProgressStatus(progress = {}) {
  return firstText(progress.status, progress.message, progress.stepName, progress.step_name, '正在进行预排产')
}
function costSheetPreplanSummary(result = {}) {
  return record(result.summary) || {}
}
function costSheetCount(summary, ...keys) {
  for (const key of keys) {
    const number = numberValue(summary?.[key], NaN)
    if (Number.isFinite(number)) return number
  }
  return 0
}
function costSheetPreplanFileName(result = {}) {
  return displayValue(firstText(result.fileName, result.file_name, result.name), '核算清单')
}
function costSheetPreplanStats(result = {}) {
  const summary = costSheetPreplanSummary(result)
  const generated = normalizeList(result.generatedPreplans || result.generated_preplans)
  const formalResult = record(result.formalResult || result.formal_result) || {}
  const retained = normalizeList(result.retainedPreplans || result.retained_preplans).length
    ? normalizeList(result.retainedPreplans || result.retained_preplans)
    : normalizeList(formalResult.retainedDetails || formalResult.retained_details)
  const approvalRows = costSheetApprovalRows(result)
  const suggestedApprovalRows = approvalRows.filter((row) => normalizeList(row.outsourceItems || row.outsource_items).length > 0)
  return [
    { label: '识别', value: costSheetCount(summary, 'totalRows', 'total_rows') },
    { label: '命中', value: costSheetCount(summary, 'matchedPartCount', 'matched_part_count') },
    { label: '预排产', value: costSheetCount(summary, 'generatedPreplanCount', 'generated_preplan_count') || generated.length },
    { label: '正式排程', value: costSheetCount(summary, 'formalScheduleCount', 'formal_schedule_count') },
    { label: '保留预排', value: costSheetCount(summary, 'retainedPreplanCount', 'retained_preplan_count') || retained.length },
    { label: '待确认', value: costSheetCount(summary, 'outsourceApprovalCount', 'outsource_approval_count') || approvalRows.length },
    { label: '委外建议', value: suggestedApprovalRows.length },
    { label: '跳过', value: costSheetCount(summary, 'skippedCount', 'skipped_count') || normalizeList(result.skippedDetails || result.skipped_details).length }
  ]
}
function costSheetApprovalRows(result = {}) {
  const generated = normalizeList(result.generatedPreplans || result.generated_preplans)
  const formalResult = record(result.formalResult || result.formal_result) || {}
  const retained = normalizeList(result.retainedPreplans || result.retained_preplans).length
    ? normalizeList(result.retainedPreplans || result.retained_preplans)
    : normalizeList(formalResult.retainedDetails || formalResult.retained_details)
  const approvals = normalizeList(result.outsourceApprovals || result.outsource_approvals)
  if (approvals.length) return approvals
  if (retained.length) return retained
  return generated
}
function costSheetPreplanSections(result = {}) {
  const formalResult = record(result.formalResult || result.formal_result) || {}
  const generated = normalizeList(result.generatedPreplans || result.generated_preplans)
  const retained = normalizeList(result.retainedPreplans || result.retained_preplans).length
    ? normalizeList(result.retainedPreplans || result.retained_preplans)
    : normalizeList(formalResult.retainedDetails || formalResult.retained_details)
  const approvals = costSheetApprovalRows(result)
  const skipped = normalizeList(result.skippedDetails || result.skipped_details)
  const suggested = approvals.filter((row) => normalizeList(row.outsourceItems || row.outsource_items).length > 0).length
  return [
    { title: '预排产明细', rows: generated, count: generated.length, actionText: '打开弹窗', emptyText: '暂无预排产明细', variant: 'preplan' },
    { title: '保留预排产', rows: retained, count: retained.length, actionText: '打开弹窗', emptyText: '暂无保留预排产明细', variant: 'retained' },
    { title: '委外审批', rows: approvals, count: approvals.length, actionText: suggested ? `${suggested} 个委外建议` : '打开弹窗', extra: suggested ? `${suggested} 个委外建议` : '', emptyText: '暂无委外审批明细', variant: 'approval' },
    { title: '跳过原因', rows: skipped, count: skipped.length, actionText: '打开弹窗', emptyText: '暂无跳过原因', variant: 'skipped' }
  ]
}
function openPreplanDialog(section = {}) {
  activePreplanSection.value = {
    ...section,
    rows: normalizeList(section.rows)
  }
  preplanDueOpen.value = false
  preplanAddOpen.value = false
  openedSkippedGroups.value = []
  preplanDialog.value?.open?.()
}
function closePreplanDialog() {
  preplanDialog.value?.close?.()
}
function preplanDialogToolbarText(section = {}) {
  if (section.variant === 'approval') {
    const rows = normalizeList(section.rows)
    const suggested = rows.filter((row) => costSheetOutsourceItems(row).length > 0).length
    return `${rows.length} 个待确认，${suggested} 个委外建议`
  }
  return `${numberValue(section.count, 0)} 条明细`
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
function costSheetPreplanOperations(row = {}) {
  return normalizeList(row.operationItems || row.operation_items || row.operations || row.operationDetails || row.operation_details || row.operationList || row.operation_list || row.processes || row.process_list || row.routeOperations || row.route_operations)
}
function costSheetOutsourceItems(row = {}) {
  return normalizeList(row.outsourceItems || row.outsource_items || row.outsourceOperations || row.outsource_operations || row.suggestions || row.suggestionItems)
}
function costSheetIsOutsourceApprovalDone(row = {}) {
  const status = firstText(row.approvalStatus, row.approval_status, row.status, row.preplanStatus, row.preplan_status).toLowerCase()
  return ['approved', 'done', 'completed', 'converted', '已审批', '已完成', '已转正式'].some((keyword) => status.includes(keyword)) ||
    Boolean(row.convertedWorkOrderId || row.converted_work_order_id || firstText(row.convertedWorkOrderNo, row.converted_work_order_no, row.workOrderNo, row.work_order_no))
}
function costSheetApprovalStatusText(row = {}) {
  if (costSheetIsOutsourceApprovalDone(row)) return '已审批'
  const selected = costSheetOutsourceItems(row).length
  return selected > 0 ? `委外 ${selected} 项` : '不委外'
}
function costSheetOutsourceItemText(item = {}) {
  const target = firstText(item.targetName, item.target_name, item.operationName, item.operation_name, item.operation)
  const reason = firstText(item.reason, item.outsourceReason, item.outsource_reason)
  return [target, reason].filter(Boolean).join('：') || '-'
}
function costSheetApprovalProcessText(row = {}) {
  const items = costSheetOutsourceItems(row)
  if (items.length) return items.map(costSheetOutsourceItemText).join('；')
  const firstOperation = costSheetPreplanOperations(row)[0]
  return firstOperation ? costSheetOperationText(firstOperation) : '未识别默认委外，确认后转内部正式排产'
}
function costSheetApprovalReason(row = {}) {
  const firstItem = costSheetOutsourceItems(row)[0] || {}
  return firstText(row.reason, row.outsourceReason, row.outsource_reason, firstItem.reason, firstItem.outsourceReason, firstItem.outsource_reason, '生管审批选择了委外')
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
function costSheetOperationSuggested(row = {}, operation = {}) {
  const operationCode = normalizeMatchText(firstText(operation.operationNo, operation.operation_no, operation.targetCode, operation.target_code))
  const operationName = normalizeMatchText(firstText(operation.operationName, operation.operation_name, operation.operation))
  const operationText = normalizeMatchText(costSheetOperationText(operation))
  return costSheetOutsourceItems(row).some((item) => {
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
function costSheetPreplanRowTitle(row = {}) {
  return [firstText(row.moldNo, row.mold_no), firstText(row.partNo, row.part_no), firstText(row.partName, row.part_name), firstText(row.preplanNo, row.preplan_no, row.orderNo, row.order_no, row.workOrderNo, row.work_order_no)]
    .filter(Boolean)
    .join(' / ') || displayValue(firstText(row.title, row.name), '-')
}
function costSheetPreplanPartLabel(row = {}) {
  const partNo = firstText(row.partNo, row.part_no, row.partCode, row.part_code, row.itemNo, row.item_no, row.itemCode, row.item_code)
  if (partNo) return `零件号：${partNo}`
  return displayValue(firstText(row.description, row.summary, row.note), '暂无明细')
}
function costSheetPreplanRowDesc(row = {}, variant = '') {
  if (variant === 'skipped') return displayValue(firstText(row.reason, row.skipReason, row.skip_reason, row.message), '暂无原因')
  const process = firstText(row.processName, row.process_name, row.operationName, row.operation_name, row.process)
  const device = firstText(row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource)
  const status = firstText(row.statusLabel, row.status_label, row.status)
  return [process, device, status].filter(Boolean).join(' · ') || displayValue(firstText(row.description, row.summary, row.note), '暂无明细')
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
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => { scrollIntoView.value = 'message-bottom' })
  })
}
function resetContentScroll() {
  scrollIntoView.value = ''
  contentScrollTop.value = 1
  nextTick(() => { contentScrollTop.value = 0 })
}
async function initPage() {
  const ok = await authGuard(['ai:procurementConversation:productionPlanner', 'scheduling:smart:list'], ['production_planner'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await openTodo()
}
onLoad(initPage)
onShow(() => {
  if (initialized.value && currentMode.value === 'todo') loadRoleQueue()
  if (initialized.value && currentMode.value === 'orderCenter') loadProductionOrders()
})
</script>

<style scoped>
.page { width:100vw; height:100vh; min-height:0; background:#f4f7fb; overflow:hidden; color:#0f172a; box-sizing:border-box; }
:global(html),:global(body),:global(uni-page-body),:global(uni-page-wrapper),:global(uni-page) { width:100%; height:100%; overflow:hidden !important; }
:global(::-webkit-scrollbar) { width:0 !important; height:0 !important; display:none !important; }
.chat-head { position:fixed; left:0; right:0; top:44px; z-index:80; min-height:108rpx; padding:18rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; gap:14rpx; box-sizing:border-box; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:4rpx; font-size:22rpx; color:#64748b; }
.icon-btn { width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:0; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.menu-btn { background:transparent; }
.mode-tabs { position:fixed; left:0; right:0; top:calc(44px + 108rpx); z-index:79; height:112rpx; padding:24rpx 20rpx 14rpx; background:#eef3f9; border-bottom:1rpx solid #dbe4ef; display:grid; grid-template-columns:repeat(3,1fr); gap:10rpx; box-sizing:border-box; }
.mode-tab { min-width:0; height:70rpx; min-height:70rpx; margin:0; padding:0 8rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.mode-tab text { color:#334155; font-size:24rpx; font-weight:800; }
.mode-tab.active { background:#dde7f3; }
.content-scroll { position:fixed; left:0; right:0; top:calc(44px + 220rpx); bottom:0; z-index:1; height:auto; min-height:0; margin-top:0; box-sizing:border-box; overflow:hidden; scrollbar-width:none; -ms-overflow-style:none; overscroll-behavior:contain; }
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
.task-card,.order-panel,.composer-card { width:100%; max-width:100%; min-width:0; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; box-shadow:0 10rpx 28rpx rgba(15,23,42,.05); box-sizing:border-box; overflow:hidden; }
.task-card { padding:20rpx; }
.task-card-head { align-items:flex-start; }
.task-card-head > view { flex:1; min-width:0; }
.tag-row { display:flex; gap:8rpx; margin-bottom:10rpx; flex-wrap:wrap; }
.tag { padding:4rpx 12rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; }
.tag.warning { border:1rpx solid #fed7aa; color:#c2410c; background:#fff7ed; }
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
.new-chat-home { width:100%; max-width:960rpx; min-height:calc(100vh - 44px - 220rpx - 40rpx); margin:0 auto; display:flex; flex-direction:column; box-sizing:border-box; }
.new-chat-title-wrap { padding-top:78rpx; text-align:center; }
.new-chat-title { display:block; font-size:46rpx; line-height:1.25; font-weight:900; }
.prompt-group { margin-top:30rpx; padding:0 0 24rpx; border-bottom:1rpx solid #e2e8f0; display:grid; grid-template-columns:160rpx 1fr; align-items:center; gap:16rpx; text-align:left; }
.prompt-group-title { color:#3b6ea8; font-size:23rpx; line-height:1.4; font-weight:800; }
.prompt-list { min-width:0; display:flex; flex-wrap:wrap; justify-content:flex-end; gap:12rpx; }
.prompt-chip { width:auto; max-width:100%; min-height:56rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#f8fafc; color:#0f172a; font-size:22rpx; line-height:56rpx; font-weight:500; box-sizing:border-box; }
.prompt-chip text { display:block; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.composer-card { margin-top:auto; margin-bottom:18rpx; padding:18rpx 22rpx; min-height:210rpx; border-radius:28rpx; display:grid; gap:14rpx; }
.quick-action-row { display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; }
.quick-action-btn { width:auto; height:58rpx; min-height:58rpx; margin:0; padding:0 20rpx; border:1rpx solid #d6e2f0; border-radius:999rpx; background:linear-gradient(180deg,#ffffff 0%,#f7faff 100%); color:#334155; font-size:22rpx; font-weight:900; line-height:1; display:flex; align-items:center; justify-content:center; gap:8rpx; box-shadow:0 6rpx 14rpx rgba(15,23,42,.05); }
.quick-action-btn text { white-space:nowrap; }
.home-input { width:100%; min-height:108rpx; padding-top:0; color:#334155; font-size:28rpx; line-height:1.45; }
.composer-footer { display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; justify-content:flex-start; }
.sheet-toggle { flex:0 0 auto; min-width:0; height:58rpx; padding:5rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#eef3f9; display:flex; gap:4rpx; box-sizing:border-box; }
.sheet-toggle button { width:auto; height:46rpx; min-height:46rpx; margin:0; padding:0 18rpx; border:0; border-radius:999rpx; background:transparent; color:#64748b; font-size:21rpx; font-weight:900; line-height:1; display:flex; align-items:center; justify-content:center; white-space:nowrap; }
.sheet-toggle button.active { background:#fff; color:#1d4ed8; box-shadow:0 5rpx 12rpx rgba(15,23,42,.08); }
.attach-btn,.round-send { flex:0 0 auto; width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:0; border-radius:50%; display:flex; align-items:center; justify-content:center; }
.attach-btn { margin-left:auto; background:#eff6ff; }
.round-send { background:#111827; }
.round-send[disabled] { background:#e5e7eb; opacity:1; }
.file-chip { display:flex; align-items:center; gap:8rpx; padding:10rpx 12rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; }
.file-chip text { flex:1; min-width:0; color:#334155; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.file-chip button { width:42rpx; height:42rpx; min-height:42rpx; margin:0; padding:0; border:0; background:transparent; }
.hint-text { display:block; margin-top:18rpx; color:#64748b; font-size:21rpx; }
.chat-page { min-height:100%; padding-bottom:calc(300rpx + env(safe-area-inset-bottom)); box-sizing:border-box; }
.chat-page.is-empty-chat { padding-bottom:0; }
.message-row { display:flex; align-items:flex-start; margin-bottom:26rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { width:62rpx; height:62rpx; margin:0 12rpx; border-radius:50%; background:#3f7568; display:flex; align-items:center; justify-content:center; flex:0 0 auto; }
.is-user .avatar { background:#2563eb; }
.avatar text { color:#fff; font-size:22rpx; font-weight:900; }
.bubble-wrap { max-width:86%; min-width:0; }
.is-user .bubble-wrap { display:flex; flex-direction:column; align-items:flex-end; }
.message-meta { display:flex; gap:10rpx; margin-bottom:8rpx; color:#64748b; font-size:20rpx; }
.bubble { display:inline-block; max-width:100%; padding:18rpx 22rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; }
.is-user .bubble { background:#2563eb; }
.message-content { display:block; color:#334155; font-size:26rpx; line-height:1.55; white-space:pre-wrap; word-break:break-word; }
.is-user .message-content { color:#fff; }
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
.agent-primary-action { width:100%; padding:14rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f1f5f9; box-sizing:border-box; text-align:left; }
.agent-primary-action.is-inquiry-link { border-color:#c7d7ec; background:#f7fafd; box-shadow:0 6rpx 14rpx rgba(15,23,42,.04); }
.agent-primary-action:active { background:#eaf2ff; }
.agent-primary-action > view { width:100%; display:flex; align-items:center; justify-content:flex-start; gap:10rpx; min-width:0; }
.agent-primary-action > view text { flex:1; min-width:0; color:#0f172a; font-size:22rpx; line-height:1.35; font-weight:900; text-align:left; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.agent-primary-action.is-inquiry-link > view text { color:#061a38; }
.agent-primary-action > text { display:block; margin-top:6rpx; padding-left:30rpx; color:#64748b; font-size:20rpx; line-height:1.35; text-align:left; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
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
.planner-picker-tabs { width:max-content; padding:4rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#f8fafc; display:flex; gap:4rpx; }
.planner-picker-tabs button { width:auto; height:42rpx; min-height:42rpx; margin:0; padding:0 22rpx; border:0; border-radius:999rpx; background:transparent; color:#64748b; font-size:21rpx; font-weight:900; line-height:42rpx; }
.planner-picker-tabs button.active { background:#fff; color:#166534; box-shadow:0 2rpx 8rpx rgba(15,23,42,.08); }
.picker-search { height:66rpx; min-height:66rpx; padding:0 14rpx; border:1rpx solid #cbd5e1; border-radius:12rpx; background:#fff; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.picker-search input { flex:1; min-width:0; height:62rpx; color:#0f172a; font-size:22rpx; }
.picker-search button { flex:0 0 auto; width:46rpx; height:46rpx; min-height:46rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.picker-list { flex:1; min-height:0; height:100%; }
.picker-item { width:100%; min-height:84rpx; margin:0 0 12rpx; padding:14rpx 16rpx; border:1rpx solid transparent; border-radius:14rpx; background:#f1f5f9; text-align:left; display:grid; gap:6rpx; box-sizing:border-box; }
.picker-item.active { border-color:#93c5fd; background:#eff6ff; }
.picker-item text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-item text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.planner-picker-right { display:flex; flex-direction:column; gap:18rpx; }
.picker-current,.picker-detail-card { border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-sizing:border-box; }
.picker-current { flex:0 0 auto; padding:18rpx 20rpx; display:grid; gap:8rpx; }
.picker-current text:first-child,.picker-detail-head text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.picker-current text:last-child { color:#64748b; font-size:22rpx; line-height:1.4; }
.picker-detail-card { flex:1; min-height:0; padding:18rpx; display:flex; flex-direction:column; }
.picker-detail-head { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.picker-detail-head text:last-child { color:#64748b; font-size:21rpx; }
.picker-detail-list { flex:1; min-height:0; height:100%; margin-top:14rpx; }
.picker-detail-row { margin-bottom:10rpx; padding:14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; display:grid; grid-template-columns:1.1fr 1.1fr 1fr 1fr; gap:8rpx; box-sizing:border-box; }
.picker-detail-row text { min-width:0; color:#334155; font-size:20rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-detail-row text:first-child { color:#0f172a; font-weight:900; }
.picker-state { padding:22rpx; border:1rpx dashed #cbd5e1; border-radius:12rpx; background:#f8fafc; color:#64748b; font-size:22rpx; line-height:1.45; }
.picker-action-grid { flex:0 0 auto; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:12rpx; }
.picker-action-grid button { height:64rpx; min-height:64rpx; margin:0; border:1rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; color:#1d4ed8; font-size:22rpx; line-height:64rpx; font-weight:900; }
.picker-action-grid button:disabled { border-color:#e2e8f0; background:#f1f5f9; color:#94a3b8; }
.gantt-dialog { width:min(92vw, 1760rpx); height:min(88vh, 980rpx); border-radius:18rpx; background:#fff; overflow:hidden; box-shadow:0 30rpx 90rpx rgba(15,23,42,.24); display:flex; flex-direction:column; }
.gantt-dialog-head { height:72rpx; padding:0 28rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.gantt-dialog-head text { color:#0f172a; font-size:28rpx; font-weight:900; }
.gantt-dialog-head button { width:52rpx; height:52rpx; margin:0; padding:0; border:0; border-radius:50%; background:#fff; display:flex; align-items:center; justify-content:center; }
.gantt-dialog-tabs { padding:18rpx 28rpx 12rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; display:flex; align-items:center; gap:8rpx; box-sizing:border-box; }
.gantt-dialog-tabs button { height:46rpx; min-height:46rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#0f172a; font-size:22rpx; line-height:46rpx; font-weight:900; }
.gantt-dialog-tabs button.wide { padding:0 24rpx; }
.gantt-dialog-tabs button.active { background:#2f7a68; border-color:#2f7a68; color:#fff; }
.gantt-dialog-filters { margin-left:auto; display:flex; align-items:center; gap:10rpx; min-width:0; }
.gantt-dialog-filters text { max-width:620rpx; height:42rpx; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#94a3b8; font-size:21rpx; line-height:42rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.gantt-dialog-filters button { width:42rpx; padding:0; }
.gantt-dialog-body { flex:1; min-height:0; margin:14rpx 28rpx 28rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; overflow:hidden; display:flex; flex-direction:column; }
.gantt-dialog-toolbar { min-height:64rpx; padding:18rpx 22rpx; display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.gantt-dialog-toolbar text { display:block; }
.gantt-dialog-toolbar text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.gantt-dialog-toolbar text:last-child { margin-top:6rpx; color:#64748b; font-size:20rpx; }
.gantt-dialog-toolbar button { height:38rpx; min-height:38rpx; margin:0; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#334155; font-size:20rpx; line-height:38rpx; }
.gantt-empty { flex:1; min-height:420rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14rpx; color:#334155; font-size:23rpx; }
.gantt-chart-scroll { flex:1; min-height:0; border-top:1rpx solid #e2e8f0; }
.gantt-chart-table { padding:18rpx; box-sizing:border-box; }
.gantt-chart-head,.gantt-chart-row { display:grid; grid-template-columns:260rpx 300rpx 200rpx 1fr; align-items:center; gap:12rpx; min-height:56rpx; border-bottom:1rpx solid #e2e8f0; }
.gantt-chart-head text { color:#64748b; font-size:21rpx; font-weight:900; }
.gantt-chart-row text { color:#0f172a; font-size:21rpx; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.gantt-mini-track { height:28rpx; border-radius:999rpx; background:#eef2f7; overflow:hidden; }
.gantt-mini-bar { min-width:56rpx; height:100%; border-radius:999rpx; background:#2563eb; display:flex; align-items:center; justify-content:center; }
.gantt-mini-bar text { padding:0 12rpx; color:#fff; font-size:18rpx; font-weight:900; }
.cost-sheet-preplan-card { margin-top:14rpx; padding:16rpx; border:1rpx solid #d8e2ee; border-radius:14rpx; background:#f0f5fa; box-sizing:border-box; box-shadow:0 8rpx 18rpx rgba(15,23,42,.04); }
.cost-sheet-preplan-head { display:flex; align-items:center; gap:12rpx; min-width:0; }
.cost-sheet-preplan-icon { flex:0 0 auto; width:52rpx; height:52rpx; border-radius:13rpx; background:#dcefe8; display:flex; align-items:center; justify-content:center; }
.cost-sheet-preplan-head > view:nth-child(2) { flex:1; min-width:0; display:grid; gap:4rpx; }
.cost-sheet-preplan-head text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-preplan-head text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; }
.cost-sheet-open-btn { flex:0 0 auto; width:auto; height:52rpx; min-height:52rpx; margin:0; padding:0 16rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#dbeafe; color:#1d4ed8; font-size:20rpx; font-weight:900; line-height:52rpx; }
.cost-sheet-preview-summary { min-height:58rpx; margin-top:14rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.cost-sheet-preview-summary text:first-child { flex:0 0 auto; color:#0f172a; font-size:21rpx; font-weight:900; }
.cost-sheet-preview-summary text:nth-child(2) { flex:1; min-width:0; color:#64748b; font-size:20rpx; text-align:right; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-stat-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8rpx; }
.cost-sheet-stat-grid view { min-width:0; padding:10rpx 8rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; box-sizing:border-box; }
.cost-sheet-stat-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-stat-grid text:first-child { color:#64748b; font-size:25rpx; line-height:1.1; font-weight:900; }
.cost-sheet-stat-grid text:last-child { margin-top:4rpx; color:#64748b; font-size:18rpx; line-height:1.2; }
.cost-sheet-section-list { margin-top:14rpx; display:grid; gap:10rpx; }
.cost-sheet-section { border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; overflow:hidden; }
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
.cost-sheet-preview-dialog { width:calc(100vw - 64rpx); max-width:1500rpx; height:82vh; max-height:82vh; border-radius:18rpx; background:#fff; box-shadow:0 30rpx 90rpx rgba(15,23,42,.28); display:flex; flex-direction:column; overflow:hidden; }
.preview-dialog-head { flex:0 0 auto; padding:24rpx 28rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.preview-dialog-head > view { flex:1; min-width:0; display:grid; gap:6rpx; }
.preview-dialog-head text:first-child { color:#15803d; font-size:21rpx; font-weight:900; }
.preview-dialog-head text:last-child { color:#0f172a; font-size:32rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preview-dialog-head button { width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.preview-dialog-stats { flex:0 0 auto; padding:16rpx 28rpx; border-bottom:1rpx solid #e2e8f0; display:flex; flex-wrap:wrap; gap:12rpx; }
.preview-dialog-stats text { padding:8rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#f8fafc; color:#334155; font-size:21rpx; font-weight:800; }
.preview-dialog-body { flex:1; min-height:0; height:100%; padding:18rpx 28rpx; box-sizing:border-box; }
.preview-sheet { display:grid; gap:12rpx; }
.preview-sheet-head { min-height:54rpx; display:flex; align-items:center; justify-content:space-between; gap:20rpx; }
.preview-sheet-head text:first-child { flex:0 0 auto; color:#0f172a; font-size:25rpx; font-weight:900; }
.preview-sheet-head text:last-child { flex:1; min-width:0; color:#64748b; font-size:21rpx; text-align:right; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preview-table { border:1rpx solid #dbe4ef; border-radius:12rpx; overflow:hidden; background:#fff; }
.preview-row { min-height:56rpx; display:grid; grid-auto-flow:column; grid-auto-columns:minmax(150rpx, 1fr); border-bottom:1rpx solid #e2e8f0; }
.preview-row text { min-width:0; padding:12rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preview-head { background:#f8fafc; }
.preview-head text { color:#64748b; font-weight:900; }
.preview-dialog-foot { flex:0 0 auto; padding:12rpx 28rpx; border-top:1rpx solid #e2e8f0; }
.preview-dialog-foot text { color:#64748b; font-size:20rpx; }
.preplan-dialog { width:calc(100vw - 64rpx); max-width:980rpx; height:70vh; max-height:70vh; border-radius:18rpx; background:#fff; box-shadow:0 30rpx 90rpx rgba(15,23,42,.28); display:flex; flex-direction:column; overflow:hidden; }
.preplan-dialog-head { flex:0 0 auto; padding:22rpx 26rpx 20rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:20rpx; }
.preplan-dialog-kicker { display:block; color:#64748b; font-size:21rpx; line-height:1.3; }
.preplan-dialog-title { display:block; margin-top:6rpx; color:#0f172a; font-size:34rpx; line-height:1.25; font-weight:900; }
.preplan-dialog-close { flex:0 0 auto; width:62rpx; height:62rpx; min-height:62rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.preplan-dialog-toolbar { flex:0 0 auto; min-height:82rpx; padding:0 26rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.preplan-dialog-toolbar text { color:#0f172a; font-size:24rpx; font-weight:900; }
.preplan-dialog-toolbar text + text { color:#64748b; font-size:22rpx; font-weight:700; }
.preplan-dialog-actions { flex:0 0 auto; display:flex; align-items:center; gap:12rpx; }
.preplan-dialog-actions button { height:44rpx; min-height:44rpx; margin:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:20rpx; font-weight:800; line-height:44rpx; }
.preplan-dialog-body { flex:1; min-height:0; height:100%; padding:18rpx 26rpx 24rpx; box-sizing:border-box; background:#fff; }
.preplan-dialog-empty { padding:40rpx 24rpx; border:1rpx dashed #cbd5e1; border-radius:14rpx; background:#f8fafc; color:#64748b; font-size:24rpx; text-align:center; }
.preplan-detail-card { padding:18rpx; margin-bottom:14rpx; border-radius:14rpx; background:#f1f5f9; box-sizing:border-box; }
.preplan-detail-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.preplan-detail-subtitle { display:block; margin-top:8rpx; color:#334155; font-size:21rpx; line-height:1.35; word-break:break-word; }
.preplan-detail-part { display:block; margin-top:10rpx; color:#0f172a; font-size:22rpx; line-height:1.35; font-weight:800; word-break:break-word; }
.preplan-operation-list { margin-top:14rpx; padding-left:12rpx; border-left:2rpx solid #d6e4f3; display:grid; gap:8rpx; }
.preplan-operation-row { min-height:56rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; align-items:center; box-sizing:border-box; }
.preplan-operation-row text { min-width:0; color:#64748b; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-operation-empty { margin-top:14rpx; padding:14rpx; border:1rpx dashed #cbd5e1; border-radius:10rpx; background:#fff; color:#94a3b8; font-size:21rpx; }
.preplan-outsource-list { margin-top:14rpx; display:grid; gap:8rpx; }
.preplan-outsource-list view { padding:12rpx 14rpx; border:1rpx solid #fed7aa; border-radius:10rpx; background:#fff7ed; display:grid; gap:4rpx; }
.preplan-outsource-list text:first-child { color:#0f172a; font-size:21rpx; font-weight:900; }
.preplan-outsource-list text:last-child { color:#9a3412; font-size:20rpx; }
.preplan-due-panel { margin-bottom:14rpx; padding:16rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; display:grid; gap:10rpx; }
.preplan-due-panel text { color:#64748b; font-size:21rpx; font-weight:800; }
.preplan-due-panel input { width:50%; min-width:360rpx; height:48rpx; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:22rpx; box-sizing:border-box; }
.preplan-add-panel { margin-bottom:14rpx; padding:14rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; gap:12rpx; }
.preplan-add-panel text { color:#64748b; font-size:21rpx; font-weight:800; }
.preplan-add-panel button { height:44rpx; min-height:44rpx; margin:0; padding:0 18rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; color:#334155; font-size:20rpx; line-height:44rpx; }
.preplan-add-panel button.active { border-color:#93c5fd; background:#eff6ff; color:#1d4ed8; }
.preplan-approval-card { position:relative; padding:16rpx; margin-bottom:10rpx; border-radius:12rpx; background:#eef3f8; box-sizing:border-box; }
.preplan-approval-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.preplan-approval-head text:first-child { flex:1; min-width:0; color:#0f172a; font-size:22rpx; font-weight:900; line-height:1.35; word-break:break-word; }
.preplan-approval-head text:last-child { flex:0 0 auto; color:#1d4ed8; font-size:20rpx; font-weight:900; }
.preplan-approval-process { display:block; margin-top:8rpx; color:#64748b; font-size:21rpx; line-height:1.35; word-break:break-word; }
.preplan-reason-field { margin-top:12rpx; display:grid; gap:8rpx; }
.preplan-reason-field text { color:#64748b; font-size:20rpx; font-weight:800; }
.preplan-reason-field input { height:46rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#64748b; font-size:21rpx; box-sizing:border-box; }
.preplan-operation-choice-list { margin-top:10rpx; display:flex; flex-wrap:wrap; gap:8rpx; }
.preplan-operation-choice { height:38rpx; min-height:38rpx; margin:0; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#f8fafc; color:#94a3b8; font-size:20rpx; line-height:38rpx; }
.preplan-operation-choice.active { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.preplan-approval-actions { margin-top:12rpx; display:flex; gap:10rpx; }
.preplan-approval-actions button { height:40rpx; min-height:40rpx; margin:0; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#334155; font-size:20rpx; line-height:40rpx; }
.preplan-approval-footer { position:sticky; right:0; bottom:0; padding:14rpx 0 0; display:flex; justify-content:flex-end; background:linear-gradient(180deg, rgba(255,255,255,0), #fff 30%); }
.preplan-approval-footer button { height:48rpx; min-height:48rpx; margin:0; padding:0 22rpx; border:0; border-radius:10rpx; background:#7da2f8; color:#fff; font-size:22rpx; font-weight:900; line-height:48rpx; }
.preplan-skip-group { margin-bottom:12rpx; }
.preplan-skip-summary { min-height:56rpx; padding:0 14rpx; border-radius:10rpx; background:#eef3f8; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.preplan-skip-summary > text { flex:1; min-width:0; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-skip-summary > view { flex:0 0 auto; display:flex; align-items:center; gap:8rpx; color:#64748b; }
.preplan-skip-summary > view text { color:#64748b; font-size:21rpx; }
.preplan-skip-list { margin-top:8rpx; display:grid; gap:8rpx; }
.preplan-skip-row { padding:14rpx 16rpx; border-radius:10rpx; background:#f8fafc; }
.preplan-skip-row text { color:#0f172a; font-size:21rpx; font-weight:800; line-height:1.35; word-break:break-word; }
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
.session-drawer { width:560rpx; max-width:82vw; height:100vh; padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.drawer-head { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.drawer-title { font-size:30rpx; font-weight:900; color:#0f172a; }
.drawer-nav { flex:0 0 auto; padding:18rpx 0; border-bottom:1rpx solid #e2e8f0; }
.drawer-link { width:100%; height:72rpx; min-height:72rpx; margin:0 0 10rpx; padding:0 18rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:flex-start; }
.drawer-link.active { background:#dde7f3; }
.drawer-link text { margin-left:12rpx; font-size:25rpx; font-weight:800; color:#334155; }
.drawer-section { flex:1; min-height:0; padding-top:18rpx; overflow:auto; }
.drawer-section-title { display:flex; align-items:center; padding:0 14rpx 12rpx; }
.drawer-section-title text { margin-left:10rpx; color:#64748b; font-size:24rpx; font-weight:900; }
.session-empty { padding:24rpx 14rpx; color:#94a3b8; font-size:23rpx; }
.session-group { margin-bottom:18rpx; }
.session-group-title { display:block; padding:8rpx 14rpx 10rpx; color:#94a3b8; font-size:21rpx; line-height:1.35; }
.session-item { min-height:72rpx; padding:12rpx 10rpx 12rpx 18rpx; border-radius:14rpx; display:flex; align-items:center; background:transparent; }
.session-item.active { background:#eaf2ff; }
.session-item-main { flex:1; min-width:0; }
.session-title { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.session-time { display:block; margin-top:4rpx; color:#94a3b8; font-size:21rpx; }
.session-delete { flex:0 0 auto; width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:0; border-radius:50%; background:transparent; display:flex; align-items:center; justify-content:center; }
button::after { border:0; }
@media screen and (max-width: 430px) {
  .metrics-grid { grid-template-columns:1fr; }
  .widget-stat-grid { grid-template-columns:repeat(2, minmax(0, 1fr)); }
  .cost-sheet-stat-grid { grid-template-columns:repeat(2, minmax(0, 1fr)); }
  .cost-sheet-preplan-head { align-items:flex-start; }
  .cost-sheet-open-btn { height:46rpx; min-height:46rpx; padding:0 12rpx; font-size:19rpx; line-height:46rpx; }
  .cost-sheet-preview-summary { align-items:flex-start; min-height:64rpx; padding:10rpx 12rpx; }
  .cost-sheet-preview-summary text:nth-child(2) { text-align:left; white-space:normal; }
  .cost-sheet-preview-dialog { width:calc(100vw - 36rpx); height:78vh; max-height:78vh; border-radius:16rpx; }
  .preview-dialog-head { padding:20rpx 22rpx; }
  .preview-dialog-head text:last-child { font-size:28rpx; }
  .preview-dialog-stats { padding:14rpx 22rpx; gap:8rpx; }
  .preview-dialog-stats text { font-size:19rpx; padding:7rpx 12rpx; }
  .preview-dialog-body { padding:14rpx 22rpx; }
  .preview-sheet-head { min-height:48rpx; align-items:flex-start; display:grid; gap:4rpx; }
  .preview-sheet-head text:first-child { font-size:23rpx; }
  .preview-sheet-head text:last-child { text-align:left; white-space:normal; font-size:19rpx; }
  .preview-row { grid-auto-columns:minmax(140rpx, 1fr); }
  .cost-sheet-section-head { align-items:flex-start; padding:14rpx 16rpx; }
  .cost-sheet-section-head > view { display:grid; justify-items:end; gap:4rpx; }
  .bubble-wrap { max-width:88%; }
  .preplan-dialog { width:calc(100vw - 56rpx); height:70vh; max-height:70vh; border-radius:18rpx; }
  .preplan-dialog-toolbar { min-height:72rpx; padding:0 22rpx; }
  .preplan-dialog-actions { gap:8rpx; }
  .preplan-dialog-actions button { padding:0 12rpx; font-size:19rpx; }
  .preplan-due-panel input { width:100%; min-width:0; }
  .preplan-add-panel { align-items:flex-start; flex-wrap:wrap; }
  .preplan-approval-card { padding:14rpx; }
  .preplan-approval-head { gap:10rpx; }
  .preplan-operation-choice-list { gap:7rpx; }
  .preplan-operation-choice { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .preplan-detail-card { padding:16rpx; }
  .preplan-detail-part { margin-top:8rpx; font-size:21rpx; }
  .preplan-operation-list { margin-top:12rpx; gap:6rpx; }
  .preplan-operation-row { min-height:auto; padding:9rpx 12rpx; grid-template-columns:1fr; gap:4rpx; border-radius:8rpx; }
  .preplan-operation-row text { white-space:normal; word-break:break-word; }
  .planner-picker-dialog { width:calc(100vw - 28rpx); height:76vh; max-height:76vh; border-radius:18rpx; }
  .gantt-dialog { width:calc(100vw - 28rpx); height:76vh; max-height:76vh; border-radius:18rpx; }
  .gantt-dialog-head { height:66rpx; padding:0 22rpx; }
  .gantt-dialog-head text { font-size:28rpx; }
  .gantt-dialog-tabs { padding:14rpx 22rpx 12rpx; flex-wrap:wrap; gap:8rpx; }
  .gantt-dialog-tabs button { height:42rpx; min-height:42rpx; padding:0 14rpx; font-size:20rpx; line-height:42rpx; }
  .gantt-dialog-tabs button.wide { padding:0 16rpx; }
  .gantt-dialog-filters { width:100%; margin-left:0; }
  .gantt-dialog-filters text { flex:1; max-width:none; height:40rpx; font-size:19rpx; line-height:40rpx; }
  .gantt-dialog-body { margin:0 22rpx 22rpx; }
  .gantt-dialog-toolbar { padding:14rpx 16rpx; }
  .gantt-dialog-toolbar text:first-child { font-size:22rpx; }
  .gantt-dialog-toolbar text:last-child { font-size:19rpx; }
  .gantt-empty { min-height:360rpx; font-size:22rpx; }
  .gantt-chart-head,.gantt-chart-row { grid-template-columns:220rpx 260rpx 180rpx 300rpx; min-height:54rpx; }
  .gantt-chart-table { padding:14rpx; }
  .planner-picker-head { padding:18rpx 22rpx; }
  .planner-picker-head text:first-child { font-size:20rpx; }
  .planner-picker-head text:last-child { font-size:30rpx; }
  .planner-picker-body { display:flex; flex-direction:column; overflow:hidden; }
  .planner-picker-left,.planner-picker-right { padding:18rpx 22rpx; }
  .planner-picker-left { flex:0 0 auto; max-height:42%; border-right:0; border-bottom:1rpx solid #dbe4ef; }
  .planner-picker-right { flex:1; min-height:0; gap:14rpx; }
  .planner-picker-tabs button { height:44rpx; min-height:44rpx; padding:0 20rpx; line-height:44rpx; }
  .picker-search { height:62rpx; min-height:62rpx; }
  .picker-list { max-height:260rpx; }
  .picker-item { min-height:78rpx; margin-bottom:10rpx; padding:12rpx 14rpx; }
  .picker-detail-row { grid-template-columns:1fr; gap:5rpx; }
  .picker-action-grid { grid-template-columns:1fr; gap:10rpx; }
  .picker-action-grid button { height:60rpx; min-height:60rpx; line-height:60rpx; }
  .new-chat-title-wrap { padding-top:60rpx; }
  .new-chat-title { font-size:42rpx; }
  .composer-card { margin-top:auto; }
}
</style>
