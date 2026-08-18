<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="exceptionRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="200"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryExceptions"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">异常中心</text>
              <text class="page-subtitle">同步异常管理异常中心，查看采购、仓库、委外、生产和品质异常闭环状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="stat-grid">
            <view class="stat-item danger">
              <text>{{ openCount }}</text>
              <text>待处理</text>
            </view>
            <view class="stat-item warning">
              <text>{{ processingCount }}</text>
              <text>处理中</text>
            </view>
            <view class="stat-item success">
              <text>{{ closedCount }}</text>
              <text>已关闭</text>
            </view>
            <view class="stat-item primary">
              <text>{{ actionCount }}</text>
              <text>需联动</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索项目/模具/零件/单号/描述"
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

          <view class="quick-filters">
            <button
              v-for="item in quickStatusOptions"
              :key="item.value"
              :class="queryForm.status === item.value ? 'quick-chip active' : 'quick-chip'"
              @click="switchStatus(item.value)"
            >
              {{ item.text }}
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">异常列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !exceptionRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无异常记录</text>
        <text class="empty-desc">请调整关键词、来源或状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="exception-list">
        <view
          v-for="(item, index) in exceptionRows"
          :key="exceptionKey(item, index)"
          class="exception-card"
          @click="openDetail(item)"
        >
          <view class="exception-head">
            <view class="exception-main">
              <view class="title-row">
                <text class="exception-title">{{ exceptionTitle(item) }}</text>
                <text :class="levelClass(item)">{{ levelText(item.level) }}</text>
              </view>
              <text class="exception-subtitle">{{ objectLine(item) }}</text>
            </view>
            <view :class="statusClass(item)">
              <text>{{ statusText(item.status, item.statusLabel) }}</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">来源</text>
              <text class="info-value">{{ sourceText(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">责任</text>
              <text class="info-value">{{ ownerLine(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">关联单据</text>
              <text class="info-value">{{ relatedDocLine(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">影响数量</text>
              <text class="info-value">{{ quantityText(item.affectedQty, item.unit) }}</text>
            </view>
          </view>

          <view v-if="hasText(item.description)" class="desc-box">
            <text>{{ trimText(item.description) }}</text>
          </view>

          <view class="tag-row">
            <text v-if="flagActive(item.needRepair)" class="tag warning">需整修</text>
            <text v-if="flagActive(item.needRemold)" class="tag danger">需改模</text>
            <text v-if="flagActive(item.needPlan)" class="tag primary">需排产</text>
            <text v-if="hasText(item.subStatus)" class="tag muted">{{ item.subStatus }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ formatTime(item.createdAt || item.created_at) }}</text>
            <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">查看详情</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选异常中心</text>
            <text class="popup-subtitle">同步电脑端异常中心筛选条件</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">异常状态</text>
          <uni-data-checkbox
            v-model="queryForm.status"
            mode="button"
            :localdata="statusOptions"
            selected-color="#2f7df6"
          />
        </view>

        <view class="field-block">
          <text class="label">异常来源</text>
          <uni-data-checkbox
            v-model="queryForm.sourceType"
            mode="button"
            :localdata="sourceOptions"
            selected-color="#2f7df6"
          />
        </view>

        <view class="two-col">
          <view class="field-block">
            <text class="label">模具号</text>
            <input v-model="queryForm.moldNo" class="form-input" placeholder="输入模具号" />
          </view>
          <view class="field-block">
            <text class="label">零件号</text>
            <input v-model="queryForm.partNo" class="form-input" placeholder="输入零件号" />
          </view>
        </view>

        <view class="field-block">
          <text class="label">联动标记</text>
          <uni-data-checkbox
            v-model="queryForm.actionFlag"
            mode="button"
            :localdata="actionOptions"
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
          <view v-if="detailLoading" class="detail-loading">加载异常详情中...</view>
          <template v-else>
            <view class="detail-section">
              <view class="detail-grid">
                <view class="detail-item">
                  <text>异常编号</text>
                  <text>{{ exceptionNo(detail) }}</text>
                </view>
                <view class="detail-item">
                  <text>状态</text>
                  <text>{{ statusText(detail.status, detail.statusLabel) }}</text>
                </view>
                <view class="detail-item">
                  <text>来源</text>
                  <text>{{ sourceText(detail) }}</text>
                </view>
                <view class="detail-item">
                  <text>等级</text>
                  <text>{{ levelText(detail.level) }}</text>
                </view>
                <view class="detail-item">
                  <text>项目号</text>
                  <text>{{ displayText(detail.projectNo) }}</text>
                </view>
                <view class="detail-item">
                  <text>模具号</text>
                  <text>{{ displayText(detail.moldNo) }}</text>
                </view>
                <view class="detail-item">
                  <text>零件号</text>
                  <text>{{ displayText(detail.partNo || detail.partId) }}</text>
                </view>
                <view class="detail-item">
                  <text>责任归属</text>
                  <text>{{ ownerLine(detail) }}</text>
                </view>
                <view class="detail-item">
                  <text>关联单据</text>
                  <text>{{ relatedDocLine(detail) }}</text>
                </view>
                <view class="detail-item">
                  <text>影响数量</text>
                  <text>{{ quantityText(detail.affectedQty, detail.unit) }}</text>
                </view>
              </view>
            </view>

            <view class="detail-section">
              <text class="detail-section-title">异常描述</text>
              <view class="content-box">
                <text>{{ displayText(detail.description, '暂无异常描述') }}</text>
              </view>
            </view>

            <view v-if="hasText(detail.resolution) || hasText(detail.agentSuggestion)" class="detail-section">
              <text class="detail-section-title">处理建议</text>
              <view class="content-box">
                <text>{{ displayText(detail.resolution || detail.agentSuggestion, '暂无处理建议') }}</text>
              </view>
            </view>

            <view v-if="detail.partState" class="detail-section">
              <text class="detail-section-title">零件状态</text>
              <view class="detail-grid">
                <view class="detail-item">
                  <text>主状态</text>
                  <text>{{ displayText(detail.partState.currentMainStatus) }}</text>
                </view>
                <view class="detail-item">
                  <text>业务阶段</text>
                  <text>{{ displayText(detail.partState.currentBusinessStage) }}</text>
                </view>
                <view class="detail-item">
                  <text>异常状态</text>
                  <text>{{ displayText(detail.partState.currentExceptionStatus) }}</text>
                </view>
                <view class="detail-item">
                  <text>当前责任</text>
                  <text>{{ displayText(detail.partState.currentOwnerDept) }}</text>
                </view>
              </view>
            </view>

            <view class="detail-section">
              <text class="detail-section-title">处理轨迹</text>
              <view v-if="detailHistory.length" class="timeline-list">
                <view v-for="(item, index) in detailHistory" :key="historyKey(item, index)" class="timeline-item">
                  <view class="timeline-dot"></view>
                  <view class="timeline-main">
                    <view class="timeline-head">
                      <text>{{ displayText(item.eventName || item.statusLabel, '状态记录') }}</text>
                      <text>{{ formatTime(item.eventTime || item.createdAt) }}</text>
                    </view>
                    <text v-if="hasText(item.description)" class="timeline-desc">{{ item.description }}</text>
                  </view>
                </view>
              </view>
              <view v-else class="content-box muted-box">
                <text>暂无处理轨迹</text>
              </view>
            </view>
          </template>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { exceptionApi } from '../api/quality/exception'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard } from '../router/guard'

const ACCESS_PERMISSIONS = ['production:exception:list', 'production:exception:query', 'ai:procurementConversation:qualityUser']
const LIST_LIMIT = 200

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)

const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const filterVisible = ref(false)
const detailLoading = ref(false)
const exceptionRows = ref([])
const total = ref(0)
const activeRow = ref(null)
const detail = ref({})
const routeTarget = ref({ exceptionId: '', autoOpen: false, attempted: false })

const queryForm = reactive({
  keyword: '',
  status: '',
  sourceType: '',
  moldNo: '',
  partNo: '',
  actionFlag: '',
})

const statusOptions = [
  { text: '全部', value: '' },
  { text: '待处理', value: 'open' },
  { text: '处理中', value: 'processing' },
  { text: '已关闭', value: 'closed' },
]

const quickStatusOptions = statusOptions

const sourceOptions = [
  { text: '全部来源', value: '' },
  { text: '采购异常', value: 'purchase' },
  { text: '原材料异常', value: 'material' },
  { text: '五金件异常', value: 'hardware' },
  { text: '仓库签收', value: 'warehouse' },
  { text: '委外异常', value: 'outsourcing' },
  { text: '品质异常', value: 'quality' },
  { text: '生产异常', value: 'production' },
  { text: '设计异常', value: 'design' },
  { text: '装配异常', value: 'assembly' },
  { text: '试模异常', value: 'trial' },
  { text: '报废返修', value: 'scrap_rework' },
  { text: '人工跟进', value: 'manual' },
]

const actionOptions = [
  { text: '全部', value: '' },
  { text: '需整修', value: 'needRepair' },
  { text: '需排产', value: 'needPlan' },
]

const openCount = computed(() => exceptionRows.value.filter((item) => item.status === 'open').length)
const processingCount = computed(() => exceptionRows.value.filter((item) => item.status === 'processing').length)
const closedCount = computed(() => exceptionRows.value.filter((item) => item.status === 'closed').length)
const actionCount = computed(() => exceptionRows.value.filter((item) => flagActive(item.needRepair) || flagActive(item.needPlan) || flagActive(item.needRemold)).length)
const activeStatusLabel = computed(() => statusOptions.find((item) => item.value === queryForm.status)?.text || '全部')
const activeSourceLabel = computed(() => sourceOptions.find((item) => item.value === queryForm.sourceType)?.text || '全部来源')
const activeActionLabel = computed(() => actionOptions.find((item) => item.value === queryForm.actionFlag)?.text || '全部')
const filterButtonText = computed(() => {
  if (queryForm.status) return activeStatusLabel.value
  if (queryForm.sourceType) return activeSourceLabel.value
  if (queryForm.actionFlag) return activeActionLabel.value
  return '筛选'
})
const listTipText = computed(() => `筛选：${activeStatusLabel.value} / ${activeSourceLabel.value}，共 ${total.value} 条`)
const detailTitle = computed(() => exceptionTitle(detail.value || activeRow.value || {}))
const detailSubtitle = computed(() => `${sourceText(detail.value || activeRow.value || {})} · ${statusText((detail.value || activeRow.value || {}).status, (detail.value || activeRow.value || {}).statusLabel)}`)
const detailHistory = computed(() => Array.isArray(detail.value?.history) ? detail.value.history : [])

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

function normalizeRow(row = {}) {
  return {
    id: row.id,
    type: row.type,
    level: row.level,
    workOrderId: row.workOrderId ?? row.work_order_id,
    workId: row.workId ?? row.work_id,
    partId: row.partId ?? row.part_id,
    partNo: row.partNo ?? row.part_no ?? row.partId ?? row.part_id,
    projectNo: row.projectNo ?? row.project_no,
    moldNo: row.moldNo ?? row.mold_no,
    drawingNo: row.drawingNo ?? row.drawing_no,
    drawingVersion: row.drawingVersion ?? row.drawing_version,
    sourceType: row.sourceType ?? row.source_type,
    sourceTypeLabel: row.sourceTypeLabel ?? row.source_type_label,
    sourceModule: row.sourceModule ?? row.source_module,
    relatedDocType: row.relatedDocType ?? row.related_doc_type,
    relatedDocNo: row.relatedDocNo ?? row.related_doc_no,
    relatedDocId: row.relatedDocId ?? row.related_doc_id,
    relatedDocLineId: row.relatedDocLineId ?? row.related_doc_line_id,
    affectedQty: row.affectedQty ?? row.affected_qty,
    unit: row.unit,
    batchNo: row.batchNo ?? row.batch_no,
    objectType: row.objectType ?? row.object_type,
    objectNo: row.objectNo ?? row.object_no,
    ownerDept: row.ownerDept ?? row.owner_dept,
    ownerUser: row.ownerUser ?? row.owner_user,
    subStatus: row.subStatus ?? row.sub_status,
    needRepair: row.needRepair ?? row.need_repair,
    needRemold: row.needRemold ?? row.need_remold,
    needPlan: row.needPlan ?? row.need_plan,
    repairOrderId: row.repairOrderId ?? row.repair_order_id,
    affectedResource: row.affectedResource ?? row.affected_resource,
    description: row.description,
    estHours: row.estHours ?? row.est_hours,
    handleType: row.handleType ?? row.handle_type,
    status: row.status,
    statusLabel: row.statusLabel ?? row.status_label,
    handler: row.handler,
    resolution: row.resolution,
    agentSuggestion: row.agentSuggestion ?? row.agent_suggestion,
    attachments: row.attachments,
    createdAt: row.createdAt ?? row.created_at,
    closedAt: row.closedAt ?? row.closed_at,
    source: row.source,
    createdBy: row.createdBy ?? row.created_by,
    lastmodified: row.lastmodified ?? row.lastModified ?? row.last_modified,
    history: Array.isArray(row.history) ? row.history : [],
    partState: row.partState ?? row.part_state,
  }
}

function buildQuery() {
  const query = { limit: LIST_LIMIT }
  const keyword = trimText(queryForm.keyword)
  const moldNo = trimText(queryForm.moldNo)
  const partNo = trimText(queryForm.partNo)
  if (keyword) query.keyword = keyword
  if (queryForm.status) query.status = queryForm.status
  if (queryForm.sourceType) query.sourceType = queryForm.sourceType
  if (moldNo) query.moldNo = moldNo
  if (partNo) query.partNo = partNo
  if (queryForm.actionFlag === 'needRepair') query.needRepair = 1
  if (queryForm.actionFlag === 'needPlan') query.needPlan = 1
  return query
}

async function queryExceptions(pageNo = 1) {
  if (!initialized.value) {
    completePaging([], true)
    return
  }
  if (pageNo > 1) {
    paging.value?.completeByNoMore?.([], true)
    return
  }
  loading.value = true
  try {
    const response = await exceptionApi.centerList(buildQuery())
    if (response.code !== undefined && response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || response.msg || '加载异常中心失败')
      toast.showErrorToast(response.message || response.msg || '加载异常中心失败')
      return
    }
    const rows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeRow)
    total.value = rows.length
    loaded.value = true
    completePaging(rows, true)
    await applyRouteTarget(rows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载异常中心失败')
    toast.showErrorToast(error?.message || '加载异常中心失败')
  } finally {
    loading.value = false
  }
}

async function applyRouteTarget(rows = []) {
  const target = routeTarget.value
  if (!target.autoOpen || target.attempted) return
  target.attempted = true
  const row = rows.find((item) => target.exceptionId && String(item.id) === String(target.exceptionId))
  if (!row) { toast.showToast('未找到指定质量异常，请检查异常是否已关闭'); return }
  await openDetail(row)
}

function completePaging(list, noMore) {
  exceptionRows.value = list
  if (paging.value?.completeByNoMore) {
    paging.value.completeByNoMore(list, noMore)
    return
  }
  paging.value?.complete?.(list)
}

function completePagingError(message) {
  exceptionRows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryExceptions()
}

function handleSearch() {
  closeFilter()
  refreshList()
}

function switchStatus(value) {
  if (queryForm.status === value) return
  queryForm.status = value
  refreshList()
}

function openFilter() {
  filterVisible.value = true
  filterPopup.value?.open?.('bottom')
}

function closeFilter() {
  filterPopup.value?.close?.()
}

function resetFilter() {
  queryForm.status = ''
  queryForm.sourceType = ''
  queryForm.moldNo = ''
  queryForm.partNo = ''
  queryForm.actionFlag = ''
}

function confirmFilter() {
  closeFilter()
  refreshList()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event?.show)
}

async function openDetail(row) {
  if (!row?.id) return
  activeRow.value = row
  detail.value = normalizeRow(row)
  detailLoading.value = true
  detailPopup.value?.open?.('bottom')
  try {
    const response = await exceptionApi.centerDetail(row.id)
    if (response.code !== undefined && response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || response.msg || '加载异常详情失败')
      return
    }
    detail.value = normalizeRow(response.data || row)
  } catch (error) {
    toast.showErrorToast(error?.message || '加载异常详情失败')
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) {
    activeRow.value = null
    detail.value = {}
  }
}

function exceptionKey(item, index) {
  return item.id ? `exception-${item.id}` : `exception-${index}`
}

function historyKey(item, index) {
  return item.id ? `history-${item.id}` : `history-${index}-${item.eventTime || ''}`
}

function exceptionNo(item = {}) {
  return item.id ? `EX-${item.id}` : '-'
}

function exceptionTitle(item = {}) {
  if (hasText(item.relatedDocNo)) return displayText(item.relatedDocNo)
  if (hasText(item.workId)) return displayText(item.workId)
  if (hasText(item.objectNo)) return displayText(item.objectNo)
  if (item.id) return `EX-${item.id}`
  return '异常详情'
}

function sourceText(item = {}) {
  if (hasText(item.sourceTypeLabel)) return item.sourceTypeLabel
  if (!hasText(item.sourceType)) return '未分类'
  return sourceOptions.find((option) => option.value === item.sourceType)?.text || displayText(item.sourceType, '未分类')
}

function statusText(status, label = '') {
  if (hasText(label)) return label
  return {
    open: '待处理',
    processing: '处理中',
    closed: '已关闭',
    pending_arrival_confirm: '待到货确认',
    partial_arrival_confirmed: '部分到货确认',
    arrival_confirmed: '已到货确认',
    pending_quality: '待质检',
    qualified: '合格',
    unqualified: '不合格',
    abnormal: '异常中',
    completed: '已完成',
    cancelled: '已取消',
  }[status] || displayText(status, '-')
}

function levelText(level) {
  return {
    urgent: '紧急',
    important: '重要',
    normal: '一般',
  }[level] || displayText(level, '一般')
}

function objectLine(item = {}) {
  const values = [item.projectNo, item.moldNo, item.partNo || item.partId, item.objectNo].filter(hasText)
  return values.length ? values.join(' / ') : '未绑定对象'
}

function ownerLine(item = {}) {
  const values = [item.ownerDept, item.ownerUser || item.handler].filter(hasText)
  return values.length ? values.join(' / ') : '-'
}

function relatedDocLine(item = {}) {
  const values = [docTypeText(item.relatedDocType), item.relatedDocNo || item.workId].filter(hasText)
  return values.length ? values.join(' / ') : '-'
}

function docTypeText(value) {
  return {
    work_order: '生产工单',
    purchase_order: '采购订单',
    supplier_delivery: '送货单',
    arrival_confirm: '到货确认',
    outsource_order: '委外单',
    outsource_batch: '委外批次',
    repair_order: '整修单',
    design_change: '设变单',
    trial_order: '试模单',
    exception: '异常单',
  }[value] || value || ''
}

function quantityText(value, unit = '件') {
  if (value === null || value === undefined || value === '') return '-'
  const number = Number(value)
  if (!Number.isFinite(number)) return `${value}${unit || ''}`
  return `${Number(number.toFixed(3))}${unit || ''}`
}

function formatTime(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(0, 16) : '-'
}

function flagActive(value) {
  return value === 1 || value === '1' || value === true
}

function statusClass(item = {}) {
  return {
    'status-pill': true,
    open: item.status === 'open',
    processing: item.status === 'processing',
    closed: item.status === 'closed',
  }
}

function levelClass(item = {}) {
  return {
    'level-tag': true,
    urgent: item.level === 'urgent',
    important: item.level === 'important',
    normal: !item.level || item.level === 'normal',
  }
}

async function initPage(options = {}) {
  const ok = await authGuard(ACCESS_PERMISSIONS)
  if (!ok) return
  queryForm.keyword = trimText(options.keyword)
  queryForm.status = trimText(options.status)
  queryForm.sourceType = trimText(options.sourceType)
  queryForm.moldNo = trimText(options.moldNo)
  queryForm.partNo = trimText(options.partNo)
  routeTarget.value = { exceptionId: trimText(options.exceptionId || options.exception_id), autoOpen: String(options.autoOpen || options.auto_open) === '1', attempted: false }
  initialized.value = true
  await nextTick()
  refreshList()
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
.summary-card,.exception-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.exception-main,.popup-title-wrap,.timeline-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.stat-grid { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:12rpx; margin-top:16rpx; }
.stat-item { min-width:0; height:104rpx; border-radius:18rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#fff; border:2rpx solid #e2e8f0; }
.stat-item text:first-child { font-size:31rpx; line-height:1; font-weight:900; }
.stat-item text:last-child { margin-top:8rpx; font-size:21rpx; line-height:1; font-weight:800; color:#64748b; }
.stat-item.danger text:first-child { color:#ef4444; }
.stat-item.warning text:first-child { color:#f59e0b; }
.stat-item.success text:first-child { color:#16a34a; }
.stat-item.primary text:first-child { color:#2563eb; }
.query-toolbar,.list-head,.exception-head,.card-foot,.filter-actions,.popup-head,.title-row,.quick-filters,.tag-row,.timeline-head { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.quick-chip { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.quick-filters { margin-top:16rpx; gap:12rpx; overflow:hidden; }
.quick-chip { flex:1; min-width:0; height:62rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; color:#64748b; font-size:23rpx; font-weight:800; display:flex; align-items:center; justify-content:center; }
.quick-chip.active { color:#2563eb; border-color:#93c5fd; background:#eff6ff; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:18rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip { display:block; margin-top:6rpx; font-size:22rpx; line-height:1.4; color:#64748b; }
.exception-list { padding:0 24rpx; }
.exception-card { margin-top:18rpx; padding:22rpx; }
.exception-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.title-row { align-items:center; gap:10rpx; min-width:0; }
.exception-title { flex:1; min-width:0; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.exception-subtitle { display:block; margin-top:7rpx; font-size:23rpx; line-height:1.45; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex:none; min-width:112rpx; height:52rpx; padding:0 16rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; }
.status-pill.open { background:#fef2f2; color:#dc2626; }
.status-pill.processing { background:#fff7ed; color:#ea580c; }
.status-pill.closed { background:#ecfdf5; color:#16a34a; }
.level-tag { flex:none; height:42rpx; padding:0 12rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; font-size:20rpx; line-height:42rpx; font-weight:800; }
.level-tag.urgent { background:#fee2e2; color:#dc2626; }
.level-tag.important { background:#fef3c7; color:#d97706; }
.level-tag.normal { background:#f1f5f9; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:14rpx; }
.info-grid { margin-top:18rpx; }
.info-item,.detail-item { min-width:0; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.info-label,.detail-item text:first-child { display:block; font-size:21rpx; line-height:1.3; color:#64748b; }
.info-value,.detail-item text:last-child { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#0f172a; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.desc-box,.content-box { margin-top:18rpx; padding:18rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; color:#334155; font-size:24rpx; line-height:1.55; }
.tag-row { flex-wrap:wrap; gap:10rpx; margin-top:16rpx; }
.tag { height:40rpx; padding:0 14rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; font-size:20rpx; line-height:40rpx; font-weight:800; }
.tag.warning { background:#fff7ed; color:#ea580c; }
.tag.danger { background:#fef2f2; color:#dc2626; }
.tag.primary { background:#eff6ff; color:#2563eb; }
.tag.muted { background:#f8fafc; color:#64748b; }
.card-foot { margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #edf2f7; align-items:center; justify-content:space-between; gap:16rpx; }
.foot-text { flex:1; min-width:0; font-size:22rpx; color:#94a3b8; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn { height:72rpx; border-radius:18rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#f8fafc; color:#334155; border:2rpx solid #dbe5f1; }
.primary-btn { background:#2f6df6; color:#fff; }
.mini-btn { width:142rpx; height:58rpx; font-size:23rpx; }
.state-card { margin:24rpx; padding:48rpx 24rpx; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; font-size:30rpx; font-weight:900; color:#0f172a; }
.empty-desc { margin-top:8rpx; font-size:24rpx; color:#64748b; }
.reload-btn { width:180rpx; margin-top:24rpx; }
.page-bottom-space { height:28rpx; }
.popup-panel { padding:28rpx 28rpx calc(28rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.detail-panel { max-height:86vh; display:flex; flex-direction:column; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:18rpx; }
.popup-title { display:block; font-size:34rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.popup-subtitle { display:block; margin-top:6rpx; font-size:23rpx; line-height:1.4; color:#64748b; }
.popup-close { flex:none; width:64rpx; height:64rpx; border-radius:18rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:24rpx; }
.label { display:block; margin-bottom:12rpx; font-size:24rpx; font-weight:900; color:#334155; }
.two-col { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:16rpx; }
.form-input { height:76rpx; padding:0 20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; background:#fff; box-sizing:border-box; font-size:25rpx; color:#0f172a; }
.filter-actions { margin-top:28rpx; gap:16rpx; }
.action-btn { flex:1; min-width:0; }
.detail-scroll { flex:1; min-height:0; margin-top:22rpx; max-height:72vh; }
.detail-loading { padding:54rpx 0; text-align:center; color:#64748b; font-size:25rpx; }
.detail-section { margin-top:20rpx; }
.detail-section:first-child { margin-top:0; }
.detail-section-title { display:block; margin-bottom:12rpx; font-size:28rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.muted-box { color:#64748b; text-align:center; }
.timeline-list { padding-left:10rpx; }
.timeline-item { position:relative; display:flex; gap:16rpx; padding-bottom:20rpx; }
.timeline-item::before { content:''; position:absolute; left:11rpx; top:22rpx; bottom:0; width:2rpx; background:#dbe5f1; }
.timeline-item:last-child::before { display:none; }
.timeline-dot { flex:none; width:22rpx; height:22rpx; margin-top:8rpx; border-radius:50%; background:#2f7df6; box-shadow:0 0 0 8rpx #eff6ff; z-index:1; }
.timeline-main { min-width:0; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.timeline-head { align-items:center; justify-content:space-between; gap:16rpx; }
.timeline-head text:first-child { flex:1; min-width:0; font-size:24rpx; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.timeline-head text:last-child { flex:none; font-size:21rpx; color:#94a3b8; }
.timeline-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.5; color:#475569; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
