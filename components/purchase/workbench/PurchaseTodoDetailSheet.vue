<template>
  <view class="sheet">
    <view class="head">
      <view><text>{{ order.purchaseOrderNo }}</text><text>{{ order.supplierName || '供应商待确认' }} · {{ order.status?.label || '待确认' }}</text></view>
      <button @click="$emit('close')"><uni-icons type="closeempty" size="22" color="#667085" /></button>
    </view>
    <scroll-view scroll-x class="tabs" :show-scrollbar="false">
      <view class="tab-row">
        <button v-for="item in tabs" :key="item.key" :class="{ active: activeTab === item.key }" @click="selectTab(item.key)">{{ item.label }}</button>
      </view>
    </scroll-view>
    <scroll-view scroll-y class="body">
      <purchase-todo-overview-tab v-if="activeTab === 'overview'" :order="{ ...order, ...(activeResource.data || {}) }" />
      <view v-else-if="activeResource.loading && !activeResource.loaded" class="state">正在加载{{ activeTabLabel }}...</view>
      <view v-else-if="activeResource.error" class="state error"><text>{{ activeResource.error }}</text><button @click="loadTab(activeTab, true)">重新加载</button></view>
      <purchase-todo-materials-tab v-else-if="activeTab === 'details'" :data="activeResource.data || {}" />
      <purchase-todo-quotes-tab v-else-if="activeTab === 'quotes'" :data="activeResource.data || {}" />
      <purchase-todo-fulfillment-tab v-else :data="activeResource.data || {}" />
    </scroll-view>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { API_CODE_SUCCESS } from '@/constants/app'
import { purchaseAiWorkbenchApi } from '@/api/purchase/aiWorkbench'
import { normalizeDetailTabResponse, normalizeOrderSummary } from '@/utils/purchase/purchaseWorkbenchContract.js'
import { beginResourceRequest, rejectResourceRequest, resolveResourceRequest } from '@/utils/purchase/purchaseWorkbenchState.js'
import PurchaseTodoOverviewTab from './PurchaseTodoOverviewTab.vue'
import PurchaseTodoMaterialsTab from './PurchaseTodoMaterialsTab.vue'
import PurchaseTodoQuotesTab from './PurchaseTodoQuotesTab.vue'
import PurchaseTodoFulfillmentTab from './PurchaseTodoFulfillmentTab.vue'

const props = defineProps({
  order: { type: Object, required: true },
  roleKey: { type: String, default: '' },
  cache: { type: Object, required: true }
})
defineEmits(['close'])
const activeTab = ref('overview')
const version = ref(0)
const tabs = [
  { key: 'overview', label: '概览' },
  { key: 'details', label: '物料明细' },
  { key: 'quotes', label: '供应商与报价' },
  { key: 'fulfillment', label: '履约进度' }
]
const entry = computed(() => { void version.value; return props.cache.ensure(props.order.purchaseOrderId) })
const activeResource = computed(() => entry.value[activeTab.value])
const activeTabLabel = computed(() => tabs.find((item) => item.key === activeTab.value)?.label || '详情')

async function loadTab(tab, force = false) {
  const current = entry.value[tab]
  if (current.loading || (!force && current.loaded)) return
  entry.value[tab] = beginResourceRequest(current)
  const requestId = entry.value[tab].requestId
  version.value += 1
  try {
    const options = { activeRoleKey: props.roleKey }
    const response = tab === 'overview'
      ? await purchaseAiWorkbenchApi.getPurchaseOrder(props.order.purchaseOrderId, { ...options, view: 'overview' })
      : tab === 'details'
        ? await purchaseAiWorkbenchApi.getPurchaseOrderDetails(props.order.purchaseOrderId, options)
        : tab === 'quotes'
          ? await purchaseAiWorkbenchApi.getPurchaseOrderQuotes(props.order.purchaseOrderId, options)
          : await purchaseAiWorkbenchApi.getPurchaseOrderFulfillment(props.order.purchaseOrderId, options)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || `${activeTabLabel.value}加载失败`)
    const data = tab === 'overview' ? normalizeOrderSummary(response.data) : normalizeDetailTabResponse(tab, response.data)
    entry.value[tab] = resolveResourceRequest(entry.value[tab], requestId, data)
  } catch (error) {
    entry.value[tab] = rejectResourceRequest(entry.value[tab], requestId, error)
  } finally {
    version.value += 1
  }
}
function selectTab(tab) { activeTab.value = tab; void loadTab(tab) }
onMounted(() => void loadTab('overview'))
</script>

<style scoped>
.sheet{height:88vh;background:#f5f7fa;border-radius:20rpx 20rpx 0 0;display:flex;flex-direction:column;overflow:hidden}.head{padding:20rpx 22rpx;background:#fff;border-bottom:1rpx solid #e1e6ed;display:flex;align-items:center;justify-content:space-between;gap:16rpx}.head>view{min-width:0;display:grid;gap:5rpx}.head>view text:first-child{font-size:28rpx;font-weight:850;color:#172033}.head>view text:last-child{font-size:20rpx;color:#667085;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.head button{width:56rpx;height:56rpx;margin:0;padding:0;border:0;border-radius:50%;background:#f2f4f7;display:flex;align-items:center;justify-content:center}.tabs{flex:none;width:100%;white-space:nowrap;background:#fff;border-bottom:1rpx solid #e1e6ed}.tab-row{display:inline-flex;padding:0 14rpx}.tab-row button{height:74rpx;margin:0;padding:0 18rpx;border:0;border-radius:0;background:#fff;color:#667085;font-size:21rpx}.tab-row button.active{color:#175cd3;font-weight:800;border-bottom:4rpx solid #2563eb}.body{flex:1;min-height:0;height:0;padding-bottom:env(safe-area-inset-bottom)}.state{margin:20rpx;padding:25rpx;border:1rpx dashed #cbd5e1;border-radius:8rpx;background:#fff;color:#667085;display:grid;gap:14rpx}.state.error{color:#b42318}.state button{width:auto;margin:0;padding:0 18rpx;height:58rpx;background:#fff;border:1rpx solid #cbd5e1;color:#344054;font-size:20rpx}
</style>
