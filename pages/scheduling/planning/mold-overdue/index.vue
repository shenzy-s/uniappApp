<template>
  <view class="page">
    <view class="summary">
      <text class="title">{{ moldNo || '模具逾期明细' }}</text>
      <template v-if="!loading && !error">
        <text>模具交期：{{ timeText(detail.mold_due_at) }}</text>
        <text>逾期工单 {{ detail.overdue_order_count || 0 }} 张 · 逾期工序 {{ detail.overdue_operation_count || 0 }} 道</text>
      </template>
    </view>
    <view v-if="loading" class="state">正在读取逾期明细...</view>
    <view v-else-if="error" class="state">
      <text>{{ error }}</text>
      <button v-if="moldNo" size="mini" @tap="loadDetail">重试</button>
    </view>
    <view v-else-if="!orders.length" class="state">该模具当前没有逾期工单</view>
    <view v-for="order in orders" :key="order.order_no" class="order">
      <view class="order-head" @tap="toggleOrder(order.order_no)">
        <text>{{ order.order_no }} · {{ order.part_no || '未维护零件号' }}</text>
        <text class="warning">{{ order.overdue_operation_count }} 道逾期 · {{ openOrderNo === order.order_no ? '收起' : '展开' }}</text>
      </view>
      <view v-if="openOrderNo === order.order_no" class="order-detail">
        <text>工单交期：{{ timeText(order.due_at) }}</text>
        <text>最晚预计完成：{{ timeText(order.forecast_finish) }}</text>
        <view v-for="op in order.operations" :key="op.reference" class="operation">
          <text class="operation-title">{{ op.reference }}</text>
          <text v-if="op.plan_overdue || Number(op.delay_hours) > 0" class="warning">
            {{ op.plan_overdue ? '超计划结束' : '超交期' }}{{ Number(op.delay_hours) > 0 ? ' · ' + op.delay_hours + ' 小时' : '' }}
          </text>
          <text>机台：{{ op.machine || '未分配' }} · 报工人：{{ op.operator || '暂无' }}</text>
          <text>计划：{{ timeText(op.plan_start) }} 至 {{ timeText(op.plan_end) }}</text>
          <text>预计完成：{{ timeText(op.forecast_finish) }} · 进度 {{ op.progress == null ? '—' : op.progress + '%' }}</text>
          <text class="report-toggle" @tap="toggleReports(op.reference)">{{ openReportRef === op.reference ? '收起报工记录' : '查看报工记录' }}（{{ op.reports?.length || 0 }}）</text>
          <view v-if="openReportRef === op.reference" class="reports">
            <text v-if="!op.reports?.length">该工序暂无报工记录</text>
            <view v-for="(report, index) in op.reports" :key="index" class="report">
              <text>{{ reportTypeText(report.report_type) }} · {{ timeText(report.report_time) }}</text>
              <text>{{ report.operator || '未填写人员' }} · {{ report.machine || '未填写机台' }}</text>
              <text>进度 {{ report.progress == null ? '—' : report.progress + '%' }} · 数量 {{ report.actual_quantity ?? '—' }}</text>
              <text v-if="report.remark">{{ report.remark }}</text>
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import { schedulingWorkbenchApi } from '../../api/scheduling/workbench'
import { API_CODE_SUCCESS } from '../../constants/app'

const moldNo = ref('')
const loading = ref(false)
const error = ref('')
const detail = ref({})
const openOrderNo = ref('')
const openReportRef = ref('')
const orders = computed(() => Array.isArray(detail.value.orders) ? detail.value.orders : [])

function timeText(value) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '—'
}

function reportTypeText(value) {
  return { start: '开工', progress: '进度', finish: '完工', pause: '暂停', resume: '恢复', sendback: '退回' }[value] || value || '报工'
}

function toggleOrder(orderNo) {
  openOrderNo.value = openOrderNo.value === orderNo ? '' : orderNo
  openReportRef.value = ''
}

function toggleReports(reference) {
  openReportRef.value = openReportRef.value === reference ? '' : reference
}

async function loadDetail() {
  if (loading.value) return
  if (!moldNo.value) {
    error.value = '缺少模具号'
    return
  }
  loading.value = true
  error.value = ''
  try {
    const result = await schedulingWorkbenchApi.moldOverdueDetail(moldNo.value)
    if (Number(result.code) !== API_CODE_SUCCESS || result.data?.success === false) {
      throw new Error(result.data?.message || result.msg || '读取逾期明细失败')
    }
    detail.value = result.data || {}
    if (!orders.value.some(order => order.order_no === openOrderNo.value)) {
      openOrderNo.value = orders.value[0]?.order_no || ''
      openReportRef.value = ''
    }
  } catch (err) {
    detail.value = {}
    error.value = err.message || '读取逾期明细失败'
  } finally {
    loading.value = false
  }
}

onLoad(query => {
  const value = String(query?.moldNo || '').trim()
  try { moldNo.value = decodeURIComponent(value) } catch { moldNo.value = value }
  void loadDetail()
})
onPullDownRefresh(async () => {
  await loadDetail()
  uni.stopPullDownRefresh()
})
</script>

<style scoped>
.page { min-height: 100vh; padding: 20rpx; box-sizing: border-box; background: #f4f7fb; color: #334155; font-size: 24rpx; }
.summary, .state, .order { margin-bottom: 16rpx; padding: 22rpx; background: #fff; border: 1px solid #e2e8f0; border-radius: 16rpx; }
.summary, .order-detail, .operation, .reports, .report, .state { display: flex; flex-direction: column; gap: 8rpx; }
.title { color: #0f172a; font-size: 34rpx; font-weight: 700; }
.order-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; color: #0f172a; font-weight: 700; }
.order-detail { margin-top: 16rpx; }
.operation, .report { padding: 14rpx; border-top: 1px solid #e2e8f0; }
.operation-title { color: #0f172a; font-weight: 600; word-break: break-all; }
.warning { color: #b91c1c; }
.report-toggle { color: #1d4ed8; padding: 6rpx 0; }
.reports { background: #f8fafc; }
.state { align-items: center; text-align: center; }
</style>
