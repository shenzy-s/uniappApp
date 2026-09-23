<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      bg-color="#f4f7fb"
      :paging-style="pagingStyle"
      :fixed="true"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :show-loading-more-when-reload="false"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多对账单"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">{{ pageTitle }}</text>
              <text class="page-subtitle">{{ pageSubtitle }}</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <view v-if="!isInternalUser" class="external-workbench-card">
            <view>
              <text class="external-workbench-eyebrow">ERP 外部对账</text>
              <text class="external-workbench-title">{{ externalWorkbenchTitle }}</text>
              <text class="external-workbench-company">{{ externalCounterpartyLabel }}：{{ externalCompanyName }}</text>
              <text class="external-workbench-tip">业务范围和可执行动作均由 ERP 当前身份实时返回。</text>
            </view>
            <view class="external-workbench-scope">
              <text v-for="scope in externalBizTypeScope" :key="scope">{{ externalBizTypeScopeLabel(scope) }}</text>
              <text v-if="!externalBizTypeScope.length" class="muted">正在读取 ERP 身份范围</text>
            </view>
          </view>
          <scroll-view v-if="isInternalUser" scroll-x class="business-tab-scroll" :show-scrollbar="false">
            <view class="business-tab-list">
              <button
                v-for="item in statementTypeTabs"
                :key="item.value"
                :class="activeBizTypeTab === item.value ? 'type-tab active' : 'type-tab'"
                @click="selectStatementTypeTab(item.value)"
              >
                <text>{{ item.text }}</text>
              </button>
            </view>
          </scroll-view>
          <view class="query-toolbar">
            <button v-if="canGenerate" class="generate-btn" @click="openGenerate">
              <uni-icons type="plusempty" size="18" color="#ffffff" />
              <text>未对账明细</text>
            </button>
            <button :class="filterButtonActive ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterButtonActive ? '#2563eb' : '#64748b'" />
              <text>筛选</text>
              <text v-if="activeFilterCount" class="filter-count">{{ activeFilterCount }}</text>
            </button>
          </view>

          <scroll-view v-if="activeFilterTags.length" scroll-x class="active-filter-scroll" :show-scrollbar="false">
            <view class="active-filter-list">
              <button v-for="item in activeFilterTags" :key="item.key" @click="clearAppliedFilter(item.key)">
                <text>{{ item.label }}</text>
                <uni-icons type="closeempty" size="13" color="#2563eb" />
              </button>
            </view>
          </scroll-view>

          <view v-if="canLaunchReconcile && (launchCandidateOverviewLoading || launchCandidateGroups.length)" class="launch-overview">
            <view class="launch-overview-head">
              <view>
                <text>待发起对账单位</text>
                <text>数据来自 ERP 发起入口</text>
              </view>
            <button class="app-refresh-button" @click="loadLaunchCandidateOverview"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
            </view>
            <view v-if="launchCandidateOverviewLoading" class="loading-text">正在读取 ERP 候选...</view>
            <view v-else-if="!launchCandidateGroups.length" class="mini-empty">当前没有可发起的对账单位</view>
            <view v-else class="launch-overview-list">
              <view v-for="group in launchCandidateGroups" :key="group.key" class="launch-overview-card" @click="openLaunchCandidateGroup(group)">
                <view>
                  <text>{{ group.partnerName }}</text>
                  <text>{{ group.statementMonth }} · {{ group.typeLabels }}</text>
                </view>
                <view>
                  <text>{{ group.eligibleCount }}/{{ group.totalCount }} 条可发起</text>
                  <text>{{ currencyMoney(group.amountWithTax, group) }}</text>
                </view>
                <text>查看明细并发起 ›</text>
              </view>
            </view>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">对账单列表</text>
            </view>
          </view>
      </view>

      <view v-if="showEmpty" class="empty-card">
        <uni-icons type="folder" size="34" color="#94a3b8" />
        <text class="empty-title">暂无对账单</text>
        <text class="empty-desc">请调整搜索或筛选条件后重试</text>
      </view>

      <view v-else class="statement-list table-shell">
        <view class="statement-cards">
          <view
            v-for="(item, index) in rows"
            :key="`card-${rowKey(item, index)}`"
            :class="canOpenDetail(item) ? 'statement-card clickable' : 'statement-card'"
            @click="canOpenDetail(item) && openDetail(item)"
          >
            <view class="card-head">
              <view :class="['statement-icon', bizTypeClass(item.bizType)]"><text>{{ bizTypeShort(item.bizType) }}</text></view>
              <view class="card-main">
                <text class="card-title">{{ displayText(item.statementNo) }}</text>
                <text class="card-subtitle">{{ displayText(item.statementMonth) }} · {{ bizTypeText(item.bizType, item.bizTypeLabel) }}</text>
              </view>
              <view :class="statusClass(item.status)"><text>{{ statusText(item) }}</text></view>
            </view>

            <view class="metric-grid">
              <view class="metric-item primary"><text class="metric-value">{{ currencyMoney(item.amountWithTax, item) }}</text><text class="metric-label">结算基数</text></view>
              <view class="metric-item"><text class="metric-value">{{ statementBusinessAdjustmentText(item) }}</text><text class="metric-label">{{ isInternalUser ? '扣/补金额' : '客户扣/补' }}</text></view>
              <view class="metric-item"><text class="metric-value">{{ statementSettlementResultText(item) }}</text><text class="metric-label">本次结算</text></view>
            </view>

            <view class="info-grid">
              <view class="info-item"><text class="info-label">{{ isInternalUser ? '供应商/加工方' : externalCounterpartyLabel }}</text><text class="info-value">{{ partnerColumnValue(item) }}</text></view>
              <view class="info-item"><text class="info-label">流水数</text><text class="info-value">{{ displayText(item.ledgerCount, '0') }}</text></view>
              <view class="info-item"><text class="info-label">明细异常</text><text class="info-value">{{ displayText(item.detailExceptionCount, '0') }}</text></view>
              <view class="info-item"><text class="info-label">异议记录</text><text class="info-value">{{ displayText(item.disputeCount, '0') }}</text></view>
              <view v-if="isExternalUser" class="info-item"><text class="info-label">当前进度</text><text class="info-value">{{ externalRowProgressText(item) }}</text></view>
              <view class="info-item"><text class="info-label">归档状态</text><text class="info-value">{{ archiveStatusText(item) }}</text></view>
            </view>

            <view class="card-foot">
              <text class="foot-text">创建于 {{ dateTimeText(item.createdAt) }}</text>
              <view class="card-actions">
                <button v-if="canOpenScrapUsageCheck(item)" class="mini-btn ghost-btn" @click.stop="openScrapUsageCheck(item)">闲置核查</button>
                <button v-if="canOpenDetail(item)" class="mini-btn primary-soft-btn" @click.stop="openDetail(item)">明细</button>
                <button v-if="canExport(item)" class="mini-btn ghost-btn" @click.stop="exportStatement(item)">导出</button>
                <button v-if="canShowSupplierConfirmAction" class="mini-btn success-soft-btn" :disabled="!canSupplierConfirm(item)" @click.stop="confirmStatement(item)">确认</button>
                <button v-if="canShowSupplierDisputeAction" class="mini-btn warning-soft-btn" :disabled="!canSupplierDispute(item)" @click.stop="openDetail(item, { view: 'dispute' })">异议</button>
                <button v-if="canWithdrawPublication(item)" class="mini-btn ghost-btn" :disabled="withdrawSubmittingId === Number(item.id)" @click.stop="withdrawPublication(item)">{{ withdrawSubmittingId === Number(item.id) ? '撤回中...' : '撤回发布' }}</button>
                <button v-if="canShowCancelAction" class="mini-btn danger-soft-btn" :disabled="!canCancel(item)" @click.stop="cancelStatement(item)">作废</button>
              </view>
            </view>
          </view>
        </view>
        <scroll-view scroll-x class="statement-table-scroll" :show-scrollbar="true">
          <view class="statement-table">
            <view class="table-row table-head-row">
              <text class="table-cell statement-no">对账单号</text>
              <text class="table-cell month">月份</text>
              <text class="table-cell biz">业务类型</text>
              <text class="table-cell partner">{{ isInternalUser ? '供应商/加工方' : externalCounterpartyLabel }}</text>
              <text class="table-cell money">结算基数</text>
              <text class="table-cell money">{{ isInternalUser ? '扣/补金额' : '客户扣/补' }}</text>
              <text class="table-cell money">本次结算</text>
              <text class="table-cell num">流水数</text>
              <text class="table-cell num">明细异常</text>
              <text class="table-cell num">异议记录</text>
              <text class="table-cell status">状态</text>
              <text v-if="isExternalUser" class="table-cell progress">当前进度</text>
              <text class="table-cell archive">归档状态</text>
              <text class="table-cell created">创建时间</text>
              <text class="table-cell action">操作</text>
            </view>
            <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="table-row">
              <text class="table-cell statement-no link-text">{{ displayText(item.statementNo) }}</text>
              <text class="table-cell month">{{ displayText(item.statementMonth) }}</text>
              <text class="table-cell biz">{{ bizTypeText(item.bizType, item.bizTypeLabel) }}</text>
              <text class="table-cell partner">{{ partnerColumnValue(item) }}</text>
              <text class="table-cell money strong">{{ currencyMoney(item.amountWithTax, item) }}</text>
              <text class="table-cell money">{{ statementBusinessAdjustmentText(item) }}</text>
              <text class="table-cell money">{{ statementSettlementResultText(item) }}</text>
              <text class="table-cell num">{{ displayText(item.ledgerCount, '0') }}</text>
              <text class="table-cell num">{{ displayText(item.detailExceptionCount, '0') }}</text>
              <text class="table-cell num">{{ displayText(item.disputeCount, '0') }}</text>
              <view class="table-cell status"><view :class="statusClass(item.status)"><text>{{ statusText(item) }}</text></view></view>
              <text v-if="isExternalUser" class="table-cell progress">{{ externalRowProgressText(item) }}</text>
              <view class="table-cell archive archive-cell">
                <text>{{ archiveStatusText(item) }}</text>
                <text v-if="item.archivedAt" class="archive-time">{{ dateTimeText(item.archivedAt) }}</text>
              </view>
              <text class="table-cell created">{{ dateTimeText(item.createdAt) }}</text>
              <view class="table-cell action action-links">
                <text v-if="canOpenScrapUsageCheck(item)" @click.stop="openScrapUsageCheck(item)">闲置核查</text>
                <text v-if="canOpenDetail(item)" @click.stop="openDetail(item)">明细</text>
                <text v-if="canExport(item)" @click.stop="exportStatement(item)">导出</text>
                <button v-if="canShowSupplierConfirmAction" :class="['action-link-button', { 'muted-link': !canSupplierConfirm(item) }]" :disabled="!canSupplierConfirm(item)" @click.stop="confirmStatement(item)">确认</button>
                <button v-if="canShowSupplierDisputeAction" :class="['action-link-button', { 'muted-link': !canSupplierDispute(item) }]" :disabled="!canSupplierDispute(item)" @click.stop="openDetail(item, { view: 'dispute' })">异议</button>
                <text v-if="canWithdrawPublication(item)" :class="withdrawSubmittingId === Number(item.id) ? 'muted-link' : ''" @click.stop="withdrawPublication(item)">{{ withdrawSubmittingId === Number(item.id) ? '撤回中...' : '撤回对外发布' }}</text>
                <text v-if="canShowCancelAction" :class="canCancel(item) ? 'danger-link' : 'danger-link muted-link'" @click.stop="cancelStatement(item)">作废</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel filter-popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选对账单</text>
            <text class="popup-subtitle">按账期、伙伴、模具、来源单号和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="filter-scroll">
          <view class="field-block"><text class="label">对账进度</text><uni-data-checkbox v-model="filterDraft.lifecycleStage" mode="button" :localdata="lifecycleStageOptions" selected-color="#2563eb" /></view>
          <view v-if="!isInternalUser" class="field-block"><text class="label">业务类型</text><uni-data-checkbox v-model="filterDraft.bizType" mode="button" :localdata="filterBizTypeOptions" selected-color="#2563eb" /></view>
          <view class="field-block">
            <text class="label">账期月份</text>
            <view class="filter-month-control">
              <picker class="filter-month-picker" mode="date" fields="month" :value="filterMonthPickerValue" @change="selectFilterMonth">
                <view class="picker-field filter-month-field">
                  <text :class="filterDraft.statementMonth ? '' : 'picker-placeholder'">{{ filterDraft.statementMonth || '选择月份' }}</text>
                  <uni-icons type="calendar" size="17" color="#64748b" />
                </view>
              </picker>
              <button v-if="filterDraft.statementMonth" class="field-clear-btn" @click.stop="clearFilterMonth">
                <uni-icons type="closeempty" size="16" color="#64748b" />
              </button>
            </view>
          </view>
          <view v-if="isInternalUser" class="field-block"><text class="label">伙伴名称</text><uni-easyinput v-model="filterDraft.partnerName" placeholder="供应商/加工方名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">模具号</text><uni-easyinput v-model="filterDraft.moldNo" placeholder="请输入模具号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">来源单号</text><uni-easyinput v-model="filterDraft.sourceNo" placeholder="采购/发货/入库/退货单号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="filterDraft.status" mode="button" :localdata="statusOptions" selected-color="#2563eb" /></view>
        </scroll-view>
        <view class="filter-actions filter-footer">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detailStatement.statementNo, '对账单详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detailStatement.partnerName) }} · {{ statusText(detailStatement) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-summary">
            <view class="detail-money">
              <text>{{ amountText(detailStatement.amountWithTax) }}</text>
              <text>{{ isOutsourceDetail && !isInternalReviewScopedDetail ? '价税合计' : '结算基数' }}</text>
            </view>
            <view class="detail-summary-grid">
              <view><text>未税</text><text>{{ amountText(detailStatement.amountWithoutTax) }}</text></view>
              <view><text>税额</text><text>{{ amountText(detailStatement.taxAmount) }}</text></view>
              <view v-if="roundingEnabled(detailStatement)"><text>抹零</text><text>{{ amountText(statementRoundingAmount(detailStatement)) }}</text></view>
              <view><text>{{ isInternalUser ? '扣/补金额' : '客户扣/补' }}</text><text>{{ statementBusinessAdjustmentText(detailStatement) }}</text></view>
              <view><text>{{ isInternalUser ? '应付调整' : '应收调整' }}</text><text>{{ statementNetAdjustmentText(detailStatement) }}</text></view>
              <view><text>本次结算</text><text>{{ statementSettlementResultText(detailStatement) }}</text></view>
              <view class="wide"><text>金额口径</text><text>{{ statementAmountFormulaText(detailStatement) }}</text></view>
            </view>
          </view>

          <view v-if="!isInternalReviewScopedDetail && statementDisputeComparison.hasDispute" class="statement-dispute-alert">
            <view class="statement-dispute-head">
              <text>{{ statementDisputeComparison.scopeLabel }}</text>
              <text>{{ statementDisputeComparison.statusLabel }}</text>
            </view>
            <view v-if="statementDisputeComparison.hasAmount" class="statement-dispute-amounts">
              <text>调整前 {{ currencyMoney(statementDisputeComparison.beforeAmount, detailStatement) }}</text>
              <text>异议后 {{ currencyMoney(statementDisputeComparison.proposedAmount, detailStatement) }}</text>
              <text>当前对账 {{ currencyMoney(statementDisputeComparison.effectiveAmount, detailStatement) }}</text>
            </view>
            <text>{{ statementDisputeComparison.decisionText }}</text>
          </view>

          <view v-if="!isInternalReviewScopedDetail" class="detail-grid">
            <view class="detail-item"><text>账期</text><text>{{ displayText(detailStatement.statementMonth) }}</text></view>
            <view class="detail-item"><text>业务类型</text><text>{{ bizTypeText(detailStatement.bizType, detailStatement.bizTypeLabel) }}</text></view>
            <view class="detail-item"><text>伙伴</text><text>{{ displayText(detailStatement.partnerName) }}</text></view>
            <view class="detail-item"><text>模具号</text><text>{{ displayText(detailStatement.moldNo) }}</text></view>
            <view class="detail-item"><text>币种</text><text>{{ currencyName(detailStatement) }}</text></view>
            <view class="detail-item"><text>税率</text><text>{{ taxRateText(frozenConfigValue(detailStatement, 'taxRate', 'tax_rate')) }}</text></view>
            <view class="detail-item"><text>流水数</text><text>{{ displayText(detailStatement.ledgerCount, '0') }}</text></view>
            <view class="detail-item"><text>异常数</text><text>{{ displayText(detailStatement.exceptionCount, '0') }}</text></view>
            <view v-if="detailStatement.bizType === 'part_outsource'" class="detail-item wide"><text>本月分项</text><text>{{ statementPeriodSummary(detailStatement, 'currentMonth') }}</text></view>
            <view v-if="detailStatement.bizType === 'part_outsource'" class="detail-item wide"><text>上月带入</text><text>{{ statementPeriodSummary(detailStatement, 'carryover') }}</text></view>
            <view class="detail-item"><text>归档</text><text>{{ archiveStatusText(detailStatement) }}</text></view>
            <view v-if="detailStatement.archivedAt" class="detail-item"><text>归档时间</text><text>{{ dateTimeText(detailStatement.archivedAt) }}</text></view>
            <view v-if="detailStatement.assemblyStatusAtGeneration !== undefined && detailStatement.assemblyStatusAtGeneration !== null" class="detail-item"><text>生成时整件状态</text><text>{{ assemblyStatusText(detailStatement.assemblyStatusAtGeneration) }}</text></view>
            <view v-if="detailStatement.currentAssemblyStatus !== undefined && detailStatement.currentAssemblyStatus !== null" class="detail-item"><text>当前整件状态</text><text>{{ assemblyStatusText(detailStatement.currentAssemblyStatus) }}</text></view>
            <view class="detail-item"><text>创建时间</text><text>{{ dateTimeText(detailStatement.createdAt) }}</text></view>
            <view class="detail-item"><text>当前版本</text><text>{{ detailRevisionLabel }}</text></view>
            <view class="detail-item"><text>模板编码</text><text>{{ displayText(detailStatement.statementTemplateCode) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detailStatement.remark, '暂无备注') }}</text></view>
          </view>

          <view v-if="!isInternalReviewScopedDetail && detailConfigSnapshotVisible" class="detail-section detail-config-snapshot">
            <view class="detail-section-head">
              <text>生成时配置快照</text>
              <text>{{ displayText(detailPeriodValue(detailStatement, 'periodPolicyVersion', 'period_policy_version'), '后台未返回') }}</text>
            </view>
            <view class="config-snapshot-grid">
              <view><text>期间策略</text><text>{{ periodPolicyLabel(detailStatement) }}</text></view>
              <view><text>策略版本</text><text>{{ displayText(detailPeriodValue(detailStatement, 'periodPolicyVersion', 'period_policy_version'), '后台未返回') }}</text></view>
              <view><text>回溯月数</text><text>{{ lookbackMonthsText(detailPeriodValue(detailStatement, 'lookbackMonths', 'lookback_months'), '后台未返回') }}</text></view>
              <view><text>配置生效月份</text><text>{{ displayText(detailConfigValue(detailStatement, 'configEffectiveMonth', 'config_effective_month'), '后台未返回') }}</text></view>
              <view><text>业务时区</text><text>{{ displayText(detailConfigValue(detailStatement, 'timezone', 'time_zone'), '后台未返回') }}</text></view>
              <view><text>入库截止</text><text>{{ cutoffText(detailStatement) }}</text></view>
              <view><text>账期键</text><text>{{ periodScopeKeyText(detailStatement) }}</text></view>
              <view><text>含税口径</text><text>{{ taxIncludedText(detailConfigValue(detailStatement, 'taxIncluded', 'tax_included')) }}</text></view>
              <view><text>抹零规则</text><text>{{ enabledText(detailConfigValue(detailStatement, 'roundingEnabled', 'rounding_enabled')) }}</text></view>
              <view v-if="hasExclusionFacts(detailStatement)" class="wide"><text>排除原因</text><text>{{ exclusionReasonsText(detailStatement) }}</text></view>
            </view>
          </view>

          <button v-if="hasInternalApproval" class="approval-shortcut" @click="openApprovalFlow">
            <view>
              <text>审批流程</text>
              <text>{{ approvalCurrentNodeText }}</text>
            </view>
            <view>
              <text v-if="approvalNeedsAction">待我处理</text>
              <uni-icons type="right" size="18" color="#2563eb" />
            </view>
          </button>

          <view v-if="statementContinuation.readOnly || statementContinuation.staleTask" class="continuation-alert">
            <text>{{ statementContinuation.readOnly ? '当前仅可只读查看 ERP 最新版本' : '原任务已失效，已切换至 ERP 当前任务' }}</text>
            <text v-if="statementContinuation.requestedTaskId">原任务：{{ statementContinuation.requestedTaskId }}</text>
          </view>

          <view v-if="!isInternalReviewScopedDetail && linkedStatementExceptions.length" class="detail-section exception-section">
            <view class="exception-summary">
              <view>
                <text>关联异常 {{ linkedStatementExceptions.length }} 条</text>
                <text>已确认对账调整 {{ confirmedAdjustmentExceptions.length }} 条 · 合计 {{ currencyMoney(detailStatement.adjustmentAmount ?? detailStatement.adjustment_amount, detailStatement) }}</text>
              </view>
              <button @click="exceptionListExpanded = !exceptionListExpanded">
                <text>{{ exceptionListExpanded ? '收起异常' : '查看异常' }}</text>
                <uni-icons :type="exceptionListExpanded ? 'up' : 'down'" size="16" color="#b45309" />
              </button>
            </view>
            <view v-if="exceptionListExpanded" class="exception-list">
              <view v-for="exception in linkedStatementExceptions" :key="exception.id || exception.exceptionNo || exception.exception_no" class="exception-evidence-row">
                <view class="exception-row-head">
                  <view>
                    <text>{{ displayText(exception.exceptionNo || exception.exception_no, '异常单') }}</text>
                    <text>{{ displayText(exception.typeLabel || exception.type_label || exception.exceptionTypeLabel || exception.exception_type_label || exception.type, '异常') }}</text>
                  </view>
                  <text>{{ exceptionStatusText(exception) }}</text>
                </view>
                <view class="exception-row-facts">
                  <text v-if="exception.settlementAmount !== undefined || exception.settlement_amount !== undefined">影响金额 {{ currencyMoney(exception.settlementAmount ?? exception.settlement_amount, detailStatement) }}</text>
                  <text>证据 {{ exceptionEvidenceText(exception) }}</text>
                  <text>数量变更 {{ exceptionOrderChangeRows(exception).length }} 条</text>
                </view>
                <button class="exception-expand-btn" @click="toggleExceptionEvidence(exception, 'statement')">
                  {{ exceptionEvidenceExpanded(exception, 'statement') ? '收起证据' : '查看证据' }}
                </button>
                <template v-if="exceptionEvidenceExpanded(exception, 'statement')">
                  <text>数量变更：{{ exceptionOrderChangeText(exception) }}</text>
                  <view v-if="exceptionEvidenceItems(exception).length" class="exception-evidence-details">
                    <view v-for="(evidence, evidenceIndex) in exceptionEvidenceItems(exception)" :key="evidence.id || `${exception.id || 'exception'}-evidence-${evidenceIndex}`">
                      <text>{{ evidenceTypeText(evidence.evidenceType || evidence.evidence_type) }} · {{ evidenceSpeakerText(evidence.speakerType || evidence.speaker_type) }}</text>
                      <text>{{ evidenceTimeText(evidence.occurredAt || evidence.occurred_at || evidence.createdAt || evidence.created_at) }}</text>
                      <text>{{ evidenceContentText(evidence.content ?? evidence.contentSnapshot ?? evidence.content_snapshot) }}</text>
                      <text>附件 {{ evidenceAttachmentCount(evidence.attachmentIds || evidence.attachment_ids || evidence.attachments) }} 个</text>
                    </view>
                  </view>
                  <view v-if="exceptionOrderChangeRows(exception).length" class="exception-order-change-details">
                    <view v-for="(change, changeIndex) in exceptionOrderChangeRows(exception)" :key="change.id || change.quantityChangeRequestId || change.quantity_change_request_id || changeIndex">
                      <text>变更申请：{{ displayText(change.quantityChangeRequestId || change.quantity_change_request_id || change.changeNo || change.change_no) }}</text>
                      <text>变更前 {{ displayText(change.beforeQuantity ?? change.before_quantity) }} → 目标 {{ displayText(change.targetQuantity ?? change.target_quantity) }}</text>
                      <text>影响数量：{{ displayText(change.affectedQuantity ?? change.affected_quantity) }} · 关联协商：{{ displayText(change.negotiationId || change.negotiation_id) }}</text>
                    </view>
                  </view>
                  <view v-if="!exceptionEvidenceItems(exception).length && !exceptionOrderChangeRows(exception).length" class="exception-empty">该异常暂无可见协商证据</view>
                </template>
              </view>
            </view>
          </view>

          <view v-if="!isInternalReviewScopedDetail && isOutsourceDetail" class="outsource-summary-card">
            <view class="detail-section-head">
              <text>加工方对账单</text>
              <text>{{ outsourceCounterpartyName(detailStatement) }}</text>
            </view>
            <view class="detail-summary-grid outsource-summary-grid">
              <view><text>零件委外合计</text><text>{{ amountText(outsourceAmount(detailRows, 'part_outsource')) }}</text></view>
              <view><text>工序委外合计</text><text>{{ amountText(outsourceAmount(detailRows, 'process_outsource')) }}</text></view>
              <view><text>合计金额</text><text>{{ amountText(detailStatement.amountWithTax) }}</text></view>
              <view><text>开票金额</text><text>{{ amountText(detailStatement.invoiceAmount) }}</text></view>
            </view>
          </view>

          <view v-if="isInternalReviewScopedDetail" class="warehouse-reconcile-detail">
            <view class="warehouse-detail-head">
              <view>
                <text>{{ isWarehouseScopedDetail ? '仓库入库与退货核对' : '品质异常核对' }}</text>
                <text>{{ displayText(detailStatement.statementNo) }} · {{ displayText(detailStatement.partnerName) }} · {{ displayText(detailStatement.statementMonth) }}</text>
              </view>
              <view class="warehouse-detail-stats">
                <view v-if="isWarehouseScopedDetail"><text>入库</text><text>{{ warehouseDetailStats.inbound }}</text></view>
                <view v-if="isWarehouseScopedDetail"><text>退货</text><text>{{ warehouseDetailStats.returned }}</text></view>
                <view v-if="isQualityScopedDetail"><text>异常</text><text>{{ reviewScopedDetailRows.reduce((count, row) => count + Number(row.exceptionCount || 0), 0) }}</text></view>
                <view :class="warehouseDetailStats.pending ? 'pending' : ''"><text>待确认</text><text>{{ warehouseDetailStats.pending }}</text></view>
              </view>
            </view>
            <view v-for="(item, detailIndex) in detailRows" :key="`${item.id || item.ledgerNo || 'review-detail'}-${detailIndex}`" :class="isWarehouseScopedDetail && warehouseActionText(item) === '供应商退货' ? 'warehouse-detail-row returned' : 'warehouse-detail-row'">
              <view class="detail-row-head" @click="toggleInternalDetail(item, detailIndex)">
                <view><text class="detail-row-title">{{ displayText(item.ledgerNo) }}</text><text class="detail-row-subtitle">{{ isQualityScopedDetail ? qualityInspectionText(item) : warehouseActionText(item) }} · {{ dateTimeText(item.occurTime || item.occur_time) }}</text></view>
                <text class="warehouse-review-state">{{ internalDetailExpanded(item, detailIndex) ? '收起' : '展开' }} · {{ isQualityScopedDetail ? (hasDetailReviewForRole(item, 'quality') ? '已确认' : '待确认') : warehouseReviewText(item) }}</text>
              </view>
              <view v-if="internalDetailExpanded(item, detailIndex)" class="detail-row-extra">
                <text v-if="isWarehouseScopedDetail">入库/退货单：{{ displayText(item.returnNo || item.inboundNo, '待关联') }}</text>
                <text v-if="isQualityScopedDetail">质检单：{{ displayText(item.inspectionNo || item.qualityReferenceNo) }}</text>
                <text>模具/组装：{{ [item.moldNo, item.assemblyNo].filter(Boolean).join(' / ') || '-' }}</text>
                <text>物料/零件：{{ detailSubjectText(item) }}</text>
                <text>数量：{{ displayText(item.quantity, '0') }}{{ item.unit || '' }}</text>
                <text v-if="isQualityScopedDetail">异常类型：{{ displayText(item.qualityIssueLabel || item.quality_issue_label, '异常处理') }}</text>
                <text v-if="isQualityScopedDetail">异常数：{{ displayText(item.exceptionCount ?? item.exception_count, '0') }}</text>
                <text v-if="isQualityScopedDetail">价税合计：{{ amountText(item.amountWithTax) }}</text>
                <text v-if="isQualityScopedDetail">异常/扣款/责任：{{ qualityExceptionText(item) }}</text>
                <text>扣/补金额：{{ detailBusinessAdjustmentText(item) }}</text>
                <text>本次结算：{{ detailSettlementResultText(item) }}</text>
              </view>
              <view v-if="internalDetailExpanded(item, detailIndex)" class="detail-row-actions">
                <button v-if="canReviewDetailRow(item) && hasDetailReviewRecordForRole(item, approvalReviewRole)" @click="openDetailReview(item)">修改</button>
                <template v-else-if="canReviewDetailRow(item)">
                  <button :disabled="detailReviewSubmittingKey === `${item.id}:confirm`" @click="submitSingleDetailReview(item, true)">确认</button>
                  <button class="danger-outline-btn" :disabled="detailReviewSubmittingKey === `${item.id}:reject`" @click="submitSingleDetailReview(item, false)">驳回</button>
                </template>
              </view>
            </view>
          </view>

          <view v-if="isSupplierDetail && !isInternalReviewScopedDetail" class="detail-section formal-statement-detail">
            <view class="detail-section-head"><text>供应商正式对账明细</text><text>{{ detailRows.length }} 条</text></view>
            <view class="detail-summary-grid">
              <view><text>未税金额</text><text>{{ amountText(detailStatement.amountWithoutTax) }}</text></view>
              <view><text>税额</text><text>{{ amountText(detailStatement.taxAmount) }}</text></view>
              <view><text>价税合计</text><text>{{ amountText(detailStatement.amountWithTax) }}</text></view>
              <view><text>本次结算</text><text>{{ statementSettlementResultText(detailStatement) }}</text></view>
            </view>
            <view v-for="(item, detailIndex) in detailRows" :key="`formal-${item.id || item.ledgerNo || detailIndex}`" :class="['detail-row-card', { adjusted: detailHasAdjustment(item) }]">
              <view class="detail-row-head"><view><text class="detail-row-title">{{ detailSubjectText(item) }}</text><text class="detail-row-subtitle">{{ displayText(item.ledgerNo) }}</text></view><view class="detail-row-amounts"><text v-if="detailHasAdjustment(item)" class="original-amount">结算基数 {{ amountText(detailOriginalAmount(item)) }}</text><text class="detail-row-money">{{ detailSettlementResultText(item) }}</text></view></view>
              <view class="detail-row-info"><text>数量 {{ displayText(item.quantity, '0') }}{{ item.unit || '' }}</text><text>单价 {{ amountText(item.unitPrice) }}</text><text>结算基数 {{ amountText(item.amountWithTax) }}</text><text>{{ detailBusinessAdjustmentText(item) }}</text></view>
              <view v-if="detailStatement.bizType === 'material'" class="detail-row-extra"><text>总重量：{{ weightText(item.totalWeight ?? item.total_weight) }}</text><text>入库实际重量：{{ weightText(item.actualWeight ?? item.actual_weight) }}</text><text>重量差异：{{ signedWeightText(item.weightDifference ?? item.weight_difference) }}</text></view>
              <view v-if="detailDisputeComparison(item)?.hasDispute" class="line-dispute-comparison">
                <view><text>{{ detailDisputeComparison(item).statusLabel }}</text><text>{{ detailDisputeComparison(item).reason || '未填写单条说明' }}</text></view>
                <view v-if="detailDisputeComparison(item).hasAmount">
                  <text>调整前 {{ amountText(detailDisputeComparison(item).originalAmount) }}</text>
                  <text>异议后 {{ amountText(detailDisputeComparison(item).proposedAmount) }}</text>
                  <text>当前对账 {{ amountText(detailDisputeComparison(item).effectiveAmount) }}</text>
                </view>
              </view>
              <view class="detail-row-extra"><text>采购单：{{ displayText(item.purchaseOrderNo) }}</text><text>发货单：{{ displayText(item.deliveryNo) }}</text><text>入库/退货单：{{ displayText(item.inboundNo || item.returnNo) }}</text><text>质检单：{{ displayText(item.inspectionNo) }}</text><text>税务校验：{{ taxPolicyStatusText(item.taxPolicyCheckStatus) }}</text></view>
              <text class="detail-row-evidence">异常单：{{ detailExceptionSummary(item) }}</text>
              <text v-if="isInternalUser" class="detail-row-review-summary">角色备注：{{ reviewSummaryText(item) }}</text>
              <text class="detail-row-chain">{{ sourceDocumentText(item) }}</text>
              <view class="detail-row-actions">
                <button class="chain-link-btn" @click="openDetailDocumentChain(item)">查看单据链</button>
                <button v-if="canReviewDetailRow(item) && hasDetailReviewRecordForRole(item, approvalReviewRole)" @click="openDetailReview(item)">修改</button>
                <template v-else-if="canReviewDetailRow(item)">
                  <button :disabled="detailReviewSubmittingKey === `${item.id}:confirm`" @click="submitSingleDetailReview(item, true)">确认</button>
                  <button class="danger-outline-btn" :disabled="detailReviewSubmittingKey === `${item.id}:reject`" @click="submitSingleDetailReview(item, false)">驳回</button>
                </template>
              </view>
            </view>
            <view class="formal-footer-grid">
              <view><text>结算基数</text><text>{{ amountText(detailStatement.amountWithTax) }}</text></view>
              <view v-if="roundingEnabled(detailStatement)"><text>抹零</text><text>{{ amountText(statementRoundingAmount(detailStatement)) }}</text></view>
              <view><text>{{ isInternalUser ? '扣/补金额' : '客户扣/补' }}</text><text>{{ statementBusinessAdjustmentText(detailStatement) }}</text></view>
              <view><text>金额合计</text><text>{{ statementSettlementResultText(detailStatement) }}</text></view>
            </view>
            <view class="signature-grid">
              <view v-for="label in supplierSignatureLabels" :key="`supplier-signature-${label}`"><text>{{ label }}</text><text>{{ signatureName(label) || '待签署' }}</text></view>
            </view>
          </view>

          <view v-if="isOutsourceDetail && !isInternalReviewScopedDetail" class="detail-section formal-statement-detail">
            <view class="detail-section-head"><text>委外正式对账明细</text><text>{{ detailRows.length }} 条</text></view>
            <view v-for="(item, detailIndex) in detailRows" :key="`outsource-${item.id || item.ledgerNo || detailIndex}`" :class="['detail-row-card', { adjusted: detailHasAdjustment(item) }]">
              <view class="detail-row-head"><view><text class="detail-row-title">{{ detailSubjectText(item) }}</text><text class="detail-row-subtitle">{{ bizTypeText(item.purchaseType || item.bizType, item.purchaseTypeLabel || item.bizTypeLabel) }}</text></view><view class="detail-row-amounts"><text v-if="detailHasAdjustment(item)" class="original-amount">结算基数 {{ amountText(detailOriginalAmount(item)) }}</text><text class="detail-row-money">{{ detailSettlementResultText(item) }}</text></view></view>
              <view class="detail-row-info"><text>模具 {{ displayText(item.moldNo) }}</text><text>项目 {{ displayText(item.projectNo) }}</text><text>数量 {{ displayText(item.quantity, '0') }}{{ item.unit || '' }}</text><text>委外单：{{ displayText(item.outsourceOrderNo) }}</text></view>
              <view class="detail-row-extra"><text>本月分项 {{ statementPeriodSummary(item, 'currentMonth') }}</text><text>上月带入 {{ statementPeriodSummary(item, 'carryover') }}</text><text>税率：{{ taxRateText(item.taxRate) }}</text></view>
              <view v-if="detailDisputeComparison(item)?.hasDispute" class="line-dispute-comparison">
                <view><text>{{ detailDisputeComparison(item).statusLabel }}</text><text>{{ detailDisputeComparison(item).reason || '未填写单条说明' }}</text></view>
                <view v-if="detailDisputeComparison(item).hasAmount">
                  <text>调整前 {{ amountText(detailDisputeComparison(item).originalAmount) }}</text>
                  <text>异议后 {{ amountText(detailDisputeComparison(item).proposedAmount) }}</text>
                  <text>当前对账 {{ amountText(detailDisputeComparison(item).effectiveAmount) }}</text>
                </view>
              </view>
              <view class="detail-row-extra"><text>发货单：{{ displayText(item.deliveryNo) }}</text><text>入库/退货单：{{ displayText(item.inboundNo || item.returnNo) }}</text><text>质检单：{{ displayText(item.inspectionNo) }}</text><text>异常单：{{ detailExceptionSummary(item) }}</text><text>税务校验：{{ taxPolicyStatusText(item.taxPolicyCheckStatus) }}</text></view>
              <text v-if="isInternalUser" class="detail-row-review-summary">角色备注：{{ reviewSummaryText(item) }}</text>
              <view class="detail-row-actions">
                <button class="chain-link-btn" @click="openDetailDocumentChain(item)">查看单据链</button>
                <button v-if="canReviewDetailRow(item) && hasDetailReviewRecordForRole(item, approvalReviewRole)" @click="openDetailReview(item)">修改</button>
                <template v-else-if="canReviewDetailRow(item)">
                  <button :disabled="detailReviewSubmittingKey === `${item.id}:confirm`" @click="submitSingleDetailReview(item, true)">确认</button>
                  <button class="danger-outline-btn" :disabled="detailReviewSubmittingKey === `${item.id}:reject`" @click="submitSingleDetailReview(item, false)">驳回</button>
                </template>
              </view>
            </view>
            <view class="formal-footer-grid">
              <view v-for="item in outsourceFooterRows(detailRows, detailStatement)" :key="`outsource-footer-${item.label}`"><text>{{ item.label }}</text><text>{{ amountText(item.amount, detailStatement) }}</text></view>
            </view>
            <view class="signature-grid">
              <view v-for="label in outsourceSignatureLabels" :key="`outsource-signature-${label}`"><text>{{ label }}</text><text>{{ signatureName(label) || '待签署' }}</text></view>
            </view>
          </view>

          <view v-if="!isInternalReviewScopedDetail && !isSupplierDetail && !isOutsourceDetail" class="detail-section">
            <view class="detail-section-head">
              <text>对账明细</text>
              <text>{{ detailRows.length }} 条</text>
            </view>
            <view v-if="detailLoading" class="loading-text">正在加载明细...</view>
            <view v-else-if="!detailRows.length" class="mini-empty">暂无明细</view>
            <view v-for="(item, detailIndex) in detailRows" :key="`${item.id || item.ledgerNo || 'detail'}-${detailIndex}`" :class="detailHasAdjustment(item) ? 'detail-row-card adjusted' : 'detail-row-card'">
              <view class="detail-row-head">
                <view>
                  <text class="detail-row-title">{{ displayText(item.ledgerNo || item.sourceChainText, '未维护流水号') }}</text>
                  <text class="detail-row-subtitle">{{ detailSubjectText(item) }} · {{ displayText(item.businessActionLabel || item.businessAction) }}</text>
                </view>
                <view class="detail-row-amounts">
                  <text v-if="detailHasAdjustment(item)" class="original-amount">{{ amountText(detailOriginalAmount(item)) }}</text>
                  <text class="detail-row-money">{{ amountText(detailFinalAmount(item)) }}</text>
                </view>
              </view>
              <view v-if="detailDisputeComparison(item)" class="line-dispute-comparison">
                <view><text>{{ detailDisputeComparison(item).statusLabel }}</text><text>{{ detailDisputeComparison(item).reason || '未填写单条说明' }}</text></view>
                <view v-if="detailDisputeComparison(item).hasAmount">
                  <text>调整前 {{ amountText(detailDisputeComparison(item).originalAmount) }}</text>
                  <text>异议后 {{ amountText(detailDisputeComparison(item).proposedAmount) }}</text>
                  <text>当前对账 {{ amountText(detailDisputeComparison(item).effectiveAmount) }}</text>
                </view>
              </view>
              <view class="detail-row-info">
                <text>数量 {{ displayText(item.quantity, '0') }}{{ item.unit || '' }}</text>
                <text>单价 {{ amountText(item.unitPrice) }}</text>
                <text>{{ bizTypeText(item.purchaseType || item.bizType, item.purchaseTypeLabel || item.bizTypeLabel) }}</text>
              </view>
              <view class="detail-row-extra">
                <text>订单号：{{ displayText(item.outsourceOrderNo || item.purchaseOrderNo || item.deliveryNo || item.inboundNo || item.returnNo || item.ledgerNo) }}</text>
                <text v-if="item.projectNo || item.partNo">项目/零件：{{ [item.projectNo, item.partNo].filter(Boolean).join(' / ') }}</text>
                <text v-if="item.sourceMonth">来源月份：{{ item.sourceMonth }} · {{ periodInclusionBasisText(item, detailStatement.statementMonth) }}</text>
                <text v-if="approvalReviewRole === 'quality'">质检与数量：{{ qualityInspectionText(item) }}</text>
                <text v-if="approvalReviewRole === 'quality'" class="quality-exception-text">异常/扣款/责任：{{ qualityExceptionText(item) }}</text>
                <text>未税：{{ amountText(item.amountWithoutTax) }}</text>
                <text>税额：{{ amountText(item.taxAmount) }}</text>
                <text>含税口径：{{ taxIncludedText(item.taxIncluded) }}</text>
                <text>税率：{{ taxRateText(item.taxRate) }}</text>
                <text>税务校验：{{ taxPolicyStatusText(item.taxPolicyCheckStatus) }}</text>
              </view>
              <view v-if="exceptionsForDetail(item).length" class="exception-reference-list">
                <view v-for="exception in exceptionsForDetail(item)" :key="exception.id || exception.exceptionNo || exception.exception_no" class="exception-reference-row">
                  <view>
                    <text>{{ displayText(exception.exceptionNo || exception.exception_no, '异常单') }} · {{ exceptionStatusText(exception) }}</text>
                    <text>证据 {{ exceptionEvidenceText(exception) }} · 数量变更 {{ exceptionOrderChangeRows(exception).length }} 条</text>
                  </view>
                  <button @click="toggleExceptionEvidence(exception, `detail-${item.id || item.ledgerId || item.ledger_id || 'row'}`)">
                    {{ exceptionEvidenceExpanded(exception, `detail-${item.id || item.ledgerId || item.ledger_id || 'row'}`) ? '收起' : '证据' }}
                  </button>
                  <view v-if="exceptionEvidenceExpanded(exception, `detail-${item.id || item.ledgerId || item.ledger_id || 'row'}`)" class="exception-reference-detail">
                    <text>数量变更：{{ exceptionOrderChangeText(exception) }}</text>
                    <view v-for="(evidence, evidenceIndex) in exceptionEvidenceItems(exception)" :key="evidence.id || `${exception.id || 'exception'}-row-evidence-${evidenceIndex}`">
                      <text>{{ evidenceTypeText(evidence.evidenceType || evidence.evidence_type) }} · {{ evidenceSpeakerText(evidence.speakerType || evidence.speaker_type) }} · {{ evidenceTimeText(evidence.occurredAt || evidence.occurred_at || evidence.createdAt || evidence.created_at) }}</text>
                      <text>{{ evidenceContentText(evidence.content ?? evidence.contentSnapshot ?? evidence.content_snapshot) }} · 附件 {{ evidenceAttachmentCount(evidence.attachmentIds || evidence.attachment_ids || evidence.attachments) }} 个</text>
                    </view>
                    <view v-for="(change, changeIndex) in exceptionOrderChangeRows(exception)" :key="change.id || change.quantityChangeRequestId || change.quantity_change_request_id || changeIndex">
                      <text>变更前 {{ displayText(change.beforeQuantity ?? change.before_quantity) }} → 目标 {{ displayText(change.targetQuantity ?? change.target_quantity) }}</text>
                      <text>影响数量：{{ displayText(change.affectedQuantity ?? change.affected_quantity) }} · 关联协商：{{ displayText(change.negotiationId || change.negotiation_id) }}</text>
                    </view>
                  </view>
                </view>
              </view>
              <text v-if="item.taxPolicyCheckMessage" class="tax-policy-message">{{ item.taxPolicyCheckMessage }}</text>
              <text class="detail-row-chain">{{ sourceDocumentText(item) }}</text>
              <view class="detail-row-actions">
                <button @click="openDetailDocumentChain(item)">查看单据链</button>
                <button v-if="canReviewDetailRow(item) && hasDetailReviewRecordForRole(item, approvalReviewRole)" @click="openDetailReview(item)">修改</button>
                <template v-else-if="canReviewDetailRow(item)">
                  <button :disabled="detailReviewSubmittingKey === `${item.id}:confirm`" @click="submitSingleDetailReview(item, true)">确认</button>
                  <button class="danger-outline-btn" :disabled="detailReviewSubmittingKey === `${item.id}:reject`" @click="submitSingleDetailReview(item, false)">驳回</button>
                </template>
              </view>
            </view>
          </view>

          <view v-if="isInternalUser && (erpTimelineEvents.length || approvalFlowNodes.length)" class="detail-section">
            <view class="detail-section-head"><text>审批流程</text><text>{{ approvalFlowNodes.length || erpTimelineEvents.length }} 个节点</text></view>
            <view v-for="(group, groupIndex) in approvalFlowGroups" :key="group.key" class="approval-phase">
              <view class="approval-phase-head"><text>{{ approvalGroupName(group) }}</text><text>{{ group.parallel ? '并行阶段' : '串行阶段' }}</text></view>
              <view v-for="(node, nodeIndex) in group.nodes" :key="`${approvalNodeCode(node) || nodeIndex}-${nodeIndex}`" class="timeline-node">
                <text>{{ groupIndex + 1 }}{{ group.nodes.length > 1 ? `.${nodeIndex + 1}` : '' }}</text>
                <view>
                  <text>{{ approvalNodeName(node) }}</text>
                  <text>{{ approvalNodePersonText(node) }} · {{ approvalNodeStateLabel(node) }}</text>
                  <text v-if="approvalNodeTimeText(node)">{{ approvalNodeTimeText(node) }}</text>
                  <text v-if="approvalNodeComment(node)">{{ approvalNodeComment(node) }}</text>
                </view>
              </view>
            </view>
          </view>

          <view v-if="hasInternalApproval" class="detail-section workflow-action-section">
            <view class="detail-section-head"><text>当前节点处理</text><text>{{ approvalReviewRoleLabel }}</text></view>
            <text v-if="workflowRevisionMismatch" class="workflow-warning">ERP 任务版本与对账单版本不一致，请刷新后再处理。</text>
            <text v-else-if="approvalMissingReviewRows.length" class="workflow-warning">请先完成 {{ approvalReviewRoleLabel }} 明细确认：{{ approvalMissingReviewRows.length }} 条未确认</text>
            <button v-if="canReviewApprovalDetails && approvalUnreviewedRows.length" class="ghost-btn" :disabled="approvalReviewBatchSaving" @click="confirmAllApprovalReviewRows">
              {{ approvalReviewBatchSaving ? '确认中...' : `全部确认（${approvalUnreviewedRows.length}）` }}
            </button>
            <uni-easyinput v-if="hasWorkflowActionPanel" v-model="workflowApproveComment" type="textarea" placeholder="审批意见；驳回时必填" :input-border="false" :styles="inputStyles" />
            <view class="workflow-actions">
              <template v-if="canHandleDispute">
                <button class="primary-btn" :disabled="workflowSubmitting" @click="handleInternalDispute('accept')">同意异议</button>
                <button class="danger-outline-btn" :disabled="workflowSubmitting" @click="handleInternalDispute('reject')">不同意异议</button>
              </template>
              <template v-else>
                <button v-if="canPerformWorkflowAction('approve')" class="primary-btn" :disabled="workflowSubmitting" @click="handleWorkflowApproval('approve')">{{ workflowApproveButtonText }}</button>
                <button v-if="canPerformWorkflowAction('reject')" class="danger-outline-btn" :disabled="workflowSubmitting" @click="handleWorkflowApproval('reject')">{{ workflowRejectButtonText }}</button>
              </template>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canWithdrawPublication(detailStatement)" class="danger-outline-btn action-btn" :disabled="withdrawSubmittingId === Number(detailStatement.id)" @click="withdrawPublication(detailStatement)">{{ withdrawSubmittingId === Number(detailStatement.id) ? '撤回中...' : '撤回对外发布' }}</button>
          <button v-if="canSupplierConfirm(detailStatement)" class="primary-btn action-btn" @click="confirmStatement(detailStatement)">确认无异议</button>
          <button v-if="canSupplierDispute(detailStatement)" class="danger-outline-btn action-btn" @click="openDispute">提出异议</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="generatePopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel generate-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">生成对账单</text>
            <text class="popup-subtitle">先预览待对账流水，确认无误后再正式生成</text>
          </view>
          <button class="popup-close" @click="closeGenerate"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="generate-scroll" :show-scrollbar="false">
          <view class="field-block"><text class="label required-label">月份</text><picker mode="selector" :range="candidateMonthOptions" :value="candidateMonthIndex" @change="selectGenerateMonth"><view class="picker-field">{{ candidateMonthLabel(generateForm.statementMonth) || '选择月份' }}</view></picker></view>
          <view class="field-block"><text class="label required-label">业务类型</text><picker mode="selector" :range="generateBizTypes" range-key="text" :value="generateBizTypeIndex" @change="selectGenerateBizType"><view class="picker-field">{{ generateBizTypes[generateBizTypeIndex]?.text || '选择业务类型' }}</view></picker></view>
          <view class="field-block">
            <text class="label required-label">供应商/加工方</text>
            <button class="selector-button" @click="openCandidateSelector('partner')">
              <view><text>{{ generateForm.partnerName || '选择供应商/加工方' }}</text><text v-if="selectedGeneratePartnerCode">{{ selectedGeneratePartnerCode }}</text></view>
              <uni-icons type="right" size="17" color="#94a3b8" />
            </button>
          </view>
          <view class="field-block"><text class="label required-label">发起口径</text><uni-data-checkbox v-model="generateForm.scopeType" mode="button" :localdata="scopeTypeOptions" selected-color="#2563eb" @change="handleCandidateScopeChange" /></view>
          <view class="field-block">
            <text :class="generateForm.scopeType === 'mold_batch' ? 'label required-label' : 'label'">模具</text>
            <button class="selector-button" @click="openCandidateSelector('mold')">
              <view><text>{{ selectedMold?.moldNo || (generateForm.scopeType === 'mold_batch' ? '选择模具' : '全部模具') }}</text><text v-if="selectedMold?.projectNo">项目 {{ selectedMold.projectNo }}</text></view>
              <uni-icons type="right" size="17" color="#94a3b8" />
            </button>
          </view>
          <template v-if="showCandidateAssemblyFields">
            <view class="field-block">
              <text :class="generateForm.scopeType === 'mold_batch' ? 'label required-label' : 'label'">组装单</text>
              <button class="selector-button" :disabled="!candidateFilters.moldId" @click="openCandidateSelector('assembly')">
                <view><text>{{ selectedAssembly?.assemblyNo || (candidateFilters.moldId ? '选择组装单' : '请先选择模具') }}</text><text v-if="selectedAssembly?.projectNo">项目 {{ selectedAssembly.projectNo }}</text></view>
                <uni-icons type="right" size="17" color="#94a3b8" />
              </button>
            </view>
            <view v-if="showCandidateAssemblyStatus" class="field-block"><text class="label">组装状态</text><picker mode="selector" :range="assemblyStatusOptions" range-key="text" :value="assemblyStatusIndex" @change="selectAssemblyStatus"><view class="picker-field">{{ selectedAssemblyStatus?.text || '全部状态' }}</view></picker></view>
          </template>
          <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="generateForm.remark" type="textarea" placeholder="可不填" :input-border="false" :styles="inputStyles" /></view>

          <view class="filter-actions candidate-actions">
            <button class="ghost-btn action-btn" @click="resetCandidateFilters">重置筛选</button>
            <button class="primary-btn action-btn" :disabled="candidateLoading" @click="loadCandidates">{{ candidateLoading ? '查询中...' : '查询未对账明细' }}</button>
          </view>
          <view class="candidate-rule">
            <text>{{ monthlyScopeLabel }}</text>
            <text>{{ candidatePeriodRuleText }}</text>
            <text>扣款从供应商本次对账金额中扣除，补价增加供应商本次对账金额；本次应付 = 结算基数 - 扣款 + 补价 - 抹零。</text>
          </view>
          <view class="candidate-selection-summary">
            <text>已选流水 {{ selectedCandidateLedgerIds.length }} 条（{{ selectedCandidateRows.length }} 个候选）</text>
            <text>数量 {{ candidateSelectedQuantity }} · 结算基数 {{ candidateCurrencyMoney(candidateSelectedBaseAmount) }} · {{ candidateSelectedAdjustmentText }} · {{ candidateSettlementResultText(candidateSelectedSettlementAmount) }}</text>
            <button v-if="selectableCandidateRows.length" @click="toggleAllCandidates">{{ allCandidatesSelected ? '取消全选' : `全选已加载可发起（${selectableCandidateRows.length}）` }}</button>
            <button v-if="candidateHasMore" :disabled="candidateLoadingMore" @click="selectAllCandidatePages">{{ candidateLoadingMore ? '读取全部中...' : '读取并全选全部可发起' }}</button>
          </view>
          <view v-if="candidateLoading" class="loading-text">正在加载 ERP 未对账明细...</view>
          <view v-else-if="!candidateRows.length" class="mini-empty">请查询未对账明细</view>
          <view v-else class="candidate-list">
            <view v-for="(row, index) in candidateRows" :key="`${row.ledgerId || row.id || 'candidate'}-${index}`" :class="candidateSelected(row) ? 'candidate-card selected' : row.eligible === true ? 'candidate-card' : 'candidate-card blocked'" @click="toggleCandidate(row)">
              <view class="candidate-card-head">
                <text>{{ candidateSelected(row) ? '☑' : row.eligible === true ? '□' : '×' }}</text>
                <view><text>{{ displayText(row.ledgerNo) }}</text><text>{{ candidatePartnerFullName(row) }}</text></view>
                <view class="candidate-head-amount" :title="candidateAmountTitle(row)"><text>本次结算</text><text>{{ candidateSettlementResultText(candidateSettlementAmount(row), row) }}</text></view>
              </view>
              <view class="candidate-status-row">
                <text :class="candidateIsReturn(row) ? 'candidate-status danger' : 'candidate-status success'">{{ reconcileCandidateActionText(row) }}</text>
                <text v-if="showCandidateQualityGate" :class="candidateQualityStatusText(row) === '已放行' ? 'candidate-status success' : 'candidate-status warning'">{{ candidateQualityStatusText(row) }}</text>
                <text :class="row.eligible === true ? 'candidate-status primary' : 'candidate-status danger'">{{ row.eligible === true ? '可发起' : '已阻断' }}</text>
              </view>
              <text>{{ candidateBusinessMeta(row) }}</text>
              <text>{{ candidateSubjectText(row) }} · 数量 {{ reconcileCandidateSignedValue(row, 'quantity') }}</text>
              <text v-if="generateForm.bizType === 'material'">总重量 {{ weightText(row.totalWeight ?? row.total_weight) }} · 入库实际重量 {{ weightText(row.actualWeight ?? row.actual_weight) }} · 重量差异 {{ signedWeightText(row.weightDifference ?? row.weight_difference) }}</text>
              <text>{{ generateForm.bizType === 'material' ? '项目/模具' : '项目/模具/组装单' }}：{{ candidateScopeText(row) }}</text>
              <text>含税单价：{{ currencyMoney(row.unitPrice, row) }}</text>
              <text v-if="showCandidateAssemblyStatus">组装状态：{{ assemblyStatusText(row.assemblyStatus ?? row.assembly_status) }}</text>
              <view class="candidate-money-row"><text>结算基数 {{ currencyMoney(reconcileCandidateSignedValue(row, 'amountWithTax'), row) }}</text><text>{{ candidateBusinessAdjustmentText(row) }}</text></view>
              <text v-if="showCandidateQualityGate">品质放行：{{ candidateQualityStatusText(row) }}{{ candidateQualityConfirmationText(row) }}</text>
              <text>异常 {{ displayText(row.exceptionCount ?? row.exception_count, '0') }} 条 · 未解决 {{ displayText(row.unresolvedSettlementExceptionCount ?? row.unresolved_settlement_exception_count, '0') }} 条</text>
              <text v-if="showCandidateCarryoverFields">{{ periodInclusionText(row) }}</text>
              <text v-if="showCandidateCarryoverFields">{{ periodInclusionBasisText(row, generateForm.statementMonth) }}</text>
              <text v-if="row.eligible !== true" class="candidate-block-reason">{{ candidateBlockedReason(row) }}</text>
              <view class="candidate-card-actions">
                <button @click.stop="toggleCandidateBreakdown(row)">{{ candidateBreakdownExpanded(row) ? '收起构成' : '查看构成' }}</button>
                <button @click.stop="openCandidateDocumentChain(row)">查看单据链</button>
              </view>
              <view v-if="candidateBreakdownExpanded(row)" class="candidate-breakdown">
                <view v-for="item in candidateSettlementBreakdown(row)" :key="item.label"><text>{{ item.label }}</text><text>{{ item.value }}</text></view>
              </view>
            </view>
            <button v-if="candidateHasMore" class="ghost-btn candidate-load-more" :disabled="candidateLoadingMore" @click="loadMoreCandidates">
              {{ candidateLoadingMore ? '加载中...' : `加载更多（已加载 ${candidateRows.length}/${candidateTotal}）` }}
            </button>
          </view>

          <view v-if="showCandidateQualityGate && candidatePendingQualityCount" class="candidate-gate-alert">
            当前有 {{ candidatePendingQualityCount }} 条零件委外流水尚未品质放行，请由品质在组装校验页完成放行。
          </view>

          <view class="approval-picker-section">
            <view class="approval-picker-head">
              <view>
                <text class="label">内部审批流程</text>
                <text class="approval-picker-summary">{{ approvalLaunchConfig ? `${approvalLaunchNodes.length} 个节点` : '按需读取' }}</text>
              </view>
              <button :disabled="approvalLaunchLoading" @click="toggleLaunchApprovalFlow">
                <uni-icons type="eye" size="16" color="#2563eb" />
                <text>{{ approvalLaunchLoading ? '读取中...' : approvalLaunchVisible ? '收起' : '查看' }}</text>
              </button>
            </view>
            <template v-if="approvalLaunchVisible">
              <view v-if="approvalLaunchLoading" class="approval-picker-state">
                <uni-icons type="spinner-cycle" size="22" color="#2563eb" />
                <text>正在读取审批流程...</text>
              </view>
              <view v-else-if="approvalLaunchNodes.length" class="approval-picker-list">
                <view class="approval-parallel-grid">
                  <view v-for="node in approvalParallelLaunchNodes" :key="launchNodeCode(node)" class="approval-picker-item">
                    <text class="approval-picker-label">{{ launchNodeName(node) }}</text>
                    <view class="picker-field approval-picker-field"><text>{{ launchNodePeopleText(node) }}</text></view>
                    <text class="approval-picker-meta">由 ERP 流程定义自动分配</text>
                  </view>
                </view>
                <view v-if="approvalParallelLaunchNodes.length && approvalSerialLaunchNodes.length" class="approval-picker-arrow">
                  <view></view><text>并行确认后进入下一步</text><view></view>
                </view>
                <view v-for="node in approvalSerialLaunchNodes" :key="launchNodeCode(node)" class="approval-picker-item serial">
                  <text class="approval-picker-label">{{ launchNodeName(node) }}</text>
                  <view class="picker-field approval-picker-field"><text>{{ launchNodePeopleText(node) }}</text></view>
                  <text class="approval-picker-meta">由 ERP 流程定义自动分配</text>
                </view>
              </view>
              <view v-else class="approval-picker-state error">
                <uni-icons type="info" size="22" color="#dc2626" />
                <text>未读取到采购对账审批模板，请检查流程定义</text>
              </view>
            </template>
          </view>

          <view class="generate-tip">
            <view class="generate-tip-icon">
              <uni-icons type="info-filled" size="16" color="#d97706" />
            </view>
            <view class="generate-tip-copy">
              <text class="generate-tip-title">生成说明</text>
              <text class="generate-tip-desc">仅 ERP 标记为可发起的流水允许勾选；预览与生成使用相同 ledgerIds 和幂等键</text>
            </view>
          </view>
        </scroll-view>
        <view class="candidate-sticky-footer">
          <button class="candidate-sticky-summary" @click="candidateSummaryExpanded = !candidateSummaryExpanded">
            <view><text>已选 {{ selectedCandidateLedgerIds.length }} 条流水</text><text>{{ candidateSettlementResultText(candidateSelectedSettlementAmount) }}</text></view>
            <uni-icons :type="candidateSummaryExpanded ? 'down' : 'up'" size="17" color="#2563eb" />
          </button>
          <view v-if="candidateSummaryExpanded" class="candidate-sticky-detail">
            <text>候选 {{ selectedCandidateRows.length }} 个 · 数量 {{ candidateSelectedQuantity }}</text>
            <text>结算基数 {{ candidateCurrencyMoney(candidateSelectedBaseAmount) }} · {{ candidateSelectedAdjustmentText }}</text>
            <view><button v-if="selectableCandidateRows.length" @click="toggleAllCandidates">{{ allCandidatesSelected ? '取消全选' : '全选已加载' }}</button><button v-if="candidateHasMore" :disabled="candidateLoadingMore" @click="selectAllCandidatePages">全选全部可发起</button></view>
          </view>
          <text v-if="candidatePreviewDisabledReason" class="candidate-action-hint">{{ candidatePreviewDisabledReason }}</text>
          <view class="filter-actions generate-actions">
            <button class="ghost-btn action-btn" @click="closeGenerate">取消</button>
            <button class="primary-btn action-btn" :disabled="previewLoading || !selectedCandidateRows.length" @click="previewStatement">{{ previewLoading ? '预览中...' : '预览并确认生成' }}</button>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="candidateSelectorPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel selector-panel">
        <view class="popup-head">
          <view><text class="popup-title">{{ candidateSelectorTitle }}</text><text class="popup-subtitle">{{ candidateSelectorSubtitle }}</text></view>
          <button class="popup-close" @click="closeCandidateSelector"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <uni-search-bar v-model="candidateSelectorKeyword" class="selector-search" radius="18" :placeholder="candidateSelectorPlaceholder" cancel-button="none" />
        <scroll-view scroll-y class="selector-scroll">
          <button v-if="candidateSelectorCanClear" class="selector-row clear-row" @click="clearCandidateSelector">
            <view><text>{{ candidateSelectorClearLabel }}</text><text>不限制当前筛选范围</text></view>
            <uni-icons type="closeempty" size="16" color="#64748b" />
          </button>
          <button v-for="item in filteredCandidateSelectorOptions" :key="`${candidateSelectorMode}-${item.id}`" class="selector-row" @click="selectCandidateSelectorOption(item)">
            <view><text>{{ candidateSelectorPrimaryText(item) }}</text><text>{{ candidateSelectorSecondaryText(item) }}</text></view>
            <uni-icons type="right" size="16" color="#94a3b8" />
          </button>
          <view v-if="candidateSelectorLoading" class="selector-empty"><text>正在加载...</text></view>
          <view v-else-if="candidateSelectorError" class="selector-empty error"><text>{{ candidateSelectorError }}</text><button @click="retryCandidateSelector">重新加载</button></view>
          <view v-else-if="!filteredCandidateSelectorOptions.length" class="selector-empty"><text>没有匹配的选项</text></view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="previewPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head"><view><text class="popup-title">预览对账单</text><text class="popup-subtitle">确认明细和金额后，才会生成正式对账单</text></view><button class="popup-close" @click="closePreview"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-summary">
            <view class="detail-money"><text>{{ currencyMoney(previewSummary.amountWithTax, previewSummary) }}</text><text>{{ isSupplierPreview ? '结算基数' : '价税合计' }}</text></view>
            <view class="detail-summary-grid">
              <view><text>流水数</text><text>{{ previewLedgerCountText(previewRows, previewSummary.count) }}</text></view>
              <view><text>异常数</text><text>{{ displayText(previewSummary.exceptionCount, '0') }}</text></view>
              <view><text>未税金额</text><text>{{ currencyMoney(previewSummary.amountWithoutTax, previewSummary) }}</text></view>
              <view><text>税额</text><text>{{ currencyMoney(previewSummary.taxAmount, previewSummary) }}</text></view>
              <view><text>扣/补金额</text><text>{{ statementBusinessAdjustmentText(previewSummary) }}</text></view>
              <view v-if="roundingEnabled(previewSummary)"><text>抹零</text><text>{{ currencyMoney(statementRoundingAmount(previewSummary), previewSummary) }}</text></view>
              <view><text>本次结算</text><text>{{ previewStatementSettlementResultText(previewSummary) }}</text></view>
              <view class="wide"><text>金额口径</text><text>{{ statementAmountFormulaText(previewSummary) }}</text></view>
            </view>
          </view>
          <view class="preview-policy-grid">
            <view><text>对账单位</text><text>{{ previewPartnerFullName }}</text></view>
            <view><text>币种</text><text>{{ currencyName(previewSummary) }}</text></view>
            <view><text>状态</text><text>待生成</text></view>
            <view><text>税率</text><text>{{ previewTaxRateText }}</text></view>
            <view><text>{{ previewAllowsCarryover ? '对账范围规则' : '发起口径' }}</text><text>{{ previewAllowsCarryover ? periodPolicyLabel(previewSummary) : monthlyScopeLabel }}</text></view>
            <view v-if="previewAllowsCarryover"><text>回溯月数</text><text>{{ lookbackMonthsText(previewSummary.lookbackMonths ?? previewSummary.lookback_months) }}</text></view>
            <view v-if="hasPeriodBoundaryFacts(previewSummary)"><text>业务时区</text><text>{{ displayText(detailConfigValue(previewSummary, 'timezone', 'time_zone'), '后台未返回') }}</text></view>
            <view v-if="hasPeriodBoundaryFacts(previewSummary)"><text>入库截止</text><text>{{ cutoffText(previewSummary) }}</text></view>
            <view v-if="hasPeriodBoundaryFacts(previewSummary)"><text>账期键</text><text>{{ periodScopeKeyText(previewSummary) }}</text></view>
            <view v-if="hasExclusionFacts(previewSummary)" class="wide"><text>排除原因</text><text>{{ exclusionReasonsText(previewSummary) }}</text></view>
            <view><text>模板编码</text><text>{{ displayText(previewSummary.statementTemplateCode || generateForm.statementTemplateCode) }}</text></view>
            <view class="wide"><text>备注</text><text>{{ displayText(generateForm.remark, '暂无备注') }}</text></view>
            <view v-if="showCandidateAssemblyStatus && (previewSummary.assemblyStatusAtGeneration !== undefined || previewSummary.assembly_status_at_generation !== undefined)"><text>生成时组装状态</text><text>{{ assemblyStatusText(previewSummary.assemblyStatusAtGeneration ?? previewSummary.assembly_status_at_generation) }}</text></view>
            <view v-if="showCandidateAssemblyStatus && (previewSummary.currentAssemblyStatus !== undefined || previewSummary.current_assembly_status !== undefined)"><text>当前组装状态</text><text>{{ assemblyStatusText(previewSummary.currentAssemblyStatus ?? previewSummary.current_assembly_status) }}</text></view>
            <view v-if="generateForm.bizType === 'part_outsource'"><text>本月分项</text><text>{{ statementPeriodSummary(previewSummary, 'currentMonth') }}</text></view>
            <view v-if="generateForm.bizType === 'part_outsource'"><text>上月带入</text><text>{{ statementPeriodSummary(previewSummary, 'carryover') }}</text></view>
          </view>
          <view v-if="isSupplierPreview" class="preview-template-card supplier-preview-card">
            <view class="detail-section-head"><text>{{ previewPartnerFullName }}</text><text>{{ monthTitle(generateForm.statementMonth) }}</text></view>
            <view class="formal-footer-grid">
              <view><text>结算基数</text><text>{{ currencyMoney(previewSummary.amountWithTax, previewSummary) }}</text></view>
              <view v-if="roundingEnabled(previewSummary)"><text>抹零</text><text>{{ currencyMoney(statementRoundingAmount(previewSummary), previewSummary) }}</text></view>
              <view><text>扣/补金额</text><text>{{ statementBusinessAdjustmentText(previewSummary) }}</text></view>
              <view><text>金额合计</text><text>{{ previewStatementSettlementResultText(previewSummary) }}</text></view>
            </view>
            <view class="signature-grid">
              <view v-for="label in supplierSignatureLabels" :key="`preview-supplier-signature-${label}`"><text>{{ label }}</text><text>待签署</text></view>
            </view>
          </view>
          <view v-else-if="isOutsourcePreview" class="preview-template-card outsource-preview-card">
            <view class="detail-section-head"><text>加工方对账单</text><text>{{ previewPartnerFullName }}</text></view>
            <view class="formal-footer-grid">
              <view v-for="item in outsourceFooterRows(previewRows, previewSummary)" :key="`preview-outsource-footer-${item.label}`"><text>{{ item.label }}</text><text>{{ currencyMoney(item.amount, previewSummary) }}</text></view>
            </view>
            <view class="signature-grid">
              <view v-for="label in outsourceSignatureLabels" :key="`preview-outsource-signature-${label}`"><text>{{ label }}</text><text>待签署</text></view>
            </view>
          </view>
          <view v-else class="preview-template-card default-preview-card">
            <view class="detail-section-head"><text>标准对账预览</text><text>{{ bizTypeText(generateForm.bizType) }}</text></view>
            <text>预览与生成均以 ERP 返回的明细、金额、期间策略和业务版本为准。</text>
          </view>
          <view class="detail-section">
            <view class="detail-section-head"><text>待生成明细</text><text>{{ previewRows.length }} 条</text></view>
            <view v-for="(item, index) in previewRows" :key="`${item.id || item.ledgerId || 'preview'}-${index}`" class="detail-row-card">
              <view class="detail-row-head"><view><text class="detail-row-title">{{ displayText(item.ledgerNo || item.sourceChainText, '未维护流水号') }}</text><text class="detail-row-subtitle">{{ detailSubjectText(item) }} · {{ displayText(item.businessActionLabel || item.businessAction) }}</text></view><view class="detail-row-amounts"><text>结算基数 {{ currencyMoney(item.amountWithTax, item) }}</text><text class="detail-row-money">{{ previewSettlementResultText(item) }}</text></view></view>
              <view class="detail-row-info"><text>数量 {{ displayText(item.quantity, '0') }}{{ item.unit || '' }}</text><text v-if="generateForm.bizType === 'material'">总重量 {{ weightText(item.totalWeight ?? item.total_weight) }}</text><text v-if="generateForm.bizType === 'material'">实际重量 {{ weightText(item.actualWeight ?? item.actual_weight) }}</text><text v-if="generateForm.bizType === 'material'">重量差异 {{ signedWeightText(item.weightDifference ?? item.weight_difference) }}</text><text>单价 {{ currencyMoney(item.unitPrice, item) }}</text><text>{{ taxRateText(item.taxRate) }}</text></view>
              <view class="detail-row-extra"><text>项目/模具{{ showCandidateAssemblyFields ? '/组装单' : '' }}：{{ candidateScopeText(item) }}</text><text>异常：{{ displayText(item.exceptionCount ?? item.exception_count, '0') }} 条</text><text>未税：{{ currencyMoney(item.amountWithoutTax, item) }}</text><text>税额：{{ currencyMoney(item.taxAmount, item) }}</text><text>{{ previewBusinessAdjustmentText(item) }}</text><text>来源单据：{{ sourceDocumentText(item) }}</text><text>业务动作：{{ displayText(item.businessActionLabel || item.businessAction) }}</text></view>
              <button class="chain-link-btn" @click="openCandidateDocumentChain(item)">查看单据链</button>
            </view>
            <view v-if="!previewRows.length" class="mini-empty">当前条件下没有可生成的流水</view>
          </view>
        </scroll-view>
        <view class="form-actions"><button class="ghost-btn action-btn" @click="closePreview">返回修改</button><button v-if="canExportPreview" class="ghost-btn action-btn" :disabled="previewExporting" @click="exportPreview">{{ previewExporting ? '导出中...' : '导出预览' }}</button><button class="primary-btn action-btn" :disabled="!previewRows.length || generateLoading" @click="generateStatement">{{ generateLoading ? '生成中...' : '确认生成' }}</button></view>
      </view>
    </uni-popup>

    <uni-popup ref="chainPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel chain-panel">
        <view class="popup-head"><view><text class="popup-title">单据链</text><text class="popup-subtitle">{{ sourceChainScopeText(sourceChainData.visibleScope) }}</text></view><button class="popup-close" @click="chainPopup?.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <scroll-view scroll-y class="detail-scroll">
          <view v-if="sourceChainLoading" class="loading-text">正在读取 ERP 单据链...</view>
          <template v-else>
            <view class="detail-grid chain-summary-grid">
              <view class="detail-item"><text>对账单号</text><text>{{ displayText(sourceChainData.statement?.statementNo) }}</text></view>
              <view class="detail-item"><text>模具号</text><text>{{ displayText(sourceChainData.detail?.moldNo) }}</text></view>
              <view class="detail-item"><text>业务类型</text><text>{{ bizTypeText(sourceChainData.detail?.bizType || sourceChainData.statement?.bizType, sourceChainData.detail?.bizTypeLabel || sourceChainData.statement?.bizTypeLabel) }}</text></view>
              <view class="detail-item"><text>当前明细</text><text>{{ detailSubjectText(sourceChainData.detail || {}) }}</text></view>
              <view class="detail-item"><text>{{ sourceChainCounterpartyLabel }}</text><text>{{ sourceChainCounterpartyName }}</text></view>
              <view class="detail-item wide"><text>来源单据链</text><text>{{ sourceChainSourceText(sourceChainData.detail || {}) }}</text></view>
              <view class="detail-item"><text>来源明细</text><text>{{ sourceChainDetailText(sourceChainData.detail || {}) }}</text></view>
              <view class="detail-item"><text>当前金额</text><text>{{ currencyMoney(detailFinalAmount(sourceChainData.detail || {}), sourceChainData.detail || sourceChainData.statement || {}) }}</text></view>
              <view class="detail-item"><text>备注</text><text>{{ displayText(sourceChainData.detail?.remark, '无') }}</text></view>
            </view>
            <view class="detail-section"><view class="detail-section-head"><text>关联单据</text><text>{{ sourceChainNodes.length }} 个节点</text></view>
              <view v-for="(node, index) in sourceChainNodes" :key="`${node.type || 'node'}-${node.no || node.id || index}`" class="chain-node">
                <text>{{ index + 1 }}</text><view><text>{{ displayText(node.label || node.name || node.type) }}</text><text>{{ displayText(node.no || node.documentNo || node.document_no) }}</text><text v-if="sourceChainNodeAmountText(node)" class="chain-node-amount">{{ sourceChainNodeAmountText(node) }}</text><text>{{ sourceChainStatusText(node.status || node.subStatus) }} · {{ sourceChainDocumentTimeText(node) }}</text></view>
              </view>
            </view>
            <view class="detail-section"><view class="detail-section-head"><text>当前明细流水</text><text>{{ sourceChainCurrentLedgers.length }} 条</text></view>
              <view v-for="(row, index) in sourceChainCurrentLedgers" :key="`${row.ledgerId || row.ledgerNo || 'current-ledger'}-${index}`" class="detail-row-card">
                <text class="detail-row-title">{{ displayText(row.ledgerNo || row.ledger_no) }}</text>
                <text class="detail-row-subtitle">{{ sourceChainLedgerTimeText(row) }} · {{ sourceChainBusinessActionText(row) }}</text>
                <text class="chain-ledger-facts">{{ sourceChainLedgerItemText(row) }} · {{ sourceChainDirectionText(row.directionLabel || row.direction || row.businessAction) }} · {{ sourceChainQuantityText(row) }}</text>
                <text class="chain-ledger-source">来源单据：{{ sourceChainLedgerSourceNo(row) }}</text>
              </view>
            </view>
          </template>
        </scroll-view>
        <view class="form-actions"><button class="primary-btn action-btn" @click="chainPopup?.close()">关闭</button></view>
      </view>
    </uni-popup>

    <uni-popup ref="reviewPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head"><view><text class="popup-title">明细确认</text><text class="popup-subtitle">{{ displayText(detailReviewTarget?.ledgerNo) }} · {{ approvalReviewRoleLabel }}</text></view><button class="popup-close" @click="reviewPopup?.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <scroll-view v-if="detailReviewRows.length" scroll-y class="detail-review-history">
          <view class="detail-section-head"><text>复核历史</text><text>{{ detailReviewRows.length }} 条</text></view>
          <view v-for="(review, reviewIndex) in detailReviewRows" :key="review.id || `${review.reviewRole || review.review_role}-${reviewIndex}`" class="detail-review-history-row">
            <view><text>{{ reviewRoleText(review) }}</text><text :class="reviewConfirmed(review) ? 'review-confirmed' : 'review-rejected'">{{ reviewConfirmed(review) ? '确认' : '不确认' }}</text></view>
            <text>确认人：{{ displayText(review.reviewerName || review.reviewer_name) }}</text>
            <text>确认时间：{{ dateTimeText(review.reviewedAt || review.reviewed_at) }}</text>
            <text>备注：{{ displayText(review.remark, '无') }}</text>
          </view>
        </scroll-view>
        <view class="field-block"><text class="label">确认结果</text><uni-data-checkbox v-model="detailReviewForm.confirmed" mode="button" :localdata="reviewResultOptions" selected-color="#2563eb" /></view>
        <view class="field-block"><text class="label">角色备注（最多500字）</text><uni-easyinput v-model="detailReviewForm.remark" type="textarea" maxlength="500" placeholder="不确认时必须填写原因" :input-border="false" :styles="inputStyles" /></view>
        <view class="filter-actions"><button class="ghost-btn action-btn" @click="reviewPopup?.close()">取消</button><button class="primary-btn action-btn" :disabled="detailReviewSaving" @click="saveDetailReview">{{ detailReviewSaving ? '保存中...' : '保存确认' }}</button></view>
      </view>
    </uni-popup>

    <uni-popup ref="approvalPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel approval-flow-panel">
        <view class="popup-head">
          <view><text class="popup-title">审批流程</text><text class="popup-subtitle">{{ displayText(detailStatement.statementNo) }} · {{ approvalCurrentNodeText }}</text></view>
          <button class="popup-close" @click="approvalPopup?.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="approval-flow-overview">
          <view><text>当前节点</text><text>{{ approvalCurrentNodeText }}</text></view>
          <view><text>对账单位</text><text>{{ displayText(detailStatement.partnerName) }}</text></view>
          <view><text>金额 / 月份</text><text>{{ statementSettlementResultText(detailStatement) }} / {{ displayText(detailStatement.statementMonth) }}</text></view>
        </view>
        <scroll-view scroll-y class="approval-flow-scroll">
          <view v-if="approvalFlowGroups.length">
            <view v-for="(group, groupIndex) in approvalFlowGroups" :key="`popup-${group.key}`" class="approval-phase">
              <view class="approval-phase-head"><text>{{ approvalGroupName(group) }}</text><text>{{ group.parallel ? '并行阶段' : '串行阶段' }}</text></view>
              <view v-for="(node, nodeIndex) in group.nodes" :key="`popup-${approvalNodeCode(node) || nodeIndex}-${nodeIndex}`" class="timeline-node">
                <text>{{ groupIndex + 1 }}{{ group.nodes.length > 1 ? `.${nodeIndex + 1}` : '' }}</text>
                <view><text>{{ approvalNodeName(node) }}</text><text>{{ approvalNodePersonText(node) }} · {{ approvalNodeStateLabel(node) }}</text><text v-if="approvalNodeTimeText(node)">{{ approvalNodeTimeText(node) }}</text><text v-if="approvalNodeComment(node)">意见：{{ approvalNodeComment(node) }}</text></view>
              </view>
            </view>
          </view>
          <view v-else class="mini-empty">暂未读取到审批节点</view>
        </scroll-view>
        <view class="form-actions"><button class="primary-btn action-btn" @click="approvalPopup?.close()">关闭</button></view>
      </view>
    </uni-popup>

    <uni-popup ref="disputePopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel dispute-panel">
        <view class="popup-head"><view><text class="popup-title">提出异议</text><text class="popup-subtitle">整单或单条异议均提交至 ERP</text></view><button class="popup-close" @click="disputePopup?.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <scroll-view scroll-y class="generate-scroll">
          <view class="field-block"><text class="label required-label">异议范围</text><uni-data-checkbox v-model="disputeForm.scope" mode="button" :localdata="disputeScopeOptions" selected-color="#dc2626" @change="resetDisputeSelection" /></view>
          <view v-if="disputeForm.scope === 'statement'" class="field-block">
            <text class="label">整单异议后的最终金额</text>
            <uni-easyinput v-model="disputeForm.requestedFinalAmount" type="text" placeholder="请输入异议后的最终金额" :input-border="false" :styles="inputStyles" />
            <view class="dispute-amount-comparison"><text>当前金额 {{ currencyMoney(statementDisputeDraftComparison.beforeAmount, detailStatement) }}</text><text>异议后最终金额 {{ currencyMoney(statementDisputeDraftComparison.afterAmount, detailStatement) }}</text></view>
          </view>
          <view v-else>
            <view class="candidate-list">
              <view v-for="(row, index) in disputeDetailRows" :key="`${row.id || 'dispute'}-${index}`" :class="['candidate-card', { selected: disputeRowSelected(row), adjusted: detailHasAdjustment(row) }]">
                <view class="candidate-card-head" @click="toggleDisputeRow(row)"><text>{{ disputeRowSelected(row) ? '☑' : '□' }}</text><view><text>{{ displayText(row.ledgerNo) }}</text><text>{{ detailSubjectText(row) }}</text></view><view class="dispute-row-amounts"><text v-if="detailHasAdjustment(row)">扣款前 {{ currencyMoney(detailOriginalAmount(row), row) }}</text><text>当前最终 {{ currencyMoney(detailFinalAmount(row), row) }}</text></view></view>
                <view class="detail-row-extra dispute-evidence"><text>采购单：{{ displayText(row.purchaseOrderNo) }}</text><text>发货单：{{ displayText(row.deliveryNo) }}</text><text>入库单：{{ displayText(row.inboundNo || row.returnNo) }}</text><text>质检单：{{ displayText(row.inspectionNo) }}</text><text class="dispute-exception-evidence">异常单：{{ disputeExceptionText(row) }}</text></view>
                <button class="chain-link-btn" @click.stop="openDetailDocumentChain(row)">查看单据链</button>
                <uni-easyinput v-if="disputeRowSelected(row)" v-model="row.requestedFinalAmount" type="digit" placeholder="该条期望最终金额" :input-border="false" :styles="inputStyles" />
                <uni-easyinput v-if="disputeRowSelected(row)" v-model="row.disputeReason" placeholder="该条差异说明（选填）" :input-border="false" :styles="inputStyles" />
              </view>
            </view>
            <view class="dispute-selected-total"><text>所选行异议后最终金额合计</text><text>{{ currencyMoney(disputeRequestedFinalTotal, detailStatement) }}</text></view>
          </view>
          <view class="field-block"><text class="label required-label">异议说明</text><uni-easyinput v-model="disputeForm.reason" type="textarea" placeholder="说明差异、期望采购沟通的内容" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block">
            <text class="label">附件（最多 5 个，每个不超过 5MB）</text>
            <view v-if="disputeAttachments.length" class="dispute-attachments">
              <view v-for="(attachment, index) in disputeAttachments" :key="`${attachment.url}-${index}`"><text>{{ attachment.name }}</text><button :disabled="disputeAttachmentUploading" @click="removeDisputeAttachment(index)">移除</button></view>
            </view>
            <button class="attachment-upload-btn" :disabled="disputeAttachmentUploading || disputeAttachments.length >= 5" @click="chooseDisputeAttachments">{{ disputeAttachmentUploading ? '附件上传中...' : '上传附件' }}</button>
          </view>
        </scroll-view>
        <view class="filter-actions"><button class="ghost-btn action-btn" @click="disputePopup?.close()">取消</button><button class="danger-btn action-btn" :disabled="externalActionSubmitting || disputeAttachmentUploading" @click="submitDispute">{{ externalActionSubmitting ? '提交中...' : '提交异议' }}</button></view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { reconcileStatementApi } from '../api/reconcile/statement'
