<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="equipmentRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多主资源了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">主资源管理</text>
              <text class="page-subtitle">同步电脑端设备管理主资源档案，维护设备编号、状态、能力和加工范围</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>台</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索编号/名称/类别"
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

          <view class="quick-row">
            <button
              v-for="item in quickStatusOptions"
              :key="item.value"
              :class="queryForm.status === item.value ? 'quick-chip active' : 'quick-chip'"
              @click="selectStatus(item.value)"
            >
              {{ item.text }}
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">主资源列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="canAdd" class="add-btn" @click="handleAdd">
              <uni-icons type="plusempty" size="17" color="#ffffff" />
              <text>新增</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="gear" size="32" color="#94a3b8" />
        <text class="empty-title">暂无主资源</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="equipment-list">
        <view v-for="(item, index) in equipmentRows" :key="rowKey(item, index)" class="equipment-card" @click="handleDetail(item)">
          <view class="equipment-head">
            <view :class="statusBadgeClass(item.status)">
              <text>{{ statusShortText(item.status) }}</text>
            </view>
            <view class="equipment-main">
              <text class="equipment-title">{{ displayText(item.equipmentName || item.equipmentCode, '未命名主资源') }}</text>
              <text class="equipment-subtitle">{{ displayText(item.equipmentCode) }} · {{ displayText(item.category, '未分类') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ getEquipmentStatusLabel(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ displayText(item.productionCapacity) }}</text>
              <text class="metric-label">产能</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.brand) }}</text>
              <text class="metric-label">品牌</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.model) }}</text>
              <text class="metric-label">型号</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">使用部门</text>
              <text class="info-value">{{ displayText(item.department) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">启用年月</text>
              <text class="info-value">{{ displayText(item.commissionYearMonth) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">可加工工序</text>
              <text class="info-value">{{ getEquipmentProcessText(item) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.machiningRange || item.travelRange, '未维护加工范围') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="handleDetail(item)">详情</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="handleEdit(item)">编辑</button>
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
            <text class="popup-title">筛选主资源</text>
            <text class="popup-subtitle">按设备编号、名称、类别和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">设备编号</text><uni-easyinput v-model="queryForm.equipmentCode" placeholder="请输入设备编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">设备名称</text><uni-easyinput v-model="queryForm.equipmentName" placeholder="请输入设备名称" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">类别</text><uni-easyinput v-model="queryForm.category" placeholder="请输入类别" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block">
            <text class="label">状态</text>
            <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
          </view>
        </view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="handleReset">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { equipmentApi } from './api/system/equipment'
import { authGuard, hasAnyPermission } from './router/guard'
import { useToast } from './hooks/useToast'
import {
  createEquipmentQuery,
  getEquipmentProcessText,
  getEquipmentStatusLabel,
  normalizeEquipment
} from './utils/equipment'

const PAGE_SIZE = 20
const paging = ref(null)
const filterPopup = ref(null)
const equipmentRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const queryForm = reactive(createEquipmentQuery())
const toast = useToast()
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const statusOptions = [
  { text: '全部', value: '' },
  { text: '正常', value: 1 },
  { text: '维护中', value: 2 },
  { text: '停用', value: 3 },
]
const quickStatusOptions = statusOptions
const canAdd = computed(() => hasAnyPermission(['system:equipment:add']))
const canEdit = computed(() => hasAnyPermission(['system:equipment:edit']))
const canRemove = computed(() => hasAnyPermission(['system:equipment:remove']))
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  if (hasText(queryForm.equipmentCode)) count += 1
  if (hasText(queryForm.equipmentName)) count += 1
  if (hasText(queryForm.category)) count += 1
  if (queryForm.status !== '') count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个主资源`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)

function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function rowKey(item, index) { return item.id || item.equipmentCode || String(index) }
function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    query.equipmentCode = text
    query.equipmentName = text
    query.category = text
  }
  if (hasText(queryForm.equipmentCode)) query.equipmentCode = queryForm.equipmentCode
  if (hasText(queryForm.equipmentName)) query.equipmentName = queryForm.equipmentName
  if (hasText(queryForm.category)) query.category = queryForm.category
  if (queryForm.status !== '') query.status = queryForm.status
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await equipmentApi.list(buildQuery(pageNo, pageSize))
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeEquipment)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载主资源失败')
    toast.showErrorToast(error?.message || '加载主资源失败')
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
  equipmentRows.value = []
  paging.value?.completeByError?.(message)
}
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function handleSearch() { closeFilter(); refreshList() }
function selectStatus(status) { queryForm.status = status; refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function handleReset() {
  Object.assign(queryForm, createEquipmentQuery())
  keyword.value = ''
  closeFilter()
  refreshList()
}
function handleAdd() { uni.navigateTo({ url: '/pages/equipment/form' }) }
function handleEdit(item) { uni.navigateTo({ url: `/pages/equipment/form?id=${encodeURIComponent(item.id)}` }) }
function handleDetail(item) { uni.navigateTo({ url: `/pages/equipment/detail?id=${encodeURIComponent(item.id)}` }) }
function handleDelete(item) {
  uni.showModal({
    title: '删除主资源',
    content: `确认删除 ${displayText(item.equipmentName || item.equipmentCode, '该主资源')}？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await equipmentApi.delete(item.id)
        toast.showSuccessToast('删除成功')
        refreshList()
      } catch (error) {
        toast.showErrorToast(error?.message || '删除失败')
      }
    },
  })
}
function statusClass(status) {
  if (Number(status) === 1) return 'status-pill status-success'
  if (Number(status) === 2) return 'status-pill status-warning'
  if (Number(status) === 3) return 'status-pill status-danger'
  return 'status-pill status-primary'
}
function statusBadgeClass(status) {
  if (Number(status) === 1) return 'status-badge status-badge-success'
  if (Number(status) === 2) return 'status-badge status-badge-warning'
  if (Number(status) === 3) return 'status-badge status-badge-danger'
  return 'status-badge status-badge-default'
}
function statusShortText(status) {
  if (Number(status) === 1) return '正'
  if (Number(status) === 2) return '维'
  if (Number(status) === 3) return '停'
  return '资'
}

