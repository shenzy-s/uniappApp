<template>
  <view class="page">
    <z-paging ref="paging" v-model="rows" :fixed="false" :auto="false" bg-color="#f4f7fb" :hide-empty-view="true" @query="loadList">
      <template #top>
        <view class="top-panel">
          <view class="tabs">
            <view :class="mode === 'pending' ? 'tab active' : 'tab'" @click="switchMode('pending')">待分配明细</view>
            <view :class="mode === 'records' ? 'tab active' : 'tab'" @click="switchMode('records')">分配记录</view>
          </view>
          <view class="toolbar">
            <uni-search-bar v-model="query.inboundNo" class="search" radius="18" placeholder="搜索入库单号" cancel-button="none" @confirm="reload" @clear="reload" />
            <button class="filter-btn" @click="filterPopup?.open?.('bottom')"><uni-icons type="tune" size="18" color="#475569" />筛选</button>
          </view>
          <text class="summary">共 {{ total }} 条</text>
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="empty">暂无{{ mode === 'pending' ? '待分配明细' : '分配记录' }}</view>
      <view class="list">
        <view v-for="(item, index) in rows" :key="item.id || index" class="card">
          <view class="head"><view><text class="title">{{ text(item.inboundNo) }}</text><text class="sub">{{ text(item.materialNo) }} · {{ text(item.materialName) }}</text></view><text class="badge">{{ mode === 'pending' ? text(item.assignmentStatusLabel, '待分配') : statusText(item.status) }}</text></view>
          <view v-if="mode === 'pending'" class="metrics">
            <view><text>{{ number(item.inboundQuantity) }}</text><text>入库数量</text></view>
            <view><text>{{ number(item.assignedQuantity) }}</text><text>已分配</text></view>
            <view><text class="accent">{{ number(item.unassignedQuantity) }}</text><text>未分配</text></view>
          </view>
          <view v-else class="metrics">
            <view><text>{{ number(item.allocatedQuantity) }}</text><text>分配数量</text></view>
            <view><text>{{ text(item.sourceTypeLabel) }}</text><text>来源</text></view>
            <view><text>{{ text(item.targetRequirementTypeLabel) }}</text><text>目标类型</text></view>
          </view>
          <view class="info"><text>归属：{{ text(item.ownershipModeLabel) }}</text><text>模具：{{ text(item.moldNo) }}</text><text>零件：{{ text(item.partName || item.boardPartName) }}</text><text>批次：{{ text(item.batchNo) }}</text></view>
        </view>
      </view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#fff">
      <view class="popup">
        <view class="popup-head"><text>筛选入库分配</text><button @click="filterPopup?.close?.()"><uni-icons type="closeempty" size="24" /></button></view>
        <view class="field"><text>物料编号</text><uni-easyinput v-model="query.materialNo" placeholder="请输入物料编号" :input-border="false" /></view>
        <view class="field"><text>模具编号</text><uni-easyinput v-model="query.moldNo" placeholder="请输入模具编号" :input-border="false" /></view>
        <view v-if="mode === 'records'" class="field"><text>状态</text><uni-data-checkbox v-model="query.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" /></view>
        <view class="actions"><button class="ghost" @click="reset">重置</button><button class="primary" @click="applyFilter">查询</button></view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { inboundAllocationApi } from '../api/warehouse/inboundAllocation'

const paging = ref(null), filterPopup = ref(null), rows = ref([]), total = ref(0), loaded = ref(false), mode = ref('pending')
const toast = useToast()
const query = reactive({ inboundNo: '', materialNo: '', moldNo: '', status: '' })
const statusOptions = [{ text: '全部', value: '' }, { text: '已分配', value: 0 }, { text: '已领料', value: 1 }, { text: '已消耗', value: 2 }]
const text = (value, fallback = '-') => value === null || value === undefined || String(value).trim() === '' ? fallback : String(value)
const number = (value) => Number(value || 0).toFixed(3).replace(/\.?0+$/, '') || '0'
const statusText = (value) => ({ 0: '已分配', 1: '已领料', 2: '已消耗' }[Number(value)] || '未知')

