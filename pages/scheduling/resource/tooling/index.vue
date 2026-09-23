<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="visibleRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="10"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多刀具数据"
      loading-more-default-text="上拉加载更多刀具数据"
      @query="queryRows"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">排产管理 / 资源配置</text>
            <text class="page-title">刀具中心</text>
            <text class="page-subtitle">同步配刀规则、设备刀具档案、换刀执行和刀库信息</text>
          </view>
          <button class="refresh-btn app-refresh-button" :disabled="loading" @click="reloadData">
            <uni-icons type="refresh" size="18" color="#2563eb" />
            <text>刷新</text>
          </button>
        </view>

        <view class="stats-grid">
          <view v-for="card in statCards" :key="card.key" @click="openStatDetail(card)">
            <text>{{ card.title }}</text>
            <text :style="{ color: card.color }">{{ card.value }}</text>
          </view>
        </view>

        <view class="sync-note">
          <uni-icons type="info" size="16" color="#2563eb" />
          <text>已同步网页端刀具总览、配刀规则、设备适配、换刀执行、刀库和风险数据</text>
        </view>

        <view class="quick-grid">
          <view v-for="link in quickLinks" :key="link.key" @click="openQuickLink(link.path)">
            <text>{{ link.title }}</text>
            <text>{{ link.desc }}</text>
          </view>
        </view>

        <view class="warning-card" v-if="recentExceptions.length || conflicts.length">
          <view class="warning-head">
            <text>最近刀具异常</text>
            <text>{{ recentExceptions.length }} 项</text>
          </view>
          <view v-if="!recentExceptions.length" class="risk-empty">暂无刀具异常</view>
          <view v-for="item in recentExceptions" :key="riskKey(item)" class="warning-row" @click="openRiskDetail(item, 'exception')">
            <text>{{ riskTitle(item) }}</text>
            <text>{{ riskDesc(item) }}</text>
          </view>

          <view class="warning-head conflict-head">
            <text>刀具占用冲突</text>
            <text>{{ conflicts.length }} 项</text>
          </view>
          <view v-if="!conflicts.length" class="risk-empty">暂无刀具占用冲突</view>
          <view v-for="item in conflicts" :key="riskKey(item)" class="warning-row conflict" @click="openRiskDetail(item, 'conflict')">
            <text>{{ riskTitle(item) }}</text>
            <text>{{ riskDesc(item) }}</text>
          </view>
        </view>

        <view class="tab-row">
          <view
            v-for="tab in tabs"
            :key="tab.key"
            :class="['tab-item', { active: activeTab === tab.key }]"
            @click="switchTab(tab.key)"
          >
            <text>{{ tab.label }} {{ listCounts[tab.key] }}</text>
          </view>
        </view>

        <view class="search-card">
          <uni-easyinput
            v-model="filters.keyword"
            :placeholder="searchPlaceholder"
            :input-border="false"
            :styles="inputStyles"
            @confirm="reloadRows"
          />
          <button v-if="activeTab !== 'library'" class="new-btn" @click="openCreate">
            <uni-icons type="plusempty" size="16" color="#ffffff" />
          </button>
        </view>

        <view class="filter-card" v-if="activeTab === 'requirements'">
          <uni-data-select v-model="filters.processType" :localdata="processOptions" placeholder="工艺分类" @change="reloadRows" />
          <label class="check-filter"><checkbox :checked="filters.configuredOnly" @click="toggleConfiguredOnly" />只看已配置</label>
        </view>
        <view class="filter-card" v-else-if="activeTab === 'profiles'">
          <uni-data-select v-model="filters.category" :localdata="profileCategoryOptions" placeholder="设备分类" @change="reloadRows" />
          <uni-data-select v-model="filters.compatible" :localdata="compatibleOptions" placeholder="兼容性" @change="reloadRows" />
        </view>
        <view class="filter-card" v-else-if="activeTab === 'setups'">
          <uni-data-select v-model="filters.status" :localdata="setupStatusOptions" placeholder="执行状态" @change="reloadRows" />
          <uni-data-select v-model="filters.compatible" :localdata="compatibleOptions" placeholder="兼容性" @change="reloadRows" />
        </view>
        <view class="filter-card library" v-else-if="activeTab === 'library'">
          <uni-data-select v-model="filters.category" :localdata="libraryCategoryOptions" placeholder="刀具种类" @change="reloadRows" />
          <uni-data-select v-model="filters.toolType" :localdata="libraryToolTypeOptions" placeholder="刀型" @change="reloadRows" />
          <uni-data-select v-model="filters.status" :localdata="libraryStatusOptions" placeholder="库存状态" @change="reloadRows" />
        </view>
      </view>

      <view v-if="loading" class="state-card">
        <uni-icons type="spinner-cycle" size="34" color="#2563eb" />
        <text class="empty-title">正在加载刀具中心</text>
        <text class="empty-desc">同步配刀规则、设备档案、换刀执行和刀库</text>
      </view>

      <view v-else-if="loaded && !filteredRows.length" class="state-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无刀具数据</text>
        <text class="empty-desc">请调整筛选条件或刷新后再试</text>
      </view>

      <view v-for="item in visibleRows" :key="rowKey(item)" class="tooling-card" @click="openRow(item)">
        <view class="card-head">
          <view class="card-main">
            <text class="card-title">{{ rowTitle(item) }}</text>
            <text class="card-subtitle">{{ rowSubtitle(item) }}</text>
          </view>
          <text :class="['status-chip', rowStatusClass(item)]">{{ rowStatusText(item) }}</text>
        </view>

        <view class="info-grid">
          <view v-for="field in rowFields(item)" :key="field.label">
            <text>{{ field.label }}</text>
            <text>{{ field.value }}</text>
          </view>
        </view>

        <view v-if="rowRemark(item)" class="remark-box">
          <text>{{ rowRemark(item) }}</text>
        </view>

        <view v-if="activeTab !== 'library'" class="card-actions" @click.stop>
          <button v-if="activeTab === 'requirements'" class="mini-btn" @click="editRequirement(item)">编辑规则</button>
          <button v-if="activeTab === 'profiles'" class="mini-btn" @click="editProfile(item)">编辑档案</button>
          <button v-if="activeTab === 'setups' && item.status === 'pending'" class="mini-btn" @click="runSetup(item, 'start')">开始</button>
          <button v-if="activeTab === 'setups' && item.status === 'in_progress'" class="mini-btn" @click="runSetup(item, 'complete')">完成</button>
          <button v-if="activeTab === 'setups' && !['completed', 'cancelled'].includes(item.status)" class="mini-btn danger" @click="runSetup(item, 'cancel')">取消</button>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ popupTitle }}</text>
            <text class="popup-subtitle">{{ activeTabLabel }}</text>
          </view>
          <button class="popup-close" @click="closeForm">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view class="form-body" v-if="formType === 'requirements'">
          <view class="field-block"><text>工序</text><input v-model="requirementForm.name" class="text-input" disabled /></view>
          <view class="two-grid">
            <view class="field-block"><text>工艺分类</text><input v-model="requirementForm.process_type" class="text-input" disabled /></view>
            <view class="field-block"><text>物料</text><input v-model="requirementForm.item_id" class="text-input" disabled /></view>
          </view>
          <view class="field-block"><text>换刀/装夹时间(分钟)</text><input v-model.number="requirementForm.setup_time" class="text-input" type="number" /></view>
          <view class="field-block"><text>刀具要求</text><textarea v-model="requirementForm.tool_requirement" class="textarea-input" placeholder="例如：平底刀 Φ12；备用刀 T05；首件确认后切换精加工刀具" /></view>
          <button class="submit-btn" :disabled="saving" @click="saveRequirementForm">{{ saving ? '保存中...' : '保存配刀规则' }}</button>
        </view>

        <view class="form-body" v-else-if="formType === 'profiles'">
          <view class="field-block"><text>设备</text><input v-model="profileForm.equipment_id" class="text-input" disabled /></view>
          <view class="two-grid">
            <view class="field-block"><text>最小尺寸</text><input v-model.number="profileForm.min_part_size" class="text-input" type="digit" /></view>
            <view class="field-block"><text>最大尺寸</text><input v-model.number="profileForm.max_part_size" class="text-input" type="digit" /></view>
          </view>
          <view class="two-grid">
            <view class="field-block"><text>尺寸单位</text><input v-model="profileForm.size_unit" class="text-input" /></view>
            <label class="check-row"><checkbox :checked="profileForm.is_compatible" @click="profileForm.is_compatible = !profileForm.is_compatible" />兼容</label>
          </view>
          <view class="two-grid">
            <view class="field-block"><text>预热时间(分钟)</text><input v-model.number="profileForm.preheat_time" class="text-input" type="number" /></view>
            <view class="field-block"><text>冷却时间(分钟)</text><input v-model.number="profileForm.cooling_time" class="text-input" type="number" /></view>
          </view>
          <view class="two-grid">
            <view class="field-block"><text>最低温度</text><input v-model.number="profileForm.min_temperature" class="text-input" type="number" /></view>
            <view class="field-block"><text>最高温度</text><input v-model.number="profileForm.max_temperature" class="text-input" type="number" /></view>
          </view>
          <view class="field-block"><text>备注</text><textarea v-model="profileForm.notes" class="textarea-input" /></view>
          <button class="submit-btn" :disabled="saving" @click="saveProfileForm">{{ saving ? '保存中...' : '保存设备刀具档案' }}</button>
        </view>

        <view class="form-body" v-else-if="formType === 'setups'">
          <view class="field-block"><text>设备</text><uni-data-select v-model="setupForm.equipment_id" :localdata="equipmentOptions" /></view>
          <view class="field-block"><text>换型类型</text><uni-data-select v-model="setupForm.setup_type_id" :localdata="setupTypeOptions" /></view>
          <view class="field-block"><text>状态</text><uni-data-select v-model="setupForm.status" :localdata="setupStatusOptions" /></view>
          <view class="field-block"><text>执行人</text><input v-model="setupForm.operator" class="text-input" /></view>
          <view class="field-block"><text>计划开始</text><uni-datetime-picker v-model="setupForm.start_time" type="datetime" :clear-icon="true" /></view>
          <view class="field-block"><text>预计时长(分钟)</text><input v-model.number="setupForm.duration" class="text-input" type="number" /></view>
          <view class="field-block"><text>备注</text><textarea v-model="setupForm.notes" class="textarea-input" /></view>
          <button class="submit-btn" :disabled="saving" @click="saveSetupForm">{{ saving ? '创建中...' : '创建换刀执行' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ rowTitle(detail) }}</text>
            <text class="popup-subtitle">{{ rowSubtitle(detail) }}</text>
          </view>
          <button class="popup-close" @click="detailPopup?.close()">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="detail-list">
          <view v-for="field in detailFields" :key="field.label">
            <text>{{ field.label }}</text>
            <text>{{ field.value }}</text>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="statPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel stat-popup">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ statDetail.title }}</text>
            <text class="popup-subtitle">共 {{ statDetail.rows.length }} 条</text>
          </view>
          <button class="popup-close" @click="statPopup?.close()">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view v-if="statDetail.loading" class="popup-loading">正在加载明细...</view>
        <view v-else-if="!statDetail.rows.length" class="popup-loading">暂无明细</view>
        <view v-for="item in statDetail.rows" :key="statRowKey(item)" class="stat-row-card">
          <view class="stat-row-head">
            <text>{{ statRowTitle(item) }}</text>
            <text>{{ statRowStatus(item) }}</text>
          </view>
          <text class="stat-row-desc">{{ statRowDesc(item) }}</text>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../constants/app'
