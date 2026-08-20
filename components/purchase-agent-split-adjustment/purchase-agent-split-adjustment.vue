<template>
  <view class="adjustment-mask" @tap.self="$emit('close')">
    <view class="adjustment-panel">
      <view class="adjustment-head">
        <view class="adjustment-heading">
          <text class="adjustment-eyebrow">采购管理 · 分组调整</text>
          <text class="adjustment-title">临时拆单分组维护</text>
        </view>
        <view class="adjustment-close" role="button" aria-label="关闭临时拆单分组维护" @tap.stop="$emit('close')">
          <uni-icons type="closeempty" size="22" color="#45645d" />
        </view>
      </view>

      <view v-if="loading" class="state-box">
        <uni-icons type="spinner-cycle" size="25" color="#0f766e" />
        <text>正在读取 ERP 当前分组...</text>
      </view>

      <scroll-view v-else scroll-y class="adjustment-scroll">
        <view v-if="error" class="error-box">{{ error }}</view>
        <view v-if="context.canAdjust === false" class="error-box">
          {{ context.cannotAdjustReason || '当前采购申请不能维护临时拆单分组。' }}
        </view>

        <view class="context-ribbon">
          <view>
            <text>采购申请</text>
            <strong>{{ context.requestNo || `#${context.requestId || requestId}` }}</strong>
          </view>
          <view>
            <text>采购阶段</text>
            <strong>{{ sourceStageLabel }}</strong>
          </view>
          <view>
            <text>当前分组</text>
            <strong>{{ groups.length }} 组</strong>
          </view>
          <view :class="context.canAdjust === false ? 'danger' : 'success'">
            <text>调整资格</text>
            <strong>{{ context.canAdjust === false ? '已阻止' : '可调整' }}</strong>
          </view>
        </view>

        <view class="section-card">
          <view class="section-heading">
            <view>
              <text class="section-index">01 / 临时分组维护</text>
              <text class="section-title">维护本次采购申请的临时分组</text>
              <text class="section-helper">需要新的供应商组合或独立收货点时，可新增本次采购专用的临时分组。</text>
            </view>
            <view :class="['outline-btn', { disabled: busy || !detailRows.length }]" role="button" @tap.stop="toggleTemporaryEditor">
              <uni-icons :type="temporaryEditorOpen ? 'closeempty' : 'plusempty'" size="15" color="#155e52" />
              <text>{{ temporaryEditorOpen ? '收起' : '新建临时组' }}</text>
            </view>
          </view>

          <scroll-view v-if="drafts.length && !temporaryEditorOpen" scroll-x class="draft-scroll">
            <view class="draft-row">
              <view
                v-for="draft in drafts"
                :key="draft.clientGroupKey"
                class="draft-chip"
                role="button"
                @tap.stop="editDraft(draft)"
              >
                <text>{{ draft.displayName }}</text>
                <text>物料 {{ draft.applicableDetailIds.length }} 项 · 候选 {{ draft.supplierIds.length }} 家</text>
              </view>
            </view>
          </scroll-view>

          <view v-if="temporaryEditorOpen" class="temporary-editor">
            <view class="notice-box">临时分组只对本次采购申请生效，不会修改系统长期拆单规则。</view>

            <view class="section-subhead">
              <text>本次临时分组</text>
              <view :class="['small-action', { disabled: busy || !detailRows.length }]" role="button" @tap.stop="startNew">新增</view>
            </view>
            <scroll-view v-if="drafts.length" scroll-x class="draft-scroll">
              <view class="draft-row">
                <view
                  v-for="draft in drafts"
                  :key="draft.clientGroupKey"
                  :class="['draft-chip', { active: form.clientGroupKey === draft.clientGroupKey }]"
                  role="button"
                  @tap.stop="editDraft(draft)"
                >
                  <text>{{ draft.displayName }}</text>
                  <text>物料 {{ draft.applicableDetailIds.length }} 项 · 候选 {{ draft.supplierIds.length }} 家 · {{ receiveSiteLabelById(draft.receiveSiteId) }}</text>
                </view>
              </view>
            </scroll-view>
            <view v-else class="empty-box">暂无临时分组，请填写下面的信息新建。</view>

            <view class="form-card">
              <view class="field">
                <text class="field-label required">分组名称</text>
                <input v-model="form.displayName" maxlength="30" placeholder="例如：临时组01" />
              </view>

              <view class="field">
                <text class="field-label required">物料明细</text>
                <view class="mobile-select">
                  <view class="picker-box" role="button" @tap.stop="toggleSelector('detail')">
                    <text>{{ selectedTemporarySummary }}</text>
                    <uni-icons :type="selectorOpen('detail') ? 'up' : 'down'" size="15" color="#64748b" />
                  </view>
                  <view v-if="selectorOpen('detail')" class="mobile-option-list">
                    <view class="multi-select-actions">
                      <view :class="['mini-action', { disabled: !detailOptions.length }]" role="button" @tap.stop="selectAllCompatibleDetails">全选同类可调整物料</view>
                      <view :class="['mini-action', { disabled: !selectedDetailIds.length }]" role="button" @tap.stop="clearSelectedDetails">清空</view>
                    </view>
                    <view
                      v-for="option in detailOptions"
                      :key="option.requestDetailId"
                      :class="['mobile-option', 'multi-option', { active: detailSelected(option.requestDetailId), disabled: temporaryMaterialDisabled(option) }]"
                      @tap.stop="toggleDetail(option)"
                    >
                      <uni-icons
                        :type="detailSelected(option.requestDetailId) ? 'checkbox-filled' : 'circle'"
                        size="16"
                        :color="detailSelected(option.requestDetailId) ? '#0f766e' : '#94a3b8'"
                      />
                      <view class="multi-option-main">
                        <text>{{ option.label }}</text>
                        <text class="multi-option-hint">{{ temporaryMaterialHint(option) }}</text>
                      </view>
                    </view>
                  </view>
                </view>
              </view>

              <view class="field-grid">
                <view class="field">
                  <text class="field-label required">业务分类</text>
                  <view class="mobile-select">
                    <view class="picker-box" role="button" @tap.stop="toggleSelector('category')">
                      <text>{{ selectedCategory?.label || (selectedDetailIds.length ? '请选择分类' : '请先选择物料明细') }}</text>
                      <uni-icons :type="selectorOpen('category') ? 'up' : 'down'" size="15" color="#64748b" />
                    </view>
                    <view v-if="selectorOpen('category')" class="mobile-option-list">
                      <view v-for="(option, index) in compatibleCategoryOptions" :key="option.key" :class="['mobile-option', { active: index === categoryIndex }]" @tap.stop="selectCategory(index)">{{ option.label }}</view>
                    </view>
                  </view>
                </view>
                <view v-if="!isHardwareBizType(form.bizType)" class="field">
                  <text class="field-label required">收货点</text>
                  <view class="mobile-select">
                    <view class="picker-box" role="button" @tap.stop="toggleSelector('draft-site')">
                      <text>{{ selectedSite?.label || '请选择收货点' }}</text>
                      <uni-icons :type="selectorOpen('draft-site') ? 'up' : 'down'" size="15" color="#64748b" />
                    </view>
                    <view v-if="selectorOpen('draft-site')" class="mobile-option-list">
                      <view v-for="(option, index) in siteOptions" :key="option.key" :class="['mobile-option', { active: index === siteIndex }]" @tap.stop="selectDraftSite(index)">{{ option.label }}</view>
                    </view>
                  </view>
                </view>
              </view>

              <view class="field">
                <text class="field-label required">候选供应商</text>
                <view v-if="supplierOptions.length" class="supplier-list">
                  <view
                    v-for="supplier in supplierOptions"
                    :key="supplier.supplierId"
                    :class="['supplier-option', { active: form.supplierIds.includes(supplier.supplierId) }]"
                    role="button"
                    @tap.stop="toggleSupplier(supplier.supplierId)"
                  >
                    <uni-icons
                      :type="form.supplierIds.includes(supplier.supplierId) ? 'checkbox-filled' : 'circle'"
                      size="16"
                      :color="form.supplierIds.includes(supplier.supplierId) ? '#0f766e' : '#94a3b8'"
                    />
                    <text>{{ supplier.supplierName || `供应商 ${supplier.supplierId}` }}</text>
                  </view>
                </view>
                <view v-else class="empty-box">{{ selectedDetailIds.length ? '当前所选物料与分类暂无共同的候选供应商。' : '请先选择物料明细。' }}</view>
              </view>

              <view class="field">
                <text class="field-label">备注</text>
                <textarea v-model="form.remark" maxlength="500" placeholder="填写该临时分组的用途或供应商调整说明" />
              </view>
            </view>

            <view class="temporary-actions">
              <button v-if="form.clientGroupKey" class="delete-btn" :disabled="busy" @click="removeDraft">删除本组</button>
              <button class="cancel-btn" :disabled="busy" @click="temporaryEditorOpen = false">关闭</button>
              <button class="save-draft-btn" :disabled="busy || !canSaveDraft" @click="saveTemporaryDraft">
                {{ savingDraft ? '正在保存...' : '保存临时分组' }}
              </button>
            </view>
          </view>
        </view>

        <view v-if="context.sourceStage === 'pre_confirm'" class="section-card">
          <view class="section-heading compact">
            <view>
              <text class="section-index">02 / 分组收货点</text>
              <text class="section-title">为调整后仍存在的系统分组选择 ERP 收货点</text>
            </view>
            <text class="section-count">{{ requiredGroups.length }} 组</text>
          </view>
          <view v-if="!siteOptions.length" class="error-box">ERP 未返回可用收货点，请先维护 ERP 收货点主数据后刷新。</view>
          <view v-else class="receive-site-list">
            <view v-for="group in requiredGroups" :key="group.groupKey" class="receive-site-field">
              <text>{{ groupLabel(group) }}</text>
              <view class="mobile-select">
                <view class="picker-box" role="button" @tap.stop="toggleSelector('group-site', group.groupKey)">
                  <text>{{ receiveSiteLabel(group.groupKey) || '请选择收货点' }}</text>
                  <uni-icons :type="selectorOpen('group-site', group.groupKey) ? 'up' : 'down'" size="15" color="#64748b" />
                </view>
                <view v-if="selectorOpen('group-site', group.groupKey)" class="mobile-option-list">
                  <view v-for="option in groupSiteOptions" :key="option.key" :class="['mobile-option', { active: option.receiveSiteId === receiveSiteByGroup[group.groupKey] }]" @tap.stop="selectGroupSite(group.groupKey, option)">{{ option.label }}</view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view class="section-card">
          <view class="section-heading compact">
            <view>
              <text class="section-index">03 / 明细调整</text>
              <text class="section-title">填写调整数量、目标组和原因</text>
            </view>
            <text class="section-count">{{ assignments.length }} 条调整</text>
          </view>

          <view class="detail-list">
            <view v-for="row in detailRows" :key="row.detail.requestDetailId" :class="['detail-card', { selected: assignmentFor(row.detail.requestDetailId) }]">
              <view class="material-head">
                <view>
                  <text class="material-no">{{ row.detail.materialNo || `#${row.detail.requestDetailId}` }}</text>
                  <text class="material-name">{{ row.detail.materialName || '未命名物料' }}</text>
                  <text class="material-spec">{{ row.detail.specification || '未维护规格' }}</text>
                </view>
                <view class="available-quantity">
                  <text>可调整</text>
                  <strong>{{ formatQuantity(row.detail.availableQuantity) }}</strong>
                </view>
              </view>
              <view class="source-label">来源组：{{ groupLabel(row.sourceGroup) }}</view>

              <view class="field">
                <text class="field-label">目标组</text>
                <view class="mobile-select">
                  <view class="picker-box" role="button" @tap.stop="toggleSelector('target', row.detail.requestDetailId)">
                    <text>{{ currentTargetLabel(row) }}</text>
                    <uni-icons :type="selectorOpen('target', row.detail.requestDetailId) ? 'up' : 'down'" size="15" color="#64748b" />
                  </view>
                  <view v-if="selectorOpen('target', row.detail.requestDetailId)" class="mobile-option-list">
                    <view v-for="option in targetOptions(row)" :key="`${option.type}:${option.key}`" :class="['mobile-option', { active: currentTargetValue(row) === `${option.type}:${option.key}` }]" @tap.stop="selectTarget(row, option)">{{ option.label }}</view>
                  </view>
                </view>
              </view>

              <view v-if="assignmentFor(row.detail.requestDetailId)" class="assignment-fields">
                <view class="field">
                  <text class="field-label required">调整数量</text>
                  <input
                    type="digit"
                    :value="assignmentFor(row.detail.requestDetailId).quantity"
                    :placeholder="formatQuantity(row.detail.availableQuantity)"
                    @input="updateAssignment(row, { quantity: $event.detail.value })"
                  />
                </view>
                <view class="field">
                  <text class="field-label required">调整原因</text>
                  <view class="mobile-select">
                    <view class="picker-box" role="button" @tap.stop="toggleSelector('assignment-reason', row.detail.requestDetailId)">
                      <text>{{ assignmentFor(row.detail.requestDetailId).remark || '选择原因或直接输入' }}</text>
                      <uni-icons :type="selectorOpen('assignment-reason', row.detail.requestDetailId) ? 'up' : 'down'" size="15" color="#64748b" />
                    </view>
                    <view v-if="selectorOpen('assignment-reason', row.detail.requestDetailId)" class="mobile-option-list">
                      <view
                        v-for="option in adjustmentReasonOptions"
                        :key="option.value"
                        :class="['mobile-option', { active: reasonOptionActive(row, option) }]"
                        @tap.stop="selectAssignmentReason(row, option)"
                      >
                        {{ option.label }}
                      </view>
                    </view>
                  </view>
                  <input
                    :value="assignmentFor(row.detail.requestDetailId).remark || ''"
                    maxlength="500"
                    placeholder="也可直接输入原因"
                    @tap.stop="closeSelector"
                    @input="updateAssignment(row, { remark: $event.detail.value, reasonType: reasonTypeFromRemark($event.detail.value) })"
                  />
                </view>
              </view>
            </view>
          </view>
        </view>
        <view class="scroll-space" />
      </scroll-view>

      <view class="adjustment-actions">
        <view class="action-summary">
          <strong>保存后确认执行分组</strong>
          <text>先生成 ERP 预览，确认后进入后续询价或采购决策流程。</text>
        </view>
        <button class="cancel-btn" :disabled="busy" @click="$emit('close')">取消</button>
        <button class="save-plan-btn" :disabled="busy || context.canAdjust === false" @click="saveAdjustmentPlan">
          {{ savingPlan ? '处理中...' : '保存并确认' }}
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
  taskId: { type: [Number, String], default: '' },
  splitMode: { type: String, default: '' },
  expectedSplitModeVersion: { type: [Number, String], default: null }
})
const emit = defineEmits(['close', 'saved'])
const toast = useToast()
const context = ref({})
const loading = ref(true)
const savingDraft = ref(false)
const deleting = ref(false)
const savingPlan = ref(false)
const temporaryEditorOpen = ref(false)
const error = ref('')
const assignments = ref([])
const receiveSiteByGroup = reactive({})
const form = reactive(defaultForm())
const openSelectorKey = ref('')
const adjustmentReasonOptions = Object.freeze([
  { value: 'recognition_error', label: '上传识别或分类不准确' },
  { value: 'supplier_unavailable', label: '原供应商本次无法生产' },
  { value: 'quantity_adjust', label: '采购数量需要重新分配' },
  { value: 'other', label: '其他业务原因' }
])
const busy = computed(() => loading.value || savingDraft.value || deleting.value || savingPlan.value)
const groups = computed(() => normalizeList(context.value.groups).map(normalizeGroup))
const drafts = computed(() => normalizeList(context.value.temporaryGroupDrafts || context.value.temporary_group_drafts).map(normalizeDraft))
const detailRows = computed(() => groups.value.flatMap((sourceGroup) => sourceGroup.details.map((detail) => ({ detail, sourceGroup }))))
const detailOptions = computed(() => detailRows.value.map((row) => ({
  ...row.detail,
  sourceGroup: row.sourceGroup,
  bizType: row.detail.bizType || row.sourceGroup.bizType,
  categoryId: row.detail.categoryId ?? row.sourceGroup.categoryId,
  categoryName: row.detail.categoryName || row.sourceGroup.categoryName,
  label: [row.detail.materialName || row.detail.materialNo || `明细 ${row.detail.requestDetailId}`, row.detail.materialNo, row.detail.specification].filter(Boolean).join(' · ')
})))
const categoryOptions = computed(() => normalizeList(context.value.categories).map(normalizeCategory).filter((item) => item.label))
const selectedDetailIds = computed(() => uniqueIds(form.applicableDetailIds))
const selectedTemporaryDetails = computed(() => {
  const ids = new Set(selectedDetailIds.value)
  return detailOptions.value.filter((item) => ids.has(item.requestDetailId))
})
const selectedBizType = computed(() => {
  const types = [...new Set(selectedTemporaryDetails.value.map((item) => normalizeBizType(item.bizType)).filter(Boolean))]
  return types.length === 1 ? types[0] : ''
})
const compatibleCategoryOptions = computed(() => {
  if (!selectedTemporaryDetails.value.length) return categoryOptions.value
  return categoryOptions.value.filter((category) => selectedTemporaryDetails.value.every((detail) => categoryMatchesDetail(category, detail)))
})
const siteOptions = computed(() => normalizeList(context.value.receiveSites || context.value.receive_sites).map(normalizeSite).filter((item) => item.label && item.receiveSiteId))
const groupSiteOptions = computed(() => [{ receiveSiteId: null, label: '请选择收货点', key: 'empty' }, ...siteOptions.value])
const categoryIndex = computed(() => Math.max(0, compatibleCategoryOptions.value.findIndex((item) => item.key === form.categoryKey)))
const siteIndex = computed(() => Math.max(0, siteOptions.value.findIndex((item) => item.key === form.siteKey)))
const selectedCategory = computed(() => compatibleCategoryOptions.value[categoryIndex.value])
const selectedSite = computed(() => siteOptions.value[siteIndex.value])
const selectedTemporarySummary = computed(() => {
  const selected = selectedTemporaryDetails.value
  if (!selected.length) return '请选择物料明细，可多选'
  const names = selected.slice(0, 2).map((item) => item.materialName || item.materialNo || `明细 ${item.requestDetailId}`).filter(Boolean)
  return `已选 ${selected.length} 项：${names.join('、')}${selected.length > 2 ? '等' : ''}`
})
const sourceStageLabel = computed(() => context.value.sourceStage === 'pre_confirm' ? '首次拆单确认前' : '已保存未下单')
const requiredGroups = computed(() => groups.value.filter((group) => {
  const sourceQuantity = group.details.reduce((sum, detail) => sum + quantity(detail.availableQuantity), 0)
  const movedOut = assignments.value.filter((item) => sourceMatchesGroup(item, group)).reduce((sum, item) => sum + quantity(item.quantity), 0)
  const movedIn = assignments.value.filter((item) => item.targetType === 'existing' && (item.targetGroupKey === group.groupKey || (item.targetGroupId && item.targetGroupId === group.groupId))).reduce((sum, item) => sum + quantity(item.quantity), 0)
  return sourceQuantity - movedOut + movedIn > 0.000001
}))
const supplierOptions = computed(() => {
  const details = selectedTemporaryDetails.value
  const category = selectedCategory.value
  if (!details.length || !category) return []
  const candidates = [
    ...details.flatMap((detail) => normalizeList(detail.supplierCandidates)),
    ...normalizeList(category.supplierCandidates),
    ...normalizeList(context.value.supplierCandidates || context.value.supplier_candidates),
  ].map(normalizeSupplier).filter((item) => item.supplierId)
  const unique = new Map()
  candidates.forEach((candidate) => {
    const covered = supplierCoversDetails(candidate, details)
    if (!covered) return
    const current = unique.get(candidate.supplierId)
    unique.set(candidate.supplierId, current ? { ...current, supplierName: current.supplierName || candidate.supplierName, candidateSources: [...new Set([...current.candidateSources, ...candidate.candidateSources])] } : candidate)
  })
  return [...unique.values()]
})
const canSaveDraft = computed(() => Boolean(
  context.value.canAdjust !== false &&
  form.displayName.trim() &&
  selectedDetailIds.value.length &&
  selectedTemporaryDetails.value.length === selectedDetailIds.value.length &&
  selectedBizType.value &&
  selectedCategory.value?.bizType &&
  (isHardwareBizType(form.bizType) || selectedSite.value?.receiveSiteId) &&
  form.supplierIds.length
))