import { workflowTodoApi } from '../api/workflow/todo'
import { authGuard, getCurrentRoleKeys, hasAnyPermission, hasAnyRole } from '../router/guard'
import {
  RECONCILE_CANDIDATE_SELECTION_LIMIT,
  reconcileCandidateActionText,
  reconcileCandidateDocumentNo,
  reconcileCandidateSignedValue,
} from '../utils/reconcileCandidate'
import { useToast } from '../hooks/useToast'
import {
  reconcileDisputeLineComparison,
  reconcileDisputeStatementComparison,
  reconcileWholeDraftComparison,
} from '../../../utils/reconcileDispute'
import { resolveReconcileActorType } from '../../../utils/reconcileRole'
import {
  candidateLedgerIds,
  parseDisputeAmount,
  selectedCandidateLedgerIds as collectCandidateLedgerIds,
  uniqueSortedLedgerIds,
} from './model'

const ACCESS_PERMISSIONS = [
  'reconcile:statement:list',
  'reconcile:statement:query',
  'reconcile:statement:detail',
  'supplier:reconcile:page',
  'supplier:reconcile:list',
  'supplier:reconcile:confirm',
  'supplier:reconcile:dispute',
]
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const generatePopup = ref(null)
const previewPopup = ref(null)
const chainPopup = ref(null)
const reviewPopup = ref(null)
const approvalPopup = ref(null)
const disputePopup = ref(null)
const candidateSelectorPopup = ref(null)
const rows = ref([])
const total = ref(0)
const externalWorkbenchSummary = ref(null)
const initialized = ref(false)
const firstShowHandled = ref(false)
const loaded = ref(false)
const filterVisible = ref(false)
const activeBizTypeTab = ref('all')
const detailLoading = ref(false)
const detailOpen = ref(false)
const detailRequestVersion = ref(0)
const entryMode = ref('')
const activeRoleKeys = ref(getCurrentRoleKeys())
const detail = ref({ statement: {}, details: [], exceptions: [], disputes: [], detailReviews: [], workflow: {}, reviewScope: {} })
const statementContinuation = ref({})
const erpTimelineEvents = ref([])
const sourceChainLoading = ref(false)
const sourceChainData = ref({ statement: null, detail: null, chain: null, visibleScope: '' })
const exceptionListExpanded = ref(false)
const expandedExceptionEvidenceKeys = ref(new Set())
const expandedInternalDetailKeys = ref(new Set())
const detailReviewTarget = ref(null)
const detailReviewRows = ref([])
const detailReviewSaving = ref(false)
const detailReviewSubmittingKey = ref('')
const detailReviewForm = reactive({ remark: '', reviewRole: '', confirmed: true })
const workflowApproveComment = ref('')
const workflowSubmitting = ref(false)
const internalDisputeActionState = ref(null)
const approvalReviewBatchSaving = ref(false)
const externalActionSubmitting = ref(false)
const externalConfirmActionState = ref(null)
const withdrawActionState = ref(null)
const withdrawSubmittingId = ref(null)
const disputeDetailRows = ref([])
const disputeAttachments = ref([])
const disputeAttachmentUploading = ref(false)
const disputeAttachmentUploadFailed = ref(false)
const disputeForm = reactive({ scope: 'statement', detailIds: [], requestedFinalAmount: '', reason: '', idempotencyKey: '' })
const pagingStyle = {}
// #ifdef MP-WEIXIN
pagingStyle.height = '100vh'
// #endif
const supplierOptions = ref([])
const partnerOptionsLoading = ref(false)
const partnerOptionsError = ref('')
const candidateMonthOptions = ref([])
const completeCandidateMonths = ref([])
const launchBootstrap = ref({})
const launchCandidateOverviewLoading = ref(false)
const candidateLoading = ref(false)
const candidateLoadingMore = ref(false)
const candidatePageNum = ref(0)
const candidateHasMore = ref(false)
const candidateRequestVersion = ref(0)
const candidateRows = ref([])
const candidateTotal = ref(0)
const candidateSelectionMap = ref(new Map())
const expandedCandidateBreakdownKeys = ref(new Set())
const candidateSummaryExpanded = ref(false)
const moldOptions = ref([])
const assemblyOptions = ref([])
const moldOptionsLoading = ref(false)
const moldOptionsError = ref('')
const assemblyOptionsLoading = ref(false)
const assemblyOptionsError = ref('')
const candidateSelectorMode = ref('partner')
const candidateSelectorKeyword = ref('')
const candidateFilters = reactive({ moldId: '', assemblyId: '', assemblyStatus: '' })
const previewRows = ref([])
const previewSummary = ref({})
const previewPayload = ref(null)
const previewExporting = ref(false)
const approvalLaunchConfig = ref(null)
const approvalLaunchLoading = ref(false)
const approvalLaunchVisible = ref(false)
const previewLoading = ref(false)
const generateLoading = ref(false)
const queryForm = reactive(defaultQueryForm())
const filterDraft = reactive(defaultQueryForm())
const generateForm = reactive({ statementMonth: '', bizType: 'material', partnerId: '', partnerName: '', statementTemplateCode: 'default', scopeType: 'partner_month', remark: '' })
const generateIdempotencyState = ref({ fingerprint: undefined, key: newIdempotencyKey() })
const RECONCILE_WORKFLOW_PROCESS_CODE = 'purchase_reconcile_internal_approval'
const PURCHASE_MANAGER_APPROVAL_PERMISSION = 'reconcile:statement:approve:purchaseManager'

