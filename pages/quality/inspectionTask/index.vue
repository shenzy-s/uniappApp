<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="taskRows"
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
              <text class="page-title">质检任务</text>
              <text class="page-subtitle">同步电脑端品质管理质检任务，支持领取、免检、抽检、全检和结果提交</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || taskRows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索质检单/入库单"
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

          <view class="list-head">
            <view>
              <text class="section-title">任务列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="checkbox" size="32" color="#94a3b8" />
        <text class="empty-title">暂无质检任务</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="task-list">
        <view v-for="(item, index) in taskRows" :key="rowKey(item, index)" class="task-card" @click="openDetail(item)">
          <view class="task-head">
            <view :class="sourceBadgeClass(item.sourceType)">
              <text>{{ sourceTypeShortText(item.sourceType) }}</text>
            </view>
            <view class="task-main">
              <text class="task-title">{{ displayText(item.inspectionNo, '未生成质检单') }}</text>
              <text class="task-subtitle">{{ displayText(item.inboundNo, '未关联入库单') }} · {{ displayText(item.partnerName, '未维护单位') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view v-if="taskDetails(item).length" class="task-material-list">
            <view class="task-material-head">
              <text>物料明细</text>
              <text>{{ taskDetails(item).length }} 项</text>
            </view>
            <view v-for="(material, materialIndex) in taskDetails(item).slice(0, 2)" :key="detailRowKey(material, materialIndex)" class="task-material-row">
              <view>
                <text class="material-field-label">物料编码</text>
                <text class="material-field-value">{{ displayText(material.materialNo) }}</text>
              </view>
              <view>
                <text class="material-field-label">物料名称</text>
                <text class="material-field-value">{{ displayText(material.materialName) }}</text>
              </view>
            </view>
            <text v-if="taskDetails(item).length > 2" class="task-material-more">另有 {{ taskDetails(item).length - 2 }} 项，点击详情查看</text>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ inspectionTypeText(item.inspectionType) }}</text>
              <text class="metric-label">质检类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ resultText(item.result) }}</text>
              <text class="metric-label">结论</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.warehouse) }}</text>
              <text class="metric-label">仓库</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">来源</text>
              <text class="info-value">{{ sourceTypeText(item.sourceType) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">质检人</text>
              <text class="info-value">{{ displayText(item.inspectorName) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">创建时间</text>
              <text class="info-value">{{ dateTimeText(item.createdAt) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ statusTip(item.status) }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canHandle && canInspect(item)" class="primary-soft-btn mini-btn" @click.stop="openInspect(item)">处理</button>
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
            <text class="popup-title">筛选质检任务</text>
            <text class="popup-subtitle">按质检单、入库单和任务状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">质检单号</text><uni-easyinput v-model="queryForm.inspectionNo" placeholder="请输入质检单号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">入库单号</text><uni-easyinput v-model="queryForm.inboundNo" placeholder="请输入入库单号" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-block">
          <text class="label">状态</text>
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
          <view class="popup-title-wrap">
            <text class="popup-title">{{ displayText(detail.inspectionNo, '质检任务详情') }}</text>
            <text class="popup-subtitle">{{ statusText(detail.status) }} · {{ resultText(detail.result) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.status)">
            <view class="overview-main">
              <text class="overview-title">{{ displayText(detail.inboundNo) }}</text>
              <text class="overview-desc">{{ sourceTypeText(detail.sourceType) }} · {{ inspectionTypeText(detail.inspectionType) }}</text>
            </view>
          </view>
          <view class="detail-grid">
            <view class="detail-item"><text>质检单号</text><text>{{ displayText(detail.inspectionNo) }}</text></view>
            <view class="detail-item"><text>入库单号</text><text>{{ displayText(detail.inboundNo) }}</text></view>
            <view class="detail-item"><text>来源</text><text>{{ sourceTypeText(detail.sourceType) }}</text></view>
            <view class="detail-item"><text>仓库</text><text>{{ displayText(detail.warehouse) }}</text></view>
            <view class="detail-item"><text>质检类型</text><text>{{ inspectionTypeText(detail.inspectionType) }}</text></view>
            <view class="detail-item"><text>结论</text><text>{{ resultText(detail.result) }}</text></view>
            <view class="detail-item"><text>质检人</text><text>{{ displayText(detail.inspectorName) }}</text></view>
            <view class="detail-item"><text>完成时间</text><text>{{ dateTimeText(detail.completedAt) }}</text></view>
          </view>

          <view class="detail-section">
            <view class="detail-section-head">
              <text>质检明细</text>
              <text>{{ detailDetails.length }} 项</text>
            </view>
            <view v-for="(item, index) in detailDetails" :key="detailRowKey(item, index)" class="detail-line">
              <view class="detail-line-head">
                <text>物料 {{ index + 1 }}</text>
                <text>{{ detailResultText(item) }}</text>
              </view>
              <view class="detail-material-grid">
                <view>
                  <text class="material-field-label">物料编码</text>
                  <text class="material-field-value">{{ displayText(item.materialNo) }}</text>
                </view>
                <view>
                  <text class="material-field-label">物料名称</text>
                  <text class="material-field-value">{{ displayText(item.materialName) }}</text>
                </view>
              </view>
              <view class="detail-line-grid">
                <text>入库 {{ qtyText(item.inboundQty) }}</text>
                <text>抽检 {{ qtyText(item.sampleQty) }}</text>
                <text>合格 {{ qtyText(item.qualifiedQty) }}</text>
                <text>不合格 {{ qtyText(item.unqualifiedQty) }}</text>
              </view>
              <text v-if="hasText(item.reason)" class="line-reason">{{ trimText(item.reason) }}</text>
            </view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canHandle && canInspect(detail)" class="primary-soft-btn action-btn" @click="inspectFromDetail">处理</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="inspectPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel inspect-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">处理质检任务</text>
            <text class="popup-subtitle">{{ displayText(inspectTask.inspectionNo) }} · {{ displayText(inspectTask.inboundNo) }}</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeInspect">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="inspect-scroll">
          <view class="field-grid">
            <view class="field-block">
              <text class="label required">质检类型</text>
              <uni-data-checkbox v-model="inspectForm.inspectionType" mode="button" :localdata="inspectionTypeOptions" selected-color="#2f7df6" @change="handleInspectionTypeChange" />
            </view>
            <view class="field-block">
              <text class="label required">质检结论</text>
              <uni-data-checkbox v-model="inspectForm.result" mode="button" :localdata="resultOptions" selected-color="#2f7df6" @change="handleResultChange" />
            </view>
          </view>
          <view class="handling-card">
            <text>处理方式</text>
            <text>{{ handlingActionText(inspectForm.handlingAction) }}</text>
          </view>

          <view v-if="inspectForm.inspectionType !== 'exempt'" class="inspect-detail-list">
            <view v-for="(item, index) in inspectForm.details" :key="detailRowKey(item, index)" class="inspect-detail-card">
              <view class="detail-material-grid inspect-material-grid">
                <view>
                  <text class="material-field-label">物料编码</text>
                  <text class="material-field-value">{{ displayText(item.materialNo) }}</text>
                </view>
                <view>
                  <text class="material-field-label">物料名称</text>
                  <text class="material-field-value">{{ displayText(item.materialName) }}</text>
                </view>
              </view>
              <view class="field-grid">
                <view class="field-block"><text class="label">入库数量</text><uni-easyinput :model-value="qtyText(item.inboundQty)" disabled :input-border="false" :styles="inputStyles" /></view>
                <view class="field-block"><text class="label">抽检数量</text><uni-easyinput v-model="item.sampleQty" type="digit" :disabled="inspectForm.inspectionType === 'full'" :input-border="false" :styles="inputStyles" /></view>
              </view>
              <view class="field-grid">
                <view class="field-block"><text class="label">合格数量</text><uni-easyinput v-model="item.qualifiedQty" type="digit" :input-border="false" :styles="inputStyles" @blur="clampRow(item)" /></view>
                <view class="field-block"><text class="label">不合格数量</text><uni-easyinput v-model="item.unqualifiedQty" type="digit" :input-border="false" :styles="inputStyles" @blur="clampRow(item)" /></view>
              </view>
              <view class="field-block"><text class="label">不合格原因</text><uni-easyinput v-model="item.reason" placeholder="存在不合格时填写" :input-border="false" :styles="inputStyles" /></view>
            </view>
          </view>
          <view class="field-block">
            <text class="label">{{ inspectForm.inspectionType === 'exempt' ? '免检说明' : '质检说明' }}</text>
            <uni-easyinput v-model="inspectForm.remark" type="textarea" :placeholder="inspectForm.inspectionType === 'exempt' ? '请输入免检说明' : '请输入质检说明'" :input-border="false" :styles="inputStyles" />
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeInspect">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitInspect">{{ submitting ? '提交中...' : '提交' }}</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { inspectionApi } from '../api/quality/inspection'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'

const PAGE_SIZE = 20
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const inspectPopup = ref(null)
const taskRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const submitting = ref(false)
const detail = ref({})
const inspectTask = ref({})
const toast = useToast()
const routeTarget = ref({ taskId: '', inspectionNo: '', autoOpen: false, attempted: false })

const queryForm = reactive({ inspectionNo: '', inboundNo: '', status: '' })
const inspectForm = reactive({ inspectionType: 'sampling', result: 'qualified', handlingAction: 'inbound', remark: '', details: [] })

const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const statusOptions = [
  { text: '全部', value: '' },
  { text: '待领取', value: 'pending' },
  { text: '质检中', value: 'inspecting' },
  { text: '合格入库', value: 'completed' },
  { text: '部分合格', value: 'partial' },
  { text: '拒收退货', value: 'reject_return' },
  { text: '全部已结束', value: 'finished' },
]
const inspectionTypeOptions = [{ text: '免检', value: 'exempt' }, { text: '抽检', value: 'sampling' }, { text: '全检', value: 'full' }]
const resultOptions = [{ text: '合格', value: 'qualified' }, { text: '部分合格', value: 'partial' }, { text: '不合格', value: 'unqualified' }]

const canHandle = computed(() => hasAnyPermission(['quality:inspection:handle']))
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) count += 1 })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个质检任务`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const detailDetails = computed(() => Array.isArray(detail.value?.details) ? detail.value.details : [])

function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function dateTimeText(value) { if (!value) return '-'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function qtyValue(value) { const num = Number(value || 0); return Number.isFinite(num) ? Math.max(Number(num.toFixed(3)), 0) : 0 }
function qtyText(value) { const num = qtyValue(value); return Number.isInteger(num) ? String(num) : num.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') }
function normalizeTask(row = {}) {
  return {
    ...row,
    id: row.id,
    inspectionNo: row.inspectionNo ?? row.inspection_no,
    inboundNo: row.inboundNo ?? row.inbound_no,
    sourceType: row.sourceType ?? row.source_type,
    partnerName: row.partnerName ?? row.partner_name,
    warehouse: row.warehouse,
    status: row.status,
    inspectionType: row.inspectionType ?? row.inspection_type,
    result: row.result,
    inspectorName: row.inspectorName ?? row.inspector_name,
    createdAt: row.createdAt ?? row.created_at,
    claimedAt: row.claimedAt ?? row.claimed_at,
    completedAt: row.completedAt ?? row.completed_at,
    details: (Array.isArray(row.details) ? row.details : []).map(normalizeDetail),
  }
}
function normalizeDetail(row = {}) {
  return {
    ...row,
    inboundDetailId: row.inboundDetailId ?? row.inbound_detail_id,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
    specification: row.specification,
    inboundQty: qtyValue(row.inboundQty ?? row.inbound_qty),
    sampleQty: qtyValue(row.sampleQty ?? row.sample_qty ?? row.inboundQty ?? row.inbound_qty),
    qualifiedQty: qtyValue(row.qualifiedQty ?? row.qualified_qty ?? row.inboundQty ?? row.inbound_qty),
    unqualifiedQty: qtyValue(row.unqualifiedQty ?? row.unqualified_qty),
    result: row.result,
    reason: row.reason || '',
    remark: row.remark || '',
  }
}
function rowKey(item, index) { return item.id || item.inspectionNo || String(index) }
function detailRowKey(item, index) { return item.inboundDetailId || item.materialNo || String(index) }
function taskDetails(item = {}) { return Array.isArray(item.details) ? item.details : [] }
function canInspect(item = {}) { return ['pending', 'inspecting'].includes(item.status) }
async function hydrateTaskDetails(task = {}) {
  if (!task.id || taskDetails(task).length) return task
  const response = await inspectionApi.detail(task.id)
  if (response.code !== API_CODE_SUCCESS) return task
  return normalizeTask({ ...task, ...(response.data || response) })
}
function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    if (/^IN|RK|QC|INS/i.test(text)) query.inspectionNo = text
    else query.inboundNo = text
  }
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) query[key] = queryForm[key] })
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await inspectionApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载质检任务失败')
      toast.showErrorToast(response.message || '加载质检任务失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeTask)
    const hydratedPageRows = await Promise.all(pageRows.map(hydrateTaskDetails))
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(
      pageNo === 1 ? hydratedPageRows : [...rows.value, ...hydratedPageRows],
      total.value,
      pageSize,
      hydratedPageRows
    )
    if (pageNo === 1) await applyRouteTarget(hydratedPageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载质检任务失败')
    toast.showErrorToast(error?.message || '加载质检任务失败')
  } finally {
    loading.value = false
  }
}
async function applyRouteTarget(list = []) {
  const target = routeTarget.value
  if (!target.autoOpen || target.attempted) return
  target.attempted = true
  const row = list.find((item) =>
    (target.taskId && String(item.id) === String(target.taskId)) ||
    (target.inspectionNo && String(item.inspectionNo) === String(target.inspectionNo))
  )
  if (!row) { toast.showToast('未找到指定质检任务，请检查任务是否已处理'); return }
  if (canHandle.value && canInspect(row)) await openInspect(row)
  else await openDetail(row)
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
  taskRows.value = []
  paging.value?.completeByError?.(message)
}
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function handleSearch() { closeFilter(); refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function resetFilter() {
  keyword.value = ''
  Object.assign(queryForm, { inspectionNo: '', inboundNo: '', status: '' })
  closeFilter()
  refreshList()
}
async function loadDetail(row = {}) {
  const response = await inspectionApi.detail(row.id)
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载质检详情失败')
    return null
  }
  return normalizeTask(response.data || response)
}
async function openDetail(row = {}) {
  const data = await loadDetail(row)
  if (!data) return
  detail.value = { ...data, details: (data.details || []).map(normalizeDetail) }
  detailPopup.value?.open?.('bottom')
}
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) { if (!event?.show) detail.value = {} }
async function inspectFromDetail() {
  const row = detail.value
  closeDetail()
  await openInspect(row)
}
async function openInspect(row = {}) {
  let current = row
  if (row.status === 'pending') {
    const claim = await inspectionApi.claim(row.id)
    if (claim.code !== API_CODE_SUCCESS) { toast.showErrorToast(claim.message || '领取失败'); return }
    toast.showSuccessToast('领取成功')
  }
  const data = await loadDetail(row)
  if (!data) return
  current = { ...data, details: (data.details || []).map(normalizeDetail) }
  inspectTask.value = current
  resetInspectForm(current)
  inspectPopup.value?.open?.('bottom')
  refreshList()
}
function closeInspect() { if (!submitting.value) inspectPopup.value?.close?.() }
function resetInspectForm(task = {}) {
  inspectForm.inspectionType = 'sampling'
  inspectForm.result = 'qualified'
  inspectForm.handlingAction = 'inbound'
  inspectForm.remark = ''
  inspectForm.details = (task.details || []).map((item) => ({
    ...normalizeDetail(item),
    sampleQty: qtyValue(item.sampleQty ?? item.inboundQty),
    qualifiedQty: qtyValue(item.qualifiedQty ?? item.inboundQty),
    unqualifiedQty: qtyValue(item.unqualifiedQty),
  }))
}
function handleInspectionTypeChange() {
  if (inspectForm.inspectionType === 'exempt') {
    inspectForm.result = 'qualified'
    inspectForm.handlingAction = 'inbound'
  }
  if (inspectForm.inspectionType === 'full') {
    inspectForm.details.forEach((row) => { row.sampleQty = qtyValue(row.inboundQty) })
  }
  handleResultChange()
}
function handleResultChange() {
  inspectForm.handlingAction = inspectForm.result === 'qualified' ? 'inbound' : (inspectForm.result === 'partial' ? 'partial' : 'reject_return')
  inspectForm.details.forEach((row) => {
    const inbound = qtyValue(row.inboundQty)
    if (inspectForm.result === 'qualified') {
      row.qualifiedQty = inbound
      row.unqualifiedQty = 0
    } else if (inspectForm.result === 'unqualified') {
      row.qualifiedQty = 0
      row.unqualifiedQty = inbound
    } else {
      clampRow(row)
    }
  })
}
function clampRow(row = {}) {
  const inbound = qtyValue(row.inboundQty)
  row.sampleQty = Math.min(qtyValue(row.sampleQty), inbound)
  row.qualifiedQty = Math.min(qtyValue(row.qualifiedQty), inbound)
  row.unqualifiedQty = Math.min(qtyValue(row.unqualifiedQty), Math.max(inbound - row.qualifiedQty, 0))
}
function detailResult(row = {}) {
  const qualified = qtyValue(row.qualifiedQty)
  const unqualified = qtyValue(row.unqualifiedQty)
  if (qualified > 0 && unqualified > 0) return 'partial'
  if (unqualified > 0) return 'unqualified'
  return 'qualified'
}
function buildPayload() {
  const result = inspectForm.inspectionType === 'exempt' ? 'qualified' : inspectForm.result
  return {
    inspectionType: inspectForm.inspectionType,
    result,
    handlingAction: result === 'qualified' ? 'inbound' : (result === 'partial' ? 'partial' : 'reject_return'),
    remark: inspectForm.remark,
    details: inspectForm.inspectionType === 'exempt' ? [] : inspectForm.details.map((row) => ({
      inboundDetailId: row.inboundDetailId,
      materialName: row.materialName,
      materialNo: row.materialNo,
      inboundQty: qtyValue(row.inboundQty),
      sampleQty: inspectForm.inspectionType === 'full' ? qtyValue(row.inboundQty) : qtyValue(row.sampleQty),
      qualifiedQty: qtyValue(row.qualifiedQty),
      unqualifiedQty: qtyValue(row.unqualifiedQty),
      result: detailResult(row),
      reason: row.reason,
      handlingAction: detailResult(row) === 'qualified' ? 'inbound' : (detailResult(row) === 'partial' ? 'partial' : 'reject_return'),
      remark: row.remark,
    })),
  }
}
function validatePayload(payload) {
  if (payload.inspectionType === 'exempt') {
    if (!hasText(payload.remark)) { toast.showToast('请输入免检说明'); return false }
    return true
  }
  for (const item of payload.details) {
    const label = item.materialName || item.materialNo || '物料'
    const inbound = qtyValue(item.inboundQty)
    const sample = qtyValue(item.sampleQty)
    const qualified = qtyValue(item.qualifiedQty)
    const unqualified = qtyValue(item.unqualifiedQty)
    if (inbound <= 0) { toast.showToast(`${label}入库数量必须大于0`); return false }
    if (payload.inspectionType === 'sampling' && sample <= 0) { toast.showToast(`${label}抽检数量必须大于0`); return false }
    if (sample > inbound) { toast.showToast(`${label}抽检数量不能大于入库数量`); return false }
    if (qtyValue(qualified + unqualified) !== inbound) { toast.showToast(`${label}合格与不合格数量之和需等于入库数量`); return false }
    if (payload.result === 'qualified' && (qualified !== inbound || unqualified !== 0)) {
      toast.showToast(`${label}合格结论下合格数量必须等于入库数量，不合格数量必须为0`)
      return false
    }
    if (payload.result === 'unqualified' && (qualified !== 0 || unqualified !== inbound)) {
      toast.showToast(`${label}不合格结论下不合格数量必须等于入库数量，合格数量必须为0`)
      return false
    }
    if (unqualified > 0 && !hasText(item.reason || payload.remark)) { toast.showToast('存在不合格数量时必须填写原因'); return false }
  }
  const totalQualified = payload.details.reduce((sum, item) => sum + qtyValue(item.qualifiedQty), 0)
  const totalUnqualified = payload.details.reduce((sum, item) => sum + qtyValue(item.unqualifiedQty), 0)
  if (payload.result === 'partial' && (!totalQualified || !totalUnqualified)) { toast.showToast('部分合格需同时存在合格和不合格数量'); return false }
  if (payload.result === 'unqualified' && totalQualified > 0) { toast.showToast('存在合格数量时质检结论应选择部分合格'); return false }
  return true
}
async function submitInspect() {
  const payload = buildPayload()
  if (!validatePayload(payload)) return
  submitting.value = true
  try {
    const response = await inspectionApi.submit(inspectTask.value.id, payload)
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '提交质检失败'); return }
    toast.showSuccessToast('质检结果已提交')
    uni.$emit('quality-inspection-updated', { taskId: inspectTask.value.id })
    inspectPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}
function statusText(value) { return { pending: '待领取', inspecting: '质检中', completed: '合格入库', partial: '部分合格', reject_return: '拒收退货', rejected: '拒收退货', returned: '拒收退货', finished: '全部已结束' }[value] || displayText(value) }
function statusClass(value) {
  if (value === 'completed') return 'status-pill status-success'
  if (['reject_return', 'rejected', 'returned'].includes(value)) return 'status-pill status-danger'
  if (value === 'inspecting') return 'status-pill status-primary'
  return 'status-pill status-warning'
}
function overviewClass(value) {
  if (value === 'completed') return 'overview-card status-success'
  if (['reject_return', 'rejected', 'returned'].includes(value)) return 'overview-card status-danger'
  if (value === 'inspecting') return 'overview-card status-primary'
  return 'overview-card status-warning'
}
function statusTip(value) { return canInspect({ status: value }) ? '可进入处理' : '任务已结束' }
function sourceTypeText(value) { return { supplier_inbound: '供应商入库', processor_inbound: '加工商入库', material_inbound: '入库' }[value] || displayText(value) }
function sourceTypeShortText(value) { return value === 'supplier_inbound' ? '供' : value === 'processor_inbound' ? '加' : '检' }
function sourceBadgeClass(value) { return value === 'supplier_inbound' ? 'source-badge source-supplier' : value === 'processor_inbound' ? 'source-badge source-processor' : 'source-badge source-default' }
function inspectionTypeText(value) { return { exempt: '免检', sampling: '抽检', full: '全检' }[value] || '-' }
function resultText(value) { return { qualified: '合格', partial: '部分合格', unqualified: '不合格' }[value] || '-' }
function handlingActionText(value) { return { inbound: '合格自动放行', partial: '部分放行/部分拒收退货', reject_return: '拒收退货' }[value] || '-' }
function detailResultText(row = {}) { return resultText(row.result || detailResult(row)) }

onLoad(async (options = {}) => {
  initialized.value = await authGuard(['quality:inspection:list'])
  if (options.status) queryForm.status = options.status
  routeTarget.value = { taskId: trimText(options.taskId || options.task_id), inspectionNo: trimText(options.inspectionNo || options.inspection_no), autoOpen: String(options.autoOpen || options.auto_open) === '1', attempted: false }
  if (routeTarget.value.inspectionNo) queryForm.inspectionNo = routeTarget.value.inspectionNo
  if (initialized.value) refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.task-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.task-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.task-head,.metric-grid,.info-grid,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head,.overview-card,.detail-line-head,.detail-line-grid,.selector-row { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.task-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.task-card { padding:22rpx; }
.task-head { align-items:center; gap:12rpx; }
.source-badge { flex-shrink:0; width:58rpx; height:58rpx; border-radius:18rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.source-supplier { background:#ecfeff; color:#0891b2; }
.source-processor { background:#fff7ed; color:#f97316; }
.source-default { background:#eff6ff; color:#2563eb; }
.task-title,.popup-title,.empty-title,.overview-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.task-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.task-material-list { margin-top:18rpx; padding:14rpx 16rpx; border:2rpx solid #e2e8f0; border-radius:16rpx; background:#f8fafc; }
.task-material-head { display:flex; align-items:center; justify-content:space-between; color:#334155; font-size:22rpx; font-weight:900; }
.task-material-head text:last-child { color:#64748b; font-size:20rpx; }
.task-material-row { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; margin-top:12rpx; padding-top:12rpx; border-top:2rpx solid #e8eef5; }
.task-material-row > view,.detail-material-grid > view { min-width:0; }
.material-field-label { display:block; color:#64748b; font-size:20rpx; font-weight:800; }
.material-field-value { display:block; margin-top:5rpx; color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.task-material-more { display:block; margin-top:12rpx; color:#64748b; font-size:20rpx; }
.status-pill { flex-shrink:0; max-width:132rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.status-primary { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.status-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide,.detail-item.wide { grid-column:1 / -1; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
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
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel,.inspect-panel { min-height:72vh; }
.detail-scroll,.inspect-scroll { max-height:66vh; }
.overview-card { padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; align-items:center; }
.overview-title { font-size:31rpx; line-height:1.25; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.detail-section { margin-top:20rpx; }
.detail-section-head { display:flex; justify-content:space-between; color:#334155; font-size:24rpx; font-weight:900; }
.detail-line,.inspect-detail-card { margin-top:12rpx; padding:16rpx; border-radius:16rpx; background:#fff; border:2rpx solid #e2e8f0; }
.detail-line-head { justify-content:space-between; gap:12rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.detail-line-head text:first-child { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-material-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:12rpx; padding:14rpx; border-radius:12rpx; background:#f8fafc; }
.inspect-material-grid { margin-top:0; margin-bottom:14rpx; }
.detail-line-grid { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-top:12rpx; color:#475569; font-size:22rpx; }
.line-reason { display:block; margin-top:10rpx; color:#dc2626; font-size:22rpx; }
.handling-card { margin-top:18rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; }
.handling-card text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.handling-card text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:26rpx; font-weight:900; }
.inspect-material { display:block; color:#0f172a; font-size:25rpx; font-weight:900; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
