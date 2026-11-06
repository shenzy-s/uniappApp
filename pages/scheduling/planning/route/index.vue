<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="workOrders"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="10"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      loading-more-no-more-text="没有更多工单"
      loading-more-default-text="上拉加载更多工单"
      @query="queryWorkOrders"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">排产管理 / 计划排产</text>
            <text class="page-title">工艺调整</text>
            <text class="page-subtitle">按工单查看当前工艺路线，支持替换、插入、删除和调整顺序</text>
          </view>
          <view :class="needsInit ? 'state-badge warning' : 'state-badge success'">
            <text>{{ needsInit ? '待初始化' : '可调整' }}</text>
          </view>
        </view>

        <view class="search-card">
          <uni-easyinput
            v-model="searchText"
            placeholder="搜索工单 / 模号 / 订单 / 零件"
            :input-border="false"
            :styles="inputStyles"
            @confirm="reloadList"
          />
          <button class="icon-btn" @click="reloadList">
            <uni-icons type="search" size="18" color="#2563eb" />
          </button>
        </view>

        <scroll-view scroll-x class="business-filter-scroll" :show-scrollbar="false">
          <view class="business-filters">
            <button
              v-for="option in workOrderBusinessTypeOptions"
              :key="option.value || 'all'"
              :class="selectedBusinessType === option.value ? 'business-filter active' : 'business-filter'"
              @click="changeBusinessType(option.value)"
            >
              {{ option.label }}
            </button>
          </view>
        </scroll-view>
      </view>

      <view v-if="needsInit" class="state-card">
        <uni-icons type="info" size="36" color="#f59e0b" />
        <text class="empty-title">还没有可用的工艺路线镜像数据</text>
        <text class="empty-desc">初始化后才能查看和调整工单路线</text>
        <button class="primary-btn state-action" :disabled="initLoading" @click="initializeRouteData">
          {{ initLoading ? '初始化中...' : '初始化路线数据' }}
        </button>
      </view>

      <view v-for="group in workOrderGroups" :key="group.key" class="work-order-group">
        <button class="work-order-group-head" @click="toggleWorkOrderGroup(group.key)">
          <text class="group-arrow">{{ isWorkOrderGroupExpanded(group.key) ? '▾' : '▸' }}</text>
          <text class="group-title">项目 {{ group.projectCode }} / 模具 {{ group.moldCode }}</text>
          <text class="group-count">{{ group.rows.length }} 个工单</text>
        </button>
        <view v-show="isWorkOrderGroupExpanded(group.key)" class="work-order-group-items">
          <view v-for="row in group.rows" :key="row.work_id" :class="row.work_id === selectedWorkId ? 'work-card active' : 'work-card'" @click="selectWorkOrder(row)">
            <view class="work-head">
              <view class="work-main">
                <text class="work-title">{{ displayText(row.order_id || row.work_id) }}</text>
                <text class="work-subtitle">订单 {{ displayText(row.order_id) }} / 模号 {{ displayText(row.mold_code) }}</text>
              </view>
              <view class="work-tags">
                <text :class="['business-tag', `business-${businessTypeColor(row)}`]">{{ businessTypeLabel(row) }}</text>
                <text :class="['material-tag', `material-${routeMaterialColor(row)}`]">{{ routeMaterialLabel(row) }}</text>
                <text>{{ Number(row.step_count || 0) }} 道</text>
                <text :class="Number(row.history_count || 0) ? 'gold' : ''">历史 {{ Number(row.history_count || 0) }}</text>
              </view>
            </view>
            <view class="work-meta">
              <view><text>零件</text><text>{{ displayText(row.product_id) }}</text></view>
              <view><text>数量</text><text>{{ formatQty(row.quantity) }}</text></view>
              <view><text>交期</text><text>{{ formatDate(row.required_delivery_date) }}</text></view>
            </view>
            <text class="work-last">最近调整：{{ formatDateTime(row.latest_modify_time) }}</text>
            <view v-if="row.work_id === selectedWorkId && detail" class="detail-section inline-detail-section" @click.stop>
          <view class="detail-card">
            <view class="section-head">
              <view>
                <text class="section-title">{{ displayText(detail.work_order?.product_id || detail.work_order?.work_id || selectedWorkId) }}</text>
                <text class="section-subtitle">{{ displayText(detail.item?.description, '当前工艺路线') }}</text>
              </view>
              <view class="section-actions">
                <text class="summary-pill">当前 {{ currentStepCount }} 道工序</text>
                <text class="summary-pill purple">备选工艺 {{ availableProcessCount }}</text>
                <text class="summary-pill muted">{{ preview ? '已预览' : '未预览' }}</text>
                <button class="mini-btn" @click.stop="openHistoryPopup">历史</button>
                <button class="mini-btn primary" @click.stop="openAdjustPopup">调整</button>
              </view>
            </view>

            <view class="info-grid">
              <view><text>订单</text><text>{{ displayText(detail.work_order?.order_id) }}</text></view>
              <view><text>模号</text><text>{{ displayText(detail.work_order?.sub_project_id || detail.work_order?.mold_code) }}</text></view>
              <view><text>零件</text><text>{{ displayText(detail.work_order?.product_id) }}</text></view>
              <view><text>数量</text><text>{{ formatQty(detail.work_order?.quantity) }}</text></view>
              <view><text>优先级</text><text>{{ displayText(detail.work_order?.priority) }}</text></view>
              <view><text>计划开工</text><text>{{ formatDateTime(detail.work_order?.planned_start_time) }}</text></view>
              <view><text>计划完工</text><text>{{ formatDateTime(detail.work_order?.planned_end_time) }}</text></view>
              <view><text>要求交期</text><text>{{ formatDate(detail.work_order?.required_delivery_date) }}</text></view>
              <view><text>精度等级</text><text>{{ displayText(detail.item?.precision_grade) }}</text></view>
              <view><text>材料硬度</text><text>{{ displayText(detail.item?.material_hardness) }}</text></view>
              <view><text>加工余量</text><text>{{ displayText(detail.item?.machining_allowance) }}</text></view>
              <view><text>工艺模板</text><text>{{ displayText(detail.item?.process_id) }}</text></view>
            </view>

            <view class="route-list">
              <view v-for="step in detail.steps || []" :key="step.operation_id" class="step-row">
                <view class="step-index">{{ step.sequence || '-' }}</view>
                <view class="step-main">
                  <view class="step-head">
                    <text>{{ step.process_label || step.display_name || '-' }}</text>
                    <text :class="['status-chip', statusClass(step)]">{{ stepStatusLabel(step) }}</text>
                  </view>
                  <text class="step-sub">{{ displayText(step.operation_id) }}</text>
                  <view class="step-meta">
                    <text>{{ displayText(step.process_type) }}</text>
                    <text>{{ formatHours(step.duration_hours) }}h</text>
                    <text>{{ formatMachineList(step.candidate_machine_ids) }}</text>
                  </view>
                  <text class="step-time">{{ formatDateTime(step.planned_start) }} ~ {{ formatDateTime(step.planned_end) }}</text>
                </view>
              </view>
              <view v-if="!detail.steps?.length" class="inline-empty">暂无工艺路线</view>
            </view>
          </view>

          <view class="adjust-detail-grid">
            <view class="adjust-detail-card">
              <view class="panel-title-row">
                <text class="panel-title">调整动作</text>
              </view>
              <view class="tip-box">
                <uni-icons type="info-filled" size="16" color="#2563eb" />
                <text>{{ actionHint }}</text>
              </view>

              <text class="field-label">调整类型</text>
              <view class="action-tabs detail-tabs">
                <button
                  v-for="item in actionOptions"
                  :key="'detail-' + item.value"
                  :class="actionForm.action === item.value ? 'action-tab active' : 'action-tab'"
                  @click.stop="changeAction(item.value)"
                >
                  {{ item.text }}
                </button>
              </view>

              <template v-if="requiresOperation">
                <text class="field-label">当前工序</text>
                <uni-data-select
                  v-model="actionForm.operation_id"
                  :localdata="stepOptions"
                  placeholder="请选择要调整的工序"
                />
              </template>

              <template v-if="requiresProcessType">
                <text class="field-label">目标工艺</text>
                <uni-data-select
                  v-model="actionForm.new_process_type"
                  :localdata="processOptions"
                  placeholder="请选择新的工艺类型"
                />
              </template>

              <template v-if="requiresTargetIndex">
                <text class="field-label">目标序号</text>
                <uni-number-box v-model="actionForm.target_index" :min="1" :max="maxTargetIndex" />
              </template>

              <text class="field-label">调整原因</text>
              <textarea
                v-model="actionForm.reason"
                class="reason-input"
                maxlength="200"
                placeholder="例如：交期压缩、设备不可用、工艺切换试验"
              />

              <view class="detail-actions">
                <button class="primary-btn" :disabled="previewLoading" @click.stop="previewAdjustment">
                  {{ previewLoading ? '预览中...' : '先预览' }}
                </button>
                <button class="primary-btn danger" :disabled="applyLoading" @click.stop="applyAdjustment">
                  {{ applyLoading ? '应用中...' : '应用调整' }}
                </button>
                <button class="secondary-btn" @click.stop="resetActionForm">重置表单</button>
              </view>
            </view>

            <view class="adjust-detail-card preview-detail-card">
              <view class="panel-title-row">
                <text class="panel-title">预览结果</text>
              </view>
              <view v-if="preview" class="preview-card inline-preview">
                <view class="preview-metrics">
                  <view><text>调整前</text><text>{{ formatHours(preview.original_total_hours) }}h</text></view>
                  <view><text>预览后</text><text>{{ formatHours(preview.preview_total_hours) }}h</text></view>
                  <view><text>变化</text><text>{{ formatSignedHours(preview.hours_diff) }}h</text></view>
                </view>
                <view v-if="preview.errors?.length" class="preview-errors">
                  <text v-for="item in preview.errors" :key="item.message">{{ item.message }}</text>
                </view>
                <view v-if="preview.effects?.length" class="effect-list">
                  <text v-for="item in preview.effects" :key="effectKey(item)" class="effect-item">{{ effectText(item) }}</text>
                </view>
                <view v-if="preview.route_steps?.length" class="preview-route-list">
                  <view v-for="step in preview.route_steps" :key="'preview-' + step.operation_id" class="preview-step">
                    <text>{{ step.sequence || '-' }}. {{ step.process_label || step.display_name || step.operation_id }}</text>
                    <text>{{ formatDateTime(step.planned_start) }} ~ {{ formatDateTime(step.planned_end) }}</text>
                  </view>
                </view>
              </view>
              <view v-else class="preview-empty">
                <uni-icons type="info" size="40" color="#cbd5e1" />
                <text>先执行一次预览，确认影响后再应用</text>
              </view>
            </view>
          </view>
        </view>
        <view v-else-if="row.work_id === selectedWorkId && detailLoading" class="detail-loading" @click.stop>
          <uni-icons type="spinner-cycle" size="24" color="#2563eb" />
          <text>正在加载工艺路线详情...</text>
            </view>
          </view>
        </view>
      </view>

      <view v-if="!needsInit && initialized && !workOrders.length" class="state-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无匹配工单</text>
        <text class="empty-desc">请调整搜索条件或刷新列表</text>
      </view>
      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="adjustPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">调整动作</text>
            <text class="popup-subtitle">{{ displayText(selectedWorkId) }}</text>
          </view>
          <button class="popup-close" @click="closeAdjustPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view class="form-section">
          <text class="field-label">调整类型</text>
          <view class="action-tabs">
            <button
              v-for="item in actionOptions"
              :key="item.value"
              :class="actionForm.action === item.value ? 'action-tab active' : 'action-tab'"
              @click="changeAction(item.value)"
            >
              {{ item.text }}
            </button>
          </view>
          <text class="form-hint">{{ actionHint }}</text>

          <template v-if="requiresOperation">
            <text class="field-label">当前工序</text>
            <uni-data-select
              v-model="actionForm.operation_id"
              :localdata="stepOptions"
              placeholder="请选择要调整的工序"
            />
          </template>

          <template v-if="requiresProcessType">
            <text class="field-label">目标工艺</text>
            <uni-data-select
              v-model="actionForm.new_process_type"
              :localdata="processOptions"
              placeholder="请选择新的工艺类型"
            />
          </template>

          <template v-if="requiresTargetIndex">
            <text class="field-label">目标序号</text>
            <uni-number-box v-model="actionForm.target_index" :min="1" :max="maxTargetIndex" />
          </template>

          <text class="field-label">调整原因</text>
          <textarea v-model="actionForm.reason" class="reason-input" maxlength="200" placeholder="例如：交期压缩、设备不可用、工艺切换试验" />

          <view v-if="preview" class="preview-card">
            <view class="preview-metrics">
              <view><text>调整前</text><text>{{ formatHours(preview.original_total_hours) }}h</text></view>
              <view><text>预览后</text><text>{{ formatHours(preview.preview_total_hours) }}h</text></view>
              <view><text>变化</text><text>{{ formatSignedHours(preview.hours_diff) }}h</text></view>
            </view>
            <view v-if="preview.errors?.length" class="preview-errors">
              <text v-for="item in preview.errors" :key="item.message">{{ item.message }}</text>
            </view>
          </view>

          <view class="popup-actions">
            <button class="secondary-btn" :disabled="previewLoading" @click="previewAdjustment">{{ previewLoading ? '预览中...' : '先预览' }}</button>
            <button class="primary-btn danger" :disabled="applyLoading" @click="applyAdjustment">{{ applyLoading ? '应用中...' : '应用调整' }}</button>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="historyPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel history-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">调整历史</text>
            <text class="popup-subtitle">{{ historyRows.length }} 条记录</text>
          </view>
          <button class="popup-close" @click="closeHistoryPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view v-for="item in historyRows" :key="item.log_id" class="history-row">
          <view class="history-head">
            <text>{{ modifyTypeLabel(item.modify_type) }}</text>
            <text>{{ formatDateTime(item.modify_time) }}</text>
          </view>
          <text class="history-sub">{{ displayText(item.operation_id) }}</text>
          <text class="history-change">{{ emptyAsDash(item.old_value) }} -> {{ emptyAsDash(item.new_value) }}</text>
          <text class="history-reason">{{ displayText(item.modify_reason, '暂无原因') }}</text>
          <view class="history-actions">
            <button class="mini-btn" :disabled="Boolean(item.undone_at)" @click="undoHistory(item)">
              {{ item.undone_at ? '已撤销' : '撤销' }}
            </button>
            <button class="mini-btn danger" @click="deleteHistory(item)">删除</button>
          </view>
        </view>
        <view v-if="!historyRows.length" class="inline-empty">暂无调整历史</view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { STORAGE_KEY_USER_INFO } from '../../constants/app'
