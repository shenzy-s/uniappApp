<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">设计人员AI对话</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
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
            <button class="small-btn" :disabled="roleQueueLoading" @click="loadRoleQueue">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>

          <view v-if="erpTodoLoading || erpTodoError || erpTodoRows.length" class="erp-todo-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">ERP 业务待办</text>
                <text class="panel-subtitle">{{ erpTodoLoading ? '正在读取' : erpTodoRows.length > 0 ? `${erpTodoRows.length} 项需要处理` : '暂无业务待办' }}</text>
              </view>
              <button class="small-btn" :disabled="erpTodoLoading" @click="loadErpRoleTodos">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
            <view v-if="erpTodoError" class="state-card error">{{ erpTodoError }}</view>
            <view v-else-if="erpTodoRows.length" class="erp-todo-list">
              <button v-for="todo in erpTodoRows" :key="erpTodoKey(todo)" class="erp-todo-card" @click="openErpTodo(todo)">
                <view>
                  <text>{{ erpTodoPrimaryLabel(todo) }}</text>
                  <text>{{ erpTodoSecondaryLabel(todo) }}</text>
                </view>
                <text>{{ erpTodoSideLabel(todo) }}</text>
              </button>
            </view>
            <view v-else-if="erpTodoLoading" class="state-card">正在读取待办...</view>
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
                <text>当前没有需要处理的设计上传或图纸补充任务，设计通知请查看右上角铃铛。</text>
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
              <button class="icon-refresh" :disabled="orderLoading" @click="loadDesignOrders">
                <uni-icons type="refreshempty" size="15" color="#334155" />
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
                            <text>物料数</text>
                            <text>{{ detailItems(orderDetails[designOrderId(row)]).length || designOrderItemCount(row) }}</text>
                          </view>
                        </view>
                        <scroll-view class="table-scroll" scroll-x>
                          <view class="detail-table">
                            <view class="detail-row detail-head">
                              <text>序号</text>
                              <text>编码</text>
                              <text>名称</text>
                              <text>规格</text>
                              <text>数量</text>
                              <text>状态</text>
                            </view>
                            <view v-if="!detailItems(orderDetails[designOrderId(row)]).length" class="detail-empty">当前单据暂无可展示的物料明细。</view>
                            <view v-for="(item, index) in detailItems(orderDetails[designOrderId(row)])" :key="`${designOrderId(row)}-${index}`" class="detail-row">
                              <text>{{ displayValue(firstText(item.seq, item.lineNo, item.line_no, index + 1)) }}</text>
                              <text>{{ displayValue(firstText(item.materialNo, item.material_no, item.code)) }}</text>
                              <text>{{ displayValue(firstText(item.materialName, item.material_name, item.name)) }}</text>
                              <text>{{ displayValue(firstText(item.specification, item.spec)) }}</text>
                              <text>{{ displayValue(firstText(item.quantity, item.qty)) }}</text>
                              <text>{{ designOrderStatus(item) }}</text>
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
            <text class="view-title">设计人员工作台</text>
            <view class="guide-card">
              <uni-icons type="compose" size="18" color="#2563eb" />
              <text>支持上传五金或钢料料单，系统会解析明细，并在确认后提交设计审批。</text>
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
                </view>
                <view class="business-toggle">
                  <button :class="designBusinessType === 'new_model' ? 'active' : ''" @click="changeDesignBusinessType('new_model')">新模</button>
                  <button :class="designBusinessType === 'repair_other' ? 'active' : ''" @click="changeDesignBusinessType('repair_other')">修模改模</button>
                </view>
                <button class="attach-btn" :disabled="sending" @click="chooseDesignFile">
                  <uni-icons type="paperclip" size="17" color="#2563eb" />
                </button>
                <button class="round-send" :disabled="sending || (!inputText.trim() && !selectedFile)" @touchend.stop.prevent="sendMessage" @click.stop="sendMessage">
                  <uni-icons type="arrow-up" size="20" color="#fff" />
                </button>
              </view>
              <view v-if="selectedFile" class="file-chip">
                <text>{{ sheetTypeLabel }} / {{ businessTypeLabel }}：{{ selectedFile.name }}</text>
                <button @click="selectedFile = null">
                  <uni-icons type="closeempty" size="14" color="#64748b" />
                </button>
              </view>
            </view>
            <text class="hint-text">AI 可能会出错，请核实重要信息。</text>
          </view>

          <view v-if="loading && !messages.length" class="state-card">加载会话中...</view>

          <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
            <view class="avatar"><text>{{ message.role === 'user' ? '我' : 'AI' }}</text></view>
            <view class="bubble-wrap">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '设计人员' : '设计助手' }}</text>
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
                  <text v-if="widgetMessage(widget)" class="ai-result-message">{{ widgetMessage(widget) }}</text>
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
              <view v-if="isDesignImportInteraction(message.interaction)" class="design-upload-card">
                <view class="design-upload-head">
                  <view class="design-upload-icon"><uni-icons type="list" size="18" color="#3f7568" /></view>
                  <view>
                    <text>{{ designImportFileName(message.interaction) }}</text>
                    <text>{{ designImportSubtitle(message.interaction) }}</text>
                  </view>
                  <button @tap.stop="toggleDesignImportPreview(message.interaction)" @touchend.stop.prevent="toggleDesignImportPreview(message.interaction)" @click.stop="toggleDesignImportPreview(message.interaction)">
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
                  <scroll-view v-if="designImportPreviewRows(message.interaction).length" class="design-upload-preview-table-scroll" scroll-x>
                    <view class="widget-table" :style="designImportTableStyle(message.interaction)">
                      <view class="widget-row widget-head" :style="designImportRowStyle(message.interaction)">
                        <text v-for="column in designImportPreviewColumns(message.interaction)" :key="column.key">{{ column.label }}</text>
                      </view>
                      <view v-for="(row, rowIndex) in designImportPreviewRows(message.interaction).map(designImportPreviewRow)" :key="`design-preview-${rowIndex}`" class="widget-row" :style="designImportRowStyle(message.interaction)">
                        <text v-for="column in designImportPreviewColumns(message.interaction)" :key="column.key">{{ cellText(row[column.key]) }}</text>
                      </view>
                    </view>
                  </scroll-view>
                  <text v-else class="design-upload-preview-empty">暂未识别到可预览明细</text>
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
        <textarea v-model="inputText" class="message-input" auto-height :adjust-position="false" maxlength="-1" :show-confirm-bar="false" confirm-type="send" placeholder="输入设计人员相关问题..." placeholder-class="message-input-placeholder" />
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
          <button class="dialog-icon-btn" :disabled="dialogOrderLoading" @click="loadDialogDesignOrders"><uni-icons type="refreshempty" size="17" color="#334155" /></button>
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
              <text>{{ displayValue(firstText(row.typeLabel, row.type_label, row.materialTypeLabel, row.material_type_label)) }}</text>
              <text>{{ designOrderItemCount(row) }}</text>
              <text>{{ displayValue(firstText(row.sourceLabel, row.source_label, row.source), '-') }}</text>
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
          <button class="dialog-icon-btn" :disabled="densityLoading" @click="loadDensityRows"><uni-icons type="refreshempty" size="17" color="#334155" /></button>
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
              <text>{{ displayValue(firstText(row.material, row.materialName, row.material_name, row.name)) }}</text>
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
          <view v-if="!localSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-title">{{ group.label }}</text>
            <view v-for="item in group.items" :key="item.sessionId" :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'" @click="openHistorySession(item)">
              <view class="session-item-main">
                <text class="session-title">{{ item.title || '设计人员对话' }}</text>
                <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
              </view>
              <button class="session-delete" @click.stop="deleteHistorySession(item)"><uni-icons type="trash" size="16" color="#94a3b8" /></button>
            </view>
          </view>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { designAiConversationApi } from '../../../api/design/aiConversation'
