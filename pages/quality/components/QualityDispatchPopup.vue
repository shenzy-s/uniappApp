<template>
  <uni-popup ref="popup" type="bottom" background-color="#ffffff" safe-area :is-mask-click="!submitting && !uploading" @change="handlePopupChange">
    <view class="sheet">
      <view class="sheet-head">
        <view>
          <text class="sheet-title">品质分发</text>
          <text class="sheet-subtitle">{{ repairTitle }}</text>
        </view>
        <button class="sheet-close" :disabled="submitting || uploading" @click="close">
          <uni-icons type="closeempty" size="22" color="#64748b" />
        </button>
      </view>
      <scroll-view class="sheet-body" scroll-y>
        <view v-if="loading" class="state-card">正在读取品质分发详情...</view>
        <view v-else-if="errorMessage && !hasReporterFallback" class="state-card error">
          <text>{{ errorMessage }}</text>
          <button class="retry-button" :disabled="loading || submitting" @click="loadContext">重新读取</button>
        </view>
        <template v-else>
          <text class="hint">按实际情况添加处理节点。同时添加内部与外部节点时将同步启动。</text>
          <view v-if="errorMessage" class="inline-error">{{ errorMessage }}</view>
          <view class="meta-grid">
            <view class="meta-item">
              <text class="meta-label">上报部门</text>
              <text class="meta-value">{{ reporterDeptName || (loading ? '加载中...' : '—') }}</text>
            </view>
            <view class="meta-item">
              <text class="meta-label">上报人</text>
              <text class="meta-value">{{ reporterUserName || (loading ? '加载中...' : '—') }}</text>
            </view>
          </view>
          <text class="field-label">上报异常原因</text>
          <view class="readonly-box">{{ reportedAbnormalReason || '（暂无上报原因，以下发单据记录为准）' }}</view>
          <view v-if="reportAttachments.length" class="attachment-card">
            <text class="attachment-title">上报附件</text>
            <view v-for="attachment in reportAttachments" :key="attachment.url" class="attachment-row">
              <text class="attachment-name">{{ attachment.name }}</text>
              <button class="link-btn" :disabled="openingAttachment === attachment.url" @click="openAttachment(attachment)">
                {{ openingAttachment === attachment.url ? '打开中...' : '查看' }}
              </button>
            </view>
          </view>
          <view class="node-toolbar">
            <view class="node-toolbar-copy">
              <text class="node-toolbar-title">处理节点</text>
              <text class="node-toolbar-hint">按实际情况添加；同时添加内外节点时将同步启动。</text>
            </view>
            <view class="toolbar">
              <button @click="addInternalNode">添加内部人员</button>
              <button :disabled="hasExternal('supplier')" @click="addExternalNode('supplier')">添加供应商</button>
              <button :disabled="hasExternal('processor')" @click="addExternalNode('processor')">添加加工方</button>
            </view>
          </view>
          <scroll-view class="preview" scroll-x :show-scrollbar="true">
            <view class="preview-inner">
              <text class="preview-fixed">品质分发</text>
              <template v-if="dispatchNodes.length">
                <view v-for="node in dispatchNodes" :key="node.id" class="preview-node">
                  <text class="preview-arrow">→</text>
                  <button :class="['preview-step', activeNodeId === node.id ? 'is-active' : '']" @click="activeNodeId = node.id">
                    <text>{{ nodeLabel(node) }}</text>
                    <text class="preview-note">{{ nodePreviewNote(node) }}</text>
                  </button>
                </view>
              </template>
              <view v-else class="preview-node">
                <text class="preview-arrow">→</text>
                <text class="preview-placeholder">请添加处理节点</text>
              </view>
              <view class="preview-node">
                <text class="preview-arrow">→</text>
                <text class="preview-fixed">品质归档</text>
              </view>
            </view>
          </scroll-view>
          <view v-if="activeNode" class="form-card">
            <view class="form-card-head">
              <view class="node-identity">
                <text class="node-index">{{ activeNode.kind === 'internal' ? '内' : '外' }}</text>
                <view>
                  <text class="node-title">{{ nodeLabel(activeNode) }}</text>
                  <text class="node-desc">{{ activeNode.kind === 'internal' ? '选择责任部门下的具体处理人' : `关联${activeNode.externalType === 'processor' ? '委外加工单与加工方' : '采购单与供应商'}` }}</text>
                </view>
              </view>
              <button @click="removeNode(activeNode.id)">删除节点</button>
            </view>
            <template v-if="activeNode.kind === 'internal'">
              <text class="field-label">责任部门 *</text>
              <picker :range="deptOptions" range-key="label" :value="deptIndex(activeNode)" @change="selectDept(activeNode, $event)">
                <view class="picker-field">{{ deptLabel(activeNode.deptKey) || '请选择责任部门' }}</view>
              </picker>
              <text class="field-label">处理人 *</text>
              <picker :range="userOptions(activeNode)" range-key="displayName" :value="userIndex(activeNode)" :disabled="Boolean(userLoading[activeNode.deptKey])" @change="selectUser(activeNode, $event)">
                <view class="picker-field">{{ selectedUserLabel(activeNode) || (userLoading[activeNode.deptKey] ? '加载人员中...' : '请选择部门下的处理人') }}</view>
              </picker>
            </template>
            <template v-else-if="realExternalOrders(activeNode).length">
              <text class="field-label">关联业务单 *</text>
              <picker :range="externalOrders(activeNode)" range-key="displayLabel" :value="externalOrderIndex(activeNode)" @change="selectExternalOrder(activeNode, $event)">
                <view class="picker-field">{{ selectedOrderLabel(activeNode) || `请选择${activeNode.externalType === 'processor' ? '委外加工单' : '采购单'}` }}</view>
              </picker>
              <template v-if="selectedExternalOrder(activeNode)">
                <view class="meta-grid">
                  <view class="meta-item">
                    <text class="meta-label">{{ activeNode.externalType === 'processor' ? '责任委外采购' : '责任原材采购' }}</text>
                    <text class="meta-value">{{ selectedExternalOrder(activeNode)?.buyerName || '按责任链自动匹配' }}</text>
                  </view>
                  <view class="meta-item">
                    <text class="meta-label">{{ activeNode.externalType === 'processor' ? '加工方' : '供应商' }}</text>
                    <text class="meta-value">{{ selectedExternalOrder(activeNode)?.supplierName || '—' }}</text>
                  </view>
                </view>
                <text class="field-label">异常物料（已按本次异常/质检自动关联，可多选）*</text>
                <checkbox-group v-if="selectedOrderLines(activeNode).length" class="line-list" @change="selectExternalLines(activeNode, $event)">
                  <label v-for="line in selectedOrderLines(activeNode)" :key="line.purchaseOrderDetailId" :class="{ 'is-selected': isLineSelected(activeNode, line) }">
                    <checkbox :value="String(line.purchaseOrderDetailId)" :checked="isLineSelected(activeNode, line)" />
                    <view class="line-copy">
                      <text class="line-code">{{ line.materialNo || line.partNo || `明细${line.purchaseOrderDetailId}` }}</text>
                      <text class="line-name">{{ line.materialName || line.partName || '未填写名称' }}{{ line.reportedExceptionLabel ? ` · ${line.reportedExceptionLabel}` : '' }}</text>
                    </view>
                    <text class="line-qty">{{ lineQuantityText(line) }}</text>
                  </label>
                </checkbox-group>
                <text v-else class="empty-text">该业务单没有关联到本次异常或质检的物料明细。</text>
              </template>
            </template>
            <text v-else class="empty-text">当前异常未匹配到可选的{{ activeNode.externalType === 'processor' ? '委外加工单' : '采购单' }}。</text>
          </view>
          <view v-else class="state-card">请添加至少一个处理节点</view>
          <text class="field-label">品质备注</text>
          <textarea v-model="comment" class="textarea" placeholder="选填，品质分发时补充说明" />
          <text class="field-label">分发附件</text>
          <text class="upload-hint">可选，最多 5 个</text>
          <view class="upload-list">
            <view v-for="(item, index) in stageAttachments" :key="`${item.url}-${index}`">
              <text>{{ item.name || item.fileName }}</text>
              <button @click="removeAttachment(index)">移除</button>
            </view>
          </view>
          <button class="upload-btn" :disabled="uploading || stageAttachments.length >= 5" @click="chooseAttachment">{{ uploading ? '上传中...' : stageAttachments.length >= 5 ? '已达到上限' : '添加附件' }}</button>
        </template>
      </scroll-view>
      <view class="sheet-footer">
        <button class="cancel-btn" :disabled="submitting || uploading" @click="close">取消</button>
        <button class="submit-btn" :disabled="submitting || uploading || loading || Boolean(errorMessage && !hasReporterFallback)" @click="submit">{{ submitting ? '提交中...' : '确认分发' }}</button>
      </view>
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { exceptionApi } from '../api/quality/exception'
import {
  qualityLineHasReportedException,
  qualityRepairApi,
  qualitySelectableExternalLines
} from '../api/quality/repair'
import { useToast } from '../hooks/useToast'
import { qualityDispatchAttachmentList } from '../utils/qualityDispatch'
import {
  QUALITY_STAGE_ATTACHMENT_EXTENSIONS,
  chooseFilesCompat,
  fileExtensionAllowed,
  filePickerErrorMessage,
  isFilePickerCancel,
  normalizeChosenFiles
} from '../utils/filePickerCompat'
import { resolveDrawingFileUrl } from '../../../utils/drawingPreviewResource'

