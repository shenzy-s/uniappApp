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
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      :loading-more-enabled="false"
      @query="queryPage"
    >
      <view class="content">
        <view class="summary-card">
          <view class="summary-head">
            <view class="summary-main">
              <text class="summary-title">{{ pageTitle }}</text>
              <text class="summary-desc">{{ pageSubtitle }}</text>
            </view>
            <view v-if="!isCreateMode" :class="statusClass(detailForm.status)">
              <view class="status-dot"></view>
              <text>{{ statusText(detailForm.status) }}</text>
            </view>
          </view>

          <template v-if="isCreateMode">
            <view class="field-block first">
              <text class="label">物流单号</text>
              <uni-easyinput
                v-model="createForm.logisticsNo"
                class="field-input"
                placeholder="请输入物流单号或送货单号"
                :input-border="false"
                :styles="inputStyles"
              />
            </view>

            <view class="field-block">
              <text class="label">预计到货</text>
              <picker
                class="date-picker"
                mode="date"
                :value="createForm.expectedArrivalTime"
                :start="datePickerStart"
                :end="datePickerEnd"
                @change="onExpectedArrivalChange"
              >
                <view :class="['picker-field', { placeholder: !createForm.expectedArrivalTime }]">
                  <text>{{ displayText(createForm.expectedArrivalTime, '可选择预计到货日期') }}</text>
                  <uni-icons type="right" size="16" color="#94a3b8" />
                </view>
              </picker>
            </view>

            <view class="field-block">
              <text class="label required">送货去向</text>
              <button class="picker-field destination-trigger" @click="openDestinationPopup">
                <text>{{ selectedDestinationLabel }}</text>
                <uni-icons type="right" size="16" color="#94a3b8" />
              </button>
              <text class="field-tip">同一张发货单只允许包含同一地址下的清单</text>
              <view v-if="filteredPlanList.length" class="delivery-plan-strip">
                <view v-for="(item, index) in filteredPlanList.slice(0, 6)" :key="item.planNo || item.id || index" class="plan-tag">
                  <text>{{ displayText(item.planNo) }} · {{ displayText(item.materialName || item.materialNo) }} · {{ formatNumberText(item.plannedQuantity, 3) }}</text>
                </view>
              </view>
            </view>

            <view v-if="destinationOptions.length === 0 && loaded" class="notice-card">
              <uni-icons type="info" size="18" color="#ea580c" />
              <text>当前没有可用送货去向。需要先有待发货送货计划。</text>
            </view>
          </template>

          <template v-else>
            <view class="info-grid two">
              <view class="info-item">
                <text class="info-label">发货单号</text>
                <text class="info-value">{{ displayText(detailForm.deliveryNo) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">物流单号</text>
                <text class="info-value">{{ displayText(detailForm.logisticsNo) }}</text>
              </view>
            </view>
          </template>
        </view>

        <template v-if="isCreateMode">
          <view class="section-card">
            <view class="section-head">
              <view>
                <text class="section-title">发货清单</text>
                <text class="section-tip">{{ createListTip }}</text>
              </view>
            </view>

            <view v-if="showCreateEmpty" class="state-card">
              <uni-icons type="folder-add" size="30" color="#94a3b8" />
              <text class="empty-title">暂无可发货明细</text>
              <text class="empty-desc">请选择送货去向或刷新后重试</text>
            </view>

            <view v-else class="detail-list">
              <view v-for="item in availableDetails" :key="item.id" class="detail-card">
                <view class="detail-head">
                  <view class="detail-main">
                    <text class="detail-title">{{ displayText(item.materialName) }}</text>
                    <text class="detail-subtitle">{{ displayText(item.orderNo) }} / {{ displayText(item.moldNo) }}</text>
                  </view>
                </view>

                <view class="metric-grid">
                  <view class="metric-item">
                    <text class="metric-value">{{ formatNumberText(item.quantity, 3) }}</text>
                    <text class="metric-label">订单数量</text>
                  </view>
                  <view class="metric-item">
                    <text class="metric-value">{{ formatNumberText(item.deliveredQuantity, 3) }}</text>
                    <text class="metric-label">已发数量</text>
                  </view>
                  <view class="metric-item">
                    <text class="metric-value">{{ formatNumberText(item.returnedQuantity, 3) }}</text>
                    <text class="metric-label">已退回</text>
                  </view>
                  <view class="metric-item">
                    <text class="metric-value">{{ formatNumberText(item.remainingQuantity, 3) }}</text>
                    <text class="metric-label">剩余可发</text>
                  </view>
                </view>

                <view class="info-grid two">
                  <view class="info-item">
                    <text class="info-label">物料号</text>
                    <text class="info-value">{{ displayText(item.materialNo) }}</text>
                  </view>
                  <view class="info-item">
                    <text class="info-label">规格</text>
                    <text class="info-value">{{ displayText(item.specification) }}</text>
                  </view>
                </view>

                <view class="qty-row">
                  <text class="label">本次发货</text>
                  <uni-number-box
                    v-model="item.deliveryQty"
                    :min="0"
                    :max="deliveryQtyMax(item)"
                    :step="1"
                    :width="92"
                  />
                </view>
              </view>
            </view>
          </view>
        </template>

        <template v-else>
          <view class="section-card">
            <view class="section-head">
              <view>
                <text class="section-title">发货明细</text>
                <text class="section-tip">同步电脑端发货详情中的明细表</text>
              </view>
            </view>

            <view v-if="loaded && historyDetailList.length === 0" class="state-card">
              <uni-icons type="folder-add" size="30" color="#94a3b8" />
              <text class="empty-title">暂无发货明细</text>
            </view>

            <view v-else class="detail-list">
              <view v-for="item in historyDetailList" :key="item.id" class="detail-card">
                <text class="detail-title">{{ displayText(item.materialName) }}</text>
                <text class="detail-subtitle">{{ displayText(item.specification) }}</text>
                <view class="metric-grid">
                  <view class="metric-item">
                    <text class="metric-value">{{ formatNumberText(item.deliveryQty, 3) }}</text>
                    <text class="metric-label">发货数量</text>
                  </view>
                  <view class="metric-item">
                    <text class="metric-value">{{ formatNumberText(item.receivedQty, 3) }}</text>
                    <text class="metric-label">已入库</text>
                  </view>
                  <view class="metric-item">
                    <text class="metric-value">{{ formatNumberText(item.pendingQty, 3) }}</text>
                    <text class="metric-label">待收货</text>
                  </view>
                </view>
              </view>
            </view>
          </view>

          <view class="section-card">
            <view class="section-head">
              <view>
                <text class="section-title">退回/异常记录</text>
                <text class="section-tip">同步电脑端发货详情中的异常记录</text>
              </view>
            </view>

            <view v-if="historyExceptionList.length === 0" class="state-card compact">
              <text class="empty-desc">当前没有退回或异常记录</text>
            </view>

            <view v-else class="detail-list">
              <view
                v-for="(item, index) in historyExceptionList"
                :key="item.id || `${item.materialName}-${index}`"
                class="detail-card warning-card"
              >
                <text class="detail-title">{{ displayText(item.materialName) }}</text>
                <text class="detail-subtitle">{{ exceptionTypeText(item.exceptionType) }}</text>
                <view class="info-grid two">
                  <view class="info-item">
                    <text class="info-label">退回数量</text>
                    <text class="info-value">{{ formatNumberText(item.exceptionQty, 3) }}</text>
                  </view>
                  <view class="info-item">
                    <text class="info-label">记录时间</text>
                    <text class="info-value">{{ formatDateText(item.createdAt, true) }}</text>
                  </view>
                </view>
                <text class="remark-text">{{ displayText(item.remark, '无异常说明') }}</text>
              </view>
            </view>
          </view>
        </template>

        <view class="page-bottom-space"></view>
      </view>
    </z-paging>

    <view v-if="isCreateMode" class="submit-bar">
      <button class="ghost-btn action-btn" :disabled="submittingCreate" @click="goBack">取消</button>
      <button class="primary-btn action-btn" :disabled="submittingCreate" @click="submitCreate">
        {{ submittingCreate ? '提交中...' : '提交发货单' }}
      </button>
    </view>

    <view v-else-if="canCancelCurrentDelivery" class="submit-bar">
      <button class="danger-btn action-btn" :disabled="submittingCancel" @click="openCancelConfirm">
        {{ submittingCancel ? '处理中...' : '取消发货' }}
      </button>
    </view>

    <uni-popup ref="destinationPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">选择送货去向</text>
            <text class="popup-subtitle">同一发货单只允许选择一个去向</text>
          </view>
          <button class="icon-btn" @click="closeDestinationPopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view v-if="destinationOptions.length === 0" class="state-card compact">
          <text class="empty-desc">暂无可用送货去向</text>
        </view>

        <view v-else class="destination-list">
          <button
            v-for="item in destinationOptions"
            :key="item.key"
            :class="selectedDestinationKey === item.key ? 'destination-item active' : 'destination-item'"
            @click="selectDestination(item)"
          >
            <view class="destination-main">
              <text class="destination-title">{{ destinationTitle(item) }}</text>
              <text class="destination-desc">{{ destinationAddress(item) }}</text>
            </view>
            <uni-icons
              v-if="selectedDestinationKey === item.key"
              type="checkmarkempty"
              size="22"
              color="#2f7df6"
            />
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup
      ref="cancelConfirmPopup"
      type="center"
      background-color="transparent"
      :is-mask-click="!submittingCancel"
      @change="onCancelConfirmChange"
    >
      <view class="confirm-dialog">
        <view class="confirm-icon warning">
          <uni-icons type="info" size="24" color="#ea580c" />
        </view>
        <view class="confirm-body">
          <text class="confirm-title">取消发货单</text>
          <text class="confirm-desc">取消后发货单状态会变为已取消，仓库端将不再按该单继续收货。</text>
          <view class="confirm-target">
            <text class="confirm-target-label">发货单号</text>
            <text class="confirm-target-value">{{ detailDeliveryNo }}</text>
          </view>
          <text class="confirm-tip">仅未入库且未退回的发货单允许取消，请确认后继续。</text>
        </view>
        <view class="confirm-actions">
          <button class="confirm-cancel-btn" :disabled="submittingCancel" @click="closeCancelConfirm">再想想</button>
          <button class="confirm-warning-btn" :disabled="submittingCancel" @click="submitCancelConfirm">
            {{ submittingCancel ? '处理中...' : '确认取消' }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard } from '../router/guard'
import { supplierApi } from '../api/supplier/supplier'
import { displayText, formatDateText, formatNumberText, trimText } from '../shared'

const toast = useToast()
const paging = ref(null)
const destinationPopup = ref(null)
const cancelConfirmPopup = ref(null)
const pagingRows = ref([])
const mode = ref('detail')
const deliveryId = ref('')
const sourceOrderId = ref('')
const sourceOrderNo = ref('')
const loading = ref(false)
const loaded = ref(false)
const detailForm = ref({})
const historyDetailList = ref([])
const historyExceptionList = ref([])
const submittingCancel = ref(false)
const submittingCreate = ref(false)
const availableDetails = ref([])
const availableDestinationList = ref([])
const availablePlanList = ref([])
const selectedDestinationKey = ref('')

const createForm = reactive({
  logisticsNo: '',
  expectedArrivalTime: '',
})

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}
const datePickerStart = '2020-01-01'
const datePickerEnd = '2035-12-31'

const isCreateMode = computed(() => mode.value === 'create')
const pageTitle = computed(() => isCreateMode.value ? '新增发货单' : '发货详情')
const pageSubtitle = computed(() => isCreateMode.value ? '选择去向并填写本次发货数量' : displayText(detailForm.value.deliveryNo))
const destinationOptions = computed(() => availableDestinationList.value.map((item) => normalizeDestination(item)))
const selectedDestination = computed(() => destinationOptions.value.find((item) => item.key === selectedDestinationKey.value) || null)
const selectedDestinationLabel = computed(() => selectedDestination.value ? destinationLabel(selectedDestination.value) : '请选择本次发货的收货去向')
const createListTip = computed(() => selectedDestinationKey.value ? `共 ${availableDetails.value.length} 条可发明细` : '请先选择送货去向')
const showCreateEmpty = computed(() => loaded.value && !loading.value && availableDetails.value.length === 0)
const detailDeliveryNo = computed(() => displayText(detailForm.value.deliveryNo))
const filteredPlanList = computed(() => {
  if (!selectedDestinationKey.value) return []
  return availablePlanList.value.filter((item) => buildDestinationKey(item) === selectedDestinationKey.value)
})
const currentReceivedQty = computed(() => {
  const detailTotal = historyDetailList.value.reduce((sum, item) => sum + toNumber(item.receivedQty), 0)
  return detailTotal || toNumber(detailForm.value.receivedQty)
})
const currentReturnQty = computed(() => {
  const detailTotal = historyDetailList.value.reduce((sum, item) => sum + toNumber(item.returnQty), 0)
  return detailTotal || toNumber(detailForm.value.returnQty)
})
const canCancelCurrentDelivery = computed(() => {
  return loaded.value
    && Boolean(deliveryId.value)
    && Boolean(detailForm.value?.id || detailForm.value?.deliveryNo)
    && currentReceivedQty.value <= 0
    && currentReturnQty.value <= 0
    && detailForm.value?.status !== 'cancelled'
})

function statusText(value) {
  if (value === 'received') return '收货完成'
  if (value === 'partial_received') return '部分收货'
  if (value === 'cancelled') return '已取消'
  return '已发货'
}

function statusClass(value) {
  if (value === 'received') return 'status-pill success'
  if (value === 'partial_received') return 'status-pill warning'
  if (value === 'cancelled') return 'status-pill muted'
  return 'status-pill primary'
}

function exceptionTypeText(value) {
  if (value === 'quantity_mismatch') return '数量不符'
  if (value === 'package_damage') return '包装破损'
  if (value === 'material_issue') return '材质问题'
  if (value === 'quality_ng') return '质检不合格'
  if (value === 'other') return '其他'
  return displayText(value)
}

function toNumber(value) {
  const next = Number(value ?? 0)
  return Number.isNaN(next) ? 0 : next
}

function toOptionalInteger(value) {
  if (value === undefined || value === null || String(value).trim() === '') return undefined
  const next = Number(value)
  return Number.isSafeInteger(next) && next > 0 ? next : undefined
}

function normalizeHistoryDetail(item = {}) {
  const deliveryQty = toNumber(item.deliveryQty ?? item.delivery_qty)
  const receivedQty = toNumber(item.receivedQty ?? item.received_qty)
  const returnQty = toNumber(item.returnQty ?? item.return_qty)
  return {
    id: item.id,
    purchaseOrderNo: item.purchaseOrderNo ?? item.purchase_order_no,
    materialName: item.materialName ?? item.material_name,
    specification: item.specification,
    deliveryQty,
    receivedQty,
    returnQty,
    pendingQty: Math.max(deliveryQty - receivedQty - returnQty, 0),
  }
}

function normalizeException(item = {}) {
  return {
    id: item.id,
    materialName: item.materialName ?? item.material_name,
    exceptionQty: item.exceptionQty ?? item.exception_qty ?? 0,
    exceptionType: item.exceptionType ?? item.exception_type,
    remark: item.remark,
    createdAt: item.createdAt ?? item.created_at,
  }
}

function normalizeDeliveryForm(item = {}) {
  return {
    ...item,
    deliveryNo: item.deliveryNo ?? item.delivery_no,
    logisticsNo: item.logisticsNo ?? item.logistics_no,
    status: item.status ?? 'shipping',
    receivedQty: item.receivedQty ?? item.received_qty ?? 0,
    returnQty: item.returnQty ?? item.return_qty ?? 0,
  }
}

function normalizeDestination(item = {}) {
  const normalized = {
    ...item,
    destinationKey: item.destinationKey ?? item.destination_key,
    receiveMode: item.receiveMode ?? item.receive_mode,
    receiveSiteId: item.receiveSiteId ?? item.receive_site_id,
    receiveSiteName: item.receiveSiteName ?? item.receive_site_name,
    receiveSiteType: item.receiveSiteType ?? item.receive_site_type,
    receiverPartnerId: item.receiverPartnerId ?? item.receiver_partner_id,
    receiverPartnerName: item.receiverPartnerName ?? item.receiver_partner_name,
    receiverAddress: item.receiverAddress ?? item.receiver_address,
    addressSnapshot: item.addressSnapshot ?? item.address_snapshot,
  }
  return {
    ...normalized,
    key: buildDestinationKey(normalized),
  }
}

function normalizeAvailableDetail(item, current = undefined) {
  const remainingQuantity = toNumber(item.remainingQuantity ?? item.remaining_quantity)
  const quantity = toNumber(item.quantity)
  const maxQuantity = remainingQuantity || quantity
  return {
    id: item.orderDetailId ?? item.order_detail_id,
    orderId: item.orderId ?? item.order_id,
    orderNo: item.orderNo ?? item.order_no,
    moldNo: item.moldNo ?? item.mold_no,
    materialNo: item.materialNo ?? item.material_no ?? item.partNo ?? item.part_no,
    materialName: item.materialName ?? item.material_name,
    specification: item.specification,
    sourceDirectDeliveryId: item.sourceDirectDeliveryId ?? item.source_direct_delivery_id,
    receiveMode: item.receiveMode ?? item.receive_mode,
    receiveSiteId: item.receiveSiteId ?? item.receive_site_id,
    receiveSiteName: item.receiveSiteName ?? item.receive_site_name,
    receiveSiteType: item.receiveSiteType ?? item.receive_site_type,
    receiverPartnerId: item.receiverPartnerId ?? item.receiver_partner_id,
    receiverPartnerName: item.receiverPartnerName ?? item.receiver_partner_name,
    receiverAddress: item.effectiveAddress ?? item.effective_address ?? item.receiverAddress ?? item.receiver_address,
    effectiveAddress: item.effectiveAddress ?? item.effective_address,
    addressSource: item.addressSource ?? item.address_source,
    canShip: (item.canShip ?? item.can_ship) !== false,
    deliveryInstructionId: item.deliveryInstructionId ?? item.delivery_instruction_id,
    materialCategory: item.materialCategory ?? item.material_category,
    quantity,
    deliveredQuantity: toNumber(item.deliveredQuantity ?? item.delivered_quantity),
    returnedQuantity: toNumber(item.returnedQuantity ?? item.returned_quantity),
    remainingQuantity,
    deliveryQty: (item.canShip ?? item.can_ship) === false
      ? 0
      : Math.min(toNumber(current?.deliveryQty), maxQuantity),
  }
}

function normalizeAvailablePlan(item = {}) {
  return {
    id: item.id,
    planNo: item.planNo ?? item.plan_no,
    purchaseOrderId: item.purchaseOrderId ?? item.purchase_order_id,
    purchaseOrderNo: item.purchaseOrderNo ?? item.purchase_order_no,
    purchaseOrderDetailId: item.purchaseOrderDetailId ?? item.purchase_order_detail_id,
    materialNo: item.materialNo ?? item.material_no,
    materialName: item.materialName ?? item.material_name,
    plannedQuantity: toNumber(item.plannedQuantity ?? item.planned_quantity),
    receiveMode: item.receiveMode ?? item.receive_mode,
    receiveSiteId: item.receiveSiteId ?? item.receive_site_id,
    receiveSiteName: item.receiveSiteName ?? item.receive_site_name,
    receiveSiteType: item.receiveSiteType ?? item.receive_site_type,
    receiverPartnerId: item.receiverPartnerId ?? item.receiver_partner_id,
    receiverPartnerName: item.receiverPartnerName ?? item.receiver_partner_name,
    receiverAddress: item.receiverAddress ?? item.receiver_address,
    addressSnapshot: item.addressSnapshot ?? item.address_snapshot,
    destinationKey: item.destinationKey ?? item.destination_key,
  }
}

function buildDestinationKey(item = {}) {
  if (item.destinationKey) return item.destinationKey
  const receiveMode = item.receiveMode ?? ''
  const receiveSiteId = item.receiveSiteId ?? 0
  if (receiveMode === 'direct_to_outsource' && !receiveSiteId) {
    const receiverKey = item.receiverPartnerId ? `partner:${item.receiverPartnerId}` : item.receiverPartnerName || item.receiverAddress || ''
    if (receiverKey) return `${receiveMode}:external:${receiverKey}`
  }
  return `${receiveMode}:${receiveSiteId || 0}`
}

function receiveModeText(value) {
  if (value === 'company_warehouse') return '本厂收货'
  if (value === 'direct_to_outsource') return '委外直发'
  return value || '未设置方式'
}

function destinationTitle(item = {}) {
  return `${receiveModeText(item.receiveMode)} / ${item.receiveSiteName || item.receiverPartnerName || '未设置收货方'}`
}

function destinationAddress(item = {}) {
  return item.receiverAddress || item.addressSnapshot || '未设置地址'
}

function destinationLabel(item = {}) {
  return `${destinationTitle(item)} / ${destinationAddress(item)}`
}

function ensureSelectedDestination() {
  if (destinationOptions.value.some((item) => item.key === selectedDestinationKey.value)) return
  selectedDestinationKey.value = destinationOptions.value[0]?.key || ''
}

function deliveryQtyMax(item) {
  return toNumber(item?.remainingQuantity) || toNumber(item?.quantity)
}

async function queryPage() {
  loading.value = true
  try {
    if (isCreateMode.value) {
      await loadCreateData()
    } else {
      await loadDetail()
    }
    loaded.value = true
    paging.value?.completeByNoMore?.([], true)
  } finally {
    loading.value = false
  }
}

async function loadDetail() {
  if (!deliveryId.value) return
  const response = await supplierApi.getDelivery(deliveryId.value)
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载发货详情失败')
    return
  }
  detailForm.value = normalizeDeliveryForm(response.data || {})
  historyDetailList.value = (detailForm.value.detailList || detailForm.value.detail_list || []).map((row) => normalizeHistoryDetail(row))
  historyExceptionList.value = (detailForm.value.exceptionList || detailForm.value.exception_list || []).map((row) => normalizeException(row))
}

