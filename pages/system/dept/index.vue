<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="pagingRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="50"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多数据了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">部门管理</text>
              <text class="page-subtitle">同步电脑端系统管理部门管理，维护层级、负责人、联系方式和启停状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ flatRows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索部门名称/负责人/电话"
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
              <text class="section-title">部门树</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button class="expand-btn" @click="toggleExpandAll">
              <uni-icons :type="allExpanded ? 'top' : 'bottom'" size="16" color="#2563eb" />
              <text>{{ allExpanded ? '折叠' : '展开' }}</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="home" size="32" color="#94a3b8" />
        <text class="empty-title">暂无部门</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="dept-list">
        <view
          v-for="item in visibleRows"
          :key="item.deptId"
          class="dept-card"
          :style="{ marginLeft: `${item.level * 22}rpx` }"
        >
          <view class="dept-card-head" @click="item.hasChildren ? toggleExpand(item) : openDetail(item)">
            <button class="expand-dot" @click.stop="toggleExpand(item)">
              <uni-icons v-if="item.hasChildren" :type="isExpanded(item.deptId) ? 'bottom' : 'right'" size="16" color="#64748b" />
            </button>
            <view :class="statusBadgeClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
            <view class="dept-main">
              <view class="dept-title-line">
                <text class="dept-title">{{ displayText(item.deptName, '未命名部门') }}</text>
                <text class="dept-sort">排序 {{ displayText(item.orderNum, '0') }}</text>
              </view>
              <text class="dept-path">{{ displayText(item.leader || item.phone || item.email, '暂无负责人信息') }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ item.childrenCount || 0 }}</text>
              <text class="metric-label">子部门</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.leader) }}</text>
              <text class="metric-label">负责人</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.phone, '未维护') }}</text>
              <text class="metric-label">联系电话</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">邮箱</text>
              <text class="info-value">{{ displayText(item.email) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">上级部门</text>
              <text class="info-value">{{ displayText(item.parentPath, '主类目') }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ dateTimeText(item.createTime) }}</text>
            <view class="card-actions">
              <button v-if="canEdit" class="ghost-btn mini-btn" @click="openForm(item)">编辑</button>
              <button v-if="canAdd" class="primary-soft-btn mini-btn" @click="openForm(null, item)">新增</button>
              <button v-if="canRemove && item.parentId !== 0" class="danger-btn mini-btn" @click="confirmRemove(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd" class="add-fab" @click="openForm()">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选部门</text>
            <text class="popup-subtitle">按名称、状态、负责人和电话筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block"><text class="label">部门名称</text><uni-easyinput v-model="queryForm.deptName" placeholder="请输入部门名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">负责人</text><uni-easyinput v-model="queryForm.leader" placeholder="请输入负责人" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">联系电话</text><uni-easyinput v-model="queryForm.phone" placeholder="请输入联系电话" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusFilterOptions" selected-color="#2f7df6" />
        </view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">查询</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">部门名称、排序和负责人可直接维护</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label">上级部门</text>
            <uni-data-select v-model="form.parentId" :localdata="parentOptions" placeholder="选择上级部门" />
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label required">部门名称</text>
              <uni-easyinput v-model="form.deptName" placeholder="请输入部门名称" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label required">显示排序</text>
              <uni-easyinput v-model="form.orderNum" type="number" placeholder="0" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label">负责人</text>
              <uni-easyinput v-model="form.leader" placeholder="请输入负责人" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">联系电话</text>
              <uni-easyinput v-model="form.phone" placeholder="请输入联系电话" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label">邮箱</text>
              <uni-easyinput v-model="form.email" placeholder="请输入邮箱" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">状态</text>
              <uni-data-checkbox v-model="form.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitForm">{{ submitting ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.deptName, '部门详情') }}</text>
            <text class="popup-subtitle">{{ statusText(detail.status) }} · 排序 {{ displayText(detail.orderNum, '0') }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.status)">
            <view class="overview-main">
              <text class="overview-title">{{ displayText(detail.deptName) }}</text>
              <text class="overview-desc">{{ displayText(detail.leader, '未填写负责人') }} · {{ displayText(detail.phone, '未填写电话') }}</text>
            </view>
          </view>
          <view class="detail-grid">
            <view class="detail-item"><text>部门名称</text><text>{{ displayText(detail.deptName) }}</text></view>
            <view class="detail-item"><text>上级部门</text><text>{{ displayText(detail.parentPath, '主类目') }}</text></view>
            <view class="detail-item"><text>负责人</text><text>{{ displayText(detail.leader) }}</text></view>
            <view class="detail-item"><text>联系电话</text><text>{{ displayText(detail.phone) }}</text></view>
            <view class="detail-item"><text>邮箱</text><text>{{ displayText(detail.email) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark, '暂无备注') }}</text></view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-soft-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { deptApi } from '../api/system/dept'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'

