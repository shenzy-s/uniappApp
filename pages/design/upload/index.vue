<template>
  <view class="page">
    <workbench-reminder />
    <scroll-view class="page-scroll" scroll-y :show-scrollbar="false">
      <view class="page-shell">
        <view class="hero-panel">
          <view class="hero-copy">
            <text class="page-title">设计上传</text>
            <text class="page-subtitle">同步电脑端设计管理，上传钢料、五金、备料清单或修图改图图纸</text>
          </view>
          <view class="hero-count">
            <text>{{ summaryCount }}</text>
            <text>{{ sheetType === 'mold_repair' ? '异常' : '条目' }}</text>
          </view>
        </view>

        <view class="top-panel">
          <view class="type-panel">
            <scroll-view class="type-scroll" scroll-x :show-scrollbar="false">
              <view class="type-track">
                <button
                  v-for="(item, index) in sheetTypeOptions"
                  :key="item.value"
                  :class="sheetType === item.value ? 'type-chip active' : 'type-chip'"
                  @click="handleSheetTypeTap(index)"
                >
                  <view class="chip-icon">
                    <text>{{ item.short }}</text>
                  </view>
                  <view class="chip-main">
                    <text>{{ item.tabText }}</text>
                    <text>{{ item.accept }}</text>
                  </view>
                </button>
              </view>
            </scroll-view>

            <view class="upload-row">
              <view class="upload-current">
                <text>{{ currentSheetType.desc }}</text>
                <text>{{ sheetTypeLabel }}</text>
              </view>
              <button class="upload-button" :disabled="uploading" @click="chooseUploadFile">
                <uni-icons :type="uploading ? 'spinner-cycle' : 'cloud-upload'" size="20" color="#ffffff" />
                <text>{{ uploading ? '处理中' : '选择文件' }}</text>
              </button>
            </view>
          </view>

          <view v-if="hasUploadResult" class="result-card">
            <view class="result-head">
              <view class="result-main">
                <text class="result-title">{{ resultTitle }}</text>
                <text class="result-subtitle">{{ resultSubtitle }}</text>
              </view>
              <view :class="resultStatusClass">
                <text>{{ resultStatusText }}</text>
              </view>
            </view>

            <view v-if="sheetType !== 'mold_repair'" class="metric-grid">
              <view v-if="!isStockPrepareSheetType(sheetType)" class="metric-item">
                <text class="metric-value">{{ displayText(currentCard.moldCode) }}</text>
                <text class="metric-label">模具号</text>
              </view>
              <view class="metric-item primary">
                <text class="metric-value">{{ currentCard.previewRows.length }}</text>
                <text class="metric-label">明细</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ currentCard.totalQuantity || 0 }}</text>
                <text class="metric-label">数量</text>
              </view>
            </view>

            <view v-else class="metric-grid repair-metric-grid">
              <view class="metric-item">
                <text class="metric-value">{{ displayText(repairCard.factoryModel) }}</text>
                <text class="metric-label">厂内型号</text>
              </view>
              <view class="metric-item primary">
                <text class="metric-value">{{ repairCard.totalExceptions || 0 }}</text>
                <text class="metric-label">异常</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ repairCard.summaryModify || 0 }}</text>
                <text class="metric-label">修改</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ repairCard.summaryAdd || 0 }}</text>
                <text class="metric-label">新增</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ repairCard.summaryDelete || 0 }}</text>
                <text class="metric-label">删除</text>
              </view>
            </view>

            <view v-if="sheetType === 'mold_repair'" class="notice-box info repair-approval-note">
              <text>上传后仅登记异常；采购或委外订单实际使用该零件时再发起审批。</text>
            </view>
            <view v-if="sheetType === 'mold_repair'" class="repair-approval-summary">
              <view class="repair-approval-head">
                <text class="repair-approval-title">修图审批</text>
                <text :class="repairApprovalStatusClass(repairCard.approvalStatus)">{{ repairApprovalStatusLabel(repairCard.approvalStatus) }}</text>
              </view>
              <text class="repair-approval-meta">{{ repairApprovalNextActionText(repairCard) }}</text>
              <text v-if="repairCard.approvalBatchId" class="repair-approval-meta">当前批次：{{ repairCard.approvalBatchId }}</text>
              <text v-if="repairCard.workflowInstanceId" class="repair-approval-meta">工作流实例：{{ repairCard.workflowInstanceId }}</text>
              <text v-if="repairCard.currentNodeName" class="repair-approval-meta">当前环节：{{ repairCard.currentNodeName }}</text>
              <text v-if="repairCard.baselineRequiredCount || repairCard.baselineMatchedCount" class="repair-approval-meta">
                正式底图：{{ repairCard.baselineMatchedCount }}/{{ repairCard.baselineRequiredCount }} 已匹配
              </text>
              <text v-if="repairCard.baselineMissingParts.length" class="repair-approval-meta repair-approval-warning">
                缺少正式底图：{{ repairCard.baselineMissingParts.join('、') }}
              </text>
              <view v-if="repairCard.approvalBatches.length" class="repair-approval-batches">
                <view v-for="batch in repairCard.approvalBatches" :key="batch.batchId + '-' + batch.batchType" class="repair-approval-batch">
                  <view class="repair-approval-batch-head">
                    <text>{{ repairBatchTypeLabel(batch.batchType) }}</text>
                    <text :class="repairApprovalStatusClass(batch.approvalStatus)">{{ repairApprovalStatusLabel(batch.approvalStatus) }}</text>
                  </view>
                  <text>{{ batch.itemCount }} 项</text>
                  <text v-if="batch.uploadItemCount">本次上传 {{ batch.uploadItemCount }} 项</text>
                  <text v-if="batch.inboundCount">已入库 {{ batch.inboundCount }} 项</text>
                  <text v-if="batch.currentNodeName">当前环节：{{ batch.currentNodeName }}</text>
                  <text v-if="batch.blockedReason">{{ batch.blockedReason }}</text>
                </view>
              </view>
            </view>

            <view v-if="currentCard.duplicateUpload" class="notice-box warning">
              <text>检测到重复上传：{{ displayText(currentCard.duplicateRequestNo, '已有设计上传单') }}</text>
            </view>
            <view v-if="showDrawingProgress" class="drawing-progress-panel">
              <view class="drawing-progress-head">
                <view class="drawing-progress-copy">
                  <text class="drawing-progress-title">{{ drawingProgressStepTitle }}</text>
                  <text class="drawing-progress-description">{{ drawingProgressDescription }}</text>
                </view>
                <text class="drawing-progress-percent">{{ drawingProgressPercent }}%</text>
              </view>
              <view class="drawing-progress-track">
                <view class="drawing-progress-fill" :style="{ width: `${drawingProgressPercent}%` }" />
              </view>
              <scroll-view class="drawing-progress-steps-scroll" scroll-x :show-scrollbar="false">
                <view class="drawing-progress-steps" role="list">
                  <view
                    v-for="(step, index) in DRAWING_PROGRESS_STEPS"
                    :key="step.key"
                    class="drawing-progress-step"
                    :class="`is-${drawingProgressStepState(index)}`"
                    :style="{ flexGrow: step.end - step.start }"
                    role="listitem"
                  >
                    <view class="drawing-progress-step-dot">
                      <text>{{ index + 1 }}</text>
                    </view>
                    <text class="drawing-progress-step-label">{{ step.label }}</text>
                  </view>
                </view>
              </scroll-view>
            </view>
            <view v-if="uploadIssueGroups.length" class="upload-issue-panel">
              <view class="upload-issue-head">
                <view>
                  <text class="upload-issue-title">解析提醒</text>
                  <text class="upload-issue-count">共 {{ uploadIssueCount }} 条</text>
                </view>
                <button v-if="uploadIssueHiddenCount" class="upload-issue-toggle" @click="uploadIssuesExpanded = !uploadIssuesExpanded">
                  {{ uploadIssuesExpanded ? '收起提醒' : `展开全部（还有 ${uploadIssueHiddenCount} 条）` }}
                </button>
              </view>
              <view class="upload-issue-groups">
                <view v-for="group in uploadIssueGroups" :key="group.key" :class="`upload-issue-group upload-issue-group-${group.key}`">
                  <view class="upload-issue-group-head">
                    <text>{{ group.title }}</text>
                    <text>{{ group.items.length }} 条 · {{ group.hint }}</text>
                  </view>
                  <view class="upload-issue-list">
                    <view v-for="message in group.visibleItems" :key="message" class="upload-issue-item">
                      <text>{{ message }}</text>
                      <button v-if="group.key === 'drawing' && canApplyDrawingCorrection(message)" class="drawing-correction-button" @click="handleDrawingCorrection(message)">按图纸修正</button>
                    </view>
                  </view>
                </view>
              </view>
            </view>

            <view v-if="sheetType !== 'mold_repair'" class="config-panel">
              <view class="config-head">
                <text>导入设置</text>
                <text>提交前可调整关键信息</text>
              </view>
              <view class="form-grid">
                <view v-if="!isStockPrepareSheetType(sheetType)" class="field-block">
                  <text class="label">模具号</text>
                  <input
                    v-model="currentCard.moldCode"
                    class="form-input"
                    :disabled="Boolean(currentCard.moldNo)"
                    placeholder="请输入模具号"
                    placeholder-class="input-placeholder"
                  />
                </view>
                <view v-if="!isChangeSubmit" class="field-block">
                  <text class="label">交期 <text class="required-mark">*</text></text>
                  <picker mode="date" :value="currentCard.expectedDate" @change="handleExpectedDateChange">
                    <view class="form-input date-input">
                      <text :class="currentCard.expectedDate ? 'input-value' : 'input-placeholder-text'">
                        {{ currentCard.expectedDate || '请选择交期' }}
                      </text>
                      <uni-icons type="calendar" size="17" color="#64748b" />
                    </view>
                  </picker>
                </view>
                <view class="field-block">
                  <text class="label">总数量</text>
                  <input
                    v-model="currentCard.totalQuantity"
                    class="form-input"
                    type="digit"
                    placeholder="请输入总数量"
                    placeholder-class="input-placeholder"
                  />
                </view>
              </view>
              <view class="choice-grid">
                <view v-if="!isChangeSubmit" class="field-block">
                  <text class="label">类型 <text class="required-mark">*</text></text>
                  <picker :range="orderTypeOptions" range-key="text" :value="orderTypeIndex" :disabled="isStockPrepareSheetType(sheetType)" @change="handleOrderTypeChange">
                    <view class="form-input select-input">
                      <text class="select-input-value">{{ orderTypeLabel }}</text>
                      <uni-icons class="select-input-icon" type="down" size="16" color="#64748b" />
                    </view>
                  </picker>
                </view>
                <view v-else class="field-block">
                  <text class="label">变更类型 <text class="required-mark">*</text></text>
                  <picker :range="changeTypeOptions" range-key="text" :value="changeTypeIndex" @change="handleChangeTypeChange">
                    <view class="form-input select-input">
                      <text class="select-input-value" :class="currentCard.changeType ? 'input-value' : 'input-placeholder-text'">{{ changeTypeLabel }}</text>
                      <uni-icons class="select-input-icon" type="down" size="16" color="#64748b" />
                    </view>
                  </picker>
                </view>
                <view class="field-block">
                  <text class="label">加急状态</text>
                  <picker :range="urgencyOptions" range-key="text" :value="urgencyIndex" @change="handleUrgencyChange">
                    <view class="form-input select-input">
                      <text class="select-input-value">{{ urgencyLabel }}</text>
                      <uni-icons class="select-input-icon" type="down" size="16" color="#64748b" />
                    </view>
                  </picker>
                </view>
                <view v-if="!isChangeSubmit && currentCard.designOrderType === 'repair_other' && !isStockPrepareSheetType(sheetType)" class="field-block full-width">
                  <text class="label">请购原因 <text class="required-mark">*</text></text>
                  <picker :range="purchaseReasonOptions" range-key="text" :value="purchaseReasonIndex" @change="handlePurchaseReasonChange">
                    <view class="form-input select-input">
                      <text class="select-input-value" :class="currentCard.purchaseReason ? 'input-value' : 'input-placeholder-text'">{{ purchaseReasonLabel }}</text>
                      <uni-icons class="select-input-icon" type="down" size="16" color="#64748b" />
                    </view>
                  </picker>
                </view>
                <view v-if="isChangeSubmit && currentCard.changeType === 'PROCESS_ABNORMAL'" class="field-block full-width">
                  <text class="label">异常环节</text>
                  <picker :range="changeSubTypeOptions" range-key="text" :value="changeSubTypeIndex" @change="handleChangeSubTypeChange">
                    <view class="form-input select-input">
                      <text class="select-input-value">{{ changeSubTypeLabel }}</text>
                      <uni-icons class="select-input-icon" type="down" size="16" color="#64748b" />
                    </view>
                  </picker>
                </view>
              </view>
              <view v-if="isChangeSubmit" class="field-block remark-field">
                <text class="label">变更原因 <text class="required-mark">*</text></text>
                <textarea
                  v-model="currentCard.changeReason"
                  class="form-textarea"
                  maxlength="1000"
                  placeholder="请填写变更原因"
                  placeholder-class="input-placeholder"
                />
                <text class="text-count">{{ trimText(currentCard.changeReason).length }}/1000</text>
              </view>
              <view v-else class="field-block remark-field">
                <text class="label">备注</text>
                <textarea
                  v-model="currentCard.remark"
                  class="form-textarea"
                  maxlength="1000"
                  placeholder="请输入备注"
                  placeholder-class="input-placeholder"
                />
                <text class="text-count">{{ trimText(currentCard.remark).length }}/1000</text>
              </view>
            </view>

            <view v-if="currentCard.requestNo || currentCard.statusText" class="notice-box success">
              <text>{{ currentCard.statusText || '已提交' }} {{ currentCard.requestNo }}</text>
            </view>
            <view v-if="currentCard.projectId || currentCard.moldId" class="notice-box info">
              <text>ERP 权威关联：项目 {{ displayText(currentCard.projectNo || currentCard.projectId) }} · 模具 {{ displayText(currentCard.moldNo || currentCard.moldId) }}</text>
            </view>
          </view>
        </view>

        <view class="list-section">
          <view class="list-head">
            <view>
              <text class="section-title">{{ sheetType === 'mold_repair' ? '异常明细' : '解析明细' }}</text>
              <text class="section-tip">{{ previewTipText }}</text>
            </view>
            <view v-if="hasUploadResult" class="sheet-badge">
              <text>{{ sheetTypeLabel }}</text>
            </view>
          </view>
          <view v-if="noDrawingRows.length" class="no-drawing-actions">
            <text>有 {{ noDrawingRows.length }} 条五金明细暂未匹配图纸</text>
            <button class="ghost-btn rematch-btn" :disabled="currentCard.drawingProcessing || currentCard.drawingRematching" @click="rematchNoDrawing">
              {{ currentCard.drawingRematching ? '匹配中...' : '重新匹配无图明细' }}
            </button>
          </view>

          <view v-if="sheetType === 'mold_repair' && visibleRepairRows.length" class="repair-list">
            <view v-for="(item, index) in visibleRepairRows" :key="repairKey(item, index)" class="material-card">
              <view class="row-topline">
                <text class="row-index">#{{ index + 1 }}</text>
                <view class="item-status status-warning">
                  <text>{{ designCodeLabel(item.action || item.changeType || item.change_type, '异常') }}</text>
                </view>
              </view>
              <view class="material-head">
                <view class="material-main">
                  <text class="material-title">{{ displayText(item.partNo || item.part_no || item.partKey || item.part_key, `异常 ${index + 1}`) }}</text>
                  <text class="material-subtitle">{{ displayText(item.summary || item.message || item.reason || item.exceptionReason || item.exception_reason) }}</text>
                </view>
              </view>
              <view class="main-fields quantity-fields">
                <view class="field-cell">
                  <text>旧图数量</text>
                  <text>{{ repairQuantityText(item, 'oldQty', 'old_qty') }}</text>
                </view>
                <view class="field-cell primary">
                  <text>新图数量</text>
                  <text>{{ repairQuantityText(item, 'newQty', 'new_qty') }}</text>
                </view>
                <view class="field-cell">
                  <text>单位</text>
                  <text>{{ repairUnitText(item) }}</text>
                </view>
              </view>

              <view class="repair-quantity-comparison">
                <view class="repair-quantity-comparison-head">
                  <text class="repair-quantity-comparison-title">数量对比</text>
                  <text :class="repairQuantityComparisonStatusClass(item)">
                    {{ repairQuantityComparisonStatus(item) }}
                  </text>
                </view>
                <view class="main-fields quantity-fields repair-quantity-comparison-grid">
                  <view class="field-cell primary">
                    <text>图纸数量</text>
                    <text>{{ repairQuantityText(item, 'newQty', 'new_qty') }}</text>
                  </view>
                  <view :class="repairCostSheetQuantityValue(item) === '' ? 'field-cell pending' : 'field-cell'">
                    <text>核算清单数量</text>
                    <text>{{ repairCostSheetQuantityText(item) }}</text>
                  </view>
                  <view class="field-cell">
                    <text>实际采购订单</text>
                    <text>{{ repairOrderedText(item) }}</text>
                  </view>
                </view>
              </view>

              <view class="main-fields quantity-fields">
                <view class="field-cell">
                  <text>已下单</text>
                  <text>{{ repairOrderedText(item) }}</text>
                </view>
                <view :class="repairShortage(item) > 0 ? 'field-cell warning' : 'field-cell'">
                  <text>缺少</text>
                  <text>{{ numberText(repairShortage(item)) }}</text>
                </view>
                <view class="field-cell">
                  <text>业务来源</text>
                  <text>{{ repairBusinessCategoryLabel(item) }}</text>
                </view>
              </view>

              <view v-if="needsQuantityConfirm(item)" class="repair-confirm">
                <text class="repair-confirm-label">新图数量待人工确认</text>
                <view class="repair-confirm-row">
                  <input
                    v-model="item.quantityDraft"
                    class="steel-quantity-input"
                    type="number"
                    placeholder="新图数量"
                    placeholder-class="input-placeholder"
                  />
                  <button
                    class="primary-btn repair-confirm-btn"
                    :disabled="quantityConfirmingId === String(repairExceptionId(item))"
                    @click="confirmRepairQuantity(item)"
                  >
                    {{ quantityConfirmingId === String(repairExceptionId(item)) ? '确认中...' : '确认' }}
                  </button>
                </view>
              </view>

              <view class="repair-tags">
                <text :class="repairInboundClass(item)">{{ repairInboundLabel(item) }}</text>
                <text class="repair-tag">{{ repairHandlingLabel(item) }}</text>
                <text v-if="displayText(repairStageLabel(item), '')" class="repair-tag">{{ repairStageLabel(item) }}</text>
              </view>

              <view class="repair-status-detail">
                <text>当前状态：{{ repairPartStatusLabel(item) || '未查询到当前状态' }}</text>
                <text>状态说明：{{ repairPartStatusDescription(item) || '-' }}</text>
              </view>

              <text v-if="displayText(repairReceiverText(item), '')" class="repair-receiver">
                接收方：{{ repairReceiverText(item) }}
              </text>

              <view class="material-meta">
                <text v-if="displayText(item.material, '')">材质 {{ displayText(item.material) }}</text>
                <text v-if="displayText(item.exceptionId || item.exception_id, '')">异常ID {{ displayText(item.exceptionId || item.exception_id) }}</text>
              </view>
            </view>
          </view>

          <view v-else-if="isCurrentListEmpty" class="state-card empty-card">
            <uni-icons type="cloud-upload" size="34" color="#94a3b8" />
            <text class="empty-title">{{ emptyTitle }}</text>
            <text class="empty-desc">{{ emptyDesc }}</text>
            <button class="ghost-btn reload-btn" @click="chooseUploadFile">选择文件</button>
          </view>

          <view v-else class="preview-list">
            <view v-for="(item, index) in visiblePreviewRows" :key="rowKey(item, index)" class="material-card">
              <view class="row-topline">
                <text class="row-index">#{{ index + 1 }}</text>
                <view :class="rowStatusClass(item)">
                  <text>{{ rowStatusText(item) }}</text>
                </view>
              </view>

              <view class="material-head">
                <view class="material-main">
                  <text class="material-title">{{ rowTitle(item, index) }}</text>
                  <text class="material-subtitle">{{ rowSubtitle(item) }}</text>
                </view>
              </view>

              <button v-if="!isStockPrepareSheetType(sheetType) && canPreviewDrawing(item)" class="drawing-preview-button" @click.stop="previewDrawing(item)">
                <uni-icons type="eye" size="18" color="#2563eb" />
                <text>查看图纸</text>
              </button>

              <view v-if="sheetType === 'hardware'" class="main-fields quantity-fields">
                <view class="field-cell primary">
                  <text>请购数量</text>
                  <input
                    :value="rowValue(item, 'qty', 'quantity')"
                    class="hardware-edit-input quantity-edit-input"
                    type="digit"
                    :disabled="!canEditCurrentPreview"
                    @blur="handleHardwareQuantityChange(item, $event)"
                  />
                  <text class="field-unit">{{ displayText(rowValue(item, 'unit'), '') }}</text>
                </view>
                <view v-if="!isStockPrepareSheetType(sheetType)" class="field-cell">
                  <text>闲置匹配</text>
                  <text>{{ numberText(idleQuantity(item)) }}</text>
                </view>
                <view v-if="!isStockPrepareSheetType(sheetType)" class="field-cell">
                  <text>采购数量</text>
                  <text>{{ numberText(purchaseQuantity(item)) }}</text>
                </view>
              </view>
              <view v-else class="main-fields quantity-fields">
                <view class="field-cell primary">
                  <text>请购数量</text>
                    <input
                    v-model="item.qty"
                    class="steel-quantity-input"
                    type="digit"
                    :disabled="!canEditCurrentPreview"
                    @blur="handleSteelQuantityChange(item)"
                  />
                </view>
                <view v-if="!isStockPrepareSheetType(sheetType)" class="field-cell">
                  <text>闲置匹配</text>
                  <text>{{ numberText(idleQuantity(item)) }}</text>
                </view>
                <view v-if="!isStockPrepareSheetType(sheetType)" class="field-cell">
                  <text>采购数量</text>
                  <text>{{ numberText(purchaseQuantity(item)) }}</text>
                </view>
              </view>

              <view v-if="isSteelLikeSheetType(sheetType)" class="steel-editor">
                <view class="steel-control-grid">
                  <view class="steel-control-field">
                    <text>材料类型</text>
                    <picker :range="materialShapeOptions" :value="materialShapeIndex(item)" :disabled="!canEditCurrentPreview" @change="handleMaterialShapeChange(item, $event)">
                      <view class="steel-picker">
                        <text>{{ materialShape(item) }}</text>
                        <uni-icons type="down" size="15" color="#2563eb" />
                      </view>
                    </picker>
                  </view>
                  <view class="steel-control-field">
                    <text>热处理</text>
                    <picker :range="heatTreatmentOptions" range-key="text" :value="heatTreatmentIndex(item)" :disabled="!canEditCurrentPreview" @change="handleHeatTreatmentChange(item, $event)">
                      <view class="steel-picker">
                        <text>{{ heatTreatmentLabel(item) }}</text>
                        <uni-icons type="down" size="15" color="#2563eb" />
                      </view>
                    </picker>
                  </view>
                </view>

                <view class="steel-dimension-grid">
                  <view v-if="isRoundMaterial(item)" class="steel-number-field">
                    <text>外直径(∅)</text>
                    <input v-model="item.outer_diameter" type="digit" :disabled="!canEditCurrentPreview" @blur="handleSteelDimensionChange(item, 'outer_diameter')" />
                  </view>
                  <view v-if="materialShape(item) === '圆环料'" class="steel-number-field">
                    <text>内直径(∅)</text>
                    <input v-model="item.inner_diameter" type="digit" :disabled="!canEditCurrentPreview" @blur="handleSteelDimensionChange(item, 'inner_diameter')" />
                  </view>
                  <view v-if="materialShape(item) === '方料'" class="steel-number-field">
                    <text>长(L)</text>
                    <input v-model="item.length" type="digit" :disabled="!canEditCurrentPreview" @blur="handleSteelDimensionChange(item, 'length')" />
                  </view>
                  <view v-if="materialShape(item) === '方料'" class="steel-number-field">
                    <text>宽(W)</text>
                    <input v-model="item.width" type="digit" :disabled="!canEditCurrentPreview" @blur="handleSteelDimensionChange(item, 'width')" />
                  </view>
                  <view class="steel-number-field">
                    <text>厚(T)</text>
                    <input v-model="item.height" type="digit" :disabled="!canEditCurrentPreview" @blur="handleSteelDimensionChange(item, 'height')" />
                  </view>
                  <view class="steel-number-field">
                    <text>密度</text>
                    <input v-model="item.density" type="digit" :disabled="!canEditCurrentPreview" @blur="handleSteelDimensionChange(item, 'density')" />
                  </view>
                </view>

                <view class="steel-control-grid secondary">
                  <view class="steel-control-field">
                    <text>品牌</text>
                    <picker :range="brandOptions" range-key="text" :value="brandIndex(item)" :disabled="!canEditCurrentPreview" @change="handleBrandChange(item, $event)">
                      <view class="steel-picker">
                        <text>{{ brandLabel(item) }}</text>
                        <uni-icons type="down" size="15" color="#2563eb" />
                      </view>
                    </picker>
                  </view>
                  <view class="steel-control-field readonly">
                    <text>HRC</text>
                    <text>{{ displayText(rowValue(item, 'hardness')) }}</text>
                  </view>
                </view>

                <view class="steel-weight-grid">
                  <view>
                    <text>单件毛重(KG)</text>
                    <text>{{ unitWeightText(item) }}</text>
                  </view>
                  <view>
                    <text>总重量(KG)</text>
                    <text>{{ weightText(item) }}</text>
                  </view>
                </view>

                <view class="steel-process-grid">
                  <view><text>单位</text><text>{{ displayText(rowValue(item, 'unit', 'unitName', 'unit_name')) }}</text></view>
                  <view><text>铣面</text><text>{{ displayText(rowValue(item, 'milling_surface', 'millingSurface')) }}</text></view>
                  <view><text>研磨</text><text>{{ displayText(rowValue(item, 'grinding')) }}</text></view>
                  <view><text>倒角</text><text>{{ displayText(rowValue(item, 'chamfer_c', 'chamferC')) }}</text></view>
                  <view><text>加工工艺</text><text>{{ displayText(rowValue(item, 'processing_technology', 'processingTechnology')) }}</text></view>
                  <view v-if="displayText(rowValue(item, 'angle_degree', 'angleDegree'), '')"><text>度数</text><text>{{ displayText(rowValue(item, 'angle_degree', 'angleDegree')) }}</text></view>
                  <view v-if="displayText(rowValue(item, 'deep_cooling', 'deepCooling'), '')"><text>深冷</text><text>{{ displayText(rowValue(item, 'deep_cooling', 'deepCooling')) }}</text></view>
                </view>
              </view>

              <view v-if="sheetType === 'hardware'" class="hardware-editor">
                <view class="hardware-editor-head">
                  <view>
                    <text>五金明细修正</text>
                    <text>可修改品牌、图纸识别的尺寸和附图类型</text>
                  </view>
                </view>
                <view class="hardware-control-grid">
                  <view class="hardware-control-field">
                    <text>品牌</text>
                    <input
                      :value="rowValue(item, 'brand')"
                      placeholder="可自定义品牌"
                      class="hardware-edit-input"
                      :disabled="!canEditCurrentPreview"
                      @blur="handleHardwareTextChange(item, 'brand', $event)"
                    />
                  </view>
                </view>
                <view v-if="hardwareDimensionFields(item).length" class="hardware-dimension-grid">
                  <view v-for="field in hardwareDimensionFields(item)" :key="field.key" class="hardware-control-field">
                    <text>{{ field.label }}</text>
                    <input
                      :value="rowValue(item, field.key, field.alias)"
                      type="digit"
                      class="hardware-edit-input"
                      :disabled="!canEditCurrentPreview"
                      @blur="handleHardwareDimensionChange(item, field.key, $event)"
                    />
                  </view>
                </view>
              </view>

              <view v-if="isSteelLikeSheetType(sheetType)" class="pricing-fields">
                <view class="pricing-field">
                  <text>核算单价(元/KG)</text>
                  <text>{{ item._steel_price_loading ? '核算中' : steelPriceText(item, 'unit_price', 4) }}</text>
                </view>
                <view class="pricing-field">
                  <text>核算金额</text>
                  <text>{{ item._steel_price_loading ? '核算中' : steelPriceText(item, 'material_amount', 2) }}</text>
                </view>
                <view class="pricing-field">
                  <text>工艺单价</text>
                  <text>{{ item._steel_price_loading ? '核算中' : steelPriceText(item, 'process_unit_price', 4) }}</text>
                </view>
                <view class="pricing-field">
                  <text>工艺金额</text>
                  <text>{{ item._steel_price_loading ? '核算中' : steelPriceText(item, 'process_amount', 2) }}</text>
                </view>
                <view class="pricing-field">
                  <text>总金额</text>
                  <text>{{ item._steel_price_loading ? '核算中' : steelPriceText(item, 'total_price', 2) }}</text>
                </view>
                <view class="pricing-field">
                  <text>价格来源</text>
                  <text>{{ steelPriceSourceText(item) }}</text>
                </view>
              </view>

              <view v-if="isSteelLikeSheetType(sheetType) && hasSteelTolerance(item)" class="row-tolerance">
                <view class="row-tolerance-head">
                  <text>允许公差</text>
                  <text>{{ steelToleranceValue(item, 'tier') }}</text>
                </view>
                <view class="row-tolerance-grid">
                  <view><text>长度</text><text>{{ steelToleranceValue(item, 'lengthRange') }}</text></view>
                  <view><text>宽度</text><text>{{ steelToleranceValue(item, 'widthRange') }}</text></view>
                  <view><text>厚度</text><text>{{ steelToleranceValue(item, 'thicknessRange') }}</text></view>
                  <view><text>对角</text><text>{{ steelToleranceValue(item, 'diagonalTolerance') }}</text></view>
                </view>
              </view>

              <view v-if="isSteelLikeSheetType(sheetType)" class="calculation-field">
                <text>计算过程</text>
                <view v-if="calculationProcessRows(item).length" class="calculation-process-rows">
                  <view v-for="(line, lineIndex) in calculationProcessRows(item)" :key="`${lineIndex}-${line.label}-${line.formula}`" class="calculation-process-row">
                    <text class="calculation-process-row-label">{{ line.label || '说明' }}</text>
                    <text class="calculation-process-row-formula">{{ line.formula }}</text>
                  </view>
                </view>
                <text v-else class="calculation-process-empty">暂无核价过程</text>
              </view>

              <view v-if="sheetType === 'hardware' && isAttachedOrderRow(item)" class="attached-order-fields">
                <view class="attached-order-field">
                  <text>附图材质</text>
                  <text>{{ attachedOrderMaterial(item) }}</text>
                </view>
                <view class="attached-order-field">
                  <text>附图类型</text>
                  <picker :range="attachedOrderShapeOptions" :value="attachedOrderShapeIndex(item)" :disabled="!canEditCurrentPreview" @change="handleAttachedOrderShapeChange(item, $event)">
                    <view class="attached-order-picker">
                      <text>{{ attachedOrderShape(item) }}</text>
                      <uni-icons type="down" size="15" color="#2563eb" />
                    </view>
                  </picker>
                </view>
              </view>

              <view v-if="sheetType === 'hardware'" class="pricing-fields hardware-pricing-fields">
                <view class="pricing-field">
                  <text>有效已审批价</text>
                  <text>{{ hardwarePriceText(item, 'hardware_effective_approved_unit_price', 4) }}</text>
                </view>
                <view class="pricing-field">
                  <text>核算单价</text>
                  <text>{{ hardwarePriceText(item, 'hardware_accounting_unit_price', 4) }}</text>
                </view>
                <view class="pricing-field">
                  <text>核算金额</text>
                  <text>{{ hardwarePriceText(item, 'hardware_accounting_amount', 2) }}</text>
                </view>
                <view class="pricing-field">
                  <text>总价</text>
                  <text>{{ hardwarePriceText(item, 'hardware_total_price', 2) }}</text>
                </view>
              </view>

              <view v-if="sheetType === 'hardware'" class="calculation-field">
                <text>计算过程</text>
                <view v-if="calculationProcessRows(item).length" class="calculation-process-rows">
                  <view v-for="(line, lineIndex) in calculationProcessRows(item)" :key="`${lineIndex}-${line.label}-${line.formula}`" class="calculation-process-row">
                    <text class="calculation-process-row-label">{{ line.label || '说明' }}</text>
                    <text class="calculation-process-row-formula">{{ line.formula }}</text>
                  </view>
                </view>
                <text v-else class="calculation-process-empty">暂无核价过程</text>
              </view>

              <view v-if="sheetType === 'hardware'" class="material-meta">
                <text v-if="sheetType === 'hardware' && displayText(rowValue(item, 'material_type', 'materialType'), '')">类型 {{ designBusinessTypeLabel(rowValue(item, 'material_type', 'materialType')) }}</text>
                <text v-if="sheetType === 'hardware' && displayText(rowValue(item, 'brand'), '')">品牌 {{ displayText(rowValue(item, 'brand')) }}</text>
                <text v-if="displayText(rowValue(item, 'material_mark'), '')">材质 {{ displayText(rowValue(item, 'material_mark')) }}</text>
                <text v-if="displayText(rowValue(item, 'drawing_flag'), '')">图纸 {{ designDrawingStatusLabel(rowValue(item, 'drawing_flag')) }}</text>
                <text v-if="displayText(rowValue(item, 'post_treatment'), '')">时效 {{ displayText(rowValue(item, 'post_treatment')) }}</text>
              </view>
              <view v-else class="material-meta">
                <text v-if="displayText(rowValue(item, 'material_mark', 'materialMark'), '')">材质 {{ displayText(rowValue(item, 'material_mark', 'materialMark')) }}</text>
                <text v-if="displayText(rowValue(item, 'post_treatment', 'postTreatment'), '')">时效 {{ displayText(rowValue(item, 'post_treatment', 'postTreatment')) }}</text>
              </view>
              <view v-if="rowRemark(item)" class="idle-box">
                <text>{{ rowRemark(item) }}</text>
              </view>
              <view v-if="rowDetailRemark(item)" class="row-detail-remark">
                <text>备注</text>
                <text>{{ rowDetailRemark(item) }}</text>
              </view>
            </view>
          </view>

          <button v-if="hasHiddenRows" class="list-toggle" @click="toggleListExpanded">
            {{ listToggleText }}
          </button>

          <view v-if="sheetType === 'hardware' && hasUploadResult" class="accounting-rules">
            <text class="accounting-rules-title">自动核算条件</text>
            <view class="rule-list">
              <view v-for="(rule, index) in hardwareAccountingRules" :key="rule" class="rule-row">
                <text>{{ index + 1 }}</text>
                <text>{{ rule }}</text>
              </view>
            </view>
            <text class="accounting-rules-subtitle">圆料判断依据</text>
            <view class="rule-list compact">
              <view v-for="(rule, index) in hardwareRoundMaterialRules" :key="rule" class="rule-row">
                <text>{{ index + 1 }}</text>
                <text>{{ rule }}</text>
              </view>
            </view>
            <text class="accounting-rules-subtitle">根据加工说明判断</text>
            <view class="fee-table">
              <view class="fee-row fee-head">
                <text>额外加工费</text>
                <text>单价</text>
                <text>说明</text>
              </view>
              <view v-for="item in hardwareExtraProcessingFees" :key="item.name" class="fee-row">
                <text>{{ item.name }}</text>
                <text>{{ item.unitPrice }}</text>
                <text>{{ item.remark || '-' }}</text>
              </view>
            </view>
          </view>

          <view v-if="isSteelLikeSheetType(sheetType) && hasUploadResult" class="steel-technical-footer">
            <text class="accounting-rules-title">技术要求</text>
            <view class="rule-list">
              <view v-for="(rule, index) in steelTechnicalRequirementLines" :key="index" class="rule-row">
                <text>{{ index + 1 }}</text>
                <text>{{ removeRequirementSequence(rule) }}</text>
              </view>
            </view>
            <text class="accounting-rules-subtitle">公差表</text>
            <scroll-view class="tolerance-scroll" scroll-x :show-scrollbar="false">
              <view class="tolerance-table">
                <view class="tolerance-row tolerance-head">
                  <text>序号</text>
                  <text>规格</text>
                  <text>长度公差</text>
                  <text>厚度公差</text>
                  <text>对角公差</text>
                </view>
                <view v-for="(row, index) in steelToleranceRows" :key="row.seq || index" class="tolerance-row">
                  <text>{{ row.seq || index + 1 }}</text>
                  <text>{{ displayText(row.spec) }}</text>
                  <text>{{ displayText(row.length_tol ?? row.lengthTol) }}</text>
                  <text>{{ displayText(row.thick_tol ?? row.thickTol) }}</text>
                  <text>{{ displayText(row.diag_tol ?? row.diagTol) }}</text>
                </view>
              </view>
            </scroll-view>
          </view>
        </view>

        <view class="page-bottom-space"></view>
      </view>
    </scroll-view>

    <view v-if="showFloatingActions" class="floating-actions">
      <button class="ghost-btn action-btn" @click.stop="clearResult">取消</button>
      <button class="primary-btn action-btn" :disabled="!canConfirmImport || submitting || currentCard.drawingProcessing" @click.stop="confirmImport">
        {{ submitting ? '提交中...' : (isChangeSubmit ? '提交变更' : '确认导入') }}
      </button>
    </view>

    <uni-popup ref="approvalPopup" type="bottom" background-color="#ffffff" @change="handleApprovalPopupChange">
      <view class="approval-sheet">
        <view class="approval-sheet-head">
          <view>
            <text class="approval-sheet-title">提交设计审批</text>
            <text class="approval-sheet-subtitle">确认审批流，并为需要指定的节点添加人员</text>
          </view>
          <button class="sheet-close" @click="closeApprovalPicker">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <scroll-view class="approval-scroll" scroll-y :show-scrollbar="false">
          <view class="approval-hero-card">
            <view>
              <text class="approval-eyebrow">设计订单</text>
                <text class="approval-main-title">{{ isStockPrepareSheetType(currentCard.sheetType || sheetType) ? sheetTypeLabel : displayText(currentCard.moldCode) }} {{ designApprovalProcessLabel }}</text>
              <text class="approval-desc">按业务类型确认审批流，再为角色审批节点添加人员。</text>
            </view>
            <view class="approval-type-badge">
              <text>{{ orderTypeLabel }}</text>
            </view>
          </view>

          <view class="approval-summary-grid">
            <view class="approval-summary-item">
              <text>流程名称</text>
              <text>{{ launchProcessName }}</text>
            </view>
            <view class="approval-summary-item">
              <text>当前状态</text>
              <text>{{ approvalPickerLoading ? '读取审批节点' : '提交前配置' }}</text>
            </view>
            <view class="approval-summary-item">
              <text>业务类型</text>
              <text>{{ orderTypeLabel }}</text>
            </view>
            <view class="approval-summary-item">
              <text>审批路径</text>
              <text>{{ designApprovalProcessPath }}</text>
            </view>
          </view>

          <view class="approval-flow-panel">
            <view class="approval-section-head">
              <text>审批流程</text>
              <text>{{ approvalNodes.length }} 个节点</text>
            </view>

            <view v-if="approvalPickerLoading" class="approval-loading">
              <uni-icons type="spinner-cycle" size="28" color="#2563eb" />
              <text>正在读取审批流程...</text>
            </view>

            <view v-else-if="approvalRenderNodes.length" class="approval-flow-list">
              <view
                v-for="item in approvalRenderNodes"
                :key="item.terminal ? 'END' : launchNodeCode(item.node)"
                :class="['approval-flow-item', item.terminal ? 'is-end' : nodeLaunchClassName(item.node)]"
              >
                <view class="approval-rail">
                  <view class="approval-dot"></view>
                </view>
                <view class="approval-node-card">
                  <view class="approval-node-head">
                    <view>
                      <text class="approval-node-name">{{ item.terminal ? '结束' : launchNodeName(item.node) }}</text>
                      <text class="approval-node-rule">{{ item.terminal ? '待流转' : launchNodeRuleText(item.node) }}</text>
                    </view>
                    <text class="approval-node-state">{{ item.terminal ? '-' : nodeLaunchStateLabel(item.node) }}</text>
                  </view>

                  <view v-if="!item.terminal && nodeCanSelectUser(item.node)" class="approval-picker">
                    <view v-if="selectedApprovalUser(item.node)" class="selected-person">
                      <view class="person-avatar">
                        <text>{{ personInitial(selectedApprovalUser(item.node).label) }}</text>
                      </view>
                      <view class="person-main">
                        <text>{{ selectedApprovalUser(item.node).label }}</text>
                        <text>{{ userMetaText(selectedApprovalUser(item.node)) || launchNodeName(item.node) }}</text>
                      </view>
                      <button class="person-change" @click="toggleNodePicker(item.node)">更换</button>
                    </view>
                    <button v-else class="add-person-btn" @click="toggleNodePicker(item.node)">+ 添加人员</button>

                    <view v-if="openPickerNodeCode === launchNodeCode(item.node)" class="people-menu">
                      <view class="people-filter-row">
                        <picker :range="launchNodeDeptOptions(item.node)" :value="launchNodeDeptIndex(item.node)" @change="handleNodeDeptFilterChange(item.node, $event)">
                          <view class="people-filter">
                            <text class="people-filter-value">{{ currentNodeDeptFilter(item.node) || '全部部门' }}</text>
                            <uni-icons class="people-filter-icon" type="down" size="14" color="#94a3b8" />
                          </view>
                        </picker>
                        <picker :range="launchNodePostOptions(item.node)" :value="launchNodePostIndex(item.node)" @change="handleNodePostFilterChange(item.node, $event)">
                          <view class="people-filter">
                            <text class="people-filter-value">{{ currentNodePostFilter(item.node) || '全部岗位' }}</text>
                            <uni-icons class="people-filter-icon" type="down" size="14" color="#94a3b8" />
                          </view>
                        </picker>
                      </view>
                      <view class="people-menu-head">
                        <text>可选人员</text>
                        <text>{{ filteredLaunchNodeUsers(item.node).length }}/{{ launchNodeCandidateUsers(item.node).length }}</text>
                      </view>
                      <scroll-view class="people-list" scroll-y :show-scrollbar="false">
                        <button
                          v-for="user in filteredLaunchNodeUsers(item.node)"
                          :key="`${launchNodeCode(item.node)}-${user.value}`"
                          :class="approvalOverrideForm[launchNodeCode(item.node)] === user.value ? 'person-option active' : 'person-option'"
                          @click="selectLaunchNodeUser(item.node, user)"
                        >
                          <view class="candidate-avatar">
                            <text>{{ personInitial(user.label) }}</text>
                          </view>
                          <view class="candidate-main">
                            <view class="candidate-title-row">
                              <text class="candidate-name">{{ user.label }}</text>
                              <text v-if="user.roleName" class="candidate-tag">{{ user.roleName }}</text>
                            </view>
                            <text class="candidate-meta">{{ userCandidateMetaText(user) || launchNodeName(item.node) }}</text>
                          </view>
                          <view class="candidate-check">
                            <uni-icons v-if="approvalOverrideForm[launchNodeCode(item.node)] === user.value" type="checkmarkempty" size="22" color="#2563eb" />
                          </view>
                        </button>
                        <view v-if="!filteredLaunchNodeUsers(item.node).length" class="people-empty">
                          <uni-icons type="info" size="26" color="#94a3b8" />
                          <text>未找到匹配人员</text>
                        </view>
                      </scroll-view>
                    </view>
                  </view>

                  <view v-else class="selected-person auto-person">
                    <view class="person-avatar system">
                      <text>系统</text>
                    </view>
                    <view class="person-main">
                      <text>{{ item.terminal ? '系统' : '自动匹配' }}</text>
                      <text>{{ item.terminal ? '待流转' : '按流程模板处理' }}</text>
                    </view>
                  </view>
                </view>
              </view>
            </view>

            <view v-else class="approval-empty">
              <uni-icons type="info" size="30" color="#94a3b8" />
              <text>暂未读取到审批节点，请检查流程定义。</text>
            </view>
          </view>
        </scroll-view>

        <view class="approval-footer">
          <button class="ghost-btn footer-btn" @click="closeApprovalPicker">取消</button>
          <button class="primary-btn footer-btn" :disabled="approvalPickerLoading || approvalSubmitting || !approvalNodes.length" @click="submitApprovalPicker">
            {{ approvalSubmitting ? '提交中...' : '提交设计审批' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <!-- #ifdef H5 -->
    <DxfDrawingPreview v-model:visible="dxfPreviewVisible" :url="dxfPreviewUrl" :fileName="dxfPreviewFileName" />
    <!-- #endif -->

    <drawing-preview-dialog ref="drawingPreviewDialog" />
  </view>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS, STORAGE_KEY_TOKEN } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard } from '../router/guard'