async function loadCreateData() {
  await Promise.all([loadAvailableDestinations(), loadAvailablePlans()])
  await loadAvailableDetails()
}

async function loadAvailableDestinations() {
  const response = await supplierApi.listAvailableDeliveryDestinations(buildAvailableDeliveryQuery())
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载送货去向失败')
    return
  }
  availableDestinationList.value = Array.isArray(response.rows) ? response.rows : []
  ensureSelectedDestination()
}

async function loadAvailableDetails() {
  if (!selectedDestinationKey.value) {
    availableDetails.value = []
    return
  }
  const currentMap = new Map(availableDetails.value.map((item) => [String(item.id), item]))
  const response = await supplierApi.listAvailableDeliveryDetails(buildAvailableDeliveryQuery({
    destinationKey: selectedDestinationKey.value,
  }))
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载可发明细失败')
    return
  }
  let rows = Array.isArray(response.rows) ? response.rows : []
  if (sourceOrderId.value || sourceOrderNo.value) {
    rows = rows.filter((item) => {
      const itemOrderId = trimText(item.orderId ?? item.order_id ?? item.purchaseOrderId ?? item.purchase_order_id)
      const itemOrderNo = trimText(item.orderNo ?? item.order_no ?? item.purchaseOrderNo ?? item.purchase_order_no)
      return (sourceOrderId.value && itemOrderId === sourceOrderId.value)
        || (sourceOrderNo.value && itemOrderNo === sourceOrderNo.value)
    })
  }
  availableDetails.value = rows.map((item) => normalizeAvailableDetail(item, currentMap.get(String(item.orderDetailId ?? item.order_detail_id))))
}

