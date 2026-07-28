<template>
  <view class="adjustment-mask" @click.self="$emit('close')">
    <view class="adjustment-panel">
      <view class="adjustment-head">
        <view>
          <text class="adjustment-title">维护临时分组</text>
          <text class="adjustment-subtitle">{{ context.requestNo || `采购申请 ${requestId}` }}</text>
        </view>
        <button class="icon-btn" @click="$emit('close')">
          <uni-icons type="closeempty" size="23" color="#64748b" />
        </button>
      </view>

      <view v-if="loading" class="state-box">
        <uni-icons type="spinner-cycle" size="25" color="#0f766e" />
        <text>正在读取 ERP 当前分组…</text>
      </view>

      <scroll-view v-else scroll-y class="adjustment-scroll">
        <view v-if="error" class="error-box">{{ error }}</view>
        <view v-if="context.canAdjust === false" class="error-box">
          {{ context.cannotAdjustReason || '当前采购申请不能维护临时分组。' }}
        </view>

        <view class="notice-box">
          临时分组只对本次采购申请生效，不会修改系统长期拆单规则。
        </view>

        <view class="section-head">
          <text>本次临时分组</text>
          <button :disabled="busy || !detailOptions.length" @click="startNew">新增</button>
        </view>
        <scroll-view v-if="drafts.length" scroll-x class="draft-scroll">
          <view class="draft-row">
            <button
              v-for="draft in drafts"
              :key="draft.clientGroupKey"
              :class="['draft-chip', { active: form.clientGroupKey === draft.clientGroupKey }]"
              :disabled="busy"
              @click="editDraft(draft)"
            >
              <text>{{ draft.displayName }}</text>
              <text>{{ draft.supplierIds.length }} 家候选供应商</text>
            </button>
          </view>
        </scroll-view>
        <view v-else class="empty-drafts">暂无临时分组，请填写下面的信息新建。</view>

        <view class="form-card">
          <view class="field">
            <text class="field-label required">分组名称</text>
            <input v-model="form.displayName" maxlength="30" placeholder="例如：临时组01" />
          </view>

          <view class="field">
            <text class="field-label required">物料明细</text>
            <picker :range="detailOptions" range-key="label" :value="detailIndex" @change="changeDetail">
              <view class="picker-box">
                <text>{{ selectedDetailOption?.label || '请选择物料明细' }}</text>
                <uni-icons type="down" size="15" color="#64748b" />
              </view>
            </picker>
          </view>

          <view class="field-grid">
            <view class="field">
              <text class="field-label required">业务分类</text>
              <picker :range="categoryOptions" range-key="label" :value="categoryIndex" @change="changeCategory">
                <view class="picker-box">
                  <text>{{ selectedCategory?.label || '请选择分类' }}</text>
                  <uni-icons type="down" size="15" color="#64748b" />
                </view>
              </picker>
            </view>
            <view class="field">
              <text class="field-label required">收货点</text>
              <picker :range="siteOptions" range-key="label" :value="siteIndex" @change="changeSite">
                <view class="picker-box">
                  <text>{{ selectedSite?.label || '请选择收货点' }}</text>
                  <uni-icons type="down" size="15" color="#64748b" />
                </view>
              </picker>
            </view>
          </view>

          <view class="field">
            <text class="field-label required">候选供应商</text>
            <view v-if="supplierOptions.length" class="supplier-list">
              <button
                v-for="supplier in supplierOptions"
                :key="supplier.supplierId"
                :class="['supplier-option', { active: form.supplierIds.includes(supplier.supplierId) }]"
                :disabled="busy"
                @click="toggleSupplier(supplier.supplierId)"
              >
                <uni-icons
                  :type="form.supplierIds.includes(supplier.supplierId) ? 'checkbox-filled' : 'circle'"
                  size="16"
                  :color="form.supplierIds.includes(supplier.supplierId) ? '#0f766e' : '#94a3b8'"
                />
                <text>{{ supplier.supplierName || `供应商 ${supplier.supplierId}` }}</text>
              </button>
            </view>
            <view v-else class="empty-suppliers">当前物料与分类暂无可选供应商。</view>
          </view>

          <view class="field">
            <text class="field-label required">调整原因</text>
            <textarea v-model="form.remark" maxlength="500" placeholder="说明本次临时调组原因" />
          </view>
        </view>
        <view class="scroll-space" />
      </scroll-view>

      <view class="adjustment-actions">
        <button
          v-if="form.clientGroupKey"
          class="delete-btn"
          :disabled="busy"
          @click="removeDraft"
        >
          删除
        </button>
        <button class="cancel-btn" :disabled="busy" @click="$emit('close')">取消</button>
        <button class="save-btn" :disabled="busy || !canSave" @click="saveAdjustment">
          {{ saving ? '保存中…' : '保存拆单分组' }}
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { API_CODE_SUCCESS } from '../../constants/app'
import { purchaseAiWorkbenchApi } from '../../api/purchase/aiWorkbench'
import { useToast } from '../../hooks/useToast'

