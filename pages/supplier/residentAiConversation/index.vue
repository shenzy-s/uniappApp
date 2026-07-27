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
            <button class="small-btn" :disabled="roleQueueLoading || supplierExceptionLoading" @click="refreshSupplierTodo">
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

            <view v-else class="supplier-order-todo-group">
              <view class="supplier-order-group-head" @click="supplierOrdersExpanded = !supplierOrdersExpanded">
                <view class="supplier-order-group-icon"><uni-icons type="list" size="17" color="#2563eb" /></view>
                <view><text>我的供应商订单</text><text>{{ roleQueueItems.length }} 项待处理</text></view>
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
                <text>{{ group.orders.length }} 单</text>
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
              <text class="active-order-label">待接单</text>
              <text class="active-order-number">{{ orderNo(activeSupplierOrderView) }}</text>
            </view>
            <button class="active-order-button" :disabled="acceptanceSubmitting" @click="openActiveAcceptance">
              查看接单信息
            </button>
          </view>
          <view v-if="!messages.length" class="supplier-chat-home">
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
      @accept="submitAiAcceptance"
      @reject="openAiRejectDialog"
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
        <view class="drawer-section">
          <view class="drawer-section-title">
            <uni-icons type="chat" size="17" color="#64748b" />
            <text>历史记录</text>
          </view>
          <scroll-view class="session-scroll" scroll-y :show-scrollbar="false">
            <text v-if="!sessionGroups.length" class="session-empty">暂无历史会话</text>
            <view v-for="group in sessionGroups" :key="group.label" class="session-group">
              <text class="session-group-label">{{ group.label }}</text>
              <view v-for="item in group.sessions" :key="item.sessionId" :class="activeHistoryId === item.sessionId ? 'session-item active' : 'session-item'" @click="openHistorySession(item)">
                <view class="session-item-main">
                  <text class="session-title">{{ item.title }}</text>
                  <text class="session-time">{{ relativeTime(item.updatedAt) }}</text>
                </view>
                <button class="session-delete" @click.stop="deleteSession(item)">
                  <uni-icons type="trash" size="15" color="#94a3b8" />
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
const acceptanceSubmitting = ref(false)
const aiRejectReason = ref('')
const sessionSummaries = ref([])
const SUPPLIER_ROLE_API_COOLDOWN_MS = 10 * 60 * 1000
const SUPPLIER_HISTORY_403_KEY = 'supplier_ai_history_403_at'
const SUPPLIER_QUEUE_403_KEY = 'supplier_ai_queue_403_at'
const historyRemoteUnavailable = ref(isSupplierRoleApiCoolingDown(SUPPLIER_HISTORY_403_KEY))
const roleQueueItems = ref([])
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const supplierExceptionItems = ref([])
const supplierExceptionArchivedItems = ref([])
const supplierExceptionLoading = ref(false)
const supplierExceptionError = ref('')
const supplierExceptionExpanded = ref(false)
const supplierOrdersExpanded = ref(true)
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
const supplierTodoSections = computed(() => [
  {
    key: 'quote',
    title: '询价报价',
    hint: '填写报价并提交采购',
    tasks: roleQueueItems.value.filter(taskRequiresPrice)
  },
  {
    key: 'acceptance',
    title: '接单确认',
    hint: '确认是否承接订单',
    tasks: roleQueueItems.value.filter((task) => !taskRequiresPrice(task))
  }
].filter((section) => section.tasks.length))

const filteredOrderRows = computed(() => {
  const query = trimText(orderQuery.value).toLowerCase()
  return orderRows.value.filter((row) => {
    // Pending supplier acceptance belongs to the todo queue, not the shipment order center.
    if (isSupplierTodoOrder(row)) return false
    const status = supplierOrderShipmentStatus(row)
    if (shipmentStatus.value === 'not_shipped' && status === 'shipped') return false
    if (shipmentStatus.value === 'shipped' && status !== 'shipped') return false
    if (!query) return true
    return [
      orderNo(row),
      firstText(row.moldNo, row.mold_no, row.modelNo, row.model_no),
      firstText(row.supplierName, row.supplier_name, row.partnerName, row.partner_name)
    ].some((value) => String(value || '').toLowerCase().includes(query))
  })
})

