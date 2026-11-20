<template>
  <view class="page">
    <z-paging
      ref="pagingRef"
      v-model="orderList"
      :auto="false"
      :default-page-size="pageSize"
      :fixed="true"
      :refresher-enabled="true"
      :loading-more-enabled="false"
      :safe-area-inset-bottom="true"
      :auto-scroll-to-top-when-reload="true"
      :hide-empty-view="listLoading"
      empty-view-text="暂无排产工单"
      empty-view-reload-text="请调整筛选条件后重试"
      @query="queryList"
      @scrollTopChange="handlePagingScroll"
    >
      <view class="top-space">
          <view class="toolbar-card">
            <view class="toolbar-left">
              <view class="title-row">
                <view class="section-title">工序任务</view>
                <view class="outsource-chip" @tap="openOutsourceBatch">委外</view>
              </view>
              <view class="section-sub">包含未开始生产任务</view>
            </view>
            <view class="toolbar-actions">
              <view class="range-tabs">
                <view
                  v-for="item in rangeOptions"
                  :key="item.value"
                  :class="['range-tab', { active: timeRange === item.value }]"
                  @tap="changeTimeRange(item.value)"
                >
                  {{ item.label }}
                </view>
              </view>
              <view class="mini-action" @tap="refreshCurrentList">刷新</view>
            </view>
          </view>

          <AlternateResourceScan ref="alternateScanRef" :active="planningActive" @changed="refreshCurrentList" />

          <view class="process-grid">
            <view v-for="card in visibleProcessCards" :key="card.code" class="process-card">
              <view class="process-top">
                <view class="process-name">{{ card.label }}</view>
                <view class="process-code">{{ card.code }}</view>
              </view>
              <view class="process-num">{{ card.taskCount }}</view>
              <view class="process-meta">生产任务数</view>
              <view class="process-stat">
                <text>计划 {{ card.planCount }}</text>
                <text>{{ card.percent }}%</text>
              </view>
              <view class="progress-line">
                <view class="progress-fill" :style="{ width: `${card.percent}%`, background: card.barColor }" />
              </view>
            </view>
          </view>
          <view class="expand-toggle" @tap="toggleProcessCards">
            {{ showAllProcess ? '收起' : '展开更多' }}
          </view>

          <view class="list-header">
            <view>
              <view class="section-title">工单进度报表</view>
              <view class="section-sub">默认显示当前正式工单，共 {{ totalMoldCount }} 个模具，{{ totalCount }} 道工序</view>
            </view>
          </view>

          <view class="order-report-tools">
            <view class="order-search-box">
              <uni-icons type="search" size="18" color="#94a3b8" />
              <input
                v-model="orderSearchText"
                class="order-search-input"
                confirm-type="search"
                placeholder="搜索项目号、模具号、零件号"
                placeholder-class="search-placeholder"
                @confirm="searchDashboardOrders"
              />
              <uni-icons
                v-if="orderSearchText"
                type="clear"
                size="18"
                color="#94a3b8"
                @tap="clearOrderSearch"
              />
            </view>
            <view class="search-action" @tap="searchDashboardOrders">搜索</view>
          </view>

          <view class="mold-business-tabs">
            <view
              v-for="item in moldBusinessOptions"
              :key="item.value"
              :class="['mold-business-tab', { active: orderMoldBusinessType === item.value }]"
              @tap="changeOrderMoldBusinessType(item.value)"
            >
              {{ item.label }}
            </view>
          </view>

          <scroll-view scroll-x class="filter-scroll" :show-scrollbar="false">
            <view class="filter-row">
              <view
                v-for="tab in orderTabs"
                :key="tab.value"
                :class="['filter-chip', { active: orderFilter === tab.value }]"
                @tap="changeOrderFilter(tab.value)"
              >
                {{ tab.label }}
              </view>
            </view>
          </scroll-view>
      </view>

      <view v-if="listLoading" class="list-loading">
        <view class="loading-dot"></view>
        <text>加载中...</text>
      </view>

      <view v-if="!listLoading" class="mold-report-list">
        <MoldOutsourceProgress v-if="!orderMoldGroups.length && outsourceOnlyMoldCode" :mold-code="outsourceOnlyMoldCode" :revision="outsourceProgressRevision" />
        <view v-for="(group, groupIndex) in orderMoldGroups" :key="group.key" class="mold-report-card">
          <view class="mold-report-head" @tap="toggleMoldGroup(group.key)">
            <view class="mold-report-identity">
              <view class="mold-report-title">
                <uni-icons :type="isMoldGroupExpanded(group.key) ? 'bottom' : 'right'" size="16" color="#334155" />
                <text>模具号：{{ group.moldCode }}</text>
              </view>
              <view v-if="group.projectCode" class="mold-project-tag">项目 {{ group.projectCode }}</view>
            </view>
            <view class="mold-report-summary">
              <text>{{ group.workOrderCount }} 个工单</text>
              <text>{{ group.partCount }} 个零件</text>
              <text>{{ group.operationCount }} 道工序</text>
              <text v-if="group.hasOverdue"
                class="overdue-tag" @tap.stop="openMoldOverdue(group.moldCode)">逾期明细</text>
              <view class="mold-due-action" @tap.stop.prevent="openMoldDueEditor(group)">
                <text>交期：{{ group.dueDate || '未设置' }}</text>
                <text class="mold-due-action-link">更改交期</text>
              </view>
            </view>
          </view>

          <view v-if="isMoldGroupExpanded(group.key)" :id="moldOrderListId(groupIndex)" class="mold-order-list">
            <MoldOutsourceProgress v-if="orderFilter === 'all' && !orderMoldBusinessType" :mold-code="group.moldCode" :revision="outsourceProgressRevision" />
            <view v-for="item in visibleMoldOrderRows(group)" :key="item.key" class="mold-order-item">
              <view class="mold-order-top" @tap.stop.prevent="openDetail(item.raw)">
                <view class="mold-order-index">{{ item.seq }}</view>
                <view class="mold-order-title-wrap">
                  <view class="mold-order-title-line">
                    <text class="link-text">{{ item.title }}</text>
                    <text v-if="item.isOverdue" class="overdue-tag">逾期</text>
                  </view>
                  <text v-if="item.referenceMeta" class="reference-meta">{{ item.referenceMeta }}</text>
                </view>
                <view class="mold-order-side">
                  <text :class="['status-pill', item.statusClass]">{{ item.statusText }}</text>
                </view>
              </view>

              <view class="mold-order-fields">
                <view class="mold-order-field">
                  <text>项目编号</text>
                  <text>{{ item.project }}</text>
                </view>
                <view class="mold-order-field">
                  <text>模具编号</text>
                  <text>{{ item.mold }}</text>
                </view>
                <view class="mold-order-field">
                  <text>零件编号</text>
                  <text>{{ item.part }}</text>
                </view>
                <view class="mold-order-field">
                  <text>工序</text>
                  <text>{{ item.processLabel }}</text>
                </view>
                <view class="mold-order-field">
                  <text>设备</text>
                  <text>{{ item.resource }}</text>
                </view>
                <view class="mold-order-field">
                  <text>对应人员</text>
                  <text>{{ item.worker }}</text>
                </view>
                <view class="mold-order-field">
                  <text>计划开始</text>
                  <text>{{ item.planStart }}</text>
                </view>
                <view class="mold-order-field">
                  <text>计划结束</text>
                  <text>{{ item.planEnd }}</text>
                </view>
                <view class="mold-order-field">
                  <text>实际开始</text>
                  <text>{{ item.actualStart }}</text>
                </view>
                <view class="mold-order-field">
                  <text>实际结束</text>
                  <text>{{ item.actualEnd }}</text>
                </view>
                <view class="mold-order-field">
                  <text>委外交期</text>
                  <text>{{ item.outsourceDue }}</text>
                </view>
                <view class="mold-order-field">
                  <text>是否委外</text>
                  <text>{{ item.outsourcedText }}</text>
                </view>
                <view class="mold-order-field">
                  <text>计划数</text>
                  <text>{{ item.quantity }} {{ item.unit }}</text>
                </view>
              </view>

              <view v-if="outsourceDelayText(item.raw)" class="planning-notice">{{ outsourceDelayText(item.raw) }}</view>
              <view v-if="Number(item.raw.reschedule_count) > 0" class="planning-notice" @tap.stop="openDetail(item.raw)">排程变更 {{ item.raw.reschedule_count }} 次 · 查看记录</view>
              <view v-if="item.raw.alternate_resource_id" class="planning-notice" @tap.stop="openDetail(item.raw)">换台建议：{{ item.raw.alternate_resource_name || item.raw.alternate_resource_id }} · 查看详情</view>
              <view class="mold-order-actions">
                <button class="table-action-btn info" hover-class="none" @tap.stop.prevent="openDetail(item.raw)">详情</button>
                <button
                  v-for="action in item.actions"
                  :key="action.value"
                  :class="['table-action-btn', action.danger ? 'danger' : '', action.primary ? 'primary' : '', action.value === 'start' && startActionTip(item.raw) ? 'disabled-with-tip' : '']"
                  :disabled="shouldDisableOrderAction(item.raw, action.value)"
                  :loading="isOrderActionLoading(item.raw, action.value)"
                  hover-class="none"
                  @tap.stop.prevent="handleAction(item.raw, action.value)"
                >
                  {{ action.label }}
                </button>
              </view>
            </view>
            <view v-if="moldOrderPageCount(group) > 1" class="mold-order-pagination">
              <button
                class="mold-order-pagination-btn"
                :disabled="moldOrderCurrentPage(group) <= 1"
                hover-class="none"
                @tap.stop.prevent="changeMoldOrderPage(group, moldOrderCurrentPage(group) - 1)"
              >
                <uni-icons type="left" size="14" color="#2563eb" />
                <text>上一页</text>
              </button>
              <view class="mold-order-pagination-info" @tap.stop.prevent="openMoldOrderPageJump(group, groupIndex)">
                <view class="mold-order-page-label">
                  <text>第 {{ moldOrderCurrentPage(group) }} / {{ moldOrderPageCount(group) }} 页</text>
                  <uni-icons type="right" size="12" color="#2563eb" />
                </view>
                <text>共 {{ group.operationCount }} 道工序</text>
              </view>
              <button
                class="mold-order-pagination-btn"
                :disabled="moldOrderCurrentPage(group) >= moldOrderPageCount(group)"
                hover-class="none"
                @tap.stop.prevent="changeMoldOrderPage(group, moldOrderCurrentPage(group) + 1)"
              >
                <text>下一页</text>
                <uni-icons type="right" size="14" color="#2563eb" />
              </button>
            </view>
          </view>
        </view>
      </view>
      <view v-if="!listLoading && totalMoldCount > pageSize" class="mold-pagination">
        <button
          class="mold-pagination-btn"
          :disabled="pageLoading || currentPage <= 1"
          hover-class="none"
          @tap="changeOrderPage(currentPage - 1)"
        >
          <uni-icons type="left" size="16" color="#2563eb" />
          <text>上一页</text>
        </button>
        <view class="mold-pagination-info">
          <text class="mold-pagination-page">第 {{ currentPage }} / {{ totalPageCount }} 页</text>
          <text class="mold-pagination-total">共 {{ totalMoldCount }} 个模具</text>
        </view>
        <button
          class="mold-pagination-btn"
          :disabled="pageLoading || currentPage >= totalPageCount"
          hover-class="none"
          @tap="changeOrderPage(currentPage + 1)"
        >
          <text>下一页</text>
          <uni-icons type="right" size="16" color="#2563eb" />
        </button>
      </view>
      <view v-if="pageLoading" class="page-loading-tip">正在切换页码...</view>
      <view class="list-bottom-space"></view>
    </z-paging>

    <uni-popup ref="moldOrderPageJumpPopupRef" type="center" background-color="transparent">
      <view class="mold-order-page-jump-dialog">
        <view class="mold-order-page-jump-head">
          <view>
            <text>跳转工序页</text>
            <text>模具号：{{ moldOrderPageJumpTarget?.moldCode || '-' }}</text>
          </view>
          <button @tap="closeMoldOrderPageJump">
            <uni-icons type="closeempty" size="21" color="#64748b" />
          </button>
        </view>
        <view class="mold-order-page-jump-body">
          <view class="mold-order-page-jump-shortcuts">
            <button hover-class="none" @tap="setMoldOrderPageJump(1)">首页</button>
            <button hover-class="none" @tap="setMoldOrderPageJump(moldOrderPageJumpPageCount)">末页</button>
          </view>
          <view class="mold-order-page-jump-input-row">
            <text>前往第</text>
            <input
              v-model="moldOrderPageJumpPage"
              type="number"
              confirm-type="done"
              @confirm="confirmMoldOrderPageJump"
            />
            <text>页 / 共 {{ moldOrderPageJumpPageCount }} 页</text>
          </view>
        </view>
        <view class="mold-order-page-jump-foot">
          <button @tap="closeMoldOrderPageJump">取消</button>
          <button class="primary" @tap="confirmMoldOrderPageJump">确认跳转</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopupRef" type="bottom" background-color="#fff" :is-mask-click="!planningBusy">
      <view class="detail-sheet">
        <view class="sheet-head">
          <view class="sheet-title">工单详情</view>
          <uni-icons type="closeempty" size="22" color="#64748b" @tap="closeDetail" />
        </view>
        <scroll-view v-if="detailRecord" class="detail-body" scroll-y>
          <OperationPlanning :key="detailRecord.reference" :operation="detailRecord" @busy="planningBusy = $event" @changed="handlePlanningChanged" />
          <view v-for="row in detailRows" :key="row.label" class="detail-row">
            <text class="detail-label">{{ row.label }}</text>
            <text class="detail-value">{{ row.value }}</text>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="ncPopupRef" type="center" background-color="transparent" :is-mask-click="!ncSaving">
      <view class="nc-dialog">
        <view class="nc-dialog-head">
          <view><text>发送NC</text><text>{{ ncPendingRow?.reference || '-' }}</text></view>
          <button :disabled="ncLoading || ncSaving" @tap="closeNcDialog"><uni-icons type="closeempty" size="21" color="#64748b" /></button>
        </view>
        <view class="nc-dialog-body">
          <view v-if="ncLoading" class="nc-dialog-state">正在读取NC文件...</view>
          <view v-else-if="!ncEntries.length" class="nc-dialog-state">暂无可发送的NC文件</view>
          <checkbox-group v-else class="nc-entry-list" @change="changeNcSelection">
            <label v-for="entry in ncEntries" :key="entry.fileId" class="nc-entry-row">
              <checkbox :value="String(entry.fileId)" :checked="ncSelectedFileIds.includes(String(entry.fileId))" color="#2563eb" />
              <view class="nc-entry-copy"><text>{{ entry.fileName || entry.relativePath || '-' }}</text><text>{{ entry.entryType === 'folder' ? '文件夹' : '文件' }}</text></view>
            </label>
          </checkbox-group>
        </view>
        <view class="nc-dialog-foot">
          <button :disabled="ncLoading || ncSaving" @tap="closeNcDialog">取消</button>
          <button class="primary" :disabled="ncLoading || ncSaving || !ncSelectedFileIds.length" @tap="confirmNcSend">{{ ncSaving ? '发送中...' : `发送（${ncSelectedFileIds.length}）` }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="moldDuePopupRef" type="center" background-color="transparent" :is-mask-click="!moldDueSaving">
      <view class="mold-due-dialog">
        <view class="mold-due-head">
          <view>
            <text>模具交期</text>
            <text>更改模具交期</text>
          </view>
          <button :disabled="moldDueSaving" @tap="closeMoldDueEditor">
            <uni-icons type="closeempty" size="21" color="#64748b" />
          </button>
        </view>
        <view class="mold-due-body">
          <view class="mold-due-mold">模具号：<text>{{ moldDueEditor?.moldCode || '-' }}</text></view>
          <view class="outsource-field required">
            <text>模具交期</text>
            <picker mode="date" :value="moldDueEditor?.dueDate || todayDateText()" :start="todayDateText()" :disabled="moldDueSaving" @change="changeMoldDueDate">
              <view :class="moldDueEditor?.dueDate ? 'outsource-date-input' : 'outsource-date-input placeholder'">
                <uni-icons type="calendar" size="17" color="#94a3b8" />
                <text>{{ moldDueEditor?.dueDate || '请选择模具交期' }}</text>
              </view>
            </picker>
          </view>
          <view class="mold-due-warning">确认后立即重排：物料齐套从当前确认时间正排，物料未齐套按新交期倒排，并将产能缺口生成委外建议。</view>
        </view>
        <view class="outsource-foot">
          <button :disabled="moldDueSaving" @tap="closeMoldDueEditor">取消</button>
          <button class="primary" :disabled="moldDueSaving || !moldDueEditor?.dueDate" @tap="confirmMoldDueEditor">
            {{ moldDueSaving ? '确认并重排中...' : '确认并重排' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="outsourcePopupRef" type="center" background-color="transparent" :is-mask-click="!outsourceSaving">
      <view class="outsource-dialog">
        <view class="outsource-head">
          <view>
            <text>确认委外</text>
            <text>{{ outsourceModalAlertMessage }}</text>
          </view>
          <button :disabled="outsourceSaving" @tap="cancelOutsource">
            <uni-icons type="closeempty" size="21" color="#64748b" />
          </button>
        </view>
        <view class="outsource-body">
          <view class="outsource-info-grid">
            <view v-for="row in outsourceDetailRows" :key="row.label">
              <text>{{ row.label }}</text>
              <text>{{ row.value }}</text>
            </view>
          </view>
          <view v-if="canShowPartOutsourceScope" class="outsource-field">
            <text>委外范围</text>
            <view class="outsource-scope-tabs">
              <button :class="outsourceScope === 'operation' ? 'active' : ''" :disabled="outsourceSaving" @tap="outsourceScope = 'operation'">工序委外</button>
              <button :class="outsourceScope === 'part' ? 'active' : ''" :disabled="outsourceSaving || isPartOutsourceScopeDisabled" @tap="outsourceScope = 'part'">零件委外</button>
            </view>
          </view>
          <view class="outsource-field required">
            <text>交期</text>
            <picker mode="date" :value="outsourceDueDate || todayDateText()" :start="todayDateText()" :disabled="outsourceSaving" @change="changeOutsourceDueDate">
              <view :class="outsourceDueDate ? 'outsource-date-input' : 'outsource-date-input placeholder'">
                <uni-icons type="calendar" size="17" color="#94a3b8" />
                <text>{{ outsourceDueDate || '请选择委外交期' }}</text>
              </view>
            </picker>
          </view>
          <view class="outsource-checkbox disabled">
            <uni-icons type="checkbox-filled" size="18" color="#cbd5e1" />
            <text>前置工序完成后自动生成委外单</text>
          </view>
        </view>
        <view class="outsource-foot">
          <button :disabled="outsourceSaving" @tap="cancelOutsource">取消</button>
          <button class="primary" :disabled="outsourceSaving || !outsourceDueDate" @tap="confirmOutsource">
            {{ outsourceSaving ? '提交中...' : '确认委外' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="outsourceBatchPopupRef" type="center" background-color="transparent" :is-mask-click="!outsourceBatchSaving">
      <view class="outsource-batch-dialog">
        <view class="outsource-batch-head">
          <view>
            <text>批次委外</text>
            <text>选择零件或工序后创建批量委外批次</text>
          </view>
          <button :disabled="outsourceBatchSaving" @tap="cancelOutsourceBatch">
            <uni-icons type="closeempty" size="21" color="#64748b" />
          </button>
        </view>
        <view class="outsource-batch-toolbar">
          <view class="outsource-batch-field">
            <text>委外类型</text>
            <view class="outsource-scope-tabs">
              <button :class="outsourceBatchScope === 'part' ? 'active' : ''" :disabled="outsourceBatchLoading || outsourceBatchSaving" @tap="changeOutsourceBatchScope('part')">零件委外</button>
              <button :class="outsourceBatchScope === 'operation' ? 'active' : ''" :disabled="outsourceBatchLoading || outsourceBatchSaving" @tap="changeOutsourceBatchScope('operation')">工序委外</button>
            </view>
          </view>
          <view class="outsource-batch-field required">
            <text>委外交期日期</text>
            <picker mode="date" :value="outsourceBatchDueDate || todayDateText()" :start="todayDateText()" :disabled="outsourceBatchSaving" @change="changeOutsourceBatchDueDate">
              <view :class="outsourceBatchDueDate ? 'outsource-date-input' : 'outsource-date-input placeholder'">
                <uni-icons type="calendar" size="17" color="#94a3b8" />
                <text>{{ outsourceBatchDueDate || '请选择交期日期' }}</text>
              </view>
            </picker>
          </view>
          <view class="outsource-batch-field required">
            <text>委外交期小时</text>
            <picker mode="selector" :range="outsourceBatchDueHourOptions" :value="outsourceBatchDueHourIndex" :disabled="outsourceBatchSaving" @change="changeOutsourceBatchDueHour">
              <view :class="outsourceBatchDueHour ? 'outsource-date-input' : 'outsource-date-input placeholder'">
                <uni-icons type="calendar" size="17" color="#94a3b8" />
                <text>{{ outsourceBatchDueHour ? outsourceBatchDueHour + ':00' : '请选择交期小时' }}</text>
              </view>
            </picker>
          </view>
          <view class="outsource-batch-field">
            <text>批次号预览</text>
            <view class="outsource-batch-readonly">{{ outsourceBatchNo || '-' }}</view>
          </view>
          <view v-if="outsourceBatchScope === 'operation'" class="outsource-batch-field">
            <text>工序类型</text>
            <picker mode="selector" :range="outsourceBatchProcessLabels" :value="outsourceBatchProcessIndex" :disabled="outsourceBatchLoading || outsourceBatchSaving || !outsourceBatchProcessOptions.length" @change="changeOutsourceBatchProcessType">
              <view class="outsource-batch-readonly">{{ outsourceBatchProcessLabel }}</view>
            </picker>
          </view>
        </view>
        <view v-if="outsourceBatchError" class="outsource-batch-error">{{ outsourceBatchError }}</view>
        <view class="outsource-batch-tree-panel">
          <view class="outsource-batch-tree-head">
            <text>{{ outsourceBatchLoading ? '加载中...' : (outsourceBatchScope === 'part' ? '选择委外零件' : '选择委外工序') }}</text>
            <view>
              <button :disabled="outsourceBatchLoading || outsourceBatchSaving || !outsourceBatchCheckedKeys.length" @tap="clearOutsourceBatchSelection">清空</button>
              <button :disabled="outsourceBatchLoading || outsourceBatchSaving || !outsourceBatchLeafKeys.length" @tap="toggleAllOutsourceBatchLeaves">{{ outsourceBatchAllSelected ? '取消全选' : '全选' }}</button>
            </view>
          </view>
          <scroll-view scroll-y class="outsource-batch-tree-scroll">
            <view v-if="outsourceBatchLoading" class="outsource-batch-empty">正在加载候选...</view>
            <view v-else-if="!outsourceBatchVisibleRows.length" class="outsource-batch-empty">暂无可委外候选</view>
            <view v-else>
              <view
                v-for="row in outsourceBatchVisibleRows"
                :key="row.key"
                :class="['outsource-batch-node', row.selectable ? '' : 'readonly', outsourceBatchCheckedKeys.includes(row.key) ? 'active' : '']"
                :style="{ paddingLeft: (12 + row.level * 22) + 'rpx' }"
              >
                <button v-if="row.children.length" class="outsource-batch-expand" @tap.stop="toggleOutsourceBatchNode(row.key)">
                  <uni-icons :type="outsourceBatchCollapsedKeys.includes(row.key) ? 'right' : 'down'" size="14" color="#64748b" />
                </button>
                <view v-else class="outsource-batch-expand ghost"></view>
                <button v-if="row.selectable" class="outsource-batch-check" :disabled="outsourceBatchSaving" @tap.stop="toggleOutsourceBatchCheck(row)">
                  <uni-icons v-if="outsourceBatchCheckedKeys.includes(row.key)" type="checkmarkempty" size="15" color="#ffffff" />
                </button>
                <view v-else class="outsource-batch-check ghost"></view>
                <view class="outsource-batch-copy" @tap="row.selectable ? toggleOutsourceBatchCheck(row) : (row.children.length ? toggleOutsourceBatchNode(row.key) : null)">
                  <view>
                    <text class="outsource-batch-tag">{{ batchNodeTypeLabel(row.type) }}</text>
                    <text>{{ row.title || '-' }}</text>
                  </view>
                  <view>
                    <text v-if="row.meta">{{ row.meta }}</text>
                    <text v-if="row.disabledReason">{{ row.disabledReason }}</text>
                  </view>
                </view>
              </view>
            </view>
          </scroll-view>
        </view>
        <view class="outsource-batch-submit-panel">
          <view>
            <text>已选工单 {{ outsourceBatchStats.orderCount }}</text>
            <text>{{ outsourceBatchStats.scopeLabel }} {{ outsourceBatchStats.leafCount }}</text>
            <text>关联工序 {{ outsourceBatchStats.operationCount }}</text>
          </view>
          <input v-model="outsourceBatchRemark" maxlength="500" placeholder="备注，可选" />
        </view>
        <view class="outsource-foot">
          <button :disabled="outsourceBatchSaving" @tap="cancelOutsourceBatch">取消</button>
          <button class="primary" :disabled="outsourceBatchSaving || outsourceBatchLoading || !outsourceBatchCheckedKeys.length || !outsourceBatchDueDate || !outsourceBatchDueHour" @tap="confirmOutsourceBatch">
            {{ outsourceBatchSaving ? '创建中...' : '创建批次' }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { onHide, onPullDownRefresh, onShow, onUnload } from '@dcloudio/uni-app'
import OperationPlanning from '../components/OperationPlanning.vue'
import AlternateResourceScan from '../components/AlternateResourceScan.vue'
import MoldOutsourceProgress from '../components/MoldOutsourceProgress.vue'
import { outsourceDelayText } from '../utils/operationPlanning'
import { API_CODE_SUCCESS } from '../constants/app'
import { schedulingWorkbenchApi } from '../api/scheduling/workbench'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'

const PROCESS_DEFS = [
  { code: 'S', label: 'CNC开粗', barColor: '#22c55e' },
  { code: 'Z', label: '钻床', barColor: '#14b8a6' },
  { code: 'QC', label: '质检', barColor: '#3b82f6' },
  { code: 'DG', label: '攻牙', barColor: '#f97316' },
  { code: 'PTR', label: '普通热处理', barColor: '#f59e0b' },
  { code: 'M', label: '大水磨', barColor: '#16a34a' },
  { code: 'WC', label: '快丝', barColor: '#ef4444' },
  { code: 'ZKR', label: '真空热处理', barColor: '#8b5cf6' },
  { code: 'SS', label: 'CNC精铣', barColor: '#22c55e' },
  { code: 'WE', label: '慢丝', barColor: '#0d9488' },
  { code: 'CM', label: '粗磨', barColor: '#2563eb' },
  { code: 'JM', label: '精磨', barColor: '#2563eb' },
  { code: 'YM', label: '小磨床', barColor: '#0891b2' },
  { code: 'WZ', label: '中丝', barColor: '#dc2626' },
  { code: 'EDM', label: '放电加工', barColor: '#ea580c' },
  { code: 'DK', label: '雕刻', barColor: '#7c3aed' },
]

const ORDER_TABS = [
  { label: '全部', value: 'all' },
  { label: '未开始', value: 'not_started' },
  { label: '执行中', value: 'running' },
  { label: '3天内到期', value: 'due_3d' },
  { label: '超期未完工', value: 'overdue' },
  { label: '本月超期完成', value: 'month_overdue_done' },
  { label: '今日完成', value: 'today_done' },
  { label: '本月完成', value: 'month_done' },
  { label: '历史数据', value: 'history' },
]

const ACTION_LABELS = {
  start: '开始',
  sendNc: '发送NC',
  sendback: '派回',
  finish: '完成',
  cancel: '取消',
  pause: '暂停',
  outsource: '委外',
}

const ORDER_ACTIONS = ['start', 'sendNc', 'sendback', 'finish', 'cancel', 'pause', 'outsource']

function pick(record, keys, fallback = '-') {
  for (const key of keys) {
    const value = record?.[key]
    if (value !== undefined && value !== null && value !== '') return value
  }
  return fallback
}

function formatText(value, fallback = '-') {
  if (value === undefined || value === null || value === '') return fallback
  return String(value)
}

function formatTime(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(0, 16)
}

function todayDateText() {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function normalizeDateText(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  const direct = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (direct) return `${direct[1]}-${String(direct[2]).padStart(2, '0')}-${String(direct[3]).padStart(2, '0')}`
  const date = new Date(text.includes('T') ? text : text.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return ''
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function normalizeStatus(value) {
  return String(value || '').trim().toLowerCase()
}

function getOrderStatusState(record) {
  const dbStatus = normalizeStatus(record?.db_status)
  const businessStatus = normalizeStatus(record?.business_status || record?.status)
  const outsourceIntentStatus = normalizeStatus(record?.outsource_intent_status || record?.outsourceIntentStatus)
  const requiresOutsource = Boolean(
    record?.is_outsourced
    || record?.isOutsourced
    || record?.requires_outsource
    || record?.requiresOutsource
    || ['pending', 'ready', 'triggering', 'triggered'].includes(outsourceIntentStatus)
  )
  if (businessStatus === 'completed' || businessStatus === 'closed') {
    return { dbStatus, businessStatus, displayStatus: businessStatus }
  }
  if (!businessStatus && (dbStatus === 'completed' || dbStatus === 'closed')) {
    return { dbStatus, businessStatus, displayStatus: dbStatus }
  }
  if (dbStatus === 'paused') {
    return { dbStatus, businessStatus: 'paused', displayStatus: 'paused' }
  }
  if (requiresOutsource) {
    if (record?.outsource_started || record?.outsourceStarted || outsourceIntentStatus === 'triggered') {
      return { dbStatus, businessStatus, displayStatus: businessStatus === 'outsource_completed' ? businessStatus : 'outsource_in_progress' }
    }
    return { dbStatus, businessStatus, displayStatus: 'outsource_pending' }
  }
  return { dbStatus, businessStatus, displayStatus: businessStatus || dbStatus || 'pending' }
}

function isOrderDone(record) {
  const { dbStatus, businessStatus, displayStatus } = getOrderStatusState(record)
  return [dbStatus, businessStatus, displayStatus].some((status) => ['completed', 'closed'].includes(status))
}

function canOrderAction(record, action) {
  if (record?.read_only || record?.readOnly || record?.is_history || record?.isHistory) return false
  if (action === 'sendNc') return canSendNc(record)
  if (action === 'outsource') return canOutsourceAction(record)
  const { dbStatus, businessStatus } = getOrderStatusState(record)
  if (isOrderDone(record)) return false
  if (record?.is_outsourced || record?.isOutsourced || record?.requires_outsource || record?.requiresOutsource) return false
  if (
    action === 'start'
    && (
      record?.start_blocked
      || record?.startBlocked
      || record?.can_start === false
      || record?.canStart === false
      || record?.previous_operation_completed === false
      || record?.previousOperationCompleted === false
    )
  ) return false
  if (action === 'start') {
    return ['proposed', 'pending', 'open', 'approved', 'scheduled'].includes(dbStatus)
      || (dbStatus === 'confirmed' && businessStatus === 'scheduled')
      || dbStatus === 'paused'
      || ['paused', 'sendback'].includes(businessStatus)
  }
  if (action === 'sendback') return ['approved', 'confirmed'].includes(dbStatus) || ['running', 'paused'].includes(businessStatus)
  if (action === 'finish') return ['running', 'paused'].includes(businessStatus)
  if (action === 'cancel') {
    return !record?.cancel_blocked_by_started_face
      && !record?.cancelBlockedByStartedFace
      && record?.actual_start == null
      && record?.actualStart == null
      && record?.actual_end == null
      && record?.actualEnd == null
      && Number(record?.quantity_completed || record?.quantityCompleted || 0) <= 0
      && ['approved', 'scheduled'].includes(dbStatus)
  }
  if (action === 'pause') return businessStatus === 'running'
  return false
}

function canSendNc(record = {}) {
  const process = formatText(record.process_label || record.process, '').trim()
  const code = (process.match(/^[A-Za-z]{1,4}/)?.[0] || '').toUpperCase()
  const isNcProcess = ['S', 'SS'].includes(code)
    || ['S', 'SS'].includes(process.toUpperCase())
    || /备料|开粗|精铣/.test(process)
  const device = formatText(pick(record, ['resource_equipment_number', 'resource_id', 'resource', 'machine'], ''), '').trim()
  return Boolean(getOrderActionReference(record) && isNcProcess && device && !/^PENDING-/i.test(device))
}

function getOrderActionReference(record = {}, fallback = '') {
  return pick(record, ['reference', 'gongdan_id', 'order_no', 'id'], fallback)
}

function canOutsourceAction(record) {
  if (isOrderDone(record)) return false
  return Boolean(record?.reference || record?.gongdan_id || record?.order_no)
    && !record?.part_outsource_active
    && !record?.partOutsourceActive
    && !record?.outsource_blocked_by_started_face
    && !record?.outsourceBlockedByStartedFace
    && !record?.is_outsourced
    && !record?.isOutsourced
    && !record?.requires_outsource
    && !record?.requiresOutsource
}

function outsourceContextSnapshot(source = {}, overrides = {}) {
  const reference = formatText(overrides.reference ?? source.reference, '').trim()
  const order = formatText(
    overrides.order
      ?? overrides.gongdan_id
      ?? source.order
      ?? source.gongdan_id
      ?? source.work_order_no
      ?? reference,
    ''
  ).trim()
  const process = formatText(
    overrides.process
      ?? overrides.process_label
      ?? source.process
      ?? source.process_label
      ?? source.operation,
    ''
  ).trim()
  const partCode = formatText(
    overrides.part_code
      ?? overrides.part
      ?? overrides.item
      ?? source.part_code
      ?? source.part
      ?? source.item
      ?? source.item_code,
    ''
  ).trim()
  const moldCode = formatText(overrides.mold_code ?? overrides.mold ?? source.mold_code ?? source.mold ?? source.mold_no, '').trim()
  const projectCode = formatText(overrides.project_code ?? overrides.project ?? source.project_code ?? source.project ?? source.project_no, '').trim()
  return {
    ...source,
    ...overrides,
    reference,
    order,
    process,
    part_code: partCode,
    mold_code: moldCode,
    project_code: projectCode,
  }
}

function buildOutsourcePayload(context = {}, options = {}) {
  const snapshot = outsourceContextSnapshot(context)
  const dueDate = normalizeDateText(options.due_date || options.required_receive_date)
  return {
    reference: snapshot.reference,
    confirm: true,
    create_outsource_order: true,
    defer_until_predecessor_completed: true,
    outsource_scope: options.outsource_scope || 'operation_process',
    process: snapshot.process || undefined,
    part_code: snapshot.part_code || undefined,
    mold_code: snapshot.mold_code || undefined,
    project_code: snapshot.project_code || undefined,
    work_order_no: snapshot.order || undefined,
    operation_name: snapshot.process || undefined,
    operation_sequence: snapshot.operation_sequence ?? snapshot.process_sequence ?? undefined,
    due_date: dueDate || undefined,
    required_receive_date: dueDate || undefined,
  }
}

function getStartActionText(record) {
  const { dbStatus, businessStatus, displayStatus } = getOrderStatusState(record)
  return [dbStatus, businessStatus, displayStatus].includes('paused') ? '继续' : '开始'
}

function startActionTip(record = {}) {
  if (canOrderAction(record, 'start')) return ''
  const blockReason = formatText(pick(record, ['start_block_reason', 'startBlockReason'], ''), '').trim()
  if (blockReason && blockReason !== '-') return blockReason
  const { dbStatus, businessStatus } = getOrderStatusState(record)
  if (dbStatus === 'proposed' || businessStatus === 'pending') return '请先进行 APS 排产'
  if (
    record?.start_blocked
    || record?.startBlocked
    || record?.can_start === false
    || record?.canStart === false
    || record?.previous_operation_completed === false
    || record?.previousOperationCompleted === false
  ) {
    const previousOperationName = formatText(pick(record, ['previous_operation_name', 'previousOperationName'], ''), '').trim()
    return previousOperationName ? `请先完成上一道工序：${previousOperationName}` : '请先完成上一道工序'
  }
  if (record?.is_outsourced || record?.isOutsourced || record?.requires_outsource || record?.requiresOutsource) {
    return '当前工序已委外，不能开始'
  }
  return '当前状态不能开始'
}

function statusText(record) {
  const status = getOrderStatusState(record).displayStatus
  const map = {
    readiness_incomplete: '未齐套',
    nc_not_ready: 'NC未齐套',
    pending_quality: '待质检',
    proposed: '待排产',
    approved: '已排未开工',
    confirmed: '执行中',
    scheduled: '已排未开工',
    running: '执行中',
    started: '执行中',
    in_progress: '执行中',
    paused: '暂停中',
    sendback: '已派回',
    canceled: '已取消',
    cancelled: '已取消',
    completed: '已完成',
    closed: '已关闭',
    outsourced: '委外',
    outsource_pending: '待委外',
    outsource_pending_approval: '待委外',
    outsource_ready: '待委外',
    outsource_in_progress: '委外中',
    outsource_completed: '委外完成',
    outsource_failed: '委外触发失败',
    material_not_arrived: '未到料',
    material_not_picked: '未领料',
    pending: '待排产',
  }
  const explicitLabel = formatText(pick(record, ['status_text', 'statusText', 'status_label', 'statusLabel'], ''), '').trim()
  if (explicitLabel && /[\u4e00-\u9fff]/.test(explicitLabel)) return explicitLabel
  return map[status] || formatText(status, '未开始')
}

function statusClass(record) {
  const status = getOrderStatusState(record).displayStatus
  if (['completed', 'outsource_completed'].includes(status)) return 'success'
  if (['scheduled', 'approved', 'confirmed', 'running', 'started', 'in_progress'].includes(status)) return 'primary'
  if (['outsourced', 'outsource_pending', 'outsource_pending_approval', 'outsource_ready', 'outsource_in_progress', 'outsource_failed', 'pending_quality', 'paused', 'sendback', 'material_not_picked'].includes(status)) return 'warning'
  if (['canceled', 'cancelled', 'closed', 'outsource_failed', 'material_not_arrived', 'readiness_incomplete', 'nc_not_ready'].includes(status)) return 'danger'
  return 'default'
}

function normalizeRows(data) {
  const raw = data?.rows || data?.results || data?.list || data?.data?.rows || data?.data?.results || []
  return Array.isArray(raw) ? raw : []
}

function moldGroupDetailRows(group = {}) {
  for (const key of ['rows', 'operations', 'items']) {
    if (Array.isArray(group?.[key]) && group[key].length) return group[key]
  }
  return []
}

function isMoldGroupPayload(data) {
  const rows = normalizeRows(data)
  return data?.grouped_by_mold === true
    || data?.groupedByMold === true
    || rows.some((item) => moldGroupDetailRows(item).length > 0)
}

function normalizeMoldRows(data) {
  const rows = normalizeRows(data)
  if (!isMoldGroupPayload(data)) return rows
  return rows.flatMap((group) => (Array.isArray(group?.rows)
    ? group.rows
    : moldGroupDetailRows(group)))
}

export default {
  components: { OperationPlanning, AlternateResourceScan, MoldOutsourceProgress },
  setup() {
    const alternateScanRef = ref(null)
    const planningActive = ref(false)
    const planningBusy = ref(false)
    const toast = useToast({ icon: 'none' })
    const pagingRef = ref(null)
    const moldOrderPageJumpPopupRef = ref(null)
    const detailPopupRef = ref(null)
    const ncPopupRef = ref(null)
    const moldDuePopupRef = ref(null)
    const outsourcePopupRef = ref(null)
    const outsourceBatchPopupRef = ref(null)
    const orderList = ref([])
    const outsourceProgressRevision = ref(0)
    const overview = ref({ process_cards: {} })
    const totalCount = ref(0)
    const totalMoldCount = ref(0)
    const currentPage = ref(1)
    const moldOrderPages = ref({})
    const moldOrderPageJumpTarget = ref(null)
    const moldOrderPageJumpPage = ref('')
    const timeRange = ref('today')
    const orderFilter = ref('all')
    const orderSearchText = ref('')
    const orderMoldBusinessType = ref('')
    const outsourceOnlyMoldCode = computed(() => {
      const mold = orderSearchText.value.trim().toUpperCase()
      return orderFilter.value === 'all' && !orderMoldBusinessType.value && /^[A-Z]\d{4,}[-_][A-Z0-9]+$/.test(mold) ? mold : ''
    })
    const expandedMoldGroupKeys = ref([])
    const showAllProcess = ref(false)
    const detailRecord = ref(null)
    const ncPendingRow = ref(null)
    const ncEntries = ref([])
    const ncSelectedFileIds = ref([])
    const ncLoading = ref(false)
    const ncSaving = ref(false)
    const moldDueEditor = ref(null)
    const moldDueSaving = ref(false)
    const actionLoading = ref({})
    const outsourcePendingRow = ref(null)
    const outsourceSaving = ref(false)
    const outsourceScope = ref('operation')
    const outsourceDueDate = ref('')
    const outsourceBatchScope = ref('operation')
    const outsourceBatchNo = ref('')
    const outsourceBatchTree = ref([])
    const outsourceBatchCheckedKeys = ref([])
    const outsourceBatchCollapsedKeys = ref([])
    const outsourceBatchLoading = ref(false)
    const outsourceBatchSaving = ref(false)
    const outsourceBatchError = ref('')
    const outsourceBatchRemark = ref('')
    const outsourceBatchDueDate = ref('')
    const outsourceBatchDueHour = ref('')
    const outsourceBatchDueHourOptions = computed(() => {
      const now = new Date()
      const minimumHour = outsourceBatchDueDate.value === todayDateText() ? now.getHours() : 0
      return Array.from({ length: 24 - minimumHour }, (_, index) => `${String(index + minimumHour).padStart(2, '0')}:00`)
    })
    const outsourceBatchDueHourIndex = computed(() => Math.max(0, outsourceBatchDueHourOptions.value.findIndex((item) => item.startsWith(`${outsourceBatchDueHour.value}:`))))
    const outsourceBatchProcessType = ref('')
    const outsourceBatchProcessOptions = ref([])
    const listLoading = ref(false)
    const pageLoading = ref(false)
    const pagingScrollTop = ref(0)
    const shouldAutoExpandMoldGroups = ref(true)
    const pageSize = 10
    const moldOrderPageSize = 10
    const totalPageCount = computed(() => Math.max(1, Math.ceil(totalMoldCount.value / pageSize)))
    let initialized = false

    const rangeOptions = [
      { label: '今天', value: 'today' },
      { label: '昨天', value: 'yesterday' },
      { label: '本月', value: 'month' },
    ]

    const orderTabs = ORDER_TABS
    const moldBusinessOptions = [
      { label: '全部', value: '' },
      { label: '新模', value: 'new_mold' },
      { label: '修模改模', value: 'repair_modify' },
    ]

    const processCards = computed(() => {
      const source = overview.value?.process_cards
        || overview.value?.processCards
        || overview.value?.data?.process_cards
        || overview.value?.data?.processCards
        || {}
      const cards = PROCESS_DEFS.map((item) => {
        const data = source[item.code] || {}
        const taskCount = Number(data.taskCount || data.task_count || data.count || 0)
        const planCount = Number(data.planCount || data.plan_count || data.plan || 0)
        const percent = Number(data.percent || data.progress || 0)
        return { ...item, taskCount, planCount, percent: Math.max(0, Math.min(100, percent)) }
      })
      const visibleCards = cards.filter((item) => item.code !== 'QC')
      const active = visibleCards.filter((item) => item.taskCount > 0)
      const inactive = visibleCards.filter((item) => item.taskCount <= 0)
      return [...active, ...inactive]
    })

    const visibleProcessCards = computed(() => (
      showAllProcess.value ? processCards.value : processCards.value.slice(0, 10)
    ))

    const orderMoldGroups = computed(() => groupOrdersByMold(orderList.value))
    const moldOrderPageJumpPageCount = computed(() => {
      const targetKey = moldOrderPageJumpTarget.value?.key
      const group = orderMoldGroups.value.find((item) => item.key === targetKey)
      return group ? moldOrderPageCount(group) : 1
    })

    const detailRows = computed(() => {
      const row = detailRecord.value || {}
      return [
        { label: '工单编号', value: formatText(pick(row, ['gongdan_id', 'reference', 'order_no'])) },
        { label: '工序任务编号', value: formatText(pick(row, ['reference', 'action_reference'])) },
        { label: '项目编号', value: formatText(pick(row, ['project_code', 'project_no'])) },
        { label: '模具编号', value: formatText(pick(row, ['mold_code', 'mold_no'])) },
        { label: '零件编号', value: formatText(pick(row, ['part_code', 'item', 'item_code'])) },
        { label: '工序', value: formatText(pick(row, ['process_label', 'operation', 'process'])) },
        { label: '工序顺序', value: formatText(pick(row, ['process_sequence'])) },
        { label: '面别明细', value: formatText(pick(row, ['face_detail', 'face_name'])) },
        { label: '设备', value: formatText(pick(row, ['resource_id', 'resource', 'machine'])) },
        { label: '人员', value: formatText(pick(row, ['assigned_worker_display', 'worker', 'operator'])) },
        { label: '人员数量', value: formatText(pick(row, ['assigned_worker_count'], 0)) },
        { label: '单位', value: formatText(pick(row, ['unit'], '件')) },
        { label: '计划数', value: formatText(pick(row, ['quantity', 'qty'], 0)) },
        { label: '是否委外', value: row.is_outsourced ? '是' : '否' },
        { label: '委外类型', value: formatText(pick(row, ['outsource_label', 'outsource_mode'])) },
        { label: '委外单号', value: formatText(pick(row, ['outsource_id'])) },
        { label: '状态', value: statusText(row) },
        { label: '业务状态', value: formatText(pick(row, ['business_status'])) },
        { label: '数据库状态', value: formatText(pick(row, ['db_status'])) },
        { label: '是否逾期', value: row.is_overdue ? '是' : '否' },
        { label: '订单到达时间', value: formatTime(pick(row, ['order_arrival_time'], '')) },
        { label: '计划开始', value: formatTime(pick(row, ['startdate', 'plan_start', 'planned_start'], '')) },
        { label: '计划结束', value: formatTime(pick(row, ['enddate', 'plan_end', 'planned_end'], '')) },
        { label: '实际开始', value: formatTime(pick(row, ['actual_start'], '')) },
        { label: '实际结束', value: formatTime(pick(row, ['actual_end'], '')) },
        { label: '质检状态', value: formatText(pick(row, ['quality_status'])) },
        { label: '质检结果', value: formatText(pick(row, ['quality_result_text'])) },
        { label: '质检备注', value: formatText(pick(row, ['quality_remark'])) },
        { label: '开始限制', value: row.start_blocked ? formatText(row.start_block_reason, '是') : '否' },
      ]
    })

    const outsourceDetailRows = computed(() => {
      const row = outsourcePendingRow.value || {}
      return [
        { label: '工单', value: formatText(row.order || pick(row, ['gongdan_id', 'work_order_no', 'reference'])) },
        { label: '零件', value: formatText(row.part_code || pick(row, ['part', 'item', 'item_code'])) },
        { label: '工序', value: formatText(row.process || pick(row, ['process_label', 'operation'])) },
        { label: '模具编号', value: formatText(row.mold_code || pick(row, ['mold', 'mold_no'])) },
        { label: '项目编号', value: formatText(row.project_code || pick(row, ['project', 'project_no'])) },
      ]
    })

    function sameOutsourcePart(left = {}, right = {}) {
      const leftOrder = formatText(left.order || left.work_order_no || left.gongdan_id || left.reference, '').trim()
      const rightOrder = formatText(right.order || right.work_order_no || right.gongdan_id || right.reference, '').trim()
      const leftPart = formatText(left.part_code || left.item_id || left.item || left.part, '').trim()
      const rightPart = formatText(right.part_code || right.item_id || right.item || right.part, '').trim()
      return Boolean(leftOrder && rightOrder && leftOrder === rightOrder)
        && (!leftPart || !rightPart || leftPart === rightPart)
    }

    function operationHasStartedForPartOutsource(record = {}) {
      const { dbStatus, businessStatus } = getOrderStatusState(record)
      const latestReportType = normalizeStatus(record.latest_report_type || record.latestReportType)
      const completedQuantity = Number(record.quantity_completed || record.quantityCompleted || 0)
      return Boolean(
        record.actual_start
        || record.actualStart
        || record.actual_end
        || record.actualEnd
        || (Number.isFinite(completedQuantity) && completedQuantity > 0)
        || ['confirmed', 'running', 'started', 'paused', 'completed', 'closed'].includes(dbStatus)
        || ['confirmed', 'running', 'started', 'paused', 'completed', 'closed'].includes(businessStatus)
        || ['start', 'progress', 'pause', 'complete', 'quality'].includes(latestReportType)
      )
    }

    function hasStartedOperationInPart(row = outsourcePendingRow.value) {
      const workOrderNo = formatText(row?.order || row?.work_order_no || row?.gongdan_id, '').trim()
      if (!workOrderNo) return operationHasStartedForPartOutsource(row)
      return orderList.value.some((item) => sameOutsourcePart(item.raw || item, row) && operationHasStartedForPartOutsource(item.raw || item))
    }

    function hasOperationOutsourceInPart(row = outsourcePendingRow.value) {
      return orderList.value.some((item) => {
        const record = item.raw || item
        return sameOutsourcePart(record, row)
          && !record.part_outsource_active
          && !record.partOutsourceActive
          && (record.requires_outsource || record.requiresOutsource || record.is_outsourced || record.isOutsourced)
      })
    }

    const canShowPartOutsourceScope = computed(() => {
      const row = outsourcePendingRow.value
      return Boolean(row?.reference)
        && !row?.is_outsourced
        && !row?.isOutsourced
        && !row?.requires_outsource
        && !row?.requiresOutsource
        && !row?.outsource_blocked_by_started_face
        && !row?.outsourceBlockedByStartedFace
    })

    const isPartOutsourceScopeDisabled = computed(() => {
      const row = outsourcePendingRow.value
      return !canShowPartOutsourceScope.value || hasStartedOperationInPart(row) || hasOperationOutsourceInPart(row)
    })

    const outsourceModalAlertMessage = computed(() => {
      if (isPartOutsourceScopeDisabled.value) {
        return '该零件已有工序开工、完成或进入工序委外，不能再发起零件委外；工序委外仅允许整道工序全部未开工时发起。'
      }
      if (outsourceScope.value === 'part') {
        return '确认后登记零件委外；前置工序完成后自动触发，并生成委外项目及委外工单。'
      }
      return '该操作与工单进度报表的单个委外一致：首道工序立即委外，非首道工序在上一道工序完成后自动触发。'
    })

    const outsourceBatchProcessLabels = computed(() => ['全部工序类型', ...outsourceBatchProcessOptions.value.map((item) => item.label)])
    const outsourceBatchProcessIndex = computed(() => {
      const index = outsourceBatchProcessOptions.value.findIndex((item) => item.value === outsourceBatchProcessType.value)
      return index >= 0 ? index + 1 : 0
    })
    const outsourceBatchProcessLabel = computed(() => outsourceBatchProcessOptions.value.find((item) => item.value === outsourceBatchProcessType.value)?.label || '全部工序类型')
    const outsourceBatchLeafKeys = computed(() => collectBatchLeafKeys(outsourceBatchTree.value))
    const outsourceBatchAllSelected = computed(() => outsourceBatchLeafKeys.value.length > 0 && outsourceBatchLeafKeys.value.every((key) => outsourceBatchCheckedKeys.value.includes(key)))
    const outsourceBatchVisibleRows = computed(() => flattenBatchRows(outsourceBatchTree.value))
    const outsourceBatchStats = computed(() => collectBatchStats(outsourceBatchTree.value, outsourceBatchCheckedKeys.value))

    function normalizeBatchNode(raw = {}, level = 0, indexPath = '0') {
      const title = formatText(raw.title || raw.label || raw.name || raw.part_name || raw.operation_name, '')
      const children = Array.isArray(raw.children)
        ? raw.children.map((child, index) => normalizeBatchNode(child, level + 1, `${indexPath}-${index}`)).filter(Boolean)
        : []
      const key = formatText(raw.key || raw.id || raw.value || `${level}-${indexPath}-${title}`, '').trim()
      if (!key) return null
      return {
        ...raw,
        key,
        level,
        children,
        type: formatText(raw.type || raw.node_type || raw.nodeType, '').trim(),
        title: title || key,
        meta: formatText(raw.meta || raw.subtitle || raw.description || raw.reason, ''),
        selectable: Boolean(raw.selectable),
        disabledReason: formatText(raw.disabled_reason || raw.disabledReason, ''),
      }
    }

    function normalizeBatchTree(nodes = []) {
      return (Array.isArray(nodes) ? nodes : []).map((node, index) => normalizeBatchNode(node, 0, String(index))).filter(Boolean)
    }

    function collectBatchLeafKeys(nodes = []) {
      return nodes.flatMap((node) => {
        if (!node.children.length) return node.selectable ? [node.key] : []
        return collectBatchLeafKeys(node.children)
      })
    }

    function flattenBatchRows(nodes = []) {
      const rows = []
      nodes.forEach((node) => {
        rows.push(node)
        if (node.children.length && !outsourceBatchCollapsedKeys.value.includes(node.key)) rows.push(...flattenBatchRows(node.children))
      })
      return rows
    }

    function collectBatchStats(nodes = [], checkedKeys = []) {
      const selected = new Set(checkedKeys)
      const stats = { orderCount: 0, leafCount: 0, operationCount: 0, scopeLabel: outsourceBatchScope.value === 'part' ? '已选零件' : '已选工序' }
      const orderKeys = new Set()
      function visit(items = [], activeOrder = '') {
        items.forEach((node) => {
          const nextOrder = node.type === 'order' ? node.key : activeOrder
          if (node.selectable && selected.has(node.key)) {
            stats.leafCount += 1
            if (nextOrder) orderKeys.add(nextOrder)
            stats.operationCount += Number(node.operation_count || node.operationCount || node.face_count || node.faceCount || 1) || 1
          }
          if (node.children.length) visit(node.children, nextOrder)
        })
      }
      visit(nodes)
      stats.orderCount = orderKeys.size
      return stats
    }

    function collectBatchProcessOptions(tree = []) {
      const options = new Map()
      function visit(nodes = []) {
        nodes.forEach((node) => {
          const value = formatText(node.process_type || node.processType || node.operation_type || node.operationType, '').trim()
          const label = formatText(node.process_label || node.processLabel || node.operation_label || node.operationLabel || value, '').trim()
          if (value) options.set(value, { label: label || value, value })
          if (node.children.length) visit(node.children)
        })
      }
      visit(tree)
      return Array.from(options.values())
    }

    function batchNodeTypeLabel(type = '') {
      return { project: '项目', mold: '模具', order: '工单', part: '零件', operation: '工序', face: '面别' }[type] || '节点'
    }

    function normalizeOrder(row, index) {
      const reference = getOrderActionReference(row, index)
      const processLabel = formatText(pick(row, ['process_label', 'operation', 'process']))
      const rowLoading = actionLoading.value[reference]
      const actions = ORDER_ACTIONS.map((action) => ({
        value: action,
        label: action === 'start' ? getStartActionText(row) : ACTION_LABELS[action],
        loading: rowLoading === action,
        disabled: Boolean(rowLoading) || !canOrderAction(row, action),
        primary: action === 'start',
        danger: action === 'outsource',
      }))

      return {
        key: `${reference}-${index}`,
        seq: Number(row.seq || index + 1),
        raw: row,
        title: formatText(pick(row, ['gongdan_id', 'reference', 'order_no'])),
        referenceMeta: row.reference && row.reference !== row.gongdan_id ? formatText(row.reference) : '',
        isOverdue: Boolean(row.is_overdue),
        subtitle: `${formatText(pick(row, ['project_code', 'project_no']))} · ${formatText(pick(row, ['mold_code', 'mold_no']))}`,
        processShort: processLabel.slice(0, 1) || '工',
        processLabel,
        resource: formatText(pick(row, ['resource_id', 'resource', 'machine', 'scheduled_resource', 'scheduledResource'])),
        worker: formatText(pick(row, ['assigned_worker_display', 'worker', 'operator', 'operator_name', 'operatorName'])),
        project: formatText(pick(row, ['project_code', 'project_no'])),
        mold: formatText(pick(row, ['mold_code', 'mold_no'])),
        part: formatText(pick(row, ['part_code', 'item', 'item_code'])),
        quantity: formatText(pick(row, ['quantity', 'qty'], 0)),
        unit: formatText(pick(row, ['unit'], '件')),
        outsourcedText: row?.is_outsourced || row?.isOutsourced ? '是' : '否',
        planStart: formatTime(pick(row, ['startdate', 'startTime', 'start_time', 'plan_start', 'planned_start'], '')),
        planEnd: formatTime(pick(row, ['enddate', 'endTime', 'end_time', 'plan_end', 'planned_end'], '')),
        actualStart: formatTime(pick(row, ['actual_start', 'actualStart'], '')),
        actualEnd: formatTime(pick(row, ['actual_end', 'actualEnd'], '')),
        outsourceDue: formatTime(pick(row, [
          'outsource_required_receive_date',
          'outsourceRequiredReceiveDate',
          'required_receive_date',
          'requiredReceiveDate',
          'plan_delivery_date',
          'planDeliveryDate',
        ], '')),
        planTime: `${formatTime(pick(row, ['startdate', 'plan_start', 'planned_start'], ''))} ~ ${formatTime(pick(row, ['enddate', 'plan_end', 'planned_end'], ''))}`,
        actualTime: `${formatTime(pick(row, ['actual_start'], ''))} ~ ${formatTime(pick(row, ['actual_end'], ''))}`,
        statusText: statusText(row),
        statusClass: statusClass(row),
        actions,
      }
    }

    function safeDisplayText(value, fallback = '-') {
      const text = formatText(value, '').trim()
      return text && text !== '-' ? text : fallback
    }

    function getOrderField(item = {}, normalizedKey = '', rawKeys = [], fallback = '-') {
      const normalizedValue = normalizedKey ? safeDisplayText(item?.[normalizedKey], '') : ''
      if (normalizedValue) return normalizedValue
      return safeDisplayText(pick(item.raw || item, rawKeys, ''), fallback)
    }

    function groupOrdersByMold(rows = []) {
      const groupMap = new Map()
      rows.forEach((item) => {
        const raw = item.raw || item
        const moldCode = getOrderField(item, 'mold', ['mold_code', 'mold_no'], '未设置模具号')
        const projectCode = getOrderField(item, 'project', ['project_code', 'project_no'], '')
        const partCode = getOrderField(item, 'part', ['part_code', 'item', 'item_code'], '')
        const workOrderCode = getOrderField(item, 'title', ['gongdan_id', 'order_no', 'reference'], '')
        const key = `mold:${moldCode}`
        if (!groupMap.has(key)) {
          groupMap.set(key, {
            key,
            moldCode,
            projectCodes: new Set(),
            workOrderCodes: new Set(),
            partCodes: new Set(),
            rows: [],
          })
        }
        const group = groupMap.get(key)
        if (projectCode) group.projectCodes.add(projectCode)
        if (workOrderCode) group.workOrderCodes.add(workOrderCode)
        if (partCode) group.partCodes.add(partCode)
        group.rows.push({ ...item, raw })
      })

      return Array.from(groupMap.values()).map((group) => ({
        key: group.key,
        moldCode: group.moldCode,
        projectCode: Array.from(group.projectCodes).sort().join('、'),
        workOrderCount: group.workOrderCodes.size || group.rows.length,
        partCount: group.partCodes.size || group.rows.length,
        operationCount: group.rows.length,
        hasOverdue: group.rows.some(row => row.isOverdue || row.raw?.plan_overdue || Number(row.raw?.operation_delay_hours) > 0),
        dueDate: normalizeDateText(pick(group.rows[0]?.raw || {}, [
          'mold_due_time', 'moldDueTime', 'mold_due_date', 'moldDueDate', 'required_end_time', 'requiredEndTime',
          'work_order_deadline', 'workOrderDeadline', 'demand_due', 'demandDue',
          'plan_delivery_date', 'planDeliveryDate', 'due_date', 'dueDate', 'due',
        ], '')),
        rows: group.rows.slice().sort((left, right) =>
          getOrderField(left, 'title', ['gongdan_id', 'work_order_no', 'order', 'reference'], '').localeCompare(
            getOrderField(right, 'title', ['gongdan_id', 'work_order_no', 'order', 'reference'], ''),
            'zh-CN', { numeric: true }
          )
        ),
      }))
    }

    function openMoldOverdue(moldNo) {
      uni.navigateTo({ url: '/pages/scheduling/planning/mold-overdue/index?moldNo=' + encodeURIComponent(moldNo) })
    }

    function openMoldDueEditor(group = {}) {
      const dueDate = normalizeDateText(group.dueDate || group.rows?.[0]?.raw?.required_end_time || '')
      moldDueEditor.value = { moldCode: group.moldCode, dueDate }
      moldDuePopupRef.value?.open()
    }

    function closeMoldDueEditor(force = false) {
      if (moldDueSaving.value && force !== true) return
      moldDuePopupRef.value?.close()
      moldDueEditor.value = null
    }

    function changeMoldDueDate(event) {
      if (!moldDueEditor.value) return
      moldDueEditor.value = { ...moldDueEditor.value, dueDate: normalizeDateText(event?.detail?.value) }
    }

    async function confirmMoldDueEditor() {
      const editor = moldDueEditor.value
      if (!editor?.moldCode) return toast.showToast('未找到模具号，无法更改交期')
      if (!editor.dueDate) return toast.showToast('请选择模具交期')
      if (moldDueSaving.value) return
      moldDueSaving.value = true
      try {
        const res = await schedulingWorkbenchApi.moldDueReplan({
          moldNo: editor.moldCode,
          plannedDueTime: `${editor.dueDate}T00:00:00`,
        })
        if (res.code !== API_CODE_SUCCESS || res.data?.success === false) throw new Error(res.msg || res.data?.message || '更改模具交期并重排失败')
        toast.showSuccessToast(res.data?.message || '模具交期已更新并完成重排')
        closeMoldDueEditor(true)
        await refreshCurrentList()
      } catch (error) {
        toast.showErrorToast(error?.message || '更改模具交期并重排失败')
      } finally {
        moldDueSaving.value = false
      }
    }

    function isMoldGroupExpanded(key) {
      return expandedMoldGroupKeys.value.includes(key)
    }

    function moldOrderPageCount(group = {}) {
      const total = Array.isArray(group.rows) ? group.rows.length : 0
      return Math.max(1, Math.ceil(total / moldOrderPageSize))
    }

    function moldOrderCurrentPage(group = {}) {
      const key = group?.key
      const page = Math.max(1, Number(moldOrderPages.value[key]) || 1)
      return Math.min(page, moldOrderPageCount(group))
    }

    function visibleMoldOrderRows(group = {}) {
      const rows = Array.isArray(group.rows) ? group.rows : []
      const page = moldOrderCurrentPage(group)
      const start = (page - 1) * moldOrderPageSize
      return rows.slice(start, start + moldOrderPageSize)
    }

    function changeMoldOrderPage(group = {}, pageNo) {
      const key = group?.key
      if (!key) return
      const page = Math.max(1, Math.min(Number(pageNo) || 1, moldOrderPageCount(group)))
      if (page === moldOrderCurrentPage(group)) return
      moldOrderPages.value = { ...moldOrderPages.value, [key]: page }
    }

    function moldOrderListId(groupIndex) {
      return `mold-order-list-${Number(groupIndex) || 0}`
    }

    function scrollToMoldOrderList(groupIndex) {
      nextTick(() => {
        uni.createSelectorQuery().select(`#${moldOrderListId(groupIndex)}`).boundingClientRect((rect) => {
          if (!rect) return
          restorePagingScroll(Math.max(0, pagingScrollTop.value + Number(rect.top || 0) - 12))
        }).exec()
      })
    }

    function openMoldOrderPageJump(group = {}, groupIndex = 0) {
      if (!group?.key) return
      moldOrderPageJumpTarget.value = { key: group.key, moldCode: group.moldCode, groupIndex }
      moldOrderPageJumpPage.value = String(moldOrderCurrentPage(group))
      moldOrderPageJumpPopupRef.value?.open()
    }

    function closeMoldOrderPageJump() {
      moldOrderPageJumpPopupRef.value?.close()
    }

    function setMoldOrderPageJump(pageNo) {
      moldOrderPageJumpPage.value = String(pageNo)
    }

    function confirmMoldOrderPageJump() {
      const target = moldOrderPageJumpTarget.value
      const group = orderMoldGroups.value.find((item) => item.key === target?.key)
      if (!group) {
        closeMoldOrderPageJump()
        return
      }
      const page = Number(String(moldOrderPageJumpPage.value || '').trim())
      const total = moldOrderPageCount(group)
      if (!Number.isInteger(page) || page < 1 || page > total) {
        toast.showToast(`请输入 1 到 ${total} 之间的页码`)
        return
      }
      const changed = page !== moldOrderCurrentPage(group)
      changeMoldOrderPage(group, page)
      closeMoldOrderPageJump()
      if (changed) scrollToMoldOrderList(target.groupIndex)
    }

    function toggleMoldGroup(key) {
      if (!key) return
      if (isMoldGroupExpanded(key)) {
        expandedMoldGroupKeys.value = expandedMoldGroupKeys.value.filter((item) => item !== key)
        return
      }
      expandedMoldGroupKeys.value = [...expandedMoldGroupKeys.value, key]
    }

    function isOrderActionLoading(record = {}, action = '') {
      return actionLoading.value[getOrderActionReference(record)] === action
    }

    function isOrderRowActionBusy(record = {}) {
      return Boolean(actionLoading.value[getOrderActionReference(record)])
    }

    function isOrderActionDisabled(record = {}, action = '') {
      return isOrderRowActionBusy(record) || !canOrderAction(record, action)
    }

    function shouldDisableOrderAction(record = {}, action = '') {
      if (!isOrderActionDisabled(record, action)) return false
      return action !== 'start' || isOrderRowActionBusy(record) || !startActionTip(record)
    }

    function getOrderActionResultRecord(data = {}) {
      const candidates = [data?.row, data?.record, data?.order, data?.work_order, data?.workOrder, data?.item]
      return candidates.find((item) => item && typeof item === 'object' && !Array.isArray(item)) || null
    }

    function buildOrderActionPatch(record = {}, action = '', data = {}) {
      const serverRecord = getOrderActionResultRecord(data)
      if (serverRecord) return serverRecord
      const now = new Date().toISOString()
      if (action === 'start') return { db_status: 'confirmed', business_status: 'running', actual_start: record.actual_start || record.actualStart || now }
      if (action === 'pause') return { db_status: 'paused', business_status: 'paused' }
      if (action === 'sendback') return { business_status: 'sendback' }
      if (action === 'finish') return { db_status: 'completed', business_status: 'completed', actual_end: record.actual_end || record.actualEnd || now }
      if (action === 'cancel') return { db_status: 'canceled', business_status: 'canceled' }
      if (action === 'outsource') return { requires_outsource: true, outsource_intent_status: data?.deferred || data?.pending_trigger ? 'pending' : 'triggered' }
      return {}
    }

    function patchOrderListRecord(reference = '', patch = {}) {
      const normalizedReference = formatText(reference, '').trim()
      if (!normalizedReference) return null
      let updatedRaw = null
      orderList.value = orderList.value.map((item, index) => {
        const raw = item.raw || item
        if (formatText(getOrderActionReference(raw), '').trim() !== normalizedReference) return item
        updatedRaw = { ...raw, ...patch, seq: item.seq }
        return normalizeOrder(updatedRaw, index)
      })
      if (detailRecord.value && formatText(getOrderActionReference(detailRecord.value), '').trim() === normalizedReference) {
        detailRecord.value = { ...detailRecord.value, ...patch }
      }
      return updatedRaw
    }

    function orderProcessSequence(record = {}) {
      const value = Number(record.process_sequence ?? record.operation_sequence ?? record.sequence ?? record.seq)
      return Number.isFinite(value) ? value : null
    }

    function unblockNextOrderStartAfterFinish(record = {}) {
      const reference = formatText(getOrderActionReference(record), '').trim()
      if (!reference) return
      const currentIndex = orderList.value.findIndex((item) => formatText(getOrderActionReference(item.raw || item), '').trim() === reference)
      if (currentIndex < 0) return
      const currentRaw = orderList.value[currentIndex]?.raw || record
      const currentSequence = orderProcessSequence(currentRaw)
      const candidates = orderList.value
        .map((item, index) => ({ item, index, raw: item.raw || item, sequence: orderProcessSequence(item.raw || item) }))
        .filter(({ raw, index, sequence }) => {
          if (index === currentIndex) return false
          if (!sameOutsourcePart(raw, currentRaw)) return false
          if (isOrderDone(raw)) return false
          if (raw?.is_outsourced || raw?.isOutsourced || raw?.requires_outsource || raw?.requiresOutsource) return false
          if (currentSequence !== null && sequence !== null) return sequence > currentSequence
          return index > currentIndex
        })
        .sort((left, right) => {
          if (left.sequence !== null && right.sequence !== null && left.sequence !== right.sequence) return left.sequence - right.sequence
          return left.index - right.index
        })
      const next = candidates[0]?.raw
      if (!next) return
      patchOrderListRecord(getOrderActionReference(next), {
        start_blocked: false,
        startBlocked: false,
        start_block_reason: '',
        startBlockReason: '',
        predecessor_completed: true,
        predecessorCompleted: true,
      })
    }

    function applyOrderActionResult(record = {}, action = '', data = {}) {
      const reference = getOrderActionReference(record)
      const updated = patchOrderListRecord(reference, buildOrderActionPatch(record, action, data))
      if (action === 'finish') unblockNextOrderStartAfterFinish(updated || record)
      return updated
    }

    async function loadOverview() {
      const res = await schedulingWorkbenchApi.overview()
      if (res.code === API_CODE_SUCCESS) {
        overview.value = res.data || { process_cards: {} }
      }
    }

    function resolveOrderPage(pageNo, total = totalMoldCount.value) {
      const page = Math.max(1, Number(pageNo) || 1)
      const count = Math.max(0, Number(total) || 0)
      const maxPage = Math.max(1, Math.ceil(count / pageSize))
      return Math.min(page, maxPage)
    }

    function applyMoldPage(data = {}, fallbackPage = 1, { updateList = true } = {}) {
      const moldGroupPayload = isMoldGroupPayload(data)
      const rows = normalizeMoldRows(data).map(normalizeOrder)
      const rawMoldTotal = Number(data?.total)
      const rawOperationTotal = Number(data?.operation_total ?? data?.operationTotal)
      totalMoldCount.value = moldGroupPayload && Number.isFinite(rawMoldTotal)
        ? Math.max(0, rawMoldTotal)
        : Number.isFinite(Number(data?.mold_total))
          ? Math.max(0, Number(data.mold_total))
        : groupOrdersByMold(rows).length
      totalCount.value = Number.isFinite(rawOperationTotal)
        ? Math.max(0, rawOperationTotal)
        : moldGroupPayload
          ? rows.length
          : Number.isFinite(Number(data?.operation_total))
            ? Math.max(0, Number(data.operation_total))
          : Number.isFinite(rawMoldTotal)
            ? Math.max(0, rawMoldTotal)
            : rows.length
      currentPage.value = resolveOrderPage(data?.page || fallbackPage, totalMoldCount.value)
      if (updateList) { orderList.value = rows; outsourceProgressRevision.value++ }
      return rows
    }

    async function requestMoldPage(pageNo, pageSizeValue = pageSize) {
      const requestedPage = Math.max(1, Number(pageNo) || 1)
      const requestedPageSize = Math.max(1, Number(pageSizeValue) || pageSize)
      const res = await schedulingWorkbenchApi.orderMolds({
        filter: orderFilter.value,
        period_type: timeRange.value,
        mold_business_type: orderMoldBusinessType.value,
        search: orderSearchText.value.trim(),
        page: requestedPage,
        page_size: requestedPageSize,
      })
      if (res.code !== API_CODE_SUCCESS || res.data?.success === false) {
        // Older scheduling workers may not expose the mold-directory endpoint
        // even though the operation report endpoint is available. Fall back to
        // the same flat operation data used by the desktop workbench.
        const detailRes = await schedulingWorkbenchApi.orders({
          filter: orderFilter.value,
          page: 1,
          page_size: Math.max(requestedPageSize, 1000),
          mold_business_type: orderMoldBusinessType.value,
          search: orderSearchText.value.trim(),
        })
        if (detailRes.code === API_CODE_SUCCESS && detailRes.data?.success !== false) {
          const detailData = detailRes.data || {}
          const detailRows = normalizeRows(detailData)
          if (detailRows.length) {
            const groups = groupOrdersByMold(detailRows.map(normalizeOrder))
            const start = (requestedPage - 1) * requestedPageSize
            const visibleGroups = groups.slice(start, start + requestedPageSize)
            return {
              data: {
                ...detailData,
                rows: visibleGroups.flatMap((group) => group.rows.map((item) => item.raw || item)),
                grouped_by_mold: false,
                page: requestedPage,
                page_size: requestedPageSize,
                mold_total: groups.length,
                operation_total: detailRows.length,
              },
              page: requestedPage,
            }
          }
        }
        throw new Error(res.msg || res.data?.message || '加载排产工单失败')
      }
      let data = res.data || {}
      const total = Math.max(0, Number(data.total) || 0)
      const lastPage = Math.max(1, Math.ceil(total / requestedPageSize))
      if (requestedPage > lastPage && requestedPage !== lastPage) return requestMoldPage(lastPage, requestedPageSize)

      // Some backend workers return only mold summaries from order-molds.
      // The desktop workbench follows up with the operation endpoint in this
      // case so expanding a mold never renders an empty list on refresh.
      if (isMoldGroupPayload(data)) {
        const groups = normalizeRows(data)
        const hasDetails = groups.some((group) => moldGroupDetailRows(group).length > 0)
        if (groups.length > 0 && !hasDetails) {
          const detailRes = await schedulingWorkbenchApi.orders({
            filter: orderFilter.value,
            page: 1,
            page_size: Math.max(requestedPageSize, 1000),
            mold_business_type: orderMoldBusinessType.value,
            search: orderSearchText.value.trim(),
          })
          if (detailRes.code === API_CODE_SUCCESS && detailRes.data?.success !== false) {
            const detailData = detailRes.data || {}
            const detailRows = normalizeRows(detailData)
            if (detailRows.length) {
              data = {
                ...detailData,
                grouped_by_mold: false,
                page: requestedPage,
                page_size: requestedPageSize,
                mold_total: Number(data.total) || 0,
                operation_total: Number(data.operation_total ?? data.operationTotal ?? detailData.total) || detailRows.length,
              }
            }
          }
        }
      }
      return { data, page: Number(data.page) || requestedPage }
    }

    async function queryList(pageNo, pageSizeValue) {
      if (pageNo === 1) listLoading.value = true
      try {
        await loadOverview()
        const result = await requestMoldPage(pageNo, pageSizeValue || pageSize)
        const rows = applyMoldPage(result.data, result.page, { updateList: false })
        await pagingRef.value?.complete(rows)
      } catch (error) {
        toast.showErrorToast(error?.message || '加载排产工单失败')
        pagingRef.value?.complete(false)
      } finally {
        listLoading.value = false
      }
    }

    function reload({ autoExpandMoldGroups = true } = {}) {
      shouldAutoExpandMoldGroups.value = autoExpandMoldGroups
      currentPage.value = 1
      moldOrderPages.value = {}
      nextTick(() => pagingRef.value?.reload())
    }

    function handlePagingScroll(scrollTop) {
      pagingScrollTop.value = Number(scrollTop || 0)
    }

    function restorePagingScroll(scrollTop) {
      const top = Number(scrollTop || 0)
      nextTick(() => {
        setTimeout(() => {
          if (pagingRef.value?.scrollToY) {
            pagingRef.value.scrollToY(top, 0, false)
            return
          }
          if (pagingRef.value?.updateScrollViewScrollTop) {
            pagingRef.value.updateScrollViewScrollTop(top, false)
            return
          }
          uni.pageScrollTo({ scrollTop: top, duration: 0 })
        }, 80)
      })
    }

    async function refreshCurrentList({ preserveScroll = true } = {}) {
      alternateScanRef.value?.refresh()
      const scrollTop = preserveScroll ? pagingScrollTop.value : 0
      listLoading.value = true
      try {
        await loadOverview()
        const result = await requestMoldPage(currentPage.value, pageSize)
        applyMoldPage(result.data, result.page)
        if (preserveScroll) restorePagingScroll(scrollTop)
      } catch (error) {
        toast.showErrorToast(error?.message || '加载排产工单失败')
      } finally {
        listLoading.value = false
      }
    }

    async function changeOrderPage(pageNo) {
      if (listLoading.value || pageLoading.value) return
      const targetPage = resolveOrderPage(pageNo)
      if (targetPage === currentPage.value) return
      pageLoading.value = true
      try {
        const result = await requestMoldPage(targetPage, pageSize)
        applyMoldPage(result.data, result.page)
        restorePagingScroll(0)
      } catch (error) {
        toast.showErrorToast(error?.message || '切换排产工单页失败')
      } finally {
        pageLoading.value = false
      }
    }

    function changeTimeRange(value) {
      if (timeRange.value === value) return
      timeRange.value = value
      reload()
    }

    function changeOrderFilter(value) {
      if (orderFilter.value === value) return
      orderFilter.value = value
      reload()
    }

    function searchDashboardOrders() {
      reload()
    }

    function clearOrderSearch() {
      if (!orderSearchText.value) return
      orderSearchText.value = ''
      reload()
    }

    function changeOrderMoldBusinessType(value) {
      if (orderMoldBusinessType.value === value) return
      orderMoldBusinessType.value = value
      reload()
    }

    function toggleProcessCards() {
      showAllProcess.value = !showAllProcess.value
    }

    function flattenNcEntries(entries = []) {
      const result = []
      const visit = (nodes) => (Array.isArray(nodes) ? nodes : []).forEach((entry) => {
        const fileId = formatText(entry?.fileId ?? entry?.file_id, '').trim()
        if (fileId) result.push({ ...entry, fileId, entryType: entry?.entryType || entry?.entry_type || 'file' })
        if (Array.isArray(entry?.children)) visit(entry.children)
      })
      visit(entries)
      return result
    }

    function closeNcDialog(force = false) {
      if (ncSaving.value && !force) return
      ncPopupRef.value?.close()
      ncPendingRow.value = null
      ncEntries.value = []
      ncSelectedFileIds.value = []
    }

    function changeNcSelection(event) {
      ncSelectedFileIds.value = (event?.detail?.value || []).map((value) => String(value))
    }

    async function openNcDialog(record = {}) {
      if (!canSendNc(record)) return
      const reference = formatText(getOrderActionReference(record), '').trim()
      if (!reference || ncLoading.value || ncSaving.value) return
      ncPendingRow.value = record
      ncEntries.value = []
      ncSelectedFileIds.value = []
      ncLoading.value = true
      ncPopupRef.value?.open()
      try {
        const res = await schedulingWorkbenchApi.previewNc({ reference })
        if (res.code !== API_CODE_SUCCESS || res.data?.success === false) throw new Error(res.msg || res.data?.message || 'NC文件读取失败')
        const data = res.data || {}
        if (data.ncGateReleased !== true) throw new Error(data.ncGateReason || data.message || '当前工单的NC未齐套门禁尚未解除')
        ncEntries.value = flattenNcEntries(data.entries)
        if (!ncEntries.value.length) toast.showToast('暂无可发送的NC文件')
      } catch (error) {
        closeNcDialog(true)
        toast.showErrorToast(error?.message || 'NC文件读取失败')
      } finally {
        ncLoading.value = false
      }
    }

    async function confirmNcSend() {
      const reference = formatText(getOrderActionReference(ncPendingRow.value), '').trim()
      if (!reference || !ncSelectedFileIds.value.length || ncSaving.value) return
      ncSaving.value = true
      try {
        const res = await schedulingWorkbenchApi.sendNc({ reference, fileIds: ncSelectedFileIds.value })
        if (res.code !== API_CODE_SUCCESS || res.data?.success === false) throw new Error(res.msg || res.data?.message || 'NC发送失败')
        toast.showSuccessToast(res.data?.message || 'NC发送成功')
        closeNcDialog(true)
      } catch (error) {
        toast.showErrorToast(error?.message || 'NC发送失败')
      } finally {
        ncSaving.value = false
      }
    }

    function openDetail(record) {
      detailRecord.value = record
      detailPopupRef.value?.open()
    }

    function closeDetail() {
      if (planningBusy.value) return
      detailPopupRef.value?.close()
    }

    async function handlePlanningChanged() {
      detailPopupRef.value?.close()
      detailRecord.value = null
      planningBusy.value = false
      toast.showSuccessToast('排产调整已完成')
      await refreshCurrentList()
    }

    function openOutsource(record = {}) {
      if (record?.read_only || record?.readOnly || record?.is_history || record?.isHistory) {
        toast.showToast('历史数据仅供查看，不能执行委外操作')
        return
      }
      const reference = formatText(pick(record, ['reference', 'gongdan_id', 'order_no'], ''), '').trim()
      if (!reference) {
        toast.showToast('未找到工单号，无法执行委外')
        return
      }
      if (record?.part_outsource_active || record?.partOutsourceActive) {
        toast.showToast('该零件已发起整件委外，不能再对其中工序单独委外')
        return
      }
      if (record?.is_outsourced || record?.isOutsourced || record?.requires_outsource || record?.requiresOutsource) {
        toast.showToast('该工序已完成委外审批，无需重复委外')
        return
      }
      outsourcePendingRow.value = outsourceContextSnapshot(record, { reference })
      outsourceScope.value = 'operation'
      const existingDueDate = normalizeDateText(
        record.outsource_required_receive_date
          || record.outsourceRequiredReceiveDate
          || record.required_receive_date
          || record.requiredReceiveDate
          || record.plan_delivery_date
          || record.planDeliveryDate
      )
      outsourceDueDate.value = existingDueDate
      outsourcePopupRef.value?.open()
    }

    function cancelOutsource(force = false) {
      if (outsourceSaving.value && force !== true) return
      outsourcePopupRef.value?.close()
      outsourcePendingRow.value = null
      outsourceScope.value = 'operation'
      outsourceDueDate.value = ''
    }

    function changeOutsourceDueDate(event) {
      outsourceDueDate.value = normalizeDateText(event?.detail?.value)
    }

    async function loadOutsourceBatchCandidates({ keepSelection = false } = {}) {
      outsourceBatchLoading.value = true
      outsourceBatchError.value = ''
      if (!keepSelection) outsourceBatchCheckedKeys.value = []
      try {
        const query = { outsource_scope: outsourceBatchScope.value }
        if (outsourceBatchScope.value === 'operation' && outsourceBatchProcessType.value) query.process_type = outsourceBatchProcessType.value
        const res = await schedulingWorkbenchApi.outsourceBatchCandidates(query)
        if (res.code !== API_CODE_SUCCESS) throw new Error(res.msg || '加载批量委外候选失败')
        const data = res.data || {}
        const tree = normalizeBatchTree(data.tree || data.nodes || [])
        outsourceBatchTree.value = tree
        outsourceBatchNo.value = formatText(data.batch_no_preview || data.batchNoPreview || data.batch_no, '').trim()
        const serverOptions = (Array.isArray(data.process_options) ? data.process_options : Array.isArray(data.processOptions) ? data.processOptions : [])
          .map((item) => ({
            label: formatText(item.label || item.name || item.text || item.value, ''),
            value: formatText(item.value || item.key || item.code || item.label, ''),
          }))
          .filter((item) => item.value)
        outsourceBatchProcessOptions.value = outsourceBatchScope.value === 'operation'
          ? (serverOptions.length ? serverOptions : collectBatchProcessOptions(tree))
          : []
        if (!outsourceBatchProcessOptions.value.some((item) => item.value === outsourceBatchProcessType.value)) outsourceBatchProcessType.value = ''
        outsourceBatchCollapsedKeys.value = []
        const validKeys = new Set(collectBatchLeafKeys(tree))
        outsourceBatchCheckedKeys.value = outsourceBatchCheckedKeys.value.filter((key) => validKeys.has(key))
      } catch (error) {
        outsourceBatchTree.value = []
        outsourceBatchNo.value = ''
        outsourceBatchError.value = error?.message || '加载批量委外候选失败'
      } finally {
        outsourceBatchLoading.value = false
      }
    }

    async function openOutsourceBatch() {
      outsourceBatchScope.value = 'operation'
      outsourceBatchNo.value = ''
      outsourceBatchTree.value = []
      outsourceBatchCheckedKeys.value = []
      outsourceBatchCollapsedKeys.value = []
      outsourceBatchError.value = ''
      outsourceBatchRemark.value = ''
      outsourceBatchDueDate.value = ''
      outsourceBatchDueHour.value = ''
      outsourceBatchProcessType.value = ''
      outsourceBatchProcessOptions.value = []
      outsourceBatchPopupRef.value?.open()
      await loadOutsourceBatchCandidates()
    }

    function cancelOutsourceBatch() {
      if (outsourceBatchSaving.value) return
      outsourceBatchPopupRef.value?.close()
      outsourceBatchTree.value = []
      outsourceBatchCheckedKeys.value = []
      outsourceBatchError.value = ''
    }

    async function changeOutsourceBatchScope(scope) {
      if (outsourceBatchScope.value === scope || outsourceBatchLoading.value || outsourceBatchSaving.value) return
      outsourceBatchScope.value = scope
      outsourceBatchProcessType.value = ''
      outsourceBatchProcessOptions.value = []
      await loadOutsourceBatchCandidates()
    }

    function changeOutsourceBatchDueDate(event) {
      outsourceBatchDueDate.value = normalizeDateText(event?.detail?.value)
      if (!outsourceBatchDueHourOptions.value.some((item) => item.startsWith(`${outsourceBatchDueHour.value}:`))) outsourceBatchDueHour.value = ''
    }

    function changeOutsourceBatchDueHour(event) {
      const option = outsourceBatchDueHourOptions.value[Number(event?.detail?.value || 0)] || ''
      outsourceBatchDueHour.value = option.slice(0, 2)
    }

    async function changeOutsourceBatchProcessType(event) {
      const index = Number(event?.detail?.value || 0)
      outsourceBatchProcessType.value = index > 0 ? outsourceBatchProcessOptions.value[index - 1]?.value || '' : ''
      await loadOutsourceBatchCandidates()
    }

    function toggleOutsourceBatchNode(key) {
      outsourceBatchCollapsedKeys.value = outsourceBatchCollapsedKeys.value.includes(key)
        ? outsourceBatchCollapsedKeys.value.filter((item) => item !== key)
        : [...outsourceBatchCollapsedKeys.value, key]
    }

    function toggleOutsourceBatchCheck(row = {}) {
      if (!row.selectable || !row.key) return
      outsourceBatchCheckedKeys.value = outsourceBatchCheckedKeys.value.includes(row.key)
        ? outsourceBatchCheckedKeys.value.filter((key) => key !== row.key)
        : [...outsourceBatchCheckedKeys.value, row.key]
    }

    function toggleAllOutsourceBatchLeaves() {
      outsourceBatchCheckedKeys.value = outsourceBatchAllSelected.value ? [] : [...outsourceBatchLeafKeys.value]
    }

    function clearOutsourceBatchSelection() {
      outsourceBatchCheckedKeys.value = []
    }

    async function confirmOutsourceBatch() {
      if (!outsourceBatchCheckedKeys.value.length) return toast.showToast('请至少选择一个委外节点')
      if (!outsourceBatchDueDate.value) return toast.showToast('请选择委外交期日期')
      if (!outsourceBatchDueHour.value) return toast.showToast('请选择委外交期小时')
      const selectedDue = new Date(`${outsourceBatchDueDate.value}T${outsourceBatchDueHour.value}:00:00`)
      if (Number.isNaN(selectedDue.getTime()) || selectedDue.getTime() < Date.now() - 60 * 60 * 1000) return toast.showToast('委外交期不能早于当前小时')
      if (outsourceBatchSaving.value) return
      outsourceBatchSaving.value = true
      outsourceBatchError.value = ''
      try {
        const payload = {
          outsource_scope: outsourceBatchScope.value,
          selected_keys: [...outsourceBatchCheckedKeys.value],
          due_date: `${outsourceBatchDueDate.value} ${outsourceBatchDueHour.value}:00:00`,
        }
        const remark = formatText(outsourceBatchRemark.value, '').trim()
        if (remark) payload.remark = remark
        const res = await schedulingWorkbenchApi.createOutsourceBatch(payload)
        if (res.code !== API_CODE_SUCCESS) throw new Error(res.msg || '创建批量委外失败')
        const data = res.data || {}
        if (data.success === false || data.error) throw new Error(data.error || data.message || '创建批量委外失败')
        toast.showSuccessToast(data.message || `批次委外创建成功${data.batch_no ? `：${data.batch_no}` : ''}`)
        outsourceBatchPopupRef.value?.close()
        outsourceBatchCheckedKeys.value = []
        outsourceBatchRemark.value = ''
        outsourceBatchDueDate.value = ''
        outsourceBatchDueHour.value = ''
        await refreshCurrentList()
      } catch (error) {
        outsourceBatchError.value = error?.message || '创建批量委外失败'
        toast.showErrorToast(outsourceBatchError.value)
      } finally {
        outsourceBatchSaving.value = false
      }
    }

    async function confirmOutsource() {
      const row = outsourcePendingRow.value
      if (!row?.reference) return toast.showToast('未找到工单号，无法执行委外')
      if (!outsourceDueDate.value) return toast.showToast('请选择委外交期')
      if (outsourceSaving.value) return
      const selectedScope = isPartOutsourceScopeDisabled.value ? 'operation' : outsourceScope.value
      const requestScope = selectedScope === 'part' ? 'part' : 'operation_process'
      const payload = buildOutsourcePayload(row, {
        outsource_scope: requestScope,
        due_date: outsourceDueDate.value,
      })
      outsourceSaving.value = true
      actionLoading.value = { ...actionLoading.value, [row.reference]: 'outsource' }
      try {
        const res = await schedulingWorkbenchApi.outsourceOperation(payload)
        if (res.code !== API_CODE_SUCCESS) {
          toast.showErrorToast(res.msg || '委外失败')
          return
        }
        const data = res.data || {}
        if (data.success === false || data.error) {
          toast.showErrorToast(data.error || data.message || '委外失败')
          return
        }
        const deferred = Boolean(data.deferred || data.pending_trigger)
        const successText = data.message || (deferred ? '手动委外已登记，等待前置工序完成后自动触发' : selectedScope === 'part' ? '零件委外同步成功' : '委外同步成功')
        toast.showSuccessToast(successText)
        applyOrderActionResult(row, 'outsource', data)
        cancelOutsource(true)
        await refreshCurrentList()
      } finally {
        outsourceSaving.value = false
        actionLoading.value = { ...actionLoading.value, [row.reference]: '' }
      }
    }

    async function handleAction(record, action) {
      const reference = getOrderActionReference(record)
      if (isOrderRowActionBusy(record)) return
      if (action === 'start') {
        const tip = startActionTip(record)
        if (tip) {
          toast.showToast(tip)
          return
        }
      }
      if (!reference || !canOrderAction(record, action)) return
      if (action === 'outsource') {
        openOutsource(record)
        return
      }
      if (action === 'sendNc') {
        openNcDialog(record)
        return
      }
      actionLoading.value = { ...actionLoading.value, [reference]: action }
      try {
        const res = await schedulingWorkbenchApi.orderAction({ reference, action })
        if (res.code !== API_CODE_SUCCESS) {
          toast.showErrorToast(res.msg || '工单操作失败')
          return
        }
        toast.showSuccessToast(res.data?.message || `${ACTION_LABELS[action]}成功`)
        applyOrderActionResult(record, action, res.data || {})
        await refreshCurrentList()
      } finally {
        actionLoading.value = { ...actionLoading.value, [reference]: '' }
      }
    }

    function start() {
      if (initialized) return
      if (!authGuard()) return
      initialized = true
      reload()
    }

    watch(orderMoldGroups, (groups) => {
      if (!groups.length) {
        expandedMoldGroupKeys.value = []
        moldOrderPages.value = {}
        return
      }
      const availableKeys = new Set(groups.map((group) => group.key))
      const retainedKeys = expandedMoldGroupKeys.value.filter((key) => availableKeys.has(key))
      const nextMoldOrderPages = {}
      groups.forEach((group) => {
        const page = Math.max(1, Number(moldOrderPages.value[group.key]) || 1)
        nextMoldOrderPages[group.key] = Math.min(page, moldOrderPageCount(group))
      })
      moldOrderPages.value = nextMoldOrderPages
      if (retainedKeys.length || !shouldAutoExpandMoldGroups.value) {
        expandedMoldGroupKeys.value = retainedKeys
      } else {
        expandedMoldGroupKeys.value = [groups[0].key]
      }
      shouldAutoExpandMoldGroups.value = false
    }, { immediate: true })

    onMounted(start)

    onShow(() => {
      planningActive.value = true
      if (initialized) refreshCurrentList()
      else start()
    })

    onHide(() => { planningActive.value = false })
    onUnload(() => { planningActive.value = false })

    onPullDownRefresh(async () => {
      reload()
      setTimeout(() => uni.stopPullDownRefresh(), 300)
    })

    return {
      alternateScanRef,
      planningActive,
      planningBusy,
      handlePlanningChanged,
      outsourceDelayText,
      pagingRef,
      moldOrderPageJumpPopupRef,
      detailPopupRef,
      ncPopupRef,
      moldDuePopupRef,
      outsourcePopupRef,
      outsourceBatchPopupRef,
      orderList,
      orderMoldGroups,
      totalCount,
      totalMoldCount,
      currentPage,
      totalPageCount,
      moldOrderPageSize,
      moldOrderPageJumpTarget,
      moldOrderPageJumpPage,
      moldOrderPageJumpPageCount,
      timeRange,
      rangeOptions,
      orderFilter,
      outsourceOnlyMoldCode,
      outsourceProgressRevision,
      orderTabs,
      orderSearchText,
      orderMoldBusinessType,
      moldBusinessOptions,
      showAllProcess,
      listLoading,
      pageLoading,
      visibleProcessCards,
      pageSize,
      detailRecord,
      detailRows,
      moldDueEditor,
      moldDueSaving,
      outsourceSaving,
      outsourceScope,
      outsourceDueDate,
      outsourceDetailRows,
      canShowPartOutsourceScope,
      isPartOutsourceScopeDisabled,
      outsourceModalAlertMessage,
      outsourceBatchScope,
      outsourceBatchNo,
      outsourceBatchCheckedKeys,
      outsourceBatchCollapsedKeys,
      outsourceBatchLoading,
      outsourceBatchSaving,
      outsourceBatchError,
      outsourceBatchRemark,
      outsourceBatchDueDate,
      outsourceBatchDueHour,
      outsourceBatchDueHourOptions,
      outsourceBatchDueHourIndex,
      outsourceBatchProcessOptions,
      outsourceBatchProcessLabels,
      outsourceBatchProcessIndex,
      outsourceBatchProcessLabel,
      outsourceBatchLeafKeys,
      outsourceBatchAllSelected,
      outsourceBatchVisibleRows,
      outsourceBatchStats,
      queryList,
      todayDateText,
      changeOutsourceDueDate,
      cancelOutsource,
      confirmOutsource,
      openOutsourceBatch,
      cancelOutsourceBatch,
      changeOutsourceBatchScope,
      changeOutsourceBatchDueDate,
      changeOutsourceBatchDueHour,
      changeOutsourceBatchProcessType,
      toggleOutsourceBatchNode,
      toggleOutsourceBatchCheck,
      toggleAllOutsourceBatchLeaves,
      clearOutsourceBatchSelection,
      confirmOutsourceBatch,
      batchNodeTypeLabel,
      changeTimeRange,
      changeOrderFilter,
      searchDashboardOrders,
      clearOrderSearch,
      changeOrderMoldBusinessType,
      changeOrderPage,
      toggleProcessCards,
      toggleMoldGroup,
      isMoldGroupExpanded,
      visibleMoldOrderRows,
      moldOrderPageCount,
      moldOrderCurrentPage,
      changeMoldOrderPage,
      moldOrderListId,
      openMoldOrderPageJump,
      closeMoldOrderPageJump,
      setMoldOrderPageJump,
      confirmMoldOrderPageJump,
      openDetail,
      closeDetail,
      ncPendingRow,
      ncEntries,
      ncSelectedFileIds,
      ncLoading,
      ncSaving,
      closeNcDialog,
      changeNcSelection,
      confirmNcSend,
      openMoldDueEditor,
      openMoldOverdue,
      closeMoldDueEditor,
      changeMoldDueDate,
      confirmMoldDueEditor,
      handlePagingScroll,
      handleAction,
      isOrderActionDisabled,
      shouldDisableOrderAction,
      isOrderActionLoading,
      startActionTip,
      refreshCurrentList,
    }
  },
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f3f7fc;
}

.top-space {
  padding: 24rpx;
  padding-bottom: 8rpx;
}

.hero-card,
.toolbar-card,
.order-card,
.detail-sheet {
  border: 1rpx solid #d9e4f2;
  border-radius: 16rpx;
  background: #fff;
  box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, 0.04);
}

.hero-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
  padding: 26rpx;
}

.toolbar-card {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
  padding: 24rpx;
}

.toolbar-left {
  min-width: 0;
  flex: 1;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.outsource-chip {
  flex-shrink: 0;
  height: 44rpx;
  padding: 0 18rpx;
  border: 1rpx solid #2563eb;
  border-radius: 8rpx;
  background: #eff6ff;
  color: #2563eb;
  font-size: 24rpx;
  font-weight: 800;
  line-height: 42rpx;
}

.toolbar-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12rpx;
}

.hero-title,
.section-title,
.order-title,
.sheet-title {
  color: #0f172a;
  font-weight: 800;
}

.hero-title {
  font-size: 38rpx;
}

.hero-desc,
.section-sub,
.order-sub,
.info-label,
.metric-label,
.time-line {
  color: #64748b;
}

.hero-desc {
  margin-top: 12rpx;
  font-size: 26rpx;
  line-height: 1.55;
}

.hero-count {
  min-width: 112rpx;
  padding: 16rpx 12rpx;
  border-radius: 16rpx;
  background: #eef6ff;
  text-align: center;
}

.hero-count__num {
  display: block;
  color: #2563eb;
  font-size: 38rpx;
  font-weight: 900;
}

.hero-count__unit {
  color: #2563eb;
  font-size: 22rpx;
  font-weight: 700;
}

.range-tabs {
  display: flex;
  gap: 8rpx;
  padding: 8rpx;
  border-radius: 999rpx;
  background: #e2e8f0;
}

.range-tab {
  flex-shrink: 0;
  height: 56rpx;
  min-width: 82rpx;
  border-radius: 999rpx;
  color: #475569;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 56rpx;
  text-align: center;
}

.range-tab.active {
  background: #fff;
  color: #2563eb;
  box-shadow: 0 6rpx 16rpx rgba(37, 99, 235, 0.14);
}

.section-head,
.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 26rpx;
}

.section-title {
  font-size: 34rpx;
}

.section-sub {
  margin-top: 8rpx;
  font-size: 24rpx;
}

.order-report-tools {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 18rpx;
}

.order-search-box {
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
  height: 68rpx;
  padding: 0 20rpx;
  border: 1rpx solid #d8e3f2;
  border-radius: 999rpx;
  background: #fff;
}

.order-search-input {
  flex: 1;
  min-width: 0;
  height: 68rpx;
  padding: 0 12rpx;
  color: #0f172a;
  font-size: 24rpx;
}

.search-placeholder {
  color: #94a3b8;
}

.search-action {
  flex-shrink: 0;
  height: 68rpx;
  padding: 0 24rpx;
  border-radius: 999rpx;
  background: #2563eb;
  color: #fff;
  font-size: 24rpx;
  font-weight: 800;
  line-height: 68rpx;
}

.mold-business-tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 14rpx;
  padding: 8rpx;
  border-radius: 18rpx;
  background: #e8eef7;
}

.mold-business-tab {
  height: 58rpx;
  border-radius: 14rpx;
  color: #334155;
  font-size: 24rpx;
  font-weight: 800;
  line-height: 58rpx;
  text-align: center;
}

.mold-business-tab.active {
  background: #fff;
  color: #2563eb;
  box-shadow: 0 6rpx 16rpx rgba(37, 99, 235, 0.12);
}

.mini-action {
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background: #eff6ff;
  color: #2563eb;
  font-size: 24rpx;
  font-weight: 700;
}

.process-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
  margin-top: 18rpx;
}

.process-card {
  min-width: 0;
  padding: 20rpx;
  border: 1rpx solid #dbe6f3;
  border-radius: 14rpx;
  background: #fff;
}

.process-top,
.process-stat,
.order-main,
.card-actions,
.sheet-head {
  display: flex;
  align-items: center;
}

.process-top,
.process-stat,
.sheet-head {
  justify-content: space-between;
}

.process-name {
  color: #0f172a;
  font-size: 25rpx;
  font-weight: 800;
}

.process-code {
  color: #94a3b8;
  font-size: 22rpx;
}

.process-num {
  margin-top: 18rpx;
  color: #0f172a;
  font-size: 42rpx;
  font-weight: 900;
}

.process-meta,
.process-stat {
  color: #64748b;
  font-size: 22rpx;
}

.process-stat {
  margin-top: 16rpx;
}

.progress-line {
  height: 8rpx;
  margin-top: 10rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: #e2e8f0;
}

.progress-fill {
  height: 100%;
  border-radius: 999rpx;
}

.expand-toggle {
  padding: 20rpx 0 4rpx;
  color: #334155;
  font-size: 24rpx;
  text-align: center;
}

.filter-scroll {
  margin-top: 18rpx;
  white-space: nowrap;
}

.filter-row {
  display: inline-flex;
  gap: 14rpx;
  min-width: 100%;
}

.filter-chip {
  flex-shrink: 0;
  height: 54rpx;
  padding: 0 24rpx;
  border: 1rpx solid #d6e3f3;
  border-radius: 999rpx;
  background: #fff;
  color: #334155;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 54rpx;
}

.filter-chip.active {
  border-color: #2563eb;
  background: #2563eb;
  color: #fff;
}

.order-card {
  margin: 16rpx 24rpx;
  padding: 22rpx;
}

.order-main {
  gap: 18rpx;
}

.order-icon {
  width: 58rpx;
  height: 58rpx;
  border-radius: 14rpx;
  background: #eef2ff;
  color: #4f46e5;
  font-size: 28rpx;
  font-weight: 900;
  line-height: 58rpx;
  text-align: center;
}

.order-title-wrap {
  min-width: 0;
  flex: 1;
}

.order-title {
  overflow: hidden;
  font-size: 30rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-sub {
  margin-top: 6rpx;
  overflow: hidden;
  font-size: 23rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-pill {
  flex-shrink: 0;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  font-weight: 800;
}

.status-pill.default {
  background: #f1f5f9;
  color: #475569;
}

.status-pill.primary {
  background: #dbeafe;
  color: #2563eb;
}

.status-pill.success {
  background: #dcfce7;
  color: #16a34a;
}

.status-pill.warning {
  background: #fff7ed;
  color: #ea580c;
}

.status-pill.danger {
  background: #fee2e2;
  color: #dc2626;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 20rpx;
}

.metric-cell {
  min-width: 0;
  padding: 16rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 12rpx;
  background: #f8fafc;
}

.metric-cell.active {
  border-color: #bfdbfe;
  background: #eff6ff;
}

.metric-value {
  overflow: hidden;
  color: #0f172a;
  font-size: 26rpx;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.metric-label {
  margin-top: 8rpx;
  font-size: 22rpx;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18rpx 24rpx;
  margin-top: 22rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid #e2e8f0;
}

.info-label {
  font-size: 22rpx;
  font-weight: 700;
}

.info-value {
  margin-top: 8rpx;
  overflow: hidden;
  color: #0f172a;
  font-size: 25rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.time-line {
  margin-top: 18rpx;
  padding: 14rpx;
  border-radius: 12rpx;
  background: #f8fafc;
  font-size: 22rpx;
  line-height: 1.6;
}

.card-actions {
  justify-content: flex-end;
  gap: 12rpx;
  margin-top: 18rpx;
}

.action-btn {
  height: 56rpx;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid #d6e3f3;
  border-radius: 999rpx;
  background: #fff;
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 800;
  line-height: 54rpx;
}

.action-btn.primary {
  border-color: #bfdbfe;
  background: #eff6ff;
  color: #2563eb;
}

.list-loading {
  display: flex;
  min-height: 260rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 12rpx;
  margin: 16rpx 24rpx;
  padding: 40rpx 0;
  border: 1rpx solid #d9e4f2;
  border-radius: 16rpx;
  background: #fff;
  color: #64748b;
  font-size: 24rpx;
  font-weight: 700;
  box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, 0.04);
}

.order-table-card {
  margin: 16rpx 24rpx;
  overflow: hidden;
  border: 1rpx solid #d9e4f2;
  border-radius: 16rpx;
  background: #fff;
  box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, 0.04);
}

.order-table-scroll {
  width: 100%;
}

.order-table {
  min-width: 3060rpx;
  background: #fff;
}

.table-row {
  display: flex;
  min-height: 76rpx;
  align-items: center;
  border-bottom: 1rpx solid #e5eaf2;
}

.table-row:last-child {
  border-bottom: 0;
}

.table-head-row {
  min-height: 78rpx;
  background: #f8fafc;
}

.table-cell {
  flex-shrink: 0;
  box-sizing: border-box;
  overflow: hidden;
  padding: 0 14rpx;
  color: #334155;
  font-size: 23rpx;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.table-head-row .table-cell {
  color: #0f172a;
  font-weight: 900;
}

.table-cell.no {
  width: 78rpx;
  text-align: center;
}

.table-cell.work-order {
  width: 190rpx;
}

.work-order-cell {
  display: flex;
  min-height: 76rpx;
  align-items: flex-start;
  justify-content: center;
  flex-direction: column;
  white-space: normal;
}

.work-order-cell text {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reference-meta {
  margin-top: 4rpx;
  color: #94a3b8;
  font-size: 19rpx;
}

.overdue-tag {
  margin-top: 4rpx;
  padding: 2rpx 8rpx;
  border: 1rpx solid #fecaca;
  border-radius: 6rpx;
  background: #fef2f2;
  color: #dc2626;
  font-size: 18rpx;
  line-height: 1.3;
}

.table-cell.project {
  width: 140rpx;
}

.table-cell.mold {
  width: 150rpx;
}

.table-cell.part {
  width: 180rpx;
}

.table-cell.process {
  width: 130rpx;
}

.table-cell.face {
  width: 140rpx;
}

.table-cell.device {
  width: 130rpx;
}

.table-cell.worker {
  width: 180rpx;
}

.table-cell.time {
  width: 190rpx;
}

.table-cell.unit {
  width: 80rpx;
  text-align: center;
}

.table-cell.outsourced {
  width: 110rpx;
  text-align: center;
}

.table-cell.status {
  width: 130rpx;
}

.table-cell.qty {
  width: 110rpx;
  text-align: center;
}

.table-cell.action {
  width: 520rpx;
}

.link-text {
  color: #2563eb;
  font-weight: 900;
}

.action-buttons {
  display: flex;
  align-items: center;
  gap: 8rpx;
  flex-wrap: nowrap;
}

.table-action-btn {
  height: 44rpx;
  min-height: 44rpx;
  margin: 0;
  padding: 0 12rpx;
  border: 1rpx solid #dbeafe;
  border-radius: 8rpx;
  background: #fff;
  color: #2563eb;
  font-size: 21rpx;
  line-height: 42rpx;
  font-weight: 900;
  box-sizing: border-box;
  white-space: nowrap;
}

.table-action-btn::after {
  border: 0;
}

.table-action-btn.primary {
  border-color: #bfdbfe;
  background: #eff6ff;
}

.table-action-btn.info {
  color: #475569;
  border-color: #e2e8f0;
  background: #f8fafc;
}

.table-action-btn.danger {
  color: #dc2626;
  border-color: #fecaca;
  background: #fff7f7;
}

.table-action-btn[disabled] {
  color: #94a3b8;
  border-color: #e2e8f0;
  background: #f1f5f9;
  opacity: 0.72;
}

.table-action-btn.disabled-with-tip {
  color: #94a3b8;
  border-color: #e2e8f0;
  background: #f1f5f9;
  opacity: 0.72;
}

.loading-dot {
  width: 36rpx;
  height: 36rpx;
  border: 5rpx solid rgba(37, 99, 235, 0.16);
  border-top-color: #2563eb;
  border-radius: 50%;
  animation: loading-spin 0.8s linear infinite;
}

.mold-report-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  margin: 16rpx 24rpx;
}

.mold-pagination {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin: 18rpx 24rpx 0;
  padding: 14rpx;
  border: 1rpx solid #d9e4f2;
  border-radius: 14rpx;
  background: #fff;
}

.mold-pagination-btn {
  display: flex;
  min-width: 0;
  height: 64rpx;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  margin: 0;
  padding: 0 10rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 10rpx;
  background: #eff6ff;
  color: #2563eb;
  font-size: 23rpx;
  font-weight: 800;
  line-height: 62rpx;
  white-space: nowrap;
}

.mold-pagination-btn::after {
  border: 0;
}

.mold-pagination-btn[disabled] {
  border-color: #e2e8f0;
  background: #f8fafc;
  color: #94a3b8;
  opacity: 1;
}

.mold-pagination-info {
  display: flex;
  min-width: 154rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  text-align: center;
}

.mold-pagination-page {
  color: #0f172a;
  font-size: 23rpx;
  font-weight: 900;
  white-space: nowrap;
}

.mold-pagination-total,
.page-loading-tip {
  color: #64748b;
  font-size: 21rpx;
}

.mold-pagination-total {
  margin-top: 6rpx;
}

.page-loading-tip {
  margin: 10rpx 24rpx 0;
  text-align: center;
}

.mold-report-card {
  overflow: hidden;
  border: 1rpx solid #d9e4f2;
  border-radius: 16rpx;
  background: #fff;
  box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, 0.04);
}

.mold-report-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14rpx;
  padding: 20rpx 22rpx;
  border-bottom: 1rpx solid #e5eaf2;
  background: #f8fafc;
}

.mold-report-identity {
  min-width: 0;
  flex: 1;
}

.mold-report-title {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8rpx;
  color: #0f172a;
  font-size: 26rpx;
  font-weight: 900;
}

.mold-report-title text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mold-project-tag {
  display: inline-flex;
  max-width: 100%;
  margin-top: 10rpx;
  padding: 4rpx 12rpx;
  border: 1rpx solid #93c5fd;
  border-radius: 8rpx;
  background: #eff6ff;
  color: #2563eb;
  font-size: 21rpx;
  font-weight: 800;
}

.mold-report-summary {
  display: flex;
  flex-shrink: 0;
  align-items: flex-end;
  flex-direction: column;
  gap: 5rpx;
  color: #64748b;
  font-size: 21rpx;
}

.mold-due-action {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 4rpx;
  color: #64748b;
  white-space: nowrap;
}

.mold-due-action-link {
  padding: 4rpx 10rpx;
  border: 1rpx solid #93c5fd;
  border-radius: 8rpx;
  background: #eff6ff;
  color: #2563eb;
  font-weight: 900;
}

.mold-order-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding: 16rpx;
}

.mold-order-pagination {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding-top: 4rpx;
}

.mold-order-pagination-btn {
  display: flex;
  min-width: 0;
  height: 52rpx;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  margin: 0;
  padding: 0 8rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 8rpx;
  background: #eff6ff;
  color: #2563eb;
  font-size: 21rpx;
  font-weight: 800;
  line-height: 50rpx;
  white-space: nowrap;
}

.mold-order-pagination-btn::after {
  border: 0;
}

.mold-order-pagination-btn[disabled] {
  border-color: #e2e8f0;
  background: #f8fafc;
  color: #94a3b8;
  opacity: 1;
}

.mold-order-pagination-info {
  display: flex;
  min-width: 166rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  color: #475569;
  font-size: 20rpx;
  line-height: 1.45;
  text-align: center;
}

.mold-order-pagination-info {
  cursor: pointer;
}

.mold-order-page-label {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2rpx;
}

.mold-order-page-jump-dialog {
  width: calc(100vw - 88rpx);
  max-width: 560rpx;
  border-radius: 18rpx;
  background: #fff;
  box-shadow: 0 28rpx 80rpx rgba(15, 23, 42, 0.24);
  overflow: hidden;
}

.mold-order-page-jump-head {
  min-height: 88rpx;
  padding: 20rpx 18rpx 18rpx 24rpx;
  border-bottom: 1rpx solid #e2e8f0;
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  box-sizing: border-box;
}

.mold-order-page-jump-head > view {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 8rpx;
}

.mold-order-page-jump-head text:first-child {
  color: #0f172a;
  font-size: 30rpx;
  line-height: 1.2;
  font-weight: 900;
}

.mold-order-page-jump-head text:last-child {
  color: #64748b;
  font-size: 22rpx;
}

.mold-order-page-jump-head button {
  flex: 0 0 auto;
  width: 52rpx;
  height: 52rpx;
  min-height: 52rpx;
  margin: 0;
  padding: 0;
  border: 1rpx solid #dbe4ef;
  border-radius: 50%;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mold-order-page-jump-head button::after,
.mold-order-page-jump-shortcuts button::after,
.mold-order-page-jump-foot button::after {
  border: 0;
}

.mold-order-page-jump-body {
  padding: 24rpx;
  display: grid;
  gap: 18rpx;
}

.mold-order-page-jump-shortcuts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}

.mold-order-page-jump-shortcuts button {
  height: 56rpx;
  min-height: 56rpx;
  margin: 0;
  padding: 0;
  border: 1rpx solid #bfdbfe;
  border-radius: 8rpx;
  background: #eff6ff;
  color: #2563eb;
  font-size: 23rpx;
  font-weight: 800;
  line-height: 54rpx;
}

.mold-order-page-jump-input-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  color: #475569;
  font-size: 24rpx;
  white-space: nowrap;
}

.mold-order-page-jump-input-row input {
  width: 108rpx;
  height: 58rpx;
  padding: 0 12rpx;
  border: 1rpx solid #93c5fd;
  border-radius: 8rpx;
  background: #fff;
  color: #0f172a;
  font-size: 26rpx;
  font-weight: 800;
  line-height: 58rpx;
  text-align: center;
}

.mold-order-page-jump-foot {
  padding: 16rpx 24rpx 22rpx;
  border-top: 1rpx solid #e2e8f0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}

.mold-order-page-jump-foot button {
  height: 60rpx;
  min-height: 60rpx;
  margin: 0;
  padding: 0;
  border: 1rpx solid #dbe4ef;
  border-radius: 8rpx;
  background: #fff;
  color: #475569;
  font-size: 24rpx;
  font-weight: 800;
  line-height: 58rpx;
}

.mold-order-page-jump-foot button.primary {
  border-color: #2563eb;
  background: #2563eb;
  color: #fff;
}

.mold-order-item {
  padding: 18rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 14rpx;
  background: #fff;
}

.mold-order-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 14rpx;
}

.mold-order-index {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 34rpx;
  height: 34rpx;
  border-radius: 10rpx;
  background: #eff6ff;
  color: #2563eb;
  font-size: 22rpx;
  font-weight: 900;
}

.mold-order-title-wrap {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 4rpx;
}

.mold-order-title-line {
  display: flex;
  align-items: center;
  gap: 8rpx;
  min-width: 0;
  flex-wrap: nowrap;
}

.mold-order-title-line .link-text {
  min-width: 0;
  overflow: hidden;
  flex: 1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mold-order-side {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.mold-order-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}

.mold-order-field {
  min-width: 0;
  padding: 12rpx 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 12rpx;
  background: #f8fbff;
  display: grid;
  gap: 6rpx;
}

.mold-order-field text:first-child {
  color: #64748b;
  font-size: 20rpx;
  line-height: 1.2;
}

.mold-order-field text:last-child {
  min-width: 0;
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 900;
  line-height: 1.25;
  word-break: break-all;
}

.mold-order-actions {
  display: flex;
  gap: 10rpx;
  flex-wrap: wrap;
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 1rpx solid #edf2f7;
}

.mold-order-actions .table-action-btn {
  height: 46rpx;
  min-height: 46rpx;
  padding: 0 14rpx;
  border-radius: 10rpx;
  line-height: 44rpx;
}

@keyframes loading-spin {
  to {
    transform: rotate(360deg);
  }
}

.detail-sheet {
  max-height: 72vh;
  padding: 26rpx;
  border-radius: 28rpx 28rpx 0 0;
}

.sheet-title {
  font-size: 34rpx;
}

.detail-body {
  margin-top: 20rpx;
  height: 58vh;
  padding-bottom: env(safe-area-inset-bottom);
  box-sizing: border-box;
}

.planning-notice {
  margin-top: 12rpx;
  padding: 12rpx 16rpx;
  border-radius: 10rpx;
  color: #92400e;
  background: #fffbeb;
  font-size: 23rpx;
  line-height: 1.5;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  gap: 20rpx;
  padding: 18rpx 0;
  border-bottom: 1rpx solid #edf2f7;
}

.detail-label {
  flex-shrink: 0;
  color: #64748b;
  font-size: 25rpx;
}

.detail-value {
  min-width: 0;
  color: #0f172a;
  font-size: 25rpx;
  text-align: right;
  word-break: break-all;
}

.nc-dialog { width: calc(100vw - 56rpx); max-width: 720rpx; border-radius: 18rpx; background: #fff; overflow: hidden; }
.nc-dialog-head, .nc-dialog-foot { display: flex; align-items: center; justify-content: space-between; gap: 14rpx; padding: 20rpx 24rpx; border-bottom: 1rpx solid #e2e8f0; }
.nc-dialog-head > view, .nc-entry-copy { min-width: 0; display: grid; gap: 6rpx; }
.nc-dialog-head text:first-child { color: #0f172a; font-size: 30rpx; font-weight: 900; }
.nc-dialog-head text:last-child, .nc-entry-copy text:last-child, .nc-dialog-state { color: #64748b; font-size: 22rpx; }
.nc-dialog-head button { width: 52rpx; height: 52rpx; min-height: 52rpx; margin: 0; padding: 0; border: 1rpx solid #dbe4ef; border-radius: 50%; background: #f8fafc; }
.nc-dialog-head button::after, .nc-dialog-foot button::after { border: 0; }
.nc-dialog-body { max-height: 58vh; padding: 16rpx 24rpx; overflow-y: auto; }
.nc-dialog-state { padding: 42rpx 0; text-align: center; }
.nc-entry-list { display: grid; gap: 8rpx; }
.nc-entry-row { display: flex; align-items: center; gap: 12rpx; padding: 14rpx 0; border-bottom: 1rpx solid #edf2f7; }
.nc-entry-copy text:first-child { overflow: hidden; color: #0f172a; font-size: 24rpx; text-overflow: ellipsis; white-space: nowrap; }
.nc-dialog-foot { justify-content: flex-end; border-top: 1rpx solid #e2e8f0; border-bottom: 0; }
.nc-dialog-foot button { min-width: 150rpx; height: 64rpx; margin: 0; padding: 0 22rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; color: #475569; font-size: 24rpx; line-height: 62rpx; }
.nc-dialog-foot button.primary { border-color: #2563eb; background: #2563eb; color: #fff; }

.outsource-dialog {
  width: calc(100vw - 56rpx);
  max-width: 720rpx;
  border-radius: 18rpx;
  background: #fff;
  box-shadow: 0 28rpx 80rpx rgba(15, 23, 42, 0.24);
  overflow: hidden;
}

.mold-due-dialog {
  width: calc(100vw - 56rpx);
  max-width: 720rpx;
  border-radius: 18rpx;
  background: #fff;
  box-shadow: 0 28rpx 80rpx rgba(15, 23, 42, 0.24);
  overflow: hidden;
}

.mold-due-head {
  min-height: 88rpx;
  padding: 20rpx 18rpx 18rpx 24rpx;
  border-bottom: 1rpx solid #e2e8f0;
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  box-sizing: border-box;
}

.mold-due-head > view {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 8rpx;
}

.mold-due-head text:first-child {
  color: #64748b;
  font-size: 22rpx;
}

.mold-due-head text:last-child {
  color: #0f172a;
  font-size: 30rpx;
  line-height: 1.2;
  font-weight: 900;
}

.mold-due-head button {
  flex: 0 0 auto;
  width: 52rpx;
  height: 52rpx;
  min-height: 52rpx;
  margin: 0;
  padding: 0;
  border: 1rpx solid #dbe4ef;
  border-radius: 50%;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mold-due-head button::after {
  border: 0;
}

.mold-due-body {
  padding: 20rpx 24rpx 22rpx;
  display: grid;
  gap: 18rpx;
}

.mold-due-mold {
  color: #64748b;
  font-size: 24rpx;
  font-weight: 800;
}

.mold-due-mold text {
  color: #0f172a;
  font-weight: 900;
}

.mold-due-warning {
  padding: 16rpx;
  border: 1rpx solid #fcd34d;
  border-radius: 10rpx;
  background: #fffbeb;
  color: #92400e;
  font-size: 21rpx;
  line-height: 1.5;
}

.outsource-head {
  min-height: 88rpx;
  padding: 20rpx 18rpx 18rpx 24rpx;
  border-bottom: 1rpx solid #e2e8f0;
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  box-sizing: border-box;
}

.outsource-head > view {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 8rpx;
}

.outsource-head text:first-child {
  color: #0f172a;
  font-size: 30rpx;
  line-height: 1.2;
  font-weight: 900;
}

.outsource-head text:last-child {
  color: #92400e;
  font-size: 22rpx;
  line-height: 1.45;
}

.outsource-head button {
  flex: 0 0 auto;
  width: 52rpx;
  height: 52rpx;
  min-height: 52rpx;
  margin: 0;
  padding: 0;
  border: 1rpx solid #dbe4ef;
  border-radius: 50%;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
}

.outsource-head button::after,
.outsource-scope-tabs button::after,
.outsource-foot button::after {
  border: 0;
}

.outsource-body {
  padding: 20rpx 24rpx 22rpx;
  display: grid;
  gap: 18rpx;
}

.outsource-info-grid {
  border: 1rpx solid #e2e8f0;
  border-radius: 12rpx;
  background: #f8fafc;
  overflow: hidden;
}

.outsource-info-grid > view {
  min-height: 58rpx;
  padding: 12rpx 14rpx;
  border-bottom: 1rpx solid #e2e8f0;
  display: grid;
  grid-template-columns: 130rpx minmax(0, 1fr);
  gap: 12rpx;
  align-items: center;
  box-sizing: border-box;
}

.outsource-info-grid > view:last-child {
  border-bottom: 0;
}

.outsource-info-grid text:first-child,
.outsource-field > text {
  color: #64748b;
  font-size: 22rpx;
  font-weight: 800;
}

.outsource-info-grid text:last-child {
  min-width: 0;
  color: #0f172a;
  font-size: 23rpx;
  font-weight: 800;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.outsource-field {
  display: grid;
  gap: 10rpx;
}

.outsource-field.required > text::after {
  content: ' *';
  color: #ef4444;
}

.outsource-scope-tabs {
  height: 58rpx;
  padding: 4rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #f8fafc;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4rpx;
  box-sizing: border-box;
}

.outsource-scope-tabs button {
  height: 48rpx;
  min-height: 48rpx;
  margin: 0;
  padding: 0 12rpx;
  border: 0;
  border-radius: 8rpx;
  background: transparent;
  color: #334155;
  font-size: 22rpx;
  line-height: 48rpx;
  font-weight: 900;
}

.outsource-scope-tabs button.active {
  background: #2563eb;
  color: #fff;
}

.outsource-scope-tabs button[disabled] {
  color: #94a3b8;
}

.outsource-date-input {
  height: 60rpx;
  padding: 0 16rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #fff;
  display: flex;
  align-items: center;
  gap: 10rpx;
  box-sizing: border-box;
}

.outsource-date-input text {
  min-width: 0;
  color: #0f172a;
  font-size: 23rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.outsource-date-input.placeholder text {
  color: #94a3b8;
}

.outsource-checkbox {
  display: flex;
  align-items: center;
  gap: 10rpx;
  color: #94a3b8;
  font-size: 22rpx;
}

.outsource-foot {
  padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid #e2e8f0;
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 12rpx;
}

.outsource-foot button {
  height: 60rpx;
  min-height: 60rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #f8fafc;
  color: #0f172a;
  font-size: 23rpx;
  line-height: 60rpx;
  font-weight: 900;
}

.outsource-foot button.primary {
  border-color: #2563eb;
  background: #2563eb;
  color: #fff;
}

.outsource-foot button[disabled] {
  opacity: 0.55;
}

.outsource-batch-dialog {
  width: calc(100vw - 40rpx);
  height: calc(100vh - 180rpx);
  max-height: 86vh;
  border-radius: 18rpx;
  background: #fff;
  box-shadow: 0 28rpx 80rpx rgba(15, 23, 42, 0.24);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.outsource-batch-head {
  flex: 0 0 auto;
  min-height: 86rpx;
  padding: 18rpx 18rpx 16rpx 24rpx;
  border-bottom: 1rpx solid #e2e8f0;
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  box-sizing: border-box;
}

.outsource-batch-head > view {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 5rpx;
}

.outsource-batch-head text:first-child {
  color: #0f172a;
  font-size: 30rpx;
  font-weight: 900;
  line-height: 1.2;
}

.outsource-batch-head text:last-child {
  color: #64748b;
  font-size: 21rpx;
  line-height: 1.35;
}

.outsource-batch-head button {
  flex: 0 0 auto;
  width: 52rpx;
  height: 52rpx;
  min-height: 52rpx;
  margin: 0;
  padding: 0;
  border: 1rpx solid #dbe4ef;
  border-radius: 50%;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
}

.outsource-batch-head button::after,
.outsource-batch-tree-head button::after,
.outsource-batch-expand::after,
.outsource-batch-check::after {
  border: 0;
}

.outsource-batch-toolbar {
  flex: 0 0 auto;
  padding: 14rpx 18rpx;
  border-bottom: 1rpx solid #e2e8f0;
  background: #f8fafc;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12rpx;
  box-sizing: border-box;
}

.outsource-batch-field {
  min-width: 0;
  display: grid;
  gap: 8rpx;
}

.outsource-batch-field > text {
  color: #334155;
  font-size: 21rpx;
  font-weight: 900;
}

.outsource-batch-field.required > text::after {
  content: ' *';
  color: #ef4444;
}

.outsource-batch-readonly {
  height: 60rpx;
  padding: 0 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #fff;
  color: #0f172a;
  font-size: 22rpx;
  line-height: 58rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  box-sizing: border-box;
}

.outsource-batch-error {
  flex: 0 0 auto;
  margin: 10rpx 18rpx 0;
  padding: 10rpx 12rpx;
  border: 1rpx solid #fecaca;
  border-radius: 10rpx;
  background: #fef2f2;
  color: #dc2626;
  font-size: 21rpx;
  line-height: 1.35;
  font-weight: 800;
}

.outsource-batch-tree-panel {
  flex: 1 1 auto;
  min-height: 0;
  margin: 12rpx 18rpx 0;
  border: 1rpx solid #dbe4ef;
  border-radius: 12rpx;
  background: #fff;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.outsource-batch-tree-head {
  flex: 0 0 auto;
  height: 60rpx;
  padding: 0 12rpx;
  border-bottom: 1rpx solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
  box-sizing: border-box;
}

.outsource-batch-tree-head > text {
  min-width: 0;
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 900;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.outsource-batch-tree-head > view {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.outsource-batch-tree-head button {
  height: 40rpx;
  min-height: 40rpx;
  margin: 0;
  padding: 0 10rpx;
  border: 1rpx solid #bfdbfe;
  border-radius: 8rpx;
  background: #fff;
  color: #2563eb;
  font-size: 20rpx;
  line-height: 38rpx;
  font-weight: 900;
}

.outsource-batch-tree-scroll {
  flex: 1;
  min-height: 0;
  height: 100%;
  padding: 10rpx;
  box-sizing: border-box;
}

.outsource-batch-empty {
  min-height: 320rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #94a3b8;
  font-size: 23rpx;
}

.outsource-batch-node {
  min-height: 66rpx;
  margin-bottom: 8rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 10rpx;
  background: #fff;
  display: grid;
  grid-template-columns: 38rpx 38rpx minmax(0, 1fr);
  align-items: center;
  gap: 8rpx;
  box-sizing: border-box;
}

.outsource-batch-node.active {
  border-color: #2563eb;
  background: #eff6ff;
}

.outsource-batch-node.readonly {
  background: #fbfdff;
}

.outsource-batch-expand,
.outsource-batch-check {
  width: 36rpx;
  height: 36rpx;
  min-height: 36rpx;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 8rpx;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
}

.outsource-batch-expand.ghost,
.outsource-batch-check.ghost {
  opacity: 0;
  pointer-events: none;
}

.outsource-batch-check {
  border: 1rpx solid #94a3b8;
  background: #fff;
}

.outsource-batch-node.active .outsource-batch-check {
  border-color: #2563eb;
  background: #2563eb;
}

.outsource-batch-copy {
  min-width: 0;
  padding: 10rpx 10rpx 10rpx 0;
  display: grid;
  gap: 5rpx;
}

.outsource-batch-copy > view {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.outsource-batch-copy > view:first-child text:last-child {
  min-width: 0;
  color: #0f172a;
  font-size: 23rpx;
  font-weight: 900;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.outsource-batch-copy > view:last-child text {
  min-width: 0;
  max-width: 260rpx;
  padding: 2rpx 7rpx;
  border-radius: 6rpx;
  background: #f1f5f9;
  color: #64748b;
  font-size: 19rpx;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.outsource-batch-tag {
  flex: 0 0 auto;
  height: 34rpx;
  padding: 0 9rpx;
  border-radius: 999rpx;
  background: #eaf2ff;
  color: #2563eb;
  font-size: 19rpx;
  line-height: 34rpx;
  font-weight: 900;
}

.outsource-batch-submit-panel {
  flex: 0 0 auto;
  padding: 12rpx 18rpx;
  border-top: 1rpx solid #e2e8f0;
  background: #f8fafc;
  display: grid;
  grid-template-columns: 1fr;
  gap: 10rpx;
  box-sizing: border-box;
}

.outsource-batch-submit-panel > view {
  display: flex;
  align-items: center;
  gap: 8rpx;
  flex-wrap: wrap;
}

.outsource-batch-submit-panel > view text {
  padding: 3rpx 8rpx;
  border-radius: 999rpx;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 20rpx;
  font-weight: 800;
}

.outsource-batch-submit-panel input {
  width: 100%;
  height: 54rpx;
  padding: 0 14rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #fff;
  color: #0f172a;
  font-size: 22rpx;
  box-sizing: border-box;
}

.list-bottom-space {
  height: 40rpx;
}


.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
