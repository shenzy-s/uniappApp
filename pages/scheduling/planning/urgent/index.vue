<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="visibleOrders"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="12"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      loading-more-no-more-text="没有更多插单"
      loading-more-default-text="上拉加载更多插单"
      @query="queryOrders"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">排产管理 / 计划排产</text>
            <text class="page-title">紧急插单</text>
            <text class="page-subtitle">新建急单、评估插单影响并生成排产任务</text>
          </view>
          <button class="new-btn" @click="openAddPopup">新建</button>
        </view>

        <view class="stats-grid">
          <view><text>插单总数</text><text>{{ allOrders.length }}</text></view>
          <view><text>待评估</text><text>{{ pendingCount }}</text></view>
          <view><text>已排产</text><text>{{ scheduledCount }}</text></view>
          <view><text>平均影响</text><text>{{ avgImpact }}</text></view>
        </view>
      </view>

      <view v-if="insertTodos.length" class="order-card insert-todo-card">
        <text class="order-title">MoldPilot 特急件 · 待发起紧急插单</text>
        <view v-for="todo in insertTodos" :key="todo.id" class="insert-todo-row">
          <view class="order-main">
            <text class="order-title">{{ todo.moldNo || '未填写模具号' }}</text>
            <text class="order-subtitle">{{ todo.projectCode || '未关联项目' }}{{ todo.requiresProjectReplan ? ' · 需重排' : '' }}</text>
            <text v-if="todo.plannedCompletionDate" class="order-subtitle">计划完成：{{ formatDate(todo.plannedCompletionDate) }}</text>
          </view>
          <button class="mini-btn" :disabled="saving" @tap="openTodoInsert(todo)">发起插单</button>
        </view>
      </view>

      <view v-for="item in visibleOrders" :key="item.id || `${item.item}-${item.created_at}`" class="order-card" @click="openDetail(item)">
        <view class="order-head">
          <view class="order-main">
            <text class="order-title">#{{ displayText(item.id) }} {{ displayText(item.item, '未命名物料') }}</text>
            <text class="order-subtitle">{{ displayText(item.project_code, '未关联项目') }} / {{ displayText(item.mold_code, '未关联模具') }}</text>
          </view>
          <view class="badge-stack">
            <text :class="['priority-badge', `p${item.priority || 2}`]">P{{ item.priority || 2 }}</text>
            <text :class="['status-badge', statusClass(item.status)]">{{ statusLabel(item.status) }}</text>
          </view>
        </view>
        <view class="meta-grid">
          <view><text>数量</text><text>{{ displayText(item.quantity) }}</text></view>
          <view><text>交付日期</text><text>{{ formatDate(item.due) }}</text></view>
          <view><text>影响订单</text><text>{{ item.impact_orders ?? '-' }}</text></view>
        </view>
        <text class="reason-text">{{ displayText(item.reason, '暂无插单原因') }}</text>
        <view class="card-footer">
          <text>{{ formatDate(item.created_at) }}</text>
          <view class="card-actions" @click.stop>
            <button v-if="item.status === 'pending'" class="mini-btn" @click="evaluateOrder(item)">评估</button>
            <button v-if="item.status === 'evaluated'" class="mini-btn success" @click="scheduleOrder(item)">排产</button>
            <button class="mini-btn ghost" @click="openDetail(item)">详情</button>
          </view>
        </view>
      </view>

      <view v-if="loaded && !visibleOrders.length" class="state-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无紧急插单</text>
        <text class="empty-desc">点击右上角新建插单</text>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="addPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">新建紧急插单</text>
            <text class="popup-subtitle">填写物料、交付日期和工艺路线</text>
          </view>
          <button class="popup-close" @click="closeAddPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view class="form-section">
          <text class="group-title">基本属性</text>
          <view class="two-grid">
            <view class="field"><text>项目号</text><input v-model="form.project_code" placeholder="M250XXX" /></view>
            <view class="field"><text>模具号</text><input v-model="form.mold_code" :disabled="Boolean(todoNotificationId)" placeholder="M250XXX.P1" /></view>
          </view>
          <view class="two-grid">
            <view class="field"><text class="field-label required compact-label">零件/物料</text><input v-model="form.item" class="text-input" placeholder="零件名称" /></view>
            <view class="field"><text class="field-label compact-label">数量</text><input v-model.number="form.quantity" class="text-input" type="number" placeholder="1" /></view>
          </view>
          <view class="two-grid">
            <view class="field"><text class="field-label required compact-label">交付日期</text><uni-datetime-picker v-model="form.due" type="date" :clear-icon="true" /></view>
            <view class="field"><text>优先级</text><uni-data-select v-model="form.priority" :localdata="priorityOptions" /></view>
          </view>

          <text class="group-title">制造规格</text>
          <view class="two-grid">
            <view class="field"><text>零件类型</text><uni-data-select v-model="form.part_type" :localdata="partTypeOptions" @change="resetProcessRouteToTemplate" /></view>
            <view class="field"><text>材料硬度</text><input v-model="form.material_hardness" placeholder="如 45# / HRC50" /></view>
          </view>
          <view class="two-grid">
            <view class="field"><text>钢料</text><input v-model="form.steel_material" placeholder="如 S136 / 718H" /></view>
            <view class="field"><text>分类</text><input v-model="form.classification" placeholder="如 镶件 / 模仁 / 滑块" /></view>
          </view>
          <text class="field-label">尺寸</text>
          <view class="dimension-grid">
            <view class="field"><input v-model.number="form.dimension_x" class="text-input" type="digit" placeholder="X" /></view>
            <view class="field"><input v-model.number="form.dimension_y" class="text-input" type="digit" placeholder="Y" /></view>
            <view class="field"><input v-model.number="form.dimension_z" class="text-input" type="digit" placeholder="Z" /></view>
          </view>

          <view class="master-hint">
            <uni-icons type="info" size="18" color="#1677ff" />
            <text>项目号、模具号可填新编号；提交前会预检主数据，冲突会被拦截。钢料为空时会用零件/物料名称作为零件编码。</text>
          </view>

          <view class="route-head">
            <view class="route-title-row">
              <text class="group-title route-required">插单工序</text>
              <view class="route-actions">
                <button class="mini-btn ghost" @click="resetProcessRouteToTemplate">重置模板</button>
                <button class="mini-btn" @click="addProcessRow">新增工序</button>
              </view>
            </view>
            <text class="route-tip">切换零件类型会重置默认工序模板，可手动勾选或修改工时。</text>
          </view>
          <view v-for="(row, index) in form.process_route" :key="row.uid" class="process-card">
            <view class="process-head">
              <text>#{{ index + 1 }}</text>
              <view>
                <button class="tool-btn" :disabled="index === 0" @click="moveProcessRow(index, -1)">↑</button>
                <button class="tool-btn" :disabled="index === form.process_route.length - 1" @click="moveProcessRow(index, 1)">↓</button>
                <button class="tool-btn danger" @click="removeProcessRow(index)">删</button>
              </view>
            </view>
            <view class="two-grid">
              <view class="field"><text>工序类型</text><uni-data-select v-model="row.type" :localdata="processOptions" /></view>
              <view v-if="isOutsourceProcess(row.type)" class="field"><text>委外交期</text><uni-datetime-picker v-model="row.outsource_due_date" type="date" :clear-icon="true" /></view>
              <view v-else class="field"><text>机台/资源</text><uni-data-select v-model="row.target_resource_id" :localdata="machineSelectOptionsForProcess(row.type)" :clear="true" /></view>
            </view>
            <view class="two-grid">
              <view class="field"><text>工时(h)</text><input v-model.number="row.hours" type="digit" placeholder="3.00" /></view>
              <view class="field"><text>工序名称</text><input v-model="row.operation_name" placeholder="如 精铣A面 / 精铣B面" /></view>
            </view>
            <view class="field process-face-field"><text>面位</text><input v-model="row.face_name" placeholder="可填 A面 / B面" /></view>
          </view>

          <text class="field-label required">插单原因</text>
          <textarea v-model="form.reason" class="reason-input" maxlength="300" placeholder="请详细填写插单原因，以便评估影响" />

          <button class="submit-btn" :disabled="saving" @click="submitOrder">
            {{ saving ? '提交中...' : '提交紧急插单' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="impactPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel impact-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">插单影响评估</text>
            <text class="popup-subtitle">{{ impactRecord.item || '-' }}</text>
          </view>
          <button class="popup-close" @click="closeImpactPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view :class="['impact-banner', impactData.severity || 'low']">
          <text>{{ severityTitle(impactData.severity) }}</text>
          <text>{{ displayText(impactData.summary, '暂无影响评估') }}</text>
        </view>
        <view class="impact-grid">
          <view><text>受影响订单</text><text>{{ impactData.affected_orders || 0 }}</text></view>
          <view><text>预计延迟</text><text>{{ impactData.delayed_orders || 0 }}</text></view>
          <view><text>最大延迟</text><text>{{ impactData.max_delay_days || 0 }}天</text></view>
        </view>
        <view class="desc-box">
          <text>机台负荷变化</text>
          <text>{{ displayText(impactData.load_change) }}</text>
        </view>
        <view class="desc-box">
          <text>建议决策方案</text>
          <text>{{ displayText(impactData.suggestion) }}</text>
        </view>
        <button class="submit-btn" @click="confirmEvaluate">确认评估结果</button>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">插单详情 #{{ detailRecord.id || '-' }}</text>
            <text class="popup-subtitle">{{ displayText(detailRecord.item) }}</text>
          </view>
          <button class="popup-close" @click="closeDetailPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="detail-grid">
          <view><text>项目号</text><text>{{ displayText(detailRecord.project_code) }}</text></view>
          <view><text>模具号</text><text>{{ displayText(detailRecord.mold_code) }}</text></view>
          <view><text>数量</text><text>{{ displayText(detailRecord.quantity) }}</text></view>
          <view><text>交付日期</text><text>{{ formatDate(detailRecord.due) }}</text></view>
          <view><text>优先级</text><text>P{{ detailRecord.priority || 2 }}</text></view>
          <view><text>状态</text><text>{{ statusLabel(detailRecord.status) }}</text></view>
          <view><text>钢料</text><text>{{ displayText(detailRecord.steel_material) }}</text></view>
          <view><text>材料硬度</text><text>{{ displayText(detailRecord.material_hardness) }}</text></view>
          <view><text>尺寸</text><text>{{ dimensionText(detailRecord) }}</text></view>
        </view>
        <view class="desc-box">
          <text>插单原因</text>
          <text>{{ displayText(detailRecord.reason, '暂无原因') }}</text>
        </view>
        <view v-if="detailRecord.process_route?.length" class="timeline">
          <text class="timeline-title">工艺流程路线</text>
          <view v-for="(row, index) in detailRecord.process_route" :key="`${row.type}-${index}`" class="timeline-row">
            <text>{{ index + 1 }}</text>
            <view>
              <text>{{ processLabel(row.type) }}</text>
              <text>{{ displayText(row.operation_name, '未命名工序') }} {{ row.face_name ? `/${row.face_name}` : '' }} / {{ Number(row.hours || 0).toFixed(1) }}h</text>
            </view>
          </view>
        </view>
        <view v-if="detailRecord.db_mos?.length" class="timeline">
          <text class="timeline-title">已创建生产工单</text>
          <view v-for="mo in detailRecord.db_mos" :key="mo.reference || mo.operation" class="mo-row">
            <text>{{ displayText(mo.reference) }}</text>
            <text>{{ displayText(mo.operation) }} / {{ displayText(mo.machine) }}</text>
          </view>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { urgentOrderApi } from '../../api/scheduling/urgentOrder'
import { useToast } from '../../hooks/useToast'
import { authGuard } from '../../router/guard'

const paging = ref(null)
const addPopup = ref(null)
const impactPopup = ref(null)
const detailPopup = ref(null)
const toast = useToast()

const initialized = ref(false)
const loaded = ref(false)
const saving = ref(false)
const allOrders = ref([])
const insertTodos = ref([])
const todoNotificationId = ref(null)
const visibleOrders = ref([])
const impactData = ref({})
const impactRecord = ref({})
const detailRecord = ref({})
const machineOptions = ref([])
let routeSeed = 0

const priorityOptions = [
  { text: 'P1 - 最高', value: 1 },
  { text: 'P2 - 高', value: 2 },
  { text: 'P3 - 中', value: 3 },
]
const partTypeOptions = [
  { text: '默认', value: 'default' },
  { text: '模板', value: 'template' },
  { text: '标准件', value: 'standard' },
  { text: '成型件', value: 'formed' },
  { text: '滑动件', value: 'sliding' },
]
const processOptions = [
  { text: 'S / CNC开粗', value: 'S' },
  { text: 'SS / CNC精铣', value: 'SS' },
  { text: 'M / 大水磨', value: 'M' },
  { text: 'JM / 精磨', value: 'JM' },
  { text: 'CM / 粗磨', value: 'CM' },
  { text: 'YM / 小磨床', value: 'YM' },
  { text: 'WZ / 中丝', value: 'WZ' },
  { text: 'WE / 慢丝', value: 'WE' },
  { text: 'EDM / 放电加工', value: 'EDM' },
  { text: 'Z / 钻床', value: 'Z' },
  { text: 'DG / 攻牙', value: 'DG' },
  { text: 'PTR / 普通热处理', value: 'PTR' },
  { text: 'ZKR / 真空热处理', value: 'ZKR' },
]
function normalizeCapabilityProcessType(value) {
  const raw = String(value || '').trim().toUpperCase()
  if (!raw) return ''
  return raw.split(/[\s/／,，、|;；:：()（）-]+/).find(Boolean) || raw
}
function machineSupportsProcess(machine, processType) {
  const supported = (machine.supported_process_types || machine.supportedProcessTypes || machine.supported_process_labels || [])
  const values = (Array.isArray(supported) ? supported : String(supported).split(/[、,，/|]+/))
    .map(normalizeCapabilityProcessType)
    .filter(Boolean)
  const normalizedType = normalizeCapabilityProcessType(processType)
  return !normalizedType || !values.length || values.includes(normalizedType)
}
function machineOptionLabel(item = {}) {
  const displayName = String(item.display_name || item.equipment_display_name || item.equipment_number || item.name || item.resource_id || '').trim()
  const status = String(item.machine_status || item.resource_status || '').trim()
  const supported = item.supported_process_display
    || item.supportedProcessDisplay
    || (Array.isArray(item.supported_process_labels) ? item.supported_process_labels.join('、') : '')
    || (Array.isArray(item.supported_process_types) ? item.supported_process_types.join('、') : '')
  return [displayName, status, String(supported || '').trim()].filter(Boolean).join(' / ')
}
function machineSelectOptionsForProcess(processType) {
  return machineOptions.value
    .filter((item) => machineSupportsProcess(item, processType))
    .map((item) => ({
      text: machineOptionLabel(item),
      value: item.resource_id || item.value || item.name,
    }))
    .filter((item) => item.value)
}
const processTemplateMap = {
  template: [{ type: 'S', hours: 4 }, { type: 'M', hours: 2 }, { type: 'SS', hours: 6 }, { type: 'Z', hours: 0.5 }, { type: 'DG', hours: 0.3 }],
  standard: [{ type: 'S', hours: 2 }, { type: 'PTR', hours: 48 }, { type: 'JM', hours: 1.5 }],
  formed: [{ type: 'S', hours: 3 }, { type: 'SS', hours: 8 }, { type: 'EDM', hours: 5 }, { type: 'YM', hours: 1.5 }],
  sliding: [{ type: 'S', hours: 3 }, { type: 'SS', hours: 5 }, { type: 'WZ', hours: 6 }, { type: 'M', hours: 1.5 }],
  default: [{ type: 'S', hours: 3 }, { type: 'SS', hours: 5 }, { type: 'M', hours: 1.5 }],
}

const form = ref(defaultForm())

const pendingCount = computed(() => allOrders.value.filter((item) => item.status === 'pending').length)
const scheduledCount = computed(() => allOrders.value.filter((item) => item.status === 'scheduled').length)
const avgImpact = computed(() => {
  const rows = allOrders.value.filter((item) => item.impact_orders != null)
  if (!rows.length) return '0.0'
  return (rows.reduce((sum, item) => sum + Number(item.impact_orders || 0), 0) / rows.length).toFixed(1)
})

function defaultForm() {
  return {
    project_code: '',
    mold_code: '',
    item: '',
    quantity: 1,
    due: '',
    priority: 2,
    reason: '',
    steel_material: '',
    material_hardness: '',
    classification: '',
    dimension_x: '',
    dimension_y: '',
    dimension_z: '',
    part_type: 'default',
    process_route: buildProcessRoute('default'),
  }
}
function nextRouteId() {
  routeSeed += 1
  return `route-${routeSeed}`
}
function createProcessRow(row = {}) {
  return {
    uid: row.uid || nextRouteId(),
    type: String(row.type || 'S').trim().toUpperCase(),
    hours: Number(row.hours || 1),
    operation_name: String(row.operation_name || row.name || '').trim(),
    face_name: String(row.face_name || '').trim(),
    target_resource_id: String(row.target_resource_id || row.resource_id || '').trim(),
    outsource_due_date: row.outsource_due_date || '',
  }
}
function buildProcessRoute(type = 'default') {
  return (processTemplateMap[type] || processTemplateMap.default).map(createProcessRow)
}
function isOutsourceProcess(value) {
  return ['PTR', 'ZKR', 'SL', 'CSL', 'WW'].includes(String(value || '').trim().toUpperCase())
}
function buildSubmittedRoute(rows = []) {
  return rows.map((row, index) => ({
    type: String(row.type || '').trim().toUpperCase(),
    hours: Number(row.hours || 0),
    operation_name: String(row.operation_name || '').trim() || undefined,
    face_name: String(row.face_name || '').trim() || undefined,
    target_resource_id: String(row.target_resource_id || '').trim() || undefined,
    outsource_due_date: row.outsource_due_date || undefined,
    is_outsourced: isOutsourceProcess(row.type),
    candidate_resources: !isOutsourceProcess(row.type) && String(row.target_resource_id || '').trim()
      ? [String(row.target_resource_id).trim()]
      : [],
    sequence: (index + 1) * 10,
  }))
}
function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}
function formatDate(value) {
  if (!value) return '-'
  return String(value).slice(0, 10)
}
function statusLabel(status) {
  return { pending: '待评估', evaluated: '已评估', scheduled: '已排产', canceled: '已取消' }[status] || displayText(status)
}
function statusClass(status) {
  return { pending: 'warning', evaluated: 'processing', scheduled: 'success', canceled: 'default' }[status] || 'default'
}
function processLabel(value) {
  return processOptions.find((item) => item.value === String(value || '').toUpperCase())?.text || displayText(value)
}
function dimensionText(row = {}) {
  const values = [row.dimension_x, row.dimension_y, row.dimension_z].filter((value) => value !== undefined && value !== null && value !== '')
  return values.length ? values.join(' x ') : '-'
}
function severityTitle(value) {
  return { high: '高风险插单', medium: '中等影响', low: '低风险插单' }[value] || '插单评估'
}
async function loadInsertTodos() {
  const response = await urgentOrderApi.insertTodos()
  if (Number(response.code) === 200) {
    insertTodos.value = Array.isArray(response.data?.todos) ? response.data.todos : []
  }
}

async function loadData() {
  const [response] = await Promise.all([urgentOrderApi.list(), loadInsertTodos()])
  allOrders.value = Array.isArray(response.data?.orders) ? response.data.orders : []
  loaded.value = true
}
async function queryOrders(pageNo = 1, pageSize = 12) {
  if (pageNo === 1) await loadData()
  const start = (pageNo - 1) * pageSize
  const rows = allOrders.value.slice(start, start + pageSize)
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(rows, allOrders.value.length)
  } else {
    paging.value?.complete?.(rows)
  }
}
function reloadList() {
  nextTick(() => paging.value?.reload?.())
}
function openAddPopup() {
  todoNotificationId.value = null
  form.value = defaultForm()
  loadMachineOptions()
  addPopup.value?.open?.('bottom')
}