const emit = defineEmits(['updated'])
const toast = useToast()
const popup = ref(null)
const visible = ref(false)
const loading = ref(false)
const submitting = ref(false)
const uploading = ref(false)
const errorMessage = ref('')
const repairOrderId = ref('')
const repairNo = ref('')
const reporterDeptName = ref('')
const reporterUserName = ref('')
const reportedAbnormalReason = ref('')
const comment = ref('')
const dispatchNodes = ref([])
const activeNodeId = ref('')
const supplierOrders = ref([])
const reportAttachments = ref([])
const stageAttachments = ref([])
const openingAttachment = ref('')
const deptUsers = reactive({})
const userLoading = reactive({})
let nodeSeed = 0

const deptOptions = [
  { label: '设计', value: 'design' },
  { label: '采购', value: 'purchase' },
  { label: '排产', value: 'scheduling' },
  { label: '仓库', value: 'warehouse' },
  { label: '装配', value: 'assembly' }
]

const repairTitle = computed(() => (
  repairNo.value ? `整修单 ${repairNo.value}` : (repairOrderId.value ? `整修单ID ${repairOrderId.value}` : '品质分发单')
))
const hasReporterFallback = computed(() => Boolean(reporterDeptName.value || reporterUserName.value))
const activeNode = computed(() => dispatchNodes.value.find((node) => node.id === activeNodeId.value) || null)
const internalNodes = computed(() => dispatchNodes.value.filter((node) => node.kind === 'internal'))
const externalNodes = computed(() => dispatchNodes.value.filter((node) => node.kind === 'external'))

