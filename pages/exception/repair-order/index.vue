<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多整修单了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">整修单管理</text>
              <text class="page-subtitle">同步电脑端异常管理整修单，跟踪异常环节、责任部门、当前节点和闭环状态</text>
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
              placeholder="搜索整修单号/项目/模具/零件"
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
              <text class="section-title">整修单列表</text>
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
        <text class="empty-title">暂无整修单</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="repair-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="repair-card" @click="openDetail(item)">
          <view class="repair-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="repair-icon">
              <text>修</text>
            </view>
            <view class="repair-main">
              <text class="repair-title">{{ displayText(item.repairNo, '待生成整修单号') }}</text>
              <text class="repair-subtitle">{{ targetLevelText(item.targetLevel) }} · {{ abnormalStageText(item.abnormalStage) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ currentNodeText(item.currentNode) }}</text>
              <text class="metric-label">当前节点</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ priorityText(item.priority) }}</text>
              <text class="metric-label">优先级</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ repairLevelText(item.repairLevel) }}</text>
              <text class="metric-label">整修等级</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">项目</text>
              <text class="info-value">{{ displayText(item.projectDisplay || item.projectNo || item.projectName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">模具</text>
              <text class="info-value">{{ displayText(item.moldDisplay || item.moldNo || item.moldName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">零件</text>
              <text class="info-value">{{ displayText(item.partDisplay || item.partNo || item.partName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">责任部门</text>
              <text class="info-value">{{ displayText(item.responsibleDeptName) }}</text>
            </view>
          </view>

          <view v-if="item.abnormalDesc" class="desc-box">
            <text>{{ item.abnormalDesc }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">责任人 {{ displayText(item.responsibleUserName) }} · 截止 {{ dateTimeText(item.planDeadline) }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canRemove" class="danger-soft-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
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
            <text class="popup-title">筛选整修单</text>
            <text class="popup-subtitle">按整修单号、异常环节、状态和当前节点筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block"><text class="label">整修单号</text><uni-easyinput v-model="queryForm.repairNo" placeholder="请输入整修单号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">异常环节</text><uni-data-checkbox v-model="queryForm.abnormalStage" mode="button" :localdata="abnormalStageOptions" selected-color="#2f7df6" /></view>
        <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" /></view>
        <view class="field-block"><text class="label">当前节点</text><uni-data-select v-model="queryForm.currentNode" :localdata="currentNodeOptions" placeholder="全部节点" /></view>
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
            <text class="popup-title">{{ displayText(detail.repairNo, '整修单详情') }}</text>
            <text class="popup-subtitle">{{ statusText(detail.status) }} · {{ currentNodeText(detail.currentNode) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>整修单号</text><text>{{ displayText(detail.repairNo) }}</text></view>
            <view class="detail-item"><text>异常环节</text><text>{{ abnormalStageText(detail.abnormalStage) }}</text></view>
            <view class="detail-item"><text>整修等级</text><text>{{ repairLevelText(detail.repairLevel) }}</text></view>
            <view class="detail-item"><text>项目</text><text>{{ displayText(detail.projectDisplay || detail.projectNo || detail.projectName) }}</text></view>
            <view class="detail-item"><text>模具</text><text>{{ displayText(detail.moldDisplay || detail.moldNo || detail.moldName) }}</text></view>
            <view class="detail-item"><text>零件</text><text>{{ displayText(detail.partDisplay || detail.partNo || detail.partName) }}</text></view>
            <view class="detail-item"><text>责任部门</text><text>{{ displayText(detail.responsibleDeptName) }}</text></view>
            <view class="detail-item"><text>责任人</text><text>{{ displayText(detail.responsibleUserName) }}</text></view>
            <view class="detail-item"><text>计划完成</text><text>{{ dateTimeText(detail.planDeadline) }}</text></view>
            <view class="detail-item wide"><text>异常描述</text><text>{{ displayText(detail.abnormalDesc, '暂无描述') }}</text></view>
          </view>

          <view class="flow-panel">
            <view class="detail-section-head">
              <view><text class="section-name">流程图</text><text class="flow-caption">当前分支：{{ flowBranchText }} / 当前节点：{{ currentNodeText(detail.currentNode) }}</text></view>
              <text v-if="Number(detail.status) === 6" class="closed-flag">已关闭</text>
            </view>
            <scroll-view scroll-x class="flow-scroll">
              <view class="flow-track">
                <template v-for="(step, index) in flowSteps" :key="step.key">
                  <view :class="`flow-step is-${step.state}`">
                    <view class="step-number">{{ index + 1 }}</view>
                    <view class="step-body"><text>{{ step.label }}</text><text>{{ step.note }}</text></view>
                  </view>
                  <view v-if="index < flowSteps.length - 1" :class="step.state === 'done' ? 'step-line active' : 'step-line'"></view>
                </template>
              </view>
            </scroll-view>
          </view>

          <view class="detail-section records-section">
            <view class="detail-section-head"><text class="section-name">操作记录</text><text>{{ flowActions.length }} 条</text></view>
            <view v-if="!flowActions.length" class="empty-flow">暂无流程记录</view>
            <view v-for="(item, index) in flowActions" :key="`flow-${index}`" class="record-row">
              <view class="record-head"><text>{{ actionText(item.actionCode) }}</text><text>{{ dateTimeText(item.createdAt) }}</text></view>
              <text class="record-content">{{ displayText(item.actionContent, '无补充内容') }}</text>
              <view class="record-meta"><text>提交人：{{ displayText(item.operatorName, '系统') }}</text><text>结果：{{ actionResultText(item) }}</text></view>
              <text v-if="item.attachments?.length" class="record-attachment">附件 {{ item.attachments.length }} 个</text>
            </view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit && !isQualityDetail" class="primary-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!saving">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ form.id ? '编辑整修单' : '新增整修单' }}</text>
            <text class="popup-subtitle">基础信息在草稿、待方案提交、验收退回阶段可维护</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block"><text class="label">整修单号</text><uni-easyinput v-model="form.repairNo" disabled placeholder="保存后自动生成" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">对象层级</text><uni-data-checkbox v-model="form.targetLevel" mode="button" :localdata="targetLevelOptions" selected-color="#2f7df6" @change="handleTargetLevelChange" /></view>
          <view class="field-block"><text class="label">项目</text><uni-data-select v-model="form.projectId" :localdata="projectOptions" placeholder="请选择项目" @change="handleProjectChange" /></view>
          <view class="field-block"><text class="label">模具</text><uni-data-select v-model="form.moldId" :localdata="moldOptions" placeholder="请选择模具" @change="handleMoldChange" /></view>
          <view class="field-block"><text class="label">零件</text><uni-data-select v-model="form.partId" :localdata="partOptions" placeholder="请选择零件" /></view>
          <view class="field-block"><text class="label required">异常环节</text><uni-data-checkbox v-model="form.abnormalStage" mode="button" :localdata="abnormalStageOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">异常分类</text><uni-easyinput v-model="form.abnormalType" placeholder="请输入异常分类" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">异常描述</text><uni-easyinput v-model="form.abnormalDesc" type="textarea" placeholder="请输入异常现象和背景说明" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-row">
            <view class="field-block"><text class="label">优先级</text><uni-data-checkbox v-model="form.priority" mode="button" :localdata="priorityOptions" selected-color="#2f7df6" /></view>
            <view class="field-block"><text class="label">整修等级</text><uni-data-checkbox v-model="form.repairLevel" mode="button" :localdata="repairLevelOptions" selected-color="#2f7df6" /></view>
          </view>
          <view class="field-block"><text class="label">计划完成时间</text><uni-datetime-picker v-model="form.planDeadline" type="datetime" :hide-second="false" /></view>
          <view class="field-block"><text class="label">责任部门</text><uni-data-select v-model="form.responsibleDeptId" :localdata="deptOptions" placeholder="请选择责任部门" @change="handleDeptChange" /></view>
          <view class="field-block"><text class="label">责任人</text><uni-data-select v-model="form.responsibleUserId" :localdata="userOptions" placeholder="请选择责任人" /></view>
          <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" /></view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="saving" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitForm">{{ saving ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { repairApi } from '../api/quality/repair'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { REPAIR_ENTRY_TYPE, resolveRepairMobilePath } from '../../../utils/repairNavigation'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['system:repair:list']
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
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
const flowActions = ref([])
const selectedIds = ref([])
const projectOptions = ref([])
const moldOptions = ref([])
const partOptions = ref([])
const deptOptions = ref([])
const userOptions = ref([])
const queryForm = reactive({ repairNo: '', abnormalStage: '', status: '', currentNode: '' })
const form = reactive(createForm())
const toast = useToast()

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '18rpx',
  color: '#0f172a'
}

const targetLevelOptions = [
  { text: '项目级', value: 1 },
  { text: '模具级', value: 2 },
  { text: '零件级', value: 3 }
]

const abnormalStageOptions = [
  { text: '设计异常', value: 1 },
  { text: '采购异常', value: 2 },
  { text: '加工异常', value: 3 },
  { text: '装配异常', value: 4 },
  { text: '试模异常', value: 5 },
  { text: '工艺改善', value: 6 }
]

const priorityOptions = [
  { text: '高', value: 1 },
  { text: '中', value: 2 },
  { text: '低', value: 3 }
]

const repairLevelOptions = [
  { text: '简单', value: 1 },
  { text: '复杂', value: 2 }
]

const statusOptions = [
  { text: '草稿', value: 1 },
  { text: '待审批', value: 2 },
  { text: '整改中', value: 3 },
  { text: '待验收', value: 4 },
  { text: '已完成', value: 5 },
  { text: '已关闭', value: 6 }
]

const quickStatusOptions = [{ text: '全部', value: '' }, ...statusOptions]

const currentNodeOptions = [
  { text: '草稿', value: 'draft' },
  { text: '审批', value: 'approve' },
  { text: '方案提交', value: 'plan_submit' },
  { text: '方案评审', value: 'plan_review' },
  { text: '设计整改', value: 'process_design' },
  { text: '采购整改', value: 'process_purchase' },
  { text: '加工整改-简单', value: 'process_machining_simple' },
  { text: '加工整改-复杂', value: 'process_machining_complex' },
  { text: '装配整改', value: 'process_assembly' },
  { text: '试模整改', value: 'process_trial' },
  { text: '工艺改善整改', value: 'process_process_improvement' },
  { text: '验收', value: 'acceptance' },
  { text: '闭环确认', value: 'schedule_confirm' },
  { text: '归档', value: 'archive' },
  { text: '关闭', value: 'closed' }
]

const canAdd = computed(() => hasAnyPermission(['system:repair:add']))
const canEdit = computed(() => hasAnyPermission(['system:repair:edit']))
const canRemove = computed(() => hasAnyPermission(['system:repair:remove']))
const isQualityDetail = computed(() => detail.value?.flowType === REPAIR_ENTRY_TYPE.QUALITY)
const selectableRows = computed(() => rows.value.filter((item) => item.id != null))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(String(item.id))))
const showEmpty = computed(() => loaded.value && rows.value.length === 0)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 张整修单`)
const filterButtonText = computed(() => filterVisible.value ? '筛选中' : '筛选')
const summaryTotal = computed(() => overallTotal.value || total.value || rows.value.length)

function createForm() {
  return {
    id: undefined,
    repairNo: '',
    targetLevel: 1,
    projectId: '',
    moldId: '',
    partId: '',
    abnormalStage: 1,
    abnormalType: '',
    abnormalDesc: '',
    evidenceFiles: '',
    priority: 2,
    repairLevel: 1,
    status: 1,
    currentNode: 'draft',
    responsibleDeptId: '',
    responsibleUserId: '',
    assistDeptIds: [],
    planDeadline: '',
    remark: ''
  }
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

function normalizeOrder(source = {}) {
  const projectId = toNumber(source.projectId ?? source.project_id)
  const moldId = toNumber(source.moldId ?? source.mold_id)
  const partId = toNumber(source.partId ?? source.part_id)
  return {
    ...source,
    id: toNumber(source.id),
    repairNo: source.repairNo ?? source.repair_no ?? '',
    sourceType: source.sourceType ?? source.source_type ?? '',
    sourceId: toNumber(source.sourceId ?? source.source_id),
    targetLevel: toNumber(source.targetLevel ?? source.target_level) ?? (partId ? 3 : moldId ? 2 : 1),
    projectId,
    moldId,
    partId,
    projectNo: source.projectNo ?? source.project_no,
    projectName: source.projectName ?? source.project_name,
    moldNo: source.moldNo ?? source.mold_no,
    moldName: source.moldName ?? source.mold_name,
    partNo: source.partNo ?? source.part_no,
    partName: source.partName ?? source.part_name,
    abnormalStage: toNumber(source.abnormalStage ?? source.abnormal_stage),
    abnormalType: source.abnormalType ?? source.abnormal_type ?? '',
    abnormalDesc: source.abnormalDesc ?? source.abnormal_desc ?? '',
    evidenceFiles: source.evidenceFiles ?? source.evidence_files ?? '',
    priority: toNumber(source.priority) ?? 2,
    repairLevel: toNumber(source.repairLevel ?? source.repair_level) ?? 1,
    status: toNumber(source.status) ?? 1,
    flowType: source.flowType ?? source.flow_type ?? '',
    currentNode: source.currentNode ?? source.current_node ?? 'draft',
    responsibleDeptId: toNumber(source.responsibleDeptId ?? source.responsible_dept_id),
    responsibleUserId: toNumber(source.responsibleUserId ?? source.responsible_user_id),
    responsibleDeptName: source.responsibleDeptName ?? source.responsible_dept_name ?? '',
    responsibleUserName: source.responsibleUserName ?? source.responsible_user_name ?? '',
    planDeadline: source.planDeadline ?? source.plan_deadline ?? '',
    projectDisplay: source.projectDisplay ?? source.project_display ?? '',
    moldDisplay: source.moldDisplay ?? source.mold_display ?? '',
    partDisplay: source.partDisplay ?? source.part_display ?? '',
    remark: source.remark ?? ''
  }
}

function normalizeFlow(source = {}) {
  const data = source?.data ?? source?.result ?? source ?? {}
  return (data.actions ?? data.actionList ?? data.action_list ?? []).map((item) => ({
    actionCode: item.actionCode ?? item.action_code ?? '',
    actionContent: item.actionContent ?? item.action_content ?? '',
    operatorName: item.operatorName ?? item.operator_name ?? '',
    createdAt: item.createdAt ?? item.created_at ?? item.createTime ?? item.create_time ?? '',
    attachments: parseAttachments(item.attachments ?? item.attachmentList ?? item.attachment_list)
  }))
}

function parseAttachments(value) {
  if (!value) return []
  if (Array.isArray(value)) return value
  return String(value).split(',').map((item) => item.trim()).filter(Boolean)
}

function optionFrom(item, valueKeys, labelKeys) {
  const value = valueKeys.map((key) => item?.[key]).find((val) => val !== undefined && val !== null && val !== '')
  const label = labelKeys.map((key) => item?.[key]).find((val) => val !== undefined && val !== null && val !== '')
  return value == null ? null : { value, text: String(label || value) }
}

function normalizeOptionRows(res, valueKeys, labelKeys) {
  return normalizeRows(res).map((item) => optionFrom(item, valueKeys, labelKeys)).filter(Boolean)
}

function displayText(value, fallback = '-') {
  return value === undefined || value === null || value === '' ? fallback : String(value)
}

function textOf(options, value, fallback = '-') {
  return options.find((item) => String(item.value) === String(value))?.text || fallback
}

function targetLevelText(value) {
  return textOf(targetLevelOptions, value)
}

function abnormalStageText(value) {
  return textOf(abnormalStageOptions, value)
}

function priorityText(value) {
  return textOf(priorityOptions, value)
}

function repairLevelText(value) {
  return textOf(repairLevelOptions, value)
}

function statusText(value) {
  return textOf(statusOptions, value)
}

function currentNodeText(value) {
  return textOf(currentNodeOptions, value, value || '-')
}

function actionText(value) {
  const map = {
    create: '创建整修单',
    submit: '提交',
    approve: '审批',
    submit_plan: '方案提交',
    review_plan: '方案评审',
    progress: '整改进展',
    submit_acceptance: '提交验收',
    acceptance: '验收',
    complete: '完成',
    close: '关闭'
  }
  return map[value] || value || '流程'
}

const flowBranchText = computed(() => `${abnormalStageText(detail.value?.abnormalStage)}流程-${repairLevelText(detail.value?.repairLevel)}`)

const flowSteps = computed(() => {
  const status = Number(detail.value?.status || 1)
  const steps = [
    { key: 'draft', label: '草稿', note: '填写异常信息并发起审批' },
    { key: 'approve', label: '待审批', note: '审批通过后进入整改处理' },
    { key: 'process', label: '整改中', note: `${abnormalStageText(detail.value?.abnormalStage)}负责人整改并上报进展` },
    { key: 'acceptance', label: '待验收', note: '整改完成后提交验收' },
    { key: 'complete', label: '已完成', note: '验收通过后自动完结' }
  ]
  const nodeIndex = steps.findIndex((item) => item.key === detail.value?.currentNode)
  const activeIndex = status >= 1 && status <= 5 ? status - 1 : Math.max(0, nodeIndex)
  return steps.map((item, index) => ({
    ...item,
    state: status === 6 ? 'closed' : index < activeIndex ? 'done' : index === activeIndex ? 'active' : 'pending'
  }))
})

function actionResultText(item = {}) {
  const content = String(item.actionContent || '')
  if (/驳回|退回|不通过/.test(content)) return '未通过'
  if (/通过|完成|提交|创建/.test(content)) return '已完成'
  return '-'
}

function dateTimeText(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(0, 19)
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
  return item.id || item.repairNo || `repair-${index}`
}

function buildParams(pageNo, pageSize, options = {}) {
  const includeStatus = options.includeStatus !== false
  const params = {
    pageNum: pageNo,
    pageSize,
    excludeFlowType: REPAIR_ENTRY_TYPE.QUALITY,
    repairNo: queryForm.repairNo,
    abnormalStage: queryForm.abnormalStage,
    currentNode: queryForm.currentNode
  }
  if (includeStatus) params.status = queryForm.status
  const keywordText = keyword.value.trim()
  if (keywordText) {
    params.keyword = keywordText
    params.searchValue = keywordText
  }
  return params
}

async function refreshStatusCounts() {
  try {
    const baseParams = buildParams(1, 1, { includeStatus: false })
    const allRes = await repairApi.list(baseParams)
    const next = {}
    await Promise.all(statusOptions.map(async (item) => {
      const res = await repairApi.list({ ...baseParams, status: item.value })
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
    const res = await repairApi.list(buildParams(pageNo, pageSize))
    const list = normalizeRows(res).map((item) => normalizeOrder(item))
    total.value = resolveTotal(res, list)
    if (pageNo === 1) selectedIds.value = []
    loaded.value = true
    const noMore = total.value ? pageNo * pageSize >= total.value : list.length < pageSize
    if (paging.value?.completeByNoMore) {
      paging.value.completeByNoMore(list, noMore)
    } else {
      rows.value = pageNo === 1 ? list : rows.value.concat(list)
    }
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.error(error.message || '加载整修单失败')
  }
}

function reload() {
  paging.value?.reload()
}

function handleSearch() {
  queryForm.repairNo = keyword.value.trim()
  reload()
}

function selectStatus(value) {
  queryForm.status = value
  reload()
}

function statusTabCount(value) {
  if (value === '') return summaryTotal.value
  return statusCounts.value[String(value)] ?? 0
}

function openFilter() {
  filterPopup.value?.open()
}

function closeFilter() {
  filterPopup.value?.close()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event.show)
}

function confirmFilter() {
  keyword.value = queryForm.repairNo
  closeFilter()
  reload()
}

function resetFilter() {
  Object.assign(queryForm, { repairNo: '', abnormalStage: '', status: '', currentNode: '' })
  keyword.value = ''
  closeFilter()
  reload()
}

function isSelected(item) {
  return selectedIds.value.includes(String(item.id))
}

function toggleSelection(item) {
  if (item.id == null) return
  const id = String(item.id)
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((itemId) => itemId !== id)
    : selectedIds.value.concat(id)
}

function toggleSelectAll() {
  if (allSelected.value) {
    selectedIds.value = []
    return
  }
  selectedIds.value = selectableRows.value.map((item) => String(item.id))
}

function clearSelection() {
  selectedIds.value = []
}

async function openDetail(row) {
  detail.value = normalizeOrder(row)
  flowActions.value = []
  if (!row?.id) {
    detailPopup.value?.open()
    return
  }
  try {
    const detailRes = await repairApi.get(row.id)
    detail.value = normalizeOrder(detailRes?.data ?? detailRes)
    if (isQualityDetail.value) {
      const target = resolveRepairMobilePath({
        path: '/abnormal/repair',
        flowType: REPAIR_ENTRY_TYPE.QUALITY,
        repairId: detail.value.id,
        repairNo: detail.value.repairNo,
        autoOpen: 1,
        from: 'repair-order-guard',
      })
      uni.redirectTo({ url: target.url })
      return
    }
    detailPopup.value?.open()
    const flowRes = await repairApi.flow(row.id)
    flowActions.value = normalizeFlow(flowRes)
  } catch (error) {
    toast.error(error.message || '加载详情失败')
  }
}

function closeDetail() {
  detailPopup.value?.close()
}

function onDetailPopupChange(event) {
  if (!event.show) flowActions.value = []
}

function resetFormData() {
  Object.assign(form, createForm())
}

function copyToForm(row) {
  const source = normalizeOrder(row)
  Object.assign(form, createForm(), {
    ...source,
    projectId: source.projectId || '',
    moldId: source.moldId || '',
    partId: source.partId || '',
    responsibleDeptId: source.responsibleDeptId || '',
    responsibleUserId: source.responsibleUserId || ''
  })
}

async function openForm(row) {
  resetFormData()
  if (row) copyToForm(row)
  formPopup.value?.open()
  await loadSelectors()
}

function closeForm() {
  if (saving.value) return
  formPopup.value?.close()
}

function editFromDetail() {
  closeDetail()
  openForm(detail.value)
}

async function loadSelectors() {
  try {
    const [projectRes, deptRes] = await Promise.all([
      repairApi.listProjects({ pageNum: 1, pageSize: 200 }),
      repairApi.listDepartments({})
    ])
    projectOptions.value = normalizeOptionRows(projectRes, ['id', 'projectId'], ['projectNo', 'projectName', 'name'])
    deptOptions.value = normalizeOptionRows(deptRes, ['deptId', 'id'], ['deptName', 'name'])
    if (form.projectId) await loadMolds()
    if (form.moldId) await loadParts()
    if (form.responsibleDeptId) await loadUsers()
  } catch (error) {
    toast.error(error.message || '加载选择项失败')
  }
}

async function loadMolds() {
  try {
    const res = await repairApi.listMolds({ pageNum: 1, pageSize: 200, projectId: form.projectId })
    moldOptions.value = normalizeOptionRows(res, ['id', 'moldId'], ['moldNo', 'moldName', 'name'])
  } catch (error) {
    toast.error(error.message || '加载模具失败')
  }
}

async function loadParts() {
  try {
    const res = await repairApi.listParts({ pageNum: 1, pageSize: 200, moldId: form.moldId, projectId: form.projectId })
    partOptions.value = normalizeOptionRows(res, ['id', 'partId'], ['partNo', 'partName', 'name'])
  } catch (error) {
    toast.error(error.message || '加载零件失败')
  }
}

async function loadUsers() {
  try {
    const res = await repairApi.listUsers({ pageNum: 1, pageSize: 200, deptId: form.responsibleDeptId })
    userOptions.value = normalizeOptionRows(res, ['userId', 'id'], ['nickName', 'userName', 'name'])
  } catch (error) {
    toast.error(error.message || '加载用户失败')
  }
}

function handleTargetLevelChange() {
  if (Number(form.targetLevel) === 1) {
    form.moldId = ''
    form.partId = ''
  }
  if (Number(form.targetLevel) === 2) form.partId = ''
}

async function handleProjectChange() {
  form.moldId = ''
  form.partId = ''
  moldOptions.value = []
  partOptions.value = []
  if (form.projectId) await loadMolds()
}

async function handleMoldChange() {
  form.partId = ''
  partOptions.value = []
  if (form.moldId) await loadParts()
}

async function handleDeptChange() {
  form.responsibleUserId = ''
  userOptions.value = []
  if (form.responsibleDeptId) await loadUsers()
}

function validateForm() {
  if (!form.targetLevel) return '请选择对象层级'
  if (!form.abnormalStage) return '请选择异常环节'
  if (!form.abnormalDesc || !form.abnormalDesc.trim()) return '请输入异常描述'
  return ''
}

function buildPayload() {
  const payload = { ...form }
  ;['projectId', 'moldId', 'partId', 'responsibleDeptId', 'responsibleUserId', 'id'].forEach((key) => {
    payload[key] = payload[key] === '' ? undefined : payload[key]
  })
  delete payload.flowType
  delete payload.flow_type
  return payload
}

async function resolveStandardRepairByNo(repairNo, allowQuality = false) {
  const params = {
    pageNum: 1,
    pageSize: 20,
    repairNo,
  }
  if (!allowQuality) params.excludeFlowType = REPAIR_ENTRY_TYPE.QUALITY
  const response = await repairApi.list(params)
  const matches = normalizeRows(response)
    .map((item) => normalizeOrder(item))
    .filter((item) => String(item.repairNo || '') === String(repairNo))
  if (matches.length !== 1) {
    toast.error(matches.length ? '整修单号不唯一，请从列表中选择' : `未找到整修单 ${repairNo}`)
    return null
  }
  return matches[0]
}

async function submitForm() {
  const message = validateForm()
  if (message) {
    toast.warning(message)
    return
  }
  saving.value = true
  try {
    if (form.id) {
      await repairApi.update(buildPayload())
      toast.success('整修单已更新')
    } else {
      await repairApi.create(buildPayload())
      toast.success('整修单已新增')
    }
    closeForm()
    reload()
  } catch (error) {
    toast.error(error.message || '保存失败')
  } finally {
    saving.value = false
  }
}

function confirmDelete(row) {
  uni.showModal({
    title: '删除确认',
    content: `确认删除 ${displayText(row.repairNo, '该整修单')} 吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (res.confirm) await deleteByIds([row.id])
    }
  })
}

function confirmBatchDelete() {
  uni.showModal({
    title: '批量删除',
    content: `确认删除选中的 ${selectedIds.value.length} 张整修单吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (res.confirm) await deleteByIds(selectedIds.value)
    }
  })
}

async function deleteByIds(ids) {
  try {
    await repairApi.delete(ids.join(','))
    toast.success('删除成功')
    selectedIds.value = []
    reload()
  } catch (error) {
    toast.error(error.message || '删除失败')
  }
}

onLoad(async (options = {}) => {
  initialized.value = await authGuard(ACCESS_PERMISSIONS)
  if (initialized.value) {
    reload()
    if (String(options.create || '') === '1') {
      const source = {
        targetLevel: options.targetLevel,
        projectId: options.projectId,
        moldId: options.moldId,
        partId: options.partId,
        abnormalStage: options.abnormalStage,
        abnormalDesc: options.abnormalDesc,
        priority: options.priority,
        repairLevel: options.repairLevel
      }
      setTimeout(() => openForm(source), 120)
      return
    }
    const directId = options.repairId || options.repair_order_id || options.id
    const directNo = options.repairNo || options.repair_no || options.businessNo
    const directBusinessType = options.businessType || options.business_type
    await nextTick()
    if (directId) await openDetail({ id: directId, repairNo: directNo || '' })
    else if (directNo) {
      try {
        const row = await resolveStandardRepairByNo(directNo, !directBusinessType)
        if (row) await openDetail(row)
      } catch (error) {
        toast.error(error.message || '按单号定位整修单失败')
      }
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
.repair-list { padding:18rpx 24rpx 0; }
.repair-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.repair-head { display:flex; align-items:center; }
.select-dot { width:42rpx; height:42rpx; margin:0 14rpx 0 0; padding:0; border-radius:50%; border:2rpx solid #cbd5e1; background:#fff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.select-dot.active { background:#2563eb; border-color:#2563eb; }
.repair-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#f5f3ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.repair-icon text { color:#7c3aed; font-size:25rpx; font-weight:900; }
.repair-main { flex:1; min-width:0; }
.repair-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.repair-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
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
.card-actions { margin-left:12rpx; display:flex; align-items:center; }
.mini-btn { min-width:82rpx; height:54rpx; margin:0 0 0 8rpx; padding:0 16rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.primary-soft-btn { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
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
.flow-line { position:relative; margin-top:18rpx; padding-left:32rpx; }
.flow-dot { position:absolute; left:0; top:8rpx; width:16rpx; height:16rpx; border-radius:50%; background:#2563eb; }
.flow-main { padding-bottom:16rpx; border-bottom:2rpx solid #eef2f7; }
.flow-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; }
.flow-time { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.flow-note { display:block; margin-top:8rpx; color:#475569; font-size:23rpx; line-height:1.45; }
.flow-panel { margin-top:18rpx; padding:20rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; }
.section-name { display:block; color:#0f172a; font-size:27rpx; font-weight:900; }
.flow-caption { display:block; margin-top:6rpx; color:#64748b; font-size:21rpx; font-weight:400; }
.closed-flag { padding:7rpx 12rpx; border-radius:10rpx; background:#fef2f2; color:#dc2626; font-size:21rpx; }
.flow-scroll { margin-top:18rpx; width:100%; white-space:nowrap; }
.flow-track { display:flex; align-items:center; width:max-content; padding-bottom:6rpx; }
.flow-step { display:flex; align-items:flex-start; width:270rpx; min-height:112rpx; padding:16rpx; border:2rpx solid #e2e8f0; border-radius:16rpx; box-sizing:border-box; background:#fff; white-space:normal; }
.step-number { width:50rpx; height:50rpx; flex-shrink:0; border-radius:50%; background:#f1f5f9; color:#94a3b8; text-align:center; line-height:50rpx; font-size:22rpx; font-weight:800; }
.step-body { min-width:0; margin-left:12rpx; }
.step-body text { display:block; color:#334155; font-size:24rpx; font-weight:800; }
.step-body text+text { margin-top:7rpx; color:#94a3b8; font-size:20rpx; line-height:1.35; font-weight:400; }
.flow-step.is-active { border-color:#2f7df6; background:#eff6ff; }
.flow-step.is-active .step-number,.flow-step.is-done .step-number { background:#2f7df6; color:#fff; }
.flow-step.is-done { border-color:#bfdbfe; }
.flow-step.is-closed { opacity:.65; }
.step-line { width:34rpx; height:2rpx; margin:0 8rpx; background:#dbe5f1; }
.step-line.active { background:#2f7df6; }
.records-section { padding-bottom:4rpx; }
.record-row { margin-top:14rpx; padding:16rpx; border:2rpx solid #edf2f7; border-radius:14rpx; background:#f8fafc; }
.record-head,.record-meta { display:flex; justify-content:space-between; gap:12rpx; }
.record-head text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.record-head text:last-child { color:#94a3b8; font-size:20rpx; }
.record-content { display:block; margin-top:10rpx; color:#475569; font-size:23rpx; line-height:1.45; white-space:pre-wrap; }
.record-meta { margin-top:12rpx; color:#64748b; font-size:21rpx; }
.record-attachment { display:block; margin-top:10rpx; color:#2563eb; font-size:21rpx; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
