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
      loading-more-no-more-text="没有更多记录"
      loading-more-default-text="上拉加载更多记录"
      @query="queryRows"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">排产管理 / 资源配置</text>
            <text class="page-title">排班配置</text>
            <text class="page-subtitle">管理工人、班次模板、工人排班和设备分配</text>
          </view>
          <button class="new-btn" @click="openForm">新增</button>
        </view>

        <view class="stats-grid">
          <view><text>工人</text><text>{{ counts.workers }}</text></view>
          <view><text>班次</text><text>{{ counts.shifts }}</text></view>
          <view><text>排班</text><text>{{ counts.workerShifts }}</text></view>
          <view><text>分配</text><text>{{ counts.assignments }}</text></view>
        </view>

        <view class="tab-row">
          <view
            v-for="tab in tabs"
            :key="tab.key"
            :class="['tab-item', { active: activeTab === tab.key }]"
            @click="switchTab(tab.key)"
          >
            <text>{{ tab.label }}</text>
          </view>
        </view>

        <view class="search-card">
          <uni-easyinput
            v-model="searchText"
            :placeholder="searchPlaceholder"
            :input-border="false"
            :styles="inputStyles"
            @confirm="reloadRows"
          />
          <button class="icon-btn" :disabled="loading" @click="reloadData">
            <uni-icons type="refresh" size="18" color="#2563eb" />
          </button>
        </view>
      </view>

      <view v-if="loading" class="state-card">
        <uni-icons type="spinner-cycle" size="34" color="#2563eb" />
        <text class="empty-title">正在加载排班配置</text>
        <text class="empty-desc">同步工人、班次和设备分配信息</text>
      </view>

      <view v-else-if="loaded && !filteredRows.length" class="state-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无配置记录</text>
        <text class="empty-desc">请调整搜索条件或新增记录</text>
      </view>

      <view v-for="item in visibleRows" :key="rowKey(item)" class="config-card">
        <view class="card-head">
          <view class="card-main">
            <text class="card-title">{{ rowTitle(item) }}</text>
            <text class="card-subtitle">{{ rowSubtitle(item) }}</text>
          </view>
          <text :class="['status-chip', item.is_active === false ? 'off' : 'on']">{{ item.is_active === false ? '停用' : '启用' }}</text>
        </view>

        <view class="info-grid">
          <view v-for="field in rowFields(item)" :key="field.label">
            <text>{{ field.label }}</text>
            <text>{{ field.value }}</text>
          </view>
        </view>

        <view class="card-footer">
          <text>{{ displayText(item.remark, '暂无备注') }}</text>
          <view class="card-actions">
            <button class="mini-btn" @click="editRow(item)">编辑</button>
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
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">{{ activeTabLabel }}</text>
          </view>
          <button class="popup-close" @click="closeForm">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view class="form-body">
          <template v-if="activeTab === 'workers'">
            <view class="field-block"><text>工号</text><input v-model="form.worker_code" class="text-input" placeholder="请输入工号" /></view>
            <view class="field-block"><text>姓名</text><input v-model="form.worker_name" class="text-input" placeholder="请输入姓名" /></view>
            <view class="field-block"><text>班组</text><input v-model="form.team_name" class="text-input" placeholder="请输入班组" /></view>
          </template>

          <template v-else-if="activeTab === 'shifts'">
            <view class="field-block"><text>班次编码</text><input v-model="form.shift_code" class="text-input" placeholder="如 DAY" /></view>
            <view class="field-block"><text>班次名称</text><input v-model="form.shift_name" class="text-input" placeholder="如 白班" /></view>
            <view class="two-grid">
              <view class="field-block"><text>开始</text><input v-model="form.start_time" class="text-input" placeholder="08:00:00" /></view>
              <view class="field-block"><text>结束</text><input v-model="form.end_time" class="text-input" placeholder="20:00:00" /></view>
            </view>
            <label class="check-row"><checkbox :checked="form.cross_day" @click="form.cross_day = !form.cross_day" />跨天班次</label>
          </template>

          <template v-else-if="activeTab === 'workerShifts'">
            <view class="field-block"><text>工人</text><uni-data-select v-model="form.worker_code" :localdata="workerOptions" /></view>
            <view class="field-block"><text>班次模板</text><uni-data-select v-model="form.shift_template_id" :localdata="shiftOptions" /></view>
            <view class="field-block"><text>排班日期</text><uni-datetime-picker v-model="form.shift_date" type="date" :clear-icon="false" /></view>
            <view class="field-block"><text>开始时间</text><uni-datetime-picker v-model="form.effective_start" type="datetime" :clear-icon="false" /></view>
            <view class="field-block"><text>结束时间</text><uni-datetime-picker v-model="form.effective_end" type="datetime" :clear-icon="false" /></view>
          </template>

          <template v-else>
            <view class="field-block"><text>工人</text><uni-data-select v-model="form.worker_code" :localdata="workerOptions" /></view>
            <view class="field-block"><text>设备编号</text><input v-model="form.resource_id" class="text-input" placeholder="请输入设备编号" /></view>
            <view class="field-block"><text>关联排班</text><uni-data-select v-model="form.worker_shift_id" :localdata="workerShiftOptions" /></view>
            <view class="field-block"><text>开始时间</text><uni-datetime-picker v-model="form.effective_start" type="datetime" :clear-icon="false" /></view>
            <view class="field-block"><text>结束时间</text><uni-datetime-picker v-model="form.effective_end" type="datetime" :clear-icon="false" /></view>
            <view class="field-block"><text>优先级</text><input v-model.number="form.priority" class="text-input" type="number" placeholder="0" /></view>
          </template>

          <view class="field-block"><text>备注</text><input v-model="form.remark" class="text-input" placeholder="可选" /></view>
          <label class="check-row"><checkbox :checked="form.is_active" @click="form.is_active = !form.is_active" />启用</label>
          <button class="submit-btn" :disabled="saving" @click="submitForm">{{ saving ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../constants/app'
import { workerConfigApi } from '../../api/scheduling/workerConfig'
import { authGuard } from '../../router/guard'

const paging = ref(null)
const formPopup = ref(null)

const tabs = [
  { key: 'workers', label: '工人' },
  { key: 'shifts', label: '班次' },
  { key: 'workerShifts', label: '排班' },
  { key: 'assignments', label: '分配' },
]

const idFields = {
  workers: 'worker_id',
  shifts: 'shift_template_id',
  workerShifts: 'worker_shift_id',
  assignments: 'assignment_id',
}

const activeTab = ref('workers')
const initialized = ref(false)
const visibleRows = ref([])
const loading = ref(false)
const loaded = ref(false)
const saving = ref(false)
const searchText = ref('')
const formMode = ref('create')
const form = ref(createEmptyForm())
const lists = ref({
  workers: [],
  shifts: [],
  workerShifts: [],
  assignments: [],
})

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderRadius: '16rpx',
  color: '#0f172a',
}

const counts = computed(() => ({
  workers: lists.value.workers.length,
  shifts: lists.value.shifts.length,
  workerShifts: lists.value.workerShifts.length,
  assignments: lists.value.assignments.length,
}))
const activeRows = computed(() => lists.value[activeTab.value] || [])
const activeTabLabel = computed(() => tabs.find((tab) => tab.key === activeTab.value)?.label || '')
const formTitle = computed(() => `${formMode.value === 'edit' ? '编辑' : '新增'}${activeTabLabel.value}`)
const searchPlaceholder = computed(() => `搜索${activeTabLabel.value}配置`)
const workerOptions = computed(() => lists.value.workers.map((row) => ({
  text: `${row.worker_code} ${row.worker_name || ''}`.trim(),
  value: row.worker_code,
})))
const shiftOptions = computed(() => lists.value.shifts.map((row) => ({
  text: `${row.shift_code} ${row.shift_name || ''}`.trim(),
  value: row.shift_template_id,
})))
const workerShiftOptions = computed(() => [
  { text: '不关联排班', value: '' },
  ...lists.value.workerShifts.map((row) => ({
    text: `${row.worker_name || row.worker_code} ${row.shift_date}`,
    value: row.worker_shift_id,
  })),
])

const filteredRows = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  if (!keyword) return activeRows.value
  return activeRows.value.filter((row) => Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(keyword)))
})

