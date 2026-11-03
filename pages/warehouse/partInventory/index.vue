<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="pagingRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多数据了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">零件库存</text>
              <text class="page-subtitle">成品 / 半成品 / 闲置 / 车间临时库合并入口，口径与 ERP 零件库存一致</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <scroll-view scroll-x class="type-tabs" :show-scrollbar="false">
            <view
              v-for="tab in typeTabs"
              :key="tab.key"
              :class="['type-tab', activeType === tab.key ? 'active' : '']"
              @click="switchType(tab.key)"
            >{{ tab.label }}</view>
          </scroll-view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              :placeholder="searchPlaceholder"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="reloadList"
              @clear="reloadList"
            />
          </view>

          <view v-if="isAllTab && allTabHint" class="all-hint">{{ allTabHint }}</view>
        </view>
      </template>

      <view v-if="rows.length" class="list">
        <view v-for="row in rows" :key="row.rowKey" class="inventory-card">
          <view class="card-head">
            <view class="title-wrap">
              <text class="part-title">{{ row.partNo || '未编号' }} · {{ row.partName || '未命名' }}</text>
              <text class="mold-text">模具 {{ row.moldNo || '-' }}</text>
            </view>
            <text class="type-tag" :class="row.typeKey">{{ row.inventoryTypeLabel }}</text>
          </view>

          <view class="qty-row">
            <text class="qty-value">{{ formatQuantity(row.quantity) }}</text>
            <text class="qty-unit">{{ row.unit || '件' }}</text>
            <text class="status-chip">{{ row.statusLabel || '-' }}</text>
          </view>

          <view class="meta-row">
            <text class="meta-item">仓库 {{ row.warehouseName || '-' }}</text>
            <text v-if="row.inventoryNo" class="meta-item">库存号 {{ row.inventoryNo }}</text>
          </view>
          <view v-if="row.completedOperationText" class="meta-row">
            <text class="meta-item">已完成工序 {{ row.completedOperationText }}</text>
          </view>
          <view class="meta-row">
            <text class="meta-item">{{ row.sourceText || '来源 -' }}</text>
            <text v-if="row.timeText" class="meta-item">{{ row.timeText }}</text>
          </view>
        </view>
      </view>

      <view v-else-if="!loading" class="state-card">
        <text class="state-title">{{ emptyText }}</text>
        <text class="state-desc">切换库存类型或更换关键字后重试</text>
      </view>
    </z-paging>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { partInventoryApi } from '../api/warehouse/partInventory'
import { scrapInventoryApi } from '../api/warehouse/scrapInventory'
import { workshopVirtualApi } from '../api/warehouse/workshopVirtual'

const PAGE_SIZE = 20
const ALL_TAB_PAGE_SIZE = 20
// 四类库存来自三张不同的表，权限各不相同：命中任意一类即可进入，页签按权限裁剪
const ACCESS_PERMISSIONS = [
  'warehouse:partInventory:list',
  'material:scrap:list',
  'warehouse:workshopVirtual:list'
]

const toast = useToast()
const paging = ref(null)
const initialized = ref(false)
const loading = ref(false)
const rows = ref([])
const pagingRows = ref([])
const total = ref(0)
const keyword = ref('')
const activeType = ref('')
const allTabHint = ref('')

const TYPE_OPTIONS = [
  { key: '', label: '全部', permissions: ACCESS_PERMISSIONS },
  { key: 'finished', label: '成品', permissions: ['warehouse:partInventory:list'] },
  { key: 'semi_finished', label: '半成品', permissions: ['warehouse:partInventory:list'] },
  { key: 'idle', label: '闲置', permissions: ['material:scrap:list'] },
  { key: 'workshop', label: '车间临时库', permissions: ['warehouse:workshopVirtual:list'] }
]

const TYPE_LABELS = {
  finished: '成品',
  semi_finished: '半成品',
  idle: '闲置',
  workshop: '车间临时库'
}

const typeTabs = computed(() => TYPE_OPTIONS.filter((item) => hasAnyPermission(item.permissions)))
const isAllTab = computed(() => activeType.value === '')

const searchPlaceholder = computed(() => {
  if (activeType.value === 'idle') return '搜索闲置单号 / 物料关键字'
  if (activeType.value === 'workshop') return '搜索库存号 / 工单号 / 零件编号'
  return '搜索模具 / 零件 / 发货单 / 来源单'
})

const emptyText = computed(() => {
  if (activeType.value) return `暂无${TYPE_LABELS[activeType.value] || ''}库存`
  return '暂无零件库存'
})

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function formatQuantity(value) {
  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) return '-'
  if (Number.isInteger(numberValue)) return String(numberValue)
  return numberValue.toFixed(3).replace(/\.?0+$/, '')
}

function dateTimeText(value) {
  const text = trimText(value)
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 16)
}