async function loadAvailablePlans() {
  const query = { pageSize: 500 }
  const orderId = toOptionalInteger(sourceOrderId.value)
  if (orderId !== undefined) query.purchaseOrderId = orderId
  if (sourceOrderNo.value) query.purchaseOrderNo = sourceOrderNo.value
  const response = await supplierApi.listAvailableDeliveryPlans(query)
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载待发货计划失败')
    return
  }
  let rows = Array.isArray(response.rows) ? response.rows : []
  if (sourceOrderId.value || sourceOrderNo.value) {
    rows = rows.filter((item) => {
      const itemOrderId = trimText(item.purchaseOrderId ?? item.purchase_order_id)
      const itemOrderNo = trimText(item.purchaseOrderNo ?? item.purchase_order_no)
      return (sourceOrderId.value && itemOrderId === sourceOrderId.value)
        || (sourceOrderNo.value && itemOrderNo === sourceOrderNo.value)
    })
  }
  availablePlanList.value = rows.map((item) => normalizeAvailablePlan(item))
}

function buildAvailableDeliveryQuery(extra = {}) {
  const query = { limit: 500, ...extra }
  const orderId = toOptionalInteger(sourceOrderId.value)
  if (orderId !== undefined) query.orderId = orderId
  if (sourceOrderNo.value) query.q = sourceOrderNo.value
  return query
}

