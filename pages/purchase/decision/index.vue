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
      :hide-empty-view="true"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">采购决策</text>
              <text class="page-subtitle">查看拆单组决策状态、供应商、交期和定价结果</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>决策组</text>
            </view>
          </view>
          <uni-search-bar
            v-model="moldNo"
            class="search-bar"
            radius="18"
            placeholder="搜索模具号"
            cancel-button="none"
            bg-color="#ffffff"
            @confirm="refreshList"
            @clear="refreshList"
          />
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="state-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无采购决策组</text>
        <text class="empty-desc">请调整搜索条件或下拉刷新</text>
      </view>

      <view v-else class="decision-list">
        <view v-for="(item, index) in rows" :key="item.groupId || index" class="decision-card" @click="openDetail(item)">
          <view class="card-head">
            <view class="card-main">
              <text class="card-title">{{ display(item.groupNo, '未编号决策组') }}</text>
              <text class="card-subtitle">{{ display(item.requestNo) }} · 模具 {{ display(item.moldNo) }}</text>
            </view>
            <view :class="statusClass(item.groupStatus)">
              <text>{{ display(item.decisionStatusLabel, '待决策') }}</text>
            </view>
          </view>
          <view class="supplier-line">
            <uni-icons type="person" size="17" color="#64748b" />
            <text>{{ display(item.supplierName, '尚未确定供应商') }}</text>
          </view>
          <view class="metric-grid">
            <view><text>{{ money(item.totalAmount) }}</text><text>测算金额</text></view>
            <view><text>{{ money(item.finalConfirmedPrice) }}</text><text>最终价格</text></view>
            <view><text>{{ dateText(item.deliveryDate) }}</text><text>交付日期</text></view>
          </view>
          <view class="card-foot">
            <text>{{ item.canCreateOrder ? '可生成采购订单' : display(item.orderCreateBlockReason, '查看决策详情') }}</text>
            <uni-icons type="right" size="17" color="#2563eb" />
          </view>
        </view>
      </view>
      <view class="bottom-space" />
    </z-paging>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">采购决策详情</text>
            <text class="popup-subtitle">{{ display(detail.groupNo || activeRow.groupNo) }}</text>
          </view>
          <button class="close-btn" @click="detailPopup.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view v-if="detailLoading" class="loading-card"><uni-load-more status="loading" /></view>
        <scroll-view v-else scroll-y class="detail-scroll">
          <view class="overview-grid">
            <view><text>{{ display(detail.requestNo) }}</text><text>来源申请</text></view>
            <view><text>{{ display(detail.receiveSiteName) }}</text><text>收货点</text></view>
            <view><text>{{ number(detail.detailCount) }}</text><text>明细数</text></view>
            <view><text>{{ number(detail.totalQuantity) }}</text><text>总数量</text></view>
          </view>

          <view class="section-card">
            <text class="section-title">决策结果</text>
            <view class="info-row"><text>最终供应商</text><text>{{ display(detail.supplierName, '尚未确定') }}</text></view>
            <view class="info-row"><text>决策状态</text><text>{{ display(detail.decisionStatusLabel, '待决策') }}</text></view>
            <view class="info-row"><text>交付时间</text><text>{{ dateTime(detail.deliveryDate) }}</text></view>
            <view class="info-row"><text>测算金额</text><text>{{ money(detail.totalAmount) }}</text></view>
            <view class="info-row"><text>最终价格</text><text>{{ money(detail.finalConfirmedPrice) }}</text></view>
          </view>

          <view class="section-card">
            <text class="section-title">候选供应商</text>
            <view v-if="!candidates.length" class="inline-empty">暂无候选供应商</view>
            <view v-for="candidate in candidates" :key="candidate.partnerId" class="candidate-row">
              <view><text class="candidate-name">{{ display(candidate.partnerName) }}</text><text class="candidate-meta">排序 {{ display(candidate.rankNo) }} · {{ display(candidate.quoteStatusLabel, '未询价') }}</text></view>
              <text class="candidate-price">{{ money(candidate.price) }}</text>
            </view>
          </view>

          <view class="section-card">
            <text class="section-title">组内明细</text>
            <view v-if="!details.length" class="inline-empty">暂无组内明细</view>
            <view v-for="item in details" :key="item.requestDetailId" class="material-row">
              <text class="material-name">{{ display(item.materialName) }}</text>
              <text class="material-meta">{{ display(item.materialNo) }} · {{ display(item.specification) }}</text>
              <view><text>数量 {{ number(item.groupQuantity) }}</text><text>总价 {{ money(item.totalPrice) }}</text></view>
            </view>
          </view>
          <view class="bottom-space" />
        </scroll-view>
        <view v-if="!detailLoading" class="detail-actions">
          <button v-if="canSendGroupInquiry(detail)" class="action-btn inquiry-btn" :disabled="inquirySending" @click="openInquiryPopup">发起询价</button>
          <button v-if="canSubmitHardwareQuote(detail)" class="action-btn approval-btn" :disabled="quoteSubmitting" @click="openQuoteApprovalPopup">{{ quoteApprovalActionLabel }}</button>
          <button v-else-if="isPriceApprovalPending()" class="action-btn approval-btn disabled-action" disabled>审批中（{{ display(quotePreview.assigneeName, '待分配') }}）</button>
        </view>
      </view>
    </uni-popup>
    <uni-popup ref="inquiryPopup" type="bottom" background-color="#ffffff">
      <view class="action-sheet">
        <view class="sheet-head"><view><text class="sheet-title">发起询价</text><text class="sheet-subtitle">报价截止时间只用于供应商提交报价</text></view><button class="close-btn" @click="inquiryPopup.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <view class="field-block"><text class="field-label">报价截止时间</text><input v-model="inquiryDeadline" class="field-input" type="datetime-local" /><text class="field-hint">截止时间必须晚于当前时间，不能使用要求交期代替。</text></view>
        <button class="primary-action" :disabled="inquirySending" @click="submitGroupInquiry">{{ inquirySending ? '发布中...' : '发起询价' }}</button>
      </view>
    </uni-popup>
    <uni-popup ref="quoteApprovalPopup" type="bottom" background-color="#ffffff">
      <view class="action-sheet quote-sheet">
        <view class="sheet-head"><view><text class="sheet-title">{{ quoteApprovalActionLabel }}</text><text class="sheet-subtitle">ERP 正式报价按含税口径展示</text></view><button class="close-btn" @click="quoteApprovalPopup.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <view class="quote-summary"><text>已报价 {{ quotePreview.quotedSupplierCount || 0 }} 家</text><text>明细 {{ quotePreview.detailCount || 0 }} 条</text></view>
        <view class="supplier-quotes"><view v-for="supplier in (quotePreview.suppliers || [])" :key="supplier.supplierId" class="supplier-quote-row"><text class="supplier-quote-name">{{ display(supplier.supplierName) }}</text><text>{{ money(supplier.totalAmount) }} · 交期 {{ dateText(supplier.deliveryDate) }}</text></view><text v-if="!(quotePreview.suppliers || []).length" class="inline-empty">暂无可提交的正式报价</text></view>
        <view class="field-block"><text class="field-label">审批人</text><picker :range="quoteApproverLabels" @change="onApproverChange"><view class="picker-input">{{ display(selectedApproverLabel, '请选择价格审批人') }}</view></picker></view>
        <view class="field-block"><text class="field-label">备注</text><textarea v-model="quoteRemark" class="remark-input" maxlength="500" placeholder="请输入报价说明" /></view>
        <button class="primary-action" :disabled="quoteSubmitting" @click="submitQuoteApproval">{{ quoteSubmitting ? '提交中...' : '提交报价审批' }}</button>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS, STORAGE_KEY_USER_INFO } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard } from '../router/guard'
