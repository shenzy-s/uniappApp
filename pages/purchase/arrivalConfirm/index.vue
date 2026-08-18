<template>
  <view class="page">
    <workbench-reminder />
    <z-paging ref="paging" v-model="rows" class="page-paging" bg-color="#f4f7fb" :fixed="false" :auto="false" :default-page-size="20" :hide-empty-view="true" @query="queryRows">
      <template #top>
        <view class="top-panel">
          <view class="notice-band">
            <uni-icons type="info" size="18" color="#1d4ed8" />
            <text>仓库入库后自动同步，本页仅查看到货通知结果</text>
          </view>
          <view class="query-toolbar">
            <uni-search-bar v-model="queryForm.deliveryNo" class="search-bar" radius="18" placeholder="搜索发货单号" cancel-button="none" bg-color="#fff" @confirm="reload" @clear="reload" />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="filterPopup?.open()">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2563eb' : '#64748b'" /><text>筛选</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="empty-card">
        <uni-icons type="list" size="32" color="#94a3b8" /><text class="empty-title">暂无到货通知</text><text class="empty-desc">请调整筛选条件后重试</text>
      </view>
      <view v-else class="arrival-list">
        <view v-for="(item, index) in rows" :key="item.id || index" class="arrival-card" @click="openDetail(item)">
          <view class="card-head">
            <view class="title-wrap"><text class="card-title">{{ text(item.deliveryNo) }}</text><text class="card-subtitle">{{ text(item.purchaseOrderNo, '未关联采购订单') }}</text></view>
            <text :class="`status-tag ${statusClass(item.arrivalStatus)}`">{{ item.arrivalStatusLabel || statusText(item.arrivalStatus) }}</text>
          </view>
          <view class="supplier-row"><uni-icons type="person" size="15" color="#64748b" /><text>{{ text(item.partnerName) }}</text><text v-if="item.originType === 'candidate_exhausted_direct'" class="origin-tag">无人接单直派</text></view>
          <view class="metric-grid">
            <view><text>{{ number(item.deliveryQty) }}</text><text>发货总量</text></view>
            <view><text>{{ number(item.arrivalConfirmedQty) }}</text><text>仓库已收</text></view>
            <view><text class="danger-text">{{ number(item.arrivalExceptionQty) }}</text><text>异常量</text></view>
            <view><text>{{ number(item.pendingArrivalQty) }}</text><text>待收货</text></view>
            <view><text>{{ number(item.pendingInboundQty) }}</text><text>待入库</text></view>
          </view>
          <view class="card-foot"><text>预计到货 {{ dateText(item.expectedArrivalTime) }}</text><view><text>详情</text><uni-icons type="right" size="14" color="#2563eb" /></view></view>
        </view>
      </view>
      <view class="bottom-space" />
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#fff" @change="({ show }) => filterVisible = show">
      <view class="popup-panel">
        <view class="popup-head"><view><text class="popup-title">筛选到货通知</text><text class="popup-subtitle">按采购订单、供应商和到货状态筛选</text></view><button class="icon-btn" @click="filterPopup?.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <view class="field-block"><text class="label">采购订单号</text><uni-easyinput v-model="queryForm.purchaseOrderNo" placeholder="请输入采购订单号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">供应商</text><picker mode="selector" :range="supplierOptions" range-key="label" @change="selectSupplier"><view class="picker-field">{{ selectedSupplierName }}<uni-icons type="right" size="16" color="#94a3b8" /></view></picker></view>
        <view class="field-block"><text class="label">到货状态</text><uni-data-checkbox v-model="queryForm.arrivalStatus" mode="button" :localdata="statusOptions" selected-color="#2563eb" /></view>
        <view class="action-row"><button class="ghost-btn" @click="resetFilter">重置</button><button class="primary-btn" @click="applyFilter">确认筛选</button></view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#fff">
      <view class="popup-panel detail-panel">
        <view class="popup-head"><view><text class="popup-title">到货通知详情</text><text class="popup-subtitle">{{ text(detail.deliveryNo) }}</text></view><button class="icon-btn" @click="detailPopup?.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <scroll-view scroll-y class="detail-scroll">
          <view v-if="detailLoading" class="loading-state"><uni-load-more status="loading" /></view>
          <template v-else>
            <view class="detail-grid">
              <view><text>供应商</text><text>{{ text(detail.partnerName) }}</text></view><view><text>采购来源</text><text>{{ text(detail.purchaseOrderNo) }}</text></view>
              <view><text>物流单号</text><text>{{ text(detail.logisticsNo) }}</text></view><view><text>预计到货</text><text>{{ dateTimeText(detail.expectedArrivalTime) }}</text></view>
              <view><text>已入库</text><text>{{ number(detail.receivedQty) }}</text></view><view><text>已退回</text><text>{{ number(detail.returnQty) }}</text></view>
              <view><text>待入库</text><text>{{ number(detail.pendingInboundQty) }}</text></view><view><text>异常记录</text><text>{{ number(detail.exceptionCount) }}</text></view>
            </view>
            <text class="section-title">到货明细</text>
            <view v-if="!detail.details?.length" class="inline-empty">暂无明细</view>
            <view v-for="(line, index) in detail.details || []" :key="line.id || index" class="line-card">
              <view class="line-head"><text>{{ text(line.materialName || line.partName, '未命名零件') }}</text><text>{{ number(line.deliveryQty) }}</text></view>
              <text>{{ text(line.materialNo || line.partNo) }} · {{ text(line.purchaseOrderNo) }}</text>
              <view class="line-metrics"><text>异常 {{ number(line.arrivalExceptionQty) }}</text><text>待收货 {{ number(line.pendingArrivalQty) }}</text><text>待入库 {{ number(line.pendingInboundQty) }}</text></view>
              <text v-if="line.remark" class="line-remark">备注：{{ line.remark }}</text>
            </view>
          </template>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { purchaseArrivalConfirmApi } from '../api/purchase/arrivalConfirm'
