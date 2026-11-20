<template>
  <view class="page" v-if="canAccess">
    <view v-if="loadError" class="error-box">{{ loadError }}</view>
    <view v-if="loading" class="loading-mask">
      <view class="loading-dialog">
        <view class="loading-spinner"></view>
        <text>正在查询，请稍后。</text>
      </view>
    </view>
    <view v-if="plannerSearchVisible" class="search-mask" @tap.self="closePlannerSearch">
      <view class="search-modal" @tap.stop>
        <view class="search-modal-head"><text>{{ searchScope === 'history' ? '计划查询' : '订单查询' }}</text><text class="search-close" @tap="closePlannerSearch">×</text></view>
        <view class="search-filter-line"><text class="search-filter-label">时间</text><picker mode="multiSelector" :range="timePickerRanges" :value="timePickerValue(searchStart, 'start')" @change="(event) => setSearchDateTime('start', event)"><view class="search-time-picker">{{ searchStart || '开始时间' }}</view></picker><text class="search-separator">至</text><picker mode="multiSelector" :range="timePickerRanges" :value="timePickerValue(searchEnd, 'end')" @change="(event) => setSearchDateTime('end', event)"><view class="search-time-picker">{{ searchEnd || '结束时间' }}</view></picker></view>
        <view class="search-filter-line"><text class="search-filter-label">状态</text><picker :range="searchStatusOptions" @change="onSearchStatusChange"><view class="search-status">{{ searchStatusLabel }}</view></picker></view>
        <view class="search-result-title">{{ searchResultLabel }}</view>
        <scroll-view class="search-results-wrap order-search-scroll" scroll-x scroll-y><view class="order-search-table"><view class="order-search-row order-search-head"><text>订单编号</text><text>产品编号</text><text>计划数量</text><text>已下达数量</text><text>领料数量</text><text>状态</text><text>计划时间</text><text>计划已入库数量</text></view><view v-for="(row, index) in searchPagedRows" :key="row.id || index" class="order-search-row"><text>{{ row.plan_no || '--' }}</text><text>{{ row.product_code || '--' }}</text><text>{{ sourcePlanQuantity(row) }}</text><text>{{ row.issued_quantity || 0 }}</text><text>{{ row.pick_quantity || 0 }}</text><text>{{ orderSearchStatusLabel(row.status) }}</text><text>{{ formatDateTime(row.planned_time) }}</text><text>{{ planReceivedQuantity(row) }}</text></view><view v-if="!searchPagedRows.length" class="empty-row">{{ orderSearchLoading ? '正在查询订单…' : orderSearchError || '暂无数据' }}</view></view></scroll-view><view class="result-pagination"><picker class="page-size-picker" :range="pendingPageSizeLabels" @change="onSearchPageSizeChange"><view>{{ searchPageSize }}条/页 <text class="page-size-chevron">⌄</text></view></picker><button class="page-nav page-icon" :disabled="searchPage <= 1" @tap="goSearchPage(searchPage - 1)">‹</button><text class="page-indicator">第 {{ searchPage }} 页 / 共 {{ searchTotalPages }} 页</text><input class="page-number-input" type="number" v-model="searchPageInput" confirm-type="done" @confirm="jumpSearchPage" /><button class="page-jump" @tap="jumpSearchPage">跳转</button><button class="page-nav page-icon" :disabled="searchPage >= searchTotalPages" @tap="goSearchPage(searchPage + 1)">›</button></view>
        <view class="search-modal-foot"><button class="search-clear" @tap="clearPlannerSearch">清空筛选</button><button class="search-confirm" @tap="applyPlannerSearch">确认筛选</button><button class="primary" @tap="closePlannerSearch">关闭</button></view>
      </view>
    </view>
    <view v-if="managerSearchVisible" class="search-mask" @tap.self="closeManagerSearch">
      <view class="search-modal" @tap.stop>
        <view class="search-modal-head"><text>订单查询</text><text class="search-close" @tap="closeManagerSearch">×</text></view>
        <view class="search-filter-line"><text class="search-filter-label">时间</text><picker mode="multiSelector" :range="timePickerRanges" :value="timePickerValue(managerSearchStart, 'start')" @change="(event) => setManagerSearchDateTime('start', event)"><view class="search-time-picker">{{ managerSearchStart || '开始时间' }}</view></picker><text class="search-separator">至</text><picker mode="multiSelector" :range="timePickerRanges" :value="timePickerValue(managerSearchEnd, 'end')" @change="(event) => setManagerSearchDateTime('end', event)"><view class="search-time-picker">{{ managerSearchEnd || '结束时间' }}</view></picker></view>
        <view class="search-filter-line"><text class="search-filter-label">状态</text><picker :range="managerSearchStatusOptions" @change="onManagerSearchStatusChange"><view class="search-status">{{ managerSearchStatusLabel }}</view></picker></view>
        <view class="search-result-title">{{ managerSearchResultLabel }}</view>
        <scroll-view class="search-results-wrap order-search-scroll" scroll-x scroll-y><view class="order-search-table"><view class="order-search-row order-search-head"><text>订单编号</text><text>产品编号</text><text>计划数量</text><text>已下达数量</text><text>领料数量</text><text>状态</text><text>计划时间</text><text>计划已入库数量</text></view><view v-for="(row, index) in managerSearchPagedRows" :key="row.id || index" class="order-search-row"><text>{{ row.plan_no || '--' }}</text><text>{{ row.product_code || '--' }}</text><text>{{ sourcePlanQuantity(row) }}</text><text>{{ row.issued_quantity || 0 }}</text><text>{{ row.pick_quantity || 0 }}</text><text>{{ orderSearchStatusLabel(row.status) }}</text><text>{{ formatDateTime(row.planned_time) }}</text><text>{{ planReceivedQuantity(row) }}</text></view><view v-if="!managerSearchPagedRows.length" class="empty-row">{{ orderSearchLoading ? '正在查询订单…' : orderSearchError || '暂无数据' }}</view></view></scroll-view><view class="result-pagination"><picker class="page-size-picker" :range="pendingPageSizeLabels" @change="onManagerSearchPageSizeChange"><view>{{ managerSearchPageSize }}条/页 <text class="page-size-chevron">⌄</text></view></picker><button class="page-nav page-icon" :disabled="managerSearchPage <= 1" @tap="goManagerSearchPage(managerSearchPage - 1)">‹</button><text class="page-indicator">第 {{ managerSearchPage }} 页 / 共 {{ managerSearchTotalPages }} 页</text><input class="page-number-input" type="number" v-model="managerSearchPageInput" confirm-type="done" @confirm="jumpManagerSearchPage" /><button class="page-jump" @tap="jumpManagerSearchPage">跳转</button><button class="page-nav page-icon" :disabled="managerSearchPage >= managerSearchTotalPages" @tap="goManagerSearchPage(managerSearchPage + 1)">›</button></view>
        <view class="search-modal-foot"><button class="search-clear" @tap="clearManagerSearch">清空筛选</button><button class="search-confirm" @tap="applyManagerSearch">确认筛选</button><button class="primary" @tap="closeManagerSearch">关闭</button></view>
      </view>
    </view>
    <view v-if="historyVisible" class="search-mask" @tap.self="closeHistory">
      <view class="search-modal history-modal" @tap.stop>
        <view class="search-modal-head"><text>计划查询</text><view class="history-head-tools"><text class="history-search-trigger" @tap="openPlannerSearch('history')">⌕</text><text class="search-close" @tap="closeHistory">×</text></view></view>
        <view class="search-result-title">{{ historyLoading ? '历史计划加载中...' : `已完成和已停止计划：${historyRows.length} 条` }}</view>
        <view class="search-results-wrap"><schedule-table :rows="historyPagedRows" :planner="false" :manager="true" :manager-layout="true" :issued-plan-layout="true" :execution-layout="true" :show-actions="false" :show-actual-receipt="true" :show-order-numbers="true" /></view><view class="result-pagination"><picker class="page-size-picker" :range="pendingPageSizeLabels" @change="onHistoryPageSizeChange"><view>{{ historyPageSize }}条/页 <text class="page-size-chevron">⌄</text></view></picker><button class="page-nav page-icon" :disabled="historyPage <= 1" @tap="goHistoryPage(historyPage - 1)">‹</button><text class="page-indicator">第 {{ historyPage }} 页 / 共 {{ historyTotalPages }} 页</text><input class="page-number-input" type="number" v-model="historyPageInput" confirm-type="done" @confirm="jumpHistoryPage" /><button class="page-jump" @tap="jumpHistoryPage">跳转</button><button class="page-nav page-icon" :disabled="historyPage >= historyTotalPages" @tap="goHistoryPage(historyPage + 1)">›</button></view>
        <view class="search-modal-foot"><button class="primary" @tap="closeHistory">关闭</button></view>
      </view>
    </view>
    <view v-if="operationLogVisible" class="search-mask" @tap.self="closeOperationLogs">
      <view class="search-modal operation-log-modal" @tap.stop>
        <view class="search-modal-head"><text>计划操作记录</text><text class="search-close" @tap="closeOperationLogs">×</text></view>
        <view class="operation-log-filters"><picker mode="date" :value="operationLogStart" @change="(event) => onOperationLogDateChange('start', event)"><view class="search-time-picker">{{ operationLogStart }}</view></picker><text>至</text><picker mode="date" :value="operationLogEnd" @change="(event) => onOperationLogDateChange('end', event)"><view class="search-time-picker">{{ operationLogEnd }}</view></picker><view class="toolbar-button" @tap="loadOperationLogs">查询</view></view>
        <scroll-view class="operation-log-scroll" scroll-x scroll-y>
          <view class="operation-log-table">
            <view class="operation-log-row operation-log-head"><text>计划编号</text><text>产品编号</text><text>计划数量</text><text>实际完成</text><text>计划完成时间</text><text>计划预估时间</text><text>产线</text><text>计划已入库</text><text>订单编号</text><text>操作</text><text>操作人员</text><text>操作时间</text></view>
            <view v-for="(row, index) in operationLogRows" :key="`${row.plan_number}-${row.operated_at}-${index}`" class="operation-log-row"><text>{{ row.plan_number || '—' }}</text><text>{{ row.product_code || '—' }}</text><text>{{ row.planned_quantity ?? 0 }}</text><text>{{ row.actual_quantity ?? 0 }}</text><text>{{ formatDateTime(row.planned_time) }}</text><text>{{ row.estimated_duration_text || '—' }}</text><text>{{ row.line_code || '—' }}</text><text>{{ row.plan_received_quantity ?? 0 }}</text><text>{{ operationOrderNumbers(row) }}</text><text>{{ row.operation === 'cancelled' ? '取消' : '下达' }}</text><text>{{ row.operator_name || '—' }}</text><text>{{ formatDateTimeSeconds(row.operated_at) }}</text></view>
          </view>
          <view v-if="operationLogLoading || !operationLogRows.length" class="empty-row">{{ operationLogLoading ? '正在读取操作记录…' : '该日期范围暂无操作记录' }}</view>
        </scroll-view>
      </view>
    </view>
    <view v-if="isOrderRelease || isUnifiedRelease" class="panel">
      <view class="panel-head order-pending-head"><view class="pending-title-wrap"><view class="pending-created-sort" :class="{ descending: pendingCreatedOrder === 'desc' }" @tap="togglePendingCreatedOrder"><text>{{ pendingCreatedOrder === 'desc' ? '↓' : '↑' }}</text></view><view class="panel-title">未下达订单</view></view><input v-model="pendingKeyword" class="pending-inline-search" placeholder="订单编号/产品编号" @tap.stop /><view class="panel-tools"><view class="select-all" @tap="toggleAllPending">{{ allPendingSelected ? '取消全选' : '全选' }}</view><view class="toolbar-button" @tap="manualRefresh">刷新</view><view class="search-button" @tap="openPlannerSearch">⌕</view></view></view>
      <view class="date-filter-strip">
        <view class="date-filter-field"><text>开始日期</text><picker mode="date" :value="pendingCreatedStart" @change="(event) => onPendingCreatedDateChange('start', event)"><view>{{ pendingCreatedStart }}</view></picker></view>
        <view class="date-filter-field"><text>结束日期</text><picker mode="date" :value="pendingCreatedEnd" @change="(event) => onPendingCreatedDateChange('end', event)"><view>{{ pendingCreatedEnd }}</view></picker></view>
      </view>
      <scroll-view class="table-scroll" scroll-x><view class="pending-table"><view class="tr th"><text class="check-col"></text><text>编号</text><text>订单编号</text><text>产品编号</text><text>订单创建时间</text><text>订单预估时间</text><text>产能</text><text>计划完成时间</text><text>订单数量</text><text>领料数量</text><text>入库数量</text><text>已下达数量</text><text>下达数量</text><text>产线</text></view><view v-for="(plan, index) in filteredPending" :key="plan.id" class="tr" :class="{ returned: plan.cancelled_at && plan.status === 'pending' }"><view class="check-col checkbox" :class="{ checked: isPendingSelected(plan.id) }" @tap="togglePending(plan)">{{ isPendingSelected(plan.id) ? '✓' : '' }}</view><text>{{ (pendingPage - 1) * pendingPageSize + index + 1 }}</text><ExpandableText :value="plan.plan_no" /><ExpandableText :value="plan.product_code" /><ExpandableText :value="formatDateTime(plan.source_created_at)" /><ExpandableText class="estimated-duration" :value="estimatedDurationText(plan)" /><ExpandableText :value="capacityText(plan)" /><view class="completion-picker"><picker mode="date" :value="completionDate(plan)" @change="(event) => setCompletionDate(plan, event)"><view class="completion-date">{{ completionDate(plan) }}</view></picker><picker mode="time" :value="completionTime(plan)" @change="(event) => setCompletionTime(plan, event)"><view class="completion-time">{{ completionTime(plan) }}</view></picker></view><text>{{ sourcePlanQuantity(plan) }}</text><text>{{ plan.pick_quantity || 0 }}</text><text>{{ orderReceivedQuantity(plan) }}</text><text>{{ plan.issued_quantity || 0 }}</text><input class="order-quantity-input" type="number" :value="plan._orderQuantity" @input="(event) => setOrderQuantity(plan, event)" /><view class="line-select" @tap="choosePlanLine(plan)"><text class="line-choice-text">{{ plan.line_code || 'A' }}</text><text class="line-chevron">⌄</text></view></view><view v-if="!filteredPending.length" class="empty-row">暂无未下达订单</view></view></scroll-view>
      <scroll-view class="pending-pagination-scroll" scroll-x><view class="pending-pagination"><text class="selected-summary">已选择 {{ selectedPendingIds.length }} 条</text><picker class="page-size-picker" :range="pendingPageSizeLabels" @change="onPendingPageSizeChange"><view>{{ pendingPageSizeLabel }} <text class="page-size-chevron">⌄</text></view></picker><button class="page-nav page-icon" :disabled="pendingPage <= 1" @tap="goPendingPage(pendingPage - 1)">‹</button><text class="page-indicator">第 {{ pendingPage }} 页 / 共 {{ pendingTotalPages }} 页</text><input class="page-number-input" type="number" v-model="pendingPageInput" confirm-type="done" @confirm="jumpPendingPage" /><button class="page-jump" @tap="jumpPendingPage">跳转</button><button class="page-nav page-icon" :disabled="pendingPage >= pendingTotalPages" @tap="goPendingPage(pendingPage + 1)">›</button><button class="primary inline-issue-button" :disabled="issuing || !selectedPendingIds.length" @tap="assignSelected">{{ issuing ? '正在处理…' : '计划下达' }}</button></view></scroll-view>
    </view>
    <view v-if="isOrderRelease" class="panel"><view class="panel-head"><view class="panel-title">生产计划</view></view><schedule-table :rows="filteredIssued" :planner="true" :dispatchable="true" @issue="issueOne" @cancel="cancelOne" @change-quantity="setDispatchQuantity" /></view>
    <template v-if="isPlanRelease">
      <view class="panel"><view class="panel-head"><view class="panel-title">未下达订单</view><view class="panel-tools"><view class="toolbar-button" @tap="manualRefresh">刷新</view><view class="search-button" @tap="toggleManagerSearch">⌕</view></view></view><schedule-table :rows="mergedManagerRows" :planner="false" :manager-layout="true" :dispatchable="true" :editable-line="true" :line-action-sheet="true" :editable-time="true" :selectable="true" :show-actions="false" :selected-ids="selectedManagerIds" @toggle-select="toggleManagerSelect" @line-change="changeManagerLine" @time-change="changeManagerTime" @change-quantity="setDispatchQuantity" /></view>
      <view class="panel-foot manager-foot"><text>已选择 {{ selectedManagerIds.length }} 条</text><button class="primary" :disabled="!selectedManagerIds.length" @tap="confirmManagerSelected">下达计划</button></view>
      <view class="panel production-plan-panel">
        <view class="panel-head"><view class="panel-title">生产计划</view><view class="panel-tools"><view class="toolbar-button" @tap="manualRefresh">刷新</view><view class="history-button" @tap="toggleHistory">计划查询</view></view></view>
        <view class="plan-control-row"><input v-model="planKeyword" class="plan-inline-search" placeholder="计划编号/订单编号" /><view class="operation-log-button" @tap="openOperationLogs">计划操作记录</view></view>
        <view class="date-filter-strip plan-date-filter-strip"><view class="date-filter-field"><text>开始日期</text><picker mode="date" :value="planCompletionStart" @change="(event) => onPlanCompletionDateChange('start', event)"><view>{{ planCompletionStart }}</view></picker></view><view class="date-filter-field"><text>结束日期</text><picker mode="date" :value="planCompletionEnd" @change="(event) => onPlanCompletionDateChange('end', event)"><view>{{ planCompletionEnd }}</view></picker></view><view class="date-filter-field"><text>状态</text><picker :range="planCompletionStatusLabels" :value="planCompletionStatusIndex" @change="onPlanCompletionStatusChange"><view>{{ planCompletionStatusLabels[planCompletionStatusIndex] }}</view></picker></view></view>
        <schedule-table :rows="managerExecutionRows" :planner="false" :manager="true" :manager-layout="true" :issued-plan-layout="true" :show-completion-status="true" :show-actual-receipt="true" :show-order-numbers="true" @completion-status-change="updatePlanCompletionStatus" @cancel="cancelOne" />
        <scroll-view class="plan-summary-strip" scroll-x><view class="plan-summary-content"><view v-for="row in planSummaryRows" :key="row.line_code" class="plan-summary-line"><ExpandableText class="plan-summary-line-name" :value="`${row.line_code}产线`" /><ExpandableText :value="`计划总数 ${row.planned_quantity}`" /><ExpandableText :value="`完工总数 ${row.actual_quantity}`" /><ExpandableText :value="`预计时间 ${summaryDurationText(row)}`" /></view></view></scroll-view>
      </view>
    </template>
    <template v-if="isUnifiedRelease">
      <view class="panel production-plan-panel">
        <view class="panel-head"><view class="panel-title">生产计划</view><view class="panel-tools"><view class="toolbar-button" @tap="manualRefresh">刷新</view><view class="history-button" @tap="toggleHistory">计划查询</view></view></view>
        <view class="plan-control-row"><input v-model="planKeyword" class="plan-inline-search" placeholder="计划编号/订单编号" /><view class="operation-log-button" @tap="openOperationLogs">计划操作记录</view></view>
        <view class="date-filter-strip plan-date-filter-strip"><view class="date-filter-field"><text>开始日期</text><picker mode="date" :value="planCompletionStart" @change="(event) => onPlanCompletionDateChange('start', event)"><view>{{ planCompletionStart }}</view></picker></view><view class="date-filter-field"><text>结束日期</text><picker mode="date" :value="planCompletionEnd" @change="(event) => onPlanCompletionDateChange('end', event)"><view>{{ planCompletionEnd }}</view></picker></view><view class="date-filter-field"><text>状态</text><picker :range="planCompletionStatusLabels" :value="planCompletionStatusIndex" @change="onPlanCompletionStatusChange"><view>{{ planCompletionStatusLabels[planCompletionStatusIndex] }}</view></picker></view></view>
        <schedule-table :rows="unifiedPlanRows" :planner="false" :manager="true" :manager-layout="true" :issued-plan-layout="true" :show-completion-status="true" :show-actual-receipt="true" :show-order-numbers="true" :editable-line="false" :editable-time="false" @completion-status-change="updatePlanCompletionStatus" @cancel="cancelOne" />
        <scroll-view class="plan-summary-strip" scroll-x><view class="plan-summary-content"><view v-for="row in planSummaryRows" :key="row.line_code" class="plan-summary-line"><ExpandableText class="plan-summary-line-name" :value="`${row.line_code}产线`" /><ExpandableText :value="`计划总数 ${row.planned_quantity}`" /><ExpandableText :value="`完工总数 ${row.actual_quantity}`" /><ExpandableText :value="`预计时间 ${summaryDurationText(row)}`" /></view></view></scroll-view>
      </view>
    </template>
  </view>
  <view v-else class="forbidden">当前账号没有排产计划权限</view>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onShow, onHide, onUnload } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../store/userStore'