onLoad(async () => {
  initialized.value = await authGuard(['system:equipment:list'])
  if (initialized.value) refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.equipment-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; }
.summary-main,.equipment-main { flex:1; min-width:0; }
.summary-main { margin-right:18rpx; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.quick-row,.list-head,.equipment-head,.metric-grid,.info-grid,.card-foot,.card-actions,.filter-actions,.popup-head { display:flex; }
.query-toolbar { align-items:center; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; margin-right:14rpx; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.quick-chip,.add-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.danger-soft-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn text { margin-left:8rpx; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.quick-row { margin-top:18rpx; overflow-x:auto; white-space:nowrap; }
.quick-chip { flex-shrink:0; height:58rpx; padding:0 22rpx; margin-right:12rpx; border-radius:999rpx; background:#fff; border:2rpx solid #dbe5f1; color:#475569; font-size:23rpx; font-weight:900; }
.quick-chip.active { background:#eff6ff; border-color:#93c5fd; color:#2563eb; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.list-head > view { flex:1; min-width:0; margin-right:16rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.add-btn { width:128rpx; height:64rpx; border-radius:16rpx; background:#2563eb; display:flex; align-items:center; justify-content:center; color:#fff; font-size:24rpx; font-weight:900; }
.add-btn text { margin-left:8rpx; }
.equipment-list { padding:0 24rpx 28rpx; display:block; }
.equipment-card { padding:22rpx; margin-bottom:20rpx; }
.equipment-card:last-child { margin-bottom:0; }
.equipment-head { align-items:center; }
.equipment-main { margin-right:12rpx; }
.status-badge { flex-shrink:0; width:58rpx; height:58rpx; margin-right:12rpx; border-radius:18rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.status-badge-success { background:#ecfdf5; color:#16a34a; }
.status-badge-warning { background:#fff7ed; color:#f97316; }
.status-badge-danger { background:#fef2f2; color:#dc2626; }
.status-badge-default { background:#eff6ff; color:#2563eb; }
.equipment-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.equipment-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex-shrink:0; max-width:132rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.status-primary { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.status-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.metric-grid { margin-top:18rpx; }
.metric-item { flex:1; min-width:0; padding:16rpx 12rpx; margin-right:12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item:last-child { margin-right:0; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { flex-wrap:wrap; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item { width:48%; box-sizing:border-box; margin-top:12rpx; }
.info-item:nth-child(odd) { margin-right:4%; }
.info-item.wide { width:100%; margin-right:0; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { display:block; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.card-actions { align-items:center; flex-wrap:wrap; justify-content:flex-end; }
.card-actions .mini-btn { margin-left:8rpx; margin-top:8rpx; }
.foot-text { display:block; color:#94a3b8; font-size:22rpx; line-height:1.4; word-break:break-all; }
.ghost-btn,.primary-btn,.primary-soft-btn,.danger-soft-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.danger-soft-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; margin-bottom:22rpx; }
.popup-head > view { flex:1; min-width:0; margin-right:16rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid { display:flex; flex-wrap:wrap; }
.field-grid .field-block { width:48%; margin-right:4%; }
.field-grid .field-block:nth-child(2n) { margin-right:0; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.filter-actions { margin-top:24rpx; }
.filter-actions .action-btn + .action-btn { margin-left:14rpx; }
.page-bottom-space { height:180rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
