<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="pagingRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多项目"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">项目管理</text>
              <text class="page-subtitle">同步电脑端数据管理项目管理，维护项目编号、合同、类型、委外和项目进度状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar v-model="keyword" class="search-bar" radius="18" placeholder="搜索项目编号/名称/合同" cancel-button="none" bg-color="#ffffff" @confirm="handleSearch" @clear="handleSearch" />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>筛选</text>
            </button>
          </view>

          <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
            <view class="status-tabs-inner">
              <view v-for="item in quickStatusOptions" :key="item.value" :class="queryForm.status === item.value ? 'status-tab active' : 'status-tab'" @click="selectStatus(item.value)">
                <text>{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">项目列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <view class="head-actions">
              <button v-if="canImport || canExport" class="head-btn" @click="openImportPopup">导入/导出</button>
              <button v-if="canRemove && selectableRows.length" class="head-btn" @click="toggleSelectAll">{{ allSelected ? '取消' : '全选' }}</button>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder" size="34" color="#94a3b8" />
        <text class="empty-title">暂无项目</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="project-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="project-card" @click="openDetail(item)">
          <view class="project-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="project-icon"><text>项</text></view>
            <view class="project-main">
              <text class="project-title">{{ displayText(item.projectNo, '未维护编号') }}</text>
              <text class="project-subtitle">{{ displayText(item.projectName, '未命名项目') }}</text>
            </view>
            <view :class="statusClass(item.status)"><text>{{ statusText(item.status) }}</text></view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ typeText(item.projectType) }}</text>
              <text class="metric-label">项目类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ outsourcingText(item.isOutsourcing) }}</text>
              <text class="metric-label">是否委外</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ outsourceTypeText(item.outsourceType) }}</text>
              <text class="metric-label">委外类型</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">合同编号</text>
              <text class="info-value">{{ displayText(item.contractNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">计划开始</text>
              <text class="info-value">{{ dateText(item.startDate) || '-' }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">计划完成</text>
              <text class="info-value">{{ dateText(item.endDate) || '-' }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.remark, '点击查看项目详情') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canRemove" class="danger-soft-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd && !selectedIds.length" class="add-fab" @click="openForm()">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <view v-if="selectedIds.length" class="batch-bar">
      <text class="batch-text">已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button v-if="canExport" class="batch-btn primary" @click="exportProjects('selected')">导出</button>
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="importPopup" type="bottom" background-color="#ffffff" :is-mask-click="!importing && !exporting">
      <view class="popup-panel import-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">项目导入/导出</text>
            <text class="popup-subtitle">同步电脑端项目Excel导入和按页、选中、全部导出</text>
          </view>
          <button class="popup-close" :disabled="importing || exporting" @click="closeImportPopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="import-grid">
          <button v-if="canImport" class="import-card" :disabled="importing" @click="chooseExcelImport">
            <view class="import-icon green"><uni-icons type="upload" size="22" color="#16a34a" /></view>
            <text class="import-title">Excel导入</text>
            <text class="import-desc">选择xlsx/xls文件导入项目</text>
          </button>
          <button v-if="canExport" class="import-card" :disabled="exporting" @click="exportProjects('all')">
            <view class="import-icon blue"><uni-icons type="download" size="22" color="#2563eb" /></view>
            <text class="import-title">导出全部</text>
            <text class="import-desc">按当前筛选导出全部项目</text>
          </button>
          <button v-if="canExport" class="import-card" :disabled="exporting" @click="exportProjects('page')">
            <view class="import-icon violet"><uni-icons type="download" size="22" color="#7c3aed" /></view>
            <text class="import-title">导出当前页</text>
            <text class="import-desc">仅导出当前加载的项目</text>
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选项目</text>
            <text class="popup-subtitle">按项目编号、项目名称、合同编号、类型和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="field-block"><text class="label">项目编号</text><uni-easyinput v-model="queryForm.projectNo" placeholder="请输入项目编号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">项目名称</text><uni-easyinput v-model="queryForm.projectName" placeholder="请输入项目名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">合同编号</text><uni-easyinput v-model="queryForm.contractNo" placeholder="请输入合同编号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">项目类型</text><uni-data-checkbox v-model="queryForm.projectType" mode="button" :localdata="projectTypeFilterOptions" selected-color="#2f7df6" /></view>
        <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" /></view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.projectNo, '项目详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.projectName) }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>项目编号</text><text>{{ displayText(detail.projectNo) }}</text></view>
            <view class="detail-item"><text>项目名称</text><text>{{ displayText(detail.projectName) }}</text></view>
            <view class="detail-item"><text>合同编号</text><text>{{ displayText(detail.contractNo) }}</text></view>
            <view class="detail-item"><text>项目类型</text><text>{{ typeText(detail.projectType) }}</text></view>
            <view class="detail-item"><text>是否委外</text><text>{{ outsourcingText(detail.isOutsourcing) }}</text></view>
            <view class="detail-item"><text>委外类型</text><text>{{ outsourceTypeText(detail.outsourceType) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item"><text>计划开始</text><text>{{ dateText(detail.startDate) || '-' }}</text></view>
            <view class="detail-item"><text>计划完成</text><text>{{ dateText(detail.endDate) || '-' }}</text></view>
            <view class="detail-item"><text>实际开始</text><text>{{ dateText(detail.actualStartDate) || '-' }}</text></view>
            <view class="detail-item"><text>实际完成</text><text>{{ dateText(detail.actualEndDate) || '-' }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark, '暂无备注') }}</text></view>
          </view>

          <view class="detail-progress-card">
            <view class="detail-progress-main">
              <text class="detail-section-title">项目进度</text>
              <text class="detail-section-tip">当前节点 {{ currentNodeText }}</text>
            </view>
            <view class="progress-ring" :style="{ '--percent': projectProgressPercent }">
              <text class="progress-percent">{{ projectProgressPercent }}%</text>
              <text class="progress-label">总进度</text>
            </view>
          </view>

          <view class="detail-tabs">
            <button v-for="tab in detailTabs" :key="tab.key" :class="detailActiveTab === tab.key ? 'detail-tab active' : 'detail-tab'" @click="detailActiveTab = tab.key">
              <text>{{ tab.text }}</text>
              <text>{{ tab.count }}</text>
            </button>
          </view>

          <view v-if="detailLoading" class="detail-loading">正在同步详情数据...</view>

          <view v-else-if="detailActiveTab === 'nodes'" class="detail-section">
            <view v-if="!detailNodes.length" class="detail-empty">暂无项目节点</view>
            <view v-for="node in detailNodes" :key="node.id || node.nodeCode || node.nodeName" class="node-card">
              <view class="node-head">
                <view>
                  <text class="node-title">{{ displayText(node.nodeName) }}</text>
                  <text class="node-subtitle">{{ displayText(node.nodeType) }} · {{ nodeStatusText(node.status) }}</text>
                </view>
                <text class="node-progress">{{ node.progress }}%</text>
              </view>
              <view class="mini-progress"><view class="mini-progress-bar" :style="{ width: `${node.progress}%` }"></view></view>
              <view class="node-grid">
                <view><text>责任部门</text><text>{{ displayText(node.departmentName, '未分配') }}</text></view>
                <view><text>责任人</text><text>{{ displayText(node.assigneeName, '未分配') }}</text></view>
                <view><text>计划开始</text><text>{{ dateText(node.planStartDate) || '-' }}</text></view>
                <view><text>计划完成</text><text>{{ dateText(node.planEndDate) || '-' }}</text></view>
                <view><text>实际开始</text><text>{{ dateText(node.actualStartDate) || '-' }}</text></view>
                <view><text>实际完成</text><text>{{ dateText(node.actualEndDate) || '-' }}</text></view>
              </view>
              <view class="detail-card-actions">
                <button v-if="canEditNode" class="primary-soft-btn tiny-action" @click="handleEditNode(node)">修改</button>
                <button v-if="canRemoveNode" class="danger-soft-btn tiny-action" @click="confirmDeleteNode(node)">删除</button>
              </view>
            </view>
          </view>

          <view v-else-if="detailActiveTab === 'molds'" class="detail-section">
            <view v-if="!detailMolds.length" class="detail-empty">暂无关联模具</view>
            <view v-for="mold in detailMolds" :key="mold.id || mold.moldNo" class="mold-card">
              <view>
                <text class="node-title">{{ displayText(mold.moldNo) }}</text>
                <text class="node-subtitle">{{ displayText(mold.moldName) }}</text>
              </view>
              <view class="mold-grid">
                <view><text>模具类型</text><text>{{ displayText(mold.moldType) }}</text></view>
                <view><text>状态</text><text>{{ moldStatusText(mold.status) }}</text></view>
                <view><text>计划开始</text><text>{{ dateText(mold.plannedStartTime) || '-' }}</text></view>
                <view><text>计划完成</text><text>{{ dateText(mold.plannedEndTime) || '-' }}</text></view>
                <view><text>数量</text><text>{{ displayText(mold.quantity) }}</text></view>
                <view><text>完成数量</text><text>{{ displayText(mold.completedQuantity) }}</text></view>
              </view>
              <view class="detail-card-actions">
                <button class="ghost-btn tiny-action" @click="handleMoldDetail(mold)">详情</button>
                <button v-if="canEditMold" class="primary-soft-btn tiny-action" @click="handleEditMold(mold)">修改</button>
                <button v-if="canRemoveMold" class="danger-soft-btn tiny-action" @click="confirmDeleteMold(mold)">删除</button>
              </view>
            </view>
          </view>

          <view v-else class="detail-section">
            <view v-if="!detailAmounts.length" class="detail-empty">暂无金额汇总</view>
            <view v-else class="amount-summary-card">
              <view>
                <text class="summary-money">{{ moneyText(amountSummary.totalAmount) }}</text>
                <text class="summary-money-label">总金额</text>
              </view>
              <view>
                <text class="summary-money">{{ moneyText(amountSummary.pretaxAmount) }}</text>
                <text class="summary-money-label">未税金额</text>
              </view>
              <view>
                <text class="summary-money">{{ moneyText(amountSummary.taxAmount) }}</text>
                <text class="summary-money-label">税额</text>
              </view>
            </view>
            <view v-for="amount in detailAmounts" :key="amount.id || `${amount.moldNo}-${amount.amountType}`" class="amount-card">
              <view>
                <text class="node-title">{{ displayText(amount.moldNo, '项目金额') }}</text>
                <text class="node-subtitle">{{ amountTypeText(amount.amountType) }}</text>
              </view>
              <view class="amount-grid">
                <view><text>单价</text><text>{{ moneyText(amount.unitPrice) }}</text></view>
                <view><text>数量</text><text>{{ displayText(amount.quantity) }}</text></view>
                <view><text>总金额</text><text>{{ moneyText(amount.totalAmount) }}</text></view>
                <view><text>税率</text><text>{{ percentText(amount.taxRate) }}</text></view>
                <view><text>税额</text><text>{{ moneyText(amount.taxAmount) }}</text></view>
                <view><text>未税金额</text><text>{{ moneyText(amount.pretaxAmount) }}</text></view>
                <view><text>备注</text><text>{{ displayText(amount.remark) }}</text></view>
              </view>
              <view class="detail-card-actions">
                <button v-if="canEditAmount" class="primary-soft-btn tiny-action" @click="handleEditAmount(amount)">修改</button>
                <button v-if="canRemoveAmount" class="danger-soft-btn tiny-action" @click="confirmDeleteAmount(amount)">删除</button>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-soft-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="moldDetailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel mold-detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">模具详情 - {{ displayText(moldDetail.moldNo) }}</text>
            <text class="popup-subtitle">{{ displayText(moldDetail.moldName) }} · {{ moldStatusText(moldDetail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeMoldDetail"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view v-if="moldDetailLoading" class="detail-loading">正在同步模具详情...</view>

          <view v-else>
            <view class="mold-progress-card">
              <view>
                <text class="detail-section-title">模具进度</text>
                <text class="detail-section-tip">{{ moldStatusText(moldDetail.status) }} · {{ Number(moldDetail.isOutsourced) === 1 ? '外协' : '自制' }}</text>
              </view>
              <view class="mold-progress-ring" :style="{ '--percent': moldCompletionPercent }">
                <text>{{ moldCompletionPercent }}%</text>
                <text>完成进度</text>
              </view>
            </view>

            <view class="mold-sidebar-card">
              <view class="mold-sidebar-head">
                <view>
                  <text class="detail-section-title">模具侧栏</text>
                  <text class="detail-section-tip">查看模具检查、金额、风险和快捷动作</text>
                </view>
                <view class="mold-sidebar-links">
                  <button v-if="canEditMold" class="link-btn" @click="handleEditMold(moldDetail)">编辑</button>
                  <button class="link-btn" @click="goMoldPurchase(moldDetail)">采购跟踪</button>
                  <button class="link-btn" @click="goMoldInbound(moldDetail)">入库分配</button>
                </view>
              </view>
              <view class="mold-check-grid">
                <view class="mold-check-item">
                  <view class="mold-check-title">
                    <text>物料齐套</text>
                    <text :class="Number(moldDetail.materialComplete) === 1 ? 'check-status done' : 'check-status'">{{ Number(moldDetail.materialComplete) === 1 ? '已完成' : '未完成' }}</text>
                  </view>
                  <text class="mold-check-line">最近检查：{{ dateText(moldDetail.materialCompleteDate) || '-' }}</text>
                  <text class="mold-check-line">齐套率：{{ Number(moldDetail.materialComplete) === 1 ? '100%' : '0%' }}</text>
                </view>
                <view class="mold-check-item">
                  <view class="mold-check-title">
                    <text>零件齐套</text>
                    <text :class="Number(moldDetail.partComplete) === 1 ? 'check-status done' : 'check-status'">{{ Number(moldDetail.partComplete) === 1 ? '已完成' : '未完成' }}</text>
                  </view>
                  <text class="mold-check-line">最近检查：{{ dateText(moldDetail.partCompleteDate) || '-' }}</text>
                  <text class="mold-check-line">齐套率：{{ Number(moldDetail.partComplete) === 1 ? '100%' : '0%' }}</text>
                </view>
              </view>
            </view>

            <view class="detail-grid">
              <view class="detail-item"><text>关联项目</text><text>{{ displayText(moldDetail.projectNo) }}</text></view>
              <view class="detail-item"><text>项目编号</text><text>{{ displayText(moldDetail.projectNo) }}</text></view>
              <view class="detail-item"><text>模具编号</text><text>{{ displayText(moldDetail.moldNo) }}</text></view>
              <view class="detail-item"><text>模具名称</text><text>{{ displayText(moldDetail.moldName) }}</text></view>
              <view class="detail-item"><text>模具类型</text><text>{{ displayText(moldDetail.moldType) }}</text></view>
              <view class="detail-item"><text>型腔数</text><text>{{ displayText(moldDetail.cavityNum) }}</text></view>
              <view class="detail-item"><text>材质</text><text>{{ displayText(moldDetail.material) }}</text></view>
              <view class="detail-item"><text>重量(KG)</text><text>{{ displayText(moldDetail.weight) }}</text></view>
              <view class="detail-item"><text>外形尺寸</text><text>{{ displayText(moldDetail.dimension) }}</text></view>
              <view class="detail-item"><text>数量</text><text>{{ displayText(moldDetail.quantity) }}</text></view>
              <view class="detail-item"><text>图号</text><text>{{ displayText(moldDetail.drawingNo) }}</text></view>
              <view class="detail-item"><text>图纸版本</text><text>{{ displayText(moldDetail.drawingVersion) }}</text></view>
              <view class="detail-item"><text>优先级</text><text>{{ displayText(moldDetail.priority) }}</text></view>
              <view class="detail-item"><text>状态</text><text>{{ moldStatusText(moldDetail.status) }}</text></view>
              <view class="detail-item"><text>计划开始</text><text>{{ dateText(moldDetail.plannedStartTime) || '-' }}</text></view>
              <view class="detail-item"><text>计划完成</text><text>{{ dateText(moldDetail.plannedEndTime) || '-' }}</text></view>
              <view class="detail-item"><text>实际开始</text><text>{{ dateText(moldDetail.actualStartTime) || '-' }}</text></view>
              <view class="detail-item"><text>实际完成</text><text>{{ dateText(moldDetail.actualEndTime) || '-' }}</text></view>
              <view class="detail-item"><text>装配状态</text><text>{{ assemblyStatusText(moldDetail.assemblyStatus) }}</text></view>
              <view class="detail-item"><text>生产方式</text><text>{{ Number(moldDetail.isOutsourced) === 1 ? '外协' : '自制' }}</text></view>
              <view class="detail-item wide"><text>描述</text><text>{{ displayText(moldDetail.description, '暂无描述') }}</text></view>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeMoldDetail">关闭</button>
          <button v-if="canEditMold" class="primary-soft-btn action-btn" @click="handleEditMold(moldDetail)">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!saving">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ form.id ? '编辑项目' : '新增项目' }}</text>
            <text class="popup-subtitle">维护项目基础信息、委外类型和计划日期</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block"><text class="label required">项目编号</text><uni-easyinput v-model="form.projectNo" placeholder="请输入项目编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">项目名称</text><uni-easyinput v-model="form.projectName" placeholder="请输入项目名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">合同编号</text><uni-easyinput v-model="form.contractNo" placeholder="请输入合同编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">项目类型</text><uni-data-checkbox v-model="form.projectType" mode="button" :localdata="projectTypeOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label required">是否委外</text><uni-data-checkbox v-model="form.isOutsourcing" mode="button" :localdata="outsourcingOptions" selected-color="#2f7df6" /></view>
          <view v-if="Number(form.isOutsourcing) === 1" class="field-block"><text class="label required">委外类型</text><uni-data-checkbox v-model="form.outsourceType" mode="button" :localdata="outsourceTypeOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label required">状态</text><uni-data-checkbox v-model="form.status" mode="button" :localdata="projectStatusOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">计划开始</text><uni-datetime-picker v-model="form.startDate" type="date" /></view>
          <view class="field-block"><text class="label">计划完成</text><uni-datetime-picker v-model="form.endDate" type="date" /></view>
          <view class="field-block"><text class="label">实际开始</text><uni-datetime-picker v-model="form.actualStartDate" type="date" /></view>
          <view class="field-block"><text class="label">实际完成</text><uni-datetime-picker v-model="form.actualEndDate" type="date" /></view>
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
import { computed, reactive, ref, watch } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { projectApi } from '../../../api/system/project'
import { moldApi } from '../../../api/system/mold'
import { authGuard, hasAnyPermission } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const ACCESS_PERMISSIONS = ['system:project:list', 'system:project:query']
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const moldDetailPopup = ref(null)
const formPopup = ref(null)
const importPopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const selectedIds = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const saving = ref(false)
const importing = ref(false)
const exporting = ref(false)
const detail = ref({})
const detailLoading = ref(false)
const detailActiveTab = ref('nodes')
const detailNodes = ref([])
const detailMolds = ref([])
const detailAmounts = ref([])
const detailProgress = ref({})
const moldDetail = ref({})
const moldDetailLoading = ref(false)
const queryForm = reactive({ projectNo: '', projectName: '', contractNo: '', projectType: '', status: '' })
const form = reactive(createForm())
const toast = useToast()

const canAdd = computed(() => hasAnyPermission(['system:project:add']))
const canEdit = computed(() => hasAnyPermission(['system:project:edit']))
const canRemove = computed(() => hasAnyPermission(['system:project:remove']))
const canImport = computed(() => hasAnyPermission(['system:project:add', 'system:project:import']))
const canExport = computed(() => hasAnyPermission(['system:project:list', 'system:project:export']))
const canEditNode = computed(() => hasAnyPermission(['system:projectNode:edit']))
const canRemoveNode = computed(() => hasAnyPermission(['system:projectNode:remove']))
const canEditMold = computed(() => hasAnyPermission(['system:mold:edit']))
const canRemoveMold = computed(() => hasAnyPermission(['system:mold:remove']))
const canEditAmount = computed(() => hasAnyPermission(['system:mold:edit']))
const canRemoveAmount = computed(() => hasAnyPermission(['system:mold:edit']))
const showEmpty = computed(() => loaded.value && rows.value.length === 0)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个项目`)
const selectableRows = computed(() => rows.value.filter((item) => item.id != null && item.id !== ''))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(String(item.id))))
const detailTabs = computed(() => [
  { key: 'nodes', text: '项目节点', count: detailNodes.value.length },
  { key: 'molds', text: '关联模具', count: detailMolds.value.length },
  { key: 'amounts', text: '金额汇总', count: detailAmounts.value.length }
])
const projectProgressPercent = computed(() => clampPercent(detailProgress.value?.progress ?? detail.value?.progress))
const currentNodeText = computed(() => {
  const nodes = detailNodes.value
  const active = nodes.find((item) => Number(item.status) === 1)
    || nodes.find((item) => Number(item.status) === 3)
    || nodes.find((item) => Number(item.status) === 0)
    || [...nodes].reverse().find((item) => Number(item.status) === 2)
    || nodes[0]
  if (!active) return '-'
  return `${displayText(active.nodeName)}（${nodeStatusText(active.status)}）`
})
const amountSummary = computed(() => detailAmounts.value.reduce((summary, item) => {
  summary.totalAmount += moneyNumber(item.totalAmount)
  summary.taxAmount += moneyNumber(item.taxAmount)
  summary.pretaxAmount += moneyNumber(item.pretaxAmount)
  return summary
}, { totalAmount: 0, taxAmount: 0, pretaxAmount: 0 }))
const moldCompletionPercent = computed(() => {
  const total = toNumber(moldDetail.value.quantity, 0)
  const completed = toNumber(moldDetail.value.completedQuantity, 0)
  if (total > 0) return clampPercent((completed / total) * 100)
  if (['completed', 'done', 'finished'].includes(String(moldDetail.value.status || '').toLowerCase())) return 100
  if (['designing', 'processing', 'in_progress', 'active'].includes(String(moldDetail.value.status || '').toLowerCase())) return 20
  return 0
})

const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', borderRadius: '18rpx', color: '#0f172a' }
const projectTypeOptions = [
  { text: '新模开发', value: 1 },
  { text: '备模制作', value: 2 },
  { text: '模具改模', value: 3 },
  { text: '其他', value: 4 }
]
const projectTypeFilterOptions = [{ text: '全部', value: '' }, ...projectTypeOptions]
const projectStatusOptions = [
  { text: '未开始', value: 1 },
  { text: '进行中', value: 2 },
  { text: '已暂停', value: 3 },
  { text: '已取消', value: 4 },
  { text: '已完成', value: 5 }
]
const statusOptions = [{ text: '全部', value: '' }, ...projectStatusOptions]
const quickStatusOptions = statusOptions
const outsourcingOptions = [{ text: '否', value: 0 }, { text: '是', value: 1 }]
const outsourceTypeOptions = [{ text: '普通委外', value: 'normal' }, { text: '外部整套承接', value: 'package' }]

watch(() => form.isOutsourcing, (value) => {
  if (Number(value) !== 1) form.outsourceType = ''
})

function createForm() {
  return { id: undefined, projectNo: '', projectName: '', projectType: 1, contractNo: '', isOutsourcing: 0, outsourceType: '', status: 1, startDate: '', endDate: '', actualStartDate: '', actualEndDate: '', remark: '' }
}

function normalizeRows(res) {
  const source = res?.rows ?? res?.data?.rows ?? res?.data?.list ?? res?.data ?? []
  if (Array.isArray(source)) return source
  if (Array.isArray(source?.records)) return source.records
  if (Array.isArray(source?.list)) return source.list
  return []
}

function resolveTotal(res, list) {
  return Number(res?.total ?? res?.data?.total ?? res?.data?.count ?? list.length) || 0
}

function buildParams(pageNo, pageSize) {
  const word = keyword.value.trim()
  return { pageNum: pageNo, pageSize, projectNo: queryForm.projectNo || word, projectName: queryForm.projectName, contractNo: queryForm.contractNo, projectType: queryForm.projectType, status: queryForm.status }
}

async function queryRows(pageNo, pageSize) {
  try {
    if (pageNo === 1) clearSelection()
    const res = await projectApi.list(buildParams(pageNo, pageSize))
    const list = normalizeRows(res).map(normalizeProject)
    total.value = resolveTotal(res, list)
    rows.value = pageNo === 1 ? list : rows.value.concat(list)
    loaded.value = true
    const noMore = total.value ? pageNo * pageSize >= total.value : list.length < pageSize
    paging.value?.completeByNoMore(list, noMore)
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载项目列表失败')
  }
}

function normalizeProject(row = {}) {
  return {
    ...row,
    id: row.id ?? row.projectId ?? row.project_id,
    projectNo: row.projectNo ?? row.project_no,
    projectName: row.projectName ?? row.project_name,
    projectType: toNumber(row.projectType ?? row.project_type, 1),
    contractNo: row.contractNo ?? row.contract_no,
    isOutsourcing: toNumber(row.isOutsourcing ?? row.is_outsourcing, 0),
    outsourceType: row.outsourceType ?? row.outsource_type ?? '',
    status: toNumber(row.status, 1),
    startDate: dateText(row.startDate ?? row.start_date),
    endDate: dateText(row.endDate ?? row.end_date),
    actualStartDate: dateText(row.actualStartDate ?? row.actual_start_date ?? row.productionEndDate ?? row.production_end_date),
    actualEndDate: dateText(row.actualEndDate ?? row.actual_end_date),
    remark: row.remark
  }
}

function reload() { paging.value?.reload() }
function handleSearch() { reload() }
function selectStatus(value) { queryForm.status = value; reload() }
function openFilter() { filterPopup.value?.open() }
function closeFilter() { filterPopup.value?.close() }
function openImportPopup() { importPopup.value?.open() }
function closeImportPopup(force = false) { if (!force && (importing.value || exporting.value)) return; importPopup.value?.close() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event.show) }
function confirmFilter() { keyword.value = queryForm.projectNo || queryForm.projectName || queryForm.contractNo; closeFilter(); reload() }
function resetFilter() { Object.assign(queryForm, { projectNo: '', projectName: '', contractNo: '', projectType: '', status: '' }); keyword.value = ''; closeFilter(); reload() }

async function openDetail(row) {
  detail.value = normalizeProject(row)
  detailNodes.value = []
  detailMolds.value = []
  detailAmounts.value = []
  detailProgress.value = {}
  detailActiveTab.value = 'nodes'
  detailPopup.value?.open()
  detailLoading.value = true
  try {
    const projectId = row.id
    const [projectRes, nodesRes, progressRes, moldsRes, amountRes] = await Promise.all([
      safeDetailRequest(() => projectApi.detail(projectId)),
      safeDetailRequest(() => projectApi.nodes(projectId)),
      safeDetailRequest(() => projectApi.progress(projectId)),
      safeDetailRequest(() => projectApi.molds({ projectId, pageNum: 1, pageSize: 200 })),
      safeDetailRequest(() => projectApi.amountList(projectId))
    ])
    detail.value = normalizeProject(projectRes?.data || projectRes || row)
    detailNodes.value = normalizeRows(nodesRes).map(normalizeProjectNode)
    const progressData = progressRes?.data || progressRes || {}
    detailProgress.value = progressData
    if (!detailNodes.value.length && Array.isArray(progressData?.nodes)) detailNodes.value = progressData.nodes.map(normalizeProjectNode)
    detailMolds.value = normalizeRows(moldsRes).map(normalizeMold)
    detailAmounts.value = normalizeRows(amountRes).map(normalizeAmount)
  } catch (error) {
    toast.showErrorToast(error.message || '加载项目详情失败')
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() { detailPopup.value?.close() }
function resetFormData() { Object.assign(form, createForm()) }
async function openForm(row) {
  resetFormData()
  if (row?.id) {
    try {
      const res = await projectApi.detail(row.id)
      Object.assign(form, normalizeProject(res?.data || res || row))
    } catch (error) {
      Object.assign(form, normalizeProject(row))
    }
  }
  formPopup.value?.open()
}
function closeForm() { if (!saving.value) formPopup.value?.close() }
function editFromDetail() { closeDetail(); openForm(detail.value) }

function reloadCurrentDetail() {
  if (!detail.value?.id) return
  openDetail(detail.value)
}

function handleEditNode(node) {
  toast.showToast(`请在电脑端或项目节点管理中修改：${displayText(node.nodeName)}`)
}

function confirmDeleteNode(node) {
  if (!node?.id) return toast.showToast('缺少节点ID')
  uni.showModal({
    title: '删除项目节点',
    content: `确认删除节点 ${node.nodeName || ''} 吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await projectApi.removeNode(node.id)
        toast.showSuccessToast('节点已删除')
        reloadCurrentDetail()
      } catch (error) {
        toast.showErrorToast(error.message || '删除节点失败')
      }
    }
  })
}

async function handleMoldDetail(mold) {
  moldDetail.value = normalizeMoldDetail(mold)
  moldDetailPopup.value?.open()
  moldDetailLoading.value = true
  try {
    const res = await moldApi.detail(mold.id)
    moldDetail.value = normalizeMoldDetail(res?.data || res || mold)
  } catch (error) {
    toast.showErrorToast(error.message || '加载模具详情失败')
  } finally {
    moldDetailLoading.value = false
  }
}

function closeMoldDetail() { moldDetailPopup.value?.close() }

async function handleMoldDetailLegacy(mold) {
  try {
    const res = await moldApi.detail(mold.id)
    const row = normalizeMold(res?.data || res || mold)
    uni.showModal({
      title: row.moldNo || '模具详情',
      content: `名称：${displayText(row.moldName)}\n类型：${displayText(row.moldType)}\n状态：${moldStatusText(row.status)}\n计划开始：${dateText(row.plannedStartTime) || '-'}\n计划完成：${dateText(row.plannedEndTime) || '-'}`,
      showCancel: false
    })
  } catch (error) {
    toast.showErrorToast(error.message || '加载模具详情失败')
  }
}

function handleEditMold(mold) {
  const query = mold?.moldNo ? `?moldNo=${encodeURIComponent(mold.moldNo)}` : ''
  uni.navigateTo({ url: `/pages/system/mold/index${query}` })
}

function goMoldPurchase(mold) {
  const query = mold?.moldNo ? `?moldNo=${encodeURIComponent(mold.moldNo)}` : ''
  uni.navigateTo({ url: `/pages/purchase/request/index${query}` })
}

function goMoldInbound(mold) {
  const query = mold?.moldNo ? `?moldNo=${encodeURIComponent(mold.moldNo)}` : ''
  uni.navigateTo({ url: `/pages/warehouse/material/index${query}` })
}

function confirmDeleteMold(mold) {
  if (!mold?.id) return toast.showToast('缺少模具ID')
  uni.showModal({
    title: '删除关联模具',
    content: `确认删除模具 ${mold.moldNo || mold.moldName || ''} 吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await moldApi.remove(mold.id)
        toast.showSuccessToast('模具已删除')
        reloadCurrentDetail()
      } catch (error) {
        toast.showErrorToast(error.message || '删除模具失败')
      }
    }
  })
}

function handleEditAmount(amount) {
  toast.showToast(`请在电脑端修改金额：${displayText(amount.moldNo, '项目金额')}`)
}

function confirmDeleteAmount(amount) {
  if (!amount?.id) return toast.showToast('缺少金额ID')
  uni.showModal({
    title: '删除金额',
    content: `确认删除 ${amount.moldNo || '项目金额'} 的金额记录吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await projectApi.removeAmount(amount.id)
        toast.showSuccessToast('金额已删除')
        reloadCurrentDetail()
      } catch (error) {
        toast.showErrorToast(error.message || '删除金额失败')
      }
    }
  })
}

