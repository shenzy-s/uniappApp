<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="pagingRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多设变申请了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">设变申请</text>
              <text class="page-subtitle">同步电脑端异常管理设变申请，跟踪设变原因、影响分析、评审确认和执行状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ summaryTotal }}</text>
              <text>单</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索设变单号/名称"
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

          <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
            <view class="status-tabs-inner">
              <view
                v-for="item in quickStatusOptions"
                :key="item.value"
                :class="queryForm.status === item.value ? 'status-tab active' : 'status-tab'"
                @click="selectStatus(item.value)"
              >
                <text class="status-tab-text">{{ item.text }}</text>
                <text class="status-tab-count">{{ statusTabCount(item.value) }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">设变申请列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="canRemove && selectableRows.length" class="select-all-btn" @click="toggleSelectAll">
              <uni-icons v-if="allSelected" type="checkmarkempty" size="15" color="#2563eb" />
              <text>{{ allSelected ? '取消全选' : '全选' }}</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="compose" size="32" color="#94a3b8" />
        <text class="empty-title">暂无设变申请</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="change-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="change-card" @click="openDetail(item)">
          <view class="change-head">
            <button v-if="canRemove && canModifyDraft(item)" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="change-icon">
              <text>变</text>
            </view>
            <view class="change-main">
              <text class="change-title">{{ displayText(item.changeName, '未命名设变') }}</text>
              <text class="change-subtitle">{{ displayText(item.changeNo, '保存后生成单号') }} · {{ changeTypeText(item.changeType) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ urgencyText(item.urgency) }}</text>
              <text class="metric-label">紧急程度</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ moneyText(item.estimatedCost) }}</text>
              <text class="metric-label">预估费用</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ daysText(item.estimatedDays) }}</text>
              <text class="metric-label">预估工期</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">设变来源</text>
              <text class="info-value">{{ displayText(item.changeSource) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">费用承担</text>
              <text class="info-value">{{ feeTypeText(item.feeType) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">申请人</text>
              <text class="info-value">{{ displayText(item.applicantName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">申请日期</text>
              <text class="info-value">{{ dateText(item.applyDate) }}</text>
            </view>
          </view>

          <view v-if="item.reason || item.changeContent" class="desc-box">
            <text>{{ item.reason || item.changeContent }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.contractNo, '未关联合同') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canSubmit(item)" class="primary-soft-btn mini-btn" @click.stop="confirmSubmit(item)">提交</button>
              <button v-if="canReview(item)" class="warning-soft-btn mini-btn" @click.stop="openAction('review', item)">评审</button>
              <button v-if="canConfirm(item)" class="primary-soft-btn mini-btn" @click.stop="openAction('confirm', item)">确认</button>
              <button v-if="canEdit && canModifyDraft(item)" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canRemove && canModifyDraft(item)" class="danger-soft-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd && !selectedIds.length" class="add-fab" @click="openForm()">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <view v-if="selectedIds.length" class="batch-bar">
      <text>已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选设变申请</text>
            <text class="popup-subtitle">按设变单号、名称、类型和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block"><text class="label">设变单号</text><uni-easyinput v-model="queryForm.changeNo" placeholder="请输入设变单号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">设变名称</text><uni-easyinput v-model="queryForm.changeName" placeholder="请输入设变名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">设变类型</text><uni-data-checkbox v-model="queryForm.changeType" mode="button" :localdata="changeTypeOptions" selected-color="#2f7df6" /></view>
        <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" /></view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.changeName, '设变详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.changeNo) }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>设变单号</text><text>{{ displayText(detail.changeNo) }}</text></view>
            <view class="detail-item"><text>设变类型</text><text>{{ changeTypeText(detail.changeType) }}</text></view>
            <view class="detail-item"><text>设变来源</text><text>{{ displayText(detail.changeSource) }}</text></view>
            <view class="detail-item"><text>紧急程度</text><text>{{ urgencyText(detail.urgency) }}</text></view>
            <view class="detail-item"><text>预估费用</text><text>{{ moneyText(detail.estimatedCost) }}</text></view>
            <view class="detail-item"><text>预估工期</text><text>{{ daysText(detail.estimatedDays) }}</text></view>
            <view class="detail-item"><text>费用承担</text><text>{{ feeTypeText(detail.feeType) }}</text></view>
            <view class="detail-item"><text>申请日期</text><text>{{ dateText(detail.applyDate) }}</text></view>
            <view class="detail-item wide"><text>设变原因</text><text>{{ displayText(detail.reason, '暂无原因') }}</text></view>
            <view class="detail-item wide"><text>设变内容</text><text>{{ displayText(detail.changeContent, '暂无内容') }}</text></view>
            <view class="detail-item wide"><text>影响分析</text><text>{{ displayText(detail.impactAnalysis, '暂无分析') }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark, '暂无备注') }}</text></view>
          </view>

          <view class="detail-section">
            <view class="detail-section-head">
              <text>设变明细</text>
              <text>{{ itemRows.length }} 条</text>
            </view>
            <view v-if="!itemRows.length" class="empty-flow">暂无设变明细</view>
            <view v-for="(item, index) in itemRows" :key="item.id || index" class="item-card">
              <view class="item-head">
                <text>{{ displayText(item.itemNo, `明细${index + 1}`) }}</text>
                <text>{{ itemStatusText(item.status) }}</text>
              </view>
              <text class="item-desc">{{ displayText(item.partNo || item.partName || item.itemType, '未维护对象') }}</text>
              <text class="item-desc">{{ displayText(item.beforeContent, '变更前暂无') }} -> {{ displayText(item.afterContent, '变更后暂无') }}</text>
              <view v-if="canExecuteItem(item, 1) || canExecuteItem(item, 2)" class="item-actions">
                <button v-if="canExecuteItem(item, 1)" class="primary-soft-btn mini-btn" @click="confirmExecuteItem(item, 1)">开始</button>
                <button v-if="canExecuteItem(item, 2)" class="primary-soft-btn mini-btn" @click="confirmExecuteItem(item, 2)">完成</button>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit && canModifyDraft(detail)" class="primary-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!saving">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ form.id ? '编辑设变申请' : '新增设变申请' }}</text>
            <text class="popup-subtitle">设变名称、类型、原因、内容和申请日期为必填</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block"><text class="label">设变单号</text><uni-easyinput v-model="form.changeNo" disabled placeholder="保存后自动生成" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">设变名称</text><uni-easyinput v-model="form.changeName" placeholder="请输入设变名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">关联合同</text><uni-data-select v-model="form.contractId" :localdata="contractOptions" placeholder="请选择关联合同" @change="handleContractChange" /></view>
          <view class="field-block"><text class="label required">设变类型</text><uni-data-checkbox v-model="form.changeType" mode="button" :localdata="changeTypeOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">设变来源</text><uni-data-checkbox v-model="form.changeSource" mode="button" :localdata="changeSourceOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">紧急程度</text><uni-data-checkbox v-model="form.urgency" mode="button" :localdata="urgencyOptions" selected-color="#2f7df6" /></view>
          <view class="field-row">
            <view class="field-block"><text class="label">预估费用</text><uni-easyinput v-model="form.estimatedCost" type="digit" placeholder="请输入费用" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">预估工期</text><uni-easyinput v-model="form.estimatedDays" type="number" placeholder="天数" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-block"><text class="label">费用承担</text><uni-data-checkbox v-model="form.feeType" mode="button" :localdata="feeTypeOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label required">申请日期</text><uni-datetime-picker v-model="form.applyDate" type="date" /></view>
          <view class="field-block"><text class="label required">设变原因</text><uni-easyinput v-model="form.reason" type="textarea" placeholder="请输入设变原因" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">设变内容</text><uni-easyinput v-model="form.changeContent" type="textarea" placeholder="请输入设变内容描述" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">影响分析</text><uni-easyinput v-model="form.impactAnalysis" type="textarea" placeholder="请输入影响分析" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">设变文件</text><uni-easyinput v-model="form.fileUrl" placeholder="请输入设变文件地址" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" /></view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="saving" @click="analyzeFromForm">影响分析</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitForm">{{ saving ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="actionPopup" type="bottom" background-color="#ffffff" :is-mask-click="!saving">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ actionTitle }}</text>
            <text class="popup-subtitle">{{ displayText(actionTarget.changeNo) }} · {{ displayText(actionTarget.changeName) }}</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeAction">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label required">处理结果</text>
          <uni-data-checkbox v-model="actionForm.result" mode="button" :localdata="actionResultOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label required">处理说明</text>
          <uni-easyinput v-model="actionForm.comment" type="textarea" placeholder="请输入处理意见" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="saving" @click="closeAction">取消</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitAction">{{ saving ? '提交中...' : '提交' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="impactPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">设变影响分析</text>
            <text class="popup-subtitle">按关联对象汇总影响范围和建议处理策略</text>
          </view>
          <button class="popup-close" @click="impactPopup?.close()">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="impact-grid">
            <view v-for="item in impactMetrics" :key="item.key" class="impact-item">
              <text>{{ item.label }}</text>
              <text>{{ item.value }}</text>
            </view>
          </view>
          <view class="detail-section">
            <view class="detail-section-head"><text>处理建议</text><text>规则</text></view>
            <view v-for="item in impactSuggestions" :key="item.key" class="suggest-line">
              <text>{{ item.label }}</text>
              <text>{{ item.message }}</text>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { designChangeApi } from '../api/quality/designChange'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['designChange:apply:list']
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const actionPopup = ref(null)
const impactPopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const total = ref(0)
const overallTotal = ref(0)
const statusCounts = ref({})
const keyword = ref('')
const filterVisible = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const saving = ref(false)
const detail = ref({})
const itemRows = ref([])
const selectedIds = ref([])
const contractOptions = ref([])
const actionMode = ref('')
const actionTarget = ref({})
const impactResult = ref({})
const queryForm = reactive({ changeNo: '', changeName: '', changeType: '', status: '' })
const form = reactive(createForm())
const actionForm = reactive({ result: 1, comment: '' })
const toast = useToast()

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '18rpx',
  color: '#0f172a'
}

const changeTypeOptions = [
  { text: '客户设变', value: 1 },
  { text: '内部设变', value: 2 },
  { text: '工艺优化', value: 3 }
]

const statusOptions = [
  { text: '草稿', value: 1 },
  { text: '待评审', value: 2 },
  { text: '待确认', value: 3 },
  { text: '执行中', value: 4 },
  { text: '已完成', value: 5 },
  { text: '已取消', value: 6 }
]

const quickStatusOptions = [{ text: '全部', value: '' }, ...statusOptions]
const urgencyOptions = [
  { text: '普通', value: 1 },
  { text: '加急', value: 2 },
  { text: '特急', value: 3 }
]
const feeTypeOptions = [
  { text: '客户承担', value: 1 },
  { text: '公司承担', value: 2 },
  { text: '协商', value: 3 }
]
const changeSourceOptions = [
  { text: '客户要求', value: '客户要求' },
  { text: '设计问题', value: '设计问题' },
  { text: '工艺问题', value: '工艺问题' },
  { text: '成本优化', value: '成本优化' }
]
const actionResultOptions = [
  { text: '通过', value: 1 },
  { text: '退回', value: 2 }
]

const canAdd = computed(() => hasAnyPermission(['designChange:apply:add']))
const canEdit = computed(() => hasAnyPermission(['designChange:apply:edit']))
const canRemove = computed(() => hasAnyPermission(['designChange:apply:remove']))
const canReviewPerm = computed(() => hasAnyPermission(['designChange:apply:review']))
const canConfirmPerm = computed(() => hasAnyPermission(['designChange:apply:confirm']))
const canExecutePerm = computed(() => hasAnyPermission(['designChange:apply:execute']))
const selectableRows = computed(() => rows.value.filter((item) => item.id != null && canModifyDraft(item)))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(String(item.id))))
const showEmpty = computed(() => loaded.value && rows.value.length === 0)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 张设变申请`)
const filterButtonText = computed(() => filterVisible.value ? '筛选中' : '筛选')
const summaryTotal = computed(() => overallTotal.value || total.value || rows.value.length)
const actionTitle = computed(() => actionMode.value === 'review' ? '设变评审' : '设变确认')
const impactMetrics = computed(() => {
  const summary = impactResult.value?.summary || {}
  return [
    { key: 'parts', label: '零件', value: summary.totalParts || 0 },
    { key: 'workOrders', label: '工单', value: summary.totalWorkOrders || 0 },
    { key: 'processes', label: '工艺', value: summary.totalProcesses || 0 },
    { key: 'boms', label: 'BOM', value: summary.totalBoms || 0 },
    { key: 'purchaseRequests', label: '采购申请', value: summary.totalPurchaseRequests || 0 },
    { key: 'purchaseOrders', label: '采购订单', value: summary.totalPurchaseOrders || 0 },
    { key: 'schedule', label: '排产明细', value: summary.totalScheduleDetails || 0 },
    { key: 'repair', label: '整修单', value: summary.totalRepairOrders || 0 },
    { key: 'trial', label: '试模交付', value: (summary.totalTrialMolds || 0) + (summary.totalDeliveries || 0) }
  ]
})
const impactSuggestions = computed(() => {
  const source = impactResult.value?.suggestedActions || {}
  return [
    { key: 'bom', label: 'BOM', message: source.bomHandlingRule?.message || '-' },
    { key: 'purchase', label: '采购', message: source.purchaseHandlingRule?.message || '-' },
    { key: 'workOrder', label: '工单', message: source.workOrderHandlingRule?.message || '-' },
    { key: 'schedule', label: '排产', message: source.scheduleHandlingRule?.message || '-' }
  ]
})

function createForm() {
  return {
    id: undefined,
    changeNo: '',
    changeName: '',
    contractId: '',
    contractNo: '',
    changeType: 1,
    changeSource: '',
    urgency: 1,
    reason: '',
    changeContent: '',
    impactAnalysis: '',
    estimatedCost: '',
    estimatedDays: '',
    feeType: '',
    status: 1,
    applyDate: todayText(),
    fileUrl: '',
    remark: ''
  }
}

function todayText() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function toNumber(value) {
  if (value === undefined || value === null || value === '') return undefined
  const parsed = Number(value)
  return Number.isNaN(parsed) ? undefined : parsed
}

function normalizeRows(res) {
  const data = res?.data ?? res?.result ?? res
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.rows)) return data.rows
  if (Array.isArray(data?.list)) return data.list
  if (Array.isArray(res?.rows)) return res.rows
  return []
}

function resolveTotal(res, list) {
  const data = res?.data ?? res?.result ?? {}
  return Number((res?.total ?? data?.total ?? data?.count ?? list.length) || 0)
}

function normalizeChange(source = {}) {
  return {
    ...source,
    id: toNumber(source.id),
    changeNo: source.changeNo ?? source.change_no ?? '',
    changeName: source.changeName ?? source.change_name ?? '',
    contractId: toNumber(source.contractId ?? source.contract_id),
    contractNo: source.contractNo ?? source.contract_no ?? '',
    changeType: toNumber(source.changeType ?? source.change_type),
    changeSource: source.changeSource ?? source.change_source ?? '',
    urgency: toNumber(source.urgency) ?? 1,
    reason: source.reason ?? '',
    changeContent: source.changeContent ?? source.change_content ?? '',
    impactAnalysis: source.impactAnalysis ?? source.impact_analysis ?? '',
    estimatedCost: source.estimatedCost ?? source.estimated_cost ?? '',
    estimatedDays: source.estimatedDays ?? source.estimated_days ?? '',
    feeType: toNumber(source.feeType ?? source.fee_type),
    status: toNumber(source.status) ?? 1,
    applicantName: source.applicantName ?? source.applicant_name ?? '',
    applyDate: source.applyDate ?? source.apply_date ?? '',
    fileUrl: source.fileUrl ?? source.file_url ?? '',
    remark: source.remark ?? ''
  }
}

function normalizeOptionRows(res) {
  return normalizeRows(res).map((item) => {
    const value = item.id ?? item.contractId ?? item.contract_id
    const label = [item.contractNo ?? item.contract_no, item.contractName ?? item.contract_name].filter(Boolean).join(' - ') || `ID:${value}`
    return value == null ? null : { value, text: label, raw: item }
  }).filter(Boolean)
}

function displayText(value, fallback = '-') {
  return value === undefined || value === null || value === '' ? fallback : String(value)
}

function textOf(options, value, fallback = '-') {
  return options.find((item) => String(item.value) === String(value))?.text || fallback
}

function changeTypeText(value) { return textOf(changeTypeOptions, value) }
function statusText(value) { return textOf(statusOptions, value) }
function urgencyText(value) { return textOf(urgencyOptions, value) }
function feeTypeText(value) { return textOf(feeTypeOptions, value) }
function itemStatusText(value) {
  return ({ 1: '待执行', 2: '执行中', 3: '已完成' })[Number(value)] || '待执行'
}
function dateText(value) { return value ? String(value).slice(0, 10) : '-' }
function daysText(value) { return value === undefined || value === null || value === '' ? '-' : `${value}天` }
function moneyText(value) {
  if (value === undefined || value === null || value === '') return '-'
  const number = Number(value)
  return Number.isNaN(number) ? String(value) : `￥${number.toFixed(2)}`
}

function statusClass(value) {
  const map = {
    1: 'tag-pill tag-muted',
    2: 'tag-pill tag-warning',
    3: 'tag-pill tag-primary',
    4: 'tag-pill tag-orange',
    5: 'tag-pill tag-success',
    6: 'tag-pill tag-danger'
  }
  return map[Number(value)] || 'tag-pill tag-muted'
}

function rowKey(item, index) {
  return item.id || item.changeNo || `change-${index}`
}

function buildParams(pageNo, pageSize, options = {}) {
  const params = { pageNum: pageNo, pageSize, ...queryForm }
  if (options.includeStatus === false) delete params.status
  const keywordText = keyword.value.trim()
  if (keywordText && !params.changeNo && !params.changeName) {
    params.changeNo = keywordText
    params.changeName = keywordText
  }
  return params
}

async function refreshStatusCounts() {
  try {
    const baseParams = buildParams(1, 1, { includeStatus: false })
    const allRes = await designChangeApi.list(baseParams)
    const next = {}
    await Promise.all(statusOptions.map(async (item) => {
      const res = await designChangeApi.list({ ...baseParams, status: item.value })
      next[String(item.value)] = resolveTotal(res, normalizeRows(res))
    }))
    overallTotal.value = resolveTotal(allRes, normalizeRows(allRes))
    statusCounts.value = next
  } catch (error) {
    // 汇总失败不影响主列表展示，保留已有数量。
  }
}

async function queryRows(pageNo, pageSize) {
  try {
    if (pageNo === 1) refreshStatusCounts()
    const res = await designChangeApi.list(buildParams(pageNo, pageSize))
    const list = normalizeRows(res).map((item) => normalizeChange(item))
    total.value = resolveTotal(res, list)
    rows.value = pageNo === 1 ? list : rows.value.concat(list)
    if (pageNo === 1) selectedIds.value = []
    loaded.value = true
    const noMore = total.value ? pageNo * pageSize >= total.value : list.length < pageSize
    paging.value?.completeByNoMore(list, noMore)
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.error(error.message || '加载设变申请失败')
  }
}

function reload() { paging.value?.reload() }
function handleSearch() {
  queryForm.changeNo = keyword.value.trim()
  queryForm.changeName = ''
  reload()
}
function selectStatus(value) { queryForm.status = value; reload() }
function statusTabCount(value) {
  if (value === '') return summaryTotal.value
  return statusCounts.value[String(value)] ?? 0
}
function openFilter() { filterPopup.value?.open() }
function closeFilter() { filterPopup.value?.close() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event.show) }
function confirmFilter() { keyword.value = queryForm.changeNo || queryForm.changeName; closeFilter(); reload() }
function resetFilter() {
  Object.assign(queryForm, { changeNo: '', changeName: '', changeType: '', status: '' })
  keyword.value = ''
  closeFilter()
  reload()
}

function canModifyDraft(item) { return Number(item?.status) === 1 }
function canSubmit(item) { return canEdit.value && Number(item?.status) === 1 }
function canReview(item) { return canReviewPerm.value && Number(item?.status) === 2 }
function canConfirm(item) { return canConfirmPerm.value && Number(item?.status) === 3 }
function canExecuteItem(item, action) {
  if (!canExecutePerm.value) return false
  const status = Number(item?.status || 1)
  return action === 1 ? status === 1 : status === 2
}
function isSelected(item) { return selectedIds.value.includes(String(item.id)) }
function toggleSelection(item) {
  if (item.id == null) return
  const id = String(item.id)
  selectedIds.value = selectedIds.value.includes(id) ? selectedIds.value.filter((itemId) => itemId !== id) : selectedIds.value.concat(id)
}
function toggleSelectAll() { selectedIds.value = allSelected.value ? [] : selectableRows.value.map((item) => String(item.id)) }
function clearSelection() { selectedIds.value = [] }

async function openDetail(row) {
  detail.value = normalizeChange(row)
  itemRows.value = []
  detailPopup.value?.open()
  if (!row?.id) return
  try {
    const detailRes = await designChangeApi.get(row.id)
    detail.value = normalizeChange(detailRes?.data ?? detailRes)
    const itemRes = await designChangeApi.items(row.id)
    itemRows.value = normalizeRows(itemRes)
  } catch (error) {
    toast.error(error.message || '加载设变详情失败')
  }
}
function closeDetail() { detailPopup.value?.close() }

function resetFormData() { Object.assign(form, createForm()) }
function copyToForm(row) {
  const source = normalizeChange(row)
  Object.assign(form, createForm(), { ...source, contractId: source.contractId || '' })
}
async function openForm(row) {
  resetFormData()
  if (row) copyToForm(row)
  formPopup.value?.open()
  await loadContracts()
}
function closeForm() { if (!saving.value) formPopup.value?.close() }
function editFromDetail() { closeDetail(); openForm(detail.value) }
async function loadContracts() {
  try {
    const res = await designChangeApi.listContracts({ pageNum: 1, pageSize: 1000 })
    contractOptions.value = normalizeOptionRows(res)
  } catch (error) {
    toast.error(error.message || '加载合同失败')
  }
}
function handleContractChange(value) {
  const picked = contractOptions.value.find((item) => String(item.value) === String(value))
  form.contractNo = picked?.raw?.contractNo ?? picked?.raw?.contract_no ?? ''
}
function validateForm() {
  if (!form.changeName || !form.changeName.trim()) return '请输入设变名称'
  if (!form.changeType) return '请选择设变类型'
  if (!form.reason || !form.reason.trim()) return '请输入设变原因'
  if (!form.changeContent || !form.changeContent.trim()) return '请输入设变内容'
  if (!form.applyDate) return '请选择申请日期'
  return ''
}
function buildPayload() {
  const payload = { ...form }
  ;['id', 'contractId', 'estimatedCost', 'estimatedDays', 'feeType'].forEach((key) => {
    payload[key] = payload[key] === '' ? undefined : payload[key]
  })
  return payload
}
async function submitForm() {
  const message = validateForm()
  if (message) return toast.warning(message)
  saving.value = true
  try {
    if (form.id) {
      await designChangeApi.update(buildPayload())
      toast.success('设变申请已更新')
    } else {
      await designChangeApi.create(buildPayload())
      toast.success('设变申请已新增')
    }
    closeForm()
    reload()
  } catch (error) {
    toast.error(error.message || '保存失败')
  } finally {
    saving.value = false
  }
}

function confirmSubmit(row) {
  uni.showModal({
    title: '提交评审',
    content: `确认提交 ${displayText(row.changeNo, row.changeName)} 进行评审吗？`,
    confirmColor: '#2563eb',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await designChangeApi.submit(row.id)
        toast.success('提交成功')
        reload()
      } catch (error) {
        toast.error(error.message || '提交失败')
      }
    }
  })
}
function openAction(mode, row) {
  actionMode.value = mode
  actionTarget.value = normalizeChange(row)
  Object.assign(actionForm, { result: 1, comment: '' })
  actionPopup.value?.open()
}
function closeAction() { if (!saving.value) actionPopup.value?.close() }
async function submitAction() {
  if (!actionForm.comment || !actionForm.comment.trim()) return toast.warning('请输入处理说明')
  saving.value = true
  try {
    const payload = actionMode.value === 'review'
      ? { id: actionTarget.value.id, reviewResult: actionForm.result, reviewComment: actionForm.comment }
      : { id: actionTarget.value.id, confirmResult: actionForm.result, confirmComment: actionForm.comment }
    if (actionMode.value === 'review') await designChangeApi.review(payload)
    else await designChangeApi.confirm(payload)
    toast.success('提交成功')
    closeAction()
    reload()
  } catch (error) {
    toast.error(error.message || '提交失败')
  } finally {
    saving.value = false
  }
}

function confirmDelete(row) {
  uni.showModal({
    title: '删除确认',
    content: `确认删除 ${displayText(row.changeNo, row.changeName)} 吗？`,
    confirmColor: '#ef4444',
    success: async (res) => { if (res.confirm) await deleteByIds([row.id]) }
  })
}
function confirmBatchDelete() {
  uni.showModal({
    title: '批量删除',
    content: `确认删除选中的 ${selectedIds.value.length} 张设变申请吗？`,
    confirmColor: '#ef4444',
    success: async (res) => { if (res.confirm) await deleteByIds(selectedIds.value) }
  })
}
async function deleteByIds(ids) {
  try {
    await designChangeApi.delete(ids.join(','))
    toast.success('删除成功')
    selectedIds.value = []
    reload()
  } catch (error) {
    toast.error(error.message || '删除失败')
  }
}
async function analyzeFromForm() {
  const params = {}
  if (form.id) params.changeId = form.id
  if (form.contractId) params.contractId = form.contractId
  if (!Object.keys(params).length) return toast.warning('请先选择关联合同或保存设变申请')
  try {
    const res = await designChangeApi.analyze(params)
    impactResult.value = res?.data ?? res
    impactPopup.value?.open()
  } catch (error) {
    toast.error(error.message || '影响分析失败')
  }
}
function confirmExecuteItem(item, action) {
  uni.showModal({
    title: action === 1 ? '开始执行' : '完成执行',
    content: `确认${action === 1 ? '开始' : '完成'}该设变明细吗？`,
    confirmColor: '#2563eb',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await designChangeApi.executeItem({ id: item.id, action })
        toast.success('操作成功')
        if (detail.value?.id) {
          const itemRes = await designChangeApi.items(detail.value.id)
          itemRows.value = normalizeRows(itemRes)
        }
      } catch (error) {
        toast.error(error.message || '操作失败')
      }
    }
  })
}

onLoad(async (options = {}) => {
  initialized.value = await authGuard(ACCESS_PERMISSIONS)
  if (initialized.value) {
    reload()
    if (String(options.create || '') === '1') {
      const partNo = options.partNo || ''
      const partName = options.partName || ''
      const source = {
        changeName: partNo ? `${partNo} 设变申请` : '零件设变申请',
        changeType: options.changeType || 1,
        changeSource: '零件管理',
        reason: '由零件管理页面发起的设变申请',
        changeContent: [partNo, partName].filter(Boolean).join(' / ') || '请补充设变内容',
        remark: options.partId ? `关联零件ID：${options.partId}` : ''
      }
      setTimeout(() => openForm(source), 120)
    }
  }
})

onShow(() => {
  if (!initialized.value || !loaded.value) return
  reload()
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 0; box-sizing:border-box; }
.summary-card { min-height:170rpx; padding:28rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 12rpx 28rpx rgba(15,23,42,.05); display:flex; align-items:center; box-sizing:border-box; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:40rpx; font-weight:900; line-height:1.2; }
.page-subtitle { display:block; margin-top:12rpx; color:#64748b; font-size:25rpx; line-height:1.55; }
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#2563eb; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#2563eb; font-size:24rpx; font-weight:800; }
.query-toolbar { margin-top:22rpx; display:flex; align-items:center; }
.search-bar { flex:1; min-width:0; }
.filter-btn { height:82rpx; margin:0 0 0 12rpx; padding:0 22rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.filter-btn text { margin-left:8rpx; font-size:26rpx; font-weight:900; }
.filter-btn.active { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.status-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.status-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.status-tab { min-width:132rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.status-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.status-tab-text { font-size:25rpx; font-weight:900; line-height:1; }
.status-tab-count { min-width:32rpx; height:32rpx; margin-left:10rpx; padding:0 8rpx; border-radius:16rpx; background:#f1f5f9; color:#64748b; font-size:20rpx; font-weight:900; line-height:32rpx; text-align:center; box-sizing:border-box; }
.status-tab.active .status-tab-count { background:rgba(255,255,255,.22); color:#fff; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.select-all-btn { min-width:118rpx; height:58rpx; margin:0; padding:0 18rpx; border:2rpx solid #bfdbfe; border-radius:18rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; }
.select-all-btn text { margin-left:6rpx; font-size:24rpx; font-weight:900; }
.change-list { padding:18rpx 24rpx 0; }
.change-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.change-head { display:flex; align-items:center; }
.select-dot { width:42rpx; height:42rpx; margin:0 14rpx 0 0; padding:0; border-radius:50%; border:2rpx solid #cbd5e1; background:#fff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.select-dot.active { background:#2563eb; border-color:#2563eb; }
.change-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#f5f3ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.change-icon text { color:#7c3aed; font-size:25rpx; font-weight:900; }
.change-main { flex:1; min-width:0; }
.change-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.change-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tag-pill { min-width:90rpx; height:48rpx; margin-left:12rpx; padding:0 16rpx; border-radius:24rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.tag-pill text { font-size:22rpx; font-weight:900; }
.tag-muted { background:#f8fafc; color:#64748b; border:2rpx solid #e2e8f0; }
.tag-warning { background:#fff7ed; color:#f97316; border:2rpx solid #fed7aa; }
.tag-primary { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.tag-orange { background:#fff7ed; color:#ea580c; border:2rpx solid #fdba74; }
.tag-success { background:#f0fdf4; color:#16a34a; border:2rpx solid #bbf7d0; }
.tag-danger { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.metric-item { min-height:104rpx; margin-right:10rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item:last-child { margin-right:0; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; color:#0f172a; font-size:26rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.info-grid { margin-top:18rpx; padding-top:18rpx; border-top:2rpx solid #eef2f7; display:grid; grid-template-columns:repeat(2, 1fr); }
.info-item { min-width:0; margin-bottom:14rpx; }
.info-label { display:block; color:#64748b; font-size:23rpx; font-weight:800; }
.info-value { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.desc-box { margin-top:4rpx; padding:16rpx; border-radius:12rpx; background:#f8fafc; color:#475569; font-size:24rpx; line-height:1.45; }
.desc-box text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { margin-top:18rpx; display:flex; align-items:center; justify-content:space-between; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-left:12rpx; display:flex; align-items:center; overflow-x:auto; }
.mini-btn { min-width:82rpx; height:54rpx; margin:0 0 0 8rpx; padding:0 16rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; flex-shrink:0; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.primary-soft-btn { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.warning-soft-btn { border:2rpx solid #fed7aa; background:#fff7ed; color:#ea580c; }
.danger-soft-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.primary-btn { border:0; background:#2563eb; color:#fff; }
.state-card { margin:20rpx 24rpx; padding:40rpx 24rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.page-bottom-space { height:calc(140rpx + env(safe-area-inset-bottom)); }
.add-fab { position:fixed; right:28rpx; bottom:calc(48rpx + env(safe-area-inset-bottom)); z-index:20; min-width:132rpx; height:76rpx; margin:0; padding:0 24rpx; border:0; border-radius:38rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 32rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; }
.add-fab text { margin-left:8rpx; color:#fff; font-size:26rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(34rpx + env(safe-area-inset-bottom)); z-index:21; min-height:82rpx; padding:12rpx 14rpx 12rpx 22rpx; border-radius:22rpx; background:#0f172a; box-shadow:0 18rpx 40rpx rgba(15,23,42,.25); display:flex; align-items:center; box-sizing:border-box; }
.batch-bar text { flex:1; color:#fff; font-size:25rpx; font-weight:900; }
.batch-btn { height:58rpx; margin:0 0 0 12rpx; padding:0 18rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; }
.batch-btn.ghost { background:#334155; color:#fff; border:0; }
.batch-btn.danger { background:#ef4444; color:#fff; border:0; }
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.field-block { margin-top:22rpx; }
.field-row { display:grid; grid-template-columns:1fr 1fr; }
.field-row .field-block:first-child { margin-right:14rpx; }
.label { display:block; margin-bottom:12rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#ef4444; }
.filter-actions,.form-actions { margin-top:26rpx; display:flex; align-items:center; }
.action-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; }
.action-btn:first-child { margin-left:0; }
.detail-panel,.form-panel { height:86vh; display:flex; flex-direction:column; }
.detail-scroll,.form-scroll { flex:1; min-height:0; margin-top:18rpx; }
.detail-grid { display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-item { min-height:84rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.detail-item.wide { grid-column:1 / span 2; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:800; line-height:1.4; word-break:break-all; }
.detail-section { margin-top:16rpx; padding:18rpx; border-radius:16rpx; background:#fff; border:2rpx solid #e2e8f0; }
.detail-section-head { display:flex; align-items:center; justify-content:space-between; }
.detail-section-head text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.detail-section-head text:last-child { color:#64748b; font-size:23rpx; }
.empty-flow { margin-top:18rpx; color:#94a3b8; font-size:24rpx; text-align:center; }
.item-card { margin-top:14rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.item-head { display:flex; justify-content:space-between; }
.item-head text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.item-head text:last-child { color:#2563eb; font-size:22rpx; font-weight:900; }
.item-desc { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.item-actions { margin-top:12rpx; display:flex; justify-content:flex-end; }
.impact-grid { display:grid; grid-template-columns:repeat(3, 1fr); }
.impact-item { min-height:88rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.impact-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.impact-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.suggest-line { margin-top:12rpx; padding:14rpx; border-radius:12rpx; background:#f8fafc; }
.suggest-line text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; }
.suggest-line text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
