<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :use-page-scroll="true"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryInboundList"
    >
      <view class="top-panel">
          <view class="business-head">
            <text class="business-title">发起业务</text>
            <text class="business-tip">根据货物来源选择办理入口</text>
          </view>
          <view class="business-actions">
            <button v-if="canAdd" class="business-action order" @click="openPurchaseOrderInbound">
              <text class="business-action-icon">单</text>
              <view class="business-action-content">
                <text class="business-action-text">采购订单入库</text>
                <text class="business-action-desc">按采购订单直接登记入库</text>
              </view>
              <uni-icons type="right" size="16" color="#94a3b8" />
            </button>
            <button v-if="canAdd" class="business-action supplier" @click="openSupplierInbound">
              <text class="business-action-icon">供</text>
              <view class="business-action-content">
                <text class="business-action-text">供应商送货入库</text>
                <text class="business-action-desc">按供应商发货单登记采购入库</text>
              </view>
              <uni-icons type="right" size="16" color="#94a3b8" />
            </button>
            <button v-if="canAdd" class="business-action processor" @click="openProcessorInbound">
              <text class="business-action-icon">加</text>
              <view class="business-action-content">
                <text class="business-action-text">加工商送货入库</text>
                <text class="business-action-desc">登记成品或半成品入库</text>
              </view>
              <uni-icons type="right" size="16" color="#94a3b8" />
            </button>
            <button v-if="canList" class="business-action rejection" @click="openRejectionRecords">
              <text class="business-action-icon">拒</text>
              <view class="business-action-content">
                <text class="business-action-text">供应商拒收记录</text>
                <text class="business-action-desc">查看拒收原因和重新发货状态</text>
              </view>
              <uni-icons type="right" size="16" color="#94a3b8" />
            </button>
            <button v-if="canModifyDelivery" class="business-action modify" @click="openDeliveryModify">
              <text class="business-action-icon">改</text>
              <view class="business-action-content">
                <text class="business-action-text">申请修改供应商发货单</text>
                <text class="business-action-desc">已提交的发货数量有误时使用</text>
              </view>
              <uni-icons type="right" size="16" color="#94a3b8" />
            </button>
          </view>
          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.inboundNo"
              class="search-bar"
              radius="18"
              placeholder="搜索入库单号"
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
              <text class="section-title">入库单</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>

          <view class="selection-actions">
            <text class="selection-tip">{{ selectionTipText }}</text>
            <view v-if="selectedIds.length > 0" class="selection-buttons">
              <button v-if="canEdit" :class="singleActionDisabled ? 'toolbar-btn success disabled' : 'toolbar-btn success'" @click="updateSelectedInbound">
                <uni-icons type="compose" size="16" :color="singleActionDisabled ? '#94a3b8' : '#16a34a'" />
                <text>修改入库单</text>
              </button>
              <button v-if="canConfirm" :class="singleActionDisabled ? 'toolbar-btn confirm disabled' : 'toolbar-btn confirm'" @click="confirmSelectedInbound">
                <uni-icons type="checkmarkempty" size="16" :color="singleActionDisabled ? '#94a3b8' : '#d97706'" />
                <text>确认所选入库</text>
              </button>
              <button v-if="canRemove" :class="multipleActionDisabled ? 'toolbar-btn danger disabled' : 'toolbar-btn danger'" @click="deleteSelectedInbound">
                <uni-icons type="trash" size="16" :color="multipleActionDisabled ? '#94a3b8' : '#dc2626'" />
                <text>删除所选</text>
              </button>
            </view>
          </view>
      </view>

      <view v-if="loaded && rows.length === 0" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无入库记录</text>
        <text class="empty-desc">请调整入库单号、状态或检验结果后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="record-list">
        <view
          v-for="(item, index) in rows"
          :key="recordKey(item, index)"
          class="record-card"
        >
          <view class="record-head">
            <view :class="isSelected(item) ? 'select-box checked' : 'select-box'" @click.stop="toggleSelected(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="16" color="#ffffff" />
            </view>
            <view class="record-main">
              <text class="record-title">{{ textOf(item.inboundNo) }}</text>
              <text class="record-subtitle">{{ textOf(item.partnerName, '未维护供应商') }}</text>
            </view>
            <uni-tag
              :text="statusText(item)"
              :type="statusTagType(item)"
              size="small"
              :circle="true"
            />
          </view>

          <view class="tag-row">
            <uni-tag
              :text="inboundTypeText(item.inboundType, item.processorInboundTarget)"
              :type="Number(item.inboundType) === 1 ? 'primary' : 'default'"
              size="small"
              :circle="true"
            />
            <uni-tag
              :text="inspectResultText(item.inspectResult)"
              :type="inspectTagType(item.inspectResult)"
              size="small"
              :circle="true"
            />
            <uni-tag
              :text="textOf(item.assignmentStatusLabel, '未分配')"
              :type="assignmentTagType(item.assignmentStatus)"
              size="small"
              :circle="true"
            />
          </view>

          <view class="metric-grid">
            <view class="metric-item">
              <text class="metric-value">{{ numText(item.totalQuantity, 3) }}</text>
              <text class="metric-label">数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ money(item.totalAmount, false) }}</text>
              <text class="metric-label">金额</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ textOf(item.warehouse) }}</text>
              <text class="metric-label">仓库</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">采购订单</text>
              <text class="info-value">{{ textOf(item.orderNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">入库日期</text>
              <text class="info-value">{{ dateText(item.inboundDate) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">发货单</text>
              <text class="info-value">{{ textOf(item.deliveryNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">检验人</text>
              <text class="info-value">{{ textOf(item.inspectorName) }}</text>
            </view>
          </view>

          <text v-if="has(item.detailSummary)" class="record-remark">{{ trim(item.detailSummary) }}</text>
          <text v-if="has(item.remark)" class="record-remark">{{ trim(item.remark) }}</text>
          <view class="record-actions">
            <button class="detail-btn" @click="openDetail(item)">查看详情</button>
            <button v-if="Number(item.status) === 0 && canConfirm" class="confirm-btn" :disabled="confirmingId === item.id" @click="confirmInbound(item)">
              {{ confirmingId === item.id ? '确认中...' : '确认实物入库' }}
            </button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选入库记录</text>
            <text class="popup-subtitle">同步电脑端入库确认列表筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox
            v-model="queryForm.status"
            mode="button"
            :localdata="statusOptions"
            selected-color="#2f7df6"
            @change="onStatusChange"
          />
        </view>

        <view class="field-block">
          <text class="label">检验结果</text>
          <uni-data-checkbox
            v-model="queryForm.inspectResult"
            mode="button"
            :localdata="inspectOptions"
            selected-color="#2f7df6"
            @change="onInspectChange"
          />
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
          <view><text class="popup-title">入库单详情</text><text class="popup-subtitle">{{ textOf(detail.inboundNo) }}</text></view>
          <button class="popup-close" @click="detailPopup?.close?.()"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="detail-summary">
          <view class="info-item"><text class="info-label">供应商</text><text class="info-value">{{ textOf(detail.partnerName) }}</text></view>
          <view class="info-item"><text class="info-label">采购订单</text><text class="info-value">{{ textOf(detail.orderNo) }}</text></view>
          <view class="info-item"><text class="info-label">仓库</text><text class="info-value">{{ textOf(detail.warehouse) }}</text></view>
          <view class="info-item"><text class="info-label">入库日期</text><text class="info-value">{{ dateText(detail.inboundDate) }}</text></view>
        </view>
        <view v-if="canSupplierReturn && detailReturnLines.length" class="supplier-return-panel">
          <view class="supplier-return-head">
            <view>
              <text class="supplier-return-title">供应商退货</text>
              <text class="supplier-return-tip">可退数量以服务端库存、领用和历史退货为准</text>
            </view>
            <button class="return-submit-btn" :disabled="returnSubmitting" @click="createSupplierReturns">
              {{ returnSubmitting ? '提交中...' : `提交退货${selectedReturnLineCount ? `（${selectedReturnLineCount}）` : ''}` }}
            </button>
          </view>
          <uni-easyinput
            v-model="returnReasonText"
            class="return-reason-input"
            placeholder="退货原因（可选）"
            :input-border="false"
          />
          <view v-for="line in detailReturnLines" :key="line.inboundDetailId" :class="isReturnLineSelected(line) ? 'return-line selected' : 'return-line'" @click="toggleReturnLine(line)">
            <view :class="isReturnLineSelected(line) ? 'return-check checked' : 'return-check'">
              <uni-icons v-if="isReturnLineSelected(line)" type="checkmarkempty" size="16" color="#ffffff" />
            </view>
            <view class="return-line-main">
              <text class="return-line-title">{{ textOf(line.materialName || line.materialNo, '入库明细') }}</text>
              <text class="return-line-meta">入库 {{ numText(line.inboundQty, 3) }} · 已退 {{ numText(line.returnedQty, 3) }} · 可退 {{ numText(line.returnableQty, 3) }}</text>
              <input
                :value="returnRemarkDraft(line)"
                class="return-remark-input"
                maxlength="500"
                placeholder="逐行备注（可选）"
                @input="handleReturnRemarkInput(line, $event)"
                @click.stop
              />
            </view>
            <input :value="returnQtyDraft(line)" class="return-qty-input" type="digit" @input="handleReturnQtyInput(line, $event)" @click.stop />
          </view>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view v-for="(line, index) in detail.detailList" :key="line.id || index" class="detail-line">
            <view class="detail-line-head"><text>{{ textOf(line.materialName || line.partName, '入库明细') }}</text><text>{{ numText(line.inboundQuantity ?? line.quantity, 3) }} {{ textOf(line.unit, '') }}</text></view>
            <text class="detail-line-sub">{{ [line.materialNo || line.partNo, line.moldNo, line.materialMark].filter(has).join(' / ') || '-' }}</text>
          </view>
          <view v-if="!detail.detailList?.length" class="empty-desc">暂无入库明细</view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from './constants/app'
import { materialIOApi } from './api/warehouse/materialIO'
import { useToast } from './hooks/useToast'
import { authGuard, hasAnyPermission } from './router/guard'

const PAGE_SIZE = 20
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const filterVisible = ref(false)
const loaded = ref(false)
const loading = ref(false)
const rows = ref([])
const allRows = ref([])
const totalCount = ref(0)
const confirmingId = ref(null)
const selectedIds = ref([])
const detail = reactive({ detailList: [] })
const supplierReturnSummary = ref(null)
const returnSubmitting = ref(false)
const returnReasonText = ref('')
const selectedReturnLineIds = ref([])
const returnQtyDrafts = reactive({})
const returnRemarkDrafts = reactive({})
const canAdd = computed(() => hasAnyPermission(['material:inbound:add']))
const canList = computed(() => hasAnyPermission(['material:inbound:list']))
const canEdit = computed(() => hasAnyPermission(['material:inbound:edit']))
const canConfirm = computed(() => hasAnyPermission(['material:inbound:edit']))
const canRemove = computed(() => hasAnyPermission(['material:inbound:remove']))
const canModifyDelivery = computed(() => hasAnyPermission(['material:inbound:modifyDelivery']))
const singleActionDisabled = computed(() => selectedIds.value.length !== 1)
const multipleActionDisabled = computed(() => selectedIds.value.length === 0)
const selectedRows = computed(() => {
  const ids = new Set(selectedIds.value.map((item) => String(item)))
  return rows.value.filter((item) => ids.has(String(item.id)))
})
const selectedRow = computed(() => selectedRows.value[0] || null)
const canSupplierReturn = computed(() => Boolean(
  canEdit.value
  && Number(detail.status) === 1
  && Number(detail.inboundType) === 1
  && detail.id
))
const detailReturnLines = computed(() => {
  const source = supplierReturnSummary.value?.lines ?? supplierReturnSummary.value?.data?.lines ?? []
  return (Array.isArray(source) ? source : [])
    .map((line) => {
      const returnableQty = Number(line.returnableQty ?? line.returnable_qty ?? 0)
      return {
        ...line,
        inboundDetailId: line.inboundDetailId ?? line.inbound_detail_id,
        inboundQty: Number(line.inboundQty ?? line.inbound_qty ?? 0),
        returnedQty: Number(line.returnedQty ?? line.returned_qty ?? 0),
        returnableQty: Number.isFinite(returnableQty) ? Math.max(returnableQty, 0) : 0,
      }
    })
    .filter((line) => line.inboundDetailId != null && line.returnableQty > 0)
})
const selectedReturnLineCount = computed(() => selectedReturnLineIds.value.length)

function returnLineKey(line = {}) {
  return line.inboundDetailId == null ? '' : String(line.inboundDetailId)
}

function returnQtyDraft(line = {}) {
  const key = returnLineKey(line)
  if (key && Object.prototype.hasOwnProperty.call(returnQtyDrafts, key)) return returnQtyDrafts[key]
  return Number(line.returnableQty) > 0 ? numText(line.returnableQty, 3) : ''
}

function handleReturnQtyInput(line, event) {
  const key = returnLineKey(line)
  if (!key) return
  returnQtyDrafts[key] = event?.detail?.value ?? event?.target?.value ?? ''
}

function returnRemarkDraft(line = {}) {
  const key = returnLineKey(line)
  if (key && Object.prototype.hasOwnProperty.call(returnRemarkDrafts, key)) return returnRemarkDrafts[key]
  return line.remark ?? line.returnRemark ?? line.return_remark ?? ''
}

function handleReturnRemarkInput(line, event) {
  const key = returnLineKey(line)
  if (!key) return
  returnRemarkDrafts[key] = event?.detail?.value ?? event?.target?.value ?? ''
}

const queryForm = reactive({
  inboundNo: '',
  status: '',
  inspectResult: ''
})

const statusOptions = [
  { text: '全部', value: '' },
  { text: '待实物入库', value: 0 },
  { text: '已实物入库', value: 1 }
]

const inspectOptions = [
  { text: '全部', value: '' },
  { text: '待检', value: 0 },
  { text: '合格', value: 1 },
  { text: '不合格', value: 2 },
  { text: '部分合格', value: 3 }
]

const inboundTypeOptions = [
  { text: '采购入库', value: 1 },
  { text: '退货入库', value: 2 },
  { text: '其他入库', value: 3 }
]

const activeFilterCount = computed(() => {
  let count = 0
  if (trim(queryForm.inboundNo)) count += 1
  if (queryForm.status !== '') count += 1
  if (queryForm.inspectResult !== '') count += 1
  return count
})

const filterButtonText = computed(() => activeFilterCount.value > 0 ? `筛选(${activeFilterCount.value})` : '筛选')
const activeStatusLabel = computed(() => optionText(statusOptions, queryForm.status, '全部'))
const activeInspectLabel = computed(() => optionText(inspectOptions, queryForm.inspectResult, '全部'))
const listTipText = computed(() => {
  const total = totalCount.value || rows.value.length
  return `共 ${total} 条，状态：${activeStatusLabel.value}，检验：${activeInspectLabel.value}`
})
const selectionTipText = computed(() => selectedIds.value.length > 0
  ? `已选 ${selectedIds.value.length} 条`
  : '勾选入库单后可修改、确认或删除')

function trim(value) {
  return value == null ? '' : String(value).trim()
}

function has(value) {
  return trim(value).length > 0
}

function textOf(value, fallback = '-') {
  return has(value) ? trim(value) : fallback
}

function optionText(options, value, fallback = '-') {
  if (value === '') return fallback
  return options.find((item) => Number(item.value) === Number(value))?.text || fallback
}

function num(value) {
  const parsed = Number(value ?? 0)
  return Number.isNaN(parsed) ? 0 : parsed
}

function numText(value, precision = 2) {
  return num(value).toFixed(precision).replace(/\.?0+$/, '') || '0'
}

function money(value, withCurrency = true) {
  const text = numText(value, 2)
  return withCurrency ? `CNY ${text}` : text
}

function dateText(value) {
  const text = trim(value).replace('T', ' ')
  return text ? text.slice(0, 10) : '-'
}

function normalizeRow(source = {}) {
  const detailList = Array.isArray(source.detailList ?? source.detail_list) ? (source.detailList ?? source.detail_list) : []
  const supplierDeliveryIds = [...new Set(detailList.map((item) => item.supplierDeliveryId ?? item.supplier_delivery_id).filter((item) => item != null))]
  const supplierDeliveryNos = [...new Set(detailList.map((item) => item.deliveryNo ?? item.delivery_no).filter((item) => has(item)))]
  return {
    id: source.id,
    inboundNo: source.inboundNo ?? source.inbound_no ?? source.recordNo,
    orderNo: source.orderNo ?? source.order_no,
    deliveryId: supplierDeliveryIds.length === 1 ? supplierDeliveryIds[0] : source.deliveryId ?? source.delivery_id,
    deliveryNo: supplierDeliveryNos.length === 1 ? supplierDeliveryNos[0] : source.deliveryNo ?? source.delivery_no,
    partnerName: source.partnerName ?? source.partner_name,
    inboundType: source.inboundType ?? source.inbound_type ?? 1,
    processorInboundTarget: source.processorInboundTarget ?? source.processor_inbound_target,
    totalQuantity: source.totalQuantity ?? source.total_quantity ?? 0,
    totalAmount: source.totalAmount ?? source.total_amount ?? 0,
    status: source.status,
    assignmentStatus: source.assignmentStatus ?? source.assignment_status,
    assignmentStatusLabel: source.assignmentStatusLabel ?? source.assignment_status_label,
    inboundDate: source.inboundDate ?? source.inbound_date ?? source.recordDate,
    warehouse: source.warehouse,
    inspectorName: source.inspectorName ?? source.inspector_name,
    inspectResult: source.inspectResult ?? source.inspect_result,
    remark: source.remark,
    detailSummary: source.detailSummary ?? source.detail_summary
  }
}

function isReturnLineSelected(line = {}) {
  return selectedReturnLineIds.value.some((id) => String(id) === String(line.inboundDetailId))
}

function toggleReturnLine(line = {}) {
  const id = line.inboundDetailId
  if (id == null || Number(line.returnableQty) <= 0) return
  selectedReturnLineIds.value = isReturnLineSelected(line)
    ? selectedReturnLineIds.value.filter((value) => String(value) !== String(id))
    : [...selectedReturnLineIds.value, id]
}

async function loadSupplierReturnSummary(inboundId) {
  supplierReturnSummary.value = null
  selectedReturnLineIds.value = []
  returnReasonText.value = ''
  Object.keys(returnQtyDrafts).forEach((key) => delete returnQtyDrafts[key])
  Object.keys(returnRemarkDrafts).forEach((key) => delete returnRemarkDrafts[key])
  if (!inboundId || Number(detail.status) !== 1 || Number(detail.inboundType) !== 1) return
  const response = await materialIOApi.getSupplierReturnSummary(inboundId)
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载供应商退货摘要失败')
    return
  }
  supplierReturnSummary.value = response.data || response || {}
  const source = supplierReturnSummary.value?.lines ?? supplierReturnSummary.value?.data?.lines ?? []
  if (Array.isArray(source)) {
    source.forEach((line) => {
      const key = returnLineKey({ inboundDetailId: line.inboundDetailId ?? line.inbound_detail_id })
      if (key) returnQtyDrafts[key] = line.returnQtyDraft ?? line.return_qty_draft ?? (Number(line.returnableQty ?? line.returnable_qty) > 0 ? numText(line.returnableQty ?? line.returnable_qty, 3) : '')
      if (key) returnRemarkDrafts[key] = line.remark ?? line.returnRemark ?? line.return_remark ?? ''
    })
  }
}

async function createSupplierReturns() {
  const selected = detailReturnLines.value.filter((line) => isReturnLineSelected(line))
  if (!selected.length) {
    toast.showToast('请先选择需要退货的明细')
    return
  }
  const details = []
  for (const line of selected) {
    const quantity = Number(returnQtyDraft(line))
    const returnable = Number(line.returnableQty)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      toast.showErrorToast(`${textOf(line.materialName || line.materialNo, '明细')}退货数量必须大于 0`)
      return
    }
    if (quantity > returnable) {
      toast.showErrorToast(`${textOf(line.materialName || line.materialNo, '明细')}退货数量不能超过可退数量 ${numText(returnable, 3)}`)
      return
    }
    details.push({
      inboundDetailId: line.inboundDetailId,
      returnQty: Number(quantity.toFixed(3)),
      reason: trim(returnReasonText.value) || '移动端确认供应商退货',
      remark: trim(returnRemarkDraft(line)) || undefined,
    })
  }
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: '确认供应商退货',
      content: `将提交 ${details.length} 条明细退货，合计 ${numText(details.reduce((sum, item) => sum + item.returnQty, 0), 3)}，提交后库存会扣减。`,
      confirmText: '确认退货',
      cancelText: '取消',
      success: (result) => resolve(Boolean(result?.confirm)),
      fail: () => resolve(false),
    })
  })
  if (!confirmed || returnSubmitting.value) return
  returnSubmitting.value = true
  try {
    const response = await materialIOApi.createSupplierReturn(detail.id, { details, remark: trim(returnReasonText.value) || undefined })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '提交供应商退货失败')
      return
    }
    toast.showSuccessToast(response.message || '供应商退货已提交')
    await loadSupplierReturnSummary(detail.id)
    refreshList()
  } finally {
    returnSubmitting.value = false
  }
}