import { resolveUserPermissionKeys } from '../../../utils/userRole'
import { purchaseDecisionApi } from '../api/purchase/decision'

const ACCESS_PERMISSIONS = ['purchase:workbench:list', 'ai:procurementConversation:purchaseUser']
const toast = useToast()
const paging = ref(null)
const detailPopup = ref(null)
const inquiryPopup = ref(null)
const quoteApprovalPopup = ref(null)
const rows = ref([])
const moldNo = ref('')
const total = ref(0)
const loaded = ref(false)
const detailLoading = ref(false)
const inquirySending = ref(false)
const quoteSubmitting = ref(false)
const inquiryDeadline = ref('')
const quoteRemark = ref('')
const selectedApproverId = ref(null)
const activeRow = reactive({})
const detail = reactive({})
const quotePreview = reactive({})
const candidates = computed(() => (detail.candidates || detail.supplierCandidates || []).map((item) => ({
  ...item,
  partnerId: item.partnerId ?? item.partner_id ?? item.supplierId ?? item.supplier_id,
  partnerName: item.partnerName ?? item.partner_name ?? item.supplierName ?? item.supplier_name,
  quoteStatus: item.quoteStatus ?? item.quote_status ?? item.inquiryStatus ?? item.inquiry_status,
  quoteStatusLabel: item.quoteStatusLabel ?? item.quote_status_label ?? item.inquiryStatusLabel ?? item.inquiry_status_label,
  price: item.price ?? item.totalAmount ?? item.total_amount,
})))
const details = computed(() => detail.details || [])
const quoteApprovers = computed(() => quotePreview.approvers || [])
const quoteApprovalActionLabel = computed(() => String(quotePreview.status || '').toLowerCase() === 'rejected' ? '重新提交报价审批' : '提交报价审批')
const quoteApproverLabels = computed(() => quoteApprovers.value.map((item) => `${display(item.nickName || item.userName)}${item.userName && item.nickName ? `（${item.userName}）` : ''}`))
const selectedApproverLabel = computed(() => {
  const item = quoteApprovers.value.find((approver) => String(approver.userId) === String(selectedApproverId.value))
  return item ? `${display(item.nickName || item.userName)}${item.userName && item.nickName ? `（${item.userName}）` : ''}` : ''
})

