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
      :default-page-size="1"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      :loading-more-enabled="false"
      @query="queryDetail"
    >
      <view v-for="item in pagingRows" :key="item.id" class="detail-wrap">
        <view v-if="loaded && !workOrder.id" class="state-card">
          <uni-icons type="folder-add" size="30" color="#94a3b8" />
          <text class="state-title">未找到工单详情</text>
          <button class="ghost-btn state-btn" @click="goBack">返回列表</button>
        </view>

        <template v-else>
          <view class="section-card order-card">
            <view class="order-head">
              <view class="order-title-block">
                <text class="order-no">{{ workOrder.orderNo || '-' }}</text>
                <text class="order-subtitle">{{ workOrder.moldNo || '-' }} / {{ workOrder.partName || workOrder.partNo || '-' }}</text>
              </view>
              <view :class="statusPillClass(workOrder.status)">
                <view class="status-dot"></view>
                <text>{{ formatStatus(workOrder.status) }}</text>
              </view>
            </view>

            <view class="metric-grid">
              <view class="metric-item">
                <text class="metric-value">{{ workOrder.planQuantity }}</text>
                <text class="metric-label">计划</text>
              </view>
              <view class="metric-item success">
                <text class="metric-value">{{ workOrder.completedQuantity }}</text>
                <text class="metric-label">已完工</text>
              </view>
              <view class="metric-item warning">
                <text class="metric-value">{{ workOrder.remainingQuantity }}</text>
                <text class="metric-label">待完工</text>
              </view>
              <view class="metric-item quality">
                <text class="metric-value">{{ workOrder.pendingInspectionQuantity }}</text>
                <text class="metric-label">待质检</text>
              </view>
            </view>

            <view class="info-grid">
              <view class="info-item">
                <text class="info-label">零件编号</text>
                <text class="info-value">{{ workOrder.partNo || '-' }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">工艺名称</text>
                <text class="info-value">{{ workOrder.processName || '-' }}</text>
              </view>
              <view class="info-item full">
                <text class="info-label">零件名称</text>
                <text class="info-value">{{ workOrder.partName || '-' }}</text>
              </view>
            </view>
          </view>

          <view class="section-card action-card">
            <view class="section-head compact">
              <view>
                <text class="section-title">执行报工</text>
                <text class="section-tip">{{ actionHint }}</text>
              </view>
              <text class="section-state">{{ reportActionState }}</text>
            </view>

            <view v-if="statusWarning" class="warning-box">
              <uni-icons type="info" size="18" color="#d97706" />
              <text class="warning-text">{{ statusWarning }}</text>
            </view>

            <view class="field-block first">
              <text class="label required">执行类型</text>
              <uni-data-checkbox
                v-model="reportForm.reportType"
                mode="button"
                :localdata="reportTypeCheckboxOptions"
                selected-color="#2f7df6"
                @change="onReportTypeChange"
              />
            </view>

            <view v-if="showReportQuantity" class="field-block">
              <view class="field-head">
                <text class="label required">{{ reportQuantityLabel }}</text>
                <text class="field-limit">上限 {{ reportQuantityMax }}</text>
              </view>
              <view class="number-field">
                <uni-number-box
                  v-model="reportForm.reportQuantity"
                  :min="0"
                  :max="reportQuantityMax"
                  :step="1"
                  :integer="true"
                />
              </view>
            </view>

            <template v-if="showInspectionFields">
              <view class="field-block">
                <view class="field-head">
                  <text class="label required">合格数量</text>
                  <text class="field-limit">合计需等于 {{ normalizeNumber(reportForm.reportQuantity) }}</text>
                </view>
                <view class="number-field">
                  <uni-number-box
                    v-model="reportForm.qualifiedQuantity"
                    :min="0"
                    :max="normalizeNumber(reportForm.reportQuantity)"
                    :step="1"
                    :integer="true"
                  />
                </view>
              </view>
              <view class="field-block">
                <text class="label required">不合格数量</text>
                <view class="number-field">
                  <uni-number-box
                    v-model="reportForm.unqualifiedQuantity"
                    :min="0"
                    :max="normalizeNumber(reportForm.reportQuantity)"
                    :step="1"
                    :integer="true"
                  />
                </view>
              </view>
            </template>

            <view v-if="showRepairInventoryHint" class="repair-inventory-hint">
              <uni-icons type="info" size="16" color="#2563eb" />
              <text class="repair-hint-text">改模完工沿用原零件成品库存，不再新建成品入库单</text>
            </view>

            <template v-if="showFinishedInventoryFields">
              <view class="divider-row">
                <text>成品入库</text>
              </view>
              <view class="field-block">
                <text class="label required">成品仓库</text>
                <picker
                  class="warehouse-picker"
                  :range="finishedWarehouseOptions"
                  range-key="displayName"
                  :value="selectedFinishedWarehouseIndex"
                  @change="onFinishedWarehouseChange"
                >
                  <view class="picker-control">
                    <text :class="reportForm.finishedInventoryWarehouseId ? 'picker-text' : 'picker-placeholder'">
                      {{ selectedFinishedWarehouseText }}
                    </text>
                    <uni-icons type="right" size="18" color="#64748b" />
                  </view>
                </picker>
              </view>
              <view class="field-block">
                <view class="field-head">
                  <text class="label required">入库数量</text>
                  <text class="field-limit">上限 {{ normalizeNumber(reportForm.qualifiedQuantity) }}</text>
                </view>
                <view class="number-field">
                  <uni-number-box
                    v-model="reportForm.finishedInventoryQuantity"
                    :min="0"
                    :max="normalizeNumber(reportForm.qualifiedQuantity)"
                    :step="1"
                  />
                </view>
              </view>
            </template>

            <view class="field-block">
              <text class="label">备注</text>
              <uni-easyinput
                v-model="reportForm.remark"
                class="remark-input"
                type="textarea"
                :maxlength="200"
                :auto-height="false"
                placeholder="可填写本次执行说明"
                :input-border="false"
                :styles="easyInputStyles"
              />
            </view>

            <view class="footer-actions">
              <button class="ghost-btn action-btn" :disabled="saving" @click="goBack">取消</button>
              <button class="primary-btn action-btn" :disabled="saving || !workOrder.id" @click="submitReport">
                {{ saving ? '提交中...' : '确定' }}
              </button>
            </view>
          </view>
        </template>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { workOrderApi } from './api/work/workOrder'
import { workOrderReportApi } from './api/work/workOrderReport'
import { authGuard } from './router/guard'
import { useToast } from './hooks/useToast'
import { WORK_ORDER_REPORT_ACCESS_PERMISSIONS } from './constants/workReport'

const toast = useToast()

const loading = ref(false)
const saving = ref(false)
const loaded = ref(false)
const workOrderId = ref('')
const paging = ref(null)
const pagingRows = ref([{ id: 'detail' }])
const initialReportType = ref(undefined)

const reportTypeOptions = [
  { text: '开工', label: '开工', value: 1 },
  { text: '完工', label: '完工', value: 3 },
  { text: '关闭', label: '关闭', value: 4 },
  { text: '质检', label: '质检', value: 5 }
]

const easyInputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '16rpx',
  color: '#0f172a'
}

