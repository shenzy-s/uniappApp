<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="orderRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多预排产工单了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">预排产工单</text>
              <text class="page-subtitle">对齐电脑端生产管理预排产工单，跟踪物料、排产决策、转正式和废弃状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索任务/项目/模具/零件"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>{{ filterButtonText }}</text>
            </button>
          </view>

          <view class="quick-row">
            <button
              v-for="item in statusOptions"
              :key="item.value"
              :class="queryForm.status === item.value ? 'quick-chip active' : 'quick-chip'"
              @click="selectStatus(item.value)"
            >
              {{ item.text }}
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">预排产列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="calendar" size="32" color="#94a3b8" />
        <text class="empty-title">暂无预排产工单</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="order-list">
        <view v-for="(item, index) in orderRows" :key="rowKey(item, index)" class="order-card" @click="openDetail(item)">
          <view class="order-head">
            <view :class="statusBadgeClass(item.status)">
              <text>{{ statusShortText(item.status) }}</text>
            </view>
            <view class="order-main">
              <text class="order-title">{{ displayText(item.preplanNo, '未生成任务号') }}</text>
              <text class="order-subtitle">{{ displayText(item.projectNo, '未关联项目') }} · {{ displayText(item.partName || item.partNo, '未关联零件') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ materialStatusText(item.materialStatus) }}</text>
              <text class="metric-label">物料</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ schedulingDecisionText(item.schedulingDecision) }}</text>
              <text class="metric-label">排产决策</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ qtyText(item.quantity) }}</text>
              <text class="metric-label">数量</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">模具</text>
              <text class="info-value">{{ displayText(item.moldNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">计划交期</text>
              <text class="info-value">{{ dateText(item.plannedDueTime) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">转正式工单</text>
              <text class="info-value">{{ displayText(item.convertedWorkOrderNo, '未转正式') }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.schedulingDecisionSummary || operationSummaryText(item) || item.remark, '暂无说明') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canConvert && canConvertOrder(item)" class="primary-soft-btn mini-btn" @click.stop="handleConvert(item)">转正</button>
              <button v-if="canDiscard && canDiscardOrder(item)" class="danger-soft-btn mini-btn" @click.stop="openDiscard(item)">废弃</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选预排产</text>
            <text class="popup-subtitle">按任务、项目、模具、零件、物料和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">任务号</text><uni-easyinput v-model="queryForm.preplanNo" placeholder="请输入任务号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">项目号</text><uni-easyinput v-model="queryForm.projectNo" placeholder="请输入项目号" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">模具编号</text><uni-easyinput v-model="queryForm.moldNo" placeholder="请输入模具编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">零件编号</text><uni-easyinput v-model="queryForm.partNo" placeholder="请输入零件编号" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">零件名称</text><uni-easyinput v-model="queryForm.partName" placeholder="请输入零件名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">物料状态</text><uni-data-checkbox v-model="queryForm.materialStatus" mode="button" :localdata="materialOptions" selected-color="#2f7df6" /></view>
        </view>
        <view class="field-block">
          <text class="label">工单状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
        </view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.preplanNo, '预排产详情') }}</text>
            <text class="popup-subtitle">{{ statusText(detail.status) }} · {{ schedulingDecisionText(detail.schedulingDecision) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>任务号</text><text>{{ displayText(detail.preplanNo) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item"><text>项目号</text><text>{{ displayText(detail.projectNo) }}</text></view>
            <view class="detail-item"><text>模具编号</text><text>{{ displayText(detail.moldNo) }}</text></view>
            <view class="detail-item"><text>模具名称</text><text>{{ displayText(detail.moldName) }}</text></view>
            <view class="detail-item"><text>零件</text><text>{{ displayText(detail.partName || detail.partNo) }}</text></view>
            <view class="detail-item"><text>数量</text><text>{{ qtyText(detail.quantity) }}</text></view>
            <view class="detail-item"><text>工艺</text><text>{{ displayText(detail.processName) }}</text></view>
            <view class="detail-item"><text>计划工时</text><text>{{ hourText(detail.planHours) }}</text></view>
            <view class="detail-item"><text>预留工时</text><text>{{ hourText(detail.reserveHours) }}</text></view>
            <view class="detail-item"><text>计划交期</text><text>{{ dateText(detail.plannedDueTime) }}</text></view>
            <view class="detail-item"><text>预计到料</text><text>{{ dateText(detail.materialEta) }}</text></view>
            <view class="detail-item"><text>物料状态</text><text>{{ materialStatusText(detail.materialStatus) }}</text></view>
            <view class="detail-item"><text>转正式工单</text><text>{{ displayText(detail.convertedWorkOrderNo) }}</text></view>
            <view class="detail-item"><text>创建时间</text><text>{{ dateText(detail.createdAt) }}</text></view>
            <view class="detail-item wide"><text>排产说明</text><text>{{ displayText(detail.schedulingDecisionSummary) }}</text></view>
            <view class="detail-item wide"><text>废弃原因</text><text>{{ displayText(detail.discardReason) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark) }}</text></view>
          </view>
          <view class="operation-section">
            <view class="operation-section-head">
              <text class="operation-section-title">工序明细</text>
              <text class="operation-section-tip">{{ operationSummaryText(detail) || '暂无工序明细' }}</text>
            </view>
            <view v-if="operationDetailsOf(detail).length" class="operation-list">
              <view v-for="(operation, opIndex) in operationDetailsOf(detail)" :key="operation.rowKey || opIndex" class="operation-card">
                <view class="operation-head">
                  <text class="operation-name">{{ displayText(operation.operationName, `工序${opIndex + 1}`) }}</text>
                  <view class="operation-tags">
                    <text :class="operationScheduleClass(operation.scheduleStatus)">{{ operationScheduleText(operation.scheduleStatus) }}</text>
                    <text :class="operationOutsourceClass(operation.outsourceType)">{{ operationOutsourceText(operation.outsourceType) }}</text>
                  </view>
                </view>
                <view class="operation-grid">
                  <view><text>工序号</text><text>{{ displayText(operation.operationNo) }}</text></view>
                  <view><text>计划工时</text><text>{{ hourText(operation.planHours) }}</text></view>
                  <view><text>预留工时</text><text>{{ hourText(operation.reserveHours) }}</text></view>
                  <view><text>预计开始</text><text>{{ dateText(operation.scheduleStart) }}</text></view>
                  <view><text>预计结束</text><text>{{ dateText(operation.scheduleEnd) }}</text></view>
                  <view><text>说明</text><text>{{ displayText(operation.outsourceReason) }}</text></view>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canConvert && canConvertOrder(detail)" class="primary-btn action-btn" @click="convertFromDetail">转正式</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="discardPopup" type="bottom" background-color="#ffffff" :is-mask-click="!acting">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">废弃预排产工单</text>
            <text class="popup-subtitle">{{ displayText(discardTarget.preplanNo) }}</text>
          </view>
          <button class="popup-close" :disabled="acting" @click="closeDiscard">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">废弃原因</text>
          <uni-easyinput v-model="discardReason" type="textarea" placeholder="请输入废弃原因" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="acting" @click="closeDiscard">取消</button>
          <button class="danger-btn action-btn" :disabled="acting" @click="confirmDiscard">{{ acting ? '处理中...' : '确认废弃' }}</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { preplanOrderApi } from '../../../api/production/preplanOrder'
import { authGuard, hasAnyPermission } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const PAGE_SIZE = 20
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const discardPopup = ref(null)
const orderRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const acting = ref(false)
const detail = ref({})
const discardTarget = ref({})
const discardReason = ref('')
const queryForm = reactive({ preplanNo: '', projectNo: '', moldNo: '', partNo: '', partName: '', materialStatus: '', status: '' })
const toast = useToast()
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const statusOptions = [
  { text: '全部', value: '' },
  { text: '打开', value: 'open' },
  { text: '已转正', value: 'converted' },
  { text: '已废弃', value: 'discarded' },
]
const materialOptions = [
  { text: '全部', value: '' },
  { text: '待料', value: 'pending_material' },
  { text: '在途', value: 'in_transit' },
  { text: '已到料', value: 'arrived' },
]
const canConvert = computed(() => hasAnyPermission(['production:preplanOrder:convert']))
const canDiscard = computed(() => hasAnyPermission(['production:preplanOrder:discard']))
const activeFilterCount = computed(() => Object.values(queryForm).filter((value) => hasText(value)).length + (hasText(keyword.value) ? 1 : 0))
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个预排产工单`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)

function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function toNumber(value, fallback = 0) {
  if (value === '' || value == null) return fallback
  const next = Number(value)
  return Number.isFinite(next) ? next : fallback
}
function qtyText(value) {
  const num = toNumber(value, 0)
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}
function hourText(value) { return `${qtyText(value)}h` }
function dateText(value) { if (!value) return '-'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function pick(row, ...keys) {
  for (const key of keys) {
    if (row?.[key] !== undefined && row?.[key] !== null) return row[key]
  }
  return undefined
}
function normalizeStatus(value) { return trimText(value).toLowerCase() }
function normalizeOperationDetails(rows = []) {
  if (!Array.isArray(rows)) return []
  return rows.map((item, index) => ({
    ...item,
    rowKey: pick(item, 'rowKey', 'row_key') || `${pick(item, 'operationNo', 'operation_no', 'operationName', 'operation_name') || index}-${index}`,
    sequence: pick(item, 'sequence') || index + 1,
    operationNo: pick(item, 'operationNo', 'operation_no') || '',
    operationName: pick(item, 'operationName', 'operation_name') || '',
    planHours: pick(item, 'planHours', 'plan_hours'),
    reserveHours: pick(item, 'reserveHours', 'reserve_hours'),
    scheduleStatus: pick(item, 'scheduleStatus', 'schedule_status'),
    outsourceType: pick(item, 'outsourceType', 'outsource_type'),
    outsourceReason: pick(item, 'outsourceReason', 'outsource_reason'),
    scheduleStart: pick(item, 'scheduleStart', 'schedule_start', 'startdate', 'startDate'),
    scheduleEnd: pick(item, 'scheduleEnd', 'schedule_end', 'enddate', 'endDate'),
  }))
}
function normalizeOrder(row = {}) {
  return {
    id: row.id,
    preplanNo: row.preplanNo ?? row.preplan_no ?? '',
    projectNo: row.projectNo ?? row.project_no ?? '',
    moldNo: row.moldNo ?? row.mold_no ?? '',
    moldName: row.moldName ?? row.mold_name ?? '',
    partNo: row.partNo ?? row.part_no ?? '',
    partName: row.partName ?? row.part_name ?? '',
    quantity: row.quantity,
    processName: row.processName ?? row.process_name ?? '',
    planHours: row.planHours ?? row.plan_hours,
    reserveHours: row.reserveHours ?? row.reserve_hours,
    plannedDueTime: row.plannedDueTime ?? row.planned_due_time,
    materialStatus: row.materialStatus ?? row.material_status ?? '',
    materialEta: row.materialEta ?? row.material_eta,
    status: row.status || '',
    convertedWorkOrderNo: row.convertedWorkOrderNo ?? row.converted_work_order_no ?? '',
    schedulingDecision: row.schedulingDecision ?? row.scheduling_decision ?? '',
    schedulingDecisionSummary: row.schedulingDecisionSummary ?? row.scheduling_decision_summary ?? '',
    operationDetails: normalizeOperationDetails(row.operationDetails ?? row.operation_details ?? row.operations ?? row.operationRows ?? row.operation_rows),
    discardReason: row.discardReason ?? row.discard_reason ?? '',
    remark: row.remark || '',
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
  }
}
function rowKey(item, index) { return item.id || item.preplanNo || String(index) }
function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    query.preplanNo = text
    query.projectNo = text
    query.moldNo = text
    query.partNo = text
  }
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) query[key] = queryForm[key] })
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await preplanOrderApi.list(buildQuery(pageNo, pageSize))
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeOrder)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载预排产工单失败')
    toast.showErrorToast(error?.message || '加载预排产工单失败')
  } finally {
    loading.value = false
  }
}
function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) { paging.value.completeByNoMore(pageList, noMore); return }
  paging.value?.completeByTotal?.(pageList, totalCount)
}
function completePagingError(message) {
  rows.value = []
  total.value = 0
  orderRows.value = []
  paging.value?.completeByError?.(message)
}
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function handleSearch() { closeFilter(); refreshList() }
function selectStatus(value) { queryForm.status = value; refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function resetFilter() {
  keyword.value = ''
  Object.assign(queryForm, { preplanNo: '', projectNo: '', moldNo: '', partNo: '', partName: '', materialStatus: '', status: '' })
  closeFilter()
  refreshList()
}
function openDetail(row) {
  detail.value = normalizeOrder(row)
  detailPopup.value?.open?.('bottom')
}
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) { if (!event?.show) detail.value = {} }
function canConvertOrder(row = {}) { return row.status !== 'converted' && row.status !== 'discarded' && !hasText(row.convertedWorkOrderNo) }
function canDiscardOrder(row = {}) { return row.status !== 'discarded' && row.status !== 'converted' }
async function runAction(executor, successText) {
  if (acting.value) return
  acting.value = true
  try {
    const response = await executor()
    toast.showSuccessToast(response?.msg || response?.message || successText)
    closeDetail()
    closeDiscard()
    refreshList()
  } catch (error) {
    toast.showErrorToast(error?.message || '操作失败')
  } finally {
    acting.value = false
  }
}
function handleConvert(row) {
  uni.showModal({
    title: '转正式工单',
    content: `确认将 ${displayText(row.preplanNo, '该预排产工单')} 转为正式工单？`,
    confirmText: '转正式',
    success: (res) => {
      if (res.confirm) runAction(() => preplanOrderApi.convert(row.id), '转正式成功')
    },
  })
}
function openDiscard(row) {
  discardTarget.value = normalizeOrder(row)
  discardReason.value = ''
  discardPopup.value?.open?.('bottom')
}
function closeDiscard() { if (!acting.value) discardPopup.value?.close?.() }
function confirmDiscard() {
  runAction(() => preplanOrderApi.discard(discardTarget.value.id, { reason: trimText(discardReason.value) || undefined }), '废弃成功')
}
function convertFromDetail() { handleConvert(detail.value) }
function statusText(value) { return { open: '打开', converted: '已转正式', discarded: '已废弃', pending: '待处理' }[value] || displayText(value) }
function statusShortText(value) { return { open: '开', converted: '正', discarded: '废', pending: '待' }[value] || '预' }
function statusClass(value) {
  if (value === 'converted') return 'status-pill status-success'
  if (value === 'discarded') return 'status-pill status-danger'
  return 'status-pill status-warning'
}
function statusBadgeClass(value) {
  if (value === 'converted') return 'status-badge status-badge-success'
  if (value === 'discarded') return 'status-badge status-badge-danger'
  return 'status-badge status-badge-warning'
}
function materialStatusText(value) { return { pending_material: '待料', in_transit: '在途', arrived: '已到料', complete: '已齐套' }[value] || displayText(value) }
function schedulingDecisionText(value) { return { internal: '厂内', outsource: '委外', mixed: '混合', blocked: '阻塞', pending: '待决策' }[value] || displayText(value, '待决策') }
function operationDetailsOf(row = {}) { return Array.isArray(row.operationDetails) ? row.operationDetails : [] }
function operationSummaryText(row = {}) {
  const details = operationDetailsOf(row)
  if (!details.length) return ''
  const mandatoryCount = details.filter((item) => normalizeStatus(item.outsourceType) === 'mandatory_outsource').length
  const suggestCount = details.filter((item) => normalizeStatus(item.outsourceType) === 'needs_outsource').length
  return `共 ${details.length} 道工序，必排委外 ${mandatoryCount} 道，建议委外 ${suggestCount} 道`
}
function operationScheduleText(status) {
  const value = normalizeStatus(status)
  return {
    scheduled: '已预排',
    outsourced: '委外',
    suggest_outsource: '建议委外',
    need_review: '待审核',
    pending: '未决策',
  }[value] || '未决策'
}
function operationOutsourceText(type) {
  const value = normalizeStatus(type)
  return {
    mandatory_outsource: '必定委外',
    needs_outsource: '建议委外',
  }[value] || '本厂'
}
function operationScheduleClass(status) {
  const value = normalizeStatus(status)
  if (value === 'scheduled') return 'operation-tag success'
  if (['outsourced', 'suggest_outsource', 'need_review'].includes(value)) return 'operation-tag warning'
  return 'operation-tag info'
}
function operationOutsourceClass(type) {
  const value = normalizeStatus(type)
  if (value === 'mandatory_outsource') return 'operation-tag danger'
  if (value === 'needs_outsource') return 'operation-tag warning'
  return 'operation-tag success'
}

onLoad(async () => {
  initialized.value = await authGuard(['production:preplanOrder:list'])
  if (initialized.value) refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.order-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.order-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#fff7ed; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#f97316; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.quick-row,.list-head,.order-head,.metric-grid,.info-grid,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.quick-chip,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.danger-soft-btn,.danger-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.quick-row { gap:12rpx; margin-top:18rpx; overflow-x:auto; white-space:nowrap; }
.quick-chip { flex-shrink:0; height:58rpx; padding:0 22rpx; border-radius:999rpx; background:#fff; border:2rpx solid #dbe5f1; color:#475569; font-size:23rpx; font-weight:900; }
.quick-chip.active { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.order-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.order-card { padding:22rpx; }
.order-head { align-items:center; gap:12rpx; }
.status-badge { flex-shrink:0; width:58rpx; height:58rpx; border-radius:18rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.status-badge-success { background:#ecfdf5; color:#16a34a; }
.status-badge-primary { background:#eff6ff; color:#2563eb; }
.status-badge-warning { background:#fff7ed; color:#f97316; }
.status-badge-danger { background:#fef2f2; color:#dc2626; }
.order-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.order-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex-shrink:0; max-width:132rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-primary { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.status-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#fff7ed; border-color:#fed7aa; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#f97316; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide,.detail-item.wide { grid-column:1 / -1; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.danger-soft-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#f97316; color:#fff; }
.primary-soft-btn { background:#fff7ed; color:#f97316; border:2rpx solid #fed7aa; }
.danger-soft-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.danger-btn { background:#dc2626; color:#fff; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel { min-height:72vh; }
.detail-scroll { max-height:60vh; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.operation-section { margin-top:22rpx; padding-top:20rpx; border-top:2rpx solid #eef2f7; }
.operation-section-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.operation-section-title { font-size:28rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.operation-section-tip { flex:1; text-align:right; font-size:22rpx; line-height:1.35; color:#64748b; }
.operation-list { display:flex; flex-direction:column; gap:14rpx; margin-top:16rpx; }
.operation-card { padding:18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #e2e8f0; }
.operation-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.operation-name { flex:1; min-width:0; font-size:26rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.operation-tags { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:8rpx; max-width:260rpx; }
.operation-tag { min-height:40rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; font-size:20rpx; line-height:1.2; font-weight:900; border:2rpx solid transparent; box-sizing:border-box; }
.operation-tag.success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.operation-tag.warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.operation-tag.danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.operation-tag.info { background:#f8fafc; border-color:#e2e8f0; color:#64748b; }
.operation-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:16rpx; }
.operation-grid view { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.operation-grid text:first-child { display:block; font-size:21rpx; line-height:1.25; font-weight:800; color:#64748b; }
.operation-grid text:last-child { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.35; color:#0f172a; word-break:break-all; }
.page-bottom-space { height:120rpx; }
</style>
