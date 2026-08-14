<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="approvalRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryApprovals"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">采购审批</text>
              <text class="page-subtitle">同步采购管理采购审批，查看采购申请并处理待办</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || approvalRows.length }}</text>
              <text>待办</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索单号/申请人"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>{{ activeSearchLabel }}</text>
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">审批待办</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !approvalRows.length" class="state-card empty-card">
        <uni-icons type="checkbox" size="32" color="#94a3b8" />
        <text class="empty-title">暂无采购审批</text>
        <text class="empty-desc">当前没有匹配的采购审批待办</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="approval-list">
        <view v-for="(item, index) in approvalRows" :key="approvalKey(item, index)" class="approval-card">
          <view class="approval-head" @click="openDetail(item, '')">
            <view class="approval-main">
              <text class="approval-title">{{ displayText(item.businessNo) }}</text>
              <text class="approval-subtitle">{{ displayText(item.title, '采购申请审批') }}</text>
            </view>
            <view class="status-pill">
              <text>{{ displayText(item.nodeName, '审批确认') }}</text>
            </view>
          </view>

          <view class="metric-grid" @click="openDetail(item, '')">
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.itemCount, '0') }}</text>
              <text class="metric-label">物料数</text>
            </view>
            <view class="metric-item primary">
              <text class="metric-value">{{ money(item.totalAmount) }}</text>
              <text class="metric-label">预估金额</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ formatDate(item.expectedDate) }}</text>
              <text class="metric-label">期望到货</text>
            </view>
          </view>

          <view class="info-grid" @click="openDetail(item, '')">
            <view class="info-item">
              <text class="info-label">申请人</text>
              <text class="info-value">{{ displayText(item.applicantName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">部门</text>
              <text class="info-value">{{ displayText(item.department) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ sourceLabel(item.sourceMode) }} · {{ formatTime(item.createdAt) }}</text>
            <view class="foot-actions">
              <button class="ghost-btn mini-btn" @click="openDetail(item, '')">查看</button>
              <button v-if="canApprove" class="primary-btn mini-btn" @click="openDetail(item, 'approve')">通过</button>
              <button v-if="canApprove" class="danger-btn mini-btn" @click="openDetail(item, 'reject')">驳回</button>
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
            <text class="popup-title">筛选采购审批</text>
            <text class="popup-subtitle">按申请单号或申请人搜索</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">搜索范围</text>
          <uni-data-checkbox
            v-model="queryForm.searchField"
            mode="button"
            :localdata="searchFieldOptions"
            selected-color="#2f7df6"
          />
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
            <text class="popup-title">{{ detailTitle }}</text>
            <text class="popup-subtitle">{{ detailSubtitle }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view v-if="detailLoading" class="detail-loading">加载审批详情中...</view>
          <template v-else>
            <view class="detail-section">
              <view class="detail-grid">
                <view class="detail-item">
                  <text>申请单号</text>
                  <text>{{ displayText(detail.request.requestNo) }}</text>
                </view>
                <view class="detail-item">
                  <text>申请标题</text>
                  <text>{{ displayText(detail.request.title) }}</text>
                </view>
                <view class="detail-item">
                  <text>申请人</text>
                  <text>{{ displayText(detail.request.applicantName) }}</text>
                </view>
                <view class="detail-item">
                  <text>部门</text>
                  <text>{{ displayText(detail.request.department) }}</text>
                </view>
                <view class="detail-item">
                  <text>预估金额</text>
                  <text>{{ money(detail.request.totalAmount) }}</text>
                </view>
                <view class="detail-item">
                  <text>总数量</text>
                  <text>{{ numberText(detail.request.totalQuantity) }}</text>
                </view>
                <view class="detail-item">
                  <text>业务类型</text>
                  <text>{{ displayText(detail.request.designOrderType) }}</text>
                </view>
                <view class="detail-item">
                  <text>加急状态</text>
                  <text>{{ displayText(detail.request.urgencyLevel) }}</text>
                </view>
                <view class="detail-item">
                  <text>当前节点</text>
                  <text>{{ displayText(detail.task.nodeName, '审批确认') }}</text>
                </view>
                <view class="detail-item">
                  <text>审批状态</text>
                  <text :class="approvalStatusClass(detail.request.approvalStatus || detail.task.approvalStatus)">
                    {{ approvalStatusLabel(detail.request.approvalStatus || detail.task.approvalStatus) }}
                  </text>
                </view>
              </view>

              <view class="field-block">
                <text class="label">期望到货日期</text>
                <picker mode="date" :disabled="!pendingAction" :value="actionForm.expectedDate" @change="onExpectedDateChange">
                  <view :class="pendingAction ? 'picker-box' : 'picker-box disabled'">
                    <text>{{ displayText(actionForm.expectedDate || normalizeDateValue(detail.request.expectedDate), '请选择日期') }}</text>
                    <uni-icons v-if="pendingAction" type="right" size="16" color="#94a3b8" />
                  </view>
                </picker>
              </view>

              <view v-if="hasText(detail.request.remark)" class="remark-box">
                <text>{{ trimText(detail.request.remark) }}</text>
              </view>
            </view>

            <view class="detail-section">
              <view class="section-row">
                <text class="section-label">物料明细</text>
                <text class="section-count">{{ detail.items.length }} 条</text>
              </view>
              <view v-if="!detail.items.length" class="mini-empty">暂无物料明细</view>
              <view v-for="item in detail.items" :key="itemKey(item)" class="material-card">
                <view class="material-head">
                  <view class="material-main">
                    <text class="material-title">{{ displayText(item.materialName) }}</text>
                    <text class="material-subtitle">{{ displayText(item.materialNo) }} · {{ displayText(item.specification) }}</text>
                  </view>
                  <view :class="itemStatusClass(item.statusLabel)">
                    <text>{{ displayText(item.statusLabel, '待下单') }}</text>
                  </view>
                </view>
                <view class="material-meta">
                  <text>序号 {{ displayText(item.seq) }}</text>
                  <text>编码 {{ displayText(item.materialNo) }}</text>
                  <text>数量 {{ numberText(item.quantity) }}</text>
                  <text>材质 {{ displayText(item.materialMark) }}</text>
                  <text>供应商 {{ displayText(item.supplierName) }}</text>
                </view>
              </view>
            </view>

            <view class="detail-section">
              <view class="section-row">
                <text class="section-label">审批记录</text>
                <text class="section-count">{{ detail.records.length }} 条</text>
              </view>
              <view v-if="!detail.records.length" class="mini-empty">暂无审批记录</view>
              <view v-for="record in detail.records" :key="recordKey(record)" class="record-card">
                <view class="record-head">
                  <text>{{ displayText(record.nodeName) }}</text>
                  <text>{{ formatTime(record.actionTime) }}</text>
                </view>
                <view class="record-info">
                  <text>操作人：{{ displayText(record.approverName) }}</text>
                  <text>动作：{{ actionLabel(record.action) }}</text>
                </view>
                <text v-if="hasText(record.comment)" class="record-comment">{{ trimText(record.comment) }}</text>
                <text v-if="hasText(record.attachment)" class="record-comment">附件：{{ trimText(record.attachment) }}</text>
              </view>
            </view>

            <view v-if="pendingAction" class="detail-section">
              <text class="label">{{ pendingAction === 'reject' ? '驳回意见' : '审批意见' }}</text>
              <textarea
                v-model="actionForm.comment"
                class="textarea"
                :placeholder="pendingAction === 'reject' ? '驳回时必须填写审批意见' : '可填写审批意见'"
                placeholder-class="placeholder"
              />
            </view>
          </template>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <template v-if="pendingAction && canApprove">
            <button
              :class="pendingAction === 'reject' ? 'danger-btn action-btn' : 'primary-btn action-btn'"
              :disabled="submitting"
              @click="submitAction"
            >
              {{ submitting ? '处理中...' : pendingAction === 'reject' ? '确认驳回' : '确认通过' }}
            </button>
          </template>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { purchaseApprovalApi } from '../api/purchase/approval'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = [
  'purchase:approval:list',
  'purchase:approval:approve',
  'ai:procurementConversation:purchaseUser',
  'ai:procurementConversation:purchaseManager',
]
const APPROVE_PERMISSIONS = [
  'purchase:approval:approve',
  'ai:procurementConversation:purchaseManager',
]

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const detailLoading = ref(false)
const submitting = ref(false)
const approvalRows = ref([])
const total = ref(0)
const activeRow = ref(null)
const pendingAction = ref('')
const routeRequestId = ref('')

const queryForm = reactive({
  keyword: '',
  searchField: 'requestNo',
})

const actionForm = reactive({
  taskId: null,
  requestId: null,
  sourceMode: '',
  expectedDate: '',
  comment: '',
})

const detail = reactive(createEmptyDetail())

const searchFieldOptions = [
  { text: '申请单号', value: 'requestNo' },
  { text: '申请人', value: 'applicantName' },
]

const canApprove = computed(() => hasAnyPermission(APPROVE_PERMISSIONS))
const activeSearchLabel = computed(() => searchFieldOptions.find((item) => item.value === queryForm.searchField)?.text || '申请单号')
const listTipText = computed(() => `搜索：${activeSearchLabel.value}，共 ${total.value || approvalRows.value.length} 条`)
const detailTitle = computed(() => displayText(detail.request.requestNo || activeRow.value?.businessNo, '采购审批详情'))
const detailSubtitle = computed(() => `${displayText(detail.request.title || activeRow.value?.title, '采购申请审批')} · ${displayText(detail.task.nodeName || activeRow.value?.nodeName, '审批确认')}`)

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function hasText(value) {
  return trimText(value).length > 0
}

function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text || fallback
}

function numberValue(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function numberText(value) {
  return numberValue(value).toFixed(3).replace(/\.?0+$/, '') || '0'
}

function money(value) {
  return numberValue(value).toFixed(2).replace(/\.?0+$/, '') || '0'
}

function formatDate(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(0, 10) : '-'
}

function normalizeDateValue(value) {
  const date = formatDate(value)
  return date === '-' ? '' : date
}

function formatTime(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(0, 16) : '-'
}

function createEmptyDetail() {
  return {
    request: {},
    task: {},
    details: [],
    items: [],
    records: [],
  }
}

function unwrapDetailSource(source = {}) {
  if (!source || typeof source !== 'object') return {}
  if (source.request || source.task || source.details || source.items || source.records) return source
  if (source.data && typeof source.data === 'object') return unwrapDetailSource(source.data)
  return source
}

function resetDetail(payload = {}) {
  const next = normalizeDetail(payload)
  detail.request = next.request
  detail.task = next.task
  detail.details = next.details
  detail.items = next.items
  detail.records = next.records
}

function buildItemStatus(item = {}) {
  if (numberValue(item.inboundQuantity ?? item.inbound_quantity) > 0) return '已入库'
  if (numberValue(item.arrivalConfirmedQuantity ?? item.arrival_confirmed_quantity) > 0) return '已收货'
  if (numberValue(item.orderedQuantity ?? item.ordered_quantity) > 0) return '跟单中'
  return '待下单'
}

function normalizeItems(source = {}) {
  const request = source.request || {}
  const rows = [
    source.items,
    source.details,
    source.materials,
    request.items,
    request.details,
    request.materials,
  ].find((item) => Array.isArray(item) && item.length) || []
  return rows.map((item, index) => ({
    id: item.id ?? `${index}`,
    seq: Number(item.seq ?? index + 1),
    materialNo: item.materialNo ?? item.material_no ?? item.partNo ?? item.part_no ?? '',
    materialName: item.materialName ?? item.material_name ?? item.partName ?? item.part_name ?? '',
    materialMark: item.materialMark ?? item.material_mark ?? item.material ?? item.materialNameValue ?? '',
    specification: item.specification ?? item.spec ?? item.model ?? '',
    quantity: item.quantity ?? item.adjustedQuantity ?? item.adjusted_quantity ?? item.purchaseQuantity ?? item.purchase_quantity ?? 0,
    statusLabel: item.statusLabel ?? item.status_label ?? buildItemStatus(item),
    supplierName: item.supplierName ?? item.supplier_name ?? '',
  }))
}

function normalizeRecords(source = {}) {
  const rows = [
    source.records,
    source.approvalRecords,
    source.approval_records,
    source.workflowRecords,
    source.workflow_records,
  ].find((item) => Array.isArray(item) && item.length) || []
  return rows.map((record, index) => ({
    id: record.id ?? `${index}`,
    instanceId: record.instanceId ?? record.instance_id,
    nodeId: record.nodeId ?? record.node_id,
    nodeName: record.nodeName ?? record.node_name ?? '',
    approverId: record.approverId ?? record.approver_id,
    approverName: record.approverName ?? record.approver_name ?? record.actionUserName ?? record.action_user_name ?? '',
    action: record.action ?? record.actionType ?? record.action_type ?? '',
    comment: record.comment ?? record.actionComment ?? record.action_comment ?? record.approvalComment ?? record.approval_comment ?? '',
    attachment: record.attachment ?? record.attachments ?? record.fileUrl ?? record.file_url ?? '',
    actionTime: record.actionTime ?? record.action_time ?? record.completedAt ?? record.completed_at ?? record.createdAt ?? record.created_at ?? '',
  }))
}

function normalizeDetail(source = {}) {
  const payload = unwrapDetailSource(source)
  const request = payload.request || payload.purchaseRequest || payload.purchase_request || {}
  const task = payload.task || payload.todoTask || payload.todo_task || {}
  return {
    ...createEmptyDetail(),
    ...payload,
    request,
    task,
    details: Array.isArray(payload.details) ? payload.details : [],
    items: normalizeItems({ ...payload, request }),
    records: normalizeRecords(payload),
  }
}

function normalizeRow(row = {}) {
  return {
    taskId: row.taskId ?? row.task_id,
    requestId: row.requestId ?? row.request_id,
    instanceId: row.instanceId ?? row.instance_id,
    businessType: row.businessType ?? row.business_type,
    businessId: row.businessId ?? row.business_id,
    businessNo: row.businessNo ?? row.business_no,
    title: row.title,
    nodeName: row.nodeName ?? row.node_name,
    createdAt: row.createdAt ?? row.created_at,
    applicantName: row.applicantName ?? row.applicant_name,
    department: row.department,
    itemCount: row.itemCount ?? row.item_count ?? 0,
    totalAmount: row.totalAmount ?? row.total_amount ?? 0,
    expectedDate: row.expectedDate ?? row.expected_date,
    approvalStatus: row.approvalStatus ?? row.approval_status,
    sourceMode: row.sourceMode ?? row.source_mode,
    sourceLabel: row.sourceLabel ?? row.source_label,
  }
}

function approvalKey(item, index) {
  return item.taskId || item.requestId || item.businessNo || String(index)
}

function itemKey(item) {
  return item.id || `${item.seq}-${item.materialNo}`
}

function recordKey(record = {}) {
  return record.id || `${record.nodeName || 'record'}-${record.actionTime || ''}-${record.action || ''}-${record.approverName || ''}`
}

function sourceLabel(value) {
  if (value === 'legacy_pending') return '旧待审批主单'
  if (value === 'workflow') return 'workflow审批待办'
  return '审批待办'
}

function actionLabel(value) {
  const map = {
    submit: '提交',
    approve: '通过',
    reject: '驳回',
    cancel: '取消',
    transfer: '转交',
  }
  return map[value] || value || '-'
}

function approvalStatusLabel(value) {
  const map = {
    pending: '待审批',
    approved: '已通过',
    rejected: '已驳回',
    cancelled: '已取消',
    canceled: '已取消',
  }
  return map[trimText(value)] || displayText(value)
}

function approvalStatusClass(value) {
  const status = trimText(value)
  if (status === 'approved') return 'status-text success'
  if (status === 'rejected') return 'status-text danger'
  if (status === 'pending') return 'status-text warning'
  return 'status-text'
}

function itemStatusClass(value) {
  const text = trimText(value)
  if (text === '已入库') return 'item-status status-success'
  if (text === '已收货') return 'item-status status-primary'
  if (text === '跟单中') return 'item-status status-warning'
  return 'item-status'
}

function buildQuery(pageNo, pageSize) {
  const query = {
    pageNum: pageNo,
    pageSize,
  }
  const keyword = trimText(queryForm.keyword)
  if (keyword) query[queryForm.searchField || 'requestNo'] = keyword
  return query
}

async function queryApprovals(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await purchaseApprovalApi.listTodo(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载采购审批列表失败')
      toast.showErrorToast(response.message || '加载采购审批列表失败')
      return
    }
    const rows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeRow)
    total.value = Number(response.total ?? rows.length) || 0
    loaded.value = true
    completePaging(rows, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载采购审批列表失败')
    toast.showErrorToast(error?.message || '加载采购审批列表失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  approvalRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  approvalRows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryApprovals()
}

function handleSearch() {
  closeFilter()
  refreshList()
}

function openFilter() {
  filterVisible.value = true
  filterPopup.value?.open?.('bottom')
}

function closeFilter() {
  filterVisible.value = false
  filterPopup.value?.close?.()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event?.show)
}

function confirmFilter() {
  closeFilter()
  refreshList()
}

function resetFilter() {
  queryForm.keyword = ''
  queryForm.searchField = 'requestNo'
  closeFilter()
  refreshList()
}

function fillActionForm(row = {}) {
  actionForm.taskId = row.taskId || null
  actionForm.requestId = row.requestId || null
  actionForm.sourceMode = row.sourceMode || ''
  actionForm.expectedDate = normalizeDateValue(row.expectedDate)
  actionForm.comment = ''
}

function onExpectedDateChange(event) {
  if (!pendingAction.value) return
  actionForm.expectedDate = event?.detail?.value || ''
}

async function openDetail(row = {}, action = '') {
  if (!row.requestId && !row.taskId) {
    toast.showErrorToast('缺少采购审批标识')
    return
  }
  activeRow.value = row
  pendingAction.value = action
  fillActionForm(row)
  resetDetail()
  detailLoading.value = true
  detailPopup.value?.open?.('bottom')
  try {
    const response = row.sourceMode === 'legacy_pending' || !row.taskId
      ? await purchaseApprovalApi.requestDetail(row.requestId)
      : await purchaseApprovalApi.taskDetail(row.taskId)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载采购审批详情失败')
      closeDetail()
      return
    }
    resetDetail(response.data || {})
    actionForm.expectedDate = normalizeDateValue(detail.request.expectedDate)
    actionForm.taskId = detail.task.taskId || row.taskId || null
    actionForm.requestId = detail.request.requestId || row.requestId || null
    actionForm.sourceMode = detail.task.sourceMode || row.sourceMode || ''
  } finally {
    detailLoading.value = false
  }
}

async function openRequestDetailById(requestId) {
  if (!requestId) return
  const row = {
    requestId,
    businessNo: queryForm.keyword || '',
    sourceMode: 'legacy_pending',
  }
  activeRow.value = row
  pendingAction.value = ''
  fillActionForm(row)
  resetDetail()
  detailLoading.value = true
  detailPopup.value?.open?.('bottom')
  try {
    const response = await purchaseApprovalApi.requestDetail(requestId)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载采购审批详情失败')
      closeDetail()
      return
    }
    resetDetail(response.data || {})
    activeRow.value = {
      ...row,
      taskId: detail.task.taskId || null,
      requestId: detail.request.requestId || detail.request.id || requestId,
      businessNo: detail.request.requestNo || row.businessNo,
      title: detail.request.title,
      nodeName: detail.task.nodeName,
      expectedDate: detail.request.expectedDate,
      sourceMode: detail.task.sourceMode || row.sourceMode,
    }
    actionForm.expectedDate = normalizeDateValue(detail.request.expectedDate)
    actionForm.taskId = detail.task.taskId || null
    actionForm.requestId = detail.request.requestId || detail.request.id || requestId
    actionForm.sourceMode = detail.task.sourceMode || row.sourceMode
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) {
    pendingAction.value = ''
    activeRow.value = null
    actionForm.comment = ''
  }
}

async function submitAction() {
  if (!pendingAction.value || submitting.value) return
  if (pendingAction.value === 'reject' && !hasText(actionForm.comment)) {
    toast.showToast('驳回时请填写审批意见')
    return
  }
  submitting.value = true
  try {
    const payload = {
      taskId: actionForm.taskId || undefined,
      requestId: actionForm.requestId || undefined,
      sourceMode: actionForm.sourceMode || undefined,
      expectedDate: actionForm.expectedDate === '-' ? undefined : actionForm.expectedDate,
      comment: trimText(actionForm.comment),
    }
    const response = pendingAction.value === 'approve'
      ? await purchaseApprovalApi.approve(payload)
      : await purchaseApprovalApi.reject(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '处理采购审批失败')
      return
    }
    toast.showSuccessToast('处理成功')
    closeDetail()
    refreshList()
  } finally {
    submitting.value = false
  }
}

async function initPage(options = {}) {
  const ok = await authGuard(ACCESS_PERMISSIONS)
  if (!ok) return
  if (options.requestNo) {
    queryForm.keyword = String(options.requestNo)
    queryForm.searchField = 'requestNo'
  }
  if (options.requestId) {
    routeRequestId.value = String(options.requestId)
  }
  initialized.value = true
  await nextTick()
  refreshList()
  if (routeRequestId.value) {
    await openRequestDetailById(routeRequestId.value)
  }
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && loaded.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.approval-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.approval-main,.popup-title-wrap,.material-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.approval-head,.card-foot,.foot-actions,.filter-actions,.popup-head,.form-actions,.picker-box,.section-row,.material-head,.record-head { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.danger-btn { margin:0; padding:0; border:0; }
.filter-btn { width:168rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:18rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.approval-subtitle,.empty-desc,.popup-subtitle,.material-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.approval-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.approval-card { padding:22rpx; }
.approval-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.approval-title,.popup-title,.empty-title,.material-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; background:#ecfdf5; border:2rpx solid #bbf7d0; color:#16a34a; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-grid { display:grid; grid-template-columns:.8fr 1fr 1.1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:28rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.foot-actions { flex-shrink:0; gap:10rpx; }
.ghost-btn,.primary-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.detail-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.picker-box,.textarea { width:100%; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; box-sizing:border-box; color:#0f172a; font-size:25rpx; }
.picker-box { min-height:76rpx; align-items:center; justify-content:space-between; gap:12rpx; padding:0 20rpx; }
.picker-box.disabled { color:#64748b; }
.picker-box text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.textarea { height:150rpx; padding:18rpx 20rpx; line-height:1.45; }
.placeholder { color:#94a3b8; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-scroll { max-height:70vh; }
.detail-loading,.mini-empty { min-height:160rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.detail-section { margin-top:20rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #eef2f7; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.detail-item text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-item .status-text { display:inline-flex; width:auto; max-width:100%; padding:6rpx 12rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; box-sizing:border-box; }
.detail-item .status-text.success { background:#ecfdf5; color:#16a34a; }
.detail-item .status-text.warning { background:#fffbeb; color:#d97706; }
.detail-item .status-text.danger { background:#fef2f2; color:#dc2626; }
.remark-box { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fffbeb; color:#92400e; font-size:23rpx; line-height:1.45; }
.section-row,.material-head,.record-head { align-items:center; justify-content:space-between; gap:16rpx; }
.section-label { font-size:27rpx; font-weight:900; color:#0f172a; }
.section-count { color:#94a3b8; font-size:22rpx; }
.material-card,.record-card { margin-top:14rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.item-status { flex-shrink:0; padding:7rpx 12rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; }
.item-status text { font-size:21rpx; font-weight:900; }
.status-primary { background:#eff6ff; color:#2563eb; }
.status-success { background:#ecfdf5; color:#16a34a; }
.status-warning { background:#fffbeb; color:#d97706; }
.material-meta { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:12rpx; }
.material-meta text { padding:7rpx 12rpx; border-radius:999rpx; background:#fff; color:#64748b; font-size:21rpx; }
.record-head text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.record-head text:last-child { color:#94a3b8; font-size:21rpx; }
.record-info { display:flex; flex-direction:column; gap:6rpx; margin-top:10rpx; }
.record-info text { color:#334155; font-size:23rpx; line-height:1.4; word-break:break-all; }
.record-desc { display:block; margin-top:8rpx; color:#334155; font-size:23rpx; }
.record-comment { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.page-bottom-space { height:34rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.foot-actions,.filter-actions,.form-actions,.material-meta { gap:0; }
.query-toolbar > * + *,.foot-actions > * + *,.filter-actions > * + *,.form-actions > * + *,.material-meta > * + * { margin-left:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