function createEmptyForm() {
  return {
    worker_id: '',
    worker_code: '',
    worker_name: '',
    team_name: '',
    shift_template_id: '',
    shift_code: '',
    shift_name: '',
    start_time: '08:00:00',
    end_time: '20:00:00',
    cross_day: false,
    worker_shift_id: '',
    shift_date: todayText(),
    effective_start: `${todayText()} 08:00:00`,
    effective_end: `${todayText()} 20:00:00`,
    assignment_id: '',
    resource_id: '',
    priority: 0,
    is_active: true,
    remark: '',
  }
}

function todayText() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}

function dateText(value) {
  const text = String(value || '').trim()
  return text ? text.replace('T', ' ').replace(/\.\d+/, '').slice(0, 16) : '-'
}

function rowKey(item) {
  return item[idFields[activeTab.value]] || JSON.stringify(item)
}

function rowTitle(item) {
  if (activeTab.value === 'workers') return `${displayText(item.worker_code)} ${displayText(item.worker_name, '')}`.trim()
  if (activeTab.value === 'shifts') return `${displayText(item.shift_code)} ${displayText(item.shift_name, '')}`.trim()
  if (activeTab.value === 'workerShifts') return `${displayText(item.worker_name || item.worker_code)} / ${displayText(item.shift_date)}`
  return `${displayText(item.worker_name || item.worker_code)} -> ${displayText(item.resource_id)}`
}