import { designDensityApi } from '../../../api/design/density'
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
const sessionDrawer = ref(null)
const designOrderDialog = ref(null)
const densityDialog = ref(null)
const localSessions = ref([])
const roleQueueSummary = ref(null)
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const erpTodoRows = ref([])
const erpTodoLoading = ref(false)
const erpTodoError = ref('')
const orderRows = ref([])
const orderLoading = ref(false)
const orderError = ref('')
const orderQueryDraft = ref('')
const orderQuery = ref('')
const expandedMolds = ref({})
const expandedOrders = ref({})
const orderDetails = ref({})
const orderDetailLoading = ref({})
const designSheetType = ref('hardware')
const designBusinessType = ref('new_model')
const selectedFile = ref(null)
const expandedDesignImportPreviews = ref({})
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
const densityRows = ref([])
const densityLoading = ref(false)
const densitySaving = ref(false)
const densityError = ref('')
const densityQueryDraft = ref('')
const densityQuery = ref('')
const densityTotal = ref(0)
const densityEditing = ref(false)
const densityForm = ref({ id: '', material: '', density: '' })
const LOCAL_SESSIONS_KEY = 'design_ai_conversation_sessions'

const roleQueueItems = computed(() => normalizeList(roleQueueSummary.value))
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
  return Array.from(groups.entries()).map(([moldNo, rows]) => ({ moldNo, rows }))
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
const isAwaitingAiReply = computed(() => sending.value && messages.value.length > 0)
const sheetTypeLabel = computed(() => designSheetType.value === 'steel' ? '钢料' : '五金')
const businessTypeLabel = computed(() => designBusinessType.value === 'repair_other' ? '修模改模' : '新模')

