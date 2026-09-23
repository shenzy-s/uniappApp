<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">设计员工作台</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
      <agent-notification-bell
        role-resident="design_user"
        :role-notifications="roleNotifications"
        :mark-role-notification-read="markDesignUserRoleNotificationRead"
        :clear-role-notification-list="clearDesignUserRoleNotifications"
        :refresh-role-notification-list="refreshDesignUserRoleNotifications"
        @open="openAgentNotification"
      />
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
            <text class="view-title">设计人员待办事项</text>
            <button class="small-btn app-refresh-button" :disabled="todoRefreshing" @click="loadTodoData">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>

          <view v-if="qualityDispatchLoading || qualityDispatchError || qualityDispatchRows.length" class="quality-dispatch-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">品质分发待办</text>
                <text class="panel-subtitle">{{ qualityDispatchLoading ? '正在读取' : qualityDispatchStatusSummary }}</text>
              </view>
              <button class="small-btn app-refresh-button" :disabled="qualityDispatchLoading" @click="loadQualityDispatchTodos">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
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
                <view class="quality-dispatch-summary" hover-class="quality-dispatch-summary-hover" @click="toggleQualityDispatchItem(item)">
                  <view class="quality-dispatch-summary-fields">
                    <view>
                      <text>模号/零件</text>
                      <text>{{ qualityDispatchMoldPart(item) }}</text>
                    </view>
                    <view>
                      <text>上报方</text>
                      <text>{{ qualityDispatchReporter(item) }}</text>
                    </view>
                  </view>
                  <uni-icons :type="qualityDispatchItemExpanded(item) ? 'top' : 'bottom'" size="17" color="#64748b" />
                </view>
                <view v-if="qualityDispatchItemExpanded(item)" class="quality-dispatch-detail">
                  <view class="quality-dispatch-card-head">
                    <view>
                      <text class="quality-dispatch-title">{{ qualityDispatchTitle(item) }}</text>
                      <text class="quality-dispatch-stage">{{ qualityDispatchStageLabel(item) }}</text>
                    </view>
                    <text :class="['quality-dispatch-status', qualityDispatchProcessStatus(item)]">{{ qualityDispatchStatusLabel(item) }}</text>
                  </view>
                  <text class="quality-dispatch-content">{{ qualityDispatchContent(item) }}</text>
                  <view class="quality-dispatch-meta">
                    <view v-for="meta in qualityDispatchDetailMeta(item)" :key="meta.label">
                      <text>{{ meta.label }}</text>
                      <text>{{ meta.value }}</text>
                    </view>
                  </view>
                  <view v-if="qualityDispatchAttachments(item).length" class="quality-dispatch-attachments">
                    <text class="quality-dispatch-attachments-title">附件（{{ qualityDispatchAttachments(item).length }}）</text>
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
                  <button :class="['quality-dispatch-action', qualityDispatchCanActForViewer(item) ? '' : 'readonly']" @click="openQualityDispatchTodo(item)">{{ qualityDispatchActionText(item) }}</button>
                </view>
              </view>
            </view>
            <view v-else-if="qualityDispatchHasFilters" class="state-card">当前筛选条件下暂无品质分发记录。</view>
            <view v-else-if="qualityDispatchLoading" class="state-card">正在读取待办...</view>
          </view>

          <view v-if="drawingAnomalySummary.panelVisible" class="drawing-anomaly-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">图纸型号异常待办</text>
                <text class="panel-subtitle">{{ drawingAnomalySubtitle }}</text>
              </view>
              <view class="panel-actions">
              <button class="small-btn app-refresh-button" :disabled="drawingAnomalyLoading" @click="loadDrawingAnomalyTodos">
                  <uni-icons type="refreshempty" size="15" color="#334155" />
                  <text>刷新</text>
                </button>
                <button class="small-btn" @click="drawingAnomalyExpanded = !drawingAnomalyExpanded">
                  <text>{{ drawingAnomalyExpanded ? '收起' : '展开' }}</text>
                  <uni-icons :type="drawingAnomalyExpanded ? 'top' : 'bottom'" size="15" color="#334155" />
                </button>
              </view>
            </view>
            <view class="drawing-anomaly-filters">
              <view class="drawing-anomaly-search">
                <uni-icons type="search" size="16" color="#64748b" />
                <input v-model="drawingAnomalyKeyword" placeholder="搜索标题、异常说明、订单号、项目号、模具号、零件号或加工方" />
              </view>
            </view>
            <view v-if="drawingAnomalyError && !filteredDrawingAnomalyRows.length" class="state-card error">{{ drawingAnomalyError }}</view>
            <view v-else-if="drawingAnomalyExpanded && filteredDrawingAnomalyRows.length" class="drawing-anomaly-list">
              <view v-for="item in filteredDrawingAnomalyRows" :key="drawingAnomalyKey(item)" class="drawing-anomaly-card">
                <view class="drawing-anomaly-card-head">
                  <view>
                    <text class="drawing-anomaly-title">{{ drawingAnomalyTitle(item) }}</text>
                    <text v-if="drawingAnomalyOrderNo(item)" class="drawing-anomaly-order">{{ drawingAnomalyOrderNo(item) }}</text>
                  </view>
                  <button v-if="drawingAnomalyCanOpen(item)" class="small-btn primary" @click="openDrawingAnomalyTodo(item)">查看处理</button>
                  <text v-else class="drawing-anomaly-status">待核对</text>
                </view>
                <text class="drawing-anomaly-content">{{ drawingAnomalyContent(item) }}</text>
                <view class="drawing-anomaly-meta">
                  <view v-for="meta in drawingAnomalyMeta(item)" :key="meta.label">
                    <text>{{ meta.label }}</text>
                    <text>{{ meta.value }}</text>
                  </view>
                </view>
                <view v-if="drawingAnomalyAttachments(item).length" class="drawing-anomaly-attachments">
                  <text class="drawing-anomaly-attachments-title">附件</text>
                  <view v-for="attachment in drawingAnomalyAttachments(item)" :key="drawingAttachmentKey(attachment)" class="drawing-anomaly-attachment">
                    <text class="drawing-anomaly-attachment-name">{{ attachment.name }}</text>
                    <view class="drawing-anomaly-attachment-actions">
                      <button class="small-btn" @click.stop="previewDrawingAnomalyAttachment(attachment)">查看</button>
                      <button class="small-btn" @click.stop="downloadDrawingAnomalyAttachment(attachment)">下载</button>
                    </view>
                  </view>
                </view>
              </view>
            </view>
            <view v-else-if="drawingAnomalyLoading" class="state-card">正在读取待办...</view>
            <view v-else-if="drawingAnomalyHasFilters" class="state-card">未找到匹配任务。</view>
            <view v-else class="state-card">暂无图纸型号异常待办。</view>
          </view>

          <view class="agent-task-panel legacy-task-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">当前待办任务</text>
                <text class="panel-subtitle">{{ roleQueueItems.length ? `${roleQueueItems.length} 项需要处理` : '没有需要处理的任务卡' }}</text>
              </view>
              <button class="small-btn app-refresh-button" :disabled="roleQueueLoading" @click="loadRoleQueue">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
            <view v-if="roleQueueError" class="state-card error">{{ roleQueueError }}</view>
            <view v-else-if="roleQueueLoading && !roleQueueItems.length" class="state-card">正在读取待办...</view>
            <view v-else-if="!roleQueueItems.length" class="task-empty-card">
              <uni-icons type="list" size="20" color="#64748b" />
              <view>
                <text>暂无待办任务</text>
                <text>当前没有需要处理的设计上传或图纸补充任务。</text>
              </view>
            </view>
            <view v-else class="task-list">
              <view v-for="task in roleQueueItems" :key="taskKey(task)" class="task-card">
              <view class="task-card-head">
                <view>
                  <view class="tag-row">
                    <text class="tag warning">{{ taskStageText(task) }}</text>
                    <text class="tag blue">{{ designTaskBadge(task) }}</text>
                  </view>
                  <text class="task-kind">设计任务</text>
                  <text class="task-title">{{ designTaskTitle(task) }}</text>
                </view>
                <text class="task-time">{{ formatTime(task.updated_at || task.updatedAt || task.created_at || task.createdAt) }}</text>
              </view>

              <view class="task-meta">
                <view v-for="meta in designTaskMeta(task)" :key="meta.label">
                  <text>{{ meta.label }}</text>
                  <text>{{ meta.value }}</text>
                </view>
              </view>

              <view class="task-note">
                <text>{{ designTaskSummary(task) }}</text>
              </view>
              </view>
            </view>
          </view>

        </view>

        <view v-else-if="currentMode === 'orderCenter'" class="order-page">
          <view class="order-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input v-model="orderQueryDraft" confirm-type="search" placeholder="查询设计单、模号、采购申请、订单、零件" @confirm="applyOrderQuery" />
            <button class="query-btn" :disabled="orderLoading" @click="applyOrderQuery">查询</button>
          </view>

          <view class="order-panel">
            <view class="order-panel-head">
              <view>
                <text class="panel-title">设计人员订单中心</text>
                <text class="panel-subtitle">{{ designOrderGroups.length }} 个模号分组，{{ orderRows.length }} 个单据</text>
              </view>
              <button class="icon-refresh app-refresh-button" :disabled="orderLoading" @click="loadDesignOrders">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>

            <view v-if="orderError" class="state-card error">{{ orderError }}</view>
            <view v-else-if="orderLoading && !orderRows.length" class="state-card">正在加载设计订单...</view>
            <view v-else-if="!orderRows.length" class="state-card">当前还没有可展示的设计单。</view>

            <view v-else class="design-order-groups">
              <view class="design-order-summary">
                <uni-icons type="search" size="16" color="#64748b" />
                <view>
                  <text>{{ designOrderGroups.length }} 个模号分组</text>
                  <text>{{ orderRows.length }} 个单据</text>
                </view>
              </view>
              <view v-for="group in designOrderGroups" :key="group.moldNo" class="design-order-group">
                <button class="group-head" @click="toggleMoldGroup(group.moldNo)">
                  <uni-icons :type="expandedMolds[group.moldNo] ? 'bottom' : 'right'" size="15" color="#334155" />
                  <text>{{ group.moldNo }}</text>
                  <text>{{ group.rows.length }} 个设计单</text>
                </button>
                <view v-if="expandedMolds[group.moldNo]" class="order-list">
                  <view v-for="row in group.rows" :key="designOrderId(row)" class="order-card">
                    <button class="order-card-main" @click="toggleOrderDetail(row)">
                      <view>
                        <text>{{ designOrderNo(row) }}</text>
                        <text>最后修改 {{ formatDateTime(designOrderUpdatedAt(row)) }}</text>
                      </view>
                      <view>
                        <text>{{ designOrderNextAction(row) }}</text>
                        <text class="status-pill">{{ designOrderStatus(row) }}</text>
                      </view>
                    </button>
                    <view class="order-card-meta">
                      <text>{{ approvalNodeLabel(row) }}</text>
                      <text>{{ designOrderNextAction(row) }}</text>
                      <text>{{ designOrderItemCount(row) }} 项物料</text>
                      <text v-if="designOrderExceptionLabel(row)" class="danger-text">{{ designOrderExceptionLabel(row) }}</text>
                    </view>

                    <view v-if="expandedOrders[designOrderId(row)]" class="order-detail">
                      <view v-if="orderDetailLoading[designOrderId(row)]" class="detail-empty">正在读取 ERP 明细...</view>
                      <view v-else-if="orderDetailErrors[designOrderId(row)]" class="detail-error state-card error">
                        <text>{{ orderDetailErrors[designOrderId(row)] }}</text>
                        <button class="small-btn" :disabled="orderDetailLoading[designOrderId(row)]" @click.stop="retryOrderDetail(row)">
                          <uni-icons type="refreshempty" size="15" color="#b91c1c" />
                          <text>重试</text>
                        </button>
                      </view>
                      <view v-else>
                        <view class="detail-stats">
                          <view>
                            <text>业务阶段</text>
                            <text>{{ designOrderStatus(row, orderDetails[designOrderId(row)]) }}</text>
                          </view>
                          <view>
                            <text>当前审批节点</text>
                            <text>{{ approvalNodeLabel(row, orderDetails[designOrderId(row)]) }}</text>
                          </view>
                          <view>
                            <text>下一步</text>
                            <text>{{ designOrderNextAction(row, orderDetails[designOrderId(row)]) }}</text>
                          </view>
                          <view>
                            <text>审批状态</text>
                            <text>{{ designOrderApprovalStatus(row, orderDetails[designOrderId(row)]) }}</text>
                          </view>
                          <view>
                            <text>物料数</text>
                            <text>{{ detailItems(orderDetails[designOrderId(row)]).length || designOrderItemCount(row) }}</text>
                          </view>
                        </view>
                        <scroll-view class="table-scroll" scroll-x>
                          <view class="detail-table">
                            <view :class="['detail-row', 'detail-head', orderDetailKindClass(row, orderDetails[designOrderId(row)])]">
                              <text>序号</text>
                              <text>编码</text>
                              <text>名称</text>
                              <text>规格</text>
                              <text>材料类型</text>
                              <text>数量</text>
                              <text>材质</text>
                              <text v-if="orderShowsDrawing(row, orderDetails[designOrderId(row)])">图纸</text>
                              <text>闲置匹配</text>
                              <text>状态</text>
                              <text>供应商</text>
                              <text>修改原因</text>
                            </view>
                            <view v-if="!detailItems(orderDetails[designOrderId(row)]).length" class="detail-empty">当前单据暂无可展示的物料明细。</view>
                            <view v-for="(item, index) in detailItems(orderDetails[designOrderId(row)])" :key="orderMaterialRowKey(row, item, index)" :class="['detail-row', orderDetailKindClass(row, orderDetails[designOrderId(row)])]">
                              <text>{{ displayValue(firstText(item.seq, item.lineNo, item.line_no, index + 1)) }}</text>
                              <text>{{ displayValue(firstText(item.materialNo, item.material_no, item.code)) }}</text>
                              <text>{{ displayValue(firstText(item.materialName, item.material_name, item.name)) }}</text>
                              <text>{{ displayValue(firstText(item.specification, item.spec)) }}</text>
                              <text>{{ displayValue(materialTypeDisplay(item)) }}</text>
                              <text>{{ displayValue(firstText(item.quantity, item.qty)) }}</text>
                              <text>{{ itemMaterialMark(item) }}</text>
                              <view v-if="orderShowsDrawing(row, orderDetails[designOrderId(row)])" class="detail-cell drawing-cell">
                                <text :class="['drawing-status', orderDrawingStatusClass(item)]">{{ orderDrawingStatusLabel(item) }}</text>
                                <button v-if="orderDrawingCanPreview(item)" class="drawing-action" @click.stop="previewOrderDrawing(item)">预览</button>
                                <button v-if="orderDrawingCanDownload(item)" class="drawing-action" @click.stop="downloadOrderDrawing(item)">下载</button>
                              </view>
                              <view class="detail-cell order-idle-cell">
                                <view v-if="idleDecisionDisplayLines(item).length && (!canChooseIdleMaterial(item) || canReleaseIdleMaterial(item))" class="approval-idle-label order-idle-label">
                                  <text v-for="(line, lineIndex) in idleDecisionDisplayLines(item)" :key="`order-idle-line-${designOrderId(row)}-${index}-${lineIndex}`">{{ line }}</text>
                                </view>
                                <button v-if="canChooseIdleMaterial(item)" class="approval-idle-trigger" :disabled="idleActionLoading" @click.stop="openOrderIdleDecision(item, row)">
                                  有可用闲置料
                                </button>
                                <button v-if="canReleaseIdleMaterial(item)" class="approval-idle-release" :disabled="idleActionLoading" @click.stop="releaseOrderIdleDecision(item, row)">
                                  释放
                                </button>
                                <button v-if="canReselectIdleMaterial(item)" class="approval-idle-release" :disabled="idleActionLoading" @click.stop="openOrderIdleDecision(item, row)">
                                  重选
                                </button>
                                <text v-if="!idleDecisionDisplayLines(item).length && !canChooseIdleMaterial(item) && !canReleaseIdleMaterial(item) && !canReselectIdleMaterial(item)">-</text>
                              </view>
                              <text>{{ itemStatusText(item) }}</text>
                              <text>{{ itemSupplierName(item) }}</text>
                              <text>{{ itemChangeReason(item) }}</text>
                            </view>
                          </view>
                        </scroll-view>
                      </view>
                    </view>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else class="chat-page">
          <view v-if="!messages.length && !loading" class="new-chat-home">
            <view class="new-chat-greeting">
              <text class="new-chat-title">有什么我能帮你的吗？</text>
              <view class="prompt-panel">
                <view v-for="group in designPromptGroups" :key="group.title" class="prompt-group">
                  <text class="prompt-group-title">{{ group.title }}</text>
                  <view class="prompt-chip-row">
                    <button v-for="prompt in group.prompts" :key="prompt" class="prompt-chip" @click="sendSuggestedPrompt(prompt)">
                      {{ prompt }}
                    </button>
                  </view>
                </view>
              </view>
            </view>
            <view class="composer-card">
              <view class="quick-action-row">
                <button class="quick-action-btn" @click="openDesignOrderDialog">
                  <uni-icons type="list" size="16" color="#64748b" />
                  <text>查看设计订单</text>
                </button>
                <button class="quick-action-btn" @click="openDensityPage">
                  <uni-icons type="plusempty" size="16" color="#64748b" />
                  <text>添加新材质</text>
                </button>
                <button class="quick-action-btn" @click="prepareRepairUpload">
                  <uni-icons type="upload" size="16" color="#64748b" />
                  <text>修改图纸</text>
                </button>
              </view>
              <textarea v-model="inputText" class="home-input" auto-height maxlength="-1" :show-confirm-bar="false" placeholder="上传料单后可提交设计审批，也可以输入需要查询或说明的内容..." />
              <view class="composer-footer">
                <view class="sheet-toggle">
                  <button :class="designSheetType === 'hardware' ? 'active' : ''" @click="changeDesignSheetType('hardware')">五金</button>
                  <button :class="designSheetType === 'steel' ? 'active' : ''" @click="changeDesignSheetType('steel')">钢料</button>
                  <button :class="designSheetType === 'stock_prepare' ? 'active' : ''" @click="changeDesignSheetType('stock_prepare')">备料</button>
                </view>
                <view class="business-toggle">
                  <button :class="designBusinessType === 'new_model' ? 'active' : ''" :disabled="isStockPrepareSheetType(designSheetType)" @click="changeDesignBusinessType('new_model')">新模</button>
                  <button :class="designBusinessType === 'repair_other' ? 'active' : ''" :disabled="isStockPrepareSheetType(designSheetType)" @click="changeDesignBusinessType('repair_other')">修图改图</button>
                </view>
                <button class="attach-btn" :disabled="sending" @click="chooseDesignFile()">
                  <uni-icons type="paperclip" size="17" color="#2563eb" />
                </button>
                <button class="round-send" :disabled="sending || (!inputText.trim() && !selectedFile)" @touchend.stop.prevent="sendMessage" @click.stop="sendMessage">
                  <uni-icons type="arrow-up" size="20" color="#fff" />
                </button>
              </view>
              <view v-if="selectedFile" class="file-chip">
                <text>{{ selectedFileChipText }}：{{ selectedFile.name }}</text>
                <button @click="selectedFile = null">
                  <uni-icons type="closeempty" size="14" color="#64748b" />
                </button>
              </view>
            </view>
          </view>

          <view v-if="loading && !messages.length" class="state-card">加载会话中...</view>

          <DesignUploadProgressCard v-if="currentMode === 'chat'" :progress="designUploadProgress" />

          <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
            <view class="avatar"><text>{{ message.role === 'user' ? '我' : 'AI' }}</text></view>
            <view :class="['bubble-wrap', messageHasWideContent(message) ? 'has-wide-content' : '']">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '设计人员' : '设计助手' }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
              </view>
              <view v-if="message.content" class="bubble">
                <text class="message-content">{{ message.content }}</text>
              </view>
              <view v-if="visibleMessageWidgets(message).length" class="widget-stack">
                <view v-for="(widget, widgetIndex) in visibleMessageWidgets(message)" :key="widget.id || `widget-${widgetIndex}`" :class="widgetIsDeduplicated(widget) ? 'ai-result-card is-deduplicated' : 'ai-result-card'">
                  <view class="ai-result-head">
                    <view>
                      <text class="ai-result-title">{{ widgetTitle(widget) }}</text>
                      <text v-if="widgetSubtitle(widget)" class="ai-result-subtitle">{{ widgetSubtitle(widget) }}</text>
                    </view>
                    <text v-if="widgetBadge(widget)" class="ai-result-badge">{{ widgetBadge(widget) }}</text>
                  </view>
                  <text v-if="widgetMessage(widget)" class="ai-result-message">{{ widgetMessage(widget) }}</text>
                  <view v-if="widgetStats(widget).length" class="ai-result-stats">
                    <view v-for="(stat, statIndex) in widgetStats(widget)" :key="stat.label || `stat-${statIndex}`">
                      <text>{{ cellText(stat.value) }}</text>
                      <text>{{ displayValue(stat.label, '指标') }}</text>
                    </view>
                  </view>
                  <view v-for="(section, sectionIndex) in widgetSections(widget)" :key="`section-${sectionIndex}`" class="ai-result-section">
                    <view class="ai-result-section-head">
                      <text>{{ widgetSectionTitle(section) }}</text>
                      <text v-if="widgetRows(section).length">{{ widgetRows(section).length }} 条</text>
                    </view>
                    <scroll-view v-if="widgetRows(section).length" class="widget-table-scroll" scroll-x>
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
              <view v-if="moldRepairComparisonWidgets(message).length" class="mold-repair-comparison-list">
                <view v-for="(widget, widgetIndex) in moldRepairComparisonWidgets(message)" :key="widget.id || `comparison-${widgetIndex}`" class="mold-repair-comparison">
                  <view class="mold-repair-comparison-head">
                    <view class="mold-repair-comparison-icon">
                      <uni-icons type="images-filled" size="18" color="#1d4ed8" />
                    </view>
                    <view>
                      <text>{{ displayValue(widget.title, '新旧图纸对比') }}</text>
                      <text>{{ moldRepairComparisonMeta(widget) }}</text>
                    </view>
                  </view>
                  <view class="mold-repair-comparison-parts">
                    <view v-for="(part, partIndex) in moldRepairComparisonParts(widget)" :key="moldRepairComparisonPartKey(part, partIndex)" class="mold-repair-comparison-part">
                      <view class="mold-repair-comparison-part-head">
                        <view>
                          <text>{{ moldRepairComparisonPartNo(part) }}</text>
                          <text>{{ displayValue(firstText(part.changeType, part.change_type), '修改') }}</text>
                        </view>
                        <text :class="moldRepairComparisonStatusClass(part)">{{ moldRepairComparisonStatusLabel(part) }}</text>
                      </view>
                      <view class="mold-repair-comparison-grid">
                        <view v-for="imageKind in MOLD_REPAIR_IMAGE_KINDS" :key="imageKind.key" class="mold-repair-comparison-pane">
                          <text>{{ imageKind.label }}</text>
                          <view class="mold-repair-comparison-image-shell" @click.stop="previewMoldRepairComparisonPart(part, imageKind.key)">
                            <image
                              v-if="moldRepairComparisonImagePath(part, imageKind.key)"
                              class="mold-repair-comparison-image"
                              :src="moldRepairComparisonImagePath(part, imageKind.key)"
                              mode="aspectFit"
                            />
                            <view v-else-if="moldRepairComparisonImageLoading(part, imageKind.key)" class="mold-repair-comparison-state">
                              <uni-icons type="spinner-cycle" size="20" color="#64748b" />
                              <text>截图加载中</text>
                            </view>
                            <view v-else-if="moldRepairComparisonImageError(part, imageKind.key)" class="mold-repair-comparison-state is-error">
                              <text>{{ moldRepairComparisonImageError(part, imageKind.key) }}</text>
                              <button @click.stop="retryMoldRepairComparisonImage(part, imageKind.key)">
                                <uni-icons type="refreshempty" size="15" color="#b91c1c" />
                                <text>重试</text>
                              </button>
                            </view>
                            <view v-else class="mold-repair-comparison-state">
                              <uni-icons type="image-filled" size="22" color="#94a3b8" />
                              <text>{{ imageKind.missingText }}</text>
                            </view>
                          </view>
                        </view>
                      </view>
                    </view>
                  </view>
                </view>
              </view>
              <view v-if="isDesignImportInteraction(message.interaction)" class="design-upload-card">
                <view class="design-upload-head">
                  <view class="design-upload-icon"><uni-icons type="list" size="18" color="#3f7568" /></view>
                  <view>
                    <text>{{ designImportFileName(message.interaction) }}</text>
                    <text>{{ designImportSubtitle(message.interaction) }}</text>
                  </view>
                  <button @click.stop="toggleDesignImportPreview(message.interaction)">
                    {{ isDesignImportPreviewOpen(message.interaction) ? '收起预览' : '预览文件' }}
                  </button>
                </view>
                <view v-if="isDesignImportPreviewOpen(message.interaction)" class="design-upload-preview-body">
                  <view class="design-upload-preview-stats">
                    <view><text>{{ designImportSheetTypeLabel(message.interaction) }}</text><text>料单类型</text></view>
                    <view><text>{{ designImportPreviewRows(message.interaction).length }}</text><text>明细行</text></view>
                    <view><text>{{ designImportTotalQuantity(message.interaction) }}</text><text>合计数量</text></view>
                    <view><text>{{ designImportStatusLabel(message.interaction) }}</text><text>当前状态</text></view>
                  </view>
                  <view v-if="designImportIssueGroups(message.interaction).length" class="design-import-issues">
                    <view class="design-import-issues-head">
                      <view>
                        <text>解析提醒</text>
                        <text>共 {{ designImportIssueCount(message.interaction) }} 条</text>
                      </view>
                      <button v-if="designImportIssueHiddenCount(message.interaction)" @click.stop="toggleDesignImportIssues(message.interaction)">
                        {{ expandedDesignImportIssues[designImportPreviewKey(message.interaction)] ? '收起提醒' : `展开全部（还有 ${designImportIssueHiddenCount(message.interaction)} 条）` }}
                      </button>
                    </view>
                    <view class="design-import-issue-groups design-import-correction-list">
                      <view v-for="group in designImportIssueGroups(message.interaction)" :key="group.key" :class="`design-import-issue-group design-import-issue-group-${group.key}`">
                        <view class="design-import-issue-group-head">
                          <text>{{ group.title }}</text>
                          <text>{{ group.items.length }} 条 · {{ group.hint }}</text>
                        </view>
                        <view class="design-import-issue-items">
                          <view v-for="warning in group.visibleItems" :key="warning" class="design-import-correction-item">
                            <text>{{ warning }}</text>
                            <button v-if="group.key === 'drawing' && designImportCanApplyDrawingCorrection(message.interaction, warning)" @click.stop="handleDesignImportDrawingCorrection(message.interaction, warning)">按图纸修正</button>
                          </view>
                        </view>
                      </view>
                    </view>
                  </view>
                  <view v-if="designImportTechRequirements(message.interaction).requirements.length || designImportTechRequirements(message.interaction).toleranceRows.length" class="design-tech-panel">
                    <view class="design-tech-head">
                      <text>全局技术要求</text>
                      <text>{{ designImportTechRequirements(message.interaction).requirements.length }} 条要求 / {{ designImportTechRequirements(message.interaction).toleranceRows.length }} 行公差表</text>
                    </view>
                    <view v-if="designImportTechRequirements(message.interaction).requirements.length" class="design-tech-list">
                      <text v-for="(requirement, requirementIndex) in designImportTechRequirements(message.interaction).requirements" :key="`requirement-${requirementIndex}`">{{ requirementIndex + 1 }}.{{ requirement }}</text>
                    </view>
                    <scroll-view v-if="designImportTechRequirements(message.interaction).toleranceRows.length" class="design-upload-preview-table-scroll" scroll-x>
                      <view class="widget-table" :style="designImportToleranceTableStyle(message.interaction)">
                        <view class="widget-row widget-head" :style="designImportToleranceRowStyle(message.interaction)">
                          <text v-for="column in designImportToleranceColumns(message.interaction)" :key="column.key">{{ column.label }}</text>
                        </view>
                        <view v-for="(row, rowIndex) in designImportTechRequirements(message.interaction).toleranceRows" :key="`tolerance-${rowIndex}`" class="widget-row" :style="designImportToleranceRowStyle(message.interaction)">
                          <text v-for="column in designImportToleranceColumns(message.interaction)" :key="column.key">{{ cellText(record(row)[column.key]) }}</text>
                        </view>
                      </view>
                    </scroll-view>
                  </view>
                  <view v-if="isSteelLikeSheetType(designImportSheetType(message.interaction)) && designImportPreviewRows(message.interaction).length" class="design-import-steel-editor">
                    <view class="design-import-steel-editor-head">
                      <view>
                        <text>钢料明细修正</text>
                        <text>修改尺寸或数量后自动重新核价</text>
                      </view>
                      <text>{{ designImportPreviewRows(message.interaction).length }} 行</text>
                    </view>
                    <view v-for="(row, rowIndex) in designImportPreviewRowsForDisplay(message.interaction)" :key="`steel-editor-${rowIndex}`" class="design-import-steel-row">
                      <view class="design-import-steel-row-head">
                        <view>
                          <text>第 {{ designImportRowNumber(row, rowIndex) }} 行 · {{ displayValue(designImportRowValue(row, 'item_name', 'itemName', 'material_name', 'materialName'), `明细 ${rowIndex + 1}`) }}</text>
                          <text>{{ displayValue(designImportRowValue(row, 'item_code_full', 'itemCodeFull', 'material_no', 'materialNo'), '') }} {{ displayValue(designImportRowValue(row, 'spec_raw', 'specRaw', 'specification'), '') }}</text>
                        </view>
                        <button v-if="!isStockPrepareSheetType(designImportSheetType(message.interaction)) && designImportCanPreviewDrawing(designImportPreviewRow(row, message.interaction, designImportPreviewPageStart(message.interaction) + rowIndex))" @click.stop="previewDesignImportDrawing(designImportPreviewRow(row, message.interaction, designImportPreviewPageStart(message.interaction) + rowIndex), { key: 'drawing_flag' })">查看图纸</button>
                      </view>
                      <view class="design-import-steel-control-grid">
                        <view class="design-import-steel-field">
                          <text>请购数量</text>
                          <input :value="designImportRowValue(row, 'qty', 'quantity', 'num')" type="digit" :disabled="!designImportCanEdit(message.interaction)" @blur="handleDesignImportSteelNumberChange(row, 'qty', $event, message.interaction)" />
                        </view>
                        <view class="design-import-steel-field">
                          <text>材料类型</text>
                          <picker :range="DESIGN_IMPORT_STEEL_SHAPES" :value="designImportSteelShapeIndex(row)" :disabled="!designImportCanEdit(message.interaction)" @change="handleDesignImportSteelShapeChange(row, $event, message.interaction)">
                            <view class="design-import-steel-picker"><text>{{ designImportSteelShape(row) }}</text><uni-icons type="down" size="15" color="#2563eb" /></view>
                          </picker>
                        </view>
                        <view class="design-import-steel-field">
                          <text>热处理</text>
                          <input :value="designImportRowValue(row, 'heat_treatment', 'heatTreatment')" placeholder="可自定义热处理" :disabled="!designImportCanEdit(message.interaction)" @blur="handleDesignImportSteelTextChange(row, 'heat_treatment', $event, message.interaction)" />
                        </view>
                        <view class="design-import-steel-field">
                          <text>时效处理</text>
                          <picker :range="DESIGN_IMPORT_AGING_TREATMENTS" :value="designImportSteelAgingIndex(row)" :disabled="!designImportCanEdit(message.interaction)" @change="handleDesignImportSteelAgingChange(row, $event, message.interaction)">
                            <view class="design-import-steel-picker"><text>{{ displayValue(designImportRowValue(row, 'post_treatment', 'postTreatment'), '否') }}</text><uni-icons type="down" size="15" color="#2563eb" /></view>
                          </picker>
                        </view>
                      </view>
                      <view class="design-import-steel-dimension-grid">
                        <view v-if="designImportSteelIsRound(row)" class="design-import-steel-field"><text>外径</text><input :value="designImportRowValue(row, 'outer_diameter', 'outerDiameter')" type="digit" :disabled="!designImportCanEdit(message.interaction)" @blur="handleDesignImportSteelNumberChange(row, 'outer_diameter', $event, message.interaction)" /></view>
                        <view v-if="designImportSteelShape(row) === '圆环料'" class="design-import-steel-field"><text>内径</text><input :value="designImportRowValue(row, 'inner_diameter', 'innerDiameter')" type="digit" :disabled="!designImportCanEdit(message.interaction)" @blur="handleDesignImportSteelNumberChange(row, 'inner_diameter', $event, message.interaction)" /></view>
                        <view v-if="designImportSteelShape(row) === '方料'" class="design-import-steel-field"><text>长度</text><input :value="designImportRowValue(row, 'length')" type="digit" :disabled="!designImportCanEdit(message.interaction)" @blur="handleDesignImportSteelNumberChange(row, 'length', $event, message.interaction)" /></view>
                        <view v-if="designImportSteelShape(row) === '方料'" class="design-import-steel-field"><text>宽度</text><input :value="designImportRowValue(row, 'width')" type="digit" :disabled="!designImportCanEdit(message.interaction)" @blur="handleDesignImportSteelNumberChange(row, 'width', $event, message.interaction)" /></view>
                        <view class="design-import-steel-field"><text>厚度</text><input :value="designImportRowValue(row, 'height')" type="digit" :disabled="!designImportCanEdit(message.interaction)" @blur="handleDesignImportSteelNumberChange(row, 'height', $event, message.interaction)" /></view>
                        <view class="design-import-steel-field"><text>密度</text><input :value="designImportRowValue(row, 'density')" type="digit" :disabled="!designImportCanEdit(message.interaction)" @blur="handleDesignImportSteelNumberChange(row, 'density', $event, message.interaction)" /></view>
                      </view>
                      <view class="design-import-steel-control-grid secondary">
                        <view class="design-import-steel-field">
                          <text>品牌</text>
                          <input :value="designImportRowValue(row, 'brand')" placeholder="可自定义品牌" :disabled="!designImportCanEdit(message.interaction)" @blur="handleDesignImportSteelTextChange(row, 'brand', $event, message.interaction)" />
                        </view>
                        <view class="design-import-steel-summary"><text>单件毛重 {{ designImportSteelNumberText(row, 'unit_weight') }} KG</text><text>总重量 {{ designImportSteelNumberText(row, 'weight') }} KG</text><text v-if="designImportRowValue(row, 'calculation_process', 'calculationProcess')">{{ designImportRowValue(row, 'calculation_process', 'calculationProcess') }}</text></view>
                      </view>
                    </view>
                  </view>
                  <scroll-view v-if="designImportPreviewRows(message.interaction).length" class="design-upload-preview-table-scroll" scroll-x>
                    <view class="widget-table" :style="designImportTableStyle(message.interaction)">
                      <view class="widget-row widget-head" :style="designImportRowStyle(message.interaction)">
                        <text v-for="column in designImportPreviewColumns(message.interaction)" :key="column.key">{{ column.label }}</text>
                      </view>
                      <view v-for="(row, rowIndex) in designImportPreviewDisplayRows(message.interaction)" :key="`design-preview-${row.__sourceIndex || rowIndex}`" class="widget-row" :style="designImportRowStyle(message.interaction)">
                        <template v-for="column in designImportPreviewColumns(message.interaction)" :key="column.key">
                          <view v-if="column.key === 'calculation_process'" class="design-import-calculation-process-cell">
                            <view v-if="designImportCalculationProcessRows(row, message.interaction).length" class="design-import-calculation-process">
                              <view v-for="(line, lineIndex) in designImportCalculationProcessRows(row, message.interaction)" :key="`calculation-line-${lineIndex}`" class="design-import-calculation-process-line">
                                <text v-if="line.label" class="design-import-calculation-process-label">{{ line.label }}</text>
                                <text class="design-import-calculation-process-formula">{{ line.formula }}</text>
                              </view>
                            </view>
                            <text v-else class="design-import-calculation-process-empty">-</text>
                          </view>
                          <input
                            v-if="designImportCellEditorKind(message.interaction, row, column) && designImportCellEditorKind(message.interaction, row, column) !== 'shape' && designImportCellEditorKind(message.interaction, row, column) !== 'brand'"
                            :value="designImportCellValue(message.interaction, row, column)"
                            :type="designImportCellEditorKind(message.interaction, row, column) === 'quantity' || designImportCellEditorKind(message.interaction, row, column) === 'number' ? 'digit' : 'text'"
                            :disabled="!designImportCanEdit(message.interaction)"
                            class="design-import-table-editor"
                            @blur="handleDesignImportPreviewCellChange(message.interaction, row, column, $event)"
                          />
                          <picker
                            v-else-if="designImportCellEditorKind(message.interaction, row, column) === 'brand'"
                            :range="designImportCellBrandOptions(message.interaction, row)"
                            :value="designImportCellBrandIndex(message.interaction, row)"
                            :disabled="!designImportCanEdit(message.interaction)"
                            @change="handleDesignImportPreviewCellChange(message.interaction, row, column, $event)"
                          >
                            <view class="design-import-table-picker"><text>{{ designImportCellValue(message.interaction, row, column) || '请选择' }}</text><uni-icons type="down" size="14" color="#2563eb" /></view>
                          </picker>
                          <picker
                            v-else-if="designImportCellEditorKind(message.interaction, row, column) === 'shape'"
                            :range="designImportCellShapeOptions(message.interaction, row)"
                            :value="designImportCellShapeIndex(message.interaction, row)"
                            :disabled="!designImportCanEdit(message.interaction)"
                            @change="handleDesignImportPreviewCellChange(message.interaction, row, column, $event)"
                          >
                            <view class="design-import-table-picker"><text>{{ designImportCellValue(message.interaction, row, column) }}</text><uni-icons type="down" size="14" color="#2563eb" /></view>
                          </picker>
                          <text v-else-if="column.key === 'scrap_match_summary'">{{ designImportSteelIdleMatchText(row) }}</text>
                          <text v-else-if="column.key !== 'calculation_process'" :class="designImportCellClass(row, column)" @click.stop="previewDesignImportDrawing(row, column)">{{ cellText(designImportCellValue(message.interaction, row, column)) }}</text>
                        </template>
                      </view>
                    </view>
                  </scroll-view>
                  <text v-else class="design-upload-preview-empty">暂未识别到可预览明细</text>
                  <view v-if="designImportPreviewPageCount(message.interaction) > 1" class="design-import-preview-pagination">
                    <button class="design-import-preview-page-btn" :disabled="designImportPreviewCurrentPage(message.interaction) <= 1" @click.stop="changeDesignImportPreviewPage(message.interaction, -1)">
                      <uni-icons type="left" size="14" color="#2563eb" />
                      <text>上一页</text>
                    </button>
                    <text class="design-import-preview-page-label">{{ designImportPreviewPageLabel(message.interaction) }}</text>
                    <button class="design-import-preview-page-btn" :disabled="designImportPreviewCurrentPage(message.interaction) >= designImportPreviewPageCount(message.interaction)" @click.stop="changeDesignImportPreviewPage(message.interaction, 1)">
                      <text>下一页</text>
                      <uni-icons type="right" size="14" color="#2563eb" />
                    </button>
                  </view>
                  <view v-if="designImportNoDrawingRows(message.interaction).length" class="design-import-rematch">
                    <text>有 {{ designImportNoDrawingRows(message.interaction).length }} 条五金明细暂未匹配图纸</text>
                    <button :disabled="designImportRematching" @click.stop="rematchDesignImportNoDrawing(message.interaction)">
                      {{ designImportRematching ? '匹配中...' : '重新匹配无图明细' }}
                    </button>
                  </view>
                </view>
              </view>
              <view v-if="showDesignImportApprovalCard(message.interaction)" class="design-approval-card">
                <view>
                  <text>提交设计审批</text>
                  <text>请确认新模、修模或改模，再按对应审批流程添加审批人员。</text>
                </view>
                <button :disabled="designImportSubmitting || designImportIsProcessing(message.interaction)" @click="openDesignImportConfirm(message.interaction)">
                  {{ designImportIsProcessing(message.interaction) ? '图纸处理中' : (designImportSubmitting ? '提交中' : '配置审批流') }}
                </button>
              </view>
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
        <textarea v-model="inputText" class="message-input" auto-height :adjust-position="true" maxlength="-1" :show-confirm-bar="false" confirm-type="send" placeholder="输入设计人员相关问题..." placeholder-class="message-input-placeholder" />
      </view>
      <button class="send-btn" :disabled="sending || !inputText.trim()" @touchend.stop.prevent="sendMessage" @click.stop="sendMessage">{{ sending ? '发送中' : '发送' }}</button>
    </view>

    <uni-popup ref="designOrderDialog" type="center" background-color="transparent">
      <view class="dialog-panel order-dialog-panel">
        <view class="dialog-head">
          <text>设计人员 · 设计订单</text>
          <button class="dialog-close" @click="closeDesignOrderDialog"><uni-icons type="closeempty" size="20" color="#64748b" /></button>
        </view>
        <view class="dialog-toolbar">
          <view class="dialog-search">
            <uni-icons type="search" size="16" color="#64748b" />
            <input v-model="dialogOrderQueryDraft" confirm-type="search" placeholder="搜索模具号 / 订单号" @confirm="applyDialogOrderQuery" />
          </view>
          <picker class="dialog-picker" :range="dialogOrderStatusOptions" range-key="label" :value="dialogOrderStatusIndex" @change="changeDialogOrderStatus">
            <view>{{ dialogOrderStatusOptions[dialogOrderStatusIndex]?.label || '全部状态' }}</view>
          </picker>
          <button class="dialog-primary-btn" :disabled="dialogOrderLoading" @click="applyDialogOrderQuery">查询</button>
          <button class="dialog-light-btn" :disabled="dialogOrderLoading" @click="resetDialogOrderQuery">重置</button>
          <button class="dialog-icon-btn app-refresh-button" :disabled="dialogOrderLoading" @click="loadDialogDesignOrders"><uni-icons type="refreshempty" size="17" color="#334155" /><text>刷新</text></button>
        </view>
        <scroll-view class="dialog-table-scroll" scroll-x scroll-y>
          <view v-if="dialogOrderError" class="dialog-error">{{ dialogOrderError }}</view>
          <view v-else class="dialog-table design-order-dialog-table">
            <view class="dialog-table-row dialog-table-head">
              <text>订单号</text><text>模具号</text><text>类型</text><text>物料数</text><text>来源</text><text>业务阶段</text><text>当前审批节点</text><text>金额</text><text>创建时间</text><text>操作</text>
            </view>
            <view v-if="dialogOrderLoading && !dialogOrderRows.length" class="dialog-empty">正在加载设计订单...</view>
            <view v-else-if="!dialogOrderRows.length" class="dialog-empty">暂无数据</view>
            <view v-for="row in dialogOrderRows" :key="designOrderId(row)" class="dialog-table-row">
              <text class="link-text">{{ displayValue(firstText(row.requestNo, row.request_no, row.orderNo, row.order_no)) }}</text>
              <text>{{ displayValue(firstText(row.moldNo, row.mold_no, row.projectNo, row.project_no)) }}</text>
              <text>{{ designBusinessTypeLabel(firstText(row.typeLabel, row.type_label, row.materialTypeLabel, row.material_type_label), '-') }}</text>
              <text>{{ designOrderItemCount(row) }}</text>
              <text>{{ designBusinessTypeLabel(firstText(row.sourceLabel, row.source_label, row.source), '-') }}</text>
              <text><text class="dialog-status">{{ designOrderStatus(row) }}</text></text>
              <text>{{ approvalNodeLabel(row) }}</text>
              <text>{{ displayValue(firstText(row.amount, row.totalAmount, row.total_amount)) }}</text>
              <text>{{ formatDialogDate(designOrderUpdatedAt(row)) }}</text>
              <text class="link-text" @click="openDialogOrderDetail(row)">详情</text>
            </view>
          </view>
        </scroll-view>
        <view class="dialog-footer">
          <text>共 {{ dialogOrderTotal }} 条</text>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="densityDialog" type="center" background-color="transparent">
      <view class="dialog-panel density-dialog-panel">
        <view class="dialog-head">
          <view>
            <text class="dialog-kicker">设计管理</text>
            <text>材质密度维护</text>
          </view>
          <button class="dialog-close" @click="closeDensityDialog"><uni-icons type="closeempty" size="20" color="#64748b" /></button>
        </view>
        <view class="dialog-toolbar">
          <view class="dialog-search density-search">
            <uni-icons type="search" size="16" color="#64748b" />
            <input v-model="densityQueryDraft" confirm-type="search" placeholder="请输入材质" @confirm="applyDensityQuery" />
          </view>
          <button class="dialog-primary-btn" :disabled="densityLoading" @click="applyDensityQuery">查询</button>
          <button class="dialog-light-btn" :disabled="densityLoading" @click="resetDensityQuery">重置</button>
          <button class="dialog-outline-btn" @click="startCreateDensity"><uni-icons type="plusempty" size="15" color="#2563eb" /><text>新增</text></button>
          <button class="dialog-icon-btn app-refresh-button" :disabled="densityLoading" @click="loadDensityRows"><uni-icons type="refreshempty" size="17" color="#334155" /><text>刷新</text></button>
        </view>
        <view v-if="densityEditing" class="density-form">
          <input v-model="densityForm.material" placeholder="材质" />
          <input v-model="densityForm.density" type="digit" placeholder="密度" />
          <button class="dialog-primary-btn" :disabled="densitySaving" @click="saveDensity">{{ densitySaving ? '保存中' : '保存' }}</button>
          <button class="dialog-light-btn" :disabled="densitySaving" @click="cancelDensityEdit">取消</button>
        </view>
        <scroll-view class="dialog-table-scroll density-table-scroll" scroll-x scroll-y>
          <view v-if="densityError" class="dialog-error">{{ densityError }}</view>
          <view v-else class="dialog-table density-dialog-table">
            <view class="dialog-table-row dialog-table-head">
              <text>材质</text><text>密度</text><text>创建时间</text><text>更新时间</text><text>操作</text>
            </view>
            <view v-if="densityLoading && !densityRows.length" class="dialog-empty">正在加载材质密度...</view>
            <view v-else-if="!densityRows.length" class="dialog-empty">暂无数据</view>
            <view v-for="row in densityRows" :key="densityId(row)" class="dialog-table-row">
              <text>{{ displayValue(densityMaterialMark(row)) }}</text>
              <text>{{ displayValue(firstText(row.density, row.value)) }}</text>
              <text>{{ formatDialogDate(firstText(row.createTime, row.createdAt, row.created_at)) }}</text>
              <text>{{ formatDialogDate(firstText(row.updateTime, row.updatedAt, row.updated_at)) }}</text>
              <text class="density-actions">
                <text class="link-text" @click="startEditDensity(row)">编辑</text>
                <text class="danger-text" @click="removeDensity(row)">删除</text>
              </text>
            </view>
          </view>
        </scroll-view>
        <view class="dialog-footer">
          <text>共 {{ densityTotal }} 条</text>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="designImportConfirmPopup" type="bottom" background-color="transparent">
      <view class="approval-panel">
        <view class="approval-head">
          <view>
            <text class="approval-kicker">设计导入确认</text>
            <text>提交设计审批</text>
          </view>
          <button class="dialog-close" @click="closeDesignImportConfirm"><uni-icons type="closeempty" size="20" color="#64748b" /></button>
        </view>
        <view class="approval-body">
          <view class="approval-stats">
            <view><text>{{ designImportSheetTypeLabel(activeDesignImportInteraction) }}</text><text>业务类型</text></view>
            <view><text>{{ designImportPreviewRows(activeDesignImportInteraction).length }}</text><text>物料行数</text></view>
            <view><text>{{ designImportTotalQuantity(activeDesignImportInteraction) }}</text><text>合计数量</text></view>
          </view>
          <view class="approval-summary">
            <text>{{ designImportFileName(activeDesignImportInteraction) }}</text>
            <text>{{ designImportSubtitle(activeDesignImportInteraction) }}</text>
          </view>
          <template v-if="!designImportIsChangeSubmit(activeDesignImportInteraction)">
          <view class="approval-type-group">
            <button v-for="item in designApprovalTypeOptions" :key="item.value" :class="activeDesignApprovalType === item.value ? 'approval-type active' : 'approval-type'" :disabled="designImportApprovalTypeDisabled(activeDesignImportInteraction, item.value)" @click="changeDesignApprovalType(item.value)">
              <text>{{ item.label }}</text>
              <text>{{ item.description }}</text>
            </button>
          </view>
          <view v-if="activeDesignApprovalType !== 'new_model' && !isStockPrepareSheetType(designImportSheetType(activeDesignImportInteraction))" class="approval-delivery approval-purchase-reason">
            <view class="approval-delivery-head">
              <text>请购原因</text>
              <text>*</text>
            </view>
            <picker :range="designImportPurchaseReasonOptions" range-key="label" :value="designImportPurchaseReasonIndex" @change="changeDesignImportPurchaseReason">
              <view class="approval-delivery-picker">
                <text :class="designImportPurchaseReason ? 'approval-delivery-value' : 'approval-delivery-placeholder'">
                  {{ designImportPurchaseReasonLabel }}
                </text>
                <uni-icons type="down" size="18" color="#64748b" />
              </view>
            </picker>
            <text class="approval-delivery-help">返修或改模必须选择请购原因。</text>
          </view>
          <view class="approval-delivery">
            <view class="approval-delivery-head">
              <text>交付日期</text>
              <text>*</text>
            </view>
            <picker mode="date" :value="designImportExpectedDate" @change="changeDesignImportExpectedDate">
              <view class="approval-delivery-picker">
                <text :class="designImportExpectedDate ? 'approval-delivery-value' : 'approval-delivery-placeholder'">
                  {{ designImportExpectedDate || '请选择交付日期' }}
                </text>
                <uni-icons type="calendar" size="18" color="#64748b" />
              </view>
            </picker>
            <text class="approval-delivery-help">将按当前选择的交付日期提交设计审批。</text>
          </view>
          <view class="approval-flow-card">
            <view class="approval-flow-head">
              <view>
                <text>审批流程</text>
                <text>{{ designApprovalProcessCodeLabel(activeDesignApprovalType, activeDesignImportInteraction) }}</text>
              </view>
          <button class="dialog-light-btn app-refresh-button" :disabled="approvalConfigLoading" @click="loadDesignApprovalConfig"><uni-icons type="refreshempty" size="15" color="#334155" /><text>{{ approvalConfigLoading ? '读取中' : '刷新流程' }}</text></button>
            </view>
            <view v-if="approvalConfigError" class="approval-error">{{ approvalConfigError }}</view>
            <view v-else-if="approvalConfigLoading && !approvalNodes.length" class="approval-empty">正在读取审批流程...</view>
            <view v-else-if="!approvalNodes.length" class="approval-empty">当前流程暂无可配置审批节点。</view>
            <view v-else class="approval-node-list">
              <view v-for="node in approvalNodes" :key="approvalNodeCode(node)" class="approval-node">
                <view>
                  <text>{{ approvalNodeName(node) }}</text>
                  <text>{{ approvalNodeHint(node) }}</text>
                </view>
                <picker v-if="approvalNodeCanSelectUser(node)" :range="approvalNodeCandidates(node)" range-key="displayLabel" :value="approvalNodePickerIndex(node)" @change="changeApprovalNodeUser(node, $event)">
                  <view class="approval-picker">{{ approvalNodeSelectedLabel(node) }}</view>
                </picker>
                <text v-else class="approval-auto">{{ approvalNodeAutoLabel(node) }}</text>
              </view>
            </view>
          </view>
          </template>
          <textarea
            v-model="designImportRemark"
            class="approval-remark"
            auto-height
            maxlength="200"
            :show-confirm-bar="false"
            :placeholder="designImportIsChangeSubmit(activeDesignImportInteraction) ? '变更原因（必填）' : '备注（可选）'"
          />
        </view>
        <view class="approval-footer">
          <button class="dialog-light-btn" :disabled="designImportSubmitting" @click="closeDesignImportConfirm">取消</button>
          <button class="dialog-primary-btn" :disabled="designImportSubmitting" @click="submitDesignImportConfirm">{{ designImportSubmitting ? '提交中' : '确认提交' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="idleDecisionPopup" type="center" background-color="transparent">
      <view class="idle-decision-dialog">
        <view class="idle-decision-head">
          <view>
            <text>闲置料选择</text>
            <text>{{ idleDecisionSummary }}</text>
          </view>
          <button class="dialog-close" @click="idleDecisionPopup?.close()">
            <uni-icons type="closeempty" size="20" color="#64748b" />
          </button>
        </view>
        <scroll-view class="idle-decision-body" scroll-y>
          <view v-for="candidate in activeIdleCandidates" :key="idleCandidateKey(candidate)" class="idle-candidate-card">
            <text class="idle-candidate-title">{{ idleCandidateLabel(candidate) }}</text>
            <text class="idle-candidate-detail">{{ idleCandidateDetail(candidate) }}</text>
            <text v-if="idleCandidateNote(candidate)" class="idle-candidate-note">{{ idleCandidateNote(candidate) }}</text>
            <view class="idle-candidate-actions">
              <button :disabled="idleActionLoading" @click="saveIdleDecision('use', candidate)">使用</button>
              <button :disabled="idleActionLoading" @click="saveIdleDecision('partial', candidate)">部分使用</button>
            </view>
          </view>
          <view v-if="!activeIdleCandidates.length" class="approval-empty">没有可用闲置料候选。</view>
        </scroll-view>
        <view class="idle-decision-footer">
          <text v-if="idleActionError">{{ idleActionError }}</text>
          <button :disabled="idleActionLoading" @click="saveIdleDecision('skip')">不使用闲置料</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">设计人员</text>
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
          <view v-if="!groupedLocalSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-title">{{ group.label }}</text>
            <view v-for="item in group.items" :key="item.sessionId" :class="['session-item', { active: sessionId === item.sessionId && currentMode === 'chat', 'has-open-actions': historySessionActionId === item.sessionId }]" @click="openHistorySession(item)">
              <view class="session-item-main">
                <text class="session-title">{{ item.title || '设计人员对话' }}</text>
                <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
              </view>
              <view class="design-history-action-wrap">
                <button class="design-history-more" aria-label="会话操作" @click.stop="toggleHistorySessionActions(item)">
                  <uni-icons type="more-filled" size="17" color="#64748b" />
                </button>
                <view v-if="historySessionActionId === item.sessionId" class="design-history-menu">
                  <button @click.stop="toggleHistorySessionPinned(item)">
                    <uni-icons type="star" size="15" color="#334155" />
                    <text>{{ item.pinnedAt ? '取消置顶' : '置顶' }}</text>
                  </button>
                  <button @click.stop="archiveHistorySession(item)">
                    <uni-icons type="folder-add" size="15" color="#334155" />
                    <text>归档</text>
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
    <QualityDispatchActionPopup ref="qualityDispatchActionPopup" @updated="loadQualityDispatchTodos" />

    <!-- #ifdef H5 -->
    <DxfDrawingPreview v-model:visible="dxfPreviewVisible" :url="dxfPreviewUrl" :fileName="dxfPreviewFileName" />
    <!-- #endif -->
  </view>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS, STORAGE_KEY_TOKEN, STORAGE_KEY_USER_INFO } from '../constants/app'
import { designAiConversationApi } from '../api/design/aiConversation'
import { designUploadApi } from '../api/design/upload'
import { designDensityApi } from '../api/design/density'
import { agentNotificationApi } from '../api/common/agentNotification'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'
import QualityDispatchActionPopup from '../components/QualityDispatchActionPopup.vue'
import DesignUploadProgressCard from '../components/DesignUploadProgressCard.vue'
import { downloadDrawingFile as downloadDrawingFileCompat, fetchDrawingBlob, drawingContentTypeIsImage, drawingResponseIsImage, drawingResponseIsDxf, sniffBlobImage, isDxfText } from '../utils/drawingPreview'
import { resolveDrawingFileUrl } from '../../../utils/drawingPreviewResource'
import { chooseErrorMessage, chooseFileCompat, normalizeChosenFile } from '../utils/androidFilePicker'
import { designUploadDrawingProcessing, designUploadLatestEventSeq, designUploadRematchIsProcessing, designUploadResultEventAfter, extractDesignUploadSessionId, waitForDesignAgentSessionUploadCompletion, waitForDesignUploadCompletion } from '../utils/designUploadSession'
import { applyDesignUploadAuthority, extractDesignUploadAuthority } from '../utils/designUploadAuthority'
import {
  DESIGN_APPROVAL_TYPE_OPTIONS,
  designApprovalSelectionType,
  designApprovalTypeConflictsWithParsed,
  effectiveDesignImportOrderType
} from '../utils/designImportOrderType'
import { materialTypeDisplay, resolveMaterialCollectionCategory } from '../utils/designMaterialSemantics'
import {
  DESIGN_UPLOAD_COMPLETION_DISPLAY_MS,
  clearPendingDesignUploadProgress,
  designUploadProgressFinished,
  designUploadProgressFromElapsed,
  hasMoldRepairResultAfter,
  isMoldRepairResultWidget,
  moldRepairResultWidgetKey,
  readPendingDesignUploadProgress,
  writePendingDesignUploadProgress
} from '../utils/designUploadProgress'
import {
  applyDrawingCorrectionByMessage,
  collectDrawingCorrectionMessages,
  isDrawingCorrectionMessage,
  materialShape,
  syncDrawingMatchFlags
} from '../utils/drawingCorrection'
import {
  buildDesignUploadIssueGroups,
  designUploadHiddenIssueCount,
  designUploadIssueCount,
  normalizeDesignUploadAssistantContent
} from '../utils/designUploadMessages'
import {
  applyDesignUploadPreviewFieldEdit,
  designUploadCalculationProcessRows,
  designUploadHardwarePriceValue,
  designUploadPaintRequirementLabel,
  designUploadPreviewBrandOptions,
  designUploadPreviewCalculationProcessValue,
  designUploadPreviewEditorKind,
  designUploadPreviewHardwareTypeValue,
  designUploadPreviewRowValue,
  designUploadPreviewQuantityErrors,
  designUploadRepriceResult,
  mergeDesignUploadPreviewRows
} from '../utils/designUploadPreviewEditor'
import { DESIGN_UPLOAD_FILENAME_HINT, designUploadFileValidationReason } from '../utils/designUploadFileRules'
import { notifyPersistedDownload, openPersistedDownload, persistDownloadedFile } from '../utils/downloadFileCompat'
import {
  agentNotificationActions,
  drawingAnomalyPanelSummary,
  filterDrawingAnomalyNotifications,
  normalizeDrawingAnomalyNotifications,
  notificationPayload,
  parseDrawingAttachments
} from '../utils/drawingAnomaly'
import {
  designApprovalFixedUserText,
  designApprovalNodeCanSelectUser,
  designApprovalNodeCandidates,
  designApprovalNodeCode,
  designApprovalNodeName,
  designApprovalStatusLabel,
  designApprovalUserMeta,
  designBusinessTypeLabel,
  designDrawingStatusLabel,
  designStatusLabel,
  normalizeDesignApprovalConfig,
  normalizeDesignApprovalNodes
} from '../utils/designApproval'
import {
  QUALITY_DISPATCH_STAGE_OPTIONS,
  QUALITY_DISPATCH_STATUS_OPTIONS,
  qualityDispatchActionLabel,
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
// #ifdef H5
import DxfDrawingPreview from '../../../components/DxfDrawingPreview.vue'
// #endif

const toastApi = useToast()
const toast = {
  ...toastApi,
  success: toastApi.showSuccessToast,
  error: toastApi.showErrorToast
}
const currentMode = ref('todo')
const sessionId = ref('')
const sessionState = ref({})
const residentSessionId = ref('')
const roleNotificationState = ref({})
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const initialized = ref(false)
let designImportSessionPollingGeneration = 0
const designUploadProgress = ref(null)
const designUploadResultHoldAfterSeq = ref(null)
let designUploadProgressSessionId = ''
let designUploadProgressTimer = null
let designUploadProgressClearTimer = null
const scrollIntoView = ref('')
const sessionDrawer = ref(null)
const historySessionActionId = ref('')
const designOrderDialog = ref(null)
const densityDialog = ref(null)
const designImportConfirmPopup = ref(null)
const idleDecisionPopup = ref(null)
const localSessions = ref([])
const roleQueueSummary = ref(null)
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const qualityDispatchRows = ref([])
const qualityDispatchLoading = ref(false)
const qualityDispatchError = ref('')
const expandedQualityDispatchItems = ref({})
const qualityDispatchActionPopup = ref(null)
const qualityDispatchFilterMonth = ref('')
const qualityDispatchFilterStatus = ref('')
const qualityDispatchFilterMoldNo = ref('')
const qualityDispatchFilterDepartment = ref('')
const qualityDispatchFilterStage = ref('')
const drawingAnomalyRows = ref([])
const drawingAnomalyLoading = ref(false)
const drawingAnomalyError = ref('')
const drawingAnomalyLoaded = ref(false)
const drawingAnomalyTotalCount = ref(0)
const drawingAnomalyKeyword = ref('')
const DRAWING_ANOMALY_DEFAULT_EXPANDED = true
const drawingAnomalyExpanded = ref(DRAWING_ANOMALY_DEFAULT_EXPANDED)
const orderRows = ref([])
const orderLoading = ref(false)
const orderError = ref('')
const orderQueryDraft = ref('')
const orderQuery = ref('')
const expandedMolds = ref({})
const expandedOrders = ref({})
const orderDetails = ref({})
const orderDetailLoading = ref({})
const orderDetailErrors = ref({})
const designSheetType = ref('hardware')
const designBusinessType = ref('new_model')
const selectedFile = ref(null)
const expandedDesignImportPreviews = ref({})
const designImportPreviewPages = ref({})
const designImportPreviewCache = new WeakMap()
const designImportPreviewObjectKeys = new WeakMap()
let designImportPreviewObjectKeySeed = 0
const expandedDesignImportIssues = ref({})
const moldRepairComparisonImages = ref({})
const submittedDesignImportKeys = ref({})
const activeDesignImportInteraction = ref(null)
const designImportRemark = ref('')
const designImportExpectedDate = ref('')
const designImportPurchaseReason = ref('')
const designImportSubmitting = ref(false)
const activeDesignApprovalType = ref('new_model')
const approvalConfigs = ref({})
const approvalConfigLoading = ref(false)
const approvalConfigError = ref('')
const approvalSelectedUsers = ref({})
const designImportRematching = ref(false)
const dialogOrderRows = ref([])
const dialogOrderLoading = ref(false)
const dialogOrderError = ref('')
const dialogOrderQueryDraft = ref('')
const dialogOrderQuery = ref('')
const dialogOrderStatusIndex = ref(0)
const dialogOrderTotal = ref(0)
const dialogOrderStatusOptions = [
  { label: '全部状态', value: '' },
  { label: '审批确认', value: 'approval_pending' },
  { label: '已驳回', value: 'rejected' },
  { label: '拆单分组', value: 'split_group' },
  { label: '已完成', value: 'done' }
]
const designApprovalTypeOptions = DESIGN_APPROVAL_TYPE_OPTIONS
const designImportPurchaseReasonOptions = [
  { label: '客户设变', value: 'customer_change' },
  { label: '设计异常', value: 'design_abnormal' },
  { label: '加工异常', value: 'machining_abnormal' },
  { label: '组立异常', value: 'assembly_abnormal' },
  { label: '试模异常', value: 'trial_mold_abnormal' },
  { label: '外协异常', value: 'outsourcing_abnormal' },
  { label: '制程改善', value: 'process_improvement' },
  { label: '其他异常', value: 'other_abnormal' }
]
const DESIGN_IMPORT_STEEL_SHAPES = ['方料', '圆料', '圆环料']
const DESIGN_IMPORT_HARDWARE_SHAPES = ['方料', '圆料', '待确认', '未识别']
const DESIGN_IMPORT_HEAT_TREATMENTS = ['未选择', '普通', '真空', '深冷']
const DESIGN_IMPORT_AGING_TREATMENTS = ['是', '否']
const DESIGN_IMPORT_STEEL_BRANDS = ['未选择', '国产', '进口']
const DESIGN_IMPORT_STEEL_PRICE_FIELDS = [
  'unit_price', 'unitPrice', 'material_unit_price', 'materialUnitPrice',
  'material_amount', 'materialAmount', 'process_unit_price', 'processUnitPrice',
  'process_amount', 'processAmount', 'total_price', 'totalPrice',
  'final_price_source', 'finalPriceSource', 'steel_surcharge_amount', 'steelSurchargeAmount',
  'steel_base_unit_price', 'steelBaseUnitPrice', 'steel_surcharge_piece_fee', 'steelSurchargePieceFee',
  'steel_surcharge_rule_ids', 'steelSurchargeRuleIds',
  'steel_aging_price_id', 'steelAgingPriceId', 'steel_aging_unit_price', 'steelAgingUnitPrice',
  'steel_aging_amount', 'steelAgingAmount', 'steel_aging_partner_id', 'steelAgingPartnerId',
  'steel_aging_partner_name', 'steelAgingPartnerName', 'steel_long_fee_rule_id', 'steelLongFeeRuleId',
  'steel_long_fee_price', 'steelLongFeePrice', 'steel_long_fee_amount', 'steelLongFeeAmount',
  'steel_price_id', 'steelPriceId', 'steel_price_supplier_binding_id', 'steelPriceSupplierBindingId',
  'steel_base_amount', 'steelBaseAmount', 'steel_split_weight', 'steelSplitWeight'
]
const designImportSteelRepriceTokens = new WeakMap()
const densityRows = ref([])
const densityLoading = ref(false)
const densitySaving = ref(false)
const densityError = ref('')
const densityQueryDraft = ref('')
const densityQuery = ref('')
const densityTotal = ref(0)
const densityEditing = ref(false)
const densityForm = ref({ id: '', material: '', density: '' })
const activeIdleRow = ref(null)
const activeIdleCandidates = ref([])
const activeIdleOrderKey = ref('')
const idleActionLoading = ref(false)
const idleActionError = ref('')
const LOCAL_SESSIONS_KEY = 'design_ai_conversation_sessions'
const MOLD_REPAIR_COMPARISON_WIDGET = 'mold_repair.drawing.comparison'
const MOLD_REPAIR_REPORT_WIDGET = 'procurement.design_mold_repair.report'
const MOLD_REPAIR_IMAGE_KINDS = [
  { key: 'old', label: '修改前', missingText: '未找到历史截图' },
  { key: 'new', label: '修改后', missingText: '未生成新图截图' }
]
const designPromptGroups = [
  {
    title: '项目对话',
    prompts: [
      '问一下青岛韩跃 M250238-P4 这单接不接',
      '订单 PO20260716007 货发了吗？',
      '订单 PO20260716007 的物流单号是多少？'
    ]
  },
  {
    title: '通用对话',
    prompts: [
      '我要拆单',
      '说明一下待接单和催单中的区别'
    ]
  },
  {
    title: '采购状态查询',
    prompts: [
      '查一下 M250238-P4 的钢料采购状态',
      '查看 M250238-P4 的采购订单到货进度',
      '青岛韩跃当前有哪些未完成订单？',
      '查看我负责的待接单采购订单',
      '哪些钢料订单交期临近？'
    ]
  }
]

const roleQueueItems = computed(() => normalizeList(roleQueueSummary.value))
const roleNotifications = computed(() => {
  const state = record(roleNotificationState.value)
  const rows = normalizeList(state.role_notifications || state.roleNotifications)
  const viewerKey = firstText(state.roleNotificationViewerKey, state.role_notification_viewer_key)
  const readByActor = record(state.role_notification_read_by_actor || state.roleNotificationReadByActor)
  const dismissedByActor = record(state.role_notification_dismissed_by_actor || state.roleNotificationDismissedByActor)
  const readIds = new Set(viewerKey && Array.isArray(readByActor[viewerKey]) ? readByActor[viewerKey].map((id) => firstText(id)) : [])
  const dismissedIds = new Set(viewerKey && Array.isArray(dismissedByActor[viewerKey]) ? dismissedByActor[viewerKey].map((id) => firstText(id)) : [])
  return rows.filter((item, index) => {
    const id = firstText(item?.id, item?.notificationId, item?.notification_id, `role-${index}`)
    return !readIds.has(id) && !dismissedIds.has(id)
  })
})
const todoRefreshing = computed(() => qualityDispatchLoading.value || drawingAnomalyLoading.value || roleQueueLoading.value)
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
  return rows.length ? `${pending} 条待处理 · ${processing} 条处理中 · ${archived} 条已归档` : '暂无品质分发待办'
})
const filteredDrawingAnomalyRows = computed(() => filterDrawingAnomalyNotifications(
  drawingAnomalyRows.value,
  {
    keyword: drawingAnomalyKeyword.value
  }
))
const drawingAnomalyHasFilters = computed(() => Boolean(drawingAnomalyKeyword.value.trim()))
const drawingAnomalySummary = computed(() => drawingAnomalyPanelSummary({
  rows: drawingAnomalyRows.value,
  visibleRows: filteredDrawingAnomalyRows.value,
  loaded: drawingAnomalyLoaded.value,
  loading: drawingAnomalyLoading.value,
  error: drawingAnomalyError.value,
  previousTotalCount: drawingAnomalyTotalCount.value,
  previousVisibleCount: filteredDrawingAnomalyRows.value.length || drawingAnomalyTotalCount.value,
  expanded: drawingAnomalyExpanded.value
}))
const drawingAnomalySubtitle = computed(() => {
  const summary = drawingAnomalySummary.value
  if (summary.loading && !summary.countReady) return '正在读取'
  if (summary.totalCount > 0) {
    const filterText = drawingAnomalyHasFilters.value ? ' · 已应用筛选' : ' · 请核对图纸后回复加工方'
    const refreshText = summary.loading ? ' · 正在刷新' : filterText
    return `当前可见 ${summary.visibleCount} / 共 ${summary.totalCount} 条待跟进${refreshText}`
  }
  if (drawingAnomalyError.value && !summary.countReady) return '读取失败，请刷新重试'
  return drawingAnomalyHasFilters.value ? '未找到匹配任务' : '暂无图纸型号异常待办'
})
const todoSummary = computed(() => {
  const items = roleQueueItems.value
  return {
    pending: numberValue(roleQueueSummary.value?.pending ?? roleQueueSummary.value?.pendingCount, items.filter((item) => item.status !== 'in_progress' && item.status !== 'waiting_external').length),
    inProgress: numberValue(roleQueueSummary.value?.inProgress ?? roleQueueSummary.value?.in_progress, items.filter((item) => item.status === 'in_progress').length),
    waitingExternal: numberValue(roleQueueSummary.value?.waitingExternal ?? roleQueueSummary.value?.waiting_external, items.filter((item) => item.status === 'waiting_external').length)
  }
})
const designOrderGroups = computed(() => {
  const groups = new Map()
  orderRows.value.forEach((row) => {
    const moldNo = displayValue(firstText(row.moldNo, row.mold_no, row.projectNo, row.project_no), '未分组')
    if (!groups.has(moldNo)) groups.set(moldNo, [])
    groups.get(moldNo).push(row)
  })
  return Array.from(groups.entries())
    .map(([moldNo, rows]) => ({ moldNo, rows: [...rows].sort((a, b) => orderTimeValue(b) - orderTimeValue(a)) }))
    .sort((a, b) => orderTimeValue(b.rows[0]) - orderTimeValue(a.rows[0]))
})
const groupedLocalSessions = computed(() => {
  const groups = []
  localSessions.value
    .filter((item) => !item.archived)
    .sort((left, right) => {
      if (Boolean(left.pinnedAt) !== Boolean(right.pinnedAt)) return left.pinnedAt ? -1 : 1
      return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
    })
    .forEach((item) => {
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
const isAwaitingAiReply = computed(() => sending.value && messages.value.length > 0)
const activeApprovalConfig = computed(() => record(approvalConfigs.value[designImportApprovalConfigKey(activeDesignImportInteraction.value)]))
const approvalNodes = computed(() => normalizeApprovalNodes(activeApprovalConfig.value))
const sheetTypeLabel = computed(() => {
  const map = { hardware: '五金', steel: '钢料', stock_prepare: '备料', mold_repair: '修改图纸' }
  return map[designSheetType.value] || '五金'
})
const businessTypeLabel = computed(() => {
  const map = { new_model: '新模', repair_other: '修图改图', repair_model: '返修', change_model: '改模' }
  return map[designBusinessType.value] || '新模'
})
const selectedFileChipText = computed(() => ['mold_repair', 'stock_prepare'].includes(designSheetType.value) ? sheetTypeLabel.value : `${sheetTypeLabel.value} / ${businessTypeLabel.value}`)
const idleDecisionSummary = computed(() => firstText(idleDecisionDisplay(activeIdleRow.value), `有${activeIdleCandidates.value.length}条闲置料可匹配，请确认是否使用闲置料后再下单`))

function modeClass(mode, base = 'mode-tab') { return currentMode.value === mode ? `${base} active` : base }
function normalizeList(value) { return Array.isArray(value) ? value : Array.isArray(value?.items) ? value.items : Array.isArray(value?.tasks) ? value.tasks : Array.isArray(value?.rows) ? value.rows : Array.isArray(value?.data) ? value.data : Array.isArray(value?.data?.items) ? value.data.items : Array.isArray(value?.data?.rows) ? value.data.rows : [] }
function numberValue(value, fallback = 0) { const n = Number(value); return Number.isFinite(n) ? n : fallback }
function firstText(...values) { for (const value of values) if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim(); return '' }
function designUploadOriginalFilename(file = {}) {
  return firstText(file.name, file.fileName, file.originalFilename, file.original_filename)
}
function displayValue(value, fallback = '-') { return firstText(value) || fallback }
function record(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : {} }
function isAgentUnavailableMessage(value) { return /502|bad gateway|econnrefused|无法连接|agent 后端/i.test(String(value || '')) }
function roleNotificationId(notification = {}, index = 0) {
  return firstText(notification.id, notification.notificationId, notification.notification_id, `role-${index}`)
}
function applyRoleNotificationResponse(data = {}) {
  const current = record(roleNotificationState.value)
  const viewerKey = firstText(data.viewerKey, data.viewer_key, current.roleNotificationViewerKey, current.role_notification_viewer_key)
  const notifications = Array.isArray(data.roleNotifications || data.role_notifications)
    ? (data.roleNotifications || data.role_notifications)
    : normalizeList(current.role_notifications || current.roleNotifications)
  const readIds = Array.isArray(data.readNotificationIds || data.read_notification_ids)
    ? (data.readNotificationIds || data.read_notification_ids)
    : []
  const dismissedIds = Array.isArray(data.dismissedNotificationIds || data.dismissed_notification_ids)
    ? (data.dismissedNotificationIds || data.dismissed_notification_ids)
    : []
  roleNotificationState.value = {
    ...current,
    role_notifications: notifications,
    roleNotificationViewerKey: viewerKey,
    role_notification_viewer_key: viewerKey,
    role_notification_read_by_actor: {
      ...record(current.role_notification_read_by_actor || current.roleNotificationReadByActor),
      ...(viewerKey ? { [viewerKey]: readIds } : {})
    },
    role_notification_dismissed_by_actor: {
      ...record(current.role_notification_dismissed_by_actor || current.roleNotificationDismissedByActor),
      ...(viewerKey ? { [viewerKey]: dismissedIds } : {})
    }
  }
}
function qualityDispatchKey(item) {
  return firstText(
    item.repairOrderId,
    item.repair_order_id,
    item.repairNo,
    item.repair_no,
    item.exceptionId,
    item.exception_id,
    [
      firstText(item.moldNo, item.mold_no),
      firstText(item.partNo, item.part_no, item.partName, item.part_name),
      firstText(item.reporterDeptName, item.reporter_dept_name, item.reporterDept),
      firstText(item.reporterUserName, item.reporter_user_name, item.reporterName)
    ].filter(Boolean).join('|')
  )
}
function qualityDispatchTitle(item) {
  return displayValue(firstText(item.repairNo, item.repair_no, item.requestNo, item.request_no, item.exceptionNo, item.exception_no), '品质分发单')
}
function qualityDispatchMoldPart(item) {
  return displayValue([firstText(item.moldNo, item.mold_no), firstText(item.partNo, item.part_no, item.partName, item.part_name)].filter(Boolean).join(' / '))
}
function qualityDispatchReporter(item) {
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
function qualityDispatchStage(item) {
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
  return qualityDispatchCanAct(item, { viewerRoleKey: 'design_user', viewerUserId: qualityDispatchCurrentUserId() })
}
function qualityDispatchActionText(item) {
  return qualityDispatchActionLabel(item, { viewerRoleKey: 'design_user', viewerUserId: qualityDispatchCurrentUserId() })
}
function qualityDispatchVisibleRows(rows = []) {
  const byRepair = new Map()
  normalizeList(rows).forEach((item, index) => {
    const key = firstText(
      item.repairOrderId,
      item.repair_order_id,
      item.repairNo,
      item.repair_no,
      `quality:${index}`
    )
    byRepair.set(key, item)
  })
  return Array.from(byRepair.values()).sort((left, right) => {
    const leftTime = new Date(firstText(left.updatedAt, left.updated_at, left.createdAt, left.created_at)).getTime()
    const rightTime = new Date(firstText(right.updatedAt, right.updated_at, right.createdAt, right.created_at)).getTime()
    return (Number.isNaN(rightTime) ? 0 : rightTime) - (Number.isNaN(leftTime) ? 0 : leftTime)
  })
}
function qualityDispatchStageLabel(item) {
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
  return map[stage] || statusLabel(stage) || '品质处理'
}
function qualityDispatchContent(item) {
  return displayValue(firstText(
    item.abnormalDesc,
    item.abnormal_desc,
    item.abnormalReason,
    item.abnormal_reason,
    item.description,
    item.remark
  ), '品质分发待处理')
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
function qualityDispatchMeta(item) {
  const supplier = qualityDispatchNested(item, 'supplierCollaboration', 'supplier_collaboration')
  const assignees = qualityDispatchAssignees(item)
  const relatedDocNo = firstText(item.relatedDocNo, item.related_doc_no, item.relatedOrderNo, item.related_order_no)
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
    { label: '异常类型', value: firstText(item.exceptionType, item.exception_type, item.type) },
    { label: '异常等级', value: firstText(item.exceptionLevel, item.exception_level, item.level) },
    { label: '异常编号', value: firstText(item.exceptionId, item.exception_id, item.exceptionNo, item.exception_no) },
    { label: '严重程度', value: firstText(item.severityLabel, item.severity_label, item.severity) },
    { label: '来源模块', value: firstText(item.sourceModule, item.source_module, item.sourceType, item.source_type) },
    { label: '责任处理', value: responsibility },
    { label: '方案进度', value: qualityDispatchSolutionProgress(item) },
    { label: '当前节点截止', value: firstText(item.dueTime, item.due_time, item.planDeadline, item.plan_deadline, item.deadline) },
    { label: '解决方法', value: qualityDispatchStage(item) === 'pending_quality_dispatch' ? '' : firstText(item.solutionContent, item.solution_content) }
  ]
  return rows.filter((entry) => firstText(entry.value)).map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}
function qualityDispatchDetailMeta(item) {
  return qualityDispatchMeta(item).filter((entry) => !['模号/零件', '上报方'].includes(entry.label))
}
function qualityDispatchTimeline(item) {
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
function qualityDispatchAttachmentKey(attachment = {}) { return `${firstText(attachment.url)}:${firstText(attachment.name)}` }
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
function drawingNotificationPayload(notification) { return notificationPayload(notification) }
function drawingAnomalyKey(item) {
  const payload = drawingNotificationPayload(item)
  return firstText(item.id, item.notificationId, item.notification_id, payload.orderNo, payload.order_no, payload.projectNo, payload.project_no, Math.random())
}
function drawingAnomalyTitle(item) {
  const payload = drawingNotificationPayload(item)
  return displayValue(firstText(item.title, payload.meta, payload.title), '图纸型号异常')
}
function drawingAnomalyOrderNo(item) {
  const payload = drawingNotificationPayload(item)
  return firstText(payload.orderNo, payload.order_no, item.orderNo, item.order_no)
}
function drawingAnomalyContent(item) {
  const payload = drawingNotificationPayload(item)
  return displayValue(firstText(item.message, item.content, payload.message, payload.content, payload.summary), '加工方反馈图纸文件问题，请核对图纸/物料版本并回复加工方。')
}
function drawingAnomalyMeta(item) {
  const payload = drawingNotificationPayload(item)
  const meta = [
    { label: '项目号', value: firstText(payload.projectNo, payload.project_no, item.projectNo, item.project_no) },
    { label: '模具号', value: firstText(payload.moldNo, payload.mold_no, item.moldNo, item.mold_no) },
    { label: '零件号', value: firstText(payload.partNo, payload.part_no, item.partNo, item.part_no) },
    { label: '加工方', value: firstText(payload.supplierName, payload.supplier_name, item.supplierName, item.supplier_name) }
  ]
  return meta.filter((entry) => firstText(entry.value)).map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}
function drawingAnomalyAttachments(item = {}) {
  const payload = drawingNotificationPayload(item)
  return parseDrawingAttachments(
    payload.attachments || payload.files || payload.drawingFiles || payload.drawing_files || item.attachments,
    firstText(payload.exceptionId, payload.exception_id, item.exceptionId, item.exception_id)
  )
}
function drawingAttachmentKey(attachment = {}) { return `${firstText(attachment.url)}:${firstText(attachment.name)}` }
function drawingAnomalyAction(item = {}) {
  if (item.__notificationSource !== 'erp') return null
  return agentNotificationActions(item)[0] || null
}
function drawingAnomalyCanOpen(item = {}) { return Boolean(drawingAnomalyAction(item)) }
function taskPayload(task) { const payload = record(task?.payload); return Object.keys(record(payload.design)).length ? record(payload.design) : payload }
function taskKey(task) { return firstText(task?.id, task?.task_id, task?.source_biz_id, task?.title, Math.random()) }
function taskStageText(task) { const s = firstText(task?.status); return s === 'in_progress' ? '处理中' : s === 'waiting_external' ? '外部等待' : s === 'done' ? '已完成' : '待处理' }
function designTaskBadge(task) { return designStatusLabel(firstText(taskPayload(task).stageLabel, taskPayload(task).statusLabel, taskPayload(task).status), '设计处理') }
function designTaskTitle(task) { const p = taskPayload(task); const no = firstText(p.requestNo, p.request_no, p.designNo, p.design_no, p.moldNo, task?.source_biz_id); return no ? `设计任务：${no}` : displayValue(task?.title, '设计任务') }
function designTaskMeta(task) { const p = taskPayload(task); return [{ label: '设计单', value: displayValue(firstText(p.requestNo, p.request_no, p.designNo)) }, { label: '模号', value: displayValue(firstText(p.moldNo, p.mold_no)) }, { label: '业务类型', value: designBusinessTypeLabel(firstText(p.typeLabel, p.type_label, p.businessType, p.business_type), '-') }, { label: '当前阶段', value: designStatusLabel(firstText(p.currentStageLabel, p.current_stage_label, p.stageLabel, p.stage), '-') }] }
function designTaskSummary(task) { return displayValue(firstText(taskPayload(task).summary, taskPayload(task).description, task?.summary), '可在订单中心查看设计单流转与物料明细。') }
function statusLabel(value) {
  return designStatusLabel(value)
}
function designOrderId(row) { return firstText(row.requestId, row.request_id, row.id, row.requestNo, row.request_no) }
function designOrderNo(row) {
  const no = displayValue(firstText(row.requestNo, row.request_no, row.orderNo, row.order_no), '设计单')
  const type = firstText(row.typeLabel, row.type_label, row.sourceLabel, row.source_label)
  return type && !no.includes(type) ? `${no}（${type}）` : no
}
function designOrderUpdatedAt(row) { return firstText(row.updatedAt, row.updated_at, row.lastModifiedAt, row.last_modified_at, row.lastModified, row.last_modified, row.createdAt, row.created_at, row.createTime, row.create_time) }
function orderTimeValue(row = {}) {
  const text = designOrderUpdatedAt(row)
  const time = Date.parse(text.replace(/-/g, '/'))
  return Number.isFinite(time) ? time : 0
}
function designOrderStatus(row, detail = null) {
  return statusLabel(firstText(
    detail?.statusLabel,
    detail?.status_label,
    detail?.currentStatusLabel,
    detail?.current_status_label,
    detail?.currentStageLabel,
    detail?.current_stage_label,
    detail?.approvalStatusLabel,
    detail?.approval_status_label,
    row.statusLabel,
    row.status_label,
    row.currentStatusLabel,
    row.current_status_label,
    row.currentStageLabel,
    row.current_stage_label,
    detail?.status,
    detail?.currentStatus,
    detail?.current_status,
    row.currentStatus,
    row.current_status,
    row.status
  ))
}
function designOrderNextAction(row, detail = null) {
  const explicit = firstText(row.nextActionLabel, row.next_action_label, detail?.nextActionLabel, detail?.next_action_label)
  if (explicit) return explicit
  const nodeCode = firstText(detail?.currentApprovalNodeCode, detail?.current_approval_node_code, row.currentApprovalNodeCode, row.current_approval_node_code)
  const nodeName = firstText(detail?.currentApprovalNodeName, detail?.current_approval_node_name, row.currentApprovalNodeName, row.current_approval_node_name)
  const nodeMap = {
    design_manager_approval: '等待设计主管审批',
    general_manager_approval: '等待董事长审批',
    procurement_manager_approval: '等待采购主管审批'
  }
  if (nodeCode && nodeMap[nodeCode]) return nodeMap[nodeCode]
  if (nodeName) {
    if (nodeName.includes('设计主管')) return '等待设计主管审批'
    if (nodeName.includes('总经理') || nodeName.includes('董事长')) return '等待董事长审批'
    if (nodeName.includes('采购主管')) return '等待采购主管审批'
    return `等待${nodeName}`
  }
  const stageText = [
    firstText(detail?.currentStageCode, detail?.current_stage_code, detail?.currentStageLabel, detail?.current_stage_label),
    row.approvalStatus,
    row.approval_status,
    row.statusLabel,
    row.status_label,
    designOrderStatus(row, detail)
  ].join(' ').toLowerCase()
  if (/design_approved|approved|order_created|order_placed|place_order|supplier_decision|purchase_order_pending_supplier_acceptance|已下单/.test(stageText)) return '供应商接单或拒单'
  if (/split_group|拆单/.test(stageText)) return '采购拆单或分组'
  if (/approval_confirm|design_pending|pending|待审批|审批确认/.test(stageText)) return '未读取到 ERP 审批节点'
  if (/follow_up|跟单/.test(stageText)) return '跟进交期和到货'
  if (/shipping_logistics|发货/.test(stageText)) return '确认发货物流'
  if (/receiving_inspection|收货/.test(stageText)) return '收货验收'
  if (/finish_inbound|完工/.test(stageText)) return '流程已完成'
  return designStatusLabel(firstText(row.currentStageLabel, row.current_stage_label, row.stageLabel, row.stage_label), '查看详情')
}
function designOrderItemCount(row) { return numberValue(row.itemCount ?? row.item_count ?? row.detailCount ?? row.detail_count, 0) }
function approvalNodeLabel(row, detail = null) {
  const nodeName = firstText(detail?.currentApprovalNodeName, detail?.current_approval_node_name, row.currentApprovalNodeName, row.current_approval_node_name)
  if (nodeName) return nodeName
  const approvalStatus = firstText(detail?.approvalStatus, detail?.approval_status, row.approvalStatus, row.approval_status)
  const stageCode = firstText(detail?.currentStageCode, detail?.current_stage_code, row.currentStageCode, row.current_stage_code)
  if (approvalStatus === 'pending' || stageCode === 'approval_confirm') return '未读取到 ERP 审批节点'
  return '-'
}
function designOrderApprovalStatus(row, detail = null) {
  return designApprovalStatusLabel(firstText(
    detail?.approvalStatus,
    detail?.approval_status,
    detail?.approvalStatusLabel,
    detail?.approval_status_label,
    row.approvalStatus,
    row.approval_status,
    row.approvalStatusLabel,
    row.approval_status_label
  ), '未读取到 ERP 审批状态')
}
function detailItems(detail) { return normalizeList(detail?.items).length ? normalizeList(detail.items) : normalizeList(detail?.details || detail?.materialItems || detail?.data?.items) }
function designOrderExceptionLabel(row) {
  if (firstText(row.rejected, row.isRejected, row.is_rejected) === 'true' || designOrderStatus(row) === '已驳回') return '驳回'
  return designStatusLabel(firstText(row.exceptionLabel, row.exception_label, row.abnormalLabel, row.abnormal_label), '')
}
function orderMaterialKind(row = {}, detail = null) {
  const items = detailItems(detail)
  const category = resolveMaterialCollectionCategory(items, { ...record(row), ...record(detail) })
  if (category) return category
  const text = [
    firstText(row.typeLabel, row.type_label, row.sourceLabel, row.source_label, row.sourceType, row.source_type, row.sheetType, row.sheet_type, row.businessType, row.business_type, row.orderType, row.order_type, row.materialCategory, row.material_category),
    firstText(detail?.typeLabel, detail?.type_label, detail?.sourceLabel, detail?.source_label, detail?.sourceType, detail?.source_type, detail?.sheetType, detail?.sheet_type, detail?.materialCategory, detail?.material_category),
    ...items.map((item) => firstText(item.materialCategory, item.material_category, item.drawingStatus, item.drawing_status, item.drawingFlag, item.drawing_flag, item.drawingName, item.drawing_name, item.drawingFileName, item.drawing_file_name, item.drawingPreviewUrl, item.drawing_preview_url, item.materialMark, item.material_mark, item.steelGrade))
  ].filter(Boolean).join(' ')
  if (/五金|hardware|standard|标准件/i.test(text)) return 'hardware'
  if (/钢料|钢材|steel|steel_plate/i.test(text)) return 'steel'
  if (items.some((item) => firstText(item.drawingStatus, item.drawing_status, item.drawingFlag, item.drawing_flag, item.drawingName, item.drawing_name, item.drawingFileName, item.drawing_file_name, item.drawingPreviewUrl, item.drawing_preview_url))) return 'hardware'
  return 'steel'
}
function orderDetailKindClass(row = {}, detail = null) { return `kind-${orderMaterialKind(row, detail)}` }
function orderDrawingHasSignal(item = {}) {
  const info = orderDrawingInfo(item)
  return Boolean(info && (
    info.status
    || info.statusLabel
    || info.drawingAccessStatus
    || info.previewUrl
    || info.downloadUrl
    || info.source
    || info.fileName
  ))
}
function orderDrawingAccessStatus(item = {}) {
  return firstText(orderDrawingInfo(item)?.drawingAccessStatus).toLowerCase().replace(/[-\s]+/g, '_')
}
function orderDrawingIsUnavailable(item = {}) {
  return [
    'unavailable', 'denied', 'forbidden', 'blocked', 'not_allowed',
    'no_access', 'unauthorized', 'expired', 'revoked', 'false', '0'
  ].includes(orderDrawingAccessStatus(item))
}
function orderShowsDrawing(row = {}, detail = null) {
  if (orderMaterialKind(row, detail) === 'steel') return false
  const items = detailItems(detail)
  return [row, ...items].some(orderDrawingHasSignal)
}
function orderShowsModifyReason(row = {}, detail = null) { return orderMaterialKind(row, detail) !== 'hardware' }
function orderMaterialRowKey(row = {}, item = {}, index = 0) {
  const identity = firstText(item.id, item.detailId, item.detail_id, item.seq, item.lineNo, item.line_no, item.materialNo, item.material_no, 'item')
  return `${designOrderId(row)}-${identity}-${index}`
}
function itemMaterialMark(item) { return displayValue(firstText(item.materialMark, item.material_mark, item.material, item.steelGrade, item.steel_grade)) }
function itemSupplierName(item) {
  return displayValue(firstText(item.supplierName, item.supplier_name, item.supplier, item.vendorName, item.vendor_name, item.partnerName, item.partner_name))
}
function itemDrawingStatus(item) { return designDrawingStatusLabel(firstText(item.drawingStatusLabel, item.drawing_status_label, item.drawingStatus, item.drawing_status, item.fileStatus, item.file_status), '-') }
function itemIdleScrapResult(item) { return designStatusLabel(firstText(item.idleScrapResultLabel, item.idle_scrap_result_label, item.idleScrapResult, item.idle_scrap_result, item.disposalResult, item.disposal_result), '-') }
function itemChangeReason(item) { return displayValue(firstText(item.changeReason, item.change_reason, item.modifyReason, item.modify_reason, item.repairReason, item.repair_reason)) }
function itemStatusText(item) { return statusLabel(firstText(item.statusLabel, item.status_label, item.status, item.currentStatusLabel, item.current_status_label, '已同步')) }
function nestedRecords(source = {}) {
  const base = record(source)
  const records = Object.keys(base).length ? [base] : []
  ;['payload', 'detail', 'drawing', 'file', 'attachment', 'metadata', 'raw'].forEach((key) => {
    const nested = record(base[key])
    if (Object.keys(nested).length) records.push(nested)
  })
  return records
}
function firstRecordText(records = [], keys = []) {
  for (const item of records) {
    for (const key of keys) {
      const text = firstText(item[key])
      if (text) return text
    }
  }
  return ''
}
function drawingRemarkPart(part = '') {
  const text = firstText(part)
  if (!text) return ['', '']
  const map = {
    图纸: 'status',
    图纸状态: 'status',
    drawing: 'status',
    drawing_status: 'status',
    drawingstatus: 'status',
    drawing_flag: 'status',
    drawingflag: 'status',
    图纸来源: 'source',
    drawing_source: 'source',
    drawingsource: 'source',
    图纸预览: 'previewUrl',
    drawing_preview_url: 'previewUrl',
    drawingpreviewurl: 'previewUrl',
    图纸下载: 'downloadUrl',
    drawing_download_url: 'downloadUrl',
    drawingdownloadurl: 'downloadUrl',
    图纸文件: 'fileName',
    drawing_file_name: 'fileName',
    drawingfilename: 'fileName',
    图纸访问: 'drawingAccessStatus',
    图纸访问状态: 'drawingAccessStatus',
    drawing_access_status: 'drawingAccessStatus',
    drawingaccessstatus: 'drawingAccessStatus',
    access_status: 'drawingAccessStatus',
    accessstatus: 'drawingAccessStatus'
  }
  for (const separator of [':', '：']) {
    const index = text.indexOf(separator)
    if (index < 0) continue
    const key = map[text.slice(0, index).trim().toLowerCase()] || ''
    return [key, text.slice(index + separator.length).trim()]
  }
  return [map[text.toLowerCase()] || '', '']
}
function drawingStatusFromFlag(flag, hasUrl) {
  const normalized = firstText(flag)
  const lowered = normalized.toLowerCase()
  if (hasUrl && !normalized) return { status: 'has_drawing', label: '有图' }
  if (['', '-', '无', '无图', 'false', '0', 'none', 'no_drawing'].includes(lowered)) return normalized || hasUrl ? { status: 'no_drawing', label: '无图' } : null
  if (['有图', 'true', '1', 'has_drawing', 'hasdrawing', 'has drawing'].includes(lowered)) return { status: 'has_drawing', label: '有图' }
  return { status: 'has_drawing', label: normalized }
}
function drawingInfoFromRemark(remark = '') {
  const values = {}
  firstText(remark).split('|').forEach((part) => {
    const [key, value] = drawingRemarkPart(part)
    if (key && value) values[key] = value
  })
  const status = drawingStatusFromFlag(values.status, Boolean(values.previewUrl || values.downloadUrl))
  return { ...values, status: status?.status, statusLabel: status?.label }
}
function orderDrawingInfo(item = {}) {
  const records = nestedRecords(item)
  const remark = drawingInfoFromRemark(firstRecordText(records, ['detailRemark', 'detail_remark', 'remark']))
  const previewUrl = firstRecordText(records, ['drawingPreviewUrl', 'drawing_preview_url', 'imagePreviewUrl', 'image_preview_url', 'previewUrl', 'preview_url', 'fileUrl', 'file_url', 'url', 'href']) || remark.previewUrl
  const downloadUrl = firstRecordText(records, ['drawingDownloadUrl', 'drawing_download_url', 'imageDownloadUrl', 'image_download_url', 'downloadUrl', 'download_url', 'fileUrl', 'file_url', 'url', 'href']) || remark.downloadUrl
  const status = firstRecordText(records, ['drawingStatus', 'drawing_status']) || remark.status
  const statusLabel = firstRecordText(records, ['drawingStatusLabel', 'drawing_status_label', 'drawingFlag', 'drawing_flag', '图纸']) || remark.statusLabel
  const fileName = firstRecordText(records, ['drawingFileName', 'drawing_file_name', 'drawingName', 'drawing_name']) || remark.fileName
  const source = firstRecordText(records, ['drawingSource', 'drawing_source', 'drawingCategory', 'drawing_category']) || remark.source
  const drawingAccessStatus = firstRecordText(records, ['drawingAccessStatus', 'drawing_access_status', 'accessStatus', 'access_status']) || remark.drawingAccessStatus
  const explicitNoDrawing = ['no_drawing', '无图'].includes(firstText(status).toLowerCase()) || ['no_drawing', '无图'].includes(firstText(statusLabel).toLowerCase())
  const hasDrawing = Boolean(!explicitNoDrawing && (previewUrl || downloadUrl || source || fileName))
  if (!status && !statusLabel && !hasDrawing && !drawingAccessStatus) return null
  return {
    previewUrl: explicitNoDrawing ? '' : previewUrl,
    downloadUrl: explicitNoDrawing ? '' : downloadUrl,
    fileName: explicitNoDrawing ? '' : fileName,
    source: explicitNoDrawing ? '' : source,
    drawingAccessStatus,
    status: explicitNoDrawing ? 'no_drawing' : status,
    statusLabel: explicitNoDrawing ? '无图' : (statusLabel || (hasDrawing ? '有图' : '未标记'))
  }
}
function orderDrawingStatusLabel(item = {}) {
  const info = orderDrawingInfo(item)
  if (orderDrawingIsUnavailable(item)) return '图纸不可用'
  const status = firstText(info?.status, info?.statusLabel).toLowerCase().replace(/[-\s]+/g, '_')
  if (['no_drawing', 'none', 'false', '0', '无图', '无'].includes(status)) return '无图'
  if (status === 'has_drawing' && (!info?.statusLabel || info.statusLabel === '未标记')) return '有图'
  return info?.statusLabel || '无图'
}
function orderDrawingStatusClass(item = {}) {
  const label = orderDrawingStatusLabel(item)
  if (label === '图纸不可用') return 'is-unavailable'
  return label === '无图' ? 'is-empty' : 'is-ready'
}
function orderDrawingAccessAllowed(item = {}) {
  const info = orderDrawingInfo(item)
  const accessStatus = firstText(info?.drawingAccessStatus, info?.status).toLowerCase().replace(/[-\s]+/g, '_')
  return !['unavailable', 'denied', 'forbidden', 'blocked', 'not_allowed', 'no_access', 'unauthorized', 'expired', 'revoked', 'false', '0'].includes(accessStatus)
}
function orderDrawingUrl(item = {}, preferred = 'preview') {
  const info = orderDrawingInfo(item)
  const raw = preferred === 'download' ? firstText(info?.downloadUrl, info?.previewUrl) : firstText(info?.previewUrl, info?.downloadUrl)
  if (!raw || raw.startsWith('\\\\')) return ''
  return resolveDrawingFileUrl(raw)
}
function orderDrawingCanPreview(item = {}) { return orderDrawingAccessAllowed(item) && Boolean(orderDrawingUrl(item, 'preview')) }
function orderDrawingCanDownload(item = {}) { return orderDrawingAccessAllowed(item) && Boolean(orderDrawingUrl(item, 'download')) }
function orderDrawingIsImage(item = {}, url = '') {
  const info = orderDrawingInfo(item)
  return [url, info?.fileName, info?.previewUrl, info?.downloadUrl].some((value) => /\.(png|jpe?g|gif|bmp|webp)(?:[?#].*)?$/i.test(firstText(value)))
}
function orderDrawingFileName(item = {}) { return firstText(orderDrawingInfo(item)?.fileName, item.materialName, item.material_name, item.materialNo, item.material_no, 'drawing') }
function downloadOrderDrawingFile(url) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return downloadDrawingFileCompat(url, {
    header: token ? { Authorization: `Bearer ${token}` } : {},
  })
}
// H5 端 DXF 图纸预览：ERP 预览接口对 CAD 图纸返回 DXF 文本，浏览器无法直接显示，
// 交给 components/DxfDrawingPreview.vue 用 dxf-viewer 渲染
const dxfPreviewVisible = ref(false)
const dxfPreviewUrl = ref('')
const dxfPreviewFileName = ref('')
watch(dxfPreviewVisible, (visible) => {
  if (visible || !dxfPreviewUrl.value) return
  URL.revokeObjectURL(dxfPreviewUrl.value)
  dxfPreviewUrl.value = ''
  dxfPreviewFileName.value = ''
})
function previewDrawingImage(filePath, options = {}) {
  const { fallbackOpen = false } = options
  uni.previewImage({
    current: filePath,
    urls: [filePath],
    fail: () => {
      if (fallbackOpen && typeof uni.openDocument === 'function') {
        uni.openDocument({ filePath, showMenu: true, fail: () => toast.showToast('当前设备可能不支持预览该图纸') })
        return
      }
      toast.showToast('图纸预览失败')
    }
  })
}
function promptDesignImportDrawingDownload(onDownload) {
  if (typeof onDownload !== 'function') {
    toast.showToast('预览图不可用，请下载原图查看')
    return
  }
  uni.showModal({
    title: '当前图纸无法预览',
    content: '预览图不可用，请下载原图查看。',
    confirmText: '下载原图',
    cancelText: '取消',
    success: (result) => {
      if (result?.confirm) onDownload()
    },
    fail: () => toast.showToast('预览图不可用，请下载原图查看')
  })
}
async function previewDrawingFile(url, options = {}) {
  const { isImageByUrl = () => false, fileName = '', allowCadPreview = true, onDownload = null } = options
  uni.showLoading({ title: '加载图纸', mask: true })
  try {
    // #ifdef H5
    const blob = await fetchDrawingBlob(url)
    let isImage = drawingContentTypeIsImage(blob.type)
    if (isImage === null) isImage = await sniffBlobImage(blob)
    if (!isImage && isImageByUrl()) isImage = true
    uni.hideLoading()
    if (isImage) {
      const objectUrl = URL.createObjectURL(blob)
      uni.previewImage({
        current: objectUrl,
        urls: [objectUrl],
        fail: () => {
          // H5 个别场景不支持 blob 预览时，退回新窗口查看
          window.open(objectUrl, '_blank')
        }
      })
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000)
      return
    }
    if (!allowCadPreview) {
      promptDesignImportDrawingDownload(onDownload)
      return
    }
    const dxfText = await blob.text()
    if (!isDxfText(dxfText)) {
      // 不是图片也不是 DXF（如未知二进制），不要再触发浏览器下载
      toast.showToast('无法预览该图纸，请点击下载查看')
      return
    }
    dxfPreviewFileName.value = fileName
    dxfPreviewUrl.value = URL.createObjectURL(new Blob([dxfText], { type: 'application/dxf' }))
    dxfPreviewVisible.value = true
    return
    // #endif

    // #ifndef H5
    const res = await downloadOrderDrawingFile(url)
    if (Number(res.statusCode || 0) !== API_CODE_SUCCESS) throw new Error(`图纸下载失败 (${res.statusCode || '-'})`)
    const filePath = res.tempFilePath || res.filePath
    if (!filePath) throw new Error('图纸下载失败')
    uni.hideLoading()
    const typeIsImage = drawingResponseIsImage(res)
    const resolvedIsImage = typeIsImage === null ? isImageByUrl() || null : typeIsImage
    if (!allowCadPreview && resolvedIsImage !== true) {
      promptDesignImportDrawingDownload(onDownload)
      return
    }
    if (resolvedIsImage === null) {
      // 无法判断类型时先按图片预览，失败再退回文档打开
      previewDrawingImage(filePath, { fallbackOpen: true })
      return
    }
    if (resolvedIsImage) {
      previewDrawingImage(filePath)
      return
    }
    if (drawingResponseIsDxf(res)) {
      // DXF/DWG 图纸小程序端无法渲染，给出明确提示而不是 openDocument 报错
      toast.showToast('该图纸为 CAD 文件，小程序端暂不支持预览，请下载后用 CAD 软件查看')
      return
    }
    if (typeof uni.openDocument !== 'function') {
      toast.showToast('当前设备暂不支持打开该图纸')
      return
    }
    uni.openDocument({
      filePath,
      showMenu: true,
      fail: () => toast.showToast('当前设备可能不支持预览该图纸')
    })
    // #endif
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸预览失败')
  }
}
async function previewOrderDrawing(item = {}) {
  if (!orderDrawingAccessAllowed(item)) {
    toast.showToast('当前图纸暂不可访问')
    return
  }
  const url = orderDrawingUrl(item, 'preview')
  if (!url) {
    toast.showToast('当前图纸缺少可预览地址')
    return
  }
  await previewDrawingFile(url, { isImageByUrl: () => orderDrawingIsImage(item, url), fileName: orderDrawingFileName(item) })
}
async function downloadOrderDrawing(item = {}) {
  if (!orderDrawingAccessAllowed(item)) {
    toast.showToast('当前图纸暂不可访问')
    return
  }
  const url = orderDrawingUrl(item, 'download')
  if (!url) {
    toast.showToast('当前图纸缺少可下载地址')
    return
  }
  uni.showLoading({ title: '下载图纸', mask: true })
  try {
    // #ifdef H5
    const blob = await fetchDrawingBlob(url)
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = orderDrawingFileName(item)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000)
    uni.hideLoading()
    toast.showSuccessToast('图纸开始下载')
    return
    // #endif

    // #ifndef H5
    const res = await downloadOrderDrawingFile(url)
    if (Number(res.statusCode || 0) !== API_CODE_SUCCESS) throw new Error(`图纸下载失败 (${res.statusCode || '-'})`)
    const filePath = res.tempFilePath || res.filePath
    if (!filePath) throw new Error('图纸下载失败')
    const fileName = orderDrawingFileName(item)
    const saved = await persistDownloadedFile({
      tempFilePath: filePath,
      fileName,
      saveImageToAlbum: orderDrawingIsImage(item, url),
    })
    uni.hideLoading()
    await notifyPersistedDownload(saved, fileName)
    if (!saved.savedToAlbum) {
      try {
        await openPersistedDownload(saved)
      } catch (openError) {
        toast.showToast('图纸已保存，请从下载目录或文件打开页查看')
      }
    }
    // #endif
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸下载失败')
  }
}

async function loadRoleQueue() {
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const res = await designAiConversationApi.getRoleQueueSummary()
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载设计人员待办失败')
    roleQueueSummary.value = res.data || {}
  } catch (error) {
    roleQueueSummary.value = {}
    const message = error?.message || '加载设计人员待办失败'
    roleQueueError.value = isAgentUnavailableMessage(message) ? '' : message
  } finally {
    roleQueueLoading.value = false
  }
}
async function loadTodoData() {
  await Promise.all([loadQualityDispatchTodos(), loadDrawingAnomalyTodos(), loadRoleQueue()])
}
async function loadQualityDispatchTodos() {
  qualityDispatchLoading.value = true
  qualityDispatchError.value = ''
  try {
    const res = await designAiConversationApi.listPendingQualityDispatch(100, true)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '品质分发待办读取失败')
    qualityDispatchRows.value = qualityDispatchVisibleRows(res.data)
  } catch (error) {
    qualityDispatchRows.value = []
    qualityDispatchError.value = error?.message || '品质分发待办读取失败'
  } finally {
    qualityDispatchLoading.value = false
  }
}
async function loadDrawingAnomalyTodos() {
  drawingAnomalyLoading.value = true
  drawingAnomalyError.value = ''
  try {
    const [residentRes, erpRes] = await Promise.all([
      designAiConversationApi.getResidentSession(),
      agentNotificationApi.listUnread({ roleResident: 'design_user', limit: 50 })
    ])
    const residentLoaded = residentRes.code === API_CODE_SUCCESS
    const erpLoaded = erpRes.code === API_CODE_SUCCESS
    const residentState = residentLoaded ? extractState(residentRes) : record(roleNotificationState.value)
    if (residentLoaded) {
      residentSessionId.value = firstText(
        residentRes.data?.session_id,
        residentRes.data?.sessionId,
        residentRes.data?.id,
        residentRes.data?.session?.id,
        residentState.id,
        residentState.sessionId,
        residentState.session_id
      )
      roleNotificationState.value = residentState
    }
    const roleNotifications = normalizeList(residentState.role_notifications || residentState.roleNotifications)
      .map((item) => ({ ...item, __notificationSource: 'role' }))
    const erpNotifications = erpLoaded
      ? normalizeList(erpRes.data).map((item) => ({ ...item, __notificationSource: 'erp' }))
      : []
    if (!residentLoaded && !erpLoaded) {
      throw new Error(residentRes.message || erpRes.message || '图纸型号异常待办读取失败')
    }
    const nextRows = normalizeDrawingAnomalyNotifications(roleNotifications, erpNotifications)
    if (erpLoaded || (!drawingAnomalyLoaded.value && nextRows.length > 0)) {
      drawingAnomalyRows.value = nextRows
      drawingAnomalyTotalCount.value = nextRows.length
    }
    if (erpLoaded) drawingAnomalyLoaded.value = true
    if (!erpLoaded) drawingAnomalyError.value = erpRes.message || '读取 ERP 图纸异常通知失败'
  } catch (error) {
    drawingAnomalyError.value = error?.message || '图纸型号异常待办读取失败'
  } finally {
    drawingAnomalyLoading.value = false
  }
}
async function markDrawingAnomalyRead(item = {}) {
  const id = firstText(item.id, item.notificationId, item.notification_id)
  if (!id) return
  const result = item.__notificationSource === 'role'
    ? await markDesignUserRoleNotificationRead(item)
    : await agentNotificationApi.markRead(id)
  if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '通知标记已读失败')
  drawingAnomalyRows.value = drawingAnomalyRows.value.filter((row) => drawingAnomalyKey(row) !== drawingAnomalyKey(item))
  drawingAnomalyTotalCount.value = drawingAnomalyRows.value.length
}
function drawingAnomalyAttachmentItem(attachment = {}) {
  return {
    drawingPreviewUrl: attachment.url,
    drawingDownloadUrl: attachment.url,
    drawingFileName: attachment.name
  }
}
async function previewDrawingAnomalyAttachment(attachment = {}) {
  if (!attachment.url) return
  await previewOrderDrawing(drawingAnomalyAttachmentItem(attachment))
}
async function downloadDrawingAnomalyAttachment(attachment = {}) {
  if (!attachment.url) return
  await downloadOrderDrawing(drawingAnomalyAttachmentItem(attachment))
}
async function openDrawingAnomalyTodo(item = {}) {
  try {
    const action = drawingAnomalyAction(item)
    if (!action) return
    const actionType = firstText(action.actionType, action.action_type)
    const prompt = firstText(action.prompt, record(action.payload).prompt)
    if (actionType === 'chat.suggested_question.send' || actionType === 'conversation.focus') {
      currentMode.value = 'chat'
      inputText.value = prompt || firstText(action.title)
      selectedFile.value = null
      closeSessionDrawer()
      await markDrawingAnomalyRead(item)
      return
    }
    const actionRouteQuery = record(action.routeQuery || action.route_query)
    const actionPayload = record(action.payload)
    const keyword = firstText(
      actionRouteQuery.orderNo,
      actionRouteQuery.order_no,
      actionRouteQuery.projectNo,
      actionRouteQuery.project_no,
      actionPayload.orderNo,
      actionPayload.order_no,
      actionPayload.projectNo,
      actionPayload.project_no,
      drawingNotificationPayload(item).orderNo,
      drawingNotificationPayload(item).order_no,
      drawingNotificationPayload(item).projectNo,
      drawingNotificationPayload(item).project_no,
      drawingNotificationPayload(item).moldNo,
      drawingNotificationPayload(item).mold_no
    )
    if (keyword) {
      currentMode.value = 'orderCenter'
      orderQueryDraft.value = keyword
      orderQuery.value = keyword
      closeSessionDrawer()
      await loadDesignOrders()
    } else if (prompt) {
      currentMode.value = 'chat'
      inputText.value = prompt
      closeSessionDrawer()
    } else {
      toast.showErrorToast('当前移动端暂不支持该处理动作')
    }
    await markDrawingAnomalyRead(item)
  } catch (error) {
    toast.showErrorToast(error?.message || '图纸型号异常处理失败')
  }
}
async function openQualityDispatchTodo(item) {
  closeSessionDrawer()
  await qualityDispatchActionPopup.value?.open?.(item)
}
function agentNotificationPayload(notification) { return record(record(notification).payload) }
function agentNotificationTitle(notification) { return displayValue(firstText(notification.title, agentNotificationPayload(notification).title), '设计通知') }
async function openAgentNotification(notification, complete) {
  if (notification?.__notificationSource === 'role') {
    currentMode.value = 'chat'
    sessionId.value = residentSessionId.value || sessionId.value
    applySessionState(roleNotificationState.value)
    closeSessionDrawer()
    await complete?.(true)
    return
  }
  const payload = agentNotificationPayload(notification)
  const relatedSessionId = firstText(notification.sessionId, notification.session_id, payload.sessionId, payload.session_id)
  if (relatedSessionId) {
    await openHistorySession({ sessionId: relatedSessionId, title: agentNotificationTitle(notification), updatedAt: firstText(notification.createdAt, notification.created_at, new Date().toISOString()) })
    await complete?.(true)
    return
  }
  const orderKeyword = firstText(payload.requestNo, payload.request_no, payload.designOrderNo, payload.design_order_no, payload.orderNo, payload.order_no, payload.moldNo, payload.mold_no)
  if (orderKeyword) {
    currentMode.value = 'orderCenter'
    orderQueryDraft.value = orderKeyword
    orderQuery.value = orderKeyword
    await loadDesignOrders()
    await complete?.(true)
    return
  }
  toast.success('通知已读')
  await complete?.(true)
}
async function markDesignUserRoleNotificationRead(notification = {}) {
  const id = roleNotificationId(notification)
  if (!id) return { code: 500, message: '提醒缺少 notificationId' }
  const result = await designAiConversationApi.markRoleNotificationRead(id, residentSessionId.value)
  if (result.code === API_CODE_SUCCESS) applyRoleNotificationResponse(record(result.data))
  return result
}
async function refreshDesignUserRoleNotifications() {
  const result = await designAiConversationApi.getResidentSession()
  if (result.code !== API_CODE_SUCCESS) return result
  const state = extractState(result)
  residentSessionId.value = firstText(result.data?.session_id, result.data?.sessionId, result.data?.id, result.data?.session?.id, state.id, state.sessionId, state.session_id)
  roleNotificationState.value = state
  return result
}
async function clearDesignUserRoleNotifications() {
  const result = await designAiConversationApi.clearRoleNotifications(residentSessionId.value)
  if (result.code === API_CODE_SUCCESS) applyRoleNotificationResponse(record(result.data))
  return result
}
async function loadDesignOrders() {
  orderLoading.value = true
  orderError.value = ''
  try {
    const res = await designAiConversationApi.listDesignOrders({ pageNum: 1, pageSize: orderQuery.value ? 100 : 50, keyword: orderQuery.value || null })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '设计订单读取失败')
    orderRows.value = normalizeList(res.data)
    // A refreshed list can reuse the same order IDs with newer ERP detail.
    // Drop detail snapshots so expanding a row always reads the current data.
    orderDetails.value = {}
    orderDetailLoading.value = {}
    orderDetailErrors.value = {}
    expandedOrders.value = {}
    if (designOrderGroups.value[0] && !Object.keys(expandedMolds.value).length) expandedMolds.value = { [designOrderGroups.value[0].moldNo]: true }
  } catch (error) {
    orderError.value = error?.message || '设计订单读取失败'
  } finally {
    orderLoading.value = false
  }
}
function applyOrderQuery() { orderQuery.value = orderQueryDraft.value.trim(); loadDesignOrders() }
function toggleMoldGroup(moldNo) { expandedMolds.value = { ...expandedMolds.value, [moldNo]: !expandedMolds.value[moldNo] } }
function designOrderMatchesKey(row = {}, key = '') {
  const target = firstText(key)
  if (!target) return false
  return [
    row.id,
    row.requestId,
    row.request_id,
    row.requestNo,
    row.request_no,
    row.orderNo,
    row.order_no
  ].some((value) => firstText(value) === target)
}
async function resolveDesignOrderDetailId(rowOrKey) {
  const row = typeof rowOrKey === 'object' ? rowOrKey : {}
  const key = typeof rowOrKey === 'object' ? designOrderId(row) : firstText(rowOrKey)
  const directId = firstText(row.requestId, row.request_id, row.id)
  if (directId && directId === key && /^\d+$/.test(directId)) return directId
  if (key && /^\d+$/.test(key)) return key
  const query = firstText(key, row.requestNo, row.request_no, row.orderNo, row.order_no)
  if (!query) throw new Error('设计订单缺少申请标识')
  const res = await designAiConversationApi.listDesignOrders({ pageNum: 1, pageSize: 20, keyword: query })
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '设计订单读取失败')
  const matched = normalizeList(res.data).find((item) => designOrderMatchesKey(item, query)) || normalizeList(res.data)[0]
  const resolvedId = firstText(matched?.requestId, matched?.request_id, matched?.id)
  if (!resolvedId) throw new Error('未找到设计订单详情 ID')
  return resolvedId
}
async function loadDesignOrderDetail(rowOrKey, storeKey = '') {
  const key = firstText(storeKey, typeof rowOrKey === 'object' ? designOrderId(rowOrKey) : rowOrKey)
  if (!key) throw new Error('设计订单缺少申请标识')
  orderDetailLoading.value = { ...orderDetailLoading.value, [key]: true }
  orderDetailErrors.value = { ...orderDetailErrors.value, [key]: '' }
  try {
    const requestId = await resolveDesignOrderDetailId(rowOrKey)
    const res = await designAiConversationApi.getDesignOrderDetail(requestId)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '设计订单详情读取失败')
    const detail = res.data || {}
    const detailRequestId = firstText(detail.requestId, detail.request_id, key)
    orderDetails.value = {
      ...orderDetails.value,
      [key]: {
        ...detail,
        items: normalizeList(detail.items).map((item) => ({ ...item, __orderKey: key, __orderRequestId: detailRequestId }))
      }
    }
    orderDetailErrors.value = { ...orderDetailErrors.value, [key]: '' }
  } catch (error) {
    orderDetailErrors.value = {
      ...orderDetailErrors.value,
      [key]: error?.message || '设计订单详情读取失败'
    }
    throw error
  } finally {
    orderDetailLoading.value = { ...orderDetailLoading.value, [key]: false }
  }
}
async function toggleOrderDetail(row) {
  const id = designOrderId(row)
  expandedOrders.value = { ...expandedOrders.value, [id]: !expandedOrders.value[id] }
  if (!expandedOrders.value[id] || (orderDetails.value[id] && !orderDetailErrors.value[id])) return
  try {
    await loadDesignOrderDetail(row, id)
  } catch (error) {
    toast.error(error?.message || '设计订单详情读取失败')
  }
}
async function retryOrderDetail(row) {
  const id = designOrderId(row)
  if (!id) return
  expandedOrders.value = { ...expandedOrders.value, [id]: true }
  try {
    await loadDesignOrderDetail(row, id)
  } catch (error) {
    toast.error(error?.message || '设计订单详情读取失败')
  }
}

function normalizeMessage(raw = {}, designImportPreviewMap = new Map()) {
  const role = raw.role || raw.sender || raw.messageRole || 'assistant'
  const widgets = normalizeList(raw.widgets).length ? normalizeList(raw.widgets) : normalizeList(raw.messageWidgets || raw.message_widgets || raw.dataWidgets || raw.data_widgets)
  const metadata = record(raw.metadata || raw.meta || raw.data || raw.payload)
  const interaction = normalizeInteraction(raw.interaction || raw.interactionRequest || raw.interaction_request || metadata.interaction || metadata.interactionRequest || metadata.interaction_request || raw)
  const rawContent = firstText(raw.content, raw.text, raw.displayContent)
  const content = normalizeDesignUploadAssistantContent(rawContent)
  if (interaction) {
    interaction.__messageContent = rawContent
    const previewKey = designImportInteractionKey(interaction)
    if (previewKey && designImportPreviewMap.has(previewKey)) interaction.__preview = designImportPreviewMap.get(previewKey)
    if (!interaction.__preview) {
      const widgetPreview = previewFromDesignImportWidget(widgets, interaction)
      if (widgetPreview) interaction.__preview = widgetPreview
    }
  }
  return { ...raw, role, content, createdAt: raw.createdAt || raw.created_at || raw.timestamp || new Date().toISOString(), widgets, uiActions: normalizeList(raw.uiActions || raw.ui_actions), interaction }
}
function messageHasDisplayContent(message) { return Boolean(message.content || message.widgets.length || message.uiActions.length || message.interaction) }
function extractState(response = {}) {
  const data = record(response.data)
  const state = record(response.state || data.state || data)
  const stateEvents = normalizeList(state.events || state.eventLog || state.event_log)
  const rootEvents = normalizeList(response.events || data.events || data.eventLog || data.event_log)
  const stateMessages = normalizeList(state.messages)
  const rootMessages = normalizeList(response.messages || data.messages)
  return {
    ...state,
    messages: stateMessages.length ? stateMessages : rootMessages,
    events: stateEvents.length ? stateEvents : rootEvents
  }
}

function stopDesignUploadProgressTimer() {
  if (designUploadProgressTimer) clearInterval(designUploadProgressTimer)
  designUploadProgressTimer = null
}

function scheduleDesignUploadProgressClear(targetSessionId, displayMs = DESIGN_UPLOAD_COMPLETION_DISPLAY_MS) {
  if (designUploadProgressClearTimer) clearTimeout(designUploadProgressClearTimer)
  designUploadProgressClearTimer = setTimeout(() => {
    if (designUploadProgressSessionId !== String(targetSessionId)) return
    clearPendingDesignUploadProgress(targetSessionId)
    designUploadProgress.value = null
    designUploadProgressClearTimer = null
    nextTick(() => nextTick(() => {
      if (designUploadProgressSessionId === String(targetSessionId)) designUploadResultHoldAfterSeq.value = null
    }))
  }, displayMs)
}

function resumeDesignUploadProgressTimer() {
  stopDesignUploadProgressTimer()
  const targetSessionId = designUploadProgressSessionId
  const current = readPendingDesignUploadProgress(targetSessionId)
  if (!targetSessionId || !current || current.state !== 'running') return
  designUploadProgressTimer = setInterval(() => {
    const stored = readPendingDesignUploadProgress(targetSessionId)
    if (!stored || stored.state !== 'running') {
      stopDesignUploadProgressTimer()
      return
    }
    designUploadProgress.value = {
      ...designUploadProgressFromElapsed(stored.fileName, stored.startedAt),
      startedAfterEventSeq: stored.startedAfterEventSeq
    }
  }, 250)
}

function switchDesignUploadProgressSession(targetSessionId = '') {
  const target = String(targetSessionId || '')
  if (target === designUploadProgressSessionId) return
  stopDesignUploadProgressTimer()
  if (designUploadProgressClearTimer) clearTimeout(designUploadProgressClearTimer)
  designUploadProgressClearTimer = null
  designUploadProgressSessionId = target
  if (!target) {
    designUploadProgress.value = null
    designUploadResultHoldAfterSeq.value = null
    return
  }
  const pending = readPendingDesignUploadProgress(target)
  designUploadProgress.value = pending
  designUploadResultHoldAfterSeq.value = pending?.startedAfterEventSeq ?? null
  if (pending?.state === 'running') resumeDesignUploadProgressTimer()
  if (pending && pending.state !== 'running') scheduleDesignUploadProgressClear(target, pending.state === 'completed' ? DESIGN_UPLOAD_COMPLETION_DISPLAY_MS : 650)
}

function beginDesignUploadProgress(targetSessionId, fileName) {
  const target = String(targetSessionId || '')
  if (!target) return
  switchDesignUploadProgressSession(target)
  if (designUploadProgressClearTimer) clearTimeout(designUploadProgressClearTimer)
  const progress = {
    ...designUploadProgressFromElapsed(fileName, Date.now()),
    startedAfterEventSeq: designUploadLatestEventSeq(sessionState.value)
  }
  designUploadProgress.value = progress
  designUploadResultHoldAfterSeq.value = progress.startedAfterEventSeq
  writePendingDesignUploadProgress(target, progress)
  resumeDesignUploadProgressTimer()
}

function finishDesignUploadProgress(targetSessionId, state = 'completed', error = '') {
  if (designUploadProgressSessionId !== String(targetSessionId)) return
  const current = designUploadProgress.value || readPendingDesignUploadProgress(targetSessionId)
  if (!current) return
  stopDesignUploadProgressTimer()
  const finished = designUploadProgressFinished(current, state, error)
  designUploadProgress.value = finished
  writePendingDesignUploadProgress(targetSessionId, finished)
  if (state !== 'completed') designUploadResultHoldAfterSeq.value = null
  scheduleDesignUploadProgressClear(targetSessionId, state === 'completed' ? DESIGN_UPLOAD_COMPLETION_DISPLAY_MS : 650)
}

function observeDesignUploadProgress(state = {}) {
  const current = designUploadProgress.value
  if (!current || current.state !== 'running') return
  const afterSequence = Number(current.startedAfterEventSeq)
  const hasBoundary = Number.isFinite(afterSequence) && afterSequence > 0
  const events = normalizeList(state.events || state.eventLog || state.event_log)
  const resultEvent = hasMoldRepairResultAfter(events, afterSequence) || designUploadResultEventAfter(state, afterSequence)
  const status = firstText(state.status, state.sessionStatus, state.session_status).toLowerCase()
  const statusFinished = !hasBoundary && ['procurement_design_mold_repair_reported', 'procurement_design_import_parsed'].includes(status)
  if (resultEvent || statusFinished) finishDesignUploadProgress(designUploadProgressSessionId, 'completed')
}

function applySessionState(state = {}) {
  sessionState.value = state
  const stateMessages = normalizeList(state.messages)
  const previewMap = buildDesignImportPreviewMap(state)
  const nextMessages = stateMessages.map((message) => normalizeMessage(message, previewMap)).filter(messageHasDisplayContent)
  syncSubmittedDesignImportKeysFromState(state)
  syncSubmittedDesignImportKeysFromMessages(nextMessages)
  messages.value = nextMessages
  ensureMoldRepairComparisonImages(nextMessages)
  sessionId.value = firstText(state.id, state.sessionId, state.session_id, sessionId.value)
  switchDesignUploadProgressSession(sessionId.value)
  observeDesignUploadProgress(state)
  saveLocalSession({ sessionId: sessionId.value, title: firstText(state.title, messages.value[0]?.content, '设计人员对话'), updatedAt: firstText(state.updatedAt, state.updated_at, new Date().toISOString()) })
  scrollToBottom()
}
async function ensureSession(title = '设计人员对话') {
  if (sessionId.value) return sessionId.value
  const res = await designAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '创建对话失败')
  const state = extractState(res)
  sessionId.value = firstText(state.id, state.sessionId, state.session_id, res.data?.id, res.data?.sessionId, res.data?.session_id)
  if (!sessionId.value) throw new Error('创建对话失败')
  saveLocalSession({ sessionId: sessionId.value, title, updatedAt: new Date().toISOString() })
  return sessionId.value
}
function showUploadErrorDialog(error) {
  uni.showModal({
    title: '文件上传失败',
    content: firstText(error?.message, error, '文件上传失败，请重试'),
    showCancel: false,
    confirmText: '知道了'
  })
}
async function sendMessage() {
  const content = inputText.value.trim()
  const file = selectedFile.value
  const isMoldRepairUpload = Boolean(file && designSheetType.value === 'mold_repair')
  const isStockPrepareUpload = Boolean(file && isStockPrepareSheetType(designSheetType.value))
  if ((!content && !file) || sending.value) return
  inputText.value = ''
  selectedFile.value = null
  currentMode.value = 'chat'
  const uploadLabel = `${sheetTypeLabel.value}/${businessTypeLabel.value}`
  const userText = file ? `${uploadLabel}：${file.name}${content ? `\n${content}` : ''}` : content
  const optimisticMessage = normalizeMessage({ role: 'user', content: userText, createdAt: new Date().toISOString() })
  messages.value = [...messages.value, optimisticMessage]
  const assistantCountBefore = messages.value.filter((message) => message.role === 'assistant').length
  let uploadingFile = false
  sending.value = true
  scrollToBottom()
  try {
    await ensureSession(content.slice(0, 30) || userText.slice(0, 30) || '设计人员对话')
    if (isMoldRepairUpload) beginDesignUploadProgress(sessionId.value, file.name)
    if (file) {
      uploadingFile = true
      const uploadRes = await designAiConversationApi.parseDesignUpload(sessionId.value, file.path || file.tempFilePath, {
        ...buildDesignUploadOptions(),
        originalFilename: designUploadOriginalFilename(file)
      })
      if (uploadRes.code !== API_CODE_SUCCESS) throw new Error(uploadRes.message || '设计上传失败')
      uploadingFile = false
      const uploadSessionId = extractDesignUploadSessionId(uploadRes)
      if (uploadSessionId && !isMoldRepairUpload && !isStockPrepareUpload) {
        await waitForDesignUploadCompletion(designAiConversationApi, uploadSessionId, {
          onStatus: (status) => updateOptimisticDesignImportStatus(uploadSessionId, status),
          onResult: (result) => updateOptimisticDesignImportResult(uploadSessionId, result)
        })
      }
    }
    if (content) {
      const res = await designAiConversationApi.sendMessage(sessionId.value, content)
      if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '发送失败')
    }
    const refreshed = await refreshCurrentSessionMessages(assistantCountBefore, {
      expectedWidgetType: isMoldRepairUpload ? MOLD_REPAIR_REPORT_WIDGET : ''
    })
    if (file && !isStockPrepareUpload) {
      startDesignImportSessionPolling(sessionId.value, isMoldRepairUpload
        ? { startedAfterEventSeq: designUploadProgress.value?.startedAfterEventSeq }
        : {})
    }
    if (!refreshed && file) {
      const fallback = isMoldRepairUpload
        ? '修改图纸已上传，差异结果仍在生成，请稍后重新进入当前会话查看。'
        : '料单已上传，正在解析结果；请在会话卡片中核对后继续确认。'
      messages.value = [...messages.value, normalizeMessage({ role: 'assistant', content: fallback, createdAt: new Date().toISOString() })]
    }
    syncSidebarSummaries()
  } catch (error) {
    if (isMoldRepairUpload) finishDesignUploadProgress(sessionId.value, 'failed', error?.message || '修改图纸上传失败')
    if (uploadingFile) showUploadErrorDialog(error)
    else toast.error(error?.message || '发送失败')
  } finally {
    sending.value = false
    if (designSheetType.value === 'mold_repair') {
      designSheetType.value = 'hardware'
    }
    scrollToBottom()
  }
}

function updateOptimisticDesignImportStatus(uploadSessionId, status = {}) {
  const statusText = firstText(status.drawingProcessingMessage, status.drawing_processing_message, '图纸匹配与归档处理中')
  const processing = designUploadRematchIsProcessing(status)
  messages.value = messages.value.map((message) => {
    if (!message.interaction || extractDesignUploadSessionId(message.interaction) !== String(uploadSessionId)) return message
    message.interaction.__preview = { ...record(message.interaction.__preview), ...status, drawingProcessing: processing, drawingProcessingStatus: processing ? 'processing' : firstText(status.drawingProcessingStatus, status.drawing_processing_status, 'completed'), drawingProcessingMessage: statusText }
    return message
  })
}

function updateOptimisticDesignImportResult(uploadSessionId, result = {}) {
  messages.value = messages.value.map((message) => {
    if (!message.interaction || extractDesignUploadSessionId(message.interaction) !== String(uploadSessionId)) return message
    message.interaction.__preview = { ...record(message.interaction.__preview), ...result, drawingProcessing: false, status: 'parsed', importStatus: 'pending' }
    return message
  })
}
function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)) }
function designImportSessionIsProcessing(state = {}) {
  const current = record(state.procurement_design_import || state.procurementDesignImport)
  const sheetType = firstText(
    current.sheetType,
    current.sheet_type,
    current.sheetTypeLabel,
    current.sheet_type_label,
    state.sheetType,
    state.sheet_type,
    state.sheetTypeLabel,
    state.sheet_type_label
  )
  if (isStockPrepareSheetType(sheetType)) return false
  return designUploadDrawingProcessing(current)
    || firstText(current.importStatus, current.import_status, current.status).toLowerCase() === 'drawing_processing'
}
function stopDesignImportSessionPolling() { designImportSessionPollingGeneration += 1 }
function startDesignImportSessionPolling(targetSessionId = sessionId.value, options = {}) {
  const target = firstText(targetSessionId)
  if (!target) return
  const generation = ++designImportSessionPollingGeneration
  const configuredEventSeq = Number(options.startedAfterEventSeq)
  const pendingEventSeq = designUploadProgressSessionId === target ? Number(designUploadProgress.value?.startedAfterEventSeq) : NaN
  const startedAfterEventSeq = Number.isFinite(configuredEventSeq) ? configuredEventSeq : pendingEventSeq
  void waitForDesignAgentSessionUploadCompletion(designAiConversationApi, target, {
    interval: 2000,
    maxAttempts: 300,
    ...(Number.isFinite(startedAfterEventSeq) ? { startedAfterEventSeq } : {}),
    extractState,
    isCurrent: () => generation === designImportSessionPollingGeneration && currentMode.value === 'chat' && sessionId.value === target,
    onState: (state) => {
      if (generation === designImportSessionPollingGeneration && sessionId.value === target) applySessionState(state)
    }
  }).then((result) => {
    if (result.completed && generation === designImportSessionPollingGeneration) syncSidebarSummaries()
    if (result.timedOut && generation === designImportSessionPollingGeneration) {
      finishDesignUploadProgress(target, 'failed', '图纸处理超时，请稍后重新进入会话查看。')
    }
  }).catch(() => {})
}
async function refreshCurrentSessionMessages(minAssistantCount = 0, options = {}) {
  if (!sessionId.value) return false
  const expectedWidgetType = firstText(options.expectedWidgetType)
  const maxAttempts = expectedWidgetType ? 8 : 4
  let hasNewAssistantMessage = false
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (attempt > 0) await wait(expectedWidgetType ? 900 : 700)
    const res = await designAiConversationApi.getSession(sessionId.value)
    if (res.code !== API_CODE_SUCCESS) continue
    const state = extractState(res)
    if (!normalizeList(state.messages).length) continue
    applySessionState(state)
    hasNewAssistantMessage = messages.value.filter((message) => message.role === 'assistant').length > minAssistantCount
    if (hasNewAssistantMessage && (!expectedWidgetType || stateHasWidgetType(state, expectedWidgetType))) return true
  }
  return hasNewAssistantMessage
}
function buildDesignUploadOptions(fileName = '') {
  return designAiConversationApi.normalizeDesignUploadOptions({
    sheetType: designSheetType.value,
    businessType: designBusinessType.value,
    fileName
  })
}
function changeDesignSheetType(value) {
  designSheetType.value = value
  if (isStockPrepareSheetType(value)) designBusinessType.value = 'repair_other'
  selectedFile.value = null
}
function changeDesignBusinessType(value) {
  if (isStockPrepareSheetType(designSheetType.value)) {
    designBusinessType.value = 'repair_other'
    return
  }
  designBusinessType.value = value
}
async function openDesignOrderDialog() {
  designOrderDialog.value?.open?.()
  await loadDialogDesignOrders()
}
function closeDesignOrderDialog() { designOrderDialog.value?.close?.() }
async function loadDialogDesignOrders() {
  dialogOrderLoading.value = true
  dialogOrderError.value = ''
  try {
    const status = dialogOrderStatusOptions[dialogOrderStatusIndex.value]?.value || ''
    const res = await designAiConversationApi.listDesignOrders({
      pageNum: 1,
      pageSize: 20,
      keyword: dialogOrderQuery.value || null,
      status: status || null
    })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '设计订单加载失败')
    dialogOrderRows.value = normalizeList(res.rows || res.data?.rows || res.data || res)
    dialogOrderTotal.value = numberValue(res.total ?? res.data?.total, dialogOrderRows.value.length)
  } catch (error) {
    dialogOrderError.value = error?.message || '设计订单加载失败'
  } finally {
    dialogOrderLoading.value = false
  }
}
async function applyDialogOrderQuery() {
  dialogOrderQuery.value = dialogOrderQueryDraft.value.trim()
  await loadDialogDesignOrders()
}
async function resetDialogOrderQuery() {
  dialogOrderQueryDraft.value = ''
  dialogOrderQuery.value = ''
  dialogOrderStatusIndex.value = 0
  await loadDialogDesignOrders()
}
async function changeDialogOrderStatus(event) {
  dialogOrderStatusIndex.value = Number(event.detail.value || 0)
  await loadDialogDesignOrders()
}
async function openDialogOrderDetail(row) {
  const requestId = designOrderId(row)
  if (!requestId) {
    toast.error('设计订单缺少申请ID')
    return
  }
  closeDesignOrderDialog()
  currentMode.value = 'orderCenter'
  orderQueryDraft.value = firstText(row.requestNo, row.request_no, row.orderNo, row.order_no, row.moldNo, row.mold_no)
  orderQuery.value = orderQueryDraft.value
  await loadDesignOrders()
  const matched = orderRows.value.find((item) => designOrderMatchesKey(item, requestId) || designOrderMatchesKey(item, orderQuery.value)) || orderRows.value[0]
  if (matched) {
    const moldNo = displayValue(firstText(matched.moldNo, matched.mold_no, matched.projectNo, matched.project_no), '未分组')
    expandedMolds.value = { ...expandedMolds.value, [moldNo]: true }
    const detailKey = designOrderId(matched)
    if (!expandedOrders.value[detailKey]) await toggleOrderDetail(matched)
  }
}
async function openDensityPage() {
  densityDialog.value?.open?.()
  await loadDensityRows()
}
function closeDensityDialog() { densityDialog.value?.close?.() }
async function loadDensityRows() {
  densityLoading.value = true
  densityError.value = ''
  try {
    const res = await designDensityApi.list({ pageNum: 1, pageSize: 10, materialMark: densityQuery.value || null, keyword: densityQuery.value || null })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '材质密度加载失败')
    densityRows.value = normalizeList(res.rows || res.data?.rows || res.data || res)
    densityTotal.value = numberValue(res.total ?? res.data?.total, densityRows.value.length)
  } catch (error) {
    densityError.value = error?.message || '材质密度加载失败'
  } finally {
    densityLoading.value = false
  }
}
async function applyDensityQuery() {
  densityQuery.value = densityQueryDraft.value.trim()
  await loadDensityRows()
}
async function resetDensityQuery() {
  densityQueryDraft.value = ''
  densityQuery.value = ''
  await loadDensityRows()
}
function densityMaterialMark(row) { return firstText(row.materialMark, row.material_mark, row.material, row.materialName, row.material_name, row.name) }
function densityId(row) { return firstText(row.id, row.densityId, row.density_id, row.materialId, row.material_id, densityMaterialMark(row)) }
function startCreateDensity() {
  densityEditing.value = true
  densityForm.value = { id: '', material: '', density: '' }
}
function startEditDensity(row) {
  densityEditing.value = true
  densityForm.value = {
    id: densityId(row),
    material: densityMaterialMark(row),
    density: firstText(row.density, row.value)
  }
}
function cancelDensityEdit() {
  densityEditing.value = false
  densityForm.value = { id: '', material: '', density: '' }
}
async function saveDensity() {
  const material = densityForm.value.material.trim()
  const density = densityForm.value.density
  if (!material || !density) {
    toast.error('请填写材质和密度')
    return
  }
  densitySaving.value = true
  try {
    const payload = { materialMark: material, density: Number(density) }
    const res = densityForm.value.id
      ? await designDensityApi.update(densityForm.value.id, payload)
      : await designDensityApi.add(payload)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '保存失败')
    toast.success('保存成功')
    cancelDensityEdit()
    await loadDensityRows()
  } catch (error) {
    toast.error(error?.message || '保存失败')
  } finally {
    densitySaving.value = false
  }
}
function removeDensity(row) {
  const id = densityId(row)
  if (!id) {
    toast.error('材质记录缺少ID')
    return
  }
  uni.showModal({
    title: '删除材质',
    content: `确认删除 ${displayValue(densityMaterialMark(row))}？`,
    success: async (res) => {
      if (!res.confirm) return
      const result = await designDensityApi.remove(id)
      if (result.code !== API_CODE_SUCCESS) {
        toast.error(result.message || '删除失败')
        return
      }
      toast.success('删除成功')
      await loadDensityRows()
    }
  })
}
function prepareRepairUpload() {
  designBusinessType.value = 'repair_other'
  chooseDesignFile('mold_repair')
}
function showFilePickerError(message) {
  if (!message) return
  if (typeof uni.showModal === 'function') {
    uni.showModal({
      title: '文件选择失败',
      content: message,
      showCancel: false,
      confirmText: '知道了'
    })
    return
  }
  toast.error(message)
}
async function chooseDesignFile(uploadSheetType = designSheetType.value) {
  const explicitSheetType = typeof uploadSheetType === 'string' ? uploadSheetType : ''
  const sheetType = firstText(explicitSheetType, designSheetType.value, 'hardware')
  let result
  try {
    result = await chooseFileCompat({
      extensions: sheetType === 'mold_repair' ? ['.dxf'] : ['.xls', '.xlsx', '.csv']
    })
  } catch (error) {
    if (error?.cancelled) return
    const message = chooseErrorMessage(error)
    showFilePickerError(message || '系统文件选择器打开失败，请检查模拟器文件管理器后重试')
    return
  }

  const file = normalizeChosenFile(result)
  if (!file.path) {
    toast.error('未选择文件')
    return
  }
  const validationReason = designUploadFileValidationReason(sheetType, file.name)
  if (validationReason) {
    toast.error(validationReason === 'filename'
      ? `文件名错误：${file.name}，${DESIGN_UPLOAD_FILENAME_HINT}`
      : (sheetType === 'mold_repair' ? '修改图纸仅支持 DXF 文件' : '料单仅支持 XLS、XLSX、CSV 文件'))
    selectedFile.value = null
    return
  }
  designSheetType.value = sheetType
  selectedFile.value = file
}

async function openTodo() { stopDesignImportSessionPolling(); currentMode.value = 'todo'; closeSessionDrawer(); await loadTodoData() }
async function openOrderCenter() { stopDesignImportSessionPolling(); currentMode.value = 'orderCenter'; closeSessionDrawer(); await loadDesignOrders() }
function startNewChat() { stopDesignImportSessionPolling(); switchDesignUploadProgressSession(''); currentMode.value = 'chat'; sessionId.value = ''; sessionState.value = {}; messages.value = []; inputText.value = ''; selectedFile.value = null; closeSessionDrawer() }
function sendSuggestedPrompt(prompt) {
  inputText.value = prompt
  selectedFile.value = null
}
async function openHistorySession(item) {
  stopDesignImportSessionPolling()
  currentMode.value = 'chat'; sessionId.value = item.sessionId; switchDesignUploadProgressSession(item.sessionId); closeSessionDrawer(); loading.value = true
  try {
    const res = await designAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载会话失败')
    const state = extractState(res)
    applySessionState(state)
    if (designImportSessionIsProcessing(state)) startDesignImportSessionPolling(item.sessionId)
  } catch (error) { toast.error(error?.message || '加载会话失败') } finally { loading.value = false }
}
async function deleteHistorySession(item) {
  historySessionActionId.value = ''
  const res = await designAiConversationApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS) return toast.error(res.message || '删除失败')
  localSessions.value = localSessions.value.filter((session) => session.sessionId !== item.sessionId)
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
}
function toggleHistorySessionActions(item) {
  historySessionActionId.value = historySessionActionId.value === item.sessionId ? '' : item.sessionId
}
function toggleHistorySessionPinned(item) {
  localSessions.value = localSessions.value.map((session) => session.sessionId === item.sessionId
    ? { ...session, pinnedAt: session.pinnedAt ? '' : new Date().toISOString() }
    : session)
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
  historySessionActionId.value = ''
}
async function archiveHistorySession(item) {
  const res = await designAiConversationApi.archiveSession(item.sessionId, true)
  if (res.code !== API_CODE_SUCCESS) return toast.error(res.message || '归档失败')
  localSessions.value = localSessions.value.filter((session) => session.sessionId !== item.sessionId)
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
  historySessionActionId.value = ''
}
function openSessionDrawer() { sessionDrawer.value?.open?.() }
function closeSessionDrawer() { historySessionActionId.value = ''; sessionDrawer.value?.close?.() }
function loadLocalSessions() { const stored = uni.getStorageSync(LOCAL_SESSIONS_KEY); localSessions.value = Array.isArray(stored) ? stored.map(normalizeSessionSummary).filter((item) => item.sessionId && !item.archived && !isResidentSessionSummary(item)) : []; uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value); syncSidebarSummaries() }
async function syncSidebarSummaries() {
  const res = await designAiConversationApi.listSidebarSummaries()
  if (res.code !== API_CODE_SUCCESS) return
  const localBySessionId = new Map(localSessions.value.map((item) => [item.sessionId, item]))
  const remote = normalizeList(res.data)
    .map(normalizeSessionSummary)
    .map((item) => ({ ...item, pinnedAt: item.pinnedAt || localBySessionId.get(item.sessionId)?.pinnedAt || '' }))
    .filter((item) => item.sessionId && !item.archived && !isResidentSessionSummary(item))
  localSessions.value = remote.length ? remote : []
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
}
function saveLocalSession(item) { const normalized = normalizeSessionSummary(item); if (!normalized.sessionId || isResidentSessionSummary(normalized)) return; const existing = localSessions.value.find((session) => session.sessionId === normalized.sessionId); localSessions.value = [{ ...normalized, pinnedAt: normalized.pinnedAt || existing?.pinnedAt || '' }, ...localSessions.value.filter((session) => session.sessionId !== normalized.sessionId && !isResidentSessionSummary(session))].slice(0, 20); uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value) }
function normalizeSessionSummary(item = {}) {
  const title = firstText(item.title, item.summary, item.preview, item.lastMessage, item.last_message, item.name, '设计人员对话')
  const archiveState = firstText(item.archiveState, item.archive_state, item.status).toLowerCase()
  return {
    sessionId: firstText(item.sessionId, item.session_id, item.id, item.conversationId, item.conversation_id),
    title: title.length > 18 ? `${title.slice(0, 18)}...` : title,
    updatedAt: firstText(item.updatedAt, item.updated_at, item.lastMessageAt, item.last_message_at, item.createdAt, item.created_at, new Date().toISOString()),
    pinnedAt: firstText(item.pinnedAt, item.pinned_at),
    archived: item.archived === true || item.isArchived === true || archiveState === 'archived'
  }
}
function isResidentSessionSummary(item = {}) {
  const title = firstText(item.title, item.name)
  const roleKey = firstText(item.roleContextKey, item.role_context_key, item.roleResident, item.role_resident)
  return title === '设计人员常驻会话' || title.includes('常驻会话') || roleKey === 'design_user_resident'
}

function messageKey(message, index) { return firstText(message.id, message.messageId, `${message.role}-${index}`) }
function messageWidgetList(message = {}) {
  const direct = normalizeList(message.widgets)
  if (direct.length) return direct
  return normalizeList(message.messageWidgets || message.message_widgets || message.dataWidgets || message.data_widgets)
}
function stateHasWidgetType(state = {}, widgetType = '') {
  const expected = firstText(widgetType)
  if (!expected) return true
  return normalizeList(state.messages).some((message) => {
    return messageWidgetList(message).some((widget) => firstText(widget.type) === expected)
  })
}
function isMoldRepairComparisonWidget(widget = {}) { return firstText(widget.type) === MOLD_REPAIR_COMPARISON_WIDGET }
function messageResultSequence(message = {}) {
  const value = Number(message.seq ?? message.eventSeq ?? message.event_seq ?? message.sequence)
  return Number.isFinite(value) ? value : 0
}
function widgetIsDeduplicated(widget = {}) {
  const data = record(widget.data || widget.payload || widget.result)
  const value = widget.deduplicated ?? widget.deduplicated_flag ?? data.deduplicated ?? data.deduplicated_flag
  return value === true || ['true', '1', 'yes'].includes(firstText(value).toLowerCase())
}
function visibleMessageWidgets(message = {}) {
  const candidates = messageWidgetList(message).filter((widget) => !isMoldRepairComparisonWidget(widget))
  return candidates.filter((widget) => {
    if (!isMoldRepairResultWidget(widget)) return true
    const holdAfter = Number(designUploadResultHoldAfterSeq.value)
    if (Number.isFinite(holdAfter) && messageResultSequence(message) > holdAfter) return false
    const key = moldRepairResultWidgetKey(widget)
    if (!key) return true
    const firstMessage = messages.value.find((item) => messageWidgetList(item).some((candidate) => isMoldRepairResultWidget(candidate) && moldRepairResultWidgetKey(candidate) === key))
    return firstMessage === message
  })
}
function moldRepairComparisonWidgets(message = {}) { return messageWidgetList(message).filter(isMoldRepairComparisonWidget) }
function messageHasWideContent(message = {}) { return messageWidgetList(message).length > 0 || Boolean(message.interaction) }
function widgetTitle(widget) { return displayValue(firstText(widget.title, widget.name, widget.label), '查询结果') }
function widgetSubtitle(widget) { return firstText(widget.subtitle, widget.description, widget.summary) }
function widgetBadge(widget) { return firstText(widget.badge, normalizeList(widget.badges)[0], widget.status, widget.mode) }
function widgetMessage(widget) {
  if (widgetIsDeduplicated(widget)) return firstText(widget.deduplicatedMessage, widget.deduplicated_message, widget.message, widget.content, widget.note, '本次修改图纸已复用原异常/审批批次')
  return firstText(widget.message, widget.content, widget.note)
}
function widgetStats(widget) { return widgetIsDeduplicated(widget) ? [] : normalizeList(widget.stats).map((item) => record(item)) }
function widgetSections(widget) { if (widgetIsDeduplicated(widget)) return []; const sections = normalizeList(widget.sections); if (sections.length) return sections; const rows = normalizeList(widget.rows || widget.items || widget.data); return rows.length ? [{ title: firstText(widget.tableTitle, '明细'), rows, columns: widget.columns }] : [] }
function widgetSectionTitle(section) { return displayValue(firstText(section.title, section.label, section.name), '明细') }
function widgetRows(section) { return normalizeList(section.rows || section.items || section.data) }
function widgetColumns(section) { const cols = normalizeList(section.columns).map((c) => ({ key: firstText(c.key, c.dataIndex, c.field, c.name), label: firstText(c.label, c.title, c.name) })).filter((c) => c.key); if (cols.length) return cols; return Object.keys(widgetRows(section)[0] || {}).slice(0, 4).map((key) => ({ key, label: key })) }
function widgetTableStyle(section) { const count = Math.max(widgetColumns(section).length, 1); return `min-width:${Math.max(count * 150, 520)}rpx;` }
function widgetRowStyle(section) { return `grid-template-columns: repeat(${Math.max(widgetColumns(section).length, 1)}, minmax(130rpx, 1fr));` }
function cellText(value) { if (value === undefined || value === null || value === '') return '-'; if (typeof value === 'object') return firstText(value.label, value.name, value.title, JSON.stringify(value)); return String(value) }
function moldRepairComparisonData(widget = {}) { return record(widget.data) }
function moldRepairComparisonParts(widget = {}) { return normalizeList(moldRepairComparisonData(widget).parts).map((part) => record(part)) }
function moldRepairComparisonMeta(widget = {}) {
  const data = moldRepairComparisonData(widget)
  return [
    firstText(data.orderNo, data.order_no) ? `委外单 ${firstText(data.orderNo, data.order_no)}` : '',
    firstText(data.projectNo, data.project_no) ? `项目 ${firstText(data.projectNo, data.project_no)}` : '',
    firstText(data.moldNo, data.mold_no) ? `模号 ${firstText(data.moldNo, data.mold_no)}` : ''
  ].filter(Boolean).join(' · ') || '修图改图结果'
}
function moldRepairComparisonPartNo(part = {}) { return displayValue(firstText(part.partNo, part.part_no), '未识别零件') }
function moldRepairComparisonPartKey(part = {}, index = 0) { return firstText(part.exceptionId, part.exception_id, `${moldRepairComparisonPartNo(part)}-${index}`) }
function moldRepairComparisonStatus(part = {}) { return firstText(part.comparisonStatus, part.comparison_status).toLowerCase() }
function moldRepairComparisonStatusLabel(part = {}) {
  return ({
    identical: '截图内容一致',
    different: '检测到视觉差异',
    missing_old: '缺少修改前截图',
    missing_new: '缺少修改后截图'
  })[moldRepairComparisonStatus(part)] || '待确认截图'
}
function moldRepairComparisonStatusClass(part = {}) {
  const status = moldRepairComparisonStatus(part)
  if (status === 'different') return 'mold-repair-comparison-status is-different'
  if (status === 'identical') return 'mold-repair-comparison-status is-identical'
  return 'mold-repair-comparison-status is-missing'
}
function moldRepairComparisonImageUrl(part = {}, kind = '') {
  const path = kind === 'old'
    ? firstText(part.oldPngUrl, part.old_png_url)
    : firstText(part.newPngUrl, part.new_png_url)
  return buildDesignImportFileUrl(path)
}
function moldRepairComparisonImageState(part = {}, kind = '') {
  const url = moldRepairComparisonImageUrl(part, kind)
  return url ? record(moldRepairComparisonImages.value[url]) : {}
}
function moldRepairComparisonImagePath(part = {}, kind = '') { return firstText(moldRepairComparisonImageState(part, kind).filePath) }
function moldRepairComparisonImageLoading(part = {}, kind = '') { return Boolean(moldRepairComparisonImageState(part, kind).loading) }
function moldRepairComparisonImageError(part = {}, kind = '') { return firstText(moldRepairComparisonImageState(part, kind).error) }
async function loadMoldRepairComparisonImage(url = '', force = false) {
  const targetUrl = firstText(url)
  if (!targetUrl) return
  const current = record(moldRepairComparisonImages.value[targetUrl])
  if (!force && (current.loading || current.filePath)) return
  moldRepairComparisonImages.value = {
    ...moldRepairComparisonImages.value,
    [targetUrl]: { loading: true, filePath: '', error: '' }
  }
  try {
    const response = await downloadDesignImportDrawing(targetUrl)
    if (Number(response.statusCode || 0) !== API_CODE_SUCCESS) {
      throw new Error(`截图加载失败 (${response.statusCode || '-'})`)
    }
    const filePath = firstText(response.tempFilePath, response.filePath)
    if (!filePath) throw new Error('截图加载失败')
    moldRepairComparisonImages.value = {
      ...moldRepairComparisonImages.value,
      [targetUrl]: { loading: false, filePath, error: '' }
    }
  } catch (error) {
    moldRepairComparisonImages.value = {
      ...moldRepairComparisonImages.value,
      [targetUrl]: { loading: false, filePath: '', error: error?.message || '截图加载失败' }
    }
  }
}
function ensureMoldRepairComparisonImages(nextMessages = []) {
  normalizeList(nextMessages).forEach((message) => {
    moldRepairComparisonWidgets(message).forEach((widget) => {
      moldRepairComparisonParts(widget).forEach((part) => {
        MOLD_REPAIR_IMAGE_KINDS.forEach((kind) => {
          const url = moldRepairComparisonImageUrl(part, kind.key)
          if (url) loadMoldRepairComparisonImage(url)
        })
      })
    })
  })
}
function retryMoldRepairComparisonImage(part = {}, kind = '') {
  const url = moldRepairComparisonImageUrl(part, kind)
  if (url) loadMoldRepairComparisonImage(url, true)
}
function previewMoldRepairComparisonPart(part = {}, kind = '') {
  const current = moldRepairComparisonImagePath(part, kind)
  const urls = MOLD_REPAIR_IMAGE_KINDS
    .map((item) => moldRepairComparisonImagePath(part, item.key))
    .filter(Boolean)
  if (!current || !urls.length) {
    const url = moldRepairComparisonImageUrl(part, kind)
    if (url && !moldRepairComparisonImageLoading(part, kind)) loadMoldRepairComparisonImage(url, true)
    return
  }
  uni.previewImage({
    current,
    urls,
    fail: () => toast.showToast('截图预览失败')
  })
}
function normalizeInteraction(value) {
  const source = record(value)
  const actionType = firstText(source.actionType, source.action_type)
  if (!actionType && !firstText(source.type, source.title)) return null
  return {
    ...source,
    actionType,
    values: record(source.values || source.draftData || source.draft_data)
  }
}
function isDesignImportInteraction(interaction) { return firstText(interaction?.actionType, interaction?.action_type) === 'procurement.design_import.confirm' }
function designImportValues(interaction) { return record(interaction?.__preview || interaction?.values || interaction?.draftData || interaction?.draft_data || interaction?.metadata || interaction?.data || interaction?.payload) }
function designImportMode(interaction) {
  const values = designImportRawValues(interaction)
  return firstText(values.importMode, values.import_mode, 'new_request')
}
function designImportIsChangeSubmit(interaction) { return designImportMode(interaction) === 'change_submit' }
function designImportInteractionKey(interaction) {
  const values = record(interaction?.values || interaction?.draftData || interaction?.draft_data)
  return firstText(values.idempotencyKey, values.idempotency_key, interaction?.id)
}
function booleanLike(value) {
  if (value === true) return true
  if (value === false) return false
  const text = firstText(value).toLowerCase()
  if (['true', '1', 'yes', 'y', 'submitted'].includes(text)) return true
  if (['false', '0', 'no', 'n'].includes(text)) return false
  return null
}
function idleCandidates(row = {}) {
  const keys = ['scrapMatchCandidates', 'scrap_match_candidates', 'idleMatchCandidates', 'idle_match_candidates']
  for (const key of keys) {
    const list = normalizeList(row[key])
    if (list.length) return list
  }
  return []
}
function idleDecisionStatus(row = {}) {
  const source = record(row)
  return firstText(source.scrapDecisionStatus, source.scrap_decision_status).toLowerCase()
}
function idleDecisionDisplay(row = {}) {
  const source = record(row)
  return firstText(
    idleUsedSummary(source),
    source.scrapDecisionLabel,
    source.scrap_decision_label,
    source.scrapMatchSummary,
    source.scrap_match_summary,
    source.idleScrapResultLabel,
    source.idle_scrap_result_label,
    source.idleScrapResult,
    source.idle_scrap_result,
    source.disposalResult,
    source.disposal_result,
    source.idleDecision,
    source.idle_decision,
    source.idleMatch,
    source.scrapMatch
  )
}
function idleDecisionDisplayLines(row = {}) {
  const text = idleDecisionDisplay(row)
  return text && text !== '-' ? text.split(/\n|；|;| · /).map((line) => line.trim()).filter(Boolean) : []
}
function idleDecisionContext(row = {}) {
  const orderKey = firstText(row.__orderKey, row.__orderRequestId)
  return orderKey ? orderDetails.value[orderKey] || {} : {}
}
function isTerminalDesignOrder(row = {}, detail = {}) {
  const statusText = [
    firstText(row.statusLabel, row.status_label, row.status),
    firstText(detail.statusLabel, detail.status_label, detail.status),
    firstText(row.approvalStatus, row.approval_status),
    firstText(detail.approvalStatus, detail.approval_status),
    firstText(row.currentStageCode, row.current_stage_code),
    firstText(detail.currentStageCode, detail.current_stage_code)
  ].join(' ').toLowerCase()
  return /已审批|审批通过|已通过|已生成采购|采购订单|驳回|rejected|approved|order_created/.test(statusText)
}
function canOperateIdleDecision(row = {}) {
  const context = idleDecisionContext(row)
  const values = [
    row.scrapDecisionEditable, row.scrap_decision_editable,
    context.scrapDecisionEditable, context.scrap_decision_editable
  ]
  for (const value of values) {
    const result = booleanLike(value)
    if (result !== null) return result
  }
  return firstText(context.currentStageCode, context.current_stage_code) === 'approval_confirm'
    && !isTerminalDesignOrder(row, context)
}
function idleDecisionBlockedReason(row = {}) {
  const context = idleDecisionContext(row)
  return firstText(context.scrapDecisionBlockedReason, context.scrap_decision_blocked_reason, '闲置料只能在设计主管审批前选择')
}
function canChooseIdleMaterial(row = {}) {
  const candidates = idleCandidates(row)
  const available = candidates.length > 0 && (booleanLike(row.scrapMatchAvailable ?? row.scrap_match_available) !== false)
  const status = idleDecisionStatus(row)
  return canOperateIdleDecision(row) && available && !['active', 'used', 'skipped'].includes(status)
}
function canReleaseIdleMaterial(row = {}) { return canOperateIdleDecision(row) && idleDecisionStatus(row) === 'active' }
function canReselectIdleMaterial(row = {}) { return canOperateIdleDecision(row) && idleDecisionStatus(row) === 'skipped' && idleCandidates(row).length > 0 }
function numberLike(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}
function quantityText(value) {
  const n = Number(value)
  if (Number.isFinite(n)) return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(3)))
  return cellText(value)
}
function rowDemandQuantity(row = {}) { return numberLike(firstText(row.quantity, row.qty, row.num), 0) }
function candidateAvailableQuantity(candidate = {}) { return numberLike(firstText(candidate.availableQuantity, candidate.available_quantity), 0) }
function idleCandidateKey(candidate = {}) { return firstText(candidate.id, candidate.scrapInventoryId, candidate.scrap_inventory_id, idleCandidateLabel(candidate)) }
function idleCandidateLabel(candidate = {}) {
  const no = firstText(candidate.scrapNo, candidate.scrap_no, candidate.scrapInventoryNo, candidate.scrap_inventory_no, '闲置料')
  return `${no} / 可用 ${quantityText(firstText(candidate.availableQuantity, candidate.available_quantity))}`
}
function idleCandidateDetail(candidate = {}) {
  const parts = [
    firstText(candidate.materialNo, candidate.material_no),
    firstText(candidate.materialName, candidate.material_name),
    firstText(candidate.materialMark, candidate.material_mark),
    firstText(candidate.specification, candidate.spec, candidate.materialSpec, candidate.material_spec, candidate.size)
  ].filter(Boolean)
  return parts.length ? parts.join(' / ') : '-'
}
function idleCandidateNote(candidate = {}) { return firstText(candidate.matchNote, candidate.match_note) }
function idleUsedSummary(row = {}) {
  const status = idleDecisionStatus(row)
  if (!['active', 'used'].includes(status)) return ''
  const inventoryId = firstText(row.scrapInventoryId, row.scrap_inventory_id)
  const candidates = idleCandidates(row)
  const candidate = candidates.find((item) => firstText(item.id, item.scrapInventoryId, item.scrap_inventory_id) === inventoryId)
  const no = firstText(row.scrapInventoryNo, row.scrap_inventory_no, row.scrapNo, row.scrap_no, candidate?.scrapNo, candidate?.scrap_no, inventoryId ? `闲置料${inventoryId}` : '')
  const spec = firstText(row.scrapInventorySpecification, row.scrap_inventory_specification, row.scrapInventorySpec, row.scrap_inventory_spec, candidate?.specification, candidate?.spec)
  const name = firstText(row.scrapInventoryName, row.scrap_inventory_name, candidate?.materialName, candidate?.material_name)
  const qty = firstText(row.scrapReservedQuantity, row.scrap_reserved_quantity)
  return [no, spec, name && name !== no && name !== spec ? name : '', qty ? `数量 ${quantityText(qty)}` : ''].filter(Boolean).join(' · ')
}
function openIdleDecision(row = {}, orderKey = '') {
  if (!canOperateIdleDecision(row)) {
    toast.showErrorToast(idleDecisionBlockedReason(row))
    return
  }
  activeIdleOrderKey.value = orderKey
  activeIdleRow.value = row
  activeIdleCandidates.value = idleCandidates(row)
  idleActionError.value = ''
  idleDecisionPopup.value?.open('center')
}
function openOrderIdleDecision(item = {}, order = {}) {
  const orderKey = designOrderId(order)
  openIdleDecision({ ...item, __orderKey: orderKey, __orderRequestId: orderKey }, orderKey)
}
function confirmDialog(content, title = '确认操作') {
  return new Promise((resolve) => {
    uni.showModal({
      title,
      content,
      success: (res) => resolve(Boolean(res.confirm)),
      fail: () => resolve(false)
    })
  })
}
function promptDialog(title, placeholder = '') {
  return new Promise((resolve) => {
    uni.showModal({
      title,
      editable: true,
      placeholderText: placeholder,
      success: (res) => resolve(res.confirm ? res.content : null),
      fail: () => resolve(null)
    })
  })
}
function rowDetailId(row = {}) { return firstText(row.id, row.detailId, row.detail_id) }
function rowDetailVersion(row = {}) { return firstText(row.detailVersion, row.detail_version) }
function rowIsDraftItem(row = {}) { return booleanLike(row.isDraftItem ?? row.is_draft_item) === true }
async function submitIdleDecisionRequest(row = {}, payload = {}) {
  const id = await ensureSession('设计人员对话')
  if (!id) throw new Error('缺少设计人员会话')
  if (rowIsDraftItem(row)) {
    const draftId = firstText(row.draftId, row.draft_id, row.__orderRequestId)
    const seq = firstText(row.seq, row.rowIndex, row.row_index)
    if (!draftId || !seq) throw new Error('缺少草稿明细标识，不能保存闲置料决策。')
    const res = await designAiConversationApi.saveDesignOrderDraftItemScrapDecision(id, draftId, seq, payload)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '保存闲置料决策失败')
    return res
  }
  const detailId = rowDetailId(row)
  if (!detailId) throw new Error('缺少明细 ID，不能保存闲置料决策。')
  const detailVersion = rowDetailVersion(row)
  if (!detailVersion) throw new Error('明细或闲置料选择已更新，请刷新后再操作。')
  const res = await designAiConversationApi.saveDesignOrderItemScrapDecision(id, detailId, { ...payload, detailVersion })
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '保存闲置料决策失败')
  return res
}
async function submitIdleReleaseRequest(row = {}) {
  const id = await ensureSession('设计人员对话')
  if (!id) throw new Error('缺少设计人员会话')
  if (rowIsDraftItem(row)) {
    const draftId = firstText(row.draftId, row.draft_id, row.__orderRequestId)
    const seq = firstText(row.seq, row.rowIndex, row.row_index)
    if (!draftId || !seq) throw new Error('缺少草稿明细标识，不能释放闲置料。')
    const res = await designAiConversationApi.releaseDesignOrderDraftItemScrapDecision(id, draftId, seq)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '释放闲置料失败')
    return res
  }
  const detailId = rowDetailId(row)
  if (!detailId) throw new Error('缺少明细 ID，不能释放闲置料。')
  const detailVersion = rowDetailVersion(row)
  if (!detailVersion) throw new Error('明细或闲置料选择已更新，请刷新后再操作。')
  const res = await designAiConversationApi.releaseDesignOrderItemScrapDecision(id, detailId, { detailVersion })
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '释放闲置料失败')
  return res
}
async function refreshIdleDecisionContext(row = {}) {
  const orderKey = firstText(row.__orderKey, activeIdleOrderKey.value)
  if (orderKey) await loadDesignOrderDetail(orderKey, orderKey)
}
async function saveIdleDecision(decision, candidate = null) {
  if (idleActionLoading.value) return
  const row = activeIdleRow.value
  if (!row) return
  if (!canOperateIdleDecision(row)) {
    toast.showErrorToast(idleDecisionBlockedReason(row))
    return
  }
  const payload = { decision, matchNote: '' }
  try {
    if (decision === 'skip') {
      const ok = await confirmDialog('确认本明细不使用闲置料，继续正常下单？', '不使用闲置料')
      if (!ok) return
      payload.matchNote = '不使用闲置料'
    } else {
      const selected = candidate || activeIdleCandidates.value[0]
      if (!selected) throw new Error('没有可用闲置料候选。')
      const scrapInventoryId = firstText(selected.id, selected.scrapInventoryId, selected.scrap_inventory_id)
      if (!scrapInventoryId) throw new Error('闲置料候选缺少库存 ID。')
      payload.scrapInventoryId = scrapInventoryId
      payload.matchNote = idleCandidateNote(selected)
      const demandQuantity = rowDemandQuantity(row)
      const availableQuantity = candidateAvailableQuantity(selected)
      if (availableQuantity <= 0) throw new Error('当前闲置库存可用数量不足。')
      let usedQuantity = demandQuantity || availableQuantity
      if (decision === 'partial') {
        const defaultQuantity = Math.min(numberLike(firstText(selected.suggestedQuantity, selected.suggested_quantity), availableQuantity), demandQuantity || availableQuantity, availableQuantity || demandQuantity)
        const value = await promptDialog('请输入本次使用的闲置料数量', defaultQuantity > 0 ? String(defaultQuantity) : '')
        if (value === null) return
        usedQuantity = Number(value)
        if (!Number.isFinite(usedQuantity) || usedQuantity <= 0) throw new Error('使用数量必须大于 0。')
        if (demandQuantity > 0 && usedQuantity > demandQuantity) throw new Error('使用数量不能超过需求数量。')
        if (usedQuantity > availableQuantity) throw new Error('使用数量不能超过闲置库存可用数量。')
      } else if (demandQuantity > 0 && availableQuantity < demandQuantity) {
        throw new Error('闲置库存数量不足，不能完全使用。')
      }
      payload.usedQuantity = usedQuantity
    }
    idleActionLoading.value = true
    idleActionError.value = ''
    await submitIdleDecisionRequest(row, payload)
    toast.showSuccessToast('闲置料决策已保存')
    idleDecisionPopup.value?.close()
    try {
      await refreshIdleDecisionContext(row)
    } catch (refreshError) {
      toast.showErrorToast(refreshError?.message || '闲置料已保存，但明细刷新失败')
    }
  } catch (error) {
    idleActionError.value = error?.message || '闲置料操作失败'
    toast.showErrorToast(idleActionError.value)
  } finally {
    idleActionLoading.value = false
  }
}
async function releaseIdleDecision(row = activeIdleRow.value) {
  if (idleActionLoading.value || !row) return
  if (!canReleaseIdleMaterial(row)) {
    toast.showErrorToast(idleDecisionBlockedReason(row))
    return
  }
  const ok = await confirmDialog('确认释放当前明细占用的闲置料？', '释放闲置料')
  if (!ok) return
  idleActionLoading.value = true
  idleActionError.value = ''
  try {
    await submitIdleReleaseRequest(row)
    toast.showSuccessToast('已释放闲置料')
    try {
      await refreshIdleDecisionContext(row)
    } catch (refreshError) {
      toast.showErrorToast(refreshError?.message || '闲置料已释放，但明细刷新失败')
    }
  } catch (error) {
    idleActionError.value = error?.message || '释放闲置料失败'
    toast.showErrorToast(idleActionError.value)
  } finally {
    idleActionLoading.value = false
  }
}
async function releaseOrderIdleDecision(item = {}, order = {}) {
  const orderKey = designOrderId(order)
  activeIdleOrderKey.value = orderKey
  await releaseIdleDecision({ ...item, __orderKey: orderKey, __orderRequestId: orderKey })
}
function designImportStateKey(source) {
  const data = record(source)
  const parseResult = record(data.parseResult || data.parse_result)
  return firstText(data.idempotencyKey, data.idempotency_key, parseResult.idempotencyKey, parseResult.idempotency_key, data.id)
}
function hasCompletedDesignImportStatus(source) {
  const data = record(source)
  const status = firstText(data.importStatus, data.import_status, data.status, data.statusLabel, data.status_label).toLowerCase()
  return ['imported', 'submitted', 'design_submitted', 'approval_pending', 'procurement_design_imported', '设计已提交', '待审批'].includes(status)
}
function markDesignImportSubmitted(interactionOrKey) {
  const key = typeof interactionOrKey === 'string' ? interactionOrKey : designImportInteractionKey(interactionOrKey)
  if (!key) return
  submittedDesignImportKeys.value = { ...submittedDesignImportKeys.value, [key]: true }
}
function markDesignImportStateSubmitted(source) {
  const key = designImportStateKey(source)
  if (key) markDesignImportSubmitted(key)
}
function syncSubmittedDesignImportKeysFromState(state = {}) {
  const current = state.procurement_design_import || state.procurementDesignImport
  if (hasCompletedDesignImportStatus(current)) markDesignImportStateSubmitted(current)
  normalizeList(state.events || state.eventLog || state.event_log).forEach((event) => {
    const type = firstText(event.type, event.eventType, event.event_type)
    if (type !== 'workflow.procurement.design_imported' && type !== 'DesignImportConfirmed') return
    markDesignImportStateSubmitted(event.payload || event.data || event)
  })
}
function syncSubmittedDesignImportKeysFromMessages(nextMessages = []) {
  const hasSubmittedNotice = nextMessages.some((message) => /设计上传申请已发起|已提交设计审批/.test(firstText(message.content, message.text, message.displayContent)))
  if (!hasSubmittedNotice) return
  const interactions = nextMessages.map((message) => message.interaction).filter(isDesignImportInteraction)
  if (interactions.length === 1) markDesignImportSubmitted(interactions[0])
}
function isDesignImportSubmitted(interaction) {
  if (!isDesignImportInteraction(interaction)) return false
  const key = designImportInteractionKey(interaction)
  const values = record(interaction?.values || interaction?.draftData || interaction?.draft_data)
  return Boolean(
    (key && submittedDesignImportKeys.value[key]) ||
    booleanLike(values.submitted) === true ||
    hasCompletedDesignImportStatus(values) ||
    hasCompletedDesignImportStatus(interaction?.__preview)
  )
}
function showDesignImportApprovalCard(interaction) {
  return isDesignImportInteraction(interaction) && !isDesignImportSubmitted(interaction)
}
function designImportIsProcessing(interaction) {
  if (isStockPrepareSheetType(designImportSheetType(interaction))) return false
  const values = designImportValues(interaction)
  return designUploadDrawingProcessing(values)
}
function designImportNoDrawingRows(interaction) {
  if (designImportSheetType(interaction) !== 'hardware') return []
  const cache = designImportPreviewCacheEntry(interaction)
  if (cache && cache.noDrawingRows !== null) return cache.noDrawingRows
  const rows = designImportPreviewRows(interaction).filter((row) => {
    const flag = firstText(designImportRowValue(row, 'drawing_flag', 'drawingFlag')).toLowerCase()
    const status = firstText(designImportRowValue(row, 'drawing_status', 'drawingStatus')).toLowerCase()
    return !['有图', 'has_drawing', 'available', 'true', '1'].includes(flag) && !['has_drawing', 'available'].includes(status)
  })
  if (cache) cache.noDrawingRows = rows
  return rows
}
function designImportCanEdit(interaction) {
  if (!isDesignImportInteraction(interaction) || isDesignImportSubmitted(interaction) || designImportIsProcessing(interaction)) return false
  const values = designImportValues(interaction)
  return values.editable !== false && values.readOnly !== true && values.read_only !== true
}
function designImportIssueGroups(interaction) {
  const values = designImportValues(interaction)
  const rows = designImportPreviewRows(interaction)
  const expanded = Boolean(expandedDesignImportIssues.value[designImportPreviewKey(interaction)])
  const editable = designImportCanEdit(interaction)
  const cache = designImportPreviewCacheEntry(interaction)
  const cacheKey = `${expanded ? '1' : '0'}:${editable ? '1' : '0'}`
  if (cache && cache.issueGroups.has(cacheKey)) return cache.issueGroups.get(cacheKey)
  const groups = buildDesignUploadIssueGroups({
    errors: values.errors,
    missingItems: values.missingItems || values.missing_items,
    warnings: [...normalizeList(values.warnings), ...collectDrawingCorrectionMessages(rows)],
    rows,
    sheetType: designImportSheetType(interaction),
    editable,
    expanded,
    isDrawingCorrectionMessage
  })
  if (cache) cache.issueGroups.set(cacheKey, groups)
  return groups
}
function designImportIssueCount(interaction) {
  return designUploadIssueCount(designImportIssueGroups(interaction))
}
function designImportIssueHiddenCount(interaction) {
  return designUploadHiddenIssueCount(designImportIssueGroups(interaction))
}
function toggleDesignImportIssues(interaction) {
  const key = designImportPreviewKey(interaction)
  expandedDesignImportIssues.value = {
    ...expandedDesignImportIssues.value,
    [key]: !expandedDesignImportIssues.value[key]
  }
}
function designImportDrawingCorrectionWarnings(interaction) {
  return designImportIssueGroups(interaction).find((group) => group.key === 'drawing')?.items || []
}
function designImportCanApplyDrawingCorrection(interaction, message) {
  return designImportCanEdit(interaction)
    && isDrawingCorrectionMessage(message, designImportPreviewRows(interaction), designImportSheetType(interaction))
}
function designImportCellEditorKind(interaction, row, column) {
  const cache = designImportPreviewCacheEntry(interaction)
  const rawRow = designImportRawRow(row)
  const rowCache = cache?.editorKinds.get(rawRow)
  if (rowCache?.has(column.key)) return rowCache.get(column.key)
  const value = designUploadPreviewEditorKind(column.key, designImportSheetType(interaction), row)
  if (cache && rawRow && typeof rawRow === 'object') {
    const nextRowCache = rowCache || new Map()
    nextRowCache.set(column.key, value)
    cache.editorKinds.set(rawRow, nextRowCache)
  }
  return value
}
function designImportCellValue(interaction, row, column) {
  const cache = designImportPreviewCacheEntry(interaction)
  const raw = designImportRawRow(row)
  const displayRow = designImportRowSource(row)
  const rowCache = cache?.cellValues.get(raw)
  if (rowCache?.has(column.key)) return rowCache.get(column.key)
  let value
  if (column.key === 'material_type' && designImportSheetType(interaction) === 'hardware') {
    value = designImportHardwareTypeValue(displayRow)
  } else {
    const aliases = {
      qty: ['quantity', 'num'],
      material_type: ['materialType', 'material_shape', 'materialShape'],
      outer_diameter: ['outerDiameter'],
      inner_diameter: ['innerDiameter'],
      height: ['thickness'],
      heat_treatment: ['heatTreatment'],
      post_treatment: ['postTreatment']
    }
    const hasDisplayField = Object.prototype.hasOwnProperty.call(displayRow, column.key)
    value = hasDisplayField
      ? displayRow[column.key]
      : designImportRowValue(displayRow, column.key, ...(aliases[column.key] || []))
    if (!hasDisplayField && value === '' && displayRow !== raw) {
      value = designImportRowValue(raw, column.key, ...(aliases[column.key] || []))
    }
  }
  if (cache && raw && typeof raw === 'object') {
    const nextRowCache = rowCache || new Map()
    nextRowCache.set(column.key, value)
    cache.cellValues.set(raw, nextRowCache)
  }
  return value
}
function designImportCalculationProcessRows(row, interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  const raw = designImportRawRow(row)
  if (cache && raw && typeof raw === 'object' && cache.calculationRows.has(raw)) return cache.calculationRows.get(raw)
  const rows = designUploadCalculationProcessRows(raw, designImportSheetType(interaction))
  if (cache && raw && typeof raw === 'object') cache.calculationRows.set(raw, rows)
  return rows
}
function designImportCellShapeOptions(interaction, row) {
  return isSteelLikeSheetType(designImportSheetType(interaction))
    ? DESIGN_IMPORT_STEEL_SHAPES
    : DESIGN_IMPORT_HARDWARE_SHAPES
}
function designImportCellShapeIndex(interaction, row) {
  const value = designImportCellValue(interaction, row, { key: 'material_type' })
  return Math.max(designImportCellShapeOptions(interaction, row).findIndex((item) => item === value), 0)
}
function designImportCellBrandOptions(interaction, row) {
  return designUploadPreviewBrandOptions(designImportCellValue(interaction, row, { key: 'brand' }))
}
function designImportCellBrandIndex(interaction, row) {
  const value = firstText(designImportCellValue(interaction, row, { key: 'brand' }))
  const index = designImportCellBrandOptions(interaction, row).indexOf(value)
  return index >= 0 ? index : 0
}
function setDesignImportPreviewRows(interaction, rows) {
  const values = designImportValues(interaction)
  if (Array.isArray(values.previewRows)) values.previewRows = rows
  else if (Array.isArray(values.preview_rows)) values.preview_rows = rows
  else values.previewRows = rows
  interaction.__preview = values
  invalidateDesignImportPreviewCache(interaction)
}
function persistDesignImportPreviewRow(interaction, row) {
  if (!interaction || !row) return
  const rows = designImportPreviewRows(interaction)
  const rowIndex = designImportPreviewSourceRowIndex(rows, row)
  if (rowIndex < 0) return
  const nextRows = rows.slice()
  nextRows[rowIndex] = row
  setDesignImportPreviewRows(interaction, nextRows)
}
function handleDesignImportPreviewCellChange(interaction, row, column, event = {}) {
  if (!designImportCanEdit(interaction)) return
  const sourceRows = designImportPreviewRows(interaction)
  const rowIndex = designImportPreviewSourceRowIndex(sourceRows, row)
  if (rowIndex < 0) return
  const editorKind = designImportCellEditorKind(interaction, row, column)
  const value = editorKind === 'shape'
    ? designImportCellShapeOptions(interaction, row)[Number(event?.detail?.value || 0)] || ''
    : editorKind === 'brand'
      ? designImportCellBrandOptions(interaction, row)[Number(event?.detail?.value || 0)] || ''
    : event?.detail?.value
  const nextRows = applyDesignUploadPreviewFieldEdit(
    sourceRows,
    rowIndex,
    column.key,
    value,
    designImportSheetType(interaction)
  )
  if (nextRows === sourceRows) return
  setDesignImportPreviewRows(interaction, nextRows)
  if (column.key === 'qty') updateDesignImportTotalQuantity(interaction)
  const nextRow = nextRows[rowIndex]
  if (isSteelLikeSheetType(designImportSheetType(interaction)) && editorKind) designImportRecalculateSteelRow(nextRow, interaction)
  syncDesignImportQuantityErrors(interaction)
}
function syncDesignImportQuantityErrors(interaction) {
  const values = designImportValues(interaction)
  const quantityErrors = designUploadPreviewQuantityErrors(designImportPreviewRows(interaction))
  const retainedErrors = normalizeList(values.errors).filter((message) => !/请购数量必须为正整数/.test(firstText(message)))
  values.errors = [...retainedErrors, ...quantityErrors]
  interaction.__preview = values
  invalidateDesignImportPreviewCache(interaction)
  return quantityErrors
}
function designImportRowNumber(row = {}, index = 0) {
  return firstText(designImportRowValue(row, 'rowIndex', 'row_index'), index + 1)
}
function handleDesignImportDrawingCorrection(interaction, message) {
  const rows = designImportPreviewRows(interaction)
  const result = applyDrawingCorrectionByMessage(rows, message, {
    sheetType: designImportSheetType(interaction)
  })
  if (!result.corrected) {
    toast.showToast('该提示没有可自动回填的图纸值，请按提示人工核对')
    return
  }
  const values = designImportValues(interaction)
  if (result.quantityChanged) updateDesignImportTotalQuantity(interaction)
  persistDesignImportPreviewRow(interaction, result.row)
  if (isSteelLikeSheetType(designImportSheetType(interaction))) designImportRecalculateSteelRow(result.row, interaction)
  if (Array.isArray(values.warnings)) values.warnings = values.warnings.filter((item) => item !== message)
  toast.showSuccessToast('已按图纸修正对应行')
}
function updateDesignImportTotalQuantity(interaction) {
  const values = designImportValues(interaction)
  const total = designImportPreviewRows(interaction).reduce((sum, row) => sum + numberValue(designImportRowValue(row, 'qty', 'quantity'), 0), 0)
  const text = Number.isInteger(total) ? String(total) : total.toFixed(3).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')
  values.totalQuantity = text
  values.total_quantity = text
}
function designImportSteelShape(row = {}) {
  return materialShape(row, 'steel') || '方料'
}
function designImportSteelIsRound(row = {}) {
  return ['圆料', '圆环料'].includes(designImportSteelShape(row))
}
function designImportSteelShapeIndex(row = {}) {
  const index = DESIGN_IMPORT_STEEL_SHAPES.indexOf(designImportSteelShape(row))
  return index >= 0 ? index : 0
}
function designImportSteelHeatTreatmentIndex(row = {}) {
  const value = firstText(designImportRowValue(row, 'heat_treatment', 'heatTreatment'))
  const index = DESIGN_IMPORT_HEAT_TREATMENTS.indexOf(value)
  return index >= 0 ? index : 0
}
function designImportSteelAgingIndex(row = {}) {
  const value = firstText(designImportRowValue(row, 'post_treatment', 'postTreatment'), '否')
  const index = DESIGN_IMPORT_AGING_TREATMENTS.indexOf(value)
  return index >= 0 ? index : 1
}
function designImportSteelBrandIndex(row = {}) {
  const value = firstText(designImportRowValue(row, 'brand'))
  const index = DESIGN_IMPORT_STEEL_BRANDS.indexOf(value)
  return index >= 0 ? index : 0
}
function designImportSteelSetAlias(row, snakeKey, camelKey, value) {
  const targets = [row, row?.displayValues, row?.display_values, row?.values].filter((item, index, list) => item && typeof item === 'object' && !Array.isArray(item) && list.indexOf(item) === index)
  targets.forEach((target) => {
    target[snakeKey] = value
    target[camelKey] = value
  })
}
function designImportSteelClearAlias(row, snakeKey, camelKey) {
  designImportSteelSetAlias(row, snakeKey, camelKey, null)
}
function designImportSteelNumberText(row = {}, field) {
  const value = numberValue(designImportRowValue(row, field, field === 'unit_weight' ? 'unitWeight' : field), NaN)
  if (!Number.isFinite(value)) return '-'
  return value.toFixed(4).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '')
}
function handleDesignImportSteelNumberChange(row, field, event = {}, interaction = null) {
  if (interaction && !designImportCanEdit(interaction)) return
  const value = numberValue(event?.detail?.value, 0)
  const camelKey = {
    qty: 'quantity',
    outer_diameter: 'outerDiameter',
    inner_diameter: 'innerDiameter',
    unit_weight: 'unitWeight'
  }[field] || field
  designImportSteelSetAlias(row, field, camelKey, Math.max(0, value))
  if (field === 'qty' && interaction) {
    updateDesignImportTotalQuantity(interaction)
    syncDesignImportQuantityErrors(interaction)
  }
  persistDesignImportPreviewRow(interaction, row)
  designImportRecalculateSteelRow(row, interaction)
}
function handleDesignImportSteelShapeChange(row, event = {}, interaction = null) {
  if (interaction && !designImportCanEdit(interaction)) return
  const value = DESIGN_IMPORT_STEEL_SHAPES[Number(event?.detail?.value || 0)] || '方料'
  designImportSteelSetAlias(row, 'material_shape', 'materialShape', value)
  designImportSteelSetAlias(row, 'material_type', 'materialType', value)
  if (value === '方料') {
    designImportSteelClearAlias(row, 'outer_diameter', 'outerDiameter')
    designImportSteelClearAlias(row, 'inner_diameter', 'innerDiameter')
  } else {
    designImportSteelClearAlias(row, 'length', 'length')
    designImportSteelClearAlias(row, 'width', 'width')
    if (value === '圆料') designImportSteelClearAlias(row, 'inner_diameter', 'innerDiameter')
  }
  persistDesignImportPreviewRow(interaction, row)
  designImportRecalculateSteelRow(row, interaction)
}
function handleDesignImportSteelHeatTreatmentChange(row, event = {}, interaction = null) {
  if (interaction && !designImportCanEdit(interaction)) return
  const value = DESIGN_IMPORT_HEAT_TREATMENTS[Number(event?.detail?.value || 0)] || ''
  designImportSteelSetAlias(row, 'heat_treatment', 'heatTreatment', value)
  persistDesignImportPreviewRow(interaction, row)
}
function handleDesignImportSteelAgingChange(row, event = {}, interaction = null) {
  if (interaction && !designImportCanEdit(interaction)) return
  const value = DESIGN_IMPORT_AGING_TREATMENTS[Number(event?.detail?.value || 1)] || '否'
  designImportSteelSetAlias(row, 'post_treatment', 'postTreatment', value)
  persistDesignImportPreviewRow(interaction, row)
  designImportRequestSteelReprice(row, interaction)
}
function handleDesignImportSteelBrandChange(row, event = {}, interaction = null) {
  if (interaction && !designImportCanEdit(interaction)) return
  const value = DESIGN_IMPORT_STEEL_BRANDS[Number(event?.detail?.value || 0)] || ''
  designImportSteelSetAlias(row, 'brand', 'brand', value)
  persistDesignImportPreviewRow(interaction, row)
}
function handleDesignImportSteelTextChange(row, field, event = {}, interaction = null) {
  if (interaction && !designImportCanEdit(interaction)) return
  const value = firstText(event?.detail?.value)
  const camelKey = field === 'heat_treatment' ? 'heatTreatment' : field
  designImportSteelSetAlias(row, field, camelKey, value)
  persistDesignImportPreviewRow(interaction, row)
}
function designImportSteelDimensionText(value) {
  const number = numberValue(value, 0)
  return number.toFixed(4).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '') || '0'
}
function designImportRecalculateSteelPricing(row) {
  const unitPrice = numberValue(designImportRowValue(row, 'material_unit_price', 'materialUnitPrice', 'unit_price', 'unitPrice'), NaN)
  const unitWeight = numberValue(designImportRowValue(row, 'unit_weight', 'unitWeight'), NaN)
  const quantity = numberValue(designImportRowValue(row, 'qty', 'quantity'), 0)
  const amount = Number.isFinite(unitPrice) && Number.isFinite(unitWeight) ? Number((unitPrice * unitWeight * quantity).toFixed(2)) : null
  designImportSteelSetAlias(row, 'material_amount', 'materialAmount', amount)
  designImportSteelSetAlias(row, 'total_price', 'totalPrice', amount)
}
function designImportClearSteelPricing(row) {
  DESIGN_IMPORT_STEEL_PRICE_FIELDS.forEach((key) => { row[key] = null })
}
function designImportRecalculateSteelRow(row, interaction = null) {
  const shape = designImportSteelShape(row)
  const height = numberValue(designImportRowValue(row, 'height'), 0)
  const density = numberValue(designImportRowValue(row, 'density'), 0)
  let volume = 0
  if (shape === '方料') {
    volume = numberValue(designImportRowValue(row, 'length'), 0) * numberValue(designImportRowValue(row, 'width'), 0) * height
    designImportSteelSetAlias(row, 'spec_raw', 'specRaw', `${designImportSteelDimensionText(designImportRowValue(row, 'length'))}L*${designImportSteelDimensionText(designImportRowValue(row, 'width'))}W*${designImportSteelDimensionText(height)}T`)
  } else if (shape === '圆料') {
    const outer = numberValue(designImportRowValue(row, 'outer_diameter', 'outerDiameter'), 0)
    volume = Math.PI * Math.pow(outer / 2, 2) * height
    designImportSteelSetAlias(row, 'spec_raw', 'specRaw', `Φ${designImportSteelDimensionText(outer)}*${designImportSteelDimensionText(height)}`)
  } else {
    const outer = numberValue(designImportRowValue(row, 'outer_diameter', 'outerDiameter'), 0)
    const inner = numberValue(designImportRowValue(row, 'inner_diameter', 'innerDiameter'), 0)
    volume = Math.PI * (Math.pow(outer / 2, 2) - Math.pow(inner / 2, 2)) * height
    designImportSteelSetAlias(row, 'spec_raw', 'specRaw', `Φ${designImportSteelDimensionText(outer)}*${designImportSteelDimensionText(inner)}*${designImportSteelDimensionText(height)}`)
  }
  const unitWeight = Math.max(0, volume * density / 1_000_000)
  designImportSteelSetAlias(row, 'unit_weight', 'unitWeight', Number(unitWeight.toFixed(4)))
  row.weight = Number((unitWeight * numberValue(designImportRowValue(row, 'qty', 'quantity'), 0)).toFixed(4))
  syncDrawingMatchFlags(row, designImportSheetType(interaction) || 'steel')
  designImportRecalculateSteelPricing(row)
  designImportRequestSteelReprice(row, interaction)
}
function designImportRequestSteelReprice(row, interaction = null) {
  if (!row) return
  designImportClearSteelPricing(row)
  const aging = firstText(designImportRowValue(row, 'post_treatment', 'postTreatment'), '否')
  if (!DESIGN_IMPORT_AGING_TREATMENTS.includes(aging)) designImportSteelSetAlias(row, 'post_treatment', 'postTreatment', '否')
  row.calculation_process = '正在按ERP价格重新核算...'
  row.calculationProcess = row.calculation_process
  const token = (designImportSteelRepriceTokens.get(row) || 0) + 1
  designImportSteelRepriceTokens.set(row, token)
  row._steel_price_loading = true
  const targetInteraction = interaction || activeDesignImportInteraction.value
  const values = designImportRawValues(targetInteraction)
  const authority = extractDesignUploadAuthority(values)
  const sheetType = isStockPrepareSheetType(designImportSheetType(targetInteraction)) ? 'stock_prepare' : 'steel'
  void designUploadApi.reprice({
    sheetType,
    moldCode: sheetType === 'stock_prepare' ? null : firstText(authority.moldNo, values.moldCode, values.mold_code, values.moldNo, values.mold_no),
    previewRows: [{ ...row, _steel_price_loading: undefined }]
  }).then((response) => {
    if (designImportSteelRepriceTokens.get(row) !== token) return
    if (response.code !== API_CODE_SUCCESS) {
      row.calculation_process = '核价失败，请重新选择时效处理或修改尺寸后重试'
      row.calculationProcess = row.calculation_process
      toast.showErrorToast(response.message || '钢料核价失败，请稍后重试')
      return
    }
    const data = response.data && typeof response.data === 'object' ? response.data : {}
    const directPreviewRows = data.previewRows || data.preview_rows
    const repriceResult = designUploadRepriceResult(response)
    const pricedRow = repriceResult.row || (Array.isArray(directPreviewRows) ? directPreviewRows[0] : null)
    if (pricedRow) Object.assign(row, pricedRow)
    invalidateDesignImportPreviewCache(targetInteraction)
    const warnings = repriceResult.warnings
    if (warnings.length) toast.showToast(warnings.join('；'))
  }).finally(() => {
    if (designImportSteelRepriceTokens.get(row) === token) row._steel_price_loading = false
    invalidateDesignImportPreviewCache(targetInteraction)
  })
}
function buildDesignImportPreviewMap(state = {}) {
  const map = new Map()
  const add = (source) => {
    const preview = normalizeDesignImportPreview(source)
    if (!preview) return
    const keys = [preview.id, preview.idempotencyKey].filter(Boolean)
    keys.forEach((key) => map.set(key, preview))
  }
  add(state.procurement_design_import || state.procurementDesignImport)
  normalizeList(state.events || state.eventLog || state.event_log).forEach((event) => {
    const type = firstText(event.type, event.eventType, event.event_type)
    if (type === 'workflow.procurement.design_import_parsed' || type === 'workflow.procurement.design_imported') add(event.payload || event.data)
  })
  return map
}
function firstNonEmptyDesignImportList(...values) {
  const lists = values
    .map((value) => normalizeList(value))
    .filter((list) => list.length)
    .filter((list, index, all) => all.indexOf(list) === index)
  if (!lists.length) return []
  if (lists.length === 1) return lists[0]
  return mergeDesignUploadPreviewRows(...lists)
}
function normalizeDesignImportPreview(source) {
  const data = record(source)
  const parseResult = record(data.parseResult || data.parse_result)
  const authority = extractDesignUploadAuthority(data)
  const hasOwnField = (value, keys) => keys.some((key) => Object.prototype.hasOwnProperty.call(value, key))
  const hasImportMode = hasOwnField(data, ['importMode', 'import_mode']) || hasOwnField(parseResult, ['importMode', 'import_mode'])
  const hasDesignOrderType = hasOwnField(data, ['designOrderType', 'design_order_type']) || hasOwnField(parseResult, ['designOrderType', 'design_order_type'])
  const hasDesignOrderSubType = hasOwnField(data, ['designOrderSubType', 'design_order_sub_type']) || hasOwnField(parseResult, ['designOrderSubType', 'design_order_sub_type'])
  const hasChangeType = hasOwnField(data, ['changeType', 'change_type']) || hasOwnField(parseResult, ['changeType', 'change_type'])
  const hasChangeSubType = hasOwnField(data, ['changeSubType', 'change_sub_type']) || hasOwnField(parseResult, ['changeSubType', 'change_sub_type'])
  const hasChangeReason = hasOwnField(data, ['changeReason', 'change_reason', 'reason']) || hasOwnField(parseResult, ['changeReason', 'change_reason', 'reason'])
  const rows = firstNonEmptyDesignImportList(
    data.previewRows,
    data.preview_rows,
    parseResult.previewRows,
    parseResult.preview_rows,
    data.rows,
    data.items,
    data.details,
    parseResult.rows,
    parseResult.items,
    parseResult.details,
    findArrayDeep(data, ['previewRows', 'preview_rows', 'rows', 'items', 'details', 'materials']),
    findArrayDeep(parseResult, ['previewRows', 'preview_rows', 'rows', 'items', 'details', 'materials'])
  )
  const key = firstText(data.idempotencyKey, data.idempotency_key, parseResult.idempotencyKey, parseResult.idempotency_key)
  const uploadSessionId = extractDesignUploadSessionId({ ...data, parseResult })
  const sheetType = firstText(data.sheetType, data.sheet_type, parseResult.sheetType, parseResult.sheet_type)
  const drawingProcessing = isStockPrepareSheetType(sheetType)
    ? false
    : designUploadDrawingProcessing({ ...data, parseResult })
  if (!key && !rows.length && !firstText(data.fileName, data.file_name, parseResult.fileName, parseResult.file_name)) return null
  return {
    id: key || uploadSessionId || firstText(data.id, data.parseSessionId, data.parse_session_id, data.fileName, data.file_name),
    idempotencyKey: key,
    uploadSessionId,
    sessionId: uploadSessionId,
    fileName: firstText(data.displayFileName, data.display_file_name, data.originalFilename, data.original_filename, data.fileName, data.file_name, parseResult.displayFileName, parseResult.display_file_name, parseResult.originalFilename, parseResult.original_filename, parseResult.fileName, parseResult.file_name),
    sheetType,
    moldCode: firstText(authority.moldNo, data.moldCode, data.mold_code, parseResult.moldCode, parseResult.mold_code),
    ...(hasImportMode ? { importMode: firstText(data.importMode, data.import_mode, parseResult.importMode, parseResult.import_mode) } : {}),
    projectId: authority.projectId,
    projectNo: authority.projectNo,
    moldId: authority.moldId,
    moldNo: authority.moldNo,
    totalQuantity: firstText(data.totalQuantity, data.total_quantity, parseResult.totalQuantity, parseResult.total_quantity),
    statusLabel: firstText(data.statusLabel, data.status_label, data.importStatus, data.import_status, data.status, 'parsed'),
    drawingProcessing,
    drawingProcessingStatus: isStockPrepareSheetType(sheetType)
      ? 'completed'
      : firstText(data.drawingProcessingStatus, data.drawing_processing_status, parseResult.drawingProcessingStatus, parseResult.drawing_processing_status, drawingProcessing ? 'processing' : 'completed'),
    drawingProcessingMessage: isStockPrepareSheetType(sheetType)
      ? ''
      : firstText(data.drawingProcessingMessage, data.drawing_processing_message, parseResult.drawingProcessingMessage, parseResult.drawing_processing_message),
    duplicateUpload: Boolean(data.duplicateUpload ?? data.duplicate_upload ?? parseResult.duplicateUpload ?? parseResult.duplicate_upload),
    duplicateRequestNo: firstText(data.duplicateRequestNo, data.duplicate_request_no, parseResult.duplicateRequestNo, parseResult.duplicate_request_no),
    ...(hasDesignOrderType ? { designOrderType: firstText(data.designOrderType, data.design_order_type, parseResult.designOrderType, parseResult.design_order_type) } : {}),
    ...(hasDesignOrderSubType ? { designOrderSubType: firstText(data.designOrderSubType, data.design_order_sub_type, parseResult.designOrderSubType, parseResult.design_order_sub_type) } : {}),
    ...(hasChangeType ? { changeType: firstText(data.changeType, data.change_type, parseResult.changeType, parseResult.change_type) } : {}),
    ...(hasChangeSubType ? { changeSubType: firstText(data.changeSubType, data.change_sub_type, parseResult.changeSubType, parseResult.change_sub_type) } : {}),
    ...(hasChangeReason ? { changeReason: firstText(data.changeReason, data.change_reason, data.reason, parseResult.changeReason, parseResult.change_reason, parseResult.reason) } : {}),
    launchConfig: data.launchConfig || data.launch_config || parseResult.launchConfig || parseResult.launch_config,
    launchConfigs: data.launchConfigs || data.launch_configs || parseResult.launchConfigs || parseResult.launch_configs,
    previewRows: rows,
    techRequirements: data.techRequirements || data.tech_requirements || parseResult.techRequirements || parseResult.tech_requirements || rows[0]?.techRequirements || rows[0]?.tech_requirements,
    toleranceRows: data.toleranceRows || data.tolerance_rows || parseResult.toleranceRows || parseResult.tolerance_rows,
    errors: normalizeList(data.errors || parseResult.errors),
    warnings: normalizeList(data.warnings || parseResult.warnings),
    missingItems: normalizeList(data.missingItems || data.missing_items || parseResult.missingItems || parseResult.missing_items)
  }
}
function previewFromDesignImportWidget(widgets, interaction) {
  const widget = normalizeList(widgets).find((item) => firstText(item.type) === 'procurement.design_import.parse')
  if (!widget) return null
  const widgetData = record(widget.data || widget.payload || widget.result)
  const sections = normalizeList(widget.sections).length
    ? normalizeList(widget.sections)
    : normalizeList(widgetData.sections)
  const section = sections[0] || {}
  const rows = firstNonEmptyDesignImportList(
    section.rows,
    section.items,
    section.data,
    widget.previewRows,
    widget.preview_rows,
    widget.rows,
    widget.items,
    widget.details,
    widgetData.previewRows,
    widgetData.preview_rows,
    widgetData.rows,
    widgetData.items,
    widgetData.details,
    findArrayDeep(widget, ['previewRows', 'preview_rows', 'rows', 'items', 'details', 'materials'])
  )
  return {
    id: designImportInteractionKey(interaction),
    idempotencyKey: designImportInteractionKey(interaction),
    fileName: firstText(widget.title).replace(/^设计文件解析：/, ''),
    sheetType: '',
    moldCode: '',
    totalQuantity: '',
    statusLabel: firstText(normalizeList(widget.badges)[0], 'parsed'),
    previewRows: rows,
    techRequirements: widget.techRequirements || widget.tech_requirements || widgetData.techRequirements || widgetData.tech_requirements,
    toleranceRows: widget.toleranceRows || widget.tolerance_rows || widgetData.toleranceRows || widgetData.tolerance_rows,
    errors: [],
    warnings: [],
    missingItems: []
  }
}
function designImportTitle(interaction) { return firstText(interaction?.title, '提交设计审批') }
function designImportFileName(interaction) {
  const values = designImportValues(interaction)
  const direct = firstText(values.fileName, values.file_name, values.originalFilename, values.original_filename, values.displayFileName, values.display_file_name, values.originalFileName, values.original_file_name, values.uploadFileName, values.upload_file_name)
  const nested = direct
    || findFirstDeep(values, ['fileName', 'file_name', 'originalFileName', 'original_file_name', 'uploadFileName', 'upload_file_name', 'name'])
    || findFirstDeep(interaction, ['fileName', 'file_name', 'originalFileName', 'original_file_name', 'uploadFileName', 'upload_file_name', 'name'])
  const fromContent = firstText(interaction?.__messageContent).match(/设计文件\s+(.+?)\s+已解析/)
  return displayValue(firstText(direct, nested, fromContent?.[1]), '设计上传文件')
}
function designImportSubtitle(interaction) {
  const values = designImportValues(interaction)
  const type = designImportSheetTypeLabel(interaction)
  const previewRows = designImportPreviewRows(interaction)
  const count = firstText(values.lineCount, values.line_count, values.previewRowCount, values.preview_row_count, values.totalRows, values.total_rows, previewRows.length || '')
  const directMold = isStockPrepareSheetType(designImportSheetType(interaction))
    ? ''
    : firstText(values.moldCode, values.mold_code, values.moldNo, values.mold_no)
  const mold = isStockPrepareSheetType(designImportSheetType(interaction))
    ? ''
    : (directMold
      || findFirstDeep(values, ['moldCode', 'mold_code', 'moldNo', 'mold_no'])
      || findFirstDeep(interaction, ['moldCode', 'mold_code', 'moldNo', 'mold_no']))
  return [type, count ? `${count} 条明细` : '', mold ? `模号 ${mold}` : ''].filter(Boolean).join(' · ')
}
function designImportPreviewKey(interaction) {
  const explicit = designImportInteractionKey(interaction)
  if (explicit) return explicit
  if (interaction && typeof interaction === 'object') {
    const cached = designImportPreviewObjectKeys.get(interaction)
    if (cached) return cached
    const generated = `design-preview-${++designImportPreviewObjectKeySeed}`
    designImportPreviewObjectKeys.set(interaction, generated)
    return generated
  }
  return firstText(designImportFileName(interaction), 'design-preview')
}
function isDesignImportPreviewOpen(interaction) { return Boolean(expandedDesignImportPreviews.value[designImportPreviewKey(interaction)]) }
function toggleDesignImportPreview(interaction) {
  const key = designImportPreviewKey(interaction)
  const opening = !expandedDesignImportPreviews.value[key]
  expandedDesignImportPreviews.value = { ...expandedDesignImportPreviews.value, [key]: opening }
  if (opening && !designImportPreviewPages.value[key]) {
    designImportPreviewPages.value = { ...designImportPreviewPages.value, [key]: 1 }
  }
}

const DESIGN_IMPORT_PREVIEW_PAGE_SIZE = 5
function designImportPreviewPageCount(interaction) {
  return Math.max(1, Math.ceil(designImportPreviewRows(interaction).length / DESIGN_IMPORT_PREVIEW_PAGE_SIZE))
}
function designImportPreviewCurrentPage(interaction) {
  const key = designImportPreviewKey(interaction)
  const count = designImportPreviewPageCount(interaction)
  const page = Number(designImportPreviewPages.value[key]) || 1
  return Math.min(Math.max(page, 1), count)
}
function designImportPreviewPageLabel(interaction) {
  const count = designImportPreviewPageCount(interaction)
  if (count <= 1) return ''
  return `${designImportPreviewCurrentPage(interaction)}/${count}`
}
function changeDesignImportPreviewPage(interaction, offset) {
  const key = designImportPreviewKey(interaction)
  const nextPage = designImportPreviewCurrentPage(interaction) + Number(offset || 0)
  const count = designImportPreviewPageCount(interaction)
  designImportPreviewPages.value = {
    ...designImportPreviewPages.value,
    [key]: Math.min(Math.max(nextPage, 1), count)
  }
}
function designImportPreviewPageStart(interaction) {
  return (designImportPreviewCurrentPage(interaction) - 1) * DESIGN_IMPORT_PREVIEW_PAGE_SIZE
}
function designImportPreviewRowsForDisplay(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  const page = designImportPreviewCurrentPage(interaction)
  if (!cache) return []
  if (cache.pageRows.has(page)) return cache.pageRows.get(page)
  const start = (page - 1) * DESIGN_IMPORT_PREVIEW_PAGE_SIZE
  const rows = cache.rows.slice(start, start + DESIGN_IMPORT_PREVIEW_PAGE_SIZE)
  cache.pageRows.set(page, rows)
  return rows
}
function designImportPreviewDisplayRows(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  const page = designImportPreviewCurrentPage(interaction)
  if (!cache) return []
  if (cache.displayRows.has(page)) return cache.displayRows.get(page)
  const start = (page - 1) * DESIGN_IMPORT_PREVIEW_PAGE_SIZE
  const rows = designImportPreviewRowsForDisplay(interaction)
    .map((row, index) => designImportPreviewRow(row, interaction, start + index))
  cache.displayRows.set(page, rows)
  return rows
}

const DESIGN_IMPORT_HARDWARE_COLUMNS = [
  { key: 'rowIndex', label: 'NO.' },
  { key: 'item_code_full', label: '编码' },
  { key: 'item_name', label: '名称' },
  { key: 'spec_raw', label: '规格' },
  { key: 'brand', label: '品牌' },
  { key: 'outer_diameter', label: '外直径(∅)' },
  { key: 'inner_diameter', label: '内直径(∅)' },
  { key: 'length', label: '长(L)' },
  { key: 'width', label: '宽(W)' },
  { key: 'height', label: '厚(T)' },
  { key: 'material_type', label: '类型' },
  { key: 'paint_required', label: '喷漆要求' },
  { key: 'qty', label: '请购数量' },
  { key: 'drawing_flag', label: '预览' },
  { key: 'material_mark', label: '材质' },
  { key: 'effective_approved_unit_price', label: '有效已审批价' },
  { key: 'accounting_unit_price', label: '核算单价' },
  { key: 'accounting_amount', label: '核算金额' },
  { key: 'total_price', label: '总价' },
  { key: 'calculation_process', label: '计算过程' },
  { key: 'remark', label: '备注' }
]
const DESIGN_IMPORT_STEEL_COLUMNS = [
  { key: 'rowIndex', label: 'NO.' },
  { key: 'item_code_full', label: '编码' },
  { key: 'item_name', label: '名称' },
  { key: 'material_mark', label: '材质' },
  { key: 'spec_raw', label: '规格' },
  { key: 'brand', label: '品牌' },
  { key: 'outer_diameter', label: '外直径(∅)' },
  { key: 'inner_diameter', label: '内直径(∅)' },
  { key: 'length', label: '长(L)' },
  { key: 'width', label: '宽(W)' },
  { key: 'height', label: '厚(T)' },
  { key: 'material_type', label: '材料类型' },
  { key: 'qty', label: '请购数量' },
  { key: 'unit', label: '单位' },
  { key: 'milling_surface', label: '铣面' },
  { key: 'grinding', label: '研磨' },
  { key: 'chamfer_c', label: '倒角C' },
  { key: 'heat_treatment', label: '热处理' },
  { key: 'hardness', label: '硬度' },
  { key: 'density', label: '密度' },
  { key: 'unit_weight', label: '单件毛重' },
  { key: 'weight', label: '重量' },
  { key: 'post_treatment', label: '时效处理' },
  { key: 'angle_degree', label: '角度' },
  { key: 'deep_cooling', label: '深冷' },
  { key: 'unit_price', label: '材料单价' },
  { key: 'material_amount', label: '材料金额' },
  { key: 'process_unit_price', label: '工艺单价' },
  { key: 'process_amount', label: '工艺金额' },
  { key: 'total_price', label: '总金额' },
  { key: 'calculation_process', label: '计算过程' },
  { key: 'processing_technology', label: '加工工艺' },
  { key: 'tolerance_tier', label: '公差档位' },
  { key: 'length_allowed_range', label: '长度允许范围' },
  { key: 'width_allowed_range', label: '宽度允许范围' },
  { key: 'thickness_allowed_range', label: '厚度允许范围' },
  { key: 'diagonal_tolerance', label: '对角公差' },
  { key: 'remark', label: '备注' },
  { key: 'scrap_match_summary', label: '闲置料匹配' }
]
const DESIGN_IMPORT_STEEL_ALWAYS_VISIBLE_COLUMNS = new Set([
  'rowIndex',
  'item_code_full',
  'item_name',
  'material_mark',
  'spec_raw',
  'brand',
  'material_type',
  'outer_diameter',
  'inner_diameter',
  'length',
  'width',
  'height',
  'qty',
  'unit',
  'milling_surface',
  'grinding',
  'chamfer_c',
  'heat_treatment',
  'post_treatment',
  'hardness',
  'density',
  'unit_weight',
  'weight',
  'angle_degree',
  'deep_cooling',
  'unit_price',
  'material_amount',
  'process_unit_price',
  'process_amount',
  'total_price',
  'processing_technology',
  'tolerance_tier',
  'length_allowed_range',
  'width_allowed_range',
  'thickness_allowed_range',
  'diagonal_tolerance',
  'calculation_process',
  'remark'
])
const DESIGN_IMPORT_WORKBENCH_COLUMN_WIDTHS = {
  item_code_full: 180,
  item_name: 150,
  material_mark: 120,
  spec_raw: 220,
  qty: 105,
  idle_quantity: 105,
  purchase_quantity: 105,
  drawing_flag: 100
}
const DESIGN_IMPORT_INTERNAL_COLUMNS = [
  'rowIndex', 'row_index', 'id', 'drawing_id', 'drawingId', 'drawing_pdf', 'drawingPdf',
  'drawing_file_path', 'drawingFilePath', 'drawing_preview_url', 'drawingPreviewUrl',
  'drawing_download_url', 'drawingDownloadUrl', 'drawing_match', 'drawingMatch',
  'drawing_category', 'drawingCategory', 'drawing_source', 'drawingSource',
  'drawing_file_name', 'drawingFileName', 'attached_part_code', 'attachedPartCode',
  'tech_requirements', 'techRequirements', 'technical_requirements', 'technicalRequirements',
  'displayValues', 'display_values', 'values', 'errors', 'warnings'
]

function normalizeDesignImportSheetType(value) {
  const text = firstText(value).toLowerCase()
  if (['stock_prepare', 'stock-prepare', '备料', '备料清单'].includes(text)) return 'stock_prepare'
  if (['steel', '钢料', 'steel_plate'].includes(text)) return 'steel'
  if (['mold_repair', '修改图纸'].includes(text)) return 'mold_repair'
  return text ? 'hardware' : ''
}
function isStockPrepareSheetType(value = '') {
  return normalizeDesignImportSheetType(value) === 'stock_prepare'
}
function isSteelLikeSheetType(value = '') {
  return ['steel', 'stock_prepare'].includes(normalizeDesignImportSheetType(value))
}
function designImportRowSource(row = {}) {
  return row && typeof row === 'object' && !Array.isArray(row) ? row : {}
}
function designImportRowValue(row = {}, ...keys) {
  return designUploadPreviewRowValue(designImportRowSource(row), ...keys)
}
function designImportPreviewSourceRowIndex(rows = [], row = {}) {
  const rawRow = designImportRawRow(row)
  const directIndex = rows.indexOf(rawRow)
  if (directIndex >= 0) return directIndex
  const sourceIndex = Number(row?.__sourceIndex)
  if (Number.isInteger(sourceIndex) && sourceIndex >= 0 && sourceIndex < rows.length) return sourceIndex
  const rowNumber = firstText(designImportRowValue(row, 'rowIndex', 'row_index', 'rowNo', 'row_no', 'seq', '序号', 'NO.', 'NO'))
  const itemCode = firstText(designImportRowValue(row, 'item_code_full', 'itemCodeFull', 'item_code', 'itemCode', 'material_no', 'materialNo', 'part_no', 'partNo', 'code', '编号', '编码', '料号'))
  return rows.findIndex((candidate) => {
    const candidateNumber = firstText(designImportRowValue(candidate, 'rowIndex', 'row_index', 'rowNo', 'row_no', 'seq', '序号', 'NO.', 'NO'))
    const candidateCode = firstText(designImportRowValue(candidate, 'item_code_full', 'itemCodeFull', 'item_code', 'itemCode', 'material_no', 'materialNo', 'part_no', 'partNo', 'code', '编号', '编码', '料号'))
    if (rowNumber && candidateNumber === rowNumber) return !itemCode || !candidateCode || candidateCode === itemCode
    return Boolean(itemCode && candidateCode && candidateCode === itemCode)
  })
}
function designImportRawRow(row = {}) { return record(row.__raw || row.raw || row) }
function designImportDrawingReference(row = {}) {
  const raw = designImportRawRow(row)
  const value = raw._drawing_preview_reference ?? raw.drawingPreviewReference ?? raw.drawing_preview_reference
  if (typeof value !== 'string') return record(value)
  try {
    return record(JSON.parse(value))
  } catch (error) {
    return {}
  }
}
function designImportDrawingResourceId(row = {}) {
  const raw = designImportRawRow(row)
  const reference = designImportDrawingReference(raw)
  const data = record(reference.data)
  return firstText(
    data.resourceId,
    data.resource_id,
    reference.resourceId,
    reference.resource_id,
    raw.drawingResourceId,
    raw.drawing_resource_id
  )
}
function buildDesignImportFileUrl(path) {
  const text = firstText(path)
  if (!text || text.startsWith('\\\\')) return ''
  return resolveDrawingFileUrl(text)
}
function designImportDrawingRequestPath(row = {}) {
  const raw = designImportRawRow(row)
  const previewUrl = designImportRowValue(raw, 'drawing_preview_url', 'drawingPreviewUrl')
  if (previewUrl) return previewUrl
  const downloadUrl = designImportRowValue(raw, 'drawing_download_url', 'drawingDownloadUrl', 'download_url', 'downloadUrl')
  if (downloadUrl) return downloadUrl
  const resourceId = designImportDrawingResourceId(raw)
  if (resourceId) return `/purchase/drawing/resource/${encodeURIComponent(resourceId)}/preview`
  const drawingId = designImportRowValue(raw, 'drawing_id', 'drawingId')
  if (drawingId) return `/entrust/drawing/preview-file/${encodeURIComponent(drawingId)}`
  return ''
}
function designImportDrawingDownloadPath(row = {}) {
  const raw = designImportRawRow(row)
  const downloadUrl = designImportRowValue(raw, 'drawing_download_url', 'drawingDownloadUrl', 'download_url', 'downloadUrl')
  if (downloadUrl) return downloadUrl
  const resourceId = designImportDrawingResourceId(raw)
  if (resourceId) return `/purchase/drawing/resource/${encodeURIComponent(resourceId)}/download`
  const drawingId = designImportRowValue(raw, 'drawing_id', 'drawingId')
  if (drawingId) return `/entrust/drawing/download/${encodeURIComponent(drawingId)}`
  return ''
}
function designImportDrawingFileName(row = {}) {
  const raw = designImportRawRow(row)
  const reference = designImportDrawingReference(raw)
  const data = record(reference.data)
  return firstText(
    designImportRowValue(raw, 'drawing_file_name', 'drawingFileName'),
    data.fileName,
    data.file_name,
    reference.fileName,
    reference.file_name,
    `drawing-${designImportDrawingResourceId(raw) || Date.now()}`
  )
}
function designImportDrawingIsImage(row = {}, requestPath = '') {
  const raw = designImportRawRow(row)
  const reference = designImportDrawingReference(raw)
  const data = record(reference.data)
  const candidates = [
    requestPath,
    designImportRowValue(raw, 'drawing_file_name', 'drawingFileName'),
    designImportRowValue(raw, 'drawing_file_path', 'drawingFilePath'),
    designImportRowValue(raw, 'drawing_pdf', 'drawingPdf'),
    designImportRowValue(raw, 'drawing_preview_url', 'drawingPreviewUrl'),
    data.fileName,
    data.file_name,
    reference.fileName,
    reference.file_name
  ]
  if (firstText(data.previewKind, reference.previewKind).toLowerCase() === 'image') return true
  return candidates.some((item) => /\.(png|jpe?g|gif|bmp|webp)(?:[?#].*)?$/i.test(firstText(item)))
}
function designImportCanPreviewDrawing(row = {}) {
  return Boolean(firstText(row.drawing_flag).includes('有图') && buildDesignImportFileUrl(designImportDrawingRequestPath(row)))
}
function downloadDesignImportDrawing(url) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return downloadDrawingFileCompat(url, {
    header: token ? { Authorization: `Bearer ${token}` } : {},
  })
}
async function downloadDesignImportOriginalDrawing(row = {}) {
  const requestPath = designImportDrawingDownloadPath(row)
  const url = buildDesignImportFileUrl(requestPath)
  if (!url) {
    toast.showToast('当前图纸缺少可下载地址')
    return
  }
  const fileName = designImportDrawingFileName(row)
  uni.showLoading({ title: '下载原图', mask: true })
  try {
    // #ifdef H5
    const blob = await fetchDrawingBlob(url)
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000)
    uni.hideLoading()
    toast.showSuccessToast('原图开始下载')
    return
    // #endif

    // #ifndef H5
    const res = await downloadDesignImportDrawing(url)
    if (Number(res.statusCode || 0) !== API_CODE_SUCCESS) throw new Error(`图纸下载失败 (${res.statusCode || '-'})`)
    const filePath = res.tempFilePath || res.filePath
    if (!filePath) throw new Error('图纸下载失败')
    const saved = await persistDownloadedFile({ tempFilePath: filePath, fileName })
    uni.hideLoading()
    await notifyPersistedDownload(saved, fileName)
    try {
      await openPersistedDownload(saved)
    } catch (openError) {
      toast.showToast('图纸已保存，请使用对应软件打开')
    }
    // #endif
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸下载失败')
  }
}
async function previewDesignImportDrawing(row = {}, column = {}) {
  if (column.key !== 'drawing_flag' || !firstText(row.drawing_flag).includes('有图')) return
  const requestPath = designImportDrawingRequestPath(row)
  const url = buildDesignImportFileUrl(requestPath)
  if (!url) {
    toast.showToast('当前图纸缺少可预览地址')
    return
  }
  const downloadPath = designImportDrawingDownloadPath(row)
  await previewDrawingFile(url, {
    isImageByUrl: () => designImportDrawingIsImage(row, requestPath),
    fileName: designImportDrawingFileName(row),
    allowCadPreview: false,
    onDownload: downloadPath ? () => downloadDesignImportOriginalDrawing(row) : null,
  })
}
function inferDesignImportSheetTypeFromRows(rows = []) {
  const sourceRows = Array.isArray(rows) ? rows.filter((row) => row && typeof row === 'object') : []
  for (const row of sourceRows) {
    const explicit = firstText(designImportRowValue(row, 'sheetType', 'sheet_type', 'sheetTypeLabel', 'sheet_type_label'))
    if (explicit) return normalizeDesignImportSheetType(explicit)
  }
  const categoryValues = sourceRows.flatMap((row) => [
    designImportRowValue(row, 'material_category', 'materialCategory', 'material_category_label', 'materialCategoryLabel'),
    designImportRowValue(row, 'biz_type', 'bizType', 'business_type', 'businessType'),
  ])
  const categoryText = categoryValues.map((value) => firstText(value).toLowerCase()).join('|')
  if (/(钢料|钢材|钢板|steel|steel_plate)/i.test(categoryText)) return 'steel'
  if (/(五金|附图订购|标准件|hardware|hardware_standard)/i.test(categoryText)) return 'hardware'

  const hasHardwareMarker = sourceRows.some((row) => {
    const materialType = firstText(designImportRowValue(row, 'material_type', 'materialType', 'hardware_type', 'hardwareType', 'type', 'drawing_part_category', 'drawingPartCategory'))
    const hasDrawing = ['drawing_flag', 'drawingFlag', 'drawing_id', 'drawingId', 'drawing_source', 'drawingSource', 'drawing_file_name', 'drawingFileName'].some((key) => firstText(designImportRowValue(row, key)))
    return /附图订购|标准件|五金|hardware/i.test(materialType) || hasDrawing
  })
  if (hasHardwareMarker) return 'hardware'

  const steelOnlyFields = [
    'milling_surface', 'millingSurface', 'grinding', 'grinding_required', 'grindingRequired',
    'chamfer_c', 'chamferC', 'heat_treatment', 'heatTreatment', 'hardness', 'hardnessValue',
    'density', 'unit_weight', 'unitWeight', 'post_treatment', 'postTreatment',
    'angle_degree', 'angleDegree', 'deep_cooling', 'deepCooling', 'processing_technology',
    'processingTechnology', 'material_amount', 'materialAmount', 'process_unit_price',
    'processUnitPrice', 'process_amount', 'processAmount', 'tolerance_tier', 'toleranceTier',
    'length_allowed_range', 'lengthAllowedRange', 'width_allowed_range', 'widthAllowedRange',
    'thickness_allowed_range', 'thicknessAllowedRange', 'diagonal_tolerance', 'diagonalTolerance',
  ]
  const hasSteelFields = sourceRows.some((row) => steelOnlyFields.some((key) => firstText(designImportRowValue(row, key))))
  return hasSteelFields ? 'steel' : (sourceRows.length ? 'hardware' : '')
}
function designImportSheetType(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  if (cache && cache.sheetType !== null) return cache.sheetType
  const values = cache?.values || designImportValues(interaction)
  const explicit = firstText(values.sheetType, values.sheet_type, values.sheetTypeLabel, values.sheet_type_label)
  const nested = explicit || findFirstDeep(values, ['sheetType', 'sheet_type'])
  const type = normalizeDesignImportSheetType(nested) || inferDesignImportSheetTypeFromRows(cache?.rows || [])
  if (cache) cache.sheetType = type
  return type
}
function designImportDrawingText(row = {}) {
  const flag = firstText(designImportRowValue(row, 'drawing_flag', 'drawingFlag'))
  const hasDrawing = flag.includes('有图') || Boolean(firstText(
    designImportRowValue(row, 'drawing_id', 'drawingId'),
    designImportRowValue(row, 'drawing_preview_url', 'drawingPreviewUrl'),
    designImportRowValue(row, 'drawing_download_url', 'drawingDownloadUrl'),
    designImportRowValue(row, 'drawing_file_name', 'drawingFileName'),
    designImportDrawingResourceId(row),
    designImportDrawingRequestPath(row)
  ))
  if (hasDrawing) {
    return '有图'
  }
  return flag || '-'
}
function designImportAttachedOrderShape(row = {}) {
  const value = designImportRowValue(row, 'attached_order_material_shape', 'attachedOrderMaterialShape')
  if (value) return value
  const materialType = firstText(designImportRowValue(row, 'material_type', 'materialType'))
  const remark = firstText(designImportRowValue(row, 'remark', 'note', '备注'))
  return materialType.includes('附图订购') || remark.includes('附图订购') ? '未识别' : '-'
}
function designImportHardwareTypeValue(row = {}) {
  return designUploadPreviewHardwareTypeValue({
    ...designImportRawRow(row),
    ...designImportRowSource(row),
  })
}
function designImportFixedColumns(interaction) {
  return isSteelLikeSheetType(designImportSheetType(interaction)) ? DESIGN_IMPORT_STEEL_COLUMNS : DESIGN_IMPORT_HARDWARE_COLUMNS
}
function designImportPreviewColumnsForRow(row = {}) {
  const source = record(row.displayValues || row.display_values || row.values || row)
  const keys = Object.keys(source).filter((key) => !designImportHiddenColumn(key)).slice(0, 8)
  return keys.map((key) => ({ key, label: designImportColumnLabel(key) }))
}
function designImportSteelColumnHasValue(rows, column) {
  if (DESIGN_IMPORT_STEEL_ALWAYS_VISIBLE_COLUMNS.has(column.key)) return true
  return rows.some((row) => {
    const value = designImportRowValue(row, column.key)
    if (value === undefined || value === null || value === '') return false
    return !Array.isArray(value) || value.length > 0
  })
}
function designImportSteelIdleMatchText(row = {}) {
  const summary = firstText(
    designImportRowValue(row, 'scrap_match_summary', 'scrapMatchSummary', 'idleScrapResultLabel', 'idle_scrap_result_label'),
    designImportRowValue(row, 'scrap_decision_label', 'scrapDecisionLabel'),
  )
  if (summary) return summary
  const candidates = normalizeList(designImportRowValue(row, 'scrap_match_candidates', 'scrapMatchCandidates', 'idleMatchCandidates', 'idle_match_candidates'))
  return candidates.length ? `匹配到 ${candidates.length} 条闲置料` : '-'
}
function designImportPreviewColumns(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  if (!cache) return []
  if (cache.columns !== null) return cache.columns
  const sheetType = designImportSheetType(interaction)
  const stockPrepare = isStockPrepareSheetType(sheetType)
  const fullColumns = (isSteelLikeSheetType(sheetType)
    ? DESIGN_IMPORT_STEEL_COLUMNS.filter((column) => designImportSteelColumnHasValue(
      cache.rows,
      column,
    )).filter((column) => !stockPrepare || column.key !== 'scrap_match_summary')
    : DESIGN_IMPORT_HARDWARE_COLUMNS
  )
  const columns = [...fullColumns]
  const quantityIndex = columns.findIndex((column) => column.key === 'qty')
  const idleColumns = stockPrepare
    ? []
    : [{ key: 'idle_quantity', label: '闲置匹配' }, { key: 'purchase_quantity', label: '采购数量' }]
  const insertAt = quantityIndex >= 0 ? quantityIndex + 1 : columns.length
  cache.columns = [...columns.slice(0, insertAt), ...idleColumns, ...columns.slice(insertAt)]
  return cache.columns
}
function designImportColumnWidths(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  if (!cache) return [150]
  if (cache.columnWidths !== null) return cache.columnWidths
  const columns = designImportPreviewColumns(interaction)
  cache.columnWidths = (columns.length ? columns : [{ key: '' }]).map((column) => DESIGN_IMPORT_WORKBENCH_COLUMN_WIDTHS[column.key] || (column.key === 'calculation_process' ? 500 : 150))
  return cache.columnWidths
}
function designImportTableStyle(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  const widths = designImportColumnWidths(interaction)
  const style = `min-width:${Math.max(widths.reduce((total, width) => total + width, 0), 620)}rpx;`
  if (cache && cache.tableStyle === null) cache.tableStyle = style
  return cache?.tableStyle || style
}
function designImportRowStyle(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  const widths = designImportColumnWidths(interaction)
  const style = `grid-template-columns:${widths.map((width) => `${width}rpx`).join(' ')};`
  if (cache && cache.rowStyle === null) cache.rowStyle = style
  return cache?.rowStyle || style
}
const DESIGN_IMPORT_DEFAULT_TOLERANCE_ROWS = [
  { seq: 1, spec: '500(含)以下', length_tol: '+0.3~+0.6', thick_tol: '+0.3~+0.5', diag_tol: '0~0.5' },
  { seq: 2, spec: '500-800(含)', length_tol: '+0.3~+0.8', thick_tol: '+0.6~+0.9', diag_tol: '0~0.5' },
  { seq: 3, spec: '800以上', length_tol: '+0.3~+1.0', thick_tol: '+0.7~+1.0', diag_tol: '0~0.5' }
]
function designImportAllowedRange(nominal, tolerance) {
  const value = Number(nominal)
  const range = String(tolerance || '').match(/[+-]?\d+(?:\.\d+)?/g)?.slice(0, 2).map(Number)
  if (!Number.isFinite(value) || value <= 0 || !range || range.length < 2 || range.some((item) => !Number.isFinite(item))) return '-'
  const format = (item) => item.toFixed(4).replace(/\.?0+$/, '')
  return `${format(value + range[0])}～${format(value + range[1])}`
}
function designImportSteelTolerance(row = {}, interaction = null) {
  const empty = { tier: '-', lengthRange: '-', widthRange: '-', thicknessRange: '-', diagonalTolerance: '-' }
  const shape = materialShape(row, 'steel') || firstText(designImportRowValue(row, 'material_type', 'materialType'))
  if (shape !== '方料') return empty
  const length = Number(designImportRowValue(row, 'length'))
  const width = Number(designImportRowValue(row, 'width'))
  const height = Number(designImportRowValue(row, 'height', 'thickness'))
  if (![length, width].every((item) => Number.isFinite(item) && item > 0)) return empty
  const toleranceRows = normalizeList(interaction ? designImportTechRequirements(interaction).toleranceRows : [])
  const rules = toleranceRows.length ? toleranceRows : DESIGN_IMPORT_DEFAULT_TOLERANCE_ROWS
  const sequence = Math.max(length, width) <= 500 ? 1 : Math.max(length, width) <= 800 ? 2 : 3
  const rule = rules.find((item) => Number(item.seq) === sequence) || rules[sequence - 1]
  if (!rule) return empty
  const lengthTolerance = firstText(rule.length_tol, rule.lengthTol)
  const thicknessTolerance = firstText(rule.thick_tol, rule.thickTol)
  return {
    tier: firstText(rule.spec, '-'),
    lengthRange: designImportAllowedRange(length, lengthTolerance),
    widthRange: designImportAllowedRange(width, lengthTolerance),
    thicknessRange: designImportAllowedRange(height, thicknessTolerance),
    diagonalTolerance: firstText(rule.diag_tol, rule.diagTol, '-')
  }
}
function designImportPreviewRow(row = {}, interaction = null, index = 0) {
  const rawRow = designImportRawRow(row)
  const cache = designImportPreviewCacheEntry(interaction)
  if (cache && rawRow && typeof rawRow === 'object') {
    const cached = cache.normalizedRows.get(rawRow)
    if (cached) return cached
  }
  const isHardware = !interaction || designImportSheetType(interaction) === 'hardware'
  const tolerance = designImportSteelTolerance(row, interaction)
  const materialType = designImportRowValue(row, 'material_type', 'materialType', 'type')
  const rowNumber = designImportRowValue(row, 'rowIndex', 'row_index', 'seq', '序号')
  const idleQuantity = designImportRowValue(row, '_scrap_reserved_quantity', 'scrapReservedQuantity', 'scrap_reserved_quantity', 'usedQuantity', 'used_quantity')
  const purchaseQuantity = designImportRowValue(row, '_scrap_purchase_quantity_after_deduction', 'purchaseQuantityAfterDeduction', 'purchase_quantity_after_deduction', 'purchase_quantity', 'purchaseQuantity')
  const remark = designImportRowValue(row, 'remark', 'note', '备注')
  const materialCategory = designImportRowValue(row, 'material_category', 'materialCategory', 'material_category_label', 'materialCategoryLabel')
  const materialCategoryLabel = designImportRowValue(row, 'material_category_label', 'materialCategoryLabel')
  const calculationProcess = designUploadPreviewCalculationProcessValue(row)
    || designImportRowValue(row, 'calculation_process', 'calculationProcess', 'hardwareCalculationProcess', 'hardware_calculation_process', 'steelCalculationProcess', 'steel_calculation_process', 'accounting_process', 'accountingProcess', '计算过程')
  const result = {
    __raw: rawRow,
    __sourceIndex: index,
    rowIndex: rowNumber === '' ? index + 1 : rowNumber,
    item_name: designImportRowValue(row, 'item_name', 'itemName', 'material_name', 'materialName', 'name', 'part_name', 'partName', '名称'),
    item_code_full: designImportRowValue(row, 'item_code_full', 'itemCodeFull', 'material_no', 'materialNo', 'part_no', 'partNo', 'item_code', 'itemCode', '编号', '编码', '料号'),
    spec_raw: designImportRowValue(row, 'spec_raw', 'specRaw', 'specification', 'spec', '规格'),
    material_mark: designImportRowValue(row, 'attached_order_material_mark', 'attachedOrderMaterialMark', 'material_mark', 'materialMark', 'hardwareMaterialMark', 'hardware_material_mark', 'steelMaterialMark', 'steel_material_mark', 'material', 'mark', '材质'),
    material_category: materialCategory,
    material_category_label: materialCategoryLabel || materialCategory,
    brand: designImportRowValue(row, 'brand', '品牌'),
    outer_diameter: designImportRowValue(row, 'outer_diameter', 'outerDiameter', '外径', '外直径'),
    inner_diameter: designImportRowValue(row, 'inner_diameter', 'innerDiameter', '内径', '内直径'),
    length: designImportRowValue(row, 'length', '长', '长度'),
    width: designImportRowValue(row, 'width', '宽', '宽度'),
    height: designImportRowValue(row, 'height', 'thickness', '厚', '厚度'),
    unit: designImportRowValue(row, 'unit', '单位'),
    qty: designImportRowValue(row, 'qty', 'quantity', 'num', '请购数量', '数量', '数量(PCS)'),
    idle_quantity: idleQuantity === '' ? 0 : idleQuantity,
    purchase_quantity: purchaseQuantity === '' ? designImportRowValue(row, 'qty', 'quantity', 'num') : purchaseQuantity,
    material_type: materialType || (firstText(remark).includes('附图订购') ? '附图订购' : ''),
    paint_required: isHardware ? designUploadPaintRequirementLabel(row) : designImportRowValue(row, 'paint_required', 'paintRequired', '喷漆要求'),
    attached_order_material_shape: designImportAttachedOrderShape(row),
    milling_surface: designImportRowValue(row, 'milling_surface', 'millingSurface', 'milling', 'milling_surface_required', 'millingSurfaceRequired', '铣面'),
    grinding: designImportRowValue(row, 'grinding', 'grind', 'grinding_required', 'grindingRequired', '研磨'),
    chamfer_c: designImportRowValue(row, 'chamfer_c', 'chamferC', 'chamfer', 'chamfer_c_required', 'chamferCRequired', '倒角C', '倒角'),
    heat_treatment: designImportRowValue(row, 'heat_treatment', 'heatTreatment', 'steelHeatTreatment', 'steel_heat_treatment', 'heat_treat', '热处理'),
    post_treatment: designImportRowValue(row, 'post_treatment', 'postTreatment', 'steelPostTreatment', 'steel_post_treatment', 'aging', 'agingTreatment', 'aging_treatment', '后处理', '时效处理', '时效'),
    hardness: designImportRowValue(row, 'hardness', 'hardnessValue', 'hardness_value', 'hrc', 'HRC', '硬度'),
    density: designImportRowValue(row, 'density', 'steelDensity', 'steel_density', '密度'),
    unit_weight: designImportRowValue(row, 'unit_weight', 'unitWeight', 'unitGrossWeight', 'unit_gross_weight', 'steelUnitWeight', 'steel_unit_weight', '单件毛重', '单重'),
    weight: designImportRowValue(row, 'weight', 'totalWeight', 'total_weight', 'grossWeight', 'gross_weight', 'steelWeight', 'steel_weight', 'weightValue', 'weight_value', '重量', '总重量'),
    angle_degree: designImportRowValue(row, 'angle_degree', 'angleDegree', 'angle', 'degree', 'angleValue', 'angle_value', '角度'),
    deep_cooling: designImportRowValue(row, 'deep_cooling', 'deepCooling', 'deep_cooling_required', 'deepCoolingRequired', '深冷'),
    unit_price: designImportRowValue(row, 'unit_price', 'unitPrice', 'material_unit_price', 'materialUnitPrice', 'steelMaterialUnitPrice', 'steel_material_unit_price', '材料单价'),
    material_amount: designImportRowValue(row, 'material_amount', 'materialAmount', 'steelMaterialAmount', 'steel_material_amount', '材料金额'),
    process_unit_price: designImportRowValue(row, 'process_unit_price', 'processUnitPrice', 'steelProcessUnitPrice', 'steel_process_unit_price', 'process_price', 'processPrice', '工艺单价'),
    process_amount: designImportRowValue(row, 'process_amount', 'processAmount', 'steelProcessAmount', 'steel_process_amount', '工艺金额'),
    total_price: isHardware
      ? designUploadHardwarePriceValue(row, 'hardware_total_price')
      : designImportRowValue(row, 'total_price', 'totalPrice', 'total_amount', 'totalAmount', 'steelTotalAmount', 'steel_total_amount', '总金额', '总价'),
    calculation_process: calculationProcess,
    processing_technology: designImportRowValue(row, 'processing_technology', 'processingTechnology', 'steelProcessingTechnology', 'steel_processing_technology', 'processing', 'technology', 'processTechnology', '工艺', '加工工艺'),
    tolerance_tier: firstText(designImportRowValue(row, 'tolerance_tier', 'toleranceTier', 'toleranceLevel', 'tolerance_level', '公差档位'), tolerance.tier),
    length_allowed_range: firstText(designImportRowValue(row, 'length_allowed_range', 'lengthAllowedRange', 'lengthToleranceRange', 'length_tolerance_range', '长度允许范围'), tolerance.lengthRange),
    width_allowed_range: firstText(designImportRowValue(row, 'width_allowed_range', 'widthAllowedRange', 'widthToleranceRange', 'width_tolerance_range', '宽度允许范围'), tolerance.widthRange),
    thickness_allowed_range: firstText(designImportRowValue(row, 'thickness_allowed_range', 'thicknessAllowedRange', 'thicknessToleranceRange', 'thickness_tolerance_range', '厚度允许范围'), tolerance.thicknessRange),
    diagonal_tolerance: firstText(designImportRowValue(row, 'diagonal_tolerance', 'diagonalTolerance', 'diagonalToleranceValue', 'diagonal_tolerance_value', '对角公差'), tolerance.diagonalTolerance),
    drawing_flag: designImportDrawingText(row),
    effective_approved_unit_price: isHardware
      ? designUploadHardwarePriceValue(row, 'hardware_effective_approved_unit_price')
      : '',
    effective_approved_total_price: isHardware
      ? designImportRowValue(row, 'effective_approved_total_price', 'effectiveApprovedTotalPrice', 'hardwareEffectiveApprovedTotalPrice', 'hardware_effective_approved_total_price')
      : '',
    accounting_unit_price: isHardware
      ? designUploadHardwarePriceValue(row, 'hardware_accounting_unit_price')
      : '',
    accounting_amount: isHardware
      ? designUploadHardwarePriceValue(row, 'hardware_accounting_amount')
      : '',
    scrap_match_summary: designImportRowValue(row, 'scrap_match_summary', 'scrapMatchSummary', 'idleScrapResultLabel', 'idle_scrap_result_label'),
    scrap_match_candidates: designImportRowValue(row, 'scrap_match_candidates', 'scrapMatchCandidates', 'idleMatchCandidates', 'idle_match_candidates'),
    scrap_decision_label: designImportRowValue(row, 'scrap_decision_label', 'scrapDecisionLabel'),
    remark,
    supplier_id: designImportRowValue(row, 'supplier_id', 'supplierId'),
    supplier_name: designImportRowValue(row, 'supplier_name', 'supplierName'),
    supplier_source: designImportRowValue(row, 'supplier_source', 'supplierSource'),
    final_price_source: designImportRowValue(row, 'final_price_source', 'finalPriceSource'),
    attached_square_price_coverage: designImportRowValue(row, 'attachedSquarePriceCoverage', 'attached_square_price_coverage')
  }
  if (cache && rawRow && typeof rawRow === 'object') cache.normalizedRows.set(rawRow, result)
  return result
}
function designImportCellClass(row = {}, column = {}) {
  if (column.key === 'drawing_flag' && firstText(row.drawing_flag).includes('有图')) return designImportCanPreviewDrawing(row) ? 'has-drawing is-clickable' : 'has-drawing'
  return ''
}
function designImportPreviewRowsFromSources(values, interaction) {
  const canonicalRows = [values.previewRows, values.preview_rows].map((source) => normalizeList(source)).filter((rows) => rows.length)
  if (canonicalRows.length) return firstNonEmptyDesignImportList(...canonicalRows)
  const directSources = [values.rows, values.items, values.details]
  const directRows = directSources.map((source) => normalizeList(source)).filter((rows) => rows.length)
  if (directRows.length) return firstNonEmptyDesignImportList(...directRows)
  const nestedValues = findArrayDeep(values, ['previewRows', 'preview_rows', 'rows', 'items', 'details', 'materials'])
  if (nestedValues.length) return firstNonEmptyDesignImportList(nestedValues)
  const nestedInteraction = findArrayDeep(interaction, ['previewRows', 'preview_rows', 'rows', 'items', 'details', 'materials'])
  return nestedInteraction.length ? firstNonEmptyDesignImportList(nestedInteraction) : []
}
function designImportPreviewCacheEntry(interaction) {
  if (!interaction || typeof interaction !== 'object') return null
  const values = designImportValues(interaction)
  const cached = designImportPreviewCache.get(interaction)
  if (cached && cached.values === values) return cached
  const entry = {
    values,
    rows: designImportPreviewRowsFromSources(values, interaction),
    columns: null,
    columnWidths: null,
    tableStyle: null,
    rowStyle: null,
    techRequirements: null,
    toleranceColumns: null,
    toleranceTableStyle: null,
    toleranceRowStyle: null,
    pageRows: new Map(),
    displayRows: new Map(),
    normalizedRows: new WeakMap(),
    cellValues: new WeakMap(),
    editorKinds: new WeakMap(),
    calculationRows: new WeakMap(),
    issueGroups: new Map(),
    noDrawingRows: null,
    totalQuantity: null,
    sheetType: null
  }
  designImportPreviewCache.set(interaction, entry)
  return entry
}
function invalidateDesignImportPreviewCache(interaction) {
  if (interaction && typeof interaction === 'object') designImportPreviewCache.delete(interaction)
}
function designImportPreviewRows(interaction) {
  return designImportPreviewCacheEntry(interaction)?.rows || []
}
function designImportSheetTypeLabel(interaction) { return ({ hardware: '五金', steel: '钢料', stock_prepare: '备料', mold_repair: '修改图纸' })[designImportSheetType(interaction)] || '五金' }
function designImportTotalQuantity(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  const values = designImportValues(interaction)
  const explicit = firstText(values.totalQuantity, values.total_quantity)
  if (explicit) return explicit
  if (cache && cache.totalQuantity !== null) return cache.totalQuantity
  const total = (cache?.rows || []).reduce((sum, row) => sum + numberValue(designImportRowValue(row, 'qty', 'quantity'), 0), 0)
  const result = !total ? '-' : Number.isInteger(total) ? String(total) : total.toFixed(3).replace(/\.?0+$/, '')
  if (cache) cache.totalQuantity = result
  return result
}
function designImportStatusLabel(interaction) {
  const values = designImportValues(interaction)
  if (Boolean(values.drawingProcessing ?? values.drawing_processing)) return '图纸处理中'
  return statusLabel(firstText(values.statusLabel, values.status_label, values.importStatus, values.import_status, values.status, 'parsed'))
}
function designImportHiddenColumn(key) { return DESIGN_IMPORT_INTERNAL_COLUMNS.includes(key) }
function designImportColumnLabel(key) {
  const map = {
    rowIndex: '序号', row_index: '序号', seq: '序号', quantity: '数量', qty: '数量', unit: '单位', brand: '品牌', width: '宽度', height: '厚度', length: '长度', remark: '备注', weight: '重量', grinding: '研磨', density: '密度',
    itemName: '名称', item_name: '名称', partName: '零件名称', part_name: '零件名称', itemCodeFull: '编号', item_code_full: '编号', itemCode: '编码', item_code: '编码', partNo: '零件号', part_no: '零件号', materialName: '材料名称', material_name: '材料名称', materialMark: '材质', material_mark: '材质',
    specification: '规格', spec_raw: '规格', specRaw: '规格', materialType: '材料类型', material_type: '材料类型', materialShape: '材料形状', material_shape: '材料形状', outerDiameter: '外径', outer_diameter: '外径', innerDiameter: '内径', inner_diameter: '内径', unitWeight: '单件毛重', unit_weight: '单件毛重',
    drawingFlag: '图纸状态', drawing_flag: '图纸状态', drawingMatch: '图纸匹配', drawing_match: '图纸匹配', drawingSource: '图纸来源', drawing_source: '图纸来源', drawingName: '图纸名称', drawing_name: '图纸名称', drawingFileName: '图纸文件', drawing_file_name: '图纸文件', drawingPartCategory: '图纸分类', drawing_part_category: '图纸分类', drawingPreviewUrl: '图纸预览', drawing_preview_url: '图纸预览',
    millingSurface: '铣面', milling_surface: '铣面', chamferC: '倒角C', chamfer_c: '倒角C', angleDegree: '角度', angle_degree: '角度', deepCooling: '深冷', deep_cooling: '深冷', heatTreatment: '热处理', heat_treatment: '热处理', hardness: '硬度', postTreatment: '后处理', post_treatment: '后处理', processingTechnology: '加工工艺', processing_technology: '加工工艺',
    unitPrice: '材料单价', unit_price: '材料单价', materialAmount: '材料金额', material_amount: '材料金额', processUnitPrice: '工艺单价', process_unit_price: '工艺单价', processAmount: '工艺金额', process_amount: '工艺金额', totalPrice: '总金额', total_price: '总金额', calculationProcess: '计算过程', calculation_process: '计算过程', scrapMatchSummary: '闲置料匹配', scrap_match_summary: '闲置料匹配', techRequirements: '技术要求', tech_requirements: '技术要求',
    supplierId: '供应商', supplier_id: '供应商', supplierName: '供应商名称', supplier_name: '供应商名称', supplierSource: '供应商来源', supplier_source: '供应商来源', finalPriceSource: '价格来源', final_price_source: '价格来源',
    spec: '规格范围', diag_tol: '对角公差', diagTol: '对角公差', thick_tol: '厚度公差', thickTol: '厚度公差', length_tol: '长宽公差', lengthTol: '长宽公差'
  }
  return map[key] || (/^[A-Za-z][A-Za-z0-9_]*$/.test(key) ? '其他信息' : key)
}
function designImportTechRequirements(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  if (cache && cache.techRequirements !== null) return cache.techRequirements
  const values = designImportValues(interaction)
  const directCandidates = [
    values.techRequirements,
    values.tech_requirements,
    values.technicalRequirements,
    values.technical_requirements
  ]
  const direct = directCandidates.find((item) => item !== undefined && item !== null && item !== '')
  const raw = direct !== undefined
    ? direct
    : findFirstDeep(values, ['techRequirements', 'tech_requirements', 'technicalRequirements', 'technical_requirements'])
  const source = typeof raw === 'string' ? { requirements: raw.split(/\r?\n|；|;/).filter(Boolean) } : Array.isArray(raw) ? { requirements: raw } : record(raw)
  const requirements = normalizeList(source.requirements || source.items || source.lines)
    .map((item) => firstText(item.text, item.content, item.label, item))
    .filter(Boolean)
  const toleranceRows = normalizeList(source.toleranceRows || source.tolerance_rows || source.tolerance_table || source.tableRows || source.table_rows)
  const resolvedToleranceRows = toleranceRows.length
    ? toleranceRows
    : normalizeList(values.toleranceRows || values.tolerance_rows || values.tolerance_table || findArrayDeep(values, ['toleranceRows', 'tolerance_rows', 'tolerance_table']))
  designImportPreviewRows(interaction).forEach((row) => normalizeList(row.techRequirements || row.tech_requirements || row.technicalRequirements || row.technical_requirements).forEach((item) => {
    const text = typeof item === 'string' ? item : firstText(item?.text, item?.content, item?.requirement, item?.name)
    if (text && !requirements.includes(text)) requirements.push(text)
  }))
  const result = {
    requirements,
    toleranceRows: resolvedToleranceRows
  }
  if (cache) cache.techRequirements = result
  return result
}
function designImportToleranceColumns(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  if (cache && cache.toleranceColumns !== null) return cache.toleranceColumns
  const columns = designImportPreviewColumnsForRow(designImportTechRequirements(interaction).toleranceRows[0] || {})
  if (cache) cache.toleranceColumns = columns
  return columns
}
function designImportToleranceTableStyle(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  if (cache && cache.toleranceTableStyle !== null) return cache.toleranceTableStyle
  const count = Math.max(designImportToleranceColumns(interaction).length, 1)
  const style = `min-width:${Math.max(count * 150, 620)}rpx;`
  if (cache) cache.toleranceTableStyle = style
  return style
}
function designImportToleranceRowStyle(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  if (cache && cache.toleranceRowStyle !== null) return cache.toleranceRowStyle
  const count = Math.max(designImportToleranceColumns(interaction).length, 1)
  const style = `grid-template-columns: repeat(${count}, minmax(130rpx, 1fr));`
  if (cache) cache.toleranceRowStyle = style
  return style
}
function designImportRawValues(interaction) {
  return {
    ...record(interaction?.values || interaction?.draftData || interaction?.draft_data),
    ...designImportValues(interaction)
  }
}
function resolveDesignApprovalProcessCode(designOrderType, sheetTypeValue = '') {
  if (isStockPrepareSheetType(sheetTypeValue)) return 'design_stock_prepare_approval'
  return String(designOrderType || 'new_model') === 'new_model'
    ? 'design_new_model_approval'
    : 'design_modify_model_approval'
}
function designApprovalErpType(type) { return type === 'new_model' ? 'new_model' : 'repair_other' }
function designApprovalProcessCodeLabel(type, interaction = null) {
  if (isStockPrepareSheetType(designImportSheetType(interaction))) return '设计备料审批'
  return designApprovalErpType(type) === 'new_model' ? '新模设计审批' : '修模/改模设计审批'
}
function effectiveDesignImportErpType(interaction, selectedType = activeDesignApprovalType.value) {
  return effectiveDesignImportOrderType(designImportRawValues(interaction), selectedType)
}
function designImportApprovalConfigKey(interaction, selectedType = activeDesignApprovalType.value) {
  return isStockPrepareSheetType(designImportSheetType(interaction))
    ? 'stock_prepare'
    : effectiveDesignImportErpType(interaction, selectedType)
}
function designImportApprovalTypeDisabled(interaction, type) {
  if (isStockPrepareSheetType(designImportSheetType(interaction))) return designApprovalErpType(type) !== 'repair_other'
  return designApprovalTypeConflictsWithParsed(designImportRawValues(interaction), type)
}
function initialDesignApprovalType(interaction) {
  const values = designImportRawValues(interaction)
  return designApprovalSelectionType(values)
}
function normalizeDesignImportDate(value) {
  const match = firstText(value).match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  return match ? `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}` : ''
}
function initialDesignImportExpectedDate(interaction) {
  const values = designImportRawValues(interaction)
  const explicit = normalizeDesignImportDate(firstText(
    values.expectedDate,
    values.expected_date,
    values.deliveryDate,
    values.delivery_date,
    values.requiredDeliveryDate,
    values.required_delivery_date
  ))
  if (explicit) return explicit
  if (!isStockPrepareSheetType(designImportSheetType(interaction))) return ''
  const date = new Date()
  date.setDate(date.getDate() + (designImportPreviewRows(interaction).length >= 10 ? 3 : 1))
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
function initialDesignImportPurchaseReason(interaction) {
  const values = designImportRawValues(interaction)
  if (isStockPrepareSheetType(designImportSheetType(interaction))) return ''
  return firstText(values.purchaseReason, values.purchase_reason)
}
const designImportPurchaseReasonIndex = computed(() => Math.max(
  designImportPurchaseReasonOptions.findIndex((item) => item.value === designImportPurchaseReason.value),
  0
))
const designImportPurchaseReasonLabel = computed(() => {
  if (!designImportPurchaseReason.value) return '请选择请购原因'
  return designImportPurchaseReasonOptions[designImportPurchaseReasonIndex.value]?.label || '请选择请购原因'
})
function changeDesignImportPurchaseReason(event) {
  designImportPurchaseReason.value = designImportPurchaseReasonOptions[Number(event?.detail?.value || 0)]?.value || ''
}
function changeDesignImportExpectedDate(event) {
  designImportExpectedDate.value = normalizeDesignImportDate(event?.detail?.value)
}
function resolveDesignImportOrderType(interaction) {
  const values = designImportRawValues(interaction)
  if (isStockPrepareSheetType(designImportSheetType(interaction))) return 'repair_other'
  const explicit = firstText(values.designOrderType, values.design_order_type)
  if (explicit) return explicit
  const businessType = firstText(values.businessType, values.business_type)
  return businessType === 'new_model' ? 'new_model' : 'repair_other'
}
function resolveDesignImportOrderSubType(interaction) {
  const values = designImportRawValues(interaction)
  if (isStockPrepareSheetType(designImportSheetType(interaction))) return ''
  const explicit = firstText(values.designOrderSubType, values.design_order_sub_type)
  if (explicit) return explicit
  const businessType = firstText(values.businessType, values.business_type)
  return businessType === 'repair_model' || businessType === 'change_model' ? businessType : ''
}
function unwrapApprovalConfig(payload) {
  return normalizeDesignApprovalConfig(payload)
}
function cacheApprovalConfigsFromInteraction(interaction) {
  const values = designImportRawValues(interaction)
  const configs = record(values.launchConfigs || values.launch_configs)
  const next = { ...approvalConfigs.value }
  Object.keys(configs).forEach((key) => {
    const config = unwrapApprovalConfig(configs[key])
    if (Object.keys(config).length) next[key] = config
  })
  const direct = unwrapApprovalConfig(values.launchConfig || values.launch_config)
  if (Object.keys(direct).length) {
    const type = designImportApprovalConfigKey(interaction)
    next[type] = direct
  }
  approvalConfigs.value = next
}
function normalizeApprovalNodes(config = {}) {
  return normalizeDesignApprovalNodes(config)
}
function approvalNodeCode(node) { return designApprovalNodeCode(node) }
function approvalNodeName(node) { return designApprovalNodeName(node) }
function approvalNodeCanSelectUser(node) { return designApprovalNodeCanSelectUser(node) }
function approvalNodeHint(node) {
  if (approvalNodeCanSelectUser(node)) return '请选择审批人'
  const names = designApprovalFixedUserText(node)
  return names ? `固定人员：${names}` : '按流程角色自动匹配'
}
function approvalNodeCandidates(node) {
  return designApprovalNodeCandidates(node).map((user) => {
    const meta = designApprovalUserMeta(user)
    return { ...user, displayLabel: meta ? `${user.label} · ${meta}` : user.label }
  })
}
function approvalNodePickerIndex(node) {
  const code = approvalNodeCode(node)
  const selected = approvalSelectedUsers.value[code]
  return Math.max(approvalNodeCandidates(node).findIndex((item) => item.value === selected), 0)
}
function approvalNodeSelectedLabel(node) {
  const code = approvalNodeCode(node)
  const selected = approvalSelectedUsers.value[code]
  const candidate = approvalNodeCandidates(node).find((item) => item.value === selected)
  if (!candidate) return '请选择审批人'
  return candidate.displayLabel || candidate.label
}
function approvalNodeAutoLabel(node) { return designApprovalFixedUserText(node) ? '固定人员' : '自动匹配' }
function changeApprovalNodeUser(node, event) {
  const candidate = approvalNodeCandidates(node)[Number(event.detail?.value || 0)]
  if (!candidate) return
  approvalSelectedUsers.value = { ...approvalSelectedUsers.value, [approvalNodeCode(node)]: candidate.value }
}
async function loadDesignApprovalConfig() {
  const interaction = activeDesignImportInteraction.value
  const configKey = designImportApprovalConfigKey(interaction)
  if (designImportIsChangeSubmit(interaction)) {
    approvalConfigs.value = {}
    approvalConfigError.value = ''
    return
  }
  const uploadSessionId = extractDesignUploadSessionId(interaction)
  if (!uploadSessionId && approvalConfigs.value[configKey]) return
  if (uploadSessionId && designImportIsProcessing(interaction)) {
    approvalConfigError.value = '图纸处理完成前不能配置审批流'
    return
  }
  approvalConfigLoading.value = true
  approvalConfigError.value = ''
  if (uploadSessionId) approvalConfigs.value = { ...approvalConfigs.value, [configKey]: {} }
  try {
    const res = uploadSessionId
      ? await designAiConversationApi.getDesignUploadApprovalLaunchConfig(uploadSessionId, isStockPrepareSheetType(designImportSheetType(interaction)) ? 'repair_other' : configKey)
      : await designAiConversationApi.getWorkflowLaunchConfig(resolveDesignApprovalProcessCode(configKey, designImportSheetType(interaction)))
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '审批流程配置读取失败')
    const config = unwrapApprovalConfig(res.data)
    const unnamedNode = normalizeApprovalNodes(config).find((node) => approvalNodeCanSelectUser(node) && !approvalNodeCandidates(node).length)
    if (unnamedNode) throw new Error(`${approvalNodeName(unnamedNode)}未返回可选审批人员姓名，请检查流程配置`)
    approvalConfigs.value = { ...approvalConfigs.value, [configKey]: config }
  } catch (error) {
    approvalConfigError.value = error?.message || '审批流程配置读取失败'
  } finally {
    approvalConfigLoading.value = false
  }
}
async function changeDesignApprovalType(type) {
  const interaction = activeDesignImportInteraction.value
  if (isStockPrepareSheetType(designImportSheetType(interaction))) {
    activeDesignApprovalType.value = 'repair_other'
    designImportPurchaseReason.value = ''
    return
  }
  if (designImportApprovalTypeDisabled(interaction, type)) return
  if (type === activeDesignApprovalType.value) return
  activeDesignApprovalType.value = type
  designImportExpectedDate.value = interaction && type === initialDesignApprovalType(interaction)
    ? initialDesignImportExpectedDate(interaction)
    : ''
  designImportPurchaseReason.value = type === 'new_model'
    ? ''
    : initialDesignImportPurchaseReason(interaction)
  approvalSelectedUsers.value = {}
  approvalConfigError.value = ''
  await loadDesignApprovalConfig()
}
function openDesignImportConfirm(interaction) {
  if (isDesignImportSubmitted(interaction)) {
    toast.error('该设计审批已提交，请勿重复提交')
    return
  }
  activeDesignImportInteraction.value = interaction
  if (designImportIsProcessing(interaction)) {
    toast.showErrorToast('图纸处理完成前不能配置审批流')
    return
  }
  activeDesignApprovalType.value = initialDesignApprovalType(interaction)
  const importValues = designImportRawValues(interaction)
  designImportRemark.value = designImportIsChangeSubmit(interaction)
    ? firstText(importValues.reason, importValues.changeReason, importValues.change_reason)
    : ''
  designImportExpectedDate.value = initialDesignImportExpectedDate(interaction)
  designImportPurchaseReason.value = isStockPrepareSheetType(designImportSheetType(interaction)) || activeDesignApprovalType.value === 'new_model'
    ? ''
    : initialDesignImportPurchaseReason(interaction)
  approvalSelectedUsers.value = {}
  approvalConfigError.value = ''
  if (!designImportIsChangeSubmit(interaction)) cacheApprovalConfigsFromInteraction(interaction)
  designImportConfirmPopup.value?.open?.('bottom')
  if (!designImportIsChangeSubmit(interaction)) loadDesignApprovalConfig()
}
async function rematchDesignImportNoDrawing(interaction) {
  const uploadSessionId = extractDesignUploadSessionId(interaction)
  if (!uploadSessionId || designImportRematching.value) return
  designImportRematching.value = true
  try {
    const startedAfterEventSeq = designUploadLatestEventSeq(sessionState.value)
    const response = await designAiConversationApi.rematchDesignUploadNoDrawing(uploadSessionId)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '无图明细重新匹配失败')
    const result = response.data || response || {}
    if (designUploadRematchIsProcessing(result)) {
      updateOptimisticDesignImportStatus(uploadSessionId, {
        ...result,
        drawingProcessing: true,
        drawingProcessingStatus: 'processing',
        drawingProcessingMessage: '图纸处理已重新启动，请稍候。'
      })
      const sessionRes = await designAiConversationApi.getSession(sessionId.value)
      if (sessionRes.code === API_CODE_SUCCESS) applySessionState(extractSessionState(sessionRes))
      startDesignImportSessionPolling(sessionId.value, { startedAfterEventSeq })
      toast.showToast('图纸处理已重新启动，请稍候')
      return
    }
    updateOptimisticDesignImportResult(uploadSessionId, result)
    const sessionRes = await designAiConversationApi.getSession(sessionId.value)
    if (sessionRes.code === API_CODE_SUCCESS) applySessionState(extractSessionState(sessionRes))
    toast.showSuccessToast('无图明细重新匹配完成')
  } catch (error) {
    toast.showErrorToast(error?.message || '无图明细重新匹配失败')
  } finally {
    designImportRematching.value = false
  }
}
function closeDesignImportConfirm() {
  designImportConfirmPopup.value?.close?.()
}
function buildDesignImportConfirmPayload(interaction) {
  const values = designImportRawValues(interaction)
  const authority = extractDesignUploadAuthority(values)
  const stockPrepare = isStockPrepareSheetType(designImportSheetType(interaction))
  const parsedDesignOrderType = firstText(values.designOrderType, values.design_order_type)
  const hasParsedDesignOrderSubType = Object.prototype.hasOwnProperty.call(values, 'designOrderSubType')
    || Object.prototype.hasOwnProperty.call(values, 'design_order_sub_type')
  const designOrderType = stockPrepare
    ? 'repair_other'
    : parsedDesignOrderType || designApprovalErpType(activeDesignApprovalType.value) || resolveDesignImportOrderType(interaction)
  const designOrderSubType = stockPrepare
    ? ''
    : hasParsedDesignOrderSubType
    ? firstText(values.designOrderSubType, values.design_order_sub_type)
    : resolveDesignImportOrderSubType(interaction)
  const approverOverrides = approvalNodes.value
    .filter(approvalNodeCanSelectUser)
    .map((node) => ({
      nodeCode: approvalNodeCode(node),
      userIds: [Number(approvalSelectedUsers.value[approvalNodeCode(node)])].filter(Number.isFinite),
      roleIds: []
    }))
    .filter((item) => item.nodeCode && item.userIds.length)
  const selectedApprovers = approvalNodes.value
    .map((node) => {
      const code = approvalNodeCode(node)
      const selectedUserId = approvalSelectedUsers.value[code]
      const selectedUser = approvalNodeCandidates(node).find((user) => user.value === selectedUserId)
      return {
        nodeCode: code,
        nodeName: approvalNodeName(node),
        userIds: [Number(selectedUserId)].filter(Number.isFinite),
        userNames: selectedUser ? [selectedUser.label] : []
      }
    })
    .filter((item) => item.nodeCode && item.userIds.length)
  return {
    accepted: true,
    idempotencyKey: firstText(values.idempotencyKey, values.idempotency_key, designImportInteractionKey(interaction)),
    sheetType: stockPrepare ? 'stock_prepare' : firstText(values.sheetType, values.sheet_type),
    moldCode: stockPrepare ? '' : firstText(authority.moldNo, values.moldNo, values.mold_no, values.moldCode, values.mold_code),
    designOrderType,
    designOrderSubType,
    purchaseReason: stockPrepare || designOrderType === 'new_model' ? '' : designImportPurchaseReason.value.trim(),
    expectedDate: designImportExpectedDate.value,
    deliveryDate: designImportExpectedDate.value,
    processCode: stockPrepare
      ? resolveDesignApprovalProcessCode(designOrderType, 'stock_prepare')
      : firstText(values.processCode, values.process_code, resolveDesignApprovalProcessCode(designOrderType, designImportSheetType(interaction))),
    approvers: normalizeList(values.approvers),
    approverOverrides,
    selectedApprovers,
    remark: designImportRemark.value.trim(),
    totalQuantity: firstText(values.totalQuantity, values.total_quantity),
    previewRows: designImportPreviewRows(interaction)
  }
}
function buildDesignChangeSubmitPayload(interaction) {
  const values = designImportRawValues(interaction)
  const authority = extractDesignUploadAuthority(values)
  return {
    sessionId: extractDesignUploadSessionId(interaction),
    sheetType: firstText(values.sheetType, values.sheet_type),
    moldCode: firstText(authority.moldNo, values.moldNo, values.mold_no, values.moldCode, values.mold_code),
    changeType: firstText(values.changeType, values.change_type),
    changeSubType: firstText(values.changeSubType, values.change_sub_type),
    reason: firstText(designImportRemark.value, values.reason, values.changeReason, values.change_reason),
    urgency: firstText(values.urgency, values.urgencyLevel, values.urgency_level, 'normal'),
    previewRows: designImportPreviewRows(interaction)
  }
}
function applyDesignImportAuthority(interaction, response) {
  const preview = { ...designImportValues(interaction) }
  const authority = applyDesignUploadAuthority(preview, response)
  if (Object.keys(authority).length) interaction.__preview = preview
  return authority
}
async function submitDesignImportConfirm() {
  if (!sessionId.value || designImportSubmitting.value) return
  const interaction = activeDesignImportInteraction.value
  if (!interaction) return
  if (isDesignImportSubmitted(interaction)) {
    closeDesignImportConfirm()
    return
  }
  if (designImportIsProcessing(interaction)) {
    toast.showErrorToast('图纸处理完成前不能提交设计审批')
    return
  }
  const quantityErrors = syncDesignImportQuantityErrors(interaction)
  if (quantityErrors.length) {
    toast.showErrorToast(quantityErrors[0])
    return
  }
  const importValues = designImportRawValues(interaction)
  const changeSubmit = designImportIsChangeSubmit(interaction)
  if (Boolean(importValues.duplicateUpload ?? importValues.duplicate_upload)) {
    const confirmed = await confirmDialog(
      `当前清单为重复上传${firstText(importValues.duplicateRequestNo, importValues.duplicate_request_no) ? `（已有申请：${firstText(importValues.duplicateRequestNo, importValues.duplicate_request_no)}）` : ''}，是否仍要提交？`,
      '确认重复上传'
    )
    if (!confirmed) return
  }
  if (!changeSubmit && !designImportExpectedDate.value) {
    toast.error('请选择交付日期后再提交')
    return
  }
  if (!changeSubmit
    && !isStockPrepareSheetType(designImportSheetType(interaction))
    && effectiveDesignImportErpType(interaction) === 'repair_other'
    && !designImportPurchaseReason.value.trim()) {
    toast.error('请先选择请购原因')
    return
  }
  const changePayload = changeSubmit ? buildDesignChangeSubmitPayload(interaction) : null
  if (changeSubmit && !changePayload.changeType) {
    toast.error('设计变更类型缺失，请刷新解析结果后重试')
    return
  }
  if (changeSubmit && !changePayload.reason) {
    toast.error('请填写变更原因')
    return
  }
  const missing = !changeSubmit && approvalNodes.value.find((node) => approvalNodeCanSelectUser(node) && !approvalSelectedUsers.value[approvalNodeCode(node)])
  if (missing) {
    toast.error(`请先选择${approvalNodeName(missing)}人员`)
    return
  }
  designImportSubmitting.value = true
  try {
    const res = changeSubmit
      ? await designUploadApi.changeSubmit(changePayload)
      : await designAiConversationApi.confirmDesignImport(sessionId.value, buildDesignImportConfirmPayload(interaction))
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '提交审批失败')
    applyDesignImportAuthority(interaction, res)
    markDesignImportSubmitted(interaction)
    toast.success(changeSubmit ? '设计变更已提交' : '已提交设计审批')
    closeDesignImportConfirm()
    await Promise.all([refreshCurrentSessionMessages(), loadDesignOrders()])
  } catch (error) {
    toast.error(error?.message || '提交审批失败')
  } finally {
    designImportSubmitting.value = false
  }
}
function findFirstDeep(value, keys, depth = 5) {
  if (!value || depth < 0) return ''
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findFirstDeep(item, keys, depth - 1)
      if (found !== '') return found
    }
    return ''
  }
  if (typeof value !== 'object') return ''
  for (const key of keys) {
    if (value[key] !== undefined && value[key] !== null && String(value[key]).trim() !== '') return value[key]
  }
  for (const child of Object.values(value)) {
    const found = findFirstDeep(child, keys, depth - 1)
    if (found !== '') return found
  }
  return ''
}
function findArrayDeep(value, keys, depth = 5) {
  if (!value || depth < 0) return []
  if (typeof value !== 'object') return []
  for (const key of keys) {
    if (Array.isArray(value[key])) return value[key]
  }
  for (const child of Object.values(value)) {
    const found = findArrayDeep(child, keys, depth - 1)
    if (found.length) return found
  }
  return []
}
function formatTime(value) { if (!value) return ''; const date = new Date(value); if (Number.isNaN(date.getTime())) return String(value).slice(0, 16); return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` }
function formatDateTime(value) {
  const text = firstText(value).replace('T', ' ')
  if (text) return text.replace(/\.\d+/, '').replace(/(?:Z|[+-]\d{2}:?\d{2})$/, '').slice(0, 16)
  return '-'
}
function formatDialogDate(value) {
  const text = formatDateTime(value)
  if (text === '-') return '-'
  return text.length >= 16 ? text.slice(5, 16) : text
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
function formatRelativeTime(value) { const diff = Date.now() - new Date(value).getTime(); if (!Number.isFinite(diff)) return ''; const minute = Math.max(Math.floor(diff / 60000), 0); if (minute < 1) return '刚刚'; if (minute < 60) return `${minute} 分钟`; const hour = Math.floor(minute / 60); return hour < 24 ? `${hour} 小时` : `${Math.floor(hour / 24)} 天` }
function scrollToBottom() { nextTick(() => { scrollIntoView.value = ''; nextTick(() => { scrollIntoView.value = 'message-bottom' }) }) }

async function initPage() {
  const ok = await authGuard(['ai:procurementConversation:designUser'], ['design_user'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await openTodo()
}
onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'todo') loadTodoData()
  if (currentMode.value === 'chat' && sessionId.value) {
    resumeDesignUploadProgressTimer()
    refreshCurrentSessionMessages().then(() => {
      if (designImportSessionIsProcessing(sessionState.value)) startDesignImportSessionPolling(sessionId.value)
    })
  }
})
onHide(() => {
  stopDesignImportSessionPolling()
  stopDesignUploadProgressTimer()
})
onUnload(() => {
  stopDesignImportSessionPolling()
  stopDesignUploadProgressTimer()
})
</script>

<style scoped>
.page { width:100vw; height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#f4f7fb; display:flex; flex-direction:column; overflow:hidden; color:#0f172a; }
.chat-head { flex:0 0 auto; padding:18rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; gap:14rpx; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:4rpx; font-size:22rpx; color:#64748b; }
.icon-btn { width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:0; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.menu-btn { background:transparent; }
.mode-tabs { flex:0 0 auto; padding:14rpx 20rpx; background:#eef3f9; border-bottom:1rpx solid #dbe4ef; display:grid; grid-template-columns:repeat(3,1fr); gap:10rpx; }
.mode-tab { min-width:0; height:70rpx; min-height:70rpx; margin:0; padding:0 8rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.mode-tab text { color:#334155; font-size:24rpx; font-weight:800; }
.mode-tab.active { background:#dde7f3; }
.content-scroll { flex:1 1 0; height:0; min-height:0; }
.content-inner { width:100%; min-height:100%; padding:20rpx; box-sizing:border-box; overflow-x:hidden; }
.page-title-row,.task-card-head,.order-panel-head { display:flex; align-items:center; justify-content:space-between; gap:16rpx; min-width:0; }
.view-title { display:block; font-size:38rpx; line-height:1.25; font-weight:900; }
.small-btn,.query-btn,.icon-refresh { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; color:#334155; font-size:22rpx; font-weight:800; }
.small-btn.primary { border-color:#2563eb; background:#2563eb; color:#fff; }
.icon-refresh { width:58rpx; padding:0; }
.summary-card { margin-top:18rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; overflow:hidden; display:grid; grid-template-columns:repeat(3,1fr); }
.summary-card view { min-width:0; padding:22rpx; border-right:1rpx solid #e2e8f0; }
.summary-card view:last-child { border-right:0; }
.summary-card text { display:block; color:#64748b; font-size:21rpx; }
.summary-card text:last-child { margin-top:6rpx; color:#0f172a; font-size:34rpx; font-weight:900; }
.quality-dispatch-panel,.drawing-anomaly-panel,.agent-task-panel { margin-top:18rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; overflow:hidden; }
.panel-head { padding:18rpx 22rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.panel-head > view { flex:1; min-width:0; }
.panel-actions { flex:0 0 auto !important; display:flex; align-items:center; gap:10rpx; }
.state-card { margin-top:18rpx; padding:24rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; color:#64748b; font-size:23rpx; }
.quality-dispatch-panel .state-card,.drawing-anomaly-panel .state-card,.agent-task-panel .state-card { margin:14rpx; }
.state-card.error { border-color:#fecaca; background:#fef2f2; color:#b91c1c; }
.quality-dispatch-list { padding:18rpx 22rpx; display:grid; gap:16rpx; }
.quality-dispatch-card { width:100%; margin:0; border:1rpx solid #cbd5e1; border-left:5rpx solid #0f172a; border-radius:12rpx; background:#fff; overflow:hidden; box-sizing:border-box; }
.quality-dispatch-summary { min-height:94rpx; padding:14rpx 16rpx; display:flex; align-items:center; gap:12rpx; cursor:pointer; box-sizing:border-box; }
.quality-dispatch-summary-hover { background:#f8fafc; }
.quality-dispatch-summary-fields { flex:1; min-width:0; display:grid; grid-template-columns:minmax(0,1.25fr) minmax(0,.9fr); gap:12rpx; }
.quality-dispatch-summary-fields > view { min-width:0; }
.quality-dispatch-summary-fields text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.quality-dispatch-summary-fields text:first-child { color:#64748b; font-size:19rpx; }
.quality-dispatch-summary-fields text:last-child { margin-top:4rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.quality-dispatch-detail { padding:18rpx; border-top:1rpx solid #e2e8f0; display:grid; gap:14rpx; }
.quality-dispatch-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.quality-dispatch-card-head > view { flex:1; min-width:0; display:grid; gap:8rpx; }
.quality-dispatch-title { color:#0f172a; font-size:26rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.quality-dispatch-stage,.quality-dispatch-status { width:auto; max-width:100%; padding:5rpx 12rpx; border-radius:999rpx; background:#e2e8f0; color:#334155; font-size:20rpx; line-height:1.3; font-weight:900; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.quality-dispatch-status { flex:0 0 auto; background:#eff6ff; color:#1d4ed8; }
.quality-dispatch-status.pending_dispatch { background:#fff7ed; color:#c2410c; }
.quality-dispatch-status.processing { background:#eff6ff; color:#1d4ed8; }
.quality-dispatch-status.archived { background:#f1f5f9; color:#64748b; }
.quality-dispatch-content { color:#334155; font-size:22rpx; line-height:1.5; word-break:break-word; }
.quality-dispatch-meta { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.quality-dispatch-meta view { min-width:0; padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; }
.quality-dispatch-meta text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.quality-dispatch-meta text:first-child { color:#64748b; font-size:19rpx; }
.quality-dispatch-meta text:last-child { margin-top:3rpx; color:#0f172a; font-size:21rpx; font-weight:900; }
.quality-dispatch-timeline { display:grid; grid-template-columns:1fr; gap:8rpx; }
.quality-dispatch-timeline view { min-width:0; padding:8rpx 10rpx; border-left:4rpx solid #cbd5e1; background:#f8fafc; }
.quality-dispatch-timeline view.done { border-left-color:#0f172a; }
.quality-dispatch-timeline view.active { border-left-color:#2563eb; background:#eff6ff; }
.quality-dispatch-timeline text { display:block; color:#64748b; font-size:19rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.quality-dispatch-timeline text:first-child { color:#0f172a; font-weight:900; }
.quality-dispatch-action { width:100%; height:62rpx; min-height:62rpx; margin:0; border:0; border-radius:10rpx; background:#2563eb; color:#fff; font-size:22rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.quality-dispatch-action.readonly { background:#f1f5f9; color:#475569; border:1rpx solid #cbd5e1; }
.quality-dispatch-filters { padding:14rpx 22rpx 0; display:grid; gap:12rpx; }
.quality-dispatch-filter-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.quality-dispatch-filter-field { min-width:0; display:grid; gap:5rpx; }
.quality-dispatch-filter-field > text { color:#64748b; font-size:19rpx; }
.quality-dispatch-filter-field input,.quality-dispatch-picker-value { width:100%; min-height:58rpx; padding:0 12rpx; border:1rpx solid #cbd5e1; border-radius:8rpx; background:#fff; color:#334155; font-size:21rpx; line-height:58rpx; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.quality-dispatch-filter-field input { height:58rpx; }
.quality-dispatch-filter-footer { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.quality-dispatch-filter-footer > text { color:#64748b; font-size:20rpx; }
.drawing-anomaly-list { padding:18rpx 22rpx; display:grid; gap:16rpx; }
.drawing-anomaly-filters { padding:16rpx 22rpx 0; display:grid; gap:10rpx; }
.drawing-anomaly-search { min-width:0; min-height:64rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; display:flex; align-items:center; gap:8rpx; box-sizing:border-box; }
.drawing-anomaly-search input { min-width:0; flex:1; height:62rpx; color:#0f172a; font-size:21rpx; }
.drawing-anomaly-card { width:100%; margin:0; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:grid; gap:14rpx; text-align:left; box-sizing:border-box; }
.drawing-anomaly-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.drawing-anomaly-card-head > view { flex:1; min-width:0; display:grid; gap:8rpx; }
.drawing-anomaly-title { color:#0f172a; font-size:26rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.drawing-anomaly-order,.drawing-anomaly-status { max-width:100%; padding:5rpx 12rpx; border-radius:999rpx; background:#eef2ff; color:#3730a3; font-size:20rpx; line-height:1.3; font-weight:900; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawing-anomaly-status { flex:0 0 auto; background:#f5f3ff; color:#4f46e5; }
.drawing-anomaly-content { color:#334155; font-size:22rpx; line-height:1.5; word-break:break-word; }
.drawing-anomaly-meta { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.drawing-anomaly-meta view { min-width:0; padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; }
.drawing-anomaly-meta text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawing-anomaly-meta text:first-child { color:#64748b; font-size:19rpx; }
.drawing-anomaly-meta text:last-child { margin-top:3rpx; color:#0f172a; font-size:21rpx; font-weight:900; }
.drawing-anomaly-attachments { padding:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; display:grid; gap:8rpx; }
.drawing-anomaly-attachments-title { color:#64748b; font-size:20rpx; font-weight:900; }
.drawing-anomaly-attachment { min-width:0; display:flex; align-items:center; gap:10rpx; }
.drawing-anomaly-attachment-name { flex:1; min-width:0; color:#334155; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawing-anomaly-attachment-actions { display:flex; justify-content:flex-end; gap:8rpx; }
.drawing-anomaly-attachment-actions .small-btn,.drawing-anomaly-card-head .small-btn { width:auto; min-width:76rpx; height:48rpx; min-height:48rpx; margin:0; padding:0 12rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; }
.drawing-anomaly-card-head .small-btn { flex:0 0 auto; }
.drawing-anomaly-card-head .small-btn.primary { border-color:#2563eb; background:#2563eb; color:#fff; }
.task-empty-card { margin:18rpx 22rpx; padding:22rpx; border:1rpx dashed #cbd5e1; border-radius:12rpx; background:#f8fafc; display:flex; align-items:flex-start; gap:14rpx; }
.task-empty-card > view { min-width:0; display:grid; gap:6rpx; }
.task-empty-card text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.task-empty-card text:last-child { color:#64748b; font-size:20rpx; line-height:1.45; }
.agent-empty-card { margin:18rpx 22rpx; padding:18rpx; border:1rpx dashed #cbd5e1; border-radius:12rpx; background:#f8fafc; display:flex; align-items:flex-start; gap:14rpx; }
.agent-empty-card view { flex:1; min-width:0; display:grid; gap:5rpx; }
.agent-empty-card text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.agent-empty-card text:last-child { color:#64748b; font-size:21rpx; line-height:1.4; }
.todo-empty-state { margin-top:18rpx; padding:64rpx 24rpx; border:1rpx dashed #cbd5e1; border-radius:16rpx; background:#fff; display:flex; flex-direction:column; align-items:center; gap:12rpx; text-align:center; }
.todo-empty-state text:nth-of-type(1) { color:#334155; font-size:27rpx; font-weight:800; }
.todo-empty-state text:nth-of-type(2) { color:#94a3b8; font-size:22rpx; }
.task-list { margin-top:18rpx; display:grid; gap:18rpx; }
.agent-task-panel .task-list { margin:18rpx 22rpx; }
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
.notification-actions { margin-top:14rpx; display:flex; justify-content:flex-end; gap:10rpx; flex-wrap:wrap; }
.order-search { height:68rpx; min-height:68rpx; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.order-search input { flex:1; min-width:0; height:64rpx; color:#0f172a; font-size:23rpx; }
.query-btn { background:#eff6ff; border-color:#bfdbfe; color:#1d4ed8; }
.order-panel { margin-top:14rpx; padding:20rpx; }
.panel-title { display:block; color:#0f172a; font-size:28rpx; font-weight:900; }
.panel-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.design-order-groups { margin-top:18rpx; display:grid; gap:14rpx; }
.design-order-summary { padding:14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; gap:12rpx; }
.design-order-summary > view { flex:1; min-width:0; display:grid; gap:3rpx; }
.design-order-summary text:first-child { color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; }
.design-order-summary text:last-child { color:#64748b; font-size:21rpx; line-height:1.35; }
.design-order-group,.order-card { border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; overflow:hidden; }
.group-head { width:100%; min-height:64rpx; margin:0; padding:0 16rpx; border:0; border-radius:0; background:#f8fafc; display:flex; align-items:center; gap:10rpx; text-align:left; }
.group-head text:nth-child(2) { flex:1; min-width:0; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.group-head text:last-child { color:#64748b; font-size:20rpx; }
.order-list { padding:12rpx; display:grid; gap:12rpx; }
.order-card-main { width:100%; min-height:78rpx; margin:0; padding:14rpx; border:0; border-radius:0; background:#fff; display:flex; justify-content:space-between; gap:12rpx; text-align:left; }
.order-card-main view { min-width:0; display:grid; gap:4rpx; }
.order-card-main view:first-child { flex:1; }
.order-card-main text { color:#64748b; font-size:20rpx; line-height:1.35; }
.order-card-main view:first-child text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.status-pill { padding:4rpx 10rpx; border-radius:999rpx; background:#eff6ff; color:#1d4ed8 !important; font-weight:900; text-align:center; }
.order-card-meta { padding:0 14rpx 12rpx; display:flex; align-items:center; gap:8rpx; flex-wrap:wrap; }
.order-card-meta text { max-width:100%; padding:4rpx 10rpx; border-radius:999rpx; background:#f8fafc; color:#64748b; font-size:19rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.order-detail { padding:0 14rpx 14rpx; }
.detail-stats { display:grid; grid-template-columns:repeat(3,1fr); gap:8rpx; margin-bottom:12rpx; }
.detail-stats view { min-width:0; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; }
.detail-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-stats text:first-child { color:#64748b; font-size:19rpx; }
.detail-stats text:last-child { margin-top:4rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.table-scroll,.widget-table-scroll { width:100%; max-width:100%; overflow-x:auto; overflow-y:hidden; }
.detail-table { min-width:1220rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.detail-row { min-height:58rpx; display:grid; border-bottom:1rpx solid #e2e8f0; }
.detail-row.kind-hardware { grid-template-columns:.55fr 1fr 1.1fr 1.35fr 1fr .7fr 1fr 2fr 1.45fr .9fr 1fr 1.1fr; }
.detail-row.kind-steel { grid-template-columns:.55fr 1fr 1.1fr 1.35fr 1fr .7fr 1fr 1.45fr .9fr 1fr 1.1fr; }
.detail-row.kind-mixed { grid-template-columns:.55fr 1fr 1.1fr 1.35fr 1fr .7fr 1fr 2fr 1.45fr .9fr 1fr 1.1fr; }
.detail-row > text,.detail-cell { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:20rpx; line-height:1.35; word-break:break-word; overflow-wrap:anywhere; box-sizing:border-box; }
.detail-row > text:last-child,.detail-cell:last-child { border-right:0; }
.detail-head { background:#f8fafc; }
.detail-head > text { color:#64748b; font-weight:900; }
.detail-empty { padding:18rpx; color:#64748b; font-size:22rpx; }
.detail-error { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.detail-error > text { flex:1; min-width:0; line-height:1.4; overflow-wrap:anywhere; }
.detail-error .small-btn { flex:0 0 auto; }
.drawing-cell,.order-idle-cell { min-width:0; display:flex; align-items:center; gap:8rpx; flex-wrap:wrap; }
.drawing-status { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; font-size:19rpx; font-weight:900; line-height:1.2; }
.drawing-status.is-ready { background:#dcfce7; color:#15803d; }
.drawing-status.is-empty { background:#f1f5f9; color:#64748b; }
.drawing-status.is-unavailable { background:#fef2f2; color:#b91c1c; }
.drawing-action { width:auto; height:40rpx; min-height:40rpx; margin:0; padding:0 10rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:18rpx; font-weight:900; line-height:1; }
.order-idle-label { width:100%; }
.order-idle-cell .approval-idle-trigger,.order-idle-cell .approval-idle-release { height:40rpx; min-height:40rpx; padding:0 10rpx; font-size:18rpx; }
.new-chat-home { max-width:960rpx; margin:36rpx auto 0; }
.new-chat-greeting { display:grid; gap:22rpx; }
.new-chat-title { display:block; color:#0f172a; font-size:42rpx; line-height:1.25; font-weight:900; text-align:center; word-break:break-word; }
.prompt-panel { display:grid; gap:18rpx; }
.prompt-group { display:grid; grid-template-columns:150rpx minmax(0,1fr); align-items:flex-start; gap:16rpx; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.prompt-group:last-child { border-bottom:0; padding-bottom:0; }
.prompt-group-title { color:#475569; font-size:22rpx; line-height:58rpx; font-weight:800; }
.prompt-group-title::before { content:''; display:inline-block; width:8rpx; height:8rpx; margin-right:10rpx; border-radius:50%; background:#3b82f6; vertical-align:middle; }
.prompt-chip-row { min-width:0; display:flex; flex-wrap:wrap; gap:10rpx; justify-content:flex-end; }
.prompt-chip { width:auto; min-width:0; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#f8fafc; color:#0f172a; font-size:22rpx; line-height:1.3; text-align:center; white-space:normal; word-break:break-word; display:flex; align-items:center; justify-content:center; }
.prompt-chip:active { border-color:#bfdbfe; background:#eff6ff; }
.guide-card { margin-top:18rpx; padding:18rpx; border:1rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; display:flex; gap:12rpx; color:#0f172a; font-size:23rpx; line-height:1.45; }
.composer-card { margin-top:24rpx; padding:18rpx 22rpx; min-height:210rpx; border-radius:28rpx; display:grid; gap:14rpx; }
.quick-action-row { display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; }
.quick-action-btn { width:auto; height:58rpx; min-height:58rpx; margin:0; padding:0 20rpx; border:1rpx solid #d6e2f0; border-radius:999rpx; background:linear-gradient(180deg,#ffffff 0%,#f7faff 100%); color:#334155; font-size:22rpx; font-weight:900; line-height:1; display:flex; align-items:center; justify-content:center; gap:8rpx; box-shadow:0 6rpx 14rpx rgba(15,23,42,.05); }
.quick-action-btn:active { border-color:#bfdbfe; background:#eff6ff; transform:translateY(1rpx); }
.quick-action-btn text { white-space:nowrap; }
.home-input { width:100%; min-height:108rpx; padding-top:0; color:#334155; font-size:28rpx; line-height:1.45; }
.composer-footer { display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; justify-content:flex-start; }
.sheet-toggle,.business-toggle { flex:0 0 auto; min-width:0; height:58rpx; padding:5rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#eef3f9; display:flex; gap:4rpx; box-sizing:border-box; }
.sheet-toggle button,.business-toggle button { width:auto; height:46rpx; min-height:46rpx; margin:0; padding:0 18rpx; border:0; border-radius:999rpx; background:transparent; color:#64748b; font-size:21rpx; font-weight:900; line-height:1; display:flex; align-items:center; justify-content:center; white-space:nowrap; }
.business-toggle button { padding:0 16rpx; }
.sheet-toggle button.active,.business-toggle button.active { background:#fff; color:#1d4ed8; box-shadow:0 5rpx 12rpx rgba(15,23,42,.08); }
.attach-btn,.round-send { flex:0 0 auto; width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:0; border-radius:50%; display:flex; align-items:center; justify-content:center; }
.attach-btn { margin-left:auto; background:#eff6ff; }
.round-send { background:#111827; }
.file-chip { display:flex; align-items:center; gap:8rpx; padding:10rpx 12rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; }
.file-chip text { flex:1; min-width:0; color:#334155; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.file-chip button { width:42rpx; height:42rpx; min-height:42rpx; margin:0; padding:0; border:0; background:transparent; }
.hint-text { display:block; margin-top:18rpx; color:#64748b; font-size:21rpx; }
.chat-page { padding-bottom:calc(104rpx + env(safe-area-inset-bottom)); box-sizing:border-box; }
.message-row { display:flex; align-items:flex-start; margin-bottom:26rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { width:62rpx; height:62rpx; margin:0 12rpx; border-radius:50%; background:#3f7568; display:flex; align-items:center; justify-content:center; flex:0 0 auto; }
.is-user .avatar { background:#2563eb; }
.avatar text { color:#fff; font-size:22rpx; font-weight:900; }
.bubble-wrap { max-width:74%; min-width:0; }
.bubble-wrap.has-wide-content { width:calc(100% - 86rpx); max-width:calc(100% - 86rpx); }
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
.ai-result-stats { margin-top:12rpx; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; }
.ai-result-stats view { min-width:0; min-height:78rpx; padding:10rpx 8rpx; border-right:1rpx solid #e2e8f0; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; text-align:center; box-sizing:border-box; }
.ai-result-stats view:nth-child(4n) { border-right:0; }
.ai-result-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ai-result-stats text:first-child { color:#0f172a; font-size:23rpx; line-height:1.3; font-weight:900; }
.ai-result-stats text:last-child { margin-top:3rpx; color:#64748b; font-size:18rpx; line-height:1.3; }
.ai-result-section { margin-top:12rpx; }
.ai-result-section-head { display:flex; align-items:center; justify-content:space-between; gap:10rpx; margin-bottom:8rpx; }
.ai-result-section-head text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.widget-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.widget-row { display:grid; min-height:56rpx; border-bottom:1rpx solid #e2e8f0; }
.widget-row text { min-width:0; padding:11rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:20rpx; line-height:1.35; word-break:break-word; overflow-wrap:anywhere; }
.widget-row text.has-drawing { color:#059669; font-weight:900; }
.widget-row text.is-clickable { text-decoration:underline; }
.widget-head { background:#f8fafc; }
.widget-head text { color:#64748b; font-weight:900; }
.mold-repair-comparison-list { margin-top:12rpx; display:grid; gap:12rpx; }
.mold-repair-comparison { width:100%; min-width:0; padding:14rpx; border:1rpx solid #cbd5e1; border-radius:14rpx; background:#fff; box-sizing:border-box; box-shadow:0 8rpx 18rpx rgba(15,23,42,.04); }
.mold-repair-comparison-head { display:flex; align-items:center; gap:12rpx; min-width:0; }
.mold-repair-comparison-icon { flex:0 0 auto; width:52rpx; height:52rpx; border-radius:10rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.mold-repair-comparison-head > view:last-child { flex:1; min-width:0; display:grid; gap:4rpx; }
.mold-repair-comparison-head > view:last-child text:first-child { color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; }
.mold-repair-comparison-head > view:last-child text:last-child { color:#64748b; font-size:19rpx; line-height:1.35; word-break:break-word; }
.mold-repair-comparison-parts { margin-top:14rpx; border-top:1rpx solid #e2e8f0; }
.mold-repair-comparison-part { padding:16rpx 0 4rpx; }
.mold-repair-comparison-part + .mold-repair-comparison-part { margin-top:12rpx; border-top:1rpx solid #e2e8f0; }
.mold-repair-comparison-part-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; min-width:0; }
.mold-repair-comparison-part-head > view { flex:1; min-width:0; display:flex; align-items:center; gap:10rpx; flex-wrap:wrap; }
.mold-repair-comparison-part-head > view text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.mold-repair-comparison-part-head > view text:last-child { padding:3rpx 9rpx; border-radius:8rpx; background:#f1f5f9; color:#475569; font-size:18rpx; }
.mold-repair-comparison-status { flex:0 1 auto; max-width:48%; padding:4rpx 10rpx; border-radius:8rpx; font-size:18rpx; line-height:1.35; font-weight:900; text-align:center; word-break:break-word; }
.mold-repair-comparison-status.is-different { background:#fff7ed; color:#c2410c; }
.mold-repair-comparison-status.is-identical { background:#ecfdf5; color:#047857; }
.mold-repair-comparison-status.is-missing { background:#f1f5f9; color:#64748b; }
.mold-repair-comparison-grid { margin-top:12rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.mold-repair-comparison-pane { min-width:0; }
.mold-repair-comparison-pane > text { display:block; margin-bottom:7rpx; color:#475569; font-size:19rpx; line-height:1.3; font-weight:900; }
.mold-repair-comparison-image-shell { width:100%; height:220rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; overflow:hidden; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.mold-repair-comparison-image { width:100%; height:100%; }
.mold-repair-comparison-state { width:100%; min-width:0; height:100%; padding:14rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8rpx; box-sizing:border-box; color:#64748b; text-align:center; }
.mold-repair-comparison-state > text { max-width:100%; font-size:18rpx; line-height:1.35; word-break:break-word; }
.mold-repair-comparison-state.is-error { color:#b91c1c; }
.mold-repair-comparison-state button { width:auto; height:46rpx; min-height:46rpx; margin:0; padding:0 12rpx; border:1rpx solid #fecaca; border-radius:8rpx; background:#fff; color:#b91c1c; display:flex; align-items:center; justify-content:center; gap:5rpx; font-size:18rpx; font-weight:900; }
.design-upload-card { margin-top:12rpx; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#f8fbff; box-shadow:0 8rpx 18rpx rgba(15,23,42,.04); }
.design-upload-head { display:flex; align-items:center; gap:12rpx; min-width:0; }
.design-upload-icon { flex:0 0 auto; width:52rpx; height:52rpx; border-radius:12rpx; background:#dcefe8; display:flex; align-items:center; justify-content:center; }
.design-upload-head > view:nth-child(2) { flex:1; min-width:0; display:grid; gap:4rpx; }
.design-upload-head > view:nth-child(2) text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.design-upload-head > view:nth-child(2) text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.design-upload-head button { position:relative; z-index:2; flex:0 0 auto; min-width:116rpx; height:48rpx; min-height:48rpx; margin:0; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; color:#1d4ed8; font-size:20rpx; font-weight:900; }
.design-upload-preview-body { margin-top:12rpx; padding-top:12rpx; border-top:1rpx solid #e2e8f0; }
.design-upload-preview-stats { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8rpx; margin-bottom:12rpx; }
.design-upload-preview-stats view { min-width:0; padding:10rpx 8rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#fff; text-align:center; }
.design-upload-preview-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.design-upload-preview-stats text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.design-upload-preview-stats text:last-child { margin-top:3rpx; color:#64748b; font-size:18rpx; }
.design-upload-preview-table-scroll { width:100%; max-width:100%; overflow-x:auto; overflow-y:hidden; }
.design-import-preview-pagination { display:flex; align-items:center; justify-content:center; gap:12rpx; margin-top:10rpx; }
.design-import-preview-page-btn { flex:0 0 auto; height:48rpx; min-height:48rpx; margin:0; padding:0 12rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; gap:4rpx; color:#2563eb; font-size:19rpx; font-weight:800; }
.design-import-preview-page-btn[disabled] { opacity:.45; }
.design-import-preview-page-label { min-width:64rpx; color:#64748b; font-size:20rpx; text-align:center; }
.design-upload-preview-empty { display:block; padding:16rpx; border:1rpx dashed #cbd5e1; border-radius:10rpx; background:#fff; color:#64748b; font-size:21rpx; }
.design-import-issues { margin:12rpx 0; padding:12rpx; border:1rpx solid #fed7aa; border-radius:12rpx; background:#fffaf5; }
.design-import-issues-head { display:flex; align-items:center; justify-content:space-between; gap:10rpx; }
.design-import-issues-head view { min-width:0; display:grid; gap:3rpx; }
.design-import-issues-head text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.design-import-issues-head text:last-child { color:#9a3412; font-size:19rpx; }
.design-import-issues-head button { flex:0 0 auto; height:44rpx; min-height:44rpx; margin:0; padding:0 10rpx; border:1rpx solid #fdba74; border-radius:8rpx; background:#fff; color:#c2410c; font-size:19rpx; }
.design-import-issue-groups { margin-bottom:0; }
.design-import-issue-group { padding:10rpx; border:1rpx solid #fde68a; border-radius:10rpx; background:#fff; }
.design-import-issue-group-drawing-anomaly { border-color:#fecaca; background:#fff1f2; }
.design-import-issue-group-automatic { border-color:#bbf7d0; background:#f0fdf4; }
.design-import-issue-group-drawing { border-color:#fde68a; background:#fffbeb; }
.design-import-issue-group-other { border-color:#cbd5e1; background:#f8fafc; }
.design-import-issue-group-head { display:flex; align-items:flex-start; justify-content:space-between; gap:8rpx; }
.design-import-issue-group-head text:first-child { color:#334155; font-size:20rpx; line-height:1.35; font-weight:900; }
.design-import-issue-group-head text:last-child { flex:0 0 auto; max-width:65%; color:#64748b; font-size:18rpx; line-height:1.35; text-align:right; word-break:break-word; }
.design-import-issue-group-drawing-anomaly .design-import-issue-group-head text:first-child { color:#b91c1c; }
.design-import-issue-group-automatic .design-import-issue-group-head text:first-child { color:#15803d; }
.design-import-issue-group-drawing .design-import-issue-group-head text:first-child { color:#b45309; }
.design-import-issue-items { margin-top:8rpx; display:grid; gap:8rpx; }
.design-import-correction-list { margin-bottom:12rpx; display:grid; gap:10rpx; }
.design-import-correction-item { display:flex; align-items:center; gap:12rpx; padding:12rpx; border:1rpx solid #fcd34d; border-radius:10rpx; background:#fffbeb; color:#92400e; font-size:20rpx; line-height:1.4; }
.design-import-correction-item > text { flex:1; min-width:0; word-break:break-word; }
.design-import-correction-item button { flex:0 0 auto; height:50rpx; min-height:50rpx; margin:0; padding:0 13rpx; border:1rpx solid #f59e0b; border-radius:8rpx; background:#fff; color:#b45309; font-size:20rpx; font-weight:900; }
.design-import-steel-editor { margin:12rpx 0; border:1rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; overflow:hidden; }
.design-import-steel-editor-head { min-height:64rpx; padding:10rpx 14rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; border-bottom:1rpx solid #bfdbfe; }
.design-import-steel-editor-head view { flex:1; min-width:0; display:grid; gap:4rpx; }
.design-import-steel-editor-head text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.design-import-steel-editor-head text:last-child { color:#64748b; font-size:19rpx; }
.design-import-steel-row { padding:14rpx; background:#fff; }
.design-import-steel-row + .design-import-steel-row { border-top:1rpx solid #dbe4ef; }
.design-import-steel-row-head { display:flex; align-items:flex-start; justify-content:space-between; gap:10rpx; }
.design-import-steel-row-head view { flex:1; min-width:0; display:grid; gap:4rpx; }
.design-import-steel-row-head text:first-child { color:#0f172a; font-size:22rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.design-import-steel-row-head text:last-child { color:#64748b; font-size:19rpx; line-height:1.35; word-break:break-word; }
.design-import-steel-row-head button { flex:0 0 auto; height:46rpx; min-height:46rpx; margin:0; padding:0 12rpx; border:1rpx solid #93c5fd; border-radius:8rpx; background:#eff6ff; color:#1d4ed8; font-size:19rpx; }
.design-import-steel-control-grid,.design-import-steel-dimension-grid { margin-top:12rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; }
.design-import-steel-control-grid.secondary { grid-template-columns:minmax(0, 1fr); }
.design-import-steel-field { min-width:0; }
.design-import-steel-field > text { display:block; margin-bottom:6rpx; color:#475569; font-size:19rpx; font-weight:800; }
.design-import-steel-field > input,.design-import-steel-picker { width:100%; height:54rpx; min-height:54rpx; padding:0 12rpx; border:1rpx solid #cbd5e1; border-radius:8rpx; background:#f8fafc; color:#0f172a; font-size:21rpx; box-sizing:border-box; }
.design-import-steel-picker { display:flex; align-items:center; justify-content:space-between; gap:8rpx; }
.design-import-steel-picker text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.design-import-table-editor,.design-import-table-picker { width:100%; height:54rpx; min-height:54rpx; margin:0; padding:0 8rpx; border:1rpx solid #bfdbfe; border-radius:6rpx; background:#f8fbff; font-size:19rpx; line-height:1.3; box-sizing:border-box; }
.design-import-table-editor { color:#0f172a; }
.design-import-table-editor[disabled] { opacity:.6; }
.design-import-table-picker { display:flex; align-items:center; justify-content:space-between; gap:5rpx; }
.design-import-table-picker text { flex:1; min-width:0; color:#1d4ed8; font-size:19rpx; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.design-import-calculation-process-cell { min-width:0; padding:10rpx; border-right:1rpx solid #e2e8f0; box-sizing:border-box; }
.design-import-calculation-process-cell:last-child { border-right:0; }
.design-import-calculation-process { width:100%; min-width:0; display:grid; gap:4rpx; }
.design-import-calculation-process-line { min-width:0; display:grid; grid-template-columns:108rpx minmax(0,1fr); gap:6rpx; align-items:start; line-height:1.35; }
.design-import-calculation-process-cell text { display:block; min-width:0; padding:0; border-right:0; font-size:19rpx !important; line-height:1.35; box-sizing:border-box; }
.design-import-calculation-process-label { color:#64748b !important; font-weight:700 !important; white-space:nowrap; }
.design-import-calculation-process-formula { min-width:0; color:#334155 !important; font-weight:500 !important; word-break:break-word; overflow-wrap:anywhere; }
.design-import-calculation-process-empty { color:#64748b; font-size:19rpx; }
.design-import-steel-summary { min-width:0; padding:10rpx 12rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#f8fafc; display:grid; gap:4rpx; color:#475569; font-size:19rpx; line-height:1.35; word-break:break-word; }
.design-import-rematch { margin-top:12rpx; padding:12rpx; border:1rpx solid #fed7aa; border-radius:10rpx; background:#fff7ed; color:#9a3412; display:flex; align-items:center; justify-content:space-between; gap:10rpx; font-size:20rpx; }
.design-import-rematch button { flex:0 0 auto; height:48rpx; min-height:48rpx; margin:0; padding:0 14rpx; border:1rpx solid #fdba74; border-radius:8rpx; background:#fff; color:#c2410c; font-size:20rpx; }
.design-import-rematch button[disabled] { opacity:.55; }
.design-upload-actions { margin-top:12rpx; display:flex; justify-content:flex-end; }
.design-tech-panel { margin:12rpx 0; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; overflow:hidden; }
.design-tech-head { min-height:58rpx; padding:0 14rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.design-tech-head text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.design-tech-head text:last-child { color:#64748b; font-size:19rpx; }
.design-tech-list { padding:12rpx 14rpx; display:grid; gap:8rpx; }
.design-tech-list text { color:#0f172a; font-size:20rpx; line-height:1.45; word-break:break-word; }
.design-approval-card { margin-top:14rpx; padding:16rpx; border:1rpx solid #fed7aa; border-radius:12rpx; background:#fff7ed; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.design-approval-card > view { flex:1; min-width:0; display:grid; gap:6rpx; }
.design-approval-card > view text:first-child { color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; }
.design-approval-card > view text:last-child { color:#475569; font-size:21rpx; line-height:1.45; word-break:break-word; }
.design-approval-card button { flex:0 0 auto; min-width:156rpx; height:62rpx; min-height:62rpx; margin:0; padding:0 18rpx; border:0; border-radius:12rpx; background:#3f7568; color:#fff; font-size:22rpx; font-weight:900; }
.typing-bubble { min-width:104rpx; }
.typing-dots { height:18rpx; display:flex; align-items:center; gap:8rpx; }
.typing-dots view { width:10rpx; height:10rpx; border-radius:50%; background:#94a3b8; animation:typingPulse 1.2s ease-in-out infinite; }
.typing-dots view:nth-child(2) { animation-delay:.16s; }
.typing-dots view:nth-child(3) { animation-delay:.32s; }
@keyframes typingPulse { 0%,80%,100% { opacity:.35; transform:translateY(0); } 40% { opacity:1; transform:translateY(-5rpx); } }
.bottom-anchor { height:24rpx; }
.input-bar { position:fixed; left:0; right:0; bottom:0; z-index:40; display:flex; align-items:flex-end; gap:18rpx; padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; box-shadow:0 -8rpx 24rpx rgba(15,23,42,.06); }
.textbox { flex:1; min-width:0; min-height:40px; max-height:220px; padding:10rpx 16rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; overflow-y:auto; }
.message-input { width:100%; height:24px; min-height:24px; padding:0; border:0; background:transparent; font-size:27rpx; line-height:24px; color:#0f172a; }
.message-input-placeholder { color:#94a3b8; font-size:27rpx; }
.send-btn { flex:0 0 auto; width:132rpx; height:40px; min-height:40px; margin:0; padding:0; border:0; border-radius:16rpx; background:#2563eb; color:#fff; font-size:27rpx; font-weight:900; }
.send-btn[disabled],.round-send[disabled] { background:#e5e7eb; color:#94a3b8; opacity:1; }
.session-drawer { width:560rpx; max-width:82vw; height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.dialog-panel { width:calc(100vw - 48rpx); max-width:1280rpx; max-height:86vh; border-radius:14rpx; background:#fff; overflow:hidden; box-shadow:0 26rpx 80rpx rgba(15,23,42,.22); display:flex; flex-direction:column; }
.density-dialog-panel { max-width:980rpx; }
.dialog-head { flex:0 0 auto; min-height:92rpx; padding:0 28rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.dialog-head > text,.dialog-head > view text:last-child { color:#0f172a; font-size:30rpx; line-height:1.25; font-weight:900; }
.dialog-head > view { display:grid; gap:3rpx; }
.dialog-kicker { color:#64748b !important; font-size:20rpx !important; font-weight:500 !important; }
.dialog-close { width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; }
.dialog-toolbar { flex:0 0 auto; padding:18rpx 28rpx 10rpx; display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; box-sizing:border-box; }
.dialog-search { flex:1 1 280rpx; height:62rpx; min-width:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.density-search { flex:0 1 260rpx; }
.dialog-search input { flex:1; min-width:0; height:58rpx; color:#0f172a; font-size:22rpx; }
.dialog-picker { flex:0 0 160rpx; height:62rpx; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; color:#0f172a; font-size:22rpx; line-height:62rpx; box-sizing:border-box; }
.dialog-primary-btn,.dialog-light-btn,.dialog-outline-btn,.dialog-icon-btn { height:62rpx; min-height:62rpx; margin:0; padding:0 24rpx; border-radius:9rpx; font-size:22rpx; font-weight:900; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.dialog-primary-btn { border:0; background:#409eff; color:#fff; }
.dialog-light-btn { border:1rpx solid #dbe4ef; background:#fff; color:#334155; }
.dialog-outline-btn { border:1rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.dialog-icon-btn { width:62rpx; padding:0; border:1rpx solid #dbe4ef; background:#fff; }
.dialog-table-scroll { flex:1 1 auto; min-height:260rpx; max-height:60vh; padding:0 28rpx; box-sizing:border-box; }
.dialog-table { min-width:1240rpx; border-top:1rpx solid #e2e8f0; }
.density-dialog-table { min-width:900rpx; }
.dialog-table-row { min-height:74rpx; display:grid; align-items:center; border-bottom:1rpx solid #e2e8f0; }
.design-order-dialog-table .dialog-table-row { grid-template-columns:1.4fr 1fr .7fr .7fr .8fr .95fr 1.1fr .8fr 1fr .6fr; }
.density-dialog-table .dialog-table-row { grid-template-columns:1.15fr .8fr 1.25fr 1.25fr .9fr; }
.dialog-table-row text { min-width:0; padding:0 14rpx; color:#334155; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.dialog-table-head { min-height:58rpx; background:#f8fafc; }
.dialog-table-head text { color:#0f172a; font-size:21rpx; font-weight:900; }
.dialog-status { display:inline-block; max-width:100%; padding:4rpx 12rpx !important; border-radius:999rpx; background:#eaf2ff; color:#2563eb !important; font-weight:900; }
.link-text { color:#0052b8 !important; font-weight:900; }
.danger-text { color:#ef4444 !important; font-weight:900; }
.density-actions { display:flex; align-items:center; gap:18rpx; }
.density-actions text { padding:0; }
.dialog-empty,.dialog-error { padding:24rpx 14rpx; color:#64748b; font-size:23rpx; }
.dialog-error { margin:0 0 18rpx; border:1rpx solid #fecaca; border-radius:10rpx; background:#fef2f2; color:#b91c1c; }
.dialog-footer { flex:0 0 auto; min-height:70rpx; padding:0 28rpx; border-top:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:flex-end; color:#334155; font-size:22rpx; box-sizing:border-box; }
.approval-panel { width:100vw; max-height:76vh; border-radius:22rpx 22rpx 0 0; background:#fff; overflow:hidden; display:flex; flex-direction:column; box-shadow:0 -20rpx 60rpx rgba(15,23,42,.2); }
.approval-head { flex:0 0 auto; min-height:92rpx; padding:0 28rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.approval-head > view { min-width:0; display:grid; gap:4rpx; }
.approval-head text:last-child { color:#0f172a; font-size:30rpx; line-height:1.25; font-weight:900; }
.approval-kicker { color:#64748b !important; font-size:20rpx !important; font-weight:500 !important; }
.approval-body { flex:1 1 auto; min-height:0; padding:20rpx 28rpx; overflow:auto; box-sizing:border-box; }
.approval-stats { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10rpx; }
.approval-stats view { min-width:0; padding:14rpx 10rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; text-align:center; }
.approval-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-stats text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.approval-stats text:last-child { margin-top:4rpx; color:#64748b; font-size:19rpx; }
.approval-summary { margin-top:14rpx; padding:14rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#fff; display:grid; gap:5rpx; }
.approval-summary text:first-child { color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.approval-summary text:last-child { color:#64748b; font-size:21rpx; line-height:1.35; word-break:break-word; }
.approval-type-group { margin-top:14rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; }
.approval-type { min-width:0; min-height:78rpx; margin:0; padding:10rpx 8rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:grid; gap:4rpx; text-align:left; box-sizing:border-box; }
.approval-type.active { border-color:#3f7568; background:#edf7f3; }
.approval-type:disabled { opacity:.45; }
.approval-type text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; line-height:1.2; }
.approval-type text:last-child { color:#64748b; font-size:18rpx; line-height:1.25; }
.approval-delivery { margin-top:14rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; }
.approval-delivery-head { display:flex; align-items:center; gap:5rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.approval-delivery-head text:last-child { color:#dc2626; }
.approval-delivery-picker { min-height:66rpx; margin-top:10rpx; padding:0 14rpx; border:1rpx solid #cbd5e1; border-radius:9rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.approval-delivery-value,.approval-delivery-placeholder { min-width:0; font-size:24rpx; }
.approval-delivery-value { color:#0f172a; font-weight:700; }
.approval-delivery-placeholder { color:#94a3b8; }
.approval-delivery-help { display:block; margin-top:8rpx; color:#64748b; font-size:19rpx; line-height:1.35; }
.approval-flow-card { margin-top:14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; overflow:hidden; }
.approval-flow-head { min-height:72rpx; padding:0 14rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.approval-flow-head > view { min-width:0; display:grid; gap:3rpx; }
.approval-flow-head > view text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.approval-flow-head > view text:last-child { color:#64748b; font-size:19rpx; }
.approval-node-list { padding:12rpx 14rpx; display:grid; gap:10rpx; }
.approval-node { min-height:70rpx; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.approval-node > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.approval-node > view text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.approval-node > view text:last-child { color:#64748b; font-size:19rpx; line-height:1.35; }
.approval-picker { min-width:160rpx; max-width:260rpx; height:54rpx; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:9rpx; background:#eff6ff; color:#1d4ed8; font-size:21rpx; font-weight:900; line-height:54rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.approval-auto { flex:0 0 auto; color:#64748b; font-size:20rpx; }
.approval-empty,.approval-error { padding:18rpx 14rpx; color:#64748b; font-size:21rpx; }
.approval-error { color:#b91c1c; background:#fef2f2; }
.approval-remark { width:100%; min-height:104rpx; margin-top:14rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; color:#0f172a; font-size:24rpx; line-height:1.45; box-sizing:border-box; }
.approval-footer { flex:0 0 auto; min-height:88rpx; padding:14rpx 28rpx calc(14rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:flex-end; gap:12rpx; box-sizing:border-box; }
.approval-idle-cell { width:100%; min-width:0; display:flex; align-items:center; gap:8rpx; flex-wrap:wrap; }
.approval-idle-label { display:grid; gap:3rpx; color:#166534; font-size:20rpx; line-height:1.3; }
.approval-idle-label text { color:#166534 !important; font-weight:800 !important; }
.approval-idle-trigger,.approval-idle-release { width:auto; min-height:44rpx; height:44rpx; margin:0; padding:0 12rpx; border-radius:999rpx; font-size:19rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.approval-idle-trigger { border:1rpx solid #fdba74; background:#fff7ed; color:#ea580c; }
.approval-idle-release { border:1rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.approval-idle-trigger[disabled],.approval-idle-release[disabled] { opacity:.55; }
.idle-decision-dialog { width:640rpx; max-width:92vw; max-height:78vh; border-radius:18rpx; background:#fff; box-shadow:0 30rpx 80rpx rgba(15,23,42,.22); display:flex; flex-direction:column; overflow:hidden; }
.idle-decision-head { flex:0 0 auto; padding:20rpx 20rpx 16rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.idle-decision-head view { min-width:0; display:grid; gap:6rpx; }
.idle-decision-head view text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.idle-decision-head view text:last-child { color:#ea580c; font-size:21rpx; line-height:1.4; word-break:break-word; }
.idle-decision-body { flex:1; min-height:0; max-height:56vh; padding:16rpx 20rpx; box-sizing:border-box; }
.idle-candidate-card { padding:16rpx 0; border-bottom:1rpx solid #e2e8f0; display:grid; gap:8rpx; }
.idle-candidate-card:last-child { border-bottom:0; }
.idle-candidate-title { color:#0f172a; font-size:24rpx; font-weight:900; }
.idle-candidate-detail { color:#334155; font-size:22rpx; line-height:1.45; word-break:break-word; }
.idle-candidate-note { color:#64748b; font-size:20rpx; line-height:1.4; word-break:break-word; }
.idle-candidate-actions { display:flex; align-items:center; justify-content:flex-end; gap:10rpx; }
.idle-candidate-actions button,.idle-decision-footer button { width:auto; height:50rpx; min-height:50rpx; margin:0; padding:0 18rpx; border:0; border-radius:10rpx; background:#2563eb; color:#fff; font-size:22rpx; font-weight:900; }
.idle-candidate-actions button:last-child { background:#eff6ff; color:#2563eb; border:1rpx solid #bfdbfe; }
.idle-decision-footer { flex:0 0 auto; padding:14rpx 20rpx 20rpx; border-top:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.idle-decision-footer text { flex:1; min-width:0; color:#b91c1c; font-size:20rpx; line-height:1.35; }
.idle-decision-footer button { background:#f1f5f9; color:#334155; border:1rpx solid #cbd5e1; }
.idle-candidate-actions button[disabled],.idle-decision-footer button[disabled] { opacity:.55; }
.density-form { flex:0 0 auto; margin:0 28rpx 14rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; }
.density-form input { flex:1 1 180rpx; height:60rpx; min-width:0; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; color:#0f172a; font-size:22rpx; box-sizing:border-box; }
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
.session-group { margin-bottom:18rpx; overflow:visible; }
.session-group-title { display:block; padding:8rpx 14rpx 10rpx; color:#94a3b8; font-size:21rpx; line-height:1.35; }
.session-item { position:relative; min-height:72rpx; padding:12rpx 8rpx 12rpx 18rpx; border-radius:14rpx; display:flex; align-items:center; gap:8rpx; background:transparent; overflow:visible; }
.session-item.active { background:#eaf2ff; }
.session-item.has-open-actions { z-index:50; }
.session-item-main { flex:1; min-width:0; }
.session-title { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.session-time { display:block; margin-top:4rpx; color:#94a3b8; font-size:21rpx; }
.design-history-action-wrap { position:relative; z-index:40; flex:0 0 auto; width:54rpx; height:54rpx; display:flex; align-items:center; justify-content:center; }
.design-history-more { width:48rpx; height:48rpx; min-height:48rpx; margin:0; padding:0; border:0; border-radius:50%; background:transparent; display:flex; align-items:center; justify-content:center; }
.design-history-more::after,.design-history-menu button::after { display:none; }
.design-history-more:active { background:#e2e8f0; }
.design-history-menu { position:absolute; top:52rpx; right:0; z-index:100; display:flex; flex-direction:column; width:178rpx; min-width:178rpx; padding:8rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background-color:#fff; box-shadow:0 16rpx 42rpx rgba(15,23,42,.16); box-sizing:border-box; }
.design-history-menu button { flex:0 0 58rpx; width:100%; height:58rpx; min-height:58rpx; margin:0; padding:0 12rpx; border:0; border-radius:10rpx; background:transparent; display:flex; align-items:center; justify-content:flex-start; gap:10rpx; color:#334155; font-size:23rpx; line-height:58rpx; font-weight:800; box-sizing:border-box; }
.design-history-menu button:active { background:#f1f5f9; }
.design-history-menu button text { color:#334155; font-size:23rpx; font-weight:800; }
.design-history-menu button.danger text { color:#dc2626; }
button::after { border:0; }
@media screen and (max-width:480px) {
  .summary-card,.detail-stats { grid-template-columns:1fr; }
  .summary-card view { border-right:0; border-bottom:1rpx solid #e2e8f0; }
  .bubble-wrap { max-width:calc(100% - 88rpx); }
}
</style>