import { designUploadApi } from '../api/design/upload'
import { downloadDrawingFile as downloadDrawingFileCompat, fetchDrawingBlob, drawingContentTypeIsImage, drawingContentTypeIsPdf, drawingFileIsPdf, drawingResponseIsImage, drawingResponseIsDxf, sniffBlobImage, sniffBlobPdf, isDxfText } from '../utils/drawingPreview'
import { resolveDrawingFileUrl } from '../../../utils/drawingPreviewResource'
import DrawingPreviewDialog from '../../../components/drawing-preview-dialog/drawing-preview-dialog.vue'
import {
  designUploadDrawingProcessing,
  designUploadDrawingStatus,
  designUploadHasDrawingStatus,
  designUploadRematchIsProcessing,
  designUploadStatusIsProcessing
} from '../utils/designUploadSession'
import { applyDesignUploadAuthority, extractDesignUploadAuthority } from '../utils/designUploadAuthority'
import {
  applyDrawingCorrectionByMessage,
  collectDrawingCorrectionMessages,
  isDrawingCorrectionMessage
} from '../utils/drawingCorrection'
import {
  designApprovalFixedUserText,
  designApprovalNodeCanSelectUser,
  designApprovalNodeCandidates,
  designApprovalNodeCode,
  designApprovalNodeName,
  designApprovalUserMeta,
  designBusinessTypeLabel,
  designCodeLabel,
  designDrawingStatusLabel,
  normalizeDesignApprovalConfig
} from '../utils/designApproval'
import {
  buildDesignUploadIssueGroups,
  designUploadHiddenIssueCount,
  designUploadIssueCount,
  designUploadUploadFeedback
} from '../utils/designUploadMessages'
import {
  applyDesignUploadPreviewFieldEdit,
  designUploadCalculationProcessRows,
  designUploadHardwarePriceValue,
  designUploadPaintRequirementLabel,
  designUploadPreviewEditorKind,
  designUploadPreviewRowValue,
  DESIGN_UPLOAD_HARDWARE_SHAPE_OPTIONS,
  DESIGN_UPLOAD_EDITOR_BRAND_OPTIONS,
  DESIGN_UPLOAD_EDITOR_HEAT_TREATMENT_OPTIONS,
  designUploadRepriceResult,
  mergeDesignUploadPreviewRows,
  resolveDesignUploadPreviewRows
} from '../utils/designUploadPreviewEditor'
import { chooseErrorMessage, chooseFileCompat, normalizeChosenFile } from '../utils/androidFilePicker'
import { DESIGN_UPLOAD_FILENAME_HINT, designUploadFileValidationReason } from '../utils/designUploadFileRules'
// #ifdef H5
import DxfDrawingPreview from '../../../components/DxfDrawingPreview.vue'
// #endif

const ACCESS_PERMISSIONS = [
  'design:upload:list',
  'design:upload:parse',
  'design:upload:import',
  'design:upload:change',
  'ai:procurementConversation:designUser',
  'ai:procurementConversation:designManager',
]

const toast = useToast()
const loaded = ref(false)
const uploading = ref(false)
const submitting = ref(false)
const sheetType = ref('hardware')
const previewRows = ref([])
const listExpanded = ref(false)
const uploadIssuesExpanded = ref(false)
const approvalPopup = ref(null)
const approvalPickerOpen = ref(false)
const approvalPickerLoading = ref(false)
const approvalSubmitting = ref(false)
const approvalLaunchConfig = ref(null)
const approvalOverrideForm = reactive({})
const approvalPickerFilters = reactive({})
const openPickerNodeCode = ref('')
const allowDuplicateImport = ref(false)
const drawingStatusTimers = new Map()
const drawingStatusRequests = new Set()
const drawingStatusGenerations = new Map()
const COLLAPSED_ROW_COUNT = 8

const currentCard = reactive(createEmptyCard())
const repairCard = reactive(createEmptyRepairCard())
const quantityConfirmingId = ref('')

function processingRuleValue(rule, camelName, snakeName) {
  return rule?.[camelName] ?? rule?.[snakeName] ?? null
}

function processingRuleNumber(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '-'
  return Number.isInteger(number) ? String(number) : String(Number(number.toFixed(4)))
}

function processingRuleRange(rule) {
  const lower = processingRuleValue(rule, 'dimensionMin', 'dimension_min')
  const upper = processingRuleValue(rule, 'dimensionMax', 'dimension_max')
  if (lower == null || upper == null) return ''
  const lowerInclusive = Boolean(processingRuleValue(rule, 'dimensionMinInclusive', 'dimension_min_inclusive'))
  const upperInclusive = Boolean(processingRuleValue(rule, 'dimensionMaxInclusive', 'dimension_max_inclusive'))
  return `${processingRuleNumber(lower)}${lowerInclusive ? '≤' : '＜'}高度${upperInclusive ? '≤' : '＜'}${processingRuleNumber(upper)}`
}

