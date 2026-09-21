<template>
  <view class="summary-panel">
    <view class="panel-head">
      <view><text>采购工作台</text><text>按模具项目加载，详情按需读取</text></view>
      <button class="app-refresh-button" :disabled="loading" @click="refresh"><uni-icons type="refreshempty" size="17" color="#344054" /><text>刷新</text></button>
    </view>
    <purchase-todo-metrics :summary="summary" />
    <view class="search">
      <uni-icons type="search" size="17" color="#667085" />
      <input v-model="keywordDraft" confirm-type="search" placeholder="搜索模具号、申请单或采购订单" @confirm="applySearch" />
      <button v-if="keywordDraft" @click="clearSearch"><uni-icons type="closeempty" size="16" color="#667085" /></button>
    </view>
    <view v-if="error && !projects.length" class="state error"><text>{{ error }}</text><button @click="refresh">重新加载</button></view>
    <view v-else-if="loading && !projects.length" class="state">正在加载项目摘要...</view>
    <view v-else-if="!projects.length" class="state">当前没有符合条件的采购项目</view>
    <view v-else class="projects">
      <purchase-todo-project-row
        v-for="project in projects"
        :key="project.projectKey"
        :project="project"
        :expanded="expandedProjectKey === project.projectKey"
        :resource="designOrdersByProject[project.projectKey]"
        :expanded-design-order-key="expandedProjectKey === project.projectKey ? expandedDesignOrderKey : ''"
        :orders-by-design-order="ordersByDesignOrder"
        @toggle="toggleProject"
        @retry="loadDesignOrders($event, true)"
        @toggle-design-order="toggleDesignOrder"
        @retry-design-order="loadOrders($event.project, $event.designOrder, true)"
        @open-order="openOrder"
      />
    </view>
    <text v-if="error && projects.length" class="refresh-warning">{{ error }}，已保留当前列表。</text>
    <button v-if="page.hasMore" class="load-more" :disabled="loadingMore" @click="loadMore">{{ loadingMore ? '正在加载...' : '加载更多项目' }}</button>

    <view v-if="selectedOrder" class="sheet-layer" @touchmove.stop.prevent>
      <view class="mask" @click="closeOrder"></view>
      <view class="sheet-content">
        <purchase-todo-detail-sheet :key="selectedOrder.purchaseOrderKey" :order="selectedOrder" :role-key="roleKey" :cache="detailCache" @close="closeOrder" @claimed="handleOrderClaimed" />
      </view>
    </view>
  </view>
</template>

<script setup>
import { onUnmounted, ref } from 'vue'
import { API_CODE_SUCCESS } from '@/constants/app'
import { purchaseAiWorkbenchApi } from '@/api/purchase/aiWorkbench'
import { normalizeDesignOrdersResponse, normalizeOrdersResponse, normalizeSummaryResponse } from '@/utils/purchase/purchaseWorkbenchContract.js'
import { beginResourceRequest, createNodeResource, mergeProjects, rejectResourceRequest, resolveResourceRequest } from '@/utils/purchase/purchaseWorkbenchState.js'
import { createPurchaseWorkbenchCache } from '@/utils/purchase/purchaseWorkbenchCache.js'
import PurchaseTodoMetrics from './PurchaseTodoMetrics.vue'
import PurchaseTodoProjectRow from './PurchaseTodoProjectRow.vue'
import PurchaseTodoDetailSheet from './PurchaseTodoDetailSheet.vue'

const props = defineProps({
  roleKey: { type: String, default: '' },
  pollInterval: { type: Number, default: 45000 }
})
const summary = ref({})
const projects = ref([])
const page = ref({ pageNum: 1, pageSize: 20, total: 0, hasMore: false })
const keywordDraft = ref('')
const keyword = ref('')
const version = ref('')
const loading = ref(false)
const loadingMore = ref(false)
const error = ref('')
const expandedProjectKey = ref('')
const expandedDesignOrderKey = ref('')
const designOrdersByProject = ref({})
const ordersByDesignOrder = ref({})
const selectedOrder = ref(null)
const detailCache = createPurchaseWorkbenchCache({ maxEntries: 5, ttl: 120000 })
let requestId = 0
let timer = null
let failureCount = 0