function text(value) {
  return value == null ? '' : String(value).trim()
}

function positiveNumber(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
}

function deptLabel(value) {
  return deptOptions.find((item) => item.value === value)?.label || value || ''
}

function nodeLabel(node) {
  if (!node) return ''
  if (node.kind === 'internal') return `${deptLabel(node.deptKey)}处理`
  return node.externalType === 'processor' ? '加工方协商' : '供应商协商'
}

function newInternalNode() {
  nodeSeed += 1
  return { id: `internal-${nodeSeed}`, kind: 'internal', deptKey: 'purchase', responsibleUserId: undefined }
}

function newExternalNode(externalType) {
  nodeSeed += 1
  return { id: `${externalType}-${nodeSeed}`, kind: 'external', externalType, purchaseOrderId: undefined, purchaseOrderDetailIds: [] }
}

function lineHasUnqualifiedInspection(line = {}) {
  return Number(line.unqualifiedQuantity || 0) > 0
    || ['partial', 'unqualified'].includes(String(line.inspectionResult || ''))
}

function selectableExternalLines(order) {
  return [...qualitySelectableExternalLines(order)].sort((left, right) => {
    const rank = (line) => (lineHasUnqualifiedInspection(line) ? 0 : qualityLineHasReportedException(line) ? 1 : 2)
    return rank(left) - rank(right)
  })
}

function defaultExternalDetailIds(order) {
  const lines = selectableExternalLines(order)
  const reportedLines = lines.filter(qualityLineHasReportedException)
  const selected = reportedLines.length ? reportedLines : (lines.length === 1 ? lines : [])
  return [...new Set(selected.map((line) => Number(line.purchaseOrderDetailId)).filter((value) => value > 0))]
}

function preferredPurchaseOwnerOrder(orders = supplierOrders.value) {
  const purchaseOrders = (orders || []).filter((order) => String(order.orderType || 'purchase_order') === 'purchase_order')
  const reportedOrders = purchaseOrders.filter((order) => (order.lines || []).some(qualityLineHasReportedException))
  if (reportedOrders.length === 1) return reportedOrders[0]
  const relatedOrders = purchaseOrders.filter((order) => selectableExternalLines(order).length > 0)
  if (relatedOrders.length === 1) return relatedOrders[0]
  return purchaseOrders.length === 1 ? purchaseOrders[0] : undefined
}