function reloadPage() {
  paging.value?.reload ? paging.value.reload(true) : queryPage()
}

function onExpectedArrivalChange(event) {
  createForm.expectedArrivalTime = event?.detail?.value || ''
}

function openDestinationPopup() {
  destinationPopup.value?.open?.('bottom')
}

function closeDestinationPopup() {
  destinationPopup.value?.close?.()
}

async function selectDestination(item) {
  if (selectedDestinationKey.value === item.key) {
    closeDestinationPopup()
    return
  }
  selectedDestinationKey.value = item.key
  closeDestinationPopup()
  loading.value = true
  try {
    availableDetails.value = []
    await loadAvailableDetails()
  } finally {
    loading.value = false
  }
}

function openCancelConfirm() {
  if (submittingCancel.value) return
  cancelConfirmPopup.value?.open?.('center')
}

function closeCancelConfirm() {
  if (submittingCancel.value) return
  cancelConfirmPopup.value?.close?.()
}

function onCancelConfirmChange(event) {
  if (event?.show || submittingCancel.value) return
}

async function submitCancelConfirm() {
  submittingCancel.value = true
  try {
    const response = await supplierApi.cancelDelivery(deliveryId.value)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '取消发货失败')
      return
    }
    toast.showSuccessToast('取消成功')
    cancelConfirmPopup.value?.close?.()
    reloadPage()
  } finally {
    submittingCancel.value = false
  }
}

