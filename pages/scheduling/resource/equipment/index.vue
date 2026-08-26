<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="visibleRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="12"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多设备"
      loading-more-default-text="上拉加载更多设备"
      @query="queryRows"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">排产管理 / 资源配置</text>
            <text class="page-title">设备管理</text>
            <text class="page-subtitle">维护设备状态、加工能力、维修窗口和未来任务重排</text>
          </view>
          <button class="new-btn" @click="openForm">新增</button>
        </view>

        <view class="stats-grid">
          <view><text>设备</text><text>{{ rows.length }}</text></view>
          <view><text>在用</text><text>{{ activeCount }}</text></view>
          <view><text>停用</text><text>{{ inactiveCount }}</text></view>
          <view><text>预留</text><text>{{ reservedCount }}</text></view>
        </view>

        <view class="reserve-card">
          <view>
            <text>设备预留比例</text>
            <text>{{ reservePercent }}%</text>
          </view>
          <slider :value="reservePercent" :min="0" :max="80" :step="5" activeColor="#2563eb" @change="changeReservePercent" />
          <button class="reserve-btn" :disabled="savingReserve" @click="saveReserveConfig">保存预留</button>
        </view>

        <view class="search-card">
          <uni-easyinput
            v-model="searchText"
            placeholder="搜索编号 / 名称 / 类别 / 工艺"
            :input-border="false"
            :styles="inputStyles"
            @confirm="reloadRows"
          />
          <button class="icon-btn" :disabled="loading" @click="reloadData">
            <uni-icons type="refresh" size="18" color="#2563eb" />
          </button>
        </view>

        <view class="filter-card">
          <uni-data-select v-model="statusFilter" :localdata="statusOptions" :clear="false" @change="reloadRows" />
          <uni-data-select v-model="categoryFilter" :localdata="categoryOptions" :clear="false" @change="reloadRows" />
        </view>
      </view>

      <view v-if="loading" class="state-card">
        <uni-icons type="spinner-cycle" size="34" color="#2563eb" />
        <text class="empty-title">正在加载设备档案</text>
        <text class="empty-desc">同步资源配置中的设备、工艺能力和预留策略</text>
      </view>

      <view v-else-if="loaded && !filteredRows.length" class="state-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无设备档案</text>
        <text class="empty-desc">请调整筛选条件或新增设备</text>
      </view>

      <view v-for="item in visibleRows" :key="item.name" class="equipment-card" @click="openDetail(item)">
        <view class="equipment-head">
          <view class="equipment-main">
            <view class="title-line">
              <text class="equipment-title">{{ displayText(item.description || item.name, '未命名设备') }}</text>
              <text v-if="item.is_reserved" class="reserved-chip">预留</text>
            </view>
            <text class="equipment-subtitle">{{ displayText(item.name) }} / {{ displayText(item.category, '未分类') }}</text>
          </view>
          <text :class="['status-chip', machineStatusClass(item.machine_status)]">{{ displayText(item.machine_status, '未知') }}</text>
        </view>

        <view class="metric-grid">
          <view><text>产能</text><text>{{ formatCapacity(item) }}</text></view>
          <view><text>品牌</text><text>{{ displayText(item.brand) }}</text></view>
          <view><text>型号</text><text>{{ displayText(item.equipment_model) }}</text></view>
          <view><text>控制系统</text><text>{{ displayText(item.system_software) }}</text></view>
          <view><text>车间</text><text>{{ displayText(item.workshop) }}</text></view>
          <view><text>投产时间</text><text>{{ displayText(item.commission_date) }}</text></view>
        </view>

        <view class="process-box">
          <text>{{ processText(item) }}</text>
          <text>行程 {{ displayText(item.machine_stroke) }} / 精度 {{ displayText(item.machining_precision) }}</text>
          <text>加工范围 {{ displayText(item.part_size_range) }}</text>
        </view>

        <view class="card-footer">
          <text>{{ maintenanceText(item) }}</text>
          <view class="card-actions" @click.stop>
            <button class="mini-btn" @click="editRow(item)">编辑</button>
            <button class="mini-btn warn" @click="rescheduleRow(item)">重排</button>
            <button class="mini-btn danger" @click="removeRow(item)">删除</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formMode === 'edit' ? '编辑设备' : '新增设备' }}</text>
            <text class="popup-subtitle">设备编号、状态、能力和支持工艺</text>
          </view>
          <button class="popup-close" @click="closeForm">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view class="form-body">
          <view class="field-block"><text>设备编号</text><input v-model="form.name" class="text-input" :disabled="formMode === 'edit'" placeholder="请输入设备编号" /></view>
          <view class="field-block"><text>设备名称</text><input v-model="form.description" class="text-input" placeholder="请输入设备名称" /></view>
          <view class="two-grid">
            <view class="field-block"><text>类别</text><input v-model="form.category" class="text-input" placeholder="CNC / EDM" /></view>
            <view class="field-block"><text>车间</text><input v-model="form.workshop" class="text-input" placeholder="default" /></view>
          </view>
          <view class="two-grid">
            <view class="field-block"><text>状态</text><uni-data-select v-model="form.machine_status" :localdata="machineStatusOptions" /></view>
            <view class="field-block"><text>额定产能(h)</text><input v-model.number="form.rated_capacity_hours" class="text-input" type="digit" /></view>
          </view>
          <view class="two-grid">
            <view class="field-block"><text>品牌</text><input v-model="form.brand" class="text-input" /></view>
            <view class="field-block"><text>型号</text><input v-model="form.equipment_model" class="text-input" /></view>
          </view>
          <view class="field-block"><text>控制系统</text><input v-model="form.system_software" class="text-input" /></view>
          <view class="field-block"><text>行程/范围</text><input v-model="form.machine_stroke" class="text-input" placeholder="如 800x500x500" /></view>
          <view class="field-block"><text>加工范围</text><input v-model="form.part_size_range" class="text-input" /></view>
          <view class="two-grid">
            <view class="field-block"><text>投产时间</text><input v-model="form.commission_date" class="text-input" placeholder="如 2016-03-01" /></view>
            <view class="field-block"><text>加工精度</text><input v-model.number="form.machining_precision" class="text-input" type="digit" /></view>
          </view>
          <view class="two-grid">
            <view class="field-block"><text>维修开始</text><uni-datetime-picker v-model="form.maintenance_start" type="datetime" :clear-icon="true" /></view>
            <view class="field-block"><text>维修结束</text><uni-datetime-picker v-model="form.maintenance_end" type="datetime" :clear-icon="true" /></view>
          </view>
          <view class="field-block"><text>产能</text><input v-model="form.capacity_text" class="text-input" placeholder="例如 8小时/天" /></view>
          <view class="field-block">
            <text>支持工艺</text>
            <view class="process-select">
              <label v-for="item in processCatalog" :key="item.value" class="process-option">
                <checkbox :checked="form.supported_process_types.includes(item.value)" @click="toggleProcess(item.value)" />
                <text>{{ item.label || item.value }}</text>
              </label>
            </view>
          </view>
          <view class="field-block"><text>备注</text><input v-model="form.remark" class="text-input" /></view>
          <button class="submit-btn" :disabled="saving" @click="submitForm">{{ saving ? '保存中...' : '保存设备' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.description || detail.name, '设备详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.name) }}</text>
          </view>
          <button class="popup-close" @click="detailPopup?.close()">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="detail-grid">
          <view><text>类别</text><text>{{ displayText(detail.category) }}</text></view>
          <view><text>状态</text><text>{{ displayText(detail.machine_status) }}</text></view>
          <view><text>品牌</text><text>{{ displayText(detail.brand) }}</text></view>
          <view><text>控制系统</text><text>{{ displayText(detail.system_software) }}</text></view>
          <view><text>型号</text><text>{{ displayText(detail.equipment_model) }}</text></view>
          <view><text>产能</text><text>{{ formatCapacity(detail) }}</text></view>
          <view><text>车间</text><text>{{ displayText(detail.workshop) }}</text></view>
          <view><text>投产时间</text><text>{{ displayText(detail.commission_date) }}</text></view>
          <view><text>精度</text><text>{{ displayText(detail.machining_precision) }}</text></view>
          <view><text>行程</text><text>{{ displayText(detail.machine_stroke) }}</text></view>
        </view>
        <view class="detail-section">
          <text>支持工艺</text>
          <text>{{ processText(detail) }}</text>
        </view>
        <view class="detail-section">
          <text>维修窗口</text>
          <text>{{ maintenanceText(detail) }}</text>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../constants/app'
import { schedulingEquipmentApi } from '../../api/scheduling/equipment'
import { authGuard } from '../../router/guard'

const paging = ref(null)
const formPopup = ref(null)
const detailPopup = ref(null)

const initialized = ref(false)
const loading = ref(false)
const loaded = ref(false)
const saving = ref(false)
const savingReserve = ref(false)
const rows = ref([])
const visibleRows = ref([])
const processCatalog = ref([])
const reserveConfig = ref({})
const searchText = ref('')
const statusFilter = ref('all')
const categoryFilter = ref('all')
const reservePercent = ref(0)
const formMode = ref('create')
const form = ref(createEmptyForm())
const detail = ref({})

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderRadius: '16rpx',
  color: '#0f172a',
}

const DEVICE_CATEGORY_OPTIONS = ['数控加工中心', '磨床', '电加工']
const DISPLAY_TEXT_MAP = new Map([
  ['璁惧绠＄悊', '设备管理'],
  ['璁惧绫诲埆', '设备类别'],
  ['鏁版帶鍔犲伐涓績', '数控加工中心'],
  ['纾ㄥ簥', '磨床'],
  ['鐢靛姞宸?', '电加工'],
  ['鍔犲伐閮?', '加工部'],
  ['鍦ㄧ敤', '在用'],
  ['寰呯淮淇?', '待维修'],
  ['缁翠慨涓?', '维修中'],
  ['鏁呴殰鍋滄満', '故障停机'],
  ['缁翠慨', '维修'],
  ['鍋滅敤', '停用'],
])

const statusOptions = [
  { text: '全部状态', value: 'all' },
  { text: '在用', value: 'active' },
  { text: '停用', value: 'inactive' },
  { text: '维修', value: 'maintenance' },
  { text: '其他', value: 'other' },
]

const machineStatusOptions = [
  { text: '在用', value: '在用' },
  { text: '待维修', value: '待维修' },
  { text: '维修中', value: '维修中' },
  { text: '故障停机', value: '故障停机' },
  { text: '停用', value: '停用' },
  { text: '维修', value: '维修' },
]

const activeCount = computed(() => rows.value.filter((item) => statusBucket(item.machine_status) === 'active').length)
const inactiveCount = computed(() => rows.value.filter((item) => statusBucket(item.machine_status) === 'inactive').length)
const reservedCount = computed(() => rows.value.filter((item) => item.is_reserved).length)
const categoryOptions = computed(() => [
  { text: '全部类别', value: 'all' },
  ...Array.from(new Set([...DEVICE_CATEGORY_OPTIONS, ...rows.value.map((item) => displayText(item.category, '')).filter(Boolean)]))
    .map((value) => ({ text: value, value })),
])

const filteredRows = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  return rows.value.filter((item) => {
    if (statusFilter.value !== 'all' && statusBucket(item.machine_status) !== statusFilter.value) return false
    if (categoryFilter.value !== 'all' && item.category !== categoryFilter.value) return false
    if (!keyword) return true
    return [
      item.name,
      item.description,
      item.category,
      item.machine_status,
      item.brand,
      item.equipment_model,
      item.supported_process_display,
      ...(Array.isArray(item.supported_process_labels) ? item.supported_process_labels : []),
    ].some((value) => String(value || '').toLowerCase().includes(keyword))
  })
})

