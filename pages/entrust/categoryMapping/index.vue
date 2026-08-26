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
      loading-more-no-more-text="没有更多分类映射"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">分类映射</text>
              <text class="page-subtitle">同步电脑端委外分类与工序映射，维护分类对应加工工序并同步供应商能力</text>
            </view>
            <view class="summary-badge">
              <text>{{ total }}</text>
              <text>类</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索分类/工序/备注"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button v-if="canSync" class="sync-btn" :disabled="syncing" @click="confirmSyncAll">
              <uni-icons type="refresh" size="17" color="#2563eb" />
              <text>{{ syncing ? '同步中' : '同步' }}</text>
            </button>
          </view>

          <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
            <view class="status-tabs-inner">
              <view v-for="item in statusTabs" :key="item.value" :class="activeStatus === item.value ? 'status-tab active' : 'status-tab'" @click="selectStatus(item.value)">
                <text>{{ item.label }}</text>
                <text class="tab-count">{{ countByStatus(item.value) }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">分类映射列表</text>
              <text class="section-tip">共 {{ filteredRows.length }} 条映射</text>
            </view>
          </view>

        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="settings" size="34" color="#94a3b8" />
        <text class="empty-title">暂无分类映射</text>
        <text class="empty-desc">请新增映射或调整搜索条件后重试</text>
      </view>

      <view v-else class="mapping-list">
        <view v-for="(item, index) in renderRows" :key="rowKey(item, index)" class="mapping-card">
          <view class="mapping-head">
            <view class="mapping-icon"><text>{{ firstText(item.category_name) }}</text></view>
            <view class="mapping-main">
              <text class="mapping-title">{{ displayText(item.category_name, '未命名分类') }}</text>
              <text class="mapping-subtitle">{{ processSummary(item) }}</text>
            </view>
            <view :class="item.is_active === 1 ? 'status-pill success' : 'status-pill muted'">
              <text>{{ item.is_active === 1 ? '启用' : '停用' }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ normalizeProcessIds(item.process_code_ids).length }}</text>
              <text class="metric-label">工序数</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ item.is_active === 1 ? '启用' : '停用' }}</text>
              <text class="metric-label">状态</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateText(item.updated_at || item.created_at) }}</text>
              <text class="metric-label">更新时间</text>
            </view>
          </view>

          <view class="process-panel">
            <view v-if="normalizeProcessIds(item.process_code_ids).length" class="process-wrap">
              <text v-for="pid in previewProcessIds(item)" :key="pid" class="process-chip">{{ processLabel(pid) }}</text>
              <text v-if="hiddenProcessCount(item) > 0" class="process-chip more-chip">+{{ hiddenProcessCount(item) }}</text>
            </view>
            <text v-else class="empty-process">未选择对应工序</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.remark, '暂无备注') }}</text>
            <view class="card-actions">
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click="openEdit(item)">编辑</button>
              <button v-if="canDelete" class="danger-soft-btn mini-btn" @click="confirmDelete(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd" class="float-add" @click="openAdd">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" @change="onPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ form.id ? '编辑分类映射' : '新增分类映射' }}</text>
            <text class="popup-subtitle">设置分类名称和对应加工工序</text>
          </view>
          <button class="popup-close" @click="closeForm"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="field-label">分类名称</text>
            <uni-easyinput v-model="form.category_name" placeholder="请输入分类名称" :input-border="false" :styles="inputStyles" />
          </view>

          <view class="field-block">
            <view class="field-head">
              <text class="field-label">对应工序</text>
              <text class="field-tip">已选 {{ form.process_code_ids.length }} 项</text>
            </view>
            <view class="process-selector">
              <view v-for="item in processCodeOptions" :key="item.id" :class="isProcessSelected(item.id) ? 'select-chip active' : 'select-chip'" @click="toggleProcess(item.id)">
                <text>{{ displayText(item.name || item.processName || item.label || item.code) }}</text>
                <text v-if="item.code" class="select-code">{{ item.code }}</text>
              </view>
              <view v-if="!processCodeOptions.length" class="mini-empty">暂无工序代码</view>
            </view>
          </view>

          <view v-if="form.id" class="field-block">
            <text class="field-label">状态</text>
            <uni-data-checkbox v-model="form.is_active" mode="button" :localdata="activeOptions" selected-color="#2f7df6" />
          </view>

          <view class="field-block">
            <text class="field-label">备注</text>
            <uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="textareaStyles" />
          </view>
        </scroll-view>

        <view class="popup-actions">
          <button class="ghost-btn action-btn" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitForm">{{ saving ? '保存中' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { entrustCategoryMappingApi } from '../api/entrust/categoryMapping'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const ACCESS_PERMISSIONS = ['entrust:category:mapping', 'entrust:category:mapping:query']
