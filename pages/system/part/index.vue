<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="pagingRows"
      class="page-paging"
      height="100vh"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多零件"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">零件管理</text>
              <text class="page-subtitle">同步电脑端数据管理零件档案，维护模具、零件编号、材质、尺寸、硬度和加工状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>件</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar v-model="keyword" class="search-bar" radius="18" placeholder="搜索模具/零件编号/名称" cancel-button="none" bg-color="#ffffff" @confirm="handleSearch" @clear="handleSearch" />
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

          <scroll-view scroll-x class="action-toolbar" :show-scrollbar="false">
            <view class="action-toolbar-inner">
              <button v-if="canAdd" class="toolbar-btn primary" @click="openForm()">
                <uni-icons type="plusempty" size="15" color="#2563eb" />
                <text>新增</text>
              </button>
              <button v-if="canEdit" :class="selectedIds.length === 1 ? 'toolbar-btn success' : 'toolbar-btn disabled'" @click="editSelected">
                <uni-icons type="compose" size="15" :color="selectedIds.length === 1 ? '#16a34a' : '#94a3b8'" />
                <text>修改</text>
              </button>
              <button v-if="canImport" class="toolbar-btn warning" @click="openImportOnly">
                <uni-icons type="upload" size="15" color="#ea580c" />
                <text>JSON导入</text>
              </button>
              <button v-if="canRemove" :class="selectedIds.length ? 'toolbar-btn danger' : 'toolbar-btn disabled'" @click="confirmBatchDelete">
                <uni-icons type="trash" size="15" :color="selectedIds.length ? '#dc2626' : '#94a3b8'" />
                <text>删除</text>
              </button>
              <button v-if="canRepair" class="toolbar-btn warning" @click="launchRepairFromSelected">
                <uni-icons type="paperplane" size="15" color="#ea580c" />
                <text>发起整修</text>
              </button>
              <button v-if="canDesignChange" class="toolbar-btn warning" @click="launchDesignChangeFromSelected">
                <uni-icons type="paperplane" size="15" color="#ea580c" />
                <text>发起设变</text>
              </button>
              <button v-if="canEdit" :class="selectedIds.length ? 'toolbar-btn success' : 'toolbar-btn disabled'" @click="confirmBatchOutsource">
                <uni-icons type="paperplane" size="15" :color="selectedIds.length ? '#16a34a' : '#94a3b8'" />
                <text>发送委外</text>
              </button>
              <button v-if="canExport" class="toolbar-btn info" @click="openExportOnly">
                <uni-icons type="download" size="15" color="#64748b" />
                <text>按模具导出</text>
              </button>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">零件列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <view class="head-actions">
              <button v-if="canImport || canExport" class="head-btn" @click="openImportPopup">导入/导出</button>
              <button v-if="canSelect && selectableRows.length" class="head-btn" @click="toggleSelectAll">{{ allSelected ? '取消' : '全选' }}</button>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder" size="34" color="#94a3b8" />
        <text class="empty-title">暂无零件</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="part-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="part-card" @click="openDetail(item)">
          <view class="part-head">
            <button v-if="canSelect" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="part-icon"><text>零</text></view>
            <view class="part-main">
              <text class="part-title">{{ displayText(item.partNo, '未维护编号') }}</text>
              <text class="part-subtitle">{{ displayText(item.partName, '未命名零件') }} · {{ displayText(item.moldNo, '未关联模具') }}</text>
            </view>
            <view :class="statusClass(item.status)"><text>{{ statusText(item.status) }}</text></view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ displayText(item.material) }}</text>
              <text class="metric-label">材质</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.quantity) }}</text>
              <text class="metric-label">数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.weight) }}</text>
              <text class="metric-label">重量</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">长宽高</text>
              <text class="info-value">{{ dimensionText(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">硬度</text>
              <text class="info-value">{{ displayText(item.hardness) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">图纸版本</text>
              <text class="info-value">{{ displayText(item.drawingVersion) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.processName || item.drawingNo || item.surfaceTreatment, '点击查看零件详情') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canEdit" class="success-soft-btn mini-btn" @click.stop="confirmOutsource(item)">委外</button>
              <button v-if="canRemove" class="danger-soft-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <view v-if="selectedIds.length" class="batch-bar">
      <text class="batch-text">已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button v-if="canEdit && selectedIds.length === 1" class="batch-btn success" @click="editSelected">修改</button>
      <button v-if="canRepair && selectedIds.length === 1" class="batch-btn warning" @click="launchRepairFromSelected">整修</button>
      <button v-if="canDesignChange && selectedIds.length === 1" class="batch-btn warning" @click="launchDesignChangeFromSelected">设变</button>
      <button v-if="canEdit" class="batch-btn primary" @click="confirmBatchOutsource">发送委外</button>
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="importPopup" type="bottom" background-color="#ffffff" :is-mask-click="!importing && !exporting">
      <view class="popup-panel import-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">零件导入/导出</text>
            <text class="popup-subtitle">同步电脑端 JSON 导入和按模具导出零件数据</text>
          </view>
          <button class="popup-close" :disabled="importing || exporting" @click="closeImportPopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block" v-if="canExport">
          <text class="label">导出模具</text>
          <uni-data-select v-model="exportMoldId" :localdata="moldOptions" placeholder="请选择模具" />
        </view>
        <view class="import-grid">
          <button v-if="canImport" class="import-card" :disabled="importing" @click="chooseJsonImport">
            <view class="import-icon green"><uni-icons type="upload" size="22" color="#16a34a" /></view>
            <text class="import-title">JSON导入</text>
            <text class="import-desc">选择零件JSON文件导入</text>
          </button>
          <button v-if="canExport" class="import-card" :disabled="exporting" @click="exportByMold">
            <view class="import-icon blue"><uni-icons type="download" size="22" color="#2563eb" /></view>
            <text class="import-title">按模具导出</text>
            <text class="import-desc">导出所选模具下的零件</text>
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选零件</text>
            <text class="popup-subtitle">按模具编号、零件编号、零件名称和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="field-block"><text class="label">模具编号</text><uni-easyinput v-model="queryForm.moldNo" placeholder="请输入模具编号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">零件编号</text><uni-easyinput v-model="queryForm.partNo" placeholder="请输入零件编号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">零件名称</text><uni-easyinput v-model="queryForm.partName" placeholder="请输入零件名称" :input-border="false" :styles="inputStyles" /></view>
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
            <text class="popup-title">{{ displayText(detail.partNo, '零件详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.partName) }} · {{ statusText(detail.status) }}</text>
          </view>
          <view class="popup-head-actions">
            <button class="head-action-btn" :disabled="detailLoading" @click="recheckFromDetail">重校验</button>
            <button v-if="canEdit" class="head-action-btn primary" @click="editFromDetail">编辑</button>
          </view>
          <button class="popup-close" @click="closeDetail"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view v-if="detailLoading" class="detail-loading">详情同步中...</view>
          <view class="detail-progress-card">
            <view class="detail-section-head">
              <view>
                <text class="detail-section-title">零件进度</text>
                <text class="detail-section-tip">同步电脑端完成进度状态</text>
              </view>
            </view>
            <view class="progress-dashboard-wrap">
              <view class="progress-dashboard" :style="{ background: progressDashboardStyle }">
                <view class="progress-dashboard-inner">
                  <text>{{ completionProgress }}%</text>
                  <text>完成进度</text>
                </view>
              </view>
              <view class="progress-status-row">
                <view :class="statusClass(detail.status)"><text>{{ statusText(detail.status) }}</text></view>
              </view>
            </view>
            <view class="progress-main compact">
              <view class="progress-number compact">
                <text>{{ completionProgress }}%</text>
                <text>完成进度</text>
              </view>
              <view class="progress-track"><view class="progress-fill" :style="{ width: completionProgress + '%' }"></view></view>
            </view>
            <view class="progress-stat-grid">
              <view class="progress-stat"><text>计划数</text><text>{{ displayText(detail.quantity, '0') }}</text></view>
              <view class="progress-stat"><text>完成数</text><text>{{ displayText(detail.completedQuantity, '0') }}</text></view>
            </view>
          </view>

          <view class="detail-grid">
            <view class="detail-item"><text>模具编号</text><text>{{ displayText(detail.moldNo) }}</text></view>
            <view class="detail-item"><text>零件编号</text><text>{{ displayText(detail.partNo) }}</text></view>
            <view class="detail-item"><text>零件名称</text><text>{{ displayText(detail.partName) }}</text></view>
            <view class="detail-item"><text>工艺路线</text><text>{{ displayText(displayProcessName) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item"><text>材质</text><text>{{ displayText(detail.material) }}</text></view>
            <view class="detail-item"><text>重量</text><text>{{ displayText(detail.weight) }}</text></view>
            <view class="detail-item"><text>数量</text><text>{{ displayText(detail.quantity) }}</text></view>
            <view class="detail-item"><text>完成数量</text><text>{{ displayText(detail.completedQuantity) }}</text></view>
            <view class="detail-item"><text>长度(mm)</text><text>{{ displayText(detail.length) }}</text></view>
            <view class="detail-item"><text>宽度(mm)</text><text>{{ displayText(detail.width) }}</text></view>
            <view class="detail-item"><text>高度(mm)</text><text>{{ displayText(detail.height) }}</text></view>
            <view class="detail-item"><text>硬度</text><text>{{ displayText(detail.hardness) }}</text></view>
            <view class="detail-item"><text>表面处理</text><text>{{ displayText(detail.surfaceTreatment) }}</text></view>
            <view class="detail-item"><text>图号</text><text>{{ displayText(detail.drawingNo) }}</text></view>
            <view class="detail-item"><text>图纸版本</text><text>{{ displayText(detail.drawingVersion) }}</text></view>
            <view class="detail-item wide"><text>长宽高</text><text>{{ dimensionText(detail) }}</text></view>
            <view class="detail-item wide"><text>尺寸规格</text><text>{{ displayText(detail.dimension) }}</text></view>
          </view>

          <view class="detail-tabs">
            <button v-for="tab in detailTabs" :key="tab.value" :class="activeDetailTab === tab.value ? 'detail-tab active' : 'detail-tab'" @click="activeDetailTab = tab.value">
              <text>{{ tab.text }}</text>
            </button>
          </view>

          <view v-if="activeDetailTab === 'operation'" class="detail-section">
            <view class="detail-section-head">
              <view>
                <text class="detail-section-title">关联工序</text>
                <text class="detail-section-tip">当前工艺：{{ displayText(displayProcessName, '未绑定工艺路线') }}</text>
              </view>
              <view class="mini-tag green"><text>已关联 {{ operationRows.length }} 道</text></view>
            </view>
            <view v-if="!operationRows.length" class="detail-empty">当前工艺路线暂无关联工序</view>
            <view v-else class="operation-list">
              <view v-for="row in operationRows" :key="row.id || row.operationId || row.sequence" class="operation-card">
                <view class="operation-head">
                  <view>
                    <text class="operation-title">{{ displayText(row.operationName) }}</text>
                    <text class="operation-subtitle">{{ displayText(row.operationNo) }} · 顺序 {{ displayText(row.sequence) }}</text>
                  </view>
                  <view :class="operationStatusClass(row)"><text>{{ operationStatusText(row) }}</text></view>
                </view>
                <view class="operation-metrics">
                  <view><text>{{ formatHours(row.hours) }}</text><text>工时</text></view>
                  <view><text>{{ formatHours(row.reserveHours) }}</text><text>预留</text></view>
                  <view><text>{{ operationFaceSummary(row) }}</text><text>面明细</text></view>
                </view>
                <view class="operation-meta">
                  <text>需求校验：{{ programValidationText(row) }}</text>
                  <text>工作中心/工位：{{ displayText(row.workstation) }}</text>
                  <text>是否委外：{{ Number(row.isOutsourceable) === 1 ? '是' : '否' }}</text>
                  <text>说明：{{ displayText(row.description) }}</text>
                </view>
                <view v-if="faceRows(row).length" class="face-list">
                  <view v-for="face in faceRows(row)" :key="face.id || face.faceCode || face.sequence" class="face-row">
                    <text>{{ displayText(face.faceName || face.faceCode) }}</text>
                    <text>{{ formatHours(face.planHours) }} / {{ formatHours(face.reserveHours) }}h</text>
                    <text>{{ faceRequirementText(face, row) }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>

          <view v-if="activeDetailTab === 'demand'" class="detail-section">
            <view class="detail-section-head">
              <view>
                <text class="detail-section-title">物料需求</text>
                <text class="detail-section-tip">同步BOM与钢料需求</text>
              </view>
              <view class="mini-tag blue"><text>{{ materialDemandRows.length }} 项</text></view>
            </view>
            <view v-if="!materialDemandRows.length" class="detail-empty">当前零件暂无物料需求数据</view>
            <view v-else class="demand-list">
              <view v-for="row in materialDemandRows" :key="row.rowKey" class="demand-card">
                <view class="demand-head">
                  <view>
                    <text class="demand-title">{{ displayText(row.materialDisplay) }}</text>
                    <text class="demand-subtitle">{{ displayText(row.demandTypeLabel) }} · {{ displayText(row.materialCategoryLabel) }}</text>
                  </view>
                  <view class="mini-tag yellow"><text>{{ displayText(row.purchaseStatus) }}</text></view>
                </view>
                <view class="demand-grid">
                  <view><text>{{ displayText(row.quantityText) }}</text><text>数量</text></view>
                  <view><text>{{ displayText(row.unit) }}</text><text>单位</text></view>
                  <view><text>{{ displayText(row.stockQuantity) }}</text><text>库存</text></view>
                  <view><text>{{ displayText(row.shortageQuantity) }}</text><text>缺口</text></view>
                </view>
                <text class="demand-line">规格/尺寸：{{ displayText(row.sourceType === 'steel_requirement' ? row.dimensionText : row.specificationText) }}</text>
                <text class="demand-line">关联零件：{{ displayText(row.partNo) }} / {{ displayText(row.partName) }}</text>
              </view>
            </view>
          </view>

          <view v-if="activeDetailTab === 'nc'" class="detail-section">
            <view class="detail-section-head">
              <view>
                <text class="detail-section-title">NC附件</text>
                <text class="detail-section-tip">同步电脑端NC程序附件</text>
              </view>
              <button class="section-action-btn" :disabled="ncLoading" @click="loadNcAttachments(true)">刷新</button>
            </view>
            <view v-if="ncLoading" class="detail-empty">NC附件加载中...</view>
            <view v-else-if="!ncRows.length" class="detail-empty">当前零件暂无NC程序附件</view>
            <view v-else class="nc-list">
              <view v-for="row in ncRows" :key="row.fileName || row.sourceFileName" class="nc-card">
                <view>
                  <text class="nc-title">{{ displayText(row.fileName) }}</text>
                  <text class="nc-subtitle">覆盖面 {{ formatFaceCodes(row.faceCodes) }} · 程序数 {{ displayText(row.programCount, '0') }} · {{ formatFileSize(row.size) }}</text>
                </view>
                <button class="small-primary-btn" @click="downloadNc(row)">下载</button>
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

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!saving">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ form.id ? '编辑零件' : '新增零件' }}</text>
            <text class="popup-subtitle">维护零件基础信息、关联模具和加工状态</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block"><text class="label required">关联模具</text><uni-data-select v-model="form.moldId" :localdata="moldOptions" placeholder="请选择模具" @change="handleMoldChange" /></view>
          <view class="field-block"><text class="label">模具编号</text><uni-easyinput v-model="form.moldNo" disabled placeholder="选择模具后自动带出" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">零件编号</text><uni-easyinput v-model="form.partNo" placeholder="请输入零件编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">零件名称</text><uni-easyinput v-model="form.partName" placeholder="请输入零件名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="form.status" mode="button" :localdata="partStatusOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">工艺路线</text><uni-easyinput v-model="form.processName" placeholder="请输入工艺路线" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">材质</text><uni-easyinput v-model="form.material" placeholder="请输入材质" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">重量(KG)</text><uni-easyinput v-model="form.weight" type="digit" placeholder="请输入重量" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">尺寸规格</text><uni-easyinput v-model="form.dimension" placeholder="请输入尺寸规格" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">数量</text><uni-easyinput v-model="form.quantity" type="number" placeholder="请输入数量" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">图号</text><uni-easyinput v-model="form.drawingNo" placeholder="请输入图号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">图纸版本</text><uni-easyinput v-model="form.drawingVersion" placeholder="请输入图纸版本" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">硬度要求</text><uni-easyinput v-model="form.hardness" placeholder="请输入硬度要求" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">表面处理</text><uni-easyinput v-model="form.surfaceTreatment" placeholder="请输入表面处理" :input-border="false" :styles="inputStyles" /></view>
          <view class="size-grid">
            <view class="field-block"><text class="label">长(mm)</text><uni-easyinput v-model="form.length" type="digit" placeholder="长" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">宽(mm)</text><uni-easyinput v-model="form.width" type="digit" placeholder="宽" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">高(mm)</text><uni-easyinput v-model="form.height" type="digit" placeholder="高" :input-border="false" :styles="inputStyles" /></view>
          </view>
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
import { partApi } from '../api/system/part'
import { moldApi } from '../api/system/mold'
import { bomApi } from '../api/system/bom'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const ACCESS_PERMISSIONS = ['system:part:list', 'system:part:query']
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const importPopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const selectedIds = ref([])
const detail = ref({})
const detailLoading = ref(false)
const activeDetailTab = ref('operation')
const operationRows = ref([])
const bomRows = ref([])
const requirementRows = ref([])
const ncRows = ref([])
const ncLoading = ref(false)
const form = reactive(newForm())
const queryForm = reactive(newQuery())
const initialized = ref(false)
const loaded = ref(false)
const filterVisible = ref(false)
const saving = ref(false)
const importing = ref(false)
const exporting = ref(false)
const exportMoldId = ref('')
const moldRows = ref([])

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#e2e8f0',
  borderRadius: '14rpx',
  color: '#0f172a'
}

const partStatusOptions = [
  { text: '待加工', value: 'pending' },
  { text: '加工中', value: 'machining' },
  { text: '委外中', value: 'outsourcing' },
  { text: '缺NC程序', value: 'missing_program' },
  { text: '已完成', value: 'completed' }
]
const quickStatusOptions = [{ text: '全部', value: '' }, ...partStatusOptions]
const statusOptions = quickStatusOptions
const detailTabs = [
  { text: '关联工序', value: 'operation' },
  { text: '物料需求', value: 'demand' },
  { text: 'NC附件', value: 'nc' }
]

const canAdd = computed(() => hasAnyPermission(['system:part:add']))
const canEdit = computed(() => hasAnyPermission(['system:part:edit']))
const canRemove = computed(() => hasAnyPermission(['system:part:remove']))
const canImport = computed(() => hasAnyPermission(['system:part:add']))
const canExport = computed(() => hasAnyPermission(['system:part:list', 'system:part:query']))
const canRepair = computed(() => hasAnyPermission(['system:repair:add']))
const canDesignChange = computed(() => hasAnyPermission(['system:designChange:add', 'designChange:apply:add']))
const canSelect = computed(() => canEdit.value || canRemove.value || canRepair.value || canDesignChange.value)
const selectableRows = computed(() => rows.value.filter((item) => item.id != null && item.id !== ''))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(String(item.id))))
const showEmpty = computed(() => loaded.value && !rows.value.length)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 件零件`)
const moldOptions = computed(() => moldRows.value.map((item) => ({ value: item.id, text: moldOptionLabel(item) })))
const completionProgress = computed(() => {
  const quantity = Number(detail.value?.quantity ?? 0)
  const completed = Number(detail.value?.completedQuantity ?? detail.value?.completed_quantity ?? 0)
  if (quantity > 0) return Math.max(0, Math.min(100, Math.round((completed / quantity) * 100)))
  return 0
})
const progressDashboardStyle = computed(() => {
  const percent = completionProgress.value
  return `conic-gradient(#2563eb 0 ${percent}%, #eef2f7 ${percent}% 100%)`
})
const displayProcessName = computed(() => normalizeDisplayProcessName(detail.value?.processRoute || detail.value?.processName || detail.value?.process_name))
const materialDemandRows = computed(() => mergeMaterialDemandRows({
  bomRows: bomRows.value,
  requirementRows: requirementRows.value,
  options: {
    partId: detail.value?.id,
    partNo: detail.value?.partNo,
    partName: detail.value?.partName,
    moldId: detail.value?.moldId,
    moldNo: detail.value?.moldNo
  }
}))

function newQuery() {
  return { moldNo: '', partNo: '', partName: '', status: '' }
}

function newForm() {
  return {
    id: '',
    moldId: '',
    moldNo: '',
    partNo: '',
    partName: '',
    processId: '',
    processName: '',
    category: '',
    material: '',
    weight: '',
    dimension: '',
    drawingNo: '',
    drawingVersion: '',
    hardness: '',
    surfaceTreatment: '',
    length: '',
    width: '',
    height: '',
    quantity: 1,
    status: 'pending'
  }
}

function resetForm(source = {}) {
  const next = { ...newForm(), ...normalizePart(source) }
  Object.keys(next).forEach((key) => { form[key] = next[key] })
}

function normalizeRows(res = {}) {
  const list = Array.isArray(res.rows) ? res.rows : Array.isArray(res.data?.rows) ? res.data.rows : Array.isArray(res.data) ? res.data : []
  return list.map((item) => normalizePart(item))
}

function normalizePart(src = {}) {
  return {
    id: src.id ?? src.partId ?? src.part_id ?? '',
    moldId: src.moldId ?? src.mold_id ?? '',
    moldNo: src.moldNo ?? src.mold_no ?? '',
    partNo: src.partNo ?? src.part_no ?? '',
    partName: src.partName ?? src.part_name ?? '',
    processId: src.processId ?? src.process_id ?? '',
    processName: src.processName ?? src.process_name ?? '',
    processRoute: src.processRoute ?? src.process_route ?? '',
    category: src.category ?? '',
    material: src.material ?? '',
    weight: src.weight ?? '',
    dimension: src.dimension ?? '',
    drawingNo: src.drawingNo ?? src.drawing_no ?? '',
    drawingVersion: src.drawingVersion ?? src.drawing_version ?? '',
    hardness: src.hardness ?? '',
    surfaceTreatment: src.surfaceTreatment ?? src.surface_treatment ?? '',
    length: src.length ?? '',
    width: src.width ?? '',
    height: src.height ?? '',
    quantity: src.quantity ?? 1,
    completedQuantity: src.completedQuantity ?? src.completed_quantity ?? 0,
    status: normalizeStatus(src.status)
  }
}

function normalizeMold(src = {}) {
  return {
    id: src.id ?? src.moldId ?? src.mold_id ?? '',
    projectNo: src.projectNo ?? src.project_no ?? '',
    moldNo: src.moldNo ?? src.mold_no ?? '',
    moldName: src.moldName ?? src.mold_name ?? ''
  }
}

function buildParams(pageNum, pageSize) {
  const keywordText = String(keyword.value || '').trim()
  return {
    pageNum,
    pageSize,
    moldNo: queryForm.moldNo,
    partNo: queryForm.partNo || keywordText,
    partName: queryForm.partName,
    status: queryForm.status || ''
  }
}

async function queryRows(pageNum, pageSize) {
  try {
    const res = await partApi.list(buildParams(pageNum, pageSize))
    const list = normalizeRows(res)
    total.value = Number(res.total ?? res.data?.total ?? list.length)
    rows.value = pageNum === 1 ? list : rows.value.concat(list)
    loaded.value = true
    paging.value?.complete(list)
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载零件失败')
  }
}

function reload() {
  loaded.value = false
  selectedIds.value = []
  paging.value?.reload()
}

function handleSearch() { reload() }
function selectStatus(value) { queryForm.status = value; reload() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open() }
function closeFilter() { filterPopup.value?.close() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event.show) }
function resetFilter() {
  Object.assign(queryForm, newQuery())
  keyword.value = ''
  closeFilter()
  reload()
}
function confirmFilter() { closeFilter(); reload() }

async function openDetail(row) {
  activeDetailTab.value = 'operation'
  detail.value = normalizePart(row)
  resetDetailExtras()
  detailPopup.value?.open()
  detailLoading.value = true
  try {
    const res = await partApi.detail(row.id)
    detail.value = normalizePart(res.data || res)
    await loadDetailExtras(detail.value.id)
  } catch (error) {
    toast.showErrorToast(error.message || '加载零件详情失败')
  } finally {
    detailLoading.value = false
  }
}
function closeDetail() { detailPopup.value?.close() }
function editFromDetail() { closeDetail(); openForm(detail.value) }

function resetDetailExtras() {
  operationRows.value = []
  bomRows.value = []
  requirementRows.value = []
  ncRows.value = []
}

async function loadDetailExtras(partId) {
  if (!partId) return
  await Promise.allSettled([
    loadOperations(partId),
    loadMaterialDemand(partId),
    loadNcAttachments(false)
  ])
}

async function loadOperations(partId = detail.value?.id) {
  if (!partId || !detail.value?.processId) {
    operationRows.value = []
    return
  }
  try {
    const res = await partApi.operations(partId)
    operationRows.value = normalizeOperationRows(res)
    detail.value.processRoute = operationRows.value.map((item) => item.operationName).filter(Boolean).join(' -> ')
  } catch (error) {
    operationRows.value = []
  }
}

async function loadMaterialDemand(partId = detail.value?.id) {
  if (!partId) return
  const [bomRes, requirementRes] = await Promise.allSettled([
    bomApi.list({ pageNum: 1, pageSize: 1000, partId }),
    partApi.materialRequirements(partId)
  ])
  bomRows.value = bomRes.status === 'fulfilled' ? normalizePlainRows(bomRes.value) : []
  requirementRows.value = requirementRes.status === 'fulfilled' ? normalizePlainData(requirementRes.value) : []
}

async function loadNcAttachments(showToast = false) {
  const partId = detail.value?.id
  if (!partId) return
  ncLoading.value = true
  try {
    const res = await partApi.ncProgramAttachments(partId)
    ncRows.value = normalizePlainData(res)
    if (showToast) toast.showSuccessToast('NC附件已刷新')
  } catch (error) {
    ncRows.value = []
    if (showToast) toast.showErrorToast(error.message || '加载NC附件失败')
  } finally {
    ncLoading.value = false
  }
}

async function recheckFromDetail() {
  if (!detail.value?.id || detailLoading.value) return
  detailLoading.value = true
  try {
    await partApi.recheck(detail.value.id)
    toast.showSuccessToast('重校验完成')
    const res = await partApi.detail(detail.value.id)
    detail.value = normalizePart(res.data || res)
    await loadDetailExtras(detail.value.id)
  } catch (error) {
    toast.showErrorToast(error.message || '重校验失败')
  } finally {
    detailLoading.value = false
  }
}

async function downloadNc(row = {}) {
  const fileName = row.sourceFileName || row.fileName
  if (!detail.value?.id || !fileName) return toast.showToast('附件信息不完整')
  try {
    const res = await partApi.downloadNcProgramAttachment(detail.value.id, fileName)
    if (res.tempFilePath) {
      uni.openDocument({ filePath: res.tempFilePath, showMenu: true, fail: () => toast.showToast('附件已下载，当前端暂不支持预览') })
    }
  } catch (error) {
    toast.showErrorToast(error.message || '下载NC附件失败')
  }
}

async function openForm(row) {
  await loadMolds()
  if (row?.id) {
    try {
      const res = await partApi.detail(row.id)
      resetForm(res.data || res)
    } catch (error) {
      resetForm(row)
    }
  } else {
    resetForm()
  }
  formPopup.value?.open()
}
function closeForm() { if (!saving.value) formPopup.value?.close() }

function validateForm() {
  if (!form.moldId) return '请选择关联模具'
  if (!String(form.partNo || '').trim()) return '请输入零件编号'
  if (!String(form.partName || '').trim()) return '请输入零件名称'
  return ''
}

function payloadOfForm() {
  return {
    ...form,
    quantity: numericValue(form.quantity, 1),
    weight: numericValue(form.weight, undefined),
    length: numericValue(form.length, undefined),
    width: numericValue(form.width, undefined),
    height: numericValue(form.height, undefined)
  }
}

async function submitForm() {
  const message = validateForm()
  if (message) return toast.showToast(message)
  saving.value = true
  try {
    const payload = payloadOfForm()
    if (payload.id) await partApi.update(payload)
    else await partApi.create(payload)
    toast.showSuccessToast('保存成功')
    closeForm()
    reload()
  } catch (error) {
    toast.showErrorToast(error.message || '保存零件失败')
  } finally {
    saving.value = false
  }
}

function confirmDelete(row) {
  uni.showModal({
    title: '删除零件',
    content: `确认删除 ${displayText(row.partNo, '该零件')} 吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await partApi.remove(row.id)
        toast.showSuccessToast('删除成功')
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '删除零件失败')
      }
    }
  })
}

function isSelected(item) { return selectedIds.value.includes(String(item.id)) }
function selectedParts() {
  return selectedIds.value.map((id) => rows.value.find((item) => String(item.id) === String(id))).filter(Boolean)
}
function selectedPart() {
  return selectedParts()[0] || null
}
function toggleSelection(item) {
  const id = item?.id
  if (id == null || id === '') return
  const value = String(id)
  selectedIds.value = isSelected(item) ? selectedIds.value.filter((itemId) => itemId !== value) : selectedIds.value.concat(value)
}
function toggleSelectAll() { selectedIds.value = allSelected.value ? [] : selectableRows.value.map((item) => String(item.id)) }
function clearSelection() { selectedIds.value = [] }
function editSelected() {
  if (selectedIds.value.length !== 1) return toast.showToast('请选择一条需要修改的零件')
  openForm(selectedPart())
}
function confirmBatchDelete() {
  if (!selectedIds.value.length) return toast.showToast('请选择要删除的零件')
  uni.showModal({
    title: '批量删除零件',
    content: `确认删除已选 ${selectedIds.value.length} 件零件吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await partApi.remove(selectedIds.value.join(','))
        toast.showSuccessToast('批量删除成功')
        clearSelection()
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '批量删除零件失败')
      }
    }
  })
}

function confirmOutsource(row) {
  if (!row?.id) return toast.showToast('请选择需要发送委外的零件')
  uni.showModal({
    title: '零件委外',
    content: `确认按零件「${displayText(row.partNo, row.id)}」发起零件委外？`,
    confirmColor: '#2563eb',
    success: async (res) => {
      if (!res.confirm) return
      try {
        const response = await partApi.launchOutsource(row.id)
        const data = response?.data || response || {}
        toast.showSuccessToast(data.created === false ? '已存在零件委外项目' : '已发起零件委外')
        navigateToEntrustProject({ outsource_type: 'part', mold_no: row.moldNo || row.mold_no || '' })
      } catch (error) {
        toast.showErrorToast(error.message || '发起零件委外失败')
      }
    }
  })
}

function confirmBatchOutsource() {
  if (!selectedIds.value.length) return toast.showToast('请选择要发送委外的零件')
  const pickedRows = selectedParts()
  const previewText = pickedRows.slice(0, 5).map((item) => item.partNo || item.id).join('、')
  uni.showModal({
    title: '发送委外',
    content: `确认将已选 ${selectedIds.value.length} 件零件发送委外吗？${previewText ? `\n${previewText}` : ''}`,
    confirmColor: '#2563eb',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await partApi.batchLaunchOutsource(selectedIds.value)
        toast.showSuccessToast('已发送委外')
        clearSelection()
        navigateToEntrustProject({ outsource_type: 'part' })
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '发送委外失败')
      }
    }
  })
}

async function launchRepairFromSelected() {
  if (selectedIds.value.length !== 1) return toast.showToast('请选择一条零件数据')
  const item = selectedPart()
  if (!item?.moldId) return toast.showToast('当前零件未关联模具，无法发起整修')
  try {
    const moldRes = await moldApi.detail(item.moldId)
    const mold = moldRes?.data || moldRes || {}
    const projectId = mold.projectId ?? mold.project_id
    if (!projectId) return toast.showToast('当前零件关联模具未绑定项目')
    uni.navigateTo({
      url: `/pages/exception/repair-order/index?create=1&targetLevel=3&projectId=${encodeURIComponent(projectId)}&moldId=${encodeURIComponent(item.moldId)}&partId=${encodeURIComponent(item.id)}&abnormalStage=1&abnormalDesc=${encodeURIComponent('由零件管理页面发起的整修单')}&priority=1&repairLevel=1`
    })
  } catch (error) {
    toast.showErrorToast(error.message || '发起整修失败')
  }
}

function launchDesignChangeFromSelected() {
  if (selectedIds.value.length !== 1) return toast.showToast('请选择一条零件数据')
  const item = selectedPart()
  uni.navigateTo({
    url: `/pages/exception/design-change/index?create=1&partId=${encodeURIComponent(item.id)}&partNo=${encodeURIComponent(item.partNo || '')}&partName=${encodeURIComponent(item.partName || '')}&moldId=${encodeURIComponent(item.moldId || '')}&changeType=1`
  })
}

function navigateToEntrustProject(params = {}) {
  const query = Object.keys(params).filter((key) => params[key] !== undefined && params[key] !== '').map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`).join('&')
  uni.navigateTo({ url: `/pages/entrust/project/index${query ? `?${query}` : ''}` })
}

async function openImportPopup() {
  await loadMolds()
  importPopup.value?.open()
}
async function openImportOnly() {
  await loadMolds()
  exportMoldId.value = ''
  importPopup.value?.open()
}
async function openExportOnly() {
  await loadMolds()
  importPopup.value?.open()
}
function closeImportPopup() { if (!importing.value && !exporting.value) importPopup.value?.close() }

function chooseFileCompat(extensions = []) {
  return new Promise((resolve, reject) => {
    if (typeof document !== 'undefined') {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = extensions.map((item) => String(item).startsWith('.') ? item : `.${item}`).join(',')
      input.style.display = 'none'
      input.onchange = () => {
        const file = input.files?.[0]
        document.body.removeChild(input)
        if (!file) {
          reject(new Error('未选择文件'))
          return
        }
        resolve({ path: file, tempFilePath: file, name: file.name })
      }
      input.oncancel = () => {
        document.body.removeChild(input)
        reject(new Error('未选择文件'))
      }
      document.body.appendChild(input)
      input.click()
      return
    }
    const options = { count: 1, extension: extensions, success: (res) => resolve(res.tempFiles?.[0] || { path: res.tempFilePaths?.[0], name: '' }), fail: (error) => reject(new Error(error?.errMsg || '未选择文件')) }
    if (typeof uni.chooseFile === 'function') { uni.chooseFile(options); return }
    if (typeof uni.chooseMessageFile === 'function') { uni.chooseMessageFile({ ...options, type: 'file' }); return }
    reject(new Error('当前端暂不支持文件选择'))
  })
}
function filePathOf(file) { return file?.path || file?.tempFilePath || file?.url || '' }

function openExportedFile(file) {
  const filePath = typeof file === 'string' ? file : file?.tempFilePath
  const fileName = typeof file === 'string' ? `零件导出_${Date.now()}.xlsx` : (file?.fileName || `零件导出_${Date.now()}.xlsx`)
  if (!filePath) return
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
    return
  }
  uni.openDocument({ filePath, showMenu: true, fail: () => {} })
}

async function chooseJsonImport() {
  if (importing.value) return
  importing.value = true
  uni.showLoading({ title: '正在导入', mask: true })
  try {
    const file = await chooseFileCompat(['.json'])
    await partApi.importJson(filePathOf(file))
    uni.hideLoading()
    closeImportPopup()
    toast.showSuccessToast('JSON导入成功')
    reload()
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error.message || 'JSON导入失败')
  } finally {
    importing.value = false
  }
}

async function exportByMold() {
  if (!exportMoldId.value) return toast.showToast('请选择导出模具')
  exporting.value = true
  uni.showLoading({ title: '正在导出', mask: true })
  try {
    const res = await partApi.downloadExportByMold({ moldId: exportMoldId.value })
    uni.hideLoading()
    toast.showSuccessToast('导出成功')
    openExportedFile(res)
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error.message || '导出失败')
  } finally {
    exporting.value = false
  }
}

async function loadMolds() {
  if (moldRows.value.length) return
  try {
    const res = await moldApi.list({ pageNum: 1, pageSize: 1000 })
    moldRows.value = normalizeMoldRows(res)
  } catch (error) {
    toast.showErrorToast(error.message || '加载模具失败')
  }
}

function normalizeMoldRows(res = {}) {
  const list = Array.isArray(res.rows) ? res.rows : Array.isArray(res.data?.rows) ? res.data.rows : Array.isArray(res.data) ? res.data : []
  return list.map((item) => normalizeMold(item))
}

function normalizePlainRows(res = {}) {
  return Array.isArray(res.rows) ? res.rows : Array.isArray(res.data?.rows) ? res.data.rows : Array.isArray(res.data) ? res.data : []
}

function normalizePlainData(res = {}) {
  return Array.isArray(res.data) ? res.data : Array.isArray(res.rows) ? res.rows : Array.isArray(res) ? res : []
}

function normalizeOperationRows(res = {}) {
  return normalizePlainData(res).map((row, index) => ({
    ...row,
    id: row.id,
    operationId: row.operationId ?? row.operation_id,
    operationNo: row.operationNo ?? row.operation_no,
    operationName: row.operationName ?? row.operation_name,
    sequence: row.sequence ?? index + 1,
    hours: row.hours,
    reserveHours: row.reserveHours ?? row.reserve_hours,
    faces: Array.isArray(row.faces) ? row.faces : [],
    isOutsourceable: row.isOutsourceable ?? row.is_outsourceable,
    requiresProgramSheet: row.requiresProgramSheet ?? row.requires_program_sheet,
    programSheetType: row.programSheetType ?? row.program_sheet_type,
    programCheckMode: row.programCheckMode ?? row.program_check_mode,
    operationStatus: row.operationStatus ?? row.operation_status,
    matchedRequirementCodes: row.matchedRequirementCodes ?? row.matched_requirement_codes ?? [],
    missingRequirementCodes: row.missingRequirementCodes ?? row.missing_requirement_codes ?? [],
    missingProgramNames: row.missingProgramNames ?? row.missing_program_names ?? [],
    matchedProgramNamesByCode: row.matchedProgramNamesByCode ?? row.matched_program_names_by_code ?? {},
    missingProgramNamesByCode: row.missingProgramNamesByCode ?? row.missing_program_names_by_code ?? {},
    programSheetCheckMessage: row.programSheetCheckMessage ?? row.program_sheet_check_message,
    workstation: row.workstation,
    description: row.description
  }))
}

function handleMoldChange(value) {
  const selected = moldRows.value.find((item) => String(item.id) === String(value))
  form.moldNo = selected?.moldNo || ''
}

function moldOptionLabel(item = {}) {
  const projectNo = item.projectNo ?? item.project_no
  const moldNo = item.moldNo ?? item.mold_no
  const moldName = item.moldName ?? item.mold_name
  return [projectNo, moldNo, moldName].filter(Boolean).join(' / ') || `ID:${item.id}`
}

function statusText(value) { return partStatusOptions.find((item) => item.value === normalizeStatus(value))?.text || value || '-' }
function statusClass(status) {
  const value = normalizeStatus(status)
  if (value === 'completed') return 'status-pill success'
  if (value === 'machining' || value === 'outsourcing') return 'status-pill warning'
  if (value === 'missing_program') return 'status-pill danger'
  return 'status-pill primary'
}
function normalizeStatus(value) {
  if (value == null || value === '' || value === 0 || value === '0' || value === '待加工') return 'pending'
  if (value === 1 || value === '1' || value === '加工中') return 'machining'
  if (value === 2 || value === '2' || value === '委外中') return 'outsourcing'
  if (value === 3 || value === '3' || value === '缺NC程序') return 'missing_program'
  if (value === 4 || value === '4' || value === '已完成') return 'completed'
  return String(value)
}
function numericValue(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}
function dimensionText(item = {}) {
  if (item.dimension) return item.dimension
  const values = [item.length, item.width, item.height].filter((value) => value !== undefined && value !== null && value !== '')
  return values.length ? values.join(' x ') : '-'
}
function normalizeDisplayProcessName(value) {
  const text = displayText(value, '')
  if (!text) return ''
  return text.replace(/\s*->\s*/g, ' -> ')
}
function formatHours(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '0.00'
  return number.toFixed(2)
}
function faceRows(row = {}) {
  return Array.isArray(row.faces) ? row.faces.map((face, index) => ({
    ...face,
    faceCode: face.faceCode ?? face.face_code,
    faceName: face.faceName ?? face.face_name,
    sequence: face.sequence ?? index + 1,
    planHours: face.planHours ?? face.plan_hours,
    reserveHours: face.reserveHours ?? face.reserve_hours,
    requiresProgramSheet: face.requiresProgramSheet ?? face.requires_program_sheet,
    programRequirementCode: face.programRequirementCode ?? face.program_requirement_code,
    remark: face.remark
  })) : []
}
function operationFaceSummary(row = {}) {
  const faces = faceRows(row)
  if (!faces.length) return '不拆面'
  const codes = faces.map((face) => face.faceCode).filter(Boolean)
  return codes.length ? codes.join(' / ') : `${faces.length} 面`
}
function normalizeTextList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item || '').trim()).filter(Boolean)
  if (value == null || value === '') return []
  return String(value).split(/[,\s，、]+/).map((item) => item.trim()).filter(Boolean)
}
function operationStatusText(row = {}) {
  const explicit = row.status ?? row.operationStatus
  if (explicit) return statusText(explicit)
  if (Number(row.requiresProgramSheet || 0) === 1 && (normalizeTextList(row.missingProgramNames).length || normalizeTextList(row.missingRequirementCodes).length)) {
    return '缺NC程序'
  }
  return '待加工'
}
function operationStatusClass(row = {}) {
  const label = operationStatusText(row)
  if (label === '缺NC程序') return 'status-pill danger'
  if (label === '已完成') return 'status-pill success'
  if (label === '加工中' || label === '委外中') return 'status-pill warning'
  return 'status-pill primary'
}
function programValidationText(row = {}) {
  if (Number(row.requiresProgramSheet || 0) !== 1) return '不适用'
  const missing = normalizeTextList(row.missingRequirementCodes)
  const missingNames = normalizeTextList(row.missingProgramNames)
  if (missing.length || missingNames.length) return '缺NC程序'
  const matched = normalizeTextList(row.matchedRequirementCodes)
  if (matched.length) return `已匹配NC程序(${matched.join(',')})`
  return row.programSheetCheckMessage || '待配置需求'
}
function faceRequirementText(face = {}, row = {}) {
  if (Number(face.requiresProgramSheet || 0) !== 1) return '不需要'
  const code = String(face.programRequirementCode || face.faceCode || '').trim()
  const matched = normalizeTextList(row.matchedRequirementCodes)
  return code && matched.includes(code) ? `已匹配(${code})` : code ? `缺失(${code})` : '待配置需求'
}
function safeNumber(value, fallback = 0) {
  const next = Number(value)
  return Number.isFinite(next) ? next : fallback
}
function materialDemandTypeLabel(row = {}) {
  const sourceType = row.sourceType || row.source_type
  const category = row.materialCategory || row.material_category
  if (String(sourceType || '').startsWith('steel') || category === 'steel_plate') return row.scopeType === 'shared_group' ? '共料板' : '独占料'
  return '标准需求'
}
function mapBomDemand(row = {}, options = {}) {
  const partId = row.partId ?? row.part_id
  return {
    sourceType: 'bom',
    rowKey: `bom:${row.id ?? row.bomId ?? row.bom_id}`,
    demandTypeLabel: '标准需求',
    materialCategoryLabel: row.materialCategoryLabel ?? row.material_category_label ?? '五金/辅料',
    partNo: row.partNo ?? row.part_no ?? options.partNo,
    partName: row.partName ?? row.part_name ?? options.partName,
    materialDisplay: row.materialName ?? row.material_name ?? row.bomName ?? row.bom_name ?? row.bomNo ?? row.bom_no,
    specificationText: row.specification || '-',
    dimensionText: '-',
    quantityText: row.quantity ?? '-',
    unit: row.unit || '-',
    stockQuantity: safeNumber(row.stockQuantity ?? row.stock_quantity, 0),
    shortageQuantity: safeNumber(row.shortageQuantity ?? row.shortage_quantity, 0),
    purchaseStatus: row.purchaseStatus ?? row.purchase_status ?? (Number(row.isPurchased ?? row.is_purchased ?? 0) === 1 ? '已请购' : '待采购'),
    linkedPartCount: partId ? 1 : 0
  }
}
function mapRequirementDemand(row = {}, options = {}) {
  const linkedParts = Array.isArray(row.linkedParts) ? row.linkedParts : Array.isArray(row.linked_parts) ? row.linked_parts : []
  const first = linkedParts[0] || {}
  return {
    sourceType: 'steel_requirement',
    rowKey: `steel_requirement:${row.id}`,
    demandTypeLabel: materialDemandTypeLabel(row),
    materialCategoryLabel: row.materialCategoryLabel ?? row.material_category_label ?? '钢料',
    partNo: row.displayPartCode ?? row.display_part_code ?? row.partNo ?? row.part_no ?? first.partNo ?? options.partNo,
    partName: row.displayPartName ?? row.display_part_name ?? row.partName ?? row.part_name ?? first.partName ?? options.partName,
    materialDisplay: row.materialName ?? row.material_name ?? row.material ?? '-',
    specificationText: row.materialSpecification ?? row.material_specification ?? '-',
    dimensionText: [row.length, row.width, row.height].filter((item) => item !== undefined && item !== null && item !== '').join(' x ') || '-',
    quantityText: row.quantity ?? row.requiredQuantity ?? row.required_quantity ?? '-',
    unit: row.unit || '张',
    stockQuantity: safeNumber(row.stockQuantity ?? row.stock_quantity ?? row.assignedQuantity ?? row.assigned_quantity, 0),
    shortageQuantity: safeNumber(row.shortageQuantity ?? row.shortage_quantity, 0),
    purchaseStatus: row.purchaseStatus ?? row.purchase_status ?? '-',
    linkedPartCount: linkedParts.length || 1
  }
}
function mergeMaterialDemandRows({ bomRows = [], requirementRows = [], options = {} } = {}) {
  return bomRows.map((row) => mapBomDemand(row, options)).concat(requirementRows.map((row) => mapRequirementDemand(row, options)))
}
function formatFaceCodes(value) {
  const list = Array.isArray(value) ? value : normalizeTextList(value)
  return list.length ? list.join(' / ') : '-'
}
function formatFileSize(value) {
  const size = Number(value)
  if (!Number.isFinite(size) || size <= 0) return '-'
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`
  if (size >= 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${size} B`
}
function displayText(value, fallback = '-') { const text = value == null ? '' : String(value).trim(); return text || fallback }
function rowKey(item, index) { return item.id || item.partNo || index }

onLoad(async () => {
  initialized.value = await authGuard(ACCESS_PERMISSIONS)
  if (initialized.value) {
    loadMolds()
    reload()
  }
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
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#eef2ff; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#4f46e5; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#4f46e5; font-size:24rpx; font-weight:800; }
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
.action-toolbar { width:100%; margin-top:18rpx; white-space:nowrap; }
.action-toolbar-inner { display:inline-flex; align-items:center; padding:2rpx 0; box-sizing:border-box; }
.toolbar-btn { height:62rpx; min-width:128rpx; margin:0 12rpx 0 0; padding:0 18rpx; border-radius:14rpx; border:2rpx solid #dbe5f1; background:#fff; color:#334155; display:flex; align-items:center; justify-content:center; gap:6rpx; box-sizing:border-box; flex-shrink:0; }
.toolbar-btn text { font-size:24rpx; font-weight:900; line-height:1; }
.toolbar-btn.primary { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.toolbar-btn.success { border-color:#bbf7d0; background:#f0fdf4; color:#16a34a; }
.toolbar-btn.warning { border-color:#fed7aa; background:#fff7ed; color:#ea580c; }
.toolbar-btn.danger { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.toolbar-btn.info { border-color:#cbd5e1; background:#f8fafc; color:#64748b; }
.toolbar-btn.disabled { border-color:#e2e8f0; background:#f1f5f9; color:#94a3b8; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.head-actions { margin-left:16rpx; display:flex; align-items:center; flex-shrink:0; }
.head-btn { height:58rpx; margin:0 0 0 10rpx; padding:0 18rpx; border-radius:18rpx; border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; font-size:24rpx; font-weight:900; line-height:58rpx; }
.part-list { padding:18rpx 24rpx 0; }
.part-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.part-head { display:flex; align-items:center; }
.select-dot { width:42rpx; height:42rpx; margin:0 14rpx 0 0; padding:0; border-radius:50%; border:2rpx solid #cbd5e1; background:#fff; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.select-dot.active { border-color:#2563eb; background:#2563eb; }
.part-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#eef2ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.part-icon text { color:#4f46e5; font-size:25rpx; font-weight:900; }
.part-main { flex:1; min-width:0; }
.part-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.part-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { min-width:86rpx; height:48rpx; margin-left:12rpx; padding:0 14rpx; border-radius:24rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; border:2rpx solid #e2e8f0; background:#f8fafc; color:#64748b; }
.status-pill.primary { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.status-pill.success { border-color:#bbf7d0; background:#f0fdf4; color:#16a34a; }
.status-pill.warning { border-color:#fed7aa; background:#fff7ed; color:#ea580c; }
.status-pill.danger { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.status-pill text { font-size:22rpx; font-weight:900; }
.metric-grid,.info-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.metric-item,.info-item { min-height:104rpx; margin-right:10rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item:last-child,.info-item:last-child { margin-right:0; }
.metric-item.primary { background:#eef2ff; border-color:#c7d2fe; }
.metric-value { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#4f46e5; }
.metric-label,.info-label { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.info-item { min-height:86rpx; margin-top:0; }
.info-label { margin-top:0; font-size:21rpx; }
.info-value { display:block; margin-top:8rpx; color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { margin-top:18rpx; display:flex; align-items:center; justify-content:space-between; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-left:12rpx; display:flex; align-items:center; }
.mini-btn { min-width:82rpx; height:54rpx; margin:0 0 0 8rpx; padding:0 16rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.primary-soft-btn { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.success-soft-btn { border:2rpx solid #bbf7d0; background:#f0fdf4; color:#16a34a; }
.danger-soft-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.primary-btn { border:0; background:#2563eb; color:#fff; }
.state-card { margin:20rpx 24rpx; padding:40rpx 24rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.page-bottom-space { height:140rpx; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); display:flex; align-items:center; box-sizing:border-box; overflow-x:auto; white-space:nowrap; }
.batch-text { flex:0 0 auto; min-width:140rpx; color:#fff; font-size:25rpx; font-weight:900; }
.batch-btn { flex:0 0 auto; min-width:104rpx; height:58rpx; margin:0 0 0 12rpx; padding:0 16rpx; border:0; border-radius:14rpx; color:#fff; font-size:23rpx; font-weight:900; line-height:58rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.batch-btn.ghost { background:rgba(255,255,255,.14); color:#fff; }
.batch-btn.primary { background:#2563eb; color:#fff; }
.batch-btn.success { background:#16a34a; color:#fff; }
.batch-btn.warning { background:#f97316; color:#fff; }
.batch-btn.danger { background:#ef4444; color:#fff; }
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-head-actions { margin-left:auto; display:flex; align-items:center; gap:8rpx; flex-shrink:0; }
.head-action-btn { height:52rpx; margin:0; padding:0 16rpx; border-radius:14rpx; border:2rpx solid #dbe5f1; background:#fff; color:#334155; font-size:23rpx; font-weight:900; line-height:52rpx; }
.head-action-btn.primary { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.import-panel { padding-bottom:36rpx; }
.import-grid { margin-top:24rpx; display:grid; grid-template-columns:repeat(2, 1fr); }
.import-card { min-height:166rpx; margin:0 12rpx 12rpx 0; padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; background:#f8fafc; text-align:left; box-sizing:border-box; overflow:hidden; }
.import-icon { width:56rpx; height:56rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; }
.import-icon.green { background:#f0fdf4; }
.import-icon.blue { background:#eff6ff; }
.import-title { display:block; margin-top:14rpx; color:#0f172a; font-size:27rpx; font-weight:900; line-height:1.2; }
.import-desc { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:12rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#ef4444; }
.size-grid { display:grid; grid-template-columns:repeat(3, 1fr); column-gap:12rpx; }
.filter-actions,.form-actions { margin-top:26rpx; display:flex; align-items:center; }
.action-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; }
.action-btn:first-child { margin-left:0; }
.detail-panel,.form-panel { height:86vh; display:flex; flex-direction:column; }
.detail-scroll,.form-scroll { flex:1; min-height:0; margin-top:18rpx; }
.detail-grid { display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-loading { margin-bottom:14rpx; padding:14rpx 18rpx; border-radius:14rpx; background:#eff6ff; color:#2563eb; font-size:23rpx; font-weight:900; }
.detail-progress-card,.detail-section { margin-bottom:18rpx; padding:20rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.detail-section-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.detail-section-title { display:block; color:#0f172a; font-size:29rpx; font-weight:900; line-height:1.3; }
.detail-section-tip { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.progress-main { margin-top:18rpx; display:flex; align-items:center; gap:18rpx; }
.progress-main.compact { margin-top:16rpx; }
.progress-number { width:128rpx; flex-shrink:0; }
.progress-number.compact { width:112rpx; }
.progress-number text:first-child { display:block; color:#0f172a; font-size:42rpx; font-weight:900; line-height:1; }
.progress-number text:last-child { display:block; margin-top:8rpx; color:#64748b; font-size:21rpx; font-weight:800; }
.progress-dashboard-wrap { margin-top:18rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.progress-dashboard { width:220rpx; height:220rpx; border-radius:50%; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.progress-dashboard-inner { width:156rpx; height:156rpx; border-radius:50%; background:#fff; display:flex; flex-direction:column; align-items:center; justify-content:center; box-shadow:inset 0 0 0 2rpx #f1f5f9; }
.progress-dashboard-inner text:first-child { color:#0f172a; font-size:42rpx; font-weight:900; line-height:1; }
.progress-dashboard-inner text:last-child { margin-top:8rpx; color:#64748b; font-size:22rpx; font-weight:800; }
.progress-status-row { margin-top:18rpx; display:flex; justify-content:center; }
.progress-track { flex:1; height:18rpx; border-radius:999rpx; background:#e2e8f0; overflow:hidden; }
.progress-fill { height:100%; border-radius:999rpx; background:#2563eb; }
.progress-stat-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2, 1fr); gap:12rpx; }
.progress-stat { min-height:74rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.progress-stat text:first-child { display:block; color:#64748b; font-size:22rpx; }
.progress-stat text:last-child { display:block; margin-top:6rpx; color:#2563eb; font-size:28rpx; font-weight:900; }
.detail-item { min-height:84rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.detail-item.wide { grid-column:1 / span 2; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:800; line-height:1.4; word-break:break-all; }
.detail-tabs { position:sticky; top:0; z-index:2; margin:12rpx 0 18rpx; padding:8rpx; border-radius:18rpx; background:#eef2f7; display:grid; grid-template-columns:repeat(3, 1fr); gap:8rpx; }
.detail-tab { height:58rpx; margin:0; padding:0; border:0; border-radius:14rpx; background:transparent; color:#64748b; font-size:24rpx; font-weight:900; line-height:58rpx; }
.detail-tab.active { background:#fff; color:#2563eb; box-shadow:0 8rpx 18rpx rgba(15,23,42,.08); }
.detail-empty { min-height:120rpx; display:flex; align-items:center; justify-content:center; text-align:center; color:#94a3b8; font-size:24rpx; }
.mini-tag { min-height:44rpx; padding:0 14rpx; border-radius:12rpx; display:flex; align-items:center; justify-content:center; flex-shrink:0; border:2rpx solid #e2e8f0; background:#f8fafc; color:#64748b; box-sizing:border-box; }
.mini-tag text { font-size:22rpx; font-weight:900; }
.mini-tag.green { border-color:#bbf7d0; background:#f0fdf4; color:#16a34a; }
.mini-tag.blue { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.mini-tag.yellow { border-color:#fed7aa; background:#fff7ed; color:#ea580c; }
.section-action-btn,.small-primary-btn { height:52rpx; margin:0; padding:0 18rpx; border:0; border-radius:14rpx; background:#2563eb; color:#fff; font-size:23rpx; font-weight:900; line-height:52rpx; }
.operation-list,.demand-list,.nc-list { margin-top:16rpx; }
.operation-card,.demand-card,.nc-card { margin-bottom:14rpx; padding:18rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.operation-head,.demand-head,.nc-card { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.operation-title,.demand-title,.nc-title { display:block; color:#0f172a; font-size:27rpx; font-weight:900; line-height:1.35; word-break:break-all; }
.operation-subtitle,.demand-subtitle,.nc-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.operation-metrics,.demand-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(3, 1fr); gap:10rpx; }
.demand-grid { grid-template-columns:repeat(4, 1fr); }
.operation-metrics view,.demand-grid view { min-height:70rpx; padding:10rpx; border-radius:12rpx; background:#fff; border:2rpx solid #eef2f7; box-sizing:border-box; }
.operation-metrics text:first-child,.demand-grid text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.operation-metrics text:last-child,.demand-grid text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:20rpx; }
.operation-meta { margin-top:14rpx; display:flex; flex-direction:column; gap:6rpx; }
.operation-meta text,.demand-line { display:block; color:#475569; font-size:22rpx; line-height:1.45; word-break:break-all; }
.face-list { margin-top:14rpx; border-radius:14rpx; overflow:hidden; border:2rpx solid #e2e8f0; }
.face-row { min-height:58rpx; padding:10rpx 12rpx; background:#fff; border-bottom:2rpx solid #eef2f7; display:grid; grid-template-columns:1fr 1fr 1.2fr; gap:8rpx; align-items:center; box-sizing:border-box; }
.face-row:last-child { border-bottom:0; }
.face-row text { color:#334155; font-size:21rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.nc-card { align-items:center; }
.nc-card > view { flex:1; min-width:0; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
