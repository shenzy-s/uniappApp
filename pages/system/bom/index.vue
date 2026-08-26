<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多BOM"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">BOM管理</text>
              <text class="page-subtitle">同步电脑端数据管理BOM，维护模具、零件、物料需求、库存数量和采购状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="overview-grid">
            <view v-for="item in summaryCards" :key="item.label" :class="['overview-item', item.type || '']">
              <text>{{ item.value }}</text>
              <text>{{ item.label }}</text>
            </view>
          </view>

          <view class="view-tabs">
            <button v-for="item in viewOptions" :key="item.value" :class="activeView === item.value ? 'view-tab active' : 'view-tab'" @click="switchView(item.value)">
              {{ item.text }}
            </button>
          </view>

          <view class="query-toolbar">
            <uni-search-bar v-model="keyword" class="search-bar" radius="18" placeholder="搜索物料编号/名称" cancel-button="none" bg-color="#ffffff" @confirm="handleSearch" @clear="handleSearch" />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>筛选</text>
            </button>
          </view>

          <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
            <view class="status-tabs-inner">
              <view v-for="item in quickStatusOptions" :key="item.value" :class="queryForm.purchaseStatus === item.value ? 'status-tab active' : 'status-tab'" @click="selectStatus(item.value)">
                <text>{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <scroll-view v-if="activeView === 'demand'" scroll-x class="action-toolbar" :show-scrollbar="false">
            <view class="action-toolbar-inner">
              <button v-if="canAdd" class="toolbar-btn primary" @click="openForm()">
                <uni-icons type="plusempty" size="15" color="#2563eb" />
                <text>新增</text>
              </button>
              <button v-if="canEdit" :class="selectedIds.length === 1 ? 'toolbar-btn success' : 'toolbar-btn disabled'" @click="editSelected">
                <uni-icons type="compose" size="15" :color="selectedIds.length === 1 ? '#16a34a' : '#94a3b8'" />
                <text>修改</text>
              </button>
              <button v-if="canRemove" :class="selectedIds.length ? 'toolbar-btn danger' : 'toolbar-btn disabled'" @click="confirmBatchDelete">
                <uni-icons type="trash" size="15" :color="selectedIds.length ? '#dc2626' : '#94a3b8'" />
                <text>删除</text>
              </button>
              <button v-if="canImport" class="toolbar-btn warning" @click="openImportOnly">
                <uni-icons type="upload" size="15" color="#ea580c" />
                <text>按模具导入</text>
              </button>
              <button v-if="canExport" class="toolbar-btn info" @click="openExportOnly">
                <uni-icons type="download" size="15" color="#64748b" />
                <text>按模具导出</text>
              </button>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">{{ activeViewTitle }}</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <view class="head-actions">
              <button v-if="activeView === 'demand' && (canImport || canExport)" class="head-btn" @click="openImportPopup">导入/导出</button>
              <button v-if="activeView === 'demand' && canSelect && selectableRows.length" class="head-btn" @click="toggleSelectAll">{{ allSelected ? '取消' : '全选' }}</button>
              <button v-if="activeView === 'demand' && canRemove && selectedIds.length" class="head-btn danger" @click="confirmBatchDelete">批量删除</button>
            </view>
          </view>
      </view>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder" size="34" color="#94a3b8" />
        <text class="empty-title">暂无BOM</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="bom-list">
        <template v-if="activeView === 'summary'">
          <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="bom-card summary-row-card" @click="openDetail(item)">
            <view class="bom-head">
              <view class="bom-icon summary"><text>汇</text></view>
              <view class="bom-main">
                <text class="bom-title">{{ displayText(item.materialNo || item.bomNo, '未维护物料编号') }}</text>
                <text class="bom-subtitle">{{ displayText(item.materialName, '未命名物料') }} · {{ displayText(item.specification, '无规格') }}</text>
              </view>
              <view :class="statusClass(item.purchaseStatus)"><text>{{ item.purchaseStatus || '汇总' }}</text></view>
            </view>

            <view class="metric-grid">
              <view class="metric-item primary">
                <text class="metric-value">{{ displayText(item.totalQuantity) }}</text>
                <text class="metric-label">总需求量</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ displayText(item.stockQuantity) }}</text>
                <text class="metric-label">总库存</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ displayText(item.shortageQuantity) }}</text>
                <text class="metric-label">缺料</text>
              </view>
            </view>

            <view class="info-grid">
              <view class="info-item">
                <text class="info-label">关联模具</text>
                <text class="info-value">{{ displayText(item.moldCount) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">关联零件</text>
                <text class="info-value">{{ displayText(item.bomCount || item.partCount) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">可用指定料</text>
                <text class="info-value">{{ displayText(item.availableQuantity) }}</text>
              </view>
            </view>
            <view class="info-grid extended">
              <view class="info-item">
                <text class="info-label">已归属/已分配</text>
                <text class="info-value">{{ displayText(item.assignedQuantity) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">未分配</text>
                <text class="info-value">{{ displayText(item.unassignedQuantity) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">已分配</text>
                <text class="info-value">{{ displayText(item.allocatedQuantity) }}</text>
              </view>
            </view>
          </view>
        </template>

        <template v-else-if="activeView === 'purchase'">
          <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="bom-card purchase-row-card" @click="openDetail(item)">
            <view class="bom-head">
              <view class="bom-icon purchase"><text>采</text></view>
              <view class="bom-main">
                <text class="bom-title">{{ displayText(item.materialNo || item.bomNo, '未维护物料编号') }}</text>
                <text class="bom-subtitle">{{ displayText(item.materialName, '未命名物料') }} · {{ displayText(item.moldNo, '未关联模具') }}</text>
              </view>
              <view :class="statusClass(item.purchaseStatus)"><text>{{ purchaseStatusText(item) }}</text></view>
            </view>

            <view class="metric-grid">
              <view class="metric-item primary">
                <text class="metric-value">{{ displayText(item.pendingPurchaseQuantity || item.shortageQuantity) }}</text>
                <text class="metric-label">待采购量</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ displayText(item.requestedQuantity) }}</text>
                <text class="metric-label">请购量</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ displayText(item.inboundQuantity) }}</text>
                <text class="metric-label">到货量</text>
              </view>
            </view>

            <view class="info-grid">
              <view class="info-item">
                <text class="info-label">零件编号</text>
                <text class="info-value">{{ displayText(item.partNo || item.boardPartCode) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">下单量</text>
                <text class="info-value">{{ displayText(item.orderedQuantity) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">未分配</text>
                <text class="info-value">{{ displayText(item.unassignedQuantity) }}</text>
              </view>
            </view>
            <view class="info-grid extended">
              <view class="info-item">
                <text class="info-label">零件名称</text>
                <text class="info-value">{{ displayText(item.partName) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">需求量</text>
                <text class="info-value">{{ displayText(item.requiredQuantity || item.quantity) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">总库存</text>
                <text class="info-value">{{ displayText(item.stockQuantity) }}</text>
              </view>
            </view>
            <view class="info-grid extended">
              <view class="info-item">
                <text class="info-label">可用指定料</text>
                <text class="info-value">{{ displayText(item.availableQuantity) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">缺料</text>
                <text class="info-value">{{ shortageText(item) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">采购状态</text>
                <text class="info-value">{{ purchaseStatusText(item) }}</text>
              </view>
            </view>
          </view>
        </template>

        <template v-else>
          <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="bom-card" @click="openDetail(item)">
            <view class="bom-head">
              <button v-if="canSelect" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
                <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
              </button>
              <view class="bom-icon"><text>B</text></view>
              <view class="bom-main">
                <text class="bom-title">{{ displayText(item.materialNo || item.bomNo, '未维护物料编号') }}</text>
                <text class="bom-subtitle">{{ displayText(item.materialName, '未命名物料') }} · {{ displayText(item.moldNo, '未关联模具') }}</text>
              </view>
              <view :class="statusClass(purchaseStatusText(item))"><text>{{ purchaseStatusText(item) }}</text></view>
            </view>

            <view class="metric-grid">
              <view class="metric-item primary">
                <text class="metric-value">{{ displayText(item.quantity) }}</text>
                <text class="metric-label">需求数量</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ displayText(item.stockQuantity) }}</text>
                <text class="metric-label">总库存</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ shortageText(item) }}</text>
                <text class="metric-label">缺口</text>
              </view>
            </view>

            <view class="info-grid">
              <view class="info-item">
                <text class="info-label">零件编号</text>
                <text class="info-value">{{ displayText(item.partNo || item.boardPartCode) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">规格型号</text>
                <text class="info-value">{{ displayText(item.specification || dimensionText(item)) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">预计到货</text>
                <text class="info-value">{{ dateText(item.expectedDate) || '-' }}</text>
              </view>
            </view>
            <view class="info-grid extended">
              <view class="info-item">
                <text class="info-label">零件名称</text>
                <text class="info-value">{{ displayText(item.partName) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">需求类型</text>
                <text class="info-value">{{ displayText(item.demandTypeLabel) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">物料种类</text>
                <text class="info-value">{{ displayText(item.materialCategoryLabel) }}</text>
              </view>
            </view>
            <view class="info-grid extended">
              <view class="info-item">
                <text class="info-label">物料/材质</text>
                <text class="info-value">{{ displayText(item.materialName || item.materialNo || item.bomNo) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">单位</text>
                <text class="info-value">{{ displayText(item.unit) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">已归属/已分配</text>
                <text class="info-value">{{ displayText(item.assignedQuantity || item.allocatedQuantity) }}</text>
              </view>
            </view>
            <view class="info-grid extended">
              <view class="info-item">
                <text class="info-label">可用指定料</text>
                <text class="info-value">{{ displayText(item.availableQuantity) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">未分配</text>
                <text class="info-value">{{ displayText(item.unassignedQuantity) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">缺口</text>
                <text class="info-value">{{ shortageText(item) }}</text>
              </view>
            </view>

            <view class="card-foot">
              <text class="foot-text">{{ displayText(item.remark || item.materialCategoryLabel || item.unit, '点击查看BOM详情') }}</text>
              <view class="card-actions">
                <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
                <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
                <button v-if="canRemove" class="danger-soft-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
              </view>
            </view>
          </view>
        </template>
      </view>

      <view :class="selectedIds.length ? 'page-bottom-space batch-space' : 'page-bottom-space'"></view>
    </z-paging>

    <view v-if="selectedIds.length" class="batch-bar">
      <text class="batch-text">已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button v-if="canEdit && selectedIds.length === 1" class="batch-btn success" @click="editSelected">修改</button>
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="importPopup" type="bottom" background-color="#ffffff" :is-mask-click="!importing && !exporting">
      <view class="popup-panel import-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">BOM导入/导出</text>
            <text class="popup-subtitle">同步电脑端按模具导入和按模具导出BOM工艺清单</text>
          </view>
          <button class="popup-close" :disabled="importing || exporting" @click="closeImportPopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label required">模具编号</text>
          <uni-data-select v-model="importMoldId" :localdata="moldOptions" placeholder="请选择模具" />
        </view>
        <view class="import-grid">
          <button v-if="canImport" class="import-card" :disabled="importing" @click="chooseExcelImport">
            <view class="import-icon green"><uni-icons type="upload" size="22" color="#16a34a" /></view>
            <text class="import-title">按模具导入</text>
            <text class="import-desc">选择xlsx/xls文件导入BOM</text>
          </button>
          <button v-if="canExport" class="import-card" :disabled="exporting" @click="exportByMold">
            <view class="import-icon blue"><uni-icons type="download" size="22" color="#2563eb" /></view>
            <text class="import-title">按模具导出</text>
            <text class="import-desc">导出所选模具BOM工艺清单</text>
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选BOM</text>
            <text class="popup-subtitle">按模具、物料编号、物料名称和采购状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="field-block"><text class="label">模具编号</text><uni-data-select v-model="queryForm.moldId" :localdata="moldOptions" placeholder="请选择模具" /></view>
        <view class="field-block"><text class="label">物料编号</text><uni-easyinput v-model="queryForm.materialNo" placeholder="请输入物料编号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">物料名称</text><uni-easyinput v-model="queryForm.materialName" placeholder="请输入物料名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">采购状态</text><uni-data-checkbox v-model="queryForm.purchaseStatus" mode="button" :localdata="statusOptions" selected-color="#2f7df6" /></view>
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
            <text class="popup-title">{{ displayText(detail.materialNo || detail.bomNo, 'BOM详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.materialName) }} · {{ purchaseStatusText(detail) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>模具编号</text><text>{{ displayText(detail.moldNo) }}</text></view>
            <view class="detail-item"><text>零件编号</text><text>{{ displayText(detail.partNo || detail.boardPartCode) }}</text></view>
            <view class="detail-item"><text>零件名称</text><text>{{ displayText(detail.partName) }}</text></view>
            <view class="detail-item"><text>物料编号</text><text>{{ displayText(detail.materialNo || detail.bomNo) }}</text></view>
            <view class="detail-item"><text>物料名称</text><text>{{ displayText(detail.materialName) }}</text></view>
            <view class="detail-item"><text>需求类型</text><text>{{ displayText(detail.demandTypeLabel) }}</text></view>
            <view class="detail-item"><text>物料种类</text><text>{{ displayText(detail.materialCategoryLabel) }}</text></view>
            <view class="detail-item"><text>规格型号</text><text>{{ displayText(detail.specification) }}</text></view>
            <view class="detail-item"><text>单位</text><text>{{ displayText(detail.unit) }}</text></view>
            <view class="detail-item"><text>需求数量</text><text>{{ displayText(detail.quantity || detail.totalQuantity || detail.requiredQuantity) }}</text></view>
            <view class="detail-item"><text>总库存</text><text>{{ displayText(detail.stockQuantity) }}</text></view>
            <view class="detail-item"><text>已归属/已分配</text><text>{{ displayText(detail.assignedQuantity || detail.allocatedQuantity) }}</text></view>
            <view class="detail-item"><text>可用指定料</text><text>{{ displayText(detail.availableQuantity) }}</text></view>
            <view class="detail-item"><text>未分配</text><text>{{ displayText(detail.unassignedQuantity) }}</text></view>
            <view class="detail-item"><text>缺口</text><text>{{ shortageText(detail) }}</text></view>
            <view class="detail-item"><text>采购状态</text><text>{{ purchaseStatusText(detail) }}</text></view>
            <view class="detail-item"><text>预计到货</text><text>{{ dateText(detail.expectedDate) || '-' }}</text></view>
            <view class="detail-item"><text>待采购量</text><text>{{ displayText(detail.pendingPurchaseQuantity) }}</text></view>
            <view class="detail-item"><text>请购量</text><text>{{ displayText(detail.requestedQuantity) }}</text></view>
            <view class="detail-item"><text>下单量</text><text>{{ displayText(detail.orderedQuantity) }}</text></view>
            <view class="detail-item"><text>到货量</text><text>{{ displayText(detail.inboundQuantity) }}</text></view>
            <view class="detail-item"><text>已分配</text><text>{{ displayText(detail.allocatedQuantity) }}</text></view>
            <view class="detail-item wide"><text>长宽高</text><text>{{ dimensionText(detail) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark, '暂无备注') }}</text></view>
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
            <text class="popup-title">{{ form.id ? '编辑BOM' : '新增BOM' }}</text>
            <text class="popup-subtitle">维护模具零件下的物料需求和采购状态</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block"><text class="label required">模具编号</text><uni-data-select v-model="form.moldId" :localdata="moldOptions" placeholder="请选择模具" @change="handleMoldChange" /></view>
          <view class="field-block"><text class="label">零件</text><uni-data-select v-model="form.partId" :localdata="partOptions" placeholder="请选择零件" /></view>
          <view class="field-block"><text class="label">物料编号</text><uni-easyinput v-model="form.bomNo" placeholder="请输入物料编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">物料名称</text><uni-easyinput v-model="form.materialName" placeholder="请输入物料名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">规格型号</text><uni-easyinput v-model="form.specification" placeholder="请输入规格型号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">单位</text><uni-data-checkbox v-model="form.unit" mode="button" :localdata="unitOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label required">需求数量</text><uni-easyinput v-model="form.quantity" type="digit" placeholder="请输入需求数量" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">库存数量</text><uni-easyinput v-model="form.stockQuantity" type="digit" placeholder="请输入库存数量" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">采购状态</text><uni-data-checkbox v-model="form.isPurchased" mode="button" :localdata="purchaseFlagOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">预计到货</text><uni-datetime-picker v-model="form.expectedDate" type="date" /></view>
          <view class="size-grid">
            <view class="field-block"><text class="label">长(mm)</text><uni-easyinput v-model="form.length" type="digit" placeholder="长" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">宽(mm)</text><uni-easyinput v-model="form.width" type="digit" placeholder="宽" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">高(mm)</text><uni-easyinput v-model="form.height" type="digit" placeholder="高" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-block"><text class="label">重量(KG)</text><uni-easyinput v-model="form.weight" type="digit" placeholder="请输入重量" :input-border="false" :styles="inputStyles" /></view>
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
import { bomApi } from '../api/system/bom'
import { moldApi } from '../api/system/mold'
import { partApi } from '../api/system/part'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const ACCESS_PERMISSIONS = ['system:bom:list', 'system:bom:query']
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const importPopup = ref(null)
const rows = ref([])
const total = ref(0)
const allRows = ref([])
const keyword = ref('')
const activeView = ref('demand')
const selectedIds = ref([])
const detail = ref({})
const form = reactive(newForm())
const queryForm = reactive(newQuery())
const initialized = ref(false)
const loaded = ref(false)
const filterVisible = ref(false)
const saving = ref(false)
const importing = ref(false)
const exporting = ref(false)
const importMoldId = ref('')
const moldRows = ref([])
const partRows = ref([])

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#e2e8f0',
  borderRadius: '14rpx',
  color: '#0f172a'
}

const purchaseStatusOptions = ['待采购', '已请购', '已下单', '部分到货', '已满足', '待分配', '库存充足']
const viewOptions = [
  { text: '物料需求', value: 'demand' },
  { text: '汇总分析', value: 'summary' },
  { text: '采购跟踪', value: 'purchase' }
]
const quickStatusOptions = [{ text: '全部', value: '' }, ...purchaseStatusOptions.map((item) => ({ text: item, value: item }))]
const statusOptions = quickStatusOptions
const unitOptions = ['KG', 'PCS', 'SET', 'M', 'L'].map((item) => ({ text: item, value: item }))
const purchaseFlagOptions = [{ text: '未采购', value: 0 }, { text: '已请购/已采购', value: 1 }]

const canAdd = computed(() => hasAnyPermission(['system:bom:add']))
const canEdit = computed(() => hasAnyPermission(['system:bom:edit']))
const canRemove = computed(() => hasAnyPermission(['system:bom:remove']))
const canImport = computed(() => hasAnyPermission(['system:bom:add']))
const canExport = computed(() => hasAnyPermission(['system:bom:list', 'system:bom:query']))
const canSelect = computed(() => canEdit.value || canRemove.value)
const selectableRows = computed(() => rows.value.filter((item) => item.id != null && item.id !== ''))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(String(item.id))))
const showEmpty = computed(() => loaded.value && !rows.value.length)
const activeViewTitle = computed(() => viewOptions.find((item) => item.value === activeView.value)?.text || 'BOM列表')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条${activeView.value === 'summary' ? '汇总' : activeView.value === 'purchase' ? '采购跟踪' : 'BOM'}`)
const moldOptions = computed(() => moldRows.value.map((item) => ({ value: item.id, text: moldOptionLabel(item) })))
const partOptions = computed(() => partRows.value.filter((item) => !form.moldId || String(item.moldId) === String(form.moldId)).map((item) => ({ value: item.id, text: partOptionLabel(item) })))
const summaryCards = computed(() => {
  const list = allRows.value.length ? allRows.value : rows.value
  if (activeView.value === 'demand') {
    const steelCount = list.filter((item) => item.materialCategory === 'steel_plate').length
    const hardwareCount = list.filter((item) => item.materialCategory === 'hardware_standard').length
    const auxiliaryCount = list.filter((item) => item.materialCategory === 'auxiliary').length
    const unboundCount = list.filter((item) => item.sourceType === 'steel_requirement' && !item.materialId).length
    return [
      { label: '当前物料需求数', value: list.length, type: '' },
      { label: '钢料 / 五金', value: `${steelCount} / ${hardwareCount}`, type: 'primary' },
      { label: '辅料需求数', value: auxiliaryCount, type: 'primary' },
      { label: '未绑定本地钢料', value: unboundCount, type: 'danger' }
    ]
  }
  const shortageItems = list.filter((item) => Number(item.shortageQuantity || item.pendingPurchaseQuantity || 0) > 0).length
  const purchasedItems = list.filter((item) => ['已请购', '已下单', '部分到货', '已满足'].includes(purchaseStatusText(item))).length
  const totalShortage = list.reduce((sum, item) => sum + Number(item.shortageQuantity || item.pendingPurchaseQuantity || 0), 0)
  return [
    { label: '当前条目数', value: list.length, type: '' },
    { label: '缺料条目数', value: shortageItems, type: 'danger' },
    { label: '已进入采购闭环', value: purchasedItems, type: 'primary' },
    { label: '总缺料数量', value: roundQuantity(totalShortage), type: 'danger' }
  ]
})

function newQuery() {
  return { moldId: '', materialNo: '', materialName: '', purchaseStatus: '' }
}

function newForm() {
  return {
    id: '',
    moldId: '',
    partId: '',
    bomNo: '',
    materialId: '',
    materialNo: '',
    materialName: '',
    specification: '',
    quantity: 1,
    unit: 'PCS',
    stockQuantity: 0,
    isPurchased: 0,
    expectedDate: '',
    materialCategory: '',
    materialCategoryLabel: '',
    length: '',
    width: '',
    height: '',
    weight: '',
    remark: ''
  }
}

function resetForm(source = {}) {
  const next = { ...newForm(), ...normalizeBom(source) }
  Object.keys(next).forEach((key) => { form[key] = next[key] })
}

function normalizeRows(res = {}) {
  const list = Array.isArray(res.rows) ? res.rows : Array.isArray(res.data?.rows) ? res.data.rows : Array.isArray(res.data) ? res.data : []
  return list.map((item) => normalizeBom(item))
}

function normalizeReportRows(res = {}, normalizer = normalizeBom) {
  const list = rawRows(res)
  return list.map((item) => normalizer(item))
}

function rawRows(res = {}) {
  const data = res.data ?? res
  return Array.isArray(res.rows) ? res.rows : Array.isArray(data?.rows) ? data.rows : Array.isArray(data?.list) ? data.list : Array.isArray(data) ? data : []
}

function normalizeBom(src = {}) {
  const materialCategory = normalizeProcurementCategory(src.materialCategory ?? src.material_category ?? src.category, 'hardware_standard')
  return {
    id: src.id ?? src.bomId ?? src.bom_id ?? '',
    sourceType: src.sourceType ?? src.source_type ?? 'bom',
    sourceId: src.sourceId ?? src.source_id ?? src.id ?? src.bomId ?? src.bom_id ?? '',
    moldId: src.moldId ?? src.mold_id ?? '',
    moldNo: src.moldNo ?? src.mold_no ?? '',
    moldName: src.moldName ?? src.mold_name ?? '',
    partId: src.partId ?? src.part_id ?? '',
    partNo: src.partNo ?? src.part_no ?? src.sourcePartCode ?? '',
    partName: src.partName ?? src.part_name ?? src.sourcePartName ?? '',
    boardPartCode: src.boardPartCode ?? src.board_part_code ?? '',
    bomNo: src.bomNo ?? src.bom_no ?? src.materialNo ?? src.material_no ?? '',
    materialNo: src.materialNo ?? src.material_no ?? src.bomNo ?? src.bom_no ?? '',
    materialId: src.materialId ?? src.material_id ?? '',
    materialName: src.materialName ?? src.material_name ?? src.materialDisplay ?? '',
    specification: src.specification ?? '',
    quantity: src.quantity ?? src.requiredQuantity ?? src.required_quantity ?? 1,
    unit: src.unit ?? 'PCS',
    stockQuantity: src.stockQuantity ?? src.stock_quantity ?? src.totalStockQuantity ?? src.total_stock_quantity ?? 0,
    assignedQuantity: src.assignedQuantity ?? src.assigned_quantity ?? 0,
    availableQuantity: src.availableQuantity ?? src.available_quantity ?? '',
    shortageQuantity: src.shortageQuantity ?? src.shortage_quantity ?? src.pendingPurchaseQuantity ?? '',
    unassignedQuantity: src.unassignedQuantity ?? src.unassigned_quantity ?? '',
    isPurchased: src.isPurchased ?? src.is_purchased ?? 0,
    purchaseStatus: src.purchaseStatus ?? src.purchase_status ?? '',
    expectedDate: src.expectedDate ?? src.expected_date ?? '',
    materialCategory,
    materialCategoryLabel: src.materialCategoryLabel ?? src.material_category_label ?? labelProcurementCategory(materialCategory),
    demandTypeLabel: src.demandTypeLabel ?? src.demand_type_label ?? '标准需求',
    sourceLabel: src.sourceLabel ?? src.source_label ?? 'BOM',
    requiredQuantity: src.requiredQuantity ?? src.required_quantity ?? src.quantity ?? 0,
    requestedQuantity: src.requestedQuantity ?? src.requested_quantity ?? 0,
    orderedQuantity: src.orderedQuantity ?? src.ordered_quantity ?? 0,
    inboundQuantity: src.inboundQuantity ?? src.inbound_quantity ?? 0,
    pendingPurchaseQuantity: src.pendingPurchaseQuantity ?? src.pending_purchase_quantity ?? 0,
    allocatedQuantity: src.allocatedQuantity ?? src.allocated_quantity ?? 0,
    length: src.length ?? '',
    width: src.width ?? '',
    height: src.height ?? '',
    weight: src.weight ?? '',
    remark: src.remark ?? ''
  }
}

function normalizeRequirement(src = {}) {
  const linkedParts = Array.isArray(src.linkedParts) ? src.linkedParts : Array.isArray(src.linked_parts) ? src.linked_parts : []
  const firstLinkedPart = linkedParts[0] || {}
  const materialCategory = normalizeProcurementCategory(src.materialCategory ?? src.material_category ?? src.category, 'steel_plate')
  const quantity = src.quantity ?? src.requiredQuantity ?? src.required_quantity ?? 0
  return {
    id: src.id ?? '',
    sourceType: 'steel_requirement',
    sourceId: src.id ?? '',
    moldId: src.moldId ?? src.mold_id ?? '',
    moldNo: src.moldNo ?? src.mold_no ?? '',
    moldName: src.moldName ?? src.mold_name ?? '',
    partId: src.displayPartId ?? src.display_part_id ?? src.partId ?? src.part_id ?? firstLinkedPart.partId ?? '',
    partNo: src.displayPartCode ?? src.display_part_code ?? src.partNo ?? src.part_no ?? firstLinkedPart.partNo ?? firstLinkedPart.sourcePartCode ?? src.boardPartCode ?? '',
    partName: src.displayPartName ?? src.display_part_name ?? src.partName ?? src.part_name ?? firstLinkedPart.partName ?? firstLinkedPart.sourcePartName ?? src.boardPartName ?? '',
    boardPartCode: src.boardPartCode ?? src.board_part_code ?? '',
    materialId: src.materialId ?? src.material_id ?? '',
    materialNo: src.materialNo ?? src.material_no ?? src.sharedGroupCode ?? src.shared_group_code ?? '',
    bomNo: src.materialNo ?? src.material_no ?? src.sharedGroupCode ?? src.shared_group_code ?? '',
    materialName: src.materialName ?? src.material_name ?? '',
    specification: src.materialSpecification ?? src.material_specification ?? '',
    quantity,
    requiredQuantity: quantity,
    unit: src.unit || '张',
    stockQuantity: src.stockQuantity ?? src.stock_quantity ?? src.assignedQuantity ?? src.assigned_quantity ?? 0,
    assignedQuantity: src.assignedQuantity ?? src.assigned_quantity ?? 0,
    allocatedQuantity: src.allocatedQuantity ?? src.allocated_quantity ?? src.assignedQuantity ?? src.assigned_quantity ?? 0,
    availableQuantity: src.availableQuantity ?? src.available_quantity ?? 0,
    unassignedQuantity: src.unassignedQuantity ?? src.unassigned_quantity ?? 0,
    shortageQuantity: src.shortageQuantity ?? src.shortage_quantity ?? 0,
    requestedQuantity: src.requestedQuantity ?? src.requested_quantity ?? 0,
    orderedQuantity: src.orderedQuantity ?? src.ordered_quantity ?? 0,
    inboundQuantity: src.inboundQuantity ?? src.inbound_quantity ?? 0,
    pendingPurchaseQuantity: src.pendingPurchaseQuantity ?? src.pending_purchase_quantity ?? 0,
    isPurchased: src.isPurchased ?? src.is_purchased ?? 0,
    purchaseStatus: src.purchaseStatus ?? src.purchase_status ?? '',
    expectedDate: src.expectedDate ?? src.expected_date ?? '',
    materialCategory,
    materialCategoryLabel: src.materialCategoryLabel ?? src.material_category_label ?? labelProcurementCategory(materialCategory),
    demandTypeLabel: src.demandTypeLabel ?? src.demand_type_label ?? ((src.scopeType ?? src.scope_type) === 'shared_group' ? '共料板' : '独占料'),
    sourceLabel: '钢料需求',
    sharedGroupCode: src.sharedGroupCode ?? src.shared_group_code ?? '',
    scopeType: src.scopeType ?? src.scope_type ?? '',
    length: src.length ?? '',
    width: src.width ?? '',
    height: src.height ?? '',
    weight: src.weight ?? '',
    remark: src.remark ?? ''
  }
}

function normalizeSharedRequirementRows(list = []) {
  const normalRows = []
  const grouped = new Map()
  list.forEach((row) => {
    const scopeType = row.scopeType ?? row.scope_type ?? ''
    if (scopeType !== 'shared_group') {
      normalRows.push(normalizeRequirement(row))
      return
    }
    const linkedParts = Array.isArray(row.linkedParts) ? row.linkedParts : Array.isArray(row.linked_parts) ? row.linked_parts : []
    const firstLinkedPart = linkedParts[0] || {}
    const key = [
      row.id || '',
      row.sourceJobId || row.source_job_id || '',
      row.sharedGroupCode || row.shared_group_code || '',
      row.partId || row.part_id || firstLinkedPart.partId || firstLinkedPart.id || '',
      firstLinkedPart.partNo || firstLinkedPart.sourcePartCode || '',
      row.boardPartCode || row.board_part_code || row.sharedGroupCode || row.shared_group_code || ''
    ].join('|')
    const current = grouped.get(key)
    if (!current || scoreRequirementRow(row) > scoreRequirementRow(current)) {
      grouped.set(key, row)
    }
  })
  return normalRows.concat(Array.from(grouped.values()).map((row) => normalizeRequirement(row)))
}

function scoreRequirementRow(row = {}) {
  return ['moldNo', 'moldName', 'boardPartName', 'materialName', 'length', 'width', 'height', 'weight'].reduce((score, key) => {
    const value = row[key] ?? row[toSnakeKey(key)]
    return value !== undefined && value !== null && value !== '' ? score + 1 : score
  }, 0)
}

function toSnakeKey(value) {
  return String(value).replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
}

function normalizeMaterialSummary(src = {}) {
  return {
    id: src.id ?? src.materialId ?? src.material_id ?? src.materialNo ?? src.material_no ?? '',
    materialNo: src.materialNo ?? src.material_no ?? src.bomNo ?? src.bom_no ?? '',
    bomNo: src.bomNo ?? src.bom_no ?? src.materialNo ?? src.material_no ?? '',
    materialName: src.materialName ?? src.material_name ?? '',
    specification: src.specification ?? '',
    unit: src.unit ?? '',
    moldCount: src.moldCount ?? src.mold_count ?? 0,
    bomCount: src.bomCount ?? src.bom_count ?? 0,
    partCount: src.partCount ?? src.part_count ?? '',
    totalQuantity: src.totalQuantity ?? src.total_quantity ?? 0,
    stockQuantity: src.stockQuantity ?? src.stock_quantity ?? 0,
    assignedQuantity: src.assignedQuantity ?? src.assigned_quantity ?? 0,
    availableQuantity: src.availableQuantity ?? src.available_quantity ?? 0,
    unassignedQuantity: src.unassignedQuantity ?? src.unassigned_quantity ?? 0,
    shortageQuantity: src.shortageQuantity ?? src.shortage_quantity ?? 0,
    allocatedQuantity: src.allocatedQuantity ?? src.allocated_quantity ?? 0,
    purchaseStatus: src.purchaseStatus ?? src.purchase_status ?? ''
  }
}

function normalizePurchaseRow(src = {}) {
  return {
    ...normalizeBom(src),
    requiredQuantity: src.requiredQuantity ?? src.required_quantity ?? src.quantity ?? 0,
    pendingPurchaseQuantity: src.pendingPurchaseQuantity ?? src.pending_purchase_quantity ?? src.shortageQuantity ?? src.shortage_quantity ?? 0,
    requestedQuantity: src.requestedQuantity ?? src.requested_quantity ?? 0,
    orderedQuantity: src.orderedQuantity ?? src.ordered_quantity ?? 0,
    inboundQuantity: src.inboundQuantity ?? src.inbound_quantity ?? 0,
    unassignedQuantity: src.unassignedQuantity ?? src.unassigned_quantity ?? 0,
    shortageQuantity: src.shortageQuantity ?? src.shortage_quantity ?? src.pendingPurchaseQuantity ?? src.pending_purchase_quantity ?? 0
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

function normalizePart(src = {}) {
  return {
    id: src.id ?? src.partId ?? src.part_id ?? '',
    moldId: src.moldId ?? src.mold_id ?? '',
    partNo: src.partNo ?? src.part_no ?? '',
    partName: src.partName ?? src.part_name ?? ''
  }
}

function buildParams(pageNum, pageSize) {
  const keywordText = String(keyword.value || '').trim()
  return {
    pageNum,
    pageSize,
    moldId: queryForm.moldId,
    materialNo: queryForm.materialNo || keywordText,
    materialName: queryForm.materialName,
    purchaseStatus: queryForm.purchaseStatus
  }
}

function buildUnifiedParams() {
  const keywordText = String(keyword.value || '').trim()
  return {
    moldId: queryForm.moldId,
    materialNo: queryForm.materialNo || keywordText,
    materialName: queryForm.materialName,
    purchaseStatus: queryForm.purchaseStatus
  }
}

function cleanParams(params = {}) {
  const next = {}
  Object.keys(params).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') next[key] = value
  })
  return next
}

function includesText(value, keywordText) {
  if (!keywordText) return true
  return String(value ?? '').toLowerCase().includes(String(keywordText).toLowerCase())
}

function matchesDemandQuery(row = {}, params = {}) {
  if (params.moldId && String(row.moldId ?? '') !== String(params.moldId)) return false
  if (params.materialNo && ![row.materialNo, row.bomNo, row.sharedGroupCode, row.partNo, row.boardPartCode].some((value) => includesText(value, params.materialNo))) return false
  if (params.materialName && ![row.materialName, row.partName].some((value) => includesText(value, params.materialName))) return false
  if (params.purchaseStatus && purchaseStatusText(row) !== params.purchaseStatus) return false
  return true
}

function mergeMaterialDemandRows(bomRows = [], requirementRows = []) {
  return [
    ...bomRows.map((row) => ({ ...normalizeBom(row), sourceType: 'bom', sourceLabel: 'BOM', demandTypeLabel: row.demandTypeLabel ?? row.demand_type_label ?? '标准需求' })),
    ...requirementRows.map((row) => normalizeRequirement(row))
  ]
}

function mergePurchaseStatus(list = []) {
  if (list.some((row) => Number(row.shortageQuantity || 0) > 0 && Number(row.pendingPurchaseQuantity || 0) > 0)) return '待采购'
  if (list.some((row) => purchaseStatusText(row) === '部分到货')) return '部分到货'
  if (list.some((row) => purchaseStatusText(row) === '已下单' || Number(row.orderedQuantity || 0) > 0)) return '已下单'
  if (list.some((row) => purchaseStatusText(row) === '已请购' || Number(row.requestedQuantity || 0) > 0)) return '已请购'
  if (list.length && list.every((row) => Number(row.shortageQuantity || shortageText(row) || 0) <= 0)) return '库存充足'
  return purchaseStatusText(list[0] || {})
}

function buildMaterialSummaryRows(list = []) {
  const grouped = new Map()
  list.forEach((row) => {
    const materialNo = row.materialNo || row.bomNo || row.sharedGroupCode || '-'
    const materialName = row.materialName || '-'
    const specification = row.sourceType === 'steel_requirement' ? dimensionText(row) : (row.specification || '-')
    const key = [row.materialCategory || '', materialNo, materialName, specification, row.unit || '-'].join('|')
    if (!grouped.has(key)) {
      grouped.set(key, {
        materialNo,
        bomNo: materialNo,
        materialName,
        specification,
        unit: row.unit || '-',
        materialCategory: row.materialCategory,
        materialCategoryLabel: row.materialCategoryLabel,
        moldSet: new Set(),
        partSet: new Set(),
        rows: [],
        totalQuantity: 0,
        stockQuantity: 0,
        assignedQuantity: 0,
        availableQuantity: 0,
        unassignedQuantity: 0,
        shortageQuantity: 0,
        allocatedQuantity: 0
      })
    }
    const item = grouped.get(key)
    if (row.moldId || row.moldNo) item.moldSet.add(String(row.moldId || row.moldNo))
    if (row.partId || row.partNo || row.sourceId) item.partSet.add(String(row.partId || row.partNo || row.sourceId))
    item.rows.push(row)
    item.totalQuantity += Number(row.quantity || row.requiredQuantity || 0)
    item.stockQuantity += Number(row.stockQuantity || 0)
    item.assignedQuantity += Number(row.assignedQuantity || 0)
    item.availableQuantity += Number(row.availableQuantity || 0)
    item.unassignedQuantity += Number(row.unassignedQuantity || 0)
    item.shortageQuantity += Number(row.shortageQuantity || 0)
    item.allocatedQuantity += Number(row.allocatedQuantity || 0)
  })
  return Array.from(grouped.values()).map((item) => ({
    ...item,
    id: [item.materialCategory, item.materialNo, item.specification].join('|'),
    moldCount: item.moldSet.size,
    bomCount: item.partSet.size,
    totalQuantity: roundQuantity(item.totalQuantity),
    stockQuantity: roundQuantity(item.stockQuantity),
    assignedQuantity: roundQuantity(item.assignedQuantity),
    availableQuantity: roundQuantity(item.availableQuantity),
    unassignedQuantity: roundQuantity(item.unassignedQuantity),
    shortageQuantity: roundQuantity(item.shortageQuantity),
    allocatedQuantity: roundQuantity(item.allocatedQuantity),
    purchaseStatus: mergePurchaseStatus(item.rows)
  }))
}

function buildPurchaseProgressRows(list = []) {
  return list.map((row) => {
    const shortageQuantity = Number(row.shortageQuantity || shortageText(row) || 0)
    const requestedQuantity = Number(row.requestedQuantity || 0)
    const orderedQuantity = Number(row.orderedQuantity || 0)
    const inboundQuantity = Number(row.inboundQuantity || 0)
    const pendingPurchaseQuantity = row.pendingPurchaseQuantity !== undefined && row.pendingPurchaseQuantity !== null && row.pendingPurchaseQuantity !== ''
      ? Number(row.pendingPurchaseQuantity || 0)
      : Math.max(shortageQuantity - Math.max(requestedQuantity, orderedQuantity, inboundQuantity), 0)
    return normalizePurchaseRow({
      ...row,
      requiredQuantity: row.quantity,
      shortageQuantity,
      requestedQuantity,
      orderedQuantity,
      inboundQuantity,
      pendingPurchaseQuantity: roundQuantity(pendingPurchaseQuantity)
    })
  })
}

function paginate(list = [], pageNum = 1, pageSize = 20) {
  const start = (Number(pageNum || 1) - 1) * Number(pageSize || 20)
  return list.slice(start, start + Number(pageSize || 20))
}

async function loadUnifiedRows() {
  const params = cleanParams(buildUnifiedParams())
  const [bomRes, requirementRes] = await Promise.all([
    bomApi.list({ ...params, pageNum: 1, pageSize: 10000 }),
    bomApi.materialRequirementList({
      moldId: params.moldId,
      materialName: params.materialName,
      sharedGroupCode: params.materialNo,
      pageNum: 1,
      pageSize: 10000
    })
  ])
  const bomRows = normalizeRows(bomRes)
  const requirementRows = normalizeSharedRequirementRows(rawRows(requirementRes))
  return mergeMaterialDemandRows(bomRows, requirementRows).filter((row) => matchesDemandQuery(row, params))
}

async function queryRows(pageNum, pageSize) {
  try {
    const demandRows = await loadUnifiedRows()
    const list = activeView.value === 'summary'
      ? buildMaterialSummaryRows(demandRows).map((item) => normalizeMaterialSummary(item))
      : activeView.value === 'purchase'
        ? buildPurchaseProgressRows(demandRows)
        : demandRows
    allRows.value = list
    total.value = list.length
    const pageRows = paginate(list, pageNum, pageSize)
    loaded.value = true
    if (paging.value?.complete) paging.value.complete(pageRows)
    else rows.value = pageNum === 1 ? pageRows : rows.value.concat(pageRows)
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载BOM失败')
  }
}

function reload() {
  loaded.value = false
  allRows.value = []
  selectedIds.value = []
  paging.value?.reload()
}

function switchView(value) {
  if (activeView.value === value) return
  activeView.value = value
  selectedIds.value = []
  reload()
}

function handleSearch() { reload() }
function selectStatus(value) { queryForm.purchaseStatus = value; reload() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open(); loadReferences() }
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
  if (activeView.value !== 'demand' || !row?.id) {
    detail.value = activeView.value === 'summary' ? normalizeMaterialSummary(row) : normalizePurchaseRow(row)
    detailPopup.value?.open()
    return
  }
  try {
    const res = await bomApi.detail(row.id)
    detail.value = normalizeBom(res.data || res)
  } catch (error) {
    detail.value = normalizeBom(row)
  }
  detailPopup.value?.open()
}
function closeDetail() { detailPopup.value?.close() }
function editFromDetail() { closeDetail(); openForm(detail.value) }
function selectedBom() {
  const id = selectedIds.value[0]
  return rows.value.find((item) => String(item.id) === String(id)) || null
}
function editSelected() {
  if (selectedIds.value.length !== 1) {
    toast.showToast('请选择一条BOM数据')
    return
  }
  const row = selectedBom()
  if (!row) {
    toast.showToast('未找到选中的BOM数据')
    return
  }
  openForm(row)
}

async function openForm(row) {
  await loadReferences()
  if (row?.id) {
    try {
      const res = await bomApi.detail(row.id)
      resetForm(res.data || res)
    } catch (error) {
      resetForm(row)
    }
  } else {
    resetForm()
    if (queryForm.moldId) form.moldId = queryForm.moldId
  }
  formPopup.value?.open()
}
function closeForm() { if (!saving.value) formPopup.value?.close() }

function validateForm() {
  if (!form.moldId) return '请选择模具编号'
  if (!String(form.materialName || '').trim()) return '请输入物料名称'
  if (!numericValue(form.quantity, 0)) return '请输入需求数量'
  return ''
}

function payloadOfForm() {
  return {
    ...form,
    materialNo: form.bomNo || form.materialNo,
    quantity: numericValue(form.quantity, 1),
    stockQuantity: numericValue(form.stockQuantity, 0),
    length: numericValue(form.length, undefined),
    width: numericValue(form.width, undefined),
    height: numericValue(form.height, undefined),
    weight: numericValue(form.weight, undefined)
  }
}

async function submitForm() {
  const message = validateForm()
  if (message) return toast.showToast(message)
  saving.value = true
  try {
    const payload = payloadOfForm()
    if (payload.id) await bomApi.update(payload)
    else await bomApi.create(payload)
    toast.showSuccessToast('保存成功')
    closeForm()
    reload()
  } catch (error) {
    toast.showErrorToast(error.message || '保存BOM失败')
  } finally {
    saving.value = false
  }
}

function confirmDelete(row) {
  uni.showModal({
    title: '删除BOM',
    content: `确认删除 ${displayText(row.materialName || row.materialNo, '该BOM')} 吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await bomApi.remove(row.id)
        toast.showSuccessToast('删除成功')
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '删除BOM失败')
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
  if (!selectedIds.value.length) return toast.showToast('请选择要删除的BOM')
  uni.showModal({
    title: '批量删除BOM',
    content: `确认删除已选 ${selectedIds.value.length} 条BOM吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await bomApi.remove(selectedIds.value.join(','))
        toast.showSuccessToast('批量删除成功')
        clearSelection()
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '批量删除BOM失败')
      }
    }
  })
}

async function openImportPopup() {
  await loadReferences()
  importPopup.value?.open()
}
async function openImportOnly() {
  await loadReferences()
  importPopup.value?.open()
}
async function openExportOnly() {
  await loadReferences()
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
  const fileName = typeof file === 'string' ? `BOM导出_${Date.now()}.xlsx` : (file?.fileName || `BOM导出_${Date.now()}.xlsx`)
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

async function chooseExcelImport() {
  if (!importMoldId.value) return toast.showToast('请选择模具编号')
  if (importing.value) return
  importing.value = true
  uni.showLoading({ title: '正在导入', mask: true })
  try {
    const file = await chooseFileCompat(['.xlsx', '.xls'])
    await bomApi.importByMold(filePathOf(file), importMoldId.value)
    uni.hideLoading()
    closeImportPopup()
    toast.showSuccessToast('BOM导入成功')
    reload()
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error.message || 'BOM导入失败')
  } finally {
    importing.value = false
  }
}

async function exportByMold() {
  if (!importMoldId.value) return toast.showToast('请选择模具编号')
  exporting.value = true
  uni.showLoading({ title: '正在导出', mask: true })
  try {
    const res = await bomApi.downloadExportByMold({ moldId: importMoldId.value })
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

async function loadReferences() {
  await Promise.all([loadMolds(), loadParts()])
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

async function loadParts() {
  if (partRows.value.length) return
  try {
    const res = await partApi.list({ pageNum: 1, pageSize: 1000 })
    partRows.value = normalizePartRows(res)
  } catch (error) {
    toast.showErrorToast(error.message || '加载零件失败')
  }
}

function normalizeMoldRows(res = {}) {
  const list = Array.isArray(res.rows) ? res.rows : Array.isArray(res.data?.rows) ? res.data.rows : Array.isArray(res.data) ? res.data : []
  return list.map((item) => normalizeMold(item))
}
function normalizePartRows(res = {}) {
  const list = Array.isArray(res.rows) ? res.rows : Array.isArray(res.data?.rows) ? res.data.rows : Array.isArray(res.data) ? res.data : []
  return list.map((item) => normalizePart(item))
}
function handleMoldChange() { form.partId = '' }
function moldOptionLabel(item = {}) {
  const moldNo = item.moldNo ?? item.mold_no
  const moldName = item.moldName ?? item.mold_name
  return [moldNo, moldName].filter(Boolean).join(' / ') || `ID:${item.id}`
}
function partOptionLabel(item = {}) {
  const partNo = item.partNo ?? item.part_no
  const partName = item.partName ?? item.part_name
  return [partNo, partName].filter(Boolean).join(' / ') || `ID:${item.id}`
}

function purchaseStatusText(item = {}) {
  if (item.purchaseStatus) return item.purchaseStatus
  if (activeView.value === 'summary') return '-'
  if (Number(item.shortageQuantity || 0) <= 0 && Number(item.stockQuantity || 0) >= Number(item.quantity || 0)) return '库存充足'
  return Number(item.isPurchased) ? '已请购' : '待采购'
}
function normalizeProcurementCategory(value, fallbackCategory = 'hardware_standard') {
  const text = String(value || '').trim().toLowerCase()
  const labels = procurementLabels()
  if (labels[text]) return text
  if (!text) return fallbackCategory
  if (text.includes('辅') || text.includes('耗材') || text.includes('aux')) return 'auxiliary'
  if (text.includes('钢') || text.includes('材') || text.includes('steel') || text.includes('plate') || text.includes('模架')) return 'steel_plate'
  if (text.includes('五金') || text.includes('标准件') || text.includes('标准') || text.includes('hardware') || text.includes('铜') || text.includes('配件')) return 'hardware_standard'
  if (text.includes('委外') || text.includes('outsource')) return 'outsource_supply'
  if (text.includes('包装')) return 'packaging_material'
  if (text.includes('项目') || text.includes('非标') || text.includes('custom')) return 'project_custom'
  if (text.includes('模具')) return 'mold'
  if (text.includes('试模')) return 'trial_material'
  if (text.includes('固定资产')) return 'fixed_asset'
  if (text.includes('办公')) return 'office_supply'
  if (text.includes('服务')) return 'service'
  return fallbackCategory
}
function procurementLabels() {
  return {
    project_custom: '项目非标',
    mold: '模具',
    hardware_standard: '五金',
    steel_plate: '钢料',
    trial_material: '试模料',
    fixed_asset: '固定资产',
    auxiliary: '辅料',
    office_supply: '办公用品',
    service: '服务',
    misc: '杂项',
    packaging_material: '包装物料',
    outsource_supply: '委外供料'
  }
}
function labelProcurementCategory(value, fallbackCategory = 'hardware_standard') {
  const category = normalizeProcurementCategory(value, fallbackCategory)
  return procurementLabels()[category] || category || '-'
}
function statusClass(status) {
  const value = status || '待采购'
  if (value === '已满足' || value === '库存充足') return 'status-pill success'
  if (value === '已请购' || value === '已下单' || value === '部分到货') return 'status-pill warning'
  if (value === '待分配') return 'status-pill muted'
  return 'status-pill danger'
}
function shortageText(item = {}) {
  if (item.shortageQuantity !== undefined && item.shortageQuantity !== null && item.shortageQuantity !== '') return item.shortageQuantity
  const shortage = Number(item.quantity || 0) - Number(item.stockQuantity || 0)
  return shortage > 0 ? roundQuantity(shortage) : 0
}
function roundQuantity(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return value
  return Math.round(num * 1000) / 1000
}
function numericValue(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}
function dimensionText(item = {}) {
  const values = [item.length, item.width, item.height].filter((value) => value !== undefined && value !== null && value !== '')
  return values.length ? values.join(' x ') : '-'
}
function dateText(value) { return value ? String(value).replace('T', ' ').slice(0, 10) : '' }
function displayText(value, fallback = '-') { const text = value == null ? '' : String(value).trim(); return text || fallback }
function rowKey(item, index) { return item.id || item.materialNo || item.bomNo || index }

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
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#ecfeff; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#0891b2; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#0891b2; font-size:24rpx; font-weight:800; }
.overview-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2, 1fr); gap:12rpx; }
.overview-item { min-height:94rpx; padding:16rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.overview-item text:first-child { display:block; color:#0f172a; font-size:30rpx; font-weight:900; }
.overview-item text:last-child { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; }
.overview-item.primary text:first-child { color:#2563eb; }
.overview-item.danger text:first-child { color:#ef4444; }
.view-tabs { margin-top:18rpx; padding:6rpx; border-radius:18rpx; background:#e2e8f0; display:grid; grid-template-columns:repeat(3, 1fr); box-sizing:border-box; }
.view-tab { height:64rpx; margin:0; padding:0 8rpx; border:0 !important; border-radius:14rpx; background:transparent; color:#475569; font-size:24rpx; font-weight:900; line-height:64rpx; box-shadow:none !important; outline:none; overflow:hidden; }
.view-tab::after { border:0 !important; display:none; }
.view-tab.active { background:#fff; color:#2563eb; box-shadow:0 8rpx 18rpx rgba(15,23,42,.08); }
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
.head-btn.danger { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.bom-list { padding:18rpx 24rpx 0; }
.bom-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.bom-head { display:flex; align-items:center; }
.select-dot { width:42rpx; height:42rpx; margin:0 14rpx 0 0; padding:0; border-radius:50%; border:2rpx solid #cbd5e1; background:#fff; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.select-dot.active { border-color:#2563eb; background:#2563eb; }
.bom-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#ecfeff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.bom-icon text { color:#0891b2; font-size:25rpx; font-weight:900; }
.bom-icon.summary { background:#eef2ff; }
.bom-icon.summary text { color:#4f46e5; }
.bom-icon.purchase { background:#fff7ed; }
.bom-icon.purchase text { color:#ea580c; }
.bom-main { flex:1; min-width:0; }
.bom-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.bom-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { min-width:86rpx; height:48rpx; margin-left:12rpx; padding:0 14rpx; border-radius:24rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; border:2rpx solid #e2e8f0; background:#f8fafc; color:#64748b; }
.status-pill.success { border-color:#bbf7d0; background:#f0fdf4; color:#16a34a; }
.status-pill.warning { border-color:#fed7aa; background:#fff7ed; color:#ea580c; }
.status-pill.danger { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.status-pill.muted { border-color:#e2e8f0; background:#f8fafc; color:#64748b; }
.status-pill text { font-size:22rpx; font-weight:900; }
.metric-grid,.info-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.metric-item,.info-item { min-height:104rpx; margin-right:10rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item:last-child,.info-item:last-child { margin-right:0; }
.metric-item.primary { background:#ecfeff; border-color:#a5f3fc; }
.metric-value { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#0891b2; }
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
.page-bottom-space { height:calc(42rpx + env(safe-area-inset-bottom)); }
.page-bottom-space.batch-space { height:calc(140rpx + env(safe-area-inset-bottom)); }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); display:flex; align-items:center; box-sizing:border-box; overflow-x:auto; white-space:nowrap; }
.batch-text { flex:0 0 auto; min-width:140rpx; color:#fff; font-size:25rpx; font-weight:900; }
.batch-btn { flex:0 0 auto; min-width:104rpx; height:58rpx; margin:0 0 0 12rpx; padding:0 16rpx; border:0; border-radius:14rpx; color:#fff; font-size:23rpx; font-weight:900; line-height:58rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.batch-btn.ghost { background:rgba(255,255,255,.14); color:#fff; }
.batch-btn.success { background:#16a34a; color:#fff; }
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
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