import { authGuard } from '../router/guard'

const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const rows = ref([])
const suppliers = ref([])
const detail = ref({})
const loaded = ref(false)
const initialized = ref(false)
const filterVisible = ref(false)
const detailLoading = ref(false)
const queryForm = reactive({ deliveryNo: '', purchaseOrderNo: '', partnerId: '', arrivalStatus: '' })
const statusOptions = [{ text: '全部', value: '' }, { text: '待仓库收货', value: 'pending_arrival_confirm' }, { text: '部分收货', value: 'partial_arrival_confirmed' }, { text: '已收货', value: 'arrival_confirmed' }]
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe3ef', borderRadius: '8rpx' }
const supplierOptions = computed(() => [{ value: '', label: '全部供应商' }, ...suppliers.value.map((item) => ({ value: item.id, label: item.partnerName || item.name || `供应商 ${item.id}` }))])
const selectedSupplierName = computed(() => supplierOptions.value.find((item) => String(item.value) === String(queryForm.partnerId))?.label || '全部供应商')

function text(value, fallback = '-') { const result = value == null ? '' : String(value).trim(); return result || fallback }
function number(value) { const result = Number(value || 0); return Number.isFinite(result) ? result.toFixed(3).replace(/\.?0+$/, '') : '0' }
function dateTimeText(value) { return text(value).replace('T', ' ').slice(0, 16) }
function dateText(value) { return dateTimeText(value).slice(0, 10) }
function statusText(value) { return ({ pending_arrival_confirm: '待仓库收货', partial_arrival_confirmed: '部分收货', arrival_confirmed: '已收货' })[value] || text(value) }
function statusClass(value) { return value === 'arrival_confirmed' ? 'success' : value === 'partial_arrival_confirmed' ? 'partial' : 'pending' }
function reload() { paging.value?.reload() }

