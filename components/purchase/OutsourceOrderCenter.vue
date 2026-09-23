<template>
  <view class="outsource-order-center">
    <view class="outsource-head">
      <view>
        <text class="outsource-title">委外项目进度</text>
        <text class="outsource-subtitle">按模号、P 批次、委外订单展开查看零件明细；订单内可按零件已发/未发筛选。</text>
      </view>
      <button class="outsource-refresh app-refresh-button" :disabled="loading" title="刷新委外订单中心" @click="loadOrderCenter">
        <uni-icons type="refreshempty" size="16" color="#334155" />
        <text>刷新</text>
      </button>
    </view>

    <view class="outsource-search">
      <uni-icons type="search" size="17" color="#2563eb" />
      <input
        v-model="queryDraft"
        confirm-type="search"
        placeholder="查询项目号、模号、项目名称或委外工单"
        @confirm="applyQuery"
      />
      <button :disabled="loading" @click="applyQuery">查询</button>
    </view>

    <view class="outsource-navigation">
      <view class="outsource-filter-group">
        <text>业务分类</text>
        <scroll-view scroll-x class="outsource-filter-scroll" :show-scrollbar="false">
        <view class="outsource-filter-row">
          <button
            v-for="option in businessOptions"
            :key="option.value"
            :class="{ active: businessType === option.value }"
            @click="businessType = option.value"
          >
            {{ option.label }}
          </button>
        </view>
        </scroll-view>
      </view>
      <view class="outsource-filter-group outsource-status-filter-group">
        <text>流程状态</text>
        <view class="outsource-view-row">
          <button
            v-for="option in viewOptions"
            :key="option.value"
            :class="{ active: view === option.value }"
            @click="setView(option.value)"
          >
            {{ option.label }}
          </button>
        </view>
      </view>
    </view>

    <view class="outsource-summary">
      <view>
        <text>当前结果</text>
        <text>{{ metrics.total }}</text>
      </view>
      <view>
        <text>委外订单</text>
        <text>{{ metrics.orderCount }}</text>
      </view>
      <view>
        <text>委外项目</text>
        <text>{{ metrics.projectCount }}</text>
      </view>
    </view>

    <view v-if="error" class="outsource-state error">
      <text>{{ error }}</text>
      <button @click="loadOrderCenter">重新加载</button>
    </view>
    <view v-else-if="loading && !allRows.length" class="outsource-state">正在同步委外订单...</view>
    <view v-else-if="!groups.length" class="outsource-state">
      {{ query ? '未找到匹配的委外项目或订单。' : view === 'archived' ? '暂无已归档委外订单。' : '暂无委外订单。' }}
    </view>

    <view v-else class="outsource-groups">
      <view v-for="group in groups" :key="group.key" class="outsource-mold">
        <button class="outsource-group-head" @click="toggleMold(group.key)">
          <uni-icons :type="expandedMolds[group.key] ? 'bottom' : 'right'" size="15" color="#334155" />
          <view>
            <text>{{ group.label }}</text>
            <text>展开查看 P1 / P2 / P3 等批次</text>
          </view>
          <text>{{ group.batchCount }} 个批次 · {{ group.orderCount }} 张订单</text>
        </button>

        <view v-if="expandedMolds[group.key]" class="outsource-batches">
          <view v-for="batch in group.batches" :key="batch.key" class="outsource-batch">
            <button class="outsource-batch-head" @click="toggleBatch(batch.key)">
              <uni-icons :type="expandedBatches[batch.key] ? 'bottom' : 'right'" size="14" color="#475569" />
              <view>
                <text>{{ batch.label }}</text>
                <text>展开查看该批次下的委外订单与项目</text>
              </view>
              <text>{{ batch.rows.length }} 张</text>
            </button>

            <view v-if="expandedBatches[batch.key]" class="outsource-orders">
              <button
                v-for="row in batch.rows"
                :key="row.key"
                class="outsource-order-card"
                @click="openOrderDetail(row)"
              >
                <view class="outsource-order-icon">
                  <uni-icons type="list" size="18" color="#2f735d" />
                </view>
                <view class="outsource-order-main">
                  <view class="outsource-order-title">
                    <text>{{ row.orderNo ? '委外订单号：' : '委外项目：' }}</text>
                    <text>{{ row.orderLabel }}</text>
                    <text :class="['outsource-status', `tone-${statusTone(row.statusLabel)}`]">{{ row.statusLabel }}</text>
                  </view>
                  <view class="outsource-order-meta">
                    <text>{{ row.batchLabel !== '未分批' ? row.batchLabel : row.moldBase }}</text>
                    <text v-if="row.processName">工艺 {{ row.processName }}</text>
                    <text v-if="row.supplierName">{{ row.supplierName }}</text>
                  </view>
                </view>
                <view class="outsource-order-side">
                  <view class="outsource-order-type">
                    <text>委外类型</text>
                    <text>{{ row.outsourceTypeLabel }}</text>
                  </view>
                  <text>{{ formatShortTime(row.updatedAt) }}</text>
                </view>
              </button>
            </view>
          </view>
        </view>
      </view>
    </view>

    <uni-popup ref="detailPopup" type="bottom" :safe-area="false" @change="onDetailPopupChange">
      <view class="outsource-detail-sheet">
        <view class="outsource-detail-head">
          <view>
            <text>{{ selectedOrderLabel }}</text>
            <text>{{ selectedProjectNo }}</text>
          </view>
          <button @click="closeDetail">
            <uni-icons type="closeempty" size="21" color="#334155" />
          </button>
        </view>

        <view v-if="selectedRow" class="outsource-detail-summary">
          <view><text>委外类型</text><text>{{ selectedRow.outsourceTypeLabel }}</text></view>
          <view><text>当前状态</text><text>{{ selectedStatusLabel }}</text></view>
          <view><text>加工商</text><text>{{ selectedProcessorName }}</text></view>
          <view><text>交付日期</text><text>{{ selectedDeliveryDate }}</text></view>
        </view>

        <view class="outsource-detail-tabs">
          <button :class="{ active: detailTab === 'parts' }" @click="detailTab = 'parts'">零件明细</button>
          <button :class="{ active: detailTab === 'flow' }" @click="detailTab = 'flow'">流程记录</button>
        </view>

        <view v-if="detailTab === 'parts'" class="outsource-part-toolbar">
          <button
            v-for="option in partFilterOptions"
            :key="option.value"
            :class="{ active: partFilter === option.value }"
            @click="partFilter = option.value"
          >
            {{ option.label }}
          </button>
          <text>{{ filteredParts.length }} / {{ detailParts.length }} 条</text>
        </view>

        <scroll-view scroll-y class="outsource-detail-scroll">
          <view v-if="detailLoading" class="outsource-detail-state">正在加载订单与零件明细...</view>
          <view v-else-if="detailError" class="outsource-detail-state error">{{ detailError }}</view>

          <template v-else-if="detailTab === 'parts'">
            <view v-if="pricingItems.length" class="outsource-price-summary">
              <view v-for="item in pricingItems" :key="item.label">
                <text>{{ item.label }}</text>
                <text>{{ item.value }}</text>
              </view>
            </view>
            <view v-if="filteredParts.length" class="outsource-part-list">
              <view v-for="part in filteredParts" :key="part.key" class="outsource-part-card">
                <view class="outsource-part-head">
                  <view>
                    <text>{{ part.partNo }}</text>
                    <text>{{ part.partName || '未命名零件' }}</text>
                  </view>
                  <text :class="['outsource-status', `tone-${statusTone(part.statusLabel)}`]">{{ part.statusLabel }}</text>
                </view>
                <view class="outsource-part-fields">
                  <view><text>规格</text><text>{{ part.spec || '-' }}</text></view>
                  <view><text>数量</text><text>{{ part.qty || '-' }} {{ part.unit }}</text></view>
                  <view class="wide"><text>工艺</text><text>{{ part.processes || '-' }}</text></view>
                  <view><text>核算价</text><text>{{ formatMoney(part.referenceAmount) }}</text></view>
                  <view><text>加工商报价</text><text>{{ formatMoney(part.supplierAmount) }}</text></view>
                </view>
              </view>
            </view>
            <view v-else class="outsource-detail-state">当前筛选下暂无零件明细。</view>
          </template>

          <template v-else>
            <view v-if="timeline.length" class="outsource-timeline">
              <view v-for="event in timeline" :key="event.key" class="outsource-timeline-item">
                <text class="outsource-timeline-dot"></text>
                <view>
                  <text>{{ event.label }}</text>
                  <text>{{ event.content || '流程状态已更新' }}</text>
                  <text>{{ formatFullTime(event.time) }}</text>
                </view>
              </view>
            </view>
            <view v-else class="outsource-detail-state">暂无流程记录。</view>
          </template>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { API_CODE_SUCCESS } from '../../pages/purchase/constants/app'
