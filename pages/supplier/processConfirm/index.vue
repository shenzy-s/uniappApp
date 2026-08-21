<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多确认单了"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.sourceNo"
              class="search-bar"
              radius="18"
              placeholder="搜索来源单号"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="refreshFirstPage"
              @clear="refreshFirstPage"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2563eb' : '#64748b'" />
              <text>{{ activeFilterCount ? `筛选(${activeFilterCount})` : '筛选' }}</text>
            </button>
          </view>
          <view class="status-tabs">
            <button
              v-for="option in confirmStatusOptions"
              :key="option.value"
              :class="queryForm.confirmStatus === option.value ? 'status-tab active' : 'status-tab'"
              @click="selectConfirmStatus(option.value)"
            >
              {{ option.text }}
            </button>
          </view>
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="state-card">
        <uni-icons type="checkbox" size="32" color="#94a3b8" />
        <text class="state-title">暂无加工状态确认</text>
        <text class="state-desc">请调整来源单号或筛选条件后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshFirstPage">重新加载</button>
      </view>

      <view v-else class="confirm-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="confirm-card" @click="openDetail(item)">
          <view class="card-head">
            <view class="title-wrap">
              <text class="card-title">{{ displayText(item.confirmNo) }}</text>
              <text class="card-subtitle">来源 {{ displayText(item.sourceNo) }}</text>
            </view>
            <text :class="item.confirmStatus === 'confirmed' ? 'status-tag success' : 'status-tag warning'">
              {{ confirmStatusText(item.confirmStatus) }}
            </text>
          </view>

          <view class="tag-row">
            <text class="soft-tag">{{ sourceTypeText(item.sourceType) }}</text>
            <text class="soft-tag operation">{{ operationTypeText(item.operationType) }}</text>
            <text v-if="item.processedResult" :class="item.processedResult === 'processed' ? 'soft-tag danger' : 'soft-tag success'">
              {{ processedResultText(item.processedResult) }}
            </text>
          </view>

          <view class="reason-box">
            <text class="field-label">发起原因</text>
            <text class="reason-text">{{ displayText(item.requestReason, '未填写') }}</text>
          </view>

          <view class="meta-row">
            <view>
              <text class="field-label">发起时间</text>
              <text class="meta-value">{{ dateTimeText(item.requestTime) }}</text>
            </view>
            <button
              v-if="canConfirm(item)"
              class="primary-btn mini-btn"
              @click.stop="openConfirm(item)"
            >
              确认
            </button>
            <button v-else class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
          </view>
        </view>
      </view>
      <view class="page-bottom-space" />
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选确认单</text>
            <text class="popup-subtitle">筛选操作类型和确认状态</text>
          </view>
          <button class="icon-btn" @click="closeFilter"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="field-block">
          <text class="label">操作类型</text>
          <uni-data-checkbox v-model="queryForm.operationType" mode="button" :localdata="operationOptions" selected-color="#2563eb" />
        </view>
        <view class="field-block">
          <text class="label">确认状态</text>
          <uni-data-checkbox v-model="queryForm.confirmStatus" mode="button" :localdata="confirmStatusOptions" selected-color="#2563eb" />
        </view>
        <view class="action-row">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="applyFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="confirmPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel confirm-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ activeRow.confirmStatus === 'confirmed' ? '确认详情' : '加工状态确认' }}</text>
            <text class="popup-subtitle">{{ displayText(activeRow.confirmNo) }}</text>
          </view>
          <button class="icon-btn" @click="closeConfirm"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>来源单号</text><text>{{ displayText(activeRow.sourceNo) }}</text></view>
            <view class="detail-item"><text>来源类型</text><text>{{ sourceTypeText(activeRow.sourceType) }}</text></view>
            <view class="detail-item"><text>操作类型</text><text>{{ operationTypeText(activeRow.operationType) }}</text></view>
            <view class="detail-item full"><text>发起原因</text><text>{{ displayText(activeRow.requestReason) }}</text></view>
          </view>

          <view class="field-block">
            <text class="label">加工结果 <text v-if="activeRow.confirmStatus !== 'confirmed'" class="required">*</text></text>
            <uni-data-checkbox
              v-model="form.processedResult"
              mode="button"
              :disabled="activeRow.confirmStatus === 'confirmed'"
              :localdata="processedResultOptions"
              selected-color="#2563eb"
            />
          </view>
          <view class="field-block">
            <view class="label-row"><text class="label">供应商备注</text><text>{{ form.supplierRemark.length }}/500</text></view>
            <textarea
              v-model="form.supplierRemark"
              class="remark-input"
              :disabled="activeRow.confirmStatus === 'confirmed'"
              maxlength="500"
              placeholder="可填写加工情况说明"
            />
          </view>
        </scroll-view>
        <view class="action-row">
          <button class="ghost-btn action-btn" @click="closeConfirm">关闭</button>
          <button
            v-if="activeRow.confirmStatus !== 'confirmed'"
            class="primary-btn action-btn"
            :disabled="submitting"
            :loading="submitting"
            @click="submitConfirm"
          >
            提交确认
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { supplierApi } from '../api/supplier/supplier'
import { authGuard, hasAnyPermission } from '../router/guard'
import { displayText, formatDateText, trimText } from '../shared'