function selectedExternalOrder(node) {
  if (!node || node.kind !== 'external') return undefined
  return realExternalOrders(node).find((item) => Number(item.purchaseOrderId) === Number(node.purchaseOrderId))
}

function preferredPurchaseOwner() {
  const selectedSupplierNode = externalNodes.value.find((node) => node.externalType === 'supplier' && node.purchaseOrderId)
  return (selectedSupplierNode && selectedExternalOrder(selectedSupplierNode)) || preferredPurchaseOwnerOrder()
}

function assignPurchaseBuyer(node) {
  if (!node || node.kind !== 'internal' || node.deptKey !== 'purchase') return
  const buyerId = positiveNumber(preferredPurchaseOwner()?.buyerId)
  if (buyerId) node.responsibleUserId = buyerId
}

function hasExternal(type) {
  return dispatchNodes.value.some((node) => node.kind === 'external' && node.externalType === type)
}

function addInternalNode() {
  const node = newInternalNode()
  assignPurchaseBuyer(node)
  const firstExternalIndex = dispatchNodes.value.findIndex((item) => item.kind === 'external')
  if (firstExternalIndex < 0) dispatchNodes.value.push(node)
  else dispatchNodes.value.splice(firstExternalIndex, 0, node)
  activeNodeId.value = node.id
  errorMessage.value = ''
  loadDeptUsers(node.deptKey)
}

function addExternalNode(type) {
  const existing = dispatchNodes.value.find((node) => node.kind === 'external' && node.externalType === type)
  if (existing) {
    activeNodeId.value = existing.id
    return
  }
  const node = newExternalNode(type)
  const candidates = realExternalOrders(node)
  if (candidates.length === 1) {
    node.purchaseOrderId = candidates[0].purchaseOrderId
    node.purchaseOrderDetailIds = defaultExternalDetailIds(candidates[0])
    applyPurchaseBuyerFromOrder(candidates[0])
  }
  if (type === 'processor') {
    dispatchNodes.value.push(node)
  } else {
    const processorIndex = dispatchNodes.value.findIndex((item) => item.kind === 'external' && item.externalType === 'processor')
    if (processorIndex < 0) dispatchNodes.value.push(node)
    else dispatchNodes.value.splice(processorIndex, 0, node)
  }
  activeNodeId.value = node.id
  errorMessage.value = ''
}

function removeNode(id) {
  const index = dispatchNodes.value.findIndex((item) => item.id === id)
  if (index < 0) return
  dispatchNodes.value.splice(index, 1)
  const next = dispatchNodes.value[Math.min(index, dispatchNodes.value.length - 1)]
  activeNodeId.value = next?.id || ''
}

function deptIndex(node) {
  return Math.max(0, deptOptions.findIndex((item) => item.value === node.deptKey))
}

function selectDept(node, event) {
  const item = deptOptions[Number(event.detail.value)]
  node.deptKey = item?.value || ''
  node.responsibleUserId = undefined
  assignPurchaseBuyer(node)
  loadDeptUsers(node.deptKey)
}

function userDisplayName(item = {}) {
  const name = text(item.nickName ?? item.nick_name ?? item.userName ?? item.user_name) || `用户${item.userId ?? item.user_id}`
  const scope = text(item.responsibilityScopeLabel ?? item.responsibility_scope_label)
  return scope ? `${name}（${scope}）` : name
}

function userOptions(node) {
  const users = (deptUsers[node.deptKey] || []).map((item) => ({
    ...item,
    userId: Number(item.userId ?? item.user_id),
    displayName: userDisplayName(item)
  }))
  const owner = preferredPurchaseOwner()
  const buyerId = positiveNumber(node.responsibleUserId)
  if (buyerId && owner?.buyerId && Number(owner.buyerId) === buyerId && !users.some((item) => Number(item.userId) === buyerId)) {
    users.unshift({
      userId: buyerId,
      displayName: `${text(owner.buyerName) || `用户${buyerId}`}（订单责任采购）`
    })
  }
  return [
    { userId: '', displayName: userLoading[node.deptKey] ? '加载人员中...' : '请选择部门下的处理人' },
    ...users
  ]
}

function userIndex(node) {
  return Math.max(0, userOptions(node).findIndex((item) => Number(item.userId) === Number(node.responsibleUserId)))
}

function selectedUserLabel(node) {
  return userOptions(node).find((item) => Number(item.userId) === Number(node.responsibleUserId))?.displayName || ''
}