const groupedSupplierOrders = computed(() => {
  const map = new Map()
  filteredOrderRows.value.forEach((row) => {
    const moldNo = firstText(row.moldNo, row.mold_no, row.modelNo, row.model_no, '未分组')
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
  if (!visible.length) return []
  return [{ label: '正在对话中的会话', sessions: visible }]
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
  if (Array.isArray(response?.rows)) return response.rows
  if (Array.isArray(response?.items)) return response.items
  if (Array.isArray(response?.data?.rows)) return response.data.rows
  if (Array.isArray(response?.data?.items)) return response.data.items
  if (Array.isArray(response?.raw?.data)) return response.raw.data
  if (Array.isArray(response?.raw?.rows)) return response.raw.rows
  return []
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

function formatDateTimeText(value) {
  const text = trimText(value)
  if (!text) return '-'
  const matched = text.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})/)
  if (matched) return `${matched[1]}-${matched[2]}-${matched[3]} ${matched[4]}:${matched[5]}`
  return text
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
  return firstText(order.orderSupplierId, order.order_supplier_id, order.id)
}

function supplierOrderErpId(order = {}) {
  const payload = getObject(order.payload)
  const nestedOrder = getObject(order.order)
  const value = firstText(
    order.purchaseOrderId,
    order.purchase_order_id,
    order.erpOrderId,
    order.erp_order_id,
    payload.purchaseOrderId,
    payload.purchase_order_id,
    payload.orderId,
    payload.order_id,
    nestedOrder.purchaseOrderId,
    nestedOrder.purchase_order_id,
    nestedOrder.id,
    order.id
  )
  if (/^\d+$/.test(value)) return value
  const matched = value.match(/(?:erp-order-supplier|purchase-order|purchase_order|order):(\d+)/)
  return matched?.[1] || ''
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

function orderNo(order) {
  const nestedOrder = getObject(order.order)
  const payload = getObject(order.payload)
  const nestedPayload = getObject(nestedOrder.payload)
  return firstText(
    order.orderNo,
    order.order_no,
    order.purchaseOrderNo,
    order.purchase_order_no,
    nestedOrder.orderNo,
    nestedOrder.order_no,
    payload.orderNo,
    payload.order_no,
    nestedPayload.orderNo,
    nestedPayload.order_no,
    order.id,
    '-'
  )
}

function orderMeta(order) {
  return [
    firstText(order.moldNo, order.mold_no, order.modelNo, order.model_no),
    firstText(order.supplierName, order.supplier_name, order.partnerName, order.partner_name),
    `${detailCount(order)} 条明细`
  ].filter(Boolean).join(' · ')
}

function detailCount(order) {
  return getArray(order.details || order.items || order.lines || order.detailRows).length || Number(order.detailCount || order.detail_count || 0)
}

function supplierOrderStatusText(order) {
  const status = firstText(order.statusLabel, order.status_label, order.status, order.confirmStatus, order.confirm_status)
  const map = {
    pending: '待处理',
    pending_quote: '待报价',
    awaiting_supplier_acceptance: '待接单',
    accepted: '已接单',
    shipped: '已发货',
    completed: '已完成'
  }
  return map[status] || status || '-'
}

function supplierOrderShipmentStatus(order) {
  const status = firstText(order.shipmentStatus, order.shipment_status, order.deliveryStatus, order.delivery_status, order.status).toLowerCase()
  if (['shipped', 'delivered', '已发货', '已送货'].includes(status)) return 'shipped'
  return 'not_shipped'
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
  return {
    ...item,
    sessionId: firstText(item.sessionId, item.session_id, item.id),
    title: firstText(item.title, item.name, '供应商对话'),
    updatedAt: firstText(item.updatedAt, item.updated_at, item.lastMessageAt, item.last_message_at, item.createdAt, item.created_at)
  }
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
    const [queueRes, quoteRes] = await Promise.all([
      supplierResidentAiConversationApi.listSupplierTodoOrders(),
      supplierQuoteApi.listAllTasks({ status: 'quote_pending' })
    ])
    if (success(queueRes)) {
      const pendingQuoteRows = Number(quoteRes?.code) === API_CODE_SUCCESS
        ? (quoteRes?.rows || quoteRes?.data?.rows || [])
        : null
      roleQueueItems.value = normalizeList(queueRes.data || queueRes)
        .filter(isSupplierTodoOrder)
        .map(supplierTodoOrderToTask)
        .filter((task) => pendingQuoteRows === null || matchesPendingErpQuoteTask(task, pendingQuoteRows))
      return
    }
    roleQueueItems.value = []
    roleQueueError.value = queueRes?.message || '加载供应商待办失败'
  } catch (error) {
    roleQueueItems.value = []
    roleQueueError.value = error?.message || '加载供应商待办失败'
  } finally {
    roleQueueLoading.value = false
  }
}

async function loadSupplierOrders() {
  orderLoading.value = true
  orderError.value = ''
  orderNotice.value = ''
  try {
    const res = await supplierResidentAiConversationApi.listSupplierOrders({
      pageNum: 1,
      pageSize: 200
    })
    if (!success(res)) {
      orderRows.value = []
      orderNotice.value = '当前 ERP 角色不能查看供应商订单。'
      return
    }
    orderRows.value = normalizeList(res)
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

async function refreshSupplierTodo() {
  await Promise.all([loadRoleQueue(), loadSupplierExceptions()])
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

function deleteSession(item) {
  uni.showModal({
    title: '删除会话',
    content: `确认删除“${item.title}”？`,
    success: async (res) => {
      if (!res.confirm) return
      await supplierResidentAiConversationApi.deleteSession(item.sessionId)
      if (activeHistoryId.value === item.sessionId) startNewChat()
      await loadHistory()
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

async function openShipmentRegistration(order) {
  const erpOrderId = supplierOrderErpId(order)
  if (!erpOrderId || orderProcessLoading.value) {
    if (!erpOrderId) uni.showToast({ title: '缺少订单标识，无法登记发货', icon: 'none' })
    return
  }
  resetOrderProcess()
  processOrder.value = getObject(order)
  orderProcessLoading.value = true
  await nextTick()
  orderProcessPopup.value?.open?.('center')
  try {
    const [orderResponse, destinationResponse] = await Promise.all([
      supplierApi.getPurchaseOrder(erpOrderId),
      supplierApi.listAvailableDeliveryDestinations({ limit: 500 })
    ])
    if (!success(orderResponse)) {
      uni.showToast({ title: orderResponse?.message || '加载订单详情失败', icon: 'none' })
      return
    }
    processOrder.value = { ...getObject(order), ...getObject(orderResponse.data) }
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

function openTask(task) {
  if (taskRequiresPrice(task)) {
    return openSupplierQuoteTask(task)
  }
  return openSupplierAcceptanceTask(task)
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
    const authorized = await authGuard([
      'ai:procurementConversation:supplier',
      'supplier:aiConversation:list',
      'supplier:purchaseOrder:list'
    ], ['supplier'])
    if (!authorized) return false
    initialized.value = true
    await Promise.all([loadRoleQueue(), loadSupplierExceptions(), loadHistory()])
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
  if (initialized.value && currentMode.value === 'todo') loadRoleQueue()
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
.active-order-bar { margin-bottom:20rpx; padding:18rpx 20rpx; border:1rpx solid #fdba74; border-radius:10rpx; background:#fff7ed; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.active-order-label { display:block; color:#c2410c; font-size:22rpx; font-weight:900; }
.active-order-number { display:block; margin-top:4rpx; color:#0f172a; font-size:26rpx; font-weight:900; }
.active-order-button { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 16rpx; border:0; border-radius:10rpx; background:#2563eb; color:#fff; font-size:23rpx; font-weight:800; }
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
.panel-title,.order-title { display:block; color:#0f172a; font-size:29rpx; font-weight:900; line-height:1.3; }
.panel-subtitle,.order-subtitle { display:block; color:#64748b; font-size:22rpx; line-height:1.35; }
.state-card { margin:20rpx; padding:20rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; color:#475569; font-size:24rpx; }
.state-card.error { border-color:#fecaca; background:#fff1f2; color:#dc2626; }
.agent-empty-card { margin:22rpx; padding:26rpx 24rpx; border:1rpx dashed #bfcee0; border-radius:10rpx; background:#f8fbff; display:flex; align-items:center; gap:20rpx; }
.agent-empty-card text { display:block; }
.agent-empty-card text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.agent-empty-card text:last-child { margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.45; }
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
.drawer-section-title { display:flex; align-items:center; padding:0 14rpx 12rpx; }
.drawer-section-title text { margin-left:10rpx; color:#64748b; font-size:24rpx; font-weight:900; }
.session-scroll { height:100%; min-height:0; }
.session-empty { display:block; padding:24rpx 14rpx; color:#94a3b8; font-size:23rpx; }
.session-group { margin-bottom:18rpx; }
.session-group-label { display:block; padding:8rpx 14rpx; color:#94a3b8; font-size:21rpx; }
.session-item { min-height:72rpx; padding:12rpx 10rpx 12rpx 18rpx; border-radius:14rpx; display:flex; align-items:center; background:transparent; }
.session-item.active { background:#eaf2ff; }
.session-item-main { flex:1; min-width:0; }
.session-title { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.session-time { display:block; margin-top:4rpx; color:#94a3b8; font-size:21rpx; }
.session-delete { flex:0 0 auto; width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:0; border-radius:50%; background:transparent; display:flex; align-items:center; justify-content:center; }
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
}
button::after { border:0; }
</style>
