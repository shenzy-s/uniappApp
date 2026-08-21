<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="densityRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryDensities"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">材质密度</text>
              <text class="page-subtitle">同步电脑端设计管理，维护钢料重量计算使用的材质密度</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || densityRows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.materialMark"
              class="search-bar"
              radius="18"
              placeholder="搜索材质"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button class="add-btn" :disabled="!canAdd" @click="openAddForm">
              <uni-icons type="plusempty" size="18" color="#ffffff" />
              <text>新增</text>
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">密度明细</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !densityRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无材质密度</text>
        <text class="empty-desc">请调整材质关键字后重试，或新增一条密度记录</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="density-list">
        <view v-for="(item, index) in densityRows" :key="densityKey(item, index)" class="density-card">
          <view class="density-head">
            <view class="density-main">
              <text class="density-title">{{ displayText(item.materialMark || item.material_mark) }}</text>
              <text class="density-subtitle">用于钢料体积重量换算</text>
            </view>
            <view class="density-pill">
              <text>{{ densityText(item.density) }}</text>
            </view>
          </view>

          <view class="meta-grid">
            <view class="meta-item">
              <text>创建时间</text>
              <text>{{ dateText(item.createdAt || item.created_at) }}</text>
            </view>
            <view class="meta-item">
              <text>更新时间</text>
              <text>{{ dateText(item.updatedAt || item.updated_at) }}</text>
            </view>
          </view>

          <view v-if="canEdit || canRemove" class="card-actions">
            <button v-if="canEdit" class="ghost-btn action-btn" @click="openEditForm(item)">编辑</button>
            <button v-if="canRemove" class="danger-btn action-btn" @click="confirmRemove(item)">删除</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" @change="onFormPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">字段与电脑端设计管理材质密度保持一致</text>
          </view>
          <button class="popup-close" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label required">材质</text>
          <input v-model="form.materialMark" class="input" placeholder="请输入材质，如 CR12MOV" placeholder-class="placeholder" />
        </view>

        <view class="field-block">
          <text class="label required">密度</text>
          <input v-model="form.densityText" class="input" type="digit" placeholder="0.0001" placeholder-class="placeholder" />
          <text class="field-tip">保留 4 位小数，必须大于 0</text>
        </view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitForm">
            {{ saving ? '保存中...' : '保存' }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref, nextTick } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { designDensityApi } from '../api/design/density'

const ACCESS_PERMISSIONS = [
  'design:density:list',
  'design:density:add',
  'design:density:edit',
  'design:density:remove',
  'ai:procurementConversation:designUser',
  'ai:procurementConversation:designManager',
]

const toast = useToast()
const paging = ref(null)
const formPopup = ref(null)
const densityRows = ref([])
const total = ref(0)
const loaded = ref(false)
const initialized = ref(false)
const saving = ref(false)
const formOpen = ref(false)

const queryForm = reactive({
  materialMark: '',
})

const form = reactive({
  id: '',
  materialMark: '',
  densityText: '',
})

const canAdd = computed(() => hasAnyPermission(['design:density:add']))
const canEdit = computed(() => hasAnyPermission(['design:density:edit']))
const canRemove = computed(() => hasAnyPermission(['design:density:remove']))
const formTitle = computed(() => form.id ? '编辑材质密度' : '新增材质密度')
const listTipText = computed(() => {
  if (!loaded.value) return '下拉刷新并同步电脑端数据'
  if (queryForm.materialMark) return `筛选“${queryForm.materialMark}”，共 ${total.value || densityRows.value.length} 条`
  return `共 ${total.value || densityRows.value.length} 条，支持新增、编辑和删除`
})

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

function densityText(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '-'
  return number.toFixed(4)
}

function dateText(value) {
  const text = trimText(value)
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 19)
}

function densityKey(item = {}, index = 0) {
  return item.id || item.materialMark || item.material_mark || index
}

async function queryDensities(pageNum, pageSize) {
  const response = await designDensityApi.list({
    pageNum,
    pageSize,
    materialMark: trimText(queryForm.materialMark),
  })
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载材质密度失败')
    paging.value?.complete(false)
    loaded.value = true
    return
  }
  const rows = response.rows || response.data?.rows || []
  total.value = Number(response.total ?? response.data?.total ?? rows.length)
  loaded.value = true
  paging.value?.complete(rows)
}