import { toolingApi } from '../../api/scheduling/tooling'
import { schedulingExceptionApi } from '../../api/scheduling/exceptions'
import { authGuard } from '../../router/guard'

const paging = ref(null)
const formPopup = ref(null)
const detailPopup = ref(null)
const statPopup = ref(null)

const tabs = [
  { key: 'requirements', label: '配刀规则' },
  { key: 'profiles', label: '设备档案' },
  { key: 'setups', label: '换刀执行' },
  { key: 'library', label: '刀库' },
]

const initialized = ref(false)
const loading = ref(false)
const loaded = ref(false)
const TOOLING_LIST_LIMIT = 200
const saving = ref(false)
const activeTab = ref('requirements')
const formType = ref('')
const visibleRows = ref([])
const overview = ref({ kpis: {}, recent_tool_exceptions: [], conflicts: [], work_report_summary: [], process_catalog: [] })
const lists = ref({
  requirements: [],
  profiles: [],
  setups: [],
  library: [],
})
const meta = ref({
  processTypes: [],
  profileCategories: [],
  setupTypes: [],
  libraryCategories: [],
  libraryToolTypes: [],
  libraryStatuses: [],
})
const filters = ref({
  keyword: '',
  processType: '',
  configuredOnly: false,
  category: '',
  toolType: '',
  status: '',
  compatible: '',
})
const detail = ref({})
const statDetail = ref({ key: '', title: '', rows: [], loading: false })
const requirementForm = ref(createRequirementForm())
const profileForm = ref(createProfileForm())
const setupForm = ref(createSetupForm())

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderRadius: '16rpx',
  color: '#0f172a',
}

