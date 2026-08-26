<template>
  <view v-if="detail" class="pricing-detail">
    <view class="order-summary">
      <view v-for="item in orderSummary" :key="item.label"><text>{{ item.label }}</text><text>{{ item.value }}</text></view>
    </view>
    <view class="badges"><text v-if="detail.meta.isPartial">部分定标</text><text v-if="detail.meta.source === 'direct'">直接发单</text><text v-if="isLumpSum">整单总价</text></view>
    <view class="summary-grid">
      <view><text>核算价合计</text><text>{{ money(total('schedulingReferenceTotal')) }}</text></view>
      <view><text>{{ isLumpSum ? '整单采购报价' : '采购报价' }}</text><text>{{ money(total('ourQuoteAmount')) }}</text></view>
      <view><text>{{ isLumpSum ? '整单加工商报价' : '加工商报价' }}</text><text>{{ money(total('quoteTotalPrice')) }}</text></view>
      <view><text>{{ isLumpSum ? '整单最终成交价' : '最终成交价' }}</text><text>{{ money(total('finalDealAmount')) }}</text></view>
      <view class="wide"><text>直接接单区间</text><text>{{ money(total('autoAcceptMinAmount')) }} ~ {{ money(total('autoAcceptMaxAmount')) }}</text></view>
    </view>
    <template v-if="props.showRows">
      <view class="section-head"><text>委外价格明细</text><text>{{ detail.rows.length }} 项</text></view>
      <view v-if="!detail.rows.length" class="empty">暂无委外价格明细</view>
      <view v-for="(row, index) in detail.rows" :key="`${row.partNo}-${index}`" class="row-card">
        <view class="line-detail-grid">
          <view><text>模具号</text><text>{{ display(row.moldCode) }}</text></view>
          <view><text>零件编号</text><text>{{ display(row.partNo) }}</text></view>
          <view><text>零件名称</text><text>{{ display(row.partName) }}</text></view>
          <view><text>材料</text><text>{{ display(row.material) }}</text></view>
          <view><text>规格</text><text>{{ display(row.spec) }}</text></view>
          <view><text>数量</text><text>{{ display(row.qty) }}</text></view>
          <view class="wide"><text>所需工艺</text><text>{{ display(row.processes) }}</text></view>
          <view class="wide"><text>核算价</text><text>{{ money(row.schedulingReferenceAmount) }}</text></view>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { normalizeOutsourceApprovalDetail } from '@/utils/entrustBuyerQuote'
const props = defineProps({
  data: { type: Object, default: () => ({}) },
  showRows: { type: Boolean, default: true }
})
const detail = computed(() => normalizeOutsourceApprovalDetail(props.data))
const isLumpSum = computed(() => detail.value.meta.isLumpSum || detail.value.meta.pricingMode === 'lump_sum' || detail.value.header.pricingMode === 'lump_sum')
const orderSummary = computed(() => {
  const order = detail.value.order
  const header = detail.value.header
  return [
    { label: '工单号', value: display(order.orderNo ?? order.order_no ?? header.orderNo ?? header.order_no) },
    { label: '加工商', value: display(header.supplierName ?? header.supplier_name) },
    { label: '工单金额', value: money(order.totalAmount ?? order.total_amount ?? total('quoteTotalPrice')) },
    { label: '要求交期', value: dateText(order.planDeliveryDate ?? order.plan_delivery_date ?? header.quoteDeliveryDate ?? header.quote_delivery_date ?? header.deliveryDate ?? header.delivery_date) },
    { label: '计价模式', value: display(header.pricingModeLabel ?? header.pricing_mode_label ?? header.pricingMode ?? header.pricing_mode) },
  ]
})
function total(key) { return detail.value.totals[key] ?? detail.value.header[key] ?? null }
function display(value) { return value === null || value === undefined || value === '' ? '—' : String(value) }
function dateText(value) { return value ? String(value).replace('T', ' ').slice(0, 16) : '—' }
function money(value) { if (value === null || value === undefined || value === '') return '—'; const number = Number(value); return Number.isFinite(number) ? `¥${number.toFixed(2)}` : '—' }
</script>

<style scoped>
.pricing-detail{display:grid;gap:14rpx}.order-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx}.order-summary>view{padding:12rpx;border-radius:9rpx;background:#f8fafc;display:grid;gap:4rpx}.order-summary text:first-child{font-size:18rpx;color:#64748b}.order-summary text:last-child{font-size:21rpx;font-weight:800;color:#0f172a;word-break:break-all}.badges{display:flex;gap:10rpx;flex-wrap:wrap}.badges text{padding:5rpx 11rpx;border-radius:999rpx;background:#fef3c7;color:#92400e;font-size:19rpx;font-weight:900}.summary-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx}.summary-grid>view{padding:14rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;display:grid;gap:5rpx}.summary-grid .wide{grid-column:1/-1}.summary-grid text:first-child{font-size:19rpx;color:#64748b}.summary-grid text:last-child{font-size:23rpx;font-weight:900;color:#0f172a}.section-head{display:flex;justify-content:space-between;padding-top:6rpx}.section-head text:first-child{font-size:26rpx;font-weight:900}.section-head text:last-child{font-size:20rpx;color:#64748b}.empty{padding:20rpx;border:1rpx dashed #cbd5e1;border-radius:10rpx;color:#64748b}.row-card{padding:17rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:grid;gap:12rpx}.row-head{display:flex;justify-content:space-between;gap:12rpx}.row-head>view{min-width:0;display:grid;gap:4rpx}.row-head>view text:first-child{font-size:24rpx;font-weight:900}.row-head>view text:last-child{font-size:19rpx;color:#64748b}.row-head>text{font-size:21rpx;font-weight:900}.row-meta{display:flex;gap:12rpx;flex-wrap:wrap;color:#475569;font-size:20rpx}.price-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9rpx}.price-grid>view{padding:11rpx;border-radius:8rpx;background:#f8fafc;display:grid;gap:4rpx}.price-grid text:first-child{font-size:18rpx;color:#64748b}.price-grid text:last-child{font-size:22rpx;font-weight:900}.price-grid>view:nth-child(3) text:last-child{color:#dc2626}.price-grid>view:nth-child(4) text:last-child{color:#d97706}
.line-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx}.line-detail-grid>view{min-width:0;padding:11rpx;border-radius:8rpx;background:#f8fafc;display:grid;gap:4rpx}.line-detail-grid .wide{grid-column:1/-1}.line-detail-grid text:first-child{font-size:18rpx;color:#64748b}.line-detail-grid text:last-child{font-size:22rpx;font-weight:800;color:#334155;line-height:1.45;word-break:break-all}.price-grid .wide{grid-column:1/-1}.price-grid .processor-price text:last-child{color:#dc2626}.price-grid .deal-price text:last-child{color:#d97706}
</style>
