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

          <view class="list-head">
            <view>
              <text class="section-title">零件列表</text>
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
        <text class="empty-title">暂无零件</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="part-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="part-card" @click="openDetail(item)">
          <view class="part-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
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

    <uni-popup ref="legacyDetailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.partNo, '零件详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.partName) }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>模具编号</text><text>{{ displayText(detail.moldNo) }}</text></view>
            <view class="detail-item"><text>零件编号</text><text>{{ displayText(detail.partNo) }}</text></view>
            <view class="detail-item"><text>零件名称</text><text>{{ displayText(detail.partName) }}</text></view>
            <view class="detail-item"><text>工艺路线</text><text>{{ displayText(detail.processName) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item"><text>材质</text><text>{{ displayText(detail.material) }}</text></view>
            <view class="detail-item"><text>重量</text><text>{{ displayText(detail.weight) }}</text></view>
            <view class="detail-item"><text>数量</text><text>{{ displayText(detail.quantity) }}</text></view>
            <view class="detail-item"><text>硬度</text><text>{{ displayText(detail.hardness) }}</text></view>
            <view class="detail-item"><text>表面处理</text><text>{{ displayText(detail.surfaceTreatment) }}</text></view>
            <view class="detail-item"><text>图号</text><text>{{ displayText(detail.drawingNo) }}</text></view>
            <view class="detail-item"><text>图纸版本</text><text>{{ displayText(detail.drawingVersion) }}</text></view>
            <view class="detail-item wide"><text>长宽高</text><text>{{ dimensionText(detail) }}</text></view>
            <view class="detail-item wide"><text>尺寸规格</text><text>{{ displayText(detail.dimension) }}</text></view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-soft-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel part-detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">零件详情 - {{ displayText(detail.partNo, '未维护编号') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.partName, '未命名零件') }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="pc-detail-layout">
            <view class="detail-card">
              <view class="detail-card-head">
                <text class="detail-card-title">基础信息</text>
                <view :class="statusClass(detail.status)"><text>{{ statusText(detail.status) }}</text></view>
              </view>
              <view class="pc-info-grid">
                <view class="pc-info-item"><text>零件编号</text><text>{{ displayText(detail.partNo) }}</text></view>
                <view class="pc-info-item"><text>零件名称</text><text>{{ displayText(detail.partName) }}</text></view>
                <view class="pc-info-item"><text>关联模具</text><text>{{ displayText(detail.moldNo) }}</text></view>
                <view class="pc-info-item"><text>材质</text><text>{{ displayText(detail.material) }}</text></view>
                <view class="pc-info-item"><text>重量(KG)</text><text>{{ displayText(detail.weight) }}</text></view>
                <view class="pc-info-item"><text>图号</text><text>{{ displayText(detail.drawingNo) }}</text></view>
                <view class="pc-info-item"><text>图纸版本</text><text>{{ displayText(detail.drawingVersion) }}</text></view>
                <view class="pc-info-item wide"><text>工艺路线</text><text>{{ displayText(processRouteText) }}</text></view>
                <view class="pc-info-item"><text>数量</text><text>{{ displayText(detail.quantity) }}</text></view>
                <view class="pc-info-item"><text>完成数量</text><text>{{ displayText(detail.completedQuantity) }}</text></view>
                <view class="pc-info-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
                <view class="pc-info-item"><text>长度(mm)</text><text>{{ displayText(detail.length) }}</text></view>
                <view class="pc-info-item"><text>宽度(mm)</text><text>{{ displayText(detail.width) }}</text></view>
                <view class="pc-info-item"><text>高度(mm)</text><text>{{ displayText(detail.height) }}</text></view>
                <view class="pc-info-item wide"><text>尺寸规格</text><text>{{ dimensionText(detail) }}</text></view>
                <view class="pc-info-item"><text>硬度要求</text><text>{{ displayText(detail.hardness) }}</text></view>
                <view class="pc-info-item"><text>表面处理</text><text>{{ displayText(detail.surfaceTreatment) }}</text></view>
              </view>
            </view>

            <view class="detail-card progress-card">
              <view class="detail-card-head"><text class="detail-card-title">零件进度</text></view>
              <view class="progress-box">
                <view class="progress-ring" :style="progressRingStyle">
                  <view class="progress-ring-inner">
                  <text class="progress-percent">{{ completionProgress }}%</text>
                  <text class="progress-label">完成进度</text>
                  </view>
                </view>
                <view :class="statusClass(detail.status)"><text>{{ statusText(detail.status) }}</text></view>
                <view class="progress-stats-mobile">
                  <view><text>计划数</text><text>{{ displayText(detail.quantity, '0') }}</text></view>
                  <view><text>完成数</text><text>{{ displayText(detail.completedQuantity, '0') }}</text></view>
                </view>
              </view>
            </view>

            <view class="detail-tabs">
              <button v-for="tab in detailTabs" :key="tab.value" :class="detailActiveTab === tab.value ? 'detail-tab active' : 'detail-tab'" @click="detailActiveTab = tab.value">
                <text>{{ tab.text }}</text>
                <text class="tab-count">{{ tab.count }}</text>
              </button>
            </view>

            <view v-if="detailActiveTab === 'operation'" class="detail-card">
              <view class="detail-card-head">
                <view>
                  <text class="detail-card-title">关联工序</text>
                  <text class="detail-card-subtitle">当前工艺：{{ displayText(processRouteText, '未绑定工艺路线') }}</text>
                </view>
                <view class="detail-head-actions">
                  <button class="detail-link-btn" @click="showNcAttachments">NC附件</button>
                  <button class="detail-link-btn" @click="refreshDetail">刷新</button>
                </view>
              </view>
              <view v-if="detailOperations.length" class="operation-list">
                <view v-for="(op, index) in detailOperations" :key="op.id || index" class="operation-card">
                  <view class="operation-title-row">
                    <text class="operation-index">{{ displayText(op.sequence || index + 1) }}</text>
                    <view class="operation-main">
                      <text class="operation-name">{{ displayText(op.operationName) }}</text>
                      <text class="operation-code">{{ displayText(op.operationNo) }}</text>
                    </view>
                    <view :class="operationStatusClass(op.status)"><text>{{ operationStatusText(op.status) }}</text></view>
                  </view>
                  <view class="operation-info-grid">
                    <view><text>工时(小时)</text><text>{{ displayText(op.hours) }}</text></view>
                    <view><text>预留时间(小时)</text><text>{{ displayText(op.reserveHours) }}</text></view>
                    <view><text>面明细</text><text>{{ displayText(op.faceSummary) }}</text></view>
                    <view><text>需求校验</text><text>{{ displayText(op.requirementLabel) }}</text></view>
                    <view><text>工作中心/工位</text><text>{{ displayText(op.workstation) }}</text></view>
                    <view><text>是否委外</text><text>{{ yesNoText(op.isOutsourceable) }}</text></view>
                    <view class="wide"><text>说明</text><text>{{ displayText(op.description) }}</text></view>
                  </view>
                  <view class="operation-actions-mobile">
                    <button class="ghost-btn mini-btn" @click.stop="showOperationTip(op, 'detail')">详情</button>
                    <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="showOperationTip(op, 'edit')">{{ operationEditActionText(op) }}</button>
                    <button v-if="canRemove" class="danger-soft-btn mini-btn" @click.stop="showOperationTip(op, 'delete')">删除</button>
                  </view>
                </view>
              </view>
              <view v-else class="detail-empty">{{ detailLoading ? '加载工序中...' : '当前零件暂无关联工序' }}</view>
            </view>

            <view v-else class="detail-card">
              <view class="detail-card-head">
                <text class="detail-card-title">物料需求</text>
                <button class="detail-link-btn" @click="refreshDetail">刷新</button>
              </view>
              <view v-if="detailMaterials.length" class="material-demand-list">
                <view v-for="(item, index) in detailMaterials" :key="item.id || index" class="material-demand-card">
                  <view class="material-demand-head">
                    <view>
                      <text class="material-demand-title">{{ displayText(item.materialDisplay || item.materialName || item.materialNo) }}</text>
                      <text class="material-demand-subtitle">{{ displayText(item.partNo || detail.partNo) }} · {{ displayText(item.partName || detail.partName) }}</text>
                    </view>
                    <text class="demand-badge">{{ displayText(item.demandTypeLabel) }}</text>
                  </view>
                  <view class="operation-info-grid">
                    <view><text>物料种类</text><text>{{ displayText(item.materialCategoryLabel) }}</text></view>
                    <view><text>规格/尺寸</text><text>{{ displayText(item.specificationText || item.dimensionText) }}</text></view>
                    <view><text>数量</text><text>{{ displayText(item.quantityText) }}</text></view>
                    <view><text>单位</text><text>{{ displayText(item.unit) }}</text></view>
                    <view><text>库存</text><text>{{ displayText(item.stockQuantity) }}</text></view>
                    <view><text>缺口</text><text>{{ displayText(item.shortageQuantity) }}</text></view>
                    <view class="wide"><text>采购状态</text><text>{{ displayText(item.purchaseStatus) }}</text></view>
                  </view>
                </view>
              </view>
              <view v-else class="detail-empty">{{ detailLoading ? '加载物料需求中...' : '当前零件暂无物料需求数据' }}</view>
            </view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-soft-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="operationEditPopup" type="bottom" background-color="#ffffff" :is-mask-click="!operationSaving">
      <view class="popup-panel operation-edit-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ operationEditTitle }}</text>
            <text class="popup-subtitle">{{ displayText(operationEditForm.operationNo) }} · {{ operationSupportsFaceDetail(operationEditRow) ? '按面工序' : '普通工序' }}</text>
          </view>
          <button class="popup-close" :disabled="operationSaving" @click="closeOperationEdit">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="operation-edit-scroll">
          <view class="field-block">
            <text class="label">工序名称</text>
            <uni-easyinput v-model="operationEditForm.operationName" disabled :input-border="false" :styles="inputStyles" />
          </view>
          <view v-if="!operationSupportsFaceDetail(operationEditRow)" class="operation-edit-grid">
            <view class="field-block">
              <text class="label">工时(小时)</text>
              <uni-easyinput v-model="operationEditForm.hours" type="digit" placeholder="请输入工时" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">预留时间(小时)</text>
              <uni-easyinput v-model="operationEditForm.reserveHours" type="digit" placeholder="请输入预留时间" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block wide">
              <text class="label">说明</text>
              <textarea v-model="operationEditForm.description" class="operation-edit-textarea" maxlength="500" placeholder="工序说明" />
            </view>
          </view>
          <view v-else class="face-edit-section">
            <text class="face-edit-tip">该工序按面配置，移动端同步展示面明细。需要调整面别、面工时或面预留时间时，请使用电脑端“编辑面”。</text>
            <view v-if="operationEditFaces.length" class="face-edit-list">
              <view v-for="(face, faceIndex) in operationEditFaces" :key="face.id || face.faceCode || faceIndex" class="face-edit-card">
                <view class="face-edit-head">
                  <text>{{ displayText(face.faceName || face.faceCode, `面 ${faceIndex + 1}`) }}</text>
                  <text>{{ displayText(face.faceCode) }}</text>
                </view>
                <view class="operation-info-grid">
                  <view><text>面工时(小时)</text><text>{{ displayText(face.planHours) }}</text></view>
                  <view><text>面预留(小时)</text><text>{{ displayText(face.reserveHours) }}</text></view>
                  <view><text>需求校验</text><text>{{ yesNoText(face.requiresProgramSheet) }}</text></view>
                  <view><text>需求编码</text><text>{{ displayText(face.programRequirementCode || face.faceCode) }}</text></view>
                  <view class="wide"><text>备注</text><text>{{ displayText(face.remark) }}</text></view>
                </view>
              </view>
            </view>
            <view v-else class="detail-empty">当前工序尚未配置面明细</view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="operationSaving" @click="closeOperationEdit">取消</button>
          <button v-if="!operationSupportsFaceDetail(operationEditRow)" class="primary-btn action-btn" :disabled="operationSaving" @click="submitOperationEdit">{{ operationSaving ? '保存中...' : '保存' }}</button>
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
import { partApi } from '../../../api/system/part'
import { moldApi } from '../../../api/system/mold'
import { processApi } from '../../../api/system/process'
import { authGuard, hasAnyPermission } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const ACCESS_PERMISSIONS = ['system:part:list', 'system:part:query']
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const importPopup = ref(null)
const operationEditPopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const selectedIds = ref([])
const detail = ref({})
const detailSourceRow = ref(null)
const detailLoading = ref(false)
const detailActiveTab = ref('operation')
const detailOperations = ref([])
const detailMaterials = ref([])
const detailNcAttachments = ref([])
const form = reactive(newForm())
const queryForm = reactive(newQuery())
const initialized = ref(false)
const loaded = ref(false)
const filterVisible = ref(false)
const saving = ref(false)
const operationSaving = ref(false)
const importing = ref(false)
const exporting = ref(false)
const exportMoldId = ref('')
const moldRows = ref([])
const operationEditRow = ref(null)
const operationEditForm = reactive(newOperationEditForm())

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

const canAdd = computed(() => hasAnyPermission(['system:part:add']))
const canEdit = computed(() => hasAnyPermission(['system:part:edit']))
const canRemove = computed(() => hasAnyPermission(['system:part:remove']))
const canImport = computed(() => hasAnyPermission(['system:part:add']))
const canExport = computed(() => hasAnyPermission(['system:part:list', 'system:part:query']))
const selectableRows = computed(() => rows.value.filter((item) => item.id != null && item.id !== ''))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(String(item.id))))
const showEmpty = computed(() => loaded.value && !rows.value.length)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 件零件`)
const moldOptions = computed(() => moldRows.value.map((item) => ({ value: item.id, text: moldOptionLabel(item) })))
const detailTabs = computed(() => [
  { text: '关联工序', value: 'operation', count: detailOperations.value.length },
  { text: '物料需求', value: 'material', count: detailMaterials.value.length }
])
const processRouteText = computed(() => {
  const route = detail.value.processRoute || detail.value.processName
  if (route) return route
  const names = detailOperations.value.map((item) => item.operationName).filter(Boolean)
  return names.length ? names.join(' -> ') : ''
})
const completionProgress = computed(() => {
  const plan = numericValue(detail.value.quantity, 0)
  const done = numericValue(detail.value.completedQuantity, 0)
  if (plan > 0) return Math.max(0, Math.min(100, Math.round((done / plan) * 100)))
  return normalizeStatus(detail.value.status) === 'completed' ? 100 : 0
})
const progressRingStyle = computed(() => {
  const percent = Math.max(0, Math.min(100, Number(completionProgress.value) || 0))
  if (percent <= 0) return { background: '#eaf1fb' }
  const degree = percent * 3.6
  return { background: `conic-gradient(#2f7df6 0deg ${degree}deg, #eaf1fb ${degree}deg 360deg)` }
})
const operationEditTitle = computed(() => `${displayText(operationEditForm.operationName, '工序')}编辑`)
const operationEditFaces = computed(() => normalizeFaceRows(operationEditRow.value))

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