const activeTabLabel = computed(() => tabs.find((tab) => tab.key === activeTab.value)?.label || '')
const popupTitle = computed(() => {
  if (formType.value === 'requirements') return '编辑配刀规则'
  if (formType.value === 'profiles') return '编辑设备刀具档案'
  if (formType.value === 'setups') return '新建换刀执行'
  return '刀具中心'
})
const searchPlaceholder = computed(() => ({
  requirements: '搜索工序 / 工艺 / 物料 / 刀具要求',
  profiles: '搜索设备 / 名称 / 分类',
  setups: '搜索设备 / 执行人 / 状态',
  library: '搜索刀号 / 名称 / 种类 / 刀型',
}[activeTab.value] || '搜索刀具中心'))

const kpis = computed(() => overview.value.kpis || {})
const recentExceptions = computed(() => overview.value.recent_tool_exceptions || [])
const conflicts = computed(() => overview.value.conflicts || [])
const statCards = computed(() => [
  { key: 'requirements', tab: 'requirements', title: '配刀规则', value: Number(kpis.value.configured_requirement_count || 0), color: '#2563eb' },
  { key: 'exceptions', tab: 'profiles', title: '刀具异常', value: Number(kpis.value.tool_exception_count || 0), color: '#dc2626' },
  { key: 'openExceptions', tab: 'profiles', title: '待处理', value: Number(kpis.value.open_tool_exception_count || 0), color: '#d97706' },
  { key: 'profiles', tab: 'profiles', title: '适配档案', value: Number(kpis.value.adaptation_count || 0), color: '#0891b2' },
  { key: 'temperature', tab: 'profiles', title: '温控档案', value: Number(kpis.value.temperature_count || 0), color: '#7c3aed' },
  { key: 'setups', tab: 'setups', title: '换刀记录', value: Number(kpis.value.setup_execution_count || 0), color: '#16a34a' },
])
const listCounts = computed(() => ({
  requirements: lists.value.requirements.length,
  profiles: lists.value.profiles.length,
  setups: lists.value.setups.length,
  library: lists.value.library.length,
}))
const quickLinks = [
  { key: 'equipment', title: '设备管理', desc: '查看设备与刀具适配', path: '/pages/scheduling/resource/equipment/index' },
  { key: 'exceptions', title: '异常中心', desc: '进入刀具异常闭环', path: '/pages/scheduling/planning/exception/index' },
  { key: 'route', title: '工艺调整', desc: '联看工序与配刀要求', path: '/pages/scheduling/planning/route/index' },
]

const processOptions = computed(() => withAll('全部工艺', meta.value.processTypes))
const profileCategoryOptions = computed(() => withAll('全部分类', meta.value.profileCategories))
const libraryCategoryOptions = computed(() => withAll('全部种类', meta.value.libraryCategories))
const libraryToolTypeOptions = computed(() => withAll('全部刀型', meta.value.libraryToolTypes))
const libraryStatusOptions = computed(() => withAll('全部状态', meta.value.libraryStatuses))
const compatibleOptions = [
  { text: '全部兼容性', value: '' },
  { text: '兼容', value: 'yes' },
  { text: '不兼容', value: 'no' },
  { text: '未配置', value: 'empty' },
]
const setupStatusOptions = [
  { text: '全部状态', value: '' },
  { text: '待执行', value: 'pending' },
  { text: '执行中', value: 'in_progress' },
  { text: '已完成', value: 'completed' },
  { text: '已取消', value: 'cancelled' },
]
const setupTypeOptions = computed(() => meta.value.setupTypes.map((item) => ({
  text: item.name || item.setup_type_name || item.label || String(item.setup_type_id),
  value: item.setup_type_id,
})))
const equipmentOptions = computed(() => lists.value.profiles
  .filter((item) => item.is_compatible !== false)
  .map((item) => ({
    text: `${item.equipment_id}${item.equipment_name ? ` ${item.equipment_name}` : ''}`,
    value: item.equipment_id,
  })))