function createEmptyForm() {
  return {
    name: '',
    description: '',
    category: '',
    workshop: '加工部',
    machine_status: '在用',
    rated_capacity_hours: 8,
    brand: '',
    machine_stroke: '',
    equipment_model: '',
    machining_precision: '',
    capacity_text: '',
    system_software: '',
    part_size_range: '',
    maintenance_start: '',
    maintenance_end: '',
    supported_process_types: [],
    remark: '',
  }
}

function normalizeDisplayText(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  let normalized = raw
  for (const [source, target] of DISPLAY_TEXT_MAP.entries()) {
    normalized = normalized.replaceAll(source, target)
  }
  return normalized
}

function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}

function formatCapacity(record = {}) {
  const text = String(record.capacity_text || '').trim()
  if (text) return text
  const value = Number(record.rated_capacity_hours)
  if (Number.isFinite(value) && value > 0) {
    const display = Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '')
    return `${display}小时/天`
  }
  return '-'
}

function dateText(value) {
  const text = String(value || '').trim()
  return text ? text.replace('T', ' ').replace(/\.\d+/, '').slice(0, 16) : ''
}

function statusBucket(value) {
  const text = String(value || '').trim()
  if (text === '在用' || /active|enabled|running/i.test(text)) return 'active'
  if (text === '停用' || /inactive|disabled|stopped/i.test(text)) return 'inactive'
  if (text.includes('修') || /repair|maintenance/i.test(text)) return 'maintenance'
  return 'other'
}

