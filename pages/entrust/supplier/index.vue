<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="supplierRows"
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
              <text class="page-title">加工方管理</text>
              <text class="page-subtitle">维护委外加工方名称、分类、联系人、合同信息和登录账号关联</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || supplierRows.length }}</text>
              <text>家</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索名称/分类/联系人/电话"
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
              <text class="section-title">加工方列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="canRemove && supplierRows.length" class="select-all-btn" @click="toggleSelectAll">
              <uni-icons v-if="allSelected" type="checkmarkempty" size="15" color="#2563eb" />
              <text>{{ allSelected ? '取消全选' : '全选' }}</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="shop" size="32" color="#94a3b8" />
        <text class="empty-title">暂无加工方</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="supplier-list">
        <view v-for="(item, index) in supplierRows" :key="rowKey(item, index)" class="supplier-card" @click="openDetail(item)">
          <view class="supplier-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="type-badge">
              <text>加</text>
            </view>
            <view class="supplier-main">
              <text class="supplier-title">{{ displayText(item.name, '未命名加工方') }}</text>
              <text class="supplier-subtitle">{{ displayText(item.category, '未分类') }} · {{ displayText(item.contactName || item.legalRep, '未维护联系人') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ displayText(item.category, '未分类') }}</text>
              <text class="metric-label">分类</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.contactPhone, '未维护') }}</text>
              <text class="metric-label">电话</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ linkUserText(item) }}</text>
              <text class="metric-label">关联账号</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">法定代表人</text>
              <text class="info-value">{{ displayText(item.legalRep) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">联系人</text>
              <text class="info-value">{{ displayText(item.contactName) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">邮箱</text>
              <text class="info-value">{{ displayText(item.contactEmail) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">信用代码</text>
              <text class="info-value">{{ displayText(item.creditCode) }}</text>
            </view>
          </view>

          <view v-if="hasText(item.addressText) || hasText(item.remark)" class="remark-box">
            <text>{{ displayText(item.addressText || item.remark) }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.linkUsername, '未关联账号') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">查看</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canChat" class="success-btn mini-btn" @click.stop="openChat(item)">对话</button>
              <button v-if="canRemove" class="danger-btn mini-btn" @click.stop="confirmRemove(item)">删除</button>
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
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchRemove">批量删除</button>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选加工方</text>
            <text class="popup-subtitle">按名称、分类和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">名称</text><uni-easyinput v-model="queryForm.name" placeholder="请输入名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">分类</text><uni-easyinput v-model="queryForm.category" placeholder="输入分类搜索" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusFilterOptions" selected-color="#2f7df6" />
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
            <text class="popup-title">{{ displayText(detail.name, '加工方详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.category, '未分类') }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.status)">
            <view class="overview-main">
              <text class="overview-title">{{ displayText(detail.name) }}</text>
              <text class="overview-desc">{{ displayText(detail.contactName || detail.legalRep, '未维护联系人') }} · {{ displayText(detail.contactPhone, '未维护电话') }}</text>
            </view>
          </view>
          <view class="detail-grid">
            <view class="detail-item"><text>名称</text><text>{{ displayText(detail.name) }}</text></view>
            <view class="detail-item"><text>分类</text><text>{{ displayText(detail.category) }}</text></view>
            <view class="detail-item"><text>法定代表人</text><text>{{ displayText(detail.legalRep) }}</text></view>
            <view class="detail-item"><text>联系人</text><text>{{ displayText(detail.contactName) }}</text></view>
            <view class="detail-item"><text>电话</text><text>{{ displayText(detail.contactPhone) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item wide"><text>邮箱</text><text>{{ displayText(detail.contactEmail) }}</text></view>
            <view class="detail-item wide"><text>信用代码</text><text>{{ displayText(detail.creditCode) }}</text></view>
            <view class="detail-item wide"><text>地址</text><text>{{ displayText(detail.addressText) }}</text></view>
            <view class="detail-item"><text>合同额度</text><text>{{ moneyText(detail.contractAmount) }}</text></view>
            <view class="detail-item"><text>参考单价</text><text>{{ moneyText(detail.basePrice) }}</text></view>
            <view class="detail-item"><text>合同开始</text><text>{{ displayText(detail.contractStart) }}</text></view>
            <view class="detail-item"><text>合同结束</text><text>{{ displayText(detail.contractEnd) }}</text></view>
            <view class="detail-item wide"><text>关联账号</text><text>{{ linkUserText(detail) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark, '暂无备注') }}</text></view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-soft-btn action-btn" @click="editFromDetail">编辑</button>
          <button v-if="canChat" class="success-btn action-btn" @click="chatFromDetail">对话</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">名称和状态为必填，分类可用“/”分隔多个能力类别</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block"><text class="label required">名称</text><uni-easyinput v-model="form.name" placeholder="请输入加工方名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">分类</text><uni-easyinput v-model="form.category" placeholder="如 快丝/中丝/慢丝" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block">
            <text class="label required">状态</text>
            <uni-data-checkbox v-model="form.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
          </view>

          <view class="form-section-title">联系信息</view>
          <view class="field-grid">
            <view class="field-block"><text class="label">法定代表人</text><uni-easyinput v-model="form.legalRep" placeholder="合同乙方法定代表人" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">联系人</text><uni-easyinput v-model="form.contactName" placeholder="日常联系人" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">联系电话</text><uni-easyinput v-model="form.contactPhone" placeholder="联系电话" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">联系邮箱</text><uni-easyinput v-model="form.contactEmail" placeholder="合同发送收件邮箱" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-block"><text class="label">统一社会信用代码</text><uni-easyinput v-model="form.creditCode" maxlength="18" placeholder="18位统一社会信用代码" :input-border="false" :styles="inputStyles" /></view>

          <view class="form-section-title">地址信息</view>
          <view class="field-grid">
            <view class="field-block"><text class="label">省</text><uni-easyinput v-model="form.province" placeholder="省" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">市</text><uni-easyinput v-model="form.city" placeholder="市" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">区县</text><uni-easyinput v-model="form.district" placeholder="区县" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">详细地址</text><uni-easyinput v-model="form.address" placeholder="街道、门牌号等" :input-border="false" :styles="inputStyles" /></view>
          </view>

          <view class="form-section-title">合同信息</view>
          <view class="field-grid">
            <view class="field-block"><text class="label">框架合同额度</text><uni-easyinput v-model="form.contractAmount" type="digit" placeholder="元" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">参考单价</text><uni-easyinput v-model="form.basePrice" type="digit" placeholder="元" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">合同开始日期</text><uni-datetime-picker v-model="form.contractStart" type="date" :clear-icon="true" /></view>
            <view class="field-block"><text class="label">合同结束日期</text><uni-datetime-picker v-model="form.contractEnd" type="date" :clear-icon="true" /></view>
          </view>

          <view v-if="!editingId" class="field-block">
            <text class="label">发送合同</text>
            <uni-data-checkbox v-model="form.sendContract" mode="button" :localdata="yesNoOptions" selected-color="#2f7df6" />
          </view>

          <view class="form-section-title">登录账号</view>
          <view class="field-grid">
            <view class="field-block"><text class="label">登录账号</text><uni-easyinput v-model="form.linkUsername" :disabled="Boolean(form.userId)" placeholder="如 qd_hexing，留空不创建" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">登录密码</text><uni-easyinput v-model="form.linkPassword" :disabled="Boolean(form.userId)" placeholder="默认 admin123" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" /></view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitForm">{{ submitting ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { entrustSupplierApi } from '../api/entrust/supplier'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission, hasAnyRole } from '../router/guard'

const PAGE_SIZE = 20
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const supplierRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const selectedIds = ref([])
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const submitting = ref(false)
const editingId = ref(null)
const detail = ref({})
const toast = useToast()

const queryForm = reactive({ name: '', category: '', status: '' })
const form = reactive(defaultForm())

const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const statusOptions = [{ text: '启用', value: 'active' }, { text: '停用', value: 'disabled' }]
const statusFilterOptions = [{ text: '全部', value: '' }, ...statusOptions]
const yesNoOptions = [{ text: '否', value: false }, { text: '是', value: true }]

const canAdd = computed(() => hasAnyPermission(['entrust:supplier:add']))
const canEdit = computed(() => hasAnyPermission(['entrust:supplier:edit']))
const canRemove = computed(() => hasAnyPermission(['entrust:supplier:remove']))
const canChat = computed(() => !hasAnyRole(['processor']) && hasAnyPermission(['entrust:chat:list', 'entrust:chat:send', 'entrust:supplier:list']))
const formTitle = computed(() => editingId.value ? '编辑加工方' : '新增加工方')
const selectableRows = computed(() => rows.value.filter((item) => item?.id))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(item.id)))
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) count += 1 })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 家加工方`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)

function defaultForm() {
  return {
    id: undefined,
    name: '',
    supplierType: 'processor',
    category: '',
    province: '',
    city: '',
    district: '',
    address: '',
    legalRep: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    creditCode: '',
    basePrice: '',
    contractAmount: '',
    contractStart: '',
    contractEnd: '',
    status: 'active',
    remark: '',
    linkUsername: '',
    linkPassword: '',
    sendContract: false,
    userId: undefined,
  }
}
function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function pick(row, keys, fallback = '') {
  for (const key of keys) {
    if (row?.[key] !== undefined && row?.[key] !== null) return row[key]
  }
  return fallback
}
function normalizeSupplier(row = {}) {
  const province = pick(row, ['province'])
  const city = pick(row, ['city'])
  const district = pick(row, ['district'])
  const address = pick(row, ['address'])
  const addressText = [province, city, district, address].map(trimText).filter(Boolean).join(' ')
  return {
    ...row,
    id: pick(row, ['id', 'supplierId', 'supplier_id']),
    name: pick(row, ['name', 'supplierName', 'supplier_name']),
    supplierType: pick(row, ['supplierType', 'supplier_type'], 'processor'),
    category: pick(row, ['category']),
    province,
    city,
    district,
    address,
    addressText,
    legalRep: pick(row, ['legalRep', 'legal_rep']),
    contactName: pick(row, ['contactName', 'contact_name']),
    contactPhone: pick(row, ['contactPhone', 'contact_phone']),
    contactEmail: pick(row, ['contactEmail', 'contact_email']),
    creditCode: pick(row, ['creditCode', 'credit_code']),
    basePrice: pick(row, ['basePrice', 'base_price']),
    contractAmount: pick(row, ['contractAmount', 'contract_amount']),
    contractStart: pick(row, ['contractStart', 'contract_start']),
    contractEnd: pick(row, ['contractEnd', 'contract_end']),
    status: pick(row, ['status'], 'active'),
    remark: pick(row, ['remark']),
    linkUsername: pick(row, ['linkUsername', 'link_username']),
    linkPassword: pick(row, ['linkPassword', 'link_password']),
    sendContract: Boolean(pick(row, ['sendContract', 'send_contract'], false)),
    userId: pick(row, ['userId', 'user_id']),
  }
}
function rowKey(item, index) { return item.id || item.name || String(index) }
function sameId(left, right) { return String(left) === String(right) }
function hasSelectedId(id) { return selectedIds.value.some((item) => sameId(item, id)) }
function isSelected(item = {}) { return hasSelectedId(item.id) }
function toggleSelection(item = {}) {
  if (!item.id) return
  selectedIds.value = isSelected(item) ? selectedIds.value.filter((id) => !sameId(id, item.id)) : [...selectedIds.value, item.id]
}
function toggleSelectAll() {
  const ids = selectableRows.value.map((item) => item.id)
  selectedIds.value = allSelected.value
    ? selectedIds.value.filter((id) => !ids.some((target) => sameId(target, id)))
    : Array.from(new Set([...selectedIds.value, ...ids]))
}
function clearSelection() { selectedIds.value = [] }
function buildQuery(pageNo, pageSize) {
  const query = { page_num: pageNo, page_size: pageSize, pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) query.name = text
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) query[key] = queryForm[key] })
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await entrustSupplierApi.list(buildQuery(pageNo, pageSize))
    const code = response?.code ?? API_CODE_SUCCESS
    if (code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response?.message || response?.msg || '加载加工方列表失败')
      toast.showErrorToast(response?.message || response?.msg || '加载加工方列表失败')
      return
    }
    const pageRows = (Array.isArray(response?.rows) ? response.rows : []).map(normalizeSupplier)
    total.value = Number(response?.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载加工方列表失败')
    toast.showErrorToast(error?.message || '加载加工方列表失败')
  } finally {
    loading.value = false
  }
}
function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  selectedIds.value = selectedIds.value.filter((id) => list.some((item) => sameId(item.id, id)))
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) { paging.value.completeByNoMore(pageList, noMore); return }
  paging.value?.completeByTotal?.(pageList, totalCount)
}
function completePagingError(message) {
  rows.value = []
  total.value = 0
  supplierRows.value = []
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
  Object.assign(queryForm, { name: '', category: '', status: '' })
  closeFilter()
  refreshList()
}
function resetForm() { Object.assign(form, defaultForm()) }
async function openForm(row = null) {
  resetForm()
  editingId.value = row?.id || null
  if (row?.id) {
    try {
      const response = await entrustSupplierApi.detail(row.id)
      Object.assign(form, defaultForm(), normalizeSupplier(response?.data || row))
    } catch (error) {
      Object.assign(form, defaultForm(), normalizeSupplier(row))
      toast.showErrorToast(error?.message || '加载加工方详情失败')
    }
  }
  formPopup.value?.open?.('bottom')
}
function closeForm() { if (!submitting.value) formPopup.value?.close?.() }
function openDetail(row = {}) {
  detail.value = normalizeSupplier(row)
  detailPopup.value?.open?.('bottom')
}
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) { if (!event?.show) detail.value = {} }
function editFromDetail() {
  const row = detail.value
  closeDetail()
  openForm(row)
}
function chatFromDetail() {
  const row = detail.value
  closeDetail()
  openChat(row)
}
function validateForm() {
  if (!hasText(form.name)) { toast.showToast('请填写加工方名称'); return false }
  if (!hasText(form.status)) { toast.showToast('请选择状态'); return false }
  if (form.sendContract && !hasText(form.contactEmail)) { toast.showToast('发送合同时联系邮箱不能为空'); return false }
  return true
}
function toNumberOrUndefined(value) {
  return hasText(value) ? Number(value) : undefined
}
function buildPayload() {
  return {
    id: editingId.value || form.id,
    name: trimText(form.name),
    supplier_type: 'processor',
    category: trimText(form.category) || undefined,
    province: trimText(form.province) || undefined,
    city: trimText(form.city) || undefined,
    district: trimText(form.district) || undefined,
    address: trimText(form.address) || undefined,
    legal_rep: trimText(form.legalRep) || undefined,
    contact_name: trimText(form.contactName) || undefined,
    contact_phone: trimText(form.contactPhone) || undefined,
    contact_email: trimText(form.contactEmail) || undefined,
    credit_code: trimText(form.creditCode) || undefined,
    base_price: toNumberOrUndefined(form.basePrice),
    contract_amount: toNumberOrUndefined(form.contractAmount),
    contract_start: trimText(form.contractStart) || undefined,
    contract_end: trimText(form.contractEnd) || undefined,
    status: trimText(form.status) || 'active',
    remark: trimText(form.remark) || undefined,
    link_username: trimText(form.linkUsername) || undefined,
    link_password: trimText(form.linkPassword) || undefined,
    send_contract: Boolean(form.sendContract),
  }
}
async function submitForm() {
  if (!validateForm()) return
  submitting.value = true
  try {
    const payload = buildPayload()
    const response = editingId.value ? await entrustSupplierApi.update(editingId.value, payload) : await entrustSupplierApi.add(payload)
    const code = response?.code ?? API_CODE_SUCCESS
    if (code !== API_CODE_SUCCESS) { toast.showErrorToast(response?.message || response?.msg || '保存加工方失败'); return }
    toast.showSuccessToast(response?.msg || (editingId.value ? '加工方已修改' : '加工方已新增'))
    formPopup.value?.close?.()
    refreshList()
  } catch (error) {
    toast.showErrorToast(error?.message || '保存加工方失败')
  } finally {
    submitting.value = false
  }
}
function confirmRemove(row = {}) {
  removeByIds([row.id], `确认删除“${displayText(row.name, '该加工方')}”？`)
}
function confirmBatchRemove() {
  removeByIds(selectedIds.value.slice(), `确认删除选中的 ${selectedIds.value.length} 家加工方？`)
}
function removeByIds(ids, content) {
  const idList = (Array.isArray(ids) ? ids : [ids]).filter(Boolean)
  if (!idList.length) return
  uni.showModal({
    title: '删除加工方',
    content,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      try {
        for (const id of idList) {
          const response = await entrustSupplierApi.remove(id)
          const code = response?.code ?? API_CODE_SUCCESS
          if (code !== API_CODE_SUCCESS) {
            toast.showErrorToast(response?.message || response?.msg || '删除加工方失败')
            return
          }
        }
        toast.showSuccessToast('加工方已删除')
        clearSelection()
        refreshList()
      } catch (error) {
        toast.showErrorToast(error?.message || '删除加工方失败')
      }
    },
  })
}
function openChat(row = {}) {
  if (!row?.id) return
  uni.navigateTo({ url: `/pages/purchase/aiConversation/index?supplier_id=${encodeURIComponent(row.id)}&supplierName=${encodeURIComponent(row.name || '')}` })
}
function statusText(value) {
  if (value === 'active') return '启用'
  if (value === 'disabled' || value === 'inactive') return '停用'
  return displayText(value)
}
function statusClass(value) { return value === 'active' ? 'status-pill status-success' : 'status-pill status-warning' }
function overviewClass(value) { return value === 'active' ? 'overview-card status-success' : 'overview-card status-warning' }
function linkUserText(row = {}) { return displayText(row.linkUsername, '未关联') }
function moneyText(value) {
  if (!hasText(value)) return '-'
  const amount = Number(value)
  return Number.isFinite(amount) ? `¥${amount.toFixed(2)}` : displayText(value)
}

onLoad(async () => {
  initialized.value = await authGuard(['entrust:supplier:list'])
  if (initialized.value) refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.supplier-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.supplier-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.supplier-head,.metric-grid,.info-grid,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head,.overview-card,.batch-bar { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.success-btn,.danger-btn,.select-all-btn,.select-dot,.batch-btn,.add-fab,.picker-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.select-all-btn { min-width:132rpx; height:68rpx; padding:0 18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:24rpx; font-weight:900; box-sizing:border-box; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.supplier-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.supplier-card { padding:22rpx; }
.supplier-head { align-items:center; gap:12rpx; }
.select-dot { flex-shrink:0; width:42rpx; height:42rpx; min-height:0; border-radius:50%; background:#fff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-dot.active { background:#2563eb; border-color:#2563eb; }
.type-badge { flex-shrink:0; width:58rpx; height:58rpx; border-radius:18rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.supplier-title,.popup-title,.empty-title,.overview-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.supplier-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex-shrink:0; max-width:120rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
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
.remark-box { margin-top:16rpx; padding:14rpx 16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; color:#475569; font-size:23rpx; line-height:1.45; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.success-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.success-btn { background:#ecfdf5; color:#16a34a; border:2rpx solid #bbf7d0; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.add-fab { position:fixed; right:32rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; min-width:144rpx; height:78rpx; padding:0 24rpx; border-radius:999rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 34rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:26rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; align-items:center; gap:14rpx; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); box-sizing:border-box; }
.batch-bar text { flex:1; min-width:0; font-size:25rpx; font-weight:900; }
.batch-btn { min-width:112rpx; height:58rpx; border-radius:16rpx; font-size:23rpx; font-weight:900; color:#fff; }
.batch-btn.ghost { background:rgba(255,255,255,.14); }
.batch-btn.danger { background:#dc2626; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#dc2626; }
.picker-btn { width:100%; min-height:72rpx; padding:0 20rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#0f172a; font-size:25rpx; text-align:left; box-sizing:border-box; display:flex; align-items:center; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel,.form-panel { min-height:72vh; }
.detail-scroll,.form-scroll { max-height:66vh; }
.form-section-title { margin-top:26rpx; padding-top:20rpx; border-top:2rpx solid #eef2f7; color:#0f172a; font-size:27rpx; font-weight:900; }
.overview-card { padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; align-items:center; }
.overview-title { font-size:31rpx; line-height:1.25; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