/** 关键字按前缀猜字段，沿用成品/半成品/闲置/车间库各页原有规则 */
function buildPartQuery(pageNo, pageSize, inventoryType) {
  const query = { pageNum: pageNo, pageSize }
  if (inventoryType) query.inventoryType = inventoryType
  const text = trimText(keyword.value)
  if (text) {
    if (/^(FH|DO|DELIVERY|SHIP|RK|INB)/i.test(text)) query.deliveryNo = text
    else if (/^(PO|WO|SC|CG|WW|OUT|MO)/i.test(text)) query.sourceNo = text
    else if (/^[A-Z]{1,4}[-_]?\d{1,4}[A-Z]?$/i.test(text)) query.partNo = text
    else query.partName = text
  }
  return query
}

function buildScrapQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    if (/^(SCRAP|XP|XZ|IDLE)/i.test(text)) query.scrapNo = text
    else query.materialKeyword = text
  }
  return query
}

function buildWorkshopQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    if (/^(VI|VIR|INV|KC)/i.test(text)) query.inventoryNo = text
    else if (/^(WO|GD|MO)/i.test(text)) query.workOrderNo = text
    else query.partNo = text
  }
  return query
}

function pickRows(response) {
  return response?.rows || response?.data?.rows || []
}

function pickTotal(response, fallback) {
  const value = Number(response?.total ?? response?.data?.total)
  return Number.isFinite(value) ? value : fallback
}

function normalizeRow(row = {}, typeKey = '') {
  const key = typeKey || trimText(row.inventoryType ?? row.inventory_type)
  return {
    ...row,
    rowKey: `${key}:${row.id ?? row.inventoryNo ?? row.partNo ?? Math.random()}`,
    typeKey: TYPE_LABELS[key] ? key : 'workshop',
    inventoryTypeLabel: row.inventoryTypeLabel ?? row.inventory_type_label ?? TYPE_LABELS[key] ?? '-',
    inventoryNo: row.inventoryNo ?? row.inventory_no,
    warehouseName: row.warehouseName ?? row.warehouse_name,
    moldNo: row.moldNo ?? row.mold_no,
    partNo: row.partNo ?? row.part_no,
    partName: row.partName ?? row.part_name,
    quantity: row.availableQuantity ?? row.available_quantity ?? row.quantity,
    unit: row.unit,
    statusLabel: row.statusLabel ?? row.status_label,
    completedOperationText: row.completedOperationText ?? row.completed_operation_text,
    sourceText: [
      row.sourceTypeLabel ?? row.source_type_label,
      row.sourceNo ?? row.source_no ?? row.deliveryNo ?? row.delivery_no ?? row.scrapNo ?? row.scrap_no
    ].filter(Boolean).join(' ') || '来源 -',
    timeText: dateTimeText(row.createdAt ?? row.created_at)
  }
}

/** 全部页签：三张表各取首页合并展示（跨表无法服务端分页） */
async function loadAllSources() {
  const requests = []
  if (hasAnyPermission(['warehouse:partInventory:list'])) {
    requests.push(
      partInventoryApi.list(buildPartQuery(1, ALL_TAB_PAGE_SIZE, '')).then((res) => ({
        key: 'part',
        rows: pickRows(res),
        total: pickTotal(res, pickRows(res).length)
      }))
    )
  }
  if (hasAnyPermission(['material:scrap:list'])) {
    requests.push(
      scrapInventoryApi.list(buildScrapQuery(1, ALL_TAB_PAGE_SIZE)).then((res) => ({
        key: 'idle',
        rows: pickRows(res),
        total: pickTotal(res, pickRows(res).length)
      }))
    )
  }
  if (hasAnyPermission(['warehouse:workshopVirtual:list'])) {
    requests.push(
      workshopVirtualApi.list(buildWorkshopQuery(1, ALL_TAB_PAGE_SIZE)).then((res) => ({
        key: 'workshop',
        rows: pickRows(res),
        total: pickTotal(res, pickRows(res).length)
      }))
    )
  }
  const results = await Promise.allSettled(requests)
  const merged = []
  const summary = []
  let sum = 0
  results.forEach((item) => {
    if (item.status !== 'fulfilled') return
    const payload = item.value
    sum += payload.total
    summary.push(`${payload.key === 'part' ? '成品/半成品' : payload.key === 'idle' ? '闲置' : '车间库'} ${payload.total}`)
    payload.rows.forEach((row) => {
      // partInventory 未传类型时同时包含成品与半成品，按行上的类型区分
      const typeKey = payload.key === 'part'
        ? trimText(row.inventoryType ?? row.inventory_type) || 'finished'
        : payload.key
      merged.push(normalizeRow(row, typeKey))
    })
  })
  allTabHint.value = summary.length
    ? `全库合计：${summary.join(' · ')}；当前合并展示各库前 ${ALL_TAB_PAGE_SIZE} 条，切换页签可查看完整分页`
    : ''
  merged.sort((left, right) => String(right.timeText || '').localeCompare(String(left.timeText || '')))
  return { rows: merged, total: sum }
}