function normalizePending(item = {}) {
  const inboundQuantity = Number(item.qualifiedQuantity ?? item.inboundQuantity ?? 0)
  const assignedQuantity = Number(item.assignedQuantity ?? 0)
  return { ...item, inboundQuantity, assignedQuantity, unassignedQuantity: Number(item.unassignedQuantity ?? Math.max(inboundQuantity - assignedQuantity, 0)) }
}
async function loadList(pageNum = 1, pageSize = 20) {
  const params = { pageNum, pageSize, inboundNo: query.inboundNo || undefined, materialNo: query.materialNo || undefined, moldNo: query.moldNo || undefined }
  if (mode.value === 'records' && query.status !== '') params.status = query.status
  if (mode.value === 'pending') Object.assign(params, { pageNum: 1, pageSize: 500, excludeProcessorPartInventory: true, requireActiveMaterial: true })
  const res = mode.value === 'pending' ? await inboundAllocationApi.listInboundDetails(params) : await inboundAllocationApi.list(params)
  if (res.code !== API_CODE_SUCCESS) { paging.value?.completeByError?.(); toast.showErrorToast(res.message); return }
  let list = Array.isArray(res.rows) ? res.rows : []
  if (mode.value === 'pending') {
    list = list.map(normalizePending).filter(item => item.ownershipModeSnapshot === 'allocate_after_inbound')
    if (query.moldNo) list = list.filter(item => text(item.moldNo, '').toLowerCase().includes(query.moldNo.toLowerCase()))
  }
  total.value = mode.value === 'pending' ? list.length : Number(res.total ?? list.length)
  loaded.value = true
  paging.value?.completeByTotal?.(list, total.value)
}
function reload() { paging.value?.reload?.(true) }
function switchMode(value) { mode.value = value; query.status = ''; reload() }
function applyFilter() { filterPopup.value?.close?.(); reload() }
function reset() { Object.assign(query, { inboundNo: '', materialNo: '', moldNo: '', status: '' }); applyFilter() }
onLoad(async () => { if (await authGuard(['inbound:allocation:list'])) reload() })
</script>

<style scoped>
.page{height:calc(100vh - var(--window-top));background:#f4f7fb}.top-panel{padding:20rpx 24rpx 14rpx}.tabs,.toolbar,.head,.actions,.popup-head{display:flex}.tabs{background:#e8eef6;border-radius:16rpx;padding:6rpx}.tab{flex:1;text-align:center;padding:18rpx 8rpx;border-radius:12rpx;color:#64748b;font-size:26rpx;font-weight:700}.tab.active{background:#fff;color:#2563eb}.toolbar{align-items:center;gap:12rpx;margin-top:18rpx}.search{flex:1;padding:0!important}.filter-btn{width:140rpx;height:72rpx;margin:0;border:2rpx solid #dbe5f1;border-radius:16rpx;background:#fff;font-size:24rpx}.summary{display:block;margin-top:14rpx;color:#64748b;font-size:23rpx}.list{padding:0 24rpx 40rpx}.card{margin-bottom:16rpx;padding:22rpx;background:#fff;border:2rpx solid #dbe5f1;border-radius:18rpx}.head{justify-content:space-between;gap:16rpx}.title,.sub{display:block}.title{font-size:29rpx;font-weight:800;color:#0f172a}.sub{margin-top:7rpx;font-size:23rpx;color:#64748b}.badge{height:46rpx;padding:0 14rpx;border-radius:12rpx;background:#eff6ff;color:#2563eb;font-size:22rpx;line-height:46rpx}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:8rpx;margin-top:18rpx}.metrics view{padding:14rpx 4rpx;text-align:center;background:#f8fafc;border-radius:12rpx}.metrics text{display:block;font-size:25rpx;font-weight:700;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.metrics text+text{margin-top:7rpx;font-size:20rpx;font-weight:400;color:#64748b}.metrics .accent{color:#f97316}.info{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx;margin-top:16rpx;font-size:22rpx;color:#475569}.empty{padding:140rpx 24rpx;text-align:center;color:#94a3b8}.popup{padding:28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom))}.popup-head{justify-content:space-between;font-size:30rpx;font-weight:800}.popup-head button{margin:0;padding:0;border:0;background:transparent}.field{margin-top:22rpx}.field>text{display:block;margin-bottom:10rpx;font-size:24rpx;font-weight:700}.actions{gap:14rpx;margin-top:28rpx}.actions button{flex:1;height:76rpx;margin:0;border-radius:16rpx;font-size:26rpx}.ghost{background:#f8fafc;color:#475569;border:2rpx solid #dbe5f1}.primary{background:#2f7df6;color:#fff;border:0}

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