import { routeAdjustmentApi } from '../../api/scheduling/routeAdjustment'
import { useToast } from '../../hooks/useToast'
import { authGuard } from '../../router/guard'

const paging = ref(null)
const adjustPopup = ref(null)
const historyPopup = ref(null)
const toast = useToast()

const initialized = ref(false)
const initLoading = ref(false)
const detailLoading = ref(false)
const previewLoading = ref(false)
const applyLoading = ref(false)
const needsInit = ref(false)
const searchText = ref('')
const workbenchOrder = ref('')
const workbenchPart = ref('')
onLoad((params) => {
  workbenchOrder.value = String(params?.orderNo || '').trim()
  workbenchPart.value = String(params?.partNo || '').trim()
})
const workOrders = ref([])
const selectedBusinessType = ref('')
const expandedWorkOrderGroups = ref(new Set())
const selectedWorkId = ref('')
const selectedOrderId = ref('')
const detail = ref(null)
const historyRows = ref([])
const preview = ref(null)

const workOrderBusinessTypeOptions = [
  { value: '', label: '全部' },
  { value: 'new_mold', label: '新模' },
  { value: 'repair_modify', label: '修模改模' },
  { value: 'urgent_order', label: '紧急插单' },
]

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderRadius: '16rpx',
  color: '#0f172a',
}