const props = defineProps({
  requestId: { type: [Number, String], required: true },
  taskId: { type: [Number, String], default: '' }
})
const emit = defineEmits(['close', 'saved'])
const toast = useToast()
const context = ref({})
const loading = ref(true)
const saving = ref(false)
const deleting = ref(false)
const error = ref('')
const form = reactive(defaultForm())
const busy = computed(() => loading.value || saving.value || deleting.value)
const drafts = computed(() => normalizeList(context.value.temporaryGroupDrafts || context.value.temporary_group_drafts).map(normalizeDraft))
const detailOptions = computed(() => normalizeList(context.value.groups).flatMap((group) => {
  const normalizedGroup = normalizeGroup(group)
  return normalizeList(group.details).map((detail) => {
    const normalizedDetail = normalizeDetail(detail)
    return {
      ...normalizedDetail,
      sourceGroup: normalizedGroup,
      label: [normalizedDetail.materialName || normalizedDetail.materialNo || `明细 ${normalizedDetail.requestDetailId}`, normalizedDetail.materialNo, normalizedDetail.specification].filter(Boolean).join(' · ')
    }
  })
}))
const categoryOptions = computed(() => normalizeList(context.value.categories).map(normalizeCategory).filter((item) => item.label))
const siteOptions = computed(() => normalizeList(context.value.receiveSites || context.value.receive_sites).map(normalizeSite).filter((item) => item.label))
const detailIndex = computed(() => Math.max(0, detailOptions.value.findIndex((item) => item.requestDetailId === form.requestDetailId)))
const categoryIndex = computed(() => Math.max(0, categoryOptions.value.findIndex((item) => item.key === form.categoryKey)))
const siteIndex = computed(() => Math.max(0, siteOptions.value.findIndex((item) => item.key === form.siteKey)))
const selectedDetailOption = computed(() => detailOptions.value[detailIndex.value])
const selectedCategory = computed(() => categoryOptions.value[categoryIndex.value])
const selectedSite = computed(() => siteOptions.value[siteIndex.value])
const supplierOptions = computed(() => {
  const detail = selectedDetailOption.value
  const category = selectedCategory.value
  const candidates = [
    ...normalizeList(detail?.supplierCandidates),
    ...normalizeList(category?.supplierCandidates)
  ].map(normalizeSupplier).filter((item) => item.supplierId)
  const unique = new Map()
  candidates.forEach((candidate) => {
    const covered = candidate.coversAllDetails || candidate.coversDetail ||
      candidate.requestDetailId === detail?.requestDetailId ||
      candidate.coveredDetailIds.includes(detail?.requestDetailId)
    if (!covered) return
    const current = unique.get(candidate.supplierId)
    unique.set(candidate.supplierId, current ? {
      ...current,
      supplierName: current.supplierName || candidate.supplierName,
      candidateSources: [...new Set([...current.candidateSources, ...candidate.candidateSources])]
    } : candidate)
  })
  return [...unique.values()]
})
const canSave = computed(() => Boolean(
  context.value.canAdjust !== false &&
  form.displayName.trim() &&
  selectedDetailOption.value &&
  selectedCategory.value?.bizType &&
  selectedSite.value &&
  form.supplierIds.length &&
  form.remark.trim()
))

function defaultForm() {
  return {
    clientGroupKey: '',
    displayName: '',
    requestDetailId: 0,
    categoryKey: '',
    siteKey: '',
    supplierIds: [],
    remark: ''
  }
}

function normalizeList(value) {
  return Array.isArray(value) ? value : []
}

function text(value) {
  return value == null ? '' : String(value).trim()
}

function number(value) {
  const result = Number(value)
  return Number.isFinite(result) ? result : null
}

function normalizeGroup(value = {}) {
  return {
    groupId: number(value.groupId ?? value.group_id),
    groupKey: text(value.groupKey ?? value.group_key),
    bizType: text(value.bizType ?? value.biz_type),
    categoryId: number(value.categoryId ?? value.category_id),
    categoryName: text(value.categoryName ?? value.category_name)
  }
}