function validateForm() {
  if (!form.projectNo) return '请输入项目编号'
  if (!form.projectName) return '请输入项目名称'
  if (!form.contractNo) return '请输入合同编号'
  if (!form.projectType) return '请选择项目类型'
  if (!form.status) return '请选择状态'
  if (Number(form.isOutsourcing) === 1 && !form.outsourceType) return '请选择委外类型'
  return ''
}

async function submitForm() {
  const message = validateForm()
  if (message) return toast.showToast(message)
  saving.value = true
  try {
    const payload = { ...form, projectType: Number(form.projectType), isOutsourcing: Number(form.isOutsourcing), status: Number(form.status) }
    if (Number(payload.isOutsourcing) !== 1) payload.outsourceType = undefined
    if (form.id) {
      await projectApi.update(payload)
      toast.showSuccessToast('项目已更新')
    } else {
      await projectApi.create(payload)
      toast.showSuccessToast('项目已新增')
    }
    closeForm()
    reload()
  } catch (error) {
    toast.showErrorToast(error.message || '保存项目失败')
  } finally {
    saving.value = false
  }
}

function confirmDelete(row) {
  uni.showModal({
    title: '删除项目',
    content: `确认删除项目 ${row.projectNo || row.projectName || ''} 吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await projectApi.remove(row.id)
        toast.showSuccessToast('删除成功')
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '删除项目失败')
      }
    }
  })
}

function isSelected(item) { return selectedIds.value.includes(String(item.id)) }
function toggleSelection(item) {
  const id = item?.id
  if (id == null || id === '') return
  const value = String(id)
  selectedIds.value = isSelected(item) ? selectedIds.value.filter((itemId) => itemId !== value) : selectedIds.value.concat(value)
}
function toggleSelectAll() { selectedIds.value = allSelected.value ? [] : selectableRows.value.map((item) => String(item.id)) }
function clearSelection() { selectedIds.value = [] }
function confirmBatchDelete() {
  if (!selectedIds.value.length) return toast.showToast('请选择要删除的项目')
  uni.showModal({
    title: '批量删除项目',
    content: `确认删除已选 ${selectedIds.value.length} 个项目吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await projectApi.remove(selectedIds.value.join(','))
        toast.showSuccessToast('批量删除成功')
        clearSelection()
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '批量删除项目失败')
      }
    }
  })
}

