<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="visibleProjects"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="8"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多项目"
      loading-more-default-text="上拉加载更多项目"
      @query="queryProjects"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">追溯中心 / 追溯查询</text>
            <text class="page-title">项目进度追溯</text>
            <text class="page-subtitle">按项目、模具、零件和工序追踪排产执行进度</text>
          </view>
          <view class="summary-progress">
            <text>{{ stats.progress }}%</text>
            <text>整体</text>
          </view>
        </view>

        <view class="stats-grid">
          <view><text>需求零件</text><text>{{ stats.demands }}</text></view>
          <view><text>生产工序</text><text>{{ stats.orders }}</text></view>
          <view><text>完成工序</text><text>{{ stats.completed }}</text></view>
          <view><text>项目数</text><text>{{ filteredProjects.length }}</text></view>
        </view>

        <view class="search-card">
          <uni-easyinput
            v-model="searchText"
            placeholder="搜索项目 / 模具 / 零件"
            :input-border="false"
            :styles="inputStyles"
            @confirm="reloadRows"
          />
          <button class="icon-btn app-refresh-button" @click="reloadData">
            <uni-icons type="refresh" size="18" color="#2563eb" />
            <text>刷新</text>
          </button>
        </view>
      </view>

      <view v-if="loading" class="state-card">
        <uni-icons type="spinner-cycle" size="34" color="#2563eb" />
        <text class="empty-title">正在同步项目进度</text>
        <text class="empty-desc">从排产服务加载项目、模具和工序统计</text>
      </view>

      <view v-else-if="initialized && !filteredProjects.length" class="state-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无项目进度</text>
        <text class="empty-desc">请调整搜索条件或稍后刷新</text>
      </view>

      <view v-for="project in visibleProjects" :key="project.key" class="project-card">
        <view class="project-head" @click="toggleProject(project)">
          <view class="project-main">
            <text class="project-title">{{ project.title }}</text>
            <text class="project-subtitle">{{ project.children.length }} 套模具 / {{ project.part_count }} 零件 / {{ project.op_count }} 工序</text>
          </view>
          <view class="progress-badge">
            <text>{{ project.progress }}%</text>
          </view>
        </view>
        <view class="progress-line">
          <view class="progress-fill" :style="{ width: progressWidth(project.progress) + '%' }"></view>
        </view>

        <template v-if="project.expanded">
          <view
            v-for="mold in project.children"
            :key="mold.key"
            class="mold-card"
          >
            <view class="mold-head" @click="toggleMold(mold)">
              <view class="mold-main">
                <text class="mold-title">{{ displayText(mold.title, '未命名模具') }}</text>
                <text class="mold-subtitle">{{ displayText(mold.customer, '未关联客户') }} / 交期 {{ dateText(mold.due) }}</text>
              </view>
              <view class="mold-right">
                <text>{{ mold.progress }}%</text>
                <uni-icons :type="mold.expanded ? 'up' : 'down'" size="16" color="#94a3b8" />
              </view>
            </view>
            <view class="mini-progress">
              <view class="mini-fill" :style="{ width: progressWidth(mold.progress) + '%' }"></view>
            </view>
            <view class="mold-meta">
              <text>零件 {{ mold.part_count }}</text>
              <text>工序 {{ mold.op_count }}</text>
              <text>加工 {{ mold.machining_progress || 0 }}%</text>
            </view>

            <template v-if="mold.expanded">
              <view v-if="mold.loading" class="inline-loading">零件加载中...</view>
              <view v-else-if="!mold.parts.length" class="inline-empty">暂无零件</view>
              <view
                v-for="part in mold.parts"
                :key="part.key"
                class="part-row"
                @click="openPartDetail(mold, part)"
              >
                <view class="part-main">
                  <text>{{ shortPartName(part.name, mold.title) }}</text>
                  <text>{{ displayText(part.description, '暂无描述') }}</text>
                </view>
                <view class="part-tags">
                  <text>{{ displayText(part.subcategory, '零件') }}</text>
                  <uni-icons type="right" size="15" color="#cbd5e1" />
                </view>
              </view>
            </template>
          </view>
        </template>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ shortPartName(detailPart.name, detailMold.mold_code) }}</text>
            <text class="popup-subtitle">{{ displayText(detailMold.mold_code) }} / {{ displayText(detailMold.project_code) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view class="detail-grid">
          <view><text>分类</text><text>{{ displayText(detailPart.subcategory) }}</text></view>
          <view><text>精度</text><text>{{ displayText(detailPart.precision_grade) }}</text></view>
          <view><text>硬度</text><text>{{ displayText(detailPart.material_hardness) }}</text></view>
          <view><text>尺寸</text><text>{{ partDimension(detailPart) }}</text></view>
        </view>

        <view class="timeline-section">
          <text class="timeline-title">工序时间线</text>
          <view v-if="detailLoading" class="inline-loading">工序加载中...</view>
          <view v-else-if="!detailOperations.length" class="inline-empty">暂无工序</view>
          <view
            v-for="operation in detailOperations"
            :key="operation.reference || operation.name"
            class="operation-row"
          >
            <view :class="['status-dot', statusClass(operation.business_status || operation.mo_status)]"></view>
            <view class="operation-main">
              <view class="operation-head">
                <text>{{ operationName(operation, detailPart.name) }}</text>
                <text :class="['status-chip', statusClass(operation.business_status || operation.mo_status)]">{{ statusText(operation.business_status || operation.mo_status) }}</text>
              </view>
              <text class="operation-sub">{{ dateText(operation.startdate) }} ~ {{ dateText(operation.enddate) }}</text>
              <text class="operation-sub">{{ displayText(operation.resource, '未分配资源') }} / {{ displayText(operation.duration_display, '-') }}</text>
            </view>
          </view>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { orderSchedulingApi } from '../../api/scheduling/orderScheduling'
import { projectTraceApi } from '../../api/scheduling/projectTrace'
import { authGuard } from '../../router/guard'

const paging = ref(null)
const detailPopup = ref(null)

const initialized = ref(false)
const loading = ref(false)
const detailLoading = ref(false)
const searchText = ref('')
const projects = ref([])
const visibleProjects = ref([])
const stats = ref({ demands: 0, orders: 0, completed: 0, progress: 0 })
const detailMold = ref({})
const detailPart = ref({})
const detailOperations = ref([])

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderRadius: '16rpx',
  color: '#0f172a',
}

const statusTextMap = {
  pending: '待排产',
  proposed: '待排产',
  approved: '待确认',
  scheduled: '已排未开工',
  confirmed: '执行中',
  running: '执行中',
  paused: '暂停',
  sendback: '已派回',
  canceled: '已取消',
  completed: '已完成',
  closed: '已关闭',
  outsourced: '已委外',
}

const filteredProjects = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  if (!keyword) return projects.value
  return projects.value
    .map((project) => {
      const projectMatched = String(project.title || '').toLowerCase().includes(keyword)
      const molds = project.children.filter((mold) => {
        const values = [mold.title, mold.customer, mold.project_code, ...(mold.parts || []).map((part) => part.name)]
        return projectMatched || values.some((value) => String(value || '').toLowerCase().includes(keyword))
      })
      if (projectMatched || molds.length) return { ...project, children: molds, expanded: true }
      return null
    })
    .filter(Boolean)
})

