<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">{{ pageTitle }}</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
      <agent-notification-bell role-resident="warehouse_user" />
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

    <!-- 快捷入口：与 ERP 仓储角色工作台的能力位对齐（零件库存 / 零件状态 / 齐套 / 入库分配 / 委外发货） -->
    <scroll-view v-if="quickLinks.length" class="quick-links" scroll-x :show-scrollbar="false">
      <view
        v-for="link in quickLinks"
        :key="link.path"
        class="quick-link"
        @click="openQuickLink(link)"
      >
        <uni-icons :type="link.icon" size="15" color="#2f7df6" />
        <text>{{ link.label }}</text>
      </view>
    </scroll-view>

    <scroll-view class="content-scroll" scroll-y :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="content-inner">
        <view v-if="currentMode === 'todo'" class="todo-page">
          <view class="page-title-row">
            <text class="view-title">仓库人员待办事项</text>
            <button class="small-btn app-refresh-button" :disabled="todoLoading" @click="loadTodoPage">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>

          <view class="summary-card">
            <view>
              <text>待处理</text>
              <text>{{ todoSummary.pending }}</text>
            </view>
            <view>
              <text>处理中</text>
              <text>{{ todoSummary.inProgress }}</text>
            </view>
            <view>
              <text>外部等待</text>
              <text>{{ todoSummary.waitingExternal }}</text>
            </view>
          </view>

          <view v-if="roleQueueError" class="state-card error">{{ roleQueueError }}</view>
          <view v-else-if="roleQueueLoading && !todoVisibleTasks.length" class="state-card">正在读取待办...</view>
          <view v-else-if="!todoVisibleTasks.length" class="state-card">暂无待办任务</view>

          <view v-else class="task-list">
            <view v-if="warehouseOperationalTasks.length || warehouseMaterialHandoffTasks.length" class="task-group-card warehouse-group">
              <view class="task-group-head" @click="toggleWarehousePrimaryGroup">
                <view class="task-group-heading">
                  <view class="task-group-icon warehouse-icon">
                    <uni-icons type="home" size="18" color="#1d4ed8" />
                  </view>
                  <view>
                    <text class="task-group-title">仓库待处理</text>
                    <text class="task-group-subtitle">{{ warehousePrimaryTaskCount }} 项仓库任务，点击卡片查看详情</text>
                  </view>
                </view>
                <uni-icons :type="warehousePrimaryOpen ? 'up' : 'down'" size="16" color="#1d4ed8" />
              </view>
              <view v-if="warehousePrimaryOpen && warehouseOperationalTasks.length" class="compact-task-list">
                <button v-for="task in warehouseOperationalTasks" :key="taskKey(task)" class="compact-task-card" @click="openWarehouseTask(task)">
                  <view class="compact-task-head">
                    <view class="tag-row">
                      <text :class="['tag', warehouseTaskStatusTone(task)]">{{ warehouseTaskStatusLabel(task) }}</text>
                      <text :class="['tag', isWarehouseSupplierReturnTask(task) ? 'warn' : 'blue']">{{ warehouseTaskBadge(task) }}</text>
                    </view>
                    <text class="task-time">{{ formatTime(task.updated_at || task.updatedAt || task.created_at || task.createdAt) }}</text>
                  </view>
                  <text class="compact-task-eyebrow">{{ warehouseTaskActionKind(task) === 'processorInbound' ? '加工商成品' : '仓库待处理' }}</text>
                  <text class="compact-task-title">{{ warehouseTaskTitle(task) }}</text>
                  <template v-if="isWarehouseSupplierReturnTask(task)">
                    <text class="compact-task-summary">{{ warehouseSupplierReturnSummary(task) }}</text>
                    <view class="compact-task-meta inbound-meta inbound-detail-meta">
                      <view v-for="meta in warehouseSupplierReturnMeta(task)" :key="meta.label">
                        <text>{{ meta.label }}</text>
                        <text>{{ meta.value }}</text>
                      </view>
                    </view>
                  </template>
                  <template v-else-if="warehouseTaskActionKind(task) === 'processorInbound'">
                    <text class="compact-task-summary">{{ processorInboundSummary(task) }}</text>
                    <view class="compact-task-meta inbound-meta inbound-detail-meta processor-inbound-primary-meta">
                      <view v-for="meta in processorInboundPrimaryMeta(task)" :key="meta.label">
                        <text>{{ meta.label }}</text>
                        <text>{{ meta.value }}</text>
                      </view>
                    </view>
                    <view class="compact-task-meta inbound-meta inbound-detail-meta processor-inbound-facts-meta">
                      <view v-for="meta in processorInboundFacts(task)" :key="meta.label">
                        <text>{{ meta.label }}</text>
                        <text>{{ meta.value }}</text>
                      </view>
                    </view>
                  </template>
                  <template v-else>
                    <text class="compact-task-summary">{{ warehouseInboundSummary(task) }}</text>
                    <view class="compact-task-meta inbound-meta inbound-detail-meta">
                      <view v-for="meta in warehouseInboundCardMeta(task)" :key="meta.label">
                        <text>{{ meta.label }}</text>
                        <text>{{ meta.value }}</text>
                      </view>
                    </view>
                  </template>
                  <view class="compact-task-foot">
                    <text>{{ warehouseTaskDetails(task).length }} 条{{ isWarehouseSupplierReturnTask(task) ? '待退' : (warehouseTaskActionKind(task) === 'processorInbound' ? '待入库' : '') }}明细</text>
                    <view><text>{{ isWarehouseSupplierReturnTask(task) ? '办理退货' : '明细 / 办理' }}</text><uni-icons type="right" size="15" color="#64748b" /></view>
                  </view>
                </button>
              </view>
              <view v-if="warehousePrimaryOpen && warehouseMaterialHandoffTasks.length" class="warehouse-handoff-list">

                <view v-for="task in warehouseMaterialHandoffTasks" :key="`handoff-${taskKey(task)}`" class="warehouse-handoff-stack">
              <view class="task-group-card handoff-card">
                <view class="handoff-card-head" @click="toggleWarehouseHandoffSection(task, 'preview')">
                  <view>
                    <view class="tag-row">
                      <text class="tag warn">备料预告 {{ warehouseHandoffPreviewItems(task).length }}</text>
                      <text class="tag danger">当前白班 {{ warehouseHandoffNoticeCount(task, 'day_shift_current') }}</text>
                      <text class="tag warn">夜班提前 {{ warehouseHandoffNoticeCount(task, 'night_shift') }}</text>
                      <text class="tag">次日白班 {{ warehouseHandoffNoticeCount(task, 'next_day_shift') }}</text>
                    </view>
                    <text class="handoff-card-title">班次备料待办</text>
                    <text class="handoff-card-summary">查看当前白班、夜班和次日白班的备料需求。</text>
                  </view>
                  <uni-icons :type="warehouseHandoffSectionOpen(task, 'preview') ? 'up' : 'down'" size="17" color="#2563eb" />
                </view>
                <view v-if="warehouseHandoffSectionOpen(task, 'preview')" class="handoff-card-body">
                  <view class="handoff-section-heading">
                    <text>备料需求明细</text>
                    <text>与物料人员待办同步</text>
                  </view>
                  <view v-if="!warehouseHandoffPreviewGroups(task).length" class="handoff-empty">当前没有班次备料预告</view>
                  <view v-for="group in warehouseHandoffPreviewGroups(task)" :key="group.key" class="handoff-detail-row">
                    <view class="handoff-detail-head">
                      <text>{{ group.label }}</text>
                      <text>优先级 {{ group.priority }}</text>
                    </view>
                    <view class="handoff-detail-grid">
                      <view><text>模具数量</text><text class="strong">{{ group.moldCount }} 个</text></view>
                      <view><text>交期</text><text class="strong">{{ formatHandoffTime(group.dueTime) }}</text></view>
                      <view class="wide"><text>APS 加工时间</text><text class="strong">{{ formatHandoffRange(group.scheduleStart, group.scheduleEnd) }}</text></view>
                      <view class="wide"><text>所需物料</text><text class="strong">{{ group.materialCount }} 项</text></view>
                    </view>
                  </view>
                </view>
              </view>

              <view class="task-group-card handoff-card">
                <view class="handoff-card-head" @click="toggleWarehouseHandoffSection(task, 'confirmation')">
                  <view>
                    <view class="tag-row"><text class="tag warn">待确认 {{ warehouseHandoffPendingCount(task) }}</text></view>
                    <text class="handoff-card-title">二次确认管理</text>
                    <text class="handoff-card-summary">处理物料领料二次确认，以及委外零件发货给供应商确认。</text>
                  </view>
                  <uni-icons :type="warehouseHandoffSectionOpen(task, 'confirmation') ? 'up' : 'down'" size="17" color="#2563eb" />
                </view>
                <view v-if="warehouseHandoffSectionOpen(task, 'confirmation')" class="handoff-card-body">
                  <view class="handoff-section-heading">
                    <text>按待办类别确认</text>
                    <text>备料、委外发货和成品入库在此二次确认</text>
                  </view>
                  <view class="handoff-category-list">
                    <view v-for="category in warehouseHandoffCategories(task)" :key="category.key" class="handoff-category">
                      <view class="handoff-category-head" @click="toggleWarehouseHandoffCategory(task, category.key)">
                        <view>
                          <text>{{ category.label }}</text>
                          <text>{{ category.summary }}</text>
                        </view>
                        <uni-icons :type="warehouseHandoffCategoryOpen(task, category.key) ? 'up' : 'down'" size="16" color="#2563eb" />
                      </view>
                      <view v-if="warehouseHandoffCategoryOpen(task, category.key)" class="handoff-category-body">
                        <view v-if="!category.items.length" class="handoff-empty">当前暂无{{ category.label }}待办</view>
                        <view v-else-if="category.key === 'material'" class="handoff-preparation-tree">
                          <view class="handoff-selection-toolbar handoff-selection-bar">
                            <text>已选择 {{ warehouseHandoffSelectedRecordCount(category.key, category.items) }} / {{ category.items.length }} 项</text>
                            <button class="task-action secondary" :disabled="warehouseHandoffSubmitting" @click="toggleWarehouseHandoffRecords(category.key, category.items)">
                              {{ warehouseHandoffRecordsSelected(category.key, category.items) ? '取消全选' : '全选' }}
                            </button>
                          </view>
                          <view class="preparation-shift-list">
                            <view v-for="(shift, shiftIndex) in warehouseHandoffPreparationGroups(task)" :key="shift.key" class="preparation-shift-group">
                              <view class="preparation-shift-head">
                                <checkbox :checked="warehouseHandoffRecordsSelected(category.key, shift.records)" :disabled="warehouseHandoffSubmitting || !shift.records.length" color="#2563eb" @click.stop="toggleWarehouseHandoffRecords(category.key, shift.records)" />
                                <view class="preparation-shift-toggle" @click.stop="toggleWarehouseHandoffTreeNode(task, shift.key, shiftIndex === 0)">
                                  <view>
                                    <text class="preparation-shift-label">班次</text>
                                    <text class="preparation-shift-value">{{ shift.label }}</text>
                                    <text v-if="shift.urgent" class="preparation-shift-urgent">紧急领料</text>
                                    <text class="preparation-shift-summary">{{ shift.projects.length }} 个项目，{{ shift.moldCount }} 个模具，{{ shift.records.length }} 项待办</text>
                                  </view>
                                  <uni-icons :type="warehouseHandoffTreeNodeOpen(task, shift.key, shiftIndex === 0) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                </view>
                              </view>
                              <view v-if="warehouseHandoffTreeNodeOpen(task, shift.key, shiftIndex === 0)" class="preparation-project-list">
                                <view v-for="(project, projectIndex) in shift.projects" :key="project.key" class="preparation-project-group">
                                  <view class="preparation-group-head">
                                    <checkbox :checked="warehouseHandoffRecordsSelected(category.key, project.records)" :disabled="warehouseHandoffSubmitting || !project.records.length" color="#2563eb" @click.stop="toggleWarehouseHandoffRecords(category.key, project.records)" />
                                    <view class="preparation-group-toggle" @click.stop="toggleWarehouseHandoffTreeNode(task, project.key, projectIndex === 0)">
                                      <view><text class="preparation-group-label">项目号</text><text class="preparation-group-value">{{ project.projectNo }}</text></view>
                                      <text>{{ project.molds.length }} 个模具，{{ project.records.length }} 项待办</text>
                                      <uni-icons :type="warehouseHandoffTreeNodeOpen(task, project.key, projectIndex === 0) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                    </view>
                                  </view>
                                  <view v-if="warehouseHandoffTreeNodeOpen(task, project.key, projectIndex === 0)" class="preparation-mold-list">
                                    <view v-for="(mold, moldIndex) in project.molds" :key="mold.key" class="preparation-mold-group">
                                      <view class="preparation-group-head mold-head">
                                        <checkbox :checked="warehouseHandoffRecordsSelected(category.key, mold.records)" :disabled="warehouseHandoffSubmitting || !mold.records.length" color="#2563eb" @click.stop="toggleWarehouseHandoffRecords(category.key, mold.records)" />
                                        <view class="preparation-group-toggle" @click.stop="toggleWarehouseHandoffTreeNode(task, mold.key, moldIndex === 0)">
                                          <view><text class="preparation-group-label">模具号</text><text class="preparation-group-value">{{ mold.moldNo }}</text></view>
                                          <text>{{ mold.records.length }} 项待办</text>
                                          <uni-icons :type="warehouseHandoffTreeNodeOpen(task, mold.key, moldIndex === 0) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                        </view>
                                      </view>
                                      <view v-if="warehouseHandoffTreeNodeOpen(task, mold.key, moldIndex === 0)" class="preparation-item-list">
                                        <view v-for="(part, partIndex) in mold.parts" :key="part.key" class="preparation-part-group">
                                          <view class="preparation-group-head part-head">
                                            <checkbox :checked="warehouseHandoffRecordsSelected(category.key, part.records)" :disabled="warehouseHandoffSubmitting || !part.records.length" color="#2563eb" @click.stop="toggleWarehouseHandoffRecords(category.key, part.records)" />
                                            <view class="preparation-group-toggle" @click.stop="toggleWarehouseHandoffTreeNode(task, part.key, partIndex === 0)">
                                              <view><text class="preparation-group-label">零件号</text><text class="preparation-group-value">{{ part.label }}</text></view>
                                              <text>{{ part.records.length }} 项待办</text>
                                              <uni-icons :type="warehouseHandoffTreeNodeOpen(task, part.key, partIndex === 0) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                            </view>
                                          </view>
                                          <view v-if="warehouseHandoffTreeNodeOpen(task, part.key, partIndex === 0)" class="preparation-part-item-list">
                                            <view v-for="item in part.records" :key="warehouseHandoffItemKey(category.key, item)" class="task-material-row">
                                              <checkbox :checked="warehouseHandoffItemSelected(category.key, item)" :disabled="warehouseHandoffSubmitting" class="task-checkbox" color="#2563eb" @click.stop="toggleWarehouseHandoffItem(category.key, item)" />
                                              <view class="task-material-main">
                                                <view class="task-material-table">
                                                  <view><text>优先级</text><text>{{ warehouseHandoffPriority(item) }}</text></view>
                                                  <view><text>交期</text><text>{{ formatHandoffTime(warehouseHandoffDueTime(item)) }}</text></view>
                                                  <view><text>APS加工时间</text><text>{{ formatHandoffRange(warehouseHandoffScheduleStart(item), warehouseHandoffScheduleEnd(item)) }}</text></view>
                                                  <view><text>物料人员</text><text>{{ firstText(item.materialHandlerName, item.material_handler_name, '-') }}</text></view>
                                                  <view><text>委外绑定</text><text>{{ warehouseHandoffOutsourceText(item) }}</text></view>
                                                  <view class="task-material-link-row" @click.stop="openWarehouseHandoffMaterialDetails(item)"><text>物料明细</text><text :class="warehouseHandoffMaterialLines(item).length ? 'task-material-link' : ''">共 {{ warehouseHandoffMaterialLines(item).length }} 项，点击查看</text></view>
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
                        </view>
                        <template v-else>
                          <button v-for="item in category.items" :key="warehouseHandoffItemKey(category.key, item)" :class="['handoff-select-row', { selected: warehouseHandoffItemSelected(category.key, item) }]" @click="toggleWarehouseHandoffItem(category.key, item)">
                            <uni-icons :type="warehouseHandoffItemSelected(category.key, item) ? 'checkbox-filled' : 'circle'" size="19" :color="warehouseHandoffItemSelected(category.key, item) ? '#2563eb' : '#94a3b8'" />
                            <view>
                              <text>{{ warehouseHandoffItemTitle(category.key, item) }}</text>
                              <text>{{ warehouseHandoffItemSummary(category.key, item) }}</text>
                            </view>
                          </button>
                        </template>
                      </view>
                    </view>
                  </view>
                  <view class="handoff-action-footer">
                    <text>已选择 {{ warehouseHandoffSelectedCount }} 项待办</text>
                    <view>
              <button class="small-btn app-refresh-button" :disabled="warehouseHandoffSubmitting" @click="loadTodoPage">
                        <uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text>
                      </button>
                      <button class="handoff-process-btn" :disabled="!warehouseHandoffSelectedCount || warehouseHandoffSubmitting" @click="submitWarehouseHandoffTasks">
                        {{ warehouseHandoffSubmitting ? '处理中' : '处理' }}
                      </button>
                    </view>
                  </view>
                </view>
              </view>

              <view class="task-group-card handoff-card">
                <view class="handoff-card-head" @click="toggleWarehouseHandoffSection(task, 'history')">
                  <view>
                    <view class="tag-row"><text class="tag">处理记录 {{ warehouseHandoffHistoryRows(task).length }}</text></view>
                    <text class="handoff-card-title">历史操作记录</text>
                    <text class="handoff-card-summary">按日期查看仓储人员执行过的领料与成品入库操作。</text>
                  </view>
                  <uni-icons :type="warehouseHandoffSectionOpen(task, 'history') ? 'up' : 'down'" size="17" color="#2563eb" />
                </view>
                <view v-if="warehouseHandoffSectionOpen(task, 'history')" class="handoff-card-body">
                  <view class="handoff-section-heading">
                    <text>按日期查看处理记录</text>
                    <text>展开后查看执行事项、处理人和处理时间</text>
                  </view>
                  <view v-if="!warehouseHandoffHistoryGroups(task).length" class="handoff-empty">暂无历史操作记录</view>
                  <view v-for="(group, groupIndex) in warehouseHandoffHistoryGroups(task)" :key="group.date" class="handoff-history-group">
                    <view class="handoff-category-head" @click="toggleWarehouseHandoffHistory(task, group.date, groupIndex)">
                      <view><text>{{ group.date }}</text><text>{{ group.rows.length }} 条处理记录</text></view>
                      <uni-icons :type="warehouseHandoffHistoryOpen(task, group.date, groupIndex) ? 'up' : 'down'" size="16" color="#2563eb" />
                    </view>
                    <view v-if="warehouseHandoffHistoryOpen(task, group.date, groupIndex)" class="handoff-category-body">
                      <view v-for="row in group.rows" :key="row.key" class="handoff-history-row">
                        <view><text>{{ row.action }}</text><text class="status-pill">{{ row.result }}</text></view>
                        <text>{{ row.title }}</text>
                        <text>{{ row.handler }} · {{ formatHandoffTime(row.handledAt) }}</text>
                      </view>
                    </view>
                  </view>
                </view>
              </view>
                </view>
              </view>
            </view>

            <view v-if="warehouseReconcileTasks.length" class="task-group-card">
              <view class="task-group-head" @click="toggleWarehouseReconcileGroup">
                <view>
                  <text class="task-group-title">对账待处理</text>
                  <text class="task-group-subtitle">{{ warehouseReconcileTasks.length }} 项对账任务，展开后处理</text>
                </view>
                <uni-icons :type="warehouseReconcileOpen ? 'up' : 'down'" size="16" color="#334155" />
              </view>
              <view v-if="warehouseReconcileOpen" class="reconcile-task-list">
                <view v-for="task in warehouseReconcileTasks" :key="taskKey(task)" class="reconcile-task-card">
                  <view class="reconcile-task-head">
                    <view>
                      <text class="reconcile-task-eyebrow">{{ reconcileBusinessTitle(task) }}</text>
                      <text class="reconcile-task-title">{{ reconcileTaskTitle(task) }}</text>
                    </view>
                    <view class="reconcile-task-head-actions">
                      <text class="status-pill warn">待处理</text>
                      <text class="status-pill">{{ reconcileStepName(task) }}</text>
                      <button class="reconcile-compact-btn" :disabled="reconcileTaskLoading(task)" @click="openReconcilePreview(task)">
                        <uni-icons type="eye" size="15" color="#1d4ed8" />
                        <text>{{ reconcileTaskLoading(task) ? '读取中' : '预览' }}</text>
                      </button>
                    </view>
                  </view>
                  <text class="reconcile-task-summary">{{ task.subtitle || task.summary || '请核对对账明细后完成当前节点确认。' }}</text>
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
                      <text>仓库仅查看入库和退货流水</text>
                    </view>
                    <view>
                      <text>数据来源</text>
                      <text>实时业务数据</text>
                    </view>
                  </view>
                  <view v-if="reconcileTaskError(task)" class="reconcile-task-message error">{{ reconcileTaskError(task) }}</view>
                  <view v-else-if="reconcileTaskLoading(task)" class="reconcile-task-message">正在读取仓库对账明细...</view>
                  <view v-else-if="reconcileTaskDetail(task)" class="reconcile-review-summary">
                    <view class="reconcile-review-summary-head">
                      <text>仓库仅查看入库和退货流水</text>
                      <text>{{ reconcileReviewGroups(task).length }} 张单 / {{ reconcileDetailRows(task).length }} 条</text>
                    </view>
                    <view v-for="group in reconcileReviewGroups(task)" :key="group.key" class="reconcile-review-group">
                      <text>{{ group.documentType }} {{ group.documentNo }}</text>
                      <text>{{ reconcileGroupItemSummary(task, group.rows) }}</text>
                      <text>{{ group.rows.length }} 条 / {{ reconcileGroupQuantitySummary(group.rows) }} / {{ reconcileGroupPendingCount(task, group) ? `待复核 ${reconcileGroupPendingCount(task, group)} 条` : '已复核' }}</text>
                    </view>
                    <view v-if="!reconcileDetailRows(task).length" class="reconcile-task-message">当前对账单没有仓库需确认的入库/退货流水。</view>
                  </view>
                  <view class="reconcile-task-actions">
                    <button class="primary-action" :disabled="reconcileTaskSubmitting(task) || reconcileTaskLoading(task)" @click="handleReconcilePrimaryAction(task)">
                      <uni-icons type="checkbox" size="15" color="#fff" />
                      <text>{{ reconcileTaskReviewed(task) ? '通过' : '复核并审批' }}</text>
                    </button>
                    <button class="reconcile-reject-btn" :disabled="reconcileTaskSubmitting(task) || reconcileTaskLoading(task)" @click="openReconcileReject(task)">
                      <uni-icons type="closeempty" size="15" color="#b91c1c" />
                      <text>整单退回</text>
                    </button>
                  </view>
                </view>
              </view>
            </view>

            <view v-if="warehouseOutsourceSupplyTasks.length" class="task-group-card">
              <view class="task-group-head" @click="toggleWarehouseOutsourceGroup">
                <view class="task-group-heading">
                  <view class="task-group-icon">
                    <uni-icons type="paperplane" size="18" color="#0f766e" />
                  </view>
                  <view>
                    <text class="task-group-title">委外供料发货</text>
                    <text class="task-group-subtitle">{{ warehouseOutsourceGroupHint() }}</text>
                  </view>
                </view>
                <view class="task-group-toggle">
                  <text>{{ warehouseOutsourceSupplyTasks.length }}</text>
                  <uni-icons :type="warehouseOutsourceOpen ? 'up' : 'down'" size="16" color="#0f766e" />
                </view>
              </view>
              <view v-if="warehouseOutsourceOpen" class="outsource-source-list">
                <view v-for="group in warehouseOutsourceSupplyGroups" :key="group.key" class="outsource-source-group">
                  <view class="outsource-source-head" @click="toggleWarehouseOutsourceSourceGroup(group.key)">
                    <view>
                      <text>{{ group.label }}</text>
                      <text>{{ group.tasks.length }} 项，展开后确认处理</text>
                    </view>
                    <uni-icons :type="warehouseOutsourceSourceGroupOpen(group.key) ? 'up' : 'down'" size="16" color="#0f766e" />
                  </view>
                  <view v-if="warehouseOutsourceSourceGroupOpen(group.key)" class="compact-task-list outsource-list">
                    <button v-for="task in group.tasks" :key="taskKey(task)" class="compact-task-card outsource-card" @click="openWarehouseTaskDetail(task)">
                      <view class="compact-task-head">
                        <view class="tag-row">
                          <text :class="['tag', warehouseTaskStatusTone(task)]">{{ warehouseTaskStatusLabel(task) }}</text>
                          <text class="tag blue">{{ isOperationPrepTask(task) ? '备料通知' : warehouseTaskBadge(task) }}</text>
                        </view>
                        <text class="task-time">{{ formatTime(task.updated_at || task.updatedAt || task.created_at || task.createdAt) }}</text>
                      </view>
                      <text class="compact-task-title">{{ warehouseTaskTitle(task) }}</text>
                      <view class="compact-task-meta">
                        <view v-for="meta in warehouseCompactMeta(task)" :key="meta.label">
                          <text>{{ meta.label }}</text>
                          <text>{{ meta.value }}</text>
                        </view>
                      </view>
                      <view class="compact-task-foot">
                        <text>{{ warehouseTaskDetails(task).length }} 条{{ isOperationPrepTask(task) ? '待备料' : '待发货' }}明细</text>
                        <view><text>查看详情</text><uni-icons type="right" size="15" color="#0f766e" /></view>
                      </view>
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
            <button class="query-btn" :disabled="orderTraceLoading" @click="applyOrderTraceQuery">查询</button>
          </view>

          <view class="order-panel">
            <view class="order-panel-head">
              <view>
                <text class="panel-title">订单流程追踪</text>
                <text class="panel-subtitle">按模号、申请号、订单号关联</text>
              </view>
              <view class="filters">
                <picker :range="orderTraceViewOptions" range-key="label" :value="orderTraceViewIndex" @change="changeOrderTraceView">
                  <view class="picker-value">{{ orderTraceViewOptions[orderTraceViewIndex]?.label || '全部订单' }}</view>
                </picker>
                <picker :range="orderTraceShipmentOptions" range-key="label" :value="orderTraceShipmentIndex" @change="changeOrderTraceShipment">
                  <view class="picker-value">{{ orderTraceShipmentOptions[orderTraceShipmentIndex]?.label || '全部' }}</view>
                </picker>
                <button class="icon-refresh app-refresh-button" :disabled="orderTraceLoading" @click="refreshOrderCenter">
                  <uni-icons type="refreshempty" size="15" color="#334155" />
                  <text>刷新</text>
                </button>
              </view>
            </view>

            <view class="order-stats">
              <view v-for="stat in orderTraceStats" :key="stat.label">
                <text>{{ stat.label }}</text>
                <text>{{ stat.value }}</text>
              </view>
            </view>

            <view v-if="orderTraceError" class="state-card error">{{ orderTraceError }}</view>
            <view v-else-if="orderTraceLoading && !orderTraceRows.length" class="state-card">正在加载订单中心...</view>
            <view v-else-if="!orderTraceRows.length" class="state-card">{{ orderTraceQuery ? '未找到匹配订单' : '暂无订单记录' }}</view>
            <view v-else class="trace-list">
              <view v-for="group in orderTraceGroups" :key="group.key" class="trace-group">
                <view class="trace-group-head" @click="toggleTraceGroup(group.key)">
                  <text>{{ group.label }}</text>
                  <text>{{ group.items.length }} 条流程</text>
                </view>
                <view v-if="expandedTraceGroupKey === group.key" class="trace-group-content">
                  <view v-for="party in group.partyGroups" :key="party.key" class="trace-party">
                    <view class="trace-party-head">
                      <text>供应商：{{ party.label }}</text>
                      <text>{{ party.items.length }} 条流程</text>
                    </view>
                    <view v-for="trace in party.items" :key="traceKey(trace)" :class="['trace-row', selectedTraceKey === traceKey(trace) ? 'active' : '']" @click="selectTrace(trace)">
                      <view class="trace-row-main">
                        <view class="trace-web-row">
                          <view class="trace-web-doc">
                            <text>{{ traceTitle(trace) }}</text>
                            <text>{{ traceOrderType(trace) }}</text>
                          </view>
                          <view class="trace-web-status">
                            <text>{{ traceStatusLabel(trace) }}</text>
                            <text>{{ traceStatusLabel(trace) }}</text>
                            <text :class="['status-pill', traceStatusTone(trace)]">{{ traceStatusLabel(trace) }}</text>
                          </view>
                          <view class="trace-web-action">
                            <text>{{ traceAction(trace) }}</text>
                          </view>
                          <text class="trace-web-time">{{ traceTime(trace) }}</text>
                        </view>
                        <view v-if="selectedTraceKey === traceKey(trace)" class="trace-detail-panel">
                          <view class="trace-detail-head">
                            <text>订单详情</text>
                            <text>{{ traceTitle(trace) }}</text>
                          </view>
                          <view class="trace-detail-section">
                            <text class="trace-detail-section-title">业务信息</text>
                            <view class="trace-detail-fields">
                              <view v-for="item in traceDetailItems(trace)" :key="item.key">
                                <text>{{ item.label }}</text>
                                <text>{{ item.value }}</text>
                              </view>
                            </view>
                          </view>
                          <view class="trace-detail-section supplier-detail-section">
                            <text class="trace-detail-section-title">供应商信息</text>
                            <view class="trace-detail-fields">
                              <view v-for="item in traceSupplierItems(trace)" :key="item.key">
                                <text>{{ item.label }}</text>
                                <text>{{ item.value }}</text>
                              </view>
                            </view>
                          </view>
                          <view v-if="traceTimeline(trace).length" class="trace-timeline">
                            <view v-for="event in traceTimeline(trace)" :key="event.id" class="trace-timeline-row">
                              <text>{{ event.label }}</text>
                              <text>{{ event.actionText }}</text>
                              <text>{{ event.time }}</text>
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

        <view v-else class="chat-page">
          <view v-if="!messages.length && !loading" class="new-chat-home">
            <view class="new-chat-title-wrap">
              <text class="new-chat-title">有什么我能帮你的吗？</text>
              <text class="new-chat-subtitle">AI 可能会犯错，请核实重要信息。</text>
            </view>
            <view class="new-chat-suggestions">
              <view v-for="section in newChatSections" :key="section.title" class="new-chat-section">
                <text class="new-chat-section-title">{{ section.title }}</text>
                <view class="new-chat-suggestion-list">
                  <button v-for="item in section.items" :key="item" class="new-chat-suggestion" @click="sendSuggestion(item)">{{ item }}</button>
                </view>
              </view>
            </view>
            <view class="composer-card">
              <button class="composer-chip-button" @click="openInventoryQuery">
                <text class="composer-chip">库存查询</text>
              </button>
              <textarea v-model="inputText" class="home-input" auto-height maxlength="-1" :show-confirm-bar="false" placeholder="可查询库存、到货状态或收货异常信息..." />
              <button class="round-send" :disabled="sending || !inputText.trim()" @click="sendMessage">
                <uni-icons type="arrow-up" size="20" color="#fff" />
              </button>
            </view>
          </view>

          <view v-if="loading && !messages.length" class="state-card">加载会话中...</view>

          <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
            <view class="avatar"><text>{{ message.role === 'user' ? '我' : 'AI' }}</text></view>
            <view class="bubble-wrap">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '仓库人员' : '仓库助手' }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
              </view>
              <view v-if="message.content" class="bubble">
                <text class="message-content">{{ message.content }}</text>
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
              <view v-if="message.uiActions.length" class="ui-action-list">
                <view v-for="(action, actionIndex) in message.uiActions" :key="action.id || `action-${actionIndex}`" class="ui-action-chip" @click="handleUiAction(action)">
                  <text>{{ uiActionLabel(action) }}</text>
                  <text v-if="uiActionDescription(action)">{{ uiActionDescription(action) }}</text>
                </view>
              </view>
              <view v-if="message.interaction" class="interaction-card">
                <text class="interaction-title">{{ interactionTitle(message.interaction) }}</text>
                <text v-if="interactionMessage(message.interaction)" class="interaction-message">{{ interactionMessage(message.interaction) }}</text>
                <view v-if="interactionOptions(message.interaction).length" class="interaction-options">
                  <button v-for="(option, optionIndex) in interactionOptions(message.interaction)" :key="`${option.value}-${optionIndex}`" class="interaction-option" @click="submitInteraction(message.interaction, option)">
                    {{ option.label }}
                  </button>
                </view>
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
        <textarea v-model="inputText" class="message-input" auto-height :adjust-position="true" maxlength="-1" :show-confirm-bar="false" confirm-type="send" placeholder="输入仓库人员相关问题..." placeholder-class="message-input-placeholder" />
      </view>
      <button class="send-btn" :disabled="sending || !inputText.trim()" @click="sendMessage">{{ sending ? '发送中' : '发送' }}</button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">仓库人员</text>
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
        <scroll-view class="drawer-section" scroll-y :scroll-with-animation="true" enhanced :show-scrollbar="true">
          <view class="drawer-section-title">
            <uni-icons type="chatbubble" size="17" color="#64748b" />
            <text>历史记录</text>
          </view>
          <view v-if="!visibleLocalSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-label">{{ group.label }}</text>
            <view v-for="item in group.sessions" :key="item.sessionId" :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'" @click="openHistorySession(item)">
              <view class="session-item-main">
                <text class="session-title">{{ item.title || '仓库人员对话' }}</text>
                <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
              </view>
              <button class="session-delete" @click.stop="deleteHistorySession(item)">
                <uni-icons type="trash" size="16" color="#94a3b8" />
              </button>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="warehouseHandoffMaterialPopup" type="center" background-color="#ffffff">
      <view class="warehouse-material-detail material-detail-dialog">
        <view class="material-detail-head">
          <view>
            <text class="material-detail-eyebrow">模具物料明细</text>
            <text class="material-detail-title">{{ warehouseHandoffMaterialDialogTitle }}</text>
            <text class="material-detail-subtitle">共 {{ warehouseHandoffMaterialRows.length }} 项物料，以下数据来自排产 Agent 上传的核算清单。</text>
          </view>
          <button class="dialog-close-btn" @click="closeWarehouseHandoffMaterialDetails">
            <uni-icons type="closeempty" size="18" color="#64748b" />
          </button>
        </view>
        <scroll-view class="material-detail-body" scroll-y>
          <view v-if="!warehouseHandoffMaterialRows.length" class="material-detail-empty">当前记录未返回物料明细。</view>
          <view v-else class="material-mold-groups">
            <view v-for="group in warehouseHandoffMaterialMoldGroups" :key="group.key" class="material-mold-group">
              <view class="material-mold-parent" @click="toggleWarehouseHandoffMaterialMold(group.key)">
                <view class="material-mold-identity"><text>模具号</text><text class="strong">{{ group.moldCode }}</text></view>
                <view class="material-mold-summary"><text>共 {{ group.rows.length }} 项物料</text><uni-icons :type="warehouseHandoffMaterialMoldOpen(group.key) ? 'up' : 'down'" size="15" color="#2f6fed" /></view>
              </view>
              <view v-if="warehouseHandoffMaterialMoldOpen(group.key)" class="material-mold-detail">
                <view class="material-card-toolbar">
                  <checkbox :checked="warehouseHandoffMaterialGroupSelected(group)" :disabled="warehouseHandoffSubmitting || !group.rows.length" @click.stop="toggleWarehouseHandoffMaterialGroup(group)" />
                  <text>选择本模具物料</text>
                </view>
                <view class="material-line-card-list">
                  <view v-for="(row, rowIndex) in group.rows" :key="row.selectionKey" :class="['material-line-card', { selected: warehouseHandoffMaterialLineSelected(row) }]" @click="toggleWarehouseHandoffMaterialLine(row)">
                    <view class="material-line-card-head">
                      <checkbox :checked="warehouseHandoffMaterialLineSelected(row)" :disabled="warehouseHandoffSubmitting" @click.stop="toggleWarehouseHandoffMaterialLine(row)" />
                      <view class="material-line-title">
                        <text>{{ warehouseHandoffMaterialLinePart(row.line, row.item, rowIndex) }}</text>
                        <text>序号 {{ rowIndex + 1 }}</text>
                      </view>
                      <text class="material-line-qty">{{ warehouseHandoffMaterialLineQuantityLabel(row.line) }}</text>
                    </view>
                    <view class="material-line-fields">
                      <view class="material-line-field full">
                        <text>物料</text>
                        <text class="strong">{{ warehouseHandoffMaterialLineDisplay(row.line) }}</text>
                      </view>
                      <view class="material-line-field">
                        <text>规格</text>
                        <text class="strong">{{ firstText(row.line.specification, row.line.specificationModel, row.line.specification_model, row.line.spec, '-') }}</text>
                      </view>
                      <view class="material-line-field">
                        <text>单位</text>
                        <text class="strong">{{ firstText(row.line.unit, row.line.unitName, row.line.unit_name, row.line.uom, '-') }}</text>
                      </view>
                      <view class="material-line-field full">
                        <text>加工时间</text>
                        <text class="strong">{{ warehouseHandoffMaterialLineSchedule(row.line, row.item) }}</text>
                      </view>
                    </view>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="material-detail-footer">
          <text>已选择 {{ warehouseHandoffMaterialSelectedCount }}/{{ warehouseHandoffMaterialRows.length }} 项 · 交期：{{ formatHandoffTime(warehouseHandoffMaterialDueTime) }}</text>
          <button :class="['task-action', 'primary', 'material-detail-confirm']" :disabled="warehouseHandoffSubmitting || !warehouseHandoffMaterialSelectedCount" @click="submitWarehouseHandoffMaterialLines">
            {{ warehouseHandoffSubmitting ? '确认中...' : '确认' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="warehouseTaskPopup" type="bottom" background-color="#ffffff">
      <view v-if="activeWarehouseTask" class="warehouse-task-dialog">
        <view class="warehouse-task-dialog-head">
          <view>
            <view class="tag-row">
              <text :class="['tag', warehouseTaskStatusTone(activeWarehouseTask)]">{{ warehouseTaskStatusLabel(activeWarehouseTask) }}</text>
              <text class="tag blue">{{ isOperationPrepTask(activeWarehouseTask) ? '备料通知' : warehouseTaskBadge(activeWarehouseTask) }}</text>
            </view>
            <text>{{ warehouseTaskTitle(activeWarehouseTask) }}</text>
            <text>{{ warehouseTaskDialogSubtitle(activeWarehouseTask) }}</text>
          </view>
          <button class="dialog-close" @click="closeWarehouseTaskDetail">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>

        <scroll-view class="warehouse-task-dialog-scroll" scroll-y :show-scrollbar="false">
            <view class="warehouse-task-dialog-content">
            <view :class="['warehouse-detail-overview', { 'raw-inbound-overview': isRawMaterialInboundTask(activeWarehouseTask) }]">
              <view v-for="meta in (isRawMaterialInboundTask(activeWarehouseTask) ? rawMaterialInboundSummary(activeWarehouseTask) : (isOutsourceMaterialSupplyTask(activeWarehouseTask) ? warehouseOutsourceExpandedMeta(activeWarehouseTask) : (warehouseTaskActionKind(activeWarehouseTask) === 'processorInbound' ? processorInboundPrimaryMeta(activeWarehouseTask) : warehouseTaskExpandedMeta(activeWarehouseTask))))" :key="meta.label">
                <text>{{ meta.label }}</text>
                <text>{{ meta.value }}</text>
              </view>
            </view>

            <view v-if="warehouseTaskActionKind(activeWarehouseTask) === 'processorInbound'" class="processor-inbound-facts dialog-facts">
              <view v-for="meta in processorInboundFacts(activeWarehouseTask)" :key="meta.label">
                <text>{{ meta.label }}</text>
                <text>{{ meta.value }}</text>
              </view>
            </view>

            <view v-if="needsInboundWarehouseSelection(activeWarehouseTask) && !isRawMaterialInboundTask(activeWarehouseTask)" class="inbound-choice-panel dialog-choice-panel">
              <view class="inbound-choice-field">
                <text>入库目标</text>
                <picker
                  v-if="canChooseProcessorTarget(activeWarehouseTask)"
                  :range="processorTargetOptions"
                  range-key="label"
                  :value="processorTargetIndex(activeWarehouseTask)"
                  @change="changeProcessorTarget(activeWarehouseTask, $event)"
                >
                  <view class="inbound-choice-value">{{ processorTargetLabel(activeWarehouseTask) }}</view>
                </picker>
                <view v-else class="inbound-choice-value fixed">{{ processorTargetLabel(activeWarehouseTask) }}</view>
              </view>
              <view class="inbound-choice-field">
                <text>入库仓库</text>
                <picker
                  :range="warehouseOptionsForTask(activeWarehouseTask)"
                  range-key="warehouseName"
                  :value="warehouseOptionIndex(activeWarehouseTask)"
                  :disabled="!warehouseOptionsForTask(activeWarehouseTask).length"
                  @change="changeTaskWarehouse(activeWarehouseTask, $event)"
                >
                  <view :class="warehouseOptionsForTask(activeWarehouseTask).length ? 'inbound-choice-value' : 'inbound-choice-value error'">
                    {{ selectedTaskWarehouse(activeWarehouseTask) || warehouseMasterError || 'ERP 未配置匹配仓库' }}
                  </view>
                </picker>
              </view>
            </view>

            <view v-if="isPurchaseSupplierInboundTask(activeWarehouseTask) && !isRawMaterialInboundTask(activeWarehouseTask)" class="warehouse-dialog-section purchase-arrival-detail-section">
              <view class="detail-title dialog-detail-title">
                <text>入库明细</text>
                <text>{{ warehouseTaskDetails(activeWarehouseTask).length }} 条</text>
              </view>
              <view class="purchase-arrival-notice">
                <text>{{ purchaseArrivalNotice(activeWarehouseTask) }}</text>
              </view>
              <view class="purchase-arrival-mobile-list">
                <view v-if="!warehouseTaskDetails(activeWarehouseTask).length" class="detail-empty">当前待办没有返回明细。</view>
                <view v-for="(row, rowIndex) in warehouseTaskDetails(activeWarehouseTask)" :key="`purchase-arrival-mobile-detail-${rowIndex}`" class="purchase-arrival-mobile-row">
                  <view class="purchase-arrival-row-head">
                    <text>{{ rowIndex + 1 }} · {{ purchaseArrivalMaterialLabel(row) }}</text>
                    <text>{{ purchaseArrivalQuantityText(row) }}</text>
                  </view>
                  <view class="purchase-arrival-row-meta">
                    <text>规格 {{ firstText(row.specification, row.specificationModel, row.specification_model, row.spec, '-') }}</text>
                    <text>模具号 {{ firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code, '-') }}</text>
                  </view>
                  <view class="purchase-arrival-row-foot">
                    <text>剩余可入库 {{ detailRemainingInboundQuantity(row, activeWarehouseTask) }}</text>
                    <text :class="['purchase-arrival-status', detailInboundStatusClass(row, activeWarehouseTask)]">{{ detailInboundStatus(row, activeWarehouseTask) }}</text>
                  </view>
                </view>
              </view>
              <scroll-view class="table-scroll purchase-arrival-table-scroll" scroll-x :show-scrollbar="true" @touchmove.stop>
                <view class="purchase-arrival-detail-table">
                  <view class="purchase-arrival-detail-row purchase-arrival-detail-head">
                    <text>序号</text>
                    <text>物料/零件</text>
                    <text>规格</text>
                    <text>模具号</text>
                    <text>本次待确认</text>
                  </view>
                  <view v-if="!warehouseTaskDetails(activeWarehouseTask).length" class="detail-empty">当前待办没有返回明细。</view>
                  <view v-for="(row, rowIndex) in warehouseTaskDetails(activeWarehouseTask)" :key="`purchase-arrival-detail-${rowIndex}`" class="purchase-arrival-detail-row">
                    <text>{{ rowIndex + 1 }}</text>
                    <text>{{ purchaseArrivalMaterialLabel(row) }}</text>
                    <text>{{ firstText(row.specification, row.specificationModel, row.specification_model, row.spec, '-') }}</text>
                    <text>{{ firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code, '-') }}</text>
                    <text>{{ purchaseArrivalQuantityText(row) }}</text>
                  </view>
                </view>
              </scroll-view>
            </view>

            <view v-if="!isPurchaseSupplierInboundTask(activeWarehouseTask) || isRawMaterialInboundTask(activeWarehouseTask)" class="warehouse-dialog-section">
              <view class="detail-title dialog-detail-title">
                <text>{{ warehouseTaskActionKind(activeWarehouseTask) === 'processorInbound' ? '待入库明细' : (isOutsourceMaterialSupplyTask(activeWarehouseTask) ? (isOperationPrepTask(activeWarehouseTask) ? '待备料明细' : '待发货明细') : '入库明细') }}</text>
                <text>{{ warehouseTaskDetails(activeWarehouseTask).length }} 条</text>
              </view>
              <view v-if="requiresOutsourceActualWeight(activeWarehouseTask)" class="outsource-weight-notice">
                <text>热处理工序备料需填写每个零件的实际重量（kg），确认前请逐项完成称重。</text>
              </view>
              <view v-if="warehouseTaskHasNoAvailableInbound(activeWarehouseTask)" class="inbound-conflict-note">
                当前发货单的采购明细已被其他入库单占用，剩余可入库数量为 0。明细仅供核对，不能重复入库。
              </view>
              <view v-if="isRawMaterialInboundTask(activeWarehouseTask)" class="raw-inbound-notice">
                请按磅秤填写实际入库重量；未填写默认与理论总重量一致。超出公差范围时，系统随入库自动上报重量异常并转品质处理。
              </view>
              <view v-if="isRawMaterialInboundTask(activeWarehouseTask)" class="raw-inbound-mobile-list">
                <view v-if="!warehouseTaskDetails(activeWarehouseTask).length" class="detail-empty">当前待办没有返回明细。</view>
                <view
                  v-for="(row, rowIndex) in warehouseTaskDetails(activeWarehouseTask)"
                  :key="`raw-inbound-mobile-detail-${rowIndex}`"
                  :class="['raw-inbound-mobile-row', { 'is-weight-mismatch': rawInboundWeightMismatch(activeWarehouseTask, row, rowIndex) }]"
                >
                  <view class="raw-inbound-mobile-row-head">
                    <text>{{ rowIndex + 1 }} · {{ rawInboundMaterialLabel(row) }}</text>
                    <text>{{ detailQuantity(row) }}{{ firstText(row.unit, row.unitName, row.unit_name, '件') }}</text>
                  </view>
                  <view class="raw-inbound-mobile-fields">
                    <view>
                      <text>规格</text>
                      <text>{{ firstText(row.specification, row.spec, '-') }}</text>
                    </view>
                    <view>
                      <text>模具号</text>
                      <text>{{ firstText(row.moldNo, row.mold_no, '-') }}</text>
                    </view>
                    <view>
                      <text>理论重量</text>
                      <text>{{ rawInboundWeightText(rawInboundExpectedWeight(row)) }} KG</text>
                    </view>
                    <view>
                      <text>实际入库重量(KG)</text>
                      <input
                        :value="rawInboundActualWeightInput(activeWarehouseTask, row, rowIndex)"
                        type="number"
                        :placeholder="rawInboundActualWeightPlaceholder(row)"
                        @input="changeRawInboundActualWeight(activeWarehouseTask, row, rowIndex, $event)"
                      />
                    </view>
                    <view class="full">
                      <text>公差范围</text>
                      <text>{{ rawInboundToleranceText(row) }} · {{ rawInboundToleranceRangeText(row) }}</text>
                    </view>
                    <view class="full">
                      <text>重量判断</text>
                      <text :class="rawInboundWeightStateClass(activeWarehouseTask, row, rowIndex)">{{ rawInboundWeightStateText(activeWarehouseTask, row, rowIndex) }}</text>
                    </view>
                  </view>
                </view>
              </view>
              <view v-if="requiresOutsourceActualWeight(activeWarehouseTask)" class="outsource-weight-list">
                <view v-if="!warehouseTaskDetails(activeWarehouseTask).length" class="detail-empty">当前待办没有返回明细。</view>
                <view
                  v-for="(row, rowIndex) in warehouseTaskDetails(activeWarehouseTask)"
                  :key="`outsource-weight-detail-${rowIndex}`"
                  :class="['outsource-weight-row', { 'is-invalid': outsourceActualWeightInvalidRow(row, rowIndex) }]"
                >
                  <view class="outsource-weight-row-head">
                    <text>{{ rowIndex + 1 }} · {{ detailCode(row) }} {{ detailName(row) }}</text>
                    <text>{{ detailQuantity(row) }}{{ firstText(row.unit, row.unitName, row.unit_name, '件') }}</text>
                  </view>
                  <view class="outsource-weight-row-meta">
                    <text>规格 {{ firstText(row.specification, row.specificationModel, row.specification_model, row.spec, '-') }}</text>
                    <text>模具号 {{ firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code, '-') }}</text>
                  </view>
                  <view class="outsource-weight-input-field">
                    <text>实际重量(kg)</text>
                    <input
                      :value="outsourceActualWeightInput(row, rowIndex)"
                      type="number"
                      placeholder="必填且大于 0"
                      @input="changeOutsourceActualWeight(row, rowIndex, $event)"
                    />
                  </view>
                </view>
              </view>
              <scroll-view
                v-else
                :class="['table-scroll', { 'raw-inbound-table-scroll': isRawMaterialInboundTask(activeWarehouseTask) }]"
                scroll-x
                :show-scrollbar="isRawMaterialInboundTask(activeWarehouseTask)"
                @touchmove.stop
              >
                <view v-if="isRawMaterialInboundTask(activeWarehouseTask)" class="raw-inbound-detail-table">
                  <view class="raw-inbound-detail-row raw-inbound-detail-head">
                    <text>序号</text>
                    <text>物料/零件</text>
                    <text>规格</text>
                    <text>模具号</text>
                    <text>总重量(KG)</text>
                    <text>实际入库重量(KG)</text>
                    <text>公差范围</text>
                    <text>重量判断</text>
                    <text>本次确认</text>
                  </view>
                  <view v-if="!warehouseTaskDetails(activeWarehouseTask).length" class="detail-empty">当前待办没有返回明细。</view>
                  <view v-for="(row, rowIndex) in warehouseTaskDetails(activeWarehouseTask)" :key="`raw-inbound-detail-${rowIndex}`" :class="['raw-inbound-detail-row', { 'is-weight-mismatch': rawInboundWeightMismatch(activeWarehouseTask, row, rowIndex) }]">
                    <text>{{ rowIndex + 1 }}</text>
                    <text>{{ rawInboundMaterialLabel(row) }}</text>
                    <text>{{ firstText(row.specification, row.spec, '-') }}</text>
                    <text>{{ firstText(row.moldNo, row.mold_no, '-') }}</text>
                    <text>{{ rawInboundWeightText(rawInboundExpectedWeight(row)) }}</text>
                    <input
                      :value="rawInboundActualWeightInput(activeWarehouseTask, row, rowIndex)"
                      type="number"
                      :placeholder="rawInboundActualWeightPlaceholder(row)"
                      @input="changeRawInboundActualWeight(activeWarehouseTask, row, rowIndex, $event)"
                    />
                    <view class="raw-inbound-tolerance">
                      <text>{{ rawInboundToleranceText(row) }}</text>
                      <text>{{ rawInboundToleranceRangeText(row) }}</text>
                    </view>
                    <text :class="rawInboundWeightStateClass(activeWarehouseTask, row, rowIndex)">{{ rawInboundWeightStateText(activeWarehouseTask, row, rowIndex) }}</text>
                    <text>{{ detailQuantity(row) }}{{ firstText(row.unit, row.unitName, row.unit_name, '件') }}</text>
                  </view>
                </view>
                <view v-else :class="['detail-table', { 'inbound-columns': warehouseTaskUsesInboundColumns(activeWarehouseTask) }]">
                  <view class="detail-row detail-head">
                    <text>{{ isOutsourceMaterialSupplyTask(activeWarehouseTask) || warehouseTaskActionKind(activeWarehouseTask) === 'processorInbound' ? '零件号' : '名称' }}</text>
                    <text>{{ isOutsourceMaterialSupplyTask(activeWarehouseTask) || warehouseTaskActionKind(activeWarehouseTask) === 'processorInbound' ? '名称' : '物料编码' }}</text>
                    <text>数量</text>
                    <template v-if="warehouseTaskUsesInboundColumns(activeWarehouseTask)">
                      <text>剩余可入库</text>
                      <text>入库状态</text>
                    </template>
                    <text v-else>{{ isOutsourceMaterialSupplyTask(activeWarehouseTask) ? '来源' : (warehouseTaskActionKind(activeWarehouseTask) === 'processorInbound' ? '目标仓库' : '仓库') }}</text>
                  </view>
                  <view v-if="!warehouseTaskDetails(activeWarehouseTask).length" class="detail-empty">当前待办没有返回明细。</view>
                  <view v-for="(row, rowIndex) in warehouseTaskDetails(activeWarehouseTask)" :key="`warehouse-dialog-detail-${rowIndex}`" class="detail-row">
                    <text>{{ isOutsourceMaterialSupplyTask(activeWarehouseTask) || warehouseTaskActionKind(activeWarehouseTask) === 'processorInbound' ? detailCode(row) : detailName(row) }}</text>
                    <text>{{ isOutsourceMaterialSupplyTask(activeWarehouseTask) || warehouseTaskActionKind(activeWarehouseTask) === 'processorInbound' ? detailName(row) : detailCode(row) }}</text>
                    <text>{{ detailQuantity(row) }}</text>
                    <template v-if="warehouseTaskUsesInboundColumns(activeWarehouseTask)">
                      <text>{{ detailRemainingInboundQuantity(row, activeWarehouseTask) }}</text>
                      <text :class="detailInboundStatusClass(row, activeWarehouseTask)">{{ detailInboundStatus(row, activeWarehouseTask) }}</text>
                    </template>
                    <text v-else>{{ isOutsourceMaterialSupplyTask(activeWarehouseTask) ? outsourceShipmentRowSource(row, activeWarehouseTask) : detailWarehouse(row, activeWarehouseTask) }}</text>
                  </view>
                </view>
              </scroll-view>
            </view>

            <view v-if="isOutsourceMaterialSupplyTask(activeWarehouseTask) && canSubmitWarehouseTask(activeWarehouseTask)" class="warehouse-dialog-section shipment-form-section">
              <view class="dialog-section-copy">
                <text>操作信息</text>
                <text>{{ warehouseTaskActionHint(activeWarehouseTask) }}</text>
              </view>
              <view v-if="!isOperationPrepTask(activeWarehouseTask)" class="shipment-form-grid">
                <view class="form-field">
                  <text>物流公司</text>
                  <input v-model="shipmentLogisticsCompany" class="form-input" placeholder="可选" />
                </view>
                <view class="form-field">
                  <text>运单号</text>
                  <input v-model="shipmentTrackingNo" class="form-input" placeholder="可选" />
                </view>
              </view>
              <view class="form-field">
                <text>备注</text>
                <input v-model="shipmentRemark" class="form-input" placeholder="可选" />
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="warehouse-task-dialog-footer">
          <button class="secondary-action" :disabled="workflowSubmitting" @click="closeWarehouseTaskDetail">关闭</button>
          <button
            v-if="canSubmitWarehouseTask(activeWarehouseTask)"
            class="primary-action"
            :disabled="workflowSubmitting || warehouseTaskHasNoAvailableInbound(activeWarehouseTask) || (isPurchaseSupplierInboundTask(activeWarehouseTask) && purchaseArrivalInvalidActualWeight(activeWarehouseTask))"
            @click="submitWarehouseTask(activeWarehouseTask)"
          >
            <uni-icons :type="warehouseTaskActionIcon(activeWarehouseTask)" size="15" color="#fff" />
            <text>{{ workflowSubmitting ? '提交中' : warehouseTaskActionLabel(activeWarehouseTask) }}</text>
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="supplierReturnPopup" type="bottom" background-color="#ffffff">
      <view v-if="activeSupplierReturnTask" class="supplier-return-dialog">
        <view class="supplier-return-dialog-head">
          <view>
            <text>确认供应商实物退货</text>
            <text>入库单 {{ warehouseSupplierReturnMeta(activeSupplierReturnTask)[0]?.value || '-' }} · 模具 {{ warehouseSupplierReturnMoldNos(activeSupplierReturnTask) || '-' }} · {{ taskPayload(activeSupplierReturnTask).supplierName || taskPayload(activeSupplierReturnTask).supplier_name || '-' }}</text>
          </view>
          <button class="dialog-close" :disabled="supplierReturnSubmitting" @click="closeSupplierReturnTask">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>
        <scroll-view class="supplier-return-dialog-scroll" scroll-y :show-scrollbar="false">
          <view class="supplier-return-dialog-body">
            <view class="supplier-return-notice">仅登记仓库本次实际退给供应商的数量；提交后将冲减库存并完成对应退货待办。</view>
            <view v-if="supplierReturnLoading" class="state-card">正在核对当前可退库存...</view>
            <view v-else-if="supplierReturnRows.length" class="supplier-return-row-list">
              <view v-for="(row, index) in supplierReturnRows" :key="row.inboundDetailId" class="supplier-return-row">
                <view class="supplier-return-row-title">
                  <text>{{ supplierReturnRowLabel(row) }}</text>
                  <text>{{ row.unit }}</text>
                </view>
                <view class="supplier-return-row-meta">
                  <view><text>模具号</text><text>{{ row.moldNo || '-' }}</text></view>
                  <view><text>规格尺寸</text><text>{{ row.specification || '-' }}</text></view>
                  <view><text>协商确认退货数量</text><text>{{ row.pendingQty }}</text></view>
                  <view><text>当前可退</text><text>{{ row.maxQty }}</text></view>
                </view>
                <view class="supplier-return-qty-field">
                  <text>本次退货数量</text>
                  <input :value="row.returnQty" type="number" :disabled="supplierReturnSubmitting || row.maxQty <= 0" @input="changeSupplierReturnQty(index, $event)" />
                </view>
              </view>
            </view>
            <view v-else-if="!supplierReturnError" class="state-card">当前待办没有可退明细。</view>
            <view class="supplier-return-form">
              <view class="form-field">
                <text>退货原因 <text class="required-mark">*</text></text>
                <input v-model="supplierReturnReason" class="form-input" :disabled="supplierReturnSubmitting" @input="clearSupplierReturnValidationError" />
              </view>
              <view class="form-field">
                <text>退货备注</text>
                <textarea v-model="supplierReturnRemark" class="supplier-return-remark" :disabled="supplierReturnSubmitting" placeholder="可填写物流、交接人或其他现场说明" />
              </view>
            </view>
            <view v-if="supplierReturnError" class="supplier-return-error">{{ supplierReturnError }}</view>
          </view>
        </scroll-view>
        <view class="supplier-return-dialog-footer">
          <button class="secondary-action" :disabled="supplierReturnSubmitting" @click="closeSupplierReturnTask">取消</button>
          <button class="primary-action" :disabled="!supplierReturnCanSubmit" @click="submitSupplierReturnTask">
            <uni-icons type="checkbox" size="15" color="#fff" />
            <text>{{ supplierReturnSubmitting ? '提交中' : '确认实物退货' }}</text>
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="inventoryQueryPopup" type="center" background-color="transparent">
      <view class="inventory-dialog">
        <view class="inventory-dialog-head">
          <text>库存查询</text>
          <button class="dialog-close" @click="closeInventoryQuery">
            <uni-icons type="closeempty" size="18" color="#64748b" />
          </button>
        </view>
        <view class="inventory-dialog-body">
          <view class="form-field">
            <text>查询类型</text>
            <picker :range="inventoryQueryTypes" range-key="label" :value="inventoryQueryTypeIndex" @change="changeInventoryQueryType">
              <view class="form-picker">{{ inventoryQueryTypes[inventoryQueryTypeIndex]?.label || '查看仓库' }}</view>
            </picker>
          </view>
          <view class="form-field">
            <text>仓库</text>
            <picker :range="inventoryWarehouseOptions" range-key="label" :value="inventoryWarehouseIndex" @change="changeInventoryWarehouse">
              <view class="form-picker">{{ inventoryWarehouseOptions[inventoryWarehouseIndex]?.label || '全部仓库' }}</view>
            </picker>
          </view>
          <view class="form-field">
            <text>模具号 / 物料 / 零件</text>
            <input v-model="inventoryKeyword" class="form-input" placeholder="如 M250238-P4 或 UB-06" confirm-type="search" @confirm="submitInventoryQuery" />
          </view>
          <view v-if="inventoryQuerySearched" class="inventory-result">
            <view class="inventory-result-head">
              <text>{{ inventoryQueryResultTitle }}</text>
              <text>共 {{ inventoryQueryRows.length }} 条</text>
            </view>
            <view v-if="inventoryQueryRows.length" class="inventory-result-table">
              <view class="inventory-result-row head">
                <text>{{ inventoryQueryTypeValue === 'warehouses' ? '仓库' : '名称' }}</text>
              </view>
              <button v-for="row in inventoryQueryRows" :key="row.name" class="inventory-result-row clickable" @click="queryInventoryRow(row)">
                <text>{{ row.name }}</text>
              </button>
            </view>
            <text v-else class="inventory-empty">未查询到库存记录。</text>
          </view>
          <text v-else class="dialog-help">可查看仓库列表、某仓库下的模具、某模具所在仓库，或按关键词查询库存明细。</text>
        </view>
        <view class="inventory-dialog-actions">
          <button class="secondary-action" @click="closeInventoryQuery">取消</button>
          <button v-if="inventoryQuerySearched" class="secondary-action" :disabled="sending" @click="sendInventoryQueryToAi">发送AI查询</button>
          <button class="primary-action" :disabled="sending" @click="submitInventoryQuery">查询</button>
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
          <button class="dialog-close" @click="closeReconcilePreview">
            <uni-icons type="closeempty" size="18" color="#64748b" />
          </button>
        </view>
        <scroll-view class="reconcile-dialog-scroll" scroll-y :show-scrollbar="false">
          <view v-if="activeReconcileDetail" class="reconcile-dialog-content">
            <view class="reconcile-preview-overview">
              <text>{{ activeReconcileDetail.statement?.businessTitle || activeReconcileTask?.subtitle || '对账确认' }}</text>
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
                <text>仓库入库/退货流水</text>
                <text>{{ activeReconcileDetailRows.length }} 条</text>
              </view>
              <view v-for="(row, index) in activeReconcileDetailRows" :key="`preview-${reconcileDetailId(row) || 'row'}-${index}`" class="reconcile-preview-row">
                <view>
                  <text>{{ index + 1 }}. {{ reconcileDocumentLabel(row) }}</text>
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
                  <button class="reconcile-preview-chain-entry" :disabled="reconcileChainLoading" @click="openReconcileDocumentChain(row)">
                    查看单据链
                  </button>
                </view>
              </view>
              <view v-if="activeReconcileDetailRows.length" class="reconcile-all-rows-loaded">
                已显示全部 {{ activeReconcileDetailRows.length }} 条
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
          <button class="secondary-action" @click="closeReconcilePreview">关闭</button>
          <button class="secondary-action" :disabled="reconcileDownloadBusy || !reconcileStatementId(activeReconcileTask)" @click="downloadActiveReconcileStatement">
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
          <button class="dialog-close" @click="closeReconcileDocumentChain">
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
                  <text>物料</text>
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
            <text>仓库入库/退货流水</text>
            <text>共 {{ activeReconcileDetailRows.length }} 条，待复核 {{ activeReconcileMissingRows.length }} 条</text>
          </view>
          <button class="dialog-close" @click="closeReconcileReview">
            <uni-icons type="closeempty" size="18" color="#64748b" />
          </button>
        </view>
        <scroll-view class="reconcile-dialog-scroll" scroll-y :show-scrollbar="false">
          <view class="reconcile-dialog-content">
            <view v-for="(row, index) in activeReconcileDetailRows" :key="`review-${reconcileDetailId(row) || 'row'}-${index}`" class="reconcile-review-row">
              <view class="reconcile-review-row-head">
                <view>
                  <text>{{ index + 1 }}. {{ reconcileDocumentLabel(row) }}</text>
                  <text>模具/组装：{{ reconcileMoldAssemblyLabel(row) }}</text>
                  <template v-if="reconcileRowIsOutsource(row)">
                    <text>零件号：{{ reconcilePartNo(row) }}</text>
                    <text>零件名称：{{ reconcilePartName(row) }}</text>
                  </template>
                  <text v-else>物料：{{ reconcileMaterialName(row) }}</text>
                </view>
                <text :class="reconcileRowReviewed(row) ? 'status-pill ok' : 'status-pill warn'">{{ reconcileRowReviewed(row) ? '已复核' : '待复核' }}</text>
              </view>
              <view class="reconcile-review-row-meta">
                <text>{{ reconcileQuantityLabel(row) }}</text>
                <text>{{ reconcileDate(row.occurTime || row.occur_time) }}</text>
              </view>
              <textarea
                v-model="reconcileReviewRemarks[reconcileDetailId(row)]"
                class="reconcile-review-input"
                :disabled="reconcileRowReviewed(row)"
                placeholder="仓库意见；有异议时必填"
              />
              <view v-if="!reconcileRowReviewed(row)" class="reconcile-review-row-actions">
                <button :disabled="reconcileRowSaving(row)" @click="saveReconcileRow(row, true)">无异议确认</button>
                <button :disabled="reconcileRowSaving(row)" @click="saveReconcileRow(row, false)">有异议并退回</button>
              </view>
            </view>
            <view v-if="activeReconcileDetailRows.length" class="reconcile-all-rows-loaded">
              已显示全部 {{ activeReconcileDetailRows.length }} 条
            </view>
          </view>
        </scroll-view>
        <view class="reconcile-dialog-footer">
          <button class="secondary-action" :disabled="reconcileSubmitting || !activeReconcileMissingRows.length" @click="confirmAllReconcileRows">
            {{ reconcileSubmitting === 'review-all' ? '确认中' : '全部无异议确认' }}
          </button>
          <button class="primary-action" :disabled="reconcileSubmitting || activeReconcileMissingRows.length > 0" @click="approveActiveReconcile">
            {{ reconcileSubmitting === 'approve' ? '提交中' : '通过' }}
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
          <button class="secondary-action" @click="closeReconcileReject">取消</button>
          <button class="reconcile-reject-confirm" :disabled="reconcileSubmitting === 'reject'" @click="rejectActiveReconcile">
            {{ reconcileSubmitting === 'reject' ? '提交中' : '确认退回' }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { warehouseAiConversationApi } from '../api/warehouse/aiConversation'
import { warehouseApi } from '../api/warehouse/warehouse'
import { materialIOApi } from '../api/warehouse/materialIO'
import { purchaseOrderMoldNo } from '../api/purchase/orderCenterAdapter'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { assertAgentReconcileAction } from '../api/reconcile/agentContinuation'
import { isReconcileConversationSession } from '../../../api/reconcile/conversationNavigation'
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

// 仓储角色工作台的快捷入口：与 ERP「仓储管理」菜单能力位一一对应，按权限显隐
const WAREHOUSE_QUICK_LINKS = [
  { label: '零件库存', path: '/pages/warehouse/partInventory/index', icon: 'shop', permissions: ['warehouse:partInventory:list', 'material:scrap:list', 'warehouse:workshopVirtual:list'] },
  { label: '零件状态', path: '/pages/part-status/query/index', icon: 'search', permissions: ['partStatus:query'] },
  { label: '齐套检查', path: '/pages/warehouse/materialCheck/index', icon: 'checkbox', permissions: ['material:check:list'] },
  { label: '入库分配', path: '/pages/warehouse/inboundAllocation/index', icon: 'download', permissions: ['inbound:allocation:list'] },
  { label: '委外发货', path: '/pages/warehouse/outsourceDelivery/index', icon: 'paperplane', permissions: ['warehouse:outsourceDelivery:list'] }
]

const quickLinks = computed(() => WAREHOUSE_QUICK_LINKS.filter((link) => hasAnyPermission(link.permissions)))

function openQuickLink(link) {
  if (!link?.path) return
  uni.navigateTo({
    url: link.path,
    fail: () => uni.showToast({ title: '页面暂时无法打开', icon: 'none' })
  })
}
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
const localSessions = ref([])
const roleQueueSummary = ref(null)
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
let roleQueueRequestSeq = 0
const completedRoleTaskKeys = ref([])
const warehouseReconcileOpen = ref(false)
const warehousePrimaryOpen = ref(false)
const warehouseOutsourceOpen = ref(false)
const warehouseOutsourceSourceOpen = ref({})
const warehouseHandoffSections = ref({})
const warehouseHandoffCategoryState = ref({})
const warehouseHandoffHistoryState = ref({})
const warehouseHandoffTreeState = ref({})
const warehouseHandoffSelections = ref({})
const warehouseHandoffMaterialSelections = ref({})
const warehouseHandoffMaterialMoldState = ref({})
const warehouseHandoffSubmitting = ref(false)
const warehouseHandoffMaterialPopup = ref(null)
const activeWarehouseHandoffMaterialItems = ref([])
const warehouseTaskPopup = ref(null)
const activeWarehouseTask = ref(null)
const supplierReturnPopup = ref(null)
const activeSupplierReturnTask = ref(null)
const supplierReturnRows = ref([])
const supplierReturnLoading = ref(false)
const supplierReturnInventoryVerified = ref(false)
const supplierReturnSubmitting = ref(false)
const supplierReturnError = ref('')
const supplierReturnReason = ref('供应商异常协商退货')
const supplierReturnRemark = ref('')
const supplierReturnCanSubmit = computed(() => {
  if (supplierReturnLoading.value || supplierReturnSubmitting.value || !supplierReturnInventoryVerified.value) return false
  if (!compactText(supplierReturnReason.value)) return false
  const selectedRows = supplierReturnRows.value
    .map((row) => ({ ...row, quantity: firstNumber(row.returnQty) }))
    .filter((row) => row.quantity !== null && row.quantity > 0)
  return selectedRows.length > 0 && selectedRows.every((row) => (
    row.quantity <= row.maxQty && (row.unit !== '件' || Number.isInteger(row.quantity))
  ))
})
const shipmentLogisticsCompany = ref('')
const shipmentTrackingNo = ref('')
const shipmentRemark = ref('')
const purchaseArrivalActualWeights = ref({})
const outsourceActualWeightInputs = ref({})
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
const workflowSubmitting = ref(false)
const warehouseMasterRows = ref([])
const warehouseMasterError = ref('')
const inboundTaskSelections = ref({})
const orderTraceRows = ref([])
const orderTraceSummary = ref({})
const orderTraceLoading = ref(false)
const orderTraceError = ref('')
const orderTraceQuery = ref('')
const orderTraceQueryDraft = ref('')
const orderTraceView = ref('all')
const orderTraceShipmentStatus = ref('all')
const selectedTraceKey = ref('')
const expandedTraceGroupKey = ref('')
const inventoryQueryPopup = ref(null)
const inventoryQueryTypeIndex = ref(0)
const inventoryWarehouseIndex = ref(0)
const inventoryKeyword = ref('')
const inventoryQuerySearched = ref(false)
const inventoryQueryRows = ref([])
const inventoryQueryResultTitle = ref('')
const STORAGE_KEY_WAREHOUSE_AI_SESSIONS = 'warehouse_ai_conversation_sessions'
const WAREHOUSE_RESIDENT_SESSION_TITLES = ['仓库人员常驻会话', '仓库人员常驻对话']
const newChatSections = [
  {
    title: '项目对话',
    items: [
      '问一下青岛韩跃 M250238-P4 这单接不接',
      '订单 PO20260716007 发货了吗？',
      '订单 PO20260716007 的物流单号是多少？'
    ]
  },
  {
    title: '通用对话',
    items: ['我要拆单', '说明一下待接单和催单中的区别']
  },
  {
    title: '采购状态查询',
    items: [
      '查一下 M250238-P4 的钢料采购状态',
      '查看 M250238-P4 的采购订单到货进度',
      '青岛韩跃当前有哪些未完成订单？',
      '查看我负责的待接单采购订单',
      '哪些钢料订单交期临近？'
    ]
  },
  {
    title: '库存查询',
    items: [
      '查看仓库列表',
      '查 M250238-P4 在哪些仓库，有多少库存',
      '查看物料库 M250238-P4 的零件明细',
      '查看半成品库 M250238-P4 的库存明细'
    ]
  }
]

const pageTitle = computed(() => {
  if (currentMode.value === 'todo') return '仓库人员待办事项'
  if (currentMode.value === 'orderCenter') return '订单中心'
  return '仓库人员工作台'
})
const busy = computed(() => loading.value || sending.value || roleQueueLoading.value || orderTraceLoading.value || workflowSubmitting.value || warehouseHandoffSubmitting.value)
const todoLoading = computed(() => roleQueueLoading.value)
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const roleQueueItems = computed(() => dedupeRoleQueueTasks(dedupeReconcileRoleTasks(
  roleQueueRows(roleQueueSummary.value).map(normalizeWarehouseRoleTask),
  'warehouse_user'
)))
const activeRoleQueueTasks = computed(() => roleQueueItems.value.filter((item) => (
  WAREHOUSE_ACTIVE_TASK_STATUSES.includes(compactText(item.status))
  && !completedRoleTaskKeys.value.includes(roleTaskCompletionKey(item))
)))
const warehouseMaterialHandoffTasks = computed(() => activeRoleQueueTasks.value.filter(isWarehouseMaterialHandoffTask))
const warehouseOutsourceSupplyTasks = computed(() => activeRoleQueueTasks.value.filter(isOutsourceMaterialSupplyTask))
const warehouseOutsourceSupplyGroups = computed(() => groupWarehouseOutsourceTasks(warehouseOutsourceSupplyTasks.value))
// 兼容旧版静态契约：const primaryActiveTasks = computed(() => activeRoleQueueTasks.value.filter((item) => !isOutsourceMaterialSupplyTask(item)))
const primaryActiveTasks = computed(() => activeRoleQueueTasks.value.filter((item) => !isWarehouseMaterialHandoffTask(item) && !isOutsourceMaterialSupplyTask(item)))
const warehouseReconcileTasks = computed(() => primaryActiveTasks.value.filter(isWarehouseReconcileTask))
const warehouseOperationalTasks = computed(() => primaryActiveTasks.value.filter((item) => !isWarehouseReconcileTask(item)))
const warehousePrimaryTaskCount = computed(() => warehouseOperationalTasks.value.length + warehouseMaterialHandoffTasks.value.length)
const todoVisibleTasks = computed(() => [...warehouseMaterialHandoffTasks.value, ...primaryActiveTasks.value, ...warehouseOutsourceSupplyTasks.value])
const warehouseHandoffSelectedCount = computed(() => Object.values(warehouseHandoffSelections.value).filter(Boolean).length)
const warehouseHandoffMaterialRows = computed(() => activeWarehouseHandoffMaterialItems.value.flatMap((item) => (
  warehouseHandoffMaterialLines(item).map((line, index) => ({
    item,
    line,
    apiKey: warehouseHandoffMaterialLineApiKey(line, index),
    selectionKey: `${warehouseHandoffItemId(item)}::${warehouseHandoffMaterialLineApiKey(line, index)}`
  }))
)))
const warehouseHandoffMaterialSelectedCount = computed(() => warehouseHandoffMaterialRows.value.filter(warehouseHandoffMaterialLineSelected).length)
const warehouseHandoffMaterialMoldGroups = computed(() => {
  const groups = new Map()
  warehouseHandoffMaterialRows.value.forEach((row) => {
    const moldCode = warehouseHandoffMold(row.item)
    if (!groups.has(moldCode)) groups.set(moldCode, [])
    groups.get(moldCode).push(row)
  })
  return [...groups.entries()].map(([moldCode, rows]) => ({ key: moldCode, moldCode, rows }))
})
const warehouseHandoffMaterialDialogTitle = computed(() => {
  if (warehouseHandoffMaterialMoldGroups.value.length > 1) return `${warehouseHandoffMaterialMoldGroups.value.length} 个模具`
  return warehouseHandoffMaterialMoldGroups.value[0]?.moldCode || '未命名模具'
})
const warehouseHandoffMaterialDueTime = computed(() => activeWarehouseHandoffMaterialItems.value
  .map(warehouseHandoffDueTime)
  .filter(Boolean)
  .sort()[0] || '')
const activeReconcileDetail = computed(() => reconcileTaskDetail(activeReconcileTask.value))
const activeReconcileStatementNo = computed(() => reconcileStatementNo(activeReconcileTask.value))
const activeReconcileDetailRows = computed(() => reconcileRowsFromDetail(activeReconcileDetail.value))
const activeReconcileApprovalSteps = computed(() => getArray(
  activeReconcileDetail.value?.approvalSteps
  || activeReconcileDetail.value?.approval_steps
  || activeReconcileDetail.value?.conversationFlowSteps
  || activeReconcileDetail.value?.conversation_flow_steps
))
const activeReconcileMissingRows = computed(() => activeReconcileDetailRows.value.filter((row) => !reconcileRowReviewed(row)))
const reconcileChainTitle = computed(() => firstText(
  reconcileChainRow.value?.ledgerNo,
  reconcileChainRow.value?.ledger_no,
  reconcileChainRow.value?.inboundNo,
  reconcileChainRow.value?.inbound_no,
  reconcileChainRow.value?.returnNo,
  reconcileChainRow.value?.return_no,
  '当前流水'
))
const reconcileChainMaterial = computed(() => firstText(
  reconcileChainRow.value?.materialName,
  reconcileChainRow.value?.material_name,
  reconcileChainRow.value?.partName,
  reconcileChainRow.value?.part_name,
  reconcileChainRow.value?.materialCode,
  reconcileChainRow.value?.material_code,
  '-'
))
const reconcileChainMoldAssembly = computed(() => [
  firstText(reconcileChainRow.value?.moldNo, reconcileChainRow.value?.mold_no),
  firstText(reconcileChainRow.value?.assemblyNo, reconcileChainRow.value?.assembly_no)
].filter(Boolean).join(' / ') || '-')
const reconcileChainAmount = computed(() => {
  const value = reconcileChainRow.value?.amountWithTax ?? reconcileChainRow.value?.amount_with_tax
  const amount = Number(value)
  return Number.isFinite(amount) ? `¥${amount.toFixed(2)}` : '¥-'
})
const reconcileChainFlowLabel = computed(() => {
  return reconcileChainNodes.value.map(reconcileChainNodeTitle).join(' → ') || '-'
})
const todoSummary = computed(() => {
  const items = activeRoleQueueTasks.value
  return {
    pending: items.filter((item) => compactText(item.status) === 'pending').length,
    inProgress: items.filter((item) => compactText(item.status) === 'in_progress').length,
    waitingExternal: items.filter((item) => compactText(item.status) === 'waiting_external').length
  }
})
const visibleLocalSessions = computed(() => filterWarehouseHistorySessions(localSessions.value))
const groupedLocalSessions = computed(() => ['今天', '昨天', '近七天', '更早'].map((label) => ({ label, sessions: visibleLocalSessions.value.filter((item) => dateGroup(item.updatedAt) === label) })).filter((group) => group.sessions.length))
const orderTraceViewOptions = [
  { label: '全部订单', value: 'all' },
  { label: '活跃订单', value: 'active' },
  { label: '对账订单', value: 'reconciled' }
]
const orderTraceShipmentOptions = [
  { label: '全部', value: 'all' },
  { label: '未发货', value: 'pending' },
  { label: '已发货', value: 'shipped' },
  { label: '已入库', value: 'inbound' }
]
const inventoryQueryTypes = [
  { label: '查看仓库', value: 'warehouses' },
  { label: '查模具库存', value: 'mold' },
  { label: '查物料库存', value: 'material' },
  { label: '查到货/收货异常', value: 'arrival' }
]
const inventoryWarehouseOptions = [
  { label: '全部仓库', value: '' },
  { label: '物料库', value: '物料库' },
  { label: '成品库', value: '成品库' },
  { label: '半成品库', value: '半成品库' },
  { label: '闲置库', value: '闲置库' },
  { label: '车间临时库', value: '车间临时库' }
]
const processorTargetOptions = [
  { label: '半成品入库', value: 'semi_finished' },
  { label: '成品入库', value: 'finished' }
]
const inventoryQueryTypeValue = computed(() => inventoryQueryTypes[inventoryQueryTypeIndex.value]?.value || 'warehouses')
const orderTraceViewIndex = computed(() => Math.max(orderTraceViewOptions.findIndex((item) => item.value === orderTraceView.value), 0))
const orderTraceShipmentIndex = computed(() => Math.max(orderTraceShipmentOptions.findIndex((item) => item.value === orderTraceShipmentStatus.value), 0))
const WAREHOUSE_ACTIVE_TASK_STATUSES = ['pending', 'in_progress', 'waiting_external']
const orderTraceStats = computed(() => {
  const rows = orderTraceRows.value
  const molds = new Set(rows.map(orderTraceMoldNo).filter(Boolean))
  const summaryMoldCount = firstNumber(
    orderTraceSummary.value.moldCount,
    orderTraceSummary.value.mold_count,
    orderTraceSummary.value.moldsCount,
    orderTraceSummary.value.molds_count,
    orderTraceSummary.value.uniqueMoldCount,
    orderTraceSummary.value.unique_mold_count
  )
  const blockers = rows.filter((row) => ['blocked', 'pending', 'waiting_external'].includes(compactText(row.status || row.current_status))).length
  return [
    { label: '流程数', value: rows.length },
    { label: '模具数', value: summaryMoldCount ?? molds.size },
    { label: '待处理/阻塞', value: blockers },
    { label: '最新状态', value: rows[0] ? traceStatusLabel(rows[0]) : '-' }
  ]
})
const orderTraceGroups = computed(() => {
  const map = new Map()
  orderTraceRows.value.forEach((row, index) => {
    const key = firstText(orderTraceMoldNo(row), row.project_no, row.projectNo, '未分组')
    if (!map.has(key)) map.set(key, [])
    map.get(key).push({ row, index })
  })
  return Array.from(map.entries())
    .map(([key, entries]) => {
      const items = entries
        .sort(compareTraceEntries)
        .map((entry) => entry.row)
      return { key, label: key, items, firstTimestamp: traceTimestamp(items[0]) }
    })
    .sort((left, right) => right.firstTimestamp - left.firstTimestamp)
    .map((group) => ({ ...group, partyGroups: groupTraceRowsByParty(group.items) }))
})

function getRecord(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : null }
function getArray(value) { return Array.isArray(value) ? value : [] }
function compactText(value) { return value === undefined || value === null ? '' : String(value).trim() }
function displayValue(value, fallback = '-') { return compactText(value) || fallback }
function firstText(...values) { for (const value of values) { const text = compactText(value); if (text) return text } return '' }
function firstNumber(...values) { for (const value of values) { if (value === undefined || value === null || value === '') continue; const num = Number(value); if (Number.isFinite(num)) return num } return null }
function normalizedWarehouse(row = {}) {
  return {
    id: row.id,
    warehouseNo: firstText(row.warehouseNo, row.warehouse_no),
    warehouseName: firstText(row.warehouseName, row.warehouse_name),
    warehouseType: firstNumber(row.warehouseType, row.warehouse_type),
    warehouseKind: firstText(row.warehouseKind, row.warehouse_kind, 'physical'),
    businessScope: firstText(row.businessScope, row.business_scope, 'general'),
    defaultInventoryType: firstText(row.defaultInventoryType, row.default_inventory_type),
    status: firstNumber(row.status)
  }
}
function enabledPhysicalWarehouse(row = {}) {
  return row.warehouseKind !== 'virtual' && (row.status === null || Number(row.status) === 1)
}
function taskSelectionKey(task = {}) { return String(taskKey(task)) }
function taskSelection(task = {}) { return inboundTaskSelections.value[taskSelectionKey(task)] || {} }
function updateTaskSelection(task = {}, patch = {}) {
  const key = taskSelectionKey(task)
  inboundTaskSelections.value = {
    ...inboundTaskSelections.value,
    [key]: { ...taskSelection(task), ...patch }
  }
}
function booleanFlag(value) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value === 'boolean') return value
  const normalized = compactText(value).toLowerCase()
  if (['1', 'true', 'yes', 'y', '是'].includes(normalized)) return true
  if (['0', 'false', 'no', 'n', '否'].includes(normalized)) return false
  return null
}
function taskOutsourceScopes(task = {}) {
  const payload = taskPayload(task)
  return new Set([
    firstText(payload.outsourceScope, payload.outsource_scope),
    ...warehouseTaskDetails(task).map((row) => firstText(row.outsourceScope, row.outsource_scope))
  ].filter(Boolean))
}
function inferredProcessorTarget(task = {}) {
  const payload = taskPayload(task)
  const explicit = firstText(payload.processorInboundTarget, payload.processor_inbound_target)
  if (['semi_finished', 'finished'].includes(explicit)) return explicit
  const scopes = taskOutsourceScopes(task)
  if (scopes.has('part')) return 'finished'
  const flags = warehouseTaskDetails(task)
    .map((row) => booleanFlag(row.isLastOperation ?? row.is_last_operation))
    .filter((value) => value !== null)
  return flags.length && flags.every(Boolean) ? 'finished' : 'semi_finished'
}
function selectedProcessorTarget(task = {}) {
  return taskSelection(task).processorInboundTarget || inferredProcessorTarget(task)
}
function needsInboundWarehouseSelection(task = {}) {
  return ['supplierInbound', 'processorInbound'].includes(warehouseTaskActionKind(task))
}
function canChooseProcessorTarget(task = {}) {
  return warehouseTaskActionKind(task) === 'processorInbound' && !taskOutsourceScopes(task).has('part')
}
function processorTargetLabel(task = {}) {
  if (warehouseTaskActionKind(task) === 'supplierInbound') return '物料入库'
  return selectedProcessorTarget(task) === 'finished' ? '成品入库' : '半成品入库'
}
function processorTargetIndex(task = {}) {
  return Math.max(processorTargetOptions.findIndex((item) => item.value === selectedProcessorTarget(task)), 0)
}
function warehouseOptionsForTask(task = {}) {
  const kind = warehouseTaskActionKind(task)
  if (kind === 'supplierInbound') {
    return warehouseMasterRows.value.filter((row) =>
      enabledPhysicalWarehouse(row) &&
      ['material', 'general'].includes(row.businessScope) &&
      !['semi_finished', 'finished'].includes(row.defaultInventoryType)
    )
  }
  if (kind === 'processorInbound') {
    const target = selectedProcessorTarget(task)
    return warehouseMasterRows.value.filter((row) =>
      enabledPhysicalWarehouse(row) &&
      ['part', 'general'].includes(row.businessScope) &&
      row.defaultInventoryType === target
    )
  }
  return []
}
function processorWarehouseByTarget(target) {
  const inventoryType = target === 'semi_finished' ? 'semi_finished' : 'finished'
  const matched = warehouseMasterRows.value.find((row) =>
    enabledPhysicalWarehouse(row) &&
    ['part', 'general'].includes(row.businessScope) &&
    row.defaultInventoryType === inventoryType
  )
  return matched?.warehouseName || (inventoryType === 'semi_finished' ? '半成品仓库' : '成品仓库')
}
function selectedTaskWarehouse(task = {}) {
  const options = warehouseOptionsForTask(task)
  const selected = taskSelection(task).warehouse
  if (selected && options.some((row) => row.warehouseName === selected)) return selected
  const payload = taskPayload(task)
  const requested = firstText(payload.warehouse, payload.warehouseName, payload.warehouse_name)
  if (requested && options.some((row) => row.warehouseName === requested)) return requested
  if (warehouseTaskActionKind(task) === 'processorInbound') {
    return processorWarehouseByTarget(selectedProcessorTarget(task))
  }
  const preferred = warehouseTaskActionKind(task) === 'supplierInbound'
    ? options.find((row) => row.warehouseName === '物料库')
    : null
  return preferred?.warehouseName || options[0]?.warehouseName || ''
}
function warehouseOptionIndex(task = {}) {
  return Math.max(warehouseOptionsForTask(task).findIndex((row) => row.warehouseName === selectedTaskWarehouse(task)), 0)
}
function changeProcessorTarget(task = {}, event = {}) {
  const option = processorTargetOptions[Number(event.detail?.value)]
  if (!option) return
  updateTaskSelection(task, { processorInboundTarget: option.value, warehouse: '' })
}
function changeTaskWarehouse(task = {}, event = {}) {
  const option = warehouseOptionsForTask(task)[Number(event.detail?.value)]
  if (!option) return
  updateTaskSelection(task, { warehouse: option.warehouseName })
}
async function loadWarehouseMaster() {
  warehouseMasterError.value = ''
  const res = await warehouseApi.list({ pageNum: 1, pageSize: 1000, status: 1 })
  if (res.code !== API_CODE_SUCCESS) {
    warehouseMasterRows.value = []
    warehouseMasterError.value = res.message || 'ERP 仓库主数据加载失败'
    return
  }
  const rows = getArray(res.rows).length
    ? getArray(res.rows)
    : (getArray(res.data?.rows).length ? getArray(res.data.rows) : getArray(res.data))
  warehouseMasterRows.value = rows.map(normalizedWarehouse).filter((row) => row.warehouseName)
}
function modeClass(mode, base = 'mode-tab') { return currentMode.value === mode ? `${base} active` : base }
function responseRows(response) {
  if (Array.isArray(response)) return response
  const nestedData = response?.data
  const data = getRecord(response?.data)
  return getArray(nestedData)
    .concat(getArray(response?.rows))
    .concat(getArray(response?.items))
    .concat(getArray(response?.list))
    .concat(getArray(response?.tasks))
    .concat(getArray(response?.results))
    .concat(getArray(response?.records))
    .concat(getArray(response?.traces))
    .concat(getArray(data?.rows))
    .concat(getArray(data?.items))
    .concat(getArray(data?.list))
    .concat(getArray(data?.tasks))
    .concat(getArray(data?.results))
    .concat(getArray(data?.records))
    .concat(getArray(data?.traces))
}
function roleQueueRows(summary = {}) {
  return getArray(summary?.activeTasks)
    .concat(getArray(summary?.active_tasks))
    .concat(getArray(summary?.items))
    .concat(getArray(summary?.tasks))
    .concat(getArray(summary?.data))
    .concat(getArray(summary?.rows))
    .concat(getArray(summary?.list))
}
function normalizeWarehouseRoleTask(item = {}, index = 0) {
  const payload = getRecord(item.payload) || {}
  const taskType = firstText(item.task_type, item.taskType, item.kind, payload.notificationType, payload.notification_type, 'warehouse_task')
  return {
    ...item,
    id: firstText(item.id, item.taskId, item.task_id, item.source_biz_id, item.sourceBizId, `${taskType}:${index}`),
    domain: firstText(item.domain, taskType.startsWith('warehouse_') ? 'warehouse' : ''),
    task_type: taskType,
    kind: firstText(item.kind, taskType),
    status: normalizeRoleTaskStatus(item.status),
    payload,
    source_biz_id: firstText(item.source_biz_id, item.sourceBizId, payload.sourceBizId, payload.source_biz_id, payload.businessId, payload.business_id)
  }
}
function normalizeRoleTaskStatus(status) {
  const normalized = compactText(status || 'pending')
  return WAREHOUSE_ACTIVE_TASK_STATUSES.includes(normalized) || ['completed', 'done', 'cancelled', 'approved', 'rejected'].includes(normalized) ? normalized : 'pending'
}
function roleTaskIdentityKey(task = {}) {
  const payload = taskPayload(task)
  return [
    task.id,
    task.domain,
    task.task_type,
    task.status,
    task.source_biz_id,
    firstText(payload.viewCode, payload.view_code),
    firstText(payload.taskId, payload.task_id, payload.supplyTaskId, payload.supply_task_id, payload.inboundId, payload.inbound_id, payload.shipmentId, payload.shipment_id)
  ].join(':')
}
function dedupeRoleQueueTasks(tasks = []) {
  const seen = new Set()
  const result = []
  tasks.forEach((task, index) => {
    const key = roleTaskIdentityKey(task) || `${task.task_type || 'task'}:${index}`
    if (seen.has(key)) return
    seen.add(key)
    result.push(task)
  })
  return result
}
function isWarehouseReconcileTask(task = {}) {
  return isReconcileRoleTask(task, 'warehouse_user')
}
function reconcileTaskPayload(task = {}) {
  return getRecord(task?.payload) || {}
}
function reconcileStatementRecord(task = {}) {
  return getRecord(reconcileTaskPayload(task).statement) || {}
}
function reconcileWorkflowRecord(task = {}) {
  return getRecord(reconcileTaskPayload(task).workflow) || {}
}
function reconcileStatementId(task = {}) {
  const source = getRecord(task) || {}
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
  return firstText(workflow.stepName, workflow.step_name, payload.nodeName, payload.node_name, '仓库确认')
}
function reconcileBusinessTitle(task = {}) {
  const payload = reconcileTaskPayload(task)
  const statement = reconcileStatementRecord(task)
  return firstText(statement.businessTitle, statement.business_title, payload.businessTitle, payload.business_title, task.subtitle, '对账确认')
}
function reconcileTaskTitle(task = {}) {
  const statementNo = reconcileStatementNo(task)
  return `${reconcileStepName(task)}：${statementNo}`
}
function reconcileTaskStateKey(task = {}) {
  const source = getRecord(task)
  return source ? (reconcileStatementId(source) || taskKey(source)) : ''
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
  const statement = getRecord(detail?.statement) || {}
  return getArray(detail?.details || detail?.rows || statement.details || statement.rows)
}
function reconcileBizType(detail = {}, row = {}) {
  const statement = getRecord(detail?.statement) || {}
  return compactText(firstText(
    row.purchaseType,
    row.purchase_type,
    row.bizType,
    row.biz_type,
    statement.bizType,
    statement.biz_type,
    detail.bizType,
    detail.biz_type
  )).toLowerCase()
}
function reconcileIsOutsourceBizType(value) {
  return ['part_outsource', 'process_outsource', 'outsource'].includes(compactText(value).toLowerCase())
}
function reconcileRowIsOutsource(row = {}) {
  return reconcileIsOutsourceBizType(reconcileBizType(activeReconcileDetail.value, row))
}
function reconcileMoldAssemblyLabel(row = {}) {
  return [
    firstText(row.moldNo, row.mold_no),
    firstText(row.assemblyNo, row.assembly_no)
  ].filter(Boolean).join(' / ') || '-'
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
  const statement = getRecord(detail?.statement) || {}
  const revision = Number(statement.statementRevision ?? statement.statement_revision ?? detail.statementRevision ?? detail.statement_revision)
  return Number.isInteger(revision) && revision > 0 ? revision : 0
}
function reconcileDetailId(row = {}) {
  return firstText(row.id, row.detailId, row.detail_id)
}
function reconcileReviews(detail = {}) {
  return getArray(detail?.detailReviews || detail?.detail_reviews)
}
function reconcileReviewForRow(detail = {}, row = {}) {
  const detailId = reconcileDetailId(row)
  const revision = reconcileStatementRevision(detail)
  return reconcileReviews(detail).find((review) => (
    firstText(review.reviewRole, review.review_role) === 'warehouse'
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
  const rows = reconcileRowsFromDetail(detail)
  return Boolean(detail && rows.every((row) => {
    const review = reconcileReviewForRow(detail, row)
    return review && (review.confirmed === true || review.confirmed === 1 || review.confirmed === '1')
  }))
}
function reconcileReviewGroups(task = {}) {
  const groups = new Map()
  reconcileDetailRows(task).forEach((row, index) => {
    const inboundNo = firstText(row.inboundNo, row.inbound_no)
    const returnNo = firstText(row.returnNo, row.return_no)
    const action = compactText(firstText(row.businessAction, row.business_action, row.businessActionLabel, row.business_action_label))
    const isReturn = Boolean(returnNo) && (!inboundNo || action.includes('return') || action.includes('退'))
    const documentType = isReturn ? '退货单' : '入库单'
    const documentNo = (isReturn ? returnNo : inboundNo) || returnNo || `未关联单据-${index + 1}`
    const key = `${documentType}:${documentNo}`
    if (!groups.has(key)) groups.set(key, { key, documentType, documentNo, rows: [] })
    groups.get(key).rows.push(row)
  })
  return [...groups.values()]
}
function reconcileGroupItemSummary(task = {}, rows = []) {
  const detail = reconcileTaskDetail(task)
  const items = [...new Set(rows.map((row) => {
    if (reconcileIsOutsourceBizType(reconcileBizType(detail, row))) {
      const partNo = firstText(row.partNo, row.part_no)
      const partName = firstText(row.partName, row.part_name)
      return [partNo, partName].filter(Boolean).join(' / ')
    }
    return firstText(row.materialName, row.material_name, row.partName, row.part_name)
  }).filter(Boolean))]
  const label = reconcileIsOutsourceBizType(reconcileBizType(detail, rows[0] || {})) ? '零件' : '物料'
  if (!items.length) return `${label} -`
  const visible = items.slice(0, 3).join('、')
  return items.length > 3 ? `${label}：${visible} 等 ${items.length} 种` : `${label}：${visible}`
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
  return getArray(group.rows).filter((row) => {
    const review = reconcileReviewForRow(detail, row)
    return !(review && (review.confirmed === true || review.confirmed === 1 || review.confirmed === '1'))
  }).length
}
function reconcileDocumentLabel(row = {}) {
  const inboundNo = firstText(row.inboundNo, row.inbound_no)
  const returnNo = firstText(row.returnNo, row.return_no)
  const action = compactText(firstText(row.businessAction, row.business_action, row.businessActionLabel, row.business_action_label))
  const isReturn = Boolean(returnNo) && (!inboundNo || action.includes('return') || action.includes('退'))
  return `${isReturn ? '退货单' : '入库单'} ${isReturn ? returnNo : (inboundNo || returnNo || '-')}`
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
  const names = getArray(step.approverNames || step.approver_names).filter(Boolean)
  return names.join('、') || firstText(step.operatorName, step.operator_name, '暂无更多信息')
}
function reconcileStepStatusLabel(status) {
  const map = {
    pending: '待处理',
    waiting: '未开始',
    not_started: '未开始',
    approved: '已通过',
    completed: '已完成',
    rejected: '已退回'
  }
  return map[compactText(status)] || firstText(status, '未开始')
}
function withSavedReconcileReview(detail = {}, saved = {}) {
  const savedId = firstText(saved.detailId, saved.detail_id)
  const savedRole = firstText(saved.reviewRole, saved.review_role, 'warehouse')
  const current = reconcileReviews(detail).filter((review) => !(
    firstText(review.detailId, review.detail_id) === savedId
    && firstText(review.reviewRole, review.review_role) === savedRole
  ))
  return { ...detail, detailReviews: [...current, saved] }
}
function responseSummary(response) {
  if (!getRecord(response)) return {}
  const data = getRecord(response.data) || {}
  return {
    ...getRecord(response.meta),
    ...getRecord(response.summary),
    ...getRecord(response.overview),
    ...getRecord(response.stats),
    ...data,
    ...getRecord(data.meta),
    ...getRecord(data.summary),
    ...getRecord(data.overview),
    ...getRecord(data.stats)
  }
}

function normalizeMessage(message = {}, fallbackRole = 'assistant') {
  const role = firstText(message.role, message.sender, message.type, fallbackRole)
  return {
    id: firstText(message.id, message.messageId, message.message_id),
    role: role === 'human' ? 'user' : (role === 'assistant' || role === 'user' ? role : fallbackRole),
    content: firstText(message.content, message.displayContent, message.display_content, message.text, message.message),
    createdAt: firstText(message.createdAt, message.created_at, message.time, message.timestamp) || new Date().toISOString(),
    widgets: normalizeMessageWidgets(message),
    uiActions: getArray(message.uiActions || message.ui_actions || message.actions).map(normalizeUiAction).filter(Boolean),
    interaction: normalizeInteraction(message)
  }
}

function normalizeUiAction(action, index = 0) {
  const record = getRecord(action)
  if (!record) return null
  const payload = getRecord(record.payload) || {}
  return {
    ...record,
    id: firstText(record.id, record.key) || `action-${index}`,
    label: firstText(record.label, record.title, record.name),
    title: firstText(record.title, record.label, record.name),
    description: firstText(record.description, record.desc, record.summary),
    prompt: firstText(record.prompt, record.question, record.content, payload.prompt, payload.question, payload.content),
    routePath: firstText(record.routePath, record.route_path, payload.routePath, payload.route_path)
  }
}

function normalizeInteraction(message = {}) {
  const raw = getRecord(message.interaction || message.interaction_request)
  if (!raw) return null
  return {
    ...raw,
    actionType: raw.actionType || raw.action_type || raw.type,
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
  const rows = getArray(record.rows || record.items || record.data)
  const sections = getArray(record.sections).length
    ? getArray(record.sections)
    : (rows.length ? [{ title: record.sectionTitle || record.section_title || record.title || '明细', rows, columns: record.columns || record.tableColumns || record.table_columns }] : [])
  return {
    ...record,
    id: firstText(record.id, record.key) || `widget-${index}`,
    title: firstText(record.title, record.label, record.name),
    subtitle: firstText(record.subtitle, record.description, record.desc),
    message: firstText(record.message, record.summary),
    badge: firstText(record.badge, record.badgeLabel, record.badge_label, record.mode),
    stats: getArray(record.stats || record.metrics || record.summaryItems || record.summary_items),
    sections
  }
}
function messageHasDisplayContent(message) { return Boolean(message.content || message.widgets.length || message.uiActions.length || message.interaction) }
function extractState(response = {}) { return response.state || response.data?.state || response.data || {} }
function applySessionState(state = {}) {
  sessionState.value = getRecord(state) || {}
  sessionId.value = firstText(state.sessionId, state.session_id, sessionId.value)
  messages.value = getArray(state.messages).map((item) => normalizeMessage(item)).filter(messageHasDisplayContent)
  scrollBottom()
}
function normalizeSessionSummary(session = {}) {
  return {
    ...session,
    sessionId: firstText(session.sessionId, session.session_id, session.id),
    title: firstText(session.title, session.name, '仓库人员对话'),
    updatedAt: firstText(session.updatedAt, session.updated_at, session.createdAt, session.created_at) || new Date().toISOString()
  }
}

function isWarehouseResidentSession(session = {}) {
  const title = firstText(
    session.title,
    session.name,
    session.sessionTitle,
    session.session_title,
    session.sessionName,
    session.session_name,
    session.conversationTitle,
    session.conversation_title
  )
  return WAREHOUSE_RESIDENT_SESSION_TITLES.some((residentTitle) => title.includes(residentTitle))
}

function isWarehouseReconcileHistorySession(session = {}) {
  if (isReconcileConversationSession(session)) return true
  const text = [
    session.title,
    session.name,
    session.sessionTitle,
    session.session_title,
    session.conversationTitle,
    session.conversation_title,
    session.businessTitle,
    session.business_title
  ].map((value) => String(value ?? '')).join(' ')
  return /\u5bf9\u8d26|reconcile/i.test(text)
}

function filterWarehouseHistorySessions(sessions = []) {
  return getArray(sessions).filter((session) => (
    !isWarehouseResidentSession(session) && !isWarehouseReconcileHistorySession(session)
  ))
}

function loadLocalSessions() {
  const storedSessions = getArray(uni.getStorageSync(STORAGE_KEY_WAREHOUSE_AI_SESSIONS)).map(normalizeSessionSummary).filter((item) => item.sessionId)
  localSessions.value = filterWarehouseHistorySessions(storedSessions)
  if (localSessions.value.length !== storedSessions.length) saveLocalSessions()
  loadRemoteSessions()
}
async function loadRemoteSessions() {
  const res = await warehouseAiConversationApi.listSidebarSummaries()
  if (res.code === API_CODE_SUCCESS) filterWarehouseHistorySessions(getArray(res.data).map(normalizeSessionSummary).filter((item) => item.sessionId)).forEach(upsertLocalSession)
}
function saveLocalSessions() {
  localSessions.value = filterWarehouseHistorySessions(localSessions.value).slice(0, 30)
  uni.setStorageSync(STORAGE_KEY_WAREHOUSE_AI_SESSIONS, localSessions.value)
}
function upsertLocalSession(session) {
  if (!session.sessionId || isWarehouseResidentSession(session) || isWarehouseReconcileHistorySession(session)) return
  localSessions.value = [session, ...localSessions.value.filter((item) => item.sessionId !== session.sessionId)].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 30)
  saveLocalSessions()
}

async function openTodo() {
  closeSessionDrawer()
  currentMode.value = 'todo'
  await loadResidentSession()
  await loadTodoPage()
}
async function loadResidentSession() {
  loading.value = true
  try {
    const res = await warehouseAiConversationApi.getResidentSession()
    if (res.code === API_CODE_SUCCESS) applySessionState(extractState(res))
  } finally {
    loading.value = false
  }
}
async function loadRoleQueue() {
  const requestSeq = ++roleQueueRequestSeq
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const res = await warehouseAiConversationApi.getRoleQueueSummary(undefined, { itemLimit: 200, forceRefresh: true, syncErpState: true })
    if (requestSeq !== roleQueueRequestSeq) return false
    if (res.code !== API_CODE_SUCCESS) {
      roleQueueError.value = res.message || '加载仓库待办失败'
      return false
    }
    roleQueueSummary.value = res.data || {}
    return true
  } catch (error) {
    if (requestSeq !== roleQueueRequestSeq) return false
    roleQueueError.value = error?.message || '加载仓库待办失败'
    return false
  } finally {
    if (requestSeq === roleQueueRequestSeq) roleQueueLoading.value = false
  }
}
function reconcileResponseData(response) {
  const outer = getRecord(response) || {}
  return getRecord(outer.data) || outer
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
    const result = await warehouseAiConversationApi.getReconcileStatement(reconcileStatementId(task))
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取仓库对账明细失败')
    const detail = reconcileResponseData(result.data)
    if (!getRecord(detail.statement)) throw new Error('对账明细未返回对账单信息')
    reconcileTaskDetails.value = { ...reconcileTaskDetails.value, [key]: detail }
    return detail
  } catch (error) {
    const message = error?.message || '读取仓库对账明细失败'
    reconcileTaskErrors.value = { ...reconcileTaskErrors.value, [key]: message }
    throw error
  } finally {
    reconcileTaskLoadingState.value = { ...reconcileTaskLoadingState.value, [key]: false }
  }
}
async function toggleWarehouseReconcileGroup() {
  warehouseReconcileOpen.value = !warehouseReconcileOpen.value
  if (!warehouseReconcileOpen.value) return
  await Promise.allSettled(warehouseReconcileTasks.value.map((task) => ensureReconcileTaskDetail(task)))
}
async function openReconcilePreview(task) {
  try {
    await ensureReconcileTaskDetail(task)
    activeReconcileTask.value = task
    reconcilePreviewPopup.value?.open?.('bottom')
  } catch (error) {
    toast.showErrorToast(error?.message || '读取仓库对账明细失败')
  }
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
    const result = await warehouseAiConversationApi.downloadReconcileStatement(statementId)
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
    const result = await warehouseAiConversationApi.getReconcileStatementDetailDocumentChain(statementId, detailId)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取对账单据链失败')
    const payload = reconcileResponseData(result.data)
    const chain = getRecord(payload.chain) || {}
    const authoritativeRow = {
      ...row,
      ...(getRecord(payload.detail) || {})
    }
    reconcileChainRow.value = authoritativeRow
    reconcileChainNodes.value = buildReconcileDocumentChain(
      authoritativeRow,
      getArray(chain.nodes || payload.nodes),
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
function initializeReconcileReviewRemarks(detail = {}) {
  const revision = reconcileStatementRevision(detail)
  const remarks = {}
  reconcileReviews(detail).forEach((review) => {
    if (
      firstText(review.reviewRole, review.review_role) === 'warehouse'
      && Number(review.statementRevision ?? review.statement_revision) === revision
    ) {
      const detailId = firstText(review.detailId, review.detail_id)
      if (detailId) remarks[detailId] = firstText(review.remark)
    }
  })
  reconcileReviewRemarks.value = remarks
}
async function openReconcileReview(task) {
  try {
    const detail = await ensureReconcileTaskDetail(task)
    activeReconcileTask.value = task
    initializeReconcileReviewRemarks(detail)
    reconcileReviewPopup.value?.open?.('bottom')
  } catch (error) {
    toast.showErrorToast(error?.message || '读取仓库对账明细失败')
  }
}
async function handleReconcilePrimaryAction(task) {
  try {
    await ensureReconcileTaskDetail(task)
    if (reconcileTaskReviewed(task)) {
      activeReconcileTask.value = task
      await approveActiveReconcile()
      return
    }
    await openReconcileReview(task)
  } catch (error) {
    toast.showErrorToast(error?.message || '读取仓库对账明细失败')
  }
}
function closeReconcileReview() {
  reconcileReviewPopup.value?.close?.()
}
function reconcileRowSaving(row = {}) {
  return Boolean(reconcileRowSavingState.value[reconcileDetailId(row)])
}
async function saveReconcileRow(row, confirmed = true) {
  const task = activeReconcileTask.value
  const detail = activeReconcileDetail.value
  const detailId = reconcileDetailId(row)
  const statementId = reconcileStatementId(task)
  const revision = reconcileStatementRevision(detail)
  const remark = String(reconcileReviewRemarks.value[detailId] || '').trim()
  if (!task || !detailId || !statementId || !revision) {
    toast.showErrorToast('当前对账复核缺少业务标识或版本信息')
    return false
  }
  if (!confirmed && !remark) {
    toast.showErrorToast('有异议并退回时必须填写仓库意见')
    return false
  }
  reconcileRowSavingState.value = { ...reconcileRowSavingState.value, [detailId]: true }
  try {
    const result = await warehouseAiConversationApi.saveReconcileStatementDetailReview(statementId, detailId, {
      businessRevision: revision,
      remark,
      confirmed
    })
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '保存仓库复核失败')
    const saved = reconcileResponseData(result.data)
    const key = reconcileTaskStateKey(task)
    reconcileTaskDetails.value = {
      ...reconcileTaskDetails.value,
      [key]: withSavedReconcileReview(detail, saved)
    }
    if (!confirmed) {
      const rejected = await submitActiveReconcileAction('reject', remark)
      if (rejected) {
        closeReconcileReview()
        toast.showSuccessToast('该行异议已保存，对账单已退回')
      }
    }
    return true
  } catch (error) {
    toast.showErrorToast(error?.message || '保存仓库复核失败')
    return false
  } finally {
    reconcileRowSavingState.value = { ...reconcileRowSavingState.value, [detailId]: false }
  }
}
async function confirmAllReconcileRows() {
  const task = activeReconcileTask.value
  if (reconcileTaskSubmitting(task) || !activeReconcileMissingRows.value.length) return
  setReconcileTaskSubmitting(task, 'review-all')
  try {
    for (const row of [...activeReconcileMissingRows.value]) {
      const saved = await saveReconcileRow(row, true)
      if (!saved) return
    }
    toast.showSuccessToast('仓库明细已全部无异议确认')
  } finally {
    setReconcileTaskSubmitting(task)
  }
}
async function submitActiveReconcileAction(action, comment = '') {
  const task = activeReconcileTask.value
  const detail = activeReconcileDetail.value
  const taskId = reconcileWorkflowTaskId(task)
  const revision = reconcileStatementRevision(detail)
  if (!taskId || !revision) {
    toast.showErrorToast('当前对账待办缺少审批任务或版本信息')
    return false
  }
  if (reconcileTaskSubmitting(task)) return false
  setReconcileTaskSubmitting(task, action)
  try {
    const authority = await assertAgentReconcileAction({ statementId: reconcileStatementId(task), taskId, roleKey: 'warehouse_user', action })
    const result = await warehouseAiConversationApi.submitReconcileWorkflowTask(taskId, action, {
      businessRevision: authority.businessRevision,
      comment: comment || (action === 'approve' ? '同意' : '')
    })
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '仓库对账审批提交失败')
    const key = reconcileTaskStateKey(task)
    const nextDetails = { ...reconcileTaskDetails.value }
    delete nextDetails[key]
    reconcileTaskDetails.value = nextDetails
    await loadRoleQueue()
    return true
  } catch (error) {
    toast.showErrorToast(reconcileWorkflowErrorMessage(error, '仓库对账审批提交失败'))
    return false
  } finally {
    setReconcileTaskSubmitting(task)
  }
}
async function approveActiveReconcile() {
  if (activeReconcileMissingRows.value.length) {
    toast.showErrorToast('请先完成仓库入库/退货流水逐条复核')
    return
  }
  const submitted = await submitActiveReconcileAction('approve', '同意')
  if (!submitted) return
  closeReconcileReview()
  toast.showSuccessToast('仓库对账已确认，待办已刷新')
}
async function openReconcileReject(task) {
  try {
    const detail = await ensureReconcileTaskDetail(task)
    if (!reconcileStatementRevision(detail)) throw new Error('当前对账单缺少版本信息')
    activeReconcileTask.value = task
    reconcileRejectReason.value = ''
    reconcileRejectPopup.value?.open?.('center')
  } catch (error) {
    toast.showErrorToast(error?.message || '读取仓库对账明细失败')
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
  await loadRoleQueue()
}

async function openOrderCenter() {
  closeSessionDrawer()
  currentMode.value = 'orderCenter'
  await refreshOrderCenter()
}
async function refreshOrderCenter() {
  orderTraceLoading.value = true
  orderTraceError.value = ''
  try {
    const res = await warehouseAiConversationApi.listProcurementTraces({
      q: orderTraceQuery.value || null,
      limit: orderTraceQuery.value ? 80 : 160,
      include_reconcile: orderTraceView.value !== 'active',
      reconcile_only: orderTraceView.value === 'reconciled',
      shipment_status: orderTraceShipmentStatus.value === 'all' ? null : orderTraceShipmentStatus.value
    })
    if (res.code !== API_CODE_SUCCESS) {
      orderTraceRows.value = []
      orderTraceSummary.value = {}
      orderTraceError.value = res.message || '订单中心加载失败'
      return
    }
    orderTraceSummary.value = responseSummary(res.data)
    orderTraceRows.value = responseRows(res.data)
    if (!orderTraceRows.value.some((row) => traceKey(row) === selectedTraceKey.value)) selectedTraceKey.value = ''
    if (!orderTraceGroups.value.some((group) => group.key === expandedTraceGroupKey.value)) expandedTraceGroupKey.value = ''
  } finally {
    orderTraceLoading.value = false
  }
}
function selectTrace(trace = {}) {
  const key = traceKey(trace)
  selectedTraceKey.value = selectedTraceKey.value === key ? '' : key
}
function toggleTraceGroup(key) {
  expandedTraceGroupKey.value = expandedTraceGroupKey.value === key ? '' : key
  selectedTraceKey.value = ''
}
function applyOrderTraceQuery() {
  orderTraceQuery.value = compactText(orderTraceQueryDraft.value)
  refreshOrderCenter()
}
function changeOrderTraceView(event) {
  orderTraceView.value = orderTraceViewOptions[Number(event.detail.value)]?.value || 'all'
  refreshOrderCenter()
}
function changeOrderTraceShipment(event) {
  orderTraceShipmentStatus.value = orderTraceShipmentOptions[Number(event.detail.value)]?.value || 'all'
  refreshOrderCenter()
}

function startNewChat() {
  closeSessionDrawer()
  currentMode.value = 'chat'
  sessionId.value = ''
  sessionState.value = {}
  messages.value = []
  inputText.value = ''
  scrollBottom()
}
async function openHistorySession(item) {
  if (!item.sessionId || isWarehouseResidentSession(item) || isWarehouseReconcileHistorySession(item)) {
    if (item.sessionId) {
      localSessions.value = localSessions.value.filter((session) => session.sessionId !== item.sessionId)
      saveLocalSessions()
    }
    return
  }
  currentMode.value = 'chat'
  sessionId.value = item.sessionId
  closeSessionDrawer()
  loading.value = true
  try {
    const res = await warehouseAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载会话失败')
      return
    }
    applySessionState(extractState(res))
    upsertLocalSession({ ...item, updatedAt: new Date().toISOString() })
  } finally {
    loading.value = false
  }
}
async function deleteHistorySession(item) {
  if (!item.sessionId) return
  const res = await warehouseAiConversationApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS && !String(res.message || '').includes('SESSION_NOT_FOUND')) {
    toast.showErrorToast(res.message || '删除会话失败')
    return
  }
  localSessions.value = localSessions.value.filter((session) => session.sessionId !== item.sessionId)
  saveLocalSessions()
  if (sessionId.value === item.sessionId) startNewChat()
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || sending.value) return
  inputText.value = ''
  messages.value = [...messages.value, normalizeMessage({ role: 'user', content, createdAt: new Date().toISOString() }, 'user')]
  sending.value = true
  scrollBottom()
  try {
    if (!sessionId.value) {
      const created = await warehouseAiConversationApi.createChatSession(content.slice(0, 30) || '仓库人员对话')
      if (created.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(created.message || '创建会话失败')
        return
      }
      const state = extractState(created)
      sessionId.value = firstText(state.sessionId, state.session_id, created.data?.sessionId, created.data?.session_id)
      upsertLocalSession({ sessionId: sessionId.value, title: content.slice(0, 30) || '仓库人员对话', updatedAt: new Date().toISOString() })
    }
    const res = await warehouseAiConversationApi.sendMessage(sessionId.value, content, [])
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || 'AI 回复失败')
      return
    }
    const refreshed = await refreshCurrentSessionMessages()
    if (!refreshed) {
      const fallback = normalizeMessage({
        role: 'assistant',
        content: firstText(res.data?.assistant_message, res.data?.assistantMessage, res.data?.message),
        createdAt: new Date().toISOString(),
        uiActions: res.data?.ui_actions || res.data?.uiActions || [],
        interaction: res.data?.interaction || res.data?.interaction_request || null
      })
      if (messageHasDisplayContent(fallback)) messages.value = [...messages.value, fallback]
    }
    upsertLocalSession({ sessionId: sessionId.value, title: localSessions.value.find((item) => item.sessionId === sessionId.value)?.title || content.slice(0, 30) || '仓库人员对话', updatedAt: new Date().toISOString() })
    scrollBottom()
  } finally {
    sending.value = false
  }
}
async function refreshCurrentSessionMessages() {
  if (!sessionId.value) return false
  const res = await warehouseAiConversationApi.getSession(sessionId.value)
  if (res.code !== API_CODE_SUCCESS) return false
  applySessionState(extractState(res))
  return true
}