const hardwareExtraProcessingFees = computed(() => {
  const rules = Array.isArray(currentCard.additionalProcessingFeeRules)
    ? currentCard.additionalProcessingFeeRules
    : []
  return rules.map((rule) => {
    const keyword = trimText(processingRuleValue(rule, 'processKeyword', 'process_keyword')) || '-'
    const chargeMode = trimText(processingRuleValue(rule, 'chargeMode', 'charge_mode'))
    const heightRule = chargeMode === 'height_interval_per_piece'
    const range = heightRule ? processingRuleRange(rule) : ''
    const unitPrice = processingRuleNumber(processingRuleValue(rule, 'unitPrice', 'unit_price'))
    const supplierName = trimText(processingRuleValue(rule, 'supplierName', 'supplier_name'))
    const supplierCode = trimText(processingRuleValue(rule, 'supplierCode', 'supplier_code'))
    const supplierText = supplierName
      ? `${supplierName}${supplierCode ? `（${supplierCode}）` : ''}`
      : supplierCode
    const notes = [
      processingRuleValue(rule, 'pricingNote', 'pricing_note'),
      heightRule ? '' : processingRuleValue(rule, 'remark', 'remark'),
      supplierText ? `强制供应商：${supplierText}` : '',
      processingRuleValue(rule, 'sourceReference', 'source_reference')
        ? `协议来源：${processingRuleValue(rule, 'sourceReference', 'source_reference')}`
        : '',
    ].map((item) => trimText(item)).filter(Boolean)
    return {
      id: processingRuleValue(rule, 'id', 'id'),
      name: range ? `${keyword}（${range}）` : keyword,
      unitPrice: `${unitPrice}元/${heightRule ? '件' : '个'}`,
      remark: [...new Set(notes)].join('；'),
    }
  })
})

const sheetTypeOptions = [
  { text: '五金清单', tabText: '五金', value: 'hardware', short: '五', desc: '标准件、外购件清单', accept: 'Excel/CSV' },
  { text: '钢料清单', tabText: '钢料', value: 'steel', short: '钢', desc: '钢料明细与重量预览', accept: 'Excel/CSV' },
  { text: '备料清单', tabText: '备料', value: 'stock_prepare', short: '备', desc: '备料明细与重量预览', accept: 'Excel/CSV' },
  { text: '修图改图', tabText: '修图改图', value: 'mold_repair', short: '修', desc: '图纸识别并创建异常', accept: 'DXF' },
]
const orderTypeOptions = [
  { text: '新模', value: 'new_model' },
  { text: '改模', value: 'repair_other' },
]
const urgencyOptions = [
  { text: '普通', value: 'normal' },
  { text: '加急', value: 'urgent' },
]
const changeTypeOptions = [
  { text: '请选择变更类型', value: '' },
  { text: '客户设变', value: 'CUSTOMER_ECN' },
  { text: '过程异常', value: 'PROCESS_ABNORMAL' },
  { text: '制程改善', value: 'PROCESS_IMPROVE' },
]
const changeSubTypeOptions = [
  { text: '不指定', value: '' },
  { text: '设计异常', value: 'design' },
  { text: '加工异常', value: 'machining' },
  { text: '外协异常', value: 'outsource' },
  { text: '组立异常', value: 'assembly' },
  { text: '试模异常', value: 'trial' },
  { text: '其他异常', value: 'other' },
]
const purchaseReasonOptions = [
  { text: '客户设变', value: 'customer_change' },
  { text: '设计异常', value: 'design_abnormal' },
  { text: '加工异常', value: 'machining_abnormal' },
  { text: '组立异常', value: 'assembly_abnormal' },
  { text: '试模异常', value: 'trial_mold_abnormal' },
  { text: '外协异常', value: 'outsource_abnormal' },
  { text: '制程改善', value: 'process_improvement' },
  { text: '其他异常', value: 'other_abnormal' },
]
const attachedOrderShapeOptions = ['方料', '圆料', '待确认', '未识别']
const materialShapeOptions = ['方料', '圆料', '圆环料']
const heatTreatmentOptions = [
  { text: '未选择', value: '' },
  { text: '普通', value: '普通' },
  { text: '真空', value: '真空' },
  { text: '深冷', value: '深冷' },
]
const brandOptions = [
  { text: '国产', value: '国产' },
  { text: '进口', value: '进口' },
]
const defaultSteelTechRequirements = {
  requirements: [
    '1. 铣六面平面度0.2以内，铣六研二平面度0.1以内，垂直度0.15以内；',
    '2. 注明倒角的四周按注明数倒角，未注明数据的不可以倒角；',
    '3. 供货商的材料的材质、规格必须严格按上述要求，否则视对本厂造成损失的程度进行适当扣款或索赔；',
    '4. 在模板厚度左侧必须打钢印，内容为：模具编号+模板代码+材质+规格，字体高度8mm；',
  ],
  tolerance_table: [
    { seq: 1, spec: '500(含)以下', length_tol: '+0.3~+0.6', thick_tol: '+0.3~+0.5', diag_tol: '0~0.5' },
    { seq: 2, spec: '500-800(含)', length_tol: '+0.3~+0.8', thick_tol: '+0.6~+0.9', diag_tol: '0~0.5' },
    { seq: 3, spec: '800以上', length_tol: '+0.3~+1.0', thick_tol: '+0.7~+1.0', diag_tol: '0~0.5' },
  ],
}
const hardwareAccountingRules = [
  '附图订购：根据名称、编号及模具号规则判断。',
  '尺寸、孔槽及加工数量按《附图计算.py》的规则从 DXF 提取。',
  '圆料仅对 45#、CR12 按《计算圆的逻辑.xls》匹配材料价格。',
  '方料材料价格按参考脚本记为 0，只叠加已识别的额外加工费。',
]
const hardwareRoundMaterialRules = [
  '识别到完整 L/W/T 规格时判断为方料。',
  '识别到“Φ直径×高度”规格时判断为圆料。',
  'A3、SECC 等板料或钣金件优先判断为方料。',
  '文字不足时才使用端视图几何关系辅助判断，证据不足显示未识别。',
]
const DRAWING_PHASE_PERCENT = {
  queued: 15,
  claimed: 20,
  matching: 20,
  pricing: 35,
  'drawing-analysis': 60,
  archive: 75,
  completed: 100,
}

const DRAWING_PROGRESS_STEPS = [
  { key: 'upload', label: '上传文件', start: 0, end: 10, description: '正在上传文件并检查基本信息' },
  { key: 'parse', label: '解析采购单', start: 10, end: 20, description: '正在识别料号、名称、规格和数量' },
  { key: 'drawing-match', label: '匹配现有图纸', start: 20, end: 35, description: '正在查询标准图纸库及项目现有图纸' },
  { key: 'drawing-split', label: '自动拆图', start: 35, end: 60, description: '未找到现成子图时，正在从模具总图拆分零件图' },
  { key: 'drawing-analysis', label: '分析核对图纸', start: 60, end: 75, description: '正在识别材质、尺寸、数量及加工内容并核对差异' },
  { key: 'pricing', label: '核算价格', start: 75, end: 90, description: '正在匹配 ERP 有效审批价并计算金额' },
  { key: 'result', label: '生成结果', start: 90, end: 100, description: '正在整理图纸、差异提示和核价结果' },
]

const hasUploadResult = computed(() => {
  if (sheetType.value === 'mold_repair') return Boolean(repairCard.fileName || repairCard.totalExceptions)
  return Boolean(currentCard.sessionId || currentCard.fileName)
})
const summaryCount = computed(() => sheetType.value === 'mold_repair' ? repairCard.totalExceptions || repairExceptions.value.length || 0 : previewRows.value.length || 0)
const isChangeSubmit = computed(() => currentCard.importMode === 'change_submit')
const canConfirmImport = computed(() => Boolean(currentCard.sessionId && currentCard.canImport && !currentCard.errors.length
  && !currentCard.drawingProcessing && currentCard.drawingProcessingStatus !== 'failed'
  && !currentCard.requestNo
  && (isStockPrepareSheetType(currentCard.sheetType || sheetType.value) || designUploadMoldCode(currentCard))
  && (isChangeSubmit.value
    ? trimText(currentCard.changeType) && trimText(currentCard.changeReason)
    : trimText(currentCard.expectedDate)
      && (isStockPrepareSheetType(currentCard.sheetType || sheetType.value)
        || currentCard.designOrderType !== 'repair_other'
        || trimText(currentCard.purchaseReason)))))
const showFloatingActions = computed(() => hasUploadResult.value && sheetType.value !== 'mold_repair')
const canEditCurrentPreview = computed(() => Boolean(
  currentCard.sessionId
  && !currentCard.requestNo
  && !currentCard.drawingProcessing
  && sheetType.value !== 'mold_repair'
  && currentCard.editable !== false
  && currentCard.readOnly !== true
  && currentCard.read_only !== true
))
const currentSheetType = computed(() => sheetTypeOptions.find((item) => item.value === sheetType.value) || sheetTypeOptions[0])
const showDrawingProgress = computed(() => Boolean(currentCard.drawingProcessing))
const drawingProgressPercent = computed(() => {
  if (!currentCard.drawingProcessing) return 100
  const reported = Number(currentCard.progressPercent) || 0
  const phase = String(currentCard.processingPhase || '').trim().toLowerCase()
  const phaseFloor = DRAWING_PHASE_PERCENT[phase] || 0
  const message = String(currentCard.drawingProcessingMessage || '')
  let messageFloor = 8
  if (/自动复核/.test(message)) messageFloor = 92
  else if (/最终结果/.test(message)) messageFloor = 90
  else if (/耗时较长|仍在处理/.test(message)) messageFloor = Math.max(reported, 40)
  return Math.min(99, Math.max(reported, phaseFloor, messageFloor))
})
const activeDrawingProgressStepIndex = computed(() => {
  const index = DRAWING_PROGRESS_STEPS.findIndex((step) => drawingProgressPercent.value < step.end)
  return index < 0 ? DRAWING_PROGRESS_STEPS.length - 1 : index
})
const activeDrawingProgressStep = computed(() => DRAWING_PROGRESS_STEPS[activeDrawingProgressStepIndex.value])
const drawingProgressStepTitle = computed(() => `步骤 ${activeDrawingProgressStepIndex.value + 1}/${DRAWING_PROGRESS_STEPS.length} · ${activeDrawingProgressStep.value.label}`)
const drawingProgressDescription = computed(() => {
  const backendMessage = String(currentCard.drawingProcessingMessage || '').trim()
  if (/自动复核|耗时较长|仍在处理|最终结果/.test(backendMessage)) return backendMessage
  return activeDrawingProgressStep.value.description
})
function drawingProgressStepState(index) {
  if (index < activeDrawingProgressStepIndex.value) return 'completed'
  if (index === activeDrawingProgressStepIndex.value) return 'active'
  return 'pending'
}
const sheetTypeLabel = computed(() => currentSheetType.value?.text || '设计')
const orderTypeIndex = computed(() => Math.max(orderTypeOptions.findIndex((item) => item.value === currentCard.designOrderType), 0))
const urgencyIndex = computed(() => Math.max(urgencyOptions.findIndex((item) => item.value === currentCard.urgencyLevel), 0))
const purchaseReasonIndex = computed(() => Math.max(purchaseReasonOptions.findIndex((item) => item.value === currentCard.purchaseReason), 0))
const changeTypeIndex = computed(() => Math.max(changeTypeOptions.findIndex((item) => item.value === currentCard.changeType), 0))
const changeSubTypeIndex = computed(() => Math.max(changeSubTypeOptions.findIndex((item) => item.value === currentCard.changeSubType), 0))
const orderTypeLabel = computed(() => orderTypeOptions[orderTypeIndex.value]?.text || '新模')
const urgencyLabel = computed(() => urgencyOptions[urgencyIndex.value]?.text || '普通')
const changeTypeLabel = computed(() => changeTypeOptions[changeTypeIndex.value]?.text || '请选择变更类型')
const changeSubTypeLabel = computed(() => changeSubTypeOptions[changeSubTypeIndex.value]?.text || '不指定')
const purchaseReasonLabel = computed(() => {
  if (!currentCard.purchaseReason) return '请选择请购原因'
  return purchaseReasonOptions[purchaseReasonIndex.value]?.text || '请选择请购原因'
})
const steelTechnicalRequirementLines = computed(() => {
  const requirements = normalizeList(currentCard.techRequirements?.requirements)
  if (requirements.length) return requirements
  const technicalRequirements = normalizeList(currentCard.technicalRequirements)
  return technicalRequirements.length ? technicalRequirements : defaultSteelTechRequirements.requirements
})
const steelToleranceRows = computed(() => {
  const source = currentCard.techRequirements?.tolerance_table
    || currentCard.techRequirements?.toleranceTable
  return Array.isArray(source) && source.length ? source : defaultSteelTechRequirements.tolerance_table
})
const previewTipText = computed(() => {
  if (sheetType.value === 'mold_repair') {
    return repairExceptions.value.length ? `共 ${repairExceptions.value.length} 条修图改图异常` : '上传图纸后显示异常明细'
  }
  return previewRows.value.length ? `共 ${previewRows.value.length} 条，字段同步电脑端预览表` : `上传${sheetTypeLabel.value}后显示明细`
})
const resultTitle = computed(() => sheetType.value === 'mold_repair' ? displayText(repairCard.fileName, '修图改图结果') : displayText(currentCard.fileName, '设计上传结果'))
const resultSubtitle = computed(() => {
  if (sheetType.value === 'mold_repair') return `${displayText(repairCard.factoryModel)} · ${displayText(repairCard.statusText, '已处理')}`
  if (isStockPrepareSheetType(sheetType.value)) return `${sheetTypeLabel.value} · ${currentCard.previewRows.length} 条`
  return `${displayText(currentCard.moldCode)} · ${sheetTypeLabel.value} · ${currentCard.previewRows.length} 条`
})
const resultStatusText = computed(() => {
  if (sheetType.value === 'mold_repair') return repairCard.totalExceptions ? '已上报' : '已处理'
  if (currentCard.requestNo) return '已提交'
  if (currentCard.drawingProcessing) return '图纸处理中'
  if (currentCard.drawingProcessingStatus === 'failed') return '图纸处理未完成'
  if (!currentCard.canImport) return '待修正'
  return '可提交'
})
const resultStatusClass = computed(() => {
  if (currentCard.requestNo || sheetType.value === 'mold_repair') return 'status-pill status-success'
  if (!currentCard.canImport) return 'status-pill status-warning'
  return 'status-pill status-primary'
})
const noticeList = computed(() => {
  const source = sheetType.value === 'mold_repair' ? repairCard : currentCard
  const drawingMessages = new Set([
    ...drawingCorrectionWarnings.value,
    ...drawingAnomalyWarnings.value
  ])
  return [
    ...source.errors
      .filter((text) => !drawingMessages.has(text))
      .map((text) => ({ type: 'error', text })),
    ...source.warnings
      .filter((text) => !drawingMessages.has(text))
      .map((text) => ({ type: 'warning', text })),
  ].filter((item) => trimText(item.text))
})
const uploadIssueGroups = computed(() => buildDesignUploadIssueGroups({
  errors: sheetType.value === 'mold_repair' ? repairCard.errors : currentCard.errors,
  missingItems: sheetType.value === 'mold_repair' ? repairCard.missingItems : currentCard.missingItems,
  warnings: sheetType.value === 'mold_repair' ? repairCard.warnings : currentCard.warnings,
  rows: sheetType.value === 'mold_repair' ? repairCard.exceptions : currentCard.previewRows,
  sheetType: currentCard.sheetType || sheetType.value,
  expanded: uploadIssuesExpanded.value,
  isDrawingCorrectionMessage
}))
const uploadIssueCount = computed(() => designUploadIssueCount(uploadIssueGroups.value))
const uploadIssueHiddenCount = computed(() => designUploadHiddenIssueCount(uploadIssueGroups.value))
const drawingCorrectionWarnings = computed(() => {
  if (sheetType.value === 'mold_repair') return []
  const messages = uniqueMessages([
    ...currentCard.warnings,
    ...collectDrawingCorrectionMessages(currentCard.previewRows)
  ])
  return messages.filter((message) => isDrawingCorrectionMessage(message, currentCard.previewRows, currentCard.sheetType || sheetType.value))
})
const drawingAnomalyWarnings = computed(() => {
  if (sheetType.value === 'mold_repair') return []
  return uniqueMessages([
    ...currentCard.warnings,
    ...currentCard.errors,
    ...collectDrawingCorrectionMessages(currentCard.previewRows),
  ]).filter((message) => isDrawingAnomalyWarning(message))
})
const noDrawingRows = computed(() => sheetType.value === 'hardware'
  ? previewRows.value.filter((item) => !rowHasDrawing(item))
  : [])
const repairExceptions = computed(() => repairCard.exceptions.length ? repairCard.exceptions : [])
const visiblePreviewRows = computed(() => listExpanded.value ? previewRows.value : previewRows.value.slice(0, COLLAPSED_ROW_COUNT))
const visibleRepairRows = computed(() => listExpanded.value ? repairExceptions.value : repairExceptions.value.slice(0, COLLAPSED_ROW_COUNT))
const activeRowCount = computed(() => sheetType.value === 'mold_repair' ? repairExceptions.value.length : previewRows.value.length)
const isCurrentListEmpty = computed(() => activeRowCount.value === 0)
const hasHiddenRows = computed(() => activeRowCount.value > COLLAPSED_ROW_COUNT)
const hiddenCount = computed(() => Math.max(activeRowCount.value - COLLAPSED_ROW_COUNT, 0))
const listToggleText = computed(() => listExpanded.value ? '收起明细' : `展开全部 ${hiddenCount.value} 条`)
const emptyTitle = computed(() => sheetType.value === 'mold_repair' ? '请先上传修图改图图纸' : `请先上传${sheetTypeLabel.value}`)
const emptyDesc = computed(() => sheetType.value === 'mold_repair' ? '识别后的修图改图异常会在这里预览' : `${sheetTypeLabel.value}解析后，明细会在这里预览`)
const approvalNodes = computed(() => {
  const nodes = approvalLaunchConfig.value?.nodes || []
  return nodes.filter((node) => nodeTypeValue(node) === 'approval')
})
const selectableApprovalNodes = computed(() => approvalNodes.value.filter((node) => nodeCanSelectUser(node)))
const approvalRenderNodes = computed(() => {
  if (!approvalNodes.value.length) return []
  return [
    ...approvalNodes.value.map((node) => ({ node, terminal: false })),
    { terminal: true, node: { nodeCode: 'END', nodeName: '结束', nodeType: 'end' } },
  ]
})
const designApprovalProcessLabel = computed(() => isStockPrepareSheetType(currentCard.sheetType || sheetType.value)
  ? '设计备料审批'
  : String(currentCard.designOrderType || 'new_model') === 'new_model' ? '设计新模审批' : '修改模审批')
const launchProcessName = computed(() => {
  const process = approvalLaunchConfig.value?.process || {}
  return process.processName || process.process_name || designApprovalProcessLabel.value
})
const designApprovalProcessPath = computed(() => approvalNodes.value.map((node) => launchNodeName(node).replace(/审批$/, '')).join(' -> ') || '-')

function createEmptyCard() {
  return {
    sessionId: 0,
    fileName: '',
    sheetType: '',
    moldCode: '',
    moldCodeMatched: false,
    warnings: [],
    errors: [],
    missingItems: [],
    validationWarnings: [],
    validationErrors: [],
    previewRows: [],
    canImport: false,
    parseCanImport: false,
    editable: true,
    readOnly: false,
    read_only: false,
    duplicateUpload: false,
    duplicateRequestNo: '',
    drawingProcessing: false,
    drawingProcessingStatus: 'completed',
    drawingProcessingMessage: '',
    processingPhase: '',
    progressPercent: null,
    drawingRematching: false,
    totalQuantity: 0,
    expectedDate: '',
    designOrderType: 'new_model',
    designOrderSubType: '',
    purchaseReason: '',
    remark: '',
    techRequirements: null,
    technicalRequirements: [],
    additionalProcessingFeeRules: [],
    urgencyLevel: 'normal',
    importMode: 'new_request',
    changeType: '',
    changeSubType: '',
    changeReason: '',
    requestNo: '',
    statusText: '',
    projectId: null,
    projectNo: '',
    moldId: null,
    moldNo: '',
  }
}

function createEmptyRepairCard() {
  return {
    fileName: '',
    factoryModel: '',
    oldDxf: '',
    baselineRequiredCount: 0,
    baselineMatchedCount: 0,
    baselineMissingParts: [],
    summaryModify: 0,
    summaryAdd: 0,
    summaryDelete: 0,
    totalExceptions: 0,
    exceptions: [],
    items: [],
    warnings: [],
    errors: [],
    missingItems: [],
    statusText: '',
    approvalBatchId: null,
    approvalGroupToken: '',
    approvalStatus: 'draft',
    workflowInstanceId: null,
    currentNodeName: '',
    canSubmitApproval: false,
    approvalBatches: [],
  }
}

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text || fallback
}

function numberValue(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function numberText(value) {
  return numberValue(value).toFixed(3).replace(/\.?0+$/, '') || '0'
}

function normalizeList(value) {
  return Array.isArray(value) ? value.filter((item) => trimText(item)) : []
}

function uniqueMessages(values = []) {
  return Array.from(new Set(values.map((item) => trimText(item)).filter(Boolean)))
}

function isDrawingAnomalyWarning(message) {
  const text = trimText(message)
  if (!text) return false
  return /dxf|dwg|cad|编码|子图|拆图|图纸.*(?:失败|异常|不可用)|(?:失败|异常).*图纸/i.test(text)
}

function isEffectivelyEmptyPreviewRow(row = {}) {
  const identity = trimText(rowValue(row, 'item_name', 'itemName', 'material_name', 'materialName', 'spec_raw', 'specRaw', 'specification', 'item_code_full', 'itemCodeFull', 'material_no', 'materialNo'))
  const quantity = numberValue(rowValue(row, 'qty', 'quantity'))
  return !identity && quantity <= 0
}

function filterImportablePreviewRows(rows = []) {
  return Array.isArray(rows) ? rows.filter((row) => !isEffectivelyEmptyPreviewRow(row)) : []
}

function firstArrayValue(...values) {
  return values.find((value) => Array.isArray(value)) || []
}

function designPayloadObjects(source = {}) {
  const queue = [source]
  const result = []
  const seen = new Set()
  while (queue.length && result.length < 12) {
    const item = queue.shift()
    if (!item || typeof item !== 'object' || seen.has(item)) continue
    seen.add(item)
    result.push(item)
    ;['data', 'result', 'payload', 'state', 'card', 'parseResult', 'parse_result', 'designUpload', 'design_upload'].forEach((key) => {
      if (item[key] && typeof item[key] === 'object') queue.push(item[key])
    })
  }
  return result
}

function resolveDesignPayload(source = {}) {
  return designPayloadObjects(source).find((item) => {
    return [
      item.previewRows,
      item.preview_rows,
      item.rows,
      item.items,
      item.details,
      item.materials,
      item.errors,
      item.warnings,
      item.sessionId,
      item.session_id,
      item.fileName,
      item.file_name,
      item.moldCode,
      item.mold_code,
    ].some((value) => value !== undefined && value !== null)
  }) || source
}

function payloadValue(source = {}, ...keys) {
  for (const item of designPayloadObjects(source)) {
    for (const key of keys) {
      const value = item[key]
      if (value !== undefined && value !== null && value !== '') return value
    }
  }
  return undefined
}

function resolvePreviewRows(source = {}) {
  const collections = []
  for (const item of designPayloadObjects(source)) {
    const rows = firstArrayValue(item.previewRows, item.preview_rows, item.rows, item.items, item.details, item.materials)
    if (rows.length) collections.push(rows)
  }
  return mergeDesignUploadPreviewRows(resolveDesignUploadPreviewRows(source), ...collections)
}

function normalizeProcessingFeeRules(value) {
  if (!Array.isArray(value)) return []
  return value
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      ...item,
      id: item.id ?? item.ruleId ?? item.rule_id,
      processKeyword: item.processKeyword ?? item.process_keyword ?? '',
      unitPrice: item.unitPrice ?? item.unit_price,
      pricingNote: item.pricingNote ?? item.pricing_note ?? '',
      ruleScope: item.ruleScope ?? item.rule_scope ?? '',
      chargeMode: item.chargeMode ?? item.charge_mode ?? '',
      dimensionField: item.dimensionField ?? item.dimension_field ?? '',
      dimensionMin: item.dimensionMin ?? item.dimension_min,
      dimensionMax: item.dimensionMax ?? item.dimension_max,
      dimensionMinInclusive: item.dimensionMinInclusive ?? item.dimension_min_inclusive,
      dimensionMaxInclusive: item.dimensionMaxInclusive ?? item.dimension_max_inclusive,
      supplierId: item.supplierId ?? item.supplier_id,
      supplierCode: item.supplierCode ?? item.supplier_code ?? '',
      supplierName: item.supplierName ?? item.supplier_name ?? '',
      sourceReference: item.sourceReference ?? item.source_reference ?? '',
      remark: item.remark ?? '',
    }))
}

