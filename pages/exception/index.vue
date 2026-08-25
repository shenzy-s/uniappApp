<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="rows"
      class="exception-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :show-loading-more-when-reload="false"
      :loading-more-enabled="false"
      :hide-empty-view="true"
      @query="queryExceptions"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">异常上报</text>
              <text class="page-subtitle">统一承接采购、仓库、委外、生产、试模、装配等异常</text>
            </view>
          </view>

          <view class="stats-grid">
            <view class="stat-card">
              <text class="stat-label">未关闭</text>
              <text class="stat-value primary">{{ activeCount }}</text>
            </view>
            <view class="stat-card">
              <text class="stat-label">待处理</text>
              <text class="stat-value danger">{{ openCount }}</text>
            </view>
            <view class="stat-card">
              <text class="stat-label">处理中</text>
              <text class="stat-value warning">{{ processingCount }}</text>
            </view>
            <view class="stat-card">
              <text class="stat-label">已关闭</text>
              <text class="stat-value success">{{ closedCount }}</text>
            </view>
          </view>

          <view class="filter-card">
            <view class="filter-row">
              <button
                v-for="item in statusFilterOptions"
                :key="item.value"
                :class="filter.status === item.value ? 'seg-btn active' : 'seg-btn'"
                @click="setStatusFilter(item.value)"
              >
                {{ item.label }}
              </button>
            </view>
            <view class="filter-summary-row">
              <button class="filter-summary-btn" @click="openFilterPopup">
                <text>{{ activeFilterText }}</text>
                <uni-icons type="bottom" size="13" color="#64748b" />
              </button>
            </view>
          </view>
        </view>
      </template>

      <view v-if="limitWarningText" class="limit-warning">
        <uni-icons type="info" size="16" color="#b45309" />
        <text>{{ limitWarningText }}</text>
      </view>

      <view v-if="loaded && displayRows.length === 0" class="empty-card">
        <uni-icons type="info" size="32" color="#94a3b8" />
        <text class="empty-title">暂无异常数据</text>
        <text class="empty-desc">下拉刷新或调整筛选条件</text>
      </view>

      <view v-else class="list">
        <view class="list-title-row">
          <text class="list-title">异常列表</text>
          <text class="list-count">{{ listCountText }}</text>
        </view>
        <view
          v-for="item in displayRows"
          :key="item.id"
          :class="['exception-card', `exception-card-${item.status || 'open'}`, `exception-card-level-${item.level || 'normal'}`]"
          @click="handleDetail(item)"
        >
          <view :class="['card-accent', `card-accent-${item.status || 'open'}`]"></view>
          <view class="card-head">
            <view class="card-title-wrap">
              <view :class="['level-dot', `level-${item.level || 'normal'}`]"></view>
              <text class="card-title">{{ typeLabel(item.type) }}</text>
              <text class="card-id">#{{ item.displayNo || item.id }}</text>
            </view>
            <view :class="['status-tag', `status-${item.status || 'open'}`]">
              <text>{{ statusLabel(item.status) }}</text>
            </view>
          </view>

          <text class="description">{{ item.description || '-' }}</text>

          <view class="object-strip">
            <view class="object-icon">
              <uni-icons type="gear-filled" size="16" color="#2f7df6" />
            </view>
            <view class="object-content">
              <text class="object-label">异常对象</text>
              <text class="object-value">{{ formatExceptionObject(item) }}</text>
            </view>
            <uni-icons type="right" size="14" color="#cbd5e1" />
          </view>

          <view class="quick-meta-row">
            <view class="quick-meta-item">
              <text class="quick-meta-label">责任</text>
              <text class="quick-meta-value">{{ formatOwner(item) }}</text>
            </view>
            <view class="quick-meta-item">
              <text class="quick-meta-label">影响</text>
              <text class="quick-meta-value">{{ formatAffectedQty(item) }}</text>
            </view>
            <view class="quick-meta-item">
              <text class="quick-meta-label">上报</text>
              <text class="quick-meta-value">{{ formatShortDateTime(item.createdAt) }}</text>
            </view>
          </view>

          <view v-if="hasDecision(item)" class="decision-row">
            <view :class="['decision-chip', isDecisionYes(item.needRepair) ? 'active warning' : 'muted']">
              <text>整修</text>
              <text>{{ decisionLabel(item.needRepair) }}</text>
            </view>
            <view :class="['decision-chip', isDecisionYes(item.needRemold) ? 'active danger' : 'muted']">
              <text>修模</text>
              <text>{{ decisionLabel(item.needRemold) }}</text>
            </view>
            <view :class="['decision-chip', isDecisionYes(item.needPlan) ? 'active success' : 'muted']">
              <text>排产</text>
              <text>{{ decisionLabel(item.needPlan) }}</text>
            </view>
          </view>

          <view class="doc-row">
            <text class="doc-label">源单</text>
            <text class="doc-value">{{ formatSourceDoc(item) }}</text>
            <text class="doc-divider">|</text>
            <text class="doc-label">来源</text>
            <text class="doc-value source">{{ item.sourceModule || sourceTypeLabel(item.sourceType) }}</text>
          </view>

          <view class="card-footer" @click.stop>
            <view class="tag-row">
              <uni-tag :text="sourceTypeLabel(item.sourceType)" type="primary" size="small" :circle="true" />
              <uni-tag :text="levelLabel(item.level)" :type="levelTagType(item.level)" size="small" :circle="true" />
            </view>
            <view class="card-actions">
              <button class="mini-btn" @click="handleDetail(item)">详情</button>
              <button v-if="item.repairOrderId" class="mini-btn quality" @click="openQualityRepair(item)">品质处理</button>
              <button v-else-if="canEnsureQualityDispatch && !isExceptionArchived(item)" class="mini-btn quality" :disabled="qualityEnsuringId === String(item.id)" @click="ensureQualityDispatch(item)">{{ qualityEnsuringId === String(item.id) ? '生成中' : '生成品质单' }}</button>
              <button v-if="canHandleException && item.status === 'open'" class="mini-btn warning" @click="openActionPopup(item, 'process')">处理</button>
              <button v-if="canHandleException && item.status === 'processing'" class="mini-btn success" @click="openActionPopup(item, 'close')">关闭</button>
            </view>
          </view>
        </view>
      </view>
    </z-paging>

    <button class="report-fab" @click="openReportPopup">
      <uni-icons type="plusempty" size="20" color="#ffffff" />
      <text>上报异常</text>
    </button>

    <uni-popup ref="reportPopup" type="bottom" background-color="#ffffff" @maskClick="closeReportPopup">
      <view class="sheet large">
        <view class="sheet-head">
          <view class="sheet-main">
            <text class="sheet-title">上报异常</text>
            <text class="sheet-subtitle">上报后进入异常中心汇总</text>
          </view>
          <button class="sheet-close" @click="closeReportPopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view class="sheet-body" scroll-y>
          <view class="form-section">
            <text class="section-title">来源与对象</text>
            <view class="field-block">
              <text class="field-label required">异常环节</text>
              <view class="picker-field" @click="openSelector('reportSource')">
                <text :class="reportForm.sourceType ? 'picker-text' : 'placeholder-text'">{{ reportForm.sourceType ? sourceTypeLabel(reportForm.sourceType) : '请选择异常环节' }}</text>
                <uni-icons type="right" size="14" color="#94a3b8" />
              </view>
            </view>
            <view class="field-block">
              <text class="field-label">来源模块</text>
              <view class="picker-field" @click="openSelector('reportSourceModule')">
                <text :class="reportForm.sourceModule ? 'picker-text' : 'placeholder-text'">{{ reportForm.sourceModule || '请选择来源模块' }}</text>
                <uni-icons type="right" size="14" color="#94a3b8" />
              </view>
            </view>
            <view class="field-grid">
              <view class="field-block half">
                <text class="field-label">项目号</text>
                <view class="picker-field" @click="openSelector('project')">
                  <text :class="reportForm.projectNo ? 'picker-text' : 'placeholder-text'">{{ reportForm.projectNo || '请选择项目' }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
              <view class="field-block half">
                <text class="field-label">模具号</text>
                <view class="picker-field" @click="openSelector('mold')">
                  <text :class="reportForm.moldNo ? 'picker-text' : 'placeholder-text'">{{ reportForm.moldNo || '请选择模具' }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
            </view>
            <view class="field-grid">
              <view class="field-block half">
                <text class="field-label">图纸版本</text>
                <input v-model="reportForm.drawingVersion" class="input" placeholder="版本" placeholder-class="placeholder" />
              </view>
              <view class="field-block half">
                <text class="field-label">批次号</text>
                <input v-model="reportForm.batchNo" class="input" placeholder="批次号" placeholder-class="placeholder" />
              </view>
            </view>
            <view class="field-grid">
              <view class="field-block half">
                <text class="field-label">单据类型</text>
                <view class="picker-field" @click="openSelector('reportDocType')">
                  <text :class="reportForm.relatedDocType ? 'picker-text' : 'placeholder-text'">{{ reportForm.relatedDocType ? relatedDocTypeLabel(reportForm.relatedDocType) : '请选择单据类型' }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
              <view class="field-block half">
                <text class="field-label">单据号</text>
                <view v-if="hasRelatedDocOptions(reportForm.relatedDocType)" class="picker-field" @click="openSelector('relatedDoc')">
                  <text :class="reportForm.relatedDocNo ? 'picker-text' : 'placeholder-text'">{{ selectedRelatedDocLabel || '请选择单据号' }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
                <input v-else v-model="reportForm.relatedDocNo" class="input" placeholder="采购单、送货单、工单等" placeholder-class="placeholder" @input="handleRelatedDocNoInput" />
              </view>
            </view>
          </view>

          <view class="form-section">
            <text class="section-title">异常信息</text>
            <view class="field-grid">
              <view class="field-block half">
                <text class="field-label required">异常类型</text>
                <view class="picker-field" @click="openSelector('reportType')">
                  <text :class="reportForm.type ? 'picker-text' : 'placeholder-text'">{{ reportForm.type ? typeLabel(reportForm.type) : '请先按环节选择类型' }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
              <view class="field-block half">
                <text class="field-label required">严重程度</text>
                <view class="picker-field" @click="openSelector('reportLevel')">
                  <text :class="reportForm.level ? 'picker-text' : 'placeholder-text'">{{ reportForm.level ? levelLabel(reportForm.level) : '请选择严重程度' }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
            </view>
            <view class="field-grid">
              <view class="field-block half">
                <text class="field-label">关联工单</text>
                <view class="picker-field" @click="openSelector('workOrder')">
                  <text :class="reportForm.workId ? 'picker-text' : 'placeholder-text'">{{ selectedWorkOrderLabel || '请选择工单' }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
              <view class="field-block half">
                <text class="field-label">零件</text>
                <view class="picker-field" @click="openSelector('part')">
                  <text :class="reportForm.partId ? 'picker-text' : 'placeholder-text'">{{ selectedPartLabel || '请选择零件' }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
            </view>
            <view class="field-grid align-bottom">
              <view class="field-block source-line-field">
                <text class="field-label">源单明细</text>
                <view class="picker-field" @click="openSelector('sourceLine')">
                  <text :class="reportForm.relatedDocLineId ? 'picker-text' : 'placeholder-text'">{{ selectedSourceLineLabel || '选择源单后自动匹配' }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
              <view class="field-block qty-field">
                <text class="field-label">影响数量</text>
                <input v-model="reportForm.affectedQty" class="input" type="digit" placeholder="0" placeholder-class="placeholder" />
              </view>
              <view class="field-block unit-field">
                <text class="field-label">单位</text>
                <input v-model="reportForm.unit" class="input" placeholder="件" placeholder-class="placeholder" />
              </view>
            </view>
            <view v-if="reportForm.type === 'machine_fault'" class="field-block">
              <text class="field-label required">关联设备</text>
              <view class="picker-field" @click="openSelector('equipment')">
                <text :class="reportForm.machineFaultDetail.resourceId ? 'picker-text' : 'placeholder-text'">{{ selectedEquipmentLabel || '请选择主资源设备' }}</text>
                <uni-icons type="right" size="14" color="#94a3b8" />
              </view>
            </view>
            <view v-if="reportForm.type === 'machine_fault'" class="field-grid">
              <view class="field-block half">
                <text class="field-label required">故障开始</text>
                <uni-datetime-picker v-model="reportForm.machineFaultDetail.faultStartTime" type="datetime" :hide-second="false" />
              </view>
              <view class="field-block half">
                <text class="field-label required">故障结束</text>
                <uni-datetime-picker v-model="reportForm.machineFaultDetail.faultEndTime" type="datetime" :hide-second="false" />
              </view>
            </view>
            <view v-if="reportForm.type === 'machine_fault'" class="field-block">
              <text class="field-label">故障备注</text>
              <input v-model="reportForm.machineFaultDetail.remark" class="input" placeholder="停机现象、维修补充说明" placeholder-class="placeholder" />
            </view>
            <view v-else class="field-block">
              <text class="field-label">影响资源</text>
              <input v-model="reportForm.affectedResource" class="input" placeholder="机台、工序或资源名称" placeholder-class="placeholder" />
            </view>
            <view class="field-block">
              <text class="field-label required">异常描述</text>
              <textarea v-model="reportForm.description" class="textarea" placeholder="请填写异常现象、背景和影响说明" placeholder-class="placeholder" />
            </view>
            <view class="field-block">
              <view class="field-label-row">
                <text class="field-label">异常附件</text>
                <text class="field-count">{{ `${reportForm.attachmentList.length}/5` }}</text>
              </view>
              <view class="attachment-grid">
                <view v-for="(item, index) in reportForm.attachmentList" :key="item.path" class="attachment-card">
                  <image v-if="isImageAttachment(item)" class="attachment-thumb" :src="attachmentPreviewUrl(item)" mode="aspectFill" @click="previewAttachment(index)" />
                  <view v-else class="attachment-file" @click="previewAttachment(index)">
                    <text class="attachment-ext">{{ attachmentExtension(item) || 'FILE' }}</text>
                    <text class="attachment-name">{{ item.name || item.path }}</text>
                  </view>
                  <view class="attachment-remove" @click="removeAttachment(index)">
                    <text>×</text>
                  </view>
                </view>
                <view v-if="reportForm.attachmentList.length < 5" class="attachment-add" @click="chooseAttachments">
                  <text class="attachment-add-plus">{{ attachmentUploading ? '...' : '+' }}</text>
                  <text class="attachment-add-label">{{ attachmentUploading ? '上传中' : '添加附件' }}</text>
                </view>
              </view>
              <text class="field-tip">支持 doc/docx/xls/xlsx/ppt/pptx/txt/pdf/jpg/jpeg/png/gif/bmp，单个不超过 5MB</text>
            </view>
            <view class="field-block">
              <text class="field-label required">处理方式</text>
              <view class="option-row wrap">
                <button
                  v-for="item in handleTypeOptions"
                  :key="item.value"
                  :class="reportForm.handleType === item.value ? 'option-btn active' : 'option-btn'"
                  @click="reportForm.handleType = item.value"
                >
                  {{ item.label }}
                </button>
              </view>
            </view>
            <view class="field-block">
              <text class="field-label">预估工时</text>
              <input v-model="reportForm.estHours" class="input" type="digit" placeholder="小时" placeholder-class="placeholder" />
            </view>
          </view>

          <view class="form-section">
            <text class="section-title">责任与判断</text>
            <view class="field-grid">
              <view class="field-block half">
                <text class="field-label">责任部门</text>
                <view class="picker-field" @click="openSelector('ownerDept')">
                  <text :class="reportForm.ownerDept ? 'picker-text' : 'placeholder-text'">{{ reportForm.ownerDept || '请选择责任部门' }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
              <view class="field-block half">
                <text class="field-label">责任人</text>
                <view class="picker-field" @click="openSelector('ownerUser')">
                  <text :class="reportForm.ownerUser ? 'picker-text' : 'placeholder-text'">{{ selectedOwnerUserLabel || '请选择责任人' }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
            </view>
            <view class="decision-grid">
              <view class="decision-item">
                <text class="field-label">需整修</text>
                <view class="picker-field compact" @click="openSelector('needRepair')">
                  <text :class="decisionLabel(reportForm.needRepair) !== '未判断' ? 'picker-text' : 'placeholder-text'">{{ decisionLabel(reportForm.needRepair) }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
              <view class="decision-item">
                <text class="field-label">需修模</text>
                <view class="picker-field compact" @click="openSelector('needRemold')">
                  <text :class="decisionLabel(reportForm.needRemold) !== '未判断' ? 'picker-text' : 'placeholder-text'">{{ decisionLabel(reportForm.needRemold) }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
              <view class="decision-item">
                <text class="field-label">需排产</text>
                <view class="picker-field compact" @click="openSelector('needPlan')">
                  <text :class="decisionLabel(reportForm.needPlan) !== '未判断' ? 'picker-text' : 'placeholder-text'">{{ decisionLabel(reportForm.needPlan) }}</text>
                  <uni-icons type="right" size="14" color="#94a3b8" />
                </view>
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="sheet-footer">
          <button class="ghost-btn footer-btn" @click="closeReportPopup">取消</button>
          <button class="primary-btn footer-btn" :disabled="reportSaving || attachmentUploading" @click="submitReport">
            {{ reportSaving ? '提交中...' : '提交' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="actionPopup" type="bottom" background-color="#ffffff" @maskClick="closeActionPopup">
      <view class="sheet">
        <view class="sheet-head">
          <view class="sheet-main">
            <text class="sheet-title">{{ actionMode === 'close' ? '关闭异常' : '处理异常' }}</text>
            <text class="sheet-subtitle">{{ currentRow ? `${typeLabel(currentRow.type)} / ${statusLabel(currentRow.status)}` : '' }}</text>
          </view>
          <button class="sheet-close" @click="closeActionPopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="field-label required">处理人</text>
          <input v-model="actionForm.handler" class="input" placeholder="请输入处理人" placeholder-class="placeholder" />
        </view>
        <view class="field-block">
          <text class="field-label required">{{ actionMode === 'close' ? '关闭说明' : '处理说明' }}</text>
          <textarea v-model="actionForm.resolution" class="textarea" :placeholder="actionMode === 'close' ? '请填写关闭结果、复检结论等' : '请填写处理安排、定位结论或当前进展'" placeholder-class="placeholder" />
        </view>
        <view class="sheet-footer">
          <button class="ghost-btn footer-btn" @click="closeActionPopup">取消</button>
          <button class="primary-btn footer-btn" :disabled="actionSaving" @click="submitAction">
            {{ actionSaving ? '提交中...' : '提交' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @maskClick="closeFilterPopup">
      <view class="sheet filter-sheet">
        <view class="sheet-head">
          <view class="sheet-main">
            <text class="sheet-title">筛选异常</text>
            <text class="sheet-subtitle">按来源、类型、程度、模具和零件定位问题</text>
          </view>
          <button class="sheet-close" @click="closeFilterPopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="filter-field-grid">
          <view class="field-block">
            <text class="field-label">异常环节</text>
            <view class="picker-field" @click="openSelector('filterSource')">
              <text :class="filter.sourceType ? 'picker-text' : 'placeholder-text'">{{ filter.sourceType ? sourceTypeLabel(filter.sourceType) : '全部环节' }}</text>
              <uni-icons type="right" size="14" color="#94a3b8" />
            </view>
          </view>
          <view class="field-block">
            <text class="field-label">异常类型</text>
            <view class="picker-field" @click="openSelector('filterType')">
              <text :class="filter.type ? 'picker-text' : 'placeholder-text'">{{ filter.type ? typeLabel(filter.type) : '全部类型' }}</text>
              <uni-icons type="right" size="14" color="#94a3b8" />
            </view>
          </view>
          <view class="field-block">
            <text class="field-label">严重程度</text>
            <view class="picker-field" @click="openSelector('filterLevel')">
              <text :class="filter.level ? 'picker-text' : 'placeholder-text'">{{ filter.level ? levelLabel(filter.level) : '全部程度' }}</text>
              <uni-icons type="right" size="14" color="#94a3b8" />
            </view>
          </view>
          <view class="field-block">
            <text class="field-label">模具号</text>
            <view class="picker-field" @click="openSelector('filterMold')">
              <text :class="filter.moldNo ? 'picker-text' : 'placeholder-text'">{{ filter.moldNo || '全部模具' }}</text>
              <uni-icons type="right" size="14" color="#94a3b8" />
            </view>
          </view>
          <view class="field-block">
            <text class="field-label">零件号</text>
            <view class="picker-field" @click="openSelector('filterPart')">
              <text :class="filter.partNo ? 'picker-text' : 'placeholder-text'">{{ filter.partNo || '全部零件' }}</text>
              <uni-icons type="right" size="14" color="#94a3b8" />
            </view>
          </view>
        </view>

        <view class="sheet-footer">
          <button class="ghost-btn footer-btn" @click="resetFilter">重置</button>
          <button class="primary-btn footer-btn" @click="closeFilterPopup">完成</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="selectorPopup" type="bottom" background-color="#ffffff">
      <view class="sheet selector-sheet">
        <view class="sheet-head">
          <view class="sheet-main">
            <text class="sheet-title">{{ selectorTitle }}</text>
            <text class="sheet-subtitle">{{ selectorSubtitle }}</text>
          </view>
          <button class="sheet-close" @click="closeSelector">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view v-if="selectorSearchable" class="selector-search">
          <input v-model="selectorKeyword" class="input" placeholder="搜索关键字" placeholder-class="placeholder" />
        </view>
        <scroll-view class="selector-list" scroll-y>
          <view
            v-for="item in filteredSelectorOptions"
            :key="item.value || item.label"
            :class="item.value === selectorValue ? 'selector-item active' : 'selector-item'"
            @click="selectOption(item)"
          >
            <text class="selector-label">{{ item.label }}</text>
            <uni-icons v-if="item.value === selectorValue" type="checkmarkempty" size="18" color="#2f7df6" />
          </view>
          <view v-if="filteredSelectorOptions.length === 0" class="selector-empty">
            <text>{{ selectorLoading ? '加载中...' : '暂无可选数据' }}</text>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { EXCEPTION_LIST_LIMIT, exceptionApi } from './api/quality/exception'
import { equipmentApi } from './api/system/equipment'
import { authGuard, hasAnyPermission, hasAnyRole } from './router/guard'
import { useToast } from './hooks/useToast'
import { useUserStore } from './store/user'
import { REPAIR_ENTRY_TYPE, resolveRepairMobilePath } from '../../utils/repairNavigation'
import {
  chooseFilesCompat,
  filePickerErrorMessage,
  isFilePickerCancel,
  normalizeChosenFiles
} from '../../utils/filePickerCompat'

const toast = useToast()
const userStore = useUserStore()
const EXCEPTION_HANDLE_PERMISSIONS = ['production:exception:handle']
const QUALITY_ROLES = ['quality_user', 'quality', 'qc', 'qc_user', 'inspector', 'entrust_quality_user', 'admin']

const paging = ref(null)
const reportPopup = ref(null)
const actionPopup = ref(null)
const filterPopup = ref(null)
const selectorPopup = ref(null)
const rows = ref([])
const allRows = ref([])
const statRows = ref([])
const totalCount = ref(0)
const listMayBeTruncated = ref(false)
const statsMayBeTruncated = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const reportSaving = ref(false)
const actionSaving = ref(false)
const attachmentUploading = ref(false)
const qualityEnsuringId = ref('')
const currentRow = ref(null)
const actionMode = ref('process')
const selectorMode = ref('')
const selectorKeyword = ref('')
const selectorLoading = ref(false)

const projectOptions = ref([])
const moldOptions = ref([])
const partOptions = ref([])
const workOrderOptions = ref([])
const workOrderRows = ref([])
const equipmentOptions = ref([])
const sourceLineOptions = ref([])
const relatedDocRows = reactive({})
const purchasePartOptions = ref([])
const deptRows = ref([])
const deptOptions = ref([])
const ownerUserOptions = ref([])

const filter = reactive({
  status: 'all',
  sourceType: '',
  type: '',
  level: '',
  moldNo: '',
  partNo: '',
  resource: ''
})

const sourceTypeOptions = [
  { text: '设计/设变', label: '设计/设变', value: 'design', ownerDept: '设计' },
  { text: '采购', label: '采购', value: 'purchase', ownerDept: '采购' },
  { text: '原材料', label: '原材料', value: 'material', ownerDept: '采购/仓库' },
  { text: '五金件', label: '五金件', value: 'hardware', ownerDept: '采购/仓库' },
  { text: '仓库', label: '仓库', value: 'warehouse', ownerDept: '仓库' },
  { text: '委外', label: '委外', value: 'outsourcing', ownerDept: '委外' },
  { text: '品质', label: '品质', value: 'quality', ownerDept: '品质' },
  { text: '加工', label: '加工', value: 'production', ownerDept: '生产/排产' },
  { text: '装配', label: '装配', value: 'assembly', ownerDept: '装配' },
  { text: '试模', label: '试模', value: 'trial', ownerDept: '试模/项目' },
  { text: '报废/返修', label: '报废/返修', value: 'scrap_rework', ownerDept: '生产/排产' },
  { text: '人工跟进', label: '人工跟进', value: 'manual', ownerDept: '项目' }
]

const typeOptions = [
  { text: '修图改图', label: '修图改图', value: 'mold_repair_modify', sourceTypes: ['design'] },
  { text: '图纸/版本变更', label: '图纸/版本变更', value: 'design_change', sourceTypes: ['design'] },
  { text: '资料缺失/不一致', label: '资料缺失/不一致', value: 'design_data_issue', sourceTypes: ['design'] },
  { text: '采购延期', label: '采购延期', value: 'purchase_delay', sourceTypes: ['purchase', 'material', 'hardware'] },
  { text: '供应商异常', label: '供应商异常', value: 'supplier_issue', sourceTypes: ['purchase', 'material', 'hardware'] },
  { text: '采购单据异常', label: '采购单据异常', value: 'purchase_doc_issue', sourceTypes: ['purchase'] },
  { text: '到货异常', label: '到货异常', value: 'delivery_exception', sourceTypes: ['warehouse', 'material', 'hardware'] },
  { text: '仓库签收异常', label: '仓库签收异常', value: 'warehouse_receipt', sourceTypes: ['warehouse'] },
  { text: '入库/复核异常', label: '入库/复核异常', value: 'warehouse_check_issue', sourceTypes: ['warehouse'] },
  { text: '委外延期', label: '委外延期', value: 'outsourcing_delay', sourceTypes: ['outsourcing'] },
  { text: '委外质量异常', label: '委外质量异常', value: 'outsourcing_quality_issue', sourceTypes: ['outsourcing'] },
  { text: '委外单据异常', label: '委外单据异常', value: 'outsourcing_issue', sourceTypes: ['outsourcing'] },
  { text: '机台故障', label: '机台故障', value: 'machine_fault', sourceTypes: ['production'] },
  { text: '刀具异常', label: '刀具异常', value: 'tool_broken', sourceTypes: ['production'] },
  { text: '刀具不兼容预警', label: '刀具不兼容预警', value: 'tool_incompatible', sourceTypes: ['production'] },
  { text: '物料短缺', label: '物料短缺', value: 'material_short', sourceTypes: ['production', 'material', 'hardware'] },
  { text: '工序延期', label: '工序延期', value: 'delay', sourceTypes: ['production'] },
  { text: '内部质量异常', label: '内部质量异常', value: 'quality_issue', sourceTypes: ['quality', 'production'] },
  { text: '装配缺件/干涉', label: '装配缺件/干涉', value: 'assembly_issue', sourceTypes: ['assembly'] },
  { text: '试模异常', label: '试模异常', value: 'trial_issue', sourceTypes: ['trial'] },
  { text: '零件报废', label: '零件报废', value: 'scrap', sourceTypes: ['scrap_rework'] },
  { text: '零件返修', label: '零件返修', value: 'rework', sourceTypes: ['scrap_rework'] },
  { text: '人工跟进事项', label: '人工跟进事项', value: 'manual_followup_issue', sourceTypes: ['manual'] },
  { text: '其他异常', label: '其他异常', value: 'other_issue', sourceTypes: ['manual', 'design', 'purchase', 'material', 'hardware', 'warehouse', 'outsourcing', 'quality', 'production', 'assembly', 'trial', 'scrap_rework'] }
]

const sourceModuleMap = {
  design: ['设计清单', '设计上传-修图改图', '图纸版本', '设变申请'],
  purchase: ['采购聊天', '采购单', '供应商交期', '采购工作台'],
  material: ['原材料采购', '钢料入库', '物料齐套'],
  hardware: ['五金件采购', '五金件入库', '物料齐套'],
  warehouse: ['仓库签收', '入库复核', '库存盘点'],
  outsourcing: ['委外订单', '委外供应商', '委外回厂'],
  quality: ['品质检验', '质量判定', '让步接收'],
  production: ['加工报工', '工单执行', '设备点检', '排产执行'],
  assembly: ['装配现场', '装配检验'],
  trial: ['试模现场', '试模报告'],
  scrap_rework: ['报废申请', '返修申请', '整修单'],
  manual: ['人工记录', '现场反馈', '客户沟通']
}

const relatedDocTypeOptions = [
  { text: '采购单', label: '采购单', value: 'purchase_order' },
  { text: '采购交付计划', label: '采购交付计划', value: 'purchase_delivery_plan' },
  { text: '送货单', label: '送货单', value: 'supplier_delivery' },
  { text: '到货签收', label: '到货签收', value: 'arrival_confirm' },
  { text: '委外单', label: '委外单', value: 'outsourcing_order' },
  { text: '委外批次', label: '委外批次', value: 'outsource_batch' },
  { text: '仓库单据', label: '仓库单据', value: 'warehouse_doc' },
  { text: '零件库存', label: '零件库存', value: 'part_inventory' },
  { text: '生产工单', label: '生产工单', value: 'work_order' },
  { text: '报工记录', label: '报工记录', value: 'work_report' },
  { text: '整修单', label: '整修单', value: 'repair_order' },
  { text: '设变单', label: '设变单', value: 'design_change' },
  { text: '试模单', label: '试模单', value: 'trial_order' },
  { text: '人工记录', label: '人工记录', value: 'manual_record' }
]

const levelOptions = [
  { text: '紧急', label: '紧急', value: 'urgent' },
  { text: '重要', label: '重要', value: 'important' },
  { text: '一般', label: '一般', value: 'normal' }
]

const handleTypeOptions = [
  { text: '人工跟进', label: '人工跟进', value: 'manual_followup' },
  { text: '自动排产', label: '自动排产', value: 'auto_schedule' },
  { text: '生产工单重排', label: '生产工单重排', value: 'work_order_reschedule' }
]

const statusOptions = [
  { text: '待处理', label: '待处理', value: 'open' },
  { text: '处理中', label: '处理中', value: 'processing' },
  { text: '已关闭', label: '已关闭', value: 'closed' }
]

const statusFilterOptions = [{ text: '全部', label: '全部', value: 'all' }, ...statusOptions]
const boolOptions = [
  { text: '是', label: '是', value: 1 },
  { text: '否', label: '否', value: 0 }
]

const reportForm = reactive(createEmptyReportForm())
const actionForm = reactive(createEmptyActionForm())

const activeCount = computed(() => statRows.value.filter((item) => item.status !== 'closed').length)
const openCount = computed(() => statRows.value.filter((item) => item.status === 'open').length)
const processingCount = computed(() => statRows.value.filter((item) => item.status === 'processing').length)
const closedCount = computed(() => statRows.value.filter((item) => item.status === 'closed').length)
const displayRows = computed(() => (rows.value.length > 0 ? rows.value : allRows.value))
const listCountText = computed(() => listMayBeTruncated.value ? `当前 ${displayRows.value.length} 条` : `共 ${totalCount.value} 条`)
const limitWarningText = computed(() => {
  if (listMayBeTruncated.value) {
    return `当前筛选已显示最近 ${EXCEPTION_LIST_LIMIT} 条，接口未返回总数，可能还有更早记录；请增加筛选条件后查询。`
  }
  if (statsMayBeTruncated.value) {
    return `顶部统计基于最近 ${EXCEPTION_LIST_LIMIT} 条记录，可能不是全部数据；请使用列表筛选核对。`
  }
  return ''
})
const canHandleException = computed(() => hasAnyPermission(EXCEPTION_HANDLE_PERMISSIONS))
const canEnsureQualityDispatch = computed(() => hasAnyRole(QUALITY_ROLES))
const activeFilterCount = computed(() => {
  return ['sourceType', 'type', 'level', 'moldNo', 'partNo'].reduce((count, key) => {
    return filter[key] ? count + 1 : count
  }, 0)
})
const activeFilterText = computed(() => {
  if (!activeFilterCount.value) return '筛选条件'
  const labels = []
  if (filter.sourceType) labels.push(sourceTypeLabel(filter.sourceType))
  if (filter.type) labels.push(typeLabel(filter.type))
  if (filter.level) labels.push(levelLabel(filter.level))
  if (filter.moldNo) labels.push(filter.moldNo)
  if (filter.partNo) labels.push(filter.partNo)
  return labels.slice(0, 2).join(' / ') + (labels.length > 2 ? ` 等${labels.length}项` : '')
})

const sourceModuleOptions = computed(() => {
  return (sourceModuleMap[reportForm.sourceType] || sourceModuleMap.manual).map((value) => ({ text: value, label: value, value }))
})

const addTypeOptions = computed(() => {
  return typeOptions.filter((item) => !item.sourceTypes?.length || item.sourceTypes.includes(reportForm.sourceType))
})

const relatedDocOptions = computed(() => buildRelatedDocOptions(reportForm.relatedDocType))

const selectorTitle = computed(() => {
  const titleMap = {
    filterSource: '筛选异常环节',
    filterType: '筛选异常类型',
    filterLevel: '筛选严重程度',
    filterMold: '筛选模具号',
    filterPart: '筛选零件号',
    reportSource: '选择异常环节',
    reportSourceModule: '选择来源模块',
    reportDocType: '选择单据类型',
    relatedDoc: '选择单据号',
    reportType: '选择异常类型',
    reportLevel: '选择严重程度',
    sourceLine: '选择源单明细',
    needRepair: '选择是否整修',
    needRemold: '选择是否修模',
    needPlan: '选择是否排产',
    project: '选择项目号',
    mold: '选择模具号',
    part: '选择零件',
    workOrder: '选择关联工单',
    equipment: '选择关联设备',
    ownerDept: '选择责任部门',
    ownerUser: '选择责任人'
  }
  return titleMap[selectorMode.value] || '请选择'
})

const selectorSubtitle = computed(() => selectorSearchable.value ? '可输入关键字快速查找' : '点击选项后立即生效')

const selectorSearchable = computed(() => ['filterMold', 'filterPart', 'project', 'mold', 'part', 'workOrder', 'equipment', 'sourceLine', 'ownerDept', 'ownerUser', 'relatedDoc'].includes(selectorMode.value))

const selectorOptions = computed(() => {
  if (selectorMode.value === 'filterSource') return [{ label: '全部环节', value: '' }, ...sourceTypeOptions]
  if (selectorMode.value === 'filterType') return [{ label: '全部类型', value: '' }, ...typeOptions]
  if (selectorMode.value === 'filterLevel') return [{ label: '全部程度', value: '' }, ...levelOptions]
  if (selectorMode.value === 'filterMold') return [{ label: '全部模具', value: '' }, ...moldOptions.value]
  if (selectorMode.value === 'filterPart') return [{ label: '全部零件', value: '' }, ...partOptions.value]
  if (selectorMode.value === 'reportSource') return sourceTypeOptions
  if (selectorMode.value === 'reportSourceModule') return sourceModuleOptions.value
  if (selectorMode.value === 'reportDocType') return [{ label: '不关联单据', value: '' }, ...relatedDocTypeOptions]
  if (selectorMode.value === 'relatedDoc') return [{ label: '不关联单据号', value: '' }, ...relatedDocOptions.value]
  if (selectorMode.value === 'reportType') return addTypeOptions.value
  if (selectorMode.value === 'reportLevel') return levelOptions
  if (selectorMode.value === 'sourceLine') return [{ label: '不关联明细', value: '' }, ...sourceLineOptions.value]
  if (['needRepair', 'needRemold', 'needPlan'].includes(selectorMode.value)) return [{ label: '未判断', value: '' }, ...boolOptions]
  if (selectorMode.value === 'project') return projectOptions.value
  if (selectorMode.value === 'mold') return moldOptions.value
  if (selectorMode.value === 'part') return uniqueOptions([...partOptions.value, ...purchasePartOptions.value, ...buildPartOptionsByWorkOrder(workOrderRows.value, reportForm.workId)])
  if (selectorMode.value === 'workOrder') return workOrderOptions.value
  if (selectorMode.value === 'equipment') return equipmentOptions.value
  if (selectorMode.value === 'ownerDept') return deptOptions.value
  if (selectorMode.value === 'ownerUser') return [{ label: '不指定责任人', value: '' }, ...ownerUserOptions.value]
  return []
})

const filteredSelectorOptions = computed(() => {
  const keyword = cleanText(selectorKeyword.value).toLowerCase()
  if (!keyword) return selectorOptions.value
  return selectorOptions.value.filter((item) => String(item.label || '').toLowerCase().includes(keyword) || String(item.value || '').toLowerCase().includes(keyword))
})

const selectorValue = computed(() => {
  if (selectorMode.value === 'filterSource') return filter.sourceType
  if (selectorMode.value === 'filterType') return filter.type
  if (selectorMode.value === 'filterLevel') return filter.level
  if (selectorMode.value === 'filterMold') return filter.moldNo
  if (selectorMode.value === 'filterPart') return filter.partNo
  if (selectorMode.value === 'reportSource') return reportForm.sourceType
  if (selectorMode.value === 'reportSourceModule') return reportForm.sourceModule
  if (selectorMode.value === 'reportDocType') return reportForm.relatedDocType
  if (selectorMode.value === 'relatedDoc') return reportForm.relatedDocNo
  if (selectorMode.value === 'reportType') return reportForm.type
  if (selectorMode.value === 'reportLevel') return reportForm.level
  if (selectorMode.value === 'sourceLine') return reportForm.relatedDocLineId
  if (selectorMode.value === 'needRepair') return reportForm.needRepair
  if (selectorMode.value === 'needRemold') return reportForm.needRemold
  if (selectorMode.value === 'needPlan') return reportForm.needPlan
  if (selectorMode.value === 'project') return reportForm.projectNo
  if (selectorMode.value === 'mold') return reportForm.moldNo
  if (selectorMode.value === 'part') return reportForm.partId
  if (selectorMode.value === 'workOrder') return reportForm.workId
  if (selectorMode.value === 'equipment') return reportForm.machineFaultDetail.resourceId
  if (selectorMode.value === 'ownerDept') return reportForm.ownerDept
  if (selectorMode.value === 'ownerUser') return reportForm.ownerUser
  return ''
})

const selectedEquipmentLabel = computed(() => equipmentOptions.value.find((item) => item.value === reportForm.machineFaultDetail.resourceId)?.label || '')
const selectedWorkOrderLabel = computed(() => workOrderOptions.value.find((item) => item.value === reportForm.workId)?.label || '')
const selectedPartLabel = computed(() => {
  return [...partOptions.value, ...purchasePartOptions.value, ...buildPartOptionsByWorkOrder(workOrderRows.value, reportForm.workId)].find((item) => item.value === reportForm.partId)?.label || ''
})
const selectedSourceLineLabel = computed(() => sourceLineOptions.value.find((item) => item.value === reportForm.relatedDocLineId)?.label || '')
const selectedOwnerUserLabel = computed(() => ownerUserOptions.value.find((item) => item.value === reportForm.ownerUser)?.label || reportForm.ownerUser)
const selectedRelatedDocLabel = computed(() => relatedDocOptions.value.find((item) => item.value === reportForm.relatedDocNo)?.label || reportForm.relatedDocNo)

function cleanText(value) {
  return String(value ?? '').trim()
}

function createEmptyReportForm() {
  const sourceType = 'manual'
  return {
    sourceType,
    sourceModule: '',
    type: '',
    level: 'normal',
    handleType: 'manual_followup',
    projectNo: '',
    moldNo: '',
    drawingNo: '',
    drawingVersion: '',
    relatedDocType: '',
    relatedDocNo: '',
    relatedDocId: undefined,
    relatedDocLineId: undefined,
    affectedQty: '',
    unit: '件',
    batchNo: '',
    objectType: '',
    objectNo: '',
    ownerDept: defaultOwnerDept(sourceType),
    ownerUser: '',
    subStatus: '',
    needRepair: '',
    needRemold: '',
    needPlan: '',
    workOrderId: undefined,
    workId: '',
    partId: '',
    affectedResource: filter.resource || '',
    attachments: '',
    attachmentList: [],
    machineFaultDetail: {
      resourceId: '',
      faultStartTime: '',
      faultEndTime: '',
      remark: ''
    },
    description: '',
    estHours: ''
  }
}

function createEmptyActionForm() {
  const profile = userStore.userInfo?.value || userStore.userInfo || {}
  return {
    handler: profile.nickName || profile.nick_name || profile.userName || profile.username || '',
    resolution: ''
  }
}

function normalizeDept(row = {}) {
  return {
    ...row,
    deptId: row.deptId ?? row.dept_id ?? row.id,
    parentId: row.parentId ?? row.parent_id,
    deptName: row.deptName ?? row.dept_name ?? row.name
  }
}

function findDeptByName(deptName) {
  const normalized = cleanText(deptName)
  return deptRows.value.map(normalizeDept).find((item) => cleanText(item.deptName) === normalized)
}

function defaultOwnerDept(sourceType) {
  const defaultDept = sourceTypeOptions.find((item) => item.value === sourceType)?.ownerDept || ''
  const candidates = defaultDept.split('/').map((item) => item.trim()).filter(Boolean)
  return candidates.find((item) => findDeptByName(item)) || candidates[0] || defaultDept
}

function userOptionLabel(item = {}) {
  return [item.nickName ?? item.nick_name, item.userName ?? item.user_name].filter(Boolean).join(' / ')
}

function normalizeMachineFaultDetail(detail) {
  if (!detail) return null
  return {
    id: detail.id,
    exceptionId: detail.exceptionId ?? detail.exception_id,
    resourceId: String(detail.resourceId ?? detail.resource_id ?? ''),
    resourceName: detail.resourceName ?? detail.resource_name ?? '',
    faultStartTime: detail.faultStartTime ?? detail.fault_start_time ?? '',
    faultEndTime: detail.faultEndTime ?? detail.fault_end_time ?? '',
    downtimeMinutes: detail.downtimeMinutes ?? detail.downtime_minutes,
    remark: detail.remark || '',
    createdAt: detail.createdAt ?? detail.created_at,
    updatedAt: detail.updatedAt ?? detail.updated_at
  }
}

function normalizeRow(row, index = 0, total = 0) {
  return {
    id: row.id,
    displayNo: row.displayNo ?? row.display_no ?? row.id,
    type: row.type || '',
    level: row.level || 'normal',
    sourceType: row.sourceType ?? row.source_type ?? 'manual',
    sourceModule: row.sourceModule ?? row.source_module ?? '',
    projectNo: row.projectNo ?? row.project_no ?? '',
    moldNo: row.moldNo ?? row.mold_no ?? '',
    drawingNo: row.drawingNo ?? row.drawing_no ?? '',
    drawingVersion: row.drawingVersion ?? row.drawing_version ?? '',
    relatedDocType: row.relatedDocType ?? row.related_doc_type ?? '',
    relatedDocNo: row.relatedDocNo ?? row.related_doc_no ?? '',
    relatedDocId: row.relatedDocId ?? row.related_doc_id,
    relatedDocLineId: row.relatedDocLineId ?? row.related_doc_line_id,
    affectedQty: row.affectedQty ?? row.affected_qty,
    unit: row.unit ?? '件',
    batchNo: row.batchNo ?? row.batch_no ?? '',
    objectType: row.objectType ?? row.object_type ?? '',
    objectNo: row.objectNo ?? row.object_no ?? '',
    ownerDept: row.ownerDept ?? row.owner_dept ?? '',
    ownerUser: row.ownerUser ?? row.owner_user ?? '',
    subStatus: row.subStatus ?? row.sub_status ?? '',
    needRepair: row.needRepair ?? row.need_repair,
    needRemold: row.needRemold ?? row.need_remold,
    needPlan: row.needPlan ?? row.need_plan,
    workOrderId: row.workOrderId ?? row.work_order_id,
    workId: row.workId ?? row.work_id ?? '',
    partId: row.partNo ?? row.part_no ?? row.partId ?? row.part_id ?? '',
    affectedResource: row.affectedResource ?? row.affected_resource ?? '',
    description: row.description || '',
    estHours: row.estHours ?? row.est_hours,
    handleType: row.handleType ?? row.handle_type ?? 'manual_followup',
    status: row.status || 'open',
    handler: row.handler || '',
    resolution: row.resolution || '',
    repairOrderId: row.repairOrderId ?? row.repair_order_id,
    repairOrderNo: row.repairOrderNo ?? row.repair_order_no ?? '',
    currentNode: row.currentNode ?? row.current_node ?? '',
    archiveStatus: row.archiveStatus ?? row.archive_status ?? '',
    machineFaultDetail: normalizeMachineFaultDetail(row.machineFaultDetail ?? row.machine_fault_detail),
    createdAt: row.createdAt ?? row.created_at,
    closedAt: row.closedAt ?? row.closed_at,
    lastmodified: row.lastmodified
  }
}

function typeLabel(value) {
  return typeOptions.find((item) => item.value === value)?.label || value || '-'
}

function levelLabel(value) {
  return levelOptions.find((item) => item.value === value)?.label || value || '-'
}

function sourceTypeLabel(value) {
  return sourceTypeOptions.find((item) => item.value === value)?.label || value || '-'
}

function relatedDocTypeLabel(value) {
  return relatedDocTypeOptions.find((item) => item.value === value)?.label || ''
}

function decisionLabel(value) {
  if (value === 1 || value === true || value === '1') return '是'
  if (value === 0 || value === false || value === '0') return '否'
  return '未判断'
}

function normalizeDecisionFlag(value) {
  return value === 1 || value === true || value === '1' ? 1 : 0
}

function statusLabel(value) {
  return statusOptions.find((item) => item.value === value)?.label || value || '-'
}

function levelTagType(value) {
  return { urgent: 'error', important: 'warning', normal: 'primary' }[value] || 'default'
}

function formatShortDateTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const pad = (current) => String(current).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatSourceDoc(row) {
  const docType = relatedDocTypeLabel(row.relatedDocType)
  const docNo = cleanText(row.relatedDocNo)
  if (docType && docNo) return `${docType} ${docNo}`
  if (docNo) return docNo
  return row.sourceModule || '-'
}

function formatExceptionObject(row) {
  const parts = [row.projectNo, row.moldNo, row.partId || row.objectNo || row.affectedResource].filter(Boolean)
  return parts.join(' / ') || '-'
}

function hasDecision(row) {
  return [row.needRepair, row.needRemold, row.needPlan].some((value) => value === 1 || value === true || value === '1' || value === 0 || value === false || value === '0')
}

function isDecisionYes(value) {
  return value === 1 || value === true || value === '1'
}

function formatOwner(row) {
  return [row.ownerDept, row.ownerUser].map(cleanText).filter(Boolean).join(' / ') || '-'
}

function formatAffectedQty(row) {
  const value = row.affectedQty
  if (value === null || value === undefined || value === '') return '-'
  const parsed = Number(value)
  const text = Number.isFinite(parsed) ? parsed.toLocaleString() : String(value)
  return `${text}${row.unit || ''}`
}

function numberOrUndefined(value) {
  if (value === '' || value === null || value === undefined) return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function buildExceptionPayload() {
  return {
    sourceType: reportForm.sourceType,
    sourceModule: reportForm.sourceModule || undefined,
    type: reportForm.type,
    level: reportForm.level,
    handleType: reportForm.handleType,
    projectNo: reportForm.projectNo || undefined,
    moldNo: reportForm.moldNo || undefined,
    drawingNo: reportForm.drawingNo || undefined,
    drawingVersion: reportForm.drawingVersion || undefined,
    relatedDocType: reportForm.relatedDocType || undefined,
    relatedDocNo: reportForm.relatedDocNo || undefined,
    relatedDocId: reportForm.relatedDocId || undefined,
    relatedDocLineId: reportForm.relatedDocLineId || undefined,
    affectedQty: numberOrUndefined(reportForm.affectedQty),
    unit: reportForm.unit || undefined,
    batchNo: reportForm.batchNo || undefined,
    objectType: reportForm.objectType || undefined,
    objectNo: reportForm.objectNo || undefined,
    ownerDept: reportForm.ownerDept || undefined,
    ownerUser: reportForm.ownerUser || undefined,
    subStatus: reportForm.subStatus || undefined,
    needRepair: normalizeDecisionFlag(reportForm.needRepair),
    needRemold: normalizeDecisionFlag(reportForm.needRemold),
    needPlan: normalizeDecisionFlag(reportForm.needPlan),
    workOrderId: reportForm.workOrderId || undefined,
    workId: reportForm.workId || undefined,
    partId: reportForm.partId || undefined,
    partNo: reportForm.partId || undefined,
    affectedResource: reportForm.affectedResource || undefined,
    attachments: reportForm.attachments || undefined,
    machineFaultDetail:
      reportForm.type === 'machine_fault'
        ? {
            resourceId: reportForm.machineFaultDetail.resourceId,
            faultStartTime: reportForm.machineFaultDetail.faultStartTime,
            faultEndTime: reportForm.machineFaultDetail.faultEndTime,
            remark: reportForm.machineFaultDetail.remark || undefined
          }
        : undefined,
    description: cleanText(reportForm.description),
    estHours: numberOrUndefined(reportForm.estHours)
  }
}

async function queryExceptions(pageNo, pageSize) {
  try {
    const response = await exceptionApi.list({
      limit: EXCEPTION_LIST_LIMIT,
      activeOnly: 0,
      status: filter.status && filter.status !== 'all' ? filter.status : undefined,
      level: filter.level || undefined,
      type: filter.type || undefined,
      sourceType: filter.sourceType || undefined,
      moldNo: filter.moldNo || undefined,
      partNo: filter.partNo || undefined,
      resource: filter.resource || undefined
    })
    const rawList = response.rows || response.data || []
    const rawTotal = response.total ?? response.count
    const hasServerTotal = rawTotal !== undefined && rawTotal !== null && Number.isFinite(Number(rawTotal))
    const total = hasServerTotal ? Number(rawTotal) : rawList.length
    totalCount.value = total
    const list = rawList.map((item, index) => {
      const normalized = normalizeRow(item)
      if (total) normalized.displayNo = total - index
      return normalized
    })
    listMayBeTruncated.value = hasServerTotal
      ? total > list.length
      : list.length >= EXCEPTION_LIST_LIMIT
    allRows.value = list
    rows.value = list
    loaded.value = true
    if (paging.value?.completeByNoMore) {
      paging.value.completeByNoMore(list, true)
    } else {
      paging.value?.complete?.(list)
    }
  } catch (error) {
    loaded.value = true
    listMayBeTruncated.value = false
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载异常列表失败')
  }
}

function reloadList() {
  if (paging.value?.reload) {
    paging.value.reload(true)
    return
  }
  queryExceptions()
}

function setStatusFilter(value) {
  filter.status = value
  reloadList()
}

function openFilterPopup() {
  filterPopup.value?.open?.()
}

function closeFilterPopup() {
  filterPopup.value?.close?.()
}

function resetFilter() {
  filter.status = 'all'
  filter.sourceType = ''
  filter.type = ''
  filter.level = ''
  filter.moldNo = ''
  filter.partNo = ''
  closeFilterPopup()
  reloadList()
}

function resetReportForm() {
  Object.assign(reportForm, createEmptyReportForm())
}

async function openReportPopup() {
  resetReportForm()
  reportPopup.value?.open?.()
  await Promise.all([loadDepartments(), loadProjects(), loadMolds(), loadParts(), loadWorkOrders(), loadEquipment()])
  reportForm.ownerDept = defaultOwnerDept(reportForm.sourceType)
  await loadRelatedDocOptions(reportForm.relatedDocType)
  await loadOwnerUsers(reportForm.ownerDept)
}

function closeReportPopup() {
  reportPopup.value?.close?.()
}

async function handleSourceTypeChange(value) {
  reportForm.sourceType = value || 'manual'
  reportForm.ownerDept = defaultOwnerDept(reportForm.sourceType)
  reportForm.ownerUser = ''
  if (!addTypeOptions.value.some((item) => item.value === reportForm.type)) {
    reportForm.type = ''
  }
  if (!sourceModuleOptions.value.some((item) => item.value === reportForm.sourceModule)) {
    reportForm.sourceModule = ''
  }
  clearSourceLineBinding()
  if (reportForm.sourceType === 'purchase' && !reportForm.relatedDocType) {
    reportForm.relatedDocType = 'purchase_order'
    await loadRelatedDocOptions(reportForm.relatedDocType)
  }
  if (reportForm.sourceType === 'outsourcing' && !reportForm.relatedDocType) {
    reportForm.relatedDocType = 'outsourcing_order'
    await loadRelatedDocOptions(reportForm.relatedDocType)
  }
  await loadOwnerUsers(reportForm.ownerDept)
}

function handleReportTypeChange(value) {
  reportForm.type = value || ''
  if (reportForm.type !== 'machine_fault') {
    reportForm.machineFaultDetail.resourceId = ''
    reportForm.machineFaultDetail.faultStartTime = ''
    reportForm.machineFaultDetail.faultEndTime = ''
    reportForm.machineFaultDetail.remark = ''
  }
}

function clearSourceLineBinding() {
  reportForm.relatedDocId = undefined
  reportForm.relatedDocLineId = undefined
  sourceLineOptions.value = []
}

function sourceLineLabel(item = {}) {
  const docNo = cleanText(item.docNo ?? item.doc_no ?? item.relatedDocNo ?? item.related_doc_no)
  const moldNo = cleanText(item.moldNo ?? item.mold_no)
  const partNo = cleanText(item.partNo ?? item.part_no)
  const partName = cleanText(item.partName ?? item.part_name)
  const qty = item.qty ?? item.quantity ?? item.planQty ?? item.plan_qty
  const unit = cleanText(item.unit) || reportForm.unit || '件'
  const status = cleanText(item.statusLabel ?? item.status_label)
  const qtyText = qty === null || qty === undefined || qty === '' ? '' : `${qty}${unit}`
  const lineId = item.lineId ?? item.line_id ?? item.id
  return [docNo, moldNo, partNo, partName, qtyText, status].filter(Boolean).join(' / ') || (lineId ? `明细 ${lineId}` : '')
}

function normalizeSourceLine(item = {}) {
  const lineId = item.lineId ?? item.line_id ?? item.id
  return {
    ...item,
    value: lineId,
    label: sourceLineLabel(item),
    lineId,
    docId: item.docId ?? item.doc_id ?? item.relatedDocId ?? item.related_doc_id,
    moldNo: cleanText(item.moldNo ?? item.mold_no),
    partNo: cleanText(item.partNo ?? item.part_no),
    projectNo: cleanText(item.projectNo ?? item.project_no),
    qty: item.qty ?? item.quantity ?? item.planQty ?? item.plan_qty,
    unit: cleanText(item.unit),
    batchNo: cleanText(item.batchNo ?? item.batch_no)
  }
}

function applySourceLineToForm(line, overwriteQty = false) {
  if (!line) return
  reportForm.relatedDocId = line.docId ?? undefined
  reportForm.relatedDocLineId = line.lineId ?? undefined
  if (line.projectNo && !reportForm.projectNo) reportForm.projectNo = line.projectNo
  if (line.moldNo) reportForm.moldNo = line.moldNo
  if (line.partNo) reportForm.partId = line.partNo
  if (overwriteQty || reportForm.affectedQty === '' || reportForm.affectedQty === undefined || reportForm.affectedQty === null) {
    reportForm.affectedQty = line.qty ?? ''
  }
  reportForm.unit = line.unit || reportForm.unit || '件'
  reportForm.batchNo = line.batchNo || reportForm.batchNo || ''
  reportForm.objectType = reportForm.objectType || 'part'
  reportForm.objectNo = reportForm.objectNo || reportForm.partId || reportForm.moldNo || ''
}

function handleRelatedDocNoInput() {
  clearSourceLineBinding()
}

const ATTACHMENT_MAX_COUNT = 5
const ATTACHMENT_MAX_SIZE = 5 * 1024 * 1024
const ATTACHMENT_ALLOWED_EXTENSIONS = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'pdf', 'jpg', 'jpeg', 'png', 'gif', 'bmp']
const ATTACHMENT_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'bmp']

function syncAttachmentValue() {
  reportForm.attachments = reportForm.attachmentList.map((item) => item.path).filter(Boolean).join(',')
}

function attachmentExtension(item = {}) {
  const source = cleanText(item.name || item.path || item.url)
  const normalized = source.split('?')[0]
  const dotIndex = normalized.lastIndexOf('.')
  return dotIndex >= 0 ? normalized.slice(dotIndex + 1).toLowerCase() : ''
}

function attachmentName(filePath = '') {
  const normalized = cleanText(filePath).split('?')[0].replace(/\\/g, '/')
  return decodeURIComponent(normalized.slice(normalized.lastIndexOf('/') + 1)) || '附件'
}

function isImageAttachment(item = {}) {
  return ATTACHMENT_IMAGE_EXTENSIONS.includes(attachmentExtension(item))
}

function attachmentPreviewUrl(item = {}) {
  return item.previewUrl || item.localPath || item.url || ''
}

function normalizeChooseFile(row) {
  const filePath = row.path || row.tempFilePath || row.url || ''
  return {
    path: filePath,
    previewPath: row.thumbTempFilePath || row.tempFilePath || row.path || row.url || filePath,
    name: row.name || row.fileName || attachmentName(filePath),
    size: Number(row.size ?? row.fileSize ?? 0)
  }
}

function validateAttachmentFile(file) {
  const extension = attachmentExtension(file)
  if (!ATTACHMENT_ALLOWED_EXTENSIONS.includes(extension)) {
    toast.showToast(`不支持 ${extension || '该'} 文件格式`)
    return false
  }
  if (file.size && file.size > ATTACHMENT_MAX_SIZE) {
    toast.showToast('单个附件不能超过 5MB')
    return false
  }
  return true
}

async function chooseAttachments() {
  if (attachmentUploading.value) return
  const remainCount = ATTACHMENT_MAX_COUNT - reportForm.attachmentList.length
  if (remainCount <= 0) {
    toast.showToast('最多上传 5 个附件')
    return
  }
  try {
    const chooseResult = await chooseFilesCompat({
      count: remainCount,
      extensions: ATTACHMENT_ALLOWED_EXTENSIONS
    })
    const files = normalizeChosenFiles(chooseResult).map(normalizeChooseFile).filter((item) => item.path)
    if (!files.length) return
    attachmentUploading.value = true
    let successCount = 0
    for (const file of files) {
      if (!validateAttachmentFile(file)) continue
      const uploadResult = await exceptionApi.uploadAttachment(file.path, file.name)
      reportForm.attachmentList.push({
        path: uploadResult.fileName,
        url: uploadResult.url,
        previewUrl: file.previewPath || file.path,
        localPath: file.path,
        name: file.name
      })
      successCount += 1
    }
    syncAttachmentValue()
    if (successCount) toast.showSuccessToast('附件上传成功')
  } catch (error) {
    if (isFilePickerCancel(error)) return
    toast.showErrorToast(filePickerErrorMessage(error))
  } finally {
    attachmentUploading.value = false
  }
}

async function openDocumentAttachment(attachment) {
  try {
    const downloadResult = await new Promise((resolve, reject) => {
      uni.downloadFile({
        url: attachment.url,
        success: resolve,
        fail: reject
      })
    })
    const filePath = downloadResult?.tempFilePath || downloadResult?.filePath
    if (!filePath) {
      toast.showToast('附件下载失败')
      return
    }
    uni.openDocument({
      filePath,
      showMenu: true,
      fail: () => toast.showToast('该附件暂不支持预览')
    })
  } catch (error) {
    toast.showToast('附件预览失败')
  }
}

function previewAttachment(index) {
  const attachment = reportForm.attachmentList[index]
  if (!attachment?.url && !attachmentPreviewUrl(attachment)) return
  if (isImageAttachment(attachment)) {
    const images = reportForm.attachmentList.filter(isImageAttachment).map(attachmentPreviewUrl).filter(Boolean)
    uni.previewImage({ current: attachmentPreviewUrl(attachment), urls: images })
    return
  }
  if (typeof uni.openDocument === 'function') {
    openDocumentAttachment(attachment)
    return
  }
  toast.showToast('该附件暂不支持预览')
}

function removeAttachment(index) {
  reportForm.attachmentList.splice(index, 1)
  syncAttachmentValue()
}

async function handleRelatedDocTypeChange(value) {
  const nextType = cleanText(value)
  reportForm.relatedDocType = nextType
  reportForm.relatedDocNo = ''
  reportForm.relatedDocId = undefined
  reportForm.relatedDocLineId = undefined
  if (nextType !== 'work_order') {
    reportForm.workId = ''
    reportForm.workOrderId = undefined
  }
  sourceLineOptions.value = []
  purchasePartOptions.value = []
  if (nextType) {
    await loadRelatedDocOptions(nextType)
  }
}

async function applyRelatedDocContext(row, docType = reportForm.relatedDocType) {
  if (!row) return
  const normalizedType = cleanText(docType)
  const projectNo = cleanText(row.projectNo ?? row.project_no)
  const moldNo = cleanText(row.moldNo ?? row.mold_no)
  const partNo = cleanText(row.partNo ?? row.part_no ?? row.materialNo ?? row.material_no)
  const batchNo = cleanText(row.batchNo ?? row.batch_no)

  reportForm.relatedDocId = row.id ?? row.docId ?? row.doc_id ?? row.relatedDocId ?? row.related_doc_id ?? undefined
  if (projectNo) reportForm.projectNo = projectNo
  if (moldNo) reportForm.moldNo = moldNo
  if (partNo) {
    reportForm.partId = partNo
    reportForm.objectType = reportForm.objectType || 'part'
    reportForm.objectNo = partNo
  }
  if (batchNo) reportForm.batchNo = batchNo
  if (normalizedType === 'work_order') {
    await handleWorkOrderChange(row)
  }
}

async function handlePurchaseOrderChange(orderNo, selectedDoc = null) {
  const normalized = cleanText(orderNo)
  reportForm.relatedDocType = 'purchase_order'
  reportForm.relatedDocNo = normalized
  purchasePartOptions.value = []
  if (!normalized) {
    clearSourceLineBinding()
    return
  }

  const order = selectedDoc || findRelatedDocByNo('purchase_order', normalized)
  await applyRelatedDocContext(order, 'purchase_order')

  const orderId = order?.id
  if (!orderId) {
    await loadSourceLines(true)
    return
  }

  selectorLoading.value = true
  try {
    const response = await exceptionApi.listPurchaseOrderDetails(orderId)
    const rows = response.rows || response.data || []
    purchasePartOptions.value = uniqueOptions(buildPartOptionsFromRows(rows))
    if (!reportForm.partId && purchasePartOptions.value.length === 1) {
      reportForm.partId = purchasePartOptions.value[0].value
    }
    await loadSourceLines(true)
  } catch (error) {
    toast.showErrorToast(error.message || '加载采购单明细失败')
  } finally {
    selectorLoading.value = false
  }
}

async function handleRelatedDocNoChange(value, selectedDoc = null) {
  const docNo = cleanText(value)
  const docType = cleanText(reportForm.relatedDocType)
  reportForm.relatedDocNo = docNo
  reportForm.relatedDocId = undefined
  reportForm.relatedDocLineId = undefined
  sourceLineOptions.value = []
  purchasePartOptions.value = []

  if (!docNo) {
    if (docType === 'work_order') {
      reportForm.workId = ''
      reportForm.workOrderId = undefined
    }
    return
  }
  if (docType === 'purchase_order') {
    await handlePurchaseOrderChange(docNo, selectedDoc)
    return
  }
  if (docType === 'work_order') {
    await handleWorkOrderChange(selectedDoc || { value: docNo })
    reportForm.relatedDocType = 'work_order'
    reportForm.relatedDocNo = docNo
    return
  }

  const docRow = selectedDoc || findRelatedDocByNo(docType, docNo)
  await applyRelatedDocContext(docRow, docType)
  await loadSourceLines(true)
}

function buildPartOptionsByWorkOrder(rows = [], selectedWorkOrder = '') {
  const workOrderNo = cleanText(selectedWorkOrder)
  if (!workOrderNo) return []
  const seen = new Set()
  const options = []
  ;(rows || []).forEach((row) => {
    const orderNo = cleanText(row.orderNo ?? row.order_no ?? row.workOrderNo ?? row.work_order_no ?? row.gongdanId)
    if (orderNo !== workOrderNo) return
    const partNo = cleanText(row.partNo ?? row.part_no ?? row.partId ?? row.part_id)
    if (!partNo || seen.has(partNo)) return
    seen.add(partNo)
    const partName = cleanText(row.partName ?? row.part_name)
    options.push({ value: partNo, label: [partNo, partName].filter(Boolean).join(' / ') || partNo })
  })
  return options
}

function uniqueOptions(options = []) {
  const seen = new Set()
  return (options || []).filter((item) => {
    const value = cleanText(item.value)
    if (!value || seen.has(value)) return false
    seen.add(value)
    return true
  })
}

const relatedDocLoaderMap = {
  purchase_order: 'listPurchaseOrders',
  purchase_delivery_plan: 'listPurchaseDeliveryPlans',
  supplier_delivery: 'listSupplierDeliveries',
  arrival_confirm: 'listArrivalConfirms',
  outsourcing_order: 'listOutsourceOrders',
  outsource_batch: 'listOutsourceBatches',
  work_order: 'listWorkOrders',
  repair_order: 'listRepairs',
  design_change: 'listDesignChanges',
  trial_order: 'listTrialOrders'
}

function hasRelatedDocOptions(docType) {
  return Boolean(relatedDocLoaderMap[cleanText(docType)])
}

function relatedDocRowsOf(docType) {
  const normalizedType = cleanText(docType)
  if (normalizedType === 'work_order') return workOrderRows.value
  return relatedDocRows[normalizedType] || []
}

function relatedDocNoOf(row = {}, docType = reportForm.relatedDocType) {
  const normalizedType = cleanText(docType)
  const fieldMap = {
    purchase_order: ['orderNo', 'order_no', 'purchaseOrderNo', 'purchase_order_no'],
    purchase_delivery_plan: ['planNo', 'plan_no', 'externalOrderNo', 'external_order_no', 'deliveryNo', 'delivery_no'],
    supplier_delivery: ['deliveryNo', 'delivery_no'],
    arrival_confirm: ['arrivalConfirmNo', 'arrival_confirm_no', 'deliveryNo', 'delivery_no'],
    outsourcing_order: ['orderNo', 'order_no', 'outsourceOrderNo', 'outsource_order_no'],
    outsource_batch: ['batchNo', 'batch_no', 'orderNo', 'order_no'],
    work_order: ['orderNo', 'order_no', 'workOrderNo', 'work_order_no', 'gongdanId'],
    work_report: ['reportNo', 'report_no', 'orderNo', 'order_no'],
    repair_order: ['repairNo', 'repair_no'],
    design_change: ['changeNo', 'change_no'],
    trial_order: ['trialNo', 'trial_no']
  }
  const fields = fieldMap[normalizedType] || ['docNo', 'doc_no', 'orderNo', 'order_no', 'no']
  for (const field of fields) {
    const value = cleanText(row[field])
    if (value) return value
  }
  return ''
}

function relatedDocLabelParts(row = {}, docType = reportForm.relatedDocType) {
  const normalizedType = cleanText(docType)
  const docNo = relatedDocNoOf(row, normalizedType)
  const commonParts = [
    docNo,
    cleanText(row.moldNo ?? row.mold_no),
    cleanText(row.partNo ?? row.part_no),
    cleanText(row.projectNo ?? row.project_no)
  ]
  if (normalizedType === 'purchase_order') {
    return [docNo, cleanText(row.moldNo ?? row.mold_no), cleanText(row.projectNo ?? row.project_no)]
  }
  if (['supplier_delivery', 'arrival_confirm'].includes(normalizedType)) {
    return [
      docNo,
      cleanText(row.purchaseOrderNo ?? row.purchase_order_no),
      cleanText(row.partnerName ?? row.partner_name)
    ]
  }
  if (normalizedType === 'purchase_delivery_plan') {
    return [docNo, cleanText(row.purchaseOrderNo ?? row.purchase_order_no), cleanText(row.supplierName ?? row.supplier_name)]
  }
  if (['outsourcing_order', 'outsource_batch'].includes(normalizedType)) {
    return [docNo, cleanText(row.moldNo ?? row.mold_no), cleanText(row.supplierName ?? row.supplier_name)]
  }
  if (normalizedType === 'work_order') {
    return [
      docNo,
      cleanText(row.moldNo ?? row.mold_no),
      cleanText(row.partNo ?? row.part_no),
      cleanText(row.operationName ?? row.operation_name)
    ]
  }
  if (normalizedType === 'repair_order') {
    return [docNo, cleanText(row.moldNo ?? row.mold_no), cleanText(row.partNo ?? row.part_no)]
  }
  if (normalizedType === 'design_change') {
    return [docNo, cleanText(row.projectNo ?? row.project_no), cleanText(row.changeTitle ?? row.change_title ?? row.title)]
  }
  if (normalizedType === 'trial_order') {
    return [docNo, cleanText(row.moldNo ?? row.mold_no), cleanText(row.trialType ?? row.trial_type)]
  }
  return commonParts
}

function buildRelatedDocOptions(docType) {
  const normalizedType = cleanText(docType)
  if (normalizedType === 'work_order') return workOrderOptions.value
  return uniqueOptions(
    relatedDocRowsOf(normalizedType)
      .map((item) => {
        const value = relatedDocNoOf(item, normalizedType)
        return {
          ...item,
          value,
          label: relatedDocLabelParts(item, normalizedType).filter(Boolean).join(' / ') || value,
          id: item.id
        }
      })
      .filter((item) => item.value)
  )
}

function findRelatedDocByNo(docType, docNo) {
  const normalizedType = cleanText(docType)
  const normalizedNo = cleanText(docNo)
  return relatedDocRowsOf(normalizedType).find((item) => relatedDocNoOf(item, normalizedType) === normalizedNo)
}

function buildPartOptionsFromRows(rows = []) {
  return (rows || [])
    .map((item) => {
      const partNo = cleanText(item.partNo ?? item.part_no ?? item.partId ?? item.part_id ?? item.materialNo ?? item.material_no)
      const partName = cleanText(item.partName ?? item.part_name ?? item.materialName ?? item.material_name)
      const moldNo = cleanText(item.moldNo ?? item.mold_no)
      return {
        value: partNo,
        label: [moldNo, partNo, partName].filter(Boolean).join(' / ') || partNo,
        id: item.id ?? item.partId ?? item.part_id,
        moldNo
      }
    })
    .filter((item) => item.value)
}

async function handleWorkOrderChange(item = {}) {
  const orderNo = cleanText(item.value ?? item.orderNo ?? item.order_no ?? item.workOrderNo ?? item.work_order_no ?? item.gongdanId)
  reportForm.workId = orderNo
  reportForm.workOrderId = item.workOrderId ?? item.id

  const selectedRow = workOrderRows.value.find((row) => {
    return cleanText(row.orderNo ?? row.order_no ?? row.workOrderNo ?? row.work_order_no ?? row.gongdanId) === orderNo
  })
  const projectNo = cleanText(selectedRow?.projectNo ?? selectedRow?.project_no ?? item.projectNo)
  const moldNo = cleanText(selectedRow?.moldNo ?? selectedRow?.mold_no ?? item.moldNo)
  if (projectNo) reportForm.projectNo = projectNo
  if (moldNo) reportForm.moldNo = moldNo
  if (orderNo) {
    reportForm.relatedDocType = 'work_order'
    reportForm.relatedDocNo = orderNo
  }

  const matchedPartOptions = buildPartOptionsByWorkOrder(workOrderRows.value, orderNo)
  if (!matchedPartOptions.some((option) => option.value === reportForm.partId)) {
    reportForm.partId = matchedPartOptions.length === 1 ? matchedPartOptions[0].value : ''
  }
  clearSourceLineBinding()
  await loadSourceLines(true)
}

async function loadSourceLines(autoPick = false) {
  const relatedDocType = cleanText(reportForm.relatedDocType)
  const relatedDocNo = cleanText(reportForm.relatedDocNo)
  if (!relatedDocType || !relatedDocNo) {
    sourceLineOptions.value = []
    return
  }
  selectorLoading.value = true
  try {
    const response = await exceptionApi.listSourceLines({
      sourceType: reportForm.sourceType || undefined,
      sourceModule: reportForm.sourceModule || undefined,
      relatedDocType,
      relatedDocNo,
      moldNo: reportForm.moldNo || undefined,
      partNo: reportForm.partId || undefined
    })
    const lines = response.data?.lines || response.lines || response.rows || []
    sourceLineOptions.value = lines.map((item) => normalizeSourceLine(item)).filter((item) => item.value !== undefined && item.value !== null && item.label)
    const current = sourceLineOptions.value.find((item) => item.value === reportForm.relatedDocLineId)
    if (current) {
      applySourceLineToForm(current, autoPick)
      return
    }
    if (autoPick && sourceLineOptions.value.length === 1) {
      applySourceLineToForm(sourceLineOptions.value[0], true)
    } else if (!sourceLineOptions.value.length) {
      reportForm.relatedDocId = undefined
      reportForm.relatedDocLineId = undefined
    }
  } catch (error) {
    toast.showErrorToast(error.message || '加载源单明细失败')
  } finally {
    selectorLoading.value = false
  }
}

function validateReportForm() {
  if (!reportForm.sourceType) return toast.showToast('请选择异常环节'), false
  if (!reportForm.type) return toast.showToast('请选择异常类型'), false
  if (!reportForm.level) return toast.showToast('请选择严重程度'), false
  if (!cleanText(reportForm.description)) return toast.showToast('请填写异常描述'), false
  if (!reportForm.handleType) return toast.showToast('请选择处理方式'), false
  if (!cleanText(reportForm.ownerDept)) return toast.showToast('请选择责任部门'), false
  if (!cleanText(reportForm.ownerUser)) return toast.showToast('请选择责任人'), false
  if (reportForm.handleType === 'work_order_reschedule' && !cleanText(reportForm.workId)) return toast.showToast('生产工单重排必须选择关联工单'), false
  if (reportForm.type === 'machine_fault') {
    if (!reportForm.machineFaultDetail.resourceId) return toast.showToast('请选择关联设备'), false
    if (!reportForm.machineFaultDetail.faultStartTime) return toast.showToast('请选择故障开始时间'), false
    if (!reportForm.machineFaultDetail.faultEndTime) return toast.showToast('请选择故障结束时间'), false
  }
  return true
}

async function submitReport() {
  if (!validateReportForm()) return
  reportSaving.value = true
  try {
    await exceptionApi.report(buildExceptionPayload())
    toast.showSuccessToast('异常上报成功')
    closeReportPopup()
    loadStats()
    reloadList()
  } catch (error) {
    toast.showErrorToast(error.message || '异常上报失败')
  } finally {
    reportSaving.value = false
  }
}

function resetActionForm(row = null) {
  Object.assign(actionForm, createEmptyActionForm())
  if (row?.handler) actionForm.handler = row.handler
  if (row?.resolution && actionMode.value !== 'close') actionForm.resolution = row.resolution
}

function openActionPopup(row, mode) {
  if (!canHandleException.value) {
    toast.showToast('当前账号无异常处理权限')
    return
  }
  currentRow.value = row
  actionMode.value = mode
  resetActionForm(row)
  if (mode === 'close' && !actionForm.resolution) actionForm.resolution = row.resolution || '已处理完成'
  actionPopup.value?.open?.()
}

function closeActionPopup() {
  actionPopup.value?.close?.()
}

async function submitAction() {
  if (!currentRow.value) return
  if (!canHandleException.value) return toast.showToast('当前账号无异常处理权限')
  if (!cleanText(actionForm.handler)) return toast.showToast('请输入处理人')
  if (!cleanText(actionForm.resolution)) return toast.showToast(actionMode.value === 'close' ? '请输入关闭说明' : '请输入处理说明')

  actionSaving.value = true
  try {
    await exceptionApi.update({
      id: currentRow.value.id,
      action: actionMode.value,
      handler: cleanText(actionForm.handler),
      resolution: cleanText(actionForm.resolution)
    })
    toast.showSuccessToast(actionMode.value === 'close' ? '异常已关闭' : '异常处理已更新')
    closeActionPopup()
    loadStats()
    reloadList()
  } catch (error) {
    toast.showErrorToast(error.message || '异常处理失败')
  } finally {
    actionSaving.value = false
  }
}

async function openSelector(mode) {
  selectorMode.value = mode
  selectorKeyword.value = ''
  selectorPopup.value?.open?.()
  if (mode === 'filterMold') await loadMolds()
  if (mode === 'filterPart') await loadParts()
  if (mode === 'project') await loadProjects()
  if (mode === 'mold') await loadMolds()
  if (mode === 'part') await loadParts()
  if (mode === 'relatedDoc') await loadRelatedDocOptions(reportForm.relatedDocType)
  if (mode === 'workOrder') await loadWorkOrders()
  if (mode === 'equipment') await loadEquipment()
  if (mode === 'sourceLine') await loadSourceLines()
  if (mode === 'ownerDept') await loadDepartments()
  if (mode === 'ownerUser') await loadOwnerUsers(reportForm.ownerDept)
}

function closeSelector() {
  selectorPopup.value?.close?.()
  selectorMode.value = ''
  selectorKeyword.value = ''
}

async function selectOption(item) {
  if (!item) return
  const value = item.value
  if (selectorMode.value === 'filterSource') filter.sourceType = value || ''
  if (selectorMode.value === 'filterType') filter.type = value || ''
  if (selectorMode.value === 'filterLevel') filter.level = value || ''
  if (selectorMode.value === 'filterMold') filter.moldNo = value || ''
  if (selectorMode.value === 'filterPart') filter.partNo = value || ''
  if (selectorMode.value === 'reportSource') await handleSourceTypeChange(value || 'manual')
  if (selectorMode.value === 'reportSourceModule') {
    reportForm.sourceModule = value || ''
    clearSourceLineBinding()
  }
  if (selectorMode.value === 'reportDocType') {
    await handleRelatedDocTypeChange(value || '')
  }
  if (selectorMode.value === 'relatedDoc') {
    await handleRelatedDocNoChange(value || '', item)
  }
  if (selectorMode.value === 'reportType') handleReportTypeChange(value || '')
  if (selectorMode.value === 'reportLevel') reportForm.level = value || ''
  if (selectorMode.value === 'sourceLine') {
    if (!value) {
      reportForm.relatedDocId = undefined
      reportForm.relatedDocLineId = undefined
    } else {
      applySourceLineToForm(item, true)
    }
  }
  if (selectorMode.value === 'needRepair') reportForm.needRepair = value
  if (selectorMode.value === 'needRemold') reportForm.needRemold = value
  if (selectorMode.value === 'needPlan') reportForm.needPlan = value
  if (selectorMode.value === 'project') reportForm.projectNo = value || ''
  if (selectorMode.value === 'mold') {
    reportForm.moldNo = value || ''
    if (item.projectNo && !reportForm.projectNo) reportForm.projectNo = item.projectNo
    clearSourceLineBinding()
  }
  if (selectorMode.value === 'part') {
    reportForm.partId = value || ''
    clearSourceLineBinding()
    await loadSourceLines(true)
  }
  if (selectorMode.value === 'workOrder') {
    await handleWorkOrderChange(item)
  }
  if (selectorMode.value === 'equipment') {
    reportForm.machineFaultDetail.resourceId = value || ''
    reportForm.affectedResource = item.label || ''
  }
  if (selectorMode.value === 'ownerDept') {
    reportForm.ownerDept = value || ''
    reportForm.ownerUser = ''
    await loadOwnerUsers(reportForm.ownerDept)
  }
  if (selectorMode.value === 'ownerUser') {
    reportForm.ownerUser = value || ''
  }
  const shouldReload = ['filterSource', 'filterType', 'filterLevel', 'filterMold', 'filterPart'].includes(selectorMode.value)
  closeSelector()
  if (shouldReload) reloadList()
}

function mapOption(rows, mapper) {
  return (rows || []).map(mapper).filter((item) => item.value)
}

async function loadDepartments() {
  if (deptOptions.value.length) return
  selectorLoading.value = true
  try {
    const response = await exceptionApi.listDepartments({ status: '0' })
    deptRows.value = response.data || response.rows || []
    deptOptions.value = mapOption(deptRows.value.map(normalizeDept), (item) => {
      return {
        value: cleanText(item.deptName),
        label: cleanText(item.deptName),
        deptId: item.deptId
      }
    })
  } catch (error) {
    toast.showErrorToast(error.message || '加载部门列表失败')
  } finally {
    selectorLoading.value = false
  }
}

async function loadOwnerUsers(ownerDept = reportForm.ownerDept) {
  ownerUserOptions.value = []
  const deptName = cleanText(ownerDept)
  if (!deptName) return
  if (!deptOptions.value.length) await loadDepartments()
  const dept = findDeptByName(deptName)
  if (!dept?.deptId) return
  selectorLoading.value = true
  try {
    const response = await exceptionApi.listUsers({ pageNum: 1, pageSize: 1000, deptId: dept.deptId, status: '0' })
    ownerUserOptions.value = mapOption(response.rows || [], (item) => {
      const value = cleanText(item.nickName ?? item.nick_name ?? item.userName ?? item.user_name)
      return {
        value,
        label: userOptionLabel(item) || value,
        userId: item.userId ?? item.user_id
      }
    })
  } catch (error) {
    toast.showErrorToast(error.message || '加载责任人失败')
  } finally {
    selectorLoading.value = false
  }
}

async function loadProjects() {
  if (projectOptions.value.length) return
  selectorLoading.value = true
  try {
    const response = await exceptionApi.listProjects({ pageNum: 1, pageSize: 1000 })
    projectOptions.value = mapOption(response.rows || [], (item) => {
      const projectNo = cleanText(item.projectNo ?? item.project_no)
      const projectName = cleanText(item.projectName ?? item.project_name)
      return { value: projectNo, label: [projectNo, projectName].filter(Boolean).join(' / ') || `ID:${item.id}`, id: item.id }
    })
  } catch (error) {
    toast.showErrorToast(error.message || '加载项目列表失败')
  } finally {
    selectorLoading.value = false
  }
}

async function loadMolds() {
  if (moldOptions.value.length) return
  selectorLoading.value = true
  try {
    const response = await exceptionApi.listMolds({ pageNum: 1, pageSize: 1000 })
    moldOptions.value = mapOption(response.rows || [], (item) => {
      const moldNo = cleanText(item.moldNo ?? item.mold_no)
      const moldName = cleanText(item.moldName ?? item.mold_name)
      return {
        value: moldNo,
        label: [moldNo, moldName].filter(Boolean).join(' / ') || `ID:${item.id}`,
        id: item.id,
        projectNo: cleanText(item.projectNo ?? item.project_no)
      }
    })
  } catch (error) {
    toast.showErrorToast(error.message || '加载模具列表失败')
  } finally {
    selectorLoading.value = false
  }
}

async function loadParts() {
  if (partOptions.value.length) return
  selectorLoading.value = true
  try {
    const response = await exceptionApi.listParts({ pageNum: 1, pageSize: 1000 })
    partOptions.value = mapOption(response.rows || [], (item) => {
      const partNo = cleanText(item.partNo ?? item.part_no)
      const partName = cleanText(item.partName ?? item.part_name)
      const moldNo = cleanText(item.moldNo ?? item.mold_no)
      return { value: partNo, label: [moldNo, partNo, partName].filter(Boolean).join(' / ') || `ID:${item.id}`, id: item.id, moldNo }
    })
  } catch (error) {
    toast.showErrorToast(error.message || '加载零件列表失败')
  } finally {
    selectorLoading.value = false
  }
}

async function loadWorkOrders() {
  if (workOrderOptions.value.length) return
  selectorLoading.value = true
  try {
    const response = await exceptionApi.listWorkOrders({ pageNum: 1, pageSize: 1000 })
    workOrderRows.value = response.rows || []
    const seen = new Set()
    workOrderOptions.value = mapOption(workOrderRows.value, (item) => {
      const status = Number(item.status ?? -1)
      const rescheduleStatus = Number(item.rescheduleRequestStatus ?? item.reschedule_request_status ?? 0)
      if ([3, 4].includes(status) || rescheduleStatus > 0) return { value: '' }
      const orderNo = cleanText(item.orderNo ?? item.order_no ?? item.workOrderNo ?? item.work_order_no ?? item.gongdanId)
      if (!orderNo || seen.has(orderNo)) return { value: '' }
      seen.add(orderNo)
      const moldNo = cleanText(item.moldNo ?? item.mold_no)
      const partNo = cleanText(item.partNo ?? item.part_no)
      const projectNo = cleanText(item.projectNo ?? item.project_no)
      const workOrderId = item.id ?? item.workOrderId ?? item.work_order_id
      return { value: orderNo, label: [orderNo, moldNo].filter(Boolean).join(' / ') || orderNo, id: workOrderId, workOrderId, moldNo, partNo, projectNo }
    })
  } catch (error) {
    toast.showErrorToast(error.message || '加载工单列表失败')
  } finally {
    selectorLoading.value = false
  }
}

async function loadRelatedDocOptions(docType = reportForm.relatedDocType, force = false) {
  const normalizedType = cleanText(docType)
  if (!hasRelatedDocOptions(normalizedType)) return
  if (normalizedType === 'work_order') {
    await loadWorkOrders()
    return
  }
  if (!force && relatedDocRowsOf(normalizedType).length) return

  selectorLoading.value = true
  try {
    const loaderName = relatedDocLoaderMap[normalizedType]
    const response = await exceptionApi[loaderName]({ pageNum: 1, pageSize: 1000 })
    relatedDocRows[normalizedType] = response.rows || response.data?.rows || response.data || []
  } catch (error) {
    toast.showErrorToast(error.message || '加载关联单据失败')
    relatedDocRows[normalizedType] = []
  } finally {
    selectorLoading.value = false
  }
}

async function loadEquipment() {
  if (equipmentOptions.value.length) return
  selectorLoading.value = true
  try {
    const response = await equipmentApi.list({ pageNum: 1, pageSize: 500, status: 1 })
    equipmentOptions.value = mapOption(response.rows || [], (item) => {
      const value = String(item.id ?? item.equipmentCode ?? item.equipment_code ?? '')
      const code = cleanText(item.equipmentCode ?? item.equipment_code ?? value)
      const name = cleanText(item.equipmentName ?? item.equipment_name)
      return { value, label: [code, name].filter(Boolean).join(' / ') || value }
    })
  } catch (error) {
    toast.showErrorToast(error.message || '加载设备列表失败')
  } finally {
    selectorLoading.value = false
  }
}

function handleDetail(item) {
  uni.navigateTo({ url: `/pages/exception/detail?id=${encodeURIComponent(item.id)}` })
}

function isExceptionArchived(item = {}) {
  return ['archive', 'archived'].includes(cleanText(item.archiveStatus || item.currentNode).toLowerCase())
}

function openQualityRepair(item = {}, repairOrderId = item.repairOrderId) {
  if (!repairOrderId) return toast.showErrorToast('该异常尚未关联品质处理单')
  const target = resolveRepairMobilePath({
    flowType: REPAIR_ENTRY_TYPE.QUALITY,
    repairId: repairOrderId,
    repairNo: item.repairNo ?? item.repair_no,
    exceptionId: item.id,
    autoOpen: 1,
    from: 'exception-list',
  })
  uni.navigateTo({ url: target.url })
}

async function ensureQualityDispatch(item = {}) {
  const id = Number(item.id || 0)
  if (!id || qualityEnsuringId.value) return
  if (!canEnsureQualityDispatch.value) return toast.showToast('仅品质人员可生成品质异常处理单')
  qualityEnsuringId.value = String(id)
  try {
    const response = await exceptionApi.ensureQualityDispatch(id)
    const result = response?.data || response?.result || response || {}
    const linkedRepairId = result.repairOrderId ?? result.repair_order_id
    toast.showToast(result.created ? '品质异常处理单已生成' : '品质异常处理单已关联')
    await queryExceptions(1, EXCEPTION_LIST_LIMIT)
    if (linkedRepairId) openQualityRepair(item, linkedRepairId)
    else toast.showErrorToast('接口未返回品质处理单 ID，请刷新后重试')
  } catch (error) {
    toast.showErrorToast(error?.message || '生成品质异常处理单失败')
  } finally {
    qualityEnsuringId.value = ''
  }
}

async function loadStats() {
  try {
    const response = await exceptionApi.list({ limit: EXCEPTION_LIST_LIMIT, activeOnly: 0 })
    statRows.value = (response.rows || response.data || []).map((item) => normalizeRow(item))
    statsMayBeTruncated.value = response.total != null || response.count != null
      ? Number(response.total ?? response.count) > statRows.value.length
      : statRows.value.length >= EXCEPTION_LIST_LIMIT
  } catch (error) {
    statRows.value = allRows.value
    statsMayBeTruncated.value = listMayBeTruncated.value
  }
}

onLoad(async (options) => {
  const ok = await authGuard(['production:exception:list', 'exception:list'])
  if (!ok) return
  if (typeof options?.resource === 'string') {
    filter.resource = options.resource.trim()
  }
  initialized.value = true
  await nextTick()
  loadStats()
  reloadList()
})

onShow(() => {
  if (initialized.value && loaded.value) reloadList()
})
</script>

<style scoped>
.page {
  height: calc(100vh - var(--window-top));
  background: #f4f7fb;
}

.exception-paging {
  height: 100%;
}

.limit-warning {
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
  margin: 14rpx 24rpx 0;
  padding: 16rpx 18rpx;
  border: 1rpx solid #fbbf24;
  border-radius: 8rpx;
  background: #fffbeb;
  color: #92400e;
  font-size: 22rpx;
  line-height: 1.5;
}

.limit-warning text {
  flex: 1;
  min-width: 0;
}

.top-panel {
  padding: 20rpx 24rpx 12rpx;
}

.summary-card,
.stat-card,
.filter-card,
.exception-card,
.empty-card {
  background: #ffffff;
  border: 1rpx solid #e5edf6;
  border-radius: 8rpx;
}

.summary-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx;
}

.summary-main {
  min-width: 0;
  flex: 1;
}

.page-title {
  display: block;
  font-size: 34rpx;
  font-weight: 700;
  color: #0f172a;
}

.page-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}

.primary-btn,
.ghost-btn,
.mini-btn,
.seg-btn,
.filter-pill,
.option-btn,
.sheet-close {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  border: 0;
  border-radius: 8rpx;
  line-height: normal;
  text-align: center;
}

.primary-btn::after,
.ghost-btn::after,
.mini-btn::after,
.seg-btn::after,
.filter-pill::after,
.option-btn::after,
.sheet-close::after {
  border: 0;
}

.primary-btn {
  gap: 6rpx;
  height: 72rpx;
  padding: 0 24rpx;
  background: #2f7df6;
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 600;
}

.primary-btn[disabled] {
  opacity: 0.55;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12rpx;
  margin-top: 16rpx;
}

.stat-card {
  padding: 18rpx 10rpx;
  text-align: center;
}

.stat-label {
  display: block;
  font-size: 21rpx;
  color: #64748b;
}

.stat-value {
  display: block;
  margin-top: 8rpx;
  font-size: 34rpx;
  font-weight: 800;
}

.stat-value.primary { color: #2f7df6; }
.stat-value.danger { color: #dc2626; }
.stat-value.warning { color: #d97706; }
.stat-value.success { color: #16a34a; }

.filter-card {
  margin-top: 16rpx;
  padding: 16rpx;
}

.filter-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.filter-row.wrap {
  flex-wrap: wrap;
  margin-top: 14rpx;
}

.filter-summary-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 14rpx;
}

.seg-btn {
  flex: 1;
  height: 58rpx;
  padding: 0 8rpx;
  background: #f1f5f9;
  color: #475569;
  font-size: 24rpx;
}

.seg-btn.active {
  background: #e8f1ff;
  color: #2f7df6;
  font-weight: 700;
}

.filter-summary-btn {
  flex: 1;
  min-width: 0;
  height: 58rpx;
  margin: 0;
  padding: 0 20rpx;
  border: 0;
  border-radius: 8rpx;
  background: #f8fafc;
  color: #334155;
  font-size: 23rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.filter-summary-btn::after {
  border: 0;
}

.filter-summary-btn text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
}

.filter-pill {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  min-width: 142rpx;
  max-width: 220rpx;
  height: 58rpx;
  padding: 0 18rpx;
  background: #f8fafc;
  color: #334155;
  font-size: 23rpx;
}

.filter-pill text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list {
  padding: 6rpx 24rpx 156rpx;
}

.report-fab {
  position: fixed;
  right: 28rpx;
  bottom: calc(34rpx + env(safe-area-inset-bottom));
  z-index: 20;
  height: 84rpx;
  min-width: 196rpx;
  margin: 0;
  padding: 0 28rpx;
  border: 0;
  border-radius: 999rpx;
  background: #2f7df6;
  color: #ffffff;
  box-shadow: 0 14rpx 30rpx rgba(47, 125, 246, 0.32);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-size: 28rpx;
  font-weight: 700;
  line-height: normal;
}

.report-fab::after {
  border: 0;
}

.list-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10rpx 4rpx 6rpx;
}

.list-title {
  font-size: 27rpx;
  font-weight: 800;
  color: #0f172a;
}

.list-count {
  font-size: 23rpx;
  color: #64748b;
}

.exception-card {
  position: relative;
  overflow: hidden;
  margin-top: 18rpx;
  padding: 24rpx 24rpx 24rpx 30rpx;
  border-width: 1rpx;
  border-style: solid;
  border-color: #e1eaf5;
  background: linear-gradient(180deg, #ffffff 0%, #fbfdff 100%);
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.06);
}

.exception-card:active {
  background: #f8fbff;
  transform: scale(0.995);
}

.exception-card-open {
  border-color: #f4c7c7;
}

.exception-card-processing {
  border-color: #f3d89b;
}

.exception-card-closed {
  border-color: #bfe8cf;
}

.exception-card-level-urgent {
  box-shadow: 0 12rpx 30rpx rgba(220, 38, 38, 0.1);
}

.exception-card-level-important {
  box-shadow: 0 12rpx 30rpx rgba(217, 119, 6, 0.1);
}

.card-accent {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 8rpx;
  background: #2f7df6;
}

.card-accent-open {
  background: #dc2626;
}

.card-accent-processing {
  background: #d97706;
}

.card-accent-closed {
  background: #16a34a;
}

.card-head,
.card-title-wrap,
.card-footer,
.card-actions,
.tag-row,
.object-strip,
.quick-meta-row,
.decision-row,
.doc-row {
  display: flex;
  align-items: center;
}

.card-head {
  justify-content: space-between;
  gap: 16rpx;
}

.card-title-wrap {
  min-width: 0;
  flex: 1;
  gap: 10rpx;
}

.level-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: #2f7df6;
}

.level-urgent { background: #dc2626; }
.level-important { background: #d97706; }
.level-normal { background: #2f7df6; }

.card-title {
  flex: 0 1 auto;
  min-width: 0;
  font-size: 29rpx;
  font-weight: 700;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-id {
  flex: 0 0 auto;
  font-size: 22rpx;
  color: #94a3b8;
}

.status-tag {
  flex: 0 0 auto;
  padding: 9rpx 14rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
}

.status-open {
  background: #fef2f2;
  color: #dc2626;
}

.status-processing {
  background: #fffbeb;
  color: #d97706;
}

.status-closed {
  background: #f0fdf4;
  color: #16a34a;
}

.description {
  display: block;
  margin-top: 18rpx;
  font-size: 26rpx;
  line-height: 1.55;
  color: #334155;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.tag-row {
  gap: 10rpx;
  flex-wrap: wrap;
}

.object-strip {
  gap: 14rpx;
  margin-top: 20rpx;
  padding: 18rpx;
  border-radius: 8rpx;
  background: #f8fafc;
  border: 1rpx solid #e8eef7;
}

.object-icon {
  flex: 0 0 auto;
  width: 48rpx;
  height: 48rpx;
  border-radius: 8rpx;
  background: #e8f1ff;
  display: flex;
  align-items: center;
  justify-content: center;
}

.object-content {
  flex: 1;
  min-width: 0;
}

.object-label {
  display: block;
  font-size: 21rpx;
  color: #94a3b8;
}

.object-value {
  display: block;
  margin-top: 6rpx;
  min-width: 0;
  font-size: 25rpx;
  font-weight: 700;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.quick-meta-row {
  gap: 12rpx;
  margin-top: 14rpx;
}

.quick-meta-item {
  flex: 1;
  min-width: 0;
  padding: 14rpx 12rpx;
  border-radius: 8rpx;
  background: #fbfdff;
  border: 1rpx solid #eef2f7;
}

.quick-meta-label,
.quick-meta-value {
  display: block;
}

.quick-meta-label {
  font-size: 21rpx;
  color: #94a3b8;
}

.quick-meta-value {
  margin-top: 5rpx;
  font-size: 23rpx;
  font-weight: 600;
  color: #334155;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.decision-row {
  gap: 10rpx;
  margin-top: 14rpx;
}

.decision-chip {
  flex: 1;
  min-width: 0;
  height: 48rpx;
  padding: 0 12rpx;
  border-radius: 8rpx;
  background: #f8fafc;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8rpx;
  font-size: 21rpx;
}

.decision-chip.active.warning {
  background: #fffbeb;
  color: #d97706;
}

.decision-chip.active.danger {
  background: #fef2f2;
  color: #dc2626;
}

.decision-chip.active.success {
  background: #f0fdf4;
  color: #16a34a;
}

.decision-chip.muted {
  color: #94a3b8;
}

.doc-row {
  gap: 8rpx;
  margin-top: 14rpx;
  min-width: 0;
}

.doc-label {
  flex: 0 0 auto;
  display: block;
  font-size: 21rpx;
  color: #94a3b8;
}

.doc-value {
  display: block;
  min-width: 0;
  max-width: 250rpx;
  font-size: 22rpx;
  color: #475569;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doc-value.source {
  flex: 1;
  max-width: none;
}

.doc-divider {
  color: #cbd5e1;
  font-size: 20rpx;
}

.card-footer {
  justify-content: space-between;
  align-items: flex-start;
  gap: 12rpx;
  margin-top: 22rpx;
}

.card-footer .tag-row {
  flex: 1;
  min-width: 0;
  padding-top: 4rpx;
}

.card-actions {
  flex: 0 0 auto;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 12rpx;
}

.mini-btn {
  height: 56rpx;
  padding: 0 22rpx;
  background: #eff6ff;
  color: #2f7df6;
  font-size: 23rpx;
}

.mini-btn.warning {
  background: #fffbeb;
  color: #d97706;
}

.mini-btn.success {
  background: #f0fdf4;
  color: #16a34a;
}

.mini-btn.quality {
  background: #ecfdf5;
  color: #047857;
}

.empty-card {
  margin: 80rpx 40rpx;
  padding: 64rpx 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-title {
  margin-top: 16rpx;
  font-size: 28rpx;
  font-weight: 700;
  color: #334155;
}

.empty-desc {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #94a3b8;
}

.sheet {
  padding: 24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
  background: #ffffff;
}

.sheet.large {
  height: 88vh;
  display: flex;
  flex-direction: column;
}

.filter-sheet {
  max-height: 78vh;
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 18rpx;
}

.sheet-main {
  min-width: 0;
  flex: 1;
}

.sheet-title {
  display: block;
  font-size: 32rpx;
  font-weight: 800;
  color: #0f172a;
}

.sheet-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: #64748b;
}

.sheet-close {
  width: 60rpx;
  height: 60rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f8fafc;
}

.sheet-body {
  flex: 1;
  min-height: 0;
}

.form-section {
  padding: 20rpx 0 8rpx;
  border-top: 1rpx solid #eef2f7;
}

.section-title {
  display: block;
  margin-bottom: 16rpx;
  font-size: 25rpx;
  font-weight: 800;
  color: #0f172a;
}

.field-block {
  margin-bottom: 18rpx;
}

.field-grid {
  display: flex;
  gap: 14rpx;
}

.field-block.half {
  flex: 1;
  min-width: 0;
}

.field-block.third {
  flex: 1;
  min-width: 0;
}

.field-grid.align-bottom {
  align-items: flex-end;
}

.field-block.source-line-field {
  flex: 1.45;
  min-width: 0;
}

.field-block.qty-field {
  flex: 0.78;
  min-width: 0;
}

.field-block.unit-field {
  flex: 0.56;
  min-width: 0;
}

.field-label {
  display: block;
  margin-bottom: 10rpx;
  font-size: 23rpx;
  font-weight: 600;
  color: #334155;
}

.field-label.required::after {
  content: '*';
  margin-left: 4rpx;
  color: #dc2626;
}

.field-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10rpx;
}

.field-label-row .field-label {
  margin-bottom: 0;
}

.field-count {
  font-size: 22rpx;
  color: #94a3b8;
}

.input,
.textarea,
.picker-field {
  width: 100%;
  box-sizing: border-box;
  border: 1rpx solid #dbe5f1;
  border-radius: 8rpx;
  background: #ffffff;
  color: #0f172a;
  font-size: 25rpx;
}

.input,
.picker-field {
  height: 72rpx;
  padding: 0 20rpx;
}

.picker-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.picker-field.compact {
  height: 66rpx;
  padding: 0 14rpx;
}

.picker-text,
.placeholder-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.placeholder,
.placeholder-text {
  color: #94a3b8;
}

.textarea {
  height: 160rpx;
  padding: 18rpx 20rpx;
  line-height: 1.45;
}

.attachment-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.attachment-card,
.attachment-add {
  position: relative;
  width: 132rpx;
  height: 132rpx;
  border-radius: 8rpx;
  overflow: hidden;
}

.attachment-thumb {
  width: 100%;
  height: 100%;
  display: block;
}

.attachment-file {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  padding: 18rpx 12rpx 10rpx;
  border: 1rpx solid #dbe5f1;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
}

.attachment-ext {
  max-width: 96rpx;
  height: 34rpx;
  padding: 0 10rpx;
  border-radius: 6rpx;
  background: #e8f1ff;
  color: #2f7df6;
  font-size: 20rpx;
  font-weight: 800;
  line-height: 34rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attachment-name {
  width: 100%;
  color: #475569;
  font-size: 20rpx;
  line-height: 1.25;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.attachment-remove {
  position: absolute;
  top: 6rpx;
  right: 6rpx;
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  background: rgba(15, 23, 42, 0.72);
  color: #ffffff;
  font-size: 28rpx;
  line-height: 36rpx;
  text-align: center;
}

.attachment-add {
  border: 1rpx dashed #b8c7da;
  background: #f8fafc;
  color: #64748b;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
}

.attachment-add-plus {
  font-size: 44rpx;
  line-height: 42rpx;
  color: #2f7df6;
}

.attachment-add-label {
  font-size: 22rpx;
}

.field-tip {
  display: block;
  margin-top: 10rpx;
  color: #94a3b8;
  font-size: 21rpx;
  line-height: 1.45;
}

.option-row {
  display: flex;
  gap: 12rpx;
}

.option-row.wrap {
  flex-wrap: wrap;
}

.option-btn {
  flex: 1;
  min-width: 150rpx;
  height: 66rpx;
  padding: 0 10rpx;
  background: #f8fafc;
  color: #475569;
  font-size: 24rpx;
  border: 1rpx solid #e2e8f0;
}

.option-btn.active {
  background: #e8f1ff;
  color: #2f7df6;
  border-color: #2f7df6;
  font-weight: 700;
}

.decision-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12rpx;
}

.filter-field-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14rpx;
}

.filter-field-grid .field-block {
  margin-bottom: 4rpx;
}

.sheet-footer {
  display: flex;
  gap: 14rpx;
  padding-top: 18rpx;
}

.footer-btn {
  flex: 1;
}

.ghost-btn {
  height: 72rpx;
  padding: 0 20rpx;
  background: #f1f5f9;
  color: #334155;
  font-size: 26rpx;
  font-weight: 600;
}

.selector-sheet {
  height: 72vh;
  display: flex;
  flex-direction: column;
}

.selector-search {
  margin-bottom: 14rpx;
}

.selector-list {
  flex: 1;
  min-height: 0;
}

.selector-item {
  min-height: 82rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  border-bottom: 1rpx solid #eef2f7;
}

.selector-label {
  flex: 1;
  min-width: 0;
  font-size: 26rpx;
  color: #334155;
  line-height: 1.4;
}

.selector-item.active .selector-label {
  color: #2f7df6;
  font-weight: 700;
}

.selector-empty {
  padding: 60rpx 0;
  text-align: center;
  color: #94a3b8;
  font-size: 25rpx;
}

:deep(.uni-select) {
  border-color: #dbe5f1;
  border-radius: 8rpx;
  height: 72rpx;
}

:deep(.uni-select__input-text),
:deep(.uni-select__selector-item) {
  font-size: 25rpx;
}

:deep(.uni-date-x) {
  height: 72rpx;
  border-color: #dbe5f1;
  border-radius: 8rpx;
}

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