const workOrder = reactive(createEmptyWorkOrder())
const reportForm = reactive(createEmptyReportForm())
const finishedWarehouseOptions = ref([])

const showReportQuantity = computed(() => [3, 5].includes(Number(reportForm.reportType)))
const showInspectionFields = computed(() => Number(reportForm.reportType) === 5)
const isRepairModifyOrder = computed(() => {
  const normalized = normalizeText(workOrder.moldBusinessType).toLowerCase()
  return ['repair_modify', 'repair', 'modify', '修模改模', '修模开发', '模具改模'].includes(normalized)
})
const showFinishedInventoryFields = computed(() => (
  Number(reportForm.reportType) === 5
  && normalizeNumber(reportForm.qualifiedQuantity) > 0
  && !isRepairModifyOrder.value
))
// 改模/修模工单完工只刷新原零件成品库存，页面上不再要求选成品仓库/入库数量。
const showRepairInventoryHint = computed(() => Number(reportForm.reportType) === 5 && isRepairModifyOrder.value)
const reportQuantityLabel = computed(() => (Number(reportForm.reportType) === 5 ? '质检数量' : '完工数量'))
const reportQuantityMax = computed(() => {
  return Number(reportForm.reportType) === 5
    ? normalizeNumber(workOrder.pendingInspectionQuantity)
    : normalizeNumber(workOrder.remainingQuantity)
})
const selectedFinishedWarehouseIndex = computed(() => {
  const id = Number(reportForm.finishedInventoryWarehouseId || 0)
  const index = finishedWarehouseOptions.value.findIndex((item) => Number(item.id) === id)
  return index >= 0 ? index : 0
})
const selectedFinishedWarehouseText = computed(() => {
  const id = Number(reportForm.finishedInventoryWarehouseId || 0)
  const item = finishedWarehouseOptions.value.find((row) => Number(row.id) === id)
  return item?.displayName || '请选择成品仓库'
})
const reportTypeCheckboxOptions = computed(() =>
  reportTypeOptions.map((item) => ({
    ...item,
    disabled: isReportTypeDisabled(item.value),
    disable: isReportTypeDisabled(item.value)
  }))
)
const statusWarning = computed(() => {
  const status = Number(workOrder.status)
  if ([0, 1, 5].includes(status)) return ''
  return '当前工单状态不可执行，仅可查看详情。'
})
const actionHint = computed(() => {
  const status = Number(workOrder.status)
  if (status === 0) return '待开工工单默认执行开工。'
  if (status === 1) return '进行中工单可执行完工或关闭。'
  if (status === 5) return '待质检工单可提交质检结果。'
  return '当前工单状态不可执行。'
})
const reportActionState = computed(() => {
  const current = Number(workOrder.status)
  if (current === 0) return '可开工'
  if (current === 1) return '可完工 / 关闭'
  if (current === 5) return '可质检'
  return '仅查看'
})