async function submitCreate() {
  if (!selectedDestination.value) {
    toast.showToast('请先选择送货去向')
    return
  }

  const selectedDetails = availableDetails.value
    .map((item) => ({ ...item, deliveryQty: toNumber(item.deliveryQty) }))
    .filter((item) => item.deliveryQty > 0)

  if (!selectedDetails.length) {
    toast.showToast('请填写本次发货数量')
    return
  }

  const invalid = selectedDetails.find((item) => item.deliveryQty > deliveryQtyMax(item))
  if (invalid) {
    toast.showToast(`${displayText(invalid.materialName)} 的发货数量不能超过剩余可发数量`)
    return
  }

  const blockedDetail = selectedDetails.find((item) => item.canShip === false || !trimText(item.receiverAddress))
  if (blockedDetail) {
    toast.showToast('采购尚未确认发货地址，当前明细暂不能登记发货')
    return
  }

  const destination = selectedDestination.value
  const receiveSiteId = toOptionalInteger(destination.receiveSiteId)
  const receiverPartnerId = toOptionalInteger(destination.receiverPartnerId)
  const payload = {
    receiveMode: destination.receiveMode,
    receiveSiteName: destination.receiveSiteName,
    receiveSiteType: destination.receiveSiteType,
    receiverPartnerName: destination.receiverPartnerName,
    receiverAddress: destination.receiverAddress,
    ...(receiveSiteId === undefined ? {} : { receiveSiteId }),
    ...(receiverPartnerId === undefined ? {} : { receiverPartnerId }),
    detailList: selectedDetails.map((item) => ({
      purchaseOrderId: item.orderId,
      purchaseOrderDetailId: item.id,
      receiveMode: item.receiveMode || destination.receiveMode,
      ...(toOptionalInteger(item.receiveSiteId ?? receiveSiteId) === undefined
        ? {}
        : { receiveSiteId: toOptionalInteger(item.receiveSiteId ?? receiveSiteId) }),
      ...(toOptionalInteger(item.sourceDirectDeliveryId) === undefined
        ? {}
        : { sourceDirectDeliveryId: toOptionalInteger(item.sourceDirectDeliveryId) }),
      ...(toOptionalInteger(item.deliveryInstructionId) === undefined
        ? {}
        : { deliveryInstructionId: toOptionalInteger(item.deliveryInstructionId) }),
      deliveryQty: Number(item.deliveryQty.toFixed(3)),
    })),
  }
  if (trimText(createForm.logisticsNo)) {
    payload.logisticsNo = trimText(createForm.logisticsNo)
  }
  if (trimText(createForm.expectedArrivalTime)) {
    payload.expectedArrivalTime = trimText(createForm.expectedArrivalTime)
  }

  submittingCreate.value = true
  try {
    const response = await supplierApi.addDelivery(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '新增发货失败')
      return
    }
    toast.showSuccessToast('发货成功')
    uni.navigateBack()
  } finally {
    submittingCreate.value = false
  }
}