function display(value, fallback = '-') {
  const text = value == null ? '' : String(value).trim()
  return text || fallback
}

function number(value) {
  const valueNumber = Number(value || 0)
  return Number.isInteger(valueNumber) ? String(valueNumber) : valueNumber.toFixed(3).replace(/\.?0+$/, '')
}

function money(value) {
  if (value === null || value === undefined || value === '') return '-'
  const valueNumber = Number(value)
  return Number.isFinite(valueNumber) ? `¥${valueNumber.toFixed(2)}` : '-'
}

function dateText(value) {
  const text = display(value, '')
  return text ? text.replace('T', ' ').slice(0, 10) : '-'
}

function dateTime(value) {
  const text = display(value, '')
  return text ? text.replace('T', ' ').slice(0, 16) : '-'
}

function statusClass(status) {
  if (['completed', 'ordered', 'decision_completed'].includes(status)) return 'status-pill success'
  if (['pending_pricing', 'pending_confirmation'].includes(status)) return 'status-pill warning'
  return 'status-pill primary'
}

async function queryRows(pageNo, pageSize) {
  const response = await purchaseDecisionApi.listGroups({ moldNo: moldNo.value, pageNum: pageNo, pageSize })
  loaded.value = true
  if (response.code !== API_CODE_SUCCESS) {
    paging.value?.complete(false)
    toast.showErrorToast(response.message)
    return
  }
  const data = Array.isArray(response.data) ? response.data : (response.data?.rows || response.rows || [])
  total.value = Number(response.total ?? response.data?.total ?? data.length)
  paging.value?.complete(data)
}

function refreshList() {
  paging.value?.reload()
}

async function openDetail(row) {
  Object.assign(activeRow, row)
  Object.keys(detail).forEach((key) => delete detail[key])
  Object.keys(quotePreview).forEach((key) => delete quotePreview[key])
  detailLoading.value = true
  detailPopup.value?.open()
  const [response, previewResponse] = await Promise.all([
    purchaseDecisionApi.getDetail(row.groupId),
    purchaseDecisionApi.getQuoteApprovalPreview(row.groupId),
  ])
  detailLoading.value = false
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message)
    return
  }
  Object.assign(detail, response.data || {})
  if (previewResponse.code === API_CODE_SUCCESS) {
    Object.assign(quotePreview, normalizeQuoteApprovalPreview(previewResponse.data || {}))
  }
}