function normalizeDetail(value = {}) {
  return {
    requestDetailId: number(value.requestDetailId ?? value.request_detail_id),
    materialNo: text(value.materialNo ?? value.material_no),
    materialName: text(value.materialName ?? value.material_name),
    specification: text(value.specification),
    availableQuantity: value.availableQuantity ?? value.available_quantity ?? 0,
    supplierCandidates: value.supplierCandidates ?? value.supplier_candidates ?? []
  }
}

function normalizeCategory(value = {}, index = 0) {
  const categoryId = number(value.categoryId ?? value.category_id ?? value.id)
  const bizType = text(value.bizType ?? value.biz_type ?? value.businessType)
  const label = text(value.categoryName ?? value.name ?? value.label)
  return {
    categoryId,
    bizType,
    label,
    key: text(value.categoryKey ?? value.category_key) || `${categoryId ?? index}:${bizType}:${label}`,
    supplierCandidates: value.supplierCandidates ?? value.supplier_candidates ?? []
  }
}

function normalizeSite(value = {}, index = 0) {
  const receiveSiteId = number(value.receiveSiteId ?? value.receive_site_id ?? value.siteId ?? value.id)
  const label = text(value.receiveSiteName ?? value.receive_site_name ?? value.siteName ?? value.name ?? value.label)
  return {
    receiveSiteId,
    label,
    key: `${receiveSiteId ?? index}:${label}`
  }
}

function normalizeSupplier(value = {}) {
  return {
    requestDetailId: number(value.requestDetailId ?? value.request_detail_id),
    supplierId: number(value.supplierId ?? value.supplier_id),
    supplierName: text(value.supplierName ?? value.supplier_name),
    coversDetail: value.coversDetail === true || value.covers_detail === true,
    coversAllDetails: value.coversAllDetails === true || value.covers_all_details === true,
    coveredDetailIds: normalizeList(value.coveredDetailIds ?? value.covered_detail_ids).map(number).filter(Boolean),
    candidateSources: normalizeList(value.candidateSources ?? value.candidate_sources).map(text).filter(Boolean)
  }
}

function normalizeDraft(value = {}) {
  return {
    ...value,
    clientGroupKey: text(value.clientGroupKey ?? value.client_group_key),
    displayName: text(value.displayName ?? value.display_name),
    bizType: text(value.bizType ?? value.biz_type),
    categoryId: number(value.categoryId ?? value.category_id),
    categoryName: text(value.categoryName ?? value.category_name),
    applicableDetailIds: normalizeList(value.applicableDetailIds ?? value.applicable_detail_ids).map(number).filter(Boolean),
    supplierIds: normalizeList(value.supplierIds ?? value.supplier_ids).map(number).filter(Boolean),
    receiveSiteId: number(value.receiveSiteId ?? value.receive_site_id),
    receiveMode: text(value.receiveMode ?? value.receive_mode) || 'company_warehouse',
    remark: text(value.remark)
  }
}

function recommendedCategory(detail = selectedDetailOption.value) {
  return categoryOptions.value.find((item) => (
    detail?.sourceGroup?.categoryId
      ? item.categoryId === detail.sourceGroup.categoryId
      : item.bizType === detail?.sourceGroup?.bizType
  )) || categoryOptions.value[0]
}

function resetSupplierSelection() {
  const defaults = supplierOptions.value.filter((item) => item.candidateSources.some((source) => ['category_config', 'supplier_master'].includes(source)))
  form.supplierIds = defaults.map((item) => item.supplierId)
}

function startNew() {
  Object.assign(form, defaultForm())
  const detail = detailOptions.value[0]
  const category = recommendedCategory(detail)
  form.requestDetailId = detail?.requestDetailId || 0
  form.categoryKey = category?.key || ''
  form.siteKey = siteOptions.value[0]?.key || ''
  resetSupplierSelection()
}

function editDraft(draft) {
  const detail = detailOptions.value.find((item) => draft.applicableDetailIds.includes(item.requestDetailId)) || detailOptions.value[0]
  const category = categoryOptions.value.find((item) => (
    draft.categoryId ? item.categoryId === draft.categoryId : item.bizType === draft.bizType && item.label === draft.categoryName
  )) || recommendedCategory(detail)
  const site = siteOptions.value.find((item) => item.receiveSiteId === draft.receiveSiteId) || siteOptions.value[0]
  Object.assign(form, {
    clientGroupKey: draft.clientGroupKey,
    displayName: draft.displayName,
    requestDetailId: detail?.requestDetailId || 0,
    categoryKey: category?.key || '',
    siteKey: site?.key || '',
    supplierIds: [...draft.supplierIds],
    remark: draft.remark
  })
}

