<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <view class="icon-btn menu-btn" role="button" aria-label="打开工作台菜单" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </view>
      <view class="chat-title-wrap">
        <text class="chat-title">{{ managerLabel }}工作台</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
      <agent-notification-bell
        :role-resident="managerRoleKey"
        :role-notifications="roleNotifications"
        :mark-role-notification-read="markManagerRoleNotificationRead"
        :clear-role-notification-list="clearManagerRoleNotifications"
        :refresh-role-notification-list="refreshManagerRoleNotifications"
        @open="handleManagerNotificationOpen"
      />
    </view>

    <view class="mode-tabs">
      <view :class="modeClass('todo')" role="tab" :aria-selected="modeClass('todo') === 'mode-tab active'" @click="openTodo">
        <uni-icons type="checkbox" size="16" color="#334155" />
        <text>待办事项</text>
      </view>
      <view :class="modeClass('orderCenter')" role="tab" :aria-selected="modeClass('orderCenter') === 'mode-tab active'" @click="openOrderCenter">
        <uni-icons type="list" size="16" color="#334155" />
        <text>订单中心</text>
      </view>
      <view :class="modeClass('chat')" role="tab" :aria-selected="modeClass('chat') === 'mode-tab active'" @click="startNewChat">
        <uni-icons type="plusempty" size="16" color="#334155" />
        <text>新对话</text>
      </view>
    </view>

    <scroll-view class="content-scroll" scroll-y :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="content-inner">
        <view v-if="currentMode === 'todo'" class="todo-page">
          <view class="page-title-row todo-title-row">
            <text class="view-title">{{ managerLabel }}待办事项</text>
          </view>

          <view v-if="managerRoleKey !== 'mold_manager'" class="drawing-anomaly-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">图纸型号异常待办</text>
                <text class="panel-subtitle">{{ drawingAnomalySubtitle }}</text>
              </view>
              <button class="small-btn app-refresh-button" :disabled="drawingAnomalyLoading" @click="loadDrawingAnomalyTodos">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
            <view class="drawing-anomaly-filters">
              <view class="drawing-anomaly-search">
                <uni-icons type="search" size="16" color="#64748b" />
                <input v-model="drawingAnomalyKeyword" placeholder="搜索标题、异常说明、订单号、项目号、模具号、零件号或加工方" />
              </view>
            </view>
            <view v-if="drawingAnomalyError && !filteredDrawingAnomalyRows.length" class="state-card error">{{ drawingAnomalyError }}</view>
            <view v-else-if="filteredDrawingAnomalyRows.length" class="drawing-anomaly-list">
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

          <view class="approval-panel approval-panel-primary">
            <view class="approval-head">
              <view class="approval-icon">
                <uni-icons type="checkbox" size="18" color="#2563eb" />
              </view>
              <view>
                <text class="panel-title">审批工具</text>
                <text class="panel-subtitle">{{ managerLabel }}审批待处理 {{ approvalToolRows.length }} / {{ approvalTotalText }}</text>
              </view>
              <button class="small-btn app-refresh-button" :disabled="approvalLoading" @click="loadApprovalInbox">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
            <view class="approval-body">
              <view class="approval-group-title">
                <view>
                  <text>待审批单据</text>
                  <text>点击单据进入审批详情</text>
                </view>
                <text>{{ approvalToolRows.length }} 项</text>
              </view>
              <view v-if="approvalLoading && !approvalToolRows.length" class="state-card">正在读取审批待办...</view>
              <view v-else-if="!approvalToolRows.length" class="state-card">暂无需要审批的单据。</view>
              <view v-else class="approval-chip-list">
                <button
                  v-for="row in approvalToolRows"
                  :key="approvalKey(row)"
                  class="approval-chip"
                  @click="openRoleQueueTask(row)"
                >
                  <view class="approval-chip-icon">
                    <uni-icons type="list" size="18" color="#2563eb" />
                  </view>
                  <view class="approval-chip-copy">
                    <view class="approval-chip-head">
                      <text class="approval-chip-title">{{ approvalTitle(row) }}</text>
                      <text v-if="approvalMaterialType(row)" :class="['approval-material-type', `type-${approvalMaterialKind(row)}`]">{{ approvalMaterialType(row) }}</text>
                    </view>
                    <text class="approval-chip-no">{{ approvalRequestNo(row) }}</text>
                  </view>
                  <uni-icons type="right" size="16" color="#94a3b8" />
                </button>
              </view>
            </view>
          </view>

          <view class="approval-history-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">审批已处理记录</text>
                <text class="panel-subtitle">查看本人已处理的审批及处理意见</text>
              </view>
              <view class="panel-actions">
              <button class="small-btn app-refresh-button" :disabled="approvalHistoryLoading" @click="loadApprovalHistory">
                  <uni-icons type="refreshempty" size="15" color="#334155" />
                  <text>刷新</text>
                </button>
                <button class="small-btn" @click="toggleApprovalHistory">
                  <text>{{ approvalHistoryOpen ? '收起' : '展开' }}</text>
                  <uni-icons :type="approvalHistoryOpen ? 'top' : 'bottom'" size="15" color="#334155" />
                </button>
              </view>
            </view>
            <view v-if="approvalHistoryOpen" class="approval-history-body">
              <view v-if="approvalHistoryRows.length" class="approval-history-search">
                <uni-search-bar v-model="approvalHistoryQuery" radius="14" placeholder="搜索单号、标题、节点或审批意见" cancel-button="none" />
              </view>
              <view v-if="approvalHistoryLoading" class="state-card">正在读取审批记录...</view>
              <view v-else-if="approvalHistoryError" class="state-card error">{{ approvalHistoryError }}</view>
              <view v-else-if="!filteredApprovalHistoryRows.length" class="state-card">暂无已处理的审批记录。</view>
              <view v-else class="approval-history-list">
                <view v-for="item in filteredApprovalHistoryRows" :key="approvalHistoryKey(item)" class="approval-history-item" @click="openApprovalHistoryDetail(item)">
                  <view class="approval-history-item-head">
                    <text :class="approvalHistoryActionClass(item)">{{ approvalHistoryActionLabel(item) }}</text>
                    <text>{{ formatTime(firstText(item.actionTime, item.action_time, item.createdAt, item.created_at)) }}</text>
                  </view>
                  <text class="approval-history-item-title">{{ displayValue(firstText(item.title, item.businessNo, item.business_no), '审批记录') }}</text>
                  <text class="approval-history-item-meta">{{ approvalHistoryMeta(item) }}</text>
                  <text class="approval-history-item-comment">{{ firstText(item.comment, item.opinion, item.remark, '未填写审批意见') }}</text>
                  <button class="approval-history-detail-link" :disabled="approvalDetailLoading" @click.stop="openApprovalHistoryDetail(item)">
                    <text>查看详情</text>
                    <uni-icons type="right" size="14" color="#2563eb" />
                  </button>
                </view>
              </view>
            </view>
          </view>

          <view v-if="managerRoleKey !== 'mold_manager' && (qualityDispatchLoading || qualityDispatchError || qualityDispatchRows.length)" class="quality-dispatch-panel">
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
                      <text>{{ step.note || ' ' }}</text>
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

          <view v-if="managerRoleKey === 'mold_manager' || roleQueueError || visibleRoleTasks.length" class="erp-panel">
            <view class="task-panel">
              <view class="panel-head">
                <view>
                  <text class="panel-title">当前待办任务</text>
                  <text class="panel-subtitle">{{ visibleRoleTasks.length ? `${visibleRoleTasks.length} 项需要处理` : '没有需要处理的任务卡' }}</text>
                </view>
                <view class="panel-actions">
              <button v-if="managerRoleKey !== 'mold_manager'" class="small-btn app-refresh-button" :disabled="erpTodoLoading" @click="loadErpRoleTodos">
                    <uni-icons type="refreshempty" size="15" color="#334155" />
                    <text>ERP刷新</text>
                  </button>
              <button class="small-btn app-refresh-button" :disabled="roleQueueLoading" @click="loadRoleQueue">
                    <uni-icons type="refreshempty" size="15" color="#334155" />
                    <text>刷新</text>
                  </button>
                </view>
              </view>
              <view v-if="roleQueueError" class="state-card error">{{ roleQueueError }}</view>
              <view v-else-if="roleQueueLoading && !visibleRoleTasks.length" class="state-card">正在读取当前待办...</view>
              <view v-else-if="!visibleRoleTasks.length" class="empty-card">
                <uni-icons type="list" size="19" color="#64748b" />
                <view>
                  <text>暂无待办任务</text>
                  <text>当前没有需要审批的设计单，设计审批通知请查看右上角铃铛。</text>
                </view>
              </view>
              <view v-else class="task-list">
                <button v-for="task in visibleRoleTasks" :key="taskKey(task)" class="task-card" @click="openRoleQueueTask(task)">
                  <view>
                    <text>{{ displayValue(firstText(task.title, task.name, approvalRequestNo(task)), '设计主管任务') }}</text>
                    <text>{{ displayValue(firstText(task.summary, task.description, approvalTitle(task)), '待处理') }}</text>
                  </view>
                  <text v-if="isAttachedOrderCostingTask(task)" class="task-action-label">进入核价</text>
                  <uni-icons type="right" size="15" color="#94a3b8" />
                </button>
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
                <text class="panel-title">设计主管订单中心</text>
                <text class="panel-subtitle">{{ designOrderGroups.length }} 个模号分组，{{ orderRows.length }} 个单据</text>
              </view>
              <button class="icon-refresh app-refresh-button" :disabled="orderLoading" @click="loadDesignOrders">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>

            <view v-if="orderError" class="state-card error">{{ orderError }}</view>
            <view v-else-if="orderLoading && !orderRows.length" class="state-card">正在加载设计订单...</view>
            <view v-else-if="!orderRows.length" class="state-card">当前暂无可展示的设计订单。</view>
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
                              <text>数量</text>
                              <text>{{ orderMaterialKind(row, orderDetails[designOrderId(row)]) === 'steel' ? '材质' : '图纸' }}</text>
                              <text>闲置匹配</text>
                              <text>状态</text>
                              <text v-if="orderMaterialKind(row, orderDetails[designOrderId(row)]) === 'steel'">修改原因</text>
                            </view>
                            <view v-if="!detailItems(orderDetails[designOrderId(row)]).length" class="detail-empty">当前单据暂无可展示的物料明细。</view>
                            <view v-for="(item, index) in detailItems(orderDetails[designOrderId(row)])" :key="`${designOrderId(row)}-${index}`" :class="['detail-row', orderDetailKindClass(row, orderDetails[designOrderId(row)])]">
                              <text>{{ displayValue(firstText(item.seq, item.lineNo, item.line_no, index + 1)) }}</text>
                              <text>{{ displayValue(firstText(item.materialNo, item.material_no, item.code)) }}</text>
                              <text>{{ displayValue(firstText(item.materialName, item.material_name, item.name)) }}</text>
                              <text>{{ displayValue(firstText(item.specification, item.spec)) }}</text>
                              <text>{{ displayValue(firstText(item.quantity, item.qty)) }}</text>
                              <text v-if="orderMaterialKind(row, orderDetails[designOrderId(row)]) === 'steel'">{{ itemMaterialMark(item) }}</text>
                              <view v-else class="detail-cell drawing-cell">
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
                              <text v-if="orderMaterialKind(row, orderDetails[designOrderId(row)]) === 'steel'">{{ itemChangeReason(item) }}</text>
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
                <view v-for="group in designManagerPromptGroups" :key="group.title" class="prompt-group">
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
                <button class="quick-action-btn" @click="openOrderCenter">
                  <uni-icons type="list" size="15" color="#475569" />
                  <text>查看设计订单</text>
                </button>
                <button class="quick-action-btn" @click="openDensityPage">
                  <uni-icons type="plusempty" size="15" color="#475569" />
                  <text>添加新材质</text>
                </button>
                <button class="quick-action-btn" @click="prepareRepairUpload">
                  <uni-icons type="upload" size="15" color="#475569" />
                  <text>修改图纸</text>
                </button>
                <button class="quick-action-btn" @click="sendSuggestedPrompt('库存查询')">
                  <uni-icons type="search" size="15" color="#475569" />
                  <text>库存查询</text>
                </button>
              </view>
              <textarea
                v-model="inputText"
                class="home-input"
                auto-height
                maxlength="-1"
                confirm-type="send"
                placeholder="上传料单后可提交设计审批，也可以输入审批、风险或订单问题..."
                placeholder-class="home-input-placeholder"
                @confirm="sendMessage"
              />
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
                <button class="round-send-btn" :disabled="!canSend" @click="sendMessage">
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

          <view v-if="loading && !messages.length" class="state-card">加载设计主管工作台中...</view>

          <DesignUploadProgressCard v-if="currentMode === 'chat'" :progress="designUploadProgress" />

          <view
            v-for="(message, index) in messages"
            :id="`msg-${index}`"
            :key="messageKey(message, index)"
            :class="message.role === 'user' ? 'message-row is-user' : 'message-row'"
          >
            <view v-if="message.role !== 'user'" class="avatar">AI</view>
            <view class="message-main">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '设计主管' : '设计主管助手' }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
                <text v-if="message.role === 'user'" class="me-badge">我</text>
              </view>
              <view :class="message.role === 'user' ? 'bubble user-bubble' : 'bubble ai-bubble'">
                <text v-if="message.content" class="message-text">{{ message.content }}</text>
                <view v-if="visibleMessageWidgets(message).length" class="widget-list">
                  <view v-for="(widget, widgetIndex) in visibleMessageWidgets(message)" :key="`widget-${index}-${widgetIndex}`" :class="widgetIsDeduplicated(widget) ? 'widget-card is-deduplicated' : 'widget-card'">
                    <text>{{ displayValue(firstText(widget.title, widget.label), 'AI 结果') }}</text>
                    <text>{{ widgetIsDeduplicated(widget) ? widgetDeduplicatedMessage(widget) : displayValue(firstText(widget.description, widget.summary), '') }}</text>
                    <view v-for="(section, sectionIndex) in widgetSections(widget)" :key="`section-${index}-${widgetIndex}-${sectionIndex}`" class="widget-section">
                      <view class="widget-section-head">
                        <text>{{ widgetSectionTitle(section) }}</text>
                        <text v-if="widgetRows(section).length">{{ widgetRows(section).length }} 条</text>
                      </view>
                      <scroll-view v-if="widgetRows(section).length" class="widget-table-scroll" scroll-x>
                        <view class="widget-table" :style="widgetTableStyle(section)">
                          <view class="widget-row widget-head" :style="widgetRowStyle(section)">
                            <text v-for="column in widgetColumns(section)" :key="column.key">{{ column.label }}</text>
                          </view>
                          <view v-for="(row, rowIndex) in widgetRows(section)" :key="`widget-row-${rowIndex}`" class="widget-row" :style="widgetRowStyle(section)">
                            <text v-for="column in widgetColumns(section)" :key="column.key">{{ cellText(row[column.key]) }}</text>
                          </view>
                        </view>
                      </scroll-view>
                    </view>
                  </view>
                </view>
                <view v-if="isDesignImportInteraction(message.interaction)" class="design-upload-card">
                  <view class="design-upload-head">
                    <view class="design-upload-icon">
                      <uni-icons type="list" size="18" color="#3f7568" />
                    </view>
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
                       <text v-for="(requirement, requirementIndex) in designImportTechRequirements(message.interaction).requirements" :key="`requirement-${requirementIndex}`">{{ requirementIndex + 1 }}. {{ requirement }}</text>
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
                          <text>{{ isStockPrepareSheetType(designImportSheetType(message.interaction)) ? '备料明细修正' : '钢料明细修正' }}</text>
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
                    <text>请确认新模、返修或改模，再按对应审批流程添加审批人员。</text>
                  </view>
                  <button :disabled="designImportSubmitting || designImportIsProcessing(message.interaction)" @click="openDesignImportConfirm(message.interaction)">
                    {{ designImportIsProcessing(message.interaction) ? '图纸处理中' : (designImportSubmitting ? '提交中' : '配置审批流') }}
                  </button>
                </view>
              </view>
            </view>
          </view>

          <view v-if="sending" class="message-row">
            <view class="avatar">AI</view>
            <view class="bubble ai-bubble typing-bubble">
              <view class="typing-dots">
                <text></text>
                <text></text>
                <text></text>
              </view>
            </view>
          </view>
          <view id="bottom-anchor" class="bottom-anchor" />
        </view>
      </view>
    </scroll-view>

    <view v-if="currentMode === 'chat' && messages.length" class="input-bar">
      <view class="quick-action-row chat-quick-action-row">
        <button class="quick-action-btn" @click="openOrderCenter">
          <uni-icons type="list" size="15" color="#475569" />
          <text>查看设计订单</text>
        </button>
        <button class="quick-action-btn" @click="openDensityPage">
          <uni-icons type="plusempty" size="15" color="#475569" />
          <text>添加新材质</text>
        </button>
        <button class="quick-action-btn" @click="prepareRepairUpload">
          <uni-icons type="upload" size="15" color="#475569" />
          <text>修改图纸</text>
        </button>
        <button class="quick-action-btn" @click="sendSuggestedPrompt('库存查询')">
          <uni-icons type="search" size="15" color="#475569" />
          <text>库存查询</text>
        </button>
      </view>
      <view class="chat-tools-row legacy-chat-tools-row">
        <view class="sheet-toggle compact">
          <button :class="designSheetType === 'hardware' ? 'active' : ''" @click="changeDesignSheetType('hardware')">五金</button>
          <button :class="designSheetType === 'steel' ? 'active' : ''" @click="changeDesignSheetType('steel')">钢料</button>
          <button :class="designSheetType === 'stock_prepare' ? 'active' : ''" @click="changeDesignSheetType('stock_prepare')">备料</button>
        </view>
        <view class="business-toggle compact">
          <button :class="designBusinessType === 'new_model' ? 'active' : ''" :disabled="isStockPrepareSheetType(designSheetType)" @click="changeDesignBusinessType('new_model')">新模</button>
          <button :class="designBusinessType === 'repair_other' ? 'active' : ''" :disabled="isStockPrepareSheetType(designSheetType)" @click="changeDesignBusinessType('repair_other')">修图改图</button>
        </view>
        <button class="attach-btn compact" :disabled="sending" @click="chooseDesignFile()">
          <uni-icons type="paperclip" size="17" color="#2563eb" />
        </button>
        <button class="round-send-btn chat-round-send" :disabled="!canSend" @click="sendMessage">
          <uni-icons type="up" size="22" color="#fff" />
        </button>
      </view>
      <view class="chat-input-row">
        <view class="textbox">
          <textarea
            v-model="inputText"
            class="message-input"
            auto-height
            maxlength="-1"
            :adjust-position="true"
            confirm-type="send"
            placeholder="输入设计主管相关问题，或上传料单后发送..."
            placeholder-class="message-input-placeholder"
            @confirm="sendMessage"
          />
        </view>
        <button class="send-btn" :disabled="!canSend" @click="sendMessage">
          <uni-icons type="up" size="22" color="#fff" />
        </button>
      </view>
      <view v-if="selectedFile" class="file-chip">
        <text>{{ selectedFileChipText }}：{{ selectedFile.name }}</text>
        <button @click="selectedFile = null">
          <uni-icons type="closeempty" size="14" color="#64748b" />
        </button>
      </view>
    </view>

    <uni-popup ref="designImportConfirmPopup" type="bottom" :safe-area="false" background-color="#ffffff">
      <view class="design-import-popup">
        <view class="design-import-popup-head">
          <view>
            <text class="design-import-kicker">设计导入确认</text>
            <text>提交设计审批</text>
          </view>
          <button class="drawer-close" @click="closeDesignImportConfirm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view class="design-import-popup-body" scroll-y>
          <view class="design-import-stats">
            <view><text>{{ designImportSheetTypeLabel(activeDesignImportInteraction) }}</text><text>业务类型</text></view>
            <view><text>{{ designImportPreviewRows(activeDesignImportInteraction).length }}</text><text>物料行数</text></view>
            <view><text>{{ designImportTotalQuantity(activeDesignImportInteraction) }}</text><text>合计数量</text></view>
          </view>
          <view class="design-import-summary">
            <text>{{ designImportFileName(activeDesignImportInteraction) }}</text>
            <text>{{ designImportSubtitle(activeDesignImportInteraction) }}</text>
          </view>
          <template v-if="!designImportIsChangeSubmit(activeDesignImportInteraction)">
          <view class="design-import-type-group">
            <button v-for="item in designApprovalTypeOptions" :key="item.value" :class="activeDesignApprovalType === item.value ? 'design-import-type active' : 'design-import-type'" :disabled="designImportApprovalTypeDisabled(activeDesignImportInteraction, item.value)" @click="changeDesignApprovalType(item.value)">
              <text>{{ item.label }}</text>
              <text>{{ item.description }}</text>
            </button>
          </view>
          <view v-if="activeDesignApprovalType !== 'new_model' && !isStockPrepareSheetType(designImportSheetType(activeDesignImportInteraction))" class="design-import-delivery design-import-purchase-reason">
            <view class="design-import-delivery-head">
              <text>请购原因</text>
              <text>*</text>
            </view>
            <picker :range="designImportPurchaseReasonOptions" range-key="label" :value="designImportPurchaseReasonIndex" @change="changeDesignImportPurchaseReason">
              <view class="design-import-delivery-picker">
                <text :class="designImportPurchaseReason ? 'design-import-delivery-value' : 'design-import-delivery-placeholder'">
                  {{ designImportPurchaseReasonLabel }}
                </text>
                <uni-icons type="down" size="18" color="#64748b" />
              </view>
            </picker>
            <text class="design-import-delivery-help">返修或改模必须选择请购原因。</text>
          </view>
          <view class="design-import-delivery">
            <view class="design-import-delivery-head">
              <text>交付日期</text>
              <text>*</text>
            </view>
            <picker mode="date" :value="designImportExpectedDate" @change="changeDesignImportExpectedDate">
              <view class="design-import-delivery-picker">
                <text :class="designImportExpectedDate ? 'design-import-delivery-value' : 'design-import-delivery-placeholder'">
                  {{ designImportExpectedDate || '请选择交付日期' }}
                </text>
                <uni-icons type="calendar" size="18" color="#64748b" />
              </view>
            </picker>
            <text class="design-import-delivery-help">将按当前选择的交付日期提交设计审批。</text>
          </view>
          <view class="design-import-flow-card">
            <view class="design-import-flow-head">
              <view>
                <text>审批流程</text>
                <text>{{ designApprovalProcessCodeLabel(activeDesignApprovalType, activeDesignImportInteraction) }}</text>
              </view>
              <button class="small-btn app-refresh-button" :disabled="approvalConfigLoading" @click="loadDesignApprovalConfig"><uni-icons type="refreshempty" size="15" color="#334155" /><text>{{ approvalConfigLoading ? '读取中' : '刷新流程' }}</text></button>
            </view>
            <view v-if="approvalConfigError" class="design-import-error">{{ approvalConfigError }}</view>
            <view v-else-if="approvalConfigLoading && !approvalNodes.length" class="design-import-empty">正在读取审批流程...</view>
            <view v-else-if="!approvalNodes.length" class="design-import-empty">当前流程暂无可配置审批节点。</view>
            <view v-else class="design-import-node-list">
              <view v-for="node in approvalNodes" :key="approvalNodeCode(node)" class="design-import-node">
                <view>
                  <text>{{ approvalNodeName(node) }}</text>
                  <text>{{ approvalNodeHint(node) }}</text>
                </view>
                <picker v-if="approvalNodeCanSelectUser(node)" :range="approvalNodeCandidates(node)" range-key="displayLabel" :value="approvalNodePickerIndex(node)" @change="changeApprovalNodeUser(node, $event)">
                  <view class="design-import-picker">{{ approvalNodeSelectedLabel(node) }}</view>
                </picker>
                <text v-else class="design-import-auto">{{ approvalNodeAutoLabel(node) }}</text>
              </view>
            </view>
          </view>
          </template>
          <textarea
            v-model="designImportRemark"
            class="design-import-remark"
            auto-height
            maxlength="200"
            :placeholder="designImportIsChangeSubmit(activeDesignImportInteraction) ? '变更原因（必填）' : '备注（可选）'"
          />
        </scroll-view>
        <view class="design-import-footer">
          <button class="small-btn" :disabled="designImportSubmitting" @click="closeDesignImportConfirm">取消</button>
          <button class="approve-btn" :disabled="designImportSubmitting" @click="submitDesignImportConfirm">{{ designImportSubmitting ? '提交中' : '确认提交' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">设计主管</text>
          <button class="icon-btn drawer-session-close" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>
        <view class="drawer-nav">
          <button :class="drawerModeClass('todo')" @click="openTodo">
            <uni-icons type="checkbox" size="17" color="#334155" />
            <text>待办事项</text>
          </button>
          <button :class="drawerModeClass('orderCenter')" @click="openOrderCenter">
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
          <view v-if="historyLoading" class="session-empty">正在读取历史...</view>
          <view v-else-if="!localSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-title">{{ group.label }}</text>
            <view v-for="item in group.items" :key="item.sessionId" :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'">
              <view class="session-item-main" @click="openHistorySession(item)">
                <text class="session-title">{{ item.title || '设计主管对话' }}</text>
                <text class="session-time">{{ item.timeLabel }}</text>
              </view>
              <button class="session-delete" @click.stop="deleteHistorySession(item)">
                <uni-icons type="trash" size="15" color="#94a3b8" />
              </button>
            </view>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="approvalPopup" type="bottom" :safe-area="false">
      <view class="approval-popup">
        <view class="popup-head">
          <view>
            <text class="popup-title">审批详情</text>
            <text class="popup-subtitle">{{ approvalRequestNo(activeApprovalDetail) || `${managerLabel}审批` }}</text>
          </view>
          <button class="drawer-close approval-popup-close" aria-label="关闭审批详情" @click="approvalPopup?.close()">
            <uni-icons type="closeempty" size="20" color="#475569" />
          </button>
        </view>
        <scroll-view class="popup-body" scroll-y :show-scrollbar="false">
          <view v-if="approvalDetailLoading" class="approval-loading-state">
            <uni-icons type="spinner-cycle" size="20" color="#2563eb" />
            <text>正在加载审批详情...</text>
          </view>
          <view v-else class="approval-detail-content">
          <view class="approval-detail-hero">
            <view>
              <text>{{ approvalSummary?.businessLabel || '' }}</text>
              <text>{{ approvalSummary?.headline || '' }}</text>
              <text>{{ approvalSummary?.requestNo || '' }}</text>
            </view>
            <text :class="['approval-status', `tone-${approvalSummary.statusTone}`]">{{ approvalSummary.statusLabel }}</text>
          </view>
          <view class="approval-detail-grid">
            <view v-for="item in (approvalSummary?.meta || [])" :key="item.label">
              <text>{{ item.label }}</text>
              <text>{{ item.value }}</text>
            </view>
          </view>
          <view v-if="approvalDetailError" class="approval-detail-error">
            <text>{{ approvalDetailError }}</text>
            <button class="small-btn" :disabled="approvalDetailLoading" @click="retryApprovalDetail">重试</button>
          </view>
          <view v-if="approvalBusinessMeta.length" class="approval-section">
            <text class="section-title">请购信息</text>
            <view class="approval-detail-grid">
              <view v-for="item in approvalBusinessMeta" :key="item.label" :class="{ 'approval-meta-wide': item.wide }">
                <text>{{ item.label }}</text>
                <text>{{ item.value }}</text>
              </view>
            </view>
          </view>
          <view v-if="approvalPurchaseDetailRequired" class="approval-section approval-purchase-entry">
            <view class="approval-purchase-entry-head">
              <view>
                <text class="section-title">{{ managerRoleKey === 'mold_manager' ? '模具总经理审批物料明细' : '采购物料明细' }}</text>
                <text v-if="approvalPurchaseDetail" class="approval-purchase-entry-count">共 {{ approvalMaterialTotal }} 条物料</text>
              </view>
              <button
                class="material-link"
                :disabled="approvalPurchaseDetailLoading || Boolean(approvalPurchaseDetailError)"
                @click="openApprovalMaterial(managerRoleKey === 'mold_manager' ? '模具总经理审批物料明细' : '采购物料明细')"
              >
                <uni-icons type="paperclip" size="14" color="#2563eb" />
                <text>{{ approvalPurchaseDetailLoading ? '读取中' : '查看明细' }}</text>
              </button>
            </view>
            <view v-if="approvalPurchaseDetailLoading" class="approval-empty">正在读取 ERP 权威采购明细...</view>
            <view v-else-if="approvalPurchaseDetailError" class="approval-detail-error inline">
              <text>{{ approvalPurchaseDetailError }}</text>
              <button class="small-btn" @click="loadAuthoritativeApprovalPurchaseDetail">重试</button>
            </view>
            <view v-else-if="!approvalPurchaseDetail" class="approval-empty">暂未读取到 ERP 权威采购明细，审批已暂停。</view>
          </view>
          <view v-if="approvalMoldRepairQuantitySections.length" class="approval-section approval-mold-repair-section">
            <view class="approval-mold-repair-section-head">
              <text class="section-title">修改图纸异常与数量确认</text>
              <text>{{ approvalMoldRepairQuantityRowCount }} 条异常明细</text>
            </view>
            <view v-for="(section, sectionIndex) in approvalMoldRepairQuantitySections" :key="`mold-repair-section-${sectionIndex}`" class="approval-mold-repair-section-list">
              <view v-for="(row, rowIndex) in widgetRows(section)" :key="moldRepairRowKey(row, rowIndex, sectionIndex)" class="approval-mold-repair-item">
                <view class="approval-mold-repair-item-meta">
                  <view>
                    <text>模号</text>
                    <text>{{ displayValue(firstText(row.moldNo, row.mold_no)) }}</text>
                  </view>
                  <view>
                    <text>零件号</text>
                    <text>{{ displayValue(firstText(row.materialNo, row.material_no, row.partNo, row.part_no)) }}</text>
                  </view>
                </view>
                <view class="approval-mold-repair-item-actions">
                  <view class="approval-mold-repair-action-block">
                    <text class="approval-mold-repair-action-label">新图数量（PCS）</text>
                    <view v-if="moldRepairChangeTypeLabel(row)" class="approval-mold-repair-confirmed">
                      <text>{{ moldRepairChangeTypeLabel(row) }}</text>
                      <text>无需确认数量</text>
                    </view>
                    <view v-else-if="moldRepairConfirmedQuantity(row) !== null" class="approval-mold-repair-confirmed">
                      <text>{{ moldRepairConfirmedQuantity(row) }} PCS</text>
                      <text>{{ moldRepairQuantityStatusLabel(row) }}</text>
                    </view>
                    <view v-else class="approval-mold-repair-quantity-editor">
                      <input
                        v-model="moldRepairQuantityDrafts[moldRepairRowKey(row, rowIndex, sectionIndex)]"
                        type="number"
                        min="1"
                        step="1"
                        placeholder="输入 PCS"
                        placeholder-class="form-placeholder"
                        :disabled="approvalReadOnly || moldRepairQuantitySubmitting[moldRepairRowKey(row, rowIndex, sectionIndex)]"
                      />
                      <button
                        :disabled="approvalReadOnly || moldRepairQuantitySubmitting[moldRepairRowKey(row, rowIndex, sectionIndex)]"
                        @click="confirmMoldRepairQuantity(row, rowIndex, sectionIndex)"
                      >
                        {{ moldRepairQuantitySubmitting[moldRepairRowKey(row, rowIndex, sectionIndex)] ? '确认中...' : '确认数量' }}
                      </button>
                    </view>
                    <text v-if="moldRepairQuantityErrors[moldRepairRowKey(row, rowIndex, sectionIndex)]" class="approval-mold-repair-error">
                      {{ moldRepairQuantityErrors[moldRepairRowKey(row, rowIndex, sectionIndex)] }}
                    </text>
                  </view>
                  <view class="approval-mold-repair-action-block">
                    <text class="approval-mold-repair-action-label">异常关联</text>
                    <text v-if="moldRepairAssociationStatus(row) !== 'receiver_conflict'" class="approval-mold-repair-association-status">
                      {{ moldRepairAssociationStatusLabel(row) }}
                    </text>
                    <view v-else class="approval-mold-repair-association-options">
                      <text class="approval-mold-repair-association-status">{{ moldRepairAssociationStatusLabel(row) }}</text>
                      <button
                        v-for="option in moldRepairAssociationOptions(row)"
                        :key="`${moldRepairRowKey(row, rowIndex, sectionIndex)}:${moldRepairOrderId(option)}`"
                        :disabled="approvalReadOnly || moldRepairAssociationSubmitting[moldRepairRowKey(row, rowIndex, sectionIndex)]"
                        @click="confirmMoldRepairOrderLink(row, option, rowIndex, sectionIndex)"
                      >
                        {{ moldRepairAssociationSubmitting[moldRepairRowKey(row, rowIndex, sectionIndex)] ? '确认中...' : `选择 ${moldRepairOrderLabel(option)}` }}
                      </button>
                      <text v-if="!moldRepairAssociationOptions(row).length" class="approval-mold-repair-muted">暂无可选订单</text>
                    </view>
                    <text v-if="moldRepairAssociationErrors[moldRepairRowKey(row, rowIndex, sectionIndex)]" class="approval-mold-repair-error">
                      {{ moldRepairAssociationErrors[moldRepairRowKey(row, rowIndex, sectionIndex)] }}
                    </text>
                  </view>
                </view>
              </view>
            </view>
          </view>
          <view class="approval-section">
            <text class="section-title">{{ approvalLabels.workflow }}</text>
            <view v-if="approvalDetailLoading" class="approval-empty">{{ approvalLabels.loadingWorkflow }}</view>
            <view v-else-if="!approvalWorkflowRows.length" class="approval-empty">{{ approvalLabels.emptyWorkflow }}</view>
            <view v-else class="approval-timeline">
              <view v-for="(node, index) in approvalWorkflowRows" :key="`approval-node-${index}`" :class="`approval-node tone-${node.tone}`">
                <view class="approval-node-dot" />
                <view class="approval-node-card">
                  <view class="approval-node-head">
                    <view>
                      <text>{{ node.title }}</text>
                      <text>{{ node.status }}</text>
                    </view>
                    <text v-if="node.time">{{ node.time }}</text>
                  </view>
                  <view v-for="person in node.peopleList" :key="person" class="approval-node-person">
                    <text class="approval-avatar">{{ workflowAvatarText(person) }}</text>
                    <view>
                      <text>{{ person }}</text>
                      <text>{{ node.assigneeStatus }}</text>
                    </view>
                  </view>
                  <view v-if="node.parallelNodes.length" class="approval-parallel-list">
                    <view v-for="(branch, branchIndex) in node.parallelNodes" :key="branchIndex" :class="['approval-parallel-node', `tone-${branch.tone}`]">
                      <view><text>{{ branch.title }}</text><text>{{ branch.status }}</text></view>
                      <text v-if="branch.people">{{ branch.people }}</text>
                      <text v-if="branch.time">{{ branch.time }}</text>
                      <text v-if="branch.comment">{{ branch.comment }}</text>
                    </view>
                  </view>
                  <view v-if="node.materialButton" class="approval-node-material">
                    <button class="material-link" @click="openApprovalMaterial(node.materialButton)">
                      <uni-icons type="paperclip" size="14" color="#2563eb" />
                      <text>{{ node.materialButton }}</text>
                    </button>
                  </view>
                  <view v-if="node.comment" class="approval-node-comment">
                    <text>{{ approvalLabels.comment }}</text>
                    <text>{{ node.comment }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>
          <view v-if="approvalCopyNames.length" class="approval-section">
            <text class="section-title">抄送人</text>
            <view class="approval-copy-list">
              <view v-for="person in approvalCopyNames" :key="person">
                <text class="approval-avatar">{{ workflowAvatarText(person) }}</text>
                <text>{{ person }}</text>
              </view>
            </view>
          </view>
          <view class="approval-section">
            <text class="section-title">{{ approvalLabels.records }}</text>
            <view v-if="approvalDetailLoading" class="approval-empty">{{ approvalLabels.loadingRecords }}</view>
            <view v-else-if="!approvalRecordRows.length" class="approval-empty">{{ approvalLabels.emptyRecords }}</view>
            <view v-else class="approval-record-list">
              <view v-for="(recordRow, index) in approvalRecordRows" :key="`approval-record-${index}`" class="approval-record-card">
                <view>
                  <text>{{ recordRow.title }}</text>
                  <text>{{ recordRow.action }}</text>
                </view>
                <text>{{ recordRow.people }}</text>
                <text v-if="recordRow.comment">{{ recordRow.comment }}</text>
                <text v-if="recordRow.time">{{ recordRow.time }}</text>
              </view>
            </view>
          </view>
          <view v-if="approvalExpectedDateRequired && !approvalReadOnly" class="approval-section">
            <text class="section-title">{{ approvalExpectedDateLabel }}</text>
            <picker mode="date" :value="approvalExpectedDate" @change="onApprovalExpectedDateChange">
              <view :class="['approval-date-picker', { placeholder: !approvalExpectedDate }]">
                <text>{{ approvalExpectedDate || '请选择最终要求到货日期' }}</text>
                <uni-icons type="calendar" size="18" color="#64748b" />
              </view>
            </picker>
          </view>
          <view v-if="!approvalReadOnly" class="approval-section">
            <text class="section-title">{{ approvalLabels.commentTitle }}</text>
            <textarea v-model="approvalComment" class="approval-comment" auto-height maxlength="300" :placeholder="approvalLabels.commentPlaceholder" />
          </view>
          </view>
        </scroll-view>
        <view v-if="!approvalReadOnly && !approvalDetailLoading" class="approval-actions">
          <button v-if="approvalRejectSupported" class="reject-btn" :disabled="approvalRejectActionBlocked" @click="submitApproval('reject')">驳回</button>
          <button class="approve-btn" :disabled="approvalApproveActionBlocked" @click="submitApproval('approve')">{{ approvalActionLoading ? '提交中...' : '通过' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="approvalMaterialPopup" type="bottom" :safe-area="false">
      <view class="approval-material-popup">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ approvalMaterialTitle }}</text>
            <text class="popup-subtitle">{{ approvalMaterialSubtitle }}</text>
          </view>
          <button class="drawer-close approval-popup-close" aria-label="关闭物料明细" @click="approvalMaterialPopup?.close()">
            <uni-icons type="closeempty" size="20" color="#475569" />
          </button>
        </view>
        <scroll-view class="approval-material-body" scroll-y>
          <view v-if="approvalPurchaseDetailLoading" class="approval-empty">正在读取 ERP 权威采购明细...</view>
          <view v-else-if="approvalPurchaseDetailError" class="approval-detail-error inline">
            <text>{{ approvalPurchaseDetailError }}</text>
            <button class="small-btn" @click="loadAuthoritativeApprovalPurchaseDetail">重试</button>
          </view>
          <view v-else-if="!approvalMaterialSections.length" class="approval-empty">{{ approvalLabels.noMaterial }}</view>
          <view v-else class="approval-material-sections">
            <view class="approval-material-heading">
              <view>
                <text>采购申请</text>
                <text>{{ approvalMaterialHeadingNo }}</text>
              </view>
              <view>
                <text>模具号</text>
                <text>{{ approvalMaterialHeadingMoldNo }}</text>
              </view>
              <view>
                <text>明细数量</text>
                <text>{{ approvalMaterialTotal }} 条</text>
              </view>
            </view>
            <view v-for="(section, sectionIndex) in approvalMaterialSections" :key="`approval-material-${sectionIndex}`" class="approval-material-section">
              <view v-if="widgetRows(section).length" class="approval-material-card-list">
                <view
                  v-for="(row, rowIndex) in widgetRows(section)"
                  :key="approvalMaterialRowKey(row, rowIndex, sectionIndex)"
                  class="approval-material-card"
                  @click.stop="openApprovalMaterialItem(row)"
                >
                  <view class="approval-material-card-head">
                    <text class="approval-material-card-index">{{ approvalMaterialCardIndex(row, rowIndex) }}</text>
                    <view class="approval-material-card-heading">
                      <text class="approval-material-card-title">{{ approvalMaterialCardTitle(row) }}</text>
                      <text class="approval-material-card-code">{{ approvalMaterialCardCode(row) }}</text>
                    </view>
                    <text v-if="approvalMaterialCardStatus(section, row)" class="approval-material-card-status">{{ approvalMaterialCardStatus(section, row) }}</text>
                  </view>
                  <view v-if="approvalMaterialCardColumns(section).length" class="approval-material-card-fields">
                    <view
                      v-for="column in approvalMaterialCardColumns(section)"
                      :key="column.key"
                      :class="['approval-material-card-field', { wide: isApprovalMaterialCardWideColumn(column) }]"
                    >
                      <text>{{ column.label }}</text>
                      <view v-if="isIdleDecisionColumn(column)" class="approval-idle-cell">
                        <text
                          v-if="canChooseIdleMaterial(row)"
                          class="approval-idle-tag warning"
                          @click.stop="openIdleDecision(row)"
                        >{{ approvalIdleDecisionLabel(row) || '有可用闲置料' }}</text>
                        <text
                          v-else-if="approvalIdleDecisionLabel(row)"
                          :class="['approval-idle-tag', approvalIdleTagTone(row)]"
                        >{{ approvalIdleDecisionLabel(row) }}</text>
                        <button
                          v-if="canReleaseIdleMaterial(row)"
                          class="approval-idle-link"
                          :disabled="idleActionLoading"
                          @click.stop="releaseIdleDecision(row)"
                        >释放</button>
                        <button
                          v-if="canReselectIdleMaterial(row)"
                          class="approval-idle-link"
                          :disabled="idleActionLoading"
                          @click.stop="openIdleDecision(row)"
                        >重选</button>
                        <text v-if="!canChooseIdleMaterial(row) && !approvalIdleDecisionLabel(row) && !canReleaseIdleMaterial(row) && !canReselectIdleMaterial(row)">-</text>
                      </view>
                      <view v-else-if="isApprovalDrawingColumn(column)" class="approval-drawing-cell">
                        <button
                          v-if="approvalDrawingCanPreview(row)"
                          class="approval-drawing-action"
                          @click.stop="previewOrderDrawing(row)"
                        >查看图纸</button>
                        <text v-else :class="approvalDrawingStatusClass(row)">{{ approvalDrawingStatusLabel(row) }}</text>
                      </view>
                      <text v-else-if="isApprovalQuantityColumn(column)">{{ approvalMaterialQuantityText(row) }}</text>
                      <text v-else>{{ cellText(tableCellValue(row, column.key)) }}</text>
                    </view>
                  </view>
                  <view v-if="approvalItemEditable(row) || approvalDrawingCanPreview(row) || approvalDrawingCanDownload(row)" class="approval-material-card-footer">
                    <button
                      v-if="approvalItemEditable(row)"
                      class="approval-material-card-edit"
                      @click.stop="openApprovalItemEdit(row)"
                    ><uni-icons type="compose" size="16" color="#2563eb" /><text>修改物料</text></button>
                    <button
                      v-if="approvalDrawingCanPreview(row)"
                      class="approval-material-card-drawing preview"
                      @click.stop="previewOrderDrawing(row)"
                    ><uni-icons type="eye" size="16" color="#0f766e" /><text>查看图纸</text></button>
                    <button
                      v-if="approvalDrawingCanDownload(row)"
                      class="approval-material-card-drawing download"
                      @click.stop="downloadOrderDrawing(row)"
                    ><uni-icons type="download" size="16" color="#fff" /><text>下载图纸</text></button>
                  </view>
                </view>
              </view>
              <view v-else class="approval-empty">{{ section.emptyText || '暂无物料明细。' }}</view>
            </view>
            <view v-if="approvalMaterialTotal" class="approval-material-pagination">
              <text>每页 {{ DESIGN_APPROVAL_PURCHASE_PAGE_SIZE }} 条</text>
              <text>已展示 {{ approvalMaterialVisibleCount }} / {{ approvalMaterialTotal }} 条</text>
              <button
                v-if="approvalMaterialCanLoadMore"
                class="small-btn"
                :disabled="approvalPurchaseDetailLoading"
                @click="loadMoreApprovalMaterialRows"
              >加载更多</button>
            </view>
          </view>
        </scroll-view>
        <view class="approval-material-footer">
          <button class="approval-material-close" @click="approvalMaterialPopup?.close()">关闭</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="approvalItemEditPopup" type="bottom" :safe-area="false" :is-mask-click="false" @change="onApprovalItemEditPopupChange">
      <view class="approval-item-edit-popup">
        <view class="popup-head">
          <view>
            <text class="popup-title">修改物料明细</text>
            <text class="popup-subtitle">{{ approvalItemEditSubtitle }}</text>
          </view>
          <button class="drawer-close approval-popup-close" aria-label="关闭修改物料明细" :disabled="approvalItemEditSubmitting" @click="closeApprovalItemEdit">
            <uni-icons type="closeempty" size="20" color="#475569" />
          </button>
        </view>
        <scroll-view class="approval-item-edit-body" scroll-y>
          <view class="approval-item-edit-context">
            <view>
              <text>物料名称</text>
              <text>{{ displayValue(firstText(activeApprovalEditItem?.materialName, activeApprovalEditItem?.material_name)) }}</text>
            </view>
            <view>
              <text>物料编码</text>
              <text>{{ displayValue(firstText(activeApprovalEditItem?.materialNo, activeApprovalEditItem?.material_no)) }}</text>
            </view>
          </view>
          <view class="approval-item-edit-field">
            <text>材质</text>
            <input v-model="approvalItemEditForm.materialMark" maxlength="100" placeholder="请输入材质" placeholder-class="form-placeholder" />
          </view>
          <view class="approval-item-edit-field">
            <text>规格</text>
            <input v-model="approvalItemEditForm.specification" maxlength="200" placeholder="请输入规格" placeholder-class="form-placeholder" />
          </view>
          <view class="approval-item-edit-field">
            <text class="required-label">修改原因</text>
            <textarea v-model="approvalItemEditForm.modifyReason" maxlength="500" :show-confirm-bar="false" placeholder="请填写修改原因" placeholder-class="form-placeholder" />
          </view>
        </scroll-view>
        <view class="approval-item-edit-actions">
          <button class="approval-item-edit-cancel" :disabled="approvalItemEditSubmitting" @click="closeApprovalItemEdit">取消</button>
          <button class="approval-item-edit-save" :disabled="approvalItemEditSubmitting" @click="saveApprovalItemEdit">
            {{ approvalItemEditSubmitting ? '保存中...' : '保存修改' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="idleDecisionPopup" type="center" background-color="transparent">
      <view class="idle-decision-dialog">
        <view class="idle-decision-head">
          <view>
            <text>闲置料匹配</text>
            <text>{{ idleDecisionSummary }}</text>
          </view>
          <button class="drawer-close" @click="idleDecisionPopup?.close()">
            <uni-icons type="closeempty" size="22" color="#64748b" />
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
    <QualityDispatchActionPopup ref="qualityDispatchActionPopup" @updated="loadQualityDispatchTodos" />
    <AttachedOrderCostingPopup ref="attachedOrderCostingPopup" @updated="handleAttachedOrderCostingUpdated" />

    <!-- #ifdef H5 -->
    <DxfDrawingPreview v-model:visible="dxfPreviewVisible" :url="dxfPreviewUrl" :fileName="dxfPreviewFileName" />
    <!-- #endif -->
    <DrawingPreviewDialog ref="drawingPreviewDialog" />
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import {
  API_CODE_SUCCESS,
  STORAGE_KEY_TOKEN,
  STORAGE_KEY_USER_INFO
} from '../constants/app'
import { designManagerAiConversationApi, setManagerAiRoleContext } from '../api/design/managerAiConversation'
import { designUploadApi } from '../api/design/upload'
import { designDensityApi } from '../api/design/density'
import { agentNotificationApi } from '../api/common/agentNotification'
import { useToast } from '../hooks/useToast'
import { authGuard } from '../router/guard'
import { resolveUserRoleKeys } from '../../../utils/userRole'
import QualityDispatchActionPopup from '../components/QualityDispatchActionPopup.vue'
import AttachedOrderCostingPopup from '../components/AttachedOrderCostingPopup.vue'
import DesignUploadProgressCard from '../components/DesignUploadProgressCard.vue'
import { downloadDrawingFile as downloadDrawingFileCompat, fetchDrawingBlob, drawingContentTypeIsImage, drawingResponseIsImage, drawingResponseIsDxf, sniffBlobImage, isDxfText } from '../utils/drawingPreview'
import { chooseErrorMessage, chooseFileCompat, normalizeChosenFile } from '../utils/androidFilePicker'
import { designUploadDrawingProcessing, designUploadLatestEventSeq, designUploadRematchIsProcessing, designUploadResultEventAfter, extractDesignUploadSessionId, waitForDesignAgentSessionUploadCompletion, waitForDesignUploadCompletion } from '../utils/designUploadSession'
import { applyDesignUploadAuthority, extractDesignUploadAuthority } from '../utils/designUploadAuthority'
import {
  DESIGN_APPROVAL_TYPE_OPTIONS,
  designApprovalSelectionType,
  designApprovalTypeConflictsWithParsed,
  effectiveDesignImportOrderType
} from '../utils/designImportOrderType'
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
  notificationPrompt,
  parseDrawingAttachments
} from '../utils/drawingAnomaly'
import DrawingPreviewDialog from '../../../components/drawing-preview-dialog/drawing-preview-dialog.vue'
import {
  drawingFileNameFromDisposition,
  drawingResourceMimeType,
  drawingResourcePreviewUrl,
  drawingResourceText,
  fetchDrawingPreviewResource,
  isDxfDrawingResource,
  isImageDrawingResource,
  resolveDrawingFileUrl
} from '../../../utils/drawingPreviewResource'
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
import {
  DESIGN_APPROVAL_PURCHASE_PAGE_SIZE,
  buildDesignApprovalRouteRow,
  designApprovalPurchaseRowKey,
  findDesignApprovalRouteRow,
  isDesignApprovalVersionRequired,
  mergeRefreshedDesignApprovalDetail,
  normalizeDesignApprovalPurchaseDetail,
  normalizeDesignApprovalWidgetPurchaseDetail,
  paginateDesignApprovalPurchaseRows,
  resolveDesignApprovalPurchaseContext
} from '../utils/designApprovalPurchaseDetail'
import {
  approvalCcNames,
  approvalInstanceInfo,
  approvalNodePeople,
  approvalPresentationList,
  approvalPresentationStatus,
  approvalPresentationValue,
  buildApprovalHistoryDetailRow,
  mergeApprovalPurchasePresentation
} from '../utils/designApprovalPresentation'
import { materialTypeDisplay, resolveMaterialCollectionCategory } from '../utils/designMaterialSemantics'
// #ifdef H5
import DxfDrawingPreview from '../../../components/DxfDrawingPreview.vue'
// #endif

const toast = useToast()
const managerRoleKey = ref('design_manager')
const managerLabel = computed(() => managerRoleKey.value === 'mold_manager' ? '模具总经理' : '设计主管')
function roleKeyFromUserInfo(userInfo = {}) {
  return resolveUserRoleKeys(userInfo)
    .find((role) => role === 'mold_manager' || role === 'design_manager') || ''
}
const currentMode = ref('todo')
const sessionId = ref('')
const residentSessionId = ref('')
const sessionState = ref({})
const residentSessionState = ref({})
const roleNotifications = computed(() => {
  const state = record(residentSessionState.value)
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
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const initialized = ref(false)
const approvalRouteAutoOpened = ref(false)
const approvalReadOnly = ref(false)
let designImportSessionPollingGeneration = 0
const designUploadProgress = ref(null)
const designUploadResultHoldAfterSeq = ref(null)
let designUploadProgressSessionId = ''
let designUploadProgressTimer = null
let designUploadProgressClearTimer = null
const scrollIntoView = ref('')
const sessionDrawer = ref(null)
const approvalPopup = ref(null)
const approvalMaterialPopup = ref(null)
const approvalItemEditPopup = ref(null)
const drawingPreviewDialog = ref(null)
const idleDecisionPopup = ref(null)
const designImportConfirmPopup = ref(null)
const densityDialog = ref(null)

const erpTodoRows = ref([])
const erpTodoLoading = ref(false)
const erpTodoError = ref('')
const drawingAnomalyRows = ref([])
const drawingAnomalyLoading = ref(false)
const drawingAnomalyError = ref('')
const drawingAnomalyLoaded = ref(false)
const drawingAnomalyTotalCount = ref(0)
const drawingAnomalyKeyword = ref('')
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
const attachedOrderCostingPopup = ref(null)
let todoLoadPromise = null
const roleQueueItems = ref([])
const roleQueuePendingCount = ref(0)
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const approvalRows = ref([])
const approvalTotal = ref(0)
const approvalLoading = ref(false)
const approvalActionLoading = ref(false)
const approvalDetailLoading = ref(false)
const approvalDetailError = ref('')
const approvalPurchaseDetail = ref(null)
const approvalPurchaseDetailLoading = ref(false)
const approvalPurchaseDetailError = ref('')
const approvalPurchaseDetailRequired = ref(false)
const approvalMaterialPage = ref(1)
let approvalPurchaseDetailGeneration = 0
const approvalHistoryOpen = ref(false)
const approvalHistoryLoading = ref(false)
const approvalHistoryRows = ref([])
const approvalHistoryQuery = ref('')
const approvalHistoryError = ref('')
const activeApprovalDetail = ref(null)
const activeApprovalSelected = ref(null)
const activeApprovalWidget = ref(null)
const approvalWidgetMaterialFallbackTrusted = ref(false)
const activeApprovalInteraction = ref(null)
const approvalComment = ref('')
const approvalExpectedDate = ref('')
const approvalMaterialTitle = ref('物料明细')
const activeApprovalEditItem = ref(null)
const approvalItemEditSubmitting = ref(false)
const approvalItemEditForm = reactive({
  materialMark: '',
  specification: '',
  modifyReason: ''
})
const moldRepairQuantityDrafts = reactive({})
const moldRepairQuantitySubmitting = reactive({})
const moldRepairQuantityErrors = reactive({})
const moldRepairAssociationSubmitting = reactive({})
const moldRepairAssociationErrors = reactive({})
const activeIdleRow = ref(null)
const activeIdleCandidates = ref([])
const activeIdleOrderKey = ref('')
const idleActionLoading = ref(false)
const idleActionError = ref('')

const orderRows = ref([])
const orderLoading = ref(false)
const orderError = ref('')
const orderQuery = ref('')
const orderQueryDraft = ref('')
const densityRows = ref([])
const densityLoading = ref(false)
const densitySaving = ref(false)
const densityError = ref('')
const densityQueryDraft = ref('')
const densityQuery = ref('')
const densityTotal = ref(0)
const densityEditing = ref(false)
const densityForm = ref({ id: '', material: '', density: '' })
const expandedMolds = ref({})
const expandedOrders = ref({})
const orderDetails = ref({})
const orderDetailLoading = ref({})
const designSheetType = ref('hardware')
const designBusinessType = ref('new_model')
const selectedFile = ref(null)
const expandedDesignImportPreviews = ref({})
const designImportPreviewPages = ref({})
const designImportPreviewCache = new WeakMap()
const designImportPreviewObjectKeys = new WeakMap()
let designImportPreviewObjectKeySeed = 0
const expandedDesignImportIssues = ref({})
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

const localSessions = ref([])
const historyLoading = ref(false)
const LOCAL_SESSIONS_KEY = 'design_manager_ai_conversation_sessions'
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

const designManagerPromptGroups = [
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
  },
  {
    title: '库存查询',
    prompts: [
      '查看仓库列表',
      '查 M250238-P4 在哪些仓库，有多少库存',
      '查看物料库 M250238-P4 的零件明细',
      '查看半成品库 M250238-P4 的库存明细'
    ]
  }
]

const todoBusy = computed(() => drawingAnomalyLoading.value || qualityDispatchLoading.value || erpTodoLoading.value || roleQueueLoading.value || approvalLoading.value)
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
const canSend = computed(() => (inputText.value.trim().length > 0 || !!selectedFile.value) && !sending.value && !approvalActionLoading.value)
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
  previousVisibleCount: drawingAnomalyTotalCount.value,
  expanded: true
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
const approvalToolRows = computed(() => mergeApprovalRows(approvalRows.value))
const approvalTotalText = computed(() => Math.max(approvalToolRows.value.length, Number(approvalTotal.value) || 0))
const approvalMaterialSourceSections = computed(() => {
  // The ERP order detail is the same source rendered by the management workbench.
  // Never let a workflow widget replace it after the detail has been loaded.
  if (approvalPurchaseDetail.value) {
    return buildAuthoritativeApprovalMaterialSections(approvalPurchaseDetail.value)
  }
  if (approvalPurchaseDetailRequired.value) {
    return []
  }
  return buildApprovalMaterialSections(activeApprovalWidget.value, activeApprovalDetail.value)
})
const approvalMaterialSections = computed(() => approvalMaterialSourceSections.value.map((section) => {
  const next = withApprovalMaterialActionColumn(section)
  return {
    ...next,
    rows: paginateDesignApprovalPurchaseRows(
      widgetRows(next),
      approvalMaterialPage.value,
      DESIGN_APPROVAL_PURCHASE_PAGE_SIZE
    )
  }
}))
const approvalMaterialTotal = computed(() => approvalMaterialSourceSections.value.reduce((total, section) => total + widgetRows(section).length, 0))
const approvalMaterialVisibleCount = computed(() => approvalMaterialSections.value.reduce((total, section) => total + widgetRows(section).length, 0))
const approvalMaterialCanLoadMore = computed(() => approvalMaterialVisibleCount.value < approvalMaterialTotal.value)
const approvalPurchaseDetailBlocked = computed(() => approvalPurchaseDetailRequired.value && (
  approvalPurchaseDetailLoading.value
  || Boolean(approvalPurchaseDetailError.value)
  || !approvalPurchaseDetail.value
))
const activeApprovalBusinessVersion = computed(() => firstText(
  approvalPurchaseDetail.value?.approvalVersion,
  approvalBusinessVersionFromSource(activeApprovalInteraction.value?.values),
  approvalBusinessVersionFromSource(activeApprovalDetail.value),
  approvalBusinessVersionFromSource(activeApprovalSelected.value)
))
const approvalBusinessVersionMissing = computed(() => isDesignApprovalVersionRequired(
  managerRoleKey.value,
  activeApprovalSelected.value,
  activeApprovalDetail.value,
  activeApprovalInteraction.value?.values
) && !activeApprovalBusinessVersion.value
  || (managerRoleKey.value === 'design_manager'
    && approvalPurchaseDetailRequired.value
    && !activeApprovalBusinessVersion.value))
const approvalActionBlocked = computed(() => Boolean(
  approvalActionLoading.value
  || approvalDetailLoading.value
  || approvalDetailError.value
  || approvalPurchaseDetailBlocked.value
))
const approvalRejectActionBlocked = computed(() => approvalActionBlocked.value)
const approvalApproveActionBlocked = computed(() => Boolean(
  approvalActionBlocked.value || approvalBusinessVersionMissing.value
))
const approvalMoldRepairQuantitySections = computed(() => buildApprovalMoldRepairQuantitySections(activeApprovalWidget.value, activeApprovalDetail.value))
const approvalMoldRepairQuantityRowCount = computed(() => approvalMoldRepairQuantitySections.value.reduce((total, section) => total + widgetRows(section).length, 0))
watch(approvalMoldRepairQuantitySections, (sections) => {
  sections.forEach((section, sectionIndex) => {
    widgetRows(section).forEach((row, rowIndex) => {
      const key = moldRepairRowKey(row, rowIndex, sectionIndex)
      if (Object.prototype.hasOwnProperty.call(moldRepairQuantityDrafts, key)) return
      const recognition = moldRepairQuantityRecognition(row)
      const status = moldRepairQuantityStatus(row)
      const suggestedQuantity = Number(firstText(recognition.newQty, recognition.new_qty))
      if (!['recognized', 'confirmed_manual', 'confirmed'].includes(status) && Number.isInteger(suggestedQuantity) && suggestedQuantity > 0) {
        moldRepairQuantityDrafts[key] = String(suggestedQuantity)
      }
    })
  })
})
const approvalWorkflowRows = computed(() => normalizeWorkflowRows(activeApprovalDetail.value, approvalWidgetSections(activeApprovalWidget.value).filter((section) => String(section.title || '').includes(approvalLabels.workflow))))
// The workbench keeps the initial submission in the history section as the
// desktop page does. Other consumers can retain the legacy filtered view by
// leaving `includeSubmit` disabled.
const approvalRecordRows = computed(() => normalizeApprovalRecords(activeApprovalDetail.value, { includeSubmit: true }))
const approvalCopyNames = computed(() => approvalCcNames(activeApprovalDetail.value))
const approvalBusinessMeta = computed(() => {
  const detail = activeApprovalDetail.value
  return [
    { label: '物料类型', value: approvalMaterialType(activeApprovalSelected.value, detail) },
    ['模具号', ['moldNo', 'mold_no', 'moldCode', 'mold_code']],
    ['设计员', ['designerName', 'designer_name', 'designerAccount', 'designer_account']],
    ['请购类型', ['designOrderTypeLabel', 'design_order_type_label', 'typeLabel', 'type_label']],
    ['提交日期', ['submitDate', 'submit_date']],
    ['交期', ['expectedDate', 'expected_date', 'deliveryDate', 'delivery_date']],
    ['设计要求交期', ['designExpectedDate', 'design_expected_date']],
    ['最终要求到货日期', ['finalExpectedDate', 'final_expected_date']],
    ['请购原因', ['purchaseReasonLabel', 'purchase_reason_label', 'purchaseReason', 'purchase_reason']],
    ['备注', ['remark', 'remarks']]
  ].map((item) => {
    if (!Array.isArray(item)) return item
    const [label, keys] = item
    const rawValue = approvalPresentationValue(detail, ...keys)
    const isDate = ['提交日期', '交期', '设计要求交期', '最终要求到货日期'].includes(label)
    return {
      label,
      value: isDate ? approvalBusinessDateValue(rawValue, label !== '提交日期') : rawValue,
      wide: ['请购原因', '备注'].includes(label)
    }
  })
    .filter(item => item.value)
})
const approvalSummary = computed(() => buildApprovalSummary(activeApprovalDetail.value, activeApprovalWidget.value, approvalWorkflowRows.value, activeApprovalSelected.value))
const approvalMaterialSubtitle = computed(() => displayValue(firstText(activeApprovalWidget.value?.subtitle, activeApprovalWidget.value?.title, approvalSummary.value.headline), '设计上传提交明细'))
const approvalMaterialHeadingNo = computed(() => displayValue(firstText(
  approvalPurchaseDetail.value?.requestNo,
  approvalPurchaseDetail.value?.orderNo,
  approvalPurchaseDetail.value?.businessNo,
  approvalPurchaseDetail.value?.request_no,
  approvalPurchaseDetail.value?.order_no,
  approvalPurchaseDetail.value?.business_no,
  approvalSummary.value.requestNo,
  approvalRequestNo(activeApprovalDetail.value),
  approvalRequestNo(activeApprovalSelected.value)
), '-'))
const approvalMaterialHeadingMoldNo = computed(() => displayValue(firstText(
  approvalPurchaseDetail.value?.moldNo,
  approvalPurchaseDetail.value?.moldCode,
  approvalPurchaseDetail.value?.mold_no,
  approvalPurchaseDetail.value?.mold_code,
  approvalMoldNo(activeApprovalDetail.value),
  approvalMoldNo(activeApprovalSelected.value),
  approvalPresentationValue(activeApprovalDetail.value, 'moldNo', 'mold_no', 'moldCode', 'mold_code')
), '-'))
const approvalExpectedDateField = computed(() => normalizeList(activeApprovalInteraction.value?.schema).find((field) => {
  const item = record(field)
  return firstText(item.name, item.prop) === 'expectedDate' && item.type === 'date'
}) || null)
const approvalExpectedDateRequired = computed(() => approvalExpectedDateField.value?.required === true)
const approvalExpectedDateLabel = computed(() => firstText(approvalExpectedDateField.value?.label, '最终要求到货日期'))
const approvalItemEditSubtitle = computed(() => {
  const item = activeApprovalEditItem.value || {}
  const no = firstText(item.materialNo, item.material_no)
  const name = firstText(item.materialName, item.material_name)
  return [no, name].filter(Boolean).join(' / ') || '设计订单物料明细'
})
const idleDecisionSummary = computed(() => firstText(idleDecisionDisplay(activeIdleRow.value), `有${activeIdleCandidates.value.length}条闲置料可匹配，请确认是否使用闲置料后再下单`))
const visibleRoleTasks = computed(() => {
  return roleQueueItems.value.filter((task) => !isApprovalLikeTask(task))
})
const activeApprovalConfig = computed(() => record(approvalConfigs.value[designImportApprovalConfigKey(activeDesignImportInteraction.value)]))
const approvalNodes = computed(() => normalizeApprovalNodes(activeApprovalConfig.value))
const approvalRejectSupported = computed(() => {
  const source = { ...record(activeApprovalSelected.value), ...record(activeApprovalDetail.value) }
  const action = firstText(source.action, source.approvalAction, source.approval_action).toLowerCase()
  const status = firstText(source.status, source.statusLabel, source.status_label, source.processStatus, source.process_status, source.approvalStatus, source.approval_status).toLowerCase()
  if (!activeApprovalDetail.value || ['approved', 'rejected', 'completed', 'cancelled', 'canceled'].includes(status)) return false
  return !action || ['approve', 'pending', 'todo', '待处理', '待审批'].includes(action)
})
const filteredApprovalHistoryRows = computed(() => {
  const keyword = firstText(approvalHistoryQuery.value).toLowerCase()
  if (!keyword) return approvalHistoryRows.value
  return approvalHistoryRows.value.filter((item) => [
    item.title,
    item.businessNo,
    item.business_no,
    item.nodeName,
    item.node_name,
    item.initiatorName,
    item.initiator_name,
    item.comment,
    item.opinion,
    approvalHistoryActionLabel(item),
    approvalHistoryMeta(item)
  ].map((value) => firstText(value).toLowerCase()).join(' ').includes(keyword))
})
const sheetTypeLabel = computed(() => {
  const map = { hardware: '五金', steel: '钢料', stock_prepare: '备料', mold_repair: '修改图纸' }
  return map[designSheetType.value] || '五金'
})
const businessTypeLabel = computed(() => {
  const map = { new_model: '新模', repair_other: '修图改图', repair_model: '返修', change_model: '改模' }
  return map[designBusinessType.value] || '新模'
})
const selectedFileChipText = computed(() => ['mold_repair', 'stock_prepare'].includes(designSheetType.value) ? sheetTypeLabel.value : `${sheetTypeLabel.value} / ${businessTypeLabel.value}`)
const designOrderGroups = computed(() => {
  const groups = new Map()
  orderRows.value.forEach((row) => {
    const moldNo = designOrderMold(row)
    if (!groups.has(moldNo)) groups.set(moldNo, [])
    groups.get(moldNo).push(row)
  })
  return Array.from(groups.entries())
    .map(([moldNo, rows]) => ({
      moldNo,
      rows: rows.slice().sort((left, right) => orderTimeValue(right) - orderTimeValue(left))
    }))
    .sort((left, right) => {
      const leftTime = orderTimeValue(left.rows[0])
      const rightTime = orderTimeValue(right.rows[0])
      return rightTime - leftTime
    })
})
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

function modeClass(mode) { return currentMode.value === mode ? 'mode-tab active' : 'mode-tab' }
function drawerModeClass(mode) { return currentMode.value === mode ? 'drawer-link active' : 'drawer-link' }
function firstText(...values) { for (const value of values) if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim(); return '' }
function designUploadOriginalFilename(file = {}) {
  return firstText(file.name, file.fileName, file.originalFilename, file.original_filename)
}
function numericText(value) {
  const text = firstText(value)
  return /^\d+$/.test(text) ? text : ''
}
function displayValue(value, fallback = '-') { return firstText(value) || fallback }
function numberValue(value, fallback = 0) { const n = Number(value); return Number.isFinite(n) ? n : fallback }
function record(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : {} }
function nonEmptyRecord(value) {
  const source = record(value)
  return Object.keys(source).length ? source : null
}
function booleanLike(value) {
  if (typeof value === 'boolean') return value
  const text = firstText(value).toLowerCase()
  if (['true', '1', 'yes', 'y'].includes(text)) return true
  if (['false', '0', 'no', 'n'].includes(text)) return false
  return null
}
function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.data?.rows)) return value.data.rows
  if (Array.isArray(value?.data?.items)) return value.data.items
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.tasks)) return value.tasks
  return []
}
function roleNotificationId(notification = {}, index = 0) {
  return firstText(notification.id, notification.notificationId, notification.notification_id, `role-${index}`)
}
function applyManagerRoleNotificationResponse(data = {}) {
  const current = record(residentSessionState.value)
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
  residentSessionState.value = {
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
function approvalHistoryKey(item = {}) {
  return firstText(item.id, item.instanceId, item.instance_id, item.businessId, item.business_id, `${item.businessNo || item.business_no || 'approval'}-${item.actionTime || item.action_time || ''}`)
}
async function openApprovalHistoryDetail(item = {}) {
  if (approvalDetailLoading.value) return
  const row = buildApprovalHistoryDetailRow(item)
  if (!row) {
    toast.showErrorToast('该审批记录缺少业务 ID，无法查看详情')
    return
  }
  await openApprovalDetail(row, { readOnly: true })
}
function approvalHistoryAction(item = {}) {
  return firstText(item.action, item.actionLabel, item.action_label, item.status, item.statusLabel, item.status_label).toLowerCase()
}
function approvalHistoryActionLabel(item = {}) {
  const action = approvalHistoryAction(item)
  if (['approve', 'approved', 'agree', 'pass', 'passed'].includes(action)) return '已通过'
  if (['reject', 'rejected', 'refuse', 'refused'].includes(action)) return '已驳回'
  if (['submit', 'submitted'].includes(action)) return '已提交'
  if (['cancel', 'cancelled', 'canceled'].includes(action)) return '已撤回'
  return '已处理'
}
function approvalHistoryActionClass(item = {}) {
  const action = approvalHistoryAction(item)
  if (['approve', 'approved', 'agree', 'pass', 'passed'].includes(action)) return 'approval-history-action success'
  if (['reject', 'rejected', 'refuse', 'refused'].includes(action)) return 'approval-history-action danger'
  return 'approval-history-action neutral'
}
function approvalHistoryMeta(item = {}) {
  return [
    firstText(item.businessNo, item.business_no, item.businessId, item.business_id),
    firstText(item.nodeName, item.node_name, '审批节点'),
    firstText(item.initiatorName, item.initiator_name) ? `发起人：${firstText(item.initiatorName, item.initiator_name)}` : ''
  ].filter(Boolean).join(' · ')
}
function payloadOf(row = {}) {
  const source = record(row)
  const payload = record(source.payload)
  return Object.keys(payload).length ? payload : source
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
  return qualityDispatchCanAct(item, { viewerRoleKey: managerRoleKey.value, viewerUserId: qualityDispatchCurrentUserId() })
}
function qualityDispatchActionText(item) {
  return qualityDispatchActionLabel(item, { viewerRoleKey: managerRoleKey.value, viewerUserId: qualityDispatchCurrentUserId() })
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
    { label: '严重程度', value: designStatusLabel(firstText(item.severityLabel, item.severity_label, item.severity), '-') },
    { label: '来源模块', value: designBusinessTypeLabel(firstText(item.sourceModule, item.source_module, item.sourceType, item.source_type), '-') },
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
function drawingAnomalyPayload(item = {}) { return notificationPayload(item) }
function drawingAnomalyNotificationType(item = {}) {
  const payload = drawingAnomalyPayload(item)
  return firstText(item.notificationType, item.notification_type, item.topic, payload.notificationType, payload.notification_type, payload.topic, payload.type)
}
function isDrawingAnomalyNotification(item = {}) {
  return drawingAnomalyNotificationType(item) === 'processor_drawing_anomaly_reported'
}
function normalizeDrawingAnomalyTodos(roleRows = [], erpRows = []) {
  return normalizeDrawingAnomalyNotifications(
    normalizeList(roleRows).map((item) => ({ ...item, __notificationSource: 'role' })),
    normalizeList(erpRows).map((item) => ({ ...item, __notificationSource: 'erp' }))
  )
}
function drawingAnomalyKey(item = {}) {
  const payload = drawingAnomalyPayload(item)
  return firstText(item.id, item.notificationId, item.notification_id, payload.id, drawingAnomalyOrderNo(item), JSON.stringify(item))
}
function drawingAnomalyTitle(item = {}) {
  const payload = drawingAnomalyPayload(item)
  return firstText(item.title, payload.title, payload.meta, '图纸型号异常')
}
function drawingAnomalyContent(item = {}) {
  const payload = drawingAnomalyPayload(item)
  return firstText(item.message, item.content, payload.message, payload.content, payload.summary, '加工方反馈图纸文件问题，请核对图纸/物料版本并回复加工方。')
}
function drawingAnomalyOrderNo(item = {}) {
  const payload = drawingAnomalyPayload(item)
  return firstText(item.orderNo, item.order_no, payload.orderNo, payload.order_no)
}
function drawingAnomalyMeta(item = {}) {
  const payload = drawingAnomalyPayload(item)
  return [
    { label: '项目号', value: firstText(item.projectNo, item.project_no, payload.projectNo, payload.project_no) },
    { label: '模具号', value: firstText(item.moldNo, item.mold_no, payload.moldNo, payload.mold_no) },
    { label: '零件号', value: firstText(item.partNo, item.part_no, payload.partNo, payload.part_no) },
    { label: '加工方', value: firstText(item.supplierName, item.supplier_name, item.processorName, item.processor_name, payload.supplierName, payload.supplier_name, payload.processorName, payload.processor_name) }
  ].filter((entry) => entry.value)
}
function drawingAnomalyAttachments(item = {}) {
  const payload = drawingAnomalyPayload(item)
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
function drawingAnomalySearchKeyword(item = {}) {
  const payload = drawingAnomalyPayload(item)
  return firstText(
    payload.orderNo,
    payload.order_no,
    payload.projectNo,
    payload.project_no,
    payload.moldNo,
    payload.mold_no,
    payload.partNo,
    payload.part_no,
    item.orderNo,
    item.order_no,
    item.projectNo,
    item.project_no,
    item.moldNo,
    item.mold_no,
    item.partNo,
    item.part_no
  )
}
function taskKey(task) {
  const source = record(task)
  return firstText(source.id, source.task_id, source.taskId, source.source_biz_id, approvalRequestNo(source), Math.random())
}
function approvalRequestNo(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  const requestId = firstText(source.requestId, source.request_id, source.businessId, source.business_id, source.id, payload.requestId, payload.request_id, payload.businessId, payload.business_id, payload.id)
  return firstText(source.requestNo, source.request_no, source.businessNo, source.business_no, source.prNo, source.pr_no, source.orderNo, source.order_no, payload.requestNo, payload.request_no, payload.businessNo, payload.business_no, payload.prNo, payload.pr_no, payload.orderNo, payload.order_no, requestId ? `审批 ${requestId}` : '')
}
function approvalMoldNo(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  return firstText(source.moldCode, source.mold_code, source.moldNo, source.mold_no, source.modelNo, source.model_no, payload.moldCode, payload.mold_code, payload.moldNo, payload.mold_no, payload.modelNo, payload.model_no)
}
function approvalTitle(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  const moldNo = approvalMoldNo(source)
  const title = firstText(source.title, source.businessTitle, source.business_title, source.approvalTitle, source.approval_title, payload.title, payload.businessTitle, payload.business_title, payload.businessType, payload.business_type, '设计新模审批')
  if (moldNo && title.includes(moldNo)) return title
  return firstText(moldNo && title ? `${moldNo} ${title}` : '', title)
}
function approvalMaterialKind(row = {}, detail = null) {
  const source = { ...payloadOf(record(row)), ...record(row) }
  const materialDetail = detail || source
  const items = detailItems(materialDetail)
  const text = [
    firstText(source.approvalMaterialKind, source.approval_material_kind),
    firstText(source.typeLabel, source.type_label, source.sourceLabel, source.source_label, source.sourceType, source.source_type, source.sheetType, source.sheet_type, source.businessType, source.business_type, source.orderType, source.order_type, source.materialCategory, source.material_category),
    approvalPresentationValue(materialDetail, 'typeLabel', 'type_label', 'sourceLabel', 'source_label', 'sourceType', 'source_type', 'sheetType', 'sheet_type', 'businessType', 'business_type', 'orderType', 'order_type', 'materialCategory', 'material_category'),
    ...items.map((item) => firstText(item.materialCategory, item.material_category, item.materialType, item.material_type, item.materialMark, item.material_mark, item.steelGrade, item.steel_grade, item.drawingStatus, item.drawing_status, item.drawingName, item.drawing_name, item.drawingFileName, item.drawing_file_name))
  ].filter(Boolean).join(' ')
  if (/五金|hardware|standard|标准件/i.test(text)) return 'hardware'
  if (/钢料|钢材|钢板|steel|steel_plate/i.test(text)) return 'steel'
  return ''
}
function approvalMaterialType(row = {}, detail = null) {
  const kind = approvalMaterialKind(row, detail)
  return kind === 'hardware' ? '五金' : kind === 'steel' ? '钢料' : ''
}
function approvalKey(row = {}) {
  const source = record(row)
  return firstText(source.taskId, source.task_id, source.requestId, source.request_id, source.businessId, source.business_id, source.id, approvalRequestNo(source), JSON.stringify(source))
}
function isDesignApprovalTodoRow(row = {}) {
  if (isAttachedOrderCostingTask(row)) return false
  const canApprove = booleanLike(row.canDesignApprove ?? row.can_design_approve)
  if (canApprove !== null) return canApprove
  const status = firstText(row.approvalStatus, row.approval_status).toLowerCase()
  if (managerRoleKey.value === 'design_manager' || managerRoleKey.value === 'mold_manager') {
    return ['design_pending', 'pending_design'].includes(status)
  }
  return status ? ['design_pending', 'pending_design'].includes(status) : true
}
function hasApprovalNo(value) { return Boolean(approvalRequestNo(record(value))) }
function collectApprovalRows(value, rows = [], depth = 0) {
  if (depth > 6 || value == null) return rows
  if (Array.isArray(value)) {
    if (value.some(hasApprovalNo)) value.forEach((item) => hasApprovalNo(item) && rows.push(item))
    else value.forEach((item) => collectApprovalRows(item, rows, depth + 1))
    return rows
  }
  const source = record(value)
  if (!Object.keys(source).length) return rows
  if (hasApprovalNo(source) && firstText(source.title, source.businessTitle, source.business_type, source.moldNo, source.mold_no)) rows.push(source)
  ;['design_order_transfer', 'approvalInbox', 'approval_inbox', 'designManagerApprovalInbox', 'design_manager_approval_inbox', 'pendingApprovals', 'pending_approvals', 'procurementApproval', 'procurement_approval', 'rows', 'items', 'tasks', 'data', 'state', 'widget', 'interaction'].forEach((key) => {
    if (source[key] !== undefined) collectApprovalRows(source[key], rows, depth + 1)
  })
  return rows
}
function normalizeApprovalRows(rows = []) {
  const seen = new Set()
  return rows.map((row) => ({ ...payloadOf(row), ...row }))
    .filter((row) => approvalRequestNo(row) || firstText(row.requestId, row.request_id, row.businessId, row.business_id, row.id))
    .filter(isDesignApprovalTodoRow)
    .filter((row) => {
      const key = approvalKey(row)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}
function mergeApprovalRows(rows = []) { return normalizeApprovalRows(rows) }
function activeApprovalStateKey() {
  return managerRoleKey.value === 'mold_manager' ? 'mold_manager_approval' : 'design_order_transfer'
}
function extractApprovalRows(response = {}) {
  const state = nonEmptyRecord(response.state) || nonEmptyRecord(response.data?.state) || nonEmptyRecord(response.data?.session?.state) || nonEmptyRecord(response.sessionState) || nonEmptyRecord(response.data) || record(response)
  const activeApprovalState = nonEmptyRecord(state[activeApprovalStateKey()])
  if (activeApprovalState) {
    const rows = normalizeApprovalRows(normalizeList(activeApprovalState.rows))
    return {
      rows,
      total: Number(activeApprovalState.total || rows.length) || rows.length
    }
  }
  const candidates = [
    response.design_order_transfer,
    response.data?.design_order_transfer,
    response.state?.design_order_transfer,
    response.sessionState?.design_order_transfer,
    response.approvalInbox,
    response.approval_inbox,
    response.designManagerApprovalInbox,
    response.design_manager_approval_inbox,
    response.pendingApprovals,
    response.pending_approvals,
    response.procurementApproval,
    response.procurement_approval,
    response.approvalState,
    response.data?.approvalState,
    response.data?.data?.approvalState,
    state.mold_manager_approval,
    response.state,
    response.data,
    response
  ]
  for (const item of candidates) {
    const rows = normalizeApprovalRows(normalizeList(item?.rows || item?.items || item?.tasks || item?.data || item))
    if (rows.length) return { rows, total: Number(item?.total || item?.count || rows.length) || rows.length }
  }
  const rows = normalizeApprovalRows(collectApprovalRows(response))
  return { rows, total: rows.length }
}
function isApprovalLikeTask(task = {}) {
  if (isAttachedOrderCostingTask(task)) return false
  const text = [task.type, task.taskType, task.task_type, task.title, task.name, task.summary, payloadOf(task).type, payloadOf(task).taskType, payloadOf(task).businessType, payloadOf(task).title].map((item) => firstText(item)).join(' ')
  if (/审批|approval|design_manager/i.test(text)) return true
  const requestNo = approvalRequestNo(task)
  const approvalNos = new Set([...approvalRows.value, ...erpTodoRows.value].map(approvalRequestNo).filter(Boolean))
  return Boolean(requestNo && approvalNos.has(requestNo))
}
function isAttachedOrderCostingTask(task = {}) {
  const payload = payloadOf(task)
  const values = [
    task.kind,
    task.type,
    task.taskType,
    task.task_type,
    task.businessType,
    task.business_type,
    payload.kind,
    payload.type,
    payload.taskType,
    payload.task_type,
    payload.businessType,
    payload.business_type
  ].map((item) => firstText(item).toLowerCase()).filter(Boolean)
  if (values.includes('attached_order_costing_todo') || values.includes('purchase_attached_order_costing')) return true
  const titleText = [
    task.title,
    task.name,
    task.summary,
    task.description,
    payload.title,
    payload.name,
    payload.summary,
    payload.description
  ].map((item) => firstText(item)).join(' ')
  return titleText.includes('附图方料人工核价')
}
function attachedOrderCostingTaskIdentity(task = {}) {
  const payload = payloadOf(task)
  return firstText(
    task.todoId,
    task.todo_id,
    payload.todoId,
    payload.todo_id,
    task.id,
    payload.id,
    task.taskId,
    task.task_id,
    payload.taskId,
    payload.task_id,
    task.businessId,
    task.business_id,
    payload.businessId,
    payload.business_id,
    approvalRequestNo(task)
  )
}
function mergeAttachedOrderCostingTasks(baseTasks = [], ...candidateGroups) {
  const merged = normalizeList(baseTasks)
  const seen = new Set(
    merged
      .filter(isAttachedOrderCostingTask)
      .map(attachedOrderCostingTaskIdentity)
      .filter(Boolean)
  )
  candidateGroups.flatMap(normalizeList).forEach((task) => {
    if (!isAttachedOrderCostingTask(task)) return
    const key = attachedOrderCostingTaskIdentity(task)
    if (key && seen.has(key)) return
    if (key) seen.add(key)
    merged.push(task)
  })
  return merged
}
function attachedOrderCostingTodoId(task = {}) {
  const payload = payloadOf(task)
  return firstText(
    task.todoId,
    task.todo_id,
    payload.todoId,
    payload.todo_id
  )
}
function attachedOrderCostingTaskId(task = {}) {
  const payload = payloadOf(task)
  return firstText(
    task.taskId,
    task.task_id,
    payload.taskId,
    payload.task_id,
    task.businessId,
    task.business_id,
    payload.businessId,
    payload.business_id
  )
}
async function openRoleQueueTask(task = {}) {
  if (isAttachedOrderCostingTask(task)) {
    const todoId = attachedOrderCostingTodoId(task)
    const taskId = attachedOrderCostingTaskId(task)
    if (!todoId && !taskId) {
      toast.showErrorToast('缺少核价待办 ID，请刷新后重试')
      return
    }
    attachedOrderCostingPopup.value?.open(todoId, { taskId })
    return
  }
  await openApprovalDetail(task)
}
async function handleAttachedOrderCostingUpdated() {
  await loadTodoPage()
}
function designOrderId(row) { return firstText(row.requestId, row.request_id, row.id, row.requestNo, row.request_no) }
function designOrderNo(row) {
  const no = displayValue(firstText(row.requestNo, row.request_no, row.orderNo, row.order_no), '设计单')
  const type = firstText(row.typeLabel, row.type_label, row.sourceLabel, row.source_label)
  return type && !no.includes(type) ? `${no}（${type}）` : no
}
function designOrderMold(row) { return displayValue(firstText(row.moldNo, row.mold_no, row.modelNo, row.model_no, row.projectNo, row.project_no), '未分组') }
function designOrderType(row) {
  const raw = firstText(row.typeLabel, row.type_label, row.businessType, row.business_type, row.materialType, row.material_type)
  if (/hardware|五金/i.test(raw)) return '五金'
  if (/steel|钢/i.test(raw)) return '钢料'
  return designBusinessTypeLabel(raw, '钢料')
}
function designOrderUpdatedAt(row) { return firstText(row.updatedAt, row.updated_at, row.lastModifiedAt, row.last_modified_at, row.lastModified, row.last_modified, row.createdAt, row.created_at, row.createTime, row.create_time) }
function orderTimeValue(row = {}) {
  const time = new Date(designOrderUpdatedAt(row)).getTime()
  return Number.isFinite(time) ? time : 0
}
function designOrderStatus(row, detail = null) { return statusLabel(firstText(detail?.currentStatusLabel, detail?.current_status_label, detail?.currentStageLabel, detail?.current_stage_label, detail?.statusLabel, detail?.status_label, detail?.status, row.statusLabel, row.status_label, row.currentStatusLabel, row.current_status_label, row.status)) }
function designOrderNextAction(row, detail = null) {
  const nodeCode = firstText(detail?.currentApprovalNodeCode, detail?.current_approval_node_code, row.currentApprovalNodeCode, row.current_approval_node_code)
  const nodeName = firstText(detail?.currentApprovalNodeName, detail?.current_approval_node_name, row.currentApprovalNodeName, row.current_approval_node_name)
  const nodeMap = {
    DESIGN_MANAGER_APPROVAL: '等待设计主管审批',
    GENERAL_MANAGER_APPROVAL: '等待董事长审批',
    PURCHASE_MANAGER_APPROVAL: '等待采购主管审批',
    DESIGN_JOINT_APPROVAL: '等待设计/董事长审批'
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
  return designStatusLabel(firstText(row.nextActionLabel, row.next_action_label, row.currentStageLabel, row.current_stage_label, row.stageLabel, row.stage_label), '等待采购人员处理')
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
function orderDetailKindClass(row = {}, detail = null) { return orderMaterialKind(row, detail) === 'hardware' ? 'kind-hardware' : 'kind-steel' }
function itemMaterialType(item) { return designBusinessTypeLabel(firstText(item.materialTypeLabel, item.material_type_label, item.categoryName, item.category_name, item.materialType, item.material_type), '-') }
function itemMaterialMark(item) { return displayValue(firstText(item.materialMark, item.material_mark, item.material, item.steelGrade, item.steel_grade, itemMaterialType(item))) }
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
    '图纸': 'status',
    '图纸状态': 'status',
    drawing: 'status',
    drawing_status: 'status',
    drawingstatus: 'status',
    drawing_flag: 'status',
    drawingflag: 'status',
    '图纸来源': 'source',
    drawing_source: 'source',
    drawingsource: 'source',
    '图纸预览': 'previewUrl',
    drawing_preview_url: 'previewUrl',
    drawingpreviewurl: 'previewUrl',
    '图纸下载': 'downloadUrl',
    drawing_download_url: 'downloadUrl',
    drawingdownloadurl: 'downloadUrl',
    '图纸文件': 'fileName',
    drawing_file_name: 'fileName',
    drawingfilename: 'fileName'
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
  const previewUrl = firstRecordText(records, ['drawingPreviewUrl', 'drawing_preview_url', 'imagePreviewUrl', 'image_preview_url', 'dxfUrl', 'dxf_url', 'previewUrl', 'preview_url', 'fileUrl', 'file_url', 'url', 'href']) || remark.previewUrl
  const downloadUrl = firstRecordText(records, ['drawingDownloadUrl', 'drawing_download_url', 'imageDownloadUrl', 'image_download_url', 'dxfUrl', 'dxf_url', 'downloadUrl', 'download_url', 'fileUrl', 'file_url', 'url', 'href']) || remark.downloadUrl
  const status = firstRecordText(records, ['drawingStatus', 'drawing_status']) || remark.status
  const statusLabel = firstRecordText(records, ['drawingStatusLabel', 'drawing_status_label', 'drawingFlag', 'drawing_flag', '图纸']) || remark.statusLabel
  const fileName = firstRecordText(records, ['drawingFileName', 'drawing_file_name', 'drawingName', 'drawing_name']) || remark.fileName
  const source = firstRecordText(records, ['drawingSource', 'drawing_source', 'drawingCategory', 'drawing_category']) || remark.source
  const explicitNoDrawing = ['no_drawing', '无图'].includes(firstText(status).toLowerCase()) || ['no_drawing', '无图'].includes(firstText(statusLabel).toLowerCase())
  const hasDrawing = Boolean(!explicitNoDrawing && (previewUrl || downloadUrl || source || fileName))
  if (!status && !statusLabel && !hasDrawing) return null
  return {
    previewUrl: explicitNoDrawing ? '' : previewUrl,
    downloadUrl: explicitNoDrawing ? '' : downloadUrl,
    fileName: explicitNoDrawing ? '' : fileName,
    source: explicitNoDrawing ? '' : source,
    status: explicitNoDrawing ? 'no_drawing' : status,
    statusLabel: explicitNoDrawing ? '无图' : (statusLabel || (hasDrawing ? '有图' : '未标记'))
  }
}
function orderDrawingStatusLabel(item = {}) { return orderDrawingInfo(item)?.statusLabel || '无图' }
function orderDrawingStatusClass(item = {}) { return orderDrawingStatusLabel(item) === '无图' ? 'is-empty' : 'is-ready' }
function orderDrawingUrl(item = {}, preferred = 'preview') {
  const info = orderDrawingInfo(item)
  const raw = preferred === 'download' ? firstText(info?.downloadUrl, info?.previewUrl) : firstText(info?.previewUrl, info?.downloadUrl)
  return resolveDrawingFileUrl(raw)
}
function orderDrawingCanPreview(item = {}) { return Boolean(orderDrawingUrl(item, 'preview')) }
function orderDrawingCanDownload(item = {}) { return Boolean(orderDrawingUrl(item, 'download')) }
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
function openDrawingPreviewDialog(options = {}) {
  drawingPreviewDialog.value?.open?.({
    title: options.title || '采购图纸',
    fileName: options.fileName || '采购图纸',
    ...options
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
  const url = orderDrawingUrl(item, 'preview')
  if (!url) {
    toast.showToast('当前图纸缺少可预览地址')
    return
  }
  const fileName = orderDrawingFileName(item)
  uni.showLoading({ title: '加载图纸', mask: true })
  try {
    const resolvedUrl = resolveDrawingFileUrl(url)
    const resource = await fetchDrawingPreviewResource(resolvedUrl, { label: '图纸加载失败' })
    const contentType = drawingResourceMimeType(resource, 'application/octet-stream')
    const title = firstText(item.materialName, item.material_name, '采购图纸')
    uni.hideLoading()

    if (isImageDrawingResource({ ...resource, contentType, url: resolvedUrl, fileName }) || orderDrawingIsImage(item, url)) {
      const previewResource = await drawingResourcePreviewUrl(resource, contentType || 'image/png', fileName)
      if (!previewResource.imageUrl) throw new Error('图纸图片预览失败')
      openDrawingPreviewDialog({
        mode: 'image',
        title,
        fileName: drawingFileNameFromDisposition(resource, fileName),
        imageUrl: previewResource.imageUrl,
        releaseUrl: previewResource.releaseUrl
      })
      return
    }

    const dxfText = await drawingResourceText(resource)
    resource.text = dxfText
    if (await isDxfDrawingResource(resource, [resolvedUrl, url, fileName])) {
      openDrawingPreviewDialog({
        mode: 'dxf',
        title,
        fileName,
        dxfText
      })
      return
    }

    openDrawingPreviewDialog({
      title,
      fileName,
      notice: '移动端暂不支持该图纸格式，请下载后使用对应软件查看。'
    })
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸预览失败')
  }
}
async function downloadOrderDrawing(item = {}) {
  const url = orderDrawingUrl(item, 'download')
  if (!url) {
    toast.showToast('当前图纸缺少可下载地址')
    return
  }
  uni.showLoading({ title: '下载图纸', mask: true })
  try {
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
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸下载失败')
  }
}
function formatDateTime(value) {
  const text = firstText(value).replace('T', ' ')
  const match = text.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  return match ? `${match[1]}-${match[2]}-${match[3]} ${match[4]}:${match[5]}` : displayValue(text.slice(0, 16))
}
function approvalBusinessDateValue(value, dateOnly = false) {
  const formatted = formatDateTime(value)
  if (!formatted || formatted === '-') return ''
  return dateOnly ? formatted.slice(0, 10) : formatted
}
function formatDialogDate(value) { return formatDateTime(value) }
function formatTime(value) {
  const text = firstText(value)
  if (!text) return ''
  const date = new Date(text)
  if (!Number.isNaN(date.getTime())) {
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    const hour = String(date.getHours()).padStart(2, '0')
    const minute = String(date.getMinutes()).padStart(2, '0')
    return `${month}/${day} ${hour}:${minute}`
  }
  const normalized = text.replace('T', ' ')
  const match = normalized.match(/(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  return match ? `${match[1]}/${match[2]} ${match[3]}:${match[4]}` : normalized.slice(5, 16)
}
function sessionGroupLabel(value) {
  const time = value ? new Date(value).getTime() : Date.now()
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (time >= start) return '今天'
  if (time >= start - 86400000) return '昨天'
  if (time >= start - 86400000 * 7) return '近七天'
  return '更早'
}
function relativeTime(value) {
  const diff = Date.now() - new Date(value || Date.now()).getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时`
  return `${Math.floor(diff / 86400000)} 天`
}
function normalizeSessionSummary(session = {}) {
  const updatedAt = firstText(session.updatedAt, session.updated_at, session.lastMessageAt, session.last_message_at, session.createdAt, session.created_at, new Date().toISOString())
  return {
    sessionId: firstText(session.sessionId, session.session_id, session.id),
    title: firstText(session.title, session.name, '设计主管对话'),
    updatedAt,
    timeLabel: relativeTime(updatedAt)
  }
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
function normalizeMessage(raw = {}, designImportPreviewMap = new Map()) {
  const role = firstText(raw.role, raw.type).includes('user') ? 'user' : firstText(raw.role, raw.type, 'assistant')
  const meta = record(raw.metadata || raw.meta || raw.state || raw.data || raw.payload)
  const widgets = normalizeList(raw.widgets || raw.uiWidgets || raw.ui_widgets || raw.messageWidgets || raw.message_widgets || meta.widgets)
  const interaction = normalizeInteraction(raw.interaction || raw.interactionRequest || raw.interaction_request || meta.interaction || meta.interactionRequest || meta.interaction_request || raw)
  const rawContent = firstText(
    raw.content,
    raw.text,
    raw.displayContent,
    raw.display_content,
    raw.assistant_message,
    raw.assistantMessage,
    meta.assistant_message,
    meta.assistantMessage,
    meta.message,
    raw.message
  )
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
  return {
    ...raw,
    role,
    content,
    createdAt: firstText(raw.createdAt, raw.created_at, raw.time, raw.timestamp, new Date().toISOString()),
    widgets,
    uiActions: normalizeList(raw.uiActions || raw.ui_actions),
    interaction
  }
}
function messageHasDisplayContent(message) { return Boolean(message.content || message.widgets.length || message.uiActions.length || message.interaction) }
function extractSessionState(res = {}) {
  const data = record(res.data)
  const state = record(res.state || data.state || data.session?.state || data)
  const stateEvents = normalizeList(state.events || state.eventLog || state.event_log)
  const rootEvents = normalizeList(res.events || data.events || data.eventLog || data.event_log)
  const stateMessages = normalizeList(state.messages)
  const rootMessages = normalizeList(data.messages || data.message_list || data.conversation?.messages)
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

function applySession(res) {
  const state = extractSessionState(res)
  sessionState.value = state
  const previewMap = buildDesignImportPreviewMap(state)
  const nextMessages = normalizeList(state.messages).map((message) => normalizeMessage(message, previewMap)).filter(messageHasDisplayContent)
  syncSubmittedDesignImportKeysFromState(state)
  syncSubmittedDesignImportKeysFromMessages(nextMessages)
  messages.value = nextMessages
  sessionId.value = firstText(state.id, state.sessionId, state.session_id, sessionId.value)
  switchDesignUploadProgressSession(sessionId.value)
  observeDesignUploadProgress(state)
  scrollToBottom()
}
function scrollToBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => { scrollIntoView.value = 'bottom-anchor' })
  })
}
function zh(text) { return text.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))) }
const approvalLabels = {
  mold: zh('\\u6a21\\u53f7'),
  requestNo: zh('\\u5355\\u53f7'),
  type: zh('\\u7c7b\\u578b'),
  currentNode: zh('\\u5f53\\u524d\\u8282\\u70b9'),
  designSubmit: zh('\\u8bbe\\u8ba1\\u4e0a\\u4f20\\u63d0\\u4ea4'),
  node: zh('\\u8282\\u70b9'),
  reject: zh('\\u9a73\\u56de'),
  refused: zh('\\u62d2\\u7edd'),
  approved: zh('\\u5df2\\u901a\\u8fc7'),
  pass: zh('\\u901a\\u8fc7'),
  done: zh('\\u5b8c\\u6210'),
  end: zh('\\u7ed3\\u675f'),
  pending: zh('\\u5f85\\u5ba1'),
  processing: zh('\\u5904\\u7406\\u4e2d'),
  waiting: zh('\\u5f85\\u6d41\\u8f6c'),
  pendingHandle: zh('\\u5f85\\u5904\\u7406'),
  submitted: zh('\\u5df2\\u63d0\\u4ea4'),
  material: zh('\\u7269\\u6599\\u660e\\u7ec6'),
  manager: zh('\\u8d85\\u7ea7\\u7ba1\\u7406\\u5458'),
  flowName: zh('\\u6d41\\u7a0b\\u540d\\u79f0'),
  initiator: zh('\\u53d1\\u8d77\\u4eba'),
  initiateTime: zh('\\u53d1\\u8d77\\u65f6\\u95f4'),
  designOrder: zh('\\u8bbe\\u8ba1\\u8ba2\\u5355'),
  approving: zh('\\u5ba1\\u6279\\u4e2d'),
  rejected: zh('\\u5df2\\u9a73\\u56de'),
  noMaterial: zh('\\u6682\\u65e0\\u7269\\u6599\\u660e\\u7ec6'),
  materialLoaded: zh('\\u5df2\\u52a0\\u8f7d\\uff0c\\u8bf7\\u5728\\u5ba1\\u6279\\u6d41\\u7a0b\\u4e0b\\u65b9\\u67e5\\u770b'),
  workflow: '审批流程',
  loadingWorkflow: '正在读取审批流程...',
  emptyWorkflow: '暂未返回审批流程',
  records: '审批记录',
  loadingRecords: '正在读取审批记录...',
  emptyRecords: '暂无审批记录',
  commentTitle: '审批意见',
  commentPlaceholder: '请输入审批意见（驳回时必填）',
  detailOpenFailed: '审批详情读取失败',
  designApprovalDetail: '设计审批详情',
  comment: '审批意见'
}
function approvalMeta(row = {}) {
  return [
    { label: approvalLabels.mold, value: displayValue(approvalMoldNo(row)) },
    { label: approvalLabels.requestNo, value: displayValue(approvalRequestNo(row)) },
    { label: approvalLabels.type, value: displayValue(firstText(row.businessType, row.business_type, row.type)) },
    { label: approvalLabels.currentNode, value: displayValue(approvalNodeLabel(row)) }
  ]
}
function approvalWidgetSections(widget = {}) { return normalizeList(widget?.sections) }
function isMaterialDetailSection(section = {}) {
  const title = firstText(section.title, section.label, section.name)
  if (title.includes(approvalLabels.material) || title.includes('明细预览')) return true
  const keys = new Set(widgetColumns(section).map((column) => column.key))
  const groups = [
    ['materialNo', 'material_no', 'item_code_full', 'itemCodeFull'],
    ['materialName', 'material_name', 'item_name', 'itemName'],
    ['specification', 'spec', 'spec_raw', 'specRaw'],
    ['quantity', 'qty', 'num']
  ]
  return groups.filter((group) => group.some((key) => keys.has(key))).length >= 3
}
function approvalDetailMaterialItems(detail = {}) {
  const safeDetail = record(detail)
  const sources = [
    safeDetail,
    record(safeDetail.data),
    record(safeDetail.payload),
    record(safeDetail.businessDetail),
    record(safeDetail.business_detail),
    record(safeDetail.erpDetail),
    record(safeDetail.erp_detail),
    record(safeDetail.approvalOrder),
    record(safeDetail.approval_order),
    record(safeDetail.request),
    record(safeDetail.requestInfo),
    record(safeDetail.request_info)
  ]
  const keys = ['items', 'details', 'rows', 'materialItems', 'material_items', 'materialRows', 'material_rows', 'previewRows', 'preview_rows', 'orderItems', 'order_items', 'pendingDetails', 'pending_details']
  for (const source of sources) {
    for (const key of keys) {
      const rows = normalizeList(source[key])
      if (rows.length) return rows
    }
  }
  return []
}
function approvalMaterialRowIdentity(row = {}) {
  return firstText(
    row.id,
    row.detailId,
    row.detail_id,
    row.seq,
    row.lineNo,
    row.line_no,
    row.materialNo,
    row.material_no
  )
}
function mergeApprovalMaterialRow(detailRows = [], row = {}) {
  const identity = approvalMaterialRowIdentity(row)
  if (!identity) return row
  const detailRow = detailRows.find((candidate) => approvalMaterialRowIdentity(candidate) === identity)
  if (!detailRow) return row
  const merged = { ...detailRow }
  Object.keys(row).forEach((key) => {
    if (row[key] !== undefined && row[key] !== null) merged[key] = row[key]
  })
  return merged
}
function approvalMaterialFallbackColumns() {
  return [
    { key: 'seq', label: '序号' },
    { key: 'materialNo', label: '编码' },
    { key: 'materialName', label: '名称' },
    { key: 'specification', label: '规格' },
    { key: 'materialMark', label: '材质' },
    { key: 'quantity', label: '数量' },
    { key: 'drawingPreviewUrl', label: '图纸' },
    { key: 'statusLabel', label: '状态' }
  ]
}
function authoritativeApprovalMaterialItems(detail = {}) {
  const source = record(detail)
  return normalizeList(source.items || source.details || source.materialItems || source.material_items)
}
function authoritativeApprovalMaterialCategory(detail = {}) {
  const items = authoritativeApprovalMaterialItems(detail)
  return resolveMaterialCollectionCategory(items, detail)
}
function authoritativeApprovalDrawingColumn(category) {
  return category !== 'steel'
}
function buildAuthoritativeApprovalMaterialSections(detail = {}) {
  const source = record(detail)
  const rawItems = authoritativeApprovalMaterialItems(source)
  if (!rawItems.length) return []
  const businessId = firstText(source.businessId, source.business_id, source.requestId, source.request_id)
  const category = authoritativeApprovalMaterialCategory(source)
  const rows = rawItems.map((rawItem, index) => {
    const item = record(rawItem)
    const row = {
      ...item,
      id: item.id ?? item.detailId ?? item.detail_id,
      detailId: item.detailId ?? item.detail_id ?? item.id,
      seq: item.seq ?? item.lineNo ?? item.line_no ?? item.rowIndex ?? item.row_index ?? index + 1,
      materialNo: firstText(item.materialNo, item.material_no, item.itemCode, item.item_code, item.code),
      materialName: firstText(item.materialName, item.material_name, item.itemName, item.item_name, item.name),
      materialMark: firstText(item.materialMark, item.material_mark, item.material, item.steelGrade, item.steel_grade),
      specification: firstText(item.specification, item.spec, item.specRaw, item.spec_raw),
      materialType: materialTypeDisplay(item),
      materialTypeLabel: materialTypeDisplay(item),
      materialCategory: firstText(item.materialCategory, item.material_category),
      materialCategoryLabel: firstText(item.materialCategoryLabel, item.material_category_label),
      quantity: item.quantity ?? item.qty ?? item.num ?? 0,
      unit: firstText(item.unit, item.unitName, item.unit_name),
      drawingAccessStatus: firstText(item.drawingAccessStatus, item.drawing_access_status),
      drawingStatus: firstText(item.drawingStatus, item.drawing_status),
      drawingStatusLabel: firstText(item.drawingStatusLabel, item.drawing_status_label, item.drawingFlag, item.drawing_flag),
      drawingPreviewUrl: firstText(item.drawingPreviewUrl, item.drawing_preview_url, item.previewUrl, item.preview_url),
      drawingDownloadUrl: firstText(item.drawingDownloadUrl, item.drawing_download_url, item.downloadUrl, item.download_url),
      drawingFileName: firstText(item.drawingFileName, item.drawing_file_name, item.drawingName, item.drawing_name),
      statusLabel: firstText(item.statusLabel, item.status_label, item.status, item.currentStatusLabel, item.current_status_label),
      supplierName: firstText(item.supplierName, item.supplier_name, item.supplier),
      modifyReason: firstText(item.modifyReason, item.modify_reason, item.changeReason, item.change_reason),
      detailVersion: firstText(item.detailVersion, item.detail_version, source.detailVersion, source.detail_version),
      requestStageCode: firstText(item.requestStageCode, item.request_stage_code, item.currentStageCode, item.current_stage_code, source.currentStageCode, source.current_stage_code),
      editable: item.editable ?? item.isEditable ?? item.is_editable ?? item.canEdit ?? item.can_edit,
      editBlockedReason: firstText(item.editBlockedReason, item.edit_blocked_reason),
      scrapMatchAvailable: item.scrapMatchAvailable ?? item.scrap_match_available,
      scrapMatchSummary: firstText(item.scrapMatchSummary, item.scrap_match_summary),
      scrapMatchCandidates: item.scrapMatchCandidates ?? item.scrap_match_candidates ?? [],
      scrapDecision: firstText(item.scrapDecision, item.scrap_decision),
      scrapDecisionStatus: firstText(item.scrapDecisionStatus, item.scrap_decision_status),
      scrapDecisionLabel: firstText(item.scrapDecisionLabel, item.scrap_decision_label),
      scrapInventoryId: item.scrapInventoryId ?? item.scrap_inventory_id,
      scrapReservedQuantity: item.scrapReservedQuantity ?? item.scrap_reserved_quantity ?? 0,
      purchaseQuantityAfterDeduction: item.purchaseQuantityAfterDeduction ?? item.purchase_quantity_after_deduction,
      isDraftItem: item.isDraftItem ?? item.is_draft_item,
      __orderRequestId: businessId,
      __approvalRowKey: firstText(item.__approvalRowKey, designApprovalPurchaseRowKey(item, index, businessId))
    }
    return row
  })
  const columns = [
    { key: 'seq', label: '序号', width: 80, align: 'center' },
    { key: 'materialNo', label: '编码', width: 200 },
    { key: 'materialName', label: '名称', width: 180 }
  ]
  if (authoritativeApprovalDrawingColumn(category)) columns.push({ key: 'drawing', label: '图纸', width: 148, align: 'center' })
  columns.push({ key: 'materialMark', label: '材质', width: 130 })
  columns.push({ key: 'specification', label: '规格', width: 240 })
  columns.push({ key: 'materialType', label: '材料类型', width: 160 })
  columns.push({ key: 'quantity', label: '数量', width: 140, align: 'right' })
  columns.push({ key: 'idleDecision', label: '闲置匹配', width: 200, align: 'center' })
  columns.push({ key: 'statusLabel', label: '状态', width: 120, align: 'center' })
  columns.push({ key: 'supplierName', label: '供应商', width: 150 })
  columns.push({ key: 'modifyReason', label: '修改原因', width: 180 })
  columns.push({ key: 'actions', label: '操作', width: 140, align: 'center' })
  return [{
    title: category === 'mixed' ? '采购物料明细（混合）' : '采购物料明细',
    rows,
    columns,
    __totalRows: rows.length,
    emptyText: 'ERP 暂无可展示的采购物料明细。'
  }]
}
function buildApprovalMoldRepairQuantitySections(widget = {}, detail = {}) {
  const visibleKeys = new Set(['moldNo', 'materialNo', 'newQtyConfirm', 'associationStatusLabel'])
  const sections = approvalWidgetSections(widget)
    .filter((section) => widgetColumns(section).some((column) => ['newQtyConfirm', 'new_qty_confirm'].includes(firstText(column.key, column.prop, column.field))))
    .map((section) => ({
      ...section,
      title: '修改图纸异常与数量确认',
      columns: widgetColumns(section).filter((column) => visibleKeys.has(firstText(column.key, column.prop, column.field))),
      rows: widgetRows(section)
    }))
    .filter((section) => section.rows.length)
  if (sections.length) return sections

  const fallbackRows = approvalDetailMaterialItems(detail).filter((row) => firstText(row.exceptionId, row.exception_id))
  if (!fallbackRows.length) return []
  return [{
    title: '修改图纸异常与数量确认',
    rows: fallbackRows,
    columns: [
      { key: 'moldNo', label: '模号' },
      { key: 'materialNo', label: '零件号' },
      { key: 'newQtyConfirm', label: '新图数量（PCS）' },
      { key: 'associationStatusLabel', label: '异常关联' }
    ]
  }]
}
function approvalItemCurrentStageCode(row = {}) {
  const detail = record(activeApprovalDetail.value)
  const interactionValues = record(activeApprovalInteraction.value?.values)
  const selected = record(activeApprovalSelected.value)
  return firstText(
    row.requestStageCode,
    row.request_stage_code,
    row.currentStageCode,
    row.current_stage_code,
    detail.requestStageCode,
    detail.request_stage_code,
    detail.currentStageCode,
    detail.current_stage_code,
    interactionValues.requestStageCode,
    interactionValues.request_stage_code,
    interactionValues.currentStageCode,
    interactionValues.current_stage_code,
    selected.requestStageCode,
    selected.request_stage_code,
    selected.currentStageCode,
    selected.current_stage_code
  ).toLowerCase()
}
function approvalItemEditability(row = {}) {
  const explicitEditable = booleanLike(row.editable ?? row.isEditable ?? row.is_editable ?? row.canEdit ?? row.can_edit)
  const explicitReason = firstText(row.editBlockedReason, row.edit_blocked_reason)
  if (explicitEditable === true) return { editable: true, reason: '' }
  if (explicitEditable === false && explicitReason) return { editable: false, reason: explicitReason }
  if (!['design_manager', 'mold_manager'].includes(managerRoleKey.value)) {
    return { editable: false, reason: explicitReason || '当前角色不允许修改设计订单明细' }
  }

  const stageCode = approvalItemCurrentStageCode(row)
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
  const orderedQuantityRaw = row.orderedQuantity ?? row.ordered_quantity
  const hasOrderedQuantity = firstText(orderedQuantityRaw) !== ''
  const orderedQuantity = hasOrderedQuantity ? Number(orderedQuantityRaw) : null
  if (statusLabel === zh('\\u5f85\\u4e0b\\u5355') || (orderedQuantity !== null && Number.isFinite(orderedQuantity) && orderedQuantity <= 0) || !stageCode) {
    return { editable: true, reason: '' }
  }
  return { editable: false, reason: explicitReason || '当前阶段不允许修改' }
}
function buildApprovalMaterialSections(widget = {}, detail = {}) {
  const detailRows = approvalDetailMaterialItems(detail)
  const widgetSections = approvalWidgetSections(widget)
    .filter(isMaterialDetailSection)
    .filter((section) => widgetRows(section).length)
    .map((section) => ({
      ...section,
      rows: widgetRows(section).map((row) => mergeApprovalMaterialRow(detailRows, row))
    }))
  if (widgetSections.length) return widgetSections
  if (!detailRows.length) return []
  return [{
    title: approvalLabels.material,
    rows: detailRows,
    columns: approvalMaterialFallbackColumns()
  }]
}
function moldRepairRowKey(row = {}, rowIndex = 0, sectionIndex = 0) {
  const exceptionId = firstText(row.exceptionId, row.exception_id)
  const moldNo = firstText(row.moldNo, row.mold_no)
  const materialNo = firstText(row.materialNo, row.material_no, row.partNo, row.part_no)
  return `${sectionIndex}:${exceptionId || `${moldNo}:${materialNo}:${rowIndex}`}`
}
function moldRepairQuantityRecognition(row = {}) {
  const value = row.quantityRecognition ?? row.quantity_recognition
  return record(value)
}
function moldRepairQuantityStatus(row = {}) {
  return firstText(
    moldRepairQuantityRecognition(row).status,
    moldRepairQuantityRecognition(row).recognitionStatus,
    moldRepairQuantityRecognition(row).recognition_status
  ).toLowerCase()
}
function moldRepairQuantityStatusLabel(row = {}) {
  const status = moldRepairQuantityStatus(row)
  return {
    recognized: '已识别',
    confirmed_manual: '人工确认',
    confirmed: '人工确认',
    needs_confirmation: '待人工确认'
  }[status] || firstText(status, '待识别')
}
function moldRepairConfirmedQuantity(row = {}) {
  const status = moldRepairQuantityStatus(row)
  const value = Number(firstText(moldRepairQuantityRecognition(row).newQty, moldRepairQuantityRecognition(row).new_qty))
  if (!['recognized', 'confirmed_manual', 'confirmed'].includes(status) || !Number.isInteger(value) || value <= 0) return null
  return value
}
function moldRepairChangeTypeLabel(row = {}) {
  const changeType = firstText(row.changeType, row.change_type).toLowerCase()
  if (['删除', '去除', 'delete', 'remove'].includes(changeType)) return '去除'
  if (['添加', '新增', 'add', 'create'].includes(changeType)) return '新增'
  return ''
}
function moldRepairAssociationStatus(row = {}) {
  return firstText(row.associationStatus, row.association_status).toLowerCase()
}
function moldRepairAssociationStatusLabel(row = {}) {
  const status = moldRepairAssociationStatus(row)
  return firstText(
    row.associationStatusLabel,
    row.association_status_label,
    {
      waiting_receiver: '等待委外关联',
      unique_matched: '已唯一匹配',
      confirmed: '已确认权威订单',
      multiple_matched: '已匹配多个委外单（均发送）',
      receiver_conflict: '多个订单待确认',
      not_applicable: '无需下游关联'
    }[status],
    status,
    '-'
  )
}
function moldRepairAssociationOptions(row = {}) {
  return normalizeList(row.associationOptions || row.association_options)
}
function moldRepairOrderId(option = {}) {
  return firstText(option.orderId, option.order_id)
}
function moldRepairOrderLabel(option = {}) {
  const orderId = moldRepairOrderId(option)
  const orderNo = firstText(option.orderNo, option.order_no, orderId)
  const receiverName = firstText(option.receiverName, option.receiver_name, '未知加工商')
  return [orderNo, receiverName].filter(Boolean).join(' · ')
}
async function confirmMoldRepairQuantity(row = {}, rowIndex = 0, sectionIndex = 0) {
  const key = moldRepairRowKey(row, rowIndex, sectionIndex)
  if (moldRepairQuantitySubmitting[key]) return
  if (approvalReadOnly.value) {
    toast.showErrorToast('当前为只读查看，不能确认修改图纸数量')
    return
  }
  const exceptionId = Number(firstText(row.exceptionId, row.exception_id))
  const newQty = Number(moldRepairQuantityDrafts[key])
  if (!Number.isFinite(exceptionId) || exceptionId <= 0) {
    moldRepairQuantityErrors[key] = '异常编号缺失，请刷新后重试'
    toast.showErrorToast(moldRepairQuantityErrors[key])
    return
  }
  if (!Number.isInteger(newQty) || newQty <= 0) {
    moldRepairQuantityErrors[key] = '请输入大于 0 的整数 PCS 数量'
    toast.showErrorToast(moldRepairQuantityErrors[key])
    return
  }

  moldRepairQuantitySubmitting[key] = true
  moldRepairQuantityErrors[key] = ''
  try {
    const response = await designUploadApi.confirmMoldRepairQuantity(exceptionId, { newQty })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '新图数量确认失败')
    moldRepairQuantityDrafts[key] = ''
    toast.showSuccessToast('新图数量已确认')
    await refreshActiveApprovalDetail()
  } catch (error) {
    moldRepairQuantityErrors[key] = error?.message || '新图数量确认失败'
    toast.showErrorToast(moldRepairQuantityErrors[key])
  } finally {
    moldRepairQuantitySubmitting[key] = false
  }
}
async function confirmMoldRepairOrderLink(row = {}, option = {}, rowIndex = 0, sectionIndex = 0) {
  const key = moldRepairRowKey(row, rowIndex, sectionIndex)
  if (moldRepairAssociationSubmitting[key]) return
  if (approvalReadOnly.value) {
    toast.showErrorToast('当前为只读查看，不能确认异常订单关联')
    return
  }
  const exceptionId = Number(firstText(row.exceptionId, row.exception_id))
  const orderId = Number(moldRepairOrderId(option))
  const orderLineKey = firstText(option.orderLineKey, option.order_line_key)
  if (!Number.isFinite(exceptionId) || exceptionId <= 0 || !Number.isFinite(orderId) || orderId <= 0 || !orderLineKey) {
    moldRepairAssociationErrors[key] = '关联数据不完整，请刷新后重试'
    toast.showErrorToast(moldRepairAssociationErrors[key])
    return
  }

  moldRepairAssociationSubmitting[key] = true
  moldRepairAssociationErrors[key] = ''
  try {
    const response = await designUploadApi.confirmMoldRepairOrderLink({
      orderType: 'entrust_outsource_order',
      orderId,
      orderLineKey,
      exceptionId
    })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '修改图纸异常关联确认失败')
    toast.showSuccessToast('异常订单关联已确认')
    await refreshActiveApprovalDetail()
  } catch (error) {
    moldRepairAssociationErrors[key] = error?.message || '修改图纸异常关联确认失败'
    toast.showErrorToast(moldRepairAssociationErrors[key])
  } finally {
    moldRepairAssociationSubmitting[key] = false
  }
}
function approvalStateFromState(state = {}, primaryStateKey = activeApprovalStateKey()) {
  const secondaryStateKey = primaryStateKey === 'mold_manager_approval'
    ? 'design_order_transfer'
    : 'mold_manager_approval'
  const approvalStates = [
    record(state[primaryStateKey]),
    record(state.procurement_approval),
    record(state.approvalState),
    record(state.approval_state),
    record(state[secondaryStateKey])
  ]
  return approvalStates.find((approvalState) => Object.keys(record(
    approvalState.detail || approvalState.approvalDetail || approvalState.approval_detail
  )).length) || approvalStates.find((approvalState) => Object.keys(approvalState).length) || {}
}
function approvalDetailFromState(state = {}) {
  const primaryStateKey = activeApprovalStateKey()
  const approvalState = approvalStateFromState(state, primaryStateKey)
  return record(approvalState.detail || approvalState.approvalDetail || approvalState.approval_detail)
}
function approvalRowsFromSection(section = {}) { return normalizeList(section.rows || section.data || section.items) }
function workflowTitle(row = {}, index = 0) { return displayValue(firstText(row.nodeName, row.node_name, row.title, row.name), index === 0 ? approvalLabels.designSubmit : approvalLabels.node + ' ' + (index + 1)) }
function workflowStatus(row = {}) { return designApprovalStatusLabel(firstText(row.statusLabel, row.status_label, row.statusText, row.status_text, row.status), '-') }
function workflowPeople(row = {}) { return approvalNodePeople(row).join('、') }
function workflowTime(row = {}) { return firstText(row.completedAt, row.completed_at, row.actionTime, row.action_time, row.startedAt, row.started_at, row.timeText, row.time_text, row.updatedAt, row.updated_at, row.createdAt, row.created_at) }
function workflowComment(row = {}) { return firstText(row.actionComment, row.action_comment, row.comment, row.opinion) }
function workflowTone(row = {}) {
  const text = [workflowStatus(row), row.status, row.state].map((item) => firstText(item).toLowerCase()).join(' ')
  if (text.includes(approvalLabels.reject) || text.includes(approvalLabels.refused) || text.includes('reject')) return 'reject'
  if (text.includes(approvalLabels.pass) || text.includes(approvalLabels.done) || text.includes(approvalLabels.end) || text.includes('approved') || text.includes('completed')) return 'done'
  if (text.includes(approvalLabels.pending) || text.includes(approvalLabels.processing) || text.includes('pending') || text.includes('active')) return 'active'
  if (text.includes(approvalLabels.waiting) || text.includes('waiting')) return 'waiting'
  return 'waiting'
}
function workflowAvatarText(people = '') { return firstText(people).slice(0, 1) || zh('\\u7406') }
function workflowAssigneeStatus(row = {}) {
  const nodeType = firstText(row.nodeType, row.node_type)
  if (nodeType === 'start') return '已提交'
  if (nodeType === 'end') return workflowTone(row) === 'done' ? '已结束' : '待流转'
  if (workflowTone(row) === 'reject') return '已驳回'
  const status = workflowStatus(row)
  if (status.includes(approvalLabels.pending) || /pending/i.test(status)) return approvalLabels.pendingHandle
  if (status.includes(approvalLabels.waiting) || /waiting/i.test(status)) return approvalLabels.waiting
  if (status.includes(approvalLabels.pass) || status.includes(approvalLabels.done) || /approved|completed/i.test(status)) return '已处理'
  return status
}
function workflowMaterialButton(row = {}, index = 0) {
  const title = workflowTitle(row, index)
  if (index === 0 || title.includes(zh('\\u4e0a\\u4f20')) || title.includes(zh('\\u63d0\\u4ea4'))) return approvalMaterialSections.value.length ? approvalLabels.material : ''
  return ''
}
function normalizeWorkflowRows(detail = {}, workflowSections = []) {
  const safeDetail = record(detail)
  let rows = normalizeList(workflowSections).flatMap((section) => approvalRowsFromSection(section))
  const detailRows = approvalPresentationList(safeDetail, 'nodes')
  if (detailRows.length) rows = detailRows
  const records = approvalPresentationList(safeDetail, 'records')
  const instance = approvalInstanceInfo(safeDetail)
  const submitRecord = records.find((item) => /submit/i.test(firstText(item.action)) || [approvalLabels.designSubmit, zh('\\u53d1\\u8d77'), zh('\\u63d0\\u4ea4'), zh('\\u5f00\\u59cb')].some((token) => firstText(item.nodeName, item.node_name).includes(token)))
  const hasSubmit = rows.some((row, index) => index === 0 && [zh('\\u4e0a\\u4f20'), zh('\\u63d0\\u4ea4'), zh('\\u53d1\\u8d77')].some((token) => workflowTitle(row, index).includes(token)))
  const submitter = firstText(submitRecord?.approverName, submitRecord?.approver_name, submitRecord?.operatorName, submitRecord?.operator_name, instance.initiatorName, instance.initiator_name, approvalPresentationValue(safeDetail, 'submitterName', 'submitter_name'))
  const submitTime = firstText(submitRecord?.actionTime, submitRecord?.action_time, instance.startTime, instance.start_time, approvalPresentationValue(safeDetail, 'createdAt', 'created_at', 'createTime', 'create_time'))
  if (!hasSubmit && !rows.some(row => firstText(row.nodeType, row.node_type) === 'start') && (rows.length || submitRecord || submitter || submitTime)) {
    rows = [{
      nodeName: approvalLabels.designSubmit,
      statusLabel: approvalLabels.approved,
      nodeType: 'start',
      approvers: submitter,
      actionComment: firstText(submitRecord?.comment, submitRecord?.opinion),
      actionTime: submitTime
    }, ...rows]
  }
  return rows.map((row, index) => {
    const tone = workflowTone(row)
    const people = workflowPeople(row)
    return {
      title: workflowTitle(row, index),
      status: workflowStatus(row),
      tone,
      people,
      peopleList: approvalNodePeople(row),
      parallelNodes: normalizeList(row.parallelNodes || row.parallel_nodes).map((branch, branchIndex) => ({
        title: workflowTitle(branch, branchIndex),
        people: workflowPeople(branch),
        status: workflowStatus(branch),
        tone: workflowTone(branch),
        time: workflowTime(branch) ? formatDateTime(workflowTime(branch)) : '',
        comment: workflowComment(branch)
      })),
      avatar: workflowAvatarText(people),
      assigneeStatus: workflowAssigneeStatus(row, tone),
      time: workflowTime(row) ? formatDateTime(workflowTime(row)) : '',
      comment: workflowComment(row),
      materialButton: workflowMaterialButton(row, index)
    }
  })
}
function normalizeApprovalRecords(detail = {}, options = {}) {
  const safeDetail = record(detail)
  const includeSubmit = options?.includeSubmit === true
  return approvalPresentationList(safeDetail, 'records').filter(row => includeSubmit || firstText(row.action).toLowerCase() !== 'submit').map((row, index) => {
    const actionValue = firstText(row.actionLabel, row.action_label, row.action, row.statusLabel, row.status_label, row.status)
    const actionMap = {
      submit: approvalLabels.submitted,
      approve: '通过',
      approved: '通过',
      reject: '驳回',
      rejected: '驳回',
      transfer: '转交'
    }
    const normalizedAction = actionMap[actionValue.toLowerCase()] || designStatusLabel(actionValue, '操作')
    const isSubmit = actionValue.toLowerCase() === 'submit'
    return {
      title: displayValue(firstText(row.nodeName, row.node_name, row.title), isSubmit ? '发起' : `审批记录 ${index + 1}`),
      action: normalizedAction,
      people: displayValue(firstText(row.approverName, row.approver_name, row.operatorName, row.operator_name, row.actionUserName, row.action_user_name)),
      comment: firstText(row.comment, row.opinion, row.actionComment, row.action_comment),
      time: workflowTime(row) ? formatDateTime(workflowTime(row)) : ''
    }
  })
}
function cleanApprovalTitle(value = '') { return firstText(value).replace(approvalLabels.designApprovalDetail, '').replace(/^[:?]\s*/, '').trim() }
function currentWorkflow(rows = []) { return rows.find(row => row.tone === 'active') || rows.find(row => row.tone === 'reject') || rows.find(row => row.tone === 'waiting') || rows[rows.length - 1] || {} }
function submitWorkflow(rows = []) { return rows[0] || {} }
function approvalRequestInfo(detail = {}) { return record(detail.request || detail.requestInfo || detail.request_info || detail.approvalRequest || detail.approval_request) }
function approvalTaskInfo(detail = {}) { return record(detail.task || detail.taskInfo || detail.task_info || detail.currentTask || detail.current_task) }
function approvalIdentity(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  const request = approvalRequestInfo(source)
  const selected = record(source.selected)
  return {
    requestId: firstText(
      numericText(source.requestId), numericText(source.request_id),
      numericText(source.businessId), numericText(source.business_id),
      numericText(source.designOrderId), numericText(source.design_order_id),
      numericText(source.externalRequestId), numericText(source.external_request_id),
      numericText(payload.requestId), numericText(payload.request_id),
      numericText(payload.businessId), numericText(payload.business_id),
      numericText(payload.designOrderId), numericText(payload.design_order_id),
      numericText(payload.externalRequestId), numericText(payload.external_request_id),
      numericText(request.requestId), numericText(request.request_id),
      numericText(request.businessId), numericText(request.business_id),
      numericText(request.designOrderId), numericText(request.design_order_id),
      numericText(selected.requestId), numericText(selected.request_id),
      numericText(selected.businessId), numericText(selected.business_id),
      numericText(selected.designOrderId), numericText(selected.design_order_id)
    ),
    requestNo: firstText(
      source.requestNo, source.request_no,
      source.businessNo, source.business_no,
      source.orderNo, source.order_no,
      payload.requestNo, payload.request_no,
      payload.businessNo, payload.business_no,
      payload.orderNo, payload.order_no,
      request.requestNo, request.request_no,
      request.businessNo, request.business_no,
      request.orderNo, request.order_no,
      selected.requestNo, selected.request_no,
      selected.businessNo, selected.business_no,
      selected.orderNo, selected.order_no
    )
  }
}
function sameApprovalIdentity(left = {}, right = {}) {
  const a = approvalIdentity(left)
  const b = approvalIdentity(right)
  if (a.requestNo && b.requestNo) return a.requestNo === b.requestNo
  if (a.requestId && b.requestId) return a.requestId === b.requestId
  return false
}
function activeApprovalPurchaseBusinessId() {
  const context = resolveDesignApprovalPurchaseContext(
    activeApprovalSelected.value,
    activeApprovalDetail.value,
    activeApprovalInteraction.value?.values
  )
  return context.businessId
}
function isDesignManagerPurchaseApproval(source = {}) {
  const context = resolveDesignApprovalPurchaseContext(
    source,
    activeApprovalSelected.value,
    activeApprovalDetail.value,
    activeApprovalInteraction.value?.values
  )
  if (!context.isDesignOrder) return false
  if (['DESIGN_MANAGER_APPROVAL', 'MOLD_MANAGER_APPROVAL'].includes(context.nodeCode)) return true
  const nodeName = firstText(context.nodeName).toLowerCase()
  if (nodeName.includes('设计主管') || nodeName.includes('模具总经理') || nodeName.includes('模具董事长')) return true
  // Dedicated pages can receive a compact task row without node metadata. The
  // resident role is authoritative in that case, while generic approval rows
  // still require an explicit design_order business type.
  return !context.nodeCode && ['design_manager', 'mold_manager'].includes(managerRoleKey.value)
}
function approvalTaskIdFromSource(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  const task = approvalTaskInfo(source)
  const selected = record(source.selected)
  const pendingTasks = normalizeList(source.pendingTasks || source.pending_tasks || record(source.workflow).pendingTasks || record(source.progress).pendingTasks)
  const pendingTask = pendingTasks.find((item) => firstText(item.status).toLowerCase() === 'pending') || pendingTasks[0] || {}
  return firstText(
    source.taskId, source.task_id,
    payload.taskId, payload.task_id,
    task.taskId, task.task_id, task.id,
    selected.taskId, selected.task_id,
    pendingTask.taskId, pendingTask.task_id, pendingTask.id
  )
}
function approvalVersionFromSource(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  const task = approvalTaskInfo(source)
  const selected = record(source.selected)
  return firstText(
    source.version, source.approvalVersion, source.approval_version, source.taskVersion, source.task_version,
    payload.version, payload.approvalVersion, payload.approval_version, payload.taskVersion, payload.task_version,
    task.version, task.approvalVersion, task.approval_version, task.taskVersion, task.task_version,
    selected.version, selected.approvalVersion, selected.approval_version, selected.taskVersion, selected.task_version
  )
}
function approvalIdempotencyKeyFromSource(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  const task = approvalTaskInfo(source)
  const selected = record(source.selected)
  return firstText(
    source.idempotencyKey, source.idempotency_key,
    payload.idempotencyKey, payload.idempotency_key,
    task.idempotencyKey, task.idempotency_key,
    selected.idempotencyKey, selected.idempotency_key
  )
}

function approvalBusinessVersionFromSource(row = {}) {
  return firstText(findFirstDeep(record(row), ['approvalVersion', 'approval_version'], 6))
}
function approvalInstanceIdFromSource(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  const request = approvalRequestInfo(source)
  const task = approvalTaskInfo(source)
  const selected = record(source.selected)
  return firstText(
    source.instanceId, source.instance_id,
    payload.instanceId, payload.instance_id,
    request.instanceId, request.instance_id,
    task.instanceId, task.instance_id,
    selected.instanceId, selected.instance_id
  )
}
function approvalSourceModeFromSource(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  const task = approvalTaskInfo(source)
  const selected = record(source.selected)
  return firstText(source.sourceMode, source.source_mode, payload.sourceMode, payload.source_mode, task.sourceMode, task.source_mode, selected.sourceMode, selected.source_mode)
}
function approvalProcessCodeFromSource(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  const request = approvalRequestInfo(source)
  const selected = record(source.selected)
  return firstText(source.processCode, source.process_code, source.templateCode, source.template_code, payload.processCode, payload.process_code, request.processCode, request.process_code, request.templateCode, request.template_code, selected.processCode, selected.process_code, selected.templateCode, selected.template_code)
}
function findCurrentApprovalRow(row = {}) {
  const identity = approvalIdentity(row)
  const candidates = mergeApprovalRows(approvalRows.value)
  return candidates.find((candidate) => {
    const candidateIdentity = approvalIdentity(candidate)
    return Boolean(
      (identity.requestNo && candidateIdentity.requestNo && identity.requestNo === candidateIdentity.requestNo) ||
      (identity.requestId && candidateIdentity.requestId && identity.requestId === candidateIdentity.requestId)
    )
  }) || null
}
async function resolveCurrentApprovalRow(row = {}, refresh = false) {
  const source = { ...payloadOf(row), ...record(row) }
  let matched = findCurrentApprovalRow(source)
  if ((!matched || !approvalTaskIdFromSource(matched)) && refresh) {
    await loadApprovalInbox()
    matched = findCurrentApprovalRow(source)
  }
  return matched ? { ...source, ...payloadOf(matched), ...matched } : source
}
function buildApprovalSummary(detail = {}, widget = {}, workflowRows = [], selectedRow = {}) {
  const safeDetail = record(detail)
  const safeWidget = record(widget)
  const safeWorkflowRows = normalizeList(workflowRows)
  const safeSelectedRow = record(selectedRow)
  const values = record(activeApprovalInteraction.value?.values)
  const selected = { ...payloadOf(safeSelectedRow), ...safeSelectedRow, ...record(safeDetail.selected) }
  const requestInfo = approvalRequestInfo(safeDetail)
  const taskInfo = approvalTaskInfo(safeDetail)
  const instance = approvalInstanceInfo(safeDetail)
  const requestNo = displayValue(firstText(
    instance.businessNo, instance.business_no,
    approvalPresentationValue(safeDetail, 'requestNo', 'request_no', 'orderNo', 'order_no'),
    selected.requestNo, selected.request_no,
    requestInfo.requestNo, requestInfo.request_no, requestInfo.businessNo, requestInfo.business_no,
    values.requestNo, safeWidget.subtitle, approvalRequestNo(selected), approvalRequestNo(safeDetail)
  ))
  const moldNo = firstText(selected.moldCode, selected.mold_code, selected.moldNo, selected.mold_no, requestInfo.moldCode, requestInfo.moldNo, safeDetail.moldCode, safeDetail.moldNo)
  const rawTitle = firstText(
    instance.title, instance.processName, instance.process_name,
    values.businessLabel,
    selected.title, selected.businessTitle, selected.business_title,
    requestInfo.title, requestInfo.businessTitle, requestInfo.business_title,
    safeDetail.title, safeDetail.businessTitle, safeDetail.business_title,
    safeWidget.title,
    approvalTitle(selected)
  )
  let headline = displayValue(cleanApprovalTitle(rawTitle), requestNo)
  if (moldNo && !headline.includes(moldNo)) headline = moldNo + ' ' + headline
  const current = currentWorkflow(safeWorkflowRows)
  const submit = submitWorkflow(safeWorkflowRows)
  const status = approvalPresentationStatus(safeDetail, safeWorkflowRows)
  const submitter = firstText(instance.initiatorName, instance.initiator_name, submit.people, requestInfo.submitterName, requestInfo.submitter_name, requestInfo.applyUserName, requestInfo.apply_user_name, safeDetail.submitterName, safeDetail.submitter_name)
  const submitTime = firstText(instance.startTime, instance.start_time, submit.time, requestInfo.createTime, requestInfo.create_time, requestInfo.createdAt, requestInfo.created_at, safeDetail.createTime, safeDetail.create_time, safeDetail.createdAt, safeDetail.created_at)
  return {
    businessLabel: firstText(values.businessLabel, approvalLabels.designOrder),
    headline,
    requestNo,
    ...status,
    meta: [
      { label: approvalLabels.flowName, value: displayValue(firstText(instance.processName, instance.process_name, approvalPresentationValue(safeDetail, 'processName', 'process_name', 'flowName', 'flow_name'))) },
      { label: approvalLabels.currentNode, value: displayValue(firstText(instance.currentNodeName, instance.current_node_name, taskInfo.nodeName, taskInfo.node_name, current.title, approvalNodeLabel(selected))) },
      { label: approvalLabels.initiator, value: displayValue(submitter) },
      { label: approvalLabels.initiateTime, value: displayValue(formatDateTime(submitTime)) }
    ]
  }
}
function resetAuthoritativeApprovalPurchaseDetail() {
  approvalPurchaseDetailGeneration += 1
  approvalPurchaseDetail.value = null
  approvalPurchaseDetailLoading.value = false
  approvalPurchaseDetailError.value = ''
  approvalMaterialPage.value = 1
}
async function loadAuthoritativeApprovalPurchaseDetail() {
  if (!approvalPurchaseDetailRequired.value) return null
  const source = {
    ...record(activeApprovalSelected.value),
    ...record(activeApprovalDetail.value),
    values: record(activeApprovalInteraction.value?.values)
  }
  const context = resolveDesignApprovalPurchaseContext(
    source,
    activeApprovalSelected.value,
    activeApprovalDetail.value
  )
  const businessId = context.businessId
  if (!/^\d+$/.test(businessId)) {
    approvalPurchaseDetail.value = null
    approvalPurchaseDetailError.value = '审批明细缺少有效业务 ID，无法读取 ERP 权威明细。'
    return null
  }
  const generation = ++approvalPurchaseDetailGeneration
  approvalPurchaseDetailLoading.value = true
  approvalPurchaseDetailError.value = ''
  try {
    const usesWorkflowEmbeddedDetail = managerRoleKey.value === 'mold_manager'
    const response = usesWorkflowEmbeddedDetail
      ? { code: API_CODE_SUCCESS, data: source }
      : await designManagerAiConversationApi.getDesignOrderDetail(businessId)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || 'ERP 权威采购明细读取失败')
    let detail = normalizeDesignApprovalPurchaseDetail(response, businessId)
    if (!detail && approvalWidgetMaterialFallbackTrusted.value) {
      const expected = approvalIdentity({
        ...record(activeApprovalSelected.value),
        ...record(activeApprovalDetail.value),
        businessId
      })
      detail = normalizeDesignApprovalWidgetPurchaseDetail(activeApprovalWidget.value, {
        businessId,
        requestNo: expected.requestNo
      })
    }
    if (!detail) {
      throw new Error(usesWorkflowEmbeddedDetail
        ? '当前工作流未返回模具总经理可读取的完整采购明细，审批已暂停。'
        : 'ERP 权威采购明细返回为空或业务 ID 不匹配')
    }
    if (generation !== approvalPurchaseDetailGeneration) return null
    approvalPurchaseDetail.value = detail
    approvalMaterialPage.value = 1
    activeApprovalDetail.value = {
      ...mergeApprovalPurchasePresentation(activeApprovalDetail.value, detail),
      selected: activeApprovalSelected.value
    }
    return detail
  } catch (error) {
    if (generation === approvalPurchaseDetailGeneration) {
      approvalPurchaseDetail.value = null
      approvalPurchaseDetailError.value = error?.message || 'ERP 权威采购明细读取失败，请重试'
    }
    return null
  } finally {
    if (generation === approvalPurchaseDetailGeneration) approvalPurchaseDetailLoading.value = false
  }
}
function retryApprovalDetail() {
  if (!activeApprovalSelected.value && !activeApprovalDetail.value) return
  openApprovalDetail(activeApprovalSelected.value || activeApprovalDetail.value, { readOnly: approvalReadOnly.value })
}
function openApprovalMaterial(title = approvalLabels.material) {
  const source = {
    ...record(activeApprovalSelected.value),
    ...record(activeApprovalDetail.value),
    values: record(activeApprovalInteraction.value?.values)
  }
  if (isDesignManagerPurchaseApproval(source)) approvalPurchaseDetailRequired.value = true
  if (approvalPurchaseDetailRequired.value && !approvalPurchaseDetail.value && !approvalPurchaseDetailLoading.value) {
    loadAuthoritativeApprovalPurchaseDetail()
  }
  const sections = approvalMaterialSections.value
  if (!sections.length && !approvalPurchaseDetailLoading.value) {
    toast.showErrorToast(approvalLabels.noMaterial)
    return
  }
  approvalMaterialTitle.value = title || '采购明细'
  approvalMaterialPopup.value?.open('bottom')
}

async function ensureResidentSession(options = {}) {
  const force = Boolean(options.force)
  if (residentSessionId.value && !force) return residentSessionId.value
  const res = await designManagerAiConversationApi.getResidentSession()
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载设计主管工作台失败')
    return ''
  }
  residentSessionId.value = firstText(res.data?.session_id, res.data?.id, res.data?.session?.id, res.data?.session?.session_id)
  const state = res.state || res.data?.state || res.data?.session?.state || {}
  residentSessionState.value = state
  if (!Object.keys(record(sessionState.value)).length || firstText(state.roleResidentKey, state.roleContextKey) === 'design_manager') {
    sessionState.value = state
  }
  return residentSessionId.value
}
async function loadApprovalHistory() {
  if (approvalHistoryLoading.value) return
  approvalHistoryLoading.value = true
  approvalHistoryError.value = ''
  try {
    const result = await designManagerAiConversationApi.getApprovalHistory(managerRoleKey.value, 50)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '审批记录读取失败')
    approvalHistoryRows.value = normalizeList(result.data?.items || result.data)
  } catch (error) {
    approvalHistoryRows.value = []
    approvalHistoryError.value = error?.message || '审批记录读取失败'
  } finally {
    approvalHistoryLoading.value = false
  }
}
async function toggleApprovalHistory() {
  approvalHistoryOpen.value = !approvalHistoryOpen.value
  if (approvalHistoryOpen.value && !approvalHistoryRows.value.length) await loadApprovalHistory()
}
async function markManagerRoleNotificationRead(notification = {}) {
  const id = roleNotificationId(notification)
  if (!id) return { code: 500, message: '提醒缺少 notificationId' }
  const result = await designManagerAiConversationApi.markRoleNotificationRead(id, residentSessionId.value)
  if (result.code === API_CODE_SUCCESS) applyManagerRoleNotificationResponse(record(result.data))
  return result
}
async function clearManagerRoleNotifications() {
  const result = await designManagerAiConversationApi.clearRoleNotifications(residentSessionId.value)
  if (result.code === API_CODE_SUCCESS) applyManagerRoleNotificationResponse(record(result.data))
  return result
}
async function refreshManagerRoleNotifications() {
  const result = await designManagerAiConversationApi.getResidentSession()
  if (result.code !== API_CODE_SUCCESS) return result
  const state = result.state || result.data?.state || result.data?.session?.state || {}
  residentSessionId.value = firstText(residentSessionId.value, result.data?.session_id, result.data?.sessionId, result.data?.id, result.data?.session?.id, state.id, state.sessionId, state.session_id)
  residentSessionState.value = state
  return result
}
async function ensureCurrentSession(title = '设计主管对话') {
  if (sessionId.value) return sessionId.value
  const res = await designManagerAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '创建设计主管工作台失败')
    return ''
  }
  sessionId.value = firstText(res.data?.session_id, res.data?.id)
  sessionState.value = res.state || res.data?.state || {}
  upsertLocalSession({ sessionId: sessionId.value, title: res.data?.title || title, updatedAt: new Date().toISOString() })
  return sessionId.value
}
async function loadErpRoleTodos() {
  erpTodoLoading.value = true
  erpTodoError.value = ''
  try {
    const activeRoleKey = managerRoleKey.value || 'design_manager'
    const res = await designManagerAiConversationApi.listProcurementRoleTodos(activeRoleKey)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || 'ERP 业务待办读取失败')
    erpTodoRows.value = normalizeApprovalRows(normalizeList(res.data)).filter((todo) => {
      const roleKey = firstText(todo.role_key, todo.roleKey, payloadOf(todo).role_key, payloadOf(todo).roleKey)
      return (!roleKey || roleKey === activeRoleKey) && todo.todoVisible !== false
    })
  } catch (error) {
    erpTodoRows.value = []
    erpTodoError.value = error?.message || 'ERP 业务待办读取失败'
  } finally {
    erpTodoLoading.value = false
  }
}
async function loadApprovalInbox() {
  approvalLoading.value = true
  try {
    const id = await ensureResidentSession()
    if (!id) throw new Error('审批工具加载失败')
    const res = await designManagerAiConversationApi.bootstrapApproval(id)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '审批工具加载失败')
    const nextState = res.state || res.data?.state || res.data?.session?.state || sessionState.value
    const inbox = extractApprovalRows({ data: res.data, state: nextState, sessionState: nextState })
    if (res.state || res.data?.state || res.data?.session?.state) sessionState.value = nextState
    approvalRows.value = await hydrateApprovalInboxMaterialTypes(id, inbox.rows)
    approvalTotal.value = inbox.total
  } catch (error) {
    approvalRows.value = []
    approvalTotal.value = 0
    toast.showErrorToast(error?.message || '审批工具加载失败')
  } finally {
    approvalLoading.value = false
  }
}
async function hydrateApprovalInboxMaterialTypes(sessionId, rows = []) {
  return Promise.all(normalizeList(rows).map(async (row) => {
    try {
      const res = await designManagerAiConversationApi.openApprovalDetail(sessionId, approvalDetailPayload(row))
      if (res.code !== API_CODE_SUCCESS) return row
      const detail = extractApprovalDetailResponse(res, row).detail
      const kind = approvalMaterialKind(row, detail)
      return kind ? { ...row, approvalMaterialKind: kind } : row
    } catch (_) {
      return row
    }
  }))
}
async function loadRoleQueue() {
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const res = await designManagerAiConversationApi.getRoleQueueSummary()
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载当前待办任务失败')
    roleQueueItems.value = normalizeList(res.data?.items || res.data?.tasks || res.data)
    roleQueuePendingCount.value = Number(res.data?.pendingCount || res.data?.pending_count || roleQueueItems.value.length) || roleQueueItems.value.length
  } catch (error) {
    roleQueueError.value = error?.message || '加载当前待办任务失败'
    roleQueueItems.value = []
    roleQueuePendingCount.value = 0
  } finally {
    roleQueueLoading.value = false
  }
}
async function loadQualityDispatchTodos() {
  qualityDispatchLoading.value = true
  qualityDispatchError.value = ''
  try {
    const res = await designManagerAiConversationApi.listPendingQualityDispatch(100, true)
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
    await ensureResidentSession({ force: true })
    const roleRows = normalizeList(roleNotifications.value)
      .map((item) => ({ ...item, __notificationSource: 'role' }))
    const erpResult = await agentNotificationApi.listUnread({
      roleResident: managerRoleKey.value,
      limit: 50
    })
    const erpRows = erpResult.code === API_CODE_SUCCESS
      ? normalizeList(erpResult.data)
      .map((item) => ({ ...item, __notificationSource: 'erp' }))
      : []
    const erpLoaded = erpResult.code === API_CODE_SUCCESS
    const nextRows = normalizeDrawingAnomalyTodos(roleRows, erpRows)
    if (erpLoaded || (!drawingAnomalyLoaded.value && nextRows.length > 0)) {
      drawingAnomalyRows.value = nextRows
      drawingAnomalyTotalCount.value = nextRows.length
    }
    if (erpLoaded) drawingAnomalyLoaded.value = true
    if (!erpLoaded) drawingAnomalyError.value = erpResult.message || '读取 ERP 图纸异常通知失败'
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
    ? await markManagerRoleNotificationRead(item)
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
function loadTodoPage() {
  if (todoLoadPromise) return todoLoadPromise

  todoLoadPromise = (async () => {
    const isMoldManager = managerRoleKey.value === 'mold_manager'
    if (isMoldManager) {
      erpTodoRows.value = []
      erpTodoError.value = ''
      await loadApprovalInbox()
    } else {
      await Promise.all([loadQualityDispatchTodos(), loadErpRoleTodos(), loadApprovalInbox()])
    }
    if (!isMoldManager) await loadDrawingAnomalyTodos()
    await loadRoleQueue()
  })()
  return todoLoadPromise.finally(() => {
    todoLoadPromise = null
  })
}
async function openDrawingAnomalyTodo(item) {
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
      drawingAnomalySearchKeyword(item)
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
async function handleManagerNotificationOpen(notification, complete) {
  try {
    if (notification?.__notificationSource === 'role') {
      currentMode.value = 'chat'
      sessionId.value = residentSessionId.value || sessionId.value
      applySession({ state: residentSessionState.value })
      closeSessionDrawer()
      await complete?.(true)
      return
    }
    const payload = drawingAnomalyPayload(notification)
    const prompt = notificationPrompt(notification)
    const relatedSessionId = firstText(notification.sessionId, notification.session_id, payload.sessionId, payload.session_id)
    if (relatedSessionId) {
      await openHistorySession({ sessionId: relatedSessionId, title: firstText(notification.title, '设计主管通知'), updatedAt: firstText(notification.createdAt, notification.created_at) })
      await complete?.(true)
      return
    }
    if (prompt) {
      currentMode.value = 'chat'
      inputText.value = prompt
      selectedFile.value = null
      closeSessionDrawer()
      await complete?.(true)
      return
    }
    const orderKeyword = firstText(payload.requestNo, payload.request_no, payload.designOrderNo, payload.design_order_no, payload.orderNo, payload.order_no, payload.moldNo, payload.mold_no)
    if (orderKeyword) {
      currentMode.value = 'orderCenter'
      orderQueryDraft.value = orderKeyword
      orderQuery.value = orderKeyword
      closeSessionDrawer()
      await loadDesignOrders()
      await complete?.(true)
      return
    }
    toast.showSuccessToast('通知已读')
    await complete?.(true)
  } catch (error) {
    toast.showErrorToast(error?.message || '通知处理失败')
    await complete?.(false)
  }
}
async function openQualityDispatchTodo(item) {
  closeSessionDrawer()
  await qualityDispatchActionPopup.value?.open?.(item)
}
async function loadDesignOrders() {
  orderLoading.value = true
  orderError.value = ''
  try {
    const res = await designManagerAiConversationApi.listDesignOrders({ pageNum: 1, pageSize: orderQuery.value ? 100 : 50, keyword: orderQuery.value || null })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '设计订单加载失败')
    orderRows.value = normalizeList(res.data || res)
    const firstGroup = designOrderGroups.value[0]?.moldNo
    if (firstGroup && !Object.keys(expandedMolds.value).length) expandedMolds.value = { [firstGroup]: true }
  } catch (error) {
    orderError.value = error?.message || '设计订单加载失败'
    orderRows.value = []
  } finally {
    orderLoading.value = false
  }
}
function designOrderMatchesKey(row = {}, key = '') {
  const normalized = firstText(key)
  if (!normalized) return false
  return [
    row.requestId,
    row.request_id,
    row.id,
    row.requestNo,
    row.request_no,
    row.orderNo,
    row.order_no
  ].some((value) => firstText(value) === normalized)
}
async function resolveDesignOrderDetailId(rowOrKey) {
  const key = typeof rowOrKey === 'object' ? designOrderId(rowOrKey) : firstText(rowOrKey)
  if (/^\d+$/.test(key)) return key
  const localMatch = orderRows.value.find((row) => designOrderMatchesKey(row, key))
  const localId = firstText(localMatch?.requestId, localMatch?.request_id, localMatch?.id)
  if (/^\d+$/.test(localId)) return localId
  if (!key) throw new Error('设计订单详情缺少可查询的申请编号。')
  const res = await designManagerAiConversationApi.listDesignOrders({ pageNum: 1, pageSize: 20, keyword: key })
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '设计订单详情ID解析失败')
  const rows = normalizeList(res.data || res)
  const matched = rows.find((row) => designOrderMatchesKey(row, key)) || rows[0]
  const resolved = firstText(matched?.requestId, matched?.request_id, matched?.id)
  if (!/^\d+$/.test(resolved)) throw new Error(`未找到设计订单 ${key} 对应的申请ID，无法加载详情。`)
  return resolved
}
async function loadDesignOrderDetail(rowOrKey, storeKey = '') {
  const key = storeKey || (typeof rowOrKey === 'object' ? designOrderId(rowOrKey) : firstText(rowOrKey))
  const requestId = await resolveDesignOrderDetailId(rowOrKey)
  const res = await designManagerAiConversationApi.getDesignOrderDetail(requestId)
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '设计订单详情读取失败')
  const detail = res.data || res
  const detailRequestId = firstText(detail.requestId, detail.request_id, key)
  const normalizedDetail = {
    ...detail,
    items: normalizeList(detail.items).map((item) => ({ ...item, __orderKey: key, __orderRequestId: detailRequestId }))
  }
  orderDetails.value = { ...orderDetails.value, [key]: normalizedDetail }
  return normalizedDetail
}
async function toggleOrderDetail(row) {
  const id = designOrderId(row)
  expandedOrders.value = { ...expandedOrders.value, [id]: !expandedOrders.value[id] }
  if (!expandedOrders.value[id] || orderDetails.value[id]) return
  orderDetailLoading.value = { ...orderDetailLoading.value, [id]: true }
  try {
    await loadDesignOrderDetail(row, id)
  } catch (error) {
    toast.showErrorToast(error?.message || '设计订单详情读取失败')
  } finally {
    orderDetailLoading.value = { ...orderDetailLoading.value, [id]: false }
  }
}
function toggleMoldGroup(moldNo) { expandedMolds.value = { ...expandedMolds.value, [moldNo]: !expandedMolds.value[moldNo] } }
function applyOrderQuery() { orderQuery.value = orderQueryDraft.value.trim(); loadDesignOrders() }
async function openTodo() { stopDesignImportSessionPolling(); closeSessionDrawer(); currentMode.value = 'todo'; sessionId.value = ''; messages.value = []; await loadTodoPage() }
async function openOrderCenter() { stopDesignImportSessionPolling(); closeSessionDrawer(); currentMode.value = 'orderCenter'; sessionId.value = ''; messages.value = []; if (!orderRows.value.length) await loadDesignOrders() }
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
function startNewChat() { stopDesignImportSessionPolling(); switchDesignUploadProgressSession(''); closeSessionDrawer(); currentMode.value = 'chat'; sessionId.value = ''; messages.value = []; inputText.value = ''; selectedFile.value = null; sessionState.value = {} }
function quickFill(text) { inputText.value = text }
function sendSuggestedPrompt(prompt) {
  inputText.value = prompt
  selectedFile.value = null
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
  const uploadLabel = selectedFileChipText.value
  const userText = file ? `${uploadLabel}：${file.name || '设计文件'}${content ? `\n${content}` : ''}` : content
  sending.value = true
  inputText.value = ''
  selectedFile.value = null
  currentMode.value = 'chat'
  if (!sessionId.value) messages.value = []
  messages.value.push(normalizeMessage({ role: 'user', content: userText, createdAt: new Date().toISOString() }))
  const assistantCountBefore = messages.value.filter((message) => message.role === 'assistant').length
  let uploadingFile = false
  scrollToBottom()
  try {
    const id = await ensureCurrentSession(content.slice(0, 30) || userText.slice(0, 30) || '设计主管对话')
    if (!id) return
    if (isMoldRepairUpload) beginDesignUploadProgress(id, file.name)
    if (file) {
      uploadingFile = true
      const uploadRes = await designManagerAiConversationApi.parseDesignUpload(id, file.path || file.tempFilePath, {
        ...buildDesignUploadOptions(file.name),
        originalFilename: designUploadOriginalFilename(file)
      })
      if (uploadRes.code !== API_CODE_SUCCESS) throw new Error(uploadRes.message || '设计上传失败')
      uploadingFile = false
      const uploadSessionId = extractDesignUploadSessionId(uploadRes)
      if (uploadSessionId && !isMoldRepairUpload && !isStockPrepareUpload) {
        await waitForDesignUploadCompletion(designManagerAiConversationApi, uploadSessionId, {
          onStatus: (status) => updateOptimisticDesignImportStatus(uploadSessionId, status),
          onResult: (result) => updateOptimisticDesignImportResult(uploadSessionId, result)
        })
      }
    }
    if (content) {
      const res = await designManagerAiConversationApi.sendMessage(id, content)
      if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || 'AI 回复失败')
    }
    const refreshed = await refreshCurrentSessionMessages(id, assistantCountBefore)
    if (file && !isStockPrepareUpload) {
      startDesignImportSessionPolling(id, isMoldRepairUpload
        ? { startedAfterEventSeq: designUploadProgress.value?.startedAfterEventSeq }
        : {})
    }
    if (!refreshed && file) {
      const fallback = isMoldRepairUpload
        ? '修改图纸已上传，差异结果仍在生成，请稍后重新进入当前会话查看。'
        : '料单已上传，正在解析结果；请在会话卡片中核对后继续确认。'
      messages.value = [...messages.value, normalizeMessage({ role: 'assistant', content: fallback, createdAt: new Date().toISOString() })]
    }
    upsertLocalSession({ sessionId: id, title: content.slice(0, 30) || userText.slice(0, 30) || '设计主管对话', updatedAt: new Date().toISOString() })
  } catch (error) {
    if (isMoldRepairUpload) finishDesignUploadProgress(sessionId.value, 'failed', error?.message || '修改图纸上传失败')
    if (uploadingFile) showUploadErrorDialog(error)
    else toast.showErrorToast(error?.message || '发送失败')
  } finally {
    sending.value = false
    if (designSheetType.value === 'mold_repair') designSheetType.value = 'hardware'
    scrollToBottom()
  }
}
function updateOptimisticDesignImportStatus(uploadSessionId, status = {}) {
  const processing = designUploadRematchIsProcessing(status)
  const message = firstText(status.drawingProcessingMessage, status.drawing_processing_message, '图纸匹配与归档处理中')
  messages.value = messages.value.map((messageItem) => {
    if (!messageItem.interaction || extractDesignUploadSessionId(messageItem.interaction) !== String(uploadSessionId)) return messageItem
    messageItem.interaction.__preview = { ...record(messageItem.interaction.__preview), ...status, drawingProcessing: processing, drawingProcessingStatus: processing ? 'processing' : firstText(status.drawingProcessingStatus, status.drawing_processing_status, 'completed'), drawingProcessingMessage: message }
    return messageItem
  })
}
function updateOptimisticDesignImportResult(uploadSessionId, result = {}) {
  messages.value = messages.value.map((messageItem) => {
    if (!messageItem.interaction || extractDesignUploadSessionId(messageItem.interaction) !== String(uploadSessionId)) return messageItem
    messageItem.interaction.__preview = { ...record(messageItem.interaction.__preview), ...result, drawingProcessing: false, importStatus: 'pending', status: 'parsed' }
    return messageItem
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
  void waitForDesignAgentSessionUploadCompletion(designManagerAiConversationApi, target, {
    interval: 2000,
    maxAttempts: 300,
    ...(Number.isFinite(startedAfterEventSeq) ? { startedAfterEventSeq } : {}),
    extractState: extractSessionState,
    isCurrent: () => generation === designImportSessionPollingGeneration && currentMode.value === 'chat' && sessionId.value === target,
    onState: (state, response) => {
      if (generation === designImportSessionPollingGeneration && sessionId.value === target) applySession({ ...response, state })
    }
  }).then((result) => {
    if (result.completed && generation === designImportSessionPollingGeneration) loadLocalSessions()
    if (result.timedOut && generation === designImportSessionPollingGeneration) {
      finishDesignUploadProgress(target, 'failed', '图纸处理超时，请稍后重新进入会话查看。')
    }
  }).catch(() => {})
}
function messageWidgetList(message = {}) {
  const direct = normalizeList(message.widgets)
  return direct.length ? direct : normalizeList(message.messageWidgets || message.message_widgets || message.dataWidgets || message.data_widgets)
}
function messageResultSequence(message = {}) {
  const value = Number(message.seq ?? message.eventSeq ?? message.event_seq ?? message.sequence)
  return Number.isFinite(value) ? value : 0
}
function widgetIsDeduplicated(widget = {}) {
  const data = record(widget.data || widget.payload || widget.result)
  const value = widget.deduplicated ?? widget.deduplicated_flag ?? data.deduplicated ?? data.deduplicated_flag
  return value === true || ['true', '1', 'yes'].includes(firstText(value).toLowerCase())
}
function widgetDeduplicatedMessage(widget = {}) {
  const data = record(widget.data || widget.payload || widget.result)
  return firstText(widget.deduplicatedMessage, widget.deduplicated_message, data.deduplicatedMessage, data.deduplicated_message, widget.message, widget.content, '本次修改图纸已复用原异常/审批批次')
}
function visibleMessageWidgets(message = {}) {
  return messageWidgetList(message).filter((widget) => {
    if (!isMoldRepairResultWidget(widget)) return true
    const holdAfter = Number(designUploadResultHoldAfterSeq.value)
    if (Number.isFinite(holdAfter) && messageResultSequence(message) > holdAfter) return false
    const key = moldRepairResultWidgetKey(widget)
    if (!key) return true
    const firstMessage = messages.value.find((item) => messageWidgetList(item).some((candidate) => isMoldRepairResultWidget(candidate) && moldRepairResultWidgetKey(candidate) === key))
    return firstMessage === message
  })
}
function stateHasWidgetType(state = {}, widgetType = '') {
  const expected = firstText(widgetType)
  if (!expected) return true
  return normalizeList(state.messages).some((message) => messageWidgetList(message).some((widget) => firstText(widget.type) === expected))
}
async function refreshCurrentSessionMessages(targetSessionId = sessionId.value, minAssistantCount = 0, options = {}) {
  if (typeof targetSessionId === 'number') {
    options = record(minAssistantCount)
    minAssistantCount = targetSessionId
    targetSessionId = sessionId.value
  }
  const target = firstText(targetSessionId)
  if (!target) return false
  const expectedWidgetType = firstText(options.expectedWidgetType)
  const maxAttempts = expectedWidgetType ? 8 : 5
  let hasNewAssistantMessage = false
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (attempt > 0) await wait(expectedWidgetType ? 900 : 700)
    const res = await designManagerAiConversationApi.getSession(target)
    if (res.code !== API_CODE_SUCCESS) continue
    const state = extractSessionState(res)
    if (!normalizeList(state.messages).length) continue
    applySession({ ...res, state })
    hasNewAssistantMessage = messages.value.filter((message) => message.role === 'assistant').length > minAssistantCount
    if (hasNewAssistantMessage && stateHasWidgetType(state, expectedWidgetType)) return true
  }
  return hasNewAssistantMessage
}
function buildDesignUploadOptions(fileName = '') {
  return designManagerAiConversationApi.normalizeDesignUploadOptions({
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
  toast.showErrorToast(message)
}
async function chooseDesignFile(uploadSheetType = designSheetType.value) {
  const sheetType = firstText(typeof uploadSheetType === 'string' ? uploadSheetType : '', designSheetType.value, 'hardware')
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
    toast.showErrorToast('未选择文件')
    return
  }
  const validationReason = designUploadFileValidationReason(sheetType, file.name)
  if (validationReason) {
    toast.showErrorToast(validationReason === 'filename'
      ? `文件名错误：${file.name}，${DESIGN_UPLOAD_FILENAME_HINT}`
      : (sheetType === 'mold_repair' ? '修改图纸仅支持 DXF 文件' : '料单仅支持 XLS、XLSX、CSV 文件'))
    selectedFile.value = null
    return
  }
  designSheetType.value = sheetType
  selectedFile.value = file
}
function widgetSections(widget) {
  if (widgetIsDeduplicated(widget)) return []
  const sections = normalizeList(widget.sections)
  if (sections.length) return sections
  const rows = normalizeList(widget.rows || widget.items || widget.data)
  return rows.length ? [{ title: firstText(widget.tableTitle, '明细'), rows, columns: widget.columns }] : []
}
function widgetSectionTitle(section) { return displayValue(firstText(section.title, section.label, section.name), '明细') }
function widgetRows(section) { return normalizeList(section.rows || section.items || section.data) }
function widgetColumns(section) {
  const cols = normalizeList(section.columns).map((column) => ({
    key: firstText(column.key, column.dataIndex, column.field, column.name),
    label: firstText(column.label, column.title, column.name),
    width: Number(column.width) || 0,
    align: firstText(column.align)
  })).filter((column) => column.key)
  if (cols.length) return cols
  return Object.keys(widgetRows(section)[0] || {}).slice(0, 4).map((key) => ({ key, label: key }))
}
function widgetTableStyle(section) { const count = Math.max(widgetColumns(section).length, 1); return `min-width:${Math.max(count * 150, 520)}rpx;` }
function widgetRowStyle(section) { return `grid-template-columns: repeat(${Math.max(widgetColumns(section).length, 1)}, minmax(130rpx, 1fr));` }
const APPROVAL_MATERIAL_COLUMN_WIDTHS = Object.freeze({
  seq: 80,
  materialNo: 200,
  materialName: 180,
  drawing: 148,
  materialMark: 130,
  specification: 240,
  materialType: 160,
  quantity: 140,
  idleDecision: 200,
  statusLabel: 120,
  supplierName: 150,
  modifyReason: 180,
  actions: 140
})
function approvalMaterialColumnWidth(column = {}) {
  const explicit = Number(column.width)
  if (Number.isFinite(explicit) && explicit > 0) return explicit
  return APPROVAL_MATERIAL_COLUMN_WIDTHS[firstText(column.key)] || 150
}
function approvalMaterialColumnAlign(column = {}) {
  const explicit = firstText(column.align)
  if (explicit) return explicit
  const key = firstText(column.key)
  if (['seq', 'drawing', 'idleDecision', 'statusLabel', 'actions', 'action'].includes(key)) return 'center'
  if (key === 'quantity') return 'right'
  return 'left'
}
function approvalMaterialCellAlignClass(column = {}) {
  const align = approvalMaterialColumnAlign(column)
  return align === 'center' || align === 'right' ? `align-${align}` : ''
}
function approvalMaterialTableStyle(section) {
  const columns = widgetColumns(section)
  const total = columns.reduce((sum, column) => sum + approvalMaterialColumnWidth(column), 0)
  return `min-width:${Math.max(total, 520)}rpx;`
}
function approvalMaterialRowStyle(section) {
  const columns = widgetColumns(section)
  return `grid-template-columns: ${columns.map((column) => `${approvalMaterialColumnWidth(column)}rpx`).join(' ')};`
}
function isApprovalQuantityColumn(column = {}) {
  return ['quantity', 'qty', 'num'].includes(firstText(column.key, column.prop, column.field).toLowerCase())
}
function isApprovalActionColumn(column = {}) {
  const key = firstText(column.key, column.prop, column.field).toLowerCase()
  const label = firstText(column.label, column.title, column.name)
  return key === 'actions' || key === 'action' || label === '操作'
}
function approvalMaterialCardTitle(row = {}) {
  return displayValue(firstText(row.materialName, row.material_name, row.name, row.partName, row.part_name, row.materialNo, row.material_no, row.code), '未命名物料')
}
function approvalMaterialCardCode(row = {}) {
  return displayValue(firstText(row.materialNo, row.material_no, row.code, row.materialCode, row.material_code), '-')
}
function approvalMaterialCardIndex(row = {}, rowIndex = 0) {
  return firstText(row.seq, row.rowIndex, row.row_index, rowIndex + 1)
}
function approvalMaterialCardColumns(section = {}) {
  const identityKeys = new Set(['seq', 'materialno', 'material_no', 'code', 'materialcode', 'material_code', 'materialname', 'material_name', 'name', 'partname', 'part_name'])
  return widgetColumns(section).filter((column) => !identityKeys.has(firstText(column.key, column.prop, column.field).toLowerCase()) && !isApprovalActionColumn(column) && !isApprovalMaterialCardStatusColumn(column))
}
function isApprovalMaterialCardStatusColumn(column = {}) {
  const key = firstText(column.key, column.prop, column.field).toLowerCase()
  const label = firstText(column.label, column.title, column.name)
  return label === '状态' || ['status', 'state', 'orderstatus', 'order_status', 'purchasestatus', 'purchase_status'].includes(key)
}
function approvalMaterialCardStatus(section = {}, row = {}) {
  const column = widgetColumns(section).find((item) => isApprovalMaterialCardStatusColumn(item))
  return column ? cellText(tableCellValue(row, column.key)) : ''
}
function isApprovalMaterialCardWideColumn(column = {}) {
  const key = firstText(column.key, column.prop, column.field).toLowerCase()
  return ['specification', 'spec', 'materialmark', 'material_mark', 'suppliername', 'supplier_name', 'idledecision', 'idle_decision', 'modifyreason', 'modify_reason'].includes(key)
}
function withApprovalMaterialActionColumn(section = {}) {
  const columns = widgetColumns(section)
  if (columns.some((column) => isApprovalActionColumn(column))) return { ...section, columns }
  return {
    ...section,
    columns: [...columns, { key: 'actions', label: '操作', width: 140, align: 'center' }]
  }
}
function approvalMaterialQuantityText(row = {}) {
  const raw = firstText(row.quantity, row.qty, row.num)
  const number = Number(raw)
  const quantity = Number.isFinite(number)
    ? (Number.isInteger(number) ? String(number) : number.toFixed(3).replace(/0+$/, '').replace(/\.$/, ''))
    : (raw || '-')
  const unit = firstText(row.unit, row.unitName, row.unit_name)
  return unit ? `${quantity} ${unit}` : quantity
}
function approvalIdleDecisionLabel(row = {}) {
  const label = firstText(row.scrapDecisionLabel, row.scrap_decision_label)
  if (label) return label
  const decision = firstText(row.scrapDecision, row.scrap_decision).toLowerCase()
  if (decision === 'skip') return '不使用闲置料'
  if (decision === 'partial') return '部分使用闲置料'
  if (decision === 'use') return '已使用闲置料'
  return ''
}
function approvalIdleTagTone(row = {}) {
  if (canChooseIdleMaterial(row)) return 'warning'
  const decision = firstText(row.scrapDecision, row.scrap_decision).toLowerCase()
  const status = idleDecisionStatus(row)
  if (decision === 'skip' || status === 'skipped') return 'info'
  if (approvalIdleDecisionLabel(row)) return 'success'
  return ''
}
function approvalMaterialSectionTotal(section = {}) {
  const explicit = Number(section.__totalRows)
  return Number.isFinite(explicit) && explicit >= 0 ? explicit : widgetRows(section).length
}
function approvalMaterialRowKey(row = {}, rowIndex = 0, sectionIndex = 0) {
  const businessId = firstText(
    row.__orderRequestId,
    activeApprovalPurchaseBusinessId()
  )
  const stable = firstText(row.__approvalRowKey, designApprovalPurchaseRowKey(row, rowIndex, businessId))
  return `approval-material-${sectionIndex}-${stable || rowIndex + 1}`
}
function loadMoreApprovalMaterialRows() {
  if (!approvalMaterialCanLoadMore.value) return
  approvalMaterialPage.value += 1
}
function cellText(value) {
  if (value === undefined || value === null || value === '') return '-'
  if (typeof value === 'object') return firstText(value.label, value.name, value.title, JSON.stringify(value))
  return String(value)
}
function tableCellValue(row = {}, key = '') {
  if (!key) return undefined
  if (row[key] !== undefined) return row[key]
  const snakeKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
  if (row[snakeKey] !== undefined) return row[snakeKey]
  if (key === 'quantity') return firstText(row.quantity, row.qty, row.num)
  if (key === 'drawing') return orderDrawingStatusLabel(row)
  if (key === 'idleDecision') return idleDecisionDisplay(row)
  return undefined
}
function approvalItemEditable(row = {}) {
  return !approvalReadOnly.value && approvalItemEditability(row).editable && Boolean(rowDetailId(row))
}
function approvalItemBlockedReason(row = {}) {
  if (approvalReadOnly.value) return '当前为只读查看，不能修改物料明细'
  const editability = approvalItemEditability(row)
  if (!rowDetailId(row) && editability.editable) return '物料明细缺少标识，无法修改'
  return editability.reason
}
function isApprovalDrawingColumn(column = {}) {
  const key = firstText(column.key, column.prop, column.field).toLowerCase()
  const label = firstText(column.label, column.title, column.name)
  return key.includes('drawing') || key.includes('draw_') || label.includes('图纸') || label.includes('预览')
}
function approvalDrawingAccessStatus(row = {}) {
  return firstText(row.drawingAccessStatus, row.drawing_access_status).toLowerCase().replace(/[-\s]+/g, '_')
}
function approvalDrawingIsNoDrawing(row = {}) {
  const status = firstText(
    row.drawingStatus,
    row.drawing_status,
    row.drawingStatusLabel,
    row.drawing_status_label
  ).toLowerCase().replace(/[-\s]+/g, '_')
  return ['no_drawing', '无图', 'none', 'false', '0'].includes(status)
}
function approvalDrawingIsUnavailable(row = {}) {
  return [
    'unavailable', 'denied', 'forbidden', 'blocked', 'not_allowed',
    'no_access', 'unauthorized', 'expired', 'revoked', 'false', '0'
  ].includes(approvalDrawingAccessStatus(row))
}
function approvalDrawingCanAccess(row = {}) {
  if (approvalDrawingIsNoDrawing(row) || approvalDrawingIsUnavailable(row)) return false
  const status = firstText(row.drawingStatus, row.drawing_status).toLowerCase()
  return !status || ['has_drawing', 'available', 'ready', 'true', '1', '有图'].includes(status)
}
function approvalDrawingStatusLabel(row = {}) {
  if (approvalDrawingIsNoDrawing(row)) return '无图'
  if (approvalDrawingIsUnavailable(row)) return '图纸不可用'
  return orderDrawingStatusLabel(row)
}
function approvalDrawingStatusClass(row = {}) {
  if (approvalDrawingIsNoDrawing(row)) return 'approval-drawing-status empty'
  if (approvalDrawingIsUnavailable(row)) return 'approval-drawing-status unavailable'
  return 'approval-drawing-status ready'
}
function approvalDrawingCanPreview(row = {}) {
  return approvalDrawingCanAccess(row) && orderDrawingCanPreview(row)
}
function approvalDrawingCanDownload(row = {}) {
  return approvalDrawingCanAccess(row) && orderDrawingCanDownload(row)
}
function openApprovalMaterialItem(row = {}) {
  if (approvalItemEditable(row)) {
    openApprovalItemEdit(row)
    return
  }
  if (approvalDrawingCanPreview(row)) {
    previewOrderDrawing(row)
    return
  }
  const reason = approvalItemBlockedReason(row)
  if (reason) toast.showToast(reason)
}
function openApprovalItemEdit(row = {}) {
  if (approvalReadOnly.value) {
    toast.showErrorToast('当前为只读查看，不能修改物料明细')
    return
  }
  const detailId = rowDetailId(row)
  if (!detailId) {
    toast.showErrorToast('物料明细缺少标识，无法修改')
    return
  }
  if (!approvalItemEditable(row)) {
    toast.showErrorToast(approvalItemBlockedReason(row) || '当前物料禁止修改')
    return
  }
  activeApprovalEditItem.value = row
  approvalItemEditForm.materialMark = firstText(row.materialMark, row.material_mark)
  approvalItemEditForm.specification = firstText(row.specification, row.spec)
  approvalItemEditForm.modifyReason = firstText(row.modifyReason, row.modify_reason)
  approvalItemEditPopup.value?.open('bottom')
}
function resetApprovalItemEdit() {
  activeApprovalEditItem.value = null
  approvalItemEditForm.materialMark = ''
  approvalItemEditForm.specification = ''
  approvalItemEditForm.modifyReason = ''
}
function closeApprovalItemEdit() {
  if (!approvalItemEditSubmitting.value) approvalItemEditPopup.value?.close()
}
function onApprovalItemEditPopupChange(event = {}) {
  if (!event.show && !approvalItemEditSubmitting.value) resetApprovalItemEdit()
}
async function saveApprovalItemEdit() {
  if (approvalItemEditSubmitting.value) return
  if (approvalReadOnly.value) {
    toast.showErrorToast('当前为只读查看，不能修改物料明细')
    return
  }
  const item = activeApprovalEditItem.value
  const detailId = rowDetailId(item)
  if (!item || !detailId) {
    toast.showErrorToast('物料明细缺少标识，无法修改')
    return
  }
  const materialMark = firstText(approvalItemEditForm.materialMark)
  const specification = firstText(approvalItemEditForm.specification)
  const modifyReason = firstText(approvalItemEditForm.modifyReason)
  if (!modifyReason) {
    toast.showErrorToast('请填写修改原因')
    return
  }
  if (materialMark === firstText(item.materialMark, item.material_mark) && specification === firstText(item.specification, item.spec)) {
    toast.showErrorToast('未检测到变更')
    return
  }

  approvalItemEditSubmitting.value = true
  try {
    const sessionId = await ensureResidentSession()
    if (!sessionId) throw new Error(`缺少${managerLabel.value}会话`)
    const response = await designManagerAiConversationApi.updateDesignOrderItem(sessionId, detailId, {
      materialMark,
      specification,
      modifyReason
    })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '修改设计订单明细失败')
    toast.showSuccessToast('修改成功')
    approvalItemEditPopup.value?.close()
    try {
      await refreshActiveApprovalDetail()
    } catch (refreshError) {
      toast.showErrorToast(refreshError?.message || '修改已保存，但审批详情刷新失败')
    }
  } catch (error) {
    toast.showErrorToast(error?.message || '修改设计订单明细失败')
  } finally {
    approvalItemEditSubmitting.value = false
    resetApprovalItemEdit()
  }
}
function isIdleDecisionColumn(column = {}) {
  const key = firstText(column.key, column.prop, column.field)
  const label = firstText(column.label, column.title, column.name)
  return ['idleDecision', 'idle_decision'].includes(key) || label.includes('闲置')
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
function isOrderIdleUsed(row = {}) {
  const status = idleDecisionStatus(row)
  if (['active', 'used'].includes(status)) return true
  const text = [
    row.scrapDecisionLabel,
    row.scrap_decision_label,
    row.scrapDecisionStatusLabel,
    row.scrap_decision_status_label,
    row.idleScrapResultLabel,
    row.idle_scrap_result_label,
    row.idleScrapResult,
    row.idle_scrap_result,
    row.disposalResult,
    row.disposal_result,
    row.statusLabel,
    row.status_label,
    row.status
  ].map((value) => firstText(value)).filter(Boolean).join(' ')
  if (/未使用|不使用|跳过|skipped|skip/i.test(text)) return false
  return /已用闲置|已使用闲置|闲置料已使用|使用闲置|used/i.test(text)
}
function cleanOrderIdleText(text = '') {
  const value = firstText(text)
  if (!value || value === '-') return ''
  if (/可匹配|可以匹配|候选|待确认|待下单|不使用|未使用|跳过/.test(value)) return ''
  return value
}
function orderIdleUsedDisplay(row = {}) {
  if (!isOrderIdleUsed(row)) return ''
  return cleanOrderIdleText(idleUsedSummary(row)) || cleanOrderIdleText(firstText(
    row.scrapUsedSummary,
    row.scrap_used_summary,
    row.scrapUseSummary,
    row.scrap_use_summary,
    row.usedScrapSummary,
    row.used_scrap_summary,
    row.scrapDecisionLabel,
    row.scrap_decision_label,
    row.idleDecision,
    row.idle_decision
  ))
}
function orderIdleUsedDisplayLines(row = {}) {
  const text = orderIdleUsedDisplay(row)
  return text ? text.split(/\n|；|;/).map((line) => line.trim()).filter(Boolean) : []
}
function idleDecisionContext(row = {}) {
  if (row.__approvalRowKey) {
    return record(approvalPurchaseDetail.value || activeApprovalDetail.value)
  }
  const orderKey = firstText(row.__orderKey)
  return orderKey ? orderDetails.value[orderKey] || {} : record(activeApprovalDetail.value)
}
function canOperateIdleDecision(row = {}) {
  if (approvalReadOnly.value) return false
  if (managerRoleKey.value !== 'design_manager') return false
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
    && !isTerminalOrder({ ...context, ...row })
}
function idleDecisionBlockedReason(row = {}) {
  if (approvalReadOnly.value) return '当前为只读查看，不能操作闲置料'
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
  const no = firstText(row.scrapInventoryNo, row.scrap_inventory_no, row.scrapNo, row.scrap_no, candidate?.scrapNo, candidate?.scrap_no, inventoryId ? `闲置料#${inventoryId}` : '')
  const spec = firstText(row.scrapInventorySpecification, row.scrap_inventory_specification, row.scrapInventorySpec, row.scrap_inventory_spec, candidate?.specification, candidate?.spec)
  const name = firstText(row.scrapInventoryName, row.scrap_inventory_name, candidate?.materialName, candidate?.material_name)
  const qty = firstText(row.scrapReservedQuantity, row.scrap_reserved_quantity)
  return [no, spec, name && name !== no && name !== spec ? name : '', qty ? `数量 ${quantityText(qty)}` : ''].filter(Boolean).join(' · ')
}
function openIdleDecision(row = {}, orderKey = '') {
  if (approvalReadOnly.value) {
    toast.showErrorToast('当前为只读查看，不能操作闲置料')
    return
  }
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
function activeApprovalRequestId() {
  const values = record(activeApprovalInteraction.value?.values)
  return firstText(
    values.requestId,
    values.businessId,
    values.designOrderId,
    activeApprovalDetail.value?.requestId,
    activeApprovalDetail.value?.businessId,
    activeApprovalDetail.value?.designOrderId
  )
}
function rowDetailId(row = {}) { return firstText(row.id, row.detailId, row.detail_id) }
function rowDetailVersion(row = {}) { return firstText(row.detailVersion, row.detail_version) }
function rowIsDraftItem(row = {}) { return booleanLike(row.isDraftItem ?? row.is_draft_item) === true }
async function submitIdleDecisionRequest(row = {}, payload = {}) {
  if (approvalReadOnly.value) throw new Error('当前为只读查看，不能操作闲置料')
  const id = await ensureResidentSession()
  if (!id) throw new Error(`缺少${managerLabel.value}会话`)
  if (rowIsDraftItem(row)) {
    const draftId = firstText(row.draftId, row.draft_id, row.__orderRequestId, activeApprovalRequestId())
    const seq = firstText(row.seq, row.rowIndex, row.row_index)
    if (!draftId || !seq) throw new Error('缺少草稿明细标识，不能保存闲置料决策。')
    const res = await designManagerAiConversationApi.saveDesignOrderDraftItemScrapDecision(id, draftId, seq, payload)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '保存闲置料决策失败')
    return res
  }
  const detailId = rowDetailId(row)
  if (!detailId) throw new Error('缺少明细 ID，不能保存闲置料决策。')
  const detailVersion = rowDetailVersion(row)
  if (!detailVersion) throw new Error('明细或闲置料选择已更新，请刷新后再操作。')
  const res = await designManagerAiConversationApi.saveDesignOrderItemScrapDecision(id, detailId, { ...payload, detailVersion })
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '保存闲置料决策失败')
  return res
}
async function submitIdleReleaseRequest(row = {}) {
  if (approvalReadOnly.value) throw new Error('当前为只读查看，不能操作闲置料')
  const id = await ensureResidentSession()
  if (!id) throw new Error(`缺少${managerLabel.value}会话`)
  if (rowIsDraftItem(row)) {
    const draftId = firstText(row.draftId, row.draft_id, row.__orderRequestId, activeApprovalRequestId())
    const seq = firstText(row.seq, row.rowIndex, row.row_index)
    if (!draftId || !seq) throw new Error('缺少草稿明细标识，不能释放闲置料。')
    const res = await designManagerAiConversationApi.releaseDesignOrderDraftItemScrapDecision(id, draftId, seq)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '释放闲置料失败')
    return res
  }
  const detailId = rowDetailId(row)
  if (!detailId) throw new Error('缺少明细 ID，不能释放闲置料。')
  const detailVersion = rowDetailVersion(row)
  if (!detailVersion) throw new Error('明细或闲置料选择已更新，请刷新后再操作。')
  const res = await designManagerAiConversationApi.releaseDesignOrderItemScrapDecision(id, detailId, { detailVersion })
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '释放闲置料失败')
  return res
}
function approvalDetailPayload(row = {}) {
  const identity = approvalIdentity(row)
  const taskId = approvalTaskIdFromSource(row)
  const sourceMode = approvalSourceModeFromSource(row)
  const businessType = firstText(row.businessType, row.business_type)
  return {
    ...payloadOf(row),
    ...record(row),
    requestNo: firstText(identity.requestNo, approvalRequestNo(row)),
    requestId: identity.requestId,
    taskId,
    instanceId: approvalInstanceIdFromSource(row),
    sourceMode: firstText(sourceMode, taskId ? 'workflow' : ''),
    ...(approvalReadOnly.value ? { readOnly: true } : {}),
    ...(businessType ? { businessType } : {}),
    processCode: firstText(approvalProcessCodeFromSource(row), row.processCode, row.process_code)
  }
}

function syncApprovalFormValues(interaction = null) {
  const values = record(interaction?.values)
  approvalExpectedDate.value = firstText(values.expectedDate, values.expected_date).slice(0, 10)
}

function onApprovalExpectedDateChange(event = {}) {
  approvalExpectedDate.value = firstText(event.detail?.value).slice(0, 10)
}

async function refreshActiveApprovalDetail() {
  const row = await resolveCurrentApprovalRow(activeApprovalSelected.value || activeApprovalDetail.value, true)
  if (!row) throw new Error('未找到当前审批任务，无法刷新审批详情')
  const id = await ensureResidentSession()
  if (!id) throw new Error(`缺少${managerLabel.value}会话，审批详情刷新失败`)
  const res = await designManagerAiConversationApi.openApprovalDetail(id, approvalDetailPayload(row))
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || approvalLabels.detailOpenFailed)
  const parsed = extractApprovalDetailResponse(res, row)
  sessionState.value = parsed.state || sessionState.value
  activeApprovalSelected.value = row
  const parsedDetailMatches = sameApprovalIdentity(parsed.detail, row)
  const parsedStateSelectedMatches = sameApprovalIdentity(parsed.approvalState?.selected, row)
  const currentHasMaterial = buildApprovalMaterialSections(activeApprovalWidget.value, activeApprovalDetail.value)
    .some((section) => widgetRows(section).length)
    || buildApprovalMoldRepairQuantitySections(activeApprovalWidget.value, activeApprovalDetail.value)
      .some((section) => widgetRows(section).length)
  const nextHasMaterial = buildApprovalMaterialSections(parsed.widget, parsed.detail)
    .some((section) => widgetRows(section).length)
    || buildApprovalMoldRepairQuantitySections(parsed.widget, parsed.detail)
      .some((section) => widgetRows(section).length)
  if (currentHasMaterial && !nextHasMaterial) {
    activeApprovalDetail.value = {
      ...mergeRefreshedDesignApprovalDetail(activeApprovalDetail.value, parsed.detail),
      selected: row
    }
    activeApprovalInteraction.value = parsed.interaction || activeApprovalInteraction.value
  } else {
    activeApprovalDetail.value = { ...parsed.detail, selected: row }
    activeApprovalWidget.value = parsed.widget
    activeApprovalInteraction.value = parsed.interaction
    approvalWidgetMaterialFallbackTrusted.value = Boolean(parsedDetailMatches || parsedStateSelectedMatches)
  }
  syncApprovalFormValues(activeApprovalInteraction.value)
  approvalPurchaseDetailRequired.value = isDesignManagerPurchaseApproval({
    ...row,
    ...record(activeApprovalDetail.value),
    ...record(activeApprovalInteraction.value?.values)
  })
  if (approvalPurchaseDetailRequired.value) await loadAuthoritativeApprovalPurchaseDetail()
  else resetAuthoritativeApprovalPurchaseDetail()
}
async function refreshIdleDecisionContext(row = {}) {
  const orderKey = firstText(row.__orderKey, activeIdleOrderKey.value)
  if (orderKey) {
    await loadDesignOrderDetail(orderKey, orderKey)
    return
  }
  await refreshActiveApprovalDetail()
}
async function saveIdleDecision(decision, candidate = null) {
  if (idleActionLoading.value) return
  if (approvalReadOnly.value) {
    toast.showErrorToast('当前为只读查看，不能操作闲置料')
    return
  }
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
  if (approvalReadOnly.value) {
    toast.showErrorToast('当前为只读查看，不能操作闲置料')
    return
  }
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
    moldCode: isStockPrepareSheetType(sheetType) ? '' : firstText(authority.moldNo, data.moldCode, data.mold_code, parseResult.moldCode, parseResult.mold_code),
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
    toleranceRows: data.toleranceRows || data.tolerance_rows || parseResult.toleranceRows || parseResult.tolerance_rows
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
    toleranceRows: widget.toleranceRows || widget.tolerance_rows || widgetData.toleranceRows || widgetData.tolerance_rows
  }
}
function designImportRawValues(interaction) {
  return {
    ...record(interaction?.values || interaction?.draftData || interaction?.draft_data),
    ...designImportValues(interaction)
  }
}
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
function designImportRawRow(row = {}) { return record(row.__raw || row.raw || row) }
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
    data.drawingId,
    data.drawing_id,
    reference.resourceId,
    reference.resource_id,
    reference.drawingId,
    reference.drawing_id,
    raw.drawingResourceId,
    raw.drawing_resource_id,
    raw.drawingId,
    raw.drawing_id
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
  return hasDrawing ? '有图' : (flag || '-')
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
  if (firstText(data.previewKind, data.preview_kind, reference.previewKind, reference.preview_kind).toLowerCase() === 'image') return true
  return candidates.some((item) => /\.(png|jpe?g|gif|bmp|webp)(?:[?#].*)?$/i.test(firstText(item)))
}
function designImportCanPreviewDrawing(row = {}) {
  return Boolean(firstText(row.drawing_flag).includes('有图') && buildDesignImportFileUrl(designImportDrawingRequestPath(row)))
}
function designImportCellClass(row = {}, column = {}) {
  if (column.key !== 'drawing_flag' || !firstText(row.drawing_flag).includes('有图')) return ''
  return designImportCanPreviewDrawing(row) ? 'has-drawing is-clickable' : 'has-drawing'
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
    const res = await downloadOrderDrawingFile(url)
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
function designImportAttachedOrderShape(row = {}) {
  const value = designImportRowValue(row, 'attached_order_material_shape', 'attachedOrderMaterialShape')
  const materialType = firstText(designImportRowValue(row, 'material_type', 'materialType'))
  const remark = firstText(designImportRowValue(row, 'remark', 'note', '备注'))
  return value || (materialType.includes('附图订购') || remark.includes('附图订购') ? '未识别' : '-')
}
function designImportHardwareTypeValue(row = {}) {
  return designUploadPreviewHardwareTypeValue({
    ...designImportRawRow(row),
    ...designImportRowSource(row),
  })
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
  const rowNumber = designImportRowValue(row, 'rowIndex', 'row_index', 'seq', '序号')
  const idleQuantity = designImportRowValue(row, '_scrap_reserved_quantity', 'scrapReservedQuantity', 'scrap_reserved_quantity', 'usedQuantity', 'used_quantity')
  const purchaseQuantity = designImportRowValue(row, '_scrap_purchase_quantity_after_deduction', 'purchaseQuantityAfterDeduction', 'purchase_quantity_after_deduction', 'purchase_quantity', 'purchaseQuantity')
  const remark = designImportRowValue(row, 'remark', 'note', '备注')
  const materialType = designImportRowValue(row, 'material_type', 'materialType', 'type')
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
    thickness_allowed_range: firstText(designImportRowValue(row, 'thickness_allowed_range', 'thicknessAllowedRange', 'thicknessToleranceRange', '厚度允许范围'), tolerance.thicknessRange),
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
  const result = total || '-'
  if (cache) cache.totalQuantity = result
  return result
}
function designImportStatusLabel(interaction) {
  const values = designImportValues(interaction)
  if (Boolean(values.drawingProcessing ?? values.drawing_processing)) return '图纸处理中'
  return statusLabel(firstText(values.statusLabel, values.status_label, values.importStatus, values.import_status, values.status, 'parsed'))
}
function statusLabel(value) {
  return designStatusLabel(value)
}
function designImportColumnLabel(key) {
  const labels = {
    seq: '序号', rowIndex: '序号', row_index: '序号',
    spec: '规格范围', spec_raw: '规格', specRaw: '规格',
    length_tol: '长宽公差', lengthTol: '长宽公差',
    thick_tol: '厚度公差', thickTol: '厚度公差',
    diag_tol: '对角公差', diagTol: '对角公差'
  }
  return labels[key] || (/^[A-Za-z][A-Za-z0-9_]*$/.test(key) ? '其他信息' : key)
}
function designImportToleranceColumns(interaction) {
  const cache = designImportPreviewCacheEntry(interaction)
  if (cache && cache.toleranceColumns !== null) return cache.toleranceColumns
  const rows = designImportTechRequirements(interaction).toleranceRows
  const source = record(rows[0])
  const keys = ['seq', 'spec', 'length_tol', 'thick_tol', 'diag_tol', ...Object.keys(source)]
  const columns = Array.from(new Set(keys.filter((key) => source[key] !== undefined || ['seq', 'spec', 'length_tol', 'thick_tol', 'diag_tol'].includes(key))))
    .map((key) => ({ key, label: designImportColumnLabel(key) }))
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
  const rows = designImportPreviewRows(interaction)
  const requirements = normalizeList(source.requirements || source.items || source.lines || source.rows)
    .map((item) => typeof item === 'string' ? item : firstText(item?.text, item?.content, item?.label, item?.requirement, item?.name))
    .filter(Boolean)
  const toleranceRows = normalizeList(source.toleranceRows || source.tolerance_rows || source.tolerance_table)
  const resolvedToleranceRows = toleranceRows.length
    ? toleranceRows
    : normalizeList(values.toleranceRows || values.tolerance_rows || values.tolerance_table || findArrayDeep(values, ['toleranceRows', 'tolerance_rows', 'tolerance_table']))
  rows.forEach((row) => normalizeList(row.techRequirements || row.tech_requirements || row.technicalRequirements || row.technical_requirements).forEach((item) => {
    const text = typeof item === 'string' ? item : firstText(item?.text, item?.content, item?.requirement, item?.name)
    if (text && !requirements.includes(text)) requirements.push(text)
  }))
  const result = { requirements, toleranceRows: resolvedToleranceRows }
  if (cache) cache.techRequirements = result
  return result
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
function approvalNodeCandidates(node) {
  return designApprovalNodeCandidates(node).map((user) => {
    const meta = designApprovalUserMeta(user)
    return { ...user, displayLabel: meta ? `${user.label} · ${meta}` : user.label }
  })
}
function approvalNodeHint(node) {
  if (approvalNodeCanSelectUser(node)) return '请选择审批人'
  const names = designApprovalFixedUserText(node)
  return names ? `固定人员：${names}` : '按流程角色自动匹配'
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
      ? await designManagerAiConversationApi.getDesignUploadApprovalLaunchConfig(uploadSessionId, isStockPrepareSheetType(designImportSheetType(interaction)) ? 'repair_other' : configKey)
      : await designManagerAiConversationApi.getWorkflowLaunchConfig(resolveDesignApprovalProcessCode(configKey, designImportSheetType(interaction)))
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
    toast.showErrorToast('该设计审批已提交，请勿重复提交')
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
    const response = await designManagerAiConversationApi.rematchDesignUploadNoDrawing(uploadSessionId)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '无图明细重新匹配失败')
    const result = response.data || response || {}
    if (designUploadRematchIsProcessing(result)) {
      updateOptimisticDesignImportStatus(uploadSessionId, {
        ...result,
        drawingProcessing: true,
        drawingProcessingStatus: 'processing',
        drawingProcessingMessage: '图纸处理已重新启动，请稍候。'
      })
      const sessionRes = await designManagerAiConversationApi.getSession(sessionId.value)
      if (sessionRes.code === API_CODE_SUCCESS) applySession(sessionRes)
      startDesignImportSessionPolling(sessionId.value, { startedAfterEventSeq })
      toast.showToast('图纸处理已重新启动，请稍候')
      return
    }
    updateOptimisticDesignImportResult(uploadSessionId, result)
    const sessionRes = await designManagerAiConversationApi.getSession(sessionId.value)
    if (sessionRes.code === API_CODE_SUCCESS) applySession(sessionRes)
    toast.showSuccessToast('无图明细重新匹配完成')
  } catch (error) {
    toast.showErrorToast(error?.message || '无图明细重新匹配失败')
  } finally {
    designImportRematching.value = false
  }
}
function closeDesignImportConfirm() { designImportConfirmPopup.value?.close?.() }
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
    toast.showErrorToast('请选择交付日期后再提交')
    return
  }
  if (!changeSubmit
    && !isStockPrepareSheetType(designImportSheetType(interaction))
    && effectiveDesignImportErpType(interaction) === 'repair_other'
    && !designImportPurchaseReason.value.trim()) {
    toast.showErrorToast('请先选择请购原因')
    return
  }
  const changePayload = changeSubmit ? buildDesignChangeSubmitPayload(interaction) : null
  if (changeSubmit && !changePayload.changeType) {
    toast.showErrorToast('设计变更类型缺失，请刷新解析结果后重试')
    return
  }
  if (changeSubmit && !changePayload.reason) {
    toast.showErrorToast('请填写变更原因')
    return
  }
  const missing = !changeSubmit && approvalNodes.value.find((node) => approvalNodeCanSelectUser(node) && !approvalSelectedUsers.value[approvalNodeCode(node)])
  if (missing) {
    toast.showErrorToast(`请先选择${approvalNodeName(missing)}人员`)
    return
  }
  designImportSubmitting.value = true
  try {
    const res = changeSubmit
      ? await designUploadApi.changeSubmit(changePayload)
      : await designManagerAiConversationApi.confirmDesignImport(sessionId.value, buildDesignImportConfirmPayload(interaction))
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '提交审批失败')
    applyDesignImportAuthority(interaction, res)
    markDesignImportSubmitted(interaction)
    toast.showSuccessToast(changeSubmit ? '设计变更已提交' : '已提交设计审批')
    closeDesignImportConfirm()
    const sessionRes = await designManagerAiConversationApi.getSession(sessionId.value)
    if (sessionRes.code === API_CODE_SUCCESS) applySession(sessionRes)
    await loadDesignOrders()
  } catch (error) {
    toast.showErrorToast(error?.message || '提交审批失败')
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
function extractApprovalDetailResponse(res = {}, fallback = {}) {
  const data = record(res.data)
  const payload = nonEmptyRecord(data.data) || data
  if (/\.(detail_failed|detail_missing_request|missing_token|detail_node_mismatch)$/.test(firstText(payload.decision, data.decision))) {
    throw new Error(firstText(payload.assistant_message, payload.assistantMessage, data.assistant_message, data.message, '审批详情读取失败'))
  }
  const directApprovalState = nonEmptyRecord(
    payload.approvalState || payload.approval_state || data.approvalState || data.approval_state
  ) || {}
  const responseState = nonEmptyRecord(
    res.state || data.state || payload.state || data.session?.state || payload.session?.state
  ) || {}
  const state = Object.keys(responseState).length
    ? responseState
    : Object.keys(directApprovalState).length
      ? { [activeApprovalStateKey()]: directApprovalState }
      : sessionState.value
  const transferDetail = Object.keys(responseState).length
    ? approvalDetailFromState(responseState)
    : record(directApprovalState.detail || directApprovalState.approvalDetail || directApprovalState.approval_detail)
  const widget = nonEmptyRecord(payload.detailWidget || payload.detail_widget || data.detailWidget || data.detail_widget) || normalizeList(payload.widgets || payload.uiWidgets || payload.ui_widgets || data.widgets || data.uiWidgets || data.ui_widgets)[0] || activeApprovalWidget.value || null
  const interaction = payload.interaction || payload.uiInteraction || payload.ui_interaction || data.interaction || data.uiInteraction || data.ui_interaction || nonEmptyRecord(payload.detailInteraction || payload.detail_interaction || data.detailInteraction || data.detail_interaction) || activeApprovalInteraction.value || null
  const isDirectErpDetail = ['request', 'task', 'nodes', 'records', 'details', 'items', 'workflow', 'progress', 'instance', 'businessData', 'business_data', 'ccTasks', 'cc_tasks'].some((key) => payload[key] !== undefined)
  const detail = [
    payload.detail,
    payload.approvalDetail,
    payload.approval_detail,
    data.detail,
    data.approvalDetail,
    data.approval_detail,
    isDirectErpDetail ? payload : null,
    transferDetail,
    payload,
    data
  ].map(nonEmptyRecord).find(Boolean) || {}
  const approvalState = Object.keys(directApprovalState).length
    ? directApprovalState
    : approvalStateFromState(state)
  return { detail: Object.keys(detail).length ? detail : fallback, widget, interaction, state, approvalState }
}
function approvalActionResult(res = {}) {
  const data = record(res.data)
  const payload = nonEmptyRecord(data.data) || data
  const approvalState = record(payload.approvalState || payload.approval_state || data.approvalState || data.approval_state)
  const decision = firstText(payload.decision, data.decision)
  const status = firstText(approvalState.status).toLowerCase()
  return {
    submitted: decision.endsWith('.submitted') || status.includes('submitted'),
    message: firstText(
      payload.assistant_message,
      payload.assistantMessage,
      data.assistant_message,
      data.assistantMessage,
      payload.message,
      data.message
    ),
    state: res.state || data.state || payload.state || null
  }
}
async function maybeAutoOpenApprovalFromRoute(options = {}) {
  if (approvalRouteAutoOpened.value) return
  const autoOpen = firstText(options.autoOpen, options.auto_open).toLowerCase()
  if (autoOpen && !['1', 'true', 'yes'].includes(autoOpen)) return
  const taskId = firstText(options.taskId, options.task_id, options.todoId, options.todo_id)
  const businessId = firstText(options.businessId, options.business_id, options.requestId, options.request_id)
  if (!taskId && !businessId) return
  const routeInput = {
    ...options,
    taskId,
    businessId,
    businessType: firstText(options.businessType, options.business_type),
    nodeCode: firstText(options.nodeCode, options.node_code, options.currentNodeCode, options.current_node_code),
    instanceId: firstText(options.instanceId, options.instance_id, options.processInstanceId, options.process_instance_id),
    roleResident: firstText(options.roleResident, options.role_resident, managerRoleKey.value)
  }
  const context = resolveDesignApprovalPurchaseContext(routeInput)
  if (!context.isDesignOrder) return
  const candidates = [
    ...normalizeList(approvalRows.value),
    ...normalizeList(erpTodoRows.value),
    ...normalizeList(roleQueueItems.value)
  ]
  const matched = findDesignApprovalRouteRow(candidates, context)
  const target = matched || buildDesignApprovalRouteRow(routeInput)
  if (!target || !firstText(target.taskId, target.task_id) || !firstText(target.businessId, target.business_id, target.requestId, target.request_id)) {
    toast.showErrorToast('设计审批深链缺少 taskId 或 businessId，无法打开审批详情')
    approvalRouteAutoOpened.value = true
    return
  }
  approvalRouteAutoOpened.value = true
  currentMode.value = 'todo'
  closeSessionDrawer()
  await openApprovalDetail(target, {
    readOnly: firstText(options.mode).toLowerCase() === 'view'
  })
}
async function openApprovalDetail(row, options = {}) {
  approvalReadOnly.value = options.readOnly === true || row?.readOnly === true || row?.historyMode === true
  const resolvedRow = approvalReadOnly.value
    ? { ...payloadOf(row), ...record(row) }
    : await resolveCurrentApprovalRow(row, !approvalTaskIdFromSource(row))
  if (isAttachedOrderCostingTask(resolvedRow)) {
    const todoId = attachedOrderCostingTodoId(resolvedRow) || attachedOrderCostingTodoId(row)
    const taskId = attachedOrderCostingTaskId(resolvedRow) || attachedOrderCostingTaskId(row)
    if (!todoId && !taskId) {
      toast.showErrorToast('缺少核价待办 ID，请刷新后重试')
      return
    }
    attachedOrderCostingPopup.value?.open(todoId, { taskId })
    return
  }
  const identity = approvalIdentity(resolvedRow)
  const taskId = approvalTaskIdFromSource(resolvedRow)
  if (!taskId && !identity.requestId) {
    toast.showErrorToast('未找到当前审批任务或业务 ID，请刷新待办后重试')
    return
  }
  activeApprovalDetail.value = resolvedRow
  activeApprovalSelected.value = { ...payloadOf(resolvedRow), ...resolvedRow }
  activeApprovalWidget.value = null
  approvalWidgetMaterialFallbackTrusted.value = false
  activeApprovalInteraction.value = null
  approvalComment.value = ''
  approvalExpectedDate.value = ''
  approvalDetailError.value = ''
  approvalPurchaseDetailRequired.value = isDesignManagerPurchaseApproval(resolvedRow)
  resetAuthoritativeApprovalPurchaseDetail()
  approvalDetailLoading.value = true
  approvalPopup.value?.open('bottom')
  try {
    const id = await ensureResidentSession()
    if (!id) throw new Error(`缺少${managerLabel.value}会话`)
    const res = await designManagerAiConversationApi.openApprovalDetail(id, approvalDetailPayload(resolvedRow))
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || approvalLabels.detailOpenFailed)
    const parsed = extractApprovalDetailResponse(res, resolvedRow)
    const detailMatches = sameApprovalIdentity(parsed.detail, resolvedRow)
    const stateSelectedMatches = sameApprovalIdentity(parsed.approvalState?.selected, resolvedRow)
    const parsedIdentity = approvalIdentity(parsed.detail)
    if (resolvedRow.historyMode && parsedIdentity.requestId && identity.requestId && parsedIdentity.requestId !== identity.requestId) {
      throw new Error('审批详情与所选历史记录不匹配，请刷新后重试')
    }
    const detailInstance = approvalInstanceInfo(parsed.detail)
    const detailInstanceId = firstText(detailInstance.id, detailInstance.instanceId, detailInstance.instance_id)
    if (resolvedRow.historyMode && resolvedRow.instanceId && detailInstanceId && String(resolvedRow.instanceId) !== detailInstanceId) {
      throw new Error('返回的流程实例与历史记录不一致，请刷新后重试')
    }
    const detail = detailMatches || (!parsedIdentity.requestId && !parsedIdentity.requestNo) ? parsed.detail : resolvedRow
    const responseMatches = Boolean(detailMatches || stateSelectedMatches || taskId)
    sessionState.value = parsed.state || sessionState.value
    activeApprovalDetail.value = { ...detail, selected: activeApprovalSelected.value }
    activeApprovalWidget.value = responseMatches || approvalReadOnly.value ? parsed.widget : null
    activeApprovalInteraction.value = approvalReadOnly.value ? null : (responseMatches ? parsed.interaction : null)
    approvalWidgetMaterialFallbackTrusted.value = Boolean(detailMatches || stateSelectedMatches)
    syncApprovalFormValues(activeApprovalInteraction.value)
    approvalPurchaseDetailRequired.value = isDesignManagerPurchaseApproval({
      ...resolvedRow,
      ...record(detail),
      ...record(parsed.interaction?.values)
    })
    if (approvalPurchaseDetailRequired.value) await loadAuthoritativeApprovalPurchaseDetail()
  } catch (error) {
    approvalDetailError.value = error?.message || approvalLabels.detailOpenFailed
    toast.showErrorToast(error?.message || approvalLabels.detailOpenFailed)
  } finally {
    approvalDetailLoading.value = false
  }
}
async function submitApproval(action) {
  if (!activeApprovalDetail.value) return
  if (approvalReadOnly.value) {
    toast.showErrorToast('当前为只读查看，不能提交审批')
    return
  }
  if (approvalPurchaseDetailRequired.value && !approvalPurchaseDetail.value) {
    toast.showErrorToast(approvalPurchaseDetailError.value || 'ERP 权威采购明细尚未加载完成，暂不能提交审批')
    return
  }
  if (approvalActionBlocked.value) {
    toast.showErrorToast(approvalDetailError.value || approvalPurchaseDetailError.value || '审批详情尚未完整加载，暂不能提交')
    return
  }
  if (action === 'approve' && approvalBusinessVersionMissing.value) {
    toast.showErrorToast('设计审批缺少 approvalVersion，请刷新审批详情后重试')
    return
  }
  if (action === 'approve' && approvalExpectedDateRequired.value && !approvalExpectedDate.value) {
    toast.showErrorToast('请选择最终要求到货日期后再通过审批')
    return
  }
  if (action === 'reject' && !approvalComment.value.trim()) {
    toast.showErrorToast('驳回时请填写审批意见')
    return
  }
  approvalActionLoading.value = true
  try {
    const resolvedRow = await resolveCurrentApprovalRow(activeApprovalSelected.value || activeApprovalDetail.value, true)
    const detailMatches = sameApprovalIdentity(activeApprovalDetail.value, resolvedRow)
    const detail = detailMatches ? activeApprovalDetail.value : {}
    const values = record(activeApprovalInteraction.value?.values)
    const valuesMatch = sameApprovalIdentity(values, resolvedRow)
    const identity = approvalIdentity(resolvedRow)
    const requestId = firstText(valuesMatch ? approvalIdentity(values).requestId : '', identity.requestId, detailMatches ? approvalIdentity(detail).requestId : '')
    const taskId = firstText(
      valuesMatch ? firstText(values.taskId, values.task_id) : '',
      approvalTaskIdFromSource(resolvedRow),
      detailMatches ? approvalTaskIdFromSource(detail) : ''
    )
    const sourceMode = firstText(
      valuesMatch ? firstText(values.sourceMode, values.source_mode) : '',
      approvalSourceModeFromSource(resolvedRow),
      detailMatches ? approvalSourceModeFromSource(detail) : '',
      taskId ? 'workflow' : 'design_order_direct'
    )
    if (sourceMode === 'workflow' && !taskId) throw new Error('未找到当前审批任务 ID，请刷新待办后重试')
    if (!requestId) throw new Error('未找到当前审批单的业务 ID，请刷新待办后重试')
    const businessVersion = firstText(
      approvalPurchaseDetail.value?.approvalVersion,
      approvalBusinessVersionFromSource(values),
      detailMatches ? approvalBusinessVersionFromSource(detail) : '',
      approvalBusinessVersionFromSource(resolvedRow)
    )
    const businessType = firstText(
      values.businessType,
      values.business_type,
      resolvedRow.businessType,
      resolvedRow.business_type,
      detail.businessType,
      detail.business_type
    )
    const requiresApprovalVersion = managerRoleKey.value === 'design_manager' && (
      approvalPurchaseDetailRequired.value
      || isDesignApprovalVersionRequired(managerRoleKey.value, values, resolvedRow, detail)
    )
    if (action === 'approve' && requiresApprovalVersion && !businessVersion) {
      throw new Error('设计审批缺少 approvalVersion，请刷新审批详情后重试')
    }
    const processCode = firstText(
      values.processCode,
      values.process_code,
      approvalProcessCodeFromSource(resolvedRow),
      detailMatches ? approvalProcessCodeFromSource(detail) : ''
    )
    const instanceId = firstText(
      values.instanceId,
      values.instance_id,
      approvalInstanceIdFromSource(resolvedRow),
      detailMatches ? approvalInstanceIdFromSource(detail) : ''
    )
    const approvalDefaults = {
      idempotencyKey: `design-manager-approval-${taskId || requestId}-${action}-${Date.now()}`
    }
    if (managerRoleKey.value === 'mold_manager') {
      approvalDefaults.idempotencyKey = `mold-manager-approval-${taskId || requestId}-${action}-${Date.now()}`
    }
    const idempotencyKey = firstText(
      values.idempotencyKey,
      values.idempotency_key,
      approvalIdempotencyKeyFromSource(resolvedRow),
      detailMatches ? approvalIdempotencyKeyFromSource(detail) : '',
      approvalDefaults.idempotencyKey
    )
    const id = await ensureResidentSession()
    if (!id) throw new Error(`缺少${managerLabel.value}会话`)
    const res = await designManagerAiConversationApi.submitApprovalAction(id, {
      ...values,
      action,
      comment: approvalComment.value || (action === 'reject' ? `${managerLabel.value}驳回` : '同意'),
      ...(action === 'approve' && approvalExpectedDateRequired.value ? { expectedDate: approvalExpectedDate.value } : {}),
      requestNo: firstText(identity.requestNo, approvalRequestNo(resolvedRow)),
      requestId,
      ...(taskId ? { taskId } : {}),
      version: firstText(approvalVersionFromSource(resolvedRow), detailMatches ? approvalVersionFromSource(detail) : ''),
      sourceMode,
      ...(instanceId ? { instanceId } : {}),
      ...(processCode ? { processCode } : {}),
      ...(businessType ? { businessType } : {}),
      ...(businessVersion ? { approvalVersion: businessVersion } : {}),
      ...approvalDefaults,
      idempotencyKey
    })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '审批提交失败')
    const actionResult = approvalActionResult(res)
    if (!actionResult.submitted) {
      throw new Error(actionResult.message || '审批未提交成功，请刷新审批详情后重试')
    }
    if (actionResult.state) {
      sessionState.value = actionResult.state
      const inbox = extractApprovalRows({ data: res.data, state: actionResult.state, sessionState: actionResult.state })
      approvalRows.value = inbox.rows
      approvalTotal.value = inbox.total
    }
    toast.showSuccessToast(action === 'reject' ? '已驳回，待办已刷新' : '已通过，待办已刷新')
    approvalPopup.value?.close()
    if (managerRoleKey.value === 'mold_manager') {
      await Promise.all([loadApprovalInbox(), loadRoleQueue()])
    } else {
      await Promise.all([loadErpRoleTodos(), loadApprovalInbox(), loadRoleQueue()])
    }
  } catch (error) {
    toast.showErrorToast(error?.message || '审批提交失败')
  } finally {
    approvalActionLoading.value = false
  }
}
function openSessionDrawer() { loadLocalSessions(); sessionDrawer.value?.open('left') }
function closeSessionDrawer() { sessionDrawer.value?.close() }
async function loadLocalSessions() {
  historyLoading.value = true
  try {
    const res = await designManagerAiConversationApi.listSidebarSummaries()
    const serverRows = res.code === API_CODE_SUCCESS ? normalizeList(res.data) : []
    const localRows = normalizeList(uni.getStorageSync(LOCAL_SESSIONS_KEY))
    localSessions.value = [...serverRows, ...localRows].map(normalizeSessionSummary)
      .filter((item) => item.sessionId && item.title !== '设计主管常驻会话')
      .filter((item, index, rows) => rows.findIndex((row) => row.sessionId === item.sessionId) === index)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  } finally {
    historyLoading.value = false
  }
}
function saveLocalSessions() { uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value.slice(0, 30)) }
function upsertLocalSession(session) {
  const normalized = normalizeSessionSummary(session)
  if (!normalized.sessionId) return
  localSessions.value = [normalized, ...localSessions.value.filter((item) => item.sessionId !== normalized.sessionId)].slice(0, 30)
  saveLocalSessions()
}
async function openHistorySession(item) {
  if (!item.sessionId) return
  stopDesignImportSessionPolling()
  currentMode.value = 'chat'
  sessionId.value = item.sessionId
  switchDesignUploadProgressSession(item.sessionId)
  closeSessionDrawer()
  loading.value = true
  try {
    const res = await designManagerAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载会话失败')
    applySession(res)
    if (designImportSessionIsProcessing(sessionState.value)) startDesignImportSessionPolling(item.sessionId)
    upsertLocalSession(item)
  } catch (error) {
    toast.showErrorToast(error?.message || '加载会话失败')
  } finally {
    loading.value = false
  }
}
async function deleteHistorySession(item) {
  if (item.sessionId) await designManagerAiConversationApi.deleteSession(item.sessionId)
  localSessions.value = localSessions.value.filter((row) => row.sessionId !== item.sessionId)
  saveLocalSessions()
  if (sessionId.value === item.sessionId) startNewChat()
}
function messageKey(message, index) { return firstText(message.id, message.messageId, `${message.role}-${message.createdAt}-${index}`) }

onLoad(async (options = {}) => {
  const urlRole = options.roleResident || options.roleResidentKey || options.roleKey || options.aiRole
  const profileRole = roleKeyFromUserInfo(uni.getStorageSync(STORAGE_KEY_USER_INFO) || {})
  const cachedRole = uni.getStorageSync('manager_ai_role_resident')
  const requestedRole = urlRole || profileRole || cachedRole || 'design_manager'
  const activeRole = setManagerAiRoleContext(requestedRole)
  managerRoleKey.value = activeRole.key
  uni.setNavigationBarTitle({
    title: `${activeRole.label}工作台`
  })
  const isMoldManager = activeRole.key === 'mold_manager'
  const ok = await authGuard(
    isMoldManager
      ? []
      : ['ai:procurementConversation:designManager'],
    isMoldManager ? ['mold_manager'] : ['design_manager']
  )
  if (!ok) return
  await loadTodoPage()
  loadLocalSessions()
  initialized.value = true
  await maybeAutoOpenApprovalFromRoute(options)
})
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'todo') loadTodoPage()
  else if (currentMode.value === 'orderCenter') loadDesignOrders()
  else if (currentMode.value === 'chat' && sessionId.value) {
    resumeDesignUploadProgressTimer()
    designManagerAiConversationApi.getSession(sessionId.value).then((res) => {
      if (res.code !== API_CODE_SUCCESS) return
      applySession(res)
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
.chat-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:23rpx; }
.icon-btn { width:50rpx; height:50rpx; min-height:50rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.menu-btn { border-width:0 !important; border-style:none !important; border-color:transparent !important; background:transparent !important; background-color:transparent !important; box-shadow:none !important; }
.mode-tabs { flex:0 0 auto; height:98rpx; padding:14rpx 20rpx; background:#edf4fb; border-bottom:1rpx solid #d7e1ee; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10rpx; box-sizing:border-box; }
.mode-tab { min-width:0; height:70rpx; min-height:70rpx; margin:0; padding:0 12rpx; border:0; border-radius:12rpx; background:transparent; color:#0f172a; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:25rpx; font-weight:900; }
.mode-tab text { color:#0f172a; font-size:25rpx; font-weight:900; }
.mode-tab.active { background:#dce8f5; }
.content-scroll { flex:1 1 0; height:0; min-height:0; }
.content-inner { width:100%; min-height:100%; padding:20rpx; box-sizing:border-box; overflow-x:hidden; }
.todo-page { width:100%; max-width:1040px; margin:0 auto; display:grid; gap:18rpx; }
.page-title-row { display:flex; align-items:center; justify-content:space-between; gap:16rpx; min-width:0; margin-bottom:18rpx; }
.todo-title-row { justify-content:center; margin:14rpx 0 6rpx; }
.view-title { display:block; font-size:38rpx; line-height:1.25; font-weight:900; }
.todo-title-row .view-title { font-size:46rpx; text-align:center; }
.small-btn,.query-btn,.icon-refresh { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; color:#334155; font-size:22rpx; font-weight:800; }
.drawing-anomaly-panel,.approval-history-panel,.quality-dispatch-panel,.task-panel,.approval-panel,.order-panel,.composer-card { width:100%; max-width:100%; min-width:0; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 10rpx 28rpx rgba(15,23,42,.05); box-sizing:border-box; overflow:hidden; }
.drawing-anomaly-panel,.approval-history-panel,.quality-dispatch-panel,.task-panel,.approval-panel { margin-bottom:20rpx; }
.approval-panel { border-color:#dbe4ef; }
.approval-panel-primary { margin:0 auto 20rpx; border-color:#dbe4ef; box-shadow:0 8rpx 22rpx rgba(15,23,42,.05); }
.panel-head,.approval-head,.order-summary,.order-panel-head { min-height:88rpx; padding:18rpx 22rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.panel-head > view,.approval-head > view,.order-summary > view,.order-panel-head > view { min-width:0; display:grid; gap:4rpx; }
.panel-head > .panel-actions { flex:0 0 auto; min-width:0; display:flex; align-items:center; justify-content:flex-end; gap:10rpx; }
.panel-title { display:block; color:#0f172a; font-size:28rpx; font-weight:900; }
.panel-subtitle { display:block; color:#64748b; font-size:21rpx; line-height:1.4; }
.state-card { margin:18rpx 22rpx; padding:18rpx 20rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; color:#64748b; font-size:24rpx; line-height:1.45; }
.state-card.error { border-color:#fecaca; background:#fff1f2; color:#b91c1c; }
.erp-list,.task-list { padding:20rpx 22rpx; display:grid; gap:14rpx; }
.erp-card,.task-card { width:100%; min-height:88rpx; margin:0; padding:16rpx 18rpx; border:1rpx solid #d6e1ee; border-radius:10rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:14rpx; text-align:left; box-sizing:border-box; }
.erp-card-main,.task-card view { min-width:0; display:grid; gap:6rpx; }
.erp-card-main text:first-child,.task-card view text:first-child { color:#0f172a; font-size:27rpx; line-height:1.25; font-weight:900; word-break:break-word; }
.erp-card-main text:last-child,.task-card view text:last-child { color:#64748b; font-size:22rpx; line-height:1.25; word-break:break-word; }
.task-action-label { flex:none; padding:6rpx 12rpx; border-radius:999rpx; background:#ecfdf5; color:#047857; font-size:20rpx; line-height:1.2; font-weight:900; }
.erp-card > text { flex:0 0 auto; max-width:44%; color:#334155; font-size:22rpx; line-height:1.35; text-align:right; word-break:break-word; }
.drawing-anomaly-list { padding:18rpx 22rpx; display:grid; gap:16rpx; }
.drawing-anomaly-filters { padding:16rpx 22rpx 0; display:grid; gap:10rpx; }
.drawing-anomaly-search { min-width:0; min-height:64rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; display:flex; align-items:center; gap:8rpx; box-sizing:border-box; }
.drawing-anomaly-search input { min-width:0; flex:1; height:62rpx; color:#0f172a; font-size:21rpx; }
.drawing-anomaly-card { width:100%; margin:0; padding:18rpx; border:1rpx solid #cbd5e1; border-left:5rpx solid #0f172a; border-radius:12rpx; background:#fff; display:grid; gap:14rpx; text-align:left; box-sizing:border-box; }
.drawing-anomaly-card { border-left-color:#2563eb; background:#fcfdff; }
.drawing-anomaly-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.drawing-anomaly-card-head > view { flex:1; min-width:0; display:grid; gap:8rpx; }
.drawing-anomaly-title { color:#0f172a; font-size:26rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.drawing-anomaly-order,.drawing-anomaly-status { width:auto; max-width:100%; padding:5rpx 12rpx; border-radius:999rpx; background:#e2e8f0; color:#334155; font-size:20rpx; line-height:1.3; font-weight:900; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawing-anomaly-status { flex:0 0 auto; background:#eff6ff; color:#1d4ed8; }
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
.approval-history-list { margin:18rpx 22rpx; display:grid; gap:12rpx; }
.approval-history-item { padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:grid; gap:8rpx; }
.approval-history-item:active { background:#f8fbff; }
.approval-history-detail-link { justify-self:end; display:flex; align-items:center; gap:6rpx; min-height:52rpx; margin:0; padding:4rpx 0 0 16rpx; border:0; background:transparent; color:#2563eb; font-size:24rpx; line-height:1.5; }
.approval-history-detail-link::after { border:0; }
.approval-history-item-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; color:#64748b; font-size:20rpx; }
.approval-history-action { padding:4rpx 10rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; }
.approval-history-action.success { background:#ecfdf5; color:#047857; }
.approval-history-action.danger { background:#fef2f2; color:#b91c1c; }
.approval-history-action.neutral { background:#f1f5f9; color:#475569; }
.approval-history-item-title { color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.approval-history-item-meta,.approval-history-item-comment { color:#64748b; font-size:21rpx; line-height:1.45; word-break:break-word; }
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
.empty-card { margin:20rpx 22rpx; padding:22rpx; border:1rpx dashed #cbd5e1; border-radius:10rpx; background:#f8fafc; display:flex; align-items:flex-start; gap:16rpx; }
.empty-card view { display:grid; gap:4rpx; }
.empty-card text:first-child { font-size:25rpx; font-weight:900; color:#0f172a; }
.empty-card text:last-child { font-size:22rpx; line-height:1.45; color:#64748b; }
.approval-icon,.order-summary-icon { flex:0 0 auto; width:58rpx; height:58rpx; border-radius:12rpx; background:#eff6ff; display:flex !important; align-items:center; justify-content:center; }
.icon-refresh { margin-left:auto; width:58rpx; padding:0; }
.approval-body { padding:18rpx 22rpx; display:grid; gap:12rpx; }
.approval-group-title { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.approval-group-title view { min-width:0; display:flex; align-items:center; gap:8rpx; flex-wrap:wrap; }
.approval-group-title view text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.approval-group-title view text:last-child,.approval-group-title > text { color:#64748b; font-size:21rpx; }
.approval-chip-list { padding:10rpx 0 0; display:grid; gap:12rpx; }
.approval-chip { width:100%; min-height:100rpx; margin:0; padding:14rpx 16rpx; border:1rpx solid #e2e8f0; border-radius:8rpx; background:#fff; display:flex; align-items:center; gap:14rpx; text-align:left; box-sizing:border-box; }
.approval-chip::after { border:0; }
.approval-chip-icon { flex:0 0 auto; width:54rpx; height:54rpx; border-radius:8rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.approval-chip-copy { flex:1; min-width:0; display:grid; gap:7rpx; }
.approval-chip-head { min-width:0; display:flex; align-items:flex-start; gap:10rpx; }
.approval-chip-title { flex:1; min-width:0; color:#1e293b; font-size:23rpx; line-height:1.4; font-weight:900; white-space:normal; overflow:hidden; text-overflow:ellipsis; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
.approval-chip-no { color:#64748b; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-material-type { flex:0 0 auto; margin-top:1rpx; padding:4rpx 9rpx; border-radius:6rpx; font-size:18rpx; line-height:1.3; font-weight:900; }
.approval-material-type.type-steel { background:#e0f2fe; color:#0369a1; }
.approval-material-type.type-hardware { background:#fef3c7; color:#a16207; }
.order-search { margin-bottom:18rpx; min-height:66rpx; padding:0 10rpx 0 18rpx; border:1rpx solid #cbd5e1; border-radius:12rpx; background:#fff; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.order-search input { flex:1; min-width:0; height:66rpx; font-size:24rpx; color:#0f172a; }
.query-btn { width:86rpx; padding:0; border-color:#bfdbfe; background:#eff6ff; color:#1d4ed8; }
.order-summary { border-bottom:0; align-items:flex-start; }
.order-summary view:nth-child(2) text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.order-summary view:nth-child(2) text:last-child { color:#64748b; font-size:21rpx; }
.order-panel-head { background:#fff; }
.design-order-groups { padding:0 22rpx 26rpx; display:grid; gap:16rpx; }
.design-order-summary { padding:14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; gap:12rpx; }
.design-order-summary > view { flex:1; min-width:0; display:grid; gap:3rpx; }
.design-order-summary text:first-child { color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; }
.design-order-summary text:last-child { color:#64748b; font-size:21rpx; line-height:1.35; }
.design-order-group,.order-card { border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; overflow:hidden; }
.group-head { width:100%; min-height:64rpx; margin:0; padding:0 16rpx; border:0; border-radius:0; background:#f8fafc; display:flex; align-items:center; justify-content:flex-start; gap:10rpx; text-align:left; }
.group-head text:nth-child(2) { flex:1; min-width:0; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.group-head text:last-child { color:#64748b; font-size:20rpx; }
.order-list { padding:12rpx; display:grid; gap:12rpx; }
.order-card { border:1rpx solid #bfdbfe; border-radius:10rpx; background:#f8fbff; overflow:hidden; }
.order-card-main { width:100%; min-height:82rpx; margin:0; padding:14rpx 18rpx; border:0; background:transparent; display:flex; align-items:center; justify-content:space-between; gap:12rpx; text-align:left; box-sizing:border-box; }
.order-card-main view { min-width:0; display:grid; gap:5rpx; }
.order-card-main view:first-child text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; word-break:break-word; }
.order-card-main view:first-child text:last-child,.order-card-main view:last-child text:first-child { color:#64748b; font-size:21rpx; line-height:1.35; }
.status-pill { display:inline-flex; align-items:center; justify-content:center; padding:5rpx 12rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; font-weight:900; }
.status-pill.warning { border-color:#fed7aa; background:#fff7ed; color:#f97316; }
.order-card-meta { padding:0 14rpx 12rpx; display:flex; align-items:center; gap:8rpx; flex-wrap:wrap; }
.order-card-meta text { max-width:100%; padding:4rpx 10rpx; border-radius:999rpx; background:#f8fafc; color:#64748b; font-size:19rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.order-detail { padding:16rpx; border-top:1rpx solid #dbeafe; background:#fff; }
.detail-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10rpx; }
.detail-stats view { min-width:0; padding:10rpx; border-radius:10rpx; background:#f8fafc; display:grid; gap:4rpx; }
.detail-stats text:first-child { color:#64748b; font-size:20rpx; }
.detail-stats text:last-child { color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.table-scroll,.widget-table-scroll { width:100%; max-width:100%; overflow-x:auto; overflow-y:hidden; }
.detail-table { min-width:1220rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.detail-row { min-height:58rpx; display:grid; border-bottom:1rpx solid #e2e8f0; }
.detail-row.kind-hardware { grid-template-columns:.55fr 1fr 1.1fr 1.35fr .7fr 2fr 1.45fr .9fr; }
.detail-row.kind-steel { grid-template-columns:.55fr 1fr 1.1fr 1.35fr .7fr 1fr 1.45fr .9fr 1.1fr; }
.detail-row > text,.detail-cell { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:20rpx; line-height:1.35; word-break:break-word; overflow-wrap:anywhere; box-sizing:border-box; }
.detail-row > text:last-child,.detail-cell:last-child { border-right:0; }
.detail-head { background:#f8fafc; }
.detail-head > text { color:#64748b; font-weight:900; }
.detail-empty { padding:18rpx; color:#64748b; font-size:22rpx; }
.danger-text { color:#ef4444 !important; font-weight:900; }
.drawing-cell,.order-idle-cell { display:flex; align-items:center; gap:8rpx; flex-wrap:wrap; }
.drawing-status { padding:4rpx 10rpx; border-radius:999rpx; font-size:19rpx; font-weight:900; line-height:1.25; }
.drawing-status.is-ready { background:#ecfdf5; color:#15803d; border:1rpx solid #bbf7d0; }
.drawing-status.is-empty { background:#f1f5f9; color:#64748b; border:1rpx solid #e2e8f0; }
.drawing-action { width:auto; height:42rpx; min-height:42rpx; margin:0; padding:0 12rpx; border:1rpx solid #bfdbfe; border-radius:9rpx; background:#eff6ff; color:#1d4ed8; font-size:19rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.order-idle-label { min-width:0; max-width:100%; }
.order-idle-cell .approval-idle-trigger,.order-idle-cell .approval-idle-release { min-height:42rpx; height:42rpx; font-size:18rpx; padding:0 10rpx; }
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
.guide-card { padding:18rpx 20rpx; border:1rpx solid #93c5fd; border-radius:8rpx; background:#eff6ff; display:flex; align-items:flex-start; gap:12rpx; color:#0f172a; font-size:24rpx; line-height:1.45; }
.composer-card { position:relative; margin-top:24rpx; min-height:210rpx; padding:18rpx 22rpx; border-radius:28rpx; box-shadow:0 14rpx 30rpx rgba(15,23,42,.06); display:grid; gap:14rpx; }
.new-chat-home .quick-action-row { display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; }
.new-chat-home .quick-action-btn { width:auto; height:58rpx; min-height:58rpx; margin:0; padding:0 20rpx; border:1rpx solid #d6e2f0; border-radius:999rpx; background:linear-gradient(180deg,#ffffff 0%,#f7faff 100%); color:#334155; font-size:22rpx; font-weight:900; line-height:1; display:flex; align-items:center; justify-content:center; gap:8rpx; box-shadow:0 6rpx 14rpx rgba(15,23,42,.05); }
.new-chat-home .quick-action-btn:active { border-color:#bfdbfe; background:#eff6ff; transform:translateY(1rpx); }
.new-chat-home .quick-action-btn text { white-space:nowrap; }
.new-chat-home .home-input { width:100%; min-height:108rpx; padding-top:0; border:0; color:#334155; font-size:28rpx; line-height:1.45; box-sizing:border-box; }
.home-input-placeholder { color:#64748b; font-size:28rpx; }
.quick-action-row { display:flex; align-items:center; gap:10rpx; flex-wrap:wrap; }
.quick-action-btn { width:auto; max-width:100%; height:52rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbeafe; border-radius:999rpx; background:#f8fbff; display:flex; align-items:center; gap:8rpx; color:#2563eb; font-size:22rpx; font-weight:900; }
.new-chat-home .home-input-placeholder { color:#64748b; font-size:28rpx; }
.composer-footer { display:flex; align-items:center; gap:10rpx; flex-wrap:wrap; padding-top:2rpx; }
.sheet-toggle,.business-toggle { display:flex; align-items:center; gap:6rpx; padding:4rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#f8fafc; }
.sheet-toggle button,.business-toggle button { width:auto; height:46rpx; min-height:46rpx; margin:0; padding:0 16rpx; border:0; border-radius:999rpx; background:transparent; color:#64748b; font-size:21rpx; font-weight:900; }
.sheet-toggle button.active,.business-toggle button.active { background:#111827; color:#fff; }
.new-chat-home .composer-footer { display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; padding-top:0; justify-content:flex-start; }
.new-chat-home .sheet-toggle,.new-chat-home .business-toggle { flex:0 0 auto; min-width:0; height:58rpx; padding:5rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#eef3f9; display:flex; gap:4rpx; box-sizing:border-box; }
.new-chat-home .sheet-toggle button,.new-chat-home .business-toggle button { width:auto; height:46rpx; min-height:46rpx; margin:0; padding:0 18rpx; border:0; border-radius:999rpx; background:transparent; color:#64748b; font-size:21rpx; font-weight:900; line-height:1; display:flex; align-items:center; justify-content:center; white-space:nowrap; }
.new-chat-home .business-toggle button { padding:0 16rpx; }
.new-chat-home .sheet-toggle button.active,.new-chat-home .business-toggle button.active { background:#fff; color:#1d4ed8; box-shadow:0 5rpx 12rpx rgba(15,23,42,.08); }
.attach-btn,.round-send-btn { flex:0 0 auto; width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:0; border-radius:50%; display:flex; align-items:center; justify-content:center; }
.attach-btn { background:#eff6ff; border:1rpx solid #bfdbfe; }
.round-send-btn { background:#111827; }
.new-chat-home .attach-btn,.new-chat-home .round-send-btn { flex:0 0 auto; width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:0; border-radius:50%; display:flex; align-items:center; justify-content:center; }
.new-chat-home .attach-btn { margin-left:auto; background:#eff6ff; border:0; }
.attach-btn[disabled] { opacity:.55; }
.new-chat-home .round-send-btn { background:#111827; }
.new-chat-home .round-send-btn[disabled] { background:#e5e7eb; }
.file-chip { min-height:54rpx; padding:8rpx 8rpx 8rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.file-chip text { flex:1; min-width:0; color:#334155; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.file-chip button { flex:0 0 auto; width:42rpx; height:42rpx; min-height:42rpx; margin:0; padding:0; border:0; border-radius:50%; background:#e2e8f0; display:flex; align-items:center; justify-content:center; }
.new-chat-home .file-chip { min-height:54rpx; padding:8rpx 8rpx 8rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.new-chat-home .file-chip text { flex:1; min-width:0; color:#334155; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.new-chat-home .file-chip button { flex:0 0 auto; width:42rpx; height:42rpx; min-height:42rpx; margin:0; padding:0; border:0; border-radius:50%; background:transparent; display:flex; align-items:center; justify-content:center; }
.risk-tip { color:#64748b; font-size:22rpx; }
.chat-page { padding-bottom:calc(360rpx + env(safe-area-inset-bottom)); box-sizing:border-box; }
.message-row { display:flex; align-items:flex-start; margin-bottom:26rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { flex:0 0 auto; width:58rpx; height:58rpx; border-radius:50%; background:#3f7d6d; color:#fff; font-size:23rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.message-main { max-width:82%; min-width:0; margin-left:12rpx; }
.is-user .message-main { margin-left:0; margin-right:12rpx; display:flex; flex-direction:column; align-items:flex-end; }
.message-meta { margin-bottom:6rpx; display:flex; align-items:center; gap:8rpx; color:#64748b; font-size:20rpx; }
.me-badge { width:52rpx; height:52rpx; border-radius:50%; background:#2563eb; color:#fff !important; display:flex; align-items:center; justify-content:center; font-size:22rpx !important; font-weight:900; }
.bubble { padding:18rpx 20rpx; border-radius:14rpx; font-size:27rpx; line-height:1.55; box-sizing:border-box; }
.ai-bubble { background:#fff; color:#0f172a; border-top-left-radius:4rpx; }
.user-bubble { background:#2563eb; color:#fff; border-top-right-radius:4rpx; }
.message-text { word-break:break-word; white-space:pre-wrap; }
.widget-list { display:grid; gap:10rpx; margin-top:12rpx; }
.widget-card { padding:14rpx; border:1rpx solid #dbeafe; border-radius:10rpx; background:#eff6ff; display:grid; gap:4rpx; }
.widget-card text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.widget-card text:last-child { color:#64748b; font-size:20rpx; }
.widget-section { margin-top:8rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#fff; overflow:hidden; }
.widget-section-head { min-height:52rpx; padding:10rpx 12rpx; border-bottom:1rpx solid #dbeafe; display:flex; align-items:center; justify-content:space-between; gap:10rpx; box-sizing:border-box; }
.widget-section-head text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.widget-section-head text:last-child { color:#64748b; font-size:20rpx; }
.widget-table-scroll { width:100%; }
.widget-table { min-width:100%; }
.widget-row { display:grid; min-height:54rpx; border-bottom:1rpx solid #e2e8f0; }
.widget-row:last-child { border-bottom:0; }
.widget-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155 !important; font-size:20rpx !important; line-height:1.35; font-weight:500 !important; word-break:break-word; box-sizing:border-box; }
.widget-row text.has-drawing { color:#059669 !important; font-weight:900 !important; }
.widget-row text.is-clickable { text-decoration:underline; }
.widget-row text:last-child { border-right:0; }
.widget-head { background:#f1f5f9; }
.widget-head text { color:#0f172a !important; font-weight:900 !important; }
.approval-material-cell { min-width:0; height:72rpx; padding:0 12rpx; border-right:1rpx solid #ebeef5; color:#606266; font-size:24rpx; line-height:1.35; font-weight:500; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; word-break:keep-all; box-sizing:border-box; display:flex; align-items:center; }
.approval-material-cell:last-child { border-right:0; }
.approval-material-cell.align-center { justify-content:center; text-align:center; }
.approval-material-cell.align-right { justify-content:flex-end; text-align:right; }
.approval-material-cell text { min-width:0; padding:0 !important; border-right:0 !important; color:#606266 !important; font-size:24rpx !important; line-height:1.35; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.approval-idle-cell { width:100%; min-width:0; display:flex; align-items:center; justify-content:center; gap:8rpx; flex-wrap:nowrap; overflow:hidden; }
.approval-idle-label { display:grid; gap:3rpx; color:#166534; font-size:20rpx; line-height:1.3; }
.approval-idle-label text { color:#166534 !important; font-weight:800 !important; }
.approval-idle-tag { max-width:100%; height:44rpx; padding:0 12rpx; border-radius:8rpx; font-size:22rpx !important; line-height:44rpx; font-weight:600 !important; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-idle-tag.warning { border:1rpx solid #f5dab1; background:#fdf6ec; color:#e6a23c !important; }
.approval-idle-tag.success { border:1rpx solid #e1f3d8; background:#f0f9eb; color:#67c23a !important; }
.approval-idle-tag.info { border:1rpx solid #e9e9eb; background:#f4f4f5; color:#909399 !important; }
.approval-idle-link { flex:0 0 auto; width:auto; height:auto; min-height:0; margin:0; padding:0; border:0; background:transparent; color:#409eff; font-size:22rpx; font-weight:600; line-height:1.2; }
.approval-idle-link[disabled] { opacity:.55; }
.approval-idle-trigger,.approval-idle-release { width:auto; min-height:44rpx; height:44rpx; margin:0; padding:0 12rpx; border-radius:999rpx; font-size:19rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.approval-idle-trigger { border:1rpx solid #fdba74; background:#fff7ed; color:#ea580c; }
.approval-idle-release { border:1rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.approval-idle-trigger[disabled],.approval-idle-release[disabled] { opacity:.55; }
.design-upload-card { margin-top:12rpx; border:1rpx solid #c8e0d8; border-radius:12rpx; background:#f7fcfa; overflow:hidden; }
.design-upload-head { padding:14rpx; display:flex; align-items:center; gap:12rpx; }
.design-upload-icon { flex:0 0 auto; width:52rpx; height:52rpx; border-radius:12rpx; background:#e4f3ed; display:flex; align-items:center; justify-content:center; }
.design-upload-head view:nth-child(2) { flex:1; min-width:0; display:grid; gap:3rpx; }
.design-upload-head view:nth-child(2) text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.design-upload-head view:nth-child(2) text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; word-break:break-word; }
.design-upload-head button { flex:0 0 auto; height:48rpx; min-height:48rpx; margin:0; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; font-weight:900; }
.design-upload-preview-body { padding:0 14rpx 14rpx; display:grid; gap:12rpx; }
.design-upload-preview-stats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8rpx; }
.design-upload-preview-stats view { min-width:0; padding:10rpx 8rpx; border-radius:10rpx; background:#fff; display:grid; gap:4rpx; text-align:center; }
.design-upload-preview-stats text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.design-upload-preview-stats text:last-child { color:#64748b; font-size:18rpx; }
.design-tech-panel { border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; overflow:hidden; }
.design-tech-head { padding:12rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:10rpx; }
.design-tech-head text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.design-tech-head text:last-child { color:#64748b; font-size:18rpx; }
.design-tech-list { padding:10rpx 12rpx; display:grid; gap:6rpx; }
.design-tech-list text { color:#334155; font-size:20rpx; line-height:1.4; word-break:break-word; }
.design-upload-preview-table-scroll { width:100%; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; overflow-x:auto; overflow-y:hidden; }
.design-import-preview-pagination { display:flex; align-items:center; justify-content:center; gap:12rpx; margin-top:10rpx; }
.design-import-preview-page-btn { flex:0 0 auto; height:48rpx; min-height:48rpx; margin:0; padding:0 12rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; gap:4rpx; color:#2563eb; font-size:19rpx; font-weight:800; }
.design-import-preview-page-btn[disabled] { opacity:.45; }
.design-import-preview-page-label { min-width:64rpx; color:#64748b; font-size:20rpx; text-align:center; }
.design-upload-preview-empty { display:block; padding:16rpx; border:1rpx dashed #cbd5e1; border-radius:10rpx; background:#fff; color:#64748b; font-size:21rpx; text-align:center; }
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
.design-approval-card { margin-top:12rpx; padding:14rpx; border:1rpx solid #bfdbfe; border-radius:12rpx; background:#f8fbff; display:flex; align-items:center; gap:12rpx; }
.design-approval-card view { flex:1; min-width:0; display:grid; gap:4rpx; }
.design-approval-card view text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.design-approval-card view text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; }
.design-approval-card button { flex:0 0 auto; height:54rpx; min-height:54rpx; margin:0; padding:0 18rpx; border:0; border-radius:10rpx; background:#2563eb; color:#fff; font-size:22rpx; font-weight:900; }
.design-approval-card button[disabled] { background:#cbd5e1; }
.typing-dots { height:24rpx; display:flex; align-items:center; gap:8rpx; }
.typing-dots text { width:10rpx; height:10rpx; border-radius:50%; background:#94a3b8; animation:typingPulse 1.2s ease-in-out infinite; }
.typing-dots text:nth-child(2) { animation-delay:.16s; }
.typing-dots text:nth-child(3) { animation-delay:.32s; }
@keyframes typingPulse { 0%,80%,100% { opacity:.35; transform:translateY(0); } 40% { opacity:1; transform:translateY(-4rpx); } }
.bottom-anchor { height:24rpx; }
.input-bar { position:fixed; left:20rpx; right:20rpx; bottom:calc(18rpx + env(safe-area-inset-bottom)); z-index:40; display:flex; flex-direction:column; gap:14rpx; padding:18rpx 22rpx; border:1rpx solid #dbe4ef; border-radius:18rpx; background:#fff; box-sizing:border-box; box-shadow:0 -8rpx 28rpx rgba(15,23,42,.08); }
.chat-tools-row,.chat-input-row { display:flex; align-items:flex-end; gap:12rpx; min-width:0; }
.chat-quick-action-row { order:1; }
.chat-input-row { order:2; }
.legacy-chat-tools-row { order:3; width:100%; align-items:center; }
.sheet-toggle.compact button,.business-toggle.compact button { height:42rpx; min-height:42rpx; padding:0 14rpx; font-size:20rpx; }
.attach-btn.compact { margin-left:auto; width:58rpx; height:58rpx; min-height:58rpx; }
.textbox { flex:1; width:100%; min-height:116rpx; max-height:220rpx; padding:4rpx 2rpx; border-radius:0; background:transparent; box-sizing:border-box; overflow-y:auto; }
.message-input { width:100%; min-height:116rpx; padding:0; border:0; background:transparent; font-size:28rpx; line-height:1.55; color:#0f172a; }
.message-input-placeholder { color:#64748b; font-size:28rpx; }
.send-btn { display:none; }
.send-btn[disabled] { background:#e5e7eb; color:#94a3b8; }
.chat-round-send { flex:0 0 auto; margin-left:0; }
.session-drawer { width:560rpx; max-width:82vw; height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.drawer-head { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.drawer-title { font-size:30rpx; font-weight:900; color:#0f172a; }
.drawer-session-close { border-radius:12rpx; background:#eff6ff; }
.drawer-nav { flex:0 0 auto; padding:18rpx 0; border-bottom:1rpx solid #e2e8f0; }
.drawer-link { width:100%; height:72rpx; min-height:72rpx; margin:0 0 10rpx; padding:0 18rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:flex-start; }
.drawer-link.active { background:#dde7f3; }
.drawer-link text { margin-left:12rpx; font-size:25rpx; font-weight:800; color:#334155; }
.drawer-nav .drawer-link::after,.drawer-session-close::after { border:0; }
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
.dialog-panel { width:calc(100vw - 48rpx); max-width:1280rpx; max-height:86vh; border-radius:14rpx; background:#fff; overflow:hidden; box-shadow:0 26rpx 80rpx rgba(15,23,42,.22); display:flex; flex-direction:column; }
.density-dialog-panel { max-width:980rpx; }
.dialog-head { flex:0 0 auto; min-height:92rpx; padding:0 28rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.dialog-head > view { display:grid; gap:3rpx; }
.dialog-head > view text:last-child { color:#0f172a; font-size:30rpx; line-height:1.25; font-weight:900; }
.dialog-kicker { color:#64748b !important; font-size:20rpx !important; font-weight:500 !important; }
.dialog-close { width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; }
.dialog-toolbar { flex:0 0 auto; padding:18rpx 28rpx 10rpx; display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; box-sizing:border-box; }
.dialog-search { flex:1 1 280rpx; height:62rpx; min-width:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.density-search { flex:0 1 260rpx; }
.dialog-search input { flex:1; min-width:0; height:58rpx; color:#0f172a; font-size:22rpx; }
.dialog-primary-btn,.dialog-light-btn,.dialog-outline-btn,.dialog-icon-btn { height:62rpx; min-height:62rpx; margin:0; padding:0 24rpx; border-radius:9rpx; font-size:22rpx; font-weight:900; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.dialog-primary-btn { border:0; background:#409eff; color:#fff; }
.dialog-light-btn { border:1rpx solid #dbe4ef; background:#fff; color:#334155; }
.dialog-outline-btn { border:1rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.dialog-icon-btn { width:62rpx; padding:0; border:1rpx solid #dbe4ef; background:#fff; }
.dialog-table-scroll { flex:1 1 auto; min-height:260rpx; max-height:60vh; padding:0 28rpx; box-sizing:border-box; }
.dialog-table { min-width:900rpx; border-top:1rpx solid #e2e8f0; }
.density-dialog-table { min-width:900rpx; }
.dialog-table-row { min-height:74rpx; display:grid; align-items:center; border-bottom:1rpx solid #e2e8f0; }
.density-dialog-table .dialog-table-row { grid-template-columns:1.15fr .8fr 1.25fr 1.25fr .9fr; }
.dialog-table-row text { min-width:0; padding:0 14rpx; color:#334155; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.dialog-table-head { min-height:58rpx; background:#f8fafc; }
.dialog-table-head text { color:#0f172a; font-size:21rpx; font-weight:900; }
.dialog-empty,.dialog-error { padding:24rpx 14rpx; color:#64748b; font-size:23rpx; }
.dialog-error { margin:0 0 18rpx; border:1rpx solid #fecaca; border-radius:10rpx; background:#fef2f2; color:#b91c1c; }
.dialog-footer { flex:0 0 auto; min-height:70rpx; padding:0 28rpx; border-top:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:flex-end; color:#334155; font-size:22rpx; box-sizing:border-box; }
.density-form { flex:0 0 auto; margin:0 28rpx 14rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; }
.density-form input { flex:1 1 180rpx; height:60rpx; min-width:0; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; color:#0f172a; font-size:22rpx; box-sizing:border-box; }
.density-actions { display:flex; align-items:center; gap:18rpx; }
.density-actions text { padding:0; }
.link-text { color:#0052b8 !important; font-weight:900; }
.approval-popup { height:90vh; width:100%; max-width:900px; margin:0 auto; padding:28rpx 32rpx calc(20rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; display:flex; flex-direction:column; overflow:hidden; }
.approval-popup-close { flex:0 0 auto; width:64rpx; min-width:64rpx; height:64rpx; min-height:64rpx; margin:0; padding:0; border:0; border-radius:50%; background:#f1f5f9; display:flex; align-items:center; justify-content:center; }
.approval-popup-close::after { border:0; }
.approval-popup-close:active { background:#e2e8f0; }
.popup-head { flex:0 0 auto; display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.popup-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; }
.popup-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.popup-body { flex:1; min-height:0; padding-top:18rpx; }
.approval-detail-hero { margin-bottom:20rpx; padding:12rpx 0 20rpx; border-bottom:1rpx solid #e5e7eb; display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.approval-detail-hero view { flex:1; min-width:0; display:grid; gap:5rpx; }
.approval-detail-hero view text:first-child { color:#2f6f5f; font-size:24rpx; font-weight:600; }
.approval-detail-hero view text:nth-child(2) { color:#20252b; font-size:32rpx; line-height:1.45; font-weight:600; overflow-wrap:anywhere; }
.approval-detail-hero view text:last-child { color:#6b7280; font-size:24rpx; overflow-wrap:anywhere; }
.approval-detail-grid { margin-top:0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); column-gap:28rpx; row-gap:20rpx; }
.approval-detail-grid view { min-width:0; display:grid; align-content:start; gap:7rpx; }
.approval-detail-grid text:first-child { color:#6b7280; font-size:24rpx; }
.approval-detail-grid text:last-child { color:#20252b; font-size:26rpx; line-height:1.5; font-weight:500; white-space:pre-wrap; overflow-wrap:anywhere; word-break:break-word; }
.approval-meta-wide { grid-column:1 / -1; }
.approval-section { margin-top:28rpx; padding-top:24rpx; border-top:1rpx solid #edf0f2; display:grid; gap:18rpx; }
.approval-detail-content { display:grid; }
.approval-loading-state { min-height:220rpx; display:flex; align-items:center; justify-content:center; gap:12rpx; padding:16rpx 0; color:#6b7280; font-size:24rpx; box-sizing:border-box; }
.approval-status { flex:0 0 auto; max-width:180rpx; padding:8rpx 14rpx; border-radius:8rpx; background:#f3f4f6; color:#6b7280; font-size:24rpx; line-height:1.4; overflow-wrap:anywhere; }
.approval-status.tone-active { background:#fff3dc; color:#946200; }
.approval-status.tone-done { background:#eaf5ef; color:#26704a; }
.approval-status.tone-reject { background:#fdf0ef; color:#b93832; }
.approval-popup .popup-head > view { flex:1; min-width:0; }
.approval-popup .popup-subtitle { overflow-wrap:anywhere; line-height:1.45; }
.approval-popup .popup-body { height:0; box-sizing:border-box; }
.approval-popup .section-title { font-size:28rpx; font-weight:600; color:#20252b; }
.approval-popup .approval-comment { width:100%; min-height:160rpx; margin-bottom:24rpx; font-size:26rpx; }
.approval-popup .approval-actions { border-top:1rpx solid #e5e7eb; padding-top:20rpx; }
.approval-popup .approval-actions button { height:84rpx; display:flex; align-items:center; justify-content:center; font-weight:600; }
.approval-popup .approval-actions button:only-child { grid-column:1 / -1; }
.approval-popup .reject-btn { background:#fff; border:1rpx solid #e6b7b4; color:#b93832; }
.approval-popup .approval-actions button[disabled] { opacity:.45; }
.approval-popup .material-link { height:auto; min-height:60rpx; padding:8rpx 14rpx; line-height:1.4; font-size:24rpx; font-weight:500; white-space:normal; }
.approval-node-material { display:flex; margin-top:14rpx; }
.approval-purchase-entry-head { display:flex; align-items:center; justify-content:space-between; gap:20rpx; }
.approval-purchase-entry-head > view { flex:1; min-width:0; display:grid; gap:8rpx; overflow-wrap:anywhere; }
.approval-purchase-entry-count { color:#6b7280; font-size:24rpx; }
.approval-copy-list { display:flex; flex-wrap:wrap; gap:18rpx 28rpx; }
.approval-copy-list > view { display:flex; align-items:center; gap:12rpx; min-width:0; max-width:100%; font-size:26rpx; overflow-wrap:anywhere; }
.approval-parallel-list { display:grid; gap:14rpx; margin-top:14rpx; }
.approval-parallel-node { min-width:0; padding:16rpx; border:1rpx solid #e5e7eb; border-radius:8rpx; display:grid; gap:8rpx; color:#6b7280; font-size:24rpx; overflow-wrap:anywhere; }
.approval-parallel-node > view { display:flex; justify-content:space-between; flex-wrap:wrap; gap:8rpx; }
.approval-parallel-node > view text:first-child { color:#20252b; font-weight:500; }
.approval-popup .approval-node-head { flex-wrap:wrap; gap:8rpx; }
.approval-popup .approval-node-head view text:first-child { font-size:28rpx; font-weight:600; overflow-wrap:anywhere; }
.approval-popup .approval-node-head view text:last-child,.approval-popup .approval-node-head > text { font-size:24rpx; }
.approval-popup .approval-node-person view text:first-child { font-size:26rpx; font-weight:500; overflow-wrap:anywhere; }
.approval-popup .approval-node-person view text:last-child { font-size:23rpx; color:#6b7280; }
.approval-popup .tone-done .approval-node-person view text:last-child { color:#26704a; }
.approval-popup .tone-active .approval-node-person view text:last-child { color:#946200; }
.approval-popup .tone-reject .approval-node-person view text:last-child { color:#b93832; }
.approval-popup .approval-node-comment { display:grid; font-size:24rpx; white-space:pre-wrap; overflow-wrap:anywhere; }
.approval-popup .approval-record-card { background:#fff; padding:18rpx; border-radius:8rpx; }
.approval-popup .approval-record-card::before { display:none; }
.approval-popup .approval-record-card > view { flex-wrap:wrap; }
.approval-popup .approval-record-card > view text { font-size:26rpx; font-weight:500; overflow-wrap:anywhere; }
.approval-popup .approval-record-card > text { font-size:24rpx; white-space:pre-wrap; overflow-wrap:anywhere; }
.section-title { color:#0f172a; font-size:25rpx; font-weight:900; }
.approval-mold-repair-section { padding:14rpx; border:1rpx solid #fed7aa; border-radius:12rpx; background:#fffaf5; box-sizing:border-box; }
.approval-mold-repair-section-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.approval-mold-repair-section-head > text:last-child { color:#9a3412; font-size:20rpx; font-weight:800; }
.approval-mold-repair-section-list { display:grid; gap:12rpx; }
.approval-mold-repair-item { padding:14rpx; border:1rpx solid #fed7aa; border-radius:10rpx; background:#fff; display:grid; gap:14rpx; }
.approval-mold-repair-item-meta { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8rpx; }
.approval-mold-repair-item-meta view { min-width:0; padding:10rpx; border-radius:8rpx; background:#fff7ed; display:grid; gap:4rpx; }
.approval-mold-repair-item-meta text:first-child { color:#9a3412; font-size:19rpx; }
.approval-mold-repair-item-meta text:last-child { color:#431407; font-size:21rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.approval-mold-repair-item-actions { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.approval-mold-repair-action-block { min-width:0; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:9rpx; background:#f8fafc; display:grid; align-content:start; gap:8rpx; }
.approval-mold-repair-action-label { color:#475569; font-size:20rpx; font-weight:900; }
.approval-mold-repair-confirmed { min-height:66rpx; display:grid; align-content:center; gap:3rpx; }
.approval-mold-repair-confirmed text:first-child { color:#047857; font-size:24rpx; font-weight:900; }
.approval-mold-repair-confirmed text:last-child,.approval-mold-repair-association-status { color:#64748b; font-size:19rpx; line-height:1.35; word-break:break-word; }
.approval-mold-repair-quantity-editor { display:flex; align-items:center; gap:8rpx; }
.approval-mold-repair-quantity-editor input { flex:1; min-width:0; height:58rpx; padding:0 10rpx; border:1rpx solid #cbd5e1; border-radius:8rpx; background:#fff; color:#0f172a; font-size:22rpx; box-sizing:border-box; }
.approval-mold-repair-quantity-editor button { flex:0 0 auto; min-width:108rpx; height:58rpx; margin:0; padding:0 10rpx; border:0; border-radius:8rpx; background:#2563eb; color:#fff; font-size:19rpx; font-weight:900; }
.approval-mold-repair-quantity-editor button[disabled] { opacity:.55; }
.approval-mold-repair-association-options { display:grid; gap:8rpx; }
.approval-mold-repair-association-options button { width:100%; min-height:52rpx; margin:0; padding:8rpx 10rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#1d4ed8; font-size:19rpx; line-height:1.3; font-weight:900; text-align:left; word-break:break-word; }
.approval-mold-repair-association-options button[disabled] { opacity:.55; }
.approval-mold-repair-error { color:#b91c1c; font-size:18rpx; line-height:1.35; word-break:break-word; }
.approval-mold-repair-muted { color:#94a3b8; font-size:19rpx; }
.approval-empty { padding:18rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; color:#64748b; font-size:22rpx; line-height:1.45; }
.approval-record-list { display:grid; gap:12rpx; }
.approval-record-card { position:relative; padding:14rpx 16rpx 14rpx 24rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; display:grid; gap:6rpx; }
.approval-record-card::before { content:''; position:absolute; left:10rpx; top:18rpx; bottom:18rpx; width:4rpx; border-radius:999rpx; background:#2563eb; }
.approval-record-card > view { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.approval-record-card > view text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.approval-record-card > view text:last-child { color:#2563eb; font-size:20rpx; font-weight:900; }
.approval-record-card > text { color:#64748b; font-size:20rpx; line-height:1.4; word-break:break-word; }
.approval-timeline { display:grid; gap:0; padding:4rpx 0 0; }
.approval-node { position:relative; display:flex; align-items:flex-start; gap:14rpx; padding:0 0 18rpx; }
.approval-node:not(:last-child)::before { content:''; position:absolute; left:12rpx; top:22rpx; bottom:-2rpx; width:2rpx; background:#dbe4ef; }
.approval-node-dot { position:relative; z-index:1; flex:0 0 auto; width:24rpx; height:24rpx; margin-top:9rpx; border:4rpx solid #22c55e; border-radius:50%; background:#fff; box-sizing:border-box; }
.approval-node.tone-active .approval-node-dot { border-color:#2563eb; }
.approval-node.tone-waiting .approval-node-dot { border-color:#94a3b8; }
.approval-node.tone-reject .approval-node-dot { border-color:#ef4444; }
.approval-node-card { flex:1; min-width:0; padding-bottom:16rpx; border-bottom:1rpx solid #e2e8f0; }
.approval-node-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.approval-node-head view { min-width:0; display:grid; gap:3rpx; }
.approval-node-head view text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.approval-node-head view text:last-child,.approval-node-head > text { color:#64748b; font-size:21rpx; line-height:1.35; }
.approval-node-person { margin-top:12rpx; display:flex; align-items:center; gap:12rpx; }
.approval-avatar { flex:0 0 auto; width:46rpx; height:46rpx; border-radius:50%; background:#eaf2ff; color:#2563eb; font-size:20rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.approval-node-person view { flex:1; min-width:0; display:grid; gap:2rpx; }
.approval-node-person view text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.approval-node-person view text:last-child { color:#f97316; font-size:20rpx; }
.material-link { flex:0 0 auto; height:46rpx; min-height:46rpx; margin:0; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:9rpx; background:#eff6ff; display:flex; align-items:center; gap:6rpx; color:#2563eb; font-size:20rpx; font-weight:900; }
.approval-node-comment { margin-top:10rpx; padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; display:flex; gap:8rpx; color:#64748b; font-size:21rpx; line-height:1.45; }
.approval-node-comment text:first-child { color:#94a3b8; }
.approval-comment { min-height:120rpx; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; color:#0f172a; font-size:24rpx; line-height:1.45; box-sizing:border-box; }
.approval-date-picker { height:68rpx; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:23rpx; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.approval-date-picker.placeholder { color:#94a3b8; }
.approval-actions { flex:0 0 auto; padding-top:16rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.reject-btn,.approve-btn { height:72rpx; margin:0; border:0; border-radius:12rpx; color:#fff; font-size:27rpx; font-weight:900; }
.reject-btn { background:#ef4444; }
.approve-btn { background:#2f6f5f; }
.approval-material-popup { height:82vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; display:flex; flex-direction:column; overflow:hidden; }
.approval-material-body { flex:1; min-height:0; padding-top:18rpx; }
.approval-material-sections { display:grid; gap:16rpx; }
.approval-material-heading { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); border:1rpx solid #e5e7eb; border-radius:16rpx; overflow:hidden; background:#fff; }
.approval-material-heading > view { min-width:0; padding:20rpx 24rpx; border-right:1rpx solid #e5e7eb; display:grid; gap:8rpx; }
.approval-material-heading > view:last-child { border-right:0; }
.approval-material-heading text:first-child { color:#8a95a8; font-size:22rpx; }
.approval-material-heading text:last-child { color:#1f2937; font-size:26rpx; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-material-section { background:transparent; }
.approval-material-card-list { display:grid; gap:12rpx; }
.approval-material-card { padding:16rpx; border:1rpx solid #e2e8f0; border-radius:8rpx; background:#fff; display:grid; gap:14rpx; box-sizing:border-box; }
.approval-material-card:active { background:#f8fafc; }
.approval-material-card-head { display:flex; align-items:flex-start; gap:12rpx; }
.approval-material-card-index { flex:0 0 auto; min-width:34rpx; height:34rpx; border-radius:50%; background:#eff6ff; color:#2563eb; font-size:18rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.approval-material-card-heading { flex:1; min-width:0; display:grid; gap:5rpx; }
.approval-material-card-title { color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
.approval-material-card-code { color:#64748b; font-size:20rpx; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-material-card-status { flex:0 0 auto; max-width:150rpx; padding:5rpx 10rpx; border-radius:999rpx; background:#fff7e6; color:#b7791f; font-size:19rpx; line-height:1.3; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-material-card-footer { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:10rpx; padding-top:2rpx; }
.approval-material-card-edit { width:auto; min-width:144rpx; height:52rpx; min-height:52rpx; margin:0; padding:0 16rpx; border:0; border-radius:6rpx; background:#eff6ff; color:#2563eb; font-size:21rpx; font-weight:800; display:flex; align-items:center; justify-content:center; gap:6rpx; }
.approval-material-card-edit::after { border:0; }
.approval-material-card-drawing { width:auto; min-width:136rpx; height:52rpx; min-height:52rpx; margin:0; padding:0 16rpx; border-radius:6rpx; font-size:21rpx; font-weight:800; display:flex; align-items:center; justify-content:center; gap:6rpx; }
.approval-material-card-drawing.preview { border:1rpx solid #99f6e4; background:#f0fdfa; color:#0f766e; }
.approval-material-card-drawing.download { border:0; background:#0f766e; color:#fff; }
.approval-material-card-drawing::after { border:0; }
.approval-material-card-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.approval-material-card-field { min-width:0; min-height:72rpx; padding:10rpx 12rpx; border-radius:6rpx; background:#f8fafc; display:grid; align-content:start; gap:5rpx; box-sizing:border-box; }
.approval-material-card-field.wide { grid-column:1 / -1; }
.approval-material-card-field > text:first-child { color:#64748b; font-size:19rpx; line-height:1.25; }
.approval-material-card-field > text:last-child { color:#1e293b; font-size:22rpx; line-height:1.35; font-weight:800; overflow-wrap:anywhere; }
.approval-material-card-field .approval-idle-cell,.approval-material-card-field .approval-drawing-cell { justify-content:flex-start; }
.approval-material-pagination { display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:16rpx; }
.approval-material-pagination text { color:#8a95a8; font-size:22rpx; white-space:nowrap; }
.approval-material-footer { flex:0 0 auto; padding-top:16rpx; display:flex; justify-content:flex-end; }
.approval-material-close { width:auto; min-width:128rpx; height:64rpx; min-height:64rpx; margin:0; padding:0 28rpx; border:1rpx solid #dcdfe6; border-radius:8rpx; background:#fff; color:#606266; font-size:26rpx; }
.approval-drawing-cell { width:100%; min-width:0; display:flex; align-items:center; justify-content:center; gap:8rpx; flex-wrap:nowrap; overflow:hidden; }
.approval-drawing-status { color:#909399; font-size:24rpx; line-height:1.3; }
.approval-drawing-status.ready { color:#67c23a; font-weight:700; }
.approval-drawing-status.unavailable { color:#f56c6c; }
.approval-drawing-action { flex:0 0 auto; width:auto; min-height:0; height:auto; margin:0; padding:0; border:0; background:transparent; color:#409eff; font-size:24rpx; font-weight:500; }
.approval-drawing-action::after { border:0; }
.approval-action-cell { width:100%; min-width:0; display:flex; align-items:center; justify-content:center; overflow:hidden; }
.approval-action-link { flex:0 0 auto; width:auto; min-height:0; height:auto; margin:0; padding:0; border:0; background:transparent; color:#409eff; font-size:24rpx; font-weight:500; }
.approval-action-disabled { min-width:0; color:#c0c4cc !important; font-size:22rpx !important; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-item-edit-popup { height:72vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; display:flex; flex-direction:column; overflow:hidden; }
.approval-item-edit-body { flex:1; min-height:0; padding-top:18rpx; }
.approval-item-edit-context { padding:14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.approval-item-edit-context view { min-width:0; display:grid; gap:4rpx; }
.approval-item-edit-context text:first-child { color:#64748b; font-size:20rpx; }
.approval-item-edit-context text:last-child { color:#0f172a; font-size:22rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-item-edit-field { margin-top:14rpx; display:grid; gap:7rpx; }
.approval-item-edit-field > text { color:#334155; font-size:22rpx; font-weight:900; }
.approval-item-edit-field .required-label::after { content:' *'; color:#dc2626; }
.approval-item-edit-field input,.approval-item-edit-field textarea { width:100%; min-height:64rpx; padding:0 14rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#f8fafc; color:#0f172a; font-size:23rpx; line-height:1.45; box-sizing:border-box; }
.approval-item-edit-field textarea { min-height:128rpx; padding-top:12rpx; padding-bottom:12rpx; }
.approval-item-edit-actions { flex:0 0 auto; padding-top:16rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.approval-item-edit-actions button { height:70rpx; min-height:70rpx; margin:0; border-radius:12rpx; font-size:25rpx; font-weight:900; }
.approval-item-edit-cancel { border:1rpx solid #dbe4ef; background:#f8fafc; color:#334155; }
.approval-item-edit-save { border:0; background:#2563eb; color:#fff; }
.approval-item-edit-actions button[disabled] { opacity:.55; }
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
.design-import-popup { height:86vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; display:flex; flex-direction:column; overflow:hidden; }
.design-import-popup-head { flex:0 0 auto; display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.design-import-popup-head view { min-width:0; display:grid; gap:5rpx; }
.design-import-popup-head view text:last-child { color:#0f172a; font-size:30rpx; font-weight:900; }
.design-import-kicker { color:#2563eb; font-size:20rpx; font-weight:900; }
.design-import-popup-body { flex:1; min-height:0; padding-top:18rpx; }
.design-import-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10rpx; }
.design-import-stats view { min-width:0; padding:14rpx 10rpx; border:1rpx solid #dbeafe; border-radius:12rpx; background:#f8fbff; display:grid; gap:5rpx; text-align:center; }
.design-import-stats text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.design-import-stats text:last-child { color:#64748b; font-size:20rpx; }
.design-import-summary { margin-top:14rpx; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:grid; gap:5rpx; }
.design-import-summary text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; word-break:break-word; }
.design-import-summary text:last-child { color:#64748b; font-size:21rpx; line-height:1.4; word-break:break-word; }
.design-import-type-group { margin-top:14rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.design-import-type { min-height:96rpx; margin:0; padding:12rpx 8rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:grid; gap:5rpx; text-align:center; box-sizing:border-box; }
.design-import-type text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.design-import-type text:last-child { color:#64748b; font-size:19rpx; line-height:1.25; }
.design-import-type.active { border-color:#2563eb; background:#eff6ff; }
.design-import-type:disabled { opacity:.45; }
.design-import-type.active text:first-child { color:#1d4ed8; }
.design-import-delivery { margin-top:14rpx; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; }
.design-import-delivery-head { display:flex; align-items:center; gap:5rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.design-import-delivery-head text:last-child { color:#dc2626; }
.design-import-delivery-picker { min-height:70rpx; margin-top:10rpx; padding:0 14rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.design-import-delivery-value,.design-import-delivery-placeholder { min-width:0; font-size:24rpx; }
.design-import-delivery-value { color:#0f172a; font-weight:700; }
.design-import-delivery-placeholder { color:#94a3b8; }
.design-import-delivery-help { display:block; margin-top:8rpx; color:#64748b; font-size:20rpx; line-height:1.35; }
.design-import-flow-card { margin-top:14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; overflow:hidden; }
.design-import-flow-head { min-height:78rpx; padding:14rpx 16rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.design-import-flow-head view { min-width:0; display:grid; gap:4rpx; }
.design-import-flow-head view text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.design-import-flow-head view text:last-child { color:#64748b; font-size:20rpx; }
.design-import-node-list { padding:12rpx 16rpx 16rpx; display:grid; gap:12rpx; }
.design-import-node { padding:14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; display:grid; gap:10rpx; }
.design-import-node > view:first-child { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.design-import-node > view:first-child view { min-width:0; display:grid; gap:4rpx; }
.design-import-node > view:first-child view text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.design-import-node > view:first-child view text:last-child,.design-import-node > view:first-child > text { color:#64748b; font-size:20rpx; line-height:1.35; }
.design-import-picker { min-height:58rpx; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.design-import-picker text:first-child { flex:1; min-width:0; color:#1d4ed8; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.design-import-auto { color:#64748b; font-size:21rpx; line-height:1.4; }
.design-import-empty,.design-import-error { margin:14rpx 16rpx 16rpx; padding:16rpx; border-radius:10rpx; font-size:22rpx; line-height:1.45; }
.design-import-empty { border:1rpx dashed #cbd5e1; background:#f8fafc; color:#64748b; }
.design-import-error { border:1rpx solid #fecaca; background:#fff1f2; color:#b91c1c; }
.design-import-remark { width:100%; min-height:116rpx; margin-top:14rpx; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; color:#0f172a; font-size:24rpx; line-height:1.45; box-sizing:border-box; }
.design-import-footer { flex:0 0 auto; padding-top:16rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.design-import-footer button { height:72rpx; min-height:72rpx; margin:0; border:0; border-radius:12rpx; font-size:27rpx; font-weight:900; }
.design-import-footer button:first-child { background:#f1f5f9; color:#334155; }
.design-import-footer button:last-child { background:#2563eb; color:#fff; }
.design-import-footer button[disabled] { background:#cbd5e1; color:#f8fafc; }
</style>
