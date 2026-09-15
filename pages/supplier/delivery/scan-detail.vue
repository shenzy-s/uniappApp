<template>
  <view class="page">
    <view v-if="loading" class="state"><uni-load-more status="loading" /><text>正在读取发货单...</text></view>
    <view v-else-if="!loaded" class="state">
      <uni-icons type="info-filled" size="42" color="#dc2626" />
      <text class="state-title">无法查看发货详情</text>
      <text class="state-desc">{{ invalidReason }}</text>
      <button class="retry" @click="loadDetail">重新加载</button>
    </view>
    <scroll-view v-else class="scroll" scroll-y>
      <view class="content">
        <view class="header">
          <view class="header-copy">
            <text class="kicker">供应商发货单</text>
            <text class="delivery-no">{{ display(delivery.deliveryNo, '发货详情') }}</text>
            <text class="subtitle">{{ display(delivery.partnerName) }} · {{ display(delivery.purchaseOrderNo) }}</text>
          </view>
          <text :class="`status ${statusInfo.tone}`">{{ statusInfo.label }}</text>
        </view>

        <view class="overview">
          <view v-for="item in overviewItems" :key="item.label" class="overview-item">
            <text>{{ item.label }}</text><text class="strong">{{ item.value }}</text>
          </view>
        </view>

        <view class="section">
          <text class="section-title">发货与物流</text>
          <view class="info-grid">
            <view v-for="item in logisticsItems" :key="item.label" :class="item.full ? 'info full' : 'info'">
              <text>{{ item.label }}</text><text class="strong">{{ item.value }}</text>
            </view>
          </view>
        </view>

        <view class="section">
          <view class="section-head"><text class="section-title">发货明细</text><text class="count">{{ details.length }} 项物料</text></view>
          <view v-if="details.length" class="material-list">
            <view v-for="(item, index) in details" :key="materialKey(item, index)" class="material">
              <view class="material-head">
                <text class="sequence">{{ index + 1 }}</text>
                <view class="material-copy"><text class="material-name">{{ display(item.materialName, '未命名物料') }}</text><text class="material-no">{{ display(item.materialNo) }}</text></view>
                <text class="qty">{{ formatQuantity(item.deliveryQty) }} {{ item.unit || '' }}</text>
              </view>
              <text class="spec">{{ display(item.specification, '暂无规格') }}</text>
              <view class="material-stats">
                <view><text>模号/零件号</text><text class="strong">{{ moldPart(item) }}</text></view>
                <view><text>已收货</text><text class="strong">{{ formatQuantity(item.receivedQty) }}</text></view>
                <view><text>待收货</text><text class="strong">{{ formatQuantity(pendingQuantity(item)) }}</text></view>
              </view>
            </view>
          </view>
          <view v-else class="empty">当前发货单暂无物料明细</view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { getSupplierDeliveryScanDetail } from '../api/purchase/supplierDeliveryScan'

const loading = ref(false)
const loaded = ref(false)
const invalidReason = ref('二维码无效或发货单不存在')
const delivery = ref({})
const token = ref('')
const version = ref(undefined)

const details = computed(() => Array.isArray(delivery.value.detailList) ? delivery.value.detailList : [])
const totalDelivery = computed(() => sumBy('deliveryQty'))
const totalReceived = computed(() => sumBy('receivedQty'))
const totalPending = computed(() => details.value.reduce((sum, item) => sum + pendingQuantity(item), 0))
const statusInfo = computed(() => {
  if (delivery.value.status === 'cancelled') return { label: '已取消', tone: 'muted' }
  if (delivery.value.status === 'received' || delivery.value.arrivalStatus === 'received') return { label: '已收货', tone: 'success' }
  if (delivery.value.status === 'partial_received') return { label: '部分收货', tone: 'warning' }
  return { label: '运输中', tone: 'primary' }
})
const overviewItems = computed(() => [
  { label: '物料种类', value: details.value.length },
  { label: '发货总数', value: formatQuantity(totalDelivery.value) },
  { label: '已收数量', value: formatQuantity(totalReceived.value) },
  { label: '待收数量', value: formatQuantity(totalPending.value) },
])
const logisticsItems = computed(() => [
  { label: '发货单号', value: display(delivery.value.deliveryNo) },
  { label: '采购单号', value: display(delivery.value.purchaseOrderNo) },
  { label: '供应商', value: display(delivery.value.partnerName) },
  { label: '物流单号', value: display(delivery.value.logisticsNo) },
  { label: '发货时间', value: formatDateTime(delivery.value.deliveryTime) },
  { label: '预计到货', value: formatDateTime(delivery.value.expectedArrivalTime) },
  { label: '送货方式', value: receiveMode(delivery.value.receiveMode) },
  { label: '收货方', value: display(delivery.value.receiveSiteName || delivery.value.receiverPartnerName) },
  { label: '收货地址', value: display(delivery.value.receiverAddress), full: true },
])

onLoad((options = {}) => {
  token.value = String(options.token || '').trim()
  const parsedVersion = Number(options.version)
  version.value = Number.isInteger(parsedVersion) && parsedVersion > 0 ? parsedVersion : undefined
  loadDetail()
})

async function loadDetail() {
  if (!token.value) {
    invalidReason.value = '二维码中缺少发货单标识'
    loaded.value = false
    return
  }
  loading.value = true
  try {
    const response = await getSupplierDeliveryScanDetail(token.value, version.value)
    const result = response?.data || {}
    if (response?.code !== API_CODE_SUCCESS || !result.valid || !result.delivery) throw new Error(result.reason || response?.msg || '二维码无效或发货单不存在')
    delivery.value = result.delivery
    loaded.value = true
  } catch (error) {
    loaded.value = false
    invalidReason.value = error?.message || '发货详情加载失败，请检查网络后重试'
  } finally { loading.value = false }
}