function requestOptions() { return { activeRoleKey: props.roleKey, timeout: 30000 } }
function params(pageNum = 1) {
  return { view: 'summary', pageNum, pageSize: 20, todoOnly: true, keyword: keyword.value || undefined }
}
async function loadSummary({ append = false, polling = false } = {}) {
  if (loading.value || loadingMore.value) return
  const currentRequestId = ++requestId
  if (append) loadingMore.value = true
  else if (!polling) loading.value = true
  error.value = ''
  try {
    const response = await purchaseAiWorkbenchApi.listPurchaseTodoContext(params(append ? page.value.pageNum + 1 : 1), requestOptions())
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '采购工作台摘要读取失败')
    if (currentRequestId !== requestId) return
    const normalized = normalizeSummaryResponse(response.data)
    if (!append && !polling) {
      projects.value = []
    }
    if (polling && normalized.version && normalized.version === version.value) return
    summary.value = normalized.summary
    projects.value = mergeProjects(projects.value, normalized.projects, append || polling)
    page.value = append ? normalized.page : { ...normalized.page }
    version.value = normalized.version
    failureCount = 0
  } catch (loadError) {
    failureCount += 1
    error.value = loadError?.message || '采购工作台摘要读取失败'
  } finally {
    if (currentRequestId === requestId) {
      loading.value = false
      loadingMore.value = false
    }
    schedulePoll()
  }
}
async function loadDesignOrders(project, force = false) {
  const key = project.projectKey
  const current = designOrdersByProject.value[key] || createNodeResource()
  if (current.loading || (!force && current.loaded)) return
  const pending = beginResourceRequest(current)
  designOrdersByProject.value = { ...designOrdersByProject.value, [key]: pending }
  try {
    const response = await purchaseAiWorkbenchApi.listPurchaseTodoContext({ view: 'design-orders', projectKey: key, todoOnly: true, keyword: keyword.value || undefined }, requestOptions())
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '采购申请摘要读取失败')
    const rows = normalizeDesignOrdersResponse(response.data).designOrders
    designOrdersByProject.value = { ...designOrdersByProject.value, [key]: resolveResourceRequest(designOrdersByProject.value[key], pending.requestId, rows) }
  } catch (loadError) {
    designOrdersByProject.value = { ...designOrdersByProject.value, [key]: rejectResourceRequest(designOrdersByProject.value[key], pending.requestId, loadError) }
  }
}
async function loadOrders(project, designOrder, force = false) {
  const key = designOrder.designOrderKey
  const current = ordersByDesignOrder.value[key] || createNodeResource()
  if (current.loading || (!force && current.loaded)) return
  const pending = beginResourceRequest(current)
  ordersByDesignOrder.value = { ...ordersByDesignOrder.value, [key]: pending }
  try {
    const response = await purchaseAiWorkbenchApi.listPurchaseTodoContext({ view: 'orders', projectKey: project.projectKey, designOrderKey: key, todoOnly: true, keyword: keyword.value || undefined }, requestOptions())
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '采购订单摘要读取失败')
    const rows = normalizeOrdersResponse(response.data).orders
    ordersByDesignOrder.value = { ...ordersByDesignOrder.value, [key]: resolveResourceRequest(ordersByDesignOrder.value[key], pending.requestId, rows) }
  } catch (loadError) {
    ordersByDesignOrder.value = { ...ordersByDesignOrder.value, [key]: rejectResourceRequest(ordersByDesignOrder.value[key], pending.requestId, loadError) }
  }
}
function toggleProject(project) {
  expandedProjectKey.value = expandedProjectKey.value === project.projectKey ? '' : project.projectKey
  expandedDesignOrderKey.value = ''
  if (expandedProjectKey.value) void loadDesignOrders(project)
}
function toggleDesignOrder({ project, designOrder }) {
  expandedDesignOrderKey.value = expandedDesignOrderKey.value === designOrder.designOrderKey ? '' : designOrder.designOrderKey
  if (expandedDesignOrderKey.value) void loadOrders(project, designOrder)
}
function openOrder(order) {
  selectedOrder.value = order
  detailCache.ensure(order.purchaseOrderId || order.requestId || order.requestNo || order.purchaseOrderKey || order.purchaseOrderNo)
}
function closeOrder() { selectedOrder.value = null; detailCache.releaseLargeData() }
async function handleOrderClaimed() {
  // Keep the popup open so the user can continue viewing the request details,
  // while refreshing the tree moves the item to its new status.
  await loadSummary()
}
function clearChildren() {
  expandedProjectKey.value = ''
  expandedDesignOrderKey.value = ''
  designOrdersByProject.value = {}
  ordersByDesignOrder.value = {}
  detailCache.clear()
}
function applySearch() { keyword.value = keywordDraft.value.trim(); clearChildren(); void loadSummary() }
function clearSearch() { keywordDraft.value = ''; keyword.value = ''; clearChildren(); void loadSummary() }
function loadMore() { void loadSummary({ append: true }) }
function refresh() { failureCount = 0; void loadSummary() }
function schedulePoll() {
  stopPolling()
  const base = Math.min(Math.max(Number(props.pollInterval) || 45000, 30000), 60000)
  const delay = Math.min(base * (2 ** Math.min(failureCount, 2)), 180000)
  timer = setTimeout(() => void loadSummary({ polling: true }), delay)
}
function startPolling() { void loadSummary({ polling: projects.value.length > 0 }) }
function stopPolling() { if (timer) clearTimeout(timer); timer = null }

