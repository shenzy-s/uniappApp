<template>
  <view class="project-row">
    <button class="project-head" @click="$emit('toggle', project)">
      <uni-icons :type="expanded ? 'bottom' : 'right'" size="16" color="#475467" />
      <view class="project-main">
        <view class="project-title">
          <text>{{ project.moldNo }}</text>
          <text v-if="project.projectName && project.projectName !== project.moldNo">{{ project.projectName }}</text>
        </view>
        <text>采购申请 {{ project.purchaseRequestCount }} · 采购订单 {{ project.purchaseOrderCount }} · 物料明细 {{ project.materialDetailCount }}</text>
        <text v-if="project.statusSummary?.urgentNextAction" class="urgent">
          优先处理：{{ project.statusSummary.urgentNextAction.label }} {{ project.statusSummary.urgentNextAction.count }}
        </text>
        <view class="distribution">
          <text v-for="status in project.statusSummary?.statusDistribution || []" :key="status.code">
            {{ status.label }} {{ status.count }}
          </text>
        </view>
      </view>
      <text v-if="project.riskCount" class="risk">风险 {{ project.riskCount }}</text>
    </button>
    <view v-if="expanded" class="design-list">
      <view v-if="resource?.loading && !resource?.loaded" class="node-state">正在加载采购申请...</view>
      <view v-else-if="resource?.error" class="node-state error">
        <text>{{ resource.error }}</text>
        <button @click="$emit('retry', project)">重试</button>
      </view>
      <template v-else>
        <purchase-todo-design-order-row
          v-for="designOrder in resource?.data || []"
          :key="designOrder.designOrderKey"
          :design-order="designOrder"
          :expanded="expandedDesignOrderKey === designOrder.designOrderKey"
          :resource="ordersByDesignOrder[designOrder.designOrderKey]"
          @toggle="$emit('toggle-design-order', { project, designOrder: $event })"
          @retry="$emit('retry-design-order', { project, designOrder: $event })"
          @open-order="$emit('open-order', $event)"
        />
        <view v-if="resource?.loaded && !(resource?.data || []).length" class="node-state">暂无采购申请摘要</view>
      </template>
    </view>
  </view>
</template>

<script setup>
import PurchaseTodoDesignOrderRow from './PurchaseTodoDesignOrderRow.vue'
defineProps({
  project: { type: Object, required: true },
  expanded: { type: Boolean, default: false },
  resource: { type: Object, default: null },
  expandedDesignOrderKey: { type: String, default: '' },
  ordersByDesignOrder: { type: Object, default: () => ({}) }
})
defineEmits(['toggle', 'retry', 'toggle-design-order', 'retry-design-order', 'open-order'])
</script>

<style scoped>
.project-row{border:1rpx solid #d6dee8;border-radius:10rpx;background:#fff;overflow:hidden}.project-head{width:100%;margin:0;padding:20rpx 18rpx;border:0;background:#fff;display:flex;align-items:flex-start;gap:12rpx;text-align:left}.project-main{min-width:0;flex:1;display:grid;gap:7rpx}.project-title{display:flex;align-items:baseline;gap:10rpx;min-width:0}.project-title text:first-child{font-size:27rpx;font-weight:850;color:#172033}.project-title text:last-child{min-width:0;font-size:20rpx;color:#667085;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.project-main>text{font-size:20rpx;color:#667085}.project-main .urgent{color:#9a3412;font-weight:700}.distribution{display:flex;gap:12rpx;flex-wrap:wrap;color:#475467;font-size:19rpx}.risk{flex:none;padding:5rpx 8rpx;border-radius:7rpx;background:#fff0ee;color:#b42318;font-size:18rpx}.design-list{background:#f8fafc}.node-state{margin:14rpx;padding:18rpx;border:1rpx dashed #cbd5e1;border-radius:8rpx;background:#fff;color:#667085;font-size:21rpx;display:flex;align-items:center;justify-content:space-between}.node-state.error{color:#b42318}.node-state button{width:auto;margin:0;padding:0 18rpx;height:52rpx;background:#fff;border:1rpx solid #cbd5e1;color:#344054;font-size:20rpx}
</style>