function defaultForm() {
  return { clientGroupKey: '', displayName: '', bizType: '', applicableDetailIds: [], categoryKey: '', categoryId: null, categoryName: '', siteKey: '', supplierIds: [], remark: '' }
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

function uniqueIds(values = []) {
  return [...new Set(normalizeList(values).map(number).filter(Boolean))]
}

function quantity(value) {
  const result = Number(value)
  return Number.isFinite(result) ? result : 0
}

function formatQuantity(value) {
  const result = quantity(value)
  return result.toFixed(3).replace(/\.?0+$/, '') || '0'
}

function normalizeGroup(value = {}) {
  return {
    ...value,
    groupId: number(value.groupId ?? value.group_id),
    groupKey: text(value.groupKey ?? value.group_key),
    groupNo: text(value.groupNo ?? value.group_no),
    groupName: text(value.groupName ?? value.group_name),
    originType: text(value.originType ?? value.origin_type),
    bizType: text(value.bizType ?? value.biz_type),
    categoryId: number(value.categoryId ?? value.category_id),
    categoryName: text(value.categoryName ?? value.category_name),
    priceStatus: text(value.priceStatus ?? value.price_status),
    receiveSiteId: number(value.receiveSiteId ?? value.receive_site_id),
    details: normalizeList(value.details).map(normalizeDetail)
  }
}

function normalizeDetail(value = {}) {
  return {
    ...value,
    requestDetailId: number(value.requestDetailId ?? value.request_detail_id),
    materialNo: text(value.materialNo ?? value.material_no),
    materialName: text(value.materialName ?? value.material_name),
    specification: text(value.specification),
    bizType: text(value.bizType ?? value.biz_type),
    categoryId: number(value.categoryId ?? value.category_id),
    categoryName: text(value.categoryName ?? value.category_name),
    canAdjust: value.canAdjust ?? value.can_adjust,
    availableQuantity: value.availableQuantity ?? value.available_quantity ?? 0,
    supplierCandidates: value.supplierCandidates ?? value.supplier_candidates ?? []
  }
}

function normalizeCategory(value = {}, index = 0) {
  const categoryId = number(value.categoryId ?? value.category_id ?? value.id)
  const bizType = text(value.bizType ?? value.biz_type ?? value.businessType)
  const label = text(value.categoryName ?? value.name ?? value.label)
  return { categoryId, bizType, label, key: text(value.categoryKey ?? value.category_key) || `${categoryId ?? index}:${bizType}:${label}`, supplierCandidates: value.supplierCandidates ?? value.supplier_candidates ?? [] }
}

function normalizeSite(value = {}, index = 0) {
  const receiveSiteId = number(value.receiveSiteId ?? value.receive_site_id ?? value.siteId ?? value.id)
  const receiveSiteName = text(value.receiveSiteName ?? value.receive_site_name ?? value.siteName ?? value.name ?? value.label)
  const receiveSiteType = text(value.receiveSiteType ?? value.receive_site_type ?? value.siteType ?? value.type)
  return { receiveSiteId, receiveSiteName, receiveSiteType, label: [receiveSiteName, receiveSiteTypeLabel(receiveSiteType)].filter(Boolean).join(' · '), key: `${receiveSiteId ?? index}:${receiveSiteName}` }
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

function receiveSiteTypeLabel(value) {
  return { factory: '本公司工厂', warehouse: '本公司仓库', outsource: '委外加工点', supplier: '供应商地点' }[text(value).toLowerCase()] || ''
}

function categoryLabel(name, bizType) {
  const labels = { hardware_standard: '标准五金', hardware: '五金', steel_plate: '钢料', steel: '钢料', raw_material: '钢料' }
  const cleanName = text(name)
  return labels[cleanName.toLowerCase()] || cleanName || labels[text(bizType).toLowerCase()] || text(bizType) || '未分类'
}

function normalizeBizType(value) {
  const clean = text(value).toLowerCase()
  if (['hardware', 'hardware_standard', 'standard_hardware'].includes(clean)) return 'hardware_standard'
  if (['steel', 'steel_plate', 'raw_material'].includes(clean)) return 'steel_plate'
  return clean
}

function isHardwareBizType(value) {
  return normalizeBizType(value) === 'hardware_standard'
}

function sameBizType(left, right) {
  const a = normalizeBizType(left)
  const b = normalizeBizType(right)
  return Boolean(a && b && a === b)
}

function categoryMatchesDetail(category = {}, detail = {}) {
  if (!category || !detail) return false
  if (!sameBizType(category.bizType, detail.bizType)) return false
  if (category.categoryId && detail.categoryId) return Number(category.categoryId) === Number(detail.categoryId)
  if (category.label && detail.categoryName) return text(category.label) === text(detail.categoryName)
  return true
}

function priceStatusLabel(value) {
  const status = text(value).toLowerCase()
  if (['priced', 'matched', 'has_price', 'with_price'].includes(status)) return '已有价'
  if (['unpriced', 'inquiry_required', 'requires_quote'].includes(status)) return '未定价'
  return ''
}

function groupLabel(group) {
  const title = categoryLabel(group.groupName || group.categoryName, group.bizType) || group.groupNo || '未命名分组'
  const status = priceStatusLabel(group.priceStatus)
  return `${group.originType === 'manual_temporary' ? '临时分组' : '系统维护分组'}：${title}${status ? `（${status}）` : ''}`
}

function recommendedCategory(detail = detailOptions.value[0]) {
  if (!detail) return compatibleCategoryOptions.value[0] || categoryOptions.value[0]
  return categoryOptions.value.find((item) => item.categoryId && detail.categoryId ? Number(item.categoryId) === Number(detail.categoryId) : sameBizType(item.bizType, detail.bizType || detail.sourceGroup?.bizType))
    || compatibleCategoryOptions.value[0]
    || categoryOptions.value[0]
}

function recommendedTemporaryCategory(details = selectedTemporaryDetails.value) {
  return compatibleCategoryOptions.value.find((category) => details.every((detail) => categoryMatchesDetail(category, detail)))
    || compatibleCategoryOptions.value[0]
    || categoryOptions.value[0]
}

function receiveSiteLabelById(receiveSiteId) {
  return siteOptions.value.find((site) => Number(site.receiveSiteId) === Number(receiveSiteId))?.label || '未选收货点'
}

function supplierCoversDetails(candidate = {}, details = []) {
  const requiredIds = uniqueIds(details.map((detail) => detail.requestDetailId))
  if (!requiredIds.length) return true
  if (candidate.coversAllDetails) return true
  const coveredIds = new Set([
    ...normalizeList(candidate.coveredDetailIds),
    ...(candidate.requestDetailId == null ? [] : [candidate.requestDetailId]),
  ].map(number).filter(Boolean))
  if (!coveredIds.size && candidate.requestDetailId == null) return true
  return requiredIds.every((detailId) => coveredIds.has(detailId))
}

function resetSupplierSelection() {
  form.supplierIds = supplierOptions.value.filter((item) => item.candidateSources.some((source) => ['category_config', 'supplier_master'].includes(source))).map((item) => item.supplierId)
}

function pruneSupplierSelection() {
  const allowed = new Set(supplierOptions.value.map((item) => item.supplierId))
  form.supplierIds = form.supplierIds.filter((supplierId) => allowed.has(supplierId))
}

function selectorKey(type, id = '') {
  return `${type}:${id}`
}

function selectorOpen(type, id = '') {
  return openSelectorKey.value === selectorKey(type, id)
}

function toggleSelector(type, id = '') {
  if (busy.value) return
  const key = selectorKey(type, id)
  openSelectorKey.value = openSelectorKey.value === key ? '' : key
}

function closeSelector() {
  openSelectorKey.value = ''
}

function toggleTemporaryEditor() {
  if (busy.value) return
  closeSelector()
  temporaryEditorOpen.value = !temporaryEditorOpen.value
  if (temporaryEditorOpen.value && !selectedDetailIds.value.length) startNew()
}

function startNew() {
  if (busy.value) return
  closeSelector()
  Object.assign(form, defaultForm())
  const detail = detailOptions.value[0]
  const category = recommendedCategory(detail)
  form.applicableDetailIds = detail ? [detail.requestDetailId] : []
  form.bizType = detail?.bizType || detail?.sourceGroup?.bizType || ''
  form.categoryKey = category?.key || ''
  form.categoryId = category?.categoryId || null
  form.categoryName = category?.label || ''
  form.siteKey = isHardwareBizType(form.bizType) ? '' : siteOptions.value[0]?.key || ''
  resetSupplierSelection()
  temporaryEditorOpen.value = true
}

function editDraft(draft) {
  if (busy.value) return
  closeSelector()
  const selectedIds = uniqueIds(draft.applicableDetailIds)
  const matchedDetails = detailOptions.value.filter((item) => selectedIds.includes(item.requestDetailId))
  const detail = matchedDetails[0] || detailOptions.value[0]
  const category = categoryOptions.value.find((item) => draft.categoryKey ? item.key === draft.categoryKey : draft.categoryId ? item.categoryId === draft.categoryId : sameBizType(item.bizType, draft.bizType) && item.label === draft.categoryName) || recommendedCategory(detail)
  const site = siteOptions.value.find((item) => item.receiveSiteId === draft.receiveSiteId) || siteOptions.value[0]
  Object.assign(form, {
    clientGroupKey: draft.clientGroupKey,
    displayName: draft.displayName,
    bizType: draft.bizType || detail?.bizType || detail?.sourceGroup?.bizType || '',
    applicableDetailIds: selectedIds.length ? selectedIds : detail ? [detail.requestDetailId] : [],
    categoryKey: category?.key || '',
    siteKey: isHardwareBizType(draft.bizType || detail?.bizType || detail?.sourceGroup?.bizType) ? '' : site?.key || '',
    supplierIds: [...draft.supplierIds],
    remark: draft.remark
  })
  temporaryEditorOpen.value = true
}

function detailSelected(requestDetailId) {
  return selectedDetailIds.value.includes(Number(requestDetailId))
}

function temporaryMaterialDisabled(detail = {}) {
  const currentIds = new Set(selectedDetailIds.value)
  if (currentIds.has(Number(detail.requestDetailId))) return false
  if (detail.canAdjust === false) return true
  const first = selectedTemporaryDetails.value[0]
  return Boolean(first && !sameBizType(detail.bizType || detail.sourceGroup?.bizType, first.bizType || first.sourceGroup?.bizType))
}

function temporaryMaterialHint(detail = {}) {
  if (detailSelected(detail.requestDetailId)) return '已选'
  if (temporaryMaterialDisabled(detail)) return '业务类型不同'
  return detail.canAdjust === false ? '当前不可调整' : '点击加入'
}

function clearSelectedDetails() {
  if (busy.value) return
  form.applicableDetailIds = []
  form.bizType = ''
  form.categoryKey = ''
  form.categoryId = null
  form.categoryName = ''
  form.supplierIds = []
  form.siteKey = ''
  closeSelector()
}

function selectAllCompatibleDetails() {
  if (busy.value || !detailOptions.value.length) return
  const first = selectedTemporaryDetails.value[0] || detailOptions.value.find((item) => item.canAdjust !== false) || detailOptions.value[0]
  if (!first) return
  const selected = detailOptions.value.filter((item) => item.canAdjust !== false && sameBizType(item.bizType || item.sourceGroup?.bizType, first.bizType || first.sourceGroup?.bizType))
  form.applicableDetailIds = uniqueIds(selected.map((item) => item.requestDetailId))
  form.bizType = first.bizType || first.sourceGroup?.bizType || ''
  const recommended = recommendedTemporaryCategory(selected)
  form.categoryKey = recommended?.key || ''
  form.categoryId = recommended?.categoryId || null
  form.categoryName = recommended?.label || ''
  form.siteKey = isHardwareBizType(form.bizType) ? '' : siteOptions.value[0]?.key || ''
  resetSupplierSelection()
  closeSelector()
}

function toggleDetail(detail) {
  if (busy.value) return
  if (!detail?.requestDetailId) return
  if (temporaryMaterialDisabled(detail)) {
    toast.showToast('同一个临时分组只能选择相同业务类型的物料明细')
    return
  }
  const ids = new Set(selectedDetailIds.value)
  if (ids.has(Number(detail.requestDetailId))) ids.delete(Number(detail.requestDetailId))
  else ids.add(Number(detail.requestDetailId))
  const selected = detailOptions.value.filter((item) => ids.has(item.requestDetailId))
  form.applicableDetailIds = [...ids]
  if (!selected.length) {
    form.bizType = ''
    form.categoryKey = ''
    form.categoryId = null
    form.categoryName = ''
    form.siteKey = ''
    form.supplierIds = []
    closeSelector()
    return
  }
  const first = selected[0]
  const bizType = first.bizType || first.sourceGroup?.bizType || ''
  if (selected.some((item) => !sameBizType(item.bizType || item.sourceGroup?.bizType, bizType))) {
    toast.showToast('同一个临时分组只能选择相同业务类型的物料明细')
    return
  }
  form.bizType = bizType
  const recommended = recommendedTemporaryCategory(selected)
  form.categoryKey = recommended?.key || ''
  form.categoryId = recommended?.categoryId || null
  form.categoryName = recommended?.label || ''
  resetSupplierSelection()
}

function selectCategory(index) {
  if (busy.value) return
  form.categoryKey = compatibleCategoryOptions.value[Number(index)]?.key || ''
  const category = selectedCategory.value
  form.categoryId = category?.categoryId || null
  form.categoryName = category?.label || ''
  pruneSupplierSelection()
  if (!form.supplierIds.length) resetSupplierSelection()
  closeSelector()
}

function selectDraftSite(index) {
  if (busy.value) return
  form.siteKey = siteOptions.value[Number(index)]?.key || ''
  closeSelector()
}

function toggleSupplier(supplierId) {
  if (busy.value) return
  form.supplierIds = form.supplierIds.includes(supplierId) ? form.supplierIds.filter((id) => id !== supplierId) : [...form.supplierIds, supplierId]
}

function assignmentFor(requestDetailId) {
  return assignments.value.find((item) => item.requestDetailId === requestDetailId)
}

function targetOptions(row) {
  const source = { key: row.sourceGroup.groupKey, type: 'source', groupId: row.sourceGroup.groupId, label: groupLabel(row.sourceGroup) }
  const existing = groups.value.filter((group) => group.groupKey !== row.sourceGroup.groupKey).map((group) => ({ key: group.groupKey, type: 'existing', groupId: group.groupId, label: groupLabel(group) }))
  const temporary = drafts.value.filter((draft) => draft.applicableDetailIds.includes(row.detail.requestDetailId)).map((draft) => ({ key: draft.clientGroupKey, type: 'temporary', groupId: null, label: `临时分组：${draft.displayName}` }))
  return [source, ...existing, ...temporary]
}

function targetIndex(row) {
  const assignment = assignmentFor(row.detail.requestDetailId)
  if (!assignment) return 0
  return Math.max(0, targetOptions(row).findIndex((item) => item.type === assignment.targetType && item.key === assignment.targetGroupKey))
}

function currentTargetLabel(row) {
  return targetOptions(row)[targetIndex(row)]?.label || groupLabel(row.sourceGroup)
}

function currentTargetValue(row) {
  const target = targetOptions(row)[targetIndex(row)]
  return target ? `${target.type}:${target.key}` : `source:${row.sourceGroup.groupKey}`
}

function reasonTypeFromRemark(value) {
  const remark = text(value)
  return adjustmentReasonOptions.find((option) => option.label === remark)?.value || (remark ? 'other' : '')
}

function inferPlanReasonType() {
  const types = new Set(assignments.value.map((item) => item.reasonType || reasonTypeFromRemark(item.remark)).filter(Boolean))
  if (!types.size) return ''
  return types.size === 1 ? [...types][0] : 'other'
}

function createIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `split-adjust-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function normalizeAdjustmentPreview(value = {}) {
  const source = value && typeof value === 'object' ? value : {}
  return {
    adjustmentId: number(source.adjustmentId ?? source.adjustment_id),
    adjustmentNo: text(source.adjustmentNo ?? source.adjustment_no),
    previewToken: text(source.previewToken ?? source.preview_token),
    sourceVersion: number(source.sourceVersion ?? source.source_version) || 0,
    sourceSnapshotHash: text(source.sourceSnapshotHash ?? source.source_snapshot_hash),
    approvalRequired: Boolean(source.approvalRequired ?? source.approval_required),
    approvalReasons: normalizeList(source.approvalReasons ?? source.approval_reasons),
    nextStep: text(source.nextStep ?? source.next_step)
  }
}

function splitModeConfirmationPayload() {
  const splitMode = text(props.splitMode)
  if (!splitMode) return {}
  const expectedSplitModeVersion = Number(props.expectedSplitModeVersion)
  if (splitMode !== 'auto_split' || !Number.isInteger(expectedSplitModeVersion) || expectedSplitModeVersion < 0) {
    throw new Error('钢料拆单处理方式已变化，请关闭后重新选择拆单。')
  }
  return { splitMode, expectedSplitModeVersion }
}

function confirmModal({ title, content, confirmText = '确认' } = {}) {
  return new Promise((resolve) => {
    uni.showModal({
      title: title || '确认操作',
      content: content || '确认继续？',
      confirmText,
      cancelText: '返回核对',
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false)
    })
  })
}

function selectAssignmentReason(row, option) {
  if (busy.value || !option) return
  updateAssignment(row, { remark: option.label, reasonType: option.value })
  closeSelector()
}

function reasonOptionActive(row, option) {
  const assignment = assignmentFor(row.detail.requestDetailId)
  return Boolean(assignment && option && (assignment.reasonType === option.value || assignment.remark === option.label))
}

function selectTarget(row, target) {
  if (busy.value) return
  if (!target || target.type === 'source') {
    assignments.value = assignments.value.filter((item) => item.requestDetailId !== row.detail.requestDetailId)
    closeSelector()
    return
  }
  updateAssignment(row, { targetType: target.type, targetGroupId: target.type === 'existing' ? target.groupId : null, targetGroupKey: target.key })
  closeSelector()
}

function updateAssignment(row, patch = {}) {
  const existing = assignmentFor(row.detail.requestDetailId)
  if (existing) {
    assignments.value = assignments.value.map((item) => item.requestDetailId === row.detail.requestDetailId ? { ...item, ...patch } : item)
    return
  }
  const target = targetOptions(row).find((item) => item.type !== 'source')
  if (!target) return
  assignments.value = [...assignments.value, {
    requestDetailId: row.detail.requestDetailId,
    sourceGroupId: row.sourceGroup.groupId,
    sourceGroupKey: row.sourceGroup.groupKey,
    targetType: target.type,
    targetGroupId: target.type === 'existing' ? target.groupId : null,
    targetGroupKey: target.key,
    quantity: formatQuantity(row.detail.availableQuantity),
    remark: '',
    reasonType: '',
    ...patch
  }]
}

function sourceMatchesGroup(assignment, group) {
  return assignment.sourceGroupKey === group.groupKey || (assignment.sourceGroupId && assignment.sourceGroupId === group.groupId)
}

function receiveSiteIndex(groupKey) {
  return Math.max(0, groupSiteOptions.value.findIndex((site) => site.receiveSiteId === receiveSiteByGroup[groupKey]))
}

function receiveSiteLabel(groupKey) {
  return siteOptions.value.find((site) => site.receiveSiteId === receiveSiteByGroup[groupKey])?.label || ''
}

function selectGroupSite(groupKey, option) {
  if (busy.value) return
  receiveSiteByGroup[groupKey] = option?.receiveSiteId || null
  closeSelector()
}

function temporaryGroupPayload(draft) {
  return { clientGroupKey: draft.clientGroupKey, displayName: draft.displayName, bizType: draft.bizType, categoryId: draft.categoryId, categoryName: draft.categoryName || null, applicableDetailIds: [...draft.applicableDetailIds], supplierIds: [...draft.supplierIds], receiveMode: draft.receiveMode || 'company_warehouse', receiveSiteId: draft.receiveSiteId, remark: draft.remark || null }
}

function assignmentPayload(item = {}) {
  return {
    requestDetailId: Number(item.requestDetailId),
    sourceGroupId: item.sourceGroupId ? Number(item.sourceGroupId) : null,
    sourceGroupKey: text(item.sourceGroupKey) || null,
    targetType: text(item.targetType),
    ...(item.targetGroupId ? { targetGroupId: Number(item.targetGroupId) } : {}),
    targetGroupKey: text(item.targetGroupKey),
    quantity: formatQuantity(item.quantity),
    remark: text(item.remark) || null
  }
}

function validatePlan() {
  if (context.value.canAdjust === false) return context.value.cannotAdjustReason || '当前采购申请不可调整。'
  if (!assignments.value.length) return '请至少选择一条物料进行调整。'
  for (const assignment of assignments.value) {
    const row = detailRows.value.find((item) => item.detail.requestDetailId === assignment.requestDetailId)
    const value = quantity(assignment.quantity)
    if (!row) return `明细 ${assignment.requestDetailId} 已不在当前系统数据中。`
    if (value <= 0) return '调整数量必须大于 0。'
    if (value > quantity(row.detail.availableQuantity)) return `${row.detail.materialName || assignment.requestDetailId} 的调整数量超过可调整数量。`
    if (!text(assignment.remark)) return `请填写物料“${row.detail.materialName || assignment.requestDetailId}”的调整原因。`
  }
  if (context.value.sourceStage === 'pre_confirm') {
    const missing = requiredGroups.value.find((group) => !receiveSiteByGroup[group.groupKey])
    if (missing) return `请为拆单分组“${groupLabel(missing)}”选择收货点。`
  }
  return ''
}

async function loadContext(reset = true) {
  loading.value = true
  error.value = ''
  try {
    const previousReceiveSites = { ...receiveSiteByGroup }
    const response = await purchaseAiWorkbenchApi.getSplitAdjustmentContext(props.requestId)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message)
    const data = response.data || {}
    context.value = {
      ...data,
      requestId: number(data.requestId ?? data.request_id) || number(props.requestId),
      sourceStage: text(data.sourceStage ?? data.source_stage),
      sourceVersion: number(data.sourceVersion ?? data.source_version) || 0,
      sourceSnapshotHash: text(data.sourceSnapshotHash ?? data.source_snapshot_hash),
      canAdjust: data.canAdjust ?? data.can_adjust,
      cannotAdjustReason: data.cannotAdjustReason ?? data.cannot_adjust_reason,
      requestNo: data.requestNo ?? data.request_no,
      groups: normalizeList(data.groups),
      receiveSites: normalizeList(data.receiveSites ?? data.receive_sites),
      defaultReceiveSite: normalizeSite(data.defaultReceiveSite ?? data.default_receive_site ?? {}),
      temporaryGroupDrafts: normalizeList(data.temporaryGroupDrafts ?? data.temporary_group_drafts)
    }
    Object.keys(receiveSiteByGroup).forEach((key) => delete receiveSiteByGroup[key])
    groups.value.forEach((group) => {
      receiveSiteByGroup[group.groupKey] = reset
        ? group.receiveSiteId || null
        : previousReceiveSites[group.groupKey] || group.receiveSiteId || null
    })
    if (reset) {
      assignments.value = []
      Object.assign(form, defaultForm())
      temporaryEditorOpen.value = false
    }
  } catch (loadError) {
    error.value = loadError?.message || '读取临时拆单分组失败'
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
    assignments.value = assignments.value.filter((item) => item.targetGroupKey !== form.clientGroupKey)
    await loadContext(false)
    startNew()
    toast.showSuccessToast('临时分组已删除')
  } catch (deleteError) {
    error.value = deleteError?.message || '删除临时分组失败'
  } finally {
    deleting.value = false
  }
}

async function saveTemporaryDraft() {
  if (!canSaveDraft.value || savingDraft.value) return
  const details = selectedTemporaryDetails.value
  const category = selectedCategory.value || recommendedTemporaryCategory(details)
  const site = selectedSite.value || context.value.defaultReceiveSite || {}
  const bizType = category?.bizType || selectedBizType.value || details[0]?.bizType || details[0]?.sourceGroup?.bizType || ''
  const applicableDetailIds = uniqueIds(details.map((item) => item.requestDetailId))
  if (!applicableDetailIds.length) {
    error.value = '请至少选择一条物料明细。'
    toast.showErrorToast(error.value)
    return
  }
  const draft = {
    clientGroupKey: form.clientGroupKey || `agent-temp-${Date.now()}-${Math.random().toString(16).slice(2)}`.slice(0, 100),
    displayName: form.displayName.trim(),
    bizType,
    categoryId: category?.categoryId || null,
    categoryName: category?.label || '',
    applicableDetailIds,
    supplierIds: [...form.supplierIds],
    receiveMode: isHardwareBizType(bizType) ? 'direct_assign' : 'company_warehouse',
    receiveSiteId: isHardwareBizType(bizType) ? (site.receiveSiteId || context.value.defaultReceiveSite?.receiveSiteId || null) : site.receiveSiteId,
    remark: form.remark.trim() || null
  }
  savingDraft.value = true
  error.value = ''
  try {
    const response = await purchaseAiWorkbenchApi.saveSplitTemporaryGroup(props.requestId, draft)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message)
    await loadContext(false)
    const saved = drafts.value.find((item) => item.clientGroupKey === draft.clientGroupKey) || normalizeDraft({ ...draft, ...(response.data || {}) })
    editDraft(saved)
    toast.showSuccessToast('临时分组已保存到 ERP')
  } catch (saveError) {
    error.value = saveError?.message || '保存临时分组失败'
  } finally {
    savingDraft.value = false
  }
}

async function saveAdjustmentPlan() {
  if (savingPlan.value) return
  const validationError = validatePlan()
  if (validationError) {
    error.value = validationError
    toast.showErrorToast(validationError)
    return
  }
  const referencedTemporaryKeys = new Set(assignments.value.filter((item) => item.targetType === 'temporary').map((item) => item.targetGroupKey))
  const payload = {
    requestId: Number(context.value.requestId || props.requestId),
    sourceVersion: Number(context.value.sourceVersion || 0),
    sourceSnapshotHash: text(context.value.sourceSnapshotHash),
    reasonType: inferPlanReasonType() || 'other',
    reason: assignments.value.map((item) => text(item.remark)).filter(Boolean).join('；').slice(0, 500),
    temporaryGroups: drafts.value.filter((draft) => referencedTemporaryKeys.has(draft.clientGroupKey)).map(temporaryGroupPayload),
    assignments: assignments.value.map(assignmentPayload),
    receiveSiteAssignments: context.value.sourceStage === 'pre_confirm' ? requiredGroups.value.map((group) => ({ targetGroupKey: group.groupKey, receiveSiteId: receiveSiteByGroup[group.groupKey] })) : [],
    sourceType: 'agent',
    taskId: text(props.taskId) || `erp:request:${context.value.requestId || props.requestId}`
  }
  savingPlan.value = true
  error.value = ''
  try {
    const previewResponse = await purchaseAiWorkbenchApi.previewSplitAdjustment(payload)
    if (previewResponse.code !== API_CODE_SUCCESS) throw new Error(previewResponse.message)
    const preview = normalizeAdjustmentPreview(previewResponse.data)
    if (!preview.adjustmentId) throw new Error('ERP 未返回有效的拆单调整单。')
    if (!preview.previewToken && !(context.value.sourceStage === 'pre_confirm' && !preview.approvalRequired)) {
      throw new Error('ERP 未返回有效的预览凭证。')
    }
    const confirmed = await confirmModal({
      title: preview.approvalRequired ? '提交审批' : '确认执行',
      content: preview.approvalRequired
        ? '确认提交主管审批？审批通过时系统会再次校验分组、价格和订单状态。'
        : '确认执行已保存分组？确认后将进入后续询价或采购决策流程。',
      confirmText: preview.approvalRequired ? '提交' : '确认'
    })
    if (!confirmed) return

    let result
    if (context.value.sourceStage === 'pre_confirm' && !preview.approvalRequired) {
      const confirmResponse = await purchaseAiWorkbenchApi.publishInquiry(context.value.requestId || props.requestId, {
        groups: [],
        expectedAdjustmentId: preview.adjustmentId,
        ...splitModeConfirmationPayload(),
        autoRoute: true
      })
      if (confirmResponse.code !== API_CODE_SUCCESS) throw new Error(confirmResponse.message)
      result = confirmResponse.data
      toast.showSuccessToast('已确认执行保存分组')
    } else {
      const submitResponse = await purchaseAiWorkbenchApi.submitSplitAdjustment(preview.adjustmentId, {
        previewToken: preview.previewToken,
        sourceVersion: preview.sourceVersion,
        sourceSnapshotHash: preview.sourceSnapshotHash
      }, createIdempotencyKey())
      if (submitResponse.code !== API_CODE_SUCCESS) throw new Error(submitResponse.message)
      result = submitResponse.data
      toast.showSuccessToast(preview.approvalRequired ? '已提交主管审批' : '临时调组已提交系统处理')
    }
    emit('saved', { preview, result })
    emit('close')
  } catch (saveError) {
    const message = saveError?.message || '确认执行已保存分组失败'
    error.value = message
    toast.showErrorToast(message)
  } finally {
    savingPlan.value = false
  }
}

onMounted(loadContext)
</script>

<style scoped>
.adjustment-mask { position:fixed; inset:0; z-index:10050; display:flex; align-items:flex-end; background:rgba(15,23,42,.52); }
.adjustment-panel { width:100%; height:94vh; overflow:hidden; border-radius:22rpx 22rpx 0 0; background:#f4f8f6; display:flex; flex-direction:column; }
.adjustment-head { flex:none; min-height:108rpx; padding:18rpx 20rpx 16rpx 24rpx; border-bottom:1rpx solid #cadbd5; background:#eaf3ef; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.adjustment-heading { min-width:0; flex:1; }
.adjustment-eyebrow,.adjustment-title { display:block; }
.adjustment-eyebrow { color:#53736b; font-size:19rpx; font-weight:700; }
.adjustment-title { margin-top:3rpx; color:#123c34; font-size:30rpx; font-weight:900; }
.adjustment-close { flex:0 0 60rpx; width:60rpx; height:60rpx; min-width:60rpx; min-height:60rpx; margin:0; padding:0; border:0; border-radius:50%; background:#f7fbf9; display:flex; align-items:center; justify-content:center; line-height:1; box-sizing:border-box; overflow:hidden; }
.adjustment-close::after,button::after { border:0; }
.adjustment-scroll { flex:1; min-height:0; padding:18rpx 18rpx 0; box-sizing:border-box; }
.state-box { flex:1; display:flex; align-items:center; justify-content:center; gap:10rpx; color:#475569; font-size:23rpx; }
.error-box,.notice-box,.empty-box { padding:15rpx; border-radius:9rpx; font-size:21rpx; line-height:1.5; }
.error-box { margin-bottom:12rpx; background:#fff1f2; color:#be123c; }
.notice-box { margin-bottom:14rpx; background:#ecfdf5; color:#166534; }
.empty-box { background:#f1f5f9; color:#64748b; }
.context-ribbon { margin-bottom:16rpx; border-radius:12rpx; overflow:hidden; background:#123f36; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); }
.context-ribbon > view { min-width:0; padding:14rpx 16rpx; border-right:1rpx solid rgba(255,255,255,.13); border-bottom:1rpx solid rgba(255,255,255,.13); }
.context-ribbon text,.context-ribbon strong { display:block; }
.context-ribbon text { color:#a8c5bd; font-size:18rpx; }
.context-ribbon strong { margin-top:4rpx; overflow-wrap:anywhere; color:#fff; font-size:22rpx; }
.context-ribbon .success strong { color:#82efc6; }
.context-ribbon .danger strong { color:#fda4af; }
.section-card { margin-bottom:16rpx; padding:18rpx; border:1rpx solid #cdded8; border-radius:14rpx; background:#fff; }
.section-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.section-heading > view { min-width:0; flex:1; }
.section-heading.compact { align-items:center; margin-bottom:14rpx; }
.section-index,.section-title,.section-helper { display:block; }
.section-index { color:#608078; font-size:18rpx; font-weight:800; }
.section-title { margin-top:4rpx; color:#123c34; font-size:24rpx; font-weight:900; line-height:1.35; }
.section-helper { margin-top:7rpx; color:#71867f; font-size:19rpx; line-height:1.45; }
.section-count { flex:none; padding:5rpx 10rpx; border-radius:999rpx; background:#edf5f2; color:#315f54; font-size:18rpx; font-weight:800; }
.outline-btn { flex:none; width:auto; min-height:54rpx; margin:0; padding:0 14rpx; border:1rpx solid #9cc4b8; border-radius:8rpx; background:#fff; color:#155e52; display:flex; align-items:center; gap:5rpx; font-size:19rpx; }
.outline-btn.disabled,.small-action.disabled { opacity:.5; pointer-events:none; }
.temporary-editor { margin-top:16rpx; padding-top:16rpx; border-top:1rpx solid #dbe7e3; }
.section-subhead { margin:0 0 10rpx; display:flex; align-items:center; justify-content:space-between; }
.section-subhead > text { color:#0f172a; font-size:22rpx; font-weight:900; }
.small-action { width:auto; min-height:46rpx; margin:0; padding:0 14rpx; border:1rpx solid #99d5bf; border-radius:8rpx; background:#ecfdf5; color:#0f766e; display:flex; align-items:center; justify-content:center; font-size:19rpx; }
.draft-scroll { width:100%; margin-top:12rpx; white-space:nowrap; }
.draft-row { display:flex; gap:10rpx; }
.draft-chip { flex:none; min-width:190rpx; margin:0; padding:12rpx 16rpx; border:1rpx solid #cbd5e1; border-radius:9rpx; background:#fff; text-align:left; }
.draft-chip.active { border-color:#0f766e; background:#ecfdf5; }
.draft-chip text { display:block; color:#64748b; font-size:18rpx; }
.draft-chip text:first-child { color:#0f172a; font-size:21rpx; font-weight:900; }
.form-card { margin-top:14rpx; padding:16rpx; border:1rpx solid #dbe5e1; border-radius:12rpx; background:#f9fbfa; display:grid; gap:15rpx; }
.field-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:11rpx; }
.field { min-width:0; }
.field-label { display:block; margin-bottom:7rpx; color:#475569; font-size:19rpx; font-weight:800; }
.field-label.required::after { content:' *'; color:#dc2626; }
.field input,.field textarea,.picker-box { width:100%; border:1rpx solid #cbd5e1; border-radius:8rpx; background:#fff; box-sizing:border-box; color:#0f172a; font-size:21rpx; }
.field input { height:62rpx; padding:0 12rpx; }
.field textarea { height:105rpx; padding:11rpx 12rpx; }
.picker-box { min-height:62rpx; padding:0 11rpx; display:flex; align-items:center; justify-content:space-between; gap:8rpx; }
.picker-box text { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mobile-select { position:relative; min-width:0; }
.mobile-option-list { position:relative; z-index:8; max-height:360rpx; margin-top:6rpx; overflow-y:auto; border:1rpx solid #b8cec7; border-radius:8rpx; background:#fff; box-shadow:0 10rpx 26rpx rgba(15,59,50,.12); }
.mobile-option { min-height:58rpx; padding:12rpx; border-bottom:1rpx solid #e2ebe8; color:#334155; display:flex; align-items:center; box-sizing:border-box; font-size:20rpx; line-height:1.4; overflow-wrap:anywhere; }
.mobile-option:last-child { border-bottom:0; }
.mobile-option.active { background:#e8f6f1; color:#0f594d; font-weight:800; }
.mobile-option.disabled { opacity:.55; }
.multi-select-actions { padding:10rpx 12rpx 6rpx; display:flex; gap:8rpx; }
.mini-action { min-height:42rpx; padding:0 10rpx; border:1rpx solid #c5d8d2; border-radius:8rpx; background:#f7fbf9; color:#0f594d; display:flex; align-items:center; font-size:18rpx; }
.multi-option { gap:8rpx; }
.multi-option-main { min-width:0; display:grid; gap:3rpx; flex:1; }
.multi-option-main text { display:block; }
.multi-option-hint { color:#64748b; font-size:17rpx; line-height:1.3; overflow-wrap:anywhere; }
.supplier-list { display:flex; flex-wrap:wrap; gap:8rpx; }
.supplier-option { width:auto; min-height:50rpx; margin:0; padding:0 11rpx; border:1rpx solid #cbd5e1; border-radius:8rpx; background:#fff; color:#334155; display:flex; align-items:center; gap:6rpx; font-size:19rpx; }
.supplier-option.active { border-color:#86c9ae; background:#ecfdf5; color:#166534; }
.temporary-actions { margin-top:14rpx; display:flex; justify-content:flex-end; gap:8rpx; }
.temporary-actions button { width:auto; min-height:56rpx; margin:0; padding:0 15rpx; border-radius:8rpx; font-size:19rpx; font-weight:800; }
.delete-btn { margin-right:auto !important; border:1rpx solid #fecdd3; background:#fff1f2; color:#be123c; }
.cancel-btn { border:1rpx solid #cbd5e1; background:#fff; color:#475569; }
.save-draft-btn { border:0; background:#0f594d; color:#fff; }
.receive-site-list { display:grid; gap:12rpx; }
.receive-site-field { min-width:0; }
.receive-site-field > text { display:block; margin-bottom:6rpx; color:#315f54; font-size:20rpx; font-weight:800; overflow-wrap:anywhere; }
.detail-list { display:grid; gap:12rpx; }
.detail-card { padding:14rpx; border:1rpx solid #d7e2de; border-radius:11rpx; background:#f9fbfa; }
.detail-card.selected { border-color:#70bba6; background:#f0fbf7; }
.material-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.material-head > view:first-child { min-width:0; flex:1; }
.material-no,.material-name,.material-spec { display:block; overflow-wrap:anywhere; }
.material-no { color:#607a73; font-size:18rpx; }
.material-name { margin-top:2rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.material-spec { margin-top:2rpx; color:#64748b; font-size:19rpx; }
.available-quantity { flex:none; padding:8rpx 10rpx; border-radius:8rpx; background:#edf5f2; text-align:right; }
.available-quantity text,.available-quantity strong { display:block; }
.available-quantity text { color:#64748b; font-size:17rpx; }
.available-quantity strong { color:#123f36; font-size:21rpx; }
.source-label { margin:10rpx 0; padding:8rpx 10rpx; border-radius:7rpx; background:#edf3f1; color:#526d66; font-size:18rpx; overflow-wrap:anywhere; }
.assignment-fields { margin-top:11rpx; display:grid; grid-template-columns:100rpx minmax(0,1fr); gap:10rpx; }
.scroll-space { height:24rpx; }
.adjustment-actions { flex:none; padding:12rpx 18rpx calc(12rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #cdded8; background:#fff; display:flex; align-items:center; justify-content:flex-end; gap:8rpx; }
.action-summary { min-width:0; flex:1; }
.action-summary strong,.action-summary text { display:block; }
.action-summary strong { color:#234d44; font-size:19rpx; }
.action-summary text { color:#71867f; font-size:16rpx; }
.adjustment-actions button { flex:none; width:auto; min-height:60rpx; margin:0; padding:0 15rpx; border-radius:8rpx; font-size:20rpx; font-weight:900; }
.save-plan-btn { border:0; background:#0f594d; color:#fff; }
button[disabled] { opacity:.5; }
</style>