const paging = ref(null)
const pagingRows = ref([])
const filterPopup = ref(null)
const formPopup = ref(null)
const detailPopup = ref(null)
const rows = ref([])
const keyword = ref('')
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const submitting = ref(false)
const expandedIds = ref([])
const editingId = ref(null)
const detail = ref({})
const toast = useToast()

const queryForm = reactive({ deptName: '', leader: '', phone: '', status: '' })
const form = reactive(defaultForm())
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const statusOptions = [{ text: '正常', value: '0' }, { text: '停用', value: '1' }]
const statusFilterOptions = [{ text: '全部', value: '' }, ...statusOptions]

const canAdd = computed(() => hasAnyPermission(['system:dept:add']))
const canEdit = computed(() => hasAnyPermission(['system:dept:edit']))
const canRemove = computed(() => hasAnyPermission(['system:dept:remove']))
const formTitle = computed(() => editingId.value ? '编辑部门' : '新增部门')
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) count += 1 })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const flatRows = computed(() => flattenTree(buildTree(rows.value)))
const visibleRows = computed(() => flatRows.value.filter((item) => {
  const text = trimText(keyword.value).toLowerCase()
  const deptName = trimText(queryForm.deptName).toLowerCase()
  const leader = trimText(queryForm.leader).toLowerCase()
  const phone = trimText(queryForm.phone).toLowerCase()
  const status = trimText(queryForm.status)
  const matchesText = !text || item.searchText.includes(text)
  const matchesName = !deptName || trimText(item.deptName).toLowerCase().includes(deptName)
  const matchesLeader = !leader || trimText(item.leader).toLowerCase().includes(leader)
  const matchesPhone = !phone || trimText(item.phone).toLowerCase().includes(phone)
  const matchesStatus = !status || String(item.status) === status
  const matchesExpand = text || item.parentIds.every((id) => isExpanded(id))
  return matchesText && matchesName && matchesLeader && matchesPhone && matchesStatus && matchesExpand
}))
const showEmpty = computed(() => loaded.value && !loading.value && visibleRows.value.length === 0)
const listTipText = computed(() => `共 ${flatRows.value.length} 项，当前显示 ${visibleRows.value.length} 项`)
const allExpanded = computed(() => {
  const ids = flatRows.value.filter((item) => item.hasChildren).map((item) => item.deptId)
  return ids.length > 0 && ids.every((id) => isExpanded(id))
})
const parentOptions = computed(() => [
  { text: '主类目', value: 0 },
  ...flatRows.value
    .filter((item) => !editingId.value || item.deptId !== editingId.value)
    .map((item) => ({ text: `${'　'.repeat(item.level)}${item.deptName}`, value: item.deptId })),
])

