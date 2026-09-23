<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="pagingRows"
      class="page-paging"
      height="100vh"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多委外项目"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">项目管理</text>
              <text class="page-subtitle">同步电脑端委外管理项目，查看委外类型、模具号、决策状态、零件明细和候选加工商</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar v-model="keyword" class="search-bar" radius="18" placeholder="搜索模具号/项目编号/名称" cancel-button="none" bg-color="#ffffff" @confirm="handleSearch" @clear="handleSearch" />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>筛选</text>
            </button>
          </view>

          <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
            <view class="status-tabs-inner">
              <view v-for="item in quickStatusOptions" :key="item.value" :class="queryForm.status === item.value ? 'status-tab active' : 'status-tab'" @click="selectStatus(item.value)">
                <text>{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">委外项目列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder" size="34" color="#94a3b8" />
        <text class="empty-title">暂无委外项目</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="project-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="project-card" @click="openDetail(item)">
          <view class="project-head">
            <view :class="['project-icon', outsourceTypeClass(item.outsourceType)]"><text>{{ outsourceTypeShort(item.outsourceType) }}</text></view>
            <view class="project-main">
              <text class="project-title">{{ displayText(item.projectNo, '未维护项目编号') }}</text>
              <text class="project-subtitle">{{ displayText(item.name, '未命名项目') }}</text>
            </view>
            <view :class="statusClass(item)"><text>{{ statusText(item) }}</text></view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ outsourceTypeText(item.outsourceType) }}</text>
              <text class="metric-label">委外类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.drawingStatusText) }}</text>
              <text class="metric-label">图纸状态</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ moneyText(item.totalPrice) }}</text>
              <text class="metric-label">总价</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">模具号</text>
              <text class="info-value">{{ displayText(item.moldNos) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">需求发货</text>
              <text class="info-value">{{ dateText(item.requiredShipDate) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">创建时间</text>
              <text class="info-value">{{ dateText(item.createdAt) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.customer || item.remark, '点击查看项目详情') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canSubmit(item)" class="primary-soft-btn mini-btn" @click.stop="confirmSubmit(item)">决策</button>
              <button v-if="canDelete(item)" class="danger-soft-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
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
            <text class="popup-title">筛选委外项目</text>
            <text class="popup-subtitle">按类型、模具号和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="field-block"><text class="label">委外类型</text><uni-data-checkbox v-model="queryForm.outsource_type" mode="button" :localdata="outsourceTypeOptions" selected-color="#2f7df6" /></view>
        <view class="field-block"><text class="label">模具号</text><uni-easyinput v-model="queryForm.mold_no" placeholder="请输入模具号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" /></view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <template v-if="batchInquiryOpen">
          <view class="popup-head">
            <view>
              <text class="popup-title">批量询价</text>
              <text class="popup-subtitle">填写询价信息，并选择需要发送的加工方</text>
            </view>
            <button class="popup-close" @click="closeBatchInquiry"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
          </view>

          <scroll-view scroll-y class="inquiry-scroll">
            <view class="field-block">
              <text class="label required">询价标题</text>
              <uni-easyinput v-model="inquiryForm.title" placeholder="请输入询价标题" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label required">客户</text>
              <uni-easyinput v-model="inquiryForm.customerName" placeholder="我方公司名称" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">联系人</text>
              <uni-easyinput v-model="inquiryForm.customerContact" placeholder="请输入联系人" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">电话</text>
              <uni-easyinput v-model="inquiryForm.customerPhone" placeholder="请输入联系电话" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">询价日期</text>
              <uni-datetime-picker v-model="inquiryForm.inquiryDate" type="date" :clear-icon="false" />
            </view>
            <view class="field-block">
              <text class="label required">截止报价日期</text>
              <uni-datetime-picker v-model="inquiryForm.deadline" type="date" :clear-icon="false" />
            </view>
            <view class="field-block">
              <text class="label">要求交付日期</text>
              <uni-datetime-picker v-model="inquiryForm.deliveryDate" type="date" :clear-icon="true" />
            </view>
            <view class="field-block">
              <text class="label">备料情况</text>
              <uni-data-checkbox v-model="inquiryForm.materialPreparation" mode="button" :localdata="materialPreparationOptions" selected-color="#2f7df6" />
            </view>

            <view class="supplier-select-head">
              <view>
                <text class="label supplier-select-label">选择加工方</text>
                <text class="select-tip">已选 {{ selectedSupplierIds.length }} / {{ inquiryCandidates.length }} 家</text>
              </view>
              <button class="select-all-btn" @click="toggleAllSuppliers">{{ allCandidatesSelected ? '清空' : '全选' }}</button>
            </view>
            <view v-for="item in matchSuppliers" :key="`inquiry-${matchKey(item)}`" :class="['select-supplier-card', { disabled: !canSelectSupplier(item), selected: isSupplierSelected(item) }]" @click="toggleSupplier(item)">
              <view class="select-check">
                <uni-icons :type="isSupplierSelected(item) ? 'checkbox-filled' : 'circle'" size="22" :color="isSupplierSelected(item) ? '#2563eb' : '#94a3b8'" />
              </view>
              <view class="select-supplier-main">
                <text class="supplier-title">{{ displayText(item.supplierName) }}</text>
                <text class="supplier-subtitle">{{ displayText(item.contactName) }} · {{ displayText(item.contactPhone) }}</text>
              </view>
              <view :class="inquiryStatusClass(item.inquiryStatus)"><text>{{ inquiryStatusText(item.inquiryStatus) }}</text></view>
            </view>
          </scroll-view>

          <view class="inquiry-actions">
            <button class="ghost-btn action-btn" :disabled="inquirySubmitting" @click="closeBatchInquiry">取消</button>
            <button class="primary-btn action-btn" :disabled="inquirySubmitting || !selectedSupplierIds.length" @click="submitBatchInquiry">{{ inquirySubmitting ? '发送中...' : `发送询价（${selectedSupplierIds.length}）` }}</button>
          </view>
        </template>

        <template v-else>
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.projectNo, '项目详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.name) }} · {{ statusText(detail) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>

        <scroll-view scroll-x class="detail-tabs" :show-scrollbar="false">
          <view class="detail-tabs-inner">
            <view v-for="item in detailTabs" :key="item.value" :class="activeDetailTab === item.value ? 'detail-tab active' : 'detail-tab'" @click="switchDetailTab(item.value)">
              <text>{{ item.text }}</text>
            </view>
          </view>
        </scroll-view>

        <scroll-view scroll-y class="detail-scroll">
          <view v-if="activeDetailTab === 'base'" class="detail-grid">
            <view class="detail-item"><text>模具号</text><text>{{ displayText(detail.moldNos) }}</text></view>
            <view class="detail-item"><text>项目编号</text><text>{{ displayText(detail.projectNo) }}</text></view>
            <view class="detail-item"><text>项目名称</text><text>{{ displayText(detail.name) }}</text></view>
            <view class="detail-item"><text>委外类型</text><text>{{ outsourceTypeText(detail.outsourceType) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail) }}</text></view>
            <view class="detail-item"><text>图纸状态</text><text>{{ displayText(detail.drawingStatusText) }}</text></view>
            <view class="detail-item"><text>总价</text><text>{{ moneyText(detail.totalPrice) }}</text></view>
            <view class="detail-item"><text>需求发货</text><text>{{ dateText(detail.requiredShipDate) }}</text></view>
            <view class="detail-item"><text>需求收货</text><text>{{ dateText(detail.requiredReceiveDate) }}</text></view>
            <view class="detail-item wide"><text>创建时间</text><text>{{ dateTimeText(detail.createdAt) }}</text></view>
          </view>

          <view v-else-if="activeDetailTab === 'parts'" class="detail-list">
            <view class="detail-action-row">
          <button class="head-btn app-refresh-button" :disabled="partLoading" @click="refreshPartPrices"><uni-icons type="refreshempty" size="15" color="#334155" /><text>{{ partLoading ? '刷新中...' : '刷新成本核算价格' }}</text></button>
            </view>
            <view v-if="partLoading" class="loading-text">正在加载零件...</view>
            <view v-else-if="!parts.length" class="mini-empty">暂无零件明细</view>
            <template v-else>
              <view v-for="item in parts" :key="item.id || item.partNo" class="part-card">
                <view class="part-head">
                  <view class="part-main">
                    <text class="part-title">{{ displayText(item.partNo) }}</text>
                    <text class="part-subtitle">{{ displayText(item.partName) }} · {{ displayText(item.material) }}</text>
                  </view>
                  <view :class="item.costMatched ? 'status-pill success' : 'status-pill danger'"><text>{{ item.costMatched ? '有成本价' : '无成本价' }}</text></view>
                </view>
                <view class="part-info">
                  <text>数量 {{ displayText(item.qty) }}</text>
                  <text>尺寸 {{ dimText(item) }}</text>
                  <text>合计 {{ moneyText(item.totalAmount) }}</text>
                </view>
                <text class="part-process">{{ displayText(item.accountingProcessDisplay || item.processText, '未设置工艺') }}</text>
              </view>
            </template>
          </view>

          <view v-else class="detail-list">
            <view v-if="matchLoading" class="loading-text">正在加载候选加工商...</view>
            <view v-else-if="!matchSuppliers.length" class="mini-empty">暂无候选加工商</view>
            <template v-else>
              <view v-if="isOperationOutsource" class="operation-flow-tip">
                单工序委外由系统按匹配顺序逐家发送下单请求，不进入询价报价流程。
              </view>
              <view v-if="isOperationOutsource && dispatchSupplierName" class="operation-dispatch-tip">
                当前已发送给「{{ dispatchSupplierName }}」待接单
                <text v-if="dispatchProgressLabel">（{{ dispatchProgressLabel }}）</text>
              </view>
              <view v-if="isMoldFrameMatch" class="mold-frame-match-tip">
                <text>模架加工商</text>
                <text>{{ moldFrameMatchSummary }}</text>
              </view>
              <view v-if="!isOperationOutsource && noPriceSuppliers.length" class="detail-action-row">
                <button class="batch-inquiry-btn" @click="openBatchInquiry">
                  <uni-icons type="paperplane-filled" size="17" color="#ea580c" />
                  <text>批量询价（{{ noPriceSuppliers.length }}个无价格加工方）</text>
                </button>
              </view>
              <view v-for="item in matchSuppliers" :key="matchKey(item)" class="supplier-card">
                <view class="supplier-head">
                  <view>
                    <text class="supplier-title">{{ displayText(item.supplierName) }}</text>
                    <text class="supplier-subtitle">{{ displayText(item.contactName) }} · {{ displayText(item.contactPhone) }}</text>
                  </view>
                  <view :class="supplierStatusClass(item)"><text>{{ supplierStatusText(item) }}</text></view>
                </view>
                <view class="supplier-info">
                  <text>覆盖率 {{ coverageText(item.coverageRate) }}</text>
                  <text>参考价 {{ moneyText(item.referencePrice) }}</text>
                  <text>地区 {{ displayText(item.province || item.city) }}</text>
                </view>
                <text :class="isMoldFrameSupplier(item) ? 'part-process capability-pill' : 'part-process'">{{ supplierCapabilityText(item) }}</text>
              </view>
            </template>
          </view>
        </scroll-view>
        </template>
      </view>
    </uni-popup>
    <uni-popup ref="buyerQuotePopup" type="bottom" background-color="transparent" :is-mask-click="false">
      <OutsourceBuyerQuoteSheet
        v-if="activeBuyerQuote.inquiryId"
        :inquiry-id="activeBuyerQuote.inquiryId"
        :project-id="activeBuyerQuote.projectId"
        initial-mode="buyer_quote"
        @close="closeBuyerQuote"
        @completed="handleBuyerQuoteCompleted"
      />
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, ref, reactive } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { entrustProjectApi } from '@/api/entrust/project'
import { entrustInquiryApi } from '@/api/entrust/inquiry'
import { normalizeBuyerQuoteView } from '@/utils/entrustBuyerQuote'
import OutsourceBuyerQuoteSheet from '@/components/entrust/OutsourceBuyerQuoteSheet.vue'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const ACCESS_PERMISSIONS = ['entrust:project:list']
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const buyerQuotePopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const detail = ref({})
const parts = ref([])
const matchResult = ref({})
const partLoading = ref(false)
const matchLoading = ref(false)
const batchInquiryOpen = ref(false)
const activeBuyerQuote = ref({ inquiryId: null, projectId: null })
const inquirySubmitting = ref(false)
const selectedSupplierIds = ref([])
const activeDetailTab = ref('base')
const queryForm = reactive({ outsource_type: '', mold_no: '', status: '' })
const inquiryForm = reactive({
  title: '',
  customerName: '',
  customerContact: '',
  customerPhone: '',
  inquiryDate: '',
  deadline: '',
  deliveryDate: '',
  materialPreparation: 'our_side',
})

const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#e2e8f0', borderRadius: '14rpx', color: '#0f172a' }
const outsourceTypeOptions = [{ text: '全部', value: '' }, { text: '零件委外', value: 'part' }, { text: '工序委外', value: 'operation' }, { text: '模具委外', value: 'mold' }]
const statusOptions = [{ text: '全部', value: '' }, { text: '待决策', value: 'pending_decision' }, { text: '已确认', value: 'confirmed' }, { text: '进行中', value: 'in_progress' }, { text: '已完成', value: 'completed' }]
const materialPreparationOptions = [{ text: '我方备料', value: 'our_side' }, { text: '加工方备料', value: 'supplier' }]
const quickStatusOptions = statusOptions
const detailTabs = [{ text: '基础信息', value: 'base' }, { text: '零件', value: 'parts' }, { text: '候选加工商', value: 'match' }]
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个委外项目`)
const showEmpty = computed(() => loaded.value && !rows.value.length)
const matchSuppliers = computed(() => {
  const groups = matchResult.value?.groups || {}
  return ['A', 'B', 'C'].flatMap((group) => (groups[group] || []).map((item) => normalizeSupplier(item, group)))
})
const noPriceSuppliers = computed(() => matchSuppliers.value.filter((item) => !item.hasPrice))
const isOperationOutsource = computed(() => String(detail.value?.outsourceType || detail.value?.outsource_type || '').toLowerCase() === 'operation')
const isMoldFrameMatch = computed(() => String(matchResult.value?.match_mode ?? matchResult.value?.matchMode ?? '').toLowerCase() === 'mold_frame')
const moldFrameStats = computed(() => matchResult.value?.mold_frame_stats ?? matchResult.value?.moldFrameStats ?? {})
const moldFrameMatchSummary = computed(() => {
  const stats = moldFrameStats.value || {}
  const moldParts = Number(stats.mold_frame_parts ?? stats.moldFrameParts ?? 0)
  const totalParts = Number(stats.total_parts ?? stats.totalParts ?? 0)
  const ratio = Number(stats.ratio ?? 0)
  const ratioText = totalParts ? `${Math.round(ratio * 100)}%` : '0%'
  const totalSuppliers = matchResult.value?.total_active_suppliers ?? matchResult.value?.totalActiveSuppliers
  const matchedCount = matchResult.value?.matched_count ?? matchResult.value?.matchedCount ?? matchSuppliers.value.length
  const supplierText = totalSuppliers != null ? `共 ${matchedCount} 家，启用模架加工方 ${totalSuppliers} 家` : `共 ${matchedCount} 家`
  return `模架件 ${moldParts}/${totalParts}（${ratioText}），按模架加工商匹配，能力等同全加工零件；${supplierText}`
})
const dispatchSupplierName = computed(() => displayText(
  matchResult.value?.dispatch_supplier_name ?? matchResult.value?.dispatchSupplierName,
  ''
))
const dispatchProgressLabel = computed(() => displayText(
  matchResult.value?.dispatch_progress_label ?? matchResult.value?.dispatchProgressLabel,
  ''
))
const inquiryCandidates = computed(() => matchSuppliers.value.filter(canSelectSupplier))
const allCandidatesSelected = computed(() => inquiryCandidates.value.length > 0 && inquiryCandidates.value.every((item) => selectedSupplierIds.value.includes(item.id)))

function buildParams(pageNo, pageSize) {
  const word = String(keyword.value || '').trim()
  return { page_num: pageNo, page_size: pageSize, outsource_type: queryForm.outsource_type, mold_no: queryForm.mold_no || word, status: queryForm.status }
}
async function queryRows(pageNo, pageSize) {
  try {
    const res = await entrustProjectApi.list(buildParams(pageNo, pageSize))
    const list = normalizeRows(res)
    total.value = Number(res.total ?? res.data?.total ?? list.length)
    rows.value = pageNo === 1 ? list : rows.value.concat(list)
    loaded.value = true
    paging.value?.complete(list)
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载委外项目失败')
  }
}
function normalizeRows(res = {}) {
  const list = Array.isArray(res.rows) ? res.rows : Array.isArray(res.data?.rows) ? res.data.rows : Array.isArray(res.data) ? res.data : []
  return list.map(normalizeProject)
}
function normalizeProject(row = {}) {
  return {
    id: row.id ?? row.project_id,
    projectNo: row.project_no ?? row.projectNo,
    name: row.name ?? row.project_name ?? row.projectName,
    moldNos: row.mold_nos ?? row.moldNos,
    outsourceType: row.outsource_type ?? row.outsourceType ?? 'part',
    status: row.status,
    flowStatus: row.flow_status ?? row.flowStatus,
    flowStatusLabel: row.flow_status_label ?? row.flowStatusLabel,
    flowPhase: row.flow_phase ?? row.flowPhase,
    drawingStatus: row.drawing_status ?? row.drawingStatus,
    drawingStatusText: drawingStatusText(row.drawing_status ?? row.drawingStatus),
    createdAt: row.created_at ?? row.createdAt,
    totalPrice: row.total_price ?? row.totalPrice,
    requiredShipDate: row.required_ship_date ?? row.requiredShipDate,
    requiredReceiveDate: row.required_receive_date ?? row.requiredReceiveDate,
    customer: row.customer ?? row.customer_name,
    remark: row.remark
  }
}
function normalizePart(row = {}) {
  return {
    id: row.id,
    moldNo: row.mold_no,
    partNo: row.part_no,
    partName: row.part_name,
    material: row.material,
    qty: row.qty,
    lengthVal: row.length_val,
    widthVal: row.width_val,
    thicknessVal: row.thickness_val,
    costMatched: Boolean(row.cost_matched),
    unitPrice: row.unit_price,
    processingFee: row.processing_fee,
    heatTreatmentFee: row.heat_treatment_fee,
    totalAmount: row.total_amount,
    accountingProcessDisplay: row.accounting_process_display,
    processText: Array.isArray(row.process_method_ids) ? row.process_method_ids.join('、') : ''
  }
}
function normalizeSupplier(row = {}, group = '') {
  return {
    id: row.id ?? row.supplier_id,
    group,
    supplierName: row.supplier_name,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    inquiryStatus: row.inquiry_status,
    isCurrentDispatch: Boolean(row.is_current_dispatch ?? row.isCurrentDispatch),
    dispatchStatus: row.dispatch_status ?? row.dispatchStatus,
    dispatchStatusLabel: row.dispatch_status_label ?? row.dispatchStatusLabel,
    dispatchDeclineReason: row.dispatch_decline_reason ?? row.dispatchDeclineReason,
    hasPrice: Boolean(row.has_price),
    referencePrice: row.base_price ?? row.reference_price,
    coverageRate: row.coverage_ratio ?? row.coverage_rate,
    province: row.province,
    city: row.city,
    matchedProcesses: row.matched_processes || [],
    matchedCapability: row.matched_capability ?? row.matchedCapability,
    matchMode: row.match_mode ?? row.matchMode,
  }
}
function reload() { loaded.value = false; paging.value?.reload() }
function handleSearch() { reload() }
function selectStatus(value) { queryForm.status = value; reload() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open() }
function closeFilter() { filterPopup.value?.close() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event.show) }
function resetFilter() { Object.assign(queryForm, { outsource_type: '', mold_no: '', status: '' }); keyword.value = ''; closeFilter(); reload() }
function confirmFilter() { closeFilter(); reload() }
async function openDetail(row) {
  detail.value = row
  batchInquiryOpen.value = false
  activeDetailTab.value = 'base'
  parts.value = []
  matchResult.value = {}
  detailPopup.value?.open()
  loadParts(row.id)
  if (!['pending_decision', 'drafted'].includes(row.status)) loadMatch(row.id)
}
function closeDetail() {
  batchInquiryOpen.value = false
  detailPopup.value?.close()
}
function switchDetailTab(value) {
  activeDetailTab.value = value
  if (value === 'parts' && detail.value?.id && !parts.value.length) loadParts(detail.value.id)
  if (value === 'match' && detail.value?.id && !matchSuppliers.value.length) loadMatch(detail.value.id)
}
async function loadParts(projectId) {
  partLoading.value = true
  try {
    const res = await entrustProjectApi.listParts(projectId)
    const list = Array.isArray(res.data) ? res.data : Array.isArray(res.rows) ? res.rows : []
    parts.value = list.map(normalizePart)
  } catch (error) {
    toast.showErrorToast(error.message || '加载零件失败')
  } finally {
    partLoading.value = false
  }
}
async function loadMatch(projectId) {
  matchLoading.value = true
  try {
    const res = await entrustProjectApi.matchResult(projectId)
    matchResult.value = res.data || res || {}
  } catch (error) {
    matchResult.value = {}
  } finally {
    matchLoading.value = false
  }
}
function localDateText(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
function canSelectSupplier(item) {
  return !item.inquiryStatus || item.inquiryStatus === 'quoted' || item.inquiryStatus === 'declined'
}
async function openBatchInquiry() {
  if (isOperationOutsource.value) {
    toast.showToast('单工序委外由系统逐家发送下单请求，不进入询价流程')
    return
  }
  if (!['part', 'mold'].includes(String(detail.value?.outsourceType || '').toLowerCase())) {
    toast.showErrorToast('当前委外类型不支持采购填价询价')
    return
  }
  try {
    const response = await entrustInquiryApi.projectBuyerQuote(detail.value.id)
    if (response.code !== 200) throw new Error(response.message || '加载待发送询价单失败')
    const quoteView = normalizeBuyerQuoteView(response)
    if (!quoteView) throw new Error('当前项目没有待发送的询价单')
    activeBuyerQuote.value = { inquiryId: quoteView.inquiryId, projectId: quoteView.projectId || detail.value.id }
    buyerQuotePopup.value?.open?.('bottom')
  } catch (error) {
    toast.showErrorToast(error?.message || '打开采购填价失败')
  }
}
function closeBuyerQuote() { buyerQuotePopup.value?.close?.(); activeBuyerQuote.value = { inquiryId: null, projectId: null } }
async function handleBuyerQuoteCompleted(event = {}) {
  if (event.action !== 'inquiry_sent') return
  closeBuyerQuote()
  await loadMatch(detail.value.id)
}
function closeBatchInquiry() {
  if (inquirySubmitting.value) return
  batchInquiryOpen.value = false
  selectedSupplierIds.value = []
}
function isSupplierSelected(item) { return selectedSupplierIds.value.includes(item.id) }
function toggleSupplier(item) {
  if (!canSelectSupplier(item)) return
  selectedSupplierIds.value = isSupplierSelected(item)
    ? selectedSupplierIds.value.filter((id) => id !== item.id)
    : selectedSupplierIds.value.concat(item.id)
}
function toggleAllSuppliers() {
  selectedSupplierIds.value = allCandidatesSelected.value ? [] : inquiryCandidates.value.map((item) => item.id)
}
async function submitBatchInquiry() {
  if (isOperationOutsource.value) {
    toast.showErrorToast('单工序委外不能发送询价')
    return
  }
  const title = String(inquiryForm.title || '').trim()
  const customerName = String(inquiryForm.customerName || '').trim()
  const supplierIds = [...new Set(selectedSupplierIds.value)]
  if (!title) return toast.showErrorToast('请填写询价标题')
  if (!customerName) return toast.showErrorToast('请填写客户名称')
  if (!inquiryForm.deadline) return toast.showErrorToast('请选择截止报价日期')
  if (!supplierIds.length) return toast.showErrorToast('请至少选择一个加工方')
  inquirySubmitting.value = true
  try {
    const res = await entrustProjectApi.batchInquiry(detail.value.id, {
      title,
      customer_name: customerName,
      customer_contact: String(inquiryForm.customerContact || '').trim() || null,
      customer_phone: String(inquiryForm.customerPhone || '').trim() || null,
      inquiry_date: inquiryForm.inquiryDate || null,
      deadline: inquiryForm.deadline,
      delivery_date: inquiryForm.deliveryDate || null,
      material_preparation: inquiryForm.materialPreparation || 'our_side',
      supplier_ids: supplierIds,
    })
    const sentCount = Number(res.data?.supplier_count ?? supplierIds.length)
    const skippedCount = Array.isArray(res.data?.skipped_supplier_ids)
      ? res.data.skipped_supplier_ids.length
      : Math.max(0, supplierIds.length - sentCount)
    toast.showSuccessToast(sentCount > 0
      ? `已发送 ${sentCount} 个加工方${skippedCount ? `，跳过 ${skippedCount} 个` : ''}`
      : '所选加工方已有待回复询价，未重复发送')
    batchInquiryOpen.value = false
    selectedSupplierIds.value = []
    await loadMatch(detail.value.id)
  } catch (error) {
    toast.showErrorToast(error.message || '批量询价失败')
  } finally {
    inquirySubmitting.value = false
  }
}
async function refreshPartPrices() {
  if (!detail.value?.id) return
  partLoading.value = true
  try {
    await entrustProjectApi.refreshPartCost(detail.value.id)
    toast.showSuccessToast('刷新成功')
    await loadParts(detail.value.id)
  } catch (error) {
    toast.showErrorToast(error.message || '刷新失败')
  } finally {
    partLoading.value = false
  }
}
function confirmSubmit(row) {
  uni.showModal({
    title: '提交决策',
    content: `确认提交 ${displayText(row.projectNo, '该项目')} 进入决策吗？`,
    confirmColor: '#2563eb',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await entrustProjectApi.submit(row.id)
        toast.showSuccessToast('已提交决策')
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '提交失败')
      }
    }
  })
}
function confirmDelete(row) {
  uni.showModal({
    title: '删除项目',
    content: `确认删除 ${displayText(row.projectNo, '该项目')} 吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await entrustProjectApi.remove(row.id)
        toast.showSuccessToast('删除成功')
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '删除失败')
      }
    }
  })
}
function canSubmit(row) { return ['pending_decision', 'drafted'].includes(row.status) && hasAnyPermission(['entrust:project:submit', 'entrust:project:edit']) }
function canDelete() { return hasAnyPermission(['entrust:project:remove', 'entrust:project:list']) }
function outsourceTypeText(value) { return ({ part: '零件委外', operation: '工序委外', mold: '模具委外' })[value] || displayText(value) }
function outsourceTypeShort(value) { return value === 'operation' ? '序' : value === 'mold' ? '模' : '件' }
function outsourceTypeClass(value) { return value === 'operation' ? 'warning' : value === 'mold' ? 'success' : 'primary' }
function statusText(row = {}) {
  if (row.flowStatusLabel) return row.flowStatusLabel
  return ({ drafted: '待决策', pending_decision: '待决策', confirmed: '已确认', in_progress: '进行中', completed: '已完成', rejected: '已驳回' })[row.status] || displayText(row.status)
}
function statusClass(row = {}) {
  const label = statusText(row)
  if (label.startsWith('已发送待接单')) return 'status-pill warning'
  if (label === '待决策') return 'status-pill warning'
  if (['待匹配加工商', '待报价', '待接单', '待发送下单请求'].includes(label)) return 'status-pill warning'
  if (['待询价', '自动询价中'].includes(label)) return 'status-pill muted'
  if (['待采购填报价与区间', '待选加工商发询价', '待采购填成交价', '全部拒单，待人工处理'].includes(label)) return 'status-pill danger'
  if (label === '待下单') return 'status-pill primary'
  if (row.flowPhase === 'order') return 'status-pill success'
  if (row.status === 'completed' || row.status === 'confirmed') return 'status-pill success'
  if (row.status === 'rejected') return 'status-pill danger'
  return 'status-pill primary'
}
function drawingStatusText(value) { return ({ splitting: '拆图中', done: '已就绪', partial: '部分就绪', error: '拆图失败' })[value] || '未拆图' }
function inquiryStatusText(value) { return !value ? '未询价' : ({ awaiting_buyer_quote: '待采购填价后发送', sent: '已询价待回复', draft_quoted: '已询价待回复', quoted: '已报价', declined: '已拒绝' })[value] || value }
function inquiryStatusClass(value) { return value === 'quoted' ? 'status-pill success' : ['declined', 'awaiting_buyer_quote'].includes(value) ? 'status-pill danger' : value ? 'status-pill warning' : 'status-pill muted' }
function dispatchStatusText(item = {}) {
  if (item.isCurrentDispatch) return '当前待接单'
  if (item.dispatchStatusLabel) return item.dispatchStatusLabel
  return ({ pending_accept: '当前待接单', declined: '已拒单', timeout: '超时未响应', accepted: '已接单', passed: '已过号' })[item.dispatchStatus] || '未发送'
}
function dispatchStatusClass(item = {}) {
  if (item.isCurrentDispatch || item.dispatchStatus === 'pending_accept') return 'status-pill warning'
  if (item.dispatchStatus === 'accepted') return 'status-pill success'
  if (item.dispatchStatus === 'declined') return 'status-pill danger'
  if (['timeout', 'passed'].includes(item.dispatchStatus)) return 'status-pill muted'
  if (item.dispatchStatus === 'queued') return 'status-pill primary'
  return 'status-pill muted'
}
function supplierStatusText(item = {}) { return isOperationOutsource.value ? dispatchStatusText(item) : inquiryStatusText(item.inquiryStatus) }
function supplierStatusClass(item = {}) { return isOperationOutsource.value ? dispatchStatusClass(item) : inquiryStatusClass(item.inquiryStatus) }
function isMoldFrameSupplier(item = {}) { return isMoldFrameMatch.value || String(item.matchMode || '').toLowerCase() === 'mold_frame' }
function supplierCapabilityText(item = {}) { return isMoldFrameSupplier(item) ? displayText(item.matchedCapability, '全加工零件') : processListText(item.matchedProcesses) }
function processListText(list = []) { return Array.isArray(list) && list.length ? list.map((item) => item.name || item).join('、') : '暂无匹配工艺' }
function coverageText(value) { const num = Number(value); return Number.isFinite(num) ? `${Math.round(num * 100)}%` : '-' }
function moneyText(value) { const num = Number(value); return Number.isFinite(num) ? `¥${num.toFixed(2)}` : '-' }
function dimText(item) { return [item.lengthVal, item.widthVal, item.thicknessVal].filter((v) => v !== null && v !== undefined && v !== '').join(' x ') || '-' }
function dateText(value) { return value ? String(value).slice(0, 10) : '-' }
function dateTimeText(value) { return value ? String(value).replace('T', ' ').slice(0, 16) : '-' }
function displayText(value, fallback = '-') { const text = value == null ? '' : String(value).trim(); return text || fallback }
function rowKey(item, index) { return item.id || item.projectNo || index }
function matchKey(item) { return `${item.group}-${item.id || item.supplierName}` }