import { outsourceScopeApi } from '../../pages/purchase/api/purchase/outsourceScope'
import {
  buildOutsourceOrderCenterRows,
  filterOutsourceOrderRows,
  groupOutsourceOrderRows,
  normalizeOutsourceOrderDetail,
  outsourceOrderMetrics,
  outsourceStatusTone
} from '../../utils/outsourceOrderCenterDisplay'

const props = defineProps({
  roleKey: { type: String, default: 'purchase_user' }
})

const businessOptions = [
  { label: '全部业务', value: 'all' },
  { label: '待下单', value: 'pending_order' },
  { label: '已下单', value: 'ordered' },
  { label: '原料待发货', value: 'material_pending' },
  { label: '加工中', value: 'producing' },
  { label: '成品发货', value: 'shipping' }
]
const viewOptions = [
  { label: '全部', value: 'all' },
  { label: '进行中', value: 'active' },
  { label: '已归档', value: 'archived' }
]
const partFilterOptions = [
  { label: '全部', value: 'all' },
  { label: '未发货', value: 'not_shipped' },
  { label: '已发货', value: 'shipped' }
]

const queryDraft = ref('')
const query = ref('')
const businessType = ref('all')
const view = ref('all')
const loading = ref(false)
const error = ref('')
const sidebarTree = ref({ molds: [], stats: {} })
const traces = ref([])
const expandedMolds = ref({})
const expandedBatches = ref({})
const detailPopup = ref(null)
const selectedRow = ref(null)
const detail = ref(null)
const detailLoading = ref(false)
const detailError = ref('')
const detailTab = ref('parts')
const partFilter = ref('all')
const detailCache = new Map()