const inputStyles = { backgroundColor: '#f8fafc', borderRadius: '18rpx', color: '#0f172a' }
const bizTypeOptions = [
  { text: '全部', value: '' },
  { text: '原材', value: 'material' },
  { text: '五金', value: 'hardware' },
  { text: '零件委外', value: 'part_outsource' },
  { text: '工序委外', value: 'process_outsource' },
]
const statementTypeTabs = [
  { text: bizTypeOptions[0].text, value: 'all' },
  { text: bizTypeOptions[1].text, value: 'material' },
  { text: bizTypeOptions[2].text, value: 'hardware' },
  { text: bizTypeOptions[3].text, value: 'part_outsource' },
  { text: bizTypeOptions[4].text, value: 'process_outsource' },
]
const allStatementTypeOptions = statementTypeTabs.filter((item) => item.value !== 'all')
const internalStatusOptions = [
  { text: '全部', value: '' },
  { text: '已生成', value: 'generated' },
  { text: '内部确认中', value: 'internal_confirming' },
  { text: '内部已确认', value: 'internal_confirmed' },
  { text: '内部已撤回', value: 'internal_withdrawn' },
  { text: '内部退回', value: 'internal_rejected' },
  { text: '外部已确认', value: 'external_confirmed' },
  { text: '外部有异议', value: 'supplier_disputed' },
  { text: '异议处理中', value: 'dispute_processing' },
  { text: '已确认', value: 'confirmed' },
  { text: '已作废', value: 'cancelled' },
]
const supplierStatusOptions = [
  { text: '全部', value: '' },
  { text: '待确认', value: 'internal_confirmed' },
  { text: '已确认', value: 'external_confirmed' },
  { text: '已反馈异议', value: 'supplier_disputed' },
  { text: '异议处理中', value: 'dispute_processing' },
  { text: '已完成', value: 'confirmed' },
]
const generateBizTypes = allStatementTypeOptions.filter((item) => item.value !== 'outsource')
const showCandidateAssemblyFields = computed(() => generateForm.bizType !== 'material')
const showCandidateAssemblyStatus = computed(() => generateForm.bizType === 'part_outsource')
const showCandidateQualityGate = computed(() => generateForm.bizType === 'part_outsource')
const showCandidateCarryoverFields = computed(() => generateForm.bizType === 'part_outsource')
const scopeTypeOptions = computed(() => [
  { text: '单位月度', value: 'partner_month' },
  ...(showCandidateAssemblyFields.value ? [{ text: '模具批次', value: 'mold_batch' }] : []),
])
const lifecycleStageOptions = [
  { text: '全部阶段', value: 'all' },
  { text: '进行中', value: 'in_progress' },
  { text: '异议中', value: 'dispute' },
  { text: '已归档', value: 'archived' },
  { text: '已作废', value: 'cancelled' },
]
const assemblyStatusOptions = [
  { text: '全部状态', value: '' },
  { text: '待组装', value: 0 },
  { text: '正在组装', value: 1 },
  { text: '组装完成', value: 2 },
  { text: '已取消', value: 3 },
]
const reviewResultOptions = [
  { text: '确认无误', value: true },
  { text: '不确认', value: false },
]
const disputeScopeOptions = [
  { text: '整单异议', value: 'statement' },
  { text: '单条异议', value: 'line' },
]
const supplierSignatureLabels = ['编制', '品质', '仓库', '审核', '财务', '批准']
const outsourceSignatureLabels = ['编制', '采购', '仓库', '财务', '审核', '批准']

const entryActorType = computed(() => resolveReconcileActorType(activeRoleKeys.value, entryMode.value))
const isInternalUser = computed(() => hasAnyPermission(['reconcile:statement:list']))
const isExternalUser = computed(() => !isInternalUser.value)
const statusOptions = computed(() => isInternalUser.value ? internalStatusOptions : supplierStatusOptions)
const externalActorType = computed(() => trimText(
  statementContinuation.value?.actorType
  || statementContinuation.value?.actor_type
  || detail.value?.externalWorkbench?.actorType
  || detail.value?.externalWorkbench?.actor_type
  || externalWorkbenchSummary.value?.actorType
  || externalWorkbenchSummary.value?.actor_type
) || entryActorType.value)
const externalBizTypeScope = computed(() => {
  const scope = statementContinuation.value?.bizTypeScope
    || statementContinuation.value?.biz_type_scope
    || detail.value?.externalWorkbench?.bizTypeScope
    || detail.value?.externalWorkbench?.biz_type_scope
    || externalWorkbenchSummary.value?.bizTypeScope
    || externalWorkbenchSummary.value?.biz_type_scope
  return Array.isArray(scope) ? scope.map((item) => trimText(item)).filter(Boolean) : []
})
const filterBizTypeOptions = computed(() => {
  if (isInternalUser.value) return bizTypeOptions
  const scope = new Set(externalBizTypeScope.value)
  return bizTypeOptions.filter((item) => !item.value || scope.has(item.value))
})
const filterButtonActive = computed(() => filterVisible.value || activeFilterCount.value > 0)
const activeFilterTags = computed(() => {
  const tags = []
  if (queryForm.lifecycleStage !== 'all') tags.push({ key: 'lifecycleStage', label: lifecycleStageOptions.find((item) => item.value === queryForm.lifecycleStage)?.text || queryForm.lifecycleStage })
  if (!isInternalUser.value && queryForm.bizType) tags.push({ key: 'bizType', label: bizTypeText(queryForm.bizType) })
  if (queryForm.statementMonth) tags.push({ key: 'statementMonth', label: queryForm.statementMonth })
  if (isInternalUser.value && trimText(queryForm.partnerName)) tags.push({ key: 'partnerName', label: `伙伴：${trimText(queryForm.partnerName)}` })
  if (trimText(queryForm.moldNo)) tags.push({ key: 'moldNo', label: `模具：${trimText(queryForm.moldNo)}` })
  if (trimText(queryForm.sourceNo)) tags.push({ key: 'sourceNo', label: `来源：${trimText(queryForm.sourceNo)}` })
  if (queryForm.status) tags.push({ key: 'status', label: statusOptions.value.find((item) => item.value === queryForm.status)?.text || queryForm.status })
  return tags
})
const activeFilterCount = computed(() => activeFilterTags.value.length)
const filterMonthPickerValue = computed(() => validStatementMonth(filterDraft.statementMonth) ? filterDraft.statementMonth : currentMonthText())
const isProcessorEntry = computed(() => isExternalUser.value && externalActorType.value === 'processor')
const isSupplierEntry = computed(() => isExternalUser.value && externalActorType.value === 'supplier')
const externalWorkbenchTitle = computed(() => isProcessorEntry.value ? '加工方对账工作台' : isSupplierEntry.value ? '供应商对账工作台' : '外部对账工作台')
const externalCounterpartyLabel = computed(() => trimText(
  detail.value?.externalWorkbench?.counterpartyLabel
  || detail.value?.externalWorkbench?.counterparty_label
  || externalWorkbenchSummary.value?.counterpartyLabel
  || externalWorkbenchSummary.value?.counterparty_label
) || (isProcessorEntry.value ? '委托方' : '采购方'))
const externalCompanyName = computed(() => trimText(
  detail.value?.statement?.companyName
  || rows.value.find((row) => row?.companyName)?.companyName
) || '-')
const pageTitle = computed(() => isProcessorEntry.value ? '加工方对账' : isSupplierEntry.value ? '供应商对账' : '对账单管理')
const pageSubtitle = computed(() => isProcessorEntry.value
  ? '同步 ERP 加工方对账，查看委外账期、金额、异议、流程和归档'
  : isSupplierEntry.value
    ? '同步 ERP 供应商对账，查看账期、金额、异议、流程和归档'
    : '同步网页端 ERP 对账管理，查看候选、金额、流程、异议与归档')
const showEmpty = computed(() => loaded.value && !rows.value.length)
const detailStatement = computed(() => detail.value?.statement || {})
const detailConfigSnapshot = computed(() => {
  const source = detailStatement.value || {}
  const businessSnapshot = source.businessSnapshot || source.business_snapshot || {}
  return source.configSnapshot
    || source.config_snapshot
    || source.reconcileConfigAtGeneration
    || source.reconcile_config_at_generation
    || businessSnapshot.reconcileConfigAtGeneration
    || businessSnapshot.reconcile_config_at_generation
    || {}
})
const detailConfigSnapshotVisible = computed(() => {
  const source = detailStatement.value || {}
  return snapshotContainers(source).length > 0 || [
    source.periodPolicy,
    source.period_policy,
    source.periodPolicyVersion,
    source.period_policy_version,
    source.lookbackMonths,
    source.lookback_months,
    source.scopeKey,
    source.scope_key,
  ].some((value) => value !== undefined && value !== null && value !== '')
})
const allDetailRows = computed(() => detail.value?.details || [])
const detailRows = computed(() => {
  if (!isInternalReviewScopedDetail.value) return allDetailRows.value
  const ids = detailReviewScope.value?.detailIds || detailReviewScope.value?.detail_ids
  if (!Array.isArray(ids) || !ids.length) return []
  const visible = new Set(ids.map(Number).filter(Number.isFinite))
  return allDetailRows.value.filter((row) => visible.has(Number(row.id)))
})
const canLaunchReconcile = computed(() => isInternalUser.value
  && hasAnyPermission(['reconcile:statement:query'])
  && hasAnyPermission(['reconcile:statement:generate']))
const canGenerate = computed(() => canLaunchReconcile.value)
const canExportPreview = computed(() => isInternalUser.value && hasAnyPermission(['reconcile:statement:export']))
const canShowCancelAction = computed(() => isInternalUser.value && (hasAnyPermission(['reconcile:statement:generate']) || hasAnyRole(['admin'])))
const canShowSupplierConfirmAction = computed(() => isExternalUser.value && hasAnyPermission(['supplier:reconcile:confirm']))
const canShowSupplierDisputeAction = computed(() => isExternalUser.value && hasAnyPermission(['supplier:reconcile:dispute']))
const generateBizTypeIndex = computed(() => Math.max(0, generateBizTypes.findIndex((item) => item.value === generateForm.bizType)))
const generatePartnerIndex = computed(() => Math.max(0, supplierOptions.value.findIndex((item) => String(item.id) === String(generateForm.partnerId))))
const candidateMonthIndex = computed(() => Math.max(0, candidateMonthOptions.value.findIndex((item) => item === generateForm.statementMonth)))
const selectedCandidateRows = computed(() => [...candidateSelectionMap.value.values()])
const selectedCandidateLedgerIds = computed(() => collectCandidateLedgerIds(selectedCandidateRows.value))
const selectableCandidateRows = computed(() => candidateRows.value.filter((row) => row?.eligible === true))
const allCandidatesSelected = computed(() => selectableCandidateRows.value.length > 0 && selectableCandidateRows.value.every(candidateSelected))
const candidatePendingQualityCount = computed(() => candidateRows.value.filter((row) => trimText(row.qualityReconcileStatus || row.quality_reconcile_status || 'pending').toLowerCase() !== 'approved').length)
const candidateSelectedBaseAmount = computed(() => selectedCandidateRows.value.reduce((sum, row) => sum + reconcileCandidateSignedValue(row, 'amountWithTax'), 0))
const candidateSelectedAdjustment = computed(() => selectedCandidateRows.value.reduce((sum, row) => sum + previewRowAdjustment(row), 0))
const candidateSelectedAdjustmentText = computed(() => settlementAdjustmentDirectionText(candidateSelectedAdjustment.value, selectedCandidateRows.value[0] || {}, false, true))
const candidateSelectedSettlementAmount = computed(() => Number((candidateSelectedBaseAmount.value + candidateSelectedAdjustment.value).toFixed(2)))
const candidateSelectedQuantity = computed(() => selectedCandidateRows.value.reduce((sum, row) => sum + reconcileCandidateSignedValue(row, 'quantity'), 0))
const candidateMoldOptions = computed(() => [
  { id: '', moldNo: generateForm.scopeType === 'mold_batch' ? '选择模具' : '全部模具' },
  ...moldOptions.value,
])
const selectedMold = computed(() => candidateMoldOptions.value.find((item) => String(item.id) === String(candidateFilters.moldId)) || candidateMoldOptions.value[0])
const moldOptionIndex = computed(() => Math.max(0, candidateMoldOptions.value.findIndex((item) => String(item.id) === String(candidateFilters.moldId))))
const selectedAssembly = computed(() => assemblyOptions.value.find((item) => String(item.id) === String(candidateFilters.assemblyId)) || null)
const assemblyOptionIndex = computed(() => Math.max(0, assemblyOptions.value.findIndex((item) => String(item.id) === String(candidateFilters.assemblyId))))
const selectedAssemblyStatus = computed(() => assemblyStatusOptions.find((item) => String(item.value) === String(candidateFilters.assemblyStatus)) || assemblyStatusOptions[0])
const assemblyStatusIndex = computed(() => Math.max(0, assemblyStatusOptions.findIndex((item) => String(item.value) === String(candidateFilters.assemblyStatus))))
const selectedGeneratePartner = computed(() => supplierOptions.value.find((item) => String(item.id) === String(generateForm.partnerId)) || null)
const selectedGeneratePartnerCode = computed(() => trimText(selectedGeneratePartner.value?.partnerCode || selectedGeneratePartner.value?.partner_code || selectedGeneratePartner.value?.companyCode || selectedGeneratePartner.value?.company_code))
const candidateSelectorTitle = computed(() => ({ partner: '选择供应商/加工方', mold: '选择模具', assembly: '选择组装单' })[candidateSelectorMode.value] || '选择')
const candidateSelectorSubtitle = computed(() => ({ partner: '支持按名称或编码搜索', mold: '支持按模具号或项目号搜索', assembly: '支持按组装单号或项目号搜索' })[candidateSelectorMode.value] || '')
const candidateSelectorPlaceholder = computed(() => ({ partner: '搜索名称或编码', mold: '搜索模具号或项目号', assembly: '搜索组装单号或项目号' })[candidateSelectorMode.value] || '搜索')
const candidateSelectorCanClear = computed(() => ['mold', 'assembly'].includes(candidateSelectorMode.value) && generateForm.scopeType !== 'mold_batch')
const candidateSelectorClearLabel = computed(() => candidateSelectorMode.value === 'mold' ? '全部模具' : '全部组装单')
const candidateSelectorLoading = computed(() => candidateSelectorMode.value === 'partner' ? partnerOptionsLoading.value : candidateSelectorMode.value === 'mold' ? moldOptionsLoading.value : assemblyOptionsLoading.value)
const candidateSelectorError = computed(() => candidateSelectorMode.value === 'partner' ? partnerOptionsError.value : candidateSelectorMode.value === 'mold' ? moldOptionsError.value : assemblyOptionsError.value)
const filteredCandidateSelectorOptions = computed(() => {
  const source = candidateSelectorMode.value === 'partner' ? supplierOptions.value : candidateSelectorMode.value === 'mold' ? moldOptions.value : assemblyOptions.value
  const keyword = trimText(candidateSelectorKeyword.value).toLowerCase()
  return source.filter((item) => !keyword || candidateSelectorSearchText(item).includes(keyword))
})
const candidatePreviewDisabledReason = computed(() => {
  if (previewLoading.value) return '正在生成预览'
  if (!selectedCandidateRows.value.length) return '请选择可发起流水'
  if (selectedCandidateLedgerIds.value.length > RECONCILE_CANDIDATE_SELECTION_LIMIT) return `一次最多选择 ${RECONCILE_CANDIDATE_SELECTION_LIMIT} 条流水`
  return ''
})
const monthlyScopeLabel = computed(() => ['part_outsource', 'process_outsource'].includes(generateForm.bizType) ? '加工方月结' : '供应商月结')
const candidatePeriodRuleText = computed(() => generateForm.bizType === 'part_outsource'
  ? `包含${generateForm.statementMonth || '目标月份'}流水，以及上月未对账且在本月组装完成的流水`
  : `仅统计${generateForm.statementMonth || '目标月份'}发生的流水，不跨月归入`)
const previewAllowsCarryover = computed(() => generateForm.bizType === 'part_outsource'
  && Number(previewSummary.value?.lookbackMonths ?? previewSummary.value?.lookback_months ?? 0) > 0)
const previewPartnerFullName = computed(() => {
  const partner = supplierOptions.value.find((item) => String(item.id) === String(generateForm.partnerId))
  return partner?.fullName || generateForm.partnerName || '-'
})
const launchCandidateGroups = computed(() => buildLaunchCandidateGroups(launchBootstrap.value?.candidates || []))
const linkedStatementExceptions = computed(() => {
  const rows = []
  const seen = new Set()
  ;(detail.value.exceptions || []).forEach((group) => {
    const items = Array.isArray(group?.items) ? group.items : [group]
    items.forEach((item) => {
      const evidence = item?.evidenceSummary || item?.evidence_summary || {}
      const evidenceCount = Number(evidence.count ?? evidence.total ?? 0) || (Array.isArray(evidence.items) ? evidence.items.length : 0)
      const orderChanges = item?.orderChangeLinks || item?.order_change_links || item?.quantityChangeLinks || item?.quantity_change_links
      const negotiationId = item?.negotiationId ?? item?.negotiation_id
      if (!negotiationId && !evidenceCount && !(Array.isArray(orderChanges) && orderChanges.length)) return
      const key = item?.id || item?.exceptionNo || item?.exception_no
      if (!key || seen.has(String(key))) return
      seen.add(String(key))
      rows.push(item)
    })
  })
  return rows
})
const confirmedAdjustmentExceptions = computed(() => {
  const seen = new Set()
  const rows = []
  ;(detail.value.exceptions || []).forEach((group) => {
    const items = Array.isArray(group?.items) ? group.items : [group]
    items.forEach((item) => {
      const impactStatus = trimText(item?.settlementImpactStatus || item?.settlement_impact_status)
      const impactType = trimText(item?.settlementImpactType || item?.settlement_impact_type)
      if (impactStatus !== 'confirmed_to_reconcile' || !['deduction', 'compensation', 'manual_adjustment'].includes(impactType)) return
      const key = item?.id || `${item?.relatedDocNo || item?.related_doc_no}-${item?.settlementAmount ?? item?.settlement_amount}-${item?.type || ''}`
      if (!key || seen.has(String(key))) return
      seen.add(String(key))
      rows.push(item)
    })
  })
  return rows
})
const detailBusinessRevision = computed(() => positiveRevision(detail.value?.businessRevision ?? detail.value?.business_revision))
const statementModelRevision = computed(() => positiveRevision(detailStatement.value?.statementRevision ?? detailStatement.value?.statement_revision))
const detailWorkflow = computed(() => detail.value?.workflow || {})
const currentWorkflowNodeCode = computed(() => trimText(detailWorkflow.value?.currentNodeCode || detailWorkflow.value?.current_node_code))
const detailReviewScope = computed(() => detail.value?.reviewScope || detail.value?.review_scope || detailWorkflow.value?.reviewScope || detailWorkflow.value?.review_scope || {})
const workflowAllowedActions = computed(() => {
  if (statementContinuation.value?.readOnly) return []
  const actions = statementContinuation.value?.allowedActions || statementContinuation.value?.allowed_actions || detailWorkflow.value?.allowedActions || detailWorkflow.value?.allowed_actions || []
  return Array.isArray(actions) ? actions.map((item) => trimText(item)).filter(Boolean) : []
})
const workflowBusinessRevision = computed(() => positiveRevision(detailWorkflow.value?.businessRevision ?? detailWorkflow.value?.business_revision))
const workflowRevisionMismatch = computed(() => {
  const revisions = [detailBusinessRevision.value, statementModelRevision.value, workflowBusinessRevision.value]
  if (workflowAllowedActions.value.length && revisions.some((item) => !item)) return true
  const present = revisions.filter(Boolean)
  return present.length > 1 && present.some((item) => item !== present[0])
})
const approvalReviewRole = computed(() => trimText(detailReviewScope.value?.reviewRole || detailReviewScope.value?.review_role))
const approvalReviewRoleLabel = computed(() => approvalRoleLabel(approvalReviewRole.value))
const approvalReviewRows = computed(() => filterApprovalReviewRows())
const canReviewApprovalDetails = computed(() => workflowActionContext.value !== 'supplier_dispute' && !workflowRevisionMismatch.value && workflowAllowedActions.value.includes('review') && !!approvalReviewRole.value)
const approvalMissingReviewRows = computed(() => canReviewApprovalDetails.value ? approvalReviewRows.value.filter((row) => !hasDetailReviewForRole(row, approvalReviewRole.value)) : [])
const approvalUnreviewedRows = computed(() => canReviewApprovalDetails.value ? approvalReviewRows.value.filter((row) => !hasDetailReviewRecordForRole(row, approvalReviewRole.value)) : [])
const approvalFlowNodes = computed(() => {
  const nodes = detail.value?.approvalSteps || detail.value?.approval_steps
  if (Array.isArray(nodes) && nodes.length) return nodes.filter((node) => nodeTypeValue(node) !== 'start' && approvalNodeStatus(node) !== 'skipped')
  return erpTimelineEvents.value.filter((node) => {
    const eventType = trimText(node.eventType || node.event_type)
    return (eventType === 'internalApproval' || !!approvalNodeCode(node))
      && nodeTypeValue(node) !== 'start'
      && approvalNodeStatus(node) !== 'skipped'
  })
})
const approvalFlowGroups = computed(() => groupApprovalNodesByPhase(approvalFlowNodes.value))
const hasInternalApproval = computed(() => isInternalUser.value && detailStatement.value.bizType !== 'outsource' && (approvalFlowNodes.value.length > 0 || workflowAllowedActions.value.length > 0))
const approvalCurrentNodeText = computed(() => {
  const current = approvalFlowNodes.value.find((node) => approvalNodeStatus(node) === 'pending')
    || approvalFlowNodes.value.find((node) => approvalNodeCode(node) === currentWorkflowNodeCode.value)
  if (current) return `${approvalNodeName(current)} · ${approvalNodeStateLabel(current)}`
  if (currentWorkflowNodeCode.value) return currentWorkflowNodeCode.value
  return approvalFlowNodes.value.length ? '流程已完成' : '暂未读取到节点'
})
const approvalNeedsAction = computed(() => canHandleDispute.value || hasWorkflowActionPanel.value || approvalMissingReviewRows.value.length > 0)
const workflowActionContext = computed(() => trimText(statementContinuation.value?.actionContext || statementContinuation.value?.action_context || detailWorkflow.value?.actionContext || detailWorkflow.value?.action_context || 'standard'))
const authoritativeExternalDispute = computed(() => {
  const latestId = Number(detail.value?.externalWorkbench?.progress?.latestDisputeId || detail.value?.externalWorkbench?.progress?.latest_dispute_id || detailStatement.value.latestDisputeId || 0)
  return (detail.value.disputes || []).find((item) => Number(item.id) === latestId) || null
})
const canHandleDispute = computed(() => isInternalUser.value
  && hasAnyPermission([PURCHASE_MANAGER_APPROVAL_PERMISSION])
  && !statementContinuation.value.readOnly
  && !!currentWorkflowTaskId()
  && !!detailBusinessRevision.value
  && !!authoritativeExternalDispute.value?.id
  && workflowActionContext.value === 'supplier_dispute'
  && currentWorkflowNodeCode.value === 'PURCHASE_MANAGER_CONFIRM'
  && detailStatement.value.status === 'supplier_disputed'
  && workflowAllowedActions.value.includes('approve')
  && workflowAllowedActions.value.includes('reject'))