onLoad(async (options = {}) => {
  initialized.value = await authGuard(ACCESS_PERMISSIONS)
  if (options.keyword) keyword.value = String(options.keyword)
  if (options.projectNo || options.project_no) keyword.value = String(options.projectNo || options.project_no)
  queryForm.outsource_type = String(options.outsource_type || options.outsourceType || '')
  queryForm.mold_no = String(options.mold_no || options.moldNo || '')
  if (initialized.value) reload()
})
onShow(() => {
  if (!initialized.value || !loaded.value) return
  reload()
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 0; box-sizing:border-box; }
.summary-card { min-height:170rpx; padding:28rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 12rpx 28rpx rgba(15,23,42,.05); display:flex; align-items:center; box-sizing:border-box; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:40rpx; font-weight:900; line-height:1.2; }
.page-subtitle { display:block; margin-top:12rpx; color:#64748b; font-size:25rpx; line-height:1.55; }
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#2563eb; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#2563eb; font-size:24rpx; font-weight:800; }
.query-toolbar { margin-top:22rpx; display:flex; align-items:center; }
.search-bar { flex:1; min-width:0; }
.filter-btn { height:82rpx; margin:0 0 0 12rpx; padding:0 22rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.filter-btn text { margin-left:8rpx; font-size:26rpx; font-weight:900; }
.filter-btn.active { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.status-tabs,.detail-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.status-tabs-inner,.detail-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.status-tab,.detail-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.status-tab.active,.detail-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.status-tab text,.detail-tab text { font-size:25rpx; font-weight:900; line-height:1; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.project-list { padding:18rpx 24rpx 0; }
.project-card,.part-card,.supplier-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.project-head,.part-head,.supplier-head { display:flex; align-items:center; justify-content:space-between; }
.project-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.project-icon text { font-size:25rpx; font-weight:900; }
.project-icon.primary { background:#eff6ff; color:#2563eb; }
.project-icon.warning { background:#fff7ed; color:#ea580c; }
.project-icon.success { background:#f0fdf4; color:#16a34a; }
.project-main,.part-main { flex:1; min-width:0; }
.project-title,.part-title,.supplier-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.project-subtitle,.part-subtitle,.supplier-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { min-width:86rpx; height:48rpx; margin-left:12rpx; padding:0 14rpx; border-radius:24rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; border:2rpx solid #e2e8f0; background:#f8fafc; color:#64748b; }
.status-pill.primary { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.status-pill.success { border-color:#bbf7d0; background:#f0fdf4; color:#16a34a; }
.status-pill.warning { border-color:#fed7aa; background:#fff7ed; color:#ea580c; }
.status-pill.danger { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.status-pill.muted { color:#64748b; }
.status-pill text { font-size:22rpx; font-weight:900; }
.metric-grid,.info-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.metric-item,.info-item { min-height:104rpx; margin-right:10rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item:last-child,.info-item:last-child { margin-right:0; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label,.info-label { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.info-item { min-height:86rpx; }
.info-label { margin-top:0; font-size:21rpx; }
.info-value { display:block; margin-top:8rpx; color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { margin-top:18rpx; display:flex; align-items:center; justify-content:space-between; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-left:12rpx; display:flex; align-items:center; }
.mini-btn { min-width:82rpx; height:54rpx; margin:0 0 0 8rpx; padding:0 16rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.primary-soft-btn { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.danger-soft-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.primary-btn { border:0; background:#2563eb; color:#fff; }
.head-btn { height:58rpx; padding:0 18rpx; border-radius:18rpx; border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; font-size:24rpx; font-weight:900; line-height:58rpx; }
.state-card { margin:20rpx 24rpx; padding:40rpx 24rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.page-bottom-space { height:140rpx; }
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:12rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#ef4444; }
.filter-actions { margin-top:26rpx; display:flex; align-items:center; }
.action-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; }
.action-btn:first-child { margin-left:0; }
.detail-panel { height:86vh; display:flex; flex-direction:column; }
.detail-scroll { flex:1; min-height:0; margin-top:18rpx; }
.inquiry-scroll { flex:1; min-height:0; margin-top:12rpx; }
.detail-grid { display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-item { min-height:84rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.detail-item.wide { grid-column:1 / span 2; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:800; line-height:1.4; word-break:break-all; }
.detail-action-row { margin-bottom:16rpx; }
.batch-inquiry-btn { min-height:66rpx; margin:0; padding:0 20rpx; border-radius:14rpx; border:2rpx solid #fed7aa; background:#fff7ed; color:#ea580c; display:flex; align-items:center; justify-content:center; font-size:24rpx; font-weight:900; }
.batch-inquiry-btn text { margin-left:8rpx; }
.operation-flow-tip { margin:0 0 16rpx; padding:18rpx; border-radius:14rpx; border:2rpx solid #bfdbfe; background:#eff6ff; color:#1d4ed8; font-size:23rpx; line-height:1.55; }
.operation-dispatch-tip { margin:0 0 16rpx; padding:18rpx; border-radius:14rpx; border:2rpx solid #bbf7d0; background:#f0fdf4; color:#16a34a; font-size:23rpx; font-weight:800; line-height:1.55; }
.mold-frame-match-tip { margin:0 0 16rpx; padding:18rpx; border-radius:14rpx; border:2rpx solid #99f6e4; background:#f0fdfa; display:grid; gap:6rpx; }
.mold-frame-match-tip text:first-child { color:#0f766e; font-size:24rpx; font-weight:900; }
.mold-frame-match-tip text:last-child { color:#115e59; font-size:22rpx; line-height:1.45; }
.capability-pill { display:inline-flex; width:auto; max-width:100%; padding:6rpx 12rpx; border-radius:999rpx; background:#ecfdf5; color:#047857; font-size:22rpx; font-weight:900; }
.supplier-select-head { margin:28rpx 0 14rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.supplier-select-label { margin-bottom:4rpx; }
.select-tip { color:#64748b; font-size:22rpx; }
.select-all-btn { height:54rpx; margin:0; padding:0 20rpx; border-radius:16rpx; border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; font-size:23rpx; font-weight:900; line-height:50rpx; }
.select-supplier-card { min-height:106rpx; margin-bottom:14rpx; padding:18rpx; border-radius:16rpx; border:2rpx solid #dbe5f1; background:#fff; display:flex; align-items:center; box-sizing:border-box; }
.select-supplier-card.selected { border-color:#93c5fd; background:#eff6ff; }
.select-supplier-card.disabled { opacity:.55; }
.select-check { width:48rpx; flex-shrink:0; }
.select-supplier-main { flex:1; min-width:0; }
.inquiry-actions { padding-top:18rpx; border-top:2rpx solid #edf2f7; display:flex; align-items:center; }
.inquiry-actions button[disabled] { opacity:.5; }
.loading-text,.mini-empty { padding:40rpx 0; color:#94a3b8; font-size:25rpx; text-align:center; }
.part-info,.supplier-info { margin-top:14rpx; display:grid; grid-template-columns:repeat(3, 1fr); column-gap:12rpx; color:#64748b; font-size:22rpx; }
.part-process { display:block; margin-top:14rpx; color:#475569; font-size:23rpx; line-height:1.45; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