const PAGE_SIZE = 20
const paging = ref(null)
const filterPopup = ref(null)
const confirmPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const submitting = ref(false)
const rows = ref([])
const activeRow = ref({})
const queryForm = reactive({ sourceNo: '', operationType: '', confirmStatus: 'pending' })
const form = reactive({ processedResult: '', supplierRemark: '' })

const operationOptions = [
  { text: '全部', value: '' },
  { text: '撤单', value: 'cancel' },
  { text: '退单', value: 'return' },
  { text: '换供应商', value: 'change_supplier' },
]
const confirmStatusOptions = [
  { text: '待确认', value: 'pending' },
  { text: '已确认', value: 'confirmed' },
]
const processedResultOptions = [
  { text: '未加工', value: 'not_processed' },
  { text: '已加工', value: 'processed' },
]
const activeFilterCount = computed(() => Number(Boolean(queryForm.operationType)))

function rowKey(item, index) { return item.id || item.confirmId || `${item.confirmNo || 'confirm'}-${index}` }
function sourceTypeText(value) { return ({ purchase_order: '采购单', outsourcing_order: '委外单' })[value] || displayText(value) }
function operationTypeText(value) { return ({ cancel: '撤单', return: '退单', change_supplier: '换供应商' })[value] || displayText(value) }
function confirmStatusText(value) { return value === 'confirmed' ? '已确认' : '待确认' }
function processedResultText(value) { return value === 'processed' ? '已加工' : value === 'not_processed' ? '未加工' : '-' }
function dateTimeText(value) { return formatDateText(value, true) }
function canConfirm(item) {
  return item.confirmStatus === 'pending' && hasAnyPermission(['supplier:processConfirm:confirm'])
}

async function queryRows(pageNum, pageSize) {
  if (!initialized.value) return paging.value?.complete(false)
  const response = await supplierApi.listProcessConfirms({
    pageNum,
    pageSize: pageSize || PAGE_SIZE,
    sourceNo: trimText(queryForm.sourceNo) || undefined,
    operationType: queryForm.operationType || undefined,
    confirmStatus: queryForm.confirmStatus || undefined,
  })
  loaded.value = true
  if (response.code !== API_CODE_SUCCESS) {
    uni.showToast({ title: response.message || '加载失败', icon: 'none' })
    paging.value?.complete(false)
    return
  }
  paging.value?.complete(response.rows || [])
}

