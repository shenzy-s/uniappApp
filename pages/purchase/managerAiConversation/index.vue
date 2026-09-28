<template>
  <view class="page">
    <workbench-reminder />

    <role-ai-workbench-header
      :title="pageTitle"
      subtitle="采购主管工作台"
      :active-mode="currentMode"
      :mode-items="managerModeItems"
      mode-variant="supplier"
      @open-drawer="openSessionDrawer"
      @change-mode="changeMode"
    >
      <template #notification><agent-notification-bell role-resident="purchase_manager" /></template>
    </role-ai-workbench-header>

    <scroll-view class="content-scroll" scroll-y :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="content-inner">
        <view v-if="currentMode === PAGE_MODE.TODO" class="todo-page">
          <view class="page-title-row">
            <text class="view-title">采购主管待办事项</text>
          </view>

          <view class="manager-dashboard-toolbar">
            <picker :range="managerQuickLocateOptions" range-key="label" :value="managerQuickLocateIndex" @change="changeManagerQuickLocate">
              <view class="manager-toolbar-picker"><uni-icons type="location" size="15" color="#334155" /><text class="manager-toolbar-picker-label">快速定位：{{ selectedManagerQuickLocate.label }}</text><uni-icons class="manager-toolbar-caret" type="bottom" size="13" color="#64748b" /></view>
            </picker>
            <view class="manager-date-range">
              <view class="manager-date-range-icon"><uni-icons type="calendar" size="16" color="#2563eb" /></view>
              <picker mode="date" :value="managerDateFrom" :end="managerDateTo" @change="changeManagerDateFrom">
                <view class="manager-date-range-field">
                  <text class="manager-date-range-label">开始日期</text>
                  <text :class="['manager-date-range-value', { placeholder: !managerDateFrom }]">{{ managerDateFrom || '不限' }}</text>
                </view>
              </picker>
              <text class="manager-date-range-sep">至</text>
              <picker mode="date" :value="managerDateTo" :start="managerDateFrom" @change="changeManagerDateTo">
                <view class="manager-date-range-field">
                  <text class="manager-date-range-label">结束日期</text>
                  <text :class="['manager-date-range-value', { placeholder: !managerDateTo }]">{{ managerDateTo || '不限' }}</text>
                </view>
              </picker>
              <button v-if="managerDateFrom || managerDateTo" class="manager-date-range-clear" @click="clearManagerDates"><uni-icons type="clear" size="14" color="#64748b" /></button>
            </view>
            <button class="manager-toolbar-refresh app-refresh-button" :disabled="dashboardRefreshing" @click="refreshTodoPage"><uni-icons type="refreshempty" size="15" color="#334155" /><text>{{ dashboardRefreshing ? '刷新中' : '刷新数据' }}</text></button>
          </view>

          <scroll-view class="manager-summary-scroll" scroll-x :show-scrollbar="false">
            <view class="manager-summary-grid">
              <view v-for="item in managerSummaryCards" :key="item.key" :class="['manager-summary-card', `tone-${item.tone}`]">
                <text>{{ item.label }}</text>
                <text>{{ item.subtitle }}</text>
                <text>{{ item.count }}</text>
              </view>
            </view>
          </scroll-view>

          <view id="manager-dashboard-approval" class="panel web-todo-panel">
            <view class="panel-head">
              <view class="panel-heading-copy"><text class="panel-title">采购主管审批</text><text class="panel-subtitle">{{ purchaseManagerApprovalCount ? `采购主管审批待处理 ${purchaseManagerApprovalCount} / ${purchaseManagerApprovalCount}` : '采购主管审批暂无待处理审批' }}</text></view>
              <button class="panel-refresh app-refresh-button" :disabled="purchaseManagerApprovalLoading" @click="refreshPurchaseManagerApprovals"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
            </view>
            <view v-if="approvalError" class="state-card error"><text>{{ approvalError }}</text><button @click="loadApprovalInbox">重试</button></view>
            <view v-else-if="approvalLoading && !approvalRows.length" class="state-card">正在读取 ERP 审批任务...</view>
            <view v-if="visibleApprovalRows.length" class="card-list">
              <button v-for="row in visibleApprovalRows" :key="approvalKey(row)" :class="['business-card', 'approval-card', { disabled: !canOpenApproval(row) }]" :disabled="!canOpenApproval(row)" @click="openApprovalDetail(row)">
                <view class="approval-card-head">
                  <view class="approval-no-wrap"><text class="approval-card-eyebrow">订单号</text><text class="business-no">{{ approvalNo(row) }}</text></view>
                  <text class="status-pill">{{ approvalStatus(row) }}</text>
                </view>
                <view class="card-foot approval-card-foot"><text>{{ canOpenApproval(row) ? '点击进入审批' : approvalCardHint(row) }}</text><view v-if="canOpenApproval(row)" class="approval-arrow"><uni-icons type="right" size="15" color="#2563eb" /></view></view>
              </button>
            </view>
            <view v-if="purchaseManagerReconcileTasks.length" class="approval-supplement">
              <view class="approval-supplement-title">
                <view><text>对账审核</text><text>采购主管对账确认及供应商异议复核</text></view>
                <text>{{ purchaseManagerReconcileTasks.length }} 项</text>
              </view>
              <view class="reconcile-workflow-task-list">
                <view v-for="task in purchaseManagerReconcileTasks" :key="roleTaskKey(task)" class="reconcile-workflow-task-card" @click="openReconcileWorkflowPreview(task)">
                  <view class="reconcile-workflow-task-head">
                    <view>
                      <text>{{ reconcileWorkflowBusinessTitle(task) }}</text>
                      <text>{{ reconcileWorkflowStepName(task) }}：{{ reconcileWorkflowStatementNo(task) }}</text>
                    </view>
                    <view>
                      <text class="status-pill ai">{{ roleTaskStatusLabel(task) }}</text>
                      <text class="status-pill">对账审核</text>
                      <button class="reconcile-workflow-preview-btn" :disabled="reconcileWorkflowTaskLoading(task)" @click.stop="openReconcileWorkflowPreview(task)">
                        <uni-icons type="eye" size="15" color="#2563eb" />
                        <text>{{ reconcileWorkflowTaskLoading(task) ? '读取中' : '查看明细' }}</text>
                      </button>
                    </view>
                  </view>
                  <text class="reconcile-workflow-task-summary">{{ roleTaskSummary(task) }}</text>
                  <view class="reconcile-workflow-meta">
                    <view><text>对账单</text><text>{{ reconcileWorkflowStatementNo(task) }}</text></view>
                    <view><text>当前节点</text><text>{{ reconcileWorkflowActiveStepName(task) }}</text></view>
                    <view><text>复核范围</text><text>{{ reconcileWorkflowScopeLabel(task) }}</text></view>
                    <view><text>数据来源</text><text>ERP 实时工作流</text></view>
                  </view>
                  <view v-if="reconcileWorkflowWholeDisputeComparison(task)" class="reconcile-dispute-review-note">
                    <text>供应商整单复议</text>
                    <text>
                      {{ formatReconcileAmount(reconcileWorkflowWholeDisputeComparison(task).beforeAmount, 'CNY') }}
                      {{ reconcileWorkflowWholeDisputeComparison(task).differenceAmount < 0 ? '−' : '+' }}
                      {{ formatReconcileAmount(Math.abs(reconcileWorkflowWholeDisputeComparison(task).differenceAmount), 'CNY') }}
                      = {{ formatReconcileAmount(reconcileWorkflowWholeDisputeComparison(task).proposedAmount, 'CNY') }}
                    </text>
                    <text>同意异议后将按期望最终金额生成新修订。</text>
                  </view>
                  <view v-if="reconcileWorkflowTaskError(task)" class="state-card error">{{ reconcileWorkflowTaskError(task) }}</view>
                  <view class="reconcile-workflow-actions">
                    <button :disabled="reconcileWorkflowTaskSubmitting(task) || reconcileWorkflowTaskLoading(task)" @click.stop="approveReconcileWorkflowTask(task)">{{ reconcileWorkflowApproveLabel(task) }}</button>
                    <button :disabled="reconcileWorkflowTaskSubmitting(task) || reconcileWorkflowTaskLoading(task)" @click.stop="openReconcileWorkflowReject(task)">{{ reconcileWorkflowRejectLabel(task) }}</button>
                  </view>
                </view>
              </view>
            </view>
            <view v-if="roleTaskError" class="state-card error"><text>{{ roleTaskError }}</text><button @click="loadRoleTasks">重试</button></view>
            <view v-else-if="roleTaskLoading && !purchaseManagerReconcileTasks.length" class="state-card">正在读取对账审核任务...</view>
            <view v-if="!purchaseManagerApprovalLoading && !approvalError && !roleTaskError && !purchaseManagerApprovalCount" class="web-empty-state">
              <uni-icons type="paperclip" size="19" color="#64748b" />
              <view><text>暂无待办任务</text><text>当前角色没有需要及时处理的审批任务。</text></view>
            </view>
          </view>

          <view v-if="showManagerPurchaseWorkbench" id="manager-dashboard-workbench" class="panel manager-workbench-panel">
            <view class="panel-head">
              <view class="panel-heading-copy">
                <text class="panel-title">模具采购待办</text>
                <text class="panel-subtitle">{{ managerWorkbenchSubtitle }}</text>
              </view>
              <button class="panel-refresh app-refresh-button" :disabled="workbenchLoading" @click="loadPurchaseWorkbenchRows">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
            <view class="manager-workbench-search-row">
              <view class="manager-workbench-search"><uni-icons type="search" size="16" color="#2563eb" /><input v-model="managerWorkbenchKeyword" class="manager-workbench-search-input" confirm-type="search" placeholder="输入模具号，搜索全部采购待办" @confirm="applyManagerWorkbenchFilters" /><button v-if="managerWorkbenchKeyword" class="manager-workbench-clear" @click="clearManagerWorkbenchKeyword"><uni-icons type="clear" size="15" color="#64748b" /></button></view>
              <picker :range="managerWorkbenchStatusItems" range-key="label" :value="managerWorkbenchStatusIndex" @change="changeManagerWorkbenchStatus"><view class="manager-workbench-status-picker"><text class="manager-workbench-status-label">任务状态</text><text class="manager-workbench-status-value">{{ selectedManagerWorkbenchStatus.label }}</text><uni-icons class="manager-workbench-status-caret" type="bottom" size="13" color="#64748b" /></view></picker>
            </view>
            <scroll-view class="manager-workbench-category-scroll" scroll-x :show-scrollbar="false"><view class="manager-workbench-category-row"><button v-for="item in managerWorkbenchStatusItems" :key="item.value" :class="['manager-workbench-category', { active: selectedManagerWorkbenchStatus.value === item.value }]" @click="selectManagerWorkbenchStatus(item.value)"><text class="manager-workbench-category-label">{{ item.label }}</text><text class="manager-workbench-category-count">{{ item.count }}</text></button></view></scroll-view>
            <view v-if="workbenchError" class="state-card error"><text>{{ workbenchError }}</text><button @click="loadPurchaseWorkbenchRows">重试</button></view>
            <view v-else-if="workbenchLoading && !purchaseWorkbenchGroups.length" class="state-card">正在读取采购主管待办...</view>
            <view v-else-if="!visiblePurchaseWorkbenchGroups.length" class="manager-workbench-empty">
              <text>当前没有待处理采购待办</text>
              <text>{{ managerWorkbenchKeyword ? '没有找到匹配的模具号、采购任务或报价。' : '当前还没有可展示的订单、采购任务或报价。' }}</text>
            </view>
            <view v-else class="manager-workbench-groups">
              <view v-for="group in visiblePurchaseWorkbenchGroups" :key="group.key" class="manager-workbench-group">
                <button class="manager-workbench-group-head" @click="toggleWorkbenchGroup(group)">
                  <uni-icons :type="workbenchGroupExpanded(group) ? 'bottom' : 'right'" size="16" color="#475569" />
                  <view class="manager-workbench-group-copy">
                    <text>{{ group.label }}</text>
                    <text>{{ workbenchGroupProgress(group) }}</text>
                  </view>
                  <text :class="['status-pill', workbenchTone(group.tone)]">{{ group.status }}</text>
                </button>
                <view v-if="workbenchGroupExpanded(group)" class="manager-workbench-row-list">
                  <button v-for="row in group.rows" :key="row.key" class="manager-workbench-row" @click="openWorkbenchOrder(row)">
                    <view class="manager-workbench-row-copy">
                      <text>{{ workbenchRequestNo(row) }}</text>
                      <text>{{ row.workbenchTypeLabel || '采购任务' }} · {{ workbenchRowMeta(row) }}</text>
                    </view>
                    <text :class="['status-pill', workbenchTone(row.tone)]">{{ row.status }}</text>
                  </button>
                </view>
              </view>
            </view>
          </view>

          <purchase-manager-exception-workbench
            v-if="managerExceptionLoading || managerExceptionError || managerExceptionRows.length || managerExceptionArchivedRows.length"
            :items="managerExceptionRows"
            :archived-items="managerExceptionArchivedRows"
            :launch-orders="managerExceptionLaunchOrders"
            :loading="managerExceptionLoading"
            :error="managerExceptionError"
            :warning="managerExceptionWarning"
            :submitting-key="managerExceptionSubmittingKey"
            @refresh="loadManagerExceptionTodos()"
            @submit="submitManagerExceptionApproval"
          />

          <view id="manager-dashboard-history" class="panel approval-history-panel-mobile">
            <view class="panel-head">
              <view class="panel-heading-copy"><view class="panel-title-with-icon"><view class="panel-title-icon history"><uni-icons type="reload" size="16" color="#2563eb" /></view><view class="panel-title-copy"><text class="panel-title">已处理记录</text><text class="panel-subtitle">本人已处理的审批及处理意见</text></view></view></view>
              <button class="small-outline-btn app-refresh-button" :disabled="approvalHistoryLoading" @click="loadApprovalHistory"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
            </view>
            <view v-if="approvalHistoryRows.length" class="approval-history-search"><uni-icons type="search" size="15" color="#64748b" /><input v-model="approvalHistoryKeyword" class="approval-history-search-input" confirm-type="search" placeholder="搜索单号、标题、节点或审批意见" /><button v-if="approvalHistoryKeyword" class="approval-history-search-clear" @click="approvalHistoryKeyword = ''"><uni-icons type="clear" size="14" color="#64748b" /></button></view>
            <view v-if="approvalHistoryError" class="state-card error"><text>{{ approvalHistoryError }}</text><button @click="loadApprovalHistory">重试</button></view>
            <view v-else-if="approvalHistoryLoading && !approvalHistoryRows.length" class="state-card">正在读取审批已处理记录...</view>
            <view v-else-if="!approvalHistoryRows.length" class="web-empty-state"><uni-icons type="reload" size="19" color="#64748b" /><view><text>暂时没有已处理的审批记录。</text><text>审批完成后会按当前采购主管身份同步到此处。</text></view></view>
            <view v-else-if="!visibleApprovalHistoryRows.length" class="web-empty-state"><uni-icons type="search" size="19" color="#64748b" /><view><text>没有找到匹配的审批记录。</text><text>请调整搜索关键词或日期范围。</text></view></view>
            <view v-else class="approval-history-list-mobile">
              <view v-for="item in visibleApprovalHistoryRows" :key="approvalHistoryKey(item)" class="approval-history-card-mobile" @click="openApprovalHistoryDetail(item)">
                <view class="approval-history-card-head"><view class="approval-history-card-badges"><view :class="['approval-history-action', `tone-${approvalHistoryTone(item)}`]"><uni-icons v-if="approvalHistoryTone(item) === 'success'" type="checkmarkempty" size="13" color="#15803d" /><uni-icons v-else-if="approvalHistoryTone(item) === 'danger'" type="closeempty" size="13" color="#b91c1c" /><text>{{ approvalHistoryActionLabel(item) }}</text></view><text class="approval-history-type">{{ approvalHistoryBusinessType(item) }}</text></view><text class="approval-history-time">{{ formatDate(item.actionTime || item.action_time) }}</text></view>
                <view class="approval-history-title-row">
                  <text class="approval-history-title">{{ approvalHistoryTitle(item) }}</text>
                  <button class="approval-history-detail-entry" @click.stop="openApprovalHistoryDetail(item)"><text>详情</text><uni-icons type="right" size="15" color="#2563eb" /></button>
                </view>
                <text class="approval-history-meta">{{ approvalHistoryBusinessNo(item) }} · 节点：{{ approvalHistoryNode(item) }}<text v-if="approvalHistoryInitiator(item)"> · 发起人：{{ approvalHistoryInitiator(item) }}</text></text>
                <text :class="['approval-history-comment', { muted: !approvalHistoryComment(item) }]">{{ approvalHistoryComment(item) ? '审批意见：' + approvalHistoryComment(item) : '未填写审批意见' }}</text>
              </view>
            </view>
          </view>

          <view v-if="purchaseManagerOtherTasks.length" class="panel web-todo-panel">
            <view class="panel-head">
              <view class="panel-heading-copy"><text class="panel-title">当前待办任务</text><text class="panel-subtitle">{{ `${purchaseManagerOtherTasks.length} 项需要处理` }}</text></view>
              <button class="small-outline-btn app-refresh-button" :disabled="roleTaskLoading" @click="loadRoleTasks"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
            </view>
            <view v-if="roleTaskStats.total" class="role-task-stats">
              <view class="role-task-stat"><text>待处理</text><text>{{ roleTaskStats.pending }}</text></view>
              <view class="role-task-stat"><text>处理中</text><text>{{ roleTaskStats.inProgress }}</text></view>
              <view class="role-task-stat"><text>外部等待</text><text>{{ roleTaskStats.waitingExternal }}</text></view>
            </view>
            <view class="role-task-groups">
              <view class="card-list">
                <button v-for="task in purchaseManagerOtherTasks" :key="roleTaskKey(task)" class="business-card role-task-card" @click="openRoleTask(task)">
                  <view class="card-top"><text class="business-no">{{ roleTaskTitle(task) }}</text><text class="status-pill ai">{{ roleTaskStatusLabel(task) }}</text></view>
                  <text class="card-summary">{{ roleTaskSummary(task) }}</text>
                  <view class="meta-grid"><text>类型：{{ roleTaskTypeLabel(task) }}</text><text v-if="roleTaskMonth(task)">账期：{{ roleTaskMonth(task) }}</text><text v-if="roleTaskPartner(task)">对象：{{ roleTaskPartner(task) }}</text></view>
                </button>
              </view>
            </view>
          </view>

          <view id="manager-dashboard-reconcile" class="panel reconcile-launch-panel">
            <view class="panel-head">
              <view class="panel-heading-copy">
                <view class="panel-title-with-icon">
                  <view class="panel-title-icon reconcile"><uni-icons type="wallet" size="16" color="#2f6f5f" /></view>
                  <view class="panel-title-copy">
                    <text class="panel-title">发起对账</text>
                    <text class="panel-subtitle">按顶部日期范围和对账范围筛选，进入明细勾选流水、预览并生成对账单。</text>
                  </view>
                </view>
              </view>
              <view class="reconcile-head-actions">
                <button class="small-outline-btn app-refresh-button" :disabled="reconcileLoading" @click="refreshReconcilePanel"><uni-icons type="refreshempty" size="15" color="#2f6f5f" /><text>刷新</text></button>
              </view>
            </view>
            <view class="reconcile-filter-grid">
              <picker :range="reconcileStatusOptions" range-key="label" :value="reconcileStatusIndex" @change="changeReconcileStatus"><view class="reconcile-filter"><text>状态查询</text><text>{{ selectedReconcileStatus.label }}</text></view></picker>
              <picker v-if="selectedReconcileStatus.value === 'launchable'" :range="reconcileScopeOptions" range-key="label" :value="reconcileScopeIndex" @change="changeReconcileScope"><view class="reconcile-filter"><text>对账范围</text><text>{{ selectedReconcileScope.label }}</text></view></picker>
              <picker v-if="selectedReconcileStatus.value === 'launchable' && selectedReconcileScope.value === 'mold_batch'" :range="reconcileMoldOptions" range-key="label" :value="reconcileMoldIndex" @change="changeReconcileMold"><view class="reconcile-filter"><text>模具</text><text>{{ selectedReconcileMold.label }}</text></view></picker>
              <picker v-if="selectedReconcileStatus.value === 'launchable' && selectedReconcileScope.value === 'mold_batch'" :range="reconcileAssemblyOptions" range-key="label" :value="reconcileAssemblyIndex" @change="changeReconcileAssembly"><view class="reconcile-filter"><text>组装单</text><text>{{ selectedReconcileAssembly.label }}</text></view></picker>
              <picker v-if="selectedReconcileStatus.value === 'launchable'" class="reconcile-assembly-status-picker" :range="reconcileAssemblyStatusOptions" range-key="label" :value="reconcileAssemblyStatusIndex" @change="changeReconcileAssemblyStatus"><view class="reconcile-filter"><text>组装状态</text><text>{{ selectedReconcileAssemblyStatus.label }}</text></view></picker>
            </view>

            <view v-if="reconcileError" class="state-card error"><text>{{ reconcileError }}</text><button @click="refreshReconcilePanel">重试</button></view>
            <view v-if="selectedReconcileStatus.value === 'launchable'" class="reconcile-candidate-section">
              <view class="reconcile-candidate-head">
                <view><text>候选对账单位</text><text>可进入明细查看可发起项和暂不可发起原因。</text></view>
                <text>{{ reconcileCandidateGroups.length }} 个单位 · {{ reconcileEligibleRows.length }} 项可发起</text>
              </view>
              <view v-if="reconcileLoading && !reconcileCandidateGroups.length" class="state-card">正在读取可发起对账单位...</view>
              <view v-else-if="!reconcileCandidateGroups.length" class="state-card empty">{{ reconcileCandidateEmptyText }}</view>
              <view v-else class="reconcile-candidate-grid">
                <button v-for="group in visibleReconcileCandidateGroups" :key="group.partnerId" class="reconcile-candidate-card" @click="openReconcileCandidateGroup(group)">
                  <view class="reconcile-candidate-name"><text>{{ group.partnerName }}</text><text>{{ group.bizTypeSummary }}</text></view>
                  <view class="reconcile-candidate-meta"><text>{{ group.eligibleCount }} 项可发起</text><text v-if="group.blockedCount">{{ group.blockedCount }} 项暂不可发起</text></view>
                  <view class="reconcile-candidate-amount"><text>{{ group.currency }} · {{ group.amountLabel }}</text><text>{{ formatReconcileAmount(group.amount, group.currency) }}</text></view>
                  <view class="reconcile-candidate-action"><text>{{ group.eligibleCount ? '查看明细并选择' : '查看暂不可发起原因' }}</text><uni-icons type="right" size="15" color="#3f7d6d" /></view>
                </button>
              </view>
              <view v-if="reconcileCandidatePageCount > 1" class="reconcile-pagination">
                <text>第 {{ reconcileCandidatePage }} / {{ reconcileCandidatePageCount }} 页 · 共 {{ reconcileCandidateGroups.length }} 个单位</text>
                <view>
                  <button :disabled="reconcileCandidatePage <= 1" @click="reconcileCandidatePage = Math.max(1, reconcileCandidatePage - 1)">上一页</button>
                  <button :disabled="reconcileCandidatePage >= reconcileCandidatePageCount" @click="reconcileCandidatePage = Math.min(reconcileCandidatePageCount, reconcileCandidatePage + 1)">下一页</button>
                </view>
              </view>
            </view>

            <view v-else-if="selectedReconcileStatus.value !== 'launchable'" class="reconcile-status-results">
              <view v-if="reconcileLoading" class="state-card">正在读取对账单状态...</view>
              <view v-else-if="!filteredReconcileStatusRecords.length" class="state-card empty">{{ selectedReconcileStatus.value === 'archived' ? '当前筛选条件下暂无已归档对账单。' : '当前筛选条件下暂无进行中的对账单。' }}</view>
              <button v-for="item in filteredReconcileStatusRecords" :key="item.key" class="business-card role-task-card" @click="openReconcileStatusRecord(item)">
                <view class="card-top"><text class="business-no">{{ item.statementNo || '对账单' }}</text><text class="status-pill ai">{{ item.statusLabel || '处理中' }}</text></view>
                <text class="card-summary">{{ item.partnerName || '对账单位' }} · {{ item.occurredAt ? formatDate(item.occurredAt) : '时间未知' }} · {{ item.detailCount }} 条 · {{ formatReconcileAmount(reconcileStatusDisplayAmount(item), 'CNY') }}</text>
              </button>
            </view>
          </view>

        </view>

        <view v-else-if="currentMode === PAGE_MODE.ORDER" class="order-page">
          <view class="order-search"><uni-icons type="search" size="17" color="#2563eb" /><input v-model="orderQueryDraft" confirm-type="search" placeholder="查询模具、对账单位、采购订单、对账单、采购申请或零件" @confirm="applyOrderQuery" /><button class="query-btn" :disabled="orderLoading" @click="applyOrderQuery">查询</button></view>
          <view class="trace-panel order-center-panel">
            <view class="trace-title-row order-center-title-row">
              <view class="order-center-heading"><text class="panel-title">采购与对账进度</text><text class="panel-subtitle">按模具查看采购订单、接单后的交付进度和对账审批。</text></view>
              <view class="order-center-toolbar">
                <picker :range="orderNodeFilterItems" range-key="label" :value="orderNodeFilterIndex" @change="changeOrderNodeFilter"><view class="order-center-picker"><text>节点</text><text>{{ selectedOrderNodeFilter.label }}</text><uni-icons type="bottom" size="12" color="#64748b" /></view></picker>
                <picker :range="orderShipmentFilterItems" range-key="label" :value="orderShipmentFilterIndex" @change="changeOrderShipmentFilter"><view class="order-center-picker"><text>发货</text><text>{{ selectedOrderShipmentFilter.label }}</text><uni-icons type="bottom" size="12" color="#64748b" /></view></picker>
                <button class="icon-refresh app-refresh-button" :disabled="orderLoading" @click="loadOrders"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
              </view>
            </view>
            <view class="order-center-navigation">
              <view class="order-center-filter"><text>业务分类</text><scroll-view scroll-x :show-scrollbar="false"><view class="filter-row"><button v-for="item in orderBusinessTypeItems" :key="item.key" :class="orderBusinessTypeFilter === item.key ? 'filter-chip active' : 'filter-chip'" @click="orderBusinessTypeFilter = item.key">{{ item.label }}</button></view></scroll-view></view>
              <view class="order-center-filter"><text>流程状态</text><scroll-view scroll-x :show-scrollbar="false"><view class="filter-row"><button v-for="item in orderViewItems" :key="item.key" :class="orderView === item.key ? 'filter-chip active' : 'filter-chip'" @click="changeOrderView(item.key)">{{ item.label }}</button></view></scroll-view></view>
            </view>
            <view class="trace-stats order-center-stats"><view><text>当前结果</text><text>{{ orderRows.length }}</text></view><view><text>采购订单</text><text>{{ orderPurchaseCount }}</text></view><view><text>对账单</text><text>{{ orderReconcileCount }}</text></view></view>
            <view v-if="orderError" class="state-card error"><text>{{ orderError }}</text><button @click="loadOrders">重试</button></view>
            <view v-else-if="orderLoading && !orderRows.length" class="state-card">正在加载订单中心...</view>
            <view v-else-if="!orderRows.length" class="state-card">{{ orderEmptyText }}</view>
            <view v-else class="order-center-groups">
              <view v-if="orderReconcileRows.length" class="trace-group reconcile-trace-group">
                <button class="trace-group-head order-center-group-head" @click="reconcileOrderExpanded = !reconcileOrderExpanded"><uni-icons :type="reconcileOrderExpanded ? 'bottom' : 'right'" size="15" color="#334155" /><view><text>对账单</text><text>一张对账单按整单展示，所含多个模具不会拆成多条流程。</text></view><text>{{ orderReconcileRows.length }} 张</text></button>
                <view v-if="reconcileOrderExpanded" class="order-center-card-list">
                  <view v-for="(row, index) in orderReconcileRows" :key="orderKey(row, index)" class="order-center-card reconcile-order-card">
                    <view class="order-center-card-title"><view><text>对账单号：</text><text>{{ orderNo(row) }}</text></view><text class="order-node-badge">{{ orderNodeLabel(row) }}</text></view>
                    <view class="order-center-card-meta"><text>{{ orderReconcilePeriod(row) }}</text><text>{{ orderSupplier(row) || '待补对账单位' }}</text><text>{{ orderReconcileDetailLabel(row) }}</text></view>
                    <view class="order-center-card-progress"><view><text>对账范围</text><text>{{ orderReconcileScope(row) }}</text></view><text>{{ formatDate(orderUpdatedAt(row)) }}</text></view>
                    <view class="order-center-card-actions"><button @click="selectOrder(row, index)">查看审批流</button><button :disabled="orderReconcileLoadingKey === orderKey(row, index)" @click="openOrderReconcileDetail(row, index)">{{ orderReconcileLoadingKey === orderKey(row, index) ? '读取中' : '查看对账明细' }}</button></view>
                  </view>
                </view>
              </view>
              <view v-for="group in orderTraceGroups" :key="group.key" class="trace-group purchase-trace-group">
                <button class="trace-group-head order-center-group-head" @click="toggleOrderTraceGroup(group.key)"><uni-icons :type="orderTraceGroupExpanded(group.key) ? 'bottom' : 'right'" size="15" color="#334155" /><view><text>{{ group.moldNo }}</text><text>展开查看该模具的采购订单</text></view><text>{{ group.orders.length }} 张采购订单</text></button>
                <view v-if="orderTraceGroupExpanded(group.key)" class="order-center-card-list">
                  <button v-for="entry in group.orders" :key="entry.key" :class="selectedOrderEntry && selectedOrderEntry.key === entry.key ? 'order-center-card purchase-order-card active' : 'order-center-card purchase-order-card'" @click="selectOrder(entry.row, entry.index)">
                    <view class="order-center-card-title"><view><text>采购订单号：</text><text>{{ orderNo(entry.row) }}</text></view><text class="order-node-badge">{{ orderNodeLabel(entry.row) }}</text></view>
                    <view class="order-center-card-meta"><text v-if="orderRequestNo(entry.row)">申请 {{ orderRequestNo(entry.row) }}</text><text v-if="orderSupplier(entry.row)">{{ orderSupplier(entry.row) }}</text><text v-if="!orderRequestNo(entry.row) && !orderSupplier(entry.row)">{{ orderSecondary(entry.row) }}</text></view>
                    <view class="order-center-card-progress"><view><text>当前进度</text><text>{{ orderCurrentProgress(entry.row) }}</text></view><text>{{ formatDate(orderUpdatedAt(entry.row)) }}</text></view>
                    <view class="order-center-card-open"><text>查看进度</text><uni-icons type="right" size="13" color="#2563eb" /></view>
                  </button>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else class="chat-page">
          <view v-if="chatError" class="state-card error"><text>{{ chatError }}</text><button @click="retrySendMessage">重试</button></view>
          <view v-if="chatLoading" class="state-card">正在读取历史会话...</view>
          <view v-else-if="activeReconcileConversation" class="reconcile-conversation-card">
            <view class="reconcile-conversation-head">
              <view><text>对账流程会话</text><text>{{ activeReconcileConversationTitle }}</text></view>
              <button class="app-refresh-button" :disabled="reconcileConversationLoading" @click="loadActiveReconcileConversation(true)"><uni-icons type="refreshempty" size="15" color="#475569" /><text>刷新</text></button>
            </view>
            <view v-if="reconcileConversationLoading && !reconcileConversationDetail" class="state-card">正在同步正式对账单...</view>
            <view v-else-if="reconcileConversationError" class="state-card error"><text>{{ reconcileConversationError }}</text><button @click="loadActiveReconcileConversation(true)">重试</button></view>
            <template v-else-if="reconcileConversationDetail">
              <view class="reconcile-conversation-summary"><view v-for="item in reconcileConversationSummaryItems" :key="item.label"><text>{{ item.label }}</text><text>{{ item.value }}</text></view></view>
              <scroll-view v-if="reconcileConversationApprovalSteps.length" scroll-x class="reconcile-conversation-flow">
                <view class="reconcile-conversation-flow-steps">
                  <view
                    v-for="step in reconcileConversationApprovalSteps"
                    :key="`${step.stepCode || step.step_code}-${step.id || step.stepOrder || step.step_order}`"
                    :class="['reconcile-conversation-flow-step', { done: reconcileConversationStepDone(step) }]"
                  >
                    <text class="reconcile-conversation-flow-dot"></text>
                    <text>{{ step.stepName || step.step_name || '流程节点' }}</text>
                    <text>{{ step.statusLabel || step.status_label || workflowStatusLabel(step) }}</text>
                  </view>
                </view>
              </scroll-view>
              <button class="reconcile-conversation-open" @click="openActiveReconcileDetail"><text>查看正式对账单与审批流程</text><uni-icons type="right" size="16" color="#2563eb" /></button>
            </template>
          </view>
          <view v-else-if="!messages.length" class="new-chat-home">
            <view class="new-chat-greeting">
              <text class="new-chat-title">有什么我能帮你的吗？</text>
              <text class="new-chat-disclaimer">AI 可能会犯错，请核实重要信息。</text>
              <view class="prompt-panel">
                <view v-for="group in purchaseManagerPromptGroups" :key="group.title" class="prompt-group">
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
                <button class="quick-action-btn" @click="sendSuggestedPrompt('采购状态查询')"><uni-icons type="search" size="15" color="#475569" /><text>采购状态查询</text></button>
                <button class="quick-action-btn" @click="sendSuggestedPrompt('异常上报')"><uni-icons type="compose" size="15" color="#475569" /><text>异常上报</text></button>
                <button class="quick-action-btn" @click="sendSuggestedPrompt('库存查询')"><uni-icons type="gear" size="15" color="#475569" /><text>库存查询</text></button>
              </view>
              <textarea v-model="inputText" class="home-input" auto-height maxlength="-1" confirm-type="send" placeholder="可查询采购订单、审批风险、采购异常或库存..." placeholder-class="home-input-placeholder" @confirm="sendMessage" />
              <button class="round-send-btn" :disabled="!canSend" @click="sendMessage"><uni-icons type="up" size="22" color="#fff" /></button>
            </view>
          </view>
          <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="message.role === 'user' ? 'message-row is-user' : 'message-row'"><view v-if="message.role !== 'user'" class="avatar">AI</view><view class="message-main"><view class="message-meta"><text>{{ message.role === 'user' ? '采购主管' : '采购助手' }}</text><text>{{ formatDate(message.createdAt) }}</text><text v-if="message.role === 'user'" class="me-badge">我</text></view><view :class="message.role === 'user' ? 'bubble user-bubble' : 'bubble ai-bubble'"><text v-if="message.content" class="message-text">{{ message.content }}</text><view v-if="message.widgets.length" class="message-widgets"><view v-for="(widget, widgetIndex) in message.widgets" :key="widgetKey(widget, widgetIndex)" class="widget-card"><view class="widget-head"><view><text class="widget-title">{{ widgetTitle(widget) }}</text><text v-if="widgetSubtitle(widget)" class="widget-subtitle">{{ widgetSubtitle(widget) }}</text></view></view><view v-if="widgetBadges(widget).length" class="widget-badges"><text v-for="badge in widgetBadges(widget)" :key="badge">{{ badge }}</text></view><view v-if="widgetStats(widget).length" class="widget-stats"><view v-for="stat in widgetStats(widget)" :key="stat.label"><text>{{ stat.label }}</text><text>{{ stat.value }}</text></view></view><button v-if="widgetActionLabel(widget)" class="widget-action-btn" @click="handleWidgetAction(widget)">{{ widgetActionLabel(widget) }}</button></view></view></view></view></view>
          <view id="bottom-anchor" class="bottom-anchor" />
        </view>
      </view>
    </scroll-view>

    <view v-if="currentMode === PAGE_MODE.CHAT && (messages.length || activeReconcileConversation)" class="input-bar"><view class="textbox"><textarea v-model="inputText" class="message-input" auto-height :adjust-position="true" maxlength="-1" confirm-type="send" placeholder="输入采购主管相关问题..." @confirm="sendMessage" /></view><button class="send-btn" :disabled="!canSend" @click="sendMessage">发送</button></view>

    <procurement-amount-tree-popup ref="amountTreePopup" />
    <part-status-timeline-popup ref="partStatusPopup" />
    <procurement-s10-status-popup ref="s10StatusPopup" />

    <ai-conversation-drawer ref="sessionDrawer" title="采购主管AI页面" :active-mode="currentMode" :items="modeItems" :sessions="localSessions" :loading="historyLoading" :error="historyError" @change="changeMode" @select-session="openHistorySession" @delete-session="deleteHistorySession">
      <template #business-tree>
        <procurement-project-tree
          role-key="purchase_manager"
          :tree="projectTree"
          :loading="projectTreeLoading"
          :error="projectTreeError"
          :active-session-id="sessionId"
          :opening-key="projectOpeningKey"
          @refresh="loadProjectTree(true)"
          @open-session="openProjectBusinessSession"
        />
      </template>
      <template #conversation-prefix>
        <reconcile-statement-drawer
          ref="reconcileStatementDrawer"
          role-key="purchase_manager"
          role-label="采购主管"
          :show-header="false"
          @open-session="openReconcileStatementSession"
        />
      </template>
    </ai-conversation-drawer>

    <uni-popup ref="reconcilePopup" type="bottom">
      <view class="reconcile-detail-popup">
        <view class="popup-head">
          <view><text>待对账明细</text><text>{{ selectedReconcileGroup ? `${selectedReconcileMonth.label} · ${selectedReconcileGroup.partnerName}` : '' }}</text></view>
          <button @click="closeReconcileCandidateGroup"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="reconcile-detail-scroll">
          <view class="reconcile-step-tip">第 1 步勾选流水，第 2 步预览核对，第 3 步生成对账单。</view>
          <view class="reconcile-detail-toolbar">
            <button class="app-refresh-button" :disabled="!!reconcileBusy" @click="refreshReconcileCandidateDetail">
              <uni-icons type="refreshempty" size="15" color="#475569" />
              <text>{{ reconcileBusy === 'load' ? '刷新中' : '刷新明细' }}</text>
            </button>
            <button :disabled="!!reconcileBusy || !selectedReconcileSelectableRows.length" @click="toggleAllReconcileCandidateRows">
              <uni-icons type="checkbox" size="15" color="#3f7d6d" />
              <text>{{ allReconcileCandidateRowsSelected ? '取消全选' : `全选可对账项（${selectedReconcileSelectableRows.length}）` }}</text>
            </button>
          </view>
          <view v-if="!selectedReconcileGroupRows.length" class="state-card empty">当前单位没有符合筛选条件的流水。</view>
          <view v-for="group in selectedReconcileMoldGroups" :key="group.key" class="reconcile-mold-group">
            <view class="reconcile-mold-head">
              <button class="reconcile-mold-toggle" @click="toggleReconcileMoldGroup(group)">
                <uni-icons :type="reconcileMoldGroupExpanded(group) ? 'down' : 'right'" size="17" color="#475569" />
                <view class="reconcile-mold-copy">
                  <view><text>{{ group.moldNo }}</text><text class="reconcile-mold-type" v-for="type in group.outsourceTypes" :key="type">{{ reconcileBizTypeLabel(type) }}</text></view>
                  <text>{{ group.partnerName }} · {{ group.materialCount }} {{ group.isOutsource ? '个零件' : '种物料' }} · {{ group.rows.length }} 条流水<text v-if="group.blockedCount"> · {{ group.blockedCount }} 条暂不可对账</text></text>
                </view>
                <view class="reconcile-mold-amount"><text>{{ group.currency }} · 可对账金额</text><text>{{ reconcileMoldAmountText(group) }}</text></view>
              </button>
              <view
                :class="['reconcile-mold-select', { disabled: !group.eligibleRows.length || reconcileBusy }]"
                hover-class="reconcile-mold-select-active"
                @tap.stop="toggleReconcileMoldSelection(group)"
              >
                <uni-icons :type="reconcileMoldGroupAllSelected(group) ? 'checkbox-filled' : 'checkbox'" size="16" color="#3f7d6d" />
                <text>{{ reconcileMoldGroupAllSelected(group) ? '取消本模具' : `全选本模具（${group.eligibleRows.length}）` }}</text>
              </view>
            </view>
            <view v-if="reconcileMoldGroupExpanded(group)" class="reconcile-mold-body">
              <button
                v-for="row in group.rows"
                :key="reconcileLedgerId(row)"
                :class="['reconcile-ledger-card', { selected: reconcileRowSelected(row), blocked: !reconcileRowEligible(row) }]"
                :disabled="!reconcileRowEligible(row)"
                @click="toggleReconcileRow(row)"
              >
                <view class="reconcile-ledger-check"><uni-icons :type="reconcileRowSelected(row) ? 'checkbox-filled' : 'circle'" size="19" :color="reconcileRowSelected(row) ? '#2563eb' : '#94a3b8'" /></view>
                <view class="reconcile-ledger-main">
                  <view><text>{{ reconcileRowTitle(row) }}</text><text :class="reconcileRowEligible(row) ? 'eligible' : 'blocked'">{{ reconcileRowEligible(row) ? '可发起' : '暂不可发起' }}</text></view>
                  <text>{{ reconcileRowMeta(row) }}</text>
                  <text v-if="!reconcileRowEligible(row)" class="reconcile-block-reason">{{ reconcileBlockedReason(row) }}</text>
                </view>
              </button>
            </view>
          </view>
        </scroll-view>
        <view class="reconcile-detail-actions">
          <text>{{ selectedReconcileMonth.label }} · 共 {{ selectedReconcileMoldGroups.length }} 个模具 · {{ selectedReconcileGroupRows.length }} 条流水 · 已选 {{ selectedReconcileRows.length }} 条</text>
          <view>
            <button :disabled="!selectedReconcileRows.length || !!reconcileBusy" @click="previewReconcileSelection">{{ reconcileBusy === 'preview' ? '正在预览' : `预览已选（${selectedReconcileRows.length}）` }}</button>
            <button :disabled="!selectedReconcileRows.length || !!reconcileBusy" @click="generateReconcileSelection">{{ reconcileBusy === 'generate' ? '生成中...' : '生成对账单' }}</button>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="reconcilePreviewPopup" type="bottom">
      <view class="reconcile-preview-popup">
        <view class="popup-head">
          <view>
            <text>{{ activeReconcileWorkflowTask ? '对账审核' : (reconcilePreviewGenerated ? '对账单详情' : '对账单预览') }}</text>
            <text>{{ reconcilePreviewTitle }}</text>
          </view>
          <view class="reconcile-preview-head-actions">
            <button v-if="reconcilePreviewStatementId" :disabled="reconcileDownloadBusy" @click="downloadCurrentReconcilePreview"><uni-icons type="download" size="17" color="#475569" /><text>{{ reconcileDownloadBusy ? '下载中' : '下载 Excel' }}</text></button>
            <button class="reconcile-preview-close" @click="closeReconcilePreview"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
          </view>
        </view>
        <scroll-view scroll-y class="reconcile-preview-scroll">
          <view class="reconcile-preview-result">
            <view class="reconcile-preview-result-head">
              <text>{{ reconcilePreviewStatementNo }}</text>
              <text>{{ reconcilePreviewGenerated ? '已生成' : '待生成' }}</text>
            </view>
            <view class="reconcile-preview-summary-grid">
              <view v-for="item in reconcilePreviewSummaryItems" :key="item.label"><text>{{ item.label }}</text><text>{{ item.value }}</text></view>
            </view>
            <view v-if="reconcilePreviewDisputeComparison.hasDispute" class="reconcile-preview-dispute-summary">
              <view><text>{{ reconcilePreviewDisputeComparison.scopeLabel }}</text><text>{{ reconcilePreviewDisputeComparison.statusLabel }}</text></view>
              <view v-if="reconcilePreviewDisputeComparison.hasAmount">
                <text>异议前 {{ formatReconcileAmount(reconcilePreviewDisputeComparison.beforeAmount, reconcilePreviewCurrency({})) }}</text>
                <text>→</text>
                <text>{{ reconcilePreviewDisputeComparison.rejected ? '未采纳拟议' : '异议后' }} {{ formatReconcileAmount(reconcilePreviewDisputeComparison.proposedAmount, reconcilePreviewCurrency({})) }}</text>
              </view>
              <text v-else>本次异议只包含说明，未提出金额调整。</text>
              <text>
                {{ reconcilePreviewDisputeComparison.decisionText }}{{ reconcilePreviewDisputeComparison.hasAmount ? `；当前生效 ${formatReconcileAmount(reconcilePreviewDisputeComparison.effectiveAmount, reconcilePreviewCurrency({}))}` : '' }}
              </text>
              <text v-if="reconcilePreviewLatestDispute?.reason">异议说明：{{ reconcilePreviewLatestDispute.reason }}</text>
              <text v-if="reconcilePreviewLatestDispute?.handleResult || reconcilePreviewLatestDispute?.handle_result">处理结果：{{ reconcilePreviewLatestDispute.handleResult || reconcilePreviewLatestDispute.handle_result }}</text>
            </view>
          </view>
          <view class="reconcile-preview-section">
            <view class="reconcile-preview-section-head"><text>对账明细</text><text>{{ reconcilePreviewRows.length }} 条</text></view>
            <view v-if="!reconcilePreviewRows.length" class="state-card empty">当前预览没有返回业务明细。</view>
            <view v-for="(row, index) in reconcilePreviewRows" :key="reconcilePreviewRowKey(row, index)" :class="['reconcile-preview-row', { 'reconcile-preview-row--disputed': reconcilePreviewRowDispute(row) }]">
              <view class="reconcile-preview-row-head"><text>{{ index + 1 }}. {{ reconcilePreviewRowTitle(row) }}</text><text>{{ formatReconcileAmount(reconcilePreviewRowAmount(row), reconcilePreviewCurrency(row)) }}</text></view>
              <text>{{ reconcilePreviewRowMeta(row) }}</text>
              <view v-if="reconcilePreviewRowDispute(row)" class="reconcile-preview-row-dispute">
                <view><text>单条对账异议</text><text>{{ reconcilePreviewRowDispute(row).statusLabel }}</text></view>
                <text v-if="reconcilePreviewRowDispute(row).hasAmount">
                  调整前 {{ formatReconcileAmount(reconcilePreviewRowDispute(row).originalAmount, reconcilePreviewCurrency(row)) }}
                  → 异议后 {{ formatReconcileAmount(reconcilePreviewRowDispute(row).proposedAmount, reconcilePreviewCurrency(row)) }}
                  （差额 {{ reconcileSignedAmount(reconcilePreviewRowDispute(row).differenceAmount, reconcilePreviewCurrency(row)) }}）
                </text>
                <text v-if="reconcilePreviewRowDispute(row).reason">说明：{{ reconcilePreviewRowDispute(row).reason }}</text>
              </view>
              <view v-if="reconcilePreviewRowAdjustment(row)" class="reconcile-preview-adjustment"><text>扣款/调整</text><text>{{ reconcilePreviewRowAdjustment(row) }}</text></view>
              <button class="reconcile-preview-chain-entry" :disabled="reconcileChainLoading" @click="openReconcileDocumentChain(row)">查看单据链</button>
            </view>
          </view>
          <view v-if="reconcilePreviewUnassignedAdjustment" class="reconcile-preview-unassigned">
            <text>整单/多流水扣款</text>
            <text>{{ reconcilePreviewUnassignedAdjustment }}</text>
            <text>该金额没有唯一流水归属，未强行分摊到某一行。</text>
          </view>
          <view v-if="reconcilePreviewApprovalGroups.length" class="reconcile-preview-section reconcile-approval-section">
            <view class="reconcile-preview-section-head">
              <view><text>审批流程节点</text><text>以系统当前流程为准</text></view>
              <text>{{ reconcilePreviewApprovalGroups.length }} 个节点</text>
            </view>
            <view v-for="group in reconcilePreviewApprovalGroups" :key="group.key" class="reconcile-preview-step">
              <view class="reconcile-approval-group-head">
                <view><text>{{ group.title }}</text><text :class="['flow-status', reconcileApprovalGroupTone(group)]">{{ group.statusLabel }}</text></view>
                <text v-if="group.operatedAt">{{ formatDate(group.operatedAt) }}</text>
              </view>
              <view v-if="group.people.length" :class="['reconcile-approval-people', { single: group.people.length === 1 }]">
                <view v-for="person in group.people" :key="`${group.key}-${person.role}-${person.name}`" class="reconcile-approval-person">
                  <text>{{ person.role.slice(0, 1) }}</text>
                  <view><text>{{ person.name }}</text><text>{{ person.role }} · {{ person.statusLabel }}</text></view>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>
        <view v-if="!activeReconcileWorkflowTask" class="reconcile-preview-actions">
          <button @click="closeReconcilePreview">{{ reconcilePreviewGenerated ? '关闭' : '返回选择' }}</button>
          <button v-if="!reconcilePreviewGenerated" :disabled="!selectedReconcileRows.length || !!reconcileBusy" @click="generateReconcileSelection">{{ reconcileBusy === 'generate' ? '生成中...' : '确认生成对账单' }}</button>
        </view>
        <view v-else class="reconcile-preview-actions reconcile-workflow-preview-actions">
          <button @click="closeReconcilePreview">关闭</button>
          <button class="reconcile-workflow-reject" :disabled="reconcileWorkflowTaskSubmitting(activeReconcileWorkflowTask) || reconcileWorkflowTaskLoading(activeReconcileWorkflowTask)" @click="openReconcileWorkflowReject(activeReconcileWorkflowTask)">{{ reconcileWorkflowRejectLabel(activeReconcileWorkflowTask) }}</button>
          <button :disabled="reconcileWorkflowTaskSubmitting(activeReconcileWorkflowTask) || reconcileWorkflowTaskLoading(activeReconcileWorkflowTask)" @click="approveReconcileWorkflowTask(activeReconcileWorkflowTask)">{{ reconcileWorkflowApproveLabel(activeReconcileWorkflowTask) }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="reconcileChainPopup" type="bottom">
      <view class="reconcile-chain-popup">
        <view class="popup-head">
          <view><text>业务单据链</text><text>当前流水 · {{ reconcileChainTitle }}</text></view>
          <button @click="reconcileChainPopup?.close()"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="reconcile-chain-scroll">
          <view v-if="reconcileChainLoading" class="state-card">正在读取 ERP 单据节点...</view>
          <view v-else-if="reconcileChainError" class="state-card error"><text>{{ reconcileChainError }}</text><button @click="retryReconcileDocumentChain">重试</button></view>
          <view v-else-if="!reconcileChainNodes.length" class="state-card empty">当前流水没有返回单据链节点。</view>
          <template v-else>
            <view :class="['reconcile-chain-summary', { 'reconcile-chain-summary--disputed': reconcilePreviewRowDispute(reconcileChainRow || {}) }]">
              <view><text>物料/零件</text><text>{{ reconcileChainSubject }}</text></view>
              <view><text>模具/组装</text><text>{{ reconcileChainMoldAssembly }}</text></view>
              <view><text>{{ reconcilePreviewRowDispute(reconcileChainRow || {})?.hasAmount ? '调整前金额' : '当前最终金额' }}</text><text>{{ reconcileChainAmount }}</text></view>
              <view v-if="reconcilePreviewRowDispute(reconcileChainRow || {})?.hasAmount"><text>异议后金额</text><text>{{ formatReconcileAmount(reconcilePreviewRowDispute(reconcileChainRow || {}).proposedAmount, reconcilePreviewCurrency(reconcileChainRow || {})) }}</text></view>
              <view v-if="reconcilePreviewRowDispute(reconcileChainRow || {})"><text>异议状态</text><text>{{ reconcilePreviewRowDispute(reconcileChainRow || {}).statusLabel }}</text></view>
              <view v-if="reconcilePreviewRowDispute(reconcileChainRow || {})?.reason"><text>异议说明</text><text>{{ reconcilePreviewRowDispute(reconcileChainRow || {}).reason }}</text></view>
            </view>
            <view class="reconcile-chain-overview">
              <text>流转概览</text>
              <text>{{ reconcileChainFlowLabel }}</text>
              <text>共关联 {{ reconcileChainNodes.length }} 个当前流水业务节点，单号用于追溯原始业务单据。</text>
            </view>
            <view class="reconcile-chain-list">
              <view v-for="(node, index) in reconcileChainNodes" :key="firstText(node.key, node.id, node.nodeId, node.node_id, index)" :class="['reconcile-chain-node', { 'tone-deduction': node.tone === 'deduction', 'tone-exception': node.tone === 'exception' }]">
                <view class="reconcile-chain-index">{{ index + 1 }}</view>
                <view>
                  <view class="reconcile-chain-node-head">
                    <text>{{ reconcileChainNodeTitle(node) }}</text>
                    <text>{{ reconcileChainNodeStatus(node) }}</text>
                  </view>
                  <text class="reconcile-chain-document-no">{{ reconcileChainNodeNo(node) }}</text>
                  <text class="reconcile-chain-node-meta">{{ reconcileChainNodeMeta(node) }}</text>
                  <text v-if="node.note" class="reconcile-chain-node-note">{{ node.note }}</text>
                </view>
              </view>
            </view>
          </template>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="reconcileWorkflowRejectPopup" type="center">
      <view class="reconcile-workflow-reject-dialog">
        <view>
          <text>{{ reconcileWorkflowIsDispute(activeReconcileWorkflowTask) ? '不同意对账异议' : '整单退回' }}</text>
          <text>{{ activeReconcileWorkflowTask ? reconcileWorkflowStatementNo(activeReconcileWorkflowTask) : '' }}</text>
        </view>
        <textarea v-model="reconcileWorkflowRejectReason" maxlength="500" auto-height :placeholder="reconcileWorkflowIsDispute(activeReconcileWorkflowTask) ? '请输入不同意对账异议的原因' : '请输入整单退回原因'" />
        <view>
          <button :disabled="reconcileWorkflowTaskSubmitting(activeReconcileWorkflowTask)" @click="closeReconcileWorkflowReject">取消</button>
          <button :disabled="reconcileWorkflowTaskSubmitting(activeReconcileWorkflowTask) || !reconcileWorkflowRejectReason.trim()" @click="submitReconcileWorkflowReject">{{ reconcileWorkflowTaskSubmitting(activeReconcileWorkflowTask, 'reject') ? '提交中' : '确认提交' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="approvalPopup" type="bottom"><view class="detail-popup"><view class="popup-head"><view><text>ERP审批详情</text><text>{{ selectedApproval ? approvalNo(selectedApproval) : '' }}</text></view><button @click="closeApprovalDetail"><uni-icons type="closeempty" size="22" color="#64748b" /></button></view><scroll-view scroll-y class="detail-scroll"><view v-if="detailLoading" class="state-card">正在从 ERP 读取审批详情...</view><view v-else><view v-if="actionError" class="state-card error">{{ actionError }}</view><view v-if="approvalDetailEntries.length" class="detail-grid"><view v-for="entry in approvalDetailEntries" :key="entry.key"><text>{{ entry.label }}</text><text>{{ entry.value }}</text></view></view><button class="material-detail-entry" @click="openPurchaseDetails"><view class="material-entry-icon"><uni-icons type="list" size="19" color="#2563eb" /></view><view class="material-entry-copy"><text>{{ isOutsourceApprovalRow(selectedApproval || {}) ? '委外采购明细' : '采购明细' }}</text><text>{{ approvalMaterialCount ? `共 ${approvalMaterialCount} 条，点击查看` : '点击查看采购物料' }}</text></view><uni-icons type="right" size="17" color="#94a3b8" /></button><view v-if="approvalNodes.length" class="detail-rows"><text class="detail-section-title">流程节点</text><view v-for="(node, index) in approvalNodes" :key="index" class="detail-row workflow-detail-row"><view class="workflow-detail-head"><text>{{ workflowNodeTitle(node) }}</text><text :class="['flow-status', workflowStatusTone(node)]">{{ workflowStatusLabel(node) }}</text></view><text class="workflow-detail-meta">{{ workflowNodeMeta(node) }}</text></view></view><view v-if="approvalRecords.length" class="detail-rows"><text class="detail-section-title">审批历史</text><view v-for="(record, index) in approvalRecords" :key="index" class="detail-row workflow-detail-row"><view class="workflow-detail-head"><text>{{ approvalRecordTitle(record) }}</text><text :class="['flow-status', workflowStatusTone(record)]">{{ workflowStatusLabel(record) }}</text></view><text class="workflow-detail-meta">{{ approvalRecordMeta(record) }}</text><text v-if="approvalRecordComment(record)" class="workflow-comment">意见：{{ approvalRecordComment(record) }}</text></view></view><textarea v-if="hasApprovalAction('approve') || hasApprovalAction('reject')" v-model="approvalComment" class="approval-comment" auto-height maxlength="500" :placeholder="commentRequired ? '审批意见（必填）' : '审批意见'" /></view></scroll-view><view v-if="hasApprovalAction('approve') || hasApprovalAction('reject')" class="approval-actions"><button v-if="hasApprovalAction('reject')" class="reject-btn" :disabled="approvalActionDisabled" @click="submitApproval('reject')">驳回</button><button v-if="hasApprovalAction('approve')" class="approve-btn" :disabled="approvalActionDisabled" @click="submitApproval('approve')">{{ actionLoading ? '提交中...' : '通过' }}</button></view><view v-else class="state-card empty">该任务当前没有可执行的 ERP 审批动作。</view></view></uni-popup>

    <uni-popup ref="orderDetailPopup" type="bottom">
      <view class="order-detail-popup">
        <view class="popup-head">
          <view><text>{{ selectedOrder ? orderDocumentTypeLabel(selectedOrder) : '订单详情' }}</text><text>{{ selectedOrder ? orderTitle(selectedOrder) : '' }}</text></view>
          <button @click="closeOrderDetail"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="order-detail-scroll">
          <template v-if="selectedOrder">
            <text class="trace-detail-status order-detail-current">当前节点：{{ orderNodeLabel(selectedOrder) }} · {{ orderCurrentProgress(selectedOrder) }}</text>
            <view class="trace-detail-grid"><view v-for="entry in orderDetailEntries(selectedOrder)" :key="entry.key"><text>{{ entry.label }}</text><text>{{ entry.value }}</text></view></view>
            <text class="recent-title">最近记录</text>
            <view v-for="(detail, detailIndex) in orderDetailRows(selectedOrder).slice(0, 5)" :key="detailIndex" class="recent-row"><text>{{ orderEventLabel(detail) }}</text><text>{{ formatDate(detail.occurred_at || detail.updatedAt || detail.updated_at) }}</text><text>{{ orderEventAction(detail) }}</text></view>
            <view v-if="!orderDetailRows(selectedOrder).length" class="state-card empty">暂无进度记录。</view>
            <button v-if="matchingApproval(selectedOrder)" class="link-action" @click.stop="openApprovalFromOrder(selectedOrder)">打开对应 ERP 审批</button>
          </template>
        </scroll-view>
      </view>
    </uni-popup>

    <purchase-approval-history-detail ref="approvalHistoryPopup" @materials="openHistoryPurchaseDetails" />

    <uni-popup ref="approvalMaterialPopup" type="bottom">
      <view class="material-detail-popup">
        <view class="popup-head">
          <view><text>{{ isOutsourceApprovalRow(selectedApproval || {}) ? '委外采购明细' : '采购明细' }}</text><text>{{ approvalMaterialSubtitle }}</text></view>
          <button @click="approvalMaterialPopup?.close()"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="material-detail-scroll">
          <view v-if="outsourceApprovalPricing" class="outsource-pricing-wrap">
            <text class="detail-section-title">委外价格汇总（内部可见）</text>
            <OutsourcePricingDetail :data="outsourceApprovalPricing" :show-rows="false" />
          </view>
          <view v-else-if="outsourceApprovalPricingError" class="state-card error">{{ outsourceApprovalPricingError }}</view>
          <view v-if="!approvalMaterialCount" class="state-card empty">当前审批单暂未返回采购明细。</view>
          <template v-else>
            <view class="purchase-summary-grid">
              <view v-for="entry in approvalPurchaseSummaryEntries" :key="entry.key"><text>{{ entry.label }}</text><text>{{ entry.value }}</text></view>
            </view>
            <view v-for="(section, sectionIndex) in approvalMaterialSections" :key="`material-section-${sectionIndex}`" class="material-section">
              <view class="material-section-head"><text>{{ isOutsourceApprovalRow(selectedApproval || {}) ? '委外采购明细' : '采购明细' }}</text><text>共 {{ materialSectionRows(section).length }} 条</text></view>
              <view v-for="(row, rowIndex) in materialSectionRows(section)" :key="materialRowKey(row, rowIndex)" class="material-row-card">
                <view class="material-row-head">
                  <view><text class="material-row-name">{{ materialRowName(row, rowIndex) }}</text><text class="material-row-code">{{ materialRowCode(row) }}</text></view>
                  <text class="material-seq">{{ materialRowSequence(row, rowIndex) }}</text>
                </view>
                <view class="material-meta-grid">
                  <view v-for="column in materialDetailColumns(section)" :key="materialColumnKey(column)" :class="{ 'material-meta-wide': materialColumnWide(column) }">
                    <text>{{ materialColumnLabel(column) }}</text>
                    <text>{{ materialCellDisplay(row, column) }}</text>
                  </view>
                </view>
              </view>
            </view>
          </template>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { procurementAiGuard } from '../router/guard'
import PurchaseApprovalHistoryDetail from '../../../components/purchase-approval-history-detail/purchase-approval-history-detail.vue'
import { purchaseManagerAiConversationApi } from '../api/purchase/managerAiConversation'
import { purchaseAiWorkbenchApi } from '../api/purchase/aiWorkbench'
import {
  isProcurementProjectSessionSummary,
  procurementProjectTreeApi
} from '../api/purchase/procurementProjectTree'
import {
  purchaseOrderGroupKey,
  purchaseOrderMatchesQueryAndDates,
  purchaseOrderMoldNo,
  purchaseOrderUpdatedAt
} from '../api/purchase/orderCenterAdapter'
import {
  allReconcileMoldLedgersSelected,
  approvalActions,
  approvalBusinessKey,
  approvalInstanceId,
  approvalIsPending,
  approvalReviewedVersion,
  approvalRequiresVersion,
  authoritativeApprovalRows,
  canOpenApproval,
  combineReconcileSelectionResults,
  firstText,
  groupReconcileApprovalSteps,
  isPurchaseManagerSession,
  isReconcileConversationSession,
  normalizeList,
  normalizeManagerSession,
  reconcileCandidateEligible,
  reconcileResponseData,
  reconcileResponseDetails,
  record,
  toggleReconcileMoldLedgerSelection
} from '../api/purchase/managerAiConversationAdapter'
import { useToast } from '../hooks/useToast'
import { useProcurementProjectTree } from '../hooks/useProcurementProjectTree'
import AiConversationDrawer from '../../../components/ai/AiConversationDrawer.vue'
import RoleAiWorkbenchHeader from '../../../components/ai/RoleAiWorkbenchHeader.vue'
import ProcurementProjectTree from '../../../components/ai/ProcurementProjectTree.vue'
import ProcurementAmountTreePopup from '../../../components/ai/ProcurementAmountTreePopup.vue'
import PartStatusTimelinePopup from '../../../components/ai/PartStatusTimelinePopup.vue'
import ProcurementS10StatusPopup from '../../../components/ai/ProcurementS10StatusPopup.vue'
import ReconcileStatementDrawer from '../../../components/ai/reconcile-statement-drawer.vue'
import PurchaseManagerExceptionWorkbench from '../../../components/purchase-manager-exception-workbench/purchase-manager-exception-workbench.vue'
import {
  reconcileConversationNavigationApi,
  reconcileStatementReferenceKey
} from '../../../api/reconcile/conversationNavigation'
import {
  RECONCILE_CONVERSATION_POLL_INTERVAL,
  reconcileConversationIsTerminal,
  reconcileConversationProgressSignature
} from '../utils/reconcileConversationPolling'
import { assertAgentReconcileAction } from '../api/reconcile/agentContinuation'
import {
  RECONCILE_CANDIDATE_SELECTION_LIMIT,
  reconcileCandidateActionText,
  reconcileCandidateDocumentNo,
  reconcileCandidateSignedNumber,
  reconcileCandidateSignedValue,
} from '../utils/reconcileCandidate'
import {
  RECONCILE_CANDIDATE_PAGE_SIZE,
  isReconcileDateInRange,
  paginateReconcileCandidateGroups,
  reconcileCandidatePageCount as getReconcileCandidatePageCount,
  reconcileMonthDateRange,
  reconcileMonthFromDateRange
} from '../utils/reconcileLaunch'
import {
  latestReconcileDispute,
  reconcileDetailCurrentAmount,
  reconcileDisputeLineComparison,
  reconcileDisputeStatementComparison,
  reconcileWholeStatementRequestedFinalAmount
} from '../../../utils/reconcileDispute'
import {
  buildReconcileDocumentChain as buildWebReconcileDocumentChain,
  reconcileDocumentChainExceptions,
  reconcileDocumentChainNodeNo,
  reconcileDocumentChainNodeStatus,
  reconcileDocumentChainNodeTime,
  reconcileDocumentChainNodeTitle
} from '../utils/reconcileDocumentChain'
import { reconcileWorkflowErrorMessage } from '../utils/reconcileWorkflowApproval'
import {
  dedupeReconcileRoleTasks,
  isPurchaseManagerDisputeReviewTask,
  isPurchaseManagerReconcileTask,
  isReconcileStatementRoleTask
} from '../utils/reconcileRoleTask.js'
import { entrustInquiryApi } from '@/api/entrust/inquiry'
import OutsourcePricingDetail from '@/components/entrust/OutsourcePricingDetail.vue'
import { isOutsourceLumpSumPricing } from '@/utils/entrustBuyerQuote'

const PAGE_MODE = Object.freeze({ TODO: 'todo', ORDER: 'order', CHAT: 'chat' })
const modeItems = [
  { key: PAGE_MODE.TODO, label: '待办事项', icon: 'checkbox' },
  { key: PAGE_MODE.ORDER, label: '订单中心', icon: 'list' },
  { key: PAGE_MODE.CHAT, label: '新对话', icon: 'plusempty' }
]
const purchaseManagerPromptGroups = [
  {
    title: '项目全流程查询',
    prompts: [
      '查询 M250238 项目总览'
    ]
  },
  {
    title: '采购状态查询',
    prompts: [
      '查 M250238-P4 采购状态',
      '查看我负责的采购订单'
    ]
  },
  {
    title: '金额与费用查询',
    prompts: [
      '查询 M250238 项目总金额'
    ]
  },
  {
    title: '零件状态查询',
    prompts: [
      '查 M250238-P4 U2-13 当前状态',
      '查 M250238-P4 U2-13 供应商及交期',
      'M250238-P4 U2-13 会不会延期？'
    ]
  },
  {
    title: '库存查询',
    prompts: [
      '查看仓库列表',
      '查 M250238-P4 在哪些仓库，有多少库存',
      '查看物料库 M250238-P4 的零件明细'
    ]
  }
]
const REFRESH_INTERVAL = 60 * 1000
const showManagerPurchaseWorkbench = false
const PURCHASE_WORKBENCH_LIST_PARAMS = Object.freeze({
  pageNum: 1,
  pageSize: 100,
  todoOnly: true
})
const PURCHASE_WORKBENCH_MAX_PAGE_COUNT = 10
const MANAGER_EXCEPTION_REFRESH_INTERVAL = 12 * 1000
const toast = useToast()
const {
  projectTree,
  projectTreeLoading,
  projectTreeError,
  loadProjectTree
} = useProcurementProjectTree('purchase_manager')

const currentMode = ref(PAGE_MODE.TODO)
const pageTitle = computed(() => {
  if (currentMode.value === PAGE_MODE.TODO) return '采购主管待办事项'
  if (currentMode.value === PAGE_MODE.ORDER) return '采购主管订单中心'
  return '采购主管工作台'
})
const residentSessionId = ref('')
const sessionId = ref('')
const sessionState = ref({})
const messages = ref([])
const inputText = ref('')
const sending = ref(false)
const chatLoading = ref(false)
const chatError = ref('')
const lastFailedContent = ref('')
const reconcileConversationDetail = ref(null)
const reconcileConversationDetailKey = ref('')
const reconcileConversationLoading = ref(false)
const reconcileConversationError = ref('')
let reconcileConversationLoadToken = 0
let reconcileConversationPollTimer = null
let reconcileConversationPolling = false
let reconcileConversationProgressKey = ''
const approvalRows = ref([])
const approvalLoading = ref(false)
const approvalError = ref('')
const approvalErrorCode = ref('')
const approvalHistoryRows = ref([])
const approvalHistoryLoading = ref(false)
const approvalHistoryError = ref('')
const approvalHistoryKeyword = ref('')
const approvalHistoryPopup = ref(null)
const managerExceptionRows = ref([])
const managerExceptionArchivedRows = ref([])
const managerExceptionLaunchOrders = ref([])
const managerExceptionLoading = ref(false)
const managerExceptionError = ref('')
const managerExceptionWarning = ref('')
const managerExceptionSubmittingKey = ref('')
let managerExceptionRefreshing = false
let managerExceptionPollTimer = null
let managerExceptionAuthorized = false
let managerExceptionPageVisible = false
let managerExceptionConfirming = false
const roleTaskRows = ref([])
const roleTaskLoading = ref(false)
const roleTaskError = ref('')
const reconcileWorkflowTaskDetails = ref({})
const reconcileWorkflowTaskLoadingState = ref({})
const reconcileWorkflowTaskErrors = ref({})
const activeReconcileWorkflowTask = ref(null)
const reconcileWorkflowSubmittingState = ref({})
const reconcileWorkflowRejectReason = ref('')
const reconcileCandidates = ref([])
const reconcileStatusRecordRows = ref([])
const reconcileLoading = ref(false)
const reconcileError = ref('')
const reconcileStatusIndex = ref(0)
const reconcileScopeIndex = ref(0)
const reconcileMoldIndex = ref(0)
const reconcileAssemblyIndex = ref(0)
const reconcileAssemblyStatusIndex = ref(0)
const reconcileLoadedMonth = ref('')
const reconcileOverviewDateRange = ref({ from: '', to: '' })
const reconcileHasQueried = ref(false)
const reconcileCandidatePage = ref(1)
const reconcileBusy = ref('')
const reconcileDownloadBusy = ref(false)
const reconcilePreview = ref(null)
const reconcileChainRow = ref(null)
const reconcileChainNodes = ref([])
const reconcileChainLoading = ref(false)
const reconcileChainError = ref('')
const selectedReconcileGroup = ref(null)
const selectedReconcileLedgerMap = ref({})
const expandedReconcileMoldGroups = ref({})
const reconcileIdempotencyKeys = ref({})
const workbenchRows = ref([])
const workbenchLoading = ref(false)
const workbenchError = ref('')
const expandedWorkbenchGroups = ref({})
const expandedWorkbenchRows = ref({})
const managerWorkbenchKeyword = ref('')
const managerWorkbenchStatusIndex = ref(0)
const managerQuickLocateIndex = ref(0)
const managerDateFrom = ref('')
const managerDateTo = ref('')
const dashboardRefreshing = ref(false)
const orderAllRows = ref([])
const orderLoading = ref(false)
const orderError = ref('')
const orderQueryDraft = ref('')
const orderQuery = ref('')
const orderGroup = ref('all')
const orderDateFrom = ref('')
const orderDateTo = ref('')
const orderBusinessTypeFilter = ref('all')
const orderView = ref('all')
const orderNodeFilter = ref('all')
const orderShipmentStatus = ref('all')
const reconcileOrderExpanded = ref(false)
const orderReconcileLoadingKey = ref('')
const expandedOrderKey = ref('')
const expandedOrderGroups = ref({})
const selectedOrderKey = ref('')
const localSessions = ref([])
const historyLoading = ref(false)
const historyError = ref('')
const projectOpeningKey = ref('')
const sessionDrawer = ref(null)
const reconcileStatementDrawer = ref(null)
const reconcilePopup = ref(null)
const reconcilePreviewPopup = ref(null)
const reconcileChainPopup = ref(null)
const reconcileWorkflowRejectPopup = ref(null)
const orderDetailPopup = ref(null)
const approvalPopup = ref(null)
const approvalMaterialPopup = ref(null)
const amountTreePopup = ref(null)
const partStatusPopup = ref(null)
const s10StatusPopup = ref(null)
const selectedApproval = ref(null)
const approvalReadOnly = ref(false)
const approvalDetail = ref({})
const outsourceApprovalPricing = ref(null)
const outsourceApprovalPricingError = ref('')
const approvalInteraction = ref({})
const approvalComment = ref('')
const detailLoading = ref(false)
const detailStale = ref(false)
const actionLoading = ref(false)
const actionError = ref('')
const approvalIdempotencyKeys = ref({})
const scrollIntoView = ref('')
const lastTodoRefreshAt = ref(0)
const approvalRouteAutoOpened = ref(false)
let initializePromise = null

const canSend = computed(() => inputText.value.trim().length > 0 && !sending.value)
const ACTIVE_ROLE_TASK_STATUSES = new Set(['pending', 'in_progress', 'waiting_external'])
const reconcileStatusOptions = [
  { label: '可发起', value: 'launchable' },
  { label: '进行中', value: 'active' },
  { label: '已归档', value: 'archived' }
]
const reconcileScopeOptions = [
  { label: '单位月度', value: 'partner_month' },
  { label: '模具批次', value: 'mold_batch' }
]
const reconcileAssemblyStatusOptions = [
  { label: '全部组装状态', value: '' },
  { label: '待组装', value: '0' },
  { label: '正在组装', value: '1' },
  { label: '组装完成', value: '2' },
  { label: '已取消', value: '3' }
]
const activeRoleTasks = computed(() => dedupeRoleTasks(dedupeReconcileRoleTasks(
  roleTaskRows.value.filter((task) => managerRoleTaskVisible(task) && ACTIVE_ROLE_TASK_STATUSES.has(roleTaskStatus(task))),
  'purchase_manager'
)))
const purchaseManagerReconcileTasks = computed(() => activeRoleTasks.value.filter(isErpPurchaseManagerReconcileTask))
const purchaseManagerOtherTasks = computed(() => activeRoleTasks.value.filter((task) => !isReconcileStatementRoleTask(task, 'purchase_manager')))
const roleTaskStats = computed(() => {
  const stats = { total: purchaseManagerOtherTasks.value.length, pending: 0, inProgress: 0, waitingExternal: 0 }
  purchaseManagerOtherTasks.value.forEach((task) => {
    const status = roleTaskStatus(task)
    if (status === 'pending') stats.pending += 1
    if (status === 'in_progress') stats.inProgress += 1
    if (status === 'waiting_external') stats.waitingExternal += 1
  })
  return stats
})
const managerModeItems = computed(() => [
  { key: PAGE_MODE.TODO, label: '待办事项', icon: 'checkbox', badge: managerPendingCount.value || undefined },
  { key: PAGE_MODE.ORDER, label: '订单中心', icon: 'list' },
  { key: PAGE_MODE.CHAT, label: '新对话', icon: 'plusempty' }
])
const managerQuickLocateOptions = [
  { label: '主管审批', value: 'approval' },
  { label: '已处理记录', value: 'history' },
  { label: '发起对账', value: 'reconcile' }
]
const selectedManagerQuickLocate = computed(() => managerQuickLocateOptions[managerQuickLocateIndex.value] || managerQuickLocateOptions[0])
const managerWorkbenchStatusItems = computed(() => {
  const executionRows = workbenchExecutionItems.value
  const quoteCount = executionRows.filter((row) => managerWorkbenchTaskKind(row) === 'quote').length
  const trackingCount = executionRows.filter((row) => managerWorkbenchTaskKind(row) === 'tracking').length
  const exceptionCount = executionRows.filter((row) => managerWorkbenchTaskKind(row) === 'exception').length
  return [
    { label: '全部', value: 'all', count: executionRows.length },
    { label: '待采购填报价', value: 'quote', count: quoteCount },
    { label: '采购跟进', value: 'tracking', count: trackingCount },
    { label: '异常待跟进', value: 'exception', count: exceptionCount }
  ]
})
const selectedManagerWorkbenchStatus = computed(() => managerWorkbenchStatusItems.value[managerWorkbenchStatusIndex.value] || managerWorkbenchStatusItems.value[0])
const visiblePurchaseWorkbenchGroups = computed(() => purchaseWorkbenchGroups.value
  .map((group) => ({
    ...group,
    rows: group.rows.filter(managerWorkbenchRowMatchesFilters)
  }))
  .filter((group) => group.rows.length))
const visibleApprovalRows = computed(() => approvalRows.value.filter((row) => managerDateMatches(approvalDate(row))))
const purchaseManagerApprovalCount = computed(() => visibleApprovalRows.value.length + purchaseManagerReconcileTasks.value.length)
const purchaseManagerApprovalLoading = computed(() => approvalLoading.value || roleTaskLoading.value)
const visibleApprovalHistoryDateRows = computed(() => approvalHistoryRows.value.filter((row) => managerDateMatches(row.actionTime || row.action_time)))
const visibleApprovalHistoryRows = computed(() => visibleApprovalHistoryDateRows.value.filter(approvalHistoryMatches))
const managerPendingCount = computed(() => purchaseManagerApprovalCount.value)
const managerDrawingAnomalyCount = computed(() => activeRoleTasks.value.filter((task) => /drawing|图纸/.test(`${roleTaskKind(task)} ${roleTaskTitle(task)} ${roleTaskSummary(task)}`.toLowerCase())).length)
const managerSummaryCards = computed(() => [
  { key: 'pending', label: '待处理', subtitle: '需要处理的采购任务', count: managerPendingCount.value, tone: 'active' },
  { key: 'exception', label: '异常待跟进', subtitle: '供应商或加工方异常', count: managerExceptionRows.value.length, tone: 'danger' },
  { key: 'drawing', label: '图纸异常', subtitle: '型号与图纸待核对', count: managerDrawingAnomalyCount.value, tone: 'warning' },
  { key: 'reconcile', label: '发起对账', subtitle: '可进入对账流程的项目', count: reconcileCandidates.value.length, tone: 'teal' },
  { key: 'archive', label: '已处理记录', subtitle: '审批结果与处理意见', count: visibleApprovalHistoryDateRows.value.length, tone: 'success' }
])
const selectedReconcileStatus = computed(() => reconcileStatusOptions[reconcileStatusIndex.value] || reconcileStatusOptions[0])
const selectedReconcileMonth = computed(() => {
  const value = reconcileMonthFromDateRange(managerDateFrom.value, managerDateTo.value) || reconcileLoadedMonth.value
  return { value, label: value || '请选择日期范围' }
})
const managerDateRangeInvalid = computed(() => Boolean(
  managerDateFrom.value && managerDateTo.value && managerDateFrom.value > managerDateTo.value
))
const reconcileUsesBootstrapOverview = computed(() => {
  const requestedMonth = reconcileMonthFromDateRange(managerDateFrom.value, managerDateTo.value)
  if (!requestedMonth) return true
  const range = reconcileOverviewDateRange.value
  return Boolean(
    range.from
    && managerDateFrom.value === range.from
    && managerDateTo.value === range.to
  )
})
const selectedReconcileScope = computed(() => reconcileScopeOptions[reconcileScopeIndex.value] || reconcileScopeOptions[0])
const selectedReconcileAssemblyStatus = computed(() => reconcileAssemblyStatusOptions[reconcileAssemblyStatusIndex.value] || reconcileAssemblyStatusOptions[0])
const reconcileMoldOptions = computed(() => uniqueReconcileOptions(
  reconcileCandidates.value,
  'moldId',
  'moldNo',
  selectedReconcileScope.value.value === 'mold_batch' ? '选择模具' : '全部模具'
))
const selectedReconcileMold = computed(() => reconcileMoldOptions.value[reconcileMoldIndex.value] || reconcileMoldOptions.value[0])
const reconcileAssemblyOptions = computed(() => uniqueReconcileOptions(
  reconcileCandidates.value.filter((row) => (
    (!selectedReconcileMold.value.value || Number(row.moldId ?? row.mold_id) === Number(selectedReconcileMold.value.value))
  )),
  'assemblyId',
  'assemblyNo',
  '选择组装单'
))
const selectedReconcileAssembly = computed(() => reconcileAssemblyOptions.value[reconcileAssemblyIndex.value] || reconcileAssemblyOptions.value[0])
const scopedReconcileCandidateRows = computed(() => {
  if (selectedReconcileScope.value.value === 'mold_batch' && (!selectedReconcileMold.value.value || !selectedReconcileAssembly.value.value)) return []
  return reconcileCandidates.value.filter((row) => {
    const assemblyStatus = firstText(row.assemblyStatus, row.assembly_status)
    const statusMatches = !selectedReconcileAssemblyStatus.value.value || assemblyStatus === selectedReconcileAssemblyStatus.value.value
    const moldMatches = selectedReconcileScope.value.value !== 'mold_batch' || !selectedReconcileMold.value.value || Number(row.moldId ?? row.mold_id) === Number(selectedReconcileMold.value.value)
    const assemblyMatches = selectedReconcileScope.value.value !== 'mold_batch' || !selectedReconcileAssembly.value.value || Number(row.assemblyId ?? row.assembly_id) === Number(selectedReconcileAssembly.value.value)
    return statusMatches && moldMatches && assemblyMatches
  })
})
const reconcileEligibleRows = computed(() => scopedReconcileCandidateRows.value.filter(reconcileRowEligible))
const reconcileCandidateGroups = computed(() => summarizeReconcileCandidateGroups(scopedReconcileCandidateRows.value))
const reconcileCandidatePageCount = computed(() => getReconcileCandidatePageCount(
  reconcileCandidateGroups.value,
  RECONCILE_CANDIDATE_PAGE_SIZE
))
const visibleReconcileCandidateGroups = computed(() => paginateReconcileCandidateGroups(
  reconcileCandidateGroups.value,
  reconcileCandidatePage.value,
  RECONCILE_CANDIDATE_PAGE_SIZE
))
const reconcileCandidateEmptyText = computed(() => (
  selectedReconcileScope.value.value === 'mold_batch' && (!selectedReconcileMold.value.value || !selectedReconcileAssembly.value.value)
    ? '请选择模具和组装单后查看可发起项。'
    : '当前筛选条件下暂无可发起对账的流水。'
))
const selectedReconcileGroupRows = computed(() => {
  if (!selectedReconcileGroup.value) return []
  return scopedReconcileCandidateRows.value.filter((row) => reconcilePartnerId(row) === Number(selectedReconcileGroup.value.partnerId))
})
const selectedReconcileMoldGroups = computed(() => groupReconcileCandidatesByMold(selectedReconcileGroupRows.value))
const selectedReconcileSelectableRows = computed(() => selectedReconcileGroupRows.value.filter(reconcileRowEligible))
const selectedReconcileRows = computed(() => selectedReconcileGroupRows.value.filter((row) => Boolean(selectedReconcileLedgerMap.value[reconcileLedgerId(row)])))
const allReconcileCandidateRowsSelected = computed(() => allReconcileMoldLedgersSelected(
  selectedReconcileSelectableRows.value,
  selectedReconcileLedgerMap.value
))
const filteredReconcileStatusRecords = computed(() => reconcileStatusRecordRows.value.filter((item) => (
  isReconcileDateInRange(item.occurredAt, managerDateFrom.value, managerDateTo.value)
)))
watch([managerDateFrom, managerDateTo], () => {
  if (managerDateRangeInvalid.value) return
  reconcileCandidatePage.value = 1
  resetReconcileSelection()
  reconcileError.value = ''
  if (selectedReconcileStatus.value.value === 'launchable') queryReconcilePanel()
})
watch(
  () => [reconcileCandidateGroups.value.length, selectedReconcileStatus.value.value, reconcileHasQueried.value],
  () => {
    reconcileCandidatePage.value = Math.min(reconcileCandidatePage.value, reconcileCandidatePageCount.value)
  }
)
const normalizedReconcilePreview = computed(() => reconcileResponseData(record(reconcilePreview.value)))
const reconcilePreviewRows = computed(() => reconcileResponseDetails(normalizedReconcilePreview.value))
const reconcilePreviewGenerated = computed(() => (
  firstText(normalizedReconcilePreview.value.resultMode) === 'generated' ||
  Number(normalizedReconcilePreview.value.id ?? normalizedReconcilePreview.value.statementId ?? normalizedReconcilePreview.value.statement_id) > 0
))
const reconcilePreviewStatementNo = computed(() => firstText(
  normalizedReconcilePreview.value.statementNo,
  normalizedReconcilePreview.value.statement_no,
  reconcilePreviewGenerated.value ? '正式对账单' : '预览结果'
))
const reconcilePreviewStatementId = computed(() => {
  const data = normalizedReconcilePreview.value
  const value = Number(data.id ?? data.statementId ?? data.statement_id)
  return value > 0 ? value : 0
})
const reconcileChainTitle = computed(() => firstText(
  reconcileChainRow.value?.ledgerNo,
  reconcileChainRow.value?.ledger_no,
  reconcileChainRow.value?.partName,
  reconcileChainRow.value?.part_name,
  '当前流水'
))
const reconcileChainSubject = computed(() => {
  const row = reconcileChainRow.value || {}
  const bizType = firstText(
    row.purchaseType,
    row.purchase_type,
    normalizedReconcilePreview.value.bizType,
    normalizedReconcilePreview.value.biz_type
  )
  if (bizType === 'material') {
    return [firstText(row.materialName, row.material_name), firstText(row.materialCode, row.material_code)]
      .filter(Boolean)
      .join(' / ') || '-'
  }
  return [firstText(row.partNo, row.part_no), firstText(row.partName, row.part_name)]
    .filter(Boolean)
    .join(' / ') || '-'
})
const reconcileChainMoldAssembly = computed(() => [
  firstText(reconcileChainRow.value?.moldNo, reconcileChainRow.value?.mold_no),
  firstText(reconcileChainRow.value?.assemblyNo, reconcileChainRow.value?.assembly_no)
].filter(Boolean).join(' / ') || '-')
const reconcileChainAmount = computed(() => formatReconcileAmount(
  reconcilePreviewRowDispute(reconcileChainRow.value || {})?.hasAmount
    ? reconcilePreviewRowDispute(reconcileChainRow.value || {}).originalAmount
    : reconcilePreviewRowAmount(reconcileChainRow.value || {}),
  reconcilePreviewCurrency(reconcileChainRow.value || {})
))
const reconcileChainFlowLabel = computed(() => reconcileChainNodes.value.map(reconcileChainNodeTitle).join(' → '))
const reconcilePreviewTitle = computed(() => [
  firstText(normalizedReconcilePreview.value.partnerName, normalizedReconcilePreview.value.partner_name, selectedReconcileGroup.value?.partnerName, '对账单位'),
  firstText(normalizedReconcilePreview.value.statementMonth, normalizedReconcilePreview.value.statement_month, selectedReconcileMonth.value.label)
].filter(Boolean).join(' · '))
const reconcilePreviewApprovalSteps = computed(() => normalizeList(
  normalizedReconcilePreview.value.approvalSteps || normalizedReconcilePreview.value.approval_steps
).sort((left, right) => Number(left.stepOrder ?? left.step_order) - Number(right.stepOrder ?? right.step_order)))
const reconcilePreviewApprovalGroups = computed(() => groupReconcileApprovalSteps(reconcilePreviewApprovalSteps.value))
const reconcilePreviewLatestDispute = computed(() => latestReconcileDispute(normalizedReconcilePreview.value))
const reconcilePreviewDisputeComparison = computed(() => reconcileDisputeStatementComparison(normalizedReconcilePreview.value))
const reconcilePreviewSummaryItems = computed(() => {
  const data = normalizedReconcilePreview.value
  const currency = firstText(data.currency, reconcilePreviewRows.value[0]?.currency, 'CNY')
  const bizType = firstText(data.bizType, data.biz_type)
    .split(new RegExp('[,，、|/]+'))
    .map((value) => reconcileBizTypeLabel(value.trim()))
    .filter(Boolean)
    .join('、') || '-'
  const amount = (camel, snake, fallback = 0) => formatReconcileAmount(data[camel] ?? data[snake] ?? fallback, currency)
  return [
    { label: '对账单位', value: firstText(data.partnerName, data.partner_name, '-') },
    { label: '对账月份', value: firstText(data.statementMonth, data.statement_month, '-') },
    { label: ['part_outsource', 'process_outsource', 'outsource'].some((type) => firstText(data.bizType, data.biz_type).includes(type)) ? '委外类型' : '业务分类', value: bizType },
    { label: '明细数量', value: `${reconcilePreviewRows.value.length} 条` },
    { label: '价税合计', value: amount('amountWithTax', 'amount_with_tax') },
    { label: '协商扣款', value: amount('adjustmentAmount', 'adjustment_amount') },
    { label: '抹零', value: amount('roundingAmount', 'rounding_amount') },
    { label: '开票金额', value: amount('invoiceAmount', 'invoice_amount') }
  ]
})
const reconcilePreviewUnassignedAdjustment = computed(() => {
  const total = normalizeList(
    normalizedReconcilePreview.value.adjustmentBreakdown || normalizedReconcilePreview.value.adjustment_breakdown
  ).filter((item) => Number(item.ledgerId ?? item.ledger_id) <= 0)
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
  if (!total) return ''
  const formatted = formatReconcileAmount(Math.abs(total), firstText(normalizedReconcilePreview.value.currency, 'CNY'))
  return total > 0 ? `-${formatted}` : `+${formatted}`
})
const activeReconcileConversation = computed(() => {
  const state = record(sessionState.value)
  return isReconcileConversationSession(state)
})
const activeReconcileReference = computed(() => {
  const state = record(sessionState.value)
  const procurementContext = record(state.procurementContext)
  const statementId = Number(firstText(procurementContext.statementId, procurementContext.statement_id))
  const statementNo = firstText(procurementContext.statementNo, procurementContext.statement_no)
  const taskId = firstText(
    state.currentTaskId,
    state.current_task_id,
    state.taskId,
    state.task_id,
    procurementContext.taskId,
    procurementContext.task_id
  )
  return { statementId: statementId > 0 ? statementId : 0, statementNo, taskId }
})
function clearReconcileConversationPollTimer() {
  if (!reconcileConversationPollTimer) return
  clearTimeout(reconcileConversationPollTimer)
  reconcileConversationPollTimer = null
}
function pauseReconcileConversationPolling() {
  reconcileConversationPolling = false
  clearReconcileConversationPollTimer()
  reconcileConversationLoadToken += 1
  reconcileConversationLoading.value = false
}
function pausePurchaseManagerReconcileConversationPolling() {
  managerExceptionPageVisible = false
  stopManagerExceptionPolling()
  pauseReconcileConversationPolling()
}
function scheduleReconcileConversationPoll(detail = reconcileConversationDetail.value) {
  clearReconcileConversationPollTimer()
  if (
    !reconcileConversationPolling
    || !activeReconcileConversation.value
    || (detail && reconcileConversationIsTerminal(detail))
  ) return
  reconcileConversationPollTimer = setTimeout(() => {
    reconcileConversationPollTimer = null
    void loadActiveReconcileConversation(true, { background: true })
  }, RECONCILE_CONVERSATION_POLL_INTERVAL)
}
function clearReconcileConversationDetail() {
  reconcileConversationPolling = false
  clearReconcileConversationPollTimer()
  reconcileConversationLoadToken += 1
  reconcileConversationDetail.value = null
  reconcileConversationDetailKey.value = ''
  reconcileConversationLoading.value = false
  reconcileConversationError.value = ''
  reconcileConversationProgressKey = ''
}
const normalizedReconcileConversationDetail = computed(() => reconcileResponseData(record(reconcileConversationDetail.value)))
const activeReconcileConversationTitle = computed(() => {
  const data = normalizedReconcileConversationDetail.value
  return [
    firstText(data.statementNo, data.statement_no, activeReconcileReference.value.statementNo, '正式对账单'),
    firstText(data.statusLabel, data.status_label, data.status)
  ].filter(Boolean).join(' · ')
})
const reconcileConversationSummaryItems = computed(() => {
  const data = normalizedReconcileConversationDetail.value
  const rows = reconcileResponseDetails(data)
  const currency = firstText(data.currency, rows[0]?.currency, 'CNY')
  return [
    { label: '对账单位', value: firstText(data.partnerName, data.partner_name, '-') },
    { label: '对账月份', value: firstText(data.statementMonth, data.statement_month, '-') },
    { label: '明细数量', value: `${rows.length} 条` },
    { label: '价税合计', value: formatReconcileAmount(data.amountWithTax ?? data.amount_with_tax, currency) }
  ]
})
const reconcileConversationApprovalSteps = computed(() => normalizeList(
  normalizedReconcileConversationDetail.value.approvalSteps
  || normalizedReconcileConversationDetail.value.approval_steps
  || normalizedReconcileConversationDetail.value.workflowSteps
  || normalizedReconcileConversationDetail.value.workflow_steps
  || normalizedReconcileConversationDetail.value.steps
).sort((left, right) => Number(left.stepOrder ?? left.step_order) - Number(right.stepOrder ?? right.step_order)))
function reconcileConversationStepDone(step = {}) {
  if (step.done === true) return true
  return ['approved', 'completed', 'done', 'passed'].includes(firstText(step.status).toLowerCase())
}
const purchaseWorkbenchGroups = computed(() => {
  const groups = new Map()
  workbenchRows.value.forEach((source) => {
    const label = workbenchProjectLabel(source)
    const key = label || 'unknown'
    const current = groups.get(key) || { key, label: label || '未关联模具', rows: [] }
    const executions = workbenchFlattenExecutionRows(source)
    const status = aggregateManagerWorkbenchStatus(executions)
    current.rows.push({
      ...source,
      key: firstText(source.key, source.id, `${key}:${source.workbenchDisplayTitle || source.requestNo || current.rows.length}`),
      tone: status.tone,
      status: status.label,
      workbenchTypeLabel: workbenchMaterialType(executions[0] || source)
    })
    groups.set(key, current)
  })
  return Array.from(groups.values()).map((group) => {
    const status = aggregateManagerWorkbenchStatus(group.rows.flatMap(workbenchFlattenExecutionRows))
    return {
      ...group,
      rows: group.rows.sort((left, right) => firstText(left.workbenchDisplayTitle, left.requestNo).localeCompare(firstText(right.workbenchDisplayTitle, right.requestNo), 'zh-CN')),
      tone: status.tone,
      status: status.label,
      visibleGroupCount: group.rows.reduce((sum, row) => sum + workbenchVisibleGroupCount(row), 0)
    }
  }).sort((left, right) => left.label.localeCompare(right.label, 'zh-CN'))
})
const workbenchExecutionItems = computed(() => purchaseWorkbenchGroups.value.flatMap((group) => group.rows.flatMap((row) => normalizeList(row.executionRows))))
const workbenchRequestCount = computed(() => workbenchExecutionItems.value.length)
const workbenchMaterialGroupCount = computed(() => purchaseWorkbenchGroups.value.reduce((sum, group) => sum + group.visibleGroupCount, 0))
const workbenchPendingCount = computed(() => workbenchExecutionItems.value.filter((row) => ['pending', 'active', 'accepting', 'danger'].includes(row.tone || orderGroupKey(row))).length)
const workbenchTrackingCount = computed(() => workbenchExecutionItems.value.filter((row) => ['tracking', 'done'].includes(row.tone || orderGroupKey(row))).length)
const managerWorkbenchSubtitle = computed(() => workbenchRequestCount.value
  ? `${workbenchRequestCount.value} 项采购待办 · ${workbenchMaterialGroupCount.value} 个物料组`
  : '采购主管统一查看采购申请、订单与报价')
const orderBusinessTypeItems = Object.freeze([
  { key: 'all', label: '全部业务' },
  { key: 'purchase', label: '采购订单' },
  { key: 'reconcile', label: '对账单' }
])
const orderViewItems = Object.freeze([
  { key: 'all', label: '全部' },
  { key: 'active', label: '进行中' },
  { key: 'archived', label: '已归档' }
])
const orderNodeFilterItems = Object.freeze([
  { key: 'all', label: '全部节点' },
  { key: 'request', label: '采购申请' },
  { key: 'inquiry_pending', label: '待报价' },
  { key: 'inquiry_followup', label: '催报价' },
  { key: 'quote_submitted', label: '已报价' },
  { key: 'quote_confirmation', label: '报价确认' },
  { key: 'accept_pending', label: '待接单' },
  { key: 'accept_followup', label: '催单中' },
  { key: 'exception', label: '异常处理' },
  { key: 'followup', label: '跟单中' },
  { key: 'shipment', label: '发货 / 在途' },
  { key: 'receiving', label: '入库待确认' },
  { key: 'archived', label: '已归档' }
])
const orderShipmentFilterItems = Object.freeze([
  { key: 'all', label: '全部' },
  { key: 'shipped', label: '已发货' },
  { key: 'not_shipped', label: '未发货' }
])
const orderNodeFilterIndex = computed(() => Math.max(0, orderNodeFilterItems.findIndex((item) => item.key === orderNodeFilter.value)))
const orderShipmentFilterIndex = computed(() => Math.max(0, orderShipmentFilterItems.findIndex((item) => item.key === orderShipmentStatus.value)))
const selectedOrderNodeFilter = computed(() => orderNodeFilterItems[orderNodeFilterIndex.value])
const selectedOrderShipmentFilter = computed(() => orderShipmentFilterItems[orderShipmentFilterIndex.value])
const orderRows = computed(() => orderAllRows.value.filter((row) => {
  if (orderBusinessTypeFilter.value !== 'all' && orderTraceKind(row) !== orderBusinessTypeFilter.value) return false
  if (orderView.value === 'archived' && !orderIsArchived(row)) return false
  if (orderView.value === 'active' && orderIsArchived(row)) return false
  return orderNodeFilter.value === 'all' || orderNodeKey(row) === orderNodeFilter.value
}))
const orderPurchaseCount = computed(() => orderRows.value.filter((row) => orderTraceKind(row) === 'purchase').length)
const orderReconcileCount = computed(() => orderRows.value.filter((row) => orderTraceKind(row) === 'reconcile').length)
const orderEmptyText = computed(() => orderView.value === 'archived' ? '暂无已归档订单。' : orderView.value === 'active' ? '暂无进行中订单流程。' : '暂无订单记录。')
const orderReconcileRows = computed(() => {
  const rows = new Map()
  orderRows.value.filter((row) => orderTraceKind(row) === 'reconcile').forEach((row) => {
    const key = firstText(orderPayload(row).statementId, orderPayload(row).statement_id, orderPayload(row).statementNo, orderPayload(row).statement_no, orderNo(row))
    if (!rows.has(key)) rows.set(key, row)
  })
  return Array.from(rows.values())
})
const orderTraceGroups = computed(() => {
  const groups = new Map()
  orderRows.value.filter((row) => orderTraceKind(row) === 'purchase').forEach((row, index) => {
    const moldNo = orderMoldNo(row) || '未关联模具'
    const groupKey = moldNo
    if (!groups.has(groupKey)) groups.set(groupKey, { key: groupKey, moldNo, orders: [] })
    const group = groups.get(groupKey)
    const entry = { row, index, key: orderKey(row, index) }
    group.orders.push(entry)
  })
  return Array.from(groups.values()).map((group) => ({
    key: group.key,
    moldNo: group.moldNo,
    orders: group.orders
  }))
})
const selectedOrderEntry = computed(() => {
  const entries = orderRows.value.map((row, index) => ({ row, index, key: orderKey(row, index) }))
  return entries.find((entry) => entry.key === selectedOrderKey.value) || null
})
const selectedOrder = computed(() => selectedOrderEntry.value?.row || null)
const approvalDetailEntries = computed(() => detailEntries(approvalDetail.value))
const approvalDetailRows = computed(() => normalizeList(approvalDetail.value.items || approvalDetail.value.rows || approvalDetail.value.details || approvalDetail.value.materials))
const approvalMaterialSections = computed(() => {
  const widget = record(approvalDetail.value.detailWidget || approvalDetail.value.detail_widget)
  const sections = normalizeList(widget.sections).filter(isPurchaseMaterialSection)
  if (sections.length) return sections
  return approvalDetailRows.value.length
    ? [{ title: '采购明细', rows: approvalDetailRows.value }]
    : []
})
const approvalMaterialCount = computed(() => approvalMaterialSections.value.reduce((total, section) => total + materialSectionRows(section).length, 0))
const approvalMaterialSubtitle = computed(() => {
  const orderNo = selectedApproval.value ? approvalNo(selectedApproval.value) : approvalDetailValue(approvalDetail.value, 'requestNo', 'request_no', 'businessNo', 'business_no')
  const moldNo = firstText(
    approvalDetailValue(approvalDetail.value, 'moldNo', 'mold_no', 'moldCode', 'mold_code'),
    approvalMoldNo(selectedApproval.value || {})
  )
  return [orderNo, moldNo ? `模具 ${moldNo}` : ''].filter(Boolean).join(' · ')
})
const approvalPurchaseSummaryEntries = computed(() => purchaseContextSummaryEntries())
const outsourceApprovalLumpSum = computed(() => isOutsourceLumpSumPricing(outsourceApprovalPricing.value))
const approvalNodes = computed(() => normalizeList(approvalDetail.value.nodes || approvalDetail.value.workflow?.nodes))
const approvalRecords = computed(() => normalizeList(approvalDetail.value.records || approvalDetail.value.workflow?.records))
const commentRequired = computed(() => Boolean(approvalInteraction.value.commentRequired || approvalInteraction.value.comment_required))
const approvalVersion = computed(() => approvalReviewedVersion(
  approvalDetail.value,
  approvalInteraction.value,
  selectedApproval.value
))
const approvalVersionRequired = computed(() => {
  const row = selectedApproval.value || {}
  const businessType = firstText(row.businessType, row.business_type, approvalDetailValue(approvalDetail.value, 'businessType', 'business_type'))
  const processCode = firstText(row.processCode, row.process_code, approvalDetailValue(approvalDetail.value, 'processCode', 'process_code', 'templateCode', 'template_code'))
  return (
    approvalRequiresVersion(approvalDetail.value) ||
    approvalRequiresVersion(row) ||
    businessType.toLowerCase() === 'purchase_manual_dispatch' ||
    processCode.toLowerCase() === 'purchase_manual_dispatch_approval'
  )
})
const approvalActionDisabled = computed(() => (
  detailLoading.value ||
  actionLoading.value ||
  detailStale.value ||
  (isOutsourceApprovalRow(selectedApproval.value || {}) && (!outsourceApprovalPricing.value || outsourceApprovalPricingError.value)) ||
  (approvalVersionRequired.value && !approvalVersion.value) ||
  !canOpenApproval(selectedApproval.value || {})
))

const MOBILE_STATUS_LABELS = Object.freeze({
  pending_match: '待匹配',
  pending: '待处理',
  pending_split: '待拆单',
  split_pending: '待拆单',
  pending_receive_site: '待收货点',
  split_grouped: '待拆单',
  draft: '草稿',
  created: '已创建',
  quote_pending: '待报价',
  pending_quote: '待报价',
  quote_collecting: '待报价',
  published: '待报价',
  awaiting_quote: '待报价',
  inquiry_sent: '待报价',
  requires_quote: '待询价',
  unpriced: '待询价',
  pending_order: '待下单',
  pending_decision: '待决策',
  decision_pending: '待决策',
  awaiting_backend_order: '待下单',
  pending_approval: '待审批',
  approval_pending: '待审批',
  price_approval_pending: '价格待审批',
  accepted: '已接单',
  order_accepted: '已接单',
  supplier_order_accepted: '已接单',
  tracking: '跟单中',
  followup: '跟单中',
  shipping: '发货中',
  delivering: '配送中',
  arrival_pending: '待到货',
  partially_received: '部分到货',
  completed: '已完成',
  closed: '已关闭',
  done: '已完成',
  exception: '异常',
  blocked: '已阻塞',
  failed: '失败',
  rejected: '已驳回',
  cancelled: '已取消',
  canceled: '已取消'
})
const MOBILE_APPROVAL_STATUS_LABELS = Object.freeze({
  ...MOBILE_STATUS_LABELS,
  pending: '待审批',
  active: '待审批',
  submitted: '已提交',
  approved: '已通过',
  approve: '已通过',
  completed: '已完成',
  rejected: '已驳回',
  reject: '已驳回'
})
function statusCodeKey(value) {
  return firstText(value).toLowerCase().replace(/[\s-]+/g, '_')
}
function localizedMobileStatus(value, fallback = '', labels = MOBILE_STATUS_LABELS) {
  const text = firstText(value)
  if (!text) return fallback
  return labels[statusCodeKey(text)] || text
}
function firstLocalizedMobileStatus(values = [], fallback = '', labels = MOBILE_STATUS_LABELS) {
  for (const value of values) {
    const text = firstText(value)
    if (text) return localizedMobileStatus(text, fallback, labels)
  }
  return fallback
}
function approvalKey(row = {}) { return firstText(row.taskId, row.task_id, row.requestId, row.request_id, row.businessKey, row.businessNo, JSON.stringify(row)) }
function approvalNo(row = {}) { return firstText(row.businessNo, row.business_no, row.requestNo, row.request_no, row.businessKey, row.orderNo, row.order_no, '待审批单据') }
function approvalTitle(row = {}) { return firstText(row.title, row.summary, row.description, row.businessTypeLabel, '采购审批') }
function approvalStatus(row = {}) { return firstLocalizedMobileStatus([row.statusLabel, row.status_label, row.status], '待审批', MOBILE_APPROVAL_STATUS_LABELS) }
function approvalBusinessType(row = {}) {
  return localizedApprovalBusinessType(firstText(row.businessTypeLabel, row.business_type_label, row.businessType, row.business_type, row.processName, '采购审批'))
}
function approvalMoldNo(row = {}) { const direct = firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code); if (direct) return direct; const candidate = firstText(row.title, row.summary).split(/\s+/)[0]; return /^[A-Za-z0-9_-]+$/.test(candidate) ? candidate : '' }
function approvalNodeName(row = {}) { return firstText(row.nodeName, row.node_name, row.currentNodeName, row.current_node_name) }
function hasTaskId(row = {}) { return Boolean(firstText(row.taskId, row.task_id)) }
function approvalCardHint(row = {}) { if (!hasTaskId(row)) return '缺少 taskId，仅供查看'; if (!approvalInstanceId(row) || !approvalBusinessKey(row)) return '审批标识不完整，仅供查看'; if (!approvalIsPending(row)) return '任务状态已变化，请刷新'; if (!approvalActions(row).length) return '当前账号无可执行审批动作'; return '点击查看 ERP 审批详情' }
function hasApprovalAction(action) { return approvalActions(selectedApproval.value || {}).includes(String(action).toLowerCase()) && approvalIsPending(selectedApproval.value || {}) }
function taskTitle(task = {}) { return firstText(task.title, task.name, task.businessNo, 'AI业务待办') }
function taskSummary(task = {}) { return firstText(task.summary, task.subtitle, task.description, task.payload?.summary, '点击在对话中继续处理') }
function formatDate(value) { if (!value) return '-'; const date = new Date(value); if (Number.isNaN(date.getTime())) return String(value); return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` }
function orderEvents(row = {}) { return normalizeList(record(row).events) }
function orderPayload(row = {}) {
  const events = orderEvents(row)
  return record(events.length ? events[events.length - 1]?.payload : record(row).payload)
}
function orderPayloadText(row = {}, ...keys) {
  const events = orderEvents(row)
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const payload = record(events[index]?.payload)
    const value = firstText(...keys.map((key) => payload[key]))
    if (value) return value
  }
  const payload = orderPayload(row)
  return firstText(...keys.map((key) => payload[key]))
}
function orderTraceKind(row = {}) {
  const entryType = orderPayloadText(row, 'entryType', 'entry_type').toLowerCase()
  return entryType.startsWith('purchase_reconcile') ? 'reconcile' : 'purchase'
}
function orderNo(row = {}) {
  const payload = orderPayload(row)
  const identifiers = record(row.identifiers)
  if (orderTraceKind(row) === 'reconcile') {
    return firstText(payload.statementNo, payload.statement_no, row.statementNo, row.statement_no, '未命名对账单')
  }
  return procurementDocumentLabel([
    identifiers.orderNo,
    row.orderNo,
    row.order_no,
    row.purchaseOrderNo,
    row.purchase_order_no,
    payload.orderNo,
    payload.order_no,
    payload.externalOrderNo,
    payload.external_order_no,
    payload.purchaseOrderNo,
    payload.purchase_order_no,
    row.requestNo,
    row.request_no,
    payload.requestNo,
    payload.request_no,
    identifiers.requestNo,
    row.businessNo,
    row.business_no
  ], '未命名单据')
}
function orderMoldNo(row = {}) { const payload = orderPayload(row); const identifiers = record(row.identifiers); return firstText(identifiers.moldNo, purchaseOrderMoldNo(row), row.projectNo, row.project_no, payload.moldNo, payload.mold_no, payload.projectNo, payload.project_no) }
function orderRequestNo(row = {}) { const payload = orderPayload(row); const identifiers = record(row.identifiers); return firstText(identifiers.requestNo, row.requestNo, row.request_no, payload.requestNo, payload.request_no) }
function orderStatus(row = {}) { const payload = orderPayload(row); const events = orderEvents(row); const latest = record(events[events.length - 1]); return firstLocalizedMobileStatus([latest.status_label, row.current_status_label, row.statusLabel, row.status_label, row.currentStatusLabel, row.status, payload.statusLabel, payload.status], '状态未知') }
function orderTitle(row = {}) { return firstText(row.title, row.summary, row.description, orderNo(row)) }
function orderSupplier(row = {}) { const payload = orderPayload(row); return firstText(orderPayloadText(row, 'partnerName', 'partner_name', 'supplierName', 'supplier_name', 'processorName', 'processor_name'), row.supplierName, row.supplier_name, payload.supplierName, payload.supplier_name) }
function orderBusinessType(row = {}) { return orderTraceKind(row) === 'reconcile' ? '对账单' : firstText(row.businessTypeLabel, row.business_type_label, row.businessType, row.business_type, row.orderType, '采购订单') }
function orderKey(row = {}, index = 0) { return firstText(row.traceKey, row.trace_key, row.id, row.orderId, row.order_id, `${orderNo(row)}-${index}`) }
function orderGroupKey(row = {}) { return purchaseOrderGroupKey(row) }
function orderUpdatedAt(row = {}) { const events = orderEvents(row); const latest = record(events[events.length - 1]); return firstText(latest.occurred_at, latest.created_at, purchaseOrderUpdatedAt(row)) }
function orderMatchesQueryAndDates(row = {}) { return purchaseOrderMatchesQueryAndDates(row, { keyword: orderQuery.value, dateFrom: orderDateFrom.value, dateTo: orderDateTo.value }) }
const ORDER_TRACE_STAGE_LABELS = Object.freeze({
  purchase_request_generated: '采购申请', buyer_split_pending: '待采购拆单', quote: '询价', quote_published: '询价已发布', quote_pending: '待报价', inquiry_pending: '待报价', quote_collecting: '报价收集中', awaiting_quote_eta: '等待报价承诺', quote_eta_committed: '报价承诺', quote_followup_active: '催报价', quote_followup_requested: '催报价', inquiry_replied: '已回复报价', quote_replied: '已报价', quote_submitted: '已报价', quote_submitted_to_erp: '报价已提交', price_approval: '报价确认', quote_confirmation: '报价确认', accept_pending: '待接单', pending_acceptance: '待接单', supplier_acceptance: '待接单', acceptance_following: '催单中', supplier_timeout: '催单中', supplier_accepted: '已接单', supplier_rejected: '已拒绝', accepted: '跟单中', followup: '跟单中', followup_active: '跟单中', supplier_order_followup_active: '跟单中', exception: '异常处理', exception_active: '异常处理', exception_processing: '异常处理', shipment_pending: '待发货', shipment_recorded: '已发货', shipment_in_transit: '在途', arrival_inbound_pending: '入库待确认', receiving: '入库待确认', generated: '待发起确认', internal_confirming: '内部确认中', internal_confirmed: '待外部确认', internal_rejected: '内部退回', supplier_disputed: '外部有异议', dispute_processing: '异议处理中', reconcile_completed: '已归档', external_confirmed: '已归档', archived: '已归档', completed: '已完成', rejected: '已拒绝', cancelled: '已取消'
})
const ORDER_TRACE_NODE_RULES = Object.freeze({
  request: /采购申请|采购申请生成|purchase[_ -]?request|buyer[_ -]?split/i,
  inquiry_pending: /待报价|询价中|询价已发布|报价待回复|等待报价承诺|quote[_ -]?(pending|published|collecting)|inquiry[_ -]?pending/i,
  inquiry_followup: /催报价|报价催办|quote[_ -]?(followup|reminder)/i,
  quote_submitted: /已报价|报价已提交|quote[_ -]?(replied|submitted)|quoted/i,
  quote_confirmation: /报价确认|价格审批|price[_ -]?approval|quote[_ -]?confirmation/i,
  accept_pending: /待接单|接单待确认|accept[_ -]?pending|pending[_ -]?acceptance|supplier[_ -]?acceptance/i,
  accept_followup: /催单中|接单催办|acceptance[_ -]?following|supplier[_ -]?timeout/i,
  exception: /异常处理|异常中|exception[_ -]?(active|processing)|supplier[_ -]?exception/i,
  followup: /跟单中|已接单|回复已收到|callback|followup|supplier[_ -]?accepted|accepted/i,
  shipment: /发货|在途|shipment|shipping|delivery/i,
  receiving: /入库待确认|收货|到货|receiving|arrival[_ -]?inbound/i,
  archived: /已归档|对账完成|reconcile[_ -]?completed|external[_ -]?confirmed|archived/i
})
function orderStageLabel(stage, status = '') {
  const normalized = firstText(stage).toLowerCase().replace(/[ -]+/g, '_')
  if (ORDER_TRACE_STAGE_LABELS[normalized]) return ORDER_TRACE_STAGE_LABELS[normalized]
  const statusText = firstText(status)
  if (/已归档|对账完成|外部已确认/.test(statusText)) return '已归档'
  if (statusText && !/[a-z]/i.test(statusText)) return statusText
  return normalized ? '流程进行中' : '状态已更新'
}
function orderNodeLabel(row = {}) {
  const events = orderEvents(row)
  const latest = record(events[events.length - 1])
  const payload = orderPayload(row)
  const currentNode = firstText(payload.currentNodeName, payload.current_node_name)
  return currentNode && !/[a-z]/i.test(currentNode)
    ? currentNode
    : orderStageLabel(currentNode || firstText(latest.stage, row.current_stage), firstText(latest.status_label, row.current_status_label))
}
function orderNodeKey(row = {}) {
  const events = orderEvents(row)
  const latest = record(events[events.length - 1])
  const currentText = [latest.stage, latest.status_label, latest.next_action, latest.blocker, row.current_stage, row.current_status_label].filter(Boolean).join(' ')
  const historyText = [row.current_stage, row.current_status_label, row.next_action, ...events.flatMap((event) => [event.stage, event.status_label, event.next_action, event.blocker])].filter(Boolean).join(' ')
  const ordered = ['archived', 'exception', 'receiving', 'shipment', 'quote_confirmation', 'quote_submitted', 'inquiry_followup', 'inquiry_pending', 'accept_followup', 'accept_pending', 'followup', 'request']
  return ordered.find((key) => ORDER_TRACE_NODE_RULES[key].test(currentText)) || ordered.find((key) => ORDER_TRACE_NODE_RULES[key].test(historyText)) || 'followup'
}
function orderIsArchived(row = {}) { return orderNodeKey(row) === 'archived' }
function orderCurrentProgress(row = {}) {
  const events = orderEvents(row)
  const latest = record(events[events.length - 1])
  const value = firstText(latest.blocker, latest.next_action, row.blocker, row.next_action)
  return value && !/[a-z]/i.test(value) ? value : '等待下一步'
}
function orderDocumentTypeLabel(row = {}) { return orderTraceKind(row) === 'reconcile' ? '对账单' : '采购订单' }
function orderReconcilePeriod(row = {}) { return firstText(orderPayloadText(row, 'statementMonth', 'statement_month'), '待补账期') }
function orderReconcileDetailLabel(row = {}) { const count = Number(orderPayloadText(row, 'statementLedgerCount', 'statement_ledger_count', 'ledgerCount', 'ledger_count')) || 0; return count > 0 ? `${count} 条对账明细` : '查看整单明细' }
function orderReconcileScope(row = {}) { const moldNos = orderPayloadText(row, 'moldNo', 'mold_no'); const count = Number(orderPayloadText(row, 'moldCount', 'mold_count')) || 0; return count > 0 ? `${count} 个模具${moldNos ? `（${moldNos}）` : ''}` : moldNos || '整张对账单' }
function orderEventLabel(event = {}) { return orderStageLabel(event.stage, event.status_label) }
function orderEventAction(event = {}) { const value = firstText(event.blocker, event.next_action); return value && !/[a-z]/i.test(value) ? value : '' }
function normalizedProcurementDocumentNo(value) {
  const text = firstText(value)
  if (!text || /^\d+$/.test(text)) return ''
  if (/^(purchase-approval|auto-route|erp-decision-group|erp-purchase-order|debug):/i.test(text)) return ''
  return text
}
function procurementDocumentLabel(values = [], fallback = '') {
  const labels = values.map(normalizedProcurementDocumentNo).filter(Boolean)
  return labels.find((value) => /^PO/i.test(value)) ||
    labels.find((value) => /^PG/i.test(value)) ||
    labels.find((value) => /^PR/i.test(value)) ||
    labels.find((value) => /^(OUT-BATCH|OUT-|OO-|ENT-BATCH|ENT-)/i.test(value)) ||
    fallback
}
function workbenchDocumentNumberLabel(value) {
  const text = firstText(value, '未识别单号')
  if (/^PG(?=[-_]?\d)/i.test(text)) return `拆单组号：${text}`
  if (/^PR(?=[-_]?\d)/i.test(text)) return `采购申请号：${text}`
  if (/^PO(?=[-_]?\d)/i.test(text)) return `采购订单号：${text}`
  return text
}
function workbenchProjectLabel(row = {}) {
  if (row.workbenchProjectLabel) return row.workbenchProjectLabel
  return orderMoldNo(row) || extractMoldLabel(firstText(row.title, row.summary, row.description, orderNo(row))) || '未关联模具'
}
function extractMoldLabel(value) {
  const text = firstText(value)
  const match = text.match(/M\d{4,}(?:[.-]?P\d+)?/i)
  return match ? match[0] : ''
}
function workbenchOrderDisplayLabel(row = {}) {
  const payload = orderPayload(row)
  return procurementDocumentLabel([
    row.orderNo,
    row.order_no,
    row.purchaseOrderNo,
    row.purchase_order_no,
    payload.orderNo,
    payload.order_no,
    payload.externalOrderNo,
    payload.external_order_no,
    payload.purchaseOrderNo,
    payload.purchase_order_no,
    row.requestNo,
    row.request_no,
    payload.requestNo,
    payload.request_no
  ], '当前订单')
}
function workbenchDesignOrderLabel(row = {}) {
  const payload = orderPayload(row)
  const label = firstText(row.requestNo, row.request_no, payload.requestNo, payload.request_no)
  if (label) return label
  const orderLabel = workbenchOrderDisplayLabel(row)
  return /^PR/i.test(orderLabel) ? orderLabel : '未关联设计订单'
}
function workbenchOrderIdentity(row = {}, index = 0) {
  return firstText(workbenchOrderDisplayLabel(row), orderKey(row, index))
}
function workbenchRequestNo(row = {}, index = 0) { return firstText(row.workbenchDisplayTitle, workbenchDesignOrderLabel(row), orderNo(row), `采购申请${index + 1}`) }
function managerRecordHasValues(value = {}) { return value && typeof value === 'object' && Object.keys(value).length > 0 }
function managerFirstRecordText(records = [], keys = []) {
  for (const item of records) {
    const source = record(item)
    for (const key of keys) {
      const text = firstText(source[key])
      if (text) return text
    }
  }
  return ''
}
function managerRecordArrayByKeys(records = [], keys = []) {
  const rows = []
  records.forEach((item) => {
    const source = record(item)
    keys.forEach((key) => {
      rows.push(...normalizeList(source[key]).map((row) => record(row)).filter(managerRecordHasValues))
    })
  })
  return rows
}
function managerFirstPositiveNumber(records = [], keys = []) {
  for (const item of records) {
    const source = record(item)
    for (const key of keys) {
      const value = Number(source[key])
      if (Number.isFinite(value) && value > 0) return value
    }
  }
  return 0
}
function managerWorkbenchSourceRecords(row = {}) {
  const children = normalizeList(row.executionRows)
  if (children.length) return children.flatMap((item) => managerWorkbenchSourceRecords(item))
  const payload = orderPayload(row)
  const order = record(payload.order)
  const nestedOrderPayload = record(order.payload || payload.orderPayload || payload.order_payload)
  const erpPayload = record(payload.erpPayload || payload.erp_payload || order.erpPayload || order.erp_payload)
  const erpProgress = record(payload.erpProgress || payload.erp_progress || order.erpProgress || order.erp_progress || erpPayload.erpProgress || erpPayload.erp_progress)
  const erpItem = record(payload.erpExecutionItem || payload.erp_execution_item || order.erpExecutionItem || order.erp_execution_item || erpPayload.erpExecutionItem || erpPayload.erp_execution_item)
  const erpDetail = record(payload.erpExecutionDetail || payload.erp_execution_detail || order.erpExecutionDetail || order.erp_execution_detail || erpPayload.erpExecutionDetail || erpPayload.erp_execution_detail)
  return [row, payload, order, nestedOrderPayload, erpPayload, erpProgress, erpItem, erpDetail, record(erpDetail.item), record(payload.group), record(erpPayload.group)]
    .filter(managerRecordHasValues)
}
function managerWorkbenchStateValues(row = {}) {
  return managerWorkbenchSourceRecords(row).flatMap((item) => [
    item.status,
    item.statusLabel,
    item.status_label,
    item.currentStatusLabel,
    item.current_status_label,
    item.acceptanceStatus,
    item.acceptance_status,
    item.acceptanceStatusLabel,
    item.acceptance_status_label,
    item.orderAcceptanceStatus,
    item.order_acceptance_status,
    item.orderAcceptanceStatusLabel,
    item.order_acceptance_status_label,
    item.acceptStatus,
    item.accept_status,
    item.acceptStatusLabel,
    item.accept_status_label,
    item.businessStage,
    item.business_stage,
    item.stage,
    item.priceStatus,
    item.price_status,
    item.pricingStatus,
    item.pricing_status,
    item.routeStatus,
    item.route_status,
    item.routeStatusLabel,
    item.route_status_label,
    item.supplierReleaseStatus,
    item.supplier_release_status,
    item.action,
    item.actionKey,
    item.action_key
  ]).map((value) => firstText(value)).filter(Boolean)
}
function normalizedManagerWorkbenchStateValues(row = {}) {
  return managerWorkbenchStateValues(row).map((value) => value.toLowerCase())
}
function managerWorkbenchActionValues(row = {}) {
  return managerWorkbenchSourceRecords(row).flatMap((item) => normalizeList(item.actions).map((value) => {
    const action = record(value)
    return firstText(action.value, action.key, action.type, action.name, action.code, value).toLowerCase()
  }).filter(Boolean))
}
function managerWorkbenchHasState(row = {}, values = []) {
  const normalized = normalizedManagerWorkbenchStateValues(row)
  return normalized.some((value) => values.includes(value))
}
function managerWorkbenchHasText(row = {}, matcher) {
  return managerWorkbenchStateValues(row).some((value) => matcher(value.trim()))
}
function managerWorkbenchHasPendingAcceptance(row = {}) {
  return managerWorkbenchHasState(row, [
    'awaiting_supplier_acceptance',
    'supplier_acceptance_published',
    'accept_pending',
    'pending_acceptance',
    'pending_supplier_acceptance',
    'awaiting_acceptance',
    'waiting_supplier_acceptance',
    'order_pending_acceptance'
  ]) || managerWorkbenchHasText(row, (value) => /待接单|待供应商接单|待供应商确认|待确认接单/.test(value))
}
function managerWorkbenchHasQuotedCandidate(row = {}) {
  const records = managerWorkbenchSourceRecords(row)
  if (managerFirstPositiveNumber(records, ['quotedCount', 'quoted_count', 'replyCount', 'reply_count', 'submittedQuoteCount', 'submitted_quote_count', 'supplierQuotedCount', 'supplier_quoted_count'])) return true
  if (managerFirstRecordText(records, ['replySummary', 'reply_summary', 'quoteReplySummary', 'quote_reply_summary', 'supplierReplySummary', 'supplier_reply_summary', 'quoteSummary', 'quote_summary'])) return true
  const candidates = managerRecordArrayByKeys(records, [
    'quoteReplies',
    'quote_replies',
    'replySummaries',
    'reply_summaries',
    'quoteSummaryRows',
    'quote_summary_rows',
    'quoteResults',
    'quote_results',
    'supplierQuotes',
    'supplier_quotes',
    'quotes',
    'candidateSuppliers',
    'candidate_suppliers',
    'supplierQueue',
    'supplier_queue',
    'assignments',
    'dispatches'
  ])
  return candidates.some((candidate) => {
    const status = firstText(candidate.status, candidate.statusCode, candidate.status_code).toLowerCase()
    const price = Number(candidate.totalPrice ?? candidate.total_price ?? candidate.price ?? candidate.quotePrice ?? candidate.quote_price)
    return ['quote_replied', 'quote_submitted', 'quoted', 'submitted_to_erp', 'quote_submitted_to_erp'].includes(status) ||
      Number.isFinite(price) && price > 0 ||
      Boolean(firstText(candidate.quotedAt, candidate.quoted_at, candidate.repliedAt, candidate.replied_at))
  })
}
function managerWorkbenchStatusFromRow(row = {}) {
  const children = normalizeList(row.executionRows)
  if (children.length) return aggregateManagerWorkbenchStatus(children)
  const records = managerWorkbenchSourceRecords(row)
  const status = managerFirstRecordText(records, ['statusLabel', 'status_label', 'currentStatusLabel', 'current_status_label', 'status'])
  const normalized = firstText(status).toLowerCase()
  const priceStatus = managerFirstRecordText(records, ['priceStatus', 'price_status', 'pricingStatus', 'pricing_status']).toLowerCase()
  const stage = managerFirstRecordText(records, ['businessStage', 'business_stage', 'stage']).toLowerCase()
  const actions = managerWorkbenchActionValues(row)
  const hasState = (values) => managerWorkbenchHasState(row, values) || values.includes(normalized) || values.includes(priceStatus)

  if (hasState(['exception', 'exception_reported', 'supplier_exception_reported', 'purchase_exception_reported', 'delivery_exception_reported'])) return { label: '异常', tone: 'danger' }
  if (hasState(['price_approval_pending', 'pending_price_approval']) || managerWorkbenchHasText(row, (value) => ['待总经理审批', '待董事长审批'].includes(value))) return { label: '待审批', tone: 'active' }
  if (
    hasState(['price_approval_required', 'price_approval', 'quote_replied', 'quote_submitted', 'quoted', 'submitted_to_erp', 'quote_submitted_to_erp']) ||
    actions.includes('submit_price_approval') ||
    managerWorkbenchHasText(row, (value) => /价格待审批|需提交价格审批|待提交价格审批|已报价/.test(value))
  ) return { label: '价格待审批', tone: 'active' }
  if (hasState(['quote_pending', 'quote_collecting', 'published', 'awaiting_quote', 'inquiry_sent']) || managerWorkbenchHasText(row, (value) => /待报价|已询价|询价中/.test(value))) return { label: '待报价', tone: 'active' }
  if (hasState(['requires_quote', 'unpriced']) || managerWorkbenchHasText(row, (value) => value === '待询价')) return { label: '待询价', tone: 'active' }
  if (managerWorkbenchHasPendingAcceptance(row) || (stage === 'purchase' && !hasState(['accepted', 'order_accepted', 'supplier_order_accepted', 'rejected', 'order_rejected', 'supplier_rejected']))) return { label: '待接单', tone: 'accepting' }
  if (hasState(['accepted', 'order_accepted', 'supplier_order_accepted', 'delivery_created', 'supplier_delivery_created', 'shipment_created', 'shipping', 'delivering', 'arrival_pending', 'closed', 'completed', 'done']) || managerWorkbenchHasText(row, (value) => /已接单|跟单中|已发货|发货中/.test(value))) return { label: '跟单中', tone: 'done' }
  if (hasState(['pending_order', 'pending_decision', 'decision_pending', 'route_failed', 'route_partially_failed', 'awaiting_backend_order']) || managerWorkbenchHasText(row, (value) => /待下单|未下单|待决策/.test(value))) return { label: '待下单', tone: 'success' }
  if (hasState(['pending_match'])) return { label: '待匹配', tone: 'pending' }
  if (hasState(['pending_split', 'split_pending', 'pending_receive_site', 'split_grouped', 'pending', 'draft', 'created'])) return { label: '待拆单', tone: 'pending' }
  const label = localizedMobileStatus(status, '待拆单')
  return { label: label && label !== '待处理' ? label : '待拆单', tone: 'pending' }
}
function aggregateManagerWorkbenchStatus(rows = []) {
  const statuses = rows.map(managerWorkbenchStatusFromRow)
  if (!statuses.length) return { label: '暂无状态', tone: 'muted' }
  if (statuses.some((item) => item.tone === 'danger')) return statuses.find((item) => item.tone === 'danger') || { label: '异常', tone: 'danger' }
  if (statuses.some((item) => item.label === '待拆单')) return { label: '待拆单', tone: 'pending' }
  const active = statuses.filter((item) => item.tone === 'active')
  if (active.length) {
    return active.find((item) => item.label === '待审批') ||
      active.find((item) => item.label === '价格待审批') ||
      active.find((item) => item.label === '待报价') ||
      active.find((item) => item.label === '待询价') ||
      active[0]
  }
  if (statuses.some((item) => item.tone === 'success')) return { label: '待下单', tone: 'success' }
  if (statuses.some((item) => item.tone === 'accepting')) return { label: '待接单', tone: 'accepting' }
  if (statuses.every((item) => item.tone === 'done')) return { label: '跟单中', tone: 'done' }
  return statuses[0]
}
function workbenchFlattenExecutionRows(row = {}) {
  const rows = normalizeList(row.executionRows)
  if (row.kind === 'purchase_design_order') {
    return rows.flatMap((item) => workbenchFlattenExecutionRows(item))
  }
  if (row.kind === 'purchase_order_summary') return rows.length ? rows.flatMap((item) => workbenchFlattenExecutionRows(item)) : [row]
  return rows.length ? rows : [row]
}
function workbenchRowMeta(row = {}) { const executions = workbenchFlattenExecutionRows(row); const details = executions.flatMap(orderDetailRows); if (details.length) return `${details.length}条明细`; const suppliers = new Set(executions.map(orderSupplier).filter(Boolean)); return suppliers.size ? `${suppliers.size}家供应商` : `${executions.length}条执行记录` }
function workbenchMaterialType(row = {}) {
  const payload = orderPayload(row)
  return firstText(
    row.materialTypeLabel,
    row.material_type_label,
    row.materialType,
    row.material_type,
    row.procurementCategory,
    row.procurement_category,
    payload.materialTypeLabel,
    payload.materialType,
    '采购'
  )
}
function workbenchVisibleGroupCount(row = {}) {
  if (row.kind === 'purchase_design_order') return Math.max(normalizeList(row.executionRows).length, 1)
  if (row.kind === 'purchase_order_summary') return 1
  const groupKeys = row.executionRows.flatMap((execution) => orderDetailRows(execution).map((detail) => firstText(
    detail.groupNo,
    detail.group_no,
    detail.splitGroupNo,
    detail.split_group_no,
    detail.materialTypeLabel,
    detail.material_type_label,
    detail.materialType,
    detail.material_type
  ))).filter(Boolean)
  return Math.max(new Set(groupKeys).size, row.executionRows.length ? 1 : 0)
}
function workbenchTone(tone) {
  return { exception: 'danger', danger: 'danger', pending: 'pending', active: 'tracking', tracking: 'tracking', accepting: 'tracking', completed: 'success', success: 'success', done: 'success', muted: 'success' }[tone] || 'pending'
}
function workbenchGroupProgress(group = {}) {
  const rows = normalizeList(group.rows)
  const orderCount = rows.reduce((sum, row) => sum + normalizeList(row.executionRows).length, 0)
  return `${rows.length}个申请 · ${orderCount}个订单`
}
function managerWorkbenchTaskKind(row = {}) {
  const sources = [row, ...workbenchFlattenExecutionRows(row)]
  const text = sources.map((item) => `${managerWorkbenchIsQuoteRow(item) ? 'quote' : ''} ${firstText(item.status, item.statusLabel, item.currentStatusLabel)} ${workbenchTone(item.tone)} ${workbenchMaterialType(item)}`).join(' ').toLowerCase()
  if (/异常|exception|danger/.test(text)) return 'exception'
  if (sources.some(managerWorkbenchIsQuoteRow) || /报价|quote|询价/.test(text)) return 'quote'
  return 'tracking'
}
function managerDateMatches(value) {
  const date = firstText(value).slice(0, 10)
  if (!date) return true
  if (managerDateFrom.value && date < managerDateFrom.value) return false
  if (managerDateTo.value && date > managerDateTo.value) return false
  return true
}
function approvalDate(row = {}) {
  return firstText(row.updatedAt, row.updated_at, row.createdAt, row.created_at, row.taskCreatedAt, row.task_created_at, row.actionTime, row.action_time)
}
function managerWorkbenchRowDate(row = {}) {
  const executions = workbenchFlattenExecutionRows(row)
  return firstText(orderUpdatedAt(executions[0] || row), row.updatedAt, row.updated_at, row.createdAt, row.created_at)
}
function managerWorkbenchRowMatchesFilters(row = {}) {
  const keyword = managerWorkbenchKeyword.value.trim().toLowerCase()
  const searchable = [
    workbenchProjectLabel(row),
    workbenchRequestNo(row),
    workbenchMaterialType(row),
    workbenchRowMeta(row),
    ...workbenchFlattenExecutionRows(row).map((item) => `${orderNo(item)} ${orderMoldNo(item)} ${orderSupplier(item)}`)
  ].join(' ').toLowerCase()
  if (keyword && !searchable.includes(keyword)) return false
  if (selectedManagerWorkbenchStatus.value.value !== 'all' && managerWorkbenchTaskKind(row) !== selectedManagerWorkbenchStatus.value.value) return false
  if (!managerDateMatches(managerWorkbenchRowDate(row))) return false
  return true
}
function applyManagerWorkbenchFilters() {
  syncWorkbenchGroupExpansion()
}
function clearManagerWorkbenchKeyword() {
  managerWorkbenchKeyword.value = ''
  applyManagerWorkbenchFilters()
}
function changeManagerWorkbenchStatus(event) {
  managerWorkbenchStatusIndex.value = Number(event.detail.value) || 0
  applyManagerWorkbenchFilters()
}
function selectManagerWorkbenchStatus(value) {
  const index = managerWorkbenchStatusItems.value.findIndex((item) => item.value === value)
  managerWorkbenchStatusIndex.value = index >= 0 ? index : 0
  applyManagerWorkbenchFilters()
}
function changeManagerDateFrom(event) {
  const next = firstText(event?.detail?.value)
  if (managerDateTo.value && next > managerDateTo.value) {
    toast.showErrorToast('结束日期不能早于开始日期')
    return
  }
  managerDateFrom.value = next
}
function changeManagerDateTo(event) {
  const next = firstText(event?.detail?.value)
  if (managerDateFrom.value && next < managerDateFrom.value) {
    toast.showErrorToast('结束日期不能早于开始日期')
    return
  }
  managerDateTo.value = next
}
function clearManagerDates() {
  managerDateFrom.value = ''
  managerDateTo.value = ''
}
function changeManagerQuickLocate(event) {
  managerQuickLocateIndex.value = Number(event.detail.value) || 0
  const target = selectedManagerQuickLocate.value.value
  scrollIntoView.value = `manager-dashboard-${target}`
  setTimeout(() => { scrollIntoView.value = '' }, 400)
}
function workbenchGroupExpanded(group = {}) { return expandedWorkbenchGroups.value[firstText(group.key, group)] === true }
function toggleWorkbenchGroup(group = {}) {
  const key = firstText(group.key, group)
  expandedWorkbenchGroups.value = { ...expandedWorkbenchGroups.value, [key]: !workbenchGroupExpanded(group) }
}
function workbenchRowExpanded(row = {}) { return expandedWorkbenchRows.value[row.key] === true }
function openOrToggleWorkbenchRow(row = {}) {
  expandedWorkbenchRows.value = { ...expandedWorkbenchRows.value, [row.key]: !workbenchRowExpanded(row) }
}
function workbenchExecutionLabel(row = {}, index = 0) { return workbenchDocumentNumberLabel(firstText(row.workbenchDisplayTitle, row.purchaseOrderNoDisplay, row.purchaseOrderNo, row.purchase_order_no, row.orderNo, row.order_no, orderNo(row), `采购订单 ${index + 1}`)) }
function workbenchExecutionMeta(row = {}) { return firstText(orderSupplier(row), orderBusinessType(row), '采购执行') }
function workbenchExecutionProgress(row = {}) {
  const details = orderDetailRows(row)
  return details.length ? `${details.length}条明细` : formatDate(orderUpdatedAt(row))
}
function managerWorkbenchIsQuoteRow(row = {}) {
  const documentNo = firstText(row.workbenchDisplayTitle, row.purchaseOrderNoDisplay, workbenchOrderDisplayLabel(row))
  const states = normalizedManagerWorkbenchStateValues(row)
  return /^PG\d+/i.test(documentNo) || states.some((value) => value.includes('quote') || value.includes('inquiry') || value.includes('报价') || value.includes('询价'))
}
function managerWorkbenchInQuoteCompareStage(row = {}) {
  const states = normalizedManagerWorkbenchStateValues(row)
  return states.some((value) => (
    value === 'quote' ||
    value === 'inquiry' ||
    [
      'quote_collecting',
      'awaiting_backend_order',
      'quote_expired',
      'quote_replied',
      'quote_submitted',
      'quoted',
      'submitted_to_erp',
      'quote_submitted_to_erp',
      'price_approval_required',
      'price_approval'
    ].includes(value) ||
    value.includes('待报价') ||
    value.includes('已报价') ||
    value.includes('询价') ||
    value.includes('报价')
  ))
}
function managerWorkbenchNeedsPriceApprovalSubmission(row = {}) {
  const states = normalizedManagerWorkbenchStateValues(row)
  const actions = managerWorkbenchActionValues(row)
  return states.includes('price_approval_required') ||
    states.includes('price_approval') ||
    states.includes('价格待审批') ||
    states.includes('待提交价格审批') ||
    states.includes('需提交价格审批') ||
    actions.includes('submit_price_approval')
}
function managerWorkbenchAwaitingPriceApproval(row = {}) {
  const states = normalizedManagerWorkbenchStateValues(row)
  return states.some((value) => ['price_approval_pending', 'pending_price_approval', '待总经理审批', '待董事长审批', '待审批'].includes(value))
}
function managerWorkbenchQuoteReadyForComparison(row = {}) {
  return managerWorkbenchInQuoteCompareStage(row) && managerWorkbenchHasQuotedCandidate(row)
}
function managerWorkbenchActions(row = {}) {
  const actions = []
  actions.push({ value: 'detail', label: managerWorkbenchIsQuoteRow(row) ? '报价详情' : '明细' })
  if (managerWorkbenchAwaitingPriceApproval(row)) return actions
  if (managerWorkbenchNeedsPriceApprovalSubmission(row)) {
    actions.push({ value: 'price_approval', label: '提交审批' })
  } else if (managerWorkbenchQuoteReadyForComparison(row)) {
    actions.push({ value: 'submit_quotes', label: '比价' })
  }
  return actions
}
function syncWorkbenchGroupExpansion() { const next = {}; purchaseWorkbenchGroups.value.forEach((group, index) => { next[group.key] = expandedWorkbenchGroups.value[group.key] ?? index === 0 }); expandedWorkbenchGroups.value = next }
function buildPurchaseWorkbenchRows(orders = []) {
  const executionRows = orders
    .map((order, index) => {
      const payload = orderPayload(order)
      return {
        ...order,
        id: firstText(order.id, payload.id, order.itemKey, order.item_key, payload.itemKey, payload.item_key, `purchase-workbench:${index}`),
        kind: 'purchase_execution',
        payload: {
          ...payload,
          order
        }
      }
    })
    .filter((row) => workbenchOrderDisplayLabel(row) || workbenchProjectLabel(row))

  const designNodes = new Map()
  executionRows.forEach((row) => {
    const projectLabel = workbenchProjectLabel(row)
    const designOrderLabel = workbenchDesignOrderLabel(row)
    const designKey = `${projectLabel}:${designOrderLabel}`
    const designNode = designNodes.get(designKey) || {
      id: `purchase-design-order:${designKey}`,
      key: `purchase-design-order:${designKey}`,
      kind: 'purchase_design_order',
      workbenchProjectLabel: projectLabel,
      workbenchDisplayTitle: designOrderLabel,
      requestNo: designOrderLabel,
      purchaseOrderNoDisplay: designOrderLabel,
      executionRows: []
    }
    designNode.executionRows = buildPurchaseOrderTreeRows([
      ...designNode.executionRows.flatMap((item) => normalizeList(item.executionRows).length ? item.executionRows : [item]),
      row
    ], designNode.id)
    designNodes.set(designKey, designNode)
  })
  return Array.from(designNodes.values())
}
function buildPurchaseOrderTreeRows(rows = [], requestKey = '') {
  const summaries = new Map()
  rows.forEach((row, index) => {
    const orderLabel = workbenchOrderIdentity(row, index)
    const key = `${requestKey}:${orderLabel}`
    const current = summaries.get(key)
    if (current) {
      current.executionRows.push(row)
      const status = aggregateManagerWorkbenchStatus(current.executionRows)
      current.tone = status.tone
      current.status = status.label
      return
    }
    const status = aggregateManagerWorkbenchStatus([row])
    summaries.set(key, {
      ...row,
      id: `purchase-order-summary:${key}`,
      key: `purchase-order-summary:${key}`,
      kind: 'purchase_order_summary',
      workbenchProjectLabel: workbenchProjectLabel(row),
      workbenchDisplayTitle: orderLabel,
      purchaseOrderNoDisplay: orderLabel,
      executionRows: [row],
      tone: status.tone,
      status: status.label
    })
  })
  return Array.from(summaries.values())
}
function purchaseWorkbenchRawOrderKey(order = {}, index = 0) {
  const payload = orderPayload(order)
  return firstText(
    order.id,
    order.itemKey,
    order.item_key,
    payload.id,
    payload.itemKey,
    payload.item_key,
    order.externalOrderId,
    order.external_order_id,
    order.orderNo,
    order.order_no,
    order.purchaseOrderNo,
    order.purchase_order_no,
    order.requestNo,
    order.request_no,
    `${index}`
  )
}
function openWorkbenchOrder(row = {}, execution = null) {
  const executionRows = normalizeList(execution?.executionRows)
  const target = executionRows[0] || execution || workbenchFlattenExecutionRows(row)[0]
  if (!target) return
  const query = firstText(row.workbenchDisplayTitle, row.requestNo, execution?.workbenchDisplayTitle, orderNo(target))
  orderQueryDraft.value = query
  orderQuery.value = query
  orderGroup.value = 'all'
  orderDateFrom.value = ''
  orderDateTo.value = ''
  orderAllRows.value = workbenchExecutionItems.value
  currentMode.value = PAGE_MODE.ORDER
  selectedOrderKey.value = orderKey(target, orderAllRows.value.indexOf(target))
  nextTick(() => orderDetailPopup.value?.open('bottom'))
}
function managerWorkbenchActionPrompt(row = {}, action = '') {
  const documentNo = firstText(row.workbenchDisplayTitle, row.purchaseOrderNoDisplay, workbenchOrderDisplayLabel(row), orderNo(row))
  if (action === 'price_approval') return `请打开 ${documentNo} 的价格待审批提交审批处理界面`
  if (action === 'submit_quotes') return `请打开 ${documentNo} 的多供应商比价处理界面`
  return `请查看 ${documentNo} 的报价详情`
}
function handleManagerWorkbenchAction(row = {}, action = '') {
  if (action === 'detail') {
    openWorkbenchOrder(row, row)
    return
  }
  inputText.value = managerWorkbenchActionPrompt(row, action)
  currentMode.value = PAGE_MODE.CHAT
  nextTick(scrollToBottom)
}
function toggleOrderDetail(row, index) { const key = orderKey(row, index); expandedOrderKey.value = expandedOrderKey.value === key ? '' : key }
function clearOrderDates() { orderDateFrom.value = ''; orderDateTo.value = '' }
function orderDetailRows(row = {}) { const events = orderEvents(row); if (events.length) return [...events].reverse(); const payload = orderPayload(row); return normalizeList(row.details || row.items || row.lines || row.assignments || payload.details || payload.items || payload.lines || payload.assignments) }
function orderDetailEntries(row = {}) {
  if (orderTraceKind(row) === 'reconcile') {
    return [
      { key: 'statementNo', label: '对账单号', value: orderNo(row) },
      { key: 'period', label: '账期', value: orderReconcilePeriod(row) },
      { key: 'partner', label: '对账单位', value: orderSupplier(row) },
      { key: 'scope', label: '对账范围', value: orderReconcileScope(row) }
    ].filter((entry) => entry.value)
  }
  const payload = orderPayload(row)
  const values = [{ key: 'orderNo', label: '采购订单号', value: orderNo(row) }, { key: 'requestNo', label: '申请号', value: orderRequestNo(row) }, { key: 'designOrderNo', label: '设计订单号', value: firstText(row.designOrderNo, row.design_order_no, payload.designOrderNo, payload.design_order_no) }, { key: 'moldNo', label: '模号', value: orderMoldNo(row) }, { key: 'supplier', label: '供应商', value: orderSupplier(row) }, { key: 'status', label: '当前节点', value: orderNodeLabel(row) }]
  return values.filter((entry) => entry.value)
}
function matchingApproval(row = {}) { if (orderTraceKind(row) === 'reconcile') return null; const businessNo = orderNo(row); return approvalRows.value.find((approval) => businessNo && [approvalNo(approval), approvalBusinessKey(approval)].includes(businessNo) && canOpenApproval(approval)) }
function orderSecondary(row = {}) { return [orderMoldNo(row), orderSupplier(row), orderBusinessType(row)].filter(Boolean).join(' · ') || formatDate(orderUpdatedAt(row)) }
function selectedOrderAction(row = {}) { return matchingApproval(row) ? '可进入审批' : '查看执行详情' }
function orderTraceGroupExpanded(key) { return expandedOrderGroups.value[key] === true }
function toggleOrderTraceGroup(key) { expandedOrderGroups.value = { ...expandedOrderGroups.value, [key]: !orderTraceGroupExpanded(key) } }
function selectOrder(row, index) {
  const key = orderKey(row, index)
  selectedOrderKey.value = key
  nextTick(() => orderDetailPopup.value?.open('bottom'))
}
function closeOrderDetail() {
  orderDetailPopup.value?.close()
  selectedOrderKey.value = ''
}
function normalizeMessage(raw = {}) { const role = firstText(raw.role, raw.type, 'assistant'); const meta = record(raw.metadata || raw.meta); return { role: role.includes('user') ? 'user' : 'assistant', content: firstText(raw.content, raw.text, raw.message), createdAt: firstText(raw.createdAt, raw.created_at, raw.time, raw.timestamp, new Date().toISOString()), widgets: normalizeList(raw.widgets || raw.uiWidgets || raw.ui_widgets || meta.widgets) } }
function messageKey(message, index) { return `${message.createdAt || index}-${index}` }
function widgetKey(widget = {}, index = 0) { return `${firstText(widget.id, widget.key, widget.type, widget.title, 'widget')}-${index}` }
function widgetTitle(widget = {}) { return firstText(widget.title, widget.name, widget.type, '结果明细') }
function widgetSubtitle(widget = {}) { return firstText(widget.subtitle, widget.summary, widget.description) }
function widgetBadges(widget = {}) { if (isProcurementAmountTreeWidget(widget)) return ['实时数据']; const data = record(widget.data); return normalizeList(widget.badges || widget.tags || data.badges || data.tags).map((item) => firstText(item.label, item.value, item)).filter(Boolean).slice(0, 6) }
function widgetStats(widget = {}) {
  const data = record(widget.data)
  return normalizeList(widget.stats || data.stats).map((item) => ({ label: firstText(item.label, item.name), value: firstText(item.value, item.count, item.text) })).filter((item) => item.label && item.value).slice(0, 6)
}
function isProcurementAmountTreeWidget(widget = {}) { return firstText(widget.type, widget.widgetType, widget.widget_type).toLowerCase() === 'procurement.amount.tree' }
function isPartStatusTimelineWidget(widget = {}) { return firstText(widget.type, widget.widgetType, widget.widget_type).toLowerCase() === 's14.mold_full_chain.part_status' }
function isProcurementS10StatusWidget(widget = {}) { return firstText(widget.type, widget.widgetType, widget.widget_type).toLowerCase() === 'procurement.s10.status' }
function widgetActionLabel(widget = {}) { if (isProcurementAmountTreeWidget(widget) || isProcurementS10StatusWidget(widget)) return '查看明细'; if (isPartStatusTimelineWidget(widget)) return '查看流程'; return firstText(widget.actionLabel, widget.action_label, widget.primaryAction?.label, widget.primary_action?.label, widget.action?.label) }
function handleWidgetAction(widget = {}) {
  if (isProcurementAmountTreeWidget(widget)) {
    amountTreePopup.value?.open(widget)
    return
  }
  if (isPartStatusTimelineWidget(widget)) {
    partStatusPopup.value?.open(widget)
    return
  }
  if (isProcurementS10StatusWidget(widget)) {
    s10StatusPopup.value?.open(widget)
    return
  }
  const action = firstText(widget.action?.mode, widget.action?.type, widget.action, widget.type).toLowerCase()
  if (/order|trace|purchase/.test(action)) currentMode.value = PAGE_MODE.ORDER
}
function rowText(row) { if (!row || typeof row !== 'object') return String(row ?? '-'); return Object.entries(row).filter(([, value]) => value !== undefined && value !== null && typeof value !== 'object').slice(0, 5).map(([key, value]) => `${key}: ${value}`).join(' · ') || '-' }
const WORKFLOW_STATUS_LABELS = Object.freeze({ approved: '已通过', approve: '已通过', completed: '已完成', submitted: '已提交', submit: '已提交', pending: '待审批', waiting: '待流转', rejected: '已驳回', reject: '已驳回', cancelled: '已取消', transferred: '已转交', transfer: '已转交' })
const WORKFLOW_NODE_LABELS = Object.freeze({ DESIGN_MANAGER_APPROVAL: '设计主管审批', PURCHASE_MANAGER_APPROVAL: '采购主管审批', GENERAL_MANAGER_APPROVAL: '董事长审批', END: '结束' })
function workflowRawStatus(row = {}) { return firstText(row.status, row.action, row.taskStatus, row.task_status).toLowerCase() }
function workflowStatusLabel(row = {}) { const status = workflowRawStatus(row); return WORKFLOW_STATUS_LABELS[status] || firstText(row.statusLabel, row.status_label, status, '未知状态') }
function workflowStatusTone(row = {}) { const status = workflowRawStatus(row); if (['approved', 'approve', 'completed', 'submitted', 'submit'].includes(status)) return 'done'; if (['rejected', 'reject', 'cancelled'].includes(status)) return 'rejected'; if (status === 'pending') return 'pending'; return 'waiting' }
function reconcileApprovalGroupTone(group = {}) { const status = firstText(group.status).toLowerCase(); if (['approved', 'completed', 'done'].includes(status)) return 'done'; if (status === 'rejected') return 'rejected'; if (status === 'pending') return 'pending'; return 'waiting' }
function workflowNodeTitle(node = {}) { const code = firstText(node.nodeCode, node.node_code); return firstText(node.nodeName, node.node_name, WORKFLOW_NODE_LABELS[code], '流程节点') }
function workflowNodeMeta(node = {}) { const parts = []; const operator = firstText(node.actionUserName, node.action_user_name, node.approverName, node.assigneeName); const time = firstText(node.completedAt, node.completed_at, node.updatedAt, node.updated_at, node.startedAt, node.started_at); if (operator) parts.push(`处理人：${operator}`); if (time) parts.push(`时间：${formatDate(time)}`); return parts.join(' · ') || (workflowRawStatus(node) === 'waiting' ? '等待前序节点完成' : '暂无更多信息') }
function approvalRecordTitle(item = {}) { return firstText(item.nodeName, item.node_name, '审批记录') }
function approvalRecordMeta(item = {}) { const parts = []; const approver = firstText(item.approverName, item.approver_name, item.actionUserName, item.action_user_name); const time = firstText(item.actionTime, item.action_time, item.updatedAt, item.updated_at, item.createdAt, item.created_at); if (approver) parts.push(`处理人：${approver}`); if (time) parts.push(`时间：${formatDate(time)}`); return parts.join(' · ') || '暂无处理信息' }
function approvalRecordComment(item = {}) { return firstText(item.comment, item.opinion, item.remark) }
const APPROVAL_BUSINESS_TYPE_LABELS = Object.freeze({
  design_order: '设计采购申请',
  purchase_request: '采购申请',
  outsource_order: '委外订单',
  outsource_order_approval: '委外订单',
  purchase_manual_dispatch: '人工直派审批'
})
const APPROVAL_URGENCY_LABELS = Object.freeze({ normal: '普通', urgent: '加急', very_urgent: '特急' })
const APPROVAL_SUMMARY_STATUS_LABELS = Object.freeze({ ...WORKFLOW_STATUS_LABELS, pending: '审批中' })
const APPROVAL_PROCESS_LABELS = Object.freeze({
  design_new_model_approval: '设计新模审批',
  design_modify_model_approval: '设计改模审批',
  outsource_order_approval: '委外订单审批',
  purchase_manual_dispatch_approval: '人工直派审批'
})
function localizedApprovalBusinessType(value = '') {
  const text = firstText(value)
  return APPROVAL_BUSINESS_TYPE_LABELS[text.toLowerCase()] || text
}
function localizedApprovalProcess(value = '') {
  const text = firstText(value)
  return APPROVAL_PROCESS_LABELS[text.toLowerCase()] || text
}
function approvalDetailValue(detail = {}, ...keys) {
  const request = record(detail.request)
  const task = record(detail.task)
  const roots = [
    record(request.businessData || request.business_data),
    record(task.businessData || task.business_data),
    record(detail.businessData || detail.business_data),
    record(detail.payload),
    request,
    task,
    record(detail)
  ]
  for (const root of roots) {
    const value = firstText(...keys.map((key) => root[key]))
    if (value) return value
  }
  return ''
}
function detailEntries(detail = {}) {
  const businessType = approvalDetailValue(detail, 'businessType', 'business_type')
  const processCode = approvalDetailValue(detail, 'processCode', 'process_code', 'templateCode', 'template_code')
  const status = approvalDetailValue(detail, 'status', 'taskStatus', 'task_status')
  return [
    { key: 'requestNo', label: businessType.includes('outsource') ? '委外订单号' : '申请单号', value: approvalDetailValue(detail, 'requestNo', 'request_no', 'businessNo', 'business_no', 'orderNo', 'order_no', 'outsourceOrderNo', 'outsource_order_no') },
    { key: 'projectNo', label: '项目号', value: approvalDetailValue(detail, 'projectNo', 'project_no') },
    { key: 'moldNo', label: '模号', value: approvalDetailValue(detail, 'moldNo', 'mold_no', 'moldCode', 'mold_code') },
    { key: 'partnerName', label: businessType.includes('outsource') ? '加工商' : '供应商', value: approvalDetailValue(detail, 'processorName', 'processor_name', 'supplierName', 'supplier_name', 'partnerName', 'partner_name') },
    { key: 'amount', label: '金额', value: approvalDetailValue(detail, 'totalAmount', 'total_amount', 'amount', 'awardAmount', 'award_amount') },
    { key: 'submitter', label: '发起人', value: approvalDetailValue(detail, 'submitterName', 'submitter_name', 'createdByName', 'created_by_name', 'applicantName', 'applicant_name') },
    { key: 'businessType', label: '业务类型', value: localizedApprovalBusinessType(businessType) },
    { key: 'processCode', label: '审批流程', value: localizedApprovalProcess(processCode) },
    { key: 'nodeName', label: '当前节点', value: approvalDetailValue(detail, 'nodeName', 'node_name', 'currentNodeName', 'current_node_name') },
    { key: 'status', label: '状态', value: WORKFLOW_STATUS_LABELS[String(status).toLowerCase()] || status }
  ].filter((entry) => entry.value)
}
function materialSectionRows(section = {}) { return normalizeList(section.rows || section.items || section.data) }
function materialSectionTitle(section = {}) { return firstText(section.title, section.label, section.name, '采购明细') }
function isPurchaseMaterialSection(section = {}) {
  const title = materialSectionTitle(section)
  if (/采购明细|物料明细/.test(title)) return true
  if (/审批流程|流程节点|审批历史/.test(title)) return false
  return materialSectionRows(section).some((row) => firstText(row.materialNo, row.material_no, row.materialName, row.material_name, row.itemCodeFull, row.item_code_full))
}
function objectValue(source = {}, ...keys) {
  for (const key of keys) {
    const value = source[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') return value
  }
  return undefined
}
function materialValue(row = {}, ...keys) { return firstText(...keys.map((key) => row[key])) }
function snakeCaseKey(key = '') { return String(key).replace(/([A-Z])/g, '_$1').toLowerCase() }
function materialSectionColumns(section = {}) {
  const columns = normalizeList(section.columns)
  if (columns.length) return columns
  return [
    { key: 'seq', label: '序号' },
    { key: 'materialNo', label: '编码' },
    { key: 'materialName', label: '名称' },
    { key: 'materialMark', label: '材质' },
    { key: 'specification', label: '规格' },
    { key: 'quantity', label: '数量' },
    { key: 'accountingUnitPrice', label: '内部核算单价' },
    { key: 'accountingAmount', label: '核算金额' },
    { key: 'calculationProcess', label: '计算过程' },
    { key: 'totalAmount', label: '总价' },
    { key: 'remark', label: '备注' }
  ]
}
function materialColumnKey(column = {}) { return firstText(column.key, column.prop, column.field, column.name) }
function materialColumnLabel(column = {}) { return firstText(column.label, column.title, materialColumnKey(column), '字段') }
function materialDetailColumns(section = {}) {
  const hidden = new Set(['seq', 'materialNo', 'materialName', 'statusLabel', 'supplierName'])
  return materialSectionColumns(section).filter((column) => {
    const key = materialColumnKey(column)
    if (hidden.has(key)) return false
    if (outsourceApprovalLumpSum.value && isOutsourceSupplierQuoteColumn(column)) return false
    return true
  })
}
function isOutsourceSupplierQuoteColumn(column = {}) {
  const key = materialColumnKey(column)
  const label = materialColumnLabel(column)
  return ['quoteTotalPrice', 'quote_total_price', 'supplierQuoteAmount', 'supplier_quote_amount', 'processorQuoteAmount', 'processor_quote_amount'].includes(key)
    || /加工商报价|供应商报价/.test(label)
}
function materialCellRawValue(row = {}, column = {}) {
  const key = materialColumnKey(column)
  return objectValue(row, key, snakeCaseKey(key))
}
function materialCellDisplay(row = {}, column = {}) {
  const value = materialCellRawValue(row, column)
  if (value === undefined) return '-'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}
function materialColumnWide(column = {}) {
  return /calculation|process|remark|description/i.test(materialColumnKey(column)) || /计算过程|备注|说明/.test(materialColumnLabel(column))
}
function materialRowName(row = {}, index = 0) { return materialValue(row, 'materialName', 'material_name', 'itemName', 'item_name') || `物料 ${index + 1}` }
function materialRowCode(row = {}) { return materialValue(row, 'materialNo', 'material_no', 'itemCodeFull', 'item_code_full') || '-' }
function materialRowSequence(row = {}, index = 0) { return firstText(row.seq, row.rowIndex, row.row_index, index + 1) }
function materialRowKey(row = {}, index = 0) { return `${firstText(row.id, row.detailId, row.detail_id, row.materialNo, row.material_no, 'material')}-${index}` }
function approvalContextValue(...keys) {
  const widget = record(approvalDetail.value.detailWidget || approvalDetail.value.detail_widget)
  const detail = record(approvalDetail.value)
  const request = record(detail.request)
  const task = record(detail.task)
  const roots = [
    record(approvalInteraction.value.values),
    record(widget.data),
    record(request.businessData || request.business_data),
    record(task.businessData || task.business_data),
    record(detail.businessData || detail.business_data),
    record(detail.payload),
    request,
    task,
    detail,
    record(selectedApproval.value)
  ]
  for (const root of roots) {
    const value = objectValue(root, ...keys)
    if (value !== undefined) return value
  }
  return undefined
}
const SUMMARY_OBJECT_TEXT_KEYS = [
  'requestTitle',
  'request_title',
  'title',
  'label',
  'name',
  'text',
  'displayName',
  'display_name',
  'summary',
  'content',
  'description',
  'desc',
  'value',
  'code',
  'no'
]
const SUMMARY_DATE_KEYS = new Set(['expectedDate'])
function summaryPlainText(value, depth = 0) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'object') return String(value).trim()
  if (Array.isArray(value)) {
    return value.map((item) => summaryPlainText(item, depth + 1)).filter(Boolean).join('、')
  }
  if (depth > 3) return ''
  for (const key of SUMMARY_OBJECT_TEXT_KEYS) {
    const text = summaryPlainText(value[key], depth + 1)
    if (text) return text
  }
  return ''
}
function summaryDateDisplay(value, fallback = '-') {
  const text = summaryPlainText(value)
  if (!text) return fallback
  const matched = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/)
  if (!matched) return text.replace('T', '日').replace(/\.\d+(Z|[+-]\d{2}:?\d{2})?$/, '')
  const [, year, month, day, hour, minute, second] = matched
  const date = `${year}-${month}-${day}`
  if (!hour) return date
  const time = second === undefined ? `${hour}:${minute}` : `${hour}:${minute}:${second}`
  return `${date}日${time}`
}
function summaryDisplay(value, fallback = '-', key = '') {
  if (SUMMARY_DATE_KEYS.has(key)) return summaryDateDisplay(value, fallback)
  const text = summaryPlainText(value)
  return text || fallback
}
function purchaseContextSummaryEntries() {
  const rows = approvalMaterialSections.value.flatMap((section) => materialSectionRows(section))
  const totalQuantity = rows.reduce((total, row) => {
    const value = Number(objectValue(row, 'quantity', 'qty'))
    return total + (Number.isFinite(value) ? value : 0)
  }, 0)
  const pendingNode = approvalNodes.value.find((node) => workflowRawStatus(node) === 'pending')
  const businessType = summaryDisplay(approvalContextValue('businessType', 'business_type'), '')
  const urgency = summaryDisplay(approvalContextValue('urgencyLevel', 'urgency_level', 'urgentLevel', 'urgent_level'), 'normal').toLowerCase()
  const status = summaryDisplay(approvalContextValue('status', 'taskStatus', 'task_status'), '').toLowerCase()
  const requestNoValue = approvalContextValue('requestNo', 'request_no', 'businessNo', 'business_no') ?? (selectedApproval.value ? approvalNo(selectedApproval.value) : undefined)
  const titleRawValue = approvalContextValue('requestTitle', 'request_title', 'title', 'summary')
  const titleValue = summaryPlainText(titleRawValue) ? titleRawValue : (requestNoValue ?? approvalTitle(selectedApproval.value || {}))
  const entries = [
    ['requestNo', '申请单号', requestNoValue],
    ['title', '申请标题', titleValue],
    ['applicant', '申请人', approvalContextValue('applicantName', 'applicant_name', 'submitterName', 'submitter_name', 'createdByName', 'created_by_name')],
    ['department', '申请部门', approvalContextValue('departmentName', 'department_name', 'deptName', 'dept_name', 'department')],
    ['estimatedAmount', '预估金额', approvalContextValue('estimatedAmount', 'estimated_amount', 'estimateAmount', 'estimate_amount', 'totalAmount', 'total_amount')],
    ['expectedDate', '期望到货日期', approvalContextValue('expectedDate', 'expected_date', 'expectArrivalDate', 'expect_arrival_date')],
    ['businessType', '业务类型', localizedApprovalBusinessType(businessType)],
    ['urgency', '加急状态', APPROVAL_URGENCY_LABELS[urgency] || urgency],
    ['totalQuantity', '总数量', approvalContextValue('totalQuantity', 'total_quantity') ?? (totalQuantity || rows.length)],
    ['currentNode', '当前节点', pendingNode ? workflowNodeTitle(pendingNode) : approvalContextValue('nodeName', 'node_name', 'currentNodeName', 'current_node_name')],
    ['status', '审批状态', APPROVAL_SUMMARY_STATUS_LABELS[status] || status],
    ['remark', '备注', approvalContextValue('remark', 'comment', 'opinion')]
  ]
  return entries.map(([key, label, value]) => ({ key, label, value: summaryDisplay(value, '-', key) }))
}
function openPurchaseDetails() { approvalMaterialPopup.value?.open('bottom') }

function extractApprovalState(response) { const data = record(response?.data); const nested = record(data.data); return record(response?.state?.approvalState || response?.state?.approval_state || data.approvalState || data.approval_state || nested.approvalState || nested.approval_state) }
function responseErrorCode(result = {}) { const data = record(result.data); return firstText(result.errorCode, data.errorCode, data.error_code, data.data?.errorCode, data.data?.error_code) }
function approvalFailureMessage(code, fallback) { if (code === 'ERP_APPROVAL_UNAUTHORIZED') return '登录凭证已失效，请重新登录后读取 ERP 审批。'; if (code === 'ERP_APPROVAL_FORBIDDEN') return '当前 ERP 账号无权处理采购主管审批。'; if (code === 'ERP_APPROVAL_VERSION_CONFLICT') return '审批任务版本已变化，请刷新后重试。'; if (code === 'ERP_APPROVAL_TASK_NOT_FOUND') return '审批任务状态已变化，请刷新列表。'; if (code === 'ERP_APPROVAL_COMMENT_REQUIRED') return '请填写 ERP 要求的审批意见后重试。'; if (code === 'ERP_APPROVAL_IDEMPOTENCY_REQUIRED') return '审批请求缺少幂等键，请刷新详情后重试。'; return fallback || 'ERP 审批读取失败，请重试。' }
function applySession(response) {
  const data = record(response?.data)
  const nextState = response?.state || data.state || data.session?.state || sessionState.value
  const nextIsReconcile = isReconcileConversationSession(nextState)
  const nextReferenceKey = nextIsReconcile
    ? reconcileStatementReferenceKey(record(nextState.procurementContext))
    : ''
  if (reconcileConversationDetailKey.value && reconcileConversationDetailKey.value !== nextReferenceKey) {
    clearReconcileConversationDetail()
  }
  sessionState.value = nextState
  const source = sessionState.value.messages || data.messages || data.message_list || data.conversation?.messages
  messages.value = source ? normalizeList(source).map(normalizeMessage) : []
  if (!nextIsReconcile) clearReconcileConversationDetail()
  scrollToBottom()
}
function scrollToBottom() { nextTick(() => { scrollIntoView.value = ''; nextTick(() => { scrollIntoView.value = 'bottom-anchor' }) }) }

function formalReconcileStatementNo(value) {
  const statementNo = firstText(value)
  return /^PRS[A-Z0-9-]+$/i.test(statementNo) ? statementNo : ''
}

async function getReconcileStatementByReference(reference = {}) {
  const statementNo = formalReconcileStatementNo(reference.statementNo)
  if (statementNo) {
    return purchaseManagerAiConversationApi.getReconcileStatementByNo(statementNo, reference.taskId)
  }
  const statementId = Number(reference.statementId || 0)
  if (statementId > 0) {
    return purchaseManagerAiConversationApi.getReconcileStatement(statementId)
  }
  return { code: 400, message: '当前对账记录缺少正式单据标识。' }
}

async function loadActiveReconcileConversation(force = false, { background = false } = {}) {
  if (!activeReconcileConversation.value) {
    pauseReconcileConversationPolling()
    return
  }
  if (reconcileConversationLoading.value) return
  reconcileConversationPolling = true
  clearReconcileConversationPollTimer()
  const reference = activeReconcileReference.value
  const referenceKey = reconcileStatementReferenceKey(reference)
  if (!reference.statementId && !reference.statementNo) {
    reconcileConversationPolling = false
    reconcileConversationError.value = '当前对账会话缺少正式对账单引用。'
    return
  }
  if (!force && reconcileConversationDetail.value && reconcileConversationDetailKey.value === referenceKey) {
    scheduleReconcileConversationPoll()
    return
  }
  const requestToken = ++reconcileConversationLoadToken
  if (!background || !reconcileConversationDetail.value) reconcileConversationLoading.value = true
  if (!background) reconcileConversationError.value = ''
  try {
    const result = await getReconcileStatementByReference(reference)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取正式对账单失败')
    if (
      requestToken !== reconcileConversationLoadToken
      || reconcileStatementReferenceKey(activeReconcileReference.value) !== referenceKey
    ) return
    const nextDetail = {
      ...reconcileResponseData(result.data),
      resultMode: 'generated'
    }
    const nextProgressKey = reconcileConversationProgressSignature(nextDetail)
    const progressChanged = Boolean(
      reconcileConversationProgressKey
      && nextProgressKey
      && reconcileConversationProgressKey !== nextProgressKey
    )
    reconcileConversationDetail.value = nextDetail
    reconcileConversationDetailKey.value = referenceKey
    reconcileConversationProgressKey = nextProgressKey
    reconcileConversationError.value = ''
    if (progressChanged) void refreshTodoPage()
  } catch (error) {
    if (
      requestToken === reconcileConversationLoadToken
      && reconcileStatementReferenceKey(activeReconcileReference.value) === referenceKey
      && (!background || !reconcileConversationDetail.value)
    ) {
      reconcileConversationError.value = error?.message || '读取正式对账单失败'
    }
  } finally {
    if (requestToken === reconcileConversationLoadToken) {
      reconcileConversationLoading.value = false
      scheduleReconcileConversationPoll()
    }
  }
}
function openActiveReconcileDetail() {
  if (!reconcileConversationDetail.value) return
  activeReconcileWorkflowTask.value = null
  reconcilePreview.value = {
    ...reconcileResponseData(reconcileConversationDetail.value),
    resultMode: 'generated'
  }
  nextTick(() => reconcilePreviewPopup.value?.open())
}

async function ensureResidentSession() { if (residentSessionId.value) return residentSessionId.value; const result = await purchaseManagerAiConversationApi.getResidentSession(); if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '加载采购主管常驻会话失败'); residentSessionId.value = firstText(result.data?.session_id, result.data?.id, result.data?.session?.id); sessionState.value = result.state || result.data?.state || {}; if (!residentSessionId.value) throw new Error('采购主管常驻会话缺少 sessionId'); return residentSessionId.value }
async function ensureChatSession(title = '采购主管对话') { if (sessionId.value) return sessionId.value; const result = await purchaseManagerAiConversationApi.createChatSession(title); if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '创建采购主管会话失败'); sessionId.value = firstText(result.data?.session_id, result.data?.id); applySession(result); return sessionId.value }
async function loadApprovalInbox() {
  approvalLoading.value = true
  approvalError.value = ''
  approvalErrorCode.value = ''
  try {
    const id = await ensureResidentSession()
    const result = await purchaseManagerAiConversationApi.bootstrapApproval(id)
    const code = responseErrorCode(result)
    if (result.code !== API_CODE_SUCCESS) throw Object.assign(new Error(result.message || 'ERP 审批读取失败'), { code })
    const state = extractApprovalState(result)
    const rows = authoritativeApprovalRows(state).filter((row) => (
      !isReconcileStatementRoleTask(row, 'purchase_manager')
    ))
    approvalRows.value = rows
    console.info('[purchase-manager-ai][erp-approval-list]', {
      displayedTaskCount: rows.length,
      taskIds: rows.map((row) => firstText(row.taskId, row.task_id)),
      traceId: state.traceId || state.trace_id || ''
    })
    lastTodoRefreshAt.value = Date.now()
    return true
  } catch (error) {
    approvalErrorCode.value = firstText(error?.code)
    approvalError.value = approvalFailureMessage(approvalErrorCode.value, error?.message)
    return false
  } finally {
    approvalLoading.value = false
  }
}
function openApprovalHistoryDetail(item) {
  approvalHistoryPopup.value?.open(item)
}
function openHistoryPurchaseDetails(payload) {
  // Completed history is read-only even if the response contains another pending task.
  selectedApproval.value = { ...payload.row, status: 'completed', actions: [] }
  approvalDetail.value = payload.detail
  approvalInteraction.value = {}
  approvalComment.value = ''
  detailStale.value = true
  outsourceApprovalPricing.value = payload.pricing || null
  outsourceApprovalPricingError.value = ''
  approvalMaterialPopup.value?.open('bottom')
}
async function refreshPurchaseManagerApprovals() {
  await Promise.all([loadApprovalInbox(), loadRoleTasks()])
}
function approvalHistoryKey(item = {}) { return firstText(item.id, item.instanceId, item.instance_id, `${approvalHistoryBusinessNo(item)}:${item.actionTime || item.action_time}`) }
function approvalHistoryBusinessNo(item = {}) { return firstText(item.businessNo, item.business_no, item.title, '审批记录') }
function approvalHistoryTitle(item = {}) { return firstText(item.title, item.businessNo, item.business_no, '审批记录') }
function approvalHistoryNode(item = {}) { return firstText(item.nodeName, item.node_name, '审批节点') }
function approvalHistoryComment(item = {}) { return firstText(item.comment) }
function approvalHistoryBusinessType(item = {}) {
  const labels = {
    purchase_price_approval: '采购价格审批',
    purchase_reconcile_statement: '采购对账审批',
    design_order_approval: '设计订单审批',
    purchase_manual_dispatch: '人工直派审批'
  }
  const type = firstText(item.businessType, item.business_type)
  return labels[type] || '工作流审批'
}
function approvalHistoryInitiator(item = {}) { return firstText(item.initiatorName, item.initiator_name) }
function approvalHistoryMatches(item = {}) {
  if (!managerDateMatches(item.actionTime || item.action_time)) return false
  const keyword = approvalHistoryKeyword.value.trim().toLowerCase()
  if (!keyword) return true
  return [
    approvalHistoryTitle(item),
    approvalHistoryBusinessNo(item),
    approvalHistoryNode(item),
    approvalHistoryInitiator(item),
    approvalHistoryComment(item),
    approvalHistoryBusinessType(item),
    approvalHistoryActionLabel(item)
  ].join(' ').toLowerCase().includes(keyword)
}
function approvalHistoryActionLabel(item = {}) {
  const action = firstText(item.action).toLowerCase()
  if (['approve', 'approved', 'agree', 'pass', 'passed'].includes(action)) return '已通过'
  if (['reject', 'rejected', 'refuse', 'refused'].includes(action)) return '已驳回'
  if (['submit', 'submitted'].includes(action)) return '已提交'
  if (['return', 'returned'].includes(action)) return '已退回'
  if (['cancel', 'cancelled'].includes(action)) return '已撤回'
  if (['complete', 'completed'].includes(action)) return '已完成'
  return '已处理'
}
function approvalHistoryTone(item = {}) {
  const action = firstText(item.action).toLowerCase()
  if (['reject', 'rejected', 'refuse', 'refused'].includes(action)) return 'danger'
  if (['approve', 'approved', 'agree', 'pass', 'passed'].includes(action)) return 'success'
  return 'active'
}
async function loadApprovalHistory() {
  approvalHistoryLoading.value = true
  approvalHistoryError.value = ''
  try {
    const result = await purchaseManagerAiConversationApi.listApprovalHistory(50)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '审批记录读取失败，请稍后重试。')
    approvalHistoryRows.value = normalizeList(result.data?.items || result.data)
    return true
  } catch (error) {
    approvalHistoryRows.value = []
    approvalHistoryError.value = error?.message || '审批记录读取失败，请重试。'
    return false
  } finally {
    approvalHistoryLoading.value = false
  }
}
function roleTaskStatus(task = {}) {
  const row = record(task)
  return firstText(row.status, row.taskStatus, row.task_status, 'pending').toLowerCase()
}

function roleTaskPayload(task = {}) {
  return record(record(task).payload)
}

function roleTaskKind(task = {}) {
  const row = record(task)
  const payload = roleTaskPayload(task)
  return firstText(row.task_type, row.taskType, row.kind, payload.task_type, payload.taskType, payload.notificationType, payload.notification_type).toLowerCase()
}

function roleTaskDomain(task = {}) {
  const row = record(task)
  const direct = firstText(row.domain).toLowerCase()
  if (direct) return direct
  const kind = roleTaskKind(task)
  if (kind.startsWith('reconcile_')) return 'reconcile'
  if (kind.includes('approval')) return 'approval'
  if (kind.startsWith('warehouse_')) return 'warehouse'
  if (kind.startsWith('quality_')) return 'quality'
  if (kind.startsWith('supplier_')) return 'supplier'
  if (kind.startsWith('outsource_')) return 'outsource'
  return 'general'
}

function roleQueueItemToTask(item = {}, index = 0) {
  const row = record(item)
  const payload = roleTaskPayload(row)
  return {
    ...row,
    id: firstText(row.id, row.key, `purchase_manager:${roleTaskKind(row)}:${index}`),
    domain: roleTaskDomain(row),
    task_type: roleTaskKind(row),
    role_key: firstText(row.role_key, row.roleKey, 'purchase_manager'),
    source_biz_type: firstText(row.source_biz_type, row.sourceBizType),
    status: roleTaskStatus(row),
    title: firstText(row.title, '当前待办任务'),
    summary: firstText(row.summary, row.subtitle, payload.summary),
    payload
  }
}

function isErpPurchaseManagerReconcileTask(task = {}) {
  const row = record(task)
  const payload = roleTaskPayload(row)
  const taskType = roleTaskKind(row)
  return isPurchaseManagerReconcileTask(row)
    && firstText(row.source_system, row.sourceSystem).toLowerCase() === 'erp'
    && ['reconcile_statement_purchase_confirm', 'reconcile_statement_purchase_dispute_review'].includes(taskType)
    && firstText(row.source_biz_type, row.sourceBizType).toLowerCase() === 'purchase_reconcile_statement'
    && firstText(payload.businessType, payload.business_type).toLowerCase() === 'purchase_reconcile_statement'
}

function managerRoleTaskVisible(task = {}) {
  const row = record(task)
  const domain = roleTaskDomain(task)
  if (domain === 'reconcile') return true
  const kind = roleTaskKind(task)
  const sourceBizType = firstText(row.source_biz_type, row.sourceBizType).toLowerCase()
  const title = firstText(row.title).toLowerCase()
  const taskRole = firstText(row.role_key, row.roleKey, roleTaskPayload(row).roleKey, roleTaskPayload(row).role_key).toLowerCase()
  if (taskRole && taskRole !== 'purchase_manager') return false
  if (domain === 'approval' || kind.includes('approval') || sourceBizType.includes('approval') || title.includes('审批')) return false
  if (kind === 'supplier_order_response' || sourceBizType === 'supplier_order') return false
  return true
}

function roleTaskKey(task = {}) {
  const row = record(task)
  const payload = roleTaskPayload(task)
  const statement = record(payload.statement)
  return [
    firstText(row.id),
    roleTaskDomain(task),
    roleTaskKind(task),
    firstText(row.source_biz_id, row.sourceBizId),
    firstText(statement.statementId, statement.statement_id),
    roleTaskStatus(task)
  ].join(':')
}

function dedupeRoleTasks(tasks = []) {
  const seen = new Set()
  return normalizeList(tasks).filter((task) => {
    const key = roleTaskKey(task)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function roleTaskTitle(task = {}) {
  const row = record(task)
  return firstText(row.title, roleTaskPayload(row).title, '当前待办任务')
}

function roleTaskSummary(task = {}) {
  const row = record(task)
  return firstText(row.summary, row.subtitle, roleTaskPayload(row).summary, '点击进入对话处理。')
}

function roleTaskStatusLabel(task = {}) {
  return { pending: '待处理', in_progress: '处理中', waiting_external: '外部等待', completed: '已归档' }[roleTaskStatus(task)] || roleTaskStatus(task)
}

function roleTaskTypeLabel(task = {}) {
  const row = record(task)
  const kind = roleTaskKind(task)
  if (kind.startsWith('reconcile_')) return '对账'
  if (kind.startsWith('outsource_')) return '委外'
  if (kind.startsWith('quality_')) return '品质'
  return firstText(row.task_type, row.kind, '业务待办')
}

function roleTaskStatement(task = {}) {
  return record(roleTaskPayload(task).statement)
}

function roleTaskMonth(task = {}) {
  const payload = roleTaskPayload(task)
  const statement = roleTaskStatement(task)
  return firstText(statement.statementMonth, statement.statement_month, payload.statementMonth, payload.statement_month)
}

function roleTaskPartner(task = {}) {
  const payload = roleTaskPayload(task)
  const statement = roleTaskStatement(task)
  return firstText(statement.partnerName, statement.partner_name, payload.partnerName, payload.partner_name)
}

function reconcileWorkflowStatementId(task = {}) {
  const row = record(task)
  const payload = roleTaskPayload(task)
  const statement = roleTaskStatement(task)
  const value = Number(
    statement.statementId ??
    statement.statement_id ??
    payload.statementId ??
    payload.statement_id ??
    row.source_biz_id ??
    row.sourceBizId
  )
  return value > 0 ? value : 0
}

function reconcileWorkflowStatementNo(task = {}) {
  const row = record(task)
  const payload = roleTaskPayload(task)
  const statement = roleTaskStatement(task)
  return firstText(
    statement.statementNo,
    statement.statement_no,
    payload.businessNo,
    payload.business_no,
    row.source_biz_id,
    '对账单'
  )
}

function reconcileWorkflowRecord(task = {}) {
  return record(roleTaskPayload(task).workflow)
}

function reconcileWorkflowTaskId(task = {}) {
  const payload = roleTaskPayload(task)
  const workflow = reconcileWorkflowRecord(task)
  return firstText(workflow.taskId, workflow.task_id, payload.taskId, payload.task_id)
}

function reconcileWorkflowStepName(task = {}) {
  const payload = roleTaskPayload(task)
  const workflow = reconcileWorkflowRecord(task)
  return firstText(workflow.stepName, workflow.step_name, payload.nodeName, payload.node_name, '采购主管确认')
}

function reconcileWorkflowBusinessTitle(task = {}) {
  const row = record(task)
  const payload = roleTaskPayload(task)
  const statement = roleTaskStatement(task)
  return firstText(
    statement.businessTitle,
    statement.business_title,
    payload.businessTitle,
    payload.business_title,
    row.subtitle,
    row.summary,
    '对账确认'
  )
}

function reconcileWorkflowTaskStateKey(task = {}) {
  const row = record(task)
  if (!Object.keys(row).length) return ''
  return String(reconcileWorkflowStatementId(row) || roleTaskKey(row))
}

function reconcileWorkflowSubmittingAction(task = {}) {
  if (!reconcileWorkflowTaskStateKey(task)) return ''
  return reconcileWorkflowSubmittingState.value[reconcileWorkflowTaskStateKey(task)] || ''
}

function reconcileWorkflowTaskSubmitting(task = {}, action = '') {
  const submittingAction = reconcileWorkflowSubmittingAction(task)
  return action ? submittingAction === action : Boolean(submittingAction)
}

function setReconcileWorkflowTaskSubmitting(task = {}, action = '') {
  const key = reconcileWorkflowTaskStateKey(task)
  if (!key) return
  const next = { ...reconcileWorkflowSubmittingState.value }
  if (action) next[key] = action
  else delete next[key]
  reconcileWorkflowSubmittingState.value = next
}

function reconcileWorkflowTaskDetail(task = {}) {
  const key = reconcileWorkflowTaskStateKey(task)
  return key ? reconcileWorkflowTaskDetails.value[key] || null : null
}

function reconcileWorkflowTaskLoading(task = {}) {
  const key = reconcileWorkflowTaskStateKey(task)
  return key ? Boolean(reconcileWorkflowTaskLoadingState.value[key]) : false
}

function reconcileWorkflowTaskError(task = {}) {
  const key = reconcileWorkflowTaskStateKey(task)
  return key ? reconcileWorkflowTaskErrors.value[key] || '' : ''
}

function reconcileWorkflowStatementStatus(task = {}) {
  const detail = record(reconcileWorkflowTaskDetail(task))
  const statement = record(detail.statement)
  return firstText(statement.status, detail.status).toLowerCase()
}

function reconcileWorkflowIsDispute(task = {}) {
  if (!task || typeof task !== 'object' || Array.isArray(task)) return false
  if (isPurchaseManagerDisputeReviewTask(task)) return true
  return firstText(task?.role_key, task?.roleKey, 'purchase_manager') === 'purchase_manager' &&
    reconcileWorkflowStatementStatus(task) === 'supplier_disputed'
}

function reconcileWorkflowActiveStepName(task = {}) {
  return reconcileWorkflowIsDispute(task) ? '采购主管复核' : reconcileWorkflowStepName(task)
}

function reconcileWorkflowScopeLabel(task = {}) {
  return reconcileWorkflowIsDispute(task)
    ? '采购主管复核对账方异议及调整明细'
    : '当前节点相关明细'
}

function reconcileWorkflowApproveLabel(task = {}) {
  if (reconcileWorkflowTaskSubmitting(task, 'approve')) return '提交中'
  return reconcileWorkflowIsDispute(task) ? '同意异议' : '确认通过'
}

function reconcileWorkflowRejectLabel(task = {}) {
  if (reconcileWorkflowTaskSubmitting(task, 'reject')) return '提交中'
  return reconcileWorkflowIsDispute(task) ? '不同意异议' : '整单退回'
}

function reconcileWorkflowStatementRevision(detail = {}) {
  const row = record(detail)
  const statement = record(row.statement)
  const revision = Number(
    statement.statementRevision ??
    statement.statement_revision ??
    row.statementRevision ??
    row.statement_revision
  )
  return Number.isInteger(revision) && revision > 0 ? revision : 0
}

function isStaleReconcileWorkflowError(error = {}) {
  const code = firstText(error.code, error.errorCode, error.error_code).toUpperCase()
  if ([
    'ERP_APPROVAL_VERSION_CONFLICT',
    'ERP_APPROVAL_TASK_NOT_FOUND',
    'RECONCILE_VERSION_CONFLICT',
    'RECONCILE_TASK_NOT_FOUND',
    'WORKFLOW_TASK_NOT_FOUND',
    'VERSION_CONFLICT',
    'TASK_NOT_FOUND'
  ].includes(code)) return true
  return /修订|版本|任务.*(?:失效|不存在|已处理)|已处理|重新加载|刷新/.test(firstText(error.message, error))
}

function clearReconcileWorkflowTaskDetail(task = {}) {
  const key = reconcileWorkflowTaskStateKey(task)
  if (!key) return
  const nextDetails = { ...reconcileWorkflowTaskDetails.value }
  const nextErrors = { ...reconcileWorkflowTaskErrors.value }
  const nextLoading = { ...reconcileWorkflowTaskLoadingState.value }
  delete nextDetails[key]
  delete nextErrors[key]
  delete nextLoading[key]
  reconcileWorkflowTaskDetails.value = nextDetails
  reconcileWorkflowTaskErrors.value = nextErrors
  reconcileWorkflowTaskLoadingState.value = nextLoading
}

async function refreshStaleReconcileWorkflowTask(task = {}) {
  clearReconcileWorkflowTaskDetail(task)
  reconcileWorkflowRejectPopup.value?.close()
  reconcilePreviewPopup.value?.close()
  reconcilePreview.value = null
  activeReconcileWorkflowTask.value = null
  reconcileWorkflowRejectReason.value = ''
  await loadRoleTasks()
}

async function ensureReconcileWorkflowTaskDetail(task = {}) {
  const key = reconcileWorkflowTaskStateKey(task)
  const statementId = reconcileWorkflowStatementId(task)
  if (!statementId) throw new Error('当前对账待办缺少对账单信息')
  if (reconcileWorkflowTaskDetails.value[key]) return reconcileWorkflowTaskDetails.value[key]
  if (reconcileWorkflowTaskLoadingState.value[key]) {
    while (reconcileWorkflowTaskLoadingState.value[key]) {
      await new Promise((resolve) => setTimeout(resolve, 30))
    }
    if (reconcileWorkflowTaskDetails.value[key]) return reconcileWorkflowTaskDetails.value[key]
  }
  reconcileWorkflowTaskLoadingState.value = { ...reconcileWorkflowTaskLoadingState.value, [key]: true }
  reconcileWorkflowTaskErrors.value = { ...reconcileWorkflowTaskErrors.value, [key]: '' }
  try {
    const result = await getReconcileStatementByReference({
      statementId,
      statementNo: reconcileWorkflowStatementNo(task),
      taskId: reconcileWorkflowTaskId(task)
    })
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取采购主管对账明细失败')
    const detail = reconcileResponseData(result.data)
    if (!Object.keys(record(detail.statement)).length) throw new Error('对账明细未返回正式对账单信息')
    reconcileWorkflowTaskDetails.value = { ...reconcileWorkflowTaskDetails.value, [key]: detail }
    return detail
  } catch (error) {
    const message = error?.message || '读取采购主管对账明细失败'
    reconcileWorkflowTaskErrors.value = { ...reconcileWorkflowTaskErrors.value, [key]: message }
    throw error
  } finally {
    reconcileWorkflowTaskLoadingState.value = { ...reconcileWorkflowTaskLoadingState.value, [key]: false }
  }
}

async function openReconcileWorkflowPreview(task = {}) {
  try {
    const detail = await ensureReconcileWorkflowTaskDetail(task)
    activeReconcileWorkflowTask.value = task
    reconcilePreview.value = { ...detail, resultMode: 'generated' }
    nextTick(() => reconcilePreviewPopup.value?.open('bottom'))
  } catch (error) {
    toast.showErrorToast(error?.message || '读取采购主管对账明细失败')
  }
}

async function submitReconcileWorkflowAction(task, action, comment = '') {
  if (!task || reconcileWorkflowTaskSubmitting(task)) return false
  setReconcileWorkflowTaskSubmitting(task, action)
  try {
    const detail = await ensureReconcileWorkflowTaskDetail(task)
    const taskId = Number(reconcileWorkflowTaskId(task))
    const authority = await assertAgentReconcileAction({
      statementId: reconcileWorkflowStatementId(task),
      taskId,
      roleKey: 'purchase_manager',
      action,
      actionContext: reconcileWorkflowIsDispute(task) ? 'supplier_dispute' : '',
    })
    let result
    if (reconcileWorkflowIsDispute(task)) {
      const latestDispute = latestReconcileDispute(detail)
      const statement = record(detail.statement)
      const disputeId = Number(
        latestDispute?.id ??
        statement.latestDisputeId ??
        statement.latest_dispute_id ??
        detail.latestDisputeId ??
        detail.latest_dispute_id
      )
      const businessRevision = authority.businessRevision
      if (!Number.isInteger(disputeId) || disputeId <= 0) throw new Error('当前异议复核缺少异议记录，请刷新待办后重试')
      if (!Number.isInteger(taskId) || taskId <= 0) throw new Error('当前异议复核缺少审批任务，请刷新待办后重试')
      if (businessRevision <= 0) throw new Error('当前对账单缺少版本信息，请刷新明细后重试')
      const disputeAction = action === 'approve' ? 'accept' : 'reject'
      result = await purchaseManagerAiConversationApi.submitReconcileDisputeReview(
        reconcileWorkflowStatementId(task),
        disputeAction,
        {
          taskId,
          businessRevision,
          disputeId,
          idempotencyKey: `purchase-reconcile-dispute:${disputeId}:handle:${disputeAction}`,
          comment
        }
      )
    } else {
      const businessRevision = authority.businessRevision
      if (!taskId || businessRevision <= 0) throw new Error('当前采购主管对账待办缺少审批任务或版本信息')
      result = await purchaseManagerAiConversationApi.submitReconcileWorkflowTask(taskId, action, {
        businessRevision,
        comment: comment || (action === 'approve' ? '同意' : '')
      })
    }
    if (result.code !== API_CODE_SUCCESS) {
      throw Object.assign(new Error(result.message || '采购主管对账审批提交失败'), {
        code: firstText(result.errorCode, result.error_code),
        statusCode: result.code
      })
    }
    const key = reconcileWorkflowTaskStateKey(task)
    const nextDetails = { ...reconcileWorkflowTaskDetails.value }
    delete nextDetails[key]
    reconcileWorkflowTaskDetails.value = nextDetails
    reconcileWorkflowRejectPopup.value?.close()
    reconcilePreviewPopup.value?.close()
    activeReconcileWorkflowTask.value = null
    reconcileWorkflowRejectReason.value = ''
    await loadRoleTasks()
    toast.showSuccessToast(action === 'approve' ? '采购主管对账已确认，待办已刷新' : '采购主管对账已退回，待办已刷新')
    return true
  } catch (error) {
    if (isStaleReconcileWorkflowError(error)) await refreshStaleReconcileWorkflowTask(task)
    toast.showErrorToast(reconcileWorkflowErrorMessage(error, '采购主管对账审批提交失败'))
    return false
  } finally {
    setReconcileWorkflowTaskSubmitting(task)
  }
}

async function approveReconcileWorkflowTask(task = {}) {
  await submitReconcileWorkflowAction(task, 'approve', reconcileWorkflowIsDispute(task) ? '同意对账异议' : '同意')
}

async function openReconcileWorkflowReject(task = {}) {
  try {
    await ensureReconcileWorkflowTaskDetail(task)
    activeReconcileWorkflowTask.value = task
    reconcileWorkflowRejectReason.value = ''
    reconcileWorkflowRejectPopup.value?.open('center')
  } catch (error) {
    toast.showErrorToast(error?.message || '读取采购主管对账明细失败')
  }
}

function closeReconcileWorkflowReject() {
  reconcileWorkflowRejectPopup.value?.close()
}

async function submitReconcileWorkflowReject() {
  const reason = reconcileWorkflowRejectReason.value.trim()
  if (!reason) {
    toast.showErrorToast(reconcileWorkflowIsDispute(activeReconcileWorkflowTask.value) ? '请输入不同意对账异议的原因' : '请输入整单退回原因')
    return
  }
  await submitReconcileWorkflowAction(activeReconcileWorkflowTask.value, 'reject', reason)
}

function openRoleTask(task = {}) {
  currentMode.value = PAGE_MODE.CHAT
  inputText.value = `${roleTaskTitle(task)}：${roleTaskSummary(task)}，请帮我处理下一步。`
}

async function loadRoleTasks() {
  roleTaskLoading.value = true
  roleTaskError.value = ''
  try {
    const result = await purchaseManagerAiConversationApi.getRoleQueueSummary(200)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '当前待办任务读取失败，请稍后重试。')
    roleTaskRows.value = dedupeRoleTasks(dedupeReconcileRoleTasks(
      normalizeList(result.data).map(roleQueueItemToTask),
      'purchase_manager'
    ))
    return true
  } catch (error) {
    roleTaskError.value = error?.message || '当前待办任务读取失败，请重试。'
    roleTaskRows.value = []
    return false
  } finally {
    roleTaskLoading.value = false
  }
}

function normalizeSearchText(value) {
  return firstText(value).toLowerCase().replace(/\s+/g, '')
}

const RECONCILE_BIZ_TYPES = ['material', 'hardware', 'part_outsource', 'process_outsource']
const RECONCILE_BIZ_TYPE_LABELS = {
  material: '钢料',
  hardware: '五金',
  part_outsource: '零件委外',
  process_outsource: '工序委外',
  outsource: '委外'
}
const RECONCILE_BLOCK_REASON_LABELS = {
  partner_missing: '未关联对账单位',
  partner_config_missing: '未配置对账规则',
  already_in_active_statement: '已进入进行中的对账单',
  business_action_not_billable: '当前流水不可结算',
  scope_policy_mismatch: '对账范围与单位配置不一致',
  relation_confirmation_required: '业务关联关系待确认',
  relation_unresolved: '业务关联关系未完成',
  project_relation_missing: '缺少项目关联',
  mold_relation_missing: '缺少模具关联',
  assembly_relation_missing: '缺少组装单关联',
  assembly_not_found: '组装单不存在',
  assembly_relation_conflict: '组装关系冲突',
  assembly_scope_unresolved: '组装范围未确定',
  assembly_pending: '组装尚未开始',
  assembly_cancelled: '组装单已取消',
  assembly_status_unsupported: '当前组装状态不可对账',
  source_identity_missing: '来源单据不完整',
  unit_price_missing: '缺少单价',
  tax_rate_missing: '缺少税率',
  tax_included_missing: '缺少含税标记',
  amount_without_tax_missing: '缺少未税金额',
  tax_amount_missing: '缺少税额',
  amount_with_tax_missing: '缺少含税金额',
  tax_policy_mismatch: '税务配置不一致',
  quality_reconcile_confirmation_required: '尚未经过品质对账确认'
}

function reconcilePartnerId(row = {}) { return Number(row.partnerId ?? row.partner_id) || 0 }
function reconcileLedgerId(row = {}) { return Number(row.ledgerId ?? row.ledger_id) || 0 }
function reconcileBizType(row = {}) { return firstText(row.bizType, row.biz_type) }
function reconcilePartnerName(row = {}) { return firstText(row.partnerName, row.partner_name, '未命名对账单位') }
function reconcileRowEligible(row = {}) { return reconcileCandidateEligible(row) }
function reconcileRowSelected(row = {}) { return Boolean(selectedReconcileLedgerMap.value[reconcileLedgerId(row)]) }
function reconcileQualityStatus(row = {}) { return firstText(row.qualityReconcileStatus, row.quality_reconcile_status).toLowerCase() }
function reconcileQualityConfirmedAt(row = {}) { return firstText(row.qualityReconcileConfirmedAt, row.quality_reconcile_confirmed_at) }
function reconcileBlockedReasons(row = {}) {
  const reasons = row.blockedReasons ?? row.blocked_reasons
  if (Array.isArray(reasons)) return reasons.map((reason) => firstText(reason)).filter(Boolean)
  return firstText(reasons) ? [firstText(reasons)] : []
}
function reconcileTaxIncluded(row = {}) {
  const value = row.taxIncluded ?? row.tax_included
  if (value === true || Number(value) === 1) return true
  if (value === false || Number(value) === 0) return false
  return null
}
function reconcileAmount(row = {}) {
  const taxIncluded = reconcileTaxIncluded(row)
  const amount = taxIncluded === false ? (row.amountWithoutTax ?? row.amount_without_tax) : (row.amountWithTax ?? row.amount_with_tax)
  return reconcileCandidateSignedNumber(row, amount)
}
function reconcileCurrency(row = {}) { return firstText(row.currency, 'CNY') }
function reconcileBizTypeLabel(value) { return RECONCILE_BIZ_TYPE_LABELS[firstText(value)] || firstText(value, '其他') }
function formatReconcileAmount(value, currency = 'CNY') {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '-'
  const symbol = currency === 'CNY' ? '¥' : `${currency} `
  return `${symbol}${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
function reconcileStatementSettlementAmount(statement = {}) {
  const invoiceAmount = statement.finalInvoiceAmount
    ?? statement.final_invoice_amount
    ?? statement.invoiceAmount
    ?? statement.invoice_amount
  if (invoiceAmount !== undefined && invoiceAmount !== null && invoiceAmount !== '' && Number.isFinite(Number(invoiceAmount))) {
    return Number(invoiceAmount)
  }
  const amountWithTax = Number(statement.amountWithTax ?? statement.amount_with_tax ?? 0) || 0
  const adjustmentAmount = Number(statement.adjustmentAmount ?? statement.adjustment_amount ?? 0) || 0
  const roundingAmount = Math.abs(Number(statement.roundingAmount ?? statement.rounding_amount ?? 0) || 0)
  return amountWithTax - adjustmentAmount - roundingAmount
}
function reconcileStatusDisplayAmount(statement = {}) {
  return reconcileStatementSettlementAmount(statement)
}
function uniqueReconcileOptions(rows = [], idKey, labelKey, placeholder) {
  const snakeIdKey = idKey.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
  const snakeLabelKey = labelKey.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
  const values = new Map()
  rows.forEach((row) => {
    const value = Number(row[idKey] ?? row[snakeIdKey]) || 0
    const label = firstText(row[labelKey], row[snakeLabelKey])
    if (value && label) values.set(value, { value, label })
  })
  return [{ value: '', label: placeholder }, ...Array.from(values.values())]
}
function summarizeReconcileCandidateGroups(rows = []) {
  const groups = new Map()
  rows.forEach((row) => {
    const partnerId = reconcilePartnerId(row)
    if (!partnerId) return
    const group = groups.get(partnerId) || {
      partnerId,
      partnerName: reconcilePartnerName(row),
      bizTypes: new Set(),
      eligibleCount: 0,
      blockedCount: 0,
      amount: 0,
      currency: reconcileCurrency(row),
      taxModes: new Set()
    }
    group.bizTypes.add(reconcileBizType(row))
    group.taxModes.add(reconcileTaxIncluded(row))
    if (reconcileRowEligible(row)) {
      group.eligibleCount += 1
      group.amount += reconcileAmount(row)
    } else {
      group.blockedCount += 1
    }
    groups.set(partnerId, group)
  })
  return Array.from(groups.values()).map((group) => ({
    ...group,
    bizTypeSummary: Array.from(group.bizTypes).map(reconcileBizTypeLabel).join('、'),
    amountLabel: group.taxModes.size === 1 && group.taxModes.has(false) ? '未税可发起金额' : group.taxModes.size === 1 && group.taxModes.has(true) ? '含税可发起金额' : '可发起金额'
  }))
}
function groupReconcileCandidatesByMold(rows = []) {
  const groups = new Map()
  rows.forEach((row) => {
    const moldNo = firstText(row.moldNo, row.mold_no)
    const assemblyNo = firstText(row.assemblyNo, row.assembly_no)
    const label = moldNo || assemblyNo || '未关联模具'
    const relationKey = moldNo ? `mold:${moldNo}` : assemblyNo ? `assembly:${assemblyNo}` : 'mold:unlinked'
    const key = `partner:${reconcilePartnerId(row) || 'unknown'}:${relationKey}`
    const group = groups.get(key) || {
      key,
      moldNo: label,
      partnerName: reconcilePartnerName(row),
      rows: []
    }
    group.rows.push(row)
    groups.set(key, group)
  })
  return Array.from(groups.values()).map((group) => {
    const groupRows = [...group.rows].sort((left, right) => firstText(
      left.ledgerNo,
      left.ledger_no,
      reconcileLedgerId(left)
    ).localeCompare(firstText(
      right.ledgerNo,
      right.ledger_no,
      reconcileLedgerId(right)
    ), 'zh-CN', { numeric: true }))
    const eligibleRows = groupRows.filter(reconcileRowEligible)
    const materials = new Set(groupRows.map((row) => firstText(
      row.partNo,
      row.part_no,
      row.materialCode,
      row.material_code,
      row.materialName,
      row.material_name,
      reconcileLedgerId(row)
    )))
    const taxModes = new Set(groupRows.map(reconcileTaxIncluded).filter((value) => value !== null))
    const outsourceTypes = ['part_outsource', 'process_outsource', 'outsource']
      .filter((type) => groupRows.some((row) => reconcileBizType(row).toLowerCase().split(new RegExp('[,，、|/]+')).map((item) => item.trim()).includes(type)))
    return {
      ...group,
      rows: groupRows,
      eligibleRows,
      blockedCount: groupRows.length - eligibleRows.length,
      materialCount: materials.size,
      amountWithTax: eligibleRows.reduce((sum, row) => sum + reconcileCandidateSignedValue(row, 'amountWithTax'), 0),
      amountWithoutTax: eligibleRows.reduce((sum, row) => sum + reconcileCandidateSignedValue(row, 'amountWithoutTax'), 0),
      currency: reconcileCurrency(groupRows[0]),
      taxIncluded: taxModes.size === 1 ? Array.from(taxModes)[0] : null,
      outsourceTypes,
      isOutsource: groupRows.every((row) => ['part_outsource', 'process_outsource', 'outsource'].includes(reconcileBizType(row)))
    }
  }).sort((left, right) => left.moldNo.localeCompare(right.moldNo, 'zh-CN', { numeric: true }))
}
function reconcileMoldAmountText(group = {}) {
  if (group.taxIncluded === true) return `含税 ${formatReconcileAmount(group.amountWithTax, group.currency)}`
  if (group.taxIncluded === false) return `未税 ${formatReconcileAmount(group.amountWithoutTax, group.currency)}`
  return `含税 ${formatReconcileAmount(group.amountWithTax, group.currency)} · 未税 ${formatReconcileAmount(group.amountWithoutTax, group.currency)}`
}
function reconcileRowTitle(row = {}) {
  return firstText(
    row.partName,
    row.part_name,
    row.materialName,
    row.material_name,
    row.processName,
    row.process_name,
    row.ledgerNo,
    row.ledger_no,
    `流水 ${reconcileLedgerId(row)}`
  )
}
function reconcileRowMeta(row = {}) {
  const qualityStatus = reconcileQualityStatus(row)
  return [
    firstText(row.ledgerNo, row.ledger_no),
    [reconcileCandidateActionText(row), reconcileCandidateDocumentNo(row)].filter(Boolean).join(' '),
    reconcileBizTypeLabel(reconcileBizType(row)),
    firstText(row.moldNo, row.mold_no) ? `模具 ${firstText(row.moldNo, row.mold_no)}` : '',
    ['material', 'hardware', 'part_outsource'].includes(reconcileBizType(row))
      ? (qualityStatus === 'approved' ? '品质已放行' : qualityStatus ? '待品质放行' : '')
      : '',
    reconcileQualityConfirmedAt(row) ? `品质确认 ${formatDate(reconcileQualityConfirmedAt(row))}` : '',
    `数量 ${reconcileCandidateSignedValue(row, 'quantity')}`,
    formatReconcileAmount(reconcileAmount(row), reconcileCurrency(row))
  ].filter(Boolean).join(' · ')
}
function reconcileBlockedReason(row = {}) {
  return reconcileBlockedReasons(row)
    .map((reason) => RECONCILE_BLOCK_REASON_LABELS[firstText(reason)] || firstText(reason))
    .filter(Boolean)
    .join('；') || '当前流水暂不可发起对账'
}
function normalizeReconcileStatusRecords(response = {}, view = 'active') {
  const source = record(response)
  return normalizeList(source.rows || source.data?.rows || response)
    .map((statement) => ({
      key: String(statement.id || statement.statementId || statement.statement_id || statement.statementNo || statement.statement_no),
      statementId: String(statement.id || statement.statementId || statement.statement_id || ''),
      statementNo: firstText(statement.statementNo, statement.statement_no),
      statementMonth: firstText(statement.statementMonth, statement.statement_month),
      partnerId: firstText(statement.partnerId, statement.partner_id),
      partnerName: firstText(statement.partnerShortName, statement.partner_short_name, statement.partnerName, statement.partner_name),
      statusLabel: firstText(statement.statusLabel, statement.status_label, statement.status),
      detailCount: Number(statement.ledgerCount ?? statement.ledger_count ?? 0) || 0,
      amountWithTax: Number(statement.amountWithTax ?? statement.amount_with_tax ?? 0) || 0,
      adjustmentAmount: Number(statement.adjustmentAmount ?? statement.adjustment_amount ?? 0) || 0,
      roundingAmount: Number(statement.roundingAmount ?? statement.rounding_amount ?? 0) || 0,
      finalInvoiceAmount: statement.finalInvoiceAmount ?? statement.final_invoice_amount,
      invoiceAmount: statement.invoiceAmount ?? statement.invoice_amount,
       occurredAt: firstText(statement.occurredAt, statement.occurred_at, statement.updatedAt, statement.updated_at, statement.createdAt, statement.created_at),
      archived: view === 'archived'
    }))
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))
}
function reconcilePreviewCurrency(row = {}) {
  return firstText(row.currency, normalizedReconcilePreview.value.currency, 'CNY')
}
function reconcilePreviewRowKey(row = {}, index = 0) {
  return firstText(row.detailId, row.detail_id, row.ledgerId, row.ledger_id, row.id, index)
}
function reconcilePreviewRowTitle(row = {}) {
  return firstText(
    row.ledgerNo,
    row.ledger_no,
    row.partName,
    row.part_name,
    row.materialName,
    row.material_name,
    `流水 ${reconcilePreviewRowKey(row)}`
  )
}
function reconcilePreviewRowAmount(row = {}) {
  return reconcileDetailCurrentAmount(normalizedReconcilePreview.value, row)
    ?? (Number(row.amountWithTax ?? row.amount_with_tax) || 0)
}
function reconcilePreviewRowDispute(row = {}) {
  return reconcileDisputeLineComparison(normalizedReconcilePreview.value, row)
}
function reconcileSignedAmount(value, currency = 'CNY') {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount === 0) return formatReconcileAmount(0, currency)
  return `${amount > 0 ? '+' : '-'}${formatReconcileAmount(Math.abs(amount), currency)}`
}
function reconcilePreviewRowMeta(row = {}) {
  const bizType = firstText(row.purchaseType, row.purchase_type, row.bizType, row.biz_type, normalizedReconcilePreview.value.bizType, normalizedReconcilePreview.value.biz_type)
  const outsource = ['part_outsource', 'process_outsource', 'outsource'].includes(bizType)
  const partNo = firstText(row.partNo, row.part_no)
  const partName = firstText(row.partName, row.part_name)
  const materialCode = firstText(row.materialCode, row.material_code)
  const materialName = firstText(row.materialName, row.material_name)
  return [
    firstText(row.moldNo, row.mold_no) ? `模具 ${firstText(row.moldNo, row.mold_no)}` : '',
    firstText(row.assemblyNo, row.assembly_no) ? `组装 ${firstText(row.assemblyNo, row.assembly_no)}` : '',
    reconcileBizTypeLabel(bizType),
    outsource && partNo ? `零件号 ${partNo}` : '',
    outsource && partName ? `零件名称 ${partName}` : '',
    !outsource && materialName ? `物料 ${materialName}` : '',
    !outsource && materialCode ? `物料编号 ${materialCode}` : '',
    bizType === 'process_outsource' && firstText(row.processName, row.process_name, row.operationName, row.operation_name)
      ? `工序 ${firstText(row.processName, row.process_name, row.operationName, row.operation_name)}`
      : '',
    `数量 ${firstText(row.quantity, '-')}`
  ].filter(Boolean).join(' · ')
}
function reconcilePreviewRowAdjustment(row = {}) {
  const ledgerId = Number(row.ledgerId ?? row.ledger_id)
  if (!ledgerId) return ''
  const adjustments = normalizeList(
    normalizedReconcilePreview.value.adjustmentBreakdown || normalizedReconcilePreview.value.adjustment_breakdown
  ).filter((item) => Number(item.ledgerId ?? item.ledger_id) === ledgerId)
  if (!adjustments.length) return ''
  const total = adjustments.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
  const amount = formatReconcileAmount(Math.abs(total), reconcilePreviewCurrency(row))
  const description = adjustments.map((item) => firstText(item.label, item.reason, item.referenceNo, item.reference_no)).filter(Boolean).join('；')
  return `${total > 0 ? '-' : '+'}${amount}${description ? ` · ${description}` : ''}`
}
function buildReconcileDocumentChain(row = {}, rawNodes = []) {
  return buildWebReconcileDocumentChain(
    row,
    rawNodes,
    reconcileDocumentChainExceptions(normalizedReconcilePreview.value, row),
    { formatMoney: (amount) => formatReconcileAmount(amount, reconcilePreviewCurrency(row)) }
  )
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
  reconcileChainRow.value = row
  reconcileChainNodes.value = []
  reconcileChainError.value = ''
  nextTick(() => reconcileChainPopup.value?.open())
  reconcileChainLoading.value = true
  try {
    const detailId = Number(row.detailId ?? row.detail_id ?? row.id)
    const ledgerId = Number(row.ledgerId ?? row.ledger_id)
    if (!ledgerId && !(reconcilePreviewStatementId.value && detailId)) throw new Error('当前明细缺少单据链标识。')
    const result = reconcilePreviewStatementId.value && detailId
      ? await purchaseManagerAiConversationApi.getReconcileStatementDetailDocumentChain(reconcilePreviewStatementId.value, detailId)
      : await purchaseManagerAiConversationApi.getReconcileLedgerDocumentChain(ledgerId)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取对账单据链失败')
    const outer = record(result.data)
    const nested = record(outer.data)
    const payload = Object.keys(nested).length ? nested : outer
    const chain = record(payload.chain)
    const authoritativeDetail = record(payload.detail)
    reconcileChainRow.value = { ...row, ...authoritativeDetail }
    const rawNodes = normalizeList(chain.nodes || payload.nodes)
    reconcileChainNodes.value = buildReconcileDocumentChain(reconcileChainRow.value, rawNodes)
  } catch (error) {
    reconcileChainError.value = error?.message || '读取对账单据链失败'
  } finally {
    reconcileChainLoading.value = false
  }
}
function retryReconcileDocumentChain() {
  if (reconcileChainRow.value) openReconcileDocumentChain(reconcileChainRow.value)
}
function closeReconcilePreview() {
  reconcilePreviewPopup.value?.close()
  reconcileChainPopup.value?.close()
  activeReconcileWorkflowTask.value = null
}
async function downloadCurrentReconcilePreview() {
  if (!reconcilePreviewStatementId.value || reconcileDownloadBusy.value) return
  reconcileDownloadBusy.value = true
  try {
    const result = await purchaseManagerAiConversationApi.downloadReconcileStatement(reconcilePreviewStatementId.value)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '下载对账单失败')
  } catch (error) {
    toast.showErrorToast(error?.message || '下载对账单失败')
  } finally {
    reconcileDownloadBusy.value = false
  }
}
function resetReconcileSelection() {
  selectedReconcileGroup.value = null
  selectedReconcileLedgerMap.value = {}
  expandedReconcileMoldGroups.value = {}
  reconcilePreview.value = null
  reconcilePreviewPopup.value?.close()
  reconcileChainPopup.value?.close()
  reconcileIdempotencyKeys.value = {}
}

async function loadReconcileBootstrap(forceRefresh = false) {
  reconcileError.value = ''
  try {
    const result = await purchaseManagerAiConversationApi.getReconcileLaunchBootstrap(forceRefresh)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取发起对账数据失败')
    const payload = record(result.data)
    const months = normalizeList(result.months || payload.months)
    const bootstrapMonth = firstText(
      result.initialMonth,
      result.initial_month,
      payload.initialMonth,
      payload.initial_month,
      months[0]
    )
    const requestedMonth = selectedReconcileMonth.value.value
    const useBootstrapOverview = !requestedMonth || reconcileUsesBootstrapOverview.value
    const month = useBootstrapOverview ? bootstrapMonth : requestedMonth
    if (!month) {
      reconcileCandidates.value = []
      reconcileLoadedMonth.value = ''
      // 账期与候选都为空说明系统当前确实没有可发起项；否则说明响应结构异常，
      // 必须提示出来，不能静默空着伪装成“无数据”。
      reconcileError.value = Object.keys(payload).length
        ? ''
        : '读取发起对账数据失败：响应缺少账期与候选字段，请刷新后重试。'
      return false
    }

    if (useBootstrapOverview) {
      const range = reconcileMonthDateRange(month)
      reconcileOverviewDateRange.value = range
      await nextTick()
      reconcileCandidates.value = normalizeList(result.candidates || payload.candidates)
      reconcileLoadedMonth.value = month
    } else {
      await fetchReconcileCandidates(month)
    }
    reconcileCandidatePage.value = 1
    reconcileHasQueried.value = true
    return true
  } catch (error) {
    reconcileCandidates.value = []
    reconcileLoadedMonth.value = ''
    reconcileError.value = error?.message || '读取发起对账数据失败，请刷新后重试。'
    return false
  }
}

async function fetchReconcileCandidates(month = selectedReconcileMonth.value.value) {
  if (!month) {
    reconcileCandidates.value = []
    reconcileLoadedMonth.value = ''
    return []
  }
  const groups = await Promise.all(RECONCILE_BIZ_TYPES.map(async (bizType) => {
    const rows = []
    let pageNum = 1
    while (true) {
      const result = await purchaseManagerAiConversationApi.listReconcileCandidates({
        statementMonth: month,
        bizType,
        pageNum,
        pageSize: 200
      })
      if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || `读取${reconcileBizTypeLabel(bizType)}未对账明细失败`)
      const pageRows = normalizeList(result.data?.rows)
      rows.push(...pageRows)
      const total = Number(result.data?.total) || rows.length
      if (pageRows.length < 200 || rows.length >= total) break
      pageNum += 1
    }
    return rows
  }))
  reconcileCandidates.value = groups.flat()
  reconcileLoadedMonth.value = month
  return reconcileCandidates.value
}

async function queryReconcileCandidates() {
  if (selectedReconcileStatus.value.value !== 'launchable') return
  if (managerDateRangeInvalid.value) {
    reconcileError.value = '结束日期不能早于开始日期'
    return
  }
  if (!selectedReconcileMonth.value.value) {
    await loadReconcileBootstrap()
    return
  }
  if (selectedReconcileScope.value.value === 'mold_batch' && (!selectedReconcileMold.value.value || !selectedReconcileAssembly.value.value)) {
    reconcileError.value = '模具批次对账必须选择模具和组装单。'
    return
  }
  reconcileLoading.value = true
  reconcileError.value = ''
  reconcileHasQueried.value = true
  reconcileCandidatePage.value = 1
  try {
    if (reconcileUsesBootstrapOverview.value) {
      await loadReconcileBootstrap()
    } else {
      await fetchReconcileCandidates(selectedReconcileMonth.value.value)
    }
    resetReconcileSelection()
  } catch (error) {
    reconcileCandidates.value = []
    reconcileError.value = error?.message || '读取未对账明细失败，请稍后重试。'
  } finally {
    reconcileLoading.value = false
  }
}

async function queryReconcilePanel() {
  if (selectedReconcileStatus.value.value === 'launchable') {
    await queryReconcileCandidates()
    return
  }
  await loadReconcileStatusRecords()
}

async function loadReconcileStatusRecords() {
  const status = selectedReconcileStatus.value.value
  if (status === 'launchable') return
  reconcileLoading.value = true
  reconcileError.value = ''
  reconcileHasQueried.value = true
  try {
    const result = await purchaseManagerAiConversationApi.listReconcileStatements(status)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取对账单状态失败')
    const rows = normalizeReconcileStatusRecords(result.data, status)
    reconcileStatusRecordRows.value = rows
  } catch (error) {
    reconcileStatusRecordRows.value = []
    reconcileError.value = error?.message || (status === 'archived' ? '读取已归档对账单失败。' : '读取进行中对账单失败。')
  } finally {
    reconcileLoading.value = false
  }
}
async function refreshReconcilePanel() {
  if (selectedReconcileStatus.value.value === 'launchable') {
    reconcileLoading.value = true
    reconcileError.value = ''
    try {
      const loaded = await loadReconcileBootstrap(true)
      if (loaded) resetReconcileSelection()
    } finally {
      reconcileLoading.value = false
    }
    return
  }
  await loadReconcileStatusRecords()
}
async function openReconcileStatusRecord(item = {}) {
  if (reconcileBusy.value) return
  if (!item.statementId && !item.statementNo) {
    toast.showErrorToast('当前对账记录缺少正式单据标识。')
    return
  }
  reconcileBusy.value = 'preview'
  try {
    activeReconcileWorkflowTask.value = null
    const result = await getReconcileStatementByReference(item)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取对账单明细失败')
    reconcilePreview.value = {
      ...reconcileResponseData(result.data),
      resultMode: 'generated'
    }
    nextTick(() => reconcilePreviewPopup.value?.open())
  } catch (error) {
    toast.showErrorToast(error?.message || '读取对账单明细失败')
  } finally {
    reconcileBusy.value = ''
  }
}
async function changeReconcileStatus(event) {
  reconcileStatusIndex.value = Number(event.detail.value)
  resetReconcileSelection()
  reconcileCandidatePage.value = 1
  if (selectedReconcileStatus.value.value === 'launchable') {
    reconcileHasQueried.value = false
    reconcileCandidates.value = []
    reconcileLoadedMonth.value = ''
    // 切回「可发起」时要重新拉一次候选，否则候选区会一直空着直到用户手动刷新。
    await refreshReconcilePanel()
    return
  }
  await loadReconcileStatusRecords()
}
function changeReconcileScope(event) {
  reconcileScopeIndex.value = Number(event.detail.value)
  reconcileMoldIndex.value = 0
  reconcileAssemblyIndex.value = 0
  reconcileCandidatePage.value = 1
  resetReconcileSelection()
}
function changeReconcileMold(event) {
  reconcileMoldIndex.value = Number(event.detail.value)
  reconcileAssemblyIndex.value = 0
  reconcileCandidatePage.value = 1
  resetReconcileSelection()
}
function changeReconcileAssembly(event) {
  reconcileAssemblyIndex.value = Number(event.detail.value)
  reconcileCandidatePage.value = 1
  resetReconcileSelection()
}
function changeReconcileAssemblyStatus(event) {
  reconcileAssemblyStatusIndex.value = Number(event.detail.value)
  reconcileCandidatePage.value = 1
  resetReconcileSelection()
}
function openReconcileCandidateGroup(group) {
  activeReconcileWorkflowTask.value = null
  selectedReconcileGroup.value = group
  selectedReconcileLedgerMap.value = {}
  expandedReconcileMoldGroups.value = {}
  reconcilePreview.value = null
  reconcileIdempotencyKeys.value = {}
  nextTick(() => reconcilePopup.value?.open())
}
function closeReconcileCandidateGroup() {
  reconcilePopup.value?.close()
  resetReconcileSelection()
}
function toggleReconcileRow(row) {
  if (!reconcileRowEligible(row)) return
  const ledgerId = reconcileLedgerId(row)
  if (!selectedReconcileLedgerMap.value[ledgerId]) {
    const limitMessage = reconcileSelectionLimitMessage([row])
    if (limitMessage) {
      toast.showErrorToast(limitMessage)
      return
    }
  }
  selectedReconcileLedgerMap.value = {
    ...selectedReconcileLedgerMap.value,
    [ledgerId]: !selectedReconcileLedgerMap.value[ledgerId]
  }
  reconcilePreview.value = null
}
function reconcileMoldGroupExpanded(group = {}) {
  return Boolean(expandedReconcileMoldGroups.value[group.key])
}
function toggleReconcileMoldGroup(group = {}) {
  expandedReconcileMoldGroups.value = {
    ...expandedReconcileMoldGroups.value,
    [group.key]: !reconcileMoldGroupExpanded(group)
  }
}
function reconcileMoldGroupAllSelected(group = {}) {
  return allReconcileMoldLedgersSelected(group.eligibleRows, selectedReconcileLedgerMap.value)
}
function toggleReconcileMoldSelection(group = {}) {
  if (reconcileBusy.value || !normalizeList(group.eligibleRows).length) return
  if (!reconcileMoldGroupAllSelected(group)) {
    const limitMessage = reconcileSelectionLimitMessage(group.eligibleRows)
    if (limitMessage) {
      toast.showErrorToast(limitMessage)
      return
    }
  }
  selectedReconcileLedgerMap.value = toggleReconcileMoldLedgerSelection(
    group.eligibleRows,
    selectedReconcileLedgerMap.value
  )
  reconcilePreview.value = null
}
function toggleAllReconcileCandidateRows() {
  if (reconcileBusy.value || !selectedReconcileSelectableRows.value.length) return
  if (!allReconcileCandidateRowsSelected.value) {
    const limitMessage = reconcileSelectionLimitMessage(selectedReconcileSelectableRows.value)
    if (limitMessage) {
      toast.showErrorToast(limitMessage)
      return
    }
  }
  selectedReconcileLedgerMap.value = toggleReconcileMoldLedgerSelection(
    selectedReconcileSelectableRows.value,
    selectedReconcileLedgerMap.value
  )
  reconcilePreview.value = null
}
function reconcileSelectionLimitMessage(additionalRows = []) {
  const selectedIds = new Set(
    selectedReconcileGroupRows.value
      .filter((row) => Boolean(selectedReconcileLedgerMap.value[reconcileLedgerId(row)]))
      .map(reconcileLedgerId)
  )
  normalizeList(additionalRows).forEach((row) => selectedIds.add(reconcileLedgerId(row)))
  const counts = new Map()
  selectedReconcileGroupRows.value.forEach((row) => {
    if (!selectedIds.has(reconcileLedgerId(row))) return
    const key = `${reconcilePartnerId(row)}:${reconcileBizType(row)}`
    counts.set(key, (counts.get(key) || 0) + 1)
  })
  const exceeded = Array.from(counts.entries()).find(([, count]) => count > RECONCILE_CANDIDATE_SELECTION_LIMIT)
  if (!exceeded) return ''
  const bizType = exceeded[0].split(':').slice(1).join(':')
  return `${reconcileBizTypeLabel(bizType)}一次最多选择 ${RECONCILE_CANDIDATE_SELECTION_LIMIT} 条流水，请缩小筛选范围。`
}
async function refreshReconcileCandidateDetail() {
  if (reconcileBusy.value || !selectedReconcileGroup.value) return
  const partnerId = Number(selectedReconcileGroup.value.partnerId)
  reconcileBusy.value = 'load'
  try {
    const loaded = await loadReconcileBootstrap(true)
    if (!loaded) throw new Error(reconcileError.value || '刷新未对账明细失败')
    const refreshedGroup = reconcileCandidateGroups.value.find((group) => Number(group.partnerId) === partnerId)
    if (!refreshedGroup) {
      reconcilePopup.value?.close()
      toast.showErrorToast('该对账单位当前已没有待对账明细。')
      return
    }
    selectedReconcileGroup.value = refreshedGroup
  } catch (error) {
    toast.showErrorToast(error?.message || '刷新未对账明细失败')
  } finally {
    reconcileBusy.value = ''
  }
}
function reconcileSelectionRequests() {
  const groups = new Map()
  selectedReconcileRows.value.forEach((row) => {
    const partnerId = reconcilePartnerId(row)
    const bizType = reconcileBizType(row)
    if (!partnerId || !bizType || !reconcileLedgerId(row)) return
    const key = `${partnerId}:${bizType}`
    groups.set(key, [...(groups.get(key) || []), row])
  })
  return Array.from(groups.values()).map((rows) => {
    const request = {
      ledgerIds: rows.map(reconcileLedgerId).sort((left, right) => left - right),
      scopeType: selectedReconcileScope.value.value,
      moldId: selectedReconcileScope.value.value === 'mold_batch' ? Number(selectedReconcileMold.value.value) : null,
      assemblyId: selectedReconcileScope.value.value === 'mold_batch' ? Number(selectedReconcileAssembly.value.value) : null,
      statementMonth: selectedReconcileMonth.value.value,
      bizType: reconcileBizType(rows[0]),
      partnerId: reconcilePartnerId(rows[0]),
      expectedAssemblyStatus: selectedReconcileAssemblyStatus.value.value === ''
        ? null
        : Number(selectedReconcileAssemblyStatus.value.value)
    }
    const fingerprint = JSON.stringify(request)
    if (!reconcileIdempotencyKeys.value[fingerprint]) {
      reconcileIdempotencyKeys.value[fingerprint] = `uniapp-reconcile-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    }
    return { ...request, idempotencyKey: reconcileIdempotencyKeys.value[fingerprint] }
  })
}
function validateReconcileSelection(requests = reconcileSelectionRequests()) {
  if (!selectedReconcileRows.value.length) return '请勾选可对账的明细。'
  if (!selectedReconcileMonth.value.value) return '请选择对账月份。'
  if (selectedReconcileScope.value.value === 'mold_batch' && (!selectedReconcileMold.value.value || !selectedReconcileAssembly.value.value)) {
    return '模具批次对账必须选择模具和组装单。'
  }
  if (!requests.length) return '所选明细缺少对账单位或业务分类，不能发起对账。'
  const oversizedRequest = requests.find((request) => request.ledgerIds.length > RECONCILE_CANDIDATE_SELECTION_LIMIT)
  if (oversizedRequest) return `${reconcileBizTypeLabel(oversizedRequest.bizType)}一次最多选择 ${RECONCILE_CANDIDATE_SELECTION_LIMIT} 条流水，请缩小筛选范围。`
  return ''
}
async function previewReconcileSelection() {
  const requests = reconcileSelectionRequests()
  if (reconcileBusy.value) return
  const validationMessage = validateReconcileSelection(requests)
  if (validationMessage) {
    toast.showErrorToast(validationMessage)
    return
  }
  reconcileBusy.value = 'preview'
  reconcileError.value = ''
  try {
    activeReconcileWorkflowTask.value = null
    const results = []
    for (const request of requests) {
      const result = await purchaseManagerAiConversationApi.previewReconcileSelection(request)
      if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '对账预览失败')
      results.push(result.data)
    }
    reconcilePreview.value = combineReconcileSelectionResults(
      results,
      requests,
      selectedReconcileRows.value,
      'preview'
    )
    nextTick(() => reconcilePreviewPopup.value?.open())
  } catch (error) {
    reconcilePreview.value = null
    toast.showErrorToast(error?.message || '对账预览失败，请稍后重试。')
  } finally {
    reconcileBusy.value = ''
  }
}
async function generateReconcileSelection() {
  const requests = reconcileSelectionRequests()
  if (reconcileBusy.value) return
  const validationMessage = validateReconcileSelection(requests)
  if (validationMessage) {
    toast.showErrorToast(validationMessage)
    return
  }
  reconcileBusy.value = 'generate'
  try {
    activeReconcileWorkflowTask.value = null
    const formalResults = []
    const statementNos = []
    let firstGeneratedSessionId = ''
    for (const request of requests) {
      const result = await purchaseManagerAiConversationApi.generateReconcileSelection(request)
      if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '生成对账单失败')
      const generatedData = reconcileResponseData(result.data)
      const statementId = Number(generatedData.id ?? generatedData.statementId ?? generatedData.statement_id)
      if (!statementId) throw new Error('对账单已生成，但返回结果缺少对账单ID，无法读取正式详情。')

      const detailResult = await purchaseManagerAiConversationApi.getReconcileStatement(statementId)
      if (detailResult.code !== API_CODE_SUCCESS) throw new Error(detailResult.message || '读取正式对账单失败')
      const detailData = reconcileResponseData(detailResult.data)
      formalResults.push(detailResult.data)
      const statementNo = firstText(
        detailData.statementNo,
        detailData.statement_no,
        generatedData.statementNo,
        generatedData.statement_no
      )
      if (statementNo) statementNos.push(statementNo)
      const partnerName = firstText(
        selectedReconcileRows.value.find((row) => reconcilePartnerId(row) === request.partnerId)?.partnerName,
        detailData.partnerName,
        detailData.partner_name,
        selectedReconcileGroup.value?.partnerName,
        '对账单位'
      )
      const partnerRole = ['part_outsource', 'process_outsource', 'outsource'].includes(request.bizType) ? '加工方' : '供应商'
      const sessionTitle = [
        request.statementMonth,
        partnerName,
        partnerRole,
        `${reconcileBizTypeLabel(request.bizType)}对账`
      ].filter(Boolean).join(' ')
      const sessionResult = await reconcileConversationNavigationApi.openStatementConversation({
        id: statementId,
        statementNo,
        businessTitle: sessionTitle,
        status: firstText(detailData.status),
        statusLabel: firstText(detailData.statusLabel, detailData.status_label),
        updatedAt: firstText(detailData.updatedAt, detailData.updated_at, new Date().toISOString())
      }, { key: 'purchase_manager', label: '采购主管' })
      if (sessionResult.code !== API_CODE_SUCCESS) throw new Error(sessionResult.message || '创建对账会话失败')
      const createdSessionId = firstText(sessionResult.data?.sessionId)
      if (!createdSessionId) throw new Error('对账单已生成，但对账会话缺少 sessionId。')
      if (!firstGeneratedSessionId) firstGeneratedSessionId = createdSessionId
    }
    const generatedDetail = combineReconcileSelectionResults(
      formalResults,
      requests,
      selectedReconcileRows.value,
      'generated'
    )
    reconcilePreview.value = generatedDetail
    toast.showSuccessToast(`已生成 ${requests.length} 张对账单${statementNos.length ? `：${statementNos.join('、')}` : ''}`)
    reconcilePreviewPopup.value?.close()
    reconcilePopup.value?.close()
    await Promise.all([loadReconcileBootstrap(true), loadRoleTasks()])
    reconcileStatementDrawer.value?.refresh?.()
    if (firstGeneratedSessionId) {
      await openReconcileStatementSession({ sessionId: firstGeneratedSessionId })
    } else {
      await loadLocalSessions()
      currentMode.value = PAGE_MODE.TODO
    }
  } catch (error) {
    toast.showErrorToast(error?.message || '生成对账单失败，请稍后重试。')
  } finally {
    reconcileBusy.value = ''
  }
}

async function fetchPurchaseManagerOrderPages(params = {}) {
  const orders = []
  const seen = new Set()
  for (let pageNum = 1; pageNum <= PURCHASE_WORKBENCH_MAX_PAGE_COUNT; pageNum += 1) {
    const result = await purchaseManagerAiConversationApi.listOrders({
      ...params,
      pageNum,
      pageSize: PURCHASE_WORKBENCH_LIST_PARAMS.pageSize
    })
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '采购订单读取失败')
    const pageRows = normalizeList(result.data)
    pageRows.forEach((order, index) => {
      const key = purchaseWorkbenchRawOrderKey(order, orders.length + index)
      if (!key || seen.has(key)) return
      seen.add(key)
      orders.push(order)
    })
    if (pageRows.length < PURCHASE_WORKBENCH_LIST_PARAMS.pageSize) break
  }
  return orders
}
async function loadPurchaseWorkbenchRows() {
  if (!showManagerPurchaseWorkbench) {
    workbenchRows.value = []
    workbenchError.value = ''
    return true
  }
  workbenchLoading.value = true
  workbenchError.value = ''
  try {
    const orders = await fetchPurchaseManagerOrderPages(PURCHASE_WORKBENCH_LIST_PARAMS)
    workbenchRows.value = buildPurchaseWorkbenchRows(orders)
    orderAllRows.value = orders
    syncWorkbenchGroupExpansion()
    return true
  } catch (error) {
    workbenchRows.value = []
    workbenchError.value = error?.message || '采购待办读取失败，请重试。'
    return false
  } finally {
    workbenchLoading.value = false
  }
}
async function loadManagerExceptionTodos(options = {}) {
  const silent = options.silent === true
  if (managerExceptionRefreshing || (silent && managerExceptionSubmittingKey.value && options.force !== true)) return false
  managerExceptionRefreshing = true
  if (!silent) managerExceptionLoading.value = true
  try {
    const [todoResult, optionResult] = await Promise.allSettled([
      purchaseAiWorkbenchApi.listProductionExceptionTodos(),
      purchaseAiWorkbenchApi.listProductionExceptionLaunchOptions()
    ])

    if (todoResult.status === 'fulfilled' && todoResult.value?.code === API_CODE_SUCCESS) {
      managerExceptionRows.value = normalizeList(todoResult.value.data?.items)
      managerExceptionArchivedRows.value = normalizeList(todoResult.value.data?.archivedItems)
      managerExceptionError.value = ''
    } else if (!silent) {
      managerExceptionError.value = todoResult.status === 'rejected'
        ? (todoResult.reason?.message || '供应商异常待办读取失败，请重试。')
        : (todoResult.value?.message || '供应商异常待办读取失败，请重试。')
    }

    if (optionResult.status === 'fulfilled' && optionResult.value?.code === API_CODE_SUCCESS) {
      managerExceptionLaunchOrders.value = normalizeList(optionResult.value.data?.orders)
      managerExceptionWarning.value = ''
    } else {
      managerExceptionWarning.value = '可调整的供应商/采购单读取失败，当前审批仅可保留原业务绑定。'
    }
    return todoResult.status === 'fulfilled' && todoResult.value?.code === API_CODE_SUCCESS
  } finally {
    if (!silent) managerExceptionLoading.value = false
    managerExceptionRefreshing = false
  }
}

function managerExceptionConfirmation(card = {}, payload = {}) {
  const exceptionNo = card.exceptionNo || card.exceptionId || '当前异常'
  if (payload.approvalDecision === 'reject') {
    return `确认驳回异常单 ${exceptionNo}？驳回后将返回采购处理阶段。`
  }
  const amount = payload.approvedAmount === undefined
    ? '沿用采购确认金额'
    : `${card.currency || 'CNY'} ${Number(payload.approvedAmount).toFixed(2)}`
  return `确认批准异常单 ${exceptionNo}？核准金额：${amount}`
}

function showManagerExceptionConfirm(content) {
  return new Promise((resolve) => {
    uni.showModal({
      title: '确认提交异常审批',
      content,
      confirmText: '确认提交',
      cancelText: '取消',
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false)
    })
  })
}

async function submitManagerExceptionApproval({ key, card, payload }) {
  if (managerExceptionSubmittingKey.value || managerExceptionConfirming) return
  managerExceptionConfirming = true
  const confirmed = await showManagerExceptionConfirm(managerExceptionConfirmation(card, payload))
  managerExceptionConfirming = false
  if (!confirmed) return
  managerExceptionSubmittingKey.value = key
  try {
    const result = await purchaseAiWorkbenchApi.submitProductionExceptionApproval(payload)
    if (result.code !== API_CODE_SUCCESS) {
      const error = new Error(result.message || '供应商异常审批失败')
      error.statusCode = result.statusCode || result.code
      throw error
    }
    toast.showSuccessToast(payload.approvalDecision === 'reject' ? '异常扣款方案已驳回' : '异常扣款方案已批准')
    await Promise.all([loadManagerExceptionTodos(), loadRoleTasks()])
  } catch (error) {
    const message = error?.message || '供应商异常审批失败，请稍后重试。'
    if (/版本|状态已变化|没有待处理的内部审批|已处理|expectedVersion/i.test(message)) {
      toast.showErrorToast('该异常状态已变化，正在刷新最新数据。')
      await loadManagerExceptionTodos({ silent: true, force: true })
    } else {
      toast.showErrorToast(message)
      if (Number(error?.statusCode) === 403 || /403|无权限|权限|禁止/.test(message)) {
        await loadManagerExceptionTodos({ silent: true, force: true })
      }
    }
  } finally {
    managerExceptionSubmittingKey.value = ''
  }
}

function stopManagerExceptionPolling() {
  if (managerExceptionPollTimer) clearInterval(managerExceptionPollTimer)
  managerExceptionPollTimer = null
}

function startManagerExceptionPolling() {
  stopManagerExceptionPolling()
  if (!managerExceptionPageVisible || !managerExceptionAuthorized || currentMode.value !== PAGE_MODE.TODO) return
  managerExceptionPollTimer = setInterval(() => {
    void loadManagerExceptionTodos({ silent: true })
  }, MANAGER_EXCEPTION_REFRESH_INTERVAL)
}
async function refreshTodoPage() {
  dashboardRefreshing.value = true
  try {
    await Promise.all([
      showManagerPurchaseWorkbench ? loadPurchaseWorkbenchRows() : Promise.resolve(true),
      loadManagerExceptionTodos(),
      loadApprovalInbox(),
      loadApprovalHistory(),
      loadRoleTasks(),
      refreshReconcilePanel()
    ])
  } finally {
    dashboardRefreshing.value = false
  }
}
async function loadOrders() {
  orderLoading.value = true
  orderError.value = ''
  try {
    const result = await purchaseManagerAiConversationApi.listProcurementTraces({
      q: orderQuery.value || undefined,
      limit: orderQuery.value ? 80 : 160,
      include_reconcile: orderView.value !== 'active',
      reconcile_only: orderView.value === 'archived',
      shipment_status: orderShipmentStatus.value === 'all' ? undefined : orderShipmentStatus.value
    })
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '采购与对账进度加载失败')
    orderAllRows.value = normalizeList(result.data)
    selectedOrderKey.value = ''
    return true
  } catch (error) {
    orderError.value = error?.message || '采购与对账进度加载失败，请重试。'
    orderAllRows.value = []
    return false
  } finally {
    orderLoading.value = false
  }
}
function applyOrderQuery() { orderQuery.value = orderQueryDraft.value.trim(); loadOrders() }
function changeOrderView(key) { if (orderView.value === key) return; orderView.value = key; loadOrders() }
function changeOrderNodeFilter(event) { orderNodeFilter.value = orderNodeFilterItems[Number(event.detail.value)]?.key || 'all'; selectedOrderKey.value = '' }
function changeOrderShipmentFilter(event) { orderShipmentStatus.value = orderShipmentFilterItems[Number(event.detail.value)]?.key || 'all'; loadOrders() }
async function openOrderReconcileDetail(row = {}, index = 0) {
  const key = orderKey(row, index)
  if (orderReconcileLoadingKey.value) return
  const reference = {
    statementId: Number(orderPayloadText(row, 'statementId', 'statement_id')) || 0,
    statementNo: firstText(orderPayloadText(row, 'statementNo', 'statement_no'), orderNo(row))
  }
  orderReconcileLoadingKey.value = key
  try {
    const result = await getReconcileStatementByReference(reference)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取对账单明细失败')
    activeReconcileWorkflowTask.value = null
    reconcilePreview.value = { ...reconcileResponseData(result.data), resultMode: 'generated' }
    nextTick(() => reconcilePreviewPopup.value?.open('bottom'))
  } catch (error) {
    toast.showErrorToast(error?.message || '读取对账单明细失败')
  } finally {
    orderReconcileLoadingKey.value = ''
  }
}

function approvalRouteRowMatches(row = {}, options = {}) {
  const taskId = firstText(options.taskId, options.task_id)
  const businessId = firstText(options.businessId, options.business_id, options.requestId, options.request_id)
  const instanceId = firstText(options.instanceId, options.instance_id)
  if (taskId && firstText(row.taskId, row.task_id) === taskId) return true
  if (businessId && firstText(row.requestId, row.request_id, row.businessId, row.business_id) === businessId) {
    return !instanceId || approvalInstanceId(row) === instanceId
  }
  return false
}

function buildApprovalRouteRow(options = {}) {
  const businessId = firstText(options.businessId, options.business_id, options.requestId, options.request_id)
  const businessNo = firstText(options.businessNo, options.business_no, options.requestNo, options.request_no)
  return {
    ...options,
    taskId: firstText(options.taskId, options.task_id, options.todoId, options.todo_id),
    requestId: businessId,
    businessId,
    businessNo,
    requestNo: businessNo,
    instanceId: firstText(options.instanceId, options.instance_id),
    nodeCode: firstText(options.nodeCode, options.node_code),
    nodeName: firstText(options.nodeName, options.node_name),
    businessType: firstText(options.businessType, options.business_type, 'design_order'),
    processCode: firstText(options.processCode, options.process_code),
    sourceMode: 'workflow',
    status: 'pending',
    actions: ['approve', 'reject'],
  }
}

async function maybeAutoOpenApprovalFromRoute(options = {}) {
  if (approvalRouteAutoOpened.value) return
  const autoOpen = firstText(options.autoOpen, options.auto_open).toLowerCase()
  if (!['1', 'true', 'yes'].includes(autoOpen)) return

  const taskId = firstText(options.taskId, options.task_id, options.todoId, options.todo_id)
  const businessId = firstText(options.businessId, options.business_id, options.requestId, options.request_id)
  if (!taskId && !businessId) return

  const matched = approvalRows.value.find((row) => approvalRouteRowMatches(row, options))
  const target = matched || buildApprovalRouteRow(options)
  if (!canOpenApproval(target)) {
    approvalRouteAutoOpened.value = true
    toast.showErrorToast(approvalCardHint(target))
    return
  }

  approvalRouteAutoOpened.value = true
  currentMode.value = PAGE_MODE.TODO
  await openApprovalDetail(target, {
    readOnly: firstText(options.mode).toLowerCase() === 'view',
  })
}

async function openApprovalDetail(row, options = {}) {
  if (!canOpenApproval(row)) {
    toast.showErrorToast(approvalCardHint(row))
    return
  }
  const taskId = firstText(row.taskId, row.task_id)
  const requestId = firstText(row.requestId, row.request_id, row.businessId, row.business_id, row.businessKey, row.business_key)
  approvalReadOnly.value = options.readOnly === true || row.readOnly === true
  selectedApproval.value = row
  approvalDetail.value = {}
  outsourceApprovalPricing.value = null
  outsourceApprovalPricingError.value = ''
  approvalInteraction.value = {}
  approvalComment.value = ''
  approvalIdempotencyKeys.value = {}
  actionError.value = ''
  detailStale.value = false
  detailLoading.value = true
  approvalPopup.value?.open('bottom')
  try {
    const id = await ensureResidentSession()
    const result = await purchaseManagerAiConversationApi.openApprovalDetail(id, {
      taskId,
      requestId,
      instanceId: approvalInstanceId(row),
      sourceMode: 'workflow',
      readOnly: approvalReadOnly.value ? 1 : undefined,
      businessType: row.businessType || row.business_type,
      processCode: row.processCode || row.process_code
    })
    const data = record(result.data)
    const nested = record(data.data)
    const state = extractApprovalState(result)
    if (result.code !== API_CODE_SUCCESS || !String(data.decision || '').endsWith('.detail_loaded') || !state.detail) {
      throw Object.assign(new Error(firstText(data.assistant_message, result.message, 'ERP 审批详情读取失败')), { code: responseErrorCode(result) })
    }
    const detailWidget = record(nested.detailWidget || nested.detail_widget)
    approvalDetail.value = {
      ...record(state.detail),
      ...(Object.keys(detailWidget).length ? { detailWidget } : {})
    }
    approvalInteraction.value = record(nested.interaction)
    const detailTaskId = firstText(approvalDetail.value.task?.taskId, approvalDetail.value.task?.id)
    if (detailTaskId !== taskId || approvalDetail.value.taskStillPending === false) {
      detailStale.value = true
      throw Object.assign(new Error('该审批任务状态已变化，请刷新列表。'), { code: 'ERP_APPROVAL_TASK_NOT_FOUND' })
    }
    const detailActions = approvalReadOnly.value
      ? []
      : approvalActions({
        ...row,
        ...approvalDetail.value,
        interaction: approvalInteraction.value
      })
    selectedApproval.value = {
      ...row,
      actions: detailActions,
      status: approvalReadOnly.value ? 'completed' : 'pending',
      readOnly: approvalReadOnly.value,
    }
    await loadOutsourceApprovalPricing(row)
    if (approvalVersionRequired.value && !approvalVersion.value) {
      actionError.value = 'ERP 重采审批详情缺少当前版本号，已禁止提交。'
    }
  } catch (error) {
    actionError.value = approvalFailureMessage(firstText(error?.code), error?.message || 'ERP 审批详情读取失败')
    detailStale.value = true
  } finally {
    detailLoading.value = false
  }
}
function isOutsourceApprovalRow(row = {}) {
  const businessType = firstText(row.businessType, row.business_type).toLowerCase()
  const processCode = firstText(row.processCode, row.process_code).toLowerCase()
  return businessType === 'outsource_order' || businessType === 'outsource_order_approval' || processCode === 'outsource_order_approval'
}
async function loadOutsourceApprovalPricing(row = {}) {
  if (!isOutsourceApprovalRow(row)) return
  const requestId = Number(firstText(row.requestId, row.request_id))
  const orderId = Number(firstText(row.orderId, row.order_id, row.businessId, row.business_id, row.businessKey, row.business_key))
  if (!requestId && !orderId) { outsourceApprovalPricingError.value = '审批数据缺少委外业务 ID'; return }
  let response = requestId ? await entrustInquiryApi.outsourceApprovalDetailByRequest(requestId) : null
  if ((!response || response.code !== API_CODE_SUCCESS) && orderId) response = await entrustInquiryApi.orderApprovalDetail(orderId)
  if (response.code !== API_CODE_SUCCESS) { outsourceApprovalPricingError.value = response.message || '委外价格明细加载失败'; return }
  outsourceApprovalPricing.value = response.data || null
}
function closeApprovalDetail() {
  approvalPopup.value?.close()
  approvalMaterialPopup.value?.close()
  approvalReadOnly.value = false
  outsourceApprovalPricing.value = null
  outsourceApprovalPricingError.value = ''
}
async function submitApproval(action) {
  if (!selectedApproval.value || actionLoading.value || detailStale.value || !hasApprovalAction(action)) return
  const comment = approvalComment.value.trim()
  if ((action === 'reject' || commentRequired.value) && !comment) {
    toast.showErrorToast(action === 'reject' ? '驳回时请填写审批意见' : '请填写审批意见')
    return
  }
  actionLoading.value = true
  actionError.value = ''
  const row = selectedApproval.value
  const taskId = firstText(row.taskId, row.task_id)
  const idempotencyKey = approvalIdempotencyKeys.value[action] || `purchase-manager-${taskId}-${action}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  approvalIdempotencyKeys.value = { ...approvalIdempotencyKeys.value, [action]: idempotencyKey }
  try {
    const id = await ensureResidentSession()
    const result = await purchaseManagerAiConversationApi.submitApprovalAction(id, {
      action,
      requestId: firstText(row.requestId, row.request_id, row.businessId, row.business_id),
      taskId,
      sourceMode: 'workflow',
      instanceId: firstText(
        approvalDetailValue(approvalDetail.value, 'instanceId', 'instance_id'),
        approvalInstanceId(row)
      ),
      businessType: firstText(
        approvalDetailValue(approvalDetail.value, 'businessType', 'business_type'),
        row.businessType,
        row.business_type
      ),
      processCode: firstText(
        approvalDetailValue(approvalDetail.value, 'processCode', 'process_code', 'templateCode', 'template_code'),
        row.processCode,
        row.process_code
      ),
      comment: comment || undefined,
      version: approvalVersion.value,
      idempotencyKey
    })
    const response = record(result.data)
    const decision = String(response.decision || '')
    const code = responseErrorCode(result)
    if (result.code !== API_CODE_SUCCESS || (!decision.endsWith('.submitted') && !decision.endsWith('.submitted_refresh_failed'))) {
      throw Object.assign(new Error(firstText(response.assistant_message, result.message, 'ERP 审批提交失败')), { code })
    }
    closeApprovalDetail()
    if (decision.endsWith('.submitted_refresh_failed')) {
      approvalIdempotencyKeys.value = {}
      toast.showErrorToast('审批已提交，但列表刷新失败，请手动刷新')
      await loadApprovalInbox()
      return
    }
    toast.showSuccessToast(action === 'approve' ? 'ERP 审批已通过' : 'ERP 审批已驳回')
    approvalIdempotencyKeys.value = {}
    const refreshed = await loadApprovalInbox()
    if (!refreshed) toast.showErrorToast('审批已提交，但列表刷新失败，请手动刷新')
  } catch (error) {
    const code = firstText(error?.code)
    const message = approvalFailureMessage(code, error?.message || 'ERP 审批提交失败')
    actionError.value = message
    if (code === 'ERP_APPROVAL_COMMENT_REQUIRED') {
      toast.showErrorToast(message)
      return
    }
    if (['ERP_APPROVAL_TASK_NOT_FOUND', 'ERP_APPROVAL_VERSION_CONFLICT', 'ERP_APPROVAL_FORBIDDEN'].includes(code) || /状态.*变化|已处理/i.test(message)) {
      approvalIdempotencyKeys.value = {}
      detailStale.value = true
      toast.showErrorToast(message)
      await loadApprovalInbox()
    } else {
      actionError.value = `${message}；再次提交将复用同一幂等键。请先刷新确认任务状态。`
      const refreshed = await loadApprovalInbox()
      if (refreshed && !approvalRows.value.some((item) => firstText(item.taskId, item.task_id) === taskId)) {
        detailStale.value = true
        actionError.value = '任务已不在 ERP 待审批列表中，请以 ERP 最新状态为准。'
      }
    }
  } finally {
    actionLoading.value = false
  }
}
function openApprovalFromOrder(row) { const approval = matchingApproval(row); if (approval) { currentMode.value = PAGE_MODE.TODO; openApprovalDetail(approval) } }
function changeMode(mode) {
  if (!Object.values(PAGE_MODE).includes(mode)) return
  if (mode !== PAGE_MODE.ORDER) orderDetailPopup.value?.close()
  currentMode.value = mode
  if (mode === PAGE_MODE.TODO) {
    void loadManagerExceptionTodos({ silent: true })
    startManagerExceptionPolling()
    void Promise.all([
      showManagerPurchaseWorkbench ? loadPurchaseWorkbenchRows() : Promise.resolve(true),
      loadApprovalInbox(),
      loadApprovalHistory(),
      loadRoleTasks(),
      refreshReconcilePanel()
    ])
  } else {
    stopManagerExceptionPolling()
  }
  if (mode === PAGE_MODE.ORDER && !orderAllRows.value.length) loadOrders()
  if (mode === PAGE_MODE.CHAT) startNewChat()
}
function startNewChat() { sessionId.value = ''; messages.value = []; inputText.value = ''; sessionState.value = {}; chatError.value = ''; lastFailedContent.value = ''; clearReconcileConversationDetail() }
function sendSuggestedPrompt(prompt) {
  currentMode.value = PAGE_MODE.CHAT
  inputText.value = prompt
}
async function sendMessage() { const content = inputText.value.trim(); if (!content || sending.value) return; sending.value = true; chatError.value = ''; lastFailedContent.value = ''; inputText.value = ''; messages.value.push({ role: 'user', content, createdAt: new Date().toISOString(), widgets: [] }); scrollToBottom(); try { const id = await ensureChatSession(content.slice(0, 30) || '采购主管对话'); const result = await purchaseManagerAiConversationApi.sendMessage(id, content, [], { activeRoleKey: 'purchase_manager' }); if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || 'AI 回复失败'); const sessionResult = await purchaseManagerAiConversationApi.getSession(id); if (sessionResult.code !== API_CODE_SUCCESS) throw new Error(sessionResult.message || 'AI 回复加载失败'); applySession(sessionResult); loadLocalSessions() } catch (error) { lastFailedContent.value = content; chatError.value = error?.message || '发送失败'; toast.showErrorToast(chatError.value) } finally { sending.value = false } }
function retrySendMessage() { const content = lastFailedContent.value; if (!content || sending.value) return; const last = messages.value[messages.value.length - 1]; if (last?.role === 'user' && last.content === content) messages.value.pop(); inputText.value = content; sendMessage() }

function openSessionDrawer() { loadLocalSessions(); loadProjectTree(); sessionDrawer.value?.open() }
function normalizeSession(session = {}) { const normalized = normalizeManagerSession(session); return { ...normalized, updatedAtLabel: formatDate(normalized.updatedAt) } }
async function loadLocalSessions() { historyLoading.value = true; historyError.value = ''; try { const result = await purchaseManagerAiConversationApi.listSidebarSessionSummaries(); if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '历史记录读取失败'); localSessions.value = normalizeList(result.data).filter((item) => !isProcurementProjectSessionSummary(item)).map(normalizeSession).filter(isPurchaseManagerSession).filter((item) => !isReconcileConversationSession(item)).sort((left, right) => String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''))) } catch (error) { historyError.value = error?.message || '历史记录读取失败' } finally { historyLoading.value = false } }
async function openReconcileStatementSession(payload = {}) {
  const targetSessionId = firstText(payload.sessionId)
  if (!targetSessionId) return
  await openHistorySession({ id: targetSessionId, roleKey: 'purchase_manager' })
  await loadLocalSessions()
}

function reconcileWorkflowWholeDisputeComparison(task = {}) {
  if (!reconcileWorkflowIsDispute(task)) return null
  const detail = reconcileWorkflowTaskDetail(task)
  if (!detail || reconcileWholeStatementRequestedFinalAmount(detail) === null) return null
  const comparison = reconcileDisputeStatementComparison(detail)
  return comparison.hasAmount ? comparison : null
}
async function openProjectBusinessSession(payload = {}) {
  if (!payload.key || projectOpeningKey.value) return
  projectOpeningKey.value = payload.key
  try {
    const opened = await procurementProjectTreeApi.openBusinessSession({
      roleKey: 'purchase_manager',
      node: payload.node,
      context: payload.context,
      title: payload.title
    })
    if (opened.code !== API_CODE_SUCCESS) throw new Error(opened.message || '项目业务会话打开失败')
    const targetSessionId = firstText(opened.data?.sessionId)
    if (!targetSessionId) throw new Error('项目业务会话缺少 sessionId')
    const result = await purchaseManagerAiConversationApi.getSession(targetSessionId)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '项目业务会话加载失败')
    sessionDrawer.value?.close()
    currentMode.value = PAGE_MODE.CHAT
    sessionId.value = targetSessionId
    applySession(result)
    loadProjectTree(true)
  } catch (error) {
    toast.showErrorToast(error?.message || '项目业务会话打开失败')
  } finally {
    projectOpeningKey.value = ''
  }
}
async function openHistorySession(session) {
  if (!session.id || session.roleKey !== 'purchase_manager') return
  chatLoading.value = true
  try {
    const result = await purchaseManagerAiConversationApi.getSession(session.id)
    if (result.code === 404) {
      localSessions.value = localSessions.value.filter((item) => item.id !== session.id)
      if (sessionId.value === session.id || !sessionId.value) startNewChat()
      sessionDrawer.value?.close()
      toast.showErrorToast('该历史会话已失效，已从列表移除。')
      return
    }
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '历史会话加载失败')
    const state = record(result.state || result.data?.state)
    const loadedRole = firstText(state.roleResidentKey, state.roleContextKey)
    if (loadedRole !== 'purchase_manager') throw new Error('该会话不属于采购主管，已阻止打开。')
    sessionDrawer.value?.close()
    currentMode.value = PAGE_MODE.CHAT
    sessionId.value = session.id
    applySession(result)
    await loadActiveReconcileConversation()
  } catch (error) {
    toast.showErrorToast(error?.message || '历史会话加载失败')
  } finally {
    chatLoading.value = false
  }
}
async function deleteHistorySession(session) { if (!session.id) return; const result = await purchaseManagerAiConversationApi.deleteSession(session.id); if (result.code === API_CODE_SUCCESS) { localSessions.value = localSessions.value.filter((item) => item.id !== session.id); if (sessionId.value === session.id) startNewChat() } else toast.showErrorToast(result.message || '删除会话失败') }
function initialize() {
  if (!initializePromise) {
    initializePromise = (async () => {
      const authorized = await procurementAiGuard(
        ['ai:procurementConversation:purchaseManager'],
        ['purchase_manager']
      )
      if (!authorized) return false
      managerExceptionAuthorized = true
      await Promise.all([refreshTodoPage(), loadLocalSessions()])
      return true
    })()
  }
  return initializePromise
}

onLoad(async (options = {}) => {
  const authorized = await initialize()
  if (authorized) await maybeAutoOpenApprovalFromRoute(options)
})
onShow(async () => {
  managerExceptionPageVisible = true
  const wasAuthorized = managerExceptionAuthorized
  const authorized = await initialize()
  if (!authorized) return
  if (currentMode.value === PAGE_MODE.TODO) {
    if (wasAuthorized) void loadManagerExceptionTodos({ silent: true })
    startManagerExceptionPolling()
  }
  if (lastTodoRefreshAt.value && Date.now() - lastTodoRefreshAt.value > REFRESH_INTERVAL) {
    refreshTodoPage()
  }
  if (activeReconcileConversation.value) {
    void loadActiveReconcileConversation(true, { background: Boolean(reconcileConversationDetail.value) })
  }
})
onHide(() => pausePurchaseManagerReconcileConversationPolling())
onUnload(() => pausePurchaseManagerReconcileConversationPolling())
</script>

<style scoped>
.approval-history-title-row { display: flex; align-items: center; gap: 16rpx; }
.approval-history-title-row .approval-history-title { flex: 1; min-width: 0; }
.approval-history-detail-entry { flex: none; display: flex; align-items: center; justify-content: flex-end; gap: 4rpx; min-height: 72rpx; margin: 0; padding: 8rpx 0; background: transparent; color: #2563eb; font-size: 26rpx; line-height: 1.5; }
.approval-history-detail-entry::after { border: 0; }

.page{height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));min-height:0;background:#f3f6fb;color:#0f172a;display:flex;flex-direction:column;overflow:hidden}.icon-btn,.icon-refresh,.popup-head button{margin:0;padding:0;border:0;background:transparent}.chat-head{display:flex;align-items:center;gap:14rpx;padding:22rpx 24rpx 16rpx;background:#fff;border-top:1rpx solid #f1f5f9}.icon-btn{width:58rpx;height:58rpx;border-radius:50%;background:#f1f5f9}.chat-title-wrap{display:grid;gap:4rpx;flex:1}.chat-title{font-size:32rpx;font-weight:900}.chat-subtitle,.view-subtitle,.panel-subtitle{display:block;font-size:22rpx;color:#64748b}.content-scroll{flex:1;min-height:0}.content-inner{padding:22rpx 22rpx calc(132rpx + env(safe-area-inset-bottom))}.page-title-row,.panel-head,.card-top,.card-foot,.popup-head{display:flex;align-items:center;justify-content:space-between;gap:14rpx}.page-title-row{margin-bottom:18rpx}.view-title{display:block;font-size:32rpx;font-weight:900}.icon-refresh{width:58rpx;height:58rpx;border-radius:50%;background:#eef2f7}.panel{display:grid;gap:16rpx;margin-bottom:18rpx;padding:20rpx;border:1rpx solid #dbe4ef;border-radius:16rpx;background:#fff}.panel-title{display:block;font-size:28rpx;font-weight:900}.count-pill,.status-pill{padding:6rpx 12rpx;border-radius:999rpx;background:#fef3c7;color:#92400e;font-size:20rpx;white-space:nowrap}.count-pill.ai,.status-pill.ai{background:#dcfce7;color:#166534}.status-pill.order{background:#dbeafe;color:#1d4ed8}.state-card{padding:26rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff;color:#64748b;font-size:25rpx}.state-card.error{display:flex;align-items:center;justify-content:space-between;gap:12rpx;border-color:#fecaca;background:#fff1f2;color:#dc2626}.state-card.error button{width:auto;margin:0;padding:8rpx 18rpx;border:0;border-radius:999rpx;background:#fee2e2;color:#b91c1c;font-size:22rpx}.state-card.empty{text-align:center}.card-list{display:grid;gap:14rpx}.business-card{width:100%;margin:0;padding:20rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff;text-align:left;display:grid;gap:12rpx}.business-card.disabled{opacity:.7}.business-no{font-size:27rpx;font-weight:900}.card-title{font-size:25rpx;font-weight:800}.card-summary,.card-foot{color:#64748b;font-size:22rpx}.meta-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8rpx 14rpx;color:#475569;font-size:21rpx}.order-search{display:flex;align-items:center;gap:12rpx;margin-bottom:16rpx;padding:12rpx 14rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff}.order-search input{flex:1;font-size:24rpx}.order-search button,.link-action{width:auto;margin:0;padding:8rpx 18rpx;border:0;border-radius:10rpx;background:#dbeafe;color:#1d4ed8;font-size:22rpx}.summary-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12rpx;margin-bottom:16rpx}.summary-grid view{display:grid;gap:6rpx;padding:18rpx 10rpx;border-radius:14rpx;background:#fff;text-align:center}.summary-grid text:first-child{font-size:31rpx;font-weight:900;color:#2563eb}.summary-grid text:last-child{font-size:21rpx;color:#64748b}.link-action{justify-self:start}.welcome-card{display:grid;gap:10rpx;margin-bottom:18rpx;padding:24rpx;border-radius:16rpx;background:#eaf2ff}.welcome-card text:first-child{font-size:30rpx;font-weight:900}.welcome-card text:last-child{font-size:23rpx;color:#475569;line-height:1.6}.composer-card{position:relative;min-height:190rpx;padding:24rpx 86rpx 24rpx 24rpx;border-radius:18rpx;background:#fff;border:1rpx solid #dbe4ef}.quick-action-row{display:flex;flex-wrap:wrap;gap:10rpx}.quick-action-row button{width:auto;height:54rpx;margin:0;padding:0 16rpx;border:1rpx solid #bfdbfe;border-radius:999rpx;background:#f8fbff;color:#2563eb;font-size:22rpx}.home-input{width:100%;min-height:68rpx;margin-top:16rpx;padding:0;border:0;font-size:27rpx}.round-send-btn{position:absolute;right:22rpx;bottom:22rpx;width:58rpx;height:58rpx;margin:0;padding:0;border:0;border-radius:50%;background:#111827}.message-row{display:flex;align-items:flex-start;margin-bottom:24rpx}.message-row.is-user{flex-direction:row-reverse}.avatar{width:56rpx;height:56rpx;border-radius:50%;background:#3f7d6d;color:#fff;font-size:22rpx;font-weight:900;display:flex;align-items:center;justify-content:center}.message-main{max-width:84%;min-width:0;margin-left:12rpx}.is-user .message-main{margin:0 12rpx 0 0}.message-meta{display:flex;gap:8rpx;margin-bottom:6rpx;color:#64748b;font-size:20rpx}.bubble{padding:18rpx 20rpx;border-radius:14rpx;font-size:26rpx;line-height:1.55}.ai-bubble{background:#fff}.user-bubble{background:#2563eb;color:#fff}.widget-card{display:grid;gap:8rpx;margin-top:12rpx;padding:14rpx;border-radius:10rpx;background:#f8fafc;color:#0f172a}.input-bar{display:flex;gap:14rpx;padding:18rpx 20rpx calc(18rpx + env(safe-area-inset-bottom));border-top:1rpx solid #dbe4ef;background:#f8fafc}.textbox{flex:1;min-height:40px;padding:10rpx 16rpx;border-radius:14rpx;background:#fff}.message-input{width:100%;min-height:24px;padding:0;border:0;font-size:26rpx}.send-btn{width:132rpx;height:40px;margin:0;border:0;border-radius:14rpx;background:#2563eb;color:#fff;font-size:26rpx;font-weight:900}.send-btn[disabled],.round-send-btn[disabled]{background:#e5e7eb}.detail-popup{height:78vh;padding:24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom));border-radius:24rpx 24rpx 0 0;background:#f8fafc;box-sizing:border-box;display:flex;flex-direction:column}.popup-head{padding-bottom:18rpx;border-bottom:1rpx solid #dbe4ef}.popup-head>view{min-width:0;flex:1;display:grid;gap:4rpx}.popup-head text:first-child{font-size:30rpx;font-weight:900}.popup-head text:last-child{font-size:22rpx;color:#64748b}.popup-head button{flex:0 0 56rpx;width:56rpx;min-width:56rpx;height:56rpx;min-height:56rpx;line-height:1;border:1rpx solid #e2e8f0;border-radius:10rpx;background:#fff;box-sizing:border-box;display:flex;align-items:center;justify-content:center;overflow:visible}.popup-head button::after{border:0}.detail-scroll{flex:1;min-height:0;padding:18rpx 0}.detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12rpx}.detail-grid view{display:grid;gap:6rpx;padding:14rpx;border:1rpx solid #e2e8f0;border-radius:12rpx;background:#fff}.detail-grid text:first-child{font-size:20rpx;color:#64748b}.detail-grid text:last-child{font-size:23rpx;font-weight:800;word-break:break-all}.detail-rows{display:grid;gap:10rpx;margin-top:18rpx}.detail-section-title{font-size:26rpx;font-weight:900}.detail-row{padding:14rpx;border-radius:10rpx;background:#fff;font-size:22rpx;color:#334155}.approval-comment{width:100%;min-height:110rpx;margin-top:18rpx;padding:16rpx;box-sizing:border-box;border:1rpx solid #cbd5e1;border-radius:12rpx;background:#fff;font-size:24rpx}.approval-actions{display:flex;gap:14rpx;padding-top:16rpx}.approval-actions button{flex:1;height:76rpx;margin:0;border:0;border-radius:12rpx;font-size:27rpx;font-weight:900}.reject-btn{background:#fee2e2;color:#b91c1c}.approve-btn{background:#2563eb;color:#fff}.approval-actions button[disabled]{opacity:.5}
.compact-panel{overflow:hidden;padding:0}.compact-panel .state-card{margin:18rpx 22rpx}.no-border{border-bottom:0}.panel-head-main{display:flex;align-items:center;gap:14rpx}.panel-icon{width:58rpx;height:58rpx;border-radius:12rpx;background:#eff6ff;display:flex;align-items:center;justify-content:center}.workbench-tree{padding:0 22rpx 22rpx;display:grid;gap:14rpx}.workbench-group{overflow:hidden;border:1rpx solid #d6e1ee;border-radius:12rpx;background:#fff}.workbench-group-head,.workbench-row{width:100%;min-height:82rpx;margin:0;padding:14rpx 16rpx;border:0;background:#fff;display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;gap:12rpx;text-align:left;box-sizing:border-box}.workbench-group-head{border-bottom:1rpx solid #edf2f7}.workbench-group-title,.workbench-row-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:27rpx;font-weight:900}.workbench-row-title{font-size:26rpx}.workbench-group-progress,.workbench-row-progress{color:#475569;font-size:21rpx;white-space:nowrap}.workbench-rows{padding:12rpx 12rpx 14rpx 28rpx;display:grid;gap:10rpx;background:#fbfdff}.workbench-row-card{display:grid;gap:8rpx}.workbench-row{min-height:76rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;grid-template-columns:auto minmax(0,1fr) auto auto auto}.workbench-row-type{padding:4rpx 10rpx;border:1rpx solid #dbe4ef;border-radius:999rpx;background:#f8fafc;color:#475569;font-size:19rpx;font-weight:800;white-space:nowrap}.workbench-execution-list{padding:0 0 0 20rpx;display:grid;gap:8rpx}.workbench-execution-card{padding:10rpx;border:1rpx dashed #cbd5e1;border-radius:10rpx;background:#f8fafc;display:grid;gap:8rpx}.workbench-execution-row{width:100%;min-height:62rpx;margin:0;padding:8rpx;border:0;background:transparent;display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:10rpx;text-align:left;box-sizing:border-box}.workbench-execution-row>text:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#334155;font-size:22rpx;font-weight:900}.workbench-execution-row>text:nth-child(2){grid-column:1;color:#64748b;font-size:20rpx;white-space:nowrap}.workbench-execution-row>text:nth-child(3){grid-column:2;grid-row:1/span 2;color:#64748b;font-size:20rpx;white-space:nowrap}.workbench-execution-row>text:nth-child(4){grid-column:3;grid-row:1/span 2}.workbench-execution-actions{display:flex;flex-wrap:wrap;gap:10rpx;padding:0 8rpx 4rpx}.workbench-execution-actions button{width:auto;height:50rpx;margin:0;padding:0 16rpx;border:1rpx solid #bfdbfe;border-radius:999rpx;background:#eff6ff;color:#2563eb;font-size:21rpx;font-weight:800}.workbench-execution-actions button::after{border:0}.status-pill.tone-pending{background:#fff7ed;color:#c2410c}.status-pill.tone-tracking{background:#eff6ff;color:#1d4ed8}.status-pill.tone-success{background:#f0fdf4;color:#15803d}.status-pill.tone-danger{background:#fff1f2;color:#b91c1c}
.order-group-tabs{width:100%;margin-bottom:12rpx;white-space:nowrap}.order-group-row{display:inline-flex;gap:10rpx}.order-group-chip{width:auto;margin:0;padding:10rpx 18rpx;border:1rpx solid #dbe4ef;border-radius:999rpx;background:#fff;color:#475569;font-size:22rpx}.order-group-chip.active{border-color:#93c5fd;background:#dbeafe;color:#1d4ed8}.date-filter-row{display:flex;align-items:center;gap:10rpx;margin-bottom:16rpx}.date-filter{padding:12rpx 16rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;color:#475569;font-size:21rpx}.date-filter-row button{width:auto;margin:0;padding:10rpx 14rpx;border:0;border-radius:10rpx;background:#eef2f7;color:#475569;font-size:21rpx}.order-detail{display:grid;gap:8rpx;padding:14rpx;border-radius:10rpx;background:#f8fafc;color:#475569;font-size:21rpx}.order-detail>text>text{font-weight:800;color:#334155}
.approval-card{position:relative;overflow:hidden;padding:0;gap:0;border-color:#d8e2ef;border-left:6rpx solid #2563eb;border-radius:18rpx;background:#fff;box-shadow:0 8rpx 24rpx rgba(15,23,42,.07);text-align:left}.approval-card::after{border:0}.approval-card:active{transform:translateY(1rpx);box-shadow:0 4rpx 14rpx rgba(15,23,42,.08)}.approval-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16rpx;padding:18rpx 20rpx 12rpx}.approval-no-wrap{display:grid;min-width:0;gap:3rpx}.approval-card-eyebrow{font-size:18rpx;font-weight:800;letter-spacing:1rpx;color:#2563eb}.approval-card .business-no{overflow:hidden;font-size:27rpx;line-height:1.35;text-overflow:ellipsis;white-space:nowrap}.approval-card .status-pill{margin-top:2rpx;padding:7rpx 13rpx;background:#fff3d6;color:#b45309;font-weight:800}.approval-title-block{display:flex;align-items:center;gap:13rpx;padding:4rpx 20rpx 18rpx}.approval-title-block>view:last-child{display:grid;min-width:0;gap:4rpx}.approval-mark{flex:0 0 54rpx;width:54rpx;height:54rpx;border-radius:15rpx;background:linear-gradient(145deg,#dbeafe,#eff6ff);color:#2563eb;font-size:24rpx;font-weight:900;display:flex;align-items:center;justify-content:center}.approval-card .card-title{overflow:hidden;font-size:27rpx;line-height:1.35;text-overflow:ellipsis;white-space:nowrap}.approval-subtitle{font-size:20rpx;color:#64748b}.approval-meta-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx;margin:0 20rpx 18rpx}.approval-meta-grid>view{display:grid;gap:4rpx;padding:11rpx 13rpx;border-radius:11rpx;background:#f7f9fc}.approval-meta-grid>view:last-child{grid-column:1/-1}.approval-meta-grid text:first-child{font-size:18rpx;color:#94a3b8}.approval-meta-grid text:last-child{overflow:hidden;font-size:22rpx;font-weight:700;color:#334155;text-overflow:ellipsis;white-space:nowrap}.approval-card-foot{padding:13rpx 20rpx;border-top:1rpx solid #e8eef6;background:#f8fbff;color:#2563eb;font-size:22rpx;font-weight:800}.approval-arrow{width:38rpx;height:38rpx;border-radius:50%;background:#e8f1ff;display:flex;align-items:center;justify-content:center}.workflow-detail-row{display:grid;gap:9rpx}.workflow-detail-head{display:flex;align-items:center;justify-content:space-between;gap:12rpx}.workflow-detail-head>text:first-child{font-size:24rpx;font-weight:800;color:#0f172a}.flow-status{padding:4rpx 10rpx;border-radius:999rpx;font-size:19rpx;white-space:nowrap}.flow-status.done{background:#dcfce7;color:#166534}.flow-status.pending{background:#fef3c7;color:#92400e}.flow-status.waiting{background:#e2e8f0;color:#475569}.flow-status.rejected{background:#fee2e2;color:#b91c1c}.workflow-detail-meta{font-size:21rpx;color:#64748b}.workflow-comment{padding-top:8rpx;border-top:1rpx solid #f1f5f9;font-size:22rpx;color:#334155;line-height:1.5}
.approval-card{grid-template-columns:minmax(0,1fr);justify-content:stretch;align-items:stretch}
.material-detail-entry{width:100%;margin:18rpx 0 0;padding:18rpx;border:1rpx solid #bfdbfe;border-radius:14rpx;background:#eff6ff;text-align:left;display:flex;align-items:center;gap:14rpx}.material-detail-entry::after{border:0}.material-entry-icon{flex:0 0 58rpx;width:58rpx;height:58rpx;border-radius:14rpx;background:#dbeafe;display:flex;align-items:center;justify-content:center}.material-entry-copy{flex:1;min-width:0;display:grid;gap:5rpx}.material-entry-copy text:first-child{font-size:26rpx;font-weight:900;color:#1e3a8a}.material-entry-copy text:last-child{font-size:21rpx;color:#64748b}.material-detail-popup{height:88vh;padding:24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom));border-radius:24rpx 24rpx 0 0;background:#f4f7fb;box-sizing:border-box;display:flex;flex-direction:column}.material-detail-scroll{flex:1;min-height:0;padding:18rpx 0}.purchase-summary-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rpx;margin-bottom:22rpx;overflow:hidden;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#dbe4ef}.purchase-summary-grid>view{min-width:0;padding:13rpx 14rpx;background:#fff;display:grid;gap:5rpx}.purchase-summary-grid text:first-child{font-size:18rpx;color:#64748b}.purchase-summary-grid text:last-child{font-size:21rpx;font-weight:800;color:#1e293b;line-height:1.4;word-break:break-all}.material-section{display:grid;gap:14rpx}.material-section+.material-section{margin-top:22rpx}.material-section-head{display:flex;align-items:center;justify-content:space-between;padding:0 2rpx}.material-section-head text:first-child{font-size:27rpx;font-weight:900;color:#0f172a}.material-section-head text:last-child{padding:5rpx 11rpx;border-radius:999rpx;background:#dbeafe;color:#1d4ed8;font-size:20rpx}.material-row-card{padding:18rpx;border:1rpx solid #dbe4ef;border-radius:16rpx;background:#fff;box-shadow:0 5rpx 16rpx rgba(15,23,42,.04)}.material-row-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14rpx;padding-bottom:14rpx;border-bottom:1rpx solid #eef2f7}.material-row-head>view{min-width:0;display:grid;gap:4rpx}.material-row-name{font-size:26rpx;font-weight:900;color:#0f172a;word-break:break-all}.material-row-code{font-size:21rpx;color:#64748b;word-break:break-all}.material-seq{flex:0 0 auto;min-width:42rpx;padding:5rpx 9rpx;border-radius:9rpx;background:#eff6ff;color:#2563eb;font-size:20rpx;font-weight:800;text-align:center}.material-meta-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14rpx 18rpx;padding-top:14rpx}.material-meta-grid>view{min-width:0;display:grid;gap:4rpx}.material-meta-grid>.material-meta-wide{grid-column:1/-1;padding-top:11rpx;border-top:1rpx solid #f1f5f9}.material-meta-grid text:first-child{font-size:19rpx;color:#94a3b8}.material-meta-grid text:last-child{font-size:22rpx;font-weight:700;color:#334155;line-height:1.5;word-break:break-all;white-space:normal}
.query-btn{width:86rpx;padding:0;border-color:#bfdbfe;background:#eff6ff;color:#1d4ed8}.trace-filters{display:grid;gap:10rpx;margin-bottom:18rpx}.filter-row{display:flex;flex-wrap:wrap;gap:10rpx}.filter-chip{width:auto;height:54rpx;min-height:54rpx;margin:0;padding:0 18rpx;border:1rpx solid #dbe4ef;border-radius:999rpx;background:#fff;color:#475569;font-size:22rpx}.filter-chip.active{border-color:#2f6f5f;background:#e8f5ef;color:#24594d}.trace-panel{overflow:hidden;border:1rpx solid #dbe4ef;border-radius:16rpx;background:#fff;box-shadow:0 10rpx 26rpx rgba(15,23,42,.04)}.trace-title-row{padding:20rpx 22rpx;display:flex;align-items:center;justify-content:space-between;gap:14rpx}.trace-stats{padding:0 22rpx 18rpx;display:grid;grid-template-columns:repeat(2,1fr);gap:10rpx}.trace-stats view{padding:14rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#f8fafc;display:grid;gap:4rpx}.trace-stats text:first-child{color:#64748b;font-size:21rpx}.trace-stats text:last-child{font-size:26rpx;font-weight:900}.trace-body{display:grid;gap:14rpx;padding:0 22rpx 22rpx}.trace-left{max-height:560rpx;min-height:240rpx}.trace-group{display:grid;gap:8rpx;margin-bottom:10rpx}.trace-group-head,.trace-order{width:100%;margin:0;padding:14rpx 16rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#f8fafc;display:flex;align-items:center;gap:10rpx;text-align:left;box-sizing:border-box}.trace-group-head text:nth-child(2){flex:1;font-size:27rpx;font-weight:900}.trace-group-head text:last-child,.trace-party-head text:last-child{color:#2563eb;font-size:21rpx;background:#eaf2ff;border-radius:999rpx;padding:4rpx 12rpx}.trace-orders{display:grid;gap:10rpx;padding-left:24rpx}.trace-party{display:grid;gap:8rpx}.trace-party-head{display:flex;justify-content:space-between;align-items:center;color:#334155;font-size:22rpx;font-weight:900}.trace-order{background:#fff;justify-content:space-between}.trace-order.active{border-color:#93c5fd;background:#eff6ff}.trace-order view{min-width:0;display:grid;gap:3rpx}.trace-order view text:first-child{font-size:24rpx;font-weight:900}.trace-order view text:last-child,.trace-order>text{color:#64748b;font-size:20rpx}.trace-detail{padding:18rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:grid;gap:10rpx}.trace-detail-label{color:#64748b;font-size:21rpx}.trace-detail-title{font-size:30rpx;font-weight:900}.trace-detail-status{color:#64748b;font-size:22rpx}.trace-detail-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10rpx}.trace-detail-grid view{padding:12rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#f8fafc;display:grid;gap:4rpx}.trace-detail-grid text:first-child{color:#64748b;font-size:20rpx}.trace-detail-grid text:last-child{font-size:23rpx;font-weight:900}.recent-title{margin-top:8rpx;font-size:24rpx;font-weight:900}.recent-row{display:grid;grid-template-columns:1fr 1fr auto;gap:8rpx;color:#64748b;font-size:20rpx}.new-chat-home{display:grid;gap:18rpx}.quick-action-row{margin-bottom:14rpx}.quick-action-btn{width:auto;height:50rpx;margin:0;padding:0 18rpx;border:1rpx solid #dbeafe;border-radius:999rpx;background:#f8fbff;display:flex;align-items:center;gap:8rpx;color:#2563eb;font-size:22rpx;font-weight:900}.home-input-placeholder{color:#64748b;font-size:28rpx}.round-send-btn{display:flex;align-items:center;justify-content:center}.chat-page{padding-bottom:calc(104rpx + env(safe-area-inset-bottom))}.is-user .message-main{display:flex;flex-direction:column;align-items:flex-end}.me-badge{width:52rpx;height:52rpx;border-radius:50%;background:#2563eb;color:#fff!important;display:flex;align-items:center;justify-content:center;font-size:22rpx!important;font-weight:900}.message-widgets{display:grid;gap:12rpx;margin-top:14rpx}.widget-title{display:block;font-size:25rpx;font-weight:900}.widget-subtitle{display:block;color:#64748b;font-size:21rpx}.widget-badges{display:flex;flex-wrap:wrap;gap:8rpx}.widget-badges text{padding:4rpx 10rpx;border-radius:999rpx;background:#eff6ff;color:#2563eb;font-size:19rpx;font-weight:800}.widget-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8rpx}.widget-stats view{padding:10rpx;border-radius:8rpx;background:#fff;display:grid;gap:4rpx}.widget-stats text:first-child{color:#64748b;font-size:19rpx}.widget-stats text:last-child{color:#0f172a;font-size:22rpx;font-weight:900;word-break:break-all}.widget-action-btn{justify-self:start;min-height:52rpx;margin:0;padding:0 18rpx;border:1rpx solid #bfdbfe;border-radius:999rpx;background:#eff6ff;color:#1d4ed8;font-size:21rpx;font-weight:900}.bottom-anchor{height:1rpx}
.web-todo-panel,.reconcile-launch-panel,.archive-panel{padding:22rpx;border-color:#d6e1ee;border-radius:17rpx;box-shadow:0 5rpx 18rpx rgba(15,23,42,.025)}.panel-heading-copy{min-width:0;display:grid;gap:5rpx}.panel-refresh{flex:0 0 58rpx;width:58rpx;height:58rpx;margin:0;padding:0;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:flex;align-items:center;justify-content:center}.small-outline-btn{width:auto;min-height:58rpx;margin:0;padding:0 18rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;color:#334155;font-size:21rpx;display:flex;align-items:center;justify-content:center;gap:8rpx}.web-empty-state{min-height:92rpx;padding:17rpx 20rpx;border:1rpx dashed #cbd5e1;border-radius:13rpx;background:#f8fafc;display:flex;align-items:center;gap:18rpx}.web-empty-state>view{display:grid;gap:4rpx}.web-empty-state text:first-child{font-size:24rpx;font-weight:900;color:#0f172a}.web-empty-state text:last-child{font-size:21rpx;color:#64748b;line-height:1.45}.role-task-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10rpx}.role-task-stats>view{padding:12rpx;border-radius:11rpx;background:#f8fafc;text-align:center;display:grid;gap:4rpx}.role-task-stats text:first-child{font-size:19rpx;color:#64748b}.role-task-stats text:last-child{font-size:26rpx;font-weight:900;color:#1d4ed8}.role-task-card{border-left:5rpx solid #3b82f6}.auto-rule-panel{padding:14rpx;border:1rpx solid #dbe4ef;border-radius:13rpx;background:#f8fafc}.auto-rule-list{display:grid;gap:10rpx}.auto-rule-card{padding:13rpx;border:1rpx solid #e2e8f0;border-radius:11rpx;background:#fff;display:flex;align-items:center;justify-content:space-between;gap:12rpx}.auto-rule-card>view{min-width:0;display:grid;gap:3rpx}.auto-rule-card text:first-child{font-size:23rpx;font-weight:900}.auto-rule-card text:last-child{font-size:19rpx;color:#64748b}.auto-rule-card button,.reconcile-option-card button,.reconcile-preview-card button,.archive-card-actions button{width:auto;min-height:52rpx;margin:0;padding:0 16rpx;border:1rpx solid #bfdbfe;border-radius:10rpx;background:#eff6ff;color:#1d4ed8;font-size:21rpx}.reconcile-filter-grid{margin-top:16rpx;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12rpx}.reconcile-filter-grid picker:last-child{grid-column:1/-1}.reconcile-filter{min-height:78rpx;padding:12rpx 15rpx;border:1rpx solid #dbe4ef;border-radius:11rpx;background:#fff;display:grid;gap:4rpx;box-sizing:border-box}.reconcile-filter text:first-child{font-size:18rpx;color:#8494a8}.reconcile-filter text:last-child{overflow:hidden;font-size:23rpx;font-weight:800;color:#0f172a;text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums}.reconcile-filter-actions{display:flex;align-items:center;justify-content:flex-end;gap:10rpx}.reconcile-filter-actions>text{margin-right:auto;font-size:21rpx;color:#64748b}.reconcile-option-list{display:grid;gap:10rpx}.reconcile-option-card{padding:15rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#f8fafc;display:flex;align-items:center;justify-content:space-between;gap:12rpx}.reconcile-option-card>view{min-width:0;display:grid;gap:5rpx}.reconcile-option-card text:first-child{font-size:23rpx;font-weight:900}.reconcile-option-card text:last-child{font-size:20rpx;color:#64748b}.reconcile-preview-card{padding:16rpx;border:1rpx solid #93c5fd;border-radius:13rpx;background:#eff6ff;display:grid;gap:14rpx}.reconcile-preview-card>view:first-child{display:grid;gap:5rpx}.reconcile-preview-card>view:first-child text:first-child{font-size:24rpx;font-weight:900}.reconcile-preview-card>view:first-child text:last-child{font-size:20rpx;color:#475569}.reconcile-preview-card>view:last-child{display:flex;justify-content:flex-end;gap:10rpx}.reconcile-preview-card>view:last-child button:last-child{border-color:#2563eb;background:#2563eb;color:#fff}.archive-search-row{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:10rpx}.archive-search-row>view{min-height:62rpx;padding:0 13rpx;border:1rpx solid #dbe4ef;border-radius:11rpx;background:#fff;display:flex;align-items:center;gap:8rpx}.archive-search-row input{min-width:0;flex:1;font-size:22rpx}.archive-card{border-left:5rpx solid #3f7d6d}.archive-card-actions{display:flex;justify-content:flex-end;gap:10rpx}.archive-card-actions button:last-child{border-color:#3f7d6d;background:#3f7d6d;color:#fff}
.approval-supplement{margin:0 20rpx 20rpx;overflow:hidden;border:1rpx solid #c9d9e8;border-radius:8rpx;background:#f8fafc}.approval-supplement-title{min-height:78rpx;padding:14rpx 16rpx;border-bottom:1rpx solid #dbe4ef;background:#eef4f8;display:flex;align-items:center;justify-content:space-between;gap:12rpx;box-sizing:border-box}.approval-supplement-title>view{min-width:0;display:grid;gap:3rpx}.approval-supplement-title>view text:first-child{color:#0f172a;font-size:24rpx;font-weight:900}.approval-supplement-title>view text:last-child{color:#64748b;font-size:19rpx;line-height:1.4}.approval-supplement-title>text{flex:0 0 auto;padding:5rpx 10rpx;border-radius:7rpx;background:#dbeafe;color:#1d4ed8;font-size:19rpx;font-weight:900}.role-task-groups{display:grid;gap:13rpx}.reconcile-workflow-task-list{padding:13rpx;display:grid;gap:13rpx}.reconcile-workflow-task-card{padding:16rpx;border:1rpx solid #dbe4ef;border-left:5rpx solid #3b82f6;border-radius:8rpx;background:#fff;display:grid;gap:13rpx}.reconcile-workflow-task-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.reconcile-workflow-task-head>view:first-child{min-width:0;flex:1;display:grid;gap:4rpx}.reconcile-workflow-task-head>view:first-child text:first-child{font-size:20rpx;color:#475569;line-height:1.4}.reconcile-workflow-task-head>view:first-child text:last-child{font-size:25rpx;font-weight:900;color:#0f172a;line-height:1.4;word-break:break-word}.reconcile-workflow-task-head>view:last-child{flex:0 0 auto;max-width:46%;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:7rpx}.reconcile-workflow-preview-btn{width:auto;min-height:50rpx;margin:0;padding:0 13rpx;border:1rpx solid #bfdbfe;border-radius:8rpx;background:#eff6ff;color:#1d4ed8;font-size:20rpx;display:flex;align-items:center;gap:6rpx}.reconcile-workflow-task-summary{font-size:20rpx;color:#64748b;line-height:1.45;overflow-wrap:anywhere}.reconcile-workflow-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9rpx}.reconcile-workflow-meta>view{min-width:0;padding:10rpx;border:1rpx solid #e2e8f0;border-radius:8rpx;background:#f8fafc;display:grid;gap:3rpx}.reconcile-workflow-meta text:first-child{font-size:18rpx;color:#64748b}.reconcile-workflow-meta text:last-child{font-size:20rpx;font-weight:900;color:#0f172a;line-height:1.4;overflow-wrap:anywhere}.reconcile-workflow-actions{display:grid;grid-template-columns:1fr 1fr;gap:10rpx}.reconcile-workflow-actions button{min-width:0;min-height:62rpx;margin:0;border:1rpx solid #3f7d6d;border-radius:8rpx;background:#3f7d6d;color:#fff;font-size:22rpx;font-weight:900}.reconcile-workflow-actions button:last-child{border-color:#ef4444;background:#fff;color:#dc2626}.reconcile-workflow-actions button[disabled]{opacity:.45}.reconcile-workflow-reject-dialog{width:620rpx;max-width:calc(100vw - 48rpx);padding:24rpx;border-radius:8rpx;background:#fff;display:grid;gap:18rpx;box-sizing:border-box}.reconcile-workflow-reject-dialog>view:first-child{display:grid;gap:5rpx}.reconcile-workflow-reject-dialog>view:first-child text:first-child{font-size:28rpx;font-weight:900;color:#0f172a}.reconcile-workflow-reject-dialog>view:first-child text:last-child{font-size:20rpx;color:#64748b}.reconcile-workflow-reject-dialog textarea{width:100%;min-height:150rpx;padding:15rpx;border:1rpx solid #dbe4ef;border-radius:8rpx;background:#f8fafc;font-size:22rpx;box-sizing:border-box}.reconcile-workflow-reject-dialog>view:last-child{display:grid;grid-template-columns:1fr 1fr;gap:11rpx}.reconcile-workflow-reject-dialog>view:last-child button{min-height:64rpx;margin:0;border:1rpx solid #cbd5e1;border-radius:8rpx;background:#fff;color:#475569;font-size:22rpx;font-weight:900}.reconcile-workflow-reject-dialog>view:last-child button:last-child{border-color:#dc2626;background:#dc2626;color:#fff}.reconcile-workflow-reject-dialog button[disabled]{opacity:.45}
.reconcile-head-actions{flex:0 0 auto;display:flex;align-items:center;gap:10rpx}.reconcile-head-actions .small-outline-btn{flex:0 0 auto;white-space:nowrap}.reconcile-launch-panel>.panel-head{align-items:flex-start;border-bottom:1rpx solid #eef2f7}.reconcile-filter-grid picker:last-child{grid-column:auto}.reconcile-date-range{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) auto;gap:12rpx;align-items:stretch}.reconcile-date-range picker{min-width:0}.reconcile-date-clear{height:78rpx;min-height:78rpx;margin:0;padding:0 14rpx;border:1rpx solid #dbe4ef;border-radius:11rpx;background:#fff;color:#64748b;font-size:21rpx;white-space:nowrap}.reconcile-date-clear::after{border:0}.reconcile-query-btn{min-height:78rpx;margin:0;padding:0 18rpx;border:0;border-radius:11rpx;background:#36705f;color:#fff;font-size:23rpx;font-weight:900;display:flex;align-items:center;justify-content:center;gap:9rpx;box-shadow:0 3rpx 10rpx rgba(63,125,109,.22)}.reconcile-query-btn[disabled]{opacity:.55}.reconcile-query-hint{grid-column:1/-1;margin-top:0;padding:10rpx 14rpx;border-radius:9rpx;background:#f6f9fb;color:#64748b;font-size:19rpx;line-height:1.4}.reconcile-candidate-section{overflow:hidden;border:1rpx solid #dbe4ef;border-radius:13rpx;background:#fff}.reconcile-candidate-head{padding:16rpx 17rpx;border-bottom:1rpx solid #e2e8f0;display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.reconcile-candidate-head>view{min-width:0;display:grid;gap:4rpx}.reconcile-candidate-head>view text:first-child{font-size:24rpx;font-weight:900;color:#0f172a}.reconcile-candidate-head>view text:last-child{font-size:19rpx;color:#64748b;line-height:1.4}.reconcile-candidate-head>text{flex:0 0 auto;font-size:19rpx;font-weight:800;color:#2f6b5c;font-variant-numeric:tabular-nums}.reconcile-candidate-section>.state-card{margin:14rpx}.reconcile-candidate-section>.state-card.empty{border-style:dashed;border-color:#dfe7f1;background:#fcfdff;color:#7b8798}.reconcile-candidate-grid{display:grid;gap:12rpx;padding:14rpx}.reconcile-candidate-card{width:100%;margin:0;padding:16rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;box-shadow:0 2rpx 7rpx rgba(31,55,83,.045);text-align:left;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10rpx 14rpx}.reconcile-candidate-name{min-width:0;display:grid;gap:4rpx}.reconcile-candidate-name text:first-child{overflow:hidden;font-size:25rpx;font-weight:900;text-overflow:ellipsis;white-space:nowrap}.reconcile-candidate-name text:last-child,.reconcile-candidate-meta text{font-size:19rpx;color:#64748b}.reconcile-candidate-meta{display:grid;justify-items:end;gap:3rpx}.reconcile-candidate-meta text:first-child{color:#15803d;font-weight:800;font-variant-numeric:tabular-nums}.reconcile-candidate-meta text:last-child{color:#b45309;font-variant-numeric:tabular-nums}.reconcile-candidate-amount{grid-column:1/-1;padding-top:10rpx;border-top:1rpx solid #edf2f7;display:flex;align-items:flex-end;justify-content:space-between;gap:12rpx}.reconcile-candidate-amount text:first-child{font-size:18rpx;color:#7b8798}.reconcile-candidate-amount text:last-child{font-size:28rpx;font-weight:900;color:#0f172a;font-variant-numeric:tabular-nums}.reconcile-candidate-action{grid-column:1/-1;display:flex;align-items:center;justify-content:flex-end;gap:4rpx;color:#3f7d6d;font-size:21rpx;font-weight:900}.reconcile-pagination{padding:13rpx 14rpx;border-top:1rpx solid #e2e8f0;background:#f8fafc;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10rpx}.reconcile-pagination>text{color:#64748b;font-size:19rpx;line-height:1.4;font-variant-numeric:tabular-nums}.reconcile-pagination>view{display:flex;gap:8rpx}.reconcile-pagination button{height:52rpx;min-height:52rpx;margin:0;padding:0 14rpx;border:1rpx solid #cbd5e1;border-radius:9rpx;background:#fff;color:#1f2d3d;font-size:20rpx;font-weight:700}.reconcile-pagination button::after{border:0}.reconcile-pagination button[disabled]{opacity:.45}.reconcile-status-results{display:grid;gap:12rpx}.reconcile-detail-popup{height:84vh;padding:24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom));border-radius:24rpx 24rpx 0 0;background:#f4f7fb;box-sizing:border-box;display:flex;flex-direction:column}.reconcile-detail-scroll{flex:1;min-height:0;padding:18rpx 0}.reconcile-step-tip{margin-bottom:14rpx;padding:13rpx 15rpx;border-radius:11rpx;background:#eaf2ff;color:#475569;font-size:21rpx}.reconcile-ledger-card{width:100%;margin:0 0 12rpx;padding:15rpx;border:1rpx solid #dbe4ef;border-radius:13rpx;background:#fff;text-align:left;display:flex;align-items:flex-start;gap:12rpx}.reconcile-ledger-card.selected{border-color:#60a5fa;background:#eff6ff}.reconcile-ledger-card.blocked{opacity:.78;background:#f8fafc}.reconcile-ledger-check{flex:0 0 38rpx;padding-top:2rpx}.reconcile-ledger-main{min-width:0;flex:1;display:grid;gap:7rpx}.reconcile-ledger-main>view{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.reconcile-ledger-main>view text:first-child{font-size:24rpx;font-weight:900;color:#0f172a}.reconcile-ledger-main>view text:last-child{flex:0 0 auto;padding:4rpx 9rpx;border-radius:999rpx;font-size:18rpx}.reconcile-ledger-main>view text.eligible{background:#dcfce7;color:#15803d}.reconcile-ledger-main>view text.blocked{background:#fef3c7;color:#b45309}.reconcile-ledger-main>text{font-size:20rpx;color:#64748b;line-height:1.5}.reconcile-ledger-main>.reconcile-block-reason{color:#b45309}.reconcile-detail-actions{padding-top:16rpx;border-top:1rpx solid #dbe4ef;display:grid;gap:12rpx}.reconcile-detail-actions>text{font-size:21rpx;color:#64748b}.reconcile-detail-actions>view{display:flex;gap:12rpx}.reconcile-detail-actions button{flex:1;min-height:70rpx;margin:0;border:1rpx solid #3f7d6d;border-radius:12rpx;background:#fff;color:#3f7d6d;font-size:24rpx;font-weight:900}.reconcile-detail-actions button:last-child{background:#3f7d6d;color:#fff}.reconcile-detail-actions button[disabled]{opacity:.45}
.reconcile-mold-group{overflow:hidden;margin-bottom:12rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff}.reconcile-mold-head{padding:15rpx;display:grid;gap:12rpx}.reconcile-mold-toggle{width:100%;margin:0;padding:0;border:0;background:transparent;text-align:left;display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start;gap:12rpx}.reconcile-mold-copy{min-width:0;display:grid;gap:6rpx}.reconcile-mold-copy>view{display:flex;align-items:center;flex-wrap:wrap;gap:8rpx}.reconcile-mold-copy>view text:first-child{font-size:27rpx;font-weight:900;color:#0f172a}.reconcile-mold-copy>view text.reconcile-mold-type{padding:3rpx 9rpx;border:1rpx solid #bfdbfe;border-radius:999rpx;background:#eff6ff;color:#1d4ed8;font-size:18rpx}.reconcile-mold-copy>text{font-size:20rpx;color:#64748b;line-height:1.45}.reconcile-mold-amount{grid-column:2;display:flex;align-items:flex-end;justify-content:space-between;gap:12rpx}.reconcile-mold-amount text:first-child{font-size:19rpx;color:#64748b}.reconcile-mold-amount text:last-child{font-size:23rpx;font-weight:900;color:#0f172a;text-align:right}.reconcile-mold-select{justify-self:end;width:auto;min-height:54rpx;margin:0;padding:0 15rpx;border:1rpx solid #b8d7cd;border-radius:10rpx;background:#f3faf7;color:#2f6f5f;font-size:21rpx;font-weight:900;display:flex;align-items:center;gap:7rpx;box-sizing:border-box}.reconcile-mold-select-active{background:#e2f2ec}.reconcile-mold-select.disabled{opacity:.45;pointer-events:none}.reconcile-mold-body{padding:14rpx 14rpx 2rpx;border-top:1rpx solid #e2e8f0;background:#f8fafc}.reconcile-mold-body .reconcile-ledger-card{border-radius:11rpx}
.reconcile-detail-toolbar{display:flex;align-items:center;justify-content:flex-end;gap:10rpx;margin-bottom:14rpx}.reconcile-detail-toolbar button{width:auto;min-height:56rpx;margin:0;padding:0 14rpx;border:1rpx solid #d6e1ee;border-radius:10rpx;background:#fff;color:#475569;font-size:20rpx;display:flex;align-items:center;gap:7rpx}.reconcile-detail-toolbar button:last-child{border-color:#b8d7cd;background:#f3faf7;color:#2f6f5f}.reconcile-detail-toolbar button[disabled]{opacity:.45}
.reconcile-preview-popup{height:90vh;padding:24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom));border-radius:24rpx 24rpx 0 0;background:#f4f7fb;box-sizing:border-box;display:flex;flex-direction:column}.popup-head .reconcile-preview-head-actions{display:flex;align-items:center;gap:8rpx}.reconcile-preview-head-actions button:first-child{width:auto;min-width:58rpx;padding:0 13rpx;gap:7rpx}.reconcile-preview-head-actions button:first-child text{font-size:20rpx;color:#475569}.reconcile-preview-scroll{flex:1;min-height:0;padding:18rpx 0}.reconcile-preview-result,.reconcile-preview-section{margin-bottom:14rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff}.reconcile-preview-result-head{padding:16rpx 18rpx;border-bottom:1rpx solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:12rpx}.reconcile-preview-result-head text:first-child{font-size:26rpx;font-weight:900;color:#0f172a}.reconcile-preview-result-head text:last-child{padding:5rpx 11rpx;border-radius:999rpx;background:#e8f5ef;color:#2f6f5f;font-size:19rpx;font-weight:800}.reconcile-preview-summary-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rpx;background:#e7edf4}.reconcile-preview-summary-grid>view{min-width:0;padding:14rpx 16rpx;background:#fff;display:grid;gap:5rpx}.reconcile-preview-summary-grid text:first-child{font-size:19rpx;color:#94a3b8}.reconcile-preview-summary-grid text:last-child{font-size:23rpx;font-weight:800;color:#1e293b;word-break:break-all}.reconcile-preview-section{padding:16rpx;display:grid;gap:12rpx}.reconcile-preview-section-head{display:flex;align-items:center;justify-content:space-between;gap:12rpx}.reconcile-preview-section-head text:first-child{font-size:25rpx;font-weight:900;color:#0f172a}.reconcile-preview-section-head text:last-child{font-size:20rpx;color:#64748b}.reconcile-preview-row{padding:14rpx;border:1rpx solid #e2e8f0;border-radius:11rpx;background:#f8fafc;display:grid;gap:7rpx}.reconcile-preview-row-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.reconcile-preview-row-head text:first-child{min-width:0;font-size:23rpx;font-weight:900;color:#0f172a;word-break:break-all}.reconcile-preview-row-head text:last-child{flex:0 0 auto;font-size:22rpx;font-weight:900;color:#0f172a}.reconcile-preview-row>text{font-size:20rpx;color:#64748b;line-height:1.45}.reconcile-preview-adjustment{padding-top:8rpx;border-top:1rpx solid #e2e8f0;display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.reconcile-preview-adjustment text:first-child{font-size:19rpx;color:#b45309}.reconcile-preview-adjustment text:last-child{font-size:20rpx;font-weight:800;color:#b45309;text-align:right}.reconcile-preview-chain-entry{justify-self:end;width:auto;min-height:50rpx;margin:0;padding:0 13rpx;border:1rpx solid #bfdbfe;border-radius:9rpx;background:#eff6ff;color:#1d4ed8;font-size:20rpx;font-weight:800}.reconcile-preview-unassigned{margin-bottom:14rpx;padding:15rpx;border:1rpx solid #f5c96d;border-radius:12rpx;background:#fffbeb;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5rpx 12rpx}.reconcile-preview-unassigned text:first-child,.reconcile-preview-unassigned text:nth-child(2){font-size:22rpx;font-weight:900;color:#92400e}.reconcile-preview-unassigned text:nth-child(2){text-align:right}.reconcile-preview-unassigned text:last-child{grid-column:1/-1;font-size:19rpx;color:#b45309}.reconcile-preview-step{padding:13rpx;border:1rpx solid #e2e8f0;border-radius:10rpx;background:#f8fafc;display:grid;gap:7rpx}.reconcile-preview-step>view{display:flex;align-items:center;justify-content:space-between;gap:12rpx}.reconcile-preview-step>view>text:first-child{font-size:22rpx;font-weight:900;color:#0f172a}.reconcile-preview-step>text{font-size:20rpx;color:#64748b}.reconcile-preview-actions{padding-top:16rpx;border-top:1rpx solid #dbe4ef;display:flex;gap:12rpx}.reconcile-preview-actions button{flex:1;min-height:70rpx;margin:0;border:1rpx solid #3f7d6d;border-radius:12rpx;background:#fff;color:#3f7d6d;font-size:23rpx;font-weight:900}.reconcile-preview-actions button:last-child{background:#3f7d6d;color:#fff}.reconcile-preview-actions button[disabled]{opacity:.45}
.reconcile-workflow-preview-actions{display:grid;grid-template-columns:minmax(0,.75fr) minmax(0,1fr) minmax(0,1fr)}.reconcile-workflow-preview-actions .reconcile-workflow-reject{border-color:#ef4444;background:#fff;color:#dc2626}.reconcile-chain-popup{height:76vh;padding:24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom));border-radius:24rpx 24rpx 0 0;background:#f4f7fb;box-sizing:border-box;display:flex;flex-direction:column}.reconcile-chain-scroll{flex:1;min-height:0;padding:18rpx 0}.reconcile-chain-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9rpx;margin-bottom:12rpx}.reconcile-chain-summary>view{padding:12rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;display:grid;gap:5rpx}.reconcile-chain-summary>view:last-child{grid-column:1/-1}.reconcile-chain-summary text:first-child{font-size:18rpx;color:#64748b}.reconcile-chain-summary text:last-child{font-size:21rpx;font-weight:900;color:#0f172a;word-break:break-all}.reconcile-chain-overview{margin-bottom:12rpx;padding:13rpx;border:1rpx solid #cfe0da;border-radius:10rpx;background:#f1f7f5;display:grid;gap:5rpx}.reconcile-chain-overview text:first-child{font-size:22rpx;font-weight:900;color:#0f172a}.reconcile-chain-overview text:nth-child(2){font-size:19rpx;color:#2f6f5f}.reconcile-chain-overview text:last-child{font-size:18rpx;color:#64748b}.reconcile-chain-list{display:grid;gap:12rpx}.reconcile-chain-node{padding:15rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:flex;align-items:flex-start;gap:13rpx}.reconcile-chain-index{flex:0 0 44rpx;width:44rpx;height:44rpx;border-radius:50%;background:#dbeafe;color:#1d4ed8;font-size:20rpx;font-weight:900;display:flex;align-items:center;justify-content:center}.reconcile-chain-node>view:last-child{min-width:0;flex:1;display:grid;gap:6rpx}.reconcile-chain-node-head{display:flex;align-items:center;justify-content:space-between;gap:10rpx}.reconcile-chain-node-head text:first-child{font-size:23rpx;font-weight:900;color:#0f172a}.reconcile-chain-node-head text:last-child{font-size:17rpx;color:#047857}.reconcile-chain-document-no{font-size:20rpx;font-weight:800;color:#334155;word-break:break-all}.reconcile-chain-node>view:last-child>text.reconcile-chain-node-meta{font-size:19rpx;color:#64748b;line-height:1.45}.reconcile-chain-node-note{padding:7rpx;border-radius:7rpx;background:#fff7ed;color:#b45309!important}
.reconcile-chain-node.tone-deduction .reconcile-chain-index{background:#fff8eb;color:#9a4c08}.reconcile-chain-node.tone-exception .reconcile-chain-index{background:#f7f2ff;color:#6d28d9}
.reconcile-conversation-card{margin:0 auto 18rpx;padding:18rpx;border:1rpx solid #bfdbfe;border-radius:16rpx;background:#f8fbff;display:grid;gap:15rpx}.reconcile-conversation-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.reconcile-conversation-head>view{min-width:0;display:grid;gap:5rpx}.reconcile-conversation-head>view text:first-child{font-size:27rpx;font-weight:900;color:#1e3a8a}.reconcile-conversation-head>view text:last-child{font-size:20rpx;color:#64748b}.reconcile-conversation-head>button{flex:0 0 58rpx;width:58rpx;height:58rpx;margin:0;padding:0;border:1rpx solid #d6e1ee;border-radius:11rpx;background:#fff;display:flex;align-items:center;justify-content:center}.reconcile-conversation-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx}.reconcile-conversation-summary>view{min-width:0;padding:12rpx;border:1rpx solid #e2e8f0;border-radius:10rpx;background:#fff;display:grid;gap:4rpx}.reconcile-conversation-summary text:first-child{font-size:18rpx;color:#94a3b8}.reconcile-conversation-summary text:last-child{font-size:22rpx;font-weight:800;color:#334155;word-break:break-all}.reconcile-conversation-open{width:100%;min-height:64rpx;margin:0;padding:0 15rpx;border:1rpx solid #bfdbfe;border-radius:11rpx;background:#eff6ff;color:#1d4ed8;font-size:22rpx;font-weight:900;display:flex;align-items:center;justify-content:space-between}
.reconcile-conversation-flow{width:100%;padding:4rpx 0}.reconcile-conversation-flow-steps{min-width:720rpx;display:grid;grid-template-columns:repeat(5,minmax(130rpx,1fr));align-items:start}.reconcile-conversation-flow-step{position:relative;display:grid;justify-items:center;gap:6rpx;color:#64748b;font-size:19rpx;text-align:center}.reconcile-conversation-flow-step:before{content:"";position:absolute;top:11rpx;left:-50%;right:50%;height:2rpx;background:#bfdbfe}.reconcile-conversation-flow-step:first-child:before{display:none}.reconcile-conversation-flow-dot{width:22rpx;height:22rpx;border:4rpx solid #93c5fd;border-radius:50%;background:#fff;box-sizing:border-box;z-index:1}.reconcile-conversation-flow-step.done .reconcile-conversation-flow-dot{border-color:#2563eb;background:#dbeafe}.reconcile-conversation-flow-step text:nth-child(2){color:#0f172a;font-weight:800}.reconcile-conversation-flow-step text:nth-child(3){color:#64748b}
.reconcile-approval-section>.reconcile-preview-section-head>view{display:grid;gap:3rpx}.reconcile-approval-section>.reconcile-preview-section-head>view>text:first-child{font-size:25rpx;font-weight:900;color:#0f172a}.reconcile-approval-section>.reconcile-preview-section-head>view>text:last-child{font-size:19rpx;font-weight:400;color:#64748b}.reconcile-approval-group-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx}.reconcile-approval-group-head>view{min-width:0;display:flex;align-items:center;flex-wrap:wrap;gap:8rpx}.reconcile-approval-group-head>view>text:first-child{font-size:23rpx;font-weight:900;color:#0f172a}.reconcile-approval-group-head>text{flex:0 0 auto;font-size:19rpx;color:#64748b}.reconcile-approval-people{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9rpx}.reconcile-approval-people.single{grid-template-columns:minmax(0,1fr)}.reconcile-approval-person{min-width:0;padding:10rpx;border:1rpx solid #e2e8f0;border-radius:10rpx;background:#fff;display:flex;align-items:center;gap:9rpx}.reconcile-approval-person>text{flex:0 0 42rpx;width:42rpx;height:42rpx;border-radius:50%;background:#e8f5ef;color:#2f6f5f;font-size:19rpx;font-weight:900;display:flex;align-items:center;justify-content:center}.reconcile-approval-person>view{min-width:0;display:grid;gap:3rpx}.reconcile-approval-person>view>text:first-child{overflow:hidden;font-size:21rpx;font-weight:900;color:#0f172a;text-overflow:ellipsis;white-space:nowrap}.reconcile-approval-person>view>text:last-child{overflow:hidden;font-size:18rpx;color:#64748b;text-overflow:ellipsis;white-space:nowrap}
.new-chat-home{gap:22rpx;max-width:960rpx;margin:28rpx auto 0}.new-chat-greeting{display:grid;gap:20rpx}.new-chat-title{display:block;color:#0f172a;font-size:42rpx;line-height:1.25;font-weight:900;text-align:center;word-break:break-word}.new-chat-disclaimer{display:block;margin-top:-12rpx;color:#94a3b8;font-size:20rpx;text-align:center}.prompt-panel{display:grid;gap:18rpx}.prompt-group{display:grid;grid-template-columns:150rpx minmax(0,1fr);align-items:flex-start;gap:16rpx;padding-bottom:18rpx;border-bottom:1rpx solid #e2e8f0}.prompt-group:last-child{padding-bottom:0;border-bottom:0}.prompt-group-title{color:#475569;font-size:22rpx;line-height:58rpx;font-weight:800}.prompt-group-title::before{content:'';display:inline-block;width:8rpx;height:8rpx;margin-right:10rpx;border-radius:50%;background:#3b82f6;vertical-align:middle}.prompt-chip-row{min-width:0;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:10rpx}.prompt-chip{width:auto;min-width:0;min-height:58rpx;margin:0;padding:0 18rpx;border:1rpx solid #dbe4ef;border-radius:999rpx;background:#f8fafc;color:#0f172a;font-size:22rpx;line-height:1.3;text-align:center;white-space:normal;word-break:break-word;display:flex;align-items:center;justify-content:center}.prompt-chip:active{border-color:#bfdbfe;background:#eff6ff}.new-chat-home .composer-card{min-height:232rpx;padding:22rpx 86rpx 22rpx 24rpx;box-shadow:0 14rpx 30rpx rgba(15,23,42,.06)}
.reconcile-preview-dispute-summary{margin:14rpx;padding:14rpx;border:2rpx solid #ef4444;border-radius:11rpx;background:#fff1f2;display:grid;gap:8rpx}.reconcile-preview-dispute-summary>view:first-child{display:flex;align-items:center;justify-content:space-between;gap:10rpx}.reconcile-preview-dispute-summary>view:first-child text:first-child{font-size:23rpx;font-weight:900;color:#991b1b}.reconcile-preview-dispute-summary>view:first-child text:last-child{padding:4rpx 9rpx;border-radius:999rpx;background:#fee2e2;color:#b91c1c;font-size:18rpx;font-weight:900}.reconcile-preview-dispute-summary>view:nth-child(2){padding:10rpx;border-radius:8rpx;background:#fff;display:flex;align-items:center;justify-content:center;gap:9rpx;color:#b91c1c;font-size:20rpx;font-weight:900}.reconcile-preview-dispute-summary>text{color:#7f1d1d;font-size:19rpx;line-height:1.45}.reconcile-preview-row--disputed{border:2rpx solid #ef4444;background:#fff1f2}.reconcile-preview-row-dispute{padding:11rpx;border:1rpx solid #fecaca;border-radius:8rpx;background:#fff;display:grid;gap:5rpx}.reconcile-preview-row-dispute>view{display:flex;align-items:center;justify-content:space-between;gap:9rpx}.reconcile-preview-row-dispute>view text:first-child{color:#991b1b;font-size:20rpx;font-weight:900}.reconcile-preview-row-dispute>view text:last-child{color:#b91c1c;font-size:18rpx;font-weight:800}.reconcile-preview-row-dispute>text{color:#7f1d1d;font-size:19rpx;line-height:1.45}.reconcile-chain-summary--disputed{padding:10rpx;border:2rpx solid #ef4444;border-radius:11rpx;background:#fff1f2}.reconcile-chain-summary--disputed>view:nth-child(n+3) text:last-child{color:#b91c1c}
.reconcile-dispute-review-note{padding:12rpx;border:2rpx solid #f59e0b;border-radius:10rpx;background:#fffbeb;display:grid;gap:5rpx}.reconcile-dispute-review-note text:first-child{color:#92400e;font-size:21rpx;font-weight:900}.reconcile-dispute-review-note text:nth-child(2){color:#b91c1c;font-size:22rpx;font-weight:900}.reconcile-dispute-review-note text:last-child{color:#78350f;font-size:19rpx;line-height:1.45}
.outsource-pricing-wrap{margin-bottom:18rpx;padding:16rpx;border:1rpx solid #fed7aa;border-radius:14rpx;background:#fff7ed;display:grid;gap:14rpx}
.chat-head .icon-btn {
  flex: 0 0 58rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  box-sizing: border-box;
  overflow: visible;
}
.chat-head .agent-notification-bell {
  margin-left: 0;
}
.chat-title-wrap {
  min-width: 0;
}
.chat-head .icon-btn::after {
  border: 0;
}
.chat-head .icon-btn .uni-icons {
  display: block;
  line-height: 1;
}
.page .agent-notification-bell { margin-left: 0; }
.content-inner { padding: 18rpx 20rpx calc(120rpx + env(safe-area-inset-bottom)); }
.todo-page { max-width: 1020rpx; margin: 0 auto; display: grid; gap: 18rpx; }
.page-title-row { margin-bottom: 0; }
.view-title { font-size: 38rpx; letter-spacing: 0; }
.manager-summary-scroll { width: 100%; white-space: nowrap; }
.manager-summary-grid { min-width: max-content; padding-bottom: 2rpx; display: flex; gap: 12rpx; }
.manager-summary-card { position: relative; width: 230rpx; min-height: 116rpx; padding: 16rpx 18rpx; border: 1rpx solid #d6e1ee; border-radius: 10rpx; background: #fff; display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto auto; gap: 5rpx 12rpx; box-sizing: border-box; }
.manager-summary-card text:first-child { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.manager-summary-card text:nth-child(2) { grid-column: 1; color: #64748b; font-size: 19rpx; line-height: 1.35; white-space: normal; }
.manager-summary-card text:last-child { grid-column: 2; grid-row: 1 / span 2; align-self: center; color: #1d4ed8; font-size: 38rpx; font-weight: 900; }
.manager-summary-card.tone-warning text:last-child { color: #b7791f; }
.manager-summary-card.tone-danger text:last-child { color: #d14343; }
.manager-summary-card.tone-teal text:last-child { color: #176b4d; }
.manager-summary-card.tone-success text:last-child { color: #25845c; }
.manager-workbench-panel { padding: 0; border-color: #ccd9e8; border-radius: 12rpx; box-shadow: 0 8rpx 22rpx rgba(15, 23, 42, .035); }
.manager-workbench-panel .panel-head { min-height: 102rpx; padding: 18rpx 20rpx; }
.manager-workbench-panel .state-card, .manager-workbench-panel .manager-workbench-empty, .manager-workbench-panel .manager-workbench-groups { margin-right: 20rpx; margin-bottom: 20rpx; margin-left: 20rpx; }
.manager-workbench-empty { min-height: 104rpx; padding: 18rpx 20rpx; border: 1rpx dashed #a8c2de; border-radius: 10rpx; background: #f7fbff; display: grid; gap: 6rpx; }
.manager-workbench-empty text { color: #64748b; font-size: 20rpx; line-height: 1.5; }
.manager-workbench-empty text:first-child { color: #334155; font-size: 23rpx; font-weight: 800; }
.manager-workbench-groups { display: grid; gap: 12rpx; }
.manager-workbench-group { overflow: hidden; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; }
.manager-workbench-group-head { width: 100%; min-height: 74rpx; margin: 0; padding: 14rpx; border: 0; background: #f8fafc; display: flex; align-items: center; gap: 10rpx; text-align: left; }
.manager-workbench-group-copy { min-width: 0; flex: 1; display: grid; gap: 3rpx; }
.manager-workbench-group-copy text:first-child { overflow: hidden; color: #0f172a; font-size: 23rpx; font-weight: 900; text-overflow: ellipsis; white-space: nowrap; }
.manager-workbench-group-copy text:last-child { color: #64748b; font-size: 19rpx; }
.manager-workbench-row-list { padding: 10rpx; display: grid; gap: 8rpx; }
.manager-workbench-row { width: 100%; min-height: 66rpx; margin: 0; padding: 12rpx; border: 1rpx solid #e2e8f0; border-radius: 9rpx; background: #fff; display: flex; align-items: center; gap: 10rpx; text-align: left; }
.manager-workbench-row-copy { min-width: 0; flex: 1; display: grid; gap: 3rpx; }
.manager-workbench-row-copy text:first-child { overflow: hidden; color: #334155; font-size: 21rpx; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
.manager-workbench-row-copy text:last-child { overflow: hidden; color: #64748b; font-size: 18rpx; text-overflow: ellipsis; white-space: nowrap; }
.web-todo-panel, .reconcile-launch-panel, .archive-panel { padding: 0; border-color: #ccd9e8; border-radius: 12rpx; box-shadow: 0 8rpx 22rpx rgba(15, 23, 42, .035); }
.web-todo-panel .panel-head, .reconcile-launch-panel .panel-head { min-height: 102rpx; padding: 18rpx 20rpx; }
.web-todo-panel .state-card, .web-todo-panel .web-empty-state, .web-todo-panel .role-task-stats, .web-todo-panel .card-list, .web-todo-panel .role-task-groups, .reconcile-launch-panel .state-card, .reconcile-launch-panel .reconcile-filter-grid, .reconcile-launch-panel .reconcile-candidate-section, .reconcile-launch-panel .reconcile-status-results { margin-right: 20rpx; margin-left: 20rpx; }
.web-todo-panel .card-list, .web-todo-panel .role-task-groups, .reconcile-launch-panel .reconcile-filter-grid, .reconcile-launch-panel .reconcile-candidate-section, .reconcile-launch-panel .reconcile-status-results { margin-bottom: 20rpx; }
.web-empty-state { min-height: 104rpx; border-color: #a8c2de; border-radius: 10rpx; background: #f7fbff; }
.role-task-stats { margin-bottom: 0; }
.role-task-stats .role-task-stat { border: 1rpx solid #e1eaf4; border-radius: 9rpx; background: #fbfdff; }
.business-card { border-radius: 10rpx; box-shadow: none; }
.state-card { border-radius: 10rpx; }
.manager-dashboard-toolbar { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10rpx; }
.manager-toolbar-picker, .manager-toolbar-date { min-height: 62rpx; padding: 0 14rpx; border: 1rpx solid #cbd8e7; border-radius: 9rpx; background: #fff; color: #334155; display: flex; align-items: center; gap: 7rpx; box-sizing: border-box; }
.manager-toolbar-picker-label, .manager-toolbar-date text { min-width: 0; overflow: hidden; font-size: 20rpx; text-overflow: ellipsis; white-space: nowrap; }
.manager-toolbar-caret { margin-left: auto; }
.manager-toolbar-refresh { grid-column: 1 / -1; width: 100%; min-height: 62rpx; margin: 0; padding: 0 16rpx; border: 1rpx solid #cbd8e7; border-radius: 9rpx; background: #fff; color: #334155; font-size: 21rpx; display: flex; align-items: center; justify-content: center; gap: 8rpx; }
.manager-toolbar-refresh[disabled] { opacity: .55; }
.manager-workbench-search-row { margin: 0 20rpx 12rpx; display: grid; grid-template-columns: minmax(0, 1fr) 170rpx; gap: 10rpx; }
.manager-workbench-search { min-width: 0; min-height: 66rpx; padding: 0 13rpx; border: 1rpx solid #8db0db; border-radius: 9rpx; background: #fff; display: flex; align-items: center; gap: 8rpx; box-sizing: border-box; }
.manager-workbench-search-input { min-width: 0; flex: 1; font-size: 21rpx; }
.manager-workbench-clear { flex: 0 0 32rpx; width: 32rpx; height: 32rpx; min-height: 32rpx; margin: 0; padding: 0; border: 0; background: transparent; display: flex; align-items: center; justify-content: center; }
.manager-workbench-status-picker { min-height: 66rpx; padding: 0 11rpx; border: 1rpx solid #d6e1ee; border-radius: 9rpx; background: #fff; display: flex; align-items: center; gap: 5rpx; box-sizing: border-box; }
.manager-workbench-status-label, .manager-workbench-status-value { min-width: 0; overflow: hidden; color: #334155; font-size: 18rpx; text-overflow: ellipsis; white-space: nowrap; }
.manager-workbench-status-label { color: #64748b; }
.manager-workbench-status-caret { margin-left: auto; }
.manager-workbench-category-scroll { width: auto; margin: 0 20rpx 14rpx; white-space: nowrap; }
.manager-workbench-category-row { display: inline-flex; gap: 8rpx; }
.manager-workbench-category { width: auto; min-height: 50rpx; margin: 0; padding: 0 12rpx; border: 1rpx solid #d6e1ee; border-radius: 999rpx; background: #fff; color: #475569; font-size: 19rpx; display: inline-flex; align-items: center; gap: 6rpx; }
.manager-workbench-category-count { min-width: 26rpx; padding: 1rpx 5rpx; border-radius: 999rpx; background: #f1f5f9; color: #64748b; text-align: center; }
.manager-workbench-category.active { border-color: #7ca8db; background: #eef5ff; color: #1d4ed8; }
.manager-workbench-category.active .manager-workbench-category-count { background: #dbeafe; color: #1d4ed8; }
.approval-history-panel-mobile { padding: 0; border-color: #cbd8e7; border-radius: 12rpx; box-shadow: 0 8rpx 22rpx rgba(15, 23, 42, .04); }
.approval-history-panel-mobile .panel-head { min-height: 102rpx; padding: 18rpx 20rpx; border-bottom: 1rpx solid #edf2f7; background: #f8fafc; }
.approval-history-panel-mobile .state-card, .approval-history-panel-mobile .web-empty-state, .approval-history-list-mobile, .approval-history-search { margin-right: 20rpx; margin-left: 20rpx; }
.approval-history-panel-mobile .state-card, .approval-history-panel-mobile .web-empty-state, .approval-history-list-mobile { margin-bottom: 20rpx; }
.approval-history-panel-mobile .panel-title-with-icon { min-width: 0; display: flex; align-items: center; gap: 10rpx; }
.approval-history-panel-mobile .panel-title-copy { min-width: 0; display: grid; gap: 3rpx; }
.approval-history-panel-mobile .panel-title-icon { flex: 0 0 40rpx; width: 40rpx; height: 40rpx; border: 1rpx solid #d6e1ee; border-radius: 8rpx; display: flex; align-items: center; justify-content: center; box-sizing: border-box; }
.approval-history-panel-mobile .panel-title-icon.history { border-color: #bfdbfe; background: #eff6ff; color: #2563eb; }
.approval-history-search { min-width: 0; min-height: 62rpx; margin-top: 14rpx; margin-bottom: 12rpx; padding: 0 12rpx; border: 1rpx solid #d6e1ee; border-radius: 9rpx; background: #fff; display: flex; align-items: center; gap: 8rpx; box-sizing: border-box; }
.approval-history-search:focus-within { border-color: #8db0db; box-shadow: 0 0 0 4rpx rgba(37, 99, 235, .08); }
.approval-history-search-input { min-width: 0; flex: 1; color: #334155; font-size: 20rpx; }
.approval-history-search-clear { flex: 0 0 32rpx; width: 32rpx; height: 32rpx; min-height: 32rpx; margin: 0; padding: 0; border: 0; background: transparent; display: flex; align-items: center; justify-content: center; }
.approval-history-list-mobile { display: grid; gap: 10rpx; }
.approval-history-card-mobile { position: relative; min-width: 0; padding: 16rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; display: grid; gap: 8rpx; box-shadow: 0 3rpx 10rpx rgba(15, 23, 42, .025); }
.approval-history-card-mobile::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 5rpx; border-radius: 10rpx 0 0 10rpx; background: #93c5fd; }
.approval-history-card-head { min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 10rpx; }
.approval-history-card-badges { min-width: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 7rpx; }
.approval-history-action, .approval-history-type { min-height: 34rpx; padding: 3rpx 8rpx; border: 1rpx solid #bfdbfe; border-radius: 999rpx; display: inline-flex; align-items: center; gap: 3rpx; color: #1d4ed8; font-size: 18rpx; font-weight: 800; box-sizing: border-box; }
.approval-history-action { background: #eff6ff; }
.approval-history-action.tone-success { border-color: #bbf7d0; background: #f0fdf4; color: #15803d; }
.approval-history-action.tone-danger { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
.approval-history-type { border-color: #e2e8f0; background: #f8fafc; color: #64748b; font-weight: 500; }
.approval-history-time { flex: 0 0 auto; color: #94a3b8; font-size: 17rpx; }
.approval-history-title { min-width: 0; color: #0f172a; font-size: 23rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }
.approval-history-meta, .approval-history-comment { color: #64748b; font-size: 19rpx; line-height: 1.5; word-break: break-word; }
.approval-history-comment { padding: 8rpx 10rpx; border-radius: 7rpx; background: #f8fafc; }
.approval-history-comment.muted { color: #94a3b8; background: #fbfdff; }

/* Mobile-first visual hierarchy for the purchase manager workbench. */
.page { background: #f5f7fb; }
.content-inner { padding: 16rpx 20rpx calc(128rpx + env(safe-area-inset-bottom)); }
.todo-page { gap: 14rpx; }
.page-title-row { padding: 4rpx 2rpx 2rpx; }
.view-title { color: #10243e; font-size: 34rpx; line-height: 1.25; }

.manager-dashboard-toolbar { grid-template-columns: minmax(0, 1fr); gap: 8rpx; }
.manager-toolbar-picker { min-height: 70rpx; padding: 0 16rpx; border-color: #d7e0eb; border-radius: 12rpx; background: #fff; }
.manager-toolbar-picker-label { font-size: 21rpx; }
.manager-toolbar-refresh { min-height: 68rpx; border: 0; border-radius: 12rpx; background: #e9f2ff; color: #1d4ed8; font-weight: 800; }
.manager-date-range {
  grid-column: 1 / -1;
  min-height: 84rpx;
  padding: 10rpx 12rpx;
  border: 1rpx solid #d7e0eb;
  border-radius: 14rpx;
  background: #fff;
  display: flex;
  align-items: center;
  gap: 8rpx;
  box-sizing: border-box;
  box-shadow: 0 4rpx 12rpx rgba(31, 55, 83, .04);
}
.manager-date-range-icon {
  flex: 0 0 40rpx;
  width: 40rpx;
  height: 40rpx;
  border-radius: 10rpx;
  background: #eef5ff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.manager-date-range picker {
  min-width: 0;
  flex: 1;
}
.manager-date-range-field {
  min-width: 0;
  display: grid;
  gap: 2rpx;
}
.manager-date-range-label {
  color: #94a3b8;
  font-size: 16rpx;
  line-height: 1.2;
}
.manager-date-range-value {
  overflow: hidden;
  color: #10243e;
  font-size: 22rpx;
  line-height: 1.25;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.manager-date-range-value.placeholder {
  color: #94a3b8;
  font-weight: 600;
}
.manager-date-range-sep {
  flex: 0 0 auto;
  color: #94a3b8;
  font-size: 20rpx;
}
.manager-date-range-clear {
  flex: 0 0 40rpx;
  width: 40rpx;
  height: 40rpx;
  min-height: 40rpx;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
}
.manager-date-range-clear::after { border: 0; }

.manager-summary-scroll { overflow: hidden; white-space: normal; }
.manager-summary-grid { min-width: 0; padding-bottom: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; }
.manager-summary-card { width: auto; min-height: 126rpx; padding: 16rpx; border-color: #e0e7f0; border-radius: 14rpx; box-shadow: 0 5rpx 14rpx rgba(31, 55, 83, .055); }
.manager-summary-card text:first-child { font-size: 22rpx; }
.manager-summary-card text:nth-child(2) { font-size: 18rpx; }
.manager-summary-card text:last-child { font-size: 34rpx; }

.manager-workbench-panel, .web-todo-panel, .reconcile-launch-panel, .archive-panel, .approval-history-panel-mobile { border-color: #d8e1ec; border-radius: 16rpx; box-shadow: 0 8rpx 24rpx rgba(31, 55, 83, .045); }
.manager-workbench-panel .panel-head, .web-todo-panel .panel-head, .reconcile-launch-panel .panel-head, .approval-history-panel-mobile .panel-head { min-height: 88rpx; padding: 16rpx 18rpx; }
.panel-title { color: #10243e; font-size: 26rpx; line-height: 1.3; }
.panel-subtitle { color: #718096; font-size: 19rpx; line-height: 1.35; }
.panel-refresh, .small-outline-btn { min-height: 54rpx; height: 54rpx; border-color: #d8e1ec; border-radius: 11rpx; }
.panel-refresh { flex-basis: 54rpx; width: 54rpx; background: #f8fbff; }
.small-outline-btn { padding: 0 14rpx; font-size: 20rpx; }

.manager-workbench-search-row { margin: 0 16rpx 10rpx; grid-template-columns: minmax(0, 1fr); gap: 8rpx; }
.manager-workbench-search, .manager-workbench-status-picker { min-height: 64rpx; border-radius: 11rpx; }
.manager-workbench-search { border-color: #b9cde5; }
.manager-workbench-search-input { font-size: 20rpx; }
.manager-workbench-status-picker { padding: 0 14rpx; background: #f9fbfe; }
.manager-workbench-status-label, .manager-workbench-status-value { font-size: 20rpx; }
.manager-workbench-category-scroll { margin: 0 16rpx 14rpx; }
.manager-workbench-category-row { gap: 7rpx; }
.manager-workbench-category { min-height: 46rpx; padding: 0 11rpx; border-color: #d5dfeb; font-size: 18rpx; }
.manager-workbench-category.active { border-color: #78a8df; background: #eaf3ff; color: #1559b7; }

.manager-workbench-panel .state-card, .manager-workbench-panel .manager-workbench-empty, .manager-workbench-panel .manager-workbench-groups, .web-todo-panel .state-card, .web-todo-panel .web-empty-state, .web-todo-panel .role-task-stats, .web-todo-panel .card-list, .web-todo-panel .role-task-groups, .reconcile-launch-panel .state-card, .reconcile-launch-panel .reconcile-filter-grid, .reconcile-launch-panel .reconcile-candidate-section, .reconcile-launch-panel .reconcile-status-results, .approval-history-panel-mobile .state-card, .approval-history-panel-mobile .web-empty-state, .approval-history-list-mobile, .approval-history-search { margin-right: 16rpx; margin-left: 16rpx; }
.manager-workbench-panel .manager-workbench-empty, .manager-workbench-panel .manager-workbench-groups, .web-todo-panel .card-list, .web-todo-panel .role-task-groups, .reconcile-launch-panel .reconcile-filter-grid, .reconcile-launch-panel .reconcile-candidate-section, .reconcile-launch-panel .reconcile-status-results, .approval-history-list-mobile { margin-bottom: 16rpx; }
.manager-workbench-empty, .web-empty-state { min-height: 96rpx; border-color: #b8cce3; border-radius: 12rpx; background: #f8fbff; }

.manager-workbench-groups { gap: 10rpx; }
.manager-workbench-group { border-color: #dce5ef; border-radius: 12rpx; }
.manager-workbench-group-head { min-height: 70rpx; padding: 13rpx; background: #f8fafc; }
.manager-workbench-group-copy text:first-child { font-size: 22rpx; }
.manager-workbench-row-list { padding: 9rpx; gap: 7rpx; background: #fbfcfe; }
.manager-workbench-row { min-height: 62rpx; padding: 11rpx; border-color: #e3e9f1; border-radius: 10rpx; }
.manager-workbench-row-copy text:first-child { font-size: 20rpx; }
.manager-workbench-row-copy text:last-child { font-size: 18rpx; }
.status-pill { flex: 0 0 auto; max-width: 42%; overflow: hidden; text-overflow: ellipsis; font-size: 18rpx; }

.business-card, .approval-history-card-mobile { border-color: #dfe6ef; border-radius: 12rpx; box-shadow: 0 3rpx 10rpx rgba(31, 55, 83, .035); }
.role-task-stats { gap: 8rpx; }
.role-task-stats .role-task-stat { padding: 11rpx 8rpx; border-color: #e0e7f0; border-radius: 11rpx; background: #fbfdff; }
.approval-history-panel-mobile .panel-head { background: #f8fafc; }
.approval-history-search { min-height: 60rpx; margin-top: 12rpx; margin-bottom: 10rpx; border-color: #d7e0eb; border-radius: 11rpx; }

.reconcile-launch-panel {
  overflow: hidden;
  border-color: #c9ddd6;
}
.reconcile-launch-panel .panel-head {
  align-items: flex-start;
  background: #f3faf7;
  border-bottom: 1rpx solid #dceae4;
}
.reconcile-launch-panel .panel-title-with-icon {
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
}
.reconcile-launch-panel .panel-title-icon {
  flex: 0 0 40rpx;
  width: 40rpx;
  height: 40rpx;
  margin-top: 2rpx;
  border: 1rpx solid #b8d7cd;
  border-radius: 8rpx;
  background: #e8f5ef;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}
.reconcile-launch-panel .panel-title-copy {
  min-width: 0;
  display: grid;
  gap: 4rpx;
}
.reconcile-launch-panel .panel-title {
  color: #1b4d3e;
}
.reconcile-launch-panel .panel-subtitle {
  color: #5f7a72;
  white-space: normal;
}
.reconcile-launch-panel .reconcile-head-actions .small-outline-btn {
  height: auto;
  min-height: 54rpx;
  padding: 0 14rpx;
  border-color: #b8d7cd;
  background: #fff;
  color: #2f6f5f;
}
.reconcile-launch-panel .reconcile-head-actions .small-outline-btn::after {
  border: 0;
}
.reconcile-launch-panel .reconcile-filter-grid {
  margin-top: 0;
  gap: 10rpx;
}
.reconcile-launch-panel .reconcile-filter {
  min-height: 72rpx;
  padding: 10rpx 14rpx;
  border-color: #d5e3dc;
  border-radius: 12rpx;
  background: #f8fbfa;
}
.reconcile-launch-panel .reconcile-filter text:first-child {
  font-size: 17rpx;
  color: #7a8f87;
}
.reconcile-launch-panel .reconcile-filter text:last-child {
  font-size: 22rpx;
  color: #16332b;
}
.reconcile-launch-panel .reconcile-assembly-status-picker {
  grid-column: 1 / -1;
}
.reconcile-launch-panel .reconcile-query-hint {
  margin: 0 16rpx;
  padding: 12rpx 14rpx;
  border: 1rpx solid #dceae4;
  border-radius: 12rpx;
  background: #f3faf7;
  color: #5f7a72;
  font-size: 20rpx;
  line-height: 1.45;
}
.reconcile-launch-panel .reconcile-candidate-section {
  overflow: hidden;
  border: 0;
  border-radius: 14rpx;
  background: #f5faf8;
}
.reconcile-launch-panel .reconcile-candidate-head {
  padding: 14rpx 14rpx 8rpx;
  border-bottom: 0;
  flex-wrap: wrap;
  align-items: flex-start;
}
.reconcile-launch-panel .reconcile-candidate-head > view text:first-child {
  font-size: 23rpx;
  color: #1b4d3e;
}
.reconcile-launch-panel .reconcile-candidate-head > text {
  padding: 4rpx 10rpx;
  border-radius: 999rpx;
  background: #e5f3ec;
  color: #176b4d;
  font-size: 18rpx;
  line-height: 1.4;
  white-space: normal;
}
.reconcile-launch-panel .reconcile-candidate-grid {
  padding: 4rpx 12rpx 12rpx;
  gap: 10rpx;
}
.reconcile-launch-panel .reconcile-candidate-card {
  position: relative;
  overflow: hidden;
  padding: 16rpx 16rpx 0 22rpx;
  border-color: #d5e5df;
  border-radius: 14rpx;
  background: #fff;
  box-shadow: 0 4rpx 12rpx rgba(31, 55, 83, .04);
}
.reconcile-launch-panel .reconcile-candidate-card::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 6rpx;
  background: #2f6f5f;
}
.reconcile-launch-panel .reconcile-candidate-card::after {
  border: 0;
}
.reconcile-launch-panel .reconcile-candidate-name text:first-child {
  font-size: 24rpx;
  color: #16332b;
}
.reconcile-launch-panel .reconcile-candidate-meta text:first-child {
  padding: 3rpx 8rpx;
  border-radius: 999rpx;
  background: #ecf8f1;
  color: #15803d;
  font-size: 18rpx;
}
.reconcile-launch-panel .reconcile-candidate-meta text:nth-child(2) {
  padding: 3rpx 8rpx;
  border-radius: 999rpx;
  background: #fff7ed;
  color: #c2410c;
  font-size: 18rpx;
}
.reconcile-launch-panel .reconcile-candidate-amount {
  padding-top: 12rpx;
  border-top-color: #e7f0eb;
}
.reconcile-launch-panel .reconcile-candidate-amount text:last-child {
  font-size: 30rpx;
  color: #16332b;
}
.reconcile-launch-panel .reconcile-candidate-action {
  margin: 4rpx -16rpx 0 -22rpx;
  padding: 12rpx 16rpx;
  background: #f3faf7;
  color: #2f6f5f;
}
.reconcile-launch-panel .reconcile-pagination {
  margin-top: 0;
  border-top-color: #dceae4;
  background: #eef7f3;
}
.reconcile-launch-panel .reconcile-pagination button {
  border-color: #b8d7cd;
  border-radius: 10rpx;
  color: #2f6f5f;
}
.reconcile-launch-panel .role-task-card {
  border-left-color: #2f6f5f;
}

.reconcile-preview-popup .popup-head {
  align-items: center;
}
.reconcile-preview-popup .popup-head > view:first-child {
  flex: 1;
  min-width: 0;
}
.reconcile-preview-popup .reconcile-preview-head-actions {
  flex: 0 0 auto;
  margin-left: auto;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8rpx;
}
.reconcile-preview-popup .reconcile-preview-head-actions .reconcile-preview-close {
  flex: 0 0 56rpx;
  width: 56rpx;
  min-width: 56rpx;
  height: 56rpx;
  margin: 0;
  padding: 0;
}

.order-page {
  max-width: 1120rpx;
  margin: 0 auto;
}
.order-center-panel {
  border-color: #cbd8e7;
  border-radius: 12rpx;
  box-shadow: 0 8rpx 22rpx rgba(15, 23, 42, .04);
}
.order-center-title-row {
  align-items: flex-start;
  border-bottom: 1rpx solid #edf2f7;
  background: #fbfdff;
}
.order-center-heading {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 5rpx;
}
.order-center-heading .panel-title {
  font-size: 30rpx;
}
.order-center-heading .panel-subtitle {
  max-width: 580rpx;
  line-height: 1.45;
}
.order-center-toolbar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.order-center-picker {
  min-height: 58rpx;
  padding: 0 12rpx;
  border: 1rpx solid #d6e1ee;
  border-radius: 8rpx;
  background: #fff;
  display: flex;
  align-items: center;
  gap: 7rpx;
  box-sizing: border-box;
}
.order-center-picker text {
  color: #334155;
  font-size: 19rpx;
  white-space: nowrap;
}
.order-center-picker text:first-child {
  color: #94a3b8;
}
.order-center-toolbar .icon-refresh {
  flex: 0 0 58rpx;
  border: 1rpx solid #d6e1ee;
  border-radius: 8rpx;
  background: #fff;
}
.order-center-toolbar .icon-refresh.app-refresh-button {
  flex: 0 0 auto;
  width: auto;
}
.order-center-navigation {
  padding: 16rpx 20rpx 4rpx;
  display: grid;
  gap: 13rpx;
}
.order-center-filter {
  min-width: 0;
  display: grid;
  grid-template-columns: 112rpx minmax(0, 1fr);
  align-items: center;
  gap: 10rpx;
}
.order-center-filter>text {
  color: #64748b;
  font-size: 20rpx;
  font-weight: 800;
}
.order-center-filter scroll-view {
  min-width: 0;
  white-space: nowrap;
}
.order-center-filter .filter-row {
  display: inline-flex;
  flex-wrap: nowrap;
  gap: 7rpx;
}
.order-center-filter .filter-chip {
  min-height: 50rpx;
  height: 50rpx;
  padding: 0 14rpx;
  border-radius: 8rpx;
  font-size: 20rpx;
}
.order-center-filter .filter-chip.active {
  border-color: #86a9d4;
  background: #edf5ff;
  color: #1d4ed8;
}
.order-center-stats {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding-top: 12rpx;
}
.order-center-stats view {
  min-width: 0;
  border-color: #e1eaf4;
  border-radius: 8rpx;
  background: #fbfdff;
}
.order-center-stats text:last-child {
  color: #1d4ed8;
}
.order-center-panel .state-card {
  margin: 0 20rpx 20rpx;
}
.order-center-groups {
  padding: 0 20rpx 20rpx;
  display: grid;
  gap: 12rpx;
}
.order-center-groups .trace-group {
  margin: 0;
  overflow: hidden;
  border: 1rpx solid #dbe4ef;
  border-radius: 8rpx;
  background: #fff;
}
.order-center-group-head {
  min-height: 82rpx;
  padding: 13rpx 14rpx;
  border: 0;
  border-radius: 0;
  background: #f8fafc;
}
.order-center-group-head>view {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 3rpx;
}
.order-center-group-head>view text:first-child {
  overflow: hidden;
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 900;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.order-center-group-head>view text:last-child {
  color: #64748b;
  font-size: 18rpx;
  line-height: 1.35;
}
.order-center-group-head>text:last-child {
  flex: 0 0 auto;
  padding: 4rpx 9rpx;
  border-radius: 999rpx;
  background: #eaf2ff;
  color: #1d4ed8;
  font-size: 18rpx;
  white-space: nowrap;
}
.reconcile-trace-group .order-center-group-head>text:last-child {
  background: #ecfdf5;
  color: #047857;
}
.order-center-card-list {
  padding: 10rpx;
  border-top: 1rpx solid #edf2f7;
  display: grid;
  gap: 9rpx;
}
.order-center-card {
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 8rpx;
  background: #fff;
  color: #0f172a;
  text-align: left;
  display: grid;
  gap: 10rpx;
  box-sizing: border-box;
}
.purchase-order-card.active {
  border-color: #86a9d4;
  background: #f6faff;
}
.order-center-card-title {
  min-width: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10rpx;
}
.order-center-card-title>view {
  min-width: 0;
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 5rpx;
}
.order-center-card-title>view text:first-child {
  color: #64748b;
  font-size: 18rpx;
}
.order-center-card-title>view text:last-child {
  color: #0f172a;
  font-size: 23rpx;
  font-weight: 900;
  word-break: break-all;
}
.order-node-badge {
  flex: 0 0 auto;
  max-width: 180rpx;
  padding: 4rpx 9rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: #eef5ff;
  color: #1d4ed8;
  font-size: 18rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.reconcile-order-card .order-node-badge {
  background: #ecfdf5;
  color: #047857;
}
.order-center-card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 7rpx 12rpx;
}
.order-center-card-meta text {
  color: #64748b;
  font-size: 19rpx;
}
.order-center-card-progress {
  padding-top: 9rpx;
  border-top: 1rpx solid #edf2f7;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12rpx;
}
.order-center-card-progress>view {
  min-width: 0;
  display: grid;
  gap: 3rpx;
}
.order-center-card-progress>view text:first-child,
.order-center-card-progress>text {
  color: #94a3b8;
  font-size: 17rpx;
}
.order-center-card-progress>view text:last-child {
  color: #334155;
  font-size: 20rpx;
  font-weight: 800;
  word-break: break-word;
}
.order-center-card-open {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 3rpx;
  color: #2563eb;
  font-size: 18rpx;
}
.order-center-card-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8rpx;
}
.order-center-card-actions button {
  width: 100%;
  min-height: 54rpx;
  margin: 0;
  padding: 0 8rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 8rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 19rpx;
}
.order-center-card-actions button:last-child {
  border-color: #b7dfd0;
  background: #effaf5;
  color: #047857;
}
.order-detail-popup {
  height: 78vh;
  padding: 24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
  background: #f4f7fb;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
.order-detail-scroll {
  flex: 1;
  min-height: 0;
  padding: 18rpx 0;
}
.order-detail-current {
  display: block;
  margin-bottom: 12rpx;
  padding: 12rpx 14rpx;
  border-radius: 10rpx;
  background: #eaf2ff;
  color: #334155;
  line-height: 1.45;
}
.order-detail-popup .trace-detail-grid {
  margin-bottom: 20rpx;
}
.order-detail-popup .recent-row {
  grid-template-columns: minmax(0, 1fr) auto;
  padding: 10rpx 0;
  border-bottom: 1rpx solid #e2e8f0;
}
.order-detail-popup .recent-row text:last-child {
  grid-column: 1 / -1;
  color: #334155;
}

@media screen and (min-width: 560px) {
  .manager-dashboard-toolbar { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .manager-toolbar-refresh { grid-column: 1 / -1; }
  .manager-workbench-search-row { grid-template-columns: minmax(0, 1fr) 190rpx; }
  .manager-summary-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .order-center-navigation { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