import { getBackendSchedulePlans, getBackendSchedulePlansPage, getBackendScheduleOperationLogs, syncBackendU9ScheduleSource, assignBackendSchedulePlan, confirmBackendSchedulePlan, issueBackendSchedulePlan, issueBackendSchedulePlansBatch, cancelBackendSchedulePlan, updateBackendScheduleDispatchCompletionStatus } from '../api/agentback'
import ExpandableText from './ExpandableText.vue'
import ScheduleTable from './ScheduleTable.vue'

const props = defineProps({
  mode: { type: String, default: 'order' },
  refreshSequence: { type: Number, default: 0 }
})

initUserStore()
// Keep a stable function reference before async functions are transformed by
// the WeChat compiler. Otherwise its generated temporary variables can shadow
// the imported userStore module inside loadAll().
const readCurrentAgentUser = getCurrentUser
const user = ref(readCurrentAgentUser())
const canAccess = computed(() => !!(user.value && ['admin', 'manager', 'system_admin'].includes(user.value.role)))
const isManager = computed(() => user.value && ['admin', 'manager', 'system_admin'].includes(user.value.role))
const isOrderRelease = computed(() => isManager.value && props.mode === 'order')
const isPlanRelease = computed(() => isManager.value && props.mode === 'plan')
const isUnifiedRelease = computed(() => isManager.value && props.mode === 'unified')
const pending = ref([]); const issued = ref([]); const historyRows = ref([]); const loadError = ref(''); const loading = ref(false); const issuing = ref(false); const selectedPendingIds = ref([]); const selectedManagerIds = ref([])
const pendingKeyword = ref(''); const pendingCreatedOrder = ref('desc'); const managerKeyword = ref(''); const managerStatus = ref('all'); const pendingSearchVisible = ref(false); const managerSearchVisible = ref(false); const historyVisible = ref(false); const historyLoaded = ref(false); const historyLoading = ref(false)
const pendingPageSizeOptions = [10, 30, 50]
const pendingPageSizeLabels = pendingPageSizeOptions.map((value) => `${value}条/页`)
const pendingPageSize = ref(10)
const pendingPage = ref(1)
const pendingPageInput = ref('1')
const pendingTotalCount = ref(0)
const lineOptions = ['A', 'B']; const managerStatusOptions = ['全部', '未下达', '已下达', '已完成', '停止']
function formatLocalDate(value) {
  const date = value instanceof Date ? value : new Date(value)
  const pad = (part) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
function localDateOffset(days) {
  const value = new Date()
  value.setDate(value.getDate() + days)
  return formatLocalDate(value)
}
const pendingCreatedStart = ref(localDateOffset(-3))
const pendingCreatedEnd = ref(localDateOffset(0))
const planCompletionStart = ref(localDateOffset(0))
const planCompletionEnd = ref(localDateOffset(0))
const planCompletionStatusValues = ['all', 'uncompleted', 'completed']
const planCompletionStatusLabels = ['全部', '未完成', '完成']
const planCompletionStatus = ref('all')
const planKeyword = ref('')
const operationLogVisible = ref(false)
const operationLogLoading = ref(false)
const operationLogRows = ref([])
const operationLogStart = ref(localDateOffset(0))
const operationLogEnd = ref(localDateOffset(0))
const planCompletionStatusIndex = computed(() => Math.max(0, planCompletionStatusValues.indexOf(planCompletionStatus.value)))
const managerStatusLabel = computed(() => managerStatusOptions[['all', 'assigned', 'issued', 'completed', 'stopped'].indexOf(managerStatus.value)] || '全部')
const plannerSearchVisible = ref(false)
const orderSearchRows = ref([])
const orderSearchLoading = ref(false)
const orderSearchError = ref('')
function formatSearchDate(value) {
  const date = value instanceof Date ? value : new Date(value)
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}
const searchStart = ref('')
const searchEnd = ref('')
const searchStatus = ref('all')
const searchScope = ref('all')
const searchStatusOptions = ['全部', '未下达', '已下达', '已执行', '已完成', '停止']
const searchStatusLabel = computed(() => searchStatusOptions[['all', 'pending', 'issued', 'in_progress', 'completed', 'stopped'].indexOf(searchStatus.value)] || '全部')
const managerSearchStart = ref(''); const managerSearchEnd = ref(''); const managerSearchStatus = ref('all'); const managerSearchStatusOptions = ['全部', '未下达', '已下达', '已执行', '已完成', '停止']; const managerSearchStatusValues = ['all', 'pending', 'issued', 'in_progress', 'completed', 'stopped']; const managerSearchStatusLabel = computed(() => managerSearchStatusOptions[managerSearchStatusValues.indexOf(managerSearchStatus.value)] || '全部')
const timePickerRanges = [Array.from({ length: 16 }, (_, index) => String(2020 + index)), Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, '0')), Array.from({ length: 31 }, (_, index) => String(index + 1).padStart(2, '0')), Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0')), Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0')), Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'))]
const releasableRows = computed(() => pending.value)
const filteredPendingRows = computed(() => pending.value)
const pendingTotalPages = computed(() => Math.max(1, Math.ceil(pendingTotalCount.value / pendingPageSize.value)))
const filteredPending = computed(() => pending.value)
const pendingPageSizeLabel = computed(() => `${pendingPageSize.value}条/页`)
const filteredIssued = computed(() => issued.value.filter((row) => String(row.status) === 'issued'))
const filteredManagerRows = computed(() => filterRows(issued.value, managerKeyword.value, managerStatus.value, true).filter((row) => ['issued', 'in_progress'].includes(String(row.status)) && Number(row.remaining_quantity || 0) > 0))
const mergedManagerRows = computed(() => mergeForDisplay(filteredManagerRows.value))
const executionRows = computed(() => buildExecutionRows(issued.value))
const dateFilteredExecutionRows = computed(() => executionRows.value.filter((row) => isWithinDateRange(row.planned_time, planCompletionStart.value, planCompletionEnd.value)))
const keywordFilteredExecutionRows = computed(() => {
  const keyword = String(planKeyword.value || '').trim().toLowerCase()
  if (!keyword) return dateFilteredExecutionRows.value
  return dateFilteredExecutionRows.value.filter((row) => {
    const planNumber = String(row.plan_number || row.plan_no || '').toLowerCase()
    const orderNumbers = Array.isArray(row.order_numbers) ? row.order_numbers.join(' ') : String(row.order_numbers || '')
    return planNumber.includes(keyword) || orderNumbers.toLowerCase().includes(keyword)
  })
})
const managerExecutionRows = computed(() => keywordFilteredExecutionRows.value.filter((row) => planCompletionStatus.value === 'all' || row.completion_status === planCompletionStatus.value))
const allPendingSelected = computed(() => filteredPending.value.length > 0 && filteredPending.value.every((row) => selectedPendingIds.value.includes(row.id)))
const allManagerSelected = computed(() => mergedManagerRows.value.length > 0 && mergedManagerRows.value.every((row) => selectedManagerIds.value.includes(row.id)))
const unifiedPlanRows = computed(() => managerExecutionRows.value)
const planSummaryRows = computed(() => productionPlanSummary(managerExecutionRows.value))
const PENDING_SEARCH_DEBOUNCE_MS = 3000
let pendingReloadTimer = null
function clearPendingReloadTimer() {
  if (!pendingReloadTimer) return
  clearTimeout(pendingReloadTimer)
  pendingReloadTimer = null
}
watch(pendingKeyword, () => {
  pendingPage.value = 1
  pendingPageInput.value = '1'
  clearPendingReloadTimer()
  pendingReloadTimer = setTimeout(() => {
    pendingReloadTimer = null
    void loadPendingPage()
  }, PENDING_SEARCH_DEBOUNCE_MS)
})
watch(pendingPageSize, () => {
  pendingPage.value = 1
  pendingPageInput.value = '1'
  void loadPendingPage()
})
watch([pendingPage, pendingTotalPages], () => {
  if (pendingPage.value > pendingTotalPages.value) pendingPage.value = pendingTotalPages.value
  if (pendingPage.value < 1) pendingPage.value = 1
  pendingPageInput.value = String(pendingPage.value)
})
function filterByTimeStatus(rows, startText, endText, status) { const start = startText ? Date.parse(String(startText).replace(' ', 'T')) : null; const end = endText ? Date.parse(String(endText).replace(' ', 'T')) : null; return rows.filter((row) => { const value = Date.parse(String(row.planned_time || row.source_created_at || '').replace(' ', 'T')); if (start !== null && (!Number.isFinite(value) || value < start)) return false; if (end !== null && (!Number.isFinite(value) || value > end)) return false; return !status || status === 'all' || String(row.status) === status }) }
const searchRows = computed(() => filterByTimeStatus(searchScope.value === 'history' ? historyRows.value : orderSearchRows.value, searchStart.value, searchEnd.value, searchStatus.value)); const managerSearchRows = computed(() => filterByTimeStatus(orderSearchRows.value, managerSearchStart.value, managerSearchEnd.value, managerSearchStatus.value))
const searchResultLabel = computed(() => searchScope.value === 'all' && orderSearchLoading.value ? '正在查询全部订单…' : searchScope.value === 'all' && orderSearchError.value ? `查询失败：${orderSearchError.value}` : `搜索结果：${searchRows.value.length} 条`)
const managerSearchResultLabel = computed(() => orderSearchLoading.value ? '正在查询全部订单…' : orderSearchError.value ? `查询失败：${orderSearchError.value}` : `搜索结果：${managerSearchRows.value.length} 条`)
const searchPageSize = ref(10); const searchPage = ref(1); const searchPageInput = ref('1')
const managerSearchPageSize = ref(10); const managerSearchPage = ref(1); const managerSearchPageInput = ref('1')
const historyPageSize = ref(10); const historyPage = ref(1); const historyPageInput = ref('1')
const searchTotalPages = computed(() => Math.max(1, Math.ceil(searchRows.value.length / searchPageSize.value)))
const managerSearchTotalPages = computed(() => Math.max(1, Math.ceil(managerSearchRows.value.length / managerSearchPageSize.value)))
const historyTotalPages = computed(() => Math.max(1, Math.ceil(historyRows.value.length / historyPageSize.value)))
const searchPagedRows = computed(() => searchRows.value.slice((Math.min(searchPage.value, searchTotalPages.value) - 1) * searchPageSize.value, Math.min(searchPage.value, searchTotalPages.value) * searchPageSize.value))
const managerSearchPagedRows = computed(() => managerSearchRows.value.slice((Math.min(managerSearchPage.value, managerSearchTotalPages.value) - 1) * managerSearchPageSize.value, Math.min(managerSearchPage.value, managerSearchTotalPages.value) * managerSearchPageSize.value))
const historyPagedRows = computed(() => historyRows.value.slice((Math.min(historyPage.value, historyTotalPages.value) - 1) * historyPageSize.value, Math.min(historyPage.value, historyTotalPages.value) * historyPageSize.value))
watch([searchRows, searchPageSize], () => goSearchPage(1))
watch([managerSearchRows, managerSearchPageSize], () => goManagerSearchPage(1))
watch([historyRows, historyPageSize], () => goHistoryPage(1))
function filterRows(rows, keyword, status = 'all', manager = false) { const query = String(keyword || '').trim().toLowerCase(); return rows.filter((row) => { if (query && ![row.plan_no, row.product_code, row.product_name].some((value) => String(value || '').toLowerCase().includes(query))) return false; if (!manager || !status || status === 'all') return true; if (status === 'assigned') return String(row.status) === 'issued'; if (status === 'issued') return String(row.status) === 'in_progress'; return String(row.status) === status }) }
function latestDispatchQuantity(row) { const dispatches = Array.isArray(row && row.dispatches) ? row.dispatches.filter((item) => item && item.status !== 'cancelled') : []; return dispatches.length ? Number(dispatches[dispatches.length - 1].dispatch_quantity || 0) : 0 }
function mergeForDisplay(rows) { const groups = new Map(); rows.forEach((row) => { // 领料数量、产线都属于合并条件；任一不同都必须分开显示和下达。
  const pickQuantity = Number(row.pick_quantity || 0); const lineCode = String(row.line_code || 'A').trim().toUpperCase(); const key = `${row.merge_key || row.id}|line:${lineCode}|pick:${pickQuantity}`; if (!groups.has(key)) groups.set(key, { ...row, _members: [] }); groups.get(key)._members.push(row) }); return Array.from(groups.values()).map((group) => { const members = group._members; return { ...group, plan_no: members.map((row) => row.plan_no).filter(Boolean).filter((value, index, list) => list.indexOf(value) === index).join('|'), product_code: members.map((row) => row.product_code).filter(Boolean).filter((value, index, list) => list.indexOf(value) === index).join('|'), planned_quantity: members.reduce((sum, row) => sum + Number(row.planned_quantity || 0), 0), issued_quantity: members.reduce((sum, row) => sum + Number(row.issued_quantity || 0), 0), dispatch_quantity: members.reduce((sum, row) => sum + latestDispatchQuantity(row), 0), actual_quantity: members.reduce((sum, row) => sum + Number(row.actual_quantity || 0), 0), pick_quantity: members.length > 1 ? members.map((row) => Number(row.pick_quantity || 0)).join('|') : (members[0] ? Number(members[0].pick_quantity || 0) : 0), remaining_quantity: members.reduce((sum, row) => sum + Number(row.remaining_quantity || 0), 0), status: members.some((row) => row.status === 'in_progress') ? 'in_progress' : members[0].status, _members: members } }) }