const actionOptions = [
  { text: '替换', value: 'replace' },
  { text: '插入', value: 'insert' },
  { text: '删除', value: 'delete' },
  { text: '移动', value: 'move' },
]

const actionForm = reactive({
  action: 'replace',
  operation_id: '',
  new_process_type: '',
  target_index: 1,
  reason: '',
})

const requiresOperation = computed(() => ['replace', 'delete', 'move'].includes(actionForm.action))
const requiresProcessType = computed(() => ['replace', 'insert'].includes(actionForm.action))
const requiresTargetIndex = computed(() => ['insert', 'move'].includes(actionForm.action))
const maxTargetIndex = computed(() => {
  const count = detail.value?.steps?.length || 0
  return actionForm.action === 'insert' ? Math.max(count + 1, 1) : Math.max(count, 1)
})
const stepOptions = computed(() => (detail.value?.steps || []).map((step) => ({
  text: `${step.sequence || '-'} ${step.process_label || step.display_name || step.operation_id || '-'}`,
  value: step.operation_id,
})))
const processOptions = computed(() => (detail.value?.available_processes || []).map((item) => ({
  text: `${item.value || ''} ${item.label || ''}`.trim(),
  value: item.value,
})))
const currentStepCount = computed(() => detail.value?.steps?.length || 0)
const availableProcessCount = computed(() => detail.value?.available_processes?.length || 0)
const workOrderGroups = computed(() => {
  const groups = new Map()
  for (const row of workOrders.value) {
    const projectCode = String(row.project_code || row.project_no || '未设置项目号').trim() || '未设置项目号'
    const moldCode = String(row.mold_code || row.mold_no || '未设置模具号').trim() || '未设置模具号'
    const key = `${projectCode}::${moldCode}`
    if (!groups.has(key)) groups.set(key, { key, projectCode, moldCode, rows: [] })
    groups.get(key).rows.push(row)
  }
  return [...groups.values()]
})
const actionHint = computed(() => ({
  replace: '替换当前工序的工艺类型，系统会重新预测工时和设备能力。',
  insert: '插入一条新工序，目标序号按 1 开始计数。',
  delete: '删除所选工序，并清理对应路线、资源和排程记录。',
  move: '只调整工序顺序，不替换工艺类型。',
}[actionForm.action] || ''))

