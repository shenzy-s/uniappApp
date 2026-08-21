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
          <text class="empty-title">未找到入库结果</text>
          <text class="empty-desc">请返回列表重新选择入库单</text>
          <button class="ghost-btn back-btn" @click="goBack">返回列表</button>
        </view>

        <template v-else>
          <view class="summary-card">
            <view class="summary-head">
              <view class="summary-main">
                <text class="summary-title">{{ displayText(detail.inboundNo) }}</text>
                <text class="summary-desc">{{ displayText(detail.orderNo) }}</text>
              </view>
              <view :class="statusClass(detail.status)">
                <view class="status-icon">
                  <uni-icons :type="statusIcon(detail.status)" size="14" :color="statusColor(detail.status)" />
                </view>
                <text class="status-text">{{ statusText(detail.status) }}</text>
              </view>
            </view>

            <view :class="statusOverviewClass(detail.status)">
              <view class="status-overview-icon">
                <uni-icons :type="statusIcon(detail.status)" size="18" :color="statusColor(detail.status)" />
              </view>
              <view class="status-overview-main">
                <text class="status-overview-title">{{ statusText(detail.status) }}</text>
                <text class="status-overview-desc">{{ statusTipText(detail.status) }}</text>
              </view>
            </view>

            <view class="metric-grid">
              <view class="metric-item">
                <text class="metric-value">{{ formatNumberText(detail.totalQuantity, 3) }}</text>
                <text class="metric-label">总数量</text>
              </view>
              <view class="metric-item">
                <text :class="inspectMetricClass(detail.inspectResult)">{{ inspectResultText(detail.inspectResult) }}</text>
                <text class="metric-label">检验结果</text>
              </view>
              <view class="metric-item">
                <text class="metric-value date-value">{{ formatDateText(detail.inboundDate, true) }}</text>
                <text class="metric-label">入库日期</text>
              </view>
            </view>
          </view>

          <view class="section-card">
            <view class="section-head">
              <view>
                <text class="section-title">基础信息</text>
                <text class="section-tip">同步电脑端物料商入库结果字段</text>
              </view>
            </view>

            <view class="info-grid two">
              <view class="info-item">
                <text class="info-label">入库单号</text>
                <text class="info-value">{{ displayText(detail.inboundNo) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">采购订单</text>
                <text class="info-value">{{ displayText(detail.orderNo) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">模具号</text>
                <text class="info-value">{{ displayText(detail.moldNo) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">零件号</text>
                <text class="info-value">{{ displayText(detail.partNo) }}</text>
              </view>
            </view>
          </view>

          <view class="section-card">
            <view class="section-head">
              <view>
                <text class="section-title">结果信息</text>
                <text class="section-tip">数量、入库状态和检验结果</text>
              </view>
            </view>

            <view class="info-grid two">
              <view class="info-item">
                <text class="info-label">总数量</text>
                <text class="info-value strong">{{ formatNumberText(detail.totalQuantity, 3) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">入库日期</text>
                <text class="info-value">{{ formatDateText(detail.inboundDate, true) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">状态</text>
                <text :class="statusValueClass(detail.status)">{{ statusText(detail.status) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">检验结果</text>
                <text :class="inspectValueClass(detail.inspectResult)">{{ inspectResultText(detail.inspectResult) }}</text>
              </view>
            </view>
          </view>

          <view class="section-card">
            <view class="section-head">
              <view>
                <text class="section-title">异常/备注</text>
                <text class="section-tip">同步电脑端异常/备注列</text>
              </view>
            </view>

            <view :class="hasRemark ? 'remark-card warning' : 'remark-card'">
              <uni-icons :type="hasRemark ? 'info' : 'checkmarkempty'" size="18" :color="hasRemark ? '#ea580c' : '#16a34a'" />
              <text class="remark-text">{{ displayText(detail.remark, '当前没有异常或备注') }}</text>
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
import { displayText, formatDateText, formatNumberText, trimText } from '../shared'

const STORAGE_KEY = 'supplier_inbound_detail_current'

const paging = ref(null)
const pagingRows = ref([])
const loaded = ref(false)
const detail = ref({})

const hasDetail = computed(() => Boolean(detail.value?.id || detail.value?.inboundNo))
const hasRemark = computed(() => trimText(detail.value?.remark).length > 0)

function normalizeInbound(row = {}) {
  return {
    ...row,
    id: row.id,
    inboundNo: row.inboundNo ?? row.inbound_no,
    orderNo: row.orderNo ?? row.order_no,
    moldNo: row.moldNo ?? row.mold_no,
    partNo: row.partNo ?? row.part_no,
    totalQuantity: row.totalQuantity ?? row.total_quantity ?? 0,
    inboundDate: row.inboundDate ?? row.inbound_date,
    status: row.status ?? 0,
    inspectResult: row.inspectResult ?? row.inspect_result ?? 0,
    remark: row.remark,
  }
}

function statusText(value) {
  if (Number(value) === 1) return '已入库'
  if (Number(value) === 2) return '已取消'
  return '待入库'
}

function statusClass(value) {
  if (Number(value) === 1) return 'status-pill status-success'
  if (Number(value) === 2) return 'status-pill status-muted'
  return 'status-pill status-warning'
}

function statusOverviewClass(value) {
  if (Number(value) === 1) return 'status-overview status-success'
  if (Number(value) === 2) return 'status-overview status-muted'
  return 'status-overview status-warning'
}

function statusIcon(value) {
  if (Number(value) === 1) return 'checkmarkempty'
  if (Number(value) === 2) return 'closeempty'
  return 'spinner-cycle'
}

function statusColor(value) {
  if (Number(value) === 1) return '#16a34a'
  if (Number(value) === 2) return '#64748b'
  return '#d97706'
}

function statusTipText(value) {
  if (Number(value) === 1) return '物料已完成入库，可查看数量和检验结果'
  if (Number(value) === 2) return '当前入库结果已取消，仅保留历史记录'
  return '等待仓库入库确认，请关注入库日期和检验状态'
}

function statusValueClass(value) {
  if (Number(value) === 1) return 'info-value strong status-text-success'
  if (Number(value) === 2) return 'info-value strong status-text-muted'
  return 'info-value strong status-text-warning'
}

function inspectResultText(value) {
  if (Number(value) === 1) return '合格'
  if (Number(value) === 2) return '不合格'
  return '待检'
}

function inspectMetricClass(value) {
  if (Number(value) === 1) return 'metric-value inspect-success'
  if (Number(value) === 2) return 'metric-value inspect-danger'
  return 'metric-value inspect-pending'
}

function inspectValueClass(value) {
  if (Number(value) === 1) return 'info-value strong inspect-success'
  if (Number(value) === 2) return 'info-value strong inspect-danger'
  return 'info-value strong inspect-pending'
}

function queryPage() {
  detail.value = normalizeInbound(uni.getStorageSync(STORAGE_KEY) || {})
  loaded.value = true
  paging.value?.completeByNoMore?.([], true)
}

function goBack() {
  uni.navigateBack()
}

async function initPage() {
  const passed = await authGuard(['supplier:inbound:list'], ['supplier'])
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
.status-success {
  background: #ecfdf5;
  border-color: #bbf7d0;
  color: #16a34a;
}
.status-warning {
  background: #fffbeb;
  border-color: #fde68a;
  color: #d97706;
}
.status-muted {
  background: #f1f5f9;
  border-color: #e2e8f0;
  color: #64748b;
}
.status-overview {
  margin-top: 20rpx;
  padding: 18rpx 20rpx;
  border-radius: 18rpx;
  border: 2rpx solid transparent;
  display: flex;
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
.inspect-success {
  color: #16a34a;
}
.inspect-danger {
  color: #ef4444;
}
.inspect-pending {
  color: #64748b;
}
.status-text-success {
  color: #16a34a;
}
.status-text-warning {
  color: #d97706;
}
.status-text-muted {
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
  background: #fff7ed;
  border-color: #fed7aa;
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

.status-pill {
  gap: 0;
}

.status-pill > * + * {
  margin-left: 8rpx;
}

.status-overview {
  gap: 0;
}

.status-overview > * + * {
  margin-left: 14rpx;
}

.metric-grid {
  gap: 0;
}

.info-grid {
  gap: 0;
}

.info-grid > * + * {
  margin-left: 10rpx;
}

.remark-card {
  gap: 0;
}

.remark-card > * + * {
  margin-left: 12rpx;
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