function refreshList() {
  paging.value?.reload()
}

function handleSearch() {
  refreshList()
}

function resetForm() {
  form.id = ''
  form.materialMark = ''
  form.densityText = ''
}

function openAddForm() {
  if (!canAdd.value) {
    toast.showToast('无新增权限')
    return
  }
  resetForm()
  formPopup.value?.open?.('bottom')
}

async function openEditForm(item = {}) {
  if (!canEdit.value || !item.id) return
  const response = await designDensityApi.detail(item.id)
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载材质密度详情失败')
    return
  }
  const data = response.data || response || {}
  form.id = data.id || item.id
  form.materialMark = data.materialMark || data.material_mark || ''
  form.densityText = densityText(data.density)
  formPopup.value?.open?.('bottom')
}

function closeForm() {
  formPopup.value?.close?.()
}

function onFormPopupChange(event = {}) {
  formOpen.value = Boolean(event.show)
}

function validateForm() {
  if (!hasText(form.materialMark)) {
    toast.showToast('请输入材质')
    return false
  }
  const density = Number(form.densityText)
  if (!Number.isFinite(density) || density <= 0) {
    toast.showToast('请输入大于 0 的密度')
    return false
  }
  return true
}

function buildPayload() {
  return {
    materialMark: trimText(form.materialMark),
    density: Number(Number(form.densityText).toFixed(4)),
  }
}

async function submitForm() {
  if (saving.value || !validateForm()) return
  saving.value = true
  try {
    const payload = buildPayload()
    const response = form.id
      ? await designDensityApi.update(form.id, payload)
      : await designDensityApi.add(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '保存材质密度失败')
      return
    }
    toast.showSuccessToast(form.id ? '修改成功' : '新增成功')
    closeForm()
    refreshList()
  } finally {
    saving.value = false
  }
}

function confirmRemove(item = {}) {
  if (!item.id) return
  uni.showModal({
    title: '删除材质密度',
    content: `确认删除材质 ${displayText(item.materialMark || item.material_mark)} 吗？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      const response = await designDensityApi.remove(item.id)
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '删除材质密度失败')
        return
      }
      toast.showSuccessToast('删除成功')
      refreshList()
    },
  })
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
  if (initialized.value && loaded.value && !formOpen.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.density-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.density-head,.card-actions,.popup-head,.form-actions { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.add-btn,.popup-close,.ghost-btn,.primary-btn,.danger-btn { margin:0; padding:0; border:0; }
.add-btn { flex:0 0 auto; height:76rpx; padding:0 20rpx; border-radius:18rpx; background:#2563eb; display:flex; align-items:center; justify-content:center; gap:8rpx; color:#fff; font-size:25rpx; font-weight:900; }
.add-btn[disabled] { opacity:.45; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:18rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.density-subtitle,.empty-desc,.popup-subtitle,.field-tip { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.density-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.density-card { padding:22rpx; }
.density-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.density-main { flex:1; min-width:0; }
.density-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.density-pill { flex-shrink:0; min-width:112rpx; min-height:56rpx; padding:0 16rpx; border-radius:18rpx; background:#eff6ff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.density-pill text { font-size:26rpx; font-weight:900; }
.meta-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; }
.meta-item { min-width:0; padding:14rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.meta-item text:first-child { display:block; font-size:21rpx; color:#64748b; }
.meta-item text:last-child { display:block; margin-top:7rpx; font-size:22rpx; font-weight:800; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { justify-content:flex-end; gap:12rpx; margin-top:18rpx; }
.ghost-btn,.primary-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-btn[disabled] { opacity:.55; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.action-btn { flex:1; }
.card-actions .action-btn { flex:0 0 150rpx; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.input { width:100%; height:76rpx; padding:0 20rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; box-sizing:border-box; color:#0f172a; font-size:25rpx; }
.placeholder { color:#94a3b8; }
.form-actions { gap:14rpx; margin-top:28rpx; }
.page-bottom-space { height:34rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.card-actions,.form-actions { gap:0; }
.query-toolbar > * + *,.card-actions > * + *,.form-actions > * + * { margin-left:14rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