watch(
  () => [actionForm.action, actionForm.operation_id, actionForm.new_process_type, actionForm.target_index, actionForm.reason],
  () => {
    preview.value = null
  }
)

function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}
function emptyAsDash(value) {
  return value === undefined || value === null || value === '' ? '-' : value
}
function formatDate(value) {
  if (!value) return '-'
  return String(value).slice(0, 10)
}
function formatDateTime(value) {
  if (!value) return '-'
  const text = String(value).replace('T', ' ')
  return text.length > 16 ? text.slice(0, 16) : text
}
function formatQty(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '-'
  return Number.isInteger(number) ? String(number) : number.toFixed(2)
}
function formatHours(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(2) : '-'
}
function formatSignedHours(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '-'
  return `${number > 0 ? '+' : ''}${number.toFixed(2)}`
}
function formatMachineList(machineIds) {
  return Array.isArray(machineIds) && machineIds.length ? machineIds.join('、') : '-'
}
function resolveBusinessType(row) {
  const sourceType = String(row?.source_type || row?.source || '').trim().toLowerCase()
  if (['urgent_order', 'urgent', 'urgent_insert'].includes(sourceType)) return 'urgent_order'
  const moldBusinessType = String(row?.mold_business_type || '').trim().toLowerCase()
  return ['new_mold', 'repair_modify'].includes(moldBusinessType) ? moldBusinessType : ''
}
function businessTypeLabel(row) {
  const type = resolveBusinessType(row)
  return workOrderBusinessTypeOptions.find((item) => item.value === type)?.label || '未分类'
}
function businessTypeColor(row) {
  return {
    urgent_order: 'urgent',
    repair_modify: 'repair',
    new_mold: 'new',
  }[resolveBusinessType(row)] || 'default'
}
function routeMaterialLabel(record) {
  return String(record?.route_material_label || record?.material_label || '独料板').trim() || '独料板'
}
function routeMaterialColor(record) {
  const kind = String(record?.material_kind || '').trim()
  const scope = String(record?.route_scope || '').trim()
  if (kind === 'shared_parent') return 'purple'
  if (kind === 'shared_child' && scope === 'post_split') return 'orange'
  if (kind === 'shared_child') return 'default'
  return 'green'
}
function isWorkOrderGroupExpanded(key) {
  return expandedWorkOrderGroups.value.size === 0 || expandedWorkOrderGroups.value.has(key)
}
function toggleWorkOrderGroup(key) {
  const next = new Set(expandedWorkOrderGroups.value)
  if (next.size === 0) workOrderGroups.value.forEach((group) => next.add(group.key))
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedWorkOrderGroups.value = next
}
function changeBusinessType(value) {
  selectedBusinessType.value = value
  expandedWorkOrderGroups.value = new Set()
  selectedWorkId.value = ''
  selectedOrderId.value = ''
  detail.value = null
  historyRows.value = []
  preview.value = null
  reloadList()
}
function effectKey(item = {}) {
  return [item.type, item.operation_id, item.message, item.field].map(displayText).join('-')
}
function effectText(item = {}) {
  return displayText(item.message || item.description || item.operation_id || item.type)
}
function stepStatusKey(step) {
  const status = String(step?.business_status || '').trim().toLowerCase()
  if (status) return status
  if (step?.completed) return 'completed'
  if (step?.started) return 'running'
  return 'pending'
}
function stepStatusLabel(step) {
  return {
    pending: '待排产',
    proposed: '待排产',
    approved: '待确认',
    scheduled: '已排未开工',
    confirmed: '执行中',
    running: '执行中',
    paused: '已暂停',
    outsourced: '已外协',
    sendback: '已退回',
    canceled: '已取消',
    completed: '已完成',
    closed: '已关闭',
  }[stepStatusKey(step)] || stepStatusKey(step)
}
function statusClass(step) {
  const status = stepStatusKey(step)
  if (['completed', 'closed'].includes(status)) return 'success'
  if (['approved', 'scheduled', 'confirmed', 'running'].includes(status)) return 'processing'
  if (['paused', 'outsourced', 'sendback'].includes(status)) return 'warning'
  if (status === 'canceled') return 'danger'
  return 'default'
}
function modifyTypeLabel(type) {
  return {
    process_change: '工艺替换',
    route_insert: '工序插入',
    route_delete: '工序删除',
    route_move: '顺序调整',
  }[type] || displayText(type)
}
function currentUsername() {
  const user = uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}
  return user.userName || user.username || user.nickName || user.name || ''
}
function normalizePreview(data = {}) {
  return {
    ...data,
    effects: Array.isArray(data.effects) ? data.effects : [],
    errors: Array.isArray(data.errors) ? data.errors : [],
    route_steps: Array.isArray(data.route_steps) ? data.route_steps : [],
  }
}
function resetActionForm() {
  actionForm.action = 'replace'
  actionForm.reason = ''
  actionForm.operation_id = detail.value?.steps?.[0]?.operation_id || ''
  const currentType = detail.value?.steps?.[0]?.process_type
  actionForm.new_process_type = processOptions.value.find((item) => item.value !== currentType)?.value || processOptions.value[0]?.value || ''
  actionForm.target_index = Math.max((detail.value?.steps?.length || 0) + 1, 1)
  preview.value = null
}
function changeAction(action) {
  actionForm.action = action
  if (!requiresOperation.value) actionForm.operation_id = ''
  if (requiresOperation.value && !actionForm.operation_id) actionForm.operation_id = detail.value?.steps?.[0]?.operation_id || ''
  if (!requiresProcessType.value) actionForm.new_process_type = ''
  if (requiresProcessType.value && !actionForm.new_process_type) actionForm.new_process_type = processOptions.value[0]?.value || ''
  if (action === 'insert') actionForm.target_index = Math.max((detail.value?.steps?.length || 0) + 1, 1)
  if (action === 'move') actionForm.target_index = 1
}
function buildPayload(requireReason = false) {
  if (!selectedWorkId.value) throw new Error('请先选择工单')
  const reason = String(actionForm.reason || '').trim()
  if (requireReason && !reason) throw new Error('应用调整前请填写调整原因')
  if (requiresOperation.value && !actionForm.operation_id) throw new Error('请选择当前工序')
  if (requiresProcessType.value && !actionForm.new_process_type) throw new Error('请选择目标工艺')
  if (requiresTargetIndex.value && (!Number.isInteger(Number(actionForm.target_index)) || Number(actionForm.target_index) < 1)) {
    throw new Error('目标序号必须大于等于 1')
  }
  const action = {
    action: actionForm.action,
    reason,
  }
  if (selectedOrderId.value) action.order_id = selectedOrderId.value
  if (requiresOperation.value) action.operation_id = actionForm.operation_id
  if (requiresProcessType.value) action.new_process_type = actionForm.new_process_type
  if (requiresTargetIndex.value) action.target_index = Number(actionForm.target_index)
  return {
    work_id: selectedWorkId.value,
    order_id: selectedOrderId.value || undefined,
    actions: [action],
    reason,
    requested_by: currentUsername(),
  }
}
async function queryWorkOrders(pageNo = 1, pageSize = 10) {
  const response = await routeAdjustmentApi.workOrders({
    page: pageNo,
    page_size: pageSize,
    q: searchText.value.trim(),
    orders: workbenchOrder.value || undefined,
    part_no: workbenchPart.value || undefined,
    business_type: selectedBusinessType.value || undefined,
  })
  needsInit.value = Boolean(response.data?.needs_init)
  initialized.value = true
  const rows = Array.isArray(response.data?.rows) ? response.data.rows : []
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(rows, Number(response.data?.total || rows.length))
  } else {
    paging.value?.complete?.(rows)
  }
  if (!selectedWorkId.value && rows.length && !needsInit.value) {
    selectWorkOrder(rows[0])
  }
}
function reloadList() {
  nextTick(() => paging.value?.reload?.())
}
async function initializeRouteData() {
  initLoading.value = true
  const response = await routeAdjustmentApi.init({ batch_size: 200 })
  initLoading.value = false
  if (response.code === 200) {
    toast.showSuccessToast(response.data?.message || '初始化完成')
    reloadList()
  } else {
    toast.showToast(response.msg || '初始化失败')
  }
}
async function selectWorkOrder(row) {
  if (!row?.work_id) return
  if (row.work_id === selectedWorkId.value && detail.value && !detailLoading.value) return
  selectedWorkId.value = row.work_id
  selectedOrderId.value = row.order_id || ''
  detail.value = null
  preview.value = null
  detailLoading.value = true
  const response = await routeAdjustmentApi.detail({
    work_id: row.work_id,
    order_id: row.order_id || undefined,
  })
  detailLoading.value = false
  if (response.code !== 200) {
    toast.showToast(response.msg || '加载工艺路线失败')
    return
  }
  detail.value = response.data || null
  historyRows.value = Array.isArray(response.data?.history) ? response.data.history : []
  resetActionForm()
}
async function refreshDetail() {
  const row = { work_id: selectedWorkId.value, order_id: selectedOrderId.value }
  if (row.work_id) await selectWorkOrder(row)
}
function openAdjustPopup() {
  if (!detail.value) return
  adjustPopup.value?.open?.('bottom')
}
function closeAdjustPopup() {
  adjustPopup.value?.close?.()
}
function openHistoryPopup() {
  historyPopup.value?.open?.('bottom')
}
function closeHistoryPopup() {
  historyPopup.value?.close?.()
}
async function previewAdjustment() {
  try {
    previewLoading.value = true
    const response = await routeAdjustmentApi.preview(buildPayload(false))
    preview.value = normalizePreview(response.data)
    if (response.code !== 200 || preview.value.errors.length) {
      toast.showToast(preview.value.errors[0]?.message || response.msg || '预览失败')
    }
  } catch (error) {
    toast.showToast(error.message || '预览失败')
  } finally {
    previewLoading.value = false
  }
}
async function applyAdjustment() {
  let payload
  try {
    payload = buildPayload(true)
  } catch (error) {
    toast.showToast(error.message)
    return
  }
  if (!preview.value?.success) {
    await previewAdjustment()
    if (!preview.value?.success) return
  }
  uni.showModal({
    title: '确认应用调整',
    content: '这会直接改写工序、资源和排程相关数据，确认继续？',
    confirmText: '应用',
    success: async (res) => {
      if (!res.confirm) return
      applyLoading.value = true
      const response = await routeAdjustmentApi.apply(payload)
      applyLoading.value = false
      if (response.code !== 200 || response.data?.success !== true) {
        toast.showToast(response.data?.preview?.errors?.[0]?.message || response.data?.message || response.msg || '应用失败')
        return
      }
      toast.showSuccessToast(`调整已应用，重排 ${response.data?.rescheduled_count || 0} 道工序`)
      detail.value = response.data?.detail || detail.value
      historyRows.value = Array.isArray(response.data?.detail?.history) ? response.data.detail.history : historyRows.value
      closeAdjustPopup()
      resetActionForm()
      reloadList()
    },
  })
}
async function undoHistory(row) {
  if (!row?.log_id || row.undone_at) return
  uni.showModal({
    title: '确认撤销',
    content: '会按这条历史所在批次回滚，并重新刷新工艺路线。',
    confirmText: '撤销',
    success: async (res) => {
      if (!res.confirm) return
      const response = await routeAdjustmentApi.undoHistory({ work_id: selectedWorkId.value, log_id: row.log_id })
      if (response.code !== 200) {
        toast.showToast(response.msg || '撤销失败')
        return
      }
      toast.showSuccessToast('已撤销')
      await refreshDetail()
      reloadList()
    },
  })
}
async function deleteHistory(row) {
  if (!row?.log_id) return
  uni.showModal({
    title: '确认删除',
    content: '这只会删除历史记录，不会撤销已应用的调整。',
    confirmText: '删除',
    success: async (res) => {
      if (!res.confirm) return
      const response = await routeAdjustmentApi.deleteHistory({ work_id: selectedWorkId.value, log_ids: [row.log_id] })
      if (response.code !== 200) {
        toast.showToast(response.msg || '删除失败')
        return
      }
      historyRows.value = Array.isArray(response.data?.rows) ? response.data.rows : []
      toast.showSuccessToast('已删除')
      reloadList()
    },
  })
}