function defaultForm() {
  return {
    deptId: undefined,
    parentId: 0,
    deptName: '',
    orderNum: 0,
    leader: '',
    phone: '',
    email: '',
    status: '0',
    remark: '',
  }
}
function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function dateTimeText(value) { if (!value) return '-'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function sameId(left, right) { return String(left) === String(right) }
function uniqueIds(list = []) {
  const seen = new Set()
  return list.filter((id) => {
    const key = String(id)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
function isExpanded(id) { return expandedIds.value.some((item) => sameId(item, id)) }
function normalizeDept(row = {}) {
  return {
    ...row,
    deptId: row.deptId ?? row.dept_id ?? row.id,
    parentId: row.parentId ?? row.parent_id ?? 0,
    deptName: row.deptName ?? row.dept_name ?? row.name ?? row.label,
    orderNum: row.orderNum ?? row.order_num ?? 0,
    leader: row.leader ?? row.manager,
    phone: row.phone ?? row.tel,
    email: row.email,
    status: String(row.status ?? '0'),
    remark: row.remark,
    createTime: row.createTime ?? row.create_time,
  }
}
function buildTree(list = []) {
  const normalized = (Array.isArray(list) ? list : []).map(normalizeDept)
  const map = new Map(normalized.map((item) => [String(item.deptId), { ...item, children: [] }]))
  const roots = []
  normalized.forEach((item) => {
    const node = map.get(String(item.deptId))
    const parent = map.get(String(item.parentId))
    if (parent && !sameId(parent.deptId, node.deptId)) parent.children.push(node)
    else roots.push(node)
  })
  const sortTree = (nodes = []) => nodes
    .sort((a, b) => Number(a.orderNum || 0) - Number(b.orderNum || 0))
    .map((item) => ({ ...item, children: sortTree(item.children) }))
  return sortTree(roots)
}
function flattenTree(list = [], level = 0, parentIds = [], parentLabels = []) {
  return (Array.isArray(list) ? list : []).flatMap((item) => {
    const children = Array.isArray(item.children) ? item.children : []
    const pathLabels = [...parentLabels, item.deptName].filter(Boolean)
    const node = {
      ...item,
      level,
      parentIds,
      parentPath: parentLabels.length ? parentLabels.join(' / ') : '主类目',
      hasChildren: children.length > 0,
      childrenCount: children.length,
      searchText: [
        ...pathLabels,
        item.leader,
        item.phone,
        item.email,
      ].filter(Boolean).join(' ').toLowerCase(),
    }
    return [node, ...flattenTree(children, level + 1, [...parentIds, item.deptId], pathLabels)]
  })
}
function buildQuery() {
  const query = {}
  const text = trimText(keyword.value)
  if (text) query.deptName = text
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) query[key] = queryForm[key] })
  return query
}
async function queryRows() {
  if (!initialized.value) { completePaging([]); return }
  loading.value = true
  try {
    const response = await deptApi.list(buildQuery())
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载部门列表失败')
      toast.showErrorToast(response.message || '加载部门列表失败')
      return
    }
    rows.value = Array.isArray(response.data) ? response.data.map(normalizeDept) : []
    loaded.value = true
    expandRootNodes()
    completePaging(visibleRows.value)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载部门列表失败')
    toast.showErrorToast(error?.message || '加载部门列表失败')
  } finally {
    loading.value = false
  }
}
function completePaging(list) {
  pagingRows.value = list
  if (paging.value?.completeByNoMore) { paging.value.completeByNoMore(list, true); return }
  paging.value?.completeByTotal?.(list, list.length)
}
function completePagingError(message) {
  rows.value = []
  pagingRows.value = []
  paging.value?.completeByError?.(message)
}
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function handleSearch() { refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function resetFilter() {
  keyword.value = ''
  Object.assign(queryForm, { deptName: '', leader: '', phone: '', status: '' })
  closeFilter()
  refreshList()
}
function expandRootNodes() {
  const rootIds = flatRows.value.filter((item) => item.level === 0 && item.hasChildren).map((item) => item.deptId)
  expandedIds.value = uniqueIds([...expandedIds.value, ...rootIds])
}
function toggleExpand(item = {}) {
  if (!item.hasChildren) return
  expandedIds.value = isExpanded(item.deptId)
    ? expandedIds.value.filter((id) => !sameId(id, item.deptId))
    : uniqueIds([...expandedIds.value, item.deptId])
}
function toggleExpandAll() {
  expandedIds.value = allExpanded.value ? [] : flatRows.value.filter((item) => item.hasChildren).map((item) => item.deptId)
}
function resetForm() { Object.assign(form, defaultForm()) }
function openForm(row = null, parent = null) {
  resetForm()
  editingId.value = row?.deptId || null
  if (parent?.deptId) form.parentId = parent.deptId
  if (row?.deptId) Object.assign(form, defaultForm(), normalizeDept(row))
  formPopup.value?.open?.('bottom')
}
function closeForm() { if (!submitting.value) formPopup.value?.close?.() }
function openDetail(row = {}) {
  detail.value = normalizeDept(row)
  detailPopup.value?.open?.('bottom')
}
function closeDetail() { detailPopup.value?.close?.() }
function editFromDetail() {
  const row = detail.value
  closeDetail()
  openForm(row)
}
function validateForm() {
  if (!hasText(form.deptName)) { toast.showToast('请输入部门名称'); return false }
  if (!hasText(form.orderNum)) { toast.showToast('请输入显示排序'); return false }
  if (editingId.value && sameId(form.parentId, editingId.value)) { toast.showToast('上级部门不能选择自己'); return false }
  return true
}
function buildPayload() {
  return {
    ...form,
    deptId: editingId.value || form.deptId,
    parentId: Number(form.parentId) || 0,
    orderNum: Number(form.orderNum) || 0,
    status: String(form.status ?? '0'),
  }
}
async function submitForm() {
  if (!validateForm()) return
  submitting.value = true
  try {
    const response = editingId.value ? await deptApi.update(buildPayload()) : await deptApi.add(buildPayload())
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '保存部门失败'); return }
    toast.showSuccessToast(editingId.value ? '部门已修改' : '部门已新增')
    formPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}
