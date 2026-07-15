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
      :default-page-size="20"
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
              <text class="page-title">闲置库存</text>
              <text class="page-subtitle">同步电脑端仓储管理闲置库存，查看钢料、五金闲置数量和库位状态</text>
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
              placeholder="搜索闲置编号/物料"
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
              <text class="section-title">库存列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="canRemove && selectableRows.length" class="select-all-btn" @click="toggleSelectAll">
              <uni-icons v-if="allSelected" type="checkmarkempty" size="15" color="#2563eb" />
              <text>{{ allSelected ? '取消全选' : '全选' }}</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无闲置库存</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="scrap-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="scrap-card" @click="openDetail(item)">
          <view class="scrap-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="scrap-main">
              <text class="scrap-title">{{ displayText(item.scrapNo, '未生成闲置编号') }}</text>
              <text class="scrap-subtitle">{{ displayText(item.materialNo) }} · {{ displayText(item.materialName, '未命名物料') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.availableQuantity) }}</text>
              <text class="metric-label">可用</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ numberText(item.quantity) }}</text>
              <text class="metric-label">总数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.unit) }}</text>
              <text class="metric-label">单位</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">闲置类型</text>
              <text class="info-value">{{ scrapCategoryText(item.scrapCategory) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">物料种类</text>
              <text class="info-value">{{ materialCategoryText(item.materialCategory, item.materialCategoryLabel) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">规格/尺寸</text>
              <text class="info-value">{{ specText(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">仓库/库位</text>
              <text class="info-value">{{ locationText(item) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">占用 {{ numberText(item.reservedQuantity) }}，已用 {{ numberText(item.usedQuantity) }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">查看</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canRemove" class="danger-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd && !selectedIds.length" class="add-fab" @click="openForm()">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <view v-if="selectedIds.length" class="batch-bar">
      <text>已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选闲置库存</text>
            <text class="popup-subtitle">按类型、物料种类、编号、物料关键字和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">闲置类型</text>
          <uni-data-checkbox v-model="queryForm.scrapCategory" mode="button" :localdata="scrapCategoryOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">物料种类</text>
          <uni-data-checkbox v-model="queryForm.materialCategory" mode="button" :localdata="materialCategoryOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">闲置编号</text>
          <uni-easyinput v-model="queryForm.scrapNo" placeholder="请输入闲置编号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">物料关键字</text>
          <uni-easyinput v-model="queryForm.materialKeyword" placeholder="编号/名称/材质" :input-border="false" :styles="inputStyles" />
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
            <text class="popup-title">{{ displayText(detail.scrapNo, '闲置库存详情') }}</text>
            <text class="popup-subtitle">{{ scrapCategoryText(detail.scrapCategory) }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.status)">
            <view class="overview-icon">
              <uni-icons type="checkmarkempty" size="20" color="#16a34a" />
            </view>
            <view class="overview-main">
              <text class="overview-title">{{ numberText(detail.availableQuantity) }} {{ displayText(detail.unit, '') }}</text>
              <text class="overview-desc">可用闲置库存</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-grid">
              <view class="detail-item"><text>闲置编号</text><text>{{ displayText(detail.scrapNo) }}</text></view>
              <view class="detail-item"><text>闲置类型</text><text>{{ scrapCategoryText(detail.scrapCategory) }}</text></view>
              <view class="detail-item"><text>物料种类</text><text>{{ materialCategoryText(detail.materialCategory, detail.materialCategoryLabel) }}</text></view>
              <view class="detail-item"><text>物料编码</text><text>{{ displayText(detail.materialNo) }}</text></view>
              <view class="detail-item"><text>物料名称</text><text>{{ displayText(detail.materialName) }}</text></view>
              <view class="detail-item"><text>材质</text><text>{{ displayText(detail.materialMark) }}</text></view>
              <view class="detail-item full-span"><text>规格/尺寸</text><text>{{ specText(detail) }}</text></view>
              <view class="detail-item"><text>总数量</text><text>{{ numberText(detail.quantity) }}</text></view>
              <view class="detail-item"><text>可用数量</text><text>{{ numberText(detail.availableQuantity) }}</text></view>
              <view class="detail-item"><text>占用数量</text><text>{{ numberText(detail.reservedQuantity) }}</text></view>
              <view class="detail-item"><text>已用数量</text><text>{{ numberText(detail.usedQuantity) }}</text></view>
              <view class="detail-item"><text>仓库</text><text>{{ displayText(detail.warehouse) }}</text></view>
              <view class="detail-item"><text>库位</text><text>{{ displayText(detail.location) }}</text></view>
              <view class="detail-item"><text>来源批次</text><text>{{ displayText(detail.sourceBatchNo || detail.sourceBatchId) }}</text></view>
              <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
              <view class="detail-item full-span"><text>备注</text><text>{{ displayText(detail.remark) }}</text></view>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-soft-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">闲置类型、物料种类、物料名称和总数量为必填</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label required">闲置类型</text>
            <uni-data-checkbox v-model="form.scrapCategory" mode="button" :localdata="formScrapCategoryOptions" selected-color="#2f7df6" @change="handleScrapCategoryChange" />
          </view>
          <view class="field-block">
            <text class="label required">物料种类</text>
            <uni-data-checkbox v-model="form.materialCategory" mode="button" :localdata="formMaterialCategoryOptions" selected-color="#2f7df6" @change="handleMaterialCategoryChange" />
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label">物料编码</text>
              <uni-easyinput v-model="form.materialNo" placeholder="请输入物料编码" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label required">物料名称</text>
              <uni-easyinput v-model="form.materialName" placeholder="请输入物料名称" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label">材质</text>
              <uni-easyinput v-model="form.materialMark" placeholder="请输入材质" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">规格</text>
              <uni-easyinput v-model="form.specification" placeholder="请输入规格" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">长</text><uni-easyinput v-model="form.length" type="number" placeholder="0" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">宽</text><uni-easyinput v-model="form.width" type="number" placeholder="0" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">高/厚</text><uni-easyinput v-model="form.height" type="number" placeholder="0" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">重量</text><uni-easyinput v-model="form.weight" type="number" placeholder="0" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label required">总数量</text><uni-easyinput v-model="form.quantity" type="number" placeholder="1" :input-border="false" :styles="inputStyles" @blur="syncAvailableQuantity" /></view>
            <view class="field-block"><text class="label">可用</text><uni-easyinput v-model="form.availableQuantity" type="number" placeholder="1" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">单位</text><uni-easyinput v-model="form.unit" placeholder="PCS" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="form.status" mode="button" :localdata="formStatusOptions" selected-color="#2f7df6" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">仓库</text><uni-easyinput v-model="form.warehouse" placeholder="请输入仓库" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">库位</text><uni-easyinput v-model="form.location" placeholder="请输入库位" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">来源批次</text><uni-easyinput v-model="form.sourceBatchNo" placeholder="来源批次号" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">来源批次ID</text><uni-easyinput v-model="form.sourceBatchId" type="number" placeholder="来源批次ID" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-block">
            <text class="label">备注</text>
            <uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" />
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitForm">{{ submitting ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="confirmPopup" type="center" background-color="transparent">
      <view class="confirm-dialog">
        <text class="confirm-title">{{ confirmState.title }}</text>
        <text class="confirm-desc">{{ confirmState.desc }}</text>
        <view class="confirm-actions">
          <button class="confirm-cancel-btn" @click="closeConfirm">取消</button>
          <button class="confirm-danger-btn" @click="submitConfirm">确认</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { useToast } from '../../../hooks/useToast'
import { authGuard, hasAnyPermission } from '../../../router/guard'
import { scrapInventoryApi } from '../../../api/warehouse/scrapInventory'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['material:scrap:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const confirmPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const submitting = ref(false)
const pagingRows = ref([])
const rows = ref([])
const selectedIds = ref([])
const total = ref(0)
const keyword = ref('')
const detail = ref({})
const editingId = ref(null)

const queryForm = reactive({
  scrapCategory: '',
  materialCategory: '',
  scrapNo: '',
  materialKeyword: '',
  status: '',
})
const form = reactive(defaultForm())
const confirmState = reactive({
  title: '',
  desc: '',
  action: null,
})

const scrapCategoryOptions = [
  { text: '全部', value: '' },
  { text: '钢料闲置', value: 'steel_scrap' },
  { text: '五金闲置', value: 'hardware_scrap' },
]
const materialCategoryOptions = [
  { text: '全部', value: '' },
  { text: '钢料', value: 'steel_plate' },
  { text: '五金', value: 'hardware_standard' },
]
const statusOptions = [
  { text: '全部', value: '' },
  { text: '可用', value: 'available' },
  { text: '已占用', value: 'reserved' },
  { text: '已使用', value: 'used' },
  { text: '耗尽', value: 'depleted' },
  { text: '停用', value: 'disabled' },
]
const formScrapCategoryOptions = scrapCategoryOptions.filter((item) => item.value)
const formMaterialCategoryOptions = materialCategoryOptions.filter((item) => item.value)
const formStatusOptions = statusOptions.filter((item) => item.value)
const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}

const canAdd = computed(() => hasAnyPermission(['material:scrap:add']))
const canEdit = computed(() => hasAnyPermission(['material:scrap:edit']))
const canRemove = computed(() => hasAnyPermission(['material:scrap:remove']))
const formTitle = computed(() => editingId.value ? '编辑闲置库存' : '新增闲置库存')
const selectableRows = computed(() => rows.value.filter((item) => item?.id))
const allSelected = computed(() => {
  const list = selectableRows.value
  return list.length > 0 && list.every((item) => selectedIds.value.includes(item.id))
})
const activeFilterCount = computed(() => {
  let count = 0
  if (hasText(keyword.value)) count += 1
  Object.keys(queryForm).forEach((key) => {
    if (hasText(queryForm[key])) count += 1
  })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 项闲置库存`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)

function defaultForm() {
  return {
    id: undefined,
    scrapCategory: 'steel_scrap',
    materialCategory: 'steel_plate',
    materialId: undefined,
    materialNo: '',
    materialName: '',
    materialMark: '',
    specification: '',
    length: '',
    width: '',
    height: '',
    weight: '',
    unit: 'PCS',
    quantity: '1',
    availableQuantity: '1',
    reservedQuantity: 0,
    usedQuantity: 0,
    sourceBatchId: '',
    sourceBatchNo: '',
    sourceInboundDetailId: undefined,
    warehouse: '',
    location: '',
    status: 'available',
    remark: '',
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

function toNumber(value) {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function numberText(value) {
  const numberValue = toNumber(value)
  return Number.isInteger(numberValue) ? String(numberValue) : numberValue.toFixed(3).replace(/\.?0+$/, '')
}

function unwrapPayload(response = {}) {
  const payload = response?.data ?? response
  if (payload?.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) return payload.data
  return payload
}

function extractRows(response = {}) {
  const payload = unwrapPayload(response)
  const rows = response.rows ?? payload.rows ?? payload.list ?? payload.items ?? payload.records ?? []
  return Array.isArray(rows) ? rows : []
}

function extractTotal(response = {}, fallback = 0) {
  const payload = unwrapPayload(response)
  return Number(response.total ?? payload.total ?? payload.count ?? payload.totalCount ?? fallback) || fallback
}

function normalizeScrap(row = {}) {
  const source = unwrapPayload(row)
  return {
    ...source,
    id: source.id ?? source.scrapId ?? source.scrap_id,
    scrapNo: source.scrapNo ?? source.scrap_no,
    scrapCategory: source.scrapCategory ?? source.scrap_category,
    materialCategory: source.materialCategory ?? source.material_category,
    materialCategoryLabel: source.materialCategoryLabel ?? source.material_category_label,
    materialId: source.materialId ?? source.material_id,
    materialNo: source.materialNo ?? source.material_no,
    materialName: source.materialName ?? source.material_name,
    materialMark: source.materialMark ?? source.material_mark,
    specification: source.specification ?? source.spec,
    length: source.length ?? source.materialLength ?? source.material_length,
    width: source.width ?? source.materialWidth ?? source.material_width,
    height: source.height ?? source.thickness ?? source.materialHeight ?? source.material_height,
    weight: source.weight ?? source.materialWeight ?? source.material_weight,
    unit: source.unit,
    quantity: source.quantity ?? 0,
    availableQuantity: source.availableQuantity ?? source.available_quantity ?? 0,
    reservedQuantity: source.reservedQuantity ?? source.reserved_quantity ?? 0,
    usedQuantity: source.usedQuantity ?? source.used_quantity ?? 0,
    sourceBatchId: source.sourceBatchId ?? source.source_batch_id,
    sourceBatchNo: source.sourceBatchNo ?? source.source_batch_no,
    sourceInboundDetailId: source.sourceInboundDetailId ?? source.source_inbound_detail_id,
    warehouse: source.warehouse ?? source.warehouseName ?? source.warehouse_name,
    location: source.location ?? source.locationName ?? source.location_name,
    status: source.status || 'available',
    remark: source.remark,
  }
}

function rowKey(item, index) {
  return item.id || item.scrapNo || String(index)
}

function scrapCategoryText(value) {
  if (value === 'steel_scrap') return '钢料闲置'
  if (value === 'hardware_scrap') return '五金闲置'
  return displayText(value)
}

function materialCategoryText(value, label) {
  if (hasText(label)) return label
  if (value === 'steel_plate') return '钢料'
  if (value === 'hardware_standard') return '五金'
  return displayText(value)
}

function statusText(value) {
  if (value === 'available') return '可用'
  if (value === 'reserved') return '已占用'
  if (value === 'used') return '已使用'
  if (value === 'depleted') return '耗尽'
  if (value === 'disabled') return '停用'
  return displayText(value)
}

function statusClass(value) {
  if (value === 'available') return 'status-pill status-success'
  if (value === 'reserved') return 'status-pill status-warning'
  if (value === 'used' || value === 'depleted') return 'status-pill status-danger'
  return 'status-pill status-info'
}

function overviewClass(value) {
  if (value === 'available') return 'overview-card status-success'
  if (value === 'reserved') return 'overview-card status-warning'
  if (value === 'used' || value === 'depleted') return 'overview-card status-danger'
  return 'overview-card status-info'
}

function specText(row = {}) {
  const dims = [row.length, row.width, row.height].filter((value) => value !== undefined && value !== null && value !== '')
  const sizeText = dims.length ? dims.join(' x ') : ''
  return [row.specification, sizeText, row.weight ? `${row.weight}KG` : ''].filter(Boolean).join(' / ') || '-'
}

function locationText(row = {}) {
  return [row.warehouse, row.location].filter(Boolean).join(' / ') || '-'
}

function buildQuery(pageNo, pageSize) {
  const query = {
    pageNum: pageNo,
    pageSize,
  }
  const text = trimText(keyword.value)
  if (text) {
    if (/^(SCRAP|XP|XZ|IDLE)/i.test(text)) query.scrapNo = text
    else query.materialKeyword = text
  }
  Object.keys(queryForm).forEach((key) => {
    if (hasText(queryForm[key])) query[key] = queryForm[key]
  })
  return query
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await scrapInventoryApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载闲置库存失败')
      toast.showErrorToast(response.message || '加载闲置库存失败')
      return
    }
    const pageRows = extractRows(response).map(normalizeScrap)
    total.value = extractTotal(response, pageRows.length)
    const list = pageNo === 1 ? pageRows : [...rows.value, ...pageRows]
    loaded.value = true
    completePaging(list, total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载闲置库存失败')
    toast.showErrorToast(error?.message || '加载闲置库存失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  selectedIds.value = selectedIds.value.filter((id) => list.some((item) => item.id === id))
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) {
    paging.value.completeByNoMore(pageList, noMore)
    return
  }
  paging.value?.completeByTotal?.(pageList, totalCount)
}

function completePagingError(message) {
  rows.value = []
  total.value = 0
  pagingRows.value = []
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
  keyword.value = ''
  Object.keys(queryForm).forEach((key) => {
    queryForm[key] = ''
  })
  closeFilter()
  refreshList()
}

function isSelected(item = {}) {
  return selectedIds.value.includes(item.id)
}

function toggleSelection(item = {}) {
  if (!item.id) return
  selectedIds.value = isSelected(item)
    ? selectedIds.value.filter((id) => id !== item.id)
    : [...selectedIds.value, item.id]
}

function toggleSelectAll() {
  const ids = selectableRows.value.map((item) => item.id)
  if (!ids.length) return
  if (allSelected.value) {
    selectedIds.value = selectedIds.value.filter((id) => !ids.includes(id))
    return
  }
  selectedIds.value = Array.from(new Set([...selectedIds.value, ...ids]))
}

function clearSelection() {
  selectedIds.value = []
}

function openConfirm(title, desc, action) {
  confirmState.title = title
  confirmState.desc = desc
  confirmState.action = action
  confirmPopup.value?.open?.('center')
}

function closeConfirm() {
  confirmPopup.value?.close?.()
  confirmState.action = null
}

async function submitConfirm() {
  const action = confirmState.action
  if (!action || submitting.value) return
  submitting.value = true
  try {
    await action()
    closeConfirm()
  } finally {
    submitting.value = false
  }
}

function confirmDelete(item = {}) {
  if (!item.id) return
  openConfirm('删除闲置库存', `确认删除“${displayText(item.scrapNo)}”吗？删除后不可恢复。`, async () => {
    const response = await scrapInventoryApi.remove(String(item.id))
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '删除闲置库存失败')
      return
    }
    toast.showSuccessToast('闲置库存已删除')
    selectedIds.value = selectedIds.value.filter((id) => id !== item.id)
    refreshList()
  })
}

function confirmBatchDelete() {
  if (!selectedIds.value.length) {
    toast.showToast('请先选择闲置库存')
    return
  }
  const ids = selectedIds.value.slice()
  openConfirm('批量删除闲置库存', `确认删除已选 ${ids.length} 项闲置库存吗？删除后不可恢复。`, async () => {
    const response = await scrapInventoryApi.remove(ids.join(','))
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '批量删除失败')
      return
    }
    toast.showSuccessToast('已批量删除')
    clearSelection()
    refreshList()
  })
}

async function openDetail(row = {}) {
  const normalized = normalizeScrap(row)
  detail.value = normalized
  detailPopup.value?.open?.('bottom')
  const detailId = normalized.id ?? row.id ?? row.scrapId ?? row.scrap_id
  if (!detailId) {
    if (!hasText(normalized.scrapNo) && !hasText(normalized.materialName)) {
      toast.showToast('当前记录缺少详情ID，无法读取详情')
    }
    return
  }
  const response = await scrapInventoryApi.detail(detailId)
  if (response.code === API_CODE_SUCCESS && response.data) {
    const detailData = unwrapPayload(response)
    detail.value = normalizeScrap(Object.keys(detailData || {}).length ? detailData : normalized)
  } else if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载闲置库存详情失败')
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) detail.value = {}
}

function resetForm() {
  Object.assign(form, defaultForm())
}

function assignForm(row = {}) {
  const item = normalizeScrap(row)
  Object.assign(form, {
    ...defaultForm(),
    ...item,
    quantity: item.quantity ?? '1',
    availableQuantity: item.availableQuantity ?? item.quantity ?? '1',
  })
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

function handleScrapCategoryChange(event) {
  const value = event?.detail?.value ?? form.scrapCategory
  form.materialCategory = value === 'steel_scrap' ? 'steel_plate' : 'hardware_standard'
}

function handleMaterialCategoryChange(event) {
  const value = event?.detail?.value ?? form.materialCategory
  form.scrapCategory = value === 'steel_plate' ? 'steel_scrap' : 'hardware_scrap'
}

function syncAvailableQuantity() {
  if (!editingId.value) {
    form.availableQuantity = form.quantity
  }
}

function buildPayload() {
  return {
    ...form,
    quantity: toNumber(form.quantity),
    availableQuantity: toNumber(form.availableQuantity),
    reservedQuantity: toNumber(form.reservedQuantity),
    usedQuantity: toNumber(form.usedQuantity),
    length: hasText(form.length) ? toNumber(form.length) : undefined,
    width: hasText(form.width) ? toNumber(form.width) : undefined,
    height: hasText(form.height) ? toNumber(form.height) : undefined,
    weight: hasText(form.weight) ? toNumber(form.weight) : undefined,
    sourceBatchId: hasText(form.sourceBatchId) ? Number(form.sourceBatchId) : undefined,
  }
}

async function submitForm() {
  if (!hasText(form.scrapCategory) || !hasText(form.materialCategory) || !hasText(form.materialName) || toNumber(form.quantity) <= 0) {
    toast.showToast('请先填写闲置类型、物料种类、物料名称和总数量')
    return
  }
  submitting.value = true
  try {
    const response = editingId.value
      ? await scrapInventoryApi.update(editingId.value, buildPayload())
      : await scrapInventoryApi.add(buildPayload())
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '保存闲置库存失败')
      return
    }
    toast.showSuccessToast(editingId.value ? '闲置库存已修改' : '闲置库存已新增')
    formPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}

async function initPage() {
  const allowed = await authGuard(ACCESS_PERMISSIONS)
  if (!allowed) return
  initialized.value = true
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
.summary-card,.scrap-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.scrap-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.scrap-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.overview-card,.batch-bar,.confirm-actions { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.danger-btn,.select-all-btn,.select-dot,.batch-btn,.confirm-cancel-btn,.confirm-danger-btn,.add-fab { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.select-all-btn { min-width:132rpx; height:68rpx; padding:0 18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:24rpx; font-weight:900; box-sizing:border-box; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.scrap-subtitle,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.scrap-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.scrap-card { padding:22rpx; }
.scrap-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.scrap-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.select-dot { flex-shrink:0; width:42rpx; height:42rpx; min-height:0; margin-top:2rpx; border-radius:50%; background:#fff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-dot.active { background:#2563eb; border-color:#2563eb; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.status-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.status-info { background:#f8fafc; border-color:#dbe5f1; color:#64748b; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:27rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:10rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.add-fab { position:fixed; right:32rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; min-width:144rpx; height:78rpx; padding:0 24rpx; border-radius:999rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 34rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:26rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; align-items:center; gap:14rpx; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); box-sizing:border-box; }
.batch-bar text { flex:1; min-width:0; font-size:25rpx; font-weight:900; }
.batch-btn { width:128rpx; height:58rpx; border-radius:14rpx; font-size:23rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.batch-btn.ghost { background:rgba(255,255,255,.14); color:#fff; }
.batch-btn.danger { background:#ef4444; color:#fff; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.detail-panel,.form-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-scroll,.form-scroll { max-height:68vh; }
.overview-card { align-items:center; gap:16rpx; margin-top:20rpx; padding:18rpx; border-radius:18rpx; border:2rpx solid transparent; }
.overview-icon { width:56rpx; height:56rpx; border-radius:50%; display:flex; align-items:center; justify-content:center; background:#fff; }
.overview-title { display:block; font-size:28rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.detail-section { margin-top:20rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #eef2f7; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.full-span { grid-column:1 / -1; }
.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.detail-item text:first-child,.remark-detail text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-item text:last-child,.remark-detail text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.remark-detail { margin-top:12rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.confirm-dialog { width:620rpx; max-width:86vw; padding:28rpx; border-radius:22rpx; background:#fff; box-sizing:border-box; }
.confirm-title { display:block; font-size:32rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.confirm-desc { display:block; margin-top:14rpx; font-size:25rpx; line-height:1.55; color:#475569; }
.confirm-actions { gap:14rpx; margin-top:28rpx; }
.confirm-cancel-btn,.confirm-danger-btn { flex:1; height:72rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.confirm-cancel-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.confirm-danger-btn { background:#dc2626; color:#fff; }
.page-bottom-space { height:140rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.filter-actions,.form-actions,.card-actions,.overview-card,.batch-bar,.confirm-actions { gap:0; }
.query-toolbar > * + *,.filter-actions > * + *,.form-actions > * + *,.card-actions > * + *,.overview-card > * + *,.batch-bar > * + *,.confirm-actions > * + * { margin-left:12rpx; }
/* #endif */
</style>
