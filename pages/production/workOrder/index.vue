<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="orderRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多工单了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">生产工单</text>
              <text class="page-subtitle">同步电脑端生产管理生产工单，查看工序、进度、排产和质量状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ workOrderTotal }}</text>
              <text>单</text>
            </view>
          </view>

          <view class="board-grid">
            <view v-for="item in boardCards" :key="item.key" :class="`board-card ${item.tone}`">
              <text class="board-label">{{ item.label }}</text>
              <text class="board-value">{{ item.value }}</text>
              <text class="board-foot">{{ item.foot }}</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索工单/模号/零件"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>{{ filterButtonText }}</text>
            </button>
          </view>

          <view class="quick-row">
            <button
              v-for="item in statusOptions"
              :key="item.value"
              :class="queryForm.status === item.value ? 'quick-chip active' : 'quick-chip'"
              @click="selectStatus(item.value)"
            >
              {{ item.text }}
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">工单列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <view class="head-actions">
              <button class="workspace-btn" @click="openGenerateWorkspace">
                <uni-icons type="compose" size="16" color="#2563eb" />
                <text>生成工作台</text>
              </button>
              <button v-if="canAdd" class="add-btn" @click="openGenerateDialog">
                <uni-icons type="plusempty" size="17" color="#ffffff" />
                <text>生成工单</text>
              </button>
            </view>
          </view>
      </view>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="calendar" size="32" color="#94a3b8" />
        <text class="empty-title">暂无生产工单</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="order-list">
        <view v-for="(item, index) in orderRows" :key="rowKey(item, index)" class="order-card" @click="openDetail(item)">
          <view class="order-head">
            <view :class="statusBadgeClass(item.status)">
              <text>{{ statusShortText(item.status) }}</text>
            </view>
            <view class="order-main">
              <text class="order-title">{{ displayText(item.orderNo, '未生成工单号') }}</text>
              <text class="order-subtitle">{{ displayText(item.moldNo, '未关联模具') }} · {{ displayText(item.partName || item.partNo, '未关联零件') }}</text>
              <text class="order-subtitle">{{ displayText(item.projectNo, '未关联项目') }} / {{ displayText(item.partNo, '未关联零件编号') }} / 模具类型 {{ moldTypeText(item.moldType) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="order-tags">
            <text :class="abnormalTagClass(item)">{{ abnormalStatusText(item.abnormalStatus) }}</text>
            <text v-if="rescheduleStatusText(item.rescheduleRequestStatus) !== '无'" class="tag-warn">{{ rescheduleStatusText(item.rescheduleRequestStatus) }}</text>
            <text v-if="hasText(item.scheduleNo)" class="tag-soft">排产 {{ item.scheduleNo }}</text>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ progressText(item.progress) }}</text>
              <text class="metric-label">进度</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ qtyText(item.completedQuantity) }}/{{ qtyText(item.planQuantity) }}</text>
              <text class="metric-label">完工/计划</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.operationName) }}</text>
              <text class="metric-label">工序</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ qtyText(item.partQuantity) }}</text>
              <text class="metric-label">零件数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ qtyText(item.qualifiedQuantity) }}</text>
              <text class="metric-label">合格数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ qtyText(item.unqualifiedQuantity) }}</text>
              <text class="metric-label">不合格</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">计划开始</text>
              <text class="info-value">{{ dateText(item.planStartTime) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">计划结束</text>
              <text class="info-value">{{ dateText(item.planEndTime || item.requiredEndTime) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">异常/冲突</text>
              <text class="info-value">{{ abnormalText(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">实际开始</text>
              <text class="info-value">{{ dateText(item.actualStartTime) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">实际结束</text>
              <text class="info-value">{{ dateText(item.actualEndTime) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.processName || item.projectNo, '未维护项目/工艺') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn wide-btn" @click.stop="openExecutionDetail(item)">执行详情</button>
              <button class="primary-soft-btn mini-btn wide-btn" @click.stop="goElectronicOrder(item)">电子工单</button>
              <button class="primary-soft-btn mini-btn" @click.stop="goReport(item)">报工</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button class="ghost-btn mini-btn" @click.stop="openMoreActions(item)">更多</button>
              <button v-if="canRemove" class="danger-soft-btn mini-btn" @click.stop="handleDelete(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选生产工单</text>
            <text class="popup-subtitle">按工单、模号、零件、工序和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">工单号</text><uni-easyinput v-model="queryForm.orderNo" placeholder="请输入工单号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">项目号</text><uni-easyinput v-model="queryForm.projectNo" placeholder="请输入项目号" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">模号</text><uni-easyinput v-model="queryForm.moldNo" placeholder="请输入模号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">模具类型</text><uni-easyinput v-model="queryForm.moldType" placeholder="请输入模具类型" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">零件号</text><uni-easyinput v-model="queryForm.partNo" placeholder="请输入零件号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">工序名称</text><uni-easyinput v-model="queryForm.operationName" placeholder="请输入工序名称" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">事件类型</text>
          <uni-data-checkbox v-model="queryForm.eventType" mode="button" :localdata="eventTypeOptions" selected-color="#2f7df6" />
        </view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="executionPopup" type="bottom" background-color="#ffffff" @change="onExecutionPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">执行详情</text>
            <text class="popup-subtitle">{{ displayText(executionDetail.orderNo || executionDetail.workOrderNo || executionRow.orderNo) }}</text>
          </view>
          <button class="popup-close" @click="closeExecutionDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>工单号</text><text>{{ displayText(executionDetail.orderNo || executionDetail.workOrderNo || executionRow.orderNo) }}</text></view>
            <view class="detail-item"><text>项目号</text><text>{{ displayText(executionDetail.projectNo || executionRow.projectNo) }}</text></view>
            <view class="detail-item"><text>模具编号</text><text>{{ displayText(executionDetail.moldNo || executionRow.moldNo) }}</text></view>
            <view class="detail-item"><text>模具类型</text><text>{{ moldTypeText(executionDetail.moldType ?? executionRow.moldType) }}</text></view>
            <view class="detail-item"><text>零件编号</text><text>{{ displayText(executionDetail.partNo || executionRow.partNo) }}</text></view>
            <view class="detail-item"><text>零件数量</text><text>{{ qtyText(executionDetail.partQuantity ?? executionRow.partQuantity) }}</text></view>
            <view class="detail-item"><text>执行状态</text><text>{{ displayText(executionDetail.statusLabel, statusText(executionDetail.status ?? executionRow.status)) }}</text></view>
            <view class="detail-item"><text>当前工序</text><text>{{ displayText(executionDetail.operationName || executionRow.operationName) }}</text></view>
            <view class="detail-item"><text>进度</text><text>{{ progressText(executionDetail.progress ?? executionRow.progress) }}</text></view>
            <view class="detail-item"><text>计划数量</text><text>{{ qtyText(executionDetail.planQuantity ?? executionRow.planQuantity) }}</text></view>
            <view class="detail-item"><text>完成数量</text><text>{{ qtyText(executionDetail.completedQuantity ?? executionRow.completedQuantity) }}</text></view>
            <view class="detail-item"><text>合格数量</text><text>{{ qtyText(executionDetail.qualifiedQuantity ?? executionRow.qualifiedQuantity) }}</text></view>
            <view class="detail-item"><text>不合格数量</text><text>{{ qtyText(executionDetail.unqualifiedQuantity ?? executionRow.unqualifiedQuantity) }}</text></view>
            <view class="detail-item"><text>异常状态</text><text>{{ abnormalStatusText(executionDetail.abnormalStatus ?? executionRow.abnormalStatus) }}</text></view>
            <view class="detail-item"><text>计划开始</text><text>{{ dateText(resolvePlanStartTime(executionDetail.orderNo ? executionDetail : executionRow)) }}</text></view>
            <view class="detail-item"><text>计划结束</text><text>{{ dateText((executionDetail.planEndTime ?? executionRow.planEndTime) || (executionDetail.requiredEndTime ?? executionRow.requiredEndTime)) }}</text></view>
            <view class="detail-item"><text>实际开始</text><text>{{ dateText(executionDetail.actualStartTime ?? executionRow.actualStartTime) }}</text></view>
            <view class="detail-item"><text>实际结束</text><text>{{ dateText(executionDetail.actualEndTime ?? executionRow.actualEndTime) }}</text></view>
            <view class="detail-item"><text>整修单号</text><text>{{ displayText(executionDetail.repairOrderNo || executionRow.repairOrderNo) }}</text></view>
            <view class="detail-item wide"><text>执行说明</text><text>{{ displayText(executionDetail.executionSummary || executionDetail.remark || executionRow.remark) }}</text></view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeExecutionDetail">关闭</button>
          <button class="primary-soft-btn action-btn" @click="goReport(executionRow)">报工</button>
          <button class="primary-btn action-btn" @click="goElectronicOrder(executionRow)">电子工单</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="reschedulePopup" type="bottom" background-color="#ffffff" :is-mask-click="!actionSaving">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">重排申请</text>
            <text class="popup-subtitle">{{ displayText(actionRow.orderNo) }}</text>
          </view>
          <button class="popup-close" :disabled="actionSaving" @click="closeReschedule">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label required">重排原因</text>
          <uni-easyinput v-model="rescheduleForm.reason" type="textarea" placeholder="请输入重排原因" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">期望时间</text>
          <uni-easyinput v-model="rescheduleForm.expectedTime" placeholder="YYYY-MM-DD HH:mm，可不填" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="actionSaving" @click="closeReschedule">取消</button>
          <button class="primary-btn action-btn" :disabled="actionSaving" @click="submitReschedule">{{ actionSaving ? '提交中...' : '提交申请' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.orderNo, '工单详情') }}</text>
            <text class="popup-subtitle">{{ statusText(detail.status) }} · {{ progressText(detail.progress) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>工单号</text><text>{{ displayText(detail.orderNo) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item"><text>项目号</text><text>{{ displayText(detail.projectNo) }}</text></view>
            <view class="detail-item"><text>模号</text><text>{{ displayText(detail.moldNo) }}</text></view>
            <view class="detail-item"><text>模具名称</text><text>{{ displayText(detail.moldName) }}</text></view>
            <view class="detail-item"><text>模具类型</text><text>{{ moldTypeText(detail.moldType) }}</text></view>
            <view class="detail-item"><text>零件</text><text>{{ displayText(detail.partName || detail.partNo) }}</text></view>
            <view class="detail-item"><text>零件编号</text><text>{{ displayText(detail.partNo) }}</text></view>
            <view class="detail-item"><text>零件数量</text><text>{{ qtyText(detail.partQuantity) }}</text></view>
            <view class="detail-item"><text>工艺</text><text>{{ displayText(detail.processName) }}</text></view>
            <view class="detail-item"><text>工序</text><text>{{ displayText(detail.operationName) }}</text></view>
            <view class="detail-item"><text>排产单号</text><text>{{ displayText(detail.scheduleNo) }}</text></view>
            <view class="detail-item"><text>BOM版本</text><text>{{ displayText(detail.bomVersion) }}</text></view>
            <view class="detail-item"><text>优先级</text><text>{{ displayText(detail.priority) }}</text></view>
            <view class="detail-item"><text>计划工时</text><text>{{ displayText(detail.planHours) }}</text></view>
            <view class="detail-item"><text>实际工时</text><text>{{ displayText(detail.actualHours) }}</text></view>
            <view class="detail-item"><text>计划数量</text><text>{{ qtyText(detail.planQuantity) }}</text></view>
            <view class="detail-item"><text>完成数量</text><text>{{ qtyText(detail.completedQuantity) }}</text></view>
            <view class="detail-item"><text>合格数量</text><text>{{ qtyText(detail.qualifiedQuantity) }}</text></view>
            <view class="detail-item"><text>不合格数量</text><text>{{ qtyText(detail.unqualifiedQuantity) }}</text></view>
            <view class="detail-item"><text>计划开始</text><text>{{ dateText(resolvePlanStartTime(detail)) }}</text></view>
            <view class="detail-item"><text>计划结束</text><text>{{ dateText(detail.planEndTime || detail.requiredEndTime) }}</text></view>
            <view class="detail-item"><text>实际开始</text><text>{{ dateText(detail.actualStartTime) }}</text></view>
            <view class="detail-item"><text>实际结束</text><text>{{ dateText(detail.actualEndTime) }}</text></view>
            <view class="detail-item"><text>异常状态</text><text>{{ abnormalStatusText(detail.abnormalStatus) }}</text></view>
            <view class="detail-item"><text>整修单号</text><text>{{ displayText(detail.repairOrderNo) }}</text></view>
            <view class="detail-item"><text>创建时间</text><text>{{ dateText(detail.createdAt) }}</text></view>
            <view class="detail-item"><text>更新时间</text><text>{{ dateText(detail.updatedAt) }}</text></view>
            <view class="detail-item wide"><text>冲突原因</text><text>{{ displayText(detail.conflictReason) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark) }}</text></view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button class="primary-soft-btn action-btn" @click="reportFromDetail">报工</button>
          <button v-if="canEdit" class="primary-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="generatePopup" type="bottom" background-color="#ffffff" :is-mask-click="!generating">
      <view class="popup-panel generate-panel">
        <scroll-view scroll-y class="generate-scroll">
        <view class="popup-head">
          <view>
            <text class="popup-title">生成工单</text>
            <text class="popup-subtitle">零件 BOM 校验和 NC 程序校验</text>
          </view>
          <button class="popup-close" :disabled="generating" @click="closeGenerateDialog">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="candidate-query">
          <view class="field-grid">
            <view class="field-block"><text class="label">模具编号</text><uni-easyinput v-model="candidateQuery.moldNo" placeholder="请输入模具编号" :input-border="false" :styles="inputStyles" @confirm="loadCandidateList" /></view>
            <view class="field-block"><text class="label">零件编号</text><uni-easyinput v-model="candidateQuery.partNo" placeholder="请输入零件编号" :input-border="false" :styles="inputStyles" @confirm="loadCandidateList" /></view>
          </view>
          <view class="field-block"><text class="label">零件名称</text><uni-easyinput v-model="candidateQuery.partName" placeholder="请输入零件名称" :input-border="false" :styles="inputStyles" @confirm="loadCandidateList" /></view>
          <view class="candidate-query-actions">
            <button class="ghost-btn query-action-btn" :disabled="candidateLoading" @click="resetCandidateQuery">
              <uni-icons type="refreshempty" size="16" color="#475569" />
              <text>重置</text>
            </button>
            <button class="primary-btn query-action-btn" :disabled="candidateLoading" @click="loadCandidateList">
              <uni-icons type="search" size="16" color="#ffffff" />
              <text>{{ candidateLoading ? '查询中...' : '搜索' }}</text>
            </button>
          </view>
        </view>

        <view :class="candidateAlertClass">
          <uni-icons :type="candidateSelectableCount ? 'info-filled' : 'info'" size="17" :color="candidateSelectableCount ? '#2563eb' : '#d97706'" />
          <text>{{ candidateAlertText }}</text>
        </view>

        <view v-if="candidateSummaryVisible" class="candidate-summary-grid">
          <view class="candidate-summary-item"><text>可生成零件</text><text>{{ candidateSelectableCount }}</text></view>
          <view class="candidate-summary-item"><text>阻塞零件</text><text>{{ candidateBlockedCount }}</text></view>
          <view class="candidate-summary-item"><text>预计生成工单</text><text>{{ candidateExpectedCount }}</text></view>
          <view class="candidate-summary-item"><text>当前相关工单</text><text>{{ candidatePendingPoolTotal }}</text></view>
          <view class="candidate-summary-item selected"><text>本次预计新增</text><text>{{ selectedCandidateCount }}</text></view>
        </view>
        <text v-if="candidateSummaryVisible" class="candidate-summary-note">对账口径：可生成零件数 = {{ candidateSelectableCount }}；预计生成工单数 = 可生成零件数 {{ candidateExpectedCount }}；当前相关工单数 = {{ candidatePendingPoolTotal }}。</text>

        <view class="candidate-select-toolbar">
          <text>已选 {{ selectedCandidateCount }} 个零件</text>
          <button class="select-all-btn" :disabled="!candidateSelectableCount" @click="toggleAllCandidates">{{ allCandidatesSelected ? '清空选择' : '全选可生成' }}</button>
        </view>

        <view class="candidate-content">
          <view v-if="candidateLoading" class="candidate-state">
            <uni-load-more status="loading" :content-text="{ contentrefresh: '正在校验零件...' }" />
          </view>
          <view v-else-if="!candidateList.length" class="candidate-state">
            <uni-icons type="info" size="30" color="#94a3b8" />
            <text>未查询到零件数据</text>
          </view>
          <view v-else class="candidate-project-list">
            <view v-for="project in candidateGroups" :key="project.key" class="candidate-project">
              <view class="candidate-project-head">
                <view>
                  <text class="candidate-group-kicker">项目编号</text>
                  <text class="candidate-project-no">{{ displayText(project.projectNo) }}</text>
                </view>
                <text>{{ project.rows.length }} 个零件</text>
              </view>
              <view v-for="mold in project.molds" :key="mold.key" class="candidate-mold">
                <view class="candidate-mold-head">
                  <view>
                    <text>模具 {{ displayText(mold.moldNo) }}</text>
                    <text>可生成 {{ mold.selectableRows.length }} / {{ mold.rows.length }}</text>
                  </view>
                  <button class="group-select-btn" :disabled="!mold.selectableRows.length" @click="toggleCandidateGroup(mold.selectableRows)">{{ candidateRowsSelected(mold.selectableRows) ? '取消本组' : '选择本组' }}</button>
                </view>
                <view
                  v-for="item in mold.rows"
                  :key="candidateKey(item)"
                  :class="candidateCardClass(item)"
                  @click="toggleCandidate(item)"
                >
                  <view class="candidate-card-head">
                    <view class="candidate-check" :class="{ checked: candidateSelected(item), disabled: !item.selectable }">
                      <uni-icons v-if="candidateSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
                    </view>
                    <view class="candidate-main">
                      <text class="candidate-part-no">{{ displayText(item.partNo) }}</text>
                      <text class="candidate-part-name">{{ displayText(item.partName) }}</text>
                    </view>
                    <text :class="item.selectable ? 'candidate-status ready' : 'candidate-status blocked'">{{ item.selectable ? '可生成' : '不可生成' }}</text>
                  </view>
                  <view class="candidate-tags">
                    <text v-for="label in candidateDemandLabels(item)" :key="label" class="candidate-demand-tag">{{ label }}</text>
                    <text :class="candidateNcClass(item)">{{ candidateNcText(item) }}</text>
                    <text :class="candidateMaterialClass(item)">{{ candidateMaterialText(item) }}</text>
                  </view>
                  <view class="candidate-metrics">
                    <view><text>物料种类</text><text>{{ qtyText(item.bomCount) }}</text></view>
                    <view><text>工序数</text><text>{{ qtyText(item.operationCount) }}</text></view>
                    <view><text>零件数量</text><text>{{ qtyText(item.partQuantity) }}</text></view>
                    <view><text>预计到货</text><text>{{ candidateArrivalText(item) }}</text></view>
                  </view>
                  <view v-if="item.blockReason" class="candidate-block-reason">
                    <text>不可生成原因</text>
                    <text>{{ item.blockReason }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>
        </scroll-view>

        <view class="form-actions generate-actions">
          <button class="ghost-btn action-btn" :disabled="generating" @click="openGenerateWorkspace">进入工作台</button>
          <button class="primary-btn action-btn" :disabled="generating || !selectedCandidateCount" @click="submitGenerate">{{ generating ? '生成中...' : `生成工单(${selectedCandidateCount})` }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!saving">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">编辑生产工单</text>
            <text class="popup-subtitle">维护已生成工单的工序、计划数量和时间</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-grid">
            <view class="field-block"><text class="label required">工单号</text><uni-easyinput v-model="form.orderNo" placeholder="请输入工单号" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">项目号</text><uni-easyinput v-model="form.projectNo" placeholder="请输入项目号" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">模号</text><uni-easyinput v-model="form.moldNo" placeholder="请输入模号" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">零件号</text><uni-easyinput v-model="form.partNo" placeholder="请输入零件号" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">零件名称</text><uni-easyinput v-model="form.partName" placeholder="请输入零件名称" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">工序名称</text><uni-easyinput v-model="form.operationName" placeholder="请输入工序名称" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label required">计划数量</text><uni-easyinput v-model="form.planQuantity" type="digit" placeholder="请输入计划数量" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">优先级</text><uni-easyinput v-model="form.priority" type="number" placeholder="请输入优先级" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-block">
            <text class="label">状态</text>
            <uni-data-checkbox v-model="form.status" mode="button" :localdata="formStatusOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">计划开始</text><uni-easyinput v-model="form.planStartTime" placeholder="YYYY-MM-DD HH:mm" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">计划结束</text><uni-easyinput v-model="form.planEndTime" placeholder="YYYY-MM-DD HH:mm" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" /></view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="saving" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitForm">{{ saving ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { workOrderApi } from '../api/work/workOrder'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const PAGE_SIZE = 20
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const generatePopup = ref(null)
const executionPopup = ref(null)
const reschedulePopup = ref(null)
const orderRows = ref([])
const rows = ref([])
const total = ref(0)
const overview = ref({})
const bomOverview = ref({})
const keyword = ref('')
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const saving = ref(false)
const actionSaving = ref(false)
const candidateLoading = ref(false)
const generating = ref(false)
const detail = ref({})
const executionDetail = ref({})
const executionRow = ref({})
const actionRow = ref({})
const queryForm = reactive({ orderNo: '', projectNo: '', moldNo: '', moldType: '', partNo: '', operationName: '', status: '', eventType: '' })
const candidateQuery = reactive({ moldNo: '', partNo: '', partName: '' })
const form = reactive(createForm())
const candidateList = ref([])
const selectedCandidateIds = ref(new Set())
const candidatePendingPoolTotal = ref(0)
const rescheduleForm = reactive({ reason: '', expectedTime: '' })
const toast = useToast()
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const statusOptions = [
  { text: '全部', value: '' },
  { text: '待开工', value: 0 },
  { text: '进行中', value: 1 },
  { text: '暂停', value: 2 },
  { text: '已完成', value: 3 },
  { text: '待质检', value: 5 },
]
const eventTypeOptions = [
  { text: '全部', value: '' },
  { text: '开工', value: 'start' },
  { text: '完工', value: 'finish' },
  { text: '质检', value: 'quality' },
  { text: '暂停', value: 'pause' },
  { text: '重排', value: 'reschedule' },
  { text: '整修', value: 'repair' },
]
const formStatusOptions = statusOptions.filter((item) => item.value !== '')
const canAdd = computed(() => hasAnyPermission(['production:workOrder:add']))
const canEdit = computed(() => hasAnyPermission(['production:workOrder:edit']))
const canRemove = computed(() => hasAnyPermission(['production:workOrder:remove']))
const canReport = computed(() => hasAnyPermission(['production:workReport:add']))
const activeFilterCount = computed(() => (hasText(keyword.value) ? 1 : 0) + (hasText(queryForm.orderNo) ? 1 : 0) + (hasText(queryForm.projectNo) ? 1 : 0) + (hasText(queryForm.moldNo) ? 1 : 0) + (hasText(queryForm.moldType) ? 1 : 0) + (hasText(queryForm.partNo) ? 1 : 0) + (hasText(queryForm.operationName) ? 1 : 0) + (queryForm.status !== '' ? 1 : 0) + (queryForm.eventType !== '' ? 1 : 0))
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个生产工单`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const overviewData = computed(() => dataOf(overview.value))
const overviewSummary = computed(() => overviewData.value.summary || overviewData.value || {})
const overviewExecution = computed(() => overviewData.value.execution || {})
const overviewAbnormal = computed(() => overviewData.value.abnormal || {})
const workOrderTotal = computed(() => pickNumber(overviewSummary.value, ['totalWorkOrders', 'total_work_orders'], total.value || rows.value.length || 0))
const boardCards = computed(() => {
  const summary = overviewSummary.value
  const execution = overviewExecution.value
  const abnormal = overviewAbnormal.value
  const totalWorkOrders = workOrderTotal.value
  const completed = pickNumber(summary, ['completedWorkOrders', 'completed_work_orders'], 0)
  const plan = pickNumber(summary, ['planQuantity', 'plan_quantity'], sumRows('planQuantity'))
  const completedQuantity = pickNumber(summary, ['completedQuantity', 'completed_quantity'], sumRows('completedQuantity'))
  const completedRate = pickNumber(summary, ['completionRate', 'completion_rate'], plan ? Math.round((completedQuantity / plan) * 100) : 0)
  return [
    {
      key: 'total',
      label: '工单总数',
      value: totalWorkOrders,
      foot: `齐套模具 ${pickNumber(bomOverview.value, ['materialCompleteMolds', 'material_complete_molds'], pickNumber(summary, ['materialCompleteMolds', 'material_complete_molds'], 0))} / 缺料模具 ${pickNumber(bomOverview.value, ['shortageMolds', 'shortage_molds'], pickNumber(summary, ['shortageMolds', 'shortage_molds'], 0))} / 阻塞 ${pickNumber(bomOverview.value, ['blockedParts', 'blocked_parts', 'blockedWorkOrders', 'blocked_work_orders'], pickNumber(summary, ['blockedParts', 'blocked_parts', 'blockedWorkOrders', 'blocked_work_orders'], 0))}`,
      tone: 'primary'
    },
    {
      key: 'running',
      label: '进行中工单',
      value: pickNumber(summary, ['inProgressWorkOrders', 'in_progress_work_orders'], 0),
      foot: `今日总工单 ${totalWorkOrders} / 今日开工 ${pickNumber(execution, ['todayStartedWorkOrders', 'today_started_work_orders'], 0)}`,
      tone: 'warning'
    },
    {
      key: 'completed',
      label: '已完成工单',
      value: completed,
      foot: `今日完工 ${pickNumber(execution, ['todayCompletedWorkOrders', 'today_completed_work_orders'], 0)} / 合格数量 ${pickNumber(execution, ['qualifiedQuantity', 'qualified_quantity', 'todayQualifiedQuantity', 'today_qualified_quantity'], pickNumber(summary, ['qualifiedQuantity', 'qualified_quantity'], sumRows('qualifiedQuantity')))}`,
      tone: 'success'
    },
    {
      key: 'rate',
      label: '工单完成率',
      value: `${completedRate}%`,
      foot: `异常 ${pickNumber(abnormal, ['abnormalWorkOrders', 'abnormal_work_orders'], 0)} / 重排 ${pickNumber(abnormal, ['pendingRescheduleRequests', 'pending_reschedule_requests'], 0)}`,
      tone: 'info'
    },
  ]
})
const selectableCandidates = computed(() => candidateList.value.filter((item) => item.selectable))
const candidateSelectableCount = computed(() => selectableCandidates.value.length)
const candidateBlockedCount = computed(() => candidateList.value.length - candidateSelectableCount.value)
const candidateExpectedCount = computed(() => candidateSelectableCount.value)
const selectedCandidateCount = computed(() => selectedCandidateIds.value.size)
const candidateSummaryVisible = computed(() => candidateList.value.length > 0 || candidatePendingPoolTotal.value > 0)
const allCandidatesSelected = computed(() => candidateSelectableCount.value > 0 && selectableCandidates.value.every((item) => candidateSelected(item)))
const candidateGroups = computed(() => {
  const projects = new Map()
  candidateList.value.forEach((item, index) => {
    const projectNo = trimText(item.projectNo) || '未关联项目'
    if (!projects.has(projectNo)) {
      projects.set(projectNo, { key: `${projectNo}_${index}`, projectNo, rows: [], molds: [], moldMap: new Map() })
    }
    const project = projects.get(projectNo)
    const moldNo = trimText(item.moldNo) || '未关联模具'
    let mold = project.moldMap.get(moldNo)
    if (!mold) {
      mold = { key: `${project.key}_${moldNo}`, moldNo, rows: [], selectableRows: [] }
      project.moldMap.set(moldNo, mold)
      project.molds.push(mold)
    }
    project.rows.push(item)
    mold.rows.push(item)
    if (item.selectable) mold.selectableRows.push(item)
  })
  return [...projects.values()].map(({ moldMap, ...project }) => project)
})
const candidateReasonSummary = computed(() => {
  const summary = new Map()
  candidateList.value.forEach((item) => {
    if (item.selectable || !item.blockReason) return
    summary.set(item.blockReason, (summary.get(item.blockReason) || 0) + 1)
  })
  return [...summary.entries()].map(([reason, count]) => `${reason}${count > 1 ? `${count}个` : ''}`).join('，')
})
const candidateAlertText = computed(() => {
  if (!candidateList.value.length) return '未查询到零件数据；按模具检索仍为空时，请先确认该模具下是否已建立零件资料。'
  if (!candidateSelectableCount.value) return `当前没有可生成工单的零件：${candidateReasonSummary.value || '请检查 BOM、NC 程序和物料状态'}。`
  if (candidateSelectableCount.value === candidateList.value.length) return '已展示当前可生成工单的零件；生成后将创建零件级工单。'
  return `已展示全部相关零件，可勾选“可生成”的零件；不可生成原因：${candidateReasonSummary.value}。`
})
const candidateAlertClass = computed(() => candidateSelectableCount.value ? 'candidate-alert info' : 'candidate-alert warning')

function createForm() {
  return { id: '', orderNo: '', projectNo: '', moldNo: '', partNo: '', partName: '', operationName: '', planQuantity: '', priority: '', status: 0, planStartTime: '', planEndTime: '', remark: '' }
}
function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function toNumber(value, fallback = 0) {
  if (value === '' || value == null) return fallback
  const next = Number(value)
  return Number.isFinite(next) ? next : fallback
}
function qtyText(value) {
  const num = toNumber(value, 0)
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}
function sumRows(field) {
  return rows.value.reduce((sum, item) => sum + toNumber(item?.[field], 0), 0)
}
function dateText(value) { if (!value) return '-'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function progressText(value) { return `${Math.max(0, Math.min(100, toNumber(value, 0)))}%` }
function dataOf(response) { return response?.data || response?.result || response || {} }
function pickNumber(source, keys, fallback = 0) {
  for (const key of keys) {
    const value = source?.[key]
    if (value !== '' && value != null) {
      const number = Number(value)
      if (Number.isFinite(number)) return number
    }
  }
  return fallback
}
function normalizeOrder(row = {}) {
  return {
    id: row.id,
    moldId: row.moldId ?? row.mold_id,
    partId: row.partId ?? row.part_id,
    orderNo: row.orderNo ?? row.order_no ?? '',
    projectNo: row.projectNo ?? row.project_no ?? '',
    scheduleNo: row.scheduleNo ?? row.schedule_no ?? '',
    moldNo: row.moldNo ?? row.mold_no ?? '',
    moldName: row.moldName ?? row.mold_name ?? '',
    moldType: row.moldType ?? row.mold_type ?? '',
    partNo: row.partNo ?? row.part_no ?? '',
    partName: row.partName ?? row.part_name ?? '',
    partQuantity: row.partQuantity ?? row.part_quantity,
    processName: row.processName ?? row.process_name ?? '',
    operationName: row.operationName ?? row.operation_name ?? '',
    planQuantity: row.planQuantity ?? row.plan_quantity,
    completedQuantity: row.completedQuantity ?? row.completed_quantity,
    qualifiedQuantity: row.qualifiedQuantity ?? row.qualified_quantity,
    unqualifiedQuantity: row.unqualifiedQuantity ?? row.unqualified_quantity,
    status: row.status,
    priority: row.priority,
    bomVersion: row.bomVersion ?? row.bom_version ?? '',
    planHours: row.planHours ?? row.plan_hours,
    reserveHours: row.reserveHours ?? row.reserve_hours,
    actualHours: row.actualHours ?? row.actual_hours,
    latestExpectedDate: row.latestExpectedDate ?? row.latest_expected_date,
    inTransitQuantity: row.inTransitQuantity ?? row.in_transit_quantity,
    planStartTime: row.planStartTime ?? row.plan_start_time,
    planEndTime: row.planEndTime ?? row.plan_end_time,
    actualStartTime: row.actualStartTime ?? row.actual_start_time,
    actualEndTime: row.actualEndTime ?? row.actual_end_time,
    requiredEndTime: row.requiredEndTime ?? row.required_end_time,
    progress: row.progress,
    conflictFlag: row.conflictFlag ?? row.conflict_flag,
    conflictReason: row.conflictReason ?? row.conflict_reason,
    abnormalStatus: row.abnormalStatus ?? row.abnormal_status,
    rescheduleRequestStatus: row.rescheduleRequestStatus ?? row.reschedule_request_status,
    rescheduleRequestReason: row.rescheduleRequestReason ?? row.reschedule_request_reason,
    rescheduleRequestTime: row.rescheduleRequestTime ?? row.reschedule_request_time,
    repairOrderId: row.repairOrderId ?? row.repair_order_id,
    repairOrderNo: row.repairOrderNo ?? row.repair_order_no,
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
    remark: row.remark || '',
  }
}
function normalizeCandidate(row = {}) {
  return {
    ...row,
    partId: row.partId ?? row.part_id,
    projectNo: row.projectNo ?? row.project_no ?? '',
    partNo: row.partNo ?? row.part_no ?? '',
    partName: row.partName ?? row.part_name ?? '',
    partQuantity: row.partQuantity ?? row.part_quantity,
    remainingQuantity: row.remainingQuantity ?? row.remaining_quantity,
    processName: row.processName ?? row.process_name ?? '',
    moldId: row.moldId ?? row.mold_id,
    moldNo: row.moldNo ?? row.mold_no ?? '',
    operationCount: row.operationCount ?? row.operation_count,
    bomVersion: row.bomVersion ?? row.bom_version ?? '',
    bomCount: row.bomCount ?? row.bom_count,
    shortageItemCount: row.shortageItemCount ?? row.shortage_item_count,
    sharedGroupRole: row.sharedGroupRole ?? row.shared_group_role ?? '',
    inTransitQuantity: row.inTransitQuantity ?? row.in_transit_quantity,
    latestExpectedDate: row.latestExpectedDate ?? row.latest_expected_date,
    ncProgramStatus: row.ncProgramStatus ?? row.nc_program_status ?? '',
    ncProgramStatusLabel: row.ncProgramStatusLabel ?? row.nc_program_status_label ?? '',
    selectable: row.selectable === true || row.selectable === 1,
    blockReason: row.blockReason ?? row.block_reason ?? '',
  }
}
function candidateKey(item = {}) { return `${item.moldId || item.moldNo || 'mold'}_${item.partId || item.partNo || 'part'}` }
function candidateSelected(item = {}) { return selectedCandidateIds.value.has(Number(item.partId)) }
function candidateRowsSelected(candidateRows = []) {
  return candidateRows.length > 0 && candidateRows.every((item) => candidateSelected(item))
}
function toggleCandidate(item = {}) {
  if (!item.selectable || !item.partId || generating.value) return
  const next = new Set(selectedCandidateIds.value)
  const partId = Number(item.partId)
  if (next.has(partId)) next.delete(partId)
  else next.add(partId)
  selectedCandidateIds.value = next
}
function toggleCandidateGroup(candidateRows = []) {
  if (generating.value) return
  const next = new Set(selectedCandidateIds.value)
  const allSelected = candidateRowsSelected(candidateRows)
  candidateRows.forEach((item) => {
    const partId = Number(item.partId)
    if (!partId) return
    if (allSelected) next.delete(partId)
    else next.add(partId)
  })
  selectedCandidateIds.value = next
}
function toggleAllCandidates() {
  selectedCandidateIds.value = allCandidatesSelected.value
    ? new Set()
    : new Set(selectableCandidates.value.map((item) => Number(item.partId)).filter(Boolean))
}
function candidateCardClass(item = {}) {
  return `candidate-card${item.selectable ? '' : ' disabled'}${candidateSelected(item) ? ' selected' : ''}`
}
function candidateDemandLabels(row = {}) {
  if (row.sharedGroupRole === 'master') return ['共料主板']
  if (row.sharedGroupRole === 'follower') return ['拼料板']
  return [...new Set(String(row.bomVersion || '物料需求').split(/[,，、]/).map((item) => {
    const label = trimText(item)
    if (label === '共料板') return '共料主板'
    if (label === '独占料' || label === '独料板') return '独料'
    return label
  }).filter(Boolean))]
}
function candidateNcText(row = {}) {
  return trimText(row.ncProgramStatusLabel) || ({ ready: '齐全', complete: '齐全', missing_program: '缺程序' }[row.ncProgramStatus] || '未校验 NC')
}
function candidateNcClass(row = {}) {
  return ['ready', 'complete'].includes(row.ncProgramStatus) || candidateNcText(row) === '齐全' ? 'candidate-tag success' : 'candidate-tag warning'
}
function candidateMaterialText(row = {}) {
  if (toNumber(row.bomCount, 0) <= 0) return '未配置 BOM'
  return toNumber(row.shortageItemCount, 0) === 0 ? '物料已满足' : '物料有缺料'
}
function candidateMaterialClass(row = {}) {
  if (toNumber(row.bomCount, 0) <= 0) return 'candidate-tag muted'
  return toNumber(row.shortageItemCount, 0) === 0 ? 'candidate-tag success' : 'candidate-tag danger'
}
function candidateArrivalText(row = {}) {
  if (toNumber(row.inTransitQuantity, 0) <= 0 || !row.latestExpectedDate) return '-'
  return dateText(row.latestExpectedDate)
}
function buildPayload() {
  return {
    id: form.id || undefined,
    orderNo: trimText(form.orderNo) || undefined,
    projectNo: trimText(form.projectNo) || undefined,
    moldNo: trimText(form.moldNo) || undefined,
    partNo: trimText(form.partNo) || undefined,
    partName: trimText(form.partName) || undefined,
    operationName: trimText(form.operationName) || undefined,
    planQuantity: hasText(form.planQuantity) ? toNumber(form.planQuantity, 0) : undefined,
    priority: hasText(form.priority) ? toNumber(form.priority, 0) : undefined,
    status: toNumber(form.status, 0),
    planStartTime: trimText(form.planStartTime) || undefined,
    planEndTime: trimText(form.planEndTime) || undefined,
    remark: trimText(form.remark) || undefined,
  }
}
function rowKey(item, index) { return item.id || item.orderNo || String(index) }
function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    query.orderNo = text
  }
  if (hasText(queryForm.orderNo)) query.orderNo = queryForm.orderNo
  if (hasText(queryForm.projectNo)) query.projectNo = queryForm.projectNo
  if (hasText(queryForm.moldNo)) query.moldNo = queryForm.moldNo
  if (hasText(queryForm.moldType)) query.moldType = queryForm.moldType
  if (hasText(queryForm.partNo)) query.partNo = queryForm.partNo
  if (hasText(queryForm.operationName)) query.operationName = queryForm.operationName
  if (queryForm.status !== '') query.status = queryForm.status
  if (queryForm.eventType !== '') query.eventType = queryForm.eventType
  return query
}
async function loadOverview() {
  try {
    const response = await workOrderApi.overview({ periodType: 'month' })
    overview.value = response.data || response || {}
  } catch (error) {
    overview.value = {}
  }
  try {
    const response = await workOrderApi.bomOverview()
    bomOverview.value = response.data || response || {}
  } catch (error) {
    bomOverview.value = {}
  }
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    if (pageNo === 1) await loadOverview()
    const response = await workOrderApi.list(buildQuery(pageNo, pageSize))
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeOrder)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载生产工单失败')
    toast.showErrorToast(error?.message || '加载生产工单失败')
  } finally {
    loading.value = false
  }
}
function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) { paging.value.completeByNoMore(pageList, noMore); return }
  paging.value?.completeByTotal?.(pageList, totalCount)
}
function completePagingError(message) {
  rows.value = []
  total.value = 0
  orderRows.value = []
  paging.value?.completeByError?.(message)
}
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function handleSearch() { closeFilter(); refreshList() }
function selectStatus(value) { queryForm.status = value; refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function resetFilter() {
  keyword.value = ''
  Object.assign(queryForm, { orderNo: '', projectNo: '', moldNo: '', moldType: '', partNo: '', operationName: '', status: '', eventType: '' })
  closeFilter()
  refreshList()
}
async function loadDetail(id) {
  const response = await workOrderApi.get(id)
  return normalizeOrder(response.data || response || {})
}
async function openDetail(row) {
  try {
    detail.value = await loadDetail(row.id)
    detailPopup.value?.open?.('bottom')
  } catch (error) {
    toast.showErrorToast(error?.message || '加载工单详情失败')
  }
}
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) { if (!event?.show) detail.value = {} }
function openGenerateDialog() {
  selectedCandidateIds.value = new Set()
  generatePopup.value?.open?.('bottom')
  loadCandidateList()
}
function closeGenerateDialog() {
  if (generating.value) return
  generatePopup.value?.close?.()
}
async function loadCandidateList() {
  if (candidateLoading.value) return
  candidateLoading.value = true
  selectedCandidateIds.value = new Set()
  candidatePendingPoolTotal.value = 0
  try {
    const query = {
      moldNo: trimText(candidateQuery.moldNo),
      partNo: trimText(candidateQuery.partNo),
      partName: trimText(candidateQuery.partName),
    }
    const [candidateResponse, pendingResponse] = await Promise.all([
      workOrderApi.candidates(query),
      workOrderApi.list({ pageNum: 1, pageSize: 1, ...query }).catch(() => ({ total: 0 })),
    ])
    const candidateData = dataOf(candidateResponse)
    const candidateRows = Array.isArray(candidateData) ? candidateData : (candidateData.rows || candidateResponse.rows || [])
    candidateList.value = candidateRows.map(normalizeCandidate)
    candidatePendingPoolTotal.value = Number(pendingResponse.total ?? dataOf(pendingResponse).total ?? 0) || 0
  } catch (error) {
    candidateList.value = []
    toast.showErrorToast(error?.message || '加载可生成工单零件失败')
  } finally {
    candidateLoading.value = false
  }
}
function resetCandidateQuery() {
  Object.assign(candidateQuery, { moldNo: '', partNo: '', partName: '' })
  loadCandidateList()
}
async function submitGenerate() {
  if (generating.value || !selectedCandidateCount.value) return
  generating.value = true
  try {
    const selectedIds = [...selectedCandidateIds.value]
    const response = await workOrderApi.generate({
      partIds: selectedIds,
      targets: selectedIds.map((partId) => ({ targetType: 'part', partId })),
      candidateQuery: {
        moldNo: trimText(candidateQuery.moldNo) || undefined,
        partNo: trimText(candidateQuery.partNo) || undefined,
        partName: trimText(candidateQuery.partName) || undefined,
      },
    })
    const result = dataOf(response)
    const generatedCount = toNumber(result.generatedWorkOrderCount ?? result.generated_work_order_count, 0)
    const partialCount = toNumber(result.partialGeneratedPartCount ?? result.partial_generated_part_count, 0)
    const skippedCount = toNumber(result.skippedPartCount ?? result.skipped_part_count, 0)
    let message = `生成成功，共生成 ${generatedCount} 张工单`
    if (partialCount > 0) message += `，部分齐套零件 ${partialCount} 个`
    if (skippedCount > 0) message += `，未生成零件 ${skippedCount} 个`
    toast.showSuccessToast(message)
    generatePopup.value?.close?.()
    refreshList()
  } catch (error) {
    toast.showErrorToast(error?.message || '生成生产工单失败')
  } finally {
    generating.value = false
  }
}
async function openForm(row) {
  Object.assign(form, createForm())
  if (row?.id) {
    try {
      Object.assign(form, await loadDetail(row.id))
    } catch (error) {
      Object.assign(form, normalizeOrder(row))
    }
  }
  formPopup.value?.open?.('bottom')
}
function closeForm() { if (!saving.value) formPopup.value?.close?.() }
function openGenerateWorkspace() {
  generatePopup.value?.close?.()
  uni.navigateTo({ url: '/pages/scheduling/planning/preplan/index' })
}
function editFromDetail() {
  const current = detail.value
  closeDetail()
  openForm(current)
}
function validateForm() {
  if (!hasText(form.orderNo)) { toast.showToast('请输入工单号'); return false }
  if (!hasText(form.operationName)) { toast.showToast('请输入工序名称'); return false }
  if (toNumber(form.planQuantity, 0) <= 0) { toast.showToast('请输入大于0的计划数量'); return false }
  return true
}
async function submitForm() {
  if (saving.value || !validateForm()) return
  saving.value = true
  try {
    const payload = buildPayload()
    if (payload.id) await workOrderApi.update(payload)
    else await workOrderApi.create(payload)
    toast.showSuccessToast(payload.id ? '生产工单修改成功' : '生产工单新增成功')
    formPopup.value?.close?.()
    refreshList()
  } catch (error) {
    toast.showErrorToast(error?.message || '保存失败')
  } finally {
    saving.value = false
  }
}
function handleDelete(item) {
  uni.showModal({
    title: '删除生产工单',
    content: `确认删除 ${displayText(item.orderNo, '该工单')}？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await workOrderApi.delete(item.id)
        toast.showSuccessToast('删除成功')
        refreshList()
      } catch (error) {
        toast.showErrorToast(error?.message || '删除失败')
      }
    },
  })
}
function goReport(item) {
  uni.navigateTo({ url: `/pages/work-order-report/detail?id=${encodeURIComponent(item.id)}` })
}
function reportFromDetail() {
  const current = detail.value
  closeDetail()
  goReport(current)
}
async function openExecutionDetail(row = {}) {
  if (!row?.id) return
  executionRow.value = row
  executionDetail.value = {}
  try {
    const response = await workOrderApi.getExecutionDetail(row.id)
    executionDetail.value = normalizeOrder({ ...row, ...dataOf(response) })
  } catch (error) {
    executionDetail.value = row
    toast.showToast(error?.message || '执行详情加载失败，已显示工单基础信息')
  }
  executionPopup.value?.open?.('bottom')
}
function closeExecutionDetail() { executionPopup.value?.close?.() }
function onExecutionPopupChange(event) {
  if (!event?.show) {
    executionDetail.value = {}
    executionRow.value = {}
  }
}
function goElectronicOrder(item = {}) {
  if (!item?.id) {
    toast.showToast('未获取到工单 ID')
    return
  }
  uni.navigateTo({ url: `/pages/work-order-scan/detail?id=${encodeURIComponent(item.id)}` })
}
function openMoreActions(item = {}) {
  actionRow.value = item
  const itemList = []
  if (canReport.value) itemList.push('报工')
  if (canEdit.value) itemList.push('发起整修', '重排申请', '修改')
  itemList.push('详情')
  uni.showActionSheet({
    itemList,
    success: ({ tapIndex }) => {
      const action = itemList[tapIndex]
      if (action === '报工') goReport(item)
      if (action === '发起整修') handleCreateRepair(item)
      if (action === '重排申请') openReschedule(item)
      if (action === '修改') openForm(item)
      if (action === '详情') openDetail(item)
    },
  })
}
async function handleCreateRepair(item = {}) {
  if (!item?.id) return
  if (!item.moldId || !item.partId) {
    toast.showToast('当前工单缺少模具或零件信息，无法发起整修')
    return
  }
  uni.showModal({
    title: '发起整修',
    content: `确认基于 ${displayText(item.orderNo, '当前工单')} 发起零件级整修？`,
    confirmText: '发起',
    success: async (res) => {
      if (!res.confirm) return
      actionSaving.value = true
      try {
        await workOrderApi.createRepairFromWorkOrder({
          orderId: item.id,
          moldId: item.moldId,
          partId: item.partId,
          abnormalDesc: item.orderNo ? `由工单 ${item.orderNo} 发起的零件级整修单` : '由生产工单移动端发起的零件级整修单',
          priority: 1,
          repairLevel: 1,
          remark: '移动端生产工单发起整修',
        })
        toast.showSuccessToast('整修已发起')
        refreshList()
      } catch (error) {
        toast.showErrorToast(error?.message || '发起整修失败')
      } finally {
        actionSaving.value = false
      }
    },
  })
}
function openReschedule(item = {}) {
  if (!item?.id) return
  if (Number(item.rescheduleRequestStatus || 0) > 0) {
    toast.showToast('当前工单已提交过重排申请')
    return
  }
  actionRow.value = item
  Object.assign(rescheduleForm, { reason: '', expectedTime: '' })
  reschedulePopup.value?.open?.('bottom')
}
function closeReschedule() { if (!actionSaving.value) reschedulePopup.value?.close?.() }
async function submitReschedule() {
  if (actionSaving.value) return
  const reason = trimText(rescheduleForm.reason)
  if (!reason) {
    toast.showToast('请输入重排原因')
    return
  }
  actionSaving.value = true
  try {
    await workOrderApi.submitRescheduleRequest({
      orderId: actionRow.value.id,
      reason,
      expectedTime: trimText(rescheduleForm.expectedTime) || undefined,
      remark: reason,
    })
    toast.showSuccessToast('重排申请已提交')
    closeReschedule()
    refreshList()
  } catch (error) {
    toast.showErrorToast(error?.message || '提交重排申请失败')
  } finally {
    actionSaving.value = false
  }
}
function statusText(value) { return { 0: '待开工', 1: '进行中', 2: '暂停', 3: '已完成', 4: '已关闭', 5: '待质检' }[Number(value)] || '-' }
function statusShortText(value) { return { 0: '待', 1: '进', 2: '停', 3: '完', 4: '关', 5: '检' }[Number(value)] || '单' }
function statusClass(value) {
  const status = Number(value)
  if (status === 3) return 'status-pill status-success'
  if (status === 1) return 'status-pill status-primary'
  if (status === 2 || status === 5) return 'status-pill status-warning'
  if (status === 4) return 'status-pill status-muted'
  return 'status-pill status-info'
}
function statusBadgeClass(value) {
  const status = Number(value)
  if (status === 3) return 'status-badge status-badge-success'
  if (status === 1) return 'status-badge status-badge-primary'
  if (status === 2 || status === 5) return 'status-badge status-badge-warning'
  if (status === 4) return 'status-badge status-badge-muted'
  return 'status-badge status-badge-info'
}
function abnormalText(item = {}) {
  if (Number(item.conflictFlag) === 1) return displayText(item.conflictReason, '存在排产冲突')
  if (Number(item.abnormalStatus) > 0) return '存在生产异常'
  return '无'
}
function abnormalStatusText(value) {
  if (Number(value) === 1) return '异常挂起'
  if (Number(value) === 4) return '申请重排'
  if (Number(value) > 0) return '异常'
  return '正常'
}
function abnormalTagClass(item = {}) {
  const value = Number(item.abnormalStatus || 0)
  if (value === 1) return 'tag-danger'
  if (value === 4) return 'tag-warn'
  if (value > 0) return 'tag-warn'
  return 'tag-ok'
}
function rescheduleStatusText(value) {
  const status = Number(value || 0)
  if (status === 1) return '重排申请中'
  if (status === 2) return '重排已处理'
  return '无'
}
function moldTypeText(value) {
  const text = trimText(value)
  if (!text) return '-'
  const map = {
    new: '新模开发',
    repair: '模具改模',
    trial: '试模',
    normal: '常规',
    spare: '备模制作',
    backup: '备模制作',
  }
  return map[text] || text
}
function resolvePlanStartTime(row = {}) {
  if (row.planStartTime) return row.planStartTime
  if (toNumber(row.inTransitQuantity, 0) > 0 && row.latestExpectedDate) return row.latestExpectedDate
  return ''
}

onLoad(async () => {
  initialized.value = await authGuard(['production:workOrder:list'])
  if (initialized.value) refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.order-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.order-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.board-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; margin-top:18rpx; }
.board-card { min-width:0; padding:18rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; background:#fff; box-sizing:border-box; }
.board-card.primary { background:#eff6ff; border-color:#bfdbfe; }
.board-card.warning { background:#fff7ed; border-color:#fed7aa; }
.board-card.success { background:#ecfdf5; border-color:#bbf7d0; }
.board-card.info { background:#f8fafc; border-color:#e2e8f0; }
.board-label { display:block; font-size:22rpx; line-height:1.25; font-weight:800; color:#64748b; }
.board-value { display:block; margin-top:8rpx; font-size:34rpx; line-height:1.1; font-weight:900; color:#0f172a; }
.board-foot { display:block; margin-top:8rpx; font-size:20rpx; line-height:1.35; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.query-toolbar,.quick-row,.list-head,.order-head,.metric-grid,.info-grid,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.quick-chip,.add-btn,.workspace-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.danger-soft-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.quick-row { gap:12rpx; margin-top:18rpx; overflow-x:auto; white-space:nowrap; }
.quick-chip { flex-shrink:0; height:58rpx; padding:0 22rpx; border-radius:999rpx; background:#fff; border:2rpx solid #dbe5f1; color:#475569; font-size:23rpx; font-weight:900; }
.quick-chip.active { background:#eff6ff; border-color:#93c5fd; color:#2563eb; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.head-actions { display:flex; align-items:center; gap:10rpx; flex-shrink:0; }
.add-btn,.workspace-btn { min-width:128rpx; height:64rpx; padding:0 16rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:23rpx; font-weight:900; box-sizing:border-box; }
.add-btn { background:#2563eb; color:#fff; }
.workspace-btn { background:#eff6ff; border:2rpx solid #bfdbfe; color:#2563eb; }
.order-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.order-card { padding:22rpx; }
.order-head { align-items:center; gap:12rpx; }
.status-badge { flex-shrink:0; width:58rpx; height:58rpx; border-radius:18rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.status-badge-success { background:#ecfdf5; color:#16a34a; }
.status-badge-primary { background:#eff6ff; color:#2563eb; }
.status-badge-warning { background:#fff7ed; color:#f97316; }
.status-badge-muted { background:#f8fafc; color:#64748b; }
.status-badge-info { background:#ecfeff; color:#0891b2; }
.order-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.order-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-tags { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:16rpx; }
.tag-soft,.tag-ok,.tag-warn,.tag-danger { max-width:100%; min-height:40rpx; padding:0 14rpx; border-radius:999rpx; display:inline-flex; align-items:center; box-sizing:border-box; font-size:21rpx; line-height:1.2; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tag-soft { background:#f8fafc; border:2rpx solid #e2e8f0; color:#475569; }
.tag-ok { background:#ecfdf5; border:2rpx solid #bbf7d0; color:#16a34a; }
.tag-warn { background:#fff7ed; border:2rpx solid #fed7aa; color:#f97316; }
.tag-danger { background:#fef2f2; border:2rpx solid #fecaca; color:#dc2626; }
.status-pill { flex-shrink:0; max-width:132rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-primary { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.status-muted { background:#f8fafc; border-color:#e2e8f0; color:#64748b; }
.status-info { background:#ecfeff; border-color:#a5f3fc; color:#0891b2; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide,.detail-item.wide { grid-column:1 / -1; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.danger-soft-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.danger-soft-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.mini-btn.wide-btn { width:132rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel,.form-panel { min-height:72vh; }
.detail-scroll,.form-scroll { max-height:60vh; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.generate-panel { height:94vh; max-height:94vh; display:flex; flex-direction:column; }
.generate-scroll { flex:1; width:100%; height:0; min-height:0; }
.generate-actions { flex-shrink:0; }
.candidate-query { padding:0 2rpx 18rpx; border-bottom:2rpx solid #eef2f7; }
.candidate-query-actions { display:flex; justify-content:flex-end; gap:12rpx; margin-top:16rpx; }
.query-action-btn { width:176rpx; height:64rpx; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:23rpx; }
.candidate-alert { display:flex; align-items:flex-start; gap:12rpx; margin-top:18rpx; padding:16rpx 18rpx; border:2rpx solid; border-radius:12rpx; }
.candidate-alert.info { color:#1d4ed8; background:#eff6ff; border-color:#bfdbfe; }
.candidate-alert.warning { color:#92400e; background:#fffbeb; border-color:#fde68a; }
.candidate-alert text { flex:1; min-width:0; font-size:22rpx; line-height:1.45; }
.candidate-summary-grid { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-top:16rpx; }
.candidate-summary-item { min-width:0; padding:14rpx 16rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:12rpx; }
.candidate-summary-item.selected { grid-column:1 / -1; background:#eff6ff; border-color:#bfdbfe; }
.candidate-summary-item text:first-child { display:block; color:#64748b; font-size:20rpx; line-height:1.25; }
.candidate-summary-item text:last-child { display:block; margin-top:6rpx; color:#0f172a; font-size:28rpx; line-height:1.1; font-weight:900; }
.candidate-summary-item.selected text:last-child { color:#2563eb; }
.candidate-summary-note { margin-top:12rpx; color:#64748b; font-size:20rpx; line-height:1.4; }
.candidate-select-toolbar { display:flex; align-items:center; justify-content:space-between; gap:16rpx; min-height:70rpx; padding-top:12rpx; }
.candidate-select-toolbar > text { color:#334155; font-size:23rpx; font-weight:800; }
.select-all-btn,.group-select-btn { margin:0; padding:0 18rpx; border:0; border-radius:12rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:800; }
.select-all-btn { height:58rpx; }
.group-select-btn { min-width:126rpx; height:52rpx; }
.select-all-btn[disabled],.group-select-btn[disabled] { color:#94a3b8; background:#f1f5f9; }
.candidate-content { min-height:280rpx; margin:0 -4rpx; padding-bottom:18rpx; }
.candidate-state { min-height:280rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14rpx; color:#64748b; font-size:23rpx; }
.candidate-project-list { padding:2rpx 4rpx 12rpx; }
.candidate-project + .candidate-project { margin-top:20rpx; }
.candidate-project-head { position:sticky; top:0; z-index:2; display:flex; align-items:center; justify-content:space-between; gap:14rpx; padding:14rpx 16rpx; background:#eef4fb; border-bottom:2rpx solid #cbd5e1; }
.candidate-project-head > text { flex-shrink:0; color:#475569; font-size:21rpx; }
.candidate-group-kicker { display:block; color:#64748b; font-size:19rpx; }
.candidate-project-no { display:block; margin-top:3rpx; color:#0f172a; font-size:25rpx; line-height:1.25; font-weight:900; word-break:break-all; }
.candidate-mold { padding:0 10rpx; }
.candidate-mold + .candidate-mold { margin-top:14rpx; }
.candidate-mold-head { display:flex; align-items:center; justify-content:space-between; gap:16rpx; padding:16rpx 6rpx 10rpx; }
.candidate-mold-head > view { flex:1; min-width:0; }
.candidate-mold-head > view text:first-child { display:block; color:#334155; font-size:24rpx; line-height:1.3; font-weight:900; word-break:break-all; }
.candidate-mold-head > view text:last-child { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; }
.candidate-card { margin-top:10rpx; padding:18rpx; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#fff; box-sizing:border-box; }
.candidate-card.selected { border-color:#60a5fa; background:#f8fbff; box-shadow:0 0 0 2rpx rgba(37,99,235,.08); }
.candidate-card.disabled { background:#fafafa; }
.candidate-card-head { display:flex; align-items:center; gap:12rpx; }
.candidate-check { flex-shrink:0; width:34rpx; height:34rpx; border:2rpx solid #cbd5e1; border-radius:8rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; background:#fff; }
.candidate-check.checked { background:#2563eb; border-color:#2563eb; }
.candidate-check.disabled { background:#e2e8f0; border-color:#cbd5e1; }
.candidate-main { flex:1; min-width:0; }
.candidate-part-no { display:block; color:#0f172a; font-size:26rpx; line-height:1.3; font-weight:900; word-break:break-all; }
.candidate-part-name { display:block; margin-top:3rpx; color:#64748b; font-size:21rpx; line-height:1.3; word-break:break-all; }
.candidate-status { flex-shrink:0; padding:7rpx 12rpx; border:2rpx solid; border-radius:10rpx; font-size:20rpx; line-height:1.2; font-weight:900; }
.candidate-status.ready { color:#16a34a; background:#f0fdf4; border-color:#bbf7d0; }
.candidate-status.blocked { color:#d97706; background:#fff7ed; border-color:#fed7aa; }
.candidate-tags { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:14rpx; }
.candidate-demand-tag,.candidate-tag { min-height:38rpx; padding:0 12rpx; border:2rpx solid; border-radius:9rpx; display:inline-flex; align-items:center; font-size:19rpx; line-height:1.2; box-sizing:border-box; }
.candidate-demand-tag { color:#2563eb; background:#eff6ff; border-color:#bfdbfe; }
.candidate-tag.success { color:#16a34a; background:#f0fdf4; border-color:#bbf7d0; }
.candidate-tag.warning { color:#d97706; background:#fffbeb; border-color:#fde68a; }
.candidate-tag.danger { color:#dc2626; background:#fef2f2; border-color:#fecaca; }
.candidate-tag.muted { color:#64748b; background:#f8fafc; border-color:#e2e8f0; }
.candidate-metrics { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-top:14rpx; }
.candidate-metrics > view { min-width:0; padding:12rpx; border-radius:10rpx; background:#f8fafc; }
.candidate-metrics text:first-child { display:block; color:#64748b; font-size:19rpx; }
.candidate-metrics text:last-child { display:block; margin-top:5rpx; color:#334155; font-size:22rpx; line-height:1.25; font-weight:800; word-break:break-all; }
.candidate-block-reason { margin-top:14rpx; padding-top:12rpx; border-top:2rpx solid #fee2e2; }
.candidate-block-reason text:first-child { display:block; color:#991b1b; font-size:19rpx; font-weight:800; }
.candidate-block-reason text:last-child { display:block; margin-top:5rpx; color:#b91c1c; font-size:21rpx; line-height:1.4; word-break:break-all; }
.generate-actions { padding-top:16rpx; margin-top:0; border-top:2rpx solid #eef2f7; }
.generate-actions .action-btn { min-width:0; font-size:23rpx; }
.generate-actions .primary-btn[disabled] { background:#93c5fd; color:#eff6ff; }
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
.page-bottom-space { height:calc(42rpx + env(safe-area-inset-bottom)); }
</style>