const toast = useToast()

const paging = ref(null)
const formPopup = ref(null)
const rows = ref([])
const allRows = ref([])
const processCodeOptions = ref([])
const processNameMap = ref({})
const keyword = ref('')
const activeStatus = ref('all')
const total = ref(0)
const loaded = ref(false)
const saving = ref(false)
const syncing = ref(false)

const form = reactive({
  id: '',
  category_name: '',
  process_code_ids: [],
  is_active: 1,
  remark: ''
})

const statusTabs = [
  { label: '全部', value: 'all' },
  { label: '启用', value: 'active' },
  { label: '停用', value: 'inactive' }
]

const activeOptions = [
  { text: '启用', value: 1 },
  { text: '停用', value: 0 }
]

const inputStyles = { backgroundColor: '#f8fafc', borderRadius: '18rpx', color: '#0f172a' }
const textareaStyles = { backgroundColor: '#f8fafc', borderRadius: '18rpx', color: '#0f172a', minHeight: '150rpx' }

const canAdd = computed(() => hasAnyPermission(['entrust:category:mapping:add']))
const canEdit = computed(() => hasAnyPermission(['entrust:category:mapping:edit']))
const canDelete = computed(() => hasAnyPermission(['entrust:category:mapping:remove']))
const canSync = computed(() => hasAnyPermission(['entrust:category:mapping:sync']))
const filteredRows = computed(() => filterRows(allRows.value))
const renderRows = computed(() => rows.value)
const showEmpty = computed(() => loaded.value && !renderRows.value.length)

onLoad(async () => {
  const passed = await authGuard(ACCESS_PERMISSIONS)
  if (!passed) return
  await loadProcessCodes()
  reload()
})

async function loadProcessCodes() {
  try {
    const res = await entrustCategoryMappingApi.listProcessCodes()
    const list = Array.isArray(res.data) ? res.data : []
    processCodeOptions.value = list
    const map = {}
    list.forEach((item) => {
      if (item && item.id != null) map[String(item.id)] = item.name || item.processName || item.label || item.code || String(item.id)
    })
    processNameMap.value = map
  } catch (error) {
    toast.error(error.message || '加载工序代码失败')
  }
}

async function queryRows(pageNo, pageSize) {
  try {
    if (pageNo === 1) {
      const res = await entrustCategoryMappingApi.list()
      allRows.value = normalizeList(res.data)
      total.value = allRows.value.length
      loaded.value = true
    }
    const list = filteredRows.value
    const start = (pageNo - 1) * pageSize
    const pageRows = list.slice(start, start + pageSize)
    if (paging.value?.complete) paging.value.complete(pageRows)
    else rows.value = pageNo === 1 ? pageRows : rows.value.concat(pageRows)
  } catch (error) {
    paging.value?.complete(false)
    toast.error(error.message || '加载分类映射失败')
  }
}

function reload() {
  rows.value = []
  loaded.value = false
  paging.value?.reload()
}

function handleSearch() {
  reload()
}

function selectStatus(value) {
  if (activeStatus.value === value) return
  activeStatus.value = value
  reload()
}

function filterRows(list) {
  const key = keyword.value.trim().toLowerCase()
  return list.filter((item) => {
    if (activeStatus.value === 'active' && item.is_active !== 1) return false
    if (activeStatus.value === 'inactive' && item.is_active === 1) return false
    if (!key) return true
    const haystack = [item.category_name, item.remark, ...normalizeProcessIds(item.process_code_ids).map((id) => processLabel(id))].join(' ').toLowerCase()
    return haystack.includes(key)
  })
}

function countByStatus(value) {
  if (value === 'active') return allRows.value.filter((item) => item.is_active === 1).length
  if (value === 'inactive') return allRows.value.filter((item) => item.is_active !== 1).length
  return allRows.value.length
}

function normalizeList(data) {
  const list = Array.isArray(data) ? data : Array.isArray(data?.rows) ? data.rows : []
  return list.map((item) => ({
    ...item,
    is_active: Number(item.is_active ?? item.isActive ?? 1),
    process_code_ids: normalizeProcessIds(item.process_code_ids ?? item.processCodeIds)
  }))
}