function normalizeQuoteApprovalPreview(source = {}) {
  return {
    groupId: Number(source.groupId ?? source.group_id ?? 0),
    status: source.status || 'unquoted',
    statusLabel: source.statusLabel ?? source.status_label ?? '',
    quotedSupplierCount: Number(source.quotedSupplierCount ?? source.quoted_supplier_count ?? 0),
    detailCount: Number(source.detailCount ?? source.detail_count ?? 0),
    canSubmitPriceApproval: Boolean(source.canSubmitPriceApproval ?? source.can_submit_price_approval),
    canConfirmDecision: Boolean(source.canConfirmDecision ?? source.can_confirm_decision),
    statusMessage: source.statusMessage ?? source.status_message ?? '',
    blockReason: source.blockReason ?? source.block_reason ?? '',
    assigneeName: source.assigneeName ?? source.assignee_name ?? '',
    approvers: (source.approvers || []).map((item) => ({
      userId: Number(item.userId ?? item.user_id ?? 0),
      userName: item.userName ?? item.user_name ?? '',
      nickName: item.nickName ?? item.nick_name ?? '',
    })),
    suppliers: (source.suppliers || []).map((item) => ({
      supplierId: Number(item.supplierId ?? item.supplier_id ?? 0),
      supplierName: item.supplierName ?? item.supplier_name ?? '',
      totalAmount: item.totalAmount ?? item.total_amount,
      deliveryDate: item.deliveryDate ?? item.delivery_date,
    })),
  }
}

function hasPermission(permission) {
  const user = uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}
  const permissions = resolveUserPermissionKeys(user)
  return permissions.includes('*:*:*') || permissions.includes(permission)
}

function isFinalized(status) {
  return ['completed', 'ordered', 'decision_completed', 'finalized'].includes(String(status || '').toLowerCase())
}

function isHardwareGroup(row = {}) {
  return String(row.bizType || row.biz_type || '').trim().toLowerCase().startsWith('hardware')
}

function canSendGroupInquiry(row = {}) {
  if (!row?.groupId || isFinalized(row.groupStatus)) return false
  return candidates.value.some((item) => !['quoted', 'late_quote'].includes(String(item.quoteStatus || '').toLowerCase()))
}

function isPriceApprovalPending() {
  return String(quotePreview.status || '').toLowerCase() === 'pending'
}

function canSubmitHardwareQuote(row = {}) {
  return isHardwareGroup(row)
    && hasPermission('purchase:decision:quoteApproval:submit')
    && !isFinalized(row.groupStatus)
    && Boolean(quotePreview.canSubmitPriceApproval)
}

