<template>
  <view class="page">
    <scroll-view scroll-y class="page-scroll" :show-scrollbar="false">
      <view class="page-content">
      <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">预排产工作台</text>
              <text class="page-subtitle">可读取上传清单预排工单和正式工单；无论是否完成委外审批或转正式，都可生成只读预案，不修改正式计划。</text>
              <view class="hero-tags">
                <text class="hero-tag blue">预案层</text>
                <text class="hero-tag green">倒排 / 正排</text>
                <text class="hero-tag gold">委外建议仅预览</text>
              </view>
            </view>
          </view>

          <view class="selector-card">
            <view class="selector-head">
              <view>
                <text class="section-title">工单识别</text>
                <text class="section-tip">{{ currentScopeText }}</text>
              </view>
            </view>

            <view class="field-block">
              <text class="label">订单</text>
              <button :class="orderPickerLabels.length ? 'picker-field selector-button' : 'picker-field selector-button disabled'" @click="openOrderPopup">
                <text>{{ selectedOrderLabel || orderEmptyText }}</text>
                <uni-icons type="down" size="15" color="#94a3b8" />
              </button>
            </view>

            <view class="field-block">
              <text class="label">零件范围</text>
              <button :class="canPickPart && !partsLoading ? 'picker-field selector-button' : 'picker-field selector-button disabled'" @click="openPartPopup">
                <text>{{ selectedPartLabel || partEmptyText }}</text>
                <uni-icons type="down" size="15" color="#94a3b8" />
              </button>
            </view>

            <view class="field-block inline-field">
              <text class="label">物料状态</text>
              <uni-data-checkbox v-model="materialStatus" mode="button" :localdata="materialStatusOptions" selected-color="#2563eb" />
            </view>

            <view class="field-block">
              <text class="label">预计到料时间</text>
              <button :class="materialEta ? 'picker-field selector-button date-field' : 'picker-field selector-button date-field placeholder'" @click="openDateTimePopup('materialEta')">
                <text>{{ dateTimeDisplay(materialEta, '预计到料时间') }}</text>
                <uni-icons type="calendar" size="15" color="#94a3b8" />
              </button>
            </view>

            <view class="field-block">
              <text class="label">实际到料时间</text>
              <button :class="materialArrivalAt ? 'picker-field selector-button date-field' : 'picker-field selector-button date-field placeholder'" @click="openDateTimePopup('materialArrivalAt')">
                <text>{{ dateTimeDisplay(materialArrivalAt, '实际到料时间') }}</text>
                <uni-icons type="calendar" size="15" color="#94a3b8" />
              </button>
            </view>

            <view v-if="selectedOrder === ALL_ORDER_VALUE" class="identity-grid">
              <view class="identity-item">
                <text>订单</text>
                <text>{{ preplanOrderSummary.filtered }} 个</text>
              </view>
              <view class="identity-item">
                <text>模具</text>
                <text>{{ selectedMold || '全部模具' }}</text>
              </view>
              <view class="identity-item">
                <text>项目</text>
                <text>当前范围</text>
              </view>
              <view class="identity-item">
                <text>预排范围</text>
                <text>批量工单</text>
              </view>
            </view>

            <view v-else-if="selectedOrderRecord" class="identity-grid">
              <view class="identity-item">
                <text>订单</text>
                <text>{{ displayText(selectedOrderRecord.name) }}</text>
              </view>
              <view class="identity-item">
                <text>模具</text>
                <text>{{ displayText(selectedOrderRecord.mold_code) }}</text>
              </view>
              <view class="identity-item">
                <text>项目</text>
                <text>{{ displayText(selectedOrderRecord.project_code) }}</text>
              </view>
              <view class="identity-item">
                <text>交期</text>
                <text>{{ dateText(selectedOrderRecord.due || selectedOrderRecord.due_date) }}</text>
              </view>
              <view class="identity-item">
                <text>订单状态</text>
                <text>{{ orderStatusText(selectedOrderRecord) }}</text>
              </view>
              <view class="identity-item">
                <text>预排范围</text>
                <text>{{ selectedPart ? '零件级' : '整单级' }}</text>
              </view>
            </view>

          </view>

          <view class="mode-card">
            <view class="selector-head">
              <view>
                <text class="section-title">模式切换</text>
                <text class="section-tip">选择预排产计算方向</text>
              </view>
            </view>

            <view class="field-block">
              <text class="label">排产模式</text>
              <view class="mode-row compact">
                <button
                  v-for="item in scheduleModeOptions"
                  :key="item.value"
                  :class="scheduleMode === item.value ? 'mode-chip active' : 'mode-chip'"
                  @click="setScheduleMode(item.value)"
                >
                  {{ item.text }}
                </button>
              </view>
            </view>

            <view :class="modeNoticeClass">
              <uni-icons type="info" size="20" :color="modeNoticeIconColor" />
              <text class="notice-title">{{ modeNoticeTitle }}</text>
              <text class="notice-desc">{{ scheduleModeDescription }}</text>
            </view>

            <view v-if="recommendationText" :class="recommendationNoticeClass">
              <uni-icons :type="recommendationMatchesMode ? 'checkmarkempty' : 'info'" size="20" :color="recommendationNoticeIconColor" />
              <text class="notice-title">{{ recommendationModeText }}</text>
              <text class="notice-desc">{{ recommendationText }}</text>
            </view>

            <view class="action-row">
              <button class="primary-btn action-btn" :disabled="previewLoading || !selectedOrder" @click="generatePreview">
                {{ previewLoading ? batchProgressText : generateButtonText }}
              </button>
              <button class="soft-btn action-btn app-refresh-button" :disabled="recommendLoading || !canRecommend" @click="fetchRecommendation">
                <uni-icons type="refreshempty" size="15" color="#2563eb" />
                <text>{{ recommendLoading ? '建议中...' : '刷新模式建议' }}</text>
              </button>
            </view>
            <view class="action-row">
              <button class="soft-btn action-btn" :disabled="recalcLoading || !currentSessionId" @click="recalcPreview">
                {{ recalcLoading ? '试排中...' : '重新试排' }}
              </button>
              <button class="ghost-btn action-btn" :disabled="discardLoading || !currentSessionId" @click="discardPreview">
                {{ discardLoading ? '废弃中...' : '废弃草案' }}
              </button>
            </view>
            <view class="action-row">
              <button class="ghost-btn action-btn" :disabled="!currentSessionId" @click="openGanttWithSession">
                甘特图查看预排结果
              </button>
            </view>
          </view>

          <view class="rules-card">
            <view class="selector-head">
              <view>
                <text class="section-title">规则参数</text>
                <text class="section-tip">对齐电脑端预排产工作台参数，生成只读预案，不修改正式计划</text>
              </view>
            </view>

            <view class="field-block">
              <text class="label">预排粒度</text>
              <view class="mode-row compact">
                <button
                  v-for="item in preplanGranularityOptions"
                  :key="item.value"
                  :class="preplanGranularity === item.value ? 'mode-chip active' : 'mode-chip'"
                  @click="preplanGranularity = item.value"
                >
                  {{ item.text }}
                </button>
              </view>
              <text v-if="preplanGranularity === 'operation'" class="field-tip">按工序汇总预案；正式排产仍会读取面别明细。</text>
            </view>

            <view class="field-block">
              <text class="label">重算起点</text>
              <button :class="scheduleStart ? 'picker-field selector-button date-field' : 'picker-field selector-button date-field placeholder'" @click="openDateTimePopup('scheduleStart')">
                <text>{{ dateTimeDisplay(scheduleStart, '选择重算起点') }}</text>
                <uni-icons type="calendar" size="15" color="#94a3b8" />
              </button>
            </view>

            <view class="field-block">
              <text class="label">设备启用比例</text>
              <uni-number-box v-model="activeEquipmentRatio" :min="0.1" :max="1" :step="0.05" />
            </view>

            <view class="switch-list">
              <view class="switch-line">
                <text>输出委外建议</text>
                <switch :checked="enableOutsourceSuggestion" color="#2563eb" @change="enableOutsourceSuggestion = $event.detail.value" />
              </view>
              <view class="switch-line">
                <text>锁定已开工工序</text>
                <switch :checked="respectLockedOperations" color="#2563eb" @change="respectLockedOperations = $event.detail.value" />
              </view>
              <view class="switch-line">
                <text>遵守当前边界</text>
                <switch :checked="respectNowBoundary" color="#2563eb" @change="respectNowBoundary = $event.detail.value" />
              </view>
            </view>
          </view>

          <view v-if="previewTask" class="progress-card">
            <view class="progress-head">
              <view>
                <text class="section-title small">预案生成进度</text>
                <text class="section-tip">{{ previewTaskStageText }}</text>
              </view>
              <text :class="previewTaskStatusClass">{{ previewTaskStatusText }}</text>
            </view>
            <view class="progress-track">
              <view class="progress-fill" :style="{ width: `${previewTaskPercent}%` }" />
            </view>
            <view class="progress-meta">
              <text>{{ previewTaskPercent }}%</text>
              <text>工单 {{ previewTaskProcessedCount }}/{{ previewTaskTotalCount }}</text>
            </view>
            <text v-if="previewTaskCurrentOrder" class="progress-current">当前工单：{{ previewTaskCurrentOrder }}</text>
            <text v-if="previewTaskPollingError" class="progress-error">{{ previewTaskPollingError }}</text>
          </view>

          <view v-if="previewReady" class="result-card">
            <view class="result-head">
              <view>
                <text class="section-title">预排摘要</text>
                <text class="section-tip">{{ previewSummary || riskSummary.core_message || '预排方案已生成' }}</text>
              </view>
              <view :class="riskBadgeClass(riskSummary.risk_level)">
                <text>{{ riskLevelText(riskSummary.risk_level) }}</text>
              </view>
            </view>

            <view class="summary-alert-card">
              <uni-icons type="info" size="16" :color="summaryAlertIconColor" />
              <text>{{ previewSummary || riskSummary.core_message || '预排完成' }}</text>
            </view>

            <view v-if="solverFallback" class="summary-alert-card warning">
              <uni-icons type="info" size="16" color="#faad14" />
              <view>
                <text class="summary-alert-title">增强求解器已降级</text>
                <text class="summary-alert-desc">{{ solverFallbackReason }}</text>
              </view>
            </view>

            <view v-if="granularityWarnings.length" class="summary-alert-card warning">
              <uni-icons type="info" size="16" color="#faad14" />
              <view>
                <text class="summary-alert-title">预排粒度转换存在数据提示</text>
                <text class="summary-alert-desc">{{ granularityWarnings.join('；') }}</text>
              </view>
            </view>

            <view v-if="workerWarningSummary.warning_count" class="warning-card">
              <text>人员/设备空闲预警 {{ workerWarningSummary.warning_count }} 条</text>
              <text>单机空闲超限 {{ workerWarningSummary.resource_idle_violations.length }} 条；多人多设备同时空闲 {{ workerWarningSummary.worker_conflicts.length }} 条</text>
            </view>

            <view class="info-grid">
              <view class="info-item">
                <text class="info-label">会话</text>
                <text class="info-value">{{ displayText(currentSession.session_code || currentSessionId || batchSessionText) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">模式</text>
                <text class="info-value">{{ sessionModeText }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">预排粒度</text>
                <text class="info-value">{{ granularityText(currentSession.preplan_granularity || preplanGranularity) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">实际求解</text>
                <text class="info-value">{{ solverModeText }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">风险等级</text>
                <text class="info-value">{{ riskLevelText(riskSummary.risk_level) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">最晚到料时间</text>
                <text class="info-value">{{ dateText(backwardLatestMaterialTime) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">{{ currentSession.schedule_mode === 'backward' ? '最晚开工时间' : '最早开工时间' }}</text>
                <text class="info-value">{{ dateText(summaryStartTime) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">预计完工时间</text>
                <text class="info-value">{{ dateText(riskSummary.estimated_completion_time) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">延期工序</text>
                <text class="info-value">{{ riskSummary.delayed_count ?? 0 }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">锁定工序</text>
                <text class="info-value">{{ riskSummary.locked_count ?? 0 }}</text>
              </view>
            </view>

            <view class="summary-mini-grid">
              <view class="summary-mini-card primary">
                <text class="summary-mini-title">{{ currentSession.schedule_mode === 'backward' ? '倒排结果' : '正排结果' }}</text>
                <text class="summary-mini-value">{{ dateText(summaryModeTime) }}</text>
                <text class="summary-mini-hint">{{ currentSession.schedule_mode === 'backward' ? '最晚到料时间' : '预计完工时间' }}</text>
                <text class="summary-mini-meta">{{ currentSession.schedule_mode === 'backward' ? `最晚开工：${dateText(summaryStartTime)}` : `最大延期：${formatDelay(riskSummary.max_delay_hours)}` }}</text>
                <text class="summary-mini-meta">{{ currentSession.schedule_mode === 'backward' ? `建议动作：${displayText(riskSummary.recommended_action)}` : `交付风险：${riskLevelText(riskSummary.delivery_risk)}` }}</text>
              </view>
              <view class="summary-mini-card secondary">
                <text class="summary-mini-title">系统建议</text>
                <text class="summary-mini-value">{{ currentSessionRecommendationLabel }}</text>
                <text class="summary-mini-hint">{{ riskSummary.recommendation?.reason || recommendation?.reason || '暂无建议' }}</text>
                <text class="summary-mini-meta">当前表单建议：{{ recommendationModeLabel }}</text>
                <text class="summary-mini-meta">推荐动作：{{ displayText(riskSummary.recommended_action) }}</text>
              </view>
              <view class="summary-mini-card tertiary">
                <text class="summary-mini-title">候选资源覆盖</text>
                <view v-if="topCandidateCoverageEntries.length" class="coverage-list">
                  <view v-for="item in topCandidateCoverageEntries" :key="item.key" class="coverage-row">
                    <text>{{ item.label }}</text>
                    <text>{{ item.value }}</text>
                  </view>
                </view>
                <view v-else class="coverage-empty">
                  <text>仅展示候选资源，不做设备分配</text>
                </view>
              </view>
            </view>
          </view>

          <view class="result-section-list">
            <view v-for="section in detailSections" :key="section.value" class="result-section-card">
              <view class="result-section-head">
                <view>
                  <text class="result-section-title">{{ section.title }}</text>
                  <text class="result-section-desc">{{ section.desc }}</text>
                </view>
                <view class="result-section-actions">
                  <text class="result-section-count">{{ section.rows.length }}</text>
                  <picker
                    v-if="section.value === 'history'"
                    mode="selector"
                    :range="historyStatusLabels"
                    :value="historyStatusIndex"
                    @change="handleHistoryStatusChange"
                  >
                    <view class="history-status-picker">
                      <text>{{ historyStatusLabel }}</text>
                      <uni-icons type="down" size="13" color="#94a3b8" />
                    </view>
                  </picker>
                <button v-if="section.value === 'history'" class="result-refresh-btn app-refresh-button" :disabled="loading" @click.stop="refreshSection(section.value)">
                  <uni-icons type="refreshempty" size="15" color="#334155" />
                  <text>刷新</text>
                </button>
                </view>
              </view>
              <view v-if="!section.rows.length" class="section-empty">
                <view class="empty-list-icon">
                  <view class="empty-list-line long"></view>
                  <view class="empty-list-line"></view>
                  <view class="empty-list-line short"></view>
                </view>
                <text>{{ section.empty }}</text>
              </view>
              <view v-else class="section-row-list">
                <view v-for="(item, index) in section.rows" :key="rowKey(item, index, section.value)" class="row-card compact" @click="openRowDetail(item, section.value)">
                  <view class="row-head">
                    <view :class="rowBadgeClass(item, section.value)">
                      <text>{{ rowBadgeText(item, section.value) }}</text>
                    </view>
                    <view class="row-main">
                      <text class="row-title">{{ rowTitle(item, section.value) }}</text>
                      <text class="row-subtitle">{{ rowSubtitle(item, section.value) }}</text>
                    </view>
                    <uni-icons type="right" size="16" color="#cbd5e1" />
                  </view>
                  <view v-if="rowPreviewItems(item, section.value).length" class="row-detail-preview">
                    <view
                      v-for="field in rowPreviewItems(item, section.value)"
                      :key="field.label"
                      :class="field.wide ? 'row-detail-field wide' : 'row-detail-field'"
                    >
                      <text>{{ field.label }}</text>
                      <text>{{ displayText(field.value) }}</text>
                    </view>
                  </view>
                  <view v-if="section.value === 'history'" class="history-row-actions">
                    <button class="ghost-btn history-row-btn" @click.stop="openRowDetail(item, section.value)">查看</button>
                  </view>
                </view>
              </view>
            </view>
          </view>
      </view>

      <view class="page-bottom-space"></view>
      </view>
    </scroll-view>

    <uni-popup ref="orderPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel selector-popup">
        <view class="popup-head">
          <view>
            <text class="popup-title">选择订单</text>
            <text class="popup-subtitle">{{ preplanOrderSummary.filtered }} 个可预排工单</text>
          </view>
          <button class="popup-close" @click="closeOrderPopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="selector-search">
          <uni-icons type="search" size="16" color="#94a3b8" />
          <input v-model="orderSearch" confirm-type="search" placeholder="搜索订单、模具或来源" />
        </view>
        <scroll-view scroll-y class="selector-scroll">
          <view v-if="ordersLoading" class="selector-empty">订单加载中...</view>
          <view v-else-if="!filteredOrderPickerRows.length" class="selector-empty">暂无可预排工单</view>
          <block v-else>
            <button
              v-for="item in filteredOrderPickerRows"
              :key="item.value"
              :class="selectedOrder === item.value ? 'selector-option active' : 'selector-option'"
              @click="selectOrder(item)"
            >
              <text>{{ item.label }}</text>
              <uni-icons v-if="selectedOrder === item.value" type="checkmarkempty" size="18" color="#1677ff" />
            </button>
          </block>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="partPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel selector-popup">
        <view class="popup-head">
          <view>
            <text class="popup-title">选择零件</text>
            <text class="popup-subtitle">{{ selectedOrderLabel || '请先选择订单' }}</text>
          </view>
          <button class="popup-close" @click="closePartPopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="selector-search">
          <uni-icons type="search" size="16" color="#94a3b8" />
          <input v-model="partSearch" confirm-type="search" placeholder="搜索零件名称或描述" />
        </view>
        <scroll-view scroll-y class="selector-scroll">
          <view v-if="partsLoading" class="selector-empty">零件加载中...</view>
          <view v-else-if="!filteredPartPickerRows.length" class="selector-empty">暂无零件</view>
          <block v-else>
            <button
              v-for="item in filteredPartPickerRows"
              :key="item.value || '__whole_order__'"
              :class="selectedPart === item.value ? 'selector-option active' : 'selector-option'"
              @click="selectPart(item)"
            >
              <text>{{ item.label }}</text>
              <uni-icons v-if="selectedPart === item.value" type="checkmarkempty" size="18" color="#1677ff" />
            </button>
          </block>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="dateTimePopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel datetime-popup">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ activeDateTimeTitle }}</text>
            <text class="popup-subtitle">{{ dateTimeDraftDisplay }}</text>
          </view>
          <button class="popup-close" @click="closeDateTimePopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="datetime-picker-grid">
          <picker mode="date" :value="dateTimeDraftDate" @change="handleDateTimeDraftDateChange">
            <view class="picker-field date-field">
              <text>{{ dateTimeDraftDate || '选择日期' }}</text>
              <uni-icons type="calendar" size="15" color="#94a3b8" />
            </view>
          </picker>
          <picker mode="time" :value="dateTimeDraftTime" @change="handleDateTimeDraftTimeChange">
            <view class="picker-field date-field">
              <text>{{ dateTimeDraftTime }}:{{ dateTimeDraftSecond }}</text>
              <uni-icons type="calendar" size="15" color="#94a3b8" />
            </view>
          </picker>
        </view>
        <view class="datetime-actions">
          <button class="ghost-btn datetime-action" @click="clearDateTimeValue">清空</button>
          <button class="primary-btn datetime-action" @click="confirmDateTimeValue">完成</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ detailTab === 'history' ? `历史预案详情 · ${detailTitle}` : detailTitle }}</text>
            <text class="popup-subtitle">{{ detailSubtitle }}</text>
          </view>
          <button class="popup-close" @click="closeRowDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view v-if="detailTab === 'history' && detail.session_id" scroll-y class="detail-scroll history-detail-scroll">
          <view v-if="historyDetailLoading" class="selector-empty">正在加载历史预案详情...</view>
          <block v-else>
            <view class="history-summary-alert">
              <uni-icons type="info" size="16" color="#faad14" />
              <text>{{ historyDetailSummaryText }}</text>
            </view>
            <view class="history-meta-grid">
              <view v-for="item in historyDetailMetaItems" :key="item.label" class="history-meta-item">
                <text>{{ item.label }}</text>
                <text>{{ displayText(item.value) }}</text>
              </view>
            </view>
            <view class="history-section-tabs">
              <button
                v-for="section in historyDetailSections"
                :key="section.value"
                :class="historyDetailActiveSection === section.value ? 'history-tab active' : 'history-tab'"
                @click="historyDetailActiveSection = section.value"
              >
                {{ section.title }}({{ section.rows.length }})
              </button>
            </view>
            <view v-if="!historyDetailActiveRows.length" class="section-empty compact">
              <view class="empty-list-icon">
                <view class="empty-list-line long"></view>
                <view class="empty-list-line"></view>
                <view class="empty-list-line short"></view>
              </view>
              <text>{{ historyDetailActiveEmpty }}</text>
            </view>
            <view v-else class="history-detail-list">
              <view v-for="(row, index) in historyDetailActiveRows" :key="rowKey(row, index, historyDetailActiveSection)" class="row-card compact">
                <view class="row-head">
                  <view :class="rowBadgeClass(row, historyDetailActiveSection)">
                    <text>{{ rowBadgeText(row, historyDetailActiveSection) }}</text>
                  </view>
                  <view class="row-main">
                    <text class="row-title">{{ rowTitle(row, historyDetailActiveSection) }}</text>
                    <text class="row-subtitle">{{ rowSubtitle(row, historyDetailActiveSection) }}</text>
                  </view>
                </view>
                <view v-if="rowPreviewItems(row, historyDetailActiveSection).length" class="row-detail-preview">
                  <view
                    v-for="field in rowPreviewItems(row, historyDetailActiveSection)"
                    :key="field.label"
                    :class="field.wide ? 'row-detail-field wide' : 'row-detail-field'"
                  >
                    <text>{{ field.label }}</text>
                    <text>{{ displayText(field.value) }}</text>
                  </view>
                </view>
              </view>
            </view>
          </block>
        </scroll-view>
        <scroll-view v-else scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view v-for="item in detailItems" :key="item.label" :class="item.wide ? 'detail-item wide' : 'detail-item'">
              <text>{{ item.label }}</text>
              <text>{{ displayText(item.value) }}</text>
            </view>
          </view>
        </scroll-view>
        <view v-if="detailTab === 'history' && detail.session_id" class="detail-actions">
          <button class="ghost-btn detail-action-btn" @click="closeRowDetail">关闭</button>
          <button class="primary-btn detail-action-btn" @click="openGanttWithHistory(detail)">查看甘特图</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { schedulingPreplanApi } from '../../api/scheduling/preplan'
import { authGuard } from '../../router/guard'
import { useToast } from '../../hooks/useToast'

const ALL_ORDER_VALUE = '__all__'
const PREPLAN_CONTEXT_STORAGE_KEY = 'scheduling-preplan-workbench-context'
const detailPopup = ref(null)
const orderPopup = ref(null)
const partPopup = ref(null)
const dateTimePopup = ref(null)
const toast = useToast()

const initialized = ref(false)
const orders = ref([])
const parts = ref([])
const tasks = ref([])
const diffs = ref([])
const manHours = ref([])
const machineAssignments = ref([])
const outsourceSuggestions = ref([])
const sessions = ref([])
const batchSessionIds = ref([])
const visibleRows = ref([])
const loaded = ref(false)
const loading = ref(false)
const ordersLoading = ref(false)
const partsLoading = ref(false)
const previewLoading = ref(false)
const previewTask = ref(null)
const previewTaskPollingError = ref('')
const recalcLoading = ref(false)
const discardLoading = ref(false)
const recommendLoading = ref(false)

const selectedMold = ref('')
const selectedOrder = ref('')
const selectedPart = ref('')
const orderSearch = ref('')
const partSearch = ref('')
const activeDateTimeField = ref('')
const dateTimeDraftDate = ref('')
const dateTimeDraftTime = ref('00:00')
const dateTimeDraftSecond = ref('00')
const scheduleMode = ref('backward')
const preplanGranularity = ref('face')
const materialStatus = ref('unknown')
const materialEta = ref('')
const materialArrivalAt = ref('')
const scheduleStart = ref('')
const activeEquipmentRatio = ref(0.7)
const enableOutsourceSuggestion = ref(true)
const respectLockedOperations = ref(true)
const respectNowBoundary = ref(true)
const currentSessionId = ref('')
const currentSession = ref({})
const riskSummary = ref({})
const previewSummary = ref('')
const recommendation = ref(null)
const activeTab = ref('tasks')
const detailTab = ref('tasks')
const detail = ref({})
const historyDetailLoading = ref(false)
const historyDetailActiveSection = ref('hours')
const historyDetailSession = ref({})
const historyDetailRiskSummary = ref({})
const historyDetailPreviewSummary = ref('')
const historyDetailTasks = ref([])
const historyDetailDiffs = ref([])
const historyDetailManHours = ref([])
const historyDetailMachineAssignments = ref([])
const historyDetailOutsourceSuggestions = ref([])
const batchProgress = ref({ current: 0, total: 0, orderName: '' })
const historyStatusFilter = ref('active')
const restoringContext = ref(false)
let previewTaskTimer = null
let previewTaskPollFailures = 0

const scheduleModeOptions = [
  { text: '倒排', value: 'backward' },
  { text: '正排', value: 'forward' },
]
const preplanGranularityOptions = [
  { text: '按面别', value: 'face' },
  { text: '按工序', value: 'operation' },
]
const materialStatusOptions = [
  { text: '未确认', value: 'unknown' },
  { text: '待到料', value: 'pending' },
  { text: '部分到料', value: 'partial' },
  { text: '已到料', value: 'arrived' },
  { text: '延期', value: 'delayed' },
]
const historyStatusOptions = [
  { text: '未废弃', value: 'active' },
  { text: '全部会话', value: 'all' },
  { text: '草案', value: 'draft' },
  { text: '已评审', value: 'reviewed' },
  { text: '已废弃', value: 'discarded' },
]
const dateTimeFieldTitles = {
  materialEta: '预计到料时间',
  materialArrivalAt: '实际到料时间',
  scheduleStart: '重算起点',
}
const preplanOrders = computed(() => orders.value.filter((item) => trimText(item?.name)))
const moldOptions = computed(() => [...new Set(preplanOrders.value.map((item) => trimText(item.mold_code)).filter(Boolean))].sort())
const filteredOrders = computed(() => {
  if (!selectedMold.value) return preplanOrders.value
  return preplanOrders.value.filter((item) => trimText(item.mold_code) === selectedMold.value)
})
const preplanOrderSummary = computed(() => ({
  total: preplanOrders.value.length,
  filtered: filteredOrders.value.length,
}))
const moldPickerLabels = computed(() => ['全部模具', ...moldOptions.value])
const moldPickerIndex = computed(() => Math.max(0, moldPickerLabels.value.findIndex((item) => item === (selectedMold.value || '全部模具'))))
const orderPickerRows = computed(() => {
  const rows = filteredOrders.value.map((item) => ({
    value: item.name,
    label: orderOptionLabel(item),
  }))
  return rows.length ? [{ value: ALL_ORDER_VALUE, label: `全部可预排工单 (${rows.length})` }, ...rows] : []
})
const orderPickerLabels = computed(() => orderPickerRows.value.map((item) => item.label))
const orderPickerIndex = computed(() => Math.max(0, orderPickerRows.value.findIndex((item) => item.value === selectedOrder.value)))
const selectedOrderRecord = computed(() => orders.value.find((item) => item.name === selectedOrder.value) || null)
const selectedOrderLabel = computed(() => orderPickerRows.value.find((item) => item.value === selectedOrder.value)?.label || '')
const orderEmptyText = computed(() => ordersLoading.value ? '订单加载中...' : '暂无可预排工单')
const partPickerRows = computed(() => [{ value: '', label: '整单预排' }, ...parts.value.map((item) => ({ value: item.name, label: item.description && item.description !== item.name ? `${item.name} / ${item.description}` : item.name }))])
const partPickerLabels = computed(() => partPickerRows.value.map((item) => item.label))
const partPickerIndex = computed(() => Math.max(0, partPickerRows.value.findIndex((item) => item.value === selectedPart.value)))
const selectedPartLabel = computed(() => partPickerRows.value.find((item) => item.value === selectedPart.value)?.label || '')
const historyStatusLabels = computed(() => historyStatusOptions.map((item) => item.text))
const historyStatusIndex = computed(() => Math.max(0, historyStatusOptions.findIndex((item) => item.value === historyStatusFilter.value)))
const historyStatusLabel = computed(() => historyStatusOptions.find((item) => item.value === historyStatusFilter.value)?.text || '未废弃')
const filteredOrderPickerRows = computed(() => {
  const keyword = trimText(orderSearch.value).toLowerCase()
  if (!keyword) return orderPickerRows.value
  return orderPickerRows.value.filter((item) => item.label.toLowerCase().includes(keyword) || String(item.value).toLowerCase().includes(keyword))
})
const filteredPartPickerRows = computed(() => {
  const keyword = trimText(partSearch.value).toLowerCase()
  if (!keyword) return partPickerRows.value
  return partPickerRows.value.filter((item) => item.label.toLowerCase().includes(keyword) || String(item.value).toLowerCase().includes(keyword))
})
const canPickPart = computed(() => Boolean(selectedOrder.value && selectedOrder.value !== ALL_ORDER_VALUE))
const partEmptyText = computed(() => partsLoading.value ? '零件加载中...' : '整单预排')
const previewReady = computed(() => Boolean(currentSessionId.value || batchSessionIds.value.length || tasks.value.length || diffs.value.length))
const canRecommend = computed(() => selectedOrder.value && selectedOrder.value !== ALL_ORDER_VALUE)
const generateButtonText = computed(() => selectedOrder.value === ALL_ORDER_VALUE ? '批量生成预案' : '生成预案')
const batchProgressText = computed(() => batchProgress.value.total ? `${batchProgress.value.current}/${batchProgress.value.total}` : '生成中...')
const batchSessionText = computed(() => batchSessionIds.value.length ? `批量预案 ${batchSessionIds.value.length} 个会话` : '')
const sessionModeText = computed(() => modeText(currentSession.value?.schedule_mode || riskSummary.value?.schedule_mode || scheduleMode.value))
const recommendationModeText = computed(() => recommendation.value?.recommended_mode ? `系统建议：${modeText(recommendation.value.recommended_mode)}` : '')
const recommendationText = computed(() => recommendation.value?.reason || recommendation.value?.core_message || '')
const scheduleModeDescription = computed(() => scheduleMode.value === 'backward'
  ? '从交期向前推导最晚到料时间、最晚开工时间，更适合新工单催料场景。'
  : '从当前时间或到料时间向后重算预计完工时间，更适合物料延期后的交付判断。')
const modeNoticeTitle = computed(() => scheduleMode.value === 'backward' ? '倒排用于生成最晚到料要求' : '正排用于延期后重算与委外建议')
const modeNoticeClass = computed(() => scheduleMode.value === 'backward' ? 'notice-card info' : 'notice-card warning')
const modeNoticeIconColor = computed(() => scheduleMode.value === 'backward' ? '#1677ff' : '#faad14')
const recommendationMatchesMode = computed(() => recommendation.value?.recommended_mode === scheduleMode.value)
const recommendationNoticeClass = computed(() => recommendationMatchesMode.value ? 'notice-card success' : 'notice-card warning')
const recommendationNoticeIconColor = computed(() => recommendationMatchesMode.value ? '#52c41a' : '#faad14')
const activeDateTimeTitle = computed(() => dateTimeFieldTitles[activeDateTimeField.value] || '选择时间')
const dateTimeDraftDisplay = computed(() => dateTimeDraftDate.value
  ? `${dateTimeDraftDate.value} ${dateTimeDraftTime.value || '00:00'}:${dateTimeDraftSecond.value || '00'}`
  : '请选择日期和时间')
const previewTaskStatus = computed(() => trimText(previewTask.value?.status).toLowerCase())
const previewTaskRunning = computed(() => ['pending', 'running'].includes(previewTaskStatus.value))
const previewTaskPercent = computed(() => {
  const value = Number(previewTask.value?.progress_percent ?? previewTask.value?.progressPercent ?? 0)
  return Math.max(0, Math.min(Number.isFinite(value) ? Math.round(value) : 0, 100))
})
const previewTaskProcessedCount = computed(() => Number(previewTask.value?.processed_count ?? previewTask.value?.processedCount ?? 0))
const previewTaskTotalCount = computed(() => Number(previewTask.value?.total_count ?? previewTask.value?.totalCount ?? batchProgress.value.total ?? 0))
const previewTaskCurrentOrder = computed(() => previewTask.value?.current_order || previewTask.value?.currentOrder || '')
const previewTaskStatusText = computed(() => {
  if (previewTaskStatus.value === 'failed') return '失败'
  if (['completed', 'partial_failed'].includes(previewTaskStatus.value)) return '完成'
  return previewTaskRunning.value ? '生成中' : '等待'
})
const previewTaskStatusClass = computed(() => {
  if (previewTaskStatus.value === 'failed') return 'progress-status danger'
  if (['completed', 'partial_failed'].includes(previewTaskStatus.value)) return 'progress-status success'
  return 'progress-status processing'
})
const previewTaskStageText = computed(() => {
  const stage = trimText(previewTask.value?.current_stage || previewTask.value?.currentStage).toLowerCase()
  const labels = {
    submitting: '正在提交预案生成任务',
    pending: '等待后台任务启动',
    preparing: '正在准备预排产数据',
    loading_data: '正在读取工单与交期数据',
    loading_operations: '正在读取工艺路线与候选资源',
    building_schedule: '正在计算工序时间与排程顺序',
    analyzing_risk: '正在计算延期风险与委外建议',
    calculation_complete: '预案计算完成，准备保存',
    persisting_session: '正在保存预案会话',
    persisting_operations: '正在保存工序预案明细',
    loading_result: '正在整理预案结果',
    order_complete: '当前工单预案已生成',
    completed: '预案生成完成',
    partial_failed: '预案生成完成，部分工单失败',
    failed: '预案生成失败',
  }
  return labels[stage] || '正在生成预案'
})
const solverModeText = computed(() => {
  const solverMode = currentSession.value?.summary?.solver_execution?.actual_mode || currentSession.value?.solver_mode || riskSummary.value?.solver_mode
  return solverMode === 'enhanced' ? '增强求解器' : '基础预排'
})
const workerWarningSummary = computed(() => riskSummary.value?.worker_warning_summary || currentSession.value?.summary?.worker_warning_summary || {
  resource_idle_violations: [],
  worker_conflicts: [],
  warning_count: 0,
})
const solverExecution = computed(() => currentSession.value?.summary?.solver_execution || riskSummary.value?.solver_execution || {})
const solverFallback = computed(() => Boolean(solverExecution.value?.fallback))
const solverFallbackReason = computed(() => solverExecution.value?.fallback_reason || '已使用基础预排结果')
const granularityWarnings = computed(() => Array.isArray(riskSummary.value?.granularity_warnings) ? riskSummary.value.granularity_warnings : [])
const summaryAlertIconColor = computed(() => riskSummary.value?.risk_level === 'high' ? '#faad14' : riskSummary.value?.risk_level === 'medium' ? '#1677ff' : '#52c41a')
const backwardLatestMaterialTime = computed(() => riskSummary.value?.latest_material_time || riskSummary.value?.recommendation?.latest_material_time || currentSession.value?.latest_material_time || '')
const summaryStartTime = computed(() => currentSession.value?.schedule_mode === 'backward'
  ? (riskSummary.value?.latest_start_time || riskSummary.value?.recommendation?.latest_start_time || currentSession.value?.latest_start_time)
  : (riskSummary.value?.earliest_start_time || riskSummary.value?.recommended_startdate || currentSession.value?.schedule_start || currentSession.value?.created_at))
const summaryModeTime = computed(() => currentSession.value?.schedule_mode === 'backward' ? backwardLatestMaterialTime.value : riskSummary.value?.estimated_completion_time)
const currentSessionRecommendationLabel = computed(() => {
  const value = riskSummary.value?.recommendation?.recommended_mode || recommendation.value?.recommended_mode || currentSession.value?.recommendation?.recommended_mode
  return value ? `该会话建议${modeText(value)}` : '暂无建议'
})
const recommendationModeLabel = computed(() => recommendation.value?.recommended_mode ? `建议${modeText(recommendation.value.recommended_mode)}` : '暂无建议')
const currentScopeText = computed(() => {
  if (selectedOrder.value === ALL_ORDER_VALUE) return `${selectedMold.value || '全部模具'}内全部可预排工单`
  if (selectedPart.value) return `零件 ${selectedPart.value}`
  return selectedOrder.value ? '整单预排' : '请选择预排产工单或正式工单'
})
const detailSections = computed(() => [
  { value: 'tasks', title: '预排工序结果', desc: '查看工序时间与资源', empty: '暂无预排工序结果', rows: tasks.value },
  { value: 'diffs', title: '与正式计划差异', desc: '查看时间和资源变化', empty: '暂无正式计划差异', rows: diffs.value },
  { value: 'outsource', title: '委外建议', desc: '查看委外收益与原因', empty: '暂无委外建议', rows: outsourceSuggestions.value },
  { value: 'hours', title: '工时测算', desc: '查看基础和预计工时', empty: '暂无工时测算结果', rows: manHours.value },
  { value: 'resources', title: '候选资源参考', desc: '查看可用设备候选', empty: '暂无候选资源参考', rows: machineAssignments.value },
  { value: 'history', title: '历史预案', desc: '查看最近预排会话', empty: '暂无历史预案', rows: sessions.value },
])
const detailTitle = computed(() => rowTitle(detail.value, detailTab.value))
const detailSubtitle = computed(() => rowSubtitle(detail.value, detailTab.value))
const detailItems = computed(() => buildDetailItems(detail.value, detailTab.value))
const historyDetailSummaryText = computed(() => historyDetailPreviewSummary.value || historyDetailRiskSummary.value?.core_message || '历史预案已加载')
const historyDetailMetaItems = computed(() => {
  const session = historyDetailSession.value || {}
  const risk = historyDetailRiskSummary.value || {}
  return [
    { label: '会话', value: session.session_code || detail.value?.session_code || detail.value?.session_id },
    { label: '工单', value: session.order_name || detail.value?.order_name || selectedOrder.value },
    { label: '零件', value: session.scope_type === 'part' ? (session.part_name || detail.value?.part_name) : '订单级预案' },
    { label: '模式', value: modeText(session.schedule_mode || detail.value?.schedule_mode) },
    { label: '预排粒度', value: granularityText(session.preplan_granularity || detail.value?.preplan_granularity) },
    { label: '风险', value: riskLevelText(risk.risk_level || detail.value?.risk_level) },
    { label: '预计完工', value: dateText(risk.estimated_completion_time) },
    { label: '创建时间', value: dateText(session.created_at || detail.value?.created_at) },
  ].filter((item) => trimText(item.value) && item.value !== '-')
})
const historyDetailSections = computed(() => [
  { value: 'hours', title: '工时测算', empty: '该历史预案没有工时测算数据', rows: historyDetailManHours.value },
  { value: 'resources', title: '候选机台', empty: '该历史预案没有候选机台数据', rows: historyDetailMachineAssignments.value },
  { value: 'tasks', title: '工序明细', empty: '该历史预案没有工序明细', rows: historyDetailTasks.value },
  { value: 'diffs', title: '计划差异', empty: '该历史预案没有计划差异', rows: historyDetailDiffs.value },
  { value: 'outsource', title: '委外建议', empty: '该历史预案没有委外建议', rows: historyDetailOutsourceSuggestions.value },
])
const historyDetailActive = computed(() => historyDetailSections.value.find((item) => item.value === historyDetailActiveSection.value) || historyDetailSections.value[0])
const historyDetailActiveRows = computed(() => historyDetailActive.value?.rows || [])
const historyDetailActiveEmpty = computed(() => historyDetailActive.value?.empty || '暂无数据')
const topCandidateCoverageEntries = computed(() => machineAssignments.value
  .map((item, index) => {
    const candidates = Array.isArray(item.candidates) ? item.candidates : []
    const label = [item.order_name, item.part_name, item.operation].filter(Boolean).join(' / ') || `资源参考 ${index + 1}`
    return {
      key: item.operation_key || `${label}-${index}`,
      label,
      count: candidates.length,
      value: candidates.length ? `${candidates.length} 个候选` : '无候选',
    }
  })
  .sort((left, right) => right.count - left.count)
  .slice(0, 5))

function trimText(value) { return value == null ? '' : String(value).trim() }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function formatDateTimeText(value) {
  const text = trimText(value).replace('T', ' ')
  if (!text) return ''
  const match = text.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?/)
  if (match) return `${match[1]} ${match[2]}:${match[3]}:${match[4] || '00'}`
  return text.replace(/([+-]\d{2}:?\d{2}|Z)$/i, '')
}
function dateText(value) { return formatDateTimeText(value) || '-' }
function datePickerValue(value) {
  const text = trimText(value)
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : ''
}
function timePickerValue(value) {
  const text = trimText(value).replace('T', ' ')
  const match = text.match(/\d{2}:\d{2}/)
  return match ? match[0] : '00:00'
}
function timePickerDisplay(value) {
  const text = trimText(value).replace('T', ' ')
  const match = text.match(/\d{2}:\d{2}(?::\d{2})?/)
  return match ? `${match[0].slice(0, 5)}:${match[0].slice(6, 8) || '00'}` : '00:00:00'
}
function dateTimeDisplay(value, fallback) {
  if (!value) return fallback
  return formatDateTimeText(value) || fallback
}
function nowDateTimeParts() {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')
  return {
    date: `${date.getFullYear()}-${month}-${day}`,
    time: `${hours}:${minutes}`,
    second: seconds,
  }
}
function dateTimeFieldValue(field) {
  if (field === 'materialEta') return materialEta.value
  if (field === 'materialArrivalAt') return materialArrivalAt.value
  if (field === 'scheduleStart') return scheduleStart.value
  return ''
}
function setDateTimeFieldValue(field, value) {
  if (field === 'materialEta') materialEta.value = value
  if (field === 'materialArrivalAt') materialArrivalAt.value = value
  if (field === 'scheduleStart') scheduleStart.value = value
}
function formatDelay(value) {
  const number = Number(value || 0)
  if (!Number.isFinite(number) || number <= 0) return '0h'
  return `${number.toFixed(number >= 10 ? 0 : 1)}h`
}
function formatHours(value) {
  const number = Number(value || 0)
  if (!Number.isFinite(number) || number <= 0) return '-'
  return `${number.toFixed(1)}h`
}
function modeText(value) { return value === 'forward' ? '正排' : value === 'mixed' ? '按工单规则' : '倒排' }
function granularityText(value) { return value === 'operation' ? '按工序' : '按面别' }
function orderOptionLabel(record = {}) {
  const name = displayText(record.name, '未命名工单')
  const mold = trimText(record.mold_code)
  const source = trimText(record.preview_source_label || orderTypeText(record))
  return [name, mold, source].filter(Boolean).join(' / ')
}
function materialText(value) {
  return { unknown: '未确认', pending: '待到料', pending_material: '待到料', partial: '部分到料', arrived: '已到料', delayed: '延期' }[value] || displayText(value)
}
function orderStatusText(record = {}) {
  const value = trimText(record.scheduling_status || record.status)
  return {
    pending: '待排产',
    partial: '部分已排产',
    scheduled: '已排未开工',
    running: '执行中',
    paused: '暂停中',
    sendback: '已派回',
    completed: '已完成',
    canceled: '已取消',
  }[value] || displayText(value)
}
function orderTypeText(record = {}) {
  const source = trimText(record.source).toLowerCase()
  const orderType = trimText(record.order_type).toLowerCase()
  if (source === 'erp_preplan' || orderType === 'preplan') return '外部预排产工单'
  return displayText(record.task_type || record.type || record.order_type, '生产工单')
}
function formalScheduleText(record = {}) {
  const value = trimText(record.formal_schedule_state || record.formal_status || record.scheduling_status || record.status)
  if (['pending', 'unscheduled', 'new'].includes(value)) return '未正式排产'
  if (['partial'].includes(value)) return '部分正式排产'
  if (['scheduled', 'running', 'completed'].includes(value)) return '已有正式计划'
  return displayText(value, '未正式排产')
}
function riskLevelText(value) { return { high: '高风险', medium: '中风险', low: '低风险' }[trimText(value).toLowerCase()] || '未评估' }
function riskBadgeClass(value) {
  if (value === 'high') return 'risk-badge risk-high'
  if (value === 'medium') return 'risk-badge risk-medium'
  return 'risk-badge risk-low'
}
function responseOk(response) { return response?.code == null || response.code === 200 }
function normalizeQueryValue(value) {
  if (Array.isArray(value)) return trimText(value[0])
  return trimText(value)
}
function readStoredContext() {
  try {
    const value = uni.getStorageSync(PREPLAN_CONTEXT_STORAGE_KEY)
    return value && typeof value === 'object' ? value : {}
  } catch (error) {
    return {}
  }
}
function persistWorkspaceContext() {
  if (restoringContext.value) return
  try {
    uni.setStorageSync(PREPLAN_CONTEXT_STORAGE_KEY, {
      selectedMold: selectedMold.value,
      selectedOrder: selectedOrder.value,
      selectedPart: selectedPart.value,
      materialStatus: materialStatus.value,
      materialEta: materialEta.value,
      materialArrivalAt: materialArrivalAt.value,
      scheduleStart: scheduleStart.value,
      scheduleMode: scheduleMode.value,
      preplanGranularity: preplanGranularity.value,
      activeEquipmentRatio: activeEquipmentRatio.value,
      enableOutsourceSuggestion: enableOutsourceSuggestion.value,
      respectLockedOperations: respectLockedOperations.value,
      respectNowBoundary: respectNowBoundary.value,
      currentSessionId: currentSessionId.value,
      historyStatusFilter: historyStatusFilter.value,
    })
  } catch (error) {}
}
function applyStoredFormContext(context = {}) {
  const nextMold = trimText(context.selectedMold || context.mold)
  const nextOrder = trimText(context.selectedOrder || context.order)
  const nextPart = trimText(context.selectedPart || context.part)
  if (nextMold) selectedMold.value = nextMold
  if (nextOrder) selectedOrder.value = nextOrder
  if (nextPart) selectedPart.value = nextPart
  if (context.materialStatus || context.material_status) materialStatus.value = normalizeMaterialStatus(context.materialStatus || context.material_status)
  if (context.materialEta || context.material_eta) materialEta.value = context.materialEta || context.material_eta
  if (context.materialArrivalAt || context.material_arrival_at) materialArrivalAt.value = context.materialArrivalAt || context.material_arrival_at
  if (context.scheduleStart || context.schedule_start) scheduleStart.value = context.scheduleStart || context.schedule_start
  if (['backward', 'forward', 'mixed'].includes(context.scheduleMode || context.schedule_mode)) scheduleMode.value = context.scheduleMode || context.schedule_mode
  if (['face', 'operation'].includes(context.preplanGranularity || context.preplan_granularity)) preplanGranularity.value = context.preplanGranularity || context.preplan_granularity
  if (context.activeEquipmentRatio != null) {
    const ratio = Number(context.activeEquipmentRatio)
    if (Number.isFinite(ratio)) activeEquipmentRatio.value = ratio
  }
  if (typeof context.enableOutsourceSuggestion === 'boolean') enableOutsourceSuggestion.value = context.enableOutsourceSuggestion
  if (typeof context.respectLockedOperations === 'boolean') respectLockedOperations.value = context.respectLockedOperations
  if (typeof context.respectNowBoundary === 'boolean') respectNowBoundary.value = context.respectNowBoundary
  if (historyStatusOptions.some((item) => item.value === context.historyStatusFilter)) historyStatusFilter.value = context.historyStatusFilter
}
function buildInitialContext(query = {}) {
  const stored = readStoredContext()
  const routeSessionId = normalizeQueryValue(query.preplan_session || query.session_id)
  const routeOrder = normalizeQueryValue(query.order)
  const routePart = normalizeQueryValue(query.part)
  const routeMold = normalizeQueryValue(query.mold)
  return {
    ...stored,
    selectedOrder: routeOrder || stored.selectedOrder,
    selectedPart: routePart || stored.selectedPart,
    selectedMold: routeMold || stored.selectedMold,
    currentSessionId: routeSessionId || stored.currentSessionId,
  }
}
async function restoreWorkspaceContext(query = {}) {
  const context = buildInitialContext(query)
  const targetOrder = trimText(context.selectedOrder)
  const targetSessionId = trimText(context.currentSessionId)
  if (!targetOrder && !targetSessionId) return

  restoringContext.value = true
  try {
    applyStoredFormContext(context)
    if (selectedOrder.value && selectedOrder.value !== ALL_ORDER_VALUE) {
      const hasOrder = orders.value.some((item) => item.name === selectedOrder.value)
      if (!hasOrder) selectedOrder.value = ''
    }
    if (selectedOrder.value && selectedOrder.value !== ALL_ORDER_VALUE) {
      await fetchParts(selectedOrder.value)
      if (selectedPart.value && !parts.value.some((item) => item.name === selectedPart.value)) {
        selectedPart.value = ''
      }
      await fetchSessions()
    }
    if (targetSessionId) {
      await loadSession(targetSessionId, true)
      if (selectedOrder.value && selectedOrder.value !== ALL_ORDER_VALUE && !parts.value.length) {
        await fetchParts(selectedOrder.value)
      }
      if (selectedOrder.value && selectedOrder.value !== ALL_ORDER_VALUE) {
        await fetchSessions()
      }
    } else if (sessions.value[0]?.session_id) {
      await loadSession(sessions.value[0].session_id, true)
    }
    if (selectedOrder.value) activeTab.value = currentSessionId.value ? 'tasks' : 'history'
  } finally {
    restoringContext.value = false
  }
  persistWorkspaceContext()
}
function normalizeMaterialStatus(value) {
  const normalized = trimText(value).toLowerCase()
  if (normalized === 'pending_material') return 'pending'
  return ['unknown', 'pending', 'partial', 'arrived', 'delayed'].includes(normalized) ? normalized : 'unknown'
}
function normalizeTaskResult(value) {
  if (!value) return {}
  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch (error) {
      return {}
    }
  }
  return value
}
function listArray(...values) {
  for (const value of values) {
    if (Array.isArray(value)) return value
  }
  return []
}
function clearPreviewTaskTimer() {
  if (previewTaskTimer) {
    clearTimeout(previewTaskTimer)
    previewTaskTimer = null
  }
}
function activeRows() {
  if (activeTab.value === 'history') return sessions.value
  if (activeTab.value === 'diffs') return diffs.value
  if (activeTab.value === 'outsource') return outsourceSuggestions.value
  if (activeTab.value === 'hours') return manHours.value
  if (activeTab.value === 'resources') return machineAssignments.value
  return tasks.value
}
function completeRows(rows) {
  visibleRows.value = rows
}
function completeError(message) {
  visibleRows.value = []
}
function refreshRows() {
  queryRows()
}
async function queryRows() {
  if (!initialized.value) {
    completeRows([])
    return
  }
  loading.value = true
  try {
    if (activeTab.value === 'history') await fetchSessions()
    loaded.value = true
    completeRows(activeRows())
  } catch (error) {
    loaded.value = true
    completeError(error?.message || '加载失败')
  } finally {
    loading.value = false
  }
}
async function fetchOrders() {
  ordersLoading.value = true
  try {
    const response = await schedulingPreplanApi.orders()
    if (!responseOk(response)) {
      toast.showErrorToast(response.msg)
      orders.value = []
      return
    }
    const payload = response.data
    orders.value = Array.isArray(payload) ? payload : (payload?.orders || payload?.rows || payload?.list || [])
  } finally {
    ordersLoading.value = false
  }
}
async function fetchParts(orderName) {
  parts.value = []
  if (!orderName || orderName === ALL_ORDER_VALUE) return
  partsLoading.value = true
  try {
    const response = await schedulingPreplanApi.parts(orderName, false)
    if (!responseOk(response)) {
      toast.showErrorToast(response.msg)
      return
    }
    const payload = response.data
    parts.value = Array.isArray(payload) ? payload : (payload?.parts || payload?.rows || payload?.list || [])
  } finally {
    partsLoading.value = false
  }
}
async function fetchSessions() {
  if (!selectedOrder.value || selectedOrder.value === ALL_ORDER_VALUE) {
    sessions.value = []
    return
  }
  const response = await schedulingPreplanApi.sessions({
    order: selectedOrder.value,
    scope_type: selectedPart.value ? 'part' : 'order',
    part: selectedPart.value || null,
    status: historyStatusFilter.value,
  })
  if (responseOk(response)) {
    const payload = response.data
    sessions.value = Array.isArray(payload) ? payload : (payload?.sessions || payload?.rows || payload?.list || [])
  }
}
async function fetchRecommendation() {
  if (!canRecommend.value) return
  recommendLoading.value = true
  try {
    const response = await schedulingPreplanApi.recommendMode({
      order: selectedOrder.value,
      scope_type: selectedPart.value ? 'part' : 'order',
      part: selectedPart.value || null,
      material_status: materialStatus.value,
      material_eta: materialEta.value || null,
      material_arrival_at: materialArrivalAt.value || null,
    })
    if (!responseOk(response)) {
      toast.showErrorToast(response.msg)
      return
    }
    recommendation.value = response.data || null
    if (recommendation.value?.recommended_mode && !currentSessionId.value) {
      scheduleMode.value = recommendation.value.recommended_mode
    }
  } finally {
    recommendLoading.value = false
  }
}
async function loadSession(sessionId, silent = false) {
  const target = sessionId || currentSessionId.value
  if (!target) return
  const response = await schedulingPreplanApi.result(target)
  if (!responseOk(response)) {
    if (!silent) toast.showErrorToast(response.msg)
    return
  }
  applyPreviewData({ ...(response.data || {}), session_id: target })
  if (!silent) toast.showSuccessToast('预排结果已刷新')
}
function buildPreviewPayload(orderName = selectedOrder.value, mode = scheduleMode.value) {
  return {
    order: orderName,
    scope_type: selectedPart.value ? 'part' : 'order',
    part: selectedPart.value || null,
    schedule_mode: materialStatus.value === 'arrived' ? 'forward' : mode,
    preplan_granularity: preplanGranularity.value,
    material_status: materialStatus.value,
    material_eta: materialEta.value || null,
    material_arrival_at: materialArrivalAt.value || null,
    schedule_start: scheduleStart.value || null,
    solver_mode: 'enhanced',
    enable_outsource_suggestion: enableOutsourceSuggestion.value,
    respect_locked_operations: respectLockedOperations.value,
    respect_now_boundary: respectNowBoundary.value,
    active_equipment_ratio: activeEquipmentRatio.value,
  }
}
function resetPreviewData() {
  clearPreviewTaskTimer()
  previewTask.value = null
  previewTaskPollingError.value = ''
  currentSessionId.value = ''
  currentSession.value = {}
  riskSummary.value = {}
  previewSummary.value = ''
  tasks.value = []
  diffs.value = []
  manHours.value = []
  machineAssignments.value = []
  outsourceSuggestions.value = []
  batchSessionIds.value = []
}
function applyPreviewData(data = {}) {
  const result = data.result || data.preview || {}
  const source = { ...result, ...data }
  const session = source.session || {}
  currentSessionId.value = source.session_id || session.session_id || currentSessionId.value || ''
  currentSession.value = session
  previewSummary.value = source.summary || source.risk_summary?.core_message || ''
  riskSummary.value = source.risk_summary || session.summary || {}
  tasks.value = listArray(source.tasks, source.operations, source.preplan_tasks, source.rows)
  diffs.value = listArray(source.diff_summary?.details, source.diff_summary?.rows, source.diffs, source.diff_details, source.plan_diffs)
  manHours.value = listArray(source.man_hours, source.manHours, source.hours, source.hour_rows)
  machineAssignments.value = listArray(source.machine_assignments, source.machineAssignments, source.resources, source.resource_candidates)
  outsourceSuggestions.value = listArray(source.outsource_suggestions, source.outsourceSuggestions, source.suggestions)
  batchSessionIds.value = Array.isArray(source.batch_session_ids) ? source.batch_session_ids : []
  if (source.recommendation || source.risk_summary?.recommendation) recommendation.value = source.recommendation || source.risk_summary.recommendation
  if (session.order_name && orders.value.some((item) => item.name === session.order_name)) selectedOrder.value = session.order_name
  if (session.scope_type === 'part' && session.part_name) selectedPart.value = session.part_name
  if (session.mold_code) selectedMold.value = session.mold_code
  if (session.schedule_mode) scheduleMode.value = session.schedule_mode
  if (session.preplan_granularity) preplanGranularity.value = session.preplan_granularity
  if (session.schedule_start) scheduleStart.value = session.schedule_start
  if (session.material_status) materialStatus.value = normalizeMaterialStatus(session.material_status)
  materialEta.value = session.material_eta || materialEta.value
  materialArrivalAt.value = session.material_arrival_at || materialArrivalAt.value
  persistWorkspaceContext()
}
function applyHistoryDetailData(data = {}) {
  const result = data.result || data.preview || {}
  const source = { ...result, ...data }
  const session = source.session || detail.value || {}
  historyDetailSession.value = session
  historyDetailPreviewSummary.value = source.summary || source.risk_summary?.core_message || ''
  historyDetailRiskSummary.value = source.risk_summary || session.summary || {}
  historyDetailTasks.value = listArray(source.tasks, source.operations, source.preplan_tasks, source.rows)
  historyDetailDiffs.value = listArray(source.diff_summary?.details, source.diff_summary?.rows, source.diffs, source.diff_details, source.plan_diffs)
  historyDetailManHours.value = listArray(source.man_hours, source.manHours, source.hours, source.hour_rows)
  historyDetailMachineAssignments.value = listArray(source.machine_assignments, source.machineAssignments, source.resources, source.resource_candidates)
  historyDetailOutsourceSuggestions.value = listArray(source.outsource_suggestions, source.outsourceSuggestions, source.suggestions)
  const firstWithRows = historyDetailSections.value.find((section) => section.rows.length)
  historyDetailActiveSection.value = firstWithRows?.value || 'hours'
}
async function finishPreviewTask(task = {}) {
  clearPreviewTaskTimer()
  previewLoading.value = false
  const status = trimText(task.status).toLowerCase()
  const result = normalizeTaskResult(task.result_json || task.resultJson || task.result)
  const lastSessionId = result.last_session_id || result.lastSessionId || result.preview?.session_id || ''
  const sessionIds = result.session_ids || result.sessionIds || []

  if (status === 'failed') {
    toast.showErrorToast(`生成预案失败：${task.error_summary || task.errorSummary || '后台任务执行失败'}`)
    return
  }

  if (result.preview) {
    applyPreviewData(result.preview)
  } else if (lastSessionId) {
    await loadSession(lastSessionId, true)
  }

  if (Array.isArray(sessionIds) && sessionIds.length) batchSessionIds.value = sessionIds
  await fetchSessions()
  activeTab.value = 'tasks'
  refreshRows()

  const successCount = Number(result.success_count ?? result.successCount ?? 0)
  const failureCount = Number(result.failure_count ?? result.failureCount ?? 0)
  if (failureCount > 0) {
    toast.showToast(`预案生成完成：成功 ${successCount} 个，失败 ${failureCount} 个`)
  } else if (successCount > 1) {
    toast.showSuccessToast(`全部工单预排方案已生成，共 ${successCount} 个工单`)
  } else {
    toast.showSuccessToast('预排方案已生成')
  }
}
async function pollPreviewTask(taskId) {
  clearPreviewTaskTimer()
  const response = await schedulingPreplanApi.previewTask(taskId)
  if (!responseOk(response)) {
    previewTaskPollingError.value = response.msg || '获取生成进度失败'
    previewTaskPollFailures += 1
    if (previewTaskPollFailures >= 5) {
      previewLoading.value = false
      return
    }
    previewTaskTimer = setTimeout(() => { pollPreviewTask(taskId) }, 1000)
    return
  }
  const task = response.data || {}
  previewTask.value = task
  previewTaskPollingError.value = ''
  previewTaskPollFailures = 0
  const status = trimText(task.status).toLowerCase()
  if (['completed', 'partial_failed', 'failed'].includes(status)) {
    await finishPreviewTask(task)
    return
  }
  previewTaskTimer = setTimeout(() => { pollPreviewTask(taskId) }, 1000)
}
async function launchPreviewTask(payload, totalCount = 1) {
  clearPreviewTaskTimer()
  previewTaskPollingError.value = ''
  previewTaskPollFailures = 0
  previewTask.value = {
    status: 'pending',
    current_stage: 'submitting',
    progress_percent: 0,
    total_count: totalCount,
    processed_count: 0,
    current_order: payload.order || '',
  }
  const response = await schedulingPreplanApi.previewAsync(payload)
  if (!responseOk(response)) {
    throw new Error(response.msg || '提交预排方案任务失败')
  }
  const task = response.data || {}
  previewTask.value = task
  const taskId = task.task_id || task.taskId
  if (!taskId) {
    throw new Error('后台未返回预案任务编号')
  }
  await pollPreviewTask(String(taskId))
}
async function generatePreview() {
  if (!selectedOrder.value) {
    toast.showToast('请先选择预排产工单')
    return
  }
  if (selectedOrder.value === ALL_ORDER_VALUE) {
    await generateAllPreviews()
    return
  }
  previewLoading.value = true
  try {
    await fetchOrders()
    await launchPreviewTask(buildPreviewPayload(), 1)
  } catch (error) {
    previewTask.value = null
    previewTaskPollingError.value = error?.message || '生成预案失败'
    toast.showErrorToast(previewTaskPollingError.value)
    previewLoading.value = false
  }
}
async function generateAllPreviews() {
  const orderNames = filteredOrders.value.map((item) => item.name).filter(Boolean)
  if (!orderNames.length) {
    toast.showToast('没有可预排工单')
    return
  }
  previewLoading.value = true
  batchProgress.value = { current: 0, total: orderNames.length, orderName: '' }
  try {
    await launchPreviewTask({
      orders: orderNames,
      scope_type: 'order',
      part: null,
      schedule_mode: materialStatus.value === 'arrived' ? 'forward' : scheduleMode.value,
      preplan_granularity: preplanGranularity.value,
      material_status: materialStatus.value,
      material_eta: materialEta.value || null,
      material_arrival_at: materialArrivalAt.value || null,
      schedule_start: scheduleStart.value || null,
      solver_mode: 'enhanced',
      enable_outsource_suggestion: enableOutsourceSuggestion.value,
      respect_locked_operations: respectLockedOperations.value,
      respect_now_boundary: respectNowBoundary.value,
      active_equipment_ratio: activeEquipmentRatio.value,
    }, orderNames.length)
  } catch (error) {
    previewTask.value = null
    previewTaskPollingError.value = error?.message || '批量预排失败'
    toast.showErrorToast(previewTaskPollingError.value)
    previewLoading.value = false
  }
}
async function recalcPreview() {
  if (!currentSessionId.value) return
  recalcLoading.value = true
  try {
    const response = await schedulingPreplanApi.recalc({
      session_id: currentSessionId.value,
      ...buildPreviewPayload(),
    })
    if (!responseOk(response)) {
      toast.showErrorToast(response.msg)
      return
    }
    applyPreviewData(response.data || {})
    await fetchSessions()
    activeTab.value = 'tasks'
    refreshRows()
    toast.showSuccessToast('预排方案已重新试排')
  } finally {
    recalcLoading.value = false
  }
}
function discardPreview() {
  if (!currentSessionId.value) return
  uni.showModal({
    title: '废弃预排草案',
    content: '确认废弃当前预排草案？',
    confirmText: '废弃',
    success: async (res) => {
      if (!res.confirm) return
      discardLoading.value = true
      try {
        const response = await schedulingPreplanApi.discard(currentSessionId.value)
        if (!responseOk(response)) {
          toast.showErrorToast(response.msg)
          return
        }
        resetPreviewData()
        await fetchSessions()
        refreshRows()
        toast.showSuccessToast('预排草案已废弃')
      } finally {
        discardLoading.value = false
      }
    },
  })
}
async function handleMoldPickerChange(event) {
  const value = moldPickerLabels.value[Number(event.detail.value)]
  selectedMold.value = value === '全部模具' ? '' : value
  selectedOrder.value = ''
  selectedPart.value = ''
  parts.value = []
  resetPreviewData()
  refreshRows()
}
async function handleOrderPickerChange(event) {
  if (!orderPickerRows.value.length) {
    toast.showToast(orderEmptyText.value)
    return
  }
  const row = orderPickerRows.value[Number(event.detail.value)]
  await selectOrder(row)
}
async function selectOrder(row) {
  if (!row?.value) return
  selectedOrder.value = row?.value || ''
  selectedPart.value = ''
  partSearch.value = ''
  resetPreviewData()
  await fetchParts(selectedOrder.value)
  const record = selectedOrderRecord.value
  if (record?.material_status) materialStatus.value = normalizeMaterialStatus(record.material_status)
  await fetchSessions()
  activeTab.value = selectedOrder.value === ALL_ORDER_VALUE ? 'tasks' : 'history'
  refreshRows()
  closeOrderPopup()
  if (canRecommend.value) await fetchRecommendation()
}
async function handlePartPickerChange(event) {
  const row = partPickerRows.value[Number(event.detail.value)]
  await selectPart(row)
}
async function selectPart(row) {
  selectedPart.value = row?.value || ''
  resetPreviewData()
  await fetchSessions()
  refreshRows()
  closePartPopup()
  if (canRecommend.value) await fetchRecommendation()
}
function openOrderPopup() {
  orderPopup.value?.open()
  if (!orders.value.length && !ordersLoading.value) fetchOrders()
}
function closeOrderPopup() {
  orderPopup.value?.close()
}
function openPartPopup() {
  if (!canPickPart.value) {
    toast.showToast('请先选择订单')
    return
  }
  partPopup.value?.open()
}
function closePartPopup() {
  partPopup.value?.close()
}
function openDateTimePopup(field) {
  activeDateTimeField.value = field
  const current = dateTimeFieldValue(field)
  const now = nowDateTimeParts()
  dateTimeDraftDate.value = datePickerValue(current) || now.date
  dateTimeDraftTime.value = current ? timePickerValue(current) : now.time
  dateTimeDraftSecond.value = formatDateTimeText(current).match(/\d{2}:\d{2}:(\d{2})/)?.[1] || now.second
  dateTimePopup.value?.open()
}
function closeDateTimePopup() {
  dateTimePopup.value?.close()
}
function handleDateTimeDraftDateChange(event) {
  dateTimeDraftDate.value = event.detail?.value || ''
}
function handleDateTimeDraftTimeChange(event) {
  dateTimeDraftTime.value = event.detail?.value || '00:00'
}
function clearDateTimeValue() {
  setDateTimeFieldValue(activeDateTimeField.value, '')
  closeDateTimePopup()
}
function confirmDateTimeValue() {
  if (!dateTimeDraftDate.value) {
    toast.showToast('请先选择日期')
    return
  }
  const date = dateTimeDraftDate.value
  const time = dateTimeDraftTime.value || '00:00'
  const second = dateTimeDraftSecond.value || '00'
  setDateTimeFieldValue(activeDateTimeField.value, `${date}T${time}:${second}`)
  closeDateTimePopup()
}
async function handleHistoryStatusChange(event) {
  const row = historyStatusOptions[Number(event.detail.value)]
  historyStatusFilter.value = row?.value || 'active'
  await fetchSessions()
  refreshRows()
}
async function refreshSection(value) {
  loading.value = true
  try {
    if (value === 'history') {
      await fetchSessions()
      toast.showSuccessToast('历史预案已刷新')
      return
    }
    if (currentSessionId.value) {
      await loadSession(currentSessionId.value, true)
      toast.showSuccessToast('预排结果已刷新')
      return
    }
    toast.showToast('请先生成或加载预排产结果')
  } finally {
    loading.value = false
  }
}
function setScheduleMode(value) {
  if (materialStatus.value === 'arrived' && value !== 'forward') {
    toast.showToast('已到料状态使用正排')
    scheduleMode.value = 'forward'
    return
  }
  scheduleMode.value = value
}
function rowKey(item, index, tab = activeTab.value) {
  return `${tab}-${item.batch_row_key || item.operation_key || item.operation_id || item.suggestion_id || item.session_id || index}`
}
function rowTitle(item = {}, tab = activeTab.value) {
  if (tab === 'history' || item.session_id) return item.session_code || item.session_id || '历史预案'
  if (tab === 'diffs' || item.diff_type) return item.operation || item.operation_name || item.operation_id || item.operation_key || '差异记录'
  if (tab === 'outsource') return item.target_name || item.target_code || '委外建议'
  if (tab === 'hours') return item.operation || item.operation_key || '工时测算'
  if (tab === 'resources') return item.operation || item.operation_key || '候选资源'
  return item.operation || item.operation_name || item.operation_key || '预排工序'
}
function rowSubtitle(item = {}, tab = activeTab.value) {
  if (tab === 'history' || item.session_id) return `${modeText(item.schedule_mode)} · ${riskLevelText(item.risk_level)} · ${dateText(item.created_at)}`
  if (tab === 'diffs' || item.diff_type) return diffTypeText(item.diff_type)
  if (tab === 'outsource') return suggestionTargetText(item.target_type)
  if (tab === 'hours') return [item.part_name, item.process_type].filter(Boolean).join(' · ') || '工时测算'
  if (tab === 'resources') return [item.part_name, item.process_type].filter(Boolean).join(' · ') || candidateText(item.candidates)
  return [item.face_name || '按工序汇总', item.process_type].filter(Boolean).join(' · ')
}
function rowBadgeText(item = {}, tab = activeTab.value) {
  if (tab === 'history' || item.session_id) return modeText(item.schedule_mode).slice(0, 1)
  if (tab === 'diffs' || item.diff_type) return '差'
  if (tab === 'outsource') return '委'
  if (tab === 'hours') return '时'
  if (tab === 'resources') return '资'
  return item.is_outsourced ? '委' : '制'
}
function rowBadgeClass(item = {}, tab = activeTab.value) {
  if (tab === 'diffs' || item.diff_type) return 'row-badge badge-warning'
  if (tab === 'outsource' || item.is_outsourced) return 'row-badge badge-danger'
  if (tab === 'hours' || tab === 'resources') return 'row-badge badge-success'
  return 'row-badge badge-primary'
}
function diffTypeText(value) {
  return { added: '新增', removed: '移除', moved: '时间移动', resource_changed: '机台变化', delay_changed: '延期变化' }[value] || displayText(value)
}
function impactText(value) { return { high: '高影响', medium: '中影响', low: '低影响' }[value] || displayText(value) }
function suggestionTargetText(value) { return { operation: '工序', part: '零件' }[value] || displayText(value) }
function sessionStatusText(value) { return { active: '未废弃', draft: '草案', reviewed: '已评审', discarded: '已废弃' }[trimText(value)] || displayText(value) }
function lockText(item = {}) { return item.locked || item.is_locked || item.locked_operation ? '锁定' : '可重排' }
function outsourcedText(item = {}) { return item.is_outsourced ? '委外' : '自制' }
function boolText(value) { return value ? '是' : '否' }
function candidateText(candidates) {
  const count = Array.isArray(candidates) ? candidates.length : 0
  return count ? `${count} 个候选资源` : '暂无候选资源'
}
function visibleCandidateText(candidates, limit = 3) {
  if (!Array.isArray(candidates) || !candidates.length) return '暂无候选'
  const visible = candidates.slice(0, limit).map((item) => item.machine || item.resource_id || item.name || item).join(' / ')
  const hidden = candidates.length > limit ? ` 等 ${candidates.length} 个` : ''
  return `${visible}${hidden}`
}
function outsourceSuggestionText(item = {}) {
  const suggestion = item.suggest_outsource || item.outsource_suggestion || item.outsource_reason
  if (typeof suggestion === 'string') return suggestion
  if (suggestion && typeof suggestion === 'object') return suggestion.reason || suggestion.summary || JSON.stringify(suggestion)
  return item.is_outsourced ? '已委外' : '-'
}
function rowPreviewItems(item = {}, tab = activeTab.value) {
  if (tab === 'history' || item.session_id) {
    return [
      { label: '会话', value: item.session_code || item.session_id, wide: true },
      { label: '范围', value: item.scope_label || item.scope_display_name },
      { label: '模式', value: modeText(item.schedule_mode) },
      { label: '预排粒度', value: granularityText(item.preplan_granularity) },
      { label: '实际求解', value: item.summary?.solver_execution?.actual_mode === 'enhanced' || item.solver_mode === 'enhanced' ? '增强求解器' : '基础预排' },
      { label: '风险', value: riskLevelText(item.risk_level) },
      { label: '延期工序', value: item.delayed_count },
      { label: '创建时间', value: dateText(item.created_at) },
      { label: '状态', value: sessionStatusText(item.status) },
    ].filter((field) => trimText(field.value) && field.value !== '-')
  }
  if (tab === 'diffs' || item.diff_type) {
    return [
      { label: '工序', value: item.operation_id || item.operation || item.operation_name, wide: true },
      { label: '差异类型', value: diffTypeText(item.diff_type) },
      { label: '影响等级', value: impactText(item.impact_level) },
      { label: '差异摘要', value: item.summary, wide: true },
      { label: '正式计划', value: formatDiffState(item.before_value), wide: true },
      { label: '预排结果', value: formatDiffState(item.after_value), wide: true },
      { label: '算法原因', value: item.impact_reason, wide: true },
    ].filter((field) => trimText(field.value) && field.value !== '-')
  }
  if (tab === 'outsource') {
    return [
      { label: '建议级别', value: suggestionTargetText(item.target_type) },
      { label: '目标', value: item.target_name || item.target_code, wide: true },
      { label: '内部推荐设备', value: item.recommended_resource_id },
      { label: '目标时间窗', value: `${dateText(item.target_window_start)} - ${dateText(item.target_window_end)}`, wide: true },
      { label: '内部有无空档', value: boolText(item.has_internal_slot_in_target_window) },
      { label: '委外前延期(h)', value: formatDelay(item.delay_hours_before) },
      { label: '内部优化后延期(h)', value: formatDelay(item.delay_hours_after_internal) },
      { label: '委外后预计延期(h)', value: formatDelay(item.estimated_delay_hours_after_outsource) },
      { label: '委外收益(h)', value: formatDelay(item.gain_vs_internal_hours) },
      { label: '原因', value: item.reason, wide: true },
    ].filter((field) => trimText(field.value) && !String(field.value).includes('- -'))
  }
  if (tab === 'hours') {
    return [
      { label: '工序', value: item.operation, wide: true },
      { label: '零件', value: item.part_name },
      { label: '工艺', value: item.process_type },
      { label: '基础工时(h)', value: item.base_hour },
      { label: '预计工时', value: formatHours(item.estimated_hours) },
    ].filter((field) => trimText(field.value) && field.value !== '-')
  }
  if (tab === 'resources') {
    return [
      { label: '工序', value: item.operation, wide: true },
      { label: '零件', value: item.part_name },
      { label: '工艺', value: item.process_type },
      { label: '候选资源', value: visibleCandidateText(item.candidates, 10), wide: true },
    ].filter((field) => trimText(field.value) && field.value !== '暂无候选')
  }
  const common = [
    { label: '工序', value: item.operation || item.operation_name, wide: true },
    { label: '零件', value: item.part_name },
    { label: '面别', value: item.face_name || '按工序汇总' },
    { label: '工艺', value: item.process_type },
    { label: '人员', value: item.recommended_worker_display },
    { label: '开始', value: dateText(item.startdate) },
    { label: '结束', value: dateText(item.enddate) },
    { label: '风险', value: riskLevelText(item.risk_level || item.delivery_risk) },
    { label: '未排原因', value: item.unscheduled_reason, wide: true },
    { label: '锁定', value: lockText(item) },
    { label: '类型', value: outsourcedText(item) },
  ]
  const contextMode = tab === 'tasks' && detailTab.value === 'history'
    ? historyDetailSession.value?.schedule_mode
    : currentSession.value?.schedule_mode
  const modeFields = contextMode === 'forward'
    ? [
    { label: '延期', value: formatDelay(item.delay_hours) },
      { label: '预排设备', value: item.recommended_resource_id || item.resource_id },
      { label: '候选资源', value: visibleCandidateText(item.candidate_resources, 10), wide: true },
      { label: '委外建议', value: outsourceSuggestionText(item), wide: true },
    ]
    : [
      { label: '最晚到料', value: dateText(item.latest_material_time) },
      { label: '最晚开工', value: dateText(item.latest_start_time) },
    { label: '候选资源', value: visibleCandidateText(item.candidate_resources, 10), wide: true },
    ]
  return [...common, ...modeFields].filter((field) => trimText(field.value) && field.value !== '-' && field.value !== '暂无候选')
}
function buildDetailItems(item = {}, tab = activeTab.value) {
  if (tab === 'history' || item.session_id) {
    return [
      { label: '会话', value: item.session_code || item.session_id },
      { label: '模式', value: modeText(item.schedule_mode) },
      { label: '风险', value: riskLevelText(item.risk_level) },
      { label: '创建时间', value: dateText(item.created_at) },
      { label: '范围', value: item.scope_label || item.scope_display_name },
      { label: '状态', value: sessionStatusText(item.status) },
      { label: '摘要', value: item.summary?.core_message || item.summary_text, wide: true },
    ]
  }
  if (tab === 'diffs' || item.diff_type) {
    return [
      { label: '工序', value: rowTitle(item) },
      { label: '差异类型', value: diffTypeText(item.diff_type) },
      { label: '影响等级', value: impactText(item.impact_level) },
      { label: '影响原因', value: item.impact_reason || item.summary, wide: true },
      { label: '正式计划', value: formatDiffState(item.before_value), wide: true },
      { label: '预排结果', value: formatDiffState(item.after_value), wide: true },
    ]
  }
  if (tab === 'outsource') {
    return [
      { label: '目标', value: item.target_name || item.target_code },
      { label: '建议级别', value: suggestionTargetText(item.target_type) },
      { label: '推荐设备', value: item.recommended_resource_id },
      { label: '目标窗口', value: `${dateText(item.target_window_start)} - ${dateText(item.target_window_end)}` },
      { label: '委外收益', value: formatDelay(item.gain_vs_internal_hours) },
      { label: '原因', value: item.reason, wide: true },
    ]
  }
  if (tab === 'hours') {
    return [
      { label: '工单', value: item.order_name },
      { label: '零件', value: item.part_name },
      { label: '工序', value: item.operation },
      { label: '工艺', value: item.process_type },
      { label: '基础工时', value: formatHours(item.base_hour) },
      { label: '预计工时', value: formatHours(item.estimated_hours) },
    ]
  }
  if (tab === 'resources') {
    return [
      { label: '工单', value: item.order_name },
      { label: '零件', value: item.part_name },
      { label: '工序', value: item.operation },
      { label: '工艺', value: item.process_type },
      { label: '候选资源', value: visibleCandidateText(item.candidates), wide: true },
    ]
  }
  return [
    { label: '工单', value: item.order_name },
    { label: '零件', value: item.part_name },
    { label: '工序', value: rowTitle(item) },
    { label: '工艺', value: item.process_type },
    { label: '机台', value: item.resource_id || item.recommended_resource_id },
    { label: '人员', value: item.recommended_worker_display },
    { label: '开始', value: dateText(item.startdate) },
    { label: '结束', value: dateText(item.enddate) },
    { label: '最晚到料', value: dateText(item.latest_material_time) },
    { label: '最晚开工', value: dateText(item.latest_start_time) },
    { label: '延期', value: formatDelay(item.delay_hours) },
    { label: '候选资源', value: visibleCandidateText(item.candidate_resources), wide: true },
    { label: '建议', value: item.recommended_resource_reason || item.reason, wide: true },
  ]
}
function formatDiffState(value) {
  if (!value) return '-'
  if (typeof value === 'string') return value
  return Object.keys(value).map((key) => `${key}: ${value[key] || '-'}`).join('；')
}
function openGanttWithSession() {
  if (!currentSessionId.value) {
    toast.showToast('请先生成或加载预排产结果')
    return
  }
  const record = selectedOrderRecord.value || currentSession.value || {}
  const query = {
    order: currentSession.value?.order_name || selectedOrder.value,
    project: record.project_code || currentSession.value?.project_code || '',
    mold: record.mold_code || currentSession.value?.mold_code || selectedMold.value,
    part: currentSession.value?.scope_type === 'part' ? (currentSession.value?.part_name || selectedPart.value) : selectedPart.value,
    preplan_session: currentSessionId.value,
  }
  const search = Object.keys(query)
    .filter((key) => trimText(query[key]))
    .map((key) => `${key}=${encodeURIComponent(query[key])}`)
    .join('&')
  uni.navigateTo({ url: `/pages/scheduling/planning/gantt/index${search ? `?${search}` : ''}` })
}
function openGanttWithHistory(item = {}) {
  const sessionId = item.session_id || currentSessionId.value
  if (!sessionId) {
    toast.showToast('请选择历史预案')
    return
  }
  const record = selectedOrderRecord.value || {}
  const query = {
    order: item.order_name || selectedOrder.value,
    project: record.project_code || item.project_code || '',
    mold: record.mold_code || item.mold_code || selectedMold.value,
    part: item.scope_type === 'part' ? (item.part_name || selectedPart.value) : selectedPart.value,
    preplan_session: sessionId,
  }
  const search = Object.keys(query)
    .filter((key) => trimText(query[key]))
    .map((key) => `${key}=${encodeURIComponent(query[key])}`)
    .join('&')
  uni.navigateTo({ url: `/pages/scheduling/planning/gantt/index${search ? `?${search}` : ''}` })
}
async function openHistoryDetail(item = {}) {
  detailTab.value = 'history'
  detail.value = item || {}
  historyDetailSession.value = item || {}
  historyDetailPreviewSummary.value = item.summary?.core_message || item.summary_text || ''
  historyDetailRiskSummary.value = item.summary || { risk_level: item.risk_level }
  historyDetailTasks.value = []
  historyDetailDiffs.value = []
  historyDetailManHours.value = []
  historyDetailMachineAssignments.value = []
  historyDetailOutsourceSuggestions.value = []
  historyDetailActiveSection.value = 'hours'
  detailPopup.value?.open?.('bottom')

  const sessionId = item.session_id
  if (!sessionId) return
  historyDetailLoading.value = true
  try {
    const response = await schedulingPreplanApi.result(sessionId)
    if (!responseOk(response)) {
      toast.showErrorToast(response.msg)
      return
    }
    applyHistoryDetailData({ ...(response.data || {}), session_id: sessionId })
  } finally {
    historyDetailLoading.value = false
  }
}
function openRowDetail(item, tab = activeTab.value) {
  if ((tab === 'history' || item.session_id) && item.session_id) {
    openHistoryDetail(item)
    return
  }
  detailTab.value = tab
  detail.value = item || {}
  detailPopup.value?.open?.('bottom')
}
function closeRowDetail() { detailPopup.value?.close?.() }

watch(materialStatus, (value) => {
  if (value === 'arrived') scheduleMode.value = 'forward'
})

watch([
  selectedMold,
  selectedOrder,
  selectedPart,
  materialStatus,
  materialEta,
  materialArrivalAt,
  scheduleStart,
  scheduleMode,
  preplanGranularity,
  activeEquipmentRatio,
  enableOutsourceSuggestion,
  respectLockedOperations,
  respectNowBoundary,
  currentSessionId,
  historyStatusFilter,
], persistWorkspaceContext)

onLoad(async (query = {}) => {
  initialized.value = await authGuard(['scheduling:preplan:query', 'scheduling:preplan:preview', 'scheduling:smart:list'])
  if (!initialized.value) return
  await fetchOrders()
  await restoreWorkspaceContext(query)
  loaded.value = true
  refreshRows()
})

onShow(() => {
  if (initialized.value && loaded.value) refreshRows()
})

onUnload(() => {
  clearPreviewTaskTimer()
})
</script>

<style scoped>
.page { width:100vw; height:calc(100vh - var(--window-top)); min-height:0; background:#f5f7fb; overflow:hidden; box-sizing:border-box; }
.page-scroll { width:100%; height:100%; min-height:0; background:#f5f7fb; overflow-y:auto; -webkit-overflow-scrolling:touch; box-sizing:border-box; }
.page-content { min-height:100%; background:#f5f7fb; box-sizing:border-box; }
.page-paging { background:#f5f7fb; }
.top-panel { padding:24rpx 28rpx 12rpx; }
.summary-card,.selector-card,.mode-card,.rules-card,.result-card,.progress-card,.result-section-card,.row-card,.state-card,.warning-card { background:#fff; border:2rpx solid #e3e8f0; border-radius:18rpx; box-shadow:0 8rpx 20rpx rgba(15,23,42,.05); }
.summary-card { padding:36rpx 46rpx; }
.summary-main,.row-main { flex:1; min-width:0; }
.page-title { display:block; font-size:40rpx; line-height:1.3; font-weight:900; color:#111827; }
.page-subtitle { display:block; margin-top:18rpx; color:#4b5563; font-size:27rpx; line-height:1.65; }
.hero-tags { margin-top:28rpx; display:flex; flex-wrap:wrap; gap:18rpx; }
.hero-tag { height:44rpx; padding:0 16rpx; border-radius:6rpx; font-size:22rpx; line-height:42rpx; font-weight:700; box-sizing:border-box; }
.hero-tag.blue { background:#eff6ff; border:2rpx solid #bfdbfe; color:#1677ff; }
.hero-tag.green { background:#f0fdf4; border:2rpx solid #bbf7d0; color:#52c41a; }
.hero-tag.gold { background:#fffbeb; border:2rpx solid #fde68a; color:#d97706; }
.selector-card,.mode-card,.rules-card,.result-card,.progress-card,.result-section-card { margin-top:28rpx; padding:0; overflow:hidden; }
.mode-card,.rules-card { background:#fff; }
.selector-head,.result-head,.progress-head,.progress-meta,.row-head,.action-row,.mode-row,.tab-row,.popup-head,.coverage-row,.switch-line { display:flex; }
.selector-head,.result-head { align-items:flex-start; justify-content:space-between; gap:16rpx; padding:34rpx 46rpx 28rpx; border-bottom:2rpx solid #eef2f7; }
.progress-head { padding:34rpx 46rpx 0; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#111827; }
.section-title.small { font-size:26rpx; }
.section-tip,.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
button::after { border:0; }
.ghost-btn,.primary-btn,.soft-btn,.popup-close,.mode-chip,.tab-chip,.selector-button,.selector-option { margin:0; padding:0; border:0; }
.field-block { margin:24rpx 46rpx 0; }
.field-block:first-of-type { margin-top:36rpx; }
.field-block:last-child { margin-bottom:36rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:0; font-weight:900; }
.field-tip { display:block; margin-top:10rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.picker-field { width:100%; min-height:64rpx; padding:0 22rpx; border-radius:10rpx; background:#fff; border:2rpx solid #d9e2ec; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.selector-button { text-align:left; line-height:1.2; }
.selector-button::after,.selector-option::after { border:0; }
.picker-field.disabled { opacity:.62; background:#f1f5f9; }
.picker-field > text { flex:1; min-width:0; color:#111827; font-size:25rpx; font-weight:500; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-field.placeholder > text { color:#c4ccd6; }
.date-field :deep(.uni-icons) { color:#c4ccd6; }
.picker-field :deep(.uni-icons) { flex:0 0 auto; margin-left:auto; }
.datetime-picker-grid { display:grid; grid-template-columns:1fr 190rpx; gap:12rpx; }
.datetime-picker-grid picker { min-width:0; }
.datetime-popup { min-height:330rpx; }
.datetime-actions { margin-top:26rpx; display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.datetime-action { height:68rpx; border-radius:14rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.mode-row,.tab-row { gap:12rpx; margin:28rpx 46rpx 0; overflow-x:auto; }
.mode-row.compact { margin-top:0; }
.mode-chip { flex-shrink:0; height:64rpx; min-width:118rpx; padding:0 28rpx; border-radius:10rpx; background:#fff; border:2rpx solid #d9e2ec; color:#111827; font-size:26rpx; font-weight:900; }
.mode-chip.active { background:#1677ff; border-color:#1677ff; color:#fff; }
.tab-chip { flex-shrink:0; height:58rpx; padding:0 24rpx; border-radius:999rpx; background:#fff; border:2rpx solid #dbe5f1; color:#475569; font-size:23rpx; font-weight:900; }
.tab-chip.active { background:#eff6ff; border-color:#93c5fd; color:#2563eb; }
.result-card-grid { margin:28rpx 46rpx 36rpx; display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.result-type-card { min-height:116rpx; margin:0; padding:18rpx; border:2rpx solid #dbe5f1; border-radius:12rpx; background:#fff; display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; text-align:left; box-sizing:border-box; }
.result-type-card.active { border-color:#93c5fd; background:#eff6ff; }
.result-type-card view { flex:1; min-width:0; }
.result-type-title { display:block; color:#111827; font-size:24rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.result-type-desc { display:block; margin-top:8rpx; color:#64748b; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.result-type-count { flex-shrink:0; min-width:42rpx; height:34rpx; padding:0 10rpx; border-radius:999rpx; background:#f1f5f9; color:#475569; font-size:20rpx; line-height:34rpx; font-weight:900; text-align:center; box-sizing:border-box; }
.result-type-card.active .result-type-title,.result-type-card.active .result-type-count { color:#1677ff; }
.result-type-card.active .result-type-count { background:#dbeafe; }
.result-section-list { display:block; }
.result-section-card { background:#fff; }
.result-section-head { min-height:96rpx; padding:34rpx 46rpx 28rpx; border-bottom:2rpx solid #eef2f7; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.result-section-head > view:first-child { flex:1; min-width:0; }
.result-section-title { display:block; color:#111827; font-size:25rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.result-section-desc { display:block; margin-top:6rpx; color:#64748b; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.result-section-actions { flex-shrink:0; display:flex; align-items:center; gap:10rpx; }
.result-section-count { flex-shrink:0; min-width:46rpx; height:36rpx; padding:0 10rpx; border-radius:999rpx; background:#eff6ff; color:#1677ff; font-size:20rpx; line-height:36rpx; font-weight:900; text-align:center; box-sizing:border-box; }
.history-status-picker { height:44rpx; min-width:132rpx; padding:0 12rpx; border:2rpx solid #dbe5f1; border-radius:8rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:8rpx; box-sizing:border-box; }
.history-status-picker text { color:#0f172a; font-size:21rpx; line-height:40rpx; font-weight:800; }
.result-refresh-btn { width:auto; height:44rpx; min-height:44rpx; margin:0; padding:0 14rpx; border:2rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#1677ff; font-size:21rpx; line-height:40rpx; font-weight:900; box-sizing:border-box; }
.result-refresh-btn[disabled] { opacity:.5; }
.section-empty { min-height:190rpx; padding:32rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:16rpx; box-sizing:border-box; }
.section-empty text { color:#94a3b8; font-size:23rpx; }
.empty-list-icon { width:84rpx; height:84rpx; border-radius:18rpx; background:#f1f5f9; border:2rpx solid #e2e8f0; display:flex; flex-direction:column; justify-content:center; gap:9rpx; padding:0 18rpx; box-sizing:border-box; }
.empty-list-line { width:38rpx; height:6rpx; border-radius:999rpx; background:#cbd5e1; }
.empty-list-line.long { width:48rpx; }
.empty-list-line.short { width:28rpx; }
.section-row-list { padding:18rpx 46rpx 36rpx; display:grid; gap:12rpx; }
.identity-grid { display:grid; grid-template-columns:1fr 1fr; gap:0; margin:24rpx 46rpx 36rpx; border:2rpx solid #eef2f7; border-radius:12rpx; overflow:hidden; background:#fff; }
.identity-item { min-width:0; padding:16rpx; background:#fff; border:0; border-right:2rpx solid #eef2f7; border-bottom:2rpx solid #eef2f7; box-sizing:border-box; }
.identity-item:nth-child(2n) { border-right:0; }
.identity-item:nth-last-child(-n + 2) { border-bottom:0; }
.identity-item text:first-child { display:block; color:#64748b; font-size:21rpx; font-weight:800; }
.identity-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-order-summary { margin-top:18rpx; padding:16rpx 18rpx; border-radius:16rpx; background:#f1f5f9; border:2rpx solid #e2e8f0; }
.preplan-order-summary text { display:block; color:#475569; font-size:23rpx; line-height:1.45; font-weight:800; }
.preplan-order-summary text + text { margin-top:4rpx; color:#2563eb; }
.empty-order-placeholder { min-height:210rpx; margin-top:18rpx; border:2rpx dashed #bfdbfe; border-radius:20rpx; background:#f8fbff; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:24rpx; box-sizing:border-box; }
.placeholder-title { display:block; margin-top:12rpx; color:#0f172a; font-size:27rpx; font-weight:900; }
.placeholder-desc { display:block; margin-top:10rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.switch-list { margin:28rpx 46rpx 36rpx; border-radius:10rpx; overflow:hidden; border:2rpx solid #dbe5f1; background:#fff; }
.switch-line { min-height:82rpx; padding:0 18rpx; align-items:center; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.switch-line + .switch-line { border-top:2rpx solid #eef2f7; }
.switch-line text { flex:1; min-width:0; color:#334155; font-size:24rpx; font-weight:900; }
.notice-card { margin:24rpx 46rpx 0; padding:24rpx; border:2rpx solid #91caff; border-radius:10rpx; background:#e6f4ff; display:grid; grid-template-columns:auto 1fr; column-gap:14rpx; row-gap:8rpx; align-items:start; }
.notice-card.info { border-color:#91caff; background:#e6f4ff; }
.notice-card.warning { border-color:#ffd666; background:#fffbe6; }
.notice-card.success { border-color:#b7eb8f; background:#f6ffed; }
.notice-title { display:block; color:#111827; font-size:26rpx; line-height:1.35; font-weight:800; }
.notice-desc { display:block; grid-column:2; color:#334155; font-size:24rpx; line-height:1.65; }
.summary-alert-card { margin:24rpx 46rpx 0; padding:18rpx 20rpx; border:2rpx solid #ffd666; border-radius:10rpx; background:#fffbe6; display:grid; grid-template-columns:auto 1fr; gap:12rpx; align-items:start; box-sizing:border-box; }
.summary-alert-card.warning { border-color:#ffd666; background:#fffbe6; }
.summary-alert-card > text,.summary-alert-title { display:block; color:#0f172a; font-size:23rpx; line-height:1.45; font-weight:800; word-break:break-word; }
.summary-alert-desc { display:block; margin-top:6rpx; color:#334155; font-size:22rpx; line-height:1.45; word-break:break-word; }
.warning-card { margin:24rpx 46rpx 0; padding:20rpx 24rpx; background:#fffbe6; border:2rpx solid #ffd666; border-radius:10rpx; }
.warning-card text { display:block; color:#c2410c; font-size:22rpx; line-height:1.45; font-weight:800; }
.progress-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.progress-status { flex-shrink:0; min-width:82rpx; height:42rpx; padding:0 12rpx; border-radius:999rpx; font-size:20rpx; line-height:42rpx; font-weight:900; text-align:center; box-sizing:border-box; }
.progress-status.processing { background:#eff6ff; color:#2563eb; }
.progress-status.success { background:#ecfdf5; color:#16a34a; }
.progress-status.danger { background:#fef2f2; color:#dc2626; }
.progress-track { height:14rpx; margin:22rpx 46rpx 0; border-radius:999rpx; background:#dbeafe; overflow:hidden; }
.progress-fill { height:100%; border-radius:999rpx; background:#2563eb; transition:width .2s ease; }
.progress-meta { margin:12rpx 46rpx 0; align-items:center; justify-content:space-between; gap:16rpx; }
.progress-meta text,.progress-current { color:#475569; font-size:22rpx; font-weight:800; }
.progress-current { display:block; margin:8rpx 46rpx 0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.progress-error { display:block; margin:8rpx 46rpx 32rpx; color:#dc2626; font-size:21rpx; line-height:1.35; }
.action-row { gap:14rpx; margin:24rpx 46rpx 0; }
.action-row:last-child { margin-bottom:36rpx; }
.action-btn { flex:1; min-height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; line-height:1.25; }
.primary-btn { background:#2563eb; color:#fff; }
.soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn[disabled],.soft-btn[disabled],.ghost-btn[disabled] { opacity:.55; }
.risk-badge { flex-shrink:0; max-width:150rpx; min-height:44rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.risk-badge text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.risk-high { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.risk-medium { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.risk-low { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin:24rpx 46rpx 0; padding-top:18rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide,.detail-item.wide { grid-column:1 / -1; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; word-break:break-word; }
.summary-mini-grid { display:grid; gap:18rpx; margin:24rpx 46rpx 36rpx; }
.summary-mini-card { padding:24rpx; border:2rpx solid #e3e8f0; border-radius:18rpx; box-sizing:border-box; }
.summary-mini-card.primary { background:#e6f4ff; border-color:#bfdbfe; }
.summary-mini-card.secondary { background:#fffbe6; border-color:#fde68a; }
.summary-mini-card.tertiary { background:#f6ffed; border-color:#d9f7be; }
.summary-mini-title { display:block; color:#475569; font-size:23rpx; line-height:1.35; font-weight:800; }
.summary-mini-value { display:block; margin-top:14rpx; color:#0f172a; font-size:36rpx; line-height:1.25; font-weight:900; word-break:break-word; }
.summary-mini-hint,.summary-mini-meta { display:block; margin-top:12rpx; color:#334155; font-size:22rpx; line-height:1.45; word-break:break-word; }
.coverage-list { margin-top:14rpx; padding-top:0; border-top:0; }
.coverage-row { justify-content:space-between; gap:16rpx; padding:8rpx 0; }
.coverage-row + .coverage-row { border-top:2rpx solid rgba(15,23,42,.06); }
.coverage-row text { color:#475569; font-size:22rpx; line-height:1.4; word-break:break-word; }
.coverage-row text:first-child { flex:1; min-width:0; }
.coverage-row text:last-child { flex-shrink:0; text-align:right; }
.coverage-empty { min-height:96rpx; display:flex; align-items:center; justify-content:center; }
.coverage-empty text { color:#94a3b8; font-size:22rpx; }
.row-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.row-card { padding:22rpx; }
.row-card.compact { padding:18rpx; border-radius:12rpx; box-shadow:none; }
.row-head { align-items:center; gap:12rpx; }
.row-badge { width:58rpx; height:58rpx; border-radius:18rpx; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.row-badge text { font-size:24rpx; font-weight:900; }
.badge-primary { background:#eff6ff; color:#2563eb; }
.badge-warning { background:#fff7ed; color:#f97316; }
.badge-danger { background:#fef2f2; color:#dc2626; }
.badge-success { background:#ecfdf5; color:#16a34a; }
.row-main { flex:1; min-width:0; }
.row-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.row-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.45; word-break:break-word; }
.row-detail-preview { margin-top:16rpx; padding-top:14rpx; border-top:2rpx solid #eef2f7; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.row-detail-field { min-width:0; padding:12rpx; border-radius:10rpx; background:#f8fafc; box-sizing:border-box; }
.row-detail-field.wide { grid-column:1 / -1; }
.row-detail-field text:first-child { display:block; color:#64748b; font-size:20rpx; line-height:1.35; font-weight:800; }
.row-detail-field text:last-child { display:block; margin-top:6rpx; color:#0f172a; font-size:22rpx; line-height:1.45; word-break:break-word; }
.history-row-actions { margin-top:14rpx; padding-top:14rpx; border-top:2rpx solid #eef2f7; display:flex; justify-content:flex-end; gap:12rpx; }
.history-row-btn { width:auto; min-width:132rpx; height:54rpx; min-height:54rpx; padding:0 18rpx; border-radius:10rpx; display:flex; align-items:center; justify-content:center; font-size:22rpx; line-height:52rpx; font-weight:900; box-sizing:border-box; }
.state-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.selector-popup { min-height:58vh; }
.selector-search { height:72rpx; padding:0 18rpx; border:2rpx solid #dbe5f1; border-radius:12rpx; display:flex; align-items:center; gap:12rpx; background:#f8fafc; box-sizing:border-box; }
.selector-search input { flex:1; min-width:0; height:68rpx; color:#111827; font-size:25rpx; }
.selector-scroll { max-height:48vh; margin-top:18rpx; }
.selector-empty { min-height:220rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.selector-option { width:100%; min-height:82rpx; padding:0 18rpx; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; text-align:left; box-sizing:border-box; }
.selector-option + .selector-option { margin-top:8rpx; }
.selector-option.active { background:#eff6ff; }
.selector-option text { flex:1; min-width:0; color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selector-option.active text { color:#1677ff; }
.detail-panel { min-height:62vh; }
.detail-scroll { max-height:54vh; }
.history-detail-scroll { max-height:58vh; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.history-summary-alert { margin:0 12rpx 18rpx; padding:18rpx 20rpx; border:2rpx solid #ffd666; border-radius:10rpx; background:#fffbe6; display:grid; grid-template-columns:auto 1fr; gap:12rpx; align-items:start; box-sizing:border-box; }
.history-summary-alert text { color:#0f172a; font-size:23rpx; line-height:1.45; font-weight:800; word-break:break-word; }
.history-meta-grid { margin:0 12rpx 18rpx; display:grid; grid-template-columns:1fr 1fr; border:2rpx solid #eef2f7; border-radius:12rpx; overflow:hidden; background:#fff; }
.history-meta-item { min-width:0; padding:16rpx; border-right:2rpx solid #eef2f7; border-bottom:2rpx solid #eef2f7; box-sizing:border-box; }
.history-meta-item:nth-child(2n) { border-right:0; }
.history-meta-item:nth-last-child(-n + 2) { border-bottom:0; }
.history-meta-item text:first-child { display:block; color:#64748b; font-size:21rpx; line-height:1.35; font-weight:800; }
.history-meta-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:23rpx; line-height:1.4; font-weight:800; word-break:break-word; }
.history-section-tabs { margin:0 12rpx 18rpx; display:flex; gap:10rpx; overflow-x:auto; padding-bottom:4rpx; }
.history-tab { flex-shrink:0; width:auto; min-width:132rpx; height:56rpx; min-height:56rpx; padding:0 16rpx; border-radius:10rpx; border:2rpx solid #dbe5f1; background:#fff; color:#334155; font-size:22rpx; line-height:52rpx; font-weight:900; box-sizing:border-box; }
.history-tab.active { border-color:#1677ff; background:#eff6ff; color:#1677ff; }
.history-detail-list { padding:0 12rpx 12rpx; display:grid; gap:12rpx; }
.section-empty.compact { min-height:220rpx; margin:0 12rpx; }
.detail-actions { padding:18rpx 0 0; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-action-btn { min-height:64rpx; border-radius:12rpx; display:flex; align-items:center; justify-content:center; font-size:23rpx; line-height:1.25; font-weight:900; box-sizing:border-box; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