const allRows = computed(() => buildOutsourceOrderCenterRows(sidebarTree.value, traces.value))
const visibleRows = computed(() => filterOutsourceOrderRows(allRows.value, {
  businessType: businessType.value,
  view: view.value
}))
const groups = computed(() => groupOutsourceOrderRows(visibleRows.value))
const metrics = computed(() => outsourceOrderMetrics(visibleRows.value))
const selectedOrderLabel = computed(() => selectedRow.value?.orderLabel || '委外订单明细')
const selectedProjectNo = computed(() => selectedRow.value?.projectNo || '')
const selectedStatusLabel = computed(() => detail.value?.statusLabel || selectedRow.value?.statusLabel || '-')
const selectedProcessorName = computed(() => detail.value?.processorName || selectedRow.value?.supplierName || '待指定')
const selectedDeliveryDate = computed(() => detail.value?.deliveryDate || selectedRow.value?.deliveryDate || '-')
const detailParts = computed(() => Array.isArray(detail.value?.parts) ? detail.value.parts : [])
const filteredParts = computed(() => detailParts.value.filter((part) => {
  if (partFilter.value === 'all') return true
  const label = String(part.statusLabel || '')
  const shipped = !label.includes('原料') && /(已发货|部分发货|已交付|发货中)/.test(label)
  return partFilter.value === 'shipped' ? shipped : !shipped
}))
const pricingItems = computed(() => {
  const pricing = detail.value?.pricing || {}
  return [
    { label: '核算合计', value: formatMoney(pricing.referenceTotalAmount) },
    { label: '采购报价', value: formatMoney(pricing.ourQuoteAmount) },
    { label: '加工商报价', value: formatMoney(pricing.supplierQuoteTotalAmount) },
    { label: '成交价', value: formatMoney(pricing.finalDealAmount) }
  ].filter((item) => item.value !== '-')
})
const timeline = computed(() => {
  const events = Array.isArray(selectedRow.value?.trace?.events) ? selectedRow.value.trace.events : []
  return [...events].reverse().map((event, index) => ({
    key: String(event.id || `${event.step || event.stage || 'event'}:${event.occurredAt || event.occurred_at || index}`),
    label: String(event.label || event.status_label || '流程更新'),
    content: String(event.content || event.nextAction || event.next_action || event.blocker || ''),
    time: String(event.occurredAt || event.occurred_at || '')
  })).slice(0, 20)
})