function normalizeBrand(value) {
  const text = trimText(value)
  if (!text) return '国产'
  if (/MISUMI\s*原厂/i.test(text)) return '进口'
  if (/米思米\s*原厂/.test(text)) return '国产'
  if (text.includes('进口')) return '进口'
  if (text.includes('国产')) return '国产'
  return text
}

function parseLwtDimensions(value) {
  const text = trimText(value)
  if (!text) return { length: null, width: null, height: null }
  const result = { length: null, width: null, height: null }
  const pattern = /([+-]?\d+(?:\.\d+)?)\s*([LWT])/gi
  let match
  while ((match = pattern.exec(text))) {
    const number = Number(match[1])
    if (!Number.isFinite(number)) continue
    const label = match[2].toUpperCase()
    if (label === 'L') result.length = number
    if (label === 'W') result.width = number
    if (label === 'T') result.height = number
  }
  return result
}

function isPositiveInteger(value) {
  const text = trimText(value)
  return /^\d+$/.test(text) && Number(text) > 0
}

function quantityValidationMessages(rows = []) {
  return rows
    .map((row, index) => {
      const quantity = rowValue(row, 'qty', 'quantity')
      return isPositiveInteger(quantity) ? '' : `第 ${Number(row?.rowIndex ?? index + 1)} 行请购数量必须为正整数。`
    })
    .filter(Boolean)
}

function isQuantityValidationError(message) {
  return /(?:请购数量|purchase\s*quantity|quantity).*(?:正整数|大于\s*0|positive|integer)|(?:正整数|positive\s*integer).*(?:请购数量|purchase\s*quantity|quantity)/i.test(trimText(message))
}

function normalizeQuantityValidationErrors(messages = [], rows = []) {
  const source = normalizeList(messages)
  const normalized = source.map((message) => isQuantityValidationError(message) ? '请购数量必须为正整数。' : message)
  return uniqueMessages([...normalized, ...quantityValidationMessages(rows)])
}

function normalizeSteelPreviewRow(row = {}) {
  const fieldAliases = {
    qty: ['quantity'],
    material_shape: ['materialShape', 'material_type', 'materialType'],
    material_type: ['materialType', 'material_shape', 'materialShape'],
    outer_diameter: ['outerDiameter'],
    inner_diameter: ['innerDiameter'],
    length: [],
    width: [],
    height: [],
    density: [],
    heat_treatment: ['heatTreatment'],
    unit_weight: ['unitWeight'],
    processing_technology: ['processingTechnology'],
    milling_surface: ['millingSurface'],
    chamfer_c: ['chamferC'],
    angle_degree: ['angleDegree'],
    deep_cooling: ['deepCooling'],
  }
  Object.entries(fieldAliases).forEach(([field, aliases]) => {
    if (row[field] !== undefined && row[field] !== null && row[field] !== '') return
    const value = rowValue(row, ...aliases)
    if (value !== '') row[field] = value
  })
  const dimensions = parseLwtDimensions(rowValue(row, 'spec_raw', 'specRaw', 'specification', 'spec'))
  Object.entries(dimensions).forEach(([field, value]) => {
    if (value == null || optionalNumber(row[field]) != null) return
    row[field] = value
    const camelField = field.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
    row[camelField] = value
  })
  row.brand = normalizeBrand(rowValue(row, 'brand', 'brandOrigin', 'brand_origin', 'originalFactory', 'original_factory'))
  if (row.material_shape === '圆环') row.material_shape = '圆环料'
  if (!row.material_type && row.material_shape) row.material_type = row.material_shape
  const shape = row.material_shape || row.material_type
  const density = optionalNumber(row.density)
  if (optionalNumber(row.unit_weight) == null && density != null) {
    const height = optionalNumber(row.height)
    const outer = optionalNumber(row.outer_diameter)
    const inner = optionalNumber(row.inner_diameter)
    const length = optionalNumber(row.length)
    const width = optionalNumber(row.width)
    let volume = 0
    if (shape === '方料' && length != null && width != null && height != null) {
      volume = length * width * height
    } else if (shape === '圆料' && outer != null && height != null) {
      volume = Math.PI * (outer / 2) ** 2 * height
    } else if (shape === '圆环料' && outer != null && inner != null && height != null) {
      volume = Math.PI * ((outer / 2) ** 2 - (inner / 2) ** 2) * height
    }
    if (volume > 0) {
      row.unit_weight = Number((volume * density / 1_000_000).toFixed(4))
      row.unitWeight = row.unit_weight
    }
  }
  // Steel rows must carry a 是/否 时效处理; default it and flag the row so the
  // price gets recalculated against that default.
  if (!['是', '否'].includes(trimText(row.post_treatment))) {
    row.post_treatment = '否'
    row.postTreatment = '否'
    row._requires_default_aging_reprice = true
  }
  return row
}

function cloneSteelTechRequirements(source = defaultSteelTechRequirements) {
  return {
    requirements: normalizeList(source?.requirements),
    tolerance_table: Array.isArray(source?.tolerance_table || source?.toleranceTable)
      ? (source.tolerance_table || source.toleranceTable).map((item) => ({ ...item }))
      : [],
  }
}

function resolveSteelTechRequirements(source = {}, rows = [], technicalRequirements = []) {
  const data = source?.data && typeof source.data === 'object' ? source.data : {}
  const rowRequirements = rows
    .map((row) => row?.techRequirements || row?.tech_requirements)
    .find((value) => value && typeof value === 'object')
  const directRequirements = [
    source.techRequirements,
    source.tech_requirements,
    data.techRequirements,
    data.tech_requirements,
    rowRequirements,
  ].find((value) => value && typeof value === 'object')
  const normalized = cloneSteelTechRequirements(directRequirements || {})
  if (!normalized.requirements.length) normalized.requirements = normalizeList(technicalRequirements)
  if (!normalized.requirements.length && !normalized.tolerance_table.length) return null
  return normalized
}

function normalizeDesignOrderType(value) {
  return String(value || 'new_model') === 'new_model' ? 'new_model' : 'repair_other'
}

function normalizeDesignUploadSheetType(value) {
  const normalized = String(value || '').trim().toLowerCase()
  if (['stock_prepare', 'stock-prepare', '备料', '备料清单'].includes(normalized)) return 'stock_prepare'
  if (['steel', '钢料', 'steel_plate'].includes(normalized)) return 'steel'
  if (['mold_repair', '修改图纸'].includes(normalized)) return 'mold_repair'
  if (['hardware', '五金', '五金清单'].includes(normalized)) return 'hardware'
  return normalized
}

function isStockPrepareSheetType(value = '') {
  return normalizeDesignUploadSheetType(value) === 'stock_prepare'
}

function isSteelLikeSheetType(value = '') {
  return ['steel', 'stock_prepare'].includes(normalizeDesignUploadSheetType(value))
}

function normalizeCard(rawSource = {}) {
  const source = resolveDesignPayload(rawSource)
  const authority = extractDesignUploadAuthority(rawSource)
  const sourceRows = resolvePreviewRows(rawSource)
  const importableRows = filterImportablePreviewRows(sourceRows)
  const normalizedSheetType = normalizeDesignUploadSheetType(payloadValue(rawSource, 'sheetType', 'sheet_type') ?? sheetType.value) || sheetType.value
  importableRows.forEach((row) => {
    row.brand = normalizeBrand(rowValue(row, 'brand', 'brandOrigin', 'brand_origin', 'originalFactory', 'original_factory'))
  })
  if (isSteelLikeSheetType(normalizedSheetType)) importableRows.forEach(normalizeSteelPreviewRow)
  const technicalRequirements = normalizeList(
    source.technicalRequirements ?? source.technical_requirements
  )
  const additionalProcessingFeeRules = normalizeProcessingFeeRules(
    payloadValue(rawSource, 'additionalProcessingFeeRules', 'additional_processing_fee_rules')
  )
  const resolvedTechRequirements = resolveSteelTechRequirements(
    source,
    importableRows,
    technicalRequirements
  )
  const techRequirements = isSteelLikeSheetType(normalizedSheetType)
    ? (resolvedTechRequirements || cloneSteelTechRequirements())
    : resolvedTechRequirements
  if (isSteelLikeSheetType(normalizedSheetType) && techRequirements) {
    importableRows.forEach((row) => {
      row.tech_requirements = cloneSteelTechRequirements(techRequirements)
    })
  }
  const drawingProcessing = isStockPrepareSheetType(normalizedSheetType)
    ? false
    : designUploadDrawingProcessing(rawSource)
  const quantityErrors = quantityValidationMessages(importableRows)
  const card = {
    ...createEmptyCard(),
    sessionId: Number(payloadValue(rawSource, 'sessionId', 'session_id') ?? 0),
    fileName: source.fileName ?? source.file_name ?? '',
    sheetType: normalizedSheetType,
    moldCode: authority.moldNo ?? payloadValue(rawSource, 'moldCode', 'mold_code') ?? '',
    moldCodeMatched: Boolean(source.moldCodeMatched ?? source.mold_code_matched),
    warnings: uniqueMessages([
      ...normalizeList(source.warnings),
      ...collectDrawingCorrectionMessages(importableRows)
    ]),
    errors: normalizeList(source.errors),
    missingItems: normalizeList(source.missingItems || source.missing_items),
    validationWarnings: normalizeList(source.validationWarnings || source.validation_warnings),
    validationErrors: normalizeList(source.validationErrors || source.validation_errors),
    previewRows: importableRows,
    canImport: Boolean(source.canImport ?? source.can_import)
      && !drawingProcessing
      && !quantityErrors.length,
    parseCanImport: Boolean(source.parseCanImport ?? source.parse_can_import ?? source.canImport ?? source.can_import),
    editable: source.editable !== false,
    readOnly: source.readOnly === true || source.read_only === true,
    read_only: source.read_only === true,
    duplicateUpload: Boolean(source.duplicateUpload ?? source.duplicate_upload),
    duplicateRequestNo: source.duplicateRequestNo ?? source.duplicate_request_no ?? '',
    drawingProcessing,
    drawingProcessingStatus: isStockPrepareSheetType(normalizedSheetType)
      ? 'completed'
      : (source.drawingProcessingStatus ?? source.drawing_processing_status ?? (drawingProcessing ? 'processing' : 'completed')),
    drawingProcessingMessage: isStockPrepareSheetType(normalizedSheetType)
      ? ''
      : (source.drawingProcessingMessage ?? source.drawing_processing_message ?? ''),
    processingPhase: source.processingPhase ?? source.processing_phase ?? source.phase ?? '',
    progressPercent: source.progressPercent ?? source.progress_percent ?? null,
    drawingRematching: Boolean(source.drawingRematching ?? source.drawing_rematching),
    totalQuantity: importableRows.reduce((sum, row) => sum + numberValue(rowValue(row, 'qty', 'quantity')), 0),
    expectedDate: payloadValue(rawSource, 'expectedDate', 'expected_date') ?? '',
    designOrderType: normalizeDesignOrderType(
      payloadValue(rawSource, 'designOrderType', 'design_order_type')
    ),
    designOrderSubType: payloadValue(rawSource, 'designOrderSubType', 'design_order_sub_type') ?? '',
    purchaseReason: payloadValue(rawSource, 'purchaseReason', 'purchase_reason') ?? '',
    remark: source.remark ?? '',
    techRequirements,
    technicalRequirements: techRequirements?.requirements || technicalRequirements,
    additionalProcessingFeeRules,
    urgencyLevel: payloadValue(rawSource, 'urgencyLevel', 'urgency_level', 'urgency') ?? 'normal',
    importMode: payloadValue(rawSource, 'importMode', 'import_mode') ?? 'new_request',
    changeType: payloadValue(rawSource, 'changeType', 'change_type') ?? '',
    changeSubType: payloadValue(rawSource, 'changeSubType', 'change_sub_type') ?? '',
    changeReason: payloadValue(rawSource, 'changeReason', 'change_reason', 'reason') ?? '',
    requestNo: source.requestNo ?? source.request_no ?? '',
    statusText: source.statusText ?? source.status_text ?? '',
    ...authority,
  }
  if (isStockPrepareSheetType(card.sheetType)) {
    card.moldCode = ''
    card.moldCodeMatched = false
    card.designOrderType = 'repair_other'
    card.designOrderSubType = ''
    card.purchaseReason = ''
    card.projectId = null
    card.projectNo = ''
    card.moldId = null
    card.moldNo = ''
  }
  if (card.designOrderType === 'new_model') card.purchaseReason = ''
  if (!card.expectedDate) card.expectedDate = buildDefaultExpectedDate(card)
  return card
}

// Seeds quantityDraft from the recognized new quantity so the confirm input
// starts on the value the parser proposed.
function normalizeRepairExceptions(value) {
  if (!Array.isArray(value)) return []
  return value.map((row) => {
    if (!row || typeof row !== 'object') return row
    const recognition = row.quantityRecognition || row.quantity_recognition || {}
    const suggested = recognition.newQty ?? recognition.new_qty
    return {
      ...row,
      quantityDraft: Number.isFinite(Number(suggested)) && Number(suggested) > 0 ? Number(suggested) : '',
    }
  })
}

function normalizeRepairApprovalBatches(value) {
  if (!Array.isArray(value)) return []
  return value
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      batchId: Number(item.batchId ?? item.batch_id ?? 0),
      batchType: item.batchType ?? item.batch_type ?? 'normal',
      groupToken: item.groupToken ?? item.group_token ?? '',
      approvalStatus: item.approvalStatus ?? item.approval_status ?? 'draft',
      itemCount: Number(item.itemCount ?? item.item_count ?? 0),
      uploadItemCount: Number(item.uploadItemCount ?? item.upload_item_count ?? 0) || null,
      inboundCount: Number(item.inboundCount ?? item.inbound_count ?? 0),
      isInbound: Boolean(item.isInbound ?? item.is_inbound),
      canApprove: Boolean(item.canApprove ?? item.can_approve),
      canSubmitApproval: Boolean(item.canSubmitApproval ?? item.can_submit_approval),
      blockedReason: item.blockedReason ?? item.blocked_reason ?? '',
      workflowInstanceId: Number(item.workflowInstanceId ?? item.workflow_instance_id ?? 0) || null,
      currentNodeName: item.currentNodeName ?? item.current_node_name ?? '',
    }))
}

function resolveMoldRepairPayload(source = {}) {
  return designPayloadObjects(source).find((item) => [
    item.fileName,
    item.file_name,
    item.factoryModel,
    item.factory_model,
    item.baselineRequiredCount,
    item.baseline_required_count,
    item.baselineMatchedCount,
    item.baseline_matched_count,
    item.baselineMissingParts,
    item.baseline_missing_parts,
    item.summaryModify,
    item.summary_modify,
    item.summaryAdd,
    item.summary_add,
    item.summaryDelete,
    item.summary_delete,
    item.totalExceptions,
    item.total_exceptions,
    item.exceptions,
    item.items,
    item.approvalBatchId,
    item.approval_batch_id,
    item.approvalBatches,
    item.approval_batches,
  ].some((value) => value !== undefined && value !== null)) || source
}

function normalizeRepairCard(source = {}, fileName = '') {
  const payload = resolveMoldRepairPayload(source)
  const exceptions = normalizeRepairExceptions(payload.exceptions)
  const quantityErrors = quantityValidationMessages(exceptions)
  return {
    ...createEmptyRepairCard(),
    fileName: payload.fileName ?? payload.file_name ?? fileName,
    factoryModel: payload.factoryModel ?? payload.factory_model ?? '',
    oldDxf: payload.oldDxf ?? payload.old_dxf ?? '',
    baselineRequiredCount: Number(payload.baselineRequiredCount ?? payload.baseline_required_count ?? 0),
    baselineMatchedCount: Number(payload.baselineMatchedCount ?? payload.baseline_matched_count ?? 0),
    baselineMissingParts: normalizeList(payload.baselineMissingParts || payload.baseline_missing_parts),
    summaryModify: Number(payload.summaryModify ?? payload.summary_modify ?? 0),
    summaryAdd: Number(payload.summaryAdd ?? payload.summary_add ?? 0),
    summaryDelete: Number(payload.summaryDelete ?? payload.summary_delete ?? 0),
    totalExceptions: Number(payload.totalExceptions ?? payload.total_exceptions ?? 0),
    exceptions,
    items: Array.isArray(payload.items) ? payload.items : [],
    warnings: normalizeList(payload.warnings),
    errors: uniqueMessages([...normalizeList(payload.errors), ...quantityErrors]),
    missingItems: normalizeList(payload.missingItems || payload.missing_items),
    statusText: payload.message ?? payload.statusText ?? payload.status_text ?? payloadValue(source, 'message', 'msg') ?? '已处理',
    approvalBatchId: Number(payload.approvalBatchId ?? payload.approval_batch_id ?? 0) || null,
    approvalGroupToken: payload.approvalGroupToken ?? payload.approval_group_token ?? '',
    approvalStatus: payload.approvalStatus ?? payload.approval_status ?? 'draft',
    workflowInstanceId: Number(payload.workflowInstanceId ?? payload.workflow_instance_id ?? 0) || null,
    currentNodeName: payload.currentNodeName ?? payload.current_node_name ?? '',
    canSubmitApproval: Boolean(payload.canSubmitApproval ?? payload.can_submit_approval),
    approvalBatches: normalizeRepairApprovalBatches(payload.approvalBatches ?? payload.approval_batches),
  }
}

function applyCard(source, options = {}) {
  Object.assign(currentCard, normalizeCard(source))
  if (currentCard.sheetType) sheetType.value = currentCard.sheetType
  Object.assign(repairCard, createEmptyRepairCard())
  previewRows.value = [...currentCard.previewRows]
  listExpanded.value = false
  uploadIssuesExpanded.value = false
  loaded.value = true
  if (options.reprice !== false) repriceDefaultedAgingRows()
}

function stopDrawingStatusPolling(sessionId) {
  const id = Number(sessionId)
  const timer = drawingStatusTimers.get(id)
  if (timer) clearTimeout(timer)
  drawingStatusTimers.delete(id)
  drawingStatusGenerations.set(id, (drawingStatusGenerations.get(id) || 0) + 1)
}

function stopAllDrawingStatusPolling() {
  const activeIds = new Set([...drawingStatusTimers.keys(), ...drawingStatusRequests])
  drawingStatusTimers.forEach((timer) => clearTimeout(timer))
  activeIds.forEach((id) => drawingStatusGenerations.set(id, (drawingStatusGenerations.get(id) || 0) + 1))
  drawingStatusTimers.clear()
  drawingStatusRequests.clear()
}

function startDrawingStatusPolling(sessionId) {
  const id = Number(sessionId)
  if (!id) return
  stopDrawingStatusPolling(id)
  const generation = drawingStatusGenerations.get(id) || 0
  const poll = async () => {
    if (!drawingStatusTimers.has(id) || drawingStatusGenerations.get(id) !== generation) return
    await refreshDrawingStatus(id, generation)
    if (drawingStatusTimers.has(id) && drawingStatusGenerations.get(id) === generation) drawingStatusTimers.set(id, setTimeout(poll, 700))
  }
  drawingStatusTimers.set(id, setTimeout(poll, 0))
}

async function refreshDrawingStatus(sessionId, generation = drawingStatusGenerations.get(Number(sessionId))) {
  const id = Number(sessionId)
  if (!id || drawingStatusRequests.has(id) || drawingStatusGenerations.get(id) !== generation) return
  drawingStatusRequests.add(id)
  try {
    const response = await designUploadApi.getDrawingProcessingStatus(id)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '图纸处理状态读取失败')
    if (drawingStatusGenerations.get(id) !== generation) return
    const status = response.data || response || {}
    const statusOverride = designUploadHasDrawingStatus(status)
      ? {
          drawingProcessing: designUploadDrawingProcessing(status),
          drawingProcessingStatus: designUploadDrawingStatus(status)
        }
      : {}
    const next = normalizeCard({ ...currentCard, ...status, ...statusOverride })
    if (next.drawingProcessing) {
      applyCard(next, { reprice: false })
      return
    }
    if (String(next.drawingProcessingStatus || '').toLowerCase() === 'failed') {
      stopDrawingStatusPolling(id)
      applyCard({ ...next, canImport: false, statusText: next.drawingProcessingMessage || '图纸处理未完成' })
      return
    }
    applyCard({
      ...next,
      drawingProcessing: true,
      drawingProcessingStatus: 'processing',
      drawingProcessingMessage: '正在生成最终结果，请稍候...',
      progressPercent: Math.max(Number(next.progressPercent) || 0, 90),
      canImport: false,
    }, { reprice: false })
    const resultResponse = await designUploadApi.getSessionResult(id)
    if (resultResponse.code !== API_CODE_SUCCESS) throw new Error(resultResponse.message || '设计上传结果读取失败')
    if (drawingStatusGenerations.get(id) !== generation) return
    const result = resultResponse.data || resultResponse || {}
    const resultStatus = designUploadDrawingStatus(result).toLowerCase()
    if (designUploadStatusIsProcessing(result)) {
      const processingResult = normalizeCard({ ...next, ...result })
      applyCard({
        ...processingResult,
        drawingProcessing: true,
        drawingProcessingStatus: resultStatus || 'processing',
        drawingProcessingMessage:
          result.drawingProcessingMessage
          || result.drawing_processing_message
          || '图纸匹配与归档处理中，请稍候。',
        progressPercent: Math.min(
          99,
          Math.max(
            Number(next.progressPercent) || 0,
            Number(result.progressPercent ?? result.progress_percent) || 0,
            90,
          ),
        ),
        canImport: false,
      }, { reprice: false })
      return
    }
    if (['failed', 'error', 'drawing_failed'].includes(resultStatus)) {
      stopDrawingStatusPolling(id)
      applyCard({
        ...next,
        ...result,
        drawingProcessing: false,
        drawingProcessingStatus: 'failed',
        drawingProcessingMessage: result.drawingProcessingMessage || result.drawing_processing_message || '图纸处理未完成',
        canImport: false,
        statusText: result.drawingProcessingMessage || result.drawing_processing_message || '图纸处理未完成',
      })
      return
    }
    const completed = normalizeCard({
      ...next,
      ...result,
      drawingProcessing: false,
      drawingProcessingStatus: 'completed',
      drawingProcessingMessage: '',
      parseCanImport: true,
      statusText: '',
      progressPercent: 100,
    })
    stopDrawingStatusPolling(id)
    const checked = await validateCurrentCard(completed)
    applyCard(checked)
  } catch (error) {
    if (drawingStatusGenerations.get(id) !== generation) return
    stopDrawingStatusPolling(id)
    applyCard({
      ...currentCard,
      drawingProcessing: false,
      drawingProcessingStatus: 'failed',
      drawingProcessingMessage: error?.message || '图纸处理状态查询失败',
      canImport: false,
      errors: uniqueMessages([...(currentCard.errors || []), error?.message || '图纸处理状态查询失败'])
    }, { reprice: false })
  } finally {
    drawingStatusRequests.delete(id)
  }
}

onBeforeUnmount(() => {
  stopAllDrawingStatusPolling()
})

function mergeValidationResult(card = currentCard, validation = {}) {
  const validationErrors = normalizeQuantityValidationErrors(validation.errors || [], card.previewRows)
  const validationWarnings = uniqueMessages(validation.warnings || []).filter((item) => !validationErrors.includes(item))
  const baseErrors = uniqueMessages(card.errors || []).filter((item) => !normalizeList(card.validationErrors).includes(item))
  const baseWarnings = uniqueMessages(card.warnings || []).filter((item) => !normalizeList(card.validationWarnings).includes(item))
  const errors = uniqueMessages([...baseErrors, ...validationErrors])
  const warnings = uniqueMessages([...baseWarnings, ...validationWarnings])
    .filter((item) => !errors.includes(item))
  const validationCanImport = validation.canImport ?? validation.can_import
  const parseCanImport = card.parseCanImport ?? card.parse_can_import ?? card.canImport
  return {
    ...card,
    errors,
    warnings,
    validationErrors,
    validationWarnings,
    parseCanImport: Boolean(parseCanImport),
    canImport: Boolean(parseCanImport && validationCanImport !== false && !errors.length),
  }
}

function validatePayloadFromCard(card = currentCard) {
  return {
    sessionId: card.sessionId,
    sheetType: card.sheetType || sheetType.value,
    moldCode: isStockPrepareSheetType(card.sheetType || sheetType.value) ? '' : designUploadMoldCode(card),
    previewRows: card.previewRows,
    pricingAlreadyEnriched: true,
  }
}

