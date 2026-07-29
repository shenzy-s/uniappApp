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
      :show-loading-more-when-reload="false"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多对账单"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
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

          <scroll-view v-if="isInternalUser" scroll-x class="type-tabs" :show-scrollbar="false">
            <view class="type-tabs-inner">
              <view v-for="item in statementTypeTabs" :key="item.value" :class="bizTypeTab === item.value ? 'type-tab active' : 'type-tab'" @click="selectBizType(item.value)">
                <text>{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="query-toolbar">
            <uni-search-bar v-model="keyword" class="search-bar" radius="18" placeholder="搜索对账单号/伙伴/模具" cancel-button="none" bg-color="#ffffff" @confirm="handleSearch" @clear="handleSearch" />
            <button v-if="canGenerate" class="generate-btn" @click="openGenerate">
              <uni-icons type="plusempty" size="18" color="#ffffff" />
              <text>生成</text>
            </button>
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2563eb' : '#64748b'" />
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

          <view class="stat-grid">
            <view class="stat-item">
              <text>{{ amountText(summaryAmount) }}</text>
              <text>价税合计</text>
            </view>
            <view class="stat-item">
              <text>{{ ledgerTotal }}</text>
              <text>流水数</text>
            </view>
            <view class="stat-item">
              <text>{{ exceptionTotal }}</text>
              <text>异常数</text>
            </view>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">对账单列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="empty-card">
        <uni-icons type="folder" size="34" color="#94a3b8" />
        <text class="empty-title">暂无对账单</text>
        <text class="empty-desc">请调整搜索或筛选条件后重试</text>
      </view>

      <view v-else class="statement-list table-shell">
        <scroll-view scroll-x class="statement-table-scroll" :show-scrollbar="true">
          <view class="statement-table">
            <view class="table-row table-head-row">
              <text class="table-cell no">序号</text>
              <text class="table-cell statement-no">对账单号</text>
              <text class="table-cell month">月份</text>
              <text class="table-cell biz">业务类型</text>
              <text class="table-cell partner">供应商/加工方</text>
              <text class="table-cell mold">模具号</text>
              <text class="table-cell num">流水数</text>
              <text class="table-cell num">异常数</text>
              <text class="table-cell currency">币种</text>
              <text class="table-cell rate">税率</text>
              <text class="table-cell money">未税金额</text>
              <text class="table-cell money">税额</text>
              <text class="table-cell money">价税合计</text>
              <text class="table-cell money">调整金额</text>
              <text class="table-cell money">开票金额</text>
              <text class="table-cell status">状态</text>
              <text class="table-cell archive">归档状态</text>
              <text class="table-cell action">操作</text>
            </view>
            <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="table-row" @click="openDetail(item)">
              <text class="table-cell no">{{ index + 1 }}</text>
              <text class="table-cell statement-no link-text">{{ displayText(item.statementNo) }}</text>
              <text class="table-cell month">{{ displayText(item.statementMonth) }}</text>
              <text class="table-cell biz">{{ bizTypeText(item.bizType, item.bizTypeLabel) }}</text>
              <text class="table-cell partner">{{ displayText(item.partnerName) }}</text>
              <text class="table-cell mold">{{ displayText(item.moldNo) }}</text>
              <text class="table-cell num">{{ displayText(item.ledgerCount, '0') }}</text>
              <text class="table-cell num">{{ displayText(item.exceptionCount, '0') }}</text>
              <text class="table-cell currency">{{ displayText(item.currency || '人民币') }}</text>
              <text class="table-cell rate">{{ taxRateText(item.taxRate) }}</text>
              <text class="table-cell money">{{ plainMoney(item.amountWithoutTax) }}</text>
              <text class="table-cell money">{{ plainMoney(item.taxAmount) }}</text>
              <text class="table-cell money strong">{{ plainMoney(item.amountWithTax) }}</text>
              <text class="table-cell money">{{ plainMoney(item.adjustmentAmount) }}</text>
              <text class="table-cell money">{{ plainMoney(templateInvoiceAmount(item)) }}</text>
              <view class="table-cell status"><view :class="statusClass(item.status)"><text>{{ statusText(item) }}</text></view></view>
              <text class="table-cell archive">{{ archiveStatusText(item) }}</text>
              <view class="table-cell action action-links">
                <text @click.stop="openDetail(item)">明细</text>
                <text v-if="canExport(item)" @click.stop="exportStatement(item)">导出</text>
                <text v-if="canSupplierConfirm(item)" @click.stop="confirmStatement(item)">确认</text>
                <text v-if="canShowCancelAction" :class="canCancel(item) ? 'danger-link' : 'danger-link muted-link'" @click.stop="cancelStatement(item)">作废</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选对账单</text>
            <text class="popup-subtitle">按账期、伙伴、模具、来源单号、状态和归档状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block"><text class="label">账期月份</text><uni-easyinput v-model="queryForm.statementMonth" placeholder="例如 2026-06" :input-border="false" :styles="inputStyles" /></view>
        <view v-if="isInternalUser" class="field-block"><text class="label">伙伴名称</text><uni-easyinput v-model="queryForm.partnerName" placeholder="供应商/加工方名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">模具号</text><uni-easyinput v-model="queryForm.moldNo" placeholder="请输入模具号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">来源单号</text><uni-easyinput v-model="queryForm.sourceNo" placeholder="采购/发货/入库/退货单号" :input-border="false" :styles="inputStyles" /></view>
        <view v-if="isInternalUser" class="field-block"><text class="label">业务类型</text><uni-data-checkbox v-model="queryForm.bizType" mode="button" :localdata="bizTypeOptions" selected-color="#2563eb" /></view>
        <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2563eb" /></view>
        <view class="field-block"><text class="label">归档状态</text><uni-data-checkbox v-model="queryForm.archiveStatus" mode="button" :localdata="archiveStatusOptions" selected-color="#2563eb" /></view>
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
              <text>价税合计</text>
            </view>
            <view class="detail-summary-grid">
              <view><text>未税</text><text>{{ amountText(detailStatement.amountWithoutTax) }}</text></view>
              <view><text>税额</text><text>{{ amountText(detailStatement.taxAmount) }}</text></view>
              <view><text>调整</text><text>{{ amountText(detailStatement.adjustmentAmount) }}</text></view>
              <view><text>开票</text><text>{{ amountText(detailStatement.invoiceAmount) }}</text></view>
            </view>
          </view>

          <view class="detail-grid">
            <view class="detail-item"><text>账期</text><text>{{ displayText(detailStatement.statementMonth) }}</text></view>
            <view class="detail-item"><text>业务类型</text><text>{{ bizTypeText(detailStatement.bizType, detailStatement.bizTypeLabel) }}</text></view>
            <view class="detail-item"><text>伙伴</text><text>{{ displayText(detailStatement.partnerName) }}</text></view>
            <view class="detail-item"><text>模具号</text><text>{{ displayText(detailStatement.moldNo) }}</text></view>
            <view class="detail-item"><text>币种</text><text>{{ displayText(detailStatement.currency || '人民币') }}</text></view>
            <view class="detail-item"><text>税率</text><text>{{ taxRateText(detailStatement.taxRate || statementTaxRate(detailRows)) }}</text></view>
            <view class="detail-item"><text>流水数</text><text>{{ displayText(detailStatement.ledgerCount, '0') }}</text></view>
            <view class="detail-item"><text>异常数</text><text>{{ displayText(detailStatement.exceptionCount, '0') }}</text></view>
            <view class="detail-item"><text>归档</text><text>{{ archiveStatusText(detailStatement) }}</text></view>
            <view class="detail-item"><text>创建时间</text><text>{{ dateTimeText(detailStatement.createdAt) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detailStatement.remark, '暂无备注') }}</text></view>
          </view>

          <view v-if="isOutsourceStatement(detailStatement)" class="outsource-summary-card">
            <view class="detail-section-head">
              <text>加工方对账单</text>
              <text>{{ outsourceCounterpartyName(detailStatement) }}</text>
            </view>
            <view class="detail-summary-grid outsource-summary-grid">
              <view><text>零件委外合计</text><text>{{ amountText(outsourceAmount(detailRows, 'part_outsource')) }}</text></view>
              <view><text>工序委外合计</text><text>{{ amountText(outsourceAmount(detailRows, 'process_outsource')) }}</text></view>
              <view><text>合计金额</text><text>{{ amountText(detailStatement.amountWithTax) }}</text></view>
              <view><text>开票金额</text><text>{{ amountText(templateInvoiceAmount(detailStatement)) }}</text></view>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-section-head">
              <text>对账明细</text>
              <text>{{ detailRows.length }} 条</text>
            </view>
            <view v-if="detailLoading" class="loading-text">正在加载明细...</view>
            <view v-else-if="!detailRows.length" class="mini-empty">暂无明细</view>
            <view v-for="item in detailRows" :key="item.id || item.ledgerNo" class="detail-row-card">
              <view class="detail-row-head">
                <view>
                  <text class="detail-row-title">{{ displayText(item.ledgerNo || item.sourceChainText, '未维护流水号') }}</text>
                  <text class="detail-row-subtitle">{{ detailSubjectText(item) }} · {{ displayText(item.businessActionLabel || item.businessAction) }}</text>
                </view>
                <text class="detail-row-money">{{ amountText(item.amountWithTax) }}</text>
              </view>
              <view class="detail-row-info">
                <text>数量 {{ displayText(item.quantity, '0') }}{{ item.unit || '' }}</text>
                <text>单价 {{ amountText(item.unitPrice) }}</text>
                <text>{{ bizTypeText(item.purchaseType || item.bizType, item.purchaseTypeLabel || item.bizTypeLabel) }}</text>
              </view>
              <view class="detail-row-extra">
                <text>订单号：{{ displayText(item.outsourceOrderNo || item.purchaseOrderNo || item.deliveryNo || item.inboundNo || item.returnNo || item.ledgerNo) }}</text>
                <text>未税：{{ amountText(item.amountWithoutTax) }}</text>
                <text>税额：{{ amountText(item.taxAmount) }}</text>
                <text>税率：{{ taxRateText(item.taxRate) }}</text>
              </view>
              <text class="detail-row-chain">{{ displayText(item.sourceChainText || item.purchaseOrderNo || item.deliveryNo || item.inboundNo || item.returnNo || item.outsourceOrderNo, '暂无来源链路') }}</text>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canSupplierConfirm(detailStatement)" class="primary-btn action-btn" @click="confirmStatement(detailStatement)">确认无异议</button>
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
          <view class="field-block"><text class="label required-label">月份</text><picker mode="date" fields="month" :value="generateForm.statementMonth" @change="selectGenerateMonth"><view class="picker-field">{{ generateForm.statementMonth || '选择月份' }}</view></picker></view>
          <view class="field-block"><text class="label required-label">业务类型</text><picker mode="selector" :range="generateBizTypes" range-key="text" :value="generateBizTypeIndex" @change="selectGenerateBizType"><view class="picker-field">{{ generateBizTypes[generateBizTypeIndex]?.text || '选择业务类型' }}</view></picker></view>
          <view class="field-block"><text class="label required-label">供应商/加工方</text><picker mode="selector" :range="supplierOptions" range-key="partnerName" :value="generatePartnerIndex" @change="selectGeneratePartner"><view class="picker-field">{{ generateForm.partnerName || '选择供应商/加工方' }}</view></picker></view>
          <view class="field-block"><text class="label">模具号</text><uni-easyinput v-model="generateForm.moldNo" placeholder="可不填" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="generateForm.remark" type="textarea" placeholder="可不填" :input-border="false" :styles="inputStyles" /></view>

          <view class="approval-picker-section">
            <view class="approval-picker-head">
              <text class="label required-label">内部审批人</text>
              <text>{{ approvalLaunchNodes.length }} 个节点</text>
            </view>
            <view v-if="approvalLaunchLoading" class="approval-picker-state">
              <uni-icons type="spinner-cycle" size="22" color="#2563eb" />
              <text>正在读取审批流程...</text>
            </view>
            <view v-else-if="approvalLaunchNodes.length" class="approval-picker-list">
              <view class="approval-parallel-grid">
                <view v-for="node in approvalParallelLaunchNodes" :key="launchNodeCode(node)" class="approval-picker-item">
                  <text class="approval-picker-label">{{ launchNodeName(node) }}</text>
                  <picker
                    mode="selector"
                    :range="launchNodeCandidateUsers(node)"
                    range-key="label"
                    :value="launchNodeCandidateIndex(node)"
                    @change="selectLaunchNodeUser(node, $event)"
                  >
                    <view :class="selectedLaunchNodeUser(node) ? 'picker-field approval-picker-field' : 'picker-field approval-picker-field placeholder'">
                      <text>{{ selectedLaunchNodeUser(node)?.label || '按职位选择审批人' }}</text>
                      <uni-icons type="down" size="15" color="#94a3b8" />
                    </view>
                  </picker>
                  <text v-if="selectedLaunchNodeUser(node)?.meta" class="approval-picker-meta">{{ selectedLaunchNodeUser(node).meta }}</text>
                </view>
              </view>
              <view v-if="approvalParallelLaunchNodes.length && approvalSerialLaunchNodes.length" class="approval-picker-arrow">
                <view></view><text>并行确认后进入下一步</text><view></view>
              </view>
              <view v-for="node in approvalSerialLaunchNodes" :key="launchNodeCode(node)" class="approval-picker-item serial">
                <text class="approval-picker-label">{{ launchNodeName(node) }}</text>
                <picker
                  mode="selector"
                  :range="launchNodeCandidateUsers(node)"
                  range-key="label"
                  :value="launchNodeCandidateIndex(node)"
                  @change="selectLaunchNodeUser(node, $event)"
                >
                  <view :class="selectedLaunchNodeUser(node) ? 'picker-field approval-picker-field' : 'picker-field approval-picker-field placeholder'">
                    <text>{{ selectedLaunchNodeUser(node)?.label || '按职位选择审批人' }}</text>
                    <uni-icons type="down" size="15" color="#94a3b8" />
                  </view>
                </picker>
                <text v-if="selectedLaunchNodeUser(node)?.meta" class="approval-picker-meta">{{ selectedLaunchNodeUser(node).meta }}</text>
              </view>
            </view>
            <view v-else class="approval-picker-state error">
              <uni-icons type="info" size="22" color="#dc2626" />
              <text>未读取到采购对账审批模板，请检查流程定义</text>
            </view>
          </view>

          <view class="generate-tip">
            <view class="generate-tip-icon">
              <uni-icons type="info-filled" size="16" color="#d97706" />
            </view>
            <view class="generate-tip-copy">
              <text class="generate-tip-title">生成说明</text>
              <text class="generate-tip-desc">先预览对账明细，确认无误后再正式生成对账单</text>
            </view>
          </view>
        </scroll-view>
        <view class="filter-actions generate-actions">
          <button class="ghost-btn action-btn" @click="closeGenerate">取消</button>
          <button class="primary-btn action-btn" :disabled="previewLoading || approvalLaunchLoading" @click="previewStatement">{{ previewLoading ? '预览中...' : '预览并确认生成' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="previewPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head"><view><text class="popup-title">预览对账单</text><text class="popup-subtitle">确认明细和金额后，才会生成正式对账单</text></view><button class="popup-close" @click="closePreview"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-summary"><view class="detail-money"><text>{{ amountText(previewSummary.amountWithTax) }}</text><text>价税合计</text></view><view class="detail-summary-grid"><view><text>流水数</text><text>{{ displayText(previewSummary.count, '0') }}</text></view><view><text>异常数</text><text>{{ displayText(previewSummary.exceptionCount, '0') }}</text></view><view><text>未税金额</text><text>{{ amountText(previewSummary.amountWithoutTax) }}</text></view><view><text>税额</text><text>{{ amountText(previewSummary.taxAmount) }}</text></view></view></view>
          <view class="detail-section"><view class="detail-section-head"><text>待生成明细</text><text>{{ previewRows.length }} 条</text></view><view v-for="(item, index) in previewRows" :key="item.id || index" class="detail-row-card"><view class="detail-row-head"><view><text class="detail-row-title">{{ displayText(item.ledgerNo || item.sourceChainText, '未维护流水号') }}</text><text class="detail-row-subtitle">{{ detailSubjectText(item) }}</text></view><text class="detail-row-money">{{ amountText(item.amountWithTax) }}</text></view></view><view v-if="!previewRows.length" class="mini-empty">当前条件下没有可生成的流水</view></view>
        </scroll-view>
        <view class="form-actions"><button class="ghost-btn action-btn" @click="closePreview">返回修改</button><button class="primary-btn action-btn" :disabled="!previewRows.length || generateLoading" @click="generateStatement">{{ generateLoading ? '生成中...' : '确认生成' }}</button></view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { reconcileStatementApi } from '../../../api/reconcile/statement'
import { procureSupplierApi } from '../../../api/master/procureSupplier'
import { authGuard, hasAnyPermission, hasAnyRole } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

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
const pagingRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const initialized = ref(false)
const firstShowHandled = ref(false)
const loaded = ref(false)
const filterVisible = ref(false)
const detailLoading = ref(false)
const bizTypeTab = ref('all')
const entryMode = ref('')
const detail = ref({ statement: {}, details: [] })
const supplierOptions = ref([])
const previewRows = ref([])
const previewSummary = ref({})
const approvalLaunchConfig = ref(null)
const approvalLaunchLoading = ref(false)
const approvalOverrideForm = reactive({})
const previewLoading = ref(false)
const generateLoading = ref(false)
const queryForm = reactive({ statementMonth: '', partnerName: '', moldNo: '', sourceNo: '', bizType: '', status: '', archiveStatus: '' })
const generateForm = reactive({ statementMonth: '', bizType: 'material', partnerId: '', partnerName: '', moldNo: '', remark: '' })
const RECONCILE_WORKFLOW_PROCESS_CODE = 'purchase_reconcile_internal_approval'

const inputStyles = { backgroundColor: '#f8fafc', borderRadius: '18rpx', color: '#0f172a' }
const bizTypeOptions = [
  { text: '全部', value: '' },
  { text: '原材', value: 'material' },
  { text: '五金', value: 'hardware' },
  { text: '零件委外', value: 'part_outsource' },
  { text: '工序委外', value: 'process_outsource' },
  { text: '委外汇总', value: 'outsource' },
]
const statementTypeTabs = [
  { text: '全部', value: 'all' },
  { text: '原材', value: 'material' },
  { text: '五金', value: 'hardware' },
  { text: '委外', value: 'outsource' },
]
const internalStatusOptions = [
  { text: '全部', value: '' },
  { text: '已生成', value: 'generated' },
  { text: '内部确认中', value: 'internal_confirming' },
  { text: '内部已确认', value: 'internal_confirmed' },
  { text: '外部已确认', value: 'external_confirmed' },
  { text: '外部有异议', value: 'supplier_disputed' },
  { text: '已确认', value: 'confirmed' },
  { text: '已作废', value: 'cancelled' },
]
const supplierStatusOptions = [
  { text: '全部', value: '' },
  { text: '待确认', value: 'internal_confirmed' },
  { text: '已确认', value: 'external_confirmed' },
  { text: '已反馈异议', value: 'supplier_disputed' },
  { text: '已完成', value: 'confirmed' },
]
const archiveStatusOptions = [
  { text: '全部', value: '' },
  { text: '未归档', value: 'unarchived' },
  { text: '已归档', value: 'archived' },
]
const generateBizTypes = bizTypeOptions.filter((item) => item.value && item.value !== 'outsource')

const isInternalUser = computed(() => hasAnyPermission(['reconcile:statement:list', 'reconcile:statement:query', 'reconcile:statement:detail']))
const isSupplierUser = computed(() => !isInternalUser.value && hasAnyPermission(['supplier:reconcile:page', 'supplier:reconcile:list', 'supplier:reconcile:confirm', 'supplier:reconcile:dispute']))
const statusOptions = computed(() => isInternalUser.value ? internalStatusOptions : supplierStatusOptions)
const quickStatusOptions = computed(() => statusOptions.value)
const isSupplierEntry = computed(() => entryMode.value === 'supplier')
const pageTitle = computed(() => isSupplierEntry.value ? '供应商对账' : '对账单管理')
const pageSubtitle = computed(() => isSupplierEntry.value
  ? '同步采购管理供应商对账，查看账期、供应商、金额、归档和明细'
  : '同步电脑端对账管理对账单，查看账期、伙伴、金额、确认与归档状态')
const showEmpty = computed(() => loaded.value && !rows.value.length)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 张对账单`)
const summaryAmount = computed(() => rows.value.reduce((sum, item) => sum + toNumber(item.amountWithTax, 0), 0))
const ledgerTotal = computed(() => rows.value.reduce((sum, item) => sum + toNumber(item.ledgerCount, 0), 0))
const exceptionTotal = computed(() => rows.value.reduce((sum, item) => sum + toNumber(item.exceptionCount, 0), 0))
const detailStatement = computed(() => detail.value?.statement || {})
const detailRows = computed(() => detail.value?.details || [])
const canGenerate = computed(() => isInternalUser.value && hasAnyPermission(['reconcile:statement:generate']))
const canShowCancelAction = computed(() => isInternalUser.value && (hasAnyPermission(['reconcile:statement:generate']) || hasAnyRole(['admin'])))
const generateBizTypeIndex = computed(() => Math.max(0, generateBizTypes.findIndex((item) => item.value === generateForm.bizType)))
const generatePartnerIndex = computed(() => Math.max(0, supplierOptions.value.findIndex((item) => String(item.id) === String(generateForm.partnerId))))
const approvalLaunchNodes = computed(() => {
  const nodes = approvalLaunchConfig.value?.nodes || []
  return nodes.filter((node) => nodeTypeValue(node) === 'approval')
})
const approvalParallelLaunchNodes = computed(() => approvalLaunchNodes.value.filter(isReconcileParallelStartNode))
const approvalSerialLaunchNodes = computed(() => approvalLaunchNodes.value.filter((node) => !isReconcileParallelStartNode(node)))

function buildParams(pageNo, pageSize) {
  const params = {
    pageNum: pageNo,
    pageSize,
    statementMonth: queryForm.statementMonth,
    partnerName: queryForm.partnerName,
    moldNo: queryForm.moldNo,
    sourceNo: queryForm.sourceNo,
    bizType: queryForm.bizType,
    status: queryForm.status,
    archiveStatus: queryForm.archiveStatus,
  }
  const key = trimText(keyword.value)
  if (key) params.statementNo = key
  if (!isInternalUser.value) params.bizType = defaultExternalBizType()
  return params
}

async function queryRows(pageNo, pageSize) {
  if (!initialized.value) {
    completePaging([])
    return
  }
  try {
    const res = await reconcileStatementApi.list(buildParams(pageNo, pageSize), isSupplierUser.value)
    const list = (res?.rows || res?.data?.rows || res?.data || []).map(normalizeRow)
    total.value = Number(res?.total ?? res?.data?.total ?? list.length) || 0
    if (pageNo === 1) rows.value = list
    else rows.value = rows.value.concat(list)
    completePaging(list)
  } catch (error) {
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载对账单失败')
  } finally {
    loaded.value = true
  }
}

function completePaging(list) {
  if (paging.value?.complete) paging.value.complete(list)
}
function reload() {
  loaded.value = false
  detail.value = { statement: {}, details: [] }
  paging.value?.reload()
}
function handleSearch() { reload() }
function selectStatus(value) { queryForm.status = value; reload() }
function selectBizType(value) {
  bizTypeTab.value = value
  queryForm.bizType = value === 'all' ? '' : value
  reload()
}
function openFilter() { filterPopup.value?.open('bottom') }
function closeFilter() { filterPopup.value?.close() }
function onFilterPopupChange(event) { filterVisible.value = !!event.show }
function confirmFilter() { closeFilter(); reload() }
function resetFilter() {
  Object.assign(queryForm, { statementMonth: '', partnerName: '', moldNo: '', sourceNo: '', bizType: '', status: '', archiveStatus: '' })
  bizTypeTab.value = 'all'
}

async function openDetail(row) {
  detailPopup.value?.open('bottom')
  detail.value = { statement: normalizeRow(row), details: [] }
  detailLoading.value = true
  try {
    const res = await reconcileStatementApi.detail(row.id, isSupplierUser.value)
    const payload = res?.data || res || {}
    detail.value = {
      statement: normalizeRow(payload.statement || row),
      details: (payload.details || []).map(normalizeDetailRow),
    }
  } catch (error) {
    toast.showErrorToast(error.message || '加载对账明细失败')
  } finally {
    detailLoading.value = false
  }
}
function closeDetail() { detailPopup.value?.close() }

async function openGenerate() {
  Object.assign(generateForm, { statementMonth: '', bizType: 'material', partnerId: '', partnerName: '', moldNo: '', remark: '' })
  previewRows.value = []
  previewSummary.value = {}
  approvalLaunchConfig.value = null
  resetApprovalOverrideForm()
  generatePopup.value?.open('bottom')
  const tasks = [loadApprovalLaunchConfig()]
  if (!supplierOptions.value.length) tasks.push(loadSupplierOptions())
  await Promise.all(tasks)
}
function closeGenerate() { generatePopup.value?.close() }
function closePreview() { previewPopup.value?.close() }
function selectGenerateMonth(event) { generateForm.statementMonth = event.detail.value }
function selectGenerateBizType(event) { generateForm.bizType = generateBizTypes[Number(event.detail.value)]?.value || 'material' }
function selectGeneratePartner(event) {
  const partner = supplierOptions.value[Number(event.detail.value)] || {}
  generateForm.partnerId = partner.id || ''
  generateForm.partnerName = partner.partnerName || ''
}
async function loadSupplierOptions() {
  try {
    const res = await procureSupplierApi.list({ pageNum: 1, pageSize: 1000 })
    supplierOptions.value = (res?.rows || res?.data?.rows || res?.data || [])
      .map((item) => ({ ...item, partnerName: item.partnerName || item.supplierName || item.name || '' }))
      .filter((item) => item.partnerName)
  } catch (error) {
    toast.showErrorToast(error.message || '加载供应商列表失败')
  }
}
async function loadApprovalLaunchConfig() {
  approvalLaunchLoading.value = true
  try {
    const res = await reconcileStatementApi.launchConfig(RECONCILE_WORKFLOW_PROCESS_CODE)
    approvalLaunchConfig.value = res?.data || res || {}
    approvalLaunchNodes.value.forEach((node) => {
      const users = launchNodeCandidateUsers(node)
      if (users.length === 1) approvalOverrideForm[launchNodeCode(node)] = users[0].value
    })
  } catch (error) {
    approvalLaunchConfig.value = null
    toast.showErrorToast(error.message || '读取采购对账审批模板失败，请检查流程定义')
  } finally {
    approvalLaunchLoading.value = false
  }
}
function resetApprovalOverrideForm() {
  Object.keys(approvalOverrideForm).forEach((key) => delete approvalOverrideForm[key])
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
  return ['QUALITY_CONFIRM', 'WAREHOUSE_CONFIRM'].includes(launchNodeCode(node))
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
function selectedLaunchNodeUser(node = {}) {
  const selectedId = Number(approvalOverrideForm[launchNodeCode(node)] || 0)
  return launchNodeCandidateUsers(node).find((user) => user.value === selectedId) || null
}
function launchNodeCandidateIndex(node = {}) {
  const users = launchNodeCandidateUsers(node)
  const index = users.findIndex((user) => user.value === Number(approvalOverrideForm[launchNodeCode(node)] || 0))
  return Math.max(index, 0)
}
function selectLaunchNodeUser(node, event) {
  const user = launchNodeCandidateUsers(node)[Number(event.detail.value)]
  if (user) approvalOverrideForm[launchNodeCode(node)] = user.value
}
function buildApproverOverrides() {
  return approvalLaunchNodes.value.map((node) => {
    const userId = Number(approvalOverrideForm[launchNodeCode(node)] || 0)
    return { nodeCode: launchNodeCode(node), roleIds: [], userIds: userId ? [userId] : [] }
  })
}
function validateApprovalOverrides() {
  if (!approvalLaunchNodes.value.length) {
    toast.showToast('未读取到采购对账审批模板，请先检查流程定义')
    return false
  }
  const missingNode = approvalLaunchNodes.value.find((node) => !Number(approvalOverrideForm[launchNodeCode(node)] || 0))
  if (missingNode) {
    toast.showToast(`请选择${launchNodeName(missingNode)}审批人`)
    return false
  }
  return true
}
function validateGenerateForm() {
  if (!generateForm.statementMonth || !generateForm.bizType || !generateForm.partnerId) {
    toast.showToast('请选择月份、业务类型和供应商/加工方')
    return false
  }
  return true
}
async function previewStatement() {
  if (!validateGenerateForm()) return
  if (previewLoading.value) return
  previewLoading.value = true
  try {
    const res = await reconcileStatementApi.preview({ ...generateForm })
    const payload = res?.data || res || {}
    previewSummary.value = payload
    previewRows.value = (payload.rows || []).map(normalizeDetailRow)
    generatePopup.value?.close()
    previewPopup.value?.open('bottom')
  } catch (error) {
    toast.showErrorToast(error.message || '预览对账单失败')
  } finally {
    previewLoading.value = false
  }
}
function generateStatement() {
  if (!previewRows.value.length || generateLoading.value) return
  if (!validateApprovalOverrides()) {
    closePreview()
    generatePopup.value?.open('bottom')
    return
  }
  uni.showModal({ title: '确认生成', content: '生成后将进入对账流程，是否继续？', confirmColor: '#2563eb', success: async (res) => {
    if (!res.confirm) return
    generateLoading.value = true
    try {
      const result = await reconcileStatementApi.generate({ ...generateForm, approverOverrides: buildApproverOverrides() })
      toast.showSuccessToast(`生成成功${result?.data?.statementNo ? `：${result.data.statementNo}` : ''}`)
      closePreview()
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
async function exportStatement(row) {
  if (!row?.id) return
  uni.showLoading({ title: '正在导出', mask: true })
  try {
    const file = await reconcileStatementApi.downloadExport(row.id, isSupplierUser.value, `${row.statementNo || 'statement'}.xlsx`)
    uni.hideLoading()
    openExportedFile(file)
    toast.showSuccessToast('对账单导出成功')
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error.message || '对账单导出失败')
  }
}
function openExportedFile(file) {
  const filePath = typeof file === 'string' ? file : file?.tempFilePath
  const fileName = typeof file === 'string' ? `statement_export_${Date.now()}.xlsx` : (file?.fileName || `statement_export_${Date.now()}.xlsx`)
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
  uni.openDocument({
    filePath,
    showMenu: true,
    fail: () => {
      if (typeof uni.saveFile === 'function') {
        uni.saveFile({ tempFilePath: filePath, success: () => toast.showSuccessToast('文件已保存'), fail: () => {} })
      }
    }
  })
}

function confirmStatement(row) {
  if (!row?.id) return
  uni.showModal({
    title: '确认对账单',
    content: `确认 ${row.statementNo || ''} 无异议并归档吗？`,
    confirmColor: '#2563eb',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await reconcileStatementApi.confirm(row.id)
        toast.showSuccessToast('对账单已确认')
        closeDetail()
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '确认失败')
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
    content: `确认作废 ${row.statementNo || ''} 吗？`,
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
  return isSupplierUser.value && hasAnyPermission(['supplier:reconcile:confirm']) && row?.status === 'internal_confirmed'
}
function canCancel(row) {
  return canShowCancelAction.value
    && row?.status !== 'cancelled'
    && row?.archiveStatus !== 'archived'
}
function normalizeRow(row = {}) {
  return {
    ...row,
    id: row.id ?? row.ID,
    statementNo: row.statementNo ?? row.statement_no,
    statementMonth: row.statementMonth ?? row.statement_month,
    bizType: row.bizType ?? row.biz_type,
    bizTypeLabel: row.bizTypeLabel ?? row.biz_type_label,
    partnerName: row.partnerName ?? row.partner_name,
    moldNo: row.moldNo ?? row.mold_no,
    status: row.status,
    statusLabel: row.statusLabel ?? row.status_label,
    ledgerCount: row.ledgerCount ?? row.ledger_count,
    exceptionCount: row.exceptionCount ?? row.exception_count,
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
  }
}
function normalizeDetailRow(row = {}) {
  return {
    ...row,
    id: row.id ?? row.ID,
    ledgerNo: row.ledgerNo ?? row.ledger_no,
    sourceChainText: row.sourceChainText ?? row.source_chain_text,
    partName: row.partName ?? row.part_name,
    materialName: row.materialName ?? row.material_name,
    businessAction: row.businessAction ?? row.business_action,
    businessActionLabel: row.businessActionLabel ?? row.business_action_label,
    amountWithTax: row.amountWithTax ?? row.amount_with_tax,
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
    outsourceOrderNo: row.outsourceOrderNo ?? row.outsource_order_no,
    processName: row.processName ?? row.process_name,
    operationName: row.operationName ?? row.operation_name,
    partNo: row.partNo ?? row.part_no,
    partName: row.partName ?? row.part_name,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
  }
}
function defaultExternalBizType() { return hasAnyRole(['processor']) ? 'outsource' : '' }
function bizTypeText(value, label) { return label || bizTypeOptions.find((item) => item.value === value)?.text || displayText(value) }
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
  if (['internal_confirmed', 'internal_confirming', 'generated'].includes(value)) return 'status-pill primary'
  if (['supplier_disputed', 'dispute_processing'].includes(value)) return 'status-pill warning'
  if (['internal_rejected', 'cancelled'].includes(value)) return 'status-pill danger'
  return 'status-pill muted'
}
function archiveStatusText(row = {}) {
  if (row.archiveStatusLabel) return row.archiveStatusLabel
  if (row.archiveStatus === 'archived' || row.archivedAt) return '已归档'
  return '未归档'
}
function amountText(value) {
  const amount = toNumber(value, 0)
  return `¥${amount.toFixed(2)}`
}
function plainMoney(value) {
  return toNumber(value, 0).toFixed(2)
}
function taxRateText(value) {
  if (value === undefined || value === null || value === '') return '-'
  const num = Number(value)
  if (!Number.isFinite(num)) return displayText(value)
  return `${(num > 1 ? num : num * 100).toFixed(2)}%`
}
function templateInvoiceAmount(statement = {}) {
  const invoiceAmount = statement.invoiceAmount ?? statement.invoice_amount
  if (invoiceAmount !== undefined && invoiceAmount !== null && invoiceAmount !== '') return invoiceAmount
  const baseAmount = toNumber(statement.amountWithTax, 0) - toNumber(statement.adjustmentAmount, 0)
  return Number((baseAmount - roundingAmount(statement)).toFixed(2))
}
function roundingAmount(statement = {}) {
  const baseAmount = toNumber(statement.amountWithTax, 0) - toNumber(statement.adjustmentAmount, 0)
  return Number((baseAmount - Math.floor(baseAmount)).toFixed(2))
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
  return ['part_outsource', 'process_outsource', 'outsource'].includes(String(statement.bizType || '')) || String(statement.partnerName || '').includes('铂锐迪')
}
function outsourceCounterpartyName(statement = {}) {
  return isInternalUser.value ? displayText(statement.partnerName) : '委托方'
}
function outsourceAmount(list = [], purchaseType) {
  return list
    .filter((item) => String(item.purchaseType || item.bizType || '') === purchaseType)
    .reduce((sum, item) => sum + toNumber(item.amountWithTax, 0), 0)
}
function detailSubjectText(row = {}) {
  return displayText(row.partName || row.partNo || row.processName || row.operationName || row.materialName || row.materialNo, '未维护对象')
}
function toNumber(value, fallback) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : fallback }
function dateTimeText(value) { return value ? String(value).replace('T', ' ').slice(0, 16) : '-' }
function trimText(value) { return value == null ? '' : String(value).trim() }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function rowKey(item, index) { return item.id || item.statementNo || index }

onLoad(async (options = {}) => {
  entryMode.value = trimText(options.entry)
  if (options.bizType) {
    queryForm.bizType = trimText(options.bizType)
    bizTypeTab.value = queryForm.bizType || 'all'
  }
  if (entryMode.value === 'supplier') {
    uni.setNavigationBarTitle({ title: '供应商对账' })
  }
  initialized.value = await authGuard(ACCESS_PERMISSIONS)
  if (initialized.value) reload()
})
onShow(() => {
  if (!initialized.value) return
  if (!firstShowHandled.value) {
    firstShowHandled.value = true
    return
  }
  if (loaded.value) reload()
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 0; box-sizing:border-box; }
.summary-card { min-height:174rpx; padding:28rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 12rpx 28rpx rgba(15,23,42,.05); display:flex; align-items:center; box-sizing:border-box; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:40rpx; font-weight:900; line-height:1.2; }
.page-subtitle { display:block; margin-top:12rpx; color:#64748b; font-size:25rpx; line-height:1.55; }
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#eef6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#2563eb; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#2563eb; font-size:24rpx; font-weight:800; }
.type-tabs,.status-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.type-tabs-inner,.status-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.type-tab,.status-tab { min-width:122rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.type-tab.active,.status-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.type-tab text,.status-tab text { font-size:25rpx; font-weight:900; line-height:1; }
.query-toolbar { margin-top:22rpx; display:flex; align-items:center; }
.search-bar { flex:1; min-width:0; }
.generate-btn { height:82rpx; margin:0 0 0 12rpx; padding:0 18rpx; border:0; border-radius:18rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.generate-btn text { margin-left:4rpx; font-size:26rpx; font-weight:900; }
.filter-btn { height:82rpx; margin:0 0 0 12rpx; padding:0 22rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.filter-btn text { margin-left:8rpx; font-size:26rpx; font-weight:900; }
.filter-btn.active { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.stat-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.stat-item { min-height:92rpx; margin-right:10rpx; padding:14rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.stat-item:last-child { margin-right:0; }
.stat-item text:first-child { display:block; color:#0f172a; font-size:27rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.stat-item text:last-child { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.statement-list { padding:18rpx 24rpx 0; }
.table-shell { padding-bottom:8rpx; }
.statement-table-scroll { width:100%; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.statement-table { min-width:2300rpx; background:#fff; }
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
.table-cell.archive { width:130rpx; text-align:center; }
.table-cell.action { width:260rpx; }
.link-text { color:#2563eb; font-weight:900; }
.action-links { display:flex; align-items:center; justify-content:center; }
.action-links text { margin-right:14rpx; color:#2563eb; font-size:23rpx; font-weight:900; }
.action-links text:last-child { margin-right:0; }
.action-links .danger-link { color:#ef4444; }
.action-links .muted-link { color:#fca5a5; }
.statement-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.card-head { display:flex; align-items:center; }
.statement-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.statement-icon text { color:#2563eb; font-size:25rpx; font-weight:900; }
.statement-icon.violet { background:#f5f3ff; }
.statement-icon.violet text { color:#7c3aed; }
.statement-icon.green { background:#f0fdf4; }
.statement-icon.green text { color:#16a34a; }
.card-main { flex:1; min-width:0; }
.card-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { min-width:88rpx; height:48rpx; margin-left:12rpx; padding:0 14rpx; border-radius:24rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; border:2rpx solid #e2e8f0; background:#f8fafc; color:#64748b; }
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
.amount-row { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fbfdff; border:2rpx solid #edf2f7; display:flex; align-items:center; justify-content:space-between; }
.amount-row text { color:#64748b; font-size:22rpx; }
.card-foot { margin-top:18rpx; display:flex; align-items:center; justify-content:space-between; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-left:12rpx; display:flex; align-items:center; }
.mini-btn { min-width:82rpx; height:54rpx; margin:0 0 0 8rpx; padding:0 16rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.success-soft-btn { border:2rpx solid #bbf7d0; background:#f0fdf4; color:#16a34a; }
.danger-soft-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.primary-btn { border:0; background:#2563eb; color:#fff; }
.empty-card { margin:20rpx 24rpx; padding:40rpx 24rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.page-bottom-space { height:140rpx; }
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:12rpx; color:#334155; font-size:24rpx; font-weight:900; }
.picker-field { min-height:76rpx; padding:0 22rpx; border-radius:18rpx; background:#f8fafc; color:#0f172a; font-size:26rpx; display:flex; align-items:center; box-sizing:border-box; }
.filter-actions,.form-actions { margin-top:26rpx; display:flex; align-items:center; }
.action-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.action-btn:first-child { margin-left:0; }
.generate-panel { height:86vh; display:flex; flex-direction:column; }
.generate-scroll { flex:1; min-height:0; margin-top:8rpx; }
.generate-actions { flex-shrink:0; margin-top:18rpx; padding-top:18rpx; border-top:2rpx solid #f1f5f9; }
.required-label::before { content:'*'; margin-right:8rpx; color:#ef4444; }
.approval-picker-section { margin-top:26rpx; padding:20rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fbfdff; box-sizing:border-box; }
.approval-picker-head { display:flex; align-items:center; justify-content:space-between; }
.approval-picker-head .label { margin-bottom:0; }
.approval-picker-head > text:last-child { color:#64748b; font-size:21rpx; }
.approval-picker-list { margin-top:18rpx; }
.approval-parallel-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); column-gap:14rpx; }
.approval-picker-item { min-width:0; margin-top:18rpx; }
.approval-parallel-grid .approval-picker-item { margin-top:0; }
.approval-picker-label { display:block; margin-bottom:10rpx; color:#334155; font-size:23rpx; font-weight:900; }
.approval-picker-field { min-height:70rpx; padding:0 16rpx; justify-content:space-between; border:2rpx solid #e2e8f0; background:#fff; font-size:23rpx; }
.approval-picker-field text { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-picker-field.placeholder { color:#94a3b8; }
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
.detail-money text:first-child { display:block; color:#2563eb; font-size:42rpx; font-weight:900; }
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
.detail-section { margin-top:18rpx; }
.outsource-summary-card { margin-top:18rpx; padding:18rpx; border-radius:18rpx; background:#f5f3ff; border:2rpx solid #ddd6fe; box-sizing:border-box; }
.outsource-summary-grid { margin-top:12rpx; }
.detail-section-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:12rpx; }
.detail-section-head text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.detail-section-head text:last-child { color:#64748b; font-size:23rpx; }
.loading-text,.mini-empty { padding:28rpx; border-radius:14rpx; background:#f8fafc; color:#64748b; font-size:24rpx; text-align:center; }
.detail-row-card { margin-bottom:12rpx; padding:18rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.detail-row-head { display:flex; align-items:flex-start; justify-content:space-between; }
.detail-row-title { display:block; color:#0f172a; font-size:26rpx; font-weight:900; line-height:1.35; }
.detail-row-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.detail-row-money { margin-left:14rpx; color:#2563eb; font-size:25rpx; font-weight:900; white-space:nowrap; }
.detail-row-info { margin-top:12rpx; display:flex; align-items:center; justify-content:space-between; }
.detail-row-info text { color:#64748b; font-size:22rpx; }
.detail-row-extra { margin-top:12rpx; display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-row-extra text { margin:0 8rpx 8rpx 0; padding:10rpx; border-radius:10rpx; background:#f8fafc; color:#475569; font-size:21rpx; line-height:1.35; word-break:break-all; }
.detail-row-chain { display:block; margin-top:12rpx; padding:12rpx; border-radius:12rpx; background:#f8fafc; color:#475569; font-size:22rpx; line-height:1.4; }
</style>