const activeRows = computed(() => lists.value[activeTab.value] || [])
const filteredRows = computed(() => activeRows.value.filter(matchFilters))
const detailFields = computed(() => rowDetailFields(detail.value))

function withAll(label, values = []) {
  return [
    { text: label, value: '' },
    ...values.filter(Boolean).map((value) => ({ text: String(value), value })),
  ]
}

function createRequirementForm() {
  return { name: '', process_type: '', item_id: '', setup_time: null, tool_requirement: '' }
}

function createProfileForm() {
  return {
    equipment_id: '',
    min_part_size: null,
    max_part_size: null,
    size_unit: 'mm',
    is_compatible: true,
    preheat_time: null,
    cooling_time: null,
    min_temperature: null,
    max_temperature: null,
    notes: '',
  }
}

function createSetupForm() {
  return { equipment_id: '', setup_type_id: '', status: 'pending', operator: '', start_time: '', duration: null, notes: '' }
}

function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}

function dateText(value) {
  const text = String(value || '').trim()
  return text ? text.replace('T', ' ').replace(/\.\d+/, '').slice(0, 16) : '-'
}

function formatSizeRange(record = {}) {
  if (record.min_part_size == null && record.max_part_size == null) return displayText(record.part_size_range)
  return `${record.min_part_size ?? 0} - ${record.max_part_size ?? 0} ${record.size_unit || 'mm'}`
}

function formatTemperatureRange(record = {}) {
  const hasWindow = record.min_temperature != null || record.max_temperature != null
  const hasDuration = record.preheat_time != null || record.cooling_time != null
  if (!hasWindow && !hasDuration) return '-'
  const temperature = hasWindow ? `${record.min_temperature ?? '-'} ~ ${record.max_temperature ?? '-'} C` : '未设温度'
  const duration = hasDuration ? ` / 预热${record.preheat_time ?? 0}分 冷却${record.cooling_time ?? 0}分` : ''
  return `${temperature}${duration}`
}

function setupStatusText(status) {
  return { pending: '待执行', in_progress: '执行中', completed: '已完成', cancelled: '已取消' }[status] || displayText(status, '待执行')
}

function setupStatusClass(status) {
  return { pending: 'info', in_progress: 'warn', completed: 'ok', cancelled: 'muted' }[status] || 'muted'
}

function compatibilityText(value) {
  if (value === false) return '不兼容'
  if (value === true) return '兼容'
  return '未配置'
}

function compatibilityClass(value) {
  if (value === false) return 'danger'
  if (value === true) return 'ok'
  return 'muted'
}

function rowKey(item) {
  return item.id || item.name || item.equipment_id || item.execution_id || item.tool_id || item.tool_code || JSON.stringify(item)
}

function rowTitle(item = {}) {
  if (activeTab.value === 'requirements') return displayText(item.name, '未命名工序')
  if (activeTab.value === 'profiles') return displayText(item.equipment_id, '未绑定设备')
  if (activeTab.value === 'setups') return `${displayText(item.equipment_id, '设备')} / ${displayText(item.setup_type_name, '换刀')}`
  return `${displayText(item.tool_code, '未编号')} ${displayText(item.tool_name, '')}`.trim()
}

function rowSubtitle(item = {}) {
  if (activeTab.value === 'requirements') return `${displayText(item.process_type, '未分类')} / ${displayText(item.item_id, '未绑定物料')}`
  if (activeTab.value === 'profiles') return `${displayText(item.equipment_name, '设备档案')} / ${displayText(item.category, '未分类')}`
  if (activeTab.value === 'setups') return `${dateText(item.start_time)} ~ ${dateText(item.end_time)}`
  return `${displayText(item.tool_category, '未分类')} / ${displayText(item.tool_type, '未设刀型')}`
}

function rowStatusText(item = {}) {
  if (activeTab.value === 'requirements') return item.tool_requirement ? '已配置' : '未配置'
  if (activeTab.value === 'profiles') return compatibilityText(item.is_compatible)
  if (activeTab.value === 'setups') return setupStatusText(item.status)
  return displayText(item.tool_status, '未设')
}

function rowStatusClass(item = {}) {
  if (activeTab.value === 'requirements') return item.tool_requirement ? 'ok' : 'muted'
  if (activeTab.value === 'profiles') return compatibilityClass(item.is_compatible)
  if (activeTab.value === 'setups') return setupStatusClass(item.status)
  return { '在库': 'info', '在用': 'ok', '待修': 'warn', '报废': 'danger' }[item.tool_status] || 'muted'
}

function rowFields(item = {}) {
  if (activeTab.value === 'requirements') {
    return [
      { label: '装夹时间', value: item.setup_time == null ? '-' : `${item.setup_time}分` },
      { label: '排产次数', value: displayText(item.plan_count, '0') },
      { label: '报工次数', value: displayText(item.report_count, '0') },
    ]
  }
  if (activeTab.value === 'profiles') {
    return [
      { label: '适配尺寸', value: formatSizeRange(item) },
      { label: '温控', value: formatTemperatureRange(item) },
      { label: '状态', value: displayText(item.machine_status) },
    ]
  }
  if (activeTab.value === 'setups') {
    return [
      { label: '执行人', value: displayText(item.operator) },
      { label: '时长', value: item.duration == null ? '-' : `${item.duration}分` },
      { label: '兼容性', value: compatibilityText(item.is_compatible) },
    ]
  }
  return [
    { label: '规格', value: displayText(item.specification) },
    { label: '库存', value: displayText(item.quantity, '0') },
    { label: '安全库存', value: displayText(item.safety_stock, '0') },
  ]
}

function rowRemark(item = {}) {
  if (activeTab.value === 'requirements') return displayText(item.tool_requirement, '')
  if (activeTab.value === 'profiles') return displayText(item.notes, '')
  if (activeTab.value === 'setups') return displayText(item.notes, '')
  return displayText(item.applicable_machine || item.notes, '')
}