function newOperationEditForm() {
  return {
    operationName: '',
    operationNo: '',
    hours: '',
    reserveHours: '',
    description: ''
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

function dataOf(res = {}) {
  return res?.data && !Array.isArray(res.data) ? res.data : res
}

function rowsOf(res = {}) {
  if (!res) return []
  if (Array.isArray(res)) return res
  if (Array.isArray(res.rows)) return res.rows
  if (Array.isArray(res.data)) return res.data
  if (Array.isArray(res.data?.rows)) return res.data.rows
  if (Array.isArray(res.data?.list)) return res.data.list
  return []
}

async function safeDetailRequest(factory) {
  try {
    return await factory()
  } catch (error) {
    console.warn('[part-detail] partial request failed', error?.message || error)
    return null
  }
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
    completedQuantity: src.completedQuantity ?? src.completed_quantity ?? src.finishQuantity ?? src.finish_quantity ?? src.completedCount ?? src.completed_count ?? 0,
    status: normalizeStatus(src.status)
  }
}

function normalizeOperation(src = {}, index = 0) {
  const faceRows = Array.isArray(src.faces) ? src.faces : Array.isArray(src.faceRows) ? src.faceRows : Array.isArray(src.faceDetails) ? src.faceDetails : []
  const faceSummary = src.faceSummary || src.face_summary || src.faceDetail || src.face_detail || src.faceType || src.face_type || faceRows.map((item) => item.faceCode || item.faceName).filter(Boolean).join(' / ')
  return {
    id: src.id ?? src.operationId ?? src.operation_id ?? src.processOperationId ?? src.process_operation_id ?? '',
    operationId: src.operationId ?? src.operation_id ?? src.id ?? '',
    sequence: src.sequence ?? src.sort ?? src.sortOrder ?? src.sort_order ?? index + 1,
    operationNo: src.operationNo ?? src.operation_no ?? src.processNo ?? src.process_no ?? src.code ?? '',
    operationName: src.operationName ?? src.operation_name ?? src.processName ?? src.process_name ?? src.name ?? '',
    hours: formatNumber(src.hours ?? src.workHours ?? src.work_hours ?? src.planHours ?? src.plan_hours),
    reserveHours: formatNumber(src.reserveHours ?? src.reserve_hours ?? src.reservedHours ?? src.reserved_hours),
    faceSummary: faceSummary || '',
    requirementLabel: src.requirementLabel ?? src.requirement_label ?? src.programValidationLabel ?? src.program_validation_label ?? src.validationLabel ?? src.validation_label ?? requirementCheckText(src),
    status: src.status ?? src.operationStatus ?? src.operation_status ?? '',
    workstation: src.workstation ?? src.workstationName ?? src.workstation_name ?? src.workCenter ?? src.work_center ?? '',
    isOutsourceable: src.isOutsourceable ?? src.is_outsourceable ?? src.isOutsourced ?? src.is_outsourced ?? src.outsourceFlag ?? src.outsource_flag ?? 0,
    supportsFaceDetail: src.supportsFaceDetail ?? src.supports_face_detail ?? 0,
    requiresFaceDetail: src.requiresFaceDetail ?? src.requires_face_detail ?? 0,
    requiresProgramSheet: src.requiresProgramSheet ?? src.requires_program_sheet ?? 0,
    programSheetType: src.programSheetType ?? src.program_sheet_type ?? '',
    programCheckMode: src.programCheckMode ?? src.program_check_mode ?? '',
    equipmentTypeId: src.equipmentTypeId ?? src.equipment_type_id ?? '',
    baseHours: src.baseHours ?? src.base_hours ?? '',
    hourFactor: src.hourFactor ?? src.hour_factor ?? '',
    description: src.description ?? src.remark ?? src.remarks ?? '',
    faces: faceRows.map((item, faceIndex) => normalizeFaceRow(item, faceIndex))
  }
}

function normalizeFaceRow(src = {}, index = 0) {
  return {
    id: src.id ?? '',
    processOperationId: src.processOperationId ?? src.process_operation_id ?? '',
    faceCode: src.faceCode ?? src.face_code ?? '',
    faceName: src.faceName ?? src.face_name ?? '',
    sequence: src.sequence ?? index + 1,
    planHours: formatNumber(src.planHours ?? src.plan_hours ?? src.hours),
    basePlanHours: src.basePlanHours ?? src.base_plan_hours ?? '',
    hourFactor: src.hourFactor ?? src.hour_factor ?? '',
    reserveHours: formatNumber(src.reserveHours ?? src.reserve_hours),
    requiresProgramSheet: src.requiresProgramSheet ?? src.requires_program_sheet ?? 0,
    programRequirementCode: src.programRequirementCode ?? src.program_requirement_code ?? src.faceCode ?? src.face_code ?? '',
    remark: src.remark ?? ''
  }
}

function normalizeFaceRows(row = {}) {
  const rows = Array.isArray(row?.faces) ? row.faces : []
  return rows.map((item, index) => normalizeFaceRow(item, index))
}

function normalizeMaterialRequirement(src = {}) {
  const materialDisplay = src.materialDisplay ?? src.material_display ?? src.materialName ?? src.material_name ?? src.materialNo ?? src.material_no ?? src.material ?? ''
  const dimensionText = src.dimensionText ?? src.dimension_text ?? src.dimension ?? src.specification ?? src.specificationText ?? src.specification_text ?? ''
  const quantity = src.quantityText ?? src.quantity_text ?? src.requiredQuantity ?? src.required_quantity ?? src.quantity ?? src.weight ?? ''
  return {
    id: src.id ?? src.requirementId ?? src.requirement_id ?? '',
    sourceType: src.sourceType ?? src.source_type ?? '',
    demandTypeLabel: src.demandTypeLabel ?? src.demand_type_label ?? demandTypeText(src.demandType ?? src.demand_type ?? src.sourceType ?? src.source_type),
    materialCategoryLabel: src.materialCategoryLabel ?? src.material_category_label ?? materialCategoryText(src.materialCategory ?? src.material_category ?? src.category),
    partNo: src.partNo ?? src.part_no ?? '',
    partName: src.partName ?? src.part_name ?? '',
    materialNo: src.materialNo ?? src.material_no ?? '',
    materialName: src.materialName ?? src.material_name ?? '',
    materialDisplay,
    specificationText: src.specificationText ?? src.specification_text ?? src.specification ?? '',
    dimensionText,
    quantityText: quantity === '' ? '' : String(quantity),
    unit: src.unit ?? src.unitName ?? src.unit_name ?? '',
    stockQuantity: src.stockQuantity ?? src.stock_quantity ?? '',
    shortageQuantity: src.shortageQuantity ?? src.shortage_quantity ?? '',
    purchaseStatus: src.purchaseStatus ?? src.purchase_status ?? src.statusLabel ?? src.status_label ?? src.status ?? ''
  }
}

function normalizeNcAttachment(src = {}) {
  return {
    id: src.id ?? src.attachmentId ?? src.attachment_id ?? src.fileName ?? src.file_name ?? '',
    fileName: src.fileName ?? src.file_name ?? src.name ?? '',
    faceCodes: src.faceCodes ?? src.face_codes ?? '',
    programCount: src.programCount ?? src.program_count ?? '',
    fileSize: src.fileSize ?? src.file_size ?? '',
    createdTime: src.createdTime ?? src.created_time ?? src.createTime ?? src.create_time ?? ''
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
  detailSourceRow.value = row
  detail.value = normalizePart(row)
  detailOperations.value = []
  detailMaterials.value = []
  detailNcAttachments.value = []
  detailActiveTab.value = 'operation'
  detailPopup.value?.open()
  await loadPartDetail(row)
}

async function loadPartDetail(row = detailSourceRow.value) {
  if (!row?.id) return
  detailLoading.value = true
  try {
    const [partRes, operationRes, materialRes, ncRes] = await Promise.all([
      safeDetailRequest(() => partApi.detail(row.id)),
      safeDetailRequest(() => partApi.operations(row.id)),
      safeDetailRequest(() => partApi.materialRequirements(row.id)),
      safeDetailRequest(() => partApi.ncProgramAttachments(row.id))
    ])
    if (partRes) detail.value = normalizePart(dataOf(partRes))
    detailOperations.value = rowsOf(operationRes).map((item, index) => normalizeOperation(item, index))
    detailMaterials.value = rowsOf(materialRes).map((item) => normalizeMaterialRequirement(item))
    detailNcAttachments.value = rowsOf(ncRes).map((item) => normalizeNcAttachment(item))
    if (!detail.value.processRoute && detailOperations.value.length) {
      detail.value = { ...detail.value, processRoute: detailOperations.value.map((item) => item.operationName).filter(Boolean).join(' -> ') }
    }
  } catch (error) {
    toast.showErrorToast(error.message || '加载零件详情失败')
  } finally {
    detailLoading.value = false
  }
}

function refreshDetail() { loadPartDetail() }
function closeDetail() { detailPopup.value?.close() }
function editFromDetail() { closeDetail(); openForm(detail.value) }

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
function toggleSelection(item) {
  const id = item?.id
  if (id == null || id === '') return
  const value = String(id)
  selectedIds.value = isSelected(item) ? selectedIds.value.filter((itemId) => itemId !== value) : selectedIds.value.concat(value)
}
function toggleSelectAll() { selectedIds.value = allSelected.value ? [] : selectableRows.value.map((item) => String(item.id)) }
function clearSelection() { selectedIds.value = [] }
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

function confirmBatchOutsource() {
  if (!selectedIds.value.length) return toast.showToast('请选择要发送委外的零件')
  uni.showModal({
    title: '发送委外',
    content: `确认将已选 ${selectedIds.value.length} 件零件发送委外吗？`,
    confirmColor: '#2563eb',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await partApi.batchLaunchOutsource(selectedIds.value)
        toast.showSuccessToast('已发送委外')
        clearSelection()
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '发送委外失败')
      }
    }
  })
}