async function loadDeptUsers(deptKey) {
  const key = text(deptKey)
  if (!key || userLoading[key] || (deptUsers[key] || []).length) return
  userLoading[key] = true
  try {
    const rows = await qualityRepairApi.listDeptUsers(key, repairOrderId.value)
    deptUsers[key] = Array.isArray(rows) ? rows : []
  } catch (error) {
    deptUsers[key] = []
    toast.showErrorToast(error?.message || '加载部门人员失败。')
  } finally {
    userLoading[key] = false
  }
}

function selectUser(node, event) {
  const item = userOptions(node)[Number(event.detail.value)]
  node.responsibleUserId = positiveNumber(item?.userId)
}

function realExternalOrders(node) {
  const orderType = node?.externalType === 'processor' ? 'outsource_order' : 'purchase_order'
  return (supplierOrders.value || []).filter((item) => String(item.orderType || 'purchase_order') === orderType)
}

function externalOrders(node) {
  return [
    { purchaseOrderId: '', displayLabel: `请选择${node.externalType === 'processor' ? '委外加工单' : '采购单'}` },
    ...realExternalOrders(node).map((item) => ({
      ...item,
      displayLabel: `${item.orderLabel || '业务单'} / ${item.orderNo || item.purchaseOrderId} / ${item.supplierName || '协作单位'}`
    }))
  ]
}

function externalOrderIndex(node) {
  return Math.max(0, externalOrders(node).findIndex((item) => Number(item.purchaseOrderId) === Number(node.purchaseOrderId)))
}

function selectedOrderLabel(node) {
  const order = selectedExternalOrder(node)
  if (!order) return ''
  return `${order.orderLabel || '业务单'} / ${order.orderNo || order.purchaseOrderId} / ${order.supplierName || '协作单位'}`
}

function applyPurchaseBuyerFromOrder(order) {
  const buyerId = positiveNumber(order?.buyerId)
  if (!buyerId) return
  dispatchNodes.value.forEach((item) => {
    if (item.kind === 'internal' && item.deptKey === 'purchase') item.responsibleUserId = buyerId
  })
}

function selectExternalOrder(node, event) {
  const item = externalOrders(node)[Number(event.detail.value)]
  node.purchaseOrderId = positiveNumber(item?.purchaseOrderId)
  node.purchaseOrderDetailIds = node.purchaseOrderId ? defaultExternalDetailIds(item) : []
  if (item) applyPurchaseBuyerFromOrder(item)
}

function selectedOrderLines(node) {
  return selectableExternalLines(selectedExternalOrder(node))
}

function isLineSelected(node, line) {
  return (node.purchaseOrderDetailIds || []).map(Number).includes(Number(line.purchaseOrderDetailId))
}

function selectExternalLines(node, event) {
  node.purchaseOrderDetailIds = (event.detail.value || []).map(Number).filter((value) => value > 0)
}

function lineQuantityText(line = {}) {
  if (Number(line.unqualifiedQuantity || 0) > 0) return `不合格 ${line.unqualifiedQuantity}${line.unit || ''}`
  if (line.quantity === undefined || line.quantity === null || line.quantity === '') return '—'
  return `${line.quantity}${line.unit || ''}`
}

function nodePreviewNote(node) {
  if (node.kind === 'internal') return deptLabel(node.deptKey)
  return selectedExternalOrder(node)?.supplierName || `待选择${node.externalType === 'processor' ? '加工方' : '供应商'}`
}

function stageAttachmentsCsv() {
  const paths = stageAttachments.value.map((item) => text(item.url || item.fileName)).filter(Boolean)
  return paths.length ? paths.join(',') : undefined
}

