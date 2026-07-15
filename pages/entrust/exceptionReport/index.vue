<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="displayRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :show-loading-more-when-reload="false"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多异常上报"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">异常上报</text>
              <text class="page-subtitle">发现委外加工异常可通过此页面上报，提交后由采购人员跟进处理。</text>
            </view>
            <view class="summary-badge">
              <text>{{ activeCount }}</text>
              <text>项需跟进</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索委外单/模具/零件"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button class="filter-btn" @click="openFilter">
              <uni-icons type="tune" size="18" color="#64748b" />
              <text>筛选</text>
            </button>
            <button v-if="canAdd" class="report-btn" @click="openReport">
              <uni-icons type="plusempty" size="18" color="#ffffff" />
              <text>上报</text>
            </button>
          </view>

          <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
            <view class="status-tabs-inner">
              <view v-for="item in statusTabs" :key="item.value" :class="activeStatus === item.value ? 'status-tab active' : 'status-tab'" @click="selectStatus(item.value)">
                <text>{{ item.label }}</text>
                <text class="tab-count">{{ statusCount(item.value) }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="stats-grid">
            <view class="stat-card">
              <text class="stat-label">未关闭总数</text>
              <text class="stat-value primary">{{ activeCount }}</text>
            </view>
            <view class="stat-card">
              <text class="stat-label">待处理</text>
              <text class="stat-value danger">{{ openCount }}</text>
            </view>
            <view class="stat-card">
              <text class="stat-label">处理中</text>
              <text class="stat-value warning">{{ processingCount }}</text>
            </view>
            <view class="stat-card">
              <text class="stat-label">已关闭</text>
              <text class="stat-value success">{{ closedCount }}</text>
            </view>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">异常上报列表</text>
              <text class="section-tip">共 {{ filteredRows.length }} 条记录，{{ activeFilterText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !displayRows.length" class="empty-card">
        <uni-icons type="info" size="32" color="#94a3b8" />
        <text class="empty-title">暂无异常上报</text>
        <text class="empty-desc">请调整筛选条件或点击上报异常</text>
      </view>

      <view v-else class="report-list">
        <view v-for="item in displayRows" :key="rowKey(item)" class="report-card" @click="openDetail(item)">
          <view class="card-head">
            <view class="card-main">
              <text class="card-title">{{ typeText(item.type) }}</text>
              <text class="card-subtitle">{{ formatSourceDoc(item) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <text class="description">{{ displayText(item.description, '暂无异常描述') }}</text>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ levelText(item.level) }}</text>
              <text class="metric-label">严重程度</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.moldNo) }}</text>
              <text class="metric-label">模具号</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.partNo) }}</text>
              <text class="metric-label">零件号</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">影响数量</text>
              <text class="info-value">{{ qtyText(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">责任方</text>
              <text class="info-value">{{ responsibleText(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">上报时间</text>
              <text class="info-value">{{ dateText(item.createdAt, true) }}</text>
            </view>
          </view>
        </view>
      </view>
    </z-paging>

    <button v-if="canAdd" class="fab-btn" @click="openReport">
      <uni-icons type="plusempty" size="20" color="#ffffff" />
      <text>上报异常</text>
    </button>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选异常上报</text>
            <text class="popup-subtitle">参考电脑端按状态、严重程度、异常类型、模具号和零件号筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="field-block">
          <text class="label">严重程度</text>
          <uni-data-checkbox v-model="filter.level" mode="button" :localdata="levelOptionsWithAll" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">异常类型</text>
          <uni-data-checkbox v-model="filter.type" mode="button" :localdata="typeOptionsWithAll" selected-color="#2f7df6" />
        </view>
        <view class="field-grid">
          <view class="field-block half">
            <text class="label">模具号</text>
            <uni-easyinput v-model="filter.moldNo" placeholder="请输入模具号" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block half">
            <text class="label">零件号</text>
            <uni-easyinput v-model="filter.partNo" placeholder="请输入零件号" :input-border="false" :styles="inputStyles" />
          </view>
        </view>
        <view class="popup-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="reportPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">上报异常</text>
            <text class="popup-subtitle">来源固定为委外，提交后进入异常中心</text>
          </view>
          <button class="popup-close" @click="closeReport"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label required">异常类型</text>
            <uni-data-checkbox v-model="form.type" mode="button" :localdata="typeOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block">
            <text class="label required">严重程度</text>
            <uni-data-checkbox v-model="form.level" mode="button" :localdata="levelOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-grid">
            <view class="field-block half">
              <text class="label">委外单号</text>
              <uni-easyinput v-model="form.relatedDocNo" placeholder="请输入委外单/批次号" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block half">
              <text class="label">项目号</text>
              <uni-easyinput v-model="form.projectNo" placeholder="请输入项目号" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-grid">
            <view class="field-block half">
              <text class="label">模具号</text>
              <uni-easyinput v-model="form.moldNo" placeholder="请输入模具号" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block half">
              <text class="label">零件号</text>
              <uni-easyinput v-model="form.partNo" placeholder="请输入零件号" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-grid">
            <view class="field-block half">
              <text class="label">影响数量</text>
              <uni-easyinput v-model="form.affectedQty" type="number" placeholder="请输入数量" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block half">
              <text class="label">责任方</text>
              <uni-easyinput v-model="form.ownerUser" placeholder="加工方/责任人" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-block">
            <text class="label">影响对象</text>
            <uni-easyinput v-model="form.affectedResource" placeholder="加工方、工序、设备或异常对象" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label required">异常描述</text>
            <uni-easyinput v-model="form.description" type="textarea" placeholder="请说明异常原因、影响范围、期望处理方式" :input-border="false" :styles="textareaStyles" />
          </view>
        </scroll-view>
        <view class="popup-actions">
          <button class="ghost-btn action-btn" @click="closeReport">取消</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitReport">{{ saving ? '提交中...' : '提交' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">异常详情</text>
            <text class="popup-subtitle">{{ typeText(current.type) }} / {{ statusText(current.status) }} / {{ levelText(current.level) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-section-title">基础信息</view>
          <view class="detail-grid">
            <view class="detail-item"><text>编号</text><text>{{ displayText(current.displayNo || current.id) }}</text></view>
            <view class="detail-item"><text>异常来源</text><text>{{ sourceTypeText(current.sourceType) }}</text></view>
            <view class="detail-item"><text>来源模块</text><text>{{ displayText(current.sourceModule) }}</text></view>
            <view class="detail-item"><text>异常类型</text><text>{{ typeText(current.type) }}</text></view>
            <view class="detail-item"><text>严重程度</text><text>{{ levelText(current.level) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(current.status) }}</text></view>
            <view class="detail-item wide"><text>源单</text><text>{{ formatSourceDoc(current) }}</text></view>
            <view class="detail-item wide"><text>异常对象</text><text>{{ exceptionObjectText(current) }}</text></view>
            <view class="detail-item"><text>项目号</text><text>{{ displayText(current.projectNo) }}</text></view>
            <view class="detail-item"><text>模具号</text><text>{{ displayText(current.moldNo) }}</text></view>
            <view class="detail-item"><text>零件</text><text>{{ displayText(current.partNo || current.partId) }}</text></view>
            <view class="detail-item"><text>影响数量</text><text>{{ qtyText(current) }}</text></view>
            <view class="detail-item wide"><text>责任方</text><text>{{ responsibleText(current) }}</text></view>
            <view class="detail-item"><text>责任人</text><text>{{ displayText(current.ownerUser) }}</text></view>
            <view class="detail-item"><text>当前环节</text><text>{{ displayText(current.subStatus) }}</text></view>
            <view class="detail-item"><text>上报时间</text><text>{{ dateText(current.createdAt, true) }}</text></view>
          </view>
          <view class="detail-section-title second">处理与对账</view>
          <view class="detail-grid">
            <view class="detail-item"><text>源单明细</text><text>{{ displayText(current.relatedDocLineId) }}</text></view>
            <view v-if="current.workId" class="detail-item"><text>关联工单</text><text>{{ displayText(current.workId) }}</text></view>
            <view class="detail-item"><text>是否整修</text><text>{{ boolLabel(current.needRepair) }}</text></view>
            <view class="detail-item"><text>是否修模改模</text><text>{{ boolLabel(current.needRemold) }}</text></view>
            <view class="detail-item"><text>是否排产</text><text>{{ boolLabel(current.needPlan) }}</text></view>
            <view class="detail-item"><text>影响资源/工序</text><text>{{ displayText(current.affectedResource) }}</text></view>
            <view class="detail-item"><text>异常附件</text><text>{{ attachmentText(current.attachments) }}</text></view>
            <view class="detail-item"><text>处理方式</text><text>{{ handleTypeText(current.handleType) }}</text></view>
            <view class="detail-item"><text>预估工时</text><text>{{ hoursText(current.estHours) }}</text></view>
            <view class="detail-item"><text>处理人</text><text>{{ displayText(current.handler) }}</text></view>
            <view class="detail-item"><text>对账影响</text><text>{{ settlementImpactTypeText(current.settlementImpactType) }}</text></view>
            <view class="detail-item"><text>对账状态</text><text>{{ settlementImpactStatusText(current.settlementImpactStatus) }}</text></view>
            <view class="detail-item"><text>影响金额</text><text>{{ moneyText(current.settlementAmount) }}</text></view>
            <view class="detail-item"><text>金额口径</text><text>{{ settlementTaxIncludedText(current.settlementTaxIncluded, current.settlementTaxRate) }}</text></view>
            <view class="detail-item"><text>关闭时间</text><text>{{ dateText(current.closedAt, true) }}</text></view>
          </view>
          <view class="detail-section">
            <text class="section-label">异常描述</text>
            <text class="detail-text">{{ displayText(current.description, '暂无异常描述') }}</text>
          </view>
          <view class="detail-section">
            <text class="section-label">处理说明</text>
            <text class="detail-text">{{ displayText(current.resolution, '暂无处理说明') }}</text>
          </view>
          <view class="detail-section">
            <text class="section-label">对账备注</text>
            <text class="detail-text">{{ displayText(current.settlementRemark, '暂无对账备注') }}</text>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { entrustExceptionApi } from '../../../api/entrust/exception'
import { authGuard, hasAnyPermission } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const ACCESS_PERMISSIONS = ['production:exception:list', 'production:exception:add', 'entrust:exception:list', 'entrust:exception:our']
const ADD_PERMISSIONS = ['production:exception:add', 'entrust:exception:list', 'entrust:exception:our']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const reportPopup = ref(null)
const detailPopup = ref(null)
const allRows = ref([])
const displayRows = ref([])
const initialized = ref(false)
const firstShowHandled = ref(false)
const loaded = ref(false)
const saving = ref(false)
const keyword = ref('')
const activeStatus = ref('all')
const current = reactive({})

const statusTabs = [
  { label: '全部', value: 'all' },
  { label: '待处理', value: 'open' },
  { label: '处理中', value: 'processing' },
  { label: '已关闭', value: 'closed' },
]
const typeOptions = [
  { text: '委外延期', value: 'outsourcing_delay' },
  { text: '委外质量异常', value: 'outsourcing_quality_issue' },
  { text: '委外单据异常', value: 'outsourcing_issue' },
  { text: '其他异常', value: 'other_issue' },
]
const levelOptions = [
  { text: '紧急', value: 'urgent' },
  { text: '重要', value: 'important' },
  { text: '一般', value: 'normal' },
]
const filter = reactive({ type: '', level: '', moldNo: '', partNo: '' })
const form = reactive(createEmptyForm())

const typeOptionsWithAll = computed(() => [{ text: '全部', value: '' }, ...typeOptions])
const levelOptionsWithAll = computed(() => [{ text: '全部', value: '' }, ...levelOptions])
const inputStyles = { backgroundColor: '#f8fafc', borderRadius: '18rpx', color: '#0f172a' }
const textareaStyles = { backgroundColor: '#f8fafc', borderRadius: '18rpx', color: '#0f172a', minHeight: '170rpx' }
const canAdd = computed(() => hasAnyPermission(ADD_PERMISSIONS))

const filteredRows = computed(() => {
  const text = trimText(keyword.value).toLowerCase()
  const moldNo = trimText(filter.moldNo).toLowerCase()
  const partNo = trimText(filter.partNo).toLowerCase()
  return allRows.value.filter((item) => {
    if (activeStatus.value !== 'all' && item.status !== activeStatus.value) return false
    if (filter.type && item.type !== filter.type) return false
    if (filter.level && item.level !== filter.level) return false
    if (moldNo && !String(item.moldNo || '').toLowerCase().includes(moldNo)) return false
    if (partNo && !String(item.partNo || '').toLowerCase().includes(partNo)) return false
    if (!text) return true
    const haystack = [item.relatedDocNo, item.projectNo, item.moldNo, item.partNo, item.description, item.ownerUser, item.counterpartyName]
      .join('|')
      .toLowerCase()
    return haystack.includes(text)
  })
})
const openCount = computed(() => allRows.value.filter((item) => item.status === 'open').length)
const processingCount = computed(() => allRows.value.filter((item) => item.status === 'processing').length)
const closedCount = computed(() => allRows.value.filter((item) => item.status === 'closed').length)
const activeCount = computed(() => openCount.value + processingCount.value)
const activeFilterText = computed(() => {
  const labels = []
  if (activeStatus.value !== 'all') labels.push(statusText(activeStatus.value))
  if (filter.level) labels.push(levelText(filter.level))
  if (filter.type) labels.push(typeText(filter.type))
  if (filter.moldNo) labels.push(`模具 ${filter.moldNo}`)
  if (filter.partNo) labels.push(`零件 ${filter.partNo}`)
  return labels.length ? labels.join(' / ') : '全部'
})

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function displayText(value, fallback = '-') {
  return trimText(value) || fallback
}

function createEmptyForm() {
  return {
    type: 'outsourcing_issue',
    level: 'normal',
    relatedDocType: 'outsourcing_order',
    relatedDocNo: '',
    projectNo: '',
    moldNo: '',
    partNo: '',
    affectedQty: '',
    unit: '件',
    ownerDept: '委外',
    ownerUser: '',
    affectedResource: '',
    description: '',
  }
}

function normalizeRow(row = {}) {
  return {
    id: row.id,
    displayNo: row.displayNo ?? row.display_no ?? row.id,
    type: row.type || 'outsourcing_issue',
    level: row.level || 'normal',
    sourceType: row.sourceType ?? row.source_type ?? 'outsourcing',
    sourceModule: row.sourceModule ?? row.source_module ?? '',
    relatedDocType: row.relatedDocType ?? row.related_doc_type ?? '',
    relatedDocNo: row.relatedDocNo ?? row.related_doc_no ?? '',
    projectNo: row.projectNo ?? row.project_no ?? '',
    moldNo: row.moldNo ?? row.mold_no ?? '',
    partId: row.partNo ?? row.part_no ?? row.partId ?? row.part_id ?? '',
    partNo: row.partNo ?? row.part_no ?? row.partId ?? row.part_id ?? '',
    affectedQty: row.affectedQty ?? row.affected_qty,
    unit: row.unit || '件',
    ownerDept: row.ownerDept ?? row.owner_dept ?? '',
    ownerUser: row.ownerUser ?? row.owner_user ?? '',
    counterpartyType: row.counterpartyType ?? row.counterparty_type ?? '',
    counterpartyName: row.counterpartyName ?? row.counterparty_name ?? '',
    description: row.description || '',
    subStatus: row.subStatus ?? row.sub_status ?? '',
    relatedDocLineId: row.relatedDocLineId ?? row.related_doc_line_id ?? '',
    workId: row.workId ?? row.work_id ?? '',
    needRepair: row.needRepair ?? row.need_repair,
    needRemold: row.needRemold ?? row.need_remold,
    needPlan: row.needPlan ?? row.need_plan,
    affectedResource: row.affectedResource ?? row.affected_resource ?? '',
    attachments: row.attachments,
    handleType: row.handleType ?? row.handle_type ?? '',
    estHours: row.estHours ?? row.est_hours,
    settlementImpactType: row.settlementImpactType ?? row.settlement_impact_type ?? '',
    settlementImpactStatus: row.settlementImpactStatus ?? row.settlement_impact_status ?? '',
    settlementAmount: row.settlementAmount ?? row.settlement_amount,
    settlementTaxIncluded: row.settlementTaxIncluded ?? row.settlement_tax_included,
    settlementTaxRate: row.settlementTaxRate ?? row.settlement_tax_rate,
    settlementRemark: row.settlementRemark ?? row.settlement_remark ?? '',
    machineFaultDetail: row.machineFaultDetail ?? row.machine_fault_detail,
    status: row.status || 'open',
    handler: row.handler || '',
    resolution: row.resolution || '',
    createdAt: row.createdAt ?? row.created_at,
    closedAt: row.closedAt ?? row.closed_at,
  }
}

function rowKey(item = {}) {
  return String(item.id || item.relatedDocNo || item.createdAt || '')
}

function typeText(value) {
  return typeOptions.find((item) => item.value === value)?.text || displayText(value)
}

function levelText(value) {
  return levelOptions.find((item) => item.value === value)?.text || displayText(value)
}

function statusText(value) {
  return { open: '待处理', processing: '处理中', closed: '已关闭' }[value] || displayText(value)
}

function statusClass(status) {
  if (status === 'closed') return 'status-pill success'
  if (status === 'processing') return 'status-pill warning'
  return 'status-pill danger'
}

function statusCount(status) {
  if (status === 'all') return allRows.value.length
  return allRows.value.filter((item) => item.status === status).length
}

function dateText(value, withTime = false) {
  const text = trimText(value).replace('T', ' ')
  if (!text) return '-'
  return withTime ? text.slice(0, 16) : text.slice(0, 10)
}

function formatSourceDoc(row = {}) {
  const doc = trimText(row.relatedDocNo)
  const parts = [doc ? `委外单：${doc}` : '', row.projectNo, row.moldNo, row.partNo].map(trimText).filter(Boolean)
  return parts.join(' / ') || '-'
}

function responsibleText(row = {}) {
  return [row.counterpartyName, row.ownerDept, row.ownerUser].map(trimText).filter(Boolean).join(' / ') || '-'
}

function qtyText(row = {}) {
  const value = row.affectedQty
  if (value === null || value === undefined || value === '') return '-'
  return `${value}${row.unit || ''}`
}

function sourceTypeText(value) {
  return {
    outsourcing: '委外',
    production: '生产',
    quality: '质量',
    purchase: '采购',
    material: '原材',
    hardware: '五金',
    warehouse: '仓储',
    design: '设计',
    manual: '人工',
  }[value] || displayText(value)
}

function handleTypeText(value) {
  return {
    manual_followup: '人工跟进',
    reschedule: '生产工单重排',
    repair: '整修',
    scrap: '报废',
    return_rework: '退回返工',
    supplier_reissue: '供应商补发',
    no_action: '无需处理',
  }[value] || displayText(value)
}

function boolLabel(value) {
  if (value === true || value === 1 || value === '1' || value === 'true' || value === 'yes') return '是'
  if (value === false || value === 0 || value === '0' || value === 'false' || value === 'no') return '否'
  return '-'
}

function exceptionObjectText(row = {}) {
  return [row.moldNo, row.partNo || row.partId].map(trimText).filter(Boolean).join(' / ') || '-'
}

function attachmentText(value) {
  const list = parseAttachmentList(value)
  return list.length ? `${list.length} 个附件` : '-'
}

function parseAttachmentList(value) {
  if (!value) return []
  if (Array.isArray(value)) return value.filter(Boolean)
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      if (Array.isArray(parsed)) return parsed.filter(Boolean)
    } catch (error) {
      return value.split(',').map(trimText).filter(Boolean)
    }
    return value.split(',').map(trimText).filter(Boolean)
  }
  return []
}

function hoursText(value) {
  if (value === undefined || value === null || value === '') return '-'
  const parsed = Number(value)
  return Number.isFinite(parsed) ? `${parsed} h` : displayText(value)
}

function moneyText(value) {
  if (value === undefined || value === null || value === '') return '-'
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed.toFixed(2) : displayText(value)
}

function settlementImpactTypeText(value) {
  return {
    none: '无影响',
    deduction: '扣款',
    compensation: '补偿',
    adjust: '调整',
    pending: '待确认',
  }[value] || displayText(value)
}

function settlementImpactStatusText(value) {
  return {
    pending: '待确认',
    confirmed_to_reconcile: '已确认进对账',
    reconciled: '已对账',
    ignored: '不进对账',
  }[value] || displayText(value)
}

function settlementTaxIncludedText(included, rate) {
  const base = boolLabel(included)
  const rateText = rate === undefined || rate === null || rate === '' ? '' : ` / 税率 ${rate}%`
  if (base === '-' && !rateText) return '-'
  return `${base === '是' ? '含税' : base === '否' ? '未税' : base}${rateText}`
}

function numberOrUndefined(value) {
  if (value === '' || value === null || value === undefined) return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function completePaging(list = []) {
  displayRows.value = list
  if (paging.value?.completeByNoMore) {
    paging.value.completeByNoMore(list, true)
    return
  }
  paging.value?.complete?.(list)
}

async function queryRows() {
  if (!initialized.value) {
    completePaging([])
    return
  }
  try {
    const res = await entrustExceptionApi.list({ limit: 200, activeOnly: 0 })
    allRows.value = (res.rows || res.data || []).map(normalizeRow)
    loaded.value = true
    completePaging(filteredRows.value)
  } catch (error) {
    loaded.value = true
    toast.showErrorToast(error?.message || '加载异常上报失败')
    paging.value?.completeByError?.('加载失败')
  }
}

function reload() {
  paging.value?.reload?.()
}

function refreshLocal() {
  completePaging(filteredRows.value)
}

function handleSearch() {
  refreshLocal()
}

function selectStatus(status) {
  if (activeStatus.value === status) return
  activeStatus.value = status
  refreshLocal()
}

function openFilter() {
  filterPopup.value?.open()
}

function closeFilter() {
  filterPopup.value?.close()
}

function resetFilter() {
  filter.type = ''
  filter.level = ''
  filter.moldNo = ''
  filter.partNo = ''
  closeFilter()
  refreshLocal()
}

function confirmFilter() {
  closeFilter()
  refreshLocal()
}

function openReport() {
  Object.assign(form, createEmptyForm())
  reportPopup.value?.open()
}

function closeReport() {
  reportPopup.value?.close()
}

function validateForm() {
  if (!form.type) return '请选择异常类型'
  if (!form.level) return '请选择严重程度'
  if (!trimText(form.description)) return '请输入异常描述'
  return ''
}

async function submitReport() {
  const error = validateForm()
  if (error) {
    toast.showToast(error)
    return
  }
  saving.value = true
  try {
    await entrustExceptionApi.report({
      sourceType: 'outsourcing',
      sourceModule: '委外订单',
      type: form.type,
      level: form.level,
      handleType: 'manual_followup',
      relatedDocType: form.relatedDocType,
      relatedDocNo: trimText(form.relatedDocNo) || undefined,
      projectNo: trimText(form.projectNo) || undefined,
      moldNo: trimText(form.moldNo) || undefined,
      partNo: trimText(form.partNo) || undefined,
      partId: trimText(form.partNo) || undefined,
      affectedQty: numberOrUndefined(form.affectedQty),
      unit: form.unit || '件',
      ownerDept: form.ownerDept || '委外',
      ownerUser: trimText(form.ownerUser) || undefined,
      affectedResource: trimText(form.affectedResource) || undefined,
      description: trimText(form.description),
    })
    toast.showSuccessToast('异常上报成功')
    closeReport()
    reload()
  } catch (error) {
    toast.showErrorToast(error?.message || '异常上报失败')
  } finally {
    saving.value = false
  }
}

async function openDetail(row) {
  Object.keys(current).forEach((key) => delete current[key])
  Object.assign(current, row)
  detailPopup.value?.open()
  if (!row?.id) return
  try {
    const res = await entrustExceptionApi.detail(row.id)
    const payload = res?.data || res || {}
    Object.assign(current, normalizeRow(payload))
  } catch (error) {
    toast.showErrorToast(error?.message || '加载异常详情失败')
  }
}

function closeDetail() {
  detailPopup.value?.close()
}

onLoad(async () => {
  const passed = await authGuard(ACCESS_PERMISSIONS)
  if (!passed) return
  initialized.value = true
  nextTick(reload)
})

onShow(() => {
  if (!initialized.value) return
  if (!firstShowHandled.value) {
    firstShowHandled.value = true
    return
  }
  reload()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card, .stat-card, .report-card, .empty-card { background:#fff; border:2rpx solid #e6ebf2; border-radius:16rpx; box-shadow:0 10rpx 26rpx rgba(15,23,42,.06); }
.summary-card { display:flex; align-items:center; justify-content:space-between; gap:20rpx; padding:24rpx; }
.summary-main, .card-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.25; font-weight:800; color:#162033; }
.page-subtitle, .section-tip, .card-subtitle, .empty-desc, .popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { flex-shrink:0; min-width:132rpx; height:64rpx; padding:0 18rpx; border-radius:12rpx; background:#fee2e2; display:flex; align-items:center; justify-content:center; }
.summary-badge text:first-child { font-size:28rpx; font-weight:900; color:#dc2626; }
.summary-badge text:last-child { margin-left:8rpx; font-size:22rpx; color:#dc2626; font-weight:800; }
.query-toolbar { display:flex; align-items:center; gap:12rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; }
.filter-btn, .report-btn { flex-shrink:0; height:76rpx; min-height:0; margin:0; padding:0 18rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; }
.filter-btn { background:#fff; border:2rpx solid #dbe5f1; }
.filter-btn text, .report-btn text { margin-left:6rpx; font-size:24rpx; font-weight:900; }
.filter-btn text { color:#334155; }
.report-btn { border:none; background:#2563eb; color:#fff; }
.report-btn text { color:#fff; }
.status-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.status-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.status-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.status-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.status-tab text:first-child { font-size:25rpx; font-weight:900; line-height:1; color:inherit; }
.tab-count { min-width:32rpx; height:32rpx; margin-left:10rpx; padding:0 8rpx; border-radius:16rpx; background:#f1f5f9; color:#64748b; font-size:20rpx; font-weight:900; line-height:32rpx; text-align:center; box-sizing:border-box; }
.status-tab.active .tab-count { background:rgba(255,255,255,.22); color:#fff; }
.stats-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12rpx; margin-top:16rpx; }
.stat-card { min-width:0; padding:18rpx 8rpx; text-align:center; }
.stat-label { display:block; font-size:21rpx; color:#64748b; }
.stat-value { display:block; margin-top:8rpx; font-size:31rpx; font-weight:900; color:#162033; }
.stat-value.primary { color:#2563eb; }
.stat-value.danger { color:#dc2626; }
.stat-value.warning { color:#d97706; }
.stat-value.success { color:#059669; }
.list-head { margin-top:22rpx; }
.section-title { display:block; font-size:31rpx; line-height:1.2; font-weight:800; color:#0f172a; }
.report-list { padding:10rpx 24rpx 140rpx; }
.report-card { padding:22rpx; margin-top:16rpx; }
.card-head, .popup-head, .popup-actions { display:flex; align-items:center; }
.card-head, .popup-head { justify-content:space-between; gap:16rpx; }
.card-title, .popup-title { display:block; font-size:28rpx; line-height:1.35; font-weight:900; color:#162033; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex-shrink:0; padding:8rpx 14rpx; border-radius:999rpx; font-size:22rpx; font-weight:900; }
.status-pill.danger { background:#fff1f0; color:#dc2626; }
.status-pill.warning { background:#fff7ed; color:#d97706; }
.status-pill.success { background:#ecfdf5; color:#16a34a; }
.description { display:block; margin-top:16rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; font-size:24rpx; line-height:1.45; color:#334155; }
.metric-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12rpx; margin-top:16rpx; }
.metric-item, .info-item, .detail-item { min-width:0; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.metric-item.primary { background:#eef4ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; font-weight:900; color:#162033; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-label, .info-label, .detail-item text:first-child { display:block; margin-top:7rpx; font-size:21rpx; color:#64748b; }
.info-grid, .detail-grid, .field-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; margin-top:14rpx; }
.info-value, .detail-item text:last-child { display:block; margin-top:7rpx; font-size:24rpx; color:#334155; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-item.wide { grid-column:span 2; }
.detail-item.wide text:last-child { overflow:visible; text-overflow:clip; white-space:normal; word-break:break-all; }
.empty-card { min-height:300rpx; margin:16rpx 24rpx 0; padding:22rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.empty-title { margin-top:14rpx; font-size:28rpx; font-weight:800; color:#334155; }
.fab-btn { position:fixed; right:28rpx; bottom:calc(34rpx + env(safe-area-inset-bottom)); z-index:20; height:76rpx; min-height:0; margin:0; padding:0 28rpx; border:none; border-radius:999rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; box-shadow:0 16rpx 32rpx rgba(37,99,235,.28); }
.fab-btn text { margin-left:8rpx; font-size:26rpx; font-weight:900; color:#fff; }
.popup-panel { padding:28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); max-height:90vh; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.form-panel { max-height:92vh; }
.popup-close { flex-shrink:0; width:60rpx; height:60rpx; min-height:0; padding:0; margin:0; border:none; border-radius:999rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.field-block.half { margin-top:0; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; color:#334155; font-weight:800; }
.required::before { content:'* '; color:#dc2626; }
.form-scroll { max-height:66vh; margin-top:10rpx; }
.popup-actions { gap:12rpx; margin-top:24rpx; }
.ghost-btn, .primary-btn, .action-btn { height:64rpx; min-height:0; margin:0; border:none; border-radius:12rpx; font-size:24rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.ghost-btn { background:#fff; color:#334155; border:2rpx solid #dbe3ee; }
.primary-btn { background:#2563eb; color:#fff; }
.action-btn { flex:1; }
.detail-scroll { max-height:72vh; margin-top:22rpx; }
.detail-section-title { margin-top:4rpx; padding-left:12rpx; border-left:6rpx solid #2563eb; font-size:28rpx; font-weight:900; color:#162033; }
.detail-section-title.second { margin-top:26rpx; }
.detail-section { margin-top:22rpx; }
.section-label { display:block; font-size:28rpx; font-weight:900; color:#162033; }
.detail-text { display:block; margin-top:12rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; font-size:24rpx; line-height:1.5; color:#334155; }
button::after { border:none; }
</style>
