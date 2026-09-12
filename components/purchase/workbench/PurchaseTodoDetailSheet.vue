<template>
  <view class="sheet">
    <view class="head">
      <view><text>{{ order.purchaseOrderNo }}</text><text>{{ order.supplierName || '供应商待确认' }} · {{ order.status?.label || '待确认' }}</text></view>
      <button @click="$emit('close')"><uni-icons type="closeempty" size="22" color="#667085" /></button>
    </view>
    <scroll-view scroll-x class="tabs" :show-scrollbar="false">
      <view class="tab-row">
        <button v-for="item in visibleTabs" :key="item.key" :class="{ active: activeTab === item.key }" @click="selectTab(item.key)">{{ item.label }}</button>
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
    <view v-if="pendingClaim" class="claim-footer">
      <text v-if="claimError" class="claim-error">{{ claimError }}</text>
      <button v-if="canClaim" class="claim-button" :disabled="claiming" @click="claim">
        {{ claiming ? '领取中...' : '领取处理' }}
      </button>
      <text v-else-if="claimed" class="claim-success">已领取处理，可继续查看采购明细</text>
      <text v-else class="claim-readonly">当前账号仅可查看，等待符合责任域的采购人员领取</text>
    </view>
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
const emit = defineEmits(['close', 'claimed'])
const activeTab = ref('overview')
const claiming = ref(false)
const claimError = ref('')
const claimed = ref(false)
const version = ref(0)
const tabs = [
  { key: 'overview', label: '概览' },
  { key: 'details', label: '物料明细' },
  { key: 'quotes', label: '供应商与报价' },
  { key: 'fulfillment', label: '履约进度' }
]
const cacheKey = computed(() => props.order.purchaseOrderId || props.order.requestId || props.order.requestNo || props.order.purchaseOrderKey || props.order.purchaseOrderNo)
const entry = computed(() => { void version.value; return props.cache.ensure(cacheKey.value) })
const activeResource = computed(() => entry.value[activeTab.value])
const pendingClaim = computed(() => {
  const status = String(props.order.claimStatus || '').trim().toLowerCase()
  return status === 'pending' || props.order.status?.code === 'pending_split' || props.order.status?.tone === 'pending'
})
const canClaim = computed(() => !claimed.value && pendingClaim.value && props.order.canClaim === true)
const visibleTabs = computed(() => pendingClaim.value ? tabs.filter((item) => item.key === 'details') : tabs)
const activeTabLabel = computed(() => visibleTabs.value.find((item) => item.key === activeTab.value)?.label || '详情')
const claimRequestKey = computed(() => (
  props.order.requestId || props.order.requestNo || props.order.purchaseOrderId || props.order.purchaseOrderKey || props.order.purchaseOrderNo
))

function normalizePendingDetails(response = {}) {
  const source = response?.data && typeof response.data === 'object' && !Array.isArray(response.data)
    ? response.data
    : response || {}
  const groups = Array.isArray(source.materialGroups)
    ? source.materialGroups
    : Array.isArray(source.groups)
      ? source.groups
      : Array.isArray(source.splitGroups)
        ? source.splitGroups
        : Array.isArray(source.split_groups)
          ? source.split_groups
          : []
  const materialGroups = groups.map((group, index) => ({
    materialGroupKey: String(group.materialGroupKey || group.groupKey || group.groupId || group.id || `group-${index}`),
    materialCategoryLabel: group.materialCategoryLabel || group.groupName || group.categoryName || group.label || `明细分组 ${index + 1}`,
    details: Array.isArray(group.details) ? group.details : Array.isArray(group.items) ? group.items : []
  }))
  if (!materialGroups.length) {
    const details = Array.isArray(source.details)
      ? source.details
      : Array.isArray(source.pendingDetails)
        ? source.pendingDetails
        : Array.isArray(source.requestDetails)
          ? source.requestDetails
          : []
    if (details.length) materialGroups.push({ materialGroupKey: 'default', materialCategoryLabel: '采购明细', details })
  }
  return {
    materialGroups: materialGroups.map((group) => ({
      ...group,
      details: group.details.map((detail, index) => ({
        ...detail,
        detailKey: detail.detailKey || detail.requestDetailId || detail.request_detail_id || detail.detailId || detail.detail_id || detail.id || `${group.materialGroupKey}-${index}`
      }))
    })),
    materialDetailCount: Number(source.materialDetailCount || source.detailCount || source.detail_count || 0) || materialGroups.reduce((sum, group) => sum + group.details.length, 0)
  }
}