function planCompletionState(dispatches, plannedQuantity, actualQuantity) {
  const rows = Array.isArray(dispatches) ? dispatches : []
  const isStopped = rows.length > 0 && rows.every((row) => String(row && row.completion_status || '') === 'stopped')
  if (isStopped) return { status: 'stopped', highlight: '', isStopped: true }
  const defaultStatus = Number(actualQuantity || 0) >= Number(plannedQuantity || 0) ? 'completed' : 'uncompleted'
  const overrides = [...new Set(rows.map((row) => String(row && row.completion_status_override || '')).filter((value) => ['completed', 'uncompleted'].includes(value)))]
  const hasGroupOverride = overrides.length === 1 && rows.length > 0 && rows.every((row) => String(row && row.completion_status_override || '') === overrides[0])
  const status = hasGroupOverride ? overrides[0] : defaultStatus
  const highlight = hasGroupOverride && status !== defaultStatus ? (status === 'completed' ? 'yellow' : 'green') : ''
  return { status, highlight, isStopped: false }
}
function buildExecutionRows(rows) {
  const groups = new Map()
  rows.forEach((row) => {
    const dispatches = Array.isArray(row && row.dispatches)
      ? row.dispatches.filter((dispatch) => dispatch && String(dispatch.status) !== 'cancelled' && Number(dispatch.dispatch_quantity || 0) > 0)
      : []
    dispatches.forEach((dispatch) => {
      const planNumber = String(dispatch.dispatch_plan_no || `dispatch-${dispatch.id}`)
      if (!groups.has(planNumber)) groups.set(planNumber, [])
      groups.get(planNumber).push({ row, dispatch })
    })
  })
  return Array.from(groups.entries()).map(([planNumber, members]) => {
    const first = members[0]
    const sourcePlans = Array.from(new Map(members.map(({ row }) => [Number(row.id), row])).values())
    const estimateParts = members.map(({ row, dispatch }) => {
      const capacity = Number(row && row.capacity_per_hour)
      if (!Number.isFinite(capacity) || capacity <= 0) return null
      return Math.ceil(Number(dispatch.dispatch_quantity || 0) * 60 / capacity)
    })
    const estimatedDurationMinutes = estimateParts.reduce((sum, minutes) => sum + (minutes === null ? 0 : minutes), 0)
    const unconfiguredCapacityCount = estimateParts.filter((minutes) => minutes === null).length
    const plannedQuantity = members.reduce((sum, { dispatch }) => sum + Number(dispatch.dispatch_quantity || 0), 0)
    const actualQuantity = members.reduce((sum, { dispatch }) => sum + Number(dispatch.actual_quantity || 0), 0)
    const receivedByOrder = new Map()
    members.forEach(({ row, dispatch }) => {
      // Production-plan receipt quantity belongs to this exact JH. A missing
      // JH value means zero; it must not inherit the source order's receipts.
      const quantity = Number(dispatch.plan_received_quantity || 0)
      receivedByOrder.set(Number(row.id), Math.max(receivedByOrder.get(Number(row.id)) || 0, quantity))
    })
    const receivedQuantity = Array.from(receivedByOrder.values()).reduce((sum, quantity) => sum + quantity, 0)
    const completionState = planCompletionState(members.map(({ dispatch }) => dispatch), plannedQuantity, actualQuantity)
    return {
      id: `plan-${planNumber}`,
      plan_number: first.dispatch.dispatch_plan_no || '--',
      plan_no: first.dispatch.dispatch_plan_no || '--',
      order_numbers: Array.from(new Set(members.map(({ row }) => String(row.plan_no || '')).filter(Boolean))),
      product_code: Array.from(new Set(members.map(({ row }) => String(row.product_code || '')).filter(Boolean))).join(' / ') || '--',
      planned_quantity: plannedQuantity,
      issued_quantity: plannedQuantity,
      dispatch_quantity: plannedQuantity,
      pick_quantity: sourcePlans.reduce((sum, row) => sum + Number(row.pick_quantity || 0), 0),
      actual_quantity: actualQuantity,
      completion_status: completionState.status,
      completion_status_highlight: completionState.highlight,
      is_stopped: completionState.isStopped,
      is_current_plan: members.some(({ dispatch }) => Boolean(dispatch.is_current_plan)),
      plan_received_quantity: receivedQuantity,
      actual_receipt_quantity: receivedQuantity,
      planned_time: first.dispatch.planned_time || first.row.planned_time,
      estimated_duration_minutes: estimatedDurationMinutes,
      unconfigured_capacity_count: unconfiguredCapacityCount,
      estimated_duration_text: unconfiguredCapacityCount ? '未配置产能' : durationMinutesText(estimatedDurationMinutes),
      line_code: first.dispatch.line_code || first.row.line_code || 'A',
      issued_by_names: Array.from(new Set(members.map(({ dispatch }) => String(dispatch.issued_by_name || '').trim()).filter(Boolean))),
      issued_at_times: Array.from(new Set(members.map(({ dispatch }) => formatDateTimeSeconds(dispatch.issued_at)).filter((value) => value !== '--'))),
      status: sourcePlans.some((row) => String(row.status) === 'in_progress') ? 'in_progress' : String(sourcePlans[0] && sourcePlans[0].status || 'issued'),
      _members: sourcePlans,
      _dispatches: members.map(({ dispatch }) => dispatch)
    }
  }).sort((left, right) => String(right.plan_number || '').localeCompare(String(left.plan_number || ''), 'zh-CN', { numeric: true, sensitivity: 'base' }))
}
function sourcePlanQuantity(plan) { return Math.max(0, Math.floor(Number(plan && (plan.source_planned_quantity ?? plan.planned_quantity) || 0))) }
function remainingQuantity(plan) { return Math.max(0, sourcePlanQuantity(plan) - Math.max(0, Math.floor(Number(plan && plan.issued_quantity || 0)))) }
function planReceivedQuantity(plan) { return Math.max(0, Math.floor(Number(plan && (plan.plan_received_quantity ?? plan.actual_receipt_quantity) || 0))) }
function orderReceivedQuantity(plan) { return Math.max(0, Math.floor(Number(plan && (plan.order_received_quantity ?? plan.actual_receipt_quantity ?? plan.plan_received_quantity) || 0))) }
function inboundRemainingQuantity(plan) { return Math.max(0, sourcePlanQuantity(plan) - orderReceivedQuantity(plan)) }
function initialReleaseQuantity(plan) { return inboundRemainingQuantity(plan) }
function capacityText(plan) { const capacity = Number(plan && plan.capacity_per_hour || 0); if (!Number.isFinite(capacity) || capacity <= 0) return '未配置'; return `${capacity} ${plan.capacity_unit || '件/小时'}` }
function formatDateOnly(value) { if (!value) return '--'; const text = String(value).replace('T', ' '); return text.length >= 10 ? text.slice(0, 10) : text }
function formatDateTime(value) { if (!value) return '--'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function formatDateTimeSeconds(value) { if (!value) return '--'; const text = String(value).replace('T', ' '); return text.length >= 19 ? text.slice(0, 19) : text }
function isWithinDateRange(value, start, end) {
  const target = String(value || '').replace('T', ' ').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(target)) return false
  return (!start || target >= start) && (!end || target <= end)
}
function productionPlanSummary(rows) {
  const summaries = new Map(['A', 'B'].map((lineCode) => [lineCode, { line_code: lineCode, planned_quantity: 0, actual_quantity: 0, estimated_duration_minutes: 0, unconfigured_capacity_count: 0 }]))
  ;(rows || []).forEach((row) => {
    const summary = summaries.get(String(row.line_code || 'A').trim().toUpperCase())
    if (!summary) return
    summary.planned_quantity += Number(row.planned_quantity || 0)
    summary.actual_quantity += Number(row.actual_quantity || 0)
    summary.estimated_duration_minutes += Number(row.estimated_duration_minutes || 0)
    summary.unconfigured_capacity_count += Number(row.unconfigured_capacity_count || 0)
  })
  return Array.from(summaries.values())
}
function summaryDurationText(row) {
  const minutes = Number(row && row.estimated_duration_minutes || 0)
  const missing = Number(row && row.unconfigured_capacity_count || 0)
  if (!missing) return minutes ? durationMinutesText(minutes) : '0分钟'
  if (!minutes) return `未配置产能（${missing}项）`
  return `${durationMinutesText(minutes)}（另有${missing}项未配置）`
}
function defaultCompletionTime(now = new Date()) { const value = new Date(new Date(now).getTime() + 24 * 60 * 60 * 1000); const pad = (part) => String(part).padStart(2, '0'); return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ${pad(value.getHours())}:${pad(value.getMinutes())}` }
function withDefaultCompletionTime(row) { const isNewPending = String(row && row.status || 'pending') === 'pending' && Number(row && row.issued_quantity || 0) === 0 && !(row && row.cancelled_at); return isNewPending ? { ...row, planned_time: defaultCompletionTime() } : row }
function inputPlanTime(plan) { const value = plan && (plan.planned_time || plan.source_created_at); return value ? String(value).replace('T', ' ').slice(0, 16) : '' }
function normalizePlanTime(value) { const text = String(value || '').trim().replace(' ', 'T'); return text ? (text.length === 16 ? text + ':00+08:00' : text) : null }
function isPendingSelected(id) { return selectedPendingIds.value.includes(id) }; function togglePending(plan) { selectedPendingIds.value = isPendingSelected(plan.id) ? selectedPendingIds.value.filter((item) => item !== plan.id) : selectedPendingIds.value.concat(plan.id) }; function toggleAllPending() { if (allPendingSelected.value) selectedPendingIds.value = selectedPendingIds.value.filter((id) => !filteredPending.value.some((row) => row.id === id)); else selectedPendingIds.value = Array.from(new Set(selectedPendingIds.value.concat(filteredPending.value.map((row) => row.id)))) }
function onPendingPageSizeChange(event) {
  const index = Number(event && event.detail ? event.detail.value : 0)
  pendingPageSize.value = pendingPageSizeOptions[index] || 10
}
function onPendingPageInput(event) {
  pendingPageInput.value = String(event && event.detail ? event.detail.value || '' : '')
}
function goPendingPage(page) {
  const target = Math.min(Math.max(1, Number(page) || 1), pendingTotalPages.value)
  pendingPage.value = target
  pendingPageInput.value = String(target)
  void loadPendingPage()
}
function jumpPendingPage() { goPendingPage(pendingPageInput.value) }
function togglePendingCreatedOrder() { pendingCreatedOrder.value = pendingCreatedOrder.value === 'asc' ? 'desc' : 'asc'; goPendingPage(1) }
function onPendingCreatedDateChange(kind, event) {
  const value = String(event && event.detail ? event.detail.value || '' : '')
  if (!value) return
  if (kind === 'start') pendingCreatedStart.value = value
  else pendingCreatedEnd.value = value
  if (pendingCreatedStart.value > pendingCreatedEnd.value) {
    if (kind === 'start') pendingCreatedEnd.value = value
    else pendingCreatedStart.value = value
  }
  pendingPage.value = 1
  pendingPageInput.value = '1'
  void loadPendingPage(true)
}
function onPlanCompletionDateChange(kind, event) {
  const value = String(event && event.detail ? event.detail.value || '' : '')
  if (!value) return
  if (kind === 'start') planCompletionStart.value = value
  else planCompletionEnd.value = value
  if (planCompletionStart.value > planCompletionEnd.value) {
    if (kind === 'start') planCompletionEnd.value = value
    else planCompletionStart.value = value
  }
}
function onPlanCompletionStatusChange(event) {
  planCompletionStatus.value = planCompletionStatusValues[Number(event && event.detail ? event.detail.value : 0)] || 'all'
}
function openOperationLogs() { operationLogVisible.value = true; loadOperationLogs() }
function closeOperationLogs() { operationLogVisible.value = false }
function onOperationLogDateChange(kind, event) {
  const value = String(event && event.detail ? event.detail.value || '' : '')
  if (!value) return
  if (kind === 'start') operationLogStart.value = value
  else operationLogEnd.value = value
  if (operationLogStart.value > operationLogEnd.value) {
    if (kind === 'start') operationLogEnd.value = value
    else operationLogStart.value = value
  }
}
function operationOrderNumbers(row) { return Array.isArray(row && row.order_numbers) ? row.order_numbers.join('、') || '—' : String(row && row.order_numbers || '—') }
async function loadOperationLogs() {
  if (operationLogLoading.value) return
  operationLogLoading.value = true
  try {
    const result = await getBackendScheduleOperationLogs(operationLogStart.value, operationLogEnd.value)
    operationLogRows.value = Array.isArray(result) ? result : []
  } catch (error) {
    operationLogRows.value = []
    uni.showToast({ title: error.message || '计划操作记录读取失败', icon: 'none' })
  } finally {
    operationLogLoading.value = false
  }
}
function pageTarget(value, total) { return Math.min(Math.max(1, Number(value) || 1), total.value) }
function goSearchPage(page) { searchPage.value = pageTarget(page, searchTotalPages); searchPageInput.value = String(searchPage.value) }
function jumpSearchPage() { goSearchPage(searchPageInput.value) }
function onSearchPageSizeChange(event) { searchPageSize.value = pendingPageSizeOptions[Number(event?.detail?.value) || 0] || 10; goSearchPage(1) }
function goManagerSearchPage(page) { managerSearchPage.value = pageTarget(page, managerSearchTotalPages); managerSearchPageInput.value = String(managerSearchPage.value) }
function jumpManagerSearchPage() { goManagerSearchPage(managerSearchPageInput.value) }
function onManagerSearchPageSizeChange(event) { managerSearchPageSize.value = pendingPageSizeOptions[Number(event?.detail?.value) || 0] || 10; goManagerSearchPage(1) }
function goHistoryPage(page) { historyPage.value = pageTarget(page, historyTotalPages); historyPageInput.value = String(historyPage.value) }
function jumpHistoryPage() { goHistoryPage(historyPageInput.value) }
function onHistoryPageSizeChange(event) { historyPageSize.value = pendingPageSizeOptions[Number(event?.detail?.value) || 0] || 10; goHistoryPage(1) }
function setPlanLine(plan, event) { plan.line_code = lineOptions[Number(event.detail.value)] || 'A' }
function choosePlanLine(plan) { uni.showActionSheet({ itemList: ['A', 'B'], success: (result) => { plan.line_code = lineOptions[Number(result.tapIndex)] || 'A' } }) }
function setOrderQuantity(plan, event) {
  const raw = event && event.detail ? String(event.detail.value ?? '') : String(event ?? '')
  plan._orderQuantity = raw.trim() === '' ? '' : Math.max(0, Math.floor(Number(raw) || 0))
}
function estimatedDurationText(plan) {
  const capacity = Number(plan && plan.capacity_per_hour || 0)
  if (!Number.isFinite(capacity) || capacity <= 0) return '未配置产能'
  const quantity = Number(plan && plan._orderQuantity)
  if (!Number.isFinite(quantity) || quantity <= 0) return '--'
  const minutes = Math.ceil(quantity * 60 / capacity)
  return durationMinutesText(minutes)
}
function durationMinutesText(minutes) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest}分钟`
  return rest ? `${hours}小时${rest}分钟` : `${hours}小时`
}
function completionDate(plan) { const value = inputPlanTime(plan); return /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : new Date().toISOString().slice(0, 10) }
function completionTime(plan) { const value = inputPlanTime(plan); return /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(value) ? value.slice(11, 16) : '00:00' }
function setCompletionDate(plan, event) { const date = event && event.detail ? event.detail.value : ''; if (date) plan.planned_time = `${date} ${completionTime(plan)}` }
function setCompletionTime(plan, event) { const time = event && event.detail ? event.detail.value : ''; if (time) plan.planned_time = `${completionDate(plan)} ${time}` }
function setDispatchQuantity(plan, event) { const raw = event && event.detail ? event.detail.value : event; plan._dispatchQuantity = Math.max(0, Math.floor(Number(raw || 0))) }
function orderSearchStatusLabel(status) { return ({ pending: '未下达', issued: '已下达', in_progress: '已执行', completed: '已完成', stopped: '停止' })[String(status || '')] || '--' }
async function loadOrderSearchRows() {
  orderSearchLoading.value = true
  orderSearchError.value = ''
  orderSearchRows.value = []
  try {
    // The active view is unpaginated and read-only; keep fully received pending orders out like Web.
    const rows = await getBackendSchedulePlans('active')
    orderSearchRows.value = (rows || []).filter((row) => String(row.status) !== 'pending' || planReceivedQuantity(row) < sourcePlanQuantity(row))
  } catch (error) {
    orderSearchRows.value = []
    orderSearchError.value = error.message || '订单查询失败'
  } finally {
    orderSearchLoading.value = false
  }
}
function openPlannerSearch(scope = 'all') { searchScope.value = scope; if (scope === 'history') { historyVisible.value = false; void loadHistoryRows() } else { void loadOrderSearchRows() }; plannerSearchVisible.value = true }
function closePlannerSearch() { plannerSearchVisible.value = false }
function setSearchTime(kind, event) { if (kind === 'start') searchStart.value = event.detail.value; else searchEnd.value = event.detail.value }
function timePickerValue(value, kind) { const fallback = new Date(Date.now() + (kind === 'start' ? -24 * 60 * 60 * 1000 : 0)); const text = String(value || ''); const match = text.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})$/); const date = match ? match.slice(1).map(Number) : [fallback.getFullYear(), fallback.getMonth() + 1, fallback.getDate(), fallback.getHours(), fallback.getMinutes(), fallback.getSeconds()]; return [date[0] - 2020, date[1] - 1, date[2] - 1, date[3], date[4], date[5]].map((index, position) => Math.max(0, Math.min(index, timePickerRanges[position].length - 1))) }
function selectedDateTime(event) { const indices = event && event.detail && Array.isArray(event.detail.value) ? event.detail.value : []; const values = indices.map((index, position) => timePickerRanges[position][Number(index)] || timePickerRanges[position][0]); return values.length === 6 ? `${values[0]}-${values[1]}-${values[2]} ${values[3]}:${values[4]}:${values[5]}` : '' }
function setSearchDateTime(kind, event) { const value = selectedDateTime(event); if (kind === 'start') searchStart.value = value; else searchEnd.value = value }
function setManagerSearchDateTime(kind, event) { const value = selectedDateTime(event); if (kind === 'start') managerSearchStart.value = value; else managerSearchEnd.value = value }
function applyPlannerSearch() {
  const valid = (value) => !value || /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(String(value).trim())
  if (!valid(searchStart.value) || !valid(searchEnd.value)) return uni.showToast({ title: '时间格式应为 YYYY-MM-DD HH:mm:ss', icon: 'none' })
  if (searchStart.value && searchEnd.value && Date.parse(searchStart.value.replace(' ', 'T')) > Date.parse(searchEnd.value.replace(' ', 'T'))) return uni.showToast({ title: '开始时间不能晚于结束时间', icon: 'none' })
}
function onSearchStatusChange(event) { searchStatus.value = ['all', 'pending', 'issued', 'in_progress', 'completed', 'stopped'][Number(event.detail.value)] || 'all' }
function clearPlannerSearch() { searchStart.value = ''; searchEnd.value = ''; searchStatus.value = 'all' }
function togglePendingSearch() { openPlannerSearch() }; function toggleManagerSearch() { managerSearchVisible.value = true; void loadOrderSearchRows() }; function closeManagerSearch() { managerSearchVisible.value = false }; function clearManagerSearch() { managerSearchStart.value = ''; managerSearchEnd.value = ''; managerSearchStatus.value = 'all' }; function applyManagerSearch() { const valid = (value) => !value || /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(String(value).trim()); if (!valid(managerSearchStart.value) || !valid(managerSearchEnd.value)) return uni.showToast({ title: '请选择完整时间', icon: 'none' }); if (managerSearchStart.value && managerSearchEnd.value && Date.parse(managerSearchStart.value.replace(' ', 'T')) > Date.parse(managerSearchEnd.value.replace(' ', 'T'))) return uni.showToast({ title: '开始时间不能晚于结束时间', icon: 'none' }) }
function onManagerSearchStatusChange(event) { managerSearchStatus.value = managerSearchStatusValues[Number(event.detail.value)] || 'all' }; function toggleHistory() { historyVisible.value = true; void loadHistoryRows() }; function closeHistory() { historyVisible.value = false }; function onManagerStatusChange(event) { managerStatus.value = ['all', 'assigned', 'issued', 'completed', 'stopped'][Number(event.detail.value)] || 'all' }
function toggleManagerSelect(plan) { selectedManagerIds.value = selectedManagerIds.value.includes(plan.id) ? selectedManagerIds.value.filter((id) => id !== plan.id) : selectedManagerIds.value.concat(plan.id) }
async function changeManagerLine(plan, event) { const lineCode = ['A', 'B'][Number(event.detail.value)] || 'A'; const members = Array.isArray(plan._members) && plan._members.length ? plan._members : [plan]; try { for (const member of members) await assignBackendSchedulePlan(member.id, { lineCode, plannedTime: normalizePlanTime(inputPlanTime(member)) }); uni.showToast({ title: '产线已修改', icon: 'success' }); await loadAll(true) } catch (error) { uni.showToast({ title: error.message || '产线修改失败', icon: 'none' }) } }
async function changeManagerTime(plan, kind, event) { const value = event && event.detail ? String(event.detail.value || '') : ''; if (!value) return; const current = inputPlanTime(plan) || `${new Date().toISOString().slice(0, 10)} 00:00`; const date = kind === 'date' ? value : current.slice(0, 10); const time = kind === 'time' ? value : (current.slice(11, 16) || '00:00'); const plannedTime = `${date} ${time}`; const members = Array.isArray(plan._members) && plan._members.length ? plan._members : [plan]; try { for (const member of members) await assignBackendSchedulePlan(member.id, { lineCode: member.line_code || 'A', plannedTime: normalizePlanTime(plannedTime) }); uni.showToast({ title: '计划完成时间已修改', icon: 'success' }); await loadAll(true) } catch (error) { uni.showToast({ title: error.message || '计划完成时间修改失败', icon: 'none' }) } }
async function confirmManagerSelected() {
  const rows = mergedManagerRows.value.filter((row) => selectedManagerIds.value.includes(row.id))
  if (!rows.length) return uni.showToast({ title: '请先选择计划', icon: 'none' })
  try {
    for (const row of rows) {
      const members = (Array.isArray(row._members) && row._members.length ? row._members : [row])
        .slice()
        .sort((left, right) => Number(left.remaining_quantity || 0) - Number(right.remaining_quantity || 0))
      const requested = Math.max(0, Math.floor(Number(row._dispatchQuantity || 0)))
      const currentIssued = members.reduce((sum, member) => sum + Number(member.issued_quantity || 0), 0)
      const available = members.reduce((sum, member) => sum + Number(member.remaining_quantity || 0), 0)
      if (requested <= 0 && currentIssued <= 0) throw new Error(`${row.plan_no || '计划'}请先填写下达数量`)
      if (requested > available) throw new Error(`${row.plan_no || '计划'}下达数量不能超过剩余数量 ${available}`)
      let left = requested
      const items = []
      for (const member of members) {
        if (!left) break
        const quantity = Math.min(left, Number(member.remaining_quantity || 0))
        if (quantity <= 0) continue
        items.push({
          schedulePlanId: member.id,
          quantity,
          lineCode: member.line_code || 'A',
          plannedTime: normalizePlanTime(inputPlanTime(member))
        })
        left -= quantity
      }
      if (items.length) await issueBackendSchedulePlansBatch(items)
      for (const member of members) await confirmBackendSchedulePlan(member.id)
    }
    selectedManagerIds.value = []
    uni.showToast({ title: '计划已下达', icon: 'success' })
    await loadAll(true)
  } catch (error) {
    uni.showToast({ title: error.message || '下达计划失败', icon: 'none' })
  }
}
const SCHEDULE_CACHE_TTL_MS = 30 * 1000
function scheduleCacheKey() {
  const current = user.value || {}
  const identity = current.id || current.username || current.account || current.user_id || current.role || 'anonymous'
  return `agent_schedule_board_v3:${identity}`
}
function applyCoreScheduleRows(pendingRows, pendingTotal, issuedRows) {
  pendingTotalCount.value = Number(pendingTotal || 0)
  pending.value = (pendingRows || [])
    .map(withDefaultCompletionTime)
    .map((row) => ({ ...row, _orderQuantity: initialReleaseQuantity(row) }))
  issued.value = (issuedRows || [])
    .map((row) => ({
      ...row,
      _orderQuantity: initialReleaseQuantity(row),
      _dispatchQuantity: 0
    }))
  selectedPendingIds.value = selectedPendingIds.value
    .filter((id) => releasableRows.value.some((row) => row.id === id))
  selectedManagerIds.value = selectedManagerIds.value
    .filter((id) => issued.value.some((row) => (
      row.id === id
      && ['issued', 'in_progress'].includes(String(row.status))
      && Number(row.remaining_quantity || 0) > 0
    )))
}
function readScheduleCache() {
  try {
    const raw = uni.getStorageSync(scheduleCacheKey())
    const cached = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!cached || Date.now() - Number(cached.savedAt || 0) > SCHEDULE_CACHE_TTL_MS) return null
    if (Number(cached.page) !== pendingPage.value || Number(cached.pageSize) !== pendingPageSize.value) return null
    if (String(cached.keyword || '') !== String(pendingKeyword.value || '')) return null
    if (String(cached.createdOrder || 'asc') !== pendingCreatedOrder.value) return null
    if (String(cached.createdStart || '') !== pendingCreatedStart.value) return null
    if (String(cached.createdEnd || '') !== pendingCreatedEnd.value) return null
    if (!Array.isArray(cached.pendingRows) || !Array.isArray(cached.issuedRows)) return null
    return cached
  } catch (_error) {
    return null
  }
}
function writeScheduleCache(pendingRows, pendingTotal, issuedRows) {
  try {
    uni.setStorageSync(scheduleCacheKey(), JSON.stringify({
      savedAt: Date.now(),
      page: pendingPage.value,
      pageSize: pendingPageSize.value,
      keyword: pendingKeyword.value,
      createdOrder: pendingCreatedOrder.value,
      createdStart: pendingCreatedStart.value,
      createdEnd: pendingCreatedEnd.value,
      pendingTotal: Number(pendingTotal || 0),
      pendingRows: pendingRows || [],
      issuedRows: issuedRows || []
    }))
  } catch (_error) {
    // Storage pressure must not block the live schedule request.
  }
}
async function loadHistoryRows(force = false) {
  if (!canAccess.value || historyLoading.value || (historyLoaded.value && !force)) return
  historyLoading.value = true
  try {
    const history = await getBackendSchedulePlans('history')
    historyRows.value = (history || [])
      .filter((row) => ['completed', 'stopped'].includes(String(row && row.status)))
    historyLoaded.value = true
  } catch (error) {
    loadError.value = error.message || '历史计划加载失败'
  } finally {
    historyLoading.value = false
  }
}
let syncU9BeforeNextScheduleLoad = false
async function loadAll(force = false) {
  if (!canAccess.value) return

  loadError.value = ''
  const syncSource = syncU9BeforeNextScheduleLoad
  syncU9BeforeNextScheduleLoad = false
  let syncWarning = ''
  loading.value = true
  try {
    if (syncSource) {
      try {
        await syncBackendU9ScheduleSource()
      } catch (error) {
        syncWarning = error.message || 'U9同步暂不可用，当前显示最近一次同步的数据'
      }
    }
    if (!force && !syncSource) {
      const cached = readScheduleCache()
      if (cached) {
        applyCoreScheduleRows(cached.pendingRows, cached.pendingTotal, cached.issuedRows)
        return
      }
    }
    const [pendingPageResult, issuedRows] = await Promise.all([
      getBackendSchedulePlansPage('releasable', pendingPage.value, pendingPageSize.value, pendingKeyword.value, pendingCreatedOrder.value, pendingCreatedStart.value, pendingCreatedEnd.value),
      getBackendSchedulePlans('issued')
    ])
    const pendingRows = pendingPageResult.rows
    applyCoreScheduleRows(pendingRows, pendingPageResult.total, issuedRows)
    writeScheduleCache(pendingRows, pendingPageResult.total, issuedRows)
    if (historyLoaded.value) await loadHistoryRows(true)
    if (syncWarning) loadError.value = syncWarning
  } catch (error) {
    loadError.value = error.message || '排产计划加载失败'
  } finally {
    loading.value = false
  }
}
async function loadPendingPage(force = false) {
  clearPendingReloadTimer()
  if (!canAccess.value) return
  if (!force) {
    const cached = readScheduleCache()
    if (cached) {
      applyCoreScheduleRows(cached.pendingRows, cached.pendingTotal, cached.issuedRows)
      return
    }
  }
  loading.value = true
  try {
    const result = await getBackendSchedulePlansPage(
      'releasable',
      pendingPage.value,
      pendingPageSize.value,
      pendingKeyword.value,
      pendingCreatedOrder.value,
      pendingCreatedStart.value,
      pendingCreatedEnd.value
    )
    pendingTotalCount.value = Number(result.total || 0)
    pending.value = (result.rows || [])
      .map(withDefaultCompletionTime)
      .map((row) => ({ ...row, _orderQuantity: initialReleaseQuantity(row) }))
    writeScheduleCache(result.rows, result.total, issued.value)
    selectedPendingIds.value = selectedPendingIds.value
      .filter((id) => pending.value.some((row) => row.id === id))
    loadError.value = ''
  } catch (error) {
    loadError.value = error.message || '排产计划加载失败'
  } finally {
    loading.value = false
  }
}
function selectedPlans() { return releasableRows.value.filter((plan) => selectedPendingIds.value.includes(plan.id)) }
async function assignSelected() {
  const rows = selectedPlans()
  if (!rows.length) return uni.showToast({ title: '请先选择订单', icon: 'none' })
  if (rows.some((row) => !Number.isInteger(Number(row._orderQuantity)) || Number(row._orderQuantity) <= 0)) return uni.showToast({ title: '请填写大于0的下达数量', icon: 'none' })
  issuing.value = true
  try {
    await issueBackendSchedulePlansBatch(rows.map((row) => {
      const quantity = Number(row._orderQuantity)
      return {
        schedulePlanId: row.id,
        quantity,
        orderQuantity: quantity,
        lineCode: row.line_code || 'A',
        plannedTime: normalizePlanTime(inputPlanTime(row))
      }
    }))
    selectedPendingIds.value = []
    uni.showToast({ title: '订单已下达', icon: 'success' })
    await loadAll(true)
  } catch (error) {
    uni.showToast({ title: error.message || '订单下达失败', icon: 'none' })
  } finally {
    issuing.value = false
  }
}
async function issueOne(plan) { if (Array.isArray(plan && plan._members) && plan._members.length) { selectedManagerIds.value = [plan.id]; await confirmManagerSelected(); return } const remaining = Math.max(0, Number(plan.planned_quantity || 0) - Number(plan.issued_quantity || 0)); const quantity = Number(plan._dispatchQuantity || 0); if (!remaining) return uni.showToast({ title: '该订单已全部下达', icon: 'none' }); if (!Number.isInteger(quantity) || quantity <= 0 || quantity > remaining) return uni.showToast({ title: '请输入不超过剩余数量的订单下达数量', icon: 'none' }); try { await issueBackendSchedulePlan(plan.id, { quantity, lineCode: plan.line_code || 'A', plannedTime: normalizePlanTime(inputPlanTime(plan)) }); uni.showToast({ title: '订单已下达 ' + quantity + ' 件', icon: 'success' }); await loadAll(true) } catch (error) { uni.showToast({ title: error.message || '订单下达失败', icon: 'none' }) } }
async function confirmIssuedPlan(plan) { const members = Array.isArray(plan && plan._members) && plan._members.length ? plan._members : [plan]; try { for (const member of members) { if (String(member.status) === 'issued') await confirmBackendSchedulePlan(member.id) } uni.showToast({ title: '计划已下达', icon: 'success' }); await loadAll(true) } catch (error) { uni.showToast({ title: error.message || '计划下达失败', icon: 'none' }) } }
async function updatePlanCompletionStatus(plan, event) {
  if (!plan || plan.is_stopped) return
  const completionStatus = ['uncompleted', 'completed'][Number(event && event.detail ? event.detail.value : -1)]
  if (!completionStatus) return
  const dispatchIds = [...new Set((Array.isArray(plan._dispatches) ? plan._dispatches : [])
    .filter((dispatch) => String(dispatch && dispatch.completion_status || '') !== 'stopped')
    .map((dispatch) => Number(dispatch && dispatch.id))
    .filter((id) => Number.isInteger(id) && id > 0))]
  if (!dispatchIds.length) return uni.showToast({ title: '没有可修改状态的计划', icon: 'none' })
  try {
    await updateBackendScheduleDispatchCompletionStatus(dispatchIds, completionStatus)
    uni.showToast({ title: '计划状态已更新', icon: 'success' })
    await loadAll(true)
  } catch (error) {
    uni.showToast({ title: error.message || '计划状态更新失败', icon: 'none' })
    await loadAll(true)
  }
}
function actionScheduleIds(plan) { const members = Array.isArray(plan && plan._members) && plan._members.length ? plan._members : [plan]; return [...new Set(members.map((member) => Number(member && (member._schedulePlanId || member.id))).filter((id) => Number.isInteger(id) && id > 0))] }
function cancelOne(plan) { if (Number(plan && plan.actual_quantity || 0) !== 0) return uni.showToast({ title: '实际完成数量不为0，无法取消计划', icon: 'none' }); const confirmed = String(plan.status) === 'in_progress'; uni.showModal({ title: confirmed ? '取消排产计划' : '取消下达订单', content: confirmed ? '取消后返回未下达订单，已下达数量保留，确定吗？' : '取消下达后将返回未下达订单，确定吗？', success: async (result) => { if (!result.confirm) return; try { for (const id of actionScheduleIds(plan)) await cancelBackendSchedulePlan(id); uni.showToast({ title: '已返回未下达订单', icon: 'success' }); await loadAll(true) } catch (error) { uni.showToast({ title: error.message || '取消失败', icon: 'none' }) } } }) }
let scheduleBoardActive = false
let scheduleLoadPromise = null
let scheduleSourceSyncedForOpen = false
let refreshSequenceInitialized = false
let syncU9OnNextScheduleRefresh = false
function refreshScheduleBoard(force = false) {
  user.value = readCurrentAgentUser()
  if (!canAccess.value) return Promise.resolve()
  if (scheduleLoadPromise) {
    return syncU9OnNextScheduleRefresh
      ? scheduleLoadPromise.then(() => refreshScheduleBoard(force))
      : scheduleLoadPromise
  }
  const syncSource = syncU9OnNextScheduleRefresh
  syncU9OnNextScheduleRefresh = false
  if (syncSource) syncU9BeforeNextScheduleLoad = true
  scheduleLoadPromise = loadAll(force).finally(() => {
    scheduleLoadPromise = null
  })
  return scheduleLoadPromise
}
function manualRefresh() {
  clearPendingReloadTimer()
  scheduleSourceSyncedForOpen = true
  syncU9OnNextScheduleRefresh = true
  void refreshScheduleBoard(true)
}
function activateScheduleBoard() {
  if (!scheduleBoardActive) scheduleSourceSyncedForOpen = false
  scheduleBoardActive = true
  if (!canAccess.value) return
  // Production-plan completion is a snapshot: refresh when the page/tab is
  // opened or the user explicitly refreshes, not on every board count event.
  const syncSource = !scheduleSourceSyncedForOpen
  scheduleSourceSyncedForOpen = true
  syncU9OnNextScheduleRefresh = syncSource
  void refreshScheduleBoard(true)
}
function deactivateScheduleBoard() {
  clearPendingReloadTimer()
  scheduleBoardActive = false
  scheduleSourceSyncedForOpen = false
}