function ensureFirstGroupExpanded() {
  const firstGroup = groups.value[0]
  if (!firstGroup) return
  if (expandedMolds.value[firstGroup.key] === undefined) {
    expandedMolds.value = { ...expandedMolds.value, [firstGroup.key]: true }
  }
  const firstBatch = firstGroup.batches[0]
  if (firstBatch && expandedBatches.value[firstBatch.key] === undefined) {
    expandedBatches.value = { ...expandedBatches.value, [firstBatch.key]: true }
  }
}

async function loadOrderCenter() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const [treeResult, traceResult] = await Promise.all([
      outsourceScopeApi.listOrderCenterTree({ roleKey: props.roleKey, state: 'all', keyword: query.value }),
      outsourceScopeApi.listFlowTraces({ q: query.value || null, limit: 80 })
    ])
    if (treeResult.code !== API_CODE_SUCCESS) throw new Error(treeResult.message || '委外订单树加载失败')
    if (traceResult.code !== API_CODE_SUCCESS) throw new Error(traceResult.message || '委外流程加载失败')
    sidebarTree.value = treeResult.data || { molds: [], stats: {} }
    traces.value = Array.isArray(traceResult.data) ? traceResult.data : []
    await nextTick()
    ensureFirstGroupExpanded()
  } catch (reason) {
    error.value = reason?.message || '委外订单中心加载失败'
  } finally {
    loading.value = false
  }
}

function applyQuery() {
  query.value = queryDraft.value.trim()
  expandedMolds.value = {}
  expandedBatches.value = {}
  loadOrderCenter()
}

function setView(value) {
  view.value = value
  if (value === 'archived') businessType.value = 'all'
  nextTick(ensureFirstGroupExpanded)
}

function toggleMold(key) {
  expandedMolds.value = { ...expandedMolds.value, [key]: !expandedMolds.value[key] }
}

function toggleBatch(key) {
  expandedBatches.value = { ...expandedBatches.value, [key]: !expandedBatches.value[key] }
}

async function openOrderDetail(row) {
  selectedRow.value = row
  detailTab.value = 'parts'
  partFilter.value = 'all'
  detailError.value = ''
  detail.value = detailCache.get(row.key) || null
  await nextTick()
  detailPopup.value?.open()
  if (detail.value) return
  detailLoading.value = true
  try {
    const result = await outsourceScopeApi.loadOrderCenterDetail(row)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '订单明细加载失败')
    const normalized = normalizeOutsourceOrderDetail(result.data, row)
    detailCache.set(row.key, normalized)
    if (selectedRow.value?.key === row.key) detail.value = normalized
  } catch (reason) {
    detailError.value = reason?.message || '订单明细加载失败'
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close()
}

