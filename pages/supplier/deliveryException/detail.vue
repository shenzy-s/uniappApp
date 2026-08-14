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
        <view v-if="loaded && !hasDetail" class="state-card empty-card">
          <uni-icons type="folder-add" size="32" color="#94a3b8" />
          <text class="empty-title">未找到发货异常</text>
          <text class="empty-desc">请返回列表重新选择异常记录</text>
          <button class="ghost-btn back-btn" @click="goBack">返回列表</button>
        </view>

        <template v-else>
          <view class="summary-card">
            <view class="summary-head">
              <view class="summary-main">
                <text class="summary-title">{{ displayText(detail.deliveryNo, '发货异常详情') }}</text>
                <text class="summary-desc">{{ displayText(detail.purchaseOrderNo, '未关联采购单') }}</text>
              </view>
              <view :class="statusClass(detail.processStatus)">
                <view class="status-icon">
                  <uni-icons :type="statusIcon(detail.processStatus)" size="14" :color="statusColor(detail.processStatus)" />
                </view>
                <text class="status-text">{{ processStatusText(detail.processStatus) }}</text>
              </view>
            </view>

            <view :class="statusOverviewClass(detail.processStatus)">
              <view class="status-overview-icon">
                <uni-icons :type="statusIcon(detail.processStatus)" size="18" :color="statusColor(detail.processStatus)" />
              </view>
              <view class="status-overview-main">
                <text class="status-overview-title">{{ processStatusText(detail.processStatus) }}</text>
                <text class="status-overview-desc">{{ processStatusTip(detail.processStatus) }}</text>
              </view>
            </view>

            <view class="metric-grid">
              <view class="metric-item">
                <text class="metric-value">{{ formatNumberText(detail.exceptionQty, 3) }}</text>
                <text class="metric-label">退回数量</text>
              </view>
              <view class="metric-item">
                <text class="metric-value type-value">{{ exceptionTypeText(detail.exceptionType) }}</text>
                <text class="metric-label">异常类型</text>
              </view>
              <view class="metric-item">
                <text class="metric-value date-value">{{ formatDateText(detail.createdAt, true) }}</text>
                <text class="metric-label">记录时间</text>
              </view>
            </view>
          </view>

          <view class="section-card">
            <view class="section-head">
              <view>
                <text class="section-title">基础信息</text>
                <text class="section-tip">同步电脑端发货异常列表字段</text>
              </view>
            </view>

            <view class="info-grid two">
              <view class="info-item">
                <text class="info-label">发货单号</text>
                <text class="info-value">{{ displayText(detail.deliveryNo) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">采购单号</text>
                <text class="info-value">{{ displayText(detail.purchaseOrderNo) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">物料</text>
                <text class="info-value">{{ displayText(detail.materialName) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">物流单号</text>
                <text class="info-value">{{ displayText(detail.logisticsNo) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">异常类型</text>
                <text class="info-value strong">{{ exceptionTypeText(detail.exceptionType) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">处理状态</text>
                <text :class="statusValueClass(detail.processStatus)">{{ processStatusText(detail.processStatus) }}</text>
              </view>
            </view>
          </view>

          <view class="section-card">
            <view class="section-head">
              <view>
                <text class="section-title">处理说明</text>
                <text class="section-tip">同步电脑端处理说明列</text>
              </view>
            </view>

            <view :class="hasText(detail.processRemark) ? 'remark-card done' : 'remark-card'">
              <uni-icons
                :type="hasText(detail.processRemark) ? 'checkmarkempty' : 'info'"
                size="18"
                :color="hasText(detail.processRemark) ? '#16a34a' : '#64748b'"
              />
              <text class="remark-text">{{ displayText(detail.processRemark, '暂无处理说明') }}</text>
            </view>
          </view>

          <view class="section-card">
            <view class="section-head">
              <view>
                <text class="section-title">异常说明</text>
                <text class="section-tip">同步电脑端异常说明列</text>
              </view>
            </view>

            <view :class="hasText(detail.remark) ? 'remark-card warning' : 'remark-card'">
              <uni-icons :type="hasText(detail.remark) ? 'info' : 'checkmarkempty'" size="18" :color="hasText(detail.remark) ? '#d97706' : '#16a34a'" />
              <text class="remark-text">{{ displayText(detail.remark, '当前没有异常说明') }}</text>
            </view>
          </view>
        </template>

        <view class="page-bottom-space"></view>
      </view>
    </z-paging>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { authGuard } from '../router/guard'
import { displayText, formatDateText, formatNumberText, hasText } from '../shared'

const STORAGE_KEY = 'supplier_delivery_exception_detail_current'

const paging = ref(null)
const pagingRows = ref([])
const loaded = ref(false)
const detail = ref({})

const hasDetail = computed(() => Boolean(detail.value?.id || detail.value?.deliveryNo))

function normalizeException(row = {}) {
  return {
    ...row,
    id: row.id,
    deliveryNo: row.deliveryNo ?? row.delivery_no,
    purchaseOrderNo: row.purchaseOrderNo ?? row.purchase_order_no,
    materialName: row.materialName ?? row.material_name,
    exceptionQty: row.exceptionQty ?? row.exception_qty ?? 0,
    exceptionType: row.exceptionType ?? row.exception_type,
    processStatus: row.processStatus ?? row.process_status ?? 'created',
    processRemark: row.processRemark ?? row.process_remark,
    logisticsNo: row.logisticsNo ?? row.logistics_no,
    createdAt: row.createdAt ?? row.created_at,
    remark: row.remark,
  }
}

function exceptionTypeText(value) {
  if (value === 'quantity_mismatch') return '数量不符'
  if (value === 'package_damage') return '包装破损'
  if (value === 'material_issue') return '材质问题'
  if (value === 'quality_ng') return '质检不合格'
  if (value === 'other') return '其他'
  return displayText(value)
}

function processStatusText(value) {
  if (value === 'processing') return '处理中'
  if (value === 'closed') return '已关闭'
  return '已登记'
}

function statusClass(value) {
  if (value === 'closed') return 'status-pill status-success'
  if (value === 'processing') return 'status-pill status-warning'
  return 'status-pill status-info'
}

function statusOverviewClass(value) {
  if (value === 'closed') return 'status-overview status-success'
  if (value === 'processing') return 'status-overview status-warning'
  return 'status-overview status-info'
}

function statusIcon(value) {
  if (value === 'closed') return 'checkmarkempty'
  if (value === 'processing') return 'spinner-cycle'
  return 'info'
}

function statusColor(value) {
  if (value === 'closed') return '#16a34a'
  if (value === 'processing') return '#d97706'
  return '#64748b'
}

function processStatusTip(value) {
  if (value === 'closed') return '异常已关闭，可查看最终处理说明'
  if (value === 'processing') return '异常正在处理中，请关注处理说明更新'
  return '异常已登记，等待采购或仓库进一步处理'
}

function statusValueClass(value) {
  if (value === 'closed') return 'info-value strong status-text-success'
  if (value === 'processing') return 'info-value strong status-text-warning'
  return 'info-value strong status-text-info'
}

function queryPage() {
  detail.value = normalizeException(uni.getStorageSync(STORAGE_KEY) || {})
  loaded.value = true
  paging.value?.completeByNoMore?.([], true)
}

function goBack() {
  uni.navigateBack()
}

async function initPage() {
  const passed = await authGuard(['supplier:deliveryException:list'], ['supplier'])
  if (!passed) return
  await nextTick()
  queryPage()
}

onLoad(() => {
  initPage()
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
.status-pill,
.status-overview,
.remark-card {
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
.summary-title,
.section-title,
.empty-title {
  display: block;
  font-size: 32rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.summary-desc,
.section-tip,
.empty-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}
.status-pill {
  flex-shrink: 0;
  min-width: 126rpx;
  min-height: 48rpx;
  padding: 0 14rpx 0 12rpx;
  border-radius: 999rpx;
  box-sizing: border-box;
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
.status-info {
  background: #f1f5f9;
  border-color: #e2e8f0;
  color: #64748b;
}
.status-warning {
  background: #fffbeb;
  border-color: #fde68a;
  color: #d97706;
}
.status-success {
  background: #ecfdf5;
  border-color: #bbf7d0;
  color: #16a34a;
}
.status-overview {
  margin-top: 20rpx;
  padding: 18rpx 20rpx;
  border-radius: 18rpx;
  border: 2rpx solid transparent;
  align-items: flex-start;
  gap: 14rpx;
}
.status-overview-icon {
  flex-shrink: 0;
  width: 42rpx;
  height: 42rpx;
  margin-top: 2rpx;
  border-radius: 50%;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.status-overview-main {
  flex: 1;
  min-width: 0;
}
.status-overview-title {
  display: block;
  font-size: 27rpx;
  line-height: 1.25;
  font-weight: 800;
  color: currentColor;
}
.status-overview-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #475569;
}
.metric-grid {
  margin-top: 18rpx;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
}
.metric-item {
  min-height: 96rpx;
  padding: 12rpx 8rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.metric-item + .metric-item {
  border-left: 2rpx solid #edf2f7;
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
.type-value,
.date-value {
  font-size: 21rpx;
}
.metric-label,
.info-label {
  display: block;
  margin-top: 8rpx;
  font-size: 21rpx;
  color: #64748b;
}
.info-grid {
  margin-top: 18rpx;
  display: grid;
  gap: 10rpx;
}
.info-grid.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.info-item {
  min-height: 82rpx;
  padding: 12rpx 14rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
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
.strong {
  font-weight: 800;
}
.status-text-success {
  color: #16a34a;
}
.status-text-warning {
  color: #d97706;
}
.status-text-info {
  color: #64748b;
}
.remark-card {
  margin-top: 18rpx;
  min-height: 90rpx;
  padding: 18rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
  align-items: flex-start;
  gap: 12rpx;
}
.remark-card.warning {
  background: #fffbeb;
  border-color: #fde68a;
}
.remark-card.done {
  background: #ecfdf5;
  border-color: #bbf7d0;
}
.remark-text {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  line-height: 1.55;
  color: #334155;
  word-break: break-all;
}
.state-card {
  min-height: 260rpx;
  padding: 34rpx 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 14rpx;
}
.ghost-btn {
  min-height: 76rpx;
  margin: 0;
  padding: 0 28rpx;
  border: 2rpx solid #dbe5f1;
  border-radius: 18rpx;
  background: #f8fafc;
  color: #475569;
  font-size: 26rpx;
  font-weight: 800;
}
.back-btn {
  margin-top: 10rpx;
}
.page-bottom-space {
  height: 70rpx;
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

.status-pill,
.status-overview,
.remark-card {
  gap: 0;
}

.status-pill > * + * {
  margin-left: 8rpx;
}

.status-overview > * + *,
.remark-card > * + * {
  margin-left: 14rpx;
}

.metric-grid {
  gap: 0;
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
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