const hasWorkflowActionPanel = computed(() => !canHandleDispute.value
  && !workflowRevisionMismatch.value
  && ['approve', 'reject'].some((action) => workflowAllowedActions.value.includes(action)))
const workflowApproveButtonText = computed(() => workflowActionContext.value === 'supplier_dispute' ? '同意异议' : ['quality', 'warehouse'].includes(approvalReviewRole.value) ? '完成确认' : '通过')
const workflowRejectButtonText = computed(() => workflowActionContext.value === 'supplier_dispute' ? '不同意异议' : '驳回')
const detailRevisionLabel = computed(() => detailBusinessRevision.value ? `V${detailBusinessRevision.value}` : '版本缺失')
const detailVisibleScope = computed(() => trimText(detail.value?.visibleScope || detail.value?.visible_scope))
const isWarehouseScopedDetail = computed(() => detailVisibleScope.value === 'warehouse')
const isQualityScopedDetail = computed(() => ['quality', 'quality_warehouse'].includes(detailVisibleScope.value))
const isInternalReviewScopedDetail = computed(() => isWarehouseScopedDetail.value || isQualityScopedDetail.value || detailVisibleScope.value === 'quality_warehouse')
const isHanyueDetail = computed(() => String(detailStatement.value.statementTemplateCode || '').trim().toLowerCase() === 'hanyue_material')
const isSupplierDetail = computed(() => isHanyueDetail.value || ['material', 'hardware'].includes(String(detailStatement.value.bizType || '').trim()))
const isOutsourceDetail = computed(() => isOutsourceStatement(detailStatement.value))
const reviewScopedDetailRows = computed(() => {
  if (!isInternalReviewScopedDetail.value) return detailRows.value
  const ids = detailReviewScope.value?.detailIds || detailReviewScope.value?.detail_ids
  if (!Array.isArray(ids) || !ids.length) return []
  const visible = new Set(ids.map(Number).filter(Number.isFinite))
  return detailRows.value.filter((row) => visible.has(Number(row.id)))
})
const warehouseDetailStats = computed(() => ({
  inbound: reviewScopedDetailRows.value.filter((row) => Boolean(row.inboundNo || row.inbound_no)).length,
  returned: reviewScopedDetailRows.value.filter((row) => Boolean(row.returnNo || row.return_no)).length,
  pending: reviewScopedDetailRows.value.filter((row) => !hasDetailReviewForRole(row, approvalReviewRole.value || (isWarehouseScopedDetail.value ? 'warehouse' : 'quality'))).length,
}))
const statementDisputeComparison = computed(() => reconcileDisputeStatementComparison(detail.value))
const statementDisputeDraftComparison = computed(() => reconcileWholeDraftComparison(
  detailStatement.value,
  disputeForm.requestedFinalAmount,
  'final'
))
const disputeRequestedFinalTotal = computed(() => {
  const selectedIds = new Set(disputeForm.detailIds.map(Number))
  return disputeDetailRows.value.reduce((sum, row) => {
    if (!selectedIds.has(Number(row.id))) return sum
    const amount = Number(row.requestedFinalAmount)
    return Number.isFinite(amount) ? sum + amount : sum
  }, 0)
})
const sourceChainNodes = computed(() => {
  const chain = sourceChainData.value?.chain || {}
  const nodes = chain.nodes || chain.documents || chain.documentChain || chain.document_chain || []
  return Array.isArray(nodes) ? nodes : []
})
const sourceChainCurrentLedgers = computed(() => {
  const chain = sourceChainData.value?.chain || {}
  const chainLedgers = Array.isArray(chain.ledgers || chain.currentLedgers || chain.current_ledgers || chain.detailLedgers || chain.detail_ledgers || chain.rows)
    ? (chain.ledgers || chain.currentLedgers || chain.current_ledgers || chain.detailLedgers || chain.detail_ledgers || chain.rows)
    : []
  const rows = [
    chain.ledger,
    ...chainLedgers,
  ].filter(Boolean)
  if (rows.length) return rows
  return sourceChainData.value?.detail ? [sourceChainData.value.detail] : []
})
const sourceChainCounterpartyLabel = computed(() => {
  const detailRow = sourceChainData.value?.detail || {}
  const statementRow = sourceChainData.value?.statement || {}
  const bizType = trimText(
    detailRow.purchaseType
    || detailRow.purchase_type
    || detailRow.bizType
    || detailRow.biz_type
    || statementRow.bizType
    || statementRow.biz_type,
  )
  return ['part_outsource', 'process_outsource', 'outsource'].includes(bizType) ? '加工方' : '供应商'
})
const sourceChainCounterpartyName = computed(() => {
  const statementRow = sourceChainData.value?.statement || {}
  const detailRow = sourceChainData.value?.detail || {}
  const ledgerRow = sourceChainCurrentLedgers.value[0] || sourceChainData.value?.chain?.ledger || {}
  return displayText(
    statementRow.partnerName
    || statementRow.partner_name
    || statementRow.companyName
    || statementRow.company_name
    || detailRow.partnerName
    || detailRow.partner_name
    || detailRow.supplierName
    || detailRow.supplier_name
    || detailRow.companyName
    || detailRow.company_name
    || ledgerRow.partnerName
    || ledgerRow.partner_name
    || ledgerRow.supplierName
    || ledgerRow.supplier_name,
  )
})
const previewTemplateCode = computed(() => trimText(
  previewSummary.value?.statementTemplateCode
  || previewSummary.value?.statement_template_code
  || generateForm.statementTemplateCode
).toLowerCase())
const isSupplierPreview = computed(() => previewTemplateCode.value === 'hanyue_material')
const isOutsourcePreview = computed(() => previewTemplateCode.value === 'outsource')
const previewTaxRateText = computed(() => {
  const value = frozenConfigValue(previewSummary.value, 'taxRate', 'tax_rate')
  return value === undefined || value === null || value === ''
    ? taxRateText(statementTaxRate(previewRows.value))
    : taxRateText(value)
})
const approvalLaunchNodes = computed(() => {
  const nodes = approvalLaunchConfig.value?.nodes || []
  return nodes
    .filter((node) => nodeTypeValue(node) === 'approval')
    .slice()
    .sort((left, right) => Number(left.nodeOrder ?? left.node_order ?? 0) - Number(right.nodeOrder ?? right.node_order ?? 0))
})
const approvalParallelLaunchNodes = computed(() => approvalLaunchNodes.value.filter(isReconcileParallelStartNode))
const approvalSerialLaunchNodes = computed(() => approvalLaunchNodes.value.filter((node) => !isReconcileParallelStartNode(node)))

function defaultQueryForm() {
  return { statementMonth: '', partnerName: '', moldNo: '', sourceNo: '', bizType: '', status: '', lifecycleStage: 'all' }
}

function currentMonthText() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function validStatementMonth(value) {
  const month = trimText(value)
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
}

function buildParams(pageNo, pageSize) {
  return {
    pageNum: pageNo,
    pageSize,
    statementMonth: validStatementMonth(queryForm.statementMonth) ? queryForm.statementMonth : '',
    partnerName: trimText(queryForm.partnerName),
    moldNo: trimText(queryForm.moldNo),
    sourceNo: trimText(queryForm.sourceNo),
    bizType: queryForm.bizType,
    status: queryForm.status,
    lifecycleStage: queryForm.lifecycleStage === 'all' ? '' : queryForm.lifecycleStage,
  }
}

async function queryRows(pageNo, pageSize) {
  if (!initialized.value) {
    completePaging([])
    return
  }
  try {
    const res = await reconcileStatementApi.list(buildParams(pageNo, pageSize), isExternalUser.value)
    const list = (res?.rows || res?.data?.rows || res?.data || []).map(normalizeRow)
    if (!isInternalUser.value) {
      externalWorkbenchSummary.value = res?.externalWorkbench
        || res?.external_workbench
        || res?.data?.externalWorkbench
        || res?.data?.external_workbench
        || list.find((item) => item.externalWorkbench)?.externalWorkbench
        || null
      uni.setNavigationBarTitle({ title: pageTitle.value })
    }
    total.value = Number(res?.total ?? res?.data?.total ?? list.length) || 0
    completePaging(list, pageNo, pageSize)
  } catch (error) {
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载对账单失败')
  } finally {
    loaded.value = true
  }
}

function completePaging(list, pageNo = 1, pageSize = 20) {
  const noMore = total.value ? pageNo * pageSize >= total.value : list.length < pageSize
  if (paging.value?.completeByNoMore) {
    paging.value.completeByNoMore(list, noMore)
  } else if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, total.value)
  } else if (paging.value?.complete) {
    paging.value.complete(list)
  } else {
    rows.value = pageNo === 1 ? list : rows.value.concat(list)
  }
}
function reload() {
  loaded.value = false
  reloadList()
}
function reloadList() {
  loaded.value = false
  if (paging.value?.reload) {
    paging.value.reload()
  } else {
    nextTick(() => {
      if (paging.value?.reload) paging.value.reload()
      else queryRows(1, 20)
    })
  }
  if (canGenerate.value) loadLaunchCandidateOverview()
}
function openFilter() {
  Object.assign(filterDraft, queryForm)
  filterPopup.value?.open('bottom')
}
function closeFilter() { filterPopup.value?.close() }
function onFilterPopupChange(event) { filterVisible.value = !!event.show }
function selectFilterMonth(event) { filterDraft.statementMonth = trimText(event?.detail?.value) }
function clearFilterMonth() { filterDraft.statementMonth = '' }
function confirmFilter() {
  if (filterDraft.statementMonth && !validStatementMonth(filterDraft.statementMonth)) {
    toast.showToast('请选择正确的账期月份')
    return
  }
  Object.assign(queryForm, defaultQueryForm(), filterDraft)
  activeBizTypeTab.value = queryForm.bizType || 'all'
  closeFilter()
  reload()
}
function resetFilter() {
  Object.assign(queryForm, defaultQueryForm())
  Object.assign(filterDraft, defaultQueryForm())
  activeBizTypeTab.value = 'all'
  closeFilter()
  reload()
}
function selectStatementTypeTab(value) {
  if (!isInternalUser.value) return
  const tab = statementTypeTabs.find((item) => item.value === value)
  if (!tab || activeBizTypeTab.value === tab.value) return
  activeBizTypeTab.value = tab.value
  queryForm.bizType = tab.value === 'all' ? '' : tab.value
  filterDraft.bizType = queryForm.bizType
  reload()
}
function clearAppliedFilter(key) {
  if (!Object.prototype.hasOwnProperty.call(queryForm, key)) return
  queryForm[key] = key === 'lifecycleStage' ? 'all' : ''
  filterDraft[key] = queryForm[key]
  if (key === 'bizType') activeBizTypeTab.value = 'all'
  reload()
}

async function openDetail(row, options = {}) {
  if (!canOpenDetail(row)) {
    toast.showToast('当前账号无权查看对账明细')
    return
  }
  const requestVersion = ++detailRequestVersion.value
  exceptionListExpanded.value = false
  expandedExceptionEvidenceKeys.value = new Set()
  expandedInternalDetailKeys.value = new Set()
  detailOpen.value = true
  detailPopup.value?.open('bottom')
  detail.value = { statement: normalizeRow(row), details: [], exceptions: [], disputes: [], detailReviews: [], workflow: {}, reviewScope: {} }
  detailLoading.value = true
  try {
    const requestedTaskId = Number(options.taskId || 0)
    const continuationRes = await reconcileStatementApi.continuation(row.id, isExternalUser.value, isInternalUser.value && requestedTaskId ? { taskId: requestedTaskId } : {})
    if (requestVersion !== detailRequestVersion.value || !detailOpen.value) return
    statementContinuation.value = dataOf(continuationRes) || {}
    const currentTaskId = Number(statementContinuation.value.currentTaskId || statementContinuation.value.current_task_id || 0)
    const [res, timelineRes] = await Promise.all([
      reconcileStatementApi.detail(row.id, isExternalUser.value, isInternalUser.value && currentTaskId ? { taskId: currentTaskId } : {}),
      reconcileStatementApi.timeline(row.id, isExternalUser.value),
    ])
    if (requestVersion !== detailRequestVersion.value || !detailOpen.value) return
    const payload = dataOf(res) || {}
    detail.value = {
      statement: normalizeRow(payload.statement || row),
      details: (payload.details || []).map(normalizeDetailRow),
      exceptions: payload.exceptions || [],
      disputes: payload.disputes || [],
      detailReviews: payload.detailReviews || payload.detail_reviews || [],
      workflow: payload.workflow || {},
      reviewScope: payload.reviewScope || payload.review_scope || {},
      approvalSteps: payload.approvalSteps || payload.approval_steps || [],
      approvalHistory: payload.approvalHistory || payload.approval_history || [],
      signatureNames: payload.signatureNames || payload.signature_names || {},
      businessRevision: payload.businessRevision || payload.business_revision,
      visibleScope: payload.visibleScope || payload.visible_scope || '',
      externalWorkbench: payload.externalWorkbench || payload.external_workbench || payload.statement?.externalWorkbench || payload.statement?.external_workbench || null,
    }
    erpTimelineEvents.value = timelineEventsOf(timelineRes)
    if (statementContinuation.value.staleTask) {
      toast.showToast(statementContinuation.value.readOnly ? '原任务已失效，当前仅可查看 ERP 最新版本' : '原任务已失效，已切换至 ERP 当前任务')
    }
    if (options.view === 'dispute' && isExternalUser.value) openDispute()
  } catch (error) {
    if (requestVersion === detailRequestVersion.value && detailOpen.value) toast.showErrorToast(error.message || '加载对账明细失败')
  } finally {
    if (requestVersion === detailRequestVersion.value) detailLoading.value = false
  }
}
function clearDetailContext() {
  detailOpen.value = false
  detailRequestVersion.value += 1
  detailLoading.value = false
  detail.value = { statement: {}, details: [], exceptions: [], disputes: [], detailReviews: [], workflow: {}, reviewScope: {} }
  statementContinuation.value = {}
  erpTimelineEvents.value = []
  workflowApproveComment.value = ''
  detailReviewSubmittingKey.value = ''
  internalDisputeActionState.value = null
  sourceChainData.value = { statement: null, detail: null, chain: null, visibleScope: '' }
  exceptionListExpanded.value = false
  expandedExceptionEvidenceKeys.value = new Set()
  approvalPopup.value?.close()
}
function onDetailPopupChange(event = {}) {
  if (event.show) {
    detailOpen.value = true
    return
  }
  if (detailOpen.value || detailStatement.value?.id) clearDetailContext()
}
function closeDetail() {
  detailPopup.value?.close()
  clearDetailContext()
}

async function openGenerate() {
  if (!canLaunchReconcile.value) {
    toast.showToast('当前账号无权发起对账')
    return
  }
  const firstKey = newIdempotencyKey()
  Object.assign(generateForm, { statementMonth: '', bizType: 'material', partnerId: '', partnerName: '', statementTemplateCode: 'default', scopeType: 'partner_month', remark: '' })
  generateIdempotencyState.value = { fingerprint: undefined, key: firstKey }
  Object.assign(candidateFilters, { moldId: '', assemblyId: '', assemblyStatus: '' })
  candidateRequestVersion.value += 1
  candidateLoading.value = false
  candidateLoadingMore.value = false
  candidateRows.value = []
  candidateTotal.value = 0
  candidatePageNum.value = 0
  candidateHasMore.value = false
  candidateSelectionMap.value = new Map()
  expandedCandidateBreakdownKeys.value = new Set()
  candidateSummaryExpanded.value = false
  previewRows.value = []
  previewSummary.value = {}
  previewPayload.value = null
  approvalLaunchConfig.value = null
  approvalLaunchVisible.value = false
  generatePopup.value?.open('bottom')
  await Promise.all([loadLaunchBootstrap(), loadMoldOptions()])
}
function closeGenerate() {
  candidateSelectorPopup.value?.close()
  generatePopup.value?.close()
}
function closePreview(reopenGenerate = true) {
  previewPopup.value?.close()
  if (reopenGenerate) setTimeout(() => generatePopup.value?.open('bottom'), 0)
}
function selectGenerateMonth(event) {
  generateForm.statementMonth = candidateMonthOptions.value[Number(event.detail.value)] || ''
  refreshCandidatesAfterCriteriaChange()
}
async function selectGenerateBizType(event) {
  generateForm.bizType = generateBizTypes[Number(event.detail.value)]?.value || 'material'
  if (!showCandidateAssemblyStatus.value) candidateFilters.assemblyStatus = ''
  if (generateForm.bizType === 'material') generateForm.scopeType = 'partner_month'
  candidateFilters.moldId = ''
  candidateFilters.assemblyId = ''
  candidateFilters.assemblyStatus = ''
  assemblyOptions.value = []
  await loadCandidateMonths(generateForm.bizType)
  if (!candidateMonthOptions.value.includes(generateForm.statementMonth)) generateForm.statementMonth = candidateMonthOptions.value[0] || ''
  refreshCandidatesAfterCriteriaChange()
}
function selectGeneratePartner(event) {
  const partner = supplierOptions.value[Number(event.detail.value)] || {}
  applyGeneratePartner(partner)
}
function applyGeneratePartner(partner = {}) {
  generateForm.partnerId = partner.id || ''
  generateForm.partnerName = partner.fullName || partner.partnerName || ''
  generateForm.statementTemplateCode = partner.statementTemplateCode || partner.statement_template_code || 'default'
  refreshCandidatesAfterCriteriaChange()
}
function openCandidateSelector(mode) {
  if (mode === 'assembly' && !candidateFilters.moldId) {
    toast.showToast('请先选择模具')
    return
  }
  candidateSelectorMode.value = mode
  candidateSelectorKeyword.value = ''
  candidateSelectorPopup.value?.open('bottom')
}
function closeCandidateSelector() { candidateSelectorPopup.value?.close() }
function candidateSelectorSearchText(item = {}) {
  return [
    item.fullName,
    item.partnerName,
    item.partnerCode,
    item.partner_code,
    item.companyCode,
    item.company_code,
    item.moldNo,
    item.projectNo,
    item.assemblyNo,
  ].map(trimText).filter(Boolean).join(' ').toLowerCase()
}
function candidateSelectorPrimaryText(item = {}) {
  if (candidateSelectorMode.value === 'partner') return displayText(item.fullName || item.partnerName)
  if (candidateSelectorMode.value === 'mold') return displayText(item.moldNo)
  return displayText(item.assemblyNo)
}
function candidateSelectorSecondaryText(item = {}) {
  if (candidateSelectorMode.value === 'partner') return displayText(item.partnerCode || item.partner_code || item.companyCode || item.company_code, '未维护编码')
  return item.projectNo ? `项目 ${item.projectNo}` : candidateSelectorMode.value === 'assembly' && item.moldNo ? `模具 ${item.moldNo}` : '未维护项目号'
}
async function selectCandidateSelectorOption(item = {}) {
  if (candidateSelectorMode.value === 'partner') {
    applyGeneratePartner(item)
  } else if (candidateSelectorMode.value === 'mold') {
    await applyCandidateMold(item)
  } else {
    applyCandidateAssembly(item)
  }
  closeCandidateSelector()
}
async function clearCandidateSelector() {
  if (!candidateSelectorCanClear.value) return
  if (candidateSelectorMode.value === 'mold') await applyCandidateMold({})
  else applyCandidateAssembly({})
  closeCandidateSelector()
}
async function retryCandidateSelector() {
  if (candidateSelectorMode.value === 'partner') await loadLaunchBootstrap()
  if (candidateSelectorMode.value === 'mold') await loadMoldOptions()
  if (candidateSelectorMode.value === 'assembly') await loadCandidateAssemblyOptions(candidateFilters.moldId)
}
async function loadLaunchBootstrap() {
  partnerOptionsLoading.value = true
  partnerOptionsError.value = ''
  supplierOptions.value = []
  try {
    const [bootstrapRes, companiesRes] = await Promise.all([
      reconcileStatementApi.launchBootstrap(),
      reconcileStatementApi.candidateCompanies(),
    ])
    launchBootstrap.value = dataOf(bootstrapRes) || {}
    candidateMonthOptions.value = launchBootstrap.value.months || []
    completeCandidateMonths.value = launchBootstrap.value.completeMonths || launchBootstrap.value.complete_months || []
    const companies = responseArray(companiesRes)
    supplierOptions.value = (companies.length ? companies : (launchBootstrap.value.companies || [])).map(normalizeCandidateCompany)
    generateForm.statementMonth = launchBootstrap.value.initialMonth || launchBootstrap.value.initial_month || candidateMonthOptions.value[0] || ''
    applyBootstrapCandidates()
  } catch (error) {
    partnerOptionsError.value = error.message || '加载供应商/加工方失败'
    toast.showErrorToast(error.message || '加载 ERP 对账发起数据失败')
  } finally {
    partnerOptionsLoading.value = false
  }
}
async function loadLaunchCandidateOverview() {
  if (!canGenerate.value) return
  launchCandidateOverviewLoading.value = true
  try {
    const res = await reconcileStatementApi.launchBootstrap({
      statementMonth: queryForm.statementMonth || generateForm.statementMonth || undefined,
    })
    launchBootstrap.value = dataOf(res) || {}
  } catch (error) {
    toast.showErrorToast(error.message || '加载待发起对账单位失败')
  } finally {
    launchCandidateOverviewLoading.value = false
  }
}
async function openLaunchCandidateGroup(group) {
  await openGenerate()
  generateForm.statementMonth = group.statementMonth
  generateForm.bizType = group.primaryBizType
  generateForm.partnerId = group.partnerId
  const partner = supplierOptions.value.find((item) => String(item.id) === String(group.partnerId))
  generateForm.partnerName = partner?.fullName || group.partnerName
  await loadCandidateMonths(group.primaryBizType)
  applyBootstrapCandidates()
}
function applyBootstrapCandidates() {
  candidateRows.value = mergeCandidateRows((launchBootstrap.value.candidates || []).filter((row) => (
    row.bizType === generateForm.bizType
    && (!row.statementMonth || !generateForm.statementMonth || row.statementMonth === generateForm.statementMonth)
    && (!generateForm.partnerId || Number(row.partnerId) === Number(generateForm.partnerId))
  )))
  candidateTotal.value = candidateRows.value.length
}
function dataOf(response) {
  return response?.data ?? response ?? {}
}
function responseArray(response) {
  const value = dataOf(response)
  return Array.isArray(value) ? value : []
}
async function loadCandidateMonths(bizType = generateForm.bizType) {
  const [allRes, completeRes] = await Promise.all([
    reconcileStatementApi.candidateMonths({ bizType, completeOnly: false }),
    reconcileStatementApi.candidateMonths({ bizType, completeOnly: true }),
  ])
  candidateMonthOptions.value = responseArray(allRes)
  completeCandidateMonths.value = responseArray(completeRes)
}
function normalizeCandidateCompany(item = {}) {
  return {
    ...item,
    id: item.id ?? item.ID,
    partnerName: item.partnerName ?? item.partner_name ?? item.name ?? '',
    fullName: item.fullName ?? item.full_name ?? item.name ?? item.partnerName ?? item.partner_name ?? '',
    partnerCode: item.partnerCode ?? item.partner_code ?? item.companyCode ?? item.company_code ?? item.code ?? '',
    statementTemplateCode: item.statementTemplateCode ?? item.statement_template_code ?? 'default',
  }
}
function buildLaunchCandidateGroups(candidates = []) {
  const groups = new Map()
  ;(Array.isArray(candidates) ? candidates : []).forEach((row) => {
    const partnerId = Number(row.partnerId || row.partner_id || 0)
    const partnerName = trimText(row.partnerFullName || row.partner_full_name || row.companyName || row.company_name || row.partnerName || row.partner_name) || '未命名对账单位'
    const statementMonth = trimText(row.targetStatementMonth || row.target_statement_month || row.statementMonth || row.statement_month || launchBootstrap.value.initialMonth || launchBootstrap.value.initial_month)
    const key = `${partnerId}:${statementMonth}`
    if (!groups.has(key)) groups.set(key, { key, partnerId, partnerName, statementMonth, totalCount: 0, eligibleCount: 0, amountWithTax: 0, invoiceAmount: 0, currency: row.currency || row.currencyCode || row.currency_code || '', typeMap: new Map() })
    const group = groups.get(key)
    const bizType = trimText(row.bizType || row.biz_type)
    group.totalCount += 1
    group.eligibleCount += row.eligible === true ? 1 : 0
    group.amountWithTax += Number(row.amountWithTax ?? row.amount_with_tax ?? 0) || 0
    if (bizType) group.typeMap.set(bizType, Number(group.typeMap.get(bizType) || 0) + 1)
  })
  return [...groups.values()]
    .filter((group) => group.eligibleCount > 0)
    .map((group) => ({
      ...group,
      primaryBizType: [...group.typeMap.keys()][0] || 'material',
      typeLabels: [...group.typeMap.entries()].map(([value, count]) => `${bizTypeText(value)} ${count} 条`).join('、') || '-',
    }))
    .sort((left, right) => right.statementMonth.localeCompare(left.statementMonth) || left.partnerName.localeCompare(right.partnerName, 'zh-CN'))
}
function candidateMonthLabel(month) {
  if (!month) return ''
  return completeCandidateMonths.value.includes(month) ? month : `${month}（数据未完整）`
}
async function loadMoldOptions() {
  moldOptionsLoading.value = true
  moldOptionsError.value = ''
  try {
    const res = await reconcileStatementApi.listMolds({ pageNum: 1, pageSize: 1000 })
    moldOptions.value = (res?.rows || res?.data?.rows || res?.data || []).map((item) => ({
      id: Number(item.id ?? item.moldId ?? item.mold_id),
      moldNo: item.moldNo ?? item.mold_no ?? item.code ?? '',
      projectNo: item.projectNo ?? item.project_no ?? '',
    })).filter((item) => item.id && item.moldNo)
  } catch (error) {
    moldOptions.value = []
    moldOptionsError.value = error.message || '加载模具失败'
  } finally {
    moldOptionsLoading.value = false
  }
}
async function loadCandidateAssemblyOptions(moldId) {
  assemblyOptions.value = []
  assemblyOptionsError.value = ''
  if (!moldId || !showCandidateAssemblyFields.value) return
  assemblyOptionsLoading.value = true
  try {
    const res = await reconcileStatementApi.listAssemblies({ pageNum: 1, pageSize: 1000, moldId })
    assemblyOptions.value = (res?.rows || res?.data?.rows || res?.data || []).map((row) => ({
      id: Number(row.id ?? row.assemblyId ?? row.assembly_id),
      assemblyNo: row.assemblyNo ?? row.assembly_no ?? '',
      projectNo: row.projectNo ?? row.project_no ?? '',
      moldNo: row.moldNo ?? row.mold_no ?? selectedMold.value?.moldNo ?? '',
    })).filter((row) => row.id && row.assemblyNo)
  } catch (error) {
    assemblyOptions.value = []
    assemblyOptionsError.value = error.message || '加载组装单失败'
  } finally {
    assemblyOptionsLoading.value = false
  }
}
async function handleCandidateScopeChange() {
  if (generateForm.scopeType !== 'mold_batch') candidateFilters.assemblyId = ''
  await loadCandidateAssemblyOptions(candidateFilters.moldId)
  refreshCandidatesAfterCriteriaChange()
}
async function selectCandidateMold(event) {
  const item = candidateMoldOptions.value[Number(event.detail.value)] || {}
  await applyCandidateMold(item)
}
async function applyCandidateMold(item = {}) {
  candidateFilters.moldId = item.id || ''
  candidateFilters.assemblyId = ''
  await loadCandidateAssemblyOptions(item.id)
  refreshCandidatesAfterCriteriaChange()
}
function selectCandidateAssembly(event) {
  applyCandidateAssembly(assemblyOptions.value[Number(event.detail.value)] || {})
}
function applyCandidateAssembly(item = {}) {
  candidateFilters.assemblyId = item.id || ''
  refreshCandidatesAfterCriteriaChange()
}
function selectAssemblyStatus(event) {
  candidateFilters.assemblyStatus = assemblyStatusOptions[Number(event.detail.value)]?.value ?? ''
  refreshCandidatesAfterCriteriaChange()
}
function clearCandidateSelection() {
  candidateRequestVersion.value += 1
  candidateLoading.value = false
  candidateLoadingMore.value = false
  candidateRows.value = []
  candidateTotal.value = 0
  candidatePageNum.value = 0
  candidateHasMore.value = false
  candidateSelectionMap.value = new Map()
  previewRows.value = []
  previewSummary.value = {}
  previewPayload.value = null
}
function canQueryCandidates() {
  if (!generateForm.statementMonth || !generateForm.bizType || !generateForm.partnerId) return false
  if (generateForm.scopeType === 'mold_batch' && (!candidateFilters.moldId || !candidateFilters.assemblyId)) return false
  return true
}
function refreshCandidatesAfterCriteriaChange() {
  clearCandidateSelection()
  if (canQueryCandidates()) void loadCandidates()
}
function resetCandidateFilters() {
  candidateFilters.moldId = ''
  candidateFilters.assemblyId = ''
  candidateFilters.assemblyStatus = ''
  assemblyOptions.value = []
  clearCandidateSelection()
}
function candidateQueryPayload(pageNum = 1, pageSize = 200) {
  const isMoldBatch = generateForm.scopeType === 'mold_batch'
  const includeAssembly = showCandidateAssemblyFields.value
  return {
    statementMonth: generateForm.statementMonth,
    bizType: generateForm.bizType,
    partnerId: generateForm.partnerId,
    scopeType: generateForm.scopeType,
    moldId: isMoldBatch ? candidateFilters.moldId : undefined,
    filterMoldId: isMoldBatch ? undefined : candidateFilters.moldId,
    assemblyId: isMoldBatch && includeAssembly ? candidateFilters.assemblyId : undefined,
    assemblyStatus: showCandidateAssemblyStatus.value ? candidateFilters.assemblyStatus : undefined,
    pageNum,
    pageSize,
  }
}
async function loadCandidates({ append = false } = {}) {
  if (!validateGenerateForm()) return
  const requestVersion = ++candidateRequestVersion.value
  const pageSize = 200
  const pageNum = append ? candidatePageNum.value + 1 : 1
  if (append) candidateLoadingMore.value = true
  else {
    candidateLoading.value = true
    candidateSelectionMap.value = new Map()
    previewRows.value = []
    previewPayload.value = null
  }
  try {
    const res = await reconcileStatementApi.candidates(candidateQueryPayload(pageNum, pageSize))
    if (requestVersion !== candidateRequestVersion.value) return
    const currentRows = res?.rows || res?.data?.rows || (Array.isArray(res?.data) ? res.data : [])
    const expectedTotal = Number(res?.total ?? res?.data?.total ?? 0) || 0
    const allRowsByLedgerId = new Map((append ? candidateRows.value : []).map((row) => [candidateSelectionKey(row), row]).filter(([key]) => key))
    currentRows.forEach((row) => {
      const ledgerId = candidateSelectionKey(row)
      if (ledgerId) allRowsByLedgerId.set(ledgerId, row)
    })
    const allRows = [...allRowsByLedgerId.values()]
    const mergedRows = mergeCandidateRows(allRows)
    candidateRows.value = mergedRows
    candidateTotal.value = expectedTotal || mergedRows.length
    candidatePageNum.value = pageNum
    candidateHasMore.value = expectedTotal > 0 ? allRows.length < expectedTotal : currentRows.length === pageSize
  } catch (error) {
    if (requestVersion !== candidateRequestVersion.value) return
    if (!append) {
      candidateRows.value = []
      candidateTotal.value = 0
      candidatePageNum.value = 0
      candidateHasMore.value = false
    }
    toast.showErrorToast(error.message || '加载未对账明细失败')
  } finally {
    if (requestVersion === candidateRequestVersion.value) {
      candidateLoading.value = false
      candidateLoadingMore.value = false
    }
  }
}
function loadMoreCandidates() {
  if (!candidateHasMore.value || candidateLoading.value || candidateLoadingMore.value) return
  void loadCandidates({ append: true })
}
async function selectAllCandidatePages() {
  if (!validateGenerateForm() || candidateLoading.value || candidateLoadingMore.value) return
  const requestVersion = ++candidateRequestVersion.value
  candidateLoadingMore.value = true
  try {
    const pageSize = 200
    const allRowsByLedgerId = new Map()
    let pageNum = 1
    let expectedTotal = 0
    while (pageNum <= 500) {
      const res = await reconcileStatementApi.candidates(candidateQueryPayload(pageNum, pageSize))
      if (requestVersion !== candidateRequestVersion.value) return
      const currentRows = res?.rows || res?.data?.rows || (Array.isArray(res?.data) ? res.data : [])
      expectedTotal = Number(res?.total ?? res?.data?.total ?? expectedTotal) || 0
      currentRows.forEach((row) => {
        const key = candidateSelectionKey(row)
        if (key) allRowsByLedgerId.set(key, row)
      })
      if (!currentRows.length || (expectedTotal > 0 ? allRowsByLedgerId.size >= expectedTotal : currentRows.length < pageSize)) break
      pageNum += 1
    }
    const allRows = [...allRowsByLedgerId.values()]
    const mergedRows = mergeCandidateRows(allRows)
    const eligibleRows = mergedRows.filter((row) => row?.eligible === true)
    const allLedgerIds = uniqueSortedLedgerIds(eligibleRows.flatMap(candidateLedgerIds))
    candidateRows.value = mergedRows
    candidateTotal.value = expectedTotal || mergedRows.length
    candidatePageNum.value = pageNum
    candidateHasMore.value = expectedTotal > allRows.length
    if (candidateHasMore.value) throw new Error(`ERP 返回 ${expectedTotal} 个候选，但只读取到 ${allRows.length} 个，请重新查询`)
    if (allLedgerIds.length > RECONCILE_CANDIDATE_SELECTION_LIMIT) {
      toast.showToast(`全部可发起候选包含 ${allLedgerIds.length} 条流水，超过 ${RECONCILE_CANDIDATE_SELECTION_LIMIT} 条，请缩小筛选范围`)
      return
    }
    candidateSelectionMap.value = new Map(eligibleRows.map((row) => [candidateSelectionKey(row), row]))
    previewRows.value = []
    previewPayload.value = null
  } catch (error) {
    if (requestVersion === candidateRequestVersion.value) toast.showErrorToast(error.message || '读取全部候选失败')
  } finally {
    if (requestVersion === candidateRequestVersion.value) candidateLoadingMore.value = false
  }
}
function candidateSelectionKey(row = {}) {
  const ledgerIds = uniqueSortedLedgerIds(candidateLedgerIds(row))
  if (ledgerIds.length) return `ledger:${ledgerIds.join(',')}`
  const fallback = row.id ?? row.ledgerId ?? row.ledger_id
  return fallback == null || String(fallback).trim() === '' ? '' : `row:${String(fallback).trim()}`
}

function candidateIsReturn(row = {}) {
  const action = trimText(row.businessAction || row.business_action).toLowerCase()
  const direction = trimText(row.direction).toLowerCase()
  return action === 'supplier_return' || direction === 'out'
}