function onDetailPopupChange(event) {
  if (!event?.show) {
    selectedRow.value = null
    detail.value = null
    detailError.value = ''
  }
}

function statusTone(label) {
  return outsourceStatusTone(label)
}

function formatMoney(value) {
  if (value === undefined || value === null || value === '') return '-'
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '-'
  return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function dateOf(value) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatShortTime(value) {
  const date = dateOf(value)
  if (!date) return '-'
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatFullTime(value) {
  const date = dateOf(value)
  if (!date) return '-'
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

onMounted(loadOrderCenter)
</script>

<style scoped>
.outsource-order-center {
  display: grid;
  gap: 14rpx;
  color: #0f172a;
}
.outsource-head {
  min-height: 64rpx;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}
.outsource-head > view {
  min-width: 0;
  display: grid;
  gap: 5rpx;
}
.outsource-title {
  font-size: 31rpx;
  line-height: 1.25;
  font-weight: 900;
}
.outsource-subtitle {
  color: #64748b;
  font-size: 20rpx;
  line-height: 1.45;
}
.outsource-refresh {
  width: 58rpx;
  height: 58rpx;
  flex: none;
  margin: 0;
  padding: 0;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.outsource-refresh::after { border: 0; }
.outsource-search {
  min-height: 70rpx;
  padding: 0 8rpx 0 18rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 14rpx;
  background: #fff;
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.outsource-search input {
  flex: 1;
  min-width: 0;
  height: 68rpx;
  font-size: 23rpx;
}
.outsource-search button,
.outsource-filter-row button,
.outsource-view-row button,
.outsource-summary button,
.outsource-group-head,
.outsource-batch-head,
.outsource-order-card,
.outsource-detail-head button,
.outsource-detail-tabs button,
.outsource-part-toolbar button,
.outsource-state button {
  margin: 0;
  border: 0;
  line-height: 1.2;
}
.outsource-search button::after,
.outsource-filter-row button::after,
.outsource-view-row button::after,
.outsource-summary button::after,
.outsource-group-head::after,
.outsource-batch-head::after,
.outsource-order-card::after,
.outsource-detail-head button::after,
.outsource-detail-tabs button::after,
.outsource-part-toolbar button::after,
.outsource-state button::after { border: 0; }
.outsource-search button {
  width: 86rpx;
  height: 54rpx;
  padding: 0;
  border-radius: 10rpx;
  background: #eaf2ff;
  color: #1d4ed8;
  font-size: 22rpx;
  font-weight: 800;
}
.outsource-filter-group {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.outsource-navigation {
  display: grid;
  gap: 10rpx;
  padding: 12rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 10rpx;
  background: #f8fafc;
}
.outsource-filter-group > text {
  flex: none;
  color: #64748b;
  font-size: 20rpx;
  font-weight: 700;
}
.outsource-filter-scroll { flex: 1; min-width: 0; white-space: nowrap; }
.outsource-filter-row {
  display: inline-flex;
  gap: 10rpx;
  padding-right: 18rpx;
}
.outsource-filter-row button,
.outsource-view-row button,
.outsource-part-toolbar button {
  width: auto;
  height: 54rpx;
  padding: 0 17rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 999rpx;
  background: #fff;
  color: #475569;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 21rpx;
  line-height: 1;
  vertical-align: middle;
}
.outsource-filter-row button.active,
.outsource-view-row button.active,
.outsource-part-toolbar button.active {
  border-color: #91c3b3;
  background: #eaf6f1;
  color: #24594d;
  font-weight: 800;
}
.outsource-view-row { flex: 1; display: flex; gap: 10rpx; }
.outsource-view-row button { flex: 1; border-radius: 10rpx; }
.outsource-status-filter-group { padding-top: 2rpx; }
.outsource-view-row button.active {
  border-color: #bfdbfe;
  background: #eff6ff;
  color: #1d4ed8;
}
.outsource-summary {
  min-height: 74rpx;
  padding: 10rpx 12rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 13rpx;
  background: #f8fafc;
  display: flex;
  align-items: center;
  gap: 9rpx;
}
.outsource-summary > view {
  min-width: 0;
  flex: 1;
  padding: 10rpx 12rpx;
  border: 1rpx solid #dbe4ef;
  border-radius: 9rpx;
  background: #fff;
  display: grid;
  gap: 3rpx;
}
.outsource-summary > view text:first-child { color: #64748b; font-size: 19rpx; }
.outsource-summary > view text:last-child { font-size: 28rpx; line-height: 1.15; font-weight: 900; }
.outsource-state {
  padding: 34rpx 22rpx;
  border: 1rpx dashed #cbd5e1;
  border-radius: 14rpx;
  background: #fff;
  color: #64748b;
  font-size: 23rpx;
  text-align: center;
}
.outsource-state.error { border-color: #fecaca; background: #fff1f2; color: #b91c1c; }
.outsource-state button { width: auto; margin: 16rpx auto 0; padding: 10rpx 18rpx; border-radius: 999rpx; color: #1d4ed8; font-size: 21rpx; }
.outsource-groups { display: grid; gap: 12rpx; }
.outsource-mold {
  overflow: hidden;
  border: 1rpx solid #d6e0ea;
  border-radius: 15rpx;
  background: #fff;
  box-shadow: 0 3rpx 12rpx rgba(15, 23, 42, .035);
}
.outsource-group-head,
.outsource-batch-head {
  width: 100%;
  padding: 16rpx 18rpx;
  background: #fff;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 10rpx;
  text-align: left;
}
.outsource-group-head > view { display: grid; gap: 4rpx; }
.outsource-group-head > view text:first-child { font-size: 28rpx; font-weight: 900; }
.outsource-group-head > view text:last-child { color: #64748b; font-size: 20rpx; }
.outsource-group-head > text:last-child,
.outsource-batch-head > text:last-child {
  padding: 5rpx 11rpx;
  border-radius: 999rpx;
  background: #eaf2ff;
  color: #2563eb;
  font-size: 20rpx;
  font-weight: 800;
}
.outsource-batches { padding: 10rpx; border-top: 1rpx solid #e2e8f0; background: #f4f7fb; display: grid; gap: 10rpx; }
.outsource-batch { overflow: hidden; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; }
.outsource-batch-head { padding: 14rpx 16rpx; background: #f8fafc; }
.outsource-batch-head > view { min-width: 0; display: grid; gap: 3rpx; }
.outsource-batch-head > view text:first-child { overflow: hidden; font-size: 23rpx; font-weight: 900; text-overflow: ellipsis; white-space: nowrap; }
.outsource-batch-head > view text:last-child { overflow: hidden; color: #64748b; font-size: 18rpx; text-overflow: ellipsis; white-space: nowrap; }
.outsource-orders { padding: 10rpx; border-top: 1rpx solid #e2e8f0; display: grid; gap: 10rpx; }
.outsource-order-card {
  width: 100%;
  min-height: 116rpx;
  padding: 14rpx;
  border: 1rpx solid #d7e0ea;
  border-radius: 8rpx;
  background: #fff;
  display: grid;
  grid-template-columns: 54rpx minmax(0, 1fr) auto;
  align-items: center;
  gap: 12rpx;
  text-align: left;
  box-sizing: border-box;
}
.outsource-order-card:active { background: #f5faf7; border-color: #8fb9a8; }
.outsource-order-icon {
  width: 50rpx;
  height: 50rpx;
  border: 1rpx solid #bdd8cd;
  border-radius: 8rpx;
  background: #eef7f3;
  display: flex;
  align-items: center;
  justify-content: center;
}
.outsource-order-main,
.outsource-order-side,
.outsource-order-type { min-width: 0; }
.outsource-order-main { display: grid; gap: 7rpx; }
.outsource-order-title { display: flex; align-items: center; gap: 7rpx; min-width: 0; white-space: nowrap; }
.outsource-order-title text:first-child { flex: none; color: #64748b; font-size: 19rpx; font-weight: 700; }
.outsource-order-title text:nth-child(2) { overflow: hidden; color: #0f172a; font-size: 24rpx; font-weight: 900; text-overflow: ellipsis; white-space: nowrap; }
.outsource-order-title .outsource-status { flex: none; }
.outsource-order-meta { display: flex; align-items: center; gap: 10rpx; overflow: hidden; color: #64748b; font-size: 19rpx; white-space: nowrap; }
.outsource-order-meta text { overflow: hidden; text-overflow: ellipsis; }
.outsource-order-meta text + text::before { content: '·'; margin-right: 10rpx; color: #a0acb8; }
.outsource-order-side { display: grid; justify-items: end; gap: 4rpx; overflow: hidden; color: #2f705b; font-size: 18rpx; white-space: nowrap; }
.outsource-order-type { display: flex; align-items: baseline; gap: 5rpx; overflow: hidden; }
.outsource-order-type text:first-child { flex: none; color: #64748b; font-size: 18rpx; }
.outsource-order-type text:last-child { overflow: hidden; color: #2f705b; font-size: 20rpx; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }

@media (min-width: 600px) {
  .outsource-order-card { grid-template-columns: 54rpx minmax(280rpx, 1fr) auto; }
}
.outsource-status {
  flex: none;
  max-width: 180rpx;
  padding: 6rpx 11rpx;
  overflow: hidden;
  border-radius: 999rpx;
  font-size: 19rpx;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tone-info { background: #eff6ff; color: #1d4ed8; }
.tone-success { background: #ecfdf5; color: #047857; }
.tone-warning { background: #fff7ed; color: #c2410c; }
.tone-danger { background: #fff1f2; color: #be123c; }
.outsource-project-line {
  display: block;
  margin-top: 11rpx;
  overflow: hidden;
  color: #64748b;
  font-size: 20rpx;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.outsource-order-foot text:first-child { color: #285e4e; font-weight: 800; }
.outsource-order-foot text:last-child { color: #2563eb; font-weight: 800; }
.outsource-detail-sheet {
  width: 100vw;
  height: 88vh;
  overflow: hidden;
  border-radius: 26rpx 26rpx 0 0;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
}
.outsource-detail-head {
  padding: 22rpx 24rpx 16rpx;
  border-bottom: 1rpx solid #e2e8f0;
  background: #fff;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16rpx;
}
.outsource-detail-head > view { min-width: 0; display: grid; gap: 5rpx; }
.outsource-detail-head > view text:first-child { font-size: 29rpx; font-weight: 900; word-break: break-all; }
.outsource-detail-head > view text:last-child { color: #64748b; font-size: 20rpx; }
.outsource-detail-head button { width: 52rpx; height: 52rpx; padding: 0; background: #f1f5f9; border-radius: 50%; }
.outsource-detail-summary {
  padding: 14rpx 22rpx;
  border-bottom: 1rpx solid #e2e8f0;
  background: #fff;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9rpx;
}
.outsource-detail-summary view { min-width: 0; padding: 11rpx 12rpx; border-radius: 9rpx; background: #f8fafc; display: grid; gap: 4rpx; }
.outsource-detail-summary text:first-child { color: #64748b; font-size: 18rpx; }
.outsource-detail-summary text:last-child { overflow: hidden; font-size: 21rpx; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
.outsource-detail-tabs { padding: 12rpx 22rpx 0; background: #fff; display: flex; gap: 8rpx; }
.outsource-detail-tabs button { flex: 1; height: 58rpx; padding: 0; border-radius: 10rpx 10rpx 0 0; background: transparent; color: #64748b; font-size: 22rpx; }
.outsource-detail-tabs button.active { border-bottom: 4rpx solid #2563eb; color: #1d4ed8; font-weight: 900; }
.outsource-part-toolbar { padding: 12rpx 22rpx; border-top: 1rpx solid #eef2f7; background: #fff; display: flex; align-items: center; gap: 8rpx; }
.outsource-part-toolbar button { height: 48rpx; padding: 0 13rpx; font-size: 19rpx; }
.outsource-part-toolbar > text { margin-left: auto; color: #64748b; font-size: 19rpx; }
.outsource-detail-scroll { flex: 1; min-height: 0; box-sizing: border-box; }
.outsource-detail-state { margin: 22rpx; padding: 32rpx 20rpx; border: 1rpx dashed #cbd5e1; border-radius: 12rpx; color: #64748b; font-size: 22rpx; text-align: center; }
.outsource-detail-state.error { border-color: #fecaca; background: #fff1f2; color: #b91c1c; }
.outsource-price-summary { padding: 18rpx 22rpx 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; }
.outsource-price-summary view { padding: 13rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; display: grid; gap: 4rpx; }
.outsource-price-summary text:first-child { color: #64748b; font-size: 18rpx; }
.outsource-price-summary text:last-child { font-size: 22rpx; font-weight: 900; }
.outsource-part-list { padding: 18rpx 22rpx calc(28rpx + env(safe-area-inset-bottom)); display: grid; gap: 13rpx; }
.outsource-part-card { padding: 17rpx; border: 1rpx solid #dbe4ef; border-radius: 13rpx; background: #fff; }
.outsource-part-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.outsource-part-head > view { min-width: 0; display: grid; gap: 4rpx; }
.outsource-part-head > view text:first-child { font-size: 24rpx; font-weight: 900; word-break: break-all; }
.outsource-part-head > view text:last-child { color: #64748b; font-size: 20rpx; }
.outsource-part-fields { margin-top: 14rpx; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9rpx; }
.outsource-part-fields view { min-width: 0; padding: 10rpx 11rpx; border-radius: 8rpx; background: #f8fafc; display: grid; gap: 4rpx; }
.outsource-part-fields view.wide { grid-column: 1 / -1; }
.outsource-part-fields text:first-child { color: #64748b; font-size: 18rpx; }
.outsource-part-fields text:last-child { font-size: 20rpx; font-weight: 800; word-break: break-word; }
.outsource-timeline { padding: 22rpx 26rpx calc(30rpx + env(safe-area-inset-bottom)); display: grid; }
.outsource-timeline-item { position: relative; display: grid; grid-template-columns: 22rpx minmax(0, 1fr); gap: 13rpx; padding-bottom: 24rpx; }
.outsource-timeline-item:not(:last-child)::before { content: ''; position: absolute; top: 17rpx; bottom: -4rpx; left: 8rpx; width: 2rpx; background: #cbd5e1; }
.outsource-timeline-dot { position: relative; z-index: 1; width: 18rpx; height: 18rpx; margin-top: 5rpx; border-radius: 50%; background: #3f7866; box-shadow: 0 0 0 6rpx #eaf6f1; }
.outsource-timeline-item > view { padding: 0 0 17rpx; border-bottom: 1rpx solid #e2e8f0; display: grid; gap: 7rpx; }
.outsource-timeline-item > view text:first-child { font-size: 23rpx; font-weight: 900; }
.outsource-timeline-item > view text:nth-child(2) { color: #475569; font-size: 21rpx; line-height: 1.5; }
.outsource-timeline-item > view text:last-child { color: #94a3b8; font-size: 18rpx; }
</style>