function openSessionDrawer() { sessionDrawer.value?.open?.() }
function closeSessionDrawer() { sessionDrawer.value?.close?.() }
function taskKey(task) { return firstText(task?.id, task?.source_biz_id, task?.title, JSON.stringify(task || {}).slice(0, 80)) }
function taskPayload(task = {}) {
  const payload = getRecord(task?.payload) || {}
  const warehousePayload = getRecord(payload.warehouse) || {}
  if (!Object.keys(warehousePayload).length) return payload
  // Role-queue records may keep warehouse fields in payload.warehouse while the
  // delivery header and lines remain at the root. Both are required for the
  // raw-material inbound dialog, so do not discard either side.
  const { warehouse, ...rootPayload } = payload
  return { ...rootPayload, ...warehousePayload }
}
function isWarehouseMaterialHandoffTask(task = {}) {
  const type = compactText(task?.task_type || task?.taskType || task?.kind).toLowerCase()
  return ['production_material_handoff_batch', 'production_warehouse_material_confirmation_batch'].includes(type)
    && compactText(taskPayload(task).stage).toLowerCase() === 'warehouse'
}
function warehouseHandoffRows(task, ...keys) {
  const payload = taskPayload(task)
  for (const key of keys) {
    if (Array.isArray(payload[key])) return payload[key].filter((item) => Number(item?.id ?? item?.task_id) > 0)
  }
  return []
}
function warehouseHandoffPendingItems(task) { return warehouseHandoffRows(task, 'items') }
function warehouseHandoffPreviewItems(task) { return warehouseHandoffRows(task, 'previews', 'previewItems', 'preview_items') }
function warehouseHandoffHistoryItems(task) { return warehouseHandoffRows(task, 'history') }
function warehouseHandoffFinishedItems(task) { return warehouseHandoffRows(task, 'finishedInboundItems', 'finished_inbound_items') }
function warehouseHandoffFinishedHistory(task) { return warehouseHandoffRows(task, 'finishedInboundHistory', 'finished_inbound_history') }
function warehouseHandoffItemId(item = {}) { return Number(item.id ?? item.task_id) || 0 }
function warehouseHandoffItemField(item = {}, camel, snake, fallback = '') { return item[camel] ?? item[snake] ?? fallback }
function warehouseHandoffRecordType(item = {}) {
  return compactText(warehouseHandoffItemField(item, 'sourceRecordType', 'source_record_type') || warehouseHandoffItemField(item, 'recordType', 'record_type')).toLowerCase()
}
function warehouseHandoffCategoryLabel(item = {}) {
  return warehouseHandoffRecordType(item) === 'outsource_supplier_dispatch' ? '委外发货' : '备料'
}
// 仓储二次确认必须能看出这条待办来自哪张委外单、哪个委外项目，
// 否则同一模具下多条备料无法判断先后与归属。
function warehouseHandoffOutsourceText(item = {}) {
  const orderNo = compactText(
    warehouseHandoffItemField(item, 'outsourceOrderNo', 'outsource_order_no')
    || warehouseHandoffItemField(item, 'sourceOutsourceOrderNo', 'source_outsource_order_no')
  )
  const projectNo = compactText(warehouseHandoffItemField(item, 'projectNo', 'project_no'))
  if (!orderNo && !projectNo) return '-'
  return [orderNo ? `委外单 ${orderNo}` : '', projectNo ? `项目 ${projectNo}` : ''].filter(Boolean).join(' · ')
}
function warehouseHandoffTaskStateKey(task, suffix) { return `${taskKey(task)}::${suffix}` }
function warehouseHandoffSectionOpen(task, section) {
  return warehouseHandoffSections.value[warehouseHandoffTaskStateKey(task, section)] !== false
}
function toggleWarehouseHandoffSection(task, section) {
  const key = warehouseHandoffTaskStateKey(task, section)
  warehouseHandoffSections.value = { ...warehouseHandoffSections.value, [key]: !warehouseHandoffSectionOpen(task, section) }
}
function warehouseHandoffCategoryOpen(task, category) {
  return Boolean(warehouseHandoffCategoryState.value[warehouseHandoffTaskStateKey(task, category)])
}
function toggleWarehouseHandoffCategory(task, category) {
  const key = warehouseHandoffTaskStateKey(task, category)
  warehouseHandoffCategoryState.value = { ...warehouseHandoffCategoryState.value, [key]: !warehouseHandoffCategoryOpen(task, category) }
}
function warehouseHandoffTreeNodeOpen(task, nodeKey, defaultOpen = false) {
  const key = warehouseHandoffTaskStateKey(task, `tree:${nodeKey}`)
  return warehouseHandoffTreeState.value[key] == null ? defaultOpen : Boolean(warehouseHandoffTreeState.value[key])
}
function toggleWarehouseHandoffTreeNode(task, nodeKey, defaultOpen = false) {
  const key = warehouseHandoffTaskStateKey(task, `tree:${nodeKey}`)
  warehouseHandoffTreeState.value = { ...warehouseHandoffTreeState.value, [key]: !warehouseHandoffTreeNodeOpen(task, nodeKey, defaultOpen) }
}
function warehouseHandoffItemKey(category, item) { return `${category}:${warehouseHandoffItemId(item)}` }
function warehouseHandoffItemSelected(category, item) { return Boolean(warehouseHandoffSelections.value[warehouseHandoffItemKey(category, item)]) }
function toggleWarehouseHandoffItem(category, item) {
  if (warehouseHandoffSubmitting.value) return
  const key = warehouseHandoffItemKey(category, item)
  warehouseHandoffSelections.value = { ...warehouseHandoffSelections.value, [key]: !warehouseHandoffSelections.value[key] }
}
function warehouseHandoffRecordsSelected(category, records = []) {
  return records.length > 0 && records.every((item) => warehouseHandoffItemSelected(category, item))
}
function warehouseHandoffSelectedRecordCount(category, records = []) {
  return records.filter((item) => warehouseHandoffItemSelected(category, item)).length
}
function toggleWarehouseHandoffRecords(category, records = []) {
  if (warehouseHandoffSubmitting.value || !records.length) return
  const nextSelected = !warehouseHandoffRecordsSelected(category, records)
  const next = { ...warehouseHandoffSelections.value }
  records.forEach((item) => { next[warehouseHandoffItemKey(category, item)] = nextSelected })
  warehouseHandoffSelections.value = next
}
function warehouseHandoffProject(item = {}) {
  return firstText(item.projectNo, item.project_no, item.projectCode, item.project_code, item.projectName, item.project_name, '未归属项目')
}
function warehouseHandoffMold(item = {}) {
  return firstText(item.moldCode, item.mold_code, item.moldNo, item.mold_no, item.moldName, item.mold_name, '未归属模具')
}
function warehouseHandoffMaterialLines(item = {}) {
  return getArray(item.materials).length ? getArray(item.materials) : getArray(item.material_lines)
}
function warehouseHandoffPriority(item = {}) {
  return firstText(item.priorityRank, item.priority_rank, item.priority, '-')
}
function warehouseHandoffDueTime(item = {}) {
  return firstText(item.dueTime, item.due_time)
}
function warehouseHandoffScheduleStart(item = {}) {
  return firstText(item.scheduleStart, item.schedule_start)
}
function warehouseHandoffScheduleEnd(item = {}) {
  return firstText(item.scheduleEnd, item.schedule_end)
}
function warehouseHandoffNoticeStart(item = {}) {
  return firstText(item.noticeWindowStart, item.notice_window_start, item.scheduleStart, item.schedule_start)
}
function warehouseHandoffNoticeEnd(item = {}) {
  return firstText(item.noticeWindowEnd, item.notice_window_end, item.scheduleEnd, item.schedule_end)
}
function warehouseHandoffPartMeta(item = {}) {
  const material = warehouseHandoffMaterialLines(item).find((line) => firstText(line.partNo, line.part_no, line.partName, line.part_name)) || {}
  const transfer = getRecord(item.machineTransfer || item.machine_transfer) || {}
  const partNo = firstText(item.partNo, item.part_no, transfer.partNo, transfer.part_no, material.partNo, material.part_no, '未归属零件')
  const partName = firstText(item.partName, item.part_name, material.partName, material.part_name, partNo)
  return { partNo, partName }
}
function warehouseHandoffPartLabel(item = {}) {
  const { partNo, partName } = warehouseHandoffPartMeta(item)
  return partNo !== '未归属零件' && partName !== partNo ? `${partNo} / ${partName}` : partNo
}
function warehouseHandoffPendingProjects(records = [], parentKey = 'preparation') {
  const projects = new Map()
  records.forEach((item) => {
    const projectNo = warehouseHandoffProject(item)
    if (!projects.has(projectNo)) projects.set(projectNo, [])
    projects.get(projectNo).push(item)
  })
  return [...projects.entries()].map(([projectNo, projectRecords]) => {
    const projectKey = `${parentKey}::project::${projectNo}`
    const molds = new Map()
    projectRecords.forEach((item) => {
      const moldNo = warehouseHandoffMold(item)
      if (!molds.has(moldNo)) molds.set(moldNo, [])
      molds.get(moldNo).push(item)
    })
    return {
      key: projectKey,
      projectNo,
      records: projectRecords,
      molds: [...molds.entries()].map(([moldNo, moldRecords]) => {
        const moldKey = `${projectKey}::mold::${moldNo}`
        const parts = new Map()
        moldRecords.forEach((item) => {
          const meta = warehouseHandoffPartMeta(item)
          if (!parts.has(meta.partNo)) parts.set(meta.partNo, [])
          parts.get(meta.partNo).push(item)
        })
        return {
          key: moldKey,
          moldNo,
          records: moldRecords,
          parts: [...parts.entries()].map(([partNo, partRecords]) => ({
            key: `${moldKey}::part::${partNo}`,
            partNo,
            label: warehouseHandoffPartLabel(partRecords[0]),
            records: partRecords
          }))
        }
      })
    }
  })
}
function warehouseHandoffShiftLabel(item = {}) {
  const explicit = firstText(item.shiftLabel, item.shift_label)
  if (explicit) return explicit
  const bucket = firstText(item.noticeBucket, item.notice_bucket)
  if (bucket === 'night_shift') return '夜班班次领料'
  if (bucket === 'day_shift_current' || bucket === 'next_day_shift') return '白班班次领料'
  return firstText(item.noticeBucketLabel, item.notice_bucket_label, '班次领料')
}
function warehouseHandoffItemUrgent(item = {}) {
  return Boolean(item.isUrgent ?? item.is_urgent) || Number(item.noticePriority ?? item.notice_priority) === 1
}
function warehouseHandoffPreparationGroups(task) {
  const groups = new Map()
  warehouseHandoffPendingItems(task)
    .filter((item) => warehouseHandoffCategoryLabel(item) === '备料')
    .forEach((item) => {
      const bucket = firstText(item.noticeBucket, item.notice_bucket, 'other')
      const key = [bucket, warehouseHandoffNoticeStart(item) || 'unknown-start', warehouseHandoffNoticeEnd(item) || 'unknown-end'].join('::')
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(item)
    })
  const order = ['day_shift_current', 'night_shift', 'next_day_shift']
  return [...groups.entries()].map(([key, records]) => ({
    key: `shift::${key}`,
    bucket: firstText(records[0]?.noticeBucket, records[0]?.notice_bucket, 'other'),
    label: warehouseHandoffShiftLabel(records[0]),
    urgent: records.some(warehouseHandoffItemUrgent),
    moldCount: new Set(records.map(warehouseHandoffMold)).size,
    records,
    projects: warehouseHandoffPendingProjects(records, `shift::${key}`)
  })).sort((left, right) => {
    const leftIndex = order.indexOf(left.bucket)
    const rightIndex = order.indexOf(right.bucket)
    return (leftIndex < 0 ? 99 : leftIndex) - (rightIndex < 0 ? 99 : rightIndex)
      || warehouseHandoffNoticeStart(left.records[0]).localeCompare(warehouseHandoffNoticeStart(right.records[0]))
  })
}
function warehouseHandoffPreviewGroups(task) {
  const groups = new Map()
  warehouseHandoffPreviewItems(task).forEach((item) => {
    const key = [
      firstText(item.noticeBucket, item.notice_bucket, 'preparation'),
      firstText(item.noticeWindowStart, item.notice_window_start, item.scheduleStart, item.schedule_start, 'start'),
      firstText(item.noticeWindowEnd, item.notice_window_end, item.scheduleEnd, item.schedule_end, 'end')
    ].join('::')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  })
  return [...groups.entries()].map(([key, items]) => {
    const priorities = items.map((item) => Number(item.priorityRank ?? item.priority_rank ?? item.priority)).filter((value) => Number.isFinite(value) && value > 0)
    const dueTimes = items.map((item) => firstText(item.dueTime, item.due_time)).filter(Boolean).sort()
    const starts = items.map((item) => firstText(item.noticeWindowStart, item.notice_window_start, item.scheduleStart, item.schedule_start)).filter(Boolean).sort()
    const ends = items.map((item) => firstText(item.noticeWindowEnd, item.notice_window_end, item.scheduleEnd, item.schedule_end)).filter(Boolean).sort()
    return {
      key,
      label: firstText(items[0]?.noticeBucketLabel, items[0]?.notice_bucket_label, '班次备料'),
      priority: priorities.length ? Math.min(...priorities) : '-',
      moldCount: new Set(items.map(warehouseHandoffMold)).size,
      materialCount: items.reduce((sum, item) => sum + warehouseHandoffMaterialLines(item).length, 0),
      dueTime: dueTimes[0] || '',
      scheduleStart: starts[0] || '',
      scheduleEnd: ends[ends.length - 1] || ''
    }
  })
}
function warehouseHandoffNoticeCount(task, bucket) {
  return warehouseHandoffPreviewItems(task).filter((item) => firstText(item.noticeBucket, item.notice_bucket) === bucket).length
}
function warehouseHandoffPendingCount(task) {
  return warehouseHandoffPendingItems(task).length + warehouseHandoffFinishedItems(task).length
}
function warehouseHandoffCategorySummary(items, finished = false) {
  const projects = new Set(items.map(warehouseHandoffProject)).size
  if (finished) return `${items.length} 项待办，${projects} 个项目`
  const molds = new Set(items.map(warehouseHandoffMold)).size
  return `${projects} 个项目，${molds} 个模具，${items.length} 项待办`
}
function warehouseHandoffCategories(task) {
  const pending = warehouseHandoffPendingItems(task)
  const preparation = pending.filter((item) => warehouseHandoffCategoryLabel(item) === '备料')
  const outsource = pending.filter((item) => warehouseHandoffCategoryLabel(item) === '委外发货')
  const finished = warehouseHandoffFinishedItems(task)
  return [
    { key: 'material', label: '备料', items: preparation, summary: warehouseHandoffCategorySummary(preparation) },
    { key: 'material', stateKey: 'outsource', label: '委外发货', items: outsource, summary: warehouseHandoffCategorySummary(outsource) },
    { key: 'finished', label: '成品入库', items: finished, summary: warehouseHandoffCategorySummary(finished, true) }
  ].map((category) => ({ ...category, key: category.stateKey || category.key, submitKind: category.key }))
}
function warehouseHandoffItemTitle(category, item = {}) {
  if (category === 'finished') {
    return [firstText(item.partNo, item.part_no), firstText(item.partName, item.part_name)].filter(Boolean).join(' / ') || `成品入库 ${warehouseHandoffItemId(item)}`
  }
  return [warehouseHandoffProject(item), warehouseHandoffMold(item), firstText(item.partNo, item.part_no, item.partName, item.part_name)].filter(Boolean).join(' · ')
}
function warehouseHandoffItemSummary(category, item = {}) {
  if (category === 'finished') {
    const quantity = firstText(item.quantity, item.qty, '0')
    return `工单 ${firstText(item.sourceOrderNo, item.source_order_no, '-')} · 数量 ${quantity}${firstText(item.unit)}`
  }
  const materialCount = warehouseHandoffMaterialLines(item).length
  return `${warehouseHandoffCategoryLabel(item)} · ${materialCount} 项物料 · 物料人员 ${firstText(item.materialHandlerName, item.material_handler_name, '-')}`
}
function warehouseHandoffHistoryRows(task) {
  const handoffRows = warehouseHandoffHistoryItems(task).map((item) => {
    const recordType = warehouseHandoffRecordType(item)
    let action = '完成仓储二次确认'
    if (item.historyOnly || item.history_only || recordType === 'history_record') action = '记录仓储处理'
    else if (recordType === 'outsource_supplier_dispatch') action = '确认委外零件发货'
    else if (recordType === 'machine_transfer') action = '确认机台物料切换'
    return {
      key: `handoff-${warehouseHandoffItemId(item)}-${firstText(item.warehouseHandledAt, item.warehouse_handled_at)}`,
      action,
      result: '已完成',
      title: [warehouseHandoffProject(item), warehouseHandoffMold(item)].join(' · '),
      handler: firstText(item.warehouseHandlerName, item.warehouse_handler_name, '仓储人员'),
      handledAt: firstText(item.warehouseHandledAt, item.warehouse_handled_at, item.updatedAt, item.updated_at)
    }
  })
  const finishedRows = warehouseHandoffFinishedHistory(task).map((item) => ({
    key: `finished-${warehouseHandoffItemId(item)}-${firstText(item.warehouseHandledAt, item.warehouse_handled_at)}`,
    action: '确认成品入库',
    result: '已生成成品库存',
    title: [warehouseHandoffProject(item), warehouseHandoffMold(item), firstText(item.partNo, item.part_no, item.partName, item.part_name)].filter(Boolean).join(' · '),
    handler: firstText(item.warehouseHandlerName, item.warehouse_handler_name, '仓储人员'),
    handledAt: firstText(item.warehouseHandledAt, item.warehouse_handled_at, item.updatedAt, item.updated_at)
  }))
  return [...handoffRows, ...finishedRows].sort((left, right) => right.handledAt.localeCompare(left.handledAt))
}
function warehouseHandoffHistoryDate(value) {
  const match = compactText(value).replace('T', ' ').match(/(\d{4})[-/](\d{2})[-/](\d{2})/)
  return match ? `${match[1]}/${match[2]}/${match[3]}` : '时间未记录'
}
function warehouseHandoffHistoryGroups(task) {
  const groups = new Map()
  warehouseHandoffHistoryRows(task).forEach((row) => {
    const date = warehouseHandoffHistoryDate(row.handledAt)
    if (!groups.has(date)) groups.set(date, [])
    groups.get(date).push(row)
  })
  return [...groups.entries()].map(([date, rows]) => ({ date, rows }))
}
function warehouseHandoffHistoryOpen(task, date, index) {
  const key = warehouseHandoffTaskStateKey(task, `history:${date}`)
  return warehouseHandoffHistoryState.value[key] == null ? index === 0 : Boolean(warehouseHandoffHistoryState.value[key])
}
function toggleWarehouseHandoffHistory(task, date, index) {
  const key = warehouseHandoffTaskStateKey(task, `history:${date}`)
  warehouseHandoffHistoryState.value = { ...warehouseHandoffHistoryState.value, [key]: !warehouseHandoffHistoryOpen(task, date, index) }
}
function formatHandoffTime(value) {
  const text = compactText(value).replace('T', ' ')
  return text ? text.slice(0, 16).replaceAll('-', '/') : '-'
}
function formatHandoffRange(start, end) { return start || end ? `${formatHandoffTime(start)} ~ ${formatHandoffTime(end)}` : '-' }
function warehouseHandoffMaterialLineApiKey(line = {}, index = 0) {
  return firstText(
    line.lineKey,
    line.line_key,
    [
      firstText(line.partNo, line.part_no, line.partName, line.part_name, 'part'),
      firstText(line.materialNo, line.material_no, line.materialName, line.material_name, 'material'),
      index
    ].join(':')
  )
}
function warehouseHandoffMaterialLineSelected(row = {}) {
  return Boolean(warehouseHandoffMaterialSelections.value[row.selectionKey])
}
function toggleWarehouseHandoffMaterialLine(row = {}) {
  if (warehouseHandoffSubmitting.value || !row.selectionKey) return
  warehouseHandoffMaterialSelections.value = {
    ...warehouseHandoffMaterialSelections.value,
    [row.selectionKey]: !warehouseHandoffMaterialSelections.value[row.selectionKey]
  }
}
function warehouseHandoffMaterialMoldOpen(key) {
  return Boolean(warehouseHandoffMaterialMoldState.value[key])
}
function toggleWarehouseHandoffMaterialMold(key) {
  warehouseHandoffMaterialMoldState.value = {
    ...warehouseHandoffMaterialMoldState.value,
    [key]: !warehouseHandoffMaterialMoldOpen(key)
  }
}
function warehouseHandoffMaterialGroupSelectedCount(group = {}) {
  return getArray(group.rows).filter(warehouseHandoffMaterialLineSelected).length
}
function warehouseHandoffMaterialGroupSelected(group = {}) {
  return getArray(group.rows).length > 0 && warehouseHandoffMaterialGroupSelectedCount(group) === group.rows.length
}
function toggleWarehouseHandoffMaterialGroup(group = {}) {
  if (warehouseHandoffSubmitting.value || !getArray(group.rows).length) return
  const selected = !warehouseHandoffMaterialGroupSelected(group)
  const next = { ...warehouseHandoffMaterialSelections.value }
  group.rows.forEach((row) => { next[row.selectionKey] = selected })
  warehouseHandoffMaterialSelections.value = next
}
function warehouseHandoffMaterialLineCode(line = {}) {
  return firstText(line.materialCode, line.material_code, line.materialNo, line.material_no, line.materialNumber, line.material_number, line.code, line.itemCode, line.item_code, '-')
}
function warehouseHandoffMaterialLineDisplay(line = {}) {
  const name = firstText(line.materialName, line.material_name, line.material, line.name, line.itemName, line.item_name, '-')
  const code = warehouseHandoffMaterialLineCode(line)
  if (name !== '-' && code !== '-') return `${name}（${code}）`
  return name !== '-' ? name : code
}
function warehouseHandoffMaterialLineQuantity(line = {}) {
  return firstText(line.requiredQuantity, line.required_quantity, line.quantity, line.qty, line.demandQuantity, line.demand_quantity, '-')
}
function warehouseHandoffMaterialLineQuantityLabel(line = {}) {
  const quantity = warehouseHandoffMaterialLineQuantity(line)
  return quantity === '-' ? '-' : `数量 ${quantity}`
}
function warehouseHandoffMaterialLinePart(line = {}, item = {}, index = 0) {
  const itemMeta = warehouseHandoffPartMeta(item)
  const name = firstText(line.partName, line.part_name, line.partNameCn, line.part_name_cn, line.part, line.componentName, line.component_name, itemMeta.partName, '-')
  const code = firstText(line.partNo, line.part_no, line.partCode, line.part_code, line.componentCode, line.component_code, itemMeta.partNo, '-')
  if (name !== '-' && code !== '-' && !String(name).includes(String(code))) return `${name}（${code}）`
  if (name !== '-') return name
  if (code !== '-') return code
  return `物料 ${index + 1}`
}
function warehouseHandoffMaterialLineSchedule(line = {}, item = {}) {
  const start = firstText(line.processStartTime, line.process_start_time, line.scheduleStart, line.schedule_start, line.startTime, line.start_time, item.scheduleStart, item.schedule_start)
  const end = firstText(line.processEndTime, line.process_end_time, line.scheduleEnd, line.schedule_end, line.endTime, line.end_time, item.scheduleEnd, item.schedule_end)
  return start && end ? `${formatHandoffTime(start)} ~ ${formatHandoffTime(end)}` : firstText(line.processTime, line.process_time, line.scheduleTime, line.schedule_time, '-')
}
function openWarehouseHandoffMaterialDetails(item) {
  activeWarehouseHandoffMaterialItems.value = [item]
  warehouseHandoffMaterialSelections.value = {}
  const firstMoldKey = warehouseHandoffMold(item)
  warehouseHandoffMaterialMoldState.value = firstMoldKey ? { [firstMoldKey]: true } : {}
  nextTick(() => warehouseHandoffMaterialPopup.value?.open?.())
}
function closeWarehouseHandoffMaterialDetails() {
  warehouseHandoffMaterialPopup.value?.close?.()
  activeWarehouseHandoffMaterialItems.value = []
  warehouseHandoffMaterialSelections.value = {}
  warehouseHandoffMaterialMoldState.value = {}
}
async function submitWarehouseHandoffMaterialLines() {
  if (!warehouseHandoffMaterialSelectedCount.value || warehouseHandoffSubmitting.value) return
  const materialSelections = activeWarehouseHandoffMaterialItems.value.map((item) => ({
    taskId: warehouseHandoffItemId(item),
    materialKeys: warehouseHandoffMaterialRows.value
      .filter((row) => row.item === item && warehouseHandoffMaterialLineSelected(row))
      .map((row) => row.apiKey)
  })).filter((selection) => selection.taskId > 0 && selection.materialKeys.length > 0)
  const taskIds = materialSelections.map((selection) => selection.taskId)
  if (!taskIds.length) return
  warehouseHandoffSubmitting.value = true
  try {
    const response = await warehouseAiConversationApi.confirmMaterialHandoffTasks(taskIds, materialSelections)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '物料明细确认失败')
    const next = { ...warehouseHandoffSelections.value }
    taskIds.forEach((id) => { delete next[`material:${id}`] })
    warehouseHandoffSelections.value = next
    toast.showSuccessToast(`已确认 ${warehouseHandoffMaterialSelectedCount.value} 项物料`)
    closeWarehouseHandoffMaterialDetails()
    await loadTodoPage()
  } catch (error) {
    toast.showErrorToast(error?.message || '物料明细确认失败')
  } finally {
    warehouseHandoffSubmitting.value = false
  }
}
async function submitWarehouseHandoffTasks() {
  if (!warehouseHandoffSelectedCount.value || warehouseHandoffSubmitting.value) return
  const selectedKeys = Object.entries(warehouseHandoffSelections.value).filter(([, selected]) => selected).map(([key]) => key)
  const handoffIds = selectedKeys.filter((key) => !key.startsWith('finished:')).map((key) => Number(key.split(':').pop())).filter(Boolean)
  const finishedIds = selectedKeys.filter((key) => key.startsWith('finished:')).map((key) => Number(key.split(':').pop())).filter(Boolean)
  warehouseHandoffSubmitting.value = true
  try {
    if (handoffIds.length) {
      const response = await warehouseAiConversationApi.confirmMaterialHandoffTasks(handoffIds)
      if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '仓储二次确认失败')
    }
    if (finishedIds.length) {
      const response = await warehouseAiConversationApi.confirmFinishedInboundTasks(finishedIds)
      if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '成品入库二次确认失败')
    }
    warehouseHandoffSelections.value = {}
    toast.showSuccessToast(`已处理 ${handoffIds.length + finishedIds.length} 项待办`)
    await loadTodoPage()
  } catch (error) {
    toast.showErrorToast(error?.message || '仓储待办处理失败')
  } finally {
    warehouseHandoffSubmitting.value = false
  }
}
function isOutsourceMaterialSupplyTask(task = {}) {
  const payload = taskPayload(task)
  const taskType = compactText(task?.task_type || task?.taskType || task?.kind).toLowerCase()
  const notificationType = compactText(payload.notificationType || payload.notification_type).toLowerCase()
  return taskType === 'outsource_material_supply_task' || notificationType === 'outsource_material_supply_task'
}
function groupWarehouseOutsourceTasks(tasks = []) {
  const groups = new Map()
  tasks.forEach((task) => {
    const payload = outsourceSupplyPayload(task)
    const sourceType = compactText(payload.sourceType || payload.source_type).toLowerCase()
    const explicitSourceLabel = compactText(payload.sourceLabel || payload.source_label)
    const label = sourceType === 'semi_finished_stock' || explicitSourceLabel.includes('半成品') ? '半成品库发货' : '物料库发货'
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label).push(task)
  })
  return [...groups.entries()].map(([label, tasks]) => ({ key: label, label, tasks }))
}
function outsourceSupplyPayload(task = {}) {
  const rawPayload = getRecord(task?.payload) || {}
  const warehousePayload = getRecord(rawPayload.warehouse) || {}
  const outsourcePayload = getRecord(rawPayload.outsource) || {}
  return { ...rawPayload, ...warehousePayload, ...outsourcePayload }
}
function warehouseTaskDetails(task = {}) {
  const payload = isOutsourceMaterialSupplyTask(task) ? outsourceSupplyPayload(task) : taskPayload(task)
  const order = getRecord(payload.order) || {}
  const stock = getRecord(payload.stock) || {}
  return [getArray(payload.lines), getArray(payload.details), getArray(payload.detailList), getArray(payload.materials), getArray(payload.items), getArray(order.details), getArray(stock.details), getArray(stock.batches)].find((items) => items.length) || []
}
function outsourceShipmentSource(task = {}) {
  const payload = outsourceSupplyPayload(task)
  const explicit = firstText(payload.sourceLabel, payload.source_label)
  if (explicit) return displayValue(explicit)
  const sourceType = compactText(payload.sourceType || payload.source_type).toLowerCase()
  const sourceTypeLabels = {
    material_stock: '物料库',
    semi_finished_stock: '半成品库',
    purchase_direct: '供应商直发'
  }
  return displayValue(sourceTypeLabels[sourceType] || sourceType)
}
function outsourceShipmentProcessName(task = {}) {
  const payload = outsourceSupplyPayload(task)
  return firstText(
    payload.processName,
    payload.process_name,
    payload.requiredProcess,
    payload.required_process,
    payload.processType,
    payload.process_type,
    payload.operationName,
    payload.operation_name
  )
}
function outsourceShipmentMeta(task = {}) {
  const payload = outsourceSupplyPayload(task)
  const processor = getRecord(payload.processor) || {}
  const order = getRecord(payload.order) || {}
  const details = warehouseTaskDetails(task)
  return [
    {
      label: '加工方',
      value: displayValue(firstText(
        payload.processorName,
        payload.processor_name,
        payload.supplierName,
        payload.supplier_name,
        order.processorName,
        order.processor_name,
        processor.name,
        ...details.map((row) => firstText(row.processorName, row.processor_name, row.supplierName, row.supplier_name))
      ))
    },
    { label: '来源', value: outsourceShipmentSource(task) },
    {
      label: '收货地址',
      value: displayValue(firstText(
        payload.processorAddress,
        payload.processor_address,
        payload.deliveryAddress,
        payload.delivery_address,
        payload.address,
        order.processorAddress,
        order.processor_address,
        processor.address
      ))
    }
  ]
}
function warehouseOutsourceExpandedMeta(task = {}) {
  const payload = outsourceSupplyPayload(task)
  const details = warehouseTaskDetails(task)
  const totalQuantity = details.reduce((sum, row) => sum + (firstNumber(row.quantity, row.qty, row.inboundQuantity, row.inbound_quantity) || 0), 0)
  const shipmentMeta = outsourceShipmentMeta(task)
  const processName = outsourceShipmentProcessName(task)
  return [
    { label: '工单', value: firstText(payload.orderNo, payload.order_no, payload.outsourceNo, payload.outsource_no, task?.source_biz_id) },
    ...(isOperationPrepTask(task) && processName ? [{ label: '工序', value: processName }] : []),
    shipmentMeta.find((entry) => entry.label === '加工方'),
    { label: '明细', value: `${details.length} 条` },
    { label: '数量', value: firstText(payload.qty, payload.quantity, payload.totalQty, payload.total_qty, totalQuantity || '') },
    shipmentMeta.find((entry) => entry.label === '来源'),
    shipmentMeta.find((entry) => entry.label === '收货地址'),
    { label: '更新时间', value: formatTime(firstText(task.updated_at, task.updatedAt, payload.updatedAt, payload.updated_at)) }
  ].filter(Boolean).filter((entry) => firstText(entry.value)).map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}
