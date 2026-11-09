<template>
  <view class="page">
    <view class="top-panel">
      <!-- 日期区间 + 人员/工单搜索 -->
      <view class="filter-row">
        <view class="date-range">
          <uni-datetime-picker
            v-model="startDate"
            type="date"
            :clear-icon="false"
            class="date-picker"
            @change="handleDateChange"
          />
          <text class="date-sep">至</text>
          <uni-datetime-picker
            v-model="endDate"
            type="date"
            :clear-icon="false"
            class="date-picker"
            @change="handleDateChange"
          />
        </view>
        <view class="refresh-btn" @click="loadTasks(true)">
          <uni-icons type="refreshempty" size="18" color="#2f7df6" />
        </view>
      </view>

      <view class="quick-row">
        <text
          v-for="item in quickRanges"
          :key="item.key"
          :class="['quick-chip', activeQuick === item.key ? 'active' : '']"
          @click="applyQuickRange(item)"
        >{{ item.label }}</text>
      </view>

      <view class="search-box">
        <uni-icons type="search" size="16" color="#94a3b8" />
        <input
          v-model="keyword"
          class="search-input"
          placeholder="搜索人员 / 工单 / 零件 / 工序 / 机台"
          placeholder-class="placeholder"
          confirm-type="search"
        />
        <text v-if="keyword" class="clear-btn" @click="keyword = ''">×</text>
      </view>

      <view v-if="teamOptions.length > 1 && !lockedTeam" class="chip-row">
        <text class="chip-label">班组</text>
        <text
          :class="['filter-chip', selectedTeam === '' ? 'active' : '']"
          @click="selectTeam('')"
        >全部</text>
        <text
          v-for="team in teamOptions"
          :key="team"
          :class="['filter-chip', selectedTeam === team ? 'active' : '']"
          @click="selectTeam(team)"
        >{{ team }}</text>
      </view>
      <view v-else-if="lockedTeam" class="team-lock">
        <uni-icons type="locked" size="13" color="#64748b" />
        <text>当前账号限定：{{ lockedTeam }}</text>
      </view>

      <view class="summary-grid">
        <view class="summary-item">
          <text class="summary-value">{{ summary.total }}</text>
          <text class="summary-label">总任务{{ summary.operations && summary.operations !== summary.total ? `（${summary.operations} 道工序）` : '' }}</text>
        </view>
        <view class="summary-item">
          <text class="summary-value success">{{ summary.completed }}</text>
          <text class="summary-label">已完成</text>
        </view>
        <view class="summary-item">
          <text class="summary-value warning">{{ summary.pending }}</text>
          <text class="summary-label">待完成</text>
        </view>
        <view class="summary-item">
          <text class="summary-value">{{ summary.workers }}</text>
          <text class="summary-label">涉及人员</text>
        </view>
      </view>
    </view>

    <!-- 任务状态页签 -->
    <view class="tabs">
      <view
        v-for="tab in tabs"
        :key="tab.key"
        :class="['tab-item', activeTab === tab.key ? 'active' : '']"
        @click="activeTab = tab.key"
      >
        <text>{{ tab.label }}</text>
        <text class="tab-count">{{ tabCount(tab.key) }}</text>
      </view>
    </view>

    <!-- 工序分类筛选 -->
    <view class="chip-row dept-row">
      <text
        v-for="item in departmentOptions"
        :key="item.value"
        :class="['filter-chip', selectedDepartment === item.value ? 'active' : '']"
        @click="selectedDepartment = item.value"
      >{{ item.label }}</text>
    </view>

    <view class="list">
      <view v-if="loading" class="state-box">
        <text class="state-text">正在加载人员加工任务…</text>
      </view>

      <view v-else-if="!personRows.length" class="state-box">
        <text class="state-title">{{ emptyText }}</text>
        <text class="state-hint">可切换日期区间或清除筛选条件后重试</text>
      </view>

      <view v-for="person in personRows" :key="person.key" class="person-card">
        <view class="person-head" @click="togglePerson(person.key)">
          <view class="person-avatar">{{ person.initial }}</view>
          <view class="person-main">
            <view class="person-title-row">
              <text class="person-name">{{ person.worker }}</text>
              <text v-if="person.departmentLabel" class="dept-tag">{{ person.departmentLabel }}</text>
            </view>
            <text class="person-meta">
              {{ person.team || '未分组' }} · {{ person.shiftText }} · {{ person.total }} 道 / 完成 {{ person.completed }} 道
            </text>
          </view>
          <view class="person-side">
            <text class="person-rate">{{ person.rate }}%</text>
            <view class="mini-progress">
              <view class="mini-bar" :style="{ width: person.rate + '%' }" />
            </view>
          </view>
          <uni-icons
            :type="expandedKeys.includes(person.key) ? 'top' : 'bottom'"
            size="16"
            color="#94a3b8"
          />
        </view>

        <view v-if="expandedKeys.includes(person.key)" class="task-list">
          <view v-for="task in person.tasks" :key="task.key" class="task-item">
            <view class="task-head">
              <text class="task-title">{{ task.part_code }} · {{ task.process_label }}</text>
              <text v-if="task.shared" class="task-collab-flag">协同</text>
              <text :class="['task-status', statusClass(task)]">{{ task.status_label }}</text>
            </view>
            <view class="task-meta">
              <text class="meta-item">{{ task.order_ref || '无工单号' }}</text>
              <text class="meta-item">{{ task.device }}</text>
              <text class="meta-item">{{ task.task_date }}{{ task.shift_name ? ' ' + task.shift_name : ' 未排班' }}</text>
            </view>
            <view class="task-progress-row">
              <view class="progress-track">
                <view class="progress-bar" :style="{ width: task.progress + '%' }" />
              </view>
              <text class="progress-text">{{ task.progress }}%</text>
            </view>
            <view class="task-time">
              <text class="time-line">
                计划 {{ task.plan_start_at || '-' }} ~ {{ task.plan_end_at || '-' }}
              </text>
              <text v-if="task.actual_start_at" class="time-line actual">
                实际 {{ task.actual_start_at }} ~ {{ task.actual_end_at || '进行中' }}
              </text>
              <text v-if="task.estimated_hours" class="time-line">
                预计 {{ task.estimated_hours }}h{{ task.actual_hours ? ' · 实际 ' + task.actual_hours + 'h' : '' }}
              </text>
            </view>
            <view v-if="task.participated" class="participated-tag">参与报工</view>
            <!-- 协同报工：多人接力完成时列出每人报了什么工、在哪个机台 -->
            <view v-if="collaborators(task).length > 1" class="collab-block">
              <view class="collab-head">
                <text class="collab-title">协同报工</text>
                <text class="collab-count">{{ collaborators(task).length }} 人</text>
              </view>
              <view
                v-for="person in collaborators(task)"
                :key="task.key + '-' + person.worker"
                class="collab-person"
              >
                <view class="collab-line">
                  <text :class="['collab-name', person.is_owner ? 'owner' : '']">{{ person.worker }}</text>
                  <text class="collab-role">{{ person.role_text }}</text>
                  <text class="collab-device">{{ (person.devices || []).join('/') || '-' }}</text>
                </view>
                <text class="collab-events">{{ participantEventsText(person) }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { fetchWorkerTasks } from '../api/production/leaderTasks'

const ACCESS_PERMISSIONS = ['production:procedureWorkReport:list']

const toast = useToast()
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const tasks = ref([])
const teamOptions = ref([])
const lockedTeam = ref('')
const selectedTeam = ref('')
const keyword = ref('')
const startDate = ref('')
const endDate = ref('')
const activeQuick = ref('today')
const activeTab = ref('all')
const selectedDepartment = ref('')
const expandedKeys = ref([])

const summary = reactive({
  total: 0,
  completed: 0,
  pending: 0,
  workers: 0,
  // 协同报工让同一道工序挂在多人名下：total 是人员任务行数，operations 是工序数
  operations: 0
})

const quickRanges = [
  { key: 'today', label: '今天', days: 1 },
  { key: 'week3', label: '近 3 天', days: 3 },
  { key: 'week7', label: '近 7 天', days: 7 }
]

const tabs = [
  { key: 'all', label: '总任务' },
  { key: 'in_progress', label: '进行中' },
  { key: 'completed', label: '已完成' }
]

const departmentOptions = [
  { label: '全部', value: '' },
  { label: 'CNC', value: 'CNC' },
  { label: '线割', value: '线割' },
  { label: '磨床', value: '磨床' },
  { label: '其他', value: '其他' }
]

const DEPARTMENT_ORDER = ['CNC', '线割', '磨床', '其他']

function pad(value) {
  return String(value).padStart(2, '0')
}

/** 本地日期：不能用 toISOString（UTC），东八区 08:00 前会算成前一天 */
function formatDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function dateBefore(days) {
  const date = new Date()
  date.setDate(date.getDate() - (days - 1))
  return formatDate(date)
}

function isTaskCompleted(task = {}) {
  if (typeof task.completed === 'boolean') return task.completed
  return Number(task.progress) >= 100
}

function isInProgressTask(task = {}) {
  return !isTaskCompleted(task) && (Boolean(task.actual_start_at) || Boolean(task.actual_end_at))
}

/** 工序分类：优先按工序名识别（与 Web 端口径一致），识别不出归「其他」 */
function classifyDepartment(task = {}) {
  const label = String(task.process_label || '')
  if (/CNC|cnc|加工中心|数控/.test(label)) return 'CNC'
  if (/线割|线切割|慢走丝|中走丝|快走丝/.test(label)) return '线割'
  if (/磨/.test(label)) return '磨床'
  return '其他'
}

function workerDepartmentLabel(department) {
  const text = String(department || '').trim()
  return DEPARTMENT_ORDER.includes(text) ? text : ''
}

/** 关键字命中：人员 / 工单 / 零件 / 工序 / 机台 / 协同报工人 */
function matchKeyword(task) {
  const text = keyword.value.trim().toLowerCase()
  if (!text) return true
  const collaboratorText = collaborators(task)
    .map((person) => [person.worker, ...(person.devices || [])].filter(Boolean).join(' '))
    .join(' ')
  const haystack = [task.worker, task.order_ref, task.part_code, task.mold_code, task.process_label, task.device, collaboratorText]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return haystack.includes(text)
}

/** 协同报工人员列表（后端 participants，老数据没有该字段时返回空数组） */
function collaborators(task = {}) {
  return Array.isArray(task.participants) ? task.participants : []
}

/** 单个参与人的报工流水，压成一行：08:30 开工 · 11:00 进度 60% */
function participantEventsText(person = {}) {
  const events = Array.isArray(person.reports) ? person.reports : []
  return events
    .map((event) => {
      const time = String(event.time || '').slice(11)
      const percent = event.type === 'progress' && event.progress !== null && event.progress !== undefined
        ? ` ${event.progress}%`
        : ''
      return `${time} ${event.label}${percent}`.trim()
    })
    .filter(Boolean)
    .join(' · ')
}

// 人员/关键字/分类过滤后的任务（页签不参与，用于计算各页签数量）
const scopedTasks = computed(() => {
  return tasks.value.filter((task) => {
    if (!matchKeyword(task)) return false
    if (selectedDepartment.value && classifyDepartment(task) !== selectedDepartment.value) return false
    return true
  })
})

const inProgressTasks = computed(() => scopedTasks.value.filter(isInProgressTask))
const completedTasks = computed(() => scopedTasks.value.filter(isTaskCompleted))
const pendingTasks = computed(() => scopedTasks.value.filter((task) => !isTaskCompleted(task)))

function tabCount(key) {
  if (key === 'in_progress') return inProgressTasks.value.length
  if (key === 'completed') return completedTasks.value.length
  return scopedTasks.value.length
}

function statusClass(task = {}) {
  if (isTaskCompleted(task)) return 'done'
  return isInProgressTask(task) ? 'doing' : 'waiting'
}

const matchedTasks = computed(() => {
  if (activeTab.value === 'in_progress') return inProgressTasks.value
  if (activeTab.value === 'completed') return completedTasks.value
  return scopedTasks.value
})

/**
 * 人员分组：一人一卡。
 * 页签只决定「哪些人出现在列表里」，展开后的明细始终是该人全部任务，
 * 免得为了看全貌来回切页签。
 */
const personRows = computed(() => {
  const buckets = new Map()
  const activeKeys = new Set(matchedTasks.value.map((task) => task.key))

  scopedTasks.value.forEach((task) => {
    const name = String(task.worker || '').trim() || '未指派'
    const bucket = buckets.get(name) || {
      key: name,
      worker: name,
      initial: name.slice(0, 1),
      team: '',
      department: '',
      shifts: new Set(),
      tasks: [],
      total: 0,
      completed: 0,
      hasActive: false
    }
    if (!bucket.team && task.team) bucket.team = task.team
    if (!bucket.department && task.worker_department) bucket.department = task.worker_department
    if (task.shift_name) bucket.shifts.add(task.shift_name)
    bucket.tasks.push(task)
    bucket.total += 1
    if (isTaskCompleted(task)) bucket.completed += 1
    if (activeKeys.has(task.key)) bucket.hasActive = true
    buckets.set(name, bucket)
  })

  return [...buckets.values()]
    .filter((bucket) => bucket.hasActive)
    .map((bucket) => ({
      ...bucket,
      tasks: [...bucket.tasks].sort((left, right) =>
        Number(isTaskCompleted(left)) - Number(isTaskCompleted(right)) ||
        String(left.task_date || '').localeCompare(String(right.task_date || '')) ||
        String(left.plan_start_at || '').localeCompare(String(right.plan_start_at || ''))
      ),
      shiftText: [...bucket.shifts].join('、') || '未排班',
      departmentLabel: workerDepartmentLabel(bucket.department),
      rate: bucket.total ? Math.round((bucket.completed / bucket.total) * 100) : 0
    }))
    .sort((left, right) =>
      departmentRank(left.department) - departmentRank(right.department) ||
      String(left.team || 'zzz').localeCompare(String(right.team || 'zzz'), 'zh-CN') ||
      left.worker.localeCompare(right.worker, 'zh-CN')
    )
})

function departmentRank(department) {
  const index = DEPARTMENT_ORDER.indexOf(String(department || '').trim())
  return index >= 0 ? index : DEPARTMENT_ORDER.length
}

const emptyText = computed(() => {
  if (activeTab.value === 'completed') return '所选范围内暂无已完成任务'
  if (activeTab.value === 'in_progress') return '暂无进行中任务'
  return '所选范围内暂无人员加工任务'
})

function togglePerson(key) {
  const index = expandedKeys.value.indexOf(key)
  if (index >= 0) {
    expandedKeys.value.splice(index, 1)
  } else {
    expandedKeys.value.push(key)
  }
}

function selectTeam(team) {
  if (selectedTeam.value === team) return
  selectedTeam.value = team
  loadTasks(true)
}

function applyQuickRange(item) {
  activeQuick.value = item.key
  endDate.value = formatDate(new Date())
  startDate.value = dateBefore(item.days)
  loadTasks(true)
}

function handleDateChange() {
  if (!startDate.value || !endDate.value) return
  if (startDate.value > endDate.value) {
    const temp = startDate.value
    startDate.value = endDate.value
    endDate.value = temp
  }
  activeQuick.value = ''
  loadTasks(true)
}

/** 接口返回 { success, tasks, summary, teams, locked_team }，兼容被包一层 data 的情况 */
function unwrap(response) {
  if (response && typeof response === 'object' && Array.isArray(response.tasks)) return response
  if (response && response.data && Array.isArray(response.data.tasks)) return response.data
  return null
}

async function loadTasks(showLoading = false) {
  if (!initialized.value) return
  if (!startDate.value || !endDate.value) {
    endDate.value = formatDate(new Date())
    startDate.value = dateBefore(1)
  }
  loading.value = showLoading && !loaded.value
  try {
    const response = await fetchWorkerTasks({
      start_date: startDate.value,
      end_date: endDate.value,
      team: selectedTeam.value
    })
    const payload = unwrap(response)
    if (!payload || payload.success === false) {
      tasks.value = []
      Object.assign(summary, { total: 0, completed: 0, pending: 0, workers: 0 })
      toast.showToast(payload?.message || '加载人员加工任务失败')
      return
    }
    tasks.value = payload.tasks || []
    teamOptions.value = payload.teams || []
    lockedTeam.value = payload.locked_team || ''
    if (lockedTeam.value) selectedTeam.value = lockedTeam.value
    Object.assign(summary, {
      total: Number(payload.summary?.total) || 0,
      completed: Number(payload.summary?.completed) || 0,
      pending: Number(payload.summary?.pending) || 0,
      workers: Number(payload.summary?.workers) || 0,
      operations: Number(payload.summary?.operations) || 0
    })
    // 数据源换批后收起展开项，避免展开状态挂到别的人员身上
    expandedKeys.value = []
    loaded.value = true
  } catch (error) {
    console.error('加载人员加工任务失败', error)
    toast.showToast(error?.data?.error || error?.message || '加载人员加工任务失败')
  } finally {
    loading.value = false
    uni.stopPullDownRefresh()
  }
}

async function initPage() {
  const allowed = await authGuard(ACCESS_PERMISSIONS)
  if (!allowed) return
  initialized.value = true
  endDate.value = formatDate(new Date())
  startDate.value = dateBefore(1)
  activeQuick.value = 'today'
  loadTasks(true)
}

onLoad(initPage)
onPullDownRefresh(() => loadTasks(false))
onShow(() => {
  if (initialized.value && loaded.value) loadTasks(false)
})
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding-bottom: 40rpx;
  background: var(--app-bg);
}
.top-panel {
  padding: 20rpx 24rpx 8rpx;
}
.filter-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.date-range {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8rpx;
  padding: 8rpx 12rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 16rpx;
  background: var(--app-surface);
}
.date-picker {
  flex: 1;
  min-width: 0;
}
.date-sep {
  font-size: 24rpx;
  color: var(--app-text-muted);
}
.refresh-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 68rpx;
  height: 68rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 16rpx;
  background: var(--app-surface);
}
.quick-row {
  display: flex;
  gap: 12rpx;
  margin-top: 12rpx;
}
.quick-chip {
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  border: 2rpx solid var(--app-border);
  background: var(--app-surface);
  font-size: 24rpx;
  color: var(--app-text-muted);
}
.quick-chip.active {
  border-color: var(--app-primary);
  background: var(--app-primary-soft);
  color: var(--app-primary);
  font-weight: 600;
}
.search-box {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 12rpx;
  padding: 0 20rpx;
  height: 72rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 16rpx;
  background: var(--app-surface);
}
.search-input {
  flex: 1;
  font-size: 26rpx;
  color: var(--app-text);
}
.placeholder {
  color: #a7b1c2;
}
.clear-btn {
  font-size: 32rpx;
  color: #a7b1c2;
}
.chip-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12rpx;
  margin-top: 14rpx;
}
.chip-label {
  font-size: 24rpx;
  color: var(--app-text-muted);
}
.filter-chip {
  padding: 6rpx 20rpx;
  border-radius: 999rpx;
  border: 2rpx solid var(--app-border);
  background: var(--app-surface);
  font-size: 24rpx;
  color: var(--app-text-muted);
}
.filter-chip.active {
  border-color: var(--app-primary);
  background: var(--app-primary-soft);
  color: var(--app-primary);
  font-weight: 600;
}
.team-lock {
  display: flex;
  align-items: center;
  gap: 6rpx;
  margin-top: 14rpx;
  font-size: 23rpx;
  color: var(--app-text-muted);
}
.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 16rpx;
}
.summary-item {
  padding: 14rpx 8rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 18rpx;
  background: var(--app-surface);
  text-align: center;
}
.summary-value {
  display: block;
  font-size: 30rpx;
  font-weight: 800;
  color: var(--app-text);
}
.summary-value.success {
  color: #16a34a;
}
.summary-value.warning {
  color: #d97706;
}
.summary-label {
  display: block;
  margin-top: 4rpx;
  font-size: 21rpx;
  color: var(--app-text-muted);
}
.tabs {
  display: flex;
  gap: 8rpx;
  margin: 16rpx 24rpx 0;
  padding: 6rpx;
  border-radius: 18rpx;
  background: #e9eef7;
}
.tab-item {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  padding: 14rpx 0;
  border-radius: 14rpx;
  font-size: 25rpx;
  color: var(--app-text-muted);
}
.tab-item.active {
  background: var(--app-surface);
  color: var(--app-primary);
  font-weight: 700;
  box-shadow: 0 4rpx 12rpx rgba(47, 125, 246, 0.12);
}
.tab-count {
  font-size: 21rpx;
}
.dept-row {
  margin: 14rpx 24rpx 0;
}
.list {
  padding: 16rpx 24rpx 0;
}
.state-box {
  padding: 80rpx 0;
  text-align: center;
}
.state-title {
  display: block;
  font-size: 27rpx;
  color: var(--app-text);
}
.state-text {
  font-size: 26rpx;
  color: var(--app-text-muted);
}
.state-hint {
  display: block;
  margin-top: 10rpx;
  font-size: 23rpx;
  color: var(--app-text-muted);
}
.person-card {
  margin-bottom: 16rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 22rpx;
  background: var(--app-surface);
  box-shadow: var(--app-shadow);
  overflow: hidden;
}
.person-head {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 22rpx 20rpx;
}
.person-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 68rpx;
  height: 68rpx;
  border-radius: 20rpx;
  background: var(--app-primary-soft);
  font-size: 30rpx;
  font-weight: 700;
  color: var(--app-primary);
}
.person-main {
  flex: 1;
  min-width: 0;
}
.person-title-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.person-name {
  font-size: 29rpx;
  font-weight: 700;
  color: var(--app-text);
}
.dept-tag {
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  background: #eef6ff;
  font-size: 20rpx;
  color: #2f7df6;
}
.person-meta {
  display: block;
  margin-top: 6rpx;
  font-size: 23rpx;
  color: var(--app-text-muted);
}
.person-side {
  width: 120rpx;
  text-align: right;
}
.person-rate {
  font-size: 26rpx;
  font-weight: 700;
  color: var(--app-text);
}
.mini-progress {
  height: 8rpx;
  margin-top: 8rpx;
  border-radius: 999rpx;
  background: #edf1f7;
  overflow: hidden;
}
.mini-bar {
  height: 100%;
  border-radius: 999rpx;
  background: linear-gradient(90deg, #4f9cf9, #2f7df6);
}
.task-list {
  padding: 0 20rpx 16rpx;
  border-top: 2rpx dashed var(--app-border);
}
.task-item {
  position: relative;
  margin-top: 16rpx;
  padding: 18rpx;
  border-radius: 16rpx;
  background: var(--app-surface-soft);
}
.task-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.task-title {
  flex: 1;
  font-size: 26rpx;
  font-weight: 600;
  color: var(--app-text);
}
.task-status {
  padding: 2rpx 12rpx;
  border-radius: 8rpx;
  font-size: 21rpx;
}
.task-status.waiting {
  background: #f1f5f9;
  color: #64748b;
}
.task-status.doing {
  background: #fff7e6;
  color: #d97706;
}
.task-status.done {
  background: #e8f7ee;
  color: #16a34a;
}
/* 协同：这道工序同时挂在多位参与人名下 */
.task-collab-flag {
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  background: #fff4e5;
  font-size: 20rpx;
  color: #d97706;
}
.task-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx 18rpx;
  margin-top: 10rpx;
}
.meta-item {
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.task-progress-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 12rpx;
}
.progress-track {
  flex: 1;
  height: 10rpx;
  border-radius: 999rpx;
  background: #e6ecf5;
  overflow: hidden;
}
.progress-bar {
  height: 100%;
  border-radius: 999rpx;
  background: linear-gradient(90deg, #6ab0fb, #2f7df6);
}
.progress-text {
  width: 64rpx;
  text-align: right;
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.task-time {
  margin-top: 10rpx;
}
.time-line {
  display: block;
  font-size: 21rpx;
  line-height: 1.6;
  color: var(--app-text-muted);
}
.time-line.actual {
  color: #16a34a;
}
.participated-tag {
  position: absolute;
  top: 14rpx;
  right: 14rpx;
  padding: 2rpx 8rpx;
  border-radius: 6rpx;
  background: #fff1f2;
  font-size: 18rpx;
  color: #e11d48;
}

/* ── 协同报工 ─────────────────────────────────────────────── */
.collab-block {
  margin-top: 12rpx;
  padding: 12rpx 14rpx;
  border-radius: 12rpx;
  background: #f8fafc;
  border: 2rpx solid #e2e8f0;
}

.collab-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.collab-title {
  font-size: 22rpx;
  font-weight: 600;
  color: #334155;
}

.collab-count {
  font-size: 20rpx;
  color: #94a3b8;
}

.collab-person {
  padding: 6rpx 0;
  border-top: 2rpx dashed #e2e8f0;
}

.collab-person:first-of-type {
  border-top: none;
}

.collab-line {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.collab-name {
  font-size: 24rpx;
  font-weight: 600;
  color: #0f172a;
}

.collab-name.owner {
  color: #2f7df6;
}

.collab-role {
  padding: 2rpx 10rpx;
  border-radius: 999rpx;
  background: #e8f1ff;
  font-size: 20rpx;
  color: #2f7df6;
}

.collab-device {
  margin-left: auto;
  font-size: 20rpx;
  color: #64748b;
}

.collab-events {
  display: block;
  margin-top: 4rpx;
  font-size: 20rpx;
  color: #94a3b8;
  line-height: 1.5;
}
</style>