function openTodoInsert(todo) {
  openAddPopup()
  form.value.project_code = todo.projectCode || ''
  form.value.mold_code = todo.moldNo || ''
  form.value.priority = 1
  todoNotificationId.value = todo.id
}

async function loadMachineOptions() {
  const response = await urgentOrderApi.machineOptions()
  const payload = response.data?.data || response.data || {}
  const rows = payload.machines || payload.rows || []
  machineOptions.value = Array.isArray(rows) ? rows : []
}
function closeAddPopup() {
  addPopup.value?.close?.()
}
function closeImpactPopup() {
  impactPopup.value?.close?.()
}
function openDetail(row) {
  detailRecord.value = row || {}
  detailPopup.value?.open?.('bottom')
}
function closeDetailPopup() {
  detailPopup.value?.close?.()
}
function resetProcessRouteToTemplate() {
  form.value.process_route = buildProcessRoute(form.value.part_type || 'default')
}
function addProcessRow() {
  form.value.process_route.push(createProcessRow({ type: 'S', hours: 1 }))
}
function removeProcessRow(index) {
  if (form.value.process_route.length <= 1) {
    toast.showToast('至少保留一道工序')
    return
  }
  form.value.process_route.splice(index, 1)
}
function moveProcessRow(index, offset) {
  const target = index + offset
  if (target < 0 || target >= form.value.process_route.length) return
  const [row] = form.value.process_route.splice(index, 1)
  form.value.process_route.splice(target, 0, row)
}
function buildSchedulePayload(source) {
  return {
    project_code: source.project_code || '',
    mold_code: source.mold_code || source.project_code || '',
    item: source.item || '',
    quantity: Number(source.quantity || 1),
    due: formatDate(source.due) === '-' ? '' : formatDate(source.due),
    priority: Number(source.priority || 2),
    reason: source.reason || '',
    steel_material: source.steel_material || '',
    material_hardness: source.material_hardness || '',
    classification: source.classification || '',
    dimension_x: source.dimension_x === '' ? null : source.dimension_x,
    dimension_y: source.dimension_y === '' ? null : source.dimension_y,
    dimension_z: source.dimension_z === '' ? null : source.dimension_z,
    part_type: source.part_type || 'default',
    process_route: buildSubmittedRoute(source.process_route || buildProcessRoute(source.part_type || 'default')),
  }
}
async function submitOrder() {
  if (saving.value) return
  if (!form.value.item || !form.value.quantity || !form.value.due || !form.value.reason) {
    toast.showToast('请填写物料、数量、交付日期和插单原因')
    return
  }
  if (!form.value.process_route.length || form.value.process_route.some((row) => !row.type || Number(row.hours || 0) <= 0)) {
    toast.showToast('请至少保留一道有效工序')
    return
  }
  if (form.value.process_route.some((row) => (
    isOutsourceProcess(row.type)
      ? !String(row.outsource_due_date || '').trim()
      : !String(row.target_resource_id || '').trim()
  ))) {
    toast.showToast('请为每道工序选择机台，或填写委外交期')
    return
  }
  const todoId = todoNotificationId.value
  saving.value = true
  try {
    const payload = buildSchedulePayload(form.value)
    if (todoId) payload.todo_notification_id = todoId
    const response = await urgentOrderApi.schedule(payload)
    if (Number(response.code) !== 200 || response.data?.success === false) {
      toast.showToast(response.data?.error || response.msg || '创建失败')
      return
    }
    todoNotificationId.value = null
    toast.showSuccessToast(response.data?.idempotent_replay ? '该待办已生成插单' : '插单已创建，等待排产')
    closeAddPopup()
    if (todoId) insertTodos.value = insertTodos.value.filter(todo => todo.id !== todoId)
    reloadList()
  } finally {
    saving.value = false
  }
}
async function evaluateOrder(row) {
  impactRecord.value = row
  const firstProcess = row.process_route?.[0]?.type || 'S'
  const response = await urgentOrderApi.evaluate({
    item: row.item || '',
    process_type: firstProcess,
    quantity: row.quantity || 1,
    priority: row.priority || 2,
    part_margin: 0.5,
    material_hardness: 50,
  })
  impactData.value = response.data || {}
  impactPopup.value?.open?.('bottom')
}
function confirmEvaluate() {
  const row = allOrders.value.find((item) => item.id === impactRecord.value.id)
  if (row) {
    row.status = 'evaluated'
    row.impact_orders = Number(impactData.value?.affected_orders || 0)
  }
  toast.showSuccessToast('评估完成')
  closeImpactPopup()
}
async function scheduleOrder(row) {
  const response = await urgentOrderApi.schedule(buildSchedulePayload(row))
  if (response.code !== 200 || response.data?.success === false) {
    toast.showToast(response.data?.error || response.msg || '排产失败')
    return
  }
  toast.showSuccessToast(response.data?.message || '已排产')
  reloadList()
}