function confirmRemove(row = {}) {
  uni.showModal({
    title: '删除部门',
    content: `确认删除“${displayText(row.deptName, '该部门')}”？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      const response = await deptApi.remove(row.deptId)
      if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '删除部门失败'); return }
      toast.showSuccessToast('部门已删除')
      refreshList()
    },
  })
}
function statusText(value) { return String(value) === '0' ? '正常' : String(value) === '1' ? '停用' : displayText(value) }
function statusBadgeClass(value) { return String(value) === '0' ? 'status-pill status-success' : 'status-pill status-warning' }
function overviewClass(value) { return String(value) === '0' ? 'overview-card status-success' : 'overview-card status-warning' }

onLoad(async () => {
  initialized.value = await authGuard(['system:dept:list'])
  if (initialized.value) refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.dept-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.dept-main,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#f0fdf4; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#16a34a; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.dept-card-head,.metric-grid,.info-grid,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.expand-btn,.expand-dot,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.danger-btn,.add-fab { margin:0; padding:0; border:0; }
.filter-btn,.expand-btn { height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn { width:148rpx; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.expand-btn { min-width:132rpx; height:68rpx; color:#2563eb; border-color:#bfdbfe; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.dept-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.dept-card { padding:20rpx; }
.dept-card-head { align-items:center; gap:12rpx; }
.expand-dot { flex-shrink:0; width:44rpx; height:58rpx; border-radius:16rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.status-pill { flex-shrink:0; max-width:110rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; font-size:21rpx; font-weight:900; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.dept-title-line { display:flex; align-items:center; gap:12rpx; min-width:0; }
.dept-title { flex:1; min-width:0; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.dept-sort { flex-shrink:0; padding:0 10rpx; border-radius:999rpx; background:#eef2f7; color:#64748b; font-size:20rpx; line-height:32rpx; font-weight:900; }
.dept-path { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide,.detail-item.wide { grid-column:1 / -1; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title,.popup-title,.overview-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.empty-title { margin-top:16rpx; }
.add-fab { position:fixed; right:32rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; min-width:144rpx; height:78rpx; padding:0 24rpx; border-radius:999rpx; background:#16a34a; color:#fff; box-shadow:0 16rpx 34rpx rgba(22,163,74,.26); display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:26rpx; font-weight:900; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel,.form-panel { min-height:72vh; }
.form-scroll,.detail-scroll { max-height:66vh; }
.overview-card { padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; align-items:center; }
.overview-title { font-size:31rpx; line-height:1.25; }
.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; color:#64748b; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