function buildExportParams(scope) {
  const params = { ...buildParams(1, scope === 'page' ? Math.max(rows.value.length, 20) : undefined), exportScope: scope === 'selected' ? 'selected' : scope }
  if (scope === 'selected') params.ids = selectedIds.value.join(',')
  if (scope === 'all') { delete params.pageNum; delete params.pageSize }
  return params
}

async function exportProjects(scope = 'all') {
  if (scope === 'selected' && !selectedIds.value.length) return toast.showToast('请选择要导出的项目')
  exporting.value = true
  uni.showLoading({ title: '正在导出', mask: true })
  try {
    const res = await projectApi.downloadExport(buildExportParams(scope))
    uni.hideLoading()
    openExportedFile(res.tempFilePath)
    toast.showSuccessToast('项目导出成功')
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error.message || '项目导出失败')
  } finally {
    exporting.value = false
  }
}

function openExportedFile(filePath) {
  if (!filePath) return
  uni.openDocument({ filePath, showMenu: true, fail: () => uni.saveFile({ tempFilePath: filePath, success: () => toast.showSuccessToast('文件已保存'), fail: () => {} }) })
}

function chooseFileCompat(extensions = []) {
  return new Promise((resolve, reject) => {
    const options = { count: 1, extension: extensions, success: (res) => resolve(res.tempFiles?.[0] || { path: res.tempFilePaths?.[0], name: '' }), fail: (error) => reject(new Error(error?.errMsg || '未选择文件')) }
    if (typeof uni.chooseFile === 'function') { uni.chooseFile(options); return }
    if (typeof uni.chooseMessageFile === 'function') { uni.chooseMessageFile({ ...options, type: 'file' }); return }
    reject(new Error('当前端暂不支持文件选择'))
  })
}

