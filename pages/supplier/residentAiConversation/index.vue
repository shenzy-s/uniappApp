<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">供应商AI对话</text>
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
            <button class="small-btn" :disabled="roleQueueLoading || supplierExceptionLoading || archivedReconcileLoading" @click="refreshSupplierTodoPage">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>

          <view class="supplier-exception-panel">
            <view class="supplier-exception-head">
              <view class="supplier-exception-icon">
                <uni-icons type="checkbox" size="17" color="#64748b" />
              </view>
              <view class="supplier-exception-copy">
                <text>供应商异常</text>
                <text>{{ supplierExceptionLoading ? '正在读取 ERP' : `进行中 ${supplierExceptionItems.length} 项 · 已归档 ${supplierExceptionArchivedItems.length} 项` }}</text>
              </view>
              <button class="small-btn" :disabled="supplierExceptionLoading" @click="loadSupplierExceptions">
                <uni-icons type="refreshempty" size="14" color="#334155" />
                <text>刷新</text>
              </button>
              <button class="small-btn" @click="supplierExceptionExpanded = !supplierExceptionExpanded">
                <text>{{ supplierExceptionExpanded ? '收起' : '展开' }}</text>
                <uni-icons :type="supplierExceptionExpanded ? 'top' : 'bottom'" size="13" color="#64748b" />
              </button>
            </view>
            <view v-if="supplierExceptionExpanded" class="supplier-exception-body">
              <view v-if="supplierExceptionError" class="state-card error">{{ supplierExceptionError }}</view>
              <view v-else-if="!supplierExceptionItems.length" class="supplier-exception-empty">暂无进行中的异常</view>
              <view v-else class="supplier-exception-list">
                <view v-for="item in supplierExceptionItems" :key="supplierExceptionKey(item)" class="supplier-exception-card">
                  <view><text>{{ supplierExceptionTitle(item) }}</text><text>{{ supplierExceptionDescription(item) }}</text></view>
                  <button @click="openSupplierException(item)">沟通处理</button>
                </view>
              </view>
            </view>
          </view>

          <view class="agent-task-panel">
            <view class="supplier-abnormal-strip">
              <view class="abnormal-icon">
                <uni-icons type="calendar" size="16" color="#9f5f63" />
              </view>
              <view>
                <text class="abnormal-title">供应商异常</text>
                <text class="abnormal-subtitle">进行中 {{ supplierAbnormalOngoingCount }} 项 · 已归档 {{ supplierAbnormalArchivedCount }} 项</text>
              </view>
            </view>

            <view class="panel-head">
              <view>
                <text class="panel-title">当前待办任务</text>
                <text class="panel-subtitle">{{ roleQueueItems.length ? `${roleQueueItems.length} 项需要处理` : '没有需要处理的任务卡' }}</text>
              </view>
              <button class="small-btn" :disabled="roleQueueLoading || archivedReconcileLoading" @click="refreshSupplierTodoPage">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>

            <view v-if="roleQueueItems.length" class="todo-stats">
              <view><text>待处理</text><text>{{ supplierTodoStats.pending }}</text></view>
              <view><text>处理中</text><text>{{ supplierTodoStats.inProgress }}</text></view>
              <view><text>外部等待</text><text>{{ supplierTodoStats.waitingExternal }}</text></view>
            </view>

            <view v-if="roleQueueLoading && !roleQueueItems.length" class="state-card">正在读取待办...</view>
            <view v-else-if="roleQueueError" class="state-card error">{{ roleQueueError }}</view>
            <view v-else-if="!roleQueueItems.length" class="agent-empty-card">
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
                          <text>采购订单号：{{ taskOrderNumber(task) }}</text>
                          <text>{{ taskCompactStatus(task) }}</text>
                        </view>
                        <text class="supplier-todo-meta">{{ supplierTodoMeta(task) }}</text>
                      </view>
                      <button class="supplier-todo-action" :disabled="busy" @click.stop="openTask(task)">
                        <uni-icons type="list" size="15" color="#fff" />
                        <text>{{ taskRequiresPrice(task) ? '提交报价' : '确认接单' }}</text>
                      </button>
                    </view>
                  </view>
                </view>
              </view>
            </view>

            <view class="archived-reconcile-panel">
              <view class="archived-reconcile-head">
                <view>
                  <text>已归档对账记录</text>
                  <text>{{ archivedReconcileLoading ? '正在读取' : `${archivedReconcileRows.length} 条，可预览或下载 Excel` }}</text>
                </view>
                <button class="small-btn" :disabled="archivedReconcileLoading" @click="loadArchivedReconcileRows">刷新</button>
              </view>
              <view class="archived-reconcile-tools">
                <view class="archived-reconcile-search">
                  <uni-icons type="search" size="15" color="#64748b" />
                  <input v-model="archivedReconcileQueryDraft" confirm-type="search" placeholder="采购方" @confirm="applyArchivedReconcileQuery" />
                </view>
                <button class="query-btn" :disabled="archivedReconcileLoading" @click="applyArchivedReconcileQuery">搜索</button>
                <button class="small-btn" @click="archivedReconcileCollapsed = !archivedReconcileCollapsed">
                  {{ archivedReconcileCollapsed ? '展开' : '收起' }}
                </button>
              </view>
              <view v-if="!archivedReconcileCollapsed">
                <view v-if="archivedReconcileLoading && !archivedReconcileRows.length" class="state-card">正在读取对账记录...</view>
                <view v-else-if="!archivedReconcileRows.length" class="agent-empty-card">
                  <uni-icons type="list" size="19" color="#334155" />
                  <view>
                    <text>暂无已归档对账记录</text>
                    <text>当前没有网页端可同步的供应商归档对账记录。</text>
                  </view>
                </view>
                <view v-else class="archived-reconcile-list">
                  <view v-for="item in archivedReconcileRows" :key="archivedReconcileKey(item)" class="archived-reconcile-card">
                    <view class="archived-reconcile-main" @tap="previewArchivedReconcile(item)">
                      <text>已归档：{{ archivedReconcileNo(item) }}</text>
                      <text>采购方：{{ archivedReconcilePartner(item) }} / {{ archivedReconcileMonth(item) }}</text>
                    </view>
                    <view class="archived-reconcile-tags">
                      <text>已完成</text>
                      <text>外部已确认</text>
                      <text>{{ archivedReconcileTime(item) }}</text>
                    </view>
                    <view class="archived-reconcile-actions">
                      <button @tap.stop="previewArchivedReconcile(item)">预览</button>
                      <button @tap.stop="toggleArchivedReconcileExpanded(item)">展开</button>
                    </view>
                    <view v-if="expandedArchivedReconcileKey === archivedReconcileKey(item)" class="archived-reconcile-expanded">
                      <view v-if="archivedReconcileDetailLoading" class="detail-state">正在加载对账详情...</view>
                      <view v-else>
                        <view class="archived-reconcile-summary-grid">
                          <view><text>未税金额</text><text>{{ moneyText(activeArchivedReconcileStatement.amountWithoutTax) }}</text></view>
                          <view><text>税额</text><text>{{ moneyText(activeArchivedReconcileStatement.taxAmount) }}</text></view>
                          <view><text>价税合计</text><text>{{ moneyText(activeArchivedReconcileStatement.amountWithTax) }}</text></view>
                          <view><text>税率</text><text>{{ percentText(activeArchivedReconcileStatement.taxRate) }}</text></view>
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
                        <view class="archived-reconcile-mini-list">
                          <view v-for="detail in activeArchivedReconcileRows.slice(0, 3)" :key="detail.id || detail.ledgerNo">
                            <text>{{ reconcileDetailTitle(detail) }}</text>
                            <text>{{ moneyText(detail.amountWithTax) }}</text>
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

        <view v-else-if="currentMode === 'orderCenter'" class="order-page">
          <view v-if="orderNotice" class="top-notice">{{ orderNotice }}</view>

          <view class="order-head-row">
            <view>
              <text class="order-title">我的供应商订单</text>
              <text class="order-subtitle">待办显示待报价和待接单；待发货订单按模号分组查看。</text>
            </view>
            <view class="order-actions">
              <button class="small-btn" :disabled="orderLoading" @click="loadSupplierOrders">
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

                  <view class="supplier-order-actions">
                    <button class="shipment-button" @click.stop="openShipmentRegistration(order)">
                      <uni-icons type="paperplane" size="16" color="#ffffff" />
                      <text>发货登记</text>
                    </button>
                    <button class="exception-button" :disabled="exceptionOpening" @click.stop="openExceptionConsultation(order)">
                      <uni-icons type="info" size="16" color="#dc2626" />
                      <text>异常咨询</text>
                    </button>
                  </view>

                  <view v-if="expandedOrders[orderKey(order)]" class="supplier-order-detail">
                    <view v-if="orderDetailLoading[orderKey(order)]" class="detail-state">正在加载订单明细...</view>
                    <view v-else-if="orderDetailErrors[orderKey(order)]" class="detail-state error">{{ orderDetailErrors[orderKey(order)] }}</view>
                    <scroll-view v-else-if="orderDetailsFor(order).length" scroll-x class="order-detail-scroll">
                      <view class="order-detail-table">
                        <view class="order-detail-row order-detail-head">
                          <text>序号</text><text>物料号</text><text>物料名称</text><text>规格/型号</text><text>材质</text><text>订购数量</text>
                        </view>
                        <view v-for="(detail, index) in orderDetailsFor(order)" :key="detailKey(detail, index)" class="order-detail-row">
                          <text>{{ index + 1 }}</text>
                          <text>{{ detailMaterialNo(detail) }}</text>
                          <text>{{ detailMaterialName(detail) }}</text>
                          <text>{{ detailSpecification(detail) }}</text>
                          <text>{{ detailMaterial(detail) }}</text>
                          <text>{{ detailQuantity(detail) }}</text>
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
          :adjust-position="false"
          :show-confirm-bar="false"
          maxlength="1000"
          placeholder="可处理采购订单沟通、发货说明或异常咨询..."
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
            <text class="order-process-title">订单处理</text>
            <text class="order-process-subtitle">请核对订单明细，并完成当前处理。</text>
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
                  <text class="process-kicker">订单履约</text>
                  <text class="process-order-no">采购订单号：{{ orderNo(processOrder) }}</text>
                  <text class="process-order-hint">订单已接单，可在下方选择待发物料登记发货。</text>
                </view>
                <view class="process-status">
                  <uni-icons type="checkbox-filled" size="18" color="#2f6f5f" />
                  <view><text>订单状态</text><text>{{ supplierOrderStatusText(processOrder) }}</text></view>
                </view>
              </view>
              <view class="process-meta-grid">
                <view><text>采购方</text><text>{{ processBuyerName }}</text></view>
                <view><text>来源申请</text><text>{{ processSourceNo }}</text></view>
                <view><text>订单交期</text><text>{{ processRequiredDate }}</text></view>
                <view><text>明细数</text><text>{{ processOrderDetails.length }} 条</text></view>
              </view>
            </view>

            <view class="process-section">
              <view class="process-section-head">
                <view><text>料单明细</text><text>共 {{ processOrderDetails.length }} 条</text></view>
              </view>
              <scroll-view class="process-table-scroll" scroll-x :show-scrollbar="false">
                <view class="process-table">
                  <view class="process-table-row process-table-head"><text>序号</text><text>物料号</text><text>物料名称</text><text>规格/型号</text><text>材质</text><text>数量</text></view>
                  <view v-for="(detail, index) in processOrderDetails" :key="detailKey(detail, index)" class="process-table-row">
                    <text>{{ index + 1 }}</text><text>{{ detailMaterialNo(detail) }}</text><text>{{ detailMaterialName(detail) }}</text><text>{{ detailSpecification(detail) }}</text><text>{{ detailMaterial(detail) }}</text><text>{{ detailQuantity(detail) }}</text>
                  </view>
                </view>
              </scroll-view>
            </view>

            <view class="process-section shipment-register">
              <view class="process-section-head shipment-register-head">
                <view><text>发货登记</text><text>仅显示当前订单尚未发完的物料</text></view>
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

              <view class="process-form-grid">
                <view class="process-form-item"><text>物流单号 / 车牌</text><input v-model="processForm.logisticsNo" placeholder="可选" /></view>
                <view class="process-form-item"><text>预计到货时间</text><input v-model="processForm.expectedArrivalTime" placeholder="如 2026-07-20 15:00" /></view>
              </view>
              <view class="process-form-item process-remark"><text>发货备注</text><input v-model="processForm.remark" placeholder="填写本次发货说明（可选）" /></view>

              <view v-if="processDetailsLoading" class="process-loading compact">正在读取可发物料...</view>
              <view v-else-if="!processAvailableDetails.length" class="process-empty">当前订单没有可登记发货的物料。</view>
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

        <view class="order-process-footer">
          <button :disabled="orderProcessSubmitting || orderProcessLoading" @click="submitOrderShipment">
            <uni-icons type="paperplane" size="17" color="#ffffff" />
            <text>{{ orderProcessSubmitting ? '正在登记...' : '登记发货' }}</text>
          </button>
        </view>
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
            <button :disabled="quoteSubmitting" @click="closeSupplierQuote">取消</button>
            <button :disabled="quoteSubmitting || !quoteLineRows.length" @click="submitSupplierQuote">
              {{ quoteSubmitting ? '正在提交...' : '提交报价' }}
            </button>
          </view>
        </template>
      </view>
    </uni-popup>

    <supplier-order-acceptance-sheet
      ref="acceptanceSheet"
      :order="activeSupplierOrderView"
      :details="activeSupplierOrderDetails"
      :submitting="acceptanceSubmitting"
      :readonly="activeSupplierOrderReadonly"
      @accept="submitAiAcceptance"
      @reject="openAiRejectDialog"
      @ship="openAiShipmentRegistration"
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
          <text class="ai-reject-label">拒绝原因</text>
          <textarea
            v-model="aiRejectReason"
            class="ai-reject-input"
            maxlength="200"
            placeholder="请输入拒绝原因"
            :adjust-position="false"
            :show-confirm-bar="false"
          />
        </view>
        <view class="ai-reject-actions">
          <button class="ai-reject-cancel" :disabled="acceptanceSubmitting" @click="closeAiRejectDialog">取消</button>
          <button class="ai-reject-confirm" :disabled="acceptanceSubmitting" @click="submitAiRejection">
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
          <view v-if="archivedReconcileDetailLoading" class="process-loading">正在加载对账详情...</view>
          <template v-else>
            <view class="reconcile-preview-section">
              <text class="reconcile-preview-section-title">预览结果</text>
              <view class="archived-reconcile-summary-grid">
                <view><text>月份</text><text>{{ archivedReconcileMonth(activeArchivedReconcileStatement) }}</text></view>
                <view><text>币种</text><text>{{ firstText(activeArchivedReconcileStatement.currency, '人民币') }}</text></view>
                <view><text>未税金额</text><text>{{ moneyText(activeArchivedReconcileStatement.amountWithoutTax) }}</text></view>
                <view><text>税额</text><text>{{ moneyText(activeArchivedReconcileStatement.taxAmount) }}</text></view>
                <view><text>价税合计</text><text>{{ moneyText(activeArchivedReconcileStatement.amountWithTax) }}</text></view>
                <view><text>税率</text><text>{{ percentText(activeArchivedReconcileStatement.taxRate) }}</text></view>
              </view>
            </view>
            <view class="reconcile-preview-section">
              <view class="reconcile-preview-section-head">
                <text class="reconcile-preview-section-title">对账明细</text>
                <text>{{ activeArchivedReconcileRows.length }} 条</text>
              </view>
              <view v-if="!activeArchivedReconcileRows.length" class="detail-state">暂无明细</view>
              <view v-for="detail in activeArchivedReconcileRows" :key="detail.id || detail.ledgerNo" class="reconcile-preview-row">
                <view>
                  <text>{{ reconcileDetailTitle(detail) }}</text>
                  <text>{{ reconcileDetailSubtitle(detail) }}</text>
                </view>
                <text>{{ moneyText(detail.amountWithTax) }}</text>
              </view>
            </view>
            <view class="reconcile-preview-section">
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
          <button @click="downloadArchivedReconcile(activeArchivedReconcileStatement)">下载 Excel</button>
          <button @click="closeReconcilePreview">关闭</button>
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
import { computed, nextTick, onMounted, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { supplierResidentAiConversationApi } from '../../../api/supplier/residentAiConversation'
import { supplierApi } from '../../../api/supplier/supplier'
import { reconcileStatementApi } from '../../../api/reconcile/statement'
import { supplierQuoteApi } from '../../../api/supplier/quote'
import { authGuard } from '../../../router/guard'
import { AI_ACTION_FALLBACK_MESSAGE } from '../../../services/aiActionRouter'
import { openAiNotification } from '../../../services/aiNotificationRouter'

const API_CODE_SUCCESS = 200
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
const aiRejectReason = ref('')
const sessionSummaries = ref([])
const SUPPLIER_ROLE_API_COOLDOWN_MS = 10 * 60 * 1000
const SUPPLIER_HISTORY_403_KEY = 'supplier_ai_history_403_at'
const SUPPLIER_PINNED_SESSION_IDS_KEY = 'supplier_ai_pinned_session_ids'
const pinnedSessionIds = ref([])
const historyRemoteUnavailable = ref(isSupplierRoleApiCoolingDown(SUPPLIER_HISTORY_403_KEY))
const roleQueueItems = ref([])
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const supplierSupplyForms = ref({})
const supplierSupplySubmittingKey = ref('')
const supplierExceptionItems = ref([])
const supplierExceptionArchivedItems = ref([])
const supplierExceptionLoading = ref(false)
const supplierExceptionError = ref('')
const supplierExceptionExpanded = ref(false)
const supplierOrdersExpanded = ref(true)
const archivedReconcileRows = ref([])
const archivedReconcileLoading = ref(false)
const archivedReconcileQueryDraft = ref('')
const archivedReconcileQuery = ref('')
const archivedReconcileCollapsed = ref(false)
const archivedReconcileDetailLoading = ref(false)
const expandedArchivedReconcileKey = ref('')
const activeArchivedReconcileStatement = ref({})
const activeArchivedReconcileRows = ref([])
const reconcilePreviewPopup = ref(null)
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
const processDetailsLoading = ref(false)
const processOrder = ref({})
const processAvailableDetails = ref([])
const processDestinations = ref([])
const processSelectedDestinationKey = ref('')
const processForm = ref({ logisticsNo: '', expectedArrivalTime: '', remark: '' })
const scrollIntoView = ref('')
const drawerPopup = ref(null)
const acceptanceSheet = ref(null)
const quotePopup = ref(null)
const quoteLoading = ref(false)
const quoteSubmitting = ref(false)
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
const supplierTodoStats = computed(() => {
  const stats = { pending: 0, inProgress: 0, waitingExternal: 0 }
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
    tasks: supplierOrderTodoTasks.value.filter((task) => !taskRequiresPrice(task))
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
const supplierAbnormalOngoingCount = computed(() => roleQueueItems.value.filter(isSupplierAbnormalTask).length)
const supplierAbnormalArchivedCount = computed(() => 0)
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
const processSelectedDestination = computed(() => processDestinations.value.find((item) => item.key === processSelectedDestinationKey.value) || null)
const processDestinationLabels = computed(() => processDestinations.value.map(processDestinationText))
const processDestinationIndex = computed(() => Math.max(processDestinations.value.findIndex((item) => item.key === processSelectedDestinationKey.value), 0))
const processDestinationLabel = computed(() => processSelectedDestination.value ? processDestinationText(processSelectedDestination.value) : '请选择本次发货的收货点')
const processSelectedCount = computed(() => processAvailableDetails.value.filter((item) => item.selected && Number(item.deliveryQty) > 0).length)
const processBuyerName = computed(() => firstText(
  processOrder.value.buyerName,
  processOrder.value.buyer_name,
  processOrder.value.purchaserName,
  processOrder.value.purchaser_name,
  processOrder.value.companyName,
  processOrder.value.company_name,
  '-'
))
const processSourceNo = computed(() => firstText(
  processOrder.value.sourceApplicationNo,
  processOrder.value.source_application_no,
  processOrder.value.purchaseRequestNo,
  processOrder.value.purchase_request_no,
  processOrder.value.requestNo,
  processOrder.value.request_no,
  '-'
))
const processRequiredDate = computed(() => formatDateOnly(firstText(
  processOrder.value.requiredDeliveryDate,
  processOrder.value.required_delivery_date,
  processOrder.value.expectedDeliveryDate,
  processOrder.value.expected_delivery_date,
  processOrder.value.deliveryDate,
  processOrder.value.delivery_date
)) || '-')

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

function normalizeProcessDetail(item = {}, current = {}) {
  const remainingQuantity = toNumber(item.remainingQuantity ?? item.remaining_quantity)
  const quantity = toNumber(item.quantity)
  const max = remainingQuantity || quantity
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
    quantity,
    deliveredQuantity: toNumber(item.deliveredQuantity ?? item.delivered_quantity),
    returnedQuantity: toNumber(item.returnedQuantity ?? item.returned_quantity),
    remainingQuantity,
    selected: Boolean(current.selected),
    deliveryQty: Math.min(toNumber(current.deliveryQty), max)
  }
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
  if (Array.isArray(response?.items)) return response.items
  if (Array.isArray(response?.data?.rows)) return response.data.rows
  if (Array.isArray(response?.data?.items)) return response.data.items
  if (Array.isArray(response?.raw?.data)) return response.raw.data
  if (Array.isArray(response?.raw?.rows)) return response.raw.rows
  return []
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
    partnerName: item.partnerName ?? item.partner_name ?? item.supplierName ?? item.supplier_name,
    amountWithoutTax: item.amountWithoutTax ?? item.amount_without_tax,
    taxAmount: item.taxAmount ?? item.tax_amount,
    amountWithTax: item.amountWithTax ?? item.amount_with_tax,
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
    ledgerNo: item.ledgerNo ?? item.ledger_no,
    sourceChainText: item.sourceChainText ?? item.source_chain_text,
    materialName: item.materialName ?? item.material_name,
    materialNo: item.materialNo ?? item.material_no,
    partName: item.partName ?? item.part_name,
    partNo: item.partNo ?? item.part_no,
    businessAction: item.businessAction ?? item.business_action,
    businessActionLabel: item.businessActionLabel ?? item.business_action_label,
    quantity: item.quantity ?? item.qty,
    unit: item.unit,
    unitPrice: item.unitPrice ?? item.unit_price,
    amountWithTax: item.amountWithTax ?? item.amount_with_tax,
    purchaseOrderNo: item.purchaseOrderNo ?? item.purchase_order_no,
    deliveryNo: item.deliveryNo ?? item.delivery_no,
    inboundNo: item.inboundNo ?? item.inbound_no,
    returnNo: item.returnNo ?? item.return_no
  }
}

function reconcileDetailTitle(item = {}) {
  return firstText(item.ledgerNo, item.sourceChainText, item.purchaseOrderNo, item.deliveryNo, '未维护流水号')
}

function reconcileDetailSubtitle(item = {}) {
  return [
    firstText(item.materialName, item.materialNo, item.partName, item.partNo, '-'),
    firstText(item.businessActionLabel, item.businessAction),
    `数量 ${firstText(item.quantity, '0')}${item.unit || ''}`
  ].filter(Boolean).join(' · ')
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

function applyArchivedReconcileQuery() {
  archivedReconcileQuery.value = trimText(archivedReconcileQueryDraft.value)
  archivedReconcileCollapsed.value = false
  loadArchivedReconcileRows()
}

async function loadArchivedReconcileDetail(item = {}) {
  const statement = normalizeArchivedReconcileStatement(item)
  activeArchivedReconcileStatement.value = statement
  activeArchivedReconcileRows.value = []
  if (!statement.id) return
  archivedReconcileDetailLoading.value = true
  try {
    const res = await reconcileStatementApi.detail(statement.id, true)
    const payload = res?.data || res || {}
    const nextStatement = normalizeArchivedReconcileStatement(payload.statement || payload.data?.statement || statement)
    const approvalSteps = payload.approvalSteps || payload.approval_steps || payload.data?.approvalSteps || payload.data?.approval_steps
    const rows = normalizeList(payload.details || payload.rows || payload.data?.details || payload.data?.rows || [])
    activeArchivedReconcileStatement.value = {
      ...statement,
      ...nextStatement,
      workflowNodes: Array.isArray(approvalSteps) && approvalSteps.length ? approvalSteps : nextStatement.workflowNodes
    }
    activeArchivedReconcileRows.value = rows.map(normalizeArchivedReconcileDetail)
  } catch (error) {
    activeArchivedReconcileStatement.value = statement
    activeArchivedReconcileRows.value = []
    console.warn('[supplier-ai] load archived reconcile detail ignored:', error?.message || error)
  } finally {
    archivedReconcileDetailLoading.value = false
  }
}

async function previewArchivedReconcile(item = {}) {
  reconcilePreviewPopup.value?.open?.('bottom')
  expandedArchivedReconcileKey.value = archivedReconcileKey(item)
  await loadArchivedReconcileDetail(item)
}

async function toggleArchivedReconcileExpanded(item = {}) {
  const key = archivedReconcileKey(item)
  if (expandedArchivedReconcileKey.value === key) {
    expandedArchivedReconcileKey.value = ''
    return
  }
  expandedArchivedReconcileKey.value = key
  await loadArchivedReconcileDetail(item)
}

function closeReconcilePreview() {
  reconcilePreviewPopup.value?.close?.()
}

async function downloadArchivedReconcile(item = {}) {
  const statement = normalizeArchivedReconcileStatement(item)
  if (!statement.id) {
    console.warn('[supplier-ai] download archived reconcile ignored: missing statement id')
    return
  }
  try {
    await reconcileStatementApi.downloadExport(statement.id, true, `${archivedReconcileNo(statement)}.xlsx`)
  } catch (error) {
    console.warn('[supplier-ai] download archived reconcile ignored:', error?.message || error)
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

function isSupplierAbnormalTask(task) {
  const type = taskTypeRawText(task)
  const status = taskStatusText(task)
  const title = firstText(task.title, task.name).toLowerCase()
  return type.includes('exception') || type.includes('abnormal') || status.includes('exception') || title.includes('异常')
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
  return supplierOrderShipmentStatus(row) !== 'shipped'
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
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
  return firstText(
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
    erpItem.receive_mode_label,
    '公司仓库收货'
  )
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
  const nestedPayload = supplierOrderNestedPayload(order)
  const erpItem = supplierOrderErpItem(order)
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
    shipped: '已发货',
    delivered: '已发货',
    completed: '已完成'
  }
  return map[status.toLowerCase()] || status || '-'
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
  if (['shipped', 'delivered', 'shipping', 'partial', 'partial_delivery', '已发货', '已送货', '部分发货'].includes(status)) return 'shipped'
  if (supplierOrderHasShipment(order)) return 'shipped'
  return 'not_shipped'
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
  return firstText(detail.specification, detail.spec, detail.model, detail.modelNo, detail.model_no, '-')
}

function detailMaterial(detail = {}) {
  return firstText(detail.material, detail.materialGrade, detail.material_grade, detail.grade, '-')
}

function detailQuantity(detail = {}) {
  return firstText(detail.quantity, detail.orderQuantity, detail.order_quantity, detail.purchaseQuantity, detail.purchase_quantity, '0')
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
      supplierQuoteApi.listAllTasks({ status: 'quote_pending' })
    ])
    const orderQueueLoaded = success(orderQueueRes)
    const agentQueueLoaded = success(agentQueueRes)
    if (orderQueueLoaded || agentQueueLoaded) {
      const pendingQuoteRows = Number(quoteRes?.code) === API_CODE_SUCCESS
        ? (quoteRes?.rows || quoteRes?.data?.rows || [])
        : null
      const orderTasks = orderQueueLoaded
        ? normalizeList(orderQueueRes.data || orderQueueRes)
          .filter(isSupplierTodoOrder)
          .map(supplierTodoOrderToTask)
          .filter((task) => pendingQuoteRows === null || matchesPendingErpQuoteTask(task, pendingQuoteRows))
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
    roleQueueError.value = firstText(agentQueueRes?.message, orderQueueRes?.message, '加载供应商待办失败')
  } catch (error) {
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
    const query = trimText(archivedReconcileQuery.value || archivedReconcileQueryDraft.value)
    const res = await reconcileStatementApi.list({
      pageNum: 1,
      pageSize: 3,
      archiveStatus: 'archived',
      partnerName: query
    }, true)
    archivedReconcileRows.value = normalizeList(res).slice(0, 3)
  } catch (error) {
    archivedReconcileRows.value = []
    console.warn('[supplier-ai] load archived reconcile rows ignored:', error?.message || error)
  } finally {
    archivedReconcileLoading.value = false
  }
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
  return toNumber(item.remainingQuantity) || toNumber(item.quantity)
}

function resetOrderProcess() {
  processOrder.value = {}
  processAvailableDetails.value = []
  processDestinations.value = []
  processSelectedDestinationKey.value = ''
  processForm.value = { logisticsNo: '', expectedArrivalTime: '', remark: '' }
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
    processAvailableDetails.value = rows.map((item) => normalizeProcessDetail(item, currentMap.get(String(item.orderDetailId ?? item.order_detail_id ?? item.id))))
  } catch (error) {
    processAvailableDetails.value = []
    uni.showToast({ title: error?.message || '加载可发物料失败', icon: 'none' })
  } finally {
    processDetailsLoading.value = false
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
      supplierApi.listAvailableDeliveryDestinations({ limit: 500 })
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
  await loadProcessAvailableDetails()
}

function toggleProcessDetail(item) {
  const max = processDetailMax(item)
  item.selected = !item.selected
  item.deliveryQty = item.selected ? (toNumber(item.deliveryQty) || max) : 0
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
    receiverAddress: destination.receiverAddress,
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

async function openExceptionConsultation(order) {
  const targetOrderId = supplierOrderId(order)
  if (!targetOrderId || exceptionOpening.value) {
    if (!targetOrderId) uni.showToast({ title: '缺少订单标识，无法发起异常咨询', icon: 'none' })
    return
  }
  exceptionOpening.value = true
  uni.showLoading({ title: '创建异常咨询', mask: true })
  try {
    const res = await supplierResidentAiConversationApi.createSupplierExceptionSession(
      targetOrderId,
      `异常咨询：${orderNo(order)}`
    )
    if (!success(res)) {
      uni.showToast({ title: res?.message || '异常咨询创建失败', icon: 'none' })
      return
    }
    const openedSessionId = sessionIdFrom(res)
    if (!openedSessionId) {
      uni.showToast({ title: '异常咨询创建失败：未返回会话ID', icon: 'none' })
      return
    }
    const state = normalizeSessionState(res)
    sessionId.value = openedSessionId
    activeHistoryId.value = openedSessionId
    messages.value = getArray(state.messages || res.data?.messages).map(normalizeMessage).filter(messageHasDisplayContent)
    inputText.value = `反馈订单 ${orderNo(order)} 的发货异常`
    currentMode.value = 'chat'
    await loadHistory()
    scrollToBottom()
  } finally {
    uni.hideLoading()
    exceptionOpening.value = false
  }
}

function clearActiveSupplierOrder() {
  activeSupplierOrderId.value = ''
  activeSupplierOrder.value = {}
  activeSupplierOrderReadonly.value = false
  aiRejectReason.value = ''
}

function openActiveAcceptance() {
  if (activeSupplierOrderId.value) acceptanceSheet.value?.open?.()
}

function openAiRejectDialog() {
  aiRejectReason.value = ''
  aiRejectPopup.value?.open?.('bottom')
}

function closeAiRejectDialog() {
  if (acceptanceSubmitting.value) return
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
      expectedVersion: activeSupplierOrderView.value.statusVersion,
      idempotencyKey: `uniapp-ai-order-accept:${activeSupplierOrderId.value}:${Date.now()}`,
      remark: ''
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
  const reason = trimText(aiRejectReason.value)
  if (!reason) {
    uni.showToast({ title: '请输入拒绝原因', icon: 'none' })
    return
  }
  if (!activeSupplierOrderId.value || acceptanceSubmitting.value) return
  acceptanceSubmitting.value = true
  try {
    const res = await supplierApi.rejectPurchaseOrder(activeSupplierOrderId.value, {
      expectedVersion: activeSupplierOrderView.value.statusVersion,
      idempotencyKey: `uniapp-ai-order-reject:${activeSupplierOrderId.value}:${Date.now()}`,
      reason,
      remark: reason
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
  if (taskRequiresPrice(task)) {
    return openSupplierQuoteTask(task)
  }
  return openSupplierAcceptanceTodo(task)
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
    taskMaterialCount(task).replace(' 项', ' 条明细'),
    supplierName
  ].filter(Boolean).join(' · ')
}

function supplierExceptionKey(item = {}) {
  return firstText(item.id, item.exceptionNo, item.exception_no, item.orderNo, item.order_no, JSON.stringify(item))
}

function supplierExceptionTitle(item = {}) {
  return firstText(item.title, item.exceptionNo, item.exception_no, item.orderNo, item.order_no, '供应商异常')
}

function supplierExceptionDescription(item = {}) {
  return firstText(item.description, item.reason, item.question, item.remark, '供应商异常待沟通处理')
}

function openSupplierException(item = {}) {
  currentMode.value = 'chat'
  inputText.value = `沟通供应商异常：${supplierExceptionTitle(item)}。${supplierExceptionDescription(item)}`
}

async function initPage() {
  if (initialized.value) return true
  if (initializePromise) return initializePromise
  initializePromise = (async () => {
    loadPinnedSessionIds()
    const authorized = await authGuard([
      'ai:procurementConversation:supplier',
      'supplier:aiConversation:list',
      'supplier:purchaseOrder:list'
    ], ['supplier'])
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
.page { height:calc(100vh - var(--window-top)); min-height:0; background:#f3f6fb; display:flex; flex-direction:column; overflow:hidden; color:#0f172a; }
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
.supplier-exception-panel { margin-bottom:18rpx; border:1rpx solid #f2c6c6; border-radius:12rpx; background:#fff; overflow:hidden; }
.supplier-exception-head { min-height:88rpx; padding:14rpx 18rpx; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.supplier-exception-icon,.supplier-order-group-icon,.supplier-todo-card-icon { width:50rpx; height:50rpx; border-radius:10rpx; background:#fff1f2; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.supplier-exception-copy { min-width:0; flex:1; display:grid; gap:2rpx; }
.supplier-exception-copy text:first-child { font-size:26rpx; font-weight:900; }
.supplier-exception-copy text:last-child { color:#64748b; font-size:20rpx; }
.supplier-exception-head .small-btn { padding:0 12rpx; }
.supplier-exception-body { padding:0 18rpx 18rpx; }
.supplier-exception-empty { padding:20rpx; border:1rpx dashed #dbe4ef; border-radius:10rpx; color:#64748b; text-align:center; font-size:22rpx; }
.supplier-exception-list { display:grid; gap:10rpx; }
.supplier-exception-card { padding:14rpx; border:1rpx solid #fecaca; border-radius:10rpx; display:flex; align-items:center; gap:12rpx; }
.supplier-exception-card>view { min-width:0; flex:1; display:grid; gap:4rpx; }
.supplier-exception-card>view text:first-child { font-size:23rpx; font-weight:900; }
.supplier-exception-card>view text:last-child { color:#64748b; font-size:20rpx; }
.supplier-exception-card button { width:auto; height:52rpx; margin:0; padding:0 14rpx; border:0; border-radius:9rpx; background:#fff1f2; color:#b91c1c; font-size:20rpx; font-weight:900; }
.supplier-abnormal-strip { margin:18rpx 18rpx 0; padding:18rpx; border:1rpx solid #fecaca; border-radius:10rpx; background:#fff7f7; display:flex; align-items:center; gap:16rpx; }
.abnormal-icon { width:54rpx; height:54rpx; border-radius:12rpx; background:#f9e7e8; display:flex; align-items:center; justify-content:center; flex:0 0 auto; }
.abnormal-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.3; }
.abnormal-subtitle { display:block; margin-top:3rpx; color:#64748b; font-size:21rpx; line-height:1.35; }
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
.supplier-todo-action { grid-column:1/-1; justify-self:end; width:auto; height:56rpx; margin:0; padding:0 16rpx; border:0; border-radius:9rpx; background:#3f7d6d; color:#fff; display:flex; align-items:center; gap:7rpx; font-size:21rpx; font-weight:900; }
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
.archived-reconcile-tools { padding:14rpx; border-bottom:1rpx solid #e2e8f0; display:grid; grid-template-columns:minmax(0,1fr) auto auto; gap:10rpx; align-items:center; }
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
.archived-reconcile-actions { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.archived-reconcile-actions button { height:56rpx; min-height:56rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:22rpx; font-weight:900; }
.archived-reconcile-expanded { padding:14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; display:grid; gap:12rpx; }
.archived-reconcile-summary-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.archived-reconcile-summary-grid view { min-width:0; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#fff; }
.archived-reconcile-summary-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.archived-reconcile-summary-grid text:first-child { color:#64748b; font-size:20rpx; }
.archived-reconcile-summary-grid text:last-child { margin-top:4rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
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
.archived-reconcile-mini-list { display:grid; gap:8rpx; }
.archived-reconcile-mini-list view { padding:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#fff; display:flex; justify-content:space-between; gap:12rpx; }
.archived-reconcile-mini-list text:first-child { flex:1; min-width:0; color:#334155; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.archived-reconcile-mini-list text:last-child { color:#0f172a; font-size:21rpx; font-weight:900; }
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
.reconcile-preview-row > view { flex:1; min-width:0; display:grid; gap:5rpx; }
.reconcile-preview-row > view text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.reconcile-preview-row > view text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; }
.reconcile-preview-row > text { color:#0f172a; font-size:22rpx; font-weight:900; }
.reconcile-preview-actions { flex:0 0 auto; padding:16rpx 20rpx calc(16rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#fff; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.reconcile-preview-actions button { height:70rpx; min-height:70rpx; margin:0; border:1rpx solid #2f6f5f; border-radius:12rpx; background:#fff; color:#2f6f5f; font-size:24rpx; font-weight:900; }
.reconcile-preview-actions button:last-child { background:#2f6f5f; color:#fff; }
.top-notice { margin-bottom:14rpx; color:#475569; font-size:23rpx; text-align:center; }
.order-head-row { align-items:center; }
.order-head-row > view:first-child { flex:1; min-width:0; }
.order-actions { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:10rpx; }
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
.shipment-button { border:1rpx solid #2f6f5f; background:#2f6f5f; color:#fff; }
.exception-button { border:1rpx solid #fca5a5; background:#fff; color:#dc2626; }
.supplier-order-detail { margin:0 16rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; overflow:hidden; }
.detail-state { padding:28rpx 16rpx; color:#64748b; font-size:22rpx; text-align:center; }
.detail-state.error { color:#dc2626; background:#fff1f2; }
.order-detail-scroll { width:100%; }
.order-detail-table { width:1120rpx; }
.order-detail-row { min-height:62rpx; display:grid; grid-template-columns:80rpx 170rpx 210rpx 250rpx 180rpx 180rpx; border-bottom:1rpx solid #dbe4ef; }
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
.process-overview-head { display:flex; align-items:flex-start; justify-content:space-between; gap:20rpx; }
.process-overview-head > view:first-child { flex:1; min-width:0; }
.process-kicker { display:block; color:#2f6f5f; font-size:21rpx; font-weight:900; }
.process-order-no { display:block; margin-top:7rpx; color:#0f172a; font-size:34rpx; line-height:1.3; font-weight:900; word-break:break-all; }
.process-order-hint { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.process-status { flex:0 0 auto; min-width:160rpx; padding:12rpx 16rpx; border:1rpx solid #9fc5bb; border-radius:999rpx; background:#f0f9f6; display:flex; align-items:center; justify-content:center; gap:9rpx; }
.process-status text { display:block; color:#64748b; font-size:18rpx; line-height:1.2; }
.process-status text:last-child { margin-top:2rpx; color:#2f6f5f; font-size:23rpx; font-weight:900; }
.process-meta-grid { margin-top:20rpx; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10rpx; }
.process-meta-grid > view { min-width:0; padding:15rpx 16rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; }
.process-meta-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.process-meta-grid text:first-child { color:#64748b; font-size:20rpx; }
.process-meta-grid text:last-child { margin-top:4rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.process-section-head { margin-bottom:16rpx; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.process-section-head > view:first-child text { display:block; }
.process-section-head > view:first-child text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; }
.process-section-head > view:first-child text:last-child { margin-top:3rpx; color:#64748b; font-size:20rpx; }
.process-table-scroll { width:100%; border:1rpx solid #dbe4ef; border-radius:12rpx; box-sizing:border-box; }
.process-table { width:1160rpx; }
.process-table-row { min-height:60rpx; display:grid; grid-template-columns:80rpx 170rpx 200rpx 270rpx 180rpx 160rpx; border-bottom:1rpx solid #dbe4ef; }
.process-table-row:last-child { border-bottom:0; }
.process-table-row text { min-width:0; padding:13rpx 12rpx; border-right:1rpx solid #dbe4ef; color:#334155; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.process-table-row text:last-child { border-right:0; }
.process-table-head { background:#eef3f8; }
.process-table-head text { color:#475569; font-weight:900; }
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
.supplier-quote-sheet { max-height:88vh; padding-bottom:calc(18rpx + env(safe-area-inset-bottom)); background:#fff; display:flex; flex-direction:column; }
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
.supplier-quote-picker.placeholder { color:#94a3b8; }
.supplier-quote-lines { flex:1 1 auto; min-height:180rpx; max-height:430rpx; margin-top:14rpx; padding:0 24rpx; box-sizing:border-box; }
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
.supplier-quote-actions { flex:0 0 auto; padding:16rpx 24rpx 0; display:grid; grid-template-columns:1fr 1.4fr; gap:12rpx; }
.supplier-quote-actions button { height:72rpx; min-height:72rpx; margin:0; border-radius:12rpx; font-size:25rpx; font-weight:900; }
.supplier-quote-actions button:first-child { border:1rpx solid #cbd5e1; background:#fff; color:#475569; }
.supplier-quote-actions button:last-child { border:0; background:#2563eb; color:#fff; }
.supplier-quote-actions button[disabled] { opacity:.55; }
.ai-reject-panel { padding-bottom:env(safe-area-inset-bottom); background:#fff; }
.ai-reject-head { padding:22rpx 24rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; }
.ai-reject-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; }
.ai-reject-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:23rpx; }
.ai-reject-body { padding:24rpx; }
.ai-reject-label { display:block; margin-bottom:12rpx; color:#334155; font-size:25rpx; font-weight:800; }
.ai-reject-label::before { content:'*'; margin-right:5rpx; color:#ef4444; }
.ai-reject-input { width:100%; min-height:160rpx; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; color:#0f172a; font-size:25rpx; box-sizing:border-box; }
.ai-reject-actions { padding:18rpx 24rpx; border-top:1rpx solid #dbe4ef; display:grid; grid-template-columns:1fr 1.4fr; gap:14rpx; }
.ai-reject-actions button { height:76rpx; min-height:76rpx; margin:0; padding:0 18rpx; border-radius:12rpx; font-size:26rpx; font-weight:900; }
.ai-reject-cancel { border:1rpx solid #cbd5e1; background:#fff; color:#475569; }
.ai-reject-confirm { border:0; background:#dc2626; color:#fff; }
.textbox { flex:1; min-width:0; min-height:80rpx; padding:14rpx 18rpx; border-radius:16rpx; background:#fff; box-sizing:border-box; display:flex; align-items:center; }
.message-input { width:100%; min-height:44rpx; max-height:150rpx; padding:0; border:0; background:transparent; color:#0f172a; font-size:26rpx; line-height:44rpx; box-sizing:border-box; }
.message-input-placeholder { color:#94a3b8; font-size:26rpx; line-height:44rpx; }
.circle-send { flex:0 0 auto; width:80rpx; height:80rpx; min-height:80rpx; margin:0; padding:0; border:0; border-radius:50%; background:#111827; display:flex; align-items:center; justify-content:center; }
.circle-send[disabled] { background:#d1d5db; opacity:1; }
.session-drawer { width:580rpx; max-width:84vw; height:100vh; padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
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
  .process-overview-head { display:block; }
  .process-status { width:max-content; min-width:0; margin-top:16rpx; border-radius:12rpx; }
  .process-meta-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .shipment-register-head { display:block; }
  .process-selection-actions { margin-top:12rpx; justify-content:flex-start; }
  .process-form-grid,.process-detail-list { grid-template-columns:1fr; }
  .process-detail-item { align-items:flex-start; }
  .process-qty { flex-basis:126rpx; }
  .process-qty input { width:126rpx; }
  .order-status-dialog { width:calc(100vw - 44rpx); }
  .order-status-form { grid-template-columns:1fr; }
  .order-status-submit { width:100%; }
}
button::after { border:0; }
</style>