function outsourceShipmentRowSource(row = {}, task = {}) {
  return displayValue(firstText(
    row.sourceLabel,
    row.source_label,
    row.sourceName,
    row.source_name,
    outsourceShipmentSource(task)
  ))
}
function warehouseTaskBadge(task = {}) {
  if (isWarehouseReconcileTask(task)) return '仓库确认'
  if (isWarehouseSupplierReturnTask(task)) return '待办理退货'
  if (isOutsourceMaterialSupplyTask(task)) return '发货确认'
  if (warehouseTaskActionKind(task) === 'processorInbound') {
    const payload = taskPayload(task)
    return firstText(payload.warehouseName, payload.warehouse_name, payload.warehouse, '入库确认')
  }
  return inboundTypeLabel(task, taskPayload(task))
}
function warehouseTaskTitle(task = {}) {
  const payload = isOutsourceMaterialSupplyTask(task) ? outsourceSupplyPayload(task) : taskPayload(task)
  if (isWarehouseReconcileTask(task)) {
    const statement = getRecord(payload.statement) || {}
    const statementNo = firstText(statement.statementNo, statement.statement_no, payload.businessNo, payload.business_no, task?.source_biz_id)
    return `仓库确认：${statementNo || '采购对账单'}`
  }
  if (isOutsourceMaterialSupplyTask(task)) {
    const orderNo = firstText(payload.orderNo, payload.order_no, payload.outsourceNo, payload.outsource_no, task?.source_biz_id)
    if (!orderNo) return firstText(task?.title, '委外供料任务')
    if (isOperationPrepTask(task)) {
      const processName = outsourceShipmentProcessName(task)
      const source = outsourceShipmentSource(task)
      const base = `工序委外备料通知：${orderNo}${processName ? `（${processName}）` : ''}${source !== '-' ? `（${source}）` : ''}`
      const processorName = firstText(payload.processorName, payload.processor_name, payload.supplierName, payload.supplier_name)
      return processorName ? `${base} · ${processorName}` : base
    }
    return `委外原料待发货：${orderNo}${outsourceShipmentSource(task) !== '-' ? `（${outsourceShipmentSource(task)}）` : ''}`
  }
  if (isWarehouseSupplierReturnTask(task)) {
    return firstText(task?.title, `供应商异常待退货：${firstText(payload.inboundNo, payload.inbound_no, payload.inboundId, payload.inbound_id, '-')}`)
  }
  const kind = warehouseTaskActionKind(task)
  const bizNo = kind === 'processorInbound'
    ? firstText(payload.deliveryNo, payload.delivery_no, payload.shipmentNo, payload.shipment_no, task?.source_biz_id)
    : firstText(payload.orderNo, payload.order_no, payload.requestNo, payload.request_no, payload.inboundNo, payload.inbound_no, payload.shipmentNo, payload.shipment_no, payload.batchNo, payload.batch_no, payload.materialNo, payload.material_no, task?.source_biz_id)
  if (!bizNo) return firstText(task?.title, '仓库任务')
  if (kind === 'processorInbound') {
    const warehouseName = processorInboundWarehouseName(task)
    return `加工商成品待入库：${bizNo}${warehouseName ? `（${warehouseName}）` : ''}`
  }
  return `${warehouseTaskBadge(task)}：${bizNo}`
}
function warehouseTaskDialogSubtitle(task = {}) {
  if (isOutsourceMaterialSupplyTask(task)) return '委外供料发货'
  if (!isRawMaterialInboundTask(task)) return '仓库待处理'
  const payload = taskPayload(task)
  return [
    `发货单 ${firstText(payload.deliveryNo, payload.delivery_no, task.source_biz_id, '-')}`,
    `采购单 ${firstText(payload.orderNo, payload.order_no, '-')}`,
    firstText(payload.supplierName, payload.supplier_name, payload.partnerName, payload.partner_name, '-')
  ].join(' · ')
}
function warehouseTaskMeta(task = {}) {
  const payload = taskPayload(task)
  const rawPayload = getRecord(task?.payload) || {}
  const order = getRecord(payload.order) || getRecord(rawPayload.order) || {}
  const details = warehouseTaskDetails(task)
  const isProcessor = warehouseTaskActionKind(task) === 'processorInbound' || Boolean(firstText(
    payload.processorName,
    payload.processor_name,
    rawPayload.processorName,
    rawPayload.processor_name,
    order.processorName,
    order.processor_name,
    ...details.map((row) => firstText(row.processorName, row.processor_name))
  ))
  return [
    {
      label: '模具号',
      value: firstText(
        payload.moldNo,
        payload.mold_no,
        payload.moldCode,
        payload.mold_code,
        rawPayload.moldNo,
        rawPayload.mold_no,
        order.moldNo,
        order.mold_no,
        ...details.map((row) => firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code))
      )
    },
    { label: '入库类型', value: inboundTypeLabel(task, payload) },
    {
      label: isProcessor ? '加工商' : '供应商',
      value: firstText(
        payload.processorName,
        payload.processor_name,
        payload.supplierName,
        payload.supplier_name,
        payload.partnerName,
        payload.partner_name,
        rawPayload.processorName,
        rawPayload.processor_name,
        rawPayload.supplierName,
        rawPayload.supplier_name,
        order.processorName,
        order.processor_name,
        order.supplierName,
        order.supplier_name,
        ...details.map((row) => firstText(row.processorName, row.processor_name, row.supplierName, row.supplier_name))
      )
    }
  ].filter((entry) => firstText(entry.value)).map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}