async function queryRows(pageNum, pageSize) {
  if (!initialized.value) return paging.value?.complete(false)
  const response = await purchaseArrivalConfirmApi.list({ pageNum, pageSize, ...queryForm })
  loaded.value = true
  if (response.code !== 200) { uni.showToast({ title: response.message || '加载失败', icon: 'none' }); return paging.value?.complete(false) }
  paging.value?.complete(response.rows || [])
}
async function loadSuppliers() { const response = await purchaseArrivalConfirmApi.suppliers(); if (response.code === 200) suppliers.value = response.rows || response.data || [] }
function selectSupplier(event) { queryForm.partnerId = supplierOptions.value[Number(event.detail.value)]?.value || '' }
function resetFilter() { queryForm.purchaseOrderNo = ''; queryForm.partnerId = ''; queryForm.arrivalStatus = '' }
function applyFilter() { filterPopup.value?.close(); reload() }
async function openDetail(row) {
  detail.value = { ...row, details: [] }; detailPopup.value?.open(); detailLoading.value = true
  const response = await purchaseArrivalConfirmApi.detail(row.id)
  detailLoading.value = false
  if (response.code !== 200) return uni.showToast({ title: response.message || '详情加载失败', icon: 'none' })
  detail.value = response.data || response
}
async function initialize() { if (initialized.value) return; initialized.value = await authGuard(['purchase:supplierDelivery:list']); if (initialized.value) { loadSuppliers(); reload() } }
onLoad(initialize)
onShow(() => { if (!initialized.value) initialize() })
</script>