function display(value, fallback = '--') { const text = value == null ? '' : String(value).trim(); return text || fallback }
function sumBy(field) { return details.value.reduce((sum, item) => sum + Number(item[field] || 0), 0) }
function pendingQuantity(item = {}) { return Math.max(Number(item.deliveryQty || 0) - Number(item.receivedQty || 0) - Number(item.returnQty || 0), 0) }
function formatQuantity(value) { const number = Number(value || 0); return Number.isInteger(number) ? String(number) : number.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') }
function formatDateTime(value) { const text = value ? String(value).replace('T', ' ') : ''; return text ? text.slice(0, 16) : '--' }
function receiveMode(value) { return ({ company_warehouse: '本厂收货', direct_to_outsource: '委外直发' })[value] || display(value) }
function moldPart(item = {}) { return [item.moldNo, item.partNo].filter(Boolean).join(' / ') || '--' }
function materialKey(item, index) { return `${item.materialNo || ''}-${item.moldNo || ''}-${item.partNo || ''}-${index}` }
</script>

<style scoped>
.strong { font-weight: 700; }
.page{height:100vh;overflow:hidden;background:#f3f6fa;color:#0f172a}.scroll{height:100%}.content{width:100%;max-width:1180rpx;margin:0 auto;padding:24rpx 20rpx calc(40rpx + env(safe-area-inset-bottom));box-sizing:border-box}.header,.overview,.section{border:1rpx solid #d7e0eb;background:#fff}.header{padding:24rpx;display:flex;align-items:flex-start;justify-content:space-between;gap:20rpx}.header-copy{flex:1;min-width:0}.kicker{display:block;color:#64748b;font-size:22rpx}.delivery-no{display:block;margin-top:4rpx;font-size:36rpx;line-height:1.2;font-weight:900;word-break:break-all}.subtitle{display:block;margin-top:6rpx;color:#52657b;font-size:23rpx;line-height:1.4}.status,.count{flex:0 0 auto;padding:7rpx 14rpx;border:1rpx solid;border-radius:8rpx;font-size:21rpx;font-weight:800}.primary{border-color:#93c5fd;background:#eff6ff;color:#2563eb}.success{border-color:#86efac;background:#f0fdf4;color:#15803d}.warning{border-color:#fdba74;background:#fff7ed;color:#c2410c}.muted{border-color:#cbd5e1;background:#f8fafc;color:#64748b}.overview{margin-top:14rpx;display:grid;grid-template-columns:repeat(2,1fr)}.overview-item{padding:20rpx 22rpx;border-right:1rpx solid #e2e8f0;border-bottom:1rpx solid #e2e8f0}.overview-item:nth-child(2n){border-right:0}.overview-item:nth-last-child(-n+2){border-bottom:0}.overview-item text,.info text,.material-stats text{display:block;color:#64748b;font-size:21rpx}.overview-item .strong{display:block;margin-top:8rpx;font-size:34rpx}.section{margin-top:16rpx;padding:22rpx}.section-title{font-size:28rpx;font-weight:900}.section-head{display:flex;align-items:center;justify-content:space-between}.count{border-color:#bfdbfe;background:#eff6ff;color:#2563eb}.info-grid{margin-top:18rpx;display:grid;grid-template-columns:repeat(2,1fr);border-top:1rpx solid #e2e8f0;border-left:1rpx solid #e2e8f0}.info{padding:16rpx 18rpx;border-right:1rpx solid #e2e8f0;border-bottom:1rpx solid #e2e8f0}.info.full{grid-column:1/-1}.info .strong{display:block;margin-top:7rpx;font-size:24rpx;line-height:1.45;word-break:break-word}.material-list{margin-top:18rpx;display:grid;gap:14rpx}.material{padding:18rpx;border:1rpx solid #dbe4ef;border-radius:8rpx;background:#f8fafc}.material-head{display:flex;align-items:center;gap:14rpx}.sequence{width:46rpx;height:46rpx;border-radius:8rpx;background:#e2e8f0;display:flex;align-items:center;justify-content:center;font-weight:900}.material-copy{flex:1;min-width:0}.material-name{display:block;font-size:26rpx;font-weight:900}.material-no{display:block;margin-top:3rpx;color:#64748b;font-size:21rpx}.qty{color:#2563eb;font-size:25rpx;font-weight:900}.spec{display:block;margin-top:14rpx;padding:12rpx 14rpx;border-radius:6rpx;background:#fff;color:#475569;font-size:22rpx}.material-stats{margin-top:14rpx;display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:10rpx}.material-stats .strong{display:block;margin-top:5rpx;font-size:22rpx;word-break:break-word}.empty{padding:44rpx 20rpx;color:#64748b;text-align:center}.state{height:100%;padding:40rpx;display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;color:#64748b}.state-title{margin-top:20rpx;color:#0f172a;font-size:32rpx;font-weight:900}.state-desc{max-width:560rpx;margin-top:12rpx;line-height:1.55;text-align:center}.retry{margin-top:28rpx;height:68rpx;padding:0 32rpx;border:0;border-radius:8rpx;background:#2563eb;color:#fff;font-size:24rpx;font-weight:800;line-height:68rpx}.retry::after{border:0}@media(min-width:768px){.overview{grid-template-columns:repeat(4,1fr)}.overview-item{border-bottom:0}.overview-item:nth-child(2n){border-right:1rpx solid #e2e8f0}.overview-item:last-child{border-right:0}.info-grid{grid-template-columns:repeat(3,1fr)}}
.page{height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));min-height:0}
</style>