function goBack() {
  uni.navigateBack()
}

async function initPage(options = {}) {
  const passed = await authGuard(['supplier:delivery:list'], ['supplier'])
  if (!passed) return
  mode.value = options?.mode === 'create' ? 'create' : 'detail'
  deliveryId.value = options?.id || ''
  sourceOrderId.value = trimText(options?.orderId)
  sourceOrderNo.value = trimText(options?.orderNo)
  if (!isCreateMode.value && !deliveryId.value) {
    toast.showErrorToast('缺少发货单ID')
    return
  }
  await nextTick()
  reloadPage()
}

onLoad((options) => {
  initPage(options)
})
</script>

<style scoped>
.page {
  height: calc(100vh - var(--window-top));
  background: #f4f7fb;
}
.page-paging {
  height: 100%;
}
.content {
  padding: 20rpx 24rpx 0;
}
.summary-card,
.section-card,
.detail-card,
.state-card {
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  border-radius: 20rpx;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.04);
}
.summary-card,
.section-card {
  padding: 24rpx;
}
.section-card {
  margin-top: 16rpx;
}
.summary-head,
.section-head,
.detail-head,
.info-grid,
.metric-grid,
.qty-row,
.submit-bar,
.popup-head,
.destination-item,
.confirm-icon,
.confirm-actions,
.status-pill {
  display: flex;
}
.summary-head,
.section-head,
.detail-head,
.popup-head {
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
}
.summary-main,
.detail-main,
.destination-main {
  flex: 1;
  min-width: 0;
}
.summary-title,
.section-title,
.detail-title,
.popup-title,
.empty-title,
.destination-title {
  display: block;
  font-size: 30rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.summary-title {
  font-size: 34rpx;
}
.summary-desc,
.section-tip,
.detail-subtitle,
.empty-desc,
.popup-subtitle,
.destination-desc,
.field-tip {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}
.status-pill {
  flex-shrink: 0;
  min-width: 132rpx;
  min-height: 48rpx;
  padding: 0 16rpx;
  border-radius: 999rpx;
  box-sizing: border-box;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-size: 22rpx;
  font-weight: 800;
  border: 2rpx solid transparent;
}
.status-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  background: currentColor;
}
.status-pill.primary {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #2563eb;
}
.status-pill.warning {
  background: #fff7ed;
  border-color: #fed7aa;
  color: #ea580c;
}
.status-pill.success {
  background: #ecfdf5;
  border-color: #bbf7d0;
  color: #16a34a;
}
.status-pill.muted {
  background: #f1f5f9;
  border-color: #e2e8f0;
  color: #64748b;
}
.field-block {
  margin-top: 24rpx;
}
.field-block.first {
  margin-top: 22rpx;
}
.label {
  display: block;
  margin-bottom: 12rpx;
  font-size: 25rpx;
  font-weight: 700;
  color: #334155;
}
.required::before {
  content: '* ';
  color: #ef4444;
}
.field-input :deep(.uni-easyinput__content) {
  min-height: 82rpx;
  border-radius: 16rpx;
  overflow: hidden;
  box-sizing: border-box;
}
.field-input :deep(.is-input-border) {
  border-radius: 16rpx;
}
.field-input :deep(.uni-easyinput__content-input) {
  min-height: 82rpx;
  padding: 0 18rpx !important;
  font-size: 25rpx;
}
.date-picker {
  width: 100%;
  display: block;
}
.picker-field {
  width: 100%;
  min-height: 82rpx;
  margin: 0;
  padding: 0 18rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #dbe5f1;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  font-size: 25rpx;
  color: #0f172a;
  text-align: left;
}
.picker-field.placeholder {
  color: #94a3b8;
}
.destination-trigger {
  font-weight: 600;
}
.notice-card {
  margin-top: 18rpx;
  padding: 18rpx;
  border-radius: 16rpx;
  background: #fff7ed;
  color: #9a3412;
  font-size: 23rpx;
  line-height: 1.5;
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
}
.delivery-plan-strip {
  margin-top: 14rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}