function changeDetail(event) {
  const detail = detailOptions.value[Number(event.detail.value)]
  if (!detail) return
  form.requestDetailId = detail.requestDetailId
  form.categoryKey = recommendedCategory(detail)?.key || ''
  resetSupplierSelection()
}

function changeCategory(event) {
  form.categoryKey = categoryOptions.value[Number(event.detail.value)]?.key || ''
  resetSupplierSelection()
}

function changeSite(event) {
  form.siteKey = siteOptions.value[Number(event.detail.value)]?.key || ''
}

function toggleSupplier(supplierId) {
  form.supplierIds = form.supplierIds.includes(supplierId)
    ? form.supplierIds.filter((id) => id !== supplierId)
    : [...form.supplierIds, supplierId]
}

async function loadContext(reset = true) {
  loading.value = true
  error.value = ''
  try {
    const response = await purchaseAiWorkbenchApi.getSplitAdjustmentContext(props.requestId)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message)
    const data = response.data || {}
    context.value = {
      ...data,
      canAdjust: data.canAdjust ?? data.can_adjust,
      cannotAdjustReason: data.cannotAdjustReason ?? data.cannot_adjust_reason,
      requestNo: data.requestNo ?? data.request_no
    }
    if (reset) startNew()
  } catch (loadError) {
    error.value = loadError?.message || '读取临时分组失败'
  } finally {
    loading.value = false
  }
}

async function removeDraft() {
  if (!form.clientGroupKey || deleting.value) return
  deleting.value = true
  error.value = ''
  try {
    const response = await purchaseAiWorkbenchApi.deleteSplitTemporaryGroup(props.requestId, form.clientGroupKey)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message)
    await loadContext()
    toast.showSuccessToast('临时分组已删除')
  } catch (deleteError) {
    error.value = deleteError?.message || '删除临时分组失败'
  } finally {
    deleting.value = false
  }
}

async function saveAdjustment() {
  if (!canSave.value || saving.value) return
  const detail = selectedDetailOption.value
  const category = selectedCategory.value
  const site = selectedSite.value
  const clientGroupKey = form.clientGroupKey || `agent-temp-${Date.now()}-${Math.random().toString(16).slice(2)}`.slice(0, 100)
  const draft = {
    clientGroupKey,
    displayName: form.displayName.trim(),
    bizType: category.bizType || detail.sourceGroup.bizType,
    categoryId: category.categoryId,
    categoryName: category.label,
    applicableDetailIds: [detail.requestDetailId],
    supplierIds: [...form.supplierIds],
    receiveMode: 'company_warehouse',
    receiveSiteId: site.receiveSiteId,
    remark: form.remark.trim()
  }
  saving.value = true
  error.value = ''
  try {
    const savedResponse = await purchaseAiWorkbenchApi.saveSplitTemporaryGroup(props.requestId, draft)
    if (savedResponse.code !== API_CODE_SUCCESS) throw new Error(savedResponse.message)
    const savedDraft = normalizeDraft({ ...draft, ...(savedResponse.data || {}) })
    const temporaryGroup = {
      clientGroupKey: savedDraft.clientGroupKey,
      displayName: savedDraft.displayName,
      bizType: savedDraft.bizType,
      categoryId: savedDraft.categoryId,
      categoryName: savedDraft.categoryName,
      applicableDetailIds: [...savedDraft.applicableDetailIds],
      supplierIds: [...savedDraft.supplierIds],
      receiveMode: savedDraft.receiveMode,
      receiveSiteId: savedDraft.receiveSiteId,
      remark: savedDraft.remark || null
    }
    const previewResponse = await purchaseAiWorkbenchApi.previewSplitAdjustment({
      requestId: Number(context.value.requestId || props.requestId),
      sourceVersion: Number(context.value.sourceVersion ?? context.value.source_version),
      sourceSnapshotHash: text(context.value.sourceSnapshotHash ?? context.value.source_snapshot_hash),
      reasonType: 'other',
      reason: form.remark.trim(),
      temporaryGroups: [temporaryGroup],
      assignments: [{
        requestDetailId: detail.requestDetailId,
        sourceGroupId: detail.sourceGroup.groupId,
        sourceGroupKey: detail.sourceGroup.groupKey,
        targetType: 'temporary',
        targetGroupId: null,
        targetGroupKey: clientGroupKey,
        quantity: detail.availableQuantity,
        remark: form.remark.trim()
      }],
      sourceType: 'agent',
      taskId: text(props.taskId) || `erp:request:${props.requestId}`
    })
    if (previewResponse.code !== API_CODE_SUCCESS) throw new Error(previewResponse.message)
    toast.showSuccessToast('拆单分组方案已保存')
    emit('saved')
    emit('close')
  } catch (saveError) {
    error.value = saveError?.message || '保存拆单分组方案失败'
  } finally {
    saving.value = false
  }
}