async function validateCurrentCard(card = currentCard) {
  const response = await designUploadApi.validate(validatePayloadFromCard(card))
  if (response.code !== API_CODE_SUCCESS) {
    const message = designUploadFailureMessage(response, '设计上传校验失败')
    return mergeValidationResult(card, { errors: [message], warnings: [message], canImport: false })
  }
  return mergeValidationResult(card, response.data || response || {})
}

function isGenericInterfaceError(message) {
  const text = trimText(message)
  return text.includes('接口异常') || /interface\s+error/i.test(text)
}

function designUploadFailureMessage(source = {}, fallback = '设计上传处理失败') {
  const errors = normalizeList(payloadValue(source, 'errors'))
  const warnings = normalizeList(payloadValue(source, 'warnings'))
  const message = trimText(errors[0] || warnings[0] || payloadValue(source, 'message', 'msg', 'error', 'detail'))
  if (message && !isGenericInterfaceError(message)) return message
  if (sheetType.value === 'mold_repair') {
    return '解析失败：请确认上传的是修图改图图纸文件，或稍后重试'
  }
  return `解析失败：请确认上传的是${sheetTypeLabel.value} Excel/CSV，文件内容与当前类型一致`
}

function responseHasUsableDesignPayload(response = {}) {
  if (sheetType.value === 'mold_repair') {
    const payload = resolveMoldRepairPayload(response)
    const hasExceptions = Array.isArray(payload?.exceptions) && payload.exceptions.length > 0
    const hasItems = Array.isArray(payload?.items) && payload.items.length > 0
    return Boolean(
      payload?.factoryModel
      || payload?.factory_model
      || payload?.fileName
      || payload?.file_name
      || Number(payload?.totalExceptions || payload?.total_exceptions || 0) > 0
      || Number(payload?.baselineRequiredCount || payload?.baseline_required_count || 0) > 0
      || Number(payload?.baselineMatchedCount || payload?.baseline_matched_count || 0) > 0
      || hasExceptions
      || hasItems
    )
  }
  const parsedCard = normalizeCard(response.data || response)
  return Boolean(parsedCard.previewRows.length)
}

function applyRepairCard(source, fileName) {
  Object.assign(repairCard, normalizeRepairCard(source, fileName))
  Object.assign(currentCard, createEmptyCard())
  loaded.value = true
  previewRows.value = []
  listExpanded.value = false
  uploadIssuesExpanded.value = false
}

function selectedFileName(file = {}) {
  return trimText(file?.name || file?.file?.name || file?.fileName || file?.originalFilename)
}

function clearResult() {
  stopAllDrawingStatusPolling()
  allowDuplicateImport.value = false
  Object.assign(currentCard, createEmptyCard())
  Object.assign(repairCard, createEmptyRepairCard())
  previewRows.value = []
  listExpanded.value = false
  uploadIssuesExpanded.value = false
  loaded.value = false
}

function handleSheetTypeTap(index) {
  const next = sheetTypeOptions[index]?.value || 'hardware'
  if (next === sheetType.value) return
  sheetType.value = next
  clearResult()
}

function handleExpectedDateChange(event) {
  currentCard.expectedDate = event?.detail?.value || ''
}

function handleOrderTypeChange(event) {
  if (isStockPrepareSheetType(sheetType.value)) {
    currentCard.designOrderType = 'repair_other'
    currentCard.designOrderSubType = ''
    currentCard.purchaseReason = ''
    currentCard.expectedDate = buildDefaultExpectedDate(currentCard)
    return
  }
  const index = Number(event?.detail?.value ?? 0)
  currentCard.designOrderType = orderTypeOptions[index]?.value || 'new_model'
  currentCard.designOrderSubType = ''
  if (currentCard.designOrderType === 'new_model') currentCard.purchaseReason = ''
  currentCard.expectedDate = buildDefaultExpectedDate(currentCard)
}

function handleUrgencyChange(event) {
  const index = Number(event?.detail?.value ?? 0)
  currentCard.urgencyLevel = urgencyOptions[index]?.value || 'normal'
}

function handlePurchaseReasonChange(event) {
  const index = Number(event?.detail?.value ?? 0)
  currentCard.purchaseReason = purchaseReasonOptions[index]?.value || ''
}

function buildDefaultExpectedDate(card = currentCard) {
  const days = calculateDefaultExpectedDays(card)
  if (days === null) return ''
  const date = new Date()
  date.setDate(date.getDate() + days)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function calculateDefaultExpectedDays(card = currentCard) {
  const lineCount = Array.isArray(card.previewRows) ? card.previewRows.length : 0
  const isNewModel = card.designOrderType === 'new_model'
  if (isStockPrepareSheetType(card.sheetType || sheetType.value)) return lineCount >= 10 ? 3 : 1
  if (card.sheetType === 'hardware') return isNewModel && lineCount >= 10 ? 15 : null
  if (isSteelLikeSheetType(card.sheetType || sheetType.value)) {
    if (isNewModel) return lineCount >= 10 ? 3 : 2
    return lineCount >= 10 ? 3 : 1
  }
  return null
}

function toggleListExpanded() {
  listExpanded.value = !listExpanded.value
}

function isAllowedDesignUploadFile(file = {}) {
  const fileName = selectedFileName(file)
  const reason = designUploadFileValidationReason(sheetType.value, fileName)
  if (reason === 'filename') {
    toast.showErrorToast(`文件名错误：${fileName}，${DESIGN_UPLOAD_FILENAME_HINT}`)
    return false
  }
  if (reason === 'extension') {
    toast.showErrorToast(sheetType.value === 'mold_repair' ? '修图改图仅支持 DXF 文件' : '设计料单仅支持 XLS、XLSX、CSV 文件')
    return false
  }
  return true
}

async function chooseUploadFile() {
  if (uploading.value) return
  let chosen
  try {
    chosen = normalizeChosenFile(await chooseFileCompat({
      extensions: sheetType.value === 'mold_repair' ? ['.dxf'] : ['.xls', '.xlsx', '.csv']
    }))
  } catch (error) {
    const message = chooseErrorMessage(error)
    if (message) toast.showErrorToast(`选择文件失败：${message}`)
    return
  }
  if (!chosen.path) {
    toast.showErrorToast('未选择文件')
    return
  }
  if (!isAllowedDesignUploadFile(chosen)) return
  await uploadSelectedFile(chosen)
}

async function uploadSelectedFile(file) {
  uploading.value = true
  try {
    const fileName = selectedFileName(file)
    const response = sheetType.value === 'mold_repair'
      ? await designUploadApi.uploadMoldRepair(file.path, fileName)
      : await designUploadApi.parse(file.path, sheetType.value, fileName)
    if (response.code !== API_CODE_SUCCESS && !responseHasUsableDesignPayload(response)) {
      toast.showErrorToast(designUploadFailureMessage(response, '设计上传处理失败'))
      return
    }
    if (sheetType.value === 'mold_repair') {
      applyRepairCard(response, fileName)
      toast.showSuccessToast(response.message || '修图改图已处理')
    } else {
      const parsedCard = normalizeCard(response.data || response)
      if (!parsedCard.previewRows.length) {
        applyCard(parsedCard)
        toast.showErrorToast(designUploadFailureMessage(response, '设计上传解析失败'))
        return
      }
      if (parsedCard.drawingProcessing && !isStockPrepareSheetType(parsedCard.sheetType)) {
        applyCard(parsedCard)
        startDrawingStatusPolling(parsedCard.sessionId)
        toast.showSuccessToast(designUploadUploadFeedback({
          fileName,
          rowCount: parsedCard.previewRows.length,
          groups: uploadIssueGroups.value,
          processing: true
        }))
        return
      }
      const checkedCard = await validateCurrentCard(parsedCard)
      applyCard(checkedCard)
      if (checkedCard.errors.length) {
        toast.showErrorToast(checkedCard.errors[0] || '设计上传校验未通过')
      } else {
        toast.showSuccessToast(designUploadUploadFeedback({
          fileName,
          rowCount: checkedCard.previewRows.length,
          groups: uploadIssueGroups.value
        }))
      }
    }
  } catch (error) {
    toast.showErrorToast(designUploadFailureMessage(error, '设计上传处理失败'))
  } finally {
    uploading.value = false
  }
}

async function confirmImport() {
  const quantityErrors = quantityValidationMessages(currentCard.previewRows)
  if (quantityErrors.length) {
    currentCard.errors = uniqueMessages([...(currentCard.errors || []), ...quantityErrors])
    toast.showErrorToast(quantityErrors[0])
    return
  }
  if (!canConfirmImport.value || submitting.value) return
  allowDuplicateImport.value = false
  if (currentCard.drawingProcessing) {
    toast.showToast(currentCard.drawingProcessingMessage || '图纸处理完成后才能导入')
    return
  }
  if (currentCard.duplicateUpload) {
    const confirmed = await confirmDialog(
      `当前清单为重复上传${currentCard.duplicateRequestNo ? `（已有申请：${currentCard.duplicateRequestNo}）` : ''}，是否仍要导入？`,
      '确认导入'
    )
    if (!confirmed) return
    allowDuplicateImport.value = true
  }
  const checkedCard = await validateCurrentCard(currentCard)
  applyCard(checkedCard)
  if (checkedCard.errors.length || !checkedCard.canImport) {
    toast.showErrorToast(checkedCard.errors[0] || '设计上传校验未通过，请先修正明细')
    return
  }
  if (currentCard.importMode === 'change_submit') {
    await submitImport()
    return
  }
  approvalPickerLoading.value = true
  approvalLaunchConfig.value = null
  openPickerNodeCode.value = ''
  resetApprovalOverrideForm()
  approvalPopup.value?.open?.('bottom')
  try {
    const response = await designUploadApi.getSessionApprovalLaunchConfig(currentCard.sessionId, currentCard.designOrderType)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '审批流程读取失败')
      closeApprovalPicker()
      return
    }
    approvalLaunchConfig.value = normalizeDesignApprovalConfig(response)
    const unnamedNode = approvalNodes.value.find((node) => designApprovalNodeCanSelectUser(node) && !launchNodeCandidateUsers(node).length)
    if (unnamedNode) {
      toast.showErrorToast(`${launchNodeName(unnamedNode)}未返回可选审批人员姓名，请检查流程配置`)
      closeApprovalPicker()
      return
    }
    resetApprovalOverrideForm()
  } finally {
    approvalPickerLoading.value = false
  }
}

function handleApprovalPopupChange(event = {}) {
  approvalPickerOpen.value = Boolean(event.show)
  if (!approvalPickerOpen.value && !approvalSubmitting.value) {
    openPickerNodeCode.value = ''
  }
}

function closeApprovalPicker() {
  approvalPopup.value?.close?.()
}

async function submitApprovalPicker() {
  if (approvalPickerLoading.value || approvalSubmitting.value || !approvalNodes.value.length) return
  const missingNode = selectableApprovalNodes.value.find((node) => {
    return isLaunchNodeRequired(node) && !approvalOverrideForm[launchNodeCode(node)]
  })
  if (missingNode) {
    toast.showErrorToast(`请选择“${launchNodeName(missingNode)}”的审批人员`)
    return
  }
  approvalSubmitting.value = true
  try {
    const success = await submitImport({ allowDuplicate: allowDuplicateImport.value })
    if (success) closeApprovalPicker()
  } finally {
    approvalSubmitting.value = false
  }
}

function designUploadMoldCode(card = currentCard) {
  if (isStockPrepareSheetType(card?.sheetType || sheetType.value)) return ''
  return trimText(card?.moldNo) || trimText(card?.moldCode)
}

function handleChangeTypeChange(event) {
  const index = Number(event?.detail?.value ?? 0)
  currentCard.changeType = changeTypeOptions[index]?.value || ''
  if (currentCard.changeType !== 'PROCESS_ABNORMAL') currentCard.changeSubType = ''
}

function handleChangeSubTypeChange(event) {
  const index = Number(event?.detail?.value ?? 0)
  currentCard.changeSubType = changeSubTypeOptions[index]?.value || ''
}

async function submitImport({ allowDuplicate = false } = {}) {
  const isStockPrepare = isStockPrepareSheetType(currentCard.sheetType || sheetType.value)
  if (isStockPrepare) {
    currentCard.moldCode = ''
    currentCard.moldNo = ''
    currentCard.moldId = null
    currentCard.designOrderType = 'repair_other'
    currentCard.designOrderSubType = ''
    currentCard.purchaseReason = ''
  }
  const quantityErrors = quantityValidationMessages(currentCard.previewRows)
  if (quantityErrors.length) {
    currentCard.errors = uniqueMessages([...(currentCard.errors || []), ...quantityErrors])
    toast.showErrorToast(quantityErrors[0])
    return false
  }
  if (isChangeSubmit.value && !trimText(currentCard.changeType)) {
    toast.showErrorToast('请选择变更类型')
    return false
  }
  if (isChangeSubmit.value && !trimText(currentCard.changeReason || currentCard.remark)) {
    toast.showErrorToast('请填写变更原因')
    return false
  }
  submitting.value = true
  try {
    const response = currentCard.importMode === 'change_submit'
      ? await designUploadApi.changeSubmit({
          sessionId: currentCard.sessionId,
          sheetType: currentCard.sheetType || sheetType.value,
          moldCode: designUploadMoldCode(currentCard),
          changeType: currentCard.changeType,
          changeSubType: currentCard.changeSubType || '',
          reason: currentCard.changeReason || currentCard.remark || '',
          urgency: currentCard.urgencyLevel || 'normal',
          previewRows: currentCard.previewRows,
        })
      : await designUploadApi.confirmImport({
          sessionId: currentCard.sessionId,
          sheetType: currentCard.sheetType || sheetType.value,
          moldCode: isStockPrepare ? '' : designUploadMoldCode(currentCard),
          designOrderType: isStockPrepare ? 'repair_other' : (currentCard.designOrderType || 'new_model'),
          designOrderSubType: isStockPrepare ? '' : (currentCard.designOrderSubType || ''),
          urgencyLevel: currentCard.urgencyLevel || 'normal',
          expectedDate: currentCard.expectedDate || '',
          purchaseReason: isStockPrepare ? '' : (currentCard.purchaseReason || ''),
          remark: currentCard.remark || '',
          allowDuplicate,
          previewRows: currentCard.previewRows,
        })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '确认导入失败')
      return
    }
    const data = response.data || response
    applyDesignUploadAuthority(currentCard, response)
    if (isStockPrepare) {
      currentCard.moldCode = ''
      currentCard.moldNo = ''
      currentCard.moldId = null
      currentCard.designOrderType = 'repair_other'
      currentCard.designOrderSubType = ''
      currentCard.purchaseReason = ''
    }
    currentCard.requestNo = data.draftNo ?? data.draft_no ?? data.requestNo ?? data.request_no ?? ''
    currentCard.statusText = data.message || (isChangeSubmit.value ? '设计变更已提交' : '已确认导入')
    toast.showSuccessToast(currentCard.statusText)
    return true
  } finally {
    submitting.value = false
  }
}

function resolveDesignApprovalProcessCode(designOrderType, sheetTypeValue = sheetType.value) {
  if (isStockPrepareSheetType(sheetTypeValue)) return 'design_stock_prepare_approval'
  return String(designOrderType || 'new_model') === 'new_model'
    ? 'design_new_model_approval'
    : 'design_modify_model_approval'
}

function resetApprovalOverrideForm() {
  Object.keys(approvalOverrideForm).forEach((key) => delete approvalOverrideForm[key])
  Object.keys(approvalPickerFilters).forEach((key) => delete approvalPickerFilters[key])
  selectableApprovalNodes.value.forEach((node) => {
    const code = launchNodeCode(node)
    const defaultUserIds = Array.isArray(node.approverUserIds || node.approver_user_ids)
      ? (node.approverUserIds || node.approver_user_ids).map(Number).filter(Boolean)
      : []
    approvalOverrideForm[code] = defaultUserIds[0] ? String(defaultUserIds[0]) : ''
    approvalPickerFilters[code] = { deptName: '', postName: '' }
  })
}

function launchNodeCode(node = {}) {
  return designApprovalNodeCode(node)
}

function launchNodeName(node = {}) {
  return designApprovalNodeName(node)
}

function launchNodeRoleIds(node = {}) {
  const value = node.roleIds || node.role_ids || []
  return Array.isArray(value) ? value.map(Number).filter(Boolean) : []
}

function nodeTypeValue(node = {}) {
  return node.nodeType || node.node_type || ''
}

function isLaunchNodeRequired(node = {}) {
  return (node.selectionMode || node.selection_mode) === 'role_user_select'
}

function launchNodeCandidateUsers(node = {}) {
  return designApprovalNodeCandidates(node)
}

function nodeCanSelectUser(node = {}) {
  return designApprovalNodeCanSelectUser(node)
}

function selectedApprovalUser(node = {}) {
  const selectedId = approvalOverrideForm[launchNodeCode(node)]
  if (!selectedId) return null
  return launchNodeCandidateUsers(node).find((user) => user.value === String(selectedId)) || null
}

function toggleNodePicker(node = {}) {
  const code = launchNodeCode(node)
  ensureNodePickerFilter(node)
  openPickerNodeCode.value = openPickerNodeCode.value === code ? '' : code
}

function selectLaunchNodeUser(node = {}, user = {}) {
  approvalOverrideForm[launchNodeCode(node)] = user.value
  openPickerNodeCode.value = ''
}

function filteredLaunchNodeUsers(node = {}) {
  const filters = ensureNodePickerFilter(node)
  const users = launchNodeCandidateUsers(node)
  return users.filter((user) => {
    const deptMatched = !filters.deptName || user.deptName === filters.deptName
    const postMatched = !filters.postName || user.postNames.includes(filters.postName)
    return deptMatched && postMatched
  })
}

function ensureNodePickerFilter(node = {}) {
  const code = launchNodeCode(node)
  if (!approvalPickerFilters[code]) approvalPickerFilters[code] = { deptName: '', postName: '' }
  return approvalPickerFilters[code]
}

function launchNodeDeptOptions(node = {}) {
  return ['全部部门', ...uniqueTexts(launchNodeCandidateUsers(node).map((user) => user.deptName))]
}

function launchNodePostOptions(node = {}) {
  return ['全部岗位', ...uniqueTexts(launchNodeCandidateUsers(node).flatMap((user) => user.postNames))]
}

function currentNodeDeptFilter(node = {}) {
  return ensureNodePickerFilter(node).deptName
}

function currentNodePostFilter(node = {}) {
  return ensureNodePickerFilter(node).postName
}

function launchNodeDeptIndex(node = {}) {
  const current = currentNodeDeptFilter(node)
  return Math.max(launchNodeDeptOptions(node).findIndex((item) => item === (current || '全部部门')), 0)
}

function launchNodePostIndex(node = {}) {
  const current = currentNodePostFilter(node)
  return Math.max(launchNodePostOptions(node).findIndex((item) => item === (current || '全部岗位')), 0)
}

function handleNodeDeptFilterChange(node = {}, event = {}) {
  const value = launchNodeDeptOptions(node)[Number(event.detail?.value || 0)] || '全部部门'
  ensureNodePickerFilter(node).deptName = value === '全部部门' ? '' : value
}

function handleNodePostFilterChange(node = {}, event = {}) {
  const value = launchNodePostOptions(node)[Number(event.detail?.value || 0)] || '全部岗位'
  ensureNodePickerFilter(node).postName = value === '全部岗位' ? '' : value
}

function normalizeTextList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item || '').trim()).filter(Boolean)
  const text = String(value || '').trim()
  return text ? [text] : []
}

function uniqueTexts(values = []) {
  return Array.from(new Set(values.map((item) => String(item || '').trim()).filter(Boolean)))
}

function userMetaText(user = {}) {
  return designApprovalUserMeta(user)
}

function userCandidateMetaText(user = {}) {
  return designApprovalUserMeta(user, false)
}

function launchNodeRuleText(node = {}) {
  const selectionMode = node.selectionMode || node.selection_mode
  const approverType = node.approverType || node.approver_type
  if (approverType === 'dept_head') return '不选则自动匹配部门主管，也可以指定本节点审批人'
  if (selectionMode === 'role_user_select') return '发起时必须从该角色人员中选择'
  const fixedNames = designApprovalFixedUserText(node)
  if (fixedNames) return `固定人员：${fixedNames}`
  return '按流程模板自动处理'
}

function nodeLaunchClassName(node = {}) {
  if (selectedApprovalUser(node)) return 'is-approved'
  return nodeCanSelectUser(node) ? 'is-current' : 'is-waiting'
}

function nodeLaunchStateLabel(node = {}) {
  if (selectedApprovalUser(node)) return '已选择'
  return nodeCanSelectUser(node) ? '待选择' : '自动'
}

function personInitial(name = '') {
  const text = String(name || '').trim()
  if (!text) return '-'
  if (/^[A-Za-z0-9_ -]+$/.test(text)) return text.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase()
  return text.slice(-2)
}

function rowKey(item, index) {
  return item.id || item.seq || rowValue(item, 'item_code_full', 'material_no', 'materialNo') || `${index}-${rowTitle(item, index)}`
}

function repairKey(item, index) {
  return item.exceptionId || item.exception_id || item.partNo || item.part_no || index
}

function repairExceptionId(item = {}) {
  return item.exceptionId ?? item.exception_id ?? ''
}

function repairSection(item = {}, ...keys) {
  for (const key of keys) {
    const value = item[key]
    if (value && typeof value === 'object') return value
  }
  return {}
}

function repairQuantityText(item = {}, ...keys) {
  const recognition = repairSection(item, 'quantityRecognition', 'quantity_recognition')
  const value = rowValue(recognition, ...keys)
  return value === '' ? '-' : numberText(value)
}

function repairDrawingQuantityValue(item = {}) {
  const recognition = repairSection(item, 'quantityRecognition', 'quantity_recognition')
  return rowValue(recognition, 'newQty', 'new_qty')
}

function repairUnitText(item = {}) {
  const recognition = repairSection(item, 'quantityRecognition', 'quantity_recognition')
  return displayText(recognition.unit, 'PCS')
}

function repairOrderedQuantityValue(item = {}) {
  const comparison = repairSection(item, 'quantityComparison', 'quantity_comparison')
  return rowValue(comparison, 'orderedQty', 'ordered_qty', 'mergedOrderedQty', 'merged_ordered_qty')
}

function repairOrderedText(item = {}) {
  const value = repairOrderedQuantityValue(item)
  return value === '' ? '-' : numberText(value)
}

function repairShortage(item = {}) {
  const comparison = repairSection(item, 'quantityComparison', 'quantity_comparison')
  return numberValue(rowValue(comparison, 'shortageQty', 'shortage_qty'))
}

const REPAIR_COST_SHEET_QUANTITY_KEYS = [
  'costSheetQty',
  'cost_sheet_qty',
  'costSheetQuantity',
  'cost_sheet_quantity',
  'accountingQty',
  'accounting_qty',
]
const REPAIR_COST_SHEET_CONTAINER_KEYS = [
  'costSheet',
  'cost_sheet',
  'costSheetLine',
  'cost_sheet_line',
  'costSheetLines',
  'cost_sheet_lines',
  'accountingSheet',
  'accounting_sheet',
  'accountingLines',
  'accounting_lines',
]
const REPAIR_COST_SHEET_LINE_QUANTITY_KEYS = ['quantity', 'qty', 'lineQuantity', 'line_quantity']

function repairCostSheetQuantityAggregate(values = []) {
  const availableValues = values.filter((value) => value !== '')
  if (!availableValues.length) return ''
  const numericValues = availableValues.map((value) => Number(value))
  if (numericValues.every((value) => Number.isFinite(value))) return numericValues.reduce((sum, value) => sum + value, 0)
  return availableValues[0]
}

function repairCostSheetQuantityFromSource(source, includeLineQuantity = false) {
  if (Array.isArray(source)) {
    return repairCostSheetQuantityAggregate(source.map((line) => {
      if (!line || typeof line !== 'object') return ''
      const directValue = rowValue(line, ...REPAIR_COST_SHEET_QUANTITY_KEYS)
      return directValue === '' ? rowValue(line, ...REPAIR_COST_SHEET_LINE_QUANTITY_KEYS) : directValue
    }))
  }
  if (!source || typeof source !== 'object') return ''
  const directValue = rowValue(source, ...REPAIR_COST_SHEET_QUANTITY_KEYS)
  if (directValue !== '') return directValue
  return includeLineQuantity ? rowValue(source, ...REPAIR_COST_SHEET_LINE_QUANTITY_KEYS) : ''
}

function repairCostSheetQuantityValue(item = {}) {
  const comparison = repairSection(item, 'quantityComparison', 'quantity_comparison')
  const directSources = [comparison, item]
  const nestedSources = directSources.flatMap((source) => REPAIR_COST_SHEET_CONTAINER_KEYS
    .map((key) => source?.[key])
    .filter((value) => value && typeof value === 'object'))

  for (const source of directSources) {
    const value = repairCostSheetQuantityFromSource(source)
    if (value !== '') return value
  }
  for (const source of nestedSources) {
    const value = repairCostSheetQuantityFromSource(source, true)
    if (value !== '') return value
  }

  const demandComparisons = rowValue(comparison, 'demandComparisons', 'demand_comparisons')
  if (Array.isArray(demandComparisons)) {
    const groupValues = demandComparisons.map((group) => {
      const directValue = repairCostSheetQuantityFromSource(group)
      if (directValue !== '') return directValue
      const nestedValue = group && typeof group === 'object'
        ? repairCostSheetQuantityFromSource(group.costSheet || group.cost_sheet, true)
        : ''
      return nestedValue
    })
    const value = repairCostSheetQuantityAggregate(groupValues)
    if (value !== '') return value
  }

  return ''
}