function normalizeProcessIds(value) {
  if (Array.isArray(value)) return value.map((item) => Number(item)).filter((item) => Number.isFinite(item))
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value)
      if (Array.isArray(parsed)) return parsed.map((item) => Number(item)).filter((item) => Number.isFinite(item))
    } catch (error) {
      return value.split(',').map((item) => Number(item.trim())).filter((item) => Number.isFinite(item))
    }
  }
  return []
}

function processLabel(id) {
  return processNameMap.value[String(id)] || String(id)
}

function processSummary(item) {
  const ids = normalizeProcessIds(item.process_code_ids)
  if (!ids.length) return '未配置对应工序'
  return `已配置 ${ids.length} 道工序`
}

function previewProcessIds(item) {
  return normalizeProcessIds(item.process_code_ids).slice(0, 8)
}

function hiddenProcessCount(item) {
  return Math.max(normalizeProcessIds(item.process_code_ids).length - 8, 0)
}

function openAdd() {
  resetForm()
  formPopup.value?.open()
}

function openEdit(row) {
  resetForm()
  form.id = row.id
  form.category_name = row.category_name || ''
  form.process_code_ids = normalizeProcessIds(row.process_code_ids)
  form.is_active = Number(row.is_active ?? 1)
  form.remark = row.remark || ''
  formPopup.value?.open()
}

function closeForm() {
  formPopup.value?.close()
}

function resetForm() {
  form.id = ''
  form.category_name = ''
  form.process_code_ids = []
  form.is_active = 1
  form.remark = ''
}

function onPopupChange(event) {
  if (!event.show && !saving.value) resetForm()
}

function isProcessSelected(id) {
  return form.process_code_ids.includes(Number(id))
}

function toggleProcess(id) {
  const nextId = Number(id)
  if (!Number.isFinite(nextId)) return
  if (isProcessSelected(nextId)) {
    form.process_code_ids = form.process_code_ids.filter((item) => item !== nextId)
  } else {
    form.process_code_ids = form.process_code_ids.concat(nextId)
  }
}

async function submitForm() {
  const name = form.category_name.trim()
  if (!name) {
    toast.warning('请输入分类名称')
    return
  }
  saving.value = true
  try {
    const payload = {
      category_name: name,
      process_code_ids: form.process_code_ids,
      remark: form.remark.trim() || null
    }
    if (form.id) {
      payload.is_active = Number(form.is_active)
      await entrustCategoryMappingApi.update(form.id, payload)
      toast.success('修改成功')
    } else {
      await entrustCategoryMappingApi.add(payload)
      toast.success('新增成功')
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
    title: '删除分类映射',
    content: `确认删除「${displayText(row.category_name)}」吗？`,
    confirmText: '删除',
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await entrustCategoryMappingApi.remove(row.id)
        toast.success('删除成功')
        reload()
      } catch (error) {
        toast.error(error.message || '删除失败')
      }
    }
  })
}

function confirmSyncAll() {
  uni.showModal({
    title: '同步供应商能力',
    content: '将根据当前分类映射重新同步所有供应商能力，确认继续？',
    confirmText: '同步',
    success: async (res) => {
      if (!res.confirm) return
      syncing.value = true
      try {
        const result = await entrustCategoryMappingApi.syncAll()
        toast.success(result.msg || '同步完成')
        reload()
      } catch (error) {
        toast.error(error.message || '同步失败')
      } finally {
        syncing.value = false
      }
    }
  })
}

function rowKey(item, index) {
  return item.id || `${item.category_name || 'row'}-${index}`
}

function firstText(value) {
  const text = displayText(value, '类')
  return text.slice(0, 1)
}

function displayText(value, fallback = '-') {
  if (value === 0) return '0'
  if (value == null) return fallback
  const text = String(value).trim()
  return text || fallback
}

