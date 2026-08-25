<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="resourceRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多辅资源了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">辅资源管理</text>
              <text class="page-subtitle">同步电脑端设备管理辅资源，维护辅资源编号、类型、数量和拆装时长</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索编号/类型"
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

          <view class="list-head">
            <view>
              <text class="section-title">辅资源列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="canAdd" class="add-btn" @click="openForm()">
              <uni-icons type="plusempty" size="17" color="#ffffff" />
              <text>新增</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="settings" size="32" color="#94a3b8" />
        <text class="empty-title">暂无辅资源</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="resource-list">
        <view v-for="(item, index) in resourceRows" :key="rowKey(item, index)" class="resource-card" @click="openDetail(item)">
          <view class="resource-head">
            <view class="resource-badge">
              <text>辅</text>
            </view>
            <view class="resource-main">
              <text class="resource-title">{{ displayText(item.code, '未维护编号') }}</text>
              <text class="resource-subtitle">{{ displayText(item.type, '未维护类型') }}</text>
            </view>
            <view class="qty-pill">
              <text>{{ qtyText(item.quantity) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ displayText(item.installationDuration) }}</text>
              <text class="metric-label">安装时长</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.disassemblyDuration) }}</text>
              <text class="metric-label">拆装时长</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateText(item.updatedAt || item.createdAt) }}</text>
              <text class="metric-label">更新时间</text>
            </view>
          </view>

          <view class="desc-box">
            <text>{{ displayText(item.description || item.remark, '未维护描述') }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">ID {{ displayText(item.id) }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canRemove" class="danger-soft-btn mini-btn" @click.stop="handleDelete(item)">删除</button>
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
            <text class="popup-title">筛选辅资源</text>
            <text class="popup-subtitle">按辅资源编号和类型筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">辅资源编号</text><uni-easyinput v-model="queryForm.code" placeholder="请输入辅资源编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">类型</text><uni-easyinput v-model="queryForm.type" placeholder="请输入类型" :input-border="false" :styles="inputStyles" /></view>
        </view>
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
            <text class="popup-title">{{ displayText(detail.code, '辅资源详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.type, '未维护类型') }} · 数量 {{ qtyText(detail.quantity) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="detail-grid">
          <view class="detail-item"><text>辅资源编号</text><text>{{ displayText(detail.code) }}</text></view>
          <view class="detail-item"><text>类型</text><text>{{ displayText(detail.type) }}</text></view>
          <view class="detail-item"><text>数量</text><text>{{ qtyText(detail.quantity) }}</text></view>
          <view class="detail-item"><text>安装时长</text><text>{{ displayText(detail.installationDuration) }}</text></view>
          <view class="detail-item"><text>拆装时长</text><text>{{ displayText(detail.disassemblyDuration) }}</text></view>
          <view class="detail-item"><text>更新时间</text><text>{{ dateText(detail.updatedAt || detail.createdAt) }}</text></view>
          <view class="detail-item wide"><text>描述</text><text>{{ displayText(detail.description) }}</text></view>
          <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark) }}</text></view>
        </view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!saving">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ form.id ? '编辑辅资源' : '新增辅资源' }}</text>
            <text class="popup-subtitle">编号、类型和数量为必填项</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-grid">
            <view class="field-block"><text class="label required">辅资源编号</text><uni-easyinput v-model="form.code" placeholder="请输入辅资源编号" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label required">类型</text><uni-easyinput v-model="form.type" placeholder="请输入类型" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label required">数量</text><uni-easyinput v-model="form.quantity" type="number" placeholder="请输入数量" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">安装时长</text><uni-easyinput v-model="form.installationDuration" placeholder="如：1D" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-block"><text class="label">拆装时长</text><uni-easyinput v-model="form.disassemblyDuration" placeholder="如：2D" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">描述</text><uni-easyinput v-model="form.description" type="textarea" placeholder="请输入描述" :input-border="false" :styles="inputStyles" /></view>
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
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { auxiliaryResourceApi } from '../api/system/auxiliaryResource'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const PAGE_SIZE = 20
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const resourceRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const saving = ref(false)
const detail = ref({})
const queryForm = reactive({ code: '', type: '' })
const form = reactive(createForm())
const toast = useToast()
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const canAdd = computed(() => hasAnyPermission(['system:auxiliary:add']))
const canEdit = computed(() => hasAnyPermission(['system:auxiliary:edit']))
const canRemove = computed(() => hasAnyPermission(['system:auxiliary:remove']))
const activeFilterCount = computed(() => (hasText(keyword.value) ? 1 : 0) + (hasText(queryForm.code) ? 1 : 0) + (hasText(queryForm.type) ? 1 : 0))
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个辅资源`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)

function createForm() {
  return { id: '', code: '', type: '', quantity: 1, installationDuration: '', disassemblyDuration: '', description: '', remark: '' }
}
function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function toNumber(value, fallback = 1) {
  const next = Number(value)
  return Number.isFinite(next) ? next : fallback
}
function qtyText(value) { return String(toNumber(value, 0)) }
function dateText(value) { if (!value) return '-'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function normalizeResource(row = {}) {
  return {
    id: row.id,
    code: row.code || '',
    type: row.type || '',
    quantity: toNumber(row.quantity, 1),
    installationDuration: row.installationDuration ?? row.installation_duration ?? '',
    disassemblyDuration: row.disassemblyDuration ?? row.disassembly_duration ?? '',
    description: row.description || '',
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
    remark: row.remark || '',
  }
}
function buildPayload() {
  return {
    id: form.id || undefined,
    code: trimText(form.code) || undefined,
    type: trimText(form.type) || undefined,
    quantity: toNumber(form.quantity, 1),
    installationDuration: trimText(form.installationDuration) || undefined,
    disassemblyDuration: trimText(form.disassemblyDuration) || undefined,
    description: trimText(form.description) || undefined,
    remark: trimText(form.remark) || undefined,
  }
}
function rowKey(item, index) { return item.id || item.code || String(index) }
function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    query.code = text
    query.type = text
  }
  if (hasText(queryForm.code)) query.code = queryForm.code
  if (hasText(queryForm.type)) query.type = queryForm.type
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await auxiliaryResourceApi.list(buildQuery(pageNo, pageSize))
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeResource)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载辅资源失败')
    toast.showErrorToast(error?.message || '加载辅资源失败')
  } finally {
    loading.value = false
  }
}
function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) { paging.value.completeByNoMore(pageList, noMore); return }
  paging.value?.completeByTotal?.(pageList, totalCount)
}
function completePagingError(message) {
  rows.value = []
  total.value = 0
  resourceRows.value = []
  paging.value?.completeByError?.(message)
}
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function handleSearch() { closeFilter(); refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function resetFilter() {
  keyword.value = ''
  Object.assign(queryForm, { code: '', type: '' })
  closeFilter()
  refreshList()
}
async function loadDetail(id) {
  const response = await auxiliaryResourceApi.get(id)
  return normalizeResource(response.data || response || {})
}
async function openDetail(row) {
  try {
    detail.value = await loadDetail(row.id)
    detailPopup.value?.open?.('bottom')
  } catch (error) {
    toast.showErrorToast(error?.message || '加载辅资源详情失败')
  }
}
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) { if (!event?.show) detail.value = {} }
async function openForm(row) {
  Object.assign(form, createForm())
  if (row?.id) {
    try {
      Object.assign(form, await loadDetail(row.id))
    } catch (error) {
      Object.assign(form, normalizeResource(row))
    }
  }
  formPopup.value?.open?.('bottom')
}
function closeForm() { if (!saving.value) formPopup.value?.close?.() }
function editFromDetail() {
  const current = detail.value
  closeDetail()
  openForm(current)
}
function validateForm() {
  if (!hasText(form.code)) { toast.showToast('请输入辅资源编号'); return false }
  if (!hasText(form.type)) { toast.showToast('请输入类型'); return false }
  if (toNumber(form.quantity, 0) <= 0) { toast.showToast('请输入大于0的数量'); return false }
  return true
}
async function submitForm() {
  if (saving.value || !validateForm()) return
  saving.value = true
  try {
    const payload = buildPayload()
    if (payload.id) await auxiliaryResourceApi.update(payload)
    else await auxiliaryResourceApi.create(payload)
    toast.showSuccessToast(payload.id ? '辅资源修改成功' : '辅资源新增成功')
    formPopup.value?.close?.()
    refreshList()
  } catch (error) {
    toast.showErrorToast(error?.message || '保存失败')
  } finally {
    saving.value = false
  }
}
function handleDelete(item) {
  uni.showModal({
    title: '删除辅资源',
    content: `确认删除 ${displayText(item.code, '该辅资源')}？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await auxiliaryResourceApi.delete(item.id)
        toast.showSuccessToast('删除成功')
        refreshList()
      } catch (error) {
        toast.showErrorToast(error?.message || '删除失败')
      }
    },
  })
}