onMounted(loadContext)
</script>

<style scoped>
.adjustment-mask { position:fixed; inset:0; z-index:10050; display:flex; align-items:flex-end; background:rgba(15,23,42,.48); }
.adjustment-panel { width:100%; height:88vh; overflow:hidden; border-radius:26rpx 26rpx 0 0; background:#f8fafc; display:flex; flex-direction:column; }
.adjustment-head { flex:none; padding:22rpx 24rpx 18rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; display:flex; align-items:center; justify-content:space-between; }
.adjustment-title,.adjustment-subtitle { display:block; }
.adjustment-title { color:#0f172a; font-size:30rpx; font-weight:900; }
.adjustment-subtitle { margin-top:4rpx; color:#64748b; font-size:21rpx; }
.icon-btn { width:58rpx; height:58rpx; margin:0; padding:0; border:0; background:#f8fafc; }
.adjustment-scroll { flex:1; min-height:0; padding:18rpx 20rpx 0; box-sizing:border-box; }
.state-box { flex:1; display:flex; align-items:center; justify-content:center; gap:10rpx; color:#475569; font-size:23rpx; }
.notice-box,.error-box,.empty-drafts,.empty-suppliers { padding:16rpx; border-radius:10rpx; font-size:21rpx; line-height:1.5; }
.notice-box { background:#ecfdf5; color:#166534; }
.error-box { margin-bottom:12rpx; background:#fff1f2; color:#be123c; }
.section-head { margin:18rpx 0 10rpx; display:flex; align-items:center; justify-content:space-between; }
.section-head > text { color:#0f172a; font-size:24rpx; font-weight:900; }
.section-head button { width:auto; min-height:48rpx; margin:0; padding:0 16rpx; border:1rpx solid #99d5bf; background:#ecfdf5; color:#0f766e; font-size:20rpx; }
.draft-scroll { width:100%; white-space:nowrap; }
.draft-row { display:flex; gap:10rpx; }
.draft-chip { flex:none; min-width:190rpx; margin:0; padding:12rpx 16rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; text-align:left; }
.draft-chip.active { border-color:#0f766e; background:#ecfdf5; }
.draft-chip text { display:block; color:#64748b; font-size:19rpx; }
.draft-chip text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.empty-drafts,.empty-suppliers { background:#f1f5f9; color:#64748b; }
.form-card { margin-top:14rpx; padding:18rpx; border:1rpx solid #dbe5f1; border-radius:14rpx; background:#fff; display:grid; gap:16rpx; }
.field-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.field { min-width:0; }
.field-label { display:block; margin-bottom:7rpx; color:#475569; font-size:20rpx; font-weight:800; }
.field-label.required::after { content:' *'; color:#dc2626; }
.field input,.field textarea,.picker-box { width:100%; border:1rpx solid #cbd5e1; border-radius:9rpx; background:#fff; box-sizing:border-box; color:#0f172a; font-size:22rpx; }
.field input { height:64rpx; padding:0 13rpx; }
.field textarea { height:112rpx; padding:12rpx 13rpx; }
.picker-box { height:64rpx; padding:0 12rpx; display:flex; align-items:center; justify-content:space-between; gap:8rpx; }
.picker-box text { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-list { display:flex; flex-wrap:wrap; gap:9rpx; }
.supplier-option { width:auto; min-height:52rpx; margin:0; padding:0 12rpx; border:1rpx solid #cbd5e1; border-radius:9rpx; background:#fff; color:#334155; display:flex; align-items:center; gap:6rpx; font-size:20rpx; }
.supplier-option.active { border-color:#86c9ae; background:#ecfdf5; color:#166534; }
.scroll-space { height:30rpx; }
.adjustment-actions { flex:none; padding:14rpx 20rpx calc(14rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; background:#fff; display:flex; justify-content:flex-end; gap:10rpx; }
.adjustment-actions button { width:auto; min-height:62rpx; margin:0; padding:0 20rpx; border-radius:9rpx; font-size:22rpx; font-weight:900; }
.delete-btn { margin-right:auto !important; border:1rpx solid #fecdd3; background:#fff1f2; color:#be123c; }
.cancel-btn { border:1rpx solid #cbd5e1; background:#fff; color:#475569; }
.save-btn { border:0; background:#0f594d; color:#fff; }
.adjustment-actions button[disabled] { opacity:.5; }
button::after { border:0; }
</style>