function buildDispatchPayload() {
  if (!dispatchNodes.value.length) throw new Error('请至少添加一个处理节点。')
  const executionMode = internalNodes.value.length && externalNodes.value.length
    ? 'parallel'
    : externalNodes.value.length
      ? 'supplier_only'
      : 'internal_only'
  const payload = {
    executionMode,
    comment: text(comment.value) || undefined,
    attachments: stageAttachmentsCsv()
  }
  if (internalNodes.value.length) {
    payload.assignees = internalNodes.value.map((item) => {
      if (!item.deptKey) {
        activeNodeId.value = item.id
        throw new Error('请为内部节点选择责任部门')
      }
      const userId = positiveNumber(item.responsibleUserId)
      if (!userId) {
        activeNodeId.value = item.id
        throw new Error(`请为「${deptLabel(item.deptKey)}」选择处理人。`)
      }
      return { dispatchDeptKey: item.deptKey, responsibleUserId: userId }
    })
  }
  if (externalNodes.value.length) {
    payload.supplierCollaborations = externalNodes.value.map((node) => {
      const selected = selectedExternalOrder(node)
      const ids = [...new Set((node.purchaseOrderDetailIds || []).map(Number).filter((value) => value > 0))]
      if (!selected || !ids.length) {
        activeNodeId.value = node.id
        throw new Error(`请选择${node.externalType === 'processor' ? '加工方委外加工单' : '供应商采购单'}和异常物料明细。`)
      }
      return {
        orderType: selected.orderType || 'purchase_order',
        supplierId: Number(selected.supplierId),
        purchaseOrderId: Number(selected.purchaseOrderId),
        purchaseOrderDetailId: ids[0],
        purchaseOrderDetailIds: ids
      }
    })
  }
  return payload
}

function resetForm(seed = {}) {
  dispatchNodes.value = []
  activeNodeId.value = ''
  comment.value = ''
  stageAttachments.value = []
  Object.keys(deptUsers).forEach((key) => delete deptUsers[key])
  Object.keys(userLoading).forEach((key) => delete userLoading[key])
  reporterDeptName.value = text(seed.reporterDeptName)
  reporterUserName.value = text(seed.reporterUserName)
  reportedAbnormalReason.value = text(seed.abnormalReason)
  reportAttachments.value = qualityDispatchAttachmentList(seed.attachments)
}

async function loadContext() {
  if (!repairOrderId.value) {
    errorMessage.value = '缺少整修单ID，无法提交。'
    return
  }
  loading.value = true
  if (!hasReporterFallback.value) errorMessage.value = ''
  try {
    const data = await qualityRepairApi.getContext(repairOrderId.value)
    if (!repairNo.value) repairNo.value = text(data.repairNo || data.repair_no)
    const reasonText = text(data.abnormalReason || data.abnormalDesc || data.abnormal_reason || data.abnormal_desc)
    if (reasonText) reportedAbnormalReason.value = reasonText
    const deptName = text(data.reporterDeptName || data.reporter_dept_name)
    if (deptName) reporterDeptName.value = deptName
    const userName = text(data.reporterUserName || data.reporter_user_name)
    if (userName) reporterUserName.value = userName
    supplierOrders.value = Array.isArray(data.supplierOrders) ? data.supplierOrders : []
    const nextAttachments = qualityDispatchAttachmentList(data.attachments)
    if (nextAttachments.length) reportAttachments.value = nextAttachments
    errorMessage.value = ''
  } catch (error) {
    if (!hasReporterFallback.value) errorMessage.value = error?.message || '加载上报信息失败。'
  } finally {
    loading.value = false
  }
}

function attachmentUrl(attachment = {}) {
  const raw = text(attachment.previewUrl || attachment.url || attachment.fileUrl || attachment.file_url || attachment.path)
  return resolveDrawingFileUrl(raw) || raw
}

function openAttachment(attachment = {}) {
  const url = attachmentUrl(attachment)
  if (!url) {
    toast.showErrorToast('附件地址无效')
    return
  }
  openingAttachment.value = attachment.url
  const isImage = /\.(png|jpe?g|gif|bmp|webp)(\?|$)/i.test(`${url} ${attachment.name || ''}`)
  if (isImage && typeof uni.previewImage === 'function') {
    uni.previewImage({ current: url, urls: [url], complete: () => { openingAttachment.value = '' } })
    return
  }
  uni.downloadFile({
    url,
    success: (res) => {
      if (res.statusCode >= 200 && res.statusCode < 300 && res.tempFilePath) {
        uni.openDocument({ filePath: res.tempFilePath, showMenu: true })
        return
      }
      toast.showErrorToast('打开附件失败')
    },
    fail: () => toast.showErrorToast('打开附件失败'),
    complete: () => { openingAttachment.value = '' }
  })
}