function refreshFirstPage() { paging.value?.reload() }
function selectConfirmStatus(value) { queryForm.confirmStatus = value; refreshFirstPage() }
function openFilter() { filterPopup.value?.open(); filterVisible.value = true }
function closeFilter() { filterPopup.value?.close() }
function onFilterChange(event) { filterVisible.value = Boolean(event.show) }
function resetFilter() { queryForm.operationType = ''; queryForm.confirmStatus = 'pending' }
function applyFilter() { closeFilter(); refreshFirstPage() }

function setActiveRow(item) {
  activeRow.value = { ...item }
  form.processedResult = item.confirmStatus === 'confirmed' ? (item.processedResult || '') : ''
  form.supplierRemark = item.supplierRemark || ''
}
function openConfirm(item) { if (!canConfirm(item)) return; setActiveRow(item); confirmPopup.value?.open() }
function openDetail(item) { setActiveRow(item); confirmPopup.value?.open() }
function closeConfirm() { if (!submitting.value) confirmPopup.value?.close() }

async function submitConfirm() {
  if (submitting.value) return
  if (!form.processedResult) {
    uni.showToast({ title: '请选择加工结果', icon: 'none' })
    return
  }
  const label = processedResultText(form.processedResult)
  const accepted = await new Promise((resolve) => {
    uni.showModal({
      title: '确认提交',
      content: `确认提交“${label}”？提交后不能自行修改。`,
      confirmText: '确认提交',
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false),
    })
  })
  if (!accepted) return
  submitting.value = true
  try {
    const remark = trimText(form.supplierRemark)
    const response = await supplierApi.confirmProcess({
      confirmId: activeRow.value.id,
      processedResult: form.processedResult,
      supplierRemark: remark || undefined,
    })
    if (response.code !== API_CODE_SUCCESS) {
      uni.showToast({ title: response.message || '提交失败', icon: 'none' })
      return
    }
    uni.showToast({ title: '确认成功', icon: 'success' })
    confirmPopup.value?.close()
    refreshFirstPage()
  } finally {
    submitting.value = false
  }
}

async function initialize() {
  if (initialized.value) return
  initialized.value = await authGuard(['supplier:processConfirm:list'], ['supplier'])
  if (initialized.value) refreshFirstPage()
}

onLoad(initialize)
onShow(() => { if (!initialized.value) initialize() })
</script>