function modeClass(mode, base = 'mode-tab') { return currentMode.value === mode ? `${base} active` : base }
function normalizeList(value) { return Array.isArray(value) ? value : Array.isArray(value?.items) ? value.items : Array.isArray(value?.tasks) ? value.tasks : Array.isArray(value?.rows) ? value.rows : Array.isArray(value?.data) ? value.data : Array.isArray(value?.data?.rows) ? value.data.rows : [] }
function numberValue(value, fallback = 0) { const n = Number(value); return Number.isFinite(n) ? n : fallback }
function firstText(...values) { for (const value of values) if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim(); return '' }
function displayValue(value, fallback = '-') { return firstText(value) || fallback }
function record(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : {} }
function taskPayload(task) { const payload = record(task?.payload); return Object.keys(record(payload.design)).length ? record(payload.design) : payload }
function taskKey(task) { return firstText(task?.id, task?.task_id, task?.source_biz_id, task?.title, Math.random()) }
function taskStageText(task) { const s = firstText(task?.status); return s === 'in_progress' ? '处理中' : s === 'waiting_external' ? '外部等待' : s === 'done' ? '已完成' : '待处理' }
function designTaskBadge(task) { return displayValue(firstText(taskPayload(task).stageLabel, taskPayload(task).statusLabel, taskPayload(task).status), '设计处理') }
function designTaskTitle(task) { const p = taskPayload(task); const no = firstText(p.requestNo, p.request_no, p.designNo, p.design_no, p.moldNo, task?.source_biz_id); return no ? `设计任务：${no}` : displayValue(task?.title, '设计任务') }
function designTaskMeta(task) { const p = taskPayload(task); return [{ label: '设计单', value: displayValue(firstText(p.requestNo, p.request_no, p.designNo)) }, { label: '模号', value: displayValue(firstText(p.moldNo, p.mold_no)) }, { label: '业务类型', value: displayValue(firstText(p.businessType, p.business_type, p.typeLabel)) }, { label: '当前阶段', value: displayValue(firstText(p.currentStageLabel, p.current_stage_label, p.stageLabel)) }] }
function designTaskSummary(task) { return displayValue(firstText(taskPayload(task).summary, taskPayload(task).description, task?.summary), '可在订单中心查看设计单流转与物料明细。') }
function statusLabel(value) { const text = firstText(value); const map = { pending: '待处理', design_submitted: '设计已提交', approval_pending: '待审批', approved: '已下单 / 待供应商接单', order_created: '已下单 / 待供应商接单', rejected: '已驳回' }; return map[text] || text || '-' }
function designOrderId(row) { return firstText(row.requestId, row.request_id, row.id, row.requestNo, row.request_no) }
function designOrderNo(row) {
  const no = displayValue(firstText(row.requestNo, row.request_no, row.orderNo, row.order_no), '设计单')
  const type = firstText(row.typeLabel, row.type_label, row.sourceLabel, row.source_label)
  return type && !no.includes(type) ? `${no}（${type}）` : no
}
function designOrderUpdatedAt(row) { return firstText(row.updatedAt, row.updated_at, row.lastModifiedAt, row.last_modified_at, row.lastModified, row.last_modified, row.createdAt, row.created_at, row.createTime, row.create_time) }
function designOrderStatus(row, detail = null) { return statusLabel(firstText(detail?.statusLabel, detail?.status_label, detail?.currentStatusLabel, row.statusLabel, row.status_label, row.currentStatusLabel, row.current_status_label, row.status)) }
function designOrderNextAction(row) { return displayValue(firstText(row.nextActionLabel, row.next_action_label, row.currentStageLabel, row.current_stage_label, row.stageLabel, row.stage_label), '查看详情') }
function designOrderItemCount(row) { return numberValue(row.itemCount ?? row.item_count ?? row.detailCount ?? row.detail_count, 0) }
function approvalNodeLabel(row, detail = null) { return displayValue(firstText(detail?.currentApprovalNodeName, detail?.current_approval_node_name, row.currentApprovalNodeName, row.current_approval_node_name)) }
function detailItems(detail) { return normalizeList(detail?.items).length ? normalizeList(detail.items) : normalizeList(detail?.details || detail?.materialItems) }