function filePathOf(file) { return file?.path || file?.tempFilePath || file?.url || '' }
async function chooseExcelImport() {
  if (importing.value) return
  importing.value = true
  uni.showLoading({ title: '正在导入', mask: true })
  try {
    const file = await chooseFileCompat(['.xlsx', '.xls'])
    await projectApi.importExcel(filePathOf(file))
    uni.hideLoading()
    closeImportPopup(true)
    toast.showSuccessToast('Excel导入成功')
    reload()
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error.message || 'Excel导入失败')
  } finally {
    importing.value = false
  }
}

async function safeDetailRequest(loader) {
  try {
    return await loader()
  } catch (error) {
    console.warn('[project-detail] partial load failed', error?.message || error)
    return null
  }
}

function normalizeProjectNode(row = {}) {
  return {
    ...row,
    id: row.id,
    projectId: row.projectId ?? row.project_id,
    nodeCode: row.nodeCode ?? row.node_code,
    nodeName: row.nodeName ?? row.node_name,
    nodeType: row.nodeType ?? row.node_type,
    departmentName: row.departmentName ?? row.department_name ?? row.deptName ?? row.dept_name,
    assigneeName: row.assigneeName ?? row.assignee_name ?? row.userName ?? row.user_name ?? row.nickName ?? row.nick_name,
    planStartDate: dateText(row.planStartDate ?? row.plan_start_date),
    planEndDate: dateText(row.planEndDate ?? row.plan_end_date),
    actualStartDate: dateText(row.actualStartDate ?? row.actual_start_date),
    actualEndDate: dateText(row.actualEndDate ?? row.actual_end_date),
    status: toNumber(row.status, 0),
    progress: clampPercent(row.progress)
  }
}

