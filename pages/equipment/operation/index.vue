<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="operationRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多工序了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">工序管理</text>
              <text class="page-subtitle">同步电脑端设备管理工序数据，维护工序、主资源、程序单和按面配置</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>道</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索工序编号/名称"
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
              <text class="section-title">工序列表</text>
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
        <uni-icons type="compose" size="32" color="#94a3b8" />
        <text class="empty-title">暂无工序</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="operation-list">
        <view v-for="(item, index) in operationRows" :key="rowKey(item, index)" class="operation-card" @click="openDetail(item)">
          <view class="operation-head">
            <view class="operation-badge">
              <text>艺</text>
            </view>
            <view class="operation-main">
              <text class="operation-title">{{ displayText(item.operationName || item.operationNo, '未命名工序') }}</text>
              <text class="operation-subtitle">{{ displayText(item.operationNo) }} · {{ displayText(item.workstation, '未维护工位') }}</text>
            </view>
            <view :class="item.isOutsourceable === 1 ? 'tag-pill tag-warning' : 'tag-pill tag-muted'">
              <text>{{ item.isOutsourceable === 1 ? '可外协' : '自制' }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ displayText(item.equipmentCode) }}</text>
              <text class="metric-label">主资源</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ programSheetText(item.requiresProgramSheet) }}</text>
              <text class="metric-label">程序单</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ faceModeText(item.faceDetailMode) }}</text>
              <text class="metric-label">按面模式</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">类型</text>
              <text class="info-value">{{ programSheetTypeText(item.programSheetType) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">校验</text>
              <text class="info-value">{{ programCheckModeText(item.programCheckMode) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">描述</text>
              <text class="info-value">{{ displayText(item.description || item.qualityStd, '未维护描述') }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ dateText(item.updatedAt || item.createdAt) }}</text>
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
            <text class="popup-title">筛选工序</text>
            <text class="popup-subtitle">按工序编号、名称和主资源编号筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">工序编号</text><uni-easyinput v-model="queryForm.operationNo" placeholder="请输入工序编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">工序名称</text><uni-easyinput v-model="queryForm.operationName" placeholder="请输入工序名称" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-block"><text class="label">主资源编号</text><uni-easyinput v-model="queryForm.equipmentCode" placeholder="请输入主资源编号" :input-border="false" :styles="inputStyles" /></view>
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
            <text class="popup-title">{{ displayText(detail.operationName, '工序详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.operationNo) }} · {{ displayText(detail.equipmentCode, '未绑定主资源') }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="detail-grid">
          <view class="detail-item"><text>工序编号</text><text>{{ displayText(detail.operationNo) }}</text></view>
          <view class="detail-item"><text>工序名称</text><text>{{ displayText(detail.operationName) }}</text></view>
          <view class="detail-item"><text>工位/工作站</text><text>{{ displayText(detail.workstation) }}</text></view>
          <view class="detail-item"><text>主资源编号</text><text>{{ displayText(detail.equipmentCode) }}</text></view>
          <view class="detail-item"><text>是否可外协</text><text>{{ detail.isOutsourceable === 1 ? '是' : '否' }}</text></view>
          <view class="detail-item"><text>要求程序单</text><text>{{ programSheetText(detail.requiresProgramSheet) }}</text></view>
          <view class="detail-item"><text>程序单类型</text><text>{{ programSheetTypeText(detail.programSheetType) }}</text></view>
          <view class="detail-item"><text>校验模式</text><text>{{ programCheckModeText(detail.programCheckMode) }}</text></view>
          <view class="detail-item"><text>按面模式</text><text>{{ faceModeText(detail.faceDetailMode) }}</text></view>
          <view class="detail-item"><text>更新时间</text><text>{{ dateText(detail.updatedAt || detail.createdAt) }}</text></view>
          <view class="detail-item wide"><text>质量标准</text><text>{{ displayText(detail.qualityStd) }}</text></view>
          <view class="detail-item wide"><text>工序描述</text><text>{{ displayText(detail.description) }}</text></view>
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
            <text class="popup-title">{{ form.id ? '编辑工序' : '新增工序' }}</text>
            <text class="popup-subtitle">工序编号和工序名称为必填项</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-grid">
            <view class="field-block"><text class="label required">工序编号</text><uni-easyinput v-model="form.operationNo" placeholder="请输入工序编号" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label required">工序名称</text><uni-easyinput v-model="form.operationName" placeholder="请输入工序名称" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">工位/工作站</text><uni-easyinput v-model="form.workstation" placeholder="请输入工位或工作站" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">主资源编号</text><uni-easyinput v-model="form.equipmentCode" placeholder="请输入主资源编号" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">是否可外协</text><uni-data-checkbox v-model="form.isOutsourceable" mode="button" :localdata="yesNoOptions" selected-color="#2f7df6" /></view>
            <view class="field-block"><text class="label">要求程序单</text><uni-data-checkbox v-model="form.requiresProgramSheet" mode="button" :localdata="programSheetOptions" selected-color="#2f7df6" @change="handleProgramSheetChange" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">程序单类型</text><uni-data-checkbox v-model="form.programSheetType" mode="button" :localdata="programSheetTypeOptions" selected-color="#2f7df6" /></view>
            <view class="field-block"><text class="label">校验模式</text><uni-data-checkbox v-model="form.programCheckMode" mode="button" :localdata="programCheckModeOptions" selected-color="#2f7df6" /></view>
          </view>
          <view class="field-block"><text class="label">按面模式</text><uni-data-checkbox v-model="form.faceDetailMode" mode="button" :localdata="faceModeOptions" selected-color="#2f7df6" @change="handleFaceModeChange" /></view>
          <view class="field-block"><text class="label">质量标准</text><uni-easyinput v-model="form.qualityStd" type="textarea" placeholder="请输入质量标准" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">工序描述</text><uni-easyinput v-model="form.description" type="textarea" placeholder="请输入工序描述" :input-border="false" :styles="inputStyles" /></view>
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
import { operationApi } from '../api/system/operation'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const PAGE_SIZE = 20
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const operationRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const saving = ref(false)
const detail = ref({})
const queryForm = reactive({ operationNo: '', operationName: '', equipmentCode: '' })
const form = reactive(createForm())
const toast = useToast()
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const yesNoOptions = [{ text: '否', value: 0 }, { text: '是', value: 1 }]
const programSheetOptions = [{ text: '不需要', value: 0 }, { text: '需要', value: 1 }]
const programSheetTypeOptions = [
  { text: 'NC', value: 'nc_program' },
  { text: '放电', value: 'edm_program' },
  { text: '线割', value: 'wire_program' },
  { text: '工序单', value: 'operation_sheet' },
]
const programCheckModeOptions = [{ text: '需求编码', value: 'by_requirement' }, { text: '工序类型', value: 'by_operation_type' }]
const faceModeOptions = [{ text: '不拆面', value: 'none' }, { text: '可拆面', value: 'optional' }, { text: '必须拆面', value: 'required' }]
const canAdd = computed(() => hasAnyPermission(['system:operation:add']))
const canEdit = computed(() => hasAnyPermission(['system:operation:edit']))
const canRemove = computed(() => hasAnyPermission(['system:operation:remove']))
const activeFilterCount = computed(() => (hasText(keyword.value) ? 1 : 0) + (hasText(queryForm.operationNo) ? 1 : 0) + (hasText(queryForm.operationName) ? 1 : 0) + (hasText(queryForm.equipmentCode) ? 1 : 0))
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 道工序`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)

function createForm() {
  return {
    id: '',
    operationNo: '',
    operationName: '',
    isOutsourceable: 0,
    workstation: '',
    equipmentCode: '',
    requiresProgramSheet: 0,
    programSheetType: '',
    programCheckMode: '',
    faceDetailMode: 'none',
    supportsFaceDetail: 0,
    requiresFaceDetail: 0,
    qualityStd: '',
    description: '',
  }
}
function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function toNumber(value, fallback = 0) {
  const next = Number(value)
  return Number.isFinite(next) ? next : fallback
}
function dateText(value) { if (!value) return '-'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function normalizeOperation(row = {}) {
  const supportsFaceDetail = toNumber(row.supportsFaceDetail ?? row.supports_face_detail, 0)
  const requiresFaceDetail = toNumber(row.requiresFaceDetail ?? row.requires_face_detail, 0)
  return {
    id: row.id ?? row.operationId ?? row.operation_id,
    operationNo: row.operationNo ?? row.operation_no ?? '',
    operationName: row.operationName ?? row.operation_name ?? '',
    processId: row.processId ?? row.process_id ?? '',
    hours: row.hours,
    pricePerHour: row.pricePerHour ?? row.price_per_hour,
    isOutsourceable: toNumber(row.isOutsourceable ?? row.is_outsourceable, 0),
    workstation: row.workstation || '',
    equipmentCode: row.equipmentCode ?? row.equipment_code ?? '',
    requiresProgramSheet: toNumber(row.requiresProgramSheet ?? row.requires_program_sheet, 0),
    supportsFaceDetail,
    requiresFaceDetail,
    faceDetailMode: row.faceDetailMode ?? row.face_detail_mode ?? (requiresFaceDetail ? 'required' : supportsFaceDetail ? 'optional' : 'none'),
    programSheetType: row.programSheetType ?? row.program_sheet_type ?? '',
    programCheckMode: row.programCheckMode ?? row.program_check_mode ?? '',
    qualityStd: row.qualityStd ?? row.quality_std ?? '',
    description: row.description || '',
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
  }
}
function applyFaceMode(payload) {
  const mode = payload.faceDetailMode || 'none'
  payload.supportsFaceDetail = mode === 'none' ? 0 : 1
  payload.requiresFaceDetail = mode === 'required' ? 1 : 0
}
function buildPayload() {
  const payload = {
    id: form.id || undefined,
    operationNo: trimText(form.operationNo) || undefined,
    operationName: trimText(form.operationName) || undefined,
    isOutsourceable: toNumber(form.isOutsourceable, 0),
    workstation: trimText(form.workstation) || undefined,
    equipmentCode: trimText(form.equipmentCode) || undefined,
    requiresProgramSheet: toNumber(form.requiresProgramSheet, 0),
    programSheetType: trimText(form.programSheetType) || undefined,
    programCheckMode: trimText(form.programCheckMode) || undefined,
    faceDetailMode: form.faceDetailMode || 'none',
    qualityStd: trimText(form.qualityStd) || undefined,
    description: trimText(form.description) || undefined,
  }
  if (payload.requiresProgramSheet !== 1) {
    payload.programSheetType = undefined
    payload.programCheckMode = undefined
  }
  applyFaceMode(payload)
  return payload
}
function rowKey(item, index) { return item.id || item.operationNo || String(index) }
function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    query.operationNo = text
    query.operationName = text
  }
  if (hasText(queryForm.operationNo)) query.operationNo = queryForm.operationNo
  if (hasText(queryForm.operationName)) query.operationName = queryForm.operationName
  if (hasText(queryForm.equipmentCode)) query.equipmentCode = queryForm.equipmentCode
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await operationApi.list(buildQuery(pageNo, pageSize))
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeOperation)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载工序失败')
    toast.showErrorToast(error?.message || '加载工序失败')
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
  operationRows.value = []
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
  Object.assign(queryForm, { operationNo: '', operationName: '', equipmentCode: '' })
  closeFilter()
  refreshList()
}
async function loadDetail(id) {
  const response = await operationApi.get(id)
  return normalizeOperation(response.data || response || {})
}
async function openDetail(row) {
  try {
    detail.value = await loadDetail(row.id)
    detailPopup.value?.open?.('bottom')
  } catch (error) {
    toast.showErrorToast(error?.message || '加载工序详情失败')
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
      Object.assign(form, normalizeOperation(row))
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
function handleProgramSheetChange() {
  if (toNumber(form.requiresProgramSheet, 0) !== 1) {
    form.programSheetType = ''
    form.programCheckMode = ''
  }
}
function handleFaceModeChange() {
  const payload = form
  applyFaceMode(payload)
}
function validateForm() {
  if (!hasText(form.operationNo)) { toast.showToast('请输入工序编号'); return false }
  if (!hasText(form.operationName)) { toast.showToast('请输入工序名称'); return false }
  if (toNumber(form.requiresProgramSheet, 0) === 1 && !hasText(form.programSheetType)) { toast.showToast('请选择程序单类型'); return false }
  if (toNumber(form.requiresProgramSheet, 0) === 1 && !hasText(form.programCheckMode)) { toast.showToast('请选择校验模式'); return false }
  return true
}
async function submitForm() {
  if (saving.value || !validateForm()) return
  saving.value = true
  try {
    const payload = buildPayload()
    if (payload.id) await operationApi.update(payload)
    else await operationApi.create(payload)
    toast.showSuccessToast(payload.id ? '工序修改成功' : '工序新增成功')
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
    title: '删除工序',
    content: `确认删除 ${displayText(item.operationName || item.operationNo, '该工序')}？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await operationApi.delete(item.id)
        toast.showSuccessToast('删除成功')
        refreshList()
      } catch (error) {
        toast.showErrorToast(error?.message || '删除失败')
      }
    },
  })
}
function programSheetText(value) { return toNumber(value, 0) === 1 ? '需要' : '不需要' }
function faceModeText(value) { return { none: '不拆面', optional: '可拆面', required: '必须拆面' }[value] || '-' }
function programSheetTypeText(value) { return { nc_program: 'NC 程序单', edm_program: '放电程序单', wire_program: '线割程序单', operation_sheet: '工序单' }[value] || '-' }
function programCheckModeText(value) { return { by_requirement: '按需求编码', by_operation_type: '按工序类型' }[value] || '-' }

onLoad(async () => {
  initialized.value = await authGuard(['system:operation:list'])
  if (initialized.value) refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.operation-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.operation-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.operation-head,.metric-grid,.info-grid,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head { display:flex; }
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
.add-btn { width:128rpx; height:64rpx; border-radius:16rpx; background:#2563eb; display:flex; align-items:center; justify-content:center; gap:8rpx; color:#fff; font-size:24rpx; font-weight:900; }
.operation-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.operation-card { padding:22rpx; }
.operation-head { align-items:center; gap:12rpx; }
.operation-badge { flex-shrink:0; width:58rpx; height:58rpx; border-radius:18rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.operation-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.operation-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tag-pill { flex-shrink:0; max-width:132rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.tag-pill text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tag-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.tag-muted { background:#f8fafc; border-color:#e2e8f0; color:#64748b; }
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
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel,.form-panel { min-height:72vh; }
.form-scroll { max-height:60vh; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