watch(searchText, () => {
  reloadRows()
})

function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}
function progressWidth(value) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.max(0, Math.min(number, 100)) : 0
}
function dateText(value) {
  if (!value) return '-'
  const text = String(value).replace('T', ' ')
  return text.length > 16 ? text.slice(0, 16) : text
}
function statusText(value) {
  return statusTextMap[String(value || '').trim().toLowerCase()] || displayText(value, '待排产')
}
function statusClass(value) {
  const status = String(value || '').trim().toLowerCase()
  if (['completed', 'closed'].includes(status)) return 'success'
  if (['running', 'confirmed', 'scheduled', 'approved'].includes(status)) return 'processing'
  if (['paused', 'sendback', 'outsourced'].includes(status)) return 'warning'
  if (['canceled'].includes(status)) return 'danger'
  return 'default'
}
function shortPartName(name, moldCode) {
  const text = displayText(name)
  const prefix = `${moldCode}-`
  return text.startsWith(prefix) ? text.slice(prefix.length) : text
}
function partDimension(part) {
  const values = [part.dimension_x, part.dimension_y, part.dimension_z].filter(Boolean)
  return values.length ? values.join(' x ') : displayText(part.dimension)
}
function operationName(operation, partName) {
  const name = displayText(operation.name || operation.operation_name)
  return name.startsWith(`${partName} `) ? name.slice(String(partName).length + 1) : name
}