function warehouseTaskExpandedMeta(task = {}) {
  const payload = isOutsourceMaterialSupplyTask(task) ? outsourceSupplyPayload(task) : taskPayload(task)
  const details = warehouseTaskDetails(task)
  const totalQuantity = details.reduce((sum, row) => sum + (firstNumber(row.quantity, row.qty, row.inboundQuantity, row.inbound_quantity) || 0), 0)
  return [
    { label: '工单', value: firstText(payload.orderNo, payload.order_no, payload.workOrderNo, payload.work_order_no, payload.requestNo, payload.request_no, task?.source_biz_id) },
    { label: '明细', value: `${details.length} 条` },
    { label: '数量', value: firstText(payload.qty, payload.quantity, payload.totalQty, payload.total_qty, totalQuantity || '') },
    { label: '来源', value: isOutsourceMaterialSupplyTask(task) ? outsourceShipmentSource(task) : sourceLabel(task, payload) },
    { label: '入库/发货类型', value: inboundTypeLabel(task, payload) },
    { label: warehouseTaskActionKind(task) === 'processorInbound' ? '加工方' : '供应商', value: firstText(payload.processorName, payload.processor_name, payload.supplierName, payload.supplier_name, payload.partnerName, payload.partner_name) },
    { label: '收货地址', value: firstText(payload.processorAddress, payload.processor_address, payload.deliveryAddress, payload.delivery_address, payload.address) },
    { label: '更新时间', value: formatTime(firstText(task.updated_at, task.updatedAt, payload.updatedAt, payload.updated_at)) }
  ].filter((entry) => firstText(entry.value)).map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}
