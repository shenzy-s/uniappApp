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
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-head">
            <view class="summary-main">
              <text class="summary-title">{{ displayText(detailItem.materialName, '明细详情') }}</text>
              <text class="summary-desc">{{ displayText(orderForm.orderNo) }}</text>
            </view>
            <view :class="progressClass(detailItem)">
              <view class="status-icon">
                <uni-icons :type="progressIcon(detailItem)" size="14" :color="progressColor(detailItem)" />
              </view>
              <text class="status-text">{{ progressBadgeText(detailItem) }}</text>
            </view>
          </view>

          <view class="summary-grid">
            <view class="summary-item">
              <text class="summary-value">{{ displayText(detailItem.moldNo) }}</text>
              <text class="summary-label">模具号</text>
            </view>
            <view class="summary-item">
              <text class="summary-value">{{ displayText(detailItem.partNo) }}</text>
              <text class="summary-label">零件号</text>
            </view>
            <view class="summary-item">
              <text class="summary-value">{{ displayText(detailItem.specification) }}</text>
              <text class="summary-label">规格</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item">
              <text class="metric-value">{{ formatNumberText(detailItem.quantity, 3) }}</text>
              <text class="metric-label">数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ formatNumberText(detailItem.receivedQuantity, 3) }}</text>
              <text class="metric-label">已入库</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ formatNumberText(detailItem.supplierDeliveryQuantity, 3) }}</text>
              <text class="metric-label">已发</text>
            </view>
            <view class="metric-item warning">
              <text class="metric-value">{{ formatNumberText(detailItem.supplyRemainingQuantity, 3) }}</text>
              <text class="metric-label">待供</text>
            </view>
          </view>
        </view>

        <view class="form-card">
          <view class="section-head">
            <view>
              <text class="section-title">更新进度</text>
              <text class="section-tip">同步电脑端采购订单详情中的更新进度</text>
            </view>
          </view>

          <view class="field-block first">
            <view class="field-head">
              <text class="label">完成度</text>
              <text :class="['progress-value', { done: isProgressDone }]">
                {{ formatPercent(progressForm.supplierProgressPercent) }}
              </text>
            </view>
            <slider
              class="progress-slider"
              :value="Number(progressForm.supplierProgressPercent)"
              :min="0"
              :max="100"
              :step="1"
              :activeColor="isProgressDone ? '#16a34a' : '#2f7df6'"
              backgroundColor="#dbe5f1"
              :block-color="isProgressDone ? '#16a34a' : '#2f7df6'"
              block-size="22"
              @changing="handleProgressChange"
              @change="handleProgressChange"
            />
          </view>

          <view class="field-block">
            <text class="label">预计完成时间</text>
            <picker
              class="date-picker"
              mode="date"
              :value="progressForm.supplierEstFinishTime"
              :start="datePickerStart"
              :end="datePickerEnd"
              @change="handleDateChange('supplierEstFinishTime', $event)"
            >
              <view :class="['date-field', { placeholder: !progressForm.supplierEstFinishTime }]">
                <text>{{ displayText(progressForm.supplierEstFinishTime, '请选择日期') }}</text>
                <text class="date-arrow">›</text>
              </view>
            </picker>
          </view>

          <view class="field-block">
            <text class="label">最新到货时间</text>
            <picker
              class="date-picker"
              mode="date"
              :value="progressForm.latestExpectedDate"
              :start="datePickerStart"
              :end="datePickerEnd"
              @change="handleDateChange('latestExpectedDate', $event)"
            >
              <view :class="['date-field', { placeholder: !progressForm.latestExpectedDate }]">
                <text>{{ displayText(progressForm.latestExpectedDate, '请选择日期') }}</text>
                <text class="date-arrow">›</text>
              </view>
            </picker>
          </view>

          <view class="field-block">
            <text class="label">延期原因</text>
            <uni-easyinput
              v-model="progressForm.delayReason"
              class="textarea-input"
              type="textarea"
              :maxlength="200"
              :auto-height="false"
              placeholder="可选"
              :input-border="false"
              :styles="easyInputStyles"
            />
          </view>

          <view class="field-block">
            <text class="label">备注</text>
            <uni-easyinput
              v-model="progressForm.remark"
              class="textarea-input"
              type="textarea"
              :maxlength="200"
              :auto-height="false"
              placeholder="可选"
              :input-border="false"
              :styles="easyInputStyles"
            />
          </view>
        </view>

        <view class="page-bottom-space"></view>
      </view>
    </z-paging>

    <view class="submit-bar">
      <button class="ghost-btn action-btn" :disabled="loading || submittingProgress" @click="reloadDetail">
        重置
      </button>
      <button class="primary-btn action-btn" :disabled="loading || submittingProgress" @click="submitProgress">
        {{ submittingProgress ? '保存中...' : '保存进度' }}
      </button>
    </view>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard } from '../router/guard'
import { normalizeSupplierPurchaseOrderId, supplierApi } from '../api/supplier/supplier'
import {
  displayText,
  formatDateText,
  formatNumberText,
  formatPercent,
  parseNumberInput,
  trimText,
} from '../shared'

