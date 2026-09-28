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
      :default-page-size="PAGE_SIZE"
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
              <text class="page-title">委外工单</text>
              <text class="page-subtitle">进行中 {{ openCount }} 张 / 原料收货 {{ materialCount }} 张 / 共 {{ total || rows.length }} 张</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>张</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索工单号/项目编号/项目名称"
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

          <scroll-view scroll-x class="stage-tabs" :show-scrollbar="false">
            <view class="stage-tabs-inner">
              <view v-for="item in stageOptions" :key="item.value" :class="stageTabClass(item.value)" @click="selectStage(item.value)">
                <text>{{ item.label }}</text>
                <text class="status-count">{{ stageCount(item.value) }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">工单列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button class="refresh-btn app-refresh-button" @click="refreshList">
              <uni-icons type="refreshempty" size="18" color="#334155" />
              <text>刷新</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无委外工单</text>
        <text class="empty-desc">请调整状态、阶段或搜索条件后重试</text>
      </view>

      <view v-else class="order-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="order-card" @click="openDetail(item)">
          <view class="card-head">
            <view class="card-main">
              <text class="card-title">{{ displayText(item.orderNo) }}</text>
              <text class="card-subtitle">{{ displayText(item.supplierName) }} · {{ displayText(item.projectNo) }}</text>
            </view>
            <view :class="statusClass(item)"><text>{{ displayOrderStatus(item) }}</text></view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ moneyText(orderAmount(item)) }}</text>
              <text class="metric-label">总金额</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ outsourceTypeText(item.outsourceType) }}</text>
              <text class="metric-label">委外类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateText(item.deliveryDate) }}</text>
              <text class="metric-label">交期</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">项目名称</text>
              <text class="info-value">{{ displayText(item.projectName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">模具号</text>
              <text class="info-value">{{ displayText(firstMoldCode(item)) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">制单日期</text>
              <text class="info-value">{{ dateTimeText(item.createdAt) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.quoteNote || item.remark, '暂无备注') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">预览</button>
              <button class="primary-soft-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="isOperationOrder(item)" class="ghost-btn mini-btn" @click.stop="openDispatchTrace(item)">发送轨迹</button>
              <button v-if="canShowSupplyBtn(item)" class="warning-btn mini-btn" @click.stop="openSupply(item)">供料</button>
              <button v-if="item.status === 'open' && item.stage !== 'shipping' && item.stage !== 'delivered'" class="danger-soft-btn mini-btn" @click.stop="openCancel(item)">撤单</button>
              <button v-if="canConfirmReturn(item)" class="primary-btn mini-btn return-mini-btn" :disabled="returnConfirming" @click.stop="confirmReturn(item)">退货到货</button>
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
            <text class="popup-title">筛选委外工单</text>
            <text class="popup-subtitle">按状态、阶段、工单号和项目编号筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">工单号</text><uni-easyinput v-model="queryForm.orderNo" placeholder="请输入工单号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">项目编号</text><uni-easyinput v-model="queryForm.projectNo" placeholder="请输入项目编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">模具号</text><uni-easyinput v-model="queryForm.moldNo" placeholder="请输入模具号" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">阶段</text>
          <uni-data-checkbox v-model="queryForm.stage" mode="button" :localdata="stageFilterOptions" selected-color="#2f7df6" />
        </view>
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
            <text class="popup-title">{{ displayText(detail.orderNo, '委外工单详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.supplierName) }} · {{ displayOrderStatus(detail) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail)">
            <view class="overview-main">
              <text class="overview-title">{{ displayText(detail.projectName) }}</text>
              <text class="overview-desc">{{ displayText(detail.projectNo) }} · {{ outsourceTypeText(detail.outsourceType) }}</text>
            </view>
          </view>

          <view class="detail-grid">
            <view class="detail-item"><text>工单号</text><text>{{ displayText(detail.orderNo) }}</text></view>
            <view class="detail-item"><text>供应商</text><text>{{ displayText(detail.supplierName) }}</text></view>
            <view class="detail-item"><text>项目编号</text><text>{{ displayText(detail.projectNo) }}</text></view>
            <view class="detail-item"><text>模具号</text><text>{{ displayText(firstMoldCode(detail)) }}</text></view>
            <view class="detail-item"><text>总金额</text><text class="price-text">{{ moneyText(orderAmount(detail)) }}</text></view>
            <view class="detail-item"><text>交期</text><text>{{ dateText(detail.deliveryDate) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ detail.status || '-' }}</text></view>
            <view class="detail-item"><text>阶段</text><text>{{ stageText(detail.stage) }}</text></view>
            <view class="detail-item wide"><text>供应商联系人</text><text>{{ [detail.supplierContact, detail.supplierPhone].filter(Boolean).join(' / ') || '-' }}</text></view>
            <view class="detail-item wide"><text>收货地址</text><text>{{ displayText(detail.supplierAddress) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.quoteNote || detail.remark, '暂无备注') }}</text></view>
          </view>

          <view class="section-row">
            <text class="section-title small">工单明细</text>
            <text class="section-tip">{{ scopeItems(detail).length }} 项</text>
          </view>
          <view v-if="!scopeItems(detail).length" class="empty-mini">暂无明细</view>
          <view v-for="(part, index) in scopeItems(detail)" :key="`${part.part_no || part.partNo || index}`" class="part-card">
            <view class="part-head">
              <view>
                <text class="part-title">{{ displayText(part.part_name || part.partName || part.part_no || part.partNo) }}</text>
                <text class="part-subtitle">{{ displayText(part.part_no || part.partNo) }} · {{ displayText(part.mold_code || part.moldCode) }}</text>
              </view>
              <text class="qty-text">x{{ part.qty || 1 }}</text>
            </view>
            <view class="part-meta">
              <text>材料 {{ displayText(part.material) }}</text>
              <text>规格 {{ displayText(part.spec) }}</text>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button class="primary-soft-btn action-btn" :disabled="exporting" @click="exportOrder(detail)">
            {{ exporting ? '导出中' : '导出工单' }}
          </button>
          <button v-if="isOperationOrder(detail)" class="ghost-btn action-btn" @click="openDispatchTrace(detail)">发送轨迹</button>
          <button v-if="canShowSupplyBtn(detail)" class="warning-btn action-btn" @click="openSupply(detail)">供料处理</button>
          <button v-if="detail.status === 'open' && detail.stage !== 'shipping' && detail.stage !== 'delivered'" class="danger-soft-btn action-btn" @click="openCancel(detail)">撤单</button>
          <button v-if="canConfirmReturn(detail)" class="primary-btn action-btn" :disabled="returnConfirming" @click="confirmReturn(detail)">{{ returnConfirming ? '确认中...' : '退货到货' }}</button>
        </view>
      </view>
    </uni-popup>
    <uni-popup ref="supplyPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ isOperationSupplyOrder ? '备料处理' : '供料处理' }}</text>
            <text class="popup-subtitle">{{ supplyOrderNo }} · {{ supplySourceText }}</text>
          </view>
          <button class="popup-close" @click="closeSupply">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view v-if="isOperationSupplyOrder" class="operation-supply-tip">工序委外仅允许本厂发货；提交发货后，系统同步视为加工方已收货并进入后续生产。</view>
          <view v-if="supplyLoading" class="empty-mini">正在加载供料数据...</view>
          <view v-else class="supply-overall"><text>供料总体状态</text><text>{{ supplyOverallStatusText }}</text></view>
          <view v-if="!supplyLoading && !supplyParts.length" class="empty-mini">当前工单暂无可供料明细</view>
          <view v-for="part in supplyParts" :key="part.id" class="part-card">
            <view class="part-head">
              <view>
                <text class="part-title">{{ displayText(part.part_no || part.partNo) }}</text>
                <text class="part-subtitle">{{ displayText(part.mold_code || part.moldCode) }} · {{ displayText(part.part_name || part.partName) }}</text>
              </view>
              <text class="qty-text">余 {{ numberText(part.remaining_qty ?? part.remainingQty) }}</text>
            </view>
            <view class="part-meta">
              <text>需求 {{ numberText(part.order_qty ?? part.orderQty) }}</text>
              <text>已发 {{ numberText(part.shipped_qty ?? part.shippedQty) }}</text>
              <text>待发 {{ numberText(part.pending_supply_qty ?? part.pendingSupplyQty ?? part.remaining_qty ?? part.remainingQty) }}</text>
              <text>缺口 {{ numberText(part.shortage_qty ?? part.shortageQty) }}</text>
              <text>物料库 {{ numberText(part.inventory_qty ?? part.inventoryQty) }}</text>
              <text>半成品 {{ numberText(part.semi_finished_qty ?? part.semiFinishedQty) }}</text>
            </view>
          </view>
          <view v-if="supplyTasks.length" class="supply-section">
            <view class="supply-section-head"><text>备料任务</text><text>{{ supplyTasks.length }} 条</text></view>
            <view v-for="task in supplyTasks" :key="task.id" class="supply-record">
              <view><text>{{ task.partName || task.partNo || '备料任务' }}</text><text>{{ task.partNo || '-' }} · {{ sourceText(task.sourceType) }} · 数量 {{ numberText(task.qty) }}</text></view>
              <text>{{ supplyTaskStatusText(task.status) }}</text>
            </view>
          </view>
          <view v-if="supplyShipments.length" class="supply-section">
            <view class="supply-section-head"><text>发货记录</text><text>{{ supplyShipments.length }} 单</text></view>
            <view v-for="shipment in supplyShipments" :key="shipment.id || shipment.shipmentNo" class="shipment-card">
              <view class="supply-record"><view><text>{{ shipment.shipmentNo || '发货单' }}</text><text>{{ sourceText(shipment.sourceType) }} · {{ dateTimeText(shipment.shippedAt) }}</text></view><text>{{ shipmentStatusText(shipment.deliveryStatus) }}</text></view>
              <text v-if="shipment.logisticsCompany || shipment.trackingNo" class="shipment-logistics">{{ [shipment.logisticsCompany, shipment.trackingNo].filter(Boolean).join(' · ') }}</text>
              <view v-for="line in shipment.lines" :key="line.id || line.partNo" class="shipment-line"><text>{{ line.partName || line.partNo }}</text><text>{{ numberText(line.qty) }} · {{ receiptStatusText(line.receiptStatus) }}</text></view>
            </view>
          </view>
          <template v-if="!supplyReadOnly">
            <view class="supply-section"><view class="supply-section-head"><text>本次发货</text><text>{{ supplySourceText }}</text></view></view>
            <view class="field-block">
              <text class="label">供料来源</text>
              <uni-data-checkbox v-model="supplySourceType" mode="button" :localdata="supplySourceOptions" selected-color="#f97316" @change="autoFillSupply" />
            </view>
            <view v-for="part in supplyParts" :key="`ship-${part.id}`" class="field-block compact-field">
              <text class="label">{{ displayText(part.part_no || part.partNo) }} 本次发货量（最多 {{ numberText(supplyMaxQty(part)) }}）</text>
              <uni-easyinput v-model="part._ship_qty" type="number" placeholder="0" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block"><text class="label">物流公司</text><uni-easyinput v-model="supplyForm.logisticsCompany" placeholder="可选" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">运单号</text><uni-easyinput v-model="supplyForm.trackingNo" placeholder="可选" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="supplyForm.remark" type="textarea" placeholder="可选" :input-border="false" :styles="inputStyles" /></view>
          </template>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeSupply">关闭</button>
          <button v-if="supplyData.order?.status === 'open'" class="primary-soft-btn action-btn" :disabled="supplyReconciling || supplySubmitting" @click="reconcileSupply">{{ supplyReconciling ? '匹配中...' : '重新匹配并通知' }}</button>
          <button v-if="!supplyReadOnly" class="warning-btn action-btn" :disabled="supplySubmitting || supplyReconciling || !hasValidSupplyLines" @click="submitSupply">{{ supplySubmitting ? '提交中...' : (isOperationSupplyOrder ? '备料完成并通知取货' : '确认供料') }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="cancelPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">撤单</text>
            <text class="popup-subtitle">{{ displayText(cancelRow.orderNo) }}</text>
          </view>
          <button class="popup-close" @click="closeCancel">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="empty-mini">{{ cancelInfo.message || '请填写撤单原因，确认后将同步网页端撤单逻辑处理库存和待办。' }}</view>
        <view class="field-block">
          <text class="label">撤单原因</text>
          <uni-easyinput v-model="cancelReason" type="textarea" placeholder="请输入撤单原因" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeCancel">取消</button>
          <button class="danger-soft-btn action-btn" :disabled="cancelSubmitting || cancelInfo.can_cancel === false" @click="submitCancel">确认撤单</button>
        </view>
      </view>
    </uni-popup>
    <uni-popup ref="dispatchPopup" type="bottom" background-color="transparent" :is-mask-click="false">
      <OperationDispatchTimeline
        v-if="dispatchOrder.id"
        :order-id="dispatchOrder.id"
        :order-no="dispatchOrder.orderNo"
        @close="closeDispatchTrace"
      />
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { authGuard } from '../router/guard'
import { entrustMyOrderApi } from '@/api/entrust/myOrder'
import OperationDispatchTimeline from '@/components/entrust/OperationDispatchTimeline.vue'
import { normalizeShipments, normalizeSupplyTasks } from '../utils/entrustSupply'
import { useToast } from '../hooks/useToast'
import { displayText, formatNumberText, trimText } from '../utils/processorShared'

const PAGE_SIZE = 10
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const supplyPopup = ref(null)
const cancelPopup = ref(null)
const dispatchPopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const selectedStage = ref('')
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const exporting = ref(false)
const supplyLoading = ref(false)
const supplySubmitting = ref(false)
const supplyReconciling = ref(false)
const cancelSubmitting = ref(false)
const returnConfirming = ref(false)
const detail = ref({})
const supplyData = ref({})
const supplySourceType = ref('material_stock')
const cancelRow = ref({})
const cancelInfo = ref({})
const cancelReason = ref('')
const dispatchOrder = ref({})

const queryForm = reactive({ status: '', stage: '', orderNo: '', orderId: '', projectNo: '', moldNo: '' })
const supplyForm = reactive({ logisticsCompany: '', trackingNo: '', remark: '' })
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const statusOptions = [
  { text: '全部', value: '' },
  { text: '进行中', value: 'open' },
  { text: '退货中', value: 'returning' },
  { text: '已结案', value: 'closed' },
  { text: '已拒绝', value: 'rejected' },
  { text: '已取消', value: 'cancelled' },
]
const stageOptions = [
  { label: '全部', value: '' },
  { label: '待接', value: 'pending_accept' },
  { label: '收货', value: 'material_receiving' },
  { label: '生产', value: 'producing' },
  { label: '在途', value: 'shipping' },
  { label: '交付', value: 'delivered' },
]
const stageFilterOptions = stageOptions.map((item) => ({ text: item.label, value: item.value }))

const openCount = computed(() => rows.value.filter((item) => item.status === 'open').length)
const materialCount = computed(() => rows.value.filter((item) => item.stage === 'material_receiving').length)
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) count += 1 })
  if (hasText(selectedStage.value)) count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 张委外工单`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const supplyParts = computed(() => Array.isArray(supplyData.value.parts) ? supplyData.value.parts : [])
const supplyTasks = computed(() => normalizeSupplyTasks(supplyData.value.supply_tasks ?? supplyData.value.supplyTasks))
const supplyShipments = computed(() => normalizeShipments(supplyData.value.shipments))
const supplyOrderNo = computed(() => supplyData.value.order?.order_no || supplyData.value.order?.orderNo || '-')
const supplySourceText = computed(() => sourceText(supplySourceType.value))
const supplyOverallStatusText = computed(() => ({
  not_generated: '未生成备料任务',
  pending_ship: '待发货',
  partial_shipped: '部分发货',
  material_shipped: isOperationSupplyOrder.value ? '备料完成，待加工商取货' : '已完成供料',
})[supplyData.value.material_supply_status ?? supplyData.value.materialSupplyStatus] || displayText(supplyData.value.material_supply_status ?? supplyData.value.materialSupplyStatus))
const isOperationSupplyOrder = computed(() => isOperationOrder(supplyData.value.order || {}))
const supplyReadOnly = computed(() => supplyData.value.order?.status !== 'open')
const supplySourceOptions = computed(() => {
  const sources = new Set()
  supplyParts.value.forEach((part) => {
    const allowed = Array.isArray(part.allowed_sources) ? part.allowed_sources : (part.allowedSources || [])
    allowed.forEach((item) => sources.add(item))
  })
  const all = [
    { text: '物料库', value: 'material_stock' },
    { text: '半成品库', value: 'semi_finished_stock' },
    { text: '采购直发', value: 'purchase_direct' },
  ]
  const filtered = all.filter((item) => !sources.size || sources.has(item.value))
  return filtered.length ? filtered : all
})
const hasValidSupplyLines = computed(() => {
  return supplyParts.value.some((part) => {
    const qty = Number(part._ship_qty || 0)
    return qty > 0 && qty <= supplyMaxQty(part)
  })
})

function hasText(value) { return trimText(value).length > 0 }
function isOperationOrder(order = {}) { return String(order.outsourceType ?? order.outsource_type ?? '').trim().toLowerCase() === 'operation' }
function openDispatchTrace(order = {}) {
  if (!isOperationOrder(order) || !order.id) return
  dispatchOrder.value = normalizeOrder(order)
  dispatchPopup.value?.open?.('bottom')
}
function closeDispatchTrace() { dispatchPopup.value?.close?.(); dispatchOrder.value = {} }
function pick(row, keys, fallback = '') {
  for (const key of keys) {
    const value = row?.[key]
    if (value !== undefined && value !== null) return value
  }
  return fallback
}
function normalizeOrder(row = {}) {
  return {
    ...row,
    id: pick(row, ['id']),
    orderNo: pick(row, ['orderNo', 'order_no']),
    supplierName: pick(row, ['supplierName', 'supplier_name']),
    supplierContact: pick(row, ['supplierContact', 'supplier_contact']),
    supplierPhone: pick(row, ['supplierPhone', 'supplier_phone']),
    supplierAddress: pick(row, ['supplierAddress', 'supplier_address']),
    projectName: pick(row, ['projectName', 'project_name']),
    projectNo: pick(row, ['projectNo', 'project_no']),
    outsourceType: pick(row, ['outsourceType', 'outsource_type']),
    totalAmount: pick(row, ['totalAmount', 'total_amount']),
    unitPrice: pick(row, ['unitPrice', 'unit_price']),
    quantity: pick(row, ['quantity'], 1),
    deliveryDate: pick(row, ['deliveryDate', 'delivery_date']),
    createdAt: pick(row, ['createdAt', 'created_at']),
    status: pick(row, ['status']),
    stage: pick(row, ['stage']),
    scopeJson: Array.isArray(pick(row, ['scopeJson', 'scope_json'], [])) ? pick(row, ['scopeJson', 'scope_json'], []) : [],
    linesJson: Array.isArray(pick(row, ['linesJson', 'lines_json'], [])) ? pick(row, ['linesJson', 'lines_json'], []) : [],
    scopeItems: Array.isArray(pick(row, ['scopeItems', 'scope_items'], [])) ? pick(row, ['scopeItems', 'scope_items'], []) : [],
    moldNo: pick(row, ['moldNo', 'mold_no']),
    partNo: pick(row, ['partNo', 'part_no']),
    partName: pick(row, ['partName', 'part_name']),
    quoteNote: pick(row, ['quoteNote', 'quote_note']),
    remark: pick(row, ['remark']),
  }
}
function rowKey(item, index) { return item.id || item.orderNo || String(index) }
function buildQuery(pageNo, pageSize) {
  const query = { page_num: pageNo, page_size: pageSize }
  const text = trimText(keyword.value)
  if (text) {
    if (/^EO-/i.test(text)) query.orderNo = text
    else query.projectNo = text
  }
  if (hasText(queryForm.status)) query.status = queryForm.status
  const stage = queryForm.stage || selectedStage.value
  if (hasText(stage)) query.stage = stage
  if (hasText(queryForm.orderId)) {
    query.orderId = queryForm.orderId
  } else if (hasText(queryForm.orderNo)) {
    query.orderNo = queryForm.orderNo
  }
  if (hasText(queryForm.projectNo)) query.projectNo = queryForm.projectNo
  if (hasText(queryForm.moldNo)) query.moldNo = queryForm.moldNo
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await entrustMyOrderApi.listManagedOrders(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载委外工单失败')
      toast.showErrorToast(response.message || '加载委外工单失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeOrder)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载委外工单失败')
    toast.showErrorToast(error?.message || '加载委外工单失败')
  } finally {
    loading.value = false
  }
}
function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) { paging.value.completeByNoMore(pageList, noMore); return }
  paging.value?.completeByTotal?.(pageList, totalCount)
}
function completePagingError(message) { rows.value = []; total.value = 0; pagingRows.value = []; paging.value?.completeByError?.(message) }
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function handleSearch() { closeFilter(); refreshList() }
function selectStage(value) {
  selectedStage.value = value
  queryForm.stage = value
  refreshList()
}
function stageTabClass(value) { return selectedStage.value === value ? 'stage-tab active' : 'stage-tab' }
function stageCount(value) {
  if (!value) return total.value || rows.value.length
  return rows.value.filter((item) => item.stage === value).length
}
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { selectedStage.value = queryForm.stage; closeFilter(); refreshList() }
function resetFilter() {
  keyword.value = ''
  selectedStage.value = ''
  Object.assign(queryForm, { status: '', stage: '', orderNo: '', orderId: '', projectNo: '', moldNo: '' })
  closeFilter()
  refreshList()
}
function openDetail(row = {}) { detail.value = normalizeOrder(row); detailPopup.value?.open?.('bottom') }
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) { if (!event?.show) detail.value = {} }
function stageText(stage) {
  return {
    pending_accept: '待接单',
    accepted: '已接单',
    material_receiving: '原料收货',
    producing: '生产中',
    shipping: '成品在途',
    delivered: '已交付',
  }[stage] || displayText(stage)
}
function displayOrderStatus(order = {}) {
  if (order.status === 'rejected') return '已拒绝'
  if (order.status === 'cancelled') return '已取消'
  if (order.status === 'returning') return '退货中'
  if (order.status === 'closed' || order.stage === 'delivered') return '已交付'
  return stageText(order.stage || order.status)
}
function statusClass(order = {}) {
  if (order.status === 'rejected' || order.status === 'cancelled') return 'status-pill danger'
  if (order.status === 'returning') return 'status-pill warning'
  if (order.stage === 'delivered' || order.status === 'closed') return 'status-pill success'
  return 'status-pill active'
}
function overviewClass(order = {}) {
  if (order.status === 'rejected' || order.status === 'cancelled') return 'overview-card danger'
  if (order.status === 'returning') return 'overview-card warning'
  if (order.stage === 'delivered' || order.status === 'closed') return 'overview-card success'
  return 'overview-card active'
}
function outsourceTypeText(type) {
  if (type === 'operation') return '工序委外'
  if (type === 'mold') return '模具委外'
  return '零件委外'
}
function dateText(value) { const text = trimText(value).replace('T', ' '); return text ? text.slice(0, 10) : '-' }
function dateTimeText(value) { const text = trimText(value).replace('T', ' '); return text ? text.slice(0, 19) : '-' }
function moneyText(value) {
  const num = Number(value || 0)
  return num > 0 ? `CNY ${formatNumberText(num, 2)}` : '-'
}
function numberText(value) {
  const num = Number(value || 0)
  return Number.isInteger(num) ? String(num) : formatNumberText(num, 3).replace(/\.?0+$/, '')
}
function sourceText(value) {
  if (value === 'material_stock') return '物料库'
  if (value === 'semi_finished_stock') return '半成品库'
  if (value === 'purchase_direct') return '采购直发'
  return displayText(value)
}
function orderAmount(order = {}) {
  const total = Number(order.totalAmount || 0)
  if (total > 0) return total
  const lineTotal = (order.linesJson || []).reduce((sum, line) => sum + Number(line.total_price || line.totalPrice || 0), 0)
  if (lineTotal > 0) return lineTotal
  return Number(order.unitPrice || 0) * Number(order.quantity || 1)
}
function scopeItems(order = {}) { return order.scopeItems?.length ? order.scopeItems : (order.scopeJson || []) }
function firstMoldCode(order = {}) {
  const first = scopeItems(order)[0] || {}
  return first.mold_code || first.moldCode || order.moldNo || ''
}
function canShowSupplyBtn(order = {}) {
  if (order.status === 'open') return ['accepted', 'material_receiving', 'producing'].includes(order.stage)
  return order.status === 'cancelled' || order.status === 'returning'
}
function canCancelOrder(order = {}) {
  if (order.status !== 'open') return false
  return !['shipping', 'delivered'].includes(order.stage)
}
function canConfirmReturn(order = {}) { return order.status === 'returning' }
function supplyMaxQty(part = {}) {
  const remaining = Number(part.remaining_qty ?? part.remainingQty ?? 0)
  if (supplySourceType.value === 'purchase_direct') {
    return Math.min(remaining, Number(part.purchase_qty ?? part.purchaseQty ?? 0))
  }
  if (supplySourceType.value === 'semi_finished_stock') {
    return Math.min(remaining, Number(part.semi_finished_qty ?? part.semiFinishedQty ?? 0))
  }
  return Math.min(remaining, Number(part.inventory_qty ?? part.inventoryQty ?? 0))
}
function autoFillSupply() {
  supplyParts.value.forEach((part) => {
    part._ship_qty = supplyMaxQty(part) > 0 ? supplyMaxQty(part) : 0
  })
}
async function openSupply(order = {}) {
  const target = normalizeOrder(order)
  if (!target.id) return
  supplyPopup.value?.open?.('bottom')
  supplyLoading.value = true
  supplyData.value = {}
  supplySourceType.value = 'material_stock'
  Object.assign(supplyForm, { logisticsCompany: '', trackingNo: '', remark: '' })
  try {
    const response = await entrustMyOrderApi.getSupplyInfo(target.id)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载供料数据失败')
      return
    }
    supplyData.value = response.data || {}
    supplyParts.value.forEach((part) => { part._ship_qty = 0 })
    const first = supplyParts.value.find((part) => part.default_source_type || part.defaultSourceType)
    const preferredSource = first?.default_source_type || first?.defaultSourceType
    supplySourceType.value = supplySourceOptions.value.some((item) => item.value === preferredSource)
      ? preferredSource
      : supplySourceOptions.value[0]?.value || 'material_stock'
    autoFillSupply()
  } finally {
    supplyLoading.value = false
  }
}
function closeSupply() {
  if (!supplySubmitting.value && !supplyReconciling.value) supplyPopup.value?.close?.()
}
async function submitSupply() {
  const invalidPart = supplyParts.value.find((part) => {
    const qty = Number(part._ship_qty || 0)
    return qty > 0 && qty > supplyMaxQty(part)
  })
  if (invalidPart) {
    toast.showErrorToast(`零件 ${displayText(invalidPart.part_no || invalidPart.partNo)} ${sourceText(supplySourceType.value)}可发 ${numberText(supplyMaxQty(invalidPart))}，不能发 ${numberText(invalidPart._ship_qty)}`)
    return
  }
  const lines = supplyParts.value
    .filter((part) => Number(part._ship_qty || 0) > 0 && Number(part._ship_qty || 0) <= supplyMaxQty(part))
    .map((part) => ({ order_part_id: part.id, qty: Number(part._ship_qty || 0) }))
  if (!lines.length) {
    const noStockPart = supplyParts.value.find((part) => supplyMaxQty(part) <= 0)
    if (noStockPart) {
      toast.showErrorToast(`零件 ${displayText(noStockPart.part_no || noStockPart.partNo)} ${sourceText(supplySourceType.value)}库存不足：可发 0`)
      return
    }
    toast.showToast('请填写发货数量')
    return
  }
  supplySubmitting.value = true
  try {
    const response = await entrustMyOrderApi.createSupplyShipment(supplyData.value.order?.id, {
      lines,
      source_type: supplySourceType.value,
      logistics_company: trimText(supplyForm.logisticsCompany) || undefined,
      tracking_no: trimText(supplyForm.trackingNo) || undefined,
      remark: trimText(supplyForm.remark) || undefined,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '供料发货失败')
      return
    }
    const successMessage = isOperationSupplyOrder.value ? '备料完成，已通知加工商取货' : '供料发货成功'
    toast.showSuccessToast(isOperationSupplyOrder.value ? successMessage : (response.message && response.message !== 'success' ? response.message : successMessage))
    closeSupply()
    closeDetail()
    refreshList()
  } finally {
    supplySubmitting.value = false
  }
}
function supplyTaskStatusText(value) { return ({ pending: '待备料', preparing: '备料中', ready: '待取货', shipped: '已发货', completed: '已完成' })[value] || displayText(value) }
function shipmentStatusText(value) { return ({ pending: '待发货', shipped: '已发货', delivered: '已送达', received: '已收货' })[value] || displayText(value) }
function receiptStatusText(value) { return ({ pending: '待收货', received: '已收货', problem: '收货异常' })[value] || displayText(value) }
async function reconcileSupply() {
  const orderId = supplyData.value.order?.id
  if (!orderId || supplyReconciling.value) return
  supplyReconciling.value = true
  try {
    const response = await entrustMyOrderApi.reconcileSupplyTasks(orderId)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '重新匹配供料失败')
      return
    }
    const result = response.data || {}
    const createdCount = Number(result.created_count ?? result.createdCount ?? 0)
    const updatedCount = Number(result.updated_count ?? result.updatedCount ?? 0)
    if (createdCount || updatedCount) {
      toast.showSuccessToast(`已补建 ${createdCount} 条、更新 ${updatedCount} 条供料任务并通知`)
    } else {
      toast.showToast('当前库存和采购订单未产生新的供料任务')
    }
    const infoResponse = await entrustMyOrderApi.getSupplyInfo(orderId)
    if (infoResponse.code === API_CODE_SUCCESS) {
      supplyData.value = infoResponse.data || {}
      supplyParts.value.forEach((part) => { part._ship_qty = 0 })
      const first = supplyParts.value.find((part) => part.default_source_type || part.defaultSourceType)
      const preferredSource = first?.default_source_type || first?.defaultSourceType
      supplySourceType.value = supplySourceOptions.value.some((item) => item.value === preferredSource)
        ? preferredSource
        : supplySourceOptions.value[0]?.value || 'material_stock'
      autoFillSupply()
    }
    refreshList()
  } finally {
    supplyReconciling.value = false
  }
}
async function openCancel(order = {}) {
  cancelRow.value = normalizeOrder(order)
  cancelInfo.value = {}
  cancelReason.value = ''
  cancelPopup.value?.open?.('bottom')
  try {
    const response = await entrustMyOrderApi.getCancelInfo(cancelRow.value.id)
    cancelInfo.value = response.data || {}
    if (response.code !== API_CODE_SUCCESS) toast.showErrorToast(response.message || '加载撤单信息失败')
  } catch (error) {
    toast.showErrorToast(error?.message || '加载撤单信息失败')
  }
}
function closeCancel() {
  if (!cancelSubmitting.value) cancelPopup.value?.close?.()
}
async function submitCancel() {
  if (!trimText(cancelReason.value)) {
    toast.showToast('请填写撤单原因')
    return
  }
  cancelSubmitting.value = true
  try {
    const response = await entrustMyOrderApi.cancelOrder(cancelRow.value.id, { reason: trimText(cancelReason.value) })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '撤单失败')
      return
    }
    toast.showSuccessToast(response.message && response.message !== 'success' ? response.message : '撤单成功')
    closeCancel()
    closeDetail()
    refreshList()
  } finally {
    cancelSubmitting.value = false
  }
}
async function confirmReturn(order = {}) {
  const target = normalizeOrder(order)
  if (!target.id || target.status !== 'returning' || returnConfirming.value) return
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: '确认退货到货',
      content: `确认工单 ${displayText(target.orderNo)} 的退货原料已到货？确认后将恢复库存并关闭工单。`,
      confirmText: '确认到货',
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false),
    })
  })
  if (!confirmed) return
  returnConfirming.value = true
  try {
    const response = await entrustMyOrderApi.confirmReturnReceived(target.id)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '确认退货到货失败')
      return
    }
    toast.showSuccessToast(response.message && response.message !== 'success' ? response.message : '退货到货已确认，库存已恢复')
    closeDetail()
    refreshList()
  } finally {
    returnConfirming.value = false
  }
}
async function exportOrder(order = {}) {
  if (!order?.id || exporting.value) return
  exporting.value = true
  uni.showLoading({ title: '正在导出', mask: true })
  try {
    const file = await entrustMyOrderApi.downloadExport(order)
    uni.hideLoading()
    openExportedFile(file, order)
    toast.showSuccessToast('委外工单导出成功')
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '委外工单导出失败')
  } finally {
    exporting.value = false
  }
}

function openExportedFile(file, order = {}) {
  const filePath = typeof file === 'string' ? file : file?.tempFilePath
  const fileName = typeof file === 'string'
    ? `${order.orderNo || 'outsource_order'}_委外工单.xlsx`
    : (file?.fileName || `${order.orderNo || 'outsource_order'}_委外工单.xlsx`)
  if (!filePath) {
    toast.showToast('文件已生成，当前环境不支持自动打开')
    return
  }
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
        uni.saveFile({
          tempFilePath: filePath,
          success: () => toast.showSuccessToast('文件已保存'),
          fail: () => toast.showToast('文件已导出，请在下载目录查看')
        })
      }
    }
  })
}

onLoad(async (options = {}) => {
  initialized.value = await authGuard(['entrust:order:list'])
  if (!initialized.value) return
  if (options.stage) { selectedStage.value = String(options.stage); queryForm.stage = selectedStage.value }
  if (options.orderId || options.order_id) { queryForm.orderId = String(options.orderId || options.order_id) }
  if (options.orderNo || options.order_no) { queryForm.orderNo = String(options.orderNo || options.order_no) }
  if (options.moldNo || options.mold_no) { queryForm.moldNo = String(options.moldNo || options.mold_no) }
  refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.order-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.card-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.card-head,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head,.overview-card,.section-row,.part-head { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn,.danger-soft-btn,.refresh-btn,.mini-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.stage-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.stage-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.stage-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.stage-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.stage-tab text:first-child { font-size:25rpx; font-weight:900; color:inherit; }
.status-count { min-width:32rpx; height:32rpx; margin-left:10rpx; padding:0 8rpx; border-radius:16rpx; background:#f1f5f9; color:#64748b; font-size:20rpx; font-weight:900; line-height:32rpx; text-align:center; box-sizing:border-box; }
.stage-tab.active .status-count { background:rgba(255,255,255,.22); color:#fff; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.refresh-btn { width:68rpx; height:68rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-title.small { font-size:28rpx; }
.section-tip,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.order-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.order-card { padding:22rpx; }
.card-head { align-items:flex-start; justify-content:space-between; gap:14rpx; }
.card-title,.popup-title,.empty-title,.overview-title,.part-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.card-subtitle,.part-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex-shrink:0; max-width:150rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill.success,.overview-card.success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-pill.warning,.overview-card.warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.status-pill.danger,.overview-card.danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.status-pill.active,.overview-card.active { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#fff7ed; border-color:#fed7aa; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value,.price-text { color:#dc2626; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide,.detail-item.wide { grid-column:1 / -1; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn,.danger-soft-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.warning-btn { background:#fff7ed; color:#f97316; border:2rpx solid #fed7aa; }
.danger-soft-btn { background:#fef2f2; color:#ef4444; border:2rpx solid #fecaca; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.return-mini-btn { width:126rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.compact-field { margin-top:12rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel { min-height:78vh; }
.detail-scroll { max-height:66vh; }
.overview-card { padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; align-items:center; }
.overview-title { font-size:31rpx; line-height:1.25; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.section-row { align-items:center; justify-content:space-between; margin-top:24rpx; }
.empty-mini { margin-top:16rpx; padding:24rpx; border-radius:16rpx; background:#f8fafc; color:#64748b; font-size:24rpx; text-align:center; }
.part-card { margin-top:14rpx; padding:18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #e6ebf2; }
.part-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.qty-text { flex-shrink:0; color:#2563eb; font-size:24rpx; font-weight:900; }
.part-meta { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:12rpx; }
.part-meta text { min-width:0; padding:12rpx; border-radius:12rpx; background:#f8fafc; color:#334155; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.operation-supply-tip { margin-bottom:16rpx; padding:16rpx; border-radius:14rpx; background:#eff6ff; border:2rpx solid #bfdbfe; color:#1d4ed8; font-size:23rpx; line-height:1.5; }
.supply-overall { margin-bottom:14rpx; padding:16rpx; border-radius:14rpx; background:#f0fdf4; border:2rpx solid #bbf7d0; display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.supply-overall text:first-child { color:#166534; font-size:22rpx; }
.supply-overall text:last-child { color:#15803d; font-size:23rpx; font-weight:900; }
.supply-section { margin-top:22rpx; padding-top:16rpx; border-top:2rpx solid #e2e8f0; }
.supply-section-head,.supply-record { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.supply-section-head text:first-child { color:#0f172a; font-size:27rpx; font-weight:900; }
.supply-section-head text:last-child { color:#64748b; font-size:21rpx; }
.supply-record,.shipment-card { margin-top:12rpx; padding:15rpx; border-radius:13rpx; border:2rpx solid #e2e8f0; background:#fff; }
.supply-record > view { min-width:0; display:grid; gap:5rpx; }
.supply-record > view text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.supply-record > view text:last-child,.shipment-logistics { color:#64748b; font-size:20rpx; }
.supply-record > text { flex-shrink:0; color:#2563eb; font-size:21rpx; font-weight:900; }
.shipment-card .supply-record { margin:0; padding:0; border:0; }
.shipment-logistics { display:block; margin-top:10rpx; }
.shipment-line { margin-top:9rpx; padding-top:9rpx; border-top:2rpx solid #f1f5f9; display:flex; justify-content:space-between; gap:12rpx; color:#475569; font-size:21rpx; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