function localDateTimeInput(date) {
  const value = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(value.getTime())) return ''
  const pad = (part) => String(part).padStart(2, '0')
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`
}

function openInquiryPopup() {
  inquiryDeadline.value = localDateTimeInput(new Date(Date.now() + 24 * 60 * 60 * 1000))
  inquiryPopup.value?.open()
}

async function submitGroupInquiry() {
  if (!detail.groupId) return
  const deadline = new Date(inquiryDeadline.value)
  if (!inquiryDeadline.value || Number.isNaN(deadline.getTime()) || deadline.getTime() <= Date.now()) {
    toast.showToast('请填写晚于当前时间的报价截止时间')
    return
  }
  inquirySending.value = true
  try {
    const response = await purchaseDecisionApi.sendGroupInquiry(detail.groupId, {
      quoteDeadline: inquiryDeadline.value.length === 16 ? `${inquiryDeadline.value}:00` : inquiryDeadline.value,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message)
      return
    }
    toast.showSuccessToast(response.message || '询价已发布给候选供应商')
    inquiryPopup.value?.close()
    refreshList()
    await openDetail({ ...activeRow })
  } finally {
    inquirySending.value = false
  }
}

async function openQuoteApprovalPopup() {
  const response = await purchaseDecisionApi.getQuoteApprovalPreview(detail.groupId)
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message)
    return
  }
  Object.keys(quotePreview).forEach((key) => delete quotePreview[key])
  Object.assign(quotePreview, normalizeQuoteApprovalPreview(response.data || {}))
  if (!quotePreview.canSubmitPriceApproval) {
    toast.showToast(quotePreview.blockReason || '当前状态不能提交价格审批')
    return
  }
  quoteRemark.value = detail.pricingRemark || detail.pricing_remark || ''
  selectedApproverId.value = null
  quoteApprovalPopup.value?.open()
}

function onApproverChange(event) {
  selectedApproverId.value = quoteApprovers.value[Number(event.detail?.value)]?.userId || null
}

async function submitQuoteApproval() {
  if (!detail.groupId) return
  if (!selectedApproverId.value) {
    toast.showToast('请选择价格审批人')
    return
  }
  quoteSubmitting.value = true
  try {
    const response = await purchaseDecisionApi.submitHardwareQuoteApproval(detail.groupId, {
      approverId: selectedApproverId.value,
      remark: quoteRemark.value,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message)
      return
    }
    toast.showSuccessToast(response.message || '报价已提交审批')
    quoteApprovalPopup.value?.close()
    refreshList()
    await openDetail({ ...activeRow })
  } finally {
    quoteSubmitting.value = false
  }
}

onLoad(() => {
  if (!authGuard(ACCESS_PERMISSIONS)) return
  setTimeout(refreshList, 0)
})
</script>

<style lang="scss" scoped>
.page { height: 100vh; background: #f4f7fb; color: #172033; }
.page-paging { height: 100%; }
.top-panel { padding: 24rpx 24rpx 10rpx; }
.summary-card { display: flex; align-items: center; justify-content: space-between; padding: 28rpx; background: #fff; border-radius: 16rpx; box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, .06); }
.summary-main { display: flex; flex-direction: column; min-width: 0; }
.page-title { font-size: 36rpx; font-weight: 700; }
.page-subtitle { margin-top: 8rpx; color: #64748b; font-size: 24rpx; }
.summary-badge { flex: 0 0 112rpx; height: 96rpx; margin-left: 20rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #fff7ed; border-radius: 12rpx; color: #c2410c; }
.summary-badge text:first-child { font-size: 34rpx; font-weight: 700; }
.summary-badge text:last-child { font-size: 21rpx; }
.search-bar { margin-top: 14rpx; }
.decision-list { padding: 6rpx 24rpx 0; }
.decision-card, .state-card { margin-bottom: 20rpx; padding: 26rpx; background: #fff; border-radius: 16rpx; box-shadow: 0 6rpx 20rpx rgba(15, 23, 42, .05); }
.card-head, .popup-head, .candidate-row { display: flex; justify-content: space-between; align-items: flex-start; }
.card-main { min-width: 0; display: flex; flex-direction: column; }
.card-title { font-size: 30rpx; font-weight: 700; }
.card-subtitle, .candidate-meta, .material-meta { margin-top: 8rpx; color: #64748b; font-size: 23rpx; }
.status-pill { flex-shrink: 0; margin-left: 16rpx; padding: 7rpx 14rpx; border-radius: 8rpx; font-size: 22rpx; background: #eff6ff; color: #2563eb; }
.status-pill.success { background: #ecfdf5; color: #16a34a; }
.status-pill.warning { background: #fff7ed; color: #d97706; }
.supplier-line { display: flex; align-items: center; gap: 8rpx; margin-top: 24rpx; color: #475569; font-size: 25rpx; }
.metric-grid, .overview-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12rpx; margin-top: 22rpx; }
.metric-grid view, .overview-grid view { min-width: 0; padding: 18rpx 10rpx; text-align: center; background: #f8fafc; border-radius: 10rpx; }
.metric-grid text, .overview-grid text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.metric-grid text:first-child, .overview-grid text:first-child { font-weight: 700; font-size: 25rpx; }
.metric-grid text:last-child, .overview-grid text:last-child { margin-top: 5rpx; color: #94a3b8; font-size: 21rpx; }
.card-foot { display: flex; justify-content: flex-end; align-items: center; gap: 6rpx; margin-top: 20rpx; color: #2563eb; font-size: 23rpx; }
.state-card { margin: 20rpx 24rpx; display: flex; flex-direction: column; align-items: center; color: #64748b; }
.empty-title { margin-top: 12rpx; font-weight: 600; }.empty-desc { margin-top: 8rpx; font-size: 23rpx; }
.detail-panel { height: 84vh; border-radius: 24rpx 24rpx 0 0; overflow: hidden; display:flex; flex-direction:column; }
.popup-head { padding: 26rpx 28rpx; border-bottom: 1rpx solid #e2e8f0; }
.popup-title, .popup-subtitle { display: block; }.popup-title { font-size: 32rpx; font-weight: 700; }.popup-subtitle { margin-top: 5rpx; color: #64748b; font-size: 23rpx; }
.close-btn { width: 64rpx; height: 64rpx; padding: 0; line-height: 64rpx; background: transparent; }.close-btn::after { border: 0; }
.detail-scroll { flex:1; min-height:0; height:auto; background: #f4f7fb; }
.overview-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 24rpx; }
.section-card { margin: 0 24rpx 20rpx; padding: 26rpx; background: #fff; border-radius: 14rpx; }
.section-title { display: block; margin-bottom: 16rpx; font-size: 28rpx; font-weight: 700; }
.info-row { display: flex; justify-content: space-between; gap: 24rpx; padding: 15rpx 0; border-bottom: 1rpx solid #f1f5f9; font-size: 24rpx; }.info-row text:first-child { color: #64748b; }.info-row text:last-child { text-align: right; }
.candidate-row { padding: 18rpx 0; border-bottom: 1rpx solid #f1f5f9; }.candidate-name { display: block; font-size: 25rpx; font-weight: 600; }.candidate-price { color: #d97706; font-weight: 700; }
.material-row { padding: 18rpx 0; border-bottom: 1rpx solid #f1f5f9; }.material-name, .material-meta { display: block; }.material-name { font-weight: 600; }.material-row view { display: flex; justify-content: space-between; margin-top: 12rpx; color: #475569; font-size: 23rpx; }
.inline-empty, .loading-card { padding: 34rpx 0; text-align: center; color: #94a3b8; font-size: 24rpx; }.bottom-space { height: 40rpx; }
.detail-actions { display:flex; gap:14rpx; padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:2rpx solid #eef2f7; background:#fff; }
.action-btn { flex:1; min-width:0; height:72rpx; margin:0; padding:0 16rpx; border-radius:8rpx; font-size:24rpx; }
.action-btn::after { border:0; }
.inquiry-btn { border:1rpx solid #f59e0b; background:#fff7ed; color:#b45309; }
.approval-btn { border:1rpx solid #2563eb; background:#2563eb; color:#fff; }
.disabled-action { border-color:#cbd5e1; background:#f1f5f9; color:#94a3b8; }
.action-sheet { padding:26rpx 28rpx calc(28rpx + env(safe-area-inset-bottom)); background:#fff; }
.sheet-head { display:flex; align-items:flex-start; justify-content:space-between; gap:18rpx; }
.sheet-head > view { flex:1; min-width:0; }
.sheet-title { display:block; font-size:30rpx; font-weight:700; }
.sheet-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; line-height:1.4; }
.field-block { margin-top:22rpx; }
.field-label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:600; }
.field-input, .picker-input, .remark-input { width:100%; box-sizing:border-box; border:1rpx solid #dbe3ef; border-radius:8rpx; background:#f8fafc; color:#172033; font-size:24rpx; }
.field-input, .picker-input { min-height:72rpx; padding:0 16rpx; line-height:72rpx; }
.remark-input { min-height:150rpx; padding:14rpx 16rpx; }
.field-hint { display:block; margin-top:8rpx; color:#94a3b8; font-size:20rpx; line-height:1.4; }
.primary-action { width:100%; height:72rpx; margin-top:26rpx; border:0; border-radius:8rpx; background:#2563eb; color:#fff; font-size:25rpx; }
.primary-action::after { border:0; }
.quote-summary { display:flex; justify-content:space-between; margin-top:20rpx; color:#475569; font-size:23rpx; }
.supplier-quotes { margin-top:14rpx; padding:14rpx 16rpx; border-radius:8rpx; background:#f8fafc; }
.supplier-quote-row { display:flex; justify-content:space-between; gap:12rpx; padding:12rpx 0; border-bottom:1rpx solid #e2e8f0; color:#64748b; font-size:21rpx; }
.supplier-quote-row:last-child { border-bottom:0; }
.supplier-quote-name { color:#172033; font-weight:600; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