onUnmounted(() => { stopPolling(); detailCache.clear(); requestId += 1 })
defineExpose({ refresh, startPolling, stopPolling })
void loadSummary()
</script>

<style scoped>
.summary-panel{display:grid;gap:14rpx}.panel-head{display:flex;align-items:center;justify-content:space-between}.panel-head>view{display:grid;gap:4rpx}.panel-head text:first-child{font-size:28rpx;font-weight:850;color:#172033}.panel-head text:last-child{font-size:20rpx;color:#667085}.panel-head button{width:58rpx;height:58rpx;margin:0;padding:0;border:1rpx solid #d0d5dd;border-radius:8rpx;background:#fff;display:flex;align-items:center;justify-content:center}.search{height:70rpx;padding:0 14rpx;border:1rpx solid #d0d5dd;border-radius:8rpx;background:#fff;display:flex;align-items:center;gap:10rpx}.search input{min-width:0;flex:1;font-size:22rpx}.search button{width:48rpx;height:48rpx;margin:0;padding:0;border:0;background:transparent;display:flex;align-items:center;justify-content:center}.projects{display:grid;gap:12rpx}.state{padding:24rpx;border:1rpx dashed #cbd5e1;border-radius:8rpx;background:#fff;color:#667085;display:grid;gap:12rpx}.state.error{color:#b42318}.state button{width:auto;margin:0;padding:0 18rpx;height:56rpx;border:1rpx solid #d0d5dd;background:#fff;color:#344054;font-size:20rpx}.load-more{height:68rpx;margin:0;border:1rpx solid #b7c6dd;border-radius:8rpx;background:#fff;color:#175cd3;font-size:22rpx}.refresh-warning{padding:12rpx;color:#b54708;font-size:20rpx}.sheet-layer{position:fixed;inset:0;z-index:80;display:flex;align-items:flex-end}.mask{position:absolute;inset:0;background:rgba(16,24,40,.5)}.sheet-content{position:relative;width:100%;z-index:1}
button.app-refresh-button { flex: 0 0 auto; width: auto; min-width: 104rpx; padding-right: 16rpx; padding-left: 16rpx; gap: 8rpx; font-size: 20rpx !important; font-weight: 700; line-height: 1 !important; white-space: nowrap; }
button.app-refresh-button > text { flex: 0 0 auto; font-size: 20rpx !important; font-weight: 700; line-height: 1 !important; white-space: nowrap; }
</style>