function inboundTypeText(value, processorInboundTarget = '') {
  if (Number(value) === 3 && processorInboundTarget === 'finished') return '成品入库'
  if (Number(value) === 3 && processorInboundTarget === 'semi_finished') return '半成品入库'
  return optionText(inboundTypeOptions, value, '其他入库')
}

function statusText(item = {}) {
  const status = Number(item.status)
  const inspectResult = Number(item.inspectResult)
  if (status === 0) return '待实物入库'
  if (status === 1 && inspectResult === 0) return '已入库待检'
  if (status === 1 && inspectResult === 1) return '合格入库'
  if (status === 1 && inspectResult === 2) return '拒收退货'
  if (status === 1 && inspectResult === 3) return '部分合格'
  if (status === 1) return '已实物入库'
  return '已取消'
}

function inspectResultText(value) {
  return optionText(inspectOptions, value, '未设置')
}

function statusTagType(item = {}) {
  const status = Number(item.status)
  const inspectResult = Number(item.inspectResult)
  if (status === 1 && inspectResult === 0) return 'default'
  if (status === 1 && inspectResult === 1) return 'success'
  if (status === 1 && inspectResult === 2) return 'error'
  if (status === 1 && inspectResult === 3) return 'warning'
  if (status === 1) return 'success'
  if (status !== 0) return 'error'
  return 'warning'
}