async function loadTab(tab, force = false) {
  const current = entry.value[tab]
  if (current.loading || (!force && current.loaded)) return
  entry.value[tab] = beginResourceRequest(current)
  const requestId = entry.value[tab].requestId
  version.value += 1
  try {
    const options = { activeRoleKey: props.roleKey }
    const response = pendingClaim.value && tab === 'details'
      ? await purchaseAiWorkbenchApi.getSplitDetail(claimRequestKey.value)
      : tab === 'overview'
        ? await purchaseAiWorkbenchApi.getPurchaseOrder(props.order.purchaseOrderId, { ...options, view: 'overview' })
        : tab === 'details'
          ? await purchaseAiWorkbenchApi.getPurchaseOrderDetails(props.order.purchaseOrderId, options)
          : tab === 'quotes'
            ? await purchaseAiWorkbenchApi.getPurchaseOrderQuotes(props.order.purchaseOrderId, options)
            : await purchaseAiWorkbenchApi.getPurchaseOrderFulfillment(props.order.purchaseOrderId, options)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || `${activeTabLabel.value}加载失败`)
    const data = pendingClaim.value && tab === 'details'
      ? normalizePendingDetails(response.data)
      : tab === 'overview' ? normalizeOrderSummary(response.data) : normalizeDetailTabResponse(tab, response.data)
    entry.value[tab] = resolveResourceRequest(entry.value[tab], requestId, data)
  } catch (error) {
    entry.value[tab] = rejectResourceRequest(entry.value[tab], requestId, error)
  } finally {
    version.value += 1
  }
}
function selectTab(tab) { activeTab.value = tab; void loadTab(tab) }
async function claim() {
  if (!canClaim.value || claiming.value) return
  if (!claimRequestKey.value) {
    claimError.value = '当前采购申请缺少有效标识，无法领取'
    return
  }
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: '领取采购申请',
      content: `确认领取采购申请 ${props.order.requestNo || props.order.purchaseOrderNo || claimRequestKey.value}？领取后不可退回或改派。`,
      confirmText: '确认领取',
      cancelText: '取消',
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false)
    })
  })
  if (!confirmed) return
  claiming.value = true
  claimError.value = ''
  try {
    const response = await purchaseAiWorkbenchApi.claimPurchaseRequest(claimRequestKey.value, props.order.claimVersion)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '领取采购申请失败')
    claimed.value = true
    emit('claimed', { order: props.order, result: response.data || {} })
    uni.showToast({ title: response.message || '领取成功', icon: 'success' })
  } catch (error) {
    claimError.value = error?.message || '领取失败，请刷新后重试'
  } finally {
    claiming.value = false
  }
}
onMounted(() => {
  if (pendingClaim.value) activeTab.value = 'details'
  void loadTab(activeTab.value)
})
</script>

<style scoped>
.sheet{height:88vh;background:#f5f7fa;border-radius:20rpx 20rpx 0 0;display:flex;flex-direction:column;overflow:hidden}.head{padding:20rpx 22rpx;background:#fff;border-bottom:1rpx solid #e1e6ed;display:flex;align-items:center;justify-content:space-between;gap:16rpx}.head>view{min-width:0;display:grid;gap:5rpx}.head>view text:first-child{font-size:28rpx;font-weight:850;color:#172033}.head>view text:last-child{font-size:20rpx;color:#667085;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.head button{width:56rpx;height:56rpx;margin:0;padding:0;border:0;border-radius:50%;background:#f2f4f7;display:flex;align-items:center;justify-content:center}.tabs{flex:none;width:100%;white-space:nowrap;background:#fff;border-bottom:1rpx solid #e1e6ed}.tab-row{display:inline-flex;padding:0 14rpx}.tab-row button{height:74rpx;margin:0;padding:0 18rpx;border:0;border-radius:0;background:#fff;color:#667085;font-size:21rpx}.tab-row button.active{color:#175cd3;font-weight:800;border-bottom:4rpx solid #2563eb}.body{flex:1;min-height:0;height:0;padding-bottom:env(safe-area-inset-bottom)}.state{margin:20rpx;padding:25rpx;border:1rpx dashed #cbd5e1;border-radius:8rpx;background:#fff;color:#667085;display:grid;gap:14rpx}.state.error{color:#b42318}.state button{width:auto;margin:0;padding:0 18rpx;height:58rpx;background:#fff;border:1rpx solid #cbd5e1;color:#344054;font-size:20rpx}.claim-footer{padding:14rpx 20rpx calc(16rpx + env(safe-area-inset-bottom));border-top:1rpx solid #e1e6ed;background:#fff;display:grid;gap:10rpx}.claim-button{height:76rpx;margin:0;border:0;border-radius:10rpx;background:#075e54;color:#fff;font-size:24rpx;font-weight:750}.claim-button[disabled]{opacity:.65}.claim-readonly,.claim-success,.claim-error{font-size:20rpx;line-height:1.45}.claim-readonly{color:#667085}.claim-success{color:#067647;font-weight:700}.claim-error{color:#b42318}
</style>