function normalizeMold(row = {}) {
  return {
    ...row,
    id: row.id ?? row.moldId ?? row.mold_id,
    moldNo: row.moldNo ?? row.mold_no,
    moldName: row.moldName ?? row.mold_name,
    moldType: row.moldType ?? row.mold_type,
    quantity: row.quantity,
    completedQuantity: row.completedQuantity ?? row.completed_quantity,
    plannedStartTime: dateText(row.plannedStartTime ?? row.planned_start_time),
    plannedEndTime: dateText(row.plannedEndTime ?? row.planned_end_time),
    status: row.status,
    projectId: row.projectId ?? row.project_id
  }
}

function normalizeMoldDetail(row = {}) {
  return {
    ...row,
    id: row.id ?? row.moldId ?? row.mold_id,
    projectId: row.projectId ?? row.project_id,
    projectNo: row.projectNo ?? row.project_no,
    projectName: row.projectName ?? row.project_name,
    moldNo: row.moldNo ?? row.mold_no,
    moldName: row.moldName ?? row.mold_name,
    moldType: row.moldType ?? row.mold_type,
    cavityNum: row.cavityNum ?? row.cavity_num,
    material: row.material,
    weight: row.weight,
    dimension: row.dimension,
    drawingNo: row.drawingNo ?? row.drawing_no,
    drawingVersion: row.drawingVersion ?? row.drawing_version,
    quantity: row.quantity,
    completedQuantity: row.completedQuantity ?? row.completed_quantity,
    materialComplete: row.materialComplete ?? row.material_complete,
    partComplete: row.partComplete ?? row.part_complete,
    materialCompleteDate: dateText(row.materialCompleteDate ?? row.material_complete_date),
    partCompleteDate: dateText(row.partCompleteDate ?? row.part_complete_date),
    status: row.status,
    plannedStartTime: dateText(row.plannedStartTime ?? row.planned_start_time),
    plannedEndTime: dateText(row.plannedEndTime ?? row.planned_end_time),
    actualStartTime: dateText(row.actualStartTime ?? row.actual_start_time),
    actualEndTime: dateText(row.actualEndTime ?? row.actual_end_time),
    priority: row.priority,
    assemblyStatus: row.assemblyStatus ?? row.assembly_status,
    isOutsourced: row.isOutsourced ?? row.is_outsourced,
    description: row.description
  }
}