function rowDetailFields(item = {}) {
  if (activeTab.value === 'requirements') {
    return [
      { label: '工序', value: displayText(item.name) },
      { label: '工序说明', value: displayText(item.description) },
      { label: '工艺分类', value: displayText(item.process_type) },
      { label: '物料', value: displayText(item.item_id) },
      { label: '部门', value: displayText(item.department) },
      { label: '地点', value: displayText(item.location_id) },
      { label: '标准工时', value: displayText(item.standard_time) },
      { label: '装夹时间(分)', value: displayText(item.setup_time) },
      { label: '工序序号', value: displayText(item.sequence) },
      { label: '刀具要求', value: displayText(item.tool_requirement, '未配置') },
      { label: '排产次数', value: displayText(item.plan_count, '0') },
      { label: '报工次数', value: displayText(item.report_count, '0') },
      { label: '最近报工', value: dateText(item.last_report_time) },
    ]
  }
  if (activeTab.value === 'profiles') {
    return [
      { label: '设备', value: displayText(item.equipment_id) },
      { label: '设备名称', value: displayText(item.equipment_name) },
      { label: '分类', value: displayText(item.category) },
      { label: '设备状态', value: displayText(item.machine_status) },
      { label: '兼容性', value: compatibilityText(item.is_compatible) },
      { label: '设备加工范围', value: displayText(item.part_size_range) },
      { label: '加工精度', value: displayText(item.machining_precision) },
      { label: '适配尺寸', value: formatSizeRange(item) },
      { label: '温控范围', value: formatTemperatureRange(item) },
      { label: '适配档案编号', value: displayText(item.adaptation_id) },
      { label: '温控档案编号', value: displayText(item.temperature_id) },
      { label: '备注', value: displayText(item.notes) },
    ]
  }
  if (activeTab.value === 'setups') {
    return [
      { label: '执行编号', value: displayText(item.execution_id) },
      { label: '设备', value: displayText(item.equipment_id) },
      { label: '设备名称', value: displayText(item.equipment_name) },
      { label: '分类', value: displayText(item.category) },
      { label: '兼容性', value: compatibilityText(item.is_compatible) },
      { label: '换型类型', value: displayText(item.setup_type_name) },
      { label: '类型说明', value: displayText(item.setup_type_description) },
      { label: '标准时长(分)', value: displayText(item.standard_time) },
      { label: '状态', value: setupStatusText(item.status) },
      { label: '执行人', value: displayText(item.operator) },
      { label: '开始时间', value: dateText(item.start_time) },
      { label: '结束时间', value: dateText(item.end_time) },
      { label: '实际时长(分)', value: displayText(item.duration) },
      { label: '备注', value: displayText(item.notes) },
    ]
  }
  if (activeTab.value === 'library') {
    return [
      { label: '刀具编号', value: displayText(item.tool_id) },
      { label: '刀号', value: displayText(item.tool_code) },
      { label: '名称', value: displayText(item.tool_name) },
      { label: '种类', value: displayText(item.tool_category) },
      { label: '刀型', value: displayText(item.tool_type) },
      { label: '规格', value: displayText(item.specification) },
      { label: '材质', value: displayText(item.material) },
      { label: '品牌', value: displayText(item.brand) },
      { label: '适用设备', value: displayText(item.applicable_machine) },
      { label: '库存', value: displayText(item.quantity, '0') },
      { label: '安全库存', value: displayText(item.safety_stock, '0') },
      { label: '状态', value: displayText(item.tool_status) },
      { label: '备注', value: displayText(item.notes) },
      { label: '创建时间', value: dateText(item.created_at) },
      { label: '更新时间', value: dateText(item.lastmodified) },
    ]
  }
  return []
}

function matchKeyword(item, keyword) {
  if (!keyword) return true
  return Object.values(item).some((value) => String(value ?? '').toLowerCase().includes(keyword))
}

function matchFilters(item) {
  const keyword = filters.value.keyword.trim().toLowerCase()
  if (!matchKeyword(item, keyword)) return false
  if (activeTab.value === 'requirements') {
    if (filters.value.processType && item.process_type !== filters.value.processType) return false
    if (filters.value.configuredOnly && !item.tool_requirement) return false
  }
  if (activeTab.value === 'profiles') {
    if (filters.value.category && item.category !== filters.value.category) return false
    if (!matchCompatible(item)) return false
  }
  if (activeTab.value === 'setups') {
    if (filters.value.status && item.status !== filters.value.status) return false
    if (!matchCompatible(item)) return false
  }
  if (activeTab.value === 'library') {
    if (filters.value.category && item.tool_category !== filters.value.category) return false
    if (filters.value.toolType && item.tool_type !== filters.value.toolType) return false
    if (filters.value.status && item.tool_status !== filters.value.status) return false
  }
  return true
}

function matchCompatible(item) {
  if (!filters.value.compatible) return true
  if (filters.value.compatible === 'yes') return item.is_compatible === true
  if (filters.value.compatible === 'no') return item.is_compatible === false
  return item.is_compatible == null
}

function completePaging(pageNo, pageSize) {
  const list = filteredRows.value
  const start = (pageNo - 1) * pageSize
  paging.value?.completeByTotal(list.slice(start, start + pageSize), list.length)
}

async function queryRows(pageNo = 1, pageSize = 10) {
  if (!loaded.value) await loadAll()
  completePaging(pageNo, pageSize)
}