async function chooseAttachment() {
  if (stageAttachments.value.length >= 5) return toast.showErrorToast('最多上传 5 个附件')
  uploading.value = true
  try {
    const chosen = await chooseFilesCompat({ count: 5 - stageAttachments.value.length, extensions: QUALITY_STAGE_ATTACHMENT_EXTENSIONS })
    const picked = normalizeChosenFiles(chosen).slice(0, 5 - stageAttachments.value.length)
    const files = picked.filter((file) => fileExtensionAllowed(file.name, QUALITY_STAGE_ATTACHMENT_EXTENSIONS))
    if (files.length < picked.length) toast.showErrorToast('已忽略不在品质分发附件支持范围内的文件')
    for (const file of files) {
      const result = await exceptionApi.uploadAttachment(file.path, file.name)
      const url = text(result.fileName || result.url)
      if (!url || stageAttachments.value.some((item) => item.url === url)) continue
      stageAttachments.value.push({
        name: file.name || result.fileName,
        fileName: result.fileName,
        url,
        previewUrl: result.url
      })
    }
  } catch (error) {
    if (!isFilePickerCancel(error)) toast.showErrorToast(filePickerErrorMessage(error))
  } finally {
    uploading.value = false
  }
}

function removeAttachment(index) {
  stageAttachments.value.splice(index, 1)
}

function handlePopupChange(event) {
  visible.value = Boolean(event?.show)
  if (!event?.show && !submitting.value && !uploading.value) errorMessage.value = ''
}

function close() {
  if (submitting.value || uploading.value) return
  popup.value?.close()
}

async function open(input = {}) {
  repairOrderId.value = text(input.repairId || input.repairOrderId || input.repair_order_id)
  repairNo.value = text(input.repairNo || input.repair_no)
  resetForm(input)
  visible.value = true
  popup.value?.open?.('bottom')
  await loadContext()
}

async function submit() {
  if (submitting.value || uploading.value || loading.value) return
  try {
    const payload = buildDispatchPayload()
    submitting.value = true
    await qualityRepairApi.dispatch(repairOrderId.value, payload)
    toast.showToast(`品质分发成功，已启动 ${dispatchNodes.value.length} 个处理节点`)
    popup.value?.close()
    emit('updated')
  } catch (error) {
    toast.showErrorToast(error?.message || '品质分发失败')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open, close })
</script>