function normalizeAmount(row = {}) {
  return {
    ...row,
    id: row.id,
    moldNo: row.moldNo ?? row.mold_no,
    amountType: row.amountType ?? row.amount_type,
    unitPrice: row.unitPrice ?? row.unit_price,
    quantity: row.quantity,
    totalAmount: row.totalAmount ?? row.total_amount,
    taxRate: row.taxRate ?? row.tax_rate,
    taxAmount: row.taxAmount ?? row.tax_amount,
    pretaxAmount: row.pretaxAmount ?? row.pretax_amount,
    remark: row.remark
  }
}

function clampPercent(value) {
  const parsed = toNumber(value, 0)
  if (parsed < 0) return 0
  if (parsed > 100) return 100
  return Math.round(parsed)
}

function nodeStatusText(value) {
  const status = Number(value)
  if (status === 1) return '进行中'
  if (status === 2) return '已完成'
  if (status === 3) return '暂停'
  if (status === 4) return '取消'
  return '未开始'
}

function moldStatusText(value) {
  const text = String(value ?? '').trim()
  const map = { pending: '未开始', processing: '进行中', in_progress: '进行中', completed: '已完成', paused: '暂停', cancelled: '取消' }
  return map[text] || displayText(text)
}

function assemblyStatusText(value) {
  const status = Number(value)
  if (status === 1) return '待装配'
  if (status === 2) return '装配中'
  if (status === 3) return '已装配'
  return '待装配'
}