.plan-tag {
  max-width: 100%;
  min-height: 46rpx;
  padding: 0 14rpx;
  border-radius: 999rpx;
  background: #eff6ff;
  border: 2rpx solid #bfdbfe;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  font-size: 22rpx;
  color: #2563eb;
}
.plan-tag text {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.info-grid {
  margin-top: 18rpx;
  display: grid;
  gap: 10rpx;
}
.info-grid.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.info-item,
.metric-item {
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
}
.info-item {
  min-height: 82rpx;
  padding: 12rpx 14rpx;
}
.info-label,
.metric-label {
  display: block;
  font-size: 21rpx;
  color: #64748b;
}
.info-value {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 1.4;
  color: #0f172a;
  word-break: break-all;
}
.metric-grid {
  margin-top: 18rpx;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
}
.metric-item {
  min-height: 92rpx;
  padding: 12rpx 6rpx;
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
.metric-label {
  margin-top: 8rpx;
}
.detail-list {
  margin-top: 18rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.detail-card {
  padding: 22rpx;
}
.warning-card {
  background: #fff7ed;
  border-color: #fed7aa;
}
.qty-row {
  margin-top: 18rpx;
  min-height: 76rpx;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}
.qty-row .label {
  margin-bottom: 0;
}
.remark-text {
  display: block;
  margin-top: 14rpx;
  padding: 14rpx 16rpx;
  border-radius: 16rpx;
  background: rgba(255, 255, 255, 0.7);
  font-size: 23rpx;
  line-height: 1.5;
  color: #64748b;
}
.state-card {
  margin-top: 18rpx;
  min-height: 220rpx;
  padding: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 14rpx;
  box-shadow: none;
}
.state-card.compact {
  min-height: 92rpx;
}
.icon-btn {
  width: 66rpx;
  height: 66rpx;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 16rpx;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
}
.confirm-dialog {
  width: 640rpx;
  max-width: calc(100vw - 64rpx);
  padding: 32rpx 28rpx 28rpx;
  border-radius: 24rpx;
  background: #ffffff;
  box-sizing: border-box;
  box-shadow: 0 24rpx 72rpx rgba(15, 23, 42, 0.18);
}
.confirm-icon {
  width: 76rpx;
  height: 76rpx;
  margin: 0 auto;
  border-radius: 50%;
  align-items: center;
  justify-content: center;
}
.confirm-icon.warning {
  background: #fff7ed;
}
.confirm-body {
  margin-top: 20rpx;
  text-align: left;
}
.confirm-title {
  display: block;
  font-size: 34rpx;
  line-height: 1.3;
  font-weight: 800;
  text-align: center;
  color: #0f172a;
}
.confirm-desc,
.confirm-tip {
  display: block;
  margin-top: 12rpx;
  font-size: 25rpx;
  line-height: 1.55;
  color: #475569;
}
.confirm-target {
  margin-top: 18rpx;
  padding: 16rpx 18rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #e2e8f0;
}
.confirm-target-label {
  display: block;
  font-size: 22rpx;
  color: #64748b;
}
.confirm-target-value {
  display: block;
  margin-top: 6rpx;
  font-size: 27rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.confirm-tip {
  color: #b45309;
}
.confirm-actions {
  margin-top: 28rpx;
  gap: 16rpx;
}
.submit-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  background: rgba(255, 255, 255, 0.96);
  border-top: 2rpx solid #dbe5f1;
  gap: 16rpx;
}
.ghost-btn,
.primary-btn,
.danger-btn,
.confirm-cancel-btn,
.confirm-warning-btn {
  min-height: 78rpx;
  margin: 0;
  padding: 0;
  border: 0;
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
.danger-btn {
  background: #ef4444;
  color: #ffffff;
}
.confirm-cancel-btn,
.confirm-warning-btn {
  flex: 1;
}
.confirm-cancel-btn {
  background: #f8fafc;
  color: #475569;
  border: 2rpx solid #dbe5f1;
}
.confirm-warning-btn {
  background: #f97316;
  color: #ffffff;
}
.action-btn {
  flex: 1;
}
button[disabled] {
  opacity: 0.62;
}
.popup-panel {
  padding: 28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  border-radius: 28rpx 28rpx 0 0;
}
.destination-list {
  margin-top: 22rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  max-height: 62vh;
}
.destination-item {
  width: 100%;
  min-height: 94rpx;
  margin: 0;
  padding: 16rpx 18rpx;
  border-radius: 18rpx;
  background: #f8fafc;
  border: 2rpx solid #dbe5f1;
  box-sizing: border-box;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  text-align: left;
}
.destination-item.active {
  background: #eff6ff;
  border-color: #93c5fd;
}
.destination-desc {
  word-break: break-all;
}
.page-bottom-space {
  height: 146rpx;
}
button::after {
  border: none;
}


/* #ifdef APP-PLUS */
.summary-head,
.section-head,
.detail-head,
.popup-head {
  gap: 0;
}

.summary-head > * + *,
.section-head > * + *,
.detail-head > * + *,
.popup-head > * + * {
  margin-left: 18rpx;
}

.status-pill {
  gap: 0;
}

.status-pill > * + * {
  margin-left: 8rpx;
}

.picker-field {
  gap: 0;
}

.picker-field > * + * {
  margin-left: 16rpx;
}

.notice-card {
  gap: 0;
}

.notice-card > * + * {
  margin-left: 10rpx;
}

.delivery-plan-strip {
  gap: 0;
}

.delivery-plan-strip > * {
  margin-right: 10rpx;
  margin-bottom: 10rpx;
}

.info-grid {
  gap: 0;
}

.info-grid > * + * {
  margin-left: 10rpx;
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

.detail-list {
  gap: 0;
}

.detail-list > * + * {
  margin-top: 16rpx;
}

.qty-row {
  gap: 0;
}

.qty-row > * + * {
  margin-left: 18rpx;
}

.state-card {
  gap: 0;
}

.state-card > * + * {
  margin-top: 14rpx;
}

.submit-bar {
  gap: 0;
}

.submit-bar > * + * {
  margin-left: 16rpx;
}

.confirm-actions {
  gap: 0;
}

.confirm-actions > * + * {
  margin-left: 16rpx;
}

.destination-list {
  gap: 0;
}

.destination-list > * + * {
  margin-top: 14rpx;
}

.destination-item {
  gap: 0;
}

.destination-item > * + * {
  margin-left: 16rpx;
}
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