function repairCostSheetQuantityText(item = {}) {
  const value = repairCostSheetQuantityValue(item)
  return value === '' ? '待同步' : numberText(value)
}

function repairQuantityComparisonStatus(item = {}) {
  if (repairDrawingQuantityValue(item) === '') return '图纸数量待确认'
  if (repairCostSheetQuantityValue(item) === '') return '核算清单待同步'
  if (repairOrderedQuantityValue(item) === '') return '采购订单待同步'
  return '已完成三方比对'
}

function repairQuantityComparisonStatusClass(item = {}) {
  return repairQuantityComparisonStatus(item) === '已完成三方比对'
    ? 'repair-quantity-comparison-status is-ready'
    : 'repair-quantity-comparison-status is-pending'
}

const REPAIR_BUSINESS_CATEGORY_LABELS = {
  purchase: '采购',
  outsource: '委外',
  entrust: '委托',
  production: '生产',
}

function repairBusinessCategoryLabel(item = {}) {
  const receiver = repairSection(item, 'receiver')
  const category = trimText(rowValue(receiver, 'businessCategory', 'business_category'))
  return REPAIR_BUSINESS_CATEGORY_LABELS[category] || displayText(category)
}

const REPAIR_RECEIVER_TYPE_LABELS = {
  supplier: '供应商',
  processor: '加工商',
  partner: '合作方',
}

function repairReceiverText(item = {}) {
  const receiver = repairSection(item, 'receiver')
  const status = trimText(rowValue(receiver, 'receiverStatus', 'receiver_status'))
  const name = trimText(rowValue(receiver, 'receiverName', 'receiver_name'))
  const type = trimText(rowValue(receiver, 'receiverType', 'receiver_type'))
  const typeLabel = REPAIR_RECEIVER_TYPE_LABELS[type] || type

  if (status === 'partner_bound') {
    const receiverId = trimText(rowValue(receiver, 'receiverId', 'receiver_id'))
    return [typeLabel, name || (receiverId ? `ID ${receiverId}` : '')].filter(Boolean).join('：')
  }
  if (status === 'multiple_candidates') {
    const candidates = rowValue(receiver, 'candidateReceivers', 'candidate_receivers')
    const count = Array.isArray(candidates) ? candidates.length : 0
    return count ? `${count} 个候选订单` : '待确认候选订单'
  }
  if (status === 'type_matched') {
    return [typeLabel, '待绑定公司'].filter(Boolean).join(' · ')
  }
  return trimText(rowValue(receiver, 'matchReason', 'match_reason'))
}

function repairInboundLabel(item = {}) {
  const inbound = repairSection(item, 'inbound')
  if (inbound.isInbound ?? inbound.is_inbound) return '已入库'
  if (trimText(rowValue(inbound, 'checkStatus', 'check_status')) === 'ok') return '未入库'
  return '入库查询失败'
}

function repairInboundClass(item = {}) {
  const inbound = repairSection(item, 'inbound')
  if (inbound.isInbound ?? inbound.is_inbound) return 'repair-tag is-danger'
  if (trimText(rowValue(inbound, 'checkStatus', 'check_status')) === 'ok') return 'repair-tag is-success'
  return 'repair-tag is-warning'
}

// Mirrors the web client's 处理方式 column so mobile reviewers see the same
// verdict on every exception row.
function repairHandlingLabel(item = {}) {
  if (!(item.actionable ?? item.is_actionable)) return '仅展示'
  const inbound = repairSection(item, 'inbound')
  if (inbound.isInbound ?? inbound.is_inbound) return '待驳回'
  if (needsQuantityConfirm(item)) return '待确认数量'
  const receiver = repairSection(item, 'receiver')
  const status = trimText(rowValue(receiver, 'receiverStatus', 'receiver_status'))
  if (['type_matched', 'partner_bound', 'multiple_candidates', 'multi_category_matched'].includes(status)) {
    return '可审批'
  }
  return '待选择类型'
}

function repairStageLabel(item = {}) {
  const partStatus = repairSection(item, 'partStatus', 'part_status')
  return trimText(rowValue(partStatus, 'stageLabel', 'stage_label'))
}

function repairPartStatusLabel(item = {}) {
  const partStatus = repairSection(item, 'partStatus', 'part_status')
  return trimText(rowValue(partStatus, 'statusLabel', 'status_label'))
}

function repairPartStatusDescription(item = {}) {
  const partStatus = repairSection(item, 'partStatus', 'part_status')
  return trimText(rowValue(partStatus, 'description'))
}

function repairApprovalStatusLabel(value) {
  return {
    draft: '已登记，待订单触发',
    pending: '审批中',
    approved: '已通过',
    rejected: '已驳回',
    not_required: '无需审批',
    superseded: '已被替代',
  }[trimText(value)] || '已登记，待订单触发'
}

function repairApprovalStatusClass(value) {
  const status = trimText(value)
  if (status === 'approved') return 'repair-tag is-success'
  if (status === 'rejected' || status === 'superseded') return 'repair-tag is-danger'
  if (status === 'pending') return 'repair-tag is-primary'
  return 'repair-tag is-warning'
}

function repairBatchTypeLabel(value) {
  return trimText(value) === 'inbound_blocked' ? '已入库待驳回' : '未入库正常审批'
}

function repairApprovalNextActionText(card = {}) {
  const status = trimText(card.approvalStatus)
  if (status === 'approved') return '审批已通过，等待正式图纸发布'
  if (status === 'pending') return '审批流程处理中'
  if (status === 'rejected') return '审批已驳回，可按最新异常重新处理'
  if (status === 'superseded') return '该审批批次已被新版本替代'
  if (card.canSubmitApproval) return '已满足审批条件，等待提交审批'
  return '采购或委外订单实际使用该零件后触发审批'
}

function needsQuantityConfirm(item = {}) {
  const recognition = repairSection(item, 'quantityRecognition', 'quantity_recognition')
  const status = trimText(rowValue(recognition, 'status'))
  return Boolean(item.actionable ?? item.is_actionable) && status === 'needs_confirmation'
}

async function confirmRepairQuantity(item = {}) {
  const exceptionId = repairExceptionId(item)
  if (!exceptionId || quantityConfirmingId.value) return

  const newQty = Number(item.quantityDraft)
  if (!Number.isFinite(newQty) || newQty < 1) {
    toast.showToast('请输入不小于 1 的新图数量')
    return
  }

  quantityConfirmingId.value = String(exceptionId)
  try {
    const response = await designUploadApi.confirmMoldRepairQuantity(exceptionId, { newQty })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '新图数量确认失败')
      return
    }
    toast.showSuccessToast('新图数量已确认')
    applyRepairQuantityResult(item, response.data)
  } finally {
    quantityConfirmingId.value = ''
  }
}

// The confirm endpoint returns the recalculated row, so patch it in place
// instead of forcing the user to re-upload the drawing.
function applyRepairQuantityResult(item, data) {
  const payload = data && typeof data === 'object' ? data : {}
  const recognition = repairSection(payload, 'quantityRecognition', 'quantity_recognition')
  const comparison = repairSection(payload, 'quantityComparison', 'quantity_comparison')

  if (Object.keys(recognition).length) {
    item.quantityRecognition = { ...repairSection(item, 'quantityRecognition', 'quantity_recognition'), ...recognition }
  } else {
    const current = repairSection(item, 'quantityRecognition', 'quantity_recognition')
    item.quantityRecognition = { ...current, newQty: Number(item.quantityDraft), status: 'confirmed' }
  }
  if (Object.keys(comparison).length) {
    item.quantityComparison = { ...repairSection(item, 'quantityComparison', 'quantity_comparison'), ...comparison }
  }
  if (payload.inbound) item.inbound = { ...repairSection(item, 'inbound'), ...payload.inbound }
  if (payload.receiver) item.receiver = { ...repairSection(item, 'receiver'), ...payload.receiver }
  item.quantityDraft = ''
}

function rowTitle(item = {}, index = 0) {
  return displayText(rowValue(item, 'item_name', 'material_name', 'materialName', 'name', 'part_name', 'partName'), `明细 ${index + 1}`)
}

function rowHasDrawing(item = {}) {
  const status = trimText(rowValue(item, 'drawing_status', 'drawingStatus'))
  if (status) return ['has_drawing', 'available'].includes(status)
  if (rowValue(item, 'drawing_match', 'drawingMatch') === true) return true
  return ['有图', 'has_drawing', 'available'].includes(trimText(rowValue(item, 'drawing_flag', 'drawingFlag')).toLowerCase())
}

function confirmDialog(content, title = '确认操作') {
  return new Promise((resolve) => {
    if (typeof uni.showModal !== 'function') {
      resolve(true)
      return
    }
    uni.showModal({ title, content, confirmText: '确认', cancelText: '取消', success: (result) => resolve(Boolean(result?.confirm)), fail: () => resolve(false) })
  })
}

async function rematchNoDrawing() {
  if (!currentCard.sessionId || currentCard.drawingProcessing || currentCard.drawingRematching) return
  currentCard.drawingRematching = true
  try {
    const response = await designUploadApi.rematchNoDrawing(currentCard.sessionId)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '无图明细重新匹配失败')
    const data = response.data || response || {}
    if (designUploadRematchIsProcessing(data)) {
      applyCard({
        ...currentCard,
        ...data,
        drawingRematching: false,
        drawingProcessing: true,
        drawingProcessingStatus: 'processing',
        drawingProcessingMessage: '图纸处理已重新启动，请稍候。',
        canImport: false,
      }, { reprice: false })
      startDrawingStatusPolling(currentCard.sessionId)
      toast.showToast('图纸处理已重新启动，请稍候')
      return
    }
    applyCard({
      ...currentCard,
      ...data,
      drawingRematching: false,
      drawingProcessing: false,
      drawingProcessingStatus: data.drawingProcessingStatus || data.drawing_processing_status || 'completed',
      drawingProcessingMessage: '',
      canImport: Boolean(data.canImport ?? data.can_import)
    })
    toast.showSuccessToast('无图明细重新匹配完成')
  } catch (error) {
    currentCard.drawingRematching = false
    toast.showErrorToast(error?.message || '无图明细重新匹配失败')
  }
}

function handleDrawingCorrection(message) {
  if (isStockPrepareSheetType(currentCard.sheetType || sheetType.value)) return
  const result = applyDrawingCorrectionByMessage(currentCard.previewRows, message, {
    sheetType: currentCard.sheetType || sheetType.value
  })
  if (!result.corrected) {
    toast.showToast('该提示没有可自动回填的图纸值，请按提示人工核对')
    return
  }
  if (result.quantityChanged) {
    currentCard.totalQuantity = currentCard.previewRows.reduce(
      (sum, row) => sum + numberValue(rowValue(row, 'qty', 'quantity')),
      0
    )
  }
  if (isSteelLikeSheetType(currentCard.sheetType || sheetType.value)) {
    recalculateSteelRow(result.row)
  }
  currentCard.warnings = currentCard.warnings.filter((item) => item !== message)
  toast.showSuccessToast('已按图纸修正对应行')
}

function canApplyDrawingCorrection(message) {
  return canEditCurrentPreview.value
    && isDrawingCorrectionMessage(message, currentCard.previewRows, currentCard.sheetType || sheetType.value)
}

function rowSubtitle(item = {}) {
  const code = displayText(rowValue(item, 'item_code_full', 'material_no', 'materialNo', 'part_no', 'partNo'), '')
  const spec = displayText(rowValue(item, 'spec_raw', 'specRaw', 'specification'), '')
  return [code, spec].filter(Boolean).join(' · ') || '-'
}

function rowStatusText(item = {}) {
  if (item.error || item.errors?.length) return '异常'
  if (item.warning || item.warnings?.length) return '提醒'
  if (rowValue(item, 'drawing_flag') === '有图') return '有图'
  return '正常'
}

function rowStatusClass(item = {}) {
  if (item.error || item.errors?.length) return 'item-status status-danger'
  if (item.warning || item.warnings?.length) return 'item-status status-warning'
  if (rowValue(item, 'drawing_flag') === '有图') return 'item-status status-primary'
  return 'item-status status-success'
}

function rowRemark(item = {}) {
  const errors = Array.isArray(item.errors) ? item.errors : []
  const warnings = Array.isArray(item.warnings) ? item.warnings : []
  const drawingMessage = rowValue(item, 'drawing_message')
  return displayText(item.error || item.warning || errors[0] || warnings[0] || drawingMessage, '')
}

function rowDetailRemark(item = {}) {
  return displayText(rowValue(item, 'remark'), '')
}

function isAttachedOrderRow(item = {}) {
  return displayText(rowValue(item, 'material_type', 'materialType'), '').includes('附图订购')
}

function attachedOrderMaterial(item = {}) {
  return displayText(rowValue(item, 'attached_order_material_mark', 'attachedOrderMaterialMark', 'material_mark', 'materialMark'))
}

function attachedOrderShape(item = {}) {
  return displayText(rowValue(item, 'attached_order_material_shape', 'attachedOrderMaterialShape'), '未识别')
}

function attachedOrderShapeIndex(item = {}) {
  const index = attachedOrderShapeOptions.indexOf(attachedOrderShape(item))
  return index >= 0 ? index : attachedOrderShapeOptions.length - 1
}

function applyCurrentPreviewEdit(item, columnKey, value) {
  if (!canEditCurrentPreview.value) return false
  const rowIndex = currentCard.previewRows.indexOf(item)
  if (rowIndex < 0) return false
  const nextRows = applyDesignUploadPreviewFieldEdit(
    currentCard.previewRows,
    rowIndex,
    columnKey,
    value,
    sheetType.value
  )
  if (nextRows === currentCard.previewRows) return false
  currentCard.previewRows = nextRows
  previewRows.value = [...nextRows]
  currentCard.totalQuantity = nextRows.reduce((sum, row) => sum + numberValue(rowValue(row, 'qty', 'quantity')), 0)
  const quantityErrors = quantityValidationMessages(nextRows)
  currentCard.errors = (currentCard.errors || []).filter((message) => !String(message).includes('请购数量必须为正整数'))
  if (quantityErrors.length) currentCard.errors = uniqueMessages([...(currentCard.errors || []), ...quantityErrors])
  currentCard.canImport = Boolean(
    (currentCard.parseCanImport ?? currentCard.parse_can_import)
    && !currentCard.drawingProcessing
    && !(currentCard.errors || []).length
  )
  if (sheetType.value === 'hardware') syncHardwareAccounting(nextRows[rowIndex])
  return true
}

function handleHardwareQuantityChange(item, event = {}) {
  applyCurrentPreviewEdit(item, 'hardware_qty', event?.detail?.value)
}

function handleHardwareTextChange(item, field, event = {}) {
  applyCurrentPreviewEdit(item, field === 'brand' ? 'hardware_brand' : field, event?.detail?.value)
}

function handleHardwareDimensionChange(item, field, event = {}) {
  applyCurrentPreviewEdit(item, `hardware_${field}`, event?.detail?.value)
}

function hardwareDimensionFields(item = {}) {
  const candidates = [
    { key: 'outer_diameter', alias: 'outerDiameter', label: '外直径(∅)' },
    { key: 'inner_diameter', alias: 'innerDiameter', label: '内直径(∅)' },
    { key: 'length', alias: '', label: '长(L)' },
    { key: 'width', alias: '', label: '宽(W)' },
    { key: 'height', alias: 'thickness', label: '厚(T)' },
  ]
  const drawing = rowValue(item, 'drawing_dimension_value', 'drawingDimensionValue')
  const drawingSource = drawing && typeof drawing === 'object' ? drawing : {}
  return candidates.filter((field) => rowValue(item, field.key, field.alias) !== '' || drawingSource[field.key] !== undefined || drawingSource[field.alias] !== undefined)
}

function syncHardwareAccounting(item = {}) {
  const unitPrice = designUploadHardwarePriceValue(item, 'hardware_accounting_unit_price')
  if (unitPrice === null) return
  const amount = Number((unitPrice * purchaseQuantity(item)).toFixed(2))
  item.accounting_amount = amount
  item.accountingAmount = amount
  if (!isAttachedOrderRow(item)) {
    item.total_price = amount
    item.totalPrice = amount
  }
}

function handleAttachedOrderShapeChange(item, event) {
  if (!canEditCurrentPreview.value) return
  const index = Number(event?.detail?.value ?? attachedOrderShapeOptions.length - 1)
  const value = attachedOrderShapeOptions[index] || '未识别'
  item.attached_order_material_shape = value
  item.attachedOrderMaterialShape = value
  if (canEditCurrentPreview.value) applyCurrentPreviewEdit(item, 'hardware_type', value)
}

function materialShape(item = {}) {
  const value = displayText(rowValue(item, 'material_shape', 'materialShape', 'material_type', 'materialType'), '方料')
  return value === '圆环' ? '圆环料' : value
}

function materialShapeIndex(item = {}) {
  const index = materialShapeOptions.indexOf(materialShape(item))
  return index >= 0 ? index : 0
}

function isRoundMaterial(item = {}) {
  return ['圆料', '圆环料'].includes(materialShape(item))
}

function handleMaterialShapeChange(item, event) {
  if (!canEditCurrentPreview.value) return
  const index = Number(event?.detail?.value ?? 0)
  const value = materialShapeOptions[index] || '方料'
  item.material_shape = value
  item.materialShape = value
  item.material_type = value
  item.materialType = value
  if (value === '方料') {
    item.outer_diameter = null
    item.outerDiameter = null
    item.inner_diameter = null
    item.innerDiameter = null
  } else {
    item.length = null
    item.width = null
    if (value === '圆料') {
      item.inner_diameter = null
      item.innerDiameter = null
    }
  }
  recalculateSteelRow(item)
}

function heatTreatmentIndex(item = {}) {
  const value = rowValue(item, 'heat_treatment', 'heatTreatment')
  const index = heatTreatmentOptions.findIndex((option) => option.value === value)
  return index >= 0 ? index : 0
}

function heatTreatmentLabel(item = {}) {
  const value = rowValue(item, 'heat_treatment', 'heatTreatment')
  return displayText(value, '未选择')
}

function handleHeatTreatmentChange(item, event) {
  if (!canEditCurrentPreview.value) return
  const index = Number(event?.detail?.value ?? 0)
  const value = heatTreatmentOptions[index]?.value || ''
  item.heat_treatment = value
  item.heatTreatment = value
}

function brandIndex(item = {}) {
  const value = normalizeBrand(rowValue(item, 'brand', 'brandOrigin', 'brand_origin', 'originalFactory', 'original_factory'))
  const index = brandOptions.findIndex((option) => option.value === value)
  return index >= 0 ? index : 0
}

function brandLabel(item = {}) {
  return normalizeBrand(rowValue(item, 'brand', 'brandOrigin', 'brand_origin', 'originalFactory', 'original_factory'))
}

function handleBrandChange(item, event) {
  if (!canEditCurrentPreview.value) return
  const index = Number(event?.detail?.value ?? 0)
  item.brand = brandOptions[index]?.value || '国产'
}

function handleSteelDimensionChange(item, field) {
  if (!canEditCurrentPreview.value) return
  const value = optionalNumber(item[field])
  item[field] = value === null ? null : Math.max(0, value)
  const aliases = {
    outer_diameter: 'outerDiameter',
    inner_diameter: 'innerDiameter',
  }
  if (aliases[field]) item[aliases[field]] = item[field]
  recalculateSteelRow(item)
}

function handleSteelQuantityChange(item) {
  if (!canEditCurrentPreview.value) return
  const rawQuantity = item.qty ?? item.quantity
  if (!isPositiveInteger(rawQuantity)) {
    const rowNo = Number(item.rowIndex)
    item._quantityError = rowNo > 0 ? `第 ${rowNo} 行请购数量必须为正整数。` : '请购数量必须为正整数。'
    currentCard.errors = uniqueMessages([...(currentCard.errors || []).filter((message) => !String(message).includes('请购数量必须为正整数')), item._quantityError])
    currentCard.canImport = false
    toast.showErrorToast(item._quantityError)
    return
  }
  delete item._quantityError
  const quantity = Number(rawQuantity)
  item.qty = quantity
  item.quantity = quantity
  currentCard.errors = (currentCard.errors || []).filter((message) => !String(message).includes('请购数量必须为正整数'))
  const decisionStatus = rowValue(item, '_scrap_decision_status', 'scrapDecisionStatus', 'scrap_decision_status')
  if (decisionStatus === 'active') {
    const reservedQuantity = Math.min(idleQuantity(item), quantity)
    item._scrap_reserved_quantity = reservedQuantity
    item._scrap_purchase_quantity_after_deduction = Math.max(0, quantity - reservedQuantity)
  } else if (decisionStatus === 'skipped') {
    item._scrap_purchase_quantity_after_deduction = quantity
  }
  currentCard.totalQuantity = currentCard.previewRows.reduce((sum, row) => sum + numberValue(rowValue(row, 'qty', 'quantity')), 0)
  recalculateSteelRow(item)
  currentCard.canImport = Boolean(
    (currentCard.parseCanImport ?? currentCard.parse_can_import)
    && !currentCard.drawingProcessing
    && !(currentCard.errors || []).length
  )
}

function recalculateSteelRow(item) {
  const shape = materialShape(item)
  const height = numberValue(item.height)
  const density = numberValue(item.density)
  let volume = 0
  if (shape === '方料') {
    volume = numberValue(item.length) * numberValue(item.width) * height
    item.spec_raw = dimensionText(item.length) + 'L*' + dimensionText(item.width) + 'W*' + dimensionText(item.height) + 'T'
  } else if (shape === '圆料') {
    const outer = numberValue(item.outer_diameter)
    volume = Math.PI * Math.pow(outer / 2, 2) * height
    item.spec_raw = 'Φ' + dimensionText(item.outer_diameter) + '*' + dimensionText(item.height)
  } else if (shape === '圆环料') {
    const outer = numberValue(item.outer_diameter)
    const inner = numberValue(item.inner_diameter)
    volume = Math.PI * (Math.pow(outer / 2, 2) - Math.pow(inner / 2, 2)) * height
    item.spec_raw = 'Φ' + dimensionText(item.outer_diameter) + '*' + dimensionText(item.inner_diameter) + '*' + dimensionText(item.height)
  }
  item.specRaw = item.spec_raw
  const unitWeight = Math.max(0, volume * density / 1_000_000)
  item.unit_weight = Number(unitWeight.toFixed(4))
  item.unitWeight = item.unit_weight
  item.weight = Number((unitWeight * numberValue(rowValue(item, 'qty', 'quantity'))).toFixed(4))
  // Show a locally derived amount immediately, then let the backend overwrite it
  // with the authoritative ERP price.
  recalculateSteelPricing(item)
  requestSteelReprice(item)
}

function recalculateSteelPricing(item) {
  const unitPrice = optionalNumber(rowValue(item, 'material_unit_price', 'materialUnitPrice', 'unit_price', 'unitPrice'))
  const unitWeight = optionalNumber(rowValue(item, 'unit_weight', 'unitWeight'))
  const amount = unitPrice === null || unitWeight === null
    ? null
    : Number((unitPrice * unitWeight * purchaseQuantity(item)).toFixed(2))
  item.material_amount = amount
  item.materialAmount = amount
  item.total_price = amount
  item.totalPrice = amount
}

// Pricing fields the backend owns. Cleared before every reprice so a stale
// price is never shown next to new dimensions.
const STEEL_PRICE_FIELDS = [
  'unit_price', 'unitPrice', 'material_unit_price', 'materialUnitPrice',
  'material_amount', 'materialAmount', 'process_unit_price', 'processUnitPrice',
  'process_amount', 'processAmount', 'total_price', 'totalPrice',
  'final_price_source', 'finalPriceSource', 'steel_surcharge_amount', 'steelSurchargeAmount',
  'steel_base_unit_price', 'steelBaseUnitPrice', 'steel_surcharge_piece_fee', 'steelSurchargePieceFee',
  'steel_surcharge_rule_ids', 'steelSurchargeRuleIds',
  'steel_aging_price_id', 'steelAgingPriceId', 'steel_aging_unit_price', 'steelAgingUnitPrice',
  'steel_aging_amount', 'steelAgingAmount', 'steel_aging_partner_id', 'steelAgingPartnerId',
  'steel_aging_partner_name', 'steelAgingPartnerName', 'steel_long_fee_rule_id', 'steelLongFeeRuleId',
  'steel_long_fee_price', 'steelLongFeePrice', 'steel_long_fee_amount', 'steelLongFeeAmount',
  'steel_price_id', 'steelPriceId', 'steel_price_supplier_binding_id', 'steelPriceSupplierBindingId',
  'steel_base_amount', 'steelBaseAmount', 'steel_split_weight', 'steelSplitWeight',
]