function machineStatusClass(value) {
  return statusBucket(value)
}

function processText(item = {}) {
  const labels = Array.isArray(item.supported_process_labels) ? item.supported_process_labels : []
  if (labels.length) return labels.join('、')
  const types = Array.isArray(item.supported_process_types) ? item.supported_process_types : []
  return types.length ? types.join('、') : '未维护支持工艺'
}

function maintenanceText(item = {}) {
  const start = dateText(item.maintenance_start)
  const end = dateText(item.maintenance_end)
  return start || end ? `维修 ${start || '-'} ~ ${end || '-'}` : '无维修窗口'
}

function normalizeRow(row = {}) {
  return {
    ...row,
    category: normalizeDisplayText(row.category),
    description: normalizeDisplayText(row.description),
    workshop: normalizeDisplayText(row.workshop),
    machine_status: normalizeDisplayText(row.machine_status),
    raw_machine_status: normalizeDisplayText(row.raw_machine_status),
    supported_process_display: normalizeDisplayText(row.supported_process_display),
    supported_process_types: Array.isArray(row.supported_process_types) ? row.supported_process_types : [],
    supported_process_labels: Array.isArray(row.supported_process_labels) ? row.supported_process_labels : [],
  }
}

function completePaging(pageNo, pageSize) {
  const list = filteredRows.value
  const start = (pageNo - 1) * pageSize
  paging.value?.completeByTotal(list.slice(start, start + pageSize), list.length)
}