onMounted(async () => {
  initialized.value = await authGuard(['scheduling:urgentOrder:list', 'scheduling:smart:list', 'scheduling:preplan:query'])
  if (initialized.value) reloadList()
})
onShow(() => {
  if (!initialized.value) return
  if (!allOrders.value.length) reloadList()
  else void loadInsertTodos()
})
</script>

<style scoped>
.insert-todo-row { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; padding: 16rpx 0; border-bottom: 1px solid #e2e8f0; }
.insert-todo-row:last-child { border-bottom: 0; padding-bottom: 0; }

.page,.page-paging { min-height:100vh; background:#f4f7fb; box-sizing:border-box; }
.top-panel { padding:20rpx 24rpx 8rpx; }
.summary-card,.order-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); box-sizing:border-box; }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.order-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#ea580c; font-size:22rpx; font-weight:900; }
.page-title { display:block; margin-top:8rpx; color:#020617; font-size:38rpx; line-height:1.16; font-weight:900; }
.page-subtitle { display:block; margin-top:10rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
button::after { border:0; }
.new-btn,.mini-btn,.popup-close,.submit-btn,.tool-btn { margin:0; padding:0; border:0; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.new-btn { width:108rpx; height:62rpx; border-radius:16rpx; background:#ea580c; color:#fff; font-size:24rpx; font-weight:900; flex-shrink:0; }
.stats-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(4,1fr); gap:10rpx; }
.stats-grid view { min-width:0; padding:14rpx 10rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.stats-grid text:first-child { display:block; color:#64748b; font-size:19rpx; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.stats-grid text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:27rpx; font-weight:900; }
.order-card { margin:16rpx 24rpx 0; padding:20rpx; }
.order-head,.card-footer,.popup-head,.route-head,.process-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.order-title { display:block; color:#0f172a; font-size:29rpx; line-height:1.3; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-subtitle,.popup-subtitle { display:block; margin-top:7rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.badge-stack { display:flex; flex-direction:column; gap:8rpx; align-items:flex-end; flex-shrink:0; }
.priority-badge,.status-badge { height:34rpx; padding:0 10rpx; border-radius:999rpx; font-size:19rpx; line-height:34rpx; font-weight:900; }
.priority-badge.p1 { background:#fff1f2; color:#e11d48; }
.priority-badge.p2 { background:#fffbeb; color:#b45309; }
.priority-badge.p3 { background:#eff6ff; color:#2563eb; }
.status-badge.warning { background:#fffbeb; color:#b45309; }
.status-badge.processing { background:#ecfeff; color:#0891b2; }
.status-badge.success { background:#ecfdf5; color:#16a34a; }
.status-badge.default { background:#f1f5f9; color:#64748b; }
.meta-grid,.detail-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:10rpx; margin-top:14rpx; }
.detail-grid { grid-template-columns:1fr 1fr; }
.meta-grid view,.detail-grid view { min-width:0; padding:12rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #eef2f7; box-sizing:border-box; }
.meta-grid text:first-child,.detail-grid text:first-child { display:block; color:#64748b; font-size:19rpx; font-weight:800; }
.meta-grid text:last-child,.detail-grid text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.reason-text { display:block; margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fff7ed; color:#9a3412; font-size:23rpx; line-height:1.45; }
.card-footer { margin-top:14rpx; align-items:center; color:#94a3b8; font-size:21rpx; }
.card-actions,.route-actions { display:flex; gap:10rpx; }
.mini-btn { min-width:86rpx; height:48rpx; padding:0 14rpx; border-radius:14rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; }
.mini-btn.success { background:#ecfdf5; color:#16a34a; }
.mini-btn.ghost { background:#f8fafc; color:#64748b; }
.state-card { margin:16rpx 24rpx 0; min-height:260rpx; padding:24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { display:block; margin-top:16rpx; color:#0f172a; font-size:29rpx; font-weight:900; }
.empty-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.page-bottom-space { height:90rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; overflow:auto; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.25; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; flex-shrink:0; }
.form-section { margin-top:18rpx; }
.group-title { display:block; margin:24rpx 0 14rpx; color:#0f172a; font-size:28rpx; font-weight:900; }
.field-label { display:block; margin:18rpx 0 10rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.compact-label { margin:10rpx 0; }
.field-label.required::after { content:' *'; color:#e11d48; }
.two-grid,.dimension-grid,.impact-grid { display:grid; gap:10rpx; }
.two-grid { grid-template-columns:1fr 1fr; margin-top:10rpx; }
.dimension-grid,.impact-grid { grid-template-columns:repeat(3,1fr); margin-top:10rpx; }
.field { min-width:0; }
.field text { display:block; margin:10rpx 0; color:#64748b; font-size:21rpx; font-weight:900; }
.field input,.text-input { width:100%; height:68rpx; padding:0 18rpx; border-radius:16rpx; border:2rpx solid #dbe5f1; background:#f8fafc; color:#0f172a; font-size:24rpx; box-sizing:border-box; }
.master-hint { margin-top:18rpx; padding:16rpx 18rpx; display:flex; align-items:flex-start; gap:10rpx; border:2rpx solid #91caff; border-radius:14rpx; background:#e6f4ff; color:#1d4f91; font-size:21rpx; line-height:1.45; }
.master-hint uni-icons { flex-shrink:0; margin-top:2rpx; }
.route-head { display:block; margin-top:22rpx; }
.route-title-row { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.route-title-row .group-title { margin:0; }
.route-required::before { content:'* '; color:#e11d48; }
.route-tip { display:block; margin-top:7rpx; color:#94a3b8; font-size:20rpx; line-height:1.4; }
.process-card { margin-top:12rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #dbe5f1; }
.process-face-field { margin-top:10rpx; }
.process-head text { color:#2563eb; font-size:24rpx; font-weight:900; }
.process-head view { display:flex; gap:8rpx; }
.tool-btn { min-width:52rpx; height:42rpx; padding:0 8rpx; border-radius:12rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; font-weight:900; }
.tool-btn.danger { background:#fff1f2; color:#e11d48; }
.tool-btn[disabled] { opacity:.45; }
.reason-input { width:100%; min-height:150rpx; padding:18rpx; border-radius:16rpx; border:2rpx solid #dbe5f1; background:#f8fafc; color:#0f172a; font-size:24rpx; line-height:1.5; box-sizing:border-box; }
.submit-btn { margin-top:24rpx; width:100%; height:72rpx; border-radius:16rpx; background:#ea580c; color:#fff; font-size:25rpx; font-weight:900; }
.impact-panel,.detail-panel { min-height:55vh; }
.impact-banner { margin-top:18rpx; padding:18rpx; border-radius:16rpx; }
.impact-banner text:first-child { display:block; font-size:28rpx; font-weight:900; }
.impact-banner text:last-child { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; }
.impact-banner.high { background:#fff1f2; color:#be123c; }
.impact-banner.medium { background:#fffbeb; color:#b45309; }
.impact-banner.low { background:#ecfdf5; color:#166534; }
.impact-grid view { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #eef2f7; }
.impact-grid text:first-child { display:block; color:#64748b; font-size:19rpx; font-weight:800; }
.impact-grid text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:26rpx; font-weight:900; }
.desc-box { margin-top:16rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; }
.desc-box text:first-child { display:block; color:#64748b; font-size:20rpx; font-weight:900; }
.desc-box text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:23rpx; line-height:1.5; }
.timeline { margin-top:18rpx; }
.timeline-title { display:block; color:#0f172a; font-size:27rpx; font-weight:900; }
.timeline-row { display:flex; gap:14rpx; margin-top:14rpx; padding-bottom:14rpx; border-bottom:2rpx solid #f1f5f9; }
.timeline-row > text { width:40rpx; height:40rpx; border-radius:50%; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:20rpx; font-weight:900; flex-shrink:0; }
.timeline-row view text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; }
.timeline-row view text:last-child,.mo-row text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.mo-row { margin-top:12rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #eef2f7; }
.mo-row text:first-child { display:block; color:#0f172a; font-size:23rpx; font-weight:900; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
