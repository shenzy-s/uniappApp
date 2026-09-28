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
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多待办"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">我的待办</text>
              <text class="page-subtitle">同步电脑端消息管理我的待办，集中处理流程审批任务</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索标题/单号/节点"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>筛选</text>
            </button>
          </view>

          <scroll-view scroll-x class="type-tabs" :show-scrollbar="false">
            <view class="type-tabs-inner">
              <view
                v-for="item in quickTypeOptions"
                :key="item.value"
                :class="queryForm.businessType === item.value ? 'type-tab active' : 'type-tab'"
                @click="selectBusinessType(item.value)"
              >
                <text>{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">待办列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="compose" size="34" color="#94a3b8" />
        <text class="empty-title">暂无待办任务</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="todo-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="todo-card" @click="openDetail(item, 'view')">
          <view class="todo-head">
            <view class="todo-icon">
              <text>办</text>
            </view>
            <view class="todo-main">
              <text class="todo-title">{{ displayText(item.title || item.processName || item.businessNo, '流程待办') }}</text>
              <text class="todo-subtitle">{{ businessTypeText(item.businessType) }} · {{ displayText(item.businessNo, '暂无单号') }}</text>
            </view>
            <view class="status-pill">
              <text>待处理</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ displayText(item.nodeName || item.currentNodeName, '-') }}</text>
              <text class="metric-label">当前节点</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.initiatorName || item.starterName || item.createdBy, '-') }}</text>
              <text class="metric-label">发起人</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateTimeText(item.createdAt || item.createTime || item.startTime) }}</text>
              <text class="metric-label">到达时间</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.processName || item.instanceTitle || item.remark, '点击查看流程详情') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item, 'view')">查看</button>
              <button class="primary-soft-btn mini-btn" @click.stop="openDetail(item, 'approve')">处理</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选待办</text>
            <text class="popup-subtitle">按业务类型和关键词筛选我的待办</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">关键词</text>
          <uni-easyinput v-model="queryForm.keyword" placeholder="标题/业务单号/节点" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">业务类型</text>
          <uni-data-checkbox v-model="queryForm.businessType" mode="button" :localdata="businessTypeOptions" selected-color="#2f7df6" />
        </view>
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
            <text class="popup-title">{{ detailTitle }}</text>
            <text class="popup-subtitle">{{ businessTypeText(detailInstance.businessType) }} · {{ displayText(detailInstance.businessNo || currentRow.businessNo) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view v-if="detailLoading" class="detail-load-state">正在加载审批详情...</view>
          <view v-else-if="detailLoadError" class="detail-load-error">
            <text>{{ detailLoadError }}</text>
            <button class="ghost-btn mini-btn" @click="retryDetail">重新加载</button>
          </view>

          <view v-if="!detailLoading && !detailLoadError" class="detail-grid">
            <view class="detail-item"><text>流程名称</text><text>{{ displayText(detailInstance.processName || currentRow.processName) }}</text></view>
            <view class="detail-item"><text>当前节点</text><text>{{ displayText(detailInstance.currentNodeName || currentRow.nodeName) }}</text></view>
            <view class="detail-item"><text>发起人</text><text>{{ displayText(detailInstance.initiatorName || currentRow.initiatorName || currentRow.starterName) }}</text></view>
            <view class="detail-item"><text>发起时间</text><text>{{ dateTimeText(detailInstance.startTime || currentRow.createdAt) }}</text></view>
            <view class="detail-item wide"><text>任务标题</text><text>{{ displayText(detailInstance.title || currentRow.title) }}</text></view>
          </view>

          <view v-if="!detailLoading && !detailLoadError && isAttachedSquareApproval" class="detail-section">
            <view class="detail-section-head">
              <text>附图方料订单信息</text>
              <text>{{ displayText(purchaseDetailSource.requestNo || purchaseDetailSource.orderNo || currentRow.businessNo) }}</text>
            </view>
            <view class="detail-grid detail-sub-grid">
              <view class="detail-item"><text>设计要求交期</text><text>{{ displayText(purchaseDetailSource.designExpectedDate, '-') }}</text></view>
              <view class="detail-item"><text>最终要求到货日期</text><text>{{ displayText(purchaseDetailSource.finalExpectedDate, '-') }}</text></view>
              <view class="detail-item wide"><text>采购比价门禁</text><text>{{ accountingGateText(purchaseDetailSource.manualAccountingGate) }}</text></view>
            </view>
          </view>

          <view v-if="!detailLoading && !detailLoadError && showPurchaseDetail" class="detail-section purchase-detail-entry">
            <view class="detail-section-head">
              <view>
                <text>{{ purchaseDetailTitle }}</text>
                <text class="detail-section-caption">ERP 当前明细共 {{ purchaseDetailRows.length }} 条</text>
              </view>
              <text>{{ purchaseDetailRows.length ? '可查看' : '暂无明细' }}</text>
            </view>
            <view v-if="purchaseDetailLoading" class="empty-flow">正在读取 ERP 权威采购明细...</view>
            <view v-else-if="purchaseDetailError" class="detail-load-error purchase-detail-error">
              <text>{{ purchaseDetailError }}</text>
              <button class="ghost-btn mini-btn" @click="retryPurchaseDetail">重新加载</button>
            </view>
            <view v-else class="purchase-detail-entry-row">
              <text>采购申请 {{ displayText(purchaseDetailSource.requestNo || purchaseDetailSource.orderNo || currentRow.businessNo) }}</text>
              <button
                class="primary-soft-btn mini-btn"
                :disabled="!purchaseDetailRows.length"
                @click="openPurchaseDetail"
              >查看采购明细</button>
            </view>
          </view>

          <view v-if="!detailLoading && !detailLoadError && isOutsourceApproval" class="detail-section">
            <view class="detail-section-head"><text>委外价格审批依据</text><text>内部可见</text></view>
            <view v-if="outsourcePricingLoading" class="empty-flow">正在加载核算与报价明细...</view>
            <view v-else-if="outsourcePricingError" class="outsource-price-error">{{ outsourcePricingError }}</view>
            <OutsourcePricingDetail v-else-if="outsourceApprovalDetail" :data="outsourceApprovalDetail" />
            <view v-else class="empty-flow">当前审批未关联委外工单价格明细</view>
          </view>

          <view v-if="!detailLoading && !detailLoadError" class="detail-section">
            <view class="detail-section-head">
              <text>审批流程</text>
              <text>{{ timelineNodes.length }} 个节点</text>
            </view>
            <view v-if="!timelineNodes.length" class="empty-flow">暂无流程节点</view>
            <view v-for="(node, index) in timelineNodes" :key="node.key || index" :class="['flow-row', flowClass(node)]">
              <view class="flow-rail">
                <view class="flow-dot"><text>{{ index + 1 }}</text></view>
              </view>
              <view class="flow-card">
                <view class="flow-head">
                  <text class="flow-title">{{ displayText(node.nodeName || node.node_name, '流程节点') }}</text>
                  <text class="flow-status">{{ nodeStatusText(node.status) }}</text>
                </view>
                <text class="flow-people">{{ peopleText(node) }}</text>
                <text v-if="node.actionComment || node.action_comment" class="flow-comment">{{ node.actionComment || node.action_comment }}</text>
              </view>
            </view>
          </view>

          <view v-if="!detailLoading && !detailLoadError" class="detail-section">
            <view class="detail-section-head">
              <text>审批记录</text>
              <text>{{ records.length }} 条</text>
            </view>
            <view v-if="!records.length" class="empty-flow">暂无审批记录</view>
            <view v-for="record in records" :key="record.id || `${record.nodeName}-${record.actionTime}`" class="record-row">
              <text class="record-title">{{ displayText(record.nodeName, '审批节点') }} · {{ actionText(record.action) }}</text>
              <text class="record-subtitle">{{ displayText(record.approverName, '-') }} · {{ dateTimeText(record.actionTime) }}</text>
              <text v-if="record.comment" class="record-comment">{{ record.comment }}</text>
            </view>
          </view>

          <view v-if="!detailLoading && !detailLoadError && detailMode === 'approve'" class="detail-section action-section">
            <view class="detail-section-head">
              <text>审批处理</text>
              <text>当前任务</text>
            </view>
            <view v-if="isAttachedDeliveryApproval" class="approval-date-field">
              <text class="approval-date-label">最终要求到货日期</text>
              <picker mode="date" :value="approveForm.expectedDate" @change="handleExpectedDateChange">
                <view class="approval-date-picker">
                  <text>{{ approveForm.expectedDate || '请选择最终要求到货日期' }}</text>
                  <uni-icons type="calendar" size="18" color="#64748b" />
                </view>
              </picker>
            </view>
            <uni-easyinput v-model="approveForm.comment" type="textarea" placeholder="请输入审批意见" :input-border="false" :styles="inputStyles" />
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="isRepairBusiness" class="primary-soft-btn action-btn" @click="openRepairBusiness">查看整修单</button>
          <button v-if="detailMode === 'approve'" class="danger-soft-btn action-btn" :disabled="saving || !canSubmitApproval" @click="submitApprove('reject')">驳回</button>
          <button v-if="detailMode === 'approve'" class="primary-btn action-btn" :disabled="saving || !canSubmitApproval" @click="submitApprove('approve')">通过</button>
        </view>
      </view>
    </uni-popup>
    <uni-popup ref="purchaseDetailPopup" type="bottom" background-color="#ffffff">
      <view class="purchase-detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ purchaseDetailTitle }}</text>
            <text class="popup-subtitle">
              {{ displayText(purchaseDetailSource.requestNo || purchaseDetailSource.orderNo || currentRow.businessNo) }} · 共 {{ purchaseDetailRows.length }} 条
            </text>
          </view>
          <button class="popup-close" @click="purchaseDetailPopup?.close()">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="purchase-detail-scroll">
          <view v-if="purchaseDetailLoading" class="detail-load-state">正在读取 ERP 权威采购明细...</view>
          <view v-else-if="purchaseDetailError" class="detail-load-error">
            <text>{{ purchaseDetailError }}</text>
            <button class="ghost-btn mini-btn" @click="retryPurchaseDetail">重新加载</button>
          </view>
          <view v-else-if="!purchaseDetailRows.length" class="empty-flow">ERP 当前未返回采购明细</view>
          <view v-else class="purchase-detail-list">
            <view v-for="row in purchaseDetailRows" :key="row.key" class="purchase-detail-row">
              <view class="purchase-detail-row-head">
                <text class="purchase-detail-seq">#{{ row.seq }}</text>
                <view>
                  <text class="purchase-detail-name">{{ displayText(row.materialName || row.materialNo, '未命名物料') }}</text>
                  <text class="purchase-detail-code">{{ displayText(row.materialNo, '暂无编码') }}</text>
                </view>
                <text class="purchase-detail-status">{{ displayText(row.statusLabel, '待下单') }}</text>
              </view>
              <view class="purchase-detail-fields">
                <view><text>材质</text><text>{{ displayText(row.materialMark) }}</text></view>
                <view><text>规格</text><text>{{ displayText(row.specification) }}</text></view>
                <view><text>材料类型</text><text>{{ displayText(row.materialTypeLabel || row.materialType || row.materialCategoryLabel || row.materialCategory) }}</text></view>
                <view><text>数量</text><text>{{ displayText(row.quantity, '0') }}{{ row.unit ? ` ${row.unit}` : '' }}</text></view>
                <view><text>图纸</text><text>{{ displayText(row.drawingStatusLabel || row.drawingStatus) }}</text></view>
                <view><text>供应商</text><text>{{ displayText(row.supplierName) }}</text></view>
              </view>
              <text v-if="row.modifyReason" class="purchase-detail-note">修改原因：{{ row.modifyReason }}</text>
            </view>
          </view>
        </scroll-view>
        <view class="purchase-detail-footer">
          <button class="ghost-btn action-btn" @click="purchaseDetailPopup?.close()">关闭</button>
        </view>
      </view>
    </uni-popup>
    <AttachedOrderCostingPopup ref="attachedOrderCostingPopup" @updated="handleAttachedOrderCostingUpdated" />
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { workflowTodoApi } from '../api/workflow/todo'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { REPAIR_ENTRY_TYPE, resolveRepairMobilePath } from '@/utils/repairNavigation'
import { resolveDesignOrderTodoContext } from '../utils/designApprovalNavigation'
import { resolvePurchaseManagerApprovalRoute } from '../utils/purchaseApprovalNavigation'
import { entrustInquiryApi } from '@/api/entrust/inquiry'
import { designOrderApi } from '@/api/design/order'
import OutsourcePricingDetail from '@/components/entrust/OutsourcePricingDetail.vue'
import AttachedOrderCostingPopup from '../../design/components/AttachedOrderCostingPopup.vue'

const ACCESS_PERMISSIONS = ['workflow:todo:list', 'workflow:myTodo:list', 'workflow:list', 'workflow:process:query']
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const purchaseDetailPopup = ref(null)
const attachedOrderCostingPopup = ref(null)
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const saving = ref(false)
const currentRow = ref({})
const detailData = ref({})
const detailLoading = ref(false)
const detailLoadError = ref('')
const purchaseApprovalDetail = ref(null)
const purchaseDetailLoading = ref(false)
const purchaseDetailError = ref('')
const outsourceApprovalDetail = ref(null)
const outsourcePricingLoading = ref(false)
const outsourcePricingError = ref('')
const detailMode = ref('view')
const approveForm = reactive({ taskId: null, action: '', comment: '', approvalVersion: '', expectedDate: '' })
const queryForm = reactive({ keyword: '', businessType: '' })
const toast = useToast()

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '18rpx',
  color: '#0f172a'
}

const businessTypeOptions = [
  { text: '全部', value: '' },
  { text: '设计订单', value: 'design_order' },
  { text: '采购申请', value: 'purchase_request' },
  { text: '交期变更', value: 'delivery_change' },
  { text: '委外下单', value: 'outsource_order' },
  { text: '设变申请', value: 'design_change' },
  { text: '委外发料', value: 'entrust_material_supply_task' },
  { text: '委外发料组', value: 'entrust_material_supply_group' }
]
const quickTypeOptions = businessTypeOptions
const businessTypeMap = businessTypeOptions.reduce((result, item) => {
  result[item.value] = item.text
  return result
}, {})

const showEmpty = computed(() => loaded.value && rows.value.length === 0)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条待办`)
const detailInstance = computed(() => detailData.value.instance || detailData.value.processInstance || {})
const timelineNodes = computed(() => detailData.value.nodes || detailData.value.nodeList || [])
const records = computed(() => detailData.value.records || detailData.value.recordList || [])
const detailTitle = computed(() => displayText(detailInstance.value.title || currentRow.value.title || detailInstance.value.processName, '待办详情'))
const detailBusinessData = computed(() => {
  const data = detailData.value.data || {}
  return detailData.value.businessData
    || detailData.value.business_data
    || data.businessData
    || data.business_data
    || {}
})
const purchaseDetailSource = computed(() => purchaseApprovalDetail.value || detailBusinessData.value || {})
const purchaseDetailRows = computed(() => {
  const source = purchaseDetailSource.value || {}
  const rows = source.items
    || source.details
    || source.materialDetails
    || source.material_details
    || []
  if (!Array.isArray(rows)) return []
  return rows.map((item, index) => normalizePurchaseDetailRow(item, index))
})
const designOrderTodoContext = computed(() => resolveDesignOrderTodoContext(currentRow.value, detailData.value))
const isDesignOrderMaterialApproval = computed(() => designOrderTodoContext.value.isDedicatedApproval)
const isAttachedSquareApproval = computed(() => {
  const processCode = firstText(
    detailInstance.value.processCode,
    detailInstance.value.process_code,
    currentRow.value.processCode,
    currentRow.value.process_code
  ).toLowerCase()
  return processCode === 'design_new_model_attached_square_approval'
    || designOrderTodoContext.value.nodeCode.toUpperCase() === 'ATTACHED_ORDER_DELIVERY_APPROVAL'
})
const showPurchaseDetail = computed(() => isAttachedSquareApproval.value || isDesignOrderMaterialApproval.value)
const purchaseDetailTitle = computed(() => (
  isAttachedSquareApproval.value ? '采购明细' : '采购物料明细'
))
const isAttachedDeliveryApproval = computed(() => (
  resolveDesignOrderTodoContext(currentRow.value, detailData.value).nodeCode.toUpperCase()
  === 'ATTACHED_ORDER_DELIVERY_APPROVAL'
))
const repairBusinessContext = computed(() => ({ ...currentRow.value, ...detailInstance.value }))
const outsourceBusinessContext = computed(() => {
  const data = detailData.value.data || {}
  const businessData = detailData.value.businessData || detailData.value.business_data || data.businessData || data.business_data || {}
  const payload = detailInstance.value.payload || detailData.value.payload || data.payload || {}
  return { ...currentRow.value, ...detailInstance.value, ...payload, ...businessData }
})
const isOutsourceApproval = computed(() => {
  const source = outsourceBusinessContext.value
  const businessType = firstText(source.businessType, source.business_type).toLowerCase()
  const processCode = firstText(source.processCode, source.process_code, source.templateCode, source.template_code).toLowerCase()
  return businessType === 'outsource_order' || businessType === 'outsource_order_approval' || processCode === 'outsource_order_approval'
})
const canSubmitApproval = computed(() => (
  !detailLoading.value
  && !detailLoadError.value
  && (!isOutsourceApproval.value || Boolean(outsourceApprovalDetail.value && !outsourcePricingError.value))
))
const isRepairBusiness = computed(() => {
  const source = repairBusinessContext.value
  const nested = source.payload || source.businessData || source.business_data || {}
  return [REPAIR_ENTRY_TYPE.QUALITY, REPAIR_ENTRY_TYPE.STANDARD].includes(
    String(source.businessType ?? source.business_type ?? nested.businessType ?? nested.business_type ?? '')
  )
})

function firstText(...values) {
  for (const value of values) {
    if (value == null) continue
    const text = String(value).trim()
    if (text) return text
  }
  return ''
}

function normalizePurchaseDetailRow(item = {}, index = 0) {
  const source = item && typeof item === 'object' ? item : {}
  return {
    ...source,
    key: String(source.id ?? source.detailId ?? source.detail_id ?? source.seq ?? index),
    seq: source.seq ?? source.lineNo ?? source.line_no ?? index + 1,
    materialNo: source.materialNo ?? source.material_no ?? '',
    materialName: source.materialName ?? source.material_name ?? source.partName ?? source.part_name ?? '',
    materialMark: source.materialMark ?? source.material_mark ?? '',
    specification: source.specification ?? '',
    materialType: source.materialType ?? source.material_type ?? '',
    materialTypeLabel: source.materialTypeLabel ?? source.material_type_label ?? '',
    materialCategory: source.materialCategory ?? source.material_category ?? '',
    materialCategoryLabel: source.materialCategoryLabel ?? source.material_category_label ?? '',
    quantity: source.quantity ?? source.qty ?? 0,
    unit: source.unit ?? '',
    drawingStatus: source.drawingStatus ?? source.drawing_status ?? '',
    drawingStatusLabel: source.drawingStatusLabel ?? source.drawing_status_label ?? '',
    statusLabel: source.statusLabel ?? source.status_label ?? '',
    supplierName: source.supplierName ?? source.supplier_name ?? '',
    modifyReason: source.modifyReason ?? source.modify_reason ?? ''
  }
}

function accountingGateText(gate = {}) {
  if (!gate || typeof gate !== 'object') return '-'
  return gate.blocked ? '等待人工核价' : '已解除'
}

function localTodayText() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function handleExpectedDateChange(event) {
  approveForm.expectedDate = event?.detail?.value || ''
}

function resolveApprovalVersion(detail = {}, row = {}) {
  const instance = detail.instance || detail.processInstance || {}
  const data = detail.data || {}
  const payload = instance.payload || detail.payload || data.payload || {}
  const businessData = detail.businessData || detail.business_data || data.businessData || data.business_data || {}
  return firstText(
    detail.approvalVersion,
    detail.approval_version,
    instance.approvalVersion,
    instance.approval_version,
    data.approvalVersion,
    data.approval_version,
    payload.approvalVersion,
    payload.approval_version,
    businessData.approvalVersion,
    businessData.approval_version,
    row.approvalVersion,
    row.approval_version,
    row.version
  )
}

function normalizeRows(res) {
  const source = res?.rows ?? res?.data?.rows ?? res?.data?.list ?? res?.data ?? []
  if (Array.isArray(source)) return source
  if (Array.isArray(source?.records)) return source.records
  if (Array.isArray(source?.list)) return source.list
  return []
}

function normalizeWorkflowDetail(res) {
  const detail = res?.data ?? res
  if (!detail || typeof detail !== 'object' || Array.isArray(detail) || !Object.keys(detail).length) {
    throw new Error('流程详情未返回有效数据')
  }
  return detail
}

function resolveTotal(res, list) {
  return Number(res?.total ?? res?.data?.total ?? res?.data?.count ?? list.length) || 0
}

function buildParams(pageNo, pageSize) {
  const params = {
    pageNum: pageNo,
    pageSize,
    businessType: queryForm.businessType
  }
  const word = (queryForm.keyword || keyword.value || '').trim()
  if (word) {
    params.keyword = word
    params.searchValue = word
  }
  return params
}

async function queryRows(pageNo, pageSize) {
  try {
    const res = await workflowTodoApi.list(buildParams(pageNo, pageSize))
    const list = normalizeRows(res).map((item) => normalizeTodo(item))
    total.value = resolveTotal(res, list)
    loaded.value = true
    const noMore = total.value ? pageNo * pageSize >= total.value : list.length < pageSize
    if (paging.value?.completeByNoMore) {
      paging.value.completeByNoMore(list, noMore)
    } else {
      rows.value = pageNo === 1 ? list : rows.value.concat(list)
    }
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载我的待办失败')
  }
}

function normalizeTodo(item = {}) {
  const context = resolveDesignOrderTodoContext(item)
  return {
    ...item,
    id: item.id ?? item.taskId ?? item.task_id,
    taskId: item.taskId ?? item.task_id ?? item.id ?? context.taskId,
    instanceId: item.instanceId ?? item.instance_id ?? item.processInstanceId ?? item.process_instance_id ?? context.instanceId,
    title: item.title || item.taskTitle || item.processTitle,
    businessId: item.businessId ?? item.business_id ?? item.requestId ?? item.request_id ?? context.businessId,
    businessNo: item.businessNo ?? item.business_no ?? item.requestNo ?? item.request_no ?? context.businessNo,
    businessType: item.businessType ?? item.business_type ?? context.businessType,
    nodeName: item.nodeName ?? item.node_name ?? item.currentNodeName,
    processName: item.processName ?? item.process_name,
    createdAt: item.createdAt ?? item.created_at ?? item.createTime
  }
}

function reload() {
  paging.value?.reload()
}

function handleSearch() {
  queryForm.keyword = keyword.value.trim()
  reload()
}

function selectBusinessType(value) {
  queryForm.businessType = value
  reload()
}

function openFilter() {
  queryForm.keyword = keyword.value
  filterPopup.value?.open()
}

function closeFilter() {
  filterPopup.value?.close()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event.show)
}

function confirmFilter() {
  keyword.value = queryForm.keyword.trim()
  closeFilter()
  reload()
}

function resetFilter() {
  queryForm.keyword = ''
  queryForm.businessType = ''
  keyword.value = ''
  closeFilter()
  reload()
}

function isOutsourceOrderTodo(row = {}) {
  const businessType = firstText(row.businessType, row.business_type).toLowerCase()
  const processCode = firstText(
    row.processCode,
    row.process_code,
    row.templateCode,
    row.template_code
  ).toLowerCase()
  return ['outsource_order', 'outsource_order_approval'].includes(businessType)
    || processCode === 'outsource_order_approval'
}

function openOutsourceOrder(row = {}) {
  const orderId = firstText(row.businessId, row.business_id, row.orderId, row.order_id)
  const orderNo = firstText(row.businessNo, row.business_no, row.orderNo, row.order_no)
  const query = orderId && /^\d+$/.test(orderId)
    ? `?orderId=${encodeURIComponent(orderId)}`
    : (orderNo ? `?orderNo=${encodeURIComponent(orderNo)}` : '')
  uni.navigateTo({ url: `/pages/entrust/myOrder/index${query}` })
}

function isAttachedOrderCostingTodo(row = {}) {
  return firstText(row.businessType, row.business_type).toLowerCase() === 'purchase_attached_order_costing'
}

function attachedOrderCostingTodoId(row = {}) {
  return firstText(row.id, row.taskId, row.task_id, row.todoId, row.todo_id)
}

function attachedOrderCostingTaskId(row = {}) {
  return firstText(row.businessId, row.business_id, row.taskBusinessId, row.task_business_id)
}

async function handleAttachedOrderCostingUpdated() {
  reload()
}

async function openDetail(row, mode = 'view') {
  const item = normalizeTodo(row)

  if (isOutsourceOrderTodo(item)) {
    openOutsourceOrder(item)
    return
  }

  const purchaseApprovalRoute = resolvePurchaseManagerApprovalRoute(item, {
    mode,
    from: 'workflow-todo',
  })
  if (purchaseApprovalRoute.canRoute) {
    uni.navigateTo({ url: purchaseApprovalRoute.url })
    return
  }

  if (isAttachedOrderCostingTodo(item)) {
    const todoId = attachedOrderCostingTodoId(item)
    const taskId = attachedOrderCostingTaskId(item)
    if (!todoId && !taskId) {
      toast.showErrorToast('缺少核价待办 ID，请刷新后重试')
      return
    }
    attachedOrderCostingPopup.value?.open(todoId || taskId, {
      taskId,
      readOnly: mode !== 'approve'
    })
    return
  }
  let prefetchedDetail = null
  let prefetchedDetailError = null
  if (item.instanceId) {
    try {
      prefetchedDetail = normalizeWorkflowDetail(await workflowTodoApi.detail(item.instanceId))
      const detailPurchaseApprovalRoute = resolvePurchaseManagerApprovalRoute({
        ...item,
        detail: prefetchedDetail,
      }, {
        mode,
        from: 'workflow-todo',
      })
      if (detailPurchaseApprovalRoute.canRoute) {
        uni.navigateTo({ url: detailPurchaseApprovalRoute.url })
        return
      }
    } catch (error) {
      prefetchedDetailError = error
    }
  }

  currentRow.value = item
  detailMode.value = mode
  detailData.value = { instance: item, nodes: [], records: [] }
  const initialContext = resolveDesignOrderTodoContext(item)
  approveForm.taskId = initialContext.taskId || item.taskId || item.id
  approveForm.action = ''
  approveForm.comment = ''
  approveForm.approvalVersion = ''
  approveForm.expectedDate = localTodayText()
  detailLoading.value = false
  detailLoadError.value = ''
  purchaseApprovalDetail.value = null
  purchaseDetailLoading.value = false
  purchaseDetailError.value = ''
  outsourceApprovalDetail.value = null
  outsourcePricingError.value = ''
  detailPopup.value?.open()
  await loadCurrentDetail(prefetchedDetail, prefetchedDetailError)
}

async function loadCurrentDetail(prefetchedDetail = null, prefetchedDetailError = null) {
  const item = normalizeTodo(currentRow.value)
  detailLoading.value = true
  detailLoadError.value = ''
  try {
    if (prefetchedDetailError) {
      throw prefetchedDetailError
    }
    if (prefetchedDetail) {
      detailData.value = prefetchedDetail
    } else if (item.instanceId) {
      const res = await workflowTodoApi.detail(item.instanceId)
      const nextDetail = res?.data ?? res
      if (!nextDetail || typeof nextDetail !== 'object' || Array.isArray(nextDetail) || !Object.keys(nextDetail).length) {
        throw new Error('流程详情未返回有效数据')
      }
      detailData.value = nextDetail
    } else {
      detailData.value = { instance: item, nodes: [], records: [] }
    }
    const context = resolveDesignOrderTodoContext(item, detailData.value)
    approveForm.taskId = context.taskId || approveForm.taskId
    approveForm.approvalVersion = resolveApprovalVersion(detailData.value, item)
    await loadPurchaseApprovalDetail()
    await loadOutsourcePricingDetail()
  } catch (error) {
    detailLoadError.value = error?.message || '加载待办详情失败，请重试'
    toast.showErrorToast(detailLoadError.value)
  } finally {
    detailLoading.value = false
  }
}

async function retryDetail() {
  await loadCurrentDetail()
}

async function loadPurchaseApprovalDetail() {
  if (!showPurchaseDetail.value) return
  purchaseDetailLoading.value = false
  purchaseDetailError.value = ''
  if (isAttachedSquareApproval.value) {
    purchaseApprovalDetail.value = detailBusinessData.value
    return
  }

  const businessId = firstText(
    designOrderTodoContext.value.businessId,
    currentRow.value.businessId,
    currentRow.value.business_id,
    detailInstance.value.businessId,
    detailInstance.value.business_id
  )
  if (!/^\d+$/.test(businessId)) {
    purchaseApprovalDetail.value = null
    purchaseDetailError.value = '审批明细缺少有效业务 ID，无法读取 ERP 明细。'
    return
  }

  purchaseDetailLoading.value = true
  try {
    const response = await designOrderApi.detail(businessId)
    if (Number(response?.code) !== 200) {
      throw new Error(response?.message || 'ERP 权威采购明细读取失败')
    }
    const detail = response?.data || response
    if (!detail || typeof detail !== 'object' || Array.isArray(detail)) {
      throw new Error('ERP 权威采购明细返回为空')
    }
    purchaseApprovalDetail.value = detail
    approveForm.approvalVersion = resolveApprovalVersion(detail, currentRow.value) || approveForm.approvalVersion
  } catch (error) {
    purchaseApprovalDetail.value = null
    purchaseDetailError.value = error?.message || 'ERP 权威采购明细读取失败，请重试'
  } finally {
    purchaseDetailLoading.value = false
  }
}

function retryPurchaseDetail() {
  loadPurchaseApprovalDetail()
}

function openPurchaseDetail() {
  if (!purchaseDetailRows.value.length) {
    toast.showToast('暂无可查看的采购明细')
    return
  }
  purchaseDetailPopup.value?.open()
}

async function loadOutsourcePricingDetail() {
  if (!isOutsourceApproval.value) return
  const source = outsourceBusinessContext.value
  const orderId = Number(source.businessId ?? source.business_id ?? source.orderId ?? source.order_id ?? 0)
  if (!orderId) { outsourcePricingError.value = '审批数据缺少委外工单 ID'; return }
  outsourcePricingLoading.value = true
  outsourcePricingError.value = ''
  try {
    const response = await entrustInquiryApi.orderApprovalDetail(orderId)
    if (response.code !== 200) throw new Error(response.message || '加载委外价格明细失败')
    outsourceApprovalDetail.value = response.data || null
  } catch (error) {
    outsourcePricingError.value = error?.message || '加载委外价格明细失败'
  } finally {
    outsourcePricingLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close()
  purchaseDetailPopup.value?.close()
  detailLoading.value = false
  detailLoadError.value = ''
  purchaseApprovalDetail.value = null
  purchaseDetailLoading.value = false
  purchaseDetailError.value = ''
  outsourceApprovalDetail.value = null
  outsourcePricingError.value = ''
}

function submitApprove(action) {
  if (!approveForm.taskId) return toast.showToast('未获取到待办任务')
  if (!canSubmitApproval.value) return toast.showErrorToast('委外价格明细未加载，暂不能审批')
  if (action === 'approve' && isAttachedDeliveryApproval.value && !approveForm.expectedDate) {
    return toast.showErrorToast('请选择最终要求到货日期后再通过审批')
  }
  uni.showModal({
    title: action === 'approve' ? '确认通过' : '确认驳回',
    content: action === 'approve' ? '确认通过当前待办吗？' : '确认驳回当前待办吗？',
    confirmColor: action === 'approve' ? '#2563eb' : '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      saving.value = true
      try {
        const payload = {
          taskId: approveForm.taskId,
          action,
          comment: approveForm.comment
        }
        if (approveForm.approvalVersion) payload.approvalVersion = approveForm.approvalVersion
        if (action === 'approve' && isAttachedDeliveryApproval.value) payload.expectedDate = approveForm.expectedDate
        await workflowTodoApi.approve(payload)
        toast.showSuccessToast('处理成功')
        closeDetail()
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '审批处理失败')
      } finally {
        saving.value = false
      }
    }
  })
}

function businessTypeText(value) {
  return businessTypeMap[value] || value || '流程待办'
}

function openRepairBusiness() {
  const source = repairBusinessContext.value
  const nested = source.payload || source.businessData || source.business_data || {}
  const target = resolveRepairMobilePath({
    path: source.path || source.routePath || source.route_path || nested.path || nested.routePath || nested.route_path || '/abnormal/repair',
    query: source.query || source.routeQuery || source.route_query || nested.query || nested.routeQuery || nested.route_query,
    data: nested,
    businessType: source.businessType ?? source.business_type,
    flowType: source.flowType ?? source.flow_type,
    repairId: source.repairId ?? source.repair_order_id ?? source.repairOrderId,
    repairNo: source.repairNo ?? source.repair_no ?? source.businessNo ?? source.business_no,
    exceptionId: source.exceptionId ?? source.exception_id,
    autoOpen: 1,
    from: 'workflow-todo',
  })
  closeDetail()
  uni.navigateTo({ url: target.url })
}

function dateTimeText(value) {
  if (!value) return '-'
  const text = String(value).replace('T', ' ')
  return text.length > 16 ? text.slice(0, 16) : text
}

function displayText(value, fallback = '-') {
  const text = value == null ? '' : String(value).trim()
  return text || fallback
}

function rowKey(item, index) {
  return item.id || item.taskId || item.instanceId || `${item.businessNo || 'todo'}-${index}`
}

function nodeStatusText(status = '') {
  const labels = {
    waiting: '待流转',
    pending: '待审批',
    approved: '已通过',
    rejected: '已驳回',
    completed: '已完成'
  }
  return labels[status] || status || '待处理'
}

function flowClass(node = {}) {
  if (node.status === 'approved' || node.status === 'completed') return 'is-done'
  if (node.status === 'rejected') return 'is-danger'
  if (node.status === 'pending') return 'is-current'
  return ''
}

function peopleText(node = {}) {
  const people = node.pendingUsers || node.pending_users || node.approverUsers || node.approver_users || []
  const names = Array.isArray(people) ? people.map((item) => {
    if (typeof item === 'string') return item
    return item.nickName || item.nick_name || item.userName || item.user_name || item.assigneeName || item.assignee_name
  }).filter(Boolean) : []
  const actionUser = node.actionUserName || node.action_user_name
  if (actionUser) names.unshift(actionUser)
  return names.length ? names.join('、') : '暂无处理人'
}

function actionText(action = '') {
  const labels = {
    submit: '提交',
    approve: '通过',
    reject: '驳回',
    cancel: '撤销',
    transfer: '转交'
  }
  return labels[action] || action || '-'
}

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
.type-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.type-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.type-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.type-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.type-tab text { font-size:25rpx; font-weight:900; line-height:1; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.todo-list { padding:18rpx 24rpx 0; }
.todo-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.todo-head { display:flex; align-items:center; }
.todo-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#fff7ed; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.todo-icon text { color:#ea580c; font-size:25rpx; font-weight:900; }
.todo-main { flex:1; min-width:0; }
.todo-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { min-width:96rpx; height:48rpx; margin-left:12rpx; padding:0 16rpx; border-radius:24rpx; background:#fff7ed; color:#ea580c; border:2rpx solid #fed7aa; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.metric-item { min-height:104rpx; margin-right:10rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item:last-child { margin-right:0; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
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
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:12rpx; color:#334155; font-size:24rpx; font-weight:900; }
.filter-actions,.form-actions { margin-top:26rpx; display:flex; align-items:center; }
.action-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; }
.action-btn:first-child { margin-left:0; }
.detail-panel { height:86vh; display:flex; flex-direction:column; }
.detail-scroll { flex:1; min-height:0; margin-top:18rpx; }
.detail-load-state { padding:48rpx 20rpx; color:#64748b; font-size:24rpx; text-align:center; }
.detail-load-error { padding:20rpx; border:2rpx solid #fecaca; border-radius:14rpx; background:#fff1f2; color:#be123c; font-size:23rpx; line-height:1.5; }
.detail-load-error .mini-btn { width:auto; margin:16rpx 0 0; color:#be123c; }
.detail-grid { display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-item { min-height:84rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.detail-item.wide { grid-column:1 / span 2; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:800; line-height:1.4; word-break:break-all; }
.detail-section { margin-top:16rpx; padding:18rpx; border-radius:16rpx; background:#fff; border:2rpx solid #e2e8f0; }
.detail-section-head { display:flex; align-items:center; justify-content:space-between; }
.detail-section-head text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.detail-section-head text:last-child { color:#64748b; font-size:23rpx; }
.detail-section-head > view { min-width:0; }
.detail-section-head > view > text { display:block; }
.detail-section-caption { margin-top:6rpx; color:#64748b; font-size:21rpx; font-weight:400; }
.detail-sub-grid { margin-top:16rpx; }
.purchase-detail-entry-row { margin-top:16rpx; min-height:72rpx; padding:14rpx 16rpx; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.purchase-detail-entry-row > text { min-width:0; flex:1; color:#475569; font-size:23rpx; line-height:1.4; word-break:break-all; }
.purchase-detail-entry-row .mini-btn { flex-shrink:0; margin:0; }
.purchase-detail-error { margin-top:16rpx; }
.purchase-detail-panel { height:86vh; display:flex; flex-direction:column; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.purchase-detail-scroll { flex:1; min-height:0; margin-top:18rpx; }
.purchase-detail-list { padding-bottom:12rpx; }
.purchase-detail-row { margin-bottom:14rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e2e8f0; }
.purchase-detail-row-head { display:flex; align-items:flex-start; gap:12rpx; }
.purchase-detail-seq { width:42rpx; height:42rpx; flex:0 0 42rpx; border-radius:50%; background:#dbeafe; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:20rpx; font-weight:900; }
.purchase-detail-row-head > view { min-width:0; flex:1; }
.purchase-detail-name,.purchase-detail-code { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.purchase-detail-name { color:#0f172a; font-size:26rpx; font-weight:900; }
.purchase-detail-code { margin-top:5rpx; color:#64748b; font-size:21rpx; }
.purchase-detail-status { margin-left:auto; color:#2563eb; font-size:21rpx; font-weight:900; white-space:nowrap; }
.purchase-detail-fields { margin-top:14rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; }
.purchase-detail-fields view { min-width:0; padding:10rpx; border-radius:10rpx; background:#fff; border:1rpx solid #edf2f7; }
.purchase-detail-fields text { display:block; word-break:break-all; }
.purchase-detail-fields text:first-child { color:#64748b; font-size:20rpx; }
.purchase-detail-fields text:last-child { margin-top:5rpx; color:#0f172a; font-size:22rpx; line-height:1.35; }
.purchase-detail-note { display:block; margin-top:10rpx; color:#64748b; font-size:21rpx; line-height:1.4; word-break:break-all; }
.purchase-detail-footer { padding-top:16rpx; }
.purchase-detail-footer .action-btn { margin-left:0; }
.outsource-price-error { margin-top:16rpx; padding:16rpx; border-radius:12rpx; background:#fff1f2; color:#be123c; font-size:23rpx; }
.empty-flow { margin-top:18rpx; color:#94a3b8; font-size:24rpx; text-align:center; }
.flow-row { margin-top:18rpx; display:flex; align-items:flex-start; }
.flow-rail { width:52rpx; flex-shrink:0; display:flex; justify-content:center; }
.flow-dot { width:42rpx; height:42rpx; border-radius:50%; background:#e2e8f0; color:#64748b; display:flex; align-items:center; justify-content:center; }
.flow-dot text { font-size:21rpx; font-weight:900; }
.flow-card { flex:1; min-width:0; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.flow-row.is-done .flow-dot { background:#dcfce7; color:#16a34a; }
.flow-row.is-current .flow-dot { background:#dbeafe; color:#2563eb; }
.flow-row.is-danger .flow-dot { background:#fee2e2; color:#dc2626; }
.flow-head { display:flex; align-items:flex-start; justify-content:space-between; }
.flow-title { color:#0f172a; font-size:26rpx; font-weight:900; }
.flow-status { margin-left:12rpx; color:#2563eb; font-size:22rpx; font-weight:900; flex-shrink:0; }
.flow-people,.flow-comment { display:block; margin-top:10rpx; color:#475569; font-size:23rpx; line-height:1.45; }
.record-row { margin-top:14rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.record-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; }
.record-subtitle,.record-comment { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.action-section { padding-bottom:24rpx; }
.approval-date-field { margin:18rpx 0; display:grid; gap:10rpx; }
.approval-date-label { font-size:24rpx; font-weight:700; color:#334155; }
.approval-date-picker { min-height:78rpx; padding:0 22rpx; border:1rpx solid #dbe5f1; border-radius:14rpx; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; color:#0f172a; font-size:25rpx; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
