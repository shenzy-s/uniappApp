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
      :default-page-size="10"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多项目"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">组装校验</text>
              <text class="page-subtitle">按项目检查模具齐套，展开后可对单套模具执行零件齐套校验</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar v-model="keyword" class="search-bar" radius="18" placeholder="搜索项目编号/项目名称" cancel-button="none" bg-color="#ffffff" @confirm="handleSearch" @clear="handleSearch" />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>筛选</text>
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">项目列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="checkbox" size="34" color="#94a3b8" />
        <text class="empty-title">暂无组装校验项目</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <scroll-view v-else scroll-x class="assembly-table-scroll" :show-scrollbar="true">
        <view class="assembly-table">
          <view class="table-row table-head">
            <view class="table-cell col-project-no"><text>项目编号</text></view>
            <view class="table-cell col-project-name"><text>项目名称</text></view>
            <view class="table-cell col-mold-no"><text>模具编号</text></view>
            <view class="table-cell col-mold-name"><text>模具名称</text></view>
            <view class="table-cell col-ready"><text>模具齐套</text></view>
            <view class="table-cell col-part"><text>零件齐套</text></view>
            <view class="table-cell col-assembly"><text>组装记录</text></view>
            <view class="table-cell col-action"><text>操作</text></view>
          </view>

          <block v-for="(item, index) in rows" :key="rowKey(item, index)">
            <view class="table-row project-row">
              <view class="table-cell col-project-no">
                <view class="tree-cell">
                  <button :class="isExpanded(item) ? 'expand-btn active' : 'expand-btn'" @click.stop="toggleProject(item)">
                    <uni-icons :type="isExpanded(item) ? 'bottom' : 'right'" size="16" color="#64748b" />
                  </button>
                  <text>{{ displayText(item.projectNo) }}</text>
                </view>
              </view>
              <view class="table-cell col-project-name"><text>{{ displayText(item.projectName) }}</text></view>
              <view class="table-cell col-mold-no"><text>-</text></view>
              <view class="table-cell col-mold-name"><text>-</text></view>
              <view class="table-cell col-ready">
                <view :class="item.ready ? 'table-tag success' : 'table-tag warning'"><text>{{ readyCountText(item) }}</text></view>
              </view>
              <view class="table-cell col-part"><text>-</text></view>
              <view class="table-cell col-assembly">
                <view :class="item.assemblyNo ? 'table-tag success' : 'table-tag muted'"><text>{{ displayText(item.assemblyNo, '未生成') }}</text></view>
              </view>
              <view class="table-cell col-action">
                <button v-if="canExecute" class="table-action warning" :disabled="checkingKey === projectKey(item)" @click.stop="checkProject(item)">
                  {{ checkingKey === projectKey(item) ? '校验中' : '模具齐套校验' }}
                </button>
              </view>
            </view>

            <block v-if="isExpanded(item)">
              <view v-for="mold in item.molds || []" :key="moldKey(item, mold)" class="table-row mold-row">
                <view class="table-cell col-project-no"><text></text></view>
                <view class="table-cell col-project-name"><text></text></view>
                <view class="table-cell col-mold-no"><text>{{ displayText(mold.moldNo) }}</text></view>
                <view class="table-cell col-mold-name"><text>{{ displayText(mold.moldName) }}</text></view>
                <view class="table-cell col-ready"><text>-</text></view>
                <view class="table-cell col-part">
                  <view :class="Number(mold.partComplete) === 1 ? 'table-tag success' : 'table-tag warning'">
                    <text>{{ Number(mold.partComplete) === 1 ? '已齐套' : '未齐套' }}</text>
                  </view>
                </view>
                <view class="table-cell col-assembly"><text>-</text></view>
                <view class="table-cell col-action">
                  <button v-if="canExecute" class="table-action primary" :disabled="checkingKey === moldKey(item, mold)" @click.stop="checkMold(item, mold)">
                    {{ checkingKey === moldKey(item, mold) ? '校验中' : '零件齐套校验' }}
                  </button>
                </view>
              </view>
            </block>
          </block>
        </view>
      </scroll-view>

      <view v-if="!showEmpty" class="project-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="project-card">
          <view class="project-head" @click="toggleProject(item)">
            <button :class="isExpanded(item) ? 'expand-btn active' : 'expand-btn'">
              <uni-icons :type="isExpanded(item) ? 'bottom' : 'right'" size="16" color="#2563eb" />
            </button>
            <view class="project-main">
              <text class="project-title">{{ displayText(item.projectNo, '未维护项目编号') }}</text>
              <text class="project-subtitle">{{ displayText(item.projectName, '未维护项目名称') }}</text>
            </view>
            <view :class="item.ready ? 'status-pill success' : 'status-pill warning'">
              <text>{{ readyCountText(item) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ readyCountText(item) }}</text>
              <text class="metric-label">模具齐套</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.assemblyNo, '未生成') }}</text>
              <text class="metric-label">组装记录</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ moldSummaryText(item) }}</text>
            <button v-if="canExecute" class="warning-soft-btn mini-btn" :disabled="checkingKey === projectKey(item)" @click.stop="checkProject(item)">
              {{ checkingKey === projectKey(item) ? '校验中' : '模具齐套校验' }}
            </button>
          </view>

          <view v-if="isExpanded(item)" class="mold-list">
            <view v-for="mold in item.molds || []" :key="moldKey(item, mold)" class="mold-row">
              <view class="mold-main">
                <text class="mold-title">{{ displayText(mold.moldNo, '未维护模具编号') }}</text>
                <text class="mold-subtitle">{{ displayText(mold.moldName, '未维护模具名称') }}</text>
              </view>
              <view :class="Number(mold.partComplete) === 1 ? 'mini-tag success' : 'mini-tag warning'">
                <text>{{ Number(mold.partComplete) === 1 ? '已齐套' : '未齐套' }}</text>
              </view>
              <button v-if="canExecute" class="primary-soft-btn mini-btn" :disabled="checkingKey === moldKey(item, mold)" @click.stop="checkMold(item, mold)">
                {{ checkingKey === moldKey(item, mold) ? '校验中' : '零件齐套校验' }}
              </button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选组装校验</text>
            <text class="popup-subtitle">按项目编号和项目名称筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="field-block"><text class="label">项目编号</text><uni-easyinput v-model="queryForm.projectNo" placeholder="请输入项目编号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">项目名称</text><uni-easyinput v-model="queryForm.projectName" placeholder="请输入项目名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <view v-if="readinessOpen" class="result-mask" @click="closeResult">
      <view class="popup-panel result-panel" @click.stop>
        <view class="popup-head">
          <view>
            <text class="popup-title">校验结果</text>
            <text class="popup-subtitle">{{ readinessResult.ready ? '校验通过' : '校验未通过' }}</text>
          </view>
          <button class="popup-close" @click="closeResult"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view :class="readinessResult.ready ? 'result-card success' : 'result-card warning'">
          <uni-icons :type="readinessResult.ready ? 'checkbox-filled' : 'info-filled'" size="28" :color="readinessResult.ready ? '#16a34a' : '#ea580c'" />
          <view class="result-main">
            <text class="result-title">{{ readinessResult.ready ? '可以进入组装' : '仍有未齐套项' }}</text>
            <text class="result-desc">{{ displayText(readinessResult.message, '校验已完成') }}</text>
          </view>
        </view>
        <view class="detail-grid">
          <view class="detail-item"><text>项目编号</text><text>{{ displayText(readinessResult.projectNo) }}</text></view>
          <view class="detail-item"><text>项目名称</text><text>{{ displayText(readinessResult.projectName) }}</text></view>
          <view class="detail-item"><text>模具编号</text><text>{{ displayText(readinessResult.moldNo) }}</text></view>
          <view class="detail-item"><text>模具名称</text><text>{{ displayText(readinessResult.moldName) }}</text></view>
          <view class="detail-item"><text>齐套模具</text><text>{{ displayText(readinessResult.readyMoldCount, '0') }}/{{ displayText(readinessResult.totalMoldCount, '0') }}</text></view>
          <view class="detail-item"><text>组装记录</text><text>{{ displayText(readinessResult.assemblyNo) }}</text></view>
          <view v-if="missingMoldsText" class="detail-item wide"><text>未齐套模具</text><text>{{ missingMoldsText }}</text></view>
        </view>
        <view class="form-actions">
          <button class="primary-btn action-btn" @click="closeResult">确定</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { assemblyApi } from '../api/production/assembly'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const ACCESS_PERMISSIONS = ['system:assembly:list']