function warehouseTaskPartyMeta(task = {}) {
  const payload = isOutsourceMaterialSupplyTask(task) ? outsourceSupplyPayload(task) : taskPayload(task)
  const rawPayload = getRecord(task?.payload) || {}
  const order = getRecord(payload.order) || getRecord(rawPayload.order) || {}
  const processor = getRecord(payload.processor) || getRecord(rawPayload.processor) || {}
  const supplier = getRecord(payload.supplier) || getRecord(rawPayload.supplier) || {}
  const partner = getRecord(payload.partner) || getRecord(rawPayload.partner) || {}
  const details = warehouseTaskDetails(task)
  const sourceType = compactText(payload.sourceType || payload.source_type || task?.source_biz_type || task?.sourceBizType).toLowerCase()
  const taskType = compactText(task?.task_type || task?.taskType || task?.kind).toLowerCase()
  const isProcessor = warehouseTaskActionKind(task) === 'processorInbound' || sourceType.includes('processor') || sourceType.includes('outsource') || taskType.includes('processor') || Boolean(firstText(
    payload.processorName,
    payload.processor_name,
    rawPayload.processorName,
    rawPayload.processor_name,
    order.processorName,
    order.processor_name,
    processor.name,
    processor.partnerName,
    processor.partner_name,
    ...details.map((row) => firstText(row.processorName, row.processor_name))
  ))
  const value = firstText(
    payload.processorName,
    payload.processor_name,
    payload.supplierName,
    payload.supplier_name,
    payload.partnerName,
    payload.partner_name,
    rawPayload.processorName,
    rawPayload.processor_name,
    rawPayload.supplierName,
    rawPayload.supplier_name,
    rawPayload.partnerName,
    rawPayload.partner_name,
    order.processorName,
    order.processor_name,
    order.supplierName,
    order.supplier_name,
    order.partnerName,
    order.partner_name,
    processor.name,
    processor.partnerName,
    processor.partner_name,
    supplier.name,
    supplier.supplierName,
    supplier.supplier_name,
    supplier.partnerName,
    supplier.partner_name,
    partner.name,
    partner.partnerName,
    partner.partner_name,
    ...details.map((row) => firstText(row.processorName, row.processor_name, row.supplierName, row.supplier_name, row.partnerName, row.partner_name))
  )
  return { label: isProcessor ? '加工商名称' : '供应商名称', value: displayValue(value) }
}
function warehouseCompactMeta(task = {}) {
  if (isOutsourceMaterialSupplyTask(task)) {
    const payload = outsourceSupplyPayload(task)
    const shipmentMeta = outsourceShipmentMeta(task)
    return [
      { label: '工单', value: firstText(payload.orderNo, payload.order_no, payload.outsourceNo, payload.outsource_no, task?.source_biz_id) },
      shipmentMeta.find((entry) => entry.label === '加工方'),
      { label: '来源', value: outsourceShipmentSource(task) }
    ].filter(Boolean).filter((entry) => firstText(entry.value)).slice(0, 3).map((entry) => ({ ...entry, value: displayValue(entry.value) }))
  }
  const summary = warehouseTaskMeta(task)
  return [
    warehouseTaskPartyMeta(task),
    summary.find((entry) => entry.label === '入库类型') || { label: '入库类型', value: inboundTypeLabel(task, taskPayload(task)) }
  ].filter(Boolean)
}
function warehouseInboundSummary(task = {}) {
  const party = warehouseTaskPartyMeta(task)
  const label = party.label === '加工商名称' ? '加工商' : '供应商'
  return `${label} ${party.value || '-'} 已发货，等待仓库确认实物入库。`
}
function processorInboundSummary(task = {}) {
  const payload = taskPayload(task)
  const details = warehouseTaskDetails(task)
  const party = warehouseTaskPartyMeta(task)
  const totalQuantity = firstText(
    payload.qty,
    payload.quantity,
    payload.totalQty,
    payload.total_qty,
    details.reduce((sum, row) => sum + (firstNumber(row.pendingQuantity, row.pending_quantity, row.quantity, row.qty, row.inboundQuantity, row.inbound_quantity) || 0), 0) || ''
  )
  const detailSummary = details.map((row) => {
    const code = firstText(row.materialNo, row.material_no, row.materialCode, row.material_code, row.partNo, row.part_no, row.code)
    const quantity = firstText(row.pendingQuantity, row.pending_quantity, row.quantity, row.qty, row.inboundQuantity, row.inbound_quantity)
    return code ? `${code}${quantity ? ` x ${quantity}` : ''}` : ''
  }).filter(Boolean).join('，')
  return `加工商 ${party.value || '-'} 已发货，待入库 ${displayValue(totalQuantity)} 件${detailSummary ? `，明细 ${detailSummary}` : ''}。`
}
function warehouseInboundCardMeta(task = {}) {
  const payload = taskPayload(task)
  const details = warehouseTaskDetails(task)
  const totalQuantity = details.reduce((sum, row) => sum + (firstNumber(row.pendingQuantity, row.pending_quantity, row.quantity, row.qty, row.inboundQuantity, row.inbound_quantity) || 0), 0)
  const pendingQuantity = firstText(
    payload.pendingQuantity,
    payload.pending_quantity,
    payload.quantity,
    payload.qty,
    payload.totalQty,
    payload.total_qty,
    totalQuantity || ''
  )
  return [
    { label: '发货单', value: firstText(payload.deliveryNo, payload.delivery_no, payload.shipmentNo, payload.shipment_no, task?.source_biz_id) },
    { label: '待确认', value: pendingQuantity ? `${pendingQuantity} 件` : '' },
    { label: '明细', value: details.length ? `${details.length} 条` : '' },
    { label: '收货点', value: firstText(payload.receiveSiteName, payload.receive_site_name, payload.receiveSite, payload.receive_site, payload.deliveryAddress, payload.delivery_address, payload.address) }
  ].map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}
function isWarehouseSupplierReturnTask(task = {}) {
  const payload = taskPayload(task)
  const type = compactText(task.task_type || task.taskType || task.type || task.kind).toLowerCase()
  const notificationType = compactText(payload.notificationType || payload.notification_type).toLowerCase()
  return type === 'warehouse_supplier_return_pending' || notificationType === 'warehouse_supplier_return_pending'
}
function warehouseSupplierReturnSummary(task = {}) {
  const payload = taskPayload(task)
  return firstText(task.summary, task.subtitle, payload.summary, payload.subtitle, '采购已确认退货方案，请仓库核对实物并登记退货。')
}
function warehouseSupplierReturnMoldNos(task = {}) {
  return [...new Set(warehouseTaskDetails(task).map((row) => firstText(row.moldNo, row.mold_no)).filter(Boolean))].join('、')
}
function warehouseSupplierReturnMeta(task = {}) {
  const payload = taskPayload(task)
  const pendingQuantity = firstText(payload.pendingQuantity, payload.pending_quantity)
  return [
    { label: '入库单', value: firstText(payload.inboundNo, payload.inbound_no, payload.inboundId, payload.inbound_id) },
    { label: '模具号', value: warehouseSupplierReturnMoldNos(task) },
    { label: '供应商', value: firstText(payload.supplierName, payload.supplier_name) },
    { label: '待退数量', value: pendingQuantity ? `${pendingQuantity} 件` : '' }
  ].map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}
function warehouseTaskStatusLabel(task = {}) {
  const labels = { pending: '待处理', in_progress: '处理中', waiting_external: '外部等待' }
  return labels[compactText(task.status)] || firstText(task.status_label, task.statusLabel, '待处理')
}
function warehouseTaskStatusTone(task = {}) {
  return compactText(task.status) === 'in_progress' ? 'progress' : compactText(task.status) === 'waiting_external' ? 'waiting' : 'warning'
}
function isOperationPrepTask(task = {}) {
  if (!isOutsourceMaterialSupplyTask(task)) return false
  const payload = outsourceSupplyPayload(task)
  const outsourceType = compactText(payload.outsourceType || payload.outsource_type).toLowerCase()
  const sourceType = compactText(payload.sourceType || payload.source_type).toLowerCase()
  return outsourceType === 'operation' && sourceType !== 'purchase_direct'
}
function requiresOutsourceActualWeight(task = {}) {
  if (!isOperationPrepTask(task)) return false
  const payload = outsourceSupplyPayload(task)
  return booleanFlag(payload.requiresActualWeight ?? payload.requires_actual_weight) === true
}
function toggleWarehousePrimaryGroup() { warehousePrimaryOpen.value = !warehousePrimaryOpen.value }
function openWarehouseTask(task = {}) {
  if (isWarehouseSupplierReturnTask(task)) {
    openSupplierReturnTask(task)
    return
  }
  openWarehouseTaskDetail(task)
}
function openWarehouseTaskDetail(task = {}) {
  activeWarehouseTask.value = task
  const payload = outsourceSupplyPayload(task)
  shipmentLogisticsCompany.value = firstText(payload.logisticsCompany, payload.logistics_company)
  shipmentTrackingNo.value = firstText(payload.trackingNo, payload.tracking_no)
  shipmentRemark.value = firstText(payload.remark, payload.note)
  initializePurchaseArrivalWeights(task)
  initializeOutsourceActualWeights(task)
  nextTick(() => warehouseTaskPopup.value?.open?.())
}
function closeWarehouseTaskDetail() {
  warehouseTaskPopup.value?.close?.()
  purchaseArrivalActualWeights.value = {}
  outsourceActualWeightInputs.value = {}
}
function supplierReturnInboundId(task = {}) {
  const payload = taskPayload(task)
  return firstText(payload.inboundId, payload.inbound_id)
}
function supplierReturnRowsFrom(task = {}, summary = {}) {
  const taskRows = warehouseTaskDetails(task)
  const summaryRows = getArray(summary.lines || summary.data?.lines)
  const summaryByDetailId = new Map(summaryRows.map((row) => [String(firstText(row.inboundDetailId, row.inbound_detail_id)), row]))
  const sourceRows = taskRows.length ? taskRows : summaryRows
  return sourceRows.map((row) => {
    const detailId = firstText(row.inboundDetailId, row.inbound_detail_id)
    const authoritative = summaryByDetailId.get(String(detailId)) || row
    const pendingQty = firstNumber(row.quantity, row.pendingQty, row.pending_qty, authoritative.quantity, authoritative.pendingQty, authoritative.pending_qty) || 0
    const returnableQty = firstNumber(authoritative.returnableQty, authoritative.returnable_qty, row.returnableQty, row.returnable_qty) || 0
    const maxQty = pendingQty > 0 && returnableQty > 0 ? Math.min(pendingQty, returnableQty) : Math.max(pendingQty, returnableQty)
    return {
      inboundDetailId: detailId,
      moldNo: firstText(row.moldNo, row.mold_no, authoritative.moldNo, authoritative.mold_no),
      materialNo: firstText(row.partNo, row.part_no, row.materialNo, row.material_no, authoritative.partNo, authoritative.part_no, authoritative.materialNo, authoritative.material_no),
      materialName: firstText(row.materialName, row.material_name, authoritative.materialName, authoritative.material_name),
      specification: firstText(row.specification, row.spec, authoritative.specification, authoritative.spec),
      unit: firstText(row.unit, authoritative.unit, '件'),
      pendingQty,
      maxQty,
      returnQty: maxQty > 0 ? String(maxQty) : ''
    }
  }).filter((row) => row.inboundDetailId)
}
async function openSupplierReturnTask(task = {}) {
  const inboundId = supplierReturnInboundId(task)
  if (!inboundId) {
    toast.showErrorToast('待退货任务缺少有效入库单信息')
    return
  }
  activeSupplierReturnTask.value = task
  supplierReturnRows.value = supplierReturnRowsFrom(task)
  supplierReturnReason.value = '供应商异常协商退货'
  supplierReturnRemark.value = ''
  supplierReturnError.value = ''
  supplierReturnInventoryVerified.value = false
  supplierReturnLoading.value = true
  supplierReturnPopup.value?.open?.()
  try {
    const response = await materialIOApi.getSupplierReturnSummary(inboundId)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '读取可退库存失败')
    supplierReturnRows.value = supplierReturnRowsFrom(task, response.data || response || {})
    supplierReturnInventoryVerified.value = true
    if (!supplierReturnRows.value.some((row) => row.maxQty > 0)) supplierReturnError.value = '当前协商明细已没有可退库存，请刷新待办核对状态。'
  } catch (error) {
    supplierReturnError.value = error?.message || '读取可退库存失败'
  } finally {
    supplierReturnLoading.value = false
  }
}
function closeSupplierReturnTask(force = false) {
  if (supplierReturnSubmitting.value && !force) return
  supplierReturnPopup.value?.close?.()
  activeSupplierReturnTask.value = null
  supplierReturnRows.value = []
  supplierReturnInventoryVerified.value = false
}
function supplierReturnRowLabel(row = {}) {
  return displayValue([row.materialNo, row.materialName].filter(Boolean).join(' · '))
}
function changeSupplierReturnQty(index, event = {}) {
  const value = event.detail?.value ?? event.target?.value ?? ''
  supplierReturnRows.value = supplierReturnRows.value.map((row, rowIndex) => rowIndex === index ? { ...row, returnQty: value } : row)
  clearSupplierReturnValidationError()
}
function clearSupplierReturnValidationError() {
  if (supplierReturnInventoryVerified.value) supplierReturnError.value = ''
}
async function submitSupplierReturnTask() {
  const task = activeSupplierReturnTask.value
  const inboundId = supplierReturnInboundId(task)
  const reason = compactText(supplierReturnReason.value)
  if (!task || !inboundId || supplierReturnSubmitting.value) return
  if (!reason) {
    supplierReturnError.value = '请填写退货原因。'
    return
  }
  const details = supplierReturnRows.value.map((row) => ({ ...row, quantity: firstNumber(row.returnQty) })).filter((row) => row.quantity && row.quantity > 0)
  if (!details.length) {
    supplierReturnError.value = '请至少填写一条本次退货数量。'
    return
  }
  const invalid = details.find((row) => row.quantity > row.maxQty || (row.unit === '件' && !Number.isInteger(row.quantity)))
  if (invalid) {
    supplierReturnError.value = `${supplierReturnRowLabel(invalid)} 的退货数量无效。`
    return
  }
  supplierReturnSubmitting.value = true
  supplierReturnError.value = ''
  try {
    const response = await materialIOApi.createSupplierReturn(inboundId, {
      agentTaskId: task.id,
      remark: compactText(supplierReturnRemark.value) || null,
      details: details.map((row) => ({ inboundDetailId: row.inboundDetailId, returnQty: row.quantity, reason, remark: compactText(supplierReturnRemark.value) || null }))
    })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '确认退货失败')
    dismissCompletedRoleTask(task)
    toast.showSuccessToast(response.message || '供应商实物退货已提交')
    closeSupplierReturnTask(true)
    await loadTodoPage()
  } catch (error) {
    supplierReturnError.value = error?.message || '确认退货失败'
  } finally {
    supplierReturnSubmitting.value = false
  }
}
function sourceLabel(task = {}, payload = {}) {
  if (isOutsourceMaterialSupplyTask(task)) {
    return firstText(payload.sourceLabel, payload.source_label, '委外发货')
  }
  if (warehouseTaskActionKind(task) === 'processorInbound') {
    return firstText(payload.sourceLabel, payload.source_label, '加工商入库')
  }
  return firstText(payload.sourceLabel, payload.source_label, '供应商入库')
}
function inboundTypeLabel(task, payload) {
  if (isWarehouseReconcileTask(task)) return '对账审批'
  if (isOutsourceMaterialSupplyTask(task)) return firstText(payload.outsourceTypeLabel, payload.outsource_type_label, isOperationPrepTask(task) ? '工序委外备料' : '委外发货')
  if (compactText(task.task_type || task.taskType).toLowerCase().includes('processor')) return firstText(payload.outsourceTypeLabel, payload.outsource_type_label, '零件委外')
  return firstText(payload.inboundTypeLabel, payload.inbound_type_label, '原料入库')
}
function detailName(row = {}) { return displayValue(firstText(row.materialName, row.material_name, row.itemName, row.partName, row.part_name, row.name)) }
function detailCode(row = {}) { return displayValue(firstText(row.materialNo, row.material_no, row.materialCode, row.material_code, row.partNo, row.part_no, row.code)) }
function detailQuantity(row = {}) { return displayValue(firstText(row.quantity, row.qty, row.availableQty, row.inboundQty, row.inboundQuantity, row.pendingInboundQty, row.pending_inbound_qty)) }
function isPurchaseSupplierInboundTask(task = {}) {
  const payload = taskPayload(task)
  const type = compactText(task.task_type || task.taskType || task.type).toLowerCase()
  const sourceType = compactText(payload.sourceType || payload.source_type || payload.sourceBizType || payload.source_biz_type || task.source_biz_type || task.sourceBizType).toLowerCase()
  const inboundType = compactText(payload.inboundType || payload.inbound_type).toLowerCase()
  const inboundLabel = compactText(payload.inboundTypeLabel || payload.inbound_type_label)
  const hasSupplierDelivery = Boolean(firstText(payload.deliveryId, payload.delivery_id, payload.deliveryNo, payload.delivery_no))
  if (
    type.includes('processor') ||
    ['processor', 'processor_delivery', 'entrust', 'entrust_processor'].includes(sourceType) ||
    firstText(payload.processorInboundTarget, payload.processor_inbound_target)
  ) {
    return false
  }
  return type === 'warehouse_purchase_inbound_register'
    || type === 'warehouse_purchase_inbound_pending'
    || type.includes('purchase_inbound')
    || ['purchase_supplier_delivery', 'supplier_delivery', 'purchase_delivery'].includes(sourceType)
    || (hasSupplierDelivery && (['raw_material', 'hardware', 'finished_product'].includes(inboundType) || inboundLabel.includes('入库')))
}
function isRawMaterialInboundTask(task = {}) {
  if (!isPurchaseSupplierInboundTask(task)) return false
  const payload = taskPayload(task)
  return compactText(payload.inboundType || payload.inbound_type).toLowerCase() === 'raw_material'
    || compactText(payload.inboundTypeLabel || payload.inbound_type_label).includes('原材料')
}
function rawInboundDetailKey(row = {}, index = 0) {
  return firstText(row.deliveryDetailId, row.delivery_detail_id, row.supplierDeliveryDetailId, row.supplier_delivery_detail_id, row.id, index)
}
function rawInboundExpectedWeight(row = {}) {
  return firstNumber(row.weight, row.totalWeight, row.total_weight)
}
function rawInboundWeightText(value) {
  if (value === null || value === undefined) return '-'
  return Number(value.toFixed(3)).toString()
}
function rawInboundActualWeightPlaceholder(row = {}) {
  const expected = rawInboundExpectedWeight(row)
  return expected === null ? '默认理论重量' : `默认 ${rawInboundWeightText(expected)}`
}
function rawInboundActualWeightInput(task = {}, row = {}, index = 0) {
  const values = taskSelection(task).actualWeightInputs || {}
  const key = rawInboundDetailKey(row, index)
  return values[key] ?? firstText(row.actualWeight, row.actual_weight)
}
function rawInboundActualWeight(task = {}, row = {}, index = 0) {
  const input = rawInboundActualWeightInput(task, row, index)
  return input === '' ? null : firstNumber(input)
}
function changeRawInboundActualWeight(task = {}, row = {}, index = 0, event = {}) {
  const key = rawInboundDetailKey(row, index)
  const actualWeightInputs = { ...(taskSelection(task).actualWeightInputs || {}) }
  actualWeightInputs[key] = event.detail?.value ?? ''
  updateTaskSelection(task, { actualWeightInputs })
}
function rawInboundTolerance(row = {}) {
  const expected = rawInboundExpectedWeight(row)
  const minusPercent = firstNumber(row.weightToleranceMinusPercent, row.weight_tolerance_minus_percent) ?? 0
  const plusPercent = firstNumber(row.weightTolerancePlusPercent, row.weight_tolerance_plus_percent) ?? 0
  return {
    minusPercent,
    plusPercent,
    lower: expected === null ? null : expected * (1 - minusPercent / 100),
    upper: expected === null ? null : expected * (1 + plusPercent / 100)
  }
}
function rawInboundToleranceText(row = {}) {
  const tolerance = rawInboundTolerance(row)
  return `-${rawInboundWeightText(tolerance.minusPercent)}% ～ +${rawInboundWeightText(tolerance.plusPercent)}%`
}
function rawInboundToleranceRangeText(row = {}) {
  const tolerance = rawInboundTolerance(row)
  return tolerance.lower === null ? '-' : `${rawInboundWeightText(tolerance.lower)} ～ ${rawInboundWeightText(tolerance.upper)} KG`
}
function rawInboundWeightMismatch(task = {}, row = {}, index = 0) {
  const actual = rawInboundActualWeight(task, row, index)
  const tolerance = rawInboundTolerance(row)
  return actual !== null && tolerance.lower !== null && (actual < tolerance.lower || actual > tolerance.upper)
}
function rawInboundWeightStateText(task = {}, row = {}, index = 0) {
  const actual = rawInboundActualWeight(task, row, index)
  if (actual === null) return '默认一致'
  const expected = rawInboundExpectedWeight(row)
  const difference = expected === null ? null : actual - expected
  const differenceText = difference === null ? '' : ` ${difference > 0 ? '+' : ''}${rawInboundWeightText(difference)}`
  return rawInboundWeightMismatch(task, row, index) ? `超公差${differenceText}` : `公差内${differenceText}`
}
function rawInboundWeightStateClass(task = {}, row = {}, index = 0) {
  if (rawInboundWeightMismatch(task, row, index)) return 'raw-inbound-weight-state mismatch'
  return rawInboundActualWeight(task, row, index) === null ? 'raw-inbound-weight-state' : 'raw-inbound-weight-state normal'
}
function rawInboundMaterialLabel(row = {}) {
  return displayValue([detailCode(row), detailName(row)].filter((value) => value && value !== '-').join(' · '))
}
function rawInboundDetailRowsForSubmit(task = {}) {
  return warehouseTaskDetails(task).map((row, index) => {
    const actual = rawInboundActualWeight(task, row, index)
    return actual === null ? row : { ...row, actualWeight: actual, actual_weight: actual }
  })
}
function rawInboundHasInvalidWeight(task = {}) {
  return warehouseTaskDetails(task).some((row, index) => {
    const input = rawInboundActualWeightInput(task, row, index)
    return input !== '' && (rawInboundActualWeight(task, row, index) === null || rawInboundActualWeight(task, row, index) < 0)
  })
}
function rawMaterialInboundSummary(task = {}) {
  const payload = taskPayload(task)
  const details = warehouseTaskDetails(task)
  const expectedTotal = details.reduce((sum, row) => sum + (rawInboundExpectedWeight(row) ?? 0), 0)
  const actualTotal = details.reduce((sum, row, index) => sum + (rawInboundActualWeight(task, row, index) ?? rawInboundExpectedWeight(row) ?? 0), 0)
  return [
    { label: '入库类型', value: inboundTypeLabel(task, payload) },
    { label: '待确认数量', value: `${firstText(payload.pendingQuantity, payload.pending_quantity, payload.quantity, '0')} 件` },
    { label: '明细', value: `${details.length} 条` },
    { label: '收货点', value: firstText(payload.receiveSiteName, payload.receive_site_name, payload.receiveSite, payload.receive_site, '未提供') },
    { label: '预计到货', value: formatTime(firstText(payload.expectedArrivalTime, payload.expected_arrival_time, payload.deliveryTime, payload.delivery_time)) },
    { label: '理论总重量', value: `${rawInboundWeightText(expectedTotal)} KG` },
    { label: '实际总重量', value: `${rawInboundWeightText(actualTotal)} KG` }
  ]
}
function purchaseArrivalTypeLabel(task = {}) {
  const payload = taskPayload(task)
  return firstText(payload.inboundTypeLabel, payload.inbound_type_label, '采购入库')
}
function purchaseArrivalInboundType(task = {}) {
  const payload = taskPayload(task)
  return firstText(payload.inboundType, payload.inbound_type).toLowerCase()
}
function purchaseArrivalHeaderSubtitle(task = {}) {
  const payload = taskPayload(task)
  const deliveryNo = firstText(payload.deliveryNo, payload.delivery_no, task.source_biz_id)
  const orderNo = firstText(payload.orderNo, payload.order_no)
  const supplierName = firstText(payload.supplierName, payload.supplier_name, payload.partnerName, payload.partner_name)
  return `发货单 ${deliveryNo || '-'} · 采购单 ${orderNo || '-'} · ${supplierName || '-'}`
}
function purchaseArrivalDetailKey(row = {}, index = 0) {
  return firstText(row.deliveryDetailId, row.delivery_detail_id, row.supplierDeliveryDetailId, row.supplier_delivery_detail_id, row.id, index)
}
function purchaseArrivalMaterialLabel(row = {}) {
  const materialNo = firstText(row.materialNo, row.material_no, row.partNo, row.part_no)
  const materialName = firstText(row.materialName, row.material_name, row.partName, row.part_name)
  return [materialNo, materialName].filter(Boolean).join(' · ') || '-'
}
function purchaseArrivalDetailWeight(row = {}) {
  return firstNumber(row.weight, row.totalWeight, row.total_weight)
}
function purchaseArrivalNumberText(value, digits = 3) {
  const number = firstNumber(value)
  return number === null ? '-' : String(Number(number.toFixed(digits)))
}
function purchaseArrivalWeightText(value) {
  return purchaseArrivalNumberText(value, 3)
}
function purchaseArrivalQuantityText(row = {}) {
  const quantity = firstNumber(row.quantity, row.qty, row.pendingQuantity, row.pending_quantity, row.deliveryQuantity, row.delivery_quantity) ?? 0
  const unit = firstText(row.unit, row.unitName, row.unit_name, '件')
  return `${purchaseArrivalNumberText(quantity)} ${unit}`
}
function purchaseArrivalTolerance(row = {}) {
  const weight = purchaseArrivalDetailWeight(row)
  const minusPercent = firstNumber(
    row.weightToleranceMinusPercent,
    row.weight_tolerance_minus_percent,
    row.weightToleranceMinusPercentSnapshot,
    row.weight_tolerance_minus_percent_snapshot
  ) ?? 0
  const plusPercent = firstNumber(
    row.weightTolerancePlusPercent,
    row.weight_tolerance_plus_percent,
    row.weightTolerancePlusPercentSnapshot,
    row.weight_tolerance_plus_percent_snapshot
  ) ?? 0
  return {
    minusPercent: purchaseArrivalNumberText(minusPercent, 3),
    plusPercent: purchaseArrivalNumberText(plusPercent, 3),
    lower: weight === null ? null : Number((weight * (1 - minusPercent / 100)).toFixed(3)),
    upper: weight === null ? null : Number((weight * (1 + plusPercent / 100)).toFixed(3))
  }
}
function purchaseArrivalToleranceText(row = {}) {
  const tolerance = purchaseArrivalTolerance(row)
  return `${purchaseArrivalWeightText(tolerance.lower)} ~ ${purchaseArrivalWeightText(tolerance.upper)} KG`
}
function purchaseArrivalActualWeightInput(row = {}, index = 0) {
  return purchaseArrivalActualWeights.value[purchaseArrivalDetailKey(row, index)] ?? ''
}
function updatePurchaseArrivalActualWeight(row = {}, index = 0, event = {}) {
  purchaseArrivalActualWeights.value = {
    ...purchaseArrivalActualWeights.value,
    [purchaseArrivalDetailKey(row, index)]: compactText(event.detail?.value)
  }
}
function purchaseArrivalActualWeightNumber(row = {}, index = 0) {
  const text = compactText(purchaseArrivalActualWeightInput(row, index))
  return text ? firstNumber(text) : null
}
function purchaseArrivalWeightState(row = {}, index = 0) {
  const input = compactText(purchaseArrivalActualWeightInput(row, index))
  if (!input) return { tone: 'weight-default', text: '默认一致' }
  const actualWeight = firstNumber(input)
  if (actualWeight === null || actualWeight < 0) return { tone: 'weight-invalid', text: '重量无效' }
  const expectedWeight = purchaseArrivalDetailWeight(row)
  if (expectedWeight === null) return { tone: 'weight-normal', text: '已填写' }
  const tolerance = purchaseArrivalTolerance(row)
  const difference = Number((actualWeight - expectedWeight).toFixed(3))
  const mismatch = (tolerance.lower !== null && actualWeight < tolerance.lower)
    || (tolerance.upper !== null && actualWeight > tolerance.upper)
  const prefix = difference > 0 ? '+' : ''
  return {
    tone: mismatch ? 'weight-mismatch' : 'weight-normal',
    text: `${mismatch ? '超公差' : '公差内'} ${prefix}${purchaseArrivalWeightText(difference)}`
  }
}
function purchaseArrivalSummaryMeta(task = {}) {
  const payload = taskPayload(task)
  const details = warehouseTaskDetails(task)
  const detailQuantity = details.reduce((sum, row) => sum + (firstNumber(
    row.quantity,
    row.qty,
    row.pendingQuantity,
    row.pending_quantity,
    row.deliveryQuantity,
    row.delivery_quantity
  ) || 0), 0)
  const pendingQuantity = firstText(
    payload.pendingQuantity,
    payload.pending_quantity,
    payload.quantity,
    payload.qty,
    detailQuantity || ''
  )
  const expectedWeight = details.reduce((sum, row) => sum + (purchaseArrivalDetailWeight(row) || 0), 0)
  const actualWeight = details.reduce((sum, row, index) => {
    const actual = purchaseArrivalActualWeightNumber(row, index)
    return sum + (actual === null ? (purchaseArrivalDetailWeight(row) || 0) : actual)
  }, 0)
  const entries = [
    { label: '入库类型', value: purchaseArrivalTypeLabel(task) },
    { label: '待确认数量', value: `${pendingQuantity || '0'} 件` },
    { label: '明细', value: `${details.length} 条` },
    { label: '收货点', value: firstText(payload.receiveSiteName, payload.receive_site_name, payload.receiveSite, payload.receive_site, payload.receiverAddress, payload.receiver_address) },
    { label: '预计到货', value: formatTime(firstText(payload.expectedArrivalTime, payload.expected_arrival_time)) }
  ]
  if (isRawMaterialInboundTask(task)) {
    entries.push(
      { label: '理论总重量', value: `${purchaseArrivalWeightText(expectedWeight)} KG` },
      { label: '实际总重量', value: `${purchaseArrivalWeightText(actualWeight)} KG` }
    )
  }
  return entries.map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}
function purchaseArrivalNotice(task = {}) {
  return isRawMaterialInboundTask(task)
    ? '请按磅单填写实际入库重量；未填写默认与理论总重量一致。超出公差范围时，系统随入库自动上报重量异常并转品质处理。'
    : '仓库只确认实物入库。提交后物料进入“已入库待检”，系统自动派发品质质检任务；如有异常，由品质在质检环节上报，异常来源记录为仓库。'
}
function purchaseArrivalInvalidActualWeight(task = {}) {
  if (!isRawMaterialInboundTask(task)) return false
  return warehouseTaskDetails(task).some((row, index) => {
    const input = compactText(purchaseArrivalActualWeightInput(row, index))
    if (!input) return false
    const value = firstNumber(input)
    return value === null || value < 0
  })
}
function purchaseArrivalSubmittedDetails(task = {}) {
  const payload = taskPayload(task)
  const deliveryId = firstText(payload.deliveryId, payload.delivery_id, task.source_biz_id)
  return warehouseTaskDetails(task).map((row, index) => {
    const detail = {
      ...row,
      supplierDeliveryId: deliveryId,
      supplierDeliveryDetailId: firstText(row.supplierDeliveryDetailId, row.supplier_delivery_detail_id, row.deliveryDetailId, row.delivery_detail_id, row.id),
      orderId: firstText(row.orderId, row.order_id, row.purchaseOrderId, row.purchase_order_id, payload.orderId, payload.order_id),
      orderNo: firstText(row.orderNo, row.order_no, row.purchaseOrderNo, row.purchase_order_no, payload.orderNo, payload.order_no),
      orderDetailId: firstText(row.orderDetailId, row.order_detail_id, row.purchaseOrderDetailId, row.purchase_order_detail_id),
      inboundQuantity: detailRemainingInboundValue(row, task)
    }
    if (isRawMaterialInboundTask(task)) {
      detail.actualWeight = purchaseArrivalActualWeightNumber(row, index)
    }
    return detail
  })
}
function initializePurchaseArrivalWeights(task = {}) {
  purchaseArrivalActualWeights.value = Object.fromEntries(
    warehouseTaskDetails(task).map((row, index) => {
      const actualWeight = firstNumber(row.actualWeight, row.actual_weight)
      return [
        purchaseArrivalDetailKey(row, index),
        actualWeight === null ? '' : purchaseArrivalWeightText(actualWeight)
      ]
    })
  )
}
function outsourceActualWeightDetailKey(row = {}, index = 0) {
  return firstText(row.id, row.taskId, row.task_id, index)
}
function outsourceActualWeightTaskId(row = {}) {
  const taskId = firstNumber(row.id, row.taskId, row.task_id)
  return taskId !== null && taskId > 0 ? taskId : null
}
function outsourceActualWeightInput(row = {}, index = 0) {
  return outsourceActualWeightInputs.value[outsourceActualWeightDetailKey(row, index)] ?? ''
}
function changeOutsourceActualWeight(row = {}, index = 0, event = {}) {
  outsourceActualWeightInputs.value = {
    ...outsourceActualWeightInputs.value,
    [outsourceActualWeightDetailKey(row, index)]: compactText(event.detail?.value)
  }
}
function outsourceActualWeightNumber(row = {}, index = 0) {
  const input = compactText(outsourceActualWeightInput(row, index))
  return input ? firstNumber(input) : null
}
function outsourceActualWeightInvalidRow(row = {}, index = 0) {
  const input = compactText(outsourceActualWeightInput(row, index))
  const value = outsourceActualWeightNumber(row, index)
  return !input || outsourceActualWeightTaskId(row) === null || value === null || !(value > 0)
}
function outsourceActualWeightInvalid(task = {}) {
  if (!requiresOutsourceActualWeight(task)) return false
  return warehouseTaskDetails(task).some((row, index) => outsourceActualWeightInvalidRow(row, index))
}
function outsourceActualWeightRowsForSubmit(task = {}) {
  return warehouseTaskDetails(task).map((row, index) => ({
    taskId: Number(outsourceActualWeightTaskId(row)),
    actualWeight: Number(outsourceActualWeightNumber(row, index))
  }))
}
function initializeOutsourceActualWeights(task = {}) {
  outsourceActualWeightInputs.value = Object.fromEntries(
    warehouseTaskDetails(task).map((row, index) => {
      const actualWeight = firstNumber(row.actualWeight, row.actual_weight)
      return [
        outsourceActualWeightDetailKey(row, index),
        actualWeight === null ? '' : String(actualWeight)
      ]
    })
  )
}
function detailRemainingInboundValue(row = {}, task = {}) {
  const explicitRemaining = firstNumber(
    row.remainingQuantity,
    row.remaining_quantity,
    row.pendingInboundQty,
    row.pending_inbound_qty,
    row.inboundQty,
    row.inbound_quantity
  )
  if (explicitRemaining !== null) return explicitRemaining
  if (isPurchaseSupplierInboundTask(task)) {
    return firstNumber(
      row.quantity,
      row.qty,
      row.pendingQuantity,
      row.pending_quantity,
      row.deliveryQuantity,
      row.delivery_quantity
    ) ?? 0
  }
  return 0
}
function detailRemainingInboundQuantity(row = {}, task = {}) { return displayValue(detailRemainingInboundValue(row, task), '0') }
function detailInboundStatus(row = {}, task = {}) {
  const explicit = firstText(row.inboundStatusLabel, row.inbound_status_label)
  if (explicit) return explicit
  return detailRemainingInboundValue(row, task) > 0 ? '可入库' : '采购余额已被其他入库单占用'
}
function detailInboundStatusClass(row = {}, task = {}) {
  const status = firstText(row.inboundStatus, row.inbound_status)
  if (status === 'blocked_by_other_inbound' || detailRemainingInboundValue(row, task) <= 0) return 'inbound-status blocked'
  if (status === 'partially_available') return 'inbound-status partial'
  return 'inbound-status available'
}
function detailWarehouse(row = {}, task = {}) {
  const payload = taskPayload(task)
  if (needsInboundWarehouseSelection(task)) return displayValue(selectedTaskWarehouse(task))
  return displayValue(firstText(row.sourceLabel, row.source_label, row.targetWarehouse, row.target_warehouse, row.warehouseName, row.warehouse_name, row.warehouse, payload.sourceLabel, payload.source_label, payload.targetWarehouse, payload.target_warehouse, payload.warehouseName, payload.warehouse_name, payload.warehouse, inferredWarehouse(payload)))
}
function inferredWarehouse(payload = {}) {
  const target = firstText(payload.processorInboundTarget, payload.processor_inbound_target)
  if (['finished', 'semi_finished'].includes(target)) {
    return warehouseMasterRows.value.find((row) => row.defaultInventoryType === target)?.warehouseName || ''
  }
  const sourceType = firstText(payload.sourceType, payload.source_type)
  if (sourceType === 'semi_finished_stock') return warehouseMasterRows.value.find((row) => row.defaultInventoryType === 'semi_finished')?.warehouseName || ''
  if (sourceType === 'material_stock') return warehouseMasterRows.value.find((row) => row.warehouseName === '物料库')?.warehouseName || ''
  return ''
}
function warehouseTaskActionKind(task = {}) {
  const payload = isOutsourceMaterialSupplyTask(task) ? outsourceSupplyPayload(task) : taskPayload(task)
  const type = compactText(task.task_type || task.taskType || task.type).toLowerCase()
  if (isWarehouseMaterialHandoffTask(task)) return ''
  if (type === 'reconcile_statement_warehouse_confirm' || type === 'reconcile_warehouse_todo') return ''
  if (isWarehouseSupplierReturnTask(task)) return 'supplierReturn'
  const sourceType = compactText(payload.sourceType || payload.source_type || payload.sourceBizType || payload.source_biz_type).toLowerCase()
  const title = compactText(task.title || payload.title || payload.inboundNo || payload.inbound_no || payload.orderNo || payload.order_no)
  const badge = compactText(task.badge || task.badgeLabel || task.task_label || payload.badge || payload.badgeLabel)
  const sourceLabelText = compactText(payload.sourceLabel || payload.source_label || payload.sourceBizTypeLabel || payload.source_biz_type_label)
  const inboundLabelText = compactText(payload.inboundTypeLabel || payload.inbound_type_label || payload.inboundType || payload.inbound_type)
  if (type.includes('outsource_material_supply') || type.includes('shipment') || sourceType.includes('material_stock') || sourceType.includes('semi_finished_stock')) return 'shipment'
  if (type.includes('processor') || compactText(payload.processorInboundTarget || payload.processor_inbound_target)) return 'processorInbound'
  if (isPurchaseSupplierInboundTask(task)) return 'supplierInbound'
  if (type.includes('arrival') || title.includes('到货')) return 'arrival'
  if (
    type.includes('inbound') ||
    title.includes('入库') ||
    badge.includes('入库') ||
    sourceLabelText.includes('入库') ||
    inboundLabelText.includes('入库') ||
    firstText(payload.inboundId, payload.inbound_id, payload.inboundNo, payload.inbound_no, payload.id, task.source_biz_id)
  ) return 'inbound'
  if (firstText(task.id, task.source_biz_id, task.sourceBizId, payload.id)) return 'inbound'
  return ''
}
function warehouseTaskUsesInboundColumns(task = {}) {
  return warehouseTaskActionKind(task) === 'supplierInbound'
}
function openWarehouseReconcileTask() {
  uni.navigateTo({ url: '/pages/workflow/todo/index' })
}
function processorInboundPrimaryMeta(task = {}) {
  const payload = taskPayload(task)
  const details = warehouseTaskDetails(task)
  return [
    { label: '工单', value: firstText(payload.orderNo, payload.order_no) },
    { label: '加工方', value: firstText(payload.processorName, payload.processor_name, payload.partnerName, payload.partner_name) },
    { label: '明细', value: `${details.length} 条` },
    { label: '数量', value: firstText(payload.qty, payload.quantity, details.reduce((sum, row) => sum + (firstNumber(row.quantity, row.qty, row.inboundQuantity, row.inbound_quantity) || 0), 0)) }
  ].map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}