function createEmptyWorkOrder() {
  return {
    id: undefined,
    orderNo: '',
    moldNo: '',
    partNo: '',
    partName: '',
    processName: '',
    equipmentName: '',
    moldBusinessType: '',
    status: undefined,
    planQuantity: 0,
    completedQuantity: 0,
    qualifiedQuantityDone: 0,
    unqualifiedQuantityDone: 0,
    remainingQuantity: 0,
    pendingInspectionQuantity: 0
  }
}

function createEmptyReportForm() {
  return {
    orderId: undefined,
    orderNo: '',
    reportType: 1,
    reportQuantity: 0,
    qualifiedQuantity: 0,
    unqualifiedQuantity: 0,
    finishedInventoryWarehouseId: undefined,
    finishedInventoryQuantity: 0,
    remark: ''
  }
}

function normalizeNumber(value) {
  const next = Number(value ?? 0)
  return Number.isNaN(next) ? 0 : next
}

function normalizeText(value) {
  return value == null ? '' : String(value)
}

function normalizeWarehouse(row = {}) {
  const warehouseNo = normalizeText(row.warehouseNo ?? row.warehouse_no)
  const warehouseName = normalizeText(row.warehouseName ?? row.warehouse_name)
  return {
    id: row.id,
    warehouseNo,
    warehouseName,
    displayName: [warehouseNo, warehouseName].filter((value) => value.trim()).join(' ') || '未命名仓库'
  }
}

function normalizeRow(row = {}) {
  const planQuantity = normalizeNumber(row.planQuantity ?? row.plan_quantity)
  const completedQuantity = normalizeNumber(row.completedQuantity ?? row.completed_quantity)
  const qualifiedQuantityDone = normalizeNumber(row.qualifiedQuantity ?? row.qualified_quantity)
  const unqualifiedQuantityDone = normalizeNumber(row.unqualifiedQuantity ?? row.unqualified_quantity)

  return {
    id: row.id,
    orderNo: normalizeText(row.orderNo ?? row.order_no),
    moldNo: normalizeText(row.moldNo ?? row.mold_no),
    partNo: normalizeText(row.partNo ?? row.part_no),
    partName: normalizeText(row.partName ?? row.part_name),
    processName: normalizeText(row.processName ?? row.process_name),
    equipmentName: normalizeText(row.equipmentName ?? row.equipment_name),
    moldBusinessType: normalizeText(row.moldBusinessType ?? row.mold_business_type),
    status: normalizeNumber(row.status),
    planQuantity,
    completedQuantity,
    qualifiedQuantityDone,
    unqualifiedQuantityDone,
    remainingQuantity: Math.max(planQuantity - completedQuantity, 0),
    pendingInspectionQuantity: Math.max(completedQuantity - qualifiedQuantityDone - unqualifiedQuantityDone, 0)
  }
}

function formatStatus(status) {
  const statusMap = {
    0: '待开工',
    1: '进行中',
    2: '暂停',
    3: '已完成',
    4: '已关闭',
    5: '待质检'
  }
  return statusMap[Number(status)] || '未知状态'
}

function statusTagType(status) {
  const value = Number(status)
  if (value === 1) return 'primary'
  if (value === 3) return 'success'
  if (value === 5) return 'warning'
  if (value === 2 || value === 4) return 'default'
  return 'default'
}