function mergeCandidateRows(rows = []) {
  const groups = new Map()
  for (const row of Array.isArray(rows) ? rows : []) {
    const orderNo = row.purchaseOrderNo || row.purchase_order_no || row.inboundNo || row.inbound_no || row.returnNo || row.return_no || ''
    const material = row.materialCode || row.material_code || row.partNo || row.part_no || row.materialName || row.material_name || ''
    const orderDetail = row.purchaseOrderDetailId || row.purchase_order_detail_id || material
    const key = [row.partnerId || row.partner_id || '', row.bizType || row.biz_type || '', orderNo, orderDetail].join('|')
    const existing = groups.get(key)
    if (existing) {
      existing.rows.push(row)
      existing.ledgerIds = uniqueSortedLedgerIds([...existing.ledgerIds, ...candidateLedgerIds(row)])
    } else {
      groups.set(key, { rows: [row], ledgerIds: uniqueSortedLedgerIds(candidateLedgerIds(row)) })
    }
  }
  return [...groups.values()].map(({ rows: sourceRows, ledgerIds }) => {
    const normalRows = sourceRows.filter((row) => !candidateIsReturn(row))
    const returnRows = sourceRows.filter(candidateIsReturn)
    const preferred = normalRows[0] || sourceRows[0] || {}
    const backendMerged = sourceRows.length === 1 && ledgerIds.length > 1
    const readFieldValue = (row, camelField, snakeField) => {
      return row?.[camelField] ?? row?.[snakeField] ?? 0
    }
    const signedAmount = (camelField, snakeField) => {
      if (backendMerged) return Number(readFieldValue(preferred, camelField, snakeField) || 0)
      const inboundAmount = normalRows.reduce((sum, row) => sum + Math.abs(Number(readFieldValue(row, camelField, snakeField)) || 0), 0)
      if (!returnRows.length) return inboundAmount
      const inboundQuantity = normalRows.reduce((sum, row) => sum + Math.abs(Number(row.quantity ?? row.quantity_amount ?? 0) || 0), 0)
      const returnQuantity = returnRows.reduce((sum, row) => sum + Math.abs(Number(row.quantity ?? row.quantity_amount ?? 0) || 0), 0)
      const returned = inboundQuantity > 0 ? inboundAmount * returnQuantity / inboundQuantity : 0
      return Math.max(inboundAmount - returned, 0)
    }
    const inboundWeight = (field) => {
      const values = normalRows.filter((row) => row[field] !== undefined && row[field] !== null).map((row) => Math.abs(Number(row[field]) || 0))
      return values.length ? values.reduce((sum, value) => sum + value, 0) : null
    }
    const inboundQuantity = normalRows.reduce((sum, row) => sum + Math.abs(Number(row.quantity ?? row.quantity_amount ?? row.inboundQuantity ?? row.inbound_quantity ?? 0) || 0), 0)
    const returnQuantity = returnRows.reduce((sum, row) => sum + Math.abs(Number(row.quantity ?? row.quantity_amount ?? row.returnQuantity ?? row.return_quantity ?? row.returnedQuantity ?? row.returned_quantity ?? 0) || 0), 0)
    const directInboundQuantity = Number(preferred.inboundQuantity ?? preferred.inbound_quantity ?? 0)
    const directReturnQuantity = Number(preferred.returnQuantity ?? preferred.return_quantity ?? preferred.returnedQuantity ?? preferred.returned_quantity ?? 0)
    const effectiveInboundQuantity = inboundQuantity > 0 ? inboundQuantity : (Number.isFinite(directInboundQuantity) ? Math.max(directInboundQuantity, 0) : 0)
    const effectiveReturnQuantity = returnQuantity > 0 ? returnQuantity : (Number.isFinite(directReturnQuantity) ? Math.max(directReturnQuantity, 0) : 0)
    const returnQuantityOverflow = effectiveInboundQuantity > 0 && effectiveReturnQuantity > effectiveInboundQuantity + 0.000001
    const blockedReasons = [...new Set(sourceRows.flatMap((row) => row.blockedReasons || row.blocked_reasons || []))]
    if (returnQuantityOverflow && !blockedReasons.includes('return_quantity_exceeds_inbound')) blockedReasons.push('return_quantity_exceeds_inbound')
    const merged = {
      ...preferred,
      ledgerId: ledgerIds[0] || Number(preferred.ledgerId || preferred.ledger_id || 0),
      ledgerIds,
      totalWeight: inboundWeight('totalWeight') ?? inboundWeight('total_weight'),
      actualWeight: inboundWeight('actualWeight') ?? inboundWeight('actual_weight'),
      amountWithoutTax: signedAmount('amountWithoutTax', 'amount_without_tax'),
      amountWithTax: signedAmount('amountWithTax', 'amount_with_tax'),
      taxAmount: signedAmount('taxAmount', 'tax_amount'),
      exceptionCount: Math.max(...sourceRows.map((row) => Number(row.exceptionCount ?? row.exception_count ?? 0)), 0),
      unresolvedSettlementExceptionCount: Math.max(...sourceRows.map((row) => Number(row.unresolvedSettlementExceptionCount ?? row.unresolved_settlement_exception_count ?? 0)), 0),
      inboundQuantity: effectiveInboundQuantity || preferred.inboundQuantity || preferred.inbound_quantity,
      returnQuantity: effectiveReturnQuantity || preferred.returnQuantity || preferred.return_quantity || preferred.returnedQuantity || preferred.returned_quantity,
      returnedQuantity: effectiveReturnQuantity || preferred.returnedQuantity || preferred.returned_quantity,
      eligible: sourceRows.every((row) => row.eligible === true) && !returnQuantityOverflow,
      blockedReasons,
      inboundNo: preferred.inboundNo || preferred.inbound_no || sourceRows.find((row) => row.inboundNo || row.inbound_no)?.inboundNo || sourceRows.find((row) => row.inbound_no)?.inbound_no,
      returnNo: sourceRows.find((row) => row.returnNo || row.return_no)?.returnNo || sourceRows.find((row) => row.return_no)?.return_no,
    }
    const totalWeight = Number(merged.totalWeight)
    const actualWeight = Number(merged.actualWeight)
    merged.weightDifference = Number.isFinite(totalWeight) && Number.isFinite(actualWeight) ? Number((actualWeight - totalWeight).toFixed(3)) : null
    return merged
  })
}

function weightText(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(3) : '-'
}

function signedWeightText(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '-'
  return `${number > 0 ? '+' : ''}${number.toFixed(3)}`
}

function candidateAmountTitle(row = {}) {
  if (candidateLedgerIds(row).length > 1) return '订单明细合并后的结算基数，尚未计入异常扣款或补价'
  return candidateIsReturn(row) ? '退货按协商金额方向记负' : '采购入库价税合计'
}

function candidateRowAdjustment(row = {}) {
  return toNumber(row.adjustmentAmount ?? row.adjustment_amount, 0)
}
function candidateBusinessAdjustmentText(row = {}) {
  const amount = Number(row.adjustmentAmount ?? row.adjustment_amount ?? 0)
  if (!Number.isFinite(amount) || Math.abs(amount) < 0.000001) return '-'
  const label = trimText(row.adjustmentLabel || row.adjustment_label) || (amount < 0 ? '扣款' : '补价')
  return `${label} ${currencyMoney(Math.abs(amount), row)}`
}
function candidateSettlementAmount(row = {}) {
  return Number((reconcileCandidateSignedValue(row, 'amountWithTax') + candidateRowAdjustment(row)).toFixed(2))
}
function previewRowAdjustment(row = {}) {
  const directAmount = candidateRowAdjustment(row)
  if (Math.abs(directAmount) > 0) return directAmount
  const rowLedgerIds = new Set(candidateLedgerIds(row).map(Number).filter((value) => value > 0))
  if (!rowLedgerIds.size) return directAmount
  const summaryBreakdown = previewSummary.value?.adjustmentBreakdown ?? previewSummary.value?.adjustment_breakdown
  const summaryAmount = (Array.isArray(summaryBreakdown) ? summaryBreakdown : []).reduce((total, item) => {
    const itemLedgerIds = new Set(candidateLedgerIds(item).map(Number).filter((value) => value > 0))
    if (![...rowLedgerIds].some((value) => itemLedgerIds.has(value))) return total
    return total + toNumber(item?.amount, 0)
  }, 0)
  return Number((-summaryAmount).toFixed(2))
}
function previewBusinessAdjustmentText(row = {}) {
  const amount = previewRowAdjustment(row)
  if (Math.abs(amount) < 0.000001) return '-'
  return `${amount < 0 ? '扣款' : '补价'} ${currencyMoney(Math.abs(amount), row)}`
}
function previewSettlementResultText(row = {}) {
  const amount = Number((toNumber(row.amountWithTax ?? row.amount_with_tax, 0) + previewRowAdjustment(row)).toFixed(2))
  return settlementResultText(amount, row, false)
}
function candidateCurrencyMoney(value) {
  return currencyMoney(value, selectedCandidateRows.value[0] || candidateRows.value[0] || {})
}
function settlementAdjustmentDirectionText(value, source = {}, externalView = false, aggregate = false) {
  const amount = Number(value || 0)
  const accountName = externalView ? '应收' : '应付'
  if (amount === 0) return aggregate ? `${accountName}无变化` : '-'
  return `${accountName}${aggregate ? '净' : ''}${amount > 0 ? '增加' : '减少'} ${currencyMoney(Math.abs(amount), source)}`
}
function settlementResultText(value, source = {}, externalView = false) {
  const amount = Number(value || 0)
  if (amount < 0) return `${externalView ? '应退采购方' : '供应商应返/可抵扣'} ${currencyMoney(Math.abs(amount), source)}`
  return `${externalView ? '本次应收' : '本次应付'} ${currencyMoney(amount, source)}`
}
function candidateSettlementResultText(value, source = {}) {
  return settlementResultText(value, Object.keys(source || {}).length ? source : selectedCandidateRows.value[0] || candidateRows.value[0] || {}, false)
}
function candidateSettlementBreakdown(row = {}) {
  const adjustment = candidateRowAdjustment(row)
  return [
    { label: '结算基数', value: currencyMoney(reconcileCandidateSignedValue(row, 'amountWithTax'), row) },
    { label: '扣/补金额', value: candidateBusinessAdjustmentText(row) },
    { label: '应付调整', value: settlementAdjustmentDirectionText(adjustment, row, false) },
    { label: '本次结算', value: candidateSettlementResultText(candidateSettlementAmount(row), row) },
  ]
}
function candidateBreakdownKey(row = {}) {
  return candidateSelectionKey(row) || String(row.ledgerNo || row.ledger_no || row.id || '')
}
function candidateBreakdownExpanded(row = {}) {
  return expandedCandidateBreakdownKeys.value.has(candidateBreakdownKey(row))
}
function toggleCandidateBreakdown(row = {}) {
  const key = candidateBreakdownKey(row)
  if (!key) return
  const next = new Set(expandedCandidateBreakdownKeys.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedCandidateBreakdownKeys.value = next
}
function candidateSelected(row = {}) {
  return candidateSelectionMap.value.has(candidateSelectionKey(row))
}
function toggleCandidate(row = {}) {
  if (row.eligible !== true) {
    toast.showToast(candidateBlockedReason(row))
    return
  }
  const selectionKey = candidateSelectionKey(row)
  if (!selectionKey) return
  const next = new Map(candidateSelectionMap.value)
  if (next.has(selectionKey)) next.delete(selectionKey)
  else {
    next.set(selectionKey, row)
    const ledgerCount = uniqueSortedLedgerIds([...next.values()].flatMap(candidateLedgerIds)).length
    if (ledgerCount > RECONCILE_CANDIDATE_SELECTION_LIMIT) {
      toast.showToast(`选择该候选后将达到 ${ledgerCount} 条流水，一次最多 ${RECONCILE_CANDIDATE_SELECTION_LIMIT} 条`)
      return
    }
  }
  candidateSelectionMap.value = next
  previewRows.value = []
  previewPayload.value = null
}
function toggleAllCandidates() {
  const next = new Map(candidateSelectionMap.value)
  if (allCandidatesSelected.value) selectableCandidateRows.value.forEach((row) => next.delete(candidateSelectionKey(row)))
  else {
    const allLedgerIds = uniqueSortedLedgerIds(selectableCandidateRows.value.flatMap(candidateLedgerIds))
    if (allLedgerIds.length > RECONCILE_CANDIDATE_SELECTION_LIMIT) {
      toast.showToast(`当前可发起候选包含 ${allLedgerIds.length} 条流水，超过 ${RECONCILE_CANDIDATE_SELECTION_LIMIT} 条，请缩小筛选范围`)
      return
    }
    selectableCandidateRows.value.forEach((row) => next.set(candidateSelectionKey(row), row))
  }
  candidateSelectionMap.value = next
  previewRows.value = []
  previewPayload.value = null
}
function candidateBlockedReason(row = {}) {
  const reasons = Array.isArray(row.blockedReasons) ? row.blockedReasons : (Array.isArray(row.blocked_reasons) ? row.blocked_reasons : [])
  const labels = {
    partner_missing: '伙伴缺失',
    partner_config_missing: '伙伴对账配置缺失',
    already_in_active_statement: '已进入有效对账单',
    business_action_not_billable: '业务动作不可结算',
    scope_policy_mismatch: '发起口径与伙伴策略不一致',
    relation_confirmation_required: '项目/模具关系待确认',
    relation_unresolved: '项目/模具关系未解析',
    project_relation_missing: '项目关联缺失',
    mold_relation_missing: '模具关联缺失',
    assembly_relation_missing: '组装单关联缺失',
    assembly_not_found: '组装单不存在',
    assembly_relation_conflict: '组装单关联冲突',
    assembly_scope_unresolved: '组装范围未明确',
    assembly_pending: '组装尚未开始',
    assembly_cancelled: '组装已取消',
    assembly_status_unsupported: '组装状态不支持对账',
    scope_mold_mismatch: '模具不属于当前范围',
    scope_assembly_mismatch: '组装单不属于当前范围',
    source_identity_missing: '来源明细缺失',
    unit_price_missing: '单价缺失',
    tax_rate_missing: '税率缺失',
    tax_included_missing: '含税口径缺失',
    amount_without_tax_missing: '未税金额缺失',
    tax_amount_missing: '税额缺失',
    amount_with_tax_missing: '价税合计缺失',
    tax_policy_mismatch: '税务口径与伙伴配置不一致',
    currency_unsupported: '币种暂不支持',
    settlement_exception_unresolved: '关联异常尚未完成品质结算确认',
    quality_reconcile_confirmation_required: '尚未经过品质对账确认',
    return_quantity_exceeds_inbound: '累计退货量超过入库量',
    return_qty_exceeds_inbound: '累计退货量超过入库量',
    returned_quantity_exceeds_inbound: '累计退货量超过入库量',
    returned_qty_exceeds_inbound: '累计退货量超过入库量',
    supplier_return_over_inbound: '累计退货量超过入库量',
  }
  if (reasons.length) return reasons.map((reason) => labels[reason] || reason).join('；')
  return trimText(row.ineligibleReason || row.ineligible_reason || row.blockReason || row.block_reason || row.reason) || 'ERP 判定该流水当前不可发起'
}
function selectedCandidateEligibilityError() {
  const blocked = selectedCandidateRows.value.find((row) => row?.eligible !== true
    || (Array.isArray(row?.blockedReasons) && row.blockedReasons.length)
    || (Array.isArray(row?.blocked_reasons) && row.blocked_reasons.length))
  return blocked ? candidateBlockedReason(blocked) : ''
}
function candidateQualityStatusText(row = {}) {
  return trimText(row.qualityReconcileStatus || row.quality_reconcile_status || 'pending').toLowerCase() === 'approved' ? '已放行' : '待品质放行'
}
function candidateQualityConfirmationText(row = {}) {
  if (candidateQualityStatusText(row) !== '已放行') return ''
  const confirmedAt = row.qualityReconcileConfirmedAt || row.quality_reconcile_confirmed_at
  return confirmedAt ? ` · 放行时间 ${dateTimeText(confirmedAt)}` : ''
}
function candidateBusinessMeta(row = {}) {
  return [reconcileCandidateActionText(row), reconcileCandidateDocumentNo(row)].filter(Boolean).join(' · ')
}
function candidatePartnerFullName(row = {}) {
  const partner = supplierOptions.value.find((item) => String(item.id) === String(row.partnerId || row.partner_id))
  return partner?.fullName || row.partnerFullName || row.partner_full_name || row.companyName || row.company_name || row.partnerName || row.partner_name || '-'
}
function candidateSubjectText(row = {}) {
  return displayText(row.partName || row.part_name || row.partNo || row.part_no || row.processName || row.process_name || row.materialName || row.material_name || row.materialNo || row.material_no, '未维护对象')
}
function periodInclusionText(row = {}) {
  if (isCarryoverRow(row)) return '上月流水归入本月'
  return '目标月份流水'
}
function isCarryoverRow(row = {}) {
  return row.isCarryover === true
    || Number(row.isCarryover) === 1
    || row.is_carryover === true
    || Number(row.is_carryover) === 1
    || row.periodIncludedFromPreviousMonth === true
    || row.period_included_from_previous_month === true
}
function periodInclusionBasisText(row = {}, statementMonth = '') {
  const targetMonth = statementMonth || row.targetStatementMonth || row.target_statement_month || '本月'
  const carryoverReason = trimText(row.carryoverReason || row.carryover_reason)
  if (isCarryoverRow(row) || carryoverReason === 'assembly_completed_previous_month_pending') {
    return `上月未对账，且在${targetMonth}组装完成`
  }
  return `流水发生在${row.sourceMonth || row.source_month || targetMonth}`
}
function selectedExpectedAssemblyStatus() {
  if (!showCandidateAssemblyStatus.value) return null
  if (candidateFilters.assemblyStatus !== '' && candidateFilters.assemblyStatus !== null && candidateFilters.assemblyStatus !== undefined) return Number(candidateFilters.assemblyStatus)
  const values = new Set(selectedCandidateRows.value.map((row) => row.assemblyStatus ?? row.assembly_status).filter((value) => value !== undefined && value !== null && value !== '').map(Number))
  return values.size === 1 ? [...values][0] : null
}
function selectedPolicyField(field, snakeField) {
  const values = new Set(selectedCandidateRows.value.map((row) => row[field] ?? row[snakeField]).filter((value) => value !== undefined && value !== null && value !== ''))
  return values.size === 1 ? [...values][0] : undefined
}
function validateSelectedGenerationAuthority() {
  for (const [field, snakeField, label] of [['periodPolicyVersion', 'period_policy_version', '期间策略版本'], ['lookbackMonths', 'lookback_months', '回溯月数']]) {
    const values = new Set(selectedCandidateRows.value.map((row) => row[field] ?? row[snakeField]).filter((value) => value !== undefined && value !== null && value !== ''))
    if (values.size > 1) {
      toast.showToast(`所选流水的${label}不一致，请重新查询 ERP 候选`)
      return false
    }
  }
  if (showCandidateAssemblyStatus.value && generateForm.scopeType === 'mold_batch' && selectedExpectedAssemblyStatus() === null) {
    toast.showToast('所选模具批次流水的组装状态不一致')
    return false
  }
  return true
}
function buildGeneratePayload() {
  const isMoldBatch = generateForm.scopeType === 'mold_batch'
  const businessPayload = {
    ledgerIds: selectedCandidateLedgerIds.value,
    scopeType: generateForm.scopeType,
    moldId: isMoldBatch ? Number(candidateFilters.moldId) : null,
    assemblyId: isMoldBatch && showCandidateAssemblyFields.value ? Number(candidateFilters.assemblyId) : null,
    statementMonth: generateForm.statementMonth,
    bizType: generateForm.bizType,
    partnerId: Number(generateForm.partnerId),
    expectedAssemblyStatus: selectedExpectedAssemblyStatus(),
    triggerMode: 'manual',
    generationSource: 'manual',
    periodPolicyVersion: selectedPolicyField('periodPolicyVersion', 'period_policy_version') ?? launchBootstrap.value.periodPolicyVersion ?? launchBootstrap.value.period_policy_version,
    lookbackMonths: selectedPolicyField('lookbackMonths', 'lookback_months') ?? launchBootstrap.value.lookbackMonths ?? launchBootstrap.value.lookback_months,
    remark: generateForm.remark ?? null,
  }
  const fingerprint = JSON.stringify(businessPayload)
  if (generateIdempotencyState.value.fingerprint !== fingerprint) {
    const key = generateIdempotencyState.value.fingerprint === undefined ? generateIdempotencyState.value.key : newIdempotencyKey()
    generateIdempotencyState.value = { fingerprint, key }
  }
  return { ...businessPayload, idempotencyKey: generateIdempotencyState.value.key }
}
function newIdempotencyKey(prefix = 'reconcile') {
  if (globalThis.crypto?.randomUUID) return `${prefix}-${globalThis.crypto.randomUUID()}`
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}
async function exportPreview() {
  if (!canExportPreview.value) {
    toast.showToast('当前账号无权导出对账预览')
    return
  }
  if (!previewPayload.value || previewExporting.value) return
  previewExporting.value = true
  try {
    const file = await reconcileStatementApi.downloadPreview(previewPayload.value, `${generateForm.partnerName || '对账单'}${generateForm.statementMonth || ''}预览.xlsx`)
    await openExportedFile(file)
    toast.showSuccessToast('预览已导出')
  } catch (error) {
    toast.showErrorToast(error.message || '导出预览失败')
  } finally {
    previewExporting.value = false
  }
}
async function loadApprovalLaunchConfig() {
  approvalLaunchLoading.value = true
  try {
    const configRes = await reconcileStatementApi.launchConfig(RECONCILE_WORKFLOW_PROCESS_CODE)
    approvalLaunchConfig.value = dataOf(configRes) || {}
  } catch (error) {
    approvalLaunchConfig.value = null
    toast.showErrorToast(error.message || '读取采购对账审批模板失败，请检查流程定义')
  } finally {
    approvalLaunchLoading.value = false
  }
}
async function toggleLaunchApprovalFlow() {
  if (approvalLaunchVisible.value) {
    approvalLaunchVisible.value = false
    return
  }
  approvalLaunchVisible.value = true
  if (!approvalLaunchConfig.value && !approvalLaunchLoading.value) await loadApprovalLaunchConfig()
}
function nodeTypeValue(node = {}) {
  return String(node.nodeType ?? node.node_type ?? node.type ?? '').toLowerCase()
}
function launchNodeCode(node = {}) {
  return node.nodeCode ?? node.node_code ?? ''
}
function launchNodeName(node = {}) {
  return node.nodeName ?? node.node_name ?? '-'
}
function isReconcileParallelStartNode(node = {}) {
  const explicit = node.parallel ?? node.isParallel ?? node.is_parallel ?? node.parallelGroup ?? node.parallel_group
  if (explicit !== undefined && explicit !== null && explicit !== '') return explicit === true || Number(explicit) === 1 || String(explicit).toLowerCase() === 'true'
  const order = Number(node.nodeOrder ?? node.node_order ?? 0)
  if (!order) return false
  const rawNodes = approvalLaunchConfig.value?.nodes || []
  return rawNodes.filter((item) => Number(item.nodeOrder ?? item.node_order ?? 0) === order).length > 1
}
function launchNodeCandidateUsers(node = {}) {
  const users = Array.isArray(node.candidateUsers)
    ? node.candidateUsers
    : (Array.isArray(node.candidate_users) ? node.candidate_users : [])
  return users.map((user) => {
    const roleName = user.roleName || user.role_name || ''
    const deptName = user.deptName || user.dept_name || ''
    const rawPostNames = user.postNames || user.post_names || []
    const postNames = Array.isArray(rawPostNames) ? rawPostNames.join('、') : String(rawPostNames || '')
    return {
      value: Number(user.userId ?? user.user_id),
      label: user.nickName || user.nick_name || user.userName || user.user_name || '',
      meta: [roleName, deptName, postNames].filter(Boolean).join(' / '),
    }
  }).filter((user) => user.value && user.label)
}
function launchNodePeopleText(node = {}) {
  const resolved = node.resolvedAssigneeUsers || node.resolved_assignee_users
  const resolvedNames = (Array.isArray(resolved) ? resolved : []).map((user) => user.nickName || user.nick_name || user.userName || user.user_name).filter(Boolean)
  if (resolvedNames.length) return resolvedNames.join('、')
  const users = launchNodeCandidateUsers(node)
  const directIds = new Set((node.approverUserIds || node.approver_user_ids || []).map(Number).filter(Boolean))
  const directNames = users.filter((user) => directIds.has(user.value)).map((user) => user.label)
  const fallbackNames = [...users].sort((left, right) => left.value - right.value).slice(0, 1).map((user) => user.label)
  return (directNames.length ? directNames : fallbackNames).join('、') || '未配置审批人'
}
function validateGenerateForm() {
  if (!generateForm.statementMonth || !generateForm.bizType || !generateForm.partnerId) {
    toast.showToast('请选择月份、业务类型和供应商/加工方')
    return false
  }
  if (generateForm.scopeType === 'mold_batch' && (!candidateFilters.moldId || !candidateFilters.assemblyId)) {
    toast.showToast('模具批次发起必须选择模具和组装单')
    return false
  }
  return true
}
function validateCandidateSelectionLimit() {
  if (selectedCandidateLedgerIds.value.length <= RECONCILE_CANDIDATE_SELECTION_LIMIT) return true
  toast.showToast(`一次最多选择 ${RECONCILE_CANDIDATE_SELECTION_LIMIT} 条流水`)
  return false
}
async function previewStatement() {
  if (!validateGenerateForm()) return
  if (!selectedCandidateRows.value.length) {
    toast.showToast('请先勾选 ERP 标记为可发起的明细')
    return
  }
  const selectedBlockedReason = selectedCandidateEligibilityError()
  if (selectedBlockedReason) {
    toast.showToast(`所选流水不可发起：${selectedBlockedReason}`)
    return
  }
  if (!validateCandidateSelectionLimit()) return
  if (!validateSelectedGenerationAuthority()) return
  if (previewLoading.value) return
  previewLoading.value = true
  try {
    const requestPayload = buildGeneratePayload()
    const res = await reconcileStatementApi.preview(requestPayload)
    const payload = dataOf(res) || {}
    previewSummary.value = payload
    previewRows.value = (payload.rows || payload.details || []).map(normalizeDetailRow)
    previewPayload.value = requestPayload
    generatePopup.value?.close()
    previewPopup.value?.open('bottom')
  } catch (error) {
    toast.showErrorToast(error.message || '预览对账单失败')
  } finally {
    previewLoading.value = false
  }
}
function generateStatement() {
  const selectedBlockedReason = selectedCandidateEligibilityError()
  if (selectedBlockedReason) {
    toast.showToast(`所选流水不可生成：${selectedBlockedReason}`)
    return
  }
  if (!validateCandidateSelectionLimit()) return
  if (!previewRows.value.length || generateLoading.value) return
  uni.showModal({ title: '确认生成', content: '生成后将进入对账流程，是否继续？', confirmColor: '#2563eb', success: async (res) => {
    if (!res.confirm) return
    generateLoading.value = true
    try {
      const result = await reconcileStatementApi.generate(buildGeneratePayload())
      toast.showSuccessToast(`生成成功${result?.data?.statementNo ? `：${result.data.statementNo}` : ''}`)
      closePreview(false)
      closeGenerate()
      reload()
    } catch (error) {
      toast.showErrorToast(error.message || '生成对账单失败')
    } finally {
      generateLoading.value = false
    }
  } })
}
function canExport(row) {
  return row?.id && (isInternalUser.value ? hasAnyPermission(['reconcile:statement:export']) : hasAnyPermission(['supplier:reconcile:export']))
}
function canOpenDetail(row = {}) {
  if (!row?.id) return false
  return isInternalUser.value
    ? hasAnyPermission(['reconcile:statement:detail'])
    : hasAnyPermission(['supplier:reconcile:list'])
}
async function exportStatement(row) {
  if (!row?.id) return
  uni.showLoading({ title: '正在导出', mask: true })
  try {
    const file = await reconcileStatementApi.downloadExport(row.id, isExternalUser.value, `${row.statementNo || 'statement'}.xlsx`)
    uni.hideLoading()
    await openExportedFile(file)
    toast.showSuccessToast('对账单导出成功')
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error.message || '对账单导出失败')
  }
}
async function openExportedFile(file) {
  let filePath = typeof file === 'string' ? file : file?.tempFilePath
  const fileName = typeof file === 'string' ? `statement_export_${Date.now()}.xlsx` : (file?.fileName || `statement_export_${Date.now()}.xlsx`)
  if (!filePath && file?.data) {
    const fileSystemManager = uni.getFileSystemManager?.() || globalThis.wx?.getFileSystemManager?.()
    const userDataPath = globalThis.wx?.env?.USER_DATA_PATH
    if (!fileSystemManager || !userDataPath) throw new Error('当前小程序环境无法保存导出文件')
    const safeName = String(fileName).replace(/[\\/:*?"<>|]/g, '_')
    filePath = `${userDataPath}/${Date.now()}_${safeName}`
    await new Promise((resolve, reject) => fileSystemManager.writeFile({
      filePath,
      data: file.data,
      success: resolve,
      fail: (error) => reject(new Error(error?.errMsg || '导出文件写入失败')),
    }))
  }
  if (!filePath) throw new Error('ERP 未返回可打开的导出文件')
  if (typeof document !== 'undefined' && String(filePath).startsWith('blob:')) {
    const link = document.createElement('a')
    link.href = filePath
    link.download = fileName
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => {
      if (typeof URL !== 'undefined') URL.revokeObjectURL(filePath)
    }, 30000)
    return filePath
  }
  await new Promise((resolve, reject) => uni.openDocument({ filePath, showMenu: true, success: resolve, fail: (error) => reject(new Error(error?.errMsg || '打开导出文件失败')) }))
  return filePath
}

function timelineEventsOf(response) {
  const value = dataOf(response)
  if (Array.isArray(value)) return value
  return Array.isArray(value.events) ? value.events : []
}
async function refreshCurrentDetail(expectedStatementId = null) {
  const statementId = Number(detailStatement.value?.id || 0)
  if (!detailOpen.value || !statementId) return
  if (expectedStatementId !== null && Number(expectedStatementId) !== statementId) return
  const currentTaskId = Number(statementContinuation.value.currentTaskId || statementContinuation.value.current_task_id || 0)
  await openDetail(detailStatement.value, currentTaskId ? { taskId: currentTaskId } : {})
}
function sourceDocumentText(row = {}) {
  return [
    row.purchaseOrderNo || row.purchase_order_no ? `采购订单：${row.purchaseOrderNo || row.purchase_order_no}` : '',
    row.deliveryNo || row.delivery_no ? `发货单：${row.deliveryNo || row.delivery_no}` : '',
    row.inboundNo || row.inbound_no ? `入库单：${row.inboundNo || row.inbound_no}` : '',
    row.inspectionNo || row.inspection_no ? `质检单：${row.inspectionNo || row.inspection_no}` : '',
    row.returnNo || row.return_no ? `退货单：${row.returnNo || row.return_no}` : '',
    row.outsourceOrderNo || row.outsource_order_no ? `委外单：${row.outsourceOrderNo || row.outsource_order_no}` : '',
  ].filter(Boolean).join(' / ') || row.sourceChainText || row.source_chain_text || row.ledgerNo || row.ledger_no || '-'
}
function sourceChainSourceText(row = {}) {
  return row.sourceChainText || row.source_chain_text || sourceDocumentText(row)
}

function sourceChainDetailText(row = {}) {
  const itemValues = [
    row.partNo || row.part_no || row.materialCode || row.material_code,
    row.partName || row.part_name || row.materialName || row.material_name,
  ].map(trimText).filter(Boolean)
  const item = [...new Set(itemValues)].join(' / ')
  const quantity = sourceChainQuantityText(row)
  return [item || detailSubjectText(row), quantity !== '-' ? quantity : ''].filter(Boolean).join(' / ') || '-'
}
async function openDetailDocumentChain(row = {}) {
  if (!detailStatement.value?.id || !row.id) {
    toast.showToast('缺少对账明细信息，无法查看单据链')
    return
  }
  sourceChainData.value = { statement: detailStatement.value, detail: row, chain: null, visibleScope: '' }
  chainPopup.value?.open('bottom')
  sourceChainLoading.value = true
  try {
    const res = await reconcileStatementApi.detailDocumentChain(detailStatement.value.id, row.id, isExternalUser.value)
    sourceChainData.value = dataOf(res) || sourceChainData.value
  } catch (error) {
    toast.showErrorToast(error.message || '读取单据链失败')
  } finally {
    sourceChainLoading.value = false
  }
}
async function openCandidateDocumentChain(row = {}) {
  const ledgerIds = uniqueSortedLedgerIds(candidateLedgerIds(row))
  const primaryLedgerId = uniqueSortedLedgerIds(candidateLedgerIds(row))[0]
  if (!ledgerIds.length) {
    toast.showToast('缺少 ERP 流水信息，无法查看单据链')
    return
  }
  sourceChainData.value = { statement: null, detail: row, chain: null, visibleScope: 'internal' }
  chainPopup.value?.open('bottom')
  sourceChainLoading.value = true
  try {
    // 合并候选的主流水会返回完整 document_chain_key 链；重复请求其余流水
    // 可能命中已被合并或淘汰的历史流水并触发无意义的错误提示。
    const response = await reconcileStatementApi.ledgerDocumentChain(primaryLedgerId)
    const payloads = [dataOf(response) || {}]
    const sourceChains = payloads.map((payload) => payload.chain || payload)
    const fallbackNodes = candidateDocumentChainFallbackNodes(row)
    const nodeMap = new Map()
    sourceChains.forEach((sourceChain) => {
      ;(Array.isArray(sourceChain.nodes) ? sourceChain.nodes : []).forEach((node) => {
        const key = `${node?.type || 'node'}-${node?.no || node?.id || JSON.stringify(node)}`
        if (!nodeMap.has(key)) nodeMap.set(key, node)
      })
    })
    fallbackNodes.forEach((node) => {
      const key = `${node?.type || 'node'}-${node?.no || node?.id || JSON.stringify(node)}`
      if (!nodeMap.has(key)) nodeMap.set(key, node)
    })
    const ledgerMap = new Map()
    sourceChains.forEach((sourceChain) => {
      ;[sourceChain.ledger, ...(Array.isArray(sourceChain.ledgers) ? sourceChain.ledgers : [])].filter(Boolean).forEach((item) => {
        const key = item?.id || item?.ledgerId || item?.ledger_id || item?.ledgerNo || item?.ledger_no || JSON.stringify(item)
        if (!ledgerMap.has(String(key))) ledgerMap.set(String(key), item)
      })
    })
    const exceptionMap = new Map()
    sourceChains.forEach((sourceChain) => {
      ;(Array.isArray(sourceChain.exceptionHits || sourceChain.exception_hits) ? (sourceChain.exceptionHits || sourceChain.exception_hits) : []).forEach((item) => {
        const key = item?.id || item?.exceptionNo || item?.exception_no || JSON.stringify(item)
        if (!exceptionMap.has(String(key))) exceptionMap.set(String(key), item)
      })
    })
    const chain = {
      nodes: [...nodeMap.values()],
      ledgers: [...ledgerMap.values()],
      exceptionHits: [...exceptionMap.values()],
      ledgerIds,
    }
    const scopeSource = payloads.find((payload) => payload.visibleScope || payload.visible_scope) || {}
    sourceChainData.value = { statement: null, detail: row, chain, visibleScope: scopeSource.visibleScope || scopeSource.visible_scope || 'internal' }
  } catch (error) {
    toast.showErrorToast(error.message || '读取单据链失败')
  } finally {
    sourceChainLoading.value = false
  }
}
function candidateDocumentChainFallbackNodes(row = {}) {
  return [
    ['purchase_request', '采购申请', row.purchaseRequestNo || row.purchase_request_no],
    ['purchase_order', '采购下单', row.purchaseOrderNo || row.purchase_order_no],
    ['outsource_order', '委外任务', row.outsourceOrderNo || row.outsource_order_no],
    ['delivery', '供应商发货', row.deliveryNo || row.delivery_no],
    ['inbound', '入库单', row.inboundNo || row.inbound_no],
    ['inspection', '质检单', row.inspectionNo || row.inspection_no],
    ['return', '退货单', row.returnNo || row.return_no],
  ].filter(([, , no]) => trimText(no)).map(([type, label, no]) => ({ type, label, no, status: 'linked' }))
}
function sourceChainScopeText(scope) {
  return { all: '全部链路', quality: '品质确认范围', warehouse: '仓储确认范围', quality_warehouse: '品质/仓储确认范围', external: '外部对账范围', internal: '内部 ERP 范围' }[scope] || '当前角色范围'
}
function sourceChainStatusText(status) {
  return { open: '待处理', pending: '待处理', processing: '处理中', closed: '已关闭', resolved: '已处理', confirmed_to_reconcile: '已确认入账', reconciled: '已对账' }[status] || status || '-'
}
function sourceChainDocumentTimeText(node = {}) {
  const businessTime = node.createdAt || node.created_at || node.updatedAt || node.updated_at
  return `业务时间：${dateTimeText(businessTime)}`
}
function sourceChainNodeAmountText(node = {}) {
  const amount = Number(node.settlementAmount ?? node.settlement_amount ?? 0)
  if (!Number.isFinite(amount) || Math.abs(amount) < 0.000001) return ''
  const impactType = trimText(node.settlementImpactType || node.settlement_impact_type).toLowerCase()
  const label = impactType === 'deduction'
    ? '扣款'
    : impactType === 'compensation'
      ? '补价'
      : '异常协商'
  const source = sourceChainData.value?.detail || sourceChainData.value?.statement || {}
  return `${label} ${currencyMoney(Math.abs(amount), source)}`
}
function sourceChainLedgerItemText(row = {}) {
  return displayText(row.partName || row.part_name || row.materialName || row.material_name || row.partNo || row.part_no || row.materialCode || row.material_code, '未维护物料/零件')
}
function sourceChainLedgerSourceNo(row = {}) {
  return sourceChainSourceText(row)
}
function sourceChainLedgerTimeText(row = {}) {
  const value = row.occurTime
    || row.occur_time
    || row.createTime
    || row.create_time
    || row.createdAt
    || row.created_at
  return value ? dateTimeText(value) : '-'
}
function sourceChainBusinessActionText(row = {}) {
  const value = trimText(row.businessAction || row.business_action).toLowerCase()
  const labels = {
    supplier_delivery: '供应商发货',
    arrival_confirm: '到货确认',
    inbound: '采购入库',
    inspection_pass: '质检合格',
    inspection_reject: '质检不合格',
    supplier_return: '供应商退货',
    outsource_issue: '仓库发料给加工方',
    outsource_return: '委外回库',
    outsource_direct_finished_inbound: '委外直接入成品库',
    assembly_finished_inbound: '装配完成入成品库',
    inventory_adjust: '库存调整',
  }
  return displayText(row.businessActionLabel || row.business_action_label || labels[value] || value)
}
function sourceChainDirectionText(value) {
  return { in: '入库', inbound: '入库', out: '出库', outbound: '出库', return: '退货', supplier_return: '退货' }[value] || value || '-'
}
function sourceChainQuantityText(row = {}) {
  const quantity = row.quantity ?? row.receiveQuantity ?? row.receive_quantity ?? row.acceptQuantity ?? row.accept_quantity ?? row.deliveryQuantity ?? row.delivery_quantity
  return quantity === undefined || quantity === null || quantity === '' ? '-' : `${quantity}${row.unit || ''}`
}
function approvalRoleLabel(role) {
  return { quality: '品质', warehouse: '仓储', purchase_manager: '采购主管', finance: '财务', general_manager: '董事长' }[role] || '当前角色'
}
function positiveRevision(value) {
  const revision = Number(value)
  return Number.isInteger(revision) && revision > 0 ? revision : null
}
function filterApprovalReviewRows() {
  const ids = detailReviewScope.value.detailIds || detailReviewScope.value.detail_ids
  if (!Array.isArray(ids)) return []
  const visible = new Set(ids.map(Number).filter(Number.isFinite))
  return detailRows.value.filter((row) => visible.has(Number(row.id)))
}
function detailReviewsForRow(row = {}) {
  return (detail.value.detailReviews || []).filter((item) => Number(item.detailId || item.detail_id) === Number(row.id))
}
function hasDetailReviewForRole(row = {}, role = '') {
  if (!role) return true
  return detailReviewsForRow(row).some((item) => (item.reviewRole || item.review_role) === role && (item.confirmed === true || Number(item.confirmed) === 1))
}
function hasDetailReviewRecordForRole(row = {}, role = '') {
  if (!role) return true
  return detailReviewsForRow(row).some((item) => (item.reviewRole || item.review_role) === role)
}
function canReviewDetailRow(row = {}) {
  if (!canReviewApprovalDetails.value || !row.id) return false
  return approvalReviewRows.value.some((item) => Number(item.id) === Number(row.id))
}
async function openDetailReview(row = {}) {
  if (!canReviewDetailRow(row)) {
    toast.showToast('当前账号无权复核该条明细，或流程版本已经变化')
    return
  }
  detailReviewTarget.value = row
  Object.assign(detailReviewForm, { remark: '', reviewRole: approvalReviewRole.value, confirmed: true })
  reviewPopup.value?.open('bottom')
  try {
    const res = await reconcileStatementApi.detailReviews(detailStatement.value.id, row.id)
    detailReviewRows.value = responseArray(res)
    const current = detailReviewRows.value.find((item) => (item.reviewRole || item.review_role) === approvalReviewRole.value)
    if (current) Object.assign(detailReviewForm, { remark: current.remark || '', confirmed: current.confirmed === true || Number(current.confirmed) === 1 })
  } catch (error) {
    toast.showErrorToast(error.message || '加载明细确认失败')
  }
}
function validateDetailReviewAuthority(row = {}) {
  if (!canReviewDetailRow(row) || !detailBusinessRevision.value || workflowRevisionMismatch.value) {
    toast.showToast('当前账号无逐行复核权限，或流程版本已经变化')
    return false
  }
  return true
}
function validateDetailReviewSubmission(row = {}, confirmed = true, remark = '') {
  if (!validateDetailReviewAuthority(row)) return false
  const normalizedRemark = trimText(remark)
  if (!confirmed && !normalizedRemark) {
    toast.showToast('不确认时必须填写原因')
    return false
  }
  if (normalizedRemark.length > 500) {
    toast.showToast('角色备注不能超过500字')
    return false
  }
  return true
}
async function persistDetailReview(row = {}, confirmed = true, remark = '', { closePopup = false } = {}) {
  const normalizedRemark = trimText(remark)
  if (!validateDetailReviewSubmission(row, confirmed, normalizedRemark)) return false
  const key = `${row.id}:${confirmed ? 'confirm' : 'reject'}`
  detailReviewSubmittingKey.value = key
  if (closePopup) detailReviewSaving.value = true
  try {
    await reconcileStatementApi.saveDetailReview(detailStatement.value.id, row.id, {
      businessRevision: detailBusinessRevision.value,
      reviewRole: approvalReviewRole.value,
      remark: normalizedRemark,
      confirmed,
    })
    if (closePopup) reviewPopup.value?.close()
    await refreshCurrentDetail()
    toast.showSuccessToast(confirmed ? '明细确认已保存' : '不确认意见已保存')
    return true
  } catch (error) {
    if (isStaleReconcileWorkflowError(error)) {
      if (closePopup) reviewPopup.value?.close()
      await refreshCurrentDetail()
      toast.showToast('ERP 对账版本已更新，已重新加载当前详情')
    } else {
      toast.showErrorToast(error.message || '明细确认保存失败')
    }
    return false
  } finally {
    if (detailReviewSubmittingKey.value === key) detailReviewSubmittingKey.value = ''
    if (closePopup) detailReviewSaving.value = false
  }
}
async function saveDetailReview() {
  const row = detailReviewTarget.value || {}
  await persistDetailReview(row, detailReviewForm.confirmed, detailReviewForm.remark, { closePopup: true })
}
async function submitSingleDetailReview(row = {}, confirmed = true) {
  if (!validateDetailReviewAuthority(row)) return
  if (confirmed) {
    await persistDetailReview(row, true, '')
    return
  }
  const result = await new Promise((resolve) => {
    uni.showModal({
      title: `驳回该条${approvalReviewRoleLabel.value}明细`,
      content: '',
      editable: true,
      placeholderText: '请输入具体原因（最多500字）',
      confirmText: '确认驳回',
      confirmColor: '#dc2626',
      success: resolve,
      fail: () => resolve({ confirm: false }),
    })
  })
  if (!result.confirm) return
  await persistDetailReview(row, false, result.content)
}
async function confirmAllApprovalReviewRows() {
  if (!canReviewApprovalDetails.value || !detailBusinessRevision.value || approvalReviewBatchSaving.value) return
  const rowsToConfirm = approvalUnreviewedRows.value
  if (!rowsToConfirm.length) return
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: `${approvalReviewRoleLabel.value}批量确认`,
      content: `将 ${rowsToConfirm.length} 条从未复核的明细确认无误；已保存为“不确认”的明细不会被覆盖。是否继续？`,
      confirmText: '确认无误',
      confirmColor: '#2563eb',
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false),
    })
  })
  if (!confirmed) return
  approvalReviewBatchSaving.value = true
  let completed = 0
  try {
    for (const row of rowsToConfirm) {
      if (!canReviewDetailRow(row) || workflowRevisionMismatch.value) throw new Error('当前复核权限或流程版本已经变化')
      await reconcileStatementApi.saveDetailReview(detailStatement.value.id, row.id, { businessRevision: detailBusinessRevision.value, reviewRole: approvalReviewRole.value, remark: '', confirmed: true })
      completed += 1
    }
    await refreshCurrentDetail()
    toast.showSuccessToast(`已确认 ${completed} 条${approvalReviewRoleLabel.value}明细`)
  } catch (error) {
    await refreshCurrentDetail().catch(() => {})
    toast.showErrorToast(completed ? `已确认 ${completed} 条，剩余明细已按 ERP 最新结果刷新：${error.message || '请重试'}` : error.message || '批量确认失败')
  } finally {
    approvalReviewBatchSaving.value = false
  }
}
function approvalNodeCode(node = {}) {
  return trimText(node.nodeCode || node.node_code || node.code)
}
function approvalNodeOrder(node = {}) {
  return Number(node.nodeOrder ?? node.node_order ?? node.stepOrder ?? node.step_order ?? node.eventOrder ?? node.event_order ?? 0)
}
function approvalNodeName(node = {}) {
  return trimText(node.nodeName || node.node_name || node.name || node.eventName || node.event_name) || '流程节点'
}
function approvalNodeStatus(node = {}) {
  return trimText(node.status || node.nodeStatus || node.node_status || 'not_started').toLowerCase()
}
function approvalNodeStateLabel(node = {}) {
  return { pending: '待审批', waiting: '待流转', not_started: '未开始', approved: '已确认', completed: '已完成', rejected: '已退回', cancelled: '已取消' }[approvalNodeStatus(node)] || approvalNodeStatus(node)
}
function approvalNodePersonText(node = {}) {
  const pendingUsers = node.pendingUsers || node.pending_users || node.assignees || []
  if (approvalNodeStatus(node) === 'pending' && Array.isArray(pendingUsers) && pendingUsers.length) return pendingUsers.map((user) => user.nickName || user.nick_name || user.userName || user.user_name || user.assigneeName).filter(Boolean).join('、')
  return trimText(node.actionUserName || node.action_user_name || node.operatorName || node.operator_name || node.assigneeName || node.assignee_name) || (Array.isArray(node.approverNames || node.approver_names) ? (node.approverNames || node.approver_names).join('、') : '') || '未指定'
}
function approvalNodeTimeText(node = {}) {
  if (['waiting', 'not_started'].includes(approvalNodeStatus(node))) return ''
  const value = node.completedAt || node.completed_at || node.operatedAt || node.occurredAt || node.occurred_at || node.startedAt || node.started_at || node.createdAt || node.created_at
  return value ? dateTimeText(value) : ''
}
function approvalNodeComment(node = {}) {
  return trimText(node.actionComment || node.action_comment || node.remark || node.comment)
}
function openApprovalFlow() {
  if (!hasInternalApproval.value) {
    toast.showToast('当前对账单暂无审批流程')
    return
  }
  approvalPopup.value?.open('bottom')
}
function groupApprovalNodesByPhase(nodes = []) {
  const groups = []
  const keyed = new Map()
  ;(nodes || []).forEach((node, index) => {
    const explicitKey = node.timelineGroupKey || node.timeline_group_key || node.parallelGroupKey || node.parallel_group_key || node.groupKey || node.group_key
    const order = approvalNodeOrder(node)
    const instance = node.instanceId || node.instance_id || 'formal'
    const revision = node.businessRevision || node.business_revision || 'current'
    const key = explicitKey
      ? `${instance}-${revision}-group-${explicitKey}`
      : order > 0
        ? `${instance}-${revision}-order-${order}`
        : `${instance}-${revision}-node-${approvalNodeCode(node) || index}`
    if (!keyed.has(key)) {
      const group = { key, order, firstIndex: index, nodes: [], parallel: false }
      keyed.set(key, group)
      groups.push(group)
    }
    const group = keyed.get(key)
    group.nodes.push(node)
    group.parallel = group.nodes.length > 1
      || Boolean(node.parallelGroupKey || node.parallel_group_key || node.parallel === true)
      || trimText(node.groupMode || node.group_mode).toLowerCase() === 'parallel'
  })
  return groups.sort((left, right) => (left.order || Number.MAX_SAFE_INTEGER) - (right.order || Number.MAX_SAFE_INTEGER) || left.firstIndex - right.firstIndex)
}
function approvalGroupName(group = {}) {
  if (!Array.isArray(group.nodes) || !group.nodes.length) return '流程阶段'
  if (group.parallel) return group.nodes.map(approvalNodeName).join('、')
  return approvalNodeName(group.nodes[0])
}
function currentWorkflowTaskId() {
  return Number(detailWorkflow.value.taskId || detailWorkflow.value.task_id || detailWorkflow.value.currentTaskId || detailWorkflow.value.current_task_id || 0)
}
function canPerformWorkflowAction(action) {
  return !workflowRevisionMismatch.value && workflowAllowedActions.value.includes(action) && currentWorkflowTaskId() > 0 && !!detailBusinessRevision.value && workflowBusinessRevision.value === detailBusinessRevision.value
}
async function handleWorkflowApproval(action) {
  if (!canPerformWorkflowAction(action)) {
    toast.showToast('ERP 未授权当前动作，或流程版本已经变化')
    return
  }
  if (action === 'reject' && !trimText(workflowApproveComment.value)) {
    toast.showToast('请填写驳回原因')
    return
  }
  if (action === 'approve' && workflowActionContext.value !== 'supplier_dispute' && approvalMissingReviewRows.value.length) {
    toast.showToast(`请先完成${approvalReviewRoleLabel.value}明细确认`)
    return
  }
  workflowSubmitting.value = true
  try {
    await workflowTodoApi.approve({ taskId: currentWorkflowTaskId(), action, comment: trimText(workflowApproveComment.value), businessRevision: detailBusinessRevision.value })
    workflowApproveComment.value = ''
    await refreshCurrentDetail()
    reloadList()
    toast.showSuccessToast(action === 'reject' ? '已退回' : '已确认')
  } catch (error) {
    if (isStaleReconcileWorkflowError(error)) {
      await refreshCurrentDetail()
      toast.showToast('ERP 数据或流程版本已更新，已重新加载当前详情')
    } else {
      toast.showErrorToast(error.message || '审批处理失败')
    }
  } finally {
    workflowSubmitting.value = false
  }
}
function externalBusinessRevision(row = {}) {
  const workbench = row.externalWorkbench || row.external_workbench || {}
  return positiveRevision(workbench.businessRevision ?? workbench.business_revision ?? workbench.progress?.currentRevision ?? workbench.progress?.current_revision ?? row.businessRevision ?? row.business_revision ?? row.statementRevision ?? row.statement_revision)
}
function externalAllowedActions(row = {}) {
  const workbench = row.externalWorkbench || row.external_workbench || (Number(row.id) === Number(detailStatement.value.id) ? detail.value.externalWorkbench : null)
  const actions = workbench?.allowedActions || workbench?.allowed_actions
  return Array.isArray(actions) ? actions.map((item) => trimText(item)).filter(Boolean) : []
}
function isContinuationReadOnly(row = {}) {
  return Number(row.id || 0) === Number(statementContinuation.value.statementId || statementContinuation.value.statement_id || 0) && statementContinuation.value.readOnly === true
}
function canSupplierDispute(row = {}) {
  return isExternalUser.value
    && canOpenDetail(row)
    && hasAnyPermission(['supplier:reconcile:dispute'])
    && externalAllowedActions(row).includes('submitDispute')
    && !isContinuationReadOnly(row)
}
function openDispute() {
  if (!canSupplierDispute(detailStatement.value)) return
  Object.assign(disputeForm, { scope: 'statement', detailIds: [], requestedFinalAmount: '', reason: '', businessRevision: externalBusinessRevision(detailStatement.value), idempotencyKey: newIdempotencyKey('reconcile-dispute') })
  disputeDetailRows.value = detailRows.value.map((row) => ({ ...row, requestedFinalAmount: '', disputeReason: '' }))
  disputeAttachments.value = []
  disputeAttachmentUploading.value = false
  disputeAttachmentUploadFailed.value = false
  disputePopup.value?.open('bottom')
}
function resetDisputeSelection() {
  disputeForm.detailIds = []
  disputeForm.requestedFinalAmount = ''
  disputeDetailRows.value.forEach((row) => { row.requestedFinalAmount = ''; row.disputeReason = '' })
}
function disputeRowSelected(row = {}) {
  return disputeForm.detailIds.some((id) => Number(id) === Number(row.id))
}
function toggleDisputeRow(row = {}) {
  const ids = new Set(disputeForm.detailIds.map(Number))
  if (ids.has(Number(row.id))) ids.delete(Number(row.id))
  else ids.add(Number(row.id))
  disputeForm.detailIds = [...ids]
}
function disputeExceptionText(row = {}) {
  const ledgerId = Number(row.ledgerId || row.ledger_id || 0)
  const matched = ledgerId
    ? (detail.value.exceptions || []).find((item) => Number(item.ledgerId || item.ledger_id || 0) === ledgerId)
    : null
  const exceptionNos = (Array.isArray(matched?.items) ? matched.items : [])
    .map((item) => item.exceptionNo || item.exception_no || (item.id ? `EX-${item.id}` : ''))
    .filter(Boolean)
  if (exceptionNos.length === 1) return exceptionNos[0]
  if (exceptionNos.length > 1) return `${exceptionNos[0]} 等 ${exceptionNos.length} 条`
  const count = Number(row.exceptionCount ?? row.exception_count ?? 0)
  return count > 0 ? `异常 ${count} 条` : '-'
}
async function chooseDisputeAttachments() {
  const remaining = 5 - disputeAttachments.value.length
  if (remaining <= 0) {
    toast.showToast('异议附件最多 5 个')
    return
  }
  if (typeof uni.chooseFile !== 'function') {
    toast.showToast('当前环境不支持附件选择')
    return
  }
  const files = await new Promise((resolve) => {
    uni.chooseFile({
      count: remaining,
      extension: ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'pdf', 'jpg', 'jpeg', 'png'],
      success: (result) => resolve(Array.isArray(result.tempFiles) ? result.tempFiles : []),
      fail: () => resolve([]),
    })
  })
  if (!files.length) return
  disputeAttachmentUploadFailed.value = false
  disputeAttachmentUploading.value = true
  try {
    for (const file of files) {
      const size = Number(file.size || 0)
      const filePath = trimText(file.path || file.tempFilePath)
      const name = trimText(file.name || filePath.split('/').pop()) || '附件'
      if (!filePath) throw new Error(`附件 ${name} 缺少本地路径`)
      if (size > 5 * 1024 * 1024) throw new Error(`附件 ${name} 超过 5MB`)
      const res = await reconcileStatementApi.uploadAttachment(filePath, name)
      const payload = dataOf(res) || {}
      const url = trimText(payload.fileName || payload.file_name || payload.url)
      if (!url) throw new Error(`附件 ${name} 上传成功但 ERP 未返回文件引用`)
      if (!url.startsWith('/profile/') || url.includes('..') || url.includes('?') || url.includes('#')) {
        throw new Error(`附件 ${name} 的 ERP 文件引用无效`)
      }
      disputeAttachments.value.push({ name, url })
    }
  } catch (error) {
    disputeAttachmentUploadFailed.value = true
    toast.showErrorToast(error.message || '附件上传失败')
  } finally {
    disputeAttachmentUploading.value = false
  }
}
function removeDisputeAttachment(index) {
  if (disputeAttachmentUploading.value) return
  disputeAttachments.value.splice(Number(index), 1)
  disputeAttachmentUploadFailed.value = false
}
async function submitDispute() {
  const lineMode = disputeForm.scope === 'line'
  if (!trimText(disputeForm.reason)) {
    toast.showToast('请填写异议说明')
    return
  }
  if (!disputeForm.businessRevision) {
    toast.showToast('ERP 未返回当前业务版本，请刷新')
    return
  }
  if (disputeAttachmentUploading.value) {
    toast.showToast('附件仍在上传，请稍候')
    return
  }
  if (disputeAttachmentUploadFailed.value) {
    toast.showToast('存在上传失败的附件，请重新上传后提交')
    return
  }
  const selectedIds = new Set(disputeForm.detailIds.map(Number))
  const selectedDetailRows = lineMode ? disputeDetailRows.value.filter((row) => selectedIds.has(Number(row.id))) : []
  const parsedLineAmounts = selectedDetailRows.map((row) => parseDisputeAmount(row.requestedFinalAmount, { nonNegative: true }))
  const detailItems = selectedDetailRows.map((row, index) => ({
    detailId: row.id,
    requestedFinalAmount: parsedLineAmounts[index].value,
    reason: trimText(row.disputeReason),
  }))
  if (lineMode && (!detailItems.length || parsedLineAmounts.some((item) => !item.provided || !item.valid))) {
    toast.showToast('所选行必须填写异议后的最终含税金额')
    return
  }
  const wholeAmount = parseDisputeAmount(disputeForm.requestedFinalAmount)
  if (!lineMode && wholeAmount.provided && !wholeAmount.valid) {
    toast.showToast('整单异议后的最终金额必须是最多两位小数的有效数字')
    return
  }
  externalActionSubmitting.value = true
  try {
    await reconcileStatementApi.dispute(detailStatement.value.id, {
      scope: disputeForm.scope,
      reason: trimText(disputeForm.reason),
      businessRevision: disputeForm.businessRevision,
      idempotencyKey: disputeForm.idempotencyKey,
      attachments: JSON.stringify(disputeAttachments.value.map((item) => ({ url: item.url }))),
      detailIds: lineMode ? detailItems.map((item) => item.detailId) : [],
      detailItems,
      ...(lineMode ? {} : { requestedFinalAmount: wholeAmount.provided ? wholeAmount.value : undefined }),
    })
    disputePopup.value?.close()
    await refreshCurrentDetail()
    reloadList()
    toast.showSuccessToast('异议已提交')
  } catch (error) {
    toast.showErrorToast(error.message || '异议提交失败；相同内容重试将复用本次幂等键')
  } finally {
    externalActionSubmitting.value = false
  }
}
async function handleInternalDispute(action) {
  if (!canHandleDispute.value || workflowSubmitting.value) return
  uni.showModal({
    title: action === 'accept' ? '同意异议' : '不同意异议',
    editable: true,
    placeholderText: '填写处理意见，可为空',
    content: '',
    confirmColor: action === 'accept' ? '#2563eb' : '#dc2626',
    success: async (result) => {
      if (!result.confirm) {
        internalDisputeActionState.value = null
        return
      }
      const comment = trimText(result.content)
      const disputeId = Number(authoritativeExternalDispute.value?.id || 0)
      const fingerprint = `${detailStatement.value.id}:${currentWorkflowTaskId()}:${detailBusinessRevision.value}:${disputeId}:${action}:${comment}`
      if (internalDisputeActionState.value?.fingerprint !== fingerprint) {
        internalDisputeActionState.value = { fingerprint, idempotencyKey: newIdempotencyKey(`reconcile-dispute-${action}`) }
      }
      workflowSubmitting.value = true
      try {
        await reconcileStatementApi.handleDispute(detailStatement.value.id, {
          action,
          comment,
          taskId: currentWorkflowTaskId(),
          businessRevision: detailBusinessRevision.value,
          disputeId,
          idempotencyKey: internalDisputeActionState.value.idempotencyKey,
        })
        internalDisputeActionState.value = null
        await refreshCurrentDetail()
        reloadList()
        toast.showSuccessToast('异议已处理')
      } catch (error) {
        if (isStaleReconcileWorkflowError(error)) {
          await refreshCurrentDetail()
          toast.showToast('ERP 数据或流程版本已更新，已重新加载当前详情')
        } else {
          toast.showErrorToast(error.message || '异议处理失败；相同内容重试将复用本次幂等键')
        }
      } finally {
        workflowSubmitting.value = false
      }
    },
  })
}
function canWithdrawPublication(row = {}) {
  const latestDisputeId = row.latestDisputeId ?? row.latest_dispute_id
  const disputeCount = Number(row.disputeCount ?? row.dispute_count ?? 0)
  return isInternalUser.value
    && !isContinuationReadOnly(row)
    && row.bizType !== 'outsource'
    && hasAnyPermission([PURCHASE_MANAGER_APPROVAL_PERMISSION])
    && !!positiveRevision(row.statementRevision ?? row.statement_revision)
    && row.status === 'internal_confirmed'
    && !(row.externalConfirmedAt || row.external_confirmed_at)
    && !latestDisputeId
    && disputeCount === 0
    && !isStatementArchived(row)
}
function withdrawPublication(row = {}) {
  if (!canWithdrawPublication(row) || withdrawSubmittingId.value === Number(row.id)) return
  uni.showModal({
    title: '撤回对外发布',
    editable: true,
    placeholderText: '必填：说明撤回原因',
    content: '',
    confirmText: '确认撤回',
    confirmColor: '#dc2626',
    success: async (result) => {
      if (!result.confirm) {
        withdrawActionState.value = null
        return
      }
      const reason = trimText(result.content)
      if (!reason) {
        toast.showToast('撤回原因不能为空')
        return
      }
      const statementRevision = positiveRevision(row.statementRevision ?? row.statement_revision)
      const fingerprint = `${row.id}:${statementRevision}:${reason}`
      if (withdrawActionState.value?.fingerprint !== fingerprint) {
        withdrawActionState.value = { fingerprint, idempotencyKey: newIdempotencyKey('reconcile-withdraw') }
      }
      withdrawSubmittingId.value = Number(row.id)
      try {
        const refreshOpenDetail = detailOpen.value && Number(detailStatement.value?.id || 0) === Number(row.id)
        await reconcileStatementApi.withdrawPublication(row.id, {
          statementRevision,
          idempotencyKey: withdrawActionState.value.idempotencyKey,
          reason,
        })
        withdrawActionState.value = null
        if (refreshOpenDetail) await refreshCurrentDetail(row.id)
        reloadList()
        toast.showSuccessToast('已撤回对外发布')
      } catch (error) {
        toast.showErrorToast(error.message || '撤回失败')
      } finally {
        withdrawSubmittingId.value = null
      }
    },
  })
}