<style scoped>
.sheet { width: 100%; max-height: 90vh; border-radius: 28rpx 28rpx 0 0; background: #fff; overflow: hidden; }
.sheet-head { padding: 22rpx 24rpx; border-bottom: 1rpx solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.sheet-head > view { flex: 1; min-width: 0; }
.sheet-title { display: block; color: #0f172a; font-size: 31rpx; font-weight: 900; }
.sheet-subtitle { display: block; margin-top: 5rpx; color: #64748b; font-size: 21rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sheet-close { width: 60rpx; height: 60rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: #f1f5f9; color: #64748b; display: flex; align-items: center; justify-content: center; }
.sheet-close::after { border: 0; }
.sheet-body { max-height: calc(90vh - 220rpx); padding: 20rpx 24rpx; box-sizing: border-box; }
.sheet-footer { display: flex; gap: 14rpx; padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #e2e8f0; }
.sheet-footer button { flex: 1; height: 74rpx; margin: 0; border-radius: 14rpx; font-size: 25rpx; font-weight: 900; }
.cancel-btn { background: #f1f5f9; color: #475569; }
.submit-btn { background: #2563eb; color: #fff; }
.state-card { min-height: 120rpx; padding: 24rpx; border-radius: 16rpx; background: #f8fafc; color: #64748b; font-size: 24rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16rpx; }
.state-card.error { color: #dc2626; }
.retry-button { width: auto; margin: 0; padding: 0 24rpx; height: 60rpx; border-radius: 12rpx; background: #2563eb; color: #fff; font-size: 22rpx; }
.hint, .node-toolbar-hint, .upload-hint, .empty-text { display: block; color: #64748b; font-size: 21rpx; line-height: 1.5; }
.hint { margin-bottom: 16rpx; }
.inline-error { margin-bottom: 12rpx; padding: 12rpx 14rpx; border-radius: 12rpx; background: #fef2f2; color: #dc2626; font-size: 22rpx; }
.meta-grid { display: flex; gap: 12rpx; margin-top: 12rpx; }
.meta-item { flex: 1; min-width: 0; padding: 14rpx 16rpx; border-radius: 14rpx; background: #f8fafc; }
.meta-label { display: block; color: #64748b; font-size: 20rpx; }
.meta-value { display: block; margin-top: 6rpx; color: #0f172a; font-size: 24rpx; font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.readonly-box { margin-top: 8rpx; padding: 16rpx; min-height: 88rpx; border: 1rpx solid #e2e8f0; border-radius: 14rpx; background: #f8fafc; color: #334155; font-size: 24rpx; line-height: 1.5; }
.attachment-card { margin-top: 16rpx; padding: 16rpx; border-radius: 14rpx; background: #f8fafc; }
.attachment-title { display: block; color: #0f172a; font-size: 23rpx; font-weight: 800; }
.attachment-row, .upload-list > view { display: flex; align-items: center; gap: 10rpx; margin-top: 10rpx; }
.attachment-name, .upload-list text { flex: 1; min-width: 0; color: #475569; font-size: 21rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.link-btn, .upload-list button { width: auto; margin: 0; padding: 0; background: transparent; color: #2563eb; font-size: 21rpx; }
.upload-list button { color: #dc2626; }
.node-toolbar { margin-top: 20rpx; }
.node-toolbar-title { display: block; color: #0f172a; font-size: 25rpx; font-weight: 900; }
.toolbar { display: flex; gap: 10rpx; flex-wrap: wrap; margin-top: 12rpx; }
.toolbar button { width: auto; margin: 0; padding: 0 16rpx; height: 58rpx; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; color: #2563eb; font-size: 21rpx; }
.preview { width: 100%; margin-top: 16rpx; white-space: nowrap; box-sizing: border-box; }
.preview-inner { display: inline-flex; align-items: center; gap: 8rpx; width: max-content; min-width: 100%; padding-bottom: 8rpx; }
.preview-node { display: inline-flex; align-items: center; gap: 8rpx; flex: 0 0 auto; }
.preview-fixed, .preview-placeholder { flex: 0 0 auto; padding: 10rpx 14rpx; border-radius: 999rpx; background: #f1f5f9; color: #475569; font-size: 20rpx; }
.preview-placeholder { color: #94a3b8; }
.preview-arrow { flex: 0 0 auto; color: #94a3b8; font-size: 20rpx; }
.preview-step { display: flex; flex: 0 0 auto; flex-direction: column; align-items: flex-start; min-width: 116rpx; width: auto; margin: 0; padding: 10rpx 16rpx; border: 1rpx solid #dbe5f1; border-radius: 14rpx; background: #fff; line-height: 1.3; }
.preview-step text { color: #0f172a; font-size: 21rpx; font-weight: 800; }
.preview-note { color: #64748b !important; font-size: 18rpx !important; font-weight: 500 !important; }
.preview-step.is-active { border-color: #2563eb; background: #eff6ff; }
.form-card { margin-top: 16rpx; padding: 18rpx; border: 1rpx solid #dbe5f1; border-radius: 16rpx; background: #f8fafc; }
.form-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.node-identity { display: flex; align-items: flex-start; gap: 12rpx; min-width: 0; }
.node-index { width: 44rpx; height: 44rpx; border-radius: 50%; background: #dbeafe; color: #1d4ed8; font-size: 20rpx; font-weight: 900; text-align: center; line-height: 44rpx; }
.node-title { display: block; color: #0f172a; font-size: 25rpx; font-weight: 900; }
.node-desc { display: block; margin-top: 4rpx; color: #64748b; font-size: 20rpx; }
.form-card-head button { width: auto; margin: 0; padding: 0; background: transparent; color: #dc2626; font-size: 21rpx; }
.field-label { display: block; margin-top: 17rpx; color: #334155; font-size: 23rpx; font-weight: 800; }
.picker-field, .textarea { width: 100%; margin-top: 8rpx; padding: 0 16rpx; border: 1rpx solid #cbd5e1; border-radius: 14rpx; background: #fff; box-sizing: border-box; color: #0f172a; font-size: 24rpx; }
.picker-field { height: 70rpx; line-height: 70rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.textarea { height: 140rpx; padding-top: 14rpx; }
.line-list label { display: flex; align-items: flex-start; gap: 8rpx; margin-top: 10rpx; padding: 12rpx; border: 1rpx solid #e2e8f0; border-radius: 10rpx; background: #fff; }
.line-list label.is-selected { border-color: #93c5fd; background: #eff6ff; }
.line-copy { flex: 1; min-width: 0; }
.line-code { display: block; color: #0f172a; font-size: 22rpx; font-weight: 800; }
.line-name, .line-qty { color: #64748b; font-size: 20rpx; line-height: 1.4; }
.line-qty { white-space: nowrap; }
.empty-text { margin-top: 10rpx; }
.upload-hint { margin-top: 6rpx; }
.upload-btn { width: 100%; height: 62rpx; margin: 10rpx 0 0; border: 1rpx dashed #93c5fd; border-radius: 12rpx; background: #eff6ff; color: #2563eb; font-size: 22rpx; }
button::after { border: 0; }
button[disabled] { opacity: .5; }
</style>