function clearSteelPricing(item) {
  STEEL_PRICE_FIELDS.forEach((key) => { item[key] = null })
}

function setCalculationProcess(item, text) {
  item.calculation_process = text
  item.calculationProcess = text
}

function clearFailedSteelPrice(item) {
  clearSteelPricing(item)
  setCalculationProcess(item, '核价失败，请重新选择时效处理或修改尺寸后重试')
}

// Guards against out-of-order responses when a row is edited repeatedly.
const repriceTokens = new WeakMap()

function requestSteelReprice(item) {
  if (!item || !isSteelLikeSheetType(sheetType.value)) return
  clearSteelPricing(item)
  const treatment = trimText(rowValue(item, 'post_treatment', 'postTreatment'))
  if (!['是', '否'].includes(treatment)) {
    item.post_treatment = '否'
    item.postTreatment = '否'
  }
  setCalculationProcess(item, '正在按ERP价格重新核算...')
  repriceSteelRow(item)
}

async function repriceSteelRow(item) {
  const token = (repriceTokens.get(item) || 0) + 1
  repriceTokens.set(item, token)
  item._steel_price_loading = true
  try {
    const payload = { ...item }
    delete payload._steel_price_loading
    const stockPrepare = isStockPrepareSheetType(sheetType.value)
    const response = await designUploadApi.reprice({
      sheetType: stockPrepare ? 'stock_prepare' : 'steel',
      previewRows: [payload],
      moldCode: stockPrepare ? null : designUploadMoldCode(currentCard),
    })
    if (repriceTokens.get(item) !== token) return
    if (response.code !== API_CODE_SUCCESS) {
      clearFailedSteelPrice(item)
      toast.showErrorToast(response.message || '钢料核价失败，请稍后重试')
      return
    }
    const data = response.data && typeof response.data === 'object' ? response.data : {}
    const directPreviewRows = data.previewRows || data.preview_rows
    const repriceResult = designUploadRepriceResult(response)
    const pricedRow = repriceResult.row || firstArrayValue(directPreviewRows)[0]
    if (pricedRow) Object.assign(item, pricedRow)
    const warnings = repriceResult.warnings
    if (warnings.length) toast.showToast(warnings.join('；'))
  } finally {
    if (repriceTokens.get(item) === token) item._steel_price_loading = false
  }
}

// Steel rows arriving without a valid 时效处理 are defaulted and repriced, so the
// list never shows a price that predates the default.
function repriceDefaultedAgingRows() {
  if (!isSteelLikeSheetType(sheetType.value)) return
  currentCard.previewRows.forEach((row) => {
    if (!row || !row._requires_default_aging_reprice) return
    delete row._requires_default_aging_reprice
    setCalculationProcess(row, '正在按ERP基础价格核算...')
    requestSteelReprice(row)
  })
}

function dimensionText(value) {
  return numberValue(value).toFixed(4).replace(/\.?0+$/, '') || '0'
}

// Steel tolerance derivation, mirroring the web client's steelTolerance.js.
function parseToleranceRange(value) {
  const values = String(value || '').match(/[+-]?\d+(?:\.\d+)?/g)
  if (!values || values.length < 2) return null
  const range = values.slice(0, 2).map(Number)
  return range.every(Number.isFinite) ? range : null
}

function formatAllowedRange(nominalValue, toleranceValue) {
  const nominal = optionalNumber(nominalValue)
  const range = parseToleranceRange(toleranceValue)
  if (nominal === null || nominal <= 0 || !range) return '-'
  return `${dimensionText(nominal + range[0])}～${dimensionText(nominal + range[1])}`
}

function toleranceRuleBySequence(rules, sequence) {
  return rules.find((rule) => Number(rule?.seq) === sequence) || rules[sequence - 1] || null
}

const EMPTY_STEEL_TOLERANCE = Object.freeze({
  tier: '-',
  lengthRange: '-',
  widthRange: '-',
  thicknessRange: '-',
  diagonalTolerance: '-',
})

function calculateSteelTolerance(item = {}) {
  if (materialShape(item) !== '方料') return EMPTY_STEEL_TOLERANCE

  const length = optionalNumber(item.length)
  const width = optionalNumber(item.width)
  if (length === null || width === null || length <= 0 || width <= 0) return EMPTY_STEEL_TOLERANCE

  const specification = Math.max(length, width)
  const sequence = specification <= 500 ? 1 : specification <= 800 ? 2 : 3
  const rules = steelToleranceRows.value
  const rule = toleranceRuleBySequence(Array.isArray(rules) ? rules : [], sequence)
  if (!rule) return EMPTY_STEEL_TOLERANCE

  const lengthTolerance = rule.length_tol ?? rule.lengthTol
  const thicknessTolerance = rule.thick_tol ?? rule.thickTol
  const diagonalTolerance = rule.diag_tol ?? rule.diagTol
  return {
    tier: String(rule.spec || '-'),
    // Width intentionally uses the length tolerance, matching the web client.
    lengthRange: formatAllowedRange(length, lengthTolerance),
    widthRange: formatAllowedRange(width, lengthTolerance),
    thicknessRange: formatAllowedRange(item.height, thicknessTolerance),
    diagonalTolerance: String(diagonalTolerance || '-'),
  }
}

function steelToleranceValue(item = {}, field) {
  return calculateSteelTolerance(item)[field] || '-'
}

function hasSteelTolerance(item = {}) {
  return calculateSteelTolerance(item).tier !== '-'
}

function unitWeightText(item = {}) {
  return optionalNumberText(rowValue(item, 'unit_weight', 'unitWeight'), 4)
}

function removeRequirementSequence(value) {
  return String(value || '').replace(/^\s*\d+[.、]\s*/, '')
}