function statusPillClass(status) {
  const value = Number(status)
  if (value === 1) return 'status-pill primary'
  if (value === 3) return 'status-pill success'
  if (value === 5) return 'status-pill warning'
  if (value === 2) return 'status-pill orange'
  if (value === 4) return 'status-pill muted'
  return 'status-pill info'
}

function resetWorkOrder() {
  Object.assign(workOrder, createEmptyWorkOrder())
}

function resetReportForm() {
  Object.assign(reportForm, createEmptyReportForm())
}

function applyReportQuantityDefaults() {
  const reportType = Number(reportForm.reportType)
  const remainingQuantity = normalizeNumber(workOrder.remainingQuantity)
  const pendingInspectionQuantity = normalizeNumber(workOrder.pendingInspectionQuantity)

  if (reportType === 3) {
    reportForm.reportQuantity = remainingQuantity
    reportForm.qualifiedQuantity = 0
    reportForm.unqualifiedQuantity = 0
    reportForm.finishedInventoryWarehouseId = undefined
    reportForm.finishedInventoryQuantity = 0
    return
  }

  if (reportType === 5) {
    reportForm.reportQuantity = pendingInspectionQuantity
    reportForm.qualifiedQuantity = pendingInspectionQuantity
    reportForm.unqualifiedQuantity = 0
    reportForm.finishedInventoryQuantity = pendingInspectionQuantity
    applyDefaultFinishedWarehouse()
    return
  }

  reportForm.reportQuantity = 0
  reportForm.qualifiedQuantity = 0
  reportForm.unqualifiedQuantity = 0
  reportForm.finishedInventoryWarehouseId = undefined
  reportForm.finishedInventoryQuantity = 0
}

function applyDefaultFinishedWarehouse() {
  const qualifiedQuantity = normalizeNumber(reportForm.qualifiedQuantity)
  if (qualifiedQuantity <= 0) {
    reportForm.finishedInventoryWarehouseId = undefined
    reportForm.finishedInventoryQuantity = 0
    return
  }
  if (!reportForm.finishedInventoryWarehouseId && finishedWarehouseOptions.value.length === 1) {
    reportForm.finishedInventoryWarehouseId = finishedWarehouseOptions.value[0].id
  }
  const quantity = normalizeNumber(reportForm.finishedInventoryQuantity)
  if (quantity <= 0 || quantity > qualifiedQuantity) {
    reportForm.finishedInventoryQuantity = qualifiedQuantity
  }
}

async function loadFinishedWarehouseOptions() {
  try {
    const response = await workOrderReportApi.listFinishedWarehouses()
    finishedWarehouseOptions.value = (response.rows || [])
      .map((item) => normalizeWarehouse(item))
      .filter((item) => item.id != null)
    applyDefaultFinishedWarehouse()
  } catch (error) {
    finishedWarehouseOptions.value = []
    toast.showErrorToast(error.message || '加载成品仓库失败')
  }
}

function isReportTypeDisabled(reportType) {
  const currentStatus = Number(workOrder.status)
  const value = Number(reportType)
  if (value === 1) return currentStatus !== 0
  if (value === 3) return currentStatus !== 1 || normalizeNumber(workOrder.remainingQuantity) <= 0
  if (value === 4) return currentStatus !== 1
  if (value === 5) return currentStatus !== 5 || normalizeNumber(workOrder.pendingInspectionQuantity) <= 0
  return true
}

function setDefaultReportType() {
  const requestedType = Number(initialReportType.value)
  if ([1, 3, 4, 5].includes(requestedType) && !isReportTypeDisabled(requestedType)) {
    reportForm.reportType = requestedType
    applyReportQuantityDefaults()
    return
  }

  const status = Number(workOrder.status)
  if (status === 0) {
    reportForm.reportType = 1
  } else if (status === 1 && normalizeNumber(workOrder.remainingQuantity) > 0) {
    reportForm.reportType = 3
  } else if (status === 5 && normalizeNumber(workOrder.pendingInspectionQuantity) > 0) {
    reportForm.reportType = 5
  } else {
    reportForm.reportType = 1
  }

  if (isReportTypeDisabled(reportForm.reportType)) {
    const firstEnabled = reportTypeOptions.find((item) => !isReportTypeDisabled(item.value))
    reportForm.reportType = firstEnabled?.value ?? 1
  }

  applyReportQuantityDefaults()
}