onLoad(async () => {
  initialized.value = await authGuard(['system:auxiliary:list'])
  if (initialized.value) refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.resource-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.resource-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#f0fdf4; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#16a34a; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.resource-head,.metric-grid,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.add-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.danger-soft-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.add-btn { width:128rpx; height:64rpx; border-radius:16rpx; background:#16a34a; display:flex; align-items:center; justify-content:center; gap:8rpx; color:#fff; font-size:24rpx; font-weight:900; }
.resource-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.resource-card { padding:22rpx; }
.resource-head { align-items:center; gap:12rpx; }
.resource-badge { flex-shrink:0; width:58rpx; height:58rpx; border-radius:18rpx; background:#f0fdf4; color:#16a34a; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.resource-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.resource-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.qty-pill { flex-shrink:0; min-width:74rpx; height:44rpx; padding:0 14rpx; border-radius:999rpx; background:#eff6ff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.qty-pill text { font-size:22rpx; font-weight:900; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#f0fdf4; border-color:#bbf7d0; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#16a34a; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.desc-box { margin-top:18rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; color:#475569; font-size:23rpx; line-height:1.45; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.danger-soft-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#16a34a; color:#fff; }
.primary-soft-btn { background:#f0fdf4; color:#16a34a; border:2rpx solid #bbf7d0; }
.danger-soft-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:18rpx 24rpx 0; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; box-sizing:border-box; }
.empty-title { margin-top:16rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel,.form-panel { min-height:66vh; }
.form-scroll { max-height:58vh; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item.wide { grid-column:1 / -1; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
