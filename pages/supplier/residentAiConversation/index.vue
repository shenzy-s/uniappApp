<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">供应商工作台</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
      <agent-notification-bell role-resident="supplier" @open="handleNotificationOpen" />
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

    <scroll-view class="content-scroll" scroll-y :show-scrollbar="false" :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="content-inner">
        <view v-if="currentMode === 'todo'" class="todo-page">
          <view class="page-title-row">
            <text class="view-title">供应商待办事项</text>
            <button class="small-btn app-refresh-button" :disabled="roleQueueLoading || supplierExceptionLoading || archivedReconcileLoading" @click="refreshSupplierTodoPage">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>

          <view id="supplier-exception-workbench-anchor">
            <supplier-exception-workbench
              :items="supplierExceptionItems"
              :archived-items="supplierExceptionArchivedItems"
              :loading="supplierExceptionLoading"
              :error="supplierExceptionError"
              :submitting-key="supplierExceptionSubmittingKey"
              @refresh="loadSupplierExceptions"
              @submit="submitSupplierExceptionReply"
              @conversation="openSupplierException"
              @expanded="keepSupplierExceptionVisible"
            />
          </view>

          <view class="agent-task-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">当前待办任务</text>
                <text class="panel-subtitle">{{ supplierTodoTotal ? `${supplierTodoTotal} 项需要处理` : '没有需要处理的任务卡' }}</text>
              </view>
              <button class="small-btn app-refresh-button" :disabled="roleQueueLoading || archivedReconcileLoading" @click="refreshSupplierTodoPage">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>

            <view v-if="supplierTodoTotal" class="todo-stats">
              <view><text>待处理</text><text>{{ supplierTodoStats.pending }}</text></view>
              <view><text>处理中</text><text>{{ supplierTodoStats.inProgress }}</text></view>
              <view><text>外部等待</text><text>{{ supplierTodoStats.waitingExternal }}</text></view>
            </view>

            <view v-if="roleQueueLoading && !supplierTodoTotal" class="state-card">正在读取待办...</view>
            <view v-else-if="roleQueueError" class="state-card error">{{ roleQueueError }}</view>
            <view v-else-if="!supplierTodoTotal" class="agent-empty-card">
              <uni-icons type="list" size="19" color="#334155" />
              <view>
                <text>暂无待办任务</text>
                <text>当前没有需要接单、报价或发货的任务，供应商通知请查看右上角铃铛。</text>
              </view>
            </view>

            <view v-if="supplierSupplyTasks.length" class="supplier-supply-todo-group">
              <view class="supplier-supply-group-head">
                <view class="supplier-order-group-icon"><uni-icons type="paperplane" size="17" color="#2563eb" /></view>
                <view>
                  <text>委外供料发货</text>
                  <text>{{ supplierSupplyTasks.length }} 项，确认后生成发货单</text>
                </view>
              </view>
              <view class="supplier-supply-list">
                <view v-for="task in supplierSupplyTasks" :key="taskKey(task)" class="supplier-supply-card">
                  <view class="supplier-supply-card-head">
                    <view>
                      <view class="supplier-supply-badges">
                        <text>待处理</text>
                        <text>{{ supplierSupplySourceLabel(task) }}</text>
                      </view>
                      <text class="supplier-supply-title">{{ supplierSupplyTitle(task) }}</text>
                      <text class="supplier-supply-summary">{{ supplierSupplySummary(task) }}</text>
                    </view>
                    <text>{{ formatTime(firstText(task.updated_at, task.updatedAt, task.created_at, task.createdAt)) }}</text>
                  </view>

                  <view class="supplier-supply-meta">
                    <view><text>工单</text><text>{{ supplierSupplyOrderNo(task) }}</text></view>
                    <view><text>加工方</text><text>{{ supplierSupplyProcessorName(task) }}</text></view>
                    <view><text>明细</text><text>{{ supplierSupplyDetails(task).length }} 条</text></view>
                    <view><text>数量</text><text>{{ supplierSupplyQuantity(task) }}</text></view>
                  </view>

                  <view class="supplier-supply-metrics">
                    <view><text>来源</text><text>{{ supplierSupplySourceLabel(task) }}</text></view>
                    <view><text>收货地址</text><text>{{ supplierSupplyAddress(task) }}</text></view>
                  </view>

                  <view class="supplier-supply-detail-head">
                    <text>待发货明细</text>
                    <text>{{ supplierSupplyDetails(task).length }} 条</text>
                  </view>
                  <view class="supplier-supply-detail-table">
                    <view class="supplier-supply-detail-row supplier-supply-detail-header">
                      <text>零件号</text><text>名称</text><text>数量</text>
                    </view>
                    <view v-if="!supplierSupplyDetails(task).length" class="supplier-supply-detail-empty">当前任务没有返回明细。</view>
                    <view v-for="(row, index) in supplierSupplyDetails(task)" :key="`${taskKey(task)}-line-${index}`" class="supplier-supply-detail-row">
                      <text>{{ supplierSupplyPartNo(row) }}</text>
                      <text>{{ supplierSupplyPartName(row) }}</text>
                      <text>{{ supplierSupplyLineQuantity(row) }}</text>
                    </view>
                  </view>

                  <view class="supplier-supply-form">
                    <view>
                      <text>物流公司</text>
                      <input v-model="supplierSupplyForms[taskKey(task)].logisticsCompany" placeholder="可选" />
                    </view>
                    <view>
                      <text>运单号</text>
                      <input v-model="supplierSupplyForms[taskKey(task)].trackingNo" placeholder="可选" />
                    </view>
                    <view>
                      <text>备注</text>
                      <input v-model="supplierSupplyForms[taskKey(task)].remark" placeholder="可选" />
                    </view>
                  </view>
                  <button
                    class="supplier-supply-submit"
                    :disabled="supplierSupplySubmittingKey === taskKey(task)"
                    @click="submitSupplierSupplyTask(task)"
                  >
                    <uni-icons type="checkbox" size="15" color="#fff" />
                    <text>{{ supplierSupplySubmittingKey === taskKey(task) ? '提交中' : '确认发货并生成发货单' }}</text>
                  </button>
                </view>
              </view>
            </view>

            <view v-if="supplierOrderTodoTasks.length" class="supplier-order-todo-group">
              <view class="supplier-order-group-head" @click="supplierOrdersExpanded = !supplierOrdersExpanded">
                <view class="supplier-order-group-icon"><uni-icons type="list" size="17" color="#2563eb" /></view>
                <view><text>我的供应商订单</text><text>{{ supplierOrderTodoTasks.length }} 项待处理</text></view>
                <uni-icons :type="supplierOrdersExpanded ? 'top' : 'bottom'" size="15" color="#64748b" />
              </view>
              <view v-if="supplierOrdersExpanded" class="supplier-order-group-body">
                <view v-for="section in supplierTodoSections" :key="section.key" class="supplier-todo-section">
                  <view class="supplier-todo-section-head">
                    <text>{{ section.title }}</text>
                    <text>{{ section.tasks.length }} 项 · {{ section.hint }}</text>
                  </view>
                  <view class="supplier-todo-cards">
                    <view v-for="task in section.tasks" :key="taskKey(task)" class="supplier-todo-card">
                      <view class="supplier-todo-card-icon"><uni-icons type="list" size="17" color="#2f6f5f" /></view>
                      <view class="supplier-todo-card-main">
                        <view class="supplier-todo-title">
                          <text>{{ supplierTodoTitle(task) }}</text>
                          <text>{{ supplierTodoStatusText(task) }}</text>
                        </view>
                        <text class="supplier-todo-meta">{{ supplierTodoMeta(task) }}</text>
                      </view>
                      <view class="supplier-todo-actions">
                        <button class="supplier-todo-action" :disabled="busy" @click.stop="openTask(task)">
                          <uni-icons type="list" size="15" color="#fff" />
                          <text>{{ supplierTodoActionLabel(task) }}</text>
                        </button>
                        <button v-if="canSupplierTodoReportException(task)" class="supplier-todo-exception" :disabled="busy" @click.stop="openSupplierOrderExceptionReport(task)">
                          <uni-icons type="info" size="15" color="#dc2626" />
                          <text>异常上报</text>
                        </button>
                      </view>
                    </view>
                  </view>
                </view>
              </view>
            </view>

            <view v-if="supplierReconcileTasks.length" class="supplier-order-todo-group reconcile-todo-group">
              <view class="supplier-order-group-head" @click="supplierReconcileExpanded = !supplierReconcileExpanded">
                <view class="supplier-order-group-icon reconcile-group-icon"><uni-icons type="compose" size="17" color="#2f6f5f" /></view>
                <view><text>对账待处理</text><text>{{ supplierReconcileTasks.length }} 项对账任务，展开后处理</text></view>
                <uni-icons :type="supplierReconcileExpanded ? 'top' : 'bottom'" size="15" color="#64748b" />
              </view>
              <view v-if="supplierReconcileExpanded" class="supplier-reconcile-list">
                <view v-for="task in supplierReconcileTasks" :key="supplierReconcileTaskKey(task)" class="supplier-reconcile-card">
                  <view class="supplier-reconcile-card-head">
                    <view>
                      <text>{{ supplierReconcileTitle(task) }}</text>
                      <text>{{ supplierReconcileBusinessTitle(task) }}</text>
                    </view>
                    <text :class="{ progress: supplierReconcileTaskIsProgress(task) }">
                      {{ supplierReconcileTaskIsProgress(task) ? '进行中' : '待处理' }}
                    </text>
                  </view>
                  <view class="supplier-reconcile-card-meta">
                    <text>{{ supplierReconcileMonth(task) }}</text>
                    <text>{{ supplierReconcilePartner(task) }}</text>
                    <text>{{ supplierReconcileLedgerCount(task) }} 条明细</text>
                  </view>
                  <view :class="['supplier-reconcile-actions', { 'progress-only': supplierReconcileTaskIsProgress(task) }]">
                    <button :disabled="supplierReconcileTaskBusy(task)" @click="previewSupplierReconcile(task)">预览</button>
                    <template v-if="supplierReconcileTaskIsActionable(task)">
                      <button :disabled="supplierReconcileTaskBusy(task) || reconcileLineDisputeCountForTask(task) > 0 || hasUnsubmittedSupplierWholeDispute(task)" @click="confirmSupplierReconcile(task)">确认对账</button>
                      <button :disabled="supplierReconcileTaskBusy(task)" @click="openSupplierReconcileDispute(task)">提出异议</button>
                    </template>
                  </view>
                  <text v-if="supplierReconcileTaskIsProgress(task)" class="supplier-reconcile-progress-notice">
                    采购方正在处理本次异议，可随时预览异议明细、调整金额和最新审批进度。
                  </text>
                  <text v-if="reconcileLineDisputeCountForTask(task)" class="supplier-reconcile-line-notice">
                    已暂存 {{ reconcileLineDisputeCountForTask(task) }} 条明细异议，尚未同步网页端，请点击“提出异议”后正式提交。
                  </text>
                  <view v-if="supplierReconcileTaskIsActionable(task) && supplierReconcileDisputeTaskKey === supplierReconcileTaskKey(task)" class="supplier-reconcile-dispute">
                    <view>
                      <text>整单期望最终金额（选填）</text>
                      <input v-model="supplierReconcileDisputeAmount" type="digit" :disabled="reconcileLineDisputeCountForTask(task) > 0" placeholder="填写异议后的最终对账金额" />
                    </view>
                    <view v-if="supplierReconcileDisputeAmount.trim()" class="supplier-reconcile-whole-amount-preview">
                      <view><text>当前对账金额</text><text>¥{{ moneyText(supplierWholeDraftComparison(task).beforeAmount) }}</text></view>
                      <view><text>期望最终金额</text><text>¥{{ moneyText(supplierWholeDraftComparison(task).requestedFinalAmount) }}</text></view>
                      <view><text>异议后对账金额</text><text>¥{{ moneyText(supplierWholeDraftComparison(task).afterAmount) }}</text></view>
                      <text>金额变化 {{ signedReconcileMoney(supplierWholeDraftComparison(task).differenceAmount) }}；提交值就是异议后的最终金额。</text>
                    </view>
                    <view>
                      <text>整单异议原因</text>
                      <textarea v-model="supplierReconcileDisputeReason" maxlength="500" :placeholder="reconcileLineDisputeCountForTask(task) ? '已选择明细异议，可补充整单说明' : '请说明异议原因'" :show-confirm-bar="false" />
                    </view>
                    <view class="supplier-reconcile-dispute-actions">
                      <button :disabled="supplierReconcileTaskSubmitting(task)" @click="cancelSupplierReconcileDispute">取消</button>
                      <button :disabled="supplierReconcileTaskSubmitting(task)" @click="submitSupplierReconcileDispute(task)">{{ supplierReconcileTaskSubmitting(task) ? '提交中...' : '提交异议' }}</button>
                    </view>
                  </view>
                </view>
              </view>
            </view>

            <view class="archived-reconcile-panel">
              <view class="archived-reconcile-head">
                <view>
                  <text>已归档对账</text>
                  <text>{{ archivedReconcileLoading ? '正在读取' : `${filteredArchivedReconcileRows.length} 张对账单，可预览或下载 Excel` }}</text>
                </view>
              <button class="small-btn app-refresh-button" :disabled="archivedReconcileLoading" @click="loadArchivedReconcileRows"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
              </view>
              <view class="archived-reconcile-tools">
                <picker :range="archivedReconcileMonthOptions" :value="archivedReconcileMonthIndex" @change="changeArchivedReconcileMonth">
                  <view class="archived-reconcile-month-picker">
                    <view><text>对账月份</text><text>{{ archivedReconcileMonthLabel }}</text></view>
                    <uni-icons type="bottom" size="14" color="#64748b" />
                  </view>
                </picker>
                <button class="small-btn" @click="archivedReconcileCollapsed = !archivedReconcileCollapsed">
                  {{ archivedReconcileCollapsed ? '展开' : '收起' }}
                </button>
              </view>
              <view v-if="!archivedReconcileCollapsed">
                <view v-if="archivedReconcileLoading && !archivedReconcileRows.length" class="state-card">正在读取对账记录...</view>
                <view v-else-if="!filteredArchivedReconcileRows.length" class="agent-empty-card">
                  <uni-icons type="list" size="19" color="#334155" />
                  <view>
                    <text>暂无已归档对账单</text>
                    <text>{{ archivedReconcileMonthFilter ? '当前账期暂无已归档对账单。' : '当前账户暂无已归档对账单。' }}</text>
                  </view>
                </view>
                <view v-else class="archived-reconcile-list">
                  <view v-for="item in filteredArchivedReconcileRows" :key="archivedReconcileKey(item)" class="archived-reconcile-card">
                    <view class="archived-reconcile-main" @tap="previewArchivedReconcile(item)">
                      <text>{{ archivedReconcilePartner(item) }}</text>
                      <text>{{ archivedReconcileMonth(item) }} · {{ archivedReconcileNo(item) }}</text>
                    </view>
                    <view class="archived-reconcile-tags">
                      <text>{{ firstText(item.statusLabel, '已归档') }}</text>
                      <text>{{ Number(item.ledgerCount || 0) }} 条明细</text>
                      <text>¥{{ moneyText(reconcileStatementSettlementAmount(item)) }}</text>
                      <text>{{ archivedReconcileTime(item) }}</text>
                    </view>
                    <view class="archived-reconcile-actions">
                      <button @tap.stop="previewArchivedReconcile(item)">查看明细</button>
                    </view>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else-if="currentMode === 'orderCenter'" class="order-page">
          <view v-if="orderNotice" class="top-notice">{{ orderNotice }}</view>

          <view class="order-head-row">
            <view>
              <text class="order-title">我的供应商订单</text>
              <text class="order-subtitle">待办显示待报价和待接单；待发货订单按模号分组查看。</text>
            </view>
            <view class="order-actions">
              <button class="small-btn app-refresh-button" :disabled="orderLoading" @click="loadSupplierOrders">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
              <button class="small-btn" @click="startNewChat">
                <uni-icons type="plusempty" size="15" color="#334155" />
                <text>新建会话</text>
              </button>
              <button class="primary-small" @click="openTodo">打开待办事项</button>
            </view>
          </view>

          <view class="order-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input v-model="orderQueryDraft" confirm-type="search" placeholder="按模号、订单号或供应商查询待发货订单" @confirm="applyOrderQuery" />
            <button class="query-btn" :disabled="orderLoading" @click="applyOrderQuery">查询</button>
          </view>

          <view class="filter-row">
            <button v-for="item in shipmentFilters" :key="item.value" :class="shipmentStatus === item.value ? 'filter-chip active' : 'filter-chip'" @click="changeShipmentStatus(item.value)">
              {{ item.label }}
            </button>
            <view class="order-count">
              <text>{{ filteredOrderRows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <view v-if="supplierExportOpenError" class="supplier-export-retry">
            <text>{{ supplierExportOpenError }}</text>
            <text>{{ supplierExportRetryFile?.fileName }}</text>
            <button :disabled="orderExporting" @click="retrySupplierExportOpen">重新打开</button>
          </view>
          <view v-if="orderError" class="state-card error">{{ orderError }}</view>
          <view v-else-if="orderLoading && !filteredOrderRows.length" class="state-card">正在读取订单...</view>
          <view v-else-if="!filteredOrderRows.length" class="large-empty">当前没有匹配的待发货订单。</view>
          <view v-else class="supplier-order-list">
            <view v-for="group in groupedSupplierOrders" :key="group.moldNo" class="supplier-order-group">
              <view class="group-head" @click="toggleGroup(group.moldNo)">
                <uni-icons :type="expandedGroups[group.moldNo] ? 'bottom' : 'right'" size="14" color="#334155" />
                <text>{{ group.moldNo }}</text>
                <text>{{ orderGroupRunningText(group) }}</text>
              </view>
              <view v-if="expandedGroups[group.moldNo]" class="group-orders">
                <view v-for="order in group.orders" :key="orderKey(order)" class="supplier-order-card">
                  <view class="supplier-order-summary" @click="toggleOrderDetails(order)">
                    <uni-icons :type="expandedOrders[orderKey(order)] ? 'bottom' : 'right'" size="14" color="#475569" />
                    <view class="supplier-order-main">
                      <view class="supplier-order-title-row">
                        <text class="supplier-order-no">采购订单号：{{ orderNo(order) }}</text>
                        <text class="status-pill">{{ supplierOrderStatusText(order) }}</text>
                      </view>
                      <text class="supplier-order-meta">{{ orderMeta(order) }}</text>
                    </view>
                  </view>

                  <view :class="supplierOrderActionsClass(order)">
                    <button v-if="supplierOrderCanRegisterShipment(order)" class="shipment-button" @click.stop="openShipmentRegistration(order)">
                      <uni-icons type="paperplane" size="16" color="#ffffff" />
                      <text>发货登记</text>
                    </button>
                    <button v-if="supplierOrderHasShipment(order)" class="preview-button" :disabled="deliveryListLoading" @click.stop="openDeliveryList(order)">
                      <uni-icons type="list" size="16" color="#334155" />
                      <text>{{ supplierOrderDeliveryButtonText(order) }}</text>
                    </button>
                    <button class="exception-button" :disabled="exceptionOpening" @click.stop="openSupplierOrderExceptionReport(order)">
                      <uni-icons type="info" size="16" color="#dc2626" />
                      <text>异常上报</text>
                    </button>
                  </view>

                  <view v-if="expandedOrders[orderKey(order)]" class="supplier-order-detail">
                    <view v-if="orderDetailLoading[orderKey(order)]" class="detail-state">正在加载订单明细...</view>
                    <view v-else-if="orderDetailErrors[orderKey(order)]" class="detail-state error">{{ orderDetailErrors[orderKey(order)] }}</view>
                    <scroll-view v-else-if="orderDetailsFor(order).length" scroll-x class="order-detail-scroll">
                      <view class="order-detail-table" :style="orderDetailTableStyle(order)">
                        <view class="order-detail-row order-detail-head" :style="orderDetailRowStyle(order)">
                          <text>序号</text><text>物料号</text><text>物料名称</text><text>规格/型号</text><text>材质</text><text>已入库数量</text><text>单位</text><text v-if="orderPricingModeIsQuoteAndOrder(order)">报价</text><text>{{ orderPricingModeIsQuoteAndOrder(order) ? '接单价' : '单价' }}</text><text>订购数量</text><text>小计</text><text>图纸</text>
                        </view>
                        <view v-for="(detail, index) in orderDetailsFor(order)" :key="detailKey(detail, index)" class="order-detail-row" :style="orderDetailRowStyle(order)">
                          <text>{{ index + 1 }}</text>
                          <text>{{ detailMaterialNo(detail) }}</text>
                          <text>{{ detailMaterialName(detail) }}</text>
                          <text>{{ detailSpecification(detail) }}</text>
                          <text>{{ detailMaterial(detail) }}</text>
                          <text>{{ detailReceivedQuantity(detail) }}</text>
                          <text>{{ detailUnit(detail) }}</text>
                          <text v-if="orderPricingModeIsQuoteAndOrder(order)">{{ detailSupplierQuotedUnitPrice(detail) }}</text>
                          <text>{{ detailUnitPrice(detail) }}</text>
                          <text>{{ detailQuantity(detail) }}</text>
                          <text>{{ detailSubtotal(detail) }}</text>
                          <text>{{ detailDrawingStatus(detail) }}</text>
                        </view>
                      </view>
                    </scroll-view>
                    <view v-else class="detail-state">暂无订单明细。</view>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else class="chat-page">
          <view v-if="activeSupplierOrderId" class="active-order-bar">
            <view>
              <text class="active-order-label">{{ activeSupplierOrderReadonly ? '订单查询' : '待接单' }}</text>
              <text class="active-order-number">{{ orderNo(activeSupplierOrderView) }}</text>
            </view>
            <button class="active-order-button" :disabled="acceptanceSubmitting" @click="openActiveAcceptance">
              {{ activeSupplierOrderReadonly ? '查看订单明细' : '查看接单信息' }}
            </button>
          </view>
          <view v-if="activeSupplierOrderReadonly && activeSupplierOrderId" class="tree-order-query-card">
            <view class="tree-order-query-icon">
              <uni-icons type="calendar" size="17" color="#2f6f5f" />
            </view>
            <button class="tree-order-query-button" @click="openActiveAcceptance">
              <uni-icons type="compose" size="16" color="#2f6f5f" />
              <text>查看订单明细</text>
              <text>采购订单号：{{ orderNo(activeSupplierOrderView) }}</text>
            </button>
          </view>
          <view v-if="!messages.length && !activeSupplierOrderReadonly" class="supplier-chat-home">
            <view class="supplier-chat-title-wrap">
              <text class="supplier-chat-title">有什么我能帮你的吗？</text>
              <text class="supplier-chat-subtitle">AI 可能会犯错，请核实重要信息。</text>
            </view>
            <view class="supplier-prompt-groups">
              <view v-for="group in supplierPromptGroups" :key="group.title" class="supplier-prompt-group">
                <text class="supplier-prompt-group-title">{{ group.title }}</text>
                <view class="supplier-prompt-list">
                  <button v-for="prompt in group.items" :key="prompt" @click="sendPrompt(prompt)">{{ prompt }}</button>
                </view>
              </view>
            </view>

          </view>
          <template v-if="messages.length">
            <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', isUserMessage(message) ? 'is-user' : 'is-assistant']">
              <view class="avatar"><text>{{ isUserMessage(message) ? '我' : 'AI' }}</text></view>
              <view class="bubble-wrap">
                <view class="message-meta">
                  <text>{{ isUserMessage(message) ? '供应商' : '供应商助手' }}</text>
                  <text>{{ formatTime(message.createdAt) }}</text>
                </view>
                <view v-if="message.content" class="bubble">
                  <text class="message-content">{{ message.content }}</text>
                </view>
                <view v-if="messageWidgetsToRender(message).length" class="widget-stack">
                  <view v-for="(widget, widgetIndex) in messageWidgetsToRender(message)" :key="widget.id || `${widget.type || 'widget'}-${widgetIndex}`" class="ai-widget-card">
                    <view class="ai-widget-head">
                      <view class="ai-widget-icon">
                        <uni-icons type="compose" size="16" color="#2563eb" />
                      </view>
                      <view class="ai-widget-title-wrap">
                        <text class="ai-widget-title">{{ widgetTitle(widget) }}</text>
                        <text v-if="widgetSubtitle(widget)" class="ai-widget-subtitle">{{ widgetSubtitle(widget) }}</text>
                      </view>
                    </view>
                    <view v-if="widgetStats(widget).length" class="ai-widget-stats">
                      <view v-for="(stat, statIndex) in widgetStats(widget)" :key="`${widgetStatLabel(stat)}-${statIndex}`">
                        <text>{{ widgetStatValue(stat) }}</text>
                        <text>{{ widgetStatLabel(stat) }}</text>
                      </view>
                    </view>
                    <text v-if="widgetMessage(widget)" class="ai-widget-message">{{ widgetMessage(widget) }}</text>
                    <view v-for="(section, sectionIndex) in widgetSections(widget)" :key="`${widgetSectionTitle(section)}-${sectionIndex}`" class="ai-widget-section">
                      <view class="ai-widget-section-head">
                        <text>{{ widgetSectionTitle(section) }}</text>
                        <text v-if="widgetSectionMeta(section)">{{ widgetSectionMeta(section) }}</text>
                      </view>
                      <scroll-view v-if="widgetRows(section).length" class="ai-widget-table-scroll" scroll-x>
                        <view class="ai-widget-table" :style="widgetTableStyle(section)">
                          <view class="ai-widget-row ai-widget-row-head" :style="widgetRowStyle(section)">
                            <text v-for="column in widgetColumns(section)" :key="column.key">{{ column.label }}</text>
                          </view>
                          <view v-for="(row, rowIndex) in widgetRows(section)" :key="`widget-row-${rowIndex}`" class="ai-widget-row" :style="widgetRowStyle(section)">
                            <text v-for="column in widgetColumns(section)" :key="column.key">{{ cellText(row[column.key]) }}</text>
                          </view>
                        </view>
                      </scroll-view>
                      <text v-else class="ai-widget-empty">{{ widgetEmptyText(section) }}</text>
                    </view>
                  </view>
                </view>
              </view>
            </view>
            <view v-if="sending" class="message-row is-assistant">
              <view class="avatar"><text>AI</text></view>
              <view class="bubble-wrap">
                <view class="bubble typing-bubble"><text class="message-content">正在回复...</text></view>
              </view>
            </view>
          </template>
        </view>

        <view id="bottom-anchor" class="bottom-anchor" />
      </view>
    </scroll-view>

    <view v-if="currentMode === 'chat'" class="input-bar">
      <button class="supplier-tool-chip input-tool-chip" @tap.stop.prevent="openOrderStatusQuery">
        <uni-icons type="search" size="15" color="#475569" />
        <text>订单状态查询</text>
      </button>
      <view class="textbox">
        <textarea
          :value="inputText"
          class="message-input"
          auto-height
          :adjust-position="true"
          :show-confirm-bar="false"
          maxlength="1000"
          placeholder="可处理采购订单沟通、发货说明或异常上报..."
          placeholder-class="message-input-placeholder"
          @input="handleInput"
          @confirm="sendMessage"
        />
      </view>
      <button class="circle-send" :disabled="sendDisabled" @tap.stop.prevent="sendMessage">
        <uni-icons type="up" size="20" color="#ffffff" />
      </button>
    </view>

    <uni-popup ref="orderStatusQueryPopup" type="center" background-color="transparent">
      <view class="order-status-dialog">
        <view class="order-status-head">
          <text class="order-status-title">订单状态查询</text>
          <button class="icon-btn" @click="closeOrderStatusQuery">
            <uni-icons type="closeempty" size="22" color="#475569" />
          </button>
        </view>
        <view class="order-status-body">
          <view class="order-status-form">
            <view class="order-status-field query-field">
              <text>模具号/订单号（可留空）</text>
              <input v-model="statusQueryDraft" confirm-type="search" placeholder="留空查看当前供应商全部订单" @confirm="submitOrderStatusQuery" />
            </view>
            <view class="order-status-field status-field">
              <text>发货状态</text>
              <picker :range="orderStatusShipmentLabels" :value="orderStatusShipmentIndex" @change="changeOrderStatusShipment">
                <view class="order-status-select">
                  <text>{{ orderStatusShipmentLabel }}</text>
                  <uni-icons type="bottom" size="14" color="#475569" />
                </view>
              </picker>
            </view>
            <button class="order-status-submit" :disabled="orderLoading" @click="submitOrderStatusQuery">查询</button>
          </view>
          <text class="order-status-hint">可留空查看当前供应商名下全部订单，再按已发货或未发货筛选。</text>
          <view v-if="statusQuerySearched" class="order-status-result">
            <text class="order-status-section-title">采购订单状态</text>
            <view class="order-status-stats">
              <view><text>关联订单</text><text>{{ orderStatusRelatedCount }}</text></view>
              <view><text>已发货</text><text>{{ orderStatusShippedCount }}</text></view>
              <view><text>未发货</text><text>{{ orderStatusUnshippedCount }}</text></view>
            </view>
            <view v-if="statusQueryLoading" class="order-status-state">正在查询订单...</view>
            <view v-else-if="statusQueryError" class="order-status-state error">{{ statusQueryError }}</view>
            <view v-else-if="!orderStatusResultRows.length" class="order-status-state">暂无匹配订单。</view>
            <view v-else class="order-status-list">
              <view v-for="order in orderStatusResultRows" :key="order.key" class="order-status-card">
                <view class="order-status-card-head">
                  <view>
                    <text class="order-status-card-no">{{ order.title }}</text>
                    <text class="order-status-card-status">{{ order.shipmentLabel }}</text>
                  </view>
                  <view>
                    <text>{{ order.typeLabel }}</text>
                    <text>{{ order.statusLabel }}</text>
                  </view>
                </view>
                <text v-if="order.secondaryText" class="order-status-card-meta">{{ order.secondaryText }}</text>
                <text v-if="order.actionText" class="order-status-card-meta">{{ order.actionText }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="orderProcessPopup" type="center" background-color="transparent" :is-mask-click="!orderProcessSubmitting">
      <view class="order-process-dialog">
        <view class="order-process-head">
          <view>
            <text class="order-process-title">{{ orderProcessReadonly ? '订单预览' : '订单处理' }}</text>
            <text class="order-process-subtitle">{{ orderProcessReadonly ? '查看已发货订单明细。' : '请核对订单明细，并完成当前待办。' }}</text>
          </view>
          <button class="icon-btn process-close" :disabled="orderProcessSubmitting" @click="closeOrderProcess">
            <uni-icons type="closeempty" size="23" color="#334155" />
          </button>
        </view>

        <scroll-view class="order-process-scroll" scroll-y :show-scrollbar="false">
          <view v-if="orderProcessLoading" class="process-loading">正在加载订单处理信息...</view>
          <template v-else>
            <view class="process-overview">
              <view class="process-overview-head">
                <view>
                  <text class="process-kicker">{{ isSupplierReplacementTask(processOrder) ? '退货补发' : '订单履约' }}</text>
                  <text class="process-order-no">采购订单号：{{ orderNo(processOrder) }}</text>
                  <text class="process-order-hint">{{ orderProcessReadonly ? '订单已发货，可核对订单料单和基础信息。' : (isSupplierReplacementTask(processOrder) ? '仅显示退货或拒收后仍需补发的物料。' : '订单已接单，可在下方选择待发物料登记发货。') }}</text>
                  <view class="process-overview-tags">
                    <text>{{ processReceiveLabel }}</text>
                    <text>{{ processPriceSourceLabel }}</text>
                    <text>优先级 {{ processPriorityLabel }}</text>
                    <text v-if="processAcceptedTime !== '-'">接单时间 {{ processAcceptedTime }}</text>
                  </view>
                </view>
                <view class="process-status">
                  <uni-icons type="checkbox-filled" size="18" color="#2f6f5f" />
                  <view><text>订单状态</text><text>{{ supplierOrderStatusText(processOrder) }}</text></view>
                </view>
                <button class="process-exception-button" :disabled="exceptionOpening" @click="openSupplierOrderExceptionReport(processOrder)">
                  <uni-icons type="info" size="16" color="#dc2626" />
                  <text>异常上报</text>
                </button>
              </view>
              <view class="process-meta-grid">
                <view><text>采购方</text><text>{{ processBuyerName }}</text></view>
                <view><text>来源申请</text><text>{{ processSourceNo }}</text></view>
                <view><text>订单交期</text><text>{{ processRequiredDate }}</text></view>
                <view><text>明细数</text><text>{{ processDisplayedOrderDetails.length }} 条</text></view>
              </view>
            </view>

            <view v-if="isSupplierReplacementTask(processOrder)" class="process-replacement-banner">
              <text class="process-replacement-title">退货补发单</text>
              <text class="process-replacement-copy">仅显示需要补发的 {{ processReplacementDetailCount }} 条物料；来源退货单 {{ processReplacementReturnNoText }}</text>
              <text class="process-replacement-note">原采购单其余明细无需重复补发</text>
            </view>

            <view class="process-section">
              <view class="process-section-head">
                <view><text>料单明细</text><text>共 {{ processDisplayedOrderDetails.length }} 条</text></view>
                <view class="process-section-actions">
                  <view class="process-price-summary">
                    <text>报价口径</text><text>{{ processPricingSummary.taxIncluded ? '含税' : '未税' }}</text><text>{{ processPricingSummary.taxIncluded ? `税率 ${processPricingSummary.taxRate}%` : '不含税' }}</text><text>{{ processPricingSummary.currencyLabel }}</text><text>合计 {{ processPricingSummary.totalText }}</text>
                  </view>
                  <button :disabled="orderDetailDownloading" @click="downloadActiveSupplierOrderDetail(processOrder)">
                    <uni-icons type="download" size="14" color="#334155" />
                    <text>{{ orderDetailDownloading ? '下载中...' : '下载明细' }}</text>
                  </button>
                  <button @click.stop="toggleProcessDetails">
                    <uni-icons :type="processDetailsExpanded ? 'top' : 'bottom'" size="14" color="#334155" />
                    <text>{{ processDetailsExpanded ? '收起料单' : '展开料单' }}</text>
                  </button>
                </view>
              </view>
              <view v-if="processTechnicalRequirements.requirements.length || processTechnicalRequirements.toleranceRows.length" class="process-technical-requirements">
                <text class="process-technical-title">技术要求</text>
                <view v-if="processTechnicalRequirements.requirements.length" class="process-technical-list">
                  <text v-for="(requirement, index) in processTechnicalRequirements.requirements" :key="`${index}-${requirement}`">{{ index + 1 }}. {{ requirement }}</text>
                </view>
                <scroll-view v-if="processTechnicalRequirements.toleranceRows.length" class="process-technical-table-scroll" scroll-x :show-scrollbar="false">
                  <view class="process-technical-table">
                    <view class="process-technical-row process-technical-head"><text>序号</text><text>规格</text><text>长度公差</text><text>厚度公差</text><text>对角公差</text></view>
                    <view v-for="(row, index) in processTechnicalRequirements.toleranceRows" :key="`${firstText(row.seq, row.sequence, index)}-${index}`" class="process-technical-row"><text>{{ firstText(row.seq, row.sequence, index + 1) }}</text><text>{{ firstText(row.spec, row.specification, '-') }}</text><text>{{ firstText(row.length_tol, row.lengthTol, '-') }}</text><text>{{ firstText(row.thick_tol, row.thickTol, '-') }}</text><text>{{ firstText(row.diag_tol, row.diagTol, '-') }}</text></view>
                  </view>
                </scroll-view>
                <view v-if="processTechnicalRequirements.toleranceRows.length" class="process-technical-mobile-list">
                  <view v-for="(row, index) in processTechnicalRequirements.toleranceRows" :key="`mobile-${firstText(row.seq, row.sequence, index)}-${index}`" class="process-technical-mobile-card">
                    <view class="process-technical-mobile-card-head"><text>公差 {{ firstText(row.seq, row.sequence, index + 1) }}</text><text>{{ firstText(row.spec, row.specification, '-') }}</text></view>
                    <view><text>长度公差</text><text>{{ firstText(row.length_tol, row.lengthTol, '-') }}</text></view>
                    <view><text>厚度公差</text><text>{{ firstText(row.thick_tol, row.thickTol, '-') }}</text></view>
                    <view><text>对角公差</text><text>{{ firstText(row.diag_tol, row.diagTol, '-') }}</text></view>
                  </view>
                </view>
              </view>
              <template v-if="processDetailsExpanded">
                <scroll-view class="process-table-scroll" scroll-x :show-scrollbar="false">
                  <view class="process-table" :style="processTableStyle">
                    <view class="process-table-row process-table-head" :style="processTableRowStyle"><text>序号</text><text>物料号</text><text>物料名称</text><text>规格/型号</text><text>材质</text><text>已入库数量</text><text>单位</text><text v-if="processShowQuoteAndOrderPrices">报价</text><text>{{ processShowQuoteAndOrderPrices ? '接单价' : '单价' }}</text><text>数量</text><text>小计</text><text>图纸</text></view>
                    <view v-for="(detail, index) in processDisplayedOrderDetails" :key="detailKey(detail, index)" class="process-table-row" :style="processTableRowStyle">
                      <text>{{ index + 1 }}</text><text>{{ detailMaterialNo(detail) }}</text><text>{{ detailMaterialName(detail) }}</text><text>{{ detailSpecification(detail) }}</text><text>{{ detailMaterial(detail) }}</text><text>{{ detailReceivedQuantity(detail) }}</text><text>{{ detailUnit(detail) }}</text><text v-if="processShowQuoteAndOrderPrices">{{ detailSupplierQuotedUnitPrice(detail) }}</text><text>{{ detailUnitPrice(detail) }}</text><text>{{ detailQuantity(detail) }}</text><text>{{ detailSubtotal(detail) }}</text><text>{{ detailDrawingStatus(detail) }}</text>
                    </view>
                  </view>
                </scroll-view>
              </template>
            </view>

            <view v-if="processShipmentHistory.length || processShipmentLoading" class="process-section process-shipment-history">
              <view class="process-section-head"><view><text>已发货记录</text><text>{{ processShipmentLoading ? '正在同步发货记录...' : '发货已生成，后续等待仓库到货确认。' }}</text></view></view>
              <view v-if="processShipmentLoading" class="process-history-loading">正在读取发货记录...</view>
              <scroll-view v-else class="process-history-scroll" scroll-x :show-scrollbar="false">
                <view class="process-history-table">
                  <view class="process-history-row process-history-head"><text>发货单</text><text>明细数</text><text>数量</text><text>预计到货</text><text>物流单号</text><text>备注</text></view>
                  <view v-for="(record, index) in processShipmentHistory" :key="`${processShipmentNo(record)}-${index}`" class="process-history-row"><text>{{ processShipmentNo(record) }}</text><text>{{ processShipmentDetailCount(record) }}</text><text>{{ processShipmentQuantity(record) }}</text><text>{{ processShipmentExpectedArrival(record) }}</text><text>{{ processShipmentLogisticsNo(record) }}</text><text>{{ processShipmentRemark(record) }}</text></view>
                </view>
              </scroll-view>
            </view>

            <view v-if="!orderProcessReadonly" class="process-section shipment-register">
              <view class="process-section-head shipment-register-head">
                <view><text>{{ isSupplierReplacementTask(processOrder) ? '补发登记' : '发货登记' }}</text><text>{{ isSupplierReplacementTask(processOrder) ? '仅显示退货或拒收后仍需补发的物料' : '仅显示当前订单尚未发完的物料' }}</text></view>
                <view class="process-selection-actions">
                  <text>已选 {{ processSelectedCount }} 项</text>
                  <button @click="selectAllProcessDetails">全选可发</button>
                  <button @click="clearProcessDetails">清空</button>
                </view>
              </view>

              <picker :range="processDestinationLabels" :value="processDestinationIndex" @change="changeProcessDestination">
                <view :class="processSelectedDestination ? 'process-field process-destination' : 'process-field process-destination placeholder'">
                  <uni-icons type="location" size="17" color="#2f6f5f" />
                  <view><text>本次统一收货点</text><text>{{ processDestinationLabel }}</text></view>
                  <uni-icons type="right" size="15" color="#64748b" />
                </view>
              </picker>
              <view class="process-form-item process-address">
                <text>本次收货地址</text>
                <input v-model="processForm.receiverAddress" placeholder="请确认本次收货地址" />
              </view>

              <view class="process-form-grid">
                <view class="process-form-item"><text>物流单号 / 车牌</text><input v-model="processForm.logisticsNo" placeholder="可选" /></view>
                <view class="process-form-item"><text>预计到货时间</text><input v-model="processForm.expectedArrivalTime" placeholder="如 2026-07-20 15:00" /></view>
              </view>
              <view class="process-form-item process-remark"><text>发货备注</text><input v-model="processForm.remark" placeholder="填写本次发货说明（可选）" /></view>

              <view v-if="processDetailsLoading" class="process-loading compact">正在读取可发物料...</view>
              <view v-else-if="!processAvailableDetails.length" class="process-empty">{{ isSupplierReplacementTask(processOrder) ? '当前订单没有可登记补发的物料。' : '当前订单没有可登记发货的物料。' }}</view>
              <view v-else class="process-detail-list">
                <view v-for="item in processAvailableDetails" :key="item.id" :class="item.selected ? 'process-detail-item selected' : 'process-detail-item'" @click="toggleProcessDetail(item)">
                  <view class="process-check"><uni-icons :type="item.selected ? 'checkbox-filled' : 'circle'" size="19" :color="item.selected ? '#2f6f5f' : '#94a3b8'" /></view>
                  <view class="process-detail-main">
                    <text>{{ item.materialNo }} · {{ item.materialName }}</text>
                    <text>{{ item.specification || '-' }}</text>
                    <text>订单 {{ displayQuantity(item.quantity) }} · 已发 {{ displayQuantity(item.deliveredQuantity) }} · 可发 {{ displayQuantity(processDetailMax(item)) }}</text>
                  </view>
                  <view class="process-qty" @click.stop>
                    <text>本次发货</text>
                    <input type="digit" :disabled="!item.selected" :value="item.deliveryQty" @input="changeProcessDetailQty(item, $event)" />
                  </view>
                </view>
              </view>
            </view>
          </template>
        </scroll-view>

        <view v-if="!orderProcessReadonly" class="order-process-footer">
          <button :disabled="orderProcessSubmitting || orderProcessLoading" @click="submitOrderShipment">
            <uni-icons type="paperplane" size="17" color="#ffffff" />
            <text>{{ orderProcessSubmitting ? '正在登记...' : (isSupplierReplacementTask(processOrder) ? '确认补发' : '登记发货') }}</text>
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="deliveryListPopup" type="center" background-color="transparent">
      <view class="delivery-list-dialog">
        <view class="delivery-list-head">
          <view class="delivery-list-head-copy">
            <text class="delivery-list-title">{{ deliveryListTitle }}</text>
            <text class="delivery-list-subtitle">{{ deliveryListSubtitle }}</text>
          </view>
          <button class="icon-btn" @click="closeDeliveryList">
            <uni-icons type="closeempty" size="23" color="#334155" />
          </button>
        </view>
        <scroll-view class="delivery-list-scroll" scroll-y :show-scrollbar="false">
          <view v-if="deliveryListLoading" class="delivery-list-state">正在读取发货单...</view>
          <view v-else-if="deliveryListError" class="delivery-list-state error">{{ deliveryListError }}</view>
          <view v-else-if="!deliveryListRows.length" class="delivery-list-state">当前采购订单暂无发货单。</view>
          <view v-else class="delivery-list">
            <view v-for="(delivery, index) in deliveryListRows" :key="deliveryListRowKey(delivery, index)" class="delivery-list-card">
              <view class="delivery-list-card-main">
                <view class="delivery-list-card-title">
                  <text class="delivery-list-no">{{ deliveryListNo(delivery) }}</text>
                  <text class="delivery-list-status">{{ deliveryPreviewStatus(delivery) }}</text>
                </view>
                <view class="delivery-list-card-meta">
                  <text>发货时间 {{ deliveryListDate(delivery) }}</text>
                  <text>明细 {{ deliveryListDetailCount(delivery) }} 项</text>
                  <text>数量 {{ deliveryListQuantity(delivery) }}</text>
                  <text>预计到货 {{ deliveryListExpectedArrival(delivery) }}</text>
                  <text>物流 {{ deliveryListLogisticsNo(delivery) }}</text>
                </view>
              </view>
              <view class="delivery-list-card-actions">
                <button class="preview-button" :disabled="deliveryPreviewLoading" @click.stop="openDeliveryPreview(delivery, deliveryListOrder)">
                  <uni-icons type="eye" size="15" color="#334155" />
                  <text>预览发货单</text>
                </button>
                <button class="qr-button" :disabled="deliveryQrLoading" @click.stop="openDeliveryQr(delivery, deliveryListOrder)">
                  <uni-icons type="scan" size="15" color="#1d4ed8" />
                  <text>二维码</text>
                </button>
                <button class="export-button" :disabled="orderExporting" @click.stop="exportOrderExcel(deliveryListOrder, delivery)">
                  <uni-icons type="download" size="15" color="#15803d" />
                  <text>{{ orderExporting ? '导出中' : '导出 Excel' }}</text>
                </button>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="deliveryPreviewPopup" type="center" background-color="transparent">
      <view class="delivery-preview-dialog">
        <view class="delivery-preview-head">
          <view>
            <text>发货单预览</text>
            <text>预览、导出和打印均来自当前 ERP 发货单。</text>
          </view>
          <button class="icon-btn" @click="closeDeliveryPreview">
            <uni-icons type="closeempty" size="23" color="#334155" />
          </button>
        </view>

        <scroll-view class="delivery-preview-scroll" scroll-y :show-scrollbar="false">
          <view v-if="deliveryPreviewLoading" class="delivery-preview-state">正在读取 ERP 发货单...</view>
          <view v-else-if="deliveryPreviewError" class="delivery-preview-state error">{{ deliveryPreviewError }}</view>
          <template v-else>
            <view class="delivery-print-sheet">
              <view class="delivery-print-heading">
                <view>
                  <text>供应商发货单</text>
                  <text>{{ deliveryPreviewNo }}</text>
                </view>
                <view v-if="deliveryPreviewQrImage" class="delivery-print-qr">
                  <image :src="deliveryPreviewQrImage" mode="aspectFit" />
                  <text>扫码查看发货单</text>
                </view>
              </view>

              <view class="delivery-preview-summary">
                <view><text>发货单号</text><text>{{ deliveryPreviewNo }}</text></view>
                <view><text>采购订单号</text><text>{{ deliveryPreviewOrderNo }}</text></view>
                <view><text>供应商</text><text>{{ deliveryPreviewSupplierName }}</text></view>
                <view><text>发货状态</text><text>{{ deliveryPreviewStatusLabel }}</text></view>
                <view><text>物流单号</text><text>{{ deliveryPreviewLogisticsNo }}</text></view>
                <view><text>发货时间</text><text>{{ deliveryPreviewDeliveryTime }}</text></view>
                <view><text>预计到货</text><text>{{ deliveryPreviewExpectedArrivalTime }}</text></view>
                <view><text>发货总数</text><text>{{ deliveryPreviewTotalQuantity }}</text></view>
                <view class="wide"><text>送货去向</text><text>{{ deliveryPreviewDestination }}</text></view>
                <view class="wide"><text>发货备注</text><text>{{ deliveryPreviewRemark }}</text></view>
              </view>

              <scroll-view class="delivery-preview-table-scroll" scroll-x :show-scrollbar="false">
                <view class="delivery-preview-table">
                  <view class="delivery-preview-row delivery-preview-row-head">
                    <text>序号</text><text>模具号</text><text>物料号</text><text>物料名称</text><text>零件号</text><text>规格/型号</text><text>材质</text><text>单位</text><text>本次发货</text><text>已收货</text><text>已退回</text><text>待收货</text>
                  </view>
                  <view v-for="(detail, index) in deliveryPreviewRows" :key="deliveryPreviewDetailKey(detail, index)" class="delivery-preview-row">
                    <text>{{ index + 1 }}</text>
                    <text>{{ deliveryPreviewDetailValue(detail, 'moldNo', 'mold_no') }}</text>
                    <text>{{ deliveryPreviewDetailValue(detail, 'materialNo', 'material_no') }}</text>
                    <text>{{ deliveryPreviewDetailValue(detail, 'materialName', 'material_name') }}</text>
                    <text>{{ deliveryPreviewDetailValue(detail, 'partNo', 'part_no') }}</text>
                    <text>{{ deliveryPreviewDetailValue(detail, 'specification', 'spec', 'model') }}</text>
                    <text>{{ deliveryPreviewDetailValue(detail, 'materialMark', 'material_mark') }}</text>
                    <text>{{ deliveryPreviewDetailValue(detail, 'unit') }}</text>
                    <text>{{ deliveryPreviewQuantity(detail, 'deliveryQty', 'delivery_qty', 'quantity') }}</text>
                    <text>{{ deliveryPreviewQuantity(detail, 'receivedQty', 'received_qty') }}</text>
                    <text>{{ deliveryPreviewQuantity(detail, 'returnQty', 'return_qty') }}</text>
                    <text>{{ deliveryPreviewQuantity(detail, 'pendingArrivalQty', 'pending_arrival_qty') }}</text>
                  </view>
                </view>
              </scroll-view>
              <view v-if="!deliveryPreviewQrImage" class="delivery-preview-qr-note">
                当前未配置可供手机访问的扫码地址，打印件暂不展示二维码。
              </view>
            </view>
          </template>
        </scroll-view>

        <view v-if="supplierExportOpenError" class="supplier-export-retry">
          <text>{{ supplierExportOpenError }}</text>
          <text>{{ supplierExportRetryFile?.fileName }}</text>
          <button :disabled="orderExporting" @click="retrySupplierExportOpen">重新打开</button>
        </view>
        <view class="delivery-preview-footer">
          <text>{{ deliveryPreviewFooterText }}</text>
          <button class="secondary" @click="closeDeliveryPreview">关闭</button>
          <button class="secondary" :disabled="deliveryPreviewLoading || orderExporting || !deliveryPreviewNo" @click="exportDeliveryPreviewExcel">
            <uni-icons type="download" size="15" color="#334155" />
            <text>{{ orderExporting ? '导出中...' : '导出 Excel' }}</text>
          </button>
          <button class="primary" :disabled="deliveryPreviewLoading || !deliveryPreviewRows.length" @click="printDeliveryPreview">
            <uni-icons type="paperplane" size="15" color="#ffffff" />
            <text>打印发货单</text>
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="deliveryQrPopup" type="center" background-color="transparent">
      <view class="delivery-qr-dialog">
        <view class="delivery-qr-head">
          <view>
            <text>发货二维码</text>
            <text>{{ deliveryQrTitle }}</text>
          </view>
          <button class="icon-btn" @click="closeDeliveryQr">
            <uni-icons type="closeempty" size="23" color="#334155" />
          </button>
        </view>
        <view v-if="deliveryQrLoading" class="delivery-qr-state">正在加载发货二维码...</view>
        <template v-else>
          <view v-if="deliveryQrImage" class="delivery-qr-code">
            <image :src="deliveryQrImage" mode="aspectFit" />
          </view>
          <view v-else class="delivery-qr-state">当前发货单暂未返回二维码链接。</view>
          <view class="delivery-qr-info">
            <text>发货单号</text>
            <text>{{ deliveryQrDeliveryNo }}</text>
          </view>
        </template>
      </view>
    </uni-popup>

    <uni-popup ref="quotePopup" type="bottom" background-color="#ffffff" :is-mask-click="!quoteSubmitting">
      <view class="supplier-quote-sheet">
        <view class="supplier-quote-head">
          <view>
            <text class="supplier-quote-title">填写报价单</text>
            <text class="supplier-quote-subtitle">{{ quoteTaskSourceNo || '供应商报价任务' }}</text>
          </view>
          <button class="icon-btn" :disabled="quoteSubmitting" @click="closeSupplierQuote">
            <uni-icons type="closeempty" size="23" color="#64748b" />
          </button>
        </view>

        <view v-if="quoteLoading" class="supplier-quote-loading">正在加载 ERP 报价任务...</view>
        <template v-else>
          <view class="supplier-quote-meta">
            <view><text>模具号</text><text>{{ quoteTaskMoldNo }}</text></view>
            <view><text>报价截止</text><text>{{ quoteTaskDeadline }}</text></view>
            <view><text>要求交期</text><text>{{ quoteTaskRequiredDate }}</text></view>
            <view><text>物料数</text><text>{{ quoteLineRows.length }} 项</text></view>
          </view>

          <view class="supplier-quote-tax-tip">当前报价按含税价提交，默认税率 13%</view>

          <view v-if="quoteLineRows.length" class="supplier-quote-mode-hint">
            按明细报价：请为每项物料填写含税单价
          </view>
          <view v-else class="supplier-quote-mode-hint supplier-quote-mode-error">
            报价任务缺少物料明细，暂时无法报价
          </view>

          <view class="supplier-quote-field">
            <text>承诺交付日期</text>
            <picker mode="date" :value="quoteDeliveryDate" @change="onQuoteDeliveryDateChange">
              <view :class="quoteDeliveryDate ? 'supplier-quote-picker' : 'supplier-quote-picker placeholder'">
                {{ quoteDeliveryDate || '请选择承诺交付日期' }}
              </view>
            </picker>
          </view>

          <scroll-view v-if="quoteLineRows.length" class="supplier-quote-lines" scroll-y :show-scrollbar="false">
            <view v-for="(line, index) in quoteLineRows" :key="line.requestDetailId || `${line.materialNo}-${index}`" class="supplier-quote-line">
              <view class="supplier-quote-line-main">
                <text>{{ line.materialNo || '-' }}</text>
                <text>{{ line.materialName || '-' }} / {{ line.specification || '-' }}</text>
                <text>数量：{{ line.quantity }}</text>
              </view>
              <view class="supplier-quote-line-price">
                <text>含税单价</text>
                <input
                  :value="line.unitPriceText"
                  type="text"
                  inputmode="decimal"
                  maxlength="19"
                  placeholder="0.00"
                  @input="onQuoteUnitPriceInput($event, index)"
                />
                <text>小计 {{ quoteMoney(quoteLineAmount(line)) }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="supplier-quote-total">
            <text>报价合计</text>
            <text>{{ quoteMoney(quoteTotalAmount) }}</text>
          </view>

          <view class="supplier-quote-field">
            <text>报价备注</text>
            <textarea v-model="quoteRemark" maxlength="300" placeholder="选填" />
          </view>

          <view class="supplier-quote-actions">
            <button :disabled="quoteDownloading || quoteLoading || !activeQuoteTask?.id" @click="downloadActiveQuoteDetail">
              {{ quoteDownloading ? '下载中...' : '下载明细' }}
            </button>
            <button :disabled="quoteSubmitting" @click="closeSupplierQuote">取消</button>
            <button :disabled="quoteSubmitting || !quoteLineRows.length" @click="submitSupplierQuote">
              {{ quoteSubmitting ? '正在提交...' : '提交报价' }}
            </button>
          </view>
        </template>
      </view>
    </uni-popup>

    <uni-popup ref="supplierOrderExceptionPopup" type="bottom" background-color="#ffffff">
      <view class="supplier-order-exception-sheet">
        <view class="supplier-order-exception-head">
          <view>
            <text class="supplier-order-exception-title">确认采购异常上报</text>
            <text class="supplier-order-exception-subtitle">已根据当前供应商订单预填异常信息。提交后将通知采购方处理。</text>
          </view>
          <button class="icon-btn" :disabled="exceptionSubmitting" @click="closeSupplierOrderExceptionReport">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="supplier-order-exception-body">
          <view class="exception-form-grid">
            <view class="exception-form-field">
              <text>异常类型</text>
              <picker :range="exceptionTypeOptions" range-key="label" :value="exceptionTypeIndex" @change="onExceptionTypeChange">
                <view class="exception-picker">{{ exceptionTypeOptions[exceptionTypeIndex]?.label || '采购交期异常' }}</view>
              </picker>
            </view>
            <view class="exception-form-field">
              <text>严重程度</text>
              <picker :range="exceptionLevelOptions" range-key="label" :value="exceptionLevelIndex" @change="onExceptionLevelChange">
                <view class="exception-picker">{{ exceptionLevelOptions[exceptionLevelIndex]?.label || '普通' }}</view>
              </picker>
            </view>
            <view class="exception-form-field">
              <text>采购单号</text>
              <input v-model="supplierOrderExceptionForm.purchaseOrderNo" />
            </view>
            <view class="exception-form-field">
              <text>申请单号</text>
              <input v-model="supplierOrderExceptionForm.requestNo" />
            </view>
            <view class="exception-form-field">
              <text>项目号</text>
              <input v-model="supplierOrderExceptionForm.projectNo" />
            </view>
            <view class="exception-form-field">
              <text>模具号</text>
              <input v-model="supplierOrderExceptionForm.moldNo" />
            </view>
          </view>

          <view class="exception-form-field exception-form-wide">
            <text>零件号/物料号（可多选）</text>
            <view v-if="supplierOrderExceptionMaterialOptions.length" class="exception-material-options">
              <label
                v-for="option in supplierOrderExceptionMaterialOptions"
                :key="option.value"
                :class="supplierOrderExceptionSelectedParts.includes(option.value) ? 'exception-material-option selected' : 'exception-material-option'"
                @click="toggleSupplierOrderExceptionPart(option)"
              >
                <checkbox :checked="supplierOrderExceptionSelectedParts.includes(option.value)" color="#2563eb" />
                <text>{{ option.label }}</text>
              </label>
            </view>
            <input v-else v-model="supplierOrderExceptionForm.partNo" placeholder="请输入零件号/物料号" />
          </view>

          <view class="exception-form-grid">
            <view class="exception-form-field">
              <text>影响范围</text>
              <input v-model="supplierOrderExceptionForm.affectedResource" />
            </view>
            <view class="exception-form-field">
              <text>影响数量</text>
              <input v-model="supplierOrderExceptionForm.affectedQty" type="number" />
            </view>
            <view class="exception-form-field">
              <text>单位</text>
              <input v-model="supplierOrderExceptionForm.unit" />
            </view>
            <view class="exception-form-field">
              <text>责任来源</text>
              <input v-model="supplierOrderExceptionForm.ownerDept" />
            </view>
          </view>

          <view class="exception-form-field exception-form-wide">
            <text>异常描述</text>
            <textarea v-model="supplierOrderExceptionForm.description" maxlength="500" />
          </view>

          <view v-if="supplierOrderExceptionError" class="exception-submit-message error">{{ supplierOrderExceptionError }}</view>
          <view v-if="supplierOrderExceptionSuccess" class="exception-submit-message success">{{ supplierOrderExceptionSuccess }}</view>
        </scroll-view>

        <view class="supplier-order-exception-actions">
          <button class="secondary" :disabled="exceptionSubmitting" @click="closeSupplierOrderExceptionReport">关闭</button>
          <button v-if="!supplierOrderExceptionSuccess" class="primary" :disabled="exceptionSubmitting" @click="submitSupplierOrderExceptionReport">
            {{ exceptionSubmitting ? '提交中...' : '提交异常上报' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <supplier-order-acceptance-sheet
      ref="acceptanceSheet"
      :order="activeSupplierOrderView"
      :details="activeSupplierOrderDetails"
      :submitting="acceptanceSubmitting"
      :readonly="activeSupplierOrderReadonly"
      :downloading="orderDetailDownloading"
      @accept="submitAiAcceptance"
      @reject="openAiRejectDialog"
      @ship="openAiShipmentRegistration"
      @download="downloadActiveSupplierOrderDetail"
    />

    <uni-popup ref="aiRejectPopup" type="bottom" background-color="#ffffff">
      <view class="ai-reject-panel">
        <view class="ai-reject-head">
          <view>
            <text class="ai-reject-title">拒绝接单</text>
            <text class="ai-reject-subtitle">{{ orderNo(activeSupplierOrderView) }}</text>
          </view>
          <button class="icon-btn" :disabled="acceptanceSubmitting" @click="closeAiRejectDialog">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="ai-reject-body">
          <text class="ai-reject-label">拒单原因</text>
          <view v-if="aiRejectReasonOptionsLoading" class="ai-reject-state">正在加载拒单原因...</view>
          <view v-else-if="aiRejectReasonOptionsError" class="ai-reject-state error">
            <text>{{ aiRejectReasonOptionsError }}</text>
            <button @click="loadAiRejectReasonOptions">重新加载</button>
          </view>
          <template v-else>
            <view :class="aiRejectReasonCode ? 'ai-reject-picker' : 'ai-reject-picker placeholder'" @click="toggleAiRejectReasonList">
              <text>{{ aiRejectReasonLabel || '请选择拒单原因' }}</text>
              <view class="ai-reject-picker-arrow">
                <uni-icons :type="aiRejectReasonListOpen ? 'top' : 'bottom'" size="16" color="#64748b" />
              </view>
            </view>
            <scroll-view v-if="aiRejectReasonListOpen" class="ai-reject-reason-list" scroll-y :show-scrollbar="false">
              <view
                v-for="option in aiRejectReasonOptions"
                :key="option.code"
                :class="option.code === aiRejectReasonCode ? 'ai-reject-reason-option active' : 'ai-reject-reason-option'"
                @click="selectAiRejectReason(option)"
              >
                <text>{{ option.label }}</text>
                <uni-icons v-if="option.code === aiRejectReasonCode" type="checkmarkempty" size="18" color="#15803d" />
              </view>
            </scroll-view>
          </template>
        </view>
        <view class="ai-reject-actions">
          <button class="ai-reject-cancel" :disabled="acceptanceSubmitting" @click="closeAiRejectDialog">取消</button>
          <button
            class="ai-reject-confirm"
            :disabled="acceptanceSubmitting || aiRejectReasonOptionsLoading || Boolean(aiRejectReasonOptionsError) || !aiRejectReasonCode"
            @click="submitAiRejection"
          >
            {{ acceptanceSubmitting ? '提交中...' : '确认拒绝' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="reconcilePreviewPopup" type="bottom" background-color="#ffffff">
      <view class="reconcile-preview-dialog">
        <view class="reconcile-preview-head">
          <view>
            <text>对账单预览</text>
            <text>{{ archivedReconcileNo(activeArchivedReconcileStatement) }}</text>
          </view>
          <button class="icon-btn" @click="closeReconcilePreview">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <scroll-view class="reconcile-preview-scroll" scroll-y :show-scrollbar="false">
          <view v-if="activeReconcileLoading || archivedReconcileDetailLoading" class="process-loading">正在加载对账详情...</view>
          <template v-else>
            <view class="reconcile-preview-section">
              <text class="reconcile-preview-section-title">预览结果</text>
              <view class="archived-reconcile-summary-grid">
                <view><text>对账单位</text><text>{{ archivedReconcilePartner(activeArchivedReconcileStatement) }}</text></view>
                <view><text>对账月份</text><text>{{ archivedReconcileMonth(activeArchivedReconcileStatement) }}</text></view>
                <view><text>{{ reconcileStatementIsOutsource ? '委外类型' : '业务分类' }}</text><text>{{ reconcileBizTypeLabel(activeArchivedReconcileStatement.bizType) }}</text></view>
                <view><text>明细数量</text><text>{{ activeArchivedReconcileRows.length }} 条</text></view>
                <view><text>价税合计</text><text>¥{{ moneyText(activeArchivedReconcileStatement.amountWithTax) }}</text></view>
                <view><text>协商扣款</text><text>¥{{ moneyText(activeArchivedReconcileStatement.adjustmentAmount) }}</text></view>
                <view><text>抹零</text><text>¥{{ moneyText(activeArchivedReconcileStatement.roundingAmount) }}</text></view>
                <view><text>开票金额</text><text>¥{{ moneyText(activeArchivedReconcileStatement.invoiceAmount) }}</text></view>
              </view>
              <view v-if="activeReconcilePriceAdjustedCount" class="reconcile-price-adjustment-alert">
                <text>价格调整提醒</text>
                <text>
                  本单有 {{ activeReconcilePriceAdjustedCount }} 条明细发生价格调整，整单最终按
                  ¥{{ moneyText(reconcileStatementSettlementAmount(activeArchivedReconcileStatement)) }} 对账。
                </text>
              </view>
              <view v-if="reconcileDisputeComparison.hasDispute" class="reconcile-dispute-total-alert">
                <view class="reconcile-dispute-alert-head">
                  <text>{{ reconcileDisputeComparison.scopeLabel }}</text>
                  <text>{{ reconcileDisputeComparison.statusLabel }}</text>
                </view>
                <view v-if="reconcileDisputeComparison.hasAmount">
                  <view><text>异议前对账金额</text><text>¥{{ moneyText(reconcileDisputeComparison.beforeAmount) }}</text></view>
                  <view><text>{{ reconcileDisputeComparison.rejected ? '未采纳拟议金额' : '异议后对账金额' }}</text><text>¥{{ moneyText(reconcileDisputeComparison.proposedAmount) }}</text></view>
                  <view><text>拟调整差额</text><text>{{ signedReconcileMoney(reconcileDisputeComparison.differenceAmount) }}</text></view>
                </view>
                <text v-else class="reconcile-dispute-no-amount">本次异议只包含说明，未提出金额调整。</text>
                <text class="reconcile-dispute-decision">
                  {{ reconcileDisputeComparison.decisionText }}{{ reconcileDisputeComparison.hasAmount ? `；当前生效金额 ¥${moneyText(reconcileDisputeComparison.effectiveAmount)}` : '' }}
                </text>
                <text v-if="reconcileLatestDisputeReason">{{ reconcileLatestDisputeReason }}</text>
                <text v-if="reconcileLatestDisputeHandleResult" class="reconcile-dispute-handle-result">处理结果：{{ reconcileLatestDisputeHandleResult }}</text>
              </view>
            </view>
            <view class="reconcile-preview-section">
              <view class="reconcile-preview-section-head">
                <text class="reconcile-preview-section-title">对账明细</text>
                <text>{{ activeArchivedReconcileRows.length }} 条</text>
              </view>
              <view v-if="!activeArchivedReconcileRows.length" class="detail-state">暂无明细</view>
              <view
                v-for="(detail, index) in activeArchivedReconcileRows"
                :key="`${detail.id || detail.ledgerNo || 'detail'}-${index}`"
                :class="[
                  'reconcile-preview-row',
                  {
                    'reconcile-preview-row--disputed': reconcileLineDisputeFor(detail),
                    'reconcile-preview-row--adjusted': reconcilePriceAdjustmentInfo(detail) && !reconcileLineDisputeFor(detail)
                  }
                ]"
              >
                <view>
                  <text>{{ reconcileDetailTitle(detail) }}</text>
                  <text>{{ reconcileDetailSubtitle(detail) }}</text>
                  <text class="reconcile-preview-row-extra">
                    {{ reconcileDetailMoldAssembly(detail) }} · {{ reconcileBizTypeLabel(detail.purchaseType || activeArchivedReconcileStatement.bizType) }} · {{ reconcileDetailAdjustmentText(detail) }}
                  </text>
                  <view v-if="reconcilePriceAdjustmentInfo(detail) && !reconcileLineDisputeFor(detail)" class="reconcile-line-price-alert">
                    <text>
                      调整前 ¥{{ moneyText(reconcilePriceAdjustmentInfo(detail).originalAmount) }}
                      → 调整后 ¥{{ moneyText(reconcilePriceAdjustmentInfo(detail).finalAmount) }}
                    </text>
                    <text>
                      价格调整 {{ signedReconcileMoney(reconcilePriceAdjustmentInfo(detail).changeAmount) }}；
                      本明细按 ¥{{ moneyText(reconcilePriceAdjustmentInfo(detail).finalAmount) }} 对账
                    </text>
                    <text v-if="reconcilePriceAdjustmentInfo(detail).reason">
                      原因：{{ reconcilePriceAdjustmentInfo(detail).reason }}
                    </text>
                  </view>
                </view>
                <view class="reconcile-preview-row-side">
                  <text :class="{ 'reconcile-preview-original-amount': reconcileLineDisputeHasAmount(detail) || reconcilePriceAdjustmentInfo(detail) }">
                    {{ reconcileLineDisputeHasAmount(detail) || reconcilePriceAdjustmentInfo(detail) ? '调整前 ' : '' }}¥{{
                      moneyText(
                        reconcileLineDisputeHasAmount(detail)
                          ? reconcileLineDisputeBeforeAmountFor(detail)
                          : (reconcilePriceAdjustmentInfo(detail)?.originalAmount ?? detail.amountWithTax)
                      )
                    }}
                  </text>
                  <text v-if="reconcileLineDisputeHasAmount(detail)" class="reconcile-preview-disputed-amount">
                    异议后 ¥{{ moneyText(reconcileLineDisputeAmountFor(detail)) }}
                  </text>
                  <text v-else-if="reconcilePriceAdjustmentInfo(detail)" class="reconcile-preview-disputed-amount">
                    对账 ¥{{ moneyText(reconcilePriceAdjustmentInfo(detail).finalAmount) }}
                  </text>
                  <text v-if="reconcileLineDisputeFor(detail)" class="reconcile-preview-dispute-tag">
                    {{ reconcileLineDisputeIsDraft(detail) ? '待提交异议' : reconcileLineDisputeStatusLabel(detail) }}
                  </text>
                  <button @click="openReconcileDocumentChain(detail)">查看单据链</button>
                </view>
              </view>
            </view>
            <view v-if="!activeReconcileExternalMode" class="reconcile-preview-section">
              <view class="reconcile-preview-section-head">
                <text class="reconcile-preview-section-title">流程节点</text>
                <text>仅采购内部查看</text>
              </view>
              <view class="archived-reconcile-timeline">
                <view v-for="node in archivedReconcileWorkflowNodes" :key="node.key" class="archived-reconcile-node">
                  <view class="archived-reconcile-node-head">
                    <view>
                      <text>{{ node.title }}</text>
                      <text>{{ node.status }}</text>
                    </view>
                    <text>{{ node.time }}</text>
                  </view>
                  <view v-if="node.actors.length" class="archived-reconcile-actor-list">
                    <view v-for="actor in node.actors" :key="actor.key" class="archived-reconcile-actor-card">
                      <text>{{ actor.name }}</text>
                      <text>{{ actor.comment }}</text>
                    </view>
                  </view>
                </view>
              </view>
            </view>
          </template>
        </scroll-view>
        <view class="reconcile-preview-actions">
          <button :disabled="reconcileDownloadBusy" @click="downloadArchivedReconcile(activeArchivedReconcileStatement)">{{ reconcileDownloadBusy ? '下载中' : '下载 Excel' }}</button>
          <button @click="closeReconcilePreview">关闭</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="reconcileDocumentChainPopup" type="bottom" background-color="#ffffff">
      <view class="reconcile-chain-dialog">
        <view class="reconcile-preview-head">
          <view>
            <text>业务单据链</text>
            <text>{{ reconcileDetailTitle(activeReconcileChainDetail) }}</text>
          </view>
          <button class="icon-btn" @click="closeReconcileDocumentChain">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <scroll-view class="reconcile-chain-scroll" scroll-y :show-scrollbar="false">
          <view v-if="reconcileChainLoading" class="process-loading">正在读取单据链...</view>
          <view v-else-if="!activeReconcileChainNodes.length" class="agent-empty-card">
            <uni-icons type="list" size="19" color="#334155" />
            <view><text>暂无单据链</text><text>该流水暂未返回关联业务单据。</text></view>
          </view>
          <template v-else>
            <view :class="[
              'reconcile-chain-summary',
              {
                'reconcile-chain-summary--disputed': reconcileLineDisputeFor(activeReconcileChainDetail),
                'reconcile-chain-summary--adjusted': reconcilePriceAdjustmentInfo(activeReconcileChainDetail) && !reconcileLineDisputeFor(activeReconcileChainDetail)
              }
            ]">
              <view><text>物料</text><text>{{ reconcileChainSubject(activeReconcileChainDetail) }}</text></view>
              <view><text>模具/组装</text><text>{{ reconcileDetailMoldAssembly(activeReconcileChainDetail) }}</text></view>
              <view>
                <text>{{ reconcileLineDisputeHasAmount(activeReconcileChainDetail) || reconcilePriceAdjustmentInfo(activeReconcileChainDetail) ? '调整前金额' : '含税金额' }}</text>
                <text>¥{{
                  moneyText(
                    reconcileLineDisputeHasAmount(activeReconcileChainDetail)
                      ? reconcileLineDisputeBeforeAmountFor(activeReconcileChainDetail)
                      : (reconcilePriceAdjustmentInfo(activeReconcileChainDetail)?.originalAmount ?? activeReconcileChainDetail.amountWithTax)
                  )
                }}</text>
              </view>
              <view v-if="reconcileLineDisputeHasAmount(activeReconcileChainDetail) || reconcilePriceAdjustmentInfo(activeReconcileChainDetail)">
                <text>{{ reconcileLineDisputeHasAmount(activeReconcileChainDetail) ? '异议后金额' : '实际对账金额' }}</text>
                <text>¥{{
                  moneyText(
                    reconcileLineDisputeHasAmount(activeReconcileChainDetail)
                      ? reconcileLineDisputeAmountFor(activeReconcileChainDetail)
                      : reconcilePriceAdjustmentInfo(activeReconcileChainDetail).finalAmount
                  )
                }}</text>
              </view>
              <view v-if="reconcileLineDisputeFor(activeReconcileChainDetail)">
                <text>异议状态</text>
                <text>{{ reconcileLineDisputeStatusLabel(activeReconcileChainDetail) }}</text>
              </view>
            </view>
            <view v-if="reconcileLineDisputeReasonFor(activeReconcileChainDetail)" class="reconcile-chain-dispute-result">
              <text>异议说明</text>
              <text>{{ reconcileLineDisputeReasonFor(activeReconcileChainDetail) }}</text>
            </view>
            <view v-else-if="reconcilePriceAdjustmentInfo(activeReconcileChainDetail)" class="reconcile-chain-dispute-result">
              <text>该明细价格已调整</text>
              <text>
                ¥{{ moneyText(reconcilePriceAdjustmentInfo(activeReconcileChainDetail).originalAmount) }}
                → ¥{{ moneyText(reconcilePriceAdjustmentInfo(activeReconcileChainDetail).finalAmount) }}，
                当前按调整后金额对账。
              </text>
            </view>
            <view class="reconcile-chain-overview">
              <text>流转概览</text>
              <text>{{ activeReconcileChainNodes.map(reconcileChainNodeTitle).join(' → ') }}</text>
              <text>共关联 {{ activeReconcileChainNodes.length }} 个业务节点，单号用于追溯原始业务单据。</text>
            </view>
            <view class="reconcile-chain-list">
              <view v-for="(node, index) in activeReconcileChainNodes" :key="reconcileChainNodeKey(node, index)" :class="['reconcile-chain-node', { 'tone-deduction': node.tone === 'deduction', 'tone-exception': node.tone === 'exception' }]">
                <text>{{ index + 1 }}</text>
                <view>
                  <view class="reconcile-chain-node-title">
                    <text>{{ reconcileChainNodeTitle(node) }}</text>
                    <text>{{ reconcileChainNodeStatus(node) }}</text>
                  </view>
                  <text>{{ reconcileChainNodeNo(node) }}</text>
                  <text>{{ reconcileChainNodeTime(node) }}</text>
                  <text v-if="node.note" class="reconcile-chain-node-note">{{ node.note }}</text>
                </view>
              </view>
            </view>
            <view v-if="activeReconcileExternalActionable" class="reconcile-chain-dispute">
              <text class="reconcile-preview-section-title">此明细金额异议</text>
              <input v-model="reconcileLineDisputeAmount" type="digit" placeholder="异议后的最终含税金额" />
              <textarea v-model="reconcileLineDisputeReason" maxlength="500" placeholder="填写异议说明，例如单价不一致、扣款金额需要重新核对" :show-confirm-bar="false" />
              <view v-if="reconcileLineDisputeAttachments.length" class="reconcile-chain-attachments">
                <view v-for="(attachment, index) in reconcileLineDisputeAttachments" :key="`${attachment.url}:${index}`">
                  <text>{{ attachment.name }}</text>
                  <button :disabled="reconcileAttachmentUploading" @click="removeReconcileLineAttachment(index)">移除</button>
                </view>
              </view>
              <view class="reconcile-chain-dispute-actions">
                <button :disabled="reconcileAttachmentUploading || reconcileSubmitting" @click="chooseReconcileLineAttachments">
                  {{ reconcileAttachmentUploading ? '上传中...' : '附件上传' }}
                </button>
                <button :disabled="reconcileSubmitting" @click="saveReconcileLineDispute">
                  {{ reconcileLineDisputeIsDraft(activeReconcileChainDetail) ? '更新本次异议' : '暂存本条异议' }}
                </button>
                <button v-if="reconcileLineDisputeIsDraft(activeReconcileChainDetail)" :disabled="reconcileSubmitting" @click="removeReconcileLineDispute">
                  移除本次异议
                </button>
              </view>
            </view>
          </template>
        </scroll-view>
        <view class="reconcile-preview-actions single">
          <button @click="closeReconcileDocumentChain">关闭</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="drawerPopup" type="left" background-color="transparent">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">供应商</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="drawer-nav">
          <button :class="currentMode === 'todo' ? 'drawer-link active' : 'drawer-link'" @click="openTodoFromDrawer">
            <uni-icons type="checkbox" size="16" color="#334155" />
            <text>待办事项</text>
          </button>
          <button :class="currentMode === 'orderCenter' ? 'drawer-link active' : 'drawer-link'" @click="openOrderCenterFromDrawer">
            <uni-icons type="list" size="16" color="#334155" />
            <text>订单中心</text>
          </button>
          <button :class="currentMode === 'chat' && !activeHistoryId ? 'drawer-link active' : 'drawer-link'" @click="startNewChatFromDrawer">
            <uni-icons type="plusempty" size="16" color="#334155" />
            <text>新对话</text>
          </button>
        </view>
        <view class="drawer-section project-drawer-section">
          <view class="drawer-section-title">
            <uni-icons type="folder" size="17" color="#b45309" />
            <text>项目</text>
          </view>
          <scroll-view class="project-scroll" scroll-y :show-scrollbar="false">
            <text v-if="projectLoading" class="session-empty">正在同步项目...</text>
            <text v-else-if="projectError" class="session-empty">{{ projectError }}</text>
            <text v-else-if="!projectRows.length" class="session-empty">暂无项目数据</text>
            <template v-else>
              <view v-for="project in projectRows" :key="projectSidebarKey(project)" class="project-tree-project">
                <button class="project-row" @click="openProjectPrompt(project)">
                  <view class="project-row-main">
                    <view class="project-name-line">
                      <uni-icons type="folder" size="15" color="#d97706" />
                      <text>{{ projectSidebarTitle(project) }}</text>
                    </view>
                  </view>
                  <view class="project-row-side">
                    <text v-if="projectSidebarDate(project)" class="project-date">{{ projectSidebarDate(project) }}</text>
                  </view>
                </button>
                <view v-for="mold in projectSidebarMolds(project)" :key="projectSidebarMoldKey(project, mold)" class="project-tree-mold">
                  <button class="project-mold-row" @click="openMoldPrompt(mold, project)">
                    <view class="project-name-line">
                      <uni-icons type="settings" size="14" color="#2563eb" />
                      <text>{{ projectSidebarMoldTitle(mold) }}</text>
                    </view>
                    <text v-if="projectSidebarDate(mold)" class="project-date">{{ projectSidebarDate(mold) }}</text>
                  </button>
                  <button v-for="order in projectSidebarOrders(mold)" :key="projectSidebarOrderKey(order)" class="project-order-row" @click="openTreeOrderConversation(order)">
                    <view class="project-name-line">
                      <uni-icons type="chatboxes" size="13" color="#64748b" />
                      <text>{{ projectSidebarOrderTitle(order) }}</text>
                    </view>
                    <view class="project-order-side">
                      <text v-if="projectSidebarStatus(order)">{{ projectSidebarStatus(order) }}</text>
                      <text v-if="projectSidebarDate(order)" class="project-date">{{ projectSidebarDate(order) }}</text>
                    </view>
                  </button>
                </view>
              </view>
            </template>
          </scroll-view>
        </view>
        <view class="drawer-section">
          <view class="drawer-section-title">
            <uni-icons type="chat" size="17" color="#64748b" />
            <text>历史记录</text>
          </view>
          <scroll-view class="session-scroll" scroll-y :show-scrollbar="false">
            <text v-if="!sessionGroups.length" class="session-empty">暂无历史会话</text>
            <view v-for="group in sessionGroups" :key="group.label" class="session-group">
              <text class="session-group-label">{{ group.label }}</text>
              <view v-for="item in group.sessions" :key="item.sessionId" :class="sessionItemClass(item)" @click="openHistorySession(item)">
                <view class="session-item-main">
                  <view class="session-title-line">
                    <text class="session-title">{{ item.title }}</text>
                    <text v-if="item.pinned" class="session-pin">置顶</text>
                  </view>
                  <text class="session-time">{{ relativeTime(item.updatedAt) }}</text>
                </view>
                <button class="session-action" @click.stop="openSessionActions(item)">
                  <uni-icons type="more-filled" size="18" color="#64748b" />
                </button>
              </view>
            </view>
          </scroll-view>
        </view>
        <view class="drawer-foot">
          <uni-icons type="gear" size="18" color="#64748b" />
          <text>设置</text>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { supplierExportDeliveryId, latestSupplierDelivery, prepareSupplierDeliveryExcel, openSupplierDeliveryExcel } from '../utils/supplierDeliveryExport'
import { computed, nextTick, onMounted, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import qrcodeGenerator from 'qrcode-generator'
import SupplierExceptionWorkbench from '../components/supplier-exception-workbench/supplier-exception-workbench.vue'
import SupplierOrderAcceptanceSheet from '../components/supplier-order-acceptance-sheet/supplier-order-acceptance-sheet.vue'
import { supplierResidentAiConversationApi } from '../api/supplier/residentAiConversation'
import { supplierApi } from '../api/supplier/supplier'
import { supplierQuoteApi } from '../api/supplier/quote'
import { authGuard } from '../router/guard'
import { AI_ACTION_FALLBACK_MESSAGE } from '../services/aiActionRouter'
import { openAiNotification } from '../services/aiNotificationRouter'
import {
  supplierDeliveryQrContent,
  supplierDeliveryScanOrigin
} from '../utils/supplierDeliveryWorkbook'
import {
  createReconcileDisputeIdempotencyKey,
  latestReconcileDispute,
  reconcileDisputeLineComparison,
  reconcileDisputeStatementComparison,
  reconcileDisputeStatusLabel,
  reconcileExternalDisputeFingerprint,
  reconcileExternalDisputePayload,
  reconcileWholeDraftComparison
} from '../../../utils/reconcileDispute'
import {
  buildReconcileDocumentChain as buildWebReconcileDocumentChain,
  reconcileDocumentChainExceptions
} from '../../../utils/reconcileDocumentChain'

const API_CODE_SUCCESS = 200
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
const currentMode = ref('todo')
const initialized = ref(false)
const busy = ref(false)
const sending = ref(false)
const sessionId = ref('')
const activeHistoryId = ref('')
const inputText = ref('')
const messages = ref([])
const activeSupplierOrderId = ref('')
const activeSupplierOrder = ref({})
const activeSupplierOrderReadonly = ref(false)
const acceptanceSubmitting = ref(false)
const aiRejectReasonCode = ref('')
const aiRejectReasonOptions = ref([])
const aiRejectReasonOptionsLoading = ref(false)
const aiRejectReasonOptionsError = ref('')
const aiRejectReasonListOpen = ref(false)
const sessionSummaries = ref([])
const SUPPLIER_ROLE_API_COOLDOWN_MS = 10 * 60 * 1000
const SUPPLIER_HISTORY_403_KEY = 'supplier_ai_history_403_at'
const SUPPLIER_PINNED_SESSION_IDS_KEY = 'supplier_ai_pinned_session_ids'
const pinnedSessionIds = ref([])
const historyRemoteUnavailable = ref(isSupplierRoleApiCoolingDown(SUPPLIER_HISTORY_403_KEY))
const roleQueueItems = ref([])
const supplierReconcileTasks = ref([])
const supplierReconcileExpanded = ref(true)
const supplierReconcileDisputeTaskKey = ref('')
const supplierReconcileDisputeReason = ref('')
const supplierReconcileDisputeAmount = ref('')
const reconcileSubmittingState = ref({})
const reconcileDisputeIdempotencyKeys = new Map()
const activeReconcileExternalMode = ref(false)
const activeReconcileTask = ref({})
const activeReconcileLoading = ref(false)
const reconcileSubmitting = computed(() => supplierReconcileTaskSubmitting(activeReconcileTask.value))
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const supplierSupplyForms = ref({})
const supplierSupplySubmittingKey = ref('')
const supplierExceptionItems = ref([])
const supplierExceptionArchivedItems = ref([])
const supplierExceptionLoading = ref(false)
const supplierExceptionError = ref('')
const supplierExceptionSubmittingKey = ref('')
const supplierOrdersExpanded = ref(true)
const archivedReconcileRows = ref([])
const archivedReconcileLoading = ref(false)
const archivedReconcileMonthFilter = ref('')
const archivedReconcileCollapsed = ref(false)
const archivedReconcileDetailLoading = ref(false)
const reconcileDownloadBusy = ref(false)
const activeArchivedReconcileStatement = ref({})
const activeArchivedReconcileRows = ref([])
const reconcilePreviewPopup = ref(null)
const reconcileDocumentChainPopup = ref(null)
const reconcileChainLoading = ref(false)
const activeReconcileChainDetail = ref({})
const activeReconcileChainNodes = ref([])
const reconcileLineDisputes = ref([])
const reconcileLineDisputeTaskKey = ref('')
const reconcileLineDisputeAmount = ref('')
const reconcileLineDisputeReason = ref('')
const reconcileLineDisputeAttachments = ref([])
const reconcileAttachmentUploading = ref(false)
const projectRows = ref([])
const projectLoading = ref(false)
const projectError = ref('')
const orderRows = ref([])
const orderLoading = ref(false)
const orderError = ref('')
const orderNotice = ref('')
const orderQueryDraft = ref('')
const orderQuery = ref('')
const shipmentStatus = ref('all')
const expandedGroups = ref({})
const expandedOrders = ref({})
const orderDetailCache = ref({})
const orderDetailLoading = ref({})
const orderDetailErrors = ref({})
const exceptionOpening = ref(false)
const exceptionSubmitting = ref(false)
const supplierOrderExceptionPopup = ref(null)
const supplierOrderExceptionOrder = ref({})
const supplierOrderExceptionForm = ref(defaultSupplierOrderExceptionForm())
const supplierOrderExceptionMaterialOptions = ref([])
const supplierOrderExceptionSelectedParts = ref([])
const supplierOrderExceptionError = ref('')
const supplierOrderExceptionSuccess = ref('')
const exceptionTypeIndex = ref(0)
const exceptionLevelIndex = ref(0)
const orderStatusQueryPopup = ref(null)
const statusQueryDraft = ref('')
const statusShipmentStatus = ref('all')
const statusQuerySearched = ref(false)
const statusQueryRows = ref([])
const statusQueryLoading = ref(false)
const statusQueryError = ref('')
const orderProcessPopup = ref(null)
const orderProcessLoading = ref(false)
const orderProcessSubmitting = ref(false)
const orderProcessReadonly = ref(false)
const orderPreviewLoading = ref(false)
const orderExporting = ref(false)
const supplierExportRetryFile = ref(null)
const supplierExportOpenError = ref('')
const deliveryPreviewPopup = ref(null)
const deliveryPreviewLoading = ref(false)
const deliveryPreviewError = ref('')
const deliveryPreviewDetail = ref({})
const deliveryPreviewSourceOrder = ref({})
const deliveryPreviewQrImage = ref('')
const deliveryListPopup = ref(null)
const deliveryListLoading = ref(false)
const deliveryListError = ref('')
const deliveryListOrder = ref({})
const deliveryListRows = ref([])
const deliveryQrPopup = ref(null)
const deliveryQrLoading = ref(false)
const deliveryQrDetail = ref({})
const deliveryQrUrl = ref('')
const deliveryQrImage = ref('')
const processDetailsLoading = ref(false)
const processOrder = ref({})
const processAvailableDetails = ref([])
const processShipmentRecords = ref([])
const processShipmentLoading = ref(false)
const processDetailsExpanded = ref(true)
const processDestinations = ref([])
const processSelectedDestinationKey = ref('')
const processForm = ref({ logisticsNo: '', expectedArrivalTime: '', remark: '', receiverAddress: '' })
const scrollIntoView = ref('')
const drawerPopup = ref(null)
const acceptanceSheet = ref(null)
const quotePopup = ref(null)
const quoteLoading = ref(false)
const quoteSubmitting = ref(false)
const quoteDownloading = ref(false)
const orderDetailDownloading = ref(false)
const activeQuoteTask = ref({})
const activeQuoteTodo = ref({})
const quoteDeliveryDate = ref('')
const quoteRemark = ref('')
const quoteLineRows = ref([])
const aiRejectPopup = ref(null)
let initializePromise = null
let historyLoading = false

const shipmentFilters = [
  { label: '全部', value: 'all' },
  { label: '未发货', value: 'not_shipped' },
  { label: '已发货', value: 'shipped' }
]

const suggestedPrompts = [
  '看看我需要回复的采购订单',
  '说明这单可以正常发货',
  '反馈当前订单存在交付风险',
  '填写异常原因并提交',
  '查询我的进行中订单',
  '查看最近的催单消息'
]

const DEFAULT_RECEIVE_ADDRESS = '青岛城阳区政府'
const supplierPromptGroups = [
  {
    title: '订单回复',
    items: [
      '查看我需要回复的采购订单',
      '说明这单可以正常发货',
      '反馈当前订单存在交付风险',
      '填写异常原因并提交'
    ]
  },
  {
    title: '通用查询',
    items: [
      '查询我的进行中订单',
      '查看已发货和未发货订单',
      '查看最近的催单消息'
    ]
  }
]

const sendDisabled = computed(() => sending.value || !trimText(inputText.value))
const supplierTodoTotal = computed(() => roleQueueItems.value.length + supplierReconcileTasks.value.length)
const supplierTodoStats = computed(() => {
  const stats = { pending: 0, inProgress: 0, waitingExternal: 0 }
  supplierReconcileTasks.value.forEach((task) => {
    if (supplierReconcileTaskIsProgress(task)) stats.inProgress += 1
    else stats.pending += 1
  })
  roleQueueItems.value.forEach((task) => {
    const status = firstText(task.status, taskPayload(task).status).toLowerCase()
    if (status === 'in_progress') stats.inProgress += 1
    else if (status === 'waiting_external') stats.waitingExternal += 1
    else stats.pending += 1
  })
  return stats
})
const supplierSupplyTasks = computed(() => roleQueueItems.value.filter(isSupplierSupplyTask))
const supplierOrderTodoTasks = computed(() => roleQueueItems.value.filter((task) => !isSupplierSupplyTask(task)))
const archivedReconcileMonthOptions = computed(() => {
  const months = Array.from(new Set(archivedReconcileRows.value.map(archivedReconcileMonth).filter((month) => month && month !== '-')))
    .sort()
    .reverse()
  return ['全部账期', ...months]
})
const archivedReconcileMonthIndex = computed(() => {
  if (!archivedReconcileMonthFilter.value) return 0
  return Math.max(archivedReconcileMonthOptions.value.indexOf(archivedReconcileMonthFilter.value), 0)
})
const archivedReconcileMonthLabel = computed(() => archivedReconcileMonthFilter.value || '全部账期')
const filteredArchivedReconcileRows = computed(() => {
  if (!archivedReconcileMonthFilter.value) return archivedReconcileRows.value
  return archivedReconcileRows.value.filter((item) => archivedReconcileMonth(item) === archivedReconcileMonthFilter.value)
})
const reconcileStatementIsOutsource = computed(() => firstText(activeArchivedReconcileStatement.value.bizType)
  .toLowerCase()
  .split(/[,，、|/]+/)
  .some((item) => ['part_outsource', 'process_outsource'].includes(item.trim())))
const activeReconcileProgressMode = computed(() => (
  activeReconcileExternalMode.value
  && supplierReconcileTaskIsProgress(activeReconcileTask.value)
))
const activeReconcileExternalActionable = computed(() => (
  activeReconcileExternalMode.value
  && supplierReconcileTaskIsActionable(activeReconcileTask.value)
))
const activeReconcilePriceAdjustedCount = computed(() => (
  activeArchivedReconcileRows.value.filter((item) => Boolean(reconcilePriceAdjustmentInfo(item))).length
))
const activeReconcileDisputeContext = computed(() => ({
  statement: activeArchivedReconcileStatement.value,
  details: activeArchivedReconcileRows.value,
  adjustmentBreakdown: normalizeList(activeArchivedReconcileStatement.value.adjustmentBreakdown),
  disputes: normalizeList(activeArchivedReconcileStatement.value.disputes)
}))
const reconcileLatestDispute = computed(() => latestReconcileDispute(activeReconcileDisputeContext.value))
const reconcileLatestDisputeReason = computed(() => firstText(reconcileLatestDispute.value?.reason))
const reconcileLatestDisputeHandleResult = computed(() => firstText(
  reconcileLatestDispute.value?.handleResult,
  reconcileLatestDispute.value?.handle_result
))
const reconcileDisputeComparison = computed(() => reconcileDisputeStatementComparison(activeReconcileDisputeContext.value))
const supplierTodoSections = computed(() => [
  {
    key: 'quote',
    title: '询价报价',
    hint: '填写报价并提交采购',
    tasks: supplierOrderTodoTasks.value.filter(taskRequiresPrice)
  },
  {
    key: 'acceptance',
    title: '接单确认',
    hint: '确认是否承接订单',
    tasks: supplierOrderTodoTasks.value.filter((task) => !taskRequiresPrice(task) && !taskRequiresShipment(task))
  },
  {
    key: 'shipment',
    title: '待发货',
    hint: '登记本次发货信息',
    tasks: supplierOrderTodoTasks.value.filter(taskRequiresShipment)
  }
].filter((section) => section.tasks.length))
const orderStatusShipmentLabels = computed(() => shipmentFilters.map((item) => item.label))
const orderStatusShipmentIndex = computed(() => Math.max(shipmentFilters.findIndex((item) => item.value === statusShipmentStatus.value), 0))
const orderStatusShipmentLabel = computed(() => shipmentFilters[orderStatusShipmentIndex.value]?.label || '全部')
const orderStatusResultRows = computed(() => {
  if (!statusQuerySearched.value) return []
  if (shipmentStatus.value === 'all') return statusQueryRows.value
  return statusQueryRows.value.filter((row) => row.shipment === shipmentStatus.value)
})
const orderStatusRelatedCount = computed(() => orderStatusResultRows.value.length)
const orderStatusShippedCount = computed(() => orderStatusResultRows.value.filter((row) => row.shipment === 'shipped').length)
const orderStatusUnshippedCount = computed(() => orderStatusResultRows.value.filter((row) => row.shipment !== 'shipped').length)
const supplierTodoProcessingCount = computed(() => roleQueueItems.value.filter(isSupplierProcessingTask).length)
const supplierTodoExternalWaitingCount = computed(() => roleQueueItems.value.filter(isSupplierExternalWaitingTask).length)
const supplierTodoPendingCount = computed(() => Math.max(roleQueueItems.value.length - supplierTodoProcessingCount.value - supplierTodoExternalWaitingCount.value, 0))
const supplierAcceptanceTasks = computed(() => supplierOrderTodoTasks.value.filter(isSupplierAcceptanceTask))

const filteredOrderRows = computed(() => {
  const query = trimText(orderQuery.value).toLowerCase()
  return orderRows.value.filter((row) => {
    return orderMatchesQuery(row, query) && orderMatchesShipmentStatus(row, shipmentStatus.value)
  })
})

const groupedSupplierOrders = computed(() => {
  const map = new Map()
  filteredOrderRows.value.forEach((row) => {
    const moldNo = supplierOrderGroupTitle(row)
    if (!map.has(moldNo)) map.set(moldNo, [])
    map.get(moldNo).push(row)
  })
  return Array.from(map.entries()).map(([moldNo, orders]) => ({ moldNo, orders }))
})

const sessionGroups = computed(() => {
  const visible = sessionSummaries.value
    .filter((item) => !isResidentSummary(item))
    .map(normalizeSessionSummary)
    .filter((item) => item.sessionId)
    .sort(sortSessionSummary)
  if (!visible.length) return []
  const pinned = visible.filter((item) => item.pinned)
  const regular = visible.filter((item) => !item.pinned)
  return [
    pinned.length ? { label: '置顶', sessions: pinned } : null,
    regular.length ? { label: '正在对话中的会话', sessions: regular } : null
  ].filter(Boolean)
})

const activeSupplierOrderDetails = computed(() => supplierOrderDetails(activeSupplierOrder.value))
const activeSupplierOrderView = computed(() => normalizeSupplierOrderView(activeSupplierOrder.value))
const quoteTaskSourceNo = computed(() => firstText(
  activeQuoteTask.value.sourceNo,
  activeQuoteTask.value.source_no,
  getObject(activeQuoteTask.value.payload).groupNo,
  getObject(activeQuoteTask.value.payload).group_no
))
const quoteTaskMoldNo = computed(() => firstText(
  activeQuoteTask.value.moldNo,
  activeQuoteTask.value.mold_no,
  getObject(activeQuoteTask.value.payload).moldNo,
  getObject(activeQuoteTask.value.payload).mold_no,
  '-'
))
const quoteTaskDeadline = computed(() => formatDateTimeText(
  activeQuoteTask.value.deadlineAt || activeQuoteTask.value.deadline_at
))
const quoteTaskRequiredDate = computed(() => formatDateOnly(
  activeQuoteTask.value.requiredDeliveryDate || activeQuoteTask.value.required_delivery_date
) || '-')
const quoteTotalAmount = computed(() => Number(
  quoteLineRows.value.reduce((sum, line) => sum + quoteLineAmount(line), 0).toFixed(2)
))
const processOrderDetails = computed(() => supplierOrderDetails(processOrder.value))
const processReplacementRecords = computed(() => supplierOrderActiveReplacementRecords(processOrder.value))
const processReplacementDetailCount = computed(() => supplierReplacementDetailCount(processReplacementRecords.value))
const processDisplayedOrderDetails = computed(() => {
  if (!isSupplierReplacementTask(processOrder.value)) return processOrderDetails.value
  return replacementProcessFallbackDetails(processOrder.value)
})
const processTechnicalRequirements = computed(() => technicalRequirementsFromSupplierOrder(processOrder.value))
const processPricingSummary = computed(() => supplierOrderPricingSummary(processOrder.value, processDisplayedOrderDetails.value))
const processShipmentHistory = computed(() => {
  const source = processShipmentRecords.value.length ? processShipmentRecords.value : supplierOrderDeliveryRows(processOrder.value)
  const seen = new Set()
  return source.filter((record) => {
    const key = processShipmentNo(record)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
})
const processReplacementReturnNoText = computed(() => {
  const returnNos = supplierReplacementReturnNos(processOrder.value)
  return returnNos.length ? returnNos.join('、') : '已生成'
})
const processShowQuoteAndOrderPrices = computed(() => orderPricingModeIsQuoteAndOrder(processOrder.value))
const processTableStyle = computed(() => orderDetailTableStyle(processOrder.value))
const processTableRowStyle = computed(() => orderDetailRowStyle(processOrder.value))
const processSelectedDestination = computed(() => processDestinations.value.find((item) => item.key === processSelectedDestinationKey.value) || null)
const processDestinationLabels = computed(() => processDestinations.value.map(processDestinationText))
const processDestinationIndex = computed(() => Math.max(processDestinations.value.findIndex((item) => item.key === processSelectedDestinationKey.value), 0))
const processDestinationLabel = computed(() => processSelectedDestination.value ? processDestinationText(processSelectedDestination.value) : '请选择本次发货的收货点')
const processSelectedCount = computed(() => processAvailableDetails.value.filter((item) => item.selected && Number(item.deliveryQty) > 0).length)
const deliveryListTitle = computed(() => {
  const no = orderNo(deliveryListOrder.value)
  return no && no !== '-' ? `${no} 发货单` : '发货单列表'
})
const deliveryListSubtitle = computed(() => deliveryListRows.value.length
  ? `共 ${deliveryListRows.value.length} 张发货单`
  : '查看当前采购订单已生成的发货单')
const deliveryQrTitle = computed(() => firstText(orderNo(deliveryQrDetail.value), deliveryQrDetail.value.purchaseOrderNo, deliveryQrDetail.value.purchase_order_no, '已发货订单'))
const deliveryQrDeliveryNo = computed(() => firstText(deliveryQrDetail.value.deliveryNo, deliveryQrDetail.value.delivery_no, '-'))
const deliveryPreviewRows = computed(() => deliveryPreviewDetailRows(deliveryPreviewDetail.value))
const deliveryPreviewNo = computed(() => deliveryPreviewValue(deliveryPreviewDetail.value, 'deliveryNo', 'delivery_no', 'shipmentNo', 'shipment_no', 'id'))
const deliveryPreviewOrderNo = computed(() => firstText(
  deliveryPreviewRawValue(deliveryPreviewDetail.value, 'purchaseOrderNo', 'purchase_order_no', 'orderNo', 'order_no'),
  orderNo(deliveryPreviewSourceOrder.value),
  '-'
))
const deliveryPreviewSupplierName = computed(() => firstText(
  deliveryPreviewRawValue(deliveryPreviewDetail.value, 'partnerName', 'partner_name', 'supplierName', 'supplier_name'),
  supplierOrderSupplierName(deliveryPreviewSourceOrder.value),
  '-'
))
const deliveryPreviewStatusLabel = computed(() => deliveryPreviewStatus(deliveryPreviewDetail.value))
const deliveryPreviewLogisticsNo = computed(() => deliveryPreviewValue(deliveryPreviewDetail.value, 'logisticsNo', 'logistics_no', 'trackingNo', 'tracking_no'))
const deliveryPreviewDeliveryTime = computed(() => deliveryPreviewDateTime(deliveryPreviewDetail.value, 'deliveryTime', 'delivery_time', 'shippedAt', 'shipped_at'))
const deliveryPreviewExpectedArrivalTime = computed(() => deliveryPreviewDateTime(deliveryPreviewDetail.value, 'expectedArrivalTime', 'expected_arrival_time', 'expectedArrivalAt', 'expected_arrival_at'))
const deliveryPreviewTotalQuantity = computed(() => displayQuantity(
  toNumber(deliveryPreviewDetail.value.deliveryQty ?? deliveryPreviewDetail.value.delivery_qty) ||
  deliveryPreviewRows.value.reduce((sum, detail) => sum + toNumber(detail.deliveryQty ?? detail.delivery_qty ?? detail.quantity), 0)
))
const deliveryPreviewDestination = computed(() => deliveryPreviewDestinationText(deliveryPreviewDetail.value))
const deliveryPreviewRemark = computed(() => deliveryPreviewValue(deliveryPreviewDetail.value, 'remark', 'deliveryRemark', 'delivery_remark'))
const deliveryPreviewFooterText = computed(() => deliveryPreviewError.value || `共 ${deliveryPreviewRows.value.length} 条发货明细`)
const processBuyerName = computed(() => firstText(
  processOrder.value.buyerCompanyName,
  processOrder.value.buyer_company_name,
  processOrder.value.purchaseCompanyName,
  processOrder.value.purchase_company_name,
  getObject(processOrder.value.payload).buyerCompanyName,
  getObject(processOrder.value.payload).buyer_company_name,
  getObject(processOrder.value.payload).purchaseCompanyName,
  getObject(processOrder.value.payload).purchase_company_name,
  getObject(processOrder.value.order).buyerCompanyName,
  getObject(processOrder.value.order).buyer_company_name,
  getObject(processOrder.value.order).purchaseCompanyName,
  getObject(processOrder.value.order).purchase_company_name,
  getObject(getObject(processOrder.value.order).payload).buyerCompanyName,
  getObject(getObject(processOrder.value.order).payload).buyer_company_name,
  getObject(getObject(processOrder.value.order).payload).purchaseCompanyName,
  getObject(getObject(processOrder.value.order).payload).purchase_company_name,
  '青岛瑞利杰金属有限公司'
))
const processSourceNo = computed(() => firstText(
  processOrder.value.sourceApplicationNo,
  processOrder.value.source_application_no,
  processOrder.value.purchaseRequestNo,
  processOrder.value.purchase_request_no,
  processOrder.value.requestNo,
  processOrder.value.request_no,
  getObject(processOrder.value.payload).sourceApplicationNo,
  getObject(processOrder.value.payload).source_application_no,
  getObject(processOrder.value.payload).purchaseRequestNo,
  getObject(processOrder.value.payload).purchase_request_no,
  getObject(processOrder.value.payload).requestNo,
  getObject(processOrder.value.payload).request_no,
  getObject(processOrder.value.order).requestNo,
  getObject(processOrder.value.order).request_no,
  getObject(getObject(processOrder.value.order).payload).requestNo,
  getObject(getObject(processOrder.value.order).payload).request_no,
  '-'
))
const processRequiredDate = computed(() => formatDateTimeText(firstText(
  processOrder.value.requiredDeliveryDate,
  processOrder.value.required_delivery_date,
  processOrder.value.expectedDeliveryDate,
  processOrder.value.expected_delivery_date,
  processOrder.value.supplierPromisedDeliveryDate,
  processOrder.value.supplier_promised_delivery_date,
  processOrder.value.promisedDeliveryDate,
  processOrder.value.promised_delivery_date,
  processOrder.value.expectedDate,
  processOrder.value.expected_date,
  processOrder.value.deliveryDate,
  processOrder.value.delivery_date,
  getObject(processOrder.value.payload).requiredDeliveryDate,
  getObject(processOrder.value.payload).required_delivery_date,
  getObject(processOrder.value.payload).expectedDeliveryDate,
  getObject(processOrder.value.payload).expected_delivery_date,
  getObject(processOrder.value.payload).supplierPromisedDeliveryDate,
  getObject(processOrder.value.payload).supplier_promised_delivery_date,
  getObject(processOrder.value.payload).promisedDeliveryDate,
  getObject(processOrder.value.payload).promised_delivery_date,
  getObject(processOrder.value.payload).expectedDate,
  getObject(processOrder.value.payload).expected_date,
  getObject(processOrder.value.payload).deliveryDate,
  getObject(processOrder.value.payload).delivery_date,
  getObject(processOrder.value.order).requiredDeliveryDate,
  getObject(processOrder.value.order).required_delivery_date,
  getObject(processOrder.value.order).supplierPromisedDeliveryDate,
  getObject(processOrder.value.order).supplier_promised_delivery_date,
  getObject(processOrder.value.order).promisedDeliveryDate,
  getObject(processOrder.value.order).promised_delivery_date,
  getObject(processOrder.value.order).expectedDate,
  getObject(processOrder.value.order).expected_date,
  getObject(getObject(processOrder.value.order).payload).requiredDeliveryDate,
  getObject(getObject(processOrder.value.order).payload).required_delivery_date,
  getObject(getObject(processOrder.value.order).payload).supplierPromisedDeliveryDate,
  getObject(getObject(processOrder.value.order).payload).supplier_promised_delivery_date,
  getObject(getObject(processOrder.value.order).payload).promisedDeliveryDate,
  getObject(getObject(processOrder.value.order).payload).promised_delivery_date,
  getObject(getObject(processOrder.value.order).payload).expectedDate,
  getObject(getObject(processOrder.value.order).payload).expected_date
)) || '-')
const processAcceptedTime = computed(() => formatDateTimeText(firstText(
  processOrder.value.repliedAt,
  processOrder.value.replied_at,
  processOrder.value.submittedAt,
  processOrder.value.submitted_at,
  processOrder.value.supplierConfirmTime,
  processOrder.value.supplier_confirm_time,
  processOrder.value.acceptedAt,
  processOrder.value.accepted_at,
  processOrder.value.supplierConfirmedAt,
  processOrder.value.supplier_confirmed_at,
  getObject(processOrder.value.payload).supplierConfirmTime,
  getObject(processOrder.value.payload).supplier_confirm_time,
  getObject(processOrder.value.payload).acceptedAt,
  getObject(processOrder.value.payload).accepted_at,
  getObject(processOrder.value.payload).supplierConfirmedAt,
  getObject(processOrder.value.payload).supplier_confirmed_at,
  getObject(processOrder.value.order).supplierConfirmTime,
  getObject(processOrder.value.order).supplier_confirm_time,
  getObject(processOrder.value.order).acceptedAt,
  getObject(processOrder.value.order).accepted_at,
  getObject(processOrder.value.order).supplierConfirmedAt,
  getObject(processOrder.value.order).supplier_confirmed_at,
  getObject(getObject(processOrder.value.order).payload).supplierConfirmTime,
  getObject(getObject(processOrder.value.order).payload).supplier_confirm_time,
  getObject(getObject(processOrder.value.order).payload).acceptedAt,
  getObject(getObject(processOrder.value.order).payload).accepted_at,
  getObject(getObject(processOrder.value.order).payload).supplierConfirmedAt,
  getObject(getObject(processOrder.value.order).payload).supplier_confirmed_at
)))
const processReceiveLabel = computed(() => supplierOrderReceiveSite(processOrder.value) || '公司仓库收货')
const processPriceSourceLabel = computed(() => {
  const payload = supplierOrderPayload(processOrder.value)
  const nestedOrder = getObject(processOrder.value.order)
  const nestedPayload = supplierOrderNestedPayload(processOrder.value)
  const rawRequiresPrice = [
    processOrder.value.requiresPrice,
    processOrder.value.requires_price,
    payload.requiresPrice,
    payload.requires_price,
    nestedOrder.requiresPrice,
    nestedOrder.requires_price,
    nestedPayload.requiresPrice,
    nestedPayload.requires_price
  ].find((value) => value !== undefined && value !== null && value !== '')
  const requiresPrice = rawRequiresPrice === true || ['1', 'true', 'yes', '报价'].includes(String(rawRequiresPrice || '').trim().toLowerCase())
  return requiresPrice ? '需供应商报价' : '系统已带价'
})
const processPriorityLabel = computed(() => {
  const payload = supplierOrderPayload(processOrder.value)
  const nestedOrder = getObject(processOrder.value.order)
  const nestedPayload = supplierOrderNestedPayload(processOrder.value)
  return firstText(
    payload.supplierPriorityIndex,
    payload.supplier_priority_index,
    processOrder.value.priorityIndex,
    processOrder.value.priority_index,
    processOrder.value.priority,
    processOrder.value.priorityLevel,
    processOrder.value.priority_level,
    nestedOrder.priorityIndex,
    nestedOrder.priority_index,
    nestedPayload.supplierPriorityIndex,
    nestedPayload.supplier_priority_index,
    '-'
  )
})

function modeClass(mode) {
  return currentMode.value === mode ? 'tab active' : 'tab'
}

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function firstText(...values) {
  for (const value of values) {
    const text = trimText(value)
    if (text) return text
  }
  return ''
}

function getArray(value) {
  return Array.isArray(value) ? value : []
}

function getObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function toNumber(value) {
  const number = Number(value ?? 0)
  return Number.isFinite(number) ? number : 0
}

function displayQuantity(value) {
  const number = toNumber(value)
  return Number.isInteger(number) ? String(number) : number.toFixed(3).replace(/\.?0+$/, '')
}

function processDestinationKey(item = {}) {
  const direct = firstText(item.destinationKey, item.destination_key)
  if (direct) return direct
  const receiveMode = firstText(item.receiveMode, item.receive_mode)
  const receiveSiteId = item.receiveSiteId ?? item.receive_site_id ?? 0
  const partnerId = item.receiverPartnerId ?? item.receiver_partner_id
  if (receiveMode === 'direct_to_outsource' && !receiveSiteId && partnerId) return `${receiveMode}:external:partner:${partnerId}`
  return `${receiveMode}:${receiveSiteId || 0}`
}

function normalizeProcessDestination(item = {}) {
  const normalized = {
    ...item,
    receiveMode: item.receiveMode ?? item.receive_mode,
    receiveSiteId: item.receiveSiteId ?? item.receive_site_id,
    receiveSiteName: item.receiveSiteName ?? item.receive_site_name,
    receiveSiteType: item.receiveSiteType ?? item.receive_site_type,
    receiverPartnerId: item.receiverPartnerId ?? item.receiver_partner_id,
    receiverPartnerName: item.receiverPartnerName ?? item.receiver_partner_name,
    receiverAddress: item.receiverAddress ?? item.receiver_address,
    addressSnapshot: item.addressSnapshot ?? item.address_snapshot
  }
  return { ...normalized, key: processDestinationKey(normalized) }
}

function processDestinationText(item = {}) {
  const mode = item.receiveMode === 'direct_to_outsource' ? '委外直发' : item.receiveMode === 'company_warehouse' ? '本厂收货' : firstText(item.receiveMode, '收货点')
  const name = firstText(item.receiveSiteName, item.receiverPartnerName, '未设置收货方')
  const address = firstText(item.receiverAddress, item.addressSnapshot)
  return [mode, name, address].filter(Boolean).join(' · ')
}

function processOrderReceiveAddress(order = {}) {
  const payload = getObject(order.payload)
  const nestedOrder = getObject(order.order)
  const nestedPayload = getObject(nestedOrder.payload)
  return firstText(
    order.receiveAddress,
    order.receive_address,
    order.receiveAddressSnapshot,
    order.receive_address_snapshot,
    order.receiverAddress,
    order.receiver_address,
    payload.receiveAddress,
    payload.receive_address,
    payload.receiveAddressSnapshot,
    payload.receive_address_snapshot,
    payload.receiverAddress,
    payload.receiver_address,
    nestedOrder.receiveAddress,
    nestedOrder.receive_address,
    nestedOrder.receiveAddressSnapshot,
    nestedOrder.receive_address_snapshot,
    nestedOrder.receiverAddress,
    nestedOrder.receiver_address,
    nestedPayload.receiveAddress,
    nestedPayload.receive_address,
    nestedPayload.receiveAddressSnapshot,
    nestedPayload.receive_address_snapshot,
    nestedPayload.receiverAddress,
    nestedPayload.receiver_address
  )
}

function syncProcessReceiverAddress() {
  processForm.value = {
    ...processForm.value,
    receiverAddress: firstText(
      processSelectedDestination.value?.receiverAddress,
      processAvailableDetails.value[0]?.receiverAddress,
      processOrderReceiveAddress(processOrder.value),
      DEFAULT_RECEIVE_ADDRESS
    )
  }
}

function normalizeProcessDetail(item = {}, current = {}) {
  const rawRemainingQuantity = item.remainingQuantity ?? item.remaining_quantity
  const hasRemainingQuantity = rawRemainingQuantity !== undefined && rawRemainingQuantity !== null && rawRemainingQuantity !== ''
  const remainingQuantity = hasRemainingQuantity ? Math.max(toNumber(rawRemainingQuantity), 0) : null
  const quantity = toNumber(firstText(
    item.quantity,
    item.qty,
    item.orderQuantity,
    item.order_quantity,
    item.groupQuantity,
    item.group_quantity
  ))
  const isReplacement = isReplacementProcessDetail(item)
  const deliveredQuantity = toNumber(firstText(
    item.deliveredQuantity,
    item.delivered_quantity,
    item.receivedQuantity,
    item.received_quantity,
    item.inboundQuantity,
    item.inbound_quantity,
    '0'
  ))
  const sourceRemainingQuantity = Math.max(quantity - deliveredQuantity, 0)
  const normalizedRemainingQuantity = remainingQuantity === null ? quantity : remainingQuantity
  const max = isReplacement && sourceRemainingQuantity > 0
    ? Math.min(normalizedRemainingQuantity, sourceRemainingQuantity)
    : normalizedRemainingQuantity
  const selected = isReplacement || Boolean(current.selected)
  return {
    ...item,
    id: item.orderDetailId ?? item.order_detail_id ?? item.id,
    orderId: item.orderId ?? item.order_id ?? item.purchaseOrderId ?? item.purchase_order_id,
    orderNo: item.orderNo ?? item.order_no ?? item.purchaseOrderNo ?? item.purchase_order_no,
    materialNo: firstText(item.materialNo, item.material_no, item.partNo, item.part_no, '-'),
    materialName: firstText(item.materialName, item.material_name, '-'),
    specification: firstText(item.specification, item.spec, item.model),
    sourceDirectDeliveryId: item.sourceDirectDeliveryId ?? item.source_direct_delivery_id,
    receiveMode: item.receiveMode ?? item.receive_mode,
    receiveSiteId: item.receiveSiteId ?? item.receive_site_id,
    receiverAddress: item.receiverAddress ?? item.receiver_address,
    quantity,
    deliveredQuantity,
    returnedQuantity: toNumber(item.returnedQuantity ?? item.returned_quantity),
    remainingQuantity: normalizedRemainingQuantity,
    selected,
    deliveryQty: selected ? Math.min(toNumber(current.deliveryQty) || max, max) : 0
  }
}

function processReplacementExceptionIds(item = {}) {
  return [...new Set(getArray(item.replacementExceptionIds ?? item.replacement_exception_ids)
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0))]
}

function isReplacementProcessDetail(item = {}) {
  return firstText(item.originType, item.origin_type).toLowerCase() === 'quality_replacement'
    || processReplacementExceptionIds(item).length > 0
}

function supplierOrderDetailId(detail = {}) {
  return firstText(detail.id, detail.detailId, detail.detail_id, detail.purchaseOrderDetailId, detail.purchase_order_detail_id)
}

function technicalRequirementsFromSupplierOrder(order = {}) {
  const payload = getObject(order.payload)
  const nestedPayload = getObject(getObject(order.order).payload)
  const source = getObject([
    order.techRequirements,
    order.tech_requirements,
    payload.techRequirements,
    payload.tech_requirements,
    nestedPayload.techRequirements,
    nestedPayload.tech_requirements
  ].find((value) => value && typeof value === 'object' && !Array.isArray(value)))
  const requirements = getArray(source.requirements)
    .map((item) => firstText(item).replace(/^\s*\d+[.、．]\s*/, ''))
    .filter(Boolean)
  const toleranceRows = getArray(source.tolerance_table ?? source.toleranceTable)
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
  return { requirements, toleranceRows }
}

function replacementProcessFallbackDetails(order = {}) {
  const records = supplierOrderActiveReplacementRecords(order)
  const recordsByDetailId = new Map()
  records.forEach((record) => {
    const detailId = firstText(
      record.purchaseOrderDetailId,
      record.purchase_order_detail_id,
      record.orderDetailId,
      record.order_detail_id,
      record.deliveryDetailId,
      record.delivery_detail_id
    )
    if (!detailId) return
    const current = recordsByDetailId.get(detailId) || []
    current.push(record)
    recordsByDetailId.set(detailId, current)
  })
  return supplierOrderDetails(order)
    .filter((detail) => recordsByDetailId.has(supplierOrderDetailId(detail)))
    .map((detail) => {
      const detailId = supplierOrderDetailId(detail)
      const matchingRecords = recordsByDetailId.get(detailId) || []
      const orderedQuantity = toNumber(detailQuantity(detail))
      const deliveredQuantity = toNumber(detailReceivedQuantity(detail))
      const sourceRemainingQuantity = Math.max(orderedQuantity - deliveredQuantity, 0)
      const replacementQuantity = matchingRecords.reduce((sum, record) => sum + toNumber(record.exceptionQty ?? record.exception_qty), 0)
      return {
        ...detail,
        orderId: supplierOrderErpId(order),
        orderNo: orderNo(order),
        orderDetailId: detailId,
        originType: 'quality_replacement',
        remainingQuantity: orderedQuantity > 0
          ? Math.min(replacementQuantity || sourceRemainingQuantity, sourceRemainingQuantity)
          : replacementQuantity,
        replacementExceptionIds: matchingRecords
          .map((record) => Number(firstText(record.id, record.exceptionId, record.exception_id)))
          .filter((value) => Number.isInteger(value) && value > 0)
      }
    })
}

function success(res) {
  return Number(res?.code) === API_CODE_SUCCESS
}

function normalizeList(response) {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.data)) return response.data
  if (Array.isArray(response?.projects)) return response.projects
  if (Array.isArray(response?.data?.projects)) return response.data.projects
  if (Array.isArray(response?.rows)) return response.rows
  if (Array.isArray(response?.list)) return response.list
  if (Array.isArray(response?.items)) return response.items
  if (Array.isArray(response?.data?.rows)) return response.data.rows
  if (Array.isArray(response?.data?.list)) return response.data.list
  if (Array.isArray(response?.data?.items)) return response.data.items
  if (Array.isArray(response?.raw?.data)) return response.raw.data
  if (Array.isArray(response?.raw?.rows)) return response.raw.rows
  return []
}

function supplierReconcileTaskKey(task = {}) {
  return firstText(task.id, task.taskId, task.task_id, task.statementId, task.statement_id, JSON.stringify(task))
}

function supplierReconcileTaskSubmitting(task = {}) {
  return Boolean(reconcileSubmittingState.value[supplierReconcileTaskKey(task)])
}

function setSupplierReconcileTaskSubmitting(task = {}, submitting = false) {
  const key = supplierReconcileTaskKey(task)
  if (!key) return
  const next = { ...reconcileSubmittingState.value }
  if (submitting) next[key] = true
  else delete next[key]
  reconcileSubmittingState.value = next
}

function supplierReconcileTaskLoading(task = {}) {
  return Boolean(
    activeReconcileLoading.value &&
    supplierReconcileTaskKey(activeReconcileTask.value) === supplierReconcileTaskKey(task)
  )
}

function supplierReconcileTaskBusy(task = {}) {
  return supplierReconcileTaskLoading(task) || supplierReconcileTaskSubmitting(task)
}

function supplierReconcileTaskStatement(task = {}) {
  const payload = getObject(task.payload)
  return normalizeArchivedReconcileStatement(
    getObject(task.statement || payload.statement || task.data?.statement)
  )
}

function supplierReconcileStatementId(task = {}) {
  const statement = supplierReconcileTaskStatement(task)
  return firstText(task.statementId, task.statement_id, getObject(task.payload).statementId, getObject(task.payload).statement_id, statement.id)
}

function supplierReconcileTaskId(task = {}) {
  const payload = getObject(task.payload)
  const workflow = getObject(payload.workflow)
  return firstText(
    workflow.taskId,
    workflow.task_id,
    payload.taskId,
    payload.task_id
  )
}

function supplierReconcileTitle(task = {}) {
  const statement = supplierReconcileTaskStatement(task)
  if (supplierReconcileTaskIsProgress(task)) {
    return firstText(task.title, `对账处理进度：${firstText(task.statementNo, task.statement_no, statement.statementNo, '-')}`)
  }
  return `供应商确认：${firstText(task.statementNo, task.statement_no, statement.statementNo, '-')}`
}

function supplierReconcileTaskViewCode(task = {}) {
  const payload = taskPayload(task)
  return firstText(payload.viewCode, payload.view_code)
}

function supplierReconcileTaskIsProgress(task = {}) {
  const payload = taskPayload(task)
  const status = firstText(supplierReconcileTaskStatement(task).status, payload.status).toLowerCase()
  return supplierReconcileTaskViewCode(task) === 'reconcile_external_progress'
    || Boolean(status && status !== 'internal_confirmed')
}

function supplierReconcileTaskIsActionable(task = {}) {
  if (supplierReconcileTaskIsProgress(task)) return false
  const payload = taskPayload(task)
  const status = firstText(supplierReconcileTaskStatement(task).status, payload.status).toLowerCase()
  return !status || status === 'internal_confirmed'
}

function supplierReconcileBusinessTitle(task = {}) {
  const statement = supplierReconcileTaskStatement(task)
  const statementTitle = firstText(statement.businessTitle)
  const specificStatementTitle = statementTitle && statementTitle !== '对账单位对账'
    ? statementTitle
    : ''
  const generatedTitle = [
    archivedReconcilePartner(statement),
    archivedReconcileMonth(statement) === '-' ? '' : archivedReconcileMonth(statement),
    firstText(statement.bizTypeLabel, statement.biz_type_label)
  ].filter(Boolean).join(' · ')
  return firstText(specificStatementTitle, generatedTitle ? `${generatedTitle}对账` : '', task.businessTitle, task.business_title, '对账单位对账')
}

function supplierReconcileMonth(task = {}) {
  return archivedReconcileMonth(supplierReconcileTaskStatement(task))
}

function supplierReconcilePartner(task = {}) {
  return archivedReconcilePartner(supplierReconcileTaskStatement(task))
}

function supplierReconcileLedgerCount(task = {}) {
  const statement = supplierReconcileTaskStatement(task)
  return Number(task.ledgerCount ?? task.ledger_count ?? statement.ledgerCount ?? statement.ledger_count ?? 0)
}

function normalizeSupplierReconcileTasks(response = {}) {
  return normalizeList(response)
    .filter((task) => {
      const taskType = firstText(task.type, task.taskType, task.task_type)
      const viewCode = supplierReconcileTaskViewCode(task)
      return taskType === 'reconcile_statement_external_confirm'
        || viewCode === 'reconcile_external_confirm'
        || viewCode === 'reconcile_external_progress'
    })
}

function normalizeArchivedReconcileStatements(response = {}) {
  const source = getObject(response)
  return normalizeList(source.rows || source.data?.rows || response)
    .map(normalizeArchivedReconcileStatement)
    .sort((left, right) => String(right.occurredAt || '').localeCompare(String(left.occurredAt || '')))
}

function archivedReconcileKey(item = {}) {
  return item.id || item.statementId || item.statement_id || item.statementNo || item.statement_no || JSON.stringify(item)
}

function archivedReconcileNo(item = {}) {
  return firstText(item.statementNo, item.statement_no, item.no, '-')
}

function archivedReconcileMonth(item = {}) {
  return firstText(item.statementMonth, item.statement_month, item.month, '-')
}

function archivedReconcilePartner(item = {}) {
  return firstText(item.partnerName, item.partner_name, item.supplierName, item.supplier_name, item.counterpartyName, '-')
}

function archivedReconcileTime(item = {}) {
  return formatDateTimeText(firstText(item.archivedAt, item.archived_at, item.updatedAt, item.updated_at, item.createdAt, item.created_at))
}

function moneyText(value) {
  const number = Number(value ?? 0)
  if (!Number.isFinite(number)) return firstText(value, '0.00')
  return number.toFixed(2)
}

function percentText(value) {
  if (value === undefined || value === null || value === '') return '-'
  const number = Number(value)
  if (!Number.isFinite(number)) return firstText(value, '-')
  return `${(number > 1 ? number : number * 100).toFixed(2)}%`
}

function normalizeArchivedReconcileStatement(item = {}) {
  return {
    ...item,
    id: item.id ?? item.ID ?? item.statementId ?? item.statement_id,
    statementNo: item.statementNo ?? item.statement_no,
    statementMonth: item.statementMonth ?? item.statement_month,
    businessTitle: item.businessTitle ?? item.business_title,
    bizType: item.bizType ?? item.biz_type,
    bizTypeLabel: item.bizTypeLabel ?? item.biz_type_label,
    partnerName: item.partnerName ?? item.partner_name ?? item.supplierName ?? item.supplier_name,
    ledgerCount: item.ledgerCount ?? item.ledger_count,
    amountWithoutTax: item.amountWithoutTax ?? item.amount_without_tax,
    taxAmount: item.taxAmount ?? item.tax_amount,
    amountWithTax: item.amountWithTax ?? item.amount_with_tax,
    adjustmentAmount: item.adjustmentAmount ?? item.adjustment_amount,
    roundingAmount: item.roundingAmount ?? item.rounding_amount,
    invoiceAmount: item.invoiceAmount ?? item.invoice_amount,
    occurredAt: item.occurredAt ?? item.occurred_at,
    taxRate: item.taxRate ?? item.tax_rate,
    status: item.status,
    statusLabel: item.statusLabel ?? item.status_label,
    archiveStatus: item.archiveStatus ?? item.archive_status,
    archivedAt: item.archivedAt ?? item.archived_at,
    createdAt: item.createdAt ?? item.created_at,
    updatedAt: item.updatedAt ?? item.updated_at,
    workflowNodes: item.workflowNodes ?? item.workflow_nodes ?? item.approvalSteps ?? item.approval_steps ?? item.approvalNodes ?? item.approval_nodes ?? item.flowNodes ?? item.flow_nodes
  }
}

function normalizeArchivedReconcileDetail(item = {}) {
  return {
    ...item,
    id: item.id ?? item.ID,
    ledgerId: item.ledgerId ?? item.ledger_id,
    ledgerNo: item.ledgerNo ?? item.ledger_no,
    sourceChainText: item.sourceChainText ?? item.source_chain_text,
    materialName: item.materialName ?? item.material_name,
    materialCode: item.materialCode ?? item.material_code,
    materialNo: item.materialNo ?? item.material_no,
    partName: item.partName ?? item.part_name,
    partNo: item.partNo ?? item.part_no,
    moldNo: item.moldNo ?? item.mold_no,
    assemblyNo: item.assemblyNo ?? item.assembly_no,
    purchaseRequestNo: item.purchaseRequestNo ?? item.purchase_request_no,
    businessAction: item.businessAction ?? item.business_action,
    businessActionLabel: item.businessActionLabel ?? item.business_action_label,
    purchaseType: item.purchaseType ?? item.purchase_type,
    purchaseTypeLabel: item.purchaseTypeLabel ?? item.purchase_type_label,
    quantity: item.quantity ?? item.qty,
    unit: item.unit,
    unitPrice: item.unitPrice ?? item.unit_price,
    amountWithTax: item.amountWithTax ?? item.amount_with_tax,
    purchaseOrderNo: item.purchaseOrderNo ?? item.purchase_order_no,
    deliveryNo: item.deliveryNo ?? item.delivery_no,
    inboundNo: item.inboundNo ?? item.inbound_no,
    inspectionNo: item.inspectionNo ?? item.inspection_no,
    returnNo: item.returnNo ?? item.return_no,
    outsourceOrderNo: item.outsourceOrderNo ?? item.outsource_order_no,
    operationName: item.operationName ?? item.operation_name ?? item.processName ?? item.process_name,
    currency: item.currency
  }
}

function reconcileDetailTitle(item = {}) {
  return firstText(item.ledgerNo, item.sourceChainText, item.purchaseOrderNo, item.deliveryNo, '未维护流水号')
}

function reconcileDetailSubtitle(item = {}) {
  const purchaseType = firstText(item.purchaseType, item.purchase_type).toLowerCase()
  const subject = purchaseType === 'material'
    ? `物料 ${firstText(item.materialName, item.material_name, item.materialCode, item.materialNo, '-')}`
    : `零件 ${[firstText(item.partNo), firstText(item.partName)].filter(Boolean).join(' / ') || '-'}`
  return [
    subject,
    firstText(item.businessActionLabel, item.businessAction),
    `数量 ${firstText(item.quantity, '0')}${item.unit || ''}`
  ].filter(Boolean).join(' · ')
}

function reconcileBizTypeLabel(value) {
  const labels = {
    material: '原材',
    hardware: '五金',
    part_outsource: '零件委外',
    process_outsource: '工序委外',
    outsource: '委外'
  }
  const values = Array.from(new Set(firstText(value).split(/[,，、|\/]+/).map((item) => item.trim()).filter(Boolean)))
  return values.length ? values.map((item) => labels[item] || item).join('、') : '-'
}

function reconcileDetailMoldAssembly(item = {}) {
  return [firstText(item.moldNo, item.mold_no), firstText(item.assemblyNo, item.assembly_no)].filter(Boolean).join(' / ') || '-'
}

function reconcileDetailAdjustmentRows(item = {}) {
  const ledgerId = firstText(item.ledgerId, item.ledger_id)
  return normalizeList(activeArchivedReconcileStatement.value.adjustmentBreakdown)
    .filter((row) => ledgerId && firstText(row.ledgerId, row.ledger_id) === ledgerId)
}

function reconcilePriceAdjustmentInfo(item = {}) {
  const rows = reconcileDetailAdjustmentRows(item)
  if (!rows.length) return null
  const firstWithOriginal = rows.find((row) => hasReconcileNumericValue(row.originalAmount ?? row.original_amount))
  const lastWithFinal = [...rows].reverse().find((row) => hasReconcileNumericValue(row.finalAmount ?? row.final_amount))
  const originalAmount = hasReconcileNumericValue(firstWithOriginal?.originalAmount ?? firstWithOriginal?.original_amount)
    ? Number(firstWithOriginal.originalAmount ?? firstWithOriginal.original_amount)
    : toNumber(item.amountWithTax ?? item.amount_with_tax)
  const adjustmentContribution = -rows.reduce((sum, row) => sum + toNumber(row.amount), 0)
  const finalAmount = hasReconcileNumericValue(lastWithFinal?.finalAmount ?? lastWithFinal?.final_amount)
    ? Number(lastWithFinal.finalAmount ?? lastWithFinal.final_amount)
    : originalAmount + adjustmentContribution
  const reason = rows
    .map((row) => firstText(row.reason, row.label))
    .filter(Boolean)
    .filter((value, index, values) => values.indexOf(value) === index)
    .join('；')
  return {
    originalAmount,
    finalAmount,
    changeAmount: finalAmount - originalAmount,
    reason
  }
}

function reconcileStatementSettlementAmount(statement = {}) {
  if (hasReconcileNumericValue(statement.invoiceAmount ?? statement.invoice_amount)) {
    return Number(statement.invoiceAmount ?? statement.invoice_amount)
  }
  const amountWithTax = toNumber(statement.amountWithTax ?? statement.amount_with_tax)
  const adjustmentAmount = toNumber(statement.adjustmentAmount ?? statement.adjustment_amount)
  const roundingAmount = Math.abs(toNumber(statement.roundingAmount ?? statement.rounding_amount))
  return amountWithTax - adjustmentAmount - roundingAmount
}

function reconcileDetailAdjustmentText(item = {}) {
  const dispute = reconcileLineDisputeFor(item)
  if (dispute) {
    const amount = reconcileLineDisputeAmountFor(item)
    return amount === undefined || amount === null ? '有异议' : `异议后 ¥${moneyText(amount)}`
  }
  const amount = reconcileDetailAdjustmentRows(item).reduce((sum, row) => sum + toNumber(row.amount), 0)
  if (!amount) return '扣款/调整 —'
  return amount > 0 ? `扣款/调整 -¥${moneyText(amount)}` : `扣款/调整 +¥${moneyText(Math.abs(amount))}`
}

function hasReconcileNumericValue(value) {
  return value !== undefined && value !== null && value !== '' && Number.isFinite(Number(value))
}

function signedReconcileMoney(value) {
  const amount = toNumber(value)
  if (!amount) return '¥0.00'
  return `${amount > 0 ? '+' : '-'}¥${moneyText(Math.abs(amount))}`
}

function reconcilePersistedLineDisputeFor(item = {}) {
  return reconcileDisputeLineComparison(activeReconcileDisputeContext.value, item)?.item || null
}

function reconcileLocalLineDisputeFor(item = {}) {
  const activeTaskKey = supplierReconcileTaskKey(activeReconcileTask.value)
  if (!activeTaskKey || reconcileLineDisputeTaskKey.value !== activeTaskKey) return null
  const detailId = firstText(item.id, item.detailId, item.detail_id)
  return reconcileLineDisputes.value.find((row) => firstText(row.detailId, row.detail_id) === detailId) || null
}

function reconcileLineDisputeFor(item = {}) {
  return reconcileLocalLineDisputeFor(item) || reconcilePersistedLineDisputeFor(item)
}

function reconcileLineDisputeIsDraft(item = {}) {
  return Boolean(reconcileLocalLineDisputeFor(item))
}

function reconcileLineDisputeHasAmount(item = {}) {
  const draft = reconcileLocalLineDisputeFor(item)
  if (draft) {
    return hasReconcileNumericValue(
      draft.requestedFinalAmount ?? draft.requested_final_amount ?? draft.requestedAdjustmentAmount ?? draft.requested_adjustment_amount
    )
  }
  return Boolean(reconcileDisputeLineComparison(activeReconcileDisputeContext.value, item)?.hasAmount)
}

function reconcileLineDisputeAmountFor(item = {}) {
  const draft = reconcileLocalLineDisputeFor(item)
  if (draft) {
    return draft.requestedFinalAmount ?? draft.requested_final_amount ?? draft.requestedAdjustmentAmount ?? draft.requested_adjustment_amount
  }
  return reconcileDisputeLineComparison(activeReconcileDisputeContext.value, item)?.proposedAmount
}

function reconcileLineDisputeBeforeAmountFor(item = {}) {
  const persisted = reconcileDisputeLineComparison(activeReconcileDisputeContext.value, item)
  if (reconcileLineDisputeIsDraft(item)) {
    return persisted?.effectiveAmount ?? item.amountWithTax ?? item.amount_with_tax
  }
  return persisted?.originalAmount ?? item.amountWithTax ?? item.amount_with_tax
}

function reconcileLineDisputeStatusLabel(item = {}) {
  if (reconcileLineDisputeIsDraft(item)) return '待提交异议'
  const comparison = reconcileDisputeLineComparison(activeReconcileDisputeContext.value, item)
  return comparison?.statusLabel || reconcileDisputeStatusLabel(reconcileLatestDispute.value || {})
}

function reconcileLineDisputeReasonFor(item = {}) {
  const draft = reconcileLocalLineDisputeFor(item)
  if (draft) return firstText(draft.reason)
  return firstText(reconcileDisputeLineComparison(activeReconcileDisputeContext.value, item)?.reason)
}

function reconcileLineDisputeCountForTask(task = {}) {
  const taskKey = supplierReconcileTaskKey(task)
  return taskKey && taskKey === reconcileLineDisputeTaskKey.value ? reconcileLineDisputes.value.length : 0
}

function hasUnsubmittedSupplierWholeDispute(task = {}) {
  const taskKey = supplierReconcileTaskKey(task)
  if (!taskKey || taskKey !== reconcileLineDisputeTaskKey.value) return false
  return Boolean(trimText(supplierReconcileDisputeAmount.value) || trimText(supplierReconcileDisputeReason.value))
}

function supplierWholeDraftComparison(task = {}) {
  return reconcileWholeDraftComparison(
    supplierReconcileTaskStatement(task),
    supplierReconcileDisputeAmount.value
  )
}

function reconcileChainSubject(item = {}) {
  return firstText(item.materialName, item.material_name, item.partName, item.part_name, '-')
}

const archivedReconcileWorkflowNodes = computed(() => {
  const source = activeArchivedReconcileStatement.value.workflowNodes
  const nodes = Array.isArray(source) ? source : []
  if (nodes.length) {
    return nodes.map((node, index) => normalizeArchivedReconcileWorkflowNode(node, index))
  }
  const statement = activeArchivedReconcileStatement.value
  const actorName = firstText(statement.archivedByName, statement.archived_by_name, statement.externalConfirmedByName, statement.external_confirmed_by_name, archivedReconcilePartner(statement))
  return [
    {
      key: 'archived',
      title: firstText(statement.statusLabel, statement.archiveStatus === 'archived' ? '外部已确认' : '已完成'),
      status: firstText(statement.archiveStatusLabel, statement.archive_status_label, '已完成'),
      time: archivedReconcileTime(statement),
      actors: actorName ? [{ key: 'archived-actor', name: actorName, comment: firstText(statement.archiveReason, statement.archive_reason, '已确认') }] : []
    }
  ]
})

function normalizeArchivedReconcileWorkflowNode(node = {}, index = 0) {
  const actors = normalizeArchivedReconcileActors(node, index)
  return {
    key: node.key || node.id || node.stepCode || node.step_code || index,
    title: firstText(node.title, node.name, node.nodeName, node.node_name, node.stepName, node.step_name, node.action, '流程节点'),
    status: firstText(node.statusLabel, node.status_label, node.status, '已通过'),
    time: formatDateTimeText(firstText(node.time, node.operatedAt, node.operated_at, node.completedAt, node.completed_at, node.createdAt, node.created_at, node.updatedAt, node.updated_at)),
    actors
  }
}

function normalizeArchivedReconcileActors(node = {}, nodeIndex = 0) {
  const list = [
    node.actors,
    node.actorList,
    node.actor_list,
    node.participants,
    node.approvers,
    node.users,
    node.children,
    node.items,
    node.records,
    node.tasks
  ].find(Array.isArray) || []
  const actors = list
    .map((item, index) => normalizeArchivedReconcileActor(item, `${nodeIndex}-${index}`))
    .filter((item) => item.name || item.comment)
  const single = normalizeArchivedReconcileActor(node, `${nodeIndex}-self`)
  if (!actors.length && (single.name || single.comment)) return [single]
  return actors
}

function normalizeArchivedReconcileActor(item = {}, key = '') {
  const name = firstText(
    item.operatorName,
    item.operator_name,
    item.approverName,
    item.approver_name,
    item.assigneeName,
    item.assignee_name,
    item.userName,
    item.user_name,
    item.name,
    item.nickName,
    item.nick_name
  )
  return {
    key: firstText(item.key, item.id, item.userId, item.user_id, item.operatorId, item.operator_id, key),
    name,
    comment: firstText(item.comment, item.remark, item.message, item.statusLabel, item.status_label, item.actionLabel, item.action_label, item.status, '已通过')
  }
}

function changeArchivedReconcileMonth(event = {}) {
  const index = Number(event.detail?.value || 0)
  archivedReconcileMonthFilter.value = index > 0 ? archivedReconcileMonthOptions.value[index] : ''
  archivedReconcileCollapsed.value = false
}

async function loadArchivedReconcileDetail(item = {}, options = {}) {
  const statement = normalizeArchivedReconcileStatement(item)
  activeArchivedReconcileStatement.value = statement
  activeArchivedReconcileRows.value = []
  if (!statement.id) return
  const externalMode = Boolean(options.externalMode)
  activeReconcileExternalMode.value = externalMode
  if (externalMode) activeReconcileLoading.value = true
  else archivedReconcileDetailLoading.value = true
  try {
    const res = await supplierResidentAiConversationApi.getReconcileStatement(statement.id)
    if (!success(res)) throw new Error(res?.message || '加载对账单详情失败')
    const payload = res?.data || res || {}
    const nextStatement = normalizeArchivedReconcileStatement(payload.statement || payload.data?.statement || statement)
    const approvalSteps = payload.approvalSteps || payload.approval_steps || payload.data?.approvalSteps || payload.data?.approval_steps
    const rows = normalizeList(payload.details || payload.rows || payload.data?.details || payload.data?.rows || [])
    activeArchivedReconcileStatement.value = {
      ...statement,
      ...nextStatement,
      workflowNodes: Array.isArray(approvalSteps) && approvalSteps.length ? approvalSteps : nextStatement.workflowNodes,
      exceptions: normalizeList(payload.exceptions || payload.exceptionGroups || payload.exception_groups),
      adjustmentBreakdown: normalizeList(payload.adjustmentBreakdown || payload.adjustment_breakdown),
      disputes: normalizeList(payload.disputes)
    }
    activeArchivedReconcileRows.value = rows.map(normalizeArchivedReconcileDetail)
  } catch (error) {
    activeArchivedReconcileStatement.value = statement
    activeArchivedReconcileRows.value = []
    console.warn('[supplier-ai] load archived reconcile detail ignored:', error?.message || error)
  } finally {
    if (externalMode) activeReconcileLoading.value = false
    else archivedReconcileDetailLoading.value = false
  }
}

async function previewArchivedReconcile(item = {}) {
  activeReconcileTask.value = {}
  activeReconcileExternalMode.value = false
  reconcilePreviewPopup.value?.open?.('bottom')
  await loadArchivedReconcileDetail(item)
}

function closeReconcilePreview() {
  reconcilePreviewPopup.value?.close?.()
  activeReconcileExternalMode.value = false
  activeReconcileTask.value = {}
}

async function downloadArchivedReconcile(item = {}) {
  const statement = normalizeArchivedReconcileStatement(item)
  if (!statement.id) {
    uni.showToast({ title: '当前对账单缺少正式单据 ID，无法下载', icon: 'none' })
    return
  }
  if (reconcileDownloadBusy.value) return
  reconcileDownloadBusy.value = true
  try {
    const result = await supplierResidentAiConversationApi.downloadReconcileStatement(statement.id)
    if (!result?.tempFilePath) throw new Error('ERP 未返回可打开的对账单文件')
    if (typeof uni.openDocument !== 'function') throw new Error('当前环境不支持打开 Excel 文件')
    await new Promise((resolve, reject) => {
      uni.openDocument({
        filePath: result.tempFilePath,
        fileType: 'xlsx',
        showMenu: true,
        success: resolve,
        fail: (error) => reject(new Error(error?.errMsg || '打开对账单失败'))
      })
    })
  } catch (error) {
    uni.showToast({ title: error?.message || '下载对账单失败', icon: 'none' })
  } finally {
    reconcileDownloadBusy.value = false
  }
}

async function previewSupplierReconcile(task = {}) {
  const statement = supplierReconcileTaskStatement(task)
  const statementId = supplierReconcileStatementId(task)
  if (!statementId) {
    uni.showToast({ title: '缺少对账单标识', icon: 'none' })
    return
  }
  const nextTaskKey = supplierReconcileTaskKey(task)
  if (reconcileLineDisputeTaskKey.value && reconcileLineDisputeTaskKey.value !== nextTaskKey) {
    reconcileLineDisputes.value = []
  }
  reconcileLineDisputeTaskKey.value = nextTaskKey
  activeReconcileTask.value = task
  activeReconcileExternalMode.value = true
  reconcilePreviewPopup.value?.open?.('bottom')
  await loadArchivedReconcileDetail({ ...statement, id: statementId }, { externalMode: true })
}

async function confirmSupplierReconcile(task = {}) {
  if (!supplierReconcileTaskIsActionable(task)) {
    uni.showToast({ title: '采购方正在处理异议，当前仅可预览进度', icon: 'none' })
    return
  }
  if (reconcileLineDisputeCountForTask(task)) {
    uni.showToast({ title: '已有明细异议，请提交或移除后再确认', icon: 'none' })
    return
  }
  if (hasUnsubmittedSupplierWholeDispute(task)) {
    uni.showToast({ title: '已填写整单异议，请点击“提出异议”提交后再确认', icon: 'none' })
    return
  }
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: '确认对账',
      content: `确认对账单 ${supplierReconcileTitle(task).replace('供应商确认：', '')} 无异议？确认后将自动归档。`,
      confirmText: '确认对账',
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false)
    })
  })
  if (!confirmed) return
  await submitSupplierReconcileAction(task, 'confirm', {
    reason: '',
    detailIds: [],
    detailItems: [],
    requestedFinalAmount: null,
    attachments: undefined
  })
}

function openSupplierReconcileDispute(task = {}) {
  if (!supplierReconcileTaskIsActionable(task)) {
    uni.showToast({ title: '采购方正在处理异议，当前仅可预览进度', icon: 'none' })
    return
  }
  const nextTaskKey = supplierReconcileTaskKey(task)
  if (reconcileLineDisputeTaskKey.value && reconcileLineDisputeTaskKey.value !== nextTaskKey) {
    reconcileLineDisputes.value = []
  }
  reconcileLineDisputeTaskKey.value = nextTaskKey
  activeReconcileTask.value = task
  supplierReconcileDisputeTaskKey.value = supplierReconcileTaskKey(task)
  supplierReconcileDisputeReason.value = ''
  supplierReconcileDisputeAmount.value = ''
}

function cancelSupplierReconcileDispute() {
  supplierReconcileDisputeTaskKey.value = ''
  supplierReconcileDisputeReason.value = ''
  supplierReconcileDisputeAmount.value = ''
}

async function submitSupplierReconcileDispute(task = {}) {
  if (!supplierReconcileTaskIsActionable(task)) {
    uni.showToast({ title: '采购方正在处理异议，当前仅可预览进度', icon: 'none' })
    return
  }
  const reason = trimText(supplierReconcileDisputeReason.value)
  const hasLineReason = reconcileLineDisputes.value.some((item) => trimText(item.reason))
  if (!reason && !hasLineReason) {
    uni.showToast({ title: '请填写整单异议原因，或在单据链中加入单条异议', icon: 'none' })
    return
  }
  const amountText = trimText(supplierReconcileDisputeAmount.value)
  let formalPayload
  try {
    formalPayload = reconcileExternalDisputePayload(
      reason,
      amountText,
      reconcileLineDisputes.value
    )
  } catch (error) {
    uni.showToast({ title: error?.message || '异议内容格式不正确', icon: 'none' })
    return
  }
  await submitSupplierReconcileAction(task, 'dispute', formalPayload)
}

async function submitSupplierReconcileAction(task = {}, action, payload) {
  const statementId = supplierReconcileStatementId(task)
  if (!statementId || supplierReconcileTaskSubmitting(task)) return
  setSupplierReconcileTaskSubmitting(task, true)
  try {
    const continuationRes = await supplierResidentAiConversationApi.getReconcileContinuation(
      statementId,
      supplierReconcileTaskId(task) || undefined
    )
    if (!success(continuationRes)) throw new Error(continuationRes?.message || '读取对账续办状态失败')
    const continuation = getObject(continuationRes.data?.data || continuationRes.data)
    const businessRevision = Number(continuation.businessRevision ?? continuation.business_revision)
    if (!Number.isInteger(businessRevision) || businessRevision <= 0) {
      throw new Error('当前对账单缺少有效业务版本，请刷新后重试')
    }
    const finalPayload = {
      ...payload,
      businessRevision
    }
    let disputeFingerprint = ''
    if (action === 'dispute') {
      disputeFingerprint = reconcileExternalDisputeFingerprint(payload)
      const idempotencyKey = reconcileDisputeIdempotencyKeys.get(disputeFingerprint)
        || createReconcileDisputeIdempotencyKey('supplier-reconcile-dispute')
      reconcileDisputeIdempotencyKeys.set(disputeFingerprint, idempotencyKey)
      finalPayload.idempotencyKey = idempotencyKey
    }
    const res = await supplierResidentAiConversationApi.submitReconcileExternalAction(
      statementId,
      action,
      finalPayload
    )
    if (!success(res)) throw new Error(res?.message || (action === 'confirm' ? '确认对账失败' : '提交异议失败'))
    if (disputeFingerprint) reconcileDisputeIdempotencyKeys.delete(disputeFingerprint)
    uni.showToast({ title: action === 'confirm' ? '对账已确认' : '异议已提交', icon: 'success' })
    reconcileLineDisputes.value = []
    reconcileLineDisputeTaskKey.value = ''
    cancelSupplierReconcileDispute()
    closeReconcilePreview()
    await Promise.all([loadRoleQueue(), loadArchivedReconcileRows()])
  } catch (error) {
    uni.showToast({ title: error?.message || '提交失败', icon: 'none' })
  } finally {
    setSupplierReconcileTaskSubmitting(task)
  }
}

async function openReconcileDocumentChain(detail = {}) {
  const statementId = firstText(activeArchivedReconcileStatement.value.id, activeArchivedReconcileStatement.value.statementId)
  const detailId = firstText(detail.id, detail.detailId, detail.detail_id)
  if (!statementId || !detailId) {
    uni.showToast({ title: '缺少明细标识', icon: 'none' })
    return
  }
  activeReconcileChainDetail.value = detail
  activeReconcileChainNodes.value = []
  reconcileDocumentChainPopup.value?.open?.('bottom')
  reconcileChainLoading.value = true
  try {
    const res = await supplierResidentAiConversationApi.getReconcileDocumentChain(statementId, detailId)
    if (!success(res)) throw new Error(res?.message || '加载单据链失败')
    const payload = res?.data || {}
    const authoritativeDetail = normalizeArchivedReconcileDetail(payload.detail || {})
    activeReconcileChainDetail.value = { ...detail, ...authoritativeDetail }
    const rawNodes = normalizeList(payload.nodes || payload.chain?.nodes || payload.items || payload)
    activeReconcileChainNodes.value = buildReconcileDocumentChain(activeReconcileChainDetail.value, rawNodes)
    loadReconcileLineDisputeDraft(activeReconcileChainDetail.value)
  } catch (error) {
    uni.showToast({ title: error?.message || '加载单据链失败', icon: 'none' })
  } finally {
    reconcileChainLoading.value = false
  }
}

function closeReconcileDocumentChain() {
  reconcileDocumentChainPopup.value?.close?.()
}

function reconcileChainNodeKey(node = {}, index = 0) {
  return firstText(node.key, node.id, node.nodeId, node.node_id, node.documentNo, node.document_no, `${index}`)
}

function reconcileChainNodeTitle(node = {}) {
  return firstText(node.title, node.name, node.label, node.documentTypeLabel, node.document_type_label, node.documentType, node.document_type, node.typeLabel, node.type_label, '业务单据')
}

function reconcileChainNodeNo(node = {}) {
  return firstText(node.value, node.documentNo, node.document_no, node.bizNo, node.biz_no, node.no, node.code, '-')
}

function reconcileChainNodeStatus(node = {}) {
  return firstText(node.statusLabel, node.status_label, node.status, '已关联')
}

function reconcileChainNodeTime(node = {}) {
  return `${firstText(node.timeLabel, '时间')} · ${formatReconcileChainTime(node.occurredAt || node.occurred_at)}`
}

function formatReconcileChainTime(value) {
  const text = firstText(value)
  if (!text) return '时间未记录'
  const normalized = text.replace('T', ' ').replace(/Z$/, '')
  return normalized.length >= 16 ? normalized.slice(0, 16) : normalized
}

function buildReconcileDocumentChain(detail = {}, rawNodes = []) {
  return buildWebReconcileDocumentChain(
    detail,
    rawNodes,
    reconcileDocumentChainExceptions(activeArchivedReconcileStatement.value, detail)
  )
}

function loadReconcileLineDisputeDraft(detail = {}) {
  const draft = reconcileLocalLineDisputeFor(detail)
  const requestedFinalAmount = draft?.requestedFinalAmount ?? draft?.requested_final_amount ?? draft?.requestedAdjustmentAmount ?? draft?.requested_adjustment_amount
  reconcileLineDisputeAmount.value = requestedFinalAmount === undefined || requestedFinalAmount === null
    ? ''
    : String(requestedFinalAmount)
  reconcileLineDisputeReason.value = firstText(draft?.reason)
  reconcileLineDisputeAttachments.value = normalizeList(draft?.attachments)
}

function saveReconcileLineDispute() {
  const detailId = Number(firstText(activeReconcileChainDetail.value.id, activeReconcileChainDetail.value.detailId, activeReconcileChainDetail.value.detail_id))
  if (!Number.isFinite(detailId) || detailId <= 0) {
    uni.showToast({ title: '当前明细缺少业务明细编号', icon: 'none' })
    return
  }
  const amountText = trimText(reconcileLineDisputeAmount.value)
  const amount = amountText ? Number(amountText) : undefined
  if (amountText && !Number.isFinite(amount)) {
    uni.showToast({ title: '异议后的最终金额格式不正确', icon: 'none' })
    return
  }
  const reason = trimText(reconcileLineDisputeReason.value)
  if (!reason) {
    uni.showToast({ title: '请填写单条异议说明', icon: 'none' })
    return
  }
  reconcileLineDisputes.value = [
    ...reconcileLineDisputes.value.filter((item) => Number(item.detailId) !== detailId),
    {
      detailId,
      requestedFinalAmount: amount,
      reason,
      attachments: reconcileLineDisputeAttachments.value.slice()
    }
  ]
  reconcileLineDisputeTaskKey.value = supplierReconcileTaskKey(activeReconcileTask.value)
  supplierReconcileDisputeTaskKey.value = supplierReconcileTaskKey(activeReconcileTask.value)
  closeReconcileDocumentChain()
  uni.showToast({ title: '已暂存本条异议，请点击“提交异议”同步网页端', icon: 'none', duration: 2600 })
}

function removeReconcileLineDispute() {
  const detailId = Number(firstText(activeReconcileChainDetail.value.id, activeReconcileChainDetail.value.detailId, activeReconcileChainDetail.value.detail_id))
  reconcileLineDisputes.value = reconcileLineDisputes.value.filter((item) => Number(item.detailId) !== detailId)
  loadReconcileLineDisputeDraft(activeReconcileChainDetail.value)
}

function removeReconcileLineAttachment(index) {
  reconcileLineDisputeAttachments.value = reconcileLineDisputeAttachments.value.filter((_, itemIndex) => itemIndex !== index)
}

async function chooseReconcileLineAttachments() {
  const remaining = 5 - reconcileLineDisputeAttachments.value.length
  if (remaining <= 0) {
    uni.showToast({ title: '每次异议最多上传 5 个附件', icon: 'none' })
    return
  }
  if (typeof uni.chooseFile !== 'function') {
    uni.showToast({ title: '当前环境不支持附件选择', icon: 'none' })
    return
  }
  const selected = await new Promise((resolve) => {
    uni.chooseFile({
      count: remaining,
      extension: ['png', 'jpg', 'jpeg', 'gif', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'txt', 'zip'],
      success: (result) => resolve(normalizeList(result.tempFiles)),
      fail: () => resolve([])
    })
  })
  if (!selected.length) return
  reconcileAttachmentUploading.value = true
  try {
    for (const file of selected) {
      const size = toNumber(file.size)
      if (size > 5 * 1024 * 1024) throw new Error(`附件 ${firstText(file.name, '文件')} 超过 5MB`)
      const filePath = firstText(file.path, file.tempFilePath)
      const name = firstText(file.name, filePath.split('/').pop(), '附件')
      const res = await supplierResidentAiConversationApi.uploadReconcileAttachment(filePath, name)
      if (!success(res)) throw new Error(res?.message || '附件上传失败')
      reconcileLineDisputeAttachments.value.push({
        name,
        url: res.data.url,
        contentType: firstText(file.type),
        size
      })
    }
  } catch (error) {
    uni.showToast({ title: error?.message || '附件上传失败', icon: 'none' })
  } finally {
    reconcileAttachmentUploading.value = false
  }
}

function normalizeSessionState(payload = {}) {
  const data = payload.data || payload
  return data.state || data.data?.state || data
}

function sessionIdFrom(payload = {}) {
  const data = payload.data || payload
  const state = normalizeSessionState(payload)
  return firstText(
    data.session_id,
    data.sessionId,
    data.id,
    data.session?.session_id,
    data.session?.sessionId,
    data.session?.id,
    state.session_id,
    state.sessionId,
    state.id,
    state.session?.session_id,
    state.session?.sessionId,
    state.session?.id
  )
}

function normalizeMessage(message = {}) {
  const role = firstText(message.role, message.senderRole, message.sender_role, message.type, 'assistant')
  return {
    ...message,
    role,
    content: firstText(message.content, message.text, message.message, message.body),
    createdAt: firstText(message.createdAt, message.created_at, message.timestamp, message.time),
    widgets: collectWidgets(message),
    uiActions: getArray(message.uiActions || message.ui_actions)
  }
}

function collectWidgets(message = {}) {
  const widgets = [
    ...getArray(message.widgets),
    ...getArray(message.uiWidgets),
    ...getArray(message.ui_widgets),
    ...getArray(message.cards),
    ...getArray(message.artifacts)
  ]
  const interaction = getObject(message.interaction)
  if (Object.keys(interaction).length) widgets.push(interaction)
  return widgets.map((widget, index) => ({ id: widget.id || `widget-${index}`, ...widget }))
}

function messageHasDisplayContent(message) {
  return Boolean(trimText(message.content) || getArray(message.widgets).length || getArray(message.uiActions).length)
}

function isUserMessage(message) {
  const role = trimText(message.role).toLowerCase()
  return role === 'user' || role === 'human' || role === 'supplier'
}

function messageKey(message, index) {
  return message.id || message.messageId || `${message.role}-${message.createdAt || index}`
}

function messageWidgetsToRender(message) {
  return getArray(message.widgets)
}

function widgetTitle(widget) {
  return firstText(widget.title, widget.name, widget.label, widget.type, '供应商信息')
}

function widgetSubtitle(widget) {
  return firstText(widget.subtitle, widget.description, widget.summary, widget.fileName, widget.file_name)
}

function widgetMessage(widget) {
  return firstText(widget.message, widget.content, widget.text)
}

function widgetStats(widget) {
  const stats = getArray(widget.stats || widget.metrics || widget.summaryItems || widget.summary_items)
  if (stats.length) return stats
  const count = widget.total ?? widget.count ?? widget.pendingCount ?? widget.pending_count
  return count == null ? [] : [{ label: '记录', value: count }]
}

function widgetStatLabel(stat) {
  return firstText(stat.label, stat.name, stat.key, '-')
}

function widgetStatValue(stat) {
  return firstText(stat.value, stat.count, stat.total, '0')
}

function widgetSections(widget) {
  const sections = getArray(widget.sections || widget.tables || widget.groups)
  if (sections.length) return sections
  const rows = getArray(widget.rows || widget.items || widget.data)
  return rows.length ? [{ title: '明细', rows }] : []
}

function widgetSectionTitle(section) {
  return firstText(section.title, section.name, section.label, '明细')
}

function widgetSectionMeta(section) {
  return firstText(section.meta, section.summary, section.countLabel)
}

function widgetRows(section) {
  return getArray(section.rows || section.items || section.data)
}

function widgetColumns(section) {
  const columns = getArray(section.columns).map((column) => ({
    key: column.key || column.dataIndex || column.prop || column.name,
    label: column.label || column.title || column.name || column.key
  })).filter((column) => column.key)
  if (columns.length) return columns.slice(0, 5)
  const firstRow = widgetRows(section)[0] || {}
  return Object.keys(firstRow).slice(0, 5).map((key) => ({ key, label: fieldLabel(key) }))
}

function fieldLabel(key) {
  const map = {
    orderNo: '订单号',
    order_no: '订单号',
    moldNo: '模号',
    mold_no: '模号',
    materialName: '物料',
    material_name: '物料',
    quantity: '数量',
    status: '状态',
    supplierName: '供应商',
    supplier_name: '供应商'
  }
  return map[key] || key
}

function widgetTableStyle(section) {
  const count = Math.max(widgetColumns(section).length, 1)
  return `width:${Math.max(620, count * 150)}rpx`
}

function widgetRowStyle(section) {
  const count = Math.max(widgetColumns(section).length, 1)
  return `grid-template-columns:repeat(${count}, minmax(120rpx, 1fr))`
}

function widgetEmptyText(section) {
  return firstText(section.emptyText, section.empty_text, '暂无明细')
}

function cellText(value) {
  if (value == null || value === '') return '-'
  if (typeof value === 'object') return firstText(value.label, value.name, value.value, JSON.stringify(value))
  return String(value)
}

function taskKey(task) {
  return firstText(task.id, task.taskId, task.task_id, task.key, task.title, JSON.stringify(task))
}

function taskStageText(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  return firstText(
    task.statusLabel,
    task.status_label,
    task.stageLabel,
    task.stage_label,
    payload.statusLabel,
    payload.status_label,
    erpItem.statusLabel,
    erpItem.status_label,
    '待处理'
  )
}

function taskTypeText(task) {
  const payload = taskPayload(task)
  if (payload.requiresPrice === true) return '报价'
  const type = firstText(task.taskType, task.task_type, task.sourceBizType, task.source_biz_type)
  if (type.includes('quote')) return '报价'
  if (type.includes('delivery')) return '发货'
  if (type.includes('supplier')) return '接单'
  return '供应商'
}

function taskRequiresPrice(task) {
  const payload = taskPayload(task)
  if (typeof payload.requiresPrice === 'boolean') return payload.requiresPrice
  const type = firstText(task.taskType, task.task_type, task.sourceBizType, task.source_biz_type).toLowerCase()
  if (type.includes('quote')) return true
  const status = firstText(task.status, payload.status, task.stage, payload.stage).toLowerCase()
  return status.includes('quote')
}

function taskRequiresShipment(task) {
  const type = taskTypeRawText(task)
  return type.includes('delivery') || type.includes('shipment') || isSupplierReplacementTask(task)
}

function taskTypeRawText(task) {
  const payload = taskPayload(task)
  return firstText(task.taskType, task.task_type, task.sourceBizType, task.source_biz_type, payload.taskType, payload.task_type).toLowerCase()
}

function taskStatusText(task) {
  const payload = taskPayload(task)
  return firstText(task.status, task.statusText, task.status_text, task.stage, payload.status, payload.statusText, payload.status_text, payload.stage).toLowerCase()
}

function isSupplierAcceptanceTask(task) {
  if (taskRequiresPrice(task)) return false
  const type = taskTypeRawText(task)
  const status = taskStatusText(task)
  if (type.includes('delivery') || type.includes('shipment') || status.includes('delivery') || status.includes('shipment')) return false
  if (type.includes('order') || type.includes('supplier')) return true
  return ['pending_acceptance', 'accept_pending', 'pending_supplier_acceptance', 'awaiting_supplier_acceptance'].includes(status)
}

function isSupplierProcessingTask(task) {
  const status = taskStatusText(task)
  return ['processing', 'in_progress', 'handling'].some((item) => status.includes(item)) || status.includes('处理中')
}

function isSupplierExternalWaitingTask(task) {
  const status = taskStatusText(task)
  return ['external_waiting', 'waiting_external', 'external'].some((item) => status.includes(item)) || status.includes('外部等待')
}

function isSupplierSupplyTask(task = {}) {
  const payload = taskPayload(task)
  const type = firstText(
    task.task_type,
    task.taskType,
    task.kind,
    payload.notificationType,
    payload.notification_type,
    payload.todoType,
    payload.todo_type
  ).toLowerCase()
  return type === 'outsource_material_supply_task'
}

function supplierSupplyPayload(task = {}) {
  const payload = taskPayload(task)
  const nested = getObject(payload.outsource)
  return Object.keys(nested).length ? { ...payload, ...nested } : payload
}

function supplierSupplyDetails(task = {}) {
  const payload = supplierSupplyPayload(task)
  return [
    getArray(payload.lines),
    getArray(payload.details),
    getArray(payload.detailList),
    getArray(payload.detail_list),
    getArray(payload.items)
  ].find((rows) => rows.length) || []
}

function supplierSupplyTitle(task = {}) {
  const payload = supplierSupplyPayload(task)
  return firstText(task.title, `委外原料待发货：${firstText(payload.orderNo, payload.order_no, '-')}`)
}

function supplierSupplySummary(task = {}) {
  const payload = supplierSupplyPayload(task)
  return firstText(task.subtitle, task.summary, payload.summary, payload.lineText, payload.line_text, '需向加工方发出原料。')
}

function supplierSupplyOrderNo(task = {}) {
  const payload = supplierSupplyPayload(task)
  return firstText(payload.orderNo, payload.order_no, task.source_biz_id, task.sourceBizId, '-')
}

function supplierSupplyProcessorName(task = {}) {
  const payload = supplierSupplyPayload(task)
  return firstText(payload.processorName, payload.processor_name, '-')
}

function supplierSupplySourceLabel(task = {}) {
  const payload = supplierSupplyPayload(task)
  return firstText(payload.sourceLabel, payload.source_label, '供应商委外直发')
}

function supplierSupplyAddress(task = {}) {
  const payload = supplierSupplyPayload(task)
  return firstText(payload.processorAddress, payload.processor_address, payload.deliveryAddress, payload.delivery_address, '-')
}

function supplierSupplyQuantity(task = {}) {
  const payload = supplierSupplyPayload(task)
  const rows = supplierSupplyDetails(task)
  const total = firstText(payload.qty, payload.quantity, payload.totalQty, payload.total_qty)
  if (total) return total
  const summed = rows.reduce((sum, row) => sum + toNumber(row.qty ?? row.quantity), 0)
  return summed ? displayQuantity(summed) : '-'
}

function supplierSupplyPartNo(row = {}) {
  return firstText(row.partNo, row.part_no, row.materialNo, row.material_no, '-')
}

function supplierSupplyPartName(row = {}) {
  return firstText(row.partName, row.part_name, row.materialName, row.material_name, '-')
}

function supplierSupplyLineQuantity(row = {}) {
  return firstText(row.qty, row.quantity, row.quantityLabel, row.quantity_label, '-')
}

function supplierSupplyTaskIds(task = {}) {
  const payload = supplierSupplyPayload(task)
  const raw = getArray(payload.taskIds).length
    ? getArray(payload.taskIds)
    : getArray(payload.supplyTaskIds).length
      ? getArray(payload.supplyTaskIds)
      : getArray(payload.task_ids).length
        ? getArray(payload.task_ids)
        : getArray(payload.supply_task_ids)
  const values = raw.length
    ? raw
    : [firstText(payload.taskId, payload.task_id, payload.supplyTaskId, payload.supply_task_id, task.source_biz_id, task.sourceBizId)]
  return values.map((value) => Number(value)).filter((value) => Number.isFinite(value) && value > 0)
}

function hydrateSupplierSupplyForms(tasks = []) {
  const next = { ...supplierSupplyForms.value }
  tasks.filter(isSupplierSupplyTask).forEach((task) => {
    const key = taskKey(task)
    if (next[key]) return
    const payload = supplierSupplyPayload(task)
    next[key] = {
      logisticsCompany: firstText(payload.logisticsCompany, payload.logistics_company),
      trackingNo: firstText(payload.trackingNo, payload.tracking_no),
      remark: firstText(payload.remark, payload.note)
    }
  })
  supplierSupplyForms.value = next
}

async function submitSupplierSupplyTask(task = {}) {
  const key = taskKey(task)
  if (!key || supplierSupplySubmittingKey.value) return
  const taskIds = supplierSupplyTaskIds(task)
  if (!taskIds.length) {
    uni.showToast({ title: '缺少发货任务ID，无法提交 ERP', icon: 'none' })
    return
  }
  const form = supplierSupplyForms.value[key] || {}
  supplierSupplySubmittingKey.value = key
  try {
    const response = await supplierResidentAiConversationApi.confirmOutsourceMaterialShipment({
      taskIds,
      logisticsCompany: trimText(form.logisticsCompany) || null,
      trackingNo: trimText(form.trackingNo) || null,
      remark: trimText(form.remark) || null
    })
    if (!success(response)) {
      uni.showToast({ title: response?.message || '委外原料发货确认失败', icon: 'none' })
      return
    }
    uni.showToast({
      title: firstText(response?.data?.msg, response?.data?.message, response?.message, '委外原料发货已提交 ERP'),
      icon: 'success'
    })
    await loadRoleQueue()
  } finally {
    supplierSupplySubmittingKey.value = ''
  }
}

function taskQuoteDispatchId(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  return firstText(
    task.dispatchId,
    task.dispatch_id,
    task.erpDispatchId,
    task.erp_dispatch_id,
    task.quoteTaskId,
    task.quote_task_id,
    payload.dispatchId,
    payload.dispatch_id,
    payload.erpDispatchId,
    payload.erp_dispatch_id,
    payload.quoteTaskId,
    payload.quote_task_id,
    erpItem.dispatchId,
    erpItem.dispatch_id,
    erpItem.erpDispatchId,
    erpItem.erp_dispatch_id
  )
}

function positiveQuoteNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : 0
}

function sanitizeQuotePriceInput(value) {
  const rawText = String(value ?? '')
  const exponentIndex = rawText.search(/[eE+-]/)
  const decimalText = (exponentIndex >= 0 ? rawText.slice(0, exponentIndex) : rawText)
    .replace(/[^\d.]/g, '')
  const dotIndex = decimalText.indexOf('.')
  const integerText = (dotIndex >= 0 ? decimalText.slice(0, dotIndex) : decimalText)
    .replace(/^0+(?=\d)/, '')
    .slice(0, 12)
  if (dotIndex < 0) return integerText
  const fractionText = decimalText.slice(dotIndex + 1).replace(/\./g, '').slice(0, 6)
  return `${integerText || '0'}.${fractionText}`
}

function normalizeStoredQuotePrice(value) {
  const text = trimText(value)
  if (!text) return ''
  const number = Number(text)
  if (!Number.isFinite(number) || number <= 0) return ''
  return number.toFixed(6).replace(/\.?0+$/, '')
}

function onQuoteUnitPriceInput(event, index) {
  const value = sanitizeQuotePriceInput(event?.detail?.value ?? event?.target?.value)
  const line = quoteLineRows.value[index]
  if (line) line.unitPriceText = value
  return value
}

function quoteMoney(value) {
  return `¥${positiveQuoteNumber(value).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`
}

function quoteLineAmount(line = {}) {
  return Number((positiveQuoteNumber(line.unitPriceText) * positiveQuoteNumber(line.quantity || 1)).toFixed(2))
}

function quoteLineForDetail(lines = [], detail = {}, index = 0) {
  const requestDetailId = detail.requestDetailId ?? detail.request_detail_id
  return lines.find((line = {}) => {
    const lineDetailId = line.requestDetailId ?? line.request_detail_id
    const lineIndex = line.detailIndex ?? line.detail_index
    return (
      (requestDetailId != null && String(lineDetailId) === String(requestDetailId))
      || Number(lineIndex) === index + 1
      || Number(lineIndex) === index
    )
  }) || {}
}

function buildQuoteLineRows(task = {}) {
  const payload = getObject(task.payload)
  const details = Array.isArray(task.details) && task.details.length
    ? task.details
    : (Array.isArray(payload.details) ? payload.details : [])
  const editableQuote = getObject(task.pendingQuote || task.pending_quote || task.reply)
  const existingLines = Array.isArray(editableQuote.linePrices)
    ? editableQuote.linePrices
    : (Array.isArray(editableQuote.line_prices) ? editableQuote.line_prices : [])
  return details.map((detail = {}, index) => {
    const existing = quoteLineForDetail(existingLines, detail, index)
    return {
      requestDetailId: detail.requestDetailId ?? detail.request_detail_id,
      materialNo: firstText(detail.materialNo, detail.material_no, detail.partNo, detail.part_no),
      materialName: firstText(detail.materialName, detail.material_name, detail.partName, detail.part_name),
      specification: firstText(detail.specification, detail.spec),
      quantity: positiveQuoteNumber(detail.quantity ?? detail.groupQuantity ?? detail.group_quantity ?? detail.qty) || 1,
      unitPriceText: normalizeStoredQuotePrice(firstText(
        existing.quotedPrice,
        existing.quoted_price,
        existing.unitPrice,
        existing.unit_price
      ))
    }
  })
}

function prepareSupplierQuote(task) {
  activeQuoteTask.value = task
  const editableQuote = getObject(task.pendingQuote || task.pending_quote || task.reply)
  quoteLineRows.value = buildQuoteLineRows(task)
  quoteDeliveryDate.value = formatDateOnly(firstText(
    editableQuote.deliveryDate,
    editableQuote.delivery_date,
    task.requiredDeliveryDate,
    task.required_delivery_date
  ))
  quoteRemark.value = firstText(editableQuote.remark)
}

async function openSupplierQuoteTask(task) {
  if (quoteLoading.value || quoteSubmitting.value) return
  const dispatchId = taskQuoteDispatchId(task)
  const groupNo = taskOrderNumber(task)
  activeQuoteTodo.value = task
  activeQuoteTask.value = {}
  quoteLineRows.value = []
  quoteLoading.value = true
  await nextTick()
  quotePopup.value?.open?.()
  try {
    const response = await supplierQuoteApi.listAllTasks({ status: 'quote_pending' })
    if (Number(response?.code) !== API_CODE_SUCCESS) {
      uni.showToast({ title: response?.message || '加载报价单失败', icon: 'none' })
      closeSupplierQuote()
      return
    }
    const rows = response?.rows || response?.data?.rows || []
    const target = rows.find((item) => groupNo !== '-' && firstText(
      item.sourceNo,
      item.source_no,
      getObject(item.payload).groupNo,
      getObject(item.payload).group_no
    ) === groupNo) || rows.find((item) => dispatchId && String(item.id) === String(dispatchId))
    if (!target) {
      uni.showToast({ title: 'ERP 中未找到对应的待报价任务', icon: 'none' })
      closeSupplierQuote()
      return
    }
    prepareSupplierQuote(target)
  } finally {
    quoteLoading.value = false
  }
}

function closeSupplierQuote() {
  if (quoteSubmitting.value) return
  quotePopup.value?.close?.()
}

async function downloadActiveQuoteDetail() {
  const taskId = activeQuoteTask.value?.id
  if (!taskId || quoteDownloading.value) return
  quoteDownloading.value = true
  try {
    const file = await supplierQuoteApi.downloadTaskDetail(taskId)
    openExportedSupplierOrderFile(file, { orderNo: quoteTaskSourceNo.value || `报价任务${taskId}` })
  } catch (error) {
    uni.showToast({ title: error?.message || '下载报价明细失败', icon: 'none' })
  } finally {
    quoteDownloading.value = false
  }
}

function onQuoteDeliveryDateChange(event) {
  quoteDeliveryDate.value = event?.detail?.value || ''
}

async function submitSupplierQuote() {
  if (!activeQuoteTask.value?.id || quoteSubmitting.value) return
  if (!quoteLineRows.value.length) {
    uni.showToast({ title: '报价任务缺少物料明细', icon: 'none' })
    return
  }
  if (!quoteDeliveryDate.value) {
    uni.showToast({ title: '请选择承诺交付日期', icon: 'none' })
    return
  }
  if (quoteLineRows.value.some((line) => positiveQuoteNumber(line.unitPriceText) <= 0)) {
    uni.showToast({ title: '请填写所有物料的含税单价', icon: 'none' })
    return
  }
  if (quoteTotalAmount.value <= 0) {
    uni.showToast({ title: '请填写有效报价', icon: 'none' })
    return
  }

  quoteSubmitting.value = true
  try {
    const linePrices = quoteLineRows.value.map((line, index) => ({
      requestDetailId: line.requestDetailId,
      detailIndex: index + 1,
      materialNo: line.materialNo,
      materialName: line.materialName,
      specification: line.specification,
      quantity: line.quantity,
      quotedPrice: positiveQuoteNumber(line.unitPriceText)
    }))
    const response = await supplierQuoteApi.submitTask(activeQuoteTask.value.id, {
      linePrices,
      deliveryDate: `${quoteDeliveryDate.value}T00:00:00`,
      taxIncluded: true,
      taxRate: 13,
      remark: trimText(quoteRemark.value),
      attachments: []
    })
    if (Number(response?.code) !== API_CODE_SUCCESS) {
      uni.showToast({ title: response?.message || '提交报价失败', icon: 'none' })
      return
    }
    const completedTaskId = String(activeQuoteTask.value.id)
    const completedSourceNo = quoteTaskSourceNo.value
    quotePopup.value?.close?.()
    roleQueueItems.value = roleQueueItems.value.filter((item) => (
      String(taskQuoteDispatchId(item)) !== completedTaskId
      && taskOrderNumber(item) !== completedSourceNo
    ))
    uni.showToast({ title: response?.message || '报价已提交', icon: 'success' })
    await loadRoleQueue()
  } finally {
    quoteSubmitting.value = false
  }
}

function taskCompactStatus(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  if (isSupplierReplacementTask(task)) return '待退货补发'
  const explicitLabel = firstText(
    task.processingStatusLabel,
    task.processing_status_label,
    task.statusLabel,
    task.status_label,
    payload.processingStatusLabel,
    payload.processing_status_label,
    payload.statusLabel,
    payload.status_label,
    erpItem.processingStatusLabel,
    erpItem.processing_status_label,
    erpItem.statusLabel,
    erpItem.status_label
  )
  if (explicitLabel) return explicitLabel
  if (taskRequiresPrice(task)) return '待报价'
  const type = firstText(task.taskType, task.task_type, task.sourceBizType, task.source_biz_type).toLowerCase()
  const status = firstText(task.status, payload.status, erpItem.status).toLowerCase()
  if (['accepted', 'order_accepted'].includes(status)) return '已接单'
  if (['shipped', 'delivered'].includes(status)) return '已发货'
  if (['completed', 'closed'].includes(status)) return '已完成'
  if (['rejected', 'order_rejected', 'supplier_rejected'].includes(status)) return '已拒单'
  if (type.includes('delivery') || type.includes('shipment') || type.includes('material_supply')) return '待发货'
  return '待接单'
}

function taskOrderNumber(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const nestedOrder = getObject(payload.order)
  const nestedPayload = getObject(nestedOrder.payload)
  const direct = firstText(
    task.orderNo,
    task.order_no,
    task.purchaseOrderNo,
    task.purchase_order_no,
    payload.orderNo,
    payload.order_no,
    erpItem.orderNo,
    erpItem.order_no,
    nestedOrder.orderNo,
    nestedOrder.order_no,
    nestedPayload.orderNo,
    nestedPayload.order_no
  )
  if (direct && !isInternalTaskReference(direct)) return direct
  const title = firstText(task.title, '供应商待办')
  const prefix = ['接单：', '接单:', '报价：', '报价:', '发货：', '发货:'].find((item) => title.startsWith(item))
  const titleOrderNumber = prefix ? title.slice(prefix.length).trim() : title
  return isInternalTaskReference(titleOrderNumber) ? '-' : titleOrderNumber
}

function isInternalTaskReference(value) {
  return /^(?:erp-order-supplier|dispatch|supplier-supply):/i.test(firstText(value))
}

function taskDetailRows(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const nestedOrder = getObject(payload.order)
  const nestedPayload = getObject(nestedOrder.payload)
  const candidates = [
    task.details,
    task.detailList,
    task.detail_list,
    task.lines,
    payload.details,
    payload.detailList,
    payload.detail_list,
    payload.groupDetails,
    payload.lines,
    erpItem.details,
    erpItem.detailList,
    erpItem.detail_list,
    erpItem.lines,
    nestedOrder.details,
    nestedOrder.detailList,
    nestedOrder.detail_list,
    nestedPayload.details,
    nestedPayload.detailList,
    nestedPayload.detail_list,
    nestedPayload.lines
  ]
  return candidates.find(Array.isArray) || []
}

function taskMoldNumber(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const nestedOrder = getObject(payload.order)
  const nestedPayload = getObject(nestedOrder.payload)
  const direct = firstText(
    task.moldNo,
    task.mold_no,
    task.modelNo,
    task.model_no,
    payload.moldNo,
    payload.mold_no,
    payload.modelNo,
    payload.model_no,
    erpItem.moldNo,
    erpItem.mold_no,
    erpItem.modelNo,
    erpItem.model_no,
    nestedOrder.moldNo,
    nestedOrder.mold_no,
    nestedPayload.moldNo,
    nestedPayload.mold_no
  )
  if (direct) return direct
  const moldNumbers = [...new Set(taskDetailRows(task)
    .map((detail) => firstText(detail.moldNo, detail.mold_no, detail.modelNo, detail.model_no))
    .filter(Boolean))]
  return moldNumbers.join('、') || '-'
}

function taskMaterialCount(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const nestedOrder = getObject(payload.order)
  const nestedPayload = getObject(nestedOrder.payload)
  const details = taskDetailRows(task)
  if (details.length) return `${details.length} 项`
  const countText = firstText(
    task.materialCount,
    task.material_count,
    task.itemCount,
    task.item_count,
    task.detailCount,
    task.detail_count,
    payload.materialCount,
    payload.material_count,
    payload.itemCount,
    payload.item_count,
    payload.detailCount,
    payload.detail_count,
    erpItem.materialCount,
    erpItem.material_count,
    erpItem.itemCount,
    erpItem.item_count,
    erpItem.detailCount,
    erpItem.detail_count,
    nestedOrder.materialCount,
    nestedOrder.material_count,
    nestedOrder.itemCount,
    nestedOrder.item_count,
    nestedOrder.detailCount,
    nestedOrder.detail_count,
    nestedPayload.materialCount,
    nestedPayload.material_count,
    nestedPayload.itemCount,
    nestedPayload.item_count,
    nestedPayload.detailCount,
    nestedPayload.detail_count
  )
  if (!countText) return '-'
  const count = Number(countText)
  return `${Number.isFinite(count) ? count : countText} 项`
}

function taskCompactSummary(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const nestedOrder = getObject(payload.order)
  const nestedPayload = getObject(nestedOrder.payload)
  const requiredDate = formatDateOnly(firstText(
    task.requiredDeliveryDate,
    task.required_delivery_date,
    task.expectedDate,
    task.expected_date,
    payload.requiredDeliveryDate,
    payload.required_delivery_date,
    payload.expectedDate,
    payload.expected_date,
    payload.deliveryDate,
    payload.delivery_date,
    erpItem.requiredDeliveryDate,
    erpItem.required_delivery_date,
    erpItem.expectedDate,
    erpItem.expected_date,
    erpItem.deliveryDate,
    erpItem.delivery_date,
    nestedOrder.expectedDate,
    nestedOrder.expected_date,
    nestedPayload.expectedDate,
    nestedPayload.expected_date,
    nestedPayload.deliveryDate,
    nestedPayload.delivery_date
  ))
  const detailCandidates = [
    payload.details,
    payload.detailList,
    payload.detail_list,
    payload.groupDetails,
    erpItem.details,
    erpItem.detailList,
    nestedOrder.details,
    nestedOrder.detailList,
    nestedPayload.details,
    nestedPayload.detailList
  ]
  const detailRows = detailCandidates.find(Array.isArray)
  const detailCountText = firstText(task.detailCount, task.detail_count, payload.detailCount, payload.detail_count)
  const detailCountValue = detailCountText ? Number(detailCountText) : Number.NaN
  const detailCount = detailRows ? detailRows.length : Number.isFinite(detailCountValue) ? detailCountValue : null
  const parts = []
  if (requiredDate) parts.push(`要求交期 ${requiredDate}`)
  if (detailCount !== null) parts.push(`${detailCount} 条明细`)
  return parts.join(' · ') || '点击查看订单详情'
}

function taskPublishedTime(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const value = firstText(
    task.publishedAt,
    task.published_at,
    task.createdAt,
    task.created_at,
    payload.publishedAt,
    payload.published_at,
    payload.createdAt,
    payload.created_at,
    erpItem.publishedAt,
    erpItem.published_at,
    erpItem.createdAt,
    erpItem.created_at
  )
  return formatDateTimeText(value)
}

function taskReceiveSite(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  return firstText(
    task.receiveSiteName,
    task.receive_site_name,
    task.receivingSiteName,
    task.receiving_site_name,
    payload.receiveSiteName,
    payload.receive_site_name,
    payload.receivingSiteName,
    payload.receiving_site_name,
    erpItem.receiveSiteName,
    erpItem.receive_site_name,
    erpItem.receivingSiteName,
    erpItem.receiving_site_name,
    '公司仓库收货'
  )
}

function taskSupplierName(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  return firstText(
    task.supplierName,
    task.supplier_name,
    task.companyName,
    task.company_name,
    payload.supplierName,
    payload.supplier_name,
    payload.companyName,
    payload.company_name,
    erpItem.supplierName,
    erpItem.supplier_name,
    erpItem.companyName,
    erpItem.company_name,
    '供应商'
  )
}

function taskDetailCount(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const nestedOrder = getObject(payload.order)
  const nestedPayload = getObject(nestedOrder.payload)
  const detailCandidates = [
    payload.details,
    payload.detailList,
    payload.detail_list,
    erpItem.details,
    erpItem.detailList,
    nestedOrder.details,
    nestedOrder.detailList,
    nestedPayload.details,
    nestedPayload.detailList
  ]
  const rows = detailCandidates.find(Array.isArray)
  if (rows) return rows.length
  const count = firstText(task.detailCount, task.detail_count, payload.detailCount, payload.detail_count, erpItem.detailCount, erpItem.detail_count)
  const parsed = Number(count)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
}

function formatDateTimeText(value) {
  const text = trimText(value)
  if (!text) return '-'
  const matched = text.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})/)
  if (matched) return `${matched[1]}/${matched[2]}/${matched[3]} ${matched[4]}:${matched[5]}`
  return formatDateOnly(text) || text
}

function formatDateOnly(value) {
  const text = trimText(value)
  if (!text) return ''
  const matched = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (matched) return `${matched[1]}-${matched[2]}-${matched[3]}`
  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return text
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function taskTitle(task) {
  return firstText(task.title, task.orderNo, task.order_no, task.moldNo, task.mold_no, '供应商待办')
}

function taskPayload(task) {
  return task?.payload && typeof task.payload === 'object' ? task.payload : {}
}

function taskErpItem(task) {
  const payload = taskPayload(task)
  return payload.erpExecutionItem && typeof payload.erpExecutionItem === 'object' ? payload.erpExecutionItem : {}
}

function supplierTodoOrderToTask(order = {}) {
  const payload = getObject(order.payload)
  const view = normalizeSupplierOrderView(order)
  const details = supplierOrderDetails(order)
  const status = firstText(order.status, payload.status).toLowerCase()
  const requiresPrice = payload.requiresPrice === true || status.includes('quote')
  const targetId = supplierOrderId(order)
  const number = orderNo(order)
  const detailCount = firstText(
    order.detailCount,
    order.detail_count,
    order.itemCount,
    order.item_count,
    payload.detailCount,
    payload.detail_count,
    payload.itemCount,
    payload.item_count
  )
  return {
    ...order,
    id: targetId,
    sourceBizId: targetId,
    taskType: requiresPrice ? 'supplier_quote' : 'supplier_order',
    title: `${requiresPrice ? '报价' : '接单'}：${number}`,
    updatedAt: firstText(order.updatedAt, order.updated_at, order.publishedAt, order.published_at),
    payload: {
      ...payload,
      orderNo: number,
      requiredDeliveryDate: view.requiredDeliveryDate,
      details,
      detailCount: details.length ? details.length : detailCount,
      requiresPrice
    }
  }
}

function supplierErpOrderToTask(order = {}) {
  const todoTask = supplierTodoOrderToTask(order)
  if (isSupplierTodoOrder(order) || taskRequiresPrice(todoTask)) return todoTask
  const targetId = supplierOrderId(order)
  const payload = getObject(todoTask.payload)
  const replacementRecords = supplierOrderActiveReplacementRecords(order)
  if (replacementRecords.length) {
    return {
      ...todoTask,
      id: targetId,
      sourceBizId: targetId,
      taskType: 'supplier_replacement_delivery',
      title: `补发：${orderNo(order)}`,
      payload: {
        ...payload,
        hasPendingReplacementShipment: true,
        replacementRecords,
        replacementDetailCount: supplierReplacementDetailCount(replacementRecords),
        requiresPrice: false
      }
    }
  }
  return {
    ...todoTask,
    id: targetId,
    sourceBizId: targetId,
    taskType: 'supplier_delivery',
    title: `发货：${orderNo(order)}`,
    payload: {
      ...payload,
      requiresPrice: false
    }
  }
}

function supplierOrderNeedsTodo(row = {}) {
  if (isSupplierTodoOrder(row)) return false
  if (supplierOrderActiveReplacementRecords(row).length) return true
  return supplierOrderCanRegisterShipment(row)
}

function supplierOrderDocumentChains(order = {}) {
  const payload = getObject(order.payload)
  const nestedOrder = getObject(order.order)
  const nestedPayload = getObject(nestedOrder.payload)
  return [payload.documentChain, nestedPayload.documentChain, order.documentChain]
    .map(getObject)
    .filter((chain) => Object.keys(chain).length)
}

function supplierOrderActiveReplacementRecords(order = {}) {
  return supplierOrderDocumentChains(order)
    .flatMap((chain) => getArray(chain.deliveryExceptions))
    .filter((record) => {
      const type = firstText(record.exceptionType, record.exception_type, record.type).toLowerCase()
      const status = firstText(record.status, record.processStatus, record.process_status).toLowerCase()
      const replacementDeliveryId = firstText(record.replacementDeliveryId, record.replacement_delivery_id)
      if (replacementDeliveryId) return false
      if (type === 'post_inbound_return') {
        return status === 'created' || (status === 'return_pending' && Boolean(record.replacementRequired ?? record.replacement_required))
      }
      return type === 'arrival_rejected' && !['replacement_shipped', 'closed'].includes(status)
    })
}

function supplierReplacementDetailCount(records = []) {
  const detailIds = new Set(records
    .map((record) => firstText(record.purchaseOrderDetailId, record.purchase_order_detail_id, record.orderDetailId, record.order_detail_id, record.deliveryDetailId, record.delivery_detail_id))
    .filter(Boolean))
  return detailIds.size || records.length
}

function supplierReplacementReturnNos(task = {}) {
  const returnNos = supplierOrderDocumentChains(task).flatMap((chain) => [
    ...getArray(chain.nodes).filter((node) => firstText(node.type).toLowerCase() === 'supplier_return').map((node) => firstText(node.no)),
    ...getArray(chain.ledgers).map((ledger) => firstText(ledger.returnNo, ledger.return_no)),
    ...getArray(chain.deliveryExceptions).map((record) => firstText(record.returnNo, record.return_no))
  ]).filter(Boolean)
  return [...new Set(returnNos)]
}

function isSupplierReplacementTask(task = {}) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const type = taskTypeRawText(task)
  return type.includes('replacement')
    || payload.hasPendingReplacementShipment === true
    || erpItem.hasPendingReplacementShipment === true
    || supplierOrderActiveReplacementRecords(task).length > 0
}

function isSupplierTodoOrder(order = {}) {
  const payload = getObject(order.payload)
  const confirmStatus = order.supplierConfirmStatus ?? order.supplier_confirm_status
  if (confirmStatus !== undefined && confirmStatus !== null && confirmStatus !== '') {
    return Number(confirmStatus) === 0
  }
  const status = firstText(order.status, payload.status).toLowerCase()
  return [
    'quote_pending',
    'pending_acceptance',
    'accept_pending',
    'pending_supplier_acceptance',
    'awaiting_supplier_acceptance'
  ].includes(status)
}

function matchesPendingErpQuoteTask(task, quoteRows = []) {
  if (!taskRequiresPrice(task)) return true
  const dispatchId = taskQuoteDispatchId(task)
  const groupNo = taskOrderNumber(task)
  return quoteRows.some((row = {}) => (
    (dispatchId && String(row.id) === String(dispatchId))
    || (groupNo !== '-' && firstText(
      row.sourceNo,
      row.source_no,
      getObject(row.payload).groupNo,
      getObject(row.payload).group_no
    ) === groupNo)
  ))
}

function taskMeta(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  return [
    {
      label: '订单',
      value: firstText(
        task.orderNo,
        task.order_no,
        task.purchaseOrderNo,
        task.purchase_order_no,
        payload.orderNo,
        payload.order_no,
        erpItem.orderNo,
        erpItem.order_no,
        '-'
      )
    },
    {
      label: '模号',
      value: firstText(
        task.moldNo,
        task.mold_no,
        task.modelNo,
        task.model_no,
        payload.moldNo,
        payload.mold_no,
        erpItem.moldNo,
        erpItem.mold_no,
        '-'
      )
    },
    { label: '说明', value: firstText(task.subtitle, task.hint, task.statusLabel, payload.statusLabel, erpItem.statusLabel, '-') }
  ]
}

function orderKey(order) {
  return firstText(order.id, order.orderSupplierId, order.order_supplier_id, order.orderNo, order.order_no, JSON.stringify(order))
}

function supplierOrderId(order) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  return firstText(
    order.orderSupplierId,
    order.order_supplier_id,
    order.supplierOrderId,
    order.supplier_order_id,
    payload.orderSupplierId,
    payload.order_supplier_id,
    payload.supplierOrderId,
    payload.supplier_order_id,
    nestedPayload.orderSupplierId,
    nestedPayload.order_supplier_id,
    nestedPayload.supplierOrderId,
    nestedPayload.supplier_order_id,
    order.id
  )
}

const SUPPLIER_ORDER_ERP_ID_KEYS = [
  'purchaseOrderId',
  'purchase_order_id',
  'purchaseOrderErpId',
  'purchase_order_erp_id',
  'erpPurchaseOrderId',
  'erp_purchase_order_id',
  'erpOrderId',
  'erp_order_id',
  'orderId',
  'order_id',
  'sourceOrderId',
  'source_order_id',
  'bizOrderId',
  'biz_order_id',
  'poId',
  'po_id'
]

function normalizeSupplierOrderErpId(value) {
  const text = firstText(value)
  if (!text) return ''
  if (/^\d+$/.test(text)) return text
  const matched = text.match(/(?:erp-order-supplier|purchase-order|purchase_order|order):(\d+)/)
  return matched?.[1] || ''
}

function findSupplierOrderErpId(source, depth = 0, seen = new Set()) {
  if (!source || depth > 5) return ''
  if (Array.isArray(source)) {
    for (const item of source) {
      const found = findSupplierOrderErpId(item, depth + 1, seen)
      if (found) return found
    }
    return ''
  }
  if (typeof source !== 'object') return ''
  if (seen.has(source)) return ''
  seen.add(source)
  for (const key of SUPPLIER_ORDER_ERP_ID_KEYS) {
    const found = normalizeSupplierOrderErpId(source[key])
    if (found) return found
  }
  for (const value of Object.values(source)) {
    const found = findSupplierOrderErpId(value, depth + 1, seen)
    if (found) return found
  }
  return ''
}

function supplierOrderErpId(order = {}) {
  const payload = getObject(order.payload)
  const nestedOrder = getObject(order.order)
  const nestedPayload = getObject(nestedOrder.payload)
  const erpItem = supplierOrderErpItem(order)
  const candidates = [
    order.purchaseOrderId,
    order.purchase_order_id,
    order.erpOrderId,
    order.erp_order_id,
    payload.purchaseOrderId,
    payload.purchase_order_id,
    payload.orderId,
    payload.order_id,
    payload.erpOrderId,
    payload.erp_order_id,
    nestedOrder.purchaseOrderId,
    nestedOrder.purchase_order_id,
    nestedPayload.purchaseOrderId,
    nestedPayload.purchase_order_id,
    nestedPayload.orderId,
    nestedPayload.order_id,
    erpItem.purchaseOrderId,
    erpItem.purchase_order_id,
    erpItem.orderId,
    erpItem.order_id,
    findSupplierOrderErpId(order),
    normalizeSupplierOrderErpId(nestedOrder.id),
    normalizeSupplierOrderErpId(order.id)
  ]
  for (const candidate of candidates) {
    const value = normalizeSupplierOrderErpId(candidate)
    if (value) return value
  }
  return ''
}

function taskSupplierOrderId(task) {
  const payload = taskPayload(task)
  return firstText(
    task.orderSupplierId,
    task.order_supplier_id,
    task.sourceBizId,
    task.source_biz_id,
    payload.orderSupplierId,
    payload.order_supplier_id,
    payload.supplierOrderId,
    payload.supplier_order_id,
    task.id
  )
}

function taskErpOrderId(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const value = firstText(
    task.erpOrderId,
    task.erp_order_id,
    payload.orderId,
    payload.order_id,
    payload.erpOrderId,
    payload.erp_order_id,
    payload.purchaseOrderErpId,
    payload.purchase_order_erp_id,
    erpItem.orderId,
    erpItem.order_id,
    task.id
  )
  if (/^\d+$/.test(value)) return value
  const matched = value.match(/(?:erp-order-supplier|purchase-order|purchase_order|order):(\d+)/)
  return matched?.[1] || ''
}

function supplierOrderFromTask(task = {}, fallbackId = '') {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const details = getArray(
    payload.details ||
    payload.detailList ||
    payload.detail_list ||
    erpItem.details ||
    erpItem.detailList ||
    erpItem.detail_list
  )
  return {
    ...erpItem,
    ...payload,
    ...task,
    id: fallbackId || taskErpOrderId(task),
    orderNo: taskOrderNumber(task),
    purchaseOrderNo: taskOrderNumber(task),
    requiredDeliveryDate: firstText(payload.requiredDeliveryDate, payload.required_delivery_date, erpItem.requiredDeliveryDate, erpItem.required_delivery_date),
    details,
    detailList: details
  }
}

function orderNo(order) {
  const nestedOrder = getObject(order.order)
  const payload = getObject(order.payload)
  const nestedPayload = getObject(nestedOrder.payload)
  const erpItem = supplierOrderErpItem(order)
  const value = firstText(
    order.orderNo,
    order.order_no,
    order.purchaseOrderNo,
    order.purchase_order_no,
    nestedOrder.orderNo,
    nestedOrder.order_no,
    payload.orderNo,
    payload.order_no,
    payload.purchaseOrderNo,
    payload.purchase_order_no,
    nestedPayload.orderNo,
    nestedPayload.order_no,
    erpItem.orderNo,
    erpItem.order_no,
  )
  if (value) return value
  const id = firstText(order.id)
  return id && !id.includes(':') ? id : '-'
}

function supplierOrderPayload(order = {}) {
  return getObject(order.payload)
}

function supplierOrderNestedPayload(order = {}) {
  return getObject(getObject(order.order).payload)
}

function supplierOrderErpItem(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  return getObject(
    payload.erpExecutionItem ||
    payload.erp_execution_item ||
    nestedPayload.erpExecutionItem ||
    nestedPayload.erp_execution_item
  )
}

function supplierOrderSupplierName(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedOrder = getObject(order.order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
  return firstText(
    order.supplierName,
    order.supplier_name,
    order.partnerName,
    order.partner_name,
    order.companyName,
    order.company_name,
    payload.supplierName,
    payload.supplier_name,
    payload.partnerName,
    payload.partner_name,
    nestedOrder.supplierName,
    nestedOrder.supplier_name,
    nestedPayload.supplierName,
    nestedPayload.supplier_name,
    erpItem.supplierName,
    erpItem.supplier_name,
    erpItem.partnerName,
    erpItem.partner_name
  )
}

function supplierOrderGroupTitle(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
  const firstDetail = supplierOrderDetails(order)[0] || {}
  return firstText(
    order.moldNo,
    order.mold_no,
    order.modelNo,
    order.model_no,
    payload.moldNo,
    payload.mold_no,
    payload.moldCode,
    payload.mold_code,
    nestedPayload.moldNo,
    nestedPayload.mold_no,
    erpItem.moldNo,
    erpItem.mold_no,
    erpItem.modelNo,
    erpItem.model_no,
    firstDetail.moldNo,
    firstDetail.mold_no,
    firstDetail.modelNo,
    firstDetail.model_no,
    '未标明模号'
  )
}

function supplierOrderReceiveSite(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedOrder = getObject(order.order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
  const mode = firstText(
    order.receiveMode,
    order.receive_mode,
    payload.receiveMode,
    payload.receive_mode,
    nestedOrder.receiveMode,
    nestedOrder.receive_mode,
    nestedPayload.receiveMode,
    nestedPayload.receive_mode,
    erpItem.receiveMode,
    erpItem.receive_mode
  ).toLowerCase()
  if (['direct_to_outsource', 'direct_to_processor', 'outsource_direct', 'processor_direct'].includes(mode)) return '直送加工商'
  if (['supplier_delivery', 'supplierdelivery'].includes(mode)) return '供应商送货'
  if (['factory_pickup', 'factorypickup'].includes(mode)) return '工厂自提'
  if (['company_warehouse', 'companywarehouse'].includes(mode)) return '公司仓库收货'
  const explicit = firstText(
    order.receiveSiteName,
    order.receive_site_name,
    order.receiveModeLabel,
    order.receive_mode_label,
    payload.receiveSiteName,
    payload.receive_site_name,
    payload.receiveModeLabel,
    payload.receive_mode_label,
    nestedPayload.receiveSiteName,
    nestedPayload.receive_site_name,
    erpItem.receiveSiteName,
    erpItem.receive_site_name,
    erpItem.receiveModeLabel,
    erpItem.receive_mode_label
  )
  if (explicit) return explicit
  return '公司仓库收货'
}

function supplierOrderPublishedTime(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedOrder = getObject(order.order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
  const time = firstText(
    order.publishedAt,
    order.published_at,
    order.createdAt,
    order.created_at,
    payload.publishedAt,
    payload.published_at,
    payload.createdAt,
    payload.created_at,
    nestedOrder.publishedAt,
    nestedOrder.published_at,
    nestedOrder.createdAt,
    nestedOrder.created_at,
    nestedPayload.publishedAt,
    nestedPayload.published_at,
    erpItem.publishedAt,
    erpItem.published_at,
    erpItem.createdAt,
    erpItem.created_at
  )
  return time ? `发布时间 ${formatDateTimeText(time)}` : ''
}

function supplierOrderActions(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  return [
    ...getArray(order.actions),
    ...getArray(payload.actions),
    ...getArray(nestedPayload.actions)
  ].map((item) => String(item || '').toLowerCase())
}

function orderGroupRunningText(group = {}) {
  return `${getArray(group.orders).length} 单进行中`
}

function orderMeta(order) {
  return [
    supplierOrderPublishedTime(order),
    supplierOrderReceiveSite(order),
    `${detailCount(order)} 条明细`,
    supplierOrderSupplierName(order)
  ].filter(Boolean).join(' · ')
}

function orderMatchesQuery(order, query) {
  if (!query) return true
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
  return [
    orderNo(order),
    supplierOrderGroupTitle(order),
    firstText(order.projectNo, order.project_no, order.projectCode, order.project_code),
    firstText(payload.projectNo, payload.project_no, nestedPayload.projectNo, nestedPayload.project_no, erpItem.projectNo, erpItem.project_no),
    supplierOrderSupplierName(order)
  ].some((value) => String(value || '').toLowerCase().includes(query))
}

function orderMatchesShipmentStatus(order, statusValue) {
  const status = supplierOrderShipmentStatus(order)
  if (statusValue === 'not_shipped') return status !== 'shipped'
  if (statusValue === 'shipped') return status === 'shipped'
  return true
}

function procurementStatusRows(result = {}) {
  return getArray(result.orders).map(procurementStatusRow)
}

function procurementStatusRow(order = {}, index = 0) {
  const orderNoValue = firstText(order.orderNo, order.order_no, order.outsourceOrderNo, order.outsource_order_no, order.sourceNo, order.source_no)
  const projectNo = firstText(order.projectNo, order.project_no, order.moldProjectNo, order.mold_project_no)
  const moldNo = firstText(order.moldNo, order.mold_no, order.moldNos, order.mold_nos)
  const partNo = firstText(order.partNo, order.part_no, order.partNos, order.part_nos)
  const partName = firstText(order.partName, order.part_name, order.materialName, order.material_name, order.processName, order.operationName)
  const shipment = procurementShipmentState(order)
  const typeLabel = firstText(order.dataSourceLabel, order.data_source_label, order.outsourceScopeLabel, order.outsource_scope_label, '采购订单')
  const secondaryText = [
    moldNo ? `模号 ${moldNo}` : '',
    partNo ? `零件 ${partNo}` : '',
    partName && partName !== partNo ? partName : '',
    projectNo ? `项目 ${projectNo}` : ''
  ].filter(Boolean).join(' / ')
  const partnerName = firstText(order.partnerName, order.partner_name, order.supplierName, order.supplier_name)
  const expectedDate = firstText(order.expectedDate, order.expected_date, order.planDeliveryDate, order.plan_delivery_date, order.requiredShipDate, order.required_ship_date)
  const actionText = [
    partnerName ? `对象：${partnerName}` : '',
    expectedDate ? `交期：${expectedDate}` : ''
  ].filter(Boolean).join('；')
  return {
    key: `${orderNoValue || projectNo || moldNo || 'row'}-${index}`,
    title: orderNoValue || projectNo || moldNo || '未命名单据',
    typeLabel,
    shipment: shipment.kind,
    shipmentLabel: shipment.label,
    statusLabel: procurementBusinessStatus(firstText(order.statusLabel, order.status_label, order.statusText, order.status_text, order.status)) || '状态未识别',
    secondaryText,
    actionText
  }
}

function procurementShipmentState(order = {}) {
  const deliveryStatus = firstText(order.deliveryStatus, order.delivery_status)
  const normalized = deliveryStatus.toLowerCase()
  if (['shipped', 'delivered', 'shipping'].includes(normalized) || ['已发货', '已发货完成'].includes(deliveryStatus)) {
    return { kind: 'shipped', label: '已发货' }
  }
  if (['partial', 'partial_delivery'].includes(normalized) || deliveryStatus === '部分发货') {
    return { kind: 'shipped', label: '部分发货' }
  }
  if (['not_shipped', 'unshipped'].includes(normalized) || deliveryStatus === '未发货') {
    return { kind: 'not_shipped', label: '未发货' }
  }
  const deliveredQuantity = toNumber(order.deliveredQuantity ?? order.delivered_quantity ?? order.supplierDeliveryQuantity)
  if (deliveredQuantity > 0) return { kind: 'shipped', label: '已发货' }
  return { kind: 'not_shipped', label: '未发货' }
}

function procurementBusinessStatus(value) {
  const text = trimText(value)
  const map = {
    done: '已完成',
    current: '进行中',
    pending: '待处理',
    completed: '已完成',
    closed: '已关闭',
    created: '已创建',
    running: '进行中',
    finished: '已完成',
    accepted: '已接单',
    delivered: '已发货',
    inbound: '已入库',
    ordered: '已下单',
    confirmed: '已确认'
  }
  return map[text.toLowerCase()] || text
}

function orderStatusMeta(order) {
  const moldNo = firstText(order.moldNo, order.mold_no, order.modelNo, order.model_no)
  const projectNo = firstText(order.projectNo, order.project_no, order.projectCode, order.project_code)
  const target = firstText(order.supplierName, order.supplier_name, order.partnerName, order.partner_name, order.companyName, order.company_name)
  const deliveryDate = firstText(order.deliveryDate, order.delivery_date, order.requiredDeliveryDate, order.required_delivery_date, order.expectedDeliveryDate, order.expected_delivery_date)
  return [
    [moldNo ? `模号 ${moldNo}` : '', projectNo ? `项目 ${projectNo}` : ''].filter(Boolean).join(' / '),
    [target ? `对象：${target}` : '', deliveryDate ? `交期：${deliveryDate}` : ''].filter(Boolean).join('；')
  ].filter(Boolean).join('\n')
}

function detailCount(order) {
  const payload = supplierOrderPayload(order)
  const nestedOrder = getObject(order.order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
  const rows = supplierOrderDetails(order)
  if (rows.length) return rows.length
  return Number(firstText(
    order.detailCount,
    order.detail_count,
    order.itemCount,
    order.item_count,
    payload.detailCount,
    payload.detail_count,
    payload.itemCount,
    payload.item_count,
    nestedOrder.detailCount,
    nestedOrder.detail_count,
    nestedPayload.detailCount,
    nestedPayload.detail_count,
    erpItem.detailCount,
    erpItem.detail_count
  ) || 0)
}

function supplierOrderStatusText(order) {
  const payload = supplierOrderPayload(order)
  const nestedOrder = getObject(order.order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
  const fulfillmentStatus = supplierOrderFulfillmentStatusText(order)
  if (fulfillmentStatus) return fulfillmentStatus
  const status = firstText(
    order.statusLabel,
    order.status_label,
    payload.statusLabel,
    payload.status_label,
    nestedPayload.statusLabel,
    nestedPayload.status_label,
    order.status,
    payload.status,
    nestedPayload.status,
    erpItem.status,
    order.confirmStatus,
    order.confirm_status
  )
  const map = {
    '0': '待接单',
    '1': '跟单中',
    '2': '部分收货',
    '3': '已完成',
    '4': '已取消',
    pending: '待处理',
    pending_quote: '待报价',
    quote_pending: '待报价',
    pending_acceptance: '待接单',
    accept_pending: '待接单',
    awaiting_supplier_acceptance: '待接单',
    pending_supplier_acceptance: '待接单',
    accepted: '跟单中',
    partial_accepted: '跟单中',
    followup_active: '跟单中',
    in_progress: '跟单中',
    exception_reported: '异常已上报',
    quoted: '已报价待下单',
    rejected: '已拒单',
    timeout_pending_backend_decision: '超时待后端决策',
    queued: '排队中',
    closed: '已关闭',
    submitted_to_erp: '已提交',
    expired: '已过期',
    published: '待确认',
    shipped: '已发货',
    delivered: '已发货',
    shipping: '发货中',
    shipment_in_transit: '发货中',
    partial_delivery: '部分发货',
    partial_inbound: '部分入库',
    inbound: '已收货',
    completed: '已完成',
    cancelled: '已取消',
    canceled: '已取消',
    已接单: '跟单中',
    已拒单: '已拒单',
    已拒绝: '已拒绝',
    跟单中: '跟单中',
    发货中: '发货中',
    部分发货: '部分发货',
    部分收货: '部分收货',
    部分入库: '部分入库',
    已发货: '已发货',
    已完成: '已完成',
    已取消: '已取消'
  }
  if (status) return map[status.toLowerCase()] || status
  const confirmStatus = firstText(
    order.supplierConfirmStatus,
    order.supplier_confirm_status,
    payload.supplierConfirmStatus,
    payload.supplier_confirm_status,
    nestedOrder.supplierConfirmStatus,
    nestedOrder.supplier_confirm_status,
    nestedPayload.supplierConfirmStatus,
    nestedPayload.supplier_confirm_status
  ).toLowerCase()
  if (['1', 'accepted', 'order_accepted', 'supplier_order_accepted'].includes(confirmStatus)) return '跟单中'
  if (['2', 'rejected', 'supplier_rejected', 'order_rejected'].includes(confirmStatus)) return '已拒绝'
  if (['0', 'pending', 'pending_acceptance', 'awaiting_supplier_acceptance'].includes(confirmStatus)) return '待接单'
  return '-'
}

function supplierOrderShippedMaterialCount(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  for (const value of [
    order.shippedMaterialCount,
    order.shipped_material_count,
    order.deliveredMaterialCount,
    order.delivered_material_count,
    payload.shippedMaterialCount,
    payload.shipped_material_count,
    payload.deliveredMaterialCount,
    payload.delivered_material_count,
    nestedPayload.shippedMaterialCount,
    nestedPayload.shipped_material_count,
    nestedPayload.deliveredMaterialCount,
    nestedPayload.delivered_material_count
  ]) {
    const count = toNumber(value)
    if (count !== null && count >= 0) return Math.trunc(count)
  }
  return supplierOrderDetails(order).filter((detail) => {
    const delivered = toNumber(
      detail.deliveryQty ??
      detail.delivery_quantity ??
      detail.deliveredQuantity ??
      detail.delivered_quantity ??
      detail.supplierDeliveryQuantity
    )
    return delivered !== null && delivered > 0
  }).length
}

function supplierOrderFulfillmentStatusText(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const status = firstText(
    order.fulfillmentStatus,
    order.fulfillment_status,
    payload.fulfillmentStatus,
    payload.fulfillment_status,
    nestedPayload.fulfillmentStatus,
    nestedPayload.fulfillment_status,
    order.deliveryStatus,
    order.delivery_status,
    payload.deliveryStatus,
    payload.delivery_status,
    nestedPayload.deliveryStatus,
    nestedPayload.delivery_status,
    order.shipmentStatus,
    order.shipment_status,
    payload.shipmentStatus,
    payload.shipment_status,
    nestedPayload.shipmentStatus,
    nestedPayload.shipment_status
  ).toLowerCase()
  if (['shipping', 'shipment_in_transit'].includes(status) || (supplierOrderHasShipment(order) && supplierOrderCanRegisterShipment(order))) {
    const shippedMaterialCount = supplierOrderShippedMaterialCount(order)
    return shippedMaterialCount > 0 ? `发货中 · 已发${shippedMaterialCount}个物料` : '发货中'
  }
  if (['delivered', 'arrival_confirmed'].includes(status)) return '已送达'
  if (status === 'arrived_pending_inbound') return '已到货待入库'
  if (status === 'partial_inbound') return '部分入库'
  if (['inbound_completed', 'completed'].includes(status)) return '已入库'
  return null
}

function supplierOrderShipmentStatus(order) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const status = firstText(
    order.shipmentStatus,
    order.shipment_status,
    order.deliveryStatus,
    order.delivery_status,
    payload.shipmentStatus,
    payload.shipment_status,
    payload.deliveryStatus,
    payload.delivery_status,
    nestedPayload.shipmentStatus,
    nestedPayload.shipment_status,
    order.status,
    payload.status,
    nestedPayload.status
  ).toLowerCase()
  if (['shipped', 'delivered', 'shipping', 'partial', 'partial_delivery', 'partial_inbound', 'inbound', '已发货', '已送货', '部分发货', '部分收货', '已收货'].includes(status)) return 'shipped'
  if (supplierOrderHasShipment(order)) return 'shipped'
  return 'not_shipped'
}

function supplierOrderIsShipped(order = {}) {
  return supplierOrderShipmentStatus(order) === 'shipped'
}

function supplierOrderActionSet(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedOrder = getObject(order.order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
  const values = [
    ...getArray(order.actions),
    ...getArray(payload.actions),
    ...getArray(nestedOrder.actions),
    ...getArray(nestedPayload.actions),
    ...getArray(erpItem.actions)
  ]
  return new Set(values.map((item) => firstText(item).toLowerCase()).filter(Boolean))
}

function supplierOrderStatusRaw(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  return firstText(
    order.status,
    order.statusCode,
    order.status_code,
    payload.status,
    payload.statusCode,
    payload.status_code,
    nestedPayload.status,
    nestedPayload.statusCode,
    nestedPayload.status_code
  ).toLowerCase()
}

function supplierOrderIsTerminal(order = {}) {
  return ['completed', 'closed', 'cancelled', 'canceled', 'rejected', 'expired', 'inbound_completed', 'delivery_completed'].includes(supplierOrderStatusRaw(order))
}

function supplierOrderNumericValue(order = {}, ...keys) {
  const payload = supplierOrderPayload(order)
  const nestedOrder = getObject(order.order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const sources = [order, payload, nestedOrder, nestedPayload]
  for (const source of sources) {
    for (const key of keys) {
      const value = getObject(source)[key]
      if (value !== undefined && value !== null && value !== '') {
        const number = Number(value)
        if (Number.isFinite(number)) return number
      }
    }
  }
  return null
}

function supplierOrderHasRemainingShipment(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  for (const value of [
    order.hasRemainingShipment,
    order.has_remaining_shipment,
    payload.hasRemainingShipment,
    payload.has_remaining_shipment,
    nestedPayload.hasRemainingShipment,
    nestedPayload.has_remaining_shipment
  ]) {
    if (typeof value === 'boolean') return value
  }

  const details = supplierOrderDetails(order)
  if (details.length) {
    let knownCount = 0
    for (const detail of details) {
      const remainingRaw = detail.remainingQuantity ?? detail.remaining_quantity
      if (remainingRaw !== undefined && remainingRaw !== null && remainingRaw !== '') {
        knownCount += 1
        if (toNumber(remainingRaw) > 0) return true
        continue
      }
      const ordered = Number(firstText(detail.orderQuantity, detail.order_quantity, detail.quantity, detail.qty))
      const delivered = Number(firstText(detail.deliveredQuantity, detail.delivered_quantity, detail.deliveryQty, detail.delivery_quantity, detail.supplierDeliveryQuantity, '0'))
      if (Number.isFinite(ordered) && Number.isFinite(delivered)) {
        knownCount += 1
        if (ordered > delivered) return true
      }
    }
    if (knownCount === details.length) return false
  }

  const detailCount = supplierOrderNumericValue(order, 'detailCount', 'detail_count', 'itemCount', 'item_count')
  const shippedMaterialCount = supplierOrderNumericValue(order, 'shippedMaterialCount', 'shipped_material_count', 'deliveredMaterialCount', 'delivered_material_count')
  if (detailCount !== null && shippedMaterialCount !== null) return shippedMaterialCount < detailCount

  const totalQuantity = supplierOrderNumericValue(order, 'totalQuantity', 'total_quantity', 'orderQuantity', 'order_quantity', 'quantity')
  const deliveredQuantity = supplierOrderNumericValue(order, 'deliveredQuantity', 'delivered_quantity', 'deliveryQuantity', 'delivery_quantity')
  if (totalQuantity !== null && deliveredQuantity !== null) return deliveredQuantity < totalQuantity

  return null
}

function supplierOrderCanRegisterShipment(order = {}) {
  if (supplierOrderIsTerminal(order)) return false
  const remaining = supplierOrderHasRemainingShipment(order)
  if (remaining === false) return false
  const actions = supplierOrderActionSet(order)
  if (actions.has('create_delivery')) return true
  const deliveryStatus = firstText(
    order.deliveryStatus,
    order.delivery_status,
    order.shipmentStatus,
    order.shipment_status,
    supplierOrderPayload(order).deliveryStatus,
    supplierOrderPayload(order).delivery_status,
    supplierOrderPayload(order).shipmentStatus,
    supplierOrderPayload(order).shipment_status
  ).toLowerCase()
  if (remaining === true) return true
  return ['accepted', 'partial_accepted', 'followup_active', 'in_progress', 'not_shipped', 'unshipped', 'shipping', 'partial', 'partial_delivery', '部分发货', '发货中'].includes(deliveryStatus)
}

function supplierOrderActionsClass(order = {}) {
  const count = [
    supplierOrderCanRegisterShipment(order),
    supplierOrderHasShipment(order),
    true
  ].filter(Boolean).length
  return count >= 3 ? 'supplier-order-actions three-actions' : 'supplier-order-actions'
}

function supplierOrderHasShipment(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const shipmentRows = [
    ...getArray(order.shipments),
    ...getArray(order.deliveries),
    ...getArray(payload.shipments),
    ...getArray(payload.deliveries),
    ...getArray(nestedPayload.shipments),
    ...getArray(nestedPayload.deliveries)
  ]
  if (shipmentRows.length) return true
  const deliveredQuantity = toNumber(
    order.deliveredQuantity ??
    order.delivered_quantity ??
    payload.deliveredQuantity ??
    payload.delivered_quantity ??
    nestedPayload.deliveredQuantity ??
    nestedPayload.delivered_quantity
  )
  return deliveredQuantity > 0
}

function supplierOrderDeliveryCount(order = {}) {
  return uniqueSupplierDeliveries(supplierOrderDeliveryRows(order)).length
}

function supplierOrderDeliveryButtonText(order = {}) {
  const count = supplierOrderDeliveryCount(order)
  return count > 0 ? `发货单(${count})` : '发货单'
}

function supplierOrderDetails(order = {}) {
  const payload = getObject(order.payload)
  const nestedOrder = getObject(order.order)
  const nestedPayload = getObject(nestedOrder.payload)
  const candidates = [
    order.details,
    order.detailList,
    order.detail_list,
    payload.details,
    payload.detailList,
    payload.detail_list,
    nestedOrder.details,
    nestedOrder.detailList,
    nestedOrder.detail_list,
    nestedPayload.details,
    nestedPayload.detailList,
    nestedPayload.detail_list
  ]
  return candidates.find(Array.isArray) || []
}

function orderDetailsFor(order) {
  const cached = orderDetailCache.value[orderKey(order)]
  return supplierOrderDetails(cached || order)
}

function detailKey(detail, index) {
  return firstText(detail.id, detail.detailId, detail.detail_id, detail.materialNo, detail.material_no, index)
}

function detailMaterialNo(detail = {}) {
  return firstText(detail.materialNo, detail.material_no, detail.itemNo, detail.item_no, detail.partNo, detail.part_no, '-')
}

function detailMaterialName(detail = {}) {
  return firstText(detail.materialName, detail.material_name, detail.itemName, detail.item_name, detail.partName, detail.part_name, '-')
}

function detailSpecification(detail = {}) {
  return firstText(
    detail.specification,
    detail.materialSpecification,
    detail.material_specification,
    detail.spec,
    detail.model,
    detail.modelNo,
    detail.model_no,
    '-'
  )
}

function detailMaterial(detail = {}) {
  return firstText(
    detail.materialMark,
    detail.material_mark,
    detail.material,
    detail.materialGrade,
    detail.material_grade,
    detail.grade,
    '-'
  )
}

function detailQuantity(detail = {}) {
  return firstText(
    detail.orderQuantity,
    detail.order_quantity,
    detail.quantity,
    detail.qty,
    detail.groupQuantity,
    detail.group_quantity,
    detail.purchaseQuantity,
    detail.purchase_quantity,
    '0'
  )
}

function detailReceivedQuantity(detail = {}) {
  return firstText(detail.receivedQuantity, detail.received_quantity, detail.inboundQuantity, detail.inbound_quantity, '0')
}

function detailUnit(detail = {}) {
  return firstText(detail.unit, detail.unitName, detail.unit_name, '-')
}

function detailUnitPrice(detail = {}) {
  return supplierOrderMoneyText(detail.unitPrice ?? detail.unit_price ?? detail.price)
}

function detailSupplierQuotedUnitPrice(detail = {}) {
  return supplierOrderMoneyText(detail.supplierQuotedUnitPrice ?? detail.supplier_quoted_unit_price)
}

function detailSubtotal(detail = {}) {
  return supplierOrderMoneyText(
    detail.totalPrice ??
    detail.total_price ??
    detail.steelBaseAmount ??
    detail.steel_base_amount ??
    detail.amount ??
    detail.amountWithTax ??
    detail.amount_with_tax ??
    detail.totalAmount ??
    detail.total_amount ??
    detail.subtotal
  )
}

function detailDrawingStatus(detail = {}) {
  return firstText(
    detail.drawingStatusLabel,
    detail.drawing_status_label,
    detail.drawingStatus === 'has_drawing' || detail.drawing_status === 'has_drawing' ? '有图' : '',
    '无图'
  )
}

function orderPricingModeIsQuoteAndOrder(order = {}) {
  const payload = getObject(order.payload)
  const nestedOrder = getObject(order.order)
  const nestedPayload = getObject(nestedOrder.payload)
  return firstText(
    order.pricingDisplayMode,
    order.pricing_display_mode,
    payload.pricingDisplayMode,
    payload.pricing_display_mode,
    nestedOrder.pricingDisplayMode,
    nestedOrder.pricing_display_mode,
    nestedPayload.pricingDisplayMode,
    nestedPayload.pricing_display_mode
  ) === 'quote_and_order_price'
}

function orderDetailTableStyle(order = {}) {
  return {
    width: orderPricingModeIsQuoteAndOrder(order) ? '1780rpx' : '1650rpx'
  }
}

function orderDetailRowStyle(order = {}) {
  return {
    gridTemplateColumns: orderPricingModeIsQuoteAndOrder(order)
      ? '80rpx 170rpx 210rpx 250rpx 160rpx 130rpx 100rpx 130rpx 130rpx 150rpx 140rpx 130rpx'
      : '80rpx 170rpx 210rpx 250rpx 160rpx 130rpx 100rpx 130rpx 150rpx 140rpx 130rpx'
  }
}

function supplierOrderMoneyText(value) {
  if (value === undefined || value === null || value === '') return '-'
  const number = Number(value)
  if (!Number.isFinite(number)) return firstText(value, '-')
  return `CNY ${displayQuantity(number)}`
}

function supplierOrderPricingSummary(order = {}, details = []) {
  const payload = supplierOrderPayload(order)
  const nestedOrder = getObject(order.order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const rawTaxIncluded = [
    order.taxIncluded,
    order.tax_included,
    payload.taxIncluded,
    payload.tax_included,
    nestedOrder.taxIncluded,
    nestedOrder.tax_included,
    nestedPayload.taxIncluded,
    nestedPayload.tax_included
  ].find((value) => value !== undefined && value !== null && value !== '')
  const taxIncluded = rawTaxIncluded === undefined
    ? true
    : !['false', '0', 'no', '否'].includes(String(rawTaxIncluded).trim().toLowerCase())
  const taxRate = toNumber(firstText(
    order.taxRate,
    order.tax_rate,
    payload.taxRate,
    payload.tax_rate,
    nestedOrder.taxRate,
    nestedOrder.tax_rate,
    nestedPayload.taxRate,
    nestedPayload.tax_rate,
    taxIncluded ? 13 : 0
  ))
  const lineTotal = details.reduce((sum, detail) => {
    const subtotal = Number(
      detail.totalPrice ??
      detail.total_price ??
      detail.steelBaseAmount ??
      detail.steel_base_amount ??
      detail.amount ??
      detail.amountWithTax ??
      detail.amount_with_tax ??
      detail.totalAmount ??
      detail.total_amount ??
      detail.subtotal
    )
    if (Number.isFinite(subtotal)) return sum + subtotal
    return sum + toNumber(detail.unitPrice ?? detail.unit_price ?? detail.price) * toNumber(
      detail.orderQuantity ??
      detail.order_quantity ??
      detail.quantity ??
      detail.qty ??
      detail.groupQuantity ??
      detail.group_quantity
    )
  }, 0)
  // 管理端料单总额按当前返回的明细求和；订单头 total_amount 可能仍是原单金额，
  // 在退货补发场景会把无需补发的行重复计入。
  const explicitTotal = firstText(
    order.totalAmount,
    order.total_amount,
    order.amountWithTax,
    order.amount_with_tax,
    payload.totalAmount,
    payload.total_amount,
    nestedOrder.totalAmount,
    nestedOrder.total_amount,
    nestedPayload.totalAmount,
    nestedPayload.total_amount
  )
  const total = Number(explicitTotal)
  const amount = lineTotal > 0 ? lineTotal : (Number.isFinite(total) && total > 0 ? total : 0)
  const currency = firstText(order.currency, payload.currency, nestedOrder.currency, nestedPayload.currency, 'CNY').toUpperCase()
  const currencyLabel = ['CNY', 'RMB'].includes(currency) ? 'CNY / 人民币' : currency
  return {
    taxIncluded,
    taxRate: displayQuantity(taxRate || 0),
    currencyLabel,
    totalText: Number.isFinite(amount) && amount > 0 ? `${currency === 'CNY' || currency === 'RMB' ? '¥' : `${currency} `}${displayQuantity(amount)}` : '-'
  }
}

function processShipmentNo(record = {}) {
  return firstText(record.deliveryNo, record.delivery_no, record.shipmentNo, record.shipment_no, record.id, '-')
}

function processShipmentDetailCount(record = {}) {
  return `${deliveryPreviewDetailRows(record).length} 条`
}

function processShipmentQuantity(record = {}) {
  const value = firstText(record.deliveryQty, record.delivery_qty, record.quantity, record.totalQuantity, record.total_quantity)
  return value ? displayQuantity(value) : '0'
}

function processShipmentExpectedArrival(record = {}) {
  return deliveryPreviewDateTime(record, 'expectedArrivalTime', 'expected_arrival_time', 'expectedArrivalAt', 'expected_arrival_at')
}

function processShipmentLogisticsNo(record = {}) {
  return deliveryPreviewValue(record, 'logisticsNo', 'logistics_no', 'trackingNo', 'tracking_no')
}

function processShipmentRemark(record = {}) {
  return deliveryPreviewValue(record, 'remark', 'deliveryRemark', 'delivery_remark')
}

function normalizeSupplierOrderView(order = {}) {
  const payload = getObject(order.payload)
  const nestedOrder = getObject(order.order)
  const nestedPayload = getObject(nestedOrder.payload)
  return {
    ...nestedOrder,
    ...order,
    orderNo: orderNo(order),
    requiredDeliveryDate: firstText(
      order.requiredDeliveryDate,
      order.required_delivery_date,
      order.expectedDate,
      order.expected_date,
      payload.requiredDeliveryDate,
      payload.required_delivery_date,
      payload.expectedDate,
      payload.expected_date,
      payload.deliveryDate,
      payload.delivery_date,
      nestedOrder.requiredDeliveryDate,
      nestedOrder.required_delivery_date,
      nestedOrder.expectedDate,
      nestedOrder.expected_date,
      nestedPayload.requiredDeliveryDate,
      nestedPayload.required_delivery_date,
      nestedPayload.expectedDate,
      nestedPayload.expected_date,
      nestedPayload.deliveryDate,
      nestedPayload.delivery_date
    ),
    statusVersion: order.statusVersion ?? order.status_version ?? payload.statusVersion ?? payload.status_version ?? nestedPayload.statusVersion ?? nestedPayload.status_version ?? 0
  }
}

function isResidentSummary(item) {
  const kind = firstText(item.conversationKind, item.conversation_kind, item.sessionKind, item.session_kind, item.status).toLowerCase()
  const id = firstText(item.sessionId, item.session_id, item.id).toLowerCase()
  const title = firstText(item.title).toLowerCase()
  return kind === 'todo' || kind.includes('resident') || id.includes('supplier-resident') || title.includes('常驻')
}

function normalizeSessionSummary(item) {
  const sessionIdValue = firstText(item.sessionId, item.session_id, item.id)
  return {
    ...item,
    sessionId: sessionIdValue,
    title: firstText(item.title, item.name, '供应商对话'),
    updatedAt: firstText(item.updatedAt, item.updated_at, item.lastMessageAt, item.last_message_at, item.createdAt, item.created_at),
    pinned: isPinnedSessionId(sessionIdValue)
  }
}

function sortSessionSummary(a, b) {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
  return sessionTimeValue(b.updatedAt) - sessionTimeValue(a.updatedAt)
}

function sessionTimeValue(value) {
  const timestamp = new Date(value).getTime()
  return Number.isFinite(timestamp) ? timestamp : 0
}

function readPinnedSessionIds() {
  try {
    const raw = uni.getStorageSync(SUPPLIER_PINNED_SESSION_IDS_KEY)
    const parsed = typeof raw === 'string' ? JSON.parse(raw || '[]') : raw
    return Array.isArray(parsed) ? parsed.map((item) => String(item)).filter(Boolean) : []
  } catch (error) {
    return []
  }
}

function savePinnedSessionIds(ids = pinnedSessionIds.value) {
  pinnedSessionIds.value = [...new Set(ids.map((item) => String(item)).filter(Boolean))]
  uni.setStorageSync(SUPPLIER_PINNED_SESSION_IDS_KEY, JSON.stringify(pinnedSessionIds.value))
}

function loadPinnedSessionIds() {
  pinnedSessionIds.value = readPinnedSessionIds()
}

function isPinnedSessionId(value) {
  const id = String(value || '')
  return Boolean(id && pinnedSessionIds.value.includes(id))
}

function sessionItemClass(item = {}) {
  return [
    'session-item',
    activeHistoryId.value === item.sessionId ? 'active' : '',
    item.pinned ? 'pinned' : ''
  ].filter(Boolean).join(' ')
}

function formatTime(value) {
  const text = trimText(value)
  if (!text) return ''
  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return text.slice(0, 16)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${month}/${day} ${hour}:${minute}`
}

function relativeTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return formatTime(value)
  const diff = Date.now() - date.getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时`
  return `${Math.floor(diff / 86400000)} 天`
}

function isForbiddenError(response = {}) {
  const text = String(response?.message || '').toLowerCase()
  return text.includes('403') || text.includes('forbidden')
}

function isSupplierRoleApiCoolingDown(key) {
  const blockedAt = Number(uni.getStorageSync(key) || 0)
  return Number.isFinite(blockedAt) && blockedAt > 0 && Date.now() - blockedAt < SUPPLIER_ROLE_API_COOLDOWN_MS
}

function markSupplierRoleApiForbidden(key) {
  uni.setStorageSync(key, Date.now())
}

async function loadRoleQueue() {
  if (roleQueueLoading.value) return
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const [orderQueueRes, agentQueueRes, quoteRes] = await Promise.all([
      supplierResidentAiConversationApi.listSupplierTodoOrders(),
      supplierResidentAiConversationApi.getRoleQueueSummary({ itemLimit: 200 }),
      supplierQuoteApi.listAllTasks({ status: 'quote_pending' }).catch((error) => ({
        code: 500,
        message: error?.message || '加载待报价任务失败'
      }))
    ])
    const orderQueueLoaded = success(orderQueueRes)
    const agentQueueLoaded = success(agentQueueRes)
    const agentTasks = agentQueueLoaded
      ? normalizeList(agentQueueRes.data || agentQueueRes)
      : []
    supplierReconcileTasks.value = normalizeSupplierReconcileTasks(agentTasks)
    if (orderQueueLoaded || agentQueueLoaded) {
      const pendingQuoteRows = Number(quoteRes?.code) === API_CODE_SUCCESS
        ? (quoteRes?.rows || quoteRes?.data?.rows || [])
        : null
      const orderTasks = orderQueueLoaded
        ? normalizeList(orderQueueRes.data || orderQueueRes)
          .filter((order) => isSupplierTodoOrder(order) || supplierOrderNeedsTodo(order))
          .map(supplierErpOrderToTask)
          .filter((task) => !taskRequiresPrice(task) || pendingQuoteRows === null || matchesPendingErpQuoteTask(task, pendingQuoteRows))
        : []
      const supplyTasks = agentQueueLoaded
        ? normalizeList(agentQueueRes.data || agentQueueRes).filter(isSupplierSupplyTask)
        : []
      const mergedTasks = [...supplyTasks, ...orderTasks]
      hydrateSupplierSupplyForms(mergedTasks)
      roleQueueItems.value = mergedTasks
      return
    }
    roleQueueItems.value = []
    supplierReconcileTasks.value = []
    roleQueueError.value = firstText(agentQueueRes?.message, orderQueueRes?.message, '加载供应商待办失败')
  } catch (error) {
    supplierReconcileTasks.value = []
    roleQueueError.value = error?.message || '加载供应商待办失败'
  } finally {
    roleQueueLoading.value = false
  }
}

async function refreshSupplierTodoPage() {
  await Promise.all([loadRoleQueue(), loadSupplierExceptions(), loadArchivedReconcileRows()])
}

async function loadArchivedReconcileRows() {
  if (archivedReconcileLoading.value) return
  archivedReconcileLoading.value = true
  try {
    const res = await supplierResidentAiConversationApi.listArchivedReconcileStatements()
    if (!success(res)) throw new Error(res?.message || '加载已归档对账失败')
    archivedReconcileRows.value = normalizeArchivedReconcileStatements(res.data || res)
    if (archivedReconcileMonthFilter.value && !archivedReconcileMonthOptions.value.includes(archivedReconcileMonthFilter.value)) {
      archivedReconcileMonthFilter.value = ''
    }
  } catch (error) {
    archivedReconcileRows.value = []
    console.warn('[supplier-ai] load archived reconcile rows ignored:', error?.message || error)
  } finally {
    archivedReconcileLoading.value = false
  }
}

async function loadSupplierAgentQueueFallback() {
  if (roleQueueRemoteUnavailable.value) return false
  const queueRes = await supplierResidentAiConversationApi.getRoleQueueSummary()
  if (success(queueRes)) {
    const tasks = normalizeList(queueRes.data || queueRes)
    supplierReconcileTasks.value = normalizeSupplierReconcileTasks(tasks)
    roleQueueItems.value = tasks
      .filter((task) => firstText(task.type, task.taskType, task.task_type) !== 'reconcile_statement_external_confirm')
      .map(supplierTodoOrderToTask)
    roleQueueError.value = ''
    return true
  }
  if (isForbiddenError(queueRes)) {
    roleQueueRemoteUnavailable.value = true
    markSupplierRoleApiForbidden(SUPPLIER_QUEUE_403_KEY)
  } else {
    roleQueueError.value = queueRes?.message || '加载供应商待办失败'
  }
  return false
}

async function loadSupplierOrders() {
  orderLoading.value = true
  orderError.value = ''
  orderNotice.value = ''
  try {
    const query = trimText(orderQuery.value || orderQueryDraft.value)
    const res = await supplierResidentAiConversationApi.listSupplierOrderCenter({
      q: query,
      shipmentStatus: shipmentStatus.value,
      limit: 200,
      includeDetails: shipmentStatus.value !== 'all'
    })
    if (!success(res)) {
      orderRows.value = []
      orderNotice.value = '当前 ERP 角色不能查看供应商订单。'
      return
    }
    const rows = normalizeList(res)
    orderRows.value = rows
    const nextExpandedGroups = {}
    rows.forEach((row) => {
      nextExpandedGroups[supplierOrderGroupTitle(row)] = true
    })
    expandedGroups.value = nextExpandedGroups
    const message = firstText(res.raw?.message, res.raw?.msg, res.data?.message, res.data?.msg)
    orderNotice.value = message.includes('不能查看') ? message : ''
  } catch (error) {
    orderRows.value = []
    orderNotice.value = '当前 ERP 角色不能查看供应商订单。'
  } finally {
    orderLoading.value = false
  }
}

async function loadHistory() {
  if (historyRemoteUnavailable.value || historyLoading) return
  historyLoading = true
  try {
    const res = await supplierResidentAiConversationApi.listSidebarSummaries()
    if (success(res)) {
      sessionSummaries.value = normalizeList(res)
      return
    }
    if (isForbiddenError(res)) {
      historyRemoteUnavailable.value = true
      markSupplierRoleApiForbidden(SUPPLIER_HISTORY_403_KEY)
    }
    sessionSummaries.value = sessionSummaries.value || []
  } finally {
    historyLoading = false
  }
}

async function loadSupplierExceptions() {
  if (supplierExceptionLoading.value) return
  supplierExceptionLoading.value = true
  supplierExceptionError.value = ''
  try {
    const res = await supplierResidentAiConversationApi.listSupplierExceptions()
    if (!success(res)) {
      supplierExceptionItems.value = []
      supplierExceptionArchivedItems.value = []
      supplierExceptionError.value = res?.message || '加载供应商异常失败'
      return
    }
    const data = getObject(res.data)
    supplierExceptionItems.value = getArray(data.items)
    supplierExceptionArchivedItems.value = getArray(data.archivedItems)
  } catch (error) {
    supplierExceptionItems.value = []
    supplierExceptionArchivedItems.value = []
    supplierExceptionError.value = error?.message || '加载供应商异常失败'
  } finally {
    supplierExceptionLoading.value = false
  }
}

async function loadProjectSidebarTree() {
  projectLoading.value = true
  projectError.value = ''
  try {
    const treeResponse = await supplierResidentAiConversationApi.getProjectSidebarTree({ state: 'active' })
    if (success(treeResponse)) {
      const treeRows = normalizeProjectTreeRows(treeResponse.data?.projects || treeResponse.raw?.projects || treeResponse)
      projectRows.value = treeRows
      return
    }

    const response = await supplierResidentAiConversationApi.listSupplierOrderCenter({
      q: '',
      shipmentStatus: 'all',
      limit: 200,
      includeDetails: false
    })
    if (!success(response)) {
      throw new Error(response?.message || '加载供应商项目列表失败')
    }
    projectRows.value = buildProjectTreeRowsFromSupplierOrders(normalizeList(response))
  } catch (error) {
    projectRows.value = []
    projectError.value = error?.message || '加载供应商项目列表失败'
  } finally {
    projectLoading.value = false
  }
}

function buildProjectTreeRowsFromSupplierOrders(orders = []) {
  const projectMap = new Map()
  normalizeList(orders).forEach((order) => {
    const moldNo = supplierOrderGroupTitle(order)
    const projectNo = supplierOrderProjectNo(order, moldNo)
    if (!projectMap.has(projectNo)) {
      projectMap.set(projectNo, {
        projectNo,
        label: projectNo,
        deliveryDate: supplierOrderProjectDate(order),
        molds: []
      })
    }
    const project = projectMap.get(projectNo)
    const existingDate = project.deliveryDate || ''
    const nextDate = supplierOrderProjectDate(order)
    if (nextDate && (!existingDate || nextDate > existingDate)) project.deliveryDate = nextDate

    let mold = project.molds.find((item) => projectSidebarMoldTitle(item) === moldNo)
    if (!mold) {
      mold = { moldNo, label: moldNo, deliveryDate: nextDate, orders: [] }
      project.molds.push(mold)
    }
    if (nextDate && (!mold.deliveryDate || nextDate > mold.deliveryDate)) mold.deliveryDate = nextDate
    mold.orders.push({
      ...getObject(order),
      orderNo: orderNo(order),
      label: orderNo(order),
      statusLabel: supplierOrderStatusText(order),
      deliveryDate: nextDate
    })
  })
  return Array.from(projectMap.values()).filter((project) => projectSidebarTitle(project) !== '-')
}

function supplierOrderProjectNo(order = {}, moldNo = '') {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
  const explicit = firstText(
    order.projectNo,
    order.project_no,
    order.projectCode,
    order.project_code,
    payload.projectNo,
    payload.project_no,
    nestedPayload.projectNo,
    nestedPayload.project_no,
    erpItem.projectNo,
    erpItem.project_no
  )
  if (explicit) return explicit
  const matched = String(moldNo || '').match(/^(M\d{5,7})/i)
  return matched ? matched[1].toUpperCase() : '未标明项目'
}

function supplierOrderProjectDate(order = {}) {
  return firstText(
    order.deliveryDate,
    order.delivery_date,
    order.requiredDeliveryDate,
    order.required_delivery_date,
    order.updatedAt,
    order.updated_at,
    order.createdAt,
    order.created_at
  )
}

function normalizeProjectTreeRows(data = {}) {
  return normalizeList(data)
    .map((project, index) => ({ ...getObject(project), _treeIndex: index }))
    .filter((project) => projectSidebarTitle(project) !== '-')
}

function projectSidebarKey(project = {}) {
  return firstText(project.projectNo, project.project_no, project.label, project._treeIndex, String(project._treeIndex || 0))
}

function projectSidebarTitle(project = {}) {
  return firstText(project.projectNo, project.project_no, project.label, project.projectName, project.project_name, '-')
}

function projectSidebarDate(project = {}) {
  const date = firstText(project.deliveryDate, project.delivery_date, project.updatedAt, project.updated_at, project.lastConversationAt, project.last_conversation_at)
  return date ? date.slice(0, 10) : ''
}

function projectSidebarMolds(project = {}) {
  return getArray(project.molds || project.children)
}

function projectSidebarMoldKey(project = {}, mold = {}) {
  return `${projectSidebarKey(project)}:${firstText(mold.moldNo, mold.mold_no, mold.label, JSON.stringify(mold))}`
}

function projectSidebarMoldTitle(mold = {}) {
  return firstText(mold.moldNo, mold.mold_no, mold.label, '-')
}

function projectSidebarOrders(mold = {}) {
  return getArray(mold.orders || mold.children)
}

function projectSidebarOrderKey(order = {}) {
  return firstText(order.orderSupplierId, order.order_supplier_id, order.orderId, order.order_id, order.orderNo, order.order_no, order.label, JSON.stringify(order))
}

function projectSidebarOrderTitle(order = {}) {
  return firstText(order.orderNo, order.order_no, order.label, '-')
}

function projectSidebarStatus(order = {}) {
  return firstText(order.statusLabel, order.status_label, order.status)
}

function firstProjectTreeOrder(project = {}) {
  for (const mold of projectSidebarMolds(project)) {
    const order = projectSidebarOrders(mold)[0]
    if (order) return order
  }
  return null
}

function openOrderCenterQuery(keyword = '') {
  const query = trimText(keyword)
  if (!query || query === '-') return
  closeSessionDrawer()
  currentMode.value = 'orderCenter'
  activeHistoryId.value = ''
  sessionId.value = ''
  clearActiveSupplierOrder()
  messages.value = []
  orderQueryDraft.value = query
  orderQuery.value = query
  shipmentStatus.value = 'all'
  loadSupplierOrders()
}

async function openProjectPrompt(project = {}) {
  const order = firstProjectTreeOrder(project)
  if (order) {
    await openTreeOrderConversation(order)
    return
  }
  openOrderCenterQuery(projectSidebarTitle(project))
}

async function openMoldPrompt(mold = {}, project = {}) {
  const order = projectSidebarOrders(mold)[0]
  if (order) {
    await openTreeOrderConversation(order)
    return
  }
  const moldNo = projectSidebarMoldTitle(mold)
  openOrderCenterQuery(moldNo && moldNo !== '-' ? moldNo : projectSidebarTitle(project))
}

function treeOrderSupplierSessionId(order = {}) {
  return firstText(
    order.orderSupplierId,
    order.order_supplier_id,
    order.supplierOrderId,
    order.supplier_order_id,
    order.context?.orderSupplierId,
    order.context?.order_supplier_id,
    order.id
  )
}

async function activateTreeSupplierOrderDetail(order = {}) {
  const resolvedOrder = await resolveSupplierShipmentOrder(order)
  const targetOrderId = supplierOrderErpId(resolvedOrder)
  if (!targetOrderId) {
    uni.showToast({ title: '未找到对应采购订单明细', icon: 'none' })
    return
  }
  activeSupplierOrderId.value = targetOrderId
  activeSupplierOrderReadonly.value = true
  activeSupplierOrder.value = { ...getObject(order), ...getObject(resolvedOrder) }
  const detailRes = await supplierApi.getPurchaseOrder(targetOrderId)
  if (Number(detailRes?.code) !== API_CODE_SUCCESS) {
    uni.showToast({ title: detailRes?.message || '加载订单明细失败', icon: 'none' })
    return
  }
  activeSupplierOrder.value = {
    ...getObject(order),
    ...getObject(resolvedOrder),
    ...getObject(detailRes.data)
  }
}

async function openTreeOrderConversation(order = {}) {
  const targetOrderNo = projectSidebarOrderTitle(order)
  const targetSessionId = treeOrderSupplierSessionId(order)
  if ((!targetSessionId && (!targetOrderNo || targetOrderNo === '-')) || busy.value) return
  closeSessionDrawer()
  if (targetSessionId) {
    await openSupplierOrderConversation(targetSessionId)
    messages.value = []
  } else {
    currentMode.value = 'chat'
    activeHistoryId.value = ''
    sessionId.value = ''
    messages.value = []
  }
  inputText.value = ''
  await activateTreeSupplierOrderDetail(order)
}

function shouldOpenActiveOrderDetail(content = '') {
  if (!activeSupplierOrderReadonly.value || !activeSupplierOrderId.value) return false
  const text = trimText(content)
  if (!text) return false
  const targetOrderNo = orderNo(activeSupplierOrderView.value)
  const asksOrderDetail = text.includes('订单明细') || text.toLowerCase().includes('order detail')
  return asksOrderDetail && (!targetOrderNo || targetOrderNo === '-' || text.includes(targetOrderNo))
}

function shouldOpenSupplierOrderExceptionReport(content = '') {
  const text = trimText(content)
  if (!text) return false
  return /(异常上报|发货异常|交付异常|反馈.*异常|异常咨询)/.test(text)
}

function supplierOrderNoFromText(content = '') {
  const matched = trimText(content).match(/PO\d{6,}/i)
  return matched ? matched[0].toUpperCase() : ''
}

function findSupplierOrderByNo(orderNoText = '') {
  const target = trimText(orderNoText).toUpperCase()
  if (!target) return null
  const activeNo = orderNo(activeSupplierOrderView.value)
  if (activeNo && activeNo.toUpperCase() === target) return activeSupplierOrderView.value
  return orderRows.value.find((order) => orderNo(order).toUpperCase() === target)
    || projectRows.value.flatMap((project) => projectSidebarMolds(project).flatMap((mold) => projectSidebarOrders(mold))).find((order) => projectSidebarOrderTitle(order).toUpperCase() === target)
    || null
}

async function openSupplierOrderExceptionReportFromContent(content = '') {
  const targetOrderNo = supplierOrderNoFromText(content)
  const targetOrder = findSupplierOrderByNo(targetOrderNo) || (activeSupplierOrderId.value ? activeSupplierOrderView.value : null)
  if (!targetOrder) {
    uni.showToast({ title: '请先从订单卡片进入对应采购订单，再发起异常上报', icon: 'none' })
    return true
  }
  inputText.value = ''
  currentMode.value = 'chat'
  await openSupplierOrderExceptionReport(targetOrder)
  return true
}

async function handleNotificationOpen(notification, complete) {
  const result = await openAiNotification(notification, { roleKey: 'supplier' })
  if (!result.handled) {
    uni.showToast({
      title: result.error?.message || AI_ACTION_FALLBACK_MESSAGE,
      icon: 'none'
    })
  }
  await complete?.(result.handled)
}

async function ensureChatSession() {
  if (sessionId.value) return sessionId.value
  const pendingMessages = [...messages.value]
  const res = await supplierResidentAiConversationApi.createChatSession('供应商对话')
  if (!success(res)) throw new Error(res?.message || '创建供应商会话失败')
  const data = res.data || {}
  sessionId.value = sessionIdFrom(res)
  if (!sessionId.value) throw new Error('创建供应商会话失败：未返回会话ID')
  activeHistoryId.value = ''
  const state = normalizeSessionState(res)
  const nextMessages = getArray(state.messages || data.messages).map(normalizeMessage).filter(messageHasDisplayContent)
  messages.value = nextMessages.length ? nextMessages : pendingMessages
  return sessionId.value
}

async function openSession(sessionIdValue) {
  busy.value = true
  try {
    const res = await supplierResidentAiConversationApi.getSession(sessionIdValue)
    if (!success(res)) {
      uni.showToast({ title: res?.message || '打开会话失败', icon: 'none' })
      return
    }
    const state = normalizeSessionState(res)
    sessionId.value = sessionIdValue
    activeHistoryId.value = sessionIdValue
    messages.value = getArray(state.messages || res.data?.messages).map(normalizeMessage).filter(messageHasDisplayContent)
    currentMode.value = 'chat'
    scrollToBottom()
  } finally {
    busy.value = false
  }
}

async function refreshCurrentSessionMessages(sessionIdValue, minAssistantCount = 0) {
  if (!sessionIdValue) return false
  const res = await supplierResidentAiConversationApi.getSession(sessionIdValue)
  if (!success(res)) return false
  const state = normalizeSessionState(res)
  const nextMessages = getArray(state.messages || res.data?.messages).map(normalizeMessage).filter(messageHasDisplayContent)
  if (!nextMessages.length) return false
  messages.value = nextMessages
  return nextMessages.filter((message) => !isUserMessage(message)).length > minAssistantCount
}

async function sendMessage() {
  const content = trimText(inputText.value)
  if (!content || sending.value) return
  if (shouldOpenActiveOrderDetail(content)) {
    inputText.value = ''
    currentMode.value = 'chat'
    await openActiveAcceptance()
    return
  }
  if (shouldOpenSupplierOrderExceptionReport(content)) {
    await openSupplierOrderExceptionReportFromContent(content)
    return
  }
  const assistantCountBefore = messages.value.filter((message) => !isUserMessage(message)).length
  sending.value = true
  inputText.value = ''
  currentMode.value = 'chat'
  const userMessage = normalizeMessage({ role: 'user', content, createdAt: new Date().toISOString() })
  messages.value = [...messages.value, userMessage]
  scrollToBottom()
  try {
    const targetSessionId = await ensureChatSession()
    const res = await supplierResidentAiConversationApi.sendMessage(targetSessionId, content, [])
    if (!success(res)) {
      uni.showToast({ title: res?.message || '发送失败', icon: 'none' })
      return
    }
    const refreshed = await refreshCurrentSessionMessages(targetSessionId, assistantCountBefore)
    if (!refreshed) {
      const payload = getObject(res.data?.data || res.data || res)
      const assistantMessage = normalizeMessage({
        role: 'assistant',
        content: firstText(payload.assistant_message, payload.assistantMessage, payload.reply, payload.answer, payload.message),
        createdAt: new Date().toISOString(),
        widgets: payload.widgets || payload.messageWidgets || payload.message_widgets || [],
        uiActions: payload.ui_actions || payload.uiActions || [],
        interaction: payload.interaction || payload.interaction_request || null
      })
      if (messageHasDisplayContent(assistantMessage)) messages.value = [...messages.value, assistantMessage]
    }
    await loadHistory()
  } catch (error) {
    uni.showToast({ title: error?.message || '发送失败', icon: 'none' })
  } finally {
    sending.value = false
    scrollToBottom()
  }
}

async function sendPrompt(prompt) {
  inputText.value = prompt
  await sendMessage()
}

function handleInput(event) {
  inputText.value = event?.detail?.value ?? event?.target?.value ?? ''
}

function scrollToBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => {
      scrollIntoView.value = 'bottom-anchor'
    })
  })
}

function openTodo() {
  currentMode.value = 'todo'
  activeHistoryId.value = ''
  clearActiveSupplierOrder()
  loadRoleQueue()
}

function openOrderCenter() {
  currentMode.value = 'orderCenter'
  activeHistoryId.value = ''
  clearActiveSupplierOrder()
  loadSupplierOrders()
}

function openOrderStatusQuery() {
  statusQueryDraft.value = ''
  statusShipmentStatus.value = 'all'
  statusQuerySearched.value = false
  orderStatusQueryPopup.value?.open?.('center')
}

function closeOrderStatusQuery() {
  orderStatusQueryPopup.value?.close?.()
}

function changeOrderStatusShipment(event) {
  const index = Number(event?.detail?.value || 0)
  statusShipmentStatus.value = shipmentFilters[index]?.value || 'all'
}

async function submitOrderStatusQuery() {
  orderQueryDraft.value = trimText(statusQueryDraft.value)
  orderQuery.value = orderQueryDraft.value
  shipmentStatus.value = statusShipmentStatus.value || 'all'
  statusQuerySearched.value = true
  statusQueryLoading.value = true
  statusQueryError.value = ''
  statusQueryRows.value = []
  try {
    const res = await supplierResidentAiConversationApi.querySupplierOrderStatus({
      query: orderQuery.value,
      shipmentStatus: shipmentStatus.value,
      pageSize: 50
    })
    if (!success(res)) {
      statusQueryError.value = res?.message || '订单状态查询失败'
      return
    }
    statusQueryRows.value = procurementStatusRows(res.data || {})
  } catch (error) {
    statusQueryError.value = error?.message || '订单状态查询失败'
  } finally {
    statusQueryLoading.value = false
  }
}

function startNewChat() {
  currentMode.value = 'chat'
  activeHistoryId.value = ''
  sessionId.value = ''
  clearActiveSupplierOrder()
  messages.value = []
  inputText.value = ''
}

function openTodoFromDrawer() {
  closeSessionDrawer()
  openTodo()
}

function openOrderCenterFromDrawer() {
  closeSessionDrawer()
  openOrderCenter()
}

function startNewChatFromDrawer() {
  closeSessionDrawer()
  startNewChat()
}

function openSessionDrawer() {
  loadHistory()
  loadProjectSidebarTree()
  drawerPopup.value?.open?.()
}

function closeSessionDrawer() {
  drawerPopup.value?.close?.()
}

function openHistorySession(item) {
  closeSessionDrawer()
  clearActiveSupplierOrder()
  openSession(item.sessionId)
}

function openSessionActions(item = {}) {
  const pinned = isPinnedSessionId(item.sessionId)
  uni.showActionSheet({
    itemList: [pinned ? '取消置顶' : '置顶', '归档', '删除'],
    success: (event) => {
      if (event.tapIndex === 0) toggleSessionPinned(item)
      if (event.tapIndex === 1) archiveSession(item)
      if (event.tapIndex === 2) deleteSession(item)
    }
  })
}

function toggleSessionPinned(item = {}) {
  const id = String(item.sessionId || '')
  if (!id) return
  const current = pinnedSessionIds.value.filter((sessionIdValue) => sessionIdValue !== id)
  const nextPinned = current.length === pinnedSessionIds.value.length
  savePinnedSessionIds(nextPinned ? [id, ...current] : current)
  sessionSummaries.value = [...sessionSummaries.value]
  uni.showToast({ title: nextPinned ? '已置顶' : '已取消置顶', icon: 'none' })
}

function archiveSession(item = {}) {
  uni.showModal({
    title: '归档会话',
    content: `确认归档“${item.title}”？`,
    confirmText: '归档',
    success: async (res) => {
      if (!res.confirm) return
      const response = await supplierResidentAiConversationApi.archiveSession(item.sessionId, true)
      if (!success(response)) {
        uni.showToast({ title: response?.message || '归档会话失败', icon: 'none' })
        return
      }
      savePinnedSessionIds(pinnedSessionIds.value.filter((sessionIdValue) => sessionIdValue !== String(item.sessionId || '')))
      sessionSummaries.value = sessionSummaries.value.filter((session) => firstText(session.sessionId, session.session_id, session.id) !== item.sessionId)
      if (activeHistoryId.value === item.sessionId) startNewChat()
      await loadHistory()
      uni.showToast({ title: '已归档', icon: 'none' })
    }
  })
}

function deleteSession(item) {
  uni.showModal({
    title: '删除会话',
    content: `确认删除“${item.title}”？`,
    success: async (res) => {
      if (!res.confirm) return
      const response = await supplierResidentAiConversationApi.deleteSession(item.sessionId)
      if (!success(response)) {
        uni.showToast({ title: response?.message || '删除会话失败', icon: 'none' })
        return
      }
      savePinnedSessionIds(pinnedSessionIds.value.filter((sessionIdValue) => sessionIdValue !== String(item.sessionId || '')))
      sessionSummaries.value = sessionSummaries.value.filter((session) => firstText(session.sessionId, session.session_id, session.id) !== item.sessionId)
      if (activeHistoryId.value === item.sessionId) startNewChat()
      await loadHistory()
      uni.showToast({ title: '已删除', icon: 'none' })
    }
  })
}

function useSuggestedPrompt(prompt) {
  inputText.value = prompt
}

function applyOrderQuery() {
  orderQuery.value = trimText(orderQueryDraft.value)
  loadSupplierOrders()
}

function changeShipmentStatus(value) {
  shipmentStatus.value = value
  loadSupplierOrders()
}

function toggleGroup(moldNo) {
  expandedGroups.value = { ...expandedGroups.value, [moldNo]: !expandedGroups.value[moldNo] }
}

async function toggleOrderDetails(order) {
  const key = orderKey(order)
  const willExpand = !expandedOrders.value[key]
  expandedOrders.value = { ...expandedOrders.value, [key]: willExpand }
  if (!willExpand || orderDetailsFor(order).length || orderDetailLoading.value[key]) return

  const erpOrderId = supplierOrderErpId(order)
  if (!erpOrderId) {
    orderDetailErrors.value = { ...orderDetailErrors.value, [key]: '缺少订单标识，无法加载明细。' }
    return
  }

  orderDetailLoading.value = { ...orderDetailLoading.value, [key]: true }
  orderDetailErrors.value = { ...orderDetailErrors.value, [key]: '' }
  try {
    const res = await supplierApi.getPurchaseOrder(erpOrderId)
    if (!success(res)) {
      orderDetailErrors.value = { ...orderDetailErrors.value, [key]: res?.message || '加载订单明细失败。' }
      return
    }
    orderDetailCache.value = { ...orderDetailCache.value, [key]: getObject(res.data) }
  } catch (error) {
    orderDetailErrors.value = { ...orderDetailErrors.value, [key]: error?.message || '加载订单明细失败。' }
  } finally {
    orderDetailLoading.value = { ...orderDetailLoading.value, [key]: false }
  }
}

function processDetailMax(item = {}) {
  const remaining = item.remainingQuantity
  return remaining !== undefined && remaining !== null && remaining !== ''
    ? Math.max(toNumber(remaining), 0)
    : Math.max(toNumber(item.quantity), 0)
}

function resetOrderProcess() {
  processOrder.value = {}
  processAvailableDetails.value = []
  processShipmentRecords.value = []
  processShipmentLoading.value = false
  processDetailsExpanded.value = true
  processDestinations.value = []
  processSelectedDestinationKey.value = ''
  processForm.value = { logisticsNo: '', expectedArrivalTime: '', remark: '', receiverAddress: '' }
  orderProcessReadonly.value = false
}

function closeOrderProcess() {
  if (orderProcessSubmitting.value) return
  orderProcessPopup.value?.close?.()
}

async function loadProcessAvailableDetails() {
  const destinationKey = processSelectedDestinationKey.value
  const erpOrderId = supplierOrderErpId(processOrder.value)
  const targetOrderNo = orderNo(processOrder.value)
  if (!destinationKey || !erpOrderId) {
    processAvailableDetails.value = []
    return
  }
  const currentMap = new Map(processAvailableDetails.value.map((item) => [String(item.id), item]))
  processDetailsLoading.value = true
  try {
    const response = await supplierApi.listAvailableDeliveryDetails({
      destinationKey,
      orderId: erpOrderId,
      q: targetOrderNo,
      limit: 500
    })
    if (!success(response)) {
      processAvailableDetails.value = []
      uni.showToast({ title: response?.message || '加载可发物料失败', icon: 'none' })
      return
    }
    let rows = normalizeList(response)
    rows = rows.filter((item) => {
      const itemOrderId = firstText(item.orderId, item.order_id, item.purchaseOrderId, item.purchase_order_id)
      const itemOrderNo = firstText(item.orderNo, item.order_no, item.purchaseOrderNo, item.purchase_order_no)
      return itemOrderId === erpOrderId || itemOrderNo === targetOrderNo
    })
    if (isSupplierReplacementTask(processOrder.value)) {
      rows = rows.filter(isReplacementProcessDetail)
      if (!rows.length) rows = replacementProcessFallbackDetails(processOrder.value)
    }
    processAvailableDetails.value = rows
      .map((item) => normalizeProcessDetail(item, currentMap.get(String(item.orderDetailId ?? item.order_detail_id ?? item.id))))
      .filter((item) => processDetailMax(item) > 0)
    syncProcessReceiverAddress()
  } catch (error) {
    processAvailableDetails.value = []
    uni.showToast({ title: error?.message || '加载可发物料失败', icon: 'none' })
  } finally {
    processDetailsLoading.value = false
  }
}

async function loadProcessShipmentRecords(order = processOrder.value) {
  const erpOrderId = supplierOrderErpId(order)
  processShipmentRecords.value = supplierOrderDeliveryRows(order)
  if (!erpOrderId) return
  processShipmentLoading.value = true
  try {
    const response = await supplierApi.listDeliveries({ purchaseOrderId: erpOrderId, pageNum: 1, pageSize: 100 })
    if (!success(response)) throw new Error(response?.message || '读取发货记录失败')
    const records = normalizeList(response).map(getObject).filter((item) => Object.keys(item).length)
    if (records.length) processShipmentRecords.value = records
  } catch (error) {
    console.warn('[supplier-ai] load process shipment history ignored:', error?.message || error)
  } finally {
    processShipmentLoading.value = false
  }
}

function sameSupplierPurchaseOrder(left = {}, rightNo = '') {
  const expectedNo = trimText(rightNo)
  if (!expectedNo || expectedNo === '-') return false
  return trimText(orderNo(left)) === expectedNo
    || trimText(firstText(left.orderNo, left.order_no, left.purchaseOrderNo, left.purchase_order_no)) === expectedNo
}

async function resolveSupplierShipmentOrder(order = {}) {
  if (supplierOrderErpId(order)) return getObject(order)
  const targetOrderNo = orderNo(order)
  if (!targetOrderNo || targetOrderNo === '-') return getObject(order)
  try {
    const response = await supplierApi.listPurchaseOrders({
      q: targetOrderNo,
      orderNo: targetOrderNo,
      purchaseOrderNo: targetOrderNo,
      pageNum: 1,
      pageSize: 10,
      limit: 10
    })
    if (!success(response)) return getObject(order)
    const rows = normalizeList(response)
    const matched = rows.find((row) => sameSupplierPurchaseOrder(row, targetOrderNo)) || rows[0]
    return matched ? { ...getObject(order), ...getObject(matched) } : getObject(order)
  } catch (error) {
    console.warn('[supplier-ai] resolve shipment order ignored:', error)
    return getObject(order)
  }
}

async function loadSupplierPurchaseOrderForAction(order = {}) {
  const resolvedOrder = await resolveSupplierShipmentOrder(order)
  const erpOrderId = supplierOrderErpId(resolvedOrder)
  if (!erpOrderId) throw new Error('缺少采购订单标识')
  const response = await supplierApi.getPurchaseOrder(erpOrderId)
  if (!success(response)) throw new Error(response?.message || '加载订单详情失败')
  return {
    erpOrderId,
    order: { ...getObject(order), ...getObject(resolvedOrder), ...getObject(response.data) }
  }
}

async function openOrderPreview(order = {}) {
  if (orderPreviewLoading.value) return
  orderPreviewLoading.value = true
  try {
    const detail = await loadLatestOrderDeliveryDetail(order)
    if (!Object.keys(getObject(detail)).length) throw new Error('未找到当前订单的 ERP 发货单')
    await openDeliveryPreview(detail, order)
  } catch (error) {
    uni.showToast({ title: error?.message || '发货单预览加载失败', icon: 'none' })
  } finally {
    orderPreviewLoading.value = false
  }
}

async function openDeliveryPreview(delivery = {}, order = {}) {
  if (deliveryPreviewLoading.value) return
  closeDeliveryPreview(false)
  deliveryPreviewSourceOrder.value = getObject(order)
  deliveryPreviewDetail.value = {}
  deliveryPreviewError.value = ''
  deliveryPreviewQrImage.value = ''
  deliveryPreviewLoading.value = true
  await nextTick()
  deliveryPreviewPopup.value?.open?.('center')
  try {
    const detail = await loadSupplierDeliveryDetail(delivery)
    if (!Object.keys(getObject(detail)).length) throw new Error('未找到当前订单的 ERP 发货单')
    deliveryPreviewDetail.value = getObject(detail)
    const url = supplierDeliveryQrContent(detail, {
      ...getObject(order),
      purchaseOrderId: supplierOrderErpId(order)
    })
    deliveryPreviewQrImage.value = await buildDeliveryQrImage(url)
  } catch (error) {
    deliveryPreviewError.value = error?.message || '发货单预览加载失败'
    uni.showToast({ title: deliveryPreviewError.value, icon: 'none' })
  } finally {
    deliveryPreviewLoading.value = false
  }
}

function supplierOrderDeliveryRows(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const candidates = [
    order.lastShipment,
    order.lastDelivery,
    order.latestShipment,
    order.latestDelivery,
    order.delivery,
    order.shipment,
    payload.lastShipment,
    payload.lastDelivery,
    payload.latestShipment,
    payload.latestDelivery,
    payload.delivery,
    payload.shipment,
    nestedPayload.lastShipment,
    nestedPayload.lastDelivery,
    nestedPayload.latestShipment,
    nestedPayload.latestDelivery,
    nestedPayload.delivery,
    nestedPayload.shipment,
    ...getArray(order.shipments),
    ...getArray(order.deliveries),
    ...getArray(payload.shipments),
    ...getArray(payload.deliveries),
    ...getArray(nestedPayload.shipments),
    ...getArray(nestedPayload.deliveries)
  ]
  return candidates.map(getObject).filter((item) => Object.keys(item).length)
}

function supplierDeliveryUniqueKey(delivery = {}, index = 0) {
  return firstText(
    supplierExportDeliveryId(delivery),
    deliveryId(delivery),
    delivery.deliveryNo,
    delivery.delivery_no,
    delivery.shipmentNo,
    delivery.shipment_no,
    `delivery:${index}`
  )
}

function uniqueSupplierDeliveries(rows = []) {
  const seen = new Set()
  const deliveries = []
  rows.map(getObject).filter((item) => Object.keys(item).length).forEach((delivery, index) => {
    const key = supplierDeliveryUniqueKey(delivery, index)
    if (seen.has(key)) return
    seen.add(key)
    deliveries.push(delivery)
  })
  return deliveries
}

async function loadOrderDeliveryRows(order = {}) {
  const resolvedOrder = await resolveSupplierShipmentOrder(order)
  const mergedOrder = { ...getObject(order), ...getObject(resolvedOrder) }
  const rows = [...supplierOrderDeliveryRows(mergedOrder)]
  const erpOrderId = supplierOrderErpId(mergedOrder)
  if (erpOrderId) {
    const seen = new Set()
    rows.forEach((item, index) => seen.add(supplierDeliveryUniqueKey(item, index)))
    let fetchedCount = 0
    for (let pageNum = 1; ; pageNum += 1) {
      const response = await supplierApi.listDeliveries({ purchaseOrderId: erpOrderId, pageNum, pageSize: 100 })
      if (!success(response)) throw new Error(response?.message || '读取发货记录失败，请重试')
      const page = normalizeList(response).map(getObject).filter((item) => Object.keys(item).length)
      if (!page.length) break
      fetchedCount += page.length
      const fresh = page.filter((item, index) => {
        const key = supplierDeliveryUniqueKey(item, index)
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      rows.push(...fresh)
      const total = Number(response.total ?? response.data?.total)
      if ((Number.isFinite(total) && fetchedCount >= total) || (!Number.isFinite(total) && page.length < 100)) break
    }
  }
  return uniqueSupplierDeliveries(rows)
}

function closeDeliveryList() {
  deliveryListPopup.value?.close?.()
}

async function openDeliveryList(order = {}) {
  if (deliveryListLoading.value) return
  deliveryListOrder.value = getObject(order)
  deliveryListRows.value = uniqueSupplierDeliveries(supplierOrderDeliveryRows(order))
  deliveryListError.value = ''
  deliveryListLoading.value = true
  await nextTick()
  deliveryListPopup.value?.open?.('center')
  try {
    deliveryListRows.value = await loadOrderDeliveryRows(order)
  } catch (error) {
    deliveryListError.value = error?.message || '读取发货单列表失败'
    if (!deliveryListRows.value.length) {
      uni.showToast({ title: deliveryListError.value, icon: 'none' })
    }
  } finally {
    deliveryListLoading.value = false
  }
}

function deliveryListRowKey(delivery = {}, index = 0) {
  return supplierDeliveryUniqueKey(delivery, index)
}

function deliveryListNo(delivery = {}) {
  return firstText(delivery.deliveryNo, delivery.delivery_no, delivery.shipmentNo, delivery.shipment_no, delivery.id, '-')
}

function deliveryListDate(delivery = {}) {
  return deliveryPreviewDateTime(delivery, 'deliveryTime', 'delivery_time', 'shippedAt', 'shipped_at', 'createdAt', 'created_at')
}

function deliveryListDetailCount(delivery = {}) {
  const count = Number(firstText(delivery.detailCount, delivery.detail_count, delivery.itemCount, delivery.item_count))
  if (Number.isFinite(count) && count >= 0) return Math.trunc(count)
  return deliveryPreviewDetailRows(delivery).length
}

function deliveryListQuantity(delivery = {}) {
  const quantity = firstText(delivery.deliveryQty, delivery.delivery_qty, delivery.quantity, delivery.totalQuantity, delivery.total_quantity)
  if (quantity) return displayQuantity(quantity)
  return displayQuantity(deliveryPreviewDetailRows(delivery).reduce((sum, detail) => sum + toNumber(detail.deliveryQty ?? detail.delivery_qty ?? detail.quantity), 0))
}

function deliveryListExpectedArrival(delivery = {}) {
  return deliveryPreviewDateTime(delivery, 'expectedArrivalTime', 'expected_arrival_time', 'expectedArrivalAt', 'expected_arrival_at')
}

function deliveryListLogisticsNo(delivery = {}) {
  return deliveryPreviewValue(delivery, 'logisticsNo', 'logistics_no', 'trackingNo', 'tracking_no')
}

function deliveryId(delivery = {}) {
  return firstText(delivery.id, delivery.deliveryId, delivery.delivery_id, delivery.supplierDeliveryId, delivery.supplier_delivery_id)
}

function deliveryQrVersion(delivery = {}) {
  const version = Number(firstText(delivery.qrVersion, delivery.qr_version, delivery.version, 1))
  return Number.isInteger(version) && version > 0 ? version : 1
}

function deliveryQrRawUrl(delivery = {}) {
  const direct = firstText(delivery.qrCodeUrl, delivery.qr_code_url, delivery.qrcodeUrl, delivery.qrcode_url)
  if (direct) return direct
  const token = firstText(delivery.qrToken, delivery.qr_token, delivery.token)
  if (!token) return ''
  return `/scan/supplier-delivery?token=${encodeURIComponent(token)}&version=${deliveryQrVersion(delivery)}`
}

function deliveryPreviewRawValue(source = {}, ...keys) {
  return firstText(...keys.map((key) => getObject(source)[key]))
}

function deliveryPreviewValue(source = {}, ...keys) {
  return deliveryPreviewRawValue(source, ...keys) || '-'
}

function deliveryPreviewDateTime(source = {}, ...keys) {
  const value = firstText(...keys.map((key) => getObject(source)[key]))
  return value ? formatDateTimeText(value) : '-'
}

function deliveryPreviewStatus(delivery = {}) {
  const status = firstText(delivery.status, delivery.statusCode, delivery.status_code).toLowerCase()
  const arrivalStatus = firstText(delivery.arrivalStatus, delivery.arrival_status).toLowerCase()
  if (status === 'cancelled' || arrivalStatus === 'cancelled') return '已取消'
  if (arrivalStatus === 'arrival_rejected') return '已拒收'
  if (status === 'received' || arrivalStatus === 'arrival_confirmed') return '已收货'
  if (status === 'partial_received' || arrivalStatus === 'partial_arrival_confirmed') return '部分收货'
  return firstText(delivery.statusLabel, delivery.status_label, delivery.deliveryStatusLabel, delivery.delivery_status_label, '已发货')
}

function deliveryPreviewDestinationText(delivery = {}) {
  const destination = firstText(delivery.receiveSiteName, delivery.receive_site_name, delivery.receiverPartnerName, delivery.receiver_partner_name)
  const address = firstText(delivery.receiverAddress, delivery.receiver_address)
  return [destination, address].filter(Boolean).join(' · ') || '-'
}

function deliveryPreviewDetailRows(delivery = {}) {
  return [
    ...getArray(delivery.detailList),
    ...getArray(delivery.detail_list),
    ...getArray(delivery.details),
    ...getArray(delivery.rows),
    ...getArray(delivery.items)
  ].map(getObject).filter((item) => Object.keys(item).length)
}

function deliveryPreviewDetailKey(detail = {}, index = 0) {
  return firstText(
    detail.id,
    detail.deliveryDetailId,
    detail.delivery_detail_id,
    detail.purchaseOrderDetailId,
    detail.purchase_order_detail_id,
    detail.materialNo,
    detail.material_no,
    `delivery-detail:${index}`
  )
}

function deliveryPreviewDetailValue(detail = {}, ...keys) {
  return firstText(...keys.map((key) => getObject(detail)[key])) || '-'
}

function deliveryPreviewQuantity(detail = {}, ...keys) {
  const value = firstText(...keys.map((key) => getObject(detail)[key]))
  return value ? displayQuantity(value) : '0'
}

function qrFileSystemCall(fileSystem, method, options) {
  return new Promise((resolve, reject) => {
    fileSystem[method]({
      ...options,
      success: resolve,
      fail: reject
    })
  })
}

function releaseDeliveryQrImage(filePath = '') {
  const wechat = globalThis.wx
  const userDataPath = wechat?.env?.USER_DATA_PATH
  if (!userDataPath || !String(filePath).startsWith(`${userDataPath}/`)) return
  const fileSystem = uni.getFileSystemManager?.() || wechat?.getFileSystemManager?.()
  fileSystem?.unlink?.({ filePath, fail: () => {} })
}

const deliveryQrDataUrlCache = new Map()

async function buildDeliveryQrImage(url = '') {
  const text = trimText(url)
  if (!text) return ''
  const cachedDataUrl = deliveryQrDataUrlCache.get(text)
  if (cachedDataUrl) return cachedDataUrl
  try {
    const qr = qrcodeGenerator(0, 'M')
    qr.addData(text)
    qr.make()
    const dataUrl = qr.createDataURL(7, 8)
    if (deliveryQrDataUrlCache.size >= 20) {
      deliveryQrDataUrlCache.delete(deliveryQrDataUrlCache.keys().next().value)
    }
    deliveryQrDataUrlCache.set(text, dataUrl)
    const wechat = globalThis.wx
    const fileSystem = uni.getFileSystemManager?.() || wechat?.getFileSystemManager?.()
    const userDataPath = wechat?.env?.USER_DATA_PATH
    if (!fileSystem || !userDataPath) return dataUrl
    const matched = dataUrl.match(/^data:image\/([a-z0-9.+-]+);base64,(.+)$/i)
    if (!matched) return dataUrl
    const extension = matched[1].toLowerCase() === 'jpeg' ? 'jpg' : matched[1].toLowerCase()
    const filePath = `${userDataPath}/supplier-delivery-qr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`
    try {
      await qrFileSystemCall(fileSystem, 'writeFile', {
        filePath,
        data: matched[2],
        encoding: 'base64'
      })
      return filePath
    } catch (error) {
      console.warn('[supplier-ai] persist delivery qr image ignored, using data URL:', error?.message || error)
      return dataUrl
    }
  } catch (error) {
    console.warn('[supplier-ai] build delivery qr image ignored:', error?.message || error)
    return ''
  }
}

async function loadSupplierDeliveryDetail(delivery = {}) {
  const source = getObject(delivery)
  const id = supplierExportDeliveryId(source) || deliveryId(source)
  if (!id) return source
  const detailResponse = await supplierApi.getDelivery(id)
  if (!success(detailResponse)) throw new Error(detailResponse?.message || '读取发货单详情失败，请重试')
  return { ...source, ...getObject(detailResponse.data) }
}

async function loadLatestOrderDeliveryDetail(order = {}) {
  let rows = []
  if (typeof loadOrderDeliveryRows === 'function') {
    rows = await loadOrderDeliveryRows(order)
  } else {
    const resolvedOrder = await resolveSupplierShipmentOrder(order)
    const erpOrderId = supplierOrderErpId(resolvedOrder)
    rows = typeof supplierDeliveryExportBatches === 'function'
      ? supplierDeliveryExportBatches({ ...getObject(order), ...getObject(resolvedOrder) })
      : []
    if (erpOrderId) {
      rows = []
      let fetchedCount = 0
      for (let pageNum = 1; ; pageNum += 1) {
        const response = await supplierApi.listDeliveries({ purchaseOrderId: erpOrderId, pageNum, pageSize: 100 })
        if (!success(response)) throw new Error(response?.message || '读取发货记录失败，请重试')
        const page = normalizeList(response)
        if (!page.length) break
        fetchedCount += page.length
        rows.push(...page)
        const total = Number(response.total ?? response.data?.total)
        if ((Number.isFinite(total) && fetchedCount >= total) || (!Number.isFinite(total) && page.length < 100)) break
      }
    }
  }
  const delivery = latestSupplierDelivery(rows)
  if (!delivery) return {}
  if (typeof loadSupplierDeliveryDetail === 'function') return loadSupplierDeliveryDetail(delivery)
  const id = supplierExportDeliveryId(delivery)
  if (!id) return getObject(delivery)
  const detailResponse = await supplierApi.getDelivery(id)
  if (!success(detailResponse)) throw new Error(detailResponse?.message || '读取发货单详情失败，请重试')
  return { ...getObject(delivery), ...getObject(detailResponse.data) }
}

function closeDeliveryQr() {
  releaseDeliveryQrImage(deliveryQrImage.value)
  deliveryQrImage.value = ''
  deliveryQrPopup.value?.close?.()
}

function closeDeliveryPreview(closePopup = true) {
  releaseDeliveryQrImage(deliveryPreviewQrImage.value)
  deliveryPreviewQrImage.value = ''
  deliveryPreviewError.value = ''
  if (closePopup) deliveryPreviewPopup.value?.close?.()
}

async function exportDeliveryPreviewExcel() {
  if (deliveryPreviewLoading.value) return
  await exportOrderExcel(deliveryPreviewSourceOrder.value, deliveryPreviewDetail.value)
}

function printDeliveryPreview() {
  uni.showToast({ title: '请前往 Web 端进行打印', icon: 'none' })
}

async function openOrderDeliveryQr(order = {}) {
  if (deliveryQrLoading.value) return
  try {
    const detail = await loadLatestOrderDeliveryDetail(order)
    await openDeliveryQr(detail, order)
  } catch (error) {
    uni.showToast({ title: error?.message || '加载发货二维码失败', icon: 'none' })
  }
}

async function openDeliveryQr(delivery = {}, order = {}) {
  if (deliveryQrLoading.value) return
  deliveryQrDetail.value = getObject(order)
  deliveryQrUrl.value = ''
  releaseDeliveryQrImage(deliveryQrImage.value)
  deliveryQrImage.value = ''
  deliveryQrLoading.value = true
  await nextTick()
  deliveryQrPopup.value?.open?.('center')
  try {
    const detail = await loadSupplierDeliveryDetail(delivery)
    deliveryQrDetail.value = { ...getObject(order), ...detail }
    const url = supplierDeliveryQrContent(detail, {
      ...getObject(order),
      purchaseOrderId: supplierOrderErpId(order)
    })
    deliveryQrUrl.value = url
    deliveryQrImage.value = await buildDeliveryQrImage(url)
    if (!url) {
      const title = !supplierDeliveryScanOrigin()
        ? '未配置 ERP Web 扫码地址'
        : (!deliveryQrRawUrl(detail) ? '当前发货单暂未返回二维码信息' : '二维码链接生成失败')
      uni.showToast({ title, icon: 'none' })
    }
  } catch (error) {
    uni.showToast({ title: error?.message || '加载发货二维码失败', icon: 'none' })
  } finally {
    deliveryQrLoading.value = false
  }
}

async function openExportedSupplierOrderFile(file) {
  await openSupplierDeliveryExcel(file)
}

async function retrySupplierExportOpen() {
  if (orderExporting.value || !supplierExportRetryFile.value) return
  orderExporting.value = true
  try {
    await openExportedSupplierOrderFile(supplierExportRetryFile.value)
    supplierExportOpenError.value = ''
    supplierExportRetryFile.value = null
  } catch (error) {
    supplierExportOpenError.value = error?.message || 'Excel 打开失败，请重试'
  } finally {
    orderExporting.value = false
  }
}

async function exportOrderExcel(order = {}, previewDelivery = null) {
  if (orderExporting.value) return
  orderExporting.value = true
  uni.showLoading({ title: '正在导出', mask: true })
  try {
    // Preview export must use exactly the document currently displayed.
    const delivery = previewDelivery === null ? await loadLatestOrderDeliveryDetail(order) : previewDelivery
    const id = supplierExportDeliveryId(delivery)
    if (!id) throw new Error('当前没有可导出的发货记录')
    const response = await supplierApi.downloadDeliveryExport(id)
    const file = await prepareSupplierDeliveryExcel(response, delivery)
    supplierExportRetryFile.value = { ...file, orderKey: orderKey(order) }
    supplierExportOpenError.value = ''
    uni.hideLoading()
    try {
      await openExportedSupplierOrderFile(file)
      supplierExportRetryFile.value = null
      if (file.persistenceError) {
        uni.showToast({ title: '文件已打开，未能保留副本', icon: 'none', duration: 3000 })
      }
    } catch (error) {
      const persistenceHint = file.persistenceError ? `；${file.persistenceError}` : ''
      supplierExportOpenError.value = `${error?.message || 'Excel 已生成，但打开失败，请重新打开'}${persistenceHint}`
      uni.showToast({ title: '文件已生成，打开失败，可重新打开', icon: 'none', duration: 3000 })
    }
  } catch (error) {
    uni.showToast({ title: error?.message || '发货单导出失败，请重试', icon: 'none', duration: 3000 })
  } finally {
    uni.hideLoading()
    orderExporting.value = false
  }
}

async function openShipmentRegistration(order) {
  if (orderProcessLoading.value) return
  resetOrderProcess()
  processOrder.value = getObject(order)
  orderProcessLoading.value = true
  await nextTick()
  orderProcessPopup.value?.open?.('center')
  try {
    const resolvedOrder = await resolveSupplierShipmentOrder(order)
    const erpOrderId = supplierOrderErpId(resolvedOrder)
    if (!erpOrderId) {
      uni.showToast({ title: '未找到可登记发货的采购订单', icon: 'none' })
      return
    }
    const [orderResponse, destinationResponse] = await Promise.all([
      supplierApi.getPurchaseOrder(erpOrderId),
      supplierApi.listAvailableDeliveryDestinations({ orderId: erpOrderId, limit: 500 })
    ])
    if (!success(orderResponse)) {
      uni.showToast({ title: orderResponse?.message || '加载订单详情失败', icon: 'none' })
      return
    }
    processOrder.value = { ...getObject(order), ...getObject(resolvedOrder), ...getObject(orderResponse.data) }
    processDestinations.value = success(destinationResponse)
      ? normalizeList(destinationResponse).map(normalizeProcessDestination).filter((item) => item.key)
      : []
    processSelectedDestinationKey.value = processDestinations.value[0]?.key || ''
    syncProcessReceiverAddress()
    void loadProcessShipmentRecords(processOrder.value)
    if (!success(destinationResponse)) {
      uni.showToast({ title: destinationResponse?.message || '加载收货点失败', icon: 'none' })
    }
  } catch (error) {
    uni.showToast({ title: error?.message || '加载订单处理信息失败', icon: 'none' })
  } finally {
    orderProcessLoading.value = false
  }
  await loadProcessAvailableDetails()
}

async function openAiShipmentRegistration(order = activeSupplierOrderView.value) {
  acceptanceSheet.value?.close?.()
  await nextTick()
  await openShipmentRegistration(order)
}

async function changeProcessDestination(event) {
  const index = Number(event?.detail?.value ?? 0)
  processSelectedDestinationKey.value = processDestinations.value[index]?.key || ''
  processAvailableDetails.value = []
  syncProcessReceiverAddress()
  await loadProcessAvailableDetails()
}

function toggleProcessDetail(item) {
  const max = processDetailMax(item)
  item.selected = !item.selected
  if (item.selected && toNumber(item.deliveryQty) <= 0) item.deliveryQty = max
}

function changeProcessDetailQty(item, event) {
  const max = processDetailMax(item)
  item.deliveryQty = Math.min(Math.max(toNumber(event?.detail?.value), 0), max)
  item.selected = item.deliveryQty > 0
}

function selectAllProcessDetails() {
  processAvailableDetails.value.forEach((item) => {
    item.selected = true
    item.deliveryQty = processDetailMax(item)
  })
}

function clearProcessDetails() {
  processAvailableDetails.value.forEach((item) => {
    item.selected = false
    item.deliveryQty = 0
  })
}

function toggleProcessDetails() {
  processDetailsExpanded.value = !processDetailsExpanded.value
}

async function submitOrderShipment() {
  if (orderProcessSubmitting.value) return
  const destination = processSelectedDestination.value
  if (!destination) {
    uni.showToast({ title: '请先选择本次发货的收货点', icon: 'none' })
    return
  }
  const selected = processAvailableDetails.value.filter((item) => item.selected && toNumber(item.deliveryQty) > 0)
  if (!selected.length) {
    uni.showToast({ title: '请选择本次发货的物料', icon: 'none' })
    return
  }
  const invalid = selected.find((item) => toNumber(item.deliveryQty) > processDetailMax(item))
  if (invalid) {
    uni.showToast({ title: `${invalid.materialName} 的发货数量超过可发数量`, icon: 'none' })
    return
  }
  const payload = {
    receiveMode: destination.receiveMode,
    receiveSiteId: destination.receiveSiteId,
    receiveSiteName: destination.receiveSiteName,
    receiveSiteType: destination.receiveSiteType,
    receiverPartnerId: destination.receiverPartnerId,
    receiverPartnerName: destination.receiverPartnerName,
    receiverAddress: trimText(processForm.value.receiverAddress) || destination.receiverAddress,
    detailList: selected.map((item) => ({
      purchaseOrderId: item.orderId || supplierOrderErpId(processOrder.value),
      purchaseOrderDetailId: item.id,
      receiveMode: item.receiveMode || destination.receiveMode,
      receiveSiteId: item.receiveSiteId ?? destination.receiveSiteId,
      sourceDirectDeliveryId: item.sourceDirectDeliveryId,
      deliveryQty: Number(toNumber(item.deliveryQty).toFixed(3))
    }))
  }
  if (trimText(processForm.value.logisticsNo)) payload.logisticsNo = trimText(processForm.value.logisticsNo)
  if (trimText(processForm.value.expectedArrivalTime)) payload.expectedArrivalTime = trimText(processForm.value.expectedArrivalTime)
  if (trimText(processForm.value.remark)) payload.remark = trimText(processForm.value.remark)
  if (isSupplierReplacementTask(processOrder.value)) {
    const selectedDetailIds = new Set(selected.map((item) => String(item.id)))
    const optionExceptionIds = selected.flatMap(processReplacementExceptionIds)
    const taskExceptionIds = supplierOrderActiveReplacementRecords(processOrder.value)
      .filter((record) => selectedDetailIds.has(firstText(
        record.purchaseOrderDetailId,
        record.purchase_order_detail_id,
        record.orderDetailId,
        record.order_detail_id,
        record.deliveryDetailId,
        record.delivery_detail_id
      )))
      .map((record) => Number(firstText(record.id, record.exceptionId, record.exception_id)))
      .filter((value) => Number.isInteger(value) && value > 0)
    payload.replacementExceptionIds = [...new Set([...optionExceptionIds, ...taskExceptionIds])]
    if (!payload.replacementExceptionIds.length) {
      uni.showToast({ title: '补发记录未同步，请刷新后重试', icon: 'none' })
      return
    }
  }

  orderProcessSubmitting.value = true
  try {
    const response = await supplierApi.addDelivery(payload)
    if (!success(response)) {
      uni.showToast({ title: response?.message || '登记发货失败', icon: 'none' })
      return
    }
    orderProcessPopup.value?.close?.()
    uni.showToast({ title: '发货登记成功', icon: 'success' })
    await loadSupplierOrders()
  } catch (error) {
    uni.showToast({ title: error?.message || '登记发货失败', icon: 'none' })
  } finally {
    orderProcessSubmitting.value = false
  }
}

function defaultSupplierOrderExceptionForm() {
  return {
    actionTargetId: '',
    orderSupplierId: '',
    purchaseOrderId: '',
    purchaseOrderNo: '',
    requestNo: '',
    projectNo: '',
    moldNo: '',
    partNo: '',
    affectedResource: '',
    affectedQty: '',
    unit: '件',
    ownerDept: '',
    type: 'purchase_delay',
    level: 'normal',
    supplierCode: '',
    supplierName: '',
    deliveryDate: '',
    requestedDeliveryDate: '',
    description: ''
  }
}

function supplierOrderExceptionTargetId(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  return firstText(
    order.actionTargetId,
    order.action_target_id,
    order.orderSupplierId,
    order.order_supplier_id,
    payload.actionTargetId,
    payload.action_target_id,
    payload.orderSupplierId,
    payload.order_supplier_id,
    nestedPayload.actionTargetId,
    nestedPayload.action_target_id,
    nestedPayload.orderSupplierId,
    nestedPayload.order_supplier_id,
    supplierOrderId(order)
  )
}

function supplierOrderFirstDetail(order = {}) {
  return supplierOrderDetails(order)[0] || {}
}

function supplierOrderRequestNo(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
  const detail = supplierOrderFirstDetail(order)
  return firstText(
    order.requestNo,
    order.request_no,
    payload.requestNo,
    payload.request_no,
    nestedPayload.requestNo,
    nestedPayload.request_no,
    erpItem.requestNo,
    erpItem.request_no,
    detail.requestNo,
    detail.request_no
  )
}

function supplierOrderDeliveryDate(order = {}) {
  const payload = supplierOrderPayload(order)
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
  return firstText(
    order.requiredDeliveryDate,
    order.required_delivery_date,
    order.deliveryDate,
    order.delivery_date,
    payload.requiredDeliveryDate,
    payload.required_delivery_date,
    payload.deliveryDate,
    payload.delivery_date,
    nestedPayload.requiredDeliveryDate,
    nestedPayload.required_delivery_date,
    erpItem.requiredDeliveryDate,
    erpItem.required_delivery_date,
    erpItem.deliveryDate,
    erpItem.delivery_date
  )
}

function supplierOrderExceptionMaterialOption(detail = {}) {
  const materialNo = firstText(detailMaterialNo(detail), detail.partNo, detail.part_no)
  if (!materialNo || materialNo === '-') return null
  const materialName = firstText(detailMaterialName(detail), detail.partName, detail.part_name)
  const quantity = firstText(detailQuantity(detail), detail.quantity, detail.orderQuantity, detail.order_quantity)
  return {
    label: [materialNo, materialName].filter((item) => item && item !== '-').join(' / ') || materialNo,
    value: materialNo,
    quantity,
    affectedResource: materialName && materialName !== '-' ? materialName : materialNo,
    unit: firstText(detailUnit(detail), detail.unit)
  }
}

function supplierOrderExceptionMaterialRows(order = {}) {
  const seen = new Set()
  return supplierOrderDetails(order).flatMap((detail) => {
    const option = supplierOrderExceptionMaterialOption(detail)
    if (!option) return []
    const key = option.value.toUpperCase()
    if (seen.has(key)) return []
    seen.add(key)
    return [option]
  })
}

function buildSupplierOrderExceptionForm(order = {}) {
  const detail = supplierOrderFirstDetail(order)
  const materialOption = supplierOrderExceptionMaterialOption(detail)
  const supplierName = supplierOrderSupplierName(order)
  const purchaseOrderNo = orderNo(order)
  const deliveryDate = supplierOrderDeliveryDate(order)
  const moldNo = supplierOrderGroupTitle(order)
  const projectNo = supplierOrderProjectNo(order, moldNo)
  const actionTargetId = supplierOrderExceptionTargetId(order)
  return {
    ...defaultSupplierOrderExceptionForm(),
    actionTargetId,
    orderSupplierId: actionTargetId,
    purchaseOrderId: supplierOrderErpId(order),
    purchaseOrderNo,
    requestNo: supplierOrderRequestNo(order),
    projectNo: projectNo === '未标明项目' ? '' : projectNo,
    moldNo: moldNo === '-' ? '' : moldNo,
    partNo: materialOption?.value || '',
    affectedResource: materialOption?.affectedResource || '',
    affectedQty: materialOption?.quantity || '',
    unit: materialOption?.unit || '件',
    ownerDept: supplierName,
    supplierName,
    supplierCode: firstText(order.supplierCode, order.supplier_code, supplierOrderPayload(order).supplierCode, supplierOrderPayload(order).supplier_code),
    deliveryDate,
    requestedDeliveryDate: deliveryDate,
    description: `供应商「${supplierName || '当前供应商'}」反馈采购单 ${purchaseOrderNo} 存在交付异常，请采购协同处理。`
  }
}

async function resolveSupplierExceptionOrder(order = {}) {
  const original = getObject(order)
  let resolved = original
  try {
    resolved = await resolveSupplierShipmentOrder(original)
  } catch (error) {
    console.warn('[supplier-ai] resolve exception order ignored:', error)
  }
  const erpOrderId = supplierOrderErpId(resolved)
  if (!erpOrderId || supplierOrderDetails(resolved).length) return { ...resolved, ...preserveSupplierOrderBinding(original, resolved) }
  const detailRes = await supplierApi.getPurchaseOrder(erpOrderId)
  if (!success(detailRes)) return { ...resolved, ...preserveSupplierOrderBinding(original, resolved) }
  return {
    ...resolved,
    ...getObject(detailRes.data),
    ...preserveSupplierOrderBinding(original, resolved)
  }
}

function preserveSupplierOrderBinding(original = {}, resolved = {}) {
  const actionTargetId = supplierOrderExceptionTargetId(original) || supplierOrderExceptionTargetId(resolved)
  return {
    actionTargetId,
    orderSupplierId: actionTargetId || firstText(resolved.orderSupplierId, resolved.order_supplier_id),
    supplierOrderId: actionTargetId || firstText(resolved.supplierOrderId, resolved.supplier_order_id)
  }
}

async function openSupplierOrderExceptionReport(order) {
  const targetOrderId = supplierOrderExceptionTargetId(order)
  if (!targetOrderId || exceptionOpening.value) {
    if (!targetOrderId) uni.showToast({ title: '缺少供应商订单绑定，无法发起异常上报', icon: 'none' })
    return
  }
  exceptionOpening.value = true
  supplierOrderExceptionError.value = ''
  supplierOrderExceptionSuccess.value = ''
  uni.showLoading({ title: '加载异常上报', mask: true })
  try {
    const resolvedOrder = await resolveSupplierExceptionOrder(order)
    supplierOrderExceptionOrder.value = resolvedOrder
    supplierOrderExceptionMaterialOptions.value = supplierOrderExceptionMaterialRows(resolvedOrder)
    supplierOrderExceptionForm.value = buildSupplierOrderExceptionForm(resolvedOrder)
    supplierOrderExceptionSelectedParts.value = supplierOrderExceptionForm.value.partNo ? [supplierOrderExceptionForm.value.partNo] : []
    exceptionTypeIndex.value = Math.max(exceptionTypeOptions.findIndex((item) => item.value === supplierOrderExceptionForm.value.type), 0)
    exceptionLevelIndex.value = Math.max(exceptionLevelOptions.findIndex((item) => item.value === supplierOrderExceptionForm.value.level), 0)
    supplierOrderExceptionPopup.value?.open?.()
  } catch (error) {
    uni.showToast({ title: error?.message || '异常上报表单加载失败', icon: 'none' })
  } finally {
    uni.hideLoading()
    exceptionOpening.value = false
  }
}

function closeSupplierOrderExceptionReport() {
  supplierOrderExceptionPopup.value?.close?.()
}

function onExceptionTypeChange(event) {
  const index = Number(event.detail?.value || 0)
  exceptionTypeIndex.value = index
  supplierOrderExceptionForm.value = {
    ...supplierOrderExceptionForm.value,
    type: exceptionTypeOptions[index]?.value || 'purchase_delay'
  }
}

function onExceptionLevelChange(event) {
  const index = Number(event.detail?.value || 0)
  exceptionLevelIndex.value = index
  supplierOrderExceptionForm.value = {
    ...supplierOrderExceptionForm.value,
    level: exceptionLevelOptions[index]?.value || 'normal'
  }
}

function toggleSupplierOrderExceptionPart(option = {}) {
  const value = firstText(option.value)
  if (!value) return
  const current = supplierOrderExceptionSelectedParts.value
  const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
  supplierOrderExceptionSelectedParts.value = next
  const selected = supplierOrderExceptionMaterialOptions.value.filter((item) => next.includes(item.value))
  const quantities = selected.map((item) => Number(item.quantity)).filter((item) => Number.isFinite(item))
  supplierOrderExceptionForm.value = {
    ...supplierOrderExceptionForm.value,
    partNo: next.join(', '),
    affectedResource: selected.map((item) => item.affectedResource || item.label).filter(Boolean).join(', '),
    affectedQty: quantities.length ? String(quantities.reduce((sum, value) => sum + value, 0)) : '',
    unit: firstText(selected[0]?.unit, supplierOrderExceptionForm.value.unit, '件')
  }
}

function supplierOrderExceptionPayload() {
  const values = supplierOrderExceptionForm.value
  const description = firstText(values.description)
  return {
    exceptionType: firstText(values.type, 'purchase_delay'),
    type: firstText(values.type, 'purchase_delay'),
    level: firstText(values.level, 'normal'),
    severity: firstText(values.level, 'normal'),
    partName: firstText(values.partNo),
    affectedMaterial: firstText(values.affectedResource, values.partNo),
    affectedMaterialNo: firstText(values.partNo),
    affectedQty: firstText(values.affectedQty),
    unit: firstText(values.unit, '件'),
    reason: description,
    remark: description,
    requestedDeliveryDate: firstText(values.requestedDeliveryDate, values.deliveryDate),
    deliveryDate: firstText(values.deliveryDate),
    orderNo: firstText(values.purchaseOrderNo),
    requestNo: firstText(values.requestNo),
    supplierCode: firstText(values.supplierCode),
    supplierName: firstText(values.supplierName),
    projectNo: firstText(values.projectNo),
    moldNo: firstText(values.moldNo),
    ownerDept: firstText(values.ownerDept, values.supplierName),
    sourceType: 'supplier_order',
    purchaseOrderId: firstText(values.purchaseOrderId)
  }
}

async function submitSupplierOrderExceptionReport() {
  if (exceptionSubmitting.value) return
  const actionTargetId = firstText(supplierOrderExceptionForm.value.actionTargetId, supplierOrderExceptionForm.value.orderSupplierId)
  const description = firstText(supplierOrderExceptionForm.value.description)
  if (!actionTargetId) {
    supplierOrderExceptionError.value = '缺少供应商订单绑定，无法提交这条异常。请从订单卡片重新发起。'
    return
  }
  if (!description) {
    supplierOrderExceptionError.value = '异常描述不能为空，请补充后再提交。'
    return
  }
  exceptionSubmitting.value = true
  supplierOrderExceptionError.value = ''
  supplierOrderExceptionSuccess.value = ''
  try {
    const response = await supplierApi.reportSupplierOrderException(actionTargetId, supplierOrderExceptionPayload())
    if (!success(response)) throw new Error(response?.message || '采购异常上报失败')
    const result = getObject(response.exception || response.data?.exception || response.data || response)
    const exceptionId = firstText(result.exceptionId, result.exception_id, result.id)
    supplierOrderExceptionSuccess.value = `异常上报已提交。${exceptionId ? `异常单号：${exceptionId}。` : ''}采购方已收到通知，请在待办事项查看处理进度。`
    await Promise.allSettled([loadSupplierExceptions(), loadSupplierOrders()])
  } catch (error) {
    supplierOrderExceptionError.value = error?.message || '采购异常上报失败。'
  } finally {
    exceptionSubmitting.value = false
  }
}

function clearActiveSupplierOrder() {
  activeSupplierOrderId.value = ''
  activeSupplierOrder.value = {}
  activeSupplierOrderReadonly.value = false
  aiRejectReasonCode.value = ''
  aiRejectReasonOptions.value = []
  aiRejectReasonOptionsError.value = ''
}

function openActiveAcceptance() {
  if (activeSupplierOrderId.value) acceptanceSheet.value?.open?.()
}

async function downloadActiveSupplierOrderDetail(order = activeSupplierOrderView.value) {
  if (orderDetailDownloading.value) return
  orderDetailDownloading.value = true
  try {
    let targetOrder = getObject(order)
    let orderId = supplierOrderErpId(targetOrder)
    if (!orderId) {
      targetOrder = await resolveSupplierShipmentOrder(targetOrder)
      orderId = supplierOrderErpId(targetOrder)
    }
    if (!orderId) throw new Error('未找到可下载的采购订单明细')
    const file = await supplierApi.downloadPurchaseOrder(orderId)
    openExportedSupplierOrderFile(file, targetOrder)
  } catch (error) {
    uni.showToast({ title: error?.message || '下载订单明细失败', icon: 'none' })
  } finally {
    orderDetailDownloading.value = false
  }
}

const aiRejectReasonLabel = computed(() => {
  return aiRejectReasonOptions.value.find((item) => item.code === aiRejectReasonCode.value)?.label || ''
})

async function loadAiRejectReasonOptions() {
  aiRejectReasonOptionsLoading.value = true
  aiRejectReasonOptionsError.value = ''
  try {
    const res = await supplierApi.listPurchaseOrderRejectReasons()
    if (!success(res)) throw new Error(res?.message || '拒单原因加载失败')
    const options = getArray(res.data)
      .map((item) => ({ code: trimText(item?.code), label: trimText(item?.label) }))
      .filter((item) => item.code && item.label)
    if (!options.length) throw new Error('ERP 暂无可用的拒单原因，请联系采购人员维护。')
    aiRejectReasonOptions.value = options
    if (!options.some((item) => item.code === aiRejectReasonCode.value)) aiRejectReasonCode.value = ''
  } catch (error) {
    aiRejectReasonOptions.value = []
    aiRejectReasonCode.value = ''
    aiRejectReasonOptionsError.value = error?.message || '拒单原因加载失败，请重试。'
  } finally {
    aiRejectReasonOptionsLoading.value = false
  }
}

function toggleAiRejectReasonList() {
  if (!aiRejectReasonOptions.value.length) return
  aiRejectReasonListOpen.value = !aiRejectReasonListOpen.value
}

function selectAiRejectReason(option = {}) {
  aiRejectReasonCode.value = option?.code || ''
  aiRejectReasonListOpen.value = false
}

async function openAiRejectDialog() {
  aiRejectReasonCode.value = ''
  aiRejectReasonOptions.value = []
  aiRejectReasonOptionsError.value = ''
  aiRejectReasonListOpen.value = false
  aiRejectPopup.value?.open?.('bottom')
  await loadAiRejectReasonOptions()
}

function closeAiRejectDialog() {
  if (acceptanceSubmitting.value) return
  aiRejectReasonListOpen.value = false
  aiRejectPopup.value?.close?.()
}

async function finishSupplierDecision(message) {
  acceptanceSheet.value?.close?.()
  aiRejectPopup.value?.close?.()
  uni.showToast({ title: message, icon: 'success' })
  clearActiveSupplierOrder()
  await loadRoleQueue()
}

async function submitAiAcceptance(payload = {}) {
  if (!activeSupplierOrderId.value || acceptanceSubmitting.value) return
  acceptanceSubmitting.value = true
  try {
    const res = await supplierApi.acceptPurchaseOrder(activeSupplierOrderId.value, {
      promisedDeliveryDate: payload.promisedDeliveryDate,
      receiveAddress: payload.receiveAddress,
      expectedVersion: activeSupplierOrderView.value.statusVersion,
      idempotencyKey: `uniapp-ai-order-accept:${activeSupplierOrderId.value}:${Date.now()}`,
      remark: trimText(payload.remark)
    })
    if (!success(res)) {
      uni.showToast({ title: res?.message || '接单失败', icon: 'none' })
      return
    }
    await finishSupplierDecision('接单成功')
  } finally {
    acceptanceSubmitting.value = false
  }
}

async function submitAiRejection() {
  const selectedReason = aiRejectReasonOptions.value.find((item) => item.code === aiRejectReasonCode.value)
  if (!selectedReason) {
    uni.showToast({ title: '请选择拒单原因', icon: 'none' })
    return
  }
  if (!activeSupplierOrderId.value || acceptanceSubmitting.value) return
  acceptanceSubmitting.value = true
  try {
    const res = await supplierApi.rejectPurchaseOrder(activeSupplierOrderId.value, {
      expectedVersion: activeSupplierOrderView.value.statusVersion,
      idempotencyKey: `uniapp-ai-order-reject:${activeSupplierOrderId.value}:${Date.now()}`,
      reasonCode: selectedReason.code,
      reason: selectedReason.label,
      remark: selectedReason.label
    })
    if (!success(res)) {
      uni.showToast({ title: res?.message || '拒绝接单失败', icon: 'none' })
      return
    }
    await finishSupplierDecision('已拒绝接单')
  } finally {
    acceptanceSubmitting.value = false
  }
}

async function openSupplierOrderConversation(orderSupplierId, draftContent = '') {
  const targetOrderId = trimText(orderSupplierId)
  if (!targetOrderId || busy.value) {
    if (!targetOrderId) uni.showToast({ title: '缺少订单标识，无法打开会话', icon: 'none' })
    return
  }

  busy.value = true
  uni.showLoading({ title: '正在打开会话', mask: true })
  try {
    const res = await supplierResidentAiConversationApi.ensureSupplierOrderSession(targetOrderId)
    if (!success(res)) {
      uni.showToast({ title: res?.message || '打开订单会话失败', icon: 'none' })
      return
    }
    const openedSessionId = sessionIdFrom(res)
    if (!openedSessionId) {
      uni.showToast({ title: '打开订单会话失败：未返回会话ID', icon: 'none' })
      return
    }
    const state = normalizeSessionState(res)
    sessionId.value = openedSessionId
    activeHistoryId.value = openedSessionId
    messages.value = getArray(state.messages || res.data?.messages).map(normalizeMessage).filter(messageHasDisplayContent)
    inputText.value = draftContent
    currentMode.value = 'chat'
    scrollToBottom()
    clearActiveSupplierOrder()
    await loadHistory()
  } finally {
    uni.hideLoading()
    busy.value = false
  }
}

async function openSupplierAcceptanceTask(task) {
  const targetOrderId = taskErpOrderId(task)
  if (!targetOrderId || busy.value) {
    if (!targetOrderId) uni.showToast({ title: '缺少订单标识，无法查看接单信息', icon: 'none' })
    return
  }

  busy.value = true
  uni.showLoading({ title: '加载接单信息', mask: true })
  try {
    const detailRes = await supplierApi.getPurchaseOrder(targetOrderId)
    if (Number(detailRes?.code) !== API_CODE_SUCCESS) {
      clearActiveSupplierOrder()
      uni.showToast({ title: detailRes?.message || '加载订单详情失败', icon: 'none' })
      return
    }
    activeSupplierOrderId.value = targetOrderId
    activeSupplierOrderReadonly.value = false
    activeSupplierOrder.value = getObject(detailRes.data)
  } finally {
    uni.hideLoading()
    busy.value = false
  }
  if (activeSupplierOrderId.value === targetOrderId) {
    await nextTick()
    acceptanceSheet.value?.open?.()
  }
}

async function openSupplierAcceptanceTodo(task) {
  const targetOrderId = taskErpOrderId(task)
  if (!targetOrderId || busy.value) {
    if (!targetOrderId) uni.showToast({ title: '缺少订单标识，无法查看接单信息', icon: 'none' })
    return
  }

  activeSupplierOrderId.value = targetOrderId
  activeSupplierOrderReadonly.value = false
  activeSupplierOrder.value = supplierOrderFromTask(task, targetOrderId)
  busy.value = true
  uni.showLoading({ title: '加载接单信息', mask: true })
  try {
    const detailRes = await supplierApi.getPurchaseOrder(targetOrderId)
    if (Number(detailRes?.code) === API_CODE_SUCCESS && detailRes?.data) {
      const detailOrder = getObject(detailRes.data)
      activeSupplierOrder.value = {
        ...activeSupplierOrder.value,
        ...detailOrder
      }
      if (!supplierOrderDetails(activeSupplierOrder.value).length) {
        activeSupplierOrder.value = {
          ...activeSupplierOrder.value,
          ...supplierOrderFromTask(task, targetOrderId)
        }
      }
    }
  } finally {
    uni.hideLoading()
    busy.value = false
  }
  if (activeSupplierOrderId.value === targetOrderId) {
    await nextTick()
    acceptanceSheet.value?.open?.()
  }
}

function openTask(task) {
  if (taskRequiresShipment(task)) {
    return openShipmentRegistration(task)
  }
  if (taskRequiresPrice(task)) {
    return openSupplierQuoteTask(task)
  }
  return openSupplierAcceptanceTodo(task)
}

function supplierTodoActionLabel(task) {
  if (isSupplierReplacementTask(task)) return `补发登记（${supplierReplacementDetailCount(taskPayload(task).replacementRecords || supplierOrderActiveReplacementRecords(task))}项）`
  if (taskRequiresShipment(task)) return '发货登记'
  return taskRequiresPrice(task) ? '提交报价' : '确认接单'
}

function supplierTodoStatusText(task = {}) {
  if (taskRequiresShipment(task)) return supplierOrderStatusText(task)
  return taskCompactStatus(task)
}

function canSupplierTodoReportException(task = {}) {
  return taskRequiresShipment(task) || isSupplierReplacementTask(task)
}

function supplierTodoTitle(task = {}) {
  if (isSupplierReplacementTask(task)) {
    const returnNos = supplierReplacementReturnNos(task)
    return returnNos.length ? `退货补发单：${returnNos.join('、')}` : `退货补发：${taskOrderNumber(task)}`
  }
  return `采购订单号：${taskOrderNumber(task)}`
}

function supplierTodoMeta(task = {}) {
  const payload = taskPayload(task)
  const publishedAt = firstText(task.publishedAt, task.published_at, task.createdAt, task.created_at)
  const receiveMode = firstText(payload.receiveMode, payload.receive_mode)
  const receiveModeText = receiveMode.includes('company') ? '公司仓库收货' : firstText(payload.receiveModeLabel, payload.receive_mode_label, '公司仓库收货')
  const supplierName = firstText(task.supplierName, task.supplier_name, payload.supplierName, payload.supplier_name)
  return [
    publishedAt ? `发布时间 ${formatTime(publishedAt)}` : '',
    receiveModeText,
    isSupplierReplacementTask(task)
      ? `来源采购单：${taskOrderNumber(task)} · ${supplierReplacementDetailCount(payload.replacementRecords || supplierOrderActiveReplacementRecords(task))} 条物料`
      : taskMaterialCount(task).replace(' 项', ' 条明细'),
    supplierName
  ].filter(Boolean).join(' · ')
}

async function submitSupplierExceptionReply({ key, payload } = {}) {
  if (!key || !payload || supplierExceptionSubmittingKey.value) return
  supplierExceptionSubmittingKey.value = key
  try {
    const res = await supplierResidentAiConversationApi.submitSupplierExceptionReply(payload)
    if (!success(res)) {
      uni.showToast({ title: res?.message || '提交处理方案失败', icon: 'none' })
      return
    }
    uni.showToast({ title: '处理方案已提交', icon: 'success' })
    await loadSupplierExceptions()
  } catch (error) {
    uni.showToast({ title: error?.message || '提交处理方案失败', icon: 'none' })
  } finally {
    supplierExceptionSubmittingKey.value = ''
  }
}

async function openSupplierException(item = {}) {
  currentMode.value = 'chat'
  const exceptionNo = firstText(item.exceptionNo, item.exception_no, item.title, '供应商异常')
  const orderNo = firstText(item.orderNo, item.order_no, '未绑定采购单')
  const reason = firstText(item.reason, item.description, '供应商异常待沟通处理')
  const question = firstText(item.question, '请协助确认处理方案')
  const prompt = `沟通供应商异常 ${exceptionNo}\n采购单：${orderNo}\n异常问题：${reason}\n待沟通事项：${question}`
  if (item.conversationSessionId) {
    await openSession(item.conversationSessionId)
    inputText.value = prompt
    return
  }
  inputText.value = prompt
  try {
    await ensureChatSession()
    await sendMessage()
  } catch (error) {
    uni.showToast({ title: error?.message || '异常会话打开失败', icon: 'none' })
  }
}

function keepSupplierExceptionVisible() {
  // Android App-Plus may re-anchor a scroll-view when a large v-if block is
  // inserted. Re-apply the card anchor after layout so the panel heading does
  // not jump out of the viewport when the user expands it.
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => {
      scrollIntoView.value = 'supplier-exception-workbench-anchor'
    })
  })
}

async function initPage() {
  if (initialized.value) return true
  if (initializePromise) return initializePromise
  initializePromise = (async () => {
    loadPinnedSessionIds()
    const authorized = await authGuard(
      ['ai:procurementConversation:supplier'],
      ['supplier']
    )
    if (!authorized) return false
    initialized.value = true
    await Promise.all([loadRoleQueue(), loadSupplierExceptions(), loadArchivedReconcileRows(), loadHistory(), loadProjectSidebarTree()])
    return true
  })()
  try {
    return await initializePromise
  } finally {
    initializePromise = null
  }
}

onLoad(initPage)
onMounted(() => {
  if (!initialized.value) initPage()
})
onShow(() => {
  if (initialized.value && currentMode.value === 'todo') refreshSupplierTodoPage()
})
</script>

<style scoped>
.supplier-export-retry { display: flex; flex-direction: column; gap: 12rpx; padding: 20rpx; margin: 12rpx 0; border-radius: 12rpx; background: #fff7ed; color: #9a3412; font-size: 26rpx; overflow-wrap: anywhere; }
.supplier-export-retry button { min-height: 76rpx; margin: 0; padding: 12rpx 20rpx; line-height: 1.5; font-size: 26rpx; color: #2563eb; background: #eff6ff; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#f3f6fb; display:flex; flex-direction:column; overflow:hidden; color:#0f172a; }
.chat-head { flex:0 0 auto; height:108rpx; padding:18rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; gap:14rpx; box-sizing:border-box; }
.icon-btn { width:56rpx; height:56rpx; min-height:56rpx; margin:0; padding:0; border:0; border-radius:12rpx; background:transparent; display:flex; align-items:center; justify-content:center; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; color:#001432; font-size:31rpx; font-weight:900; line-height:1.25; }
.chat-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:22rpx; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.mode-tabs { flex:0 0 auto; height:98rpx; padding:14rpx 20rpx; background:#edf4fb; border-bottom:1rpx solid #d7e1ee; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10rpx; box-sizing:border-box; }
.tab { height:70rpx; min-height:70rpx; margin:0; padding:0 12rpx; border:0; border-radius:12rpx; background:transparent; color:#0f172a; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:25rpx; font-weight:900; }
.tab.active { background:#dce8f5; }
.content-scroll { flex:1 1 0; min-height:0; height:0; }
.content-inner { min-height:100%; padding:24rpx 20rpx 32rpx; box-sizing:border-box; }
.chat-page { min-height:100%; padding-bottom:122rpx; box-sizing:border-box; }
.supplier-chat-home { min-height:calc(100vh - 310rpx); display:flex; flex-direction:column; justify-content:center; }
.supplier-chat-title-wrap { padding:40rpx 0 24rpx; text-align:center; }
.supplier-chat-title { display:block; color:#0f172a; font-size:42rpx; line-height:1.25; font-weight:900; }
.supplier-chat-subtitle { display:block; margin-top:8rpx; color:#94a3b8; font-size:20rpx; }
.supplier-prompt-groups { display:grid; gap:14rpx; }
.supplier-prompt-group { display:grid; grid-template-columns:150rpx minmax(0,1fr); gap:12rpx; padding:12rpx 0; border-bottom:1rpx solid #e2e8f0; align-items:start; }
.supplier-prompt-group-title { padding-top:12rpx; color:#2563eb; font-size:22rpx; font-weight:900; }
.supplier-prompt-list { display:flex; flex-wrap:wrap; gap:10rpx; }
.supplier-prompt-list button { width:auto; max-width:100%; min-height:52rpx; margin:0; padding:10rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#fff; color:#334155; font-size:21rpx; line-height:1.3; text-align:left; }
.supplier-prompt-list button:active { border-color:#93c5fd; background:#eff6ff; }
.supplier-tool-chip { width:auto; max-width:100%; height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#fff; color:#334155; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:23rpx; font-weight:800; box-sizing:border-box; }
.supplier-tool-chip:active { border-color:#93c5fd; background:#eff6ff; }
.active-order-bar { margin-bottom:20rpx; padding:18rpx 20rpx; border:1rpx solid #fdba74; border-radius:10rpx; background:#fff7ed; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.active-order-label { display:block; color:#c2410c; font-size:22rpx; font-weight:900; }
.active-order-number { display:block; margin-top:4rpx; color:#0f172a; font-size:26rpx; font-weight:900; }
.active-order-button { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 16rpx; border:0; border-radius:10rpx; background:#2563eb; color:#fff; font-size:23rpx; font-weight:800; }
.tree-order-query-card { margin:76rpx 12rpx 28rpx; display:flex; align-items:flex-start; gap:16rpx; }
.tree-order-query-icon { flex:0 0 auto; width:58rpx; height:58rpx; border-radius:50%; background:#eef7f4; display:flex; align-items:center; justify-content:center; }
.tree-order-query-button { flex:1; min-height:74rpx; margin:0; padding:0 22rpx; border:1rpx solid #9fc5bb; border-radius:14rpx; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:flex-start; gap:10rpx; text-align:left; box-sizing:border-box; }
.tree-order-query-button text { font-size:24rpx; font-weight:900; }
.tree-order-query-button text:last-child { color:#0f172a; }
.page-title-row,.order-head-row { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; margin:8rpx 0 18rpx; }
.view-title { color:#001432; font-size:36rpx; font-weight:900; line-height:1.25; }
.small-btn,.primary-small,.query-btn { margin:0; padding:0 18rpx; height:58rpx; min-height:58rpx; border-radius:12rpx; font-size:23rpx; font-weight:900; display:flex; align-items:center; justify-content:center; gap:8rpx; box-sizing:border-box; }
.small-btn,.query-btn { border:1rpx solid #cfdbe8; background:#fff; color:#0f172a; }
.primary-small { border:0; background:#2f6f5f; color:#fff; }
.agent-task-panel,.order-panel { background:#fff; border:1rpx solid #d5e0ec; border-radius:12rpx; overflow:hidden; }
.supplier-order-group-icon,.supplier-todo-card-icon { width:50rpx; height:50rpx; border-radius:10rpx; background:#fff1f2; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.panel-head { padding:20rpx 22rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.todo-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); border-bottom:1rpx solid #dbe4ef; }
.todo-stats>view { padding:16rpx 20rpx; border-right:1rpx solid #dbe4ef; display:grid; gap:4rpx; }
.todo-stats>view:last-child { border-right:0; }
.todo-stats text:first-child { color:#64748b; font-size:20rpx; }
.todo-stats text:last-child { font-size:31rpx; line-height:1; font-weight:900; }
.supplier-order-todo-group { margin:20rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; overflow:hidden; }
.supplier-order-group-head { min-height:82rpx; padding:14rpx 16rpx; background:#f1f6fb; display:flex; align-items:center; gap:12rpx; }
.supplier-order-group-head>view:nth-child(2) { flex:1; min-width:0; display:grid; gap:3rpx; }
.supplier-order-group-head>view:nth-child(2) text:first-child { font-size:25rpx; font-weight:900; }
.supplier-order-group-head>view:nth-child(2) text:last-child { color:#64748b; font-size:20rpx; }
.supplier-order-group-icon { background:#e8f1ff; }
.supplier-order-group-body { padding:16rpx; display:grid; gap:18rpx; }
.supplier-todo-section { display:grid; gap:10rpx; }
.supplier-todo-section-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.supplier-todo-section-head text:first-child { font-size:23rpx; font-weight:900; }
.supplier-todo-section-head text:last-child { color:#64748b; font-size:19rpx; text-align:right; }
.supplier-todo-cards { display:grid; gap:10rpx; }
.supplier-todo-card { padding:15rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; display:grid; grid-template-columns:50rpx minmax(0,1fr); gap:12rpx; align-items:start; }
.supplier-todo-card-icon { background:#ecfdf5; }
.supplier-todo-card-main { min-width:0; display:grid; gap:6rpx; }
.supplier-todo-title { display:flex; align-items:center; gap:8rpx; flex-wrap:wrap; }
.supplier-todo-title text:first-child { font-size:24rpx; font-weight:900; }
.supplier-todo-title text:last-child { padding:3rpx 9rpx; border:1rpx solid #b7e4d4; border-radius:999rpx; background:#f0fdf8; color:#2f6f5f; font-size:18rpx; font-weight:900; }
.supplier-todo-meta { color:#64748b; font-size:19rpx; line-height:1.45; }
.supplier-todo-actions { grid-column:1/-1; display:flex; justify-content:flex-end; flex-wrap:wrap; gap:10rpx; }
.supplier-todo-action,.supplier-todo-exception { width:auto; height:56rpx; margin:0; padding:0 16rpx; border-radius:9rpx; display:flex; align-items:center; gap:7rpx; font-size:21rpx; font-weight:900; }
.supplier-todo-action { border:0; background:#3f7d6d; color:#fff; }
.supplier-todo-exception { border:1rpx solid #fecaca; background:#fff; color:#dc2626; }
.supplier-supply-todo-group { margin:20rpx; border:1rpx solid #bfdbfe; border-radius:12rpx; background:#fff; overflow:hidden; }
.supplier-supply-group-head { min-height:82rpx; padding:14rpx 16rpx; background:#eff6ff; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.supplier-supply-group-head>view:nth-child(2) { flex:1; min-width:0; display:grid; gap:3rpx; }
.supplier-supply-group-head>view:nth-child(2) text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.supplier-supply-group-head>view:nth-child(2) text:last-child { color:#64748b; font-size:20rpx; }
.supplier-supply-list { padding:16rpx; display:grid; gap:16rpx; }
.supplier-supply-card { padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:grid; gap:16rpx; }
.supplier-supply-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.supplier-supply-card-head>view { min-width:0; flex:1; display:grid; gap:7rpx; }
.supplier-supply-card-head>text { flex:0 0 auto; color:#64748b; font-size:19rpx; }
.supplier-supply-badges { display:flex; flex-wrap:wrap; gap:8rpx; }
.supplier-supply-badges text { padding:3rpx 9rpx; border:1rpx solid #fdba74; border-radius:999rpx; background:#fff7ed; color:#c2410c; font-size:18rpx; font-weight:900; }
.supplier-supply-badges text:last-child { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.supplier-supply-title { color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.supplier-supply-summary { color:#475569; font-size:21rpx; line-height:1.45; }
.supplier-supply-meta { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.supplier-supply-meta view,.supplier-supply-metrics view { min-width:0; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; }
.supplier-supply-meta text,.supplier-supply-metrics text { display:block; word-break:break-word; }
.supplier-supply-meta text:first-child,.supplier-supply-metrics text:first-child { color:#64748b; font-size:19rpx; }
.supplier-supply-meta text:last-child,.supplier-supply-metrics text:last-child { margin-top:4rpx; color:#0f172a; font-size:21rpx; font-weight:900; }
.supplier-supply-metrics { display:grid; gap:10rpx; }
.supplier-supply-detail-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.supplier-supply-detail-head text:last-child { color:#64748b; font-size:19rpx; font-weight:500; }
.supplier-supply-detail-table { border:1rpx solid #dbe4ef; border-radius:10rpx; overflow:hidden; }
.supplier-supply-detail-row { min-height:56rpx; display:grid; grid-template-columns:1.15fr 1fr .55fr; border-bottom:1rpx solid #e2e8f0; }
.supplier-supply-detail-row:last-child { border-bottom:0; }
.supplier-supply-detail-row text { min-width:0; padding:11rpx 9rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:19rpx; line-height:1.35; word-break:break-word; }
.supplier-supply-detail-row text:last-child { border-right:0; }
.supplier-supply-detail-header { background:#f8fafc; }
.supplier-supply-detail-header text { color:#64748b; font-weight:900; }
.supplier-supply-detail-empty { padding:18rpx; color:#64748b; font-size:21rpx; }
.supplier-supply-form { display:grid; gap:10rpx; }
.supplier-supply-form>view { display:grid; gap:6rpx; }
.supplier-supply-form text { color:#475569; font-size:20rpx; font-weight:800; }
.supplier-supply-form input { width:100%; height:60rpx; padding:0 13rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; color:#0f172a; font-size:22rpx; box-sizing:border-box; }
.supplier-supply-submit { width:100%; height:64rpx; min-height:64rpx; margin:0; padding:0 16rpx; border:0; border-radius:10rpx; background:#3f7d6d; color:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:22rpx; font-weight:900; box-sizing:border-box; }
.supplier-supply-submit[disabled] { opacity:.65; }
.reconcile-todo-group { border-color:#b9d4cd; }
.reconcile-group-icon { background:#e9f5f1; }
.supplier-reconcile-list { padding:14rpx; display:grid; gap:12rpx; }
.supplier-reconcile-card { padding:16rpx; border:1rpx solid #b9d4cd; border-radius:12rpx; background:#fff; display:grid; gap:12rpx; }
.supplier-reconcile-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.supplier-reconcile-card-head > view { min-width:0; flex:1; display:grid; gap:5rpx; }
.supplier-reconcile-card-head > view text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; word-break:break-all; }
.supplier-reconcile-card-head > view text:last-child { color:#64748b; font-size:20rpx; line-height:1.4; }
.supplier-reconcile-card-head > text { flex:0 0 auto; padding:5rpx 11rpx; border-radius:999rpx; background:#ecfdf5; color:#047857; font-size:19rpx; font-weight:900; }
.supplier-reconcile-card-head > text.progress { background:#eff6ff; color:#2563eb; }
.supplier-reconcile-card-meta { display:flex; flex-wrap:wrap; gap:8rpx; }
.supplier-reconcile-card-meta text { padding:4rpx 9rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; color:#475569; font-size:19rpx; }
.supplier-reconcile-actions { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:9rpx; }
.supplier-reconcile-actions.progress-only { grid-template-columns:1fr; }
.supplier-reconcile-actions.progress-only button { border-color:#2f6f5f; background:#2f6f5f; color:#fff; }
.supplier-reconcile-actions button,.supplier-reconcile-dispute-actions button { min-width:0; height:58rpx; min-height:58rpx; margin:0; padding:0 8rpx; border:1rpx solid #9fc5bb; border-radius:10rpx; background:#fff; color:#2f6f5f; font-size:21rpx; font-weight:900; }
.supplier-reconcile-actions button:nth-child(2),.supplier-reconcile-dispute-actions button:last-child { border-color:#2f6f5f; background:#2f6f5f; color:#fff; }
.supplier-reconcile-actions button:last-child { border-color:#f59e0b; color:#b45309; }
.supplier-reconcile-actions button[disabled] { border-color:#dbe4ef; background:#eef2f7; color:#94a3b8; opacity:1; }
.supplier-reconcile-progress-notice { padding:10rpx 12rpx; border-radius:9rpx; background:#f1f5f9; color:#475569; font-size:20rpx; line-height:1.4; }
.supplier-reconcile-line-notice { padding:10rpx 12rpx; border-radius:9rpx; background:#fff7ed; color:#b45309; font-size:20rpx; line-height:1.4; }
.supplier-reconcile-dispute { padding:14rpx; border:1rpx solid #fed7aa; border-radius:10rpx; background:#fffaf5; display:grid; gap:12rpx; }
.supplier-reconcile-dispute > view:not(.supplier-reconcile-dispute-actions) { display:grid; gap:7rpx; }
.supplier-reconcile-dispute > view > text { color:#475569; font-size:20rpx; font-weight:800; }
.supplier-reconcile-dispute input,.supplier-reconcile-dispute textarea { width:100%; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; color:#0f172a; font-size:22rpx; box-sizing:border-box; }
.supplier-reconcile-dispute input { height:62rpx; }
.supplier-reconcile-dispute textarea { height:120rpx; }
.supplier-reconcile-dispute-actions { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.supplier-reconcile-whole-amount-preview { padding:12rpx; border:2rpx solid #ef4444; border-radius:9rpx; background:#fff1f2; display:grid!important; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8rpx!important; }
.supplier-reconcile-whole-amount-preview>view { min-width:0; padding:8rpx; border:1rpx solid #fecaca; border-radius:7rpx; background:#fff; display:grid; gap:3rpx; }
.supplier-reconcile-whole-amount-preview>view text:first-child { color:#64748b; font-size:17rpx; }
.supplier-reconcile-whole-amount-preview>view text:last-child { color:#b91c1c; font-size:20rpx; font-weight:900; word-break:break-all; }
.supplier-reconcile-whole-amount-preview>text { grid-column:1/-1; color:#991b1b!important; font-size:18rpx!important; line-height:1.45; }
.panel-title,.order-title { display:block; color:#0f172a; font-size:29rpx; font-weight:900; line-height:1.3; }
.panel-subtitle,.order-subtitle { display:block; color:#64748b; font-size:22rpx; line-height:1.35; }
.supplier-todo-overview { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); border-top:1rpx solid #dbe4ef; border-bottom:1rpx solid #dbe4ef; background:#fff; }
.supplier-todo-stat { min-width:0; padding:18rpx 20rpx; border-right:1rpx solid #e2e8f0; box-sizing:border-box; }
.supplier-todo-stat:last-child { border-right:0; }
.supplier-todo-stat text { display:block; }
.supplier-todo-stat text:first-child { color:#64748b; font-size:21rpx; line-height:1.3; }
.supplier-todo-stat text:last-child { margin-top:4rpx; color:#0f172a; font-size:34rpx; line-height:1; font-weight:900; }
.state-card { margin:20rpx; padding:20rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; color:#475569; font-size:24rpx; }
.state-card.error { border-color:#fecaca; background:#fff1f2; color:#dc2626; }
.agent-empty-card { margin:22rpx; padding:26rpx 24rpx; border:1rpx dashed #bfcee0; border-radius:10rpx; background:#f8fbff; display:flex; align-items:center; gap:20rpx; }
.agent-empty-card text { display:block; }
.agent-empty-card text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.agent-empty-card text:last-child { margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.45; }
.supplier-order-todo-panel { margin:18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; overflow:hidden; }
.supplier-order-todo-head { padding:18rpx; background:#f1f5f9; display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.supplier-order-todo-title { display:flex; align-items:center; gap:14rpx; min-width:0; }
.supplier-order-todo-icon { width:54rpx; height:54rpx; border-radius:12rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; flex:0 0 auto; }
.supplier-order-todo-title text { display:block; }
.supplier-order-todo-title text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.25; }
.supplier-order-todo-title text:last-child { margin-top:3rpx; color:#64748b; font-size:21rpx; line-height:1.3; }
.supplier-order-todo-section { padding:18rpx; }
.supplier-order-todo-section-head { margin-bottom:14rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.supplier-order-todo-section-head text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.supplier-order-todo-section-head text:last-child { color:#64748b; font-size:21rpx; }
.supplier-order-todo-list { display:grid; gap:14rpx; }
.supplier-order-todo-card { width:100%; min-width:0; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:grid; grid-template-columns:minmax(0, 1fr); gap:14rpx; box-sizing:border-box; }
.supplier-order-todo-main { flex:1; min-width:0; }
.supplier-order-todo-no-row { display:flex; align-items:center; gap:10rpx; min-width:0; }
.supplier-order-todo-no-row text:first-child { flex:1; min-width:0; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-order-todo-no-row text:last-child { flex:0 0 auto; padding:4rpx 10rpx; border:1rpx solid #bbf7d0; border-radius:999rpx; background:#f0fdf4; color:#047857; font-size:19rpx; font-weight:900; }
.supplier-order-todo-meta { display:block; margin-top:8rpx; color:#64748b; font-size:21rpx; line-height:1.4; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.accept-order-btn { width:100%; height:64rpx; min-height:64rpx; margin:0; padding:0; border:0; border-radius:10rpx; background:#2f6f5f; color:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:23rpx; font-weight:900; box-sizing:border-box; }
.task-list { padding:18rpx; display:grid; gap:18rpx; }
.task-card { padding:20rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.task-info-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:14rpx; }
.task-field { min-width:0; min-height:86rpx; padding:13rpx 15rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; align-items:flex-start; justify-content:center; }
.task-field-label { display:block; color:#64748b; font-size:20rpx; line-height:1.2; }
.task-field-value { display:block; width:100%; margin-top:7rpx; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.task-field .tag { margin-top:7rpx; }
.tag { padding:4rpx 10rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; }
.tag.warning { color:#c2410c; background:#fff7ed; border:1rpx solid #fdba74; }
.tag.blue { color:#2563eb; background:#eff6ff; border:1rpx solid #bfdbfe; }
.task-meta { margin-top:18rpx; display:grid; grid-template-columns:1fr; border-left:2rpx solid #dbe4ef; }
.task-meta view { padding:8rpx 18rpx; border-bottom:1rpx solid #e2e8f0; }
.task-meta text { display:block; }
.task-meta text:first-child { color:#94a3b8; font-size:20rpx; }
.task-meta text:last-child { margin-top:3rpx; color:#0f172a; font-size:23rpx; font-weight:900; word-break:break-word; }
.task-note { margin-top:16rpx; padding-top:14rpx; border-top:1rpx solid #e2e8f0; color:#475569; font-size:22rpx; line-height:1.45; display:flex; align-items:center; justify-content:space-between; }
.archived-reconcile-panel { margin:18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; overflow:hidden; }
.archived-reconcile-head { padding:18rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.archived-reconcile-head > view { min-width:0; display:grid; gap:4rpx; }
.archived-reconcile-head text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.archived-reconcile-head text:last-child { color:#64748b; font-size:21rpx; }
.archived-reconcile-tools { padding:14rpx; border-bottom:1rpx solid #e2e8f0; display:grid; grid-template-columns:minmax(0,1fr) auto; gap:10rpx; align-items:center; }
.archived-reconcile-tools picker { min-width:0; }
.archived-reconcile-month-picker { min-width:0; height:70rpx; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.archived-reconcile-month-picker > view { flex:1; min-width:0; display:grid; gap:2rpx; }
.archived-reconcile-month-picker text:first-child { color:#64748b; font-size:18rpx; }
.archived-reconcile-month-picker text:last-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.archived-reconcile-search { min-width:0; height:56rpx; padding:0 12rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:flex; align-items:center; gap:8rpx; box-sizing:border-box; }
.archived-reconcile-search input { flex:1; min-width:0; height:52rpx; color:#0f172a; font-size:22rpx; }
.archived-reconcile-list { padding:14rpx; display:grid; gap:12rpx; }
.archived-reconcile-card { padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:grid; gap:12rpx; }
.archived-reconcile-main { min-width:0; display:grid; gap:6rpx; }
.archived-reconcile-main text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.archived-reconcile-main text:last-child { color:#475569; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.archived-reconcile-tags { display:flex; flex-wrap:wrap; gap:8rpx; align-items:center; }
.archived-reconcile-tags text { padding:4rpx 10rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; font-weight:900; }
.archived-reconcile-tags text:first-child { border-color:#bbf7d0; background:#f0fdf4; color:#047857; }
.archived-reconcile-tags text:last-child { margin-left:auto; border:0; background:transparent; color:#64748b; font-weight:500; }
.archived-reconcile-actions { display:grid; grid-template-columns:1fr; gap:10rpx; }
.archived-reconcile-actions button { height:56rpx; min-height:56rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:22rpx; font-weight:900; }
.archived-reconcile-summary-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.archived-reconcile-summary-grid view { min-width:0; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#fff; }
.archived-reconcile-summary-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.archived-reconcile-summary-grid text:first-child { color:#64748b; font-size:20rpx; }
.archived-reconcile-summary-grid text:last-child { margin-top:4rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.reconcile-dispute-total-alert { padding:14rpx; border:2rpx solid #ef4444; border-radius:10rpx; background:#fff1f2; display:grid; gap:10rpx; }
.reconcile-dispute-alert-head { display:flex!important; align-items:center; justify-content:space-between; gap:10rpx; }
.reconcile-dispute-alert-head text:first-child { color:#b91c1c; font-size:23rpx; font-weight:900; }
.reconcile-dispute-alert-head text:last-child { padding:4rpx 9rpx; border-radius:999rpx; background:#fee2e2; color:#b91c1c; font-size:18rpx; font-weight:900; }
.reconcile-dispute-total-alert > view { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8rpx; }
.reconcile-dispute-total-alert > .reconcile-dispute-alert-head { display:flex; }
.reconcile-dispute-total-alert > view > view { padding:10rpx; border:1rpx solid #fecaca; border-radius:8rpx; background:#fff; display:grid; gap:3rpx; }
.reconcile-dispute-total-alert > view text:first-child { color:#64748b; font-size:17rpx; }
.reconcile-dispute-total-alert > view text:last-child { color:#b91c1c; font-size:20rpx; font-weight:900; word-break:break-all; }
.reconcile-dispute-total-alert > text:last-child:not(:first-child) { color:#991b1b; font-size:19rpx; line-height:1.45; white-space:pre-wrap; }
.reconcile-dispute-no-amount { color:#7f1d1d; font-size:19rpx; line-height:1.45; }
.reconcile-dispute-decision { padding:9rpx; border-radius:8rpx; background:#fff; color:#991b1b; font-size:19rpx; font-weight:800; line-height:1.45; }
.reconcile-dispute-handle-result { color:#7f1d1d!important; font-weight:800; }
.archived-reconcile-timeline { display:grid; gap:10rpx; padding-left:16rpx; border-left:4rpx solid #86efac; }
.archived-reconcile-node { position:relative; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:grid; gap:10rpx; }
.archived-reconcile-node::before { content:''; position:absolute; left:-26rpx; top:18rpx; width:16rpx; height:16rpx; border:4rpx solid #bbf7d0; border-radius:50%; background:#22c55e; box-sizing:border-box; }
.archived-reconcile-node-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.archived-reconcile-node-head > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.archived-reconcile-node-head > view text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.archived-reconcile-node-head > view text:last-child { color:#64748b; font-size:20rpx; }
.archived-reconcile-node-head > text { flex:0 0 auto; color:#64748b; font-size:20rpx; }
.archived-reconcile-actor-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.archived-reconcile-actor-card { min-width:0; padding:12rpx; border:1rpx solid #dbeafe; border-radius:10rpx; background:#f8fbff; display:grid; gap:4rpx; }
.archived-reconcile-actor-card text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.archived-reconcile-actor-card text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.reconcile-preview-dialog { width:100vw; height:88vh; max-height:88vh; border-radius:18rpx 18rpx 0 0; background:#f8fafc; display:flex; flex-direction:column; overflow:hidden; }
.reconcile-preview-head { flex:0 0 auto; min-height:92rpx; padding:18rpx 22rpx; border-bottom:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.reconcile-preview-head > view { min-width:0; display:grid; gap:4rpx; }
.reconcile-preview-head text:first-child { color:#0f172a; font-size:29rpx; font-weight:900; }
.reconcile-preview-head text:last-child { color:#64748b; font-size:21rpx; }
.reconcile-preview-scroll { flex:1 1 0; min-height:0; height:0; }
.reconcile-preview-section { margin:18rpx; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:grid; gap:14rpx; }
.reconcile-preview-section-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.reconcile-preview-section-title { color:#0f172a; font-size:26rpx; font-weight:900; }
.reconcile-preview-section-head > text:last-child { color:#64748b; font-size:21rpx; }
.reconcile-preview-row { padding:14rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#fff; display:flex; align-items:flex-start; gap:12rpx; }
.reconcile-preview-row--disputed,
.reconcile-preview-row--adjusted { border:2rpx solid #ef4444; background:#fff1f2; box-shadow:0 0 0 2rpx rgba(239,68,68,.07); }
.reconcile-preview-row > view { flex:1; min-width:0; display:grid; gap:5rpx; }
.reconcile-preview-row > view text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.reconcile-preview-row > view > text:nth-child(2) { color:#475569; font-size:20rpx; line-height:1.35; }
.reconcile-preview-row > view > .reconcile-preview-row-extra { color:#64748b; font-size:19rpx; line-height:1.4; }
.reconcile-preview-row > text { color:#0f172a; font-size:22rpx; font-weight:900; }
.reconcile-preview-row > .reconcile-preview-row-side { flex:0 0 auto; display:grid; justify-items:end; gap:8rpx; }
.reconcile-preview-row-side > text { color:#0f172a; font-size:22rpx; font-weight:900; }
.reconcile-preview-row-side > .reconcile-preview-original-amount { color:#94a3b8; font-size:18rpx; text-decoration:line-through; }
.reconcile-preview-row-side > .reconcile-preview-disputed-amount { color:#b91c1c; font-size:21rpx; }
.reconcile-preview-row-side > .reconcile-preview-dispute-tag { padding:3rpx 8rpx; border-radius:999rpx; background:#dc2626; color:#fff; font-size:18rpx; }
.reconcile-preview-row-side button { width:auto; height:48rpx; min-height:48rpx; margin:0; padding:0 12rpx; border:1rpx solid #93c5fd; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; font-weight:900; }
.reconcile-price-adjustment-alert,
.reconcile-line-price-alert { padding:12rpx; border:2rpx solid #ef4444; border-radius:10rpx; background:#fff1f2; display:grid; gap:5rpx; }
.reconcile-price-adjustment-alert { margin-top:12rpx; }
.reconcile-price-adjustment-alert text,
.reconcile-line-price-alert text { color:#991b1b!important; font-size:19rpx!important; line-height:1.45; white-space:normal!important; }
.reconcile-price-adjustment-alert text:first-child,
.reconcile-line-price-alert text:first-child { font-weight:900; }
.reconcile-preview-actions { flex:0 0 auto; padding:16rpx 20rpx calc(16rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#fff; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.reconcile-preview-actions button { height:70rpx; min-height:70rpx; margin:0; border:1rpx solid #2f6f5f; border-radius:12rpx; background:#fff; color:#2f6f5f; font-size:24rpx; font-weight:900; }
.reconcile-preview-actions button:last-child { background:#2f6f5f; color:#fff; }
.reconcile-preview-actions .reconcile-submit-dispute-button { border-color:#dc2626; background:#dc2626; color:#fff; }
.reconcile-preview-actions.single { grid-template-columns:1fr; }
.reconcile-chain-dialog { width:100vw; height:72vh; max-height:72vh; border-radius:18rpx 18rpx 0 0; background:#f8fafc; display:flex; flex-direction:column; overflow:hidden; }
.reconcile-chain-scroll { flex:1 1 0; min-height:0; height:0; }
.reconcile-chain-summary { margin:18rpx 18rpx 0; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10rpx; }
.reconcile-chain-summary > view { min-width:0; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; }
.reconcile-chain-summary text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.reconcile-chain-summary text:first-child { color:#64748b; font-size:18rpx; }
.reconcile-chain-summary text:last-child { margin-top:4rpx; color:#0f172a; font-size:21rpx; font-weight:900; }
.reconcile-chain-summary--disputed > view { border-color:#fca5a5; background:#fff1f2; }
.reconcile-chain-summary--disputed > view:nth-child(n+3) text:last-child { color:#b91c1c; }
.reconcile-chain-summary--adjusted > view { border-color:#fca5a5; background:#fff1f2; }
.reconcile-chain-summary--adjusted > view:nth-child(n+3) text:last-child { color:#b91c1c; }
.reconcile-chain-dispute-result { margin:0 18rpx 14rpx; padding:12rpx; border:2rpx solid #ef4444; border-radius:10rpx; background:#fff1f2; display:grid; gap:5rpx; }
.reconcile-chain-dispute-result text:first-child { color:#991b1b; font-size:19rpx; font-weight:900; }
.reconcile-chain-dispute-result text:last-child { color:#7f1d1d; font-size:20rpx; line-height:1.45; }
.reconcile-chain-overview { margin:14rpx 18rpx 0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:grid; gap:5rpx; }
.reconcile-chain-overview text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.reconcile-chain-overview text:nth-child(2) { color:#2f6f5f; font-size:20rpx; line-height:1.45; }
.reconcile-chain-overview text:last-child { color:#64748b; font-size:18rpx; }
.reconcile-chain-list { padding:20rpx; display:grid; gap:12rpx; }
.reconcile-chain-node { padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:flex-start; gap:14rpx; }
.reconcile-chain-node > text { width:42rpx; height:42rpx; border-radius:50%; background:#e9f5f1; color:#2f6f5f; display:flex; align-items:center; justify-content:center; font-size:20rpx; font-weight:900; }
.reconcile-chain-node > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.reconcile-chain-node-title { display:flex; align-items:center; justify-content:space-between; gap:10rpx; }
.reconcile-chain-node-title text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.reconcile-chain-node-title text:last-child { padding:3rpx 8rpx; border-radius:999rpx; background:#ecfdf5; color:#047857; font-size:17rpx; }
.reconcile-chain-node > view > text:nth-child(2) { color:#334155; font-size:21rpx; word-break:break-all; }
.reconcile-chain-node > view > text:nth-child(3) { color:#64748b; font-size:18rpx; }
.reconcile-chain-node > view > .reconcile-chain-node-note { padding:7rpx 9rpx; border-radius:8rpx; background:#fff7ed; color:#b45309; font-size:18rpx; }
.reconcile-chain-node.tone-deduction > text { background:#fff8eb; color:#9a4c08; }.reconcile-chain-node.tone-exception > text { background:#f7f2ff; color:#6d28d9; }
.reconcile-chain-dispute { margin:0 18rpx 20rpx; padding:16rpx; border:1rpx solid #fed7aa; border-radius:12rpx; background:#fffaf5; display:grid; gap:12rpx; }
.reconcile-chain-dispute input,.reconcile-chain-dispute textarea { width:100%; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; color:#0f172a; font-size:21rpx; box-sizing:border-box; }
.reconcile-chain-dispute input { height:62rpx; }
.reconcile-chain-dispute textarea { height:120rpx; }
.reconcile-chain-dispute-actions { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8rpx; }
.reconcile-chain-dispute-actions button { min-width:0; height:56rpx; min-height:56rpx; margin:0; padding:0 8rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; color:#334155; font-size:19rpx; font-weight:900; }
.reconcile-chain-dispute-actions button:nth-child(2) { border-color:#f59e0b; color:#b45309; }
.reconcile-chain-dispute-actions button:last-child { color:#dc2626; }
.reconcile-chain-attachments { display:grid; gap:7rpx; }
.reconcile-chain-attachments > view { padding:9rpx 10rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; display:flex; align-items:center; gap:8rpx; }
.reconcile-chain-attachments text { flex:1; min-width:0; color:#475569; font-size:19rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.reconcile-chain-attachments button { width:auto; height:42rpx; min-height:42rpx; margin:0; padding:0 9rpx; border:0; background:transparent; color:#dc2626; font-size:18rpx; }
.top-notice { margin-bottom:14rpx; color:#475569; font-size:23rpx; text-align:center; }
.order-head-row { display:grid; grid-template-columns:minmax(0, 1fr); align-items:start; gap:12rpx; }
.order-head-row > view:first-child { min-width:0; }
.order-actions { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10rpx; }
.order-actions .small-btn,.order-actions .primary-small { width:100%; padding:0 10rpx; font-size:22rpx; white-space:nowrap; }
.order-search { height:66rpx; margin-bottom:14rpx; padding:0 12rpx 0 18rpx; border:1rpx solid #cfdbe8; border-radius:12rpx; background:#fff; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.order-search input { flex:1; min-width:0; height:60rpx; color:#0f172a; font-size:24rpx; }
.query-btn { height:50rpx; min-height:50rpx; padding:0 18rpx; }
.filter-row { margin-bottom:14rpx; display:flex; align-items:center; gap:10rpx; }
.filter-chip { margin:0; padding:0 24rpx; height:58rpx; min-height:58rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; color:#334155; font-size:23rpx; }
.filter-chip.active { background:#eaf2ff; border-color:#9ec5ff; color:#1d4ed8; font-weight:900; }
.order-count { margin-left:auto; display:flex; align-items:baseline; gap:5rpx; color:#0f172a; }
.order-count text:first-child { font-size:31rpx; font-weight:900; }
.order-count text:last-child { font-size:20rpx; }
.large-empty { min-height:250rpx; padding:68rpx 20rpx; border:1rpx dashed #d7e1ee; border-radius:12rpx; background:#fff; color:#475569; font-size:25rpx; display:flex; align-items:center; justify-content:center; text-align:center; box-sizing:border-box; }
.supplier-order-list { display:grid; gap:14rpx; }
.supplier-order-group { border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; overflow:hidden; }
.group-head { padding:18rpx; display:flex; align-items:center; gap:12rpx; }
.group-head text:nth-child(2) { flex:1; min-width:0; color:#0f172a; font-size:28rpx; font-weight:900; }
.group-head text:last-child { color:#2563eb; font-size:21rpx; }
.group-orders { padding:0 18rpx 18rpx; display:grid; gap:12rpx; }
.supplier-order-card { border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; overflow:hidden; }
.supplier-order-summary { padding:16rpx; display:flex; align-items:flex-start; gap:12rpx; }
.supplier-order-main { flex:1; min-width:0; }
.supplier-order-title-row { display:flex; align-items:flex-start; gap:10rpx; }
.supplier-order-no { flex:1; min-width:0; display:block; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-order-meta { display:block; margin-top:6rpx; color:#64748b; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex:0 0 auto; align-self:flex-start; padding:5rpx 12rpx; border-radius:999rpx; background:#eff6ff; border:1rpx solid #bfdbfe; color:#2563eb; font-size:20rpx; font-weight:900; }
.supplier-order-actions { padding:0 16rpx 16rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:12rpx; }
.supplier-order-actions button { height:64rpx; min-height:64rpx; margin:0; padding:0 16rpx; border-radius:10rpx; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:900; }
.supplier-order-actions.three-actions { grid-template-columns:repeat(3, minmax(0, 1fr)); }
.supplier-order-actions.three-actions button { padding:0 8rpx; gap:5rpx; font-size:21rpx; white-space:nowrap; }
.supplier-order-actions.shipped-actions { grid-template-columns:repeat(4, minmax(0, 1fr)); }
.supplier-order-actions.shipped-actions button { padding:0 6rpx; gap:5rpx; font-size:19rpx; white-space:nowrap; }
.shipment-button { border:1rpx solid #2f6f5f; background:#2f6f5f; color:#fff; }
.exception-button { border:1rpx solid #fca5a5; background:#fff; color:#dc2626; }
.supplier-order-exception-sheet { height:88vh; max-height:88vh; border-radius:24rpx 24rpx 0 0; background:#f8fafc; display:flex; flex-direction:column; overflow:hidden; }
.supplier-order-exception-head { flex:0 0 auto; padding:22rpx 24rpx; border-bottom:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:flex-start; justify-content:space-between; gap:18rpx; }
.supplier-order-exception-head>view { min-width:0; display:grid; gap:5rpx; }
.supplier-order-exception-title { color:#0f172a; font-size:30rpx; font-weight:900; }
.supplier-order-exception-subtitle { color:#64748b; font-size:21rpx; line-height:1.45; }
.supplier-order-exception-body { flex:1 1 0; min-height:0; height:0; padding:20rpx 24rpx; box-sizing:border-box; }
.exception-form-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.exception-form-field { min-width:0; display:grid; gap:8rpx; margin-bottom:14rpx; }
.exception-form-field>text { color:#334155; font-size:21rpx; font-weight:900; }
.exception-form-field input,.exception-form-field textarea,.exception-picker { width:100%; min-height:64rpx; padding:0 14rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; color:#0f172a; font-size:23rpx; box-sizing:border-box; }
.exception-picker { display:flex; align-items:center; }
.exception-form-field textarea { height:142rpx; min-height:142rpx; padding:14rpx; line-height:1.45; }
.exception-form-wide { margin-top:2rpx; }
.exception-material-options { display:grid; gap:10rpx; }
.exception-material-option { min-width:0; padding:12rpx 14rpx; border:1rpx solid #dbe4ef; border-radius:11rpx; background:#fff; display:flex; align-items:center; gap:10rpx; }
.exception-material-option.selected { border-color:#93c5fd; background:#eff6ff; }
.exception-material-option text { min-width:0; color:#0f172a; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.exception-submit-message { margin:4rpx 0 14rpx; padding:13rpx 15rpx; border-radius:11rpx; font-size:22rpx; line-height:1.45; }
.exception-submit-message.error { border:1rpx solid #fecaca; background:#fff1f2; color:#dc2626; }
.exception-submit-message.success { border:1rpx solid #bbf7d0; background:#f0fdf4; color:#15803d; }
.supplier-order-exception-actions { flex:0 0 auto; padding:16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#fff; display:flex; gap:12rpx; }
.supplier-order-exception-actions button { flex:1; height:72rpx; min-height:72rpx; margin:0; border-radius:12rpx; font-size:24rpx; font-weight:900; }
.supplier-order-exception-actions .secondary { border:1rpx solid #cbd5e1; background:#fff; color:#475569; }
.supplier-order-exception-actions .primary { border:0; background:#2f6f5f; color:#fff; }
.supplier-order-exception-actions button[disabled] { opacity:.55; }
.preview-button,.qr-button,.export-button { border:1rpx solid #cfdbe8; background:#fff; color:#0f172a; }
.qr-button { border-color:#bfdbfe; background:#eff6ff; color:#1d4ed8; }
.export-button { border-color:#bbf7d0; background:#f0fdf4; color:#15803d; }
.delivery-list-dialog { width:min(720rpx, calc(100vw - 40rpx)); max-height:min(1060rpx, calc(100vh - 120rpx)); border-radius:20rpx; background:#f8fafc; box-shadow:0 28rpx 70rpx rgba(15,23,42,.25); overflow:hidden; display:flex; flex-direction:column; }
.delivery-list-head { flex:0 0 auto; padding:22rpx 24rpx; border-bottom:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:flex-start; justify-content:space-between; gap:18rpx; }
.delivery-list-head-copy { min-width:0; display:grid; gap:5rpx; }
.delivery-list-title { color:#0f172a; font-size:30rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.delivery-list-subtitle { color:#64748b; font-size:21rpx; }
.delivery-list-scroll { flex:1 1 auto; min-height:260rpx; height:min(820rpx, calc(100vh - 240rpx)); }
.delivery-list-state { margin:20rpx; padding:46rpx 20rpx; border:1rpx dashed #cbd5e1; border-radius:14rpx; background:#fff; color:#64748b; font-size:23rpx; text-align:center; }
.delivery-list-state.error { border-color:#fecaca; background:#fff1f2; color:#dc2626; }
.delivery-list { padding:18rpx; display:grid; gap:14rpx; }
.delivery-list-card { border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; overflow:hidden; }
.delivery-list-card-main { padding:16rpx; display:grid; gap:10rpx; }
.delivery-list-card-title { display:flex; align-items:flex-start; gap:10rpx; }
.delivery-list-no { flex:1; min-width:0; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.delivery-list-status { flex:0 0 auto; padding:5rpx 11rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#1d4ed8; font-size:19rpx; font-weight:900; }
.delivery-list-card-meta { display:flex; flex-wrap:wrap; gap:8rpx 14rpx; }
.delivery-list-card-meta text { max-width:100%; color:#64748b; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.delivery-list-card-actions { padding:0 16rpx 16rpx; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10rpx; }
.delivery-list-card-actions button { height:58rpx; min-height:58rpx; margin:0; padding:0 8rpx; border-radius:10rpx; display:flex; align-items:center; justify-content:center; gap:5rpx; font-size:21rpx; font-weight:900; white-space:nowrap; }
.supplier-order-detail { margin:0 16rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; overflow:hidden; }
.detail-state { padding:28rpx 16rpx; color:#64748b; font-size:22rpx; text-align:center; }
.detail-state.error { color:#dc2626; background:#fff1f2; }
.order-detail-scroll { width:100%; }
.order-detail-table { min-width:1120rpx; }
.order-detail-row { min-height:62rpx; display:grid; border-bottom:1rpx solid #dbe4ef; }
.order-detail-row:last-child { border-bottom:0; }
.order-detail-row text { padding:14rpx 12rpx; border-right:1rpx solid #dbe4ef; color:#334155; font-size:21rpx; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-detail-row text:last-child { border-right:0; }
.order-detail-head { background:#eef3f8; }
.order-detail-head text { color:#475569; font-weight:900; }
.empty-chat { min-height:calc(100vh - 430rpx); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:36rpx; text-align:center; }
.hero-title { color:#001432; font-size:46rpx; line-height:1.25; font-weight:900; }
.suggestion-list { display:flex; flex-wrap:wrap; justify-content:center; gap:16rpx; padding:0 20rpx; }
.suggestion-list button { margin:0; padding:0 22rpx; height:62rpx; min-height:62rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#fff; color:#0f172a; font-size:23rpx; }
.message-row { display:flex; align-items:flex-start; margin-bottom:28rpx; padding:0 10rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { width:64rpx; height:64rpx; margin:0 14rpx; border-radius:50%; background:#2f6f5f; display:flex; align-items:center; justify-content:center; }
.is-user .avatar { background:#2563eb; }
.avatar text { color:#fff; font-size:23rpx; font-weight:900; }
.bubble-wrap { max-width:74%; min-width:0; }
.is-user .bubble-wrap { display:flex; flex-direction:column; align-items:flex-end; }
.message-meta { display:flex; gap:10rpx; margin-bottom:8rpx; }
.is-user .message-meta { justify-content:flex-end; }
.message-meta text { color:#64748b; font-size:21rpx; }
.bubble { display:inline-block; max-width:100%; padding:20rpx 24rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; }
.is-user .bubble { background:#2563eb; }
.message-content { display:block; color:#334155; font-size:27rpx; line-height:1.55; white-space:pre-wrap; word-break:break-word; }
.is-user .message-content { color:#fff; }
.widget-stack { width:100%; margin-top:12rpx; display:grid; gap:12rpx; }
.ai-widget-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.ai-widget-head { min-width:0; display:flex; align-items:flex-start; gap:10rpx; }
.ai-widget-icon { flex:0 0 auto; width:38rpx; height:38rpx; border-radius:10rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; }
.ai-widget-title-wrap { flex:1; min-width:0; display:grid; gap:3rpx; }
.ai-widget-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.ai-widget-subtitle,.ai-widget-message { display:block; color:#64748b; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-message { padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; color:#334155; font-size:22rpx; }
.ai-widget-stats { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
.ai-widget-stats view { min-width:0; padding:10rpx 8rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; }
.ai-widget-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ai-widget-stats text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.ai-widget-stats text:last-child { margin-top:3rpx; color:#64748b; font-size:19rpx; }
.ai-widget-section { min-width:0; display:grid; gap:8rpx; }
.ai-widget-section-head { display:flex; align-items:baseline; justify-content:space-between; gap:12rpx; }
.ai-widget-section-head text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.ai-widget-section-head text:last-child { color:#64748b; font-size:20rpx; }
.ai-widget-table-scroll { width:100%; min-width:0; }
.ai-widget-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.ai-widget-row { display:grid; min-height:58rpx; border-bottom:1rpx solid #e2e8f0; }
.ai-widget-row:last-child { border-bottom:0; }
.ai-widget-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-row text:last-child { border-right:0; }
.ai-widget-row-head { background:#f8fafc; }
.ai-widget-row-head text { color:#64748b; font-size:20rpx; font-weight:900; white-space:nowrap; }
.ai-widget-empty { display:block; padding:18rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; color:#94a3b8; font-size:22rpx; text-align:center; }
.typing-bubble { min-width:150rpx; }
.bottom-anchor { height:30rpx; }
.input-bar { flex:0 0 auto; display:flex; align-items:flex-end; gap:16rpx; padding:18rpx 20rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; }
.input-tool-chip { flex:0 0 auto; height:80rpx; min-height:80rpx; border-radius:16rpx; }
.order-status-dialog { width:min(680rpx, calc(100vw - 56rpx)); max-height:min(1180rpx, calc(100vh - 120rpx)); border-radius:14rpx; background:#fff; box-shadow:0 30rpx 80rpx rgba(15,23,42,.25); overflow:hidden; display:flex; flex-direction:column; }
.order-status-head { height:88rpx; padding:0 24rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.order-status-title { color:#0f172a; font-size:29rpx; font-weight:900; }
.order-status-body { flex:1 1 auto; min-height:0; padding:22rpx 24rpx 24rpx; overflow-y:auto; box-sizing:border-box; }
.order-status-form { display:grid; grid-template-columns:minmax(0, 1fr) 220rpx 104rpx; align-items:end; gap:12rpx; }
.order-status-field { min-width:0; display:grid; gap:8rpx; }
.order-status-field > text { color:#475569; font-size:22rpx; font-weight:800; }
.order-status-field input,.order-status-select { width:100%; height:64rpx; min-height:64rpx; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#0f172a; font-size:23rpx; box-sizing:border-box; }
.order-status-select { display:flex; align-items:center; justify-content:space-between; gap:10rpx; }
.order-status-select text { flex:1; min-width:0; color:#0f172a; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-status-submit { height:64rpx; min-height:64rpx; margin:0; padding:0; border:0; border-radius:8rpx; background:#2f6f5f; color:#fff; font-size:24rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.order-status-submit[disabled] { background:#94b0a9; color:#fff; opacity:1; }
.order-status-hint { display:block; margin-top:12rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.order-status-result { margin-top:24rpx; padding-top:20rpx; border-top:1rpx solid #e2e8f0; }
.order-status-section-title { display:block; color:#0f172a; font-size:26rpx; font-weight:900; }
.order-status-stats { margin-top:14rpx; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12rpx; }
.order-status-stats view { min-width:0; padding:16rpx 18rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; box-sizing:border-box; }
.order-status-stats text { display:block; }
.order-status-stats text:first-child { color:#64748b; font-size:21rpx; }
.order-status-stats text:last-child { margin-top:5rpx; color:#0f172a; font-size:27rpx; font-weight:900; }
.order-status-state { margin-top:18rpx; padding:28rpx 16rpx; border:1rpx dashed #cbd5e1; border-radius:10rpx; background:#f8fafc; color:#64748b; font-size:23rpx; text-align:center; }
.order-status-list { margin-top:18rpx; display:grid; gap:12rpx; }
.order-status-card { padding:16rpx 18rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; box-sizing:border-box; }
.order-status-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.order-status-card-head > view:first-child { flex:1; min-width:0; }
.order-status-card-head > view:last-child { flex:0 0 auto; text-align:right; }
.order-status-card-head text { display:block; }
.order-status-card-no { color:#0f172a; font-size:24rpx; font-weight:900; word-break:break-all; }
.order-status-card-status { margin-top:6rpx; color:#334155; font-size:22rpx; }
.order-status-card-head > view:last-child text:first-child { color:#64748b; font-size:21rpx; }
.order-status-card-head > view:last-child text:last-child { margin-top:5rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.order-status-card-meta { display:block; margin-top:10rpx; color:#475569; font-size:21rpx; line-height:1.45; white-space:pre-wrap; word-break:break-word; }
.order-process-dialog { width:min(1420rpx, calc(100vw - 40rpx)); height:min(1220rpx, calc(100vh - 80rpx)); border-radius:22rpx; background:#f8fafc; box-shadow:0 30rpx 80rpx rgba(15,23,42,.25); overflow:hidden; display:flex; flex-direction:column; }
.order-process-head { flex:0 0 auto; padding:24rpx 30rpx; border-bottom:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:flex-start; justify-content:space-between; gap:20rpx; }
.order-process-title { display:block; color:#0f172a; font-size:31rpx; line-height:1.3; font-weight:900; }
.order-process-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.process-close { border:1rpx solid #dbe4ef; background:#f8fafc; }
.order-process-scroll { flex:1 1 0; min-height:0; height:0; }
.process-loading,.process-empty { margin:22rpx; padding:44rpx 20rpx; border:1rpx dashed #cbd5e1; border-radius:14rpx; background:#fff; color:#64748b; font-size:23rpx; text-align:center; }
.process-loading.compact { margin:18rpx 0 0; padding:28rpx 16rpx; }
.process-overview,.process-section { margin:22rpx; padding:22rpx; border:1rpx solid #d5e0ec; border-radius:16rpx; background:#fff; box-sizing:border-box; }
.process-section { margin-top:0; }
.process-replacement-banner { margin:0 22rpx 22rpx; padding:18rpx 20rpx; border:1rpx solid #e7c89b; border-radius:14rpx; background:#fffaf0; display:grid; gap:6rpx; }
.process-replacement-title { color:#a16207; font-size:24rpx; font-weight:900; }
.process-replacement-copy { color:#78716c; font-size:20rpx; line-height:1.45; }
.process-replacement-note { color:#a16207; font-size:19rpx; font-weight:800; }
.process-technical-requirements { margin:0 0 18rpx; padding:20rpx; border:1rpx solid #d5e0ec; border-radius:12rpx; background:#f8fafc; display:grid; gap:14rpx; }
.process-technical-title { color:#0f172a; font-size:25rpx; font-weight:900; }
.process-technical-list { display:grid; gap:7rpx; }
.process-technical-list text { color:#334155; font-size:20rpx; line-height:1.5; }
.process-technical-table-scroll { width:100%; white-space:nowrap; }
.process-technical-table { min-width:760rpx; overflow:hidden; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; }
.process-technical-row { min-height:52rpx; display:grid; grid-template-columns:80rpx 180rpx repeat(3,1fr); border-bottom:1rpx solid #e2e8f0; }
.process-technical-row:last-child { border-bottom:0; }
.process-technical-row text { min-width:0; padding:12rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:19rpx; box-sizing:border-box; }
.process-technical-row text:last-child { border-right:0; }
.process-technical-head { background:#f1f5f9; }
.process-technical-head text { color:#475569; font-weight:900; }
.process-technical-mobile-list { display:none; }
.process-overview-head { display:flex; align-items:flex-start; justify-content:space-between; gap:20rpx; }
.process-overview-head > view:first-child { flex:1; min-width:0; }
.process-kicker { display:block; color:#2f6f5f; font-size:21rpx; font-weight:900; }
.process-order-no { display:block; margin-top:7rpx; color:#0f172a; font-size:34rpx; line-height:1.3; font-weight:900; word-break:break-all; }
.process-order-hint { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.process-overview-tags { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:10rpx; }
.process-overview-tags text { padding:4rpx 10rpx; border:1rpx solid #b9d4cd; border-radius:999rpx; background:#f4faf8; color:#2f6f5f; font-size:18rpx; line-height:1.3; }
.process-status { flex:0 0 auto; min-width:160rpx; padding:12rpx 16rpx; border:1rpx solid #9fc5bb; border-radius:999rpx; background:#f0f9f6; display:flex; align-items:center; justify-content:center; gap:9rpx; }
.process-status text { display:block; color:#64748b; font-size:18rpx; line-height:1.2; }
.process-status text:last-child { margin-top:2rpx; color:#2f6f5f; font-size:23rpx; font-weight:900; }
.process-exception-button { flex:0 0 auto; height:60rpx; min-height:60rpx; margin:0; padding:0 16rpx; border:1rpx solid #fecaca; border-radius:999rpx; background:#fff; color:#dc2626; display:flex; align-items:center; justify-content:center; gap:7rpx; font-size:21rpx; font-weight:800; }
.process-exception-button[disabled] { opacity:.55; }
.process-meta-grid { margin-top:20rpx; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10rpx; }
.process-meta-grid > view { min-width:0; padding:15rpx 16rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; }
.process-meta-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.process-meta-grid text:first-child { color:#64748b; font-size:20rpx; }
.process-meta-grid text:last-child { margin-top:4rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.process-section-head { margin-bottom:16rpx; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.process-section-head > view:first-child text { display:block; }
.process-section-head > view:first-child text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; }
.process-section-head > view:first-child text:last-child { margin-top:3rpx; color:#64748b; font-size:20rpx; }
.process-section-actions { min-width:0; display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:8rpx; }
.process-section-actions > button { flex:0 0 auto; height:54rpx; min-height:54rpx; margin:0; padding:0 13rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#334155; display:flex; align-items:center; justify-content:center; gap:5rpx; font-size:20rpx; }
.process-section-actions > button[disabled] { opacity:.55; }
.process-price-summary { min-height:54rpx; padding:0 12rpx; border:1rpx solid #b9d4cd; border-radius:10rpx; background:#f4faf8; display:flex; align-items:center; gap:9rpx; color:#475569; font-size:19rpx; white-space:nowrap; box-sizing:border-box; }
.process-price-summary text:nth-child(2) { padding:3rpx 8rpx; border:1rpx solid #9fc5bb; border-radius:8rpx; color:#2f6f5f; font-weight:900; }
.process-price-summary text:last-child { color:#0f172a; font-weight:900; }
.process-table-scroll { width:100%; border:1rpx solid #dbe4ef; border-radius:12rpx; box-sizing:border-box; }
.process-table { min-width:1160rpx; }
.process-table-row { min-height:60rpx; display:grid; border-bottom:1rpx solid #dbe4ef; }
.process-table-row:last-child { border-bottom:0; }
.process-table-row text { min-width:0; padding:13rpx 12rpx; border-right:1rpx solid #dbe4ef; color:#334155; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.process-table-row text:last-child { border-right:0; }
.process-table-head { background:#eef3f8; }
.process-table-head text { color:#475569; font-weight:900; }
.process-shipment-history { padding-bottom:22rpx; }
.process-history-loading { padding:28rpx 16rpx; border:1rpx dashed #cbd5e1; border-radius:10rpx; background:#f8fafc; color:#64748b; font-size:21rpx; text-align:center; }
.process-history-scroll { width:100%; border:1rpx solid #dbe4ef; border-radius:10rpx; box-sizing:border-box; }
.process-history-table { min-width:1040rpx; }
.process-history-row { min-height:58rpx; display:grid; grid-template-columns:190rpx 110rpx 110rpx 170rpx 180rpx 280rpx; border-bottom:1rpx solid #dbe4ef; }
.process-history-row:last-child { border-bottom:0; }
.process-history-row text { min-width:0; padding:12rpx; border-right:1rpx solid #dbe4ef; color:#334155; font-size:20rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.process-history-row text:last-child { border-right:0; }
.process-history-head { background:#eef3f8; }
.process-history-head text { color:#475569; font-weight:900; }
.shipment-register { padding-bottom:26rpx; }
.shipment-register-head { align-items:flex-start; }
.process-selection-actions { display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:8rpx; }
.process-selection-actions text { color:#475569; font-size:21rpx; }
.process-selection-actions button { height:50rpx; min-height:50rpx; margin:0; padding:0 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#334155; font-size:21rpx; }
.process-field { min-height:82rpx; padding:14rpx 18rpx; border:1rpx solid #b9d4cd; border-radius:13rpx; background:#f4faf8; display:flex; align-items:center; gap:13rpx; box-sizing:border-box; }
.process-field > view { flex:1; min-width:0; }
.process-field text { display:block; }
.process-field text:first-child { color:#2f6f5f; font-size:20rpx; font-weight:900; }
.process-field text:last-child { margin-top:4rpx; color:#0f172a; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.process-field.placeholder text:last-child { color:#94a3b8; }
.process-form-grid { margin-top:14rpx; display:grid; grid-template-columns:1fr 1.25fr; gap:12rpx; }
.process-form-item { min-width:0; }
.process-form-item > text { display:block; margin-bottom:7rpx; color:#475569; font-size:20rpx; font-weight:800; }
.process-form-item input { width:100%; height:70rpx; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:11rpx; background:#fff; color:#0f172a; font-size:23rpx; box-sizing:border-box; }
.process-address { margin-top:14rpx; }
.process-remark { margin-top:12rpx; }
.process-detail-list { margin-top:18rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.process-detail-item { min-width:0; padding:15rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.process-detail-item.selected { border-color:#8eb9ad; background:#f0f9f6; }
.process-check { flex:0 0 auto; }
.process-detail-main { flex:1; min-width:0; }
.process-detail-main text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.process-detail-main text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.process-detail-main text:nth-child(2) { margin-top:4rpx; color:#475569; font-size:20rpx; }
.process-detail-main text:last-child { margin-top:5rpx; color:#64748b; font-size:19rpx; }
.process-qty { flex:0 0 150rpx; }
.process-qty text { display:block; margin-bottom:5rpx; color:#64748b; font-size:18rpx; text-align:right; }
.process-qty input { width:150rpx; height:58rpx; padding:0 10rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; color:#0f172a; font-size:23rpx; text-align:center; box-sizing:border-box; }
.process-qty input[disabled] { background:#eef2f7; color:#94a3b8; }
.order-process-footer { flex:0 0 auto; padding:16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#fff; }
.order-process-footer button { width:100%; height:74rpx; min-height:74rpx; margin:0; border:0; border-radius:12rpx; background:#2f6f5f; color:#fff; display:flex; align-items:center; justify-content:center; gap:9rpx; font-size:26rpx; font-weight:900; }
.order-process-footer button[disabled] { background:#94b0a9; color:#fff; opacity:1; }
.delivery-preview-dialog { width:min(1420rpx, calc(100vw - 40rpx)); height:min(1220rpx, calc(100vh - 80rpx)); border-radius:22rpx; background:#f8fafc; box-shadow:0 30rpx 80rpx rgba(15,23,42,.25); overflow:hidden; display:flex; flex-direction:column; }
.delivery-preview-head { flex:0 0 auto; padding:24rpx 30rpx; border-bottom:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:flex-start; justify-content:space-between; gap:20rpx; }
.delivery-preview-head > view { min-width:0; display:grid; gap:5rpx; }
.delivery-preview-head text:first-child { color:#0f172a; font-size:31rpx; line-height:1.3; font-weight:900; }
.delivery-preview-head text:last-child { color:#64748b; font-size:22rpx; }
.delivery-preview-scroll { flex:1 1 0; min-height:0; height:0; }
.delivery-preview-state { margin:22rpx; padding:44rpx 20rpx; border:1rpx dashed #cbd5e1; border-radius:14rpx; background:#fff; color:#64748b; font-size:23rpx; text-align:center; }
.delivery-preview-state.error { border-color:#fecaca; background:#fff1f2; color:#dc2626; }
.delivery-print-sheet { margin:22rpx; padding:22rpx; border:1rpx solid #d5e0ec; border-radius:16rpx; background:#fff; box-sizing:border-box; }
.delivery-print-heading { padding-bottom:18rpx; border-bottom:4rpx solid #2f6f5f; display:flex; align-items:flex-start; justify-content:space-between; gap:18rpx; }
.delivery-print-heading > view:first-child { min-width:0; display:grid; gap:6rpx; }
.delivery-print-heading > view:first-child text:first-child { color:#2f6f5f; font-size:36rpx; font-weight:900; }
.delivery-print-heading > view:first-child text:last-child { color:#334155; font-size:25rpx; font-weight:900; word-break:break-all; }
.delivery-print-qr { flex:0 0 150rpx; width:150rpx; display:grid; justify-items:center; gap:6rpx; }
.delivery-print-qr image { width:128rpx; height:128rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; }
.delivery-print-qr text { color:#64748b; font-size:18rpx; text-align:center; }
.delivery-preview-summary { margin-top:18rpx; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); border-top:1rpx solid #dbe4ef; border-left:1rpx solid #dbe4ef; }
.delivery-preview-summary view { min-width:0; padding:13rpx 14rpx; border-right:1rpx solid #dbe4ef; border-bottom:1rpx solid #dbe4ef; box-sizing:border-box; }
.delivery-preview-summary view.wide { grid-column:span 2; }
.delivery-preview-summary text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.delivery-preview-summary text:first-child { color:#64748b; font-size:20rpx; }
.delivery-preview-summary text:last-child { margin-top:5rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.delivery-preview-table-scroll { width:100%; margin-top:20rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; box-sizing:border-box; }
.delivery-preview-table { min-width:1500rpx; }
.delivery-preview-row { min-height:60rpx; display:grid; grid-template-columns:80rpx 170rpx 180rpx 170rpx 160rpx 190rpx 130rpx 80rpx 130rpx 130rpx 130rpx 130rpx; border-bottom:1rpx solid #dbe4ef; }
.delivery-preview-row:last-child { border-bottom:0; }
.delivery-preview-row text { min-width:0; padding:13rpx 12rpx; border-right:1rpx solid #dbe4ef; color:#334155; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.delivery-preview-row text:last-child { border-right:0; }
.delivery-preview-row-head { background:#eef3f8; }
.delivery-preview-row-head text { color:#475569; font-weight:900; }
.delivery-preview-qr-note { margin-top:12rpx; color:#64748b; font-size:21rpx; }
.delivery-preview-footer { flex:0 0 auto; padding:16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:center; justify-content:flex-end; gap:12rpx; }
.delivery-preview-footer > text { flex:1; min-width:0; color:#dc2626; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.delivery-preview-footer button { flex:0 0 auto; min-width:126rpx; height:64rpx; min-height:64rpx; margin:0; padding:0 18rpx; border-radius:11rpx; display:flex; align-items:center; justify-content:center; gap:7rpx; font-size:23rpx; font-weight:900; }
.delivery-preview-footer button.secondary { border:1rpx solid #dbe4ef; background:#fff; color:#334155; }
.delivery-preview-footer button.primary { border:0; background:#2f6f5f; color:#fff; }
.delivery-preview-footer button[disabled] { opacity:.55; }
.delivery-qr-dialog { width:min(650rpx, calc(100vw - 52rpx)); border-radius:20rpx; background:#fff; box-shadow:0 28rpx 70rpx rgba(15,23,42,.25); overflow:hidden; }
.delivery-qr-head { padding:20rpx 22rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.delivery-qr-head > view { min-width:0; display:grid; gap:4rpx; }
.delivery-qr-head text:first-child { color:#0f172a; font-size:29rpx; font-weight:900; }
.delivery-qr-head text:last-child { color:#64748b; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.delivery-qr-state { margin:24rpx; padding:46rpx 20rpx; border:1rpx dashed #cbd5e1; border-radius:14rpx; background:#f8fafc; color:#64748b; font-size:23rpx; text-align:center; }
.delivery-qr-code { width:360rpx; height:360rpx; margin:28rpx auto 18rpx; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; box-sizing:border-box; }
.delivery-qr-code image { width:100%; height:100%; display:block; }
.delivery-qr-info { margin:0 24rpx 14rpx; padding:14rpx 16rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.delivery-qr-info text:first-child { flex:0 0 auto; color:#64748b; font-size:21rpx; }
.delivery-qr-info text:last-child { min-width:0; color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-quote-sheet { height:88vh; max-height:88vh; overflow:hidden; padding-bottom:calc(18rpx + env(safe-area-inset-bottom)); background:#fff; display:flex; flex-direction:column; }
.supplier-quote-head { flex:0 0 auto; padding:22rpx 24rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:flex-start; justify-content:space-between; gap:18rpx; }
.supplier-quote-title { display:block; color:#0f172a; font-size:31rpx; font-weight:900; }
.supplier-quote-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:23rpx; }
.supplier-quote-loading { min-height:280rpx; display:flex; align-items:center; justify-content:center; color:#64748b; font-size:24rpx; }
.supplier-quote-meta { flex:0 0 auto; padding:18rpx 24rpx 0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.supplier-quote-meta view { min-width:0; padding:13rpx 15rpx; border:1rpx solid #e2e8f0; border-radius:11rpx; background:#f8fafc; }
.supplier-quote-meta text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-quote-meta text:first-child { color:#64748b; font-size:20rpx; }
.supplier-quote-meta text:last-child { margin-top:4rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.supplier-quote-tax-tip { flex:0 0 auto; margin:14rpx 24rpx 0; padding:13rpx 16rpx; border-radius:11rpx; background:#eff6ff; color:#1d4ed8; font-size:22rpx; }
.supplier-quote-mode-hint { flex:0 0 auto; margin:14rpx 24rpx 0; padding:13rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:11rpx; background:#f8fafc; color:#475569; font-size:22rpx; font-weight:800; }
.supplier-quote-mode-error { border-color:#fed7aa; background:#fff7ed; color:#c2410c; }
.supplier-quote-field { flex:0 0 auto; margin:14rpx 24rpx 0; }
.supplier-quote-field > text { display:block; margin-bottom:7rpx; color:#334155; font-size:22rpx; font-weight:800; }
.supplier-quote-field input,.supplier-quote-field textarea,.supplier-quote-picker { width:100%; border:1rpx solid #cbd5e1; border-radius:11rpx; background:#fff; color:#0f172a; font-size:23rpx; box-sizing:border-box; }
.supplier-quote-field input,.supplier-quote-picker { height:68rpx; padding:0 16rpx; line-height:68rpx; }
.supplier-quote-field textarea { min-height:100rpx; padding:14rpx 16rpx; }
.supplier-quote-total + .supplier-quote-field { flex:0 0 auto; }
.supplier-quote-total + .supplier-quote-field textarea { height:82rpx; min-height:82rpx; max-height:82rpx; display:block; resize:none; }
.supplier-quote-picker.placeholder { color:#94a3b8; }
.supplier-quote-lines { flex:1 1 0; min-height:0; height:0; max-height:none; margin-top:14rpx; padding:0 24rpx; box-sizing:border-box; }
.supplier-quote-line { margin-bottom:10rpx; padding:15rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; gap:14rpx; }
.supplier-quote-line-main { flex:1; min-width:0; }
.supplier-quote-line-main text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-quote-line-main text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.supplier-quote-line-main text:nth-child(2) { margin-top:4rpx; color:#475569; font-size:20rpx; }
.supplier-quote-line-main text:last-child { margin-top:5rpx; color:#64748b; font-size:19rpx; }
.supplier-quote-line-price { flex:0 0 190rpx; }
.supplier-quote-line-price text { display:block; color:#64748b; font-size:19rpx; text-align:right; }
.supplier-quote-line-price input { width:190rpx; height:58rpx; margin:5rpx 0; padding:0 12rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#fff; color:#0f172a; font-size:23rpx; text-align:right; box-sizing:border-box; }
.supplier-quote-total { flex:0 0 auto; margin:12rpx 24rpx 0; padding:14rpx 16rpx; border-radius:11rpx; background:#f1f5f9; display:flex; align-items:center; justify-content:space-between; }
.supplier-quote-total text:first-child { color:#475569; font-size:23rpx; font-weight:800; }
.supplier-quote-total text:last-child { color:#dc2626; font-size:28rpx; font-weight:900; }
.supplier-quote-actions { flex:0 0 auto; padding:16rpx 24rpx 0; display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, .8fr) minmax(0, 1.2fr); gap:12rpx; }
.supplier-quote-actions button { height:72rpx; min-height:72rpx; margin:0; border-radius:12rpx; font-size:25rpx; font-weight:900; }
.supplier-quote-actions button:first-child,
.supplier-quote-actions button:nth-child(2) { border:1rpx solid #cbd5e1; background:#fff; color:#475569; }
.supplier-quote-actions button:last-child { border:0; background:#2563eb; color:#fff; }
.supplier-quote-actions button[disabled] { opacity:.55; }
.ai-reject-panel { width:100vw; max-width:100vw; padding-bottom:env(safe-area-inset-bottom); background:#fff; box-sizing:border-box; }
.ai-reject-head { padding:22rpx 24rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; }
.ai-reject-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; }
.ai-reject-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:23rpx; }
.ai-reject-body { width:100%; padding:24rpx; box-sizing:border-box; }
.ai-reject-label { display:block; margin-bottom:12rpx; color:#334155; font-size:25rpx; font-weight:800; }
.ai-reject-label::before { content:'*'; margin-right:5rpx; color:#ef4444; }
.ai-reject-picker { position:relative; width:100%; min-height:76rpx; padding:0 78rpx 0 18rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; color:#0f172a; display:flex; align-items:center; font-size:25rpx; box-sizing:border-box; }
.ai-reject-picker.placeholder { color:#94a3b8; }
.ai-reject-picker text { display:block; width:100%; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ai-reject-picker-arrow { position:absolute; right:0; top:0; bottom:0; width:72rpx; display:flex; align-items:center; justify-content:center; }
.ai-reject-reason-list { max-height:360rpx; margin-top:12rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; box-shadow:0 16rpx 36rpx rgba(15,23,42,.12); overflow:hidden; box-sizing:border-box; }
.ai-reject-reason-option { min-height:76rpx; padding:16rpx 18rpx; border-bottom:1rpx solid #edf2f7; display:flex; align-items:center; justify-content:space-between; gap:12rpx; color:#0f172a; font-size:24rpx; line-height:1.4; box-sizing:border-box; }
.ai-reject-reason-option:last-child { border-bottom:0; }
.ai-reject-reason-option.active { background:#f0fdf4; color:#15803d; font-weight:900; }
.ai-reject-reason-option text { flex:1; min-width:0; white-space:normal; word-break:break-word; }
.ai-reject-state { min-height:76rpx; padding:16rpx 18rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; color:#64748b; display:flex; align-items:center; justify-content:space-between; gap:12rpx; font-size:23rpx; box-sizing:border-box; }
.ai-reject-state.error { border-color:#fecaca; background:#fff7f7; color:#b91c1c; }
.ai-reject-state text { flex:1; min-width:0; line-height:1.45; }
.ai-reject-state button { flex:0 0 auto; width:auto; height:54rpx; min-height:54rpx; margin:0; padding:0 16rpx; border:1rpx solid #fecaca; border-radius:9rpx; background:#fff; color:#b91c1c; font-size:21rpx; }
.ai-reject-actions { padding:18rpx 24rpx; border-top:1rpx solid #dbe4ef; display:grid; grid-template-columns:1fr 1.4fr; gap:14rpx; }
.ai-reject-actions button { height:76rpx; min-height:76rpx; margin:0; padding:0 18rpx; border-radius:12rpx; font-size:26rpx; font-weight:900; }
.ai-reject-cancel { border:1rpx solid #cbd5e1; background:#fff; color:#475569; }
.ai-reject-confirm { border:0; background:#dc2626; color:#fff; }
.textbox { flex:1; min-width:0; min-height:80rpx; padding:14rpx 18rpx; border-radius:16rpx; background:#fff; box-sizing:border-box; display:flex; align-items:center; }
.message-input { width:100%; min-height:44rpx; max-height:150rpx; padding:0; border:0; background:transparent; color:#0f172a; font-size:26rpx; line-height:44rpx; box-sizing:border-box; }
.message-input-placeholder { color:#94a3b8; font-size:26rpx; line-height:44rpx; }
.circle-send { flex:0 0 auto; width:80rpx; height:80rpx; min-height:80rpx; margin:0; padding:0; border:0; border-radius:50%; background:#111827; display:flex; align-items:center; justify-content:center; }
.circle-send[disabled] { background:#d1d5db; opacity:1; }
.session-drawer { width:580rpx; max-width:84vw; height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.drawer-head { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.drawer-title { color:#0f172a; font-size:30rpx; font-weight:900; }
.drawer-nav { flex:0 0 auto; padding:18rpx 0; border-bottom:1rpx solid #e2e8f0; }
.drawer-link { width:100%; height:72rpx; min-height:72rpx; margin:0 0 10rpx; padding:0 18rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:flex-start; }
.drawer-link.active { background:#dce8f5; }
.drawer-link text { margin-left:12rpx; color:#0f172a; font-size:25rpx; font-weight:900; }
.drawer-section { flex:1; min-height:0; padding-top:18rpx; overflow:hidden; }
.project-drawer-section { flex:0 0 auto; max-height:46vh; padding-bottom:14rpx; border-bottom:1rpx solid #e2e8f0; }
.drawer-section-title { display:flex; align-items:center; padding:0 14rpx 12rpx; }
.drawer-section-title text { margin-left:10rpx; color:#64748b; font-size:24rpx; font-weight:900; }
.project-scroll { max-height:calc(46vh - 54rpx); }
.project-tree-project { padding:4rpx 0 8rpx; border:1rpx solid #dbeafe; border-radius:12rpx; background:#fff; }
.project-tree-project + .project-tree-project { margin-top:10rpx; }
.project-row { width:100%; min-height:68rpx; margin:0; padding:8rpx 14rpx; border:0; border-radius:10rpx; background:transparent; display:flex; align-items:center; justify-content:space-between; gap:10rpx; text-align:left; box-sizing:border-box; }
.project-row:active { background:#eaf2fb; }
.project-row-main { min-width:0; display:grid; gap:4rpx; }
.project-name-line { min-width:0; display:flex; align-items:center; gap:8rpx; }
.project-name-line text { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:25rpx; font-weight:900; color:#0f172a; }
.project-row-side { flex:0 0 auto; min-width:88rpx; display:flex; align-items:center; justify-content:flex-end; }
.project-date { color:#334155; font-size:20rpx; font-weight:700; }
.project-tree-mold { margin:0 10rpx 8rpx 24rpx; padding-left:12rpx; border-left:1rpx solid #bfdbfe; }
.project-mold-row,
.project-order-row { width:100%; min-height:58rpx; margin:0; padding:6rpx 10rpx; border:0; border-radius:10rpx; background:transparent; display:flex; align-items:center; justify-content:space-between; gap:10rpx; text-align:left; box-sizing:border-box; }
.project-mold-row:active,
.project-order-row:active { background:#eff6ff; }
.project-mold-row .project-name-line text { font-size:23rpx; }
.project-order-row { margin-left:20rpx; width:calc(100% - 20rpx); min-height:52rpx; }
.project-order-row .project-name-line text { max-width:210rpx; color:#334155; font-size:21rpx; font-weight:800; }
.project-order-side { flex:0 0 auto; display:flex; align-items:center; gap:8rpx; min-width:0; }
.project-order-side text:first-child:not(.project-date) { max-width:76rpx; padding:3rpx 8rpx; border:1rpx solid #99f6e4; border-radius:999rpx; background:#f0fdfa; color:#0f766e; font-size:18rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.session-scroll { height:100%; min-height:0; }
.session-empty { display:block; padding:24rpx 14rpx; color:#94a3b8; font-size:23rpx; }
.session-group { margin-bottom:18rpx; }
.session-group-label { display:block; padding:8rpx 14rpx; color:#94a3b8; font-size:21rpx; }
.session-item { min-height:72rpx; padding:12rpx 10rpx 12rpx 18rpx; border-radius:14rpx; display:flex; align-items:center; background:transparent; }
.session-item.active { background:#eaf2ff; }
.session-item.pinned { background:#fff7ed; }
.session-item.pinned.active { background:#eaf2ff; }
.session-item-main { flex:1; min-width:0; }
.session-title-line { display:flex; align-items:center; gap:8rpx; min-width:0; }
.session-title { flex:1; min-width:0; display:block; color:#0f172a; font-size:25rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.session-pin { flex:0 0 auto; padding:2rpx 8rpx; border:1rpx solid #fed7aa; border-radius:999rpx; background:#fff7ed; color:#c2410c; font-size:18rpx; font-weight:900; }
.session-time { display:block; margin-top:4rpx; color:#94a3b8; font-size:21rpx; }
.session-action { flex:0 0 auto; width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:0; border-radius:50%; background:transparent; display:flex; align-items:center; justify-content:center; }
.session-action:active { background:#e2e8f0; }
.drawer-foot { flex:0 0 auto; height:70rpx; padding:0 14rpx; border-top:1rpx solid #e2e8f0; display:flex; align-items:center; color:#64748b; }
.drawer-foot text { margin-left:12rpx; font-size:25rpx; font-weight:800; }
@media (max-width: 600px) {
  .order-process-dialog { width:calc(100vw - 32rpx); height:82vh; max-height:calc(100vh - 180rpx); border-radius:18rpx; }
  .order-process-head { padding:20rpx 22rpx; }
  .process-overview,.process-section { margin:16rpx; padding:18rpx; }
  .process-section { margin-top:0; }
  .process-replacement-banner { margin:0 16rpx 16rpx; padding:16rpx; }
  .process-technical-requirements { margin:0 0 16rpx; padding:16rpx; }
  .process-technical-table-scroll { display:none; }
  .process-technical-mobile-list { display:grid; gap:10rpx; }
  .process-technical-mobile-card { overflow:hidden; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); }
  .process-technical-mobile-card > view { min-width:0; min-height:58rpx; padding:10rpx 12rpx; border-right:1rpx solid #e2e8f0; border-bottom:1rpx solid #e2e8f0; box-sizing:border-box; display:grid; gap:4rpx; }
  .process-technical-mobile-card > view:nth-child(2n) { border-right:0; }
  .process-technical-mobile-card > view:nth-last-child(-n+2) { border-bottom:0; }
  .process-technical-mobile-card-head { grid-column:1/-1; min-height:54rpx !important; background:#f1f5f9; border-right:0 !important; display:flex !important; align-items:center; justify-content:space-between; gap:12rpx; }
  .process-technical-mobile-card-head text:first-child { color:#475569; font-size:19rpx; font-weight:900; }
  .process-technical-mobile-card-head text:last-child { color:#0f172a; font-size:20rpx; font-weight:900; text-align:right; word-break:break-word; }
  .process-technical-mobile-card > view:not(.process-technical-mobile-card-head) text:first-child { color:#64748b; font-size:18rpx; }
  .process-technical-mobile-card > view:not(.process-technical-mobile-card-head) text:last-child { color:#334155; font-size:20rpx; font-weight:800; word-break:break-word; }
  .process-overview-head { display:flex; flex-wrap:wrap; }
  .process-overview-head > view:first-child { flex:1 0 100%; }
  .process-status { width:max-content; min-width:0; margin-top:16rpx; border-radius:12rpx; }
  .process-exception-button { margin-top:16rpx; border-radius:12rpx; }
  .process-meta-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .process-section-head { align-items:flex-start; }
  .process-section-actions { width:100%; margin-top:12rpx; justify-content:flex-start; }
  .process-price-summary { width:100%; overflow-x:auto; }
  .shipment-register-head { display:block; }
  .process-selection-actions { margin-top:12rpx; justify-content:flex-start; }
  .process-form-grid,.process-detail-list { grid-template-columns:1fr; }
  .process-detail-item { align-items:flex-start; }
  .process-qty { flex-basis:126rpx; }
  .process-qty input { width:126rpx; }
  .delivery-preview-dialog { width:calc(100vw - 32rpx); height:82vh; max-height:calc(100vh - 180rpx); border-radius:18rpx; }
  .delivery-preview-head { padding:20rpx 22rpx; }
  .delivery-print-sheet { margin:16rpx; padding:18rpx; }
  .delivery-print-heading { display:block; }
  .delivery-print-qr { margin-top:14rpx; }
  .delivery-preview-summary { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .delivery-preview-footer { flex-wrap:wrap; justify-content:flex-start; }
  .delivery-preview-footer > text { flex:1 0 100%; }
  .delivery-preview-footer button { flex:1 1 0; min-width:0; padding:0 10rpx; font-size:21rpx; }
  .order-status-dialog { width:calc(100vw - 44rpx); }
  .order-status-form { grid-template-columns:1fr; }
  .order-status-submit { width:100%; }
}
button::after { border:0; }
</style>