function onReportTypeChange(event) {
  const value = Number(event?.detail?.value ?? reportForm.reportType)
  if (isReportTypeDisabled(value)) {
    toast.showToast('当前工单状态不支持该执行类型')
    setDefaultReportType()
    return
  }
  reportForm.reportType = value
  applyReportQuantityDefaults()
  if (value === 5 && !finishedWarehouseOptions.value.length) {
    loadFinishedWarehouseOptions()
  }
}

function onFinishedWarehouseChange(event) {
  const index = Number(event?.detail?.value ?? 0)
  const selected = finishedWarehouseOptions.value[index]
  reportForm.finishedInventoryWarehouseId = selected?.id
}

async function queryDetail() {
  await loadDetail()
}

function completePaging(rows = [], noMore = true) {
  const nextRows = rows.length > 0 ? rows : [{ id: 'detail' }]
  if (paging.value && typeof paging.value.completeByNoMore === 'function') {
    paging.value.completeByNoMore(nextRows, noMore)
    return
  }
  paging.value?.complete?.(nextRows)
}

async function loadDetail() {
  if (!workOrderId.value || loading.value) {
    completePaging([])
    return
  }

  loading.value = true
  try {
    const response = await workOrderApi.get(workOrderId.value)
    const data = normalizeRow(response.data || response)

    resetWorkOrder()
    Object.assign(workOrder, data)

    resetReportForm()
    Object.assign(reportForm, {
      orderId: data.id,
      orderNo: data.orderNo
    })
    setDefaultReportType()
    if (Number(reportForm.reportType) === 5) {
      await loadFinishedWarehouseOptions()
    }
    loaded.value = true
    completePaging([{ id: 'detail' }])
  } catch (error) {
    resetWorkOrder()
    resetReportForm()
    loaded.value = true
    paging.value?.completeByError?.()
    toast.showErrorToast(error.message || '加载工单详情失败')
  } finally {
    loading.value = false
  }
}

async function refreshLatestWorkOrderForSubmit() {
  const response = await workOrderApi.get(workOrderId.value)
  const data = normalizeRow(response.data || response)
  resetWorkOrder()
  Object.assign(workOrder, data)
  return data
}

async function hasExistingFinishedInventoryForQuality(targetWorkOrder) {
  const warehouseId = Number(reportForm.finishedInventoryWarehouseId || 0)
  if (isRepairModifyOrder.value) return false
  if (Number(reportForm.reportType) !== 5 || normalizeNumber(reportForm.qualifiedQuantity) <= 0 || !warehouseId) {
    return false
  }
  const response = await workOrderReportApi.listFinishedInventory({
    warehouseId,
    sourceNo: targetWorkOrder.orderNo,
    moldNo: targetWorkOrder.moldNo,
    partNo: targetWorkOrder.partNo
  })
  const rows = Array.isArray(response.rows) ? response.rows : []
  return rows.some((item) => (
    normalizeText(item.sourceNo ?? item.source_no) === normalizeText(targetWorkOrder.orderNo) &&
    normalizeText(item.moldNo ?? item.mold_no) === normalizeText(targetWorkOrder.moldNo) &&
    normalizeText(item.partNo ?? item.part_no) === normalizeText(targetWorkOrder.partNo) &&
    Number(item.warehouseId ?? item.warehouse_id) === warehouseId &&
    normalizeText(item.inventoryType ?? item.inventory_type) === 'finished' &&
    normalizeText(item.completedOperationText ?? item.completed_operation_text) === '最终QC合格'
  ))
}

function refreshDetail() {
  paging.value?.reload?.()
}