async function queryRows(pageNo = 1, pageSize = 12) {
  if (!loaded.value) await loadData()
  completePaging(pageNo, pageSize)
}

async function loadData() {
  loading.value = true
  try {
    const response = await schedulingEquipmentApi.list()
    if (response.code !== API_CODE_SUCCESS) {
      uni.showToast({ title: response.msg || '加载失败', icon: 'none' })
    }
    const data = response.data || {}
    rows.value = Array.isArray(data.rows) ? data.rows.map(normalizeRow) : []
    processCatalog.value = Array.isArray(data.process_catalog) ? data.process_catalog : []
    reserveConfig.value = data.reserve_config || {}
    reservePercent.value = Number(reserveConfig.value.reserve_percent ?? 0) || 0
    loaded.value = true
  } finally {
    loading.value = false
  }
}

function reloadRows() {
  paging.value?.reload()
}

async function reloadData() {
  loaded.value = false
  await loadData()
  reloadRows()
}

function changeReservePercent(event) {
  reservePercent.value = Number(event.detail?.value ?? reservePercent.value) || 0
}

async function saveReserveConfig() {
  savingReserve.value = true
  try {
    const response = await schedulingEquipmentApi.saveReserveConfig({ reserve_percent: reservePercent.value })
    if (response.code === API_CODE_SUCCESS) {
      uni.showToast({ title: '保存成功', icon: 'success' })
      await reloadData()
    } else {
      uni.showToast({ title: response.msg || '保存失败', icon: 'none' })
    }
  } finally {
    savingReserve.value = false
  }
}