const toast = useToast()
const paging = ref(null)
const pagingRows = ref([])
const loading = ref(false)
const submittingProgress = ref(false)
const orderId = ref('')
const detailId = ref('')
const orderForm = ref({})
const detailItem = ref({})

const progressForm = reactive({
  supplierProgressPercent: 0,
  supplierEstFinishTime: '',
  latestExpectedDate: '',
  delayReason: '',
  remark: '',
})

const easyInputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '16rpx',
  color: '#0f172a'
}
const datePickerStart = '2020-01-01'
const datePickerEnd = '2035-12-31'
const isProgressDone = computed(() => Number(progressForm.supplierProgressPercent) >= 100)

function normalizeDetail(item = {}) {
  return {
    ...item,
    moldNo: item.moldNo ?? item.mold_no,
    partNo: item.materialNo ?? item.material_no ?? item.partNo ?? item.part_no,
    materialName: item.materialName ?? item.material_name,
    specification: item.specification,
    quantity: item.quantity ?? 0,
    receivedQuantity: item.receivedQuantity ?? item.received_quantity ?? item.inboundQuantity ?? item.inbound_quantity ?? 0,
    supplierDeliveryQuantity: item.supplierDeliveryQuantity ?? item.supplier_delivery_quantity ?? 0,
    supplierReturnQuantity: item.supplierReturnQuantity ?? item.supplier_return_quantity ?? 0,
    supplyRemainingQuantity: item.supplyRemainingQuantity ?? item.supply_remaining_quantity ?? 0,
    supplierProgressPercent: item.supplierProgressPercent ?? item.supplier_progress_percent ?? 0,
    supplierEstFinishTime: item.supplierEstFinishTime ?? item.supplier_est_finish_time ?? '',
    latestExpectedDate: item.latestExpectedDate ?? item.latest_expected_date ?? '',
    delayReason: item.delayReason ?? item.delay_reason ?? '',
    delayFlag: item.delayFlag ?? item.delay_flag ?? 0,
    remark: item.remark ?? '',
  }
}

function dateValue(value) {
  return formatDateText(value) === '-' ? '' : formatDateText(value)
}

function applyProgressForm(item) {
  progressForm.supplierProgressPercent = Number(formatNumberText(item.supplierProgressPercent, 2))
  progressForm.supplierEstFinishTime = dateValue(item.supplierEstFinishTime)
  progressForm.latestExpectedDate = dateValue(item.latestExpectedDate)
  progressForm.delayReason = trimText(item.delayReason)
  progressForm.remark = trimText(item.remark)
}

function progressBadgeText(item) {
  if (Number(item?.delayFlag) === 1) return '延期'
  if (Number(item?.supplierProgressPercent) >= 100) return '已完成'
  return `完成 ${formatPercent(item?.supplierProgressPercent || 0)}`
}

function progressClass(item) {
  if (Number(item?.delayFlag) === 1) return 'status-pill status-danger'
  if (Number(item?.supplierProgressPercent) >= 100) return 'status-pill status-success'
  return 'status-pill status-primary'
}

function progressIcon(item) {
  if (Number(item?.delayFlag) === 1) return 'info'
  if (Number(item?.supplierProgressPercent) >= 100) return 'checkmarkempty'
  return 'spinner-cycle'
}

function progressColor(item) {
  if (Number(item?.delayFlag) === 1) return '#dc2626'
  if (Number(item?.supplierProgressPercent) >= 100) return '#16a34a'
  return '#2f7df6'
}

function handleDateChange(field, event) {
  progressForm[field] = event?.detail?.value || ''
}

function handleProgressChange(event) {
  progressForm.supplierProgressPercent = Number(event?.detail?.value || 0)
}

async function fetchDetail() {
  if (!orderId.value || !detailId.value || loading.value) return false
  loading.value = true
  try {
    const response = await supplierApi.getPurchaseOrder(orderId.value)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载订单详情失败')
      return false
    }

    orderForm.value = response.data || {}
    const rows = (orderForm.value.detailList || orderForm.value.detail_list || []).map((row) => normalizeDetail(row))
    const current = rows.find((row) => String(row.id) === String(detailId.value))

    if (!current) {
      toast.showErrorToast('未找到当前订单明细')
      return false
    }

    detailItem.value = current
    applyProgressForm(current)
    return true
  } finally {
    loading.value = false
  }
}

async function queryPage() {
  const ok = await fetchDetail()
  pagingRows.value = []
  if (!ok) {
    paging.value?.complete?.([])
    return
  }
  paging.value?.completeByNoMore?.([], true)
}

function reloadDetail() {
  if (paging.value?.reload) {
    paging.value.reload(true)
    return
  }
  fetchDetail()
}

