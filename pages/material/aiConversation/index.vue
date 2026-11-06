<template>
  <view class="page">
    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer"><uni-icons type="bars" size="22" color="#334155" /></button>
      <view class="chat-title-wrap"><text class="chat-title">物料人员工作台</text><text class="chat-subtitle">物料待办 / 历史会话 / 新建对话</text></view>
      <view class="head-actions">
        <agent-notification-bell role-resident="material_user" />
      </view>
    </view>
    <view class="mode-tabs">
      <button :class="['mode-tab', { active: mode === 'todo' }]" @click="mode = 'todo'"><uni-icons type="checkbox" size="16" color="#334155" /><text>待办事项</text></button>
      <button :class="['mode-tab', { active: mode === 'orderCenter' }]" @click="openOrderCenter"><uni-icons type="list" size="16" color="#334155" /><text>订单中心</text></button>
      <button :class="['mode-tab', { active: mode === 'chat' }]" @click="startNewChat"><uni-icons type="plusempty" size="16" color="#334155" /><text>新对话</text></button>
    </view>
    <!-- 快捷入口：物料角色工作台能力位（物料管理 / 批次 / 齐套 / 入出库），按权限显隐 -->
    <scroll-view v-if="quickLinks.length" class="quick-links" scroll-x :show-scrollbar="false">
      <view v-for="link in quickLinks" :key="link.path" class="quick-link" @click="openQuickLink(link)">
        <uni-icons :type="link.icon" size="15" color="#2f7df6" />
        <text>{{ link.label }}</text>
      </view>
    </scroll-view>
    <scroll-view :class="['content-scroll', { 'with-quick': quickLinks.length > 0, 'chat-content': mode === 'chat' && !messages.length && !sending, 'is-static': mode === 'chat' && !messages.length && !sending }]" :scroll-y="mode !== 'chat' || messages.length > 0 || sending" :scroll-into-view="scrollIntoView" :show-scrollbar="false">
      <view class="content-inner">
      <view v-if="mode === 'todo'" class="agent-task-panel">
        <view class="panel-head"><view><text class="panel-title">当前待办任务</text><text class="panel-subtitle">{{ loading && todoRows.length ? '正在刷新，当前列表已保留' : `${todoCount} 项需要处理` }}</text></view><button class="small-btn app-refresh-button" :disabled="loading" @click="loadTodo"><uni-icons type="refreshempty" size="15" color="#2563eb" /><text>{{ loading ? '刷新中' : '刷新' }}</text></button></view>
        <view v-if="todoError && !todoRows.length" class="error">{{ todoError }}</view><view v-else-if="loading && !todoRows.length" class="empty">正在加载待办...</view><view v-else-if="!todoRows.length" class="empty">暂无物料待办</view>
        <view v-else class="task-list">
          <view class="todo-group-head" @click="currentTodoOpen = !currentTodoOpen">
            <view class="todo-group-copy"><text class="todo-group-title">物料待处理</text><text class="todo-group-subtitle">{{ todoCount }} 项物料任务，展开后处理</text></view>
            <view class="todo-group-toggle"><text>{{ currentTodoOpen ? '收起' : '展开' }}</text><uni-icons :type="currentTodoOpen ? 'top' : 'bottom'" size="15" color="#475569" /></view>
          </view>
          <view v-if="currentTodoOpen" class="todo-task-list">
            <view v-for="(task, index) in todoRows" :key="taskKey(task, index)" class="task-card">
              <view class="task-card-head">
                <view>
                  <view class="tag-row">
                    <text class="tag orange">待处理</text>
                    <template v-if="isMaterialHandoffTask(task)">
                      <text class="tag blue">备料 {{ taskPreparationCount(task) }}</text>
                      <text class="tag blue">机台物料切换 {{ taskCategoryCount(task, 'machine_transfer') }}</text>
                      <text class="tag blue">临时库转入半成品库 {{ taskCategoryCount(task, 'semi_finished_transfer') }}</text>
                      <text class="tag blue">半成品仓库转入临时库 {{ taskCategoryCount(task, 'semi_finished_to_temp') }}</text>
                      <text class="tag blue">成品入库 {{ taskFinishedInboundCount(task) }}</text>
                      <text class="tag red">当前白班 {{ taskNoticeCount(task, 'day_shift_current') }}</text>
                      <text class="tag orange">夜班提前 {{ taskNoticeCount(task, 'night_shift') }}</text>
                      <text class="tag blue">次日白班 {{ taskNoticeCount(task, 'next_day_shift') }}</text>
                    </template>
                    <template v-else><text class="tag blue">待确认 {{ taskItems(task).length }}</text></template>
                  </view>
                  <text class="task-title">{{ taskDisplayTitle(task) }}</text>
                </view>
                <text class="task-time">{{ formatTaskUpdatedAt(task.updatedAt || task.updated_at || task.createdAt || task.created_at) }}</text>
              </view>
              <text class="task-summary">{{ taskDisplaySummary(task) }}</text>
              <view class="task-material-list">
                <view class="task-material-heading">
                  <text>{{ isMaterialHandoffTask(task) ? '按待办类别处理' : '待确认明细' }}</text>
                  <text>{{ isMaterialHandoffTask(task) ? '分为备料、机台物料切换、临时库转入半成品库、半成品仓库转入临时库和成品入库' : '入库明细' }}</text>
                </view>
                <template v-if="isMaterialHandoffTask(task)">
                  <view class="handoff-category-list">
                    <view v-for="category in handoffCategoryRows(task)" :key="category.key" class="handoff-category-block">
                      <view class="handoff-category-row" @click.stop="toggleHandoffCategory(task, category.key)">
                        <view>
                          <text class="handoff-category-title">{{ category.label }}</text>
                          <text class="handoff-category-summary">{{ category.summary }}</text>
                        </view>
                        <uni-icons :type="handoffCategoryExpanded(task, category.key) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                      </view>
                      <view v-if="handoffCategoryExpanded(task, category.key)" class="handoff-category-detail">
                        <view v-if="!handoffCategoryItems(task, category.key).length" class="task-material-empty">当前暂无{{ category.label }}待办</view>
                        <template v-if="category.key === 'preparation'">
                          <view class="handoff-selection-bar">
                            <text>已选择 {{ selectedPreparationCount(task) }} / {{ preparationItems(task).length }} 项</text>
                            <button class="task-action secondary" :disabled="selectionBusy || submitting || !preparationItems(task).length" @click.stop="togglePreparationItems(task)">{{ allPreparationItemsSelected(task) ? '取消全选' : '全选' }}</button>
                          </view>
                          <view class="preparation-shift-list">
                            <view v-for="(shift, shiftIndex) in preparationWindowGroups(task)" :key="shift.key" class="preparation-shift-group">
                              <view class="preparation-shift-head">
                                <checkbox :checked="isPreparationGroupSelected(shift)" :disabled="selectionBusy || submitting || !shift.records.length" color="#2563eb" @click.stop="togglePreparationGroup(shift)" />
                                <view class="preparation-shift-toggle" @click.stop="togglePreparationShift(task, shift.key)">
                                <view>
                                  <text class="preparation-shift-label">班次</text>
                                  <text class="preparation-shift-value">{{ shift.label }}</text>
                                  <text v-if="shift.urgent" class="preparation-shift-urgent">紧急领料</text>
                                  <text class="preparation-shift-summary">{{ shift.projectCount }} 个项目，{{ shift.moldCount }} 个模具，{{ shift.records.length }} 项待办</text>
                                </view>
                                <uni-icons :type="preparationShiftExpanded(task, shift.key, shiftIndex) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                </view>
                              </view>
                              <view v-if="preparationShiftExpanded(task, shift.key, shiftIndex)" class="preparation-project-list">
                            <view v-for="(project, projectIndex) in preparationProjectGroupsForItems(task, shift.records, shift.key)" :key="project.key" class="preparation-project-group">
                              <view class="preparation-group-head">
                                <checkbox :checked="isPreparationGroupSelected(project)" :disabled="selectionBusy || submitting || !project.items.length" color="#2563eb" @click.stop="togglePreparationGroup(project)" />
                                <view class="preparation-group-toggle" @click.stop="togglePreparationProject(task, project.key, projectIndex)">
                                  <view><text class="preparation-group-label">项目号</text><text class="preparation-group-value">{{ project.projectNo }}</text></view>
                                  <text>{{ project.molds.length }} 个模具，{{ project.items.length }} 项待办</text>
                                  <uni-icons :type="preparationProjectExpanded(task, project.key, projectIndex) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                </view>
                              </view>
                              <view v-if="preparationProjectExpanded(task, project.key, projectIndex)" class="preparation-mold-list">
                                <view v-for="(mold, moldIndex) in project.molds" :key="mold.key" class="preparation-mold-group">
                                  <view class="preparation-group-head mold-head">
                                    <checkbox :checked="isPreparationGroupSelected(mold)" :disabled="selectionBusy || submitting || !mold.items.length" color="#2563eb" @click.stop="togglePreparationGroup(mold)" />
                                    <view class="preparation-group-toggle" @click.stop="togglePreparationMold(task, mold.key, moldIndex)">
                                      <view><text class="preparation-group-label">模具号</text><text class="preparation-group-value">{{ mold.moldNo }}</text></view>
                                      <text>{{ mold.items.length }} 项待办</text>
                                      <uni-icons :type="preparationMoldExpanded(task, mold.key, moldIndex) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                    </view>
                                  </view>
                                  <view v-if="preparationMoldExpanded(task, mold.key, moldIndex)" class="preparation-item-list">
                                    <view v-for="(part, partIndex) in preparationPartGroupsForItems(task, mold.items, mold.key)" :key="part.key" class="preparation-part-group">
                                      <view class="preparation-group-head part-head">
                                        <checkbox :checked="isPreparationGroupSelected(part)" :disabled="selectionBusy || submitting || !part.items.length" color="#2563eb" @click.stop="togglePreparationGroup(part)" />
                                        <view class="preparation-group-toggle" @click.stop="togglePreparationPart(task, part.key, partIndex)">
                                          <view><text class="preparation-group-label">零件号</text><text class="preparation-group-value">{{ part.label }}</text></view>
                                          <text>{{ part.items.length }} 项待办</text>
                                          <uni-icons :type="preparationPartExpanded(task, part.key, partIndex) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                        </view>
                                      </view>
                                      <view v-if="preparationPartExpanded(task, part.key, partIndex)" class="preparation-part-item-list">
                                        <view v-for="(rawItem, rawIndex) in part.items" :key="`${part.key}-${itemId(rawItem)}-${rawIndex}`" class="task-material-row">
                                          <checkbox :checked="isHandoffItemSelected(rawItem)" :disabled="isClaimedByOther(rawItem) || selectionBusy || submitting" class="task-checkbox" color="#2563eb" @click.stop="toggleHandoffItem(rawItem)" />
                                          <view class="task-material-main">
                                            <view class="task-material-table">
                                              <view><text>优先级</text><text>{{ preparationItemView(rawItem).priority }}</text></view>
                                              <view><text>班次名称类型</text><text>{{ preparationItemView(rawItem).receiveCategory }}</text></view>
                                              <view><text>模具号</text><text>{{ preparationItemView(rawItem).mold }}</text></view>
                                              <view><text>模具数量</text><text>1 个模具</text></view>
                                              <view><text>交期</text><text>{{ preparationItemView(rawItem).due }}</text></view>
                                              <view><text>APS加工时间</text><text>{{ preparationItemView(rawItem).schedule }}</text></view>
                                              <view class="task-material-link-row" @click.stop="openMaterialDetail(preparationItemView(rawItem))"><text>物料明细</text><text :class="hasMaterialDetailRows(preparationItemView(rawItem)) ? 'task-material-link' : ''">{{ preparationItemView(rawItem).materialSummary }}</text></view>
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
                        </template>
                        <template v-else-if="category.key === 'machine_transfer'">
                          <view class="handoff-selection-bar">
                            <text>已选择 {{ selectedMachineTransferCount(task) }} / {{ machineTransferVisibleItems(task).length }} 项</text>
                            <button class="task-action secondary" :disabled="selectionBusy || submitting || !machineTransferVisibleItems(task).length" @click.stop="toggleMachineTransferItems(task)">{{ allMachineTransferItemsSelected(task) ? '取消全选' : '全选' }}</button>
                          </view>
                          <view v-if="machineTransferProjectGroups(task).length" class="machine-transfer-switcher">
                            <view class="machine-transfer-switch-row">
                              <text>项目号</text>
                              <scroll-view scroll-x class="machine-transfer-switch-options">
                                <view class="machine-transfer-switch-options-inner">
                                  <button :class="!machineTransferSelection(task).projectNo ? 'active' : ''" @click.stop="switchMachineTransferProject(task, null)">全部项目</button>
                                  <button v-for="project in machineTransferProjectGroups(task)" :key="`machine-switch-project-${project.key}`" :class="machineTransferSelection(task).projectNo === project.projectNo ? 'active' : ''" @click.stop="switchMachineTransferProject(task, project)">{{ project.projectNo }}</button>
                                </view>
                              </scroll-view>
                            </view>
                            <view class="machine-transfer-switch-row">
                              <text>模具号</text>
                              <scroll-view scroll-x class="machine-transfer-switch-options">
                                <view class="machine-transfer-switch-options-inner">
                                  <button :class="!machineTransferSelection(task).moldNo ? 'active' : ''" @click.stop="switchMachineTransferMold(task, null)">全部模具</button>
                                  <button v-for="mold in machineTransferMoldOptions(task)" :key="`machine-switch-mold-${mold.key}`" :class="machineTransferSelection(task).moldNo === mold.moldNo ? 'active' : ''" @click.stop="switchMachineTransferMold(task, mold)">{{ mold.moldNo }}</button>
                                </view>
                              </scroll-view>
                            </view>
                          </view>
                          <view class="preparation-project-list machine-transfer-project-list">
                            <view v-for="(project, projectIndex) in machineTransferVisibleProjectGroups(task)" :key="project.key" class="preparation-project-group">
                              <view class="preparation-group-head">
                                <checkbox :checked="isPreparationGroupSelected(project)" :disabled="selectionBusy || submitting || !project.items.length" color="#2563eb" @click.stop="togglePreparationGroup(project)" />
                                <view class="preparation-group-toggle" @click.stop="togglePreparationProject(task, project.key, projectIndex)">
                                  <view><text class="preparation-group-label">项目号</text><text class="preparation-group-value">{{ project.projectNo }}</text></view>
                                  <text>{{ project.molds.length }} 个模具，{{ project.items.length }} 项待办</text>
                                  <uni-icons :type="preparationProjectExpanded(task, project.key, projectIndex) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                </view>
                              </view>
                              <view v-if="preparationProjectExpanded(task, project.key, projectIndex)" class="preparation-mold-list">
                                <view v-for="(mold, moldIndex) in project.molds" :key="mold.key" class="preparation-mold-group">
                                  <view class="preparation-group-head mold-head">
                                    <checkbox :checked="isPreparationGroupSelected(mold)" :disabled="selectionBusy || submitting || !mold.items.length" color="#2563eb" @click.stop="togglePreparationGroup(mold)" />
                                    <view class="preparation-group-toggle" @click.stop="togglePreparationMold(task, mold.key, moldIndex)">
                                      <view><text class="preparation-group-label">模具号</text><text class="preparation-group-value">{{ mold.moldNo }}</text></view>
                                      <text>{{ mold.items.length }} 项待办</text>
                                      <uni-icons :type="preparationMoldExpanded(task, mold.key, moldIndex) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                    </view>
                                  </view>
                                  <view v-if="preparationMoldExpanded(task, mold.key, moldIndex)" class="machine-transfer-record-list">
                                    <view v-for="(part, partIndex) in machineTransferPartGroupsForItems(task, mold.items, mold.key)" :key="part.key" class="preparation-part-group">
                                      <view class="preparation-group-head part-head">
                                        <checkbox :checked="isPreparationGroupSelected(part)" :disabled="selectionBusy || submitting || !part.items.length" color="#2563eb" @click.stop="togglePreparationGroup(part)" />
                                        <view class="preparation-group-toggle" @click.stop="togglePreparationPart(task, part.key, partIndex)">
                                          <view><text class="preparation-group-label">零件号</text><text class="preparation-group-value">{{ part.label }}</text></view>
                                          <text>{{ part.items.length }} 项待办</text>
                                          <uni-icons :type="preparationPartExpanded(task, part.key, partIndex) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                        </view>
                                      </view>
                                      <view v-if="preparationPartExpanded(task, part.key, partIndex)" class="preparation-part-item-list">
                                        <view v-for="(rawItem, rawIndex) in part.items" :key="`${part.key}-${itemId(rawItem)}-${rawIndex}`" class="machine-transfer-record">
                                          <checkbox :checked="isHandoffItemSelected(rawItem)" :disabled="isClaimedByOther(rawItem) || selectionBusy || submitting" class="task-checkbox" color="#2563eb" @click.stop="toggleHandoffItem(rawItem)" />
                                          <view class="machine-transfer-record-main">
                                            <view class="machine-transfer-field-grid">
                                              <view><text>优先级</text><text>{{ machineTransferItemView(rawItem).priority }}</text></view>
                                              <view><text>模具号</text><text>{{ machineTransferItemView(rawItem).mold }}</text></view>
                                              <view><text>交期</text><text>{{ machineTransferItemView(rawItem).due }}</text></view>
                                              <view><text>APS 加工时间</text><text>{{ machineTransferItemView(rawItem).schedule }}</text></view>
                                            </view>
                                            <view class="machine-transfer-detail" @click.stop="openMaterialDetail(rawItem)"><text>周转明细</text><text>{{ machineTransferItemView(rawItem).transferDetail }}</text><text :class="hasMaterialDetailRows(rawItem) ? 'task-material-link' : ''">{{ machineTransferItemView(rawItem).materialSummary }}</text></view>
                                          </view>
                                        </view>
                                      </view>
                                    </view>
                                  </view>
                                </view>
                              </view>
                            </view>
                          </view>
                        </template>
                        <template v-else-if="isOutsourceTransferCategory(category.key)">
                          <view class="handoff-selection-bar">
                            <text>已选择 {{ selectedOutsourceTransferCount(task, category.key) }} / {{ outsourceTransferItems(task, category.key).length }} 项</text>
                            <button class="task-action secondary" :disabled="selectionBusy || submitting || !outsourceTransferItems(task, category.key).length" @click.stop="toggleOutsourceTransferItems(task, category.key)">{{ allOutsourceTransferItemsSelected(task, category.key) ? '取消全选' : '全选' }}</button>
                          </view>
                          <view v-if="!outsourceTransferProcessGroups(task, category.key).length" class="task-material-empty">{{ outsourceTransferEmptyText(category.key) }}</view>
                          <view v-else class="outsource-process-list">
                            <view v-for="(group, groupIndex) in outsourceTransferProcessGroups(task, category.key)" :key="group.key" class="outsource-process-group">
                              <view class="outsource-process-head">
                                <checkbox :checked="isOutsourceTransferGroupSelected(group)" :disabled="selectionBusy || submitting || !group.pending.length" color="#2563eb" @click.stop="togglePreparationGroup({ items: group.pending })" />
                                <view class="outsource-process-title" @click.stop="toggleOutsourceTransferProcess(task, group.key, groupIndex)">
                                  <text>{{ outsourceTransferProjectTitle(group) }}</text>
                                  <text>{{ outsourceTransferMetaText(group) }}</text>
                                </view>
                                <view class="outsource-process-side">
                                  <text>{{ outsourceTransferProgressPercent(group) }}%</text>
                                  <view class="outsource-process-progress"><view :style="{ width: `${outsourceTransferProgressPercent(group)}%` }"></view></view>
                                  <button v-if="group.details.length" class="outsource-project-trigger" @click.stop="openOutsourceProjectDetails(group)">查看项目</button>
                                </view>
                                <view class="outsource-process-toggle" @click.stop="toggleOutsourceTransferProcess(task, group.key, groupIndex)"><uni-icons :type="outsourceTransferProcessExpanded(task, group.key, groupIndex) ? 'top' : 'bottom'" size="15" color="#2563eb" /></view>
                              </view>
                              <view v-if="outsourceTransferProcessExpanded(task, group.key, groupIndex)" class="outsource-process-body">
                                <view class="outsource-process-section">
                                  <view class="outsource-process-section-title" @click.stop="toggleOutsourceTransferSection(task, `${group.key}::pending`, groupIndex)"><text>未完成记录（{{ group.pending.length }}）</text><uni-icons :type="outsourceTransferSectionExpanded(task, `${group.key}::pending`, groupIndex) ? 'top' : 'bottom'" size="14" color="#2563eb" /></view>
                                  <view v-if="outsourceTransferSectionExpanded(task, `${group.key}::pending`, groupIndex)">
                                    <view v-if="!group.pending.length" class="outsource-process-empty">该工序未完成记录已全部处理</view>
                                    <view v-for="(part, partIndex) in outsourceTransferPartGroupsForItems(task, group.pending, `${group.key}::pending`)" :key="part.key" class="preparation-part-group">
                                      <view class="preparation-group-head part-head">
                                        <checkbox :checked="isPreparationGroupSelected(part)" :disabled="selectionBusy || submitting || !part.items.length" color="#2563eb" @click.stop="togglePreparationGroup(part)" />
                                        <view class="preparation-group-toggle" @click.stop="toggleOutsourceTransferSection(task, part.key, partIndex)">
                                          <view><text class="preparation-group-label">模具号 / 零件号</text><text class="preparation-group-value">{{ part.moldNo }} / {{ part.label }}</text></view>
                                          <text>{{ part.items.length }} 条</text>
                                          <uni-icons :type="outsourceTransferSectionExpanded(task, part.key, partIndex) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                        </view>
                                      </view>
                                      <view v-if="outsourceTransferSectionExpanded(task, part.key, partIndex)" class="preparation-part-item-list">
                                        <view v-for="rawItem in part.items" :key="`pending-${itemId(rawItem)}`" class="outsource-transfer-record">
                                          <checkbox :checked="isHandoffItemSelected(rawItem)" :disabled="isClaimedByOther(rawItem) || selectionBusy || submitting" class="task-checkbox" color="#2563eb" @click.stop="toggleHandoffItem(rawItem)" />
                                          <view class="machine-transfer-record-main">
                                            <view class="machine-transfer-field-grid">
                                              <view><text>优先级</text><text>{{ outsourceTransferItemView(rawItem).priority }}</text></view>
                                              <view><text>模具号</text><text>{{ outsourceTransferItemView(rawItem).mold }}</text></view>
                                              <view><text>交期</text><text>{{ outsourceTransferItemView(rawItem).due }}</text></view>
                                              <view><text>APS 加工时间</text><text>{{ outsourceTransferItemView(rawItem).schedule }}</text></view>
                                              <view><text>委外单号</text><text>{{ outsourceTransferItemView(rawItem).outsourceOrder }}</text></view>
                                              <view><text>下一道工序</text><text>{{ outsourceTransferItemView(rawItem).nextOperation }}</text></view>
                                            </view>
                                            <view class="machine-transfer-detail" @click.stop="openMaterialDetail(rawItem)"><text>{{ outsourceTransferDetailLabel(category.key) }}</text><text :class="hasMaterialDetailRows(rawItem) ? 'task-material-link' : ''">{{ outsourceTransferItemView(rawItem).materialSummary }}</text></view>
                                          </view>
                                        </view>
                                      </view>
                                    </view>
                                  </view>
                                </view>
                                <view class="outsource-process-section">
                                  <view class="outsource-process-section-title" @click.stop="toggleOutsourceTransferSection(task, `${group.key}::completed`, groupIndex)"><text>已完成记录（{{ group.completed.length }}）</text><uni-icons :type="outsourceTransferSectionExpanded(task, `${group.key}::completed`, groupIndex) ? 'top' : 'bottom'" size="14" color="#2563eb" /></view>
                                  <view v-if="outsourceTransferSectionExpanded(task, `${group.key}::completed`, groupIndex)">
                                    <view v-if="!group.completed.length" class="outsource-process-empty">暂无已完成记录</view>
                                    <view v-for="(part, partIndex) in outsourceTransferPartGroupsForItems(task, group.completed, `${group.key}::completed`)" :key="part.key" class="preparation-part-group">
                                      <view class="preparation-group-head part-head" @click.stop="toggleOutsourceTransferSection(task, part.key, partIndex)">
                                        <view class="preparation-group-toggle"><view><text class="preparation-group-label">模具号 / 零件号</text><text class="preparation-group-value">{{ part.moldNo }} / {{ part.label }}</text></view><text>{{ part.items.length }} 条</text><uni-icons :type="outsourceTransferSectionExpanded(task, part.key, partIndex) ? 'top' : 'bottom'" size="15" color="#2563eb" /></view>
                                      </view>
                                      <view v-if="outsourceTransferSectionExpanded(task, part.key, partIndex)" class="preparation-part-item-list">
                                        <view v-for="rawItem in part.items" :key="`completed-${itemId(rawItem)}-${historyHandledAt(rawItem)}`" class="outsource-completed-record">
                                          <view><text>模具号</text><text>{{ preparationMoldValue(rawItem) }}</text></view>
                                          <view><text>零件</text><text>{{ outsourceTransferPartValue(rawItem) }}</text></view>
                                          <view><text>处理人</text><text>{{ historyHandler(rawItem) }}</text></view>
                                          <view><text>处理时间</text><text>{{ formatTaskTime(historyHandledAt(rawItem)) }}</text></view>
                                          <view><text>处理结果</text><text>已完成</text></view>
                                        </view>
                                      </view>
                                    </view>
                                  </view>
                                </view>
                              </view>
                            </view>
                          </view>
                        </template>
                        <template v-else-if="category.key === 'finished_inbound'">
                          <view class="finished-inbound-switcher">
                            <view class="finished-inbound-switch-row">
                              <text>项目号</text>
                              <scroll-view scroll-x class="finished-inbound-switch-options"><view class="finished-inbound-switch-options-inner">
                                <button :class="!finishedInboundSelection(task).projectNo ? 'active' : ''" @click.stop="switchFinishedInboundProject(task, null)">全部项目</button>
                                <button v-for="project in finishedInboundGroups(task)" :key="`finished-project-${project.key}`" :class="finishedInboundSelection(task).projectNo === project.projectNo ? 'active' : ''" @click.stop="switchFinishedInboundProject(task, project)">{{ project.projectNo }}</button>
                              </view></scroll-view>
                            </view>
                            <view class="finished-inbound-switch-row">
                              <text>模具号</text>
                              <scroll-view scroll-x class="finished-inbound-switch-options"><view class="finished-inbound-switch-options-inner">
                                <button :class="!finishedInboundSelection(task).moldNo ? 'active' : ''" @click.stop="switchFinishedInboundMold(task, null)">全部模具</button>
                                <button v-for="mold in finishedInboundMoldOptions(task)" :key="`finished-mold-${mold.key}`" :class="finishedInboundSelection(task).moldNo === mold.moldNo ? 'active' : ''" @click.stop="switchFinishedInboundMold(task, mold)">{{ mold.moldNo }}</button>
                              </view></scroll-view>
                            </view>
                          </view>
                          <view v-if="!finishedInboundVisibleGroups(task).length" class="task-material-empty">当前暂无成品入库待办</view>
                          <view v-else class="finished-inbound-project-list">
                            <view v-for="(project, projectIndex) in finishedInboundVisibleGroups(task)" :key="project.key" class="finished-inbound-project-group">
                              <view class="finished-inbound-group-head">
                                <checkbox :checked="isFinishedInboundGroupSelected(project)" :disabled="submitting || !project.items.length" color="#2563eb" @click.stop="toggleFinishedInboundGroup(project)" />
                                <view class="finished-inbound-group-toggle" @click.stop="toggleFinishedInboundProject(task, project.key, projectIndex)">
                                  <view><text class="finished-inbound-group-label">项目号</text><text class="finished-inbound-group-value">{{ project.projectNo }}</text></view>
                                  <text>{{ project.molds.length }} 个模具，{{ project.items.length }} 个零件</text><uni-icons :type="finishedInboundProjectExpanded(task, project.key, projectIndex) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                </view>
                              </view>
                              <view v-if="finishedInboundProjectExpanded(task, project.key, projectIndex)" class="finished-inbound-mold-list">
                                <view v-for="(mold, moldIndex) in project.molds" :key="mold.key" class="finished-inbound-mold-group">
                                  <view class="finished-inbound-group-head mold-head">
                                    <checkbox :checked="isFinishedInboundGroupSelected(mold)" :disabled="submitting || !mold.items.length" color="#2563eb" @click.stop="toggleFinishedInboundGroup(mold)" />
                                    <view class="finished-inbound-group-toggle" @click.stop="toggleFinishedInboundMold(task, mold.key, moldIndex)">
                                      <view><text class="finished-inbound-group-label">模具号</text><text class="finished-inbound-group-value">{{ mold.moldNo }}</text></view>
                                      <text>{{ mold.items.length }} 个零件</text><uni-icons :type="finishedInboundMoldExpanded(task, mold.key, moldIndex) ? 'top' : 'bottom'" size="15" color="#2563eb" />
                                    </view>
                                  </view>
                                  <view v-if="finishedInboundMoldExpanded(task, mold.key, moldIndex)" class="finished-inbound-item-list">
                                    <view v-for="item in mold.items" :key="`finished-inbound-${itemId(item)}`" class="finished-inbound-item">
                                      <checkbox :checked="isFinishedInboundItemSelected(item)" :disabled="submitting" color="#2563eb" @click.stop="toggleFinishedInboundItem(item)" />
                                      <view class="finished-inbound-item-main">
                                        <view class="finished-inbound-item-title"><text>{{ finishedInboundItemView(item).part }}</text><text>{{ finishedInboundItemView(item).quantity }}</text></view>
                                        <view class="finished-inbound-item-fields">
                                          <view><text>工单</text><text>{{ finishedInboundItemView(item).orderNo }}</text></view>
                                          <view><text>末道工序完成内容</text><text>{{ finishedInboundItemView(item).completedOperation }}</text></view>
                                          <view><text>生成时间</text><text>{{ finishedInboundItemView(item).createdAt }}</text></view>
                                        </view>
                                      </view>
                                    </view>
                                  </view>
                                </view>
                              </view>
                            </view>
                          </view>
                        </template>
                        <template v-else>
                          <view v-for="(item, itemIndex) in handoffCategoryItems(task, category.key)" :key="`${taskKey(task, index)}-${category.key}-${item.key || item.id || itemIndex}`" class="task-material-row">
                            <checkbox v-if="item.id" :checked="isHandoffItemSelected(item)" :disabled="isClaimedByOther(item) || selectionBusy || submitting" class="task-checkbox" color="#2563eb" @click.stop="toggleHandoffItem(item)" />
                            <view v-else class="task-checkbox-placeholder"></view>
                            <view class="task-material-main">
                              <view class="task-material-title-row"><text class="task-material-title">{{ item.category }} · {{ item.label }}</text><text class="task-material-state inline">{{ item.state }}</text></view>
                              <view class="task-material-table">
                                <view><text>领料分类</text><text>{{ item.receiveCategory }}</text></view>
                                <view><text>模具号</text><text>{{ item.mold }}</text></view>
                                <view><text>交期</text><text>{{ item.due }}</text></view>
                                <view><text>APS加工时间</text><text>{{ item.schedule }}</text></view>
                                <view class="task-material-link-row" @click.stop="openMaterialDetail(item)"><text>物料明细</text><text :class="hasMaterialDetailRows(item) ? 'task-material-link' : ''">{{ item.materialSummary }}</text></view>
                              </view>
                            </view>
                          </view>
                        </template>
                      </view>
                    </view>
                  </view>
                  <view class="task-action-footer">
                    <text>{{ `已选择 ${selectedTaskCount(task)} 项待办` }}</text>
                    <view class="task-action-buttons">
                      <button class="task-action secondary" :disabled="selectionBusy || submitting" @click.stop="toggleAllTaskItems(task)">{{ allTaskItemsSelected(task) ? '取消全选' : '全选' }}</button>
                      <button class="task-action primary" :disabled="!selectedTaskCount(task) || submitting" @click.stop="confirmSelectedHandoff">{{ submitting ? '处理中' : '处理' }}</button>
                    </view>
                  </view>
                </template>
                <template v-else>
                  <view v-if="!taskMaterialRows(task).length" class="task-material-empty">当前没有待确认的领料任务</view>
                  <template v-else>
                    <view v-for="(item, itemIndex) in taskMaterialRows(task)" :key="`${taskKey(task, index)}-${itemIndex}`" class="task-material-row">
                      <view class="task-checkbox-placeholder"></view>
                      <view class="task-material-main">
                        <view class="task-material-title-row"><text class="task-material-title">{{ item.category }} · {{ item.label }}</text><text class="task-material-state inline">{{ item.state }}</text></view>
                        <view class="task-material-table">
                          <view><text>领料分类</text><text>{{ item.receiveCategory }}</text></view>
                          <view><text>模具号</text><text>{{ item.mold }}</text></view>
                          <view><text>交期</text><text>{{ item.due }}</text></view>
                          <view><text>APS加工时间</text><text>{{ item.schedule }}</text></view>
                          <view class="task-material-link-row" @click.stop="openMaterialDetail(item)"><text>物料明细</text><text :class="hasMaterialDetailRows(item) ? 'task-material-link' : ''">{{ item.materialSummary }}</text></view>
                        </view>
                      </view>
                    </view>
                  </template>
                </template>
              </view>
            </view>
          </view>
        </view>
        <view v-if="historyRows.length" class="history-panel history-timeline-panel">
          <view class="history-tag-row"><text class="tag orange">待处理</text><text class="tag blue">处理记录 {{ historyRows.length }}</text></view>
          <view class="history-panel-head"><view><text class="history-title">历史记录</text><text class="history-subtitle">按日期查看物料人员执行过的待办事项</text></view><text class="history-count">共 {{ historyRows.length }} 条</text></view>
          <view class="history-timeline">
            <view v-for="(group, groupIndex) in historyGroups" :key="group.date" class="history-day">
              <view class="history-day-marker" @click="toggleHistoryGroup(group.date, groupIndex)"><view><text>{{ group.date }}</text><text>{{ group.rows.length }} 条处理记录</text></view><uni-icons :type="historyGroupExpanded(group.date, groupIndex) ? 'top' : 'bottom'" size="15" color="#0f172a" /></view>
              <view v-if="historyGroupExpanded(group.date, groupIndex)" class="history-day-items">
                <view v-for="(item, historyIndex) in group.rows" :key="`${historyKey(item)}-${historyIndex}`" class="history-timeline-item">
                  <view class="history-dot"></view>
                  <view class="history-event">
                    <view class="history-event-head"><text class="history-action">{{ historyAction(item) }}</text><text :class="['history-status', historyResultClass(item)]">{{ historyResult(item) }}</text></view>
                    <view class="history-field-grid">
                      <view><text>处理时间</text><text>{{ formatTaskUpdatedAt(historyHandledAt(item)) }}</text></view>
                      <view><text>执行事项</text><text>{{ historyAction(item) }}</text></view>
                      <view><text>模具号</text><text>{{ historyMold(item) }}</text></view>
                      <view><text>处理人</text><text>{{ historyHandler(item) }}</text></view>
                      <view><text>处理结果</text><text>{{ historyResult(item) }}</text></view>
                      <view class="history-material-link" @click.stop="openHistoryMaterialDetail(item)"><text>相关明细</text><text :class="historyMaterialRows(item).length ? 'task-material-link' : ''">{{ historyMaterialSummary(item) }}</text></view>
                    </view>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>
      <view v-else-if="mode === 'orderCenter'" class="order-page">
        <view class="order-search"><uni-icons type="search" size="17" color="#2563eb" /><input v-model="orderQueryDraft" confirm-type="search" placeholder="查询设计单、模具、采购申请、订单、零件、供应商" @confirm="applyOrderQuery" /><button class="query-btn" @click="applyOrderQuery">查询</button></view>
        <view class="order-unavailable"><text class="order-unavailable-title">当前角色暂未接入流程追踪</text><text class="order-unavailable-copy">可通过待办事项处理任务，或新建对话查询具体业务单据。</text></view>
      </view>
      <view v-else class="chat-panel">
        <view v-if="!messages.length && !sending" class="new-chat-home"><view class="new-chat-title-wrap"><text class="new-chat-title">有什么我能帮你的吗？</text><view class="conversation-prompt-groups"><view v-for="group in promptGroups" :key="group.title" class="conversation-prompt-group"><text class="conversation-prompt-label">{{ group.title }}</text><view class="conversation-prompt-list"><button v-for="prompt in group.items" :key="prompt" class="conversation-prompt-chip" @click="sendPrompt(prompt)">{{ prompt }}</button></view></view></view></view></view>
        <view v-for="(message, index) in messages" :id="`message-${index}`" :key="message.id || index" :class="['message', message.role === 'user' ? 'user' : 'assistant']"><view class="avatar">{{ message.role === 'user' ? '我' : 'AI' }}</view><view class="bubble"><text class="message-text">{{ message.content }}</text></view></view>
        <view v-if="sending" class="message assistant"><view class="avatar">AI</view><view class="bubble"><text class="muted">正在处理...</text></view></view>
      </view>
      </view>
    </scroll-view>
    <view v-if="mode === 'chat'" class="composer"><textarea v-model="inputText" class="input" auto-height :adjust-position="false" maxlength="-1" confirm-type="send" placeholder="输入物料人员相关问题..." @confirm="sendMessage" /><button class="send" :disabled="sending || !inputText.trim()" @click="sendMessage">{{ sending ? '发送中' : '发送' }}</button></view>
    <uni-popup ref="materialDetailPopup" type="center" background-color="#ffffff">
      <view class="material-detail-dialog">
        <view class="material-detail-head">
          <view>
            <text class="material-detail-eyebrow">{{ activeMaterialDetailEyebrow }}</text>
            <text class="material-detail-title">{{ activeMaterialDetailTitle }}</text>
            <text class="material-detail-subtitle">{{ activeMaterialDetailSubtitle }}</text>
          </view>
          <button class="dialog-close-btn" @click="closeMaterialDetail"><uni-icons type="closeempty" size="18" color="#64748b" /></button>
        </view>
        <scroll-view class="material-detail-body" scroll-y>
          <view v-if="!activeMaterialRows.length" class="material-detail-empty">当前记录未返回物料明细。</view>
          <view v-else class="material-mold-groups">
            <view v-for="group in activeMaterialMoldGroups" :key="group.key" class="material-mold-group">
              <view class="material-mold-parent" @click="toggleMaterialMold(group.key)">
                <view class="material-mold-identity"><text>模具号</text><text class="strong">{{ group.moldCode }}</text></view>
                <view class="material-mold-summary"><text>共 {{ group.rows.length }} 项物料</text><uni-icons :type="materialMoldExpanded(group.key) ? 'up' : 'down'" size="15" color="#2f6fed" /></view>
              </view>
              <view v-if="materialMoldExpanded(group.key)" class="material-mold-detail">
                <view v-if="!activeMaterialDetailReadonly" class="material-card-toolbar">
                  <checkbox :checked="isMaterialMoldSelected(group)" :disabled="activeMaterialDetailReadonly || !materialMoldSelectableRows(group).length" @click.stop="toggleMaterialMoldSelection(group)" />
                  <text>选择本模具物料</text>
                </view>
                <view class="material-line-card-list">
                  <view
                    v-for="(row, rowIndex) in group.rows"
                    :key="row.selectionKey"
                    :class="['material-line-card', { selected: isMaterialLineSelected(row.selectionKey), disabled: row.disabled }]"
                    @click="!activeMaterialDetailReadonly && !row.disabled && toggleMaterialLineSelection(row.selectionKey)"
                  >
                    <view class="material-line-card-head">
                      <checkbox v-if="!activeMaterialDetailReadonly" :checked="isMaterialLineSelected(row.selectionKey)" :disabled="row.disabled" @click.stop="toggleMaterialLineSelection(row.selectionKey)" />
                      <view class="material-line-title">
                        <text>{{ materialLinePart(row.line, rowIndex) }}</text>
                        <text>序号 {{ rowIndex + 1 }}</text>
                      </view>
                      <text class="material-line-qty">{{ materialLineQuantity(row.line) }}</text>
                    </view>
                    <view class="material-line-fields">
                      <view class="material-line-field full">
                        <text>物料</text>
                        <text class="strong">{{ materialLineMaterial(row.line) }}</text>
                      </view>
                      <view class="material-line-field">
                        <text>规格</text>
                        <text class="strong">{{ materialLineSpec(row.line) }}</text>
                      </view>
                      <view class="material-line-field">
                        <text>单位</text>
                        <text class="strong">{{ materialLineUnit(row.line) }}</text>
                      </view>
                      <view class="material-line-field full">
                        <text>加工时间</text>
                        <text class="strong">{{ materialDetailProcessTime(row) }}</text>
                      </view>
                    </view>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="material-detail-footer">
          <text>{{ materialDetailFooterText }}</text>
          <button :class="['task-action', 'primary', 'material-detail-confirm', { readonly: activeMaterialDetailReadonly }]" :disabled="submitting || (!activeMaterialDetailReadonly && !selectedMaterialDetailKeys.length)" @click="activeMaterialDetailReadonly ? closeMaterialDetail() : confirmMaterialDetail()">{{ activeMaterialDetailReadonly ? '关闭' : (submitting ? '确认中...' : '确认') }}</button>
        </view>
      </view>
    </uni-popup>
    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff"><view class="session-drawer"><view class="drawer-head"><text class="drawer-title">物料人员</text><button class="icon-btn" @click="closeSessionDrawer"><uni-icons type="closeempty" size="19" color="#64748b" /></button></view><view class="drawer-nav"><button :class="['drawer-link', { active: mode === 'todo' }]" @click="mode = 'todo'; closeSessionDrawer()"><uni-icons type="checkbox" size="17" color="#334155" /><text>待办事项</text></button><button :class="['drawer-link', { active: mode === 'orderCenter' }]" @click="openOrderCenter"><uni-icons type="list" size="17" color="#334155" /><text>订单中心</text></button><button :class="['drawer-link', { active: mode === 'chat' && !sessionId }]" @click="startNewChat"><uni-icons type="plusempty" size="17" color="#334155" /><text>新对话</text></button></view><view class="drawer-section"><view class="drawer-section-title"><uni-icons type="chatbubble" size="17" color="#64748b" /><text>历史记录</text></view><view v-if="!sessions.length" class="session-empty">暂无历史会话</view><view v-for="session in sessions" :key="session.sessionId" class="session-item" @click="openSession(session)"><view class="session-item-main"><text class="session-title">{{ session.title || '物料人员对话' }}</text><text class="session-time">{{ session.updatedAt || '' }}</text></view><button class="session-delete" @click.stop="deleteSession(session)"><uni-icons type="trash" size="16" color="#dc2626" /></button></view></view></view></uni-popup>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { authGuard, hasAnyPermission } from '../../../router/guard'
