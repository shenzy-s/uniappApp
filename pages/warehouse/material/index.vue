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
      loading-more-no-more-text="没有更多数据了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">物料管理</text>
              <text class="page-subtitle">同步仓储管理物料台账，查看库存、材质、规格和物料状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ activeTab === 'flow' ? (flowTotal || flowRows.length) : total }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="tab-row">
            <button :class="activeTab === 'stock' ? 'tab-btn active' : 'tab-btn'" @click="switchTab('stock')">物料库存</button>
            <button :class="activeTab === 'flow' ? 'tab-btn active' : 'tab-btn'" @click="switchTab('flow')">物料流水</button>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="activeKeyword"
              class="search-bar"
              radius="18"
              :placeholder="activeTab === 'stock' ? '搜索编号/名称/材质' : '搜索物料/零件'"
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

          <view class="list-head">
            <view>
              <text class="section-title">{{ activeTab === 'stock' ? '物料库存' : '物料流水' }}</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <view v-if="activeTab === 'stock'" class="list-tools">
              <button v-if="canRemove && selectableRows.length" class="select-all-btn" @click="toggleSelectAll">
                <uni-icons v-if="allSelected" type="checkmarkempty" size="15" color="#2563eb" />
                <text>{{ allSelected ? '取消全选' : '全选' }}</text>
              </button>
              <button class="more-btn" @click="openActionSheet">
                <uni-icons type="more-filled" size="20" color="#2563eb" />
              </button>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">{{ activeTab === 'stock' ? '暂无物料' : '暂无物料流水' }}</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else-if="activeTab === 'stock'" class="material-list">
        <view v-for="group in groupedMaterialRows" :key="group.key" class="group-card">
          <button class="group-head" @click="toggleGroup(group.key)">
            <view>
              <text class="group-title">{{ group.title }}</text>
              <text class="group-subtitle">{{ group.totalCount || group.rows.length }} 项物料</text>
            </view>
            <uni-icons :type="expandedGroups[group.key] ? 'up' : 'down'" size="18" color="#64748b" />
          </button>

          <view v-if="expandedGroups[group.key]" class="group-body">
        <view v-for="(item, index) in group.rows" :key="rowKey(item, index)" class="material-card" @click="openRowDetail(item)">
          <view class="material-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="material-main">
              <text class="material-title">{{ materialTitleText(item) }}</text>
              <text class="material-subtitle">{{ displayText(item.materialNo || item.boardPartCode) }} · {{ item.materialCategoryLabel || materialCategoryText(item.materialCategory) }} · {{ demandTypeText(item) }}</text>
            </view>
            <view :class="item.rowType === 'requirement' ? 'status-pill status-warning' : statusClass(item.status)">
              <text>{{ item.rowType === 'requirement' ? '需求' : statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ stockQuantityText(item) }}</text>
              <text class="metric-label">{{ stockMetricLabel(item) }}</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.unit) }}</text>
              <text class="metric-label">单位</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ moneyText(item.unitPrice) }}</text>
              <text class="metric-label">单价</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">模具号</text>
              <text class="info-value">{{ displayText(item.moldNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">零件号</text>
              <text class="info-value">{{ displayText(item.boardPartCode) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">零件名称</text>
              <text class="info-value">{{ displayText(item.boardPartName) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">规格/尺寸</text>
              <text class="info-value">{{ displayText(item.specificationDisplay || item.specification) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.ownershipModeLabel || ownershipModeText(item.ownershipMode) || item.supplierName, item.rowType === 'requirement' ? '钢料需求' : '暂无默认供应商') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openRowDetail(item)">查看</button>
              <button v-if="canEdit && item.rowType !== 'requirement'" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canRemove" class="danger-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
            </view>
          </view>
        </view>
          </view>
        </view>
      </view>

      <view v-else class="flow-list">
        <view v-for="(item, index) in flowRows" :key="flowKey(item, index)" class="flow-card">
          <view class="flow-head">
            <view class="flow-main">
              <text class="flow-title">{{ displayText(item.flowNo) }}</text>
              <text class="flow-subtitle">{{ displayText(item.sourceNo || item.orderNo, '无来源单号') }}</text>
            </view>
            <view :class="item.flowType === 'inbound' ? 'status-pill status-success' : 'status-pill status-warning'">
              <text>{{ flowTypeText(item.flowType) }}</text>
            </view>
          </view>
          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.quantity) }}</text>
              <text class="metric-label">数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.unit) }}</text>
              <text class="metric-label">单位</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ flowTimeText(item.flowTime) }}</text>
              <text class="metric-label">时间</text>
            </view>
          </view>
          <view class="info-grid">
            <view class="info-item wide">
              <text class="info-label">物料/零件</text>
              <text class="info-value">{{ displayText(item.materialNo || item.partNo) }} / {{ displayText(item.materialName || item.partName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">供应商</text>
              <text class="info-value">{{ displayText(item.supplierName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">委外商</text>
              <text class="info-value">{{ displayText(item.outsourceName) }}</text>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd && activeTab === 'stock' && !selectedIds.length" class="add-fab" @click="openForm()">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <view v-if="activeTab === 'stock' && selectedIds.length" class="batch-bar">
      <text>已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选物料</text>
            <text class="popup-subtitle">按物料种类、状态、模具或零件筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <template v-if="activeTab === 'stock'">
        <view class="field-block">
          <text class="label">物料种类</text>
          <uni-data-checkbox v-model="queryForm.materialCategory" mode="button" :localdata="categoryOptions" selected-color="#2f7df6" />
        </view>

        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
        </view>

        <view class="field-block">
          <text class="label">模具/零件</text>
          <uni-easyinput v-model="queryForm.objectKeyword" placeholder="输入模具编号、零件编号或名称" :input-border="false" :styles="inputStyles" />
        </view>
        </template>

        <template v-else>
          <view class="field-block">
            <text class="label">流水类型</text>
            <uni-data-checkbox v-model="flowQueryForm.flowType" mode="button" :localdata="flowTypeOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block">
            <text class="label">出库标志</text>
            <uni-data-checkbox v-model="flowQueryForm.outboundFlag" mode="button" :localdata="outboundFlagOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block">
            <text class="label">来源单号</text>
            <uni-easyinput v-model="flowQueryForm.sourceNo" placeholder="输入发货单号/来源单号" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label">模具号</text>
            <uni-easyinput v-model="flowQueryForm.moldNo" placeholder="输入模具编号" :input-border="false" :styles="inputStyles" />
          </view>
        </template>

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ materialTitleText(detail) }}</text>
            <text class="popup-subtitle">{{ displayText(detail.materialNo || detail.boardPartCode) }} · {{ detail.materialCategoryLabel || materialCategoryText(detail.materialCategory) }} · {{ demandTypeText(detail) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.status)">
            <view class="overview-icon">
              <uni-icons :type="detail.status === 'disabled' ? 'closeempty' : 'checkmarkempty'" size="20" :color="detail.status === 'disabled' ? '#64748b' : '#16a34a'" />
            </view>
            <view class="overview-main">
              <text class="overview-title">{{ statusText(detail.status) }}</text>
              <text class="overview-desc">{{ detail.status === 'disabled' ? displayText(detail.disabledReason, '该物料已停用') : detailOverviewDesc(detail) }}</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-grid">
              <view class="detail-item"><text>物料编号</text><text>{{ displayText(detail.materialNo) }}</text></view>
              <view class="detail-item"><text>材质/名称</text><text>{{ displayText(detail.materialName || detail.materialNo) }}</text></view>
              <view class="detail-item"><text>物料种类</text><text>{{ detail.materialCategoryLabel || materialCategoryText(detail.materialCategory) }}</text></view>
              <view class="detail-item"><text>{{ stockMetricLabel(detail) }}</text><text>{{ stockQuantityText(detail) }} {{ displayText(detail.unit, '') }}</text></view>
              <view class="detail-item"><text>模具号</text><text>{{ displayText(detail.moldNo) }}</text></view>
              <view class="detail-item"><text>零件号</text><text>{{ displayText(detail.boardPartCode) }}</text></view>
              <view class="detail-item"><text>零件名称</text><text>{{ displayText(detail.boardPartName) }}</text></view>
              <view class="detail-item"><text>库存模式</text><text>{{ detail.inventoryModeLabel || inventoryModeText(detail.inventoryMode) }}</text></view>
              <view class="detail-item"><text>归属方式</text><text>{{ detail.ownershipModeLabel || ownershipModeText(detail.ownershipMode) }}</text></view>
            </view>
            <view class="remark-detail">
              <text>规格/尺寸</text>
              <text>{{ displayText(detail.specificationDisplay || detail.specification, '未设置规格') }}</text>
            </view>
            <view class="remark-detail">
              <text>备注</text>
              <text>{{ displayText(detail.remark, '暂无备注') }}</text>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-soft-btn action-btn" @click="editFromDetail">编辑</button>
          <button v-if="canEdit && detail.id" :class="detail.status === 'disabled' ? 'primary-btn action-btn' : 'warning-btn action-btn'" @click="toggleStatus(detail)">
            {{ detail.status === 'disabled' ? '启用' : '停用' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">物料编号、名称、种类和单位为必填项</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label required">物料编号</text>
            <uni-easyinput v-model="form.materialNo" placeholder="请输入物料编号" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label required">材质/名称</text>
            <uni-easyinput v-model="form.materialName" placeholder="请输入物料名称或材质" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label required">物料种类</text>
            <uni-data-checkbox v-model="form.materialCategory" mode="button" :localdata="categoryFormOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block">
            <text class="label required">物料类型</text>
            <uni-data-checkbox v-model="form.materialType" mode="button" :localdata="materialTypeOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label required">库存模式</text>
              <uni-data-select v-model="form.inventoryMode" :localdata="inventoryModeOptions" placeholder="请选择库存模式" />
            </view>
            <view class="field-block">
              <text class="label required">归属方式</text>
              <uni-data-select v-model="form.ownershipMode" :localdata="ownershipModeOptions" placeholder="请选择归属方式" />
            </view>
          </view>
          <view class="field-block">
            <text class="label">尺寸管控</text>
            <uni-data-select v-model="form.dimensionControlMode" :localdata="dimensionControlModeOptions" placeholder="请选择尺寸管控" />
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label">绑定模具</text>
              <uni-data-select v-model="form.moldId" :localdata="moldOptions" placeholder="请选择模具" @change="handleFormMoldChange" />
            </view>
            <view class="field-block">
              <text class="label">绑定零件</text>
              <uni-data-select v-model="form.partId" :localdata="partOptions" placeholder="请选择零件" />
            </view>
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label">是否标准料</text>
              <uni-data-checkbox v-model="form.isStandard" mode="button" :localdata="yesNoOptions" selected-color="#2f7df6" />
            </view>
            <view class="field-block">
              <text class="label">密度</text>
              <uni-easyinput v-model="form.density" type="number" placeholder="0" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-block">
            <text class="label">规格/尺寸</text>
            <uni-easyinput v-model="form.specification" placeholder="请输入规格型号" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label required">单位</text>
              <uni-data-checkbox v-model="form.unit" mode="button" :localdata="unitOptions" selected-color="#2f7df6" />
            </view>
            <view class="field-block">
              <text class="label">库存数量</text>
              <uni-easyinput v-model="form.stockQuantity" type="number" placeholder="0" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label">安全库存</text>
              <uni-easyinput v-model="form.safetyStock" type="number" placeholder="0" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">单价</text>
              <uni-easyinput v-model="form.unitPrice" type="number" placeholder="0" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-block">
            <text class="label">默认供应商</text>
            <uni-data-select v-model="form.supplierId" :localdata="supplierOptions" placeholder="请选择默认供应商" @change="handleDefaultSupplierChange" />
          </view>
          <view class="field-block">
            <text class="label">备注</text>
            <uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" />
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitForm">
            {{ submitting ? '保存中...' : '保存' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="actionPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">物料操作</text>
            <text class="popup-subtitle">同步电脑端物料管理常用操作</text>
          </view>
          <button class="popup-close" @click="closeActionSheet">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="action-grid">
          <button v-if="canAdd" class="action-card" @click="openFormFromAction">
            <uni-icons type="plusempty" size="22" color="#2563eb" />
            <text>新增标准物料</text>
          </button>
          <button v-if="canAdd" class="action-card" @click="openSteelForm">
            <uni-icons type="plusempty" size="22" color="#16a34a" />
            <text>新增钢料</text>
          </button>
          <button v-if="canRemove" class="action-card danger" @click="openCleanup">
            <uni-icons type="trash" size="22" color="#dc2626" />
            <text>脏数据清理</text>
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="steelPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">新增钢料</text>
            <text class="popup-subtitle">同步电脑端新增钢料需求入口</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeSteelForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label required">模具</text>
            <uni-data-select
              v-model="steelForm.moldId"
              :localdata="moldOptions"
              placeholder="请选择模具"
              @change="handleSteelMoldChange"
            />
          </view>
          <view class="field-block">
            <text class="label required">零件</text>
            <uni-data-select
              v-model="steelForm.partId"
              :localdata="partOptions"
              placeholder="请选择零件"
            />
          </view>
          <view class="field-block">
            <text class="label required">材质</text>
            <uni-easyinput v-model="steelForm.materialName" placeholder="请输入钢料材质" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label">长</text>
              <uni-easyinput v-model="steelForm.length" type="number" placeholder="0" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">宽</text>
              <uni-easyinput v-model="steelForm.width" type="number" placeholder="0" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label">厚</text>
              <uni-easyinput v-model="steelForm.height" type="number" placeholder="0" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label required">数量</text>
              <uni-easyinput v-model="steelForm.quantity" type="number" placeholder="1" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-block">
            <text class="label required">单位</text>
            <uni-data-checkbox v-model="steelForm.unit" mode="button" :localdata="steelUnitOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block">
            <text class="label">备注</text>
            <uni-easyinput v-model="steelForm.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" />
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeSteelForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitSteelForm">{{ submitting ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="cleanupPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">脏数据清理</text>
            <text class="popup-subtitle">仅显示可清理的孤儿物料</text>
          </view>
          <button class="popup-close" @click="closeCleanup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view v-if="cleanupLoading" class="mini-empty">正在扫描脏数据...</view>
          <view v-else-if="!cleanupRows.length" class="mini-empty">暂无可清理数据</view>
          <view v-for="item in cleanupRows" :key="item.materialId || item.id" class="cleanup-card">
            <text class="cleanup-title">{{ displayText(item.materialNo || item.materialName) }}</text>
            <text class="cleanup-desc">{{ displayText(item.reason || item.cleanupReason || item.message, '可清理物料') }}</text>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="loadCleanupPreview">重新扫描</button>
          <button class="danger-btn action-btn" :disabled="!cleanupRows.length" @click="confirmCleanup">清理全部</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="confirmPopup" type="center" background-color="transparent">
      <view class="confirm-dialog">
        <text class="confirm-title">{{ confirmState.title }}</text>
        <text class="confirm-desc">{{ confirmState.desc }}</text>
        <view class="confirm-actions">
          <button class="confirm-cancel-btn" @click="closeConfirm">取消</button>
          <button class="confirm-danger-btn" @click="submitConfirm">确认</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { useToast } from '../../../hooks/useToast'
import { authGuard, hasAnyPermission } from '../../../router/guard'
import { warehouseMaterialApi } from '../../../api/warehouse/material'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['system:material:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const actionPopup = ref(null)
const steelPopup = ref(null)
const cleanupPopup = ref(null)
const confirmPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const submitting = ref(false)
const cleanupLoading = ref(false)
const activeTab = ref('stock')
const pagingRows = ref([])
const materialRows = ref([])
const allMaterialRows = ref([])
const requirementRows = ref([])
const stockGroupCounts = ref({})
const flowRows = ref([])
const cleanupRows = ref([])
const moldOptions = ref([])
const partOptions = ref([])
const supplierOptions = ref([])
const selectedIds = ref([])
const total = ref(0)
const flowTotal = ref(0)
const detail = ref({})
const editingId = ref(null)
const expandedGroups = reactive({})

const queryForm = reactive({
  materialKeyword: '',
  objectKeyword: '',
  materialCategory: '',
  status: '',
})

const flowQueryForm = reactive({
  materialKeyword: '',
  flowType: '',
  outboundFlag: '',
  sourceNo: '',
  moldNo: '',
})

const form = reactive(createEmptyForm())
const steelForm = reactive(createSteelForm())
const confirmState = reactive({
  title: '',
  desc: '',
  action: null,
})

const categoryOptions = [
  { text: '全部', value: '' },
  { text: '五金', value: 'hardware_standard' },
  { text: '钢料', value: 'steel_plate' },
]
const categoryFormOptions = categoryOptions.filter((item) => item.value)
const materialTypeOptions = [
  { text: '定制料基础档案', value: 'custom' },
  { text: '标准料', value: 'standard' },
]
const inventoryModeOptions = [
  { text: '按物料管理', value: 'by_material' },
  { text: '按实例管理', value: 'by_instance' },
]
const ownershipModeOptions = [
  { text: '入库后分配', value: 'allocate_after_inbound' },
  { text: '直接归属', value: 'direct_assign' },
]
const dimensionControlModeOptions = [
  { text: '尺寸 + 重量管控', value: 'size_weight' },
  { text: '仅数量管控', value: 'quantity_only' },
  { text: '不管控', value: 'none' },
]
const yesNoOptions = [
  { text: '是', value: 1 },
  { text: '否', value: 0 },
]
const unitOptions = [
  { text: 'KG', value: 'KG' },
  { text: 'PCS', value: 'PCS' },
  { text: 'SET', value: 'SET' },
  { text: 'M', value: 'M' },
  { text: 'L', value: 'L' },
]
const statusOptions = [
  { text: '全部', value: '' },
  { text: '启用', value: 'active' },
  { text: '停用', value: 'disabled' },
]
const flowTypeOptions = [
  { text: '全部', value: '' },
  { text: '入库', value: 'inbound' },
  { text: '出库', value: 'outbound' },
]
const outboundFlagOptions = [
  { text: '全部', value: '' },
  { text: '委外', value: 'outsource' },
]
const steelUnitOptions = [
  { text: 'kg', value: 'kg' },
  { text: '件', value: '件' },
]
const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}

const canAdd = computed(() => hasAnyPermission(['system:material:add']))
const canEdit = computed(() => hasAnyPermission(['system:material:edit']))
const canRemove = computed(() => hasAnyPermission(['system:material:remove']))
const activeKeyword = computed({
  get() {
    return activeTab.value === 'stock' ? queryForm.materialKeyword : flowQueryForm.materialKeyword
  },
  set(value) {
    if (activeTab.value === 'stock') queryForm.materialKeyword = value
    else flowQueryForm.materialKeyword = value
  }
})
const activeFilterCount = computed(() => {
  let count = 0
  if (activeTab.value === 'stock') {
    if (hasText(queryForm.materialKeyword)) count += 1
    if (hasText(queryForm.objectKeyword)) count += 1
    if (hasText(queryForm.materialCategory)) count += 1
    if (hasText(queryForm.status)) count += 1
  } else {
    if (hasText(flowQueryForm.materialKeyword)) count += 1
    if (hasText(flowQueryForm.flowType)) count += 1
    if (hasText(flowQueryForm.outboundFlag)) count += 1
    if (hasText(flowQueryForm.sourceNo)) count += 1
    if (hasText(flowQueryForm.moldNo)) count += 1
  }
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const activeCategoryLabel = computed(() => categoryOptions.find((item) => item.value === queryForm.materialCategory)?.text || '全部')
const listTipText = computed(() => {
  if (activeTab.value === 'flow') return `共 ${flowTotal.value || flowRows.value.length} 条流水`
  return `共 ${total.value || materialRows.value.length} 项，种类：${activeCategoryLabel.value}`
})
const formTitle = computed(() => editingId.value ? '编辑物料' : '新增物料')
const groupedMaterialRows = computed(() => {
  return materialRows.value
})
const selectableRows = computed(() => {
  if (activeTab.value !== 'stock') return []
  return groupedMaterialRows.value.flatMap((group) => {
    if (Array.isArray(group?.rows)) return group.rows
    return group?.id ? [group] : []
  }).filter((item) => item?.id)
})
const allSelected = computed(() => {
  const list = selectableRows.value
  return list.length > 0 && list.every((item) => selectedIds.value.includes(selectionKey(item)))
})
const showEmpty = computed(() => {
  if (!loaded.value || loading.value) return false
  return activeTab.value === 'stock' ? materialRows.value.length === 0 : flowRows.value.length === 0
})

function createEmptyForm() {
  return {
    id: undefined,
    materialNo: '',
    materialName: '',
    materialCategory: 'hardware_standard',
    materialType: 'custom',
    category: '',
    inventoryMode: 'by_material',
    ownershipMode: 'allocate_after_inbound',
    dimensionControlMode: 'size_weight',
    moldId: '',
    partId: '',
    isStandard: 1,
    density: '',
    specification: '',
    unit: 'PCS',
    unitPrice: '',
    stockQuantity: '0',
    safetyStock: '0',
    supplierId: '',
    supplierName: '',
    status: 'active',
    remark: '',
  }
}

function createSteelForm() {
  return {
    scopeType: 'part',
    materialCategory: 'steel_plate',
    moldId: '',
    partId: '',
    materialName: '',
    length: '',
    width: '',
    height: '',
    quantity: '1',
    unit: 'kg',
    remark: '',
  }
}

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function hasText(value) {
  return trimText(value).length > 0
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

function moneyText(value) {
  return numberValue(value).toFixed(2).replace(/\.?0+$/, '') || '0'
}

function normalizeCodeText(value) {
  return trimText(value).toUpperCase()
}

function containsKeyword(values, keyword) {
  const text = trimText(keyword).toLowerCase()
  if (!text) return true
  return values.filter(Boolean).some((value) => String(value).toLowerCase().includes(text))
}

function firstValue(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== '')
}

function mergeFilledRow(base = {}, patch = {}) {
  const merged = { ...base }
  Object.entries(patch || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      merged[key] = value
    }
  })
  return merged
}

const MATERIAL_CATEGORY_LABELS = {
  hardware_standard: '五金',
  hardware: '五金',
  steel_plate: '钢料',
  steel: '钢料',
  auxiliary: '辅料',
  project_custom: '项目定制',
  outsource_supply: '委外供料',
  mold: '模具',
  trial_material: '试模料',
  fixed_asset: '固定资产',
  office_supply: '办公用品',
  service: '服务',
  misc: '杂项',
  packaging_material: '包装物料',
  other: '其他',
}

const INVENTORY_MODE_LABELS = {
  by_instance: '按实例',
  by_material: '按物料',
}

const OWNERSHIP_MODE_LABELS = {
  direct_assign: '直接归属',
  allocate_after_inbound: '入库后分配',
}

function normalizeMaterialCategory(value, fallback = 'hardware_standard') {
  const raw = trimText(value)
  const lowered = raw.toLowerCase()
  if (!raw) return fallback
  if (MATERIAL_CATEGORY_LABELS[lowered]) return lowered
  if (raw.includes('钢')) return 'steel_plate'
  if (raw.includes('五金')) return 'hardware_standard'
  if (raw.includes('辅')) return 'auxiliary'
  if (raw.includes('项目')) return 'project_custom'
  if (raw.includes('委外')) return 'outsource_supply'
  if (raw.includes('模具')) return 'mold'
  if (raw.includes('试模')) return 'trial_material'
  if (raw.includes('固定资产')) return 'fixed_asset'
  if (raw.includes('办公')) return 'office_supply'
  if (raw.includes('服务')) return 'service'
  if (raw.includes('包装')) return 'packaging_material'
  return raw || fallback
}

function normalizeInventoryMode(value, materialCategory) {
  const raw = trimText(value)
  if (INVENTORY_MODE_LABELS[raw]) return raw
  if (raw.includes('实例')) return 'by_instance'
  if (raw.includes('物料')) return 'by_material'
  return normalizeMaterialCategory(materialCategory) === 'steel_plate' ? 'by_instance' : 'by_material'
}

function normalizeOwnershipMode(value, materialCategory) {
  const raw = trimText(value)
  if (OWNERSHIP_MODE_LABELS[raw]) return raw
  if (raw.includes('直接')) return 'direct_assign'
  if (raw.includes('分配')) return 'allocate_after_inbound'
  return normalizeMaterialCategory(materialCategory) === 'steel_plate' ? 'direct_assign' : 'allocate_after_inbound'
}

function formatSpecificationDisplay(row = {}) {
  const specification = firstValue(row.specificationDisplay, row.specification_display, row.specification)
  if (specification) return specification
  const length = firstValue(row.length, row.materialLength, row.material_length)
  const width = firstValue(row.width, row.materialWidth, row.material_width)
  const height = firstValue(row.height, row.materialHeight, row.material_height)
  return [length, width, height].filter((value) => value !== undefined && value !== null && value !== '').join(' * ')
}

function normalizeMaterial(row = {}) {
  const materialCategory = normalizeMaterialCategory(firstValue(row.materialCategory, row.material_category, row.category))
  const inventoryMode = normalizeInventoryMode(firstValue(row.inventoryMode, row.inventory_mode), materialCategory)
  const ownershipMode = normalizeOwnershipMode(firstValue(row.ownershipMode, row.ownership_mode), materialCategory)
  const stockQuantity = firstValue(row.stockQuantity, row.stock_quantity, 0)
  const stockOrWeightDisplay = firstValue(row.stockOrWeightDisplay, row.stock_or_weight_display, stockQuantity)
  return {
    ...row,
    rowType: 'material',
    id: row.id,
    moldId: row.moldId ?? row.mold_id,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
    materialCategory,
    materialCategoryLabel: firstValue(row.materialCategoryLabel, row.material_category_label, MATERIAL_CATEGORY_LABELS[materialCategory], row.category),
    materialType: row.materialType ?? row.material_type,
    dimensionControlMode: row.dimensionControlMode ?? row.dimension_control_mode ?? 'size_weight',
    isStandard: row.isStandard ?? row.is_standard ?? 1,
    density: row.density,
    inventoryMode,
    inventoryModeLabel: firstValue(row.inventoryModeLabel, row.inventory_mode_label, INVENTORY_MODE_LABELS[inventoryMode]),
    ownershipMode,
    ownershipModeLabel: firstValue(row.ownershipModeLabel, row.ownership_mode_label, OWNERSHIP_MODE_LABELS[ownershipMode]),
    specification: firstValue(row.specification, row.specificationDisplay, row.specification_display),
    specificationDisplay: formatSpecificationDisplay(row),
    unit: row.unit,
    unitPrice: row.unitPrice ?? row.unit_price ?? 0,
    stockQuantity,
    stockOrWeightDisplay,
    quantityText: firstValue(row.quantityText, row.quantity_text, stockQuantity),
    safetyStock: row.safetyStock ?? row.safety_stock ?? 0,
    supplierName: row.supplierName ?? row.supplier_name,
    supplierId: row.supplierId ?? row.supplier_id,
    moldNo: row.moldNo ?? row.mold_no,
    moldName: row.moldName ?? row.mold_name,
    partId: row.partId ?? row.part_id,
    boardPartCode: row.boardPartCode ?? row.board_part_code,
    boardPartName: row.boardPartName ?? row.board_part_name,
    scopeType: row.scopeType ?? row.scope_type,
    sharedGroupCode: row.sharedGroupCode ?? row.shared_group_code,
    sharedBoardPartCode: row.sharedBoardPartCode ?? row.shared_board_part_code,
    createdAt: row.createdAt ?? row.created_at,
    disabledReason: row.disabledReason ?? row.disabled_reason,
    status: row.status || 'active',
    statusLabel: firstValue(row.statusLabel, row.status_label, row.status === 'disabled' ? '停用' : '启用'),
    remark: row.remark,
  }
}

function normalizeRequirement(row = {}) {
  const materialCategory = normalizeMaterialCategory(firstValue(row.materialCategory, row.material_category, 'steel_plate'), 'steel_plate')
  const quantity = firstValue(row.quantity, row.requiredQuantity, row.required_quantity, 0)
  const weight = firstValue(row.weight, row.stockOrWeightDisplay, row.stock_or_weight_display)
  const stockOrWeightDisplay = firstValue(row.stockOrWeightDisplay, row.stock_or_weight_display, weight, quantity)
  const specification = formatSpecificationDisplay(row)
  return {
    ...row,
    rowType: 'requirement',
    id: row.id ?? row.materialRequirementId ?? row.material_requirement_id,
    moldId: row.moldId ?? row.mold_id,
    partId: row.partId ?? row.part_id,
    moldNo: row.moldNo ?? row.mold_no,
    moldName: row.moldName ?? row.mold_name,
    boardPartCode: row.boardPartCode ?? row.board_part_code ?? row.partNo ?? row.part_no,
    boardPartName: row.boardPartName ?? row.board_part_name ?? row.partName ?? row.part_name,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
    materialCategory,
    materialCategoryLabel: firstValue(row.materialCategoryLabel, row.material_category_label, MATERIAL_CATEGORY_LABELS[materialCategory], '钢料'),
    materialType: 'custom',
    inventoryMode: 'by_instance',
    inventoryModeLabel: INVENTORY_MODE_LABELS.by_instance,
    ownershipMode: 'direct_assign',
    ownershipModeLabel: OWNERSHIP_MODE_LABELS.direct_assign,
    scopeType: row.scopeType ?? row.scope_type,
    scopeTypeLabel: row.scopeTypeLabel ?? row.scope_type_label,
    sharedGroupCode: row.sharedGroupCode ?? row.shared_group_code,
    sharedBoardPartCode: row.sharedBoardPartCode ?? row.shared_board_part_code,
    specification: firstValue(row.specification, specification),
    specificationDisplay: firstValue(row.specificationDisplay, row.specification_display, row.specification, specification),
    quantity,
    stockQuantity: firstValue(row.stockQuantity, row.stock_quantity, quantity),
    stockOrWeightDisplay,
    quantityText: quantity,
    weight,
    unitPrice: row.unitPrice ?? row.unit_price ?? 0,
    unit: row.unit ?? 'PCS',
    supplierName: row.supplierName ?? row.supplier_name,
    createdAt: row.createdAt ?? row.created_at,
    remark: row.remark,
  }
}

function normalizeFlow(row = {}) {
  return {
    ...row,
    id: row.id,
    flowNo: row.flowNo ?? row.flow_no,
    flowType: row.flowType ?? row.flow_type,
    businessTypeLabel: row.businessTypeLabel ?? row.business_type_label,
    outboundFlag: row.outboundFlag ?? row.outbound_flag,
    outboundFlagLabel: row.outboundFlagLabel ?? row.outbound_flag_label,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
    partNo: row.partNo ?? row.part_no,
    partName: row.partName ?? row.part_name,
    specification: row.specification,
    quantity: row.quantity ?? 0,
    unit: row.unit,
    supplierName: row.supplierName ?? row.supplier_name,
    outsourceName: row.outsourceName ?? row.outsource_name,
    sourceNo: row.sourceNo ?? row.source_no,
    orderNo: row.orderNo ?? row.order_no,
    moldNo: row.moldNo ?? row.mold_no,
    flowTime: row.flowTime ?? row.flow_time,
    remark: row.remark,
  }
}

function normalizeCleanupRow(row = {}) {
  return {
    ...row,
    id: row.id,
    materialId: row.materialId ?? row.material_id ?? row.id,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
    reason: row.reason,
  }
}

function mapSelectorOptions(rows = [], type = 'mold') {
  return rows.map((item) => {
    const value = item.id ?? item.moldId ?? item.partId
    const code = type === 'mold'
      ? (item.moldNo ?? item.mold_no ?? item.moldCode ?? item.mold_code)
      : (item.partNo ?? item.part_no ?? item.boardPartCode ?? item.board_part_code)
    const name = type === 'mold'
      ? (item.moldName ?? item.mold_name)
      : (item.partName ?? item.part_name ?? item.boardPartName ?? item.board_part_name)
    return {
      value,
      text: [code, name].filter(Boolean).join(' / ') || String(value || ''),
    }
  }).filter((item) => item.value !== undefined && item.value !== null && item.text)
}

function getSharedBoardPartCode(row = {}) {
  return row.sharedBoardPartCode || row.sharedGroupCode || ''
}

function resolveDemandTypeValue(row = {}) {
  if (row.rowType === 'requirement') {
    if (row.scopeType === 'shared_group') {
      return isSharedFollowerByCode(row) ? 'shared_group' : 'shared_master'
    }
    return 'part'
  }
  if (row.materialCategory === 'steel_plate' && row.scopeType === 'shared_group') {
    return isSharedFollowerByCode(row) ? 'shared_group' : 'shared_master'
  }
  if (row.materialCategory === 'steel_plate') {
    return row.partId ? 'part' : 'shared_group'
  }
  return 'standard'
}

function isSharedFollowerByCode(row = {}) {
  const currentPartCode = normalizeCodeText(row.boardPartCode)
  const sharedBoardCode = normalizeCodeText(getSharedBoardPartCode(row))
  return Boolean(currentPartCode && sharedBoardCode && currentPartCode !== sharedBoardCode)
}

function isSharedFollowerRow(row = {}) {
  return row.scopeType === 'shared_group' && isSharedFollowerByCode(row)
}

function demandTypeText(row = {}) {
  const value = resolveDemandTypeValue(row)
  if (value === 'standard') return '标准需求'
  if (value === 'shared_master') return '主板'
  if (value === 'shared_group') return '共料板'
  return '独占料'
}

function requirementRelationMap(rows = []) {
  const byPart = new Map()
  const byLinkedPart = new Map()
  rows.forEach((item) => {
    const partId = item.partId
    const partCode = item.boardPartCode
    const key = partId ? `id:${partId}` : partCode ? `code:${partCode}` : ''
    if (key && (item.scopeType === 'shared_group' || !byPart.has(key))) byPart.set(key, item)
    if (item.scopeType === 'shared_group') {
      const linkedParts = Array.isArray(item.linkedParts) ? item.linkedParts : Array.isArray(item.linked_parts) ? item.linked_parts : []
      linkedParts.forEach((linked) => {
        const linkedPartId = linked.partId ?? linked.part_id ?? linked.id
        const linkedPartCode = linked.partNo ?? linked.part_no ?? linked.sourcePartCode ?? linked.source_part_code
        if (linkedPartId) byLinkedPart.set(`id:${linkedPartId}`, item)
        if (linkedPartCode) byLinkedPart.set(`code:${normalizeCodeText(linkedPartCode)}`, item)
      })
    }
  })
  return { byPart, byLinkedPart }
}

function applyRequirementRelationToMaterial(row = {}, relation = {}) {
  const partId = row.partId
  const partCode = row.boardPartCode
  const requirement = relation.byLinkedPart?.get(partId ? `id:${partId}` : '')
    || relation.byLinkedPart?.get(partCode ? `code:${normalizeCodeText(partCode)}` : '')
    || relation.byPart?.get(partId ? `id:${partId}` : '')
    || relation.byPart?.get(partCode ? `code:${partCode}` : '')
  if (!requirement) return row
  return {
    ...row,
    scopeType: requirement.scopeType ?? row.scopeType,
    sharedGroupCode: requirement.sharedGroupCode ?? row.sharedGroupCode,
    sharedBoardPartCode: requirement.boardPartCode ?? row.sharedBoardPartCode,
  }
}

function filterStockRows(rows = []) {
  return rows.filter((row) => {
    if (isSharedFollowerRow(row)) return false
    if (hasText(queryForm.materialCategory) && row.materialCategory !== queryForm.materialCategory) return false
    if (hasText(queryForm.status) && row.rowType === 'material' && row.status !== queryForm.status) return false
    if (!containsKeyword([row.moldNo, row.moldName, row.boardPartCode, row.boardPartName], queryForm.objectKeyword)) return false
    if (!containsKeyword([row.materialNo, row.materialName, row.specification, row.specificationDisplay], queryForm.materialKeyword)) return false
    return true
  })
}

function buildStockGroupCounts(rows = []) {
  return rows.reduce((result, row) => {
    const key = row.moldNo || 'shared'
    result[key] = (result[key] || 0) + 1
    return result
  }, {})
}

function buildStockGroups(rows = []) {
  const groups = new Map()
  rows.forEach((row) => {
    const key = row.moldNo || 'shared'
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        title: row.moldNo ? `模具 ${row.moldNo}` : '通用/未绑定模具',
        totalCount: 0,
        rows: [],
      })
    }
    const group = groups.get(key)
    group.rows.push(row)
    group.totalCount += 1
  })
  return Array.from(groups.values())
}

function sortStockRows(rows = []) {
  return [...rows].sort((left, right) => {
    const leftTime = left.createdAt ? new Date(left.createdAt).getTime() : 0
    const rightTime = right.createdAt ? new Date(right.createdAt).getTime() : 0
    if (leftTime !== rightTime) return rightTime - leftTime
    return Number(right.id || 0) - Number(left.id || 0)
  })
}

function paginateRows(rows = [], pageNo = 1, pageSize = PAGE_SIZE) {
  const end = Math.max(pageNo, 1) * pageSize
  return rows.slice(0, end)
}

function pageSliceRows(rows = [], pageNo = 1, pageSize = PAGE_SIZE) {
  const start = (Math.max(pageNo, 1) - 1) * pageSize
  return rows.slice(start, start + pageSize)
}

function materialCategoryText(value) {
  const normalized = normalizeMaterialCategory(value, '')
  return MATERIAL_CATEGORY_LABELS[normalized] || displayText(value, '未分类')
}

function statusText(value) {
  return value === 'disabled' ? '停用' : '启用'
}

function statusClass(value) {
  return value === 'disabled' ? 'status-pill status-muted' : 'status-pill status-success'
}

function overviewClass(value) {
  return value === 'disabled' ? 'overview-card status-muted' : 'overview-card status-success'
}

function inventoryModeText(value) {
  const normalized = normalizeInventoryMode(value)
  return INVENTORY_MODE_LABELS[normalized] || displayText(value)
}

function ownershipModeText(value) {
  const normalized = normalizeOwnershipMode(value)
  return OWNERSHIP_MODE_LABELS[normalized] || displayText(value)
}

function materialTitleText(row = {}) {
  return displayText(row.materialName || row.materialNo || row.boardPartName || row.boardPartCode, '物料详情')
}

function stockQuantityText(row = {}) {
  const value = firstValue(row.stockOrWeightDisplay, row.stock_or_weight_display, row.stockQuantity, row.stock_quantity, row.quantityText, row.quantity_text, row.quantity)
  if (value === undefined || value === null || value === '') return '-'
  const numericValue = Number(value)
  return Number.isFinite(numericValue) ? numberText(numericValue) : displayText(value)
}

function stockMetricLabel(row = {}) {
  if (row.rowType === 'requirement') {
    return row.weight !== undefined && row.weight !== null && row.weight !== '' ? '需求重量' : '需求数量'
  }
  if (row.materialCategory === 'steel_plate' && resolveDemandTypeValue(row) !== 'standard') {
    return '库存/重量'
  }
  return '库存数量'
}

function detailOverviewDesc(row = {}) {
  if (row.rowType === 'requirement') return '该钢料需求用于采购、入库和后续领用'
  return '该物料可参与采购、入库和出库'
}

function rowKey(item, index) {
  return item.treeKey || item.id || item.materialNo || String(index)
}

function flowKey(item, index) {
  return item.id || item.flowNo || String(index)
}

function flowTypeText(value) {
  if (value === 'inbound') return '入库'
  if (value === 'outbound') return '出库'
  return displayText(value)
}

function flowTimeText(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(0, 16) : '-'
}

function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  if (hasText(queryForm.materialKeyword)) query.materialKeyword = trimText(queryForm.materialKeyword)
  if (hasText(queryForm.objectKeyword)) query.objectKeyword = trimText(queryForm.objectKeyword)
  if (hasText(queryForm.materialCategory)) query.materialCategory = queryForm.materialCategory
  if (hasText(queryForm.status)) query.status = queryForm.status
  return query
}

function buildFullStockQuery() {
  const query = { pageNum: 1, pageSize: 1000 }
  if (hasText(queryForm.materialCategory)) query.materialCategory = queryForm.materialCategory
  if (hasText(queryForm.status)) query.status = queryForm.status
  return query
}

function buildFlowQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  if (hasText(flowQueryForm.materialKeyword)) query.materialKeyword = trimText(flowQueryForm.materialKeyword)
  if (hasText(flowQueryForm.flowType)) query.flowType = flowQueryForm.flowType
  if (hasText(flowQueryForm.outboundFlag)) query.outboundFlag = flowQueryForm.outboundFlag
  if (hasText(flowQueryForm.sourceNo)) query.sourceNo = trimText(flowQueryForm.sourceNo)
  if (hasText(flowQueryForm.moldNo)) query.moldNo = trimText(flowQueryForm.moldNo)
  return query
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  if (activeTab.value === 'flow') {
    await queryFlowRows(pageNo, pageSize)
    return
  }
  loading.value = true
  try {
    const [materialResponse, requirementResponse] = await Promise.all([
      warehouseMaterialApi.list(buildFullStockQuery()),
      warehouseMaterialApi.listRequirements({
        materialCategory: hasText(queryForm.materialCategory) ? queryForm.materialCategory : undefined,
        scopeType: undefined,
      }),
    ])
    if (materialResponse.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(materialResponse.message || '加载物料失败')
      toast.showErrorToast(materialResponse.message || '加载物料失败')
      return
    }
    if (requirementResponse.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(requirementResponse.message || '加载钢料需求失败')
      toast.showErrorToast(requirementResponse.message || '加载钢料需求失败')
      return
    }
    const materials = (Array.isArray(materialResponse.rows) ? materialResponse.rows : []).map(normalizeMaterial)
    const requirements = (Array.isArray(requirementResponse.data) ? requirementResponse.data : []).map(normalizeRequirement)
    allMaterialRows.value = materials
    requirementRows.value = requirements
    const relation = requirementRelationMap(requirements)
    const mergedRows = sortStockRows([
      ...materials.map((row) => applyRequirementRelationToMaterial(row, relation)),
    ])
    const filteredRows = filterStockRows(mergedRows)
    stockGroupCounts.value = buildStockGroupCounts(filteredRows)
    const groups = buildStockGroups(filteredRows)
    const rows = paginateRows(groups, pageNo, pageSize)
    const pageRows = pageSliceRows(groups, pageNo, pageSize)
    total.value = filteredRows.length
    loaded.value = true
    completePaging(rows, groups.length, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载物料失败')
    toast.showErrorToast(error?.message || '加载物料失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize, pageList = list) {
  materialRows.value = list
  list.forEach((group) => {
    if (expandedGroups[group.key] === undefined) expandedGroups[group.key] = true
  })
  const noMore = list.length >= totalCount || list.length < pageSize
  if (paging.value?.completeByNoMore) {
    paging.value.completeByNoMore(pageList, noMore)
    return
  }
  paging.value?.completeByTotal?.(pageList, totalCount)
}

async function queryFlowRows(pageNo = 1, pageSize = PAGE_SIZE) {
  loading.value = true
  try {
    const response = await warehouseMaterialApi.listFlows(buildFlowQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载物料流水失败')
      toast.showErrorToast(response.message || '加载物料流水失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeFlow)
    flowTotal.value = Number(response.total ?? pageRows.length) || 0
    const rows = pageNo === 1 ? pageRows : [...flowRows.value, ...pageRows]
    loaded.value = true
    completeFlowPaging(rows, flowTotal.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载物料流水失败')
    toast.showErrorToast(error?.message || '加载物料流水失败')
  } finally {
    loading.value = false
  }
}

function completeFlowPaging(list, totalCount, pageSize, pageList = list) {
  flowRows.value = list
  const noMore = list.length >= totalCount || list.length < pageSize
  if (paging.value?.completeByNoMore) {
    paging.value.completeByNoMore(pageList, noMore)
    return
  }
  paging.value?.completeByTotal?.(pageList, totalCount)
}

function completePagingError(message) {
  pagingRows.value = []
  if (activeTab.value === 'flow') {
    flowRows.value = []
    flowTotal.value = 0
  } else {
    materialRows.value = []
    allMaterialRows.value = []
    requirementRows.value = []
    stockGroupCounts.value = {}
    total.value = 0
  }
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryRows()
}

function handleSearch() {
  closeFilter()
  refreshList()
}

function openFilter() {
  filterVisible.value = true
  filterPopup.value?.open?.('bottom')
}

function closeFilter() {
  filterVisible.value = false
  filterPopup.value?.close?.()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event?.show)
}

function confirmFilter() {
  closeFilter()
  refreshList()
}

function resetFilter() {
  if (activeTab.value === 'flow') {
    flowQueryForm.materialKeyword = ''
    flowQueryForm.flowType = ''
    flowQueryForm.outboundFlag = ''
    flowQueryForm.sourceNo = ''
    flowQueryForm.moldNo = ''
  } else {
    queryForm.materialKeyword = ''
    queryForm.objectKeyword = ''
    queryForm.materialCategory = ''
    queryForm.status = ''
  }
  closeFilter()
  refreshList()
}

function switchTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  loaded.value = false
  selectedIds.value = []
  pagingRows.value = []
  closeFilter()
  nextTick(refreshList)
}

function toggleGroup(key) {
  expandedGroups[key] = !expandedGroups[key]
}

function isSelected(item = {}) {
  return selectedIds.value.includes(selectionKey(item))
}

function toggleSelection(item = {}) {
  if (!item.id) return
  const key = selectionKey(item)
  selectedIds.value = isSelected(item)
    ? selectedIds.value.filter((id) => id !== key)
    : [...selectedIds.value, key]
}

function toggleSelectAll() {
  const keys = selectableRows.value.map((item) => selectionKey(item))
  if (!keys.length) return
  if (allSelected.value) {
    selectedIds.value = selectedIds.value.filter((id) => !keys.includes(id))
    return
  }
  selectedIds.value = Array.from(new Set([...selectedIds.value, ...keys]))
}

function clearSelection() {
  selectedIds.value = []
}

function openConfirm(title, desc, action) {
  confirmState.title = title
  confirmState.desc = desc
  confirmState.action = action
  confirmPopup.value?.open?.('center')
}

function closeConfirm() {
  confirmPopup.value?.close?.()
  confirmState.action = null
}

async function submitConfirm() {
  const action = confirmState.action
  if (!action || submitting.value) return
  submitting.value = true
  try {
    await action()
    closeConfirm()
  } finally {
    submitting.value = false
  }
}

function confirmDelete(item = {}) {
  if (!item.id) return
  openConfirm(
    '删除物料',
    `确认删除“${displayText(item.materialNo || item.materialName)}”吗？删除后不可恢复。`,
    async () => {
      const response = item.rowType === 'requirement'
        ? await warehouseMaterialApi.removeRequirements(String(item.id))
        : await warehouseMaterialApi.remove(String(item.id))
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '删除物料失败')
        return
      }
      toast.showSuccessToast('物料已删除')
      selectedIds.value = selectedIds.value.filter((id) => id !== selectionKey(item))
      refreshList()
    }
  )
}

function confirmBatchDelete() {
  if (!selectedIds.value.length) return
  const ids = selectedIds.value.slice()
  openConfirm(
    '批量删除物料',
    `确认删除已选 ${ids.length} 项物料吗？删除后不可恢复。`,
    async () => {
      const materialIds = ids.filter((id) => id.startsWith('material:')).map((id) => id.replace('material:', ''))
      const requirementIds = ids.filter((id) => id.startsWith('requirement:')).map((id) => id.replace('requirement:', ''))
      const responses = []
      if (materialIds.length) responses.push(await warehouseMaterialApi.remove(materialIds.join(',')))
      if (requirementIds.length) responses.push(await warehouseMaterialApi.removeRequirements(requirementIds.join(',')))
      const failed = responses.find((response) => response.code !== API_CODE_SUCCESS)
      if (failed) {
        toast.showErrorToast(failed.message || '批量删除失败')
        return
      }
      toast.showSuccessToast('已批量删除')
      clearSelection()
      refreshList()
    }
  )
}

function selectionKey(item = {}) {
  return `${item.rowType || 'material'}:${item.id}`
}

function openRowDetail(row = {}) {
  if (row.rowType === 'requirement') {
    detail.value = normalizeMaterial(row)
    detailPopup.value?.open?.('bottom')
    return
  }
  openDetail(row)
}

async function openDetail(row = {}) {
  const normalized = normalizeMaterial(row)
  detail.value = normalized
  detailPopup.value?.open?.('bottom')
  if (!normalized.id) return
  const response = await warehouseMaterialApi.detail(normalized.id)
  if (response.code === API_CODE_SUCCESS && response.data) {
    detail.value = normalizeMaterial(mergeFilledRow(normalized, response.data))
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) detail.value = {}
}

function assignForm(row = {}) {
  const normalized = normalizeMaterial(row)
  Object.assign(form, {
    id: normalized.id,
    materialNo: normalized.materialNo || '',
    materialName: normalized.materialName || '',
    materialCategory: normalized.materialCategory || 'hardware_standard',
    materialType: normalized.materialType || 'custom',
    category: normalized.category || '',
    inventoryMode: normalized.inventoryMode || 'by_material',
    ownershipMode: normalized.ownershipMode || 'allocate_after_inbound',
    dimensionControlMode: normalized.dimensionControlMode || 'size_weight',
    moldId: normalized.moldId || '',
    partId: normalized.partId || '',
    isStandard: Number(normalized.isStandard ?? 1),
    density: String(normalized.density ?? ''),
    specification: normalized.specification || '',
    unit: normalized.unit || 'PCS',
    unitPrice: String(normalized.unitPrice ?? ''),
    stockQuantity: String(normalized.stockQuantity ?? '0'),
    safetyStock: String(normalized.safetyStock ?? '0'),
    supplierId: normalized.supplierId || '',
    supplierName: normalized.supplierName || '',
    status: normalized.status || 'active',
    remark: normalized.remark || '',
  })
}

function resetForm() {
  Object.assign(form, createEmptyForm())
}

async function openForm(row) {
  if (row) {
    editingId.value = row.id
    assignForm(row)
  } else {
    editingId.value = null
    resetForm()
  }
  await Promise.all([loadMoldOptions(), loadSupplierOptions()])
  if (form.moldId) await loadPartOptions(form.moldId)
  formPopup.value?.open?.('bottom')
}

function closeForm() {
  if (submitting.value) return
  formPopup.value?.close?.()
}

function editFromDetail() {
  const row = detail.value
  closeDetail()
  openForm(row)
}

async function submitForm() {
  if (!hasText(form.materialNo) || !hasText(form.materialName) || !hasText(form.materialCategory) || !hasText(form.materialType) || !hasText(form.inventoryMode) || !hasText(form.ownershipMode) || !hasText(form.unit)) {
    toast.showToast('请先填写物料编号、名称、分类、类型、库存模式、归属方式和单位')
    return
  }
  submitting.value = true
  try {
    const payload = {
      ...form,
      unitPrice: numberValue(form.unitPrice),
      stockQuantity: numberValue(form.stockQuantity),
      safetyStock: numberValue(form.safetyStock),
      density: form.density === '' ? undefined : numberValue(form.density),
      isStandard: Number(form.isStandard ?? 0),
      moldId: form.moldId || undefined,
      partId: form.partId || undefined,
      supplierId: form.supplierId || undefined,
      supplierName: form.supplierName || undefined,
    }
    const response = editingId.value ? await warehouseMaterialApi.update(payload) : await warehouseMaterialApi.add(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '保存物料失败')
      return
    }
    toast.showSuccessToast(editingId.value ? '物料已修改' : '物料已新增')
    formPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}

async function toggleStatus(row = {}) {
  if (!row.id) return
  const response = row.status === 'disabled'
    ? await warehouseMaterialApi.enable(row.id)
    : await warehouseMaterialApi.disable(row.id, '手机端停用')
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '操作失败')
    return
  }
  toast.showSuccessToast(row.status === 'disabled' ? '已启用' : '已停用')
  closeDetail()
  refreshList()
}

function openActionSheet() {
  actionPopup.value?.open?.('bottom')
}

function closeActionSheet() {
  actionPopup.value?.close?.()
}

function openFormFromAction() {
  closeActionSheet()
  openForm()
}

function resetSteelForm() {
  Object.assign(steelForm, createSteelForm())
  partOptions.value = []
}

async function loadMoldOptions() {
  if (moldOptions.value.length) return
  const response = await warehouseMaterialApi.listMolds({ pageNum: 1, pageSize: 1000 })
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载模具失败')
    return
  }
  moldOptions.value = mapSelectorOptions(response.rows || [], 'mold')
}

async function loadPartOptions(moldId) {
  if (!moldId) {
    partOptions.value = []
    return
  }
  const response = await warehouseMaterialApi.listParts({ pageNum: 1, pageSize: 1000, moldId })
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载零件失败')
    partOptions.value = []
    return
  }
  partOptions.value = mapSelectorOptions(response.rows || [], 'part')
}

async function loadSupplierOptions() {
  if (supplierOptions.value.length) return
  const response = await warehouseMaterialApi.listSupplierPartnerOptions()
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载默认供应商失败')
    return
  }
  const rows = Array.isArray(response.data) ? response.data : Array.isArray(response.rows) ? response.rows : []
  supplierOptions.value = rows.map((item) => {
    const value = item.id ?? item.supplierId ?? item.supplier_id
    const name = item.partnerName ?? item.partner_name ?? item.supplierName ?? item.supplier_name ?? item.name
    return { value, text: displayText(name, String(value || '')) }
  }).filter((item) => item.value !== undefined && item.value !== null && item.text)
}

async function handleFormMoldChange(value) {
  form.partId = ''
  await loadPartOptions(value)
}

function handleDefaultSupplierChange(value) {
  const supplier = supplierOptions.value.find((item) => String(item.value) === String(value))
  form.supplierName = supplier?.text || ''
}

async function handleSteelMoldChange(value) {
  steelForm.partId = ''
  await loadPartOptions(value)
}

async function openSteelForm() {
  closeActionSheet()
  resetSteelForm()
  await loadMoldOptions()
  steelPopup.value?.open?.('bottom')
}

function closeSteelForm() {
  if (submitting.value) return
  steelPopup.value?.close?.()
}

async function submitSteelForm() {
  if (!steelForm.moldId || !steelForm.partId || !hasText(steelForm.materialName) || !hasText(steelForm.unit) || numberValue(steelForm.quantity) <= 0) {
    toast.showToast('请先选择模具、零件，并填写材质、数量和单位')
    return
  }
  submitting.value = true
  try {
    const payload = {
      ...steelForm,
      materialCategory: 'steel_plate',
      moldId: Number(steelForm.moldId),
      partId: Number(steelForm.partId),
      scopeType: 'part',
      quantity: numberValue(steelForm.quantity),
      length: numberValue(steelForm.length),
      width: numberValue(steelForm.width),
      height: numberValue(steelForm.height),
    }
    const response = await warehouseMaterialApi.addSteelRequirement(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '新增钢料失败')
      return
    }
    toast.showSuccessToast('钢料已新增')
    steelPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}

function cleanupListFromResponse(response = {}) {
  const data = response.data
  if (Array.isArray(response.rows)) return response.rows
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.rows)) return data.rows
  if (Array.isArray(data?.list)) return data.list
  if (Array.isArray(data?.materials)) return data.materials
  return []
}