function amountTypeText(value) {
  const text = String(value ?? '').trim()
  const map = { contract: '合同金额', mold: '模具金额', material: '材料金额', process: '加工金额', outsource: '委外金额', other: '其他金额' }
  return map[text] || displayText(text, '金额')
}

function moneyText(value) {
  if (value == null || value === '') return '-'
  const parsed = moneyNumber(value)
  if (!Number.isFinite(parsed)) return String(value)
  return `¥${parsed.toFixed(2)}`
}

function moneyNumber(value) {
  if (value == null || value === '') return 0
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function percentText(value) {
  if (value == null || value === '') return '-'
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return String(value)
  return `${parsed}%`
}

function typeText(value) { return projectTypeOptions.find((item) => Number(item.value) === Number(value))?.text || '-' }
function statusText(value) { return projectStatusOptions.find((item) => Number(item.value) === Number(value))?.text || '-' }
function outsourceTypeText(value) { return outsourceTypeOptions.find((item) => item.value === value)?.text || '-' }
function outsourcingText(value) { return Number(value) === 1 ? '是' : '否' }
function statusClass(value) {
  const status = Number(value)
  if (status === 5) return 'status-pill success'
  if (status === 2) return 'status-pill primary'
  if (status === 3) return 'status-pill warning'
  if (status === 4) return 'status-pill danger'
  return 'status-pill muted'
}
function toNumber(value, fallback) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : fallback }
function dateText(value) { return value ? String(value).replace('T', ' ').slice(0, 10) : '' }
function displayText(value, fallback = '-') { const text = value == null ? '' : String(value).trim(); return text || fallback }
function rowKey(item, index) { return item.id || item.projectNo || index }