import { materialAiConversationApi } from '../api/aiConversation'
import { normalizeAiMessage, normalizeRoleTask, normalizeSessionSummary, resolveSessionId } from '../../../utils/aiConversationContract'

// 物料角色工作台的快捷入口：对齐 ERP 物料/仓储菜单能力位，按权限显隐
const MATERIAL_QUICK_LINKS = [
  { label: '物料管理', path: '/pages/warehouse/material/index', icon: 'list', permissions: ['system:material:list'] },
  { label: '物料批次', path: '/pages/warehouse/batch/index', icon: 'bars', permissions: ['material:batch:list'] },
  { label: '齐套检查', path: '/pages/warehouse/materialCheck/index', icon: 'checkbox', permissions: ['material:check:list'] },
  { label: '物料入库', path: '/pages/material-inbound/index', icon: 'download', permissions: ['material:inbound:list'] },
  { label: '物料出库', path: '/pages/material-outbound/index', icon: 'upload', permissions: ['material:outbound:list'] }
]

const quickLinks = computed(() => MATERIAL_QUICK_LINKS.filter((link) => hasAnyPermission(link.permissions)))

function openQuickLink(link) {
  if (!link?.path) return
  uni.navigateTo({
    url: link.path,
    fail: () => uni.showToast({ title: '页面暂时无法打开', icon: 'none' })
  })
}