// This board is mounted as a child component after the Agent merge. Mounting
// is the reliable first-load signal; onShow handles subsequent returns.
onMounted(activateScheduleBoard)
onShow(activateScheduleBoard)
onHide(deactivateScheduleBoard)
onUnload(deactivateScheduleBoard)
onBeforeUnmount(deactivateScheduleBoard)
// Subpackage child components do not consistently receive page onShow during
// their first render. React to the initialized Agent identity as an independent
// load trigger; refreshScheduleBoard deduplicates simultaneous lifecycle calls.
watch(canAccess, (allowed) => {
  if (allowed && scheduleBoardActive) {
    const syncSource = !scheduleSourceSyncedForOpen
    scheduleSourceSyncedForOpen = true
    syncU9OnNextScheduleRefresh = syncSource
    void refreshScheduleBoard(true)
  }
}, { immediate: true })
// The merged Agent page lives in a subpackage. A reactive page signal is more
// reliable than depending only on page lifecycle forwarding to this child.
watch(() => props.refreshSequence, () => {
  if (!refreshSequenceInitialized) {
    refreshSequenceInitialized = true
    return
  }
  if (canAccess.value) {
    const syncSource = !scheduleSourceSyncedForOpen
    scheduleSourceSyncedForOpen = true
    syncU9OnNextScheduleRefresh = syncSource
  }
  void refreshScheduleBoard(true)
}, { immediate: true })
defineExpose({ refresh: refreshScheduleBoard })
</script>