function dateText(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(0, 10)
}
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 0; }
.summary-card { display:flex; align-items:center; justify-content:space-between; padding:24rpx; background:#fff; border:2rpx solid #dbe5f1; border-radius:18rpx; box-sizing:border-box; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:38rpx; font-weight:900; }
.page-subtitle { display:block; margin-top:12rpx; color:#64748b; font-size:26rpx; line-height:1.55; }
.summary-badge { width:112rpx; height:112rpx; margin-left:20rpx; border-radius:20rpx; background:#eef6ff; color:#2563eb; display:flex; flex-direction:column; align-items:center; justify-content:center; font-weight:900; flex-shrink:0; }
.summary-badge text:first-child { font-size:38rpx; }
.summary-badge text:last-child { margin-top:4rpx; font-size:22rpx; }
.query-toolbar { margin-top:22rpx; display:flex; align-items:center; }
.search-bar { flex:1; min-width:0; }
.sync-btn { height:74rpx; margin-left:18rpx; padding:0 24rpx; border:2rpx solid #bfdbfe; border-radius:18rpx; background:#fff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:26rpx; font-weight:900; }
.sync-btn text { margin-left:8rpx; }
.status-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.status-tabs-inner { display:flex; }
.status-tab { height:58rpx; margin-right:14rpx; padding:0 24rpx; border:2rpx solid #dbe5f1; border-radius:999rpx; background:#fff; color:#334155; display:inline-flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.status-tab.active { border-color:#2f7df6; background:#2f6df4; color:#fff; }
.tab-count { min-width:28rpx; margin-left:8rpx; padding:0 8rpx; border-radius:999rpx; background:rgba(148,163,184,.16); font-size:22rpx; }
.status-tab.active .tab-count { background:rgba(255,255,255,.22); }
.list-head { margin-top:22rpx; display:flex; align-items:center; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.mapping-list { padding:18rpx 24rpx 0; }
.mapping-card,.state-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.mapping-head { display:flex; align-items:center; justify-content:space-between; }
.mapping-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#f3efff; color:#7c3aed; display:flex; align-items:center; justify-content:center; flex-shrink:0; font-size:25rpx; font-weight:900; }
.mapping-main { flex:1; min-width:0; }
.mapping-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mapping-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex-shrink:0; padding:8rpx 16rpx; border-radius:999rpx; font-size:22rpx; font-weight:900; }
.status-pill.success { background:#ecfdf5; color:#16a34a; border:2rpx solid #bbf7d0; }
.status-pill.muted { background:#f1f5f9; color:#64748b; border:2rpx solid #e2e8f0; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.metric-item { min-height:104rpx; margin-right:10rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item:last-child { margin-right:0; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.process-panel { margin-top:18rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.process-wrap { display:flex; flex-wrap:wrap; }
.process-chip { max-width:100%; margin:0 10rpx 10rpx 0; padding:8rpx 14rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; line-height:1.3; }
.more-chip { background:#f1f5f9; color:#64748b; font-weight:900; }
.empty-process { color:#94a3b8; font-size:24rpx; }
.card-foot { margin-top:18rpx; display:flex; align-items:center; justify-content:space-between; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-left:12rpx; display:flex; align-items:center; }
.mini-btn { min-width:82rpx; height:54rpx; margin:0 0 0 8rpx; padding:0 16rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.primary-soft-btn { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.danger-soft-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.empty-card { min-height:210rpx; margin:20rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc,.mini-empty { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.float-add { position:fixed; right:28rpx; bottom:calc(36rpx + env(safe-area-inset-bottom)); z-index:20; height:76rpx; padding:0 28rpx; border-radius:999rpx; background:#2f6df4; color:#fff; box-shadow:0 16rpx 36rpx rgba(47,109,244,.28); display:flex; align-items:center; justify-content:center; font-size:27rpx; font-weight:900; }
.float-add text { margin-left:8rpx; }
.popup-panel { max-height:86vh; padding:26rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; background:#fff; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:24rpx; }
.popup-close { width:58rpx; height:58rpx; border-radius:999rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.form-scroll { max-height:62vh; margin-top:22rpx; }
.field-block { margin-bottom:22rpx; }
.field-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:12rpx; }
.field-label { display:block; margin-bottom:12rpx; color:#334155; font-size:25rpx; font-weight:900; }
.field-head .field-label { margin-bottom:0; }
.field-tip { color:#64748b; font-size:23rpx; }
.process-selector { display:flex; flex-wrap:wrap; }
.select-chip { max-width:100%; margin:0 12rpx 12rpx 0; padding:14rpx 18rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#f8fafc; color:#334155; display:flex; align-items:center; font-size:24rpx; font-weight:900; }
.select-chip.active { border-color:#2f7df6; background:#eff6ff; color:#2563eb; }
.select-code { margin-left:8rpx; color:#94a3b8; font-size:21rpx; font-weight:500; }
.popup-actions { display:flex; padding-top:12rpx; }
.action-btn { flex:1; height:78rpx; border-radius:18rpx; font-size:28rpx; font-weight:900; }
.action-btn + .action-btn { margin-left:18rpx; }
.primary-btn { background:#2f6df4; color:#fff; }
.page-bottom-space { height:126rpx; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
