<template>
  <view :class="['award-panel', { collector }]">
    <template v-if="!collector">
    <view class="award-panel-head">
      <view class="award-panel-title">
        <view class="award-icon">
          <uni-icons type="medal" size="18" color="#1d4ed8" />
        </view>
        <view>
          <text>定标工具</text>
          <text>{{ loading ? '正在读取待定标询价...' : rows.length ? `待定标 ${rows.length} 项` : '暂无待定标询价' }}</text>
        </view>
      </view>
      <button class="award-refresh app-refresh-button" :disabled="loading" @click="load">
        <uni-icons type="refreshempty" size="16" color="#475569" />
        <text>刷新</text>
      </button>
    </view>

    <view v-if="error" class="award-state error">{{ error }}</view>
    <view v-else-if="rows.length" class="award-group">
      <view class="award-group-head">
        <view>
          <text>待定标询价</text>
          <text>点击单据选择加工商并下单</text>
        </view>
        <text>{{ rows.length }} 项</text>
      </view>
      <view class="award-list">
        <button v-for="row in rows" :key="row.id" class="award-card" @click="openRow(row)">
          <text>{{ row.projectNo || row.projectName }}</text>
          <text>{{ row.inquiryTitle }}<template v-if="row.moldNos"> · {{ row.moldNos }}</template></text>
          <text>{{ row.quotedSupplierCount }} 家报价 · 最低 {{ lowestPrice(row) }}</text>
        </button>
      </view>
    </view>
    <view v-else class="award-state dashed">
      <text>{{ loading ? '正在读取 ERP 待定标询价...' : '暂无待定标任务' }}</text>
      <text>已有报价且尚未下单的询价会显示在这里。</text>
    </view>

    </template>

    <uni-popup ref="detailPopup" type="bottom" :is-mask-click="!submitting">
      <view v-if="activeRow" class="award-dialog">
        <view class="award-dialog-head">
          <view>
            <text>委外定标下单</text>
            <text>{{ activeRow.projectNo || activeRow.projectName }} · {{ activeRow.quotedSupplierCount }} 家已报价</text>
          </view>
          <button :disabled="submitting" @click="closeDialog">
            <uni-icons type="closeempty" size="22" color="#475569" />
          </button>
        </view>

        <scroll-view class="award-dialog-scroll" scroll-y>
          <view v-if="dialogError" class="dialog-state error">{{ dialogError }}</view>
          <view v-if="notice" class="dialog-state success">{{ notice }}</view>

          <view class="dialog-section">
            <view class="dialog-section-head">
              <text>报价加工商</text>
              <text>{{ activeRow.suppliers.length === 1 ? '仅一家报价，已默认选中' : '请选择一家加工商' }}</text>
            </view>
            <button
              v-for="supplier in activeRow.suppliers"
              :key="supplier.supplierId"
              :class="['supplier-option', { selected: selectedSupplierId === supplier.supplierId, delayed: deliveryNeedsReview(supplier) }]"
              :disabled="submitting"
              @click="selectSupplier(supplier)"
            >
              <view class="supplier-radio">{{ selectedSupplierId === supplier.supplierId ? '✓' : '' }}</view>
              <view class="supplier-copy">
                <text>{{ supplier.supplierName }}</text>
                <text>
                  报价总额 {{ formatPrice(supplier.unitPrice) }}
                  {{ supplier.taxIncluded === false ? '（不含税）' : '（含税）' }}
                </text>
                <text v-if="supplier.quoteDeliveryDate || supplier.requiredDeliveryDate">
                  承诺 {{ supplier.quoteDeliveryDate || '未填写' }}
                  <template v-if="supplier.requiredDeliveryDate"> · 要求 {{ supplier.requiredDeliveryDate }}</template>
                  <template v-if="deliveryNeedsReview(supplier)"> · 交期延后</template>
                </text>
                <text v-if="supplier.note">{{ supplier.note }}</text>
              </view>
            </button>
          </view>

          <view v-if="selectedSupplier" class="dialog-section">
            <view class="dialog-section-head">
              <text>采购明细</text>
              <text>{{ selectedSupplier.supplierName }} · 合计 {{ formatPrice(selectedSupplier.unitPrice) }}</text>
            </view>
            <view v-if="detailLines.length" class="detail-list">
              <view v-for="line in detailLines" :key="`${line.moldNo}:${line.partNo}`" class="detail-row">
                <view>
                  <text>{{ line.moldNo ? `${line.moldNo} / ` : '' }}{{ line.partNo }}</text>
                  <text>{{ line.partName || '—' }}<template v-if="line.processes"> · {{ line.processes }}</template></text>
                </view>
                <view>
                  <text>x{{ line.qty }}</text>
                  <text>{{ line.quoteMode === 'lump' ? '整单报价' : `${formatPrice(line.unitPrice)} / ${formatPrice(line.totalPrice)}` }}</text>
                </view>
              </view>
            </view>
            <view v-else class="dialog-state dashed">当前报价暂无零件明细。</view>
          </view>

          <view v-if="selectedSupplier && selectedDeliveryNeedsReview" class="delivery-warning">
            <text>承诺交期晚于我方要求</text>
            <text>
              承诺 {{ selectedSupplier.quoteDeliveryDate || '未填写' }}，要求
              {{ selectedSupplier.requiredDeliveryDate || '—' }}。定标即表示接受该交期。
            </text>
            <button :disabled="submitting || rejectBusy" @click="rejectDelayedDelivery">
              {{ rejectBusy ? '处理中...' : '不同意延期，要求重报' }}
            </button>
          </view>

          <view v-if="selectedSupplier" class="dialog-section approval-section">
            <view class="dialog-section-head">
              <text>审批流程</text>
              <text>{{ processName }}</text>
            </view>
            <view v-if="configLoading" class="dialog-state">正在读取审批人员...</view>
            <view v-else-if="configError" class="dialog-state error">{{ configError }}</view>
            <view v-else-if="approvalNodes.length" class="approval-list">
              <view v-for="node in approvalNodes" :key="nodeCode(node)" class="approval-node">
                <view>
                  <text>{{ nodeName(node) }}</text>
                  <text>{{ nodeSelectable(node) ? '请选择本次审批人员' : '由流程角色自动分配' }}</text>
                </view>
                <picker
                  v-if="nodeSelectable(node)"
                  mode="selector"
                  :range="candidateNames(node)"
                  :value="candidateIndex(node)"
                  :disabled="submitting || !candidateUsers(node).length"
                  @change="selectCandidate(node, $event)"
                >
                  <view :class="['approver-picker', { placeholder: !selectedCandidate(node) }]">
                    <text>{{ selectedCandidate(node)?.label || '请选择审批人' }}</text>
                    <text>{{ candidateMeta(selectedCandidate(node)) || '点击更换' }}</text>
                  </view>
                </picker>
                <view v-else class="auto-approver">系统自动匹配</view>
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="award-dialog-actions">
          <button :disabled="submitting" @click="closeDialog">取消</button>
          <button class="primary" :disabled="submitDisabled" @click="submitAward">
            {{ submitting ? '提交中...' : '定标下单' }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { API_CODE_SUCCESS } from '../../constants/app'
import { entrustInquiryApi } from '../../api/entrust/inquiry'
import {
  buildOutsourceAwardDetailLines,
  formatAwardPrice,
  normalizeOutsourceAwardRows,
  supplierDeliveryNeedsReview
} from '../../api/entrust/outsourceAward'

const props = defineProps({
  enabled: {
    type: Boolean,
    default: false
  },
  collector: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['completed', 'rows-change'])
const rows = ref([])
const loading = ref(false)
const error = ref('')
const detailPopup = ref(null)
const activeRow = ref(null)
const selectedSupplierId = ref(null)
const dialogError = ref('')
const notice = ref('')
const submitting = ref(false)
const rejectBusy = ref(false)
const configLoading = ref(false)
const configError = ref('')
const launchConfig = ref({})
const selectedApprovers = ref({})

const selectedSupplier = computed(() => {
  return activeRow.value?.suppliers?.find((item) => item.supplierId === selectedSupplierId.value) || null
})
const detailLines = computed(() => buildOutsourceAwardDetailLines(activeRow.value, selectedSupplier.value))
const selectedDeliveryNeedsReview = computed(() => supplierDeliveryNeedsReview(selectedSupplier.value))
const approvalNodes = computed(() => list(launchConfig.value.nodes)
  .filter((node) => text(node.nodeType || node.node_type) === 'approval')
  .sort((left, right) => Number(left.nodeOrder || left.node_order || 0) - Number(right.nodeOrder || right.node_order || 0)))
const processName = computed(() => {
  const process = record(launchConfig.value.process)
  return text(process.processName || process.process_name, '委外下单审批')
})
const submitDisabled = computed(() => (
  !props.enabled
  || !selectedSupplier.value
  || submitting.value
  || configLoading.value
  || Boolean(configError.value)
  || !approvalNodes.value.length
))

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function list(value) {
  return Array.isArray(value) ? value : []
}

function text(value, fallback = '') {
  const result = value === undefined || value === null ? '' : String(value).trim()
  return result || fallback
}

function responseMessage(response, fallback) {
  return text(response?.msg || response?.message, fallback)
}

function formatPrice(value) {
  return formatAwardPrice(value)
}

function lowestPrice(row) {
  const prices = list(row?.suppliers)
    .map((supplier) => Number(supplier.unitPrice))
    .filter(Number.isFinite)
    .sort((left, right) => left - right)
  return formatPrice(prices[0])
}

function deliveryNeedsReview(supplier) {
  return supplierDeliveryNeedsReview(supplier)
}

function unwrapLaunchConfig(response = {}) {
  let current = record(response)
  for (let index = 0; index < 4; index += 1) {
    if (Array.isArray(current.nodes)) return current
    current = record(current.data)
  }
  return {}
}

function nodeCode(node = {}) {
  return text(node.nodeCode || node.node_code)
}

function nodeName(node = {}) {
  return text(node.nodeName || node.node_name, '审批节点')
}

function candidateUsers(node = {}) {
  const users = []
  const seen = new Set()
  const addUser = (candidate = {}, roleName = '') => {
    const value = text(candidate.userId || candidate.user_id)
    if (!/^\d+$/.test(value) || seen.has(value)) return
    seen.add(value)
    users.push({
      value,
      label: text(candidate.nickName || candidate.nick_name || candidate.userName || candidate.user_name, value),
      roleName: text(roleName || candidate.roleName || candidate.role_name),
      deptName: text(candidate.deptName || candidate.dept_name),
      postNames: list(candidate.postNames || candidate.post_names).map((item) => text(item)).filter(Boolean)
    })
  }
  list(node.candidateUsers || node.candidate_users).forEach((candidate) => addUser(candidate))
  list(node.roles).forEach((role) => {
    const roleName = text(role.roleName || role.role_name)
    list(role.candidateUsers || role.candidate_users).forEach((candidate) => addUser(candidate, roleName))
  })
  return users
}

function nodeSelectable(node = {}) {
  const selectionMode = text(node.selectionMode || node.selection_mode, 'role_auto')
  const allowOverride = node.allowSubmitterOverride === true || node.allow_submitter_override === true
  const approverType = text(node.approverType || node.approver_type)
  return selectionMode === 'role_user_select'
    || ((allowOverride || approverType === 'role') && candidateUsers(node).length > 0)
}

function nodeRequiresUser(node = {}) {
  const selectionMode = text(node.selectionMode || node.selection_mode, 'role_auto')
  return selectionMode === 'role_user_select'
    || node.allowSubmitterOverride === true
    || node.allow_submitter_override === true
}

function candidateNames(node = {}) {
  return candidateUsers(node).map((candidate) => candidate.label)
}

function selectedCandidate(node = {}) {
  const selectedId = text(selectedApprovers.value[nodeCode(node)])
  return candidateUsers(node).find((candidate) => candidate.value === selectedId) || null
}

function candidateIndex(node = {}) {
  const candidates = candidateUsers(node)
  const selectedId = text(selectedApprovers.value[nodeCode(node)])
  return Math.max(candidates.findIndex((candidate) => candidate.value === selectedId), 0)
}

function candidateMeta(candidate) {
  if (!candidate) return ''
  return Array.from(new Set([candidate.deptName, ...candidate.postNames, candidate.roleName].filter(Boolean))).join(' / ')
}

function selectCandidate(node = {}, event = {}) {
  const candidate = candidateUsers(node)[Number(event.detail?.value || 0)]
  if (!candidate) return
  selectedApprovers.value = {
    ...selectedApprovers.value,
    [nodeCode(node)]: candidate.value
  }
  configError.value = ''
}

async function load() {
  if (!props.enabled || loading.value) {
    if (!props.enabled) {
      rows.value = []
      emit('rows-change', [])
    }
    return rows.value
  }
  loading.value = true
  error.value = ''
  try {
    const response = await entrustInquiryApi.pendingAwardList({ pageNum: 1, pageSize: 100 })
    if (Number(response.code) !== Number(API_CODE_SUCCESS)) {
      throw new Error(responseMessage(response, '加载待定标询价失败'))
    }
    rows.value = normalizeOutsourceAwardRows(response)
    emit('rows-change', rows.value)
    return rows.value
  } catch (loadError) {
    error.value = loadError?.message || '加载待定标询价失败'
    rows.value = []
    emit('rows-change', [])
    return []
  } finally {
    loading.value = false
  }
}

async function loadApprovalConfig() {
  configLoading.value = true
  configError.value = ''
  launchConfig.value = {}
  selectedApprovers.value = {}
  try {
    const response = await entrustInquiryApi.launchConfig('outsource_order_approval')
    if (Number(response.code) !== Number(API_CODE_SUCCESS)) {
      throw new Error(responseMessage(response, '审批流程配置读取失败'))
    }
    const config = unwrapLaunchConfig(response)
    const nodes = list(config.nodes).filter((node) => text(node.nodeType || node.node_type) === 'approval')
    if (!nodes.length) throw new Error('未读取到委外下单审批节点，请检查流程配置')
    launchConfig.value = config
    selectedApprovers.value = nodes.reduce((result, node) => {
      const firstCandidate = candidateUsers(node)[0]
      if (firstCandidate) result[nodeCode(node)] = firstCandidate.value
      return result
    }, {})
  } catch (loadError) {
    configError.value = loadError?.message || '审批流程配置读取失败'
  } finally {
    configLoading.value = false
  }
}

function openRow(row) {
  activeRow.value = row
  selectedSupplierId.value = row.suppliers.length === 1 ? row.suppliers[0].supplierId : null
  dialogError.value = ''
  notice.value = ''
  detailPopup.value?.open('bottom')
  loadApprovalConfig()
}

function closeDialog() {
  if (submitting.value || rejectBusy.value) return
  detailPopup.value?.close()
  activeRow.value = null
}

function selectSupplier(supplier) {
  if (submitting.value) return
  selectedSupplierId.value = supplier.supplierId
  dialogError.value = ''
  notice.value = ''
}

async function rejectDelayedDelivery() {
  const supplier = selectedSupplier.value
  if (!supplier?.quotationId || rejectBusy.value || submitting.value) return
  const modal = await new Promise((resolve) => {
    uni.showModal({
      title: '不同意延期交期',
      content: `将要求 ${supplier.supplierName} 重新回复交期，确认继续吗？`,
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false)
    })
  })
  if (!modal) return
  rejectBusy.value = true
  dialogError.value = ''
  try {
    const response = await entrustInquiryApi.reviewDelivery(supplier.quotationId, false)
    if (Number(response.code) !== Number(API_CODE_SUCCESS)) {
      throw new Error(responseMessage(response, '拒绝延期交期失败'))
    }
    uni.showToast({ title: '已要求加工商重报交期', icon: 'success' })
    detailPopup.value?.close()
    activeRow.value = null
    emit('completed')
  } catch (reviewError) {
    dialogError.value = reviewError?.message || '拒绝延期交期失败'
  } finally {
    rejectBusy.value = false
  }
}

async function submitAward() {
  const row = activeRow.value
  const supplier = selectedSupplier.value
  if (!row || !supplier?.quotationId || submitDisabled.value) return
  const missingNode = approvalNodes.value.find((node) => (
    nodeRequiresUser(node) && !selectedApprovers.value[nodeCode(node)]
  ))
  if (missingNode) {
    dialogError.value = `请先选择${nodeName(missingNode)}人员`
    return
  }
  const approverOverrides = approvalNodes.value
    .filter(nodeSelectable)
    .map((node) => ({
      nodeCode: nodeCode(node),
      userIds: [Number(selectedApprovers.value[nodeCode(node)])].filter(Number.isFinite),
      roleIds: []
    }))
  submitting.value = true
  dialogError.value = ''
  notice.value = ''
  try {
    if (supplierDeliveryNeedsReview(supplier)) {
      const reviewResponse = await entrustInquiryApi.reviewDelivery(supplier.quotationId, true)
      if (Number(reviewResponse.code) !== Number(API_CODE_SUCCESS)) {
        throw new Error(responseMessage(reviewResponse, '同意延期交期失败'))
      }
    }
    const response = await entrustInquiryApi.award(
      supplier.inquiryId ?? row.inquiryId,
      supplier.quotationId,
      approverOverrides,
      []
    )
    if (Number(response.code) !== Number(API_CODE_SUCCESS)) {
      throw new Error(responseMessage(response, '提交定标审批失败'))
    }
    notice.value = `已提交定标下单审批：${supplier.supplierName}`
    uni.showToast({ title: '定标审批已提交', icon: 'success' })
    detailPopup.value?.close()
    activeRow.value = null
    emit('completed')
  } catch (submitError) {
    dialogError.value = submitError?.message || '提交定标审批失败'
  } finally {
    submitting.value = false
  }
}

onMounted(load)
defineExpose({ load, openRow })
</script>

<style scoped>
.award-panel {
  margin-top: 20rpx;
  padding: 22rpx;
  border: 2rpx solid #93b4ff;
  border-radius: 18rpx;
  background: linear-gradient(180deg, #f4f8ff 0%, #ffffff 100%);
  box-shadow: 0 10rpx 28rpx rgba(37, 99, 235, 0.08);
}
.award-panel.collector {
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.award-panel-head,
.award-panel-title,
.award-group-head,
.award-dialog-head,
.dialog-section-head,
.approval-node,
.award-dialog-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.award-panel-title {
  justify-content: flex-start;
}

.award-panel-title > view:last-child,
.award-group-head > view,
.award-dialog-head > view,
.dialog-section-head {
  min-width: 0;
}

.award-panel-title text,
.award-group-head text,
.award-dialog-head text,
.dialog-section-head text {
  display: block;
}

.award-panel-title text:first-child,
.award-group-head text:first-child,
.award-dialog-head text:first-child,
.dialog-section-head text:first-child {
  color: #0f172a;
  font-size: 28rpx;
  font-weight: 700;
}

.award-panel-title text:last-child,
.award-group-head view text:last-child,
.award-dialog-head view text:last-child,
.dialog-section-head text:last-child {
  margin-top: 4rpx;
  color: #64748b;
  font-size: 23rpx;
}

.award-icon {
  display: flex;
  width: 58rpx;
  height: 58rpx;
  align-items: center;
  justify-content: center;
  border: 2rpx solid #93c5fd;
  border-radius: 16rpx;
  background: #dbeafe;
}

.award-refresh,
.award-dialog-head button {
  display: flex;
  width: 62rpx;
  height: 58rpx;
  margin: 0;
  padding: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid #d7e0ee;
  border-radius: 14rpx;
  background: #fff;
}

.award-refresh::after,
.award-card::after,
.supplier-option::after,
.award-dialog-head button::after,
.delivery-warning button::after,
.award-dialog-actions button::after {
  border: 0;
}

button.app-refresh-button {
  flex: 0 0 auto;
  width: auto;
  min-width: 104rpx;
  padding-right: 16rpx;
  padding-left: 16rpx;
  gap: 8rpx;
  font-size: 20rpx !important;
  font-weight: 700;
  line-height: 1 !important;
  white-space: nowrap;
}

button.app-refresh-button > text {
  flex: 0 0 auto;
  font-size: 20rpx !important;
  font-weight: 700;
  line-height: 1 !important;
  white-space: nowrap;
}

.award-group {
  margin-top: 18rpx;
  overflow: hidden;
  border: 1rpx solid #dbe5f2;
  border-radius: 14rpx;
  background: #fff;
}

.award-group-head {
  padding: 16rpx;
  border-bottom: 1rpx solid #e6edf6;
}

.award-group-head > text {
  flex: none;
  padding: 3rpx 12rpx;
  border-radius: 999rpx;
  background: #e8f0ff;
  color: #1d4ed8;
  font-size: 22rpx;
  font-weight: 700;
}

.award-list {
  display: flex;
  gap: 12rpx;
  padding: 16rpx;
  overflow-x: auto;
}

.award-card {
  display: block;
  min-width: 300rpx;
  margin: 0;
  padding: 16rpx;
  text-align: left;
  border: 2rpx solid #a9c4ff;
  border-radius: 14rpx;
  background: #edf4ff;
  line-height: 1.35;
}

.award-card text {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.award-card text:first-child {
  color: #1d4ed8;
  font-size: 26rpx;
  font-weight: 700;
}

.award-card text:nth-child(2) {
  margin-top: 5rpx;
  color: #4b6b9b;
  font-size: 22rpx;
}

.award-card text:last-child {
  margin-top: 6rpx;
  color: #1e3a8a;
  font-size: 24rpx;
  font-weight: 600;
}

.award-state,
.dialog-state {
  margin-top: 18rpx;
  padding: 20rpx;
  border-radius: 14rpx;
  background: #f8fafc;
  color: #64748b;
  font-size: 24rpx;
}

.award-state text {
  display: block;
}

.award-state text:last-child {
  margin-top: 5rpx;
  font-size: 22rpx;
}

.award-state.dashed,
.dialog-state.dashed {
  border: 1rpx dashed #cbd5e1;
}

.award-state.error,
.dialog-state.error {
  background: #fff1f2;
  color: #be123c;
}

.dialog-state.success {
  background: #ecfdf5;
  color: #047857;
}

.award-dialog {
  height: 88vh;
  border-radius: 28rpx 28rpx 0 0;
  background: #f4f7fb;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.award-dialog-head {
  padding: 24rpx;
  border-bottom: 1rpx solid #dbe3ee;
  background: #fff;
}

.award-dialog-scroll {
  flex: 1;
  min-height: 0;
}

.dialog-section,
.delivery-warning {
  margin: 20rpx;
  padding: 20rpx;
  border: 1rpx solid #dbe5f2;
  border-radius: 18rpx;
  background: #fff;
}

.dialog-section-head {
  align-items: flex-start;
  flex-direction: column;
  gap: 0;
}

.supplier-option {
  display: flex;
  width: 100%;
  margin: 14rpx 0 0;
  padding: 18rpx;
  align-items: flex-start;
  gap: 14rpx;
  text-align: left;
  border: 2rpx solid #dbe5f2;
  border-radius: 16rpx;
  background: #fff;
}

.supplier-option.selected {
  border-color: #60a5fa;
  background: #eff6ff;
}

.supplier-option.delayed {
  border-color: #fdba74;
}

.supplier-radio {
  display: flex;
  width: 36rpx;
  height: 36rpx;
  flex: none;
  align-items: center;
  justify-content: center;
  border: 2rpx solid #93c5fd;
  border-radius: 50%;
  color: #2563eb;
  font-size: 22rpx;
}

.supplier-copy {
  min-width: 0;
}

.supplier-copy text {
  display: block;
  color: #64748b;
  font-size: 22rpx;
  white-space: normal;
}

.supplier-copy text:first-child {
  color: #0f172a;
  font-size: 26rpx;
  font-weight: 700;
}

.supplier-copy text + text {
  margin-top: 5rpx;
}

.detail-list,
.approval-list {
  margin-top: 12rpx;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  gap: 18rpx;
  padding: 14rpx 0;
  border-top: 1rpx solid #edf1f7;
}

.detail-row > view {
  min-width: 0;
}

.detail-row > view:last-child {
  flex: none;
  text-align: right;
}

.detail-row text {
  display: block;
  color: #64748b;
  font-size: 22rpx;
}

.detail-row text:first-child {
  color: #1e293b;
  font-size: 24rpx;
  font-weight: 600;
}

.delivery-warning {
  border-color: #fdba74;
  background: #fff7ed;
}

.delivery-warning > text {
  display: block;
  color: #9a3412;
  font-size: 23rpx;
}

.delivery-warning > text:first-child {
  font-size: 26rpx;
  font-weight: 700;
}

.delivery-warning > text + text {
  margin-top: 6rpx;
}

.delivery-warning button {
  margin: 16rpx 0 0;
  padding: 10rpx 18rpx;
  border: 1rpx solid #fb923c;
  border-radius: 12rpx;
  background: #fff;
  color: #c2410c;
  font-size: 23rpx;
  line-height: 1.5;
}

.approval-node {
  align-items: flex-start;
  padding: 16rpx 0;
  border-top: 1rpx solid #edf1f7;
}

.approval-node > view:first-child text,
.approver-picker text {
  display: block;
}

.approval-node > view:first-child text:first-child {
  color: #1e293b;
  font-size: 24rpx;
  font-weight: 600;
}

.approval-node > view:first-child text:last-child {
  color: #94a3b8;
  font-size: 21rpx;
}

.approver-picker,
.auto-approver {
  min-width: 210rpx;
  padding: 10rpx 14rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 12rpx;
  background: #f8fafc;
  text-align: right;
}

.approver-picker text:first-child {
  color: #1d4ed8;
  font-size: 23rpx;
  font-weight: 600;
}

.approver-picker text:last-child,
.auto-approver {
  color: #64748b;
  font-size: 20rpx;
}

.approver-picker.placeholder text:first-child {
  color: #94a3b8;
}

.award-dialog-actions {
  flex: none;
  padding: 16rpx 20rpx calc(16rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid #dbe3ee;
  background: #fff;
}

.award-dialog-actions button {
  flex: 1;
  height: 76rpx;
  min-height: 76rpx;
  margin: 0;
  padding: 0 20rpx;
  border: 1rpx solid #cbd5e1;
  border-radius: 14rpx;
  background: #fff;
  color: #334155;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1;
  box-sizing: border-box;
}

.award-dialog-actions button.primary {
  border-color: #2563eb;
  background: #2563eb;
  color: #fff;
}

.award-dialog-actions button[disabled] {
  opacity: 0.55;
}
</style>