function inspectTagType(value) {
  const result = Number(value)
  if (result === 1) return 'success'
  if (result === 2) return 'error'
  return 'default'
}

function assignmentTagType(value) {
  const status = Number(value)
  if (status === 2) return 'success'
  if (status === 1) return 'warning'
  return 'default'
}

function recordKey(item, index) {
  return item?.id || item?.inboundNo || String(index)
}

function isSelected(item) {
  return selectedIds.value.some((id) => String(id) === String(item?.id))
}

function toggleSelected(item) {
  if (!item?.id) return
  const id = item.id
  selectedIds.value = isSelected(item)
    ? selectedIds.value.filter((value) => String(value) !== String(id))
    : [...selectedIds.value, id]
}

function clearSelection() {
  selectedIds.value = []
}

function ensureSingleSelection() {
  if (singleActionDisabled.value) {
    toast.showToast('请先选择一条入库单')
    return null
  }
  return selectedRow.value
}

function ensureAnySelection() {
  if (multipleActionDisabled.value) {
    toast.showToast('请先选择入库单')
    return []
  }
  return selectedRows.value
}

function updateSelectedInbound() {
  if (!canEdit.value) {
    toast.showErrorToast('暂无修改入库权限')
    return
  }
  const row = ensureSingleSelection()
  if (!row) return
  if (Number(row.status) !== 0) {
    toast.showToast('已入库记录只能查看详情')
    openDetail(row)
    return
  }
  toast.showToast('移动端编辑入库单表单待同步，请先在电脑端处理')
}