<style>
.page{min-height:100vh;padding:24rpx 20rpx 100rpx;box-sizing:border-box;overflow-x:hidden;background:#f5f6f8;color:#1f2329}.error-box{margin-bottom:16rpx;padding:20rpx;border-radius:12rpx;background:#fff1f0;color:#cf1322;font-size:24rpx}.loading-box{margin-bottom:16rpx;padding:16rpx;color:#697586;text-align:center;font-size:24rpx}.schedule-tabs{display:flex;gap:10rpx;margin-bottom:20rpx;padding:8rpx;border-radius:14rpx;background:#e9edf3}.schedule-tab{flex:1;padding:18rpx 10rpx;border-radius:10rpx;color:#697586;text-align:center;font-size:26rpx}.schedule-tab.active{background:#1677ff;color:#fff;font-weight:700}.panel{margin-bottom:20rpx;border-radius:16rpx;background:#fff;box-shadow:0 4rpx 18rpx rgba(31,35,41,.05);overflow:hidden}.panel-head{display:flex;justify-content:space-between;align-items:center;padding:22rpx 20rpx;border-bottom:1rpx solid #edf0f2}.panel-title{font-size:30rpx;font-weight:700}.panel-tools{display:flex;align-items:center;gap:8rpx}.select-all,.history-button{color:#1677ff;font-size:24rpx;padding:12rpx 16rpx}.search-button{width:52rpx;height:52rpx;line-height:52rpx;border-radius:10rpx;background:#f0f5ff;color:#1677ff;text-align:center;font-size:36rpx}.search-row{display:flex;gap:12rpx;padding:16rpx 20rpx;background:#fafbfc}.search-input{flex:1;height:64rpx;padding:0 18rpx;box-sizing:border-box;border:1rpx solid #dfe3e8;border-radius:10rpx;font-size:24rpx}.status-picker,.line-select{min-width:150rpx;height:64rpx;line-height:64rpx;padding:0 16rpx;border-radius:10rpx;background:#f0f5ff;color:#2f54eb;font-size:23rpx;text-align:center}.table-scroll{width:100%}.pending-table{min-width:1500rpx}.tr{display:grid;grid-template-columns:70rpx 70rpx 250rpx 220rpx 230rpx 220rpx 150rpx 110rpx 150rpx;min-height:84rpx;align-items:center;border-bottom:1rpx solid #f0f1f3}.tr text,.tr>view{padding:0 12rpx;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:23rpx}.tr.th{min-height:72rpx;background:#fafbfc;color:#697586;font-weight:600}.check-col{text-align:center}.checkbox{width:38rpx;height:38rpx;line-height:36rpx;margin:auto;border:2rpx solid #b8c0cc;border-radius:6rpx;color:#fff;text-align:center}.checkbox.checked{border-color:#1677ff;background:#1677ff}.cell-input{color:#1677ff}.status{font-size:22rpx!important}.status-pending{color:#8c8c8c}.status-issued{color:#1677ff}.status-in_progress{color:#d48806}.status-completed{color:#389e0d}.status-stopped{color:#cf1322}.empty-row,.schedule-empty{padding:48rpx;color:#9aa3ad;text-align:center;font-size:24rpx}.panel-foot{display:flex;align-items:center;justify-content:space-between;padding:18rpx 20rpx;color:#697586;font-size:23rpx}button.primary{margin:0;padding:0 34rpx;height:68rpx;line-height:68rpx;border-radius:12rpx;background:#1677ff;color:#fff;font-size:25rpx}button.primary[disabled]{background:#bfc9d8}.schedule-table{min-width:2050rpx}.schedule-tr{display:grid;grid-template-columns:70rpx 250rpx 220rpx 140rpx 150rpx 150rpx 150rpx 150rpx 190rpx 100rpx 150rpx 220rpx;min-height:84rpx;align-items:center;border-bottom:1rpx solid #f0f1f3}.schedule-tr text,.schedule-tr>view,.schedule-tr input{padding:0 12rpx;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:23rpx}.schedule-tr.head{min-height:72rpx;background:#fafbfc;color:#697586;font-weight:600}.dispatch-input{width:130rpx;height:56rpx;border:1rpx solid #d9e2f0;border-radius:8rpx;color:#1677ff}.schedule-actions{display:flex;gap:10rpx;white-space:normal!important}.action{padding:10rpx 14rpx;border-radius:8rpx;background:#e6f4ff;color:#1677ff;font-size:22rpx!important}.action.danger{background:#fff1f0;color:#cf1322}.forbidden{padding:100rpx 30rpx;text-align:center;color:#8a949e;font-size:28rpx}.search-mask{position:fixed;z-index:1000;left:0;right:0;top:0;bottom:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:24rpx;box-sizing:border-box}.search-modal{width:100%;max-height:90vh;background:#fff;border-radius:18rpx;overflow:hidden}.search-modal-head{display:flex;align-items:center;justify-content:space-between;padding:24rpx 28rpx;font-size:30rpx;font-weight:700;border-bottom:1rpx solid #edf0f2}.search-close{font-size:42rpx;font-weight:400;color:#8a949e;padding:0 12rpx}.search-filter-line{display:flex;align-items:center;gap:12rpx;padding:18rpx 24rpx;border-bottom:1rpx solid #f2f3f5}.search-filter-label{width:90rpx;color:#697586;font-size:25rpx}.search-time,.search-status{min-width:220rpx;height:62rpx;line-height:62rpx;padding:0 16rpx;border:1rpx solid #dfe3e8;border-radius:10rpx;color:#1677ff;font-size:23rpx}.search-separator{color:#8a949e}.search-modal .schedule-table{max-height:58vh;overflow:auto}.search-modal-foot{display:flex;justify-content:flex-end;gap:16rpx;padding:18rpx 24rpx;border-top:1rpx solid #edf0f2}.search-clear{margin:0;height:68rpx;line-height:68rpx;padding:0 28rpx;border-radius:12rpx;background:#f0f5ff;color:#1677ff;font-size:25rpx}
</style>

<style>
.plan-control-row{display:flex;align-items:center;justify-content:space-between;gap:14rpx;padding:14rpx 20rpx;border-bottom:1rpx solid #edf0f2;background:#fafbfc}.plan-inline-search{min-width:0;flex:1;height:60rpx;box-sizing:border-box;padding:0 18rpx;border:1rpx solid #dfe3e8;border-radius:9rpx;background:#fff;font-size:23rpx}.operation-log-button{flex-shrink:0;height:60rpx;line-height:60rpx;padding:0 18rpx;border-radius:9rpx;background:#eef3ff;color:#1677ff;font-size:22rpx;white-space:nowrap}.operation-log-modal{max-width:96vw}.operation-log-filters{display:flex;align-items:center;gap:12rpx;padding:16rpx 24rpx;border-bottom:1rpx solid #edf0f2;color:#8a949e;font-size:22rpx}.operation-log-scroll{width:100%;height:58vh}.operation-log-table{min-width:2220rpx}.operation-log-row{display:grid;grid-template-columns:210rpx 150rpx 120rpx 120rpx 190rpx 160rpx 90rpx 130rpx 230rpx 100rpx 150rpx 200rpx;min-height:72rpx;border-bottom:1rpx solid #f0f1f3;align-items:center}.operation-log-row text{min-width:0;box-sizing:border-box;padding:12rpx 10rpx;color:#4e5969;font-size:21rpx;line-height:1.35;overflow-wrap:anywhere;word-break:break-word}.operation-log-head text{background:#f7f8fa;color:#1f2329;font-weight:600}
</style>

<style>
.pending-table { min-width: 1750rpx; }
.pending-table .tr { grid-template-columns: 70rpx 70rpx 250rpx 220rpx 230rpx 220rpx 150rpx 150rpx 150rpx; }
.order-pending-head { gap: 14rpx; }
.order-pending-head .panel-title { flex: 0 0 auto; }
.pending-title-wrap { display: flex; align-items: center; gap: 12rpx; flex: 0 0 auto; }
.pending-created-sort { display: flex; width: 48rpx; min-width: 48rpx; height: 48rpx; padding: 0; box-sizing: border-box; align-items: center; justify-content: center; border: 2rpx solid #b9c5d6; border-radius: 6rpx; color: #1677ff; background: #fff; font-size: 28rpx; line-height: 1; }
.pending-created-sort.descending { border-color: #1677ff; color: #fff; background: #1677ff; }
.pending-inline-search { flex: 1; min-width: 220rpx; height: 58rpx; line-height: 58rpx; padding: 0 18rpx; box-sizing: border-box; border: 1rpx solid #d9e2f0; border-radius: 10rpx; background: #fff; color: #1f2329; font-size: 23rpx; }
.pending-inline-search:focus { border-color: #1677ff; }
.order-quantity-input { width: 120rpx; height: 56rpx; margin: 0 12rpx; padding: 0 10rpx; box-sizing: border-box; border: 1rpx solid #9ec5ff; border-radius: 8rpx; color: #1677ff; background: #fff; text-align: center; font-size: 23rpx; }
.estimated-duration { color: #1677ff; font-size: 23rpx; }
</style>

<style>
/* 生产订单下达只在“未下达订单”表头显示搜索入口；生产计划不显示放大镜。 */
.page > .panel + .panel .search-button { display: none; }
</style>

<style>
.search-time-input { flex: 1; min-width: 0; height: 62rpx; line-height: 62rpx; padding: 0 14rpx; box-sizing: border-box; border: 1rpx solid #dfe3e8; border-radius: 10rpx; color: #1677ff; font-size: 22rpx; }
.search-confirm { margin: 0; height: 68rpx; line-height: 68rpx; padding: 0 28rpx; border-radius: 12rpx; background: #1677ff; color: #fff; font-size: 25rpx; }
.search-result-title { padding: 14rpx 24rpx 0; color: #697586; font-size: 23rpx; }
.search-results-wrap { height: 48vh; min-height: 420rpx; overflow: hidden; }
.search-results-wrap .table-scroll { height: 100%; }
.search-results-wrap .schedule-table { min-height: 100%; }
.schedule-table { min-width: 2300rpx; }
.schedule-tr { grid-template-columns: 70rpx 270rpx 260rpx 150rpx 170rpx 170rpx 170rpx 170rpx 250rpx 150rpx 300rpx; }
.schedule-tr.has-check { grid-template-columns: 70rpx 70rpx 270rpx 260rpx 150rpx 170rpx 170rpx 170rpx 170rpx 250rpx 150rpx 300rpx; }
.schedule-tr.no-actions { grid-template-columns: 70rpx 270rpx 260rpx 150rpx 170rpx 170rpx 170rpx 170rpx 250rpx 150rpx; }
.schedule-tr.has-check.no-actions { grid-template-columns: 70rpx 70rpx 270rpx 260rpx 150rpx 170rpx 170rpx 170rpx 170rpx 250rpx 150rpx; }
.schedule-tr text,.schedule-tr>view,.schedule-tr input,.schedule-tr>picker { overflow: visible; text-overflow: clip; white-space: nowrap; min-width: 0; }
.schedule-tr>picker { width: 100%; }
.schedule-actions { min-width: 280rpx; align-items: center; overflow: visible !important; }
.line-edit { min-width: 140rpx; color: #1677ff; text-align: center; white-space: nowrap; }
.search-time-picker { flex: 1; min-width: 230rpx; height: 62rpx; line-height: 62rpx; padding: 0 14rpx; box-sizing: border-box; border: 1rpx solid #dfe3e8; border-radius: 10rpx; color: #1677ff; font-size: 22rpx; text-align: center; }
.search-filter-line > picker { flex: 1; min-width: 0; }
.manager-foot { justify-content: flex-end; gap: 18rpx; }
</style>

<style>
/* 订单下达表格：列宽紧凑但保留完整内容，表头和数据统一居中。 */
.pending-table { min-width: 2113rpx; }
.pending-table .tr {
  grid-template-columns: 64rpx 64rpx 225rpx 205rpx 190rpx 190rpx 150rpx 235rpx 110rpx 120rpx 120rpx 120rpx 150rpx 170rpx;
  min-height: 82rpx;
  align-items: center;
}
.pending-table .tr.th { min-height: 72rpx; }
.pending-table .tr > text,
.pending-table .tr > view {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  padding: 0 8rpx;
  box-sizing: border-box;
  overflow: visible;
  text-overflow: clip;
  white-space: nowrap;
  text-align: center;
}
.pending-table .tr > picker {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  width: 100%;
  overflow: visible;
}
.pending-table .tr > text {
  white-space: normal;
  word-break: break-all;
  line-height: 32rpx;
}
.pending-table .cell-input {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  width: 224rpx;
  min-width: 224rpx;
  height: 56rpx;
  line-height: 56rpx;
  padding: 0 8rpx;
  box-sizing: border-box;
  border: 1rpx solid #b7d3ff;
  border-radius: 12rpx;
  background: #f7faff;
  color: #1677ff;
  font-size: 22rpx;
  text-align: center;
}
.pending-table .tr > .completion-picker {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  width: 224rpx;
  min-width: 224rpx;
  height: 56rpx;
  min-height: 56rpx;
  margin: 0 auto;
  padding: 0 6rpx;
  box-sizing: border-box;
  border: 1rpx solid #b7d3ff;
  border-radius: 12rpx;
  background: #f7faff;
  color: #1677ff;
}
.pending-table .completion-picker picker {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  min-width: 0;
  height: 100%;
}
.pending-table .completion-date,
.pending-table .completion-time {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: #1677ff;
  font-size: 21rpx;
  white-space: nowrap;
}
.pending-table .time-icon { color: #1677ff; font-size: 24rpx; line-height: 1; }
.pending-table .time-chevron { color: #6b8fcf; font-size: 24rpx; line-height: 1; }
.pending-table .line-select {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2rpx;
  width: 150rpx;
  min-width: 150rpx;
  height: 56rpx;
  margin: 0 auto;
  padding: 0 12rpx;
  box-sizing: border-box;
  border: 1rpx solid #b7d3ff;
  border-radius: 12rpx;
  background: #f4f8ff;
  color: #1677ff;
  font-size: 22rpx;
  white-space: nowrap;
}
.pending-table .tr > .line-select { width: 170rpx; min-width: 170rpx; }
.pending-table .tr.returned > text,
.pending-table .tr.returned > view:not(.checkbox),
.pending-table .tr.returned .order-quantity-input { color: #cf1322; }
.pending-table .tr.returned .line-choice-text,
.pending-table .tr.returned .completion-date,
.pending-table .tr.returned .completion-time { color: #cf1322 !important; }
.pending-table .line-choice-text { color: #1677ff; font-size: 24rpx; font-weight: 600; letter-spacing: 1rpx; }
.pending-table .line-dot {
  width: 12rpx;
  min-width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: #1677ff;
}
.pending-table .line-chevron { margin-left: 1rpx; color: #6b8fcf; font-size: 24rpx; line-height: 1; }

/* 未下达订单分页：保持在订单表格底部，分页只作用于当前订单筛选结果。 */
.pending-pagination {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: nowrap;
  white-space: nowrap;
  width: max-content;
  min-width: 100%;
  box-sizing: border-box;
  overflow: visible;
  gap: 10rpx;
  padding: 16rpx 18rpx;
  border-top: 1rpx solid #edf0f2;
  color: #697586;
  font-size: 22rpx;
  background: #fff;
}
.pending-pagination-scroll { display: block; width: 100%; height: 100rpx; white-space: nowrap; }
.pending-pagination > picker,
.pending-pagination > button,
.pending-pagination > text,
.pending-pagination > input { flex: 0 0 auto; }
.selected-summary {
  flex: 0 0 auto;
  margin-right: auto;
  padding-right: 12rpx;
}
.inline-issue-button {
  flex: 0 0 auto;
  min-width: 168rpx;
}
.result-pagination {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: nowrap;
  gap: 10rpx;
  padding: 14rpx 18rpx;
  border-top: 1rpx solid #edf0f2;
  background: #fff;
  color: #697586;
  font-size: 22rpx;
  white-space: nowrap;
  overflow-x: auto;
}
.pagination-total { margin-right: 4rpx; }
.page-size-picker {
  min-width: 148rpx;
  height: 54rpx;
  line-height: 54rpx;
  padding: 0 14rpx;
  border: 1rpx solid #d9e2f0;
  border-radius: 8rpx;
  background: #fff;
  color: #1f2329;
  text-align: center;
}
.page-size-chevron { color: #6b8fcf; margin-left: 4rpx; }
.page-nav, .page-jump {
  margin: 0;
  min-width: 78rpx;
  height: 54rpx;
  line-height: 54rpx;
  padding: 0 12rpx;
  border: 1rpx solid #d9e2f0;
  border-radius: 8rpx;
  background: #fff;
  color: #1677ff;
  font-size: 22rpx;
}
.page-icon { min-width: 54rpx; width: 54rpx; padding: 0; font-size: 32rpx; line-height: 50rpx; }
.page-nav[disabled] { color: #b8c0cc; background: #f7f8fa; }
.page-indicator { white-space: nowrap; }
.page-number-input {
  width: 72rpx;
  height: 54rpx;
  padding: 0 8rpx;
  box-sizing: border-box;
  border: 1rpx solid #d9e2f0;
  border-radius: 8rpx;
  color: #1f2329;
  text-align: center;
  font-size: 22rpx;
}
.completion-picker { display: flex; align-items: center; justify-content: center; gap: 2rpx; min-width: 0; padding: 0 8rpx; box-sizing: border-box; border: 1rpx solid #b7d3ff; border-radius: 10rpx; background: #f4f8ff; }
.completion-picker picker { min-width: 0; }
.completion-date, .completion-time { display: block; height: 56rpx; line-height: 56rpx; padding: 0 6rpx; border: 0; border-radius: 0; background: transparent; color: #1677ff; font-size: 21rpx; text-align: center; }
.completion-date { width: 142rpx; }
.completion-time { width: 70rpx; }
.history-head-tools { display: flex; align-items: center; gap: 14rpx; }
.history-search-trigger { display: block; width: 52rpx; height: 52rpx; line-height: 52rpx; border-radius: 10rpx; background: #f0f5ff; color: #1677ff; text-align: center; font-size: 34rpx; font-weight: 400; }

/* 生产计划下达表格：统一居中，减少无效留白并避免数字、按钮互相覆盖。 */
.schedule-table { min-width: 1850rpx; }
.schedule-tr {
  grid-template-columns: 64rpx 220rpx 205rpx 125rpx 145rpx 145rpx 145rpx 145rpx 190rpx 170rpx 240rpx;
  min-height: 82rpx;
  align-items: center;
}
.schedule-tr.has-check {
  grid-template-columns: 64rpx 64rpx 220rpx 205rpx 125rpx 145rpx 145rpx 145rpx 145rpx 190rpx 170rpx 240rpx;
}
.schedule-tr.no-actions {
  grid-template-columns: 64rpx 220rpx 205rpx 125rpx 145rpx 145rpx 145rpx 145rpx 190rpx 170rpx;
}
.schedule-tr.has-check.no-actions {
  grid-template-columns: 64rpx 64rpx 220rpx 205rpx 125rpx 145rpx 145rpx 145rpx 145rpx 190rpx 170rpx;
}
.schedule-tr > text,
.schedule-tr > view,
.schedule-tr > input,
.schedule-tr > picker {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  padding: 0 8rpx;
  box-sizing: border-box;
  overflow: visible;
  text-overflow: clip;
  white-space: nowrap;
  text-align: center;
}
.schedule-tr > picker { width: 100%; }
.schedule-tr > text {
  white-space: normal;
  word-break: break-all;
  line-height: 32rpx;
}
.schedule-tr .dispatch-input {
  width: 118rpx;
  min-width: 118rpx;
  height: 54rpx;
  padding: 0 8rpx;
  box-sizing: border-box;
  text-align: center;
}
.schedule-tr .line-edit {
  min-width: 140rpx;
  height: 56rpx;
  line-height: 56rpx;
  padding: 0 10rpx;
  box-sizing: border-box;
  border: 1rpx solid #b7d3ff;
  border-radius: 12rpx;
  background: #f4f8ff;
  color: #1677ff;
  text-align: center;
}
.schedule-actions { justify-content: center; gap: 8rpx; min-width: 220rpx; }

/* 已下达订单使用订单专用列：隐藏执行数量字段，只保留取消下达。 */
.schedule-table.planner-table { min-width: 1640rpx; }
.schedule-table.planner-table .schedule-tr {
  grid-template-columns: 64rpx 230rpx 205rpx 140rpx 140rpx 190rpx 220rpx 170rpx 220rpx;
  min-height: 82rpx;
}
.schedule-table.planner-table .schedule-tr.no-actions {
  grid-template-columns: 64rpx 230rpx 205rpx 140rpx 140rpx 190rpx 220rpx 170rpx;
}
.schedule-table.planner-table .schedule-actions {
  min-width: 220rpx;
  justify-content: center;
}
.schedule-table.planner-table .schedule-actions .action {
  min-width: 160rpx;
  padding-left: 12rpx;
  padding-right: 12rpx;
  text-align: center;
}

/* 未下达订单没有操作列，使用与实际列数匹配的紧凑宽度，去掉右侧无效空白。 */
.schedule-table.manager-pending-table {
  min-width: 1525rpx;
}
.schedule-table.manager-pending-table .schedule-tr,
.schedule-table.manager-pending-table .schedule-tr.has-check.no-actions {
  grid-template-columns: 60rpx 60rpx 220rpx 200rpx 120rpx 120rpx 130rpx 120rpx 130rpx 220rpx 145rpx;
}

/* 计划查询沿用生产计划列布局，按实际列宽收紧容器，去掉右侧空白。 */
.history-modal .search-results-wrap .schedule-table.manager-table {
  min-width: 1560rpx;
}
.history-modal .search-results-wrap .schedule-table.manager-table .schedule-tr.no-actions {
  grid-template-columns: 64rpx 220rpx 205rpx 125rpx 145rpx 145rpx 145rpx 145rpx 190rpx 170rpx;
}
.history-modal .search-results-wrap .schedule-table.manager-table.receipt-table {
  min-width: 1680rpx;
}
.history-modal .search-results-wrap .schedule-table.manager-table.receipt-table .schedule-tr.no-actions {
  grid-template-columns: 64rpx 220rpx 205rpx 125rpx 145rpx 145rpx 145rpx 145rpx 190rpx 170rpx 130rpx;
}
.history-modal .search-results-wrap .schedule-table.manager-table.issued-plan-table {
  min-width: 2544rpx;
}
.history-modal .search-results-wrap .schedule-table.manager-table.issued-plan-table .schedule-tr.no-actions {
  grid-template-columns: 64rpx 250rpx 220rpx 150rpx 150rpx 180rpx 180rpx 110rpx 130rpx 280rpx 180rpx 320rpx;
}
</style>

<style>
.loading-mask {
  position: fixed;
  z-index: 1600;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 30rpx;
  box-sizing: border-box;
  background: rgba(0, 0, 0, .28);
}
.loading-dialog {
  display: flex;
  width: 300rpx;
  min-height: 190rpx;
  box-sizing: border-box;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
  border-radius: 12rpx;
  background: #fff;
  color: #334155;
  font-size: 25rpx;
  box-shadow: 0 16rpx 48rpx rgba(15, 23, 42, .2);
}
.loading-spinner {
  width: 58rpx;
  height: 58rpx;
  box-sizing: border-box;
  border: 6rpx solid #dbeafe;
  border-top-color: #1677ff;
  border-radius: 50%;
  animation: schedule-spin .8s linear infinite;
}
@keyframes schedule-spin { to { transform: rotate(360deg); } }
.toolbar-button,
.history-button {
  min-width: 88rpx;
  padding: 12rpx 14rpx;
  box-sizing: border-box;
  border-radius: 8rpx;
  background: #f0f5ff;
  color: #1677ff;
  text-align: center;
  font-size: 23rpx;
}
.order-pending-head { flex-wrap: wrap; }
.order-pending-head .pending-inline-search { order: 3; flex: 1 0 100%; min-width: 0; }
.date-filter-strip {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12rpx;
  padding: 14rpx 20rpx;
  border-bottom: 1rpx solid #edf0f2;
  background: #fafbfc;
}
.plan-date-filter-strip { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.date-filter-field {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 10rpx;
  min-width: 0;
  color: #697586;
  font-size: 22rpx;
}
.date-filter-field picker { min-width: 0; }
.date-filter-field picker view {
  height: 58rpx;
  line-height: 58rpx;
  padding: 0 12rpx;
  box-sizing: border-box;
  border: 1rpx solid #d9e2f0;
  border-radius: 8rpx;
  background: #fff;
  color: #1677ff;
  text-align: center;
  font-size: 22rpx;
}
.plan-summary-strip {
  width: 100%;
  border-top: 1rpx solid #edf0f2;
  background: #f7f9fc;
  white-space: nowrap;
}
.plan-summary-content {
  display: inline-flex;
  width: 1520rpx;
  min-width: 1520rpx;
  flex-wrap: nowrap;
  align-items: stretch;
}
.plan-summary-line {
  display: grid;
  width: 760rpx;
  min-width: 760rpx;
  flex: 0 0 760rpx;
  grid-template-columns: 110rpx 200rpx 200rpx 250rpx;
  align-items: center;
}
.plan-summary-line + .plan-summary-line { border-left: 1rpx solid #dfe5ec; }
.plan-summary-line text,
.plan-summary-line .expandable-text-host {
  min-width: 0;
  max-width: 100%;
  padding: 16rpx 10rpx;
  box-sizing: border-box;
  color: #526071;
  text-align: center;
  overflow: hidden;
  font-size: 18rpx;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.plan-summary-line .plan-summary-line-name {
  color: #1f2329;
  font-weight: 700;
}
.order-search-scroll { width: 100%; height: 48vh; min-height: 420rpx; }
.order-search-table { width: 1540rpx; min-width: 1540rpx; }
.order-search-row { display: grid; grid-template-columns: 260rpx 210rpx 140rpx 155rpx 135rpx 140rpx 280rpx 220rpx; min-height: 76rpx; align-items: center; border-bottom: 1rpx solid #edf0f2; }
.order-search-row text { min-width: 0; padding: 10rpx 12rpx; box-sizing: border-box; color: #4e5969; font-size: 21rpx; line-height: 1.35; overflow-wrap: anywhere; word-break: break-word; }
.order-search-head text { background: #f7f8fa; color: #1f2329; font-weight: 600; }
</style>