const mode = ref('todo'); const loading = ref(false); const sending = ref(false); const submitting = ref(false); const selectionBusy = ref(false); const selectedHandoffItemIds = ref([]); const selectedFinishedInboundIds = ref([]); const inputText = ref(''); const sessionId = ref(''); const messages = ref([]); const sessions = ref([]); const todoRows = ref([]); const todoCount = ref(0); const todoError = ref(''); const currentTodoOpen = ref(true); const expandedHistoryDates = ref({}); const expandedHandoffCategories = ref({}); const expandedOutsourceTransferProcesses = ref({}); const expandedOutsourceTransferSections = ref({}); const expandedFinishedInboundProjects = ref({}); const expandedFinishedInboundMolds = ref({}); const finishedInboundSwitches = ref({}); const scrollIntoView = ref(''); const sessionDrawer = ref(null); const materialDetailPopup = ref(null); const activeMaterialDetail = ref(null); const orderQueryDraft = ref(''); const todoSyncTimer = ref(null)
const pageAuthorized = ref(false)
const expandedMaterialMoldKeys = ref([])
const expandedPreparationProjects = ref({})
const expandedPreparationMolds = ref({})
const expandedPreparationParts = ref({})
const machineTransferSwitches = ref({})
const selectedMaterialDetailKeys = ref([])
const pageTitle = computed(() => mode.value === 'todo' ? '物料人员待办事项' : '物料人员工作台')
const promptGroups = [
  { title: '项目全流程查询', items: ['查询 M250238 项目总览'] },
  { title: '采购状态查询', items: ['查 M250238-P4 采购状态', '查看我负责的采购订单'] },
  { title: '金额与费用查询', items: ['查询 M250238 项目总金额'] },
  { title: '零件状态查询', items: ['查 M250238-P4 U2-13 当前状态', '查 M250238-P4 U2-13 供应商及交期', 'M250238-P4 U2-13 会不会延期?'] }
]
const taskKey = (task, index) => String(task.id || task.task_id || task.sourceBizId || task.source_biz_id || index)
const taskPayload = task => task?.payload && typeof task.payload === 'object' ? task.payload : {}
const taskType = task => task?.taskType || task?.task_type || task?.kind || ''
const isFinishedInboundTask = task => taskType(task) === 'production_finished_inbound_material_batch'
const isMaterialHandoffTask = task => taskType(task) === 'production_material_handoff_batch' || (!isFinishedInboundTask(task) && Array.isArray(taskPayload(task).items))
const taskTitle = task => task.title || task.payload?.title || (isFinishedInboundTask(task) ? '成品库物料流转' : '物料待办')
const taskSummary = task => task.summary || task.description || task.payload?.summary || task.payload?.subtitle || (isFinishedInboundTask(task) ? '请确认成品库物料流转' : '请打开对话查看详情')
const taskDisplayTitle = task => isMaterialHandoffTask(task) ? '物料人员待办' : taskTitle(task)
const taskDisplaySummary = task => isMaterialHandoffTask(task) ? '物料人员共享同一待办；按类别完成备料、机台切换、半成品仓库与临时库之间的周转。' : taskSummary(task)
const taskItems = task => (Array.isArray(taskPayload(task).items) ? taskPayload(task).items : []).filter(item => Number(item?.id ?? item?.task_id) > 0)
const itemField = (item, camel, snake, fallback = '') => item?.[camel] ?? item?.[snake] ?? fallback
const itemId = item => Number(itemField(item, 'id', 'task_id'))
const itemRecordType = item => itemField(item, 'sourceRecordType', 'source_record_type') || itemField(item, 'recordType', 'record_type')
const isHandledHandoffItem = item => {
  const status = String(itemField(item, 'status', 'status', '') || '').toLowerCase()
  const deleted = Number(itemField(item, 'isDeleted', 'is_deleted', 0)) === 1 || Number(itemField(item, 'materialIsDeleted', 'material_is_deleted', 0)) === 1
  const handledAt = itemField(item, 'materialHandledAt', 'material_handled_at') || itemField(item, 'handledAt', 'handled_at') || itemField(item, 'deletedAt', 'deleted_at')
  return deleted || Boolean(handledAt) || ['completed', 'done', 'handled', 'processed', 'finished', 'closed', '已处理', '已完成'].includes(status)
}
const pendingTaskItems = task => taskItems(task).filter(item => !isHandledHandoffItem(item))
const groupedSourceItems = item => Array.isArray(item?.sourceItems) ? item.sourceItems : [item]
const handoffItemIds = item => (Array.isArray(item?.ids) ? item.ids : groupedSourceItems(item).map(itemId)).map(Number).filter(Boolean)
const isRawItemClaimedByOther = item => Boolean(itemField(item, 'selectionUserId', 'selection_user_id') && !itemField(item, 'selectionOwnedByCurrentUser', 'selection_owned_by_current_user'))
const isClaimedByOther = item => groupedSourceItems(item).some(isRawItemClaimedByOther)
const isRawHandoffItemSelected = item => selectedHandoffItemIds.value.includes(itemId(item)) || Boolean(itemField(item, 'selectionOwnedByCurrentUser', 'selection_owned_by_current_user'))
const isHandoffItemSelected = item => {
  const sourceItems = groupedSourceItems(item)
  return sourceItems.length > 1 ? sourceItems.every(isRawHandoffItemSelected) : isRawHandoffItemSelected(item)
}
const allHandoffItemsSelected = task => {
  const items = pendingTaskItems(task).filter(item => !isClaimedByOther(item))
  return Boolean(items.length) && items.every(item => isHandoffItemSelected(item))
}
function setLocalHandoffSelection(ids = [], selected = false) {
  const idSet = new Set(ids.map(Number).filter(Boolean))
  if (!idSet.size) return
  todoRows.value = todoRows.value.map(task => {
    if (!isMaterialHandoffTask(task)) return task
    const payload = taskPayload(task)
    const items = Array.isArray(payload.items) ? payload.items : []
    let changed = false
    const nextItems = items.map(item => {
      const id = itemId(item)
      if (!idSet.has(id)) return item
      changed = true
      return {
        ...item,
        selectionOwnedByCurrentUser: selected,
        selection_owned_by_current_user: selected,
        selectionUserId: selected ? itemField(item, 'selectionUserId', 'selection_user_id') : null,
        selection_user_id: selected ? itemField(item, 'selectionUserId', 'selection_user_id') : null
      }
    })
    return changed ? { ...task, payload: { ...payload, items: nextItems } } : task
  })
}
const taskHistoryItems = task => (Array.isArray(taskPayload(task).history) ? taskPayload(task).history : []).filter(item => itemId(item) > 0)
const historyRows = computed(() => todoRows.value.flatMap(taskHistoryItems))
const historyHandledAt = item => itemField(item, 'materialHandledAt', 'material_handled_at') || itemField(item, 'handledAt', 'handled_at') || itemField(item, 'updatedAt', 'updated_at') || itemField(item, 'createdAt', 'created_at')
const historyDate = item => {
  const value = historyHandledAt(item)
  const match = String(value || '').replace('T', ' ').match(/(\d{4})[-/](\d{2})[-/](\d{2})/)
  return match ? `${match[1]}/${match[2]}/${match[3]}` : '时间未记录'
}
const historyGroups = computed(() => {
  const groups = new Map()
  historyRows.value.forEach(item => {
    const date = historyDate(item)
    if (!groups.has(date)) groups.set(date, [])
    groups.get(date).push(item)
  })
  return [...groups.entries()]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([date, rows]) => ({
      date,
      rows: rows.sort((left, right) => String(historyHandledAt(right)).localeCompare(String(historyHandledAt(left))))
    }))
})
const historyKey = item => `${itemId(item)}-${historyHandledAt(item)}`
const historyGroupExpanded = (date, index) => expandedHistoryDates.value[date] == null ? index === 0 : Boolean(expandedHistoryDates.value[date])
function toggleHistoryGroup(date, index) {
  expandedHistoryDates.value = {
    ...expandedHistoryDates.value,
    [date]: !historyGroupExpanded(date, index)
  }
}
const historyMold = item => itemField(item, 'moldCode', 'mold_code') || itemField(item, 'moldNo', 'mold_no') || itemField(item, 'moldName', 'mold_name') || '-'
const historyHandler = item => itemField(item, 'materialHandlerName', 'material_handler_name') || itemField(item, 'handlerName', 'handler_name') || itemField(item, 'operatorName', 'operator_name') || itemField(item, 'processedBy', 'processed_by') || '物料人员'
const historyAction = item => {
  const type = itemField(item, 'recordType', 'record_type') || itemField(item, 'sourceRecordType', 'source_record_type')
  if (type === 'machine_transfer') return '完成机台物料切换'
  if (type === 'outsource_temp_to_semi') return '完成临时库转半成品库'
  if (type === 'outsource_semi_to_temp') return '完成半成品仓库转临时库'
  if (type === 'outsource_supplier_dispatch') return '确认委外发货备料'
  return '确认班次领料'
}
const historyResult = item => {
  const type = itemField(item, 'recordType', 'record_type') || itemField(item, 'sourceRecordType', 'source_record_type')
  if (type === 'outsource_semi_to_temp') return '已转入临时库'
  return item.status === 'completed' || item.status === 'done' ? '已完成' : '已交仓储确认'
}
const historyResultClass = item => item.status === 'completed' || item.status === 'done' ? 'history-result-done' : 'history-result-confirmed'
const historyMaterialRows = item => {
  const sourceRows = groupedSourceItems(item).flatMap(source => materialLines(source))
  return sourceRows.length ? sourceRows : materialLines(item)
}
const historyMaterialSummary = item => {
  const count = historyMaterialRows(item).length
  return count ? `共 ${count} 项，点击查看` : '暂无物料明细'
}
function openHistoryMaterialDetail(item = {}) {
  const rows = historyMaterialRows(item)
  if (!rows.length) return uni.showToast({ title: '当前历史记录暂无物料明细', icon: 'none' })
  activeMaterialDetail.value = {
    ...item,
    mold: historyMold(item),
    receiveCategory: itemField(item, 'noticeBucketLabel', 'notice_bucket_label') || item.receiveCategory || '班次备料',
    materialDetailSource: 'uploaded_cost_sheet',
    materialDetailReadonly: true,
    materialRows: rows
  }
  resetMaterialDetailState()
  materialDetailPopup.value?.open()
}
const taskMaterialCount = task => {
  const items = pendingTaskItems(task)
  const count = items.reduce((total, item) => total + (Array.isArray(item?.materials || item?.material_lines) ? (item.materials || item.material_lines).length : 0), 0)
  return count || items.length || (isMaterialHandoffTask(task) ? 0 : taskPayload(task).total || taskPayload(task).total_count || 0)
}
const PREPARATION_EXCLUDED_TYPES = ['machine_transfer', 'outsource_temp_to_semi', 'outsource_semi_to_temp', 'outsource_supplier_dispatch']
const isPreparationItem = item => {
  const sourceType = itemField(item, 'sourceRecordType', 'source_record_type') || itemField(item, 'recordType', 'record_type')
  return !PREPARATION_EXCLUDED_TYPES.includes(sourceType)
}
const minTextValue = values => values.filter(Boolean).sort()[0] || ''
const maxTextValue = values => values.filter(Boolean).sort().pop() || ''
const preparationWindowKey = item => [
  itemField(item, 'noticeBucket', 'notice_bucket') || 'preparation',
  itemField(item, 'noticeWindowStart', 'notice_window_start') || itemField(item, 'scheduleStart', 'schedule_start') || 'start',
  itemField(item, 'noticeWindowEnd', 'notice_window_end') || itemField(item, 'scheduleEnd', 'schedule_end') || 'end'
].join('::')
const groupPreparationRows = task => {
  const groups = new Map()
  pendingTaskItems(task).filter(isPreparationItem).forEach(item => {
    const key = preparationWindowKey(item)
    groups.set(key, [...(groups.get(key) || []), item])
  })
  return [...groups.entries()].map(([key, items]) => {
    const materialRows = items.flatMap(materialLines)
    const moldNames = [...new Set(items.map(item => itemField(item, 'moldCode', 'mold_code') || itemField(item, 'moldName', 'mold_name') || itemField(item, 'moldNo', 'mold_no')).filter(Boolean))]
    const label = itemField(items[0], 'noticeBucketLabel', 'notice_bucket_label') || '班次领料'
    const scheduleStart = minTextValue(items.map(item => itemField(item, 'noticeWindowStart', 'notice_window_start') || itemField(item, 'scheduleStart', 'schedule_start')))
    const scheduleEnd = maxTextValue(items.map(item => itemField(item, 'noticeWindowEnd', 'notice_window_end') || itemField(item, 'scheduleEnd', 'schedule_end')))
    return {
      key,
      id: itemId(items[0]),
      ids: items.map(itemId).filter(Boolean),
      sourceItems: items,
      category: '备料',
      label,
      receiveCategory: label,
      mold: moldNames.join('、') || '-',
      due: formatTaskTime(minTextValue(items.map(item => itemField(item, 'dueTime', 'due_time')))),
      schedule: scheduleStart && scheduleEnd ? `${formatTaskTime(scheduleStart)} ~ ${formatTaskTime(scheduleEnd)}` : '-',
      materialRows,
      materialSummary: materialRows.length ? `共 ${materialRows.length} 项，点击查看` : '暂无物料明细',
      state: `${moldNames.length || items.length} 个模具`,
      priority: Math.min(...items.map(item => Number(itemField(item, 'priorityRank', 'priority_rank') || item.priority || 99)))
    }
  }).sort((left, right) => {
    const leftItem = left.sourceItems[0] || {}
    const rightItem = right.sourceItems[0] || {}
    const order = ['day_shift_current', 'night_shift', 'next_day_shift']
    const leftOrder = order.indexOf(itemField(leftItem, 'noticeBucket', 'notice_bucket'))
    const rightOrder = order.indexOf(itemField(rightItem, 'noticeBucket', 'notice_bucket'))
    return (leftOrder < 0 ? 99 : leftOrder) - (rightOrder < 0 ? 99 : rightOrder) || String(left.schedule).localeCompare(String(right.schedule))
  })
}
const taskCategoryCount = (task, category) => {
  if (category === 'preparation') return taskPreparationCount(task)
  const recordTypeMap = {
    machine_transfer: 'machine_transfer',
    semi_finished_transfer: 'outsource_temp_to_semi',
    semi_finished_to_temp: 'outsource_semi_to_temp'
  }
  const recordType = recordTypeMap[category]
  if (!recordType) return 0
  return pendingTaskItems(task).filter(item => {
    return itemRecordType(item) === recordType
  }).length
}
const taskPreparationCount = task => preparationItems(task).length
const taskFinishedInboundItems = task => Array.isArray(taskPayload(task).finishedInboundItems || taskPayload(task).finished_inbound_items) ? (taskPayload(task).finishedInboundItems || taskPayload(task).finished_inbound_items) : []
const taskFinishedInboundCount = task => taskFinishedInboundItems(task).length
const finishedInboundProjectValue = item => itemField(item, 'projectNo', 'project_no') || '未归属项目'
const finishedInboundMoldValue = item => itemField(item, 'moldNo', 'mold_no') || itemField(item, 'moldCode', 'mold_code') || '未归属模具'
const finishedInboundGroups = task => {
  const projects = new Map()
  taskFinishedInboundItems(task).forEach(item => {
    const projectNo = finishedInboundProjectValue(item)
    const projectKey = `${handoffTaskExpandKey(task)}::finished-inbound::project::${projectNo}`
    if (!projects.has(projectKey)) projects.set(projectKey, { key: projectKey, projectNo, items: [], molds: new Map() })
    const project = projects.get(projectKey)
    project.items.push(item)
    const moldNo = finishedInboundMoldValue(item)
    const moldKey = `${projectKey}::mold::${moldNo}`
    if (!project.molds.has(moldKey)) project.molds.set(moldKey, { key: moldKey, moldNo, items: [] })
    project.molds.get(moldKey).items.push(item)
  })
  return [...projects.values()].map(project => ({ ...project, molds: [...project.molds.values()] }))
}
const finishedInboundSwitchKey = task => `${handoffTaskExpandKey(task)}::finished-inbound::switch`
const finishedInboundSelection = task => {
  const projects = finishedInboundGroups(task)
  const saved = finishedInboundSwitches.value[finishedInboundSwitchKey(task)] || {}
  const projectNo = projects.some(project => project.projectNo === saved.projectNo) ? saved.projectNo : ''
  const molds = projects.filter(project => !projectNo || project.projectNo === projectNo).flatMap(project => project.molds.map(mold => ({ ...mold, projectNo: project.projectNo })))
  const moldNo = molds.some(mold => mold.moldNo === saved.moldNo) ? saved.moldNo : ''
  return { projectNo, moldNo }
}
const finishedInboundMoldOptions = task => {
  const selection = finishedInboundSelection(task)
  return finishedInboundGroups(task)
    .filter(project => !selection.projectNo || project.projectNo === selection.projectNo)
    .flatMap(project => project.molds.map(mold => ({ ...mold, projectNo: project.projectNo, projectKey: project.key })))
}
const finishedInboundVisibleGroups = task => {
  const selection = finishedInboundSelection(task)
  return finishedInboundGroups(task)
    .filter(project => !selection.projectNo || project.projectNo === selection.projectNo)
    .map(project => {
      const molds = project.molds.filter(mold => !selection.moldNo || mold.moldNo === selection.moldNo)
      return { ...project, molds, items: molds.flatMap(mold => mold.items) }
    })
    .filter(project => project.molds.length)
}
const finishedInboundExpandKey = (task, key) => `${handoffTaskExpandKey(task)}::${key}`
const finishedInboundProjectExpanded = (task, key, index) => expandedFinishedInboundProjects.value[finishedInboundExpandKey(task, key)] == null ? index === 0 : Boolean(expandedFinishedInboundProjects.value[finishedInboundExpandKey(task, key)])
const finishedInboundMoldExpanded = (task, key, index) => expandedFinishedInboundMolds.value[finishedInboundExpandKey(task, key)] == null ? index === 0 : Boolean(expandedFinishedInboundMolds.value[finishedInboundExpandKey(task, key)])
const isFinishedInboundItemSelected = item => selectedFinishedInboundIds.value.includes(itemId(item))
const isFinishedInboundGroupSelected = group => Boolean(group?.items?.length) && group.items.every(isFinishedInboundItemSelected)
const finishedInboundItemView = item => ({
  part: itemField(item, 'partNo', 'part_no') || itemField(item, 'partName', 'part_name') || '-',
  orderNo: itemField(item, 'sourceOrderNo', 'source_order_no') || itemField(item, 'workOrderNo', 'work_order_no') || '-',
  quantity: `${itemField(item, 'quantity', 'quantity', itemField(item, 'inboundQuantity', 'inbound_quantity', 0))}${itemField(item, 'unit', 'unit') || ''}`,
  completedOperation: itemField(item, 'completedOperationText', 'completed_operation_text') || '-',
  createdAt: formatTaskTime(itemField(item, 'createdAt', 'created_at'))
})
const taskMoldCount = rows => new Set(rows.map(item => itemField(item, 'moldCode', 'mold_code') || itemField(item, 'moldName', 'mold_name') || itemField(item, 'moldNo', 'mold_no') || `task-${itemId(item)}`)).size
const taskPreparationWindowCount = task => {
  return groupPreparationRows(task).length
}
const preparationItems = task => pendingTaskItems(task).filter(isPreparationItem)
const preparationProjectValue = item => itemField(item, 'projectNo', 'project_no') || itemField(item, 'projectCode', 'project_code') || itemField(item, 'projectName', 'project_name') || '未归属项目'
const preparationMoldValue = item => itemField(item, 'moldCode', 'mold_code') || itemField(item, 'moldName', 'mold_name') || itemField(item, 'moldNo', 'mold_no') || '未归属模具'
const machineTransferItems = task => pendingTaskItems(task).filter(item => (itemField(item, 'sourceRecordType', 'source_record_type') || itemField(item, 'recordType', 'record_type')) === 'machine_transfer')
const OUTSOURCE_TRANSFER_RECORD_TYPES = {
  semi_finished_transfer: 'outsource_temp_to_semi',
  semi_finished_to_temp: 'outsource_semi_to_temp'
}
const OUTSOURCE_TRANSFER_DETAIL_LABELS = {
  semi_finished_transfer: '委外半成品周转',
  semi_finished_to_temp: '合格半成品转临时库'
}
const isOutsourceTransferCategory = categoryKey => Boolean(OUTSOURCE_TRANSFER_RECORD_TYPES[categoryKey])
const outsourceTransferRecordType = categoryKey => OUTSOURCE_TRANSFER_RECORD_TYPES[categoryKey] || OUTSOURCE_TRANSFER_RECORD_TYPES.semi_finished_transfer
const outsourceTransferItems = (task, categoryKey = 'semi_finished_transfer') => {
  const recordType = outsourceTransferRecordType(categoryKey)
  return pendingTaskItems(task).filter(item => itemRecordType(item) === recordType)
}
const outsourceTransferDetailLabel = categoryKey => OUTSOURCE_TRANSFER_DETAIL_LABELS[categoryKey] || OUTSOURCE_TRANSFER_DETAIL_LABELS.semi_finished_transfer
const outsourceTransferEmptyText = () => '当前暂无该类委外工序数据'
const outsourceTransferProjectNo = item => itemField(item, 'projectNo', 'project_no') || itemField(item, 'projectCode', 'project_code') || ''
const outsourceTransferProjectName = item => itemField(item, 'projectName', 'project_name') || ''
const outsourceTransferAddUnique = (values, value) => {
  const text = String(value ?? '').trim()
  if (text && !values.includes(text)) values.push(text)
}
const outsourceTransferProcessLabel = item => String(
  itemField(item, 'requiredProcess', 'required_process')
  || itemField(item, 'processType', 'process_type')
  || itemField(item, 'operationName', 'operation_name')
  || itemField(item, 'nextOperation', 'next_operation')
  || materialLines(item)[0]?.specification
  || '未标注工艺'
).trim() || '未标注工艺'
const taskOutsourceTransferProgress = task => {
  const rows = taskPayload(task).outsourceProcessProgress || taskPayload(task).outsource_process_progress || []
  return Array.isArray(rows) ? rows : []
}
const outsourceTransferProcessGroups = (task, categoryKey = 'semi_finished_transfer') => {
  const groups = new Map()
  const recordType = outsourceTransferRecordType(categoryKey)
  const add = (item, completed) => {
    const type = itemRecordType(item)
    if (type !== recordType) return
    const label = outsourceTransferProcessLabel(item)
    const projectNo = outsourceTransferProjectNo(item)
    const projectIdentity = String(itemField(item, 'entrustProjectId', 'entrust_project_id') || projectNo || '未关联项目').trim()
    const orderIdentity = String(itemField(item, 'entrustOrderId', 'entrust_order_id') || (projectIdentity !== '未关联项目' ? 'project-batch' : itemField(item, 'outsourceOrderNo', 'outsource_order_no')) || '未关联委外单').trim()
    const key = `${recordType}::project::${projectIdentity}::order::${orderIdentity}::process::${label}`
    if (!groups.has(key)) groups.set(key, { key, label, pending: [], completed: [], projectNos: [], projectNames: [], outsourceOrderNos: [], entrustProjectIds: [], entrustOrderIds: [], details: [] })
    const group = groups.get(key)
    outsourceTransferAddUnique(group.projectNos, projectNo)
    outsourceTransferAddUnique(group.projectNames, outsourceTransferProjectName(item))
    outsourceTransferAddUnique(group.outsourceOrderNos, itemField(item, 'outsourceOrderNo', 'outsource_order_no'))
    outsourceTransferAddUnique(group.entrustProjectIds, itemField(item, 'entrustProjectId', 'entrust_project_id'))
    outsourceTransferAddUnique(group.entrustOrderIds, itemField(item, 'entrustOrderId', 'entrust_order_id'))
    const target = completed ? group.completed : group.pending
    const identity = String(itemField(item, 'operationReference', 'operation_reference') || itemField(item, 'outsourceOrderNo', 'outsource_order_no') || itemField(item, 'batchActionId', 'batch_action_id') || itemId(item))
    if (!target.some(row => String(itemField(row, 'operationReference', 'operation_reference') || itemField(row, 'outsourceOrderNo', 'outsource_order_no') || itemField(row, 'batchActionId', 'batch_action_id') || itemId(row)) === identity)) target.push(item)
  }
  outsourceTransferItems(task, categoryKey).forEach(item => add(item, false))
  taskHistoryItems(task).forEach(item => add(item, true))
  const progressRows = taskOutsourceTransferProgress(task)
  return [...groups.values()].map(group => {
    const candidates = progressRows.filter(row => String(itemField(row, 'recordType', 'record_type')) === recordType && String(itemField(row, 'requiredProcess', 'required_process')) === group.label)
    const matchingCandidates = candidates.filter(row => {
      const progressProject = String(itemField(row, 'projectNo', 'project_no') || '').trim()
      const projectMatches = !progressProject || !group.projectNos.length || group.projectNos.includes(progressProject)
      const orderNos = itemField(row, 'outsourceOrderNos', 'outsource_order_nos', [])
      const normalizedOrderNos = Array.isArray(orderNos) ? orderNos.map(value => String(value).trim()).filter(Boolean) : []
      const orderMatches = !normalizedOrderNos.length || !group.outsourceOrderNos.length || normalizedOrderNos.some(value => group.outsourceOrderNos.includes(value))
      return projectMatches && orderMatches
    })
    const progressCandidates = matchingCandidates.length ? matchingCandidates : candidates
    const detailMap = new Map()
    progressCandidates.forEach(row => {
      const details = itemField(row, 'details', 'details', [])
      if (!Array.isArray(details)) return
      details.forEach(detail => {
        const detailKey = itemField(detail, 'lineId', 'line_id') || [itemField(detail, 'moldNo', 'mold_no'), itemField(detail, 'partNo', 'part_no'), itemField(detail, 'requiredProcess', 'required_process'), itemField(detail, 'quantity', 'quantity')].map(value => String(value || '').trim().toUpperCase()).join('|')
        const existing = detailMap.get(detailKey)
        if (!existing || itemField(detail, 'status', 'status') === '已完成') detailMap.set(detailKey, detail)
      })
    })
    const details = [...detailMap.values()]
    const first = progressCandidates[0]
    const authoritative = first ? {
      ...first,
      details,
      totalCount: details.length || itemField(first, 'totalCount', 'total_count', 0),
      completedCount: details.length ? details.filter(detail => itemField(detail, 'status', 'status') === '已完成').length : itemField(first, 'completedCount', 'completed_count', 0),
      pendingCount: details.length ? details.filter(detail => itemField(detail, 'status', 'status') !== '已完成').length : itemField(first, 'pendingCount', 'pending_count', 0)
    } : undefined
    return { ...group, authoritative, details: details.length ? details : (Array.isArray(authoritative?.details) ? authoritative.details : []) }
  }).sort((left, right) => left.label.localeCompare(right.label) || left.key.localeCompare(right.key))
}
const outsourceTransferProgress = group => {
  const localCompleted = group.completed.length
  const localTotal = group.pending.length + localCompleted
  const authoritativeTotal = Number(itemField(group.authoritative, 'totalCount', 'total_count', 0)) || 0
  const useAuthoritative = authoritativeTotal > 0
  const completed = useAuthoritative ? Number(itemField(group.authoritative, 'completedCount', 'completed_count', 0)) || 0 : localCompleted
  const total = useAuthoritative ? authoritativeTotal : localTotal
  const pending = useAuthoritative ? Number(itemField(group.authoritative, 'pendingCount', 'pending_count', Math.max(total - completed, 0))) || 0 : group.pending.length
  return { completed, total, pending, percent: total > 0 ? Math.min(100, Math.round(completed * 100 / total)) : 0 }
}
const outsourceTransferProgressText = group => {
  const progress = outsourceTransferProgress(group)
  return `${progress.completed}/${progress.total} 已完成，${progress.pending} 条未完成`
}
const outsourceTransferProgressPercent = group => outsourceTransferProgress(group).percent
const outsourceTransferProjectTitle = group => {
  const projectLabel = group.projectNos.join('、') || group.entrustProjectIds.map(id => `#${id}`).join('、') || '未关联委外项目'
  const projectName = group.projectNames.join('、')
  return projectLabel === '未关联委外项目' ? projectLabel : `委外项目 ${projectLabel}${projectName ? ` / ${projectName}` : ''}`
}
const outsourceTransferMetaText = group => {
  const orderLabel = group.outsourceOrderNos.length ? `委外单 ${group.outsourceOrderNos.join('、')}` : (group.entrustOrderIds.length ? `委外工单 #${group.entrustOrderIds.join('、')}` : '')
  return [orderLabel, `工序委外：${group.label}`, outsourceTransferProgressText(group)].filter(Boolean).join(' · ')
}
const outsourceTransferPartValue = item => {
  const material = materialLines(item).find(row => itemField(row, 'partNo', 'part_no') || itemField(row, 'partName', 'part_name')) || {}
  const partNo = itemField(item, 'partNo', 'part_no') || itemField(material, 'partNo', 'part_no')
  const partName = itemField(item, 'partName', 'part_name') || itemField(material, 'partName', 'part_name')
  return partNo && partName && partNo !== partName ? `${partNo} / ${partName}` : (partNo || partName || '未归属零件')
}
const outsourceTransferPartGroupsForItems = (task, items, parentKey) => {
  const parts = new Map()
  items.forEach(item => {
    const moldNo = preparationMoldValue(item)
    const label = outsourceTransferPartValue(item)
    const key = `${handoffTaskExpandKey(task)}::${parentKey}::mold::${moldNo}::part::${label}`
    if (!parts.has(key)) parts.set(key, { key, moldNo, label, items: [] })
    parts.get(key).items.push(item)
  })
  return [...parts.values()]
}
const outsourceTransferItemView = item => {
  const start = itemField(item, 'scheduleStart', 'schedule_start')
  const end = itemField(item, 'scheduleEnd', 'schedule_end')
  return {
    priority: itemField(item, 'priorityRank', 'priority_rank') || item.priority || '-',
    mold: preparationMoldValue(item),
    due: formatTaskTime(itemField(item, 'dueTime', 'due_time')),
    schedule: start && end ? `${formatTaskTime(start)} ~ ${formatTaskTime(end)}` : '-',
    outsourceOrder: itemField(item, 'outsourceOrderNo', 'outsource_order_no')
      || itemField(item, 'sourceOutsourceOrderNo', 'source_outsource_order_no')
      || (itemField(item, 'entrustOrderId', 'entrust_order_id') ? `#${itemField(item, 'entrustOrderId', 'entrust_order_id')}` : '')
      || '未绑定委外单',
    nextOperation: itemField(item, 'nextOperation', 'next_operation') || '无（末道工序）',
    materialSummary: materialSummaryText(item)
  }
}
const machineTransferProjectGroups = task => {
  const projects = new Map()
  machineTransferItems(task).forEach(item => {
    const projectNo = preparationProjectValue(item)
    const projectKey = `${handoffTaskExpandKey(task)}::machine-transfer::project::${projectNo}`
    if (!projects.has(projectKey)) projects.set(projectKey, { key: projectKey, projectNo, items: [], molds: new Map() })
    const project = projects.get(projectKey)
    project.items.push(item)
    const moldNo = preparationMoldValue(item)
    const moldKey = `${projectKey}::mold::${moldNo}`
    if (!project.molds.has(moldKey)) project.molds.set(moldKey, { key: moldKey, moldNo, items: [] })
    project.molds.get(moldKey).items.push(item)
  })
  return [...projects.values()].map(project => ({ ...project, molds: [...project.molds.values()] }))
}
const machineTransferSwitchKey = task => `${handoffTaskExpandKey(task)}::machine-transfer::switch`
const machineTransferSwitchValue = task => machineTransferSwitches.value[machineTransferSwitchKey(task)] || {}
const machineTransferMoldOptionsForProjects = (projects, projectNo = '') => projects
  .filter(project => !projectNo || project.projectNo === projectNo)
  .flatMap(project => project.molds.map(mold => ({ ...mold, projectKey: project.key, projectNo: project.projectNo })))