async function submitProgress() {
  if (!detailItem.value?.id) return

  const progressValue = parseNumberInput(progressForm.supplierProgressPercent)
  if (progressValue == null || progressValue < 0 || progressValue > 100) {
    toast.showToast('完成度请输入 0 到 100 之间的数字')
    return
  }

  submittingProgress.value = true
  try {
    const response = await supplierApi.updatePurchaseOrderProgress(detailItem.value.id, {
      supplierProgressPercent: Number(progressValue.toFixed(2)),
      supplierEstFinishTime: trimText(progressForm.supplierEstFinishTime) || null,
      latestExpectedDate: trimText(progressForm.latestExpectedDate) || null,
      delayReason: trimText(progressForm.delayReason) || null,
      remark: trimText(progressForm.remark) || null,
    })

    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '更新进度失败')
      return
    }

    toast.showSuccessToast('进度已更新')
    reloadDetail()
  } finally {
    submittingProgress.value = false
  }
}

async function initPage(options = {}) {
  const passed = await authGuard(['supplier:purchaseOrder:list'], ['supplier'])
  if (!passed) return

  orderId.value = normalizeSupplierPurchaseOrderId(options.orderId)
  detailId.value = trimText(options.detailId)

  if (!orderId.value || !detailId.value) {
    toast.showErrorToast('缺少订单明细参数')
    return
  }

  await nextTick()
  reloadDetail()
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
.top-panel {
  padding: 20rpx 24rpx 0;
}
.summary-card,
.form-card {
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  border-radius: 20rpx;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.04);
}
.summary-card,
.form-card {
  padding: 24rpx;
}
.form-card {
  margin-top: 16rpx;
}
.summary-head,
.section-head,
.field-head,
.submit-bar {
  display: flex;
}
.summary-head,
.section-head {
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
}
.summary-main {
  flex: 1;
  min-width: 0;
}
.summary-title {
  display: block;
  font-size: 34rpx;
  line-height: 1.3;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.status-pill {
  flex-shrink: 0;
  min-width: 132rpx;
  min-height: 48rpx;
  padding: 0 14rpx 0 12rpx;
  border-radius: 999rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border: 2rpx solid transparent;
}
.status-icon {
  width: 28rpx;
  height: 28rpx;
  border-radius: 50%;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.status-text {
  font-size: 22rpx;
  line-height: 1;
  font-weight: 800;
  white-space: nowrap;
}
.status-primary {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #2f7df6;
}
.status-success {
  background: #ecfdf5;
  border-color: #bbf7d0;
  color: #16a34a;
}
.status-danger {
  background: #fef2f2;
  border-color: #fecaca;
  color: #dc2626;
}
.summary-desc,
.section-tip {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}
.summary-grid,
.metric-grid {
  margin-top: 22rpx;
  display: grid;
  gap: 10rpx;
}
.summary-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.metric-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.summary-item,
.metric-item {
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
  min-height: 92rpx;
  padding: 12rpx 6rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.metric-item.warning {
  background: #fff7ed;
  border-color: #fed7aa;
}
.summary-value,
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
.summary-label,
.metric-label {
  display: block;
  margin-top: 8rpx;
  font-size: 21rpx;
  color: #64748b;
}
.section-title {
  display: block;
  font-size: 30rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
}
.field-block {
  margin-top: 24rpx;
}
.field-block.first {
  margin-top: 22rpx;
}
.field-head {
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.label {
  display: block;
  margin-bottom: 12rpx;
  font-size: 25rpx;
  font-weight: 700;
  color: #334155;
}
.progress-value {
  margin-bottom: 12rpx;
  font-size: 28rpx;
  line-height: 1.2;
  font-weight: 800;
  color: #2f7df6;
}
.progress-value.done {
  color: #16a34a;
}
.progress-slider {
  margin: 0;
  padding: 0;
}
.date-picker {
  width: 100%;
  display: block;
}
.date-field {
  min-height: 82rpx;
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
}
.date-field.placeholder {
  color: #94a3b8;
}
.date-arrow {
  flex-shrink: 0;
  color: #94a3b8;
  font-size: 36rpx;
  line-height: 1;
}
.textarea-input :deep(.uni-easyinput__content) {
  min-height: 126rpx;
  box-sizing: border-box;
}
.textarea-input :deep(.uni-easyinput__content-textarea) {
  min-height: 126rpx;
  padding: 12rpx 18rpx !important;
  box-sizing: border-box;
  font-size: 25rpx;
  line-height: 1.5;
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
.primary-btn {
  min-height: 78rpx;
  margin: 0;
  padding: 0;
  border-radius: 18rpx;
  border: 0;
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
.page-bottom-space {
  height: 146rpx;
}
button::after {
  border: none;
}


/* #ifdef APP-PLUS */
.summary-head,
.section-head {
  gap: 0;
}

.summary-head > * + *,
.section-head > * + * {
  margin-left: 18rpx;
}

.status-pill {
  gap: 0;
}

.status-pill > * + * {
  margin-left: 8rpx;
}

.summary-grid,
.metric-grid {
  gap: 0;
}

.summary-grid > * + *,
.metric-grid > * + * {
  margin-left: 10rpx;
}

.field-head {
  gap: 0;
}

.field-head > * + * {
  margin-left: 12rpx;
}

.date-field {
  gap: 0;
}

.date-field > * + * {
  margin-left: 16rpx;
}

.submit-bar {
  gap: 0;
}

.submit-bar > * + * {
  margin-left: 16rpx;
}
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