function validateReportForm() {
  if (!reportForm.orderId) {
    toast.showToast('缺少工单主键，无法提交')
    return false
  }

  const reportType = Number(reportForm.reportType)
  if (![1, 3, 4, 5].includes(reportType)) {
    toast.showToast('请选择执行类型')
    return false
  }

  if (isReportTypeDisabled(reportType)) {
    toast.showToast('当前工单状态不支持该执行类型')
    return false
  }

  if (reportType === 3) {
    const reportQuantity = normalizeNumber(reportForm.reportQuantity)
    const remainingQuantity = normalizeNumber(workOrder.remainingQuantity)
    if (reportQuantity < 0) {
      toast.showToast('完工数量不能小于 0')
      return false
    }
    if (reportQuantity > remainingQuantity) {
      toast.showToast(`完工数量不能大于待完工数量（${remainingQuantity}）`)
      return false
    }
  }

  if (reportType === 5) {
    const reportQuantity = normalizeNumber(reportForm.reportQuantity)
    const qualifiedQuantity = normalizeNumber(reportForm.qualifiedQuantity)
    const unqualifiedQuantity = normalizeNumber(reportForm.unqualifiedQuantity)
    const pendingInspectionQuantity = normalizeNumber(workOrder.pendingInspectionQuantity)

    if (reportQuantity < 0) {
      toast.showToast('质检数量不能小于 0')
      return false
    }
    if (reportQuantity > pendingInspectionQuantity) {
      toast.showToast(`质检数量不能大于待质检数量（${pendingInspectionQuantity}）`)
      return false
    }
    if (reportQuantity !== pendingInspectionQuantity) {
      toast.showToast(`质检数量必须等于待质检数量（${pendingInspectionQuantity}）`)
      return false
    }
    if (reportQuantity === 0) {
      toast.showToast('质检数量必须大于 0')
      return false
    }
    if (qualifiedQuantity < 0 || unqualifiedQuantity < 0) {
      toast.showToast('合格数量和不合格数量不能小于 0')
      return false
    }
    if (qualifiedQuantity + unqualifiedQuantity !== reportQuantity) {
      toast.showToast(`合格数量 + 不合格数量必须等于本次质检数量（${reportQuantity}）`)
      return false
    }
    if (qualifiedQuantity > 0 && !isRepairModifyOrder.value) {
      const inventoryQuantity = normalizeNumber(reportForm.finishedInventoryQuantity)
      if (!reportForm.finishedInventoryWarehouseId) {
        toast.showToast('请选择成品入库仓库')
        return false
      }
      if (inventoryQuantity <= 0) {
        toast.showToast('成品入库数量必须大于 0')
        return false
      }
      if (inventoryQuantity > qualifiedQuantity) {
        toast.showToast(`成品入库数量不能大于合格数量（${qualifiedQuantity}）`)
        return false
      }
    }
  }

  return true
}

async function submitReport() {
  if (saving.value) return
  if (!validateReportForm()) return

  const reportType = Number(reportForm.reportType)
  const quantityRequired = [3, 5].includes(reportType)

  saving.value = true
  try {
    const latestWorkOrder = await refreshLatestWorkOrderForSubmit()
    if (reportType === 5 && (Number(latestWorkOrder.status) !== 5 || normalizeNumber(latestWorkOrder.pendingInspectionQuantity) <= 0)) {
      toast.showToast('当前工单已无待质检数量，请刷新后查看')
      resetReportForm()
      Object.assign(reportForm, {
        orderId: latestWorkOrder.id,
        orderNo: latestWorkOrder.orderNo
      })
      setDefaultReportType()
      completePaging([{ id: 'detail' }])
      return
    }
    if (reportType === 5 && await hasExistingFinishedInventoryForQuality(latestWorkOrder)) {
      toast.showToast('当前工单已完成质检入库，请刷新后查看')
      resetReportForm()
      Object.assign(reportForm, {
        orderId: latestWorkOrder.id,
        orderNo: latestWorkOrder.orderNo
      })
      setDefaultReportType()
      completePaging([{ id: 'detail' }])
      return
    }
    if (reportType === 3 && (Number(latestWorkOrder.status) !== 1 || normalizeNumber(latestWorkOrder.remainingQuantity) <= 0)) {
      toast.showToast('当前工单已无待完工数量，请刷新后查看')
      resetReportForm()
      Object.assign(reportForm, {
        orderId: latestWorkOrder.id,
        orderNo: latestWorkOrder.orderNo
      })
      setDefaultReportType()
      completePaging([{ id: 'detail' }])
      return
    }

    await workOrderReportApi.create({
      orderId: reportForm.orderId,
      orderNo: reportForm.orderNo,
      reportType,
      reportQuantity: quantityRequired ? normalizeNumber(reportForm.reportQuantity) : 0,
      qualifiedQuantity: reportType === 5 ? normalizeNumber(reportForm.qualifiedQuantity) : 0,
      unqualifiedQuantity: reportType === 5 ? normalizeNumber(reportForm.unqualifiedQuantity) : 0,
      finishedInventoryWarehouseId: reportType === 5 && !isRepairModifyOrder.value && normalizeNumber(reportForm.qualifiedQuantity) > 0
        ? reportForm.finishedInventoryWarehouseId
        : undefined,
      finishedInventoryQuantity: reportType === 5 && !isRepairModifyOrder.value && normalizeNumber(reportForm.qualifiedQuantity) > 0
        ? normalizeNumber(reportForm.finishedInventoryQuantity || reportForm.qualifiedQuantity)
        : undefined,
      remark: normalizeText(reportForm.remark).trim() || undefined
    })

    toast.showSuccessToast('执行成功')
    await loadDetail()
  } catch (error) {
    toast.showErrorToast(error.message || '执行失败')
    await loadDetail()
  } finally {
    saving.value = false
  }
}