function rowSubtitle(item) {
  if (activeTab.value === 'workers') return displayText(item.team_name, '未设置班组')
  if (activeTab.value === 'shifts') return `${displayText(item.start_time)} ~ ${displayText(item.end_time)}${item.cross_day ? ' / 跨天' : ''}`
  if (activeTab.value === 'workerShifts') return `${dateText(item.effective_start)} ~ ${dateText(item.effective_end)}`
  return `${dateText(item.effective_start)} ~ ${dateText(item.effective_end)}`
}

function rowFields(item) {
  if (activeTab.value === 'workers') {
    return [
      { label: '工号', value: displayText(item.worker_code) },
      { label: '姓名', value: displayText(item.worker_name) },
      { label: '班组', value: displayText(item.team_name) },
    ]
  }
  if (activeTab.value === 'shifts') {
    return [
      { label: '编码', value: displayText(item.shift_code) },
      { label: '开始', value: displayText(item.start_time) },
      { label: '结束', value: displayText(item.end_time) },
    ]
  }
  if (activeTab.value === 'workerShifts') {
    return [
      { label: '工人', value: displayText(item.worker_code) },
      { label: '日期', value: displayText(item.shift_date) },
      { label: '来源', value: displayText(item.source_type) },
    ]
  }
  return [
    { label: '工人', value: displayText(item.worker_code) },
    { label: '设备', value: displayText(item.resource_id) },
    { label: '优先级', value: displayText(item.priority) },
  ]
}

function completePaging(pageNo, pageSize) {
  const list = filteredRows.value
  const start = (pageNo - 1) * pageSize
  paging.value?.completeByTotal(list.slice(start, start + pageSize), list.length)
}

async function queryRows(pageNo = 1, pageSize = 12) {
  if (!loaded.value) await loadAll()
  completePaging(pageNo, pageSize)
}