const paging = ref(null)
const filterPopup = ref(null)
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const checkingKey = ref('')
const expandedKeys = ref([])
const readinessOpen = ref(false)
const readinessResult = ref({})
const queryForm = reactive({ projectNo: '', projectName: '' })
const toast = useToast()

const canExecute = computed(() => hasAnyPermission(['system:assembly:execute']))
const showEmpty = computed(() => loaded.value && rows.value.length === 0)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个项目`)
const missingMoldsText = computed(() => Array.isArray(readinessResult.value?.missingMolds) ? readinessResult.value.missingMolds.join('、') : '')
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', borderRadius: '18rpx', color: '#0f172a' }

function unwrapResponsePayload(response = {}) {
  return response && typeof response === 'object' && response.data && typeof response.data === 'object'
    ? response.data
    : response
}

function normalizeReadinessResult(response = {}) {
  const result = unwrapResponsePayload(response) || {}
  return {
    ...result,
    recordId: result.recordId ?? result.record_id,
    checkNo: result.checkNo ?? result.check_no,
    assemblyId: result.assemblyId ?? result.assembly_id,
    assemblyNo: result.assemblyNo ?? result.assembly_no,
    projectId: result.projectId ?? result.project_id,
    projectNo: result.projectNo ?? result.project_no,
    projectName: result.projectName ?? result.project_name,
    moldId: result.moldId ?? result.mold_id,
    moldNo: result.moldNo ?? result.mold_no,
    moldName: result.moldName ?? result.mold_name,
    ready: isTruthy(result.ready),
    partComplete: result.partComplete ?? result.part_complete,
    partCompleteDate: result.partCompleteDate ?? result.part_complete_date,
    totalMoldCount: Number(result.totalMoldCount ?? result.total_mold_count ?? 0),
    readyMoldCount: Number(result.readyMoldCount ?? result.ready_mold_count ?? 0),
    missingMoldCount: Number(result.missingMoldCount ?? result.missing_mold_count ?? 0),
    missingMolds: Array.isArray(result.missingMolds)
      ? result.missingMolds
      : (Array.isArray(result.missing_molds) ? result.missing_molds : []),
    message: result.message || result.msg || ''
  }
}

function normalizeRows(res) {
  const source = res?.rows ?? res?.data?.rows ?? res?.data?.list ?? res?.data ?? []
  if (Array.isArray(source)) return source
  if (Array.isArray(source?.records)) return source.records
  if (Array.isArray(source?.list)) return source.list
  return []
}

function resolveTotal(res, list) {
  return Number(res?.total ?? res?.data?.total ?? res?.data?.count ?? list.length) || 0
}

function normalizeProject(row = {}) {
  return {
    ...row,
    projectId: row.projectId ?? row.project_id ?? row.id,
    projectNo: row.projectNo ?? row.project_no,
    projectName: row.projectName ?? row.project_name,
    readyMoldCount: Number(row.readyMoldCount ?? row.ready_mold_count ?? 0),
    totalMoldCount: Number(row.totalMoldCount ?? row.total_mold_count ?? 0),
    missingMoldCount: Number(row.missingMoldCount ?? row.missing_mold_count ?? 0),
    ready: isTruthy(row.ready),
    assemblyNo: row.assemblyNo ?? row.assembly_no,
    molds: normalizeMolds(row.molds || row.children || [])
  }
}

function normalizeMolds(list = []) {
  return Array.isArray(list) ? list.map((row) => ({
    ...row,
    id: row.id ?? row.moldId ?? row.mold_id,
    moldNo: row.moldNo ?? row.mold_no,
    moldName: row.moldName ?? row.mold_name,
    partComplete: Number(row.partComplete ?? row.part_complete ?? 0),
    partCompleteDate: row.partCompleteDate ?? row.part_complete_date
  })) : []
}

function isTruthy(value) {
  return value === true || value === 1 || value === '1' || String(value || '').toLowerCase() === 'true'
}

function buildQuery(pageNo, pageSize) {
  const word = keyword.value.trim()
  return {
    pageNum: pageNo,
    pageSize,
    projectNo: queryForm.projectNo || word,
    projectName: queryForm.projectName || (!queryForm.projectNo ? word : '')
  }
}

async function queryRows(pageNo, pageSize) {
  try {
    const res = await assemblyApi.projectList(buildQuery(pageNo, pageSize))
    const list = normalizeRows(res).map(normalizeProject)
    total.value = resolveTotal(res, list)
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
    toast.showErrorToast(error.message || '加载组装校验列表失败')
  }
}

function reload() { paging.value?.reload() }
function handleSearch() { reload() }
function openFilter() { filterPopup.value?.open() }
function closeFilter() { filterPopup.value?.close() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event.show) }
function confirmFilter() { keyword.value = queryForm.projectNo || queryForm.projectName; closeFilter(); reload() }
function resetFilter() { Object.assign(queryForm, { projectNo: '', projectName: '' }); keyword.value = ''; closeFilter(); reload() }
function projectKey(item = {}) { return `project-${item.projectId || item.projectNo || ''}` }
function moldKey(project = {}, mold = {}) { return `${projectKey(project)}-mold-${mold.id || mold.moldNo || ''}` }
function resolveMoldId(mold = {}) { return mold.id ?? mold.moldId ?? mold.mold_id }
function rowKey(item, index) { return projectKey(item) || index }
function isExpanded(item) { return expandedKeys.value.includes(projectKey(item)) }
function toggleProject(item) {
  const key = projectKey(item)
  expandedKeys.value = isExpanded(item) ? expandedKeys.value.filter((value) => value !== key) : expandedKeys.value.concat(key)
}

async function checkProject(item) {
  const key = projectKey(item)
  checkingKey.value = key
  let result = null
  try {
    result = await assemblyApi.projectReadiness(item.projectId)
  } catch (error) {
    console.error('[assembly] project readiness failed', error)
    toast.showErrorToast(error.message || '执行模具齐套校验失败')
  } finally {
    checkingKey.value = ''
  }
  if (!result) return
  showResult(result)
  refreshAfterCheck()
}

async function checkMold(project, mold) {
  const key = moldKey(project, mold)
  const moldId = resolveMoldId(mold)
  if (!moldId) {
    toast.showErrorToast('缺少模具ID，无法执行零件齐套校验')
    return
  }
  checkingKey.value = key
  let result = null
  try {
    result = await assemblyApi.moldPartReadiness(moldId)
  } catch (error) {
    console.error('[assembly] mold part readiness failed', error)
    toast.showErrorToast(error.message || '执行零件齐套校验失败')
  } finally {
    checkingKey.value = ''
  }
  if (!result) return
  showResult(result)
  refreshAfterCheck()
}

function showResult(result) {
  const normalized = normalizeReadinessResult(result)
  readinessResult.value = normalized
  readinessOpen.value = true
  const message = normalized.message || '校验完成'
  if (normalized.ready) {
    toast.showSuccessToast(message)
  } else {
    toast.showToast(message)
  }
}
function closeResult() {
  readinessOpen.value = false
}
function refreshAfterCheck() {
  setTimeout(() => {
    try {
      reload()
    } catch (error) {
      console.error('[assembly] refresh after readiness failed', error)
    }
  }, 0)
}
function readyCountText(item = {}) { return `${Number(item.readyMoldCount || 0)}/${Number(item.totalMoldCount || 0)}` }
function moldSummaryText(item = {}) {
  const count = Array.isArray(item.molds) ? item.molds.length : 0
  return count ? `包含 ${count} 套模具，点击展开查看` : '暂无模具明细'
}
function displayText(value, fallback = '-') {
  const text = value == null ? '' : String(value).trim()
  return text || fallback
}

onLoad(async () => {
  initialized.value = await authGuard(ACCESS_PERMISSIONS)
  if (initialized.value) reload()
})
onShow(() => {
  if (!initialized.value || !loaded.value) return
  reload()
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
button::after { border:0; }
.top-panel { padding:24rpx 24rpx 0; box-sizing:border-box; }
.summary-card { min-height:170rpx; padding:28rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 12rpx 28rpx rgba(15,23,42,.05); display:flex; align-items:center; box-sizing:border-box; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:40rpx; font-weight:900; line-height:1.2; }
.page-subtitle { display:block; margin-top:12rpx; color:#64748b; font-size:25rpx; line-height:1.55; }
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#fff7ed; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#ea580c; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#ea580c; font-size:24rpx; font-weight:800; }
.query-toolbar { margin-top:22rpx; display:flex; align-items:center; }
.search-bar { flex:1; min-width:0; }
.filter-btn { height:82rpx; margin:0 0 0 12rpx; padding:0 22rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.filter-btn text { margin-left:8rpx; font-size:26rpx; font-weight:900; }
.filter-btn.active { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.assembly-table-scroll { width:100%; padding:18rpx 24rpx 0; box-sizing:border-box; }
.assembly-table { min-width:1660rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#fff; overflow:hidden; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); }
.table-row { min-height:82rpx; display:flex; align-items:stretch; border-bottom:2rpx solid #edf2f7; box-sizing:border-box; }
.table-row:last-child { border-bottom:0; }
.table-head { min-height:76rpx; background:#f8fafc; }
.project-row { background:#fff; }
.mold-row { background:#fbfdff; }
.table-cell { padding:0 14rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; border-right:2rpx solid #edf2f7; overflow:hidden; }
.table-cell:last-child { border-right:0; }
.table-cell text { color:#0f172a; font-size:24rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.table-head .table-cell text { color:#334155; font-size:23rpx; font-weight:900; }
.col-project-no { width:180rpx; }
.col-project-name { width:300rpx; }
.col-mold-no { width:200rpx; }
.col-mold-name { width:250rpx; }
.col-ready { width:150rpx; }
.col-part { width:150rpx; }
.col-assembly { width:190rpx; }
.col-action { width:240rpx; }
.tree-cell { width:100%; display:flex; align-items:center; justify-content:flex-start; min-width:0; }
.tree-cell .expand-btn { width:42rpx; height:42rpx; margin:0 10rpx 0 0; background:transparent; flex-shrink:0; }
.tree-cell text { flex:1; min-width:0; text-align:left; }
.table-tag { min-width:82rpx; height:42rpx; padding:0 12rpx; border-radius:10rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.table-tag text { font-size:22rpx; font-weight:900; }
.table-tag.success { border:2rpx solid #bbf7d0; background:#f0fdf4; color:#16a34a; }
.table-tag.warning { border:2rpx solid #fed7aa; background:#fff7ed; color:#ea580c; }
.table-tag.muted { border:2rpx solid #e2e8f0; background:#f8fafc; color:#64748b; }
.table-action { min-width:180rpx; height:54rpx; margin:0; padding:0 14rpx; border-radius:14rpx; font-size:23rpx; font-weight:900; line-height:54rpx; }
.table-action.primary { border:0; background:#eff6ff; color:#2563eb; }
.table-action.warning { border:0; background:#fff7ed; color:#ea580c; }
.project-list { display:none; padding:18rpx 24rpx 0; }
.project-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.project-head { display:flex; align-items:center; }
.expand-btn { width:46rpx; height:46rpx; margin:0 14rpx 0 0; padding:0; border:0; border-radius:50%; background:#eff6ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.expand-btn.active { background:#dbeafe; }
.project-main,.mold-main { flex:1; min-width:0; }
.project-title,.mold-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; word-break:break-all; }
.project-subtitle,.mold-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.4; word-break:break-all; }
.status-pill,.mini-tag { min-width:86rpx; height:46rpx; margin-left:12rpx; padding:0 14rpx; border-radius:23rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.status-pill text,.mini-tag text { font-size:22rpx; font-weight:900; }
.status-pill.success,.mini-tag.success { border:2rpx solid #bbf7d0; background:#f0fdf4; color:#16a34a; }
.status-pill.warning,.mini-tag.warning { border:2rpx solid #fed7aa; background:#fff7ed; color:#ea580c; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2, 1fr); gap:12rpx; }
.metric-item { min-height:96rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.card-foot { margin-top:18rpx; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mini-btn { min-width:132rpx; height:54rpx; margin:0 0 0 10rpx; padding:0 16rpx; border-radius:16rpx; font-size:23rpx; font-weight:900; line-height:54rpx; }
.primary-soft-btn { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.warning-soft-btn { border:2rpx solid #fed7aa; background:#fff7ed; color:#ea580c; }
.project-list .mold-list { margin-top:18rpx; border-top:2rpx solid #edf2f7; }
.project-list .mold-row { padding:18rpx 0; border-bottom:2rpx solid #edf2f7; display:flex; align-items:center; flex-wrap:wrap; gap:10rpx; }
.state-card { margin:20rpx 24rpx; padding:40rpx 24rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.page-bottom-space { height:120rpx; }
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:12rpx; color:#334155; font-size:24rpx; font-weight:900; }
.filter-actions,.form-actions { margin-top:26rpx; display:flex; align-items:center; }
.action-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; }
.action-btn:first-child { margin-left:0; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.primary-btn { border:0; background:#2563eb; color:#fff; }
.result-mask { position:fixed; inset:0; z-index:9999; padding:0 32rpx; background:rgba(15,23,42,.45); display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.result-panel { width:calc(100vw - 64rpx); max-width:620rpx; border-radius:18rpx; padding-bottom:36rpx; }
.result-card { margin-top:24rpx; padding:22rpx; border-radius:18rpx; display:flex; align-items:flex-start; box-sizing:border-box; }
.result-card.success { background:#f0fdf4; border:2rpx solid #bbf7d0; }
.result-card.warning { background:#fff7ed; border:2rpx solid #fed7aa; }
.result-main { flex:1; min-width:0; margin-left:14rpx; }
.result-title { display:block; color:#0f172a; font-size:28rpx; font-weight:900; }
.result-desc { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.detail-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-item { min-height:84rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.detail-item.wide { grid-column:1 / span 2; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:800; line-height:1.4; word-break:break-all; }
@media screen and (max-width: 767px) {
  .assembly-table-scroll { display:none; }
  .project-list { display:block; }
  .project-list .card-foot { display:block; }
  .project-list .foot-text { display:block; }
  .project-list .card-foot .mini-btn { margin-top:12rpx; margin-left:0; }
  .project-list .mold-main { flex:1 1 100%; min-width:0; }
  .project-list .mold-row .mini-tag { margin-left:0; }
}
@media screen and (min-width: 768px) {
  .project-list { display:none; }
}
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