<style lang="scss" scoped>
.page { min-height: 100vh; background: #f4f7fb; color: #172033; }
.page-paging { height: 100vh; }
button { margin: 0; padding: 0; line-height: 1; background: transparent; border: 0; }
button::after { border: 0; }
.top-panel { padding: 18rpx 24rpx 12rpx; background: #f4f7fb; }
.query-toolbar { display: flex; gap: 14rpx; align-items: center; }
.search-bar { flex: 1; min-width: 0; padding: 0; }
.filter-btn { width: 146rpx; height: 72rpx; display: flex; gap: 8rpx; align-items: center; justify-content: center; border: 1rpx solid #dbe3ef; border-radius: 8rpx; background: #fff; color: #475569; font-size: 25rpx; }
.filter-btn.active { border-color: #93b7fb; color: #2563eb; background: #eff6ff; }
.status-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 12rpx; margin-top: 14rpx; }
.status-tab { height: 64rpx; border-radius: 8rpx; background: #e8eef6; color: #64748b; font-size: 26rpx; }
.status-tab.active { color: #fff; background: #2563eb; }
.confirm-list { padding: 8rpx 24rpx 0; display: flex; flex-direction: column; gap: 18rpx; }
.confirm-card { padding: 24rpx; border: 1rpx solid #e4eaf2; border-radius: 8rpx; background: #fff; box-shadow: 0 8rpx 24rpx rgba(25, 44, 78, .06); }
.card-head, .meta-row, .popup-head, .label-row, .action-row { display: flex; align-items: center; justify-content: space-between; gap: 18rpx; }
.title-wrap { min-width: 0; display: flex; flex: 1; flex-direction: column; gap: 8rpx; }
.card-title { color: #172033; font-size: 31rpx; font-weight: 700; }
.card-subtitle, .popup-subtitle { color: #64748b; font-size: 24rpx; }
.status-tag, .soft-tag { padding: 9rpx 16rpx; border-radius: 6rpx; font-size: 23rpx; white-space: nowrap; }
.status-tag.warning { color: #a16207; background: #fef3c7; }
.status-tag.success, .soft-tag.success { color: #047857; background: #d1fae5; }
.tag-row { display: flex; flex-wrap: wrap; gap: 10rpx; margin-top: 20rpx; }
.soft-tag { color: #1d4ed8; background: #dbeafe; }
.soft-tag.operation { color: #6d28d9; background: #ede9fe; }
.soft-tag.danger { color: #b91c1c; background: #fee2e2; }
.reason-box { display: flex; flex-direction: column; gap: 8rpx; margin: 20rpx 0; padding: 18rpx; border-radius: 6rpx; background: #f8fafc; }
.field-label, .label-row > text:last-child { color: #94a3b8; font-size: 23rpx; }
.reason-text, .meta-value { color: #334155; font-size: 26rpx; line-height: 1.55; }
.meta-row > view { display: flex; flex-direction: column; gap: 6rpx; }
.primary-btn, .ghost-btn { height: 72rpx; display: flex; align-items: center; justify-content: center; border-radius: 8rpx; font-size: 27rpx; }
.primary-btn { color: #fff; background: #2563eb; }
.primary-btn[disabled] { opacity: .55; }
.ghost-btn { color: #334155; border: 1rpx solid #cbd5e1; background: #fff; }
.mini-btn { width: 132rpx; height: 60rpx; font-size: 25rpx; }
.state-card { margin: 70rpx 24rpx; padding: 72rpx 30rpx; display: flex; flex-direction: column; align-items: center; gap: 14rpx; border-radius: 8rpx; background: #fff; }
.state-title { font-size: 30rpx; font-weight: 700; }
.state-desc { color: #64748b; font-size: 25rpx; }
.reload-btn { width: 190rpx; margin-top: 12rpx; }
.popup-panel { padding: 28rpx 28rpx calc(28rpx + env(safe-area-inset-bottom)); border-radius: 8rpx 8rpx 0 0; }
.confirm-panel { max-height: 86vh; }
.popup-head { padding-bottom: 24rpx; border-bottom: 1rpx solid #e5eaf1; }
.popup-head > view:first-child { min-width: 0; display: flex; flex-direction: column; gap: 7rpx; }
.popup-title { font-size: 32rpx; font-weight: 700; }
.icon-btn { width: 64rpx; height: 64rpx; display: flex; align-items: center; justify-content: center; }
.field-block { margin-top: 28rpx; }
.label, .label-row .label { display: block; margin-bottom: 14rpx; color: #334155; font-size: 26rpx; font-weight: 600; }
.required { color: #dc2626; }
.action-row { margin-top: 28rpx; }
.action-btn { flex: 1; }
.detail-scroll { max-height: 58vh; }
.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14rpx; margin-top: 26rpx; }
.detail-item { min-width: 0; padding: 18rpx; border-radius: 6rpx; background: #f8fafc; display: flex; flex-direction: column; gap: 8rpx; }
.detail-item.full { grid-column: 1 / -1; }
.detail-item text:first-child { color: #94a3b8; font-size: 22rpx; }
.detail-item text:last-child { color: #334155; font-size: 25rpx; line-height: 1.5; overflow-wrap: anywhere; }
.remark-input { box-sizing: border-box; width: 100%; height: 180rpx; padding: 18rpx; border: 1rpx solid #dbe3ef; border-radius: 8rpx; background: #f8fafc; font-size: 26rpx; line-height: 1.5; }
.page-bottom-space { height: calc(36rpx + env(safe-area-inset-bottom)); }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