function processorInboundWarehouseName(task = {}) {
  const payload = taskPayload(task)
  const explicit = firstText(payload.warehouseName, payload.warehouse_name, payload.warehouse, payload.targetWarehouse, payload.target_warehouse)
  const target = selectedProcessorTarget(task)
  const options = warehouseOptionsForTask(task)
  if (explicit && options.some((row) => row.warehouseName === explicit)) return explicit
  return processorWarehouseByTarget(target)
}
function processorInboundFacts(task = {}) {
  const payload = taskPayload(task)
  const logisticsCompany = firstText(payload.logisticsCompany, payload.logistics_company)
  const trackingNo = firstText(payload.trackingNo, payload.tracking_no)
  return [
    { label: '发货单', value: firstText(payload.deliveryNo, payload.delivery_no, payload.shipmentNo, payload.shipment_no, task.source_biz_id) },
    { label: '目标仓库', value: processorInboundWarehouseName(task) },
    { label: '物流', value: [logisticsCompany, trackingNo].filter(Boolean).join(' / ') },
    { label: '发货时间', value: formatTime(firstText(payload.shippedAt, payload.shipped_at, task.created_at, task.createdAt)) }
  ].map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}
function warehouseTaskHasNoAvailableInbound(task = {}) {
  const details = warehouseTaskDetails(task)
  return warehouseTaskUsesInboundColumns(task) && details.length > 0 && details.every((row) => detailRemainingInboundValue(row, task) <= 0)
}
function canSubmitWarehouseTask(task = {}) {
  const kind = warehouseTaskActionKind(task)
  const status = compactText(task.status || 'pending')
  if (!kind || !WAREHOUSE_ACTIVE_TASK_STATUSES.includes(status)) return false
  if (kind === 'supplierReturn') return false
  return kind !== 'shipment' || taskIds(task).length > 0
}
function toggleWarehouseOutsourceGroup() { warehouseOutsourceOpen.value = !warehouseOutsourceOpen.value }
function warehouseOutsourceSourceGroupOpen(key) { return Boolean(warehouseOutsourceSourceOpen.value[key]) }
function toggleWarehouseOutsourceSourceGroup(key) {
  warehouseOutsourceSourceOpen.value = { ...warehouseOutsourceSourceOpen.value, [key]: !warehouseOutsourceSourceGroupOpen(key) }
}
function warehouseOutsourceGroupHint() {
  const count = warehouseOutsourceSupplyTasks.value.length
  if (count && warehouseOutsourceSupplyTasks.value.every(isOperationPrepTask)) return `${count} 项，展开后确认备料`
  return `${count} 项，展开后确认处理`
}
function warehouseTaskActionLabel(task = {}) {
  if (warehouseTaskHasNoAvailableInbound(task)) return '不可入库'
  const kind = warehouseTaskActionKind(task)
  if (isPurchaseSupplierInboundTask(task)) return '确认入库'
  if (kind === 'shipment') return isOperationPrepTask(task) ? '备料完成' : '确认发货并生成发货单'
  if (kind === 'arrival') return '到货确认'
  return '入库确认'
}
function warehouseTaskActionHint(task = {}) {
  if (isPurchaseSupplierInboundTask(task)) return '确认后同步更新 ERP，并自动派发品质质检任务'
  if (isOperationPrepTask(task)) return '备料完成即视为发货/收货交接，并通知加工商取货'
  if (warehouseTaskActionKind(task) === 'shipment') return '同一分组一次确认，提交前由 ERP 校验状态'
  return '确认后将同步更新 ERP 状态'
}
function warehouseTaskActionIcon(task = {}) {
  if (warehouseTaskHasNoAvailableInbound(task)) return 'locked'
  return isOutsourceMaterialSupplyTask(task) ? 'paperplane' : 'checkbox'
}
function taskIdValue(task = {}) {
  const payload = taskPayload(task)
  return firstText(
    payload.inboundId,
    payload.inbound_id,
    payload.deliveryId,
    payload.delivery_id,
    payload.shipmentId,
    payload.shipment_id,
    payload.batchId,
    payload.batch_id,
    payload.taskId,
    payload.task_id,
    payload.id,
    task.source_biz_id,
    task.sourceBizId,
    task.id
  )
}
function taskIds(task = {}) {
  const payload = isOutsourceMaterialSupplyTask(task) ? outsourceSupplyPayload(task) : taskPayload(task)
  const raw = payload.taskIds || payload.supplyTaskIds
  if (Array.isArray(raw)) return raw.filter((value) => typeof value === 'string' || typeof value === 'number')
  const single = firstText(payload.taskId, payload.task_id, payload.supplyTaskId, payload.supply_task_id, payload.id, task.source_biz_id, task.sourceBizId, task.id)
  return single ? [single] : []
}
function roleTaskCompletionKey(task = {}) {
  const ids = taskIds(task).map((value) => String(value)).sort()
  return [
    firstText(task.task_type, task.taskType, task.kind),
    ids.join(','),
    firstText(task.source_biz_id, task.sourceBizId, task.id)
  ].join(':')
}
function dismissCompletedRoleTask(task = {}) {
  const key = roleTaskCompletionKey(task)
  if (!key || completedRoleTaskKeys.value.includes(key)) return
  completedRoleTaskKeys.value = [...completedRoleTaskKeys.value, key]
}
async function submitWarehouseTask(task) {
  if (workflowSubmitting.value) return
  if (warehouseTaskHasNoAvailableInbound(task)) {
    toast.showErrorToast('该发货单的采购明细已被其他入库单占用，剩余可入库数量为0，不能重复入库，请先核对相关入库单')
    return
  }
  if (isRawMaterialInboundTask(task) && rawInboundHasInvalidWeight(task)) {
    toast.showErrorToast('实际入库重量必须是大于等于 0 的数字')
    return
  }
  if (requiresOutsourceActualWeight(task) && outsourceActualWeightInvalid(task)) {
    const missingParts = warehouseTaskDetails(task)
      .filter((row, index) => outsourceActualWeightInvalidRow(row, index))
      .map((row) => detailCode(row) !== '-' ? detailCode(row) : detailName(row))
    toast.showErrorToast(`热处理工序备料前请填写实际重量：${missingParts.join('、') || '全部零件'}`)
    return
  }
  const currentTaskId = taskIdValue(task)
  if (!currentTaskId && warehouseTaskActionKind(task) !== 'shipment') {
    toast.showErrorToast('缺少入库/到货业务ID，无法提交 ERP')
    return
  }
  workflowSubmitting.value = true
  try {
    let res = null
    const kind = warehouseTaskActionKind(task)
    const purchaseArrivalInbound = isPurchaseSupplierInboundTask(task)
    const inboundWarehouse = kind === 'processorInbound'
      ? processorWarehouseByTarget(selectedProcessorTarget(task))
      : (purchaseArrivalInbound
        ? '物料库'
        : (needsInboundWarehouseSelection(task) ? selectedTaskWarehouse(task) : ''))
    if (!purchaseArrivalInbound && needsInboundWarehouseSelection(task) && !inboundWarehouse) {
      toast.showErrorToast(warehouseMasterError.value || 'ERP 未配置与入库类型匹配的仓库')
      return
    }
    if (kind === 'inbound') res = await warehouseAiConversationApi.confirmWarehouseInbound({ inboundId: currentTaskId })
    else if (kind === 'arrival') res = await warehouseAiConversationApi.confirmWarehouseArrival({ deliveryId: currentTaskId })
    else if (kind === 'processorInbound') res = await warehouseAiConversationApi.confirmProcessorInbound({
      ...taskPayload(task),
      shipmentId: currentTaskId,
      details: warehouseTaskDetails(task),
      processorInboundTarget: selectedProcessorTarget(task),
      warehouse: inboundWarehouse
    })
    else if (kind === 'supplierInbound') res = await warehouseAiConversationApi.confirmSupplierInbound({
      ...taskPayload(task),
      deliveryId: currentTaskId,
      details: isRawMaterialInboundTask(task) ? rawInboundDetailRowsForSubmit(task) : warehouseTaskDetails(task),
      warehouse: inboundWarehouse
    })
    else if (kind === 'shipment') {
      const ids = taskIds(task)
      if (!ids.length) {
        toast.showErrorToast('缺少发货任务ID，无法提交 ERP')
        return
      }
      res = await warehouseAiConversationApi.confirmOutsourceMaterialShipment({
        taskIds: ids,
        lineWeights: requiresOutsourceActualWeight(task) ? outsourceActualWeightRowsForSubmit(task) : undefined,
        logisticsCompany: isOperationPrepTask(task) ? null : shipmentLogisticsCompany.value || null,
        trackingNo: isOperationPrepTask(task) ? null : shipmentTrackingNo.value || null,
        remark: shipmentRemark.value || null
      })
    }
    if (!res || res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res?.message || '提交失败')
      await loadTodoPage()
      return
    }
    dismissCompletedRoleTask(task)
    toast.showSuccessToast(res.data?.message || '已提交 ERP')
    closeWarehouseTaskDetail()
    await loadTodoPage()
  } catch (error) {
    toast.showErrorToast(error?.message || '仓库待办处理失败')
    await loadTodoPage()
  } finally {
    workflowSubmitting.value = false
  }
}

function traceEvents(trace = {}) { return getArray(trace.events || trace.timeline || trace.logs) }
function traceLatestPayload(trace = {}) {
  const merged = { ...getRecord(trace.payload) }
  traceEvents(trace).forEach((event) => {
    Object.entries(getRecord(event.payload) || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') merged[key] = value
    })
  })
  return merged
}
async function sendSuggestion(prompt) {
  inputText.value = prompt
  await sendMessage()
}
function traceIdentifiers(trace = {}) {
  const identifiers = getRecord(trace.identifiers) || {}
  return {
    ...traceLatestPayload(trace),
    ...Object.fromEntries(Object.entries(identifiers).filter(([, value]) => value !== undefined && value !== null && value !== ''))
  }
}
function tracePartyRecord(trace = {}) {
  const payload = traceLatestPayload(trace)
  const ids = getRecord(trace.identifiers)
  const event = currentTraceEvent(trace)
  const eventPayload = getRecord(event.payload)
  return [
    trace.supplier,
    trace.supplier_info,
    trace.supplierInfo,
    trace.vendor,
    trace.vendor_info,
    trace.partner,
    trace.partner_info,
    trace.processor,
    trace.processor_info,
    trace.business,
    trace.order,
    trace.request,
    trace.detail,
    ids.supplier,
    ids.supplier_info,
    ids.supplierInfo,
    ids.vendor,
    ids.partner,
    payload.supplier,
    payload.supplier_info,
    payload.supplierInfo,
    payload.vendor,
    payload.partner,
    payload.processor,
    payload.business,
    payload.order,
    payload.request,
    payload.detail,
    eventPayload.supplier,
    eventPayload.supplier_info,
    eventPayload.supplierInfo,
    eventPayload.vendor,
    eventPayload.partner,
    eventPayload.processor
  ].map(getRecord).find((item) => item && Object.keys(item).length) || {}
}
function currentTraceEvent(trace = {}) {
  const rows = traceEvents(trace).filter((event) => !['erp_callback_pending', 'erp_callback_retry', 'erp_callback_sent'].includes(event.stage))
  return rows[rows.length - 1] || traceEvents(trace)[traceEvents(trace).length - 1] || {}
}
function traceKey(trace = {}) { return firstText(trace.trace_key, trace.id, trace.key, traceTitle(trace)) }
function traceTitle(trace = {}) {
  const ids = traceIdentifiers(trace)
  return firstText(trace.title, ids.orderNo, ids.order_no, ids.requestNo, ids.request_no, trace.order_no, trace.orderNo, trace.purchase_order_no, trace.purchaseOrderNo, trace.design_no, trace.designNo, trace.trace_key, '订单流程')
}
function orderTraceMoldNo(trace = {}) { return purchaseOrderMoldNo(trace) }
function traceOrderType(trace = {}) {
  const ids = traceIdentifiers(trace)
  if (firstText(ids.orderNo, ids.order_no, trace.orderNo, trace.order_no)) return '订单'
  if (firstText(ids.requestNo, ids.request_no, trace.requestNo, trace.request_no)) return '采购申请'
  if (firstText(ids.designNo, ids.design_no, trace.designNo, trace.design_no)) return '设计单'
  return '订单流程'
}
function tracePartyName(trace = {}) {
  const ids = traceIdentifiers(trace)
  const party = tracePartyRecord(trace)
  return firstText(
    trace.supplier,
    trace.vendor,
    trace.partner,
    trace.processor,
    party.name,
    party.supplierName,
    party.supplier_name,
    party.companyName,
    party.company_name,
    party.vendorName,
    party.vendor_name,
    party.partnerName,
    party.partner_name,
    ids.supplierName,
    ids.supplier_name,
    ids.processorName,
    ids.processor_name,
    ids.partnerName,
    ids.partner_name,
    trace.supplierName,
    trace.supplier_name,
    trace.partnerName,
    trace.partner_name,
    '未关联对象'
  )
}
function traceDetailItems(trace = {}) {
  const ids = traceIdentifiers(trace)
  const event = currentTraceEvent(trace)
  return [
    { key: 'mold', label: '模号', value: orderTraceMoldNo(trace) },
    { key: 'part', label: '零件', value: firstText(ids.partNo, ids.part_no, ids.partName, ids.part_name, trace.partNo, trace.part_no) },
    { key: 'design', label: '设计单', value: firstText(ids.designNo, ids.design_no, trace.designNo, trace.design_no) },
    { key: 'request', label: '申请单号', value: firstText(ids.requestNo, ids.request_no, trace.requestNo, trace.request_no) },
    { key: 'order', label: '订单号', value: firstText(ids.orderNo, ids.order_no, trace.orderNo, trace.order_no, trace.purchaseOrderNo, trace.purchase_order_no) },
    { key: 'node', label: '当前节点', value: firstText(event.node_name, event.nodeName, event.stage_label, event.stageLabel, trace.current_node_name, trace.currentNodeName, traceStatusLabel(trace)) },
    { key: 'status', label: '最近记录', value: traceStatusLabel(trace) },
    { key: 'action', label: '处理说明', value: traceAction(trace) },
    { key: 'time', label: '发生时间', value: traceTime(trace) }
  ].filter((item) => item.value)
}
function traceSupplierItems(trace = {}) {
  const party = tracePartyRecord(trace)
  const ids = traceIdentifiers(trace)
  return [
    { key: 'name', label: '供应商名称', value: tracePartyName(trace) },
    { key: 'id', label: '供应商编号', value: firstText(party.id, party.supplierId, party.supplier_id, party.vendorId, party.vendor_id, ids.supplierId, ids.supplier_id) },
    { key: 'contact', label: '联系人', value: firstText(party.contactName, party.contact_name, party.contact, party.linkman, party.linkMan) },
    { key: 'phone', label: '联系电话', value: firstText(party.phone, party.mobile, party.telephone, party.tel) },
    { key: 'address', label: '地址', value: firstText(party.address, party.companyAddress, party.company_address) },
    { key: 'quote', label: '报价状态', value: firstText(party.quoteStatus, party.quote_status, ids.quoteStatus, ids.quote_status, traceStatusLabel(trace)) }
  ].filter((item) => item.value && item.value !== '未关联对象')
}
function traceTimestamp(trace = {}) {
  const event = currentTraceEvent(trace)
  const value = firstText(
    event.occurred_at,
    event.occurredAt,
    event.created_at,
    event.createdAt,
    trace.updated_at,
    trace.updatedAt,
    trace.created_at,
    trace.createdAt
  )
  const timestamp = Date.parse(String(value).replace(/-/g, '/'))
  return Number.isFinite(timestamp) ? timestamp : 0
}
function compareTraceEntries(left, right) {
  const timestampDiff = traceTimestamp(right.row) - traceTimestamp(left.row)
  return timestampDiff || left.index - right.index
}
function groupTraceRowsByParty(rows = []) {
  const map = new Map()
  rows.forEach((trace, index) => {
    const label = tracePartyName(trace)
    if (!map.has(label)) map.set(label, [])
    map.get(label).push({ row: trace, index })
  })
  return Array.from(map.entries())
    .map(([label, entries]) => {
      const items = entries.sort(compareTraceEntries).map((entry) => entry.row)
      return { key: label, label, items, firstTimestamp: traceTimestamp(items[0]) }
    })
    .sort((left, right) => right.firstTimestamp - left.firstTimestamp)
}
function traceSubtitle(trace = {}) {
  const ids = traceIdentifiers(trace)
  return firstText(trace.subtitle, orderTraceMoldNo(trace), ids.partNo, ids.part_no, ids.supplierName, ids.supplier_name, trace.supplier_name, trace.supplierName, trace.current_stage, trace.currentStage, '-')
}
const TRACE_STATUS_LABELS = Object.freeze({
  quote_pending: '待报价',
  pending_quote: '待报价',
  awaiting_quote: '待报价',
  quote_collecting: '待报价',
  quoted: '已报价',
  quote_submitted: '已报价',
  pending: '待处理',
  waiting_external: '等待外部处理',
  blocked: '已阻塞',
  completed: '已完成',
  done: '已完成',
  closed: '已关闭',
  inbound: '已入库',
  shipped: '已发货'
})
function traceCodeLabel(value) {
  const code = compactText(value)
  return TRACE_STATUS_LABELS[code] || code
}
function traceStatusLabel(trace = {}) {
  const event = currentTraceEvent(trace)
  return firstText(
    event.status_label,
    event.statusLabel,
    trace.status_label,
    trace.statusLabel,
    trace.current_status_label,
    trace.currentStatusLabel,
    traceCodeLabel(event.status),
    traceCodeLabel(trace.status),
    traceCodeLabel(trace.current_status),
    '-'
  )
}
function traceAction(trace = {}) {
  const event = currentTraceEvent(trace)
  return firstText(event.blocker, event.next_action, event.nextAction, trace.blocker, trace.next_action, trace.nextAction, trace.current_action, trace.currentAction, traceSubtitle(trace))
}
function traceTime(trace = {}) {
  const event = currentTraceEvent(trace)
  return formatTime(firstText(event.occurred_at, event.occurredAt, event.created_at, event.createdAt, trace.updated_at, trace.updatedAt, trace.created_at, trace.createdAt))
}
function traceIdentifierItems(trace = {}) {
  const ids = traceIdentifiers(trace)
  const supplier = tracePartyName(trace)
  return [
    { key: 'mold', label: '模号', value: orderTraceMoldNo(trace) },
    { key: 'part', label: '零件', value: firstText(ids.partNo, ids.part_no) },
    { key: 'request', label: '申请', value: firstText(ids.requestNo, ids.request_no, trace.requestNo, trace.request_no) },
    { key: 'order', label: '订单', value: firstText(ids.orderNo, ids.order_no, trace.orderNo, trace.order_no) },
    { key: 'supplier', label: '供应商', value: supplier === '未关联对象' ? '' : supplier },
    { key: 'statement', label: '对账单', value: firstText(ids.statementNo, ids.statement_no) },
    { key: 'stage', label: '业务阶段', value: traceStatusLabel(trace) }
  ].filter((item) => item.value)
}
function traceRecentItems(trace = {}) {
  const ids = traceIdentifiers(trace)
  const event = currentTraceEvent(trace)
  return [
    {
      key: 'node',
      label: '当前节点',
      value: firstText(
        event.node_name,
        event.nodeName,
        event.stage_label,
        event.stageLabel,
        trace.current_node_name,
        trace.currentNodeName,
        trace.current_stage_label,
        trace.currentStageLabel,
        traceStatusLabel(trace)
      )
    },
    {
      key: 'record',
      label: '最近记录',
      value: traceStatusLabel(trace)
    },
    {
      key: 'action',
      label: '处理说明',
      value: firstText(event.blocker, event.next_action, event.nextAction, trace.blocker, trace.next_action, trace.nextAction, ids.message, ids.summary, trace.description, traceSubtitle(trace))
    },
    {
      key: 'time',
      label: '发生时间',
      value: traceTime(trace)
    }
  ].filter((item) => item.value)
}
function traceTimeline(trace = {}) {
  const seen = new Set()
  return [...traceEvents(trace)].reverse().map((event) => {
    const label = firstText(event.status_label, event.statusLabel, traceCodeLabel(event.status), traceCodeLabel(event.stage))
    const key = `${event.stage}:${label}:${event.occurred_at || event.occurredAt || event.created_at || event.createdAt}`
    if (!label || seen.has(key)) return null
    seen.add(key)
    return {
      id: firstText(event.id, key),
      label,
      actionText: firstText(event.blocker, event.next_action, event.nextAction, event.message, event.summary),
      time: formatTime(firstText(event.occurred_at, event.occurredAt, event.created_at, event.createdAt))
    }
  }).filter(Boolean).slice(0, 5)
}
function traceStatusTone(trace = {}) {
  const event = currentTraceEvent(trace)
  const status = compactText(event.status || trace.status || trace.current_status)
  if (['done', 'completed', 'inbound'].includes(status)) return 'ok'
  if (['blocked', 'waiting_external', 'pending'].includes(status)) return 'warn'
  return 'pending'
}

function uiActionLabel(action) { return firstText(action.label, action.title, action.name, '结果操作') }
function uiActionDescription(action) { return firstText(action.description, action.desc, action.summary) }
function handleUiAction(action) {
  if (action.prompt) {
    inputText.value = action.prompt
    sendMessage()
    return
  }
  if (action.routePath && action.routePath.startsWith('/pages/')) uni.navigateTo({ url: action.routePath })
}
function widgetTitle(widget = {}) { return firstText(widget.title, widget.label, widget.name, '查询结果') }
function widgetSubtitle(widget = {}) { return firstText(widget.subtitle, widget.description, widget.desc) }
function widgetBadge(widget = {}) { return firstText(widget.badge, widget.badgeLabel, widget.badge_label) }
function widgetMessage(widget = {}) { return firstText(widget.message, widget.summary) }
function widgetStats(widget = {}) { return getArray(widget.stats).slice(0, 4) }
function widgetSections(widget = {}) { return getArray(widget.sections).filter((section) => widgetRows(section).length || getArray(section.columns || section.tableColumns || section.table_columns).length) }
function widgetRows(section = {}) { return getArray(section.rows || section.items || section.data).map((row) => getRecord(row)).filter(Boolean).slice(0, 12) }
function widgetSectionTitle(section = {}) { return firstText(section.title, section.label, section.name, '明细') }
function widgetColumns(section = {}) {
  const rows = widgetRows(section)
  const explicit = getArray(section.columns || section.tableColumns || section.table_columns)
    .map((column) => ({
      key: firstText(column.key, column.prop, column.field, column.name),
      label: firstText(column.label, column.title, column.name, column.key, column.prop)
    }))
    .filter((column) => column.key)
  if (explicit.length) return explicit.slice(0, 6)
  const firstRow = rows[0] || {}
  return Object.keys(firstRow).slice(0, 6).map((key) => ({ key, label: key }))
}
function widgetTableStyle(section = {}) { return { width: `${Math.max(widgetColumns(section).length, 4) * 170}rpx` } }
function widgetRowStyle(section = {}) { return { gridTemplateColumns: `repeat(${Math.max(widgetColumns(section).length || 1, 1)}, minmax(0, 1fr))` } }
function isChipSection(section = {}) {
  const rows = widgetRows(section)
  if (!rows.length || rows.length > 8) return false
  const columns = widgetColumns(section)
  return columns.length <= 2 && rows.every((row) => widgetRowLabel(row) !== '-')
}
function widgetRowLabel(row = {}) {
  return displayValue(firstText(row.warehouseName, row.warehouse_name, row.name, row.label, row.title, row.value, row.code))
}
function cellText(value) {
  if (Array.isArray(value)) return value.map((item) => displayValue(item)).join('、')
  if (getRecord(value)) return JSON.stringify(value)
  return displayValue(value)
}
async function sendWidgetChipQuery(row = {}) {
  const label = widgetRowLabel(row)
  if (!label || label === '-') return
  inputText.value = `查看 ${label} 库存明细`
  await sendMessage()
}
function openInventoryQuery() {
  inventoryQuerySearched.value = false
  inventoryQueryRows.value = []
  inventoryQueryResultTitle.value = ''
  inventoryQueryPopup.value?.open?.()
}
function closeInventoryQuery() {
  inventoryQueryPopup.value?.close?.()
}
function changeInventoryQueryType(event) {
  inventoryQueryTypeIndex.value = Number(event.detail.value) || 0
  inventoryQuerySearched.value = false
  inventoryQueryRows.value = []
}
function changeInventoryWarehouse(event) {
  inventoryWarehouseIndex.value = Number(event.detail.value) || 0
  inventoryQuerySearched.value = false
  inventoryQueryRows.value = []
}
async function submitInventoryQuery() {
  const type = inventoryQueryTypes[inventoryQueryTypeIndex.value] || inventoryQueryTypes[0]
  const warehouse = inventoryWarehouseOptions[inventoryWarehouseIndex.value]?.value || ''
  const keyword = compactText(inventoryKeyword.value)
  inventoryQuerySearched.value = true
  if (type.value === 'warehouses') {
    inventoryQueryResultTitle.value = '仓库列表'
    inventoryQueryRows.value = inventoryWarehouseOptions.filter((item) => item.value).map((item) => ({ name: item.label, prompt: `查看${item.label}库存概况` }))
    return
  }
  inventoryQueryResultTitle.value = warehouse ? `${warehouse}库存明细` : '库存明细'
  inventoryQueryRows.value = []
}

async function sendInventoryQueryToAi() {
  const prompt = buildInventoryQueryPrompt()
  inputText.value = prompt
  closeInventoryQuery()
  await sendMessage()
}

async function queryInventoryRow(row = {}) {
  inputText.value = firstText(row.prompt, `查看 ${row.name} 库存明细`)
  closeInventoryQuery()
  await sendMessage()
}

function buildInventoryQueryPrompt() {
  const type = inventoryQueryTypes[inventoryQueryTypeIndex.value] || inventoryQueryTypes[0]
  const warehouse = inventoryWarehouseOptions[inventoryWarehouseIndex.value]?.value || ''
  const keyword = compactText(inventoryKeyword.value)
  const parts = []
  if (type.value === 'warehouses') parts.push('查看仓库列表和库存概况')
  if (type.value === 'mold') parts.push('查询模具库存')
  if (type.value === 'material') parts.push('查询物料库存')
  if (type.value === 'arrival') parts.push('查询到货状态或收货异常')
  if (warehouse) parts.push(`仓库：${warehouse}`)
  if (keyword) parts.push(`关键词：${keyword}`)
  return parts.join('，') || '查询仓库库存'
}
function interactionTitle(interaction) { return firstText(interaction?.title, interaction?.name, '需要确认') }
function interactionMessage(interaction) { return firstText(interaction?.message, interaction?.description) }
function interactionOptions(interaction) {
  return getArray(interaction?.options).map((option, index) => ({
    label: firstText(option.label, option.title, option.value, `选项 ${index + 1}`),
    value: option.value ?? option.label,
    description: firstText(option.description, option.desc)
  }))
}
async function submitInteraction(interaction, option) {
  const actionType = compactText(interaction?.actionType)
  if (actionType === 'warehouse.query.select_warehouse') {
    const moldNo = firstText(interaction.values?.moldNo, interaction.values?.mold_no)
    const selectedWarehouse = firstText(option?.value, option?.label)
    if (moldNo && selectedWarehouse) {
      inputText.value = `查看 ${selectedWarehouse} ${moldNo} 零件明细`
      await sendMessage()
    }
    return
  }
  if (actionType === 'warehouse.query.select_mold') {
    const warehouseName = firstText(interaction.values?.warehouseName, interaction.values?.warehouse_name)
    const selectedMoldNo = firstText(option?.value, option?.label)
    if (warehouseName && selectedMoldNo) {
      inputText.value = `查看 ${warehouseName} ${selectedMoldNo} 零件明细`
      await sendMessage()
    }
    return
  }
  toast.showToast('该确认项请在对应业务页面继续处理')
}

function messageKey(message, index) { return message.id || `${message.role}-${message.createdAt}-${index}` }
function scrollBottom() { nextTick(() => { scrollIntoView.value = ''; nextTick(() => { scrollIntoView.value = 'message-bottom' }) }) }
function formatTime(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  const pad = (num) => String(num).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
function formatRelativeTime(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  const diff = Date.now() - date.getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
  return formatTime(value)
}
function dateGroup(value) {
  const date = value ? new Date(value) : new Date()
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const time = date.getTime()
  if (time >= startToday) return '今天'
  if (time >= startToday - 86400000) return '昨天'
  if (time >= startToday - 7 * 86400000) return '近七天'
  return '更早'
}

async function initPage() {
  const ok = await authGuard(['ai:procurementConversation:warehouseUser'], ['warehouse_user'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await Promise.all([loadWarehouseMaster(), openTodo()])
}
onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'todo') loadTodoPage()
  if (currentMode.value === 'todo') loadWarehouseMaster()
  if (currentMode.value === 'orderCenter') refreshOrderCenter()
  if (currentMode.value === 'chat' && sessionId.value) refreshCurrentSessionMessages()
})
</script>

