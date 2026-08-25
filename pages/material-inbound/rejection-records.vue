<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :hide-empty-view="true"
      @query="queryRecords"
    >
      <template #top>
        <view class="top-panel">
          <text class="page-title">供应商拒收记录</text>
          <text class="page-desc">查看仓库拒收原因，以及供应商是否已经重新发货</text>

          <view class="query-row">
            <uni-search-bar
              v-model="queryForm.deliveryNo"
              class="search-bar"
              radius="18"
              placeholder="搜索发货单号"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="search"
              @clear="search"
            />
            <button :class="advancedVisible ? 'filter-btn active' : 'filter-btn'" @click="advancedVisible = !advancedVisible">
              <uni-icons type="tune" size="18" :color="advancedVisible ? '#2f7df6' : '#64748b'" />
              <text>筛选</text>
            </button>
          </view>

          <view v-if="advancedVisible" class="advanced-card">
            <view class="field-block">
              <text class="field-label">采购单号</text>
              <input v-model="queryForm.purchaseOrderNo" class="field-input" placeholder="请输入采购单号" confirm-type="search" @confirm="search" />
            </view>
            <view class="field-block">
              <text class="field-label">物料名称</text>
              <input v-model="queryForm.materialName" class="field-input" placeholder="请输入物料名称" confirm-type="search" @confirm="search" />
            </view>
            <view class="filter-actions">
              <button class="reset-btn" @click="resetQuery">重置</button>
              <button class="search-btn" @click="search">查询</button>
            </view>
          </view>

          <text class="result-tip">共 {{ total }} 条拒收记录</text>
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无拒收记录</text>
        <text class="empty-desc">可调整发货单号、采购单号或物料名称后重试</text>
      </view>

      <view v-else class="record-list">
        <view v-for="(item, index) in rows" :key="item.id || `${item.deliveryNo}-${index}`" class="record-card">
          <view class="record-head">
            <view class="record-main">
              <text class="record-title">{{ textOf(item.deliveryNo, '未维护发货单号') }}</text>
              <text class="record-subtitle">采购单：{{ textOf(item.purchaseOrderNo) }}</text>
            </view>
            <uni-tag :text="statusText(item)" :type="item.processStatus === 'closed' ? 'success' : 'error'" size="small" :circle="true" />
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">供应商</text>
              <text class="info-value">{{ textOf(item.partnerName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">拒收数量</text>
              <text class="info-value emphasis">{{ numText(item.exceptionQty) }}</text>
            </view>
            <view class="info-item full">
              <text class="info-label">拒收物料{{ item.materialCount ? `（${item.materialCount}项）` : '' }}</text>
              <text class="info-value">{{ textOf(item.materialSummary || item.materialName) }}</text>
            </view>
            <view class="info-item full reason">
              <text class="info-label">拒收原因</text>
              <text class="info-value">{{ textOf(item.remark, '未填写原因') }}</text>
            </view>
          </view>

          <view class="record-foot">
            <text>{{ sourceText(item.proposalEventId) }}</text>
            <text>{{ textOf(item.createdByName || item.createdBy) }} · {{ dateTimeText(item.createdAt) }}</text>
          </view>
        </view>
      </view>
      <view class="bottom-space" />
    </z-paging>
  </view>
</template>

<script setup>
import { nextTick, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ZPaging from '../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from './constants/app'
import { materialIOApi } from './api/warehouse/materialIO'
import { useToast } from './hooks/useToast'
import { authGuard } from './router/guard'

const toast = useToast()
const paging = ref(null)
const rows = ref([])
const total = ref(0)
const loaded = ref(false)
const advancedVisible = ref(false)
const queryForm = reactive({ deliveryNo: '', purchaseOrderNo: '', materialName: '' })

function trim(value) { return value == null ? '' : String(value).trim() }
function textOf(value, fallback = '-') { return trim(value) || fallback }
function numText(value) { return Number(value || 0).toFixed(3).replace(/\.?0+$/, '') || '0' }
function statusText(item) { return item.processStatus === 'closed' ? '已重新发货' : '待重新发货' }
function sourceText(eventId) {
  const value = trim(eventId)
  if (value.startsWith('warehouse-reject:')) return '仓储入库拒收'
  if (value.startsWith('qr-reject:')) return '扫码收货拒收'
  return '系统记录'
}
function dateTimeText(value) {
  const text = trim(value)
  if (!text) return '-'
  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return text.replace('T', ' ').slice(0, 16)
  const pad = (item) => String(item).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
function normalizeRecord(item = {}) {
  return {
    id: item.id,
    deliveryNo: item.deliveryNo ?? item.delivery_no,
    purchaseOrderNo: item.purchaseOrderNo ?? item.purchase_order_no,
    partnerName: item.partnerName ?? item.partner_name,
    materialName: item.materialName ?? item.material_name,
    materialSummary: item.materialSummary ?? item.material_summary,
    materialCount: Number(item.materialCount ?? item.material_count ?? 0),
    exceptionQty: Number(item.exceptionQty ?? item.exception_qty ?? 0),
    remark: item.remark,
    processStatus: item.processStatus ?? item.process_status,
    proposalEventId: item.proposalEventId ?? item.proposal_event_id,
    createdBy: item.createdBy ?? item.created_by,
    createdByName: item.createdByName ?? item.created_by_name,
    createdAt: item.createdAt ?? item.created_at,
  }
}
async function queryRecords(pageNo = 1, pageSize = 20) {
  const res = await materialIOApi.listSupplierDeliveryRejectionRecords({
    pageNum: pageNo,
    pageSize,
    deliveryNo: trim(queryForm.deliveryNo),
    purchaseOrderNo: trim(queryForm.purchaseOrderNo),
    materialName: trim(queryForm.materialName),
  })
  loaded.value = true
  if (res.code !== API_CODE_SUCCESS) {
    paging.value?.completeByError?.(res.message)
    toast.showErrorToast(res.message || '加载拒收记录失败')
    return
  }
  total.value = Number(res.total || 0)
  paging.value?.complete?.((res.rows || []).map(normalizeRecord))
}
function search() { paging.value?.reload?.(true) }
function resetQuery() {
  queryForm.deliveryNo = ''
  queryForm.purchaseOrderNo = ''
  queryForm.materialName = ''
  search()
}
onLoad(async () => {
  if (!await authGuard(['material:inbound:list'])) return
  await nextTick()
  search()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background: #f4f7fb; }
.page-paging { height: 100%; }
.top-panel { padding: 22rpx 24rpx 12rpx; }
.page-title { display: block; font-size: 32rpx; font-weight: 800; color: #0f172a; }
.page-desc, .result-tip, .record-subtitle, .empty-desc { display: block; margin-top: 8rpx; font-size: 23rpx; line-height: 1.45; color: #64748b; }
.query-row, .record-head, .filter-actions, .record-foot { display: flex; }
.query-row { align-items: center; gap: 14rpx; margin-top: 18rpx; }
.search-bar { flex: 1; min-width: 0; padding: 0 !important; }
.search-bar :deep(.uni-searchbar) { padding: 0 !important; }
.search-bar :deep(.uni-searchbar__box) { height: 76rpx; border: 2rpx solid #dbe5f1; box-sizing: border-box; }
.filter-btn { width: 148rpx; height: 76rpx; margin: 0; padding: 0; border: 2rpx solid #dbe5f1; border-radius: 18rpx; background: #fff; color: #334155; display: flex; align-items: center; justify-content: center; gap: 8rpx; font-size: 25rpx; font-weight: 700; }
.filter-btn.active { background: #eff6ff; border-color: #93c5fd; color: #2f7df6; }
.advanced-card { margin-top: 14rpx; padding: 18rpx; border: 2rpx solid #dbe5f1; border-radius: 18rpx; background: #fff; }
.field-block + .field-block { margin-top: 14rpx; }
.field-label { display: block; margin-bottom: 8rpx; font-size: 23rpx; font-weight: 700; color: #334155; }
.field-input { height: 70rpx; padding: 0 18rpx; border: 2rpx solid #dbe5f1; border-radius: 14rpx; background: #f8fafc; font-size: 24rpx; color: #0f172a; box-sizing: border-box; }
.filter-actions { gap: 14rpx; margin-top: 18rpx; }
.reset-btn, .search-btn { flex: 1; height: 68rpx; margin: 0; border-radius: 14rpx; font-size: 25rpx; font-weight: 700; line-height: 68rpx; }
.reset-btn { border: 2rpx solid #dbe5f1; background: #f8fafc; color: #475569; }
.search-btn { border: 2rpx solid #2f7df6; background: #2f7df6; color: #fff; }
.record-list { padding: 0 24rpx; display: flex; flex-direction: column; gap: 16rpx; }
.record-card, .empty-card { border: 2rpx solid #dbe5f1; border-radius: 20rpx; background: #fff; box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, .04); }
.record-card { padding: 22rpx; }
.record-head { align-items: flex-start; justify-content: space-between; gap: 16rpx; }
.record-main { flex: 1; min-width: 0; }
.record-title, .empty-title { display: block; font-size: 29rpx; line-height: 1.35; font-weight: 800; color: #0f172a; word-break: break-all; }
.info-grid { margin-top: 16rpx; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; }
.info-item { min-height: 80rpx; padding: 12rpx 14rpx; border: 2rpx solid #edf2f7; border-radius: 15rpx; background: #f8fafc; }
.info-item.full { grid-column: 1 / -1; }
.info-item.reason { background: #fef2f2; border-color: #fee2e2; }
.info-label { display: block; font-size: 21rpx; color: #64748b; }
.info-value { display: block; margin-top: 6rpx; font-size: 24rpx; line-height: 1.45; color: #0f172a; word-break: break-all; }
.info-value.emphasis { color: #dc2626; font-weight: 800; }
.record-foot { justify-content: space-between; gap: 16rpx; margin-top: 16rpx; font-size: 21rpx; color: #94a3b8; }
.empty-card { min-height: 260rpx; margin: 0 24rpx; padding: 28rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14rpx; }
.bottom-space { height: 40rpx; }
button::after { border: none; }
</style>