function confirmStatement(row) {
  if (!row?.id || !canSupplierConfirm(row)) return
  const businessRevision = externalBusinessRevision(row)
  if (!businessRevision) {
    toast.showToast('ERP 未返回当前业务版本，请刷新后重试')
    return
  }
  if (
    externalConfirmActionState.value?.statementId !== Number(row.id)
    || externalConfirmActionState.value?.businessRevision !== businessRevision
  ) {
    externalConfirmActionState.value = {
      statementId: Number(row.id),
      businessRevision,
      idempotencyKey: newIdempotencyKey('reconcile-confirm'),
    }
  }
  uni.showModal({
    title: '确认对账单',
    content: `确认 ${row.statementNo || ''} 当前 ERP 版本无异议吗？归档结果以 ERP 返回为准。`,
    confirmColor: '#2563eb',
    success: async (res) => {
      if (!res.confirm) return
      externalActionSubmitting.value = true
      try {
        await reconcileStatementApi.confirm(row.id, {
          businessRevision,
          idempotencyKey: externalConfirmActionState.value.idempotencyKey,
        })
        externalConfirmActionState.value = null
        toast.showSuccessToast('对账单已确认')
        if (detailOpen.value && Number(detailStatement.value?.id || 0) === Number(row.id)) {
          await refreshCurrentDetail(row.id)
        }
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '确认失败；相同内容重试将复用本次幂等键')
      } finally {
        externalActionSubmitting.value = false
      }
    }
  })
}
function cancelStatement(row) {
  if (!row?.id) return
  if (!canCancel(row)) {
    toast.showToast(row?.status === 'cancelled' ? '对账单已作废' : row?.archiveStatus === 'archived' ? '已归档的对账单不能作废' : '当前对账单不能作废')
    return
  }
  uni.showModal({
    title: '作废对账单',
    content: `作废 ${row.statementNo || ''} 后，对应流水会恢复为待对账，是否继续？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await reconcileStatementApi.cancel(row.id)
        toast.showSuccessToast('对账单已作废')
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '作废失败')
      }
    }
  })
}

function canSupplierConfirm(row) {
  return isExternalUser.value && hasAnyPermission(['supplier:reconcile:confirm']) && externalAllowedActions(row).includes('confirm') && !isContinuationReadOnly(row)
}
function canOpenScrapUsageCheck() {
  return isInternalUser.value && hasAnyPermission(['material:scrap:query'])
}
function canCancel(row) {
  return canShowCancelAction.value
    && !isContinuationReadOnly(row)
    && row?.status !== 'cancelled'
    && !isStatementArchived(row)
    && row?.bizType !== 'outsource'
}
function openScrapUsageCheck(row = {}) {
  if (!canOpenScrapUsageCheck()) return
  uni.navigateTo({
    url: `/pages/reconcile/statement/scrapUsage?inventoryType=idle&tab=usage&month=${encodeURIComponent(row.statementMonth || '')}`,
  })
}
function normalizeRow(row = {}) {
  return {
    ...row,
    id: row.id ?? row.ID,
    statementNo: row.statementNo ?? row.statement_no,
    statementMonth: row.statementMonth ?? row.statement_month,
    bizType: row.bizType ?? row.biz_type,
    bizTypeLabel: row.bizTypeLabel ?? row.biz_type_label,
    scopeType: row.scopeType ?? row.scope_type,
    scopeKey: row.scopeKey ?? row.scope_key,
    periodKey: row.periodKey ?? row.period_key,
    accountPeriodKey: row.accountPeriodKey ?? row.account_period_key,
    businessSnapshot: row.businessSnapshot ?? row.business_snapshot,
    reconcilePeriod: row.reconcilePeriod ?? row.reconcile_period,
    reconcileConfigAtGeneration: row.reconcileConfigAtGeneration ?? row.reconcile_config_at_generation,
    assemblyAtGeneration: row.assemblyAtGeneration ?? row.assembly_at_generation,
    partnerName: row.partnerName ?? row.partner_name,
    companyName: row.companyName ?? row.company_name,
    moldNo: row.moldNo ?? row.mold_no,
    status: row.status,
    statusLabel: row.statusLabel ?? row.status_label,
    targetStatementMonth: row.targetStatementMonth ?? row.target_statement_month,
    periodPolicy: row.periodPolicy ?? row.period_policy,
    periodPolicyVersion: row.periodPolicyVersion ?? row.period_policy_version,
    lookbackMonths: row.lookbackMonths ?? row.lookback_months,
    configEffectiveMonth: row.configEffectiveMonth ?? row.config_effective_month,
    timezone: row.timezone ?? row.time_zone,
    cutoff: row.cutoff ?? row.cutoff_at ?? row.cutoff_date,
    cutoffAt: row.cutoffAt ?? row.cutoff_at,
    cutoffDate: row.cutoffDate ?? row.cutoff_date,
    inboundCutoff: row.inboundCutoff ?? row.inbound_cutoff,
    inboundCutoffAt: row.inboundCutoffAt ?? row.inbound_cutoff_at,
    exclusionReasons: row.exclusionReasons ?? row.exclusion_reasons,
    blockedReasons: row.blockedReasons ?? row.blocked_reasons,
    ledgerCount: row.ledgerCount ?? row.ledger_count,
    exceptionCount: row.exceptionCount ?? row.exception_count,
    detailExceptionCount: row.detailExceptionCount ?? row.detail_exception_count ?? row.exceptionCount ?? row.exception_count,
    disputeCount: row.disputeCount ?? row.dispute_count,
    amountWithoutTax: row.amountWithoutTax ?? row.amount_without_tax,
    taxAmount: row.taxAmount ?? row.tax_amount,
    amountWithTax: row.amountWithTax ?? row.amount_with_tax,
    adjustmentAmount: row.adjustmentAmount ?? row.adjustment_amount,
    invoiceAmount: row.invoiceAmount ?? row.invoice_amount,
    currency: row.currency ?? row.currency_name,
    taxRate: row.taxRate ?? row.tax_rate,
    archiveStatus: row.archiveStatus ?? row.archive_status,
    archiveStatusLabel: row.archiveStatusLabel ?? row.archive_status_label,
    archivedAt: row.archivedAt ?? row.archived_at,
    createdAt: row.createdAt ?? row.created_at,
    statementRevision: row.statementRevision ?? row.statement_revision,
    businessRevision: row.businessRevision ?? row.business_revision,
    statementTemplateCode: row.statementTemplateCode ?? row.statement_template_code,
    assemblyStatusAtGeneration: row.assemblyStatusAtGeneration ?? row.assembly_status_at_generation,
    currentAssemblyStatus: row.currentAssemblyStatus ?? row.current_assembly_status,
    assemblyStatusChangedAfterGenerate: row.assemblyStatusChangedAfterGenerate ?? row.assembly_status_changed_after_generate,
    externalConfirmedAt: row.externalConfirmedAt ?? row.external_confirmed_at,
    latestDisputeId: row.latestDisputeId ?? row.latest_dispute_id,
    disputeCount: row.disputeCount ?? row.dispute_count,
    externalWorkbench: row.externalWorkbench ?? row.external_workbench,
    configSnapshot: row.configSnapshot ?? row.config_snapshot,
    visibleScope: row.visibleScope ?? row.visible_scope,
    reviewScope: row.reviewScope ?? row.review_scope,
    allowedActions: row.allowedActions ?? row.allowed_actions,
  }
}
function normalizeDetailRow(row = {}) {
  return {
    ...row,
    id: row.id ?? row.ID,
    ledgerNo: row.ledgerNo ?? row.ledger_no,
    ledgerId: row.ledgerId ?? row.ledger_id,
    sourceChainText: row.sourceChainText ?? row.source_chain_text,
    partName: row.partName ?? row.part_name,
    materialName: row.materialName ?? row.material_name,
    businessAction: row.businessAction ?? row.business_action,
    businessActionLabel: row.businessActionLabel ?? row.business_action_label,
    amountWithTax: row.amountWithTax ?? row.amount_with_tax,
    invoiceAmount: row.invoiceAmount ?? row.invoice_amount,
    amountWithoutTax: row.amountWithoutTax ?? row.amount_without_tax,
    taxAmount: row.taxAmount ?? row.tax_amount,
    taxRate: row.taxRate ?? row.tax_rate,
    unitPrice: row.unitPrice ?? row.unit_price,
    quantity: row.quantity ?? row.qty,
    unit: row.unit,
    bizType: row.bizType ?? row.biz_type,
    bizTypeLabel: row.bizTypeLabel ?? row.biz_type_label,
    purchaseType: row.purchaseType ?? row.purchase_type,
    purchaseTypeLabel: row.purchaseTypeLabel ?? row.purchase_type_label,
    purchaseOrderNo: row.purchaseOrderNo ?? row.purchase_order_no,
    deliveryNo: row.deliveryNo ?? row.delivery_no,
    inboundNo: row.inboundNo ?? row.inbound_no,
    returnNo: row.returnNo ?? row.return_no,
    inspectionNo: row.inspectionNo ?? row.inspection_no,
    inspectionQuantity: row.inspectionQuantity ?? row.inspection_quantity,
    qualifiedQuantity: row.qualifiedQuantity ?? row.qualified_quantity,
    unqualifiedQuantity: row.unqualifiedQuantity ?? row.unqualified_quantity,
    outsourceOrderNo: row.outsourceOrderNo ?? row.outsource_order_no,
    processName: row.processName ?? row.process_name,
    operationName: row.operationName ?? row.operation_name,
    partNo: row.partNo ?? row.part_no,
    partName: row.partName ?? row.part_name,
    projectNo: row.projectNo ?? row.project_no,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
    moldNo: row.moldNo ?? row.mold_no,
    assemblyNo: row.assemblyNo ?? row.assembly_no,
    sourceMonth: row.sourceMonth ?? row.source_month,
    targetStatementMonth: row.targetStatementMonth ?? row.target_statement_month,
    periodPolicyVersion: row.periodPolicyVersion ?? row.period_policy_version,
    lookbackMonths: row.lookbackMonths ?? row.lookback_months,
    scopeKey: row.scopeKey ?? row.scope_key,
    businessSnapshot: row.businessSnapshot ?? row.business_snapshot,
    reconcilePeriod: row.reconcilePeriod ?? row.reconcile_period,
    reconcileConfigAtGeneration: row.reconcileConfigAtGeneration ?? row.reconcile_config_at_generation,
    assemblyAtGeneration: row.assemblyAtGeneration ?? row.assembly_at_generation,
    businessSnapshotVersion: row.businessSnapshotVersion ?? row.business_snapshot_version,
    exclusionReasons: row.exclusionReasons ?? row.exclusion_reasons,
    blockedReasons: row.blockedReasons ?? row.blocked_reasons,
    isCarryover: row.isCarryover ?? row.is_carryover,
    carryoverReason: row.carryoverReason ?? row.carryover_reason,
    taxIncluded: row.taxIncluded ?? row.tax_included,
    occurTime: row.occurTime ?? row.occur_time,
    taxPolicyCheckStatus: row.taxPolicyCheckStatus ?? row.tax_policy_check_status,
    taxPolicyCheckMessage: row.taxPolicyCheckMessage ?? row.tax_policy_check_message,
    adjustmentAmount: row.adjustmentAmount ?? row.adjustment_amount,
    finalAmount: row.finalAmount ?? row.final_amount,
    currency: row.currency ?? row.currency_code,
  }
}
function bizTypeText(value, label) {
  if (label) return label
  if (value === 'outsource') return '委外汇总（只读）'
  return bizTypeOptions.find((item) => item.value === value)?.text || displayText(value)
}
function bizTypeShort(value) {
  if (String(value || '').includes('outsource')) return '委'
  if (value === 'hardware') return '五'
  if (value === 'material') return '材'
  return '账'
}
function bizTypeClass(value) {
  if (String(value || '').includes('outsource')) return 'violet'
  if (value === 'hardware') return 'green'
  if (value === 'material') return 'blue'
  return ''
}
function statusText(row = {}) { return row.statusLabel || internalStatusOptions.concat(supplierStatusOptions).find((item) => item.value === row.status)?.text || displayText(row.status) }
function statusClass(value) {
  if (['confirmed', 'external_confirmed'].includes(value)) return 'status-pill success'
  if (['internal_confirmed'].includes(value)) return 'status-pill success'
  if (['internal_confirming', 'generated'].includes(value)) return 'status-pill warning'
  if (['supplier_disputed', 'dispute_processing'].includes(value)) return 'status-pill warning'
  if (['internal_rejected', 'cancelled'].includes(value)) return 'status-pill danger'
  return 'status-pill muted'
}
function assemblyStatusText(value) {
  const status = assemblyStatusOptions.find((item) => item.value !== '' && Number(item.value) === Number(value))
  return status?.text || displayText(value)
}
function taxIncludedText(value) {
  if (value === undefined || value === null || value === '') return '未返回'
  if (value === true || Number(value) === 1) return '含税'
  if (value === false || Number(value) === 0) return '未税'
  return '未返回'
}
function enabledText(value, fallback = '后台未返回') {
  if (value === undefined || value === null || value === '') return fallback
  return value === true || Number(value) === 1 || String(value).toLowerCase() === 'true' ? '已启用' : '未启用'
}
function archiveStatusText(row = {}) {
  if (row.archiveStatusLabel) return row.archiveStatusLabel
  if (row.archiveStatus === 'archived' || row.archivedAt) return '已归档'
  return '未归档'
}
function isStatementArchived(row = {}) {
  const archiveFacts = row?.externalWorkbench?.archiveFacts || row?.external_workbench?.archive_facts || {}
  return row?.archiveStatus === 'archived' || !!row?.archivedAt || archiveFacts.archived === true
}
function frozenConfigValue(source = {}, field, snakeField) {
  return readSnapshotValue(source || {}, field, snakeField)
}

function objectValue(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function snapshotContainers(source = {}) {
  const value = source || {}
  const containers = []
  const seen = new Set()
  const add = (candidate) => {
    const object = objectValue(candidate)
    if (!object || seen.has(object)) return
    seen.add(object)
    containers.push(object)
  }

  ;[
    value.businessSnapshot,
    value.business_snapshot,
    value.configSnapshot,
    value.config_snapshot,
    value.reconcileConfigAtGeneration,
    value.reconcile_config_at_generation,
    value.reconcilePeriod,
    value.reconcile_period,
    value.period,
    value.policy,
    value.config,
  ].forEach(add)

  // Backend snapshots can be wrapped in businessSnapshot and carry the
  // period/config objects one level deeper. Walk those known containers so
  // both camelCase and snake_case DTOs resolve identically.
  for (let index = 0; index < containers.length; index += 1) {
    const container = containers[index]
    ;[
      container.businessSnapshot,
      container.business_snapshot,
      container.reconcilePeriod,
      container.reconcile_period,
      container.reconcileConfigAtGeneration,
      container.reconcile_config_at_generation,
      container.assemblyAtGeneration,
      container.assembly_at_generation,
      container.policy,
      container.config,
      container.period,
    ].forEach(add)
  }
  return containers
}

function readSnapshotValue(source = {}, field, snakeField, containers = snapshotContainers(source)) {
  const value = source || {}
  const direct = value[field] ?? value[snakeField]
  if (direct !== undefined && direct !== null && direct !== '') return direct
  for (const container of containers) {
    const nested = container[field] ?? container[snakeField]
    if (nested !== undefined && nested !== null && nested !== '') return nested
  }
  return undefined
}

function detailPeriodValue(source = {}, field, snakeField) {
  const value = source || {}
  const containers = snapshotContainers(value)
  const periods = containers.flatMap((container) => [
    objectValue(container.reconcilePeriod),
    objectValue(container.reconcile_period),
    objectValue(container.period),
  ].filter(Boolean))
  return readSnapshotValue(value, field, snakeField, [...periods, ...containers])
}
function detailConfigValue(source = {}, field, snakeField) {
  return readSnapshotValue(source || {}, field, snakeField)
}
function cutoffText(source = {}) {
  const value = detailPeriodValue(source, 'cutoff', 'cutoff')
    ?? detailPeriodValue(source, 'cutoffAt', 'cutoff_at')
    ?? detailPeriodValue(source, 'cutoffDate', 'cutoff_date')
    ?? detailPeriodValue(source, 'inboundCutoff', 'inbound_cutoff')
    ?? detailPeriodValue(source, 'inboundCutoffAt', 'inbound_cutoff_at')
    ?? detailConfigValue(source, 'cutoff', 'cutoff')
  if (value && typeof value === 'object') {
    return displayText(value.label ?? value.text ?? value.value ?? value.at ?? value.timestamp, '后台未返回')
  }
  return displayText(value, '后台未返回')
}

function periodScopeKeyText(source = {}) {
  const value = detailPeriodValue(source, 'scopeKey', 'scope_key')
    ?? detailPeriodValue(source, 'periodKey', 'period_key')
    ?? detailPeriodValue(source, 'accountPeriodKey', 'account_period_key')
    ?? detailConfigValue(source, 'scopeKey', 'scope_key')
    ?? detailConfigValue(source, 'periodKey', 'period_key')
  if (value && typeof value === 'object') {
    return displayText(value.label ?? value.text ?? value.value ?? value.key, '后台未返回')
  }
  return displayText(value, '后台未返回')
}

function exclusionReasonsValue(source = {}) {
  const fields = [
    'exclusionReasons',
    'exclusion_reasons',
    'excludedReasons',
    'excluded_reasons',
    'exclusionReason',
    'exclusion_reason',
    'excludedReason',
    'excluded_reason',
    'excludeReasons',
    'exclude_reasons',
    'excludedCandidates',
    'excluded_candidates',
    'exclusions',
  ]
  const containers = [source || {}, ...snapshotContainers(source)]
  for (const container of containers) {
    for (const field of fields) {
      if (container[field] !== undefined && container[field] !== null && container[field] !== '') return container[field]
    }
  }
  return undefined
}

function exclusionReasonItemText(value) {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim()
  if (Array.isArray(value)) return value.map(exclusionReasonItemText).filter(Boolean).join('；')
  if (typeof value === 'object') {
    const direct = value.label ?? value.reason ?? value.code ?? value.message ?? value.name ?? value.value
    if (direct !== undefined && direct !== null && direct !== '') return String(direct).trim()
    const nested = value.reasons ?? value.items ?? value.rows ?? value.candidates
    if (nested !== undefined) return exclusionReasonItemText(nested)
    return Object.entries(value)
      .map(([key, item]) => {
        const text = exclusionReasonItemText(item)
        return text ? `${key}: ${text}` : ''
      })
      .filter(Boolean)
      .join('；')
  }
  return String(value).trim()
}

function hasExclusionFacts(source = {}) {
  return Boolean(exclusionReasonItemText(exclusionReasonsValue(source)))
}

function exclusionReasonsText(source = {}) {
  return displayText(exclusionReasonItemText(exclusionReasonsValue(source)), '后台未返回')
}

function hasPeriodBoundaryFacts(source = {}) {
  return [
    detailConfigValue(source, 'timezone', 'time_zone'),
    detailPeriodValue(source, 'cutoff', 'cutoff'),
    detailPeriodValue(source, 'cutoffAt', 'cutoff_at'),
    detailPeriodValue(source, 'cutoffDate', 'cutoff_date'),
    detailPeriodValue(source, 'scopeKey', 'scope_key'),
    detailPeriodValue(source, 'periodKey', 'period_key'),
  ].some((value) => value !== undefined && value !== null && value !== '')
}
function amountText(value, source = null) {
  return currencyMoney(value, source || detailStatement.value)
}
function authoritativeBaseAmount(source = {}, fallback = 0) {
  const amountWithTax = source?.amountWithTax ?? source?.amount_with_tax
  if (amountWithTax !== undefined && amountWithTax !== null && String(amountWithTax).trim() !== '') {
    return toNumber(amountWithTax, fallback)
  }
  return toNumber(source?.invoiceAmount ?? source?.invoice_amount, fallback)
}
function currencySymbol(source = {}) {
  const currencySource = frozenConfigValue(source, 'currency', 'currency')
    || frozenConfigValue(source, 'currencyCode', 'currency_code')
    || frozenConfigValue(source, 'currencyName', 'currency_name')
    || (source !== detailStatement.value ? frozenConfigValue(detailStatement.value, 'currency', 'currency') : '')
  const currency = trimText(currencySource).toUpperCase()
  if (currency === 'USD' || currency.includes('美元')) return '$'
  if (currency === 'EUR' || currency.includes('欧元')) return '€'
  if (currency === 'GBP' || currency.includes('英镑')) return '£'
  if (currency === 'JPY' || currency.includes('日元')) return '¥'
  if (currency === 'HKD' || currency.includes('港币')) return 'HK$'
  if (currency && !['CNY', 'RMB'].includes(currency) && !currency.includes('人民币')) return `${trimText(currencySource)} `
  return '￥'
}
function currencyName(source = {}) {
  const value = trimText(
    frozenConfigValue(source, 'currencyName', 'currency_name')
    || frozenConfigValue(source, 'currency', 'currency')
    || frozenConfigValue(source, 'currencyCode', 'currency_code')
  )
  const code = value.toUpperCase()
  const localizedName = {
    CNY: '人民币', RMB: '人民币', USD: '美元', EUR: '欧元',
    GBP: '英镑', JPY: '日元', HKD: '港币',
  }[code]
  if (localizedName) return `${localizedName}（${code === 'RMB' ? 'CNY' : code}）`
  if (!value) return '人民币（CNY）'
  return /[\u3400-\u9fff]/.test(value) ? value : '其他币种'
}
function currencyMoney(value, source = {}) {
  return `${currencySymbol(source)}${toNumber(value, 0).toFixed(2)}`
}
function plainMoney(value) {
  return toNumber(value, 0).toFixed(2)
}
function roundingEnabled(statement = {}) {
  const configSnapshot = statement.configSnapshot || statement.config_snapshot || {}
  const configured = statement.roundingEnabled
    ?? statement.rounding_enabled
    ?? configSnapshot.roundingEnabled
    ?? configSnapshot.rounding_enabled
    ?? configSnapshot?.policy?.roundingEnabled
    ?? configSnapshot?.policy?.rounding_enabled
  if (configured !== undefined && configured !== null && configured !== '') {
    return configured === true || Number(configured) === 1 || String(configured).toLowerCase() === 'true'
  }
  return Math.abs(toNumber(statement.roundingAmount ?? statement.rounding_amount, 0)) > 0
}
function statementRoundingAmount(statement = {}) {
  if (!roundingEnabled(statement)) return 0
  const baseAmount = authoritativeBaseAmount(statement)
    - toNumber(statement.adjustmentAmount ?? statement.adjustment_amount, 0)
  if (baseAmount <= 0) return 0
  return Number((baseAmount % 10).toFixed(2))
}
function statementAdjustmentAmount(statement = {}) {
  return toNumber(statement.adjustmentAmount ?? statement.adjustment_amount, 0)
}
function statementBusinessAdjustmentText(statement = {}) {
  const amount = statementAdjustmentAmount(statement)
  if (Math.abs(amount) < 0.000001) return '-'
  const label = amount > 0
    ? (isInternalUser.value ? '扣款' : '客户扣款')
    : (isInternalUser.value ? '补价' : '客户补价')
  return `${label} ${currencyMoney(Math.abs(amount), statement)}`
}
function statementNetAdjustmentText(statement = {}) {
  return settlementAdjustmentDirectionText(-statementAdjustmentAmount(statement), statement, !isInternalUser.value)
}
function statementSettlementAmount(statement = {}) {
  const explicit = statement.invoiceAmount ?? statement.invoice_amount
  if (explicit !== undefined && explicit !== null && String(explicit).trim() !== '') return toNumber(explicit, 0)
  return templateStatementSettlementAmount(statement)
}
function templateStatementSettlementAmount(statement = {}) {
  const invoiceAmount = statement.invoiceAmount ?? statement.invoice_amount
  if (invoiceAmount !== undefined && invoiceAmount !== null && String(invoiceAmount).trim() !== '') {
    return toNumber(invoiceAmount, 0)
  }
  return Number((authoritativeBaseAmount(statement)
    - statementAdjustmentAmount(statement)
    - statementRoundingAmount(statement)).toFixed(2))
}
function statementSettlementResultText(statement = {}) {
  return settlementResultText(statementSettlementAmount(statement), statement, !isInternalUser.value)
}
function previewStatementSettlementResultText(statement = {}) {
  return settlementResultText(templateStatementSettlementAmount(statement), statement, false)
}
function statementAmountFormulaText(statement = {}) {
  return roundingEnabled(statement)
    ? '结算基数 + 补价金额 - 扣款金额 - 抹零 = 本次结算'
    : '结算基数 + 补价金额 - 扣款金额 = 本次结算'
}
function taxRateText(value) {
  if (value === undefined || value === null || value === '') return '-'
  const num = Number(value)
  if (!Number.isFinite(num)) return displayText(value)
  return `${(num > 1 ? num : num * 100).toFixed(2)}%`
}
function taxPolicyStatusText(value) {
  return { passed: '通过', pass: '通过', valid: '通过', failed: '不通过', mismatch: '不一致', pending: '待校验', unchecked: '未校验' }[trimText(value).toLowerCase()] || displayText(value, '未校验')
}
function detailHasAdjustment(row = {}) {
  const comparison = detailDisputeComparison(row)
  if (comparison?.hasAmount) return true
  const adjustmentAmount = row.adjustmentAmount ?? row.adjustment_amount
  const finalAmount = row.finalAmount ?? row.final_amount
  const baseAmount = authoritativeBaseAmount(row)
  return toNumber(adjustmentAmount, 0) !== 0 || (finalAmount !== undefined && finalAmount !== null && finalAmount !== '' && toNumber(finalAmount, 0) !== baseAmount)
}
function detailAdjustmentAmount(row = {}) {
  return Number((toNumber(detailOriginalAmount(row), 0) - toNumber(detailFinalAmount(row), 0)).toFixed(2))
}
function detailBusinessAdjustmentText(row = {}) {
  const amount = detailAdjustmentAmount(row)
  if (Math.abs(amount) < 0.000001) return '-'
  const label = amount > 0
    ? (isInternalUser.value ? '扣款' : '客户扣款')
    : (isInternalUser.value ? '补价' : '客户补价')
  return `${label} ${amountText(Math.abs(amount), row)}`
}
function detailSettlementResultText(row = {}) {
  return settlementResultText(detailFinalAmount(row), row, !isInternalUser.value)
}
function detailDisputeComparison(row = {}) {
  return reconcileDisputeLineComparison(detail.value, row)
}
function detailOriginalAmount(row = {}) {
  const comparison = detailDisputeComparison(row)
  return comparison?.sourceOriginalAmount ?? authoritativeBaseAmount(row)
}
function detailFinalAmount(row = {}) {
  const comparison = detailDisputeComparison(row)
  if (comparison?.hasAmount) return comparison.effectiveAmount
  const finalAmount = row.finalAmount ?? row.final_amount
  if (finalAmount !== undefined && finalAmount !== null && finalAmount !== '') return finalAmount
  return authoritativeBaseAmount(row) - toNumber(row.adjustmentAmount ?? row.adjustment_amount, 0)
}
function warehouseActionText(row = {}) {
  if (isQualityScopedDetail.value) return qualityInspectionText(row)
  return previewLedgerActionKind(row) === 'return' ? '供应商退货' : '供应商入库'
}
function warehouseReviewText(row = {}) {
  if (isQualityScopedDetail.value) return hasDetailReviewForRole(row, 'quality') ? '已确认' : '待确认'
  const review = detailReviewsForRow(row).find((item) => trimText(item.reviewRole || item.review_role) === 'warehouse')
  if (!review) return '待确认'
  return review.confirmed === true || Number(review.confirmed) === 1 ? '已确认' : '不确认'
}
function exceptionsForDetail(row = {}) {
  const ledgerId = Number(row.ledgerId || row.ledger_id || 0)
  const result = []
  const seen = new Set()
  ;(detail.value.exceptions || []).forEach((group) => {
    const groupLedgerId = Number(group.ledgerId ?? group.ledger_id ?? 0)
    if (groupLedgerId && ledgerId && groupLedgerId !== ledgerId) return
    const items = Array.isArray(group.items) ? group.items : [group]
    items.forEach((item) => {
      const key = item.id || item.exceptionNo || item.exception_no
      if (!key || seen.has(String(key))) return
      seen.add(String(key))
      result.push(item)
    })
  })
  return result
}
function qualityInspectionText(row = {}) {
  return `${row.inspectionNo || '无质检单'} · 送检 ${displayText(row.inspectionQuantity, '0')} / 合格 ${displayText(row.qualifiedQuantity, '0')} / 不合格 ${displayText(row.unqualifiedQuantity, '0')}`
}
function responsibilityText(exception = {}) {
  const responsibilities = Array.isArray(exception.responsibilities) ? exception.responsibilities : []
  const names = responsibilities.map((item) => item.responsibleUserName ?? item.responsible_user_name ?? item.responsibleName ?? item.responsible_name ?? item.responsiblePartyName ?? item.responsible_party_name).filter(Boolean)
  return names.join('、') || exception.counterpartyName || exception.counterparty_name || '责任待明确'
}
function qualityExceptionText(row = {}) {
  const exceptions = exceptionsForDetail(row)
  if (!exceptions.length) return '无关联异常'
  return exceptions.map((item) => {
    const deduction = item.deductionRequired === true || Number(item.deductionRequired ?? item.deduction_required) === 1
      ? `扣款 ${amountText(item.deductionAmount ?? item.deduction_amount ?? item.settlementAmount ?? item.settlement_amount)}`
      : item.deductionRequired === false || Number(item.deductionRequired ?? item.deduction_required) === 0
        ? '不扣款'
        : '扣款待确认'
    return `${item.exceptionNo || item.exception_no || '异常'}：${item.handlingResult || item.handling_result || '处理结果待填写'} / ${deduction} / ${responsibilityText(item)}`
  }).join('；')
}
function previewLedgerActionKind(row = {}) {
  const action = trimText(row.businessAction || row.business_action || row.action).toLowerCase()
  if (['supplier_return', 'return'].includes(action) || row.returnNo || row.return_no) return 'return'
  return 'inbound'
}
function previewLedgerCountText(list = [], total) {
  const counts = (Array.isArray(list) ? list : []).reduce((result, row) => {
    result[previewLedgerActionKind(row)] += 1
    return result
  }, { inbound: 0, return: 0 })
  return `${Number(total ?? list.length) || 0} 条（入库 ${counts.inbound} 条，退货 ${counts.return} 条）`
}
function periodPolicyLabel(source = {}) {
  const bizType = trimText(source.bizType ?? source.biz_type ?? detailStatement.value?.bizType ?? generateForm.bizType)
  const policy = trimText(detailPeriodValue(source, 'periodPolicy', 'period_policy') ?? detailConfigValue(source, 'periodPolicy', 'period_policy'))
  const version = trimText(detailPeriodValue(source, 'periodPolicyVersion', 'period_policy_version') ?? detailConfigValue(source, 'periodPolicyVersion', 'period_policy_version'))
  const rawLookback = detailPeriodValue(source, 'lookbackMonths', 'lookback_months') ?? detailConfigValue(source, 'lookbackMonths', 'lookback_months')
  const lookback = Number(rawLookback)
  if (policy === 'current_month_only' || version === 'current-month-v1') return '仅本月未对账流水'
  if (policy === 'current_month_plus_previous_unreconciled' || version === 'part-outsource-carryover-v1') {
    if (Number.isFinite(lookback) && lookback > 0) return lookback === 1 ? '本月及上月未对账流水' : `本月及前${lookback}个月未对账流水`
    return '仅本月未对账流水'
  }
  if (policy || version) return '按生成时冻结的对账范围规则'
  if (bizType === 'part_outsource') return `零件委外跨月归入；回溯 ${Number.isFinite(lookback) && lookback > 0 ? lookback : 1} 个月`
  if (Number.isFinite(lookback) && lookback > 0) return `目标月份发生制；回溯 ${lookback} 个月`
  return '目标月份发生制'
}
function statementPeriodSummary(source = {}, period = 'currentMonth') {
  const current = period === 'currentMonth'
  const count = current ? source.currentMonthCount ?? source.current_month_count : source.carryoverCount ?? source.carryover_count
  const quantity = current ? source.currentMonthQuantity ?? source.current_month_quantity : source.carryoverQuantity ?? source.carryover_quantity
  const amount = current
    ? source.currentMonthAmountWithTax ?? source.current_month_amount_with_tax
    : source.carryoverAmountWithTax ?? source.carryover_amount_with_tax
  const countText = count === undefined || count === null || count === '' ? '-' : count
  const quantityText = quantity === undefined || quantity === null || quantity === '' ? '-' : quantity
  const amountValue = amount === undefined || amount === null || amount === '' ? '-' : currencyMoney(amount, source)
  return `${countText} 条 / 数量 ${quantityText} / 金额 ${amountValue}`
}
function statementTaxRate(list = []) {
  const values = list
    .map((item) => item.taxRate)
    .filter((item) => item !== undefined && item !== null && item !== '')
  if (!values.length) return ''
  const first = String(values[0])
  return values.every((item) => String(item) === first) ? values[0] : '多税率'
}
function isOutsourceStatement(statement = {}) {
  return ['part_outsource', 'process_outsource', 'outsource'].includes(String(statement.bizType || '')) || ['outsource', 'processor'].some((key) => String(statement.statementTemplateCode || '').toLowerCase().includes(key))
}
function outsourceCounterpartyName(statement = {}) {
  return isInternalUser.value ? displayText(statement.partnerName) : displayText(statement.companyName || statement.company_name || statement.partnerName, '委托方')
}
function outsourceAmount(list = [], purchaseType) {
  return list
    .filter((item) => String(item.purchaseType || item.bizType || '') === purchaseType)
    .reduce((sum, item) => sum + authoritativeBaseAmount(item), 0)
}
function outsourceFooterRows(rows = [], summary = {}) {
  const totalAmount = authoritativeBaseAmount(summary, rows.reduce((total, row) => total + authoritativeBaseAmount(row), 0))
  const adjustmentAmount = summary.adjustmentAmount ?? summary.adjustment_amount ?? 0
  const invoiceAmount = summary.invoiceAmount ?? summary.invoice_amount ?? (toNumber(totalAmount, 0) - toNumber(adjustmentAmount, 0))
  return [
    { label: '零件委外合计', amount: outsourceAmount(rows, 'part_outsource') },
    { label: '工序委外合计', amount: outsourceAmount(rows, 'process_outsource') },
    { label: '价税合计', amount: totalAmount },
    { label: '延期协商扣款', amount: adjustmentAmount },
    { label: '本次实际开票金额', amount: invoiceAmount },
  ]
}
function candidateScopeText(row = {}) {
  const parts = [row.projectNo || row.project_no, row.moldNo || row.mold_no]
  if (showCandidateAssemblyFields.value) parts.push(row.assemblyNo || row.assembly_no)
  return parts.filter(Boolean).join(' / ') || '-'
}
function monthTitle(value) {
  const text = trimText(value)
  if (!text.includes('-')) return text ? `${text}对账单` : '对账单'
  const [year, month] = text.split('-')
  return `${year}.${Number(month)}月对账单`
}
function signatureName(label) {
  const names = detail.value?.signatureNames || detail.value?.signature_names || {}
  return trimText(names[label] || (label === '仓库' ? names['核准'] : ''))
}
function reviewSummaryText(row = {}) {
  const reviews = detailReviewsForRow(row).filter((item) => trimText(item.remark))
  if (!reviews.length) return '-'
  return reviews.slice(0, 2).map((item) => `${reviewRoleText(item)}：${trimText(item.remark)}`).join('；')
}
function detailExceptionSummary(row = {}) {
  const exceptions = exceptionsForDetail(row)
  if (!exceptions.length) return '-'
  const labels = exceptions.map((item) => trimText(item.exceptionNo || item.exception_no || (item.id ? `EX-${item.id}` : ''))).filter(Boolean)
  if (!labels.length) return `异常 ${exceptions.length} 条`
  return labels.length === 1 ? labels[0] : `${labels[0]} 等 ${labels.length} 条`
}
function detailSubjectText(row = {}) {
  const bizType = trimText(row.purchaseType || row.bizType || detailStatement.value.bizType)
  if (['material', 'hardware'].includes(bizType)) return displayText(row.materialName || row.materialNo || row.partName || row.partNo, '未维护物料')
  return displayText(row.partName || row.partNo || row.processName || row.operationName || row.materialName || row.materialNo, '未维护对象')
}
function reviewConfirmed(review = {}) {
  return review.confirmed === true || Number(review.confirmed) === 1
}
function reviewRoleText(review = {}) {
  return displayText(review.reviewRoleLabel || review.review_role_label || approvalRoleLabel(review.reviewRole || review.review_role), '当前角色')
}
function exceptionStatusText(exception = {}) {
  const explicit = trimText(exception.negotiationStatusLabel || exception.negotiation_status_label || exception.statusLabel || exception.status_label)
  if (explicit) return explicit
  const status = trimText(exception.negotiationStatus || exception.negotiation_status || exception.status).toLowerCase()
  return {
    open: '待处理',
    pending: '待处理',
    processing: '处理中',
    acknowledged: '已确认',
    confirmed_to_reconcile: '已确认入账',
    resolved: '已处理',
    closed: '已关闭',
    archived: '已归档',
  }[status] || displayText(status, '状态未返回')
}
function exceptionEvidenceKey(exception = {}, scope = 'statement') {
  return `${scope}:${exception.id || exception.exceptionNo || exception.exception_no || exception.negotiationId || exception.negotiation_id || 'exception'}`
}
function exceptionEvidenceExpanded(exception = {}, scope = 'statement') {
  return expandedExceptionEvidenceKeys.value.has(exceptionEvidenceKey(exception, scope))
}
function toggleExceptionEvidence(exception = {}, scope = 'statement') {
  const key = exceptionEvidenceKey(exception, scope)
  const next = new Set(expandedExceptionEvidenceKeys.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedExceptionEvidenceKeys.value = next
}
function internalDetailKey(row = {}, index = 0) {
  return String(row.id || row.ledgerNo || row.ledger_no || `review-detail-${index}`)
}
function internalDetailExpanded(row = {}, index = 0) {
  return expandedInternalDetailKeys.value.has(internalDetailKey(row, index))
}
function toggleInternalDetail(row = {}, index = 0) {
  const key = internalDetailKey(row, index)
  const next = new Set(expandedInternalDetailKeys.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedInternalDetailKeys.value = next
}
function exceptionEvidenceItems(exception = {}) {
  const summary = exception.evidenceSummary || exception.evidence_summary || {}
  const rows = summary.items || exception.evidenceItems || exception.evidence_items || []
  return Array.isArray(rows) ? rows : []
}
function exceptionOrderChangeRows(exception = {}) {
  const rows = exception.orderChangeLinks || exception.order_change_links || exception.quantityChangeLinks || exception.quantity_change_links || []
  return Array.isArray(rows) ? rows : []
}
function exceptionEvidenceText(exception = {}) {
  const summary = exception.evidenceSummary || exception.evidence_summary || {}
  const attachments = exception.attachments || exception.attachmentRefs || exception.attachment_refs || []
  const count = Number(summary.count ?? summary.total ?? (Array.isArray(attachments) ? attachments.length : 0)) || 0
  const complete = summary.complete ?? summary.isComplete ?? summary.is_complete
  return `${count} 项${complete === true ? '，完整' : complete === false ? '，不完整' : ''}`
}
function exceptionOrderChangeText(exception = {}) {
  const rows = exceptionOrderChangeRows(exception)
  if (!Array.isArray(rows) || !rows.length) return '无 S08 变更记录'
  return rows.map((row) => displayText(row.changeNo || row.change_no || row.documentNo || row.document_no || row.id)).join('、')
}
function evidenceTypeText(value) {
  const normalized = trimText(value)
  const label = {
    negotiation_requested: '发起协商', supplier_reply: '供应商方案', buyer_confirmed_result: '采购确认',
    exception_archived: '归档', exception_archive_note: '归档说明', internal_approval: '内部审批',
    internal_approval_requested: '提交内部审批', internal_approval_decision: '内部审批结果',
    approval_requested: '提交审批', approval_decision: '审批结果',
  }[normalized]
  if (label) return label
  return normalized && !/^[a-z][a-z0-9_]*$/.test(normalized) ? normalized : '其他'
}
function evidenceSpeakerText(value) {
  return {
    buyer: '采购', supplier: '供应商', approver: '审批人', quality: '品质',
    warehouse: '仓库', finance: '财务', system: '系统',
  }[trimText(value)] || displayText(value, '系统')
}
function evidenceTimeText(value) {
  return dateTimeText(value)
}
const EVIDENCE_VALUE_LABELS = Object.freeze({
  refund_return: '退款/退货',
  supplement_price: '补价',
  supplement_material: '补料',
  exchange_material: '换货/补料',
  replacement: '换货/补料',
  return_deduction: '退货扣款',
  deduction: '扣款',
  compensation: '赔偿',
  manual_adjustment: '手工调整',
  none: '无调整',
  approve: '通过',
  reject: '驳回',
  acknowledged: '已确认',
  pending: '待确认',
  CNY: '人民币',
})
function normalizeEvidenceDisplayText(value) {
  let text = String(value ?? '')
  Object.entries(EVIDENCE_VALUE_LABELS).forEach(([code, label]) => {
    text = text.replace(new RegExp(`\\b${code}\\b`, 'g'), label)
  })
  return text.replace(
    /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/gi,
    (matched) => dateTimeText(matched)
  )
}
function evidenceScalarText(value) {
  if (value === undefined || value === null || value === '') return '-'
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'string') {
    if (EVIDENCE_VALUE_LABELS[value]) return EVIDENCE_VALUE_LABELS[value]
    if (/^\d{4}-\d{2}-\d{2}[T ]/.test(value)) return dateTimeText(value)
    return /^[a-z][a-z0-9_]*$/.test(value) ? '其他' : normalizeEvidenceDisplayText(value)
  }
  return String(value)
}
function evidenceContentText(value) {
  if (value === undefined || value === null || value === '') return '-'
  let content = value
  if (typeof value === 'string') {
    try { content = JSON.parse(value) } catch (error) { return EVIDENCE_VALUE_LABELS[value] || normalizeEvidenceDisplayText(value) }
  }
  if (Array.isArray(content)) return content.length ? `${content.length} 项` : '无'
  if (!content || typeof content !== 'object') return evidenceScalarText(content)
  const labels = {
    exceptionNo: '异常单号', affectedQty: '影响数量', decision: '处理方式', supplierProposedDecision: '供应商处理方式',
    buyerConfirmedDecision: '采购确认方式', supplierProposedAmount: '供应商方案金额', buyerConfirmedAmount: '采购确认金额',
    supplierProposedQuantity: '供应商方案数量', buyerConfirmedQuantity: '采购确认数量', supplierProposedDeliveryAt: '供应商预计交期',
    buyerConfirmedDeliveryAt: '采购确认交期', approverName: '审批人', approvedAmount: '审批金额', reason: '原因',
    archiveReason: '归档说明', internalRemark: '内部备注', lineItems: '明细', draftResult: '审批草案',
  }
  const parts = Object.keys(labels)
    .filter((key) => content[key] !== undefined && content[key] !== null && content[key] !== '')
    .map((key) => `${labels[key]}：${evidenceContentText(content[key])}`)
  return parts.join('；') || '已记录'
}
function evidenceAttachmentCount(value) {
  if (Array.isArray(value)) return value.length
  const text = trimText(value)
  if (!text) return 0
  try {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) return parsed.length
  } catch (error) {}
  return text.split(',').filter(Boolean).length
}
function lookbackMonthsText(value, fallback = '-') {
  const months = Number(value)
  return Number.isInteger(months) && months >= 0 ? `${months} 个月` : fallback
}
function externalBizTypeScopeLabel(value) {
  return { material: '原材', hardware: '五金', part_outsource: '零件委外', process_outsource: '工序委外', outsource: '历史委外' }[trimText(value)] || displayText(value)
}
function externalRowProgressText(row = {}) {
  const progress = row?.externalWorkbench?.progress || row?.external_workbench?.progress || {}
  return displayText(progress.phaseLabel || progress.phase_label || progress.message || progress.phase)
}
function partnerColumnValue(row = {}) {
  return displayText(isInternalUser.value ? row.partnerName : row.companyName)
}
function toNumber(value, fallback) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : fallback }
const SHANGHAI_UTC_OFFSET_MS = 8 * 60 * 60 * 1000
function parseBackendDateValue(value) {
  if (value === undefined || value === null || value === '') return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === 'number') {
    const date = new Date(Math.abs(value) < 100000000000 ? value * 1000 : value)
    return Number.isNaN(date.getTime()) ? null : date
  }

  const rawValue = String(value).trim()
  if (!rawValue) return null
  if (/^\d+$/.test(rawValue)) {
    const numericValue = Number(rawValue)
    const date = new Date(rawValue.length === 10 ? numericValue * 1000 : numericValue)
    return Number.isNaN(date.getTime()) ? null : date
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawValue)) {
    const date = new Date(`${rawValue}T00:00:00+08:00`)
    return Number.isNaN(date.getTime()) ? null : date
  }

  const normalizedValue = rawValue.replace(' ', 'T')
  const valueWithZone = /(?:[+-]\d\d:?\d\d|Z)$/i.test(normalizedValue)
    ? normalizedValue
    : `${normalizedValue}+08:00`
  const date = new Date(valueWithZone)
  return Number.isNaN(date.getTime()) ? null : date
}
function twoDigitDatePart(value) { return String(value).padStart(2, '0') }
function dateTimeText(value) {
  if (!value) return '-'
  const date = parseBackendDateValue(value)
  if (!date) {
    return String(value).trim()
      .replace('T', ' ')
      .replace(/\.\d+$/, '')
      .replace(/(?:[+-]\d\d:?\d\d|Z)$/i, '')
  }
  const shanghaiDate = new Date(date.getTime() + SHANGHAI_UTC_OFFSET_MS)
  return `${shanghaiDate.getUTCFullYear()}-${twoDigitDatePart(shanghaiDate.getUTCMonth() + 1)}-${twoDigitDatePart(shanghaiDate.getUTCDate())} ${twoDigitDatePart(shanghaiDate.getUTCHours())}:${twoDigitDatePart(shanghaiDate.getUTCMinutes())}:${twoDigitDatePart(shanghaiDate.getUTCSeconds())}`
}
function trimText(value) { return value == null ? '' : String(value).trim() }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function rowKey(item, index) { return item.id || item.statementNo || index }
function isStaleReconcileWorkflowError(error) {
  return /修订|版本|失效|已处理|重新加载|刷新/.test(trimText(error?.message || error))
}

async function openStatementDeepLink(options = {}) {
  const taskId = Number(options.taskId || options.task_id || 0)
  const view = trimText(options.view || 'detail')
  let statementId = Number(options.statementId || options.statement_id || 0)
  const statementNo = trimText(options.statementNo || options.statement_no)
  if (!statementId && statementNo) {
    const res = await reconcileStatementApi.detailByNo(statementNo, isExternalUser.value, isInternalUser.value && taskId ? { taskId } : {})
    const payload = dataOf(res) || {}
    statementId = Number(payload.statement?.id || payload.id || 0)
  }
  if (!statementId) return
  await openDetail({ id: statementId, statementNo }, { taskId, view })
}

onLoad(async (options = {}) => {
  entryMode.value = trimText(options.entry)
  if (options.bizType) {
    queryForm.bizType = trimText(options.bizType)
  }
  activeBizTypeTab.value = statementTypeTabs.some((item) => item.value === queryForm.bizType) ? queryForm.bizType : 'all'
  Object.assign(filterDraft, queryForm)
  initialized.value = await authGuard(ACCESS_PERMISSIONS)
  activeRoleKeys.value = getCurrentRoleKeys()
  if (initialized.value) uni.setNavigationBarTitle({ title: pageTitle.value })
  if (initialized.value) {
    reload()
    try {
      await openStatementDeepLink(options)
    } catch (error) {
      toast.showErrorToast(error.message || '未找到 ERP 对账单')
    }
  }
})
onShow(() => {
  if (!initialized.value) return
  activeRoleKeys.value = getCurrentRoleKeys()
  if (!firstShowHandled.value) {
    firstShowHandled.value = true
    return
  }
  if (!loaded.value) return
  if (detailOpen.value && detailStatement.value?.id) {
    refreshCurrentDetail().then(reloadList).catch((error) => toast.showErrorToast(error.message || '刷新当前对账单失败'))
  } else {
    reload()
  }
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
button::after { border:0; }
.top-panel { padding:24rpx 24rpx 0; box-sizing:border-box; }
.summary-card { min-height:174rpx; padding:28rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 12rpx 28rpx rgba(15,23,42,.05); display:flex; align-items:center; box-sizing:border-box; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:40rpx; font-weight:900; line-height:1.2; }
.page-subtitle { display:block; margin-top:12rpx; color:#64748b; font-size:25rpx; line-height:1.55; }
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#eef6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#2563eb; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#2563eb; font-size:24rpx; font-weight:800; }
.external-workbench-card{margin-top:18rpx;padding:20rpx;border:2rpx solid #b9d4cd;border-radius:18rpx;background:#fff;display:grid;gap:14rpx}.external-workbench-eyebrow{display:block;color:#0f766e;font-size:20rpx;font-weight:800}.external-workbench-title{display:block;margin-top:4rpx;color:#0f172a;font-size:28rpx;font-weight:900}.external-workbench-company{display:block;margin-top:6rpx;color:#0f766e;font-size:21rpx;font-weight:800}.external-workbench-tip{display:block;margin-top:5rpx;color:#64748b;font-size:20rpx}.external-workbench-scope{display:flex;flex-wrap:wrap;gap:8rpx}.external-workbench-scope text{padding:5rpx 12rpx;border:1rpx solid #86b9ad;border-radius:999rpx;color:#0f766e;font-size:19rpx}.external-workbench-scope .muted{border-color:#cbd5e1;color:#64748b}
.exception-evidence-list{margin-top:10rpx;display:grid;gap:8rpx}.exception-evidence-row{padding:10rpx;border:1rpx solid #fecaca;border-radius:10rpx;background:#fff7f7;display:grid;gap:4rpx}.exception-evidence-row>text:first-child{color:#b91c1c;font-weight:800}.exception-evidence-row text{color:#64748b;font-size:19rpx}.exception-evidence-details,.exception-order-change-details{display:grid;gap:8rpx;margin-top:6rpx}.exception-evidence-details>view,.exception-order-change-details>view{display:grid;gap:3rpx;padding:8rpx;border-radius:8rpx;background:#fff}.exception-evidence-details>view>text:first-child,.exception-order-change-details>view>text:first-child{color:#334155;font-weight:700}.chain-summary-grid{margin-bottom:14rpx}
.chain-node > view .chain-node-amount { color:#b45309 !important; font-weight:800; }
.chain-ledger-facts,.chain-ledger-source { display:block; margin-top:10rpx; color:#475569; font-size:21rpx; line-height:1.4; word-break:break-all; }
.chain-ledger-source { margin-top:6rpx; color:#64748b; }
.detail-review-history{max-height:360rpx;padding:0 24rpx 14rpx;box-sizing:border-box}.detail-review-history-row{display:grid;gap:5rpx;padding:12rpx 0;border-bottom:1rpx solid #e2e8f0}.detail-review-history-row>view{display:flex;align-items:center;justify-content:space-between}.detail-review-history-row text{color:#64748b;font-size:21rpx}.detail-review-history-row>view>text:first-child{color:#0f172a;font-weight:800}.detail-review-history-row .review-confirmed{color:#15803d;font-weight:800}.detail-review-history-row .review-rejected{color:#dc2626;font-weight:800}
.type-tab,.status-tab { min-width:122rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.type-tab.active,.status-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.type-tab text,.status-tab text { font-size:25rpx; font-weight:900; line-height:1; }
.business-tab-scroll { width:100%; margin-top:18rpx; white-space:nowrap; }
.business-tab-list { min-width:100%; display:inline-flex; align-items:center; padding:2rpx 0 8rpx; }
.query-toolbar { margin-top:22rpx; display:flex; align-items:center; justify-content:flex-end; }
.generate-btn { min-width:132rpx; height:82rpx; margin:0 0 0 12rpx; padding:0 16rpx; border:0; border-radius:18rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.generate-btn text { margin-left:4rpx; font-size:22rpx; font-weight:900; line-height:1.2; white-space:nowrap; }
.filter-btn { height:82rpx; margin:0 0 0 12rpx; padding:0 22rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.filter-btn text { margin-left:8rpx; font-size:26rpx; font-weight:900; }
.filter-btn .filter-count { min-width:34rpx; height:34rpx; margin-left:8rpx; padding:0 7rpx; border-radius:17rpx; background:#2563eb; color:#fff; font-size:19rpx; line-height:34rpx; box-sizing:border-box; }
.filter-btn.active { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.active-filter-scroll { width:100%; margin-top:14rpx; white-space:nowrap; }
.active-filter-list { min-width:100%; display:inline-flex; gap:10rpx; }
.active-filter-list button { width:auto; height:52rpx; margin:0; padding:0 14rpx; border:2rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#1d4ed8; display:flex; align-items:center; gap:6rpx; font-size:20rpx; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.statement-list { padding:18rpx 24rpx 0; }
.table-shell { padding-bottom:8rpx; }
.statement-cards { display:none; }
.statement-table-scroll { width:100%; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.statement-table { min-width:2400rpx; background:#fff; }
.table-row { min-height:72rpx; display:flex; align-items:center; border-bottom:2rpx solid #e8edf5; box-sizing:border-box; }
.table-row:last-child { border-bottom:0; }
.table-head-row { min-height:74rpx; background:#f8fafc; }
.table-cell { flex-shrink:0; padding:0 14rpx; color:#334155; font-size:23rpx; line-height:1.35; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.table-head-row .table-cell { color:#0f172a; font-size:23rpx; font-weight:900; }
.table-cell.no { width:78rpx; text-align:center; }
.table-cell.statement-no { width:210rpx; }
.table-cell.month { width:120rpx; }
.table-cell.biz { width:130rpx; }
.table-cell.partner { width:300rpx; }
.table-cell.mold { width:150rpx; }
.table-cell.num { width:96rpx; text-align:right; }
.table-cell.currency { width:116rpx; }
.table-cell.rate { width:110rpx; text-align:right; }
.table-cell.money { width:150rpx; text-align:right; }
.table-cell.money.strong { color:#2563eb; font-weight:900; }
.table-cell.status { width:170rpx; display:flex; align-items:center; justify-content:center; }
.table-cell.progress { width:260rpx; }
.table-cell.archive { width:210rpx; text-align:center; }
.archive-cell { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4rpx; }
.archive-time { color:#64748b; font-size:20rpx; }
.table-cell.action { width:260rpx; }
.link-text { color:#2563eb; font-weight:900; }
.action-links { display:flex; align-items:center; justify-content:center; }
.action-links text,.action-links .action-link-button { margin:0 14rpx 0 0; padding:0; border:0; background:transparent; color:#2563eb; font-size:23rpx; font-weight:900; line-height:1.35; }
.action-links .action-link-button::after { border:0; }
.action-links text:last-child,.action-links .action-link-button:last-child { margin-right:0; }
.action-links .danger-link { color:#ef4444; }
.action-links .muted-link { color:#fca5a5; }
.statement-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.statement-card.clickable:active { background:#f8fbff; border-color:#93c5fd; }
.card-head { display:flex; align-items:center; }
.statement-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.statement-icon text { color:#2563eb; font-size:25rpx; font-weight:900; }
.statement-icon.violet { background:#f5f3ff; }
.statement-icon.violet text { color:#7c3aed; }
.statement-icon.green { background:#f0fdf4; }
.statement-icon.green text { color:#16a34a; }
.card-main { flex:1; min-width:0; }
.card-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; word-break:break-all; }
.card-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.4; word-break:break-all; }
.status-pill { min-width:88rpx; height:48rpx; margin-left:12rpx; padding:0 14rpx; border-radius:24rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; border:2rpx solid #e2e8f0; background:#f8fafc; color:#64748b; }
.status-pill.primary { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.status-pill.success { border-color:#bbf7d0; background:#f0fdf4; color:#16a34a; }
.status-pill.warning { border-color:#fed7aa; background:#fff7ed; color:#ea580c; }
.status-pill.danger { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.status-pill text { font-size:22rpx; font-weight:900; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; }
.metric-item { min-height:104rpx; margin-right:0; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item:last-child { margin-right:0; }
.metric-item.primary { grid-column:1 / -1; background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.35; overflow:visible; white-space:normal; word-break:break-word; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.info-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.info-item { min-width:0; min-height:86rpx; margin-right:10rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.info-item:last-child { margin-right:0; }
.info-label { display:block; color:#64748b; font-size:21rpx; }
.info-value { display:block; margin-top:8rpx; color:#0f172a; font-size:23rpx; font-weight:900; line-height:1.35; word-break:break-all; overflow:visible; white-space:normal; }
.amount-row { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fbfdff; border:2rpx solid #edf2f7; display:flex; align-items:center; justify-content:space-between; }
.amount-row text { color:#64748b; font-size:22rpx; }
.card-foot { margin-top:18rpx; display:block; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-top:12rpx; display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:8rpx; }
.mini-btn { min-width:82rpx; height:54rpx; margin:0; padding:0 16rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; line-height:54rpx; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.success-soft-btn { border:2rpx solid #bbf7d0; background:#f0fdf4; color:#16a34a; }
.warning-soft-btn { border:2rpx solid #fed7aa; background:#fff7ed; color:#ea580c; }
.danger-soft-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.primary-btn { border:0; background:#2563eb; color:#fff; }
.empty-card { margin:20rpx 24rpx; padding:40rpx 24rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.page-bottom-space { height:140rpx; }
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.filter-popup-panel { height:86vh; display:flex; flex-direction:column; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.field-block { margin-top:22rpx; }
.filter-scroll { flex:1; min-height:0; margin-top:8rpx; }
.label { display:block; margin-bottom:12rpx; color:#334155; font-size:24rpx; font-weight:900; }
.picker-field { min-height:76rpx; padding:0 22rpx; border-radius:18rpx; background:#f8fafc; color:#0f172a; font-size:26rpx; display:flex; align-items:center; box-sizing:border-box; }
.filter-month-control { position:relative; padding-right:68rpx; }
.filter-month-picker { display:block; }
.filter-month-field { justify-content:space-between; }
.picker-placeholder { color:#94a3b8; }
.field-clear-btn { position:absolute; top:0; right:0; width:58rpx; height:76rpx; margin:0; padding:0; border:0; border-radius:14rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.selector-button { width:100%; min-height:76rpx; margin:0; padding:10rpx 18rpx 10rpx 22rpx; border:0; border-radius:18rpx; background:#f8fafc; color:#0f172a; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; text-align:left; }
.selector-button[disabled] { color:#94a3b8; opacity:1; }
.selector-button > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.selector-button > view text { color:inherit; font-size:25rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selector-button > view text + text { color:#64748b; font-size:19rpx; }
.selector-panel { height:78vh; display:flex; flex-direction:column; }
.selector-search { flex-shrink:0; margin-top:16rpx; padding:0; }
.selector-scroll { flex:1; min-height:0; margin-top:12rpx; }
.selector-row { width:100%; min-height:84rpx; margin:0; padding:14rpx 8rpx; border:0; border-bottom:2rpx solid #eef2f7; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:space-between; text-align:left; box-sizing:border-box; }
.selector-row > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.selector-row text { font-size:24rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selector-row text + text { color:#64748b; font-size:20rpx; }
.selector-row.clear-row { color:#475569; }
.selector-empty { min-height:180rpx; padding:28rpx; color:#64748b; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14rpx; font-size:23rpx; text-align:center; box-sizing:border-box; }
.selector-empty.error { color:#b91c1c; }
.selector-empty button { width:auto; height:54rpx; margin:0; padding:0 18rpx; border:2rpx solid #fecaca; border-radius:10rpx; background:#fff1f2; color:#b91c1c; font-size:20rpx; }
.filter-actions,.form-actions { margin-top:26rpx; display:flex; align-items:center; }
.filter-footer { flex-shrink:0; margin-top:18rpx; padding-top:18rpx; border-top:2rpx solid #f1f5f9; background:#fff; }
.action-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.action-btn:first-child { margin-left:0; }
.generate-panel { height:86vh; display:flex; flex-direction:column; }
.generate-scroll { flex:1; min-height:0; margin-top:8rpx; }
.generate-actions { flex-shrink:0; margin-top:10rpx; padding-top:10rpx; border-top:2rpx solid #f1f5f9; }
.candidate-sticky-footer { flex-shrink:0; margin-top:10rpx; padding-top:12rpx; border-top:2rpx solid #e2e8f0; background:#fff; }
.candidate-sticky-summary { width:100%; min-height:62rpx; margin:0; padding:8rpx 12rpx; border:0; border-radius:12rpx; background:#eff6ff; color:#1d4ed8; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; text-align:left; }
.candidate-sticky-summary > view { flex:1; min-width:0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.candidate-sticky-summary text { font-size:21rpx; font-weight:900; line-height:1.35; }
.candidate-sticky-summary text:last-child { text-align:right; overflow-wrap:anywhere; }
.candidate-sticky-detail { padding:10rpx 12rpx 0; display:grid; gap:6rpx; }
.candidate-sticky-detail > text { color:#475569; font-size:20rpx; line-height:1.4; }
.candidate-sticky-detail > view { display:grid; grid-template-columns:1fr 1fr; gap:8rpx; }
.candidate-sticky-detail button { height:50rpx; margin:0; padding:0 8rpx; border:2rpx solid #bfdbfe; border-radius:9rpx; background:#fff; color:#2563eb; font-size:19rpx; }
.candidate-action-hint { display:block; margin-top:7rpx; color:#b45309; font-size:19rpx; text-align:right; }
.required-label::before { content:'*'; margin-right:8rpx; color:#ef4444; }
.approval-picker-section { margin-top:26rpx; padding:20rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fbfdff; box-sizing:border-box; }
.approval-picker-head { display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.approval-picker-head > view { min-width:0; }
.approval-picker-head .label { margin-bottom:0; }
.approval-picker-summary { display:block; margin-top:6rpx; color:#64748b; font-size:21rpx; }
.approval-picker-head > button { width:auto; min-width:132rpx; height:56rpx; margin:0; padding:0 14rpx; border:2rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:7rpx; font-size:21rpx; font-weight:900; }
.approval-picker-list { margin-top:18rpx; }
.approval-parallel-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); column-gap:14rpx; }
.approval-picker-item { min-width:0; margin-top:18rpx; }
.approval-parallel-grid .approval-picker-item { margin-top:0; }
.approval-picker-label { display:block; margin-bottom:10rpx; color:#334155; font-size:23rpx; font-weight:900; }
.approval-picker-field { min-height:70rpx; padding:0 16rpx; justify-content:space-between; border:2rpx solid #e2e8f0; background:#fff; font-size:23rpx; }
.approval-picker-field text { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-picker-meta { display:block; margin-top:7rpx; color:#94a3b8; font-size:19rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-picker-arrow { margin:20rpx 0 2rpx; display:flex; align-items:center; }
.approval-picker-arrow view { flex:1; height:2rpx; background:#e2e8f0; }
.approval-picker-arrow text { margin:0 14rpx; color:#94a3b8; font-size:20rpx; white-space:nowrap; }
.approval-picker-state { min-height:92rpx; margin-top:16rpx; padding:16rpx; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.approval-picker-state text { margin-left:10rpx; color:#475569; font-size:22rpx; line-height:1.4; }
.approval-picker-state.error { background:#fef2f2; }
.approval-picker-state.error text { color:#b91c1c; }
.generate-tip { margin-top:20rpx; padding:18rpx 20rpx; border:2rpx solid #fde7c2; border-radius:16rpx; background:#fffbf5; display:flex; align-items:center; box-sizing:border-box; }
.generate-tip-icon { width:44rpx; height:44rpx; border-radius:50%; background:#fff0d6; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.generate-tip-copy { flex:1; min-width:0; margin-left:14rpx; }
.generate-tip-title { display:block; color:#9a5b08; font-size:22rpx; line-height:1.3; font-weight:900; text-align:left; }
.generate-tip-desc { display:block; margin-top:5rpx; color:#b7791f; font-size:20rpx; line-height:1.45; text-align:left; }
.detail-panel { height:86vh; display:flex; flex-direction:column; }
.detail-scroll { flex:1; min-height:0; margin-top:18rpx; }
.detail-summary { padding:20rpx; border-radius:18rpx; background:#eff6ff; border:2rpx solid #bfdbfe; }
.detail-money text:first-child { display:block; color:#2563eb; font-size:42rpx; font-weight:900; line-height:1.25; overflow-wrap:anywhere; }
.detail-money text:last-child { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; }
.detail-summary-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-summary-grid view { margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#fff; }
.detail-summary-grid text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-summary-grid text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.detail-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-item { min-height:84rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.detail-item.wide { grid-column:1 / span 2; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:800; line-height:1.4; word-break:break-all; }
.detail-config-snapshot { margin-top:18rpx; }
.config-snapshot-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.config-snapshot-grid > view { min-width:0; padding:13rpx; border:2rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; box-sizing:border-box; }
.config-snapshot-grid text { display:block; word-break:break-all; }
.config-snapshot-grid text:first-child { color:#64748b; font-size:20rpx; }
.config-snapshot-grid text:last-child { margin-top:6rpx; color:#0f172a; font-size:22rpx; font-weight:800; line-height:1.35; }
.detail-section { margin-top:18rpx; }
.approval-shortcut { width:100%; min-height:82rpx; margin:16rpx 0 0; padding:14rpx 16rpx; border:2rpx solid #bfdbfe; border-radius:14rpx; background:#f8fbff; color:#0f172a; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; text-align:left; }
.approval-shortcut > view:first-child { flex:1; min-width:0; display:grid; gap:5rpx; }
.approval-shortcut > view:first-child text:first-child { font-size:23rpx; font-weight:900; }
.approval-shortcut > view:first-child text:last-child { color:#64748b; font-size:20rpx; }
.approval-shortcut > view:last-child { display:flex; align-items:center; gap:8rpx; }
.approval-shortcut > view:last-child > text { padding:5rpx 9rpx; border-radius:8rpx; background:#fee2e2; color:#b91c1c; font-size:18rpx; font-weight:900; }
.approval-flow-panel { height:82vh; display:flex; flex-direction:column; }
.approval-flow-overview { margin-top:16rpx; padding:14rpx; border:2rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.approval-flow-overview > view:last-child { grid-column:1 / -1; }
.approval-flow-overview text { display:block; color:#64748b; font-size:19rpx; }
.approval-flow-overview text:last-child { margin-top:4rpx; color:#0f172a; font-size:21rpx; font-weight:900; overflow-wrap:anywhere; }
.approval-flow-scroll { flex:1; min-height:0; margin-top:14rpx; }
.exception-summary { padding:16rpx; border:2rpx solid #fed7aa; border-radius:14rpx; background:#fff7ed; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.exception-summary > view { flex:1; min-width:0; display:grid; gap:5rpx; }
.exception-summary > view text:first-child { color:#9a3412; font-size:23rpx; font-weight:900; }
.exception-summary > view text:last-child { color:#b45309; font-size:19rpx; line-height:1.4; }
.exception-summary > button,.exception-expand-btn { width:auto; min-height:50rpx; margin:0; padding:0 10rpx; border:0; background:transparent; color:#b45309; display:flex; align-items:center; gap:5rpx; font-size:20rpx; font-weight:900; }
.exception-list { margin-top:10rpx; display:grid; gap:10rpx; }
.exception-row-head { display:flex; align-items:flex-start; justify-content:space-between; gap:10rpx; }
.exception-row-head > view { flex:1; min-width:0; display:grid; gap:3rpx; }
.exception-row-head > view text:first-child { color:#991b1b; font-size:21rpx; font-weight:900; }
.exception-row-head > text { padding:4rpx 8rpx; border-radius:7rpx; background:#fee2e2; color:#991b1b; font-size:18rpx; font-weight:900; }
.exception-row-facts { display:flex; flex-wrap:wrap; gap:6rpx; }
.exception-row-facts text { padding:5rpx 8rpx; border-radius:7rpx; background:#fff; }
.exception-expand-btn { margin-left:auto; }
.exception-empty { padding:14rpx; border-radius:8rpx; background:#fff; color:#64748b; font-size:20rpx; text-align:center; }
.exception-reference-list { margin-top:10rpx; display:grid; gap:8rpx; }
.exception-reference-row { padding:10rpx; border:2rpx solid #fed7aa; border-radius:10rpx; background:#fffaf2; display:grid; grid-template-columns:minmax(0,1fr) auto; gap:8rpx; }
.exception-reference-row > view:first-child { display:grid; gap:4rpx; }
.exception-reference-row > view:first-child text:first-child { color:#9a3412; font-size:19rpx; font-weight:900; }
.exception-reference-row > view:first-child text:last-child { color:#64748b; font-size:18rpx; }
.exception-reference-row > button { width:auto; height:48rpx; margin:0; padding:0 11rpx; border:2rpx solid #fed7aa; border-radius:8rpx; background:#fff; color:#b45309; font-size:18rpx; }
.exception-reference-detail { grid-column:1 / -1; padding-top:8rpx; border-top:2rpx solid #ffedd5; display:grid; gap:8rpx; }
.exception-reference-detail > view { padding:8rpx; border-radius:8rpx; background:#fff; display:grid; gap:3rpx; }
.exception-reference-detail text { color:#64748b; font-size:18rpx; line-height:1.4; }
.outsource-summary-card { margin-top:18rpx; padding:18rpx; border-radius:18rpx; background:#f5f3ff; border:2rpx solid #ddd6fe; box-sizing:border-box; }
.outsource-summary-grid { margin-top:12rpx; }
.warehouse-reconcile-detail { margin-top:18rpx; }.warehouse-detail-head { padding:18rpx; border:2rpx solid #bfdbfe; border-radius:16rpx; background:#eff6ff; }.warehouse-detail-head > view:first-child text { display:block; }.warehouse-detail-head > view:first-child text:first-child { color:#0f172a; font-size:27rpx; font-weight:900; }.warehouse-detail-head > view:first-child text:last-child { margin-top:6rpx; color:#64748b; font-size:20rpx; }.warehouse-detail-stats { margin-top:14rpx; display:grid; grid-template-columns:repeat(3,1fr); }.warehouse-detail-stats view { padding:10rpx; border-left:2rpx solid #dbeafe; text-align:center; }.warehouse-detail-stats view:first-child { border-left:0; }.warehouse-detail-stats text { display:block; color:#64748b; font-size:19rpx; }.warehouse-detail-stats text:last-child { margin-top:4rpx; color:#0f172a; font-size:27rpx; font-weight:900; }.warehouse-detail-stats .pending text:last-child { color:#dc2626; }.warehouse-detail-row { margin-top:12rpx; padding:17rpx; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#fff; }.warehouse-detail-row.returned { border-color:#fecaca; background:#fff7f7; }.warehouse-review-state { padding:7rpx 12rpx; border-radius:999rpx; background:#fef3c7; color:#92400e; font-size:19rpx; font-weight:900; }
.detail-section-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:12rpx; }
.detail-section-head text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.detail-section-head text:last-child { color:#64748b; font-size:23rpx; }
.loading-text,.mini-empty { padding:28rpx; border-radius:14rpx; background:#f8fafc; color:#64748b; font-size:24rpx; text-align:center; }
.detail-row-card { margin-bottom:12rpx; padding:18rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.detail-row-head { display:flex; align-items:flex-start; justify-content:space-between; }
.detail-row-title { display:block; color:#0f172a; font-size:26rpx; font-weight:900; line-height:1.35; }
.detail-row-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.detail-row-money { margin-left:14rpx; color:#2563eb; font-size:25rpx; font-weight:900; white-space:nowrap; }
.detail-row-info { margin-top:12rpx; display:flex; align-items:center; justify-content:flex-start; flex-wrap:wrap; gap:8rpx 16rpx; }
.detail-row-info text { color:#64748b; font-size:22rpx; }
.detail-row-extra { margin-top:12rpx; display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-row-extra text { margin:0 8rpx 8rpx 0; padding:10rpx; border-radius:10rpx; background:#f8fafc; color:#475569; font-size:21rpx; line-height:1.35; word-break:break-all; }
.detail-row-extra .quality-exception-text { grid-column:1 / span 2; color:#b91c1c; background:#fff1f2; }
.detail-row-chain { display:block; margin-top:12rpx; padding:12rpx; border-radius:12rpx; background:#f8fafc; color:#475569; font-size:22rpx; line-height:1.4; }
.launch-overview { margin-top:18rpx; padding:18rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; }
.launch-overview-head { display:flex; align-items:center; justify-content:space-between; }
.launch-overview-head > view text { display:block; }.launch-overview-head > view text:first-child { color:#0f172a; font-size:27rpx; font-weight:900; }.launch-overview-head > view text:last-child { margin-top:5rpx; color:#64748b; font-size:20rpx; }
.launch-overview-head button { width:auto; height:54rpx; margin:0; padding:0 18rpx; border:2rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; color:#2563eb; font-size:21rpx; }
.launch-overview-list,.candidate-list { margin-top:14rpx; display:grid; gap:12rpx; }
.candidate-load-more { width:100%; margin-top:4rpx; }
.launch-overview-card { padding:16rpx; border:2rpx solid #e2e8f0; border-radius:14rpx; background:#fbfdff; display:grid; grid-template-columns:minmax(0,1fr) auto; gap:10rpx 16rpx; }
.launch-overview-card > view text { display:block; }.launch-overview-card > view:first-child text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }.launch-overview-card > view text:last-child { margin-top:5rpx; color:#64748b; font-size:20rpx; }.launch-overview-card > view:nth-child(2) { text-align:right; }.launch-overview-card > view:nth-child(2) text:last-child { color:#0f172a; font-weight:900; }.launch-overview-card > text { grid-column:1 / span 2; color:#2563eb; font-size:21rpx; font-weight:900; text-align:right; }
.candidate-query-btn { width:100%; height:68rpx; margin:22rpx 0 0; border:0; border-radius:14rpx; background:#2563eb; color:#fff; font-size:24rpx; font-weight:900; }
.candidate-rule { margin-top:14rpx; padding:14rpx; border-radius:12rpx; background:#eff6ff; display:grid; gap:5rpx; }.candidate-rule text:first-child { color:#1d4ed8; font-size:22rpx; font-weight:900; }.candidate-rule text:last-child { color:#475569; font-size:20rpx; line-height:1.45; }
.candidate-selection-summary { margin-top:14rpx; padding:14rpx; border:2rpx solid #dbe5f1; border-radius:12rpx; display:grid; grid-template-columns:1fr auto; gap:6rpx; }.candidate-selection-summary > text { color:#334155; font-size:21rpx; }.candidate-selection-summary > text:nth-child(2) { text-align:right; font-weight:900; }.candidate-selection-summary button { grid-column:1 / span 2; width:100%; height:52rpx; margin:4rpx 0 0; border:2rpx solid #93c5fd; border-radius:10rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; }
.candidate-card { padding:16rpx; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#fff; display:grid; gap:8rpx; }.candidate-card.selected { border-color:#2563eb; background:#eff6ff; }.candidate-card.adjusted { border-color:#ef4444; background:#fff1f2; }.candidate-card.blocked { border-color:#fecaca; background:#fff7f7; opacity:.82; }
.candidate-card-head { display:flex; align-items:flex-start; gap:10rpx; }.candidate-card-head > text:first-child { color:#2563eb; font-size:25rpx; font-weight:900; }.candidate-card-head > view { flex:1; min-width:0; }.candidate-card-head > view text { display:block; }.candidate-card-head > view text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }.candidate-card-head > view text:last-child { margin-top:4rpx; color:#64748b; font-size:19rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }.candidate-card-head>.candidate-head-amount { flex:0 1 46%; display:grid; justify-items:end; gap:3rpx; text-align:right; }.candidate-card-head>.candidate-head-amount text:first-child { color:#64748b; font-size:17rpx; }.candidate-card-head>.candidate-head-amount text:last-child { color:#0f172a; font-size:21rpx; font-weight:900; line-height:1.35; overflow:visible; white-space:normal; overflow-wrap:anywhere; }
.candidate-card > text { color:#64748b; font-size:20rpx; }.candidate-card .candidate-block-reason { color:#b91c1c; font-weight:800; }.chain-link-btn { width:auto; height:48rpx; margin:0 0 0 auto; padding:0 14rpx; border:2rpx solid #bfdbfe; border-radius:9rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; }
.candidate-status-row { display:flex; flex-wrap:wrap; gap:7rpx; }
.candidate-status { padding:5rpx 9rpx; border:1rpx solid #cbd5e1; border-radius:7rpx; background:#f8fafc; color:#475569; font-size:18rpx; font-weight:900; }
.candidate-status.primary { border-color:#bfdbfe; background:#eff6ff; color:#1d4ed8; }.candidate-status.success { border-color:#bbf7d0; background:#f0fdf4; color:#15803d; }.candidate-status.warning { border-color:#fde68a; background:#fffbeb; color:#a16207; }.candidate-status.danger { border-color:#fecaca; background:#fff1f2; color:#b91c1c; }
.candidate-money-row { padding:10rpx; border-radius:9rpx; background:#f8fafc; display:grid; grid-template-columns:1fr 1fr; gap:8rpx; }
.candidate-money-row text { color:#334155; font-size:20rpx; font-weight:800; line-height:1.4; overflow-wrap:anywhere; }.candidate-money-row text:last-child { text-align:right; }
.candidate-card-actions { display:flex; justify-content:flex-end; gap:8rpx; }.candidate-card-actions button { width:auto; height:48rpx; margin:0; padding:0 14rpx; border:2rpx solid #bfdbfe; border-radius:9rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; }
.candidate-breakdown { padding:10rpx; border:2rpx solid #bfdbfe; border-radius:10rpx; background:#f8fbff; display:grid; gap:7rpx; }.candidate-breakdown > view { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }.candidate-breakdown text { color:#64748b; font-size:19rpx; }.candidate-breakdown text:last-child { color:#0f172a; font-weight:900; text-align:right; overflow-wrap:anywhere; }
.candidate-gate-alert { margin-top:14rpx; padding:14rpx; border:2rpx solid #fde68a; border-radius:12rpx; background:#fffbeb; color:#92400e; font-size:20rpx; line-height:1.45; }
.preview-policy-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }.preview-policy-grid > view { padding:13rpx; border:2rpx solid #e2e8f0; border-radius:12rpx; background:#fff; }.preview-policy-grid text { display:block; }.preview-policy-grid text:first-child { color:#64748b; font-size:19rpx; }.preview-policy-grid text:last-child { margin-top:5rpx; color:#0f172a; font-size:21rpx; font-weight:900; line-height:1.35; }
.preview-policy-grid > .wide { grid-column:1 / -1; }
.preview-template-card { margin-top:16rpx; padding:18rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#fff; }
.supplier-preview-card { border-color:#bfdbfe; background:#f8fbff; }.outsource-preview-card { border-color:#ddd6fe; background:#faf9ff; }.default-preview-card>text { display:block; color:#64748b; font-size:20rpx; line-height:1.5; }
.formal-footer-grid { margin-top:14rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8rpx; }.formal-footer-grid>view { padding:12rpx; border:2rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; }.formal-footer-grid text { display:block; }.formal-footer-grid text:first-child { color:#64748b; font-size:18rpx; }.formal-footer-grid text:last-child { margin-top:4rpx; color:#0f172a; font-size:21rpx; font-weight:900; }
.signature-grid { margin-top:14rpx; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); border:2rpx solid #cbd5e1; border-radius:12rpx; overflow:hidden; }.signature-grid>view { min-height:76rpx; padding:10rpx 6rpx; border-right:1rpx solid #cbd5e1; border-bottom:1rpx solid #cbd5e1; background:#fff; text-align:center; box-sizing:border-box; }.signature-grid>view:nth-child(3n) { border-right:0; }.signature-grid>view:nth-last-child(-n+3) { border-bottom:0; }.signature-grid text { display:block; color:#475569; font-size:18rpx; }.signature-grid text:last-child { margin-top:5rpx; color:#0f172a; font-size:20rpx; font-weight:900; }
.detail-row-evidence,.detail-row-review-summary { display:block; margin-top:10rpx; padding:10rpx 12rpx; border-radius:10rpx; background:#fff7ed; color:#9a3412; font-size:19rpx; line-height:1.45; }.detail-row-review-summary { background:#f5f3ff; color:#6d28d9; }
.continuation-alert,.workflow-warning { display:block; margin-top:14rpx; padding:13rpx; border:2rpx solid #fcd34d; border-radius:12rpx; background:#fffbeb; color:#92400e; font-size:21rpx; line-height:1.45; }.continuation-alert text { display:block; }.continuation-alert text + text { margin-top:4rpx; }
.statement-dispute-alert { margin-top:14rpx; padding:16rpx; border:2rpx solid #ef4444; border-radius:14rpx; background:#fff1f2; color:#991b1b; font-size:20rpx; line-height:1.45; }.statement-dispute-head { display:flex; justify-content:space-between; gap:12rpx; font-weight:900; }.statement-dispute-amounts { margin:10rpx 0; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8rpx; }.statement-dispute-amounts text { padding:8rpx; border-radius:8rpx; background:#fff; font-weight:900; text-align:center; }
.line-dispute-comparison { margin-top:10rpx; padding:12rpx; border:2rpx solid #ef4444; border-radius:10rpx; background:#fff; }.line-dispute-comparison > view:first-child { display:flex; justify-content:space-between; gap:10rpx; color:#b91c1c; font-size:19rpx; font-weight:900; }.line-dispute-comparison > view:last-child { margin-top:9rpx; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6rpx; }.line-dispute-comparison > view:last-child text { color:#991b1b; font-size:18rpx; text-align:center; }
.detail-row-card.adjusted { border-color:#ef4444; background:#fff1f2; }.detail-row-amounts { display:grid; justify-items:end; gap:3rpx; }.original-amount { color:#94a3b8; font-size:19rpx; text-decoration:line-through; }.tax-policy-message { display:block; margin-top:8rpx; color:#b91c1c; font-size:20rpx; line-height:1.4; }
.detail-row-actions { margin-top:12rpx; display:flex; gap:10rpx; justify-content:flex-end; }.detail-row-actions button { width:auto; height:52rpx; margin:0; padding:0 14rpx; border:2rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; }.detail-row-actions .danger-outline-btn { border-color:#fecaca; background:#fff1f2; color:#dc2626; }
.approval-phase { margin-bottom:12rpx; padding:12rpx; border:2rpx solid #e2e8f0; border-radius:14rpx; background:#f8fafc; }.approval-phase-head { margin-bottom:9rpx; display:flex; justify-content:space-between; gap:10rpx; }.approval-phase-head text:first-child { color:#334155; font-size:21rpx; font-weight:900; }.approval-phase-head text:last-child { color:#64748b; font-size:18rpx; }
.timeline-node,.chain-node { margin-bottom:10rpx; padding:14rpx; border:2rpx solid #dbe5f1; border-radius:12rpx; background:#fff; display:flex; gap:12rpx; }.timeline-node > text,.chain-node > text { width:38rpx; height:38rpx; border-radius:50%; background:#dbeafe; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:19rpx; font-weight:900; }.timeline-node > view,.chain-node > view { flex:1; min-width:0; display:grid; gap:4rpx; }.timeline-node > view text:first-child,.chain-node > view text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }.timeline-node > view text:not(:first-child),.chain-node > view text:not(:first-child) { color:#64748b; font-size:19rpx; line-height:1.35; }
.workflow-action-section { padding:16rpx; border:2rpx solid #bfdbfe; border-radius:14rpx; background:#f8fbff; }.workflow-action-section > button { width:100%; height:58rpx; margin:10rpx 0; border-radius:10rpx; font-size:21rpx; }.workflow-actions { margin-top:12rpx; display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }.workflow-actions button { height:62rpx; margin:0; border-radius:12rpx; font-size:22rpx; font-weight:900; }
.danger-outline-btn { border:2rpx solid #ef4444; background:#fff; color:#dc2626; }.danger-btn { border:0; background:#dc2626; color:#fff; }.chain-panel,.dispute-panel { height:82vh; display:flex; flex-direction:column; }
.dispute-amount-comparison { margin-top:10rpx; padding:12rpx; border:2rpx solid #fecaca; border-radius:10rpx; background:#fff1f2; display:flex; justify-content:space-between; gap:10rpx; }.dispute-amount-comparison text { color:#b91c1c; font-size:20rpx; font-weight:900; }
.candidate-card-head>.dispute-row-amounts { flex:0 0 auto; display:grid; justify-items:end; gap:3rpx; }.candidate-card-head>.dispute-row-amounts text { margin:0; color:#b91c1c; font-size:19rpx; font-weight:900; white-space:nowrap; }.candidate-card-head>.dispute-row-amounts text:first-child:not(:last-child) { color:#94a3b8; font-size:17rpx; font-weight:700; text-decoration:line-through; }
.dispute-evidence .dispute-exception-evidence { grid-column:1 / span 2; }
.dispute-selected-total { margin-top:14rpx; padding:14rpx; border:2rpx solid #fecaca; border-radius:10rpx; background:#fff1f2; display:flex; justify-content:space-between; gap:12rpx; }.dispute-selected-total text { color:#991b1b; font-size:21rpx; font-weight:900; }.dispute-selected-total text:last-child { white-space:nowrap; }
.dispute-attachments { display:grid; gap:8rpx; }.dispute-attachments view { padding:10rpx 12rpx; border:2rpx solid #e2e8f0; border-radius:10rpx; background:#fff; display:flex; align-items:center; gap:10rpx; }.dispute-attachments text { flex:1; min-width:0; color:#475569; font-size:20rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }.dispute-attachments button { width:auto; height:44rpx; margin:0; padding:0 10rpx; border:0; background:transparent; color:#dc2626; font-size:18rpx; }.attachment-upload-btn { width:100%; height:58rpx; margin:10rpx 0 0; border:2rpx dashed #93c5fd; border-radius:10rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; font-weight:900; }
@media screen and (max-width: 767px) {
  .statement-table-scroll { display:none; }
  .statement-cards { display:block; }
}
@media screen and (min-width: 768px) {
  .statement-cards { display:none; }
}
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