<style scoped>
.strong { font-weight: 700; }
.page { height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height: 0; background: #f4f7fb; display: flex; flex-direction: column; overflow: hidden; color: #0f172a; }
.chat-head { flex: 0 0 auto; padding: 18rpx 24rpx; background: #fff; border-bottom: 1rpx solid #dbe4ef; display: flex; align-items: center; gap: 14rpx; }
.chat-title-wrap { flex: 1; min-width: 0; }
.chat-title { display: block; font-size: 31rpx; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chat-subtitle { display: block; margin-top: 4rpx; font-size: 22rpx; color: #64748b; }
.icon-btn { width: 60rpx; height: 60rpx; min-height: 60rpx; margin: 0; padding: 0; border: 0; border-radius: 14rpx; background: #eff6ff; display: flex; align-items: center; justify-content: center; }
.menu-btn { background: transparent; }
.mode-tabs { flex: 0 0 auto; padding: 14rpx 20rpx; background: #eef3f9; border-bottom: 1rpx solid #dbe4ef; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10rpx; }
.mode-tab { min-width: 0; height: 70rpx; min-height: 70rpx; margin: 0; padding: 0 8rpx; border: 0; border-radius: 14rpx; background: transparent; display: flex; align-items: center; justify-content: center; gap: 8rpx; }
.mode-tab text { color: #334155; font-size: 24rpx; font-weight: 800; }
.mode-tab.active { background: #dde7f3; }
.quick-links { flex: 0 0 auto; padding: 12rpx 20rpx 6rpx; background: #eef3f9; white-space: nowrap; border-bottom: 1rpx solid #dbe4ef; }
.quick-link { display: inline-flex; align-items: center; gap: 6rpx; margin-right: 12rpx; padding: 8rpx 18rpx; border: 1rpx solid #dbe4ef; border-radius: 999rpx; background: #fff; color: #334155; font-size: 22rpx; font-weight: 700; }
.content-scroll { flex: 1 1 0; height: 0; min-height: 0; }
.content-inner { width: 100%; min-height: 100%; padding: 20rpx; box-sizing: border-box; overflow-x: hidden; }
.page-title-row,.order-panel-head,.task-card-head,.erp-actions { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; min-width: 0; }
.view-title { display: block; font-size: 38rpx; line-height: 1.25; font-weight: 900; }
.small-btn,.query-btn,.icon-refresh { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; display: flex; align-items: center; justify-content: center; gap: 8rpx; color: #334155; font-size: 22rpx; font-weight: 800; }
.panel-head { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; padding: 20rpx; border-bottom: 1rpx solid #e2e8f0; }
.panel-head > view { min-width: 0; }
.panel-title { display: block; color: #0f172a; font-size: 29rpx; line-height: 1.3; font-weight: 900; }
.panel-subtitle { display: block; margin-top: 4rpx; color: #64748b; font-size: 21rpx; }
.summary-card,.order-stats { margin-top: 18rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; overflow: hidden; display: grid; grid-template-columns: repeat(3, 1fr); }
.summary-card view,.order-stats view { min-width: 0; padding: 22rpx; border-right: 1rpx solid #e2e8f0; }
.summary-card view:last-child,.order-stats view:last-child { border-right: 0; }
.summary-card text,.order-stats text { display: block; color: #64748b; font-size: 21rpx; }
.summary-card text:last-child,.order-stats text:last-child { margin-top: 6rpx; color: #0f172a; font-size: 34rpx; font-weight: 900; }
.state-card { margin-top: 18rpx; padding: 24rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; color: #64748b; font-size: 23rpx; }
.state-card.error { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
.task-list,.trace-list { margin-top: 18rpx; display: grid; gap: 18rpx; }
.task-list.inner { margin-top: 0; padding: 16rpx; background: #f8fafc; border-top: 1rpx solid #e2e8f0; }
.task-group-card { min-width: 0; border: 1rpx solid #cfe5e1; border-radius: 18rpx; background: #fff; box-shadow: 0 12rpx 32rpx rgba(15,118,110,.08); overflow: hidden; }
.task-group-head { min-height: 98rpx; padding: 16rpx 18rpx; background: linear-gradient(135deg, #f0fdfa 0%, #f8fafc 72%); display: flex; align-items: center; justify-content: space-between; gap: 16rpx; box-sizing: border-box; }
.task-group-heading { flex: 1; min-width: 0; display: flex; align-items: center; gap: 14rpx; }
.task-group-heading > view:last-child { min-width: 0; }
.task-group-icon { flex: 0 0 auto; width: 58rpx; height: 58rpx; border: 1rpx solid #99f6e4; border-radius: 16rpx; background: #ccfbf1; display: flex; align-items: center; justify-content: center; box-shadow: inset 0 0 0 1rpx rgba(255,255,255,.7); }
.task-group-title { display: block; color: #134e4a; font-size: 26rpx; line-height: 1.3; font-weight: 900; }
.task-group-subtitle { display: block; margin-top: 5rpx; color: #64748b; font-size: 20rpx; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.task-group-toggle { flex: 0 0 auto; min-width: 68rpx; height: 48rpx; padding: 0 10rpx 0 14rpx; border: 1rpx solid #99f6e4; border-radius: 999rpx; background: rgba(255,255,255,.88); display: flex; align-items: center; justify-content: center; gap: 6rpx; box-sizing: border-box; }
.task-group-toggle > text { color: #0f766e; font-size: 21rpx; font-weight: 900; }
.task-group-card { width: 100%; min-width: 0; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; overflow: hidden; box-sizing: border-box; }
.warehouse-handoff-list { padding: 16rpx; border-top: 1rpx solid #dbe4ef; background: #f8fafc; display: grid; gap: 18rpx; }
.warehouse-handoff-stack { min-width: 0; display: grid; gap: 18rpx; }
.handoff-card { border-color: #d7e1ed; box-shadow: 0 5rpx 18rpx rgba(15,23,42,.04); }
.handoff-card .tag-row { flex-wrap: wrap; margin-bottom: 10rpx; }
.handoff-card .tag { border: 1rpx solid #dbe4ef; background: #f8fafc; color: #475569; }
.handoff-card .tag.warn { border-color: #fed7aa; background: #fff7ed; color: #c2410c; }
.handoff-card .tag.danger { border-color: #fecaca; background: #fef2f2; color: #dc2626; }
.handoff-card-head { min-height: 118rpx; padding: 18rpx 20rpx; display: flex; align-items: center; justify-content: space-between; gap: 14rpx; box-sizing: border-box; }
.handoff-card-head > view { flex: 1; min-width: 0; }
.handoff-card-title { display: block; color: #0f172a; font-size: 28rpx; line-height: 1.3; font-weight: 900; }
.handoff-card-summary { display: block; margin-top: 5rpx; color: #64748b; font-size: 20rpx; line-height: 1.4; }
.handoff-card-body { border-top: 1rpx solid #dbe4ef; background: #f8fafc; }
.handoff-section-heading { padding: 16rpx 20rpx; border-bottom: 1rpx solid #e2e8f0; background: #fff; }
.handoff-section-heading text { display: block; }
.handoff-section-heading text:first-child { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.handoff-section-heading text:last-child { margin-top: 4rpx; color: #64748b; font-size: 19rpx; line-height: 1.35; }
.handoff-empty { padding: 24rpx 20rpx; color: #64748b; font-size: 21rpx; text-align: center; }
.handoff-detail-row { margin: 14rpx; padding: 16rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; }
.handoff-detail-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.handoff-detail-head text:first-child { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.handoff-detail-head text:last-child { color: #2563eb; font-size: 19rpx; font-weight: 800; }
.handoff-detail-grid { margin-top: 12rpx; display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10rpx; }
.handoff-detail-grid > view { min-width: 0; }
.handoff-detail-grid .wide { grid-column: 1 / -1; }
.handoff-detail-grid text,.handoff-detail-grid .strong { display: block; overflow-wrap: anywhere; }
.handoff-detail-grid text { color: #64748b; font-size: 18rpx; }
.handoff-detail-grid .strong { margin-top: 3rpx; color: #0f172a; font-size: 20rpx; }
.handoff-category-list { padding: 14rpx; display: grid; gap: 10rpx; }
.handoff-category,.handoff-history-group { border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; overflow: hidden; }
.handoff-category-head { min-height: 76rpx; padding: 13rpx 16rpx; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; box-sizing: border-box; }
.handoff-category-head > view { flex: 1; min-width: 0; }
.handoff-category-head text { display: block; }
.handoff-category-head text:first-child { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.handoff-category-head text:last-child { margin-top: 4rpx; color: #64748b; font-size: 19rpx; line-height: 1.35; }
.handoff-category-body { border-top: 1rpx solid #e2e8f0; }
.handoff-preparation-tree { background: #f8fafc; }
.handoff-selection-toolbar { min-height: 70rpx; padding: 10rpx 14rpx; border-bottom: 1rpx solid #e2e8f0; background: #fff; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; box-sizing: border-box; }
.handoff-selection-toolbar > text { color: #64748b; font-size: 19rpx; }
.handoff-selection-toolbar > button { width: auto; height: 50rpx; min-height: 50rpx; margin: 0; padding: 0 15rpx; border: 1rpx solid #dbe4ef; border-radius: 9rpx; background: #fff; color: #0f172a; font-size: 20rpx; font-weight: 800; }
.handoff-tree-level { min-width: 0; background: #fff; overflow: hidden; }
.handoff-tree-level + .handoff-tree-level { border-top: 1rpx solid #dbe4ef; }
.handoff-tree-level.shift-level { margin: 14rpx; border: 1rpx solid #bfdbfe; border-radius: 11rpx; background: #eff6ff; }
.handoff-tree-level.project-level,.handoff-tree-level.mold-level,.handoff-tree-level.part-level { border: 1rpx solid #dbe4ef; border-radius: 9rpx; }
.handoff-tree-level.project-level + .handoff-tree-level.project-level,.handoff-tree-level.mold-level + .handoff-tree-level.mold-level,.handoff-tree-level.part-level + .handoff-tree-level.part-level { margin-top: 10rpx; }
.handoff-tree-head { min-height: 78rpx; padding: 11rpx 12rpx; background: #f8fafc; display: flex; align-items: center; gap: 10rpx; box-sizing: border-box; }
.handoff-tree-head.shift-head { background: #eff6ff; }
.handoff-checkbox { flex: 0 0 40rpx; width: 40rpx; height: 44rpx; min-height: 44rpx; margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent; display: flex; align-items: center; justify-content: center; }
.handoff-tree-copy { flex: 1; min-width: 0; }
.handoff-tree-copy > view { display: flex; align-items: baseline; flex-wrap: wrap; gap: 7rpx; }
.handoff-tree-copy text,.handoff-tree-copy .strong { letter-spacing: 0; overflow-wrap: anywhere; }
.handoff-tree-copy > view .strong { color: #0f172a; font-size: 21rpx; line-height: 1.35; }
.handoff-tree-copy > text { display: block; margin-top: 4rpx; color: #475569; font-size: 18rpx; line-height: 1.35; }
.handoff-tree-label { color: #64748b; font-size: 18rpx; }
.handoff-urgent { color: #dc2626; font-size: 17rpx; font-weight: 900; }
.handoff-tree-body { padding: 10rpx; border-top: 1rpx solid #dbe4ef; background: #fff; }
.handoff-tree-body.mold-list { background: #f8fafc; }
.handoff-tree-body.part-list { background: #fff; }
.handoff-record-list { border-top: 1rpx solid #dbe4ef; background: #fff; }
.handoff-record-row { padding: 12rpx; display: flex; align-items: flex-start; gap: 8rpx; }
.handoff-record-row + .handoff-record-row { border-top: 1rpx solid #edf2f7; }
.handoff-record-row.selected { background: #eff6ff; }
.handoff-record-content { flex: 1; min-width: 0; }
.handoff-record-facts { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 9rpx; }
.handoff-record-facts > view { min-width: 0; }
.handoff-record-facts .wide { grid-column: 1 / -1; }
.handoff-record-facts text,.handoff-record-facts .strong { display: block; overflow-wrap: anywhere; }
.handoff-record-facts text { color: #64748b; font-size: 17rpx; }
.handoff-record-facts .strong { margin-top: 3rpx; color: #0f172a; font-size: 19rpx; line-height: 1.35; }
.handoff-material-trigger { width: 100%; min-height: 62rpx; margin: 11rpx 0 0; padding: 9rpx 12rpx; border: 1rpx solid #bfdbfe; border-radius: 9rpx; background: #eff6ff; display: flex; align-items: center; justify-content: space-between; gap: 10rpx; text-align: left; box-sizing: border-box; }
.handoff-material-trigger > view { flex: 1; min-width: 0; }
.handoff-material-trigger text { display: block; color: #1d4ed8; font-size: 19rpx; line-height: 1.3; }
.handoff-material-trigger text:first-child { color: #0f172a; font-size: 20rpx; font-weight: 900; }
.handoff-select-row { width: 100%; min-height: 82rpx; margin: 0; padding: 13rpx 16rpx; border: 0; border-bottom: 1rpx solid #edf2f7; border-radius: 0; background: #fff; display: flex; align-items: center; gap: 12rpx; text-align: left; box-sizing: border-box; }
.handoff-select-row:last-child { border-bottom: 0; }
.handoff-select-row.selected { background: #eff6ff; }
.handoff-select-row > view { flex: 1; min-width: 0; }
.handoff-select-row text { display: block; white-space: normal; overflow-wrap: anywhere; }
.handoff-select-row text:first-child { color: #0f172a; font-size: 21rpx; line-height: 1.35; font-weight: 800; }
.handoff-select-row text:last-child { margin-top: 4rpx; color: #64748b; font-size: 18rpx; line-height: 1.35; }
.handoff-action-footer { padding: 14rpx 16rpx; border-top: 1rpx solid #dbe4ef; background: #fff; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.handoff-action-footer > text { color: #475569; font-size: 20rpx; }
.handoff-action-footer > view { display: flex; gap: 10rpx; }
.handoff-action-footer .small-btn { height: 54rpx; min-height: 54rpx; padding: 0 13rpx; }
.handoff-process-btn { height: 54rpx; min-height: 54rpx; margin: 0; padding: 0 20rpx; border: 0; border-radius: 10rpx; background: #2563eb; color: #fff; font-size: 21rpx; font-weight: 900; }
.handoff-process-btn[disabled] { background: #94a3b8; color: #f8fafc; }
.handoff-history-group { margin: 14rpx; }
.handoff-history-row { padding: 14rpx 16rpx; border-bottom: 1rpx solid #edf2f7; }
.handoff-history-row:last-child { border-bottom: 0; }
.handoff-history-row > view { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; }
.handoff-history-row > text { display: block; margin-top: 5rpx; color: #475569; font-size: 19rpx; line-height: 1.4; overflow-wrap: anywhere; }
.handoff-history-row > text:last-child { color: #64748b; font-size: 18rpx; }
.handoff-history-row > view > text:first-child { color: #0f172a; font-size: 21rpx; font-weight: 900; }
.material-detail-dialog { width: 960rpx; max-width: 92vw; max-height: 82vh; border-radius: 18rpx; background: #fff; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 26rpx 70rpx rgba(15,23,42,.22); }
.material-detail-head { flex: 0 0 auto; padding: 22rpx; border-bottom: 1rpx solid #e2e8f0; display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }
.material-detail-head > view { flex: 1; min-width: 0; }
.material-detail-eyebrow,.material-detail-title,.material-detail-subtitle { display: block; min-width: 0; }
.material-detail-eyebrow { color: #64748b; font-size: 20rpx; font-weight: 800; }
.material-detail-title { margin-top: 6rpx; color: #0f172a; font-size: 32rpx; line-height: 1.25; font-weight: 900; word-break: break-word; }
.material-detail-subtitle { margin-top: 7rpx; color: #475569; font-size: 21rpx; line-height: 1.35; }
.dialog-close-btn { flex: 0 0 auto; width: 58rpx; height: 58rpx; min-height: 58rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: #f1f5f9; display: flex; align-items: center; justify-content: center; }
.material-detail-body { flex: 1 1 auto; min-height: 260rpx; max-height: 58vh; padding: 20rpx 22rpx; box-sizing: border-box; background: #fff; }
.material-detail-empty { padding: 48rpx 22rpx; color: #64748b; font-size: 22rpx; text-align: center; }
.material-mold-groups { display: flex; flex-direction: column; gap: 18rpx; }
.material-mold-group { border-radius: 14rpx; overflow: hidden; }
.material-mold-parent { min-height: 76rpx; padding: 0 22rpx; border: 1rpx solid #bfdbfe; border-radius: 14rpx; background: #eff6ff; display: flex; align-items: center; justify-content: space-between; gap: 14rpx; box-sizing: border-box; }
.material-mold-identity { min-width: 0; display: flex; align-items: center; gap: 14rpx; }
.material-mold-identity text { color: #64748b; font-size: 20rpx; font-weight: 800; }
.material-mold-identity .strong { color: #0f172a; font-size: 25rpx; font-weight: 900; word-break: break-word; }
.material-mold-summary { flex: 0 0 auto; display: flex; align-items: center; gap: 10rpx; color: #64748b; font-size: 20rpx; font-weight: 800; }
.material-mold-detail { margin-top: 14rpx; padding: 14rpx; border: 1rpx solid #dbeafe; border-radius: 14rpx; background: #f8fbff; box-sizing: border-box; }
.material-card-toolbar { min-height: 58rpx; margin-bottom: 12rpx; padding: 0 14rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; display: flex; align-items: center; gap: 10rpx; color: #334155; font-size: 21rpx; font-weight: 800; }
.material-card-toolbar checkbox { transform: scale(.82); }
.material-line-card-list { display: flex; flex-direction: column; gap: 12rpx; }
.material-line-card { padding: 14rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; box-sizing: border-box; }
.material-line-card.selected { border-color: #60a5fa; background: #eff6ff; }
.material-line-card-head { display: flex; align-items: flex-start; gap: 10rpx; }
.material-line-card-head checkbox { flex: 0 0 auto; transform: scale(.82); margin-top: -2rpx; }
.material-line-title { flex: 1; min-width: 0; }
.material-line-title text { display: block; min-width: 0; word-break: break-word; overflow-wrap: anywhere; }
.material-line-title text:first-child { color: #0f172a; font-size: 23rpx; line-height: 1.35; font-weight: 900; }
.material-line-title text:last-child { margin-top: 4rpx; color: #64748b; font-size: 19rpx; font-weight: 800; }
.material-line-qty { flex: 0 0 auto; max-width: 120rpx; padding: 6rpx 10rpx; border-radius: 999rpx; background: #eef6ff; color: #2563eb; font-size: 19rpx; line-height: 1.2; font-weight: 900; text-align: center; word-break: break-word; }
.material-line-fields { margin-top: 12rpx; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8rpx; }
.material-line-field { min-width: 0; padding: 10rpx 12rpx; border: 1rpx solid #edf2f7; border-radius: 9rpx; background: #f8fafc; box-sizing: border-box; }
.material-line-field.full { grid-column: 1 / -1; }
.material-line-field text,.material-line-field .strong { display: block; min-width: 0; word-break: break-word; overflow-wrap: anywhere; }
.material-line-field text { color: #64748b; font-size: 18rpx; font-weight: 800; }
.material-line-field .strong { margin-top: 4rpx; color: #172033; font-size: 20rpx; line-height: 1.35; font-weight: 900; }
.material-detail-footer { flex: 0 0 auto; padding: 16rpx 22rpx 20rpx; border-top: 1rpx solid #e2e8f0; background: #fff; display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }
.material-detail-footer text { flex: 1; min-width: 0; color: #475569; font-size: 21rpx; line-height: 1.35; word-break: break-word; }
.material-detail-footer button { min-width: 130rpx; }
.task-action { height: 52rpx; min-height: 52rpx; margin: 0; padding: 0 16rpx; border-radius: 10rpx; font-size: 21rpx; font-weight: 800; }
.task-action.primary { border: 1rpx solid #2563eb; background: #2563eb; color: #fff; box-shadow: 0 8rpx 18rpx rgba(37,99,235,.18); }
.task-action[disabled] { opacity: .5; }
.task-group-head { min-height: 92rpx; padding: 16rpx 20rpx; background: #f1f5f9; display: flex; align-items: center; justify-content: space-between; gap: 14rpx; box-sizing: border-box; }
.task-group-head > view:not(.task-group-heading) { flex: 1; min-width: 0; display: grid; gap: 5rpx; }
.task-group-title { color: #0f172a; font-size: 25rpx; line-height: 1.3; font-weight: 900; }
.task-group-subtitle { color: #64748b; font-size: 21rpx; line-height: 1.35; }
.reconcile-task-list { padding: 16rpx; border-top: 1rpx solid #dbe4ef; background: #f8fafc; display: grid; gap: 16rpx; }
.reconcile-task-card { padding: 18rpx; border: 1rpx solid #dbe4ef; border-left: 5rpx solid #3b82f6; border-radius: 13rpx; background: #fff; display: grid; gap: 15rpx; box-sizing: border-box; box-shadow: 0 5rpx 15rpx rgba(15,23,42,.035); }
.reconcile-task-head { min-width: 0; display: flex; align-items: flex-start; justify-content: space-between; gap: 14rpx; }
.reconcile-task-head > view:first-child { flex: 1; min-width: 0; display: grid; gap: 5rpx; }
.reconcile-task-eyebrow { color: #334155; font-size: 20rpx; line-height: 1.4; }
.reconcile-task-title { color: #0f172a; font-size: 27rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }
.reconcile-task-head-actions { flex: 0 0 auto; max-width: 46%; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 7rpx; }
.reconcile-compact-btn { width: auto; height: 48rpx; min-height: 48rpx; margin: 0; padding: 0 12rpx; border: 1rpx solid #bfdbfe; border-radius: 9rpx; background: #eff6ff; color: #1d4ed8; font-size: 20rpx; font-weight: 900; display: flex; align-items: center; justify-content: center; gap: 5rpx; }
.reconcile-task-summary { color: #475569; font-size: 21rpx; line-height: 1.45; }
.reconcile-task-meta { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10rpx; }
.reconcile-task-meta > view { min-width: 0; padding: 11rpx 12rpx; border: 1rpx solid #e2e8f0; border-radius: 10rpx; background: #f8fafc; }
.reconcile-task-meta text { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.reconcile-task-meta text:first-child { color: #64748b; font-size: 19rpx; }
.reconcile-task-meta text:last-child { margin-top: 4rpx; color: #0f172a; font-size: 21rpx; font-weight: 900; }
.reconcile-task-message { padding: 13rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #f8fafc; color: #64748b; font-size: 20rpx; line-height: 1.4; }
.reconcile-task-message.error { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
.reconcile-review-summary { padding: 14rpx; border: 1rpx solid #dbe4ef; border-radius: 11rpx; background: #f8fafc; display: grid; gap: 9rpx; }
.reconcile-review-summary-head { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; }
.reconcile-review-summary-head text:first-child { color: #0f172a; font-size: 21rpx; font-weight: 900; }
.reconcile-review-summary-head text:last-child { color: #64748b; font-size: 19rpx; }
.reconcile-review-group { padding: 12rpx; border: 1rpx solid #e2e8f0; border-radius: 9rpx; background: #fff; display: grid; grid-template-columns: minmax(0,1.15fr) minmax(0,1fr); gap: 5rpx 10rpx; }
.reconcile-review-group text { min-width: 0; color: #64748b; font-size: 19rpx; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.reconcile-review-group text:first-child { color: #0f172a; font-size: 21rpx; font-weight: 900; }
.reconcile-review-group text:last-child { grid-column: 1/-1; }
.reconcile-task-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10rpx; }
.reconcile-task-actions button { width: 100%; }
.reconcile-reject-btn { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 16rpx; border: 1rpx solid #fecaca; border-radius: 12rpx; background: #fff; color: #b91c1c; font-size: 22rpx; font-weight: 900; display: flex; align-items: center; justify-content: center; gap: 7rpx; }
.task-card,.order-panel,.composer-card { width: 100%; max-width: 100%; min-width: 0; border: 1rpx solid #dbe4ef; border-radius: 16rpx; background: #fff; box-shadow: 0 10rpx 28rpx rgba(15,23,42,.05); box-sizing: border-box; overflow: hidden; }
.task-card { padding: 0; }
.task-card.expanded { border-color: #cbd5e1; }
.task-summary { width: 100%; min-height: 104rpx; margin: 0; padding: 16rpx 14rpx 16rpx 18rpx; border: 0; border-radius: 0; background: #fff; display: flex; align-items: center; gap: 10rpx; text-align: left; box-sizing: border-box; }
.task-summary-grid { flex: 1; min-width: 0; display: grid; grid-template-columns: .8fr .95fr 1.7fr; gap: 12rpx; }
.task-summary-grid > view { min-width: 0; }
.task-summary-grid text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.task-summary-grid text:first-child { color: #64748b; font-size: 19rpx; }
.task-summary-grid text:last-child { margin-top: 5rpx; color: #0f172a; font-size: 22rpx; font-weight: 900; }
.task-expanded-body { padding: 20rpx; border-top: 1rpx solid #e2e8f0; background: #fff; }
.task-card-head { align-items: flex-start; }
.task-card-head > view { flex: 1 1 auto; min-width: 0; }
.tag-row { display: flex; gap: 8rpx; margin-bottom: 10rpx; }
.tag { padding: 4rpx 12rpx; border-radius: 999rpx; font-size: 20rpx; font-weight: 900; }
.tag.warning { border: 1rpx solid #fed7aa; color: #c2410c; background: #fff7ed; }
.tag.progress { border: 1rpx solid #bfdbfe; color: #1d4ed8; background: #eff6ff; }
.tag.waiting { border: 1rpx solid #ddd6fe; color: #6d28d9; background: #f5f3ff; }
.tag.blue { border: 1rpx solid #bfdbfe; color: #1d4ed8; background: #eff6ff; }
.task-title { display: block; max-width: 100%; color: #0f172a; font-size: 27rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }
.task-kind,.task-time { display: block; margin-top: 6rpx; color: #64748b; font-size: 21rpx; }
.task-time { flex: 0 1 150rpx; max-width: 150rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: right; }
.task-meta { margin-top: 18rpx; display: grid; grid-template-columns: 1fr; border-left: 1rpx solid #e2e8f0; }
.task-meta view { min-width: 0; padding: 8rpx 16rpx; border-right: 0; border-bottom: 1rpx solid #e2e8f0; }
.task-meta view:last-child { border-bottom: 0; }
.task-meta text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.task-meta text:first-child { color: #64748b; font-size: 20rpx; }
.task-meta text:last-child { margin-top: 4rpx; color: #0f172a; font-size: 22rpx; font-weight: 900; }
.processor-inbound-overview .task-meta { grid-template-columns:repeat(2,minmax(0,1fr)); border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; }
.processor-inbound-overview .task-meta view { border-right:1rpx solid #e2e8f0; }
.processor-inbound-facts { margin-top:12rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.processor-inbound-facts view { min-width:0; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f1f5f9; }
.processor-inbound-facts text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.processor-inbound-facts text:first-child { color:#64748b; font-size:19rpx; }
.processor-inbound-facts text:last-child { margin-top:4rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.warehouse-reconcile-panel { margin-top:16rpx; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:11rpx; background:#f8fafc; display:grid; gap:10rpx; }
.warehouse-reconcile-panel > text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.warehouse-reconcile-panel > text:nth-child(2) { color:#475569; font-size:21rpx; line-height:1.45; }
.warehouse-reconcile-panel button { justify-self:end; width:auto; height:56rpx; min-height:56rpx; margin:0; padding:0 18rpx; }
.inbound-choice-panel { margin-top: 18rpx; padding: 16rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #f8fafc; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12rpx; }
.inbound-choice-field { min-width: 0; }
.inbound-choice-field > text { display: block; margin-bottom: 7rpx; color: #64748b; font-size: 20rpx; font-weight: 800; }
.inbound-choice-value { min-width: 0; height: 58rpx; padding: 0 14rpx; border: 1rpx solid #cbd5e1; border-radius: 10rpx; background: #fff; color: #0f172a; font-size: 22rpx; font-weight: 900; line-height: 58rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; box-sizing: border-box; }
.inbound-choice-value.fixed { border-color: #e2e8f0; background: #eef2f7; color: #475569; }
.inbound-choice-value.error { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
.detail-title { margin-top: 18rpx; display: flex; align-items: center; justify-content: space-between; color: #0f172a; font-size: 23rpx; font-weight: 900; }
.table-scroll { display: block; margin-top: 10rpx; width: 100%; max-width: 100%; overflow: hidden; }
.raw-inbound-table-scroll { display:none; overflow-x: auto !important; overflow-y: hidden; -webkit-overflow-scrolling: touch; touch-action: pan-x; }
.detail-table { width: 100%; max-width: 100%; min-width: 0; border: 1rpx solid #dbe4ef; border-radius: 12rpx; overflow: hidden; background: #fff; box-sizing: border-box; }
.detail-row { min-height: 58rpx; display: grid; grid-template-columns: 1.25fr 1.2fr .8fr 1fr; border-bottom: 1rpx solid #e2e8f0; }
.detail-table.inbound-columns { min-width: 760rpx; }
.detail-table.inbound-columns .detail-row { grid-template-columns: 1.15fr 1.05fr .65fr .85fr 1.3fr; }
.raw-inbound-notice { padding:12rpx 14rpx; border:1rpx solid #9ee6c4; border-radius:10rpx; background:#effcf5; color:#087443; font-size:20rpx; line-height:1.45; }
.raw-inbound-detail-table { min-width:1620rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.raw-inbound-detail-row { min-height:72rpx; display:grid; grid-template-columns:78rpx 220rpx 220rpx 180rpx 150rpx 210rpx 230rpx 190rpx 130rpx; border-bottom:1rpx solid #e2e8f0; }
.raw-inbound-detail-row:last-child { border-bottom:0; }
.raw-inbound-detail-row > text,.raw-inbound-detail-row > input,.raw-inbound-detail-row > view { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:20rpx; line-height:1.35; word-break:break-word; overflow-wrap:anywhere; box-sizing:border-box; }
.raw-inbound-detail-row > text:last-child { border-right:0; }
.raw-inbound-detail-head { min-height:58rpx; background:#f8fafc; }
.raw-inbound-detail-head > text { color:#64748b; font-weight:900; }
.raw-inbound-detail-row > input { width:170rpx; height:52rpx; min-height:52rpx; margin:10rpx auto; border:1rpx solid #cbd5e1; border-radius:8rpx; background:#fff; color:#0f172a; line-height:50rpx; text-align:center; }
.raw-inbound-detail-row.is-weight-mismatch { background:#fff7ed; }
.raw-inbound-tolerance { display:grid; gap:3rpx; text-align:center; }
.raw-inbound-tolerance text:first-child { color:#0f172a; font-weight:900; }
.raw-inbound-tolerance text:last-child { color:#64748b; font-size:18rpx; }
.raw-inbound-weight-state { color:#64748b !important; font-weight:900; text-align:center; }
.raw-inbound-weight-state.normal { color:#047857 !important; }
.raw-inbound-weight-state.mismatch { color:#b45309 !important; }
.raw-inbound-mobile-list { margin-top:10rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; overflow:hidden; background:#fff; }
.raw-inbound-mobile-row { padding:14rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; }
.raw-inbound-mobile-row:last-child { border-bottom:0; }
.raw-inbound-mobile-row.is-weight-mismatch { background:#fff7ed; }
.raw-inbound-mobile-row-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.raw-inbound-mobile-row-head text:first-child { flex:1; min-width:0; color:#0f172a; font-size:22rpx; line-height:1.4; font-weight:900; word-break:break-word; }
.raw-inbound-mobile-row-head text:last-child { flex:0 0 auto; padding:4rpx 9rpx; border-radius:8rpx; background:#eff6ff; color:#1d4ed8; font-size:18rpx; font-weight:900; }
.raw-inbound-mobile-fields { margin-top:12rpx; display:flex; flex-wrap:wrap; border-top:1rpx solid #edf2f7; border-left:1rpx solid #edf2f7; }
.raw-inbound-mobile-fields > view { width:50%; min-width:0; min-height:82rpx; padding:10rpx 12rpx; border-right:1rpx solid #edf2f7; border-bottom:1rpx solid #edf2f7; box-sizing:border-box; }
.raw-inbound-mobile-fields > view.full { width:100%; min-height:0; }
.raw-inbound-mobile-fields text { display:block; min-width:0; word-break:break-word; overflow-wrap:anywhere; }
.raw-inbound-mobile-fields > view > text:first-child { color:#64748b; font-size:18rpx; }
.raw-inbound-mobile-fields > view > text:last-child { margin-top:4rpx; color:#172033; font-size:20rpx; line-height:1.35; font-weight:900; }
.raw-inbound-mobile-fields input { width:100%; height:44rpx; min-height:44rpx; margin-top:4rpx; padding:0 8rpx; border:1rpx solid #cbd5e1; border-radius:7rpx; background:#fff; color:#0f172a; font-size:20rpx; line-height:42rpx; box-sizing:border-box; }
.raw-inbound-mobile-fields .raw-inbound-weight-state { margin-top:4rpx; text-align:left; }
.outsource-weight-notice { margin-top: 10rpx; padding: 10rpx 12rpx; border: 1rpx solid #fed7aa; border-radius: 10rpx; background: #fff7ed; color: #9a3412; font-size: 20rpx; line-height: 1.45; }
.outsource-weight-list { margin-top: 10rpx; display: grid; gap: 10rpx; }
.outsource-weight-row { padding: 14rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; box-sizing: border-box; }
.outsource-weight-row.is-invalid { border-color: #fdba74; background: #fffaf5; }
.outsource-weight-row-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.outsource-weight-row-head text { min-width: 0; line-height: 1.35; word-break: break-word; overflow-wrap: anywhere; }
.outsource-weight-row-head text:first-child { flex: 1; color: #0f172a; font-size: 22rpx; font-weight: 900; }
.outsource-weight-row-head text:last-child { flex: 0 0 auto; padding: 4rpx 9rpx; border-radius: 8rpx; background: #eff6ff; color: #1d4ed8; font-size: 18rpx; font-weight: 900; }
.outsource-weight-row-meta { margin-top: 8rpx; display: flex; flex-wrap: wrap; gap: 8rpx 14rpx; }
.outsource-weight-row-meta text { color: #64748b; font-size: 19rpx; line-height: 1.35; }
.outsource-weight-input-field { margin-top: 12rpx; padding-top: 10rpx; border-top: 1rpx solid #edf2f7; display: grid; gap: 6rpx; }
.outsource-weight-input-field > text { color: #64748b; font-size: 19rpx; font-weight: 800; }
.outsource-weight-input-field input { width: 100%; height: 54rpx; min-height: 54rpx; padding: 0 12rpx; border: 1rpx solid #cbd5e1; border-radius: 8rpx; background: #fff; color: #0f172a; font-size: 22rpx; line-height: 52rpx; box-sizing: border-box; }
.warehouse-detail-overview.raw-inbound-overview { padding:0; display:flex; flex-wrap:wrap; }
.warehouse-detail-overview.raw-inbound-overview > view { flex:0 0 50%; width:50%; box-sizing:border-box; }
.warehouse-detail-overview.raw-inbound-overview > view:nth-child(odd) { border-right:1rpx solid #eef2f7; }
.warehouse-detail-overview.raw-inbound-overview > view:nth-last-child(-n+2) { border-bottom:0; }
@media screen and (min-width: 768px) {
  .raw-inbound-mobile-list { display:none; }
  .raw-inbound-table-scroll { display:block; }
}
.detail-row:last-child { border-bottom: 0; }
.detail-row text { min-width: 0; padding: 12rpx 10rpx; border-right: 1rpx solid #e2e8f0; color: #334155; font-size: 20rpx; line-height: 1.35; word-break: break-word; overflow-wrap: anywhere; }
.detail-row text:last-child { border-right: 0; }
.detail-head { background: #f8fafc; }
.detail-head text { color: #64748b; font-weight: 900; }
.inbound-status.available { color: #047857; font-weight: 900; }
.inbound-status.partial { color: #c2410c; font-weight: 900; }
.inbound-status.blocked { color: #b45309; font-weight: 900; }
.inbound-conflict-note { margin-bottom: 12rpx; padding: 12rpx 14rpx; border: 1rpx solid #fed7aa; border-radius: 10rpx; background: #fff7ed; color: #9a3412; font-size: 20rpx; line-height: 1.45; }
.detail-empty { padding: 18rpx; color: #64748b; font-size: 22rpx; }
.erp-actions { margin-top: 18rpx; flex-wrap: wrap; }
.erp-actions > text { color: #0f172a; font-size: 24rpx; font-weight: 900; }
.primary-action { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 20rpx; border: 0; border-radius: 12rpx; background: #3f7568; color: #fff; display: flex; align-items: center; justify-content: center; gap: 8rpx; font-size: 23rpx; font-weight: 900; }
.primary-action[disabled] { opacity: .65; }
.shipment-task-card { border-color: #cbdedb; border-top: 6rpx solid #0f766e; border-radius: 16rpx; box-shadow: 0 14rpx 34rpx rgba(15,23,42,.08); }
.shipment-card-head { padding: 18rpx 18rpx 16rpx; border-bottom: 1rpx solid #dce9e7; background: linear-gradient(180deg, #f7fffd 0%, #fff 100%); }
.shipment-card-head .tag-row { margin-bottom: 9rpx; }
.shipment-card-head .tag { padding: 4rpx 11rpx; font-size: 19rpx; }
.shipment-card-head .task-title { color: #102a2a; font-size: 28rpx; letter-spacing: .2rpx; }
.shipment-card-head .task-kind { color: #7c8f8d; }
.shipment-card-head .task-time { margin-top: 0; padding: 5rpx 10rpx; border-radius: 999rpx; background: #eef6f4; color: #5f7774; font-size: 19rpx; }
.shipment-meta { margin: 0; padding: 16rpx 18rpx 6rpx; border-left: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; }
.shipment-meta view { padding: 13rpx 14rpx; border: 1rpx solid #e1ecea; border-radius: 12rpx; background: #f8fbfa; }
.shipment-meta view.wide { grid-column: 1 / -1; }
.shipment-meta text:first-child { color: #718582; font-size: 19rpx; }
.shipment-meta text:last-child { margin-top: 5rpx; color: #183332; font-size: 22rpx; line-height: 1.35; white-space: normal; word-break: break-word; }
.shipment-detail-title { margin-top: 0; padding: 16rpx 18rpx 0; font-size: 24rpx; }
.shipment-detail-title > text:first-child { position: relative; padding-left: 17rpx; }
.shipment-detail-title > text:first-child::before { content: ''; position: absolute; left: 0; top: 50%; width: 7rpx; height: 24rpx; border-radius: 999rpx; background: #14b8a6; transform: translateY(-50%); }
.shipment-detail-title .detail-count { padding: 4rpx 11rpx; border-radius: 999rpx; background: #ecfdf5; color: #0f766e; font-size: 19rpx; }
.shipment-task-card .table-scroll { width: calc(100% - 36rpx); margin: 12rpx 18rpx 0; }
.shipment-detail-table { border-color: #dce8e6; border-radius: 12rpx; }
.shipment-detail-table .detail-head { background: #f0f7f6; }
.shipment-detail-table .detail-head text { color: #58716e; }
.shipment-detail-table .detail-row text { border-color: #e3eceb; }
.shipment-detail-table .detail-empty { padding: 24rpx 16rpx; color: #82938f; text-align: center; background: #fcfefd; }
.shipment-actions { margin-top: 16rpx; padding: 16rpx 18rpx 18rpx; border-top: 1rpx solid #e2ecea; background: #f7faf9; flex-wrap: nowrap; }
.erp-action-label { flex: 1; min-width: 0; }
.erp-action-label text { display: block; }
.erp-action-label text:first-child { color: #183332; font-size: 23rpx; font-weight: 900; }
.erp-action-label text:last-child { margin-top: 4rpx; color: #7a8e8a; font-size: 18rpx; line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.shipment-actions .primary-action { flex: 0 0 auto; height: 62rpx; min-height: 62rpx; padding: 0 22rpx; border-radius: 14rpx; background: linear-gradient(135deg, #0f766e, #278a79); box-shadow: 0 8rpx 18rpx rgba(15,118,110,.22); }
.shipment-actions .primary-action:active { transform: translateY(1rpx); box-shadow: 0 4rpx 10rpx rgba(15,118,110,.18); }
.warehouse-group .task-group-head { background: linear-gradient(135deg, #eff6ff 0%, #f8fafc 72%); }
.warehouse-group .task-group-icon.warehouse-icon { border-color: #bfdbfe; background: #dbeafe; }
.outsource-source-list { padding: 14rpx; border-top: 1rpx solid #e2e8f0; background: #f8fafc; display: grid; gap: 12rpx; }
.outsource-source-group { overflow: hidden; border: 1rpx solid #99f6e4; border-radius: 12rpx; background: #fff; }
.outsource-source-head { min-height: 76rpx; padding: 12rpx 14rpx; background: #f0fdfa; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; box-sizing: border-box; }
.outsource-source-head > view { flex: 1; min-width: 0; }
.outsource-source-head text { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.outsource-source-head text:first-child { color: #134e4a; font-size: 23rpx; font-weight: 900; }
.outsource-source-head text:last-child { margin-top: 4rpx; color: #5b6b80; font-size: 19rpx; }
.outsource-source-group .compact-task-list { border-top: 1rpx solid #ccfbf1; }
.compact-task-list { padding: 14rpx; border-top: 1rpx solid #e2e8f0; background: #f8fafc; display: grid; gap: 12rpx; }
.compact-task-card { display: block; width: 100%; min-height: 330rpx; margin: 0; padding: 18rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; box-shadow: 0 5rpx 16rpx rgba(15,23,42,.04); text-align: left; box-sizing: border-box; }
.compact-task-card:active { border-color: #93c5fd; background: #f8fbff; }
.compact-task-card.outsource-card { border-left: 5rpx solid #14b8a6; }
.compact-task-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10rpx; }
.compact-task-head .tag-row { flex: 1; min-width: 0; margin-bottom: 0; }
.compact-task-head .task-time { flex: 0 0 auto; max-width: 148rpx; margin-top: 2rpx; font-size: 19rpx; }
.compact-task-eyebrow { display: block; margin-top: 12rpx; color: #526985; font-size: 20rpx; line-height: 1.25; font-weight: 800; }
.compact-task-title { display: block; min-height: 70rpx; margin-top: 14rpx; color: #0f172a; font-size: 25rpx; line-height: 1.4; font-weight: 900; white-space: normal; word-break: break-all; overflow-wrap: anywhere; }
.compact-task-eyebrow + .compact-task-title { min-height: 0; margin-top: 4rpx; }
.compact-task-summary { display: block; margin-top: 8rpx; color: #526985; font-size: 20rpx; line-height: 1.45; word-break: break-word; }
.compact-task-meta { margin-top: 16rpx; display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 8rpx; }
.compact-task-meta.inbound-meta { grid-template-columns: repeat(2,minmax(0,1fr)); }
.compact-task-meta.inbound-detail-meta { margin-top: 14rpx; }
.compact-task-meta > view { min-width: 0; min-height: 82rpx; padding: 12rpx 10rpx; border-radius: 9rpx; background: #f1f5f9; box-sizing: border-box; }
.compact-task-meta text { display: block; white-space: normal; word-break: break-all; overflow-wrap: anywhere; }
.compact-task-meta text:first-child { color: #64748b; font-size: 18rpx; }
.compact-task-meta text:last-child { margin-top: 3rpx; color: #0f172a; font-size: 20rpx; font-weight: 900; }
.warehouse-group .compact-task-card { min-height: 0; padding: 16rpx; border-color: #d7e5f5; box-shadow: none; }
.warehouse-group .compact-task-head .tag { min-height: 38rpx; padding: 0 12rpx; border-radius: 8rpx; font-size: 19rpx; line-height: 36rpx; box-sizing: border-box; }
.warehouse-group .compact-task-head .tag.warning { border-color: #fed7aa; background: #fff7ed; color: #c2410c; }
.warehouse-group .compact-task-head .tag.blue { border-color: #bfdbfe; background: #eff6ff; color: #1d4ed8; }
.warehouse-group .compact-task-eyebrow { margin-top: 10rpx; color: #45698f; font-size: 19rpx; }
.warehouse-group .compact-task-summary { margin-top: 7rpx; color: #5b6f88; }
.warehouse-group .compact-task-meta.inbound-detail-meta { gap: 0; overflow: hidden; border: 1rpx solid #dce6f1; border-radius: 10rpx; background: #fff; }
.warehouse-group .compact-task-meta.inbound-detail-meta > view { min-height: 76rpx; padding: 11rpx 12rpx; border-radius: 0; border-bottom: 1rpx solid #e7eef6; background: #fff; }
.warehouse-group .compact-task-meta.inbound-detail-meta > view:nth-child(odd) { border-right: 1rpx solid #e7eef6; }
.warehouse-group .compact-task-meta.inbound-detail-meta > view:nth-last-child(-n + 2) { border-bottom: 0; }
.warehouse-group .compact-task-meta.inbound-detail-meta text:first-child { color: #718096; font-size: 18rpx; font-weight: 700; }
.warehouse-group .compact-task-meta.inbound-detail-meta text:last-child { margin-top: 4rpx; color: #17233a; font-size: 21rpx; line-height: 1.3; }
.warehouse-group .compact-task-foot { margin-top: 14rpx; padding-top: 12rpx; }
.compact-task-foot { margin-top: 16rpx; padding-top: 14rpx; border-top: 1rpx solid #eef2f7; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.compact-task-foot > text { color: #64748b; font-size: 20rpx; }
.compact-task-foot > view { display: flex; align-items: center; gap: 3rpx; color: #475569; font-size: 20rpx; font-weight: 900; }
.warehouse-task-dialog { width: 100vw; height: 90vh; max-height: 90vh; border-radius: 22rpx 22rpx 0 0; background: #f8fafc; display: flex; flex-direction: column; overflow: hidden; }
.supplier-return-dialog { width: 100vw; height: 84vh; max-height: 84vh; border-radius: 22rpx 22rpx 0 0; background: #f8fafc; display: flex; flex-direction: column; overflow: hidden; }
.supplier-return-dialog-head { flex: 0 0 auto; min-height: 122rpx; padding: 20rpx; border-bottom: 1rpx solid #dbe4ef; background: #fff; display: flex; align-items: flex-start; justify-content: space-between; gap: 14rpx; box-sizing: border-box; }
.supplier-return-dialog-head > view { flex: 1; min-width: 0; }
.supplier-return-dialog-head text { display: block; }
.supplier-return-dialog-head text:first-child { color: #102a43; font-size: 28rpx; font-weight: 900; }
.supplier-return-dialog-head text:last-child { margin-top: 7rpx; color: #64748b; font-size: 20rpx; line-height: 1.4; word-break: break-all; }
.supplier-return-dialog-scroll { flex: 1; min-height: 0; }
.supplier-return-dialog-body { padding: 20rpx; }
.supplier-return-notice { padding: 16rpx; border: 1rpx solid #b7dfd0; border-radius: 10rpx; background: #f0f9f5; color: #176b52; font-size: 21rpx; line-height: 1.5; }
.supplier-return-row-list { display: grid; gap: 14rpx; margin-top: 18rpx; }
.supplier-return-row { padding: 16rpx; border: 1rpx solid #d7e5f5; border-radius: 10rpx; background: #fff; }
.supplier-return-row-title { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; color: #17233a; font-size: 23rpx; font-weight: 900; }
.supplier-return-row-title text:last-child { color: #64748b; font-size: 19rpx; font-weight: 700; }
.supplier-return-row-meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin-top: 14rpx; border: 1rpx solid #e4edf6; border-radius: 8rpx; overflow: hidden; }
.supplier-return-row-meta > view { min-width: 0; padding: 11rpx; border-right: 1rpx solid #e4edf6; border-bottom: 1rpx solid #e4edf6; box-sizing: border-box; }
.supplier-return-row-meta > view:nth-child(even) { border-right: 0; }
.supplier-return-row-meta > view:nth-last-child(-n + 2) { border-bottom: 0; }
.supplier-return-row-meta text { display: block; word-break: break-all; }
.supplier-return-row-meta text:first-child { color: #718096; font-size: 18rpx; }
.supplier-return-row-meta text:last-child { margin-top: 4rpx; color: #17233a; font-size: 21rpx; font-weight: 800; }
.supplier-return-qty-field { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; margin-top: 14rpx; color: #334155; font-size: 21rpx; font-weight: 800; }
.supplier-return-qty-field input { width: 180rpx; height: 56rpx; padding: 0 12rpx; border: 1rpx solid #a7cdbf; border-radius: 8rpx; background: #fff; color: #0f172a; text-align: center; font-size: 22rpx; box-sizing: border-box; }
.supplier-return-form { display: grid; gap: 16rpx; margin-top: 20rpx; }
.supplier-return-form .form-field { margin: 0; }
.supplier-return-remark { width: 100%; min-height: 120rpx; padding: 14rpx; border: 1rpx solid #cbd5e1; border-radius: 8rpx; background: #fff; color: #17233a; font-size: 21rpx; line-height: 1.45; box-sizing: border-box; }
.required-mark { color: #dc2626; }
.supplier-return-error { margin-top: 16rpx; padding: 14rpx; border-radius: 8rpx; background: #fff1f2; color: #be123c; font-size: 21rpx; line-height: 1.45; }
.supplier-return-dialog-footer { flex: 0 0 auto; display: flex; justify-content: flex-end; gap: 14rpx; padding: 16rpx 20rpx calc(16rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #dbe4ef; background: #fff; }
.warehouse-task-dialog-head { flex: 0 0 auto; min-height: 112rpx; padding: 18rpx 20rpx; border-bottom: 1rpx solid #dbe4ef; background: #fff; display: flex; align-items: flex-start; justify-content: space-between; gap: 14rpx; box-sizing: border-box; }
.warehouse-task-dialog-head > view { flex: 1; min-width: 0; }
.warehouse-task-dialog-head .tag-row { margin-bottom: 8rpx; }
.warehouse-task-dialog-head > view > text { display: block; }
.warehouse-task-dialog-head > view > text:nth-last-child(2) { color: #0f172a; font-size: 27rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }
.warehouse-task-dialog-head > view > text:last-child { margin-top: 4rpx; color: #64748b; font-size: 20rpx; }
.warehouse-task-dialog-scroll { flex: 1 1 0; min-height: 0; height: 0; }
.warehouse-task-dialog-content { padding: 16rpx; display: grid; gap: 14rpx; }
.warehouse-detail-overview { padding: 4rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); }
.warehouse-detail-overview > view { min-width: 0; padding: 12rpx; border-bottom: 1rpx solid #eef2f7; }
.warehouse-detail-overview > view:nth-child(odd) { border-right: 1rpx solid #eef2f7; }
.warehouse-detail-overview > view:nth-last-child(-n+2) { border-bottom: 0; }
.warehouse-detail-overview text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.warehouse-detail-overview text:first-child { color: #64748b; font-size: 19rpx; }
.warehouse-detail-overview text:last-child { margin-top: 4rpx; color: #0f172a; font-size: 21rpx; font-weight: 900; }
.purchase-arrival-summary > view:last-child { border-right: 0; }
.warehouse-dialog-section { padding: 16rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; }
.purchase-arrival-notice { padding: 10rpx 12rpx; border: 0; border-radius: 10rpx; background: #ecfdf5; color: #166534; font-size: 19rpx; line-height: 1.4; }
.purchase-arrival-notice > text { flex: 1; min-width: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.purchase-arrival-section { display: grid; gap: 10rpx; }
.purchase-arrival-detail-section { display: grid; gap: 12rpx; }
.purchase-arrival-mobile-list { display: grid; gap: 10rpx; }
.purchase-arrival-mobile-row { padding: 14rpx; border: 1rpx solid #e2e8f0; border-radius: 12rpx; background: #fff; box-sizing: border-box; box-shadow: 0 6rpx 16rpx rgba(15,23,42,.035); }
.purchase-arrival-row-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.purchase-arrival-row-head text { min-width: 0; line-height: 1.35; word-break: break-word; overflow-wrap: anywhere; }
.purchase-arrival-row-head text:first-child { flex: 1; color: #0f172a; font-size: 22rpx; font-weight: 900; }
.purchase-arrival-row-head text:last-child { flex: 0 0 auto; max-width: 132rpx; padding: 4rpx 9rpx; border-radius: 999rpx; background: #eff6ff; color: #1d4ed8; font-size: 19rpx; font-weight: 900; text-align: center; }
.purchase-arrival-row-meta { margin-top: 8rpx; display: flex; flex-wrap: wrap; gap: 8rpx 14rpx; }
.purchase-arrival-row-meta text { min-width: 0; max-width: 100%; color: #64748b; font-size: 19rpx; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.purchase-arrival-row-foot { margin-top: 11rpx; padding-top: 10rpx; border-top: 1rpx solid #edf2f7; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.purchase-arrival-row-foot text:first-child { color: #475569; font-size: 20rpx; font-weight: 800; }
.purchase-arrival-status { flex: 0 0 auto; padding: 4rpx 9rpx; border-radius: 999rpx; background: #f1f5f9; font-size: 19rpx; font-weight: 900; }
.purchase-arrival-table-scroll { display: none; width: 100%; }
.purchase-arrival-detail-table { min-width: 1080rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; overflow: hidden; background: #fff; box-sizing: border-box; }
.purchase-arrival-detail-row { display: grid; grid-template-columns: 120rpx minmax(280rpx, 1.6fr) minmax(180rpx, 1fr) minmax(180rpx, 1fr) minmax(180rpx, 1fr); }
.purchase-arrival-detail-row text { min-width: 0; padding: 15rpx 16rpx; border-right: 1rpx solid #e2e8f0; border-bottom: 1rpx solid #e2e8f0; color: #172033; font-size: 22rpx; line-height: 1.35; word-break: break-word; box-sizing: border-box; }
.purchase-arrival-detail-row text:last-child { border-right: 0; text-align: center; font-weight: 900; }
.purchase-arrival-detail-head text { background: #f8fafc; color: #475569; font-size: 20rpx; font-weight: 900; text-align: center; }
.purchase-arrival-table { min-width: 860rpx; }
.purchase-arrival-table .detail-row { grid-template-columns: 70rpx 1.5fr 1fr .9fr .8fr; }
.purchase-arrival-table.has-weight { min-width: 1560rpx; }
.purchase-arrival-table.has-weight .detail-row { grid-template-columns: 70rpx 1.35fr .9fr .85fr .75fr .9fr 1fr 1.1fr 1fr; }
.purchase-arrival-weight-cell,.purchase-arrival-tolerance-cell { min-width: 0; padding: 8rpx 10rpx; border-right: 1rpx solid #e2e8f0; display: grid; align-content: center; gap: 5rpx; box-sizing: border-box; }
.purchase-arrival-weight-cell input { width: 100%; height: 54rpx; padding: 0 10rpx; border: 1rpx solid #cbd5e1; border-radius: 8rpx; background: #fff; color: #0f172a; font-size: 20rpx; box-sizing: border-box; }
.purchase-arrival-tolerance-cell text { padding: 0; border: 0; color: #64748b; font-size: 18rpx; line-height: 1.35; white-space: normal; }
.purchase-arrival-tolerance-cell text:first-child { color: #334155; font-weight: 900; }
.purchase-arrival-table .weight-normal { color: #047857; font-weight: 900; }
.purchase-arrival-table .weight-default { color: #64748b; }
.purchase-arrival-table .weight-mismatch,.purchase-arrival-table .weight-invalid { color: #c2410c; font-weight: 900; }
@media screen and (min-width: 768px) {
  .purchase-arrival-table-scroll { display: block; }
}
.dialog-detail-title { margin-top: 0; }
.dialog-choice-panel,.dialog-facts { margin-top: 0; background: #fff; }
.shipment-form-section { display: grid; gap: 14rpx; }
.dialog-section-copy text { display: block; }
.dialog-section-copy text:first-child { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.dialog-section-copy text:last-child { margin-top: 4rpx; color: #64748b; font-size: 20rpx; line-height: 1.4; }
.shipment-form-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12rpx; }
.warehouse-task-dialog-footer { flex: 0 0 auto; padding: 14rpx 18rpx calc(14rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #dbe4ef; background: #fff; display: grid; grid-template-columns: minmax(180rpx,.65fr) minmax(0,1.35fr); gap: 12rpx; }
.warehouse-task-dialog-footer button { width: 100%; height: 66rpx; min-height: 66rpx; }
.order-search { height: 68rpx; min-height: 68rpx; padding: 0 16rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; display: flex; align-items: center; gap: 12rpx; box-sizing: border-box; }
.order-search input { flex: 1; min-width: 0; height: 64rpx; color: #0f172a; font-size: 23rpx; }
.query-btn { background: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; }
.order-panel { margin-top: 14rpx; padding: 20rpx; }
.panel-title { display: block; color: #0f172a; font-size: 28rpx; font-weight: 900; }
.panel-subtitle { display: block; margin-top: 4rpx; color: #64748b; font-size: 21rpx; }
.filters { display: flex; align-items: center; gap: 10rpx; flex-wrap: wrap; justify-content: flex-end; }
.picker-value { height: 56rpx; min-width: 150rpx; padding: 0 16rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; color: #0f172a; font-size: 22rpx; line-height: 56rpx; text-align: center; }
.icon-refresh { width: 56rpx; padding: 0; }
.order-stats { grid-template-columns: repeat(4, 1fr); }
.trace-group { border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; overflow: hidden; }
.trace-group-head { padding: 16rpx; background: #f8fafc; display: flex; justify-content: space-between; color: #0f172a; font-size: 23rpx; font-weight: 900; }
.trace-party { border-top: 1rpx solid #e2e8f0; }
.trace-party-head { padding: 14rpx 16rpx; background: #f8fbff; border-left: 6rpx solid #bfdbfe; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.trace-party-head text { min-width: 0; color: #0f172a; font-size: 22rpx; line-height: 1.35; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trace-party-head text:last-child { flex: 0 0 auto; color: #2563eb; font-size: 20rpx; }
.trace-row { padding: 14rpx 16rpx; border-top: 1rpx solid #e2e8f0; }
.trace-row.active { background: #eff6ff; }
.trace-row-main { min-width: 0; display: grid; gap: 12rpx; }
.trace-web-row { display: grid; grid-template-columns: 1.05fr .78fr 1.05fr auto; gap: 10rpx; align-items: center; min-width: 0; }
.trace-web-row text { display: block; min-width: 0; }
.trace-web-doc text:first-child { color: #0f172a; font-size: 25rpx; line-height: 1.25; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trace-web-doc text:last-child { margin-top: 4rpx; color: #64748b; font-size: 20rpx; line-height: 1.25; }
.trace-web-status text:first-child { color: #64748b; font-size: 20rpx; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trace-web-status text:nth-child(2) { margin-top: 2rpx; color: #0f172a; font-size: 23rpx; line-height: 1.25; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trace-web-status .status-pill { display: inline-flex; width: fit-content; margin-top: 4rpx; }
.trace-web-action text { color: #334155; font-size: 21rpx; line-height: 1.35; word-break: break-word; overflow-wrap: anywhere; }
.trace-web-time { color: #475569; font-size: 21rpx; line-height: 1.25; font-weight: 800; white-space: nowrap; }
.trace-meta-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8rpx; }
.trace-meta-grid view { min-width: 0; padding: 10rpx 12rpx; border: 1rpx solid #e2e8f0; border-radius: 10rpx; background: #f8fafc; }
.trace-meta-grid text { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trace-meta-grid text:first-child { color: #64748b; font-size: 19rpx; }
.trace-meta-grid text:last-child { margin-top: 4rpx; color: #0f172a; font-size: 22rpx; font-weight: 900; }
.trace-recent-panel { display: grid; gap: 8rpx; padding: 12rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; }
.trace-recent-row { display: grid; grid-template-columns: 120rpx minmax(0, 1fr); gap: 10rpx; align-items: start; }
.trace-recent-row text:first-child { color: #64748b; font-size: 20rpx; line-height: 1.35; }
.trace-recent-row text:last-child { min-width: 0; color: #0f172a; font-size: 21rpx; line-height: 1.35; font-weight: 800; word-break: break-word; overflow-wrap: anywhere; }
.trace-timeline { display: grid; gap: 8rpx; padding: 12rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #f8fafc; }
.trace-timeline-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) auto; gap: 8rpx; align-items: center; }
.trace-timeline-row text { min-width: 0; color: #475569; font-size: 19rpx; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trace-timeline-row text:first-child { color: #0f172a; font-weight: 900; }
.trace-timeline-row text:last-child { color: #64748b; font-weight: 800; }
.trace-detail-panel { display: grid; gap: 14rpx; padding: 16rpx; border: 1rpx solid #93c5fd; border-radius: 12rpx; background: #fff; }
.trace-detail-head { display: flex; justify-content: space-between; gap: 12rpx; align-items: center; }
.trace-detail-head text:first-child,.trace-detail-section-title { color: #0f172a; font-size: 24rpx; font-weight: 900; }
.trace-detail-head text:last-child { min-width: 0; color: #2563eb; font-size: 21rpx; font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trace-detail-section { display: grid; gap: 8rpx; }
.trace-detail-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8rpx; }
.trace-detail-fields view { min-width: 0; padding: 10rpx 12rpx; border: 1rpx solid #e2e8f0; border-radius: 10rpx; background: #f8fafc; }
.trace-detail-fields text { display: block; min-width: 0; word-break: break-word; overflow-wrap: anywhere; }
.trace-detail-fields text:first-child { color: #64748b; font-size: 19rpx; }
.trace-detail-fields text:last-child { margin-top: 4rpx; color: #0f172a; font-size: 21rpx; line-height: 1.35; font-weight: 800; }
.status-pill { flex: 0 0 auto; padding: 5rpx 12rpx; border-radius: 999rpx; font-size: 19rpx; font-weight: 900; background: #eff6ff; color: #1d4ed8; }
.status-pill.warn { background: #fff7ed; color: #c2410c; }
.status-pill.ok { background: #ecfdf5; color: #047857; }
.new-chat-home { max-width: 960rpx; margin: 36rpx auto 0; }
.new-chat-title-wrap { padding: 34rpx 0 20rpx; text-align: center; }
.new-chat-title { display: block; color: #0f172a; font-size: 42rpx; line-height: 1.25; font-weight: 900; }
.new-chat-subtitle { display: block; margin-top: 8rpx; color: #94a3b8; font-size: 20rpx; }
.new-chat-suggestions { display: grid; gap: 14rpx; }
.new-chat-section { display: grid; grid-template-columns: 150rpx minmax(0, 1fr); gap: 12rpx; align-items: start; padding: 12rpx 0; border-bottom: 1rpx solid #e2e8f0; }
.new-chat-section-title { padding-top: 12rpx; color: #2563eb; font-size: 22rpx; font-weight: 900; }
.new-chat-suggestion-list { display: flex; flex-wrap: wrap; gap: 10rpx; }
.new-chat-suggestion { width: auto; max-width: 100%; min-height: 52rpx; margin: 0; padding: 10rpx 16rpx; border: 1rpx solid #dbe4ef; border-radius: 999rpx; background: #f8fafc; color: #334155; font-size: 21rpx; line-height: 1.3; text-align: left; }
.new-chat-suggestion:active { border-color: #93c5fd; background: #eff6ff; }
.guide-card { margin-top: 18rpx; padding: 18rpx; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; display: flex; gap: 12rpx; color: #0f172a; font-size: 23rpx; line-height: 1.45; }
.composer-card { position: relative; margin-top: 24rpx; padding: 28rpx; min-height: 210rpx; border-radius: 28rpx; }
.composer-chip-button { width: auto; min-height: 0; margin: 0; padding: 0; border: 0; background: transparent; display: inline-flex; align-items: center; justify-content: flex-start; }
.composer-chip { display: inline-block; padding: 8rpx 16rpx; border: 1rpx solid #dbeafe; border-radius: 999rpx; background: #eff6ff; color: #1d4ed8; font-size: 21rpx; font-weight: 900; }
.home-input { width: 100%; min-height: 96rpx; margin-top: 18rpx; color: #334155; font-size: 28rpx; line-height: 1.55; }
.round-send { position: absolute; right: 28rpx; bottom: 28rpx; width: 64rpx; height: 64rpx; min-height: 64rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: #111827; display: flex; align-items: center; justify-content: center; }
.hint-text { display: block; margin-top: 18rpx; color: #64748b; font-size: 21rpx; }
.message-row { display: flex; align-items: flex-start; margin-bottom: 26rpx; }
.message-row.is-user { flex-direction: row-reverse; }
.avatar { width: 62rpx; height: 62rpx; margin: 0 12rpx; border-radius: 50%; background: #3f7568; display: flex; align-items: center; justify-content: center; }
.is-user .avatar { background: #2563eb; }
.avatar text { color: #fff; font-size: 22rpx; font-weight: 900; }
.bubble-wrap { max-width: 74%; min-width: 0; }
.is-user .bubble-wrap { display: flex; flex-direction: column; align-items: flex-end; }
.message-meta { display: flex; gap: 10rpx; margin-bottom: 8rpx; color: #64748b; font-size: 20rpx; }
.bubble { display: inline-block; max-width: 100%; padding: 18rpx 22rpx; border-radius: 18rpx; background: #fff; box-sizing: border-box; }
.is-user .bubble { background: #2563eb; }
.message-content { display: block; color: #334155; font-size: 26rpx; line-height: 1.55; white-space: pre-wrap; word-break: break-word; }
.is-user .message-content { color: #fff; }
.widget-stack,.ui-action-list,.interaction-options { margin-top: 12rpx; display: grid; gap: 10rpx; }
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
.ui-action-chip,.interaction-card { padding: 14rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; }
.ui-action-chip text,.interaction-message { display: block; color: #64748b; font-size: 21rpx; line-height: 1.4; }
.ui-action-chip text:first-child,.interaction-title { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.interaction-option { width: 100%; margin: 0; padding: 12rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #f8fafc; color: #0f172a; text-align: left; }
.typing-bubble { min-width: 104rpx; }
.typing-dots { height: 18rpx; display: flex; align-items: center; gap: 8rpx; }
.typing-dots view { width: 10rpx; height: 10rpx; border-radius: 50%; background: #94a3b8; animation: typingPulse 1.2s ease-in-out infinite; }
.typing-dots view:nth-child(2) { animation-delay: .16s; }
.typing-dots view:nth-child(3) { animation-delay: .32s; }
@keyframes typingPulse { 0%,80%,100% { opacity: .35; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-5rpx); } }
.bottom-anchor { height: 24rpx; }
.input-bar { flex: 0 0 auto; display: flex; align-items: flex-end; gap: 18rpx; padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #dbe4ef; background: #f8fafc; box-sizing: border-box; }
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
.drawer-section { flex: 1; min-height: 0; height: 0; padding-top: 18rpx; box-sizing: border-box; -webkit-overflow-scrolling: touch; }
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
.inventory-dialog { width: 700rpx; max-width: 92vw; border-radius: 18rpx; background: #fff; overflow: hidden; box-shadow: 0 28rpx 70rpx rgba(15,23,42,.22); }
.inventory-dialog-head { min-height: 84rpx; padding: 0 22rpx; border-bottom: 1rpx solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; }
.inventory-dialog-head text { color: #0f172a; font-size: 28rpx; font-weight: 900; }
.dialog-close { width: 56rpx; height: 56rpx; min-height: 56rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: transparent; display: flex; align-items: center; justify-content: center; }
.inventory-dialog-body { padding: 22rpx; display: grid; gap: 16rpx; }
.form-field { min-width: 0; display: grid; gap: 8rpx; }
.form-field > text { color: #64748b; font-size: 21rpx; font-weight: 800; }
.form-picker,.form-input { width: 100%; height: 64rpx; min-height: 64rpx; padding: 0 16rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #f8fafc; color: #0f172a; font-size: 23rpx; line-height: 64rpx; box-sizing: border-box; }
.dialog-help { color: #64748b; font-size: 20rpx; line-height: 1.45; }
.inventory-result { margin-top: 8rpx; display: grid; gap: 12rpx; }
.inventory-result-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.inventory-result-head text:first-child { color: #0f172a; font-size: 24rpx; font-weight: 900; }
.inventory-result-head text:last-child { color: #64748b; font-size: 20rpx; }
.inventory-result-table { border: 1rpx solid #dbe4ef; border-radius: 12rpx; overflow: hidden; background: #fff; }
.inventory-result-row { width: 100%; min-height: 58rpx; margin: 0; padding: 0 16rpx; border: 0; border-bottom: 1rpx solid #e2e8f0; border-radius: 0; background: #fff; display: flex; align-items: center; justify-content: flex-start; box-sizing: border-box; text-align: left; }
.inventory-result-row:last-child { border-bottom: 0; }
.inventory-result-row.head { background: #f8fafc; }
.inventory-result-row.clickable:active { background: #eff6ff; }
.inventory-result-row text { color: #0f172a; font-size: 22rpx; line-height: 1.35; }
.inventory-result-row.head text { color: #64748b; font-weight: 900; }
.inventory-empty { color: #64748b; font-size: 21rpx; line-height: 1.4; }
.inventory-dialog-actions { padding: 16rpx 22rpx 22rpx; border-top: 1rpx solid #e2e8f0; display: flex; justify-content: flex-end; gap: 12rpx; }
.secondary-action { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 22rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; color: #334155; font-size: 23rpx; font-weight: 900; }
.reconcile-dialog { width: 100vw; height: 88vh; max-height: 88vh; border-radius: 20rpx 20rpx 0 0; background: #f8fafc; display: flex; flex-direction: column; overflow: hidden; }
.reconcile-dialog.review { height: 92vh; max-height: 92vh; }
.reconcile-dialog-head { flex: 0 0 auto; min-height: 92rpx; padding: 16rpx 20rpx; border-bottom: 1rpx solid #dbe4ef; background: #fff; display: flex; align-items: center; justify-content: space-between; gap: 14rpx; box-sizing: border-box; }
.reconcile-dialog-head > view { flex: 1; min-width: 0; display: grid; gap: 4rpx; }
.reconcile-dialog-head text:first-child { color: #0f172a; font-size: 28rpx; font-weight: 900; }
.reconcile-dialog-head text:last-child { color: #64748b; font-size: 21rpx; }
.reconcile-dialog-scroll { flex: 1 1 0; min-height: 0; height: 0; }
.reconcile-dialog-content { padding: 16rpx; display: grid; gap: 16rpx; }
.reconcile-preview-overview,.reconcile-dialog-section { padding: 18rpx; border: 1rpx solid #dbe4ef; border-radius: 13rpx; background: #fff; display: grid; gap: 14rpx; }
.reconcile-preview-overview > text { color: #0f172a; font-size: 26rpx; line-height: 1.4; font-weight: 900; }
.reconcile-dialog-section-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.reconcile-dialog-section-head text:first-child { color: #0f172a; font-size: 24rpx; font-weight: 900; }
.reconcile-dialog-section-head text:last-child { color: #64748b; font-size: 20rpx; }
.reconcile-preview-row { padding: 13rpx; border: 1rpx solid #e2e8f0; border-radius: 10rpx; background: #f8fafc; display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.reconcile-preview-row > view { min-width: 0; display: grid; gap: 4rpx; }
.reconcile-preview-row > view:first-child { flex: 1; }
.reconcile-preview-row > view:last-child { flex: 0 0 auto; text-align: right; }
.reconcile-preview-row text { color: #64748b; font-size: 20rpx; line-height: 1.35; }
.reconcile-preview-row text:first-child { color: #0f172a; font-size: 22rpx; font-weight: 900; }
.reconcile-all-rows-loaded { padding: 12rpx; border: 1rpx dashed #86b7a8; border-radius: 9rpx; background: #f0fdf7; color: #2f6f5f; font-size: 20rpx; font-weight: 900; text-align: center; }
.reconcile-preview-chain-entry { width: auto; height: 50rpx; min-height: 50rpx; margin: 4rpx 0 0 auto; padding: 0 13rpx; border: 1rpx solid #bfdbfe; border-radius: 9rpx; background: #eff6ff; color: #1d4ed8; font-size: 20rpx; font-weight: 900; line-height: 48rpx; }
.reconcile-flow-list { display: grid; gap: 9rpx; }
.reconcile-flow-step { padding: 12rpx; border-left: 5rpx solid #93c5fd; border-radius: 8rpx; background: #f8fafc; display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.reconcile-flow-step > view { min-width: 0; display: grid; gap: 3rpx; }
.reconcile-flow-step text { color: #64748b; font-size: 20rpx; line-height: 1.35; }
.reconcile-flow-step > view text:first-child { color: #0f172a; font-size: 22rpx; font-weight: 900; }
.reconcile-dialog-footer { flex: 0 0 auto; padding: 14rpx 18rpx calc(14rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #dbe4ef; background: #fff; display: grid; grid-template-columns: 1fr 1fr; gap: 12rpx; }
.reconcile-dialog-footer.reconcile-preview-footer { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.reconcile-dialog-footer button { width: 100%; height: 64rpx; min-height: 64rpx; }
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
button::after { border: 0; }
@media screen and (max-width: 480px) {
  .task-meta,.order-stats,.inbound-choice-panel { grid-template-columns: 1fr; }
  .shipment-meta { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .order-stats view { border-right: 0; border-bottom: 1rpx solid #e2e8f0; }
  .order-stats view:last-child { border-bottom: 0; }
  .order-panel-head { align-items: stretch; flex-direction: column; }
  .filters { justify-content: flex-start; }
  .handoff-action-footer { align-items: stretch; flex-direction: column; }
  .handoff-action-footer > view { justify-content: flex-end; }
}
</style>

<style>
/* 备料区域与物料人员页面保持同一套层级和信息密度。 */
.handoff-preparation-tree { background: #f8fafc; }
.handoff-preparation-tree .handoff-selection-bar { min-height: 64rpx; padding: 12rpx 16rpx; border: 0; border-bottom: 1rpx solid #edf2f7; border-radius: 0; background: #fff; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; box-sizing: border-box; }
.handoff-preparation-tree .handoff-selection-bar > text { flex: 1; min-width: 0; color: #1d4ed8; font-size: 20rpx; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.handoff-preparation-tree .handoff-selection-bar .task-action.secondary { flex: 0 0 auto; height: 46rpx; min-height: 46rpx; min-width: 76rpx; border: 1rpx solid #bfdbfe; border-radius: 8rpx; background: #f8fbff; color: #2563eb; font-size: 19rpx; }
.handoff-preparation-tree .preparation-shift-list { padding: 10rpx 12rpx 14rpx; display: grid; gap: 10rpx; background: #f8fbff; }
.handoff-preparation-tree .preparation-shift-group { overflow: hidden; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; }
.handoff-preparation-tree .preparation-shift-head { min-height: 64rpx; padding: 8rpx 12rpx; display: flex; align-items: center; justify-content: space-between; gap: 8rpx; box-sizing: border-box; }
.handoff-preparation-tree .preparation-shift-head > checkbox { flex: 0 0 auto; transform: scale(.78); }
.handoff-preparation-tree .preparation-shift-toggle { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 8rpx; }
.handoff-preparation-tree .preparation-shift-toggle > view { min-width: 0; display: flex; align-items: baseline; gap: 8rpx; flex-wrap: wrap; }
.handoff-preparation-tree .preparation-shift-label { color: #64748b; font-size: 18rpx; }
.handoff-preparation-tree .preparation-shift-value { color: #172033; font-size: 22rpx; font-weight: 900; }
.handoff-preparation-tree .preparation-shift-urgent { padding: 3rpx 8rpx; border: 1rpx solid #fecaca; border-radius: 999rpx; background: #fef2f2; color: #dc2626; font-size: 17rpx; font-weight: 900; }
.handoff-preparation-tree .preparation-shift-summary { color: #64748b; font-size: 19rpx; }
.handoff-preparation-tree .preparation-project-list { padding: 10rpx 12rpx 14rpx; display: grid; gap: 10rpx; background: #f8fbff; }
.handoff-preparation-tree .preparation-project-group { overflow: hidden; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; }
.handoff-preparation-tree .preparation-group-head { min-height: 66rpx; padding: 8rpx 12rpx; display: flex; align-items: center; gap: 8rpx; box-sizing: border-box; }
.handoff-preparation-tree .preparation-group-head checkbox { flex: 0 0 auto; transform: scale(.78); }
.handoff-preparation-tree .preparation-group-head.mold-head { min-height: 58rpx; background: #f8fafc; }
.handoff-preparation-tree .preparation-group-head.part-head { min-height: 62rpx; background: #eef6ff; }
.handoff-preparation-tree .preparation-group-toggle { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8rpx; color: #64748b; font-size: 19rpx; }
.handoff-preparation-tree .preparation-group-toggle > view { flex: 1; min-width: 0; }
.handoff-preparation-tree .preparation-group-toggle > text { flex: 0 0 auto; white-space: nowrap; }
.handoff-preparation-tree .preparation-group-label { display: inline; margin-right: 8rpx; color: #64748b; font-size: 18rpx; }
.handoff-preparation-tree .preparation-group-value { color: #172033; font-size: 22rpx; line-height: 1.3; font-weight: 900; word-break: break-word; }
.handoff-preparation-tree .preparation-mold-list { padding: 8rpx; display: grid; gap: 8rpx; background: #f1f5f9; }
.handoff-preparation-tree .preparation-mold-group { overflow: hidden; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; }
.handoff-preparation-tree .preparation-item-list { border-top: 1rpx solid #dbe4ef; background: #fff; }
.handoff-preparation-tree .preparation-part-group { overflow: hidden; border-top: 1rpx solid #e2e8f0; background: #fff; }
.handoff-preparation-tree .preparation-part-group:first-child { border-top: 0; }
.handoff-preparation-tree .preparation-part-item-list { border-top: 1rpx solid #dbe4ef; background: #fff; }
.handoff-preparation-tree .task-material-row { min-height: 116rpx; margin: 0; padding: 16rpx; display: grid; grid-template-columns: 40rpx minmax(0, 1fr); align-items: flex-start; gap: 10rpx; border: 0; border-bottom: 1rpx solid #edf2f7; border-radius: 0; background: #fff; box-sizing: border-box; }
.handoff-preparation-tree .task-material-row:last-child { border-bottom: 0; }
.handoff-preparation-tree .task-checkbox { width: 40rpx; margin-top: 4rpx; transform: scale(.82); }
.handoff-preparation-tree .task-material-main { min-width: 0; }
.handoff-preparation-tree .task-material-table { margin-top: 0; border: 1rpx solid #edf2f7; border-radius: 10rpx; overflow: hidden; background: #fff; }
.handoff-preparation-tree .task-material-table > view { min-height: 48rpx; display: grid; grid-template-columns: 132rpx minmax(0, 1fr); border-bottom: 1rpx solid #edf2f7; }
.handoff-preparation-tree .task-material-table > view:last-child { border-bottom: 0; }
.handoff-preparation-tree .task-material-table text { min-width: 0; padding: 10rpx 12rpx; color: #172033; font-size: 20rpx; line-height: 1.35; word-break: break-word; overflow-wrap: anywhere; }
.handoff-preparation-tree .task-material-table text:first-child { background: #f8fafc; color: #64748b; font-weight: 800; }
.handoff-preparation-tree .task-material-table text:last-child { font-weight: 800; }
.handoff-preparation-tree .task-material-link-row { cursor: pointer; }
.handoff-preparation-tree .task-material-link { color: #2563eb !important; text-decoration: underline; text-underline-offset: 3rpx; }
@media screen and (max-width: 480px) {
  .handoff-preparation-tree .task-material-table > view { grid-template-columns: 118rpx minmax(0, 1fr); }
  .handoff-preparation-tree .task-material-table text { padding: 9rpx 10rpx; font-size: 19rpx; }
  .handoff-preparation-tree .preparation-group-toggle > text { max-width: 160rpx; overflow: hidden; text-overflow: ellipsis; }
}
</style>

<!-- H5 下 uni-popup 可能将插槽渲染到页面 scoped 样式作用域之外。 -->
<style>
.warehouse-material-detail.material-detail-dialog { width: 960rpx; max-width: 92vw; max-height: 82vh; border-radius: 18rpx; background: #fff; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 26rpx 70rpx rgba(15,23,42,.22); }
.warehouse-material-detail .material-detail-head { flex: 0 0 auto; padding: 22rpx; border-bottom: 1rpx solid #e2e8f0; display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }
.warehouse-material-detail .material-detail-head > view { flex: 1; min-width: 0; }
.warehouse-material-detail .material-detail-eyebrow,.warehouse-material-detail .material-detail-title,.warehouse-material-detail .material-detail-subtitle { display: block; min-width: 0; }
.warehouse-material-detail .material-detail-eyebrow { color: #64748b; font-size: 20rpx; font-weight: 800; }
.warehouse-material-detail .material-detail-title { margin-top: 6rpx; color: #0f172a; font-size: 32rpx; line-height: 1.25; font-weight: 900; word-break: break-word; }
.warehouse-material-detail .material-detail-subtitle { margin-top: 7rpx; color: #475569; font-size: 21rpx; line-height: 1.35; }
.warehouse-material-detail .dialog-close-btn { flex: 0 0 auto; width: 58rpx; height: 58rpx; min-height: 58rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: #f1f5f9; display: flex; align-items: center; justify-content: center; }
.warehouse-material-detail .material-detail-body { flex: 1 1 auto; min-height: 260rpx; max-height: 58vh; padding: 20rpx 22rpx; box-sizing: border-box; background: #fff; }
.warehouse-material-detail .material-detail-empty { padding: 48rpx 22rpx; color: #64748b; font-size: 22rpx; text-align: center; }
.warehouse-material-detail .material-mold-groups { display: flex; flex-direction: column; gap: 18rpx; }
.warehouse-material-detail .material-mold-group { border-radius: 14rpx; overflow: hidden; }
.warehouse-material-detail .material-mold-parent { min-height: 76rpx; padding: 0 22rpx; border: 1rpx solid #bfdbfe; border-radius: 14rpx; background: #eff6ff; display: flex; align-items: center; justify-content: space-between; gap: 14rpx; box-sizing: border-box; }
.warehouse-material-detail .material-mold-identity { min-width: 0; display: flex; align-items: center; gap: 14rpx; }
.warehouse-material-detail .material-mold-identity text { color: #64748b; font-size: 20rpx; font-weight: 800; }
.warehouse-material-detail .material-mold-identity .strong { color: #0f172a; font-size: 25rpx; font-weight: 900; word-break: break-word; }
.warehouse-material-detail .material-mold-summary { flex: 0 0 auto; display: flex; align-items: center; gap: 10rpx; color: #64748b; font-size: 20rpx; font-weight: 800; }
.warehouse-material-detail .material-mold-detail { margin-top: 14rpx; padding: 14rpx; border: 1rpx solid #dbeafe; border-radius: 14rpx; background: #f8fbff; box-sizing: border-box; }
.warehouse-material-detail .material-card-toolbar { min-height: 58rpx; margin-bottom: 12rpx; padding: 0 14rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; display: flex; align-items: center; gap: 10rpx; color: #334155; font-size: 21rpx; font-weight: 800; }
.warehouse-material-detail .material-card-toolbar checkbox { transform: scale(.82); }
.warehouse-material-detail .material-line-card-list { display: flex; flex-direction: column; gap: 12rpx; }
.warehouse-material-detail .material-line-card { padding: 14rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; box-sizing: border-box; }
.warehouse-material-detail .material-line-card.selected { border-color: #60a5fa; background: #eff6ff; }
.warehouse-material-detail .material-line-card-head { display: flex; align-items: flex-start; gap: 10rpx; }
.warehouse-material-detail .material-line-card-head checkbox { flex: 0 0 auto; transform: scale(.82); margin-top: -2rpx; }
.warehouse-material-detail .material-line-title { flex: 1; min-width: 0; }
.warehouse-material-detail .material-line-title text { display: block; min-width: 0; word-break: break-word; overflow-wrap: anywhere; }
.warehouse-material-detail .material-line-title text:first-child { color: #0f172a; font-size: 23rpx; line-height: 1.35; font-weight: 900; }
.warehouse-material-detail .material-line-title text:last-child { margin-top: 4rpx; color: #64748b; font-size: 19rpx; font-weight: 800; }
.warehouse-material-detail .material-line-qty { flex: 0 0 auto; max-width: 120rpx; padding: 6rpx 10rpx; border-radius: 999rpx; background: #eef6ff; color: #2563eb; font-size: 19rpx; line-height: 1.2; font-weight: 900; text-align: center; word-break: break-word; }
.warehouse-material-detail .material-line-fields { margin-top: 12rpx; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8rpx; }
.warehouse-material-detail .material-line-field { min-width: 0; padding: 10rpx 12rpx; border: 1rpx solid #edf2f7; border-radius: 9rpx; background: #f8fafc; box-sizing: border-box; }
.warehouse-material-detail .material-line-field.full { grid-column: 1 / -1; }
.warehouse-material-detail .material-line-field text,.warehouse-material-detail .material-line-field .strong { display: block; min-width: 0; word-break: break-word; overflow-wrap: anywhere; }
.warehouse-material-detail .material-line-field text { color: #64748b; font-size: 18rpx; font-weight: 800; }
.warehouse-material-detail .material-line-field .strong { margin-top: 4rpx; color: #172033; font-size: 20rpx; line-height: 1.35; font-weight: 900; }
.warehouse-material-detail .material-detail-footer { flex: 0 0 auto; padding: 16rpx 22rpx 20rpx; border-top: 1rpx solid #e2e8f0; background: #fff; display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }
.warehouse-material-detail .material-detail-footer text { flex: 1; min-width: 0; color: #475569; font-size: 21rpx; line-height: 1.35; word-break: break-word; }
.warehouse-material-detail .material-detail-footer button { min-width: 130rpx; }
.warehouse-material-detail .task-action { height: 52rpx; min-height: 52rpx; margin: 0; padding: 0 16rpx; border-radius: 10rpx; font-size: 21rpx; font-weight: 800; }
.warehouse-material-detail .task-action.primary { border: 1rpx solid #2563eb; background: #2563eb; color: #fff; box-shadow: 0 8rpx 18rpx rgba(37,99,235,.18); }
.warehouse-material-detail .task-action[disabled] { opacity: .5; }
</style>