async function loadRoleQueue() {
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const res = await designAiConversationApi.getRoleQueueSummary()
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载设计人员待办失败')
    roleQueueSummary.value = res.data || {}
  } catch (error) {
    roleQueueError.value = error?.message || '加载设计人员待办失败'
  } finally {
    roleQueueLoading.value = false
  }
}
async function loadErpRoleTodos() {
  erpTodoLoading.value = true
  erpTodoError.value = ''
  try {
    const res = await designAiConversationApi.listProcurementRoleTodos('design_user')
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || 'ERP 业务待办读取失败')
    erpTodoRows.value = normalizeList(res.data).filter((todo) => todo.source === 'erp' && todo.todoVisible !== false)
  } catch (error) {
    erpTodoRows.value = []
    erpTodoError.value = error?.message || 'ERP 业务待办读取失败'
  } finally {
    erpTodoLoading.value = false
  }
}
function erpTodoKey(todo) {
  return firstText(todo.id, todo.businessId, todo.businessNo, todo.designOrderNo, todo.moldNo, Math.random())
}
function erpTodoPathLabel(todo, type) {
  const found = normalizeList(todo.businessTreePath).find((item) => item?.type === type && firstText(item?.label))
  return firstText(found?.label)
}
function erpTodoPrimaryLabel(todo) {
  return displayValue(firstText(erpTodoPathLabel(todo, 'mold'), todo.moldNo, todo.businessNo, todo.designOrderNo, todo.title, todo.businessType), '设计待办')
}
function erpTodoSubtitle(todo) {
  return [todo.subtitle, todo.businessNo ? `单号 ${todo.businessNo}` : '', todo.moldNo ? `模号 ${todo.moldNo}` : '', todo.purchaseOrderNo ? `采购单 ${todo.purchaseOrderNo}` : ''].filter(Boolean).join(' · ')
}
function erpTodoSecondaryLabel(todo) {
  const primary = erpTodoPrimaryLabel(todo)
  return [todo.title, erpTodoSubtitle(todo), todo.status, todo.stageCode].map((value) => firstText(value)).find((value) => value && value !== primary) || '待处理'
}
function erpTodoSideLabel(todo) {
  if (todo.actionCode === 'resubmit_design_order' || todo.stageScope === 'design_rework') return '请补充资料后重新提交'
  return [todo.subtitle, todo.actionCode, todo.stageCode, todo.businessType].map((value) => firstText(value)).find(Boolean) || '待处理'
}
function openErpTodo(todo) {
  const requestId = firstText(todo.businessId, todo.businessNo, todo.designOrderNo, todo.id)
  currentMode.value = 'orderCenter'
  orderQueryDraft.value = firstText(todo.moldNo, todo.businessNo, todo.designOrderNo)
  orderQuery.value = orderQueryDraft.value
  closeSessionDrawer()
  loadDesignOrders().then(() => {
    const row = orderRows.value.find((item) => firstText(item.requestId, item.request_id, item.requestNo, item.request_no, item.id) === requestId)
    if (row) {
      const moldNo = displayValue(firstText(row.moldNo, row.mold_no, row.projectNo, row.project_no), '未分组')
      expandedMolds.value = { ...expandedMolds.value, [moldNo]: true }
      toggleOrderDetail(row)
    }
  })
}
async function loadDesignOrders() {
  orderLoading.value = true
  orderError.value = ''
  try {
    const res = await designAiConversationApi.listDesignOrders({ pageNum: 1, pageSize: orderQuery.value ? 100 : 50, keyword: orderQuery.value || null })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '设计订单读取失败')
    orderRows.value = normalizeList(res.data)
    if (designOrderGroups.value[0] && !Object.keys(expandedMolds.value).length) expandedMolds.value = { [designOrderGroups.value[0].moldNo]: true }
  } catch (error) {
    orderError.value = error?.message || '设计订单读取失败'
  } finally {
    orderLoading.value = false
  }
}
function applyOrderQuery() { orderQuery.value = orderQueryDraft.value.trim(); loadDesignOrders() }
function toggleMoldGroup(moldNo) { expandedMolds.value = { ...expandedMolds.value, [moldNo]: !expandedMolds.value[moldNo] } }
async function toggleOrderDetail(row) {
  const id = designOrderId(row)
  expandedOrders.value = { ...expandedOrders.value, [id]: !expandedOrders.value[id] }
  if (!expandedOrders.value[id] || orderDetails.value[id]) return
  orderDetailLoading.value = { ...orderDetailLoading.value, [id]: true }
  const res = await designAiConversationApi.getDesignOrderDetail(id)
  if (res.code === API_CODE_SUCCESS) orderDetails.value = { ...orderDetails.value, [id]: res.data || {} }
  else toast.error(res.message || '设计订单详情读取失败')
  orderDetailLoading.value = { ...orderDetailLoading.value, [id]: false }
}