async function loadSingleSource(pageNo, pageSize) {
  const type = activeType.value
  let response
  if (type === 'idle') {
    response = await scrapInventoryApi.list(buildScrapQuery(pageNo, pageSize))
  } else if (type === 'workshop') {
    response = await workshopVirtualApi.list(buildWorkshopQuery(pageNo, pageSize))
  } else {
    response = await partInventoryApi.list(buildPartQuery(pageNo, pageSize, type))
  }
  const list = pickRows(response).map((row) => normalizeRow(row, type))
  return { rows: list, total: pickTotal(response, list.length) }
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    paging.value?.complete([])
    return
  }
  loading.value = true
  try {
    if (isAllTab.value) {
      const payload = await loadAllSources()
      rows.value = payload.rows
      total.value = payload.total
      pagingRows.value = rows.value
      // 合并视图不做跨表翻页：按已合并条数收口，避免重复加载
      paging.value?.completeByTotal?.(payload.rows, payload.rows.length)
      return
    }
    const payload = await loadSingleSource(pageNo, pageSize)
    total.value = payload.total
    rows.value = pageNo === 1 ? payload.rows : rows.value.concat(payload.rows)
    pagingRows.value = rows.value
    paging.value?.completeByTotal?.(payload.rows, payload.total)
  } catch (error) {
    console.error('加载零件库存失败', error)
    toast.showToast(error?.message || '加载零件库存失败')
    paging.value?.complete(false)
  } finally {
    loading.value = false
  }
}

function reloadList() {
  rows.value = []
  allTabHint.value = ''
  paging.value?.reload()
}

function switchType(key) {
  if (activeType.value === key) return
  activeType.value = key
  reloadList()
}

async function initPage() {
  const allowed = await authGuard(ACCESS_PERMISSIONS)
  if (!allowed) return
  initialized.value = true
  const available = typeTabs.value
  activeType.value = available.length > 1 ? '' : (available[0]?.key || '')
  reloadList()
}

onLoad(initPage)
</script>

<style scoped>
.page {
  height: calc(100vh - var(--window-top));
  background: var(--app-bg);
}
.page-paging {
  height: 100%;
}
.top-panel {
  padding: 20rpx 24rpx 12rpx;
}
.summary-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22rpx 24rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 22rpx;
  background: var(--app-surface);
  box-shadow: var(--app-shadow);
}
.summary-main {
  flex: 1;
  min-width: 0;
}
.page-title {
  display: block;
  font-size: 32rpx;
  font-weight: 800;
  color: var(--app-text);
}
.page-subtitle {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--app-text-muted);
}
.summary-badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10rpx 18rpx;
  border-radius: 16rpx;
  background: var(--app-primary-soft);
}
.summary-badge text:first-child {
  font-size: 34rpx;
  font-weight: 800;
  color: var(--app-primary);
}
.summary-badge text:last-child {
  font-size: 20rpx;
  color: var(--app-primary);
}
.type-tabs {
  display: flex;
  white-space: nowrap;
  margin-top: 16rpx;
}
.type-tab {
  display: inline-block;
  flex-shrink: 0;
  margin-right: 12rpx;
  padding: 10rpx 24rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 999rpx;
  background: var(--app-surface);
  font-size: 24rpx;
  color: var(--app-text-muted);
}
.type-tab.active {
  border-color: var(--app-primary);
  background: var(--app-primary-soft);
  color: var(--app-primary);
  font-weight: 700;
}
.query-toolbar {
  margin-top: 14rpx;
}
.search-bar {
  width: 100%;
}
.all-hint {
  margin-top: 12rpx;
  padding: 12rpx 16rpx;
  border-radius: 14rpx;
  background: #fff8e6;
  font-size: 21rpx;
  line-height: 1.5;
  color: #a16207;
}
.list {
  padding: 4rpx 24rpx 24rpx;
}
.inventory-card {
  margin-bottom: 16rpx;
  padding: 20rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 20rpx;
  background: var(--app-surface);
  box-shadow: var(--app-shadow);
}
.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12rpx;
}
.title-wrap {
  flex: 1;
  min-width: 0;
}
.part-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: var(--app-text);
}
.mold-text {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.type-tag {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: 10rpx;
  font-size: 21rpx;
}
.type-tag.finished {
  background: #e8f7ee;
  color: #16a34a;
}
.type-tag.semi_finished {
  background: #eef6ff;
  color: #2f7df6;
}
.type-tag.idle {
  background: #fff7e6;
  color: #d97706;
}
.type-tag.workshop {
  background: #f5f3ff;
  color: #7c3aed;
}
.qty-row {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
  margin-top: 14rpx;
}
.qty-value {
  font-size: 36rpx;
  font-weight: 800;
  color: var(--app-text);
}
.qty-unit {
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.status-chip {
  margin-left: auto;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  background: var(--app-surface-soft);
  font-size: 21rpx;
  color: var(--app-text-muted);
}
.meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx 20rpx;
  margin-top: 8rpx;
}
.meta-item {
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.state-card {
  margin: 40rpx 24rpx;
  padding: 60rpx 24rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 20rpx;
  background: var(--app-surface);
  text-align: center;
}
.state-title {
  display: block;
  font-size: 27rpx;
  color: var(--app-text);
}
.state-desc {
  display: block;
  margin-top: 10rpx;
  font-size: 23rpx;
  color: var(--app-text-muted);
}
</style>