function buildProjects(molds = []) {
  const map = new Map()
  molds.forEach((mold) => {
    const projectCode = mold.project_code || '未分配项目'
    if (!map.has(projectCode)) {
      map.set(projectCode, {
        key: `project-${projectCode}`,
        title: projectCode,
        expanded: true,
        progress: 0,
        part_count: 0,
        op_count: 0,
        children: [],
      })
    }
    const project = map.get(projectCode)
    const nextMold = {
      ...mold,
      key: `mold-${mold.mold_code}`,
      title: mold.mold_code,
      progress: Number(mold.overall_progress || 0),
      expanded: false,
      loading: false,
      parts: [],
      loaded: false,
    }
    project.children.push(nextMold)
    project.part_count += Number(mold.part_count || 0)
    project.op_count += Number(mold.op_count || 0)
  })

  return Array.from(map.values()).map((project) => {
    const weighted = project.children.reduce((sum, mold) => (
      sum + Number(mold.op_count || 0) * Number(mold.progress || 0)
    ), 0)
    return {
      ...project,
      progress: project.op_count ? Math.round(weighted / project.op_count) : 0,
    }
  })
}
function calcStats(molds = [], taskTotal = 0, completedTotal = 0) {
  const opTotal = molds.reduce((sum, mold) => sum + Number(mold.op_count || 0), 0)
  const weighted = molds.reduce((sum, mold) => (
    sum + Number(mold.op_count || 0) * Number(mold.overall_progress || 0)
  ), 0)
  stats.value = {
    demands: molds.reduce((sum, mold) => sum + Number(mold.part_count || 0), 0),
    orders: Number(taskTotal || 0),
    completed: Number(completedTotal || 0),
    progress: opTotal ? Math.round(weighted / opTotal) : 0,
  }
}
async function loadData() {
  loading.value = true
  try {
    const [moldRes, taskRes, completedRes] = await Promise.all([
      projectTraceApi.molds(),
      projectTraceApi.tasks({ page: 1, page_size: 1 }),
      projectTraceApi.tasks({ page: 1, page_size: 1, status: 'completed' }),
    ])
    const molds = Array.isArray(moldRes.data?.molds) ? moldRes.data.molds : []
    projects.value = buildProjects(molds)
    calcStats(molds, taskRes.data?.total, completedRes.data?.total)
    reloadRows()
  } finally {
    loading.value = false
  }
}
function queryProjects(pageNo = 1, pageSize = 8) {
  const list = filteredProjects.value
  const start = (pageNo - 1) * pageSize
  const rows = list.slice(start, start + pageSize)
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(rows, list.length)
    return
  }
  paging.value?.complete?.(rows)
}
function reloadRows() {
  nextTick(() => paging.value?.reload?.())
}
async function reloadData() {
  await loadData()
}
function toggleProject(project) {
  project.expanded = !project.expanded
}
async function toggleMold(mold) {
  mold.expanded = !mold.expanded
  if (!mold.expanded || mold.loaded || mold.loading) return
  mold.loading = true
  const response = await projectTraceApi.parts({ mold: mold.mold_code })
  mold.parts = (Array.isArray(response.data?.parts) ? response.data.parts : []).map((part) => ({
    ...part,
    key: `part-${mold.mold_code}-${part.order_id || 'noorder'}-${part.name}`,
  }))
  mold.loaded = true
  mold.loading = false
}
async function openPartDetail(mold, part) {
  detailMold.value = mold
  detailPart.value = part
  detailOperations.value = []
  detailPopup.value?.open?.('bottom')
  detailLoading.value = true
  const response = await orderSchedulingApi.operations(part.name, part.order_id)
  detailOperations.value = Array.isArray(response.data?.operations) ? response.data.operations : []
  detailLoading.value = false
}
function closeDetail() {
  detailPopup.value?.close?.()
}

onMounted(async () => {
  initialized.value = await authGuard(['scheduling:projectTrace:list', 'scheduling:smart:list', 'scheduling:preplan:query'])
  if (initialized.value) await loadData()
})
onShow(() => {
  if (initialized.value && !projects.value.length) loadData()
})
</script>