async function loadAll() {
  loading.value = true
  try {
    const [overviewRes, requirementsRes, profilesRes, setupsRes, libraryRes] = await Promise.all([
      toolingApi.overview(),
      toolingApi.requirements({ limit: TOOLING_LIST_LIMIT }),
      toolingApi.profiles({ limit: TOOLING_LIST_LIMIT }),
      toolingApi.setups({ limit: TOOLING_LIST_LIMIT }),
      toolingApi.library({ limit: TOOLING_LIST_LIMIT }),
    ])
    showResponseError(overviewRes)
    showResponseError(requirementsRes)
    showResponseError(profilesRes)
    showResponseError(setupsRes)
    showResponseError(libraryRes)

    overview.value = overviewRes.data || { kpis: {} }
    lists.value = {
      requirements: requirementsRes.data?.rows || [],
      profiles: profilesRes.data?.rows || [],
      setups: setupsRes.data?.rows || [],
      library: libraryRes.data?.rows || [],
    }
    meta.value = {
      processTypes: requirementsRes.data?.process_types || [],
      profileCategories: profilesRes.data?.categories || [],
      setupTypes: setupsRes.data?.setup_types || [],
      libraryCategories: libraryRes.data?.categories || [],
      libraryToolTypes: libraryRes.data?.tool_types || [],
      libraryStatuses: libraryRes.data?.statuses || [],
    }
    loaded.value = true
  } finally {
    loading.value = false
  }
}

function showResponseError(response) {
  if (response.code !== API_CODE_SUCCESS) {
    uni.showToast({ title: response.msg || '加载失败', icon: 'none' })
  }
}

function reloadRows() {
  paging.value?.reload()
}

async function reloadData() {
  loaded.value = false
  await loadAll()
  reloadRows()
}

function resetFilters() {
  filters.value = {
    keyword: '',
    processType: '',
    configuredOnly: false,
    category: '',
    toolType: '',
    status: '',
    compatible: '',
  }
}

function switchTab(key) {
  if (!key || activeTab.value === key) return
  activeTab.value = key
  resetFilters()
  reloadRows()
}

function toggleConfiguredOnly() {
  filters.value.configuredOnly = !filters.value.configuredOnly
  reloadRows()
}

function openRow(item) {
  detail.value = item || {}
  detailPopup.value?.open()
}

function openQuickLink(path) {
  uni.navigateTo({ url: path })
}

function openRiskDetail(item, type) {
  statDetail.value = {
    key: type,
    title: type === 'exception' ? '刀具异常详情' : '刀具占用冲突详情',
    rows: [item],
    loading: false,
  }
  statPopup.value?.open()
}

async function openStatDetail(card) {
  statDetail.value = { key: card.key, title: card.title, rows: [], loading: true }
  statPopup.value?.open()
  try {
    if (card.key === 'requirements') {
      statDetail.value.rows = lists.value.requirements.filter((item) => item.tool_requirement)
    } else if (card.key === 'profiles') {
      statDetail.value.rows = lists.value.profiles.filter((item) => item.adaptation_id != null)
    } else if (card.key === 'temperature') {
      statDetail.value.rows = lists.value.profiles.filter((item) => item.temperature_id != null)
    } else if (card.key === 'setups') {
      statDetail.value.rows = lists.value.setups
    } else {
      const [brokenRes, incompatibleRes] = await Promise.all([
        schedulingExceptionApi.list({ page: 1, page_size: 500, type: 'tool_broken' }),
        schedulingExceptionApi.list({ page: 1, page_size: 500, type: 'tool_incompatible' }),
      ])
      const rows = [...(brokenRes.data?.rows || []), ...(incompatibleRes.data?.rows || [])]
      statDetail.value.rows = card.key === 'openExceptions'
        ? rows.filter((item) => ['open', 'processing'].includes(item.status))
        : rows
    }
  } finally {
    statDetail.value.loading = false
  }
}

function statRowKey(item) {
  return item.id || item.name || item.equipment_id || item.execution_id || JSON.stringify(item)
}

function statRowTitle(item = {}) {
  if (statDetail.value.key === 'exception' || ['exceptions', 'openExceptions'].includes(statDetail.value.key)) {
    return `#${displayText(item.id)} ${displayText(item.affected_resource, '未绑定设备')}`
  }
  if (statDetail.value.key === 'conflict') return displayText(item.equipment_id, '未绑定设备')
  if (statDetail.value.key === 'requirements') return displayText(item.name, '未命名工序')
  if (['profiles', 'temperature'].includes(statDetail.value.key)) return displayText(item.equipment_id, '未绑定设备')
  return `${displayText(item.equipment_id, '设备')} / ${displayText(item.setup_type_name, '换刀')}`
}

function statRowStatus(item = {}) {
  if (statDetail.value.key === 'conflict') return displayText(item.risk_level, '风险')
  if (statDetail.value.key === 'requirements') return item.tool_requirement ? '已配置' : '未配置'
  if (['profiles', 'temperature'].includes(statDetail.value.key)) return compatibilityText(item.is_compatible)
  if (statDetail.value.key === 'setups') return setupStatusText(item.status)
  return displayText(item.status)
}

function statRowDesc(item = {}) {
  if (statDetail.value.key === 'conflict') {
    return `${displayText(item.category, '未分类')} / 工单 ${displayText(item.order_count, '0')} / 刀具异常 ${displayText(item.open_tool_exceptions, '0')}`
  }
  if (statDetail.value.key === 'requirements') return displayText(item.tool_requirement, '未配置刀具要求')
  if (['profiles', 'temperature'].includes(statDetail.value.key)) {
    return `${displayText(item.equipment_name, '设备档案')} / ${formatSizeRange(item)} / ${formatTemperatureRange(item)}`
  }
  if (statDetail.value.key === 'setups') return `${dateText(item.start_time)} ~ ${dateText(item.end_time)}`
  return `${displayText(item.description, '未填写异常描述')} / ${dateText(item.created_at)}`
}