function openForm() {
  formMode.value = 'create'
  form.value = createEmptyForm()
  formPopup.value?.open()
}

function editRow(item) {
  formMode.value = 'edit'
  const row = normalizeRow(item)
  form.value = {
    ...createEmptyForm(),
    ...row,
    category: normalizeDisplayText(row.category),
    workshop: normalizeDisplayText(row.workshop),
    machine_status: normalizeDisplayText(row.machine_status) || '在用',
  }
  formPopup.value?.open()
}

function closeForm() {
  formPopup.value?.close()
}

function toggleProcess(value) {
  const list = form.value.supported_process_types
  const index = list.indexOf(value)
  if (index >= 0) list.splice(index, 1)
  else list.push(value)
}

async function submitForm() {
  if (!form.value.name) {
    uni.showToast({ title: '请填写设备编号', icon: 'none' })
    return
  }
  saving.value = true
  try {
    const response = await schedulingEquipmentApi.save({
      ...form.value,
      category: normalizeDisplayText(form.value.category),
      workshop: normalizeDisplayText(form.value.workshop),
      machine_status: normalizeDisplayText(form.value.machine_status),
    })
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

function openDetail(item) {
  detail.value = item || {}
  detailPopup.value?.open()
}

function rescheduleRow(item) {
  uni.showModal({
    title: '未来任务重排',
    content: `确认对 ${displayText(item.name)} 执行未来任务重排？`,
    success: async ({ confirm }) => {
      if (!confirm) return
      const response = await schedulingEquipmentApi.rescheduleFuture({
        name: item.name,
        maintenance_start: item.maintenance_start,
        maintenance_end: item.maintenance_end,
      })
      if (response.code === API_CODE_SUCCESS) uni.showToast({ title: '重排完成', icon: 'success' })
      else uni.showToast({ title: response.msg || '重排失败', icon: 'none' })
    },
  })
}

function removeRow(item) {
  uni.showModal({
    title: '确认删除',
    content: `删除设备 ${displayText(item.name)}？`,
    success: async ({ confirm }) => {
      if (!confirm) return
      const response = await schedulingEquipmentApi.remove({ name: item.name })
      if (response.code === API_CODE_SUCCESS) {
        uni.showToast({ title: '删除成功', icon: 'success' })
        await reloadData()
      } else {
        uni.showToast({ title: response.msg || '删除失败', icon: 'none' })
      }
    },
  })
}

onMounted(async () => {
  initialized.value = await authGuard(['scheduling:equipment:list', 'scheduling:machine:list'])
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
.summary-card,.reserve-card,.search-card,.filter-card,.equipment-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#2563eb; font-size:22rpx; font-weight:800; }
.page-title { display:block; margin-top:8rpx; color:#0f172a; font-size:36rpx; line-height:1.2; font-weight:900; }
.page-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:24rpx; line-height:1.45; }
.new-btn,.submit-btn,.reserve-btn { border:0; border-radius:18rpx; background:#2563eb; color:#fff; font-weight:900; }
.new-btn { width:112rpx; height:72rpx; font-size:24rpx; }
.stats-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(4,1fr); gap:12rpx; }
.stats-grid view { min-width:0; padding:16rpx 8rpx; background:#fff; border:2rpx solid #e2e8f0; border-radius:18rpx; text-align:center; }
.stats-grid text { display:block; }
.stats-grid text:first-child { color:#64748b; font-size:20rpx; }
.stats-grid text:last-child { margin-top:8rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.reserve-card { margin-top:18rpx; padding:18rpx; display:grid; grid-template-columns:150rpx 1fr 136rpx; gap:12rpx; align-items:center; }
.reserve-card text { display:block; }
.reserve-card text:first-child { color:#64748b; font-size:20rpx; }
.reserve-card text:last-child { margin-top:4rpx; color:#0f172a; font-size:28rpx; font-weight:900; }
.reserve-btn { height:64rpx; font-size:22rpx; }
.search-card { margin-top:18rpx; padding:12rpx; display:flex; align-items:center; gap:12rpx; }
.search-card :deep(.uni-easyinput) { flex:1; min-width:0; }
.icon-btn,.popup-close { border:0; padding:0; margin:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.icon-btn { width:72rpx; height:72rpx; border-radius:18rpx; background:#eff6ff; }
.filter-card { margin-top:14rpx; padding:12rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.filter-card :deep(.uni-select) { border-color:#dbe5f1; border-radius:16rpx; }
.state-card { margin:24rpx; padding:60rpx 24rpx; display:flex; flex-direction:column; align-items:center; text-align:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.equipment-card { margin:18rpx 24rpx 0; padding:22rpx; }
.equipment-head { display:flex; align-items:flex-start; gap:16rpx; }
.equipment-main { flex:1; min-width:0; }
.title-line { display:flex; align-items:center; gap:10rpx; min-width:0; }
.equipment-title { display:block; color:#0f172a; font-size:30rpx; line-height:1.3; font-weight:900; word-break:break-all; }
.equipment-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.reserved-chip,.status-chip { flex:none; padding:7rpx 12rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; }
.reserved-chip { color:#b45309; background:#fef3c7; }
.status-chip.active { color:#047857; background:#d1fae5; }
.status-chip.inactive { color:#be123c; background:#ffe4e6; }
.status-chip.maintenance { color:#b45309; background:#fef3c7; }
.status-chip.other { color:#64748b; background:#f1f5f9; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3,1fr); gap:12rpx; }
.metric-grid view { min-width:0; padding:14rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; }
.metric-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-grid text:first-child { color:#64748b; font-size:20rpx; }
.metric-grid text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.process-box { margin-top:16rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; color:#334155; font-size:22rpx; line-height:1.45; }
.card-footer { margin-top:16rpx; display:flex; align-items:center; justify-content:space-between; gap:14rpx; color:#64748b; font-size:22rpx; }
.card-footer > text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { display:flex; gap:8rpx; }
.mini-btn { height:52rpx; min-width:78rpx; border:0; border-radius:14rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; }
.mini-btn.warn { color:#b45309; background:#fef3c7; }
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
.field-block :deep(.uni-select),.field-block :deep(.uni-date-x) { border-color:#dbe5f1; border-radius:16rpx; }
.two-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.process-select { max-height:260rpx; padding:12rpx; overflow-y:auto; background:#f8fafc; border:2rpx solid #dbe5f1; border-radius:16rpx; }
.process-option { min-height:52rpx; display:flex; align-items:center; gap:8rpx; color:#334155; font-size:23rpx; }
.submit-btn { width:100%; height:84rpx; font-size:28rpx; }
.detail-grid { margin-top:18rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-grid view,.detail-section { padding:16rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; }
.detail-grid text,.detail-section text { display:block; }
.detail-grid text:first-child,.detail-section text:first-child { color:#64748b; font-size:21rpx; }
.detail-grid text:last-child,.detail-section text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; word-break:break-all; }
.detail-section { margin-top:14rpx; }
.page-bottom-space { height:34rpx; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