function openSupplierInbound() {
  uni.navigateTo({ url: '/pages/material-inbound/index?mode=supplier' })
}

function openPurchaseOrderInbound() {
  uni.navigateTo({ url: '/pages/material-inbound/index?mode=order' })
}

function openProcessorInbound() {
  uni.navigateTo({ url: '/pages/material-inbound/index?mode=processor' })
}

function openDeliveryModify() {
  uni.navigateTo({ url: '/pages/material-inbound/modify-delivery' })
}

function openRejectionRecords() {
  uni.navigateTo({ url: '/pages/material-inbound/rejection-records' })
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

function onStatusChange(event) {
  queryForm.status = event?.detail?.value ?? queryForm.status
}

function onInspectChange(event) {
  queryForm.inspectResult = event?.detail?.value ?? queryForm.inspectResult
}

function filterInboundRows(list) {
  const keyword = trim(queryForm.inboundNo).toLowerCase()
  return list.filter((item) => {
    const matchKeyword = !keyword || trim(item.inboundNo).toLowerCase().includes(keyword)
    const matchStatus = queryForm.status === '' || Number(item.status) === Number(queryForm.status)
    const matchInspect = queryForm.inspectResult === '' || Number(item.inspectResult) === Number(queryForm.inspectResult)
    return matchKeyword && matchStatus && matchInspect
  })
}

async function queryInboundList(pageNo = 1, pageSize = PAGE_SIZE) {
  loading.value = true
  try {
    const res = await materialIOApi.listInboundConfirmations({
      pageNum: pageNo,
      pageSize,
      inboundNo: trim(queryForm.inboundNo) || undefined,
      status: queryForm.status === '' ? undefined : queryForm.status,
      inspectResult: queryForm.inspectResult === '' ? undefined : queryForm.inspectResult
    })
    if (res.code !== API_CODE_SUCCESS) {
      completePagingError(res.message || '加载入库记录失败')
      toast.showErrorToast(res.message || '加载入库记录失败')
      return
    }
    const pageRows = (Array.isArray(res.rows) ? res.rows : []).map((item) => normalizeRow(item))
    allRows.value = pageRows
    totalCount.value = Number(res.total ?? pageRows.length)
    loaded.value = true
    const pageIdSet = new Set(pageRows.map((item) => String(item.id)))
    selectedIds.value = selectedIds.value.filter((id) => pageIdSet.has(String(id)))
    completePaging(pageRows, totalCount.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载入库记录失败')
    toast.showErrorToast(error?.message || '加载入库记录失败')
  } finally {
    loading.value = false
  }
}

async function openDetail(row) {
  const res = await materialIOApi.getInboundConfirmation(row.id)
  if (res.code !== API_CODE_SUCCESS) return toast.showErrorToast(res.message || '加载入库详情失败')
  Object.assign(detail, normalizeRow(res.data), res.data, { detailList: res.data?.detailList ?? res.data?.detail_list ?? [] })
  await loadSupplierReturnSummary(detail.id)
  detailPopup.value?.open?.('bottom')
}

function confirmInbound(row) {
  uni.showModal({
    title: '确认实物入库',
    content: `确认入库单 ${textOf(row.inboundNo)} 已完成实物入库？确认后将进入待质检。`,
    confirmText: '确认入库',
    success: async ({ confirm }) => {
      if (!confirm) return
      confirmingId.value = row.id
      const res = await materialIOApi.confirmInbound(row.id)
      confirmingId.value = null
      if (res.code !== API_CODE_SUCCESS) return toast.showErrorToast(res.message || '确认实物入库失败')
      toast.showSuccessToast(res.message || '实物入库确认成功，已进入待质检')
      refreshList()
    }
  })
}

function confirmSelectedInbound() {
  if (!canConfirm.value) {
    toast.showErrorToast('暂无确认入库权限')
    return
  }
  const row = ensureSingleSelection()
  if (!row) return
  confirmInbound(row)
}

function deleteSelectedInbound() {
  if (!canRemove.value) {
    toast.showErrorToast('暂无删除入库权限')
    return
  }
  const list = ensureAnySelection()
  if (!list.length) return
  const ids = list.map((item) => item.id).filter((id) => id != null)
  uni.showModal({
    title: '删除入库单',
    content: `确认删除已选择的 ${ids.length} 条入库单？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async ({ confirm }) => {
      if (!confirm) return
      const res = await materialIOApi.deleteInbound(ids)
      if (res.code !== API_CODE_SUCCESS) return toast.showErrorToast(res.message || '删除入库单失败')
      toast.showSuccessToast(res.message || '删除成功')
      clearSelection()
      refreshList()
    }
  })
}

function completePaging(list, total, pageSize) {
  rows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, total)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  rows.value = []
  allRows.value = []
  totalCount.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryInboundList()
}

function handleSearch() {
  closeFilter()
  refreshList()
}

function confirmFilter() {
  closeFilter()
  refreshList()
}

function resetFilter() {
  queryForm.inboundNo = ''
  queryForm.status = ''
  queryForm.inspectResult = ''
  closeFilter()
  refreshList()
}

onLoad(async () => {
  const passed = await authGuard(['material:inbound:list', 'supplier:inbound:list'])
  if (!passed) return
  await nextTick()
  refreshList()
})

onShow(() => {
  if (loaded.value) refreshList()
})
</script>

<style scoped>
.page {
  min-height: calc(100vh - var(--window-top));
  height: auto;
  background: #f4f7fb;
}
.page-paging {
  min-height: calc(100vh - var(--window-top));
  height: auto;
}
.top-panel {
  padding: 20rpx 24rpx 10rpx;
}
.business-head {
  margin-bottom: 14rpx;
}
.business-title {
  display: block;
  font-size: 29rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
}
.business-tip {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: #64748b;
}
.business-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
  margin-bottom: 18rpx;
}
.business-action {
  min-width: 0;
  min-height: 116rpx;
  margin: 0;
  padding: 16rpx;
  border: 2rpx solid #dbe5f1;
  border-radius: 18rpx;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 12rpx;
  text-align: left;
  line-height: normal;
}
.business-action.modify {
  grid-column: 1 / -1;
}
.business-action::after {
  border: 0;
}
.business-action-icon {
  flex: 0 0 44rpx;
  width: 44rpx;
  height: 44rpx;
  border-radius: 12rpx;
  line-height: 44rpx;
  text-align: center;
  color: #ffffff;
  background: #2f7df6;
  font-size: 22rpx;
  font-weight: 800;
}
.business-action.processor .business-action-icon {
  background: #16a34a;
}
.business-action.supplier .business-action-icon {
  background: #0891b2;
}
.business-action.rejection .business-action-icon {
  background: #dc2626;
}
.business-action.modify .business-action-icon {
  background: #d97706;
}
.business-action-content {
  flex: 1;
  min-width: 0;
}
.business-action-text {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 800;
}
.business-action-desc {
  display: block;
  margin-top: 7rpx;
  color: #64748b;
  font-size: 20rpx;
  line-height: 1.35;
}
.query-toolbar,
.record-head,
.tag-row,
.filter-actions,
.popup-head {
  display: flex;
}
.query-toolbar {
  align-items: center;
  gap: 14rpx;
}
.search-bar {
  flex: 1;
  min-width: 0;
  padding: 0 !important;
}
.search-bar :deep(.uni-searchbar) {
  padding: 0 !important;
}
.search-bar :deep(.uni-searchbar__box) {
  height: 76rpx;
  border: 2rpx solid #dbe5f1;
  box-sizing: border-box;
}
.filter-btn,
.popup-close,
.ghost-btn,
.primary-btn {
  margin: 0;
  padding: 0;
  border: 0;
}
.filter-btn {
  width: 148rpx;
  height: 76rpx;
  border-radius: 18rpx;
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-size: 25rpx;
  font-weight: 700;
  color: #334155;
}
.filter-btn.active {
  background: #eff6ff;
  border-color: #93c5fd;
  color: #2f7df6;
}
.list-head {
  margin-top: 18rpx;
  padding: 0 2rpx;
}
.selection-actions {
  margin-top: 16rpx;
  padding: 14rpx 16rpx;
  border-radius: 14rpx;
  background: #eef3f9;
}
.selection-buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12rpx;
  margin-top: 12rpx;
}
.selection-tip {
  display: block;
  color: #64748b;
  font-size: 22rpx;
  line-height: 1.4;
}
.toolbar-btn {
  height: 64rpx;
  min-width: 0;
  flex: 1 1 200rpx;
  margin: 0;
  padding: 0 18rpx;
  border-radius: 12rpx;
  border: 2rpx solid #dbe5f1;
  background: #f8fafc;
  color: #475569;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 64rpx;
}
.toolbar-btn.primary {
  background: #eff6ff;
  border-color: #93c5fd;
  color: #2f7df6;
}
.toolbar-btn.warning,
.toolbar-btn.confirm {
  background: #fff7ed;
  border-color: #fed7aa;
  color: #d97706;
}
.toolbar-btn.success {
  background: #f0fdf4;
  border-color: #bbf7d0;
  color: #16a34a;
}
.toolbar-btn.danger {
  background: #fef2f2;
  border-color: #fecaca;
  color: #dc2626;
}
.toolbar-btn.disabled {
  background: #f8fafc;
  border-color: #e2e8f0;
  color: #94a3b8;
}
.section-title {
  display: block;
  font-size: 32rpx;
  line-height: 1.3;
  font-weight: 800;
  color: #0f172a;
}
.section-tip,
.record-subtitle,
.empty-desc,
.popup-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}
.record-list {
  padding: 0 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.record-card,
.state-card {
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  border-radius: 20rpx;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.04);
}
.record-card {
  padding: 22rpx;
}
.record-head {
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}
.select-box {
  flex: 0 0 34rpx;
  width: 34rpx;
  height: 34rpx;
  margin-top: 4rpx;
  border-radius: 8rpx;
  border: 2rpx solid #cbd5e1;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.select-box.checked {
  border-color: #2f7df6;
  background: #2f7df6;
}
.record-main {
  flex: 1;
  min-width: 0;
}
.record-title,
.popup-title,
.empty-title {
  display: block;
  font-size: 30rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.tag-row {
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 16rpx;
}
.metric-grid {
  margin-top: 18rpx;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
}
.metric-item,
.info-item {
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
}
.metric-item {
  min-height: 92rpx;
  padding: 12rpx 6rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.metric-value {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 27rpx;
  line-height: 1.15;
  font-weight: 800;
  color: #0f172a;
}
.metric-label,
.info-label {
  display: block;
  margin-top: 8rpx;
  font-size: 21rpx;
  color: #64748b;
}
.info-grid {
  margin-top: 12rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}
.info-item {
  min-height: 82rpx;
  padding: 12rpx 14rpx;
}
.info-label {
  margin-top: 0;
}
.info-value {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 1.4;
  color: #0f172a;
  word-break: break-all;
}
.record-remark {
  display: block;
  margin-top: 14rpx;
  padding: 14rpx 16rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  font-size: 23rpx;
  line-height: 1.5;
  color: #64748b;
}
.record-actions { display: flex; gap: 14rpx; margin-top: 18rpx; }
.detail-btn, .confirm-btn { flex: 1; height: 72rpx; margin: 0; border-radius: 14rpx; font-size: 25rpx; font-weight: 700; line-height: 72rpx; }
.detail-btn { background: #f8fafc; color: #334155; border: 2rpx solid #dbe5f1; }
.confirm-btn { background: #2f7df6; color: #fff; border: 2rpx solid #2f7df6; }
.detail-panel { max-height: 82vh; }
.detail-summary { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; margin-top: 22rpx; }
.detail-scroll { max-height: 48vh; margin-top: 18rpx; }
.supplier-return-panel { margin-top: 18rpx; padding: 16rpx; border: 2rpx solid #fecaca; border-radius: 16rpx; background: #fff7f7; }
.supplier-return-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.supplier-return-title, .supplier-return-tip { display: block; }
.supplier-return-title { color: #991b1b; font-size: 25rpx; font-weight: 800; }
.supplier-return-tip { margin-top: 5rpx; color: #b45309; font-size: 20rpx; line-height: 1.35; }
.return-submit-btn { flex: 0 0 auto; min-height: 60rpx; margin: 0; padding: 0 16rpx; border: 2rpx solid #dc2626; border-radius: 12rpx; background: #dc2626; color: #fff; font-size: 22rpx; line-height: 60rpx; }
.return-reason-input { margin-top: 12rpx; }
.return-line { display: flex; align-items: flex-start; gap: 10rpx; margin-top: 10rpx; padding: 12rpx; border: 2rpx solid #fee2e2; border-radius: 12rpx; background: #fff; }
.return-line.selected { border-color: #fca5a5; background: #fff1f2; }
.return-check { flex: 0 0 32rpx; width: 32rpx; height: 32rpx; border: 2rpx solid #cbd5e1; border-radius: 8rpx; display: flex; align-items: center; justify-content: center; }
.return-check.checked { border-color: #dc2626; background: #dc2626; }
.return-line-main { flex: 1; min-width: 0; }
.return-line-title, .return-line-meta { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.return-line-title { color: #0f172a; font-size: 23rpx; font-weight: 700; }
.return-line-meta { margin-top: 4rpx; color: #64748b; font-size: 20rpx; }
.return-remark-input { width: 100%; height: 54rpx; margin-top: 8rpx; padding: 0 10rpx; box-sizing: border-box; border: 2rpx solid #fee2e2; border-radius: 10rpx; background: #fff; color: #334155; font-size: 21rpx; }
.return-qty-input { flex: 0 0 118rpx; width: 118rpx; height: 56rpx; padding: 0 8rpx; box-sizing: border-box; border: 2rpx solid #fecaca; border-radius: 10rpx; background: #fff; color: #991b1b; font-size: 23rpx; text-align: center; }
.detail-line { padding: 18rpx 4rpx; border-bottom: 2rpx solid #edf2f7; }
.detail-line-head { display: flex; justify-content: space-between; gap: 16rpx; font-size: 25rpx; font-weight: 700; color: #0f172a; }
.detail-line-sub { display: block; margin-top: 8rpx; font-size: 22rpx; color: #64748b; }
.state-card {
  margin: 16rpx 24rpx 0;
  min-height: 240rpx;
  padding: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 14rpx;
}
.reload-btn {
  width: 180rpx;
  height: 70rpx;
}
.page-bottom-space {
  height: 40rpx;
}

/* #ifdef APP-PLUS */
.supplier-return-head,
.return-line {
  gap: 0;
}

.supplier-return-head > * + * {
  margin-left: 12rpx;
}

.return-line > * + * {
  margin-left: 10rpx;
}
/* #endif */

.popup-panel {
  padding: 28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  border-radius: 28rpx 28rpx 0 0;
}
.popup-head {
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
}
.popup-close {
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
}
.field-block {
  margin-top: 24rpx;
}
.label {
  display: block;
  margin-bottom: 12rpx;
  font-size: 25rpx;
  font-weight: 700;
  color: #334155;
}
.filter-actions {
  gap: 16rpx;
  margin-top: 30rpx;
}
.ghost-btn,
.primary-btn {
  min-height: 78rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 27rpx;
  font-weight: 800;
}
.ghost-btn {
  background: #f8fafc;
  color: #475569;
  border: 2rpx solid #dbe5f1;
}
.primary-btn {
  background: #2f7df6;
  color: #ffffff;
}
.action-btn {
  flex: 1;
}
button::after {
  border: none;
}


/* #ifdef APP-PLUS */
.query-toolbar {
  gap: 0;
}

.query-toolbar > * + * {
  margin-left: 14rpx;
}

.filter-btn {
  gap: 0;
}

.filter-btn > * + * {
  margin-left: 8rpx;
}

.record-list {
  gap: 0;
}

.record-list > * + * {
  margin-top: 16rpx;
}

.record-head {
  gap: 0;
}

.record-head > * + * {
  margin-left: 16rpx;
}

.tag-row {
  gap: 0;
}

.tag-row > * {
  margin-right: 10rpx;
}

.tag-row > * {
  margin-bottom: 10rpx;
}

.metric-grid {
  gap: 0;
}

.metric-grid > *:not(:nth-child(3n + 1)) {
  margin-left: 10rpx;
}

.metric-grid > *:nth-child(n + 4) {
  margin-top: 10rpx;
}

.info-grid {
  gap: 0;
}

.info-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 10rpx;
}

.info-grid > *:nth-child(n + 3) {
  margin-top: 10rpx;
}

.state-card {
  gap: 0;
}

.state-card > * + * {
  margin-top: 14rpx;
}

.popup-head {
  gap: 0;
}

.popup-head > * + * {
  margin-left: 18rpx;
}

.filter-actions {
  gap: 0;
}

.filter-actions > * + * {
  margin-left: 16rpx;
}
/* #endif */

/* The list uses z-paging's page scroll mode. Let the document grow with the
   records instead of constraining the outer page to one viewport. */
.page { height:auto; min-height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); }
.page-paging { height:auto; min-height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); }
</style>