function normalizeMessage(raw = {}, designImportPreviewMap = new Map()) {
  const role = raw.role || raw.sender || raw.messageRole || 'assistant'
  const widgets = normalizeList(raw.widgets).length ? normalizeList(raw.widgets) : normalizeList(raw.messageWidgets || raw.message_widgets || raw.dataWidgets || raw.data_widgets)
  const metadata = record(raw.metadata || raw.meta || raw.data || raw.payload)
  const interaction = normalizeInteraction(raw.interaction || raw.interactionRequest || raw.interaction_request || metadata.interaction || metadata.interactionRequest || metadata.interaction_request || raw)
  const content = firstText(raw.content, raw.text, raw.displayContent)
  if (interaction) {
    interaction.__messageContent = content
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
function extractState(response = {}) { return response.state || response.data?.state || response.data || {} }
function applySessionState(state = {}) {
  const stateMessages = normalizeList(state.messages)
  const previewMap = buildDesignImportPreviewMap(state)
  messages.value = stateMessages.map((message) => normalizeMessage(message, previewMap)).filter(messageHasDisplayContent)
  sessionId.value = firstText(state.id, state.sessionId, state.session_id, sessionId.value)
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
async function sendMessage() {
  const content = inputText.value.trim()
  const file = selectedFile.value
  if ((!content && !file) || sending.value) return
  inputText.value = ''
  selectedFile.value = null
  currentMode.value = 'chat'
  const uploadLabel = `${sheetTypeLabel.value}/${businessTypeLabel.value}`
  const userText = file ? `${uploadLabel}：${file.name}${content ? `\n${content}` : ''}` : content
  const optimisticMessage = normalizeMessage({ role: 'user', content: userText, createdAt: new Date().toISOString() })
  messages.value = [...messages.value, optimisticMessage]
  const assistantCountBefore = messages.value.filter((message) => message.role === 'assistant').length
  sending.value = true
  scrollToBottom()
  try {
    await ensureSession(content.slice(0, 30) || userText.slice(0, 30) || '设计人员对话')
    if (file) {
      const uploadRes = await designAiConversationApi.parseDesignUpload(sessionId.value, file.path || file.tempFilePath, designSheetType.value, designBusinessType.value)
      if (uploadRes.code !== API_CODE_SUCCESS) throw new Error(uploadRes.message || '设计上传失败')
    }
    if (content) {
      const res = await designAiConversationApi.sendMessage(sessionId.value, content)
      if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '发送失败')
    }
    const refreshed = await refreshCurrentSessionMessages(assistantCountBefore)
    if (!refreshed && file) messages.value = [...messages.value, normalizeMessage({ role: 'assistant', content: '料单已上传，正在解析结果；请在会话卡片中核对后继续确认。', createdAt: new Date().toISOString() })]
    syncSidebarSummaries()
  } catch (error) {
    toast.error(error?.message || '发送失败')
  } finally {
    sending.value = false
    scrollToBottom()
  }
}
function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)) }
async function refreshCurrentSessionMessages(minAssistantCount = 0) {
  if (!sessionId.value) return false
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (attempt > 0) await wait(700)
    const res = await designAiConversationApi.getSession(sessionId.value)
    if (res.code !== API_CODE_SUCCESS) continue
    const state = extractState(res)
    if (!normalizeList(state.messages).length) continue
    applySessionState(state)
    if (messages.value.filter((message) => message.role === 'assistant').length > minAssistantCount) return true
  }
  return false
}
function changeDesignSheetType(value) { designSheetType.value = value; selectedFile.value = null }
function changeDesignBusinessType(value) { designBusinessType.value = value }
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
    const res = await designDensityApi.list({ pageNum: 1, pageSize: 10, material: densityQuery.value || null, keyword: densityQuery.value || null })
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
function densityId(row) { return firstText(row.id, row.materialId, row.material_id, row.material, row.name) }
function startCreateDensity() {
  densityEditing.value = true
  densityForm.value = { id: '', material: '', density: '' }
}
function startEditDensity(row) {
  densityEditing.value = true
  densityForm.value = {
    id: densityId(row),
    material: firstText(row.material, row.materialName, row.material_name, row.name),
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
    const payload = { material, density: Number(density) }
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
    content: `确认删除 ${displayValue(firstText(row.material, row.materialName, row.name))}？`,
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
  chooseDesignFile()
}
function chooseDesignFile() {
  const choose = uni.chooseMessageFile || uni.chooseFile
  if (!choose) {
    toast.error('当前端不支持选择文件')
    return
  }
  choose({ count: 1, type: 'file', success: (res) => { selectedFile.value = res.tempFiles?.[0] || null } })
}

async function openTodo() { currentMode.value = 'todo'; closeSessionDrawer(); await Promise.all([loadErpRoleTodos(), loadRoleQueue()]) }
async function openOrderCenter() { currentMode.value = 'orderCenter'; closeSessionDrawer(); await loadDesignOrders() }
function startNewChat() { currentMode.value = 'chat'; sessionId.value = ''; messages.value = []; inputText.value = ''; selectedFile.value = null; closeSessionDrawer() }
async function openHistorySession(item) {
  currentMode.value = 'chat'; sessionId.value = item.sessionId; closeSessionDrawer(); loading.value = true
  try {
    const res = await designAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载会话失败')
    applySessionState(extractState(res))
  } catch (error) { toast.error(error?.message || '加载会话失败') } finally { loading.value = false }
}
async function deleteHistorySession(item) {
  const res = await designAiConversationApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS) return toast.error(res.message || '删除失败')
  localSessions.value = localSessions.value.filter((session) => session.sessionId !== item.sessionId)
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
}
function openSessionDrawer() { sessionDrawer.value?.open?.() }
function closeSessionDrawer() { sessionDrawer.value?.close?.() }
function loadLocalSessions() { const stored = uni.getStorageSync(LOCAL_SESSIONS_KEY); localSessions.value = Array.isArray(stored) ? stored.map(normalizeSessionSummary).filter((item) => item.sessionId && !isResidentSessionSummary(item)) : []; uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value); syncSidebarSummaries() }
async function syncSidebarSummaries() {
  const res = await designAiConversationApi.listSidebarSummaries()
  if (res.code !== API_CODE_SUCCESS) return
  const remote = normalizeList(res.data).map(normalizeSessionSummary).filter((item) => item.sessionId && !isResidentSessionSummary(item))
  localSessions.value = remote.length ? remote : []
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
}
function saveLocalSession(item) { const normalized = normalizeSessionSummary(item); if (!normalized.sessionId || isResidentSessionSummary(normalized)) return; localSessions.value = [normalized, ...localSessions.value.filter((session) => session.sessionId !== normalized.sessionId && !isResidentSessionSummary(session))].slice(0, 20); uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value) }
function normalizeSessionSummary(item = {}) {
  const title = firstText(item.title, item.summary, item.preview, item.lastMessage, item.last_message, item.name, '设计人员对话')
  return {
    sessionId: firstText(item.sessionId, item.session_id, item.id, item.conversationId, item.conversation_id),
    title: title.length > 18 ? `${title.slice(0, 18)}...` : title,
    updatedAt: firstText(item.updatedAt, item.updated_at, item.lastMessageAt, item.last_message_at, item.createdAt, item.created_at, new Date().toISOString())
  }
}
function isResidentSessionSummary(item = {}) {
  const title = firstText(item.title, item.name)
  const roleKey = firstText(item.roleContextKey, item.role_context_key, item.roleResident, item.role_resident)
  return title === '设计人员常驻会话' || title.includes('常驻会话') || roleKey === 'design_user_resident'
}