function goBack() {
  uni.navigateBack({
    fail: () => {
      uni.reLaunch({ url: '/pages/work-order-report/index' })
    }
  })
}

onLoad(async (options) => {
  const ok = await authGuard(WORK_ORDER_REPORT_ACCESS_PERMISSIONS)
  if (!ok) return

  workOrderId.value = options?.id ? String(options.id) : ''
  initialReportType.value = options?.reportType ? Number(options.reportType) : undefined
  if (!workOrderId.value) {
    loaded.value = true
    toast.showToast('缺少工单 ID')
    return
  }

  nextTick(() => {
    refreshDetail()
  })
})

watch(
  () => reportForm.qualifiedQuantity,
  () => {
    if (Number(reportForm.reportType) === 5) {
      applyDefaultFinishedWarehouse()
    }
  }
)

onShow(() => {
  if (loaded.value && workOrderId.value) refreshDetail()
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
.detail-wrap {
  width: 100%;
  padding-top: 8rpx;
}
.section-card,
.state-card {
  margin: 16rpx 24rpx 0;
  padding: 24rpx;
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  border-radius: 20rpx;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.04);
}
.order-card {
  margin-top: 12rpx;
}
.state-card {
  min-height: 220rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 18rpx;
}
.state-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #334155;
}
.state-btn {
  min-width: 200rpx;
}
.order-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
}
.order-title-block {
  flex: 1;
  min-width: 0;
}
.order-no {
  display: block;
  font-size: 32rpx;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.35;
  word-break: break-all;
}
.order-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.45;
  color: #64748b;
  word-break: break-all;
}
.status-pill {
  position: relative;
  flex-shrink: 0;
  min-height: 44rpx;
  padding: 0 16rpx 0 38rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #64748b;
  box-shadow: 0 8rpx 16rpx rgba(15, 23, 42, 0.1);
}
.status-pill text {
  display: block;
  font-size: 22rpx;
  line-height: 1;
  color: #fff;
  font-weight: 800;
  white-space: nowrap;
}
.status-dot {
  position: absolute;
  left: 18rpx;
  top: 50%;
  width: 10rpx;
  height: 10rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 0 0 4rpx rgba(255, 255, 255, 0.18);
  transform: translateY(-50%);
  pointer-events: none;
}
.status-pill.primary {
  background: #2f7df6;
}
.status-pill.success {
  background: #16a34a;
}
.status-pill.warning {
  background: #f59e0b;
}
.status-pill.orange {
  background: #ea580c;
}
.status-pill.info,
.status-pill.muted {
  background: #64748b;
}
.metric-grid {
  margin-top: 22rpx;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10rpx;
}
.metric-item {
  min-height: 96rpx;
  padding: 14rpx 8rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.metric-item.warning {
  background: #fff7ed;
  border-color: #fed7aa;
}
.metric-item.success {
  background: #ecfdf5;
  border-color: #bbf7d0;
}
.metric-item.quality {
  background: #eff6ff;
  border-color: #bfdbfe;
}
.metric-value {
  display: block;
  max-width: 100%;
  font-size: 31rpx;
  line-height: 1.15;
  font-weight: 800;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.metric-label {
  display: block;
  margin-top: 8rpx;
  font-size: 21rpx;
  color: #64748b;
}
.section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
  margin-bottom: 24rpx;
}
.section-head.compact {
  margin-bottom: 18rpx;
}
.section-title {
  display: block;
  font-size: 31rpx;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.35;
}
.section-tip {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.5;
  color: #64748b;
}
.section-state {
  flex-shrink: 0;
  max-width: 220rpx;
  padding: 8rpx 14rpx;
  border-radius: 999rpx;
  background: #eaf2ff;
  color: #2f7df6;
  font-size: 22rpx;
  line-height: 1.2;
  font-weight: 800;
  text-align: center;
}
.info-grid {
  margin-top: 14rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}
.info-item {
  min-height: 94rpx;
  padding: 14rpx 16rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
}
.info-item.full {
  grid-column: 1 / -1;
}
.info-label {
  display: block;
  font-size: 24rpx;
  color: #64748b;
}
.info-value {
  display: block;
  min-width: 0;
  margin-top: 8rpx;
  font-size: 26rpx;
  line-height: 1.45;
  color: #0f172a;
  word-break: break-all;
}
.action-card {
  padding-bottom: 26rpx;
}
.warning-box {
  margin-bottom: 24rpx;
  padding: 18rpx 20rpx;
  border-radius: 16rpx;
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  background: #fff7ed;
  border: 2rpx solid #fed7aa;
}
.warning-text {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  line-height: 1.55;
  color: #b45309;
}
.repair-inventory-hint {
  margin-top: 24rpx;
  padding: 16rpx 20rpx;
  border-radius: 16rpx;
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
  background: #eff6ff;
  border: 2rpx solid #bfdbfe;
}
.repair-hint-text {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  line-height: 1.55;
  color: #1d4ed8;
}
.field-block {
  margin-top: 24rpx;
}
.field-block.first {
  margin-top: 0;
}
.field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 12rpx;
}
.label {
  display: block;
  margin-bottom: 12rpx;
  font-size: 25rpx;
  font-weight: 600;
  color: #334155;
}
.field-head .label {
  margin-bottom: 0;
}
.field-limit {
  flex-shrink: 0;
  font-size: 22rpx;
  color: #64748b;
}
.required::before {
  content: '* ';
  color: #ef4444;
}
.number-field {
  min-height: 88rpx;
  padding: 12rpx 16rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #dbe5f1;
  display: flex;
  align-items: center;
}
.divider-row {
  margin-top: 30rpx;
  padding-top: 24rpx;
  border-top: 2rpx solid #edf2f7;
}
.divider-row text {
  display: block;
  font-size: 25rpx;
  line-height: 1.35;
  color: #0f172a;
  font-weight: 800;
}
.warehouse-picker {
  display: block;
}
.picker-control {
  min-height: 88rpx;
  padding: 0 18rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #dbe5f1;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.picker-text,
.picker-placeholder {
  flex: 1;
  min-width: 0;
  padding-right: 14rpx;
  font-size: 26rpx;
  line-height: 1.45;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.picker-text {
  color: #0f172a;
}
.picker-placeholder {
  color: #94a3b8;
}
.remark-input :deep(.uni-easyinput__content) {
  min-height: 136rpx;
  box-sizing: border-box;
}
.remark-input :deep(.uni-easyinput__content-textarea) {
  min-height: 136rpx;
  padding: 10rpx 22rpx !important;
  box-sizing: border-box;
  font-size: 26rpx;
  line-height: 1.5;
}
.field-block :deep(.checklist-group) {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}
.field-block :deep(.checklist-box) {
  min-width: 0 !important;
  height: 76rpx;
  margin: 0 !important;
  padding: 0 10rpx !important;
  border-radius: 16rpx !important;
  display: flex;
  align-items: center;
  justify-content: center;
}
.footer-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 30rpx;
}
.ghost-btn,
.primary-btn {
  min-height: 82rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  font-weight: 700;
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
.primary-btn[disabled],
.ghost-btn[disabled] {
  opacity: 0.55;
}
.action-btn {
  flex: 1;
}
.page-bottom-space {
  height: 48rpx;
}


/* #ifdef APP-PLUS */
.state-card {
  gap: 0;
}

.state-card > * + * {
  margin-top: 18rpx;
}

.order-head {
  gap: 0;
}

.order-head > * + * {
  margin-left: 18rpx;
}

.metric-grid {
  gap: 0;
}

.metric-grid > *:not(:nth-child(4n + 1)) {
  margin-left: 10rpx;
}

.metric-grid > *:nth-child(n + 5) {
  margin-top: 10rpx;
}

.section-head {
  gap: 0;
}

.section-head > * + * {
  margin-left: 18rpx;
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

.warning-box {
  gap: 0;
}

.warning-box > * + * {
  margin-left: 12rpx;
}

.field-head {
  gap: 0;
}

.field-head > * + * {
  margin-left: 16rpx;
}

.picker-control {
  justify-content: flex-start;
}

.field-block :deep(.checklist-group) {
  gap: 0;
}

.field-block :deep(.checklist-box:not(:nth-child(2n + 1))) {
  margin-left: 10rpx !important;
}

.field-block :deep(.checklist-box:nth-child(n + 3)) {
  margin-top: 10rpx !important;
}

.footer-actions {
  gap: 0;
}

.footer-actions > * + * {
  margin-left: 16rpx;
}
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