const machineTransferSelection = task => {
  const projects = machineTransferProjectGroups(task)
  const saved = machineTransferSwitchValue(task)
  const projectNo = projects.some(project => project.projectNo === saved.projectNo) ? saved.projectNo : ''
  const molds = machineTransferMoldOptionsForProjects(projects, projectNo)
  const moldNo = molds.some(mold => mold.moldNo === saved.moldNo) ? saved.moldNo : ''
  return { projectNo, moldNo }
}
const machineTransferMoldOptions = task => {
  const projects = machineTransferProjectGroups(task)
  return machineTransferMoldOptionsForProjects(projects, machineTransferSelection(task).projectNo)
}
const machineTransferVisibleProjectGroups = task => {
  const selection = machineTransferSelection(task)
  return machineTransferProjectGroups(task)
    .filter(project => !selection.projectNo || project.projectNo === selection.projectNo)
    .map(project => {
      const molds = project.molds.filter(mold => !selection.moldNo || mold.moldNo === selection.moldNo)
      return { ...project, molds, items: molds.flatMap(mold => mold.items) }
    })
    .filter(project => project.molds.length)
}
const machineTransferVisibleItems = task => machineTransferVisibleProjectGroups(task).flatMap(project => project.items)
const machineTransferPartValue = item => {
  const transfer = item?.machineTransfer || item?.machine_transfer || {}
  const material = materialLines(item).find(row => itemField(row, 'partNo', 'part_no') || itemField(row, 'partName', 'part_name')) || {}
  const partNo = itemField(item, 'partNo', 'part_no') || itemField(transfer, 'partNo', 'part_no') || itemField(material, 'partNo', 'part_no')
  const partName = itemField(item, 'partName', 'part_name') || itemField(transfer, 'partName', 'part_name') || itemField(material, 'partName', 'part_name')
  return [partNo, partName].filter(Boolean).join(' / ') || `待确认零件 ${itemId(item) || '-'}`
}
const machineTransferPartGroupsForItems = (task, items, parentKey = 'machine-transfer') => {
  const parts = new Map()
  items.forEach(item => {
    const label = machineTransferPartValue(item)
    const key = `${handoffTaskExpandKey(task)}::${parentKey}::part::${label}`
    if (!parts.has(key)) parts.set(key, { key, label, items: [] })
    parts.get(key).items.push(item)
  })
  return [...parts.values()]
}
const machineTransferItemView = item => {
  const transfer = item?.machineTransfer || item?.machine_transfer || {}
  const previousDevice = itemField(transfer, 'previousDevice', 'previous_device') || itemField(item, 'previousDevice', 'previous_device') || '-'
  const nextDevice = itemField(transfer, 'nextDevice', 'next_device') || itemField(item, 'nextDevice', 'next_device') || '-'
  const start = itemField(item, 'scheduleStart', 'schedule_start')
  const end = itemField(item, 'scheduleEnd', 'schedule_end')
  return {
    priority: itemField(item, 'priorityRank', 'priority_rank') || item.priority || '-',
    mold: preparationMoldValue(item),
    due: formatTaskTime(itemField(item, 'dueTime', 'due_time')),
    schedule: start && end ? `${formatTaskTime(start)} ~ ${formatTaskTime(end)}` : '-',
    transferDetail: `${previousDevice} → ${nextDevice}`,
    materialSummary: materialSummaryText(item)
  }
}
const preparationShiftLabel = item => {
  const explicit = itemField(item, 'shiftLabel', 'shift_label')
  if (explicit) return explicit
  const bucket = itemField(item, 'noticeBucket', 'notice_bucket')
  if (bucket === 'night_shift') return '夜班班次领料'
  if (bucket === 'day_shift_current' || bucket === 'next_day_shift') return '白班班次领料'
  return itemField(item, 'noticeBucketLabel', 'notice_bucket_label') || '班次领料'
}
const preparationWindowGroups = task => {
  const groups = new Map()
  preparationItems(task).forEach(item => {
    const key = preparationWindowKey(item)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  })
  return [...groups.entries()].map(([key, records]) => ({
    key: `${handoffTaskExpandKey(task)}::shift::${key}`,
    label: preparationShiftLabel(records[0]),
    urgent: records.some(item => Boolean(itemField(item, 'isUrgent', 'is_urgent')) || Number(itemField(item, 'noticePriority', 'notice_priority')) === 1),
    records,
    moldCount: new Set(records.map(preparationMoldValue)).size,
    projectCount: new Set(records.map(preparationProjectValue)).size,
    scheduleStart: minTextValue(records.map(item => itemField(item, 'noticeWindowStart', 'notice_window_start') || itemField(item, 'scheduleStart', 'schedule_start'))),
    scheduleEnd: maxTextValue(records.map(item => itemField(item, 'noticeWindowEnd', 'notice_window_end') || itemField(item, 'scheduleEnd', 'schedule_end')))
  })).sort((left, right) => {
    const order = ['day_shift_current', 'night_shift', 'next_day_shift']
    const leftBucket = itemField(left.records[0], 'noticeBucket', 'notice_bucket')
    const rightBucket = itemField(right.records[0], 'noticeBucket', 'notice_bucket')
    return (order.indexOf(leftBucket) < 0 ? 99 : order.indexOf(leftBucket)) - (order.indexOf(rightBucket) < 0 ? 99 : order.indexOf(rightBucket))
  })
}
const preparationProjectGroupsForItems = (task, items, parentKey = 'preparation') => {
  const projects = new Map()
  items.forEach(item => {
    const projectNo = preparationProjectValue(item)
    const projectKey = `${handoffTaskExpandKey(task)}::${parentKey}::project::${projectNo}`
    if (!projects.has(projectKey)) projects.set(projectKey, { key: projectKey, projectNo, items: [], molds: new Map() })
    const project = projects.get(projectKey)
    project.items.push(item)
    const moldNo = preparationMoldValue(item)
    const moldKey = `${projectKey}::mold::${moldNo}`
    if (!project.molds.has(moldKey)) project.molds.set(moldKey, { key: moldKey, moldNo, items: [] })
    project.molds.get(moldKey).items.push(item)
  })
  return [...projects.values()].map(project => ({ ...project, molds: [...project.molds.values()] }))
}
const preparationProjectGroups = task => preparationProjectGroupsForItems(task, preparationItems(task), 'preparation')
const preparationPartValue = item => {
  const material = materialLines(item).find(line => itemField(line, 'partNo', 'part_no') || itemField(line, 'partName', 'part_name')) || {}
  const partNo = itemField(item, 'partNo', 'part_no') || itemField(material, 'partNo', 'part_no')
  const partName = itemField(item, 'partName', 'part_name') || itemField(material, 'partName', 'part_name')
  return [partNo, partName].filter(Boolean).join(' / ') || itemField(item, 'materialName', 'material_name') || `待确认记录 ${itemId(item) || '-'}`
}
const preparationPartGroupsForItems = (task, items, parentKey = 'preparation') => {
  const parts = new Map()
  items.forEach(item => {
    const label = preparationPartValue(item)
    const key = `${handoffTaskExpandKey(task)}::${parentKey}::part::${label}`
    if (!parts.has(key)) parts.set(key, { key, label, items: [] })
    parts.get(key).items.push(item)
  })
  return [...parts.values()]
}
const preparationGroupItems = group => group?.items || group?.records || []
const selectedPreparationCount = task => preparationItems(task).filter(isHandoffItemSelected).length
const allPreparationItemsSelected = task => {
  const items = preparationItems(task).filter(item => !isClaimedByOther(item))
  return Boolean(items.length) && items.every(isHandoffItemSelected)
}
const selectedMachineTransferCount = task => machineTransferVisibleItems(task).filter(isHandoffItemSelected).length
const allMachineTransferItemsSelected = task => {
  const items = machineTransferVisibleItems(task).filter(item => !isClaimedByOther(item))
  return Boolean(items.length) && items.every(isHandoffItemSelected)
}
const selectedOutsourceTransferCount = (task, categoryKey = 'semi_finished_transfer') => outsourceTransferItems(task, categoryKey).filter(isHandoffItemSelected).length
const allOutsourceTransferItemsSelected = (task, categoryKey = 'semi_finished_transfer') => {
  const items = outsourceTransferItems(task, categoryKey).filter(item => !isClaimedByOther(item))
  return Boolean(items.length) && items.every(isHandoffItemSelected)
}
const isOutsourceTransferGroupSelected = group => {
  const items = (group?.pending || []).filter(item => !isClaimedByOther(item))
  return Boolean(items.length) && items.every(isHandoffItemSelected)
}
const preparationGroupSelectedItems = group => preparationGroupItems(group).filter(item => !isClaimedByOther(item))
const isPreparationGroupSelected = group => {
  const items = preparationGroupSelectedItems(group)
  return Boolean(items.length) && items.every(isHandoffItemSelected)
}
const preparationExpandKey = (task, key) => `${handoffTaskExpandKey(task)}::${key}`
const preparationProjectExpanded = (task, key, index) => expandedPreparationProjects.value[preparationExpandKey(task, key)] == null ? index === 0 : Boolean(expandedPreparationProjects.value[preparationExpandKey(task, key)])
const preparationMoldExpanded = (task, key, index) => expandedPreparationMolds.value[preparationExpandKey(task, key)] == null ? index === 0 : Boolean(expandedPreparationMolds.value[preparationExpandKey(task, key)])
const preparationPartExpanded = (task, key, index) => expandedPreparationParts.value[preparationExpandKey(task, key)] == null ? index === 0 : Boolean(expandedPreparationParts.value[preparationExpandKey(task, key)])
const preparationShiftExpandKey = (task, key) => `${handoffTaskExpandKey(task)}::shift::${key}`
const preparationShiftExpanded = (task, key, index) => expandedPreparationProjects.value[preparationShiftExpandKey(task, key)] == null ? index === 0 : Boolean(expandedPreparationProjects.value[preparationShiftExpandKey(task, key)])
function togglePreparationShift(task, key) {
  const expandKey = preparationShiftExpandKey(task, key)
  expandedPreparationProjects.value = { ...expandedPreparationProjects.value, [expandKey]: !preparationShiftExpanded(task, key, 0) }
}
function togglePreparationProject(task, key, index) {
  const expandKey = preparationExpandKey(task, key)
  const current = preparationProjectExpanded(task, key, index)
  expandedPreparationProjects.value = { ...expandedPreparationProjects.value, [expandKey]: !current }
}
function togglePreparationMold(task, key, index) {
  const expandKey = preparationExpandKey(task, key)
  const current = preparationMoldExpanded(task, key, index)
  expandedPreparationMolds.value = { ...expandedPreparationMolds.value, [expandKey]: !current }
}
function togglePreparationPart(task, key, index) {
  const expandKey = preparationExpandKey(task, key)
  const current = preparationPartExpanded(task, key, index)
  expandedPreparationParts.value = { ...expandedPreparationParts.value, [expandKey]: !current }
}
function switchMachineTransferProject(task, project = null) {
  const key = machineTransferSwitchKey(task)
  machineTransferSwitches.value = {
    ...machineTransferSwitches.value,
    [key]: { projectNo: project?.projectNo || '', moldNo: '' }
  }
  if (project) {
    const expandKey = preparationExpandKey(task, project.key)
    expandedPreparationProjects.value = { ...expandedPreparationProjects.value, [expandKey]: true }
  }
}
function switchMachineTransferMold(task, mold = null) {
  const key = machineTransferSwitchKey(task)
  const selection = machineTransferSelection(task)
  machineTransferSwitches.value = {
    ...machineTransferSwitches.value,
    [key]: { projectNo: mold?.projectNo || selection.projectNo || '', moldNo: mold?.moldNo || '' }
  }
  if (mold) {
    expandedPreparationProjects.value = { ...expandedPreparationProjects.value, [preparationExpandKey(task, mold.projectKey)]: true }
    expandedPreparationMolds.value = { ...expandedPreparationMolds.value, [preparationExpandKey(task, mold.key)]: true }
  }
}
async function toggleMachineTransferItems(task) {
  const items = machineTransferVisibleItems(task).filter(item => !isClaimedByOther(item))
  await updateHandoffItemSelection(items, !allMachineTransferItemsSelected(task))
}
function toggleFinishedInboundProject(task, key, index) {
  const expandKey = finishedInboundExpandKey(task, key)
  expandedFinishedInboundProjects.value = { ...expandedFinishedInboundProjects.value, [expandKey]: !finishedInboundProjectExpanded(task, key, index) }
}
function toggleFinishedInboundMold(task, key, index) {
  const expandKey = finishedInboundExpandKey(task, key)
  expandedFinishedInboundMolds.value = { ...expandedFinishedInboundMolds.value, [expandKey]: !finishedInboundMoldExpanded(task, key, index) }
}
function switchFinishedInboundProject(task, project = null) {
  finishedInboundSwitches.value = {
    ...finishedInboundSwitches.value,
    [finishedInboundSwitchKey(task)]: { projectNo: project?.projectNo || '', moldNo: '' }
  }
  if (project) expandedFinishedInboundProjects.value = { ...expandedFinishedInboundProjects.value, [finishedInboundExpandKey(task, project.key)]: true }
}
function switchFinishedInboundMold(task, mold = null) {
  const selection = finishedInboundSelection(task)
  finishedInboundSwitches.value = {
    ...finishedInboundSwitches.value,
    [finishedInboundSwitchKey(task)]: { projectNo: mold?.projectNo || selection.projectNo || '', moldNo: mold?.moldNo || '' }
  }
  if (mold) {
    expandedFinishedInboundProjects.value = { ...expandedFinishedInboundProjects.value, [finishedInboundExpandKey(task, mold.projectKey)]: true }
    expandedFinishedInboundMolds.value = { ...expandedFinishedInboundMolds.value, [finishedInboundExpandKey(task, mold.key)]: true }
  }
}
function setFinishedInboundItemsSelected(items, selected) {
  const ids = [...new Set((items || []).map(itemId).filter(Boolean))]
  if (!ids.length) return
  selectedFinishedInboundIds.value = selected
    ? [...new Set([...selectedFinishedInboundIds.value, ...ids])]
    : selectedFinishedInboundIds.value.filter(id => !ids.includes(id))
}
function toggleFinishedInboundItem(item) {
  if (submitting.value) return
  setFinishedInboundItemsSelected([item], !isFinishedInboundItemSelected(item))
}
function toggleFinishedInboundGroup(group) {
  if (submitting.value) return
  setFinishedInboundItemsSelected(group?.items, !isFinishedInboundGroupSelected(group))
}
const outsourceTransferExpandKey = (task, key) => `${handoffTaskExpandKey(task)}::${key}`
const outsourceTransferProcessExpanded = (task, key, index) => expandedOutsourceTransferProcesses.value[outsourceTransferExpandKey(task, key)] == null ? index === 0 : Boolean(expandedOutsourceTransferProcesses.value[outsourceTransferExpandKey(task, key)])
const outsourceTransferSectionExpanded = (task, key, index) => expandedOutsourceTransferSections.value[outsourceTransferExpandKey(task, key)] == null ? index === 0 : Boolean(expandedOutsourceTransferSections.value[outsourceTransferExpandKey(task, key)])
function toggleOutsourceTransferProcess(task, key, index) {
  const expandKey = outsourceTransferExpandKey(task, key)
  expandedOutsourceTransferProcesses.value = { ...expandedOutsourceTransferProcesses.value, [expandKey]: !outsourceTransferProcessExpanded(task, key, index) }
}
function toggleOutsourceTransferSection(task, key, index = 0) {
  const expandKey = outsourceTransferExpandKey(task, key)
  const current = outsourceTransferSectionExpanded(task, key, index)
  expandedOutsourceTransferSections.value = { ...expandedOutsourceTransferSections.value, [expandKey]: !current }
}
async function toggleOutsourceTransferItems(task, categoryKey = 'semi_finished_transfer') {
  const items = outsourceTransferItems(task, categoryKey).filter(item => !isClaimedByOther(item))
  await updateHandoffItemSelection(items, !allOutsourceTransferItemsSelected(task, categoryKey))
}
const handoffCategoryRows = task => {
  const preparationRows = pendingTaskItems(task).filter(isPreparationItem)
  const finishedRows = taskFinishedInboundItems(task)
  const finishedProjects = new Set(finishedRows.map(item => itemField(item, 'projectNo', 'project_no') || itemField(item, 'projectCode', 'project_code') || itemField(item, 'projectName', 'project_name') || `item-${itemId(item)}`))
  const preparationProjects = preparationProjectGroups(task)
  const preparationMolds = new Set(preparationRows.map(preparationMoldValue))
  const machineTransferProjects = machineTransferProjectGroups(task)
  const machineTransferMolds = new Set(machineTransferItems(task).map(preparationMoldValue))
  return [
    { key: 'preparation', label: '备料', summary: `${preparationProjects.length} 个项目，${preparationMolds.size} 个模具，${preparationRows.length} 项待办` },
    { key: 'machine_transfer', label: '机台物料切换', summary: `${machineTransferProjects.length} 个项目，${machineTransferMolds.size} 个模具，${taskCategoryCount(task, 'machine_transfer')} 项待办` },
    { key: 'semi_finished_transfer', label: '临时库转入半成品库', summary: `${outsourceTransferProcessGroups(task, 'semi_finished_transfer').length} 个委外项目工序，${taskCategoryCount(task, 'semi_finished_transfer')} 项未完成` },
    { key: 'semi_finished_to_temp', label: '半成品仓库转入临时库', summary: `${outsourceTransferProcessGroups(task, 'semi_finished_to_temp').length} 个委外项目工序，${taskCategoryCount(task, 'semi_finished_to_temp')} 项未完成` },
    { key: 'finished_inbound', label: '成品入库', summary: `${finishedRows.length} 项待办，${finishedProjects.size} 个项目` }
  ]
}
const handoffTaskExpandKey = task => String(task.id || task.task_id || task.sourceBizId || task.source_biz_id || taskType(task) || 'material-handoff')
const handoffCategoryExpandKey = (task, categoryKey) => `${handoffTaskExpandKey(task)}::${categoryKey}`
const handoffCategoryExpanded = (task, categoryKey) => Boolean(expandedHandoffCategories.value[handoffCategoryExpandKey(task, categoryKey)])
function toggleHandoffCategory(task, categoryKey) {
  const key = handoffCategoryExpandKey(task, categoryKey)
  expandedHandoffCategories.value = {
    ...expandedHandoffCategories.value,
    [key]: !expandedHandoffCategories.value[key]
  }
}
const handoffCategoryItems = (task, categoryKey) => {
  if (categoryKey === 'preparation') return preparationItems(task)
  if (isOutsourceTransferCategory(categoryKey)) return outsourceTransferItems(task, categoryKey)
  if (categoryKey === 'finished_inbound') {
    return taskFinishedInboundItems(task).map(item => ({
      category: itemField(item, 'inboundTypeLabel', 'inbound_type_label') || '成品入库',
      label: [itemField(item, 'partNo', 'part_no'), itemField(item, 'partName', 'part_name'), itemField(item, 'materialName', 'material_name')].filter(Boolean).join(' · ') || `待确认记录 ${itemId(item) || '-'}`,
      state: itemField(item, 'statusLabel', 'status_label') || item.status || '待确认',
      receiveCategory: itemField(item, 'inboundTypeLabel', 'inbound_type_label') || '成品入库',
      mold: [itemField(item, 'moldCode', 'mold_code'), itemField(item, 'moldName', 'mold_name')].filter(Boolean).join(' · ') || '-',
      due: '-',
      schedule: '-',
      materialSummary: itemField(item, 'materialName', 'material_name') || materialSummaryText(item),
      materialRows: materialLines(item)
    }))
  }
  const categoryMap = {
    preparation: '备料',
    machine_transfer: '机台物料切换',
    semi_finished_transfer: '临时库转入半成品库',
    semi_finished_to_temp: '半成品仓库转入临时库'
  }
  const categoryName = categoryMap[categoryKey]
  return taskMaterialRows(task).filter(item => item.category === categoryName)
}
const taskNoticeCount = (task, bucket) => {
  const windows = pendingTaskItems(task)
    .filter(isPreparationItem)
    .filter(item => itemField(item, 'noticeBucket', 'notice_bucket') === bucket)
    .map(preparationWindowKey)
  return new Set(windows).size
}
const formatTaskTime = value => {
  const text = String(value || '').replace('T', ' ')
  return text ? text.slice(0, 16).replaceAll('-', '/') : '-'
}
const formatTaskUpdatedAt = value => {
  const text = String(value || '').replace('T', ' ')
  if (!text) return '-'
  const match = text.match(/(\d{2})[/-](\d{2})[ T](\d{2}:\d{2})/)
  return match ? `${match[1]}/${match[2]} ${match[3]}` : text.slice(0, 16).replaceAll('-', '/')
}
const materialLines = item => Array.isArray(item?.materials || item?.material_lines) ? (item.materials || item.material_lines) : []
const materialSummaryText = item => {
  const count = materialLines(item).length
  return count ? `共 ${count} 项，点击查看` : '暂无物料明细'
}
const firstValue = (...values) => values.find(value => value !== undefined && value !== null && String(value) !== '') ?? '-'
const activeMaterialItems = computed(() => {
  const item = activeMaterialDetail.value
  if (!item) return []
  return groupedSourceItems(item).filter(Boolean)
})
const activeMaterialRows = computed(() => {
  const sourceRows = activeMaterialItems.value.flatMap(item => materialLines(item))
  return sourceRows.length ? sourceRows : (Array.isArray(activeMaterialDetail.value?.materialRows) ? activeMaterialDetail.value.materialRows : [])
})
const activeMaterialLineCount = computed(() => activeMaterialRows.value.length)
const activeMaterialDetailReadonly = computed(() => Boolean(activeMaterialDetail.value?.materialDetailReadonly))
const activeMaterialDetailFromCostSheet = computed(() => activeMaterialDetail.value?.materialDetailSource === 'uploaded_cost_sheet')
const materialMoldCode = (item, row) => firstValue(row?.moldCode, row?.mold_code, row?.moldNo, row?.mold_no, itemField(item, 'moldCode', 'mold_code'), itemField(item, 'moldNo', 'mold_no'), itemField(item, 'moldName', 'mold_name'), activeMaterialDetail.value?.mold)
const materialLineApiKey = (row, index) => {
  const lineKey = String(row?.lineKey ?? row?.line_key ?? '').trim()
  if (lineKey) return lineKey
  const sourceType = row?.sourceType ?? row?.source_type ?? 'material'
  const sourceId = row?.sourceId ?? row?.source_id ?? ''
  const part = row?.partNo ?? row?.part_no ?? row?.partName ?? row?.part_name ?? 'part'
  const material = row?.materialNo ?? row?.material_no ?? row?.materialName ?? row?.material_name ?? 'material'
  const scheduleWindow = row?.scheduleWindowKey ?? row?.schedule_window_key ?? 'window'
  const key = [sourceType, sourceId, part, material, scheduleWindow]
    .map(value => String(value ?? '').replaceAll('|', '/'))
    .join('|')
  return key.replaceAll('|', '') ? key : `material-line-${index}`
}
const materialLineSelectionKey = (item, row, index) => `${itemId(item) || activeMaterialDetail.value?.id || 'material'}::${materialLineApiKey(row, index)}`
const activeMaterialMoldGroups = computed(() => {
  const groups = new Map()
  const sourceItems = activeMaterialItems.value.length ? activeMaterialItems.value : [activeMaterialDetail.value].filter(Boolean)
  sourceItems.forEach((sourceItem, itemIndex) => {
    materialLines(sourceItem).forEach((line, lineIndex) => {
      const moldCode = materialMoldCode(sourceItem, line)
      const key = moldCode === '-' ? `mold-${itemIndex}` : moldCode
      if (!groups.has(key)) groups.set(key, { key, moldCode, rows: [] })
      groups.get(key).rows.push({
        line,
        sourceItem,
        selectionKey: materialLineSelectionKey(sourceItem, line, `${itemIndex}-${lineIndex}`),
        disabled: isRawItemClaimedByOther(sourceItem)
      })
    })
  })
  if (!groups.size) {
    activeMaterialRows.value.forEach((line, lineIndex) => {
      const moldCode = materialMoldCode(activeMaterialDetail.value || {}, line)
      const key = moldCode === '-' ? 'material-detail' : moldCode
      if (!groups.has(key)) groups.set(key, { key, moldCode, rows: [] })
      groups.get(key).rows.push({
        line,
        sourceItem: activeMaterialDetail.value || {},
        selectionKey: materialLineSelectionKey(activeMaterialDetail.value || {}, line, lineIndex),
        disabled: false
      })
    })
  }
  return [...groups.values()]
})
const activeMaterialDetailEyebrow = computed(() => {
  if (activeMaterialDetailFromCostSheet.value) return '模具物料明细'
  const item = activeMaterialDetail.value || {}
  return activeMaterialItems.value.length > 1
    ? (itemField(item, 'noticeBucketLabel', 'notice_bucket_label') || item.receiveCategory || '班次备料')
    : '模具物料明细'
})
const activeMaterialDetailTitle = computed(() => activeMaterialMoldGroups.value.length > 1 ? `${activeMaterialMoldGroups.value.length} 个模具` : (activeMaterialMoldGroups.value[0]?.moldCode || activeMaterialDetail.value?.mold || '-'))
const activeMaterialDetailSubtitle = computed(() => {
  if (!activeMaterialLineCount.value) return '暂无物料明细'
  if (activeMaterialDetailFromCostSheet.value) return `共 ${activeMaterialLineCount.value} 项物料，以下数据来自排产 Agent 上传的核算清单。`
  return activeMaterialMoldGroups.value.length > 1 || activeMaterialItems.value.length > 1
    ? `同一班次共 ${activeMaterialLineCount.value} 项物料，请按模具号展开查看并勾选确认。`
    : `共 ${activeMaterialLineCount.value} 项物料，以下数据来自排产 Agent 返回的物料清单。`
})
const activeMaterialDueTime = computed(() => {
  const item = activeMaterialDetail.value || {}
  const due = firstValue(item.due, item.dueTime, item.due_time, ...activeMaterialItems.value.map(row => itemField(row, 'dueTime', 'due_time')))
  return formatTaskTime(due)
})
const materialDetailFooterText = computed(() => {
  const dueText = `交期：${activeMaterialDueTime.value}`
  return activeMaterialDetailReadonly.value
    ? `共 ${activeMaterialLineCount.value} 项 · ${dueText}`
    : `已选择 ${selectedMaterialDetailKeys.value.length}/${activeMaterialLineCount.value} 项 · ${dueText}`
})
const materialLineCode = row => firstValue(row?.materialCode, row?.material_code, row?.materialNo, row?.material_no, row?.materialNumber, row?.material_number, row?.code, row?.itemCode, row?.item_code)
const materialLineNameText = row => firstValue(row?.materialName, row?.material_name, row?.material, row?.name, row?.itemName, row?.item_name)
const materialLineMaterial = row => {
  const name = materialLineNameText(row)
  const code = materialLineCode(row)
  if (name !== '-' && code !== '-') return `${name}（${code}）`
  return name !== '-' ? name : code
}
const materialLinePart = (row, index) => {
  const name = firstValue(row?.partName, row?.part_name, row?.partNameCn, row?.part_name_cn, row?.part, row?.componentName, row?.component_name)
  const code = firstValue(row?.partNo, row?.part_no, row?.partCode, row?.part_code, row?.componentCode, row?.component_code)
  if (name !== '-' && code !== '-' && !String(name).includes(String(code))) return `${name}（${code}）`
  if (name !== '-') return name
  if (code !== '-') return code
  return `物料 ${index + 1}`
}
const materialLineSpec = row => firstValue(row?.specification, row?.specificationModel, row?.specification_model, row?.spec, row?.materialSpec, row?.material_spec, row?.model, row?.size)
const materialLineUnit = row => firstValue(row?.unit, row?.unitName, row?.unit_name, row?.uom)
const materialLineQuantityValue = row => firstValue(row?.requiredQuantity, row?.required_quantity, row?.quantity, row?.qty, row?.demandQuantity, row?.demand_quantity)
const materialLineQuantity = row => {
  const quantity = materialLineQuantityValue(row)
  return quantity === '-' ? '-' : `数量 ${quantity}`
}
const materialLineProcessTime = row => {
  const start = firstValue(row?.processStartTime, row?.process_start_time, row?.scheduleStart, row?.schedule_start, row?.startTime, row?.start_time)
  const end = firstValue(row?.processEndTime, row?.process_end_time, row?.scheduleEnd, row?.schedule_end, row?.endTime, row?.end_time)
  if (start !== '-' && end !== '-') return `${formatTaskTime(start)} ~ ${formatTaskTime(end)}`
  return firstValue(row?.processTime, row?.process_time, row?.scheduleTime, row?.schedule_time)
}
const materialDetailProcessTime = row => {
  const line = row?.line || row || {}
  const sourceItem = row?.sourceItem || {}
  const start = firstValue(line.processStartTime, line.process_start_time, line.scheduleStart, line.schedule_start, line.startTime, line.start_time, itemField(sourceItem, 'scheduleStart', 'schedule_start'))
  const end = firstValue(line.processEndTime, line.process_end_time, line.scheduleEnd, line.schedule_end, line.endTime, line.end_time, itemField(sourceItem, 'scheduleEnd', 'schedule_end'))
  if (start !== '-' && end !== '-') return `${formatTaskTime(start)} ~ ${formatTaskTime(end)}`
  return materialLineProcessTime(line)
}
const materialMoldSelectableRows = group => (group?.rows || []).filter(row => !row.disabled)
const materialMoldExpanded = key => expandedMaterialMoldKeys.value.includes(key)
const isMaterialLineSelected = key => selectedMaterialDetailKeys.value.includes(key)
const isMaterialMoldSelected = group => {
  const rows = materialMoldSelectableRows(group)
  return Boolean(rows.length) && rows.every(row => isMaterialLineSelected(row.selectionKey))
}
function toggleMaterialMold(key) {
  expandedMaterialMoldKeys.value = materialMoldExpanded(key)
    ? expandedMaterialMoldKeys.value.filter(item => item !== key)
    : [...expandedMaterialMoldKeys.value, key]
}
function toggleMaterialLineSelection(key) {
  if (activeMaterialDetailReadonly.value) return
  selectedMaterialDetailKeys.value = isMaterialLineSelected(key)
    ? selectedMaterialDetailKeys.value.filter(item => item !== key)
    : [...selectedMaterialDetailKeys.value, key]
}
function toggleMaterialMoldSelection(group) {
  if (activeMaterialDetailReadonly.value) return
  const keys = materialMoldSelectableRows(group).map(row => row.selectionKey)
  if (!keys.length) return
  const current = new Set(selectedMaterialDetailKeys.value)
  const checked = keys.every(key => current.has(key))
  keys.forEach(key => checked ? current.delete(key) : current.add(key))
  selectedMaterialDetailKeys.value = [...current]
}
function resetMaterialDetailState() {
  selectedMaterialDetailKeys.value = []
  expandedMaterialMoldKeys.value = activeMaterialMoldGroups.value[0]?.key ? [activeMaterialMoldGroups.value[0].key] : []
}
const preparationItemView = item => {
  const label = itemField(item, 'noticeBucketLabel', 'notice_bucket_label') || itemField(item, 'materialName', 'material_name') || itemField(item, 'recordType', 'record_type') || '班次领料'
  const due = formatTaskTime(itemField(item, 'dueTime', 'due_time'))
  const start = itemField(item, 'noticeWindowStart', 'notice_window_start') || itemField(item, 'scheduleStart', 'schedule_start')
  const end = itemField(item, 'noticeWindowEnd', 'notice_window_end') || itemField(item, 'scheduleEnd', 'schedule_end')
  const rows = materialLines(item)
  return {
    ...item,
    id: itemId(item),
    category: '备料',
    label,
    state: `物料 ${rows.length} 项`,
    receiveCategory: label,
    mold: preparationMoldValue(item),
    priority: itemField(item, 'priorityRank', 'priority_rank') || itemField(item, 'noticePriority', 'notice_priority') || item.priority || '-',
    due,
    schedule: start && end ? `${formatTaskTime(start)} ~ ${formatTaskTime(end)}` : '-',
    materialSummary: rows.length ? `共 ${rows.length} 项，点击查看` : '暂无物料明细',
    materialRows: rows
  }
}
function hasMaterialDetailRows(item = {}) {
  const sourceRows = groupedSourceItems(item).flatMap(source => materialLines(source))
  return Boolean(sourceRows.length || (Array.isArray(item.materialRows) && item.materialRows.length))
}
function openMaterialDetail(item = {}) {
  if (!hasMaterialDetailRows(item)) return uni.showToast({ title: '当前记录暂无物料明细', icon: 'none' })
  activeMaterialDetail.value = item
  resetMaterialDetailState()
  materialDetailPopup.value?.open()
}
function openOutsourceProjectDetails(group) {
  const rows = Array.isArray(group?.details) ? group.details : []
  if (!rows.length) return uni.showToast({ title: '当前委外项目暂无明细', icon: 'none' })
  activeMaterialDetail.value = {
    id: `outsource-project-${group.key}`,
    category: '委外项目',
    label: outsourceTransferProjectTitle(group),
    state: outsourceTransferProgressText(group),
    materialDetailReadonly: true,
    materialRows: rows
  }
  resetMaterialDetailState()
  materialDetailPopup.value?.open()
}
function closeMaterialDetail() {
  materialDetailPopup.value?.close()
}
async function confirmMaterialDetail() {
  if (submitting.value || !activeMaterialItems.value.length) return
  if (!selectedMaterialDetailKeys.value.length) {
    uni.showToast({ title: '请至少勾选一项需要确认的物料明细', icon: 'none' })
    return
  }
  const selectedKeys = new Set(selectedMaterialDetailKeys.value)
  const materialSelections = activeMaterialItems.value
    .map(item => ({
      taskId: itemId(item),
      materialKeys: materialLines(item)
        .map((line, index) => ({
          apiKey: materialLineApiKey(line, index),
          selectionKey: materialLineSelectionKey(item, line, index)
        }))
        .filter(({ selectionKey }) => selectedKeys.has(selectionKey))
        .map(({ apiKey }) => apiKey)
    }))
    .filter(selection => selection.taskId > 0 && selection.materialKeys.length > 0)
  const taskIds = [...new Set(materialSelections.map(selection => selection.taskId))]
  if (!taskIds.length) {
    uni.showToast({ title: '未找到可确认的物料待办', icon: 'none' })
    return
  }
  submitting.value = true
  try {
    const claimTaskIds = activeMaterialItems.value
      .filter(item => taskIds.includes(itemId(item)) && !isRawHandoffItemSelected(item))
      .map(itemId)
      .filter(Boolean)
    if (claimTaskIds.length) {
      const claimResponse = await materialAiConversationApi.selectHandoffTasks(claimTaskIds, true)
      if (claimResponse.code !== 200) {
        uni.showToast({ title: claimResponse.message || '认领物料待办失败', icon: 'none' })
        return
      }
      setLocalHandoffSelection(claimTaskIds, true)
      selectedHandoffItemIds.value = [...new Set([...selectedHandoffItemIds.value, ...claimTaskIds])]
    }
    const response = await materialAiConversationApi.confirmHandoffTasks('material', taskIds, materialSelections)
    if (response.code !== 200) {
      uni.showToast({ title: response.message || '物料明细确认失败', icon: 'none' })
      return
    }
    const confirmedCount = selectedMaterialDetailKeys.value.length
    selectedMaterialDetailKeys.value = []
    selectedHandoffItemIds.value = selectedHandoffItemIds.value.filter(id => !taskIds.includes(id))
    removeLocalHandoffItems(taskIds)
    closeMaterialDetail()
    uni.showToast({ title: `已确认 ${confirmedCount} 项物料`, icon: 'success' })
    await loadTodo(true)
  } finally {
    submitting.value = false
  }
}
const taskMaterialRows = task => {
  if (isFinishedInboundTask(task)) {
    return taskItems(task).map(item => ({
      category: itemField(item, 'inboundTypeLabel', 'inbound_type_label') || itemField(item, 'inboundType', 'inbound_type') || '成品库物料流转',
      label: [item.moldNo || item.moldCode || itemField(item, 'moldNo', 'mold_no') || itemField(item, 'moldName', 'mold_name'), itemField(item, 'partNo', 'part_no') || itemField(item, 'partName', 'part_name'), itemField(item, 'materialName', 'material_name')].filter(Boolean).join(' · ') || `待确认记录 ${itemId(item) || '-'}`,
      detail: `数量 ${item.quantity ?? item.inboundQuantity ?? itemField(item, 'quantity', 'quantity', itemField(item, 'inboundQuantity', 'inbound_quantity', '-'))} · 状态 ${itemField(item, 'statusLabel', 'status_label') || item.status || '待确认'}`,
      state: itemField(item, 'materialHandlerName', 'material_handler_name') ? `物料人员 ${itemField(item, 'materialHandlerName', 'material_handler_name')}` : '待确认',
      receiveCategory: itemField(item, 'inboundTypeLabel', 'inbound_type_label') || '-',
      mold: [item.moldNo || item.moldCode || itemField(item, 'moldNo', 'mold_no') || itemField(item, 'moldName', 'mold_name'), itemField(item, 'partNo', 'part_no') || itemField(item, 'partName', 'part_name')].filter(Boolean).join(' · ') || '-',
      due: '-',
      schedule: '-',
      materialSummary: item.materialName || itemField(item, 'materialName', 'material_name') || '-',
      materialRows: materialLines(item)
    }))
  }
  return pendingTaskItems(task).map(item => {
    const label = itemField(item, 'noticeBucketLabel', 'notice_bucket_label') || itemField(item, 'materialName', 'material_name') || itemField(item, 'recordType', 'record_type') || '物料准备'
    const mold = itemField(item, 'moldCode', 'mold_code') || itemField(item, 'moldName', 'mold_name') || itemField(item, 'workOrderNo', 'work_order_no') || '当前生产任务'
    const priority = itemField(item, 'priorityRank', 'priority_rank') || item.priority || '-'
    const due = formatTaskTime(itemField(item, 'dueTime', 'due_time'))
    const schedule = itemField(item, 'scheduleStart', 'schedule_start') && itemField(item, 'scheduleEnd', 'schedule_end') ? `${formatTaskTime(itemField(item, 'scheduleStart', 'schedule_start'))} ~ ${formatTaskTime(itemField(item, 'scheduleEnd', 'schedule_end'))}` : '-'
    const materialCount = materialLines(item).length
    return {
      id: itemId(item),
      selectionUserId: itemField(item, 'selectionUserId', 'selection_user_id'),
      selectionUserName: itemField(item, 'selectionUserName', 'selection_user_name'),
      selectionOwnedByCurrentUser: itemField(item, 'selectionOwnedByCurrentUser', 'selection_owned_by_current_user'),
      category: (itemField(item, 'sourceRecordType', 'source_record_type') || itemField(item, 'recordType', 'record_type')) === 'machine_transfer' ? '机台物料切换' : (itemField(item, 'sourceRecordType', 'source_record_type') || itemField(item, 'recordType', 'record_type')) === 'outsource_temp_to_semi' ? '临时库转入半成品库' : (itemField(item, 'sourceRecordType', 'source_record_type') || itemField(item, 'recordType', 'record_type')) === 'outsource_semi_to_temp' ? '半成品仓库转入临时库' : (itemField(item, 'sourceRecordType', 'source_record_type') || itemField(item, 'recordType', 'record_type')) === 'outsource_supplier_dispatch' ? '委外发货' : '备料',
      label,
      mold,
      priority,
      due,
      schedule,
      materialCount,
      detail: `优先级 ${priority} · ${mold} · 交期 ${due} · APS ${schedule}`,
      state: `物料 ${materialCount} 项`,
      receiveCategory: label,
      materialSummary: materialSummaryText(item),
      materialRows: materialLines(item)
    }
  })
}
const openSessionDrawer = () => sessionDrawer.value?.open(); const closeSessionDrawer = () => sessionDrawer.value?.close()
const startNewChat = () => { mode.value = 'chat'; sessionId.value = ''; messages.value = []; inputText.value = ''; closeSessionDrawer() }
function applyOrderQuery() { orderQueryDraft.value = orderQueryDraft.value.trim() }
function openOrderCenter() { mode.value = 'orderCenter'; closeSessionDrawer() }
async function loadTodo(forceRefresh = true, silent = false) {
  if (loading.value && silent) return
  if (!silent) loading.value = true
  todoError.value = ''
  const response = await materialAiConversationApi.getRoleQueueSummary({ itemLimit: 200, forceRefresh, syncErpState: true })
  if (!silent) loading.value = false
  if (response.code !== 200) {
    todoError.value = response.message
    if (!todoRows.value.length) todoCount.value = 0
    return
  }
  const rows = materialAiConversationApi.normalizeList(response)
    .map(normalizeRoleTask)
    .filter(task => ['pending', 'in_progress', 'waiting_external', ''].includes(task.status || 'pending'))
  todoRows.value = rows
  todoCount.value = rows.length
  selectedHandoffItemIds.value = todoRows.value.flatMap(task => (
    isMaterialHandoffTask(task)
      ? pendingTaskItems(task).filter(item => itemField(item, 'selectionOwnedByCurrentUser', 'selection_owned_by_current_user')).map(itemId)
      : []
  ))
  const availableFinishedInboundIds = new Set(todoRows.value.flatMap(task => taskFinishedInboundItems(task).map(itemId)))
  selectedFinishedInboundIds.value = selectedFinishedInboundIds.value.filter(id => availableFinishedInboundIds.has(id))
}
function removeLocalHandoffItems(ids = []) {
  const idSet = new Set(ids.map(Number).filter(Boolean))
  if (!idSet.size) return
  todoRows.value = todoRows.value.map(task => {
    if (!isMaterialHandoffTask(task)) return task
    const payload = taskPayload(task)
    const items = Array.isArray(payload.items) ? payload.items.filter(item => !idSet.has(itemId(item))) : []
    const finishedInboundItems = Array.isArray(payload.finishedInboundItems) ? payload.finishedInboundItems.filter(item => !idSet.has(itemId(item))) : payload.finishedInboundItems
    const finished_inbound_items = Array.isArray(payload.finished_inbound_items) ? payload.finished_inbound_items.filter(item => !idSet.has(itemId(item))) : payload.finished_inbound_items
    return { ...task, payload: { ...payload, items, finishedInboundItems, finished_inbound_items } }
  })
  todoCount.value = todoRows.value.length
}
function stopTodoSync() {
  if (!todoSyncTimer.value) return
  clearInterval(todoSyncTimer.value)
  todoSyncTimer.value = null
}
function startTodoSync() {
  stopTodoSync()
  todoSyncTimer.value = setInterval(() => {
    if (mode.value === 'todo' && !selectionBusy.value && !submitting.value) loadTodo(true, true)
  }, 5000)
}
async function toggleHandoffItem(item) {
  const ids = handoffItemIds(item)
  if (!ids.length || isClaimedByOther(item) || selectionBusy.value || submitting.value) return
  const selected = !isHandoffItemSelected(item)
  selectionBusy.value = true
  const response = await materialAiConversationApi.selectHandoffTasks(ids, selected).finally(() => { selectionBusy.value = false })
  if (response.code !== 200) return uni.showToast({ title: response.message, icon: 'none' })
  setLocalHandoffSelection(ids, selected)
  selectedHandoffItemIds.value = selected
    ? [...new Set([...selectedHandoffItemIds.value, ...ids])]
    : selectedHandoffItemIds.value.filter(itemId => !ids.includes(itemId))
}
async function updateHandoffItemSelection(items, selecting) {
  if (selectionBusy.value || submitting.value) return
  const ids = [...new Set(items.flatMap(handoffItemIds))].filter(Boolean)
  if (!ids.length) return uni.showToast({ title: '当前没有可选择的物料待办', icon: 'none' })
  selectionBusy.value = true
  const response = await materialAiConversationApi.selectHandoffTasks(ids, selecting).finally(() => { selectionBusy.value = false })
  if (response.code !== 200) return uni.showToast({ title: response.message, icon: 'none' })
  setLocalHandoffSelection(ids, selecting)
  selectedHandoffItemIds.value = selecting
    ? [...new Set([...selectedHandoffItemIds.value, ...ids])]
    : selectedHandoffItemIds.value.filter(id => !ids.includes(id))
}
async function togglePreparationItems(task) {
  const items = preparationItems(task).filter(item => !isClaimedByOther(item))
  await updateHandoffItemSelection(items, !allPreparationItemsSelected(task))
}
async function togglePreparationGroup(group) {
  const items = preparationGroupSelectedItems(group)
  await updateHandoffItemSelection(items, !isPreparationGroupSelected(group))
}
async function toggleAllHandoffItems(task) {
  if (selectionBusy.value || submitting.value) return
  const items = pendingTaskItems(task).filter(item => !isClaimedByOther(item))
  const selecting = !allHandoffItemsSelected(task)
  const ids = items.map(itemId).filter(Boolean)
  if (!ids.length) return uni.showToast({ title: '当前没有可选择的物料待办', icon: 'none' })
  selectionBusy.value = true
  const response = await materialAiConversationApi.selectHandoffTasks(ids, selecting).finally(() => { selectionBusy.value = false })
  if (response.code !== 200) return uni.showToast({ title: response.message, icon: 'none' })
  setLocalHandoffSelection(ids, selecting)
  selectedHandoffItemIds.value = selecting ? [...new Set([...selectedHandoffItemIds.value, ...ids])] : selectedHandoffItemIds.value.filter(id => !ids.includes(id))
}
const selectedTaskCount = task => {
  const handoffIds = new Set(pendingTaskItems(task).map(itemId))
  const finishedIds = new Set(taskFinishedInboundItems(task).map(itemId))
  return selectedHandoffItemIds.value.filter(id => handoffIds.has(id)).length
    + selectedFinishedInboundIds.value.filter(id => finishedIds.has(id)).length
}
const allTaskItemsSelected = task => {
  const handoffItems = pendingTaskItems(task).filter(item => !isClaimedByOther(item))
  const finishedItems = taskFinishedInboundItems(task)
  const allItems = handoffItems.length + finishedItems.length
  return Boolean(allItems)
    && handoffItems.every(isHandoffItemSelected)
    && finishedItems.every(isFinishedInboundItemSelected)
}
async function toggleAllTaskItems(task) {
  if (selectionBusy.value || submitting.value) return
  const selecting = !allTaskItemsSelected(task)
  const handoffItems = pendingTaskItems(task).filter(item => !isClaimedByOther(item))
  if (handoffItems.length) await updateHandoffItemSelection(handoffItems, selecting)
  setFinishedInboundItemsSelected(taskFinishedInboundItems(task), selecting)
}
async function confirmSelectedHandoff() {
  if ((!selectedHandoffItemIds.value.length && !selectedFinishedInboundIds.value.length) || submitting.value) return
  const handledIds = [...selectedHandoffItemIds.value]
  const finishedInboundIds = [...selectedFinishedInboundIds.value]
  submitting.value = true
  const processedIds = []
  const skipMessages = []
  try {
    // 委外转库要逐条转库存并回写排产，整批提交容易超时；
    // 按小批串行提交，每批只移除真正处理成功的待办，中断也不会丢结果。
    const batchSize = 6
    for (let index = 0; index < handledIds.length; index += batchSize) {
      const batch = handledIds.slice(index, index + batchSize)
      const response = await materialAiConversationApi.confirmHandoffTasks('material', batch)
      if (response.code !== 200) {
        if (!processedIds.length) return uni.showToast({ title: response.message, icon: 'none' })
        skipMessages.push(response.message || '后续批次未处理')
        break
      }
      const data = response.data || {}
      const batchProcessed = Array.isArray(data.processedTaskIds) && data.processedTaskIds.length
        ? data.processedTaskIds
        : (Array.isArray(data.taskIds) ? data.taskIds : batch)
      processedIds.push(...batchProcessed.map(Number).filter(Boolean))
      if (Array.isArray(data.skippedTaskIds) && data.skippedTaskIds.length) {
        skipMessages.push(String(data.message || `${data.skippedTaskIds.length} 项待办已跳过`).trim())
      }
    }
    if (finishedInboundIds.length) {
      const response = await materialAiConversationApi.confirmFinishedInboundTasks(finishedInboundIds)
      if (response.code !== 200) return uni.showToast({ title: response.message, icon: 'none' })
    }
    selectedHandoffItemIds.value = []
    selectedFinishedInboundIds.value = []
    removeLocalHandoffItems([...processedIds, ...finishedInboundIds])
    const skippedText = [...new Set(skipMessages)].filter(Boolean).join('；')
    uni.showToast({ title: skippedText || '物料待办已处理', icon: 'none' })
    await loadTodo(true)
  } finally {
    submitting.value = false
  }
}
async function loadSessions() { const response = await materialAiConversationApi.listSidebarSummaries(); if (response.code === 200) sessions.value = (Array.isArray(response.data) ? response.data : response.data?.items || []).map(normalizeSessionSummary).filter(item => item.sessionId) }
async function openSession(session) { closeSessionDrawer(); mode.value = 'chat'; loading.value = true; const response = await materialAiConversationApi.getSession(session.sessionId); loading.value = false; if (response.code !== 200) return uni.showToast({ title: response.message, icon: 'none' }); sessionId.value = resolveSessionId(response) || session.sessionId; const state = materialAiConversationApi.normalizeState(response); messages.value = (state.messages || state.history || []).map(normalizeAiMessage) }
async function ensureSession() { if (sessionId.value) return true; const response = await materialAiConversationApi.createChatSession(); if (response.code !== 200) { uni.showToast({ title: response.message, icon: 'none' }); return false }; sessionId.value = resolveSessionId(response); return Boolean(sessionId.value) }
async function sendPrompt(prompt) { inputText.value = prompt; await sendMessage() }
async function sendMessage() { const content = inputText.value.trim(); if (!content || sending.value || !(await ensureSession())) return; mode.value = 'chat'; inputText.value = ''; messages.value.push(normalizeAiMessage({ role: 'user', content })); sending.value = true; const response = await materialAiConversationApi.sendMessage(sessionId.value, content); sending.value = false; if (response.code !== 200) return uni.showToast({ title: response.message, icon: 'none' }); const state = materialAiConversationApi.normalizeState(response); const rows = state.messages || state.history || []; messages.value = rows.length ? rows.map(normalizeAiMessage) : [...messages.value, normalizeAiMessage({ role: 'assistant', content: state.content || state.message || '已收到。' })]; await loadSessions(); scrollIntoView.value = `message-${messages.value.length - 1}` }
async function deleteSession(session) { const response = await materialAiConversationApi.deleteSession(session.sessionId); if (response.code === 200) sessions.value = sessions.value.filter(item => item.sessionId !== session.sessionId) }
onLoad(async () => {
  const ok = await authGuard(['ai:procurementConversation:materialUser'], ['material_user'])
  if (!ok) return
  pageAuthorized.value = true
  await Promise.all([loadTodo(), loadSessions()])
  startTodoSync()
})
onShow(() => {
  if (!pageAuthorized.value) return
  startTodoSync()
  if (mode.value === 'todo') loadTodo(true, true)
  if (sessionId.value) loadSessions()
})
onHide(stopTodoSync)
onUnload(() => {
  pageAuthorized.value = false
  stopTodoSync()
})
</script>