<style scoped>
.page,.page-paging { min-height:100vh; background:#f4f7fb; box-sizing:border-box; }
.top-panel { padding:20rpx 24rpx 8rpx; }
.summary-card,.project-card,.state-card,.search-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.project-main,.mold-main,.part-main,.operation-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#2563eb; font-size:22rpx; font-weight:900; }
.page-title { display:block; margin-top:8rpx; color:#020617; font-size:38rpx; line-height:1.16; font-weight:900; }
.page-subtitle { display:block; margin-top:10rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.summary-progress { width:112rpx; height:112rpx; border-radius:50%; background:#eff6ff; border:8rpx solid #bfdbfe; color:#2563eb; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; box-sizing:border-box; }
.summary-progress text:first-child { font-size:30rpx; font-weight:900; line-height:1; }
.summary-progress text:last-child { margin-top:5rpx; font-size:20rpx; font-weight:800; }
.stats-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(4,1fr); gap:10rpx; }
.stats-grid view { min-width:0; padding:14rpx 10rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.stats-grid text:first-child { display:block; color:#64748b; font-size:19rpx; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.stats-grid text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:27rpx; font-weight:900; }
.search-card { margin-top:16rpx; padding:12rpx; display:flex; gap:10rpx; align-items:center; }
button::after { border:0; }
.icon-btn,.popup-close { margin:0; padding:0; border:0; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.icon-btn { width:62rpx; height:62rpx; border-radius:16rpx; background:#eff6ff; flex-shrink:0; }
.project-card { margin:16rpx 24rpx 0; padding:20rpx; }
.project-head,.mold-head,.popup-head,.operation-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.project-title,.mold-title { display:block; color:#0f172a; font-size:29rpx; line-height:1.3; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.project-subtitle,.mold-subtitle { display:block; margin-top:7rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.progress-badge { min-width:82rpx; height:46rpx; padding:0 12rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:22rpx; font-weight:900; box-sizing:border-box; }
.progress-line,.mini-progress { margin-top:16rpx; height:16rpx; border-radius:999rpx; overflow:hidden; background:#e2e8f0; }
.progress-fill,.mini-fill { height:100%; border-radius:999rpx; background:#2563eb; }
.mold-card { margin-top:16rpx; padding:16rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.mold-right { display:flex; align-items:center; gap:8rpx; color:#2563eb; font-size:22rpx; font-weight:900; flex-shrink:0; }
.mold-meta { display:flex; flex-wrap:wrap; gap:10rpx; margin-top:12rpx; }
.mold-meta text,.part-tags text { height:34rpx; padding:0 10rpx; border-radius:999rpx; background:#fff; border:2rpx solid #e2e8f0; color:#64748b; font-size:19rpx; line-height:30rpx; font-weight:800; box-sizing:border-box; }
.part-row { margin-top:12rpx; padding:14rpx; border-radius:14rpx; background:#fff; border:2rpx solid #eef2f7; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.part-main text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.part-main text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:20rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.part-tags { display:flex; align-items:center; gap:6rpx; flex-shrink:0; }
.inline-loading,.inline-empty { margin-top:12rpx; padding:18rpx; border-radius:14rpx; background:#fff; color:#64748b; font-size:22rpx; text-align:center; }
.state-card { margin:16rpx 24rpx 0; min-height:260rpx; padding:24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { display:block; margin-top:16rpx; color:#0f172a; font-size:29rpx; font-weight:900; }
.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.page-bottom-space { height:80rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; overflow:auto; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.25; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; flex-shrink:0; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-top:20rpx; }
.detail-grid view { min-width:0; padding:12rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #eef2f7; box-sizing:border-box; }
.detail-grid text:first-child { display:block; color:#64748b; font-size:19rpx; font-weight:800; }
.detail-grid text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.timeline-section { margin-top:22rpx; }
.timeline-title { display:block; color:#0f172a; font-size:27rpx; font-weight:900; }
.operation-row { position:relative; display:flex; gap:14rpx; padding:18rpx 0 18rpx 4rpx; border-bottom:2rpx solid #f1f5f9; }
.status-dot { width:18rpx; height:18rpx; margin-top:8rpx; border-radius:50%; background:#94a3b8; flex-shrink:0; }
.status-dot.processing { background:#2563eb; }
.status-dot.success { background:#16a34a; }
.status-dot.warning { background:#f59e0b; }
.status-dot.danger { background:#e11d48; }
.operation-head text:first-child { flex:1; min-width:0; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-chip { height:34rpx; padding:0 10rpx; border-radius:999rpx; font-size:19rpx; line-height:34rpx; font-weight:900; flex-shrink:0; background:#f1f5f9; color:#64748b; }
.status-chip.processing { background:#eff6ff; color:#2563eb; }
.status-chip.success { background:#ecfdf5; color:#16a34a; }
.status-chip.warning { background:#fffbeb; color:#b45309; }
.status-chip.danger { background:#fff1f2; color:#e11d48; }
.operation-sub { display:block; margin-top:6rpx; color:#64748b; font-size:21rpx; line-height:1.35; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