<style lang="scss" scoped>
.page{min-height:100vh;background:#f4f7fb;color:#172033}.page-paging{height:100vh}button{margin:0;padding:0;line-height:1;background:transparent}button::after{border:0}.top-panel{padding:18rpx 24rpx}.notice-band{display:flex;gap:10rpx;align-items:center;padding:16rpx 18rpx;margin-bottom:14rpx;border:1rpx solid #bfdbfe;border-radius:8rpx;background:#eff6ff;color:#1e40af;font-size:23rpx}.query-toolbar,.card-head,.supplier-row,.card-foot,.popup-head,.action-row,.line-head,.line-metrics{display:flex;align-items:center}.query-toolbar{gap:14rpx}.search-bar{flex:1;min-width:0;padding:0}.filter-btn{width:130rpx;height:72rpx;display:flex;gap:8rpx;align-items:center;justify-content:center;border:1rpx solid #dbe3ef;border-radius:8rpx;background:#fff;color:#64748b;font-size:25rpx}.filter-btn.active{color:#2563eb;border-color:#93c5fd}.arrival-list{padding:6rpx 24rpx;display:flex;flex-direction:column;gap:18rpx}.arrival-card{padding:24rpx;border:1rpx solid #e2e8f0;border-radius:8rpx;background:#fff;box-shadow:0 8rpx 24rpx rgba(25,44,78,.06)}.card-head,.popup-head,.card-foot,.line-head{justify-content:space-between;gap:18rpx}.title-wrap{display:flex;min-width:0;flex:1;flex-direction:column;gap:7rpx}.card-title,.popup-title{font-size:31rpx;font-weight:700}.card-subtitle,.popup-subtitle{color:#64748b;font-size:23rpx}.status-tag,.origin-tag{padding:8rpx 13rpx;border-radius:6rpx;font-size:22rpx}.status-tag.pending{color:#a16207;background:#fef3c7}.status-tag.partial{color:#b45309;background:#ffedd5}.status-tag.success{color:#047857;background:#d1fae5}.supplier-row{gap:8rpx;margin-top:18rpx;color:#475569;font-size:25rpx}.origin-tag{margin-left:auto;color:#047857;background:#d1fae5}.metric-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:8rpx;margin:22rpx 0}.metric-grid>view{min-width:0;padding:14rpx 4rpx;border-radius:6rpx;background:#f8fafc;text-align:center}.metric-grid text{display:block;overflow-wrap:anywhere}.metric-grid text:first-child{font-size:27rpx;font-weight:700}.metric-grid text:last-child{margin-top:7rpx;color:#94a3b8;font-size:20rpx}.danger-text{color:#dc2626}.card-foot{padding-top:17rpx;border-top:1rpx solid #eef2f7;color:#64748b;font-size:23rpx}.card-foot view{display:flex;align-items:center;color:#2563eb}.empty-card{margin:70rpx 24rpx;padding:70rpx;display:flex;flex-direction:column;align-items:center;gap:14rpx;border-radius:8rpx;background:#fff}.empty-title{font-size:29rpx;font-weight:700}.empty-desc{color:#64748b;font-size:24rpx}.popup-panel{padding:28rpx 28rpx calc(28rpx + env(safe-area-inset-bottom))}.popup-head{padding-bottom:22rpx;border-bottom:1rpx solid #e5eaf1}.popup-head>view{display:flex;flex-direction:column;gap:7rpx}.icon-btn{width:64rpx;height:64rpx}.field-block{margin-top:25rpx}.label{display:block;margin-bottom:12rpx;color:#334155;font-size:25rpx;font-weight:600}.picker-field{height:76rpx;padding:0 18rpx;display:flex;align-items:center;justify-content:space-between;border:1rpx solid #dbe3ef;border-radius:8rpx;background:#f8fafc;font-size:25rpx}.action-row{gap:16rpx;margin-top:28rpx}.primary-btn,.ghost-btn{height:72rpx;display:flex;flex:1;align-items:center;justify-content:center;border-radius:8rpx;font-size:26rpx}.primary-btn{color:#fff;background:#2563eb}.ghost-btn{border:1rpx solid #cbd5e1;color:#334155}.detail-panel{max-height:88vh}.detail-scroll{max-height:70vh}.loading-state{padding:80rpx}.detail-grid{display:grid;grid-template-columns:1fr 1fr;gap:12rpx;margin-top:22rpx}.detail-grid>view{padding:17rpx;border-radius:6rpx;background:#f8fafc;display:flex;flex-direction:column;gap:7rpx}.detail-grid text:first-child{color:#94a3b8;font-size:21rpx}.detail-grid text:last-child{font-size:24rpx;overflow-wrap:anywhere}.section-title{display:block;margin:28rpx 0 15rpx;font-size:27rpx;font-weight:700}.line-card{padding:19rpx;margin-bottom:12rpx;border:1rpx solid #e2e8f0;border-radius:8rpx}.line-head text:first-child{font-size:26rpx;font-weight:700}.line-card>text{display:block;margin-top:8rpx;color:#64748b;font-size:23rpx}.line-metrics{justify-content:space-between;margin-top:15rpx;padding-top:13rpx;border-top:1rpx solid #eef2f7;color:#475569;font-size:22rpx}.line-remark{color:#b45309!important}.inline-empty{padding:40rpx;text-align:center;color:#94a3b8}.bottom-space{height:calc(36rpx + env(safe-area-inset-bottom))}
/* App-safe mobile metric layout: avoid squeezing five values into one row. */
.metric-grid{display:flex;flex-wrap:wrap;gap:0;margin:16rpx -5rpx}
.metric-grid>view{flex:none;width:33.333%;min-width:0;padding:18rpx 8rpx;border:5rpx solid transparent;border-radius:16rpx;background:#f8fafc;background-clip:padding-box;box-sizing:border-box;text-align:center}
.metric-grid>view:nth-child(n+4){width:50%}
.metric-grid text{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.metric-grid text:first-child{color:#172033;font-size:29rpx;line-height:1.2;font-weight:800}
.metric-grid text:last-child{margin-top:8rpx;color:#8492a6;font-size:21rpx}
.metric-grid .danger-text{color:#dc2626}
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