async function openImportPopup() {
  await loadMolds()
  importPopup.value?.open()
}
function closeImportPopup() { if (!importing.value && !exporting.value) importPopup.value?.close() }

function chooseFileCompat(extensions = []) {
  return new Promise((resolve, reject) => {
    const options = { count: 1, extension: extensions, success: (res) => resolve(res.tempFiles?.[0] || { path: res.tempFilePaths?.[0], name: '' }), fail: (error) => reject(new Error(error?.errMsg || '未选择文件')) }
    if (typeof uni.chooseFile === 'function') { uni.chooseFile(options); return }
    if (typeof uni.chooseMessageFile === 'function') { uni.chooseMessageFile({ ...options, type: 'file' }); return }
    reject(new Error('当前端暂不支持文件选择'))
  })
}
function filePathOf(file) { return file?.path || file?.tempFilePath || file?.url || '' }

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
    if (res.tempFilePath) {
      uni.openDocument({ filePath: res.tempFilePath, showMenu: true, fail: () => {} })
    }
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
function operationStatusText(value) {
  const text = displayText(value, '')
  const map = {
    pending: '待加工',
    waiting: '待加工',
    processing: '加工中',
    machining: '加工中',
    completed: '已完成',
    complete: '已完成',
    missing_program: '缺NC程序',
    outsource: '委外中',
    outsourcing: '委外中'
  }
  return map[text] || map[normalizeStatus(text)] || text || '-'
}
function operationStatusClass(status) {
  const text = String(status || '')
  if (['completed', 'complete', '已完成'].includes(text)) return 'status-pill success'
  if (['missing_program', '缺NC程序'].includes(text)) return 'status-pill danger'
  if (['machining', 'processing', 'outsourcing', 'outsource', '加工中', '委外中'].includes(text)) return 'status-pill warning'
  return 'status-pill primary'
}
function requirementCheckText(src = {}) {
  const raw = src.requirementStatus ?? src.requirement_status ?? src.programValidationStatus ?? src.program_validation_status ?? src.validationStatus ?? src.validation_status
  if (raw === undefined || raw === null || raw === '') return ''
  const text = String(raw)
  const map = { ok: '通过', pass: '通过', passed: '通过', missing_program: '缺NC程序', missing: '缺NC程序', not_applicable: '不适用', none: '不适用' }
  return map[text] || text
}
function demandTypeText(value) {
  const text = displayText(value, '')
  const map = {
    standard: '标准需求',
    exclusive: '独占料',
    shared_main: '共料主板',
    shared_board: '共料板',
    steel_requirement: '钢料需求',
    bom: 'BOM需求'
  }
  return map[text] || text || '-'
}
function materialCategoryText(value) {
  const text = displayText(value, '')
  const map = { steel: '钢料', hardware: '五金', auxiliary: '辅料', custom: '项目定制' }
  return map[text] || text || '-'
}
function yesNoText(value) {
  return value === true || value === 1 || value === '1' || value === 'true' || value === 'yes' || value === 'Y' ? '是' : '否'
}
function formatNumber(value) {
  if (value === undefined || value === null || value === '') return ''
  const num = Number(value)
  return Number.isFinite(num) ? num.toFixed(2) : String(value)
}
function operationDetailText(row = {}) {
  return [
    `工序编号：${displayText(row.operationNo)}`,
    `工序名称：${displayText(row.operationName)}`,
    `工时：${displayText(row.hours)}`,
    `预留时间：${displayText(row.reserveHours)}`,
    `面明细：${displayText(row.faceSummary)}`,
    `需求校验：${displayText(row.requirementLabel)}`,
    `工位：${displayText(row.workstation)}`,
    `是否委外：${yesNoText(row.isOutsourceable)}`,
    `说明：${displayText(row.description)}`
  ].join('\n')
}
function operationSupportsFaceDetail(row = {}) {
  return Number(row?.requiresFaceDetail ?? 0) === 1 || Number(row?.supportsFaceDetail ?? 0) === 1 || normalizeFaceRows(row).length > 0
}
function operationEditActionText(row = {}) {
  if (!operationSupportsFaceDetail(row)) return '编辑'
  return normalizeFaceRows(row).length ? '编辑面' : '配置面'
}
function resetOperationEditForm(row = {}) {
  operationEditForm.operationName = row.operationName || ''
  operationEditForm.operationNo = row.operationNo || ''
  operationEditForm.hours = row.hours || ''
  operationEditForm.reserveHours = row.reserveHours || ''
  operationEditForm.description = row.description || ''
}
function openOperationEdit(row = {}) {
  operationEditRow.value = row
  resetOperationEditForm(row)
  operationEditPopup.value?.open()
}
function closeOperationEdit() {
  if (!operationSaving.value) operationEditPopup.value?.close()
}
async function submitOperationEdit() {
  const processId = detail.value.processId
  if (!processId) return toast.showToast('当前零件未绑定工艺路线，无法保存')
  const target = operationEditRow.value
  if (!target) return closeOperationEdit()
  operationSaving.value = true
  try {
    const next = detailOperations.value.map((item) => item === target ? {
      ...item,
      hours: formatNumber(operationEditForm.hours),
      reserveHours: formatNumber(operationEditForm.reserveHours),
      description: operationEditForm.description || ''
    } : item)
    await processApi.updateOperations(processId, buildProcessOperationPayload(next))
    toast.showSuccessToast('保存成功')
    closeOperationEdit()
    await loadPartDetail()
  } catch (error) {
    toast.showErrorToast(error.message || '保存工序失败')
  } finally {
    operationSaving.value = false
  }
}
function showOperationTip(row, action) {
  if (action === 'detail') {
    uni.showModal({ title: '工序详情', content: operationDetailText(row), showCancel: false })
    return
  }
  if (action === 'delete') {
    uni.showModal({
      title: '删除工序',
      content: `确认删除 ${displayText(row.operationName || row.operationNo, '当前工序')} 吗？`,
      confirmColor: '#ef4444',
      success: async (res) => {
        if (!res.confirm) return
        const processId = detail.value.processId
        if (!processId) return toast.showToast('当前零件未绑定工艺路线，无法删除')
        const next = detailOperations.value.filter((item) => item !== row)
        try {
          await processApi.updateOperations(processId, buildProcessOperationPayload(next))
          toast.showSuccessToast('删除成功')
          await loadPartDetail()
        } catch (error) {
          toast.showErrorToast(error.message || '删除工序失败')
        }
      }
    })
    return
  }
  openOperationEdit(row)
}
function buildProcessOperationPayload(operationSource = detailOperations.value) {
  const processId = numericValue(detail.value.processId, undefined)
  return (operationSource || []).map((operation, index) => ({
    processId,
    operationId: numericValue(operation.operationId ?? operation.id, undefined),
    sequence: index + 1,
    hours: numericValue(operation.hours, 0),
    baseHours: numericValue(operation.baseHours, undefined),
    hourFactor: numericValue(operation.hourFactor, undefined),
    reserveHours: numericValue(operation.reserveHours, 0),
    isOutsourceable: numericValue(operation.isOutsourceable, 0),
    workstation: operation.workstation,
    supportsFaceDetail: numericValue(operation.supportsFaceDetail, 0),
    requiresFaceDetail: numericValue(operation.requiresFaceDetail, 0),
    requiresProgramSheet: numericValue(operation.requiresProgramSheet, 0),
    programSheetType: operation.programSheetType,
    programCheckMode: operation.programCheckMode,
    equipmentTypeId: numericValue(operation.equipmentTypeId, undefined),
    description: operation.description,
    faces: normalizeFaceRows(operation).map((face, faceIndex) => ({
      faceCode: face.faceCode,
      faceName: face.faceName || undefined,
      sequence: faceIndex + 1,
      planHours: numericValue(face.planHours, 0),
      basePlanHours: numericValue(face.basePlanHours, undefined),
      hourFactor: numericValue(face.hourFactor, undefined),
      reserveHours: numericValue(face.reserveHours, 0),
      requiresProgramSheet: numericValue(face.requiresProgramSheet, 0),
      programRequirementCode: face.programRequirementCode || face.faceCode,
      remark: face.remark
    }))
  })).filter((item) => item.operationId !== undefined)
}
function showNcAttachments() {
  if (!detailNcAttachments.value.length) {
    toast.showToast('当前零件暂无NC附件')
    return
  }
  const names = detailNcAttachments.value.map((item) => item.fileName).filter(Boolean).slice(0, 6).join('\n')
  uni.showModal({
    title: `NC附件（${detailNcAttachments.value.length}）`,
    content: names || '已获取附件记录',
    showCancel: false
  })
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
.detail-item { min-height:84rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.detail-item.wide { grid-column:1 / span 2; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:800; line-height:1.4; word-break:break-all; }
.part-detail-panel { padding-bottom:calc(24rpx + env(safe-area-inset-bottom)); }
.pc-detail-layout { padding-bottom:20rpx; }
.detail-card { margin-bottom:18rpx; padding:22rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 8rpx 22rpx rgba(15,23,42,.04); box-sizing:border-box; }
.detail-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:18rpx; }
.detail-card-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.25; }
.detail-card-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.4; }
.pc-info-grid { display:grid; grid-template-columns:repeat(2, 1fr); gap:10rpx; }
.pc-info-item { min-height:88rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.pc-info-item.wide { grid-column:1 / span 2; }
.pc-info-item text:first-child { display:block; color:#64748b; font-size:22rpx; line-height:1.25; }
.pc-info-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:850; line-height:1.35; word-break:break-all; }
.progress-card { background:linear-gradient(135deg,#ffffff 0%,#f8fbff 100%); }
.progress-box { display:flex; flex-direction:column; align-items:center; }
.progress-ring { width:190rpx; height:190rpx; margin:4rpx 0 18rpx; padding:14rpx; border-radius:50%; background:#eaf1fb; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.progress-ring-inner { width:100%; height:100%; border-radius:50%; background:#fff; display:flex; flex-direction:column; align-items:center; justify-content:center; box-sizing:border-box; }
.progress-percent { color:#0f172a; font-size:36rpx; font-weight:900; line-height:1; }
.progress-label { margin-top:8rpx; color:#64748b; font-size:21rpx; }
.progress-stats-mobile { width:100%; margin-top:18rpx; display:grid; grid-template-columns:repeat(2, 1fr); gap:12rpx; }
.progress-stats-mobile view { min-height:78rpx; border-radius:16rpx; background:#f8fafc; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.progress-stats-mobile text:first-child { color:#64748b; font-size:22rpx; }
.progress-stats-mobile text:last-child { margin-top:6rpx; color:#2563eb; font-size:30rpx; font-weight:900; }
.detail-tabs { margin:2rpx 0 18rpx; padding:8rpx; border-radius:18rpx; background:#e9eff8; display:flex; align-items:center; }
.detail-tab { flex:1; height:64rpx; margin:0; padding:0; border:0; border-radius:16rpx; background:transparent; color:#475569; font-size:25rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.detail-tab.active { background:#fff; color:#2563eb; box-shadow:0 8rpx 18rpx rgba(15,23,42,.08); }
.tab-count { min-width:34rpx; height:34rpx; margin-left:8rpx; padding:0 8rpx; border-radius:17rpx; background:#dbeafe; color:#2563eb; font-size:20rpx; line-height:34rpx; box-sizing:border-box; }
.detail-head-actions { display:flex; align-items:center; flex-shrink:0; }
.detail-link-btn { min-width:92rpx; height:52rpx; margin:0 0 0 10rpx; padding:0 16rpx; border:2rpx solid #bfdbfe; border-radius:16rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; line-height:50rpx; }
.operation-card,.material-demand-card { margin-top:14rpx; padding:18rpx; border-radius:16rpx; border:2rpx solid #dbeafe; background:#fbfdff; box-sizing:border-box; }
.operation-title-row,.material-demand-head { display:flex; align-items:center; }
.operation-index { width:48rpx; height:48rpx; margin-right:14rpx; border-radius:50%; background:#eff6ff; color:#2563eb; font-size:24rpx; font-weight:900; line-height:48rpx; text-align:center; flex-shrink:0; }
.operation-main,.material-demand-head > view { flex:1; min-width:0; }
.operation-name,.material-demand-title { display:block; color:#0f172a; font-size:28rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.operation-code,.material-demand-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.operation-info-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(2, 1fr); gap:10rpx; }
.operation-info-grid view { min-height:76rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; box-sizing:border-box; }
.operation-info-grid view.wide { grid-column:1 / span 2; }
.operation-info-grid text:first-child { display:block; color:#64748b; font-size:21rpx; }
.operation-info-grid text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:24rpx; font-weight:800; line-height:1.35; word-break:break-all; }
.operation-actions-mobile { margin-top:16rpx; display:flex; justify-content:flex-end; align-items:center; }
.operation-edit-panel { height:76vh; display:flex; flex-direction:column; }
.operation-edit-scroll { flex:1; min-height:0; margin-top:18rpx; }
.operation-edit-grid { display:grid; grid-template-columns:repeat(2, 1fr); column-gap:12rpx; }
.operation-edit-grid .wide { grid-column:1 / span 2; }
.operation-edit-textarea { width:100%; min-height:150rpx; padding:18rpx; border-radius:14rpx; background:#f8fafc; color:#0f172a; font-size:26rpx; line-height:1.45; box-sizing:border-box; }
.face-edit-section { display:flex; flex-direction:column; gap:14rpx; }
.face-edit-tip { display:block; padding:16rpx; border-radius:14rpx; background:#fff7ed; color:#9a3412; font-size:23rpx; line-height:1.45; }
.face-edit-list { display:flex; flex-direction:column; gap:12rpx; }
.face-edit-card { padding:16rpx; border-radius:16rpx; border:2rpx solid #dbeafe; background:#fbfdff; box-sizing:border-box; }
.face-edit-head { display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.face-edit-head text:first-child { color:#0f172a; font-size:27rpx; font-weight:900; }
.face-edit-head text:last-child { padding:6rpx 14rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; }
.detail-empty { min-height:120rpx; border-radius:16rpx; background:#f8fafc; color:#94a3b8; font-size:25rpx; display:flex; align-items:center; justify-content:center; }
.demand-badge { margin-left:12rpx; padding:8rpx 14rpx; border-radius:999rpx; background:#fff7ed; color:#ea580c; font-size:22rpx; font-weight:900; flex-shrink:0; }
</style>