onLoad(async () => {
  initialized.value = await authGuard(ACCESS_PERMISSIONS)
  if (initialized.value) reload()
})
onShow(() => {
  if (!initialized.value || !loaded.value) return
  reload()
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 0; box-sizing:border-box; }
.summary-card { min-height:170rpx; padding:28rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 12rpx 28rpx rgba(15,23,42,.05); display:flex; align-items:center; box-sizing:border-box; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:40rpx; font-weight:900; line-height:1.2; }
.page-subtitle { display:block; margin-top:12rpx; color:#64748b; font-size:25rpx; line-height:1.55; }
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#2563eb; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#2563eb; font-size:24rpx; font-weight:800; }
.query-toolbar { margin-top:22rpx; display:flex; align-items:center; }
.search-bar { flex:1; min-width:0; }
.filter-btn { height:82rpx; margin:0 0 0 12rpx; padding:0 22rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.filter-btn text { margin-left:8rpx; font-size:26rpx; font-weight:900; }
.filter-btn.active { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.status-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.status-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.status-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.status-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.status-tab text { font-size:25rpx; font-weight:900; line-height:1; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.head-actions { margin-left:16rpx; display:flex; align-items:center; flex-shrink:0; }
.head-btn { height:58rpx; margin:0 0 0 10rpx; padding:0 18rpx; border-radius:18rpx; border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; font-size:24rpx; font-weight:900; line-height:58rpx; }
.project-list { padding:18rpx 24rpx 0; }
.project-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.project-head { display:flex; align-items:center; }
.select-dot { width:42rpx; height:42rpx; margin:0 14rpx 0 0; padding:0; border-radius:50%; border:2rpx solid #cbd5e1; background:#fff; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.select-dot.active { border-color:#2563eb; background:#2563eb; }
.project-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.project-icon text { color:#2563eb; font-size:25rpx; font-weight:900; }
.project-main { flex:1; min-width:0; }
.project-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.project-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { min-width:86rpx; height:48rpx; margin-left:12rpx; padding:0 14rpx; border-radius:24rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; border:2rpx solid #e2e8f0; background:#f8fafc; color:#64748b; }
.status-pill.primary { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.status-pill.success { border-color:#bbf7d0; background:#f0fdf4; color:#16a34a; }
.status-pill.warning { border-color:#fed7aa; background:#fff7ed; color:#ea580c; }
.status-pill.danger { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.status-pill text { font-size:22rpx; font-weight:900; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.metric-item { min-height:104rpx; margin-right:10rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item:last-child { margin-right:0; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.info-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.info-item { min-height:86rpx; margin-right:10rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.info-item:last-child { margin-right:0; }
.info-label { display:block; color:#64748b; font-size:21rpx; }
.info-value { display:block; margin-top:8rpx; color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { margin-top:18rpx; display:flex; align-items:center; justify-content:space-between; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-left:12rpx; display:flex; align-items:center; }
.mini-btn { min-width:82rpx; height:54rpx; margin:0 0 0 8rpx; padding:0 16rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.primary-soft-btn { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.danger-soft-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.primary-btn { border:0; background:#2563eb; color:#fff; }
.state-card { margin:20rpx 24rpx; padding:40rpx 24rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.page-bottom-space { height:140rpx; }
.add-fab { position:fixed; right:28rpx; bottom:48rpx; z-index:20; min-width:132rpx; height:76rpx; margin:0; padding:0 24rpx; border:0; border-radius:38rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 32rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; }
.add-fab text { margin-left:8rpx; color:#fff; font-size:26rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); display:flex; align-items:center; box-sizing:border-box; }
.batch-text { flex:1; min-width:0; color:#fff; font-size:25rpx; font-weight:900; }
.batch-btn { min-width:104rpx; height:58rpx; margin:0 0 0 12rpx; padding:0 16rpx; border:0; border-radius:14rpx; color:#fff; font-size:23rpx; font-weight:900; line-height:58rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.batch-btn.ghost { background:rgba(255,255,255,.14); color:#fff; }
.batch-btn.primary { background:#2563eb; color:#fff; }
.batch-btn.danger { background:#ef4444; color:#fff; }
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.import-panel { padding-bottom:36rpx; }
.import-grid { margin-top:24rpx; display:grid; grid-template-columns:repeat(2, 1fr); }
.import-card { min-height:166rpx; margin:0 12rpx 12rpx 0; padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; background:#f8fafc; text-align:left; box-sizing:border-box; overflow:hidden; }
.import-card:nth-child(2n) { margin-right:0; }
.import-icon { width:56rpx; height:56rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; }
.import-icon.green { background:#f0fdf4; }
.import-icon.blue { background:#eff6ff; }
.import-icon.violet { background:#f5f3ff; }
.import-title { display:block; margin-top:14rpx; color:#0f172a; font-size:27rpx; font-weight:900; line-height:1.2; }
.import-desc { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:12rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#ef4444; }
.filter-actions,.form-actions { margin-top:26rpx; display:flex; align-items:center; }
.action-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; }
.action-btn:first-child { margin-left:0; }
.detail-panel,.form-panel { height:86vh; display:flex; flex-direction:column; }
.detail-scroll,.form-scroll { flex:1; min-height:0; margin-top:18rpx; }
.detail-grid { display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-item { min-height:84rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.detail-item.wide { grid-column:1 / span 2; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:800; line-height:1.4; word-break:break-all; }
.detail-progress-card { margin-top:14rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.detail-progress-main { flex:1; min-width:0; }
.detail-section-title { display:block; color:#0f172a; font-size:28rpx; font-weight:900; }
.detail-section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; }
.progress-ring { width:128rpx; height:128rpx; margin-left:18rpx; border-radius:50%; background:conic-gradient(#2563eb 0deg, #2563eb calc(var(--percent, 0) * 3.6deg), #eef2f7 0deg); border:10rpx solid #eef2f7; display:flex; flex-direction:column; align-items:center; justify-content:center; box-sizing:border-box; }
.progress-percent { color:#0f172a; font-size:28rpx; font-weight:900; line-height:1; }
.progress-label { margin-top:6rpx; color:#64748b; font-size:19rpx; }
.detail-tabs { margin-top:16rpx; padding:6rpx; border-radius:18rpx; background:#eef2f7; display:flex; align-items:center; }
.detail-tab { flex:1; height:62rpx; margin:0; padding:0 10rpx; border:0; border-radius:16rpx; background:transparent; color:#64748b; display:flex; align-items:center; justify-content:center; }
.detail-tab.active { background:#fff; color:#2563eb; box-shadow:0 8rpx 18rpx rgba(15,23,42,.08); }
.detail-tab text:first-child { font-size:24rpx; font-weight:900; }
.detail-tab text:last-child { min-width:34rpx; height:34rpx; margin-left:8rpx; border-radius:17rpx; background:#e2e8f0; color:#64748b; font-size:20rpx; font-weight:900; line-height:34rpx; text-align:center; }
.detail-tab.active text:last-child { background:#eff6ff; color:#2563eb; }
.detail-loading,.detail-empty { margin-top:16rpx; padding:36rpx 20rpx; border-radius:16rpx; background:#f8fafc; border:2rpx dashed #dbe5f1; color:#64748b; font-size:25rpx; text-align:center; }
.detail-section { margin-top:16rpx; }
.node-card,.mold-card,.amount-card { margin-bottom:14rpx; padding:18rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.node-head { display:flex; align-items:flex-start; justify-content:space-between; }
.node-title { display:block; color:#0f172a; font-size:27rpx; font-weight:900; line-height:1.3; }
.node-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.node-progress { margin-left:12rpx; color:#2563eb; font-size:28rpx; font-weight:900; }
.mini-progress { height:12rpx; margin-top:16rpx; border-radius:999rpx; background:#eef2f7; overflow:hidden; }
.mini-progress-bar { height:100%; border-radius:999rpx; background:#2563eb; }
.node-grid,.mold-grid,.amount-grid { margin-top:14rpx; display:grid; grid-template-columns:repeat(2, 1fr); }
.node-grid view,.mold-grid view,.amount-grid view { min-height:72rpx; margin:0 8rpx 8rpx 0; padding:12rpx; border-radius:12rpx; background:#f8fafc; box-sizing:border-box; overflow:hidden; }
.node-grid text:first-child,.mold-grid text:first-child,.amount-grid text:first-child { display:block; color:#64748b; font-size:20rpx; }
.node-grid text:last-child,.mold-grid text:last-child,.amount-grid text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:23rpx; font-weight:800; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-card-actions { margin-top:14rpx; display:flex; justify-content:flex-end; align-items:center; }
.tiny-action { min-width:96rpx; height:54rpx; margin-left:10rpx; padding:0 18rpx; border-radius:16rpx; font-size:23rpx; font-weight:900; }
.amount-summary-card { margin-bottom:14rpx; padding:18rpx; border-radius:16rpx; background:#eff6ff; border:2rpx solid #bfdbfe; display:grid; grid-template-columns:repeat(3, 1fr); box-sizing:border-box; }
.amount-summary-card view { min-width:0; text-align:center; }
.summary-money { display:block; color:#2563eb; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.summary-money-label { display:block; margin-top:8rpx; color:#64748b; font-size:20rpx; font-weight:800; }
.mold-detail-panel { height:88vh; display:flex; flex-direction:column; }
.mold-progress-card,.mold-sidebar-card { margin:16rpx 0; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.mold-progress-card { display:flex; align-items:center; justify-content:space-between; }
.mold-progress-ring { width:138rpx; height:138rpx; margin-left:18rpx; border-radius:50%; background:conic-gradient(#2f7df6 0deg, #2f7df6 calc(var(--percent, 0) * 3.6deg), #eef2f7 0deg); display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.mold-progress-ring text:first-child { color:#0f172a; font-size:34rpx; font-weight:900; line-height:1; }
.mold-progress-ring text:last-child { margin-top:8rpx; color:#64748b; font-size:20rpx; font-weight:800; }
.mold-sidebar-head { display:flex; align-items:flex-start; justify-content:space-between; }
.mold-sidebar-links { display:flex; flex-wrap:wrap; justify-content:flex-end; margin-left:12rpx; }
.link-btn { min-width:80rpx; height:44rpx; margin:0 0 8rpx 8rpx; padding:0 12rpx; border-radius:14rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; }
.mold-check-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(2, 1fr); gap:12rpx; }
.mold-check-item { min-height:148rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.mold-check-title { display:flex; align-items:center; justify-content:space-between; }
.mold-check-title text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.check-status { padding:6rpx 12rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; font-size:20rpx; font-weight:900; }
.check-status.done { background:#dcfce7; color:#16a34a; }
.mold-check-line { display:block; margin-top:12rpx; color:#64748b; font-size:22rpx; line-height:1.4; }
</style>