function openCreate() {
  if (activeTab.value === 'setups') {
    formType.value = 'setups'
    setupForm.value = createSetupForm()
    const defaultType = meta.value.setupTypes[0]
    setupForm.value.setup_type_id = defaultType?.setup_type_id || ''
    formPopup.value?.open()
    return
  }
  uni.showToast({ title: activeTab.value === 'requirements' ? '请选择规则进行编辑' : '请选择设备档案进行编辑', icon: 'none' })
}

function editRequirement(item) {
  formType.value = 'requirements'
  requirementForm.value = {
    name: item.name,
    process_type: item.process_type,
    item_id: item.item_id,
    setup_time: item.setup_time,
    tool_requirement: item.tool_requirement || '',
  }
  formPopup.value?.open()
}

function editProfile(item) {
  formType.value = 'profiles'
  profileForm.value = {
    ...createProfileForm(),
    equipment_id: item.equipment_id,
    min_part_size: item.min_part_size,
    max_part_size: item.max_part_size,
    size_unit: item.size_unit || 'mm',
    is_compatible: item.is_compatible !== false,
    preheat_time: item.preheat_time,
    cooling_time: item.cooling_time,
    min_temperature: item.min_temperature,
    max_temperature: item.max_temperature,
    notes: item.notes || '',
  }
  formPopup.value?.open()
}

function closeForm() {
  formPopup.value?.close()
}

async function saveRequirementForm() {
  if (!requirementForm.value.name) return
  saving.value = true
  try {
    const response = await toolingApi.saveRequirement(requirementForm.value)
    if (response.code === API_CODE_SUCCESS) {
      uni.showToast({ title: '保存成功', icon: 'success' })
      closeForm()
      await reloadData()
    } else {
      uni.showToast({ title: response.msg || '保存失败', icon: 'none' })
    }
  } finally {
    saving.value = false
  }
}

async function saveProfileForm() {
  if (!profileForm.value.equipment_id) return
  saving.value = true
  try {
    const response = await toolingApi.saveProfile(profileForm.value)
    if (response.code === API_CODE_SUCCESS) {
      uni.showToast({ title: '保存成功', icon: 'success' })
      closeForm()
      await reloadData()
    } else {
      uni.showToast({ title: response.msg || '保存失败', icon: 'none' })
    }
  } finally {
    saving.value = false
  }
}

async function saveSetupForm() {
  if (!setupForm.value.equipment_id || !setupForm.value.setup_type_id) {
    uni.showToast({ title: '请选择设备和换型类型', icon: 'none' })
    return
  }
  saving.value = true
  try {
    const response = await toolingApi.saveSetup(setupForm.value)
    if (response.code === API_CODE_SUCCESS) {
      uni.showToast({ title: '创建成功', icon: 'success' })
      closeForm()
      await reloadData()
    } else {
      uni.showToast({ title: response.msg || '创建失败', icon: 'none' })
    }
  } finally {
    saving.value = false
  }
}

function runSetup(item, action) {
  const actionText = { start: '开始', complete: '完成', cancel: '取消' }[action] || '操作'
  uni.showModal({
    title: `${actionText}换刀执行`,
    content: `确认${actionText} ${displayText(item.equipment_id)} 的换刀执行？`,
    success: async ({ confirm }) => {
      if (!confirm) return
      const response = await toolingApi.setupAction({
        execution_id: item.execution_id,
        action,
        operator: item.operator || '',
      })
      if (response.code === API_CODE_SUCCESS) {
        uni.showToast({ title: '操作成功', icon: 'success' })
        await reloadData()
      } else {
        uni.showToast({ title: response.msg || '操作失败', icon: 'none' })
      }
    },
  })
}

function riskKey(item) {
  return item.id || item.equipment_id || item.affected_resource || JSON.stringify(item)
}

function riskTitle(item) {
  return displayText(item.affected_resource || item.equipment_id || item.category, '刀具风险')
}

function riskDesc(item) {
  return displayText(item.description || item.risk_level || item.status || item.open_tool_exceptions, '请关注刀具配置')
}

onMounted(async () => {
  initialized.value = await authGuard(['scheduling:tooling:list', 'scheduling:machine:list'])
  if (initialized.value) reloadRows()
})

