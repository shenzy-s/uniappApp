<template>
  <view class="page">
    <workbench-reminder />

    <role-ai-workbench-header
      :title="pageTitle"
      subtitle="采购协同工作台"
      :active-mode="currentMode"
      :mode-items="purchaseModeItems"
      mode-variant="supplier"
      @open-drawer="openSessionDrawer"
      @change-mode="changePurchaseMode"
    >
      <template #notification>
        <agent-notification-bell
          :role-resident="roleKey"
          :role-notifications="roleNotifications"
          :refresh-role-notification-list="refreshRoleNotifications"
          @open="handleNotificationOpen"
        />
      </template>
    </role-ai-workbench-header>

    <scroll-view
      class="content-scroll"
      scroll-y
      :scroll-into-view="scrollIntoView"
      :scroll-with-animation="true"
    >
      <view class="content-inner">
        <view v-if="currentMode === 'todo'" class="todo-page">
          <view class="purchase-workbench-tabs" role="tablist">
            <button
              :class="['purchase-workbench-tab', { active: activeTodoTab === 'workbench' }]"
              @click="activeTodoTab = 'workbench'"
            >
              <text>采购待办</text>
              <text v-if="workbenchActionTodoCount" class="purchase-workbench-tab-count">{{ workbenchActionTodoCount }}</text>
              <view v-if="activeTodoTab === 'workbench'" class="purchase-workbench-tab-underline" />
            </button>
            <button
              :class="['purchase-workbench-tab', { active: activeTodoTab === 'exception' }]"
              @click="activeTodoTab = 'exception'"
            >
              <text>异常协同</text>
              <text v-if="exceptionTodoCount" class="purchase-workbench-tab-count">{{ exceptionTodoCount }}</text>
              <view v-if="activeTodoTab === 'exception'" class="purchase-workbench-tab-underline" />
            </button>
            <button
              :class="['purchase-workbench-tab', { active: activeTodoTab === 'drawing' }]"
              @click="activeTodoTab = 'drawing'"
            >
              <text>图纸异常</text>
              <text v-if="arrayLength(drawingAnomalyRows)" class="purchase-workbench-tab-count">{{ arrayLength(drawingAnomalyRows) }}</text>
              <view v-if="activeTodoTab === 'drawing'" class="purchase-workbench-tab-underline" />
            </button>
          </view>

          <view v-if="procurementContextError" class="state-card error">
            {{ procurementContextError }}，采购工作台部分操作暂不可用。
          </view>

          <view v-if="activeTodoTab === 'exception'" class="supplier-exception-panel todo-sync-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">供应商/加工方异常协同</text>
                <text class="panel-subtitle">进行中 {{ arrayLength(supplierExceptionRows) }} 项 · 已归档 {{ arrayLength(supplierExceptionArchivedRows) }} 项</text>
              </view>
              <view class="panel-actions">
              <button class="small-outline-btn app-refresh-button" :disabled="supplierExceptionLoading" @click="loadSupplierExceptionTodos">
                  <uni-icons type="refreshempty" size="15" color="#334155" />
                  <text>刷新</text>
                </button>
                <button class="small-outline-btn" @click="supplierExceptionExpanded = !supplierExceptionExpanded">
                  <text>{{ supplierExceptionExpanded ? '收起' : '展开' }}</text>
                  <uni-icons :type="supplierExceptionExpanded ? 'up' : 'down'" size="15" color="#334155" />
                </button>
              </view>
            </view>
            <view v-if="supplierExceptionExpanded">
              <view class="todo-filter-tabs">
                <button :class="{ active: supplierExceptionFilter === 'active' }" @click="supplierExceptionFilter = 'active'">
                  进行中 {{ arrayLength(supplierExceptionRows) }}
                </button>
                <button :class="{ active: supplierExceptionFilter === 'archived' }" @click="supplierExceptionFilter = 'archived'">
                  已归档 {{ arrayLength(supplierExceptionArchivedRows) }}
                </button>
              </view>
            <view v-if="supplierExceptionError" class="state-card error">{{ supplierExceptionError }}</view>
            <view v-else-if="supplierExceptionLoading && !arrayLength(supplierExceptionVisibleRows)" class="state-card">正在读取供应商/加工方异常...</view>
            <view v-else-if="arrayLength(supplierExceptionVisibleRows)" class="synced-todo-list">
              <view
                v-for="item in supplierExceptionVisibleRows"
                :key="supplierExceptionKey(item)"
                :class="['synced-todo-card', 'supplier-exception-card', { expanded: supplierExceptionCardExpanded(item) }]"
              >
                <view class="supplier-exception-card-head" @click="toggleSupplierExceptionTodo(item)">
                  <view class="supplier-exception-card-head-main">
                    <text class="supplier-exception-card-title">{{ supplierExceptionTitle(item) }}</text>
                    <view class="supplier-exception-card-head-actions">
                      <text v-for="status in supplierExceptionStatusLabels(item)" :key="status" class="supplier-exception-status-pill">{{ status }}</text>
                      <text class="supplier-exception-expand-pill">{{ supplierExceptionCardExpanded(item) ? '收起' : '展开' }}</text>
                      <uni-icons :type="supplierExceptionCardExpanded(item) ? 'up' : 'down'" size="15" color="#64748b" />
                    </view>
                  </view>
                  <text class="supplier-exception-card-content">{{ supplierExceptionContent(item) }}</text>
                  <view class="synced-todo-meta">
                    <text v-for="meta in supplierExceptionMeta(item)" :key="meta.label">{{ meta.label }} {{ meta.value }}</text>
                  </view>
                </view>
                <view v-if="supplierExceptionCardExpanded(item)" class="supplier-exception-card-body">
                  <view class="supplier-exception-detail-grid">
                    <view v-for="entry in supplierExceptionDetailEntries" :key="entry.key">
                      <text>{{ entry.label }}</text>
                      <text>{{ entry.value }}</text>
                    </view>
                  </view>
                  <view class="supplier-exception-detail-section">
                    <text>异常问题</text>
                    <text>{{ supplierExceptionContent(supplierExceptionDetail) }}</text>
                  </view>
                  <view v-if="arrayLength(supplierExceptionDetailLines)" class="supplier-exception-line-list">
                    <text>物料 / 零件明细</text>
                    <view v-for="(line, index) in supplierExceptionDetailLines" :key="`${supplierExceptionDetail.id}:line:${index}`">
                      <text>{{ supplierExceptionLineLabel(line, index) }}</text>
                      <template v-if="supplierExceptionActionKind(supplierExceptionDetail) === 'confirm' && supplierExceptionDraftSettlementMode !== 'none'">
                        <view class="supplier-exception-line-quantity">
                          <text><text class="supplier-exception-required">*</text>{{ supplierExceptionDraft.decision === 'refund_return' ? '退货数量' : '处理数量' }}</text>
                          <view class="supplier-exception-line-quantity-control">
                            <input
                              class="supplier-exception-line-input"
                              type="number"
                              min="1"
                              :value="line.quantity"
                              @input="updateSupplierExceptionLine(index, 'quantity', $event.detail.value)"
                            />
                            <text class="supplier-exception-line-unit">{{ firstText(line.unit, line.unitName, line.unit_name) || '件' }}</text>
                          </view>
                        </view>
                        <input
                          v-if="supplierExceptionDraftSettlementMode === 'line_amount'"
                          class="supplier-exception-line-input"
                          type="digit"
                          min="0"
                          :value="line.unitPrice"
                          placeholder="单价"
                          @input="updateSupplierExceptionLine(index, 'unitPrice', $event.detail.value)"
                        />
                      </template>
                      <text v-else-if="supplierExceptionActionKind(supplierExceptionDetail) === 'archive'" class="supplier-exception-line-summary">
                        {{ supplierExceptionArchiveLineSummary(line) }}
                      </text>
                      <text v-else>{{ supplierExceptionLineQuantity(line) }}</text>
                    </view>
                  </view>
                  <view v-if="supplierExceptionShowsApprovedResult(supplierExceptionDetail)" class="supplier-exception-approved-result">
                    <view>
                      <text>已审批结果</text>
                      <text>{{ supplierExceptionApprovedDecisionLabel(supplierExceptionDetail) }}</text>
                    </view>
                    <view v-if="supplierExceptionApprovedAmount(supplierExceptionDetail)">
                      <text>核准金额</text>
                      <text>{{ supplierExceptionApprovedAmount(supplierExceptionDetail) }}</text>
                    </view>
                    <view v-if="supplierExceptionSupplierRemark(supplierExceptionDetail)">
                      <text>供应商说明</text>
                      <text>{{ supplierExceptionSupplierRemark(supplierExceptionDetail) }}</text>
                    </view>
                    <view v-if="supplierExceptionBuyerRemark(supplierExceptionDetail)">
                      <text>采购确认说明</text>
                      <text>{{ supplierExceptionBuyerRemark(supplierExceptionDetail) }}</text>
                    </view>
                  </view>
                  <view v-if="supplierExceptionActionKind(supplierExceptionDetail) === 'start'" class="supplier-exception-form">
                    <text class="supplier-exception-form-title">协商问题</text>
                    <textarea
                      v-model="supplierExceptionDraft.question"
                      maxlength="500"
                      placeholder="请填写发给供应商的问题"
                      :show-confirm-bar="false"
                    />
                  </view>
                  <view v-if="supplierExceptionActionKind(supplierExceptionDetail) === 'confirm'" class="supplier-exception-form">
                    <text class="supplier-exception-form-title">确认方案</text>
                    <view class="supplier-exception-form-row">
                      <text><text class="supplier-exception-required">*</text>处理方式</text>
                      <picker
                        :range="supplierExceptionDecisionOptions(supplierExceptionDetail)"
                        range-key="label"
                        :value="supplierExceptionDecisionIndex(supplierExceptionDetail)"
                        @change="changeSupplierExceptionDecision(supplierExceptionDetail, $event)"
                      >
                        <view class="supplier-exception-picker-value">
                          {{ supplierExceptionDraft.decisionLabel || '请选择处理方式' }}
                          <uni-icons type="bottom" size="13" color="#64748b" />
                        </view>
                      </picker>
                    </view>
                    <view v-if="supplierExceptionRequiresDeliveryDate(supplierExceptionDraft.decision)" class="supplier-exception-form-row">
                      <text><text class="supplier-exception-required">*</text>{{ supplierExceptionDeliveryDateLabel(supplierExceptionDetail) }}</text>
                      <picker mode="date" :value="supplierExceptionDraft.deliveryDate" @change="supplierExceptionDraft.deliveryDate = $event.detail.value">
                        <view class="supplier-exception-picker-value">{{ supplierExceptionDraft.deliveryDate || '请选择日期' }}</view>
                      </picker>
                    </view>
                    <view v-if="supplierExceptionDraft.decision === 'refund_return'" class="supplier-exception-form-row">
                      <text><text class="supplier-exception-required">*</text>是否金额协商</text>
                      <view class="supplier-exception-tax-toggle">
                        <button :class="{ active: !supplierExceptionDraft.amountNegotiationEnabled }" @click="setSupplierExceptionAmountNegotiation(false)">否</button>
                        <button :class="{ active: supplierExceptionDraft.amountNegotiationEnabled }" @click="setSupplierExceptionAmountNegotiation(true)">是</button>
                        <text class="supplier-exception-field-hint">
                          {{ supplierExceptionDraft.amountNegotiationEnabled ? '填写赔偿/补差金额并走审批' : '仅办理退货，不走金额审批' }}
                        </text>
                      </view>
                    </view>
                    <view v-if="supplierExceptionDraft.decision === 'refund_return' && !supplierExceptionDraftHasFinancialAdjustment" class="supplier-exception-form-row">
                      <text>结算信息</text>
                      <text class="supplier-exception-settlement-note">无赔偿/补差金额</text>
                    </view>
                    <view v-if="supplierExceptionDraftHasFinancialAdjustment" class="supplier-exception-form-row">
                      <text><text class="supplier-exception-required">*</text>报价口径</text>
                      <view class="supplier-exception-tax-toggle">
                        <button :class="{ active: supplierExceptionDraft.taxIncluded }" @click="supplierExceptionDraft.taxIncluded = true">含税</button>
                        <button :class="{ active: !supplierExceptionDraft.taxIncluded }" @click="supplierExceptionDraft.taxIncluded = false">未税</button>
                        <text v-if="supplierExceptionDraft.taxIncluded" class="supplier-exception-tax-rate">税率 13%</text>
                      </view>
                    </view>
                    <view v-if="supplierExceptionDraftHasFinancialAdjustment" class="supplier-exception-form-row">
                      <text><text class="supplier-exception-required">*</text>币种</text>
                      <input v-model="supplierExceptionDraft.currency" class="supplier-exception-inline-input" maxlength="12" placeholder="CNY" />
                    </view>
                    <view v-if="supplierExceptionDraftHasFinancialAdjustment" class="supplier-exception-form-row">
                      <text><text class="supplier-exception-required">*</text>{{ supplierExceptionDraft.decision === 'refund_return' ? '赔偿/补差金额' : supplierExceptionDraftSettlementMode === 'total_amount' ? '协商总额' : '总计金额' }}</text>
                      <input
                        v-if="supplierExceptionDraftSettlementMode === 'total_amount'"
                        v-model="supplierExceptionDraft.overallAmount"
                        class="supplier-exception-inline-input"
                        type="digit"
                        placeholder="请输入金额"
                      />
                      <text v-else class="supplier-exception-calculated-total">{{ supplierExceptionDraftCalculatedAmount }}</text>
                    </view>
                    <view class="supplier-exception-form-row textarea-row">
                      <text>供应商可见说明</text>
                      <textarea v-model="supplierExceptionDraft.supplierVisibleRemark" maxlength="500" :show-confirm-bar="false" placeholder="可选" />
                    </view>
                    <view class="supplier-exception-form-row textarea-row">
                      <text>内部备注</text>
                      <textarea v-model="supplierExceptionDraft.internalRemark" maxlength="500" :show-confirm-bar="false" placeholder="可选" />
                    </view>
                  </view>
                  <label
                    v-if="supplierExceptionActionKind(supplierExceptionDetail) === 'archive' && !supplierExceptionReplacementAwaitingShipment(supplierExceptionDetail)"
                    class="supplier-exception-archive-field"
                  >
                    <view class="supplier-exception-archive-guidance">
                      <text>执行处理结果并归档</text>
                      <text>确认退款、扣款或其他处理结果已执行，归档后将回到品质进行最终确认。</text>
                    </view>
                    <text><text class="supplier-exception-required">*</text>归档说明</text>
                    <textarea
                      v-model="supplierExceptionArchiveReason"
                      maxlength="500"
                      placeholder="请填写执行结果或补货核对说明"
                      :show-confirm-bar="false"
                    />
                  </label>
                  <view
                    v-if="supplierExceptionActionKind(supplierExceptionDetail) === 'confirm' && supplierExceptionDraftHasFinancialAdjustment"
                    class="supplier-exception-approval-assignee"
                  >
                    审批人：采购主管 · {{ supplierExceptionDeductionApproverName(supplierExceptionDetail) }}
                  </view>
                  <view v-if="!supplierExceptionActionLabel(supplierExceptionDetail)" class="supplier-exception-pending-note">
                    {{ supplierExceptionPendingNote(supplierExceptionDetail) }}
                  </view>
                  <view
                    v-if="supplierExceptionCanUseAi || supplierExceptionActionLabel(supplierExceptionDetail)"
                    :class="['supplier-exception-popup-actions', { single: !supplierExceptionCanUseAi || !supplierExceptionActionLabel(supplierExceptionDetail) }]"
                  >
                    <button v-if="supplierExceptionCanUseAi" class="secondary" :disabled="supplierExceptionActionSubmitting" @click="openSupplierExceptionChat(item)">
                      <uni-icons type="chatboxes" size="15" color="#334155" />
                      <text>AI 协助</text>
                    </button>
                    <button
                      v-if="supplierExceptionActionLabel(supplierExceptionDetail)"
                      class="primary"
                      :disabled="supplierExceptionActionSubmitting"
                      @click="submitSupplierExceptionAction(item)"
                    >
                      {{ supplierExceptionActionSubmitting ? '提交中...' : supplierExceptionActionLabel(supplierExceptionDetail) }}
                    </button>
                  </view>
                </view>
              </view>
              </view>
              <view v-else class="state-card dashed">
                {{ supplierExceptionFilter === 'archived' ? '暂无已归档供应商/加工方异常' : '暂无供应商/加工方异常待办' }}
              </view>
            </view>
          </view>

          <view v-if="activeTodoTab === 'exception' && (qualityDispatchError || arrayLength(qualityDispatchRows))" class="quality-dispatch-panel todo-sync-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">品质分发待办</text>
                <text class="panel-subtitle">{{ arrayLength(qualityDispatchRows) }} 条待处理 · 含时间节点</text>
              </view>
              <button class="small-outline-btn app-refresh-button" :disabled="qualityDispatchLoading" @click="loadQualityDispatchTodos">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
            <view v-if="qualityDispatchError" class="state-card error">{{ qualityDispatchError }}</view>
            <view v-else-if="qualityDispatchLoading && !arrayLength(qualityDispatchRows)" class="state-card">正在读取品质分发待办...</view>
            <view v-else-if="arrayLength(qualityDispatchRows)" class="synced-todo-list">
              <view
                v-for="item in qualityDispatchRows"
                :key="qualityDispatchKey(item)"
                :class="['synced-todo-card', 'quality-dispatch-card', { expanded: qualityDispatchCardExpanded(item) }]"
              >
                <view class="quality-dispatch-card-head" @click="toggleQualityDispatchTodo(item)">
                  <view class="quality-dispatch-card-title-row">
                    <text class="quality-dispatch-card-title">{{ qualityDispatchTitle(item) }}</text>
                    <view class="quality-dispatch-card-actions">
                      <text class="quality-dispatch-status-pill">{{ qualityExceptionStatusLabel(item) }}</text>
                      <text class="quality-dispatch-expand-pill">{{ qualityDispatchCardExpanded(item) ? '收起' : '展开' }}</text>
                      <uni-icons :type="qualityDispatchCardExpanded(item) ? 'up' : 'down'" size="15" color="#64748b" />
                    </view>
                  </view>
                  <text class="quality-dispatch-card-content">{{ qualityDispatchContent(item) }}</text>
                  <view class="synced-todo-meta">
                    <text>异常单号 {{ qualityExceptionField(item, 'exceptionNo') }}</text>
                    <text>采购单号 {{ qualityExceptionField(item, 'orderNo') }}</text>
                    <text>供应商 {{ qualityExceptionField(item, 'supplierName') }}</text>
                    <text>影响数量 {{ qualityExceptionField(item, 'affectedQty') }}</text>
                  </view>
                </view>
                <view v-if="qualityDispatchCardExpanded(item)" class="quality-dispatch-detail">
                  <view class="quality-dispatch-detail-head">
                    <text>异常明细</text>
                  </view>
                  <view class="quality-dispatch-exception-facts">
                    <view><text>异常单号</text><text>{{ qualityExceptionField(item, 'exceptionNo') }}</text></view>
                    <view><text>采购单号</text><text>{{ qualityExceptionField(item, 'orderNo') }}</text></view>
                    <view><text>影响数量</text><text>{{ qualityExceptionField(item, 'affectedQty') }}</text></view>
                    <view><text>责任供应商</text><text>{{ qualityExceptionField(item, 'supplierName') }}</text></view>
                    <view><text>模具</text><text>{{ qualityExceptionField(item, 'moldNo') }}</text></view>
                    <view><text>异常问题</text><text>{{ qualityExceptionField(item, 'reason') }}</text></view>
                    <view><text>当前状态</text><text>{{ qualityExceptionStatusLabel(item) }}</text></view>
                    <view><text>发起日期</text><text>{{ qualityExceptionStartedAt(item) }}</text></view>
                    <view v-if="qualityNegotiationInteractionType(item) === 'start'"><text>协商问题</text><text>{{ qualityExceptionQuestion(item) }}</text></view>
                  </view>
                  <view v-if="arrayLength(qualityDispatchExceptionLines(item))" class="quality-dispatch-line-list">
                    <view v-for="(line, index) in qualityDispatchExceptionLines(item)" :key="qualityDispatchLineKey(line, index)" class="quality-dispatch-line">
                      <text>{{ qualityDispatchLineLabel(line, index) }}</text>
                      <text>{{ qualityDispatchLineQuantity(line) }}</text>
                    </view>
                  </view>
                  <text v-else class="quality-dispatch-empty-detail">当前接口未返回异常物料明细</text>
                  <button v-if="qualityNegotiationInteractionType(item) === 'start'" class="quality-dispatch-action" :disabled="qualityNegotiationSubmitting" @click.stop="openQualityNegotiation(item)">
                    {{ qualityNegotiationSubmitting ? '提交中...' : '确认并发起协商' }}
                  </button>
                  <button v-else class="quality-dispatch-chat-action" @click.stop="openQualityDispatchTodo(item)">查看品质处理</button>
                </view>
              </view>
            </view>
            <view v-else class="state-card dashed">暂无品质分发待办</view>
          </view>

          <view v-if="activeTodoTab === 'drawing'" class="drawing-anomaly-panel todo-sync-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">图纸型号异常待办</text>
                <text class="panel-subtitle">{{ arrayLength(drawingAnomalyRows) ? `${arrayLength(drawingAnomalyRows)} 条待跟进 · 请核对图纸后回复加工方` : '暂无图纸型号异常待办' }}</text>
              </view>
              <view class="panel-actions">
              <button class="small-outline-btn app-refresh-button" :disabled="drawingAnomalyLoading" @click="loadDrawingAnomalyTodos">
                  <uni-icons type="refreshempty" size="15" color="#334155" />
                  <text>刷新</text>
                </button>
                <button class="small-outline-btn" @click="drawingAnomalyExpanded = !drawingAnomalyExpanded">
                  <text>{{ drawingAnomalyExpanded ? '收起' : '展开' }}</text>
                  <uni-icons :type="drawingAnomalyExpanded ? 'up' : 'down'" size="15" color="#334155" />
                </button>
              </view>
            </view>
            <view v-if="drawingAnomalyExpanded">
              <view v-if="drawingAnomalyError" class="state-card error">{{ drawingAnomalyError }}</view>
              <view v-else-if="drawingAnomalyLoading && !arrayLength(drawingAnomalyRows)" class="state-card">正在读取图纸型号异常...</view>
              <view v-else-if="arrayLength(drawingAnomalyRows)" class="synced-todo-list">
                <button v-for="item in drawingAnomalyRows" :key="drawingAnomalyKey(item)" class="synced-todo-card drawing-anomaly-card" @click="openDrawingAnomalyTodo(item)">
                  <view class="synced-todo-head">
                    <text>{{ drawingAnomalyTitle(item) }}</text>
                    <text>待核对</text>
                  </view>
                  <text class="synced-todo-content">{{ drawingAnomalyContent(item) }}</text>
                  <view class="synced-todo-meta">
                    <text v-for="meta in drawingAnomalyMeta(item)" :key="meta.label">{{ meta.label }} {{ meta.value }}</text>
                  </view>
                </button>
              </view>
            </view>
          </view>

          <view v-if="isPurchaseManager" class="manager-approval-panel">
            <view class="manager-approval-head">
              <view>
                <text class="manager-approval-title">审批待办</text>
                <text class="manager-approval-subtitle">{{ arrayLength(approvalRows) }} 项待审批，审批结果将提交至 ERP</text>
              </view>
              <button class="manager-approval-refresh app-refresh-button" :disabled="approvalLoading" @click="loadApprovalInbox">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
            <view v-if="approvalError" class="manager-approval-state error">{{ approvalError }}</view>
            <view v-else-if="approvalLoading && !arrayLength(approvalRows)" class="manager-approval-state">正在读取审批待办...</view>
            <view v-else-if="!arrayLength(approvalRows)" class="manager-approval-state empty">当前没有需要处理的审批。</view>
            <view v-else class="manager-approval-list">
              <button
                v-for="row in approvalRows"
                :key="approvalKey(row)"
                class="manager-approval-card"
                @click="openApprovalDetail(row)"
              >
                <view class="manager-approval-card-main">
                  <view class="manager-approval-card-title">
                    <text>{{ approvalNo(row) }}</text>
                    <text>{{ approvalStatus(row) }}</text>
                  </view>
                  <text>{{ approvalTitle(row) }}</text>
                  <view class="manager-approval-meta">
                    <text>{{ approvalBusinessType(row) }}</text>
                    <text v-if="approvalMoldNo(row)">模号 {{ approvalMoldNo(row) }}</text>
                    <text v-if="approvalAmount(row)">{{ approvalAmount(row) }}</text>
                  </view>
                </view>
                <uni-icons type="right" size="16" color="#94a3b8" />
              </button>
            </view>
          </view>

          <template v-if="activeTodoTab === 'workbench'">
          <view v-if="false" class="panel purchase-todo-lite-panel purchase-todo-normal-panel">
            <view class="panel-head no-border purchase-todo-lite-head">
              <view class="panel-head-main">
                <view class="panel-icon">
                  <uni-icons type="list" size="18" color="#2563eb" />
                </view>
                <view>
                  <text class="panel-title">{{ normalPurchaseTodoCount }} 个普通采购待办</text>
                  <text class="panel-subtitle">我处理 {{ normalPurchaseTodoMineCount }} 项 · 异常 {{ normalPurchaseTodoExceptionCount }} 项</text>
                </view>
              </view>
              <button class="icon-refresh app-refresh-button" :disabled="todoLoading" @click="loadTodoPage">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>

            <view class="purchase-todo-search">
              <uni-icons type="search" size="17" color="#64748b" />
              <input
                v-model="normalPurchaseTodoQuery"
                confirm-type="search"
                placeholder="搜索普通采购项目、零件、申请、订单或供应商"
              />
              <button v-if="normalPurchaseTodoQuery" @click="normalPurchaseTodoQuery = ''">
                <uni-icons type="clear" size="16" color="#94a3b8" />
              </button>
            </view>

            <scroll-view scroll-x class="purchase-todo-filter-scroll" :show-scrollbar="false">
              <view class="purchase-todo-filters">
                <button
                  v-for="filter in normalPurchaseTodoResponsibilityFilters"
                  :key="filter.value"
                  :class="{ active: normalPurchaseTodoResponsibility === filter.value }"
                  @click="normalPurchaseTodoResponsibility = filter.value"
                >
                  {{ filter.label }} {{ filter.count }}
                </button>
              </view>
            </scroll-view>

            <view v-if="todoError" class="state-card error">{{ todoError }}</view>
            <view v-else-if="todoLoading && !arrayLength(normalPurchaseTodoCards)" class="state-card">正在同步普通采购待办...</view>
            <view v-else-if="arrayLength(filteredNormalPurchaseTodoCards)" class="purchase-todo-card-list">
              <button
                v-for="card in filteredNormalPurchaseTodoCards"
                :key="card.key"
                :class="['purchase-todo-lite-card', `domain-${card.domain}`, `tone-${card.tone}`]"
                @click="openPurchaseTodoDetail(card)"
              >
                <view class="purchase-todo-card-topline">
                  <text class="purchase-todo-type-chip">{{ card.domainLabel }}·{{ card.typeLabel }}</text>
                  <text :class="['purchase-todo-status-chip', `tone-${card.tone}`]">{{ card.statusLabel }}·{{ card.responsibilityLabel }}</text>
                </view>
                <text class="purchase-todo-card-title">{{ card.title }}</text>
                <view class="purchase-todo-business-no">
                  <text>{{ card.compactBusinessNo || '业务单号同步中' }}</text>
                  <uni-icons type="right" size="15" color="#94a3b8" />
                </view>
                <view v-if="arrayLength(card.metrics)" class="purchase-todo-metrics">
                  <text v-for="metric in card.metrics" :key="metric.label">{{ metric.label }} {{ metric.value }}</text>
                </view>
                <view class="purchase-todo-next-action">
                  <text>下一步</text>
                  <text>{{ card.nextActionLabel }}</text>
                </view>
              </button>
            </view>
            <view v-else class="state-card dashed">没有符合当前筛选条件的普通采购待办。</view>
          </view>

          <view v-if="!isZhangYaqianBuyer" class="panel purchase-todo-lite-panel purchase-todo-outsource-panel">
            <view class="panel-head no-border purchase-todo-lite-head">
              <view class="panel-head-main">
                <view class="panel-icon outsource-panel-icon">
                  <uni-icons type="list" size="18" color="#7c3aed" />
                </view>
                <view>
                  <text class="panel-title">{{ outsourcePurchaseTodoCount }} 个委外采购待办</text>
                  <text class="panel-subtitle">我处理 {{ outsourcePurchaseTodoMineCount }} 项 · 异常 {{ outsourcePurchaseTodoExceptionCount }} 项</text>
                </view>
              </view>
              <button class="icon-refresh app-refresh-button" :disabled="todoLoading" @click="loadTodoPage">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>

            <view class="purchase-todo-search">
              <uni-icons type="search" size="17" color="#7c3aed" />
              <input
                v-model="outsourcePurchaseTodoQuery"
                confirm-type="search"
                placeholder="搜索委外项目、询价单、零件或加工商"
              />
              <button v-if="outsourcePurchaseTodoQuery" @click="outsourcePurchaseTodoQuery = ''">
                <uni-icons type="clear" size="16" color="#94a3b8" />
              </button>
            </view>

            <scroll-view scroll-x class="purchase-todo-filter-scroll" :show-scrollbar="false">
              <view class="purchase-todo-filters">
                <button
                  v-for="filter in outsourcePurchaseTodoResponsibilityFilters"
                  :key="filter.value"
                  :class="{ active: outsourcePurchaseTodoResponsibility === filter.value }"
                  @click="outsourcePurchaseTodoResponsibility = filter.value"
                >
                  {{ filter.label }} {{ filter.count }}
                </button>
              </view>
            </scroll-view>

            <view v-if="todoError" class="state-card error">{{ todoError }}</view>
            <view v-else-if="todoLoading && !arrayLength(outsourcePurchaseTodoCards)" class="state-card">正在同步委外采购待办...</view>
            <view v-else-if="arrayLength(filteredOutsourcePurchaseTodoCards)" class="purchase-todo-card-list">
              <button
                v-for="card in filteredOutsourcePurchaseTodoCards"
                :key="card.key"
                :class="['purchase-todo-lite-card', `domain-${card.domain}`, `tone-${card.tone}`]"
                @click="openPurchaseTodoDetail(card)"
              >
                <view class="purchase-todo-card-topline">
                  <text class="purchase-todo-type-chip">{{ card.domainLabel }}·{{ card.typeLabel }}</text>
                  <text :class="['purchase-todo-status-chip', `tone-${card.tone}`]">{{ card.statusLabel }}·{{ card.responsibilityLabel }}</text>
                </view>
                <text class="purchase-todo-card-title">{{ card.title }}</text>
                <view class="purchase-todo-business-no">
                  <text>{{ card.compactBusinessNo || '业务单号同步中' }}</text>
                  <uni-icons type="right" size="15" color="#94a3b8" />
                </view>
                <view v-if="arrayLength(card.metrics)" class="purchase-todo-metrics">
                  <text v-for="metric in card.metrics" :key="metric.label">{{ metric.label }} {{ metric.value }}</text>
                </view>
                <view class="purchase-todo-next-action">
                  <text>下一步</text>
                  <text>{{ card.nextActionLabel }}</text>
                </view>
              </button>
            </view>
            <view v-else class="state-card dashed">没有符合当前筛选条件的委外采购待办。</view>
          </view>

          </template>

          <view v-if="activeTodoTab === 'workbench' && !isOutsourceOnlyBuyer && purchaseWorkbenchSummaryV2Enabled" class="panel compact-panel purchase-workbench-primary">
            <purchase-todo-summary-panel ref="purchaseTodoSummaryPanel" :role-key="roleKey" :poll-interval="PURCHASE_WORKBENCH_REFRESH_INTERVAL" />
          </view>

          <view v-if="activeTodoTab === 'workbench' && !isOutsourceOnlyBuyer && !purchaseWorkbenchSummaryV2Enabled" class="panel compact-panel purchase-workbench-primary">
            <view class="panel-head no-border">
              <view class="panel-head-main">
                <view class="panel-icon">
                  <uni-icons type="list" size="18" color="#2563eb" />
                </view>
                <view>
                  <text class="panel-title">{{ workbenchPanelTitle }}</text>
                  <text class="panel-subtitle">{{ workbenchPanelSubtitle }}</text>
                </view>
              </view>
              <button class="icon-refresh app-refresh-button" :disabled="todoLoading" @click="loadTodoPage">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>

            <view class="workbench-search">
              <uni-icons type="search" size="17" color="#2563eb" />
              <input
                class="workbench-search-input"
                v-model="workbenchMoldNoSearchDraft"
                confirm-type="search"
                placeholder="输入模具号，搜索全部采购待办"
                @confirm="applyWorkbenchMoldNoSearch()"
              />
              <button
                v-if="workbenchMoldNoSearchDraft"
                class="workbench-search-clear"
                plain
                @click="clearWorkbenchMoldNoSearch"
              >
                <uni-icons type="closeempty" size="16" color="#64748b" />
              </button>
            </view>

            <picker
              class="workbench-status-picker"
              :range="workbenchStatusOptions"
              range-key="label"
              :value="workbenchStatusIndex"
              @change="changeWorkbenchStatus"
            >
              <view class="workbench-status-picker-value">
                <text class="workbench-status-picker-label">订单状态</text>
                <text>{{ selectedWorkbenchStatus.label }}</text>
                <uni-icons type="down" size="14" color="#475569" />
              </view>
            </picker>

            <view v-if="todoError" class="state-card error">{{ todoError }}</view>
            <view v-else-if="todoLoading && !arrayLength(normalWorkbenchRowsForStatus)" class="state-card">
              {{ hasWorkbenchMoldNoSearch ? `正在搜索模具号 ${workbenchMoldNoSearch}，请稍候。` : '正在同步采购工作台...' }}
            </view>
            <view v-else-if="arrayLength(normalWorkbenchGroups)" class="workbench-tree">
              <view
                v-for="group in normalWorkbenchGroups"
                :key="group.key"
                class="workbench-group"
              >
                <button class="workbench-group-head" @click="toggleWorkbenchGroup(group)">
                  <uni-icons
                    :type="workbenchGroupExpanded(group) ? 'bottom' : 'right'"
                    size="15"
                    color="#64748b"
                  />
                  <view class="workbench-heading-content">
                    <text class="workbench-group-title">{{ group.label }}</text>
                  </view>
                  <text :class="['status-pill', 'tone-' + workbenchGroupTone(group)]">
                    {{ workbenchGroupStatus(group) }}
                  </text>
                </button>
                <view v-if="workbenchGroupExpanded(group)" class="workbench-rows">
                  <view
                    v-for="(row, index) in group.rows"
                    :key="todoKey(row, index)"
                    class="workbench-row-card"
                  >
                    <button class="workbench-row" @click="openOrToggleWorkbenchRow(row)">
                      <uni-icons
                        :type="workbenchRowExpanded(row) ? 'bottom' : 'right'"
                        size="15"
                        color="#64748b"
                      />
                      <view class="workbench-level-main">
                        <text class="workbench-row-title">{{ workbenchRowTitle(row) }}</text>
                        <view class="workbench-level-meta">
                          <text>采购类型 {{ row.workbenchTypeLabel || workbenchRowType(row) }}</text>
                          <text>交期 {{ workbenchRowDeliveryDate(row) }}</text>
                        </view>
                      </view>
                      <text :class="['status-pill', 'tone-' + workbenchRowTone(row)]">
                        {{ workbenchRowStatus(row) }}
                      </text>
                    </button>
                    <view v-if="!arrayLength(workbenchPurchaseOrderRows(row)) && isManualDispatchSourceRow(row)" class="manual-dispatch-banner">
                      <uni-icons type="info" size="18" color="#b45309" />
                      <view class="manual-dispatch-copy">
                        <text>当前订单有 {{ manualDispatchDetailCount(row) }} 个零件无人接单，已进入重采直派处置。</text>
                        <view class="manual-dispatch-tags">
                          <text>{{ manualDispatchOriginLabel(row) }}</text>
                          <text v-if="manualDispatchBatchNo(row)">{{ manualDispatchBatchNo(row) }}</text>
                        </view>
                      </view>
                      <button
                        class="manual-dispatch-button"
                        :disabled="!manualDispatchOrderId(row)"
                        @click.stop="openManualDispatch(row)"
                      >
                        {{ manualDispatchActionLabel(row) }}
                      </button>
                    </view>
                    <view v-if="workbenchRowExpanded(row)" class="workbench-execution-list">
                      <view
                        v-for="(purchaseOrder, purchaseOrderIndex) in workbenchPurchaseOrderRows(row)"
                        :key="todoKey(purchaseOrder, purchaseOrderIndex)"
                        class="workbench-execution-card"
                      >
                        <button class="workbench-execution-row" @click="openNormalPurchaseOrder(purchaseOrder, row)">
                          <view class="workbench-level-main">
                            <view class="workbench-execution-title-line">
                              <text class="workbench-execution-title">{{ workbenchPurchaseOrderLabel(purchaseOrder, purchaseOrderIndex) }}</text>
                              <text v-if="isUnmannedPurchaseOrderRow(purchaseOrder)" class="unmanned-badge">无人</text>
                            </view>
                            <view class="workbench-level-meta">
                              <text>采购类型 {{ workbenchRowType(purchaseOrder) }}</text>
                              <text>交期 {{ workbenchRowDeliveryDate(purchaseOrder) }}</text>
                            </view>
                          </view>
                          <text :class="['status-pill', 'tone-' + workbenchRowTone(purchaseOrder)]">
                            {{ workbenchRowStatus(purchaseOrder) }}
                          </text>
                        </button>
                      </view>
                    </view>
                    <!-- 第二层只负责展开第三层；旧的处理逻辑保留在专用窗口和其他待办入口中。 -->
                    <view v-else-if="false && arrayLength(todoActions(row))" class="todo-action-row">
                      <button
                        v-for="action in todoActions(row)"
                        :key="action.value"
                        :class="['todo-action-btn', { active: (action.value === 'detail' && todoDetailExpanded(row)) || (action.value === 'split' && todoSplitExpanded(row)) }]"
                        :disabled="isTodoActionBusy(row, action.value)"
                        @click.stop="handleTodoAction(row, action.value)"
                      >
                        {{ isTodoActionBusy(row, action.value) ? '处理中...' : action.label }}
                      </button>
                    </view>
                    <view v-if="false && todoDetailExpanded(row)" class="purchase-todo-detail-panel">
                      <view v-if="isAcceptanceQueueWorkbenchRow(row)" class="purchase-acceptance-queue">
                        <view class="purchase-acceptance-head">
                          <view class="purchase-acceptance-title">
                            <uni-icons type="list" size="17" color="#334155" />
                            <text>供应商接单队列</text>
                          </view>
                          <text>{{ todoAcceptanceQueueProgress(row) }}</text>
                        </view>
                        <view v-if="arrayLength(todoAcceptanceQueueCandidates(row))" class="purchase-acceptance-list">
                          <view
                            v-for="candidate in todoAcceptanceQueueCandidates(row)"
                            :key="candidate.key"
                            class="purchase-acceptance-row"
                          >
                            <view class="purchase-acceptance-supplier">
                              <text>{{ candidate.supplierName }}</text>
                              <text>{{ candidate.supplierMeta }}</text>
                            </view>
                            <view class="purchase-acceptance-state">
                              <text :class="`acceptance-state-${candidate.statusTone}`">{{ candidate.statusLabel }}</text>
                              <text>{{ candidate.timeLabel }}</text>
                            </view>
                            <view class="purchase-acceptance-amount">
                              <text>{{ candidate.amountLabel }}</text>
                              <text>{{ candidate.deliveryLabel }}</text>
                            </view>
                          </view>
                        </view>
                        <view v-else class="purchase-todo-detail-empty">当前采购订单暂无供应商接单记录，请刷新订单中心后重试。</view>
                      </view>
                      <view v-else-if="isPurchaseOrderWorkbenchRow(row) && arrayLength(workbenchDetailRows(row))" class="purchase-order-fulfillment-table">
                        <view class="purchase-order-fulfillment-row purchase-order-fulfillment-head">
                          <text class="purchase-order-material-column">物料</text>
                          <text class="purchase-order-quantity-column">总数</text>
                          <text class="purchase-order-quantity-column">已发</text>
                          <text class="purchase-order-quantity-column">已入</text>
                        </view>
                        <view
                          v-for="(detail, detailIndex) in workbenchDetailRows(row)"
                          :key="todoDetailKey(detail, detailIndex)"
                          class="purchase-order-fulfillment-row"
                        >
                          <view class="purchase-order-material-cell">
                            <text>{{ todoDetailName(detail) }}</text>
                            <text>{{ todoDetailMaterialMeta(detail) }}</text>
                            <view v-if="todoDetailDrawingInfo(detail)" class="purchase-order-fulfillment-drawing">
                              <text :class="todoDetailDrawingClass(detail)">{{ todoDetailDrawingLabel(detail) }}</text>
                              <text v-if="todoDetailDrawingSourceLabel(detail)" class="purchase-order-fulfillment-drawing-source">
                                {{ todoDetailDrawingSourceLabel(detail) }}
                              </text>
                              <button v-if="todoDetailDrawingCanPreview(detail)" @click.stop="previewTodoDetailDrawing(detail, row)">
                                <uni-icons type="eye" size="14" color="#2563eb" />
                                <text>预览</text>
                              </button>
                              <button v-if="todoDetailDrawingCanDownload(detail)" @click.stop="downloadTodoDetailDrawing(detail, row)">
                                <uni-icons type="download" size="14" color="#2563eb" />
                                <text>下载</text>
                              </button>
                            </view>
                          </view>
                          <text class="purchase-order-quantity-column">{{ todoDetailTotalQuantity(detail) }}</text>
                          <text class="purchase-order-quantity-column">{{ todoDetailShippedQuantity(detail) }}</text>
                          <text class="purchase-order-quantity-column">{{ todoDetailInboundQuantity(detail) }}</text>
                        </view>
                      </view>
                      <purchase-agent-quote-status
                        v-else-if="isQuoteWorkbenchRow(row)"
                        :candidates="purchaseQuoteStatusCandidates(row)"
                        :loading="purchaseQuoteDetailIsLoading(row)"
                        :error="purchaseQuoteDetailError(row)"
                        :detail-count="arrayLength(workbenchDetailRows(row))"
                        :approval-required="todoNeedsPriceApprovalSubmission(row)"
                        :reminding-key="normalPurchaseQuoteRemindingKey"
                        @detail="openNormalPurchaseQuoteSupplier($event, row)"
                        @remind="remindNormalPurchaseQuote($event, row)"
                        @retry="loadPurchaseQuoteDetail(row, { force: true })"
                      />
                      <view v-else-if="arrayLength(todoDetailGroups(row))" class="purchase-todo-detail-groups">
                        <view
                          v-for="(group, groupIndex) in todoDetailGroups(row)"
                          :key="todoDetailGroupKey(group, groupIndex)"
                          class="purchase-todo-detail-group"
                        >
                          <button class="purchase-todo-detail-group-head" @click.stop="toggleTodoDetailGroup(row, group, groupIndex)">
                            <uni-icons class="detail-group-chevron" :type="todoDetailGroupExpanded(row, group, groupIndex) ? 'bottom' : 'right'" size="15" color="#475569" />
                            <text class="detail-group-name">{{ todoDetailGroupLabel(group, groupIndex) }}</text>
                            <text
                              v-if="publishGroupPriceStatus(group)"
                              :class="`detail-group-price-status ${publishGroupPriceStatus(group).key}`"
                            >
                              {{ publishGroupPriceStatus(group).label }}
                            </text>
                            <text class="detail-group-count">{{ arrayLength(todoGroupDetails(group)) }} 条明细</text>
                          </button>
                          <template v-if="todoDetailGroupExpanded(row, group, groupIndex)">
                            <view v-for="(detail, detailIndex) in todoGroupDetails(group)" :key="todoDetailKey(detail, detailIndex)" class="purchase-todo-detail-row">
                              <view>
                                <text>{{ todoDetailName(detail) }}</text>
                                <text>{{ todoDetailMeta(detail) }}</text>
                              </view>
                              <view>
                                <text>{{ todoDetailSplitBasis(detail, group) }}</text>
                                <text>{{ todoDetailReceiveSite(detail, group) }}</text>
                              </view>
                            </view>
                          </template>
                        </view>
                      </view>
                      <view v-else class="purchase-todo-detail-empty">当前任务暂未返回逐条物料明细，请先刷新拆单分组。</view>
                    </view>
                    <purchase-agent-split-workbench
                      v-if="false && todoSplitExpanded(row)"
                      :can-claim="publishInquiryCanClaim"
                      :can-process="publishInquiryCanProcess"
                      :claiming="publishInquiryClaiming"
                      :detail-count="publishInquiryDetailCount"
                      :expanded-groups="expandedPublishGroups"
                      :flow-label="publishInquiryFlowLabel"
                      :groups="publishInquiryGroups"
                      :hint="publishInquiryPopupHint"
                      :is-steel="publishInquiryIsSteel"
                      :no-split-receive-site-id="steelNoSplitReceiveSiteId"
                      :quote-ttl-hours="publishInquiryQuoteTtlHours"
                      :receive-sites="receiveSiteOptions"
                      :refreshing="publishInquiryRefreshing"
                      :show-drawing-column="!publishInquiryIsSteel"
                      :steel-error="steelSplitModePreviewError"
                      :steel-loading="steelSplitModePreviewLoading"
                      :steel-mode="steelSplitMode"
                          :steel-mode-locked="publishInquirySteelModeLocked"
                          :steel-preview="steelSplitModePreview"
                          :split-adjustment-id="splitAdjustmentId"
                          :split-adjustment-status="splitAdjustmentStatus"
                          :saved-adjustment-ready="savedAdjustmentReady"
                          :adjustment-blocks-system-confirm="splitAdjustmentBlocksSystemConfirm"
                          :pending-claim="publishInquiryPendingClaim"
                      :status-label="publishInquiryStatusLabel"
                      :submitting="publishInquirySubmitting"
                      :confirm-label="publishInquiryConfirmLabel"
                      :title="publishInquiryPopupTitle"
                      @claim="claimPublishInquiryRequest"
                      @close="closePublishInquiryPopup"
                      @download="downloadTodoDetailDrawing"
                      @maintain="openSplitAdjustment(row)"
                      @preview="previewTodoDetailDrawing"
                      @refresh="refreshPublishSplitDetail"
                      @select-no-split-site="selectSteelNoSplitReceiveSite"
                      @select-site="handleInlineSelectSite"
                      @select-steel-mode="selectSteelSplitMode"
                      @submit="submitPublishInquiry"
                      @toggle-group="handleInlineToggleGroup"
                    />
                  </view>
                </view>
              </view>
            </view>
            <view v-else class="state-card dashed">
              {{ hasWorkbenchMoldNoSearch ? `未找到模具号包含“${workbenchMoldNoSearch}”的采购待办。` : '当前还没有可展示的普通采购待办。' }}
            </view>
            <button
              v-if="purchaseWorkbenchHasMore"
              class="workbench-load-more"
              :disabled="purchaseWorkbenchLoadingMore || todoLoading"
              @click="loadMorePurchaseWorkbenchRows"
            >
              <uni-icons v-if="purchaseWorkbenchLoadingMore" type="refreshempty" size="15" color="#2563eb" />
              <text>{{ purchaseWorkbenchLoadingMore ? '正在加载...' : '加载更多采购待办' }}</text>
            </button>
          </view>

          <outsource-buyer-quote-todo-panel
            v-if="!isZhangYaqianBuyer"
            ref="buyerQuoteTodoPanel"
            collector
            :enabled="outsourceOperationsEnabled && !procurementContextError"
            @completed="handleOutsourceTodoCompleted"
            @open-row="openOutsourceQuoteSheet"
            @rows-change="handleOutsourcePendingRows"
          />

           <uni-popup ref="purchaseTodoDetailPopup" type="bottom" background-color="transparent">
            <view v-if="activePurchaseTodoCard" class="purchase-todo-detail-sheet">
              <view class="purchase-todo-detail-head">
                <view>
                  <text>{{ activePurchaseTodoCard.title }}</text>
                  <text>{{ activePurchaseTodoCard.domainLabel }}·{{ activePurchaseTodoCard.typeLabel }} · {{ activePurchaseTodoCard.statusLabel }}·{{ activePurchaseTodoCard.responsibilityLabel }}</text>
                </view>
                <button @click="closePurchaseTodoDetail">
                  <uni-icons type="closeempty" size="22" color="#64748b" />
                </button>
              </view>

              <view class="purchase-todo-detail-identity">
                <view>
                  <text>业务单号</text>
                  <text>{{ activePurchaseTodoCard.businessNo || '同步中' }}</text>
                </view>
                <button v-if="activePurchaseTodoCard.businessNo" @click="copyPurchaseTodoBusinessNo">
                  <uni-icons type="copy" size="15" color="#2563eb" />
                  <text>复制</text>
                </button>
              </view>

              <view class="purchase-todo-detail-tabs">
                <button :class="{ active: purchaseTodoDetailTab === 'overview' }" @click="purchaseTodoDetailTab = 'overview'">概览</button>
                <button :class="{ active: purchaseTodoDetailTab === 'details' }" @click="purchaseTodoDetailTab = 'details'">明细 {{ arrayLength(activePurchaseTodoDetailRows) }}</button>
                <button :class="{ active: purchaseTodoDetailTab === 'flow' }" @click="purchaseTodoDetailTab = 'flow'">流程</button>
              </view>

              <scroll-view scroll-y class="purchase-todo-detail-scroll">
                <view v-if="purchaseTodoDetailTab === 'overview'" class="purchase-todo-overview">
                  <view class="purchase-todo-current-task">
                    <text>当前任务</text>
                    <text>{{ activePurchaseTodoCard.nextActionLabel }}</text>
                    <text>{{ purchaseTodoResponsibilityHint(activePurchaseTodoCard) }}</text>
                  </view>
                  <view class="purchase-todo-overview-grid">
                    <view v-for="entry in activePurchaseTodoOverview" :key="entry.label">
                      <text>{{ entry.label }}</text>
                      <text>{{ entry.value }}</text>
                    </view>
                  </view>
                </view>

                <view v-else-if="purchaseTodoDetailTab === 'details'" class="purchase-todo-detail-rows">
                  <view v-if="!arrayLength(activePurchaseTodoDetailRows)" class="state-card dashed">当前记录暂未同步逐项明细。</view>
                  <view v-for="(detail, index) in activePurchaseTodoDetailRows" :key="detail.key || index" class="purchase-todo-detail-row-card">
                    <view class="purchase-todo-detail-row-head">
                      <text>{{ detail.title }}</text>
                      <text>{{ detail.quantity }}</text>
                    </view>
                    <text>{{ detail.subtitle }}</text>
                    <view v-if="arrayLength(detail.metrics)" class="purchase-todo-detail-row-metrics">
                      <text v-for="metric in detail.metrics" :key="metric.label">{{ metric.label }} {{ metric.value }}</text>
                    </view>
                    <view v-if="todoDetailDrawingInfo(detail.raw)" class="purchase-todo-detail-drawing">
                      <text>{{ todoDetailDrawingLabel(detail.raw) }}</text>
                      <button v-if="todoDetailDrawingCanPreview(detail.raw)" @click="previewTodoDetailDrawing(detail.raw, activePurchaseTodoRaw)">预览</button>
                      <button v-if="todoDetailDrawingCanDownload(detail.raw)" @click="downloadTodoDetailDrawing(detail.raw, activePurchaseTodoRaw)">下载</button>
                    </view>
                  </view>
                </view>

                <view v-else class="purchase-todo-flow-list">
                  <view v-for="step in activePurchaseTodoFlowSteps" :key="step.key" :class="['purchase-todo-flow-step', step.state]">
                    <text class="purchase-todo-flow-dot"></text>
                    <view>
                      <text>{{ step.label }}</text>
                      <text>{{ step.description }}</text>
                    </view>
                  </view>
                </view>

                <purchase-agent-split-workbench
                  v-if="activePurchaseTodoRaw && todoSplitExpanded(activePurchaseTodoRaw)"
                  :can-claim="publishInquiryCanClaim"
                  :can-process="publishInquiryCanProcess"
                  :claiming="publishInquiryClaiming"
                  :detail-count="publishInquiryDetailCount"
                  :expanded-groups="expandedPublishGroups"
                  :flow-label="publishInquiryFlowLabel"
                  :groups="publishInquiryGroups"
                  :hint="publishInquiryPopupHint"
                  :quote-ttl-hours="publishInquiryQuoteTtlHours"
                  :receive-sites="receiveSiteOptions"
                  :refreshing="publishInquiryRefreshing"
                  :pending-claim="publishInquiryPendingClaim"
                  :status-label="publishInquiryStatusLabel"
                  :submitting="publishInquirySubmitting"
                  :title="publishInquiryPopupTitle"
                  @claim="claimPublishInquiryRequest"
                  @close="closePublishInquiryPopup"
                  @download="downloadTodoDetailDrawing"
                  @maintain="openSplitAdjustment(activePurchaseTodoRaw)"
                  @preview="previewTodoDetailDrawing"
                  @refresh="refreshPublishSplitDetail"
                  @select-site="handleInlineSelectSite"
                  @submit="submitPublishInquiry"
                  @toggle-group="handleInlineToggleGroup"
                />
              </scroll-view>

              <view class="purchase-todo-detail-footer">
                <button v-if="!arrayLength(activePurchaseTodoActions)" class="secondary" @click="closePurchaseTodoDetail">关闭</button>
                <button
                  v-for="action in activePurchaseTodoActions"
                  :key="action.value"
                  :class="action.primary ? 'primary' : 'secondary'"
                  :disabled="actionBusyKey === purchaseTodoActionBusyKey(action)"
                  @click="handlePurchaseTodoDetailAction(action)"
                >
                  {{ actionBusyKey === purchaseTodoActionBusyKey(action) ? '处理中...' : action.label }}
                </button>
              </view>
             </view>
           </uni-popup>

           <normal-purchase-order-status-sheet
             :visible="Boolean(activeNormalPurchaseOrder)"
             :action-title="activeNormalPurchaseOrderAction.title"
             :description="activeNormalPurchaseOrderAction.description"
             :order-title="normalPurchaseOrderSheetTitle"
             :type-label="normalPurchaseOrderSheetType"
             :delivery-date="normalPurchaseOrderSheetDeliveryDate"
             :status-label="normalPurchaseOrderSheetStatus.label"
             :status-tone="normalPurchaseOrderSheetStatus.tone"
             @close="closeNormalPurchaseOrder"
           >
             <view v-if="normalPurchaseOrderSheetError" class="normal-order-sheet-state error">
               <text>{{ normalPurchaseOrderSheetError }}</text>
               <button class="normal-order-sheet-retry" @click="retryNormalPurchaseOrder">重新加载</button>
             </view>

             <template v-else-if="activeNormalPurchaseOrderAction.kind === 'quote'">
               <purchase-agent-quote-status
                 :candidates="purchaseQuoteStatusCandidates(activeNormalPurchaseOrderOrder)"
                 :loading="purchaseQuoteDetailIsLoading(activeNormalPurchaseOrderOrder)"
                 :error="purchaseQuoteDetailError(activeNormalPurchaseOrderOrder)"
                 :detail-count="arrayLength(workbenchDetailRows(activeNormalPurchaseOrderOrder))"
                 :approval-required="todoNeedsPriceApprovalSubmission(activeNormalPurchaseOrderOrder)"
                 :reminding-key="normalPurchaseQuoteRemindingKey"
                 @detail="openNormalPurchaseQuoteSupplier($event, activeNormalPurchaseOrderOrder)"
                 @remind="remindNormalPurchaseQuote($event, activeNormalPurchaseOrderOrder)"
                 @retry="retryNormalPurchaseOrder"
               />
             </template>

             <template v-else-if="activeNormalPurchaseOrderAction.kind === 'acceptance'">
               <view v-if="normalPurchaseDeliveryInstructionVisible && normalPurchaseDeliveryInstructionOrderId" class="normal-purchase-delivery-card">
                 <view class="normal-purchase-delivery-card-copy">
                   <text class="normal-purchase-delivery-card-title">供应商发货地址</text>
                   <text v-if="normalPurchaseDeliveryInstructionLoading" class="normal-purchase-delivery-card-summary">正在读取地址状态...</text>
                   <text v-else-if="normalPurchaseDeliveryInstructionError" class="normal-purchase-delivery-card-summary error">
                     {{ normalPurchaseDeliveryInstructionError }}
                   </text>
                   <text v-else-if="normalPurchaseDeliveryInstructionStatus.addressSource === 'factory_default'" class="normal-purchase-delivery-card-summary">
                     青岛系统维护地址已自动生效
                   </text>
                   <text v-else-if="normalPurchaseDeliveryInstructionStatus.canShip === true" class="normal-purchase-delivery-card-summary">
                     采购已确认：{{ normalPurchaseDeliveryInstructionStatus.effectiveAddress || '已覆盖' }}
                   </text>
                   <text v-else class="normal-purchase-delivery-card-summary">
                     {{ normalPurchaseDeliveryInstructionStatus.effectiveAddress || '尚未确认发货地址' }}
                   </text>
                   <text v-if="!normalPurchaseDeliveryInstructionLoading && !normalPurchaseDeliveryInstructionError" class="normal-purchase-delivery-card-count">
                     已覆盖 {{ normalPurchaseDeliveryInstructionStatus.coveredQty ?? 0 }}，剩余 {{ normalPurchaseDeliveryInstructionStatus.remainingQty ?? 0 }}
                   </text>
                 </view>
                 <button
                   class="normal-purchase-delivery-card-button"
                   :disabled="normalPurchaseDeliveryInstructionLoading || normalPurchaseDeliveryInstructionSaving"
                   @click="openNormalPurchaseDeliveryAddressDialog"
                 >
                   {{ normalPurchaseDeliveryInstructionIsFirstConfirmation ? '确认发货地址' : '修改发货地址' }}
                 </button>
               </view>
               <view v-else-if="normalPurchaseDeliveryInstructionVisible" class="normal-purchase-delivery-card unavailable">
                 <view class="normal-purchase-delivery-card-copy">
                   <text class="normal-purchase-delivery-card-title">供应商发货地址</text>
                   <text class="normal-purchase-delivery-card-summary error">当前采购订单缺少 ERP 订单标识，暂不能确认发货地址。</text>
                 </view>
               </view>
               <view v-if="normalPurchaseDeliveryAddressDialogOpen" class="normal-purchase-delivery-dialog-layer">
                 <view class="normal-purchase-delivery-dialog-mask" @click="closeNormalPurchaseDeliveryAddressDialog"></view>
                 <view class="normal-purchase-delivery-dialog">
                   <view class="normal-purchase-delivery-dialog-head">
                     <text>{{ normalPurchaseDeliveryInstructionIsFirstConfirmation ? '确认发货地址' : '修改发货地址' }}</text>
                     <button :disabled="normalPurchaseDeliveryInstructionSaving" @click="closeNormalPurchaseDeliveryAddressDialog">
                       <uni-icons type="closeempty" size="21" color="#64748b" />
                     </button>
                   </view>
                   <textarea
                     v-model="normalPurchaseDeliveryAddressDraft"
                     class="normal-purchase-delivery-dialog-input"
                     maxlength="500"
                     auto-height
                     placeholder="请输入供应商发货地址"
                   />
                   <view class="normal-purchase-delivery-dialog-actions">
                     <button :disabled="normalPurchaseDeliveryInstructionSaving" @click="closeNormalPurchaseDeliveryAddressDialog">取消</button>
                     <button
                       class="primary"
                       :disabled="normalPurchaseDeliveryInstructionSaving"
                       @click="saveNormalPurchaseDeliveryAddress"
                     >
                       {{ normalPurchaseDeliveryInstructionSaving ? '保存中...' : (normalPurchaseDeliveryInstructionIsFirstConfirmation ? '确认' : '保存修改') }}
                     </button>
                   </view>
                 </view>
               </view>
               <view class="purchase-acceptance-queue">
                 <view class="purchase-acceptance-head">
                   <view class="purchase-acceptance-title">
                     <uni-icons type="list" size="17" color="#334155" />
                     <text>供应商接单队列</text>
                   </view>
                   <text>{{ todoAcceptanceQueueProgress(activeNormalPurchaseOrderOrder) }}</text>
                 </view>
                 <view v-if="arrayLength(todoAcceptanceQueueCandidates(activeNormalPurchaseOrderOrder))" class="purchase-acceptance-list">
                   <view
                     v-for="candidate in todoAcceptanceQueueCandidates(activeNormalPurchaseOrderOrder)"
                     :key="candidate.key"
                     class="purchase-acceptance-row"
                   >
                     <view class="purchase-acceptance-supplier">
                       <text>{{ candidate.supplierName }}</text>
                       <text>{{ candidate.supplierMeta }}</text>
                     </view>
                     <view class="purchase-acceptance-state">
                       <text :class="`acceptance-state-${candidate.statusTone}`">{{ candidate.statusLabel }}</text>
                       <text>{{ candidate.timeLabel }}</text>
                     </view>
                     <view class="purchase-acceptance-amount">
                       <text>{{ candidate.amountLabel }}</text>
                       <text>{{ candidate.deliveryLabel }}</text>
                     </view>
                   </view>
                 </view>
                 <view v-else class="purchase-todo-detail-empty">当前采购订单暂无供应商接单记录，请刷新订单中心后重试。</view>
               </view>
             </template>

             <template v-else-if="activeNormalPurchaseOrderAction.kind === 'fulfillment'">
               <view v-if="arrayLength(workbenchDetailRows(activeNormalPurchaseOrderOrder))" class="purchase-order-fulfillment-table">
                 <view class="purchase-order-fulfillment-row purchase-order-fulfillment-head">
                   <text class="purchase-order-material-column">物料</text>
                   <text class="purchase-order-quantity-column">总数</text>
                   <text class="purchase-order-quantity-column">已发</text>
                   <text class="purchase-order-quantity-column">已入</text>
                 </view>
                 <view
                   v-for="(detail, detailIndex) in workbenchDetailRows(activeNormalPurchaseOrderOrder)"
                   :key="todoDetailKey(detail, detailIndex)"
                   class="purchase-order-fulfillment-row"
                 >
                   <view class="purchase-order-material-cell">
                     <text>{{ todoDetailName(detail) }}</text>
                     <text>{{ todoDetailMaterialMeta(detail) }}</text>
                     <view v-if="todoDetailDrawingInfo(detail)" class="purchase-order-fulfillment-drawing">
                       <text :class="todoDetailDrawingClass(detail)">{{ todoDetailDrawingLabel(detail) }}</text>
                       <text v-if="todoDetailDrawingSourceLabel(detail)" class="purchase-order-fulfillment-drawing-source">
                         {{ todoDetailDrawingSourceLabel(detail) }}
                       </text>
                       <button v-if="todoDetailDrawingCanPreview(detail)" @click.stop="previewTodoDetailDrawing(detail, activeNormalPurchaseOrderOrder)">
                         <uni-icons type="eye" size="14" color="#2563eb" />
                         <text>预览</text>
                       </button>
                       <button v-if="todoDetailDrawingCanDownload(detail)" @click.stop="downloadTodoDetailDrawing(detail, activeNormalPurchaseOrderOrder)">
                         <uni-icons type="download" size="14" color="#2563eb" />
                         <text>下载</text>
                       </button>
                     </view>
                   </view>
                   <text class="purchase-order-quantity-column">{{ todoDetailTotalQuantity(detail) }}</text>
                   <text class="purchase-order-quantity-column">{{ todoDetailShippedQuantity(detail) }}</text>
                   <text class="purchase-order-quantity-column">{{ todoDetailInboundQuantity(detail) }}</text>
                 </view>
               </view>
               <view v-else class="purchase-todo-detail-empty">当前采购订单暂未返回履约明细。</view>
             </template>

             <template v-else>
               <view v-if="arrayLength(todoDetailGroups(activeNormalPurchaseOrderOrder))" class="purchase-todo-detail-groups">
                 <view
                   v-for="(group, groupIndex) in todoDetailGroups(activeNormalPurchaseOrderOrder)"
                   :key="todoDetailGroupKey(group, groupIndex)"
                   class="purchase-todo-detail-group"
                 >
                   <button class="purchase-todo-detail-group-head" @click.stop="toggleTodoDetailGroup(activeNormalPurchaseOrderOrder, group, groupIndex)">
                     <uni-icons class="detail-group-chevron" :type="todoDetailGroupExpanded(activeNormalPurchaseOrderOrder, group, groupIndex) ? 'bottom' : 'right'" size="15" color="#475569" />
                     <text class="detail-group-name">{{ todoDetailGroupLabel(group, groupIndex) }}</text>
                     <text
                       v-if="publishGroupPriceStatus(group)"
                       :class="`detail-group-price-status ${publishGroupPriceStatus(group).key}`"
                     >
                       {{ publishGroupPriceStatus(group).label }}
                     </text>
                     <text class="detail-group-count">{{ arrayLength(todoGroupDetails(group)) }} 条明细</text>
                   </button>
                   <template v-if="todoDetailGroupExpanded(activeNormalPurchaseOrderOrder, group, groupIndex)">
                     <view v-for="(detail, detailIndex) in todoGroupDetails(group)" :key="todoDetailKey(detail, detailIndex)" class="purchase-todo-detail-row">
                       <view>
                         <text>{{ todoDetailName(detail) }}</text>
                         <text>{{ todoDetailMeta(detail) }}</text>
                       </view>
                       <view>
                         <text>{{ todoDetailSplitBasis(detail, group) }}</text>
                         <text>{{ todoDetailReceiveSite(detail, group) }}</text>
                       </view>
                     </view>
                   </template>
                 </view>
               </view>
               <view v-else class="purchase-todo-detail-empty">当前采购订单暂未返回逐条物料明细。</view>
             </template>

             <view v-if="activeNormalPurchaseOrderAction.kind === 'fulfillment' && isPurchaseOrderFollowupRow(activeNormalPurchaseOrderOrder)" class="normal-order-sheet-actions">
               <button class="normal-order-sheet-action" @click="runNormalPurchaseOrderAction('followup')">跟单</button>
               <button class="normal-order-sheet-action danger" @click="runNormalPurchaseOrderAction('exception')">异常上报</button>
             </view>
           </normal-purchase-order-status-sheet>

           <purchase-agent-quote-detail-sheet
             :visible="Boolean(activeNormalPurchaseQuoteSupplier)"
             :candidate="activeNormalPurchaseQuoteSupplier || {}"
             :detail-lines="normalPurchaseQuoteSupplierLines"
             @close="closeNormalPurchaseQuoteSupplier"
             @preview-drawing="previewNormalQuoteSupplierDrawing"
             @download-drawing="downloadNormalQuoteSupplierDrawing"
           />

           <outsource-award-todo-panel
            v-if="isOutsourceOnlyBuyer && !isZhangYaqianBuyer"
            ref="awardTodoPanel"
            collector
            :enabled="outsourceOperationsEnabled && !procurementContextError"
            @completed="handleOutsourceAwardCompleted"
            @rows-change="handleOutsourceAwardRows"
          />
        </view>

        <view v-else-if="currentMode === 'orderCenter'" class="order-page">
          <outsource-order-center v-if="isOutsourceOnlyBuyer" :role-key="roleKey" />

          <template v-else>
          <view class="order-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input
              v-model="traceQueryDraft"
              confirm-type="search"
              :placeholder="isOutsourceOnlyBuyer ? '查询项目号、模号、项目名称或委外工单' : '查询设计单、模号、采购申请、订单、零件、供应商'"
              @confirm="applyTraceQuery"
            />
            <button class="query-btn" :disabled="traceLoading" @click="applyTraceQuery">查询</button>
          </view>

          <view v-if="!isOutsourceOnlyBuyer" class="trace-filters">
            <view class="filter-row">
              <button
                v-for="option in traceViewOptions"
                :key="option.value"
                :class="filterChipClass(traceView, option.value)"
                @click="setTraceView(option.value)"
              >
                {{ option.label }}
              </button>
            </view>
            <view class="filter-row">
              <button
                v-for="option in traceShipmentOptions"
                :key="option.value"
                :class="filterChipClass(traceShipmentStatus, option.value)"
                @click="setTraceShipmentStatus(option.value)"
              >
                {{ option.label }}
              </button>
            </view>
          </view>

          <view class="trace-panel">
            <view class="trace-title-row">
              <view>
                <text class="panel-title">{{ isOutsourceOnlyBuyer ? '委外流程追踪' : '订单流程追踪' }}</text>
                <text class="panel-subtitle">{{ traceSummaryText }}</text>
              </view>
              <button class="icon-refresh app-refresh-button" :disabled="traceLoading" @click="loadTraces">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>

            <view class="trace-stats">
              <view>
                <text>流程数</text>
                <text>{{ arrayLength(traceRows) }}</text>
              </view>
              <view>
                <text>模具数</text>
                <text>{{ arrayLength(traceGroups) }}</text>
              </view>
              <view>
                <text>待处理/阻塞</text>
                <text>{{ blockerCount }}</text>
              </view>
              <view>
                <text>最新状态</text>
                <text>{{ latestTraceStatus }}</text>
              </view>
            </view>

            <view v-if="traceError" class="state-card error">{{ traceError }}</view>
            <view v-else-if="traceLoading && !arrayLength(traceRows)" class="state-card">
              正在同步订单流程...
            </view>
            <view v-else-if="!arrayLength(traceRows)" class="state-card">暂无订单流程记录。</view>
            <view v-else class="trace-body">
              <scroll-view class="trace-left" scroll-y>
                <view v-for="group in traceGroups" :key="group.key" class="trace-group">
                  <button class="trace-group-head" @click="toggleTraceGroup(group.key)">
                    <uni-icons
                      :type="expandedTraceGroups[group.key] ? 'bottom' : 'right'"
                      size="15"
                      color="#334155"
                    />
                    <text>{{ group.moldNo }}</text>
                    <text>{{ arrayLength(group.traces) }} 条流程</text>
                  </button>
                  <view v-if="expandedTraceGroups[group.key]" class="trace-orders">
                    <view
                      v-for="party in group.partyGroups"
                      :key="party.key"
                      class="trace-party"
                    >
                      <view class="trace-party-head">
                        <text>{{ party.label }}</text>
                        <text>{{ arrayLength(party.traces) }} 条</text>
                      </view>
                      <button
                        v-for="trace in party.traces"
                        :key="traceKey(trace)"
                        :class="selectedTraceKey === traceKey(trace) ? 'trace-order active' : 'trace-order'"
                        @click="selectTrace(trace)"
                      >
                        <view>
                          <text>{{ traceOrderTitle(trace) }}</text>
                          <text>{{ traceSecondary(trace) }}</text>
                        </view>
                        <text>{{ traceStatus(trace) }}</text>
                      </button>
                    </view>
                  </view>
                </view>
              </scroll-view>

              <view class="trace-detail">
                <template v-if="selectedTrace">
                  <text class="trace-detail-label">{{ traceOrderType(selectedTrace) }}</text>
                  <text class="trace-detail-title">{{ traceOrderTitle(selectedTrace) }}</text>
                  <text class="trace-detail-status">
                    {{ traceStatus(selectedTrace) }} {{ traceAction(selectedTrace) }}
                  </text>
                  <view class="trace-detail-grid">
                    <view v-for="item in traceIdentifierItems(selectedTrace)" :key="item.key">
                      <text>{{ item.label }}</text>
                      <text>{{ item.value }}</text>
                    </view>
                  </view>
                  <text class="recent-title">最近记录</text>
                  <view
                    v-for="event in traceTimeline(selectedTrace)"
                    :key="event.id"
                    class="recent-row"
                  >
                    <text>{{ event.label }}</text>
                    <text>{{ event.actionText }}</text>
                    <text>{{ event.time }}</text>
                  </view>
                </template>
              </view>
            </view>
          </view>
          </template>
        </view>

        <view v-else class="chat-page">
          <view v-if="!arrayLength(messages) && !loading" class="new-chat-home">
            <view class="new-chat-greeting">
              <text class="new-chat-title">有什么我能帮你的吗？</text>
              <view class="prompt-panel">
                <view v-for="group in purchasePromptGroups" :key="group.title" class="prompt-group">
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
                <button class="quick-action-btn" @click="openStatusPopup">
                  <uni-icons type="search" size="15" color="#475569" />
                  <text>采购状态查询</text>
                </button>
                <button class="quick-action-btn" @click="openExceptionPopup">
                  <uni-icons type="compose" size="15" color="#475569" />
                  <text>异常上报</text>
                </button>
                <button class="quick-action-btn" @click="openInventoryPopup">
                  <uni-icons type="gear" size="15" color="#475569" />
                  <text>库存查询</text>
                </button>
              </view>
              <textarea
                v-model="inputText"
                class="home-input"
                auto-height
                maxlength="-1"
                confirm-type="send"
                :placeholder="chatPlaceholder"
                placeholder-class="home-input-placeholder"
                @confirm="sendMessage"
              />
              <button class="round-send-btn" :disabled="!canSend" @click="sendMessage">
                <uni-icons type="up" size="22" color="#fff" />
              </button>
            </view>
          </view>

          <view
            v-for="(message, index) in messages"
            :id="`msg-${index}`"
            :key="messageKey(message, index)"
            :class="message.role === 'user' ? 'message-row is-user' : 'message-row'"
          >
            <view v-if="message.role !== 'user'" class="avatar">AI</view>
            <view class="message-main">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? roleLabelText : '采购助手' }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
                <text v-if="message.role === 'user'" class="me-badge">我</text>
              </view>
              <view :class="message.role === 'user' ? 'bubble user-bubble' : 'bubble ai-bubble'">
                <text v-if="message.content" class="message-text">{{ message.content }}</text>
                <view v-if="arrayLength(message.widgets)" class="message-widgets">
                  <view
                    v-for="(widget, widgetIndex) in message.widgets"
                    :key="widgetKey(widget, widgetIndex)"
                    class="widget-card"
                  >
                    <view class="widget-head">
                      <view>
                        <text class="widget-title">{{ widgetTitle(widget) }}</text>
                        <text v-if="widgetSubtitle(widget)" class="widget-subtitle">
                          {{ widgetSubtitle(widget) }}
                        </text>
                      </view>
                    </view>
                    <view v-if="arrayLength(widgetBadges(widget))" class="widget-badges">
                      <text v-for="badge in widgetBadges(widget)" :key="badge">{{ badge }}</text>
                    </view>
                    <view v-if="arrayLength(widgetStats(widget))" class="widget-stats">
                      <view v-for="stat in widgetStats(widget)" :key="stat.label">
                        <text>{{ stat.label }}</text>
                        <text>{{ stat.value }}</text>
                      </view>
                    </view>
                    <button class="widget-action-btn" @click="handleWidgetAction(widget)">
                      {{ widgetActionLabel(widget) }}
                    </button>
                  </view>
                </view>
              </view>
              <view v-if="arrayLength(message.uiActions)" class="message-action-list">
                <button
                  v-for="(action, actionIndex) in message.uiActions"
                  :key="action.id || `${action.actionType || 'action'}-${actionIndex}`"
                  class="message-action-button"
                  @click="handleAiUiAction(action, message, index)"
                >
                  <text>{{ action.title || action.label || '打开业务操作' }}</text>
                  <text v-if="action.description">{{ action.description }}</text>
                </button>
              </view>
              <outsource-interaction-panel
                v-if="isOutsourceOnlyBuyer && message.interaction"
                :interaction="message.interaction"
                :session-id="sessionId"
                :enabled="outsourceOperationsEnabled && !procurementContextError"
                @session-updated="applySession"
              />
            </view>
          </view>
          <view id="bottom-anchor" class="bottom-anchor" />
        </view>
      </view>
    </scroll-view>

    <view v-if="currentMode === 'chat' && arrayLength(messages)" class="input-bar">
      <view class="quick-action-row chat-quick-action-row">
        <button class="quick-action-btn" @click="openStatusPopup">
          <uni-icons type="search" size="15" color="#475569" />
          <text>采购状态查询</text>
        </button>
        <button class="quick-action-btn" @click="openExceptionPopup">
          <uni-icons type="compose" size="15" color="#475569" />
          <text>异常上报</text>
        </button>
        <button class="quick-action-btn" @click="openInventoryPopup">
          <uni-icons type="gear" size="15" color="#475569" />
          <text>库存查询</text>
        </button>
      </view>
      <view class="textbox">
        <textarea
          v-model="inputText"
          class="message-input"
          auto-height
          maxlength="-1"
          confirm-type="send"
          :placeholder="chatPlaceholder"
          placeholder-class="message-input-placeholder"
          @confirm="sendMessage"
        />
      </view>
      <button class="round-send-btn chat-round-send" :disabled="!canSend" @click="sendMessage">
        <uni-icons type="up" size="22" color="#fff" />
      </button>
    </view>

    <procurement-amount-tree-popup ref="amountTreePopup" />

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">{{ roleLabelText }}</text>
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
        <scroll-view class="drawer-content-scroll" scroll-y>
          <procurement-project-tree
            :role-key="roleKey"
            :tree="projectTree"
            :loading="projectTreeLoading"
            :error="projectTreeError"
            :active-session-id="sessionId"
            :opening-key="projectOpeningKey"
            @refresh="loadProjectTree(true)"
            @open-session="openProjectBusinessSession"
          />
          <view class="drawer-section">
            <view class="drawer-section-title">
              <uni-icons type="chatbubble" size="17" color="#64748b" />
              <text>历史记录</text>
            </view>
            <view v-if="historyLoading" class="session-empty">正在读取历史...</view>
            <view v-else-if="!arrayLength(localSessions)" class="session-empty">暂无历史会话</view>
            <template v-else>
              <view
                v-for="item in localSessions"
                :key="item.sessionId"
                :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'"
                @click="openHistorySession(item)"
              >
                <view class="session-item-main">
                  <text class="session-title">{{ item.title }}</text>
                  <text class="session-time">{{ item.timeLabel }}</text>
                </view>
                <button class="session-delete" @click.stop="deleteHistorySession(item)">
                  <uni-icons type="trash" size="16" color="#94a3b8" />
                </button>
              </view>
            </template>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="statusPopup" type="center">
      <view class="query-popup status-query-popup">
        <view class="popup-head">
          <text>采购状态查询</text>
          <button @click="closeStatusPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="popup-row">
          <input v-model="statusQuery" placeholder="输入模号、申请单或订单号" />
          <button :disabled="statusQuerying" @click="submitStatusQuery">{{ statusQuerying ? '查询中...' : '查询' }}</button>
        </view>
        <view class="status-query-filters">
          <text>发货状态</text>
          <picker :range="statusShipmentOptions" range-key="label" :value="statusShipmentIndex" @change="onStatusShipmentChange">
            <view class="status-query-picker">{{ selectedStatusShipment.label }}</view>
          </picker>
          <text v-if="statusQuerying" class="status-query-loading">查询中...</text>
        </view>
        <view v-if="statusQueryError" class="status-query-error">{{ statusQueryError }}</view>
        <view v-if="statusQueryResult" class="status-query-result">
          <view class="status-query-heading">
            <text>采购订单状态</text>
            <text>{{ statusQuery.trim() }}</text>
          </view>
          <view class="status-query-summary">
            <view><text>关联订单</text><text>{{ arrayLength(statusOrderRows) }}</text></view>
            <view><text>已发货</text><text>{{ statusShippedCount }}</text></view>
            <view><text>未发货</text><text>{{ statusNotShippedCount }}</text></view>
          </view>
          <view v-if="arrayLength(statusOrderRows)" class="status-order-list">
            <view v-for="row in statusOrderRows" :key="row.key" class="status-order-card">
              <view class="status-order-main">
                <text>{{ row.title }}</text>
                <text>{{ row.typeLabel }}</text>
              </view>
              <view class="status-order-state">
                <text>{{ row.shipmentLabel }}</text>
                <text>{{ row.statusLabel }}</text>
              </view>
              <text v-if="row.secondaryText">{{ row.secondaryText }}</text>
              <text v-if="row.actionText">{{ row.actionText }}</text>
            </view>
          </view>
          <view v-else class="status-query-empty">未查询到该模具号、申请单或订单号下的采购订单状态。</view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="inventoryPopup" type="center">
      <view class="query-popup">
        <view class="popup-head">
          <text>库存查询</text>
          <button @click="closeInventoryPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="popup-row">
          <input v-model="inventoryQuery" placeholder="输入物料、模具号或仓库" />
          <button @click="submitInventoryQuery">查询</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="exceptionPopup" type="center">
      <view class="form-popup">
        <view class="popup-head">
          <text>采购异常上报</text>
          <button @click="closeExceptionPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="form-grid">
          <label>
            <text>异常类型</text>
            <picker
              :range="exceptionTypeOptions"
              range-key="label"
              :value="exceptionTypeIndex"
              @change="onExceptionTypeChange"
            >
              <view class="picker-value">{{ selectedExceptionType.label }}</view>
            </picker>
          </label>
          <label>
            <text>严重程度</text>
            <picker
              :range="exceptionLevelOptions"
              range-key="label"
              :value="exceptionLevelIndex"
              @change="onExceptionLevelChange"
            >
              <view class="picker-value">{{ selectedExceptionLevel.label }}</view>
            </picker>
          </label>
          <label>
            <text>采购单号</text>
            <input v-model="exceptionForm.purchaseOrderNo" placeholder="可选" />
          </label>
          <label>
            <text>申请单号</text>
            <input v-model="exceptionForm.requestNo" placeholder="可选" />
          </label>
          <label>
            <text>项目号</text>
            <input v-model="exceptionForm.projectNo" placeholder="可选" />
          </label>
          <label>
            <text>模具号</text>
            <input v-model="exceptionForm.moldNo" placeholder="可选" />
          </label>
          <label>
            <text>零件号</text>
            <input v-model="exceptionForm.partNo" placeholder="可选" />
          </label>
          <label>
            <text>影响范围</text>
            <input v-model="exceptionForm.affectedResource" placeholder="供应商/物料/订单" />
          </label>
          <label>
            <text>影响数量</text>
            <input v-model="exceptionForm.affectedQty" type="number" placeholder="可选" />
          </label>
          <label>
            <text>单位</text>
            <input v-model="exceptionForm.unit" placeholder="件" />
          </label>
          <label class="form-wide">
            <text>异常描述</text>
            <textarea
              v-model="exceptionForm.description"
              auto-height
              maxlength="-1"
              placeholder="描述异常现象、影响和需要跟进的事项"
            />
          </label>
        </view>
        <button class="primary-wide-btn" :disabled="exceptionSubmitting" @click="submitExceptionReport">
          {{ exceptionSubmitting ? '提交中...' : '提交异常上报' }}
        </button>
      </view>
    </uni-popup>

    <uni-popup ref="priceApprovalPopup" type="bottom">
      <view class="form-popup compact-form-popup mobile-price-approval-popup">
        <view class="popup-head">
          <view class="quote-compare-title">
            <text>{{ priceApprovalIsSubmissionMode ? '多供应商价格对比' : '报价审批详情' }}</text>
            <text>{{ priceApprovalDocumentNo }}</text>
          </view>
          <button @click="closePriceApprovalPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="approval-target" v-if="priceApprovalTarget">
          <text>{{ priceApprovalIsSubmissionMode ? '正式报价送审' : '报价审批已提交' }}</text>
          <text>{{ priceApprovalIsSubmissionMode ? priceApprovalSubmissionGuidance : '当前报价审批已提交，等待审批结果。' }}</text>
        </view>
        <view v-if="priceApprovalPreviewLoading" class="price-approval-read-state loading">正在读取 ERP 最新报价和明细...</view>
        <view v-else-if="priceApprovalPreviewError" class="price-approval-read-state error">{{ priceApprovalPreviewError }}</view>
        <view v-if="priceApprovalOrderError" class="price-approval-read-state error">{{ priceApprovalOrderError }}</view>
        <view class="quote-compare-summary">
          <text>已收报价 {{ priceApprovalQuotedCount }} / {{ arrayLength(priceApprovalQuoteCandidates) }} 家</text>
          <text>明细 {{ arrayLength(priceApprovalFormLines) }} 条</text>
          <text>最低总报价 {{ priceApprovalLowestPrice }}</text>
        </view>
        <view v-if="arrayLength(priceApprovalQuotedCandidates)" class="quote-candidate-list compact">
          <text class="form-section-title">已报价供应商</text>
          <view
            v-for="candidate in priceApprovalQuotedCandidates"
            :key="candidate.key"
            class="quote-candidate"
          >
            <view>
              <text>{{ candidate.supplierName }}</text>
              <text>{{ candidate.deliveryLabel }}</text>
            </view>
            <view class="quote-candidate-price">
              <text>{{ candidate.priceLabel }}</text>
              <text>{{ candidate.taxLabel }} · {{ candidate.deliveryLabel }}</text>
            </view>
          </view>
        </view>
        <label v-if="priceApprovalIsSubmissionMode" class="form-field price-approval-approver-field">
          <text>价格审批人 *</text>
          <picker
            :disabled="priceApprovalApproversLoading"
            :range="priceApprovalApproverLabels"
            :value="priceApprovalApproverIndex"
            @change="selectPriceApprovalApprover"
          >
            <view :class="['picker-value', { placeholder: !priceApprovalApproverId }]">
              {{ priceApprovalApproverDisplay }}
              <uni-icons type="bottom" size="15" color="#64748b" />
            </view>
          </picker>
          <text v-if="priceApprovalApproversError" class="form-error-text">{{ priceApprovalApproversError }}</text>
        </label>
        <view class="mobile-price-approval-lines">
          <text class="form-section-title">审批明细</text>
          <view v-for="(line, index) in priceApprovalFormLines" :key="`${line.requestDetailId}-${index}`" class="mobile-price-approval-line">
            <view class="mobile-price-approval-line-head">
              <view>
                <text>{{ line.materialName }}</text>
                <text>{{ line.specification }}</text>
              </view>
              <text>数量 {{ line.quantity }}</text>
            </view>
            <view class="mobile-price-approval-drawing">
              <text :class="todoDetailDrawingClass(line)">{{ todoDetailDrawingLabel(line) }}</text>
              <text v-if="todoDetailDrawingSourceLabel(line)" class="mobile-price-approval-drawing-source">
                {{ todoDetailDrawingSourceLabel(line) }}
              </text>
              <button v-if="todoDetailDrawingCanPreview(line)" @click.stop="previewTodoDetailDrawing(line)">
                <uni-icons type="eye" size="14" color="#2563eb" />
                <text>预览</text>
              </button>
              <button v-if="todoDetailDrawingCanDownload(line)" @click.stop="downloadTodoDetailDrawing(line)">
                <uni-icons type="download" size="14" color="#2563eb" />
                <text>下载</text>
              </button>
            </view>
            <view class="mobile-price-approval-reference">
              <text>最低单价 {{ line.quotedUnitPrice || '-' }}</text>
              <text>最低供应商 {{ line.lowestSupplierName }}</text>
            </view>
            <view class="mobile-price-approval-internal">内部核算单价：{{ line.internalAccountingUnitPrice || '-' }}</view>
            <view class="mobile-price-matrix">
              <view v-for="quote in priceApprovalLineQuotes(line)" :key="`${line.requestDetailId}-${quote.key}`" class="mobile-price-matrix-item">
                <text>{{ quote.supplierName }}</text>
                <text :class="{ lowest: quote.isLowest }">{{ quote.unitPriceLabel }}</text>
              </view>
            </view>
          </view>
        </view>
        <label v-if="priceApprovalIsSubmissionMode" class="form-field">
          <text>审批备注</text>
          <textarea
            v-model="priceApprovalReason"
            auto-height
            maxlength="-1"
            placeholder="可补充价格审批说明"
          />
        </label>
        <button v-if="priceApprovalIsSubmissionMode" class="primary-wide-btn" :disabled="!priceApprovalCanSubmit" @click="submitPriceApprovalConfirm">
          {{ priceApprovalSubmitting ? '提交中...' : '提交价格审批' }}
        </button>
      </view>
    </uni-popup>

    <uni-popup ref="publishInquiryPopup" type="bottom">
      <view class="form-popup split-workbench-popup">
        <scroll-view scroll-y class="split-workbench-scroll">
          <purchase-agent-split-workbench
            :can-claim="publishInquiryCanClaim"
            :can-process="publishInquiryCanProcess"
            :claiming="publishInquiryClaiming"
            :detail-count="publishInquiryDetailCount"
            :expanded-groups="expandedPublishGroups"
            :flow-label="publishInquiryFlowLabel"
            :groups="publishInquiryGroups"
            :hint="publishInquiryPopupHint"
            :is-steel="publishInquiryIsSteel"
            :no-split-receive-site-id="steelNoSplitReceiveSiteId"
            :quote-ttl-hours="publishInquiryQuoteTtlHours"
            :receive-sites="receiveSiteOptions"
            :refreshing="publishInquiryRefreshing"
            :show-drawing-column="!publishInquiryIsSteel"
            :steel-error="steelSplitModePreviewError"
            :steel-loading="steelSplitModePreviewLoading"
            :steel-mode="steelSplitMode"
            :steel-mode-locked="publishInquirySteelModeLocked"
            :steel-preview="steelSplitModePreview"
            :split-adjustment-id="splitAdjustmentId"
            :split-adjustment-status="splitAdjustmentStatus"
            :saved-adjustment-ready="savedAdjustmentReady"
            :adjustment-blocks-system-confirm="splitAdjustmentBlocksSystemConfirm"
            :pending-claim="publishInquiryPendingClaim"
            :status-label="publishInquiryStatusLabel"
            :submitting="publishInquirySubmitting"
            :confirm-label="publishInquiryConfirmLabel"
            :title="publishInquiryPopupTitle"
            @claim="claimPublishInquiryRequest"
            @close="closePublishInquiryPopup"
            @download="downloadTodoDetailDrawing"
            @maintain="openSplitAdjustment(publishInquiryTarget)"
            @preview="previewTodoDetailDrawing"
            @refresh="refreshPublishSplitDetail"
            @select-no-split-site="selectSteelNoSplitReceiveSite"
            @select-site="handleInlineSelectSite"
            @select-steel-mode="selectSteelSplitMode"
            @submit="submitPublishInquiry"
            @toggle-group="handleInlineToggleGroup"
          />
        </scroll-view>
      </view>
    </uni-popup>

    <purchase-agent-split-adjustment
      v-if="splitAdjustmentTarget"
      :request-id="splitAdjustmentTarget.requestId"
      :task-id="splitAdjustmentTarget.taskId"
      :split-mode="splitAdjustmentTarget.splitMode"
      :expected-split-mode-version="splitAdjustmentTarget.expectedSplitModeVersion"
      @close="closeSplitAdjustment"
      @saved="handleSplitAdjustmentSaved"
    />

    <uni-popup ref="approvalPopup" type="bottom">
      <view class="manager-approval-popup">
        <view class="manager-approval-popup-head">
          <view>
            <text>审批详情</text>
            <text>{{ selectedApproval ? approvalNo(selectedApproval) : '' }}</text>
          </view>
          <button @click="closeApprovalDetail">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="manager-approval-popup-scroll">
          <view v-if="approvalDetailLoading" class="manager-approval-state">正在读取审批详情...</view>
          <view v-else>
            <view v-if="arrayLength(approvalDetailEntries)" class="manager-approval-detail-grid">
              <view v-for="entry in approvalDetailEntries" :key="entry.key">
                <text>{{ entry.label }}</text>
                <text>{{ entry.value }}</text>
              </view>
            </view>
            <view v-if="arrayLength(approvalDetailRows)" class="manager-approval-detail-rows">
              <text class="manager-approval-detail-title">明细</text>
              <view v-for="(row, index) in approvalDetailRows.slice(0, 20)" :key="index">
                <text>{{ approvalDetailRowText(row) }}</text>
              </view>
            </view>
            <textarea
              v-model="approvalComment"
              class="manager-approval-comment"
              auto-height
              maxlength="500"
              placeholder="审批意见（驳回时请填写）"
            />
          </view>
        </scroll-view>
        <view class="manager-approval-actions">
          <button class="reject" :disabled="approvalDetailLoading || approvalSubmitting" @click="submitApproval('reject')">驳回</button>
          <button class="approve" :disabled="approvalDetailLoading || approvalSubmitting" @click="submitApproval('approve')">
            {{ approvalSubmitting ? '提交中...' : '批准' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="supplierExceptionConfirmPopup" type="center" :is-mask-click="false" @change="handleSupplierExceptionConfirmChange">
      <view class="supplier-exception-confirm-dialog">
        <text class="supplier-exception-confirm-title">{{ supplierExceptionConfirmTitle }}</text>
        <text class="supplier-exception-confirm-content">{{ supplierExceptionConfirmContent }}</text>
        <view class="supplier-exception-confirm-actions">
          <button class="cancel" @click="settleSupplierExceptionConfirmation(false)">取消</button>
          <button class="confirm" @click="settleSupplierExceptionConfirmation(true)">确认</button>
        </view>
      </view>
    </uni-popup>

    <view v-if="activeOutsourceQuoteRow" class="outsource-quote-layer" @touchmove.stop.prevent>
      <view class="outsource-quote-mask"></view>
      <view class="outsource-quote-content">
        <outsource-final-price-sheet
          v-if="activeOutsourceQuoteRow.mode === 'final_price'"
          :inquiry-id="activeOutsourceQuoteRow.inquiryId"
          @close="closeOutsourceQuoteSheet"
          @completed="handleOutsourceFinalPriceCompleted"
        />
        <outsource-buyer-quote-sheet
          v-else
          :inquiry-id="activeOutsourceQuoteRow.inquiryId"
          :project-id="activeOutsourceQuoteRow.projectId"
          :reference-total-amount="activeOutsourceQuoteRow.referenceTotalAmount"
          :initial-mode="activeOutsourceQuoteRow.mode"
          @close="closeOutsourceQuoteSheet"
          @completed="handleOutsourceQuoteSheetCompleted"
        />
      </view>
    </view>

    <purchase-manual-dispatch-sheet
      :order-id="manualDispatchTargetOrderId"
      :open-request="manualDispatchOpenRequest"
      @updated="handleManualDispatchUpdated"
    />
    <drawing-preview-dialog ref="drawingPreviewDialog" />
  </view>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS, STORAGE_KEY_USER_INFO } from '../constants/app'
import { procurementAiGuard } from '../router/guard'
import { purchaseAiWorkbenchApi } from '../api/purchase/aiWorkbench'
import { purchaseManagerAiConversationApi } from '../api/purchase/managerAiConversation'
import {
  isProcurementProjectSessionSummary,
  procurementProjectTreeApi
} from '../api/purchase/procurementProjectTree'
import { procurementRoleContextApi } from '../api/purchase/procurementRoleContext'
import { outsourceScopeApi } from '../api/purchase/outsourceScope'
import { agentNotificationApi } from '../api/common/agentNotification'
import { useToast } from '../hooks/useToast'
import { useProcurementProjectTree } from '../hooks/useProcurementProjectTree'
import { AI_ACTION_FALLBACK_MESSAGE, executeAiAction } from '../services/aiActionRouter'
import { openAiNotification } from '../services/aiNotificationRouter'
import PurchaseAgentSplitWorkbench from '../../../components/purchase-agent-split-workbench/purchase-agent-split-workbench.vue'
import PurchaseAgentSplitAdjustment from '../../../components/purchase-agent-split-adjustment/purchase-agent-split-adjustment.vue'
import PurchaseAgentQuoteStatus from '../../../components/purchase-agent-quote-status/purchase-agent-quote-status.vue'
import PurchaseAgentQuoteDetailSheet from '../../../components/purchase-agent-quote-detail-sheet/purchase-agent-quote-detail-sheet.vue'
import PurchaseManualDispatchSheet from '../../../components/purchase-manual-dispatch-sheet/purchase-manual-dispatch-sheet.vue'
import NormalPurchaseOrderStatusSheet from '../../../components/purchase/NormalPurchaseOrderStatusSheet.vue'
import PurchaseTodoSummaryPanel from '../../../components/purchase/workbench/PurchaseTodoSummaryPanel.vue'
import DrawingPreviewDialog from '../../../components/drawing-preview-dialog/drawing-preview-dialog.vue'
import {
  splitGroupDisplayName as splitGroupDisplayLabel,
  splitGroupPriceStatus as splitGroupPricePresentation
} from '../api/purchase/splitGroupDisplayAdapter'
import {
  buildQuoteCompareButtonState,
  formalQuoteDispatches,
  hasCompleteFormalQuoteCandidate,
  quoteReplySummaryCount
} from '../utils/purchaseQuoteCompare'
import OutsourceInteractionPanel from '../../../components/purchase/OutsourceInteractionPanel.vue'
import OutsourceAwardTodoPanel from '../../../components/purchase/OutsourceAwardTodoPanel.vue'
import OutsourceBuyerQuoteTodoPanel from '../../../components/purchase/OutsourceBuyerQuoteTodoPanel.vue'
import OutsourceOrderCenter from '../../../components/purchase/OutsourceOrderCenter.vue'
import OutsourceBuyerQuoteSheet from '../../../components/entrust/OutsourceBuyerQuoteSheet.vue'
import OutsourceFinalPriceSheet from '../../../components/entrust/OutsourceFinalPriceSheet.vue'
import RoleAiWorkbenchHeader from '../../../components/ai/RoleAiWorkbenchHeader.vue'
import ProcurementProjectTree from '../../../components/ai/ProcurementProjectTree.vue'
import ProcurementAmountTreePopup from '../../../components/ai/ProcurementAmountTreePopup.vue'
import {
  drawingFileNameFromDisposition,
  drawingAuthHeader,
  drawingResourceMimeType,
  drawingResourcePreviewUrl,
  isPdfDrawingResource,
  drawingResourceText,
  fetchDrawingPreviewResource,
  isDxfDrawingResource,
  isImageDrawingResource,
  resolveDrawingFileUrl
} from '../../../utils/drawingPreviewResource'
import {
  normalizeSupplierExceptionCards as normalizeProductionExceptionCards,
  supplierExceptionDecisionOptions as importedSupplierExceptionDecisionOptions,
  supplierExceptionDecisionLabel,
  supplierExceptionSettlementMode
} from '../../../utils/supplierException'
import {
  purchaseStatusDisplayLabel,
  buildPurchaseQuoteReminder,
  createPurchaseTodoCard,
  filterPurchaseTodoCards,
  mergePurchaseTodoCards,
  outsourceFlowPresentation,
  purchaseResponsibilityPresentation,
  sortPurchaseTodoCards
} from '../utils/purchaseTodoDisplay'
import {
  normalizePurchaseWorkbenchViewState,
  parsePurchaseWorkbenchViewState,
  purchaseWorkbenchViewStateKey,
  serializePurchaseWorkbenchViewState
} from '../utils/purchaseWorkbenchViewState.js'
import {
  mergePurchaseQuoteDetailSnapshot
} from '../utils/purchaseQuoteDetailHydration.js'
import {
  normalPurchaseOrderActionMeta,
  normalPurchaseOrderStatusKey as resolveNormalPurchaseOrderStatusKey,
  resolveNormalPurchaseOrderAction as resolveNormalPurchaseOrderActionByStatus
} from '../utils/normalPurchaseOrderStatus.js'

const roleKey = ref('purchase_user')
const purchaseTodoSummaryPanel = ref(null)
// keep purchase workbench in legacy/mobile list mode for now
// (the current v2 panel path is behind a web-focused implementation and hides the mobile list)
const purchaseWorkbenchSummaryV2Enabled = ref(false)
const drawingPreviewDialog = ref(null)
const drawingOrderDetailCache = new Map()
const drawingOrderDetailVersion = ref(0)
const purchaseQuoteDetailCache = new Map()
const purchaseQuoteDetailRequests = new Map()
const purchaseQuoteDetailLoading = ref({})
const purchaseQuoteDetailErrors = ref({})
const purchaseQuoteDetailVersion = ref(0)
const {
  projectTree,
  projectTreeLoading,
  projectTreeError,
  loadProjectTree
} = useProcurementProjectTree(roleKey)
const isPurchaseManager = computed(() => roleKey.value === 'purchase_manager')
const procurementContext = ref(null)
const procurementContextLoading = ref(false)
const procurementContextError = ref('')
const isOutsourceOnlyBuyer = computed(() => Boolean(procurementContext.value?.isOutsourceOnlyBuyer))
function isZhangYaqianName(value = {}) {
  const source = record(value)
  return [
    source.userName,
    source.user_name,
    source.displayName,
    source.display_name,
    source.nickName,
    source.nick_name,
    source.realName,
    source.real_name,
    source.name
  ].some((item) => firstText(item) === '张亚倩')
}
const isZhangYaqianBuyer = computed(() => (
  isZhangYaqianName(procurementContext.value) ||
  isZhangYaqianName(uni.getStorageSync(STORAGE_KEY_USER_INFO) || {})
))
const procurementAllowedSkills = computed(() => Array.isArray(procurementContext.value?.allowedSkills) ? procurementContext.value.allowedSkills : [])
const outsourceOperationsEnabled = computed(() => (
  isOutsourceOnlyBuyer.value &&
  procurementContext.value?.roleAvailable === true &&
  procurementContext.value?.capabilities?.outsourceManagement === true &&
  procurementAllowedSkills.value.includes('outsource_query')
))
const roleLabelText = computed(() => {
  if (isPurchaseManager.value) return '采购主管'
  return isOutsourceOnlyBuyer.value ? '委外采购人员' : '采购人员'
})
const localSessionsKey = computed(() => `${roleKey.value}_ai_conversation_sessions`)

function purchaseWorkbenchViewStateStorageKey() {
  return purchaseWorkbenchViewStateKey(uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}, roleKey.value)
}

function purchaseWorkbenchViewStateSnapshot() {
  return normalizePurchaseWorkbenchViewState({
    currentMode: currentMode.value,
    activeTodoTab: activeTodoTab.value,
    workbenchMoldNoSearch: workbenchMoldNoSearch.value,
    workbenchStatusIndex: workbenchStatusIndex.value,
    expandedWorkbenchGroups: expandedWorkbenchGroups.value,
    expandedWorkbenchRows: expandedWorkbenchRows.value,
    expandedTodoDetails: expandedTodoDetails.value,
    expandedTodoDetailGroups: expandedTodoDetailGroups.value,
    expandedPublishGroups: expandedPublishGroups.value,
    supplierExceptionExpanded: supplierExceptionExpanded.value,
    supplierExceptionFilter: supplierExceptionFilter.value,
    drawingAnomalyExpanded: drawingAnomalyExpanded.value,
    traceQuery: traceQuery.value,
    traceQueryDraft: traceQueryDraft.value,
    traceView: traceView.value,
    traceShipmentStatus: traceShipmentStatus.value,
    expandedTraceGroups: expandedTraceGroups.value,
    selectedTraceKey: selectedTraceKey.value
  })
}

function persistPurchaseWorkbenchViewStateNow() {
  if (!purchaseWorkbenchViewStateReady.value) return
  try {
    uni.setStorageSync(
      purchaseWorkbenchViewStateStorageKey(),
      serializePurchaseWorkbenchViewState(purchaseWorkbenchViewStateSnapshot())
    )
  } catch (error) {
    console.warn('[purchase-ai] unable to persist workbench view state', error)
  }
}

function schedulePurchaseWorkbenchViewStatePersist() {
  if (!purchaseWorkbenchViewStateReady.value) return
  if (purchaseWorkbenchViewStateTimer) clearTimeout(purchaseWorkbenchViewStateTimer)
  purchaseWorkbenchViewStateTimer = setTimeout(() => {
    purchaseWorkbenchViewStateTimer = null
    persistPurchaseWorkbenchViewStateNow()
  }, 120)
}

function restorePurchaseWorkbenchViewState() {
  try {
    const raw = uni.getStorageSync(purchaseWorkbenchViewStateStorageKey())
    const state = parsePurchaseWorkbenchViewState(raw)
    currentMode.value = state.currentMode
    activeTodoTab.value = state.activeTodoTab
    workbenchMoldNoSearch.value = state.workbenchMoldNoSearch
    workbenchMoldNoSearchDraft.value = state.workbenchMoldNoSearch
    workbenchStatusIndex.value = state.workbenchStatusIndex
    expandedWorkbenchGroups.value = state.expandedWorkbenchGroups
    expandedWorkbenchRows.value = state.expandedWorkbenchRows
    expandedTodoDetails.value = state.expandedTodoDetails
    expandedTodoDetailGroups.value = state.expandedTodoDetailGroups
    expandedPublishGroups.value = state.expandedPublishGroups
    supplierExceptionExpanded.value = state.supplierExceptionExpanded
    supplierExceptionFilter.value = state.supplierExceptionFilter
    drawingAnomalyExpanded.value = state.drawingAnomalyExpanded
    traceQuery.value = state.traceQuery
    traceQueryDraft.value = state.traceQueryDraft || state.traceQuery
    traceView.value = state.traceView
    traceShipmentStatus.value = state.traceShipmentStatus
    expandedTraceGroups.value = state.expandedTraceGroups
    selectedTraceKey.value = state.selectedTraceKey
  } catch (error) {
    console.warn('[purchase-ai] unable to restore workbench view state', error)
  } finally {
    purchaseWorkbenchViewStateReady.value = true
  }
}

const traceViewOptions = [
  { label: '全部订单', value: 'all' },
  { label: '进行中', value: 'active' },
  { label: '已完成对账', value: 'reconciled' }
]
const traceShipmentOptions = [
  { label: '全部发货', value: 'all' },
  { label: '已发货', value: 'shipped' },
  { label: '未发货', value: 'not_shipped' }
]
const statusShipmentOptions = [
  { label: '全部', value: 'all' },
  { label: '已发货', value: 'shipped' },
  { label: '未发货', value: 'not_shipped' }
]
const exceptionTypeOptions = [
  { label: '采购交期异常', value: 'purchase_delay' },
  { label: '供应商报价异常', value: 'purchase_quote_issue' },
  { label: '采购质量异常', value: 'purchase_quality_issue' },
  { label: '供应商响应异常', value: 'supplier_response_issue' },
  { label: '物料短缺', value: 'material_short' },
  { label: '其他采购异常', value: 'purchase_issue' }
]
const exceptionLevelOptions = [
  { label: '普通', value: 'normal' },
  { label: '紧急', value: 'urgent' },
  { label: '严重', value: 'critical' }
]
const defaultBuyerReceiveSites = [
  { receiveSiteId: 2, receiveSiteName: '江苏', receiveSiteType: 'outsource', receiveSiteTypeLabel: '委外点', receiveAddressSnapshot: '江苏' },
  { receiveSiteId: 1, receiveSiteName: '青岛', receiveSiteType: 'factory', receiveSiteTypeLabel: '本厂', receiveAddressSnapshot: '青岛' }
]
const basePurchasePromptGroups = [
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
const outsourcePurchasePromptGroups = [
  {
    title: '委外项目',
    prompts: [
      '查看全部委外项目',
      '查询指定委外工单和批次进度',
      '查看 M250238-P4 的委外流程',
      '有哪些委外项目存在交付风险？'
    ]
  },
  {
    title: '委外跟进',
    prompts: [
      '有哪些委外异常需要处理？',
      '催一下加工商确认交期',
      '汇总当前加工商匹配和接单情况',
      '查看需要发料或补料的委外任务'
    ]
  }
]
const OUTSOURCE_TODO_ACTIONS = {
  outsource_confirmation: 'outsource.inquiry.open',
  outsource_material_supply_task: 'outsource.material_ship.open',
  outsource_exception: 'outsource.exception.open',
  outsource_project_decision_needed: 'outsource.project.open'
}
const PURCHASE_WORKBENCH_LIST_PARAMS = Object.freeze({
  pageNum: 1,
  pageSize: 100,
  todoOnly: true
})
const PURCHASE_WORKBENCH_PAGE_ROUTE = 'pages/purchase/aiConversation/index'
const PURCHASE_WORKBENCH_REQUEST_TIMEOUT = 30000
const PURCHASE_WORKBENCH_REFRESH_INTERVAL = 45000
const toast = useToast()

const currentMode = ref('todo')
const activeTodoTab = ref('workbench')
let workbenchRefreshTimer = null
let workbenchRefreshInFlight = false
let workbenchSearchTimer = null
const splitWorkbenchDetailCache = new Map()
const sessionId = ref('')
const residentSessionId = ref('')
const sessionState = ref({})
const roleNotifications = ref([])
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const initialized = ref(false)
let purchasePageInitialization = null
const pendingDeepLinkPrompt = ref('')
const scrollIntoView = ref('')

const sessionDrawer = ref(null)
const statusPopup = ref(null)
const inventoryPopup = ref(null)
const exceptionPopup = ref(null)
const priceApprovalPopup = ref(null)
const publishInquiryPopup = ref(null)
const approvalPopup = ref(null)
const supplierExceptionConfirmPopup = ref(null)
const supplierExceptionConfirmTitle = ref('')
const supplierExceptionConfirmContent = ref('')
let supplierExceptionConfirmResolver = null
const amountTreePopup = ref(null)

const statusQuery = ref('')
const statusShipmentIndex = ref(0)
const statusQueryResult = ref(null)
const statusQueryError = ref('')
const statusQuerying = ref(false)
const inventoryQuery = ref('')
const exceptionTypeIndex = ref(0)
const exceptionLevelIndex = ref(0)
const exceptionSubmitting = ref(false)
const exceptionForm = ref(defaultExceptionForm())

const erpTodoRows = ref([])
const purchaseWorkbenchSourceRows = ref([])
const todoLoading = ref(false)
const purchaseWorkbenchPage = ref(1)
const purchaseWorkbenchHasMore = ref(false)
const purchaseWorkbenchLoadingMore = ref(false)
const awardTodoPanel = ref(null)
const buyerQuoteTodoPanel = ref(null)
const purchaseTodoDetailPopup = ref(null)
const activeNormalPurchaseOrder = ref(null)
const activeNormalPurchaseQuoteSupplier = ref(null)
const activeNormalPurchaseQuoteSupplierOwner = ref(null)
const normalPurchaseQuoteSubmitting = ref(false)
const normalPurchaseQuoteRemindingKey = ref('')
const normalPurchaseOrderSheetError = ref('')
const normalPurchaseDeliveryInstruction = ref(null)
const normalPurchaseDeliveryInstructionLoading = ref(false)
const normalPurchaseDeliveryInstructionError = ref('')
const normalPurchaseDeliveryInstructionSaving = ref(false)
const normalPurchaseDeliveryAddressDialogOpen = ref(false)
const normalPurchaseDeliveryAddressDraft = ref('')
const activeOutsourceQuoteRow = ref(null)
const normalPurchaseTodoQuery = ref('')
const normalPurchaseTodoResponsibility = ref('all')
const outsourcePurchaseTodoQuery = ref('')
const outsourcePurchaseTodoResponsibility = ref('all')
const purchaseTodoDetailTab = ref('overview')
const activePurchaseTodoCard = ref(null)
const outsourcePendingRows = ref([])
const outsourceAwardRows = ref([])
const todoError = ref('')
const workbenchMoldNoSearchDraft = ref('')
const workbenchMoldNoSearch = ref('')
const workbenchStatusIndex = ref(0)
const supplierExceptionRows = ref([])
const supplierExceptionArchivedRows = ref([])
const supplierExceptionLoading = ref(false)
const supplierExceptionError = ref('')
const supplierExceptionExpanded = ref(false)
const supplierExceptionFilter = ref('active')
const supplierExceptionDetail = ref(null)
const supplierExceptionArchiveReason = ref('')
const supplierExceptionActionSubmitting = ref(false)
const supplierExceptionDraft = ref({
  decision: 'replacement',
  decisionLabel: '换货/补料',
  deliveryDate: '',
  amountNegotiationEnabled: true,
  taxIncluded: true,
  currency: 'CNY',
  overallAmount: '',
  question: '',
  supplierVisibleRemark: '',
  internalRemark: '',
  lineItems: []
})
const qualityDispatchRows = ref([])
const qualityDispatchLoading = ref(false)
const qualityDispatchError = ref('')
const qualityDispatchSignalVisible = computed(() => roleNotifications.value.some(isQualityDispatchNotification))
const qualityDispatchDetail = ref(null)
const qualityNegotiationTarget = ref(null)
const qualityNegotiationQuestion = ref('')
const qualityNegotiationSubmitting = ref(false)
const drawingAnomalyRows = ref([])
const drawingAnomalyLoading = ref(false)
const drawingAnomalyError = ref('')
const drawingAnomalyExpanded = ref(false)
const expandedWorkbenchGroups = ref({})
const expandedWorkbenchRows = ref({})
const expandedTodoDetails = ref({})
const expandedTodoDetailGroups = ref({})
const actionBusyKey = ref('')
const manualDispatchTargetOrderId = ref('')
const manualDispatchOpenRequest = ref(0)
const priceApprovalTarget = ref(null)
const priceApprovalOwner = ref(null)
const priceApprovalPreview = ref(null)
const priceApprovalPreviewLoading = ref(false)
const priceApprovalPreviewError = ref('')
const priceApprovalOrder = ref(null)
const priceApprovalOrderError = ref('')
const priceApprovalReason = ref('')
const priceApprovalSubmitting = ref(false)
const priceApprovalSelectedQuoteKey = ref('')
const priceApprovalFormLines = ref([])
const priceApprovalApprovers = ref([])
const priceApprovalApproversLoading = ref(false)
const priceApprovalApproversError = ref('')
const priceApprovalApproverId = ref('')
const publishInquiryTarget = ref(null)
const publishInquiryGroups = ref([])
const publishSplitDetail = ref({})
const expandedPublishGroups = ref({})
const receiveSiteOptions = ref([])
const receiveSiteLoading = ref(false)
const publishInquirySubmitting = ref(false)
const publishInquiryRefreshing = ref(false)
const publishInquiryClaiming = ref(false)
const steelSplitMode = ref('auto_split')
const steelSplitModePreview = ref({})
const steelSplitModePreviewLoading = ref(false)
const steelSplitModePreviewError = ref('')
const steelNoSplitReceiveSiteId = ref('')
const splitAdjustmentTarget = ref(null)
const splitAdjustmentId = ref('')
const splitAdjustmentStatus = ref('')
const approvalStateData = ref({})
const approvalLoading = ref(false)
const approvalError = ref('')
const selectedApproval = ref(null)
const approvalDetail = ref({})
const approvalComment = ref('')
const approvalDetailLoading = ref(false)
const approvalSubmitting = ref(false)

const traceRows = ref([])
const traceLoading = ref(false)
const traceError = ref('')
const traceQuery = ref('')
const traceQueryDraft = ref('')
const traceView = ref('all')
const traceShipmentStatus = ref('all')
const expandedTraceGroups = ref({})
const selectedTraceKey = ref('')

const localSessions = ref([])
const historyLoading = ref(false)
const projectOpeningKey = ref('')
const purchaseWorkbenchViewStateReady = ref(false)
let purchaseWorkbenchViewStateTimer = null

watch([
  currentMode,
  activeTodoTab,
  workbenchMoldNoSearch,
  workbenchStatusIndex,
  expandedWorkbenchGroups,
  expandedWorkbenchRows,
  expandedTodoDetails,
  expandedTodoDetailGroups,
  expandedPublishGroups,
  supplierExceptionExpanded,
  supplierExceptionFilter,
  drawingAnomalyExpanded,
  traceQuery,
  traceQueryDraft,
  traceView,
  traceShipmentStatus,
  expandedTraceGroups,
  selectedTraceKey
], schedulePurchaseWorkbenchViewStatePersist, { deep: true })

const canSend = computed(() => inputText.value.trim().length > 0 && !sending.value)
const purchasePromptGroups = computed(() => isOutsourceOnlyBuyer.value
  ? outsourcePurchasePromptGroups
  : basePurchasePromptGroups)
const chatPlaceholder = computed(() => isOutsourceOnlyBuyer.value
  ? '可查询委外项目、工单批次、加工商匹配或交付风险...'
  : '可查询采购订单、跟进供应商报价或整理异常...')
const pageTitle = computed(() => {
  if (currentMode.value === 'todo') return `${roleLabelText.value}待办事项`
  if (currentMode.value === 'orderCenter') return `${roleLabelText.value}订单中心`
  return `${roleLabelText.value}工作台`
})
const purchaseModeItems = computed(() => [
  { key: 'todo', label: '待办事项', icon: 'checkbox', badge: workbenchActionTodoCount.value || undefined },
  { key: 'orderCenter', label: '订单中心', icon: 'list' },
  { key: 'chat', label: '新对话', icon: 'plusempty' }
])
const workbenchStatusOptions = [
  { label: '全部', value: 'all' },
  { label: '待领单', value: 'pending_claim' },
  { label: '待拆单', value: 'pending_split' },
  { label: '待报价', value: 'pending_quote' },
  { label: '审批中', value: 'approving' },
  { label: '进行中', value: 'processing' },
  { label: '已完成', value: 'completed' }
]
const selectedWorkbenchStatus = computed(() => workbenchStatusOptions[workbenchStatusIndex.value] || workbenchStatusOptions[0])
const supplierExceptionVisibleRows = computed(() => (
  supplierExceptionFilter.value === 'archived'
    ? supplierExceptionArchivedRows.value
    : supplierExceptionRows.value
))
const supplierExceptionDetailEntries = computed(() => supplierExceptionFactEntries(supplierExceptionDetail.value))
const supplierExceptionDetailLines = computed(() => (
  supplierExceptionActionKind(supplierExceptionDetail.value) === 'confirm' && supplierExceptionDraft.value.lineItems.length
    ? supplierExceptionDraft.value.lineItems
    : normalizeList(supplierExceptionDetail.value?.initialLineItems)
))
const supplierExceptionDraftSettlementMode = computed(() => supplierExceptionBuyerSettlementMode(supplierExceptionDetail.value, supplierExceptionDraft.value.decision))
const supplierExceptionDraftHasFinancialAdjustment = computed(() => (
  ['line_amount', 'total_amount'].includes(supplierExceptionDraftSettlementMode.value) &&
  (supplierExceptionDraft.value.decision !== 'refund_return' || supplierExceptionDraft.value.amountNegotiationEnabled !== false)
))
const supplierExceptionDraftCalculatedAmount = computed(() => {
  const total = supplierExceptionLineTotal(supplierExceptionDraft.value.lineItems)
  return total === undefined ? '填写明细后自动计算' : `${supplierExceptionDraft.value.currency || 'CNY'} ${total.toFixed(2)}`
})
const supplierExceptionCanUseAi = computed(() => !['purchase_user', 'purchase_manager'].includes(roleKey.value))
const workbenchRowsForStatus = computed(() => {
  const selected = selectedWorkbenchStatus.value.value
  if (selected === 'all') return erpTodoRows.value
  return erpTodoRows.value.filter((row) => workbenchStatusMatches(row, selected))
})
const workbenchGroups = computed(() => groupPurchaseWorkbenchRows(workbenchRowsForStatus.value))
const normalWorkbenchRowsForStatus = computed(() => workbenchRowsForStatus.value.filter((row) => {
  const flow = purchaseTodoFlowFromRow(row)
  return !purchaseTodoIsOutsource(row, flow)
}))
const normalWorkbenchGroups = computed(() => groupPurchaseWorkbenchRows(normalWorkbenchRowsForStatus.value))
const purchaseTodoCards = computed(() => buildUnifiedPurchaseTodoCards(
  erpTodoRows.value,
  outsourcePendingRows.value,
  outsourceAwardRows.value
))
const normalPurchaseTodoCards = computed(() => purchaseTodoCards.value.filter((card) => card.domain === 'purchase'))
const outsourcePurchaseTodoCards = computed(() => purchaseTodoCards.value.filter((card) => card.domain === 'outsource'))
const filteredNormalPurchaseTodoCards = computed(() => sortPurchaseTodoCards(filterPurchaseTodoCards(normalPurchaseTodoCards.value, {
  query: normalPurchaseTodoQuery.value,
  responsibility: normalPurchaseTodoResponsibility.value
})))
const filteredOutsourcePurchaseTodoCards = computed(() => sortPurchaseTodoCards(filterPurchaseTodoCards(outsourcePurchaseTodoCards.value, {
  query: outsourcePurchaseTodoQuery.value,
  responsibility: outsourcePurchaseTodoResponsibility.value
})))
const normalPurchaseTodoMineCount = computed(() => normalPurchaseTodoCards.value.filter((card) => card.responsibilityKey === 'mine').length)
const normalPurchaseTodoExceptionCount = computed(() => normalPurchaseTodoCards.value.filter((card) => card.responsibilityKey === 'exception').length)
const normalPurchaseTodoResponsibilityFilters = computed(() => [
  { value: 'all', label: '全部', count: normalPurchaseTodoCards.value.length },
  { value: 'mine', label: '我处理', count: normalPurchaseTodoMineCount.value },
  { value: 'waiting', label: '等待他人', count: normalPurchaseTodoCards.value.filter((card) => card.responsibilityKey === 'waiting').length },
  { value: 'exception', label: '异常', count: normalPurchaseTodoExceptionCount.value }
])
const outsourcePurchaseTodoMineCount = computed(() => outsourcePurchaseTodoCards.value.filter((card) => card.responsibilityKey === 'mine').length)
const outsourcePurchaseTodoExceptionCount = computed(() => outsourcePurchaseTodoCards.value.filter((card) => card.responsibilityKey === 'exception').length)
const outsourcePurchaseTodoResponsibilityFilters = computed(() => [
  { value: 'all', label: '全部', count: outsourcePurchaseTodoCards.value.length },
  { value: 'mine', label: '我处理', count: outsourcePurchaseTodoMineCount.value },
  { value: 'waiting', label: '等待他人', count: outsourcePurchaseTodoCards.value.filter((card) => card.responsibilityKey === 'waiting').length },
  { value: 'exception', label: '异常', count: outsourcePurchaseTodoExceptionCount.value }
])
const normalPurchaseTodoCount = computed(() => normalPurchaseTodoCards.value.length)
const outsourcePurchaseTodoCount = computed(() => outsourcePurchaseTodoCards.value.length)
const activePurchaseTodoRaw = computed(() => activePurchaseTodoCard.value?.raw || null)
const activePurchaseTodoDetailRows = computed(() => purchaseTodoDetailRows(activePurchaseTodoCard.value))
const activePurchaseTodoOverview = computed(() => purchaseTodoOverviewEntries(activePurchaseTodoCard.value))
const activePurchaseTodoFlowSteps = computed(() => purchaseTodoFlowSteps(activePurchaseTodoCard.value))
const activePurchaseTodoActions = computed(() => purchaseTodoDetailActions(activePurchaseTodoCard.value))
const activeNormalPurchaseOrderOrder = computed(() => record(activeNormalPurchaseOrder.value?.order))
const activeNormalPurchaseOrderRequest = computed(() => record(activeNormalPurchaseOrder.value?.request))
const activeNormalPurchaseOrderAction = computed(() => activeNormalPurchaseOrder.value?.action || normalPurchaseOrderActionMeta('readonly'))
const normalPurchaseOrderSheetTitle = computed(() => workbenchPurchaseOrderLabel(activeNormalPurchaseOrderOrder.value))
const normalPurchaseOrderSheetType = computed(() => workbenchRowType(activeNormalPurchaseOrderOrder.value))
const normalPurchaseOrderSheetDeliveryDate = computed(() => workbenchRowDeliveryDate(activeNormalPurchaseOrderOrder.value))
const normalPurchaseOrderSheetStatus = computed(() => workbenchDisplayStatus(activeNormalPurchaseOrderOrder.value))
const normalPurchaseDeliveryInstructionOrderId = computed(() => normalPurchaseDeliveryOrderId(activeNormalPurchaseOrderOrder.value))
const normalPurchaseDeliveryInstructionVisible = computed(() => {
  const receiveMode = firstRecordText(workbenchSourceRecords(activeNormalPurchaseOrderOrder.value), [
    'receiveMode',
    'receive_mode'
  ]).toLowerCase()
  return receiveMode !== 'direct_to_outsource'
})
const normalPurchaseDeliveryInstructionStatus = computed(() => record(normalPurchaseDeliveryInstruction.value))
const normalPurchaseDeliveryInstructionIsFirstConfirmation = computed(() => (
  normalPurchaseDeliveryInstructionStatus.value.instructionId === undefined ||
  normalPurchaseDeliveryInstructionStatus.value.instructionId === null ||
  normalPurchaseDeliveryInstructionStatus.value.instructionId === ''
))
const normalPurchaseQuoteSupplierLines = computed(() => normalizeList(activeNormalPurchaseQuoteSupplier.value?.displayLines).map((line) => {
  const drawingDetail = record(line.drawingDetail)
  const drawingInfo = todoDetailDrawingInfo(drawingDetail)
  return {
    ...line,
    drawingDetail,
    drawingLabel: drawingInfo?.statusLabel || '',
    canPreview: Boolean(drawingInfo && todoDetailDrawingCanPreview(drawingDetail)),
    canDownload: Boolean(drawingInfo && todoDetailDrawingCanDownload(drawingDetail))
  }
}))
const workbenchTodoCount = computed(() => workbenchGroups.value.reduce((sum, group) => sum + group.rows.length, 0))
const workbenchMaterialGroupCount = computed(() => workbenchGroups.value.reduce((sum, group) => sum + group.visibleGroupCount, 0))
const workbenchRequestCount = computed(() => workbenchGroups.value.reduce((sum, group) => sum + group.rows.length, 0))
const normalWorkbenchMaterialGroupCount = computed(() => normalWorkbenchGroups.value.reduce((sum, group) => sum + group.visibleGroupCount, 0))
const normalWorkbenchPurchaseOrderCount = computed(() => normalWorkbenchGroups.value.reduce(
  (sum, group) => sum + group.rows.reduce((rowSum, row) => rowSum + workbenchPurchaseOrderRows(row).length, 0),
  0
))
const hasWorkbenchMoldNoSearch = computed(() => Boolean(workbenchMoldNoSearch.value))
const workbenchPanelTitle = computed(() => (
  hasWorkbenchMoldNoSearch.value
    ? `搜索到 ${normalWorkbenchPurchaseOrderCount.value} 个普通采购待办`
    : `当前显示 ${normalWorkbenchPurchaseOrderCount.value} 个普通采购待办`
))
const workbenchPanelSubtitle = computed(() => (
  hasWorkbenchMoldNoSearch.value
    ? `模具号：${workbenchMoldNoSearch.value} · 当前加载 ${normalWorkbenchPurchaseOrderCount.value} 个 · ${normalWorkbenchMaterialGroupCount.value} 个物料组`
    : `共 ${normalWorkbenchPurchaseOrderCount.value} 个普通采购待办 · 当前 ${normalWorkbenchMaterialGroupCount.value} 个物料组`
))
const workbenchExecutionItems = computed(() => workbenchGroups.value.flatMap((group) => (
  group.rows.flatMap((row) => workbenchPurchaseOrderRows(row).length ? workbenchPurchaseOrderRows(row) : [row])
)))
const workbenchActionTodoCount = computed(() => workbenchExecutionItems.value.filter((row) => (
  !['done', 'muted'].includes(workbenchRowTone(row))
)).length)
const exceptionTodoCount = computed(() => supplierExceptionRows.value.length + qualityDispatchRows.value.length)
const workbenchFollowupCount = computed(() => workbenchExecutionItems.value.filter((row) => (
  isPurchaseOrderWorkbenchRow(row) && workbenchRowTone(row) === 'done'
)).length)
const approvalRows = computed(() => normalizeList(approvalStateData.value.rows || approvalStateData.value.items || approvalStateData.value.tasks))
const combinedPendingCount = computed(() => workbenchActionTodoCount.value + (isPurchaseManager.value ? approvalRows.value.length : 0))
const approvalDetailEntries = computed(() => managerApprovalDetailEntries(approvalDetail.value))
const approvalDetailRows = computed(() => normalizeList(approvalDetail.value.items || approvalDetail.value.rows || approvalDetail.value.details || approvalDetail.value.materials))
const traceGroups = computed(() => groupTracesByMold(traceRows.value))
const selectedTrace = computed(() => traceRows.value.find((item) => traceKey(item) === selectedTraceKey.value) || traceRows.value[0] || null)
const blockerCount = computed(() => traceRows.value.filter((item) => traceDisplayState(item).actionKind === 'blocker').length)
const latestTraceStatus = computed(() => traceRows.value[0] ? traceStatus(traceRows.value[0]) : '-')
const traceSummaryText = computed(() => {
  const view = optionLabel(traceViewOptions, traceView.value)
  const shipment = optionLabel(traceShipmentOptions, traceShipmentStatus.value)
  return `${traceRows.value.length} 条订单记录 / ${view} / ${shipment}`
})
const selectedStatusShipment = computed(() => statusShipmentOptions[statusShipmentIndex.value] || statusShipmentOptions[0])
const statusOrderRows = computed(() => normalizeList(statusQueryResult.value?.orders).map(statusOrderRow))
const statusShippedCount = computed(() => statusOrderRows.value.filter((row) => row.shipment === 'shipped').length)
const statusNotShippedCount = computed(() => statusOrderRows.value.length - statusShippedCount.value)
const selectedExceptionType = computed(() => exceptionTypeOptions[exceptionTypeIndex.value] || exceptionTypeOptions[0])
const selectedExceptionLevel = computed(() => exceptionLevelOptions[exceptionLevelIndex.value] || exceptionLevelOptions[0])
const priceApprovalQuoteCandidates = computed(() => {
  const previewCandidates = quoteCandidatesFromApprovalPreview(priceApprovalPreview.value)
  if (previewCandidates.length) return previewCandidates
  const target = priceApprovalTarget.value
  return target ? purchaseQuoteStatusCandidates(target) : []
})
const priceApprovalQuotedCandidates = computed(() => priceApprovalQuoteCandidates.value.filter((item) => item.hasQuote))
const priceApprovalSelectedQuote = computed(() => priceApprovalQuoteCandidates.value.find((item) => item.key === priceApprovalSelectedQuoteKey.value) || null)
const priceApprovalQuotedCount = computed(() => priceApprovalQuoteCandidates.value.filter((item) => item.hasQuote).length)
const priceApprovalLowestPrice = computed(() => preferredQuoteCandidate(priceApprovalQuotedCandidates.value)?.priceLabel || '-')
const priceApprovalDocumentNo = computed(() => firstText(
  workbenchExecutionDocumentNo(priceApprovalTarget.value || {}),
  todoTitle(priceApprovalTarget.value || {})
))
const priceApprovalApproverLabels = computed(() => priceApprovalApprovers.value.map((item) => {
  const nickName = firstText(item.nickName, item.nick_name, item.name, item.userName, item.user_name)
  const userName = firstText(item.userName, item.user_name)
  return userName && userName !== nickName ? `${nickName}（${userName}）` : nickName
}))
const priceApprovalApproverIndex = computed(() => {
  const index = priceApprovalApprovers.value.findIndex((item) => priceApprovalApproverKey(item) === String(priceApprovalApproverId.value))
  return index >= 0 ? index : 0
})
const priceApprovalApproverDisplay = computed(() => {
  if (priceApprovalApproversLoading.value) return '正在加载审批人...'
  const selected = priceApprovalApprovers.value.find((item) => priceApprovalApproverKey(item) === String(priceApprovalApproverId.value))
  if (!selected) return '请选择审批人'
  return priceApprovalApproverLabels.value[priceApprovalApprovers.value.indexOf(selected)] || '请选择审批人'
})
const priceApprovalSubmissionGroupId = computed(() => priceApprovalGroupIdForSubmission(
  firstText(
    todoGroupId(priceApprovalTarget.value || {}),
    priceApprovalPreview.value?.groupId,
    priceApprovalPreview.value?.group_id
  )
))
const priceApprovalSubmissionPurchaseOrderId = computed(() => priceApprovalExecutionItemKey(
  priceApprovalTarget.value || {},
  priceApprovalOwner.value || {},
  priceApprovalPreview.value || {}
))
const priceApprovalCanSubmit = computed(() => Boolean(
  !priceApprovalSubmitting.value &&
  !priceApprovalPreviewLoading.value &&
  priceApprovalSubmissionGroupId.value &&
  priceApprovalSubmissionPurchaseOrderId.value &&
  priceApprovalApproverId.value &&
  priceApprovalOrder.value &&
  priceApprovalPreviewCanSubmit(priceApprovalPreview.value) &&
  priceApprovalFormLines.value.length
))
const priceApprovalIsSubmissionMode = computed(() => {
  const target = priceApprovalTarget.value || {}
  const owner = priceApprovalOwner.value || {}
  return !todoAwaitingPriceApproval(target) && !todoAwaitingPriceApproval(owner)
})
const priceApprovalSubmissionGuidance = computed(() => {
  const preview = record(priceApprovalPreview.value)
  const statusMessage = firstText(preview.statusMessage, preview.status_message)
  if (statusMessage) return statusMessage
  if (!priceApprovalPreviewCanSubmit(preview)) {
    const blockReason = firstText(preview.blockReason, preview.block_reason)
    if (blockReason) return blockReason
  }
  return '采购仅提交 ERP 正式报价，总经理审批时确定接单供应商和价格。'
})
const publishRefreshTaskId = computed(() => todoBuyerTaskId(publishInquiryTarget.value))
const publishInquiryIsSplitHandling = computed(() => isPendingSplitTodo(publishInquiryTarget.value))
const publishInquiryPendingClaim = computed(() => todoClaimStatus(publishInquiryTarget.value) === 'pending')
const publishInquiryCanClaim = computed(() => publishInquiryPendingClaim.value && todoCanClaim(publishInquiryTarget.value))
const publishInquiryCanProcess = computed(() => {
  const status = todoClaimStatus(publishInquiryTarget.value)
  return status === 'not_required' || todoCanProcess(publishInquiryTarget.value)
})
const publishInquiryIsSteel = computed(() => isSteelPurchaseTodo(
  publishInquiryTarget.value,
  publishSplitDetail.value,
  publishInquiryGroups.value
))
const publishInquirySteelModeLocked = computed(() => Boolean(splitDetailSteelMode(publishSplitDetail.value)))
const publishInquirySteelPreviewFeasible = computed(() => {
  if (!publishInquiryIsSteel.value) return true
  return firstBoolean([steelSplitModePreview.value], ['feasible', 'isFeasible', 'is_feasible'], false)
})
const publishInquiryPopupTitle = computed(() => publishInquiryPendingClaim.value
  ? '领取处理'
  : publishInquiryIsSteel.value ? '钢料采购处理方式' : publishInquiryIsSplitHandling.value ? '拆单处理' : '发布询价')
const publishInquiryStatusLabel = computed(() => publishInquiryPendingClaim.value ? '待领单' : '待拆单')
const publishInquiryPopupHint = computed(() => {
  if (publishInquiryPendingClaim.value) {
    return '领取前可只读查看申请与图纸；领取成功后才可设置收货地区并进入拆单、询价和下单流程。'
  }
  if (!publishInquiryCanProcess.value) {
    const buyerName = todoClaimedBuyerName(publishInquiryTarget.value)
    return `该申请已由${buyerName ? `「${buyerName}」` : '其他采购员'}领取，当前账号仅可只读监督。`
  }
  if (publishInquiryIsSteel.value) {
    return steelSplitMode.value === 'no_split'
      ? '整张钢料申请只生成一个采购组，系统价完整时由 ERP 自动下单。'
      : '沿用当前规则分组，每组选择独立收货点后由 ERP 自动路由。'
  }
  return publishInquiryIsSplitHandling.value
    ? '选择每个固定分组的收货地区后提交，系统会自动进入询价或已有价直采派单。'
    : '确认拆单分组与收货点后发布询价。'
})
const publishInquiryConfirmLabel = computed(() => {
  if (publishInquiryIsSteel.value) {
    return steelSplitMode.value === 'no_split' ? '确认不拆单，ERP 自动下单' : '确认拆单，ERP 自动下单'
  }
  return publishInquiryIsSplitHandling.value ? '确认拆单，自动询价/派单' : '确认发布询价'
})
const splitAdjustmentBlocksSystemConfirm = computed(() => ['draft', 'pending_approval', 'executing', 'failed'].includes(firstText(splitAdjustmentStatus.value).toLowerCase()))
const savedAdjustmentReady = computed(() => ['previewed', 'approved'].includes(firstText(splitAdjustmentStatus.value).toLowerCase()) && Boolean(splitAdjustmentId.value))
const publishInquirySubmittingLabel = computed(() => publishInquiryIsSplitHandling.value ? '提交中...' : '发布中...')
const publishInquiryDetailCount = computed(() => {
  const taskCount = todoTaskDetails(publishInquiryTarget.value || {}).length
  return taskCount || publishInquiryGroups.value.reduce((sum, group) => sum + todoGroupDetails(group).length, 0)
})
const publishInquiryQuoteTtlHours = computed(() => {
  const records = todoBuyerTaskRecords(publishInquiryTarget.value || {})
  return numberValue(firstRecordText(records, ['quoteTtlHours', 'quote_ttl_hours'])) || 24
})
const publishInquiryFlowLabel = computed(() => {
  const records = todoBuyerTaskRecords(publishInquiryTarget.value || {})
  return firstRecordText(records, ['routeStatusLabel', 'route_status_label']) || (publishInquiryIsSplitHandling.value ? '确认拆单后判定' : '发布后等待报价')
})

function changePurchaseMode(mode) {
  if (mode === 'todo') return openTodo()
  if (mode === 'orderCenter') return openOrderCenter()
  return startNewChat()
}

function modeClass(mode) {
  return currentMode.value === mode ? 'mode-tab active' : 'mode-tab'
}

function workbenchStatusMatches(row = {}, selected = 'all') {
  if (selected === 'all') return true
  const status = `${workbenchRowStatus(row)} ${firstText(row.status, row.stage, row.stageLabel, row.stage_label)}`.toLowerCase()
  if (selected === 'pending_claim') return status.includes('待领') || status.includes('待接') || status.includes('pending_claim')
  if (selected === 'pending_split') return status.includes('待拆') || status.includes('pending_split')
  if (selected === 'pending_quote') return status.includes('待报价') || status.includes('待询价') || status.includes('pending_quote')
  if (selected === 'approving') return status.includes('审批') || status.includes('approv')
  if (selected === 'processing') return status.includes('处理中') || status.includes('进行') || status.includes('processing')
  if (selected === 'completed') return status.includes('已完成') || status.includes('完成') || status.includes('completed')
  return true
}

function changeWorkbenchStatus(event = {}) {
  const nextIndex = Number(event.detail?.value)
  workbenchStatusIndex.value = Number.isInteger(nextIndex) && nextIndex >= 0 && nextIndex < workbenchStatusOptions.length
    ? nextIndex
    : 0
  expandedWorkbenchGroups.value = {}
  expandedWorkbenchRows.value = {}
}

function drawerModeClass(mode) {
  return currentMode.value === mode ? 'drawer-link active' : 'drawer-link'
}

function filterChipClass(model, value) {
  const current = model && typeof model === 'object' && 'value' in model ? model.value : model
  return current === value ? 'filter-chip active' : 'filter-chip'
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value).trim()
    }
  }
  return ''
}

function statusOrderRow(order, index) {
  const source = record(order)
  const deliveryStatus = firstText(source.deliveryStatus, source.delivery_status).toLowerCase()
  const deliveredQuantity = Number(firstText(source.deliveredQuantity, source.delivered_quantity, source.supplierDeliveryQuantity) || 0)
  const shipped = ['shipped', 'delivered', 'shipping', 'partial', 'partial_delivery'].includes(deliveryStatus) || deliveredQuantity > 0
  const shipmentLabel = deliveryStatus === 'partial' || deliveryStatus === 'partial_delivery' || firstText(source.deliveryStatus, source.delivery_status) === '部分发货'
    ? '部分发货'
    : shipped ? '已发货' : '未发货'
  const orderNo = firstText(source.orderNo, source.order_no, source.outsourceOrderNo, source.outsource_order_no, source.sourceNo, source.source_no)
  const projectNo = firstText(source.projectNo, source.project_no, source.moldProjectNo, source.mold_project_no)
  const moldNo = firstText(source.moldNo, source.mold_no, source.moldNos, source.mold_nos)
  const partNo = firstText(source.partNo, source.part_no, source.partNos, source.part_nos)
  const partName = firstText(source.partName, source.part_name, source.materialName, source.material_name, source.processName, source.operationName)
  const statusLabel = firstText(source.statusLabel, source.status_label, source.statusText, source.status_text, source.status, '状态未识别')
  return {
    key: `${orderNo || projectNo || moldNo || 'row'}-${index}`,
    title: orderNo || projectNo || moldNo || '未命名单据',
    typeLabel: firstText(source.dataSourceLabel, source.data_source_label, source.outsourceScopeLabel, source.outsource_scope_label, '采购订单'),
    shipment: shipped ? 'shipped' : 'not_shipped',
    shipmentLabel,
    statusLabel,
    secondaryText: [moldNo ? `模号 ${moldNo}` : '', partNo ? `零件 ${partNo}` : '', partName && partName !== partNo ? partName : '', projectNo ? `项目 ${projectNo}` : ''].filter(Boolean).join(' / '),
    actionText: [
      firstText(source.partnerName, source.partner_name, source.supplierName, source.supplier_name) ? `对象：${firstText(source.partnerName, source.partner_name, source.supplierName, source.supplier_name)}` : '',
      firstText(source.expectedDate, source.expected_date, source.planDeliveryDate, source.plan_delivery_date, source.requiredShipDate, source.required_ship_date) ? `交期：${firstText(source.expectedDate, source.expected_date, source.planDeliveryDate, source.plan_delivery_date, source.requiredShipDate, source.required_ship_date)}` : ''
    ].filter(Boolean).join('；')
  }
}

function displayValue(value, fallback = '-') {
  return firstText(value) || fallback
}

function quantityDisplay(value) {
  const text = firstText(value)
  if (!text || text === '-') return text
  const number = Number(text)
  return Number.isFinite(number) && Number.isInteger(number) ? String(number) : text
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.tasks)) return value.tasks
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.stats)) return value.stats
  return []
}

function arrayLength(value) {
  return Array.isArray(value) ? value.length : 0
}

function uniqueTexts(values) {
  const seen = new Set()
  return values
    .map((value) => firstText(value))
    .filter((value) => {
      if (!value || seen.has(value)) return false
      seen.add(value)
      return true
    })
}

function payloadOf(row = {}) {
  const source = record(row)
  const payload = record(source.payload)
  return Object.keys(payload).length ? payload : source
}

function notificationPayload(notification) { return record(notification?.payload) }
function notificationType(notification) {
  const payload = notificationPayload(notification)
  return firstText(notification?.notificationType, notification?.notification_type, notification?.topic, notification?.type, payload.notificationType, payload.notification_type, payload.topic)
}
function supplierExceptionKey(item = {}) {
  return firstText(item.id, item.exceptionId, item.exception_id, item.exceptionNo, item.exception_no, item.orderNo, item.order_no, JSON.stringify(item))
}
function supplierExceptionTitle(item = {}) {
  return displayValue(firstText(item.exceptionNo, item.exception_no, item.orderNo, item.order_no, item.purchaseOrderNo, item.purchase_order_no, item.title), '供应商/加工方异常')
}
function supplierExceptionStatus(item = {}) {
  return supplierExceptionBuyerStatusLabel(item)
}
function supplierExceptionIsPendingNegotiation(item = {}) {
  if (item.archived || supplierExceptionIsArchived(item)) return false
  const status = firstText(item.status, item.processStatus, item.process_status).toLowerCase()
  return ['', 'pending', 'open', 'processing', 'waiting_procurement', 'reopened', 'manual_required'].includes(status)
    || supplierExceptionStatus(item) === '待协商'
}
function supplierExceptionStatusLabels(item = {}) {
  const status = firstText(item.status, item.processStatus, item.process_status).toLowerCase()
  const decision = firstText(item.handlingDecision, item.buyerConfirmedDecision, item.buyer_confirmed_decision, item.supplierProposedDecision, item.supplier_proposed_decision, item.decision) || 'replacement'
  const subStatus = firstText(item.subStatus, item.sub_status)
  const replacementDeliveryNo = firstText(item.replacementDeliveryNo, item.replacement_delivery_no)
  if (['buyer_confirmed', 'supplier_acknowledged'].includes(status) && decision === 'replacement' && subStatus.includes('仓库已退货')) {
    return ['仓库已退货', replacementDeliveryNo ? '供应商已补货' : '待供应商补货']
  }
  if (['buyer_confirmed', 'supplier_acknowledged'].includes(status) && decision === 'replacement' && subStatus.includes('待仓库确认退货')) {
    return ['待仓库退货', replacementDeliveryNo ? '供应商已补货' : '待供应商补货']
  }
  return [supplierExceptionStatus(item)]
}
function supplierExceptionContent(item = {}) {
  return displayValue(firstText(item.reason, item.description, item.remark, item.message, item.content, item.summary), '供应商/加工方异常待处理，请跟进协商和确认。')
}
function supplierExceptionMeta(item = {}) {
  return [
    { label: '订单', value: firstText(item.orderNo, item.order_no, item.purchaseOrderNo, item.purchase_order_no) },
    { label: '模号', value: firstText(item.moldNo, item.mold_no, item.projectNo, item.project_no) },
    { label: '供应商', value: firstText(item.supplierName, item.supplier_name, item.partnerName, item.partner_name) },
    { label: '发起日期', value: firstText(item.startedAt, item.started_at) ? formatQuoteDate(firstText(item.startedAt, item.started_at)) : '' },
    { label: '影响数量', value: supplierExceptionQuantityText(item) },
    { label: '类型', value: supplierExceptionModeLabel(item) }
  ].filter((entry) => firstText(entry.value)).map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}

function supplierExceptionSourceRecords(item = {}) {
  const sourceItem = record(item)
  const rawRecord = record(sourceItem.raw)
  const raw = Object.keys(rawRecord).length ? rawRecord : sourceItem
  const latestNegotiation = record(raw.latestNegotiation || raw.latest_negotiation || raw.negotiation)
  const supplierReply = record(
    latestNegotiation.supplierReply ||
    latestNegotiation.supplier_reply ||
    raw.supplierReply ||
    raw.supplier_reply
  )
  return [latestNegotiation, supplierReply, raw, sourceItem]
}

function supplierExceptionIsArchived(item = {}) {
  const sources = supplierExceptionSourceRecords(item)
  const archiveStatus = firstRecordText(sources, ['archiveStatus', 'archive_status']).toLowerCase()
  const todoStatus = firstRecordText(sources, ['todoStatus', 'todo_status']).toLowerCase()
  const status = firstRecordText(sources, ['status', 'processStatus', 'process_status']).toLowerCase()
  return ['archived', 'closed', 'completed', 'cancelled'].includes(archiveStatus) ||
    ['done', 'closed', 'completed', 'cancelled'].includes(todoStatus) ||
    ['archived', 'closed', 'completed', 'cancelled'].includes(status)
}

function normalizeSupplierExceptionRows(rows = [], archiveMode = 'active') {
  return normalizeProductionExceptionCards(normalizeList(rows), archiveMode).map((card) => ({
    ...card,
    statusLabel: supplierExceptionBuyerStatusLabel(card),
    actionKind: supplierExceptionActionKind(card)
  }))
}

function supplierExceptionBuyerStatusLabel(item = {}) {
  const status = firstText(item.status, item.statusLabel, item.status_label, item.processStatusLabel, item.process_status_label, item.processStatus).toLowerCase()
  const subStatus = firstText(item.subStatus, item.sub_status)
  const replacementDeliveryNo = firstText(item.replacementDeliveryNo, item.replacement_delivery_no)
  if (item.archived || supplierExceptionIsArchived(item)) return '已归档'
  if (['pending_supplier', 'waiting_supplier_reply'].includes(status)) return '待供应商处理'
  if (status === 'waiting_internal_approval') return '审批中'
  if (['supplier_replied', 'buyer_reviewing'].includes(status)) return '待确认'
  if (['buyer_confirmed', 'supplier_acknowledged'].includes(status)) {
    if (subStatus.includes('待仓库确认退货')) return '待仓库退货'
    if (subStatus.includes('仓库已退货') && !replacementDeliveryNo) return '待供应商补货'
    if (subStatus.includes('补发') && !replacementDeliveryNo) return '待供应商补货'
    if (replacementDeliveryNo) return '待核对归档'
    return '待采购处理'
  }
  if (['', 'pending', 'open', 'processing', 'waiting_procurement', 'reopened', 'manual_required'].includes(status)) return '待协商'
  const map = {
    negotiating: '协商中',
    confirmation: '待确认',
    archived: '已归档',
    pending: '待处理',
    processing: '处理中'
  }
  return map[status] || firstText(item.statusLabel, item.status_label) || '进行中'
}

function supplierExceptionActionKind(item = {}) {
  if (!item || item.archived || supplierExceptionIsArchived(item)) return ''
  const status = firstText(item.status, item.processStatus, item.process_status).toLowerCase()
  const actions = Array.isArray(item.allowedActions) ? item.allowedActions : []
  const hasAction = (value) => actions.includes(value)
  if (
    hasAction('production_exception_negotiation') ||
    ['', 'pending', 'open', 'processing', 'waiting_procurement', 'reopened', 'manual_required'].includes(status)
  ) return 'start'
  if (
    hasAction('production_exception_buyer_confirm') ||
    ['supplier_replied', 'buyer_reviewing'].includes(status)
  ) return 'confirm'
  if (
    hasAction('production_exception_archive') &&
    ['buyer_confirmed', 'supplier_acknowledged'].includes(status)
  ) return 'archive'
  return ''
}

function supplierExceptionActionLabel(item = {}) {
  const kind = supplierExceptionActionKind(item)
  if (kind === 'start') return '确认并发起协商'
  if (kind === 'confirm') {
    const selected = supplierExceptionDetail.value && supplierExceptionKey(item) === supplierExceptionKey(supplierExceptionDetail.value)
    const decision = firstText(
      selected ? supplierExceptionDraft.value.decision : '',
      item.handlingDecision,
      item.buyerConfirmedDecision,
      item.buyer_confirmed_decision,
      item.supplierProposedDecision,
      item.supplier_proposed_decision,
      item.decision
    ) || 'replacement'
    const settlementMode = supplierExceptionBuyerSettlementMode(item, decision)
    const amountNegotiationEnabled = supplierExceptionAmountNegotiationEnabled(item, decision)
    if (['line_amount', 'total_amount'].includes(settlementMode) && amountNegotiationEnabled) return '确认并提交审批'
    return decision === 'replacement'
      ? '确认并生成补货单'
      : decision === 'refund_return'
        ? '确认退货方案'
        : '确认并归档'
  }
  if (kind === 'archive') {
    if (supplierExceptionReplacementAwaitingShipment(item)) return ''
    const decision = firstText(item.handlingDecision, item.buyerConfirmedDecision, item.buyer_confirmed_decision, item.supplierProposedDecision, item.supplier_proposed_decision, item.decision) || 'replacement'
    if (decision === 'replacement') {
      return firstText(item.replacementDeliveryNo, item.replacement_delivery_no) ? '核对并归档' : '生成退货单'
    }
    return '确认执行并归档'
  }
  return ''
}

function supplierExceptionAmountNegotiationEnabled(item = {}, decision = '') {
  if (decision !== 'refund_return') return true
  if (supplierExceptionDetail.value && supplierExceptionKey(item) === supplierExceptionKey(supplierExceptionDetail.value)) {
    return supplierExceptionDraft.value.amountNegotiationEnabled !== false
  }
  const amount = supplierExceptionFirstRecordValue(supplierExceptionSourceRecords(item), [
    'buyerConfirmedAmount',
    'buyer_confirmed_amount',
    'supplierProposedAmount',
    'supplier_proposed_amount',
    'settlementAmount',
    'settlement_amount'
  ])
  return amount !== undefined && amount !== null && String(amount).trim() !== ''
}

function supplierExceptionReplacementAwaitingShipment(item = {}) {
  if (supplierExceptionActionKind(item) !== 'archive') return false
  const decision = firstText(
    item.handlingDecision,
    item.buyerConfirmedDecision,
    item.buyer_confirmed_decision,
    item.supplierProposedDecision,
    item.supplier_proposed_decision,
    item.decision
  ) || 'replacement'
  const collaborationMode = firstText(item.collaborationMode, item.collaboration_mode)
  const subStatus = firstText(item.subStatus, item.sub_status)
  const replacementDeliveryNo = firstText(item.replacementDeliveryNo, item.replacement_delivery_no)
  return decision === 'replacement' && collaborationMode !== 'deduction' && (
    subStatus.includes('补发') || subStatus.includes('补货') || subStatus.includes('待仓库确认退货') || subStatus.includes('仓库已退货')
  ) && !replacementDeliveryNo
}

function supplierExceptionModeLabel(item = {}) {
  const mode = firstText(item.collaborationMode, item.collaboration_mode)
  if (mode === 'deduction') return '扣款协商'
  if (mode === 'supplier_choice') return '供应商方案协商'
  if (mode === 'rectification') return '整改协同'
  return firstText(item.collaborationLabel, item.originLabel, item.exceptionTypeLabel, item.exception_type_label, '供应商/加工方异常协同')
}

function supplierExceptionQuantityText(item = {}) {
  const quantity = quantityDisplay(firstText(item.affectedQty, item.affected_qty))
  if (!quantity || quantity === '-') return ''
  return `${quantity}${firstText(item.unit, item.unitName, item.unit_name)}`
}

function supplierExceptionFactEntries(item = {}) {
  if (!item) return []
  const selected = supplierExceptionDetail.value && supplierExceptionKey(item) === supplierExceptionKey(supplierExceptionDetail.value)
  const sources = supplierExceptionSourceRecords(item)
  const confirmedDeliveryAt = supplierExceptionFirstRecordValue(sources, [
    'buyerConfirmedDeliveryAt',
    'buyer_confirmed_delivery_at',
    'supplierProposedDeliveryAt',
    'supplier_proposed_delivery_at'
  ]) || item.initialDeliveryDate
  const entries = [
    { key: 'exceptionNo', label: '异常单号', value: supplierExceptionTitle(item) },
    { key: 'orderNo', label: '采购单号', value: firstText(item.orderNo, item.order_no, item.purchaseOrderNo, item.purchase_order_no) },
    { key: 'supplierName', label: '责任供应商', value: firstText(item.supplierName, item.supplier_name, item.partnerName, item.partner_name) },
    { key: 'moldNo', label: '模具', value: firstText(item.moldNo, item.mold_no, item.projectNo, item.project_no) },
    { key: 'affectedQty', label: '影响数量', value: supplierExceptionQuantityText(item) },
    { key: 'decision', label: '处理方式', value: supplierExceptionDecisionLabel(selected ? supplierExceptionDraft.value.decision : item.handlingDecision) },
    { key: 'confirmedDeliveryAt', label: '确认交期', value: formatQuoteDate(confirmedDeliveryAt) },
    { key: 'startedAt', label: '发起日期', value: formatQuoteDate(item.startedAt) },
    { key: 'replacementDeliveryNo', label: '补发单号', value: firstText(item.replacementDeliveryNo, item.replacement_delivery_no) },
    { key: 'archivedAt', label: '归档时间', value: item.archived ? formatQuoteDate(item.archivedAt) : '' }
  ].filter((entry) => firstText(entry.value) && entry.value !== '-')
  if (supplierExceptionIsPendingNegotiation(item)) {
    return entries.filter((entry) => !['decision', 'confirmedDeliveryAt'].includes(entry.key))
  }
  return entries
}

function supplierExceptionDecisionOptions(item = {}) {
  const options = importedSupplierExceptionDecisionOptions(item)
  const currentDecision = firstText(
    item.handlingDecision,
    item.buyerConfirmedDecision,
    item.buyer_confirmed_decision,
    item.supplierProposedDecision,
    item.supplier_proposed_decision,
    item.decision
  )
  if (['refund_return', 'supplement_price'].includes(currentDecision) && !options.some((option) => option.value === currentDecision)) {
    return importedSupplierExceptionDecisionOptions({ ...item, collaborationMode: 'supplier_choice' })
  }
  return options
}

function supplierExceptionDecisionIndex(item = {}) {
  const options = supplierExceptionDecisionOptions(item)
  const index = options.findIndex((option) => option.value === supplierExceptionDraft.value.decision)
  return Math.max(index, 0)
}

function supplierExceptionDeliveryDateLabel(item = {}) {
  return supplierExceptionDraft.value.decision === 'refund_return' ? '确认退货日期' : '确认交期'
}

function supplierExceptionRequiresDeliveryDate(decision = '') {
  return ['replacement', 'refund_return'].includes(String(decision || '').trim())
}

function changeSupplierExceptionDecision(item = {}, event = {}) {
  const options = supplierExceptionDecisionOptions(item)
  const option = options[Number(event.detail?.value)]
  if (!option) return
  supplierExceptionDraft.value.decision = option.value
  supplierExceptionDraft.value.decisionLabel = option.label
  if (option.value === 'refund_return') {
    supplierExceptionDraft.value.amountNegotiationEnabled = Boolean(String(supplierExceptionDraft.value.overallAmount || '').trim())
  } else {
    supplierExceptionDraft.value.amountNegotiationEnabled = true
  }
}

function setSupplierExceptionAmountNegotiation(enabled) {
  supplierExceptionDraft.value.amountNegotiationEnabled = Boolean(enabled)
  if (!enabled) supplierExceptionDraft.value.overallAmount = ''
}

function supplierExceptionPendingNote(item = {}) {
  if (supplierExceptionReplacementAwaitingShipment(item)) return '已确认补发，等待供应商发货；供应商发货并完成复检后，再进行归档。'
  const sources = supplierExceptionSourceRecords(item)
  const status = firstRecordText(sources, ['status', 'processStatus', 'process_status']).toLowerCase()
  if (status === 'waiting_internal_approval') {
    const approverName = firstRecordText(sources, [
      'assigneeName',
      'assignee_name',
      'deductionApproverName',
      'deduction_approver_name'
    ]) || '采购主管'
    return `审批中，审批人：${approverName}`
  }
  if (['pending_supplier', 'waiting_supplier_reply'].includes(status)) return '已转给供应商处理，等待供应商提交方案。'
  if (['buyer_confirmed', 'supplier_acknowledged'].includes(status)) return '采购已确认处理方案，请继续跟进执行结果或补货发货。'
  if (item.archived) return '该异常已归档，可作为后续对账依据。'
  return '当前异常正在流程中，处理结果会自动同步。'
}

function supplierExceptionDeductionApproverName(item = {}) {
  return firstRecordText(supplierExceptionSourceRecords(item), [
    'deductionApproverName',
    'deduction_approver_name'
  ]) || '未配置'
}

function supplierExceptionLineLabel(line = {}, index = 0) {
  return firstText(
    line.label,
    [firstText(line.materialNo, line.material_no), firstText(line.materialName, line.material_name)].filter(Boolean).join(' / '),
    [firstText(line.partNo, line.part_no), firstText(line.partName, line.part_name)].filter(Boolean).join(' / '),
    `明细 ${index + 1}`
  )
}

function supplierExceptionLineQuantity(line = {}) {
  const quantity = quantityDisplay(firstText(line.quantity, line.qty, line.buyerConfirmedQuantity, line.buyer_confirmed_quantity, line.supplierProposedQuantity, line.supplier_proposed_quantity, line.orderQuantity, line.order_quantity))
  const unit = firstText(line.unit, line.unitName, line.unit_name)
  return quantity ? `${quantity}${unit}` : '-'
}

function supplierExceptionArchiveLineSummary(line = {}) {
  const orderQuantity = quantityDisplay(firstText(line.orderQuantity, line.order_quantity, line.requestedQuantity, line.requested_quantity)) || '-'
  const affectedQuantity = quantityDisplay(firstText(line.buyerConfirmedQuantity, line.buyer_confirmed_quantity, line.quantity, line.qty)) || '-'
  const unit = firstText(line.unit, line.unitName, line.unit_name) || '-'
  return `订单数量 ${orderQuantity} · 涉及数量 ${affectedQuantity} · 单位 ${unit}`
}

function supplierExceptionShowsApprovedResult(item = {}) {
  const status = firstText(item.status, item.processStatus, item.process_status).toLowerCase()
  return supplierExceptionActionKind(item) === 'archive' || ['buyer_confirmed', 'supplier_acknowledged'].includes(status)
}

function supplierExceptionApprovedDecisionLabel(item = {}) {
  const sources = supplierExceptionSourceRecords(item)
  const decision = firstRecordText(sources, [
    'buyerConfirmedDecision',
    'buyer_confirmed_decision',
    'supplierProposedDecision',
    'supplier_proposed_decision',
    'decision'
  ]) || firstText(item.handlingDecision, 'replacement')
  return supplierExceptionDecisionLabel(decision)
}

function supplierExceptionApprovedAmount(item = {}) {
  const sources = supplierExceptionSourceRecords(item)
  const amount = supplierExceptionFirstRecordValue(sources, [
    'buyerConfirmedAmount',
    'buyer_confirmed_amount',
    'supplierProposedAmount',
    'supplier_proposed_amount',
    'settlementAmount',
    'settlement_amount'
  ]) ?? firstText(
    item.buyerConfirmedAmount,
    item.buyer_confirmed_amount,
    item.supplierProposedAmount,
    item.supplier_proposed_amount,
    item.settlementAmount,
    item.settlement_amount,
    item.initialAmount
  )
  if (amount === undefined || amount === null || String(amount).trim() === '') return ''
  const numericAmount = numericValue(amount)
  const amountText = numericAmount === null ? String(amount) : numericAmount.toFixed(2)
  const currency = firstRecordText(sources, ['currency']) || firstText(item.initialCurrency) || 'CNY'
  return `${currency} ${amountText}`
}

function supplierExceptionSupplierRemark(item = {}) {
  return firstRecordText(supplierExceptionSourceRecords(item), [
    'supplierReplyRemark',
    'supplier_reply_remark',
    'supplierVisibleRemark',
    'supplier_visible_remark'
  ]) || firstText(item.initialRemark)
}

function supplierExceptionBuyerRemark(item = {}) {
  return firstRecordText(supplierExceptionSourceRecords(item), [
    'buyerConfirmedRemark',
    'buyer_confirmed_remark'
  ])
}

function supplierExceptionCardExpanded(item = {}) {
  if (!supplierExceptionDetail.value) return false
  return supplierExceptionKey(item) === supplierExceptionKey(supplierExceptionDetail.value)
}

function initializeSupplierExceptionDraft(item = {}) {
  const sources = supplierExceptionSourceRecords(item)
  const decision = firstRecordText(sources, [
    'buyerConfirmedDecision',
    'buyer_confirmed_decision',
    'supplierProposedDecision',
    'supplier_proposed_decision',
    'decision'
  ]) || firstText(item.handlingDecision) || 'replacement'
  const options = supplierExceptionDecisionOptions(item)
  const option = options.find((entry) => entry.value === decision)
  supplierExceptionDraft.value = {
    decision,
    decisionLabel: option?.label || supplierExceptionDecisionLabel(decision),
    deliveryDate: supplierExceptionDateOnly(supplierExceptionFirstRecordValue(sources, [
      'buyerConfirmedDeliveryAt',
      'buyer_confirmed_delivery_at',
      'supplierProposedDeliveryAt',
      'supplier_proposed_delivery_at',
      'orderDeliveryAt',
      'order_delivery_at',
      'expectedDeliveryAt',
      'expected_delivery_at'
    ]) || item.initialDeliveryDate),
    amountNegotiationEnabled: decision === 'refund_return'
      ? Boolean(String(firstRecordText(sources, [
        'buyerConfirmedAmount',
        'buyer_confirmed_amount',
        'supplierProposedAmount',
        'supplier_proposed_amount',
        'settlementAmount',
        'settlement_amount'
      ]) || item.initialAmount || '').trim())
      : true,
    taxIncluded: item.initialTaxIncluded !== false,
    currency: firstRecordText(sources, ['currency']) || item.initialCurrency || 'CNY',
    overallAmount: firstRecordText(sources, [
      'buyerConfirmedAmount',
      'buyer_confirmed_amount',
      'supplierProposedAmount',
      'supplier_proposed_amount',
      'settlementAmount',
      'settlement_amount'
    ]) || item.initialAmount || '',
    question: firstText(item.question),
    supplierVisibleRemark: firstRecordText(sources, ['supplierVisibleRemark', 'supplier_visible_remark', 'supplierReplyRemark', 'supplier_reply_remark']) || item.initialRemark || '',
    internalRemark: firstRecordText(sources, ['internalRemark', 'internal_remark']),
    lineItems: normalizeList(item.initialLineItems).map((line) => ({ ...line }))
  }
}

function updateSupplierExceptionLine(index, field, value) {
  const line = supplierExceptionDraft.value.lineItems[index]
  if (!line) return
  line[field] = value
}

function toggleSupplierExceptionTodo(item = {}) {
  if (supplierExceptionCardExpanded(item)) {
    closeSupplierExceptionDetail()
    return
  }
  supplierExceptionDetail.value = item
  supplierExceptionArchiveReason.value = ''
  initializeSupplierExceptionDraft(item)
}

function isQualityDispatchNotification(item = {}) {
  const topic = firstText(item.topic, item.type, item.notificationType, item.notification_type)
  return topic === 'quality_dispatch' || topic === 'quality_exception'
}

function clearQualityDispatchTodos() {
  qualityDispatchRows.value = []
  qualityDispatchError.value = ''
  qualityDispatchLoading.value = false
  qualityDispatchDetail.value = null
}

function qualityDispatchCardExpanded(item = {}) {
  if (!qualityDispatchDetail.value) return false
  return qualityDispatchKey(item) === qualityDispatchKey(qualityDispatchDetail.value)
}

function toggleQualityDispatchTodo(item = {}) {
  if (qualityDispatchCardExpanded(item)) {
    qualityDispatchDetail.value = null
    return
  }
  qualityDispatchDetail.value = item
}

function qualityDispatchKey(item) {
  return firstText(
    item.repairOrderId,
    item.repair_order_id,
    item.repairNo,
    item.repair_no,
    item.exceptionId,
    item.exception_id,
    item.purchaseOrderDetailId,
    item.purchase_order_detail_id,
    item.exceptionNo,
    item.exception_no,
    item.orderNo,
    item.order_no,
    item.purchaseOrderNo,
    item.purchase_order_no,
    `${qualityDispatchContent(item)}|${qualityExceptionStatusLabel(item)}|${qualityExceptionStartedAt(item)}`
  )
}
function qualityDispatchTitle(item) {
  return displayValue(firstText(item.repairNo, item.repair_no, item.requestNo, item.request_no, item.exceptionNo, item.exception_no), '品质分发单')
}
function qualityDispatchStage(item) {
  return firstText(item.stage, item.currentNode, item.current_node, item.status)
}
function qualityDispatchStageLabel(item) {
  const stage = qualityDispatchStage(item)
  const map = { pending_quality_dispatch: '待品质分发', pending_solution: '待填解决方法', pending_procurement_review: '待采购发起', pending_supplier_reply: '待供应商回复', pending_buyer_confirmation: '待采购确认', pending_supplier_ack: '待供应商确认', pending_procurement_archive: '待采购归档', pending_reporter_confirm: '待上报方确认', pending_quality_archive: '待品质归档', closed: '已关闭', archived: '已归档' }
  return map[stage] || stage || '品质处理'
}

function numericUserId(value) {
  const number = Number(firstText(value))
  return Number.isFinite(number) && number > 0 ? number : null
}

function qualityDispatchResponsibleUserIds(item = {}) {
  const values = normalizeList(item.responsibleUserIds || item.responsible_user_ids)
  const primary = numericUserId(item.responsibleUserId || item.responsible_user_id)
  const ids = values.map(numericUserId).filter(Boolean)
  if (primary) ids.push(primary)
  return new Set(ids)
}

function viewerCanSeeQualityDispatch(item = {}) {
  const stage = qualityDispatchStage(item) || 'pending_quality_dispatch'
  const openStages = new Set([
    'pending_quality_dispatch',
    'pending_solution',
    'pending_procurement_review',
    'pending_supplier_reply',
    'pending_buyer_confirmation',
    'pending_supplier_ack',
    'pending_procurement_archive',
    'pending_reporter_confirm',
    'pending_quality_archive'
  ])
  if (!openStages.has(stage)) return false

  const viewerUserId = numericUserId(procurementContext.value?.userId)
  const reporterUserId = numericUserId(item.reporterUserId || item.reporter_user_id)
  if (viewerUserId && reporterUserId && viewerUserId === reporterUserId) return true
  if (stage === 'pending_solution') {
    return Boolean(viewerUserId && qualityDispatchResponsibleUserIds(item).has(viewerUserId))
  }
  if (stage === 'pending_reporter_confirm') {
    return Boolean(viewerUserId && reporterUserId && viewerUserId === reporterUserId)
  }
  return false
}

function qualityDispatchVisibleRows(rows = []) {
  const byRepair = new Map()
  normalizeList(rows).filter(viewerCanSeeQualityDispatch).forEach((item, index) => {
    const key = firstText(item.repairOrderId, item.repair_order_id, item.repairNo, item.repair_no, `quality:${index}`)
    const current = byRepair.get(key)
    if (!current) {
      byRepair.set(key, item)
      return
    }
    const currentTime = new Date(firstText(current.updatedAt, current.updated_at, current.createdAt, current.created_at)).getTime()
    const itemTime = new Date(firstText(item.updatedAt, item.updated_at, item.createdAt, item.created_at)).getTime()
    if (!Number.isNaN(itemTime) && (Number.isNaN(currentTime) || itemTime >= currentTime)) {
      byRepair.set(key, item)
    }
  })
  return Array.from(byRepair.values())
}
function qualityDispatchContent(item) {
  return displayValue(firstText(item.abnormalDesc, item.abnormal_desc, item.abnormalReason, item.abnormal_reason, item.description, item.remark), '品质分发待处理')
}
function qualityNegotiationSource(item = {}) {
  const repairId = firstText(item.repairOrderId, item.repair_order_id)
  const exceptionId = firstText(item.exceptionId, item.exception_id)
  return supplierExceptionRows.value.find((row) => {
    const rowRepairId = firstText(
      row.qualityRepairOrderId,
      row.quality_repair_order_id,
      row.repairOrderId,
      row.repair_order_id
    )
    const rowExceptionId = firstText(row.exceptionId, row.exception_id)
    return (repairId && rowRepairId === repairId) || (exceptionId && rowExceptionId === exceptionId)
  }) || null
}
function qualityExceptionSources(item = {}) {
  const source = qualityNegotiationSource(item) || item
  const latestNegotiation = record(source.latestNegotiation || source.latest_negotiation || source.negotiation)
  const supplierReply = record(
    latestNegotiation.supplierReply ||
    latestNegotiation.supplier_reply ||
    source.supplierReply ||
    source.supplier_reply
  )
  return [latestNegotiation, supplierReply, source]
}
function qualityExceptionField(item, field) {
  const sources = qualityExceptionSources(item)
  const fields = {
    exceptionNo: ['exceptionNo', 'exception_no', 'exceptionId', 'exception_id'],
    orderNo: ['orderNo', 'order_no', 'purchaseOrderNo', 'purchase_order_no'],
    affectedQty: ['affectedQty', 'affected_qty'],
    supplierName: ['supplierName', 'supplier_name', 'counterpartyName', 'counterparty_name'],
    moldNo: ['moldNo', 'mold_no'],
    reason: ['reason', 'description', 'remark', 'message', 'content']
  }
  const value = firstRecordText(sources, fields[field] || [])
  if (field === 'affectedQty') return displayValue(quantityDisplay(value))
  if (value) return displayValue(value)
  if (field === 'exceptionNo') {
    const exceptionId = firstRecordText(sources, ['exceptionId', 'exception_id', 'businessId', 'business_id'])
    return /^\d+$/.test(exceptionId) ? `EXC-${exceptionId.padStart(6, '0')}` : displayValue(exceptionId)
  }
  if (field === 'orderNo') return '未绑定采购单'
  if (field === 'reason') return '异常信息待核对'
  return '-'
}
function qualityExceptionStatus(item = {}) {
  return firstRecordText(qualityExceptionSources(item), ['negotiationStatus', 'negotiation_status', 'status']).toLowerCase() || 'waiting_procurement'
}
function qualityExceptionStatusLabel(item = {}) {
  const linkedSource = qualityNegotiationSource(item)
  if (!linkedSource) return qualityDispatchStageLabel(item)
  const status = qualityExceptionStatus(item)
  const subStatus = firstText(linkedSource.subStatus, linkedSource.sub_status)
  const replacementDeliveryNo = firstText(linkedSource.replacementDeliveryNo, linkedSource.replacement_delivery_no)
  if (['archived', 'closed', 'completed'].includes(status)) return '已归档'
  if (['pending_supplier', 'waiting_supplier_reply'].includes(status)) return '待供应商处理'
  if (status === 'waiting_internal_approval') return '采购方审批中'
  if (['supplier_replied', 'buyer_reviewing'].includes(status)) return '待确认'
  if (['buyer_confirmed', 'supplier_acknowledged'].includes(status)) {
    if (subStatus.includes('补发') && !replacementDeliveryNo) return '待供应商补货'
    if (replacementDeliveryNo) return '待核对归档'
    return '待采购处理'
  }
  return '待协商'
}
function qualityExceptionStartedAt(item = {}) {
  const source = qualityNegotiationSource(item) || {}
  const latest = record(source.latestNegotiation || source.latest_negotiation || source.negotiation)
  return formatQuoteDate(firstText(
    latest.createdAt,
    latest.created_at,
    source.reportedAt,
    source.reported_at,
    source.createdAt,
    source.created_at
  ))
}
function qualityExceptionQuestion(item = {}) {
  const value = firstRecordText(qualityExceptionSources(item), ['question'])
  return displayValue(value, '待填写协商问题')
}
function qualityNegotiationInteractionType(item = {}) {
  const source = qualityNegotiationSource(item)
  if (!source) return ''
  const sources = qualityExceptionSources(item)
  const status = qualityExceptionStatus(item)
  const actionValue = sources.map((source) => source.allowedActions || source.allowed_actions).find((value) => Array.isArray(value))
  const actions = new Set(normalizeList(actionValue).map((value) => String(value)))
  const allowedAction = firstText(source.allowedAction, source.allowed_action)
  if (allowedAction) actions.add(allowedAction)
  if (actions.has('production_exception_negotiation') || ['', 'pending', 'open', 'processing', 'waiting_procurement', 'reopened', 'manual_required'].includes(status)) return 'start'
  if (actions.has('production_exception_buyer_confirm') || ['supplier_replied', 'buyer_reviewing'].includes(status)) return 'buyer_confirm'
  if (actions.has('production_exception_archive') && ['buyer_confirmed', 'supplier_acknowledged'].includes(status)) return 'archive'
  return ''
}
function qualityDispatchExceptionLines(item = {}) {
  const source = qualityNegotiationSource(item) || item
  const lines = normalizeList(source.lineItems || source.line_items || source.orderLineOptions || source.order_line_options)
  if (lines.length) return lines
  const detailId = firstText(source.purchaseOrderDetailId, source.purchase_order_detail_id, item.purchaseOrderDetailId, item.purchase_order_detail_id)
  if (!detailId) return []
  return [{
    orderDetailId: detailId,
    purchaseOrderDetailId: detailId,
    materialNo: firstText(source.materialNo, source.material_no, item.partNo, item.part_no),
    materialName: firstText(source.materialName, source.material_name, item.partName, item.part_name),
    quantity: firstText(source.affectedQty, source.affected_qty, item.affectedQty, item.affected_qty),
    unit: firstText(source.unit, item.unit)
  }]
}
function qualityNegotiationLineItems(item = {}) {
  return qualityDispatchExceptionLines(item)
    .map((line) => ({
      ...line,
      orderDetailId: firstText(line.orderDetailId, line.order_detail_id, line.purchaseOrderDetailId, line.purchase_order_detail_id),
      quantity: firstText(line.quantity, line.qty, line.affectedQty, line.affected_qty, line.orderQuantity, line.order_quantity)
    }))
    .filter((line) => firstText(line.orderDetailId))
}
function qualityDispatchLineKey(line = {}, index = 0) {
  return firstText(line.purchaseOrderDetailId, line.purchase_order_detail_id, line.orderDetailId, line.order_detail_id, line.lineKey, `line-${index}`)
}
function qualityDispatchLineLabel(line = {}, index = 0) {
  return displayValue([
    firstText(line.materialNo, line.material_no),
    firstText(line.materialName, line.material_name),
    firstText(line.partNo, line.part_no),
    firstText(line.partName, line.part_name)
  ].filter(Boolean).join(' / '), `明细 ${index + 1}`)
}
function qualityDispatchLineQuantity(line = {}) {
  const quantity = quantityDisplay(firstText(line.quantity, line.qty, line.affectedQty, line.affected_qty, line.orderQuantity, line.order_quantity))
  const unit = firstText(line.unit, line.unitName, line.unit_name)
  return quantity ? `${quantity}${unit}` : '数量待确认'
}
function qualityNegotiationCanStart(item = {}) {
  return qualityNegotiationInteractionType(item) === 'start'
}
function qualityNegotiationDefaultQuestion(item = {}) {
  const source = qualityNegotiationSource(item) || item
  const orderNo = firstText(source.orderNo, source.order_no, item.relatedDocNo, item.related_doc_no) || '采购单'
  const part = firstText(source.partNo, source.part_no, item.partNo, item.part_no)
  return `请确认${orderNo}${part ? ` ${part}` : ''}的处理方案、影响数量、预计交期及金额调整。`
}
function qualityNegotiationQuestionType(item = {}) {
  const source = qualityNegotiationSource(item) || item
  const settlementChoiceEnabled = firstText(source.handleType, source.handle_type) === 'deduction' ||
    firstText(source.collaborationMode, source.collaboration_mode) === 'supplier_choice'
  return settlementChoiceEnabled ? 'refund_or_supplement_price' : 'replacement'
}
async function openQualityNegotiation(item) {
  if (!qualityNegotiationCanStart(item)) return
  qualityNegotiationTarget.value = item
  qualityNegotiationQuestion.value = qualityNegotiationDefaultQuestion(item)
  await submitQualityNegotiation()
}
async function submitQualityNegotiation() {
  const item = qualityNegotiationTarget.value
  const question = firstText(qualityNegotiationQuestion.value)
  if (!item || !question || qualityNegotiationSubmitting.value) return
  const source = qualityNegotiationSource(item) || {}
  const negotiation = record(source.latestNegotiation || source.latest_negotiation || source.negotiation)
  const payload = {
    exceptionId: firstText(source.exceptionId, source.exception_id),
    negotiationId: firstText(negotiation.id, negotiation.negotiationId, negotiation.negotiation_id, source.negotiationId, source.negotiation_id),
    orderId: firstText(source.purchaseOrderId, source.purchase_order_id, source.orderId, source.order_id),
    orderDetailId: firstText(source.purchaseOrderDetailId, source.purchase_order_detail_id, source.orderDetailId, source.order_detail_id),
    supplierId: firstText(source.supplierId, source.supplier_id, source.partnerId, source.partner_id),
    orderType: firstText(source.orderType, source.order_type, source.relatedDocType, source.related_doc_type),
    proposalVersion: firstText(source.proposalVersion, source.proposal_version) || 1,
    tenantId: firstText(source.tenantId, source.tenant_id),
    questionType: qualityNegotiationQuestionType(item),
    question,
    lineItems: qualityNegotiationLineItems(item),
    expectedVersion: firstText(source.expectedVersion, source.expected_version, source.statusVersion, source.status_version),
    idempotencyKey: `erp-exception:${firstText(source.exceptionId, source.exception_id)}:start:${firstText(source.statusVersion, source.status_version) || '0'}`
  }
  qualityNegotiationSubmitting.value = true
  try {
    const result = await purchaseAiWorkbenchApi.startProductionExceptionNegotiation(payload)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '确认并发起协商失败')
    qualityNegotiationTarget.value = null
    toast.showToast('已确认并发起协商')
    await Promise.all([loadSupplierExceptionTodos(), loadQualityDispatchTodos()])
  } catch (error) {
    toast.showErrorToast(error?.message || '确认并发起协商失败')
  } finally {
    qualityNegotiationSubmitting.value = false
  }
}
function drawingAnomalyRowsFromNotifications(rows) {
  const byOrder = new Map()
  normalizeList(rows)
    .filter((item) => notificationType(item) === 'processor_drawing_anomaly_reported')
    .forEach((item, index) => {
      const payload = notificationPayload(item)
      const orderNo = firstText(payload.orderNo, payload.order_no, item.orderNo, item.order_no)
      const source = firstText(item.notificationType, item.notification_type) ? 'erp' : 'role'
      const key = orderNo || `${source}:${firstText(item.id, item.notificationId, item.notification_id, index)}`
      if (source === 'erp' && byOrder.has(key)) return
      byOrder.set(key, item)
    })
  return Array.from(byOrder.values()).sort((left, right) => {
    const leftTime = new Date(firstText(left.createdAt, left.created_at)).getTime() || 0
    const rightTime = new Date(firstText(right.createdAt, right.created_at)).getTime() || 0
    return rightTime - leftTime
  })
}
function drawingAnomalyKey(item) {
  const payload = notificationPayload(item)
  return firstText(item.id, item.notificationId, item.notification_id, payload.orderNo, payload.order_no, payload.projectNo, payload.project_no, Math.random())
}
function drawingAnomalyTitle(item) {
  const payload = notificationPayload(item)
  return displayValue(firstText(item.title, payload.meta, payload.title), '图纸型号异常')
}
function drawingAnomalyContent(item) {
  const payload = notificationPayload(item)
  return displayValue(firstText(item.message, item.content, payload.message, payload.content, payload.summary), '加工方反馈图纸文件问题，请核对图纸/物料版本并回复加工方。')
}
function drawingAnomalyMeta(item) {
  const payload = notificationPayload(item)
  return [
    { label: '项目号', value: firstText(payload.projectNo, payload.project_no, item.projectNo, item.project_no) },
    { label: '模具号', value: firstText(payload.moldNo, payload.mold_no, item.moldNo, item.mold_no) },
    { label: '零件号', value: firstText(payload.partNo, payload.part_no, item.partNo, item.part_no) },
    { label: '加工方', value: firstText(payload.supplierName, payload.supplier_name, item.supplierName, item.supplier_name) }
  ].filter((entry) => firstText(entry.value)).map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}

function todoSource(todo = {}) {
  const source = record(todo)
  const payload = payloadOf(source)
  const order = record(payload.order || source.order)
  const orderPayload = payloadOf(order)
  const quote = record(payload.quoteResult || payload.quote_result || source.quoteResult || source.quote_result)
  const erpPayload = record(payload.erpPayload || payload.erp_payload || order.erpPayload || order.erp_payload)
  return { payload, order, orderPayload, quote, erpPayload }
}

function todoKey(todo = {}, index = 0) {
  const { payload, order, quote } = todoSource(todo)
  return firstText(
    todo.id,
    todo.taskId,
    todo.task_id,
    payload.id,
    payload.itemKey,
    order.id,
    quote.orderSupplierId,
    quote.supplierId,
    `${todo.kind || 'todo'}:${index}`
  )
}

function todoTitle(todo = {}) {
  const { payload, order, orderPayload } = todoSource(todo)
  return displayValue(
    firstText(
      todo.title,
      payload.title,
      order.title,
      orderPayload.title,
      orderPayload.orderNo,
      orderPayload.order_no,
      order.orderNo,
      order.order_no
    ),
    '采购待办'
  )
}

function todoSubtitle(todo = {}) {
  const { payload, order, orderPayload, quote } = todoSource(todo)
  return displayValue(
    firstText(
      todo.subtitle,
      payload.subtitle,
      todo.summary,
      payload.summary,
      quote.supplierName ? `${quote.supplierName} 已提交报价` : '',
      orderPayload.description,
      order.description,
      todoRequestNo(todo) ? `采购申请 ${todoRequestNo(todo)}` : ''
    ),
    `等待${roleLabelText.value}处理`
  )
}

function todoMold(todo = {}) {
  const { payload, order, orderPayload, erpPayload } = todoSource(todo)
  return firstText(
    todo.moldNo,
    todo.mold_no,
    payload.moldNo,
    payload.mold_no,
    orderPayload.moldNo,
    orderPayload.mold_no,
    erpPayload.moldNo,
    erpPayload.mold_no,
    order.moldNo,
    order.mold_no
  )
}

function todoPurchaseOrderNo(todo = {}) {
  const { payload, order, orderPayload } = todoSource(todo)
  return firstText(
    todo.purchaseOrderNo,
    todo.purchase_order_no,
    todo.orderNo,
    todo.order_no,
    payload.purchaseOrderNo,
    payload.orderNo,
    payload.order_no,
    orderPayload.purchaseOrderNo,
    orderPayload.orderNo,
    orderPayload.order_no,
    order.orderNo,
    order.order_no
  )
}

function todoRequestNo(todo = {}) {
  const { payload, order, orderPayload, erpPayload } = todoSource(todo)
  return firstText(
    todo.requestNo,
    todo.request_no,
    todo.businessNo,
    todo.business_no,
    payload.requestNo,
    payload.request_no,
    orderPayload.requestNo,
    orderPayload.request_no,
    erpPayload.requestNo,
    erpPayload.request_no,
    order.requestNo,
    order.request_no
  )
}

function firstPurchaseOrderId(...values) {
  for (const value of values) {
    const text = firstText(value)
    if (!text) continue
    if (/^(price-approval|order-compare|supplier|dispatch):/i.test(text)) continue
    if (/^[1-9]\d*$/.test(text)) return text
    const match = text.match(/^(?:erp[-_:]?purchase[-_:]?order|purchase[-_:]?order|erp|order)[:_-]([1-9]\d*)$/i)
    if (match) return text
  }
  return ''
}

function todoPurchaseOrderId(todo = {}) {
  const source = record(todo)
  const { payload, order, orderPayload, erpPayload } = todoSource(source)
  const splitGroupKey = todoGroupId(source)
  const purchaseOrder = record(
    source.purchaseOrder ||
      source.purchase_order ||
      payload.purchaseOrder ||
      payload.purchase_order ||
      order.purchaseOrder ||
      order.purchase_order ||
      erpPayload.purchaseOrder ||
      erpPayload.purchase_order
  )
  const sourceOrder = record(
    source.sourceOrder ||
      source.source_order ||
      payload.sourceOrder ||
      payload.source_order ||
      order.sourceOrder ||
      order.source_order ||
      erpPayload.sourceOrder ||
      erpPayload.source_order
  )
  return firstPurchaseOrderId(
    source.purchaseOrderId,
    source.purchase_order_id,
    source.externalOrderId,
    source.external_order_id,
    source.externalPurchaseOrderId,
    source.external_purchase_order_id,
    splitGroupKey ? `group:${splitGroupKey}` : '',
    source.sourceOrderId,
    source.source_order_id,
    source.sourcePurchaseOrderId,
    source.source_purchase_order_id,
    source.erpOrderId,
    source.erp_order_id,
    source.erpPurchaseOrderId,
    source.erp_purchase_order_id,
    payload.purchaseOrderId,
    payload.purchase_order_id,
    payload.externalOrderId,
    payload.external_order_id,
    payload.externalPurchaseOrderId,
    payload.external_purchase_order_id,
    payload.sourceOrderId,
    payload.source_order_id,
    payload.sourcePurchaseOrderId,
    payload.source_purchase_order_id,
    payload.erpOrderId,
    payload.erp_order_id,
    payload.erpPurchaseOrderId,
    payload.erp_purchase_order_id,
    payload.orderId,
    payload.order_id,
    order.id,
    order.externalOrderId,
    order.external_order_id,
    order.externalPurchaseOrderId,
    order.external_purchase_order_id,
    order.sourceOrderId,
    order.source_order_id,
    order.sourcePurchaseOrderId,
    order.source_purchase_order_id,
    order.erpOrderId,
    order.erp_order_id,
    order.erpPurchaseOrderId,
    order.erp_purchase_order_id,
    order.purchaseOrderId,
    order.purchase_order_id,
    orderPayload.purchaseOrderId,
    orderPayload.purchase_order_id,
    orderPayload.externalOrderId,
    orderPayload.external_order_id,
    orderPayload.externalPurchaseOrderId,
    orderPayload.external_purchase_order_id,
    orderPayload.sourceOrderId,
    orderPayload.source_order_id,
    orderPayload.sourcePurchaseOrderId,
    orderPayload.source_purchase_order_id,
    orderPayload.erpOrderId,
    orderPayload.erp_order_id,
    orderPayload.erpPurchaseOrderId,
    orderPayload.erp_purchase_order_id,
    erpPayload.purchaseOrderId,
    erpPayload.purchase_order_id,
    erpPayload.externalOrderId,
    erpPayload.external_order_id,
    erpPayload.externalPurchaseOrderId,
    erpPayload.external_purchase_order_id,
    erpPayload.sourceOrderId,
    erpPayload.source_order_id,
    erpPayload.sourcePurchaseOrderId,
    erpPayload.source_purchase_order_id,
    erpPayload.erpOrderId,
    erpPayload.erp_order_id,
    erpPayload.erpPurchaseOrderId,
    erpPayload.erp_purchase_order_id,
    erpPayload.orderId,
    erpPayload.order_id,
    purchaseOrder.id,
    purchaseOrder.purchaseOrderId,
    purchaseOrder.purchase_order_id,
    purchaseOrder.orderId,
    purchaseOrder.order_id,
    sourceOrder.id,
    sourceOrder.purchaseOrderId,
    sourceOrder.purchase_order_id,
    sourceOrder.orderId,
    sourceOrder.order_id
  )
}

function normalPurchaseDeliveryOrderId(todo = {}) {
  const sources = workbenchSourceRecords(todo)
  const erpValues = sources.flatMap((source) => [
    source.erpOrderId,
    source.erp_order_id,
    source.purchaseOrderErpId,
    source.purchase_order_erp_id
  ])
  const fallbackValues = sources.flatMap((source) => [
    source.purchaseOrderId,
    source.purchase_order_id,
    source.orderId,
    source.order_id
  ])
  for (const value of [...erpValues, ...fallbackValues]) {
    const text = firstText(value)
    if (!text) continue
    if (/^[1-9]\d*$/.test(text)) return text
    const match = text.match(/(?:erp[-_:]?purchase[-_:]?order|purchase[-_:]?order|erp[-_:]?order|order|erp)[:_-]([1-9]\d*)$/i)
    if (match) return match[1]
  }
  const fallback = firstText(todoPurchaseOrderId(todo))
  if (/^[1-9]\d*$/.test(fallback)) return fallback
  const fallbackMatch = fallback.match(/(?:order|group|erp)[:_-]([1-9]\d*)$/i)
  return fallbackMatch?.[1] || ''
}

function priceApprovalGroupExecutionKey(todo = {}, owner = {}, preview = {}) {
  const groupId = firstText(
    todoGroupId(todo),
    todoGroupId(owner),
    preview.groupId,
    preview.group_id,
    preview.splitGroupId,
    preview.split_group_id
  )
  if (!groupId) return ''
  return /^group:/i.test(groupId) ? groupId : `group:${groupId}`
}

function priceApprovalExplicitOrderKey(source = {}) {
  const item = record(source)
  const { payload, order, orderPayload, erpPayload } = todoSource(item)
  const purchaseOrder = record(
    item.purchaseOrder ||
      item.purchase_order ||
      payload.purchaseOrder ||
      payload.purchase_order ||
      order.purchaseOrder ||
      order.purchase_order ||
      erpPayload.purchaseOrder ||
      erpPayload.purchase_order
  )
  const sourceOrder = record(
    item.sourceOrder ||
      item.source_order ||
      payload.sourceOrder ||
      payload.source_order ||
      order.sourceOrder ||
      order.source_order ||
      erpPayload.sourceOrder ||
      erpPayload.source_order
  )
  return firstPurchaseOrderId(
    item.requestKey,
    item.request_key,
    payload.requestKey,
    payload.request_key,
    order.requestKey,
    order.request_key,
    orderPayload.requestKey,
    orderPayload.request_key,
    erpPayload.requestKey,
    erpPayload.request_key,
    purchaseOrder.requestKey,
    purchaseOrder.request_key,
    sourceOrder.requestKey,
    sourceOrder.request_key,
    item.purchaseOrderId,
    item.purchase_order_id,
    item.externalOrderId,
    item.external_order_id,
    item.externalPurchaseOrderId,
    item.external_purchase_order_id,
    payload.purchaseOrderId,
    payload.purchase_order_id,
    payload.externalOrderId,
    payload.external_order_id,
    payload.externalPurchaseOrderId,
    payload.external_purchase_order_id,
    order.purchaseOrderId,
    order.purchase_order_id,
    order.externalOrderId,
    order.external_order_id,
    order.externalPurchaseOrderId,
    order.external_purchase_order_id,
    orderPayload.purchaseOrderId,
    orderPayload.purchase_order_id,
    orderPayload.externalOrderId,
    orderPayload.external_order_id,
    orderPayload.externalPurchaseOrderId,
    orderPayload.external_purchase_order_id,
    erpPayload.purchaseOrderId,
    erpPayload.purchase_order_id,
    erpPayload.externalOrderId,
    erpPayload.external_order_id,
    erpPayload.externalPurchaseOrderId,
    erpPayload.external_purchase_order_id,
    purchaseOrder.purchaseOrderId,
    purchaseOrder.purchase_order_id,
    purchaseOrder.externalOrderId,
    purchaseOrder.external_order_id,
    sourceOrder.purchaseOrderId,
    sourceOrder.purchase_order_id,
    sourceOrder.externalOrderId,
    sourceOrder.external_order_id
  )
}

function priceApprovalExecutionItemKey(todo = {}, owner = {}, preview = {}) {
  const groupKey = priceApprovalGroupExecutionKey(todo, owner, preview)
  if (groupKey) return groupKey
  return firstPurchaseOrderId(
    priceApprovalExplicitOrderKey(owner),
    priceApprovalExplicitOrderKey(todo),
    preview.purchaseOrderId,
    preview.purchase_order_id,
    preview.requestKey,
    preview.request_key,
    preview.externalOrderId,
    preview.external_order_id,
    preview.erpPurchaseOrderId,
    preview.erp_purchase_order_id
  )
}

function priceApprovalGroupIdForSubmission(value) {
  const groupId = firstText(value)
  if (!groupId) return ''
  return numericIdFromItemKey(groupId, 'group') || groupId
}

function priceApprovalPurchaseOrderIdForSubmission() {
  const groupId = priceApprovalSubmissionGroupId.value
  const orderId = firstText(
    priceApprovalOrder.value?.id,
    priceApprovalOrder.value?.purchaseOrderId,
    priceApprovalOrder.value?.purchase_order_id
  )
  if (orderId && groupId && orderId === groupId) return `group:${groupId}`
  return firstText(orderId, priceApprovalSubmissionPurchaseOrderId.value)
}

function todoRequestId(todo = {}) {
  // A computed property can run before the approval target is selected.
  // `todo = {}` only handles `undefined`; an explicit `null` still needs
  // normalizing before reading requestId.
  const source = record(todo)
  const { payload, order, orderPayload, erpPayload } = todoSource(source)
  return firstText(
    source.requestId,
    source.request_id,
    source.externalRequestId,
    payload.requestId,
    payload.request_id,
    payload.externalRequestId,
    orderPayload.requestId,
    orderPayload.request_id,
    erpPayload.requestId,
    erpPayload.request_id,
    erpPayload.id,
    order.externalRequestId
  )
}

function todoGroupId(todo = {}) {
  const source = record(todo)
  const { payload, quote, orderPayload } = todoSource(source)
  return firstText(
    source.groupId,
    source.group_id,
    payload.groupId,
    payload.group_id,
    quote.groupId,
    quote.group_id,
    quote.inquiryGroupId,
    quote.inquiry_group_id,
    orderPayload.groupId,
    orderPayload.group_id
  )
}

function todoSupplierId(todo = {}) {
  const { payload, quote, orderPayload } = todoSource(todo)
  return firstText(
    todo.supplierId,
    todo.supplier_id,
    payload.supplierId,
    payload.supplier_id,
    quote.supplierId,
    quote.supplier_id,
    quote.externalSupplierId,
    quote.external_supplier_id,
    orderPayload.supplierId,
    orderPayload.supplier_id
  )
}

function todoDispatchId(todo = {}) {
  const { payload, quote } = todoSource(todo)
  return firstText(
    payload.dispatchId,
    payload.dispatch_id,
    quote.dispatchId,
    quote.dispatch_id,
    quote.inquiryDispatchId,
    quote.inquiry_dispatch_id
  )
}

function todoSupplierName(todo = {}) {
  const { payload, quote, orderPayload } = todoSource(todo)
  return firstText(
    todo.supplierName,
    todo.supplier_name,
    payload.supplierName,
    payload.supplier_name,
    quote.supplierName,
    quote.supplier_name,
    orderPayload.supplierName,
    orderPayload.supplier_name
  )
}

function todoStatus(todo = {}) {
  const { payload, order, orderPayload } = todoSource(todo)
  if (todo.kind === 'buyer_quote_notification') return '已报价'
  const priced = firstText(todo.pricedCount, todo.priced_count, payload.pricedCount, payload.priced_count)
  const unpriced = firstText(todo.unpricedCount, todo.unpriced_count, payload.unpricedCount, payload.unpriced_count)
  if (priced || unpriced) return `有价${priced || 0} / 无价${unpriced || 0}`
  return firstText(
    todo.statusLabel,
    todo.status_label,
    payload.statusLabel,
    payload.status_label,
    orderPayload.statusLabel,
    orderPayload.status_label,
    order.statusLabel,
    order.status_label,
    todo.status,
    payload.status,
    '待处理'
  )
}

function todoBadges(todo = {}) {
  return uniqueTexts([
    todoMold(todo) ? `模具 ${todoMold(todo)}` : '',
    todoPurchaseOrderNo(todo) ? `采购单 ${todoPurchaseOrderNo(todo)}` : '',
    todoRequestNo(todo) ? `申请 ${todoRequestNo(todo)}` : '',
    todoSupplierName(todo) ? `供应商 ${todoSupplierName(todo)}` : ''
  ]).slice(0, 4)
}

function recordHasValues(item = {}) {
  return Object.keys(record(item)).length > 0
}

function numericValue(value) {
  if (value === undefined || value === null || value === '') return null
  const number = Number(value)
  if (Number.isFinite(number)) return number
  const match = firstText(value).match(/-?\d+(?:\.\d+)?/)
  if (!match) return null
  const parsed = Number(match[0])
  return Number.isFinite(parsed) ? parsed : null
}

function firstNumber(records = [], keys = []) {
  for (const item of records) {
    const source = record(item)
    for (const key of keys) {
      const number = numericValue(source[key])
      if (number !== null) return number
    }
  }
  return null
}

function booleanValue(value) {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  const text = firstText(value).toLowerCase()
  if (['true', '1', 'yes', 'y'].includes(text)) return true
  if (['false', '0', 'no', 'n'].includes(text)) return false
  return null
}

function firstBoolean(records = [], keys = [], fallback = false) {
  for (const item of records) {
    const source = record(item)
    for (const key of keys) {
      const value = booleanValue(source[key])
      if (value !== null) return value
    }
  }
  return fallback
}

function firstPositiveNumber(records = [], keys = []) {
  const number = firstNumber(records, keys)
  return number !== null && number > 0 ? number : null
}

function firstRecordText(records = [], keys = []) {
  for (const item of records) {
    const source = record(item)
    for (const key of keys) {
      const text = firstText(source[key])
      if (text) return text
    }
  }
  return ''
}

function uniqueRecordRows(rows = []) {
  const seen = new Set()
  return rows
    .map((item) => record(item))
    .filter(recordHasValues)
    .filter((item, index) => {
      const key = firstText(
        item.requestDetailId,
        item.request_detail_id,
        item.detailId,
        item.detail_id,
        item.id,
        item.itemId,
        item.item_id,
        item.partNo,
        item.part_no,
        item.materialCode,
        item.material_code,
        `row:${index}`
      )
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

function workbenchSourceRecords(row = {}) {
  const executions = workbenchExecutionRows(row)
  if (executions.length) {
    return executions.flatMap((item) => workbenchSourceRecords(item))
  }
  const { payload, order, orderPayload, erpPayload } = todoSource(row)
  const erpProgress = record(payload.erpProgress || payload.erp_progress || order.erpProgress || order.erp_progress || erpPayload.erpProgress || erpPayload.erp_progress)
  const erpItem = record(
    payload.erpExecutionItem ||
      payload.erp_execution_item ||
      orderPayload.erpExecutionItem ||
      orderPayload.erp_execution_item ||
      order.erpExecutionItem ||
      order.erp_execution_item ||
      erpPayload.erpExecutionItem ||
      erpPayload.erp_execution_item
  )
  const erpDetail = record(
    payload.erpExecutionDetail ||
      payload.erp_execution_detail ||
      orderPayload.erpExecutionDetail ||
      orderPayload.erp_execution_detail ||
      order.erpExecutionDetail ||
      order.erp_execution_detail ||
      erpPayload.erpExecutionDetail ||
      erpPayload.erp_execution_detail
  )
  return [row, payload, order, orderPayload, erpPayload, erpProgress, erpItem, erpDetail, record(erpDetail.item), record(payload.group), record(erpPayload.group)]
    .filter(recordHasValues)
}

function todoClaimStatus(todo = {}) {
  return firstRecordText(workbenchSourceRecords(todo), ['claimStatus', 'claim_status']).toLowerCase() || 'not_required'
}

function todoClaimVersion(todo = {}) {
  return firstNumber(workbenchSourceRecords(todo), ['claimVersion', 'claim_version']) || 0
}

function todoCanClaim(todo = {}) {
  return firstBoolean(workbenchSourceRecords(todo), ['canClaim', 'can_claim'])
}

function todoCanProcess(todo = {}) {
  return firstBoolean(workbenchSourceRecords(todo), ['canProcess', 'can_process'])
}

function todoClaimedBuyerName(todo = {}) {
  return firstRecordText(workbenchSourceRecords(todo), ['buyerName', 'buyer_name'])
}

function manualDispatchSourceRecords(row = {}) {
  return workbenchSourceRecords(row)
}

function manualDispatchBatchNo(row = {}) {
  return firstRecordText(manualDispatchSourceRecords(row), [
    'manualDispatchBatchNo',
    'manual_dispatch_batch_no',
  ])
}

function manualDispatchStatus(row = {}) {
  return firstRecordText(manualDispatchSourceRecords(row), [
    'manualDispatchStatus',
    'manual_dispatch_status',
  ]).toLowerCase()
}

function manualDispatchOriginLabel(row = {}) {
  return firstRecordText(manualDispatchSourceRecords(row), [
    'originLabel',
    'origin_label',
  ]) || '无人接单重采源单'
}

function isManualDispatchSourceRow(row = {}) {
  const records = manualDispatchSourceRecords(row)
  const origins = records.flatMap((item) => [item.originType, item.origin_type])
    .map((value) => firstText(value).toLowerCase())
  const processingStatuses = records.flatMap((item) => [
    item.processingStatus,
    item.processing_status,
    item.supplierReleaseStatus,
    item.supplier_release_status,
  ]).map((value) => firstText(value).toLowerCase())
  return origins.includes('candidate_exhausted_source') || processingStatuses.includes('manual_required')
}

function isUnmannedPurchaseOrderRow(row = {}) {
  const records = workbenchSourceRecords(row)
  const origins = records.flatMap((item) => [
    item.originType,
    item.origin_type,
    item.orderOriginType,
    item.order_origin_type,
  ]).map((value) => firstText(value).toLowerCase())
  if (origins.some((value) => ['candidate_exhausted_source', 'candidate_exhausted_direct'].includes(value))) {
    return true
  }
  const originLabels = records.flatMap((item) => [
    item.originLabel,
    item.origin_label,
  ]).map((value) => firstText(value))
  if (originLabels.some((value) => value.includes('无人接单') || value.includes('无人截单'))) {
    return true
  }
  return records.some((item) => Boolean(
    firstText(
      item.manualDispatchBatchId,
      item.manual_dispatch_batch_id,
      item.manualSourceOrderId,
      item.manual_source_order_id
    )
  ))
}

function manualDispatchDetailCount(row = {}) {
  const records = manualDispatchSourceRecords(row)
  const explicit = firstPositiveNumber(records, [
    'manualUnmatchedDetailCount',
    'manual_unmatched_detail_count',
    'unmatchedDetailCount',
    'unmatched_detail_count',
  ])
  const arrays = records.flatMap((item) => [
    normalizeList(item.manualUnmatchedDetails),
    normalizeList(item.manual_unmatched_details),
    normalizeList(item.unmatchedDetails),
    normalizeList(item.unmatched_details),
  ])
  return Math.max(explicit || 0, ...arrays.map((items) => items.length), 0) || '若干'
}

function manualDispatchOrderId(row = {}) {
  const records = manualDispatchSourceRecords(row)
  const candidates = records.flatMap((item) => [
    item.externalOrderId,
    item.external_order_id,
    item.purchaseOrderId,
    item.purchase_order_id,
    item.orderId,
    item.order_id,
    item.id,
  ])
  for (const candidate of candidates) {
    const value = String(candidate ?? '').trim()
    if (/^[1-9]\d*$/.test(value)) return value
    const match = value.match(/^(?:erp[-_:]?purchase[-_:]?order|purchase[-_:]?order|erp|order)[:_-]([1-9]\d*)$/i)
    if (match) return match[1]
  }
  return ''
}

function manualDispatchActionLabel(row = {}) {
  return {
    approval_pending: '查看审批进度',
    returned: '退回修改',
    completed: '查看执行订单',
    draft: '继续填写',
  }[manualDispatchStatus(row)] || '开始处理'
}

function openManualDispatch(row = {}) {
  const orderId = manualDispatchOrderId(row)
  if (!orderId) {
    toast.showErrorToast('缺少 ERP 订单 ID，无法打开重采单')
    return
  }
  manualDispatchTargetOrderId.value = orderId
  manualDispatchOpenRequest.value += 1
}

async function handleManualDispatchUpdated() {
  await refreshPurchaseWorkbench()
}

function recordArrayByKeys(records = [], keys = []) {
  const rows = []
  records.forEach((item) => {
    const source = record(item)
    keys.forEach((key) => {
      rows.push(...normalizeList(source[key]).map((row) => record(row)).filter(recordHasValues))
    })
  })
  return rows
}

function workbenchSplitGroupRecords(row = {}) {
  const records = workbenchSourceRecords(row)
  return uniqueRecordRows(recordArrayByKeys(records, [
    'splitGroups',
    'split_groups',
    'groups',
    'groupList',
    'group_list',
    'materialGroups',
    'material_groups'
  ]))
}

function workbenchDetailRows(row = {}) {
  const authoritativeDetails = cachedAuthoritativePurchaseOrderDetails(row)
  if (authoritativeDetails.length) return authoritativeDetails
  return workbenchDetailRowsFromSnapshot(row)
}

function workbenchDetailRowsFromSnapshot(row = {}) {
  const records = workbenchSourceRecords(row)
  const detailKeys = [
    'details',
    'items',
    'rows',
    'materialRows',
    'material_rows',
    'pendingDetails',
    'pending_details',
    'detailList',
    'detail_list',
    'groupDetails',
    'group_details',
    'requestDetails',
    'request_details',
    'orderDetails',
    'order_details',
    'deliveryDetails',
    'delivery_details'
  ]
  const directRows = uniqueRecordRows(recordArrayByKeys(records, detailKeys))
  if (directRows.length) return directRows
  return uniqueRecordRows(recordArrayByKeys(workbenchSplitGroupRecords(row), detailKeys))
}

function cachedAuthoritativePurchaseOrderDetails(row = {}) {
  const order = cachedAuthoritativePurchaseOrder(row)
  return order ? purchaseOrderAuthoritativeDetails(order) : []
}

function cachedAuthoritativePurchaseOrder(row = {}) {
  void drawingOrderDetailVersion.value
  const purchaseOrderId = todoPurchaseOrderId(row)
  if (!purchaseOrderId) return null
  const cached = drawingOrderDetailCache.get(purchaseOrderId)
  return cached && typeof cached.then !== 'function' ? record(cached) : null
}

function workbenchMaterialLabel(source = {}, details = []) {
  const text = firstRecordText([source, ...details], [
    'bizType',
    'biz_type',
    'sheetType',
    'sheet_type',
    'sourceType',
    'source_type',
    'materialType',
    'material_type',
    'procurementCategory',
    'procurement_category',
    'materialCategory',
    'material_category',
    'itemCategory',
    'item_category',
    'categoryType',
    'category_type',
    'groupKey',
    'group_key',
    'type'
  ])
  if (/钢|steel|plate|sheet/i.test(text)) return '钢料'
  if (/五金|零件|标准件|螺丝|螺钉|垫圈|轴承|hardware|standard|part|component/i.test(text)) return '五金'
  return text || '物料'
}

function workbenchGroupCount(row = {}) {
  const splitGroups = workbenchSplitGroupRecords(row)
  if (splitGroups.length) {
    return splitGroups.reduce((sum, group) => {
      const details = uniqueRecordRows(recordArrayByKeys([group], [
        'details',
        'items',
        'rows',
        'groupDetails',
        'group_details',
        'splitDetails',
        'split_details'
      ]))
      const materialLabels = uniqueTexts(details.map((item) => workbenchMaterialLabel(group, [item])))
      return sum + Math.max(materialLabels.length || 1, 1)
    }, 0)
  }
  const detailRows = workbenchDetailRows(row)
  const materialLabels = uniqueTexts(detailRows.map((item) => {
    const groupNo = firstRecordText([item], [
      'groupNo',
      'group_no',
      'splitGroupNo',
      'split_group_no',
      'erpSplitGroupNo',
      'erp_split_group_no'
    ])
    return groupNo || workbenchMaterialLabel({}, [item])
  }))
  if (materialLabels.length) return materialLabels.length
  return workbenchDetailCount(row) > 0 ? 1 : 0
}

function workbenchDetailCount(row = {}) {
  const executions = workbenchExecutionRows(row)
  if (executions.length) {
    return executions.reduce((sum, item) => sum + workbenchDetailCount(item), 0)
  }
  const records = workbenchSourceRecords(row)
  const explicit = firstPositiveNumber(records, [
    'detailCount',
    'detail_count',
    'itemCount',
    'item_count',
    'materialCount',
    'material_count',
    'totalCount',
    'total_count',
    'lineCount',
    'line_count'
  ])
  if (explicit !== null) return explicit
  const splitGroups = workbenchSplitGroupRecords(row)
  const splitTotal = splitGroups.reduce((sum, group) => {
    const groupCount = firstPositiveNumber([group], [
      'detailCount',
      'detail_count',
      'itemCount',
      'item_count',
      'materialCount',
      'material_count',
      'totalCount',
      'total_count'
    ])
    if (groupCount !== null) return sum + groupCount
    return sum + uniqueRecordRows(recordArrayByKeys([group], [
      'details',
      'items',
      'rows',
      'groupDetails',
      'group_details',
      'splitDetails',
      'split_details'
    ])).length
  }, 0)
  if (splitTotal > 0) return splitTotal
  return workbenchDetailRows(row).length || 1
}

function workbenchCompletedCount(row = {}, tone = '') {
  const executions = workbenchExecutionRows(row)
  if (executions.length) {
    return executions.reduce((sum, item) => sum + workbenchCompletedCount(item, workbenchStatusFromRow(item).tone), 0)
  }
  const records = workbenchSourceRecords(row)
  const keys = tone === 'accepting'
    ? ['acceptedCount', 'accepted_count', 'confirmedCount', 'confirmed_count', 'completedCount', 'completed_count']
    : ['deliveredCount', 'delivered_count', 'shippedCount', 'shipped_count', 'arrivalCount', 'arrival_count', 'receivedCount', 'received_count', 'completedCount', 'completed_count']
  const explicit = firstNumber(records, keys)
  if (explicit !== null) return Math.max(explicit, 0)
  if (tone === 'accepting') {
    return normalizeList(row.assignments || payloadOf(row).assignments).filter((item) => {
      const status = firstText(record(item).status).toLowerCase()
      return ['accepted', 'order_accepted', 'supplier_order_accepted', 'submitted_to_erp'].includes(status)
    }).length
  }
  return 0
}

function extractMoldLabel(value) {
  const text = firstText(value)
  const match = text.match(/M\d{4,}(?:[.-]?P\d+)?/i)
  return match ? match[0] : ''
}

const WORKBENCH_MOLD_KEYS = [
  'moldNo',
  'mold_no',
  'moldCode',
  'mold_code',
  'mouldNo',
  'mould_no',
  'mouldCode',
  'mould_code',
  'projectNo',
  'project_no',
  'projectCode',
  'project_code'
]

function workbenchIsBatchMoldLabel(value) {
  return /^M\d{4,}(?:[.-]?P\d+)\b/i.test(firstText(value))
}

function workbenchMoldBaseLabel(value) {
  const match = firstText(value).match(/^(M\d{4,})(?:[.-]?P\d+)\b/i)
  return match ? match[1].toUpperCase() : ''
}

function workbenchMoldCandidates(row = {}) {
  const records = [
    ...workbenchSourceRecords(row),
    ...workbenchDetailRows(row)
  ]
  const values = records.flatMap((item) => {
    const source = record(item)
    return WORKBENCH_MOLD_KEYS.map((key) => source[key])
  })
  return uniqueTexts(values.map(extractMoldLabel))
}

function workbenchProjectLabel(row = {}) {
  const records = workbenchSourceRecords(row)
  const candidates = workbenchMoldCandidates(row)
  const direct = firstRecordText(records, WORKBENCH_MOLD_KEYS)
  const mold = candidates.find(workbenchIsBatchMoldLabel) ||
    candidates[0] ||
    extractMoldLabel(workbenchRowTitle(row)) ||
    extractMoldLabel(todoPurchaseOrderNo(row))
  if (mold) return mold
  if (direct && !/^(PO|PR|PG)\d+/i.test(direct)) return direct
  return '未识别模具'
}

function workbenchRowTitle(row = {}) {
  const records = workbenchSourceRecords(row)
  return displayValue(firstRecordText(records, [
    'requestNo',
    'request_no',
    'purchaseRequestNo',
    'purchase_request_no',
    'businessNo',
    'business_no',
    'orderNo',
    'order_no',
    'externalOrderNo',
    'external_order_no',
    'purchaseOrderNo',
    'purchase_order_no',
    'externalOrderId',
    'external_order_id',
    'itemKey',
    'item_key',
    'id'
  ]), '当前采购待办')
}

function workbenchRowType(row = {}) {
  const records = workbenchSourceRecords(row)
  const raw = firstRecordText(records, [
    'materialTypeLabel', 'material_type_label', 'materialType', 'material_type',
    'procurementCategory', 'procurement_category', 'materialCategory', 'material_category',
    'bizType', 'biz_type', 'categoryName', 'category_name'
  ])
  if (/hardware|standard|五金|标准件|零件/i.test(raw)) return '五金'
  if (/steel|plate|sheet|钢料|板料/i.test(raw)) return '钢料'
  return displayValue(raw || workbenchMaterialLabel(row, workbenchDetailRows(row)), '采购')
}

function workbenchRowDeliveryDate(row = {}) {
  const value = firstRecordText(workbenchSourceRecords(row), [
    'deliveryDate',
    'delivery_date',
    'promisedDeliveryDate',
    'promised_delivery_date',
    'expectedDate',
    'expected_date',
    'expectedDeliveryDate',
    'expected_delivery_date',
    'requiredDeliveryDate',
    'required_delivery_date',
    'planDeliveryDate',
    'plan_delivery_date',
    'requiredShipDate',
    'required_ship_date',
    'deadlineDate',
    'deadline_date'
  ])
  if (!value) return '待确认'
  const formatted = formatQuoteDate(value)
  return formatted === '-' ? displayValue(value, '待确认') : formatted
}

function normalizeSteelSplitMode(value) {
  return firstText(value).toLowerCase() === 'no_split' ? 'no_split' : 'auto_split'
}

function splitDetailSteelMode(detail = {}) {
  return firstText(detail.splitMode, detail.split_mode)
}

function splitDetailModeVersion(detail = {}) {
  return numericValue(detail.splitModeVersion ?? detail.split_mode_version) ?? 0
}

function isSteelPurchaseTodo(todo = {}, splitDetail = {}, groups = []) {
  const groupRows = normalizeList(groups)
  const detailRows = [
    ...todoTaskDetails(todo || {}),
    ...workbenchDetailRows(todo || {}),
    ...groupRows.flatMap((group) => todoGroupDetails(group))
  ]
  const records = [
    ...workbenchSourceRecords(todo || {}),
    record(splitDetail),
    ...groupRows.map(record),
    ...detailRows.map(record)
  ].filter(recordHasValues)
  const exactCategory = firstRecordText(records, [
    'materialCategory',
    'material_category',
    'procurementCategory',
    'procurement_category',
    'bizType',
    'biz_type',
    'categoryType',
    'category_type'
  ]).toLowerCase()
  if (['steel', 'steel_plate', 'steel_material', 'raw_steel', 'steel_raw'].includes(exactCategory)) return true
  const text = records.flatMap((item) => [
    item.materialTypeLabel,
    item.material_type_label,
    item.materialType,
    item.material_type,
    item.categoryName,
    item.category_name,
    item.groupName,
    item.group_name,
    item.ruleLabel,
    item.rule_label,
    item.name,
    item.materialName,
    item.material_name
  ]).map((value) => firstText(value)).join(' ')
  return /钢料|钢板|板料|steel|steel_plate/i.test(text)
}

function workbenchStateValues(row = {}) {
  const records = uniqueRecordRows([record(row), ...workbenchSourceRecords(row)])
  return records.flatMap((item) => [
    item.status,
    item.statusLabel,
    item.status_label,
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
    item.stageLabel,
    item.stage_label,
    item.workbenchStatusCode,
    item.workbench_status_code,
    item.workbenchStatusLabel,
    item.workbench_status_label,
    item.workbenchStatusGroup,
    item.workbench_status_group,
    item.groupStatus,
    item.group_status,
    item.splitStatus,
    item.split_status,
    item.priceStatus,
    item.price_status,
    item.pricingStatus,
    item.pricing_status,
    item.orderType,
    item.order_type,
    item.rejectTransferStatus,
    item.reject_transfer_status
  ]).map((value) => firstText(value)).filter(Boolean)
}

function isPendingAcceptanceText(value = '') {
  const normalized = firstText(value).toLowerCase()
  return [
    'awaiting_supplier_acceptance',
    'supplier_acceptance_published',
    'accept_pending',
    'pending_acceptance',
    'pending_supplier_acceptance',
    'awaiting_acceptance',
    'waiting_supplier_acceptance',
    'order_pending_acceptance',
    'quote_submitted_to_erp'
  ].includes(normalized) || /待接单|待供应商接单|待供应商确认|待确认接单|已下单/.test(firstText(value))
}

function isSupplierAcceptanceResponseText(value = '') {
  const normalized = firstText(value).toLowerCase()
  return isPendingAcceptanceText(value) || [
    'accepted',
    'order_accepted',
    'supplier_order_accepted',
    'confirmed',
    'supplier_confirmed',
    'followup',
    'followup_active',
    'supplier_order_followup_active',
    'submitted_to_erp',
    'rejected',
    'order_rejected',
    'supplier_rejected',
    'refused',
    'declined',
    'reject_transfer_pending',
    'pending_reject_transfer'
  ].includes(normalized) || /已接单|接单成功|确认接单|跟单中|接单|已拒绝|已拒单|拒单|拒绝/.test(firstText(value))
}

function hasSupplierAcceptanceStatusEvidence(row = {}, matcher = isSupplierAcceptanceResponseText) {
  const records = workbenchSourceRecords(row)
  const directValues = records.flatMap((item) => [
    item.status,
    item.statusLabel,
    item.status_label,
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
  ])
  const candidateValues = todoQuoteCandidateSources(row).flatMap((item) => [
    item.status,
    item.statusCode,
    item.status_code,
    item.statusLabel,
    item.status_label,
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
  ])
  return [...directValues, ...candidateValues].some(matcher)
}

function hasPendingAcceptanceEvidence(row = {}) {
  return hasSupplierAcceptanceStatusEvidence(row, isPendingAcceptanceText)
}

function workbenchStatusFromRow(row = {}) {
  row = record(row)
  if (!Object.keys(row).length) return { label: '暂无状态', tone: 'muted' }
  const executions = workbenchExecutionRows(row)
  if (executions.length) {
    if (todoAwaitingPriceApproval(row)) return { label: '\u5f85\u5ba1\u6279', tone: 'active' }
    return aggregateWorkbenchStatus(executions)
  }
  const records = workbenchSourceRecords(row)
  const status = firstRecordText(records, ['status', 'statusLabel', 'status_label'])
  const stage = firstRecordText(records, ['businessStage', 'business_stage', 'stage']).toLowerCase()
  const priceStatus = firstRecordText(records, ['priceStatus', 'price_status', 'pricingStatus', 'pricing_status']).toLowerCase()
  const pricingModes = records.flatMap((item) => [item.pricingMode, item.pricing_mode])
    .map((value) => firstText(value).toLowerCase())
    .filter(Boolean)
  const values = workbenchStateValues(row)
  const normalizedValues = values.map((value) => value.toLowerCase())
  const normalized = firstText(status).toLowerCase()
  const assignmentStatuses = normalizeList(row.assignments || payloadOf(row).assignments)
    .map((item) => firstText(record(item).status).toLowerCase())
    .filter(Boolean)
  const hasAssignmentStatus = (targets) => assignmentStatuses.some((item) => targets.includes(item))
  const hasStateValue = (targets) => normalizedValues.some((item) => targets.includes(item))
  const exactValues = values.map((value) => value.trim())
  const splitStage = stage === 'split' || normalizedValues.some((value) => ['pending_split', 'split_pending'].includes(value))
  const claimStatus = todoClaimStatus(row)

  if (splitStage && claimStatus === 'pending') {
    return { label: '待领单', tone: 'pending' }
  }
  if (splitStage && claimStatus === 'claimed' && !todoCanProcess(row)) {
    const buyerName = todoClaimedBuyerName(row)
    return { label: buyerName ? `已由${buyerName}领取` : '已被领取', tone: 'muted' }
  }

  if (isManualDispatchSourceRow(row)) {
    const dispatchStatus = manualDispatchStatus(row)
    if (dispatchStatus === 'completed') return { label: '跟单中', tone: 'done' }
    if (dispatchStatus === 'approval_pending') return { label: '待审批', tone: 'active' }
    if (dispatchStatus === 'returned') return { label: '退回修改', tone: 'active' }
    if (dispatchStatus === 'executing') return { label: '正在落单', tone: 'active' }
    return { label: '待人工处理', tone: 'active' }
  }

  if (['exception', 'exception_reported', 'supplier_exception_reported', 'purchase_exception_reported', 'delivery_exception_reported'].includes(normalized)) {
    return { label: '跟单中', tone: 'done' }
  }
  if (['transferred', 'reject_transfer_ordered', 'reject_transfer_done', 'reject_transfer_completed', '已转单', '供应商拒单已转单'].includes(normalized) || hasStateValue(['transferred', 'reject_transfer_ordered', 'reject_transfer_done', 'reject_transfer_completed'])) {
    return { label: '已转单', tone: 'danger' }
  }
  if (['pending_reject_transfer', 'reject_transfer_pending', 'pending_transfer', 'manual_required', 'supplier_rejected_pending_transfer', 'supplier_rejected_pending_backend_decision', 'rejected', 'order_rejected', 'supplier_rejected', '已拒单', '拒单', '待转单', '供应商拒绝', '供应商拒单', '供应商拒单待转单'].includes(normalized)) {
    return { label: '待转单', tone: 'danger' }
  }
  if (hasPendingAcceptanceEvidence(row)) {
    return { label: '待接单', tone: 'accepting' }
  }
  if (['pending_pricing_confirm', 'pending_internal_costing'].includes(normalized)) {
    return { label: '待报价', tone: 'active' }
  }
  if (normalized === 'price_approval_required' || priceStatus === 'price_approval_required') {
    return { label: '待提交价格审批', tone: 'active' }
  }
  if (['price_approval_pending', 'pending_price_approval'].includes(normalized) || ['price_approval_pending', 'pending_price_approval'].includes(priceStatus) || exactValues.includes('待总经理审批') || exactValues.includes('待董事长审批')) {
    return { label: '待审批', tone: 'active' }
  }
  if (['pending_supplier_confirm', 'pending_supplier_decision', 'supplier_decision'].includes(normalized)) {
    return { label: '待确认供应商', tone: 'active' }
  }
  if (exactValues.some((value) => value.includes('已报价'))) {
    return { label: '已报价/待比价', tone: 'active' }
  }
  if (
    ['quote_replied', 'quote_submitted', 'quoted', 'submitted_to_erp', 'quote_submitted_to_erp'].includes(normalized) ||
    priceStatus === 'quote_replied' ||
    hasStateValue(['quote_replied', 'quote_submitted', 'quoted', 'submitted_to_erp', 'quote_submitted_to_erp'])
  ) {
    return { label: '已报价/待比价', tone: 'active' }
  }
  if (
    ['price_approval'].includes(normalized) ||
    ['price_approval'].includes(priceStatus) ||
    exactValues.some((value) => ['价格审批', '待审批'].includes(value))
  ) {
    return { label: '待审批', tone: 'active' }
  }
  if (
    ['quote_pending', 'quote_collecting', 'published', 'awaiting_quote', 'inquiry_sent', '已询价'].includes(normalized) ||
    ['quote_pending'].includes(priceStatus) ||
    hasAssignmentStatus(['published', 'quote_pending'])
  ) {
    return { label: '待报价', tone: 'active' }
  }
  if (
    ['requires_quote', '询价中', '待询价'].includes(normalized) ||
    ['requires_quote', 'unpriced'].includes(priceStatus)
  ) {
    return { label: '待询价', tone: 'active' }
  }
  if (
    ['accepted', 'order_accepted', 'supplier_order_accepted', 'delivery_created', 'supplier_delivery_created', 'shipment_created', 'shipping', 'delivering', 'arrival_pending', 'submitted_to_erp', 'quote_submitted_to_erp', 'closed', 'completed', 'done', '已接单', '接单', '跟单中'].includes(normalized) ||
    hasAssignmentStatus(['accepted', 'order_accepted', 'supplier_order_accepted', 'submitted_to_erp', 'delivery_created', 'supplier_delivery_created', 'shipment_created', 'shipping', 'delivering', 'arrival_pending'])
  ) {
    return { label: '跟单中', tone: 'done' }
  }
  if ([
    'pending_order_approval',
    'request_approval_pending',
    'purchase_manager_approval_pending',
    'pending_buyer_approval',
    'waiting_approval',
    'waiting_internal_approval',
    'approval_pending',
    'pending_approval'
  ].includes(normalized)) {
    return { label: '\u5f85\u5ba1\u6279', tone: 'active' }
  }
  if (
    ['awaiting_supplier_acceptance', 'supplier_acceptance_published', 'accept_pending', 'pending_acceptance', 'pending_supplier_acceptance', 'awaiting_acceptance', 'waiting_supplier_acceptance', 'order_pending_acceptance', '已下单', '待接单', '待供应商接单', '待供应商确认', '待确认接单'].includes(normalized) ||
    (stage === 'purchase' && (hasAssignmentStatus(['published', 'accept_pending', 'awaiting_supplier_acceptance', 'pending_acceptance']) || !['rejected', 'order_rejected', 'supplier_rejected'].includes(normalized)))
  ) {
    return { label: '待接单', tone: 'accepting' }
  }
  if (
    ['pending_order', 'pending_decision', 'decision_pending', 'route_failed', 'route_partially_failed', 'awaiting_backend_order', 'quote_rejected_pending_backend_decision', 'supplier_timeout_pending_backend_decision', 'no_supplier_accepted', '待决策', '待下单'].includes(normalized)
  ) {
    return { label: '待下单', tone: 'success' }
  }
  if (['pending_split', 'split_pending', 'pending_receive_site', 'split_grouped', 'pending', 'draft', 'created'].includes(normalized) || !normalized) {
    return { label: '待拆单', tone: 'pending' }
  }
  if (pricingModes.includes('hardware_quote') && ['pending_pricing_confirm'].includes(normalized)) {
    return { label: '待报价', tone: 'active' }
  }
  return { label: purchaseStatusDisplayLabel(status), tone: 'muted' }
}

function workbenchStatusRank(tone) {
  return { muted: 0, pending: 1, active: 2, success: 3, accepting: 4, done: 5, danger: 6 }[tone] || 0
}

function aggregateWorkbenchStatus(rows = []) {
  const statuses = rows.map(workbenchStatusFromRow)
  if (!statuses.length) return { label: '暂无状态', tone: 'muted' }
  if (statuses.some((item) => item.tone === 'danger')) {
    const transferPending = statuses.find((item) => item.tone === 'danger' && item.label === '待转单')
    return transferPending || { label: '已转单', tone: 'danger' }
  }
  if (statuses.some((item) => item.tone === 'pending')) return { label: '待拆单', tone: 'pending' }
  if (statuses.some((item) => item.tone === 'active')) {
    const active = statuses.filter((item) => item.tone === 'active')
    return active.find((item) => item.label === '待提交价格审批') ||
      active.find((item) => item.label === '待审批') ||
      active.find((item) => item.label === '退回修改') ||
      active.find((item) => item.label === '正在落单') ||
      active.find((item) => item.label === '待人工处理') ||
      active.find((item) => item.label === '待确认供应商') ||
      active.find((item) => item.label === '已报价/待比价') ||
      active.find((item) => item.label === '待报价') ||
      { label: '待询价', tone: 'active' }
  }
  if (statuses.some((item) => item.tone === 'success')) return { label: '待下单', tone: 'success' }
  if (statuses.some((item) => item.tone === 'accepting')) return { label: '待接单', tone: 'accepting' }
  if (statuses.every((item) => item.tone === 'done')) return { label: '跟单中', tone: 'done' }
  return statuses.reduce((best, item) => workbenchStatusRank(item.tone) > workbenchStatusRank(best.tone) ? item : best, statuses[0])
}

function workbenchProgressLabel(completedCount, totalCount, tone = 'done') {
  if (tone === 'pending') return `拆单明细 ${totalCount}条`
  if (tone === 'active') return `询价明细 ${totalCount}条`
  if (tone === 'success') return `待下单 ${totalCount}条`
  if (tone === 'accepting') return `接单进度 ${completedCount}/${totalCount}件`
  if (tone === 'danger') return `转单明细 ${totalCount}条`
  return `发货进度 ${completedCount}/${totalCount}件`
}

function workbenchRowStatus(row = {}) {
  return workbenchDisplayStatus(row).label
}

function workbenchRowTone(row = {}) {
  return workbenchStatusFromRow(row).tone
}

function workbenchHasPendingCompare(row = {}) {
  const compareState = todoCompareButtonState(row)
  return compareState.visible && compareState.label === '比价'
}

function appendPendingCompareStatus(status = {}) {
  const label = firstText(status.label)
  return label && !label.includes('待比价')
    ? { ...status, label: `${label}/待比价` }
    : status
}

function workbenchDisplayStatus(row = {}) {
  const status = workbenchStatusFromRow(row)
  return workbenchHasPendingCompare(row) ? appendPendingCompareStatus(status) : status
}

function workbenchRowProgress(row = {}) {
  const status = workbenchStatusFromRow(row)
  if (isPurchaseOrderWorkbenchRow(row)) {
    const details = workbenchDetailRows(row)
    const total = sumTodoDetailQuantity(details, ['quantity', 'qty', 'orderQuantity', 'order_quantity', 'totalQuantity', 'total_quantity'])
    if (status.tone === 'accepting') {
      const completed = workbenchCompletedCount(row, status.tone)
      return workbenchProgressLabel(completed, total || workbenchDetailCount(row), status.tone)
    }
    const shipped = sumTodoDetailQuantity(details, ['deliveryQuantity', 'delivery_quantity', 'deliveryQty', 'delivery_qty', 'deliveredQuantity', 'delivered_quantity', 'supplierDeliveryQuantity', 'supplier_delivery_quantity'])
    return `发货 ${formatTodoQuantity(shipped)}/${formatTodoQuantity(total)}`
  }
  const total = workbenchDetailCount(row)
  const completed = workbenchCompletedCount(row, status.tone)
  return workbenchProgressLabel(completed, total, status.tone)
}

function workbenchExecutionRows(row = {}) {
  const source = record(row)
  return normalizeList(source.executionRows).map((item) => record(item)).filter(recordHasValues)
}

function workbenchPurchaseOrderRows(row = {}) {
  return workbenchExecutionRows(row).sort((left, right) => (
    workbenchPurchaseOrderLabel(left).localeCompare(workbenchPurchaseOrderLabel(right), 'zh-CN', { numeric: true })
  ))
}

function workbenchPurchaseOrderLabel(row = {}, index = 0) {
  return displayValue(firstText(
    row.purchaseOrderNoDisplay,
    todoPurchaseOrderNo(row),
    firstRecordText(workbenchSourceRecords(row), [
      'orderNo',
      'order_no',
      'externalOrderNo',
      'external_order_no',
      'purchaseOrderNo',
      'purchase_order_no'
    ])
  ), `采购订单 ${index + 1}`)
}

function normalPurchaseOrderQuoteState(row = {}, status = workbenchStatusFromRow(row)) {
  if (isQuoteWorkbenchRow(row)) return true
  const values = normalizedWorkbenchStateValues(row)
  return [
    '待询价',
    '已询价',
    '待报价',
    '报价已齐，待确认报价'
  ].includes(status.label) || values.some((value) => /quote|inquiry|报价|询价/.test(value))
}

function normalPurchaseOrderStatusKey(row = {}) {
  const status = workbenchStatusFromRow(row)
  const approvalPending = todoAwaitingPriceApproval(row)
  const approvalRequired = todoNeedsPriceApprovalSubmission(row)
  const kind = resolveNormalPurchaseOrderStatusKey(row, {
    manual: isManualDispatchSourceRow(row) || status.tone === 'danger',
    split: isPendingSplitTodo(row) || ['待拆单', '待领单'].includes(status.label),
    quote: !approvalPending && !approvalRequired && normalPurchaseOrderQuoteState(row, status),
    priceApproval: approvalRequired || approvalPending || ['待提交价格审批', '待董事长审批', '待审批'].includes(status.label),
    acceptance: isAcceptanceQueueWorkbenchRow(row),
    fulfillment: isPurchaseOrderFollowupRow(row)
  })
  return kind
}

// The third-level execution row contains the split details, while the parent
// request row carries the claim/status context. Keep both pieces when opening
// the shared split sheet; passing only the parent makes the sheet render 0/0.
function mergeNormalPurchaseSplitTodo(target = {}, owner = {}) {
  const primary = record(target)
  const parent = record(owner)
  if (!Object.keys(parent).length) return primary

  const merged = { ...parent, ...primary, __owner: parent }
  const primaryPayload = payloadOf(primary)
  const parentPayload = payloadOf(parent)
  const primaryGroups = todoPublishGroups(primary)
  const parentGroups = todoPublishGroups(parent)
  const splitDetailSources = [
    primary.splitDetail,
    primary.split_detail,
    primaryPayload.splitDetail,
    primaryPayload.split_detail,
    parent.splitDetail,
    parent.split_detail,
    parentPayload.splitDetail,
    parentPayload.split_detail
  ].map(record).filter(recordHasValues)
  const derivedSplit = splitDetailSources
    .map((detail) => splitGroupsFromSplitWorkbenchDetail(detail))
    .find((result) => result.groups.length || result.pendingDetails.length) || { groups: [], pendingDetails: [] }
  const groups = primaryGroups.length
    ? primaryGroups
    : (workbenchSplitGroupRecords(primary).length
      ? workbenchSplitGroupRecords(primary)
      : (derivedSplit.groups.length
        ? derivedSplit.groups
        : (parentGroups.length ? parentGroups : workbenchSplitGroupRecords(parent))))
  const primaryDetails = todoTaskDetails(primary)
  const parentDetails = todoTaskDetails(parent)
  const details = primaryDetails.length
    ? primaryDetails
    : (parentDetails.length ? parentDetails : derivedSplit.pendingDetails)

  if (groups.length) {
    merged.splitGroups = groups
    merged.payload = { ...parentPayload, ...primaryPayload, splitGroups: groups }
  }
  if (details.length) {
    merged.details = details
    merged.payload = { ...record(merged.payload), details }
  }
  return merged
}

function resolveNormalPurchaseOrderAction(row = {}) {
  const status = workbenchStatusFromRow(row)
  const kind = normalPurchaseOrderStatusKey(row)
  return {
    ...resolveNormalPurchaseOrderActionByStatus(row, {
      manual: kind === 'manual',
      split: kind === 'split',
      quote: kind === 'quote',
      priceApproval: kind === 'priceApproval',
      acceptance: kind === 'acceptance',
      fulfillment: kind === 'fulfillment'
    }),
    statusKey: kind,
    statusLabel: status.label,
    tone: status.tone,
    order: row
  }
}

function workbenchExecutionDocumentNo(row = {}) {
  return firstText(
    row.purchaseOrderNoDisplay,
    todoPurchaseOrderNo(row),
    firstRecordText(workbenchSourceRecords(row), [
      'groupNo',
      'group_no',
      'orderNo',
      'order_no',
      'externalOrderNo',
      'external_order_no',
      'purchaseOrderNo',
      'purchase_order_no'
    ])
  )
}

function isPurchaseOrderWorkbenchRow(row = {}) {
  const documentNo = workbenchExecutionDocumentNo(row)
  if (/^PO\d+/i.test(documentNo)) return true
  if (/^PG\d+/i.test(documentNo)) return false
  const stages = workbenchSourceRecords(row)
    .flatMap((item) => [item.stage, item.businessStage, item.business_stage, item.orderType, item.order_type])
    .map((value) => firstText(value).toLowerCase())
  return stages.some((value) => ['order', 'purchase', 'followup'].includes(value))
}

function isAcceptanceQueueWorkbenchRow(row = {}) {
  return workbenchRowTone(row) === 'accepting' || hasPendingAcceptanceEvidence(row)
}

function isPurchaseOrderAcceptingRow(row = {}) {
  return isAcceptanceQueueWorkbenchRow(row)
}

function isPurchaseOrderFollowupRow(row = {}) {
  if (!isPurchaseOrderWorkbenchRow(row) || workbenchRowTone(row) !== 'done') return false
  const details = workbenchDetailRows(row)
  if (details.length && details.every((detail) => purchaseWorkbenchDetailInboundComplete(detail))) {
    return false
  }
  const records = workbenchSourceRecords(row)
  const stages = records
    .flatMap((item) => [item.businessStage, item.business_stage, item.stage])
    .map((value) => firstText(value).toLowerCase())
  const statuses = records
    .flatMap((item) => [item.status, item.statusLabel, item.status_label])
    .map((value) => firstText(value).toLowerCase())
  const priceStatuses = records
    .flatMap((item) => [item.priceStatus, item.price_status])
    .map((value) => firstText(value).toLowerCase())
  const assignmentStatuses = records
    .flatMap((item) => normalizeList(item.assignments))
    .map((item) => firstText(record(item).status).toLowerCase())
  return (
    stages.some((value) => ['purchase', 'followup'].includes(value)) ||
    priceStatuses.includes('priced') ||
    [...statuses, ...assignmentStatuses].some((value) =>
      ['accepted', 'order_accepted', 'supplier_order_accepted', 'followup', 'followup_active', 'supplier_order_followup_active', 'delivery_created', 'supplier_delivery_created', 'shipment_created', 'shipping', 'delivering', 'arrival_pending', '已接单', '跟单中'].includes(value)
    )
  )
}

function workbenchExecutionMeta(row = {}) {
  if (isPurchaseOrderWorkbenchRow(row)) {
    return displayValue(firstRecordText(workbenchSourceRecords(row), [
      'supplierName',
      'supplier_name',
      'partnerName',
      'partner_name'
    ]), '供应商待确认')
  }
  const supplierName = firstRecordText(workbenchSourceRecords(row), [
    'supplierName',
    'supplier_name',
    'partnerName',
    'partner_name'
  ])
  return supplierName || `申请号 ${workbenchRowTitle(row)}`
}

function workbenchPurchaseOrderIdentity(row = {}, index = 0) {
  return firstText(
    todoPurchaseOrderNo(row),
    firstRecordText(workbenchSourceRecords(row), [
      'orderNo',
      'order_no',
      'externalOrderNo',
      'external_order_no',
      'purchaseOrderNo',
      'purchase_order_no'
    ]),
    todoKey(row, index)
  )
}

function workbenchRowExpanded(row = {}) {
  return expandedWorkbenchRows.value[todoKey(row)] === true
}

function toggleWorkbenchRow(row = {}) {
  const key = todoKey(row)
  expandedWorkbenchRows.value = {
    ...expandedWorkbenchRows.value,
    [key]: !workbenchRowExpanded(row)
  }
}

function openOrToggleWorkbenchRow(row = {}) {
  if (workbenchPurchaseOrderRows(row).length) {
    toggleWorkbenchRow(row)
  }
}

function normalPurchaseQuoteDetailActionLabel(todo = {}) {
  const state = todoCompareButtonState(todo)
  return todoNeedsPriceApprovalSubmission(todo) ? state.label : '截单比价并下单'
}

function normalPurchaseQuoteSubmissionPayload(order = {}, candidate = {}) {
  const target = record(candidate)
  const lines = normalizeList(target.linePrices || target.line_prices)
  const fallbackLines = normalizeList(target.lines || target.displayLines)
  const linePrices = (lines.length ? lines : fallbackLines).map((line) => {
    const item = record(line)
    return cleanRecord({
      ...item,
      requestDetailId: firstText(item.requestDetailId, item.request_detail_id),
      unitPrice: firstText(
        item.unitPrice,
        item.unit_price,
        item.quotedUnitPrice,
        item.quoted_unit_price,
        item.quotedPrice,
        item.quoted_price,
        item.price
      )
    })
  }).filter((line) => line.requestDetailId || line.unitPrice)
  const groupId = firstText(target.groupId, target.group_id, todoGroupId(order))
  const supplierId = firstText(target.supplierId, target.supplier_id, target.partnerId, target.partner_id)
  const totalPrice = firstText(
    target.finalConfirmedPrice,
    target.final_confirmed_price,
    target.totalPrice,
    target.total_price,
    target.quoteAmount,
    target.quote_amount,
    target.price
  )
  return cleanRecord({
    eventId: firstText(target.dispatchId, target.dispatch_id, target.id),
    requestKey: firstText(target.requestKey, target.request_key, purchaseQuoteDetailKey(order)),
    orderId: firstText(target.orderId, target.order_id),
    orderNo: workbenchExecutionDocumentNo(order),
    groupId,
    splitGroupId: groupId,
    groupNo: firstText(target.groupNo, target.group_no),
    supplierId,
    partnerId: supplierId,
    orderSupplierId: firstText(target.orderSupplierId, target.order_supplier_id),
    dispatchId: firstText(target.dispatchId, target.dispatch_id, target.erpDispatchId, target.erp_dispatch_id),
    supplierCode: firstText(target.supplierCode, target.supplier_code, target.partnerCode, target.partner_code),
    supplierName: firstText(target.supplierName, target.supplier_name, target.partnerName, target.partner_name),
    finalConfirmedPrice: totalPrice,
    deliveryDate: firstText(target.deliveryDate, target.delivery_date),
    pricingMode: firstText(target.pricingMode, target.pricing_mode, 'supplier_quote'),
    linePrices,
    selectedQuote: target,
    quoteCandidates: [target],
    quoteSelectionMode: 'current_supplier',
    createOrder: true
  })
}

function purchaseQuoteSubmissionKey(todo = {}, candidate = {}) {
  const rawKey = firstText(todoPurchaseOrderId(todo), purchaseQuoteDetailKey(todo))
  const target = record(candidate)
  const rawGroupId = firstText(
    target.groupId,
    target.group_id,
    target.splitGroupId,
    target.split_group_id,
    todoGroupId(todo)
  )
  const groupId = numericIdFromItemKey(rawGroupId, 'group') || (
    /^[1-9]\d*$/.test(rawGroupId) ? rawGroupId : ''
  )
  return groupId ? `group:${groupId}` : rawKey
}

async function submitNormalPurchaseQuotes(candidate = null) {
  if (normalPurchaseQuoteSubmitting.value) return
  const order = activeNormalPurchaseOrderOrder.value
  if (!Object.keys(order).length) return
  const request = activeNormalPurchaseOrderRequest.value
  const candidates = purchaseQuoteStatusCandidates(order).filter((item) => item?.hasQuote)
  const target = record(candidate).key
    ? record(candidate)
    : candidates[0] || {}
  const purchaseOrderId = purchaseQuoteSubmissionKey(order, target)
  if (!purchaseOrderId) {
    toast.showErrorToast('缺少采购订单标识，无法截单比价并下单')
    return
  }
  if (!Object.keys(target).length) {
    toast.showErrorToast('当前没有可提交的供应商报价，请刷新后重试')
    return
  }

  normalPurchaseQuoteSubmitting.value = true
  try {
    const res = await purchaseAiWorkbenchApi.submitQuotes(
      purchaseOrderId,
      normalPurchaseQuoteSubmissionPayload(order, target)
    )
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '截单比价并下单失败')
    const result = record(res.data)
    const payload = record(result.payload)
    const priceApprovalRequired = result.priceApprovalRequired === true ||
      payload.priceApprovalRequired === true ||
      firstText(result.status, result.businessStage).toLowerCase() === 'price_approval_required' ||
      firstText(result.businessStage).toLowerCase() === 'price_approval'
    if (priceApprovalRequired) {
      closeNormalPurchaseQuoteSupplier()
      closeNormalPurchaseOrder()
      nextTick(() => {
        void openPriceApprovalPopup(order, target, Object.keys(request).length ? request : order)
      })
      return
    }
    closeNormalPurchaseQuoteSupplier()
    closeNormalPurchaseOrder()
    toast.showSuccessToast('截单比价并下单成功')
    await loadTodoPage()
  } catch (error) {
    toast.showErrorToast(error?.message || '截单比价并下单失败')
  } finally {
    normalPurchaseQuoteSubmitting.value = false
  }
}

async function openNormalPurchaseOrder(order = {}, request = {}) {
  const target = record(order)
  const owner = record(request)
  const targetAction = resolveNormalPurchaseOrderAction(target)
  const ownerAction = resolveNormalPurchaseOrderAction(owner)
  const action = targetAction.kind === 'quote' && ownerAction.kind === 'priceApproval'
    ? { ...ownerAction, order: target }
    : targetAction

  activeNormalPurchaseQuoteSupplier.value = null

  if (action.kind === 'manual' && manualDispatchOrderId(target)) {
    openManualDispatch(target)
    return
  }
  if (action.kind === 'manual') {
    await openPurchaseWorkbenchAction(target, 'exception')
    return
  }
  if (action.kind === 'split') {
    await openPublishInquiryPopup(mergeNormalPurchaseSplitTodo(target, owner))
    return
  }
  if (action.kind === 'priceApproval') {
    await openPriceApprovalPopup(target, null, Object.keys(owner).length ? owner : target)
    return
  }

  activeNormalPurchaseOrder.value = {
    order: target,
    request: owner,
    action
  }
  normalPurchaseOrderSheetError.value = ''
  normalPurchaseDeliveryInstruction.value = null
  normalPurchaseDeliveryInstructionLoading.value = false
  normalPurchaseDeliveryInstructionError.value = ''
  normalPurchaseDeliveryAddressDialogOpen.value = false
  normalPurchaseDeliveryAddressDraft.value = ''

  if (action.kind === 'quote') {
    void loadPurchaseQuoteDetail(target, { force: false })
  }
  if (action.kind === 'acceptance' && normalPurchaseDeliveryInstructionVisible.value) {
    void loadNormalPurchaseDeliveryInstruction(target)
  }
  if (action.kind === 'fulfillment') {
    void loadAuthoritativeDrawingOrder(target)
  }
}

function closeNormalPurchaseOrder() {
  activeNormalPurchaseOrder.value = null
  activeNormalPurchaseQuoteSupplier.value = null
  activeNormalPurchaseQuoteSupplierOwner.value = null
  normalPurchaseOrderSheetError.value = ''
  normalPurchaseDeliveryInstruction.value = null
  normalPurchaseDeliveryInstructionLoading.value = false
  normalPurchaseDeliveryInstructionError.value = ''
  normalPurchaseDeliveryAddressDialogOpen.value = false
  normalPurchaseDeliveryAddressDraft.value = ''
}

function openNormalPurchaseQuoteSupplier(candidate = {}, owner = null) {
  const target = record(candidate)
  if (!Object.keys(target).length) return
  activeNormalPurchaseQuoteSupplier.value = target
  activeNormalPurchaseQuoteSupplierOwner.value = record(owner)
}

function closeNormalPurchaseQuoteSupplier() {
  activeNormalPurchaseQuoteSupplier.value = null
  activeNormalPurchaseQuoteSupplierOwner.value = null
}

async function remindNormalPurchaseQuote(candidate = {}, owner = null) {
  const target = record(candidate)
  if (!Object.keys(target).length || target.hasQuote || !target.supplierId) return
  const source = record(owner)
  const groupId = firstText(todoGroupId(source), todoGroupId(target))
  const payload = buildPurchaseQuoteReminder({
    groupId,
    candidates: [target],
    states: normalizedWorkbenchStateValues(source)
  })
  if (!payload) {
    toast.showErrorToast('当前没有需要提醒报价的供应商，请刷新查看最新状态。')
    return
  }
  normalPurchaseQuoteRemindingKey.value = target.key || target.supplierId
  try {
    const res = await purchaseAiWorkbenchApi.remindQuote(payload)
    const reminderError = quoteReminderResponseError(res)
    if (reminderError) throw new Error(reminderError)
    toast.showSuccessToast('已提醒报价')
    await loadTodoPage()
  } catch (error) {
    toast.showErrorToast(error?.message || '提醒报价失败')
  } finally {
    normalPurchaseQuoteRemindingKey.value = ''
  }
}

function quoteReminderResponseError(response = {}) {
  if (response.code !== API_CODE_SUCCESS) {
    return response.message || '提醒报价失败'
  }
  const result = record(response.data)
  const deliveredCount = Number(result.deliveredCount)
  if (!Number.isFinite(deliveredCount) || deliveredCount > 0) return ''
  if (result.skippedReason === 'supplier_resident_not_found') {
    return '暂未找到该供应商的供应商端常驻会话，提醒未送达，请让供应商登录供应商端后重试。'
  }
  return '提醒报价未送达，请刷新后重试。'
}

function previewNormalQuoteSupplierDrawing(line = {}) {
  if (!record(line.drawingDetail)) return
  const owner = activeNormalPurchaseQuoteSupplierOwner.value || activeNormalPurchaseOrderOrder.value
  void previewTodoDetailDrawing(line.drawingDetail, owner)
}

function downloadNormalQuoteSupplierDrawing(line = {}) {
  if (!record(line.drawingDetail)) return
  const owner = activeNormalPurchaseQuoteSupplierOwner.value || activeNormalPurchaseOrderOrder.value
  void downloadTodoDetailDrawing(line.drawingDetail, owner)
}

async function retryNormalPurchaseOrder() {
  const order = activeNormalPurchaseOrderOrder.value
  if (!Object.keys(order).length) return
  normalPurchaseOrderSheetError.value = ''
  if (activeNormalPurchaseOrderAction.value.kind === 'quote') {
    await loadPurchaseQuoteDetail(order, { force: true })
  } else if (activeNormalPurchaseOrderAction.value.kind === 'acceptance' && normalPurchaseDeliveryInstructionVisible.value) {
    await loadNormalPurchaseDeliveryInstruction(order, { force: true })
  } else if (activeNormalPurchaseOrderAction.value.kind === 'fulfillment') {
    drawingOrderDetailCache.delete(todoPurchaseOrderId(order))
    await loadAuthoritativeDrawingOrder(order)
  }
}

async function loadNormalPurchaseDeliveryInstruction(order = {}, options = {}) {
  const purchaseOrderId = normalPurchaseDeliveryOrderId(order)
  if (!purchaseOrderId) {
    normalPurchaseDeliveryInstruction.value = null
    normalPurchaseDeliveryInstructionError.value = '当前采购订单缺少 ERP 订单标识，暂不能确认发货地址。'
    return
  }
  if (!options.force && normalPurchaseDeliveryInstructionLoading.value) return
  normalPurchaseDeliveryInstructionLoading.value = true
  normalPurchaseDeliveryInstructionError.value = ''
  try {
    const res = await purchaseAiWorkbenchApi.getPurchaseDeliveryInstruction(purchaseOrderId)
    if (normalPurchaseDeliveryInstructionOrderId.value !== purchaseOrderId) return
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '读取发货地址失败')
    const instruction = record(res.data)
    normalPurchaseDeliveryInstruction.value = instruction
    normalPurchaseDeliveryAddressDraft.value = firstText(instruction.effectiveAddress, instruction.receiverAddress)
  } catch (error) {
    if (normalPurchaseDeliveryInstructionOrderId.value !== purchaseOrderId) return
    normalPurchaseDeliveryInstruction.value = null
    normalPurchaseDeliveryInstructionError.value = error?.message || '读取发货地址失败'
  } finally {
    if (normalPurchaseDeliveryInstructionOrderId.value === purchaseOrderId) {
      normalPurchaseDeliveryInstructionLoading.value = false
    }
  }
}

function openNormalPurchaseDeliveryAddressDialog() {
  if (normalPurchaseDeliveryInstructionSaving.value || normalPurchaseDeliveryInstructionLoading.value) return
  normalPurchaseDeliveryAddressDraft.value = firstText(
    normalPurchaseDeliveryInstructionStatus.value.effectiveAddress,
    normalPurchaseDeliveryInstructionStatus.value.receiverAddress
  )
  normalPurchaseDeliveryAddressDialogOpen.value = true
}

function closeNormalPurchaseDeliveryAddressDialog() {
  if (normalPurchaseDeliveryInstructionSaving.value) return
  normalPurchaseDeliveryAddressDialogOpen.value = false
}

async function saveNormalPurchaseDeliveryAddress() {
  const purchaseOrderId = normalPurchaseDeliveryInstructionOrderId.value
  const address = firstText(normalPurchaseDeliveryAddressDraft.value)
  if (!purchaseOrderId) {
    toast.showErrorToast('缺少 ERP 订单标识，无法确认发货地址')
    return
  }
  if (!address) {
    toast.showErrorToast('请输入发货地址')
    return
  }
  if (normalPurchaseDeliveryInstructionSaving.value) return
  const isFirstConfirmation = normalPurchaseDeliveryInstructionIsFirstConfirmation.value
  normalPurchaseDeliveryInstructionSaving.value = true
  normalPurchaseDeliveryInstructionError.value = ''
  try {
    const res = await purchaseAiWorkbenchApi.savePurchaseDeliveryInstruction(purchaseOrderId, {
      address,
      remark: '采购工作台确认供应商发货地址'
    })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '保存发货地址失败')
    normalPurchaseDeliveryInstruction.value = record(res.data)
    normalPurchaseDeliveryAddressDraft.value = firstText(
      res.data?.effectiveAddress,
      res.data?.receiverAddress,
      address
    )
    normalPurchaseDeliveryAddressDialogOpen.value = false
    toast.showSuccessToast(isFirstConfirmation ? '发货地址已确认' : '发货地址已修改')
  } catch (error) {
    normalPurchaseDeliveryInstructionError.value = error?.message || '保存发货地址失败'
    toast.showErrorToast(normalPurchaseDeliveryInstructionError.value)
  } finally {
    normalPurchaseDeliveryInstructionSaving.value = false
  }
}

function openNormalPurchaseOrderPriceApproval(candidate = null) {
  const order = activeNormalPurchaseOrderOrder.value
  const request = activeNormalPurchaseOrderRequest.value
  activeNormalPurchaseQuoteSupplier.value = null
  closeNormalPurchaseOrder()
  nextTick(() => {
    void openPriceApprovalPopup(order, candidate, Object.keys(request).length ? request : order)
  })
}

async function runNormalPurchaseOrderAction(action = '') {
  const order = activeNormalPurchaseOrderOrder.value
  closeNormalPurchaseOrder()
  if (Object.keys(order).length && action) {
    await openPurchaseWorkbenchAction(order, action)
  }
}

function purchaseTodoFlowFromRow(row = {}) {
  for (const source of workbenchSourceRecords(row)) {
    const flow = record(source.outsourceFlow || source.outsource_flow)
    if (recordHasValues(flow)) return flow
  }
  return {}
}

function purchaseTodoFlowValue(flow = {}, camelKey, snakeKey = '') {
  return flow[camelKey] ?? (snakeKey ? flow[snakeKey] : undefined)
}

function purchaseTodoFlowPrimary(flow = {}) {
  const value = purchaseTodoFlowValue(flow, 'flowPrimary', 'flow_primary')
  if (value === true || ['true', '1', 'yes'].includes(firstText(value).toLowerCase())) return true
  if (value === false || ['false', '0', 'no'].includes(firstText(value).toLowerCase())) return false
  return null
}

function purchaseTodoOutsourceStatus(row = {}, flow = purchaseTodoFlowFromRow(row)) {
  const direct = firstText(
    purchaseTodoFlowValue(flow, 'flowStatus', 'flow_status'),
    firstRecordText(workbenchSourceRecords(row), ['flowStatus', 'flow_status'])
  ).toLowerCase()
  if (direct) return direct
  const states = workbenchStateValues(row).map((value) => firstText(value).toLowerCase())
  return states.find((value) => [
    'pending_buyer_quote',
    'pending_inquiry_send',
    'pending_supplier_quote',
    'pending_final_price',
    'pending_order_approval',
    'pending_processor_accept',
    'pending_match'
  ].includes(value)) || ''
}

function purchaseTodoIsOutsource(row = {}, flow = purchaseTodoFlowFromRow(row)) {
  if (recordHasValues(flow)) return true
  const values = workbenchSourceRecords(row).flatMap((item) => [
    item.originType,
    item.origin_type,
    item.bizType,
    item.biz_type,
    item.outsourceType,
    item.outsource_type,
    item.status,
    item.priceStatus,
    item.price_status
  ]).map((value) => firstText(value).toLowerCase())
  return values.some((value) => /outsource|委外|pending_match/.test(value))
}

function purchaseTodoOutsourceTypeLabel(value) {
  const normalized = firstText(value).toLowerCase()
  return {
    operation: '工序委外',
    part: '零件委外',
    mold: '模具委外',
    process: '工序委外'
  }[normalized] || '委外'
}

function purchaseTodoNormalTypeLabel(row = {}) {
  const label = firstText(workbenchRowType(row))
  if (!label || /^[a-z][a-z0-9_-]*$/i.test(label)) return '其他采购'
  return label
}

function purchaseTodoSafeStatusLabel(value) {
  const label = firstText(value)
  return !label || /^[a-z][a-z0-9_-]*$/i.test(label) ? '状态同步中' : label
}

function purchaseTodoMoney(value) {
  if (value === null || value === undefined || value === '') return ''
  const amount = Number(value)
  return Number.isFinite(amount) ? `¥${amount.toFixed(2)}` : ''
}

function purchaseTodoShortDate(value) {
  const source = firstText(value)
  if (!source) return ''
  const datePart = source.replace('T', ' ').split(' ')[0]
  return /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart.slice(5) : source.slice(0, 10)
}

function purchaseTodoPartRows(row = {}, flow = purchaseTodoFlowFromRow(row)) {
  const flowParts = normalizeList(purchaseTodoFlowValue(flow, 'parts'))
  return flowParts.length ? flowParts : workbenchDetailRows(row)
}

function purchaseTodoPartName(part = {}) {
  return firstText(
    part.partName,
    part.part_name,
    part.itemName,
    part.item_name,
    part.materialName,
    part.material_name,
    part.name,
    part.partNo,
    part.part_no
  )
}

function purchaseTodoItemSummary(row = {}, flow = purchaseTodoFlowFromRow(row)) {
  const parts = purchaseTodoPartRows(row, flow)
  const names = uniqueTexts(parts.map(purchaseTodoPartName))
  if (!names.length) return ''
  const count = Math.max(parts.length, workbenchDetailCount(row), 1)
  return count > 1 ? `${names[0]}等${count}项` : names[0]
}

function purchaseTodoRowSearchText(row = {}, flow = purchaseTodoFlowFromRow(row)) {
  const keys = [
    'projectNo', 'project_no', 'moldNo', 'mold_no', 'moldCode', 'mold_code',
    'requestNo', 'request_no', 'purchaseRequestNo', 'purchase_request_no',
    'orderNo', 'order_no', 'purchaseOrderNo', 'purchase_order_no',
    'inquiryTitle', 'inquiry_title', 'supplierName', 'supplier_name',
    'processorName', 'processor_name', 'partnerName', 'partner_name',
    'partNo', 'part_no', 'partName', 'part_name', 'itemName', 'item_name',
    'materialCode', 'material_code', 'materialName', 'material_name'
  ]
  const values = workbenchSourceRecords(row).flatMap((source) => keys.map((key) => source[key]))
  purchaseTodoPartRows(row, flow).forEach((detail) => {
    const source = record(detail)
    keys.forEach((key) => values.push(source[key]))
  })
  values.push(
    purchaseTodoFlowValue(flow, 'projectNo', 'project_no'),
    purchaseTodoFlowValue(flow, 'inquiryTitle', 'inquiry_title'),
    purchaseTodoFlowValue(flow, 'awardedOrderNo', 'awarded_order_no'),
    purchaseTodoFlowValue(flow, 'awardedSupplierName', 'awarded_supplier_name')
  )
  return uniqueTexts(values.map((value) => firstText(value))).join(' ')
}

function purchaseTodoNormalNextAction(statusLabel = '') {
  if (/待领单/.test(statusLabel)) return '领取采购申请后核对拆单分组'
  if (/待拆单/.test(statusLabel)) return '确认拆单分组、收货点和候选供应商'
  if (/待询价/.test(statusLabel)) return '确认供应商并发布询价'
  if (/已报价|待比价|报价已齐|待确认报价/.test(statusLabel)) return '核对报价并进行比价决策'
  if (/价格|审批/.test(statusLabel)) return '核对价格并跟进审批'
  if (/已询价|待报价/.test(statusLabel)) return '等待供应商报价并跟进未报价对象'
  if (/待下单/.test(statusLabel)) return '确认供应商、价格和交期后生成订单'
  if (/待接单/.test(statusLabel)) return '等待供应商确认接单'
  if (/转单|人工|异常|拒单/.test(statusLabel)) return '查看异常原因并进行人工处理'
  if (/跟单/.test(statusLabel)) return '跟进发货、到货和入库进度'
  return '打开查看当前采购进度'
}

function purchaseTodoNormalMetrics(row = {}, status = workbenchStatusFromRow(row)) {
  const records = workbenchSourceRecords(row)
  const detailCount = workbenchDetailCount(row)
  const deadline = firstRecordText(records, ['deadlineLabel', 'deadline', 'quoteDeadline', 'quote_deadline', 'deliveryDate', 'delivery_date'])
  const supplier = firstRecordText(records, ['supplierName', 'supplier_name', 'processorName', 'processor_name'])
  const metrics = [{ label: '明细', value: `${detailCount}项` }]
  if (deadline) metrics.push({ label: /询价|报价/.test(status.label) ? '截止' : '交期', value: purchaseTodoShortDate(deadline) })
  if (supplier) metrics.push({ label: '供应商', value: supplier })
  if (metrics.length < 3) metrics.push({ label: '进度', value: workbenchRowProgress(row) })
  return metrics
}

function purchaseTodoOutsourceMetrics(row = {}, flow = {}, statusCode = '') {
  const parts = purchaseTodoPartRows(row, flow)
  const deliveryDate = purchaseTodoFlowValue(flow, 'deliveryDate', 'delivery_date')
  const referenceAmount = purchaseTodoFlowValue(flow, 'referenceTotalAmount', 'reference_total_amount')
  const ourQuoteAmount = purchaseTodoFlowValue(flow, 'ourQuoteAmount', 'our_quote_amount')
  const maxAmount = purchaseTodoFlowValue(flow, 'autoAcceptMaxAmount', 'auto_accept_max_amount')
  const finalAmount = purchaseTodoFlowValue(flow, 'finalDealAmount', 'final_deal_amount')
  const awardedAmount = purchaseTodoFlowValue(flow, 'awardedAmount', 'awarded_amount')
  const invitationCount = Number(purchaseTodoFlowValue(flow, 'invitationCount', 'invitation_count')) || 0
  const quotedCount = Number(purchaseTodoFlowValue(flow, 'quotedCount', 'quoted_count')) || 0
  const metrics = [{ label: '零件', value: `${Math.max(parts.length, workbenchDetailCount(row), 1)}项` }]
  if (deliveryDate) metrics.push({ label: '交期', value: purchaseTodoShortDate(deliveryDate) })
  if (statusCode === 'pending_supplier_quote') {
    metrics.push({ label: '报价', value: invitationCount ? `${quotedCount}/${invitationCount}家` : `${quotedCount}家已报价` })
  } else if (statusCode === 'pending_inquiry_send' && ourQuoteAmount !== null && ourQuoteAmount !== undefined) {
    metrics.push({ label: '我方报价', value: purchaseTodoMoney(ourQuoteAmount) })
  } else if (statusCode === 'pending_final_price' && finalAmount !== null && finalAmount !== undefined) {
    metrics.push({ label: '成交价', value: purchaseTodoMoney(finalAmount) })
  } else if (['pending_order_approval', 'pending_processor_accept'].includes(statusCode)) {
    metrics.push({ label: statusCode === 'pending_order_approval' ? '成交价' : '中标价', value: purchaseTodoMoney(finalAmount ?? awardedAmount) || '待同步' })
  } else if (referenceAmount !== null && referenceAmount !== undefined) {
    metrics.push({ label: '核算价', value: purchaseTodoMoney(referenceAmount) })
  }
  if (metrics.length < 3 && maxAmount !== null && maxAmount !== undefined) {
    metrics.push({ label: '接单上限', value: purchaseTodoMoney(maxAmount) })
  }
  return metrics
}

function purchaseTodoCardFromWorkbenchRow(row = {}, index = 0) {
  const flow = purchaseTodoFlowFromRow(row)
  const outsource = purchaseTodoIsOutsource(row, flow)
  const projectLabel = workbenchProjectLabel(row)
  const businessNo = workbenchRowTitle(row)
  const itemSummary = purchaseTodoItemSummary(row, flow)
  if (outsource) {
    const statusCode = purchaseTodoOutsourceStatus(row, flow) || 'pending_match'
    const presentation = outsourceFlowPresentation(statusCode)
    const inquiryId = firstText(
      purchaseTodoFlowValue(flow, 'inquiryId', 'inquiry_id'),
      firstRecordText(workbenchSourceRecords(row), ['inquiryId', 'inquiry_id'])
    )
    const outsourceType = firstText(
      purchaseTodoFlowValue(flow, 'outsourceType', 'outsource_type'),
      firstRecordText(workbenchSourceRecords(row), ['outsourceType', 'outsource_type'])
    )
    const flowPrimary = purchaseTodoFlowPrimary(flow) !== false
    return createPurchaseTodoCard({
      key: `workbench:${todoKey(row, index)}`,
      identityKey: `outsource-workbench:${todoKey(row, index)}`,
      domain: 'outsource',
      domainLabel: '委外采购',
      typeLabel: purchaseTodoOutsourceTypeLabel(outsourceType),
      projectLabel,
      itemSummary,
      businessNo,
      statusCode,
      ...presentation,
      primaryAction: flowPrimary ? presentation.primaryAction : '',
      nextActionLabel: flowPrimary
        ? presentation.nextActionLabel
        : `本项目报价在委外单 #${firstText(purchaseTodoFlowValue(flow, 'flowPrimaryOrderId', 'flow_primary_order_id'), '主记录')} 中统一处理`,
      metrics: purchaseTodoOutsourceMetrics(row, flow, statusCode),
      supplierName: firstText(purchaseTodoFlowValue(flow, 'awardedSupplierName', 'awarded_supplier_name')),
      searchText: purchaseTodoRowSearchText(row, flow),
      inquiryId,
      flow,
      raw: row
    })
  }
  const status = workbenchDisplayStatus(row)
  const statusLabel = purchaseTodoSafeStatusLabel(status.label)
  const responsibility = purchaseResponsibilityPresentation(statusLabel, status.tone)
  return createPurchaseTodoCard({
    key: `workbench:${todoKey(row, index)}`,
    identityKey: `purchase:${purchaseWorkbenchRowIdentity(row, index)}`,
    domain: 'purchase',
    domainLabel: '常规采购',
    typeLabel: purchaseTodoNormalTypeLabel(row),
    projectLabel,
    itemSummary,
    businessNo,
    statusCode: firstRecordText(workbenchSourceRecords(row), ['status']),
    statusLabel,
    ...responsibility,
    nextActionLabel: purchaseTodoNormalNextAction(statusLabel),
    metrics: purchaseTodoNormalMetrics(row, status),
    searchText: purchaseTodoRowSearchText(row, flow),
    raw: row
  })
}

function purchaseTodoCardFromOutsourcePending(row = {}, index = 0) {
  const modeStatus = {
    buyer_quote: 'pending_buyer_quote',
    inquiry_send: 'pending_inquiry_send',
    final_price: 'pending_final_price'
  }
  const statusCode = modeStatus[firstText(row.mode)] || 'pending_buyer_quote'
  const presentation = outsourceFlowPresentation(statusCode)
  const inquiryId = firstText(row.inquiryId, row.inquiry_id)
  const projectLabel = firstText(row.projectNo, row.project_no, '未识别项目')
  const metrics = []
  if (row.deliveryDate) metrics.push({ label: '交期', value: purchaseTodoShortDate(row.deliveryDate) })
  if (statusCode === 'pending_final_price') {
    metrics.push({ label: '超区间报价', value: `${Number(row.overRangeCount) || 0}份` })
    if (row.lowestOverQuoteAmount !== null && row.lowestOverQuoteAmount !== undefined) metrics.push({ label: '最低报价', value: purchaseTodoMoney(row.lowestOverQuoteAmount) })
  } else if (row.referenceTotalAmount !== null && row.referenceTotalAmount !== undefined) {
    metrics.push({ label: '核算价', value: purchaseTodoMoney(row.referenceTotalAmount) })
  }
  return createPurchaseTodoCard({
    key: `outsource-pending:${inquiryId || index}`,
    identityKey: inquiryId ? `outsource-inquiry:${inquiryId}` : `outsource-pending:${projectLabel}:${index}`,
    domain: 'outsource',
    domainLabel: '委外采购',
    typeLabel: purchaseTodoOutsourceTypeLabel(row.outsourceType || row.outsource_type),
    projectLabel,
    itemSummary: '',
    businessNo: firstText(row.title, inquiryId ? `询价单 #${inquiryId}` : ''),
    statusCode,
    ...presentation,
    metrics,
    inquiryId,
    projectId: row.projectId ?? row.project_id,
    pendingRow: row,
    searchText: [row.projectName, row.project_name, row.title].map((value) => firstText(value)).join(' ')
  })
}

function purchaseTodoCardFromOutsourceAward(row = {}, index = 0) {
  const inquiryId = firstText(row.inquiryId, row.inquiry_id)
  const projectLabel = firstText(row.projectNo, row.project_no, '未识别项目')
  const scopeItems = normalizeList(row.scopeItems || row.scope_items)
  const suppliers = normalizeList(row.suppliers)
  const prices = suppliers.map((supplier) => Number(supplier.unitPrice ?? supplier.unit_price)).filter(Number.isFinite).sort((left, right) => left - right)
  const firstPart = scopeItems[0]
  const itemSummary = firstPart
    ? `${purchaseTodoPartName(firstPart) || firstText(firstPart.partNo, firstPart.part_no)}${scopeItems.length > 1 ? `等${scopeItems.length}项` : ''}`
    : ''
  const metrics = [
    { label: '已报价', value: `${Number(row.quotedSupplierCount) || suppliers.length}家` },
    ...(prices.length ? [{ label: '最低报价', value: purchaseTodoMoney(prices[0]) }] : []),
    ...(scopeItems.length ? [{ label: '零件', value: `${scopeItems.length}项` }] : [])
  ]
  return createPurchaseTodoCard({
    key: `outsource-award:${inquiryId || index}`,
    identityKey: inquiryId ? `outsource-inquiry:${inquiryId}` : `outsource-award:${projectLabel}:${index}`,
    domain: 'outsource',
    domainLabel: '委外采购',
    typeLabel: '定标下单',
    projectLabel,
    itemSummary,
    businessNo: firstText(row.inquiryTitle, row.inquiry_title, inquiryId ? `询价单 #${inquiryId}` : ''),
    statusCode: 'pending_award',
    statusLabel: '待定标',
    responsibilityLabel: '我处理',
    responsibilityKey: 'mine',
    tone: 'action',
    nextActionLabel: '选择加工商并提交定标下单审批',
    primaryAction: 'outsource_award',
    metrics,
    inquiryId,
    awardRow: row,
    searchText: [row.projectName, row.project_name, row.moldNos, row.mold_nos].map((value) => firstText(value)).join(' ')
  })
}

function buildUnifiedPurchaseTodoCards(rows = [], pendingRows = [], awardRows = []) {
  const workbenchCards = normalizeList(rows)
    .filter((row) => workbenchVisibleGroupCount(row) > 0)
    .map(purchaseTodoCardFromWorkbenchRow)
  const pendingCards = normalizeList(pendingRows).map(purchaseTodoCardFromOutsourcePending)
  const awardCards = normalizeList(awardRows).map(purchaseTodoCardFromOutsourceAward)
  awardCards.forEach((awardCard) => {
    const sameInquiry = workbenchCards.filter((card) => card.domain === 'outsource' && card.inquiryId && card.inquiryId === awardCard.inquiryId)
    const sameProject = sameInquiry.length ? sameInquiry : workbenchCards.filter((card) => (
      card.domain === 'outsource' && card.projectLabel === awardCard.projectLabel && !card.inquiryId
    ))
    if (!sameProject.length) return
    const primaryCard = sameProject.find((card) => purchaseTodoFlowPrimary(card.flow) === true) || sameProject[0]
    awardCard.identityKey = primaryCard.identityKey
    sameProject.forEach((card) => {
      card.statusCode = awardCard.statusCode
      card.statusLabel = awardCard.statusLabel
      card.responsibilityLabel = awardCard.responsibilityLabel
      card.responsibilityKey = awardCard.responsibilityKey
      card.tone = awardCard.tone
      card.inquiryId = awardCard.inquiryId
      card.awardRow = awardCard.awardRow
      if (card !== primaryCard) {
        card.nextActionLabel = `本项目定标在 ${primaryCard.businessNo || '项目主记录'} 中统一处理`
        card.primaryAction = ''
      }
    })
  })
  pendingCards.forEach((pendingCard) => {
    const sameInquiry = workbenchCards.filter((card) => card.domain === 'outsource' && card.inquiryId && card.inquiryId === pendingCard.inquiryId)
    const sameProject = sameInquiry.length ? sameInquiry : workbenchCards.filter((card) => (
      card.domain === 'outsource' && card.projectLabel === pendingCard.projectLabel && !card.inquiryId
    ))
    if (!sameProject.length) return
    const primaryCard = sameProject.find((card) => purchaseTodoFlowPrimary(card.flow) === true) || sameProject[0]
    pendingCard.identityKey = primaryCard.identityKey
    sameProject.forEach((card) => {
      card.statusCode = pendingCard.statusCode
      card.statusLabel = pendingCard.statusLabel
      card.responsibilityLabel = pendingCard.responsibilityLabel
      card.responsibilityKey = pendingCard.responsibilityKey
      card.tone = pendingCard.tone
      card.inquiryId = pendingCard.inquiryId
      card.pendingRow = pendingCard.pendingRow
      if (card !== primaryCard) {
        card.nextActionLabel = `本项目报价在 ${primaryCard.businessNo || '项目主记录'} 中统一处理`
        card.primaryAction = ''
      }
    })
  })
  const workbenchByIdentity = new Map(workbenchCards.map((card) => [card.identityKey, card]))
  return mergePurchaseTodoCards([...awardCards, ...pendingCards, ...workbenchCards]).map((card) => {
    const workbenchCard = workbenchByIdentity.get(card.identityKey)
    if (!workbenchCard) return card
    return {
      ...card,
      raw: workbenchCard.raw,
      flow: workbenchCard.flow,
      title: workbenchCard.title,
      itemSummary: workbenchCard.itemSummary,
      businessNo: workbenchCard.businessNo,
      compactBusinessNo: workbenchCard.compactBusinessNo,
      metrics: arrayLength(card.metrics) ? card.metrics : normalizeList(workbenchCard.metrics),
      searchText: `${card.searchText} ${workbenchCard.searchText}`.trim()
    }
  })
}

function openPurchaseTodoDetail(card) {
  activePurchaseTodoCard.value = card
  purchaseTodoDetailTab.value = 'overview'
  purchaseTodoDetailPopup.value?.open?.('bottom')
  if (card?.raw && isPurchaseOrderWorkbenchRow(card.raw)) {
    void loadAuthoritativeDrawingOrder(card.raw)
  }
}

function closePurchaseTodoDetail() {
  purchaseTodoDetailPopup.value?.close?.()
  if (publishInquiryTarget.value) closePublishInquiryPopup()
  activePurchaseTodoCard.value = null
  purchaseTodoDetailTab.value = 'overview'
}

async function handoffPurchaseTodoDetail() {
  closePurchaseTodoDetail()
  // uni-popup keeps the closing layer mounted for 300ms. Wait for it to leave
  // before opening the action sheet so two default z-index layers cannot overlap.
  await new Promise((resolve) => setTimeout(resolve, 320))
}

function handleOutsourcePendingRows(rows = []) {
  outsourcePendingRows.value = normalizeList(rows)
}

function handleOutsourceAwardRows(rows = []) {
  outsourceAwardRows.value = normalizeList(rows)
}

async function handleOutsourceTodoCompleted(event = {}) {
  closePurchaseTodoDetail()
  await loadTodoPage({ preserveExpansion: true })
  return event
}

function openOutsourceQuoteSheet(row = {}) {
  activeOutsourceQuoteRow.value = row
}

function closeOutsourceQuoteSheet() {
  activeOutsourceQuoteRow.value = null
}

async function handleOutsourceQuoteSheetCompleted(event = {}) {
  await handleOutsourceTodoCompleted(event)
  if (event.action === 'inquiry_sent') closeOutsourceQuoteSheet()
}

async function handleOutsourceFinalPriceCompleted(event = {}) {
  await handleOutsourceTodoCompleted(event)
  closeOutsourceQuoteSheet()
}

async function handleOutsourceAwardCompleted(event = {}) {
  closePurchaseTodoDetail()
  await loadTodoPage({ preserveExpansion: true })
  return event
}

function copyPurchaseTodoBusinessNo() {
  const value = firstText(activePurchaseTodoCard.value?.businessNo)
  if (!value) return
  uni.setClipboardData({
    data: value,
    success: () => toast.showSuccessToast('业务单号已复制')
  })
}

function purchaseTodoResponsibilityHint(card = {}) {
  if (card.responsibilityKey === 'mine') return '需要采购人员处理，完成后流程将进入下一阶段。'
  if (card.responsibilityKey === 'exception') return '当前流程存在异常，需要采购人员人工介入。'
  if (card.responsibilityLabel === '审批中') return '当前由审批人员处理，采购可查看进度。'
  if (card.domain === 'outsource') return '当前等待加工商或系统处理，可查看流程进度。'
  return '当前等待供应商或系统处理，可在详情中查看进度。'
}

function purchaseTodoOverviewEntries(card = {}) {
  if (!card) return []
  const entries = [
    { label: '项目/模具', value: card.projectLabel },
    { label: '业务类型', value: `${card.domainLabel}·${card.typeLabel}` },
    { label: '当前状态', value: `${card.statusLabel}·${card.responsibilityLabel}` }
  ]
  normalizeList(card.metrics).forEach((metric) => entries.push(metric))
  const flow = record(card.flow)
  const processor = firstText(
    purchaseTodoFlowValue(flow, 'awardedSupplierName', 'awarded_supplier_name'),
    card.processorName,
    card.supplierName
  )
  const inquiryTitle = firstText(purchaseTodoFlowValue(flow, 'inquiryTitle', 'inquiry_title'))
  const deliveryDate = purchaseTodoFlowValue(flow, 'deliveryDate', 'delivery_date')
  const referenceAmount = purchaseTodoFlowValue(flow, 'referenceTotalAmount', 'reference_total_amount')
  const ourQuoteAmount = purchaseTodoFlowValue(flow, 'ourQuoteAmount', 'our_quote_amount')
  const maxAmount = purchaseTodoFlowValue(flow, 'autoAcceptMaxAmount', 'auto_accept_max_amount')
  const awardedAmount = purchaseTodoFlowValue(flow, 'awardedAmount', 'awarded_amount')
  const finalAmount = purchaseTodoFlowValue(flow, 'finalDealAmount', 'final_deal_amount')
  if (deliveryDate) entries.push({ label: '交期', value: purchaseTodoShortDate(deliveryDate) })
  if (referenceAmount !== null && referenceAmount !== undefined) entries.push({ label: '核算价', value: purchaseTodoMoney(referenceAmount) })
  if (ourQuoteAmount !== null && ourQuoteAmount !== undefined) entries.push({ label: '我方报价', value: purchaseTodoMoney(ourQuoteAmount) })
  if (maxAmount !== null && maxAmount !== undefined) entries.push({ label: '直接接单上限', value: purchaseTodoMoney(maxAmount) })
  if (awardedAmount !== null && awardedAmount !== undefined) entries.push({ label: '加工商报价', value: purchaseTodoMoney(awardedAmount) })
  if (finalAmount !== null && finalAmount !== undefined) entries.push({ label: '成交价', value: purchaseTodoMoney(finalAmount) })
  if (processor) entries.push({ label: card.domain === 'outsource' ? '加工商' : '供应商', value: processor })
  if (inquiryTitle && inquiryTitle !== card.businessNo) entries.push({ label: '询价单', value: inquiryTitle })
  const seen = new Set()
  return entries.filter((entry) => {
    if (!firstText(entry.value) || seen.has(entry.label)) return false
    seen.add(entry.label)
    return true
  })
}

function purchaseTodoDetailRows(card = {}) {
  if (!card) return []
  const flow = record(card.flow)
  const sourceRows = card.awardRow
    ? normalizeList(card.awardRow.scopeItems || card.awardRow.scope_items)
    : card.domain === 'outsource'
    ? purchaseTodoPartRows(card.raw || card.pendingRow || {}, flow)
    : workbenchDetailRows(card.raw || {})
  return sourceRows.map((rawDetail, index) => {
    const detail = record(rawDetail)
    const partNo = firstText(detail.partNo, detail.part_no, detail.materialCode, detail.material_code)
    const name = purchaseTodoPartName(detail) || `明细 ${index + 1}`
    const moldNo = firstText(detail.moldCode, detail.mold_code, detail.moldNo, detail.mold_no)
    const processName = firstText(detail.processName, detail.process_name, detail.processes, detail.process)
    const specification = firstText(
      detail.spec,
      detail.specification,
      [detail.lengthVal ?? detail.length_val, detail.widthVal ?? detail.width_val, detail.thicknessVal ?? detail.thickness_val]
        .filter((value) => value !== undefined && value !== null && value !== '')
        .join('×')
    )
    const quantity = firstText(detail.quantity, detail.qty, detail.orderQuantity, detail.order_quantity, detail.quantityLabel, detail.quantity_label)
    const metrics = []
    const reference = detail.referenceTotalAmount ?? detail.reference_total_amount
    if (reference !== null && reference !== undefined) metrics.push({ label: '核算价', value: purchaseTodoMoney(reference) })
    const status = firstText(detail.statusLabel, detail.status_label, detail.warehouseStatusLabel, detail.warehouse_status_label)
    if (status) metrics.push({ label: '状态', value: status })
    const receiveSite = firstText(detail.receiveSiteName, detail.receive_site_name)
    if (receiveSite) metrics.push({ label: '收货点', value: receiveSite })
    return {
      key: firstText(detail.id, detail.requestDetailId, detail.request_detail_id, partNo, index),
      title: [partNo, name !== partNo ? name : ''].filter(Boolean).join(' · ') || name,
      subtitle: [moldNo ? `模具 ${moldNo}` : '', processName ? `工序 ${processName}` : '', specification ? `规格 ${specification}` : ''].filter(Boolean).join(' · ') || '详细信息同步中',
      quantity: quantity ? `数量 ${quantity}${firstText(detail.unit)}` : '',
      metrics,
      raw: detail
    }
  })
}

function purchaseTodoFlowSteps(card = {}) {
  if (!card) return []
  if (card.domain === 'outsource') {
    const decisionStage = card.statusCode === 'pending_award'
      ? ['pending_award', '定标下单', '选择加工商并提交下单审批']
      : ['pending_final_price', '确认成交价', '超区间时由采购填写成交价']
    const stages = [
      ['pending_buyer_quote', '填写采购报价', '填写我方报价与直接接单上限'],
      ['pending_inquiry_send', '发送加工商询价', '选择加工商并发出询价'],
      ['pending_supplier_quote', '加工商报价', '等待加工商提交报价'],
      decisionStage,
      ['pending_order_approval', '下单审批', '成交价提交审批'],
      ['pending_processor_accept', '加工商接单', '审批通过后等待加工商接单']
    ]
    let currentIndex = stages.findIndex(([key]) => key === card.statusCode)
    if (card.statusCode === 'pending_match') currentIndex = -1
    return stages.map(([key, label, description], index) => ({
      key,
      label,
      description,
      state: currentIndex < 0 ? 'pending' : index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'pending'
    }))
  }
  const stages = [
    ['split', '拆单处理', '确认物料分组、收货点和候选供应商'],
    ['inquiry', '询价报价', '发布询价并等待供应商报价'],
    ['order', '采购下单', '确认价格、供应商和交期'],
    ['accept', '供应商接单', '等待供应商确认采购订单'],
    ['followup', '交付跟单', '跟进发货、到货和入库']
  ]
  const label = card.statusLabel
  const currentIndex = /拆单|领单/.test(label) ? 0
    : /询价|报价|价格|审批/.test(label) ? 1
      : /下单/.test(label) ? 2
        : /接单/.test(label) ? 3
          : 4
  return stages.map(([key, stageLabel, description], index) => ({
    key,
    label: stageLabel,
    description,
    state: index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'pending'
  }))
}

function purchaseTodoDetailActions(card = {}) {
  if (!card) return []
  if (card.domain === 'outsource') {
    const labels = {
      outsource_buyer_quote: '填写报价',
      outsource_inquiry_send: '选择加工商并发送',
      outsource_final_price: '填写成交价',
      outsource_award: '定标下单'
    }
    const actions = card.primaryAction ? [{ value: card.primaryAction, label: labels[card.primaryAction] || '处理', primary: true }] : []
    actions.unshift({ value: 'view_order', label: '查看委外订单', primary: false })
    return actions.slice(0, 2)
  }
  return todoActions(card.raw || {})
    .filter((action) => action.value !== 'detail')
    .slice(0, 2)
    .map((action, index, list) => ({ ...action, primary: index === list.length - 1 }))
}

function purchaseTodoActionBusyKey(action = {}) {
  if (!activePurchaseTodoRaw.value) return firstText(action.value)
  return todoActionKey(activePurchaseTodoRaw.value, action.value)
}

async function handlePurchaseTodoDetailAction(action = {}) {
  const card = activePurchaseTodoCard.value
  if (!card) return
  if (action.value === 'view_order') {
    const project = card.projectLabel === '未识别项目' ? '' : card.projectLabel
    closePurchaseTodoDetail()
    currentMode.value = 'orderCenter'
    traceQueryDraft.value = project
    await nextTick()
    await applyTraceQuery()
    return
  }
  const outsourceActionTypes = {
    outsource_buyer_quote: 'outsource.buyer_quote.open',
    outsource_inquiry_send: 'outsource.buyer_quote.send',
    outsource_final_price: 'outsource.final_price.open'
  }
  if (outsourceActionTypes[action.value]) {
    const inquiryId = firstText(card.inquiryId, card.pendingRow?.inquiryId, card.pendingRow?.inquiry_id)
    await handoffPurchaseTodoDetail()
    const opened = await buyerQuoteTodoPanel.value?.openAction?.(outsourceActionTypes[action.value], {
      routeQuery: {
        inquiryId,
        projectNo: card.projectLabel === '未识别项目' ? '' : card.projectLabel
      }
    })
    if (!opened) toast.showErrorToast('未找到对应的委外操作记录，请刷新后重试。')
    return
  }
  if (action.value === 'outsource_award') {
    if (!card.awardRow) {
      toast.showErrorToast('未找到对应的待定标记录，请刷新后重试。')
      return
    }
    await handoffPurchaseTodoDetail()
    awardTodoPanel.value?.openRow?.(card.awardRow)
    return
  }
  if (!card.raw) return
  await handleTodoAction(card.raw, action.value)
  if (!['split', 'publish_inquiry'].includes(action.value)) closePurchaseTodoDetail()
}

function groupPurchaseWorkbenchRows(rows = []) {
  const groups = new Map()
  const labeledRows = rows.map((row) => ({
    row,
    label: workbenchProjectLabel(row)
  }))
  const batchBases = new Set(
    labeledRows
      .map(({ label }) => workbenchMoldBaseLabel(label))
      .filter(Boolean)
  )
  const batchLabelsByBase = new Map()
  labeledRows.forEach(({ label }) => {
    if (!workbenchIsBatchMoldLabel(label)) return
    const base = workbenchMoldBaseLabel(label)
    if (!base) return
    const labels = batchLabelsByBase.get(base) || new Set()
    labels.add(label)
    batchLabelsByBase.set(base, labels)
  })
  labeledRows.forEach(({ row, label }) => {
    // 批次号作为一级节点时，纯基础模具号只是它的隐含父级，不再单独占一行。
    let groupLabel = label
    if (!workbenchIsBatchMoldLabel(label)) {
      const base = firstText(label).toUpperCase()
      const batchLabels = batchLabelsByBase.get(base)
      if (batchLabels?.size === 1) {
        groupLabel = Array.from(batchLabels)[0]
      } else if (batchBases.has(base)) {
        return
      }
    }
    const key = groupLabel || 'unknown'
    const current = groups.get(key) || {
      key,
      label: groupLabel || '未识别模具',
      rows: [],
      groupCount: 0,
      visibleGroupCount: 0,
      totalCount: 0
    }
    const visibleGroupCount = workbenchVisibleGroupCount(row)
    if (visibleGroupCount <= 0) return
    current.rows.push({ ...row, workbenchTypeLabel: workbenchRowType(row) })
    current.groupCount += workbenchGroupCount(row)
    current.visibleGroupCount += visibleGroupCount
    current.totalCount += workbenchDetailCount(row)
    groups.set(key, current)
  })
  // The ERP workbench query already defines the order. Preserve that order so
  // the mobile tree stays consistent with the Web tree across both clients.
  return Array.from(groups.values())
}

function workbenchGroupStatus(group = {}) {
  const rows = group.rows || []
  const status = aggregateWorkbenchStatus(rows)
  return rows.some((row) => workbenchHasPendingCompare(row))
    ? appendPendingCompareStatus(status).label
    : status.label
}

function workbenchGroupTone(group = {}) {
  return aggregateWorkbenchStatus(group.rows || []).tone
}

function workbenchGroupProgress(group = {}) {
  const status = aggregateWorkbenchStatus(group.rows || [])
  const total = (group.rows || []).reduce((sum, row) => sum + workbenchDetailCount(row), 0)
  const completed = (group.rows || []).reduce((sum, row) => sum + workbenchCompletedCount(row, status.tone), 0)
  return workbenchProgressLabel(completed, total, status.tone)
}

function workbenchVisibleGroupCount(row = {}) {
  const details = workbenchDetailRows(row)
  if (details.length) {
    const visibleLabels = uniqueTexts(details
      .filter((detail) => !purchaseWorkbenchDetailInboundComplete(detail))
      .map((detail) => {
        const groupNo = firstRecordText([detail], [
          'groupNo',
          'group_no',
          'splitGroupNo',
          'split_group_no',
          'erpSplitGroupNo',
          'erp_split_group_no'
        ])
        return groupNo || workbenchMaterialLabel({}, [detail])
      }))
    return visibleLabels.length
  }
  return purchaseWorkbenchDetailInboundComplete(row) ? 0 : workbenchGroupCount(row)
}

function purchaseWorkbenchDetailInboundComplete(detail = {}) {
  const records = [detail, payloadOf(detail)].map(record).filter(recordHasValues)
  const statusText = firstRecordText(records, [
    'warehouseStatusLabel',
    'warehouse_status_label',
    'inventoryStatusLabel',
    'inventory_status_label',
    'inventoryStatus',
    'inventory_status',
    'inboundStatusLabel',
    'inbound_status_label',
    'inboundStatus',
    'inbound_status',
    'stockInStatusLabel',
    'stock_in_status_label',
    'stockInStatus',
    'stock_in_status',
    'receiptStatusLabel',
    'receipt_status_label',
    'receiptStatus',
    'receipt_status',
    'warehouseStatus',
    'warehouse_status',
    'arrivalStatus',
    'arrival_status',
    'deliveryStatus',
    'delivery_status',
    'status',
    'statusLabel',
    'status_label'
  ]).toLowerCase()
  const completed = firstNumber(records, [
    'inboundQuantityLabel',
    'inbound_quantity_label',
    'inboundQuantity',
    'inbound_quantity',
    'inboundQty',
    'inbound_qty',
    'stockInQuantity',
    'stock_in_quantity',
    'receivedQuantity',
    'received_quantity',
    'receivedQty',
    'received_qty',
    'receiptQuantity',
    'receipt_quantity',
    'warehouseInboundQuantity',
    'warehouse_inbound_quantity',
    'factoryInboundQuantity',
    'factory_inbound_quantity',
    'outsourceCompanyQuantity',
    'outsource_company_quantity',
    'actualInboundQuantity',
    'actual_inbound_quantity',
    'inboundCount',
    'inbound_count',
    'receivedCount',
    'received_count',
    'arrivalCount',
    'arrival_count',
    'deliveredCount',
    'delivered_count',
    'completedCount',
    'completed_count'
  ])
  const total = firstNumber(records, [
    'totalQuantityLabel',
    'total_quantity_label',
    'totalQuantity',
    'total_quantity',
    'orderQuantity',
    'order_quantity',
    'requiredQuantity',
    'required_quantity',
    'demandQuantity',
    'demand_quantity',
    'totalCount',
    'total_count',
    'detailCount',
    'detail_count',
    'quantity',
    'qty',
    'purchaseQuantity',
    'purchase_quantity'
  ])
  if (completed !== null && total !== null && total > 0 && completed >= total) return true
  return statusText === '已入库' ||
    statusText.startsWith('已入库') ||
    statusText === '全部入库' ||
    statusText.startsWith('全部入库 ') ||
    ['inbound_complete', 'fully_inbound', 'fully_received'].includes(statusText)
}

function workbenchGroupExpanded(group = {}) {
  return expandedWorkbenchGroups.value[group.key] === true
}

function toggleWorkbenchGroup(group = {}) {
  expandedWorkbenchGroups.value = {
    ...expandedWorkbenchGroups.value,
    [group.key]: !workbenchGroupExpanded(group)
  }
}

function syncWorkbenchGroupExpansion(groups = []) {
  const next = {}
  groups.forEach((group, index) => {
    next[group.key] = expandedWorkbenchGroups.value[group.key] ?? index === 0
  })
  expandedWorkbenchGroups.value = next
}

function purchaseWorkbenchRowIdentity(row = {}, index = 0) {
  const project = workbenchProjectLabel(row)
  const request = firstText(todoRequestNo(row), workbenchRowTitle(row), todoPurchaseOrderNo(row), todoKey(row, index))
  return `${project}:${request}`
}

function todoPublishGroups(todo = {}) {
  const { payload, order, orderPayload, erpPayload } = todoSource(todo)
  const taskRecords = todoBuyerTaskRecords(todo)
  const candidates = [
    ...taskRecords.map((item) => item.splitGroups),
    ...taskRecords.map((item) => item.split_groups),
    ...taskRecords.map((item) => item.groups),
    payload.groups,
    payload.splitGroups,
    payload.split_groups,
    orderPayload.groups,
    orderPayload.splitGroups,
    orderPayload.split_groups,
    erpPayload.groups,
    erpPayload.splitGroups,
    order.splitGroups
  ]
  for (const candidate of candidates) {
    const groups = normalizeList(candidate)
    if (groups.length) return groups
  }
  return []
}

function todoBuyerTaskRecords(todo = {}) {
  const { payload, order, orderPayload, erpPayload } = todoSource(todo)
  const roots = [todo, payload, order, orderPayload, erpPayload].map(record).filter(recordHasValues)
  const nestedKeys = ['buyerTask', 'buyer_task', 'procurementTask', 'procurement_task', 'task', 'taskProjection', 'task_projection']
  return [
    ...roots.flatMap((root) => nestedKeys.map((key) => record(root[key])).filter(recordHasValues)),
    ...roots
  ]
}

function todoTaskDetails(todo = {}) {
  const taskRecords = todoBuyerTaskRecords(todo)
  const keys = ['details', 'pendingDetails', 'pending_details', 'requestDetails', 'request_details']
  for (const task of taskRecords) {
    for (const key of keys) {
      const details = uniqueRecordRows(normalizeList(task[key]))
      if (details.length) return details
    }
  }
  return workbenchDetailRows(todo)
}

function todoGroupDetails(group = {}) {
  return uniqueRecordRows([
    ...normalizeList(group.details),
    ...normalizeList(group.groupDetails),
    ...normalizeList(group.group_details),
    ...normalizeList(group.splitDetails),
    ...normalizeList(group.split_details),
    ...normalizeList(group.items),
    ...normalizeList(group.rows)
  ])
}

function todoGroupEffectiveDetails(group = {}, todo = {}, groupIndex = 0) {
  const allDetails = todoTaskDetails(todo)
  const directDetails = todoGroupDetails(group)
  const indexes = Array.isArray(group.detailIndexes)
    ? group.detailIndexes
    : Array.isArray(group.detail_indexes)
      ? group.detail_indexes
      : allDetails.map((_, index) => index)
  const details = directDetails.length
    ? directDetails
    : indexes.map((value) => allDetails[Number(value)]).filter(Boolean)
  return details.map((detail, detailIndex) => mergeTodoSplitDetail(
    detail,
    allDetails,
    indexes[detailIndex] ?? detailIndex,
    `${groupIndex}:${detailIndex}`
  ))
}

function firstRecordRows(values = []) {
  for (const value of values) {
    const rows = uniqueRecordRows(normalizeList(value))
    if (rows.length) return rows
  }
  return []
}

function splitDetailPendingRows(detail = {}) {
  const requestId = detail.requestId ?? detail.request_id
  const requestNo = detail.requestNo ?? detail.request_no
  const rows = firstRecordRows([
    detail.pendingDetails,
    detail.pending_details,
    detail.details,
    detail.requestDetails,
    detail.request_details,
    detail.groupDetails,
    detail.group_details
  ])
  return rows.map((row, index) => {
    const requestDetailId = firstText(
      row.requestDetailId,
      row.request_detail_id,
      row.detailId,
      row.detail_id,
      row.id
    )
    return {
      ...row,
      id: row.id ?? requestDetailId ?? index + 1,
      index: row.index ?? index + 1,
      requestDetailId: requestDetailId || row.requestDetailId,
      request_detail_id: requestDetailId || row.request_detail_id,
      requestId: row.requestId ?? row.request_id ?? requestId,
      request_id: row.request_id ?? row.requestId ?? requestId,
      requestNo: row.requestNo ?? row.request_no ?? requestNo,
      request_no: row.request_no ?? row.requestNo ?? requestNo,
      materialName: row.materialName ?? row.material_name ?? row.name,
      material_name: row.material_name ?? row.materialName ?? row.name,
      specification: row.specification ?? row.spec,
      spec: row.spec ?? row.specification,
      quantity: row.quantity ?? row.remainingQuantity ?? row.remaining_quantity
    }
  })
}

function splitDetailListValues(value) {
  const values = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[,\s;，；]+/)
      : []
  return uniqueTexts(values.map((item) => firstText(item)))
}

function splitDetailIdentityTexts(detail = {}) {
  return uniqueTexts([
    detail.requestDetailId,
    detail.request_detail_id,
    detail.detailId,
    detail.detail_id,
    detail.id
  ])
}

function splitDetailByIdentity(details = []) {
  const result = new Map()
  details.forEach((detail) => {
    splitDetailIdentityTexts(detail).forEach((value) => {
      result.set(value, detail)
    })
  })
  return result
}

function splitGroupIndexValues(group = {}, detailCount = 0) {
  return splitDetailListValues(group.detailIndexes ?? group.detail_indexes)
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value >= 0 && value < detailCount)
}

function splitGroupDetailsFromPending(group = {}, pendingDetails = [], fallbackAll = false) {
  const explicitDetails = firstRecordRows([
    group.pendingDetails,
    group.pending_details,
    group.details,
    group.detailList,
    group.detail_list,
    group.rows
  ])
  if (explicitDetails.length) return explicitDetails

  const byId = splitDetailByIdentity(pendingDetails)
  const selectedByIds = uniqueRecordRows([
    ...splitDetailListValues(group.detailIds),
    ...splitDetailListValues(group.requestDetailIds),
    ...splitDetailListValues(group.detail_ids),
    ...splitDetailListValues(group.request_detail_ids)
  ].map((value) => byId.get(value)).filter(recordHasValues))
  if (selectedByIds.length) return selectedByIds

  const selectedByIndexes = splitGroupIndexValues(group, pendingDetails.length)
    .map((index) => pendingDetails[index])
    .filter(recordHasValues)
  if (selectedByIndexes.length) return uniqueRecordRows(selectedByIndexes)

  return fallbackAll ? pendingDetails : []
}

function splitGroupDetailIndexes(group = {}, pendingDetails = [], groupDetails = []) {
  const explicitIndexes = splitGroupIndexValues(group, pendingDetails.length)
  if (explicitIndexes.length) return explicitIndexes

  const detailIds = new Set(groupDetails.flatMap(splitDetailIdentityTexts))
  if (!detailIds.size) return []

  return pendingDetails
    .map((detail, index) => splitDetailIdentityTexts(detail).some((value) => detailIds.has(value)) ? index : null)
    .filter((value) => value !== null)
}

function detailWithSplitGroupContext(detail = {}, group = {}) {
  return {
    ...detail,
    materialName: detail.materialName ?? detail.material_name ?? detail.name,
    material_name: detail.material_name ?? detail.materialName ?? detail.name,
    specification: detail.specification ?? detail.spec,
    spec: detail.spec ?? detail.specification,
    quantity: detail.quantity ?? detail.remainingQuantity ?? detail.remaining_quantity,
    moldNo: detail.moldNo ?? detail.mold_no ?? group.moldNo ?? group.mold_no,
    mold_no: detail.mold_no ?? detail.moldNo ?? group.mold_no ?? group.moldNo,
    bizType: detail.bizType ?? detail.biz_type ?? group.bizType ?? group.biz_type,
    biz_type: detail.biz_type ?? detail.bizType ?? group.biz_type ?? group.bizType,
    receiveSiteId: detail.receiveSiteId ?? detail.receive_site_id ?? group.receiveSiteId ?? group.receive_site_id,
    receive_site_id: detail.receive_site_id ?? detail.receiveSiteId ?? group.receive_site_id ?? group.receiveSiteId,
    receiveSiteName: detail.receiveSiteName ?? detail.receive_site_name ?? group.receiveSiteName ?? group.receive_site_name,
    receive_site_name: detail.receive_site_name ?? detail.receiveSiteName ?? group.receive_site_name ?? group.receiveSiteName,
    receiveSiteType: detail.receiveSiteType ?? detail.receive_site_type ?? group.receiveSiteType ?? group.receive_site_type,
    receive_site_type: detail.receive_site_type ?? detail.receiveSiteType ?? group.receive_site_type ?? group.receiveSiteType,
    receiveAddressSnapshot:
      detail.receiveAddressSnapshot ??
      detail.receive_address_snapshot ??
      group.receiveAddressSnapshot ??
      group.receive_address_snapshot,
    receive_address_snapshot:
      detail.receive_address_snapshot ??
      detail.receiveAddressSnapshot ??
      group.receive_address_snapshot ??
      group.receiveAddressSnapshot
  }
}

function splitGroupsFromSplitWorkbenchDetail(detail = {}) {
  const pendingDetails = splitDetailPendingRows(detail)
  const sourceGroups = firstRecordRows([
    detail.groups,
    detail.splitGroups,
    detail.split_groups
  ])
  const groups = sourceGroups.map((group, index) => {
    const groupKey = firstText(
      group.groupKey,
      group.group_key,
      group.targetGroupKey,
      group.target_group_key,
      group.erpGroupKey,
      group.erp_group_key,
      group.erpSplitGroupKey,
      group.erp_split_group_key,
      group.erpGroupId,
      group.erp_group_id,
      group.erpSplitGroupId,
      group.erp_split_group_id,
      group.groupNo,
      group.group_no,
      group.id,
      `split-${index + 1}`
    )
    const groupDetails = splitGroupDetailsFromPending(group, pendingDetails, sourceGroups.length === 1)
    const detailIds = uniqueTexts([
      ...splitDetailListValues(group.detailIds),
      ...splitDetailListValues(group.requestDetailIds),
      ...splitDetailListValues(group.detail_ids),
      ...splitDetailListValues(group.request_detail_ids),
      ...groupDetails.flatMap(splitDetailIdentityTexts)
    ])
    const suppliers = uniqueRecordRows([
      ...normalizeList(group.candidateSuppliers),
      ...normalizeList(group.candidate_suppliers),
      ...normalizeList(group.suppliers)
    ])
    return {
      ...group,
      groupKey,
      targetGroupKey: firstText(group.targetGroupKey, group.target_group_key, groupKey),
      details: groupDetails.map((row) => detailWithSplitGroupContext(row, group)),
      detailIds,
      requestDetailIds: detailIds,
      detailIndexes: splitGroupDetailIndexes(group, pendingDetails, groupDetails),
      candidateSuppliers: suppliers,
      suppliers,
      detailCount: numericValue(group.detailCount ?? group.detail_count) ?? groupDetails.length
    }
  })
  return { groups, pendingDetails }
}

function publishSplitDetailLookupValue(todo = {}) {
  const { payload, order, orderPayload, erpPayload } = todoSource(todo)
  const details = [...todoTaskDetails(todo), ...workbenchDetailRows(todo)]
  return firstText(
    todoRequestId(todo),
    numericIdFromItemKey(todo.itemKey, 'request'),
    numericIdFromItemKey(todo.item_key, 'request'),
    numericIdFromItemKey(payload.itemKey, 'request'),
    numericIdFromItemKey(payload.item_key, 'request'),
    numericIdFromItemKey(order.itemKey, 'request'),
    numericIdFromItemKey(order.item_key, 'request'),
    ...details.flatMap((detail) => [
      detail.requestId,
      detail.request_id,
      detail.purchaseRequestId,
      detail.purchase_request_id,
      detail.externalRequestId,
      detail.external_request_id
    ]),
    todoRequestNo(todo),
    payload.purchaseRequestNo,
    payload.purchase_request_no,
    orderPayload.purchaseRequestNo,
    orderPayload.purchase_request_no,
    erpPayload.purchaseRequestNo,
    erpPayload.purchase_request_no,
    ...details.flatMap((detail) => [
      detail.requestNo,
      detail.request_no,
      detail.purchaseRequestNo,
      detail.purchase_request_no
    ])
  )
}

function splitWorkbenchDetailCacheKey(value) {
  const text = firstText(value)
  return text ? text.toUpperCase() : ''
}

async function loadPublishSplitDetail(todo = {}, options = {}) {
  const lookup = publishSplitDetailLookupValue(todo)
  if (!lookup) return { detail: {}, groups: [], pendingDetails: [] }
  const cacheKey = splitWorkbenchDetailCacheKey(lookup)
  let detail = options.force ? null : splitWorkbenchDetailCache.get(cacheKey)
  if (!detail) {
    const res = await purchaseAiWorkbenchApi.getSplitDetail(lookup)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载拆单详情失败')
    detail = record(res.data)
  }
  const { groups, pendingDetails } = splitGroupsFromSplitWorkbenchDetail(detail)
  if (cacheKey && groups.length) splitWorkbenchDetailCache.set(cacheKey, detail)
  return { detail, groups, pendingDetails }
}

function publishRequestIdForSteelPreview(todo = publishInquiryTarget.value) {
  return firstText(
    todoRequestId(todo || {}),
    publishSplitDetail.value.requestId,
    publishSplitDetail.value.request_id
  )
}

function publishGroupReceiveSiteSnapshotMap() {
  const sites = new Map()
  publishInquiryGroups.value.forEach((group, index) => {
    const key = publishGroupKey(group, index)
    if (!key) return
    sites.set(key, {
      receiveSiteId: group.receiveSiteId,
      receiveSiteName: group.receiveSiteName,
      receiveSiteType: group.receiveSiteType,
      receiveAddressSnapshot: group.receiveAddressSnapshot
    })
  })
  return sites
}

function steelPreviewSourceGroups(preview = steelSplitModePreview.value) {
  return normalizeList(preview.groups || preview.splitGroups || preview.split_groups)
}

function applySteelAutoSplitPreviewGroups(preview = steelSplitModePreview.value) {
  const previewGroups = steelPreviewSourceGroups(preview)
  if (!previewGroups.length || steelSplitMode.value !== 'auto_split') return false
  const { groups } = splitGroupsFromSplitWorkbenchDetail({
    ...record(publishSplitDetail.value),
    groups: previewGroups,
    splitGroups: previewGroups
  })
  const siteMap = publishGroupReceiveSiteSnapshotMap()
  publishInquiryGroups.value = (groups.length ? groups : previewGroups).map((group, index) => {
    const normalized = normalizePublishGroup(group, publishInquiryTarget.value, index)
    const previous = siteMap.get(publishGroupKey(normalized, index))
    if (!previous || firstText(normalized.receiveSiteId, normalized.receiveSiteName)) return normalized
    return { ...normalized, ...previous }
  })
  resetExpandedPublishGroups()
  return true
}

async function loadSteelSplitModePreview(mode = steelSplitMode.value) {
  if (!publishInquiryIsSteel.value) return
  const requestId = publishRequestIdForSteelPreview()
  if (!requestId) {
    steelSplitModePreview.value = {}
    steelSplitModePreviewError.value = '缺少采购申请 ID，无法读取 ERP 钢料处理预览。'
    return
  }
  steelSplitModePreviewLoading.value = true
  steelSplitModePreviewError.value = ''
  try {
    const res = await purchaseAiWorkbenchApi.previewSplitMode({
      requestId,
      splitMode: normalizeSteelSplitMode(mode)
    })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '钢料处理方式预览失败')
    steelSplitModePreview.value = record(res.data)
    applySteelAutoSplitPreviewGroups(steelSplitModePreview.value)
  } catch (error) {
    steelSplitModePreview.value = {}
    steelSplitModePreviewError.value = error?.message || '钢料处理方式预览失败'
  } finally {
    steelSplitModePreviewLoading.value = false
  }
}

async function selectSteelSplitMode(mode) {
  if (!publishInquiryCanProcess.value || publishInquirySteelModeLocked.value) return
  const nextMode = normalizeSteelSplitMode(mode)
  steelSplitMode.value = nextMode
  if (nextMode === 'auto_split') steelNoSplitReceiveSiteId.value = ''
  await loadSteelSplitModePreview(nextMode)
}

function selectSteelNoSplitReceiveSite(site = {}) {
  if (!publishInquiryCanProcess.value) return
  steelNoSplitReceiveSiteId.value = firstText(site.receiveSiteId, site.receive_site_id, site.id)
}

function resetSteelSplitModeState() {
  publishSplitDetail.value = {}
  steelSplitMode.value = 'auto_split'
  steelSplitModePreview.value = {}
  steelSplitModePreviewError.value = ''
  steelSplitModePreviewLoading.value = false
  steelNoSplitReceiveSiteId.value = ''
}

function todoWithRemoteSplitDetail(todo = {}, detail = {}, groups = [], pendingDetails = []) {
  const payload = payloadOf(todo)
  const erpPayload = record(payload.erpPayload || payload.erp_payload)
  const requestId = detail.requestId ?? detail.request_id
  const requestNo = detail.requestNo ?? detail.request_no
  return {
    ...record(todo),
    requestId: todo.requestId ?? todo.request_id ?? requestId,
    requestNo: todo.requestNo ?? todo.request_no ?? requestNo,
    details: pendingDetails.length ? pendingDetails : todo.details,
    splitGroups: groups.length ? groups : todo.splitGroups,
    payload: {
      ...payload,
      requestId: payload.requestId ?? payload.request_id ?? requestId,
      requestNo: payload.requestNo ?? payload.request_no ?? requestNo,
      details: pendingDetails.length ? pendingDetails : payload.details,
      splitGroups: groups.length ? groups : payload.splitGroups,
      erpPayload: {
        ...erpPayload,
        requestId: erpPayload.requestId ?? erpPayload.request_id ?? requestId,
        requestNo: erpPayload.requestNo ?? erpPayload.request_no ?? requestNo,
        splitDetail: detail,
        erpSplitDetail: detail
      }
    }
  }
}

async function syncPublishSplitDetailFromErp(todo = {}, options = {}) {
  if (!todo || (!options.preferRemote && publishInquiryGroups.value.length)) return false
  const { detail, groups, pendingDetails } = await loadPublishSplitDetail(todo, {
    force: Boolean(options.force)
  })
  publishSplitDetail.value = record(detail)
  if (publishInquiryIsSteel.value) {
    const lockedMode = normalizeSteelSplitMode(splitDetailSteelMode(detail))
    steelSplitMode.value = lockedMode
    if (lockedMode === 'no_split') steelNoSplitReceiveSiteId.value = firstText(detail.receiveSiteId, detail.receive_site_id, steelNoSplitReceiveSiteId.value)
    await loadSteelSplitModePreview(lockedMode)
  }
  if (!groups.length) return false
  const target = todoWithRemoteSplitDetail(
    publishInquiryTarget.value || todo,
    detail,
    groups,
    pendingDetails
  )
  publishInquiryTarget.value = target
  publishInquiryGroups.value = groups.map((group, index) => normalizePublishGroup(group, target, index))
  if (publishInquiryIsSteel.value && steelSplitMode.value === 'auto_split') {
    applySteelAutoSplitPreviewGroups(steelSplitModePreview.value)
  }
  return true
}

function todoDetailIdentity(detail = {}) {
  return firstText(detail.requestDetailId, detail.request_detail_id, detail.detailId, detail.detail_id, detail.id)
}

function todoDetailBusinessKey(detail = {}) {
  const material = firstText(detail.materialNo, detail.material_no, detail.partNo, detail.part_no, detail.specification, detail.spec)
  const name = firstText(detail.materialName, detail.material_name, detail.partName, detail.part_name, detail.name)
  const mold = firstText(detail.moldNo, detail.mold_no, detail.projectNo, detail.project_no)
  return [material, name, mold].map((value) => value.trim().toLowerCase()).filter(Boolean).join('|')
}

function mergeTodoSplitDetail(detail = {}, allDetails = [], fallbackIndex = 0, fallbackKey = '') {
  const item = record(detail)
  const id = todoDetailIdentity(item)
  const businessKey = todoDetailBusinessKey(item)
  const exactMatch = id && allDetails.find((candidate) => todoDetailIdentity(candidate) === id)
  const businessMatches = businessKey
    ? allDetails.filter((candidate) => todoDetailBusinessKey(candidate) === businessKey)
    : []
  const matched = exactMatch || (businessMatches.length === 1 ? businessMatches[0] : {})
  const merged = { ...record(matched), ...item }
  return {
    ...merged,
    __detailKey: firstText(id, businessKey, fallbackKey)
  }
}

function todoDetailGroups(todo = {}) {
  const groups = todoPublishGroups(todo).map((group, index) => ({ ...record(group), details: todoGroupEffectiveDetails(record(group), todo, index) }))
  if (groups.length) return groups

  const splitGroups = workbenchSplitGroupRecords(todo).map((group, index) => ({ ...record(group), details: todoGroupEffectiveDetails(record(group), todo, index) }))
  if (splitGroups.length) return splitGroups

  const details = workbenchDetailRows(todo)
  return details.length ? [{ groupKey: 'default', groupName: '采购明细', details }] : []
}

function todoDetailGroupKey(group = {}, index = 0) {
  return firstText(group.targetGroupKey, group.groupKey, group.erpGroupKey, group.groupNo, group.groupName, `detail-group:${index}`)
}

function todoDetailGroupLabel(group = {}, index = 0) {
  return splitGroupDisplayName(group, index)
}

function splitGroupDisplayName(group = {}, index = 0) {
  return splitGroupDisplayLabel(group, index)
}

function todoDetailKey(detail = {}, index = 0) {
  return firstText(detail.requestDetailId, detail.request_detail_id, detail.detailId, detail.detail_id, detail.id, detail.materialNo, detail.material_no, `detail:${index}`)
}

function todoDetailName(detail = {}) {
  return displayValue(firstText(detail.materialName, detail.material_name, detail.itemName, detail.item_name, detail.partName, detail.part_name, detail.name), '未命名物料')
}

function todoDetailMeta(detail = {}) {
  const materialNo = firstText(detail.materialNo, detail.material_no, detail.partNo, detail.part_no, detail.itemNo, detail.item_no)
  const specification = firstText(detail.specification, detail.spec, detail.model)
  const quantity = firstText(detail.quantity, detail.qty, detail.remainingQuantity, detail.remaining_quantity, detail.totalQuantity, detail.total_quantity)
  return [...uniqueTexts([specification, materialNo]), quantity ? `数量 ${quantity}` : ''].filter(Boolean).join(' · ') || '暂无规格与数量'
}

function todoDetailMaterialMeta(detail = {}) {
  const materialNo = firstText(detail.materialNo, detail.material_no, detail.partNo, detail.part_no, detail.itemNo, detail.item_no)
  const specification = firstText(detail.specification, detail.spec, detail.model)
  return uniqueTexts([materialNo, specification]).join(' / ') || '-'
}

function todoDetailQuantityValue(detail = {}, keys = []) {
  const value = firstNumber([detail], keys)
  return value === null ? 0 : Math.max(value, 0)
}

function sumTodoDetailQuantity(details = [], keys = []) {
  return details.reduce((sum, detail) => sum + todoDetailQuantityValue(detail, keys), 0)
}

function formatTodoQuantity(value) {
  const number = Number(value || 0)
  if (!Number.isFinite(number)) return '0'
  return Number.isInteger(number) ? String(number) : String(Number(number.toFixed(2)))
}

function todoDetailTotalQuantity(detail = {}) {
  return formatTodoQuantity(todoDetailQuantityValue(detail, ['quantity', 'qty', 'orderQuantity', 'order_quantity', 'totalQuantity', 'total_quantity']))
}

function todoDetailShippedQuantity(detail = {}) {
  return formatTodoQuantity(todoDetailQuantityValue(detail, ['deliveryQuantity', 'delivery_quantity', 'deliveryQty', 'delivery_qty', 'deliveredQuantity', 'delivered_quantity', 'supplierDeliveryQuantity', 'supplier_delivery_quantity']))
}

function todoDetailInboundQuantity(detail = {}) {
  return formatTodoQuantity(todoDetailQuantityValue(detail, ['inboundQuantity', 'inbound_quantity', 'inboundQty', 'inbound_qty']))
}

function todoDetailSpecification(detail = {}) {
  return displayValue(firstText(detail.specification, detail.spec, detail.model, detail.materialNo, detail.material_no, detail.partNo, detail.part_no), '-')
}

function todoDetailQuantity(detail = {}) {
  return displayValue(firstText(detail.quantity, detail.qty, detail.remainingQuantity, detail.remaining_quantity, detail.totalQuantity, detail.total_quantity), '-')
}

function todoDetailIndexLabel(detail = {}, index = 0) {
  return displayValue(firstText(detail.index, detail.seq, detail.lineNo, detail.line_no, index + 1), `${index + 1}`)
}

function todoDrawingSourceRecords(detail = {}) {
  const source = record(detail)
  const attachments = ['technicalAttachments', 'technical_attachments'].map((key) => record(source[key]))
  const snapshots = ['drawingSnapshot', 'drawing_snapshot'].map((key) => record(source[key]))
  return [source, ...attachments, ...snapshots].filter(recordHasValues)
}

function todoDetailDrawingInfo(detail = {}) {
  const records = todoDrawingSourceRecords(detail)
  const previewUrl = firstRecordText(records, ['imagePreviewUrl', 'image_preview_url', 'drawingPreviewUrl', 'drawing_preview_url', 'previewUrl', 'preview_url'])
  const downloadUrl = firstRecordText(records, ['imageDownloadUrl', 'image_download_url', 'drawingDownloadUrl', 'drawing_download_url', 'downloadUrl', 'download_url'])
  const status = firstRecordText(records, ['imageStatus', 'image_status', 'drawingStatus', 'drawing_status'])
  const statusLabel = firstRecordText(records, ['imageStatusLabel', 'image_status_label', 'drawingStatusLabel', 'drawing_status_label'])
  const fileName = firstRecordText(records, ['imageFileName', 'image_file_name', 'drawingFileName', 'drawing_file_name', 'fileName', 'file_name'])
  const drawingId = firstRecordText(records, ['drawingId', 'drawing_id'])
  const source = firstRecordText(records, ['drawingSource', 'drawing_source'])
  const normalizedStatus = firstText(status, statusLabel).toLowerCase()
  const explicitNoDrawing = ['no_drawing', '无图', '无', 'false', '0', 'none', '-'].includes(normalizedStatus)
  const hasEvidence = Boolean(previewUrl || downloadUrl || fileName || source || drawingId)
  if (!status && !statusLabel && !hasEvidence) return null
  const rawLabel = firstText(statusLabel, status)
  const normalizedLabel = rawLabel.toLowerCase()
  const effectiveLabel = ['has_drawing', 'hasdrawing', 'has drawing', 'true', '1'].includes(normalizedLabel)
    ? '有图'
    : rawLabel
  return {
    previewUrl: explicitNoDrawing ? '' : previewUrl,
    downloadUrl: explicitNoDrawing ? '' : downloadUrl,
    fileName: explicitNoDrawing ? '' : fileName,
    drawingId: explicitNoDrawing ? '' : drawingId,
    source: explicitNoDrawing ? '' : source,
    statusLabel: explicitNoDrawing ? '无图' : (effectiveLabel || (hasEvidence ? '有图' : '未标记'))
  }
}

function todoDetailDrawingLabel(detail = {}) {
  return todoDetailDrawingInfo(detail)?.statusLabel || '未同步'
}

function todoDetailDrawingSourceLabel(detail = {}) {
  const source = todoDetailDrawingInfo(detail)?.source || ''
  const normalized = source.toLowerCase()
  return ({
    auto_split: '自动拆图',
    auto: '自动拆图',
    split: '自动拆图',
    design_upload: '设计上传',
    manual_upload: '手工上传',
    user_upload: '手工上传',
    entrust_drawings: 'ERP图纸',
    erp: 'ERP图纸'
  })[normalized] || source
}

function todoDetailDrawingClass(detail = {}) {
  return todoDetailDrawingLabel(detail).includes('有') ? 'split-drawing-badge has-drawing' : 'split-drawing-badge'
}

function todoDetailRemark(detail = {}) {
  return displayValue(firstText(detail.remark, detail.note, detail.memo, todoDetailIdentity(detail), detail.__detailKey), '-')
}

function normalizedDrawingId(value = '') {
  const text = firstText(value)
  return /^\d+$/.test(text) && Number(text) > 0 ? String(Number(text)) : ''
}

function todoDetailDrawingUrl(detail = {}, preferred = 'preview') {
  const info = todoDetailDrawingInfo(detail)
  const raw = preferred === 'download' ? firstText(info?.downloadUrl) : firstText(info?.previewUrl)
  const drawingId = normalizedDrawingId(info?.drawingId)
  const fallbackPath = drawingId
    ? `/entrust/drawing/${preferred === 'download' ? 'download' : 'preview-file'}/${drawingId}`
    : ''
  return resolveDrawingFileUrl(raw || fallbackPath, { transport: 'agent' })
}

function todoDetailDrawingCanPreview(detail = {}) {
  return Boolean(todoDetailDrawingUrl(detail, 'preview'))
}

function todoDetailDrawingCanDownload(detail = {}) {
  return Boolean(todoDetailDrawingUrl(detail, 'download'))
}

function drawingDownloadResponseHeader(response = {}, headerName = '') {
  const headers = record(response.header || response.headers)
  const target = firstText(headerName).toLowerCase()
  const matchedKey = Object.keys(headers).find((key) => key.toLowerCase() === target)
  return matchedKey ? firstText(headers[matchedKey]) : ''
}

function drawingDownloadResponseFileName(response = {}, fallback = '') {
  const disposition = drawingDownloadResponseHeader(response, 'content-disposition')
  const encoded = disposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i)?.[1]
  const plain = disposition.match(/filename\s*=\s*"?([^";]+)"?/i)?.[1]
  const raw = firstText(encoded, plain)
  if (!raw) return firstText(fallback, 'drawing-file')
  try {
    return decodeURIComponent(raw.trim())
  } catch (_error) {
    return raw.trim()
  }
}

function todoDetailDrawingIsImage(detail = {}, url = '', response = {}) {
  const info = todoDetailDrawingInfo(detail)
  const contentType = drawingDownloadResponseHeader(response, 'content-type').toLowerCase()
  if (contentType.startsWith('image/')) return true
  return [url, info?.fileName, info?.previewUrl, info?.downloadUrl].some((value) => /\.(png|jpe?g|gif|bmp|webp)(?:[?#].*)?$/i.test(firstText(value)))
}

function imageExtensionFromBytes(bytes) {
  if (!bytes?.length) return ''
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png'
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg'
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'gif'
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return 'bmp'
  const header = String.fromCharCode(...Array.from(bytes.slice(0, 12)))
  return header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP' ? 'webp' : ''
}

function readTodoDrawingFileImageExtension(filePath = '') {
  const fs = typeof uni.getFileSystemManager === 'function' ? uni.getFileSystemManager() : null
  if (!fs?.readFile || !filePath) return Promise.resolve('')
  return new Promise((resolve) => {
    fs.readFile({
      filePath,
      success: (result) => {
        const buffer = result.data
        const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array([])
        resolve(imageExtensionFromBytes(bytes))
      },
      fail: () => resolve('')
    })
  })
}

function drawingFileTypeFromName(fileName = '') {
  const extension = firstText(fileName).split(/[?#]/)[0].match(/\.([a-z0-9]+)$/i)?.[1] || ''
  return extension.toLowerCase() === 'jpeg' ? 'jpg' : extension.toLowerCase()
}

function isDrawingAlbumAuthError(error = {}) {
  const message = firstText(error?.errMsg, error?.message, error)
  return /auth|authorize|scope\.writePhotosAlbum|deny|denied/i.test(message)
}

function saveTodoDrawingImageToAlbum(filePath) {
  if (typeof uni.saveImageToPhotosAlbum !== 'function') {
    throw new Error('当前设备不支持保存图片到相册')
  }
  return new Promise((resolve, reject) => {
    uni.saveImageToPhotosAlbum({
      filePath,
      success: resolve,
      fail: reject
    })
  })
}

function copyTodoDrawingImageWithExtension(filePath = '', extension = '') {
  const ext = firstText(extension).toLowerCase()
  if (!filePath || !ext || new RegExp(`\\.${ext}(?:[?#].*)?$`, 'i').test(filePath)) return Promise.resolve(filePath)
  const fs = typeof uni.getFileSystemManager === 'function' ? uni.getFileSystemManager() : null
  const userDataPath = globalThis.wx?.env?.USER_DATA_PATH
  if (!fs?.copyFile || !userDataPath) return Promise.resolve(filePath)
  return new Promise((resolve) => {
    const target = `${userDataPath}/purchase-drawing-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    fs.copyFile({
      srcPath: filePath,
      destPath: target,
      success: () => resolve(target),
      fail: () => resolve(filePath)
    })
  })
}

function openTodoDrawingAlbumSettings() {
  return new Promise((resolve) => {
    uni.showModal({
      title: '需要相册权限',
      content: '请开启保存到相册权限后，再重新下载图纸。',
      confirmText: '去设置',
      success: (result) => {
        if (!result.confirm || typeof uni.openSetting !== 'function') {
          resolve(false)
          return
        }
        uni.openSetting({ complete: resolve })
      },
      fail: () => resolve(false)
    })
  })
}

function saveTodoDrawingLocalFile(filePath) {
  if (typeof uni.saveFile !== 'function') {
    toast.showToast('图纸已下载，当前手机不支持直接保存，请到电脑后台下载原文件', 'none', 3500)
    return Promise.resolve('')
  }
  return new Promise((resolve) => {
    uni.saveFile({
      tempFilePath: filePath,
      success: (result) => {
        toast.showToast('已保存到小程序本地文件，手机文件管理可能不可见，请到电脑后台下载原文件', 'none', 3500)
        resolve(result.savedFilePath || '')
      },
      fail: () => {
        toast.showToast('当前手机不支持直接保存该图纸，请到电脑后台下载原文件', 'none', 3500)
        resolve('')
      }
    })
  })
}

function openTodoDrawingDocument(filePath, fileName = '') {
  if (typeof uni.openDocument !== 'function') {
    return saveTodoDrawingLocalFile(filePath)
  }
  return new Promise((resolve) => {
    uni.openDocument({
      filePath,
      fileType: drawingFileTypeFromName(fileName),
      showMenu: true,
      success: () => {
        toast.showToast('图纸已打开，可通过右上角菜单保存或转发', 'none', 3000)
        resolve()
      },
      fail: async () => {
        await saveTodoDrawingLocalFile(filePath)
        resolve()
      }
    })
  })
}

async function handleDownloadedTodoDrawingFile(detail = {}, url = '', response = {}, filePath = '', fileName = '') {
  const imageExtension = todoDetailDrawingIsImage(detail, url, response)
    ? drawingFileTypeFromName(fileName) || 'png'
    : await readTodoDrawingFileImageExtension(filePath)
  if (imageExtension) {
    try {
      const imagePath = await copyTodoDrawingImageWithExtension(filePath, imageExtension)
      await saveTodoDrawingImageToAlbum(imagePath)
      toast.showSuccessToast('图纸已保存到相册')
    } catch (error) {
      if (isDrawingAlbumAuthError(error)) {
        await openTodoDrawingAlbumSettings()
        return
      }
      await saveTodoDrawingLocalFile(filePath)
    }
    return
  }
  await openTodoDrawingDocument(filePath, fileName)
}

function authoritativeTodoDrawingInfo(detail = {}) {
  const source = record(detail)
  const status = firstText(source.drawingStatus, source.drawing_status).toLowerCase()
  const statusLabel = firstText(source.drawingStatusLabel, source.drawing_status_label)
  const statusText = firstText(status, statusLabel).toLowerCase()
  const explicitNoDrawing = ['no_drawing', '无图', '无'].includes(statusText)
  const hasDrawing = status === 'has_drawing' || statusLabel === '有图'
  if (!hasDrawing && !explicitNoDrawing) return null
  return {
    previewUrl: explicitNoDrawing ? '' : firstText(source.drawingPreviewUrl, source.drawing_preview_url),
    downloadUrl: explicitNoDrawing ? '' : firstText(source.drawingDownloadUrl, source.drawing_download_url),
    fileName: explicitNoDrawing ? '' : firstText(source.drawingFileName, source.drawing_file_name),
    drawingId: explicitNoDrawing ? '' : firstText(source.drawingId, source.drawing_id),
    source: explicitNoDrawing ? '' : firstText(source.drawingSource, source.drawing_source),
    statusLabel: explicitNoDrawing ? '无图' : (statusLabel || '有图')
  }
}

function purchaseOrderAuthoritativeDetails(order = {}) {
  const source = record(order)
  const payload = record(source.payload)
  const detailCandidates = [
    normalizeList(payload.details),
    normalizeList(source.details),
    normalizeList(source.items),
    normalizeList(source.rows),
    normalizeList(source.detailList),
    normalizeList(source.detail_list)
  ]
  const details = detailCandidates.find((items) => items.length) || []
  return details.length ? details.map(record).filter(recordHasValues) : workbenchDetailRowsFromSnapshot(source)
}

function matchAuthoritativeTodoDetail(detail = {}, details = []) {
  const requestDetailId = todoDetailIdentity(detail).toLowerCase()
  if (requestDetailId) {
    const matched = details.find((item) => todoDetailIdentity(item).toLowerCase() === requestDetailId)
    if (matched) return matched
  }
  const materialKeys = priceApprovalMaterialKeys(detail)
  if (!materialKeys.length) return null
  const matches = details.filter((item) => {
    const detailKeys = priceApprovalMaterialKeys(item)
    return materialKeys.some((key) => detailKeys.includes(key))
  })
  return matches.length === 1 ? matches[0] : null
}

async function loadAuthoritativeDrawingOrder(owner = {}) {
  const purchaseOrderId = todoPurchaseOrderId(owner)
  if (!purchaseOrderId) return null
  if (drawingOrderDetailCache.has(purchaseOrderId)) return drawingOrderDetailCache.get(purchaseOrderId)
  const promise = purchaseAiWorkbenchApi.getPurchaseOrder(purchaseOrderId)
    .then((res) => (res.code === API_CODE_SUCCESS && res.data ? record(res.data) : null))
    .catch(() => null)
  drawingOrderDetailCache.set(purchaseOrderId, promise)
  const order = await promise
  drawingOrderDetailCache.set(purchaseOrderId, order)
  drawingOrderDetailVersion.value += 1
  return order
}

async function authoritativeTodoDetailForDrawing(detail = {}, owner = null) {
  if (!owner) return detail
  const order = await loadAuthoritativeDrawingOrder(owner)
  if (!order) return detail
  const matched = matchAuthoritativeTodoDetail(detail, purchaseOrderAuthoritativeDetails(order))
  return authoritativeTodoDrawingInfo(matched) ? { ...record(detail), ...record(matched) } : detail
}

function downloadTodoDetailDrawingFile(url) {
  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url,
      header: drawingAuthHeader(),
      success: resolve,
      fail: reject
    })
  })
}

function saveDownloadedDrawingInBrowser(filePath = '', fileName = '') {
  const documentRef = globalThis?.document
  if (!documentRef?.createElement || !documentRef?.body) return false
  const link = documentRef.createElement('a')
  link.href = filePath
  link.download = firstText(fileName, 'drawing-file')
  link.style.display = 'none'
  documentRef.body.appendChild(link)
  link.click()
  documentRef.body.removeChild(link)
  return true
}

async function confirmDrawingPreviewRetry(message = '') {
  if (typeof uni.showModal !== 'function') return false
  return new Promise((resolve) => {
    uni.showModal({
      title: '图纸预览失败',
      content: firstText(message, '请检查网络后重试。'),
      confirmText: '重试',
      cancelText: '关闭',
      success: (result) => resolve(Boolean(result?.confirm)),
      fail: () => resolve(false)
    })
  })
}

async function previewTodoDetailDrawing(detail = {}, owner = null, options = {}) {
  const drawingDetail = await authoritativeTodoDetailForDrawing(detail, owner)
  const url = todoDetailDrawingUrl(drawingDetail, 'preview')
  if (!url) return toast.showToast('当前图纸缺少可预览地址')
  uni.showLoading({ title: '加载图纸', mask: true })
  try {
    const res = await fetchDrawingPreviewResource(url, { label: '图纸预览失败', transport: 'agent' })
    const resource = res
    const info = todoDetailDrawingInfo(drawingDetail) || {}
    const fileName = drawingFileNameFromDisposition(resource, info.fileName || todoDetailName(drawingDetail) || 'drawing-file')
    const contentType = drawingResourceMimeType(resource, resource.contentType || drawingDownloadResponseHeader(resource, 'content-type'))
    uni.hideLoading()
    console.info('[purchase-ai] drawing preview resource:', {
      url,
      resolvedUrl: resource.url,
      contentType,
      fileName,
      size: resource.buffer?.byteLength || resource.data?.byteLength || 0
    })
    if (isPdfDrawingResource(resource, [url, fileName, info.previewUrl, info.downloadUrl])) {
      const previewResource = await drawingResourcePreviewUrl(resource, contentType || 'application/pdf', fileName)
      const documentUrl = previewResource.imageUrl
      if (!documentUrl) throw new Error('PDF 图纸预览加载失败')
      drawingPreviewDialog.value?.open({
        mode: 'pdf',
        title: todoDetailName(drawingDetail) || info.fileName || '采购图纸',
        fileName,
        documentUrl,
        releaseUrl: previewResource.releaseUrl
      })
      return
    }
    if (
      isImageDrawingResource({ ...resource, contentType, url, fileName }) ||
      todoDetailDrawingIsImage(detail, url, res) ||
      todoDetailDrawingIsImage(drawingDetail, url, resource)
    ) {
      const previewResource = await drawingResourcePreviewUrl(resource, contentType || 'image/png', fileName)
      const previewUrl = previewResource.imageUrl
      if (!previewUrl) throw new Error('图纸图片预览失败')
      console.info('[purchase-ai] drawing image preview opened:', {
        previewUrl,
        releaseUrl: previewResource.releaseUrl,
        contentType,
        fileName
      })
      drawingPreviewDialog.value?.open({
        mode: 'image',
        title: todoDetailName(drawingDetail) || info.fileName || '采购图纸',
        fileName,
        imageUrl: previewUrl,
        releaseUrl: previewResource.releaseUrl
      })
      return
    }
    const dxfText = await drawingResourceText(resource)
    resource.text = dxfText
    if (await isDxfDrawingResource(resource, [url, fileName, info.previewUrl, info.downloadUrl])) {
      drawingPreviewDialog.value?.open({
        mode: 'dxf',
        title: todoDetailName(drawingDetail) || info.fileName || '采购图纸',
        fileName,
        dxfText
      })
      return
    }
    drawingPreviewDialog.value?.open({
      title: todoDetailName(drawingDetail) || info.fileName || '采购图纸',
      fileName,
      notice: '移动端暂不支持该图纸格式，请在后台查看预览。'
    })
  } catch (error) {
    uni.hideLoading()
    const message = error?.message || '图纸预览失败'
    if (options.allowRetry !== false && await confirmDrawingPreviewRetry(message)) {
      return previewTodoDetailDrawing(detail, owner, { allowRetry: false })
    }
    toast.showErrorToast(message)
  }
}

async function downloadTodoDetailDrawing(detail = {}, owner = null) {
  const drawingDetail = await authoritativeTodoDetailForDrawing(detail, owner)
  const url = todoDetailDrawingUrl(drawingDetail, 'download')
  if (!url) return toast.showToast('当前图纸缺少可下载地址')
  uni.showLoading({ title: '下载图纸', mask: true })
  try {
    const res = await downloadTodoDetailDrawingFile(url)
    if (Number(res.statusCode || 0) !== API_CODE_SUCCESS) throw new Error(`图纸下载失败 (${res.statusCode || '-'})`)
    const filePath = res.tempFilePath || res.filePath
    if (!filePath) throw new Error('图纸下载失败')
    uni.hideLoading()
    const fileName = drawingDownloadResponseFileName(res, todoDetailDrawingInfo(drawingDetail)?.fileName)
    if (saveDownloadedDrawingInBrowser(filePath, fileName)) {
      toast.showSuccessToast('图纸已开始下载')
      return
    }
    await handleDownloadedTodoDrawingFile(drawingDetail, url, res, filePath, fileName)
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸下载失败')
  }
}

function todoDetailSplitBasis(detail = {}, group = {}) {
  const raw = firstText(detail.splitTypeLabel, detail.split_type_label, detail.materialTypeLabel, detail.material_type_label, group.ruleLabel, group.categoryName, group.groupName)
  const normalized = raw.toLowerCase()
  if (normalized === 'hardware_standard') return '五金标准件'
  if (normalized === 'steel' || normalized === 'steel_material') return '钢料'
  return displayValue(raw, '拆单依据待确认')
}

function todoDetailReceiveSite(detail = {}, group = {}) {
  return displayValue(firstText(detail.receiveSiteName, detail.receive_site_name, group.receiveSiteName, group.receive_site_name), '收货点未选择')
}

function todoDetailExpanded(todo = {}) {
  return expandedTodoDetails.value[todoKey(todo)] === true
}

function purchaseQuoteDetailKey(todo = {}) {
  const records = workbenchSourceRecords(todo)
  const explicitKey = firstRecordText(records, ['itemKey', 'item_key', 'requestKey', 'request_key'])
  if (explicitKey) return explicitKey
  const groupId = todoGroupId(todo)
  if (groupId) return `group:${groupId}`
  const purchaseOrderId = todoPurchaseOrderId(todo)
  if (purchaseOrderId) return /^(?:order|group|request):/i.test(purchaseOrderId) ? purchaseOrderId : `order:${purchaseOrderId}`
  const requestId = todoRequestId(todo)
  if (requestId) return `request:${requestId}`
  const fallback = todoKey(todo)
  return fallback ? `todo:${fallback}` : ''
}

function purchaseQuoteDetailSnapshot(todo = {}) {
  void purchaseQuoteDetailVersion.value
  const key = purchaseQuoteDetailKey(todo)
  return key ? purchaseQuoteDetailCache.get(key) || null : null
}

function purchaseQuoteStatusCandidates(todo = {}) {
  const detail = purchaseQuoteDetailSnapshot(todo)
  return detail ? todoQuoteCandidates(mergePurchaseQuoteDetailSnapshot(todo, detail)) : todoQuoteCandidates(todo)
}

function purchaseQuoteDetailIsLoading(todo = {}) {
  void purchaseQuoteDetailVersion.value
  return Boolean(purchaseQuoteDetailLoading.value[purchaseQuoteDetailKey(todo)])
}

function purchaseQuoteDetailError(todo = {}) {
  void purchaseQuoteDetailVersion.value
  return firstText(purchaseQuoteDetailErrors.value[purchaseQuoteDetailKey(todo)])
}

function loadExpandedPurchaseQuoteDetails(rows = []) {
  const visit = (row = {}) => {
    if (isQuoteWorkbenchRow(row) && todoDetailExpanded(row)) void loadPurchaseQuoteDetail(row)
    workbenchPurchaseOrderRows(row).forEach(visit)
  }
  normalizeList(rows).forEach(visit)
}

async function loadPurchaseQuoteDetail(todo = {}, options = {}) {
  if (!isQuoteWorkbenchRow(todo) && normalPurchaseOrderStatusKey(todo) !== 'quote') return null
  const key = purchaseQuoteDetailKey(todo)
  if (!key || /^todo:/i.test(key)) return null
  if (!options.force && purchaseQuoteDetailCache.has(key)) return purchaseQuoteDetailCache.get(key)
  if (purchaseQuoteDetailRequests.has(key)) return purchaseQuoteDetailRequests.get(key)
  purchaseQuoteDetailLoading.value = { ...purchaseQuoteDetailLoading.value, [key]: true }
  purchaseQuoteDetailErrors.value = { ...purchaseQuoteDetailErrors.value, [key]: '' }
  const request = purchaseAiWorkbenchApi.getPurchaseOrder(key, { includeAuthoritative: false })
    .then((res) => {
      if (res.code !== API_CODE_SUCCESS || !res.data) throw new Error(res.message || '供应商报价详情读取失败')
      purchaseQuoteDetailCache.set(key, record(res.data))
      purchaseQuoteDetailVersion.value += 1
      return purchaseQuoteDetailCache.get(key)
    })
    .catch((error) => {
      purchaseQuoteDetailErrors.value = {
        ...purchaseQuoteDetailErrors.value,
        [key]: error?.message || '供应商报价详情读取失败'
      }
      return null
    })
    .finally(() => {
      const loading = { ...purchaseQuoteDetailLoading.value }
      delete loading[key]
      purchaseQuoteDetailLoading.value = loading
      purchaseQuoteDetailRequests.delete(key)
      purchaseQuoteDetailVersion.value += 1
    })
  purchaseQuoteDetailRequests.set(key, request)
  return request
}

function toggleTodoDetails(todo = {}) {
  const key = todoKey(todo)
  const expanded = !todoDetailExpanded(todo)
  expandedTodoDetails.value = {
    ...expandedTodoDetails.value,
    [key]: expanded
  }
  if (expanded && isPurchaseOrderWorkbenchRow(todo)) {
    void loadAuthoritativeDrawingOrder(todo)
  }
  if (expanded && isQuoteWorkbenchRow(todo)) {
    void loadPurchaseQuoteDetail(todo)
  }
}

function todoDetailGroupExpansionKey(todo = {}, group = {}, index = 0) {
  return `${todoKey(todo)}:${todoDetailGroupKey(group, index)}`
}

function todoDetailGroupExpanded(todo = {}, group = {}, index = 0) {
  return expandedTodoDetailGroups.value[todoDetailGroupExpansionKey(todo, group, index)] === true
}

function toggleTodoDetailGroup(todo = {}, group = {}, index = 0) {
  const key = todoDetailGroupExpansionKey(todo, group, index)
  expandedTodoDetailGroups.value = {
    ...expandedTodoDetailGroups.value,
    [key]: !todoDetailGroupExpanded(todo, group, index)
  }
}

function isPendingSplitTodo(todo = {}) {
  const source = record(todo)
  if (!Object.keys(source).length) return false
  const states = workbenchStateValues(todo).map((value) => firstText(value).toLowerCase())
  if (states.some((value) => ['split', 'pending_split', 'split_pending', 'pending_receive_site', 'split_grouped'].includes(value))) {
    return true
  }
  return workbenchRowTone(todo) === 'pending'
}

function normalizedWorkbenchStateValues(todo = {}) {
  return workbenchStateValues(todo).map((value) => firstText(value).toLowerCase())
}

function workbenchActionValues(todo = {}) {
  return workbenchSourceRecords(todo).flatMap((item) => (
    Array.isArray(item.actions)
      ? item.actions.map((value) => firstText(value).toLowerCase()).filter(Boolean)
      : []
  ))
}

function isQuoteWorkbenchRow(todo = {}) {
  if (isPurchaseOrderWorkbenchRow(todo)) return false
  const documentNo = workbenchExecutionDocumentNo(todo)
  const states = normalizedWorkbenchStateValues(todo)
  return /^PG\d+/i.test(documentNo) || states.some((value) => value.includes('quote') || value.includes('inquiry') || value.includes('报价') || value.includes('询价'))
}

function todoFormalQuoteSourceRecords(todo = {}) {
  const owner = record(todo.__owner)
  return uniqueRecordRows([
    ...workbenchSourceRecords(todo),
    ...(recordHasValues(owner) ? workbenchSourceRecords(owner) : [])
  ])
}

function todoFormalQuoteDispatches(todo = {}) {
  const dispatches = todoFormalQuoteSourceRecords(todo).flatMap((source) => {
    const payload = record(source.payload)
    return [
      ...normalizeList(source.dispatches),
      ...normalizeList(payload.dispatches)
    ]
  })
  return uniqueRecordRows(dispatches)
}

function todoHasQuotedCandidate(todo = {}) {
  return hasCompleteFormalQuoteCandidate(todoFormalQuoteDispatches(todo), workbenchDetailRows(todo))
}

function todoHasFormalQuoteEvidence(todo = {}) {
  return formalQuoteDispatches(todoFormalQuoteDispatches(todo)).length > 0
}

function todoQuoteReplySummaryCount(todo = {}) {
  const records = todoFormalQuoteSourceRecords(todo).flatMap((source) => {
    const payload = record(source.payload)
    const erpExecutionItem = record(source.erpExecutionItem || payload.erpExecutionItem)
    return [source, payload, erpExecutionItem]
  })
  return quoteReplySummaryCount(records)
}

function todoHasQuoteReplySummary(todo = {}) {
  return todoQuoteReplySummaryCount(todo) > 0
}

function todoInQuoteCompareStage(todo = {}) {
  const states = normalizedWorkbenchStateValues(todo)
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
      'quote_submitted_to_erp'
    ].includes(value) ||
    value.includes('待报价') ||
    value.includes('已报价') ||
    value.includes('询价') ||
    value.includes('报价')
  ))
}

function todoQuoteReadyForConfirmation(todo = {}) {
  const compareState = todoCompareButtonState(todo)
  return compareState.visible && compareState.enabled && !compareState.requiresDetail
}

function todoCompareButtonState(todo = {}) {
  if (!recordHasValues(record(todo))) {
    return { visible: false, enabled: false, label: '比价', title: '', requiresDetail: false }
  }
  return buildQuoteCompareButtonState({
    approvalPending: todoAwaitingPriceApproval(todo),
    approvalRequired: todoNeedsPriceApprovalSubmission(todo),
    groupId: todoGroupId(todo),
    hasCandidate: todoHasQuotedCandidate(todo),
    hasEvidence: todoHasFormalQuoteEvidence(todo),
    inCompareStage: todoInQuoteCompareStage(todo),
    replySummaryCount: todoQuoteReplySummaryCount(todo)
  })
}

function todoNeedsPriceApprovalSubmission(todo = {}) {
  const states = normalizedWorkbenchStateValues(todo)
  const actions = workbenchActionValues(todo)
  return states.includes('price_approval_required') ||
    states.includes('price_approval') ||
    states.includes('待提交价格审批') ||
    states.includes('价格待审批') ||
    states.includes('需提交价格审批') ||
    actions.includes('submit_price_approval')
}

function todoAwaitingPriceApproval(todo = {}) {
  const states = normalizedWorkbenchStateValues(todo)
  return states.some((value) => [
    'price_approval_pending',
    'pending_price_approval',
    'pending_order_approval',
    'request_approval_pending',
    'purchase_manager_approval_pending',
    'pending_buyer_approval',
    'waiting_approval',
    'waiting_internal_approval',
    'approval_pending',
    'pending_approval',
    '\u4ef7\u683c\u5ba1\u6279\u4e2d',
    '\u4ef7\u683c\u5f85\u5ba1\u6279',
    '\u5f85\u603b\u7ecf\u7406\u5ba1\u6279',
    '\u5f85\u8463\u4e8b\u957f\u5ba1\u6279',
    '\u5f85\u5ba1\u6279'
  ].includes(value))
}

function todoActions(todo = {}) {
  const actions = []
  if (!isAcceptanceQueueWorkbenchRow(todo)) {
    actions.push({ value: 'detail', label: isQuoteWorkbenchRow(todo) ? '报价详情' : '明细' })
  }
  if (isPurchaseOrderWorkbenchRow(todo)) {
    if (isPurchaseOrderFollowupRow(todo)) {
      actions.push({ value: 'followup', label: '跟单' })
      actions.push({ value: 'exception', label: '异常上报' })
    }
    return actions
  }
  if (isPendingSplitTodo(todo)) {
    if (todoRequestId(todo) || todoBuyerTaskId(todo)) {
      actions.push({
        value: 'split',
        label: todoClaimStatus(todo) === 'pending' ? '领取处理' : '拆单处理'
      })
    }
    return actions
  }
  if (todoRequestId(todo) && todoPublishGroups(todo).length) {
    actions.push({ value: 'publish_inquiry', label: '发布询价' })
  }
  if (quoteReminderPayload(todo)) {
    actions.push({ value: 'remind_quote', label: '提醒报价' })
  }
  const compareState = todoCompareButtonState(todo)
  if (!compareState.visible || !compareState.enabled) {
    return actions
  }
  if (compareState.label === '提交审批') {
    actions.push({ value: 'price_approval', label: '提交审批' })
  } else {
    actions.push({ value: 'submit_quotes', label: '截单比价并下单' })
  }
  return actions
}

function todoBuyerTaskId(todo = {}) {
  const { payload, order, orderPayload, erpPayload } = todoSource(todo)
  const nestedTask = [
    payload.buyerTask,
    payload.buyer_task,
    orderPayload.buyerTask,
    orderPayload.buyer_task,
    erpPayload.buyerTask,
    erpPayload.buyer_task,
    order.buyerTask,
    order.buyer_task
  ].map(record).find(recordHasValues) || {}
  return firstText(
    todo.taskId,
    todo.task_id,
    payload.taskId,
    payload.task_id,
    payload.buyerTaskId,
    payload.buyer_task_id,
    order.taskId,
    orderPayload.taskId,
    erpPayload.taskId,
    erpPayload.buyerTaskId,
    nestedTask.id,
    nestedTask.taskId,
    nestedTask.task_id
  )
}

function todoQuoteCandidateSources(todo = {}) {
  const { payload, order, orderPayload, quote, erpPayload } = todoSource(todo)
  const progressRecords = [
    ...workbenchSourceRecords(todo),
    ...workbenchSplitGroupRecords(todo)
  ]
  const progressCandidates = uniqueRecordRows(recordArrayByKeys(progressRecords, [
    'dispatches',
    'assignments',
    'candidateSuppliers',
    'candidate_suppliers',
    'suppliers',
    'supplierQueue',
    'supplier_queue',
    'supplierAssignments',
    'supplier_assignments'
  ]))
    .map((candidate) => {
      const reply = record(candidate.reply || candidate.quoteResult || candidate.quote_result)
      const candidatePayload = record(candidate.payload)
      return {
        ...candidatePayload,
        ...reply,
        ...candidate,
        supplierId: firstText(candidate.supplier_id, candidate.supplierId, candidate.partnerId, candidate.partner_id, candidatePayload.supplierId),
        supplierName: firstText(candidate.supplier_name, candidate.supplierName, candidate.partnerName, candidate.partner_name, candidatePayload.supplierName, reply.submittedBy),
        supplierCode: firstText(candidate.supplier_code, candidate.supplierCode, candidate.partnerCode, candidate.partner_code, candidatePayload.supplierCode),
        linePrices: normalizeList(reply.linePrices || reply.line_prices || candidate.linePrices || candidate.line_prices),
        totalPrice: firstText(reply.totalPrice, reply.total_price, reply.finalConfirmedPrice),
        deliveryDate: firstText(reply.deliveryDate, reply.delivery_date, candidatePayload.deliveryDate, candidate.deliveryDate, candidate.delivery_date),
        submittedAt: firstText(candidate.submittedAt, candidate.submitted_at, candidate.dispatchAt, candidate.dispatch_at, candidate.sentAt, candidate.sent_at),
        quotedAt: firstText(candidate.quotedAt, candidate.quoted_at, candidate.repliedAt, candidate.replied_at, reply.submittedAt, reply.submitted_at),
        deadlineAt: firstText(candidate.deadlineAt, candidate.deadline_at, candidate.replyDeadlineAt, candidate.reply_deadline_at, candidate.quoteExpiresAt, candidate.quote_expires_at),
        priorityIndex: firstText(candidate.priorityIndex, candidate.priority_index, candidate.rank, candidate.rankNo, candidate.rank_no),
        dispatchId: firstText(candidate.dispatchId, candidate.dispatch_id, candidate.erpDispatchId, candidate.erp_dispatch_id)
      }
    })
  return [
    ...normalizeList(payload.quoteResults || payload.quote_results || payload.supplierQuotes || payload.supplier_quotes || payload.quotes),
    ...normalizeList(order.quoteResults || order.quote_results || order.supplierQuotes || order.supplier_quotes || order.quotes),
    ...normalizeList(orderPayload.quoteResults || orderPayload.quote_results || orderPayload.supplierQuotes || orderPayload.supplier_quotes || orderPayload.quotes),
    ...normalizeList(erpPayload.quoteResults || erpPayload.quote_results || erpPayload.supplierQuotes || erpPayload.supplier_quotes || erpPayload.quotes),
    ...progressCandidates,
    ...(Object.keys(quote).length ? [quote] : [])
  ].map(record).filter((item) => Object.keys(item).length)
}

function quoteCandidateLines(candidate = {}) {
  const rows = [
    ...normalizeList(candidate.linePrices),
    ...normalizeList(candidate.line_prices),
    ...normalizeList(candidate.detailsWithQuotes),
    ...normalizeList(candidate.details_with_quotes),
    ...normalizeList(candidate.details)
  ].map(record).filter((item) => Object.keys(item).length)
  const byDetail = new Map()
  rows.forEach((item, index) => {
    const requestDetailId = firstText(item.requestDetailId, item.request_detail_id, item.detailId, item.detail_id, item.id)
    const materialKey = firstText(item.materialNo, item.material_no, item.specification, item.spec, `line:${index}`)
    const key = requestDetailId || materialKey
    const existing = byDetail.get(key)
    if (!existing) {
      byDetail.set(key, item)
      return
    }
    const itemHasPrice = Number(quoteLinePriceValue(item)) > 0
    const existingHasPrice = Number(quoteLinePriceValue(existing)) > 0
    byDetail.set(key, itemHasPrice && !existingHasPrice
      ? { ...existing, ...item }
      : { ...item, ...existing })
  })
  return Array.from(byDetail.values())
}

function quoteLinePriceValue(line = {}) {
  return quoteNumber(firstText(
    line.unitPrice,
    line.unit_price,
    line.quotedUnitPrice,
    line.quoted_unit_price,
    line.quotedPrice,
    line.quoted_price,
    line.price
  ))
}

function quoteNumber(value) {
  const text = firstText(value)
  if (!text) return null
  const number = Number(text)
  return Number.isFinite(number) ? number : null
}

function quoteCandidatePrice(candidate = {}) {
  const direct = quoteNumber(firstText(
    candidate.finalConfirmedPrice,
    candidate.final_confirmed_price,
    candidate.totalPrice,
    candidate.total_price,
    candidate.quoteAmount,
    candidate.quote_amount,
    candidate.amount
  ))
  if (direct !== null) return direct
  const total = quoteCandidateLines(candidate).reduce((sum, line) => {
    const price = quoteLinePriceValue(line)
    const quantity = quoteNumber(firstText(line.quantity, line.qty, line.purchaseQuantity, line.purchase_quantity))
    return price === null ? sum : sum + price * (quantity === null ? 1 : quantity)
  }, 0)
  return total || null
}

function quoteCandidateTaxInfo(candidate = {}) {
  const taxRateValue = quoteNumber(firstText(
    candidate.taxRate,
    candidate.tax_rate,
    candidate.vatRate,
    candidate.vat_rate
  ))
  const explicitTaxIncluded = candidate.taxIncluded ?? candidate.tax_included ?? candidate.isTaxIncluded ?? candidate.is_tax_included
  const taxIncluded = explicitTaxIncluded === undefined || explicitTaxIncluded === null
    ? taxRateValue === null || taxRateValue > 0
    : !['false', '0', 'no', '未税', '不含税'].includes(String(explicitTaxIncluded).trim().toLowerCase())
  const normalizedRate = taxRateValue === null ? (taxIncluded ? 13 : null) : (taxRateValue > 0 && taxRateValue < 1 ? taxRateValue * 100 : taxRateValue)
  return {
    taxIncluded,
    taxRate: normalizedRate,
    taxLabel: taxIncluded ? `含税${normalizedRate === null ? '' : ` ${formatTodoQuantity(normalizedRate)}%`}` : '未税'
  }
}

function todoQuoteCandidates(todo = {}) {
  const source = record(todo)
  if (!Object.keys(source).length) return []
  const seen = new Set()
  return todoQuoteCandidateSources(source).map((candidate, index) => {
    const supplierId = firstText(candidate.supplierId, candidate.supplier_id, candidate.partnerId, candidate.partner_id, candidate.vendorId, candidate.vendor_id)
    const supplierName = displayValue(firstText(candidate.supplierName, candidate.supplier_name, candidate.partnerName, candidate.partner_name, candidate.vendorName, candidate.vendor_name), '未命名供应商')
    const supplierCode = firstText(candidate.supplierCode, candidate.supplier_code, candidate.partnerCode, candidate.partner_code, candidate.vendorCode, candidate.vendor_code)
    const price = quoteCandidatePrice(candidate)
    const deliveryDate = firstText(candidate.deliveryDate, candidate.delivery_date, candidate.promisedDeliveryDate, candidate.promised_delivery_date, candidate.quoteDeliveryDate, candidate.quote_delivery_date)
    const lines = quoteCandidateLines(candidate)
    const status = firstText(candidate.status, candidate.statusCode, candidate.status_code).toLowerCase()
    const quotedAt = firstText(candidate.quotedAt, candidate.quoted_at, candidate.repliedAt, candidate.replied_at, candidate.replyAt, candidate.reply_at)
    const submittedAt = firstText(candidate.submittedAt, candidate.submitted_at, candidate.dispatchAt, candidate.dispatch_at, candidate.sentAt, candidate.sent_at)
    const deadlineAt = firstText(candidate.deadlineAt, candidate.deadline_at, candidate.replyDeadlineAt, candidate.reply_deadline_at, candidate.quoteExpiresAt, candidate.quote_expires_at)
    const taxInfo = quoteCandidateTaxInfo(candidate)
    const remark = firstText(candidate.remark, candidate.note, candidate.memo, candidate.quoteRemark, candidate.quote_remark)
    const hasQuotedState = ['quote_replied', 'quote_submitted', 'quoted', 'submitted_to_erp', 'quote_submitted_to_erp'].includes(status)
    const hasLinePrice = lines.some((line) => Number(quoteLinePriceValue(line) || 0) > 0)
    const hasQuote = hasQuotedState || Number(price || 0) > 0 || hasLinePrice || Boolean(quotedAt)
    const inquiryDispatched = Boolean(
      firstText(candidate.dispatchId, candidate.dispatch_id, candidate.erpDispatchId, candidate.erp_dispatch_id, submittedAt) ||
      ['published', 'quote_pending', 'quote_collecting', 'pending_quote', 'inquiry_sent'].includes(status)
    )
    const key = firstText(supplierId, supplierCode, supplierName, candidate.id, candidate.orderSupplierId, candidate.order_supplier_id, `supplier:${index}`)
    if (seen.has(key)) return null
    seen.add(key)
    const statusLabel = hasQuote
      ? '已报价'
      : inquiryDispatched
        ? '已询价'
        : displayValue(firstText(candidate.statusLabel, candidate.status_label), '待报价')
    const priorityIndex = Number(firstText(candidate.priorityIndex, candidate.priority_index, candidate.rank, candidate.rankNo, candidate.rank_no))
    return {
      ...candidate,
      key,
      supplierId,
      supplierCode,
      supplierName,
      price,
      priceLabel: price === null ? '0' : `¥${price.toFixed(2)}`,
      quotedAt,
      submittedAt,
      remark,
      ...taxInfo,
      statusLabel,
      statusTone: hasQuote ? 'quoted' : inquiryDispatched ? 'inquired' : 'pending',
      priorityIndex: Number.isFinite(priorityIndex) && priorityIndex > 0 ? priorityIndex : index + 1,
      replyLabel: hasQuote
        ? (quotedAt ? `报价 ${formatQuoteDateTime(quotedAt)}` : '正式报价已返回')
        : (submittedAt ? `询价 ${formatQuoteDateTime(submittedAt)}` : '等待供应商报价'),
      deadlineAt,
      deadlineLabel: deadlineAt ? formatQuoteDateTime(deadlineAt) : '-',
      deliveryDate,
      deliveryLabel: deliveryDate ? `交期：${deliveryDate}` : '交期待确认',
      lines,
      displayLines: lines.length ? quoteDisplayLines(source, { ...candidate, lines }) : [],
      detailCount: lines.length,
      hasQuote
    }
  }).filter(Boolean)
}

function acceptanceQueueStatus(candidate = {}) {
  const rawStatus = firstText(
    candidate.acceptanceStatus,
    candidate.acceptance_status,
    candidate.orderAcceptanceStatus,
    candidate.order_acceptance_status,
    candidate.acceptStatus,
    candidate.accept_status,
    candidate.status,
    candidate.statusCode,
    candidate.status_code
  ).toLowerCase()
  const rawLabel = firstText(
    candidate.acceptanceStatusLabel,
    candidate.acceptance_status_label,
    candidate.orderAcceptanceStatusLabel,
    candidate.order_acceptance_status_label,
    candidate.acceptStatusLabel,
    candidate.accept_status_label,
    candidate.statusLabel,
    candidate.status_label
  )
  const labelText = rawLabel.toLowerCase()
  const acceptedStatuses = ['accepted', 'order_accepted', 'supplier_order_accepted', 'confirmed', 'supplier_confirmed']
  const rejectedStatuses = ['rejected', 'order_rejected', 'supplier_rejected', 'refused', 'declined']
  const timeoutStatuses = ['timeout', 'timed_out', 'expired', 'accept_timeout', 'acceptance_timeout']
  const pendingStatuses = [
    'published',
    'quote_replied',
    'quote_submitted',
    'quoted',
    'submitted_to_erp',
    'quote_submitted_to_erp',
    'awaiting_supplier_acceptance',
    'supplier_acceptance_published',
    'accept_pending',
    'pending_acceptance',
    'pending_supplier_acceptance',
    'awaiting_acceptance',
    'waiting_supplier_acceptance',
    'order_pending_acceptance'
  ]

  if (acceptedStatuses.includes(rawStatus) || /已接单|接单成功|确认接单/.test(rawLabel) || rawLabel === '接单') {
    return { label: '已接单', tone: 'accepted' }
  }
  if (rejectedStatuses.includes(rawStatus) || /拒单|拒绝|已拒/.test(rawLabel)) {
    return { label: '已拒单', tone: 'rejected' }
  }
  if (timeoutStatuses.includes(rawStatus) || /超时|逾期/.test(rawLabel)) {
    return { label: '已超时', tone: 'timeout' }
  }
  if (pendingStatuses.includes(rawStatus) || /待接单|待确认|等待|询价|报价/.test(rawLabel) || /quote|inquiry/.test(labelText)) {
    return { label: '待接单', tone: 'pending' }
  }
  return { label: rawLabel || '待接单', tone: 'pending' }
}

function formatAcceptanceQueueAmount(value) {
  const text = firstText(value)
  if (!text) return '-'
  const normalized = text.replace(/[,\s￥¥]/g, '')
  const number = Number(normalized)
  if (!Number.isFinite(number)) return text
  return number.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function acceptanceQueueAmountValue(candidate = {}) {
  const direct = firstText(
    candidate.acceptanceAmount,
    candidate.acceptance_amount,
    candidate.orderAmount,
    candidate.order_amount,
    candidate.totalAmount,
    candidate.total_amount,
    candidate.totalPrice,
    candidate.total_price,
    candidate.quoteAmount,
    candidate.quote_amount,
    candidate.amount,
    candidate.price
  )
  if (direct) return direct
  const price = quoteCandidatePrice(candidate)
  return price === null ? '' : price
}

function acceptanceQueueTimeLabel(candidate = {}, tone = 'pending') {
  const acceptedAt = firstText(candidate.acceptedAt, candidate.accepted_at, candidate.confirmedAt, candidate.confirmed_at)
  const rejectedAt = firstText(candidate.rejectedAt, candidate.rejected_at, candidate.refusedAt, candidate.refused_at)
  const quotedAt = firstText(candidate.quotedAt, candidate.quoted_at, candidate.repliedAt, candidate.replied_at, candidate.replyAt, candidate.reply_at)
  const submittedAt = firstText(candidate.submittedAt, candidate.submitted_at, candidate.dispatchAt, candidate.dispatch_at, candidate.sentAt, candidate.sent_at)
  if (tone === 'accepted') return acceptedAt ? `接单 ${formatQuoteDateTime(acceptedAt)}` : '供应商已接单'
  if (tone === 'rejected') return rejectedAt ? `拒单 ${formatQuoteDateTime(rejectedAt)}` : '供应商已拒单'
  if (quotedAt) return `报价 ${formatQuoteDateTime(quotedAt)}`
  if (submittedAt) return `派单 ${formatQuoteDateTime(submittedAt)}`
  return '等待供应商接单'
}

function acceptanceQueueDeliveryLabel(candidate = {}) {
  const deliveryDate = firstText(
    candidate.deliveryDate,
    candidate.delivery_date,
    candidate.promisedDeliveryDate,
    candidate.promised_delivery_date,
    candidate.planDeliveryDate,
    candidate.plan_delivery_date,
    candidate.requiredDeliveryDate,
    candidate.required_delivery_date
  )
  const deadlineAt = firstText(candidate.deadlineAt, candidate.deadline_at, candidate.replyDeadlineAt, candidate.reply_deadline_at)
  return deliveryDate ? formatQuoteDateTime(deliveryDate) : (deadlineAt ? formatQuoteDateTime(deadlineAt) : '-')
}

function todoAcceptanceQueueFallbackSources(todo = {}) {
  const records = workbenchSourceRecords(todo)
  const supplierName = firstRecordText(records, ['supplierName', 'supplier_name', 'partnerName', 'partner_name', 'vendorName', 'vendor_name'])
  const supplierId = firstRecordText(records, ['supplierId', 'supplier_id', 'partnerId', 'partner_id', 'vendorId', 'vendor_id'])
  const supplierCode = firstRecordText(records, ['supplierCode', 'supplier_code', 'partnerCode', 'partner_code', 'vendorCode', 'vendor_code'])
  if (!supplierName && !supplierId && !supplierCode) return []
  return [{
    supplierName,
    supplierId,
    supplierCode,
    status: firstRecordText(records, ['acceptanceStatus', 'acceptance_status', 'status', 'statusCode', 'status_code']),
    statusLabel: firstRecordText(records, ['acceptanceStatusLabel', 'acceptance_status_label', 'statusLabel', 'status_label']),
    quotedAt: firstRecordText(records, ['quotedAt', 'quoted_at', 'repliedAt', 'replied_at']),
    submittedAt: firstRecordText(records, ['submittedAt', 'submitted_at', 'dispatchAt', 'dispatch_at', 'sentAt', 'sent_at']),
    deliveryDate: firstRecordText(records, ['deliveryDate', 'delivery_date', 'promisedDeliveryDate', 'promised_delivery_date', 'planDeliveryDate', 'plan_delivery_date']),
    totalAmount: firstRecordText(records, ['totalAmount', 'total_amount', 'orderAmount', 'order_amount', 'totalPrice', 'total_price', 'amount'])
  }]
}

function todoAcceptanceQueueCandidates(todo = {}) {
  const source = record(todo)
  if (!Object.keys(source).length) return []
  const authoritativeOrder = cachedAuthoritativePurchaseOrder(source)
  const rows = [
    ...(authoritativeOrder ? todoQuoteCandidateSources(authoritativeOrder) : []),
    ...todoQuoteCandidateSources(source)
  ]
  const queueRows = rows.length ? rows : todoAcceptanceQueueFallbackSources(source)
  const seen = new Set()
  return queueRows.map((candidate, index) => {
    const supplierId = firstText(candidate.supplierId, candidate.supplier_id, candidate.partnerId, candidate.partner_id, candidate.vendorId, candidate.vendor_id)
    const supplierName = displayValue(firstText(candidate.supplierName, candidate.supplier_name, candidate.partnerName, candidate.partner_name, candidate.vendorName, candidate.vendor_name), '未命名供应商')
    const supplierCode = firstText(candidate.supplierCode, candidate.supplier_code, candidate.partnerCode, candidate.partner_code, candidate.vendorCode, candidate.vendor_code)
    const key = firstText(supplierId, supplierCode, supplierName, candidate.dispatchId, candidate.dispatch_id, candidate.id, `acceptance:${index}`)
    if (seen.has(key)) return null
    seen.add(key)
    const status = acceptanceQueueStatus(candidate)
    const priorityIndex = Number(firstText(candidate.priorityIndex, candidate.priority_index, candidate.rank, candidate.rankNo, candidate.rank_no))
    return {
      ...candidate,
      key,
      supplierId,
      supplierCode,
      supplierName,
      supplierMeta: supplierCode || supplierId || '-',
      priorityIndex: Number.isFinite(priorityIndex) && priorityIndex > 0 ? priorityIndex : index + 1,
      statusLabel: status.label,
      statusTone: status.tone,
      amountLabel: formatAcceptanceQueueAmount(acceptanceQueueAmountValue(candidate)),
      timeLabel: acceptanceQueueTimeLabel(candidate, status.tone),
      deliveryLabel: acceptanceQueueDeliveryLabel(candidate),
      accepted: status.tone === 'accepted'
    }
  }).filter(Boolean).sort((left, right) => left.priorityIndex - right.priorityIndex)
}

function todoAcceptanceQueueProgress(todo = {}) {
  const candidates = todoAcceptanceQueueCandidates(todo)
  const records = workbenchSourceRecords(todo)
  const explicitAccepted = firstNumber(records, ['acceptedCount', 'accepted_count', 'confirmedCount', 'confirmed_count', 'completedCount', 'completed_count'])
  const explicitTotal = firstPositiveNumber(records, ['supplierCount', 'supplier_count', 'candidateCount', 'candidate_count', 'assignmentCount', 'assignment_count'])
  const accepted = explicitAccepted !== null ? explicitAccepted : candidates.filter((candidate) => candidate.accepted).length
  const total = explicitTotal || candidates.length
  return `${formatTodoQuantity(accepted)}/${formatTodoQuantity(total)} 已接单`
}

function quoteCandidatesFromApprovalPreview(preview = {}) {
  const rows = normalizeList(preview?.rows)
  const supplierMap = new Map()
  const addSupplier = (source = {}) => {
    const item = record(source)
    const supplierId = firstText(item.supplierId, item.supplier_id)
    const supplierName = displayValue(firstText(item.supplierName, item.supplier_name, item.supplierShortName, item.supplier_short_name), '未命名供应商')
    const key = supplierId || supplierName
    if (!key) return
    supplierMap.set(key, { ...(supplierMap.get(key) || {}), ...item, supplierId, supplierName })
  }

  normalizeList(preview?.suppliers).forEach(addSupplier)
  rows.forEach((row) => normalizeList(row.supplierCandidates || row.supplier_candidates).forEach(addSupplier))

  return Array.from(supplierMap.values()).map((supplier, index) => {
    const supplierId = firstText(supplier.supplierId, supplier.supplier_id)
    const lines = rows.map((row) => {
      const quote = normalizeList(row.supplierCandidates || row.supplier_candidates).find((item) => (
        firstText(item.supplierId, item.supplier_id) === supplierId
      ))
      if (!quote) return null
      return {
        requestDetailId: firstText(row.requestDetailId, row.request_detail_id),
        materialName: firstText(row.materialName, row.material_name),
        specification: firstText(row.specification, row.materialNo, row.material_no),
        quantity: firstText(row.quantity, row.groupQuantity, row.group_quantity, 0),
        unitPrice: firstText(quote.unitPrice, quote.unit_price)
      }
    }).filter(Boolean)
    const calculatedTotal = lines.reduce((sum, line) => {
      const unitPrice = quoteNumber(line.unitPrice)
      const quantity = quoteNumber(line.quantity)
      return unitPrice === null ? sum : sum + unitPrice * (quantity === null ? 1 : quantity)
    }, 0)
    const totalPrice = quoteNumber(firstText(supplier.totalAmount, supplier.total_amount)) ?? (calculatedTotal || null)
    const taxIncluded = supplier.taxIncluded ?? supplier.tax_included ?? true
    const taxRate = quoteNumber(firstText(supplier.taxRate, supplier.tax_rate))
    return {
      ...supplier,
      key: supplierId || `supplier:${index}`,
      supplierId,
      supplierName: displayValue(supplier.supplierName, '未命名供应商'),
      totalPrice,
      price: totalPrice,
      priceLabel: totalPrice === null ? '-' : `¥${totalPrice.toFixed(2)}`,
      taxIncluded,
      taxRate,
      taxLabel: taxIncluded ? `含税${taxRate === null ? '' : ` ${formatTodoQuantity(taxRate)}%`}` : '未税',
      deliveryDate: firstText(supplier.deliveryDate, supplier.delivery_date),
      quotedAt: firstText(supplier.publishedAt, supplier.published_at),
      lines,
      linePrices: lines,
      hasQuote: true,
      statusLabel: '已报价',
      statusTone: 'quoted',
      detailCount: lines.length
    }
  })
}

function priceApprovalOrderDetails(order = {}) {
  const source = record(order)
  const payload = record(source.payload)
  const details = normalizeList(payload.details)
  return details.length ? details.map(record) : workbenchDetailRows(source)
}

function priceApprovalRequestDetailId(source = {}) {
  return firstText(
    source.requestDetailId,
    source.request_detail_id,
    source.detailId,
    source.detail_id
  ).toLowerCase()
}

function priceApprovalMaterialKeys(source = {}) {
  return [
    source.materialNo,
    source.material_no,
    source.specification,
    source.spec,
    source.partNo,
    source.part_no,
    source.itemCode,
    source.item_code
  ].map((value) => firstText(value).toUpperCase().replace(/\s+/g, '')).filter(Boolean)
}

function matchPriceApprovalOrderDetail(line = {}, details = []) {
  const requestDetailId = priceApprovalRequestDetailId(line)
  if (requestDetailId) {
    const matched = details.find((detail) => priceApprovalRequestDetailId(detail) === requestDetailId)
    if (matched) return matched
  }
  const materialKeys = priceApprovalMaterialKeys(line)
  if (!materialKeys.length) return null
  return details.find((detail) => {
    const detailKeys = priceApprovalMaterialKeys(detail)
    return materialKeys.some((key) => detailKeys.includes(key))
  }) || null
}

function mergePriceApprovalLineDrawing(line = {}, details = []) {
  const detail = matchPriceApprovalOrderDetail(line, details)
  return detail ? { ...record(detail), ...line } : line
}

function mergePriceApprovalLinesWithOrder(lines = [], order = {}) {
  const details = priceApprovalOrderDetails(order)
  return lines.map((line) => mergePriceApprovalLineDrawing(line, details))
}

function priceApprovalPreviewCanSubmit(preview = {}) {
  const source = record(preview)
  return source.canSubmitPriceApproval === true || source.can_submit_price_approval === true
}

function buildPriceApprovalFormLinesFromPreview(preview = {}, authoritativeOrder = {}) {
  const details = priceApprovalOrderDetails(authoritativeOrder)
  return normalizeList(preview?.rows).map((row) => {
    const lowestUnitPrice = quoteNumber(firstText(row.lowestUnitPrice, row.lowest_unit_price))
    const lowestSupplierId = firstText(row.lowestSupplierId, row.lowest_supplier_id)
    const lowestSupplierName = firstText(row.lowestSupplierName, row.lowest_supplier_name, '未确定')
    return mergePriceApprovalLineDrawing({
      requestDetailId: firstText(row.requestDetailId, row.request_detail_id),
      supplierId: lowestSupplierId,
      materialName: displayValue(firstText(row.materialName, row.material_name), '未命名物料'),
      materialNo: firstText(row.materialNo, row.material_no),
      specification: displayValue(firstText(row.specification, row.materialNo, row.material_no), '-'),
      quantity: formatTodoQuantity(firstText(row.quantity, row.groupQuantity, row.group_quantity, 0)),
      internalAccountingUnitPrice: formatTodoQuantity(firstText(row.internalAccountingUnitPrice, row.internal_accounting_unit_price)),
      quotedUnitPrice: lowestUnitPrice === null ? '-' : formatTodoQuantity(lowestUnitPrice),
      lowestSupplierName: lowestSupplierName || '未确定',
      unitPriceText: lowestUnitPrice === null ? '' : String(lowestUnitPrice)
    }, details)
  }).filter((line) => line.requestDetailId)
}

function priceApprovalLineQuotes(line = {}) {
  const detailId = String(line.requestDetailId || '')
  return priceApprovalQuotedCandidates.value.map((candidate) => {
    const source = candidate.lines.find((item) => String(item.requestDetailId || '') === detailId) || {}
    const unitPrice = quoteLinePriceValue(source)
    return {
      key: candidate.key,
      supplierName: candidate.supplierName,
      unitPriceLabel: unitPrice === null ? '未报价' : `¥${unitPrice.toFixed(2)}`,
      isLowest: unitPrice !== null && line.quotedUnitPrice !== '-' && Number(line.quotedUnitPrice) === unitPrice
    }
  })
}

function preferredQuoteCandidate(candidates = []) {
  return candidates.slice().sort((left, right) => {
    if (left.price === null && right.price === null) return 0
    if (left.price === null) return 1
    if (right.price === null) return -1
    return left.price - right.price
  })[0] || null
}

function formatQuoteDate(value) {
  const text = firstText(value)
  if (!text) return '-'
  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return text.replace('T', ' ').slice(0, 10).replace(/-/g, '/')
  const pad = (part) => String(part).padStart(2, '0')
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())}`
}

function quoteDisplayLines(todo = {}, candidate = {}) {
  const details = workbenchDetailRows(todo)
  const detailById = new Map(details.map((detail) => [firstText(detail.requestDetailId, detail.request_detail_id, detail.id), detail]))
  const lines = candidate.lines?.length ? candidate.lines : details
  return lines.map((line, index) => {
    const item = record(line)
    const requestDetailId = firstText(item.requestDetailId, item.request_detail_id, item.detailId, item.detail_id, item.id)
    const detail = detailById.get(requestDetailId) || details[index] || {}
    return {
      requestDetailId,
      materialName: displayValue(firstText(item.materialName, item.material_name, detail.materialName, detail.material_name), '未命名物料'),
      specification: displayValue(firstText(item.specification, item.spec, detail.specification, detail.spec, item.materialNo, detail.materialNo), '-'),
      quantity: formatTodoQuantity(firstText(item.quantity, item.qty, detail.quantity, detail.qty, 0)),
      unitPrice: formatTodoQuantity(firstText(item.unitPrice, item.unit_price, item.quotedUnitPrice, item.quoted_unit_price, item.quotedPrice, item.quoted_price, item.price, 0)),
      drawingDetail: { ...detail, ...item }
    }
  })
}

function buildPriceApprovalFormLines(todo = {}, candidate = {}) {
  const candidateLines = quoteDisplayLines(todo, candidate)
  return candidateLines.map((line, index) => {
    const source = record(candidate.lines?.[index])
    const quotedUnitPrice = firstText(source.unitPrice, source.unit_price, source.quotedUnitPrice, source.quoted_unit_price, source.quotedPrice, source.quoted_price, source.lowestUnitPrice, source.lowest_unit_price, line.unitPrice)
    return {
      requestDetailId: firstText(line.requestDetailId, source.requestDetailId, source.request_detail_id),
      supplierId: firstText(source.supplierId, source.supplier_id, candidate.supplierId),
      materialName: line.materialName,
      specification: line.specification,
      quantity: line.quantity,
      quotedUnitPrice: formatTodoQuantity(quotedUnitPrice),
      lowestSupplierName: firstText(source.lowestSupplierName, source.lowest_supplier_name, candidate.supplierName, '-'),
      unitPriceText: quotedUnitPrice ? String(quotedUnitPrice) : ''
    }
  }).filter((line) => line.requestDetailId)
}

function buildLowestPriceApprovalFormLines(todo = {}, candidates = []) {
  const lowestByDetail = new Map()
  candidates.filter((candidate) => candidate.hasQuote).forEach((candidate) => {
    const displayLines = quoteDisplayLines(todo, candidate)
    displayLines.forEach((line, index) => {
      const source = record(candidate.lines?.[index])
      const requestDetailId = firstText(line.requestDetailId, source.requestDetailId, source.request_detail_id)
      const unitPrice = quoteLinePriceValue(source) ?? quoteNumber(line.unitPrice)
      if (!requestDetailId || unitPrice === null || unitPrice <= 0) return
      const existing = lowestByDetail.get(String(requestDetailId))
      if (existing && Number(existing.quotedUnitPrice) <= unitPrice) return
      lowestByDetail.set(String(requestDetailId), {
        requestDetailId,
        supplierId: firstText(source.supplierId, source.supplier_id, candidate.supplierId),
        materialName: line.materialName,
        specification: line.specification,
        quantity: line.quantity,
        quotedUnitPrice: formatTodoQuantity(unitPrice),
        lowestSupplierName: candidate.supplierName,
        unitPriceText: String(unitPrice)
      })
    })
  })
  return Array.from(lowestByDetail.values())
}

function todoActionKey(todo, action) {
  return `${action}:${todoKey(todo)}`
}

function isTodoActionBusy(todo, action) {
  return actionBusyKey.value === todoActionKey(todo, action)
}

function quoteReminderPayload(todo = {}) {
  return buildPurchaseQuoteReminder({
    groupId: todoGroupId(todo),
    candidates: purchaseQuoteStatusCandidates(todo),
    states: normalizedWorkbenchStateValues(todo)
  })
}

function normalizePublishGroup(group = {}, todo = null, groupIndex = 0) {
  const item = record(group)
  const details = todo ? todoGroupEffectiveDetails(item, todo, groupIndex) : todoGroupDetails(item)
  const receiveSiteId = item.receiveSiteId ?? item.receive_site_id ?? null
  const receiveSiteName = firstText(item.receiveSiteName, item.receive_site_name)
  const receiveSiteType = firstText(item.receiveSiteType, item.receive_site_type)
  const receiveAddressSnapshot = firstText(item.receiveAddressSnapshot, item.receive_address_snapshot, receiveSiteName)
  return {
    ...item,
    receiveSiteId,
    receiveSiteName,
    receiveSiteType,
    receiveAddressSnapshot,
    details: details.map((detail) => ({
      ...record(detail),
      receiveSiteId: receiveSiteId ?? detail.receiveSiteId ?? detail.receive_site_id ?? null,
      receiveSiteName: firstText(receiveSiteName, detail.receiveSiteName, detail.receive_site_name),
      receiveSiteType: firstText(receiveSiteType, detail.receiveSiteType, detail.receive_site_type),
      receiveAddressSnapshot: firstText(receiveAddressSnapshot, detail.receiveAddressSnapshot, detail.receive_address_snapshot)
    }))
  }
}

function todoPriceApprovalLines(todo = {}, selectedCandidate = null) {
  const { payload, orderPayload, quote } = todoSource(todo)
  const rows = [
    ...normalizeList(payload.lines),
    ...normalizeList(payload.linePrices),
    ...normalizeList(payload.line_prices),
    ...normalizeList(payload.details),
    ...normalizeList(payload.groupDetails),
    ...normalizeList(payload.group_details),
    ...normalizeList(orderPayload.lines),
    ...normalizeList(orderPayload.linePrices),
    ...normalizeList(orderPayload.details),
    ...normalizeList(quote.lines),
    ...normalizeList(quote.linePrices),
    ...normalizeList(quote.line_prices),
    ...normalizeList(selectedCandidate?.lines)
  ]
  const seen = new Set()
  return rows.map((line) => {
    const item = record(line)
    const requestDetailId = firstText(
      item.requestDetailId,
      item.request_detail_id,
      item.detailId,
      item.detail_id,
      item.id
    )
    const unitPrice = firstText(
      item.unitPrice,
      item.unit_price,
      item.finalConfirmedPrice,
      item.final_confirmed_price,
      item.quotedUnitPrice,
      item.quoted_unit_price,
      item.lowestUnitPrice,
      item.lowest_unit_price
    )
    const key = `${requestDetailId}:${unitPrice}`
    if (!requestDetailId || !unitPrice || seen.has(key)) return null
    seen.add(key)
    return cleanRecord({
      requestDetailId,
      unitPrice: numberValue(unitPrice)
    })
  }).filter(Boolean)
}

function buildPublishInquiryPayload(todo = {}, groups = todoPublishGroups(todo), extra = {}) {
  const { payload } = todoSource(todo)
  return cleanRecord({
    groups: groups.map((group, index) => normalizePublishGroup(group, todo, index)),
    quoteTtlHours: numberValue(payload.quoteTtlHours || payload.quote_ttl_hours),
    replyTimeoutMinutes: numberValue(payload.replyTimeoutMinutes || payload.reply_timeout_minutes),
    splitMode: extra.splitMode || undefined,
    expectedSplitModeVersion: extra.expectedSplitModeVersion ?? undefined,
    expectedAdjustmentId: extra.expectedAdjustmentId ?? undefined,
    receiveSiteId: extra.receiveSiteId ?? undefined,
    autoRoute: extra.autoRoute ?? undefined
  })
}

function buildPriceApprovalPayload(todo = {}) {
  return cleanRecord({
    groupId: priceApprovalSubmissionGroupId.value || priceApprovalGroupIdForSubmission(
      firstText(todoGroupId(todo), priceApprovalPreview.value?.groupId, priceApprovalPreview.value?.group_id)
    ) || undefined,
    approverId: numberValue(priceApprovalApproverId.value),
    remark: priceApprovalReason.value.trim() || `移动端${roleLabelText.value}工作台提交价格审批`
  })
}

async function handleTodoAction(todo, action) {
  if (action === 'detail') {
    if (todoSplitExpanded(todo)) closePublishInquiryPopup()
    toggleTodoDetails(todo)
    return
  }
  if (action === 'followup' || action === 'exception') {
    const key = todoActionKey(todo, action)
    actionBusyKey.value = key
    try {
      await openPurchaseWorkbenchAction(todo, action)
    } finally {
      actionBusyKey.value = ''
    }
    return
  }
  if (action === 'split') {
    await openPublishInquiryPopup(todo)
    return
  }
  if (action === 'publish_inquiry') {
    await openPublishInquiryPopup(todo)
    return
  }
  if (action === 'submit_quotes') {
    openPriceApprovalPopup(todo)
    return
  }
  if (action === 'price_approval') {
    openPriceApprovalPopup(todo)
    return
  }
  const key = todoActionKey(todo, action)
  actionBusyKey.value = key
  try {
    let res
    if (action === 'remind_quote') {
      const payload = quoteReminderPayload(todo)
      if (!payload) throw new Error('当前没有需要提醒报价的供应商，请刷新查看最新状态。')
      res = await purchaseAiWorkbenchApi.remindQuote(payload)
    }
    if (action === 'remind_quote') {
      const reminderError = quoteReminderResponseError(res)
      if (reminderError) throw new Error(reminderError)
    } else if (!res || res.code !== API_CODE_SUCCESS) {
      throw new Error(res?.message || '采购操作失败')
    }
    toast.showSuccessToast(actionSuccessText(action))
    await loadTodoPage()
  } catch (error) {
    toast.showErrorToast(error?.message || '采购操作失败')
  } finally {
    actionBusyKey.value = ''
  }
}

function actionSuccessText(action) {
  if (action === 'split') return '拆单已提交'
  if (action === 'publish_inquiry') return '询价已发布'
  if (action === 'remind_quote') return '已提醒报价'
  if (action === 'submit_quotes') return '截单比价已提交'
  return '操作已提交'
}

function todoSplitExpanded(todo = {}) {
  return Boolean(publishInquiryTarget.value && todoKey(publishInquiryTarget.value) === todoKey(todo))
}

function priceApprovalApproverKey(item = {}) {
  return String(firstText(item.userId, item.user_id, item.id))
}

function selectPriceApprovalApprover(event = {}) {
  const index = Number(event.detail?.value)
  const selected = priceApprovalApprovers.value[index]
  priceApprovalApproverId.value = selected ? priceApprovalApproverKey(selected) : ''
}

async function loadPriceApprovalApprovers() {
  priceApprovalApproversLoading.value = true
  priceApprovalApproversError.value = ''
  try {
    const res = await purchaseAiWorkbenchApi.listPriceApprovalApprovers()
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '价格审批人加载失败')
    const data = res.data
    const rows = Array.isArray(data)
      ? data
      : normalizeList(data?.rows || data?.items || data?.list || data?.data)
    priceApprovalApprovers.value = rows.map(record).filter((item) => priceApprovalApproverKey(item))
    if (priceApprovalApproverId.value && !priceApprovalApprovers.value.some((item) => priceApprovalApproverKey(item) === String(priceApprovalApproverId.value))) {
      priceApprovalApproverId.value = ''
    }
    if (!priceApprovalApprovers.value.length) {
      priceApprovalApproversError.value = '未加载到可用审批人，请联系管理员配置董事长审批角色。'
    }
  } catch (error) {
    priceApprovalApprovers.value = []
    priceApprovalApproversError.value = error?.message || '价格审批人加载失败'
  } finally {
    priceApprovalApproversLoading.value = false
  }
}

async function openPriceApprovalPopup(todo, requestedCandidate = null, owner = null) {
  const target = { ...record(owner), ...record(todo) }
  priceApprovalTarget.value = target
  priceApprovalOwner.value = owner || target
  priceApprovalPreview.value = null
  priceApprovalPreviewLoading.value = true
  priceApprovalPreviewError.value = ''
  priceApprovalOrder.value = null
  priceApprovalOrderError.value = ''
  priceApprovalReason.value = ''
  priceApprovalApproverId.value = ''
  priceApprovalApprovers.value = []
  priceApprovalApproversError.value = ''
  priceApprovalFormLines.value = []
  priceApprovalPopup.value?.open('bottom')
  let previewLoaded = false
  try {
    const groupId = firstText(todoGroupId(target), todoGroupId(owner || {}))
    let purchaseOrderId = priceApprovalExecutionItemKey(target, owner || {})
    const [previewRes, orderRes] = await Promise.all([
      groupId
        ? purchaseAiWorkbenchApi.getQuoteApprovalPreview(groupId)
        : Promise.resolve({ code: 500, message: '缺少拆单组 ID，无法读取 ERP 报价比价数据。' }),
      purchaseOrderId
        ? purchaseAiWorkbenchApi.getPurchaseOrder(purchaseOrderId)
        : Promise.resolve({ code: 500, message: '缺少采购单 ID，无法读取图纸明细。' })
    ])
    if (orderRes.code === API_CODE_SUCCESS && orderRes.data) {
      priceApprovalOrder.value = record(orderRes.data)
    } else {
      priceApprovalOrderError.value = orderRes.message || 'ERP 采购单图纸明细读取失败。'
    }
    if (groupId) {
      if (previewRes.code === API_CODE_SUCCESS && previewRes.data) {
        priceApprovalPreview.value = record(previewRes.data)
        const previewPurchaseOrderId = priceApprovalExecutionItemKey(target, owner || {}, priceApprovalPreview.value)
        if (!priceApprovalOrder.value && previewPurchaseOrderId) {
          purchaseOrderId = previewPurchaseOrderId
          const previewOrderRes = await purchaseAiWorkbenchApi.getPurchaseOrder(previewPurchaseOrderId)
          if (previewOrderRes.code === API_CODE_SUCCESS && previewOrderRes.data) {
            priceApprovalOrder.value = record(previewOrderRes.data)
            priceApprovalOrderError.value = ''
          } else {
            priceApprovalOrderError.value = previewOrderRes.message || 'ERP 采购单图纸明细读取失败。'
          }
        }
        const candidates = quoteCandidatesFromApprovalPreview(priceApprovalPreview.value)
        const preferred = requestedCandidate || preferredQuoteCandidate(candidates)
        priceApprovalSelectedQuoteKey.value = preferred?.key || ''
        priceApprovalFormLines.value = buildPriceApprovalFormLinesFromPreview(priceApprovalPreview.value, priceApprovalOrder.value)
        const approvers = normalizeList(priceApprovalPreview.value.approvers)
        if (approvers.length) {
          priceApprovalApprovers.value = approvers.map(record).filter((item) => priceApprovalApproverKey(item))
          priceApprovalApproversError.value = ''
        }
        previewLoaded = true
      } else {
        priceApprovalPreviewError.value = previewRes.message || 'ERP 最新报价读取失败，当前显示待办快照。'
      }
    } else {
      priceApprovalPreviewError.value = previewRes.message
    }
    if (!previewLoaded) {
      const candidates = purchaseQuoteStatusCandidates(target)
      const preferred = requestedCandidate || preferredQuoteCandidate(candidates)
      priceApprovalSelectedQuoteKey.value = preferred?.key || ''
      priceApprovalFormLines.value = buildLowestPriceApprovalFormLines(target, candidates)
      if (!priceApprovalFormLines.value.length) {
        priceApprovalFormLines.value = buildPriceApprovalFormLines(target, preferred || {})
      }
      priceApprovalFormLines.value = mergePriceApprovalLinesWithOrder(priceApprovalFormLines.value, priceApprovalOrder.value)
    }
    if (!priceApprovalApprovers.value.length || !previewLoaded) await loadPriceApprovalApprovers()
  } finally {
    priceApprovalPreviewLoading.value = false
  }
}

function closePriceApprovalPopup() {
  priceApprovalPopup.value?.close()
  priceApprovalOwner.value = null
}

function publishGroupKey(group = {}, index = 0) {
  return firstText(group.targetGroupKey, group.groupKey, group.erpGroupKey, group.erpSplitGroupKey, group.groupNo, `${index}`)
}

function publishGroupLabel(group = {}, index = 0) {
  return splitGroupDisplayName(group, index)
}

function formatQuoteDateTime(value) {
  const text = firstText(value)
  if (!text) return '-'
  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return text.replace('T', ' ').slice(0, 16).replace(/-/g, '/')
  const pad = (part) => String(part).padStart(2, '0')
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function publishGroupPriceStatus(group = {}) {
  return splitGroupPricePresentation(group)
}

function publishGroupDetailText(group = {}) {
  const details = normalizeList(group.details || group.groupDetails || group.group_details || group.splitDetails || group.split_details)
  return `${details.length} 条物料明细`
}

function receiveSiteLabel(group = {}) {
  return displayValue(firstText(group.receiveSiteName, group.receive_site_name, group.receiveAddressSnapshot, group.receive_address_snapshot), '请选择收货点')
}

function receiveSiteIndex(group = {}) {
  const selectedId = firstText(group.receiveSiteId, group.receive_site_id)
  const selectedName = firstText(group.receiveSiteName, group.receive_site_name)
  const index = receiveSiteOptions.value.findIndex((site) => firstText(site.receiveSiteId) === selectedId || site.receiveSiteName === selectedName)
  return index >= 0 ? index : 0
}

function publishGroupExpanded(group = {}, index = 0) {
  return expandedPublishGroups.value[publishGroupKey(group, index)] === true
}

function togglePublishGroup(group = {}, index = 0) {
  const key = publishGroupKey(group, index)
  expandedPublishGroups.value = {
    ...expandedPublishGroups.value,
    [key]: !publishGroupExpanded(group, index)
  }
}

function resetExpandedPublishGroups() {
  const first = publishInquiryGroups.value[0]
  expandedPublishGroups.value = first ? { [publishGroupKey(first, 0)]: true } : {}
}

function publishReceiveSiteSelected(group = {}, site = {}) {
  const selectedId = firstText(group.receiveSiteId, group.receive_site_id)
  const selectedName = firstText(group.receiveSiteName, group.receive_site_name)
  return (selectedId && selectedId === firstText(site.receiveSiteId)) || (selectedName && selectedName === site.receiveSiteName)
}

function publishReceiveSiteClass(group = {}, site = {}) {
  return publishReceiveSiteSelected(group, site) ? 'split-site-option active' : 'split-site-option'
}

function selectPublishReceiveSite(groupIndex, site = {}) {
  if (!publishInquiryCanProcess.value) return
  if (!publishInquiryGroups.value[groupIndex]) return
  const groups = publishInquiryGroups.value.map((group) => normalizePublishGroup(group))
  groups[groupIndex] = {
    ...groups[groupIndex],
    receiveSiteId: site.receiveSiteId,
    receiveSiteName: site.receiveSiteName,
    receiveSiteType: site.receiveSiteType,
    receiveAddressSnapshot: site.receiveAddressSnapshot
  }
  publishInquiryGroups.value = groups
}

function publishSiteTypeLabel(site = {}) {
  const type = firstText(site.receiveSiteType, site.siteType).toLowerCase()
  if (/factory|company|own|本厂/.test(type)) return '本厂'
  if (/outsource|entrust|external|委外/.test(type)) return '委外点'
  return firstText(site.receiveSiteTypeLabel, site.siteTypeLabel, site.typeLabel, '收货点')
}

function applyDefaultPublishReceiveSites() {
  if (!receiveSiteOptions.value.length || !publishInquiryGroups.value.length) return
  const defaultSite = receiveSiteOptions.value.find((site) => /qingdao|青岛|\bqd\b/i.test(firstText(site.receiveSiteName, site.receiveAddressSnapshot, site.siteCode))) ||
    receiveSiteOptions.value.find((site) => /factory|company|own|本厂/i.test(firstText(site.receiveSiteType, site.receiveSiteTypeLabel))) ||
    receiveSiteOptions.value[0]
  publishInquiryGroups.value = publishInquiryGroups.value.map((group) => {
    if (firstText(group.receiveSiteId, group.receive_site_id, group.receiveSiteName, group.receive_site_name)) return group
    return {
      ...group,
      receiveSiteId: defaultSite.receiveSiteId,
      receiveSiteName: defaultSite.receiveSiteName,
      receiveSiteType: defaultSite.receiveSiteType,
      receiveAddressSnapshot: defaultSite.receiveAddressSnapshot
    }
  })
}

function normalizeReceiveSite(site = {}) {
  const item = record(site)
  const name = displayValue(firstText(item.receiveSiteName, item.receive_site_name, item.name, item.siteName), '未命名收货点')
  const address = firstText(item.receiveAddressSnapshot, item.receive_address_snapshot, item.address)
  const normalized = {
    ...item,
    receiveSiteId: item.receiveSiteId ?? item.receive_site_id ?? item.id ?? null,
    receiveSiteName: name,
    receiveSiteType: firstText(item.receiveSiteType, item.receive_site_type, item.siteType, item.site_type),
    receiveSiteTypeLabel: firstText(item.receiveSiteTypeLabel, item.receive_site_type_label, item.siteTypeLabel, item.site_type_label),
    receiveAddressSnapshot: address,
    label: address ? `${name} · ${address}` : name
  }
  return {
    ...normalized,
    optionLabel: `${name} (${publishSiteTypeLabel(normalized)})`
  }
}

async function loadReceiveSites() {
  if (receiveSiteLoading.value) return
  receiveSiteLoading.value = true
  try {
    const res = await purchaseAiWorkbenchApi.listBuyerTaskReceiveSites()
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '读取收货点失败')
    const sites = normalizeList(res.data).map(normalizeReceiveSite).filter((site) => site.receiveSiteName)
    receiveSiteOptions.value = sites.length ? sites : defaultBuyerReceiveSites.map(normalizeReceiveSite)
  } catch (error) {
    receiveSiteOptions.value = defaultBuyerReceiveSites.map(normalizeReceiveSite)
    toast.showErrorToast(error?.message || '读取收货点失败')
  } finally {
    receiveSiteLoading.value = false
  }
}

async function openPublishInquiryPopup(todo) {
  if (todoSplitExpanded(todo)) {
    closePublishInquiryPopup()
    return
  }
  resetSteelSplitModeState()
  splitAdjustmentId.value = ''
  splitAdjustmentStatus.value = ''
  publishInquiryTarget.value = todo
  // The legacy three-level tree routes pending requests through this shared
  // split sheet. Populate the target before opening so the sheet renders the
  // request details and claim action on its first frame.
  publishInquiryPopup.value?.open?.()
  const key = todoKey(todo)
  expandedTodoDetails.value = { ...expandedTodoDetails.value, [key]: false }
  const directGroups = todoPublishGroups(todo)
  const sourceGroups = directGroups.length ? directGroups : workbenchSplitGroupRecords(todo)
  publishInquiryGroups.value = sourceGroups.map((group, index) => normalizePublishGroup(group, todo, index))
  resetExpandedPublishGroups()
  const canProcess = todoClaimStatus(todo) === 'not_required' || todoCanProcess(todo)
  // Web loads the read-only split detail for pending claims as well. The
  // mobile list is only a summary, so skipping this request leaves pending
  // tasks with 0 details and 0 groups even though ERP has both.
  const shouldLoadRemoteSplitDetail = Boolean(publishSplitDetailLookupValue(todo))
  publishInquiryRefreshing.value = shouldLoadRemoteSplitDetail
  try {
    if (canProcess) await loadReceiveSites()
    if (shouldLoadRemoteSplitDetail) {
      await syncPublishSplitDetailFromErp(todo, { preferRemote: true, force: true })
      resetExpandedPublishGroups()
    }
    await refreshSplitAdjustmentState(todoRequestId(todo))
    if (publishInquiryIsSteel.value && !steelSplitModePreviewLoading.value && !steelSplitModePreview.value?.groups?.length) {
      await loadSteelSplitModePreview(steelSplitMode.value)
    }
    if (canProcess) applyDefaultPublishReceiveSites()
  } catch (error) {
    toast.showErrorToast(error?.message || '同步拆单详情失败')
  } finally {
    publishInquiryRefreshing.value = false
  }
}

function closePublishInquiryPopup() {
  publishInquiryPopup.value?.close?.()
  splitAdjustmentTarget.value = null
  publishInquiryTarget.value = null
  publishInquiryGroups.value = []
  splitAdjustmentId.value = ''
  splitAdjustmentStatus.value = ''
  resetSteelSplitModeState()
  expandedPublishGroups.value = {}
}

function openSplitAdjustment(todo = {}) {
  if (!publishInquiryCanProcess.value) {
    toast.showErrorToast('请先领取采购申请，领取成功后再维护临时分组。')
    return
  }
  const requestId = todoRequestId(todo)
  if (!requestId) {
    toast.showErrorToast('缺少采购申请 ID，无法维护临时分组。')
    return
  }
  // Do not stack the full-screen adjustment editor on top of uni-popup.
  // Its transition mask can remain above nested native pickers and consume taps.
  publishInquiryPopup.value?.close?.()
  setTimeout(() => {
    splitAdjustmentTarget.value = {
      requestId,
      taskId: todoBuyerTaskId(todo),
      splitMode: publishInquiryIsSteel.value ? steelSplitMode.value : '',
      expectedSplitModeVersion: publishInquiryIsSteel.value ? splitDetailModeVersion(publishSplitDetail.value) : null
    }
  }, 320)
}

function closeSplitAdjustment() {
  splitAdjustmentTarget.value = null
  if (publishInquiryTarget.value) {
    setTimeout(() => publishInquiryPopup.value?.open?.(), 50)
  }
}

async function refreshSplitAdjustmentState(requestId) {
  if (!requestId) {
    splitAdjustmentId.value = ''
    splitAdjustmentStatus.value = ''
    return
  }
  try {
    const response = await purchaseAiWorkbenchApi.listSplitAdjustments(requestId)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message)
    const rows = normalizeList(response.data?.items || response.data?.rows || response.data)
    const latest = rows[0] || {}
    splitAdjustmentId.value = firstText(latest.adjustmentId, latest.adjustment_id, latest.id)
    splitAdjustmentStatus.value = firstText(latest.status, latest.state)
  } catch {
    splitAdjustmentId.value = ''
    splitAdjustmentStatus.value = ''
  }
}

async function handleSplitAdjustmentSaved(result = {}) {
  splitAdjustmentTarget.value = null
  const preview = record(result.preview || result)
  const resultData = record(result.result)
  const adjustmentId = firstText(
    preview.adjustmentId,
    preview.adjustment_id,
    resultData.adjustmentId,
    resultData.adjustment_id
  )
  if (adjustmentId) {
    splitAdjustmentId.value = adjustmentId
    splitAdjustmentStatus.value = firstText(resultData.status, resultData.state, 'previewed')
  }
  try {
    await refreshPublishSplitDetail()
    await refreshSplitAdjustmentState(todoRequestId(publishInquiryTarget.value))
  } finally {
    if (publishInquiryTarget.value) {
      setTimeout(() => publishInquiryPopup.value?.open?.(), 50)
    }
  }
}

function handleInlineSelectSite({ groupIndex, site } = {}) {
  selectPublishReceiveSite(Number(groupIndex), site)
}

function handleInlineToggleGroup({ group, groupIndex } = {}) {
  togglePublishGroup(group, Number(groupIndex))
}

function onPublishReceiveSiteChange(groupIndex, event) {
  const site = receiveSiteOptions.value[Number(event.detail.value)]
  if (!site) return
  selectPublishReceiveSite(groupIndex, site)
}

async function refreshPublishSplitDetail() {
  if (!publishInquiryCanProcess.value) {
    toast.showErrorToast('请先领取采购申请，领取成功后再刷新拆单分组。')
    return
  }
  const taskId = publishRefreshTaskId.value
  publishInquiryRefreshing.value = true
  try {
    let synced = false
    if (taskId) {
      const res = await purchaseAiWorkbenchApi.refreshSplitDetail(taskId)
      if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '刷新拆单分组失败')
      const refreshed = record(res.data)
      const groups = normalizeList(refreshed.groups || refreshed.splitGroups || refreshed.split_groups)
      if (groups.length) {
        publishInquiryGroups.value = groups.map((group, index) => normalizePublishGroup(group, publishInquiryTarget.value, index))
        synced = true
      }
    }
    await loadTodoPage()
    if (!synced) {
      const currentRequestId = todoRequestId(publishInquiryTarget.value)
      const currentRequestNo = todoRequestNo(publishInquiryTarget.value)
      const current = erpTodoRows.value.find((item) => {
        const itemRequestId = todoRequestId(item)
        const itemRequestNo = todoRequestNo(item)
        return Boolean(
          (currentRequestId && itemRequestId === currentRequestId) ||
          (currentRequestNo && itemRequestNo === currentRequestNo)
        )
      })
      if (current) {
        const directGroups = todoPublishGroups(current)
        const sourceGroups = directGroups.length ? directGroups : workbenchSplitGroupRecords(current)
        if (sourceGroups.length) {
          publishInquiryTarget.value = current
          publishInquiryGroups.value = sourceGroups.map((group, index) => normalizePublishGroup(group, current, index))
          synced = true
        }
      }
    }
    const erpSynced = await syncPublishSplitDetailFromErp(publishInquiryTarget.value, {
      preferRemote: true,
      force: true
    })
    synced = erpSynced || synced
    resetExpandedPublishGroups()
    applyDefaultPublishReceiveSites()
    if (publishInquiryIsSteel.value) {
      await loadSteelSplitModePreview(steelSplitMode.value)
    }
    await refreshSplitAdjustmentState(todoRequestId(publishInquiryTarget.value))
    toast.showSuccessToast(synced ? '拆单已刷新' : '未同步到新的拆单分组')
  } catch (error) {
    toast.showErrorToast(error?.message || '刷新拆单分组失败')
  } finally {
    publishInquiryRefreshing.value = false
  }
}

async function submitPublishInquiry() {
  const todo = publishInquiryTarget.value
  if (!publishInquiryCanProcess.value) {
    toast.showErrorToast('当前账号没有该采购申请的 ERP 处理权限。')
    return
  }
  const requestId = todoRequestId(todo)
  const taskId = todoBuyerTaskId(todo)
  const splitHandling = isPendingSplitTodo(todo)
  const readyAdjustmentId = savedAdjustmentReady.value ? splitAdjustmentId.value : ''
  if (!taskId && !requestId) {
    toast.showErrorToast(splitHandling ? '缺少采购任务或拆单申请 ID，无法处理拆单。' : '缺少拆单申请 ID，无法发布询价。')
    return
  }
  if (publishInquiryIsSteel.value && !readyAdjustmentId) {
    if (steelSplitModePreviewLoading.value) {
      toast.showErrorToast('正在读取 ERP 钢料处理预览，请稍后再提交。')
      return
    }
    if (!publishInquirySteelPreviewFeasible.value) {
      toast.showErrorToast('当前钢料处理方式 ERP 预览不可提交，请先处理阻塞原因。')
      return
    }
  }
  if (readyAdjustmentId) {
    // ERP 将按 expectedAdjustmentId 内保存的 after_snapshot 确认分组，不再提交当前页面分组。
  } else if (publishInquiryIsSteel.value && steelSplitMode.value === 'no_split') {
    if (!firstText(steelNoSplitReceiveSiteId.value)) {
      toast.showErrorToast('请先选择整单收货点。')
      return
    }
  } else {
    const missingSite = publishInquiryGroups.value.some((group) => todoGroupDetails(group).length > 0 && !firstText(group.receiveSiteId, group.receive_site_id, group.receiveSiteName, group.receive_site_name))
    if (missingSite) {
      toast.showErrorToast('请先为所有拆单分组选择收货点。')
      return
    }
  }
  publishInquirySubmitting.value = true
  try {
    const payload = buildPublishInquiryPayload(todo, readyAdjustmentId ? [] : publishInquiryGroups.value, publishInquiryIsSteel.value ? {
      splitMode: steelSplitMode.value,
      expectedSplitModeVersion: splitDetailModeVersion(publishSplitDetail.value),
      receiveSiteId: steelSplitMode.value === 'no_split' ? steelNoSplitReceiveSiteId.value : undefined,
      expectedAdjustmentId: readyAdjustmentId || undefined,
      autoRoute: true
    } : {
      expectedAdjustmentId: readyAdjustmentId || undefined,
      autoRoute: true
    })
    const res = taskId
      ? await purchaseAiWorkbenchApi.publishBuyerTaskInquiry(taskId, payload)
      : await purchaseAiWorkbenchApi.publishInquiry(requestId, payload)
    const failureMessage = splitHandling ? '拆单提交失败' : '发布询价失败'
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || failureMessage)
    closePublishInquiryPopup()
    toast.showSuccessToast(readyAdjustmentId ? '已确认执行保存分组' : splitHandling ? '拆单已提交' : '询价已发布')
    await loadTodoPage()
  } catch (error) {
    toast.showErrorToast(error?.message || (splitHandling ? '拆单提交失败' : '发布询价失败'))
  } finally {
    publishInquirySubmitting.value = false
  }
}

async function claimPublishInquiryRequest() {
  const todo = publishInquiryTarget.value
  if (!todo || !publishInquiryPendingClaim.value || !publishInquiryCanClaim.value) return
  const requestId = todoRequestId(todo)
  if (!requestId) {
    toast.showErrorToast('当前待办缺少 ERP 采购申请 ID，请刷新后重试。')
    return
  }
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: '领取采购申请',
      content: `确认领取采购申请 ${todoRequestNo(todo) || requestId}？领取后不可退回或改派。`,
      confirmText: '确认领取',
      cancelText: '取消',
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false)
    })
  })
  if (!confirmed) return
  publishInquiryClaiming.value = true
  try {
    const res = await purchaseAiWorkbenchApi.claimPurchaseRequest(requestId, todoClaimVersion(todo))
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '领取采购申请失败')
    const claimResult = record(res.data)
    publishInquiryTarget.value = {
      ...todo,
      claimStatus: firstText(claimResult.claimStatus, claimResult.claim_status, 'claimed'),
      claimVersion: numericValue(claimResult.claimVersion ?? claimResult.claim_version) ?? todoClaimVersion(todo),
      buyerId: claimResult.buyerId ?? claimResult.buyer_id,
      buyerName: firstText(claimResult.buyerName, claimResult.buyer_name),
      claimedAt: claimResult.claimedAt ?? claimResult.claimed_at,
      canClaim: false,
      canProcess: true
    }
    closePublishInquiryPopup()
    await loadTodoPage()
    toast.showSuccessToast(res.message || '领取成功')
  } catch (error) {
    toast.showErrorToast(error?.message || '领取采购申请失败，请刷新待办后重试。')
  } finally {
    publishInquiryClaiming.value = false
  }
}

async function submitPriceApprovalConfirm() {
  const todo = priceApprovalTarget.value
  const groupId = priceApprovalSubmissionGroupId.value
  const purchaseOrderId = priceApprovalPurchaseOrderIdForSubmission()
  if (!groupId) {
    toast.showErrorToast('缺少拆单组 ID，无法提交价格审批。')
    return
  }
  if (!purchaseOrderId) {
    toast.showErrorToast('缺少采购单 ID，无法提交价格审批。')
    return
  }
  if (!priceApprovalApproverId.value) {
    toast.showErrorToast('请选择价格审批人。')
    return
  }
  if (!priceApprovalOrder.value) {
    toast.showErrorToast(priceApprovalOrderError.value || 'ERP 采购单详情尚未加载完成，暂不能提交价格审批。')
    return
  }
  if (!priceApprovalPreview.value) {
    toast.showErrorToast(priceApprovalPreviewError.value || 'ERP 报价比价数据尚未加载完成，暂不能提交价格审批。')
    return
  }
  if (!priceApprovalPreviewCanSubmit(priceApprovalPreview.value)) {
    toast.showErrorToast(firstText(
      priceApprovalPreview.value.blockReason,
      priceApprovalPreview.value.block_reason,
      '当前 ERP 报价状态不允许提交价格审批。'
    ))
    return
  }
  if (!priceApprovalFormLines.value.length) {
    toast.showErrorToast('ERP 报价审批明细为空，暂不能提交价格审批。')
    return
  }
  priceApprovalSubmitting.value = true
  try {
    const payload = buildPriceApprovalPayload(todo)
    const res = await purchaseAiWorkbenchApi.submitPriceApproval(purchaseOrderId, payload)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '提交价格审批失败')
    closePriceApprovalPopup()
    toast.showSuccessToast('价格审批已提交')
    await loadTodoPage()
  } catch (error) {
    toast.showErrorToast(error?.message || '提交价格审批失败')
  } finally {
    priceApprovalSubmitting.value = false
  }
}

function numericIdFromItemKey(value, expectedKind = '') {
  const text = firstText(value)
  if (!text) return ''
  const parts = text.split(':')
  if (parts.length >= 2 && (!expectedKind || parts[0] === expectedKind) && /^\d+$/.test(parts[1])) {
    return parts[1]
  }
  return ''
}

function purchaseWorkbenchExecutionInput(row = {}, action = '') {
  const records = workbenchSourceRecords(row)
  const itemKey = firstRecordText(records, ['itemKey', 'item_key', 'key'])
  const requestId = firstRecordText(records, [
    'requestId',
    'request_id',
    'purchaseRequestId',
    'purchase_request_id',
    'externalRequestId',
    'external_request_id'
  ]) || numericIdFromItemKey(itemKey, 'request')
  const requestNo = firstRecordText(records, [
    'requestNo',
    'request_no',
    'purchaseRequestNo',
    'purchase_request_no',
    'businessNo',
    'business_no'
  ])
  const orderNo = firstRecordText(records, [
    'orderNo',
    'order_no',
    'externalOrderNo',
    'external_order_no',
    'purchaseOrderNo',
    'purchase_order_no',
    'externalOrderId',
    'external_order_id'
  ])
  return cleanRecord({
    requestId,
    requestNo,
    orderNo,
    action: firstText(action, firstRecordText(records, ['businessStage', 'business_stage', 'stage', 'status']))
  })
}

function purchaseWorkbenchActionSupplierName(row = {}) {
  return firstRecordText(workbenchSourceRecords(row), [
    'supplierName',
    'supplier_name',
    'partnerName',
    'partner_name'
  ])
}

function purchaseWorkbenchActionDeadline(row = {}) {
  return firstRecordText(workbenchSourceRecords(row), [
    'deliveryDate',
    'delivery_date',
    'deadlineDate',
    'deadline_date',
    'expectedDeliveryDate',
    'expected_delivery_date'
  ])
}

function purchaseWorkbenchLaunchPrompt(row = {}, action = '') {
  const orderNo = workbenchExecutionDocumentNo(row)
  const supplierName = purchaseWorkbenchActionSupplierName(row)
  const deadline = purchaseWorkbenchActionDeadline(row)
  const supplierText = supplierName ? `，供应商：${supplierName}` : ''
  const deadlineText = deadline ? `，交期：${deadline}` : ''
  if (action === 'followup') {
    return `跟单 ${orderNo}${supplierText}${deadlineText}。请向供应商确认能否按期交付，并反馈当前发货、入库和异常情况。`
  }
  if (action === 'exception') {
    return `异常上报 ${orderNo}${supplierText}${deadlineText}。请打开采购异常上报表单，并基于当前订单和供应商信息预填。`
  }
  return `${workbenchRowTitle(row)} ${workbenchRowStatus(row)}，请帮我处理下一步`
}

async function openPurchaseWorkbenchAction(row = {}, action = '') {
  const input = purchaseWorkbenchExecutionInput(row, action)
  const prompt = purchaseWorkbenchLaunchPrompt(row, action)
  if (input.requestId || input.requestNo || input.orderNo) {
    try {
      const res = await purchaseAiWorkbenchApi.ensurePurchaseExecutionSession(input)
      if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '打开采购执行会话失败')
      currentMode.value = 'chat'
      sessionId.value = firstText(res.data?.session_id, res.data?.id)
      applySession(res)
      inputText.value = prompt
      upsertLocalSession({
        sessionId: sessionId.value,
        title: res.data?.title || workbenchRowTitle(row),
        updatedAt: new Date().toISOString()
      })
      if (action) await sendMessage()
      return
    } catch (error) {
      toast.showErrorToast(error?.message || '打开采购执行会话失败')
      if (action) return
    }
  }
  currentMode.value = 'chat'
  inputText.value = prompt
}

async function openPurchaseWorkbenchRow(row = {}) {
  await openPurchaseWorkbenchAction(row)
}

function normalizeMessage(raw = {}) {
  const source = record(raw)
  const meta = record(source.metadata || source.state)
  return {
    role: firstText(source.role, source.type).includes('user') ? 'user' : firstText(source.role, source.type, 'assistant'),
    content: firstText(source.content, source.text, source.message),
    createdAt: firstText(source.createdAt, source.created_at, source.time, source.timestamp, new Date().toISOString()),
    widgets: normalizeList(source.widgets || source.uiWidgets || source.ui_widgets || meta.widgets).map((widget) => record(widget)),
    uiActions: normalizeList(source.uiActions || source.ui_actions || source.actions || meta.uiActions || meta.ui_actions)
      .map((action, index) => normalizeAiUiAction(action, index))
      .filter(Boolean),
    interaction: normalizeOutsourceInteraction(source.interaction || source.interaction_request || meta.interaction || meta.interaction_request)
  }
}

function normalizeAiUiAction(value, index = 0) {
  const source = record(value)
  if (!Object.keys(source).length) return null
  const payload = record(source.payload)
  const values = record(source.values || source.draftData || source.draft_data || payload.values || payload.draftData || payload.draft_data || source.routeQuery || source.route_query || payload.routeQuery || payload.route_query)
  return {
    ...source,
    id: firstText(source.id, source.key, `action-${index}`),
    title: firstText(source.title, source.label, source.name),
    label: firstText(source.label, source.title, source.name),
    description: firstText(source.description, source.desc, source.summary),
    actionType: firstText(source.actionType, source.action_type, source.type),
    prompt: firstText(source.prompt, source.question, source.content, payload.prompt, payload.question, payload.content),
    riskLevel: firstText(source.riskLevel, source.risk_level, 'low'),
    values,
    payload
  }
}

function normalizeOutsourceInteraction(value) {
  const source = record(value)
  if (!Object.keys(source).length) return null
  return {
    ...source,
    actionType: firstText(source.actionType, source.action_type, source.type),
    riskLevel: firstText(source.riskLevel, source.risk_level, 'medium'),
    submitLabel: firstText(source.submitLabel, source.submit_label),
    summaryItems: normalizeList(source.summaryItems || source.summary_items),
    previewRows: normalizeList(source.previewRows || source.preview_rows),
    tableColumns: normalizeList(source.tableColumns || source.table_columns),
    options: normalizeList(source.options),
    values: record(source.values || source.draftData || source.draft_data)
  }
}

function applySession(res) {
  const data = res?.data || {}
  const state = record(res?.state || data.state || data.session?.state)
  sessionState.value = state
  messages.value = normalizeList(
    state.messages || data.messages || data.message_list || data.conversation?.messages
  ).map(normalizeMessage)
  scrollToBottom()
}

function isSessionNotFoundError(response = {}) {
  return /SESSION_NOT_FOUND|会话不存在|会话已失效/i.test(firstText(response.message, response.detail, response.msg))
}

function approvalKey(row = {}) {
  return firstText(row.requestId, row.request_id, row.taskId, row.task_id, row.id, row.businessNo, JSON.stringify(row))
}

function approvalNo(row = {}) {
  return firstText(row.requestNo, row.request_no, row.businessNo, row.business_no, row.orderNo, row.order_no, row.title, '待审批单据')
}

function approvalTitle(row = {}) {
  return firstText(row.title, row.summary, row.description, row.businessType, '采购审批')
}

function approvalStatus(row = {}) {
  return firstText(row.statusLabel, row.status_label, row.status, row.nextActionLabel, '待审批')
}

function approvalBusinessType(row = {}) {
  return firstText(row.businessTypeLabel, row.business_type_label, row.businessType, row.processName, '采购审批')
}

function approvalMoldNo(row = {}) {
  return firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code)
}

function approvalAmount(row = {}) {
  const amount = firstText(row.amount, row.totalAmount, row.total_amount, row.price)
  return amount ? `金额 ${amount}` : ''
}

function applyApprovalResponse(response = {}) {
  const data = record(response.data)
  const payload = record(data.data)
  const state = record(response.state || data.state)
  const approval = record(
    data.approvalState ||
    data.approval_state ||
    payload.approvalState ||
    payload.approval_state ||
    state.approvalState ||
    state.approval_state
  )
  if (Object.keys(approval).length) approvalStateData.value = approval
  const detail = record(data.detail || data.detailWidget || payload.detail || payload.detailWidget)
  if (Object.keys(detail).length) approvalDetail.value = detail
}

function managerApprovalDetailEntries(detail = {}) {
  const labels = {
    requestNo: '申请单号', request_no: '申请单号', orderNo: '订单号', order_no: '订单号',
    moldNo: '模号', mold_no: '模号', supplierName: '供应商', supplier_name: '供应商',
    status: '状态', totalAmount: '总金额', total_amount: '总金额',
    expectedDate: '期望交期', expected_date: '期望交期'
  }
  return Object.entries(record(detail))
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

async function loadApprovalInbox() {
  if (!isPurchaseManager.value) return
  approvalLoading.value = true
  approvalError.value = ''
  try {
    const residentId = await ensureResidentSession()
    if (!residentId) throw new Error('采购主管会话未加载完成')
    const res = await purchaseManagerAiConversationApi.bootstrapApproval(residentId)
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
    const residentId = await ensureResidentSession()
    const res = await purchaseManagerAiConversationApi.openApprovalDetail(residentId, {
      requestId,
      instanceId: row.instanceId || row.instance_id,
      taskId: row.taskId || row.task_id,
      sourceMode: row.sourceMode || row.source_mode,
      businessType: row.businessType || row.business_type,
      processCode: row.processCode || row.process_code
    })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '读取审批详情失败')
    applyApprovalResponse(res)
    const data = record(res.data)
    const state = record(res.state || data.state)
    approvalDetail.value = record(state.detail || data.detail || record(data.data).detail || approvalDetail.value)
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
    const residentId = await ensureResidentSession()
    const res = await purchaseManagerAiConversationApi.submitApprovalAction(residentId, {
      action,
      requestId: firstText(row.requestId, row.request_id),
      taskId: firstText(row.taskId, row.task_id),
      sourceMode: firstText(row.sourceMode, row.source_mode),
      comment: approvalComment.value.trim() || undefined,
      approvalVersion: firstText(approvalDetail.value.approvalVersion, approvalDetail.value.approval_version, row.approvalVersion, row.approval_version),
      idempotencyKey: `purchase-manager-${firstText(row.requestId, row.request_id)}-${action}-${Date.now()}`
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

function scrollToBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => {
      scrollIntoView.value = 'bottom-anchor'
    })
  })
}

async function ensureResidentSession() {
  if (residentSessionId.value) return residentSessionId.value
  const res = isPurchaseManager.value
    ? await purchaseManagerAiConversationApi.getResidentSession()
    : await purchaseAiWorkbenchApi.getBuyerResidentSession()
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || `加载${roleLabelText.value}工作台失败`)
    return ''
  }
  residentSessionId.value = firstText(res.data?.session_id, res.data?.id, res.data?.session?.id, res.data?.session?.session_id)
  sessionState.value = res.state || res.data?.state || res.data?.session?.state || {}
  return residentSessionId.value
}

async function ensureCurrentSession(title = `${roleLabelText.value}对话`) {
  if (sessionId.value) return sessionId.value
  const pendingMessages = messages.value
  const res = isPurchaseManager.value
    ? await purchaseManagerAiConversationApi.createChatSession(title)
    : await purchaseAiWorkbenchApi.createPurchaseChatSession(title)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || `创建${roleLabelText.value}工作台失败`)
    return ''
  }
  sessionId.value = firstText(res.data?.session_id, res.data?.id)
  applySession(res)
  if (!messages.value.length && pendingMessages.length) {
    messages.value = pendingMessages
  }
  upsertLocalSession({
    sessionId: sessionId.value,
    title: res.data?.title || title,
    updatedAt: new Date().toISOString()
  })
  return sessionId.value
}

async function loadProcurementContext() {
  if (procurementContextLoading.value) return procurementContext.value
  procurementContextLoading.value = true
  procurementContextError.value = ''
  try {
    const res = await procurementRoleContextApi.get('purchase_user')
    procurementContext.value = res.data
    if (res.code !== API_CODE_SUCCESS) {
      throw new Error(res.message || 'ERP 角色上下文读取失败')
    }
    if (!res.data?.roleAvailable) {
      throw new Error('当前账号没有采购人员 AI 角色权限')
    }
    return procurementContext.value
  } catch (error) {
    procurementContextError.value = error?.message || 'ERP 角色上下文读取失败'
    return procurementContext.value
  } finally {
    procurementContextLoading.value = false
  }
}

async function loadTodoPage(options = {}) {
  await ensureResidentSession()
  const skipOutsourceTodos = isZhangYaqianBuyer.value
  if (skipOutsourceTodos) {
    outsourcePendingRows.value = []
    outsourceAwardRows.value = []
  }
  drawingOrderDetailCache.clear()
  drawingOrderDetailVersion.value += 1
  todoLoading.value = true
  todoError.value = ''
  if (!options.preserveExpansion) {
    expandedTodoDetails.value = {}
    expandedTodoDetailGroups.value = {}
  }
  try {
    const [workbenchResult] = await Promise.all([
      purchaseWorkbenchSummaryV2Enabled.value
        ? Promise.resolve({ sourceRows: [], page: 1, hasMore: false, rows: [] })
        : loadPurchaseWorkbenchRows({
            pageCount: options.preserveExpansion ? purchaseWorkbenchPage.value : 1
          }),
      loadSupplierExceptionTodos(),
      loadQualityDispatchTodos(),
      loadDrawingAnomalyTodos(),
      skipOutsourceTodos ? Promise.resolve() : (buyerQuoteTodoPanel.value?.reload?.() || Promise.resolve()),
      skipOutsourceTodos ? Promise.resolve() : (awardTodoPanel.value?.load?.() || Promise.resolve()),
      isPurchaseManager.value ? loadApprovalInbox() : Promise.resolve()
    ])
    purchaseWorkbenchSourceRows.value = workbenchResult.sourceRows
    purchaseWorkbenchPage.value = workbenchResult.page
    purchaseWorkbenchHasMore.value = workbenchResult.hasMore
    erpTodoRows.value = workbenchResult.rows
    syncWorkbenchGroupExpansion(groupPurchaseWorkbenchRows(erpTodoRows.value))
    loadExpandedPurchaseQuoteDetails(erpTodoRows.value)
  } catch (error) {
    todoError.value = workbenchRequestErrorMessage(error, '采购待办读取失败')
    if (!erpTodoRows.value.length) expandedWorkbenchGroups.value = {}
  } finally {
    todoLoading.value = false
  }
}

async function loadSupplierExceptionTodos() {
  supplierExceptionLoading.value = true
  supplierExceptionError.value = ''
  try {
    const res = await purchaseAiWorkbenchApi.listProductionExceptionTodos()
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '供应商/加工方异常待办读取失败')
    supplierExceptionRows.value = normalizeSupplierExceptionRows(res.data?.items, 'active')
    supplierExceptionArchivedRows.value = normalizeSupplierExceptionRows(
      res.data?.archivedItems || res.data?.archived_items,
      'archived'
    )
    if (supplierExceptionDetail.value) {
      const selectedKey = supplierExceptionKey(supplierExceptionDetail.value)
      const refreshedDetail = [...supplierExceptionRows.value, ...supplierExceptionArchivedRows.value]
        .find((item) => supplierExceptionKey(item) === selectedKey)
      if (refreshedDetail) {
        supplierExceptionDetail.value = refreshedDetail
      }
    }
  } catch (error) {
    supplierExceptionRows.value = []
    supplierExceptionArchivedRows.value = []
    supplierExceptionError.value = error?.message || '供应商/加工方异常待办读取失败'
  } finally {
    supplierExceptionLoading.value = false
  }
}

async function loadQualityDispatchTodos() {
  if (!qualityDispatchSignalVisible.value) {
    clearQualityDispatchTodos()
    return []
  }
  qualityDispatchLoading.value = true
  qualityDispatchError.value = ''
  try {
    const res = await purchaseAiWorkbenchApi.listPendingQualityDispatch(50)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '品质分发待办读取失败')
    const rows = qualityDispatchVisibleRows(res.data?.data?.rows || res.data?.rows || res.data)
    qualityDispatchRows.value = rows
    if (qualityDispatchDetail.value) {
      const selectedKey = qualityDispatchKey(qualityDispatchDetail.value)
      qualityDispatchDetail.value = rows.find((item) => qualityDispatchKey(item) === selectedKey) || null
    }
    return rows
  } catch (error) {
    qualityDispatchRows.value = []
    qualityDispatchError.value = error?.message || '品质分发待办读取失败'
    return []
  } finally {
    qualityDispatchLoading.value = false
  }
}

async function loadDrawingAnomalyTodos() {
  drawingAnomalyLoading.value = true
  drawingAnomalyError.value = ''
  try {
    const [res, sessionRes] = await Promise.all([
      agentNotificationApi.listUnread({ roleResident: roleKey.value, limit: 30 }),
      residentSessionId.value
        ? purchaseAiWorkbenchApi.getSession(residentSessionId.value)
        : Promise.resolve(null)
    ])
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '图纸型号异常读取失败')
    if (sessionRes?.code === API_CODE_SUCCESS) {
      sessionState.value = record(sessionRes.state || sessionRes.data?.state || sessionRes.data?.session?.state)
    }
    roleNotifications.value = [
      ...normalizeList(sessionState.value.role_notifications || sessionState.value.roleNotifications),
      ...normalizeList(res.data)
    ]
    drawingAnomalyRows.value = drawingAnomalyRowsFromNotifications([
      ...roleNotifications.value
    ])
    if (qualityDispatchSignalVisible.value) {
      void loadQualityDispatchTodos()
    } else {
      clearQualityDispatchTodos()
    }
  } catch (error) {
    roleNotifications.value = []
    clearQualityDispatchTodos()
    drawingAnomalyRows.value = []
    drawingAnomalyError.value = error?.message || '图纸型号异常读取失败'
  } finally {
    drawingAnomalyLoading.value = false
  }
}

async function refreshRoleNotifications() {
  try {
    const [notificationResult, sessionResult] = await Promise.all([
      agentNotificationApi.listUnread({ roleResident: roleKey.value, limit: 30 }),
      residentSessionId.value
        ? purchaseAiWorkbenchApi.getSession(residentSessionId.value)
        : Promise.resolve(null)
    ])
    if (sessionResult?.code === API_CODE_SUCCESS) {
      sessionState.value = record(sessionResult.state || sessionResult.data?.state || sessionResult.data?.session?.state)
    }
    if (notificationResult.code === API_CODE_SUCCESS) {
      roleNotifications.value = [
        ...normalizeList(sessionState.value.role_notifications || sessionState.value.roleNotifications),
        ...normalizeList(notificationResult.data)
      ]
    }
    return notificationResult
  } catch (error) {
    return { code: 500, message: error?.message || '读取 AI 通知失败', data: [] }
  }
}

function openSupplierExceptionTodo(item) {
  toggleSupplierExceptionTodo(item)
}

function closeSupplierExceptionDetail() {
  supplierExceptionDetail.value = null
  supplierExceptionArchiveReason.value = ''
  initializeSupplierExceptionDraft({})
}

function openSupplierExceptionChat(item = supplierExceptionDetail.value) {
  closeSupplierExceptionDetail()
  currentMode.value = 'chat'
  inputText.value = `${supplierExceptionTitle(item)}：${supplierExceptionContent(item)}。请协助跟进供应商/加工方异常。`
}

function supplierExceptionFirstRecordValue(records = [], keys = []) {
  for (const item of records) {
    const source = record(item)
    for (const key of keys) {
      const value = source[key]
      if (value !== undefined && value !== null && value !== '') return value
    }
  }
  return undefined
}

function supplierExceptionCompact(values = {}) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined && value !== null && value !== ''))
}

function supplierExceptionDateOnly(value) {
  return String(value ?? '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] || ''
}

function supplierExceptionSettlementChoiceEnabled(item = {}, decision = '') {
  if (['deduction', 'supplier_choice'].includes(firstText(item.collaborationMode))) return true
  const selectedDecision = decision || firstText(
    item.handlingDecision,
    item.buyerConfirmedDecision,
    item.buyer_confirmed_decision,
    item.supplierProposedDecision,
    item.supplier_proposed_decision,
    item.decision
  )
  return ['refund_return', 'supplement_price'].includes(selectedDecision)
}

function supplierExceptionBuyerSettlementMode(item = {}, decision = '') {
  const mode = supplierExceptionSettlementMode(decision)
  if (supplierExceptionSettlementChoiceEnabled(item, decision)) return mode
  return mode === 'quantity_only' ? 'quantity_only' : 'none'
}

function supplierExceptionSubmittedLines(item = {}, includePrice = false) {
  return normalizeList(item.initialLineItems).map((line, index) => {
    const quantity = numericValue(firstText(
      line.quantity,
      line.qty,
      line.buyerConfirmedQuantity,
      line.buyer_confirmed_quantity,
      line.supplierProposedQuantity,
      line.supplier_proposed_quantity,
      line.orderQuantity,
      line.order_quantity
    ))
    const value = supplierExceptionCompact({
      lineKey: firstText(line.lineKey, `line:${index + 1}`),
      purchaseOrderDetailId: line.purchaseOrderDetailId ?? line.purchase_order_detail_id,
      orderDetailId: line.orderDetailId ?? line.order_detail_id ?? line.purchaseOrderDetailId ?? line.purchase_order_detail_id,
      materialId: line.materialId ?? line.material_id,
      materialNo: firstText(line.materialNo, line.material_no),
      materialName: firstText(line.materialName, line.material_name),
      partId: line.partId ?? line.part_id,
      partNo: firstText(line.partNo, line.part_no),
      partName: firstText(line.partName, line.part_name),
      specification: firstText(line.specification, line.spec, line.model),
      requestedQuantity: line.requestedQuantity ?? line.requested_quantity ?? line.orderQuantity ?? line.order_quantity,
      orderQuantity: line.orderQuantity ?? line.order_quantity,
      quantity: quantity ?? firstText(line.quantity, line.qty),
      unit: firstText(line.unit, line.unitName, line.unit_name),
      isExceptionMainDetail: line.isExceptionMainDetail ?? line.is_exception_main_detail
    })
    if (includePrice) {
      const price = numericValue(firstText(line.unitPrice, line.unit_price, line.buyerConfirmedUnitPrice, line.buyer_confirmed_unit_price, line.supplierProposedUnitPrice, line.supplier_proposed_unit_price))
      if (price !== null) value.unitPrice = price
    }
    return value
  }).filter((line) => firstText(line.lineKey, line.purchaseOrderDetailId, line.orderDetailId, line.materialNo, line.partNo))
}

function supplierExceptionLineTotal(lines = []) {
  const total = normalizeList(lines).reduce((sum, line) => {
    const quantity = numericValue(line.quantity)
    const price = numericValue(line.unitPrice)
    return quantity !== null && price !== null ? sum + quantity * price : sum
  }, 0)
  return total > 0 ? Number(total.toFixed(2)) : undefined
}

function supplierExceptionExpectedVersion(item = {}) {
  return firstText(record(item.binding).expectedVersion, item.expectedVersion, item.expected_version, item.statusVersion, item.status_version, 0)
}

function buildSupplierExceptionStartPayload(item = {}, draft = supplierExceptionDraft.value) {
  const binding = record(item.binding)
  const statusVersion = supplierExceptionExpectedVersion(item)
  const sources = supplierExceptionSourceRecords(item)
  const settlementChoiceEnabled = supplierExceptionSettlementChoiceEnabled(item)
  const lineItems = supplierExceptionSubmittedLines(item, firstText(item.collaborationMode) === 'deduction')
  return supplierExceptionCompact({
    ...binding,
    questionType: firstRecordText(sources, ['questionType', 'question_type']) || (settlementChoiceEnabled ? 'refund_or_supplement_price' : 'replacement'),
    question: firstText(draft.question, item.question) || `请确认${firstText(item.orderNo, '该采购单')}的处理方案、影响数量、预计交期及金额调整。`,
    lineItems,
    idempotencyKey: `erp-exception:${firstText(item.exceptionId, binding.exceptionId)}:start:${statusVersion}`
  })
}

function buildSupplierExceptionConfirmPayload(item = {}, draft = supplierExceptionDraft.value) {
  const binding = record(item.binding)
  const sources = supplierExceptionSourceRecords(item)
  const statusVersion = supplierExceptionExpectedVersion(item)
  const decision = firstText(draft.decision) || firstRecordText(sources, [
    'buyerConfirmedDecision',
    'buyer_confirmed_decision',
    'supplierProposedDecision',
    'supplier_proposed_decision',
    'decision'
  ]) || firstText(item.handlingDecision, 'replacement')
  const settlementMode = supplierExceptionBuyerSettlementMode(item, decision)
  const hasMoney = ['line_amount', 'total_amount'].includes(settlementMode) && supplierExceptionAmountNegotiationEnabled(item, decision)
  const lineItems = settlementMode === 'none'
    ? undefined
    : normalizeList(draft.lineItems).length
      ? normalizeList(draft.lineItems).map((line) => ({ ...line, quantity: numericValue(line.quantity) ?? line.quantity }))
      : supplierExceptionSubmittedLines(item, settlementMode === 'line_amount')
  const deliveryDate = supplierExceptionDateOnly(draft.deliveryDate || supplierExceptionFirstRecordValue(sources, [
    'buyerConfirmedDeliveryAt',
    'buyer_confirmed_delivery_at',
    'supplierProposedDeliveryAt',
    'supplier_proposed_delivery_at',
    'orderDeliveryAt',
    'order_delivery_at',
    'expectedDeliveryAt',
    'expected_delivery_at'
  ]) || item.initialDeliveryDate)
  if (supplierExceptionRequiresDeliveryDate(decision) && !deliveryDate) {
    throw new Error('缺少确认交期，请先让供应商补充方案或到 web 端编辑后提交。')
  }
  const payload = supplierExceptionCompact({
    ...binding,
    buyerConfirmedDecision: decision,
    lineItems,
    buyerConfirmedDeliveryAt: deliveryDate || undefined,
    supplierVisibleRemark: firstText(draft.supplierVisibleRemark) || firstRecordText(sources, ['supplierVisibleRemark', 'supplier_visible_remark', 'supplierReplyRemark', 'supplier_reply_remark']) || item.initialRemark,
    internalRemark: firstText(draft.internalRemark) || firstRecordText(sources, ['internalRemark', 'internal_remark']),
    idempotencyKey: `erp-exception:${firstText(item.exceptionId, binding.exceptionId)}:buyer-confirm:${statusVersion}`
  })
  if (supplierExceptionSettlementChoiceEnabled(item) && hasMoney) {
    const amount = supplierExceptionFirstRecordValue(sources, [
      'buyerConfirmedAmount',
      'buyer_confirmed_amount',
      'supplierProposedAmount',
      'supplier_proposed_amount',
      'settlementAmount',
      'settlement_amount'
    ]) ?? supplierExceptionLineTotal(lineItems)
    const amountValue = numericValue(amount)
    payload.currency = firstText(draft.currency) || firstRecordText(sources, ['currency']) || item.initialCurrency || 'CNY'
    const taxIncluded = draft.taxIncluded !== undefined
      ? draft.taxIncluded
      : firstText(supplierExceptionFirstRecordValue(sources, [
        'buyerConfirmedTaxIncluded',
        'buyer_confirmed_tax_included',
        'supplierProposedTaxIncluded',
        'supplier_proposed_tax_included'
      ]), item.initialTaxIncluded === false ? '0' : '1')
    payload.buyerConfirmedTaxIncluded = taxIncluded === false || ['0', 'false', '未税'].includes(String(taxIncluded).trim().toLowerCase()) ? '0' : '1'
    const draftAmount = numericValue(draft.overallAmount)
    if (draftAmount !== null) payload.buyerConfirmedAmount = draftAmount
    else if (amountValue !== null) payload.buyerConfirmedAmount = amountValue
  }
  return payload
}

function buildSupplierExceptionArchivePayload(item = {}) {
  const archiveReason = firstText(supplierExceptionArchiveReason.value)
  if (!archiveReason) throw new Error('请填写归档说明')
  const binding = record(item.binding)
  const sources = supplierExceptionSourceRecords(item)
  const statusVersion = supplierExceptionExpectedVersion(item)
  const exceptionStatusVersion = supplierExceptionFirstRecordValue(sources.slice(-2), [
    'exceptionStatusVersion',
    'exception_status_version',
    'statusVersion',
    'status_version'
  ]) ?? 0
  return supplierExceptionCompact({
    ...binding,
    buyerConfirmedDecision: firstRecordText(sources, [
      'buyerConfirmedDecision',
      'buyer_confirmed_decision',
      'supplierProposedDecision',
      'supplier_proposed_decision',
      'decision'
    ]) || firstText(item.handlingDecision, 'replacement'),
    buyerConfirmedDeliveryAt: supplierExceptionDateOnly(supplierExceptionFirstRecordValue(sources, [
      'buyerConfirmedDeliveryAt',
      'buyer_confirmed_delivery_at',
      'supplierProposedDeliveryAt',
      'supplier_proposed_delivery_at'
    ]) || item.initialDeliveryDate),
    buyerConfirmedTaxIncluded: firstText(supplierExceptionFirstRecordValue(sources, [
      'buyerConfirmedTaxIncluded',
      'buyer_confirmed_tax_included',
      'supplierProposedTaxIncluded',
      'supplier_proposed_tax_included'
    ]), item.initialTaxIncluded === false ? '0' : '1') !== '0',
    buyerConfirmedAmount: supplierExceptionFirstRecordValue(sources, [
      'buyerConfirmedAmount',
      'buyer_confirmed_amount',
      'settlementAmount',
      'settlement_amount',
      'supplierProposedAmount',
      'supplier_proposed_amount'
    ]),
    currency: firstRecordText(sources, ['currency']) || item.initialCurrency || 'CNY',
    supplierReplyRemark: firstRecordText(sources, ['supplierReplyRemark', 'supplier_reply_remark']) || item.initialRemark,
    buyerConfirmedRemark: firstRecordText(sources, ['buyerConfirmedRemark', 'buyer_confirmed_remark', 'supplierVisibleRemark', 'supplier_visible_remark']),
    subStatus: firstText(item.subStatus, item.sub_status),
    lineItems: supplierExceptionSubmittedLines(item, true),
    expectedExceptionVersion: exceptionStatusVersion,
    archiveReason,
    idempotencyKey: `erp-exception:${firstText(item.exceptionId, binding.exceptionId)}:archive:${statusVersion}:${exceptionStatusVersion}`
  })
}

function confirmSupplierExceptionAction(item = {}) {
  const label = supplierExceptionActionLabel(item)
  return new Promise((resolve) => {
    if (supplierExceptionConfirmResolver) supplierExceptionConfirmResolver(false)
    supplierExceptionConfirmTitle.value = label
    supplierExceptionConfirmContent.value = `确认对 ${supplierExceptionTitle(item)} 执行“${label}”？`
    supplierExceptionConfirmResolver = resolve
    nextTick(() => {
      if (supplierExceptionConfirmPopup.value?.open) {
        supplierExceptionConfirmPopup.value.open()
        return
      }
      settleSupplierExceptionConfirmation(false)
    })
  })
}

function settleSupplierExceptionConfirmation(confirmed) {
  const resolve = supplierExceptionConfirmResolver
  supplierExceptionConfirmResolver = null
  supplierExceptionConfirmPopup.value?.close?.()
  if (resolve) resolve(Boolean(confirmed))
}

function handleSupplierExceptionConfirmChange(event = {}) {
  if (event.show || !supplierExceptionConfirmResolver) return
  const resolve = supplierExceptionConfirmResolver
  supplierExceptionConfirmResolver = null
  resolve(false)
}

function supplierExceptionActionSuccessText(kind, item = {}) {
  if (kind === 'start') return '已发起异常协商'
  if (kind === 'confirm') return `${supplierExceptionActionLabel(item)}成功`
  if (kind === 'archive') return '异常已归档'
  return '操作已提交'
}

async function submitSupplierExceptionAction(item = supplierExceptionDetail.value) {
  const kind = supplierExceptionActionKind(item)
  if (!kind || supplierExceptionActionSubmitting.value) return
  let payload
  try {
    if (kind === 'start') {
      if (!String(supplierExceptionDraft.value.question || '').trim()) throw new Error('请填写协商问题')
      payload = buildSupplierExceptionStartPayload(item, supplierExceptionDraft.value)
    }
    if (kind === 'confirm') {
      if (!supplierExceptionDraft.value.decision) throw new Error('请选择处理方式')
      if (supplierExceptionRequiresDeliveryDate(supplierExceptionDraft.value.decision) && !supplierExceptionDateOnly(supplierExceptionDraft.value.deliveryDate)) {
        throw new Error('请选择确认交期')
      }
      const lines = normalizeList(supplierExceptionDraft.value.lineItems)
      const settlementMode = supplierExceptionBuyerSettlementMode(item, supplierExceptionDraft.value.decision)
      if (settlementMode !== 'none' && (!lines.length || lines.some((line) => {
        const quantity = numericValue(line.quantity)
        if (quantity === null || quantity <= 0 || !Number.isInteger(quantity)) return true
        if (settlementMode !== 'line_amount') return false
        const price = numericValue(line.unitPrice)
        return price === null || price < 0
      }))) throw new Error(settlementMode === 'line_amount' ? '请填写有效的数量和单价' : '请填写有效的确认数量')
      if (supplierExceptionDraftHasFinancialAdjustment.value && !String(supplierExceptionDraft.value.currency || '').trim()) throw new Error('请填写币种')
      if (supplierExceptionDraftHasFinancialAdjustment.value && settlementMode === 'total_amount' && (numericValue(supplierExceptionDraft.value.overallAmount) ?? 0) <= 0) throw new Error('请填写大于 0 的协商总额')
      if (supplierExceptionDraftHasFinancialAdjustment.value && settlementMode === 'line_amount' && (supplierExceptionLineTotal(lines) ?? 0) <= 0) throw new Error('请填写大于 0 的处理金额')
      payload = buildSupplierExceptionConfirmPayload(item, supplierExceptionDraft.value)
    }
    if (kind === 'archive') payload = buildSupplierExceptionArchivePayload(item)
  } catch (error) {
    console.error('[purchase-ai][supplier-exception] 提交参数校验失败', {
      exceptionNo: supplierExceptionTitle(item),
      kind,
      error
    })
    toast.showErrorToast(error?.message || '异常处理信息不完整')
    return
  }
  const confirmed = await confirmSupplierExceptionAction(item)
  if (!confirmed) return
  supplierExceptionActionSubmitting.value = true
  try {
    const res = kind === 'start'
      ? await purchaseAiWorkbenchApi.startProductionExceptionNegotiation(payload)
      : kind === 'confirm'
        ? await purchaseAiWorkbenchApi.confirmProductionExceptionNegotiation(payload)
        : await purchaseAiWorkbenchApi.archiveProductionExceptionNegotiation(payload)
    if (res.code !== API_CODE_SUCCESS) {
      const submitError = new Error(res.message || '异常处理提交失败')
      submitError.response = res
      throw submitError
    }
    toast.showSuccessToast(supplierExceptionActionSuccessText(kind, item))
    closeSupplierExceptionDetail()
    await Promise.all([loadSupplierExceptionTodos(), loadQualityDispatchTodos()])
  } catch (error) {
    console.error('[purchase-ai][supplier-exception] 异常处理提交失败', {
      exceptionNo: supplierExceptionTitle(item),
      kind,
      payload,
      response: error?.response || error?.data || null,
      error
    })
    toast.showErrorToast(error?.message || '异常处理提交失败，请刷新后重试。')
  } finally {
    supplierExceptionActionSubmitting.value = false
  }
}

function startSupplierExceptionConversation() {
  currentMode.value = 'chat'
  inputText.value = '我要发起供应商/加工方异常协商，请先列出当前处于跟单状态、可发起协商的供应商/加工方采购单。'
}

function openQualityDispatchTodo(item) {
  currentMode.value = 'chat'
  inputText.value = `${qualityDispatchTitle(item)}：${qualityDispatchContent(item)}。请协助跟进品质分发待办。`
}

function openDrawingAnomalyTodo(item) {
  currentMode.value = 'chat'
  inputText.value = `${drawingAnomalyTitle(item)}：${drawingAnomalyContent(item)}。请核对图纸型号异常并回复加工方。`
}

async function loadLegacyProcurementTodos() {
  const res = await purchaseAiWorkbenchApi.listProcurementRoleTodos(roleKey.value)
  if (res.code !== API_CODE_SUCCESS) return []
  return normalizeList(res.data)
}

function stopWorkbenchMoldNoSearchTimer() {
  if (workbenchSearchTimer !== null) {
    clearTimeout(workbenchSearchTimer)
    workbenchSearchTimer = null
  }
}

async function applyWorkbenchMoldNoSearch(value = workbenchMoldNoSearchDraft.value) {
  stopWorkbenchMoldNoSearchTimer()
  const moldNo = firstText(value).trim()
  if (moldNo === workbenchMoldNoSearch.value) return
  workbenchMoldNoSearch.value = moldNo
  workbenchMoldNoSearchDraft.value = moldNo
  expandedWorkbenchGroups.value = {}
  expandedWorkbenchRows.value = {}
  if (!initialized.value || currentMode.value !== 'todo') return
  await loadTodoPage()
}

function clearWorkbenchMoldNoSearch() {
  workbenchMoldNoSearchDraft.value = ''
  void applyWorkbenchMoldNoSearch('')
}

watch(workbenchMoldNoSearchDraft, (value) => {
  stopWorkbenchMoldNoSearchTimer()
  workbenchSearchTimer = setTimeout(() => {
    void applyWorkbenchMoldNoSearch(value)
  }, 300)
})

async function loadTodoRowsFromTodoContext(params = {}) {
  const legacyListTodoContext = typeof purchaseAiWorkbenchApi.listPurchaseTodoContext === 'function'
    ? purchaseAiWorkbenchApi.listPurchaseTodoContext
    : null
  const requestOptions = {
    timeout: PURCHASE_WORKBENCH_REQUEST_TIMEOUT,
    activeRoleKey: roleKey.value
  }
  if (legacyListTodoContext) {
    return legacyListTodoContext(
      params,
      requestOptions
    )
  }
  return loadTodoRowsFromLegacyApi(
    params,
    requestOptions
  )
}

function loadTodoRowsFromLegacyApi(params = {}) {
  return purchaseAiWorkbenchApi.listPurchaseOrders(
    params,
    { timeout: PURCHASE_WORKBENCH_REQUEST_TIMEOUT, activeRoleKey: roleKey.value }
  )
}

function buildPurchaseWorkbenchTodoContextParams(pageNum = 1) {
  const params = { ...PURCHASE_WORKBENCH_LIST_PARAMS, pageNum }
  if (workbenchMoldNoSearch.value) params.moldNo = workbenchMoldNoSearch.value
  return params
}

function extractTodoContextRows(data = {}) {
  return normalizeList(data?.orders || data?.tasks || data?.data || [])
}

async function loadPurchaseWorkbenchRows(options = {}) {
  const requestedPages = Math.max(1, Number(options.pageCount) || 1)
  const sourceRows = []
  let hasMore = false
  let page = 0
  for (let pageNum = 1; pageNum <= requestedPages; pageNum += 1) {
    const params = buildPurchaseWorkbenchTodoContextParams(pageNum)
    let res = await loadTodoRowsFromTodoContext(params)
    if (res.code !== API_CODE_SUCCESS) res = await loadTodoRowsFromLegacyApi(params)
    if (res.code !== API_CODE_SUCCESS) {
      const error = new Error(res.message || '采购订单读取失败')
      error.statusCode = Number(res.statusCode || res.code) || 500
      throw error
    }
    const rows = extractTodoContextRows(res.data)
    sourceRows.push(...rows)
    page = pageNum
    hasMore = rows.length >= PURCHASE_WORKBENCH_LIST_PARAMS.pageSize
    if (!hasMore) break
  }
  const uniqueRows = uniquePurchaseWorkbenchSourceRows(sourceRows)
  return {
    sourceRows: uniqueRows,
    rows: buildPurchaseWorkbenchRows(uniqueRows),
    page,
    hasMore
  }
}

function purchaseWorkbenchSourceRowKey(row = {}, index = 0) {
  const source = record(row)
  const payload = payloadOf(source)
  const order = record(payload.order || source.order)
  const key = firstText(
    source.id,
    source.taskId,
    source.task_id,
    source.itemKey,
    source.item_key,
    payload.id,
    payload.itemKey,
    payload.item_key,
    order.id,
    source.purchaseOrderNo,
    source.purchase_order_no,
    source.orderNo,
    source.order_no,
    order.orderNo,
    order.order_no,
    source.requestNo,
    source.request_no
  )
  if (key) return key
  return [
    firstText(source.moldNo, source.mold_no, payload.moldNo, payload.mold_no),
    firstText(source.projectNo, source.project_no, payload.projectNo, payload.project_no),
    firstText(source.supplierId, source.supplier_id, payload.supplierId, payload.supplier_id),
    firstText(source.title, payload.title),
    index
  ].join(':')
}

function purchaseWorkbenchTodoExecutionEntityType(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  const order = record(payload.order || source.order)
  for (const value of [
    source.erpEntityType,
    source.erp_entity_type,
    payload.erpEntityType,
    payload.erp_entity_type,
    source.entityType,
    source.entity_type,
    payload.entityType,
    payload.entity_type,
    source.itemType,
    source.item_type
  ]) {
    const normalized = normalizedIdentityText(value)?.toLowerCase()
    const type = purchaseWorkbenchTodoNormalizedExecutionEntityType(normalized)
    if (type) return type
  }
  for (const value of [
    order.id,
    order.requestId,
    order.request_id,
    order.groupId,
    order.group_id,
    source.id,
    source.itemKey,
    source.item_key,
    source.requestKey,
    source.request_key,
    payload.requestId,
    payload.request_id,
    payload.itemKey,
    payload.item_key,
    order.orderNo,
    order.order_no,
    payload.orderNo,
    payload.order_no
  ]) {
    const normalized = normalizedIdentityText(value)?.toLowerCase()
    const type = purchaseWorkbenchTodoExecutionEntityTypeFromItemKey(normalized)
    if (type) return type
  }
  for (const value of [
    order.orderNo,
    order.order_no,
    payload.orderNo,
    payload.order_no,
    source.orderNo,
    source.order_no,
    payload.purchaseOrderNo,
    payload.purchase_order_no,
    source.purchaseOrderNo,
    source.purchase_order_no,
    order.purchaseOrderNo,
    order.purchase_order_no,
    source.requestNo,
    source.request_no,
    payload.requestNo,
    payload.request_no,
    order.requestNo,
    order.request_no
  ]) {
    const type = purchaseWorkbenchTodoExecutionEntityTypeFromDocumentNo(normalizedIdentityText(value))
    if (type) return type
  }
  return null
}

function purchaseWorkbenchTodoNormalizedExecutionEntityType(value = null) {
  const normalized = normalizedIdentityText(value)?.toLowerCase()
  if (!normalized) return null
  if (normalized === 'purchase_request' || normalized === 'request') return 'purchase_request'
  if (normalized === 'split_group' || normalized === 'group') return 'split_group'
  if (normalized === 'purchase_order' || normalized === 'order') return 'purchase_order'
  return null
}

function purchaseWorkbenchTodoExecutionEntityTypeFromItemKey(value = null) {
  const normalized = normalizedIdentityText(value)?.toLowerCase()
  if (!normalized) return null
  const match = normalized.match(/^(?:erp:)?(request|group|order):/)
  return purchaseWorkbenchTodoNormalizedExecutionEntityType(match?.[1])
}

function purchaseWorkbenchTodoExecutionEntityTypeFromDocumentNo(value = null) {
  const normalized = normalizedIdentityText(value)?.toUpperCase()
  if (!normalized) return null
  if (normalized.startsWith('PR')) return 'purchase_request'
  if (normalized.startsWith('PG')) return 'split_group'
  if (normalized.startsWith('PO')) return 'purchase_order'
  return null
}

function purchaseWorkbenchTodoExecutionEntityIdentity(entityType, value = null) {
  const normalized = normalizedIdentityText(value)
  return entityType && normalized ? `erp:${entityType}:${normalized.toLowerCase()}` : null
}

function purchaseWorkbenchTodoExecutionDocumentIdentity(value = null, fallbackEntityType = null) {
  const normalized = normalizedIdentityText(value)?.toUpperCase()
  if (!normalized) return null
  const entityType = purchaseWorkbenchTodoExecutionEntityTypeFromDocumentNo(normalized) || fallbackEntityType
  return entityType ? `document:${entityType}:${normalized}` : null
}

function purchaseWorkbenchTodoExecutionItemIdentity(value = null, fallbackEntityType = null) {
  const normalized = normalizedIdentityText(value)
  if (!normalized) return null
  if (normalized.toLowerCase() === 'erp:item') return null
  const itemKeyMatch = normalized.toLowerCase().match(/^(?:erp:)?(request|group|order):(.+)$/)
  if (itemKeyMatch) {
    return purchaseWorkbenchTodoExecutionEntityIdentity(
      purchaseWorkbenchTodoNormalizedExecutionEntityType(itemKeyMatch[1]),
      itemKeyMatch[2],
    )
  }
  if (normalized.includes(':')) {
    return `item:${normalized.toLowerCase()}`
  }
  return purchaseWorkbenchTodoExecutionEntityIdentity(fallbackEntityType, normalized)
}

function purchaseWorkbenchTodoCanonicalItemIdentity(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  const order = record(payload.order || source.order)
  const entityType = purchaseWorkbenchTodoExecutionEntityType(row)
  for (const value of [
    source.id,
    source.itemKey,
    source.item_key,
    payload.id,
    payload.itemKey,
    payload.item_key,
    order.id,
    order.itemKey,
    order.item_key
  ]) {
    const identity = purchaseWorkbenchTodoExecutionItemIdentity(value, entityType)
    if (identity) return identity
  }
  const requestKey = firstText(
    payload.requestKey,
    payload.request_key,
    source.requestKey,
    source.request_key,
    source.itemKey,
    source.item_key
  )
  const id = firstText(source.id, payload.id, order.id)
  if (requestKey && (requestKey === id || purchaseWorkbenchTodoExecutionEntityTypeFromItemKey(requestKey))) {
    return purchaseWorkbenchTodoExecutionItemIdentity(requestKey, entityType)
  }
  return null
}

function purchaseWorkbenchTodoCanonicalIdentityKeys(row = {}) {
  const source = record(row)
  const payload = payloadOf(source)
  const order = record(payload.order || source.order)
  const entityType = purchaseWorkbenchTodoExecutionEntityType(row)
  const keys = new Set()

  const documentCandidates = purchaseWorkbenchTodoDocumentNumbers(source, payload, order, entityType)
  for (const value of documentCandidates) {
    const identity = purchaseWorkbenchTodoExecutionDocumentIdentity(value, entityType)
    if (identity) keys.add(identity)
  }

  const explicitEntityIds = purchaseWorkbenchTodoExplicitEntityIds(source, payload, order, entityType)
  const entityIds = explicitEntityIds.length > 0
    ? explicitEntityIds
    : [
      order.erpOrderId,
      payload.erpOrderId,
      payload.erp_order_id,
      payload.purchaseOrderErpId,
      payload.purchase_order_erp_id,
      order.orderId,
      order.order_id,
      source.requestId,
      source.request_id,
      payload.requestId,
      payload.request_id,
      payload.purchaseRequestId,
      payload.purchase_request_id,
      payload.groupId,
      payload.group_id,
      payload.splitGroupId,
      payload.split_group_id
    ]
  for (const value of entityIds) {
    const identity = purchaseWorkbenchTodoExecutionEntityIdentity(entityType, value)
    if (identity) keys.add(identity)
  }

  return keys
}

function purchaseWorkbenchTodoDocumentNumbers(source = {}, payload = {}, order = {}, entityType = null) {
  if (entityType === 'purchase_request') {
    return [
      source.orderNo,
      source.order_no,
      payload.orderNo,
      payload.order_no,
      payload.requestNo,
      payload.request_no,
      order.orderNo,
      order.order_no,
      order.requestNo,
      order.request_no
    ]
  }
  if (entityType === 'split_group') {
    return [
      source.orderNo,
      source.order_no,
      payload.orderNo,
      payload.order_no,
      source.groupNo,
      source.group_no,
      payload.groupNo,
      payload.group_no,
      payload.splitGroupNo,
      payload.split_group_no,
      order.groupNo,
      order.group_no
    ]
  }
  if (entityType === 'purchase_order') {
    return [
      source.orderNo,
      source.order_no,
      payload.orderNo,
      payload.order_no,
      payload.purchaseOrderNo,
      payload.purchase_order_no,
      order.orderNo,
      order.order_no,
      order.purchaseOrderNo,
      order.purchase_order_no
    ]
  }
  return [
    source.orderNo,
    source.order_no,
    payload.orderNo,
    payload.order_no,
    order.orderNo,
    order.order_no
  ]
}

function purchaseWorkbenchTodoExplicitEntityIds(source = {}, payload = {}, order = {}, entityType = null) {
  if (entityType === 'purchase_request') {
    return compactPurchaseWorkbenchTodoTexts([
      order.requestId,
      source.requestId,
      source.request_id,
      payload.requestId,
      payload.request_id,
      payload.purchaseRequestId,
      payload.purchase_request_id
    ])
  }
  if (entityType === 'split_group') {
    return compactPurchaseWorkbenchTodoTexts([
      payload.groupId,
      payload.group_id,
      payload.splitGroupId,
      payload.split_group_id
    ])
  }
  if (entityType === 'purchase_order') {
    return compactPurchaseWorkbenchTodoTexts([
      order.erpOrderId,
      payload.erpOrderId,
      payload.erp_order_id,
      payload.purchaseOrderErpId,
      payload.purchase_order_erp_id,
      order.orderId,
      order.order_id
    ])
  }
  return []
}

function compactPurchaseWorkbenchTodoTexts(values = []) {
  return values.filter((value) => normalizedIdentityText(value))
}

function normalizedIdentityText(value = null) {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value).trim() || null
    : null
}

function purchaseWorkbenchTodoIdentitySetsOverlap(left = new Set(), right = new Set()) {
  return Array.from(right).some((key) => left.has(key))
}

function purchaseWorkbenchOrdersReferToSameItem(left = {}, right = {}) {
  const leftCanonical = purchaseWorkbenchTodoCanonicalItemIdentity(left)
  const rightCanonical = purchaseWorkbenchTodoCanonicalItemIdentity(right)
  if (leftCanonical && rightCanonical) {
    return leftCanonical === rightCanonical
  }
  return purchaseWorkbenchTodoIdentitySetsOverlap(
    purchaseWorkbenchTodoCanonicalIdentityKeys(left),
    purchaseWorkbenchTodoCanonicalIdentityKeys(right),
  )
}

function uniquePurchaseWorkbenchSourceRows(rows = []) {
  const uniqueRows = []
  for (const row of normalizeList(rows)) {
    const current = record(row)
    if (!current) continue
    if (!uniqueRows.some((existing) => purchaseWorkbenchOrdersReferToSameItem(existing, current))) {
      uniqueRows.push(current)
    }
  }
  return uniqueRows
}

async function loadMorePurchaseWorkbenchRows() {
  if (purchaseWorkbenchLoadingMore.value || !purchaseWorkbenchHasMore.value || todoLoading.value) return
  purchaseWorkbenchLoadingMore.value = true
  try {
    const nextPage = purchaseWorkbenchPage.value + 1
    const params = buildPurchaseWorkbenchTodoContextParams(nextPage)
    let res = await loadTodoRowsFromTodoContext(params)
    if (res.code !== API_CODE_SUCCESS) {
      res = await loadTodoRowsFromLegacyApi(params)
    }
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '采购订单读取失败')
    const pageRows = extractTodoContextRows(res.data)
    purchaseWorkbenchSourceRows.value = uniquePurchaseWorkbenchSourceRows([
      ...purchaseWorkbenchSourceRows.value,
      ...pageRows
    ])
    erpTodoRows.value = buildPurchaseWorkbenchRows(purchaseWorkbenchSourceRows.value)
    purchaseWorkbenchPage.value = nextPage
    purchaseWorkbenchHasMore.value = pageRows.length >= PURCHASE_WORKBENCH_LIST_PARAMS.pageSize
    syncWorkbenchGroupExpansion(groupPurchaseWorkbenchRows(erpTodoRows.value))
    loadExpandedPurchaseQuoteDetails(erpTodoRows.value)
  } catch (error) {
    todoError.value = workbenchRequestErrorMessage(error, '采购待办加载失败')
  } finally {
    purchaseWorkbenchLoadingMore.value = false
  }
}

function workbenchRequestErrorMessage(error, fallback = '采购待办读取失败') {
  const message = firstText(error?.message, error)
  if (/timeout|timed out/i.test(message)) {
    return `${fallback}：接口响应超时，请稍后刷新。`
  }
  return message || fallback
}

function buildPurchaseWorkbenchRows(orders = []) {
  const executionRows = orders
    .map((order, index) => {
      const payload = payloadOf(order)
      return {
        ...order,
        id: firstText(order.id, payload.id, payload.itemKey, payload.item_key, `purchase-workbench:${index}`),
        kind: 'purchase_execution',
        payload: {
          ...payload,
          order
        }
      }
    })
    .filter((row) => workbenchGroupCount(row) > 0 || workbenchDetailCount(row) > 0 || workbenchRowTitle(row))

  const summaries = new Map()
  executionRows.forEach((row, index) => {
    const key = purchaseWorkbenchRowIdentity(row, index)
    const current = summaries.get(key)
    if (current) {
      current.executionRows.push(row)
      return
    }
    summaries.set(key, {
      ...row,
      id: `purchase-summary:${key}`,
      kind: 'purchase_request_summary',
      executionRows: [row]
    })
  })
  return Array.from(summaries.values()).map((summary) => ({
    ...summary,
    executionRows: buildPurchaseOrderRows(summary.executionRows, summary.id)
  }))
}

function buildPurchaseOrderRows(rows = [], requestKey = '') {
  const summaries = new Map()
  rows.forEach((row, index) => {
    const orderNo = workbenchPurchaseOrderIdentity(row, index)
    const key = `${requestKey}:${orderNo}`
    const current = summaries.get(key)
    if (current) {
      current.executionRows.push(row)
      return
    }
    summaries.set(key, {
      ...row,
      id: `purchase-order-summary:${key}`,
      kind: 'purchase_order_summary',
      purchaseOrderNoDisplay: orderNo,
      executionRows: [row]
    })
  })
  return Array.from(summaries.values())
}

function normalizeScopedOutsourceTrace(raw = {}, index = 0) {
  const source = record(raw)
  const traceKeyValue = firstText(source.traceKey, source.trace_key, `outsource-trace-${index}`)
  const projectNo = firstText(source.projectNo, source.project_no)
  const projectName = firstText(source.projectName, source.project_name)
  const moldNo = firstText(source.moldNo, source.mold_no)
  const orderNo = firstText(source.orderNo, source.order_no)
  const flowStatus = firstText(source.flowStatusLabel, source.flow_status_label, source.flowStatus, source.flow_status, '待跟进')
  const nextAction = firstText(source.nextAction, source.next_action, '跟进项目进度')
  const blocker = firstText(source.blocker, source.orchestrationError, source.orchestration_error)
  const processorName = firstText(source.processorName, source.processor_name, source.supplierName, source.supplier_name, source.partnerName, source.partner_name)
  const events = normalizeList(source.events).map((rawEvent, eventIndex) => {
    const event = record(rawEvent)
    const isBlocker = Boolean(event.isBlocker ?? event.is_blocker)
    const content = firstText(event.content, event.nextAction, event.next_action)
    return {
      ...event,
      id: firstText(event.id, `${traceKeyValue}:event:${eventIndex}`),
      stage: firstText(event.step, event.stage, `outsource_${eventIndex}`),
      status_label: firstText(event.label, event.statusLabel, event.status_label, '流程更新'),
      next_action: isBlocker ? '' : content,
      blocker: isBlocker ? content : firstText(event.blocker),
      occurred_at: firstText(event.occurredAt, event.occurred_at)
    }
  })
  return {
    ...source,
    trace_key: traceKeyValue,
    current_status_label: flowStatus,
    current_stage: firstText(source.orchestrationStageLabel, source.orchestration_stage_label, source.flowStatus, source.flow_status),
    next_action: nextAction,
    blocker,
    responsible_role: 'purchase_user',
    identifiers: {
      ...record(source.identifiers),
      projectNo,
      projectName,
      moldNo,
      orderNo,
      inquiryId: source.inquiryId ?? source.inquiry_id,
      processorName,
      partnerName: processorName,
      orchestrationStageLabel: firstText(source.orchestrationStageLabel, source.orchestration_stage_label),
      orchestrationStatusLabel: firstText(source.orchestrationStatusLabel, source.orchestration_status_label)
    },
    events
  }
}

async function refreshPurchaseWorkbench() {
  if (!purchaseWorkbenchPageIsActive()) {
    stopTodoAutoRefresh()
    return
  }
  if (workbenchRefreshInFlight || todoLoading.value || currentMode.value !== 'todo') return
  workbenchRefreshInFlight = true
  drawingOrderDetailCache.clear()
  drawingOrderDetailVersion.value += 1
  try {
    const [workbenchResult] = await Promise.all([
      purchaseWorkbenchSummaryV2Enabled.value
        ? (purchaseTodoSummaryPanel.value?.refresh?.() || Promise.resolve({ sourceRows: [], page: 1, hasMore: false, rows: [] }))
        : loadPurchaseWorkbenchRows({ pageCount: purchaseWorkbenchPage.value }),
      loadSupplierExceptionTodos(),
      loadQualityDispatchTodos(),
      loadDrawingAnomalyTodos(),
      isPurchaseManager.value ? loadApprovalInbox() : Promise.resolve()
    ])
    if (!purchaseWorkbenchSummaryV2Enabled.value) {
      purchaseWorkbenchSourceRows.value = workbenchResult.sourceRows
      purchaseWorkbenchPage.value = workbenchResult.page
      purchaseWorkbenchHasMore.value = workbenchResult.hasMore
      erpTodoRows.value = workbenchResult.rows
      syncWorkbenchGroupExpansion(groupPurchaseWorkbenchRows(erpTodoRows.value))
      loadExpandedPurchaseQuoteDetails(erpTodoRows.value)
    }
    todoError.value = ''
  } catch (error) {
    if ([401, 403].includes(Number(error?.statusCode))) stopTodoAutoRefresh()
    const message = workbenchRequestErrorMessage(error, '采购待办刷新失败')
    todoError.value = erpTodoRows.value.length ? `${message}已保留当前列表。` : message
  } finally {
    workbenchRefreshInFlight = false
  }
}

function purchaseWorkbenchPageIsActive() {
  try {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
    const currentPage = pages[pages.length - 1]
    const route = firstText(currentPage?.route, currentPage?.$page?.route, currentPage?.$page?.fullPath)
      .replace(/^\//, '')
      .split('?')[0]
    return route === PURCHASE_WORKBENCH_PAGE_ROUTE
  } catch (_) {
    return false
  }
}

function stopTodoAutoRefresh() {
  purchaseTodoSummaryPanel.value?.stopPolling?.()
  if (workbenchRefreshTimer !== null) {
    clearInterval(workbenchRefreshTimer)
    workbenchRefreshTimer = null
  }
}

function startTodoAutoRefresh() {
  stopTodoAutoRefresh()
  if (purchaseWorkbenchSummaryV2Enabled.value) {
    purchaseTodoSummaryPanel.value?.startPolling?.()
    return
  }
  workbenchRefreshTimer = setInterval(() => {
    if (!purchaseWorkbenchPageIsActive()) {
      stopTodoAutoRefresh()
      return
    }
    void refreshPurchaseWorkbench()
  }, PURCHASE_WORKBENCH_REFRESH_INTERVAL)
}

async function loadTraces() {
  traceLoading.value = true
  traceError.value = ''
  try {
    const res = isOutsourceOnlyBuyer.value
      ? await outsourceScopeApi.listFlowTraces({
          q: traceQuery.value || null,
          limit: traceQuery.value ? 80 : 160
        })
      : await purchaseAiWorkbenchApi.listProcurementTraces({
          q: traceQuery.value || null,
          role_key: roleKey.value,
          limit: traceQuery.value ? 80 : 160,
          completed_only: true,
          search_payload: false,
          include_reconcile: traceView.value !== 'active',
          reconcile_only: traceView.value === 'reconciled',
          shipment_status: traceShipmentStatus.value === 'all' ? null : traceShipmentStatus.value
        })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '订单中心加载失败')
    traceRows.value = isOutsourceOnlyBuyer.value
      ? normalizeList(res.data).map(normalizeScopedOutsourceTrace)
      : normalizeList(res.data)
    if (!selectedTraceKey.value && traceRows.value[0]) selectedTraceKey.value = traceKey(traceRows.value[0])
    const firstGroup = groupTracesByMold(traceRows.value)[0]
    if (firstGroup && expandedTraceGroups.value[firstGroup.key] === undefined) {
      expandedTraceGroups.value = { ...expandedTraceGroups.value, [firstGroup.key]: true }
    }
    markVisibleTracesRead()
  } catch (error) {
    traceError.value = error?.message || '订单中心加载失败'
    traceRows.value = []
  } finally {
    traceLoading.value = false
  }
}

function markVisibleTracesRead() {
  if (traceView.value === 'reconciled' || traceQuery.value) return
  if (!traceRows.value.some(traceUnreadForRole)) return
  purchaseAiWorkbenchApi.markProcurementTracesRead({ role_key: roleKey.value })
}

function traceUnreadForRole(trace = {}) {
  if (trace.unread === true || trace.isUnread === true || trace.is_unread === true) return true
  if (Math.max(Number(trace.unread_count || trace.unreadCount || 0) || 0, 0) > 0) return true
  return normalizeList(trace.unreadRoles || trace.unread_roles).includes(roleKey.value)
}

function applyTraceQuery() {
  traceQuery.value = traceQueryDraft.value.trim()
  selectedTraceKey.value = ''
  loadTraces()
}

function setTraceView(value) {
  if (traceView.value === value) return
  traceView.value = value
  selectedTraceKey.value = ''
  loadTraces()
}

function setTraceShipmentStatus(value) {
  if (traceShipmentStatus.value === value) return
  traceShipmentStatus.value = value
  selectedTraceKey.value = ''
  loadTraces()
}

function groupTracesByMold(rows = []) {
  const groups = new Map()
  rows.forEach((trace) => {
    const moldNo = traceMoldNo(trace)
    const key = `mold:${moldNo}`
    const group = groups.get(key) || { key, moldNo, traces: [] }
    group.traces.push(trace)
    groups.set(key, group)
  })
  return Array.from(groups.values()).map((group) => ({
    ...group,
    partyGroups: groupTracesByParty(group.traces)
  }))
}

function groupTracesByParty(rows = []) {
  const groups = new Map()
  rows.forEach((trace) => {
    const kind = tracePartyKind(trace)
    const name = tracePartyName(trace)
    const key = `${kind}:${name}`
    const label = name === '未关联对象' ? name : `${kind}：${name}`
    const group = groups.get(key) || { key, label, traces: [] }
    group.traces.push(trace)
    groups.set(key, group)
  })
  return Array.from(groups.values())
}

function traceKey(trace = {}) {
  return firstText(trace.trace_key, trace.id, trace.key, traceOrderTitle(trace))
}

function traceIdentifiers(trace = {}) {
  const payload = traceLatestPayload(trace)
  const identifiers = record(trace.identifiers)
  return {
    ...payload,
    ...Object.fromEntries(Object.entries(identifiers).filter(([, value]) => value !== undefined && value !== null && value !== ''))
  }
}

function traceLatestPayload(trace = {}) {
  const merged = { ...record(trace.payload) }
  traceEvents(trace).forEach((event) => {
    Object.entries(record(event.payload)).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') merged[key] = value
    })
  })
  return merged
}

function traceIsReconcileCompleted(trace = {}) {
  const event = currentTraceEvent(trace)
  const payload = traceLatestPayload(trace)
  return firstText(
    trace.current_stage,
    event.stage,
    payload.entryType,
    payload.entry_type,
    payload.businessStage,
    payload.business_stage
  ).toLowerCase().includes('reconcile')
}

function traceMoldNo(trace = {}) {
  const ids = traceIdentifiers(trace)
  return displayValue(
    firstText(ids.moldNo, ids.mold_no, trace.moldNo, trace.mold_no, trace.events?.slice?.(-1)?.[0]?.mold_no),
    '未关联模号'
  )
}

function traceOrderTitle(trace = {}) {
  const ids = traceIdentifiers(trace)
  return displayValue(
    firstText(ids.orderNo, ids.order_no, ids.projectNo, ids.project_no, ids.requestNo, ids.request_no, trace.orderNo, trace.requestNo, trace.trace_key),
    '流程单据'
  )
}

function traceOrderType(trace = {}) {
  const ids = traceIdentifiers(trace)
  if (firstText(ids.orderNo, ids.order_no)) return '订单'
  if (firstText(ids.projectNo, ids.project_no)) return '委外项目'
  if (firstText(ids.requestNo, ids.request_no)) return '采购申请'
  return '流程单据'
}

function traceSecondary(trace = {}) {
  const ids = traceIdentifiers(trace)
  const part = firstText(ids.partNo, ids.part_no)
  const req = firstText(ids.requestNo, ids.request_no)
  const project = firstText(ids.projectNo, ids.project_no)
  const supplier = tracePartyName(trace)
  return [
    part ? `零件 ${part}` : '',
    project && traceOrderType(trace) !== '委外项目' ? `项目 ${project}` : '',
    supplier && supplier !== '未关联对象' ? supplier : '',
    traceIsReconcileCompleted(trace) ? '已完成对账' : '',
    req && traceOrderType(trace) === '订单' ? `申请 ${req}` : ''
  ].filter(Boolean).join(' / ')
}

function tracePartyKind(trace = {}) {
  const ids = traceIdentifiers(trace)
  const role = firstText(trace.responsible_role, trace.current_responsible_role, currentTraceEvent(trace).responsible_role)
  if (firstText(ids.processorName, ids.processor_name)) return '加工商'
  if (role === 'supplier' || firstText(ids.supplierName, ids.supplier_name, trace.supplierName)) return '供应商'
  if (role === 'warehouse_user') return '仓库'
  if (role === 'design_user') return '设计'
  return '采购'
}

function tracePartyName(trace = {}) {
  const ids = traceIdentifiers(trace)
  return displayValue(
    firstText(
      ids.supplierName,
      ids.supplier_name,
      ids.processorName,
      ids.processor_name,
      ids.partnerName,
      ids.partner_name,
      trace.supplierName,
      trace.supplier_name,
      trace.partnerName,
      trace.partner_name
    ),
    '未关联对象'
  )
}

function traceEvents(trace = {}) {
  return Array.isArray(trace.events) ? trace.events : []
}

function currentTraceEvent(trace = {}) {
  const rows = traceEvents(trace).filter((event) => !['erp_callback_pending', 'erp_callback_retry', 'erp_callback_sent'].includes(event.stage))
  return rows[rows.length - 1] || traceEvents(trace)[traceEvents(trace).length - 1] || {}
}

function traceDisplayState(trace = {}) {
  const event = currentTraceEvent(trace)
  const reconcileCompleted = traceIsReconcileCompleted(trace)
  const statusLabel = reconcileCompleted
    ? firstText(trace.current_status_label, event.next_action, '已完成对账')
    : firstText(event.status_label, trace.current_status_label, '状态已更新')
  const blocker = firstText(event.blocker, trace.blocker)
  const nextAction = blocker || firstText(event.next_action, trace.next_action, roleLabel(event.responsible_role || trace.responsible_role))
  return { statusLabel, actionText: nextAction, actionKind: blocker ? 'blocker' : 'next' }
}

function traceStatus(trace = {}) {
  return traceDisplayState(trace).statusLabel
}

function traceAction(trace = {}) {
  return traceDisplayState(trace).actionText
}

function traceIdentifierItems(trace = {}) {
  const ids = traceIdentifiers(trace)
  const supplier = tracePartyName(trace)
  const reconcileLabel = traceIsReconcileCompleted(trace)
    ? firstText(trace.current_status_label, currentTraceEvent(trace).next_action, '已完成对账')
    : ''
  return [
    { key: 'project', label: '项目', value: firstText(ids.projectNo, ids.project_no) },
    { key: 'mold', label: '模号', value: firstText(ids.moldNo, ids.mold_no) },
    { key: 'part', label: '零件', value: firstText(ids.partNo, ids.part_no) },
    { key: 'request', label: '申请', value: firstText(ids.requestNo, ids.request_no) },
    { key: 'order', label: '订单', value: firstText(ids.orderNo, ids.order_no) },
    { key: 'supplier', label: '供应商', value: supplier === '未关联对象' ? '' : supplier },
    { key: 'inquiry', label: '询价单', value: firstText(ids.inquiryId, ids.inquiry_id) },
    { key: 'stage', label: '流程阶段', value: firstText(ids.orchestrationStageLabel, ids.orchestration_stage_label) },
    { key: 'statement', label: '对账单', value: firstText(ids.statementNo, ids.statement_no) },
    { key: 'reconcile', label: '对账状态', value: reconcileLabel }
  ].filter((item) => item.value)
}

function traceTimeline(trace = {}) {
  const seen = new Set()
  return [...traceEvents(trace)].reverse().map((event) => {
    const label = firstText(event.status_label)
    const key = `${event.stage}:${label}:${event.occurred_at}`
    if (!label || seen.has(key)) return null
    seen.add(key)
    return {
      id: firstText(event.id, key),
      label,
      actionText: firstText(event.blocker, event.next_action),
      time: formatTime(event.occurred_at)
    }
  }).filter(Boolean).slice(0, 5)
}

function roleLabel(roleKey = '') {
  if (roleKey === 'purchase_user') return '采购人员处理'
  if (roleKey === 'purchase_manager') return '采购主管处理'
  if (roleKey === 'supplier') return '供应商处理'
  if (roleKey === 'warehouse_user') return '仓库处理'
  if (roleKey === 'design_user') return '设计人员处理'
  return '等待下一步'
}

function toggleTraceGroup(key) {
  expandedTraceGroups.value = { ...expandedTraceGroups.value, [key]: !expandedTraceGroups.value[key] }
}

function selectTrace(trace) {
  selectedTraceKey.value = traceKey(trace)
}

function openTodo() {
  closeSessionDrawer()
  currentMode.value = 'todo'
  sessionId.value = ''
  messages.value = []
  loadTodoPage({ preserveExpansion: true })
}

function openOrderCenter() {
  closeSessionDrawer()
  currentMode.value = 'orderCenter'
  sessionId.value = ''
  messages.value = []
  if (!traceRows.value.length) loadTraces()
}

function startNewChat() {
  closeSessionDrawer()
  currentMode.value = 'chat'
  sessionId.value = ''
  messages.value = []
  inputText.value = ''
  sessionState.value = {}
}

function sendSuggestedPrompt(prompt) {
  inputText.value = prompt
}

function fillTodoPrompt(todo) {
  currentMode.value = 'chat'
  inputText.value = `${todoTitle(todo)} ${todoRequestNo(todo) || todoPurchaseOrderNo(todo)} 请帮我处理下一步`
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || sending.value) return
  sending.value = true
  inputText.value = ''
  currentMode.value = 'chat'
  if (!sessionId.value) messages.value = []
  messages.value.push({ role: 'user', content, createdAt: new Date().toISOString(), widgets: [] })
  scrollToBottom()
  try {
    let id = await ensureCurrentSession(content.slice(0, 30) || `${roleLabelText.value}对话`)
    if (!id) return
    let res = isPurchaseManager.value
      ? await purchaseManagerAiConversationApi.sendMessage(id, content, [], { activeRoleKey: roleKey.value })
      : await purchaseAiWorkbenchApi.sendMessage(id, content, [], { activeRoleKey: roleKey.value })
    if (res.code !== API_CODE_SUCCESS && isSessionNotFoundError(res)) {
      sessionId.value = ''
      id = await ensureCurrentSession(content.slice(0, 30) || `${roleLabelText.value}对话`)
      if (!id) return
      res = isPurchaseManager.value
        ? await purchaseManagerAiConversationApi.sendMessage(id, content, [], { activeRoleKey: roleKey.value })
        : await purchaseAiWorkbenchApi.sendMessage(id, content, [], { activeRoleKey: roleKey.value })
    }
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || 'AI 回复失败')
    const sessionRes = isPurchaseManager.value
      ? await purchaseManagerAiConversationApi.getSession(id)
      : await purchaseAiWorkbenchApi.getSession(id)
    if (sessionRes.code === API_CODE_SUCCESS) applySession(sessionRes)
    upsertLocalSession({
      sessionId: id,
      title: content.slice(0, 30) || `${roleLabelText.value}对话`,
      updatedAt: new Date().toISOString()
    })
  } catch (error) {
    toast.showErrorToast(error?.message || '发送失败')
  } finally {
    sending.value = false
  }
}

function openStatusPopup() {
  statusPopup.value?.open('center')
}

function closeStatusPopup() {
  statusPopup.value?.close()
}

function openInventoryPopup() {
  inventoryPopup.value?.open('center')
}

function closeInventoryPopup() {
  inventoryPopup.value?.close()
}

function openExceptionPopup() {
  exceptionPopup.value?.open('center')
}

function closeExceptionPopup() {
  exceptionPopup.value?.close()
}

function onStatusShipmentChange(event) {
  statusShipmentIndex.value = Number(event.detail.value || 0)
}

async function submitStatusQuery() {
  if (statusQuerying.value) return
  const q = statusQuery.value.trim()
  if (!q) {
    statusQueryResult.value = null
    statusQueryError.value = '请输入模具号、申请单或订单号'
    return
  }
  statusQuerying.value = true
  statusQueryError.value = ''
  try {
    const res = await purchaseAiWorkbenchApi.queryProcurementStatus({
      query: q,
      shipmentStatus: selectedStatusShipment.value.value
    })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '采购状态查询失败')
    statusQueryResult.value = res.data || { orders: [] }
  } catch (error) {
    statusQueryResult.value = null
    statusQueryError.value = error?.message || '采购状态查询失败'
  } finally {
    statusQuerying.value = false
  }
}

function submitInventoryQuery() {
  const q = inventoryQuery.value.trim()
  if (q) {
    closeInventoryPopup()
    inputText.value = `${q} 库存查询`
    sendMessage()
  }
}

function onExceptionTypeChange(event) {
  exceptionTypeIndex.value = Number(event.detail.value || 0)
}

function onExceptionLevelChange(event) {
  exceptionLevelIndex.value = Number(event.detail.value || 0)
}

async function submitExceptionReport() {
  const payload = buildExceptionPayload(exceptionForm.value)
  if (!payload.type || !payload.description) {
    toast.showErrorToast('异常类型和异常描述不能为空。')
    return
  }
  exceptionSubmitting.value = true
  try {
    const res = await purchaseAiWorkbenchApi.submitProcurementExceptionReport(payload)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '采购异常上报失败')
    closeExceptionPopup()
    appendExceptionResultMessage(payload, res.data)
    exceptionForm.value = defaultExceptionForm()
    toast.showSuccessToast('采购异常已提交')
  } catch (error) {
    toast.showErrorToast(error?.message || '采购异常上报失败')
  } finally {
    exceptionSubmitting.value = false
  }
}

function defaultExceptionForm() {
  return {
    purchaseOrderNo: '',
    requestNo: '',
    projectNo: '',
    moldNo: '',
    partNo: '',
    affectedResource: '',
    affectedQty: '',
    unit: '件',
    description: ''
  }
}

function buildExceptionPayload(values = {}) {
  const relatedDocNo = firstText(values.purchaseOrderNo, values.relatedDocNo)
  const requestNo = firstText(values.requestNo, values.request_no)
  const moldNo = firstText(values.moldNo, values.mold_no)
  const partNo = firstText(values.partNo, values.part_no)
  return cleanRecord({
    sourceType: 'purchase',
    sourceModule: '采购执行',
    type: selectedExceptionType.value.value,
    level: selectedExceptionLevel.value.value,
    handleType: 'manual_followup',
    relatedDocType: relatedDocNo ? 'purchase_order' : 'manual_record',
    relatedDocNo,
    requestNo,
    projectNo: firstText(values.projectNo),
    moldNo,
    partId: partNo,
    partNo,
    objectType: partNo ? 'part' : undefined,
    objectNo: partNo || moldNo || relatedDocNo || requestNo || undefined,
    affectedQty: numberValue(values.affectedQty),
    unit: firstText(values.unit, '件'),
    affectedResource: firstText(values.affectedResource),
    ownerDept: '采购',
    description: firstText(values.description),
    needRepair: 0,
    needRemold: 0,
    needPlan: 0
  })
}

function appendExceptionResultMessage(payload, result = {}) {
  currentMode.value = 'chat'
  const data = record(result?.data || result)
  const exceptionId = firstText(data.id, data.exceptionId, data.exception_id, data.displayNo, data.display_no)
  messages.value.push({
    role: 'assistant',
    content: '采购异常已上报成功。',
    createdAt: new Date().toISOString(),
    widgets: [{
      type: 'management.exception_report.result',
      title: '采购异常上报结果',
      subtitle: '已提交到 management-system 采购异常管理',
      badges: ['已提交', '采购异常'],
      stats: [
        { label: '异常类型', value: optionLabel(exceptionTypeOptions, payload.type) },
        { label: '严重程度', value: optionLabel(exceptionLevelOptions, payload.level) },
        { label: '采购单号', value: payload.relatedDocNo || '-' },
        { label: '申请单号', value: payload.requestNo || '-' },
        { label: '模具/零件', value: [payload.moldNo, payload.partNo].filter(Boolean).join(' / ') || '-' },
        exceptionId ? { label: '异常编号', value: exceptionId } : null
      ].filter(Boolean)
    }]
  })
  scrollToBottom()
}

function widgetKey(widget = {}, index = 0) {
  return firstText(widget.id, widget.type, `${index}`)
}

function widgetTitle(widget = {}) {
  const data = record(widget.data)
  return displayValue(firstText(widget.title, data.title, widget.type), '业务卡片')
}

function widgetSubtitle(widget = {}) {
  const data = record(widget.data)
  return firstText(widget.subtitle, data.subtitle, widget.message, data.message)
}

function widgetBadges(widget = {}) {
  if (isProcurementAmountTreeWidget(widget)) return ['实时数据']
  const data = record(widget.data)
  return uniqueTexts([
    ...normalizeList(widget.badges),
    ...normalizeList(data.badges),
    widget.status,
    data.status
  ]).slice(0, 6)
}

function widgetStats(widget = {}) {
  const data = record(widget.data)
  const rows = normalizeList(widget.stats || data.stats || widget.items || data.items)
  if (rows.length) {
    return rows.map((row, index) => {
      const item = record(row)
      return {
        label: firstText(item.label, item.name, item.key, `字段 ${index + 1}`),
        value: displayValue(firstText(item.value, item.text, item.content))
      }
    }).slice(0, 8)
  }
  const source = { ...data, ...record(widget.values) }
  return Object.keys(source)
    .filter((key) => !['title', 'subtitle', 'badges', 'items', 'stats', 'rows'].includes(key))
    .slice(0, 6)
    .map((key) => ({ label: key, value: displayValue(firstText(source[key])) }))
}

function widgetActionValue(widget = {}) {
  const data = record(widget.data)
  const value = firstText(widget.action, widget.actionKey, widget.nextAction, data.action, data.actionKey, data.nextAction, data.next_action).toLowerCase()
  const aliases = {
    inquiry: 'publish_inquiry',
    publish: 'publish_inquiry',
    publish_inquiry: 'publish_inquiry',
    followup: 'remind_quote',
    remind: 'remind_quote',
    remind_quote: 'remind_quote',
    order: 'submit_quotes',
    submit_quotes: 'submit_quotes',
    price_approval: 'price_approval'
  }
  return aliases[value] || ''
}

function isProcurementAmountTreeWidget(widget = {}) {
  return firstText(widget.type, widget.widgetType, widget.widget_type).toLowerCase() === 'procurement.amount.tree'
}

function widgetActionLabel(widget = {}) {
  if (isProcurementAmountTreeWidget(widget)) return '查看明细'
  const action = widgetActionValue(widget)
  if (action === 'publish_inquiry') return '发布询价'
  if (action === 'remind_quote') return '提醒报价'
  if (action === 'submit_quotes') return '报价比选'
  if (action === 'price_approval') return '提交价格审批'
  return '去处理'
}

function widgetTodoTarget(widget = {}) {
  const data = record(widget.data)
  const requestId = firstText(widget.requestId, widget.request_id, data.requestId, data.request_id, data.purchaseRequestId)
  const purchaseOrderId = firstText(widget.purchaseOrderId, widget.purchase_order_id, widget.orderId, widget.order_id, data.purchaseOrderId, data.purchase_order_id, data.orderId, data.order_id)
  const groupId = firstText(widget.groupId, widget.group_id, data.groupId, data.group_id)
  return erpTodoRows.value.find((row) => {
    if (requestId && todoRequestId(row) === requestId) return true
    if (purchaseOrderId && todoPurchaseOrderId(row) === purchaseOrderId) return true
    return Boolean(groupId && todoGroupId(row) === groupId)
  }) || null
}

function handleWidgetAction(widget = {}) {
  if (isProcurementAmountTreeWidget(widget)) {
    amountTreePopup.value?.open(widget)
    return
  }
  const target = widgetTodoTarget(widget)
  const action = widgetActionValue(widget)
  if (target && action && todoActions(target).some((item) => item.value === action)) {
    handleTodoAction(target, action)
    return
  }
  if (target) {
    openPurchaseWorkbenchRow(target)
    return
  }
  openTodo()
}

function aiUiActionType(action = {}) {
  return firstText(action.actionType, action.action_type, action.type).toLowerCase()
}

function awardPromisedDeliveryDate(action = {}, message = {}) {
  const payload = record(action.payload)
  const routeQuery = record(action.routeQuery || action.route_query || payload.routeQuery || payload.route_query)
  const actionValues = record(action.values || action.draftData || action.draft_data)
  const payloadValues = record(payload.values || payload.draftData || payload.draft_data)
  const directValue = firstText(
    routeQuery.promisedDeliveryDate,
    routeQuery.promised_delivery_date,
    routeQuery.quoteDeliveryDate,
    routeQuery.quote_delivery_date,
    routeQuery.deliveryDate,
    routeQuery.delivery_date,
    actionValues.promisedDeliveryDate,
    actionValues.promised_delivery_date,
    actionValues.quoteDeliveryDate,
    actionValues.quote_delivery_date,
    actionValues.deliveryDate,
    actionValues.delivery_date,
    payloadValues.promisedDeliveryDate,
    payloadValues.promised_delivery_date,
    payload.promisedDeliveryDate,
    payload.promised_delivery_date,
    action.promisedDeliveryDate,
    action.promised_delivery_date
  )
  if (directValue) return directValue.slice(0, 10)
  const content = firstText(message.content, message.text, message.message)
  const matched = content.match(/(?:承诺交期|承诺交付日期|承诺交付日|交期)[：:\s]*([12]\d{3}-\d{2}-\d{2})/)
  return matched?.[1] || ''
}

function buildInlineAwardInteraction(action = {}, message = {}) {
  if (aiUiActionType(action) !== 'outsource.award.open' || !isOutsourceOnlyBuyer.value) return null
  const payload = record(action.payload)
  const routeQuery = record(action.routeQuery || action.route_query || payload.routeQuery || payload.route_query)
  const values = cleanRecord({
    ...routeQuery,
    ...record(action.values || action.draftData || action.draft_data),
    ...record(payload.values || payload.draftData || payload.draft_data),
    projectNo: firstText(routeQuery.projectNo, routeQuery.project_no, action.projectNo, action.project_no, payload.projectNo, payload.project_no),
    inquiryId: firstText(routeQuery.inquiryId, routeQuery.inquiry_id, action.inquiryId, action.inquiry_id, payload.inquiryId, payload.inquiry_id),
    quotationId: firstText(routeQuery.quotationId, routeQuery.quotation_id, action.quotationId, action.quotation_id, payload.quotationId, payload.quotation_id),
    supplierName: firstText(routeQuery.supplierName, routeQuery.supplier_name, action.supplierName, action.supplier_name, payload.supplierName, payload.supplier_name),
    unitPrice: firstText(routeQuery.unitPrice, routeQuery.unit_price, action.unitPrice, action.unit_price, payload.unitPrice, payload.unit_price),
    promisedDeliveryDate: awardPromisedDeliveryDate(action, message)
  })
  const hasAwardTarget = Boolean(firstText(values.quotationId, values.quotation_id, values.inquiryId, values.inquiry_id, values.projectNo, values.project_no))
  if (!hasAwardTarget) return null
  const title = firstText(action.title, action.label, values.projectNo ? `提交定标审批 ${values.projectNo}` : '提交定标审批')
  return normalizeOutsourceInteraction({
    id: firstText(action.id, action.key, `inline-award-${firstText(values.quotationId, values.inquiryId, values.projectNo)}`),
    title,
    message: firstText(action.description, '请在对话中确认审批人后提交，不再跳转 ERP 页面。'),
    actionType: 'outsource.award.confirm',
    riskLevel: firstText(action.riskLevel, action.risk_level, 'medium'),
    submitLabel: '提交委外下单审批',
    values
  })
}

function attachInlineInteractionToMessage(messageIndex, interaction, message = null) {
  const targetIndex = messageIndex >= 0 ? messageIndex : messages.value.findIndex((item) => item === message)
  if (!interaction || targetIndex < 0 || !messages.value[targetIndex]) return false
  const rows = [...messages.value]
  const current = rows[targetIndex]
  rows[targetIndex] = {
    ...current,
    uiActions: normalizeList(current.uiActions).filter((item) => aiUiActionType(item) !== 'outsource.award.open'),
    interaction
  }
  messages.value = rows
  return true
}

async function handleAiUiAction(action = {}, message = null, messageIndex = -1) {
  const actionType = aiUiActionType(action)
  if ([
    'outsource.buyer_quote.open',
    'outsource.buyer_quote.submit',
    'outsource.buyer_quote.save',
    'outsource.buyer_quote.send',
    'outsource.final_price.open',
    'outsource.final_price.submit'
  ].includes(actionType)) {
    if (!isOutsourceOnlyBuyer.value) {
      toast.showErrorToast('当前账号无委外采购价格处理权限。')
      return
    }
    await nextTick()
    if (!buyerQuoteTodoPanel.value?.openAction) {
      toast.showErrorToast('委外采购价格待办尚未就绪，请稍后重试。')
      return
    }
    await buyerQuoteTodoPanel.value.openAction(actionType, action)
    return
  }
  const inlineAwardInteraction = buildInlineAwardInteraction(action, message)
  if (inlineAwardInteraction && attachInlineInteractionToMessage(messageIndex, inlineAwardInteraction, message)) {
    await nextTick()
    scrollToBottom()
    return
  }
  const result = await executeAiAction({
    roleKey: 'purchase_user',
    sessionId: sessionId.value,
    action,
    sendPrompt: async (prompt) => {
      inputText.value = firstText(prompt)
      await sendMessage()
    }
  })
  if (!result.handled) {
    if (result.error) toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE)
    else toast.showToast(AI_ACTION_FALLBACK_MESSAGE)
  }
}

async function handleNotificationOpen(notification = {}) {
  const type = notificationType(notification).toLowerCase()
  if (['outsource_order_approval_pending', 'purchase_approval_todo'].includes(type)) {
    toast.showToast('该审批由采购主管在采购主管 AI 页面处理。')
    return
  }
  if (!priceApprovalApproverId.value) {
    toast.showErrorToast('请选择价格审批人。')
    return
  }
  const outsourceAction = OUTSOURCE_TODO_ACTIONS[type]
  if (outsourceAction) {
    await handleAiUiAction({
      actionType: outsourceAction,
      payload: notificationPayload(notification)
    })
    return
  }
  const result = await openAiNotification(notification, {
    roleKey: 'purchase_user',
    sessionId: sessionId.value
  })
  if (!result.handled) toast.showToast(AI_ACTION_FALLBACK_MESSAGE)
}

function openSessionDrawer() {
  loadLocalSessions()
  loadProjectTree()
  sessionDrawer.value?.open('left')
}

function closeSessionDrawer() {
  sessionDrawer.value?.close()
}

async function loadLocalSessions() {
  historyLoading.value = true
  try {
    const storedRows = normalizeList(uni.getStorageSync(localSessionsKey.value))
    const res = await purchaseAiWorkbenchApi.listSidebarSessionSummaries(roleKey.value)
    const remoteRows = res.code === API_CODE_SUCCESS ? normalizeList(res.data) : []
    const projectSessionIds = new Set(
      remoteRows
        .filter(isProcurementProjectSessionSummary)
        .map((item) => firstText(item.sessionId, item.session_id, item.id))
        .filter(Boolean)
    )
    const stored = storedRows
      .filter((item) => !item.isProjectBusiness && !projectSessionIds.has(firstText(item.sessionId, item.session_id, item.id)))
      .map(normalizeSessionSummary)
    const remote = remoteRows
      .filter((item) => !isProcurementProjectSessionSummary(item))
      .map(normalizeSessionSummary)
    const merged = [...remote, ...stored].filter((item, index, rows) => (
      item.sessionId && rows.findIndex((row) => row.sessionId === item.sessionId) === index
    ))
    localSessions.value = merged
      .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
      .slice(0, 30)
    uni.setStorageSync(localSessionsKey.value, localSessions.value)
  } finally {
    historyLoading.value = false
  }
}

async function openProjectBusinessSession(payload = {}) {
  const key = firstText(payload.key, payload.node?.key)
  if (!key || projectOpeningKey.value) return
  projectOpeningKey.value = key
  loading.value = true
  try {
    const opened = await procurementProjectTreeApi.openBusinessSession({
      roleKey: roleKey.value,
      node: payload.node,
      context: payload.context,
      title: payload.title
    })
    if (opened.code !== API_CODE_SUCCESS) throw new Error(opened.message || '打开项目业务会话失败')
    const id = firstText(opened.data?.sessionId, opened.data?.session?.sessionId, opened.data?.session?.id)
    if (!id) throw new Error('项目业务会话缺少会话编号')
    const sessionRes = isPurchaseManager.value
      ? await purchaseManagerAiConversationApi.getSession(id)
      : await purchaseAiWorkbenchApi.getSession(id)
    if (sessionRes.code !== API_CODE_SUCCESS) throw new Error(sessionRes.message || '加载项目业务会话失败')
    closeSessionDrawer()
    currentMode.value = 'chat'
    sessionId.value = id
    applySession(sessionRes)
    await loadProjectTree(true)
  } catch (error) {
    toast.showErrorToast(error?.message || '打开项目业务会话失败')
  } finally {
    projectOpeningKey.value = ''
    loading.value = false
  }
}

async function openHistorySession(item = {}) {
  if (!item.sessionId) return
  closeSessionDrawer()
  currentMode.value = 'chat'
  loading.value = true
  try {
    const res = isPurchaseManager.value
      ? await purchaseManagerAiConversationApi.getSession(item.sessionId)
      : await purchaseAiWorkbenchApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载历史会话失败')
    const loadedState = record(res.state || res.data?.state || res.data?.session?.state)
    const loadedRole = firstText(loadedState.roleResidentKey, loadedState.roleContextKey).toLowerCase()
    if (!canOpenPurchaseUserSessionState(loadedState)) {
      throw new Error('该会话不属于采购人员，已阻止打开。')
    }
    sessionId.value = item.sessionId
    applySession(res)
  } catch (error) {
    toast.showErrorToast(error?.message || '加载历史会话失败')
  } finally {
    loading.value = false
  }
}

function canOpenPurchaseUserSessionState(state = {}) {
  const loadedRole = firstText(state.roleResidentKey, state.roleContextKey).toLowerCase()
  if (!loadedRole || loadedRole === 'purchase_user') return true
  return isOutsourceOnlyBuyer.value &&
    loadedRole === 'outsource_manager' &&
    ['outsource_project', 'outsource_order'].includes(firstText(state.sessionKind, state.session_kind).toLowerCase())
}

async function deleteHistorySession(item = {}) {
  if (!item.sessionId) return
  const res = isPurchaseManager.value
    ? await purchaseManagerAiConversationApi.deleteSession(item.sessionId)
    : await purchaseAiWorkbenchApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '删除历史会话失败')
    return
  }
  localSessions.value = localSessions.value.filter((session) => session.sessionId !== item.sessionId)
  uni.setStorageSync(localSessionsKey.value, localSessions.value)
  if (sessionId.value === item.sessionId) startNewChat()
}

function upsertLocalSession(session) {
  const normalized = normalizeSessionSummary(session)
  if (!normalized.sessionId) return
  localSessions.value = [normalized, ...localSessions.value.filter((item) => item.sessionId !== normalized.sessionId)].slice(0, 30)
  uni.setStorageSync(localSessionsKey.value, localSessions.value)
}

function normalizeSessionSummary(session = {}) {
  const updatedAt = firstText(session.lastConversationAt, session.last_conversation_at, session.lastMessageAt, session.last_message_at, session.updatedAt, session.updated_at, session.createdAt, session.created_at, new Date().toISOString())
  return {
    sessionId: firstText(session.sessionId, session.session_id, session.id),
    title: firstText(session.title, session.name, `${roleLabelText.value}对话`),
    updatedAt,
    timeLabel: relativeTime(updatedAt),
    isProjectBusiness: isProcurementProjectSessionSummary(session)
  }
}

function relativeTime(value) {
  const diff = Date.now() - new Date(value || Date.now()).getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时`
  return `${Math.floor(diff / 86400000)} 天`
}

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

function messageKey(message, index) {
  return `${message.createdAt || index}-${index}`
}

function optionLabel(options, value) {
  return options.find((option) => option.value === value)?.label || firstText(value)
}

function numberValue(value) {
  const text = firstText(value)
  if (!text) return undefined
  const number = Number(text)
  return Number.isFinite(number) ? number : text
}

function cleanRecord(value = {}) {
  const result = {}
  Object.entries(value).forEach(([key, item]) => {
    if (item === undefined || item === null || item === '') return
    if (Array.isArray(item) && !item.length) return
    result[key] = item
  })
  return result
}

async function initializePurchaseAiPage() {
  if (initialized.value) return
  if (purchasePageInitialization) return purchasePageInitialization

  purchasePageInitialization = (async () => {
    const authorized = await procurementAiGuard(
      ['ai:procurementConversation:purchaseUser'],
      ['purchase_user']
    )
    if (!authorized) return
    initialized.value = true
    await loadProcurementContext()
    await loadTodoPage({ preserveExpansion: true })
    startTodoAutoRefresh()
    if (pendingDeepLinkPrompt.value) {
      startNewChat()
      inputText.value = pendingDeepLinkPrompt.value
      pendingDeepLinkPrompt.value = ''
    }
  })().finally(() => {
    purchasePageInitialization = null
  })

  return purchasePageInitialization
}
onLoad((options = {}) => {
  roleKey.value = 'purchase_user'
  restorePurchaseWorkbenchViewState()
  const supplierName = firstText(options.supplierName, options.supplier_name)
  const supplierId = firstText(options.supplier_id, options.supplierId)
  if (supplierName || supplierId) {
    pendingDeepLinkPrompt.value = `查看加工商${supplierName ? ` ${supplierName}` : ''}${supplierId ? `（ID ${supplierId}）` : ''}的委外项目、询价和交付风险`
  }
  loadLocalSessions()
})

onShow(() => {
  if (initialized.value) {
    startTodoAutoRefresh()
    return
  }
  void initializePurchaseAiPage()
})

onHide(() => {
  stopTodoAutoRefresh()
  stopWorkbenchMoldNoSearchTimer()
  if (purchaseWorkbenchViewStateTimer) {
    clearTimeout(purchaseWorkbenchViewStateTimer)
    purchaseWorkbenchViewStateTimer = null
  }
  persistPurchaseWorkbenchViewStateNow()
})
onUnload(() => {
  stopTodoAutoRefresh()
  stopWorkbenchMoldNoSearchTimer()
  if (purchaseWorkbenchViewStateTimer) {
    clearTimeout(purchaseWorkbenchViewStateTimer)
    purchaseWorkbenchViewStateTimer = null
  }
  persistPurchaseWorkbenchViewStateNow()
})
</script>

<style scoped>
.page {
  height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));
  min-height: 0;
  background: #f3f6fb;
  color: #0f172a;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.icon-btn,
.icon-refresh,
.drawer-close,
.popup-head button {
  margin: 0;
  padding: 0;
  border: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.chat-head {
  padding: 18rpx 20rpx;
  background: #fff;
  display: flex;
  align-items: center;
  gap: 16rpx;
  border-bottom: 1rpx solid #dbe4ef;
}
.icon-btn {
  width: 50rpx;
  height: 50rpx;
  background: transparent;
}
.chat-title-wrap {
  flex: 1;
  min-width: 0;
}
.chat-title {
  display: block;
  font-size: 31rpx;
  font-weight: 900;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.chat-subtitle {
  display: block;
  margin-top: 4rpx;
  color: #64748b;
  font-size: 23rpx;
}
.mode-tabs {
  padding: 14rpx 20rpx;
  background: #eef3f9;
  border-bottom: 1rpx solid #dbe4ef;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10rpx;
}
.mode-tab {
  height: 70rpx;
  margin: 0;
  padding: 0 8rpx;
  border: 0;
  border-radius: 14rpx;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
}
.mode-tab text {
  font-size: 24rpx;
  font-weight: 900;
}
.mode-tab.active {
  background: #dbe7f6;
}
.content-scroll {
  flex: 1;
  height: 0;
}
.content-inner {
  padding: 20rpx;
  box-sizing: border-box;
}
.normal-order-sheet-state {
  padding: 24rpx;
  border: 1rpx dashed #cbd5e1;
  border-radius: 14rpx;
  background: #fff;
  color: #475569;
  font-size: 24rpx;
  line-height: 1.5;
}
.normal-order-sheet-state.error {
  border-color: #fecaca;
  color: #b91c1c;
  background: #fff7f7;
}
.normal-order-sheet-retry {
  min-width: 148rpx;
  height: 62rpx;
  margin: 18rpx 0 0;
  padding: 0 20rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 12rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 23rpx;
  font-weight: 800;
}
.normal-order-sheet-actions {
  display: flex;
  gap: 14rpx;
  margin-top: 18rpx;
}
.normal-order-sheet-action {
  flex: 1;
  height: 68rpx;
  margin: 0;
  border: 1rpx solid #bfdbfe;
  border-radius: 12rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 24rpx;
  font-weight: 800;
}
.normal-order-sheet-action.danger {
  border-color: #fecaca;
  background: #fff1f2;
  color: #be123c;
}
.view-title {
  display: block;
  margin-bottom: 18rpx;
  font-size: 38rpx;
  font-weight: 900;
}
.manager-approval-panel {
  width: 100%;
  margin-bottom: 20rpx;
  padding: 18rpx;
  border: 1rpx solid #f3d49a;
  border-radius: 14rpx;
  background: #fffbeb;
  box-sizing: border-box;
}
.manager-approval-head,
.manager-approval-card,
.manager-approval-card-title,
.manager-approval-popup-head,
.manager-approval-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
}
.manager-approval-head,
.manager-approval-card,
.manager-approval-popup-head {
  justify-content: space-between;
}
.manager-approval-head > view,
.manager-approval-card-main,
.manager-approval-popup-head > view {
  flex: 1;
  min-width: 0;
}
.manager-approval-title,
.manager-approval-subtitle,
.manager-approval-card-main > text,
.manager-approval-popup-head text,
.manager-approval-detail-grid text {
  display: block;
}
.manager-approval-title {
  color: #92400e;
  font-size: 27rpx;
  font-weight: 900;
}
.manager-approval-subtitle {
  margin-top: 5rpx;
  color: #a16207;
  font-size: 20rpx;
}
.manager-approval-refresh {
  width: 56rpx;
  height: 56rpx;
  min-height: 56rpx;
  margin: 0 0 0 12rpx;
  padding: 0;
  border: 1rpx solid #f3d49a;
  border-radius: 12rpx;
  background: #fff;
}
.manager-approval-list {
  margin-top: 14rpx;
}
.manager-approval-card {
  width: 100%;
  min-height: 100rpx;
  margin: 10rpx 0 0;
  padding: 14rpx 16rpx;
  border: 1rpx solid #f3d49a;
  border-radius: 12rpx;
  background: #fff;
  text-align: left;
  box-sizing: border-box;
}
.manager-approval-card-title {
  justify-content: space-between;
}
.manager-approval-card-title text:first-child {
  color: #0f172a;
  font-size: 23rpx;
  font-weight: 900;
}
.manager-approval-card-title text:last-child {
  margin-left: 12rpx;
  padding: 4rpx 10rpx;
  border-radius: 999rpx;
  background: #fef3c7;
  color: #92400e;
  font-size: 18rpx;
}
.manager-approval-card-main > text {
  margin-top: 7rpx;
  color: #334155;
  font-size: 21rpx;
}
.manager-approval-meta {
  margin-top: 8rpx;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
}
.manager-approval-meta text {
  margin: 0 10rpx 4rpx 0;
  color: #64748b;
  font-size: 18rpx;
}
.manager-approval-state {
  margin-top: 14rpx;
  padding: 16rpx;
  border-radius: 10rpx;
  background: rgba(255,255,255,.72);
  color: #64748b;
  font-size: 21rpx;
}
.manager-approval-state.error {
  color: #b91c1c;
}
.manager-approval-state.empty {
  text-align: center;
}
.panel,
.trace-panel,
.composer-card {
  width: 100%;
  border: 1rpx solid #dbe4ef;
  border-radius: 14rpx;
  background: #fff;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.05);
  box-sizing: border-box;
  overflow: hidden;
}
.panel {
  margin-bottom: 20rpx;
}
.panel-head,
.trace-title-row {
  min-height: 88rpx;
  padding: 18rpx 22rpx;
  border-bottom: 1rpx solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  box-sizing: border-box;
}
.no-border {
  border-bottom: 0;
}
.panel-title {
  display: block;
  font-size: 28rpx;
  font-weight: 900;
}
.panel-subtitle {
  display: block;
  color: #64748b;
  font-size: 21rpx;
}
.panel-head > view:first-child {
  flex: 1;
  min-width: 0;
}
.panel-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10rpx;
  flex-shrink: 0;
}
.panel-actions .small-outline-btn {
  padding: 0 14rpx;
  font-size: 20rpx;
}
.todo-filter-tabs {
  padding: 14rpx 22rpx 0;
  display: flex;
  gap: 12rpx;
}
.todo-filter-tabs button {
  min-height: 54rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 999rpx;
  background: #fff;
  color: #64748b;
  font-size: 21rpx;
  font-weight: 800;
}
.todo-filter-tabs button.active {
  border-color: #2563eb;
  background: #eff6ff;
  color: #1d4ed8;
}
.todo-sync-panel {
  width: 100%;
  margin-bottom: 20rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 14rpx;
  background: #fff;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.05);
  box-sizing: border-box;
  overflow: hidden;
}
.supplier-exception-panel {
  border-color: #fecaca;
}
.synced-todo-list {
  width: 100%;
  min-width: 0;
  padding: 18rpx 22rpx;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14rpx;
  box-sizing: border-box;
}
.synced-todo-card {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  min-height: 168rpx;
  margin: 0;
  padding: 18rpx 20rpx 18rpx 24rpx;
  border: 1rpx solid #cbd5e1;
  border-left: 6rpx solid #0f172a;
  border-radius: 12rpx;
  background: #fff;
  display: grid;
  gap: 12rpx;
  text-align: left;
  box-sizing: border-box;
}
.synced-todo-card:active {
  background: #f8fafc;
}
.supplier-exception-card {
  border-left-color: #ef4444;
  overflow: hidden;
}
.supplier-exception-card.expanded {
  border-color: #f4c7c7;
  background: #fffdfd;
}
.supplier-exception-card-head {
  width: 100%;
  min-width: 0;
  display: grid;
  gap: 10rpx;
  box-sizing: border-box;
}
.supplier-exception-card-head-main {
  width: 100%;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.supplier-exception-card-title {
  flex: 1 1 0;
  min-width: 0;
  color: #0f172a;
  font-size: 27rpx;
  font-weight: 900;
  line-height: 1.3;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.supplier-exception-card-head-actions {
  max-width: 100%;
  display: flex;
  align-items: center;
  gap: 8rpx;
  flex-shrink: 0;
}
.supplier-exception-status-pill,
.supplier-exception-expand-pill {
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
  font-size: 20rpx;
  font-weight: 900;
}
.supplier-exception-status-pill {
  background: #dcfce7;
  color: #166534;
}
.supplier-exception-expand-pill {
  background: #eff6ff;
  color: #1d4ed8;
}
.supplier-exception-card-content {
  color: #0f172a;
  font-size: 23rpx;
  line-height: 1.55;
  word-break: break-word;
}
.supplier-exception-card-body {
  width: 100%;
  min-width: 0;
  padding-top: 16rpx;
  border-top: 1rpx solid #f4d4d7;
  display: grid;
  gap: 16rpx;
  box-sizing: border-box;
  overflow: hidden;
}
.supplier-exception-card-body > view,
.supplier-exception-card-body > label {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
}
.supplier-exception-next-action {
  justify-self: start;
  min-height: 42rpx;
  padding: 8rpx 14rpx;
  border-radius: 8rpx;
  background: #fff1f2;
  color: #be123c;
  font-size: 21rpx;
  font-weight: 900;
}
.supplier-exception-popup {
  max-height: 88vh;
  border-radius: 18rpx 18rpx 0 0;
  background: #fff;
  overflow: hidden;
}
.supplier-exception-popup-head {
  min-height: 94rpx;
  padding: 18rpx 22rpx;
  border-bottom: 1rpx solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  box-sizing: border-box;
}
.supplier-exception-popup-head > view {
  min-width: 0;
  display: grid;
  gap: 4rpx;
}
.supplier-exception-popup-head text:first-child {
  color: #0f172a;
  font-size: 28rpx;
  font-weight: 900;
}
.supplier-exception-popup-head text:last-child {
  color: #64748b;
  font-size: 22rpx;
  word-break: break-word;
}
.supplier-exception-popup-head button {
  width: 58rpx;
  height: 58rpx;
  margin: 0;
  padding: 0;
  border: 1rpx solid #e2e8f0;
  border-radius: 12rpx;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.supplier-exception-popup-scroll {
  max-height: 62vh;
  padding: 20rpx 22rpx;
  box-sizing: border-box;
}
.supplier-exception-popup-status {
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex-wrap: wrap;
  margin-bottom: 16rpx;
}
.supplier-exception-popup-status text {
  padding: 8rpx 14rpx;
  border-radius: 999rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 21rpx;
  font-weight: 900;
}
.supplier-exception-popup-status text:last-child {
  background: #f8fafc;
  color: #334155;
}
.supplier-exception-detail-grid {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  border: 1rpx solid #ead7d7;
  border-radius: 10rpx;
  box-sizing: border-box;
  overflow: hidden;
}
.supplier-exception-detail-grid view {
  width: 100%;
  min-width: 0;
  min-height: 58rpx;
  padding: 12rpx 14rpx;
  background: #fffafa;
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
  box-sizing: border-box;
}
.supplier-exception-detail-grid view + view {
  border-top: 1rpx solid #f1e4e4;
}
.supplier-exception-detail-grid text:first-child {
  width: 132rpx;
  flex: 0 0 132rpx;
  color: #64748b;
  font-size: 21rpx;
}
.supplier-exception-detail-grid text:last-child {
  flex: 1;
  min-width: 0;
  color: #0f172a;
  font-size: 22rpx;
  font-weight: 800;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.supplier-exception-detail-section,
.supplier-exception-line-list,
.supplier-exception-archive-field,
.supplier-exception-pending-note {
  margin-top: 16rpx;
}
.supplier-exception-detail-section {
  width: 100%;
  min-width: 0;
  display: grid;
  gap: 8rpx;
  box-sizing: border-box;
}
.supplier-exception-detail-section > text:first-child,
.supplier-exception-line-list > text:first-child,
.supplier-exception-archive-field > text {
  color: #334155;
  font-size: 22rpx;
  font-weight: 900;
}
.supplier-exception-detail-section > text:last-child {
  display: block;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  padding: 14rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 10rpx;
  color: #0f172a;
  font-size: 22rpx;
  line-height: 1.55;
  box-sizing: border-box;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.supplier-exception-line-list {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  box-sizing: border-box;
  overflow: hidden;
}
.supplier-exception-line-list > text:first-child {
  display: block;
  padding: 14rpx;
  background: #f8fafc;
}
.supplier-exception-line-list view {
  width: 100%;
  min-width: 0;
  padding: 14rpx;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12rpx;
  color: #334155;
  font-size: 21rpx;
  box-sizing: border-box;
}
.supplier-exception-line-list view + view {
  border-top: 1rpx solid #e2e8f0;
}
.supplier-exception-line-list view text:first-child {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.supplier-exception-line-list view text:last-child {
  flex-shrink: 0;
  color: #0f172a;
  font-weight: 900;
}
.supplier-exception-line-list view .supplier-exception-line-summary {
  flex: 1;
  min-width: 0;
  color: #475569;
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1.5;
  text-align: right;
  white-space: normal;
}
.supplier-exception-line-input {
  width: 132rpx;
  min-height: 52rpx;
  padding: 0 10rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 8rpx;
  color: #0f172a;
  font-size: 21rpx;
  text-align: right;
  box-sizing: border-box;
}
.supplier-exception-line-list view.supplier-exception-line-quantity {
  flex: 0 0 300rpx;
  width: auto;
  max-width: 100%;
  min-width: 0;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8rpx;
  color: #475569;
  font-size: 19rpx;
  line-height: 1.35;
  white-space: nowrap;
  writing-mode: horizontal-tb;
}
.supplier-exception-line-list view.supplier-exception-line-quantity > text:first-child {
  flex: 0 0 auto;
  display: block;
  width: auto;
  min-width: auto;
  white-space: nowrap;
  word-break: keep-all;
  overflow-wrap: normal;
}
.supplier-exception-line-list view.supplier-exception-line-quantity > text:first-child .supplier-exception-required {
  display: inline;
  margin-right: 4rpx;
  color: #b42318;
}
.supplier-exception-line-list view.supplier-exception-line-quantity-control {
  flex: 0 0 auto;
  width: auto;
  max-width: 100%;
  min-width: 0;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6rpx;
}
.supplier-exception-line-list view .supplier-exception-line-unit {
  flex: 0 0 auto;
  color: #475569;
  font-size: 20rpx;
  font-weight: 700;
}
.supplier-exception-form {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  display: grid;
  gap: 12rpx;
  padding: 16rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #f8fafc;
  box-sizing: border-box;
}
.supplier-exception-form-title {
  color: #334155;
  font-size: 22rpx;
  font-weight: 900;
}
.supplier-exception-form-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  color: #475569;
  font-size: 21rpx;
}
.supplier-exception-form-row > text:first-child {
  flex: 0 0 150rpx;
}
.supplier-exception-required {
  margin-right: 4rpx;
  color: #b42318;
}
.supplier-exception-form > textarea,
.supplier-exception-form-row textarea {
  display: block;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  height: 112rpx;
  min-height: 112rpx;
  max-height: 112rpx;
  padding: 12rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 8rpx;
  background: #fff;
  color: #0f172a;
  font-size: 22rpx;
  line-height: 1.5;
  box-sizing: border-box;
  justify-self: stretch;
}
.supplier-exception-form-row.textarea-row {
  width: 100%;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: stretch;
  gap: 8rpx;
  box-sizing: border-box;
}
.supplier-exception-picker-value,
.supplier-exception-inline-input {
  min-height: 52rpx;
  padding: 10rpx 14rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 8rpx;
  background: #fff;
  color: #0f172a;
  font-size: 22rpx;
  box-sizing: border-box;
}
.supplier-exception-picker-value {
  min-width: 260rpx;
  text-align: right;
}
.supplier-exception-money-row {
  flex: 1;
  display: flex;
  gap: 10rpx;
}
.supplier-exception-inline-input {
  min-width: 0;
  flex: 1;
}
.supplier-exception-calculated-total {
  min-width: 0;
  flex: 1;
  align-self: center;
  color: #0f172a;
  font-size: 21rpx;
  font-weight: 900;
  text-align: right;
}
.supplier-exception-tax-toggle {
  display: flex;
  flex: 1;
  min-width: 0;
  gap: 8rpx;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.supplier-exception-tax-toggle button {
  min-height: 52rpx;
  margin: 0;
  padding: 0 16rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 8rpx;
  background: #fff;
  color: #475569;
  font-size: 21rpx;
}
.supplier-exception-tax-toggle button.active {
  border-color: #3f766b;
  background: #e8f3ef;
  color: #276457;
}
.supplier-exception-field-hint {
  flex: 1 1 100%;
  max-width: none;
  color: #276457;
  font-size: 19rpx;
  line-height: 1.4;
  text-align: right;
}
.supplier-exception-tax-rate {
  flex: 0 0 auto;
  color: #276457;
  font-size: 20rpx;
  font-weight: 800;
  white-space: nowrap;
}
.supplier-exception-settlement-note {
  flex: 1;
  min-width: 0;
  color: #276457;
  font-size: 20rpx;
  font-weight: 800;
  text-align: right;
}
.supplier-exception-archive-field {
  display: grid;
  gap: 10rpx;
}
.supplier-exception-archive-guidance {
  display: grid;
  gap: 4rpx;
  padding-bottom: 10rpx;
  border-bottom: 1rpx solid #dbe4ef;
}
.supplier-exception-archive-guidance text:first-child {
  color: #334155;
  font-size: 22rpx;
  font-weight: 900;
}
.supplier-exception-archive-guidance text:last-child {
  color: #64748b;
  font-size: 20rpx;
  line-height: 1.45;
}
.supplier-exception-approved-result {
  width: 100%;
  min-width: 0;
  padding: 14rpx 16rpx;
  border: 1rpx solid #cfe4dc;
  border-radius: 10rpx;
  background: #f4faf7;
  display: grid;
  gap: 10rpx;
  box-sizing: border-box;
}
.supplier-exception-approved-result > view {
  min-width: 0;
  display: grid;
  grid-template-columns: 132rpx minmax(0, 1fr);
  gap: 12rpx;
  color: #334155;
  font-size: 21rpx;
}
.supplier-exception-approved-result > view text:first-child {
  color: #166534;
  font-weight: 900;
}
.supplier-exception-approved-result > view text:last-child {
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.supplier-exception-archive-field textarea {
  display: block;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  min-height: 144rpx;
  padding: 14rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 10rpx;
  color: #0f172a;
  font-size: 23rpx;
  line-height: 1.5;
  box-sizing: border-box;
}
.supplier-exception-pending-note {
  padding: 16rpx;
  border-radius: 10rpx;
  background: #f8fafc;
  color: #475569;
  font-size: 22rpx;
  line-height: 1.5;
}
.supplier-exception-approval-assignee {
  padding: 12rpx 16rpx;
  border: 1rpx solid #c5d9d3;
  border-radius: 10rpx;
  background: #f3f8f6;
  color: #275f52;
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1.45;
}
.supplier-exception-popup-actions {
  padding: 16rpx 22rpx calc(16rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid #e2e8f0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
  gap: 14rpx;
}
.supplier-exception-popup-actions.single {
  grid-template-columns: 1fr;
}
.supplier-exception-popup-actions button {
  min-height: 68rpx;
  margin: 0;
  border-radius: 12rpx;
  font-size: 23rpx;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
}
.supplier-exception-popup-actions .secondary {
  border: 1rpx solid #cbd5e1;
  background: #fff;
  color: #334155;
}
.supplier-exception-popup-actions .primary {
  background: #3f766b;
  color: #fff;
}
.supplier-exception-confirm-dialog {
  width: calc(100vw - 48rpx);
  max-width: 640rpx;
  min-width: 0;
  border-radius: 22rpx;
  background: #fff;
  box-sizing: border-box;
  overflow: hidden;
  box-shadow: 0 24rpx 72rpx rgba(15, 23, 42, .24);
}
.supplier-exception-confirm-title,
.supplier-exception-confirm-content {
  display: block;
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.supplier-exception-confirm-title {
  padding: 34rpx 32rpx 12rpx;
  color: #0f172a;
  font-size: 30rpx;
  font-weight: 900;
  line-height: 1.4;
  text-align: center;
}
.supplier-exception-confirm-content {
  padding: 10rpx 32rpx 34rpx;
  color: #475569;
  font-size: 24rpx;
  line-height: 1.7;
  text-align: center;
}
.supplier-exception-confirm-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
  padding: 18rpx 20rpx 20rpx;
  border-top: 1rpx solid #eef2f3;
  background: #fbfcfc;
}
.supplier-exception-confirm-actions button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 76rpx;
  margin: 0;
  padding: 0 16rpx;
  border: 1rpx solid #d8e1e2;
  border-radius: 12rpx;
  background: #fff;
  color: #334155;
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1.3;
  text-align: center;
  white-space: normal;
  box-sizing: border-box;
}
.supplier-exception-confirm-actions button::after {
  border: 0;
}
.supplier-exception-confirm-actions button:active {
  opacity: .78;
}
.supplier-exception-confirm-actions .confirm {
  border-color: #3f766b;
  background: #3f766b;
  color: #fff;
  font-weight: 900;
}
.supplier-exception-popup-head button::after,
.supplier-exception-popup-actions button::after {
  border: 0;
}
.quality-dispatch-card {
  border-left-color: #0f172a;
}
.quality-dispatch-card.expanded {
  border-color: #d7dee8;
  background: #fbfdff;
}
.quality-dispatch-card-head {
  display: grid;
  gap: 10rpx;
}
.quality-dispatch-card-title-row {
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.quality-dispatch-card-title {
  min-width: 0;
  color: #0f172a;
  font-size: 27rpx;
  font-weight: 900;
  line-height: 1.3;
  word-break: break-word;
}
.quality-dispatch-card-actions {
  display: flex;
  align-items: center;
  gap: 8rpx;
  flex-shrink: 0;
}
.quality-dispatch-status-pill,
.quality-dispatch-expand-pill {
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
  font-size: 20rpx;
  font-weight: 900;
}
.quality-dispatch-status-pill {
  background: #dbeafe;
  color: #1d4ed8;
}
.quality-dispatch-expand-pill {
  background: #eff6ff;
  color: #1d4ed8;
}
.quality-dispatch-card-content {
  color: #0f172a;
  font-size: 23rpx;
  line-height: 1.55;
  word-break: break-word;
}
.quality-dispatch-detail {
  margin-top: 6rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid #e2e8f0;
}
.quality-dispatch-detail-head,
.quality-dispatch-line,
.quality-dispatch-detail-meta view {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.quality-dispatch-detail-head text:first-child {
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 900;
}
.quality-dispatch-exception-facts {
  margin-top: 14rpx;
  border: 1rpx solid #ead7d7;
  border-radius: 10rpx;
  overflow: hidden;
}
.quality-dispatch-exception-facts view {
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
  padding: 12rpx 14rpx;
  background: #fffafa;
  font-size: 21rpx;
}
.quality-dispatch-exception-facts view + view {
  border-top: 1rpx solid #f1e4e4;
}
.quality-dispatch-exception-facts text:first-child {
  width: 128rpx;
  flex: 0 0 128rpx;
  color: #64748b;
}
.quality-dispatch-exception-facts text:last-child {
  flex: 1;
  color: #0f172a;
  font-weight: 700;
  word-break: break-all;
}
.quality-dispatch-line-list {
  margin-top: 12rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  overflow: hidden;
}
.quality-dispatch-line {
  padding: 14rpx;
  background: #f8fafc;
  color: #334155;
  font-size: 22rpx;
}
.quality-dispatch-line + .quality-dispatch-line {
  border-top: 1rpx solid #e2e8f0;
}
.quality-dispatch-line text:last-child {
  flex-shrink: 0;
  color: #0f172a;
  font-weight: 800;
}
.quality-dispatch-empty-detail {
  display: block;
  margin-top: 12rpx;
  color: #94a3b8;
  font-size: 21rpx;
}
.quality-dispatch-action,
.quality-dispatch-chat-action {
  width: 100%;
  height: 68rpx;
  margin: 16rpx 0 0;
  border-radius: 12rpx;
  font-size: 23rpx;
  font-weight: 900;
}
.quality-dispatch-action {
  background: #3f766b;
  color: #fff;
}
.quality-dispatch-chat-action {
  border: 1rpx solid #cbd5e1;
  background: #fff;
  color: #334155;
}
.drawing-anomaly-card {
  border-left-color: #3b82f6;
}
.synced-todo-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.synced-todo-head text:first-child {
  min-width: 0;
  color: #0f172a;
  font-size: 27rpx;
  font-weight: 900;
  line-height: 1.3;
  word-break: break-word;
}
.synced-todo-head text:last-child {
  flex-shrink: 0;
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 20rpx;
  font-weight: 900;
}
.synced-todo-content {
  color: #0f172a;
  font-size: 23rpx;
  line-height: 1.55;
  word-break: break-word;
}
.synced-todo-meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}
.synced-todo-meta text {
  min-width: 0;
  padding: 10rpx 12rpx;
  border-radius: 8rpx;
  background: #f8fafc;
  color: #334155;
  font-size: 21rpx;
  line-height: 1.35;
  word-break: break-word;
}
.small-btn,
.small-outline-btn,
.query-btn,
.icon-refresh,
.todo-action,
.filter-chip {
  height: 58rpx;
  min-height: 58rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 12rpx;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  color: #334155;
  font-size: 22rpx;
  font-weight: 800;
}
.small-outline-btn {
  width: auto;
  flex-shrink: 0;
}
.icon-refresh {
  width: 58rpx;
  padding: 0;
}
.todo-list,
.role-queue-list {
  padding: 20rpx 22rpx;
  display: grid;
  gap: 14rpx;
}
.todo-shell {
  border: 1rpx solid #d6e1ee;
  border-radius: 12rpx;
  background: #fff;
  overflow: hidden;
}
.todo-card,
.role-queue-card {
  width: 100%;
  min-height: 88rpx;
  margin: 0;
  padding: 16rpx 18rpx;
  border: 0;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  text-align: left;
  box-sizing: border-box;
}
.todo-card-main,
.role-queue-card view {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 6rpx;
}
.todo-card-main > text:first-child,
.role-queue-card view text:first-child {
  font-size: 27rpx;
  font-weight: 900;
}
.todo-card-main > text:nth-child(2),
.role-queue-card view text:last-child,
.todo-card > text {
  color: #64748b;
  font-size: 22rpx;
}
.todo-badges,
.widget-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}
.todo-badges text,
.widget-badges text {
  padding: 4rpx 10rpx;
  border-radius: 999rpx;
  background: #edf7f1;
  color: #2f6f5f;
  font-size: 20rpx;
  font-weight: 800;
}
.todo-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  padding: 0 16rpx 16rpx;
}
.todo-action {
  height: 52rpx;
  min-height: 52rpx;
  border-color: #bfdbfe;
  background: #eff6ff;
  color: #1d4ed8;
}
.todo-action[disabled],
.primary-wide-btn[disabled] {
  opacity: 0.58;
}
.role-queue-card {
  border: 1rpx solid #d6e1ee;
  border-radius: 12rpx;
}
.workbench-tree {
  padding: 0 22rpx 22rpx;
  display: grid;
  gap: 14rpx;
}
.workbench-search {
  min-height: 66rpx;
  margin: 0 22rpx 16rpx;
  padding: 0 10rpx 0 18rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 12rpx;
  background: #fff;
  display: flex;
  align-items: center;
  gap: 12rpx;
  box-sizing: border-box;
}
.workbench-search-input {
  flex: 1;
  min-width: 0;
  height: 66rpx;
  color: #0f172a;
  font-size: 24rpx;
}
.workbench-search-clear {
  flex: none;
  width: 54rpx;
  height: 54rpx;
  min-height: 54rpx;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
}
.workbench-group {
  border: 1rpx solid #d6e1ee;
  border-radius: 12rpx;
  background: #fff;
  overflow: hidden;
}
/* Keep every level readable on narrow mini-program screens. */
.workbench-group-head,
.workbench-row {
  width: 100%; min-height: 88rpx; margin: 0; padding: 20rpx;
  border: 0; border-radius: 0; background: #fff;
  display: flex; align-items: flex-start; gap: 12rpx;
  text-align: left; line-height: 1.5; box-sizing: border-box;
}
.workbench-group-head::after,
.workbench-row::after,
.workbench-execution-row::after { border: 0; }
.workbench-group-head { background: #f5f8fc; }
.workbench-group-head > uni-icons,
.workbench-row > uni-icons { flex: none; margin-top: 6rpx; }
.workbench-heading-content { flex: 1; min-width: 0; }
.workbench-heading-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 10rpx 16rpx; margin-top: 10rpx; }
.workbench-level-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8rpx; }
.workbench-level-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6rpx 18rpx; color: #64748b; font-size: 22rpx; line-height: 1.35; }
.workbench-row > .status-pill,
.workbench-execution-row > .status-pill { flex: 0 0 auto; align-self: center; }
.workbench-group-title,
.workbench-row-title { display: block; color: #0f172a; font-size: 32rpx; font-weight: 700; white-space: normal; overflow-wrap: anywhere; word-break: break-all; }
.workbench-row-title { font-size: 30rpx; }
.workbench-group-progress,
.workbench-row-progress { color: #64748b; font-size: 24rpx; white-space: normal; }
.workbench-rows { padding: 0 12rpx 12rpx; background: #fff; display: flex; flex-direction: column; gap: 16rpx; }
.workbench-row-card { min-width: 0; display: flex; flex-direction: column; gap: 12rpx; }
.workbench-row-card + .workbench-row-card { border-top: 1rpx solid #e2e8f0; }
.workbench-row-type { padding: 2rpx 10rpx; border-radius: 8rpx; background: #f1f5f9; color: #475569; font-size: 24rpx; }
.workbench-execution-list { min-width: 0; padding: 0; display: flex; flex-direction: column; gap: 16rpx; }
.workbench-execution-card { min-width: 0; padding: 20rpx 16rpx; border: 0; border-radius: 12rpx; background: #f7f9fc; display: flex; flex-direction: column; gap: 16rpx; }
.workbench-execution-row { width: 100%; min-height: 80rpx; margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent; display: flex; align-items: flex-start; gap: 12rpx; text-align: left; line-height: 1.5; box-sizing: border-box; }
.workbench-execution-title-line { min-width: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 8rpx; }
.workbench-execution-title { flex: 1; min-width: 0; display: block; max-width: 100%; color: #334155; font-size: 28rpx; font-weight: 700; white-space: normal; overflow-wrap: anywhere; word-break: break-all; }
.unmanned-badge { flex: 0 0 auto; padding: 2rpx 9rpx; border: 1rpx solid #f3c46b; border-radius: 999rpx; background: #fff7df; color: #b45309; font-size: 19rpx; font-weight: 800; line-height: 1.35; }
.workbench-tree .status-pill { max-width: 100%; box-sizing: border-box; font-size: 24rpx; font-weight: 600; white-space: normal; overflow: visible; overflow-wrap: anywhere; line-height: 1.5; }
.manual-dispatch-banner {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 12rpx;
  padding: 16rpx;
  border: 1rpx solid #f3c57a;
  border-radius: 8rpx;
  background: #fffaf0;
}
.manual-dispatch-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 8rpx;
}
.manual-dispatch-copy > text {
  color: #6b4307;
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1.45;
}
.manual-dispatch-tags {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  gap: 7rpx;
}
.manual-dispatch-tags text {
  max-width: 100%;
  overflow: hidden;
  padding: 4rpx 9rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 999rpx;
  color: #1d4ed8;
  background: #eff6ff;
  font-size: 18rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
  box-sizing: border-box;
}
.manual-dispatch-button {
  min-width: 118rpx;
  min-height: 58rpx;
  margin: 0;
  padding: 0 14rpx;
  border: 1rpx solid #b66f08;
  border-radius: 8rpx;
  color: #fff;
  background: #b66f08;
  font-size: 21rpx;
  font-weight: 800;
  line-height: 58rpx;
  white-space: nowrap;
}
.manual-dispatch-button::after { border: 0; }
.manual-dispatch-button[disabled] { opacity: .5; }
.execution-actions {
  padding: 0;
}
.todo-action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  padding: 0 4rpx;
}
.todo-action-btn {
  width: auto;
  min-height: 80rpx;
  margin: 0;
  padding: 16rpx 20rpx;
  max-width: 100%;
  box-sizing: border-box;
  line-height: 1.5;
  border: 1rpx solid #bfdbfe;
  border-radius: 12rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 28rpx;
  font-weight: 900;
}
.todo-action-btn.active {
  border-color: #2563eb;
  background: #dbeafe;
  color: #1d4ed8;
}
.todo-action-btn[disabled],
.secondary-wide-btn[disabled],
.primary-wide-btn[disabled] {
  opacity: 0.58;
}
.purchase-todo-detail-panel {
  margin-top: 4rpx; padding: 0; border: 0; background: transparent; min-width: 0;
}
.purchase-todo-detail-groups {
  display: grid;
  gap: 12rpx;
}
.normal-purchase-delivery-card {
  margin-bottom: 16rpx;
  padding: 18rpx 16rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 12rpx;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  box-sizing: border-box;
}
.normal-purchase-delivery-card.unavailable {
  align-items: flex-start;
}
.normal-purchase-delivery-card-copy {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 6rpx;
}
.normal-purchase-delivery-card-title {
  color: #0f172a;
  font-size: 25rpx;
  font-weight: 900;
}
.normal-purchase-delivery-card-summary {
  color: #475569;
  font-size: 21rpx;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.normal-purchase-delivery-card-summary.error {
  color: #b91c1c;
}
.normal-purchase-delivery-card-count {
  color: #64748b;
  font-size: 20rpx;
}
.normal-purchase-delivery-card-button {
  flex: 0 0 auto;
  min-width: 156rpx;
  height: 64rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 0;
  border-radius: 12rpx;
  background: #285b9f;
  color: #fff;
  font-size: 22rpx;
  font-weight: 800;
}
.normal-purchase-delivery-card-button[disabled] {
  opacity: .6;
}
.normal-purchase-delivery-dialog-layer {
  position: fixed;
  inset: 0;
  z-index: 10040;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28rpx;
  box-sizing: border-box;
}
.normal-purchase-delivery-dialog-mask {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, .5);
}
.normal-purchase-delivery-dialog {
  position: relative;
  z-index: 1;
  width: min(680rpx, 100%);
  padding: 22rpx;
  border-radius: 18rpx;
  background: #fff;
  box-shadow: 0 20rpx 64rpx rgba(15, 23, 42, .25);
  box-sizing: border-box;
}
.normal-purchase-delivery-dialog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  color: #0f172a;
  font-size: 27rpx;
  font-weight: 900;
}
.normal-purchase-delivery-dialog-head button {
  width: 48rpx;
  height: 48rpx;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
}
.normal-purchase-delivery-dialog-input {
  width: 100%;
  min-height: 160rpx;
  margin-top: 18rpx;
  padding: 16rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 10rpx;
  background: #f8fafc;
  color: #0f172a;
  font-size: 23rpx;
  line-height: 1.5;
  box-sizing: border-box;
}
.normal-purchase-delivery-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12rpx;
  margin-top: 18rpx;
}
.normal-purchase-delivery-dialog-actions button {
  min-width: 128rpx;
  height: 62rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 10rpx;
  background: #fff;
  color: #475569;
  font-size: 22rpx;
  font-weight: 800;
}
.normal-purchase-delivery-dialog-actions button.primary {
  border-color: #285b9f;
  background: #285b9f;
  color: #fff;
}
.normal-purchase-delivery-dialog-actions button[disabled] {
  opacity: .6;
}
.purchase-acceptance-queue {
  overflow: hidden;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #fff;
}
.purchase-acceptance-head {
  min-height: 62rpx;
  padding: 0 14rpx;
  border-bottom: 1rpx solid #dbe4ef;
  background: #f1f5f9;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.purchase-acceptance-title {
  min-width: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8rpx;
  color: #0f172a;
  font-size: 22rpx;
  font-weight: 900;
}
.purchase-acceptance-head > text {
  flex: none;
  color: #475569;
  font-size: 20rpx;
  font-weight: 800;
  white-space: nowrap;
}
.purchase-acceptance-list {
  display: grid;
}
.purchase-acceptance-row {
  min-height: 92rpx;
  padding: 12rpx 14rpx;
  border-top: 1rpx solid #f1f5f9;
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 0.86fr) minmax(88rpx, 0.72fr);
  align-items: center;
  gap: 10rpx;
  box-sizing: border-box;
}
.purchase-acceptance-row:first-child {
  border-top: 0;
}
.purchase-acceptance-supplier,
.purchase-acceptance-state,
.purchase-acceptance-amount {
  min-width: 0;
}
.purchase-acceptance-supplier text,
.purchase-acceptance-state text,
.purchase-acceptance-amount text {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.purchase-acceptance-supplier text:first-child {
  color: #0f172a;
  font-size: 22rpx;
  font-weight: 900;
}
.purchase-acceptance-supplier text:last-child,
.purchase-acceptance-state text:last-child,
.purchase-acceptance-amount text:last-child {
  margin-top: 4rpx;
  color: #64748b;
  font-size: 18rpx;
}
.purchase-acceptance-state text:first-child {
  color: #1d4ed8;
  font-size: 21rpx;
  font-weight: 900;
}
.purchase-acceptance-state text:first-child.acceptance-state-accepted {
  color: #047857;
}
.purchase-acceptance-state text:first-child.acceptance-state-rejected {
  color: #dc2626;
}
.purchase-acceptance-state text:first-child.acceptance-state-timeout {
  color: #b45309;
}
.purchase-acceptance-amount {
  text-align: right;
}
.purchase-acceptance-amount text:first-child {
  color: #0f172a;
  font-size: 23rpx;
  font-weight: 900;
}
.purchase-order-fulfillment-table {
  overflow: hidden;
  border: 1rpx solid #e2e8f0;
  border-radius: 10rpx;
  background: #fff;
}
.purchase-order-fulfillment-row {
  min-height: 66rpx;
  padding: 10rpx 12rpx;
  border-top: 1rpx solid #f1f5f9;
  display: flex;
  flex-direction: row;
  align-items: center;
  box-sizing: border-box;
}
.purchase-order-fulfillment-row:first-child {
  border-top: 0;
}
.purchase-order-fulfillment-head {
  min-height: 54rpx;
  background: #f1f5f9;
  color: #475569;
  font-size: 20rpx;
  font-weight: 900;
}
.purchase-order-material-column {
  flex: 1;
  min-width: 0;
  display: block;
  color: #334155;
  font-size: 21rpx;
  font-weight: 800;
  text-align: left;
}
.purchase-order-quantity-column {
  flex: 0 0 76rpx;
  width: 76rpx;
  display: block;
  color: #334155;
  font-size: 21rpx;
  font-weight: 800;
  text-align: center;
}
.purchase-order-material-cell {
  flex: 1;
  min-width: 0;
  text-align: left;
}
.purchase-order-material-cell {
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.purchase-order-material-cell text:first-child {
  display: block;
  color: #0f172a;
  font-size: 21rpx;
  font-weight: 900;
}
.purchase-order-material-cell text:last-child {
  display: block;
  margin-top: 4rpx;
  color: #64748b;
  font-size: 18rpx;
}
.purchase-order-material-cell text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.purchase-order-fulfillment-drawing {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 8rpx;
}
.purchase-order-fulfillment-drawing-source {
  color: #64748b;
  font-size: 18rpx;
}
.purchase-order-fulfillment-drawing button {
  min-width: 76rpx;
  min-height: 40rpx;
  margin: 0;
  padding: 0 9rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 8rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 18rpx;
  line-height: 38rpx;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
}
.purchase-order-fulfillment-drawing button::after {
  border: 0;
}
.mobile-quote-detail {
  width: 100%;
}
.mobile-quote-supplier {
  margin-bottom: 12rpx;
  overflow: hidden;
  border: 1rpx solid #dbe4ef;
  border-radius: 11rpx;
  background: #fff;
}
.mobile-quote-supplier-head,
.mobile-quote-summary,
.mobile-quote-line {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}
.mobile-quote-supplier-head {
  padding: 14rpx;
  background: #eff6ff;
}
.mobile-quote-supplier-head > view,
.mobile-quote-line > view:first-child {
  flex: 1;
  min-width: 0;
}
.mobile-quote-supplier-head text,
.mobile-quote-line text {
  display: block;
}
.mobile-quote-supplier-head > view text:first-child {
  color: #0f172a;
  font-size: 22rpx;
  font-weight: 900;
}
.mobile-quote-supplier-head > view text:last-child,
.mobile-quote-summary,
.mobile-quote-line > view text:last-child {
  color: #64748b;
  font-size: 18rpx;
}
.mobile-quote-supplier-head > text {
  margin-left: 12rpx;
  color: #1d4ed8;
  font-size: 24rpx;
  font-weight: 900;
}
.mobile-quote-summary {
  padding: 10rpx 14rpx;
  border-bottom: 1rpx solid #e2e8f0;
}
.mobile-quote-line {
  padding: 12rpx 14rpx;
  border-top: 1rpx solid #f1f5f9;
}
.mobile-quote-line > view:first-child text:first-child {
  color: #0f172a;
  font-size: 21rpx;
  font-weight: 800;
}
.mobile-quote-line > view:last-child {
  flex: 0 0 auto;
  margin-left: 12rpx;
  text-align: right;
}
.mobile-quote-line > view:last-child text:last-child {
  color: #1d4ed8;
  font-weight: 900;
}
.manager-approval-popup {
  height: 78vh;
  padding: 24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
  background: #f8fafc;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
.manager-approval-popup-head {
  padding-bottom: 18rpx;
  border-bottom: 1rpx solid #dbe4ef;
}
.manager-approval-popup-head text:first-child {
  color: #0f172a;
  font-size: 30rpx;
  font-weight: 900;
}
.manager-approval-popup-head text:last-child {
  margin-top: 4rpx;
  color: #64748b;
  font-size: 21rpx;
}
.manager-approval-popup-head button {
  width: 54rpx;
  height: 54rpx;
  min-height: 54rpx;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #eef2f7;
}
.manager-approval-popup-scroll {
  flex: 1;
  height: 0;
  padding: 18rpx 0;
}
.manager-approval-detail-grid {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
}
.manager-approval-detail-grid > view {
  width: calc(50% - 8rpx);
  margin: 0 8rpx 12rpx 0;
  padding: 14rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 10rpx;
  background: #fff;
  box-sizing: border-box;
}
.manager-approval-detail-grid text:first-child {
  color: #64748b;
  font-size: 19rpx;
}
.manager-approval-detail-grid text:last-child {
  margin-top: 5rpx;
  color: #0f172a;
  font-size: 22rpx;
  font-weight: 800;
  word-break: break-all;
}
.manager-approval-detail-title {
  display: block;
  margin-bottom: 10rpx;
  color: #0f172a;
  font-size: 25rpx;
  font-weight: 900;
}
.manager-approval-detail-rows > view {
  margin-bottom: 9rpx;
  padding: 13rpx;
  border-radius: 9rpx;
  background: #fff;
  color: #334155;
  font-size: 20rpx;
  line-height: 1.5;
}
.manager-approval-comment {
  width: 100%;
  min-height: 110rpx;
  margin-top: 16rpx;
  padding: 16rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 12rpx;
  background: #fff;
  font-size: 23rpx;
  box-sizing: border-box;
}
.manager-approval-actions {
  padding-top: 16rpx;
}
.manager-approval-actions button {
  flex: 1;
  height: 76rpx;
  min-height: 76rpx;
  margin: 0;
  border: 0;
  border-radius: 12rpx;
  font-size: 26rpx;
  font-weight: 900;
}
.manager-approval-actions .reject {
  margin-right: 12rpx;
  background: #fee2e2;
  color: #b91c1c;
}
.manager-approval-actions .approve {
  background: #2563eb;
  color: #fff;
}
.purchase-todo-detail-group {
  overflow: hidden;
  border: 1rpx solid #e2e8f0;
  border-radius: 10rpx;
  background: #fff;
}
.purchase-todo-detail-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 14rpx;
}
.purchase-todo-detail-group-head {
  width: 100%;
  min-height: 62rpx;
  margin: 0;
  padding: 12rpx 14rpx;
  border: 0;
  border-radius: 0;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  gap: 8rpx;
  overflow: hidden;
  line-height: 1.35;
  text-align: left;
}
.purchase-todo-detail-group-head::after {
  border: 0;
}
.detail-group-chevron,
.detail-group-count,
.detail-group-price-status {
  flex: none;
}
.detail-group-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: #0f172a;
  font-size: 22rpx;
  font-weight: 900;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.detail-group-count {
  color: #64748b;
  font-size: 19rpx;
  white-space: nowrap;
}
.detail-group-price-status {
  padding: 1rpx 8rpx;
  border: 1rpx solid #d6b98e;
  border-radius: 999rpx;
  background: #fffaf0;
  color: #8a5a20;
  font-size: 17rpx;
  font-weight: 800;
  line-height: 27rpx;
  white-space: nowrap;
}
.detail-group-price-status.priced {
  border-color: #9fd5bc;
  background: #effaf4;
  color: #187354;
}
.purchase-todo-detail-row > view:first-child text:first-child {
  color: #0f172a;
  font-size: 22rpx;
  font-weight: 900;
}
.purchase-todo-detail-row text,
.purchase-todo-detail-empty {
  color: #64748b;
  font-size: 20rpx;
}
.purchase-todo-detail-row {
  padding: 12rpx 14rpx;
  border-top: 1rpx solid #f1f5f9;
}
.purchase-todo-detail-row > view {
  min-width: 0;
  display: grid;
  gap: 4rpx;
}
.purchase-todo-detail-row > view:last-child {
  justify-items: end;
  text-align: right;
}
.purchase-todo-detail-row text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.purchase-todo-detail-empty {
  padding: 8rpx 0;
}
.status-pill {
  max-width: 190rpx;
  padding: 5rpx 12rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 999rpx;
  background: #eff6ff;
  color: #1d4ed8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 20rpx;
  font-weight: 900;
}
.status-pill.tone-pending {
  border-color: #dbe4ef;
  background: #f8fafc;
  color: #475569;
}
.status-pill.tone-success {
  border-color: #bbf7d0;
  background: #f0fdf4;
  color: #15803d;
}
.status-pill.tone-accepting {
  border-color: #a7f3d0;
  background: #ecfdf5;
  color: #047857;
}
.status-pill.tone-done {
  border-color: #cbd5e1;
  background: #f1f5f9;
  color: #475569;
}
.status-pill.tone-danger {
  border-color: #fecaca;
  background: #fff1f2;
  color: #b91c1c;
}
.state-card {
  margin: 18rpx 22rpx;
  padding: 18rpx 20rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #f8fafc;
  color: #64748b;
  font-size: 24rpx;
}
.state-card.error {
  border-color: #fecaca;
  background: #fff1f2;
  color: #b91c1c;
}
.state-card.dashed {
  border-style: dashed;
}
.panel-head-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 14rpx;
}
.panel-icon {
  width: 58rpx;
  height: 58rpx;
  border-radius: 12rpx;
  background: #eff6ff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.order-search {
  margin-bottom: 14rpx;
  min-height: 66rpx;
  padding: 0 10rpx 0 18rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 12rpx;
  background: #fff;
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.order-search input {
  flex: 1;
  height: 66rpx;
  font-size: 24rpx;
}
.query-btn {
  width: 86rpx;
  padding: 0;
  border-color: #bfdbfe;
  background: #eff6ff;
  color: #1d4ed8;
}
.trace-filters {
  display: grid;
  gap: 10rpx;
  margin-bottom: 18rpx;
}
.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}
.filter-chip {
  width: auto;
  height: 54rpx;
  min-height: 54rpx;
  border-radius: 999rpx;
  background: #fff;
}
.filter-chip.active {
  border-color: #2f6f5f;
  background: #e8f5ef;
  color: #24594d;
}
.trace-stats {
  padding: 0 22rpx 18rpx;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10rpx;
}
.trace-stats view {
  padding: 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #f8fafc;
  display: grid;
  gap: 4rpx;
}
.trace-stats text:first-child {
  color: #64748b;
  font-size: 21rpx;
}
.trace-stats text:last-child {
  font-size: 26rpx;
  font-weight: 900;
}
.trace-body {
  display: grid;
  gap: 14rpx;
  padding: 0 22rpx 22rpx;
}
.trace-left {
  max-height: 560rpx;
  min-height: 240rpx;
}
.trace-group {
  display: grid;
  gap: 8rpx;
  margin-bottom: 10rpx;
}
.trace-group-head,
.trace-order {
  width: 100%;
  margin: 0;
  padding: 14rpx 16rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #f8fafc;
  display: flex;
  align-items: center;
  gap: 10rpx;
  text-align: left;
  box-sizing: border-box;
}
.trace-group-head text:nth-child(2) {
  flex: 1;
  font-size: 27rpx;
  font-weight: 900;
}
.trace-group-head text:last-child,
.trace-party-head text:last-child {
  color: #2563eb;
  font-size: 21rpx;
  background: #eaf2ff;
  border-radius: 999rpx;
  padding: 4rpx 12rpx;
}
.trace-orders {
  display: grid;
  gap: 10rpx;
  padding-left: 24rpx;
}
.trace-party {
  display: grid;
  gap: 8rpx;
}
.trace-party-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #334155;
  font-size: 22rpx;
  font-weight: 900;
}
.trace-order {
  background: #fff;
  justify-content: space-between;
}
.trace-order.active {
  border-color: #93c5fd;
  background: #eff6ff;
}
.trace-order view {
  min-width: 0;
  display: grid;
  gap: 3rpx;
}
.trace-order view text:first-child {
  font-size: 24rpx;
  font-weight: 900;
}
.trace-order view text:last-child,
.trace-order > text {
  color: #64748b;
  font-size: 20rpx;
}
.trace-detail {
  padding: 18rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 12rpx;
  background: #fff;
  display: grid;
  gap: 10rpx;
}
.trace-detail-label {
  color: #64748b;
  font-size: 21rpx;
}
.trace-detail-title {
  font-size: 30rpx;
  font-weight: 900;
}
.trace-detail-status {
  color: #64748b;
  font-size: 22rpx;
}
.trace-detail-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10rpx;
}
.trace-detail-grid view {
  padding: 12rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #f8fafc;
  display: grid;
  gap: 4rpx;
}
.trace-detail-grid text:first-child {
  color: #64748b;
  font-size: 20rpx;
}
.trace-detail-grid text:last-child {
  font-size: 23rpx;
  font-weight: 900;
}
.recent-title {
  margin-top: 8rpx;
  font-size: 24rpx;
  font-weight: 900;
}
.recent-row {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: 8rpx;
  color: #64748b;
  font-size: 20rpx;
}
.new-chat-home {
  display: grid;
  gap: 18rpx;
  max-width: 960rpx;
  margin: 36rpx auto 0;
}
.new-chat-greeting {
  display: grid;
  gap: 22rpx;
}
.new-chat-title {
  display: block;
  color: #0f172a;
  font-size: 42rpx;
  line-height: 1.25;
  font-weight: 900;
  text-align: center;
  word-break: break-word;
}
.prompt-panel {
  display: grid;
  gap: 18rpx;
}
.prompt-group {
  display: grid;
  grid-template-columns: 150rpx minmax(0, 1fr);
  align-items: flex-start;
  gap: 16rpx;
  padding-bottom: 18rpx;
  border-bottom: 1rpx solid #e2e8f0;
}
.prompt-group:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.prompt-group-title {
  color: #475569;
  font-size: 22rpx;
  line-height: 58rpx;
  font-weight: 800;
}
.prompt-group-title::before {
  content: '';
  display: inline-block;
  width: 8rpx;
  height: 8rpx;
  margin-right: 10rpx;
  border-radius: 50%;
  background: #3b82f6;
  vertical-align: middle;
}
.prompt-chip-row {
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  justify-content: flex-end;
}
.prompt-chip {
  width: auto;
  min-width: 0;
  min-height: 58rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 999rpx;
  background: #f8fafc;
  color: #0f172a;
  font-size: 22rpx;
  line-height: 1.3;
  text-align: center;
  white-space: normal;
  word-break: break-word;
  display: flex;
  align-items: center;
  justify-content: center;
}
.prompt-chip:active {
  border-color: #bfdbfe;
  background: #eff6ff;
}
.guide-card {
  padding: 18rpx 20rpx;
  border: 1rpx solid #93c5fd;
  border-radius: 8rpx;
  background: #eff6ff;
  display: flex;
  gap: 12rpx;
  font-size: 24rpx;
}
.composer-card {
  position: relative;
  min-height: 184rpx;
  padding: 28rpx 88rpx 26rpx 26rpx;
  border-radius: 18rpx;
}
.quick-action-row {
  display: flex;
  gap: 10rpx;
  margin-bottom: 14rpx;
  flex-wrap: wrap;
}
.quick-action-btn {
  width: auto;
  height: 50rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid #dbeafe;
  border-radius: 999rpx;
  background: #f8fbff;
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: #2563eb;
  font-size: 22rpx;
  font-weight: 900;
}
.home-input {
  width: 100%;
  min-height: 60rpx;
  max-height: 180rpx;
  padding: 0;
  border: 0;
  font-size: 28rpx;
  line-height: 1.55;
}
.home-input-placeholder {
  color: #64748b;
  font-size: 28rpx;
}
.round-send-btn {
  position: absolute;
  right: 24rpx;
  bottom: 24rpx;
  width: 58rpx;
  height: 58rpx;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #111827;
  display: flex;
  align-items: center;
  justify-content: center;
}
.round-send-btn[disabled] {
  background: #e5e7eb;
}
.risk-tip {
  color: #64748b;
  font-size: 22rpx;
}
.chat-page {
  padding-bottom: calc(300rpx + env(safe-area-inset-bottom));
}
.message-row {
  display: flex;
  align-items: flex-start;
  margin-bottom: 26rpx;
}
.message-row.is-user {
  flex-direction: row-reverse;
}
.avatar {
  width: 58rpx;
  height: 58rpx;
  border-radius: 50%;
  background: #3f7d6d;
  color: #fff;
  font-size: 23rpx;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
}
.message-main {
  max-width: 82%;
  min-width: 0;
  margin-left: 12rpx;
}
.is-user .message-main {
  margin-left: 0;
  margin-right: 12rpx;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}
.message-meta {
  margin-bottom: 6rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: #64748b;
  font-size: 20rpx;
}
.me-badge {
  width: 52rpx;
  height: 52rpx;
  border-radius: 50%;
  background: #2563eb;
  color: #fff !important;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22rpx !important;
  font-weight: 900;
}
.bubble {
  padding: 18rpx 20rpx;
  border-radius: 14rpx;
  font-size: 27rpx;
  line-height: 1.55;
}
.ai-bubble {
  background: #fff;
}
.user-bubble {
  background: #2563eb;
  color: #fff;
}
.message-widgets {
  display: grid;
  gap: 12rpx;
  margin-top: 14rpx;
}
.message-action-list {
  display: grid;
  gap: 10rpx;
  width: 100%;
  margin-top: 14rpx;
}
.message-action-button {
  width: 100%;
  min-height: 62rpx;
  margin: 0;
  padding: 12rpx 18rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 12rpx;
  background: #eff6ff;
  color: #1d4ed8;
  text-align: left;
  line-height: 1.35;
}
.message-action-button text {
  display: block;
  font-size: 22rpx;
  font-weight: 800;
}
.message-action-button text + text {
  margin-top: 4rpx;
  color: #64748b;
  font-size: 20rpx;
  font-weight: 500;
}
.widget-card {
  padding: 16rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #f8fafc;
  display: grid;
  gap: 10rpx;
}
.widget-title {
  display: block;
  font-size: 25rpx;
  font-weight: 900;
}
.widget-subtitle {
  display: block;
  color: #64748b;
  font-size: 21rpx;
}
.widget-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8rpx;
}
.widget-stats view {
  padding: 10rpx;
  border-radius: 8rpx;
  background: #fff;
  display: grid;
  gap: 4rpx;
}
.widget-stats text:first-child {
  color: #64748b;
  font-size: 19rpx;
}
.widget-stats text:last-child {
  color: #0f172a;
  font-size: 22rpx;
  font-weight: 900;
  word-break: break-all;
}
.widget-action-btn {
  justify-self: start;
  min-height: 52rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 999rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 21rpx;
  font-weight: 900;
}
.input-bar {
  position: fixed;
  left: 20rpx;
  right: 20rpx;
  bottom: calc(18rpx + env(safe-area-inset-bottom));
  z-index: 40;
  display: grid;
  gap: 14rpx;
  padding: 18rpx 22rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 18rpx;
  background: #fff;
  box-sizing: border-box;
  box-shadow: 0 -8rpx 28rpx rgba(15, 23, 42, .08);
}
.chat-quick-action-row {
  margin-bottom: 0;
}
.textbox {
  width: 100%;
  min-height: 116rpx;
  max-height: 220rpx;
  padding: 4rpx 2rpx;
  border-radius: 0;
  background: transparent;
  box-sizing: border-box;
  overflow-y: auto;
}
.message-input {
  width: 100%;
  min-height: 116rpx;
  padding: 0;
  border: 0;
  font-size: 28rpx;
  line-height: 1.55;
}
.chat-round-send {
  position: absolute;
  right: 24rpx;
  bottom: 24rpx;
}
.session-drawer {
  width: 560rpx;
  max-width: 82vw;
  height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));
  padding: 24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom));
  background: #f8fafc;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
.drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 18rpx;
  border-bottom: 1rpx solid #e2e8f0;
}
.drawer-title {
  font-size: 30rpx;
  font-weight: 900;
  color: #0f172a;
}
.drawer-session-close {
  width: 58rpx;
  height: 58rpx;
  min-height: 58rpx;
  border: 0 !important;
  border-radius: 12rpx;
  background: #f1f5f9;
  box-shadow: none !important;
}
.drawer-nav {
  padding: 18rpx 0;
  border-bottom: 1rpx solid #e2e8f0;
}
.drawer-link {
  width: 100%;
  height: 72rpx;
  min-height: 72rpx;
  margin: 0 0 10rpx;
  padding: 0 18rpx;
  border: 0;
  border-radius: 14rpx;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: flex-start;
}
.drawer-link.active {
  background: #dde7f3;
}
.drawer-link text {
  margin-left: 12rpx;
  color: #334155;
  font-size: 25rpx;
  font-weight: 800;
}
.drawer-nav .drawer-link::after,
.drawer-session-close::after,
.session-delete::after {
  border: 0;
}
.drawer-content-scroll {
  flex: 1;
  min-height: 0;
}
.drawer-section {
  display: block;
  padding: 18rpx 0 30rpx;
  overflow: visible;
}
.drawer-section-title {
  display: flex;
  align-items: center;
  padding: 0 14rpx 12rpx;
}
.drawer-section-title text {
  margin-left: 10rpx;
  color: #64748b;
  font-size: 24rpx;
  font-weight: 900;
}
.session-empty {
  padding: 24rpx 14rpx;
  color: #94a3b8;
  font-size: 23rpx;
}
.session-item {
  position: relative;
  min-height: 72rpx;
  padding: 12rpx 8rpx 12rpx 18rpx;
  border-radius: 14rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
  background: transparent;
}
.session-item.active {
  background: #eaf2ff;
}
.session-item-main {
  flex: 1;
  min-width: 0;
}
.session-title {
  display: block;
  color: #0f172a;
  font-size: 25rpx;
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.session-time {
  display: block;
  margin-top: 4rpx;
  color: #94a3b8;
  font-size: 21rpx;
}
.session-delete {
  flex: 0 0 auto;
  width: 54rpx;
  height: 54rpx;
  min-height: 54rpx;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
}
.query-popup,
.form-popup {
  width: 640rpx;
  max-width: 88vw;
  padding: 26rpx;
  border-radius: 16rpx;
  background: #fff;
  box-sizing: border-box;
}
.compact-form-popup {
  width: 600rpx;
}
.mobile-price-approval-popup {
  width: 100vw;
  max-width: none;
  max-height: 86vh;
  overflow-y: auto;
  border-radius: 22rpx 22rpx 0 0;
  padding-bottom: calc(26rpx + env(safe-area-inset-bottom));
}
.quote-compare-title {
  min-width: 0;
  display: grid;
  gap: 4rpx;
}
.quote-compare-title > text:first-child {
  color: #15803d;
  font-size: 20rpx;
  font-weight: 800;
}
.quote-compare-title > text:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #0f172a;
  font-size: 28rpx;
  font-weight: 900;
}
.quote-compare-summary {
  margin-bottom: 16rpx;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8rpx;
}
.quote-compare-summary text {
  padding: 9rpx 6rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 999rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 18rpx;
  font-weight: 800;
  text-align: center;
}
.price-approval-read-state {
  margin-bottom: 14rpx;
  padding: 12rpx 14rpx;
  border-radius: 10rpx;
  font-size: 20rpx;
  line-height: 1.45;
}
.price-approval-read-state.loading { background: #eff6ff; color: #1d4ed8; }
.price-approval-read-state.error { background: #fff7ed; color: #c2410c; }
.price-approval-approver-field {
  margin: 16rpx 0;
}
.price-approval-approver-field > text:first-child {
  display: block;
  margin-bottom: 8rpx;
  color: #334155;
  font-size: 22rpx;
  font-weight: 900;
}
.price-approval-approver-field .picker-value {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.price-approval-approver-field .picker-value.placeholder {
  color: #94a3b8;
}
.split-workbench-popup {
  width: 100vw;
  max-width: none;
  height: 90vh;
  max-height: 90vh;
  padding: 0;
  border-radius: 22rpx 22rpx 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.split-workbench-head {
  flex: none;
  margin: 0;
  padding: 22rpx 24rpx 16rpx;
  border-bottom: 1rpx solid #e2e8f0;
}
.split-workbench-title,
.split-head-actions,
.split-group-head-row,
.split-receive-sites {
  display: flex;
  align-items: center;
}
.split-workbench-title {
  gap: 12rpx;
}
.split-status-badge {
  padding: 5rpx 12rpx;
  border: 1rpx solid #fed7aa;
  border-radius: 999rpx;
  background: #fff7ed;
  color: #c2410c;
  font-size: 20rpx;
  font-weight: 900;
}
.split-head-actions {
  gap: 8rpx;
}
.split-workbench-scroll {
  flex: 1;
  min-height: 0;
  padding: 20rpx 22rpx 0;
  box-sizing: border-box;
}
.split-workbench-hint {
  display: block;
  color: #334155;
  font-size: 24rpx;
  line-height: 1.6;
}
.split-summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
  margin: 18rpx 0;
}
.split-summary-grid view {
  display: grid;
  gap: 6rpx;
  padding: 14rpx 16rpx;
  border-radius: 12rpx;
  background: #f8fafc;
}
.split-summary-grid text:first-child {
  color: #64748b;
  font-size: 20rpx;
}
.split-summary-grid text:last-child {
  color: #0f172a;
  font-size: 25rpx;
  font-weight: 900;
}
.split-workbench-groups {
  display: grid;
  gap: 14rpx;
}
.split-workbench-group {
  border: 1rpx solid #cbd5e1;
  border-radius: 14rpx;
  background: #fff;
  overflow: hidden;
}
.split-group-head-row {
  min-height: 86rpx;
  padding: 12rpx 14rpx;
  justify-content: space-between;
  gap: 12rpx;
  flex-wrap: nowrap;
}
.split-group-toggle {
  flex: 1;
  width: 100%;
  min-width: 0;
  min-height: 58rpx;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  display: flex;
  align-items: center;
  gap: 8rpx;
  overflow: hidden;
  text-align: left;
}
.split-group-summary {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 7rpx;
  overflow: hidden;
  white-space: nowrap;
}
.split-group-name {
  min-width: 0;
  overflow: hidden;
  color: #0f172a;
  font-size: 23rpx;
  font-weight: 900;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.split-group-detail-count {
  flex: none;
  color: #64748b;
  font-size: 20rpx;
  font-weight: 400;
  white-space: nowrap;
}
.split-group-price-status {
  flex: none;
  padding: 1rpx 9rpx;
  border: 1rpx solid #d6b98e;
  border-radius: 999rpx;
  background: #fffaf0;
  color: #8a5a20;
  font-size: 18rpx;
  font-weight: 800;
  line-height: 28rpx;
  white-space: nowrap;
}
.split-group-price-status.priced {
  border-color: #9fd5bc;
  background: #effaf4;
  color: #187354;
}
.split-receive-sites {
  flex: none;
  gap: 8rpx;
  flex-wrap: nowrap;
}
.split-site-option {
  width: auto;
  min-height: 54rpx;
  margin: 0;
  padding: 0 12rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 10rpx;
  background: #fff;
  color: #334155;
  font-size: 19rpx;
  white-space: nowrap;
}
.split-site-option.active {
  border-color: #86c9ae;
  background: #ecfdf5;
  color: #187354;
}
.split-detail-table-scroll {
  width: 100%;
  border-top: 1rpx solid #e2e8f0;
  background: #f8fafc;
}
.split-detail-table {
  width: 980rpx;
  padding: 10rpx;
  box-sizing: border-box;
}
.split-detail-table-row {
  display: grid;
  grid-template-columns: 54rpx 210rpx 220rpx 78rpx 180rpx 180rpx;
  align-items: center;
  min-height: 62rpx;
  padding: 0 10rpx;
  border-top: 1rpx solid #e2e8f0;
  border-radius: 8rpx;
  color: #475569;
  font-size: 20rpx;
  box-sizing: border-box;
}
.split-detail-table-row:nth-child(2n + 1) {
  background: #f1f5f9;
}
.split-detail-table-head {
  min-height: 54rpx;
  border-top: 0;
  background: #fff !important;
  color: #64748b;
  font-weight: 700;
}
.split-detail-name {
  color: #0f172a;
  font-weight: 900;
}
.split-detail-table-row text {
  padding: 0 6rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.split-drawing-badge {
  justify-self: start;
  padding: 4rpx 10rpx !important;
  border-radius: 999rpx;
  background: #f1f5f9;
  color: #64748b;
}
.split-drawing-badge.has-drawing {
  background: #ecfdf5;
  color: #15803d;
}
.split-drawing-cell {
  display: flex;
  align-items: center;
  gap: 5rpx;
}
.split-drawing-cell button {
  width: 40rpx;
  height: 40rpx;
  margin: 0;
  padding: 0;
  border: 1rpx solid #bfdbfe;
  border-radius: 8rpx;
  background: #eff6ff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.split-detail-empty {
  padding: 24rpx;
  color: #64748b;
  font-size: 22rpx;
}
.split-scroll-bottom-space {
  height: 24rpx;
}
.split-workbench-footer {
  flex: none;
  padding: 14rpx 22rpx calc(14rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid #e2e8f0;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10rpx;
}
.split-workbench-footer .primary-wide-btn,
.split-maintain-btn {
  width: auto;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
}
.split-maintain-btn {
  min-height: 68rpx;
  padding: 0 18rpx;
  border: 0;
  border-radius: 10rpx;
  background: #0f594d;
  color: #fff;
  font-size: 21rpx;
  font-weight: 900;
}
.split-readonly-message {
  color: #64748b;
  font-size: 21rpx;
  line-height: 1.5;
  text-align: right;
}
.popup-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18rpx;
  font-size: 30rpx;
  font-weight: 900;
}
.popup-head button {
  width: 52rpx;
  height: 52rpx;
  background: #f1f5f9;
  border-radius: 50%;
}
.popup-row {
  display: flex;
  gap: 12rpx;
}
.popup-row input {
  flex: 1;
  height: 66rpx;
  padding: 0 18rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  font-size: 24rpx;
}
.popup-row button,
.primary-wide-btn {
  height: 66rpx;
  margin: 0;
  border: 0;
  border-radius: 10rpx;
  background: #2f6f5f;
  color: #fff;
  font-size: 24rpx;
  font-weight: 900;
}
.popup-row button {
  width: 112rpx;
}
.status-query-popup {
  max-height: 82vh;
  overflow-y: auto;
}
.status-query-filters {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 14rpx;
  color: #475569;
  font-size: 22rpx;
}
.status-query-picker {
  min-width: 132rpx;
  padding: 10rpx 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #f8fafc;
  color: #0f172a;
  font-size: 22rpx;
}
.status-query-loading,
.status-query-error,
.status-query-empty {
  font-size: 22rpx;
}
.status-query-loading {
  color: #64748b;
}
.status-query-error {
  margin-top: 14rpx;
  color: #dc2626;
}
.status-query-result {
  margin-top: 18rpx;
  border-top: 1rpx solid #e2e8f0;
  padding-top: 16rpx;
}
.status-query-heading,
.status-order-main,
.status-order-state {
  display: flex;
  justify-content: space-between;
  gap: 12rpx;
}
.status-query-heading {
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 900;
}
.status-query-heading text:last-child {
  color: #64748b;
  font-weight: 500;
}
.status-query-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
  margin-top: 14rpx;
}
.status-query-summary view {
  display: grid;
  gap: 6rpx;
  padding: 12rpx;
  border-radius: 10rpx;
  background: #f1f5f9;
}
.status-query-summary text:first-child,
.status-order-card > text {
  color: #64748b;
  font-size: 20rpx;
}
.status-query-summary text:last-child {
  color: #0f172a;
  font-size: 28rpx;
  font-weight: 900;
}
.status-order-list {
  display: grid;
  gap: 10rpx;
  margin-top: 14rpx;
}
.status-order-card {
  display: grid;
  gap: 6rpx;
  padding: 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
}
.status-order-main text:first-child {
  color: #0f172a;
  font-size: 23rpx;
  font-weight: 900;
}
.status-order-main text:last-child,
.status-order-state {
  color: #64748b;
  font-size: 20rpx;
}
.status-order-state text:first-child {
  color: #2563eb;
}
.status-query-empty {
  margin-top: 14rpx;
  color: #64748b;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14rpx;
}
.form-grid label,
.form-field {
  display: grid;
  gap: 8rpx;
  color: #334155;
  font-size: 22rpx;
  font-weight: 900;
}
.form-grid input,
.form-grid textarea,
.form-field textarea,
.picker-value {
  min-height: 62rpx;
  padding: 12rpx 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #f8fafc;
  box-sizing: border-box;
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 500;
}
.form-error-text {
  color: #dc2626;
  font-size: 19rpx;
  font-weight: 500;
}
.price-approval-route-hint {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  margin: 16rpx 0;
  padding: 16rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 12rpx;
  background: #eff6ff;
}
.price-approval-route-hint > view {
  display: grid;
  gap: 4rpx;
}
.price-approval-route-hint text:first-child {
  color: #1e3a8a;
  font-size: 22rpx;
  font-weight: 900;
}
.price-approval-route-hint text:last-child {
  color: #475569;
  font-size: 20rpx;
  line-height: 1.5;
}
.mobile-price-approval-lines {
  margin: 16rpx 0;
}
.mobile-price-approval-line {
  margin-bottom: 12rpx;
  padding: 16rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 12rpx;
  background: #f8fafc;
}
.mobile-price-approval-line-head,
.mobile-price-approval-reference {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}
.mobile-price-approval-line-head > view {
  flex: 1;
  min-width: 0;
}
.mobile-price-approval-line-head text,
.mobile-price-approval-reference text {
  display: block;
}
.mobile-price-approval-line-head > view text:first-child {
  color: #0f172a;
  font-size: 23rpx;
  font-weight: 900;
}
.mobile-price-approval-line-head > view text:last-child,
.mobile-price-approval-line-head > text,
.mobile-price-approval-reference {
  color: #64748b;
  font-size: 19rpx;
}
.mobile-price-approval-reference {
  margin: 10rpx 0;
}
.mobile-price-approval-drawing {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 10rpx;
}
.mobile-price-approval-drawing-source {
  color: #64748b;
  font-size: 18rpx;
}
.mobile-price-approval-drawing button {
  min-width: 88rpx;
  min-height: 44rpx;
  margin: 0;
  padding: 0 10rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 8rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 18rpx;
  line-height: 42rpx;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
}
.mobile-price-approval-drawing button::after { border: 0; }
.mobile-price-approval-internal {
  margin-bottom: 10rpx;
  color: #64748b;
  font-size: 19rpx;
}
.mobile-price-matrix {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8rpx;
  margin-bottom: 12rpx;
  padding: 10rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 9rpx;
  background: #fff;
}
.mobile-price-matrix-item {
  min-width: 0;
  padding: 8rpx 10rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 8rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8rpx;
}
.mobile-price-matrix-item text:first-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #475569;
  font-size: 18rpx;
}
.mobile-price-matrix-item text:last-child { flex: 0 0 auto; color: #1d4ed8; font-size: 20rpx; font-weight: 900; }
.mobile-price-matrix-item text:last-child.lowest { color: #15803d; }
.form-grid textarea,
.form-field textarea {
  min-height: 112rpx;
  width: 100%;
}
.form-wide {
  grid-column: 1 / -1;
}
.primary-wide-btn {
  width: 100%;
  margin-top: 18rpx;
}
.secondary-wide-btn {
  width: 100%;
  height: 66rpx;
  margin: 0;
  border: 1rpx solid #bfdbfe;
  border-radius: 10rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 24rpx;
  font-weight: 900;
}
.approval-target {
  margin-bottom: 14rpx;
  padding: 14rpx;
  border-radius: 10rpx;
  background: #f8fafc;
  display: grid;
  gap: 6rpx;
}
.approval-target text:first-child {
  font-size: 25rpx;
  font-weight: 900;
}
.approval-target text:last-child {
  color: #b45309;
  font-size: 21rpx;
}
.form-section-title {
  display: block;
  margin-bottom: 8rpx;
  color: #334155;
  font-size: 22rpx;
  font-weight: 900;
}
.quote-candidate-list,
.receive-site-list {
  display: grid;
  gap: 10rpx;
  margin-bottom: 14rpx;
}
.quote-candidate-list.compact {
  max-height: 320rpx;
  overflow-y: auto;
}
.quote-candidate {
  width: 100%;
  min-height: 92rpx;
  margin: 0;
  padding: 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  text-align: left;
  box-sizing: border-box;
}
.quote-candidate.active {
  border-color: #2563eb;
  background: #eff6ff;
}
.quote-candidate > view {
  min-width: 0;
  display: grid;
  gap: 4rpx;
}
.quote-candidate > view text:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 900;
}
.quote-candidate > view text:last-child,
.quote-candidate-price text:last-child {
  color: #64748b;
  font-size: 20rpx;
}
.quote-candidate > text,
.quote-candidate-price text:first-child {
  color: #1d4ed8;
  font-size: 24rpx;
  font-weight: 900;
  white-space: nowrap;
}
.quote-candidate-price {
  align-items: end;
  text-align: right;
}
.receive-site-card {
  padding: 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #f8fafc;
  display: grid;
  gap: 10rpx;
}
.receive-site-card > view:first-child {
  display: grid;
  gap: 4rpx;
}
.receive-site-card > view:first-child text:first-child {
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 900;
}
.receive-site-card > view:first-child text:last-child {
  color: #64748b;
  font-size: 20rpx;
}
.compact-picker {
  min-height: 56rpx;
  font-size: 22rpx;
}
.split-popup-detail-list {
  display: grid;
  gap: 6rpx;
  padding-top: 10rpx;
  border-top: 1rpx solid #e2e8f0;
}
.split-popup-detail-row {
  display: grid;
  gap: 3rpx;
}
.split-popup-detail-row text:first-child {
  color: #334155;
  font-size: 21rpx;
  font-weight: 700;
}
.split-popup-detail-row text:last-child {
  color: #64748b;
  font-size: 19rpx;
}
.popup-actions {
  display: grid;
  gap: 12rpx;
}
.popup-actions .primary-wide-btn {
  margin-top: 0;
}
.purchase-todo-lite-panel {
  overflow: hidden;
}
.purchase-todo-normal-panel {
  border-top: 3rpx solid #3b82f6;
}
.purchase-todo-outsource-panel {
  border-top: 3rpx solid #8b5cf6;
}
.outsource-panel-icon {
  background: #f5f3ff;
}
.purchase-todo-lite-head {
  padding-bottom: 12rpx;
}
.purchase-todo-search {
  margin: 0 18rpx 14rpx;
  min-height: 68rpx;
  padding: 0 18rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 14rpx;
  background: #f8fafc;
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.purchase-todo-search input {
  flex: 1;
  min-width: 0;
  height: 66rpx;
  color: #0f172a;
  font-size: 23rpx;
}
.purchase-todo-search button,
.purchase-todo-detail-head button,
.purchase-todo-detail-identity button {
  width: auto;
  height: auto;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  line-height: 1;
}
.purchase-todo-search button::after,
.purchase-todo-detail-head button::after,
.purchase-todo-detail-identity button::after,
.purchase-todo-lite-card::after,
.purchase-todo-filters button::after,
.purchase-todo-detail-tabs button::after,
.purchase-todo-detail-footer button::after {
  border: 0;
}
.purchase-todo-filter-scroll {
  width: 100%;
  white-space: nowrap;
}
.purchase-todo-filters {
  padding: 0 18rpx 12rpx;
  display: inline-flex;
  gap: 10rpx;
}
.purchase-todo-filters button {
  width: auto;
  height: 56rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 999rpx;
  background: #fff;
  color: #475569;
  font-size: 21rpx;
  line-height: 54rpx;
}
.purchase-todo-filters button.active {
  border-color: #93c5fd;
  background: #eff6ff;
  color: #1d4ed8;
  font-weight: 800;
}
.purchase-todo-outsource-panel .purchase-todo-filters button.active {
  border-color: #c4b5fd;
  background: #f5f3ff;
  color: #6d28d9;
}
.purchase-todo-card-list {
  padding: 0 18rpx 18rpx;
  display: grid;
  gap: 14rpx;
}
.purchase-todo-lite-card {
  position: relative;
  width: 100%;
  margin: 0;
  padding: 18rpx;
  border: 1rpx solid #dbe4ef;
  border-left: 6rpx solid #3b82f6;
  border-radius: 14rpx;
  background: #fff;
  box-shadow: 0 5rpx 16rpx rgba(15, 23, 42, .05);
  text-align: left;
  line-height: 1.35;
  /* App.vue 的全局 button 样式是横向 flex；卡片需要纵向堆叠自身内容。 */
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
}
.purchase-todo-lite-card.domain-outsource {
  border-left-color: #8b5cf6;
}
.purchase-todo-lite-card.tone-urgent,
.purchase-todo-lite-card.tone-exception {
  border-left-color: #ef4444;
}
.purchase-todo-card-topline,
.purchase-todo-business-no,
.purchase-todo-next-action {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.purchase-todo-type-chip,
.purchase-todo-status-chip {
  padding: 6rpx 11rpx;
  border-radius: 999rpx;
  font-size: 19rpx;
  font-weight: 800;
}
.purchase-todo-type-chip {
  background: #f1f5f9;
  color: #475569;
}
.domain-outsource .purchase-todo-type-chip {
  background: #f5f3ff;
  color: #6d28d9;
}
.purchase-todo-status-chip {
  max-width: 52%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: #eff6ff;
  color: #1d4ed8;
}
.purchase-todo-status-chip.tone-action { background: #fff7ed; color: #c2410c; }
.purchase-todo-status-chip.tone-urgent,
.purchase-todo-status-chip.tone-exception { background: #fff1f2; color: #be123c; }
.purchase-todo-status-chip.tone-progress { background: #ecfdf5; color: #047857; }
.purchase-todo-card-title {
  display: block;
  margin-top: 16rpx;
  color: #0f172a;
  font-size: 27rpx;
  font-weight: 900;
  line-height: 1.45;
  white-space: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
}
.purchase-todo-business-no {
  margin-top: 7rpx;
  color: #64748b;
  font-size: 21rpx;
}
.purchase-todo-business-no text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.purchase-todo-metrics {
  margin-top: 15rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx 18rpx;
  color: #475569;
  font-size: 20rpx;
}
.purchase-todo-next-action {
  margin-top: 15rpx;
  padding-top: 13rpx;
  border-top: 1rpx solid #eef2f7;
  justify-content: flex-start;
  color: #334155;
  font-size: 21rpx;
}
.purchase-todo-next-action text:first-child {
  flex-shrink: 0;
  color: #2563eb;
  font-weight: 900;
}
.purchase-todo-detail-sheet {
  height: 90vh;
  border-radius: 26rpx 26rpx 0 0;
  background: #f8fafc;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.purchase-todo-detail-head {
  padding: 22rpx 24rpx 16rpx;
  border-bottom: 1rpx solid #e2e8f0;
  background: #fff;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20rpx;
}
.purchase-todo-detail-head > view {
  min-width: 0;
  display: grid;
  gap: 6rpx;
}
.purchase-todo-detail-head > view text:first-child {
  color: #0f172a;
  font-size: 29rpx;
  font-weight: 900;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.purchase-todo-detail-head > view text:last-child {
  color: #64748b;
  font-size: 20rpx;
}
.purchase-todo-detail-head button {
  padding: 8rpx;
}
.purchase-todo-detail-identity {
  padding: 14rpx 24rpx;
  border-bottom: 1rpx solid #eef2f7;
  background: #fff;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
}
.purchase-todo-detail-identity > view {
  min-width: 0;
  display: grid;
  gap: 4rpx;
}
.purchase-todo-detail-identity > view text:first-child {
  color: #94a3b8;
  font-size: 18rpx;
}
.purchase-todo-detail-identity > view text:last-child {
  color: #334155;
  font-size: 21rpx;
  word-break: break-all;
}
.purchase-todo-detail-identity button {
  flex-shrink: 0;
  padding: 8rpx 10rpx;
  color: #2563eb;
  font-size: 20rpx;
  display: flex;
  align-items: center;
  gap: 6rpx;
}
.purchase-todo-detail-tabs {
  padding: 12rpx 24rpx 0;
  background: #fff;
  display: flex;
  gap: 8rpx;
}
.purchase-todo-detail-tabs button {
  flex: 1;
  height: 58rpx;
  margin: 0;
  padding: 0;
  border: 0;
  border-bottom: 4rpx solid transparent;
  border-radius: 0;
  background: transparent;
  color: #64748b;
  font-size: 22rpx;
  line-height: 56rpx;
}
.purchase-todo-detail-tabs button.active {
  border-bottom-color: #2563eb;
  color: #1d4ed8;
  font-weight: 900;
}
.purchase-todo-detail-scroll {
  flex: 1;
  min-height: 0;
  height: 0;
}
.purchase-todo-overview,
.purchase-todo-detail-rows,
.purchase-todo-flow-list {
  padding: 20rpx 22rpx 34rpx;
}
.purchase-todo-current-task {
  padding: 18rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 14rpx;
  background: #eff6ff;
  display: grid;
  gap: 7rpx;
}
.purchase-todo-current-task text:first-child {
  color: #2563eb;
  font-size: 19rpx;
  font-weight: 900;
}
.purchase-todo-current-task text:nth-child(2) {
  color: #0f172a;
  font-size: 25rpx;
  font-weight: 900;
}
.purchase-todo-current-task text:last-child {
  color: #475569;
  font-size: 20rpx;
  line-height: 1.55;
}
.purchase-todo-overview-grid {
  margin-top: 16rpx;
  padding: 4rpx 18rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 14rpx;
  background: #fff;
}
.purchase-todo-overview-grid > view {
  padding: 15rpx 0;
  border-bottom: 1rpx solid #eef2f7;
  display: flex;
  justify-content: space-between;
  gap: 22rpx;
  font-size: 21rpx;
}
.purchase-todo-overview-grid > view:last-child { border-bottom: 0; }
.purchase-todo-overview-grid > view text:first-child { color: #64748b; }
.purchase-todo-overview-grid > view text:last-child { color: #0f172a; font-weight: 700; text-align: right; }
.purchase-todo-detail-rows {
  display: grid;
  gap: 12rpx;
}
.purchase-todo-detail-row-card {
  padding: 16rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 13rpx;
  background: #fff;
  display: grid;
  gap: 8rpx;
}
.purchase-todo-detail-row-head {
  display: flex;
  justify-content: space-between;
  gap: 16rpx;
}
.purchase-todo-detail-row-head text:first-child { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.purchase-todo-detail-row-head text:last-child,
.purchase-todo-detail-row-card > text { color: #64748b; font-size: 19rpx; }
.purchase-todo-detail-row-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx 16rpx;
  color: #475569;
  font-size: 19rpx;
}
.purchase-todo-detail-drawing {
  padding-top: 10rpx;
  border-top: 1rpx solid #eef2f7;
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.purchase-todo-detail-drawing > text {
  flex: 1;
  color: #475569;
  font-size: 19rpx;
}
.purchase-todo-detail-drawing button {
  width: auto;
  height: 46rpx;
  margin: 0;
  padding: 0 14rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 9rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 19rpx;
  line-height: 44rpx;
}
.purchase-todo-detail-drawing button::after { border: 0; }
.purchase-todo-flow-list {
  display: grid;
}
.purchase-todo-flow-step {
  position: relative;
  min-height: 82rpx;
  padding-left: 42rpx;
}
.purchase-todo-flow-step::before {
  content: '';
  position: absolute;
  left: 12rpx;
  top: 22rpx;
  bottom: -10rpx;
  width: 2rpx;
  background: #cbd5e1;
}
.purchase-todo-flow-step:last-child::before { display: none; }
.purchase-todo-flow-dot {
  position: absolute;
  left: 4rpx;
  top: 5rpx;
  width: 18rpx;
  height: 18rpx;
  border: 4rpx solid #cbd5e1;
  border-radius: 50%;
  background: #fff;
}
.purchase-todo-flow-step.done .purchase-todo-flow-dot { border-color: #10b981; background: #10b981; }
.purchase-todo-flow-step.current .purchase-todo-flow-dot { border-color: #2563eb; background: #dbeafe; }
.purchase-todo-flow-step > view { display: grid; gap: 5rpx; }
.purchase-todo-flow-step > view text:first-child { color: #334155; font-size: 22rpx; font-weight: 900; }
.purchase-todo-flow-step > view text:last-child { color: #64748b; font-size: 19rpx; }
.purchase-todo-flow-step.pending > view { opacity: .62; }
.purchase-todo-detail-footer {
  padding: 14rpx 20rpx calc(14rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid #e2e8f0;
  background: #fff;
  display: flex;
  gap: 12rpx;
}
.purchase-todo-detail-footer button {
  flex: 1;
  height: 68rpx;
  margin: 0;
  padding: 0 14rpx;
  border-radius: 12rpx;
  font-size: 22rpx;
  font-weight: 900;
  line-height: 66rpx;
}
.purchase-todo-detail-footer button.secondary { border: 1rpx solid #cbd5e1; background: #fff; color: #334155; }
.purchase-todo-detail-footer button.primary { border: 1rpx solid #2563eb; background: #2563eb; color: #fff; }
.bottom-anchor {
  height: 1rpx;
}
.page .agent-notification-bell { margin-left: 0; }
.content-inner { padding: 18rpx 20rpx calc(120rpx + env(safe-area-inset-bottom)); }
.todo-page { max-width: 960rpx; margin: 0 auto; display: flex; flex-direction: column; gap: 18rpx; }
.todo-title-row {
  order: -2;
  width: 100%;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}
.todo-page .view-title { order: -2; }
.todo-title-row .view-title { flex: 1; min-width: 0; }
.todo-title-row .todo-title-notification { flex: 0 0 auto; margin-left: auto; }
.view-title { margin: 4rpx 0 0; font-size: 38rpx; letter-spacing: 0; }
.purchase-workbench-primary { order: 0; margin-bottom: 0; border-color: #ccd9e8; border-radius: 12rpx; box-shadow: 0 8rpx 22rpx rgba(15, 23, 42, .035); }
.purchase-workbench-primary .panel-head { min-height: 102rpx; padding: 18rpx 20rpx; }
.purchase-workbench-primary .panel-icon { width: 56rpx; height: 56rpx; border-radius: 10rpx; background: #edf5ff; }
.purchase-workbench-primary .workbench-search { margin: 0 20rpx 16rpx; min-height: 70rpx; border-radius: 10rpx; border-color: #d6e1ee; background: #fff; }
.purchase-workbench-primary .workbench-tree { padding: 0 16rpx 20rpx; gap: 24rpx; }
.purchase-workbench-primary .workbench-group { border-radius: 10rpx; border-color: #d6e1ee; box-shadow: none; }
.purchase-workbench-primary .workbench-load-more {
  margin: 0 20rpx 20rpx;
  min-height: 68rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  border: 1rpx solid #cbdcf2;
  border-radius: 10rpx;
  background: #f8fbff;
  color: #2563eb;
  font-size: 26rpx;
}
.purchase-workbench-primary .workbench-load-more[disabled] { opacity: .6; }
.state-card.dashed { border-style: dashed; border-color: #a8c2de; background: #f7fbff; }
.purchase-workbench-tabs {
  order: -1;
  display: flex;
  align-items: flex-end;
  min-height: 72rpx;
  border-bottom: 1rpx solid #dbe4ef;
  gap: 28rpx;
}
.purchase-workbench-tab {
  position: relative;
  width: auto;
  min-width: 132rpx;
  height: 72rpx;
  margin: 0;
  padding: 0 4rpx;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-size: 24rpx;
  font-weight: 800;
}
.purchase-workbench-tab.active {
  color: #2563eb;
}
.purchase-workbench-tab-underline {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1rpx;
  height: 4rpx;
  background: #2563eb;
}
.purchase-workbench-tab-count {
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 7rpx;
  border-radius: 999rpx;
  background: #ef4444;
  color: #fff;
  font-size: 18rpx;
  line-height: 30rpx;
  text-align: center;
}
.workbench-status-picker {
  display: block;
  margin: 0 20rpx 16rpx;
}
.workbench-status-picker-value {
  min-height: 62rpx;
  padding: 0 18rpx;
  border: 1rpx solid #d6e1ee;
  border-radius: 10rpx;
  background: #fff;
  display: flex;
  align-items: center;
  gap: 10rpx;
  color: #334155;
  font-size: 22rpx;
}
.workbench-status-picker-label {
  margin-right: auto;
  color: #64748b;
}
.outsource-quote-layer {
  position: fixed;
  z-index: 10000;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: flex-end;
}
.outsource-quote-mask {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: rgba(0, 0, 0, .4);
}
.outsource-quote-content {
  position: relative;
  z-index: 1;
  width: 100%;
  animation: outsource-quote-slide-up .24s ease-out;
}
@keyframes outsource-quote-slide-up {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
</style>