onMounted(async () => {
  initialized.value = workbenchOrder.value
    ? await authGuard([], ['admin', 'mold_manager', 'production_leader'])
    : await authGuard(['scheduling:routeAdjustment:list', 'scheduling:smart:list', 'scheduling:preplan:query'])
  if (initialized.value) reloadList()
})
onShow(() => {
  if (initialized.value && !workOrders.value.length) reloadList()
})
</script>

<style scoped>
.page,.page-paging { min-height:100vh; background:#f4f7fb; box-sizing:border-box; }
.top-panel { padding:20rpx 24rpx 8rpx; }
.summary-card,.search-card,.work-card,.detail-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); box-sizing:border-box; }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.work-main,.step-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#2563eb; font-size:22rpx; font-weight:900; }
.page-title { display:block; margin-top:8rpx; color:#020617; font-size:38rpx; line-height:1.16; font-weight:900; }
.page-subtitle { display:block; margin-top:10rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.state-badge { min-width:96rpx; height:54rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; font-size:22rpx; font-weight:900; flex-shrink:0; }
.state-badge.success { background:#ecfdf5; color:#16a34a; }
.state-badge.warning { background:#fffbeb; color:#d97706; }
.search-card { margin-top:16rpx; padding:12rpx; display:flex; align-items:center; gap:10rpx; }
.business-filter-scroll { margin-top:12rpx; white-space:nowrap; }
.business-filters { display:flex; gap:8rpx; padding:0 2rpx; }
.business-filter { margin:0; min-width:112rpx; height:54rpx; padding:0 18rpx; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#fff; color:#475569; font-size:22rpx; font-weight:800; line-height:50rpx; white-space:nowrap; }
.business-filter.active { border-color:#2563eb; background:#2563eb; color:#fff; }
button::after { border:0; }
.icon-btn,.popup-close,.mini-btn,.primary-btn,.secondary-btn,.action-tab { margin:0; padding:0; border:0; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.icon-btn { width:62rpx; height:62rpx; border-radius:16rpx; background:#eff6ff; flex-shrink:0; }
.work-order-group { margin:16rpx 24rpx 0; }
.work-order-group-head { width:100%; min-height:58rpx; margin:0; padding:0 14rpx; display:flex; align-items:center; gap:8rpx; border:2rpx solid #bfdbfe; border-radius:14rpx; background:#eff6ff; color:#1e3a8a; text-align:left; box-sizing:border-box; }
.group-arrow { width:28rpx; color:#2563eb; font-size:23rpx; font-weight:900; text-align:center; }
.group-title { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:22rpx; font-weight:900; }
.group-count { flex-shrink:0; color:#2563eb; font-size:20rpx; font-weight:800; }
.work-order-group-items .work-card { margin:10rpx 0 0; }
.work-card { margin:16rpx 24rpx 0; padding:20rpx; }
.work-card.active { border-color:#2563eb; background:#f8fbff; }
.work-head,.section-head,.popup-head,.step-head,.history-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.section-head { flex-wrap:wrap; }
.work-title { display:block; color:#0f172a; font-size:29rpx; line-height:1.3; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.work-subtitle,.section-subtitle,.popup-subtitle { display:block; margin-top:7rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.work-tags { display:flex; flex-direction:column; align-items:flex-end; gap:8rpx; flex-shrink:0; }
.work-tags text { height:34rpx; padding:0 10rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; line-height:34rpx; font-weight:900; }
.work-tags text.gold { background:#fffbeb; color:#b45309; }
.work-tags text.business-tag.business-new { background:#ecfdf5; color:#16a34a; }
.work-tags text.business-tag.business-repair { background:#fff7ed; color:#c2410c; }
.work-tags text.business-tag.business-urgent { background:#fff1f2; color:#e11d48; }
.work-tags text.business-tag.business-default { background:#f1f5f9; color:#64748b; }
.work-tags text.material-tag.material-green { background:#ecfdf5; color:#16a34a; }
.work-tags text.material-tag.material-purple { background:#f5f3ff; color:#7c3aed; }
.work-tags text.material-tag.material-orange { background:#fff7ed; color:#c2410c; }
.work-tags text.material-tag.material-default { background:#f1f5f9; color:#64748b; }
.work-meta { margin-top:16rpx; display:grid; grid-template-columns:1.2fr .7fr .9fr; gap:10rpx; }
.work-meta view,.info-grid view { min-width:0; padding:12rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #eef2f7; box-sizing:border-box; }
.work-meta text:first-child,.info-grid text:first-child { display:block; color:#64748b; font-size:19rpx; font-weight:800; }
.work-meta text:last-child,.info-grid text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.work-last { display:block; margin-top:12rpx; color:#94a3b8; font-size:21rpx; }
.detail-loading { margin-top:18rpx; min-height:110rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10rpx; color:#2563eb; font-size:23rpx; font-weight:900; }
.state-card { margin:16rpx 24rpx 0; min-height:260rpx; padding:24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { display:block; margin-top:16rpx; color:#0f172a; font-size:29rpx; font-weight:900; }
.empty-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.state-action { margin-top:22rpx; width:260rpx; }
.detail-section { margin:18rpx 24rpx 0; }
.inline-detail-section { margin-left:0; margin-right:0; }
.detail-card { padding:20rpx; }
.section-title { display:block; color:#0f172a; font-size:30rpx; line-height:1.25; font-weight:900; }
.section-actions { display:flex; gap:10rpx; flex-wrap:wrap; justify-content:flex-end; flex-shrink:0; max-width:100%; }
.summary-pill { min-height:42rpx; padding:0 12rpx; border-radius:10rpx; border:2rpx solid #93c5fd; background:#eff6ff; color:#2563eb; font-size:20rpx; line-height:38rpx; font-weight:900; box-sizing:border-box; }
.summary-pill.purple { border-color:#ddd6fe; background:#f5f3ff; color:#7c3aed; }
.summary-pill.muted { border-color:#dbe5f1; background:#f8fafc; color:#475569; }
.mini-btn { min-width:88rpx; height:48rpx; padding:0 14rpx; border-radius:14rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; }
.mini-btn.primary { background:#2563eb; color:#fff; }
.mini-btn.danger { background:#fff1f2; color:#e11d48; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-top:18rpx; }
.route-list { margin-top:18rpx; }
.step-row { display:flex; gap:14rpx; padding:18rpx 0; border-bottom:2rpx solid #f1f5f9; }
.step-index { width:46rpx; height:46rpx; border-radius:50%; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:22rpx; font-weight:900; flex-shrink:0; }
.step-head text:first-child { flex:1; min-width:0; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-chip { height:34rpx; padding:0 10rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; font-size:19rpx; line-height:34rpx; font-weight:900; flex-shrink:0; }
.status-chip.processing { background:#eff6ff; color:#2563eb; }
.status-chip.success { background:#ecfdf5; color:#16a34a; }
.status-chip.warning { background:#fffbeb; color:#b45309; }
.status-chip.danger { background:#fff1f2; color:#e11d48; }
.step-sub,.step-time { display:block; margin-top:7rpx; color:#64748b; font-size:21rpx; line-height:1.35; word-break:break-all; }
.step-meta { margin-top:10rpx; display:flex; flex-wrap:wrap; gap:8rpx; }
.step-meta text { max-width:100%; height:32rpx; padding:0 10rpx; border-radius:999rpx; background:#f8fafc; color:#475569; border:2rpx solid #e2e8f0; font-size:19rpx; line-height:28rpx; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.inline-empty { margin-top:12rpx; padding:18rpx; border-radius:14rpx; background:#f8fafc; color:#64748b; font-size:22rpx; text-align:center; }
.adjust-detail-grid { margin-top:18rpx; display:flex; flex-direction:column; gap:18rpx; }
.adjust-detail-card { padding:20rpx; border-radius:20rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); box-sizing:border-box; }
.panel-title-row { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.panel-title { color:#0f172a; font-size:29rpx; line-height:1.3; font-weight:900; }
.tip-box { margin-top:18rpx; padding:16rpx; border-radius:14rpx; border:2rpx solid #93c5fd; background:#eff6ff; display:flex; align-items:flex-start; gap:10rpx; color:#1d4ed8; font-size:22rpx; line-height:1.45; box-sizing:border-box; }
.tip-box text { flex:1; min-width:0; }
.detail-tabs { margin-top:0; }
.detail-actions { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:22rpx; }
.detail-actions .secondary-btn { grid-column:1 / -1; }
.preview-detail-card { min-height:300rpx; }
.inline-preview { margin-top:16rpx; }
.effect-list { margin-top:12rpx; display:flex; flex-direction:column; gap:8rpx; }
.effect-item { padding:12rpx; border-radius:12rpx; background:#fff; border:2rpx solid #e2e8f0; color:#475569; font-size:21rpx; line-height:1.4; }
.preview-route-list { margin-top:12rpx; display:flex; flex-direction:column; gap:10rpx; }
.preview-step { padding:14rpx; border-radius:14rpx; background:#fff; border:2rpx solid #e2e8f0; }
.preview-step text:first-child { display:block; color:#0f172a; font-size:22rpx; font-weight:900; line-height:1.35; }
.preview-step text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:20rpx; line-height:1.35; }
.preview-empty { min-height:260rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:16rpx; color:#0f172a; text-align:center; }
.preview-empty text { max-width:520rpx; color:#0f172a; font-size:24rpx; line-height:1.45; }
.page-bottom-space { height:90rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; overflow:auto; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.25; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; flex-shrink:0; }
.form-section { margin-top:18rpx; }
.field-label { display:block; margin:18rpx 0 10rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.action-tabs { display:grid; grid-template-columns:repeat(4,1fr); gap:10rpx; }
.action-tab { height:58rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#475569; font-size:23rpx; font-weight:900; }
.action-tab.active { background:#2563eb; border-color:#2563eb; color:#fff; }
.form-hint { display:block; margin-top:12rpx; padding:14rpx; border-radius:14rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; line-height:1.45; }
.reason-input { width:100%; min-height:150rpx; padding:18rpx; border-radius:16rpx; border:2rpx solid #dbe5f1; background:#f8fafc; color:#0f172a; font-size:24rpx; line-height:1.5; box-sizing:border-box; }
.preview-card { margin-top:18rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #e2e8f0; }
.preview-metrics { display:grid; grid-template-columns:repeat(3,1fr); gap:10rpx; }
.preview-metrics view { min-width:0; padding:12rpx; border-radius:14rpx; background:#fff; }
.preview-metrics text:first-child { display:block; color:#64748b; font-size:19rpx; font-weight:800; }
.preview-metrics text:last-child { display:block; margin-top:6rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.preview-errors { margin-top:10rpx; color:#e11d48; font-size:22rpx; line-height:1.45; }
.preview-errors text { display:block; }
.popup-actions { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:22rpx; }
.primary-btn,.secondary-btn { height:72rpx; border-radius:16rpx; font-size:25rpx; font-weight:900; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-btn.danger { background:#e11d48; }
.secondary-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.history-panel { min-height:55vh; }
.history-row { margin-top:14rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #e2e8f0; }
.history-head text:first-child { color:#7c3aed; font-size:24rpx; font-weight:900; }
.history-head text:last-child { color:#64748b; font-size:20rpx; flex-shrink:0; }
.history-sub,.history-change,.history-reason { display:block; margin-top:8rpx; color:#475569; font-size:22rpx; line-height:1.4; word-break:break-all; }
.history-change { color:#0f172a; font-weight:900; }
.history-actions { display:flex; justify-content:flex-end; gap:10rpx; margin-top:12rpx; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