<style scoped>
.strong { font-weight: 700; }
.page{min-height:100vh;background:#f8fafc;color:#0f172a}.chat-head{height:112rpx;padding:0 24rpx;display:flex;align-items:center;gap:16rpx;background:#fff;border-bottom:1rpx solid #e2e8f0;box-sizing:border-box}.icon-btn{width:64rpx;height:64rpx;min-height:64rpx;margin:0;padding:0;border:0;background:transparent;display:flex;align-items:center;justify-content:center}.title-wrap{flex:1;min-width:0}.title,.subtitle{display:block}.title{font-size:30rpx;font-weight:900}.subtitle,.muted{color:#64748b;font-size:21rpx;line-height:1.45}.tabs{padding:16rpx 24rpx 0;display:flex;gap:12rpx;background:#fff}.tab{height:64rpx;min-height:64rpx;margin:0;padding:0 22rpx;border:0;border-radius:10rpx 10rpx 0 0;background:transparent;color:#64748b;font-size:23rpx}.tab.active{background:#eff6ff;color:#1d4ed8;font-weight:900}.content{height:calc(100vh - 192rpx);box-sizing:border-box}.panel,.chat-panel{max-width:960rpx;margin:20rpx auto;padding:22rpx;box-sizing:border-box}.panel{border:1rpx solid #dbe4ef;border-radius:16rpx;background:#fff}.panel-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16rpx}.panel-title{display:block;font-size:28rpx;font-weight:900}.small-btn,.new-session{height:52rpx;min-height:52rpx;margin:0;padding:0 16rpx;border:1rpx solid #bfdbfe;border-radius:10rpx;background:#eff6ff;color:#1d4ed8;font-size:21rpx}.empty,.error{padding:40rpx 12rpx;color:#64748b;font-size:22rpx;text-align:center}.error{color:#b91c1c}.task-list{margin-top:18rpx;display:grid;gap:12rpx}.task{padding:18rpx;border:1rpx solid #e2e8f0;border-left:6rpx solid #2563eb;border-radius:12rpx;background:#f8fafc}.task-title,.task-summary,.task-time{display:block}.task-title{font-size:24rpx;font-weight:900}.task-summary,.task-time{margin-top:6rpx;color:#64748b;font-size:21rpx}.welcome{padding:100rpx 20rpx 30rpx;text-align:center}.welcome-title{display:block;font-size:34rpx;font-weight:900}.prompts{margin-top:32rpx;display:flex;flex-wrap:wrap;justify-content:center;gap:12rpx}.prompts button{margin:0;padding:12rpx 18rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;color:#334155;font-size:21rpx}.message{display:flex;align-items:flex-start;gap:12rpx;margin-bottom:22rpx}.message.user{flex-direction:row-reverse}.avatar{flex:0 0 auto;width:58rpx;height:58rpx;border-radius:50%;background:#3f7568;color:#fff;display:flex;align-items:center;justify-content:center;font-size:20rpx;font-weight:900}.user .avatar{background:#2563eb}.bubble{max-width:78%;padding:16rpx 20rpx;border-radius:16rpx;background:#fff;border:1rpx solid #e2e8f0}.user .bubble{background:#2563eb;border-color:#2563eb}.message-text{white-space:pre-wrap;color:#334155;font-size:25rpx;line-height:1.6;word-break:break-word}.user .message-text{color:#fff}.composer{position:fixed;left:0;right:0;bottom:0;z-index:10;display:flex;align-items:flex-end;gap:14rpx;padding:14rpx 20rpx calc(14rpx + env(safe-area-inset-bottom));background:#fff;border-top:1rpx solid #dbe4ef;box-sizing:border-box}.input{flex:1;min-width:0;min-height:42px;max-height:180px;padding:10rpx 14rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#f8fafc;font-size:25rpx;box-sizing:border-box}.send{width:132rpx;height:42px;min-height:42px;margin:0;padding:0;border:0;border-radius:12rpx;background:#2563eb;color:#fff;font-size:24rpx;font-weight:900}.send[disabled]{background:#cbd5e1}.drawer{width:580rpx;max-width:84vw;height:100vh;padding:24rpx 20rpx;box-sizing:border-box;background:#f8fafc}.drawer-head{display:flex;align-items:center;justify-content:space-between;padding-bottom:18rpx;border-bottom:1rpx solid #e2e8f0}.drawer-head text{font-size:30rpx;font-weight:900}.new-session{width:100%;margin-top:18rpx}.session{min-height:70rpx;padding:12rpx 8rpx;display:flex;align-items:center;gap:10rpx;border-bottom:1rpx solid #e2e8f0}.session>text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:23rpx}.delete{height:46rpx;min-height:46rpx;margin:0;padding:0 10rpx;border:0;background:transparent;color:#b91c1c;font-size:20rpx}button::after{border:0}
/* Match the production conversation workspace layout. */
:global(html), :global(body), :global(uni-page-body), :global(uni-page-wrapper), :global(uni-page) { width: 100%; height: 100%; overflow: hidden !important; }
:global(::-webkit-scrollbar) { width: 0 !important; height: 0 !important; display: none !important; }
.page { width: 100vw; height: 100vh; min-height: 0; background: #f4f7fb; overflow: hidden; color: #0f172a; box-sizing: border-box; }
.chat-head { position: fixed; left: 0; right: 0; top: 44px; z-index: 80; min-height: 108rpx; padding: 18rpx 24rpx; background: #fff; border-bottom: 1rpx solid #dbe4ef; display: flex; align-items: center; gap: 14rpx; box-sizing: border-box; }
.chat-title-wrap { flex: 1; min-width: 0; }.chat-title { display: block; font-size: 31rpx; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.chat-subtitle { display: block; margin-top: 4rpx; font-size: 22rpx; color: #64748b; }
.head-actions { flex: 0 0 auto; display: flex; align-items: center; gap: 12rpx; }
.icon-btn { width: 60rpx; height: 60rpx; min-height: 60rpx; margin: 0; padding: 0; border: 0; border-radius: 14rpx; background: #eff6ff; display: flex; align-items: center; justify-content: center; }.menu-btn { background: transparent; }
.mode-tabs { position: fixed; left: 0; right: 0; top: calc(44px + 108rpx); z-index: 79; height: 112rpx; padding: 24rpx 20rpx 14rpx; background: #eef3f9; border-bottom: 1rpx solid #dbe4ef; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10rpx; box-sizing: border-box; }.mode-tab { min-width: 0; height: 70rpx; min-height: 70rpx; margin: 0; padding: 0 8rpx; border: 0; border-radius: 14rpx; background: transparent; display: flex; align-items: center; justify-content: center; gap: 8rpx; }.mode-tab text { color: #334155; font-size: 24rpx; font-weight: 800; }.mode-tab.active { background: #dde7f3; }.mode-tab-placeholder { min-width: 0; }
.quick-links { position: fixed; left: 0; right: 0; top: calc(44px + 220rpx); z-index: 78; height: 64rpx; padding: 8rpx 20rpx; background: #eef3f9; border-bottom: 1rpx solid #dbe4ef; white-space: nowrap; box-sizing: border-box; }
.quick-link { display: inline-flex; align-items: center; gap: 6rpx; margin-right: 12rpx; padding: 8rpx 18rpx; border: 1rpx solid #dbe4ef; border-radius: 999rpx; background: #fff; color: #334155; font-size: 22rpx; font-weight: 700; }
.content-scroll.with-quick { top: calc(44px + 284rpx); }
.content-scroll.with-quick .new-chat-home { min-height: calc(100vh - 44px - 284rpx - env(safe-area-inset-bottom) - 40rpx); }
.content-scroll { position: fixed; left: 0; right: 0; top: calc(44px + 220rpx); bottom: 0; z-index: 1; height: auto; min-height: 0; margin-top: 0; box-sizing: border-box; overflow: hidden; scrollbar-width: none; -ms-overflow-style: none; }.content-inner { width: 100%; min-height: 100%; padding: 20rpx; box-sizing: border-box; overflow-x: hidden; }
.agent-task-panel { margin-top: 18rpx; border: 0; border-radius: 0; background: transparent; overflow: visible; }.panel-head { padding: 20rpx 22rpx; border: 1rpx solid #dbe4ef; border-radius: 18rpx; background: #fff; box-shadow: 0 10rpx 28rpx rgba(15,23,42,.05); display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }.panel-head > view { flex: 1; min-width: 0; }.panel-title { display: block; color: #0f172a; font-size: 28rpx; font-weight: 900; }.panel-subtitle { display: block; margin-top: 4rpx; color: #64748b; font-size: 21rpx; line-height: 1.4; }
.small-btn { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; display: flex; align-items: center; justify-content: center; gap: 8rpx; color: #2563eb; font-size: 22rpx; font-weight: 800; }.agent-task-panel .empty,.agent-task-panel .error { margin: 14rpx; padding: 24rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; }.error { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
.task-list { margin: 18rpx 0 0; display: grid; gap: 18rpx; }.task-card { width: 100%; max-width: 100%; min-width: 0; padding: 0; border: 1rpx solid #dbe4ef; border-radius: 18rpx; background: #fff; box-shadow: 0 14rpx 34rpx rgba(15,23,42,.07); box-sizing: border-box; overflow: hidden; }.task-card-head { min-width: 0; padding: 18rpx 20rpx 16rpx; border-bottom: 1rpx solid #eef2f7; background: #fbfdff; display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }.task-card-head > view { flex: 1; min-width: 0; }.tag-row { display: flex; gap: 8rpx; margin-bottom: 10rpx; }.tag { padding: 4rpx 12rpx; border-radius: 999rpx; font-size: 20rpx; font-weight: 900; }.tag.blue { border: 1rpx solid #bfdbfe; color: #1d4ed8; background: #eff6ff; }.task-title { display: block; color: #0f172a; font-size: 27rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }.task-summary { display: block; margin: 0; padding: 16rpx 20rpx 0; color: #334155; font-size: 23rpx; line-height: 1.5; word-break: break-word; }.task-time { flex: 0 1 180rpx; max-width: 180rpx; padding: 5rpx 10rpx; border-radius: 999rpx; background: #f1f5f9; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: right; color: #64748b; font-size: 20rpx; box-sizing: border-box; }
.todo-group-head { min-height: 98rpx; padding: 18rpx 20rpx; display: flex; align-items: center; justify-content: space-between; gap: 14rpx; border: 1rpx solid #cbd5e1; border-radius: 18rpx; background: #fff; box-shadow: 0 12rpx 30rpx rgba(15,23,42,.06); box-sizing: border-box; }
.todo-group-copy { min-width: 0; }
.todo-group-title { display: block; color: #0f172a; font-size: 25rpx; font-weight: 900; }
.todo-group-subtitle { display: block; margin-top: 5rpx; color: #64748b; font-size: 20rpx; }
.todo-group-toggle { flex: 0 0 auto; min-width: 88rpx; height: 46rpx; padding: 0 10rpx; border: 1rpx solid #cbd5e1; border-radius: 999rpx; background: #fff; display: flex; align-items: center; justify-content: center; gap: 5rpx; color: #475569; font-size: 19rpx; font-weight: 800; }
.todo-task-list { display: grid; gap: 18rpx; padding-top: 18rpx; }
.chat-panel { max-width: 960rpx; margin: 0 auto; padding: 20rpx; box-sizing: border-box; }.welcome { padding: 70rpx 20rpx 30rpx; text-align: center; }.welcome-title { display: block; color: #0f172a; font-size: 40rpx; line-height: 1.25; font-weight: 900; }.prompts { margin-top: 36rpx; display: flex; flex-wrap: wrap; justify-content: center; gap: 14rpx; }.prompts button { min-height: 56rpx; margin: 0; padding: 10rpx 24rpx; border: 1rpx solid #d8e4f2; border-radius: 999rpx; background: #fff; color: #0f172a; font-size: 22rpx; font-weight: 800; box-shadow: 0 8rpx 18rpx rgba(15,23,42,.055); }
.order-page { width: 100%; max-width: 960rpx; margin: 0 auto; padding: 20rpx; box-sizing: border-box; }.order-search { height: 68rpx; min-height: 68rpx; padding: 0 16rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; display: flex; align-items: center; gap: 12rpx; box-sizing: border-box; }.order-search input { flex: 1; min-width: 0; height: 64rpx; color: #0f172a; font-size: 23rpx; }.query-btn,.icon-refresh { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; color: #2563eb; font-size: 22rpx; font-weight: 800; display: flex; align-items: center; justify-content: center; }.icon-refresh { width: 58rpx; padding: 0; background: #fff; border-color: #dbe4ef; color: #334155; }.order-panel { margin-top: 14rpx; padding: 20rpx; border: 1rpx solid #dbe4ef; border-radius: 16rpx; background: #fff; box-shadow: 0 10rpx 28rpx rgba(15,23,42,.05); box-sizing: border-box; overflow: hidden; }.order-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }.metrics-grid { margin-top: 16rpx; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10rpx; }.metrics-grid view { min-width: 0; padding: 16rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #f8fafc; }.metrics-grid text { display: block; color: #64748b; font-size: 20rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.metrics-grid text:last-child { margin-top: 5rpx; color: #0f172a; font-size: 30rpx; font-weight: 900; }.table-scroll { width: 100%; max-width: 100%; margin-top: 16rpx; overflow: hidden; }.schedule-table { min-width: 920rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; overflow: hidden; background: #fff; box-sizing: border-box; }.schedule-row { min-height: 62rpx; display: grid; grid-template-columns: 1.2fr 1.3fr 1.25fr 1.25fr 1fr; border-bottom: 1rpx solid #e2e8f0; }.schedule-row:last-child { border-bottom: 0; }.schedule-row text { min-width: 0; padding: 14rpx 12rpx; border-right: 1rpx solid #e2e8f0; color: #334155; font-size: 21rpx; line-height: 1.35; word-break: break-word; overflow-wrap: anywhere; }.schedule-row text:last-child { border-right: 0; }.schedule-head { background: #f8fafc; }.schedule-head text { color: #64748b; font-weight: 900; }.schedule-empty { grid-column: 1 / -1; padding: 22rpx; color: #64748b; font-size: 23rpx; text-align: center; }
.order-unavailable { margin-top: 14rpx; padding: 20rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; }.order-unavailable-title,.order-unavailable-copy { display: block; }.order-unavailable-title { color: #0f172a; font-size: 27rpx; line-height: 1.35; font-weight: 900; }.order-unavailable-copy { margin-top: 8rpx; color: #64748b; font-size: 22rpx; line-height: 1.45; }
.new-chat-home { width: 100%; min-height: calc(100vh - 44px - 220rpx - env(safe-area-inset-bottom) - 40rpx); margin: 0 auto; display: flex; flex-direction: column; box-sizing: border-box; }.new-chat-title-wrap { flex: 1; min-height: 0; padding: 70rpx 28rpx 36rpx; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; box-sizing: border-box; }.new-chat-logo { display: block; width: 76rpx; height: 76rpx; margin: 0 auto 18rpx; }.new-chat-title { display: block; color: #0f172a; font-size: 42rpx; line-height: 1.24; font-weight: 900; }.new-chat-subtitle { display: block; max-width: 620rpx; margin: 16rpx auto 0; color: #64748b; font-size: 23rpx; line-height: 1.45; }.conversation-prompt-groups { width: 100%; max-width: 920rpx; margin: 42rpx auto 0; display: grid; gap: 22rpx; box-sizing: border-box; }.conversation-prompt-group { min-width: 0; display: grid; grid-template-columns: 128rpx minmax(0, 1fr); align-items: center; gap: 18rpx; }.conversation-prompt-group + .conversation-prompt-group { margin-top: 22rpx; padding-top: 22rpx; border-top: 1rpx solid #e2e8f0; }.conversation-prompt-label { position: relative; margin-right: 18rpx; padding-left: 18rpx; color: #475569; font-size: 23rpx; line-height: 1.35; font-weight: 900; text-align: left; white-space: nowrap; }.conversation-prompt-label::before { content: ''; position: absolute; left: 0; top: 50%; width: 7rpx; height: 7rpx; margin-top: -3.5rpx; border-radius: 50%; background: #2563eb; }.conversation-prompt-list { min-width: 0; display: flex; align-items: center; justify-content: center; gap: 14rpx; flex-wrap: wrap; }.conversation-prompt-chip { width: auto; max-width: 100%; min-height: 56rpx; margin: 7rpx; padding: 10rpx 24rpx; border: 1rpx solid #d8e4f2; border-radius: 999rpx; background: #fff; color: #0f172a; font-size: 22rpx; font-weight: 800; line-height: 1.25; box-shadow: 0 8rpx 18rpx rgba(15,23,42,.055); white-space: normal; word-break: keep-all; overflow-wrap: anywhere; }.conversation-prompt-chip:active { border-color: #93c5fd; background: #eff6ff; color: #1d4ed8; }
.composer { left: 20rpx; right: 20rpx; bottom: calc(16rpx + env(safe-area-inset-bottom)); padding: 18rpx 22rpx; min-height: 150rpx; border: 1rpx solid #dbe4ef; border-radius: 28rpx; background: #fff; box-shadow: 0 10rpx 28rpx rgba(15,23,42,.06); }.input { width: 100%; min-height: 100rpx; padding: 0; border: 0; background: transparent; font-size: 27rpx; line-height: 1.45; }.send { align-self: flex-end; width: 64rpx; height: 64rpx; min-height: 64rpx; border-radius: 50%; font-size: 0; }.send::before { content: '↑'; font-size: 34rpx; line-height: 1; color: #fff; }.send[disabled]::before { color: #94a3b8; }
@media screen and (max-width: 520px) { .new-chat-title-wrap { padding: 24rpx 16rpx 20rpx; justify-content: center; }.new-chat-logo { width: 64rpx; height: 64rpx; }.new-chat-title { font-size: 36rpx; }.new-chat-subtitle { font-size: 21rpx; }.conversation-prompt-groups { margin-top: 30rpx; gap: 14rpx; }.conversation-prompt-group { grid-template-columns: 1fr; gap: 8rpx; }.conversation-prompt-group + .conversation-prompt-group { margin-top: 10rpx; padding-top: 14rpx; }.conversation-prompt-label { margin: 0; text-align: center; }.conversation-prompt-list { gap: 4rpx; }.conversation-prompt-chip { margin: 4rpx; padding: 10rpx 16rpx; font-size: 21rpx; } }
.content-scroll.is-static { touch-action: none; overscroll-behavior: none; }.content-scroll.chat-content { bottom: calc(190rpx + env(safe-area-inset-bottom)); }.content-scroll.chat-content .content-inner { height: 100%; min-height: 0; }.content-scroll.chat-content .chat-panel { height: 100%; min-height: 0; display: flex; flex-direction: column; }.chat-content .new-chat-home { flex: 1; height: auto; min-height: 0; }.chat-content .new-chat-title-wrap { justify-content: center; }
.message { display: flex; align-items: flex-start; gap: 12rpx; margin-bottom: 26rpx; }.message.user { flex-direction: row-reverse; }.avatar { width: 62rpx; height: 62rpx; margin: 0 12rpx; border-radius: 50%; background: #3f7568; display: flex; align-items: center; justify-content: center; flex: 0 0 auto; color: #fff; font-size: 22rpx; font-weight: 900; }.user .avatar { background: #2563eb; }.bubble { display: inline-block; max-width: 86%; padding: 18rpx 22rpx; border-radius: 18rpx; background: #fff; border: 0; box-sizing: border-box; }.user .bubble { background: #2563eb; }.message-text { display: block; color: #334155; font-size: 26rpx; line-height: 1.55; white-space: pre-wrap; word-break: break-word; }.user .message-text { color: #fff; }
.composer { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; display: flex; align-items: flex-end; gap: 14rpx; padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #dbe4ef; background: #fff; box-shadow: 0 -8rpx 24rpx rgba(15,23,42,.06); box-sizing: border-box; }.input { flex: 1; min-width: 0; min-height: 42px; max-height: 180px; padding: 10rpx 14rpx; border: 1rpx solid #dbe4ef; border-radius: 16rpx; background: #f8fafc; font-size: 25rpx; box-sizing: border-box; }.send { width: 132rpx; height: 42px; min-height: 42px; margin: 0; padding: 0; border: 0; border-radius: 14rpx; background: #111827; color: #fff; font-size: 24rpx; font-weight: 900; }.send[disabled] { background: #e5e7eb; color: #94a3b8; }
.drawer { width: 580rpx; max-width: 84vw; height: 100vh; padding: 24rpx 20rpx; box-sizing: border-box; background: #f8fafc; }.drawer-head { display: flex; align-items: center; justify-content: space-between; padding-bottom: 18rpx; border-bottom: 1rpx solid #e2e8f0; }.drawer-head text { font-size: 30rpx; font-weight: 900; }.new-session { width: 100%; height: 58rpx; min-height: 58rpx; margin-top: 18rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; color: #334155; font-size: 22rpx; }.session { min-height: 70rpx; padding: 12rpx 8rpx; display: flex; align-items: center; gap: 10rpx; border-bottom: 1rpx solid #e2e8f0; }.session > text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 23rpx; }.delete { height: 46rpx; min-height: 46rpx; margin: 0; padding: 0 10rpx; border: 0; background: transparent; color: #b91c1c; font-size: 20rpx; }
.session-drawer { width: 560rpx; max-width: 82vw; height: 100vh; padding: 24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background: #f8fafc; box-sizing: border-box; display: flex; flex-direction: column; }.session-drawer .drawer-head { flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; padding-bottom: 18rpx; border-bottom: 1rpx solid #e2e8f0; }.drawer-title { color: #0f172a; font-size: 30rpx; font-weight: 900; }.session-drawer .icon-btn { background: #eff6ff; }.session-drawer .drawer-nav { flex: 0 0 auto; padding: 18rpx 0; border-bottom: 1rpx solid #e2e8f0; }.session-drawer .drawer-link { width: 100%; height: 72rpx; min-height: 72rpx; margin: 0 0 10rpx; padding: 0 18rpx; border: 0; border-radius: 14rpx; background: transparent; display: flex; align-items: center; justify-content: flex-start; gap: 12rpx; color: #334155; font-size: 25rpx; font-weight: 800; }.session-drawer .drawer-link:last-child { margin-bottom: 0; }.session-drawer .drawer-link.active { background: #dde7f3; }.session-drawer .drawer-section { flex: 1; min-height: 0; padding: 0 0 calc(36rpx + env(safe-area-inset-bottom)); overflow-y: auto; box-sizing: border-box; }.session-drawer .drawer-section-title { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; padding: 18rpx 14rpx 12rpx; background: #f8fafc; box-shadow: 0 1rpx 0 #e2e8f0; color: #64748b; font-size: 24rpx; font-weight: 900; }.session-drawer .drawer-section-title text { margin-left: 10rpx; }.session-empty { padding: 22rpx 14rpx; color: #94a3b8; font-size: 23rpx; }.session-item { position: relative; min-height: 72rpx; padding: 12rpx 8rpx 12rpx 18rpx; border-radius: 14rpx; display: flex; align-items: center; gap: 8rpx; background: transparent; box-sizing: border-box; }.session-item:active { background: #eaf2ff; }.session-item-main { flex: 1; min-width: 0; }.session-title { display: block; color: #0f172a; font-size: 25rpx; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.session-time { display: block; margin-top: 4rpx; color: #94a3b8; font-size: 21rpx; }.session-delete { flex: 0 0 auto; width: 54rpx; height: 54rpx; min-height: 54rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: transparent; display: flex; align-items: center; justify-content: center; }
@media screen and (max-width: 480px) { .bubble { max-width: calc(100% - 86rpx); } .task-time { flex-basis: 140rpx; max-width: 140rpx; } }
/* #ifdef MP-WEIXIN */ .chat-head { top: 0; } .mode-tabs { top: 108rpx; } .content-scroll { top: 220rpx; } .quick-links { top: 220rpx; } .content-scroll.with-quick { top: 284rpx; } /* #endif */
/* #ifdef APP-PLUS */ .chat-head { top: 0; } .mode-tabs { top: 108rpx; } .content-scroll { top: 220rpx; } .quick-links { top: 220rpx; } .content-scroll.with-quick { top: 284rpx; } /* #endif */
.composer { left: 20rpx; right: 20rpx; bottom: calc(16rpx + env(safe-area-inset-bottom)); min-height: 150rpx; padding: 18rpx 22rpx; border: 1rpx solid #dbe4ef; border-radius: 28rpx; background: #fff; box-shadow: 0 10rpx 28rpx rgba(15,23,42,.06); box-sizing: border-box; }
.composer .input { flex: 1; width: 100%; min-height: 100rpx; max-height: 180px; padding: 0; border: 0; border-radius: 0; background: transparent; color: #334155; font-size: 27rpx; line-height: 1.45; }
.composer .send { align-self: flex-end; flex: 0 0 auto; width: 64rpx; height: 64rpx; min-height: 64rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: #111827; color: #fff; font-size: 0; }
.composer .send::before { content: '↑'; font-size: 34rpx; line-height: 1; color: #fff; }.composer .send[disabled] { background: #e5e7eb; color: #94a3b8; }.composer .send[disabled]::before { color: #94a3b8; }
.composer .send { align-self: flex-end; flex: 0 0 auto; width: 60rpx; height: 60rpx; min-height: 60rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: #111827; color: #fff; font-size: 0; }
.composer .send::before { content: '↑'; font-size: 34rpx; line-height: 1; color: #fff; }
.composer .send[disabled] { background: #e5e7eb; opacity: 1; }
.composer .send[disabled]::before { color: #94a3b8; }
.tag.orange { border: 1rpx solid #fed7aa; color: #c2410c; background: #fff7ed; }
.task-material-list { margin: 16rpx 20rpx 20rpx; padding: 14rpx; border: 1rpx solid #e2e8f0; border-radius: 16rpx; background: #f8fafc; display: grid; gap: 12rpx; }
.task-material-heading { min-height: 48rpx; padding: 0 2rpx; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; color: #475569; font-size: 21rpx; font-weight: 900; }
.task-selection-toolbar { min-height: 64rpx; padding: 12rpx 14rpx; border: 1rpx solid #dbeafe; border-radius: 12rpx; background: #eff6ff; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; box-sizing: border-box; }
.task-selection-toolbar > text { flex: 1; min-width: 0; color: #1d4ed8; font-size: 21rpx; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.task-selection-toolbar .task-action.secondary { flex: 0 0 auto; background: #fff; }
.tag-row { flex-wrap: wrap; }
.tag.red { border: 1rpx solid #fecaca; color: #dc2626; background: #fef2f2; }
.task-material-row { min-height: 96rpx; margin-top: 0; padding: 16rpx; display: flex; align-items: flex-start; justify-content: space-between; gap: 14rpx; border: 1rpx solid #dbe4ef; border-left: 6rpx solid #93c5fd; border-radius: 14rpx; background: #fff; box-sizing: border-box; box-shadow: 0 6rpx 16rpx rgba(15,23,42,.04); }
.task-checkbox { flex: 0 0 auto; width: 42rpx; transform: scale(.82); }
.task-material-row:first-of-type { margin-top: 0; }
.task-material-main { flex: 1; min-width: 0; }
.task-material-title, .task-material-detail { display: block; min-width: 0; word-break: break-word; overflow-wrap: anywhere; }
.task-material-title { color: #334155; font-size: 23rpx; line-height: 1.35; font-weight: 900; }
.task-material-detail { margin-top: 6rpx; color: #64748b; font-size: 20rpx; line-height: 1.45; }
.task-material-state { flex: 0 0 auto; max-width: 170rpx; padding: 5rpx 10rpx; border-radius: 999rpx; background: #eff6ff; color: #2563eb; font-size: 19rpx; line-height: 1.3; font-weight: 800; text-align: center; box-sizing: border-box; word-break: break-word; }
.task-action-footer { min-height: 76rpx; padding: 14rpx 2rpx 0; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; border-top: 1rpx solid #e2e8f0; color: #64748b; font-size: 21rpx; }
.task-action-footer > text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.task-action-buttons { display: flex; align-items: center; gap: 10rpx; flex: 0 0 auto; }
.task-action { height: 52rpx; min-height: 52rpx; margin: 0; padding: 0 16rpx; border-radius: 10rpx; font-size: 21rpx; font-weight: 800; }
.task-action.secondary { border: 1rpx solid #bfdbfe; background: #eff6ff; color: #2563eb; }
.task-action.primary { border: 1rpx solid #2563eb; background: #2563eb; color: #fff; }
.task-action[disabled] { opacity: .5; }
.todo-group-head { border-color: #dbe4ef; background: #fff; box-shadow: 0 8rpx 22rpx rgba(15,23,42,.045); }
.todo-group-title { font-size: 27rpx; }
.todo-task-list { gap: 20rpx; }
.task-card { border-color: #d9e4f1; border-radius: 20rpx; box-shadow: 0 10rpx 26rpx rgba(15,23,42,.055); }
.task-card-head { padding: 20rpx 20rpx 14rpx; border-bottom: 0; background: #fff; }
.task-card-head > view { display: grid; gap: 11rpx; }
.tag-row { margin: 0; gap: 7rpx; }
.tag { padding: 5rpx 10rpx; border-radius: 8rpx; font-size: 18rpx; line-height: 1.15; }
.task-title { color: #102033; font-size: 29rpx; line-height: 1.34; }
.task-time { max-width: 148rpx; padding: 7rpx 10rpx; border-radius: 999rpx; background: #f1f5f9; color: #64748b; font-size: 19rpx; text-align: center; }
.task-summary { margin: 0 20rpx; padding: 12rpx 0 16rpx; border-top: 1rpx solid #edf2f7; color: #475569; font-size: 22rpx; line-height: 1.5; }
.task-material-list { margin: 0 16rpx 18rpx; padding: 0; border-color: #dbe4ef; border-radius: 16rpx; background: #fff; gap: 0; overflow: hidden; }
.task-material-heading { min-height: 66rpx; padding: 0 16rpx; border-bottom: 1rpx solid #e6edf5; background: #f8fbff; color: #334155; }
.task-selection-toolbar { margin: 0; min-height: 66rpx; padding: 12rpx 16rpx; border: 0; border-bottom: 1rpx solid #e6edf5; border-radius: 0; background: #fff; }
.task-material-row { min-height: 104rpx; margin: 0; padding: 16rpx; border: 0; border-bottom: 1rpx solid #edf2f7; border-radius: 0; box-shadow: none; }
.task-material-row:last-of-type { border-bottom: 0; }
.task-material-title { color: #172033; }
.task-material-state { max-width: 150rpx; background: #eef6ff; color: #1d4ed8; font-size: 18rpx; font-weight: 900; }
.task-action-footer { margin: 0; padding: 14rpx 16rpx; border-top: 1rpx solid #e6edf5; background: #f8fbff; }
.task-action-footer > text { color: #475569; font-weight: 800; }
.task-action.primary { min-width: 122rpx; box-shadow: 0 8rpx 18rpx rgba(37,99,235,.18); }
.task-card { border-color: #d6e1ee; border-radius: 18rpx; background: #fff; box-shadow: 0 8rpx 22rpx rgba(15,23,42,.045); }
.task-card-head { padding: 18rpx 18rpx 10rpx; align-items: flex-start; background: #fff; }
.task-card-head > view { display: flex; flex-direction: column; gap: 10rpx; }
.task-title { order: 1; color: #0f172a; font-size: 29rpx; line-height: 1.32; font-weight: 900; }
.tag-row { order: 2; margin: 0; gap: 7rpx; }
.tag { padding: 5rpx 9rpx; border-radius: 7rpx; font-size: 18rpx; line-height: 1.1; }
.task-time { flex: 0 0 auto; max-width: 142rpx; padding: 6rpx 10rpx; background: #f3f6fa; color: #64748b; font-size: 18rpx; text-align: center; }
.task-summary { margin: 0 18rpx; padding: 10rpx 0 16rpx; border-top: 1rpx solid #edf2f7; color: #5b6b80; font-size: 21rpx; line-height: 1.5; }
.task-material-list { margin: 0 14rpx 16rpx; padding: 0; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; gap: 0; overflow: hidden; }
.task-material-heading { min-height: 64rpx; padding: 0 16rpx; border-bottom: 1rpx solid #e7edf5; background: #f8fbff; color: #172033; font-size: 21rpx; }
.task-material-heading text:last-child { color: #64748b; font-size: 19rpx; font-weight: 800; }
.task-selection-toolbar { min-height: 64rpx; padding: 12rpx 16rpx; border: 0; border-bottom: 1rpx solid #edf2f7; border-radius: 0; background: #fff; }
.task-selection-toolbar > text { color: #1d4ed8; font-size: 20rpx; }
.task-selection-toolbar .task-action.secondary { height: 46rpx; min-height: 46rpx; border-radius: 8rpx; background: #f8fbff; }
.handoff-category-list { padding: 12rpx 14rpx; display: grid; gap: 10rpx; background: #fff; }
.handoff-category-block { border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #f8fbff; overflow: hidden; }
.handoff-category-row { min-height: 76rpx; padding: 14rpx 16rpx; background: transparent; display: flex; align-items: center; justify-content: space-between; gap: 14rpx; box-sizing: border-box; }
.handoff-category-row > view { flex: 1; min-width: 0; }
.handoff-category-title { display: block; color: #0f172a; font-size: 25rpx; line-height: 1.25; font-weight: 900; }
.handoff-category-summary { display: block; margin-top: 5rpx; color: #64748b; font-size: 20rpx; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.handoff-category-detail { border-top: 1rpx solid #dbe4ef; background: #fff; }
.handoff-category-detail .task-material-row { border-bottom: 1rpx solid #edf2f7; }
.handoff-category-detail .task-material-row:last-child { border-bottom: 0; }
.handoff-selection-bar { min-height: 62rpx; padding: 0 16rpx; border-bottom: 1rpx solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; color: #2563eb; font-size: 20rpx; font-weight: 800; box-sizing: border-box; }
.handoff-selection-bar .task-action { min-width: 92rpx; height: 48rpx; min-height: 48rpx; padding: 0 12rpx; font-size: 19rpx; }
.preparation-project-list { padding: 10rpx 12rpx 14rpx; display: grid; gap: 10rpx; background: #f8fbff; }
.preparation-project-group { overflow: hidden; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; }
.preparation-mold-list { padding: 8rpx; display: grid; gap: 8rpx; background: #f1f5f9; }
.preparation-mold-group { overflow: hidden; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; }
.preparation-group-head { min-height: 66rpx; padding: 8rpx 12rpx; display: flex; align-items: center; gap: 8rpx; box-sizing: border-box; }
.preparation-group-head checkbox { flex: 0 0 auto; transform: scale(.78); }
.preparation-group-head.mold-head { min-height: 58rpx; background: #f8fafc; }
.preparation-group-toggle { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8rpx; color: #64748b; font-size: 19rpx; }
.preparation-group-toggle > view { flex: 1; min-width: 0; }
.preparation-group-toggle > text { flex: 0 0 auto; white-space: nowrap; }
.preparation-group-label { display: inline; margin-right: 8rpx; color: #64748b; font-size: 18rpx; }
.preparation-group-value { color: #172033; font-size: 22rpx; line-height: 1.3; font-weight: 900; word-break: break-word; }
.preparation-shift-list { padding: 10rpx 12rpx 14rpx; display: grid; gap: 10rpx; background: #f8fbff; }
.preparation-shift-group { overflow: hidden; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; }
.preparation-shift-head { min-height: 64rpx; padding: 8rpx 12rpx; display: flex; align-items: center; justify-content: space-between; gap: 8rpx; box-sizing: border-box; }
.preparation-shift-head > checkbox { flex: 0 0 auto; transform: scale(.78); }
.preparation-shift-toggle { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 8rpx; }
.preparation-shift-toggle > view { min-width: 0; display: flex; align-items: baseline; gap: 8rpx; flex-wrap: wrap; }
.preparation-shift-label { color: #64748b; font-size: 18rpx; }
.preparation-shift-value { color: #172033; font-size: 22rpx; font-weight: 900; }
.preparation-shift-urgent { padding: 3rpx 8rpx; border: 1rpx solid #fecaca; border-radius: 999rpx; background: #fef2f2; color: #dc2626; font-size: 17rpx; font-weight: 900; }
.preparation-shift-summary { color: #64748b; font-size: 19rpx; }
.preparation-item-list { border-top: 1rpx solid #dbe4ef; background: #fff; }
.preparation-item-list .task-material-row { min-height: 108rpx; }
.preparation-part-group { overflow: hidden; border-top: 1rpx solid #e2e8f0; background: #fff; }
.preparation-part-group:first-child { border-top: 0; }
.preparation-group-head.part-head { min-height: 62rpx; background: #eef6ff; }
.preparation-part-item-list { border-top: 1rpx solid #dbe4ef; background: #fff; }
.machine-transfer-switcher { display: grid; gap: 8rpx; padding: 10rpx 12rpx; border-bottom: 1rpx solid #dbe4ef; background: #fff; }
.machine-transfer-switch-row { min-width: 0; display: flex; align-items: center; gap: 10rpx; }
.machine-transfer-switch-row > text { flex: 0 0 auto; width: 56rpx; color: #64748b; font-size: 19rpx; font-weight: 800; }
.machine-transfer-switch-options { flex: 1; min-width: 0; white-space: nowrap; }
.machine-transfer-switch-options-inner { display: inline-flex; gap: 8rpx; padding-right: 8rpx; }
.machine-transfer-switch-options button { height: 42rpx; min-height: 42rpx; margin: 0; padding: 0 15rpx; border: 1rpx solid #bfdbfe; border-radius: 21rpx; background: #fff; color: #2563eb; font-size: 19rpx; line-height: 42rpx; white-space: nowrap; }
.machine-transfer-switch-options button.active { border-color: #2563eb; background: #2563eb; color: #fff; }
.machine-transfer-project-list { background: #f8fbff; }
.machine-transfer-record-list { border-top: 1rpx solid #dbe4ef; background: #fff; }
.machine-transfer-record { padding: 14rpx; display: flex; align-items: flex-start; gap: 10rpx; border-bottom: 1rpx solid #edf2f7; box-sizing: border-box; }
.machine-transfer-record:last-child { border-bottom: 0; }
.machine-transfer-record-main { flex: 1; min-width: 0; }
.machine-transfer-field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); border: 1rpx solid #e2e8f0; border-radius: 8rpx; overflow: hidden; }
.machine-transfer-field-grid view { min-width: 0; padding: 9rpx 10rpx; border-right: 1rpx solid #e2e8f0; border-bottom: 1rpx solid #e2e8f0; box-sizing: border-box; }
.machine-transfer-field-grid view:nth-child(2n) { border-right: 0; }
.machine-transfer-field-grid view:nth-last-child(-n + 2) { border-bottom: 0; }
.machine-transfer-field-grid text { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.machine-transfer-field-grid text:first-child { color: #64748b; font-size: 18rpx; line-height: 1.3; }
.machine-transfer-field-grid text:last-child { margin-top: 4rpx; color: #172033; font-size: 20rpx; line-height: 1.3; font-weight: 800; }
.machine-transfer-detail { margin-top: 9rpx; padding: 9rpx 10rpx; border: 1rpx solid #e2e8f0; border-radius: 8rpx; background: #f8fafc; display: grid; grid-template-columns: 96rpx minmax(0, 1fr); gap: 4rpx 8rpx; box-sizing: border-box; }
.machine-transfer-detail text { min-width: 0; color: #172033; font-size: 19rpx; line-height: 1.35; word-break: break-word; }
.machine-transfer-detail text:first-child { grid-row: span 2; color: #64748b; font-weight: 800; }
.machine-transfer-detail text:last-child { color: #2563eb; }
.outsource-process-list { padding: 10rpx 12rpx 14rpx; display: grid; gap: 10rpx; background: #f8fbff; }
.outsource-process-group { overflow: hidden; border: 1rpx solid #bbf7d0; border-radius: 12rpx; background: #fff; }
.outsource-process-head { min-height: 78rpx; padding: 10rpx 12rpx; display: flex; align-items: center; gap: 9rpx; background: #f0fdf4; box-sizing: border-box; }
.outsource-process-head checkbox { flex: 0 0 auto; transform: scale(.78); }
.outsource-process-title { flex: 1; min-width: 0; }
.outsource-process-title text { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.outsource-process-title text:first-child { color: #166534; font-size: 22rpx; font-weight: 900; }
.outsource-process-title text:last-child { margin-top: 3rpx; color: #4b7a60; font-size: 18rpx; }
.outsource-process-side { flex: 0 0 98rpx; display: grid; justify-items: stretch; gap: 5rpx; }
.outsource-process-side > text { color: #166534; font-size: 18rpx; font-weight: 900; text-align: center; }
.outsource-process-progress { height: 10rpx; overflow: hidden; border-radius: 999rpx; background: #dcfce7; }
.outsource-process-progress view { height: 100%; border-radius: inherit; background: #4ade80; }
.outsource-project-trigger { min-width: 98rpx; height: 38rpx; min-height: 38rpx; margin: 0; padding: 0 8rpx; border: 1rpx solid #86efac; border-radius: 7rpx; background: #fff; color: #15803d; font-size: 17rpx; line-height: 38rpx; }
.outsource-process-toggle { flex: 0 0 auto; padding: 8rpx 0 8rpx 4rpx; }
.outsource-process-body { border-top: 1rpx solid #bbf7d0; background: #fff; }
.outsource-process-section { border-top: 1rpx solid #dcfce7; }
.outsource-process-section:first-child { border-top: 0; }
.outsource-process-section-title { min-height: 58rpx; padding: 0 14rpx; display: flex; align-items: center; justify-content: space-between; gap: 10rpx; color: #334155; font-size: 20rpx; font-weight: 900; box-sizing: border-box; }
.outsource-process-empty { padding: 18rpx 14rpx; color: #94a3b8; font-size: 20rpx; text-align: center; }
.outsource-transfer-record { padding: 14rpx; display: flex; align-items: flex-start; gap: 10rpx; border-top: 1rpx solid #edf2f7; box-sizing: border-box; }
.outsource-completed-record { margin: 0 14rpx 14rpx; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); border: 1rpx solid #e2e8f0; border-radius: 8rpx; overflow: hidden; }
.outsource-completed-record view { min-width: 0; padding: 9rpx 10rpx; border-right: 1rpx solid #e2e8f0; border-bottom: 1rpx solid #e2e8f0; box-sizing: border-box; }
.outsource-completed-record view:nth-child(2n) { border-right: 0; }
.outsource-completed-record view:last-child { border-bottom: 0; }
.outsource-completed-record text { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.outsource-completed-record text:first-child { color: #64748b; font-size: 18rpx; }
.outsource-completed-record text:last-child { margin-top: 4rpx; color: #172033; font-size: 19rpx; font-weight: 800; }
.task-material-empty { min-height: 120rpx; padding: 42rpx 16rpx; color: #334155; font-size: 22rpx; line-height: 1.4; text-align: center; box-sizing: border-box; }
.task-material-row { min-height: 116rpx; margin: 0; padding: 16rpx; display: grid; grid-template-columns: 46rpx minmax(0, 1fr) auto; align-items: flex-start; gap: 10rpx; border: 0; border-bottom: 1rpx solid #edf2f7; border-radius: 0; background: #fff; box-shadow: none; }
.task-material-row:last-of-type { border-bottom: 0; }
.task-checkbox { width: 40rpx; margin-top: 4rpx; transform: scale(.82); }
.task-checkbox-placeholder { width: 40rpx; height: 40rpx; }
.task-material-main { grid-column: 2 / -1; }
.task-material-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 10rpx; }
.task-material-title { color: #172033; font-size: 23rpx; line-height: 1.35; font-weight: 900; }
.task-material-detail { margin-top: 7rpx; color: #64748b; font-size: 20rpx; line-height: 1.45; }
.task-material-state { max-width: 132rpx; padding: 6rpx 9rpx; border-radius: 8rpx; background: #eef6ff; color: #1d4ed8; font-size: 18rpx; font-weight: 900; }
.task-material-state.inline { flex: 0 0 auto; max-width: 140rpx; text-align: center; }
.task-material-table { margin-top: 10rpx; border: 1rpx solid #edf2f7; border-radius: 10rpx; overflow: hidden; background: #fff; }
.task-material-table view { min-height: 48rpx; display: grid; grid-template-columns: 132rpx minmax(0, 1fr); border-bottom: 1rpx solid #edf2f7; }
.task-material-table view:last-child { border-bottom: 0; }
.task-material-table text { min-width: 0; padding: 10rpx 12rpx; color: #172033; font-size: 20rpx; line-height: 1.35; word-break: break-word; overflow-wrap: anywhere; }
.task-material-table text:first-child { background: #f8fafc; color: #64748b; font-weight: 800; }
.task-material-table text:last-child { font-weight: 800; }
.task-material-link-row { cursor: pointer; }
.task-material-link { color: #2563eb!important; text-decoration: underline; text-underline-offset: 3rpx; }
.task-action-footer { min-height: 76rpx; margin: 0; padding: 12rpx 16rpx; border-top: 1rpx solid #e7edf5; background: #f8fbff; }
.task-action.primary { height: 52rpx; min-height: 52rpx; min-width: 118rpx; border-radius: 9rpx; background: #7da2f8; border-color: #7da2f8; box-shadow: none; }
.task-action.primary:not([disabled]) { background: #2563eb; border-color: #2563eb; box-shadow: 0 8rpx 18rpx rgba(37,99,235,.18); }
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
.material-line-card.disabled { opacity: .58; }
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
.material-table-scroll { width: 100%; }
.material-table { min-width: 980rpx; border-radius: 10rpx; overflow: hidden; }
.material-table-row { display: grid; grid-template-columns: 70rpx 72rpx 1.4fr 1.4fr 1.45fr 100rpx 100rpx 220rpx; min-height: 76rpx; border-bottom: 1rpx solid #dbe4ef; background: #fff; }
.material-table-row:last-child { border-bottom: 0; }
.material-table-head { min-height: 62rpx; background: #f1f5f9; color: #334155; font-weight: 900; }
.material-table-cell { min-width: 0; padding: 16rpx 14rpx; border-right: 1rpx solid #dbe4ef; color: #172033; font-size: 21rpx; line-height: 1.35; word-break: break-word; box-sizing: border-box; display: flex; align-items: center; }
.material-table-cell:last-child { border-right: 0; }
.checkbox-cell { justify-content: center; padding: 0; }
.strong-cell { font-weight: 800; }
.material-detail-footer { flex: 0 0 auto; padding: 16rpx 22rpx 20rpx; border-top: 1rpx solid #e2e8f0; background: #fff; display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }
.material-detail-footer text { flex: 1; min-width: 0; color: #475569; font-size: 21rpx; line-height: 1.35; word-break: break-word; }
.material-detail-footer button { min-width: 130rpx; }
.material-detail-confirm.readonly { background: #3f7f6a; border-color: #3f7f6a; box-shadow: none; }
.history-panel { margin: 18rpx 0 0; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; overflow: hidden; }
.history-tag-row { padding: 16rpx 20rpx 0; display: flex; flex-wrap: wrap; gap: 8rpx; }
.history-panel-head { padding: 18rpx 20rpx; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; border-bottom: 1rpx solid #e2e8f0; }
.history-title { display: block; color: #0f172a; font-size: 27rpx; font-weight: 900; }
.history-subtitle { display: block; margin-top: 5rpx; color: #64748b; font-size: 20rpx; }
.history-count { flex: 0 0 auto; color: #64748b; font-size: 20rpx; }
.history-group { margin: 14rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; overflow: hidden; }
.history-group-head { min-height: 64rpx; padding: 0 14rpx; display: flex; align-items: center; justify-content: space-between; gap: 10rpx; background: #f8fafc; }
.history-group-head text:first-child { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.history-group-head text:last-child { color: #64748b; font-size: 20rpx; }
.history-row { min-width: 0; padding: 14rpx; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; border-top: 1rpx solid #e2e8f0; }
.history-row-main { flex: 1; min-width: 0; }
.history-action, .history-meta, .history-row-result text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.history-action { color: #0f172a; font-size: 21rpx; font-weight: 900; }
.history-meta { margin-top: 5rpx; color: #64748b; font-size: 19rpx; }
.history-row-result { flex: 0 0 150rpx; min-width: 0; text-align: right; }
.history-row-result text:first-child { color: #2563eb; font-size: 20rpx; font-weight: 800; }
.history-row-result .history-result-done { color: #2563eb; }
.history-row-result .history-result-confirmed { color: #0f766e; }
.history-row-result text:last-child { margin-top: 5rpx; color: #94a3b8; font-size: 18rpx; }
.history-timeline-panel { margin-top: 22rpx; }
.history-timeline { padding: 14rpx; background: #f8fafc; }
.history-day { display: block; }
.history-day + .history-day { margin-top: 12rpx; }
.history-day-marker { min-height: 66rpx; padding: 0 14rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #f8fbff; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; box-sizing: border-box; }
.history-day-marker > view { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 10rpx; }
.history-day-marker text { display: block; min-width: 0; }
.history-day-marker text:first-child { color: #0f172a; font-size: 24rpx; font-weight: 900; }
.history-day-marker text:last-child { color: #64748b; font-size: 20rpx; }
.history-day-items { position: relative; min-width: 0; padding: 12rpx 0 0; }
.history-day-items::before { display: none; }
.history-timeline-item { position: relative; min-width: 0; padding: 0 0 12rpx; }
.history-timeline-item:last-child { padding-bottom: 0; }
.history-dot { display: none; }
.history-event { position: relative; padding: 14rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; box-shadow: 0 4rpx 12rpx rgba(15,23,42,.035); }
.history-event-head { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; }
.history-event-head .history-action { flex: 1; min-width: 0; }
.history-status { flex: 0 0 auto; padding: 4rpx 9rpx; border-radius: 999rpx; font-size: 18rpx; font-weight: 900; }
.history-status.history-result-done { color: #2563eb; background: #eff6ff; }
.history-status.history-result-confirmed { color: #0f766e; background: #ecfdf5; }
.history-event .history-meta { margin-top: 8rpx; }
.history-event-time { display: block; margin-top: 8rpx; color: #94a3b8; font-size: 18rpx; }
.history-field-grid { margin-top: 12rpx; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8rpx; }
.history-field-grid view { min-width: 0; padding: 9rpx 10rpx; border: 1rpx solid #edf2f7; border-radius: 9rpx; background: #f8fafc; box-sizing: border-box; }
.history-field-grid text { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.history-field-grid text:first-child { color: #64748b; font-size: 18rpx; line-height: 1.25; }
.history-field-grid text:last-child { margin-top: 4rpx; color: #172033; font-size: 20rpx; line-height: 1.35; font-weight: 800; }
.history-field-grid .history-material-link { grid-column: 1 / -1; }
.history-field-grid .history-material-link text:last-child { white-space: normal; word-break: break-word; overflow-wrap: anywhere; }
.finished-inbound-switcher { display: grid; gap: 8rpx; padding: 12rpx 14rpx; border-bottom: 1rpx solid #dbe4ef; background: #fff; }
.finished-inbound-switch-row { min-width: 0; display: flex; align-items: center; gap: 10rpx; }
.finished-inbound-switch-row > text { flex: 0 0 auto; width: 56rpx; color: #64748b; font-size: 19rpx; font-weight: 800; }
.finished-inbound-switch-options { flex: 1; min-width: 0; white-space: nowrap; }
.finished-inbound-switch-options-inner { display: inline-flex; gap: 8rpx; padding-right: 8rpx; }
.finished-inbound-switch-options button { height: 42rpx; min-height: 42rpx; margin: 0; padding: 0 15rpx; border: 1rpx solid #bfdbfe; border-radius: 21rpx; background: #fff; color: #2563eb; font-size: 19rpx; line-height: 42rpx; white-space: nowrap; }
.finished-inbound-switch-options button.active { border-color: #2563eb; background: #2563eb; color: #fff; }
.finished-inbound-project-list { padding: 10rpx 12rpx 14rpx; display: grid; gap: 10rpx; background: #f8fbff; }
.finished-inbound-project-group { overflow: hidden; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; }
.finished-inbound-mold-list { padding: 8rpx; display: grid; gap: 8rpx; background: #f1f5f9; }
.finished-inbound-mold-group { overflow: hidden; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; }
.finished-inbound-group-head { min-height: 66rpx; padding: 8rpx 12rpx; display: flex; align-items: center; gap: 8rpx; box-sizing: border-box; }
.finished-inbound-group-head checkbox { flex: 0 0 auto; transform: scale(.78); }
.finished-inbound-group-head.mold-head { min-height: 58rpx; background: #f8fafc; }
.finished-inbound-group-toggle { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8rpx; color: #64748b; font-size: 19rpx; }
.finished-inbound-group-toggle > view { flex: 1; min-width: 0; }.finished-inbound-group-toggle > text { flex: 0 0 auto; white-space: nowrap; }
.finished-inbound-group-label { display: inline; margin-right: 8rpx; color: #64748b; font-size: 18rpx; }
.finished-inbound-group-value { color: #172033; font-size: 22rpx; line-height: 1.3; font-weight: 900; word-break: break-word; }
.finished-inbound-item-list { border-top: 1rpx solid #dbe4ef; background: #fff; }
.finished-inbound-item { padding: 14rpx; display: flex; align-items: flex-start; gap: 10rpx; border-bottom: 1rpx solid #edf2f7; box-sizing: border-box; }
.finished-inbound-item:last-child { border-bottom: 0; }
.finished-inbound-item > checkbox { flex: 0 0 auto; margin-top: 3rpx; transform: scale(.78); }
.finished-inbound-item-main { flex: 1; min-width: 0; }
.finished-inbound-item-title { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; }
.finished-inbound-item-title text:first-child { min-width: 0; color: #172033; font-size: 22rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }
.finished-inbound-item-title text:last-child { flex: 0 0 auto; padding: 4rpx 9rpx; border-radius: 999rpx; background: #eef6ff; color: #2563eb; font-size: 18rpx; font-weight: 900; }
.finished-inbound-item-fields { margin-top: 10rpx; border: 1rpx solid #e2e8f0; border-radius: 8rpx; overflow: hidden; }
.finished-inbound-item-fields view { min-height: 46rpx; display: grid; grid-template-columns: 168rpx minmax(0, 1fr); border-bottom: 1rpx solid #e2e8f0; }
.finished-inbound-item-fields view:last-child { border-bottom: 0; }
.finished-inbound-item-fields text { min-width: 0; padding: 9rpx 10rpx; color: #172033; font-size: 19rpx; line-height: 1.35; word-break: break-word; overflow-wrap: anywhere; }
.finished-inbound-item-fields text:first-child { background: #f8fafc; color: #64748b; font-weight: 800; }
.finished-inbound-item-fields text:last-child { font-weight: 800; }
</style>
