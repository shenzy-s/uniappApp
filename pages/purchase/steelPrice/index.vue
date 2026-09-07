<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="priceRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryPrices"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">原料信息维护</text>
              <text class="page-subtitle">维护材质价格、时效处理及供应商配置</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || priceRows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="mode-switch" aria-label="原料信息维护模式">
            <button class="mode-btn active">材质</button>
            <button class="mode-btn" @click="openSupplierInfo">厂家</button>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.supplierName"
              class="search-bar"
              radius="18"
              placeholder="搜索供应商"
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
              <text class="section-title">价格明细</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="canAdd" class="add-btn" @click="openAddForm">
              <uni-icons type="plusempty" size="18" color="#ffffff" />
              <text>新增</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="loaded && !priceRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无钢料价格</text>
        <text class="empty-desc">请调整材质、供应商或有效状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="price-list">
        <view v-for="(item, index) in priceRows" :key="priceKey(item, index)" class="price-card">
          <view class="price-head">
            <view class="price-main">
              <text class="price-title">{{ displayText(item.materialMark) }}</text>
              <text class="price-subtitle">{{ materialShapeLabel(item.materialShape) }} · {{ formatSpecification(item) }}</text>
            </view>
            <view :class="statusClass(item.effectiveStatus)">
              <text>{{ effectiveStatusText(item.effectiveStatus) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ money(item.unitPrice) }}</text>
              <text class="metric-label">单价</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.unit, 'kg') }}</text>
              <text class="metric-label">单位</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ approvalStatusText(item.approvalStatus) }}</text>
              <text class="metric-label">审批</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ currencyLabel(item.currency) }}</text>
              <text class="metric-label">币种</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ taxRateText(item.taxRate) }}</text>
              <text class="metric-label">税率</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ taxIncludedText(item.taxIncluded) }}</text>
              <text class="metric-label">含税口径</text>
            </view>
          </view>

          <view class="detail-grid">
            <view class="detail-item aging-item">
              <text class="info-label">时效处理</text>
              <text class="info-value">{{ agingSupportedLabel(item) }}</text>
              <text v-if="agingPriceText(item)" class="info-subvalue">{{ agingPriceText(item) }}</text>
            </view>
            <view class="detail-item">
              <text class="info-label">重量公差</text>
              <text class="info-value">{{ weightToleranceText(item) }}</text>
            </view>
          </view>

          <view class="supplier-box">
            <text class="info-label">供应商</text>
            <view v-if="supplierDisplayList(item).length" class="supplier-tags">
              <text v-for="supplier in supplierDisplayList(item)" :key="supplierTagKey(supplier)" class="supplier-tag">
                {{ supplierTagLabel(supplier) }}
              </text>
            </view>
            <text v-else class="info-value">-</text>
          </view>

          <view v-if="hasText(item.remark)" class="remark-box">
            <text>{{ trimText(item.remark) }}</text>
          </view>

          <view v-if="canEdit || canRemove" class="card-actions">
            <button v-if="canEdit" class="ghost-btn action-btn" @click="openEditForm(item)">编辑</button>
            <button v-if="canRemove" class="danger-btn action-btn" @click="confirmRemove(item)">删除</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选钢料价格</text>
            <text class="popup-subtitle">同步电脑端主数据筛选条件</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">材质</text>
          <view class="picker-box" @click="openMaterialPicker('filter')">
            <text>{{ displayText(queryForm.materialMark, '全部材质') }}</text>
            <uni-icons type="right" size="16" color="#94a3b8" />
          </view>
        </view>

        <view class="field-block">
          <text class="label">圆方料</text>
          <uni-data-checkbox v-model="queryForm.materialShape" mode="button" :localdata="materialShapeOptions" selected-color="#2f7df6" />
        </view>

        <view class="field-block">
          <text class="label">规格</text>
          <input v-model="queryForm.specification" class="input" placeholder="请输入规格关键字" placeholder-class="placeholder" @confirm="confirmFilter" />
        </view>

        <view class="field-block">
          <text class="label">有效状态</text>
          <uni-data-checkbox
            v-model="queryForm.effectiveStatus"
            mode="button"
            :localdata="effectiveStatusOptions"
            selected-color="#2f7df6"
          />
        </view>

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" @change="onFormPopupChange">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">字段与电脑端主数据钢料价格保持一致</text>
          </view>
          <button class="popup-close" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label required">材质</text>
            <view class="picker-box" @click="openMaterialPicker('form')">
              <text>{{ displayText(form.materialMark, '请选择材质') }}</text>
              <uni-icons type="right" size="16" color="#94a3b8" />
            </view>
          </view>

          <view class="field-block">
            <text class="label required">圆方料</text>
            <uni-data-checkbox v-model="form.materialShape" mode="button" :localdata="formMaterialShapeOptions" selected-color="#2f7df6" @change="handleMaterialShapeChange" />
          </view>

          <view class="field-block">
            <text class="label">规格</text>
            <input v-model="form.specification" class="input" placeholder="例如：φ0-200、宽≥600单价+2" placeholder-class="placeholder" />
          </view>

          <view class="field-row">
            <view class="field-block">
              <text class="label">规格基准</text>
              <uni-data-checkbox v-model="form.dimensionBasis" mode="button" :localdata="dimensionBasisOptions" selected-color="#2f7df6" />
            </view>
            <view class="field-block">
              <text class="label">名称</text>
              <input v-model="form.materialName" class="input" placeholder="可选" placeholder-class="placeholder" />
            </view>
          </view>

          <view class="field-row">
            <view class="field-block">
              <text class="label">规格起点</text>
              <input v-model="form.dimensionStart" class="input" type="digit" placeholder="不限" placeholder-class="placeholder" />
            </view>
            <view class="field-block">
              <text class="label">规格终点</text>
              <input v-model="form.dimensionEnd" class="input" type="digit" placeholder="不限" placeholder-class="placeholder" />
            </view>
          </view>

          <view class="field-row">
            <view class="field-block">
              <text class="label required">价格</text>
              <input v-model="form.unitPriceText" class="input" type="digit" placeholder="0.0000" placeholder-class="placeholder" />
            </view>
            <view class="field-block">
              <text class="label">单位</text>
              <input v-model="form.unit" class="input" placeholder="kg" placeholder-class="placeholder" />
            </view>
          </view>

          <view class="field-row">
            <view class="field-block">
              <text class="label">币种</text>
              <input v-model="form.currency" class="input" placeholder="CNY" placeholder-class="placeholder" />
            </view>
            <view class="field-block">
              <text class="label">税率(%)</text>
              <input v-model="form.taxRateText" class="input" type="digit" placeholder="0 至 100" placeholder-class="placeholder" />
            </view>
          </view>

          <view class="field-block">
            <text class="label">含税口径</text>
            <uni-data-checkbox v-model="form.taxIncluded" mode="button" :localdata="taxIncludedOptions" selected-color="#2f7df6" />
          </view>

          <view class="field-row">
            <view class="field-block">
              <text class="label">允许少重(%)</text>
              <input v-model="form.weightToleranceMinusText" class="input" type="digit" placeholder="0 至 100" placeholder-class="placeholder" />
            </view>
            <view class="field-block">
              <text class="label">允许多重(%)</text>
              <input v-model="form.weightTolerancePlusText" class="input" type="digit" placeholder="0 至 100" placeholder-class="placeholder" />
            </view>
          </view>

          <view class="field-block">
            <text class="label required">供应商</text>
            <view class="picker-box" @click="openSupplierPicker">
              <text>{{ selectedSupplierText }}</text>
              <uni-icons type="right" size="16" color="#94a3b8" />
            </view>
          </view>

          <view class="field-block">
            <text class="label">有效状态</text>
            <uni-data-checkbox
              v-model="form.effectiveStatus"
              mode="button"
              :localdata="formEffectiveStatusOptions"
              selected-color="#2f7df6"
            />
          </view>

          <view class="field-block">
            <text class="label">审批状态</text>
            <uni-data-checkbox
              v-model="form.approvalStatus"
              mode="button"
              :localdata="approvalStatusOptions"
              selected-color="#2f7df6"
            />
          </view>

          <view class="field-block">
            <text class="label">备注</text>
            <textarea v-model="form.remark" class="textarea" placeholder="请输入备注" placeholder-class="placeholder" />
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitForm">
            {{ saving ? '保存中...' : '保存' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="materialPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel option-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">选择材质</text>
            <text class="popup-subtitle">来自设计密度主数据</text>
          </view>
          <button class="popup-close" @click="closeMaterialPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="option-scroll">
          <view v-if="materialPickTarget === 'filter'" class="option-card" @click="selectMaterialMark('')">
            <text class="option-name">全部材质</text>
            <uni-icons v-if="!queryForm.materialMark" type="checkmarkempty" size="22" color="#2f7df6" />
          </view>
          <view
            v-for="item in materialMarkOptions"
            :key="item.value"
            :class="selectedMaterialClass(item.value)"
            @click="selectMaterialMark(item.value)"
          >
            <text class="option-name">{{ item.label }}</text>
            <uni-icons v-if="isSelectedMaterial(item.value)" type="checkmarkempty" size="22" color="#2f7df6" />
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="supplierPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel option-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">选择供应商</text>
            <text class="popup-subtitle">可多选钢料供应商</text>
          </view>
          <button class="popup-close" @click="closeSupplierPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="option-scroll">
          <view
            v-for="item in supplierOptions"
            :key="item.id"
            :class="selectedSupplierClass(item.id)"
            @click="toggleSupplier(item)"
          >
            <view class="option-main">
              <text class="option-name">{{ displayText(item.partnerName) }}</text>
              <text class="option-desc">{{ displayText(item.partnerCode, '无编码') }}</text>
            </view>
            <uni-icons v-if="isSelectedSupplier(item.id)" type="checkmarkempty" size="22" color="#2f7df6" />
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="clearSuppliers">清空</button>
          <button class="primary-btn action-btn" @click="closeSupplierPicker">确定</button>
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
import { steelPriceApi } from '../api/purchase/steelPrice'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = [
  'master:steelPrice:list',
  'ai:procurementConversation:purchaseUser',
  'ai:procurementConversation:purchaseManager',
]

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const formPopup = ref(null)
const materialPopup = ref(null)
const supplierPopup = ref(null)
const filterVisible = ref(false)
const formVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const saving = ref(false)
const priceRows = ref([])
const total = ref(0)
const materialMarkOptions = ref([])
const supplierOptions = ref([])
const materialPickTarget = ref('filter')

const queryForm = reactive({
  supplierName: '',
  materialMark: '',
  materialShape: '',
  specification: '',
  effectiveStatus: '',
})

const form = reactive(newForm())

const effectiveStatusOptions = [
  { text: '全部', value: '' },
  { text: '有效', value: 'active' },
  { text: '停用', value: 'inactive' },
]

const materialShapeOptions = [
  { text: '全部', value: '' },
  { text: '方料', value: 'square' },
  { text: '圆料', value: 'round' },
]

const formMaterialShapeOptions = materialShapeOptions.slice(1)

const dimensionBasisOptions = [
  { text: '宽度', value: 'width' },
  { text: '直径', value: 'diameter' },
]

const formEffectiveStatusOptions = [
  { text: '有效', value: 'active' },
  { text: '停用', value: 'inactive' },
]

const approvalStatusOptions = [
  { text: '已通过', value: 'approved' },
  { text: '待审批', value: 'pending' },
]

const taxIncludedOptions = [
  { text: '含税', value: 1 },
  { text: '未税', value: 0 },
]

const canAdd = computed(() => hasAnyPermission(['master:steelPrice:add']))
const canEdit = computed(() => hasAnyPermission(['master:steelPrice:edit']))
const canRemove = computed(() => hasAnyPermission(['master:steelPrice:remove']))
const formTitle = computed(() => form.id ? '修改钢料价格' : '新增钢料价格')
const selectedSupplierText = computed(() => {
  if (!form.supplierIds.length) return '请选择供应商'
  const names = form.supplierIds
    .map((id) => supplierOptions.value.find((item) => String(item.id) === String(id))?.partnerName)
    .filter(Boolean)
  return names.length ? names.join('、') : `${form.supplierIds.length} 家供应商`
})
const activeStatusLabel = computed(() => {
  return effectiveStatusOptions.find((item) => item.value === queryForm.effectiveStatus)?.text || '全部'
})
const activeFilterCount = computed(() => {
  let count = 0
  if (hasText(queryForm.materialMark)) count += 1
  if (hasText(queryForm.materialShape)) count += 1
  if (hasText(queryForm.specification)) count += 1
  if (hasText(queryForm.effectiveStatus)) count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value > 0 ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => {
  const material = hasText(queryForm.materialMark) ? queryForm.materialMark : '全部材质'
  const shape = hasText(queryForm.materialShape) ? materialShapeLabel(queryForm.materialShape) : '全部料型'
  const specification = hasText(queryForm.specification) ? queryForm.specification : '全部规格'
  return `材质：${material}，料型：${shape}，规格：${specification}，状态：${activeStatusLabel.value}`
})

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function openSupplierInfo() {
  uni.navigateTo({ url: '/pages/purchase/supplierInfo/index' })
}

function hasText(value) {
  return trimText(value).length > 0
}

function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text || fallback
}

function numberValue(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function money(value) {
  const parsed = numberValue(value)
  return parsed === null ? '-' : parsed.toFixed(4)
}

function isProcurecrabCategoryCode(value) {
  const parts = trimText(value).split('-')
  return parts.length >= 2 && parts.every((part) => /^\d+$/.test(part)) && parts.slice(0, -1).every((part) => Number(part) === 0)
}

function formatSpecification(row = {}) {
  const source = typeof row === 'object' ? row : { specification: row }
  const text = trimText(source.specification ?? source.specification_text)
  if (text && !isProcurecrabCategoryCode(text)) return text
  const start = source.dimensionStart ?? source.dimension_start
  const end = source.dimensionEnd ?? source.dimension_end
  const hasStart = start !== undefined && start !== null && start !== ''
  const hasEnd = end !== undefined && end !== null && end !== ''
  if (!hasStart && !hasEnd) return '-'
  const shape = source.materialShape ?? source.material_shape
  const basis = source.dimensionBasis ?? source.dimension_basis
  const prefix = shape === 'square' || basis === 'width' ? '宽' : 'φ'
  const formatNumber = (value) => {
    const parsed = numberValue(value)
    return parsed === null ? '不限' : String(parsed)
  }
  if (hasStart && hasEnd) return `${prefix}${formatNumber(start)}-${formatNumber(end)}`
  if (hasStart) return `${prefix}≥${formatNumber(start)}`
  return `${prefix}≤${formatNumber(end)}`
}

function effectiveStatusText(value) {
  return value === 'inactive' ? '停用' : '有效'
}

function currencyLabel(value) {
  return displayText(value, 'CNY')
}

function taxRateText(value) {
  const parsed = numberValue(value)
  return parsed === null ? '-' : `${parsed.toFixed(2)}%`
}

function taxIncludedText(value) {
  return Number(value) === 1 || value === true ? '含税' : '未税'
}

function agingSupportedLabel(row = {}) {
  const label = trimText(row.agingSupportedLabel ?? row.aging_supported_label)
  if (label) return label
  return row.agingSupported === true || row.aging_supported === true ? '是' : '否'
}

function agingPriceText(row = {}) {
  return trimText(row.agingPriceText ?? row.aging_price_text)
}

function weightToleranceText(row = {}) {
  const minus = numberValue(row.weightToleranceMinusPercent ?? row.weight_tolerance_minus_percent) ?? 0
  const plus = numberValue(row.weightTolerancePlusPercent ?? row.weight_tolerance_plus_percent) ?? 0
  return `-${minus.toFixed(4)}% ~ +${plus.toFixed(4)}%`
}

function materialShapeLabel(value) {
  return { square: '方料', round: '圆料', ring: '圆环料' }[value] || '未标注料型'
}

function handleMaterialShapeChange(event) {
  const value = event?.detail?.value ?? event?.value ?? event
  if (value === 'square') form.dimensionBasis = 'width'
  else if (value === 'round' || value === 'ring') form.dimensionBasis = 'diameter'
}

function approvalStatusText(value) {
  if (value === 'pending') return '待审批'
  if (value === 'rejected') return '已驳回'
  return '已通过'
}

function statusClass(value) {
  return value === 'inactive' ? 'status-pill status-muted' : 'status-pill status-success'
}

function supplierDisplayList(row = {}) {
  const list = Array.isArray(row.supplierList) ? row.supplierList : Array.isArray(row.supplier_list) ? row.supplier_list : []
  if (list.length) return list
  if (row.supplierName || row.supplier_name) {
    return [{ supplierId: row.supplierId || row.supplier_id, supplierName: row.supplierName || row.supplier_name }]
  }
  return []
}

function supplierTagKey(item = {}) {
  return item.supplierId ?? item.supplier_id ?? item.supplierCode ?? item.supplier_code ?? item.id ?? supplierTagLabel(item)
}

function supplierTagLabel(item = {}) {
  return item.supplierName ?? item.supplier_name ?? item.partnerName ?? item.partner_name ?? '-'
}

function normalizeSupplierList(value) {
  return (Array.isArray(value) ? value : []).map((item) => ({
    supplierId: item?.supplierId ?? item?.supplier_id ?? item?.supplierID ?? item?.id,
    supplierCode: item?.supplierCode ?? item?.supplier_code ?? item?.partnerCode ?? item?.partner_code,
    supplierName: item?.supplierName ?? item?.supplier_name ?? item?.partnerName ?? item?.partner_name,
    isPrimary: item?.isPrimary ?? item?.is_primary ?? 0,
  }))
}

function normalizeSupplierIds(payload = {}) {
  const seen = new Set()
  const ids = []
  const explicitIds = Array.isArray(payload.supplierIds) ? payload.supplierIds : []
  const sourceIds = explicitIds.length
    ? explicitIds
    : normalizeSupplierList(payload.supplierList).map((item) => item.supplierId).filter((value) => value !== undefined && value !== null)
  if (!sourceIds.length && payload.supplierId !== undefined && payload.supplierId !== null) {
    sourceIds.push(payload.supplierId)
  }
  sourceIds.forEach((value) => {
    const id = Number(value)
    if (!Number.isFinite(id) || id === 0 || seen.has(id)) return
    seen.add(id)
    ids.push(id)
  })
  return ids
}

function normalizeSupplier(item = {}) {
  return {
    id: item.id ?? item.ID,
    partnerCode: item.partnerCode ?? item.partner_code,
    partnerName: item.partnerName ?? item.partner_name,
  }
}

function normalizeMaterialMark(item = {}) {
  const value = trimText(item.materialMark ?? item.material_mark)
  return value ? { label: value, value } : null
}

function normalizeRow(row = {}) {
  return {
    ...row,
    id: row.id,
    materialMark: row.materialMark ?? row.material_mark,
    materialName: row.materialName ?? row.material_name,
    materialShape: row.materialShape ?? row.material_shape,
    dimensionBasis: row.dimensionBasis ?? row.dimension_basis,
    dimensionStart: row.dimensionStart ?? row.dimension_start,
    dimensionEnd: row.dimensionEnd ?? row.dimension_end,
    specification: row.specification,
    unitPrice: row.unitPrice ?? row.unit_price,
    unit: row.unit,
    currency: row.currency ?? row.currency_code,
    taxRate: row.taxRate ?? row.tax_rate,
    taxIncluded: row.taxIncluded ?? row.tax_included,
    weightToleranceMinusPercent: row.weightToleranceMinusPercent ?? row.weight_tolerance_minus_percent,
    weightTolerancePlusPercent: row.weightTolerancePlusPercent ?? row.weight_tolerance_plus_percent,
    agingSupported: row.agingSupported ?? row.aging_supported,
    agingSupportedLabel: row.agingSupportedLabel ?? row.aging_supported_label,
    agingPriceText: row.agingPriceText ?? row.aging_price_text,
    supplierId: row.supplierId ?? row.supplier_id,
    supplierCode: row.supplierCode ?? row.supplier_code,
    supplierName: row.supplierName ?? row.supplier_name,
    supplierIds: normalizeSupplierIds(row),
    supplierList: normalizeSupplierList(row.supplierList ?? row.supplier_list),
    effectiveStatus: row.effectiveStatus ?? row.effective_status ?? 'active',
    approvalStatus: row.approvalStatus ?? row.approval_status ?? 'approved',
    remark: row.remark ?? row.remark_text,
  }
}

function newForm() {
  return {
    id: null,
    materialMark: '',
    materialName: '',
    materialShape: 'square',
    dimensionBasis: 'width',
    dimensionStart: '',
    dimensionEnd: '',
    specification: '',
    unitPriceText: '',
    unit: 'kg',
    currency: 'CNY',
    taxRateText: '13',
    taxIncluded: 1,
    weightToleranceMinusText: '0',
    weightTolerancePlusText: '0',
    supplierId: null,
    supplierCode: '',
    supplierName: '',
    supplierIds: [],
    supplierList: [],
    effectiveStatus: 'active',
    approvalStatus: 'approved',
    remark: '',
  }
}

function resetForm(payload = {}) {
  Object.assign(form, newForm(), payload)
}

function priceKey(item, index) {
  return item?.id || `${item?.materialMark || 'steel'}-${index}`
}

function buildQuery(pageNo, pageSize) {
  return {
    pageNum: pageNo,
    pageSize,
    supplierName: trimText(queryForm.supplierName),
    materialMark: trimText(queryForm.materialMark),
    materialShape: trimText(queryForm.materialShape),
    specification: trimText(queryForm.specification),
    effectiveStatus: trimText(queryForm.effectiveStatus),
  }
}

async function loadMaterialMarkOptions() {
  if (materialMarkOptions.value.length) return
  try {
    const response = await steelPriceApi.listMaterialMarks()
    if (response.code !== API_CODE_SUCCESS) {
      rememberMaterialMarks(priceRows.value.map((item) => ({ label: item.materialMark, value: item.materialMark })))
      return
    }
    const rows = response.rows || response.data?.rows || response.data || []
    rememberMaterialMarks((Array.isArray(rows) ? rows : []).map(normalizeMaterialMark).filter(Boolean))
  } catch (error) {
    rememberMaterialMarks(priceRows.value.map((item) => ({ label: item.materialMark, value: item.materialMark })))
  }
}

async function loadSupplierOptions() {
  if (supplierOptions.value.length) return
  try {
    const response = await steelPriceApi.listSuppliers()
    if (response.code !== API_CODE_SUCCESS) {
      rememberSuppliersFromRows(priceRows.value)
      return
    }
    const rows = response.rows || response.data?.rows || response.data || []
    supplierOptions.value = (Array.isArray(rows) ? rows : []).map(normalizeSupplier).filter((item) => item.id)
  } catch (error) {
    rememberSuppliersFromRows(priceRows.value)
  }
}

function rememberMaterialMarks(options = []) {
  const seen = new Set(materialMarkOptions.value.map((item) => item.value))
  options.forEach((item) => {
    const value = trimText(item?.value)
    if (!value || seen.has(value)) return
    seen.add(value)
    materialMarkOptions.value.push({ label: item.label || value, value })
  })
}

function rememberSuppliersFromRows(rows = []) {
  rows.forEach((row) => {
    supplierDisplayList(row).forEach((item) => {
      const id = item.supplierId ?? item.supplier_id ?? item.id
      if (!id || supplierOptions.value.some((option) => String(option.id) === String(id))) return
      supplierOptions.value.push({
        id,
        partnerCode: item.supplierCode ?? item.supplier_code ?? item.partnerCode ?? item.partner_code,
        partnerName: item.supplierName ?? item.supplier_name ?? item.partnerName ?? item.partner_name,
      })
    })
  })
}

async function queryPrices(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await steelPriceApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载钢料价格失败')
      toast.showErrorToast(response.message || '加载钢料价格失败')
      return
    }

    const rows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeRow)
    rememberMaterialMarks(rows.map((item) => ({ label: item.materialMark, value: item.materialMark })))
    rememberSuppliersFromRows(rows)
    total.value = Number(response.total ?? rows.length) || 0
    loaded.value = true
    completePaging(rows, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载钢料价格失败')
    toast.showErrorToast(error?.message || '加载钢料价格失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  priceRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  priceRows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryPrices()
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
  queryForm.supplierName = ''
  queryForm.materialMark = ''
  queryForm.materialShape = ''
  queryForm.specification = ''
  queryForm.effectiveStatus = ''
  closeFilter()
  refreshList()
}

async function openAddForm() {
  await Promise.all([loadMaterialMarkOptions(), loadSupplierOptions()])
  resetForm()
  formVisible.value = true
  formPopup.value?.open?.('bottom')
}

async function openEditForm(item = {}) {
  if (!item.id) return
  await Promise.all([loadMaterialMarkOptions(), loadSupplierOptions()])
  const response = await steelPriceApi.detail(item.id)
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载钢料价格详情失败')
    return
  }
  const payload = normalizeRow(response.data || item)
  mergeSuppliersFromPrice(payload)
  resetForm({
    id: payload.id,
    materialMark: payload.materialMark || '',
    materialName: payload.materialName || '',
    materialShape: payload.materialShape || 'square',
    dimensionBasis: payload.dimensionBasis || (payload.materialShape === 'square' ? 'width' : payload.materialShape ? 'diameter' : ''),
    dimensionStart: payload.dimensionStart ?? '',
    dimensionEnd: payload.dimensionEnd ?? '',
    specification: payload.specification || '',
    unitPriceText: payload.unitPrice == null ? '' : String(payload.unitPrice),
    unit: payload.unit || 'kg',
    currency: payload.currency || 'CNY',
    taxRateText: payload.taxRate == null ? '13' : String(payload.taxRate),
    taxIncluded: payload.taxIncluded == null ? 1 : Number(payload.taxIncluded),
    weightToleranceMinusText: payload.weightToleranceMinusPercent == null ? '0' : String(payload.weightToleranceMinusPercent),
    weightTolerancePlusText: payload.weightTolerancePlusPercent == null ? '0' : String(payload.weightTolerancePlusPercent),
    supplierId: payload.supplierId || null,
    supplierCode: payload.supplierCode || '',
    supplierName: payload.supplierName || '',
    supplierIds: payload.supplierIds || [],
    supplierList: payload.supplierList || [],
    effectiveStatus: payload.effectiveStatus || 'active',
    approvalStatus: payload.approvalStatus || 'approved',
    remark: payload.remark || '',
  })
  applySupplierSelection()
  formVisible.value = true
  formPopup.value?.open?.('bottom')
}

function onFormPopupChange(event) {
  formVisible.value = Boolean(event?.show)
}

function closeForm() {
  formVisible.value = false
  formPopup.value?.close?.()
}

function openMaterialPicker(target) {
  materialPickTarget.value = target
  loadMaterialMarkOptions()
  materialPopup.value?.open?.('bottom')
}

function closeMaterialPicker() {
  materialPopup.value?.close?.()
}

function isSelectedMaterial(value) {
  return materialPickTarget.value === 'form'
    ? String(form.materialMark) === String(value)
    : String(queryForm.materialMark) === String(value)
}

function selectedMaterialClass(value) {
  return isSelectedMaterial(value) ? 'option-card active' : 'option-card'
}

function selectMaterialMark(value) {
  if (materialPickTarget.value === 'form') {
    form.materialMark = value
  } else {
    queryForm.materialMark = value
  }
  closeMaterialPicker()
}

function openSupplierPicker() {
  loadSupplierOptions()
  supplierPopup.value?.open?.('bottom')
}

function closeSupplierPicker() {
  supplierPopup.value?.close?.()
  applySupplierSelection()
}

function isSelectedSupplier(id) {
  return form.supplierIds.some((value) => String(value) === String(id))
}

function selectedSupplierClass(id) {
  return isSelectedSupplier(id) ? 'option-card active' : 'option-card'
}

function toggleSupplier(item = {}) {
  const id = Number(item.id)
  if (!Number.isFinite(id)) return
  if (isSelectedSupplier(id)) {
    form.supplierIds = form.supplierIds.filter((value) => String(value) !== String(id))
  } else {
    form.supplierIds = [...form.supplierIds, id]
  }
  applySupplierSelection()
}

function clearSuppliers() {
  form.supplierIds = []
  applySupplierSelection()
}

function mergeSuppliersFromPrice(payload = {}) {
  normalizeSupplierList(payload.supplierList).forEach((item) => {
    if (!item.supplierId) return
    if (supplierOptions.value.some((option) => String(option.id) === String(item.supplierId))) return
    supplierOptions.value.unshift({
      id: item.supplierId,
      partnerCode: item.supplierCode,
      partnerName: item.supplierName,
    })
  })
}

function applySupplierSelection() {
  const supplierIds = normalizeSupplierIds(form)
  form.supplierIds = supplierIds
  form.supplierId = supplierIds[0] || null
  const primary = supplierOptions.value.find((item) => String(item.id) === String(form.supplierId))
  form.supplierCode = primary?.partnerCode || ''
  form.supplierName = primary?.partnerName || ''
  form.supplierList = supplierIds.map((id, index) => {
    const supplier = supplierOptions.value.find((item) => String(item.id) === String(id)) || {}
    return {
      supplierId: id,
      supplierCode: supplier.partnerCode || '',
      supplierName: supplier.partnerName || '',
      isPrimary: index === 0 ? 1 : 0,
    }
  })
}

function validateForm() {
  if (!hasText(form.materialMark)) {
    toast.showToast('请选择材质')
    return false
  }
  if (!hasText(form.materialShape)) {
    toast.showToast('请选择圆方料')
    return false
  }
  const unitPrice = numberValue(form.unitPriceText)
  if (unitPrice === null || unitPrice < 0) {
    toast.showToast('请输入有效价格')
    return false
  }
  if (!form.supplierIds.length) {
    toast.showToast('请选择至少一个供应商')
    return false
  }
  const start = optionalNumber(form.dimensionStart)
  const end = optionalNumber(form.dimensionEnd)
  if (start !== null && start < 0 || end !== null && end < 0) {
    toast.showToast('规格范围必须为非负数')
    return false
  }
  if (start !== null && end !== null && end < start) {
    toast.showToast('规格终点不能小于规格起点')
    return false
  }
  const taxRate = optionalNumber(form.taxRateText)
  const minus = optionalNumber(form.weightToleranceMinusText)
  const plus = optionalNumber(form.weightTolerancePlusText)
  if (taxRate === null || taxRate < 0 || taxRate > 100) {
    toast.showToast('税率必须是 0 至 100 的数字')
    return false
  }
  if (minus === null || minus < 0 || minus > 100 || plus === null || plus < 0 || plus > 100) {
    toast.showToast('重量公差必须是 0 至 100 的数字')
    return false
  }
  return true
}

function optionalNumber(value) {
  if (!hasText(value)) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function buildPayload() {
  applySupplierSelection()
  const dimensionStart = optionalNumber(form.dimensionStart)
  const dimensionEnd = optionalNumber(form.dimensionEnd)
  const hasDimensionRange = dimensionStart !== null || dimensionEnd !== null
  return {
    id: form.id || undefined,
    materialMark: trimText(form.materialMark),
    materialName: trimText(form.materialName),
    materialShape: trimText(form.materialShape),
    dimensionBasis: hasDimensionRange
      ? (trimText(form.dimensionBasis) || (form.materialShape === 'square' ? 'width' : 'diameter'))
      : undefined,
    dimensionStart,
    dimensionEnd,
    specification: trimText(form.specification),
    unitPrice: numberValue(form.unitPriceText),
    unit: trimText(form.unit) || 'kg',
    currency: trimText(form.currency) || 'CNY',
    taxRate: optionalNumber(form.taxRateText),
    taxIncluded: Number(form.taxIncluded) === 1 ? 1 : 0,
    weightToleranceMinusPercent: optionalNumber(form.weightToleranceMinusText),
    weightTolerancePlusPercent: optionalNumber(form.weightTolerancePlusText),
    supplierId: form.supplierId,
    supplierCode: form.supplierCode || undefined,
    supplierName: form.supplierName || undefined,
    supplierIds: form.supplierIds,
    supplierList: form.supplierList,
    effectiveStatus: form.effectiveStatus || 'active',
    approvalStatus: form.approvalStatus || 'approved',
    remark: trimText(form.remark),
  }
}

async function submitForm() {
  if (saving.value || !validateForm()) return
  saving.value = true
  try {
    const payload = buildPayload()
    const response = payload.id ? await steelPriceApi.update(payload) : await steelPriceApi.add(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '保存钢料价格失败')
      return
    }
    toast.showSuccessToast(payload.id ? '修改成功' : '新增成功')
    closeForm()
    refreshList()
  } finally {
    saving.value = false
  }
}

function confirmRemove(item = {}) {
  if (!item.id) return
  uni.showModal({
    title: '删除钢料价格',
    content: `确认删除 ${displayText(item.materialMark)} 的价格记录？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      const response = await steelPriceApi.remove(item.id)
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '删除钢料价格失败')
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
  if (initialized.value && loaded.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.price-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.price-head,.card-actions,.filter-actions,.popup-head,.form-actions,.field-row,.picker-box,.option-card,.mode-switch { display:flex; }
.mode-switch { align-items:center; gap:10rpx; margin-top:16rpx; }
.mode-btn { margin:0; padding:0 24rpx; height:60rpx; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#fff; color:#64748b; font-size:23rpx; font-weight:900; }
.mode-btn.active { border-color:#60a5fa; background:#2f7df6; color:#fff; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.add-btn,.popup-close,.ghost-btn,.primary-btn,.danger-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:25rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:18rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.price-subtitle,.empty-desc,.popup-subtitle,.option-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.add-btn { flex:0 0 auto; height:68rpx; padding:0 20rpx; border-radius:18rpx; background:#2563eb; display:flex; align-items:center; justify-content:center; gap:8rpx; color:#fff; font-size:25rpx; font-weight:900; }
.price-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.price-card { padding:22rpx; }
.price-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.price-main { flex:1; min-width:0; }
.price-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.status-pill { flex-shrink:0; min-width:92rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-muted { background:#f1f5f9; border-color:#e2e8f0; color:#64748b; }
.metric-grid { display:grid; grid-template-columns:1.2fr .9fr .9fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:28rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:16rpx; }
.detail-item { min-width:0; padding:14rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.detail-item.aging-item { background:#f0fdf4; border-color:#bbf7d0; }
.supplier-box { margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; color:#334155; }
.info-subvalue { display:block; margin-top:6rpx; font-size:21rpx; color:#16a34a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-tags { display:flex; flex-wrap:wrap; gap:10rpx; margin-top:10rpx; }
.supplier-tag { max-width:100%; padding:8rpx 14rpx; border-radius:999rpx; background:#f8fafc; border:2rpx solid #e2e8f0; color:#334155; font-size:22rpx; line-height:1.2; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.remark-box { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fffbeb; color:#92400e; font-size:23rpx; line-height:1.45; }
.card-actions { justify-content:flex-end; gap:12rpx; margin-top:18rpx; }
.ghost-btn,.primary-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.action-btn { flex:1; }
.card-actions .action-btn { flex:0 0 150rpx; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.form-panel { max-height:90vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.field-row { gap:14rpx; }
.field-row .field-block { flex:1; min-width:0; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.picker-box,.input,.textarea { width:100%; min-height:76rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; box-sizing:border-box; color:#0f172a; font-size:25rpx; }
.picker-box { align-items:center; justify-content:space-between; gap:12rpx; padding:0 20rpx; }
.picker-box text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.input { height:76rpx; padding:0 20rpx; }
.textarea { height:150rpx; padding:18rpx 20rpx; line-height:1.45; }
.placeholder { color:#94a3b8; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.form-scroll { max-height:62vh; }
.option-scroll { max-height:60vh; margin-top:8rpx; }
.option-card { min-height:86rpx; align-items:center; justify-content:space-between; gap:18rpx; padding:18rpx 4rpx; border-bottom:2rpx solid #eef2f7; box-sizing:border-box; }
.option-card.active { color:#2563eb; }
.option-main { flex:1; min-width:0; }
.option-name { display:block; font-size:26rpx; line-height:1.35; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.option-card.active .option-name { color:#2563eb; }
.page-bottom-space { height:34rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.card-actions,.filter-actions,.form-actions,.field-row,.supplier-tags { gap:0; }
.query-toolbar > * + *,.card-actions > * + *,.filter-actions > * + *,.form-actions > * + *,.field-row > * + *,.supplier-tags > * + * { margin-left:14rpx; }
.supplier-tags { margin-left:0; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