function optionalNumber(value) {
  if (value === undefined || value === null || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function optionalNumberText(value, precision = 2) {
  const parsed = optionalNumber(value)
  if (parsed === null) return '-'
  return parsed.toFixed(precision).replace(/\.?0+$/, '') || '0'
}

function idleQuantity(item = {}) {
  return numberValue(rowValue(
    item,
    '_scrap_reserved_quantity',
    'scrapReservedQuantity',
    'scrap_reserved_quantity',
    'usedQuantity',
    'used_quantity'
  ))
}

function purchaseQuantity(item = {}) {
  const value = rowValue(
    item,
    '_scrap_purchase_quantity_after_deduction',
    'purchaseQuantityAfterDeduction',
    'purchase_quantity_after_deduction'
  )
  return value === '' ? numberValue(rowValue(item, 'qty', 'quantity')) : numberValue(value)
}

function hardwarePriceText(item = {}, columnKey = '', precision = 2) {
  return optionalNumberText(designUploadHardwarePriceValue(item, columnKey), precision)
}

function steelPriceText(item = {}, columnKey = '', precision = 2) {
  return optionalNumberText(rowValue(item, columnKey), precision)
}

function steelPriceSourceText(item = {}) {
  const source = trimText(rowValue(item, 'final_price_source', 'finalPriceSource', 'price_source', 'priceSource'))
  return source ? designCodeLabel(source) : '-'
}

function calculationProcessRows(item = {}) {
  return designUploadCalculationProcessRows(item, sheetType.value)
}

function drawingFileName(item = {}) {
  return displayText(rowValue(item, 'drawing_file_name', 'drawingFileName', 'drawing_name', 'drawingName'), '图纸')
}

// The backend now ships drawing_preview_url with the parse result. The old
// standard-drawing-preview / misumi-drawing-preview endpoints were removed, so
// only the server-provided URL (or an attached-order drawing id) is used.
function drawingPreviewUrl(item = {}) {
  const explicitUrl = displayText(rowValue(item, 'drawing_preview_url', 'drawingPreviewUrl'), '')
  if (explicitUrl) return explicitUrl

  const source = displayText(rowValue(item, 'drawing_source', 'drawingSource'), '')
  const drawingId = rowValue(item, 'drawing_id', 'drawingId')
  if (source === '附图订购' && drawingId) return `/entrust/drawing/preview-file/${encodeURIComponent(drawingId)}`
  return ''
}

function absoluteDrawingUrl(item = {}) {
  const rawUrl = drawingPreviewUrl(item)
  if (!rawUrl || rawUrl.startsWith('\\\\')) return ''
  return resolveDrawingFileUrl(rawUrl)
}

// Same gate as the web preview table: the row must claim a drawing, the file
// must be reachable, and a preview URL must exist.
function canPreviewDrawing(item = {}) {
  const drawingStatus = displayText(rowValue(item, 'drawing_status', 'drawingStatus'), '')
  const accessStatus = displayText(rowValue(item, 'drawing_access_status', 'drawingAccessStatus'), '')
  if (drawingStatus && drawingStatus !== 'has_drawing') return false
  if (accessStatus === 'unavailable') return false
  return Boolean(absoluteDrawingUrl(item))
}

function isImageDrawing(item = {}, url = '') {
  const values = [
    url,
    drawingFileName(item),
    rowValue(item, 'drawing_file_path', 'drawingFilePath', 'drawing_pdf', 'drawingPdf'),
    rowValue(item, 'drawing_preview_url', 'drawingPreviewUrl')
  ]
  return values.some((value) => /\.(png|jpe?g|gif|bmp|webp)(?:[?#].*)?$/i.test(String(value || '')))
}

function downloadDrawing(url) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return downloadDrawingFileCompat(url, {
    header: token ? { Authorization: `Bearer ${token}` } : {},
  })
}

// H5 端 DXF 图纸预览：ERP 预览接口对 CAD 图纸返回 DXF 文本，浏览器无法直接显示，
// 交给 components/DxfDrawingPreview.vue 用 dxf-viewer 渲染
const dxfPreviewVisible = ref(false)
const dxfPreviewUrl = ref('')
const dxfPreviewFileName = ref('')
const drawingPreviewDialog = ref(null)
watch(dxfPreviewVisible, (visible) => {
  if (visible || !dxfPreviewUrl.value) return
  URL.revokeObjectURL(dxfPreviewUrl.value)
  dxfPreviewUrl.value = ''
  dxfPreviewFileName.value = ''
})
async function previewDrawing(item = {}) {
  const url = absoluteDrawingUrl(item)
  if (!url) {
    toast.showErrorToast('当前图纸缺少可预览地址')
    return
  }
  const fileName = drawingFileName(item)
  uni.showLoading({ title: '加载图纸', mask: true })
  try {
    // #ifdef H5
    const blob = await fetchDrawingBlob(url)
    let isImage = drawingContentTypeIsImage(blob.type)
    if (isImage === null) isImage = await sniffBlobImage(blob)
    if (!isImage && isImageDrawing(item, url)) isImage = true
    let isPdf = drawingContentTypeIsPdf(blob.type)
    if (isPdf === null) isPdf = await sniffBlobPdf(blob)
    if (!isPdf && (drawingFileIsPdf(fileName) || drawingFileIsPdf(url))) isPdf = true
    uni.hideLoading()
    if (isImage) {
      const objectUrl = URL.createObjectURL(blob)
      uni.previewImage({
        current: objectUrl,
        urls: [objectUrl],
        fail: () => {
          // H5 个别场景不支持 blob 预览时，退回新窗口查看
          window.open(objectUrl, '_blank')
        }
      })
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000)
      return
    }
    if (isPdf) {
      const objectUrl = URL.createObjectURL(blob)
      drawingPreviewDialog.value?.open?.({
        title: '设计上传图纸',
        fileName,
        mode: 'pdf',
        pdfUrl: objectUrl,
        releaseUrl: objectUrl,
      })
      return
    }
    const dxfText = await blob.text()
    if (!isDxfText(dxfText)) {
      // 不是图片也不是 DXF（如未知二进制），不要再触发浏览器下载
      toast.showErrorToast('无法预览该图纸，请下载后用 CAD 软件查看')
      return
    }
    dxfPreviewFileName.value = fileName
    dxfPreviewUrl.value = URL.createObjectURL(new Blob([dxfText], { type: 'application/dxf' }))
    dxfPreviewVisible.value = true
    return
    // #endif

    // #ifndef H5
    const response = await downloadDrawing(url)
    if (Number(response.statusCode || 0) !== API_CODE_SUCCESS) {
      throw new Error(`图纸加载失败 (${response.statusCode || '-'})`)
    }
    const filePath = response.tempFilePath || response.filePath
    if (!filePath) throw new Error('图纸加载失败')
    uni.hideLoading()
    const typeIsImage = drawingResponseIsImage(response)
    const resolvedIsImage = typeIsImage === null ? isImageDrawing(item, url) || null : typeIsImage
    if (resolvedIsImage === null) {
      uni.previewImage({
        current: filePath,
        urls: [filePath],
        fail: () => toast.showErrorToast('图纸预览失败')
      })
      return
    }
    if (resolvedIsImage) {
      uni.previewImage({
        current: filePath,
        urls: [filePath],
        fail: () => toast.showErrorToast('图纸预览失败')
      })
      return
    }
    if (drawingResponseIsDxf(response)) {
      // DXF/DWG 图纸小程序端无法渲染，给出明确提示而不是 openDocument 报错
      toast.showErrorToast('该图纸为 CAD 文件，小程序端暂不支持预览，请下载后用 CAD 软件查看')
      return
    }
    if (typeof uni.openDocument !== 'function') {
      toast.showErrorToast('当前设备暂不支持打开该图纸')
      return
    }
    uni.openDocument({
      filePath,
      showMenu: true,
      fail: () => toast.showErrorToast('图纸打开失败')
    })
    // #endif
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸加载失败')
  }
}

function rowValue(item = {}, ...keys) {
  return designUploadPreviewRowValue(item, ...keys)
}

function weightText(item = {}) {
  return optionalNumberText(rowValue(item, 'weight', 'totalWeight'), 4)
}

async function initPage(options = {}) {
  const ok = await authGuard(ACCESS_PERMISSIONS)
  if (!ok) return
  const allowed = sheetTypeOptions.map((item) => item.value)
  if (allowed.includes(options.sheetType)) sheetType.value = options.sheetType
  loaded.value = true
}

onLoad(initPage)
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#eef3f8; overflow:hidden; }
.page-scroll { height:100%; }
.page-shell { min-height:100%; padding:22rpx 24rpx calc(176rpx + env(safe-area-inset-bottom)); box-sizing:border-box; }
.hero-panel { min-height:176rpx; padding:28rpx; border-radius:18rpx; background:#102033; display:flex; align-items:center; justify-content:space-between; gap:18rpx; box-shadow:0 12rpx 30rpx rgba(15,23,42,.12); }
.hero-copy { flex:1; min-width:0; }
.page-title { display:block; font-size:40rpx; line-height:1.25; font-weight:900; color:#fff; }
.page-subtitle { display:block; margin-top:10rpx; font-size:24rpx; line-height:1.45; color:#cbd5e1; }
.hero-count { width:112rpx; height:112rpx; border-radius:18rpx; background:#ffffff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#1d4ed8; flex-shrink:0; }
.hero-count text:first-child { font-size:34rpx; line-height:1; font-weight:900; }
.hero-count text:last-child { margin-top:6rpx; font-size:21rpx; font-weight:800; color:#64748b; }
.top-panel { margin-top:18rpx; }
.type-panel,.result-card,.state-card,.material-card,.list-section { background:#fff; border:2rpx solid #dbe5f1; border-radius:18rpx; box-shadow:0 8rpx 24rpx rgba(15,23,42,.04); }
.type-panel { padding:18rpx; }
.type-scroll { width:100%; white-space:nowrap; }
.type-track { display:flex; align-items:center; min-width:100%; }
.type-chip { width:210rpx; height:86rpx; margin:0 12rpx 0 0; padding:0 16rpx; border:0; border-radius:16rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#475569; display:flex; align-items:center; justify-content:flex-start; gap:12rpx; box-sizing:border-box; }
.type-chip.active { background:#eff6ff; border-color:#93c5fd; color:#2563eb; box-shadow:0 8rpx 20rpx rgba(37,99,235,.12); }
.chip-icon { width:46rpx; height:46rpx; border-radius:13rpx; background:#e2e8f0; color:#475569; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.type-chip.active .chip-icon { background:#2563eb; color:#fff; }
.chip-icon text { font-size:22rpx; font-weight:900; }
.chip-main { flex:1; min-width:0; text-align:left; }
.chip-main text:first-child { display:block; font-size:24rpx; font-weight:900; line-height:1.2; }
.chip-main text:last-child { display:block; margin-top:5rpx; font-size:19rpx; font-weight:800; color:#94a3b8; line-height:1.2; }
.type-chip.active .chip-main text:last-child { color:#3b82f6; }
.upload-row { margin-top:14rpx; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.upload-current { flex:1; min-width:0; }
.upload-current text:first-child { display:block; font-size:21rpx; color:#94a3b8; }
.upload-current text:last-child { display:block; margin-top:4rpx; font-size:27rpx; font-weight:900; color:#0f172a; }
.upload-button { width:196rpx; height:70rpx; margin:0; padding:0 18rpx; border:0; border-radius:14rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:900; flex-shrink:0; }
.upload-button[disabled] { opacity:.65; }
.result-card { margin-top:16rpx; padding:22rpx; }
.result-head,.result-actions,.list-head,.material-head,.row-topline { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.result-main,.material-main { flex:1; min-width:0; }
.result-title,.empty-title,.material-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.result-subtitle,.section-tip,.empty-desc,.material-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; word-break:break-all; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; background:#eff6ff; border:2rpx solid #bfdbfe; color:#2563eb; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-warning { background:#fffbeb; border-color:#fde68a; color:#d97706; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.status-primary { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.metric-grid { display:grid; grid-template-columns:1fr .72fr .72fr; gap:12rpx; margin-top:18rpx; }
.repair-metric-grid { grid-template-columns:repeat(3,minmax(0,1fr)); }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:28rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.config-panel { margin-top:18rpx; padding-top:18rpx; border-top:2rpx solid #eef2f7; }
.config-head { display:flex; align-items:flex-end; justify-content:space-between; gap:16rpx; margin-bottom:16rpx; }
.config-head text:first-child { font-size:27rpx; font-weight:900; color:#0f172a; }
.config-head text:last-child { font-size:21rpx; color:#94a3b8; }
.form-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.form-grid .field-block:first-child { grid-column:1 / 3; }
.choice-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; margin-top:16rpx; }
.choice-grid .full-width { grid-column:1 / 3; }
.field-grid { margin-top:18rpx; display:grid; grid-template-columns:1fr; gap:16rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.required-mark { color:#dc2626; }
.form-input { width:100%; height:70rpx; padding:0 18rpx; border-radius:12rpx; border:2rpx solid #dbe5f1; background:#f8fafc; color:#0f172a; font-size:25rpx; font-weight:800; box-sizing:border-box; }
.remark-field { position:relative; margin-top:16rpx; }
.form-textarea { width:100%; min-height:136rpx; padding:16rpx 18rpx 42rpx; border-radius:12rpx; border:2rpx solid #dbe5f1; background:#f8fafc; color:#0f172a; font-size:25rpx; line-height:1.45; box-sizing:border-box; }
.text-count { position:absolute; right:16rpx; bottom:12rpx; font-size:20rpx; color:#94a3b8; }
.date-input,.select-input { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.select-input-value { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.select-input-icon,.people-filter-icon { flex:0 0 auto; }
.input-placeholder,.input-placeholder-text { color:#94a3b8; font-weight:600; }
.input-value { color:#0f172a; font-weight:800; }
.notice-list { margin-top:14rpx; display:flex; flex-direction:column; gap:10rpx; }
.upload-issue-panel { margin-top:14rpx; padding:14rpx; border:2rpx solid #fed7aa; border-radius:14rpx; background:#fffaf5; }
.upload-issue-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.upload-issue-head > view { min-width:0; display:grid; gap:4rpx; }
.upload-issue-title { color:#0f172a; font-size:25rpx; font-weight:900; }
.upload-issue-count { color:#9a3412; font-size:20rpx; }
.upload-issue-toggle { flex:0 0 auto; height:50rpx; min-height:50rpx; margin:0; padding:0 12rpx; border:2rpx solid #fdba74; border-radius:10rpx; background:#fff; color:#c2410c; font-size:20rpx; font-weight:800; }
.upload-issue-groups { margin-top:12rpx; display:grid; gap:10rpx; }
.upload-issue-group { padding:12rpx; border:2rpx solid #fde68a; border-radius:12rpx; background:#fff; }
.upload-issue-group-drawing-anomaly { border-color:#fecaca; background:#fff1f2; }
.upload-issue-group-automatic { border-color:#bbf7d0; background:#f0fdf4; }
.upload-issue-group-drawing { border-color:#fde68a; background:#fffbeb; }
.upload-issue-group-other { border-color:#cbd5e1; background:#f8fafc; }
.upload-issue-group-head { display:flex; align-items:flex-start; justify-content:space-between; gap:10rpx; }
.upload-issue-group-head text:first-child { color:#334155; font-size:21rpx; line-height:1.35; font-weight:900; }
.upload-issue-group-head text:last-child { flex:0 0 auto; max-width:66%; color:#64748b; font-size:19rpx; line-height:1.35; text-align:right; word-break:break-word; }
.upload-issue-group-drawing-anomaly .upload-issue-group-head text:first-child { color:#b91c1c; }
.upload-issue-group-automatic .upload-issue-group-head text:first-child { color:#15803d; }
.upload-issue-group-drawing .upload-issue-group-head text:first-child { color:#b45309; }
.upload-issue-list { margin-top:8rpx; display:grid; gap:8rpx; }
.upload-issue-item { display:flex; align-items:center; gap:10rpx; min-width:0; padding:10rpx; border-radius:10rpx; background:rgba(255,255,255,.82); color:#475569; font-size:21rpx; line-height:1.4; }
.upload-issue-item > text { flex:1; min-width:0; word-break:break-word; }
.upload-issue-item .drawing-correction-button { min-width:138rpx; }
.notice-box { margin-top:14rpx; padding:14rpx; border-radius:12rpx; font-size:23rpx; line-height:1.45; }
.notice-box.warning { background:#fffbeb; color:#92400e; }
.notice-box.info { background:#eff6ff; color:#1d4ed8; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.notice-box.danger { background:#fef2f2; color:#b91c1c; }
.notice-box.success { background:#ecfdf5; color:#15803d; }
.drawing-anomaly-notice { display:grid; gap:6rpx; border:2rpx solid #fecaca; background:#fff1f2; color:#991b1b; }
.drawing-anomaly-notice .drawing-anomaly-title { font-weight:900; }
.drawing-anomaly-notice > text:not(.drawing-anomaly-title) { line-height:1.45; word-break:break-word; }
.repair-approval-summary { margin-top:14rpx; padding:16rpx; border:2rpx solid #dbeafe; border-radius:14rpx; background:#f8fbff; }
.repair-approval-head,.repair-approval-batch-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.repair-approval-title { color:#1e3a8a; font-size:24rpx; font-weight:900; }
.repair-approval-meta { display:block; margin-top:8rpx; color:#64748b; font-size:21rpx; line-height:1.45; }
.repair-approval-warning { color:#b45309; }
.repair-approval-batches { display:flex; flex-direction:column; gap:10rpx; margin-top:12rpx; }
.repair-approval-batch { padding:12rpx; border-radius:10rpx; background:#fff; border:2rpx solid #e2e8f0; color:#475569; font-size:21rpx; line-height:1.45; }
.repair-approval-batch > text { display:block; margin-top:6rpx; }
.drawing-progress-panel { margin-top:14rpx; padding:18rpx; border:2rpx solid #bfdbfe; border-radius:14rpx; background:#f8fbff; overflow:hidden; }
.drawing-progress-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.drawing-progress-copy { flex:1; min-width:0; }
.drawing-progress-title { display:block; color:#1e3a8a; font-size:25rpx; line-height:1.35; font-weight:900; }
.drawing-progress-description { display:block; margin-top:6rpx; color:#64748b; font-size:21rpx; line-height:1.45; word-break:break-word; }
.drawing-progress-percent { flex:0 0 auto; color:#2563eb; font-size:30rpx; line-height:1.2; font-weight:900; }
.drawing-progress-track { height:16rpx; margin-top:16rpx; border-radius:999rpx; background:#dbeafe; overflow:hidden; }
.drawing-progress-fill { height:100%; min-width:8rpx; border-radius:inherit; background:#2563eb; transition:width .35s ease; }
.drawing-progress-steps-scroll { width:100%; margin-top:24rpx; white-space:nowrap; }
.drawing-progress-steps { display:flex; min-width:900rpx; padding:0 6rpx 8rpx; box-sizing:border-box; }
.drawing-progress-step { position:relative; flex-basis:0; min-width:0; padding:16rpx 6rpx 0; border-top:4rpx solid #dbe3ee; color:#94a3b8; text-align:center; }
.drawing-progress-step-dot { position:absolute; top:-12rpx; left:50%; width:20rpx; height:20rpx; border:2rpx solid #dbe3ee; border-radius:50%; background:#fff; display:flex; align-items:center; justify-content:center; transform:translateX(-50%); box-sizing:border-box; }
.drawing-progress-step-dot text { font-size:14rpx; line-height:1; font-weight:900; }
.drawing-progress-step-label { display:block; color:inherit; font-size:19rpx; line-height:1.3; white-space:normal; word-break:break-all; }
.drawing-progress-step.is-completed { border-top-color:#67c23a; color:#529b2e; }
.drawing-progress-step.is-completed .drawing-progress-step-dot { border-color:#67c23a; background:#67c23a; color:#fff; }
.drawing-progress-step.is-active { border-top-color:#409eff; color:#2563eb; }
.drawing-progress-step.is-active .drawing-progress-step-dot { border-color:#409eff; background:#ecf5ff; color:#2563eb; }
.drawing-correction-list { margin-top:14rpx; display:grid; gap:10rpx; }
.drawing-correction-item { display:flex; align-items:center; gap:12rpx; padding:14rpx; border:1rpx solid #fcd34d; border-radius:12rpx; background:#fffbeb; color:#92400e; font-size:22rpx; line-height:1.45; }
.drawing-correction-item > text { flex:1; min-width:0; word-break:break-word; }
.drawing-correction-button { flex:0 0 auto; min-width:150rpx; height:54rpx; min-height:54rpx; margin:0; padding:0 14rpx; border:1rpx solid #f59e0b; border-radius:10rpx; background:#fff; color:#b45309; font-size:21rpx; font-weight:900; }
button::after { border:0; }
.ghost-btn,.primary-btn { margin:0; padding:0; border:0; height:68rpx; border-radius:14rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-btn[disabled] { opacity:.48; }
.result-actions { align-items:center; margin-top:20rpx; }
.action-btn { flex:1; }
.list-section { margin-top:18rpx; padding:20rpx; }
.list-head { align-items:center; margin-bottom:16rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.sheet-badge { flex-shrink:0; min-width:86rpx; height:46rpx; padding:0 14rpx; border-radius:999rpx; background:#eef4ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:22rpx; font-weight:900; }
.no-drawing-actions { margin:0 0 16rpx; padding:14rpx 16rpx; border:2rpx solid #fed7aa; border-radius:12rpx; background:#fff7ed; color:#9a3412; display:flex; align-items:center; justify-content:space-between; gap:14rpx; font-size:22rpx; }
.rematch-btn { flex:0 0 auto; min-width:220rpx; height:54rpx; margin:0; padding:0 16rpx; font-size:21rpx; }
.preview-list,.repair-list { display:flex; flex-direction:column; gap:14rpx; }
.material-card { padding:18rpx; box-shadow:none; }
.row-topline { align-items:center; margin-bottom:10rpx; }
.row-index { color:#94a3b8; font-size:22rpx; font-weight:900; }
.item-status { flex-shrink:0; padding:7rpx 12rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; }
.item-status text { font-size:21rpx; font-weight:900; }
.main-fields { display:grid; grid-template-columns:.72fr 1fr 1fr; gap:10rpx; margin-top:14rpx; }
.quantity-fields { grid-template-columns:repeat(3,minmax(0,1fr)); }
.field-cell { min-width:0; padding:14rpx 12rpx; border-radius:12rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.field-cell.primary { background:#eef4ff; border-color:#bfdbfe; }
.field-cell.pending { background:#fffbeb; border-color:#fde68a; }
.field-cell text:first-child { display:block; font-size:20rpx; color:#64748b; }
.field-cell text:last-child { display:block; margin-top:6rpx; font-size:24rpx; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.field-cell.primary text:last-child { color:#2563eb; }
.field-cell.pending text:last-child { color:#b45309; }
.repair-quantity-comparison { margin-top:14rpx; padding:14rpx; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#fff; }
.repair-quantity-comparison-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.repair-quantity-comparison-title { color:#0f172a; font-size:22rpx; font-weight:900; }
.repair-quantity-comparison-status { flex-shrink:0; padding:6rpx 10rpx; border-radius:999rpx; font-size:19rpx; font-weight:800; }
.repair-quantity-comparison-status.is-ready { background:#f0fdf4; color:#15803d; }
.repair-quantity-comparison-status.is-pending { background:#fffbeb; color:#b45309; }
.repair-quantity-comparison-grid { margin-top:12rpx; }
.steel-quantity-input { width:100%; height:38rpx; margin-top:4rpx; padding:0; color:#2563eb; font-size:24rpx; line-height:38rpx; font-weight:900; box-sizing:border-box; }
.field-cell.warning { background:#fff7ed; border-color:#fed7aa; }
.field-cell.warning text:last-child { color:#c2410c; }
.repair-confirm { margin-top:14rpx; padding:16rpx; border-radius:14rpx; background:#fff7ed; border:2rpx solid #fed7aa; }
.repair-confirm-label { display:block; font-size:21rpx; font-weight:900; color:#c2410c; }
.repair-confirm-row { display:flex; align-items:center; gap:12rpx; margin-top:12rpx; }
.repair-confirm-row .steel-quantity-input { flex:1; min-width:0; height:64rpx; margin-top:0; padding:0 16rpx; border:2rpx solid #fed7aa; border-radius:12rpx; background:#fff; line-height:64rpx; }
.repair-confirm-btn { flex:0 0 auto; width:150rpx; height:64rpx; margin:0; border:0; border-radius:12rpx; font-size:24rpx; }
.repair-tags { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:14rpx; }
.repair-tag { padding:8rpx 14rpx; border-radius:10rpx; background:#f1f5f9; color:#475569; font-size:20rpx; font-weight:800; }
.repair-tag.is-success { background:#f0fdf4; color:#16a34a; }
.repair-tag.is-danger { background:#fef2f2; color:#dc2626; }
.repair-tag.is-warning { background:#fff7ed; color:#c2410c; }
.repair-tag.is-primary { background:#eff6ff; color:#2563eb; }
.repair-receiver { display:block; margin-top:12rpx; font-size:21rpx; line-height:1.45; color:#64748b; }
.repair-status-detail { display:flex; flex-direction:column; gap:6rpx; margin-top:12rpx; padding:12rpx 14rpx; border-left:5rpx solid #93c5fd; background:#f8fafc; color:#475569; font-size:21rpx; line-height:1.45; }
.steel-editor { margin-top:14rpx; padding-top:14rpx; border-top:2rpx solid #eef2f7; }
.hardware-editor { margin-top:14rpx; padding-top:14rpx; border-top:2rpx solid #eef2f7; }
.hardware-editor-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; margin-bottom:12rpx; }
.hardware-editor-head view { min-width:0; display:grid; gap:4rpx; }
.hardware-editor-head text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.hardware-editor-head text:last-child { color:#64748b; font-size:20rpx; line-height:1.4; }
.hardware-control-grid,.hardware-dimension-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.hardware-dimension-grid { margin-top:12rpx; }
.hardware-control-field { min-width:0; }
.hardware-control-field > text { display:block; margin-bottom:8rpx; color:#64748b; font-size:20rpx; }
.hardware-edit-input { width:100%; height:64rpx; padding:0 14rpx; border:2rpx solid #dbe5f1; border-radius:12rpx; background:#f8fafc; color:#0f172a; font-size:23rpx; font-weight:800; box-sizing:border-box; }
.hardware-edit-input[disabled],.steel-number-field input[disabled] { opacity:.6; }
.steel-control-grid,.steel-dimension-grid,.steel-weight-grid,.steel-process-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.steel-control-grid.secondary { margin-top:12rpx; }
.steel-control-field,.steel-number-field { min-width:0; }
.steel-control-field > text:first-child,.steel-number-field > text:first-child { display:block; margin-bottom:8rpx; color:#64748b; font-size:20rpx; }
.steel-picker,.steel-control-field.readonly > text:last-child,.steel-number-field input { width:100%; height:64rpx; padding:0 14rpx; border-radius:12rpx; border:2rpx solid #dbe5f1; background:#f8fafc; box-sizing:border-box; }
.steel-picker { color:#2563eb; display:flex; align-items:center; justify-content:space-between; gap:8rpx; }
.steel-picker text { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:23rpx; font-weight:900; }
.steel-control-field.readonly > text:last-child { display:block; color:#0f172a; font-size:23rpx; line-height:64rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.steel-dimension-grid { margin-top:12rpx; }
.steel-number-field input { color:#0f172a; font-size:23rpx; font-weight:900; }
.steel-weight-grid { margin-top:14rpx; border:2rpx solid #dbe5f1; border-radius:12rpx; gap:0; overflow:hidden; }
.steel-weight-grid > view { min-width:0; padding:13rpx 14rpx; }
.steel-weight-grid > view:first-child { border-right:2rpx solid #eef2f7; }
.steel-weight-grid text:first-child { display:block; color:#64748b; font-size:20rpx; }
.steel-weight-grid text:last-child { display:block; margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.steel-process-grid { margin-top:12rpx; gap:0; border:2rpx solid #dbe5f1; border-radius:12rpx; overflow:hidden; }
.steel-process-grid > view { min-width:0; padding:12rpx 14rpx; border-right:2rpx solid #eef2f7; border-bottom:2rpx solid #eef2f7; }
.steel-process-grid > view:nth-child(2n) { border-right:0; }
.steel-process-grid > view:nth-last-child(-n+2) { border-bottom:0; }
.steel-process-grid text:first-child { display:block; color:#64748b; font-size:20rpx; }
.steel-process-grid text:last-child { display:block; margin-top:5rpx; color:#334155; font-size:22rpx; line-height:1.35; font-weight:800; word-break:break-all; }
.material-meta { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:12rpx; }
.material-meta text { padding:7rpx 12rpx; border-radius:999rpx; background:#f1f5f9; color:#475569; font-size:21rpx; }
.drawing-preview-button { width:100%; height:64rpx; margin:14rpx 0 0; padding:0 18rpx; border:2rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:900; }
.drawing-preview-button::after { border:0; }
.attached-order-fields { margin-top:14rpx; padding-top:14rpx; border-top:2rpx solid #eef2f7; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.attached-order-field { min-width:0; }
.attached-order-field > text:first-child { display:block; margin-bottom:8rpx; font-size:20rpx; color:#64748b; }
.attached-order-field > text:last-child { display:block; min-height:64rpx; padding:0 14rpx; border-radius:12rpx; background:#f8fafc; border:2rpx solid #edf2f7; color:#0f172a; font-size:23rpx; line-height:64rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.attached-order-picker { height:64rpx; padding:0 14rpx; border-radius:12rpx; background:#eff6ff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:space-between; gap:8rpx; box-sizing:border-box; }
.attached-order-picker text { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:23rpx; font-weight:900; }
.pricing-fields { margin-top:14rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); border:2rpx solid #dbe5f1; border-radius:12rpx; overflow:hidden; }
.pricing-field { min-width:0; padding:13rpx 14rpx; border-right:2rpx solid #eef2f7; }
.pricing-field:nth-child(2n) { border-right:0; }
.pricing-field:nth-child(n+3) { border-top:2rpx solid #eef2f7; }
.pricing-field text:first-child { display:block; font-size:20rpx; color:#64748b; }
.pricing-field text:last-child { display:block; margin-top:6rpx; font-size:24rpx; color:#0f172a; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.row-tolerance { margin-top:12rpx; border:2rpx solid #dbe5f1; border-radius:12rpx; overflow:hidden; }
.row-tolerance-head { display:flex; align-items:center; justify-content:space-between; padding:11rpx 14rpx; background:#eff6ff; }
.row-tolerance-head text:first-child { font-size:20rpx; font-weight:900; color:#1d4ed8; }
.row-tolerance-head text:last-child { font-size:21rpx; font-weight:900; color:#2563eb; }
.row-tolerance-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); }
.row-tolerance-grid > view { min-width:0; padding:11rpx 14rpx; border-top:2rpx solid #eef2f7; }
.row-tolerance-grid > view text:first-child { display:block; font-size:19rpx; color:#94a3b8; }
.row-tolerance-grid > view text:last-child { display:block; margin-top:4rpx; font-size:21rpx; color:#334155; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.calculation-field,.row-detail-remark { margin-top:12rpx; padding:13rpx 14rpx; border-left:5rpx solid #93c5fd; background:#f8fafc; }
.calculation-field text:first-child,.row-detail-remark text:first-child { display:block; font-size:20rpx; color:#64748b; }
.calculation-field text:last-child,.row-detail-remark text:last-child { display:block; margin-top:6rpx; font-size:22rpx; line-height:1.45; color:#334155; word-break:break-all; }
.idle-box { margin-top:12rpx; padding:12rpx; border-radius:12rpx; background:#fff7ed; color:#9a3412; font-size:22rpx; line-height:1.45; }
.empty-card { min-height:360rpx; padding:42rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; box-shadow:none; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.list-toggle { width:100%; height:72rpx; margin:18rpx 0 0; padding:0; border:0; border-radius:14rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#2563eb; font-size:24rpx; font-weight:900; }
.accounting-rules { margin-top:24rpx; padding-top:22rpx; border-top:2rpx solid #dbe5f1; }
.steel-technical-footer { margin-top:24rpx; padding-top:22rpx; border-top:2rpx solid #dbe5f1; }
.accounting-rules-title { display:block; font-size:29rpx; font-weight:900; color:#0f172a; }
.accounting-rules-subtitle { display:block; margin-top:22rpx; font-size:25rpx; font-weight:900; color:#334155; }
.rule-list { margin-top:14rpx; display:flex; flex-direction:column; }
.rule-row { display:flex; align-items:flex-start; gap:12rpx; padding:11rpx 0; border-bottom:2rpx solid #eef2f7; }
.rule-row:last-child { border-bottom:0; }
.rule-row text:first-child { width:36rpx; height:36rpx; border-radius:10rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; flex-shrink:0; font-size:20rpx; font-weight:900; }
.rule-row text:last-child { flex:1; min-width:0; font-size:22rpx; line-height:1.55; color:#475569; }
.rule-list.compact .rule-row { padding:9rpx 0; }
.fee-table { margin-top:14rpx; border:2rpx solid #dbe5f1; border-radius:12rpx; overflow:hidden; }
.fee-row { display:grid; grid-template-columns:1.2fr .7fr 1fr; min-height:58rpx; border-bottom:2rpx solid #eef2f7; }
.fee-row:last-child { border-bottom:0; }
.fee-row text { min-width:0; padding:12rpx; border-right:2rpx solid #eef2f7; display:flex; align-items:center; font-size:21rpx; line-height:1.35; color:#475569; box-sizing:border-box; word-break:break-all; }
.fee-row text:last-child { border-right:0; }
.fee-head { background:#f8fafc; }
.fee-head text { color:#334155; font-weight:900; }
.tolerance-scroll { width:100%; margin-top:14rpx; }
.tolerance-table { width:1000rpx; border:2rpx solid #dbe5f1; border-radius:12rpx; overflow:hidden; }
.tolerance-row { display:grid; grid-template-columns:90rpx 220rpx 230rpx 230rpx 230rpx; min-height:62rpx; border-bottom:2rpx solid #eef2f7; }
.tolerance-row:last-child { border-bottom:0; }
.tolerance-row text { min-width:0; padding:12rpx; border-right:2rpx solid #eef2f7; color:#475569; font-size:21rpx; line-height:1.35; display:flex; align-items:center; box-sizing:border-box; word-break:break-all; }
.tolerance-row text:last-child { border-right:0; }
.tolerance-head { background:#f8fafc; }
.tolerance-head text { color:#334155; font-weight:900; }
.floating-actions { position:fixed; left:0; right:0; bottom:0; z-index:20; padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); background:rgba(255,255,255,.96); border-top:2rpx solid #e2e8f0; box-shadow:0 -10rpx 24rpx rgba(15,23,42,.08); display:flex; gap:14rpx; box-sizing:border-box; }
.floating-actions .ghost-btn,.floating-actions .primary-btn { height:76rpx; border-radius:16rpx; }
.page-bottom-space { height:12rpx; }
.approval-sheet { height:86vh; max-height:1180rpx; border-radius:28rpx 28rpx 0 0; background:#fff; display:flex; flex-direction:column; overflow:hidden; }
.approval-sheet-head { padding:24rpx 24rpx 18rpx; border-bottom:2rpx solid #eef2f7; display:flex; align-items:flex-start; justify-content:space-between; gap:18rpx; }
.approval-sheet-title { display:block; font-size:32rpx; line-height:1.25; font-weight:900; color:#0f172a; }
.approval-sheet-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.4; color:#64748b; }
.sheet-close { width:60rpx; height:60rpx; margin:0; padding:0; border:0; border-radius:999rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.approval-scroll { flex:1; min-height:0; background:#f8fafc; }
.approval-hero-card { margin:20rpx 24rpx 0; padding:22rpx; border-radius:18rpx; background:#ffffff; border:2rpx solid #dbe5f1; display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.approval-eyebrow { display:block; font-size:22rpx; font-weight:900; color:#16a34a; }
.approval-main-title { display:block; margin-top:8rpx; font-size:31rpx; line-height:1.3; font-weight:900; color:#0f172a; word-break:break-all; }
.approval-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.approval-type-badge { min-width:76rpx; height:48rpx; padding:0 16rpx; border-radius:10rpx; border:2rpx solid #bbf7d0; background:#f0fdf4; color:#16a34a; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.approval-type-badge text { font-size:22rpx; font-weight:900; }
.approval-summary-grid { margin:16rpx 24rpx 0; display:grid; grid-template-columns:1fr 1fr; border:2rpx solid #dbe5f1; border-radius:18rpx; overflow:hidden; background:#fff; }
.approval-summary-item { min-width:0; padding:16rpx; border-right:2rpx solid #eef2f7; border-bottom:2rpx solid #eef2f7; }
.approval-summary-item:nth-child(2n) { border-right:0; }
.approval-summary-item:nth-last-child(-n+2) { border-bottom:0; }
.approval-summary-item text:first-child { display:block; font-size:21rpx; color:#64748b; }
.approval-summary-item text:last-child { display:block; margin-top:6rpx; font-size:24rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.approval-flow-panel { margin:16rpx 24rpx 28rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; }
.approval-section-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:18rpx; }
.approval-section-head text:first-child { font-size:29rpx; font-weight:900; color:#0f172a; }
.approval-section-head text:last-child { font-size:22rpx; color:#64748b; }
.approval-loading,.approval-empty { min-height:220rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; color:#64748b; font-size:24rpx; gap:12rpx; }
.approval-flow-list { display:flex; flex-direction:column; }
.approval-flow-item { display:flex; align-items:stretch; position:relative; }
.approval-rail { width:42rpx; flex-shrink:0; display:flex; justify-content:center; position:relative; }
.approval-rail::after { content:''; position:absolute; top:28rpx; bottom:-28rpx; width:2rpx; background:#dbe5f1; }
.approval-flow-item:last-child .approval-rail::after { display:none; }
.approval-dot { width:22rpx; height:22rpx; margin-top:10rpx; border-radius:999rpx; background:#cbd5e1; border:6rpx solid #fff; box-shadow:0 0 0 2rpx #dbe5f1; z-index:1; box-sizing:border-box; }
.approval-flow-item.is-current .approval-dot { background:#f97316; box-shadow:0 0 0 2rpx #fed7aa; }
.approval-flow-item.is-approved .approval-dot { background:#2563eb; box-shadow:0 0 0 2rpx #bfdbfe; }
.approval-node-card { flex:1; min-width:0; padding:0 0 16rpx; }
.approval-node-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.approval-node-name { display:block; font-size:26rpx; font-weight:900; color:#0f172a; }
.approval-node-rule { display:block; margin-top:2rpx; font-size:22rpx; line-height:1.35; color:#64748b; }
.approval-node-state { flex-shrink:0; font-size:21rpx; color:#94a3b8; font-weight:800; }
.approval-picker { margin-top:8rpx; }
.selected-person,.person-option { min-height:64rpx; padding:8rpx 12rpx; border-radius:12rpx; background:#f8fafc; border:2rpx solid #e2e8f0; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.selected-person { min-height:82rpx; padding:14rpx 12rpx; }
.person-option { width:100%; min-height:78rpx; margin:0 0 10rpx; padding:12rpx 12rpx; text-align:left; background:#fff; border-color:#e2e8f0; box-shadow:0 4rpx 12rpx rgba(15,23,42,.03); }
.person-option.active { background:#eff6ff; border-color:#93c5fd; box-shadow:0 6rpx 16rpx rgba(37,99,235,.08); }
.person-avatar { width:40rpx; height:40rpx; border-radius:999rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.person-avatar.system { width:58rpx; background:#e0ecff; color:#2563eb; }
.person-avatar text { font-size:18rpx; font-weight:900; }
.person-main { flex:1; min-width:0; }
.person-main text:first-child { display:block; font-size:23rpx; line-height:1.15; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.person-main text:last-child { display:block; margin-top:0; font-size:19rpx; line-height:1.15; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selected-person .person-main text:first-child { line-height:1.25; }
.selected-person .person-main text:last-child { margin-top:6rpx; line-height:1.25; }
.candidate-avatar { width:42rpx; height:42rpx; border-radius:999rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.candidate-avatar text { font-size:17rpx; line-height:1; font-weight:900; }
.candidate-main { flex:1; min-width:0; display:flex; flex-direction:column; justify-content:center; }
.candidate-title-row { display:flex; align-items:center; min-width:0; min-height:28rpx; }
.candidate-name { min-width:0; max-width:170rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#0f172a; font-size:23rpx; line-height:1.2; font-weight:900; }
.candidate-tag { max-width:116rpx; height:30rpx; margin-left:8rpx; padding:0 8rpx; border-radius:999rpx; background:#fff7ed; color:#f97316; font-size:18rpx; line-height:30rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.candidate-meta { display:block; margin-top:6rpx; color:#64748b; font-size:19rpx; line-height:1.2; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.candidate-check { width:34rpx; height:34rpx; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.person-change { width:84rpx; height:48rpx; margin:0; padding:0; border:0; border-radius:10rpx; background:#eff6ff; color:#2563eb; font-size:21rpx; font-weight:900; flex-shrink:0; }
.add-person-btn { width:216rpx; height:54rpx; margin:8rpx 0 0; padding:0; border:0; border-radius:12rpx; background:#eff6ff; border:2rpx solid #bfdbfe; color:#2563eb; font-size:23rpx; font-weight:900; }
.people-menu { margin-top:8rpx; padding:12rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #dbe5f1; }
.people-filter-row { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-bottom:8rpx; }
.people-filter { height:54rpx; padding:0 12rpx; border-radius:10rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.people-filter-value { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#334155; font-size:21rpx; font-weight:800; }
.people-menu-head { margin:8rpx 2rpx 6rpx; display:flex; align-items:center; justify-content:space-between; }
.people-menu-head text:first-child { font-size:22rpx; font-weight:900; color:#334155; }
.people-menu-head text:last-child { font-size:21rpx; color:#94a3b8; font-weight:800; }
.people-list { max-height:360rpx; }
.people-empty { min-height:150rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#94a3b8; font-size:23rpx; gap:10rpx; }
.auto-person { margin-top:12rpx; }
.approval-footer { padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:2rpx solid #eef2f7; background:#fff; display:flex; gap:14rpx; }
.footer-btn { flex:1; height:76rpx; }
/* #ifdef APP-PLUS */
  .result-head,.result-actions,.list-head,.material-head,.material-meta,.notice-list,.main-fields,.preview-list,.repair-list,.row-topline,.form-grid,.choice-grid,.floating-actions,.config-head,.upload-row,.type-track,.type-chip,.attached-order-fields,.rule-row,.approval-sheet-head,.approval-hero-card,.approval-section-head,.approval-node-head,.selected-person,.person-option,.approval-footer,.people-menu-head,.people-filter,.candidate-title-row,.repair-confirm-row,.repair-tags { gap:0; }
  .result-head > * + *,.result-actions > * + *,.list-head > * + *,.material-head > * + *,.material-meta > * + *,.main-fields > * + *,.row-topline > * + *,.choice-grid > * + *,.floating-actions > * + *,.config-head > * + *,.upload-row > * + *,.type-chip > * + *,.attached-order-fields > * + *,.rule-row > * + *,.approval-sheet-head > * + *,.approval-hero-card > * + *,.approval-section-head > * + *,.approval-node-head > * + *,.selected-person > * + *,.person-option > * + *,.approval-footer > * + *,.people-menu-head > * + *,.people-filter > * + *,.candidate-title-row > * + *,.repair-confirm-row > * + *,.repair-tags > * + * { margin-left:10rpx; }
.notice-list > * + * { margin-top:10rpx; }
.preview-list > * + *,.repair-list > * + *,.approval-flow-list > * + * { margin-top:14rpx; }
  .form-grid > * + * { margin-left:0; }
  .choice-grid .full-width { margin-left:0; margin-top:14rpx; }
/* #endif */
</style>