async function loadAll() {
  loading.value = true
  try {
    const results = await Promise.all(tabs.map((tab) => workerConfigApi.list(tab.key)))
    const next = { workers: [], shifts: [], workerShifts: [], assignments: [] }
    tabs.forEach((tab, index) => {
      const response = results[index]
      if (response.code !== API_CODE_SUCCESS) {
        uni.showToast({ title: response.msg || '加载失败', icon: 'none' })
      }
      next[tab.key] = Array.isArray(response.data?.rows) ? response.data.rows : []
    })
    lists.value = next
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
  await loadAll()
  reloadRows()
}

function switchTab(key) {
  activeTab.value = key
  searchText.value = ''
  reloadRows()
}

function openForm() {
  formMode.value = 'create'
  form.value = createEmptyForm()
  formPopup.value?.open()
}

function editRow(item) {
  formMode.value = 'edit'
  form.value = { ...createEmptyForm(), ...item }
  if (activeTab.value === 'shifts') {
    form.value.shift_code = item.shift_code
    form.value.shift_name = item.shift_name
  }
  formPopup.value?.open()
}

function closeForm() {
  formPopup.value?.close()
}

function buildPayload() {
  const payload = { ...form.value }
  if (activeTab.value === 'workerShifts') payload.source_type = payload.source_type || 'template'
  if (activeTab.value !== 'assignments') delete payload.assignment_id
  if (activeTab.value !== 'workerShifts' && activeTab.value !== 'assignments') delete payload.worker_shift_id
  return payload
}

async function submitForm() {
  if (!validateForm()) return
  saving.value = true
  try {
    const response = await workerConfigApi.save(activeTab.value, buildPayload())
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

function validateForm() {
  if (activeTab.value === 'workers' && !form.value.worker_code) return toast('请填写工号')
  if (activeTab.value === 'shifts' && !form.value.shift_code) return toast('请填写班次编码')
  if (activeTab.value === 'workerShifts' && !form.value.worker_code) return toast('请选择工人')
  if (activeTab.value === 'workerShifts' && (!form.value.effective_start || !form.value.effective_end)) return toast('请选择排班时间')
  if (activeTab.value === 'assignments' && !form.value.worker_code) return toast('请选择工人')
  if (activeTab.value === 'assignments' && !form.value.resource_id) return toast('请填写设备编号')
  if (activeTab.value === 'assignments' && (!form.value.effective_start || !form.value.effective_end)) return toast('请选择分配时间')
  return true
}

function toast(title) {
  uni.showToast({ title, icon: 'none' })
  return false
}

function removeRow(item) {
  uni.showModal({
    title: '确认删除',
    content: `删除 ${rowTitle(item)}？`,
    success: async ({ confirm }) => {
      if (!confirm) return
      const idField = idFields[activeTab.value]
      const response = await workerConfigApi.remove(activeTab.value, { [idField]: item[idField] })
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
  initialized.value = await authGuard(['scheduling:workerCoverage:list', 'scheduling:workerConfig:list', 'scheduling:machine:list'])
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
.summary-card,.search-card,.config-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#2563eb; font-size:22rpx; font-weight:800; }
.page-title { display:block; margin-top:8rpx; color:#0f172a; font-size:36rpx; line-height:1.2; font-weight:900; }
.page-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:24rpx; line-height:1.45; }
.new-btn,.submit-btn { border:0; border-radius:18rpx; background:#2563eb; color:#fff; font-weight:900; }
.new-btn { width:112rpx; height:72rpx; font-size:24rpx; }
.stats-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(4,1fr); gap:12rpx; }
.stats-grid view { min-width:0; padding:16rpx 8rpx; background:#fff; border:2rpx solid #e2e8f0; border-radius:18rpx; text-align:center; }
.stats-grid text { display:block; }
.stats-grid text:first-child { color:#64748b; font-size:20rpx; }
.stats-grid text:last-child { margin-top:8rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.tab-row { margin-top:18rpx; padding:8rpx; background:#eaf1fb; border-radius:18rpx; display:grid; grid-template-columns:repeat(4,1fr); gap:8rpx; }
.tab-item { height:60rpx; border-radius:14rpx; display:flex; align-items:center; justify-content:center; color:#64748b; font-size:23rpx; font-weight:800; }
.tab-item.active { color:#fff; background:#2563eb; }
.search-card { margin-top:18rpx; padding:12rpx; display:flex; align-items:center; gap:12rpx; }
.search-card :deep(.uni-easyinput) { flex:1; min-width:0; }
.icon-btn,.popup-close { border:0; padding:0; margin:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.icon-btn { width:72rpx; height:72rpx; border-radius:18rpx; background:#eff6ff; }
.state-card { margin:24rpx; padding:60rpx 24rpx; display:flex; flex-direction:column; align-items:center; text-align:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.config-card { margin:18rpx 24rpx 0; padding:22rpx; }
.card-head { display:flex; align-items:flex-start; gap:16rpx; }
.card-main { flex:1; min-width:0; }
.card-title { display:block; color:#0f172a; font-size:30rpx; line-height:1.3; font-weight:900; word-break:break-all; }
.card-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.status-chip { flex:none; padding:8rpx 14rpx; border-radius:999rpx; font-size:22rpx; font-weight:900; }
.status-chip.on { color:#047857; background:#d1fae5; }
.status-chip.off { color:#be123c; background:#ffe4e6; }
.info-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3,1fr); gap:12rpx; }
.info-grid view { min-width:0; padding:14rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; }
.info-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.info-grid text:first-child { color:#64748b; font-size:20rpx; }
.info-grid text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.card-footer { margin-top:16rpx; display:flex; align-items:center; justify-content:space-between; gap:14rpx; color:#64748b; font-size:22rpx; }
.card-footer > text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { display:flex; gap:10rpx; }
.mini-btn { height:52rpx; min-width:88rpx; border:0; border-radius:14rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; }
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
.check-row { margin:8rpx 0 20rpx; display:flex; align-items:center; gap:8rpx; color:#334155; font-size:24rpx; }
.submit-btn { width:100%; height:84rpx; font-size:28rpx; }
.page-bottom-space { height:34rpx; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