function openCleanup() {
  closeActionSheet()
  cleanupPopup.value?.open?.('bottom')
  loadCleanupPreview()
}

function closeCleanup() {
  cleanupPopup.value?.close?.()
}

async function loadCleanupPreview() {
  cleanupLoading.value = true
  try {
    await warehouseMaterialApi.scanOrphans()
    const response = await warehouseMaterialApi.previewCleanup()
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载脏数据失败')
      cleanupRows.value = []
      return
    }
    cleanupRows.value = cleanupListFromResponse(response).map(normalizeCleanupRow)
  } finally {
    cleanupLoading.value = false
  }
}

function confirmCleanup() {
  const ids = cleanupRows.value.map((item) => item.materialId).filter(Boolean)
  if (!ids.length) {
    toast.showToast('暂无可清理数据')
    return
  }
  openConfirm(
    '清理脏数据',
    `确认永久清理 ${ids.length} 条脏数据吗？该操作不可恢复。`,
    async () => {
      const response = await warehouseMaterialApi.hardDeleteDirty(ids)
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '清理脏数据失败')
        return
      }
      toast.showSuccessToast('脏数据已清理')
      cleanupRows.value = []
      closeCleanup()
      refreshList()
    }
  )
}

async function initPage() {
  const ok = await authGuard(ACCESS_PERMISSIONS)
  if (!ok) return
  initialized.value = true
  await nextTick()
  refreshList()
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && loaded.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.material-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.material-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.tab-row { margin-top:18rpx; padding:8rpx; border-radius:18rpx; background:#e8eef7; display:grid; grid-template-columns:1fr 1fr; gap:8rpx; }
.tab-btn { height:68rpx; margin:0; padding:0; border-radius:14rpx; background:transparent; color:#64748b; font-size:25rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.tab-btn.active { background:#fff; color:#2563eb; box-shadow:0 8rpx 20rpx rgba(15,23,42,.08); }
.query-toolbar,.list-head,.list-tools,.material-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.overview-card,.group-head,.flow-head,.batch-bar,.confirm-actions { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn,.danger-btn,.add-fab,.more-btn,.select-all-btn,.group-head,.select-dot,.action-card,.batch-btn,.confirm-cancel-btn,.confirm-danger-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.list-tools { flex-shrink:0; align-items:center; gap:10rpx; }
.more-btn { width:68rpx; height:68rpx; border-radius:18rpx; background:#eff6ff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-all-btn { min-width:132rpx; height:68rpx; padding:0 18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:24rpx; font-weight:900; box-sizing:border-box; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.material-subtitle,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.material-list,.flow-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.group-card,.flow-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); overflow:hidden; }
.group-head { width:100%; min-height:88rpx; background:#fff; align-items:center; justify-content:space-between; text-align:left; padding:18rpx 22rpx; }
.group-title { display:block; font-size:28rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.group-subtitle { display:block; margin-top:4rpx; font-size:22rpx; color:#64748b; }
.group-body { padding:0 18rpx 18rpx; display:flex; flex-direction:column; gap:14rpx; }
.material-card { padding:22rpx; }
.group-body .material-card { border:2rpx solid #edf2f7; border-radius:18rpx; box-shadow:none; }
.material-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.material-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.select-dot { flex-shrink:0; width:42rpx; height:42rpx; min-height:0; margin-top:2rpx; border-radius:50%; background:#fff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-dot.active { background:#2563eb; border-color:#2563eb; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#ea580c; }
.status-muted { background:#f1f5f9; border-color:#e2e8f0; color:#64748b; }
.flow-card { padding:22rpx; }
.flow-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.flow-main { flex:1; min-width:0; }
.flow-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.flow-subtitle { display:block; margin-top:8rpx; font-size:23rpx; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:27rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide { grid-column:1 / -1; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:10rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.warning-btn { background:#fff7ed; color:#ea580c; border:2rpx solid #fed7aa; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.add-fab { position:fixed; right:28rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; height:78rpx; min-width:160rpx; padding:0 26rpx; border-radius:999rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; box-shadow:0 12rpx 28rpx rgba(37,99,235,.3); font-size:25rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; align-items:center; gap:14rpx; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); box-sizing:border-box; }
.batch-bar text { flex:1; min-width:0; font-size:25rpx; font-weight:900; }
.batch-btn { width:140rpx; height:58rpx; border-radius:14rpx; font-size:23rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.batch-btn.ghost { background:rgba(255,255,255,.14); color:#fff; }
.batch-btn.danger { background:#ef4444; color:#fff; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.detail-panel,.form-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-scroll { max-height:68vh; }
.form-scroll { max-height:64vh; }
.action-grid { display:grid; grid-template-columns:1fr; gap:14rpx; margin-top:20rpx; }
.action-card { min-height:86rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; display:flex; align-items:center; gap:16rpx; padding:0 22rpx; color:#0f172a; font-size:26rpx; font-weight:900; text-align:left; }
.action-card.danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.mini-empty { min-height:180rpx; display:flex; align-items:center; justify-content:center; color:#64748b; font-size:25rpx; }
.cleanup-card { margin-top:16rpx; padding:18rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; }
.cleanup-title { display:block; font-size:27rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.cleanup-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.confirm-dialog { width:620rpx; max-width:86vw; padding:28rpx; border-radius:22rpx; background:#fff; box-sizing:border-box; }
.confirm-title { display:block; font-size:32rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.confirm-desc { display:block; margin-top:14rpx; font-size:25rpx; line-height:1.55; color:#475569; }
.confirm-actions { gap:14rpx; margin-top:28rpx; }
.confirm-cancel-btn,.confirm-danger-btn { flex:1; height:72rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.confirm-cancel-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.confirm-danger-btn { background:#dc2626; color:#fff; }
.overview-card { align-items:center; gap:16rpx; margin-top:20rpx; padding:18rpx; border-radius:18rpx; border:2rpx solid transparent; }
.overview-icon { width:56rpx; height:56rpx; border-radius:50%; display:flex; align-items:center; justify-content:center; background:#fff; }
.overview-title { display:block; font-size:28rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.detail-section { margin-top:20rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #eef2f7; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.detail-item text:first-child,.remark-detail text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-item text:last-child,.remark-detail text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.remark-detail { margin-top:12rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.page-bottom-space { height:120rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.list-tools,.filter-actions,.form-actions,.card-actions,.overview-card,.flow-head,.batch-bar,.confirm-actions { gap:0; }
.query-toolbar > * + *,.list-tools > * + *,.filter-actions > * + *,.form-actions > * + *,.card-actions > * + *,.overview-card > * + *,.flow-head > * + *,.batch-bar > * + *,.confirm-actions > * + * { margin-left:12rpx; }
/* #endif */
</style>