function messageKey(message, index) { return firstText(message.id, message.messageId, `${message.role}-${index}`) }
function widgetTitle(widget) { return displayValue(firstText(widget.title, widget.name, widget.label), '查询结果') }
function widgetSubtitle(widget) { return firstText(widget.subtitle, widget.description, widget.summary) }
function widgetBadge(widget) { return firstText(widget.badge, widget.status, widget.mode) }
function widgetMessage(widget) { return firstText(widget.message, widget.content, widget.note) }
function widgetSections(widget) { const sections = normalizeList(widget.sections); if (sections.length) return sections; const rows = normalizeList(widget.rows || widget.items || widget.data); return rows.length ? [{ title: firstText(widget.tableTitle, '明细'), rows, columns: widget.columns }] : [] }
function widgetSectionTitle(section) { return displayValue(firstText(section.title, section.label, section.name), '明细') }
function widgetRows(section) { return normalizeList(section.rows || section.items || section.data) }
function widgetColumns(section) { const cols = normalizeList(section.columns).map((c) => ({ key: firstText(c.key, c.dataIndex, c.field, c.name), label: firstText(c.label, c.title, c.name) })).filter((c) => c.key); if (cols.length) return cols; return Object.keys(widgetRows(section)[0] || {}).slice(0, 4).map((key) => ({ key, label: key })) }
function widgetTableStyle(section) { const count = Math.max(widgetColumns(section).length, 1); return `min-width:${Math.max(count * 150, 520)}rpx;` }
function widgetRowStyle(section) { return `grid-template-columns: repeat(${Math.max(widgetColumns(section).length, 1)}, minmax(130rpx, 1fr));` }
function cellText(value) { if (value === undefined || value === null || value === '') return '-'; if (typeof value === 'object') return firstText(value.label, value.name, value.title, JSON.stringify(value)); return String(value) }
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
function designImportInteractionKey(interaction) {
  const values = record(interaction?.values || interaction?.draftData || interaction?.draft_data)
  return firstText(values.idempotencyKey, values.idempotency_key, interaction?.id)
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
function normalizeDesignImportPreview(source) {
  const data = record(source)
  const parseResult = record(data.parseResult || data.parse_result)
  const rows = normalizeList(data.previewRows || data.preview_rows || parseResult.previewRows || parseResult.preview_rows || data.rows || data.items)
  const key = firstText(data.idempotencyKey, data.idempotency_key, parseResult.idempotencyKey, parseResult.idempotency_key)
  if (!key && !rows.length && !firstText(data.fileName, data.file_name, parseResult.fileName, parseResult.file_name)) return null
  return {
    id: key || firstText(data.id, data.parseSessionId, data.parse_session_id, data.fileName, data.file_name),
    idempotencyKey: key,
    fileName: firstText(data.displayFileName, data.display_file_name, data.originalFilename, data.original_filename, data.fileName, data.file_name, parseResult.displayFileName, parseResult.display_file_name, parseResult.originalFilename, parseResult.original_filename, parseResult.fileName, parseResult.file_name),
    sheetType: firstText(data.sheetType, data.sheet_type, parseResult.sheetType, parseResult.sheet_type),
    moldCode: firstText(data.moldCode, data.mold_code, parseResult.moldCode, parseResult.mold_code),
    totalQuantity: firstText(data.totalQuantity, data.total_quantity, parseResult.totalQuantity, parseResult.total_quantity),
    statusLabel: firstText(data.statusLabel, data.status_label, data.importStatus, data.import_status, 'parsed'),
    previewRows: rows,
    errors: normalizeList(data.errors || parseResult.errors),
    warnings: normalizeList(data.warnings || parseResult.warnings),
    missingItems: normalizeList(data.missingItems || data.missing_items || parseResult.missingItems || parseResult.missing_items)
  }
}
function previewFromDesignImportWidget(widgets, interaction) {
  const widget = normalizeList(widgets).find((item) => firstText(item.type) === 'procurement.design_import.parse')
  if (!widget) return null
  const section = normalizeList(widget.sections)[0] || {}
  const rows = normalizeList(section.rows || widget.rows || widget.items)
  return {
    id: designImportInteractionKey(interaction),
    idempotencyKey: designImportInteractionKey(interaction),
    fileName: firstText(widget.title).replace(/^设计文件解析：/, ''),
    sheetType: '',
    moldCode: '',
    totalQuantity: '',
    statusLabel: firstText(normalizeList(widget.badges)[0], 'parsed'),
    previewRows: rows,
    errors: [],
    warnings: [],
    missingItems: []
  }
}
function designImportTitle(interaction) { return firstText(interaction?.title, '提交设计审批') }
function designImportFileName(interaction) {
  const values = designImportValues(interaction)
  const nested = firstText(
    findFirstDeep(values, ['fileName', 'file_name', 'originalFileName', 'original_file_name', 'uploadFileName', 'upload_file_name', 'name']),
    findFirstDeep(interaction, ['fileName', 'file_name', 'originalFileName', 'original_file_name', 'uploadFileName', 'upload_file_name', 'name'])
  )
  const fromContent = firstText(interaction?.__messageContent).match(/设计文件\s+(.+?)\s+已解析/)
  return displayValue(firstText(values.fileName, values.file_name, values.originalFilename, values.original_filename, values.displayFileName, values.display_file_name, values.originalFileName, values.original_file_name, values.uploadFileName, values.upload_file_name, nested, fromContent?.[1]), '设计上传文件')
}
function designImportSubtitle(interaction) {
  const values = designImportValues(interaction)
  const sheetType = firstText(values.sheetTypeLabel, values.sheet_type_label, values.sheetType, values.sheet_type, findFirstDeep(values, ['sheetType', 'sheet_type']), findFirstDeep(interaction, ['sheetType', 'sheet_type']))
  const type = sheetType === 'steel' || sheetType === '钢料' ? '钢料' : '五金'
  const previewRows = designImportPreviewRows(interaction)
  const count = firstText(values.lineCount, values.line_count, values.previewRowCount, values.preview_row_count, values.totalRows, values.total_rows, previewRows.length || '')
  const mold = firstText(values.moldCode, values.mold_code, values.moldNo, values.mold_no, findFirstDeep(values, ['moldCode', 'mold_code', 'moldNo', 'mold_no']), findFirstDeep(interaction, ['moldCode', 'mold_code', 'moldNo', 'mold_no']))
  return [type, count ? `${count} 条明细` : '', mold ? `模号 ${mold}` : ''].filter(Boolean).join(' · ')
}
function designImportPreviewKey(interaction) { return firstText(designImportInteractionKey(interaction), designImportFileName(interaction), JSON.stringify(designImportValues(interaction)).slice(0, 80)) }
function isDesignImportPreviewOpen(interaction) { return Boolean(expandedDesignImportPreviews.value[designImportPreviewKey(interaction)]) }
function toggleDesignImportPreview(interaction) {
  const key = designImportPreviewKey(interaction)
  expandedDesignImportPreviews.value = { ...expandedDesignImportPreviews.value, [key]: !expandedDesignImportPreviews.value[key] }
}
function designImportPreviewColumnsForRow(row = {}) {
  const source = record(row.displayValues || row.display_values || row.values || row)
  const preferred = ['materialNo', 'material_no', 'itemCodeFull', 'item_code_full', 'materialName', 'material_name', 'itemName', 'item_name', 'specification', 'spec_raw', 'quantity', 'qty']
  const keys = [...preferred.filter((key) => source[key] !== undefined), ...Object.keys(source).filter((key) => !preferred.includes(key))].slice(0, 5)
  return keys.map((key) => ({ key, label: key }))
}
function designImportPreviewColumns(interaction) { return designImportPreviewColumnsForRow(designImportPreviewRows(interaction)[0] || {}) }
function designImportTableStyle(interaction) { const count = Math.max(designImportPreviewColumns(interaction).length, 1); return `min-width:${Math.max(count * 150, 620)}rpx;` }
function designImportRowStyle(interaction) { return `grid-template-columns: repeat(${Math.max(designImportPreviewColumns(interaction).length, 1)}, minmax(130rpx, 1fr));` }
function designImportPreviewRow(row = {}) { return record(row.displayValues || row.display_values || row.values || row) }
function designImportPreviewRows(interaction) {
  const values = designImportValues(interaction)
  return normalizeList(values.previewRows || values.preview_rows || values.rows || values.items || findArrayDeep(values, ['previewRows', 'preview_rows', 'rows', 'items', 'details']) || findArrayDeep(interaction, ['previewRows', 'preview_rows', 'rows', 'items', 'details']))
}
function designImportSheetTypeLabel(interaction) { return designImportSubtitle(interaction).split(' · ')[0] || '五金' }
function designImportTotalQuantity(interaction) { return displayValue(firstText(designImportValues(interaction).totalQuantity, designImportValues(interaction).total_quantity)) }
function designImportStatusLabel(interaction) { return statusLabel(firstText(designImportValues(interaction).statusLabel, designImportValues(interaction).status_label, designImportValues(interaction).importStatus, designImportValues(interaction).import_status, 'parsed')) }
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
onShow(() => { if (initialized.value && currentMode.value === 'todo') { loadErpRoleTodos(); loadRoleQueue() } })
</script>

<style scoped>
.page { width:100vw; height:100vh; min-height:0; background:#f4f7fb; display:flex; flex-direction:column; overflow:hidden; color:#0f172a; }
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
.icon-refresh { width:58rpx; padding:0; }
.summary-card { margin-top:18rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; overflow:hidden; display:grid; grid-template-columns:repeat(3,1fr); }
.summary-card view { min-width:0; padding:22rpx; border-right:1rpx solid #e2e8f0; }
.summary-card view:last-child { border-right:0; }
.summary-card text { display:block; color:#64748b; font-size:21rpx; }
.summary-card text:last-child { margin-top:6rpx; color:#0f172a; font-size:34rpx; font-weight:900; }
.erp-todo-panel,.agent-task-panel { margin-top:18rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; overflow:hidden; }
.panel-head { padding:18rpx 22rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.panel-head > view { flex:1; min-width:0; }
.state-card { margin-top:18rpx; padding:24rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; color:#64748b; font-size:23rpx; }
.erp-todo-panel .state-card,.agent-task-panel .state-card { margin:14rpx; }
.state-card.error { border-color:#fecaca; background:#fef2f2; color:#b91c1c; }
.erp-todo-list { padding:18rpx 22rpx; display:grid; gap:12rpx; }
.erp-todo-card { width:100%; min-height:92rpx; margin:0; padding:14rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:14rpx; text-align:left; box-sizing:border-box; }
.erp-todo-card view { flex:1; min-width:0; display:grid; gap:6rpx; }
.erp-todo-card view text:first-child { color:#0f172a; font-size:26rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.erp-todo-card view text:last-child { color:#64748b; font-size:21rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.erp-todo-card > text { flex:0 1 auto; max-width:42%; color:#334155; font-size:21rpx; line-height:1.35; text-align:right; word-break:break-word; }
.agent-empty-card { margin:18rpx 22rpx; padding:18rpx; border:1rpx dashed #cbd5e1; border-radius:12rpx; background:#f8fafc; display:flex; align-items:flex-start; gap:14rpx; }
.agent-empty-card view { flex:1; min-width:0; display:grid; gap:5rpx; }
.agent-empty-card text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.agent-empty-card text:last-child { color:#64748b; font-size:21rpx; line-height:1.4; }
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
.order-detail { padding:0 14rpx 14rpx; }
.detail-stats { display:grid; grid-template-columns:repeat(3,1fr); gap:8rpx; margin-bottom:12rpx; }
.detail-stats view { min-width:0; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; }
.detail-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-stats text:first-child { color:#64748b; font-size:19rpx; }
.detail-stats text:last-child { margin-top:4rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.table-scroll,.widget-table-scroll { width:100%; max-width:100%; overflow:hidden; }
.detail-table { min-width:720rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.detail-row { min-height:58rpx; display:grid; grid-template-columns:.6fr 1.1fr 1.2fr 1.1fr .8fr 1fr; border-bottom:1rpx solid #e2e8f0; }
.detail-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:20rpx; line-height:1.35; word-break:break-word; overflow-wrap:anywhere; }
.detail-head { background:#f8fafc; }
.detail-head text { color:#64748b; font-weight:900; }
.detail-empty { padding:18rpx; color:#64748b; font-size:22rpx; }
.new-chat-home { max-width:960rpx; margin:36rpx auto 0; }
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
.ai-result-section { margin-top:12rpx; }
.ai-result-section-head { display:flex; align-items:center; justify-content:space-between; gap:10rpx; margin-bottom:8rpx; }
.ai-result-section-head text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.widget-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.widget-row { display:grid; min-height:56rpx; border-bottom:1rpx solid #e2e8f0; }
.widget-row text { min-width:0; padding:11rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:20rpx; line-height:1.35; word-break:break-word; overflow-wrap:anywhere; }
.widget-head { background:#f8fafc; }
.widget-head text { color:#64748b; font-weight:900; }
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
.design-upload-preview-table-scroll { width:100%; max-width:100%; overflow:hidden; }
.design-upload-preview-empty { display:block; padding:16rpx; border:1rpx dashed #cbd5e1; border-radius:10rpx; background:#fff; color:#64748b; font-size:21rpx; }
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
.session-drawer { width:560rpx; max-width:82vw; height:100vh; padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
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
.session-group { margin-bottom:18rpx; }
.session-group-title { display:block; padding:8rpx 14rpx 10rpx; color:#94a3b8; font-size:21rpx; line-height:1.35; }
.session-item { min-height:72rpx; padding:12rpx 10rpx 12rpx 18rpx; border-radius:14rpx; display:flex; align-items:center; background:transparent; }
.session-item.active { background:#eaf2ff; }
.session-item-main { flex:1; min-width:0; }
.session-title { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.session-time { display:block; margin-top:4rpx; color:#94a3b8; font-size:21rpx; }
.session-delete { flex:0 0 auto; width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:0; border-radius:50%; background:transparent; display:flex; align-items:center; justify-content:center; }
button::after { border:0; }
@media screen and (max-width:480px) {
  .summary-card,.detail-stats { grid-template-columns:1fr; }
  .summary-card view { border-right:0; border-bottom:1rpx solid #e2e8f0; }
  .bubble-wrap { max-width:calc(100% - 88rpx); }
}
</style>
