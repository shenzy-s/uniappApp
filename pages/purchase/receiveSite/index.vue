<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="siteRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">收货点</text>
              <text class="page-subtitle">维护本厂与委外收货点，供拆单分组和采购决策使用</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || siteRows.length }}</text>
              <text>点</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.siteName"
              class="search-bar"
              radius="18"
              placeholder="搜索收货点名称"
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
              <text class="section-title">收货点列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !siteRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无收货点</text>
        <text class="empty-desc">请调整筛选条件或新增收货点</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="site-list">
        <view v-for="(item, index) in siteRows" :key="rowKey(item, index)" class="site-card" @click="openDetail(item)">
          <view class="site-head">
            <view class="site-main">
              <text class="site-title">{{ displayText(item.siteName) }}</text>
              <text class="site-subtitle">{{ displayText(item.siteCode, '未设置编码') }} · {{ siteTypeText(item.siteType) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">联系人</text>
              <text class="info-value">{{ displayText(item.contactName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">联系电话</text>
              <text class="info-value">{{ displayText(item.contactPhone) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">地址</text>
              <text class="info-value">{{ displayText(item.address) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ item.status === 'active' ? '拆单和采购决策可选' : '已停用，不建议继续选择' }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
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
            <text class="popup-title">筛选收货点</text>
            <text class="popup-subtitle">按类型和状态筛选收货点</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">编码</text>
          <uni-easyinput
            v-model="queryForm.siteCode"
            placeholder="输入收货点编码"
            :input-border="false"
            :styles="inputStyles"
          />
        </view>

        <view class="field-block">
          <text class="label">类型</text>
          <uni-data-checkbox v-model="queryForm.siteType" mode="button" :localdata="siteTypeOptions" selected-color="#2f7df6" />
        </view>

        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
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
          <view class="popup-title-wrap">
            <text class="popup-title">{{ displayText(detail.siteName, '收货点详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.siteCode, '编码') }} · {{ siteTypeText(detail.siteType) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.status)">
            <view class="overview-icon">
              <uni-icons :type="detail.status === 'active' ? 'checkmarkempty' : 'closeempty'" size="20" :color="detail.status === 'active' ? '#16a34a' : '#64748b'" />
            </view>
            <view class="overview-main">
              <text class="overview-title">{{ statusText(detail.status) }}</text>
              <text class="overview-desc">{{ detail.status === 'active' ? '该收货点已启用，可参与拆单和采购决策' : '该收货点已停用' }}</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-grid">
              <view class="detail-item">
                <text>编码</text>
                <text>{{ displayText(detail.siteCode) }}</text>
              </view>
              <view class="detail-item">
                <text>名称</text>
                <text>{{ displayText(detail.siteName) }}</text>
              </view>
              <view class="detail-item">
                <text>类型</text>
                <text>{{ siteTypeText(detail.siteType) }}</text>
              </view>
              <view class="detail-item">
                <text>状态</text>
                <text>{{ statusText(detail.status) }}</text>
              </view>
              <view class="detail-item">
                <text>联系人</text>
                <text>{{ displayText(detail.contactName) }}</text>
              </view>
              <view class="detail-item">
                <text>联系电话</text>
                <text>{{ displayText(detail.contactPhone) }}</text>
              </view>
            </view>
            <view class="address-box">
              <text>地址</text>
              <text>{{ displayText(detail.address, '未设置详细地址') }}</text>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">编码、名称、类型和状态为必填项</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label required">编码</text>
            <uni-easyinput v-model="form.siteCode" placeholder="请输入编码" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label required">名称</text>
            <uni-easyinput v-model="form.siteName" placeholder="请输入收货点名称" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label required">类型</text>
            <uni-data-checkbox v-model="form.siteType" mode="button" :localdata="siteTypeFormOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block">
            <text class="label required">状态</text>
            <uni-data-checkbox v-model="form.status" mode="button" :localdata="statusFormOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block">
            <text class="label">地址</text>
            <uni-easyinput v-model="form.address" type="textarea" placeholder="请输入详细地址" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label">联系人</text>
            <uni-easyinput v-model="form.contactName" placeholder="请输入联系人" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label">联系电话</text>
            <uni-easyinput v-model="form.contactPhone" placeholder="请输入联系电话" :input-border="false" :styles="inputStyles" />
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitForm">
            {{ submitting ? '保存中...' : '保存' }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { purchaseReceiveSiteApi } from '../api/purchase/receiveSite'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['purchase:receiveSite:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const submitting = ref(false)
const siteRows = ref([])
const total = ref(0)
const detail = ref({})
const editingId = ref(null)

const queryForm = reactive({
  siteCode: '',
  siteName: '',
  siteType: '',
  status: '',
})

const form = reactive(createEmptyForm())

const siteTypeOptions = [
  { text: '全部', value: '' },
  { text: '本厂', value: 'factory' },
  { text: '委外点', value: 'outsource' },
]
const siteTypeFormOptions = siteTypeOptions.filter((item) => item.value)
const statusOptions = [
  { text: '全部', value: '' },
  { text: '启用', value: 'active' },
  { text: '停用', value: 'inactive' },
]
const statusFormOptions = statusOptions.filter((item) => item.value)
const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}

const canAdd = computed(() => hasAnyPermission(['purchase:receiveSite:add']))
const canEdit = computed(() => hasAnyPermission(['purchase:receiveSite:edit']))
const activeFilterCount = computed(() => {
  let count = 0
  if (hasText(queryForm.siteCode)) count += 1
  if (hasText(queryForm.siteName)) count += 1
  if (hasText(queryForm.siteType)) count += 1
  if (hasText(queryForm.status)) count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const activeStatusLabel = computed(() => statusOptions.find((item) => item.value === queryForm.status)?.text || '全部')
const listTipText = computed(() => `共 ${total.value || siteRows.value.length} 个，状态：${activeStatusLabel.value}`)
const formTitle = computed(() => editingId.value ? '编辑收货点' : '新增收货点')

function createEmptyForm() {
  return {
    id: undefined,
    siteCode: '',
    siteName: '',
    siteType: 'factory',
    status: 'active',
    address: '',
    contactName: '',
    contactPhone: '',
  }
}

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function hasText(value) {
  return trimText(value).length > 0
}

function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text || fallback
}

function normalizeSite(row = {}) {
  const siteType = row.siteType ?? row.site_type ?? ''
  const status = row.status ?? 'active'
  return {
    ...row,
    id: row.id,
    siteCode: row.siteCode ?? row.site_code ?? '',
    siteName: row.siteName ?? row.site_name ?? '',
    siteType,
    status,
    address: row.address ?? '',
    contactName: row.contactName ?? row.contact_name ?? '',
    contactPhone: row.contactPhone ?? row.contact_phone ?? '',
  }
}

function siteTypeText(value) {
  if (value === 'factory') return '本厂'
  if (value === 'outsource') return '委外点'
  return displayText(value)
}

function statusText(value) {
  if (value === 'inactive') return '停用'
  return '启用'
}

function statusClass(value) {
  if (value === 'inactive') return 'status-pill status-muted'
  return 'status-pill status-success'
}

function overviewClass(value) {
  if (value === 'inactive') return 'overview-card status-muted'
  return 'overview-card status-success'
}

function rowKey(item, index) {
  return item.id || item.siteCode || item.siteName || String(index)
}

function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  if (hasText(queryForm.siteCode)) query.siteCode = trimText(queryForm.siteCode)
  if (hasText(queryForm.siteName)) query.siteName = trimText(queryForm.siteName)
  if (hasText(queryForm.siteType)) query.siteType = queryForm.siteType
  if (hasText(queryForm.status)) query.status = queryForm.status
  return query
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await purchaseReceiveSiteApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载收货点失败')
      toast.showErrorToast(response.message || '加载收货点失败')
      return
    }
    const rows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeSite)
    total.value = Number(response.total ?? rows.length) || 0
    loaded.value = true
    completePaging(rows, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载收货点失败')
    toast.showErrorToast(error?.message || '加载收货点失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  siteRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  siteRows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryRows()
}

function handleSearch() {
  closeFilter()
  refreshList()
}

function openFilter() {
  filterVisible.value = true
  filterPopup.value?.open?.('bottom')
}

function closeFilter() {
  filterVisible.value = false
  filterPopup.value?.close?.()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event?.show)
}

function confirmFilter() {
  closeFilter()
  refreshList()
}

function resetFilter() {
  queryForm.siteCode = ''
  queryForm.siteName = ''
  queryForm.siteType = ''
  queryForm.status = ''
  closeFilter()
  refreshList()
}

function openDetail(row = {}) {
  detail.value = normalizeSite(row)
  detailPopup.value?.open?.('bottom')
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) detail.value = {}
}

function assignForm(row = {}) {
  const normalized = normalizeSite(row)
  Object.assign(form, {
    id: normalized.id,
    siteCode: normalized.siteCode,
    siteName: normalized.siteName,
    siteType: normalized.siteType || 'factory',
    status: normalized.status || 'active',
    address: normalized.address,
    contactName: normalized.contactName,
    contactPhone: normalized.contactPhone,
  })
}

function resetForm() {
  Object.assign(form, createEmptyForm())
}

function openForm(row) {
  if (row) {
    editingId.value = row.id
    assignForm(row)
  } else {
    editingId.value = null
    resetForm()
  }
  formPopup.value?.open?.('bottom')
}

function closeForm() {
  if (submitting.value) return
  formPopup.value?.close?.()
}

function editFromDetail() {
  const row = detail.value
  closeDetail()
  openForm(row)
}

async function submitForm() {
  if (!hasText(form.siteCode) || !hasText(form.siteName) || !hasText(form.siteType) || !hasText(form.status)) {
    toast.showToast('请先填写编码、名称、类型和状态')
    return
  }
  submitting.value = true
  try {
    const payload = { ...form }
    const response = editingId.value
      ? await purchaseReceiveSiteApi.update(payload)
      : await purchaseReceiveSiteApi.add(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '保存收货点失败')
      return
    }
    toast.showSuccessToast(editingId.value ? '收货点已修改' : '收货点已新增')
    formPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}

async function initPage() {
  const ok = await authGuard(ACCESS_PERMISSIONS)
  if (!ok) return
  initialized.value = true
  await nextTick()
  refreshList()
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && loaded.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.site-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.site-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.site-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.overview-card { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.add-fab { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.site-subtitle,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.site-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.site-card { padding:22rpx; }
.site-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.site-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-muted { background:#f1f5f9; border-color:#e2e8f0; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide { grid-column:1 / -1; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:10rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.add-fab { position:fixed; right:28rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; height:78rpx; min-width:160rpx; padding:0 26rpx; border-radius:999rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; box-shadow:0 12rpx 28rpx rgba(37,99,235,.3); font-size:25rpx; font-weight:900; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.detail-panel,.form-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-scroll { max-height:68vh; }
.form-scroll { max-height:64vh; }
.overview-card { align-items:center; gap:16rpx; margin-top:20rpx; padding:18rpx; border-radius:18rpx; border:2rpx solid transparent; }
.overview-icon { width:56rpx; height:56rpx; border-radius:50%; display:flex; align-items:center; justify-content:center; background:#fff; }
.overview-title { display:block; font-size:28rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.detail-section { margin-top:20rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #eef2f7; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.detail-item text:first-child,.address-box text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-item text:last-child,.address-box text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.address-box { margin-top:12rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.page-bottom-space { height:120rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.filter-actions,.form-actions,.card-actions,.overview-card { gap:0; }
.query-toolbar > * + *,.filter-actions > * + *,.form-actions > * + *,.card-actions > * + *,.overview-card > * + * { margin-left:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