onShow(() => {
  if (initialized.value && !loaded.value) reloadRows()
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 10rpx; }
.summary-card,.search-card,.filter-card,.tooling-card,.state-card,.warning-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#2563eb; font-size:22rpx; font-weight:800; }
.page-title { display:block; margin-top:8rpx; color:#0f172a; font-size:36rpx; line-height:1.2; font-weight:900; }
.page-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:24rpx; line-height:1.45; }
.refresh-btn,.popup-close { border:0; padding:0; margin:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.refresh-btn { width:72rpx; height:72rpx; flex:none; border-radius:18rpx; background:#eff6ff; }
.stats-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3,1fr); gap:12rpx; }
.stats-grid view { min-width:0; padding:16rpx 8rpx; background:#fff; border:2rpx solid #e2e8f0; border-radius:18rpx; text-align:center; }
.stats-grid text { display:block; }
.stats-grid text:first-child { color:#64748b; font-size:20rpx; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.stats-grid text:last-child { margin-top:8rpx; font-size:30rpx; font-weight:900; }
.sync-note { margin-top:18rpx; padding:16rpx 18rpx; display:flex; align-items:flex-start; gap:10rpx; border:2rpx solid #bfdbfe; border-radius:16rpx; background:#eff6ff; color:#1e40af; font-size:22rpx; line-height:1.45; }
.quick-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3,1fr); gap:12rpx; }
.quick-grid view { min-width:0; padding:18rpx 12rpx; background:#fff; border:2rpx solid #dbe5f1; border-radius:16rpx; }
.quick-grid text { display:block; }
.quick-grid text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.quick-grid text:last-child { margin-top:6rpx; color:#64748b; font-size:19rpx; line-height:1.35; }
.warning-card { margin-top:18rpx; padding:18rpx; }
.warning-head { display:flex; justify-content:space-between; color:#0f172a; font-size:24rpx; font-weight:900; }
.warning-head text:last-child { color:#dc2626; }
.conflict-head { margin-top:20rpx; padding-top:18rpx; border-top:2rpx solid #eef2f7; }
.risk-empty { padding:20rpx 0; color:#94a3b8; font-size:22rpx; text-align:center; }
.warning-row { margin-top:12rpx; padding:12rpx; border-radius:14rpx; background:#fff7ed; }
.warning-row.conflict { background:#fef2f2; }
.warning-row text { display:block; }
.warning-row text:first-child { color:#9a3412; font-size:23rpx; font-weight:900; }
.warning-row text:last-child { margin-top:4rpx; color:#b45309; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tab-row { margin-top:18rpx; padding:8rpx; background:#eaf1fb; border-radius:18rpx; display:grid; grid-template-columns:repeat(4,1fr); gap:8rpx; }
.tab-item { height:60rpx; border-radius:14rpx; display:flex; align-items:center; justify-content:center; color:#64748b; font-size:23rpx; font-weight:800; }
.tab-item.active { color:#fff; background:#2563eb; }
.search-card { margin-top:18rpx; padding:12rpx; display:flex; align-items:center; gap:12rpx; }
.search-card :deep(.uni-easyinput) { flex:1; min-width:0; }
.new-btn,.submit-btn { border:0; border-radius:18rpx; background:#2563eb; color:#fff; font-weight:900; }
.new-btn { width:72rpx; height:72rpx; display:flex; align-items:center; justify-content:center; padding:0; margin:0; }
.filter-card { margin-top:14rpx; padding:12rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; align-items:center; }
.filter-card.library { grid-template-columns:1fr 1fr 1fr; }
.filter-card :deep(.uni-select) { border-color:#dbe5f1; border-radius:16rpx; }
.check-filter,.check-row { display:flex; align-items:center; gap:8rpx; color:#334155; font-size:24rpx; }
.state-card { margin:24rpx; padding:60rpx 24rpx; display:flex; flex-direction:column; align-items:center; text-align:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.tooling-card { margin:18rpx 24rpx 0; padding:22rpx; }
.card-head { display:flex; align-items:flex-start; gap:16rpx; }
.card-main { flex:1; min-width:0; }
.card-title { display:block; color:#0f172a; font-size:30rpx; line-height:1.3; font-weight:900; word-break:break-all; }
.card-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-chip { flex:none; padding:8rpx 14rpx; border-radius:999rpx; font-size:22rpx; font-weight:900; }
.status-chip.ok { color:#047857; background:#d1fae5; }
.status-chip.info { color:#2563eb; background:#dbeafe; }
.status-chip.warn { color:#b45309; background:#fef3c7; }
.status-chip.danger { color:#be123c; background:#ffe4e6; }
.status-chip.muted { color:#64748b; background:#f1f5f9; }
.info-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3,1fr); gap:12rpx; }
.info-grid view { min-width:0; padding:14rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; }
.info-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.info-grid text:first-child { color:#64748b; font-size:20rpx; }
.info-grid text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.remark-box { margin-top:16rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; color:#334155; font-size:22rpx; line-height:1.45; }
.card-actions { margin-top:16rpx; display:flex; justify-content:flex-end; gap:10rpx; flex-wrap:wrap; }
.mini-btn { height:56rpx; min-width:108rpx; margin:0; padding:0 18rpx; border:0; border-radius:14rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; line-height:56rpx; }
.mini-btn.danger { color:#be123c; background:#ffe4e6; }
.popup-panel { max-height:82vh; padding:24rpx; border-radius:28rpx 28rpx 0 0; box-sizing:border-box; overflow-y:auto; }
.popup-head { display:flex; align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; }
.popup-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.popup-close { width:64rpx; height:64rpx; border-radius:999rpx; background:#f8fafc; }
.form-body { padding-top:18rpx; }
.field-block { margin-bottom:16rpx; }
.field-block > text { display:block; margin-bottom:8rpx; color:#334155; font-size:23rpx; font-weight:800; }
.text-input { height:72rpx; padding:0 18rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#f8fafc; color:#0f172a; font-size:25rpx; box-sizing:border-box; }
.textarea-input { width:100%; min-height:150rpx; padding:18rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#f8fafc; color:#0f172a; font-size:25rpx; box-sizing:border-box; }
.field-block :deep(.uni-select),.field-block :deep(.uni-date-x) { border-color:#dbe5f1; border-radius:16rpx; }
.two-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; align-items:end; }
.check-row { min-height:72rpx; margin-bottom:16rpx; }
.submit-btn { width:100%; height:84rpx; font-size:28rpx; }
.detail-list { margin-top:18rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-list view { min-width:0; padding:16rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; }
.detail-list text { display:block; }
.detail-list text:first-child { color:#64748b; font-size:21rpx; }
.detail-list text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; word-break:break-all; }
.stat-popup { min-height:36vh; }
.popup-loading { padding:60rpx 0; color:#64748b; font-size:24rpx; text-align:center; }
.stat-row-card { margin-top:14rpx; padding:18rpx; border:2rpx solid #e2e8f0; border-radius:16rpx; background:#f8fafc; }
.stat-row-head { display:flex; justify-content:space-between; gap:14rpx; }
.stat-row-head text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.stat-row-head text:last-child { flex:none; color:#2563eb; font-size:21rpx; font-weight:800; }
.stat-row-desc { display:block; margin-top:8rpx; color:#64748b; font-size:21rpx; line-height:1.45; word-break:break-all; }
.page-bottom-space { height:34rpx; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
