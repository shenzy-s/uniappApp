<template>
  <uni-popup ref="popup" type="bottom" background-color="#ffffff" @change="handlePopupChange">
    <view class="dispatch-sheet">
      <view class="sheet-head">
        <view class="sheet-heading">
          <text class="sheet-kicker">无人接单重采源单</text>
          <text class="sheet-title">{{ detail.batchNo || '无人接单重采单' }}</text>
          <text class="sheet-subtitle">源订单 {{ detail.sourceOrderNo || '-' }}</text>
        </view>
        <button class="icon-button" aria-label="关闭" @click="close">
          <uni-icons type="closeempty" size="24" color="#475569" />
        </button>
      </view>

      <view v-if="loading" class="sheet-state">
        <uni-icons type="spinner-cycle" size="22" color="#2563eb" />
        <text>正在读取 ERP 最新批次...</text>
      </view>
      <view v-else-if="loadError" class="sheet-state error">
        <text>{{ loadError }}</text>
        <button class="retry-button" @click="loadDetail">重新加载</button>
      </view>

      <template v-else>
        <scroll-view scroll-y class="sheet-scroll">
          <view v-if="message" class="notice success">{{ message }}</view>
          <view v-if="detail.blockedReason" class="notice error">{{ detail.blockedReason }}</view>
          <view v-if="detail.status === 'returned'" class="notice warning">
            <text>审批已由 {{ detail.returnedByName || '-' }} 退回采购修正</text>
            <text>{{ detail.returnedReason || '-' }}</text>
          </view>
          <view v-if="detail.canEdit && unavailableLaunchNode" class="notice error">
            {{ launchNodeName(unavailableLaunchNode) }}没有有效候选审批人，当前不能提交。
          </view>

          <view class="summary-grid">
            <view class="summary-item">
              <text>状态</text>
              <text class="strong">{{ statusLabel(detail.status) }}</text>
            </view>
            <view class="summary-item">
              <text>责任采购</text>
              <text class="strong">{{ detail.buyerName || '待领取' }}</text>
            </view>
            <view class="summary-item">
              <text>继承交期</text>
              <text class="strong">{{ formatDate(detail.expectedDate) }}</text>
            </view>
            <view class="summary-item">
              <text>人民币含税总额</text>
              <text class="strong">{{ money(detail.totalAmount) }}</text>
            </view>
          </view>

          <view class="context-row">
            <text v-if="detail.requestNo">申请 {{ detail.requestNo }}</text>
            <text v-if="detail.moldNo">模号 {{ detail.moldNo }}</text>
            <text>含税 {{ detail.taxRate ?? 13 }}%</text>
          </view>

          <view class="section-head">
            <text>重采零件信息</text>
            <text>订单和技术信息只读</text>
          </view>

          <view v-if="detail.lines.length" class="line-list">
            <view v-for="(line, index) in detail.lines" :key="lineKey(line, index)" class="line-card">
              <view class="line-head">
                <view>
                  <text class="line-no">{{ line.lineNo || `重采行 ${index + 1}` }}</text>
                  <text class="line-material">{{ materialLabel(line) }}</text>
                  <text class="line-spec">{{ materialMeta(line) }}</text>
                </view>
                <text class="line-quantity">{{ formatQuantity(line.quantity) }} {{ line.unit || '' }}</text>
              </view>

              <view class="field">
                <text class="field-label">最终供应商</text>
                <picker
                  v-if="detail.canEdit"
                  :range="suppliers"
                  range-key="supplierName"
                  :value="supplierIndex(line)"
                  @change="changeSupplier(line, $event)"
                >
                  <view :class="['picker-box', { placeholder: !line.supplierId }]">
                    <text>{{ line.supplierName || '请选择启用供应商' }}</text>
                    <uni-icons type="down" size="15" color="#64748b" />
                  </view>
                </picker>
                <text v-else class="readonly-value">{{ line.supplierName || '-' }}</text>
              </view>

              <view class="price-grid">
                <view class="price-cell">
                  <text class="field-label">系统含税单价</text>
                  <text :class="['system-price', { danger: systemPriceStatus(line) === 'conflict' }]">
                    {{ systemPriceLabel(line) }}
                  </text>
                </view>
                <view class="price-cell">
                  <text class="field-label">采购含税单价</text>
                  <input
                    v-if="detail.canEdit"
                    v-model="line.unitPriceText"
                    class="price-input"
                    type="digit"
                    placeholder="请输入单价"
                    @input="syncPriceComparison(line)"
                  />
                  <text v-else class="readonly-value">{{ price(line.unitPrice) }}</text>
                  <text v-if="line.priceComparison?.result === 'different'" class="price-difference">
                    差额 {{ signedPrice(line.priceComparison.difference) }}
                  </text>
                </view>
              </view>

              <view class="line-footer">
                <button v-if="drawingUrl(line)" class="drawing-button" @click="openDrawing(line)">查看图纸</button>
                <text>含税小计 <text class="strong">{{ money(lineTotal(line)) }}</text></text>
              </view>
            </view>
          </view>
          <view v-else class="empty-state">当前批次没有重采零件。</view>

          <view v-if="detail.canEdit && selectableLaunchNodes.length" class="approval-section">
            <view class="section-head">
              <text>本次审批人员</text>
              <text>提交后冻结审批计划</text>
            </view>
            <view v-for="node in selectableLaunchNodes" :key="launchNodeCode(node)" class="field">
              <text class="field-label">{{ launchNodeName(node) }}{{ isLaunchNodeRequired(node) ? '（必选）' : '' }}</text>
              <picker
                :range="launchNodeCandidateUsers(node)"
                range-key="displayLabel"
                :value="approverIndex(node)"
                @change="changeApprover(node, $event)"
              >
                <view :class="['picker-box', { placeholder: !approverSelections[launchNodeCode(node)] }]">
                  <text>{{ selectedApproverLabel(node) }}</text>
                  <uni-icons type="down" size="15" color="#64748b" />
                </view>
              </picker>
            </view>
          </view>

          <view v-if="detail.approvalProgress.length" class="progress-section">
            <view class="section-head"><text>审批进度</text></view>
            <view v-for="node in detail.approvalProgress" :key="node.nodeCode || node.node_code" class="progress-row">
              <view :class="['progress-dot', approvalTone(node)]" />
              <view>
                <text>{{ node.nodeName || node.node_name || '-' }}</text>
                <text>{{ approvalDescription(node) }}</text>
              </view>
            </view>
          </view>

          <view v-if="detail.executionOrders.length" class="execution-section">
            <view class="section-head"><text>已生成执行订单</text></view>
            <view v-for="order in detail.executionOrders" :key="order.orderId || order.order_id" class="execution-row">
              <text>{{ order.orderNo || order.order_no || '-' }}</text>
              <text>{{ order.supplierName || order.supplier_name || '-' }}</text>
            </view>
          </view>
          <view class="scroll-space" />
        </scroll-view>

        <view class="sheet-actions">
          <button class="secondary-button" :disabled="submitting" @click="close">关闭</button>
          <button v-if="detail.canClaim" class="secondary-button claim" :disabled="submitting" @click="claimBatch">
            {{ submitting ? '处理中...' : '领取处理' }}
          </button>
          <button v-if="detail.canEdit" class="secondary-button" :disabled="submitting" @click="saveDraft()">
            {{ submitting ? '处理中...' : '保存草稿' }}
          </button>
          <button v-if="detail.canEdit" class="primary-button" :disabled="submitting" @click="submitApproval">
            {{ submitting ? '提交中...' : '提交采购主管审批' }}
          </button>
        </view>
      </template>
      <drawing-preview-dialog ref="drawingPreviewDialog" />
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { API_CODE_SUCCESS } from '../../constants/app'
import { manualDispatchApi } from '../../../../api/purchase/manualDispatch'
import { useToast } from '../../hooks/useToast'
import DrawingPreviewDialog from '../../../../components/drawing-preview-dialog/drawing-preview-dialog.vue'
import {
  drawingFileNameFromDisposition,
  drawingAuthHeader,
  drawingResourceMimeType,
  drawingResourcePreviewUrl,
  drawingResourceText,
  fetchDrawingPreviewResource,
  isDxfDrawingResource,
  isImageDrawingResource,
  resolveDrawingFileUrl
} from '../../../../utils/drawingPreviewResource'

const props = defineProps({
  orderId: { type: [Number, String], default: '' },
  openRequest: { type: Number, default: 0 },
})
const emit = defineEmits(['updated', 'closed'])
const toast = useToast()
const popup = ref(null)
const drawingPreviewDialog = ref(null)
const loading = ref(false)
const loadError = ref('')
const submitting = ref(false)
const message = ref('')
const detail = ref(defaultDetail())
const suppliers = ref([])
const launchNodes = ref([])
const approverSelections = reactive({})
let loadSequence = 0

const selectableLaunchNodes = computed(() => launchNodes.value.filter((node) => {
  const mode = node.selectionMode || node.selection_mode
  const canOverride = node.allowSubmitterOverride === true || node.allow_submitter_override === true
  return launchNodeCandidateUsers(node).length > 0 && (mode === 'role_user_select' || canOverride)
}))

const unavailableLaunchNode = computed(() => launchNodes.value.find((node) => (
  isLaunchNodeRequired(node) && launchNodeCandidateUsers(node).length === 0
)))

watch(() => props.openRequest, async (request) => {
  if (!request || !positiveInteger(props.orderId)) return
  popup.value?.open('bottom')
  await loadDetail()
})

function defaultDetail() {
  return { lines: [], approvalProgress: [], executionOrders: [] }
}

function responseData(response) {
  if (response?.code !== undefined && Number(response.code) !== API_CODE_SUCCESS) {
    throw new Error(response.msg || response.message || 'ERP 操作失败')
  }
  return response?.data ?? response ?? {}
}

async function loadDetail() {
  const orderId = positiveInteger(props.orderId)
  if (!orderId) {
    loadError.value = '缺少 ERP 订单 ID，无法打开重采单。'
    return
  }
  const sequence = ++loadSequence
  loading.value = true
  loadError.value = ''
  try {
    const response = await manualDispatchApi.getByOrder(orderId)
    if (sequence !== loadSequence) return
    const source = responseData(response)
    detail.value = normalizeDetail(source)
    suppliers.value = []
    launchNodes.value = []
    resetApproverSelections()
    if (detail.value.canEdit) {
      const [supplierResponse, launchResponse] = await Promise.all([
        manualDispatchApi.listSuppliers(),
        manualDispatchApi.getLaunchConfig(),
      ])
      if (sequence !== loadSequence) return
      suppliers.value = normalizeList(responseData(supplierResponse)).map(normalizeSupplier)
      launchNodes.value = normalizeList(responseData(launchResponse).nodes || responseData(launchResponse)).map((node) => ({ ...node }))
      resetApproverSelections()
      await hydrateSystemPrices()
    }
  } catch (error) {
    if (sequence === loadSequence) loadError.value = error?.message || '重采单读取失败，请重试。'
  } finally {
    if (sequence === loadSequence) loading.value = false
  }
}

function normalizeDetail(source = {}) {
  return {
    ...source,
    lines: normalizeList(source.lines).map((line) => ({
      ...line,
      supplierId: positiveInteger(line.supplierId ?? line.supplier_id) || null,
      supplierName: line.supplierName || line.supplier_name || '',
      unitPrice: nullableNumber(line.unitPrice ?? line.unit_price),
      unitPriceText: line.unitPrice === null || line.unitPrice === undefined
        ? (line.unit_price === null || line.unit_price === undefined ? '' : String(line.unit_price))
        : String(line.unitPrice),
      systemPriceSnapshot: line.systemPriceSnapshot || line.system_price_snapshot || {},
      priceComparison: line.priceComparison || line.price_comparison || {},
      pricingBasis: line.pricingBasis || line.pricing_basis || {},
    })),
    approvalProgress: normalizeList(source.approvalProgress || source.approval_progress),
    executionOrders: normalizeList(source.executionOrders || source.execution_orders),
  }
}

function normalizeSupplier(source = {}) {
  return {
    ...source,
    supplierId: positiveInteger(source.supplierId ?? source.supplier_id),
    supplierName: source.supplierName || source.supplier_name || '',
    supplierCode: source.supplierCode || source.supplier_code || '',
  }
}

function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.items)) return value.items
  return []
}

function positiveInteger(value) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? number : 0
}

function nullableNumber(value) {
  if (value === '' || value === null || value === undefined) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function draftPayload() {
  return {
    expectedVersion: Number(detail.value.statusVersion || detail.value.status_version || 0),
    lines: detail.value.lines.map((line) => ({
      lineId: positiveInteger(line.lineId ?? line.line_id),
      supplierId: positiveInteger(line.supplierId) || null,
      unitPrice: nullableNumber(line.unitPriceText),
    })),
  }
}

async function claimBatch() {
  submitting.value = true
  try {
    await manualDispatchApi.claim(detail.value.batchId || detail.value.batch_id, {
      expectedVersion: Number(detail.value.statusVersion || detail.value.status_version || 0),
    })
    message.value = '已领取该直派批次。'
    toast.showSuccessToast('已领取该直派批次')
    await loadDetail()
    emit('updated')
  } catch (error) {
    toast.showErrorToast(error?.message || '领取失败')
  } finally {
    submitting.value = false
  }
}

async function saveDraft({ silent = false } = {}) {
  submitting.value = true
  try {
    syncAllLinePrices()
    const response = await manualDispatchApi.saveDraft(detail.value.batchId || detail.value.batch_id, draftPayload())
    const result = responseData(response)
    detail.value.statusVersion = Number(result.statusVersion ?? result.status_version ?? detail.value.statusVersion ?? 0)
    if (!silent) toast.showSuccessToast('直派草稿已保存')
    emit('updated')
    return true
  } catch (error) {
    toast.showErrorToast(error?.message || '草稿保存失败')
    return false
  } finally {
    submitting.value = false
  }
}

async function submitApproval() {
  syncAllLinePrices()
  const invalid = detail.value.lines.find((line) => !positiveInteger(line.supplierId) || !(nullableNumber(line.unitPriceText) > 0))
  if (invalid) {
    toast.showErrorToast(`请完整填写重采行 ${invalid.lineNo || invalid.line_no || '-'} 的供应商和含税单价`)
    return
  }
  const conflict = detail.value.lines.find((line) => systemPriceStatus(line) === 'conflict')
  if (conflict) {
    toast.showErrorToast(`重采行 ${conflict.lineNo || conflict.line_no || '-'} 匹配到多条有效系统价`)
    return
  }
  if (unavailableLaunchNode.value) {
    toast.showErrorToast(`${launchNodeName(unavailableLaunchNode.value)}没有有效候选审批人`)
    return
  }
  const missingNode = selectableLaunchNodes.value.find((node) => (
    isLaunchNodeRequired(node) && !positiveInteger(approverSelections[launchNodeCode(node)])
  ))
  if (missingNode) {
    toast.showErrorToast(`请选择${launchNodeName(missingNode)}的审批人`)
    return
  }
  const confirmed = await confirmSubmit()
  if (!confirmed) return
  submitting.value = true
  try {
    const savedResponse = await manualDispatchApi.saveDraft(detail.value.batchId || detail.value.batch_id, draftPayload())
    const saved = responseData(savedResponse)
    const version = Number(saved.statusVersion ?? saved.status_version ?? detail.value.statusVersion ?? 0)
    await manualDispatchApi.submit(detail.value.batchId || detail.value.batch_id, {
      expectedVersion: version,
      approverOverrides: buildApproverOverrides(),
    })
    toast.showSuccessToast('已提交采购主管审批')
    await loadDetail()
    emit('updated')
  } catch (error) {
    toast.showErrorToast(error?.message || '提交审批失败')
  } finally {
    submitting.value = false
  }
}

function confirmSubmit() {
  return new Promise((resolve) => {
    uni.showModal({
      title: '提交审批',
      content: '提交后方案将锁定，并依次交由采购主管、董事长审批。确认提交吗？',
      confirmText: '确认提交',
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false),
    })
  })
}

function supplierIndex(line) {
  const index = suppliers.value.findIndex((item) => Number(item.supplierId) === Number(line.supplierId))
  return index >= 0 ? index : 0
}

async function changeSupplier(line, event = {}) {
  const supplier = suppliers.value[Number(event.detail?.value)]
  if (!supplier) return
  line.supplierId = supplier.supplierId
  line.supplierName = supplier.supplierName
  line.supplierCode = supplier.supplierCode
  line.unitPrice = null
  line.unitPriceText = ''
  line.systemPriceSnapshot = { matchStatus: 'loading' }
  line.priceComparison = {}
  await matchSystemPrice(line, supplier.supplierId, true)
}

async function hydrateSystemPrices() {
  await Promise.all(detail.value.lines.filter((line) => positiveInteger(line.supplierId)).map((line) => (
    matchSystemPrice(line, line.supplierId, false)
  )))
}

async function matchSystemPrice(line, supplierId, useAsDefault) {
  line.systemPriceLoading = true
  try {
    const response = await manualDispatchApi.getSystemPrice(
      detail.value.batchId || detail.value.batch_id,
      line.lineId || line.line_id,
      supplierId,
    )
    if (Number(line.supplierId) !== Number(supplierId)) return
    const result = responseData(response)
    line.systemPriceSnapshot = result
    line.priceComparison = result.priceComparison || result.price_comparison || {}
    line.pricingBasis = {
      ...(line.pricingBasis || {}),
      unit: result.pricingUnit ?? result.pricing_unit,
      weightKg: result.weightKg ?? result.weight_kg,
      longFeeRuleId: result.longFeeRuleId ?? result.long_fee_rule_id,
      longFeePrice: result.longFeePrice ?? result.long_fee_price,
    }
    if (useAsDefault || !line.unitPriceText) {
      const matchedPrice = systemPriceStatus(line) === 'matched' ? result.unitPrice ?? result.unit_price : null
      line.unitPrice = nullableNumber(matchedPrice)
      line.unitPriceText = matchedPrice === null || matchedPrice === undefined ? '' : String(matchedPrice)
    }
    syncPriceComparison(line)
  } catch (error) {
    line.systemPriceSnapshot = { matchStatus: 'unavailable', message: error?.message }
  } finally {
    line.systemPriceLoading = false
  }
}

function syncAllLinePrices() {
  detail.value.lines.forEach((line) => syncPriceComparison(line))
}

function syncPriceComparison(line) {
  line.unitPrice = nullableNumber(line.unitPriceText)
  const systemPrice = nullableNumber(line.systemPriceSnapshot?.unitPrice ?? line.systemPriceSnapshot?.unit_price)
  if (systemPrice === null) {
    line.priceComparison = { result: 'no_system_price', difference: null }
    return
  }
  const difference = Number(line.unitPrice || 0) - systemPrice
  line.priceComparison = {
    result: Math.abs(difference) < 0.0000005 ? 'same' : 'different',
    difference,
  }
}

function systemPriceStatus(line) {
  return String(line.systemPriceSnapshot?.matchStatus || line.systemPriceSnapshot?.match_status || '')
}

function systemPriceLabel(line) {
  if (!line.supplierId) return '请选择供应商后匹配'
  if (line.systemPriceLoading || systemPriceStatus(line) === 'loading') return '正在匹配...'
  if (systemPriceStatus(line) === 'matched') return price(line.systemPriceSnapshot?.unitPrice ?? line.systemPriceSnapshot?.unit_price)
  if (systemPriceStatus(line) === 'conflict') return '多条有效价冲突'
  return '暂无系统价'
}

function resetApproverSelections() {
  Object.keys(approverSelections).forEach((key) => delete approverSelections[key])
  selectableLaunchNodes.value.forEach((node) => {
    approverSelections[launchNodeCode(node)] = ''
  })
}

function launchNodeCode(node = {}) {
  return node.nodeCode || node.node_code || ''
}

function launchNodeName(node = {}) {
  return node.nodeName || node.node_name || '审批节点'
}

function isLaunchNodeRequired(node = {}) {
  return (node.selectionMode || node.selection_mode) === 'role_user_select'
}

function launchNodeCandidateUsers(node = {}) {
  const seen = new Set()
  return normalizeList(node.candidateUsers || node.candidate_users).map((user) => {
    const userId = positiveInteger(user.userId ?? user.user_id)
    const name = user.nickName || user.nick_name || user.userName || user.user_name || userId
    const postNames = normalizeList(user.postNames || user.post_names)
    const scope = [user.deptName || user.dept_name, ...postNames].filter(Boolean).join(' / ')
    return { ...user, userId, displayLabel: scope ? `${name}（${scope}）` : String(name || '-') }
  }).filter((user) => user.userId && !seen.has(user.userId) && seen.add(user.userId))
}

function approverIndex(node) {
  const users = launchNodeCandidateUsers(node)
  const index = users.findIndex((user) => user.userId === positiveInteger(approverSelections[launchNodeCode(node)]))
  return index >= 0 ? index : 0
}

function changeApprover(node, event = {}) {
  const selected = launchNodeCandidateUsers(node)[Number(event.detail?.value)]
  approverSelections[launchNodeCode(node)] = selected?.userId || ''
}

function selectedApproverLabel(node) {
  const userId = positiveInteger(approverSelections[launchNodeCode(node)])
  const selected = launchNodeCandidateUsers(node).find((user) => user.userId === userId)
  return selected?.displayLabel || (isLaunchNodeRequired(node) ? '必须选择一名审批人' : '不选择则按流程自动分配')
}

function buildApproverOverrides() {
  return selectableLaunchNodes.value.flatMap((node) => {
    const userId = positiveInteger(approverSelections[launchNodeCode(node)])
    return userId ? [{ nodeCode: launchNodeCode(node), roleIds: [], userIds: [userId] }] : []
  })
}

function materialLabel(line = {}) {
  return line.materialNo || line.material_no || line.partNo || line.part_no || '-'
}

function materialMeta(line = {}) {
  return [line.materialName || line.material_name || line.partName || line.part_name, line.materialMark || line.material_mark, line.specification]
    .filter(Boolean).join(' · ') || '-'
}

function lineKey(line = {}, index = 0) {
  return line.lineId || line.line_id || line.lineNo || line.line_no || index
}

function lineTotal(line = {}) {
  const unitPrice = nullableNumber(line.unitPriceText) || 0
  const basis = line.pricingBasis || {}
  const weight = nullableNumber(basis.weightKg ?? basis.weight_kg)
  if (weight !== null) {
    return weight * unitPrice + Number(line.quantity || 0) * Number(basis.longFeePrice ?? basis.long_fee_price ?? 0)
  }
  return Number(line.quantity || 0) * unitPrice
}

function drawingSourceRecords(line = {}) {
  const attachments = line.technicalAttachments || line.technical_attachments || {}
  const snapshot = line.drawingSnapshot || line.drawing_snapshot || {}
  return [line, attachments, snapshot].filter((item) => item && typeof item === 'object' && !Array.isArray(item))
}

function drawingField(line = {}, ...keys) {
  for (const source of drawingSourceRecords(line)) {
    for (const key of keys) {
      const value = source[key]
      if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim()
    }
  }
  return ''
}

function drawingUrl(line = {}, preferred = 'preview') {
  const previewUrl = drawingField(line, 'imagePreviewUrl', 'image_preview_url', 'drawingPreviewUrl', 'drawing_preview_url', 'previewUrl', 'preview_url')
  const downloadUrl = drawingField(line, 'imageDownloadUrl', 'image_download_url', 'drawingDownloadUrl', 'drawing_download_url', 'downloadUrl', 'download_url')
  return preferred === 'download' ? downloadUrl : previewUrl
}

function drawingFileName(line = {}) {
  return drawingField(line, 'drawingFileName', 'drawing_file_name', 'imageFileName', 'image_file_name', 'fileName', 'file_name') || materialLabel(line)
}

async function openDrawing(line) {
  const url = absoluteUrl(drawingUrl(line))
  if (!url) return toast.showErrorToast('当前图纸缺少可预览地址')
  uni.showLoading({ title: '加载图纸', mask: true })
  try {
    const result = await fetchDrawingPreviewResource(url, { label: '图纸加载失败' })
    const fileName = drawingFileNameFromDisposition(result, drawingFileName(line))
    const contentType = drawingResourceMimeType(result, result.contentType || responseHeader(result, 'content-type'))
    uni.hideLoading()
    if (isImageDrawingResource({ ...result, contentType, url, fileName }) || isImageDrawing(line, url, result)) {
      const previewResource = await drawingResourcePreviewUrl(result, contentType || 'image/png', fileName)
      const previewUrl = previewResource.imageUrl
      if (!previewUrl) throw new Error('图纸图片预览失败')
      drawingPreviewDialog.value?.open({
        mode: 'image',
        title: materialLabel(line) || '采购图纸',
        fileName,
        imageUrl: previewUrl,
        releaseUrl: previewResource.releaseUrl,
      })
      return
    }
    const dxfText = await drawingResourceText(result)
    result.text = dxfText
    if (await isDxfDrawingResource(result, [url, fileName, drawingUrl(line, 'preview'), drawingUrl(line, 'download')])) {
      drawingPreviewDialog.value?.open({
        mode: 'dxf',
        title: materialLabel(line) || '采购图纸',
        fileName,
        dxfText,
      })
      return
    }
    drawingPreviewDialog.value?.open({
      title: materialLabel(line) || '采购图纸',
      fileName,
      notice: '移动端暂不支持该图纸格式，请在后台查看预览。',
    })
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸加载失败')
  }
}

function downloadDrawingFile(url) {
  const header = drawingAuthHeader()
  // #ifdef H5
  if (typeof fetch === 'function' && globalThis?.URL?.createObjectURL) {
    return fetchDrawingFileInBrowser(url, header)
  }
  // #endif
  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url,
      header,
      success: resolve,
      fail: reject,
    })
  })
}

async function fetchDrawingFileInBrowser(url, header = {}) {
  const response = await fetch(url, { headers: header, cache: 'no-store' })
  const contentType = response.headers.get('content-type') || ''
  if (!response.ok) throw new Error(await drawingFetchResponseMessage(response, '图纸加载失败'))
  const blob = await response.blob()
  await assertDrawingBlob(blob, contentType)
  const objectUrl = URL.createObjectURL(blob)
  return {
    statusCode: API_CODE_SUCCESS,
    tempFilePath: objectUrl,
    filePath: objectUrl,
    header: { 'content-type': contentType || blob.type || '' },
    __objectUrl: objectUrl,
  }
}

function responseHeader(response = {}, headerName = '') {
  const headers = response.header || response.headers || {}
  const target = String(headerName || '').toLowerCase()
  const matchedKey = Object.keys(headers).find((key) => key.toLowerCase() === target)
  return matchedKey ? String(headers[matchedKey] || '') : ''
}

function isImageDrawing(line = {}, url = '', response = {}) {
  const contentType = responseHeader(response, 'content-type').toLowerCase()
  if (contentType.startsWith('image/')) return true
  return [url, drawingFileName(line), drawingUrl(line, 'preview'), drawingUrl(line, 'download')]
    .some((value) => /\.(png|jpe?g|gif|bmp|webp)(?:[?#].*)?$/i.test(String(value || '')))
}

async function drawingFetchResponseMessage(response, label) {
  const fallback = `${label}：HTTP ${response.status}`
  try {
    const text = await response.text()
    if (!text) return fallback
    try {
      const payload = JSON.parse(text)
      const detail = Array.isArray(payload.detail) ? payload.detail.join('; ') : payload.detail
      return String(payload.msg ?? payload.message ?? detail ?? fallback)
    } catch (_error) {
      const normalized = text.trim().toLowerCase()
      return normalized.startsWith('<!doctype') || normalized.startsWith('<html') ? fallback : text
    }
  } catch (_error) {
    return fallback
  }
}

async function assertDrawingBlob(blob, contentType = '') {
  const normalizedType = String(contentType || blob.type || '').toLowerCase()
  const shouldInspectText = normalizedType.includes('application/json') || normalizedType.startsWith('text/') || (
    !normalizedType.startsWith('image/') && !normalizedType.includes('pdf') && blob.size > 0 && blob.size < 16_384
  )
  if (!shouldInspectText) return
  const text = await blob.text()
  const normalized = text.trim().toLowerCase()
  if (normalizedType.includes('text/html') || normalized.startsWith('<!doctype') || normalized.startsWith('<html')) {
    throw new Error('图纸加载失败：接口返回了页面内容，请检查预览地址或权限。')
  }
  try {
    const payload = JSON.parse(text)
    const detail = Array.isArray(payload.detail) ? payload.detail.join('; ') : payload.detail
    if (payload.success === false || payload.code || payload.msg || payload.message || detail) {
      throw new Error(String(payload.msg ?? payload.message ?? detail ?? '图纸加载失败'))
    }
  } catch (error) {
    if (error instanceof SyntaxError) return
    throw error
  }
}

function releaseObjectUrl(url = '') {
  if (!url || !globalThis?.URL?.revokeObjectURL) return
  globalThis.setTimeout(() => globalThis.URL.revokeObjectURL(url), 60_000)
}

function absoluteUrl(value) {
  return resolveDrawingFileUrl(value)
}

function approvalTone(node = {}) {
  const status = String(node.status || '').toLowerCase()
  if (status === 'approved') return 'success'
  if (status === 'rejected') return 'error'
  if (status === 'pending') return 'active'
  return 'muted'
}

function approvalDescription(node = {}) {
  return [node.actionUserName || node.action_user_name, node.actionComment || node.action_comment, formatDate(node.completedAt || node.completed_at)]
    .filter((value) => value && value !== '-').join(' · ') || '等待处理'
}

function statusLabel(status) {
  return {
    draft: '待采购填写',
    approval_pending: '审批中',
    returned: '退回修改',
    executing: '正在落单',
    completed: '已完成直派',
    blocked: '数据异常阻断',
  }[status] || status || '-'
}

function formatDate(value) {
  const text = String(value || '').trim()
  if (!text) return '-'
  return text.slice(0, 10)
}

function formatQuantity(value) {
  const number = Number(value || 0)
  return Number.isInteger(number) ? String(number) : number.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
}

function money(value) {
  return `¥ ${Number(value || 0).toFixed(2)}`
}

function price(value) {
  if (value === null || value === undefined || value === '') return '-'
  return Number(value).toFixed(6).replace(/0+$/, '').replace(/\.$/, '')
}

function signedPrice(value) {
  const amount = Number(value || 0)
  return `${amount > 0 ? '+' : ''}${price(amount)}`
}

function close() {
  popup.value?.close()
}

function handlePopupChange(event = {}) {
  if (event.show) return
  loadSequence += 1
  detail.value = defaultDetail()
  suppliers.value = []
  launchNodes.value = []
  message.value = ''
  loadError.value = ''
  resetApproverSelections()
  emit('closed')
}
</script>

<style scoped>
.dispatch-sheet {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: min(92vh, 1320rpx);
  max-height: calc(100vh - env(safe-area-inset-top) - 24rpx);
  overflow: hidden;
  border-radius: 20rpx 20rpx 0 0;
  background: #fff;
}

.sheet-head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  padding: 28rpx 28rpx 24rpx;
  border-bottom: 1rpx solid #e2e8f0;
}

.sheet-heading { display: flex; min-width: 0; flex-direction: column; gap: 5rpx; }
.sheet-kicker { color: #b45309; font-size: 22rpx; font-weight: 700; }
.sheet-title { overflow: hidden; color: #172033; font-size: 35rpx; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
.sheet-subtitle { color: #64748b; font-size: 24rpx; }
.icon-button { display: flex; flex: none; width: 64rpx; height: 64rpx; min-height: 64rpx; margin: 0; padding: 0; align-items: center; justify-content: center; border: 0; background: transparent; font-size: 0; line-height: 1; }
.icon-button :deep(.uni-icons) { display: flex; width: 100%; height: 100%; align-items: center; justify-content: center; line-height: 1; }
.icon-button::after, .retry-button::after, .drawing-button::after, .sheet-actions button::after { border: 0; }

.sheet-scroll { min-height: 0; flex: 1; padding: 24rpx 26rpx 0; box-sizing: border-box; }
.sheet-state { display: flex; min-height: 320rpx; flex: 1; align-items: center; justify-content: center; gap: 12rpx; color: #64748b; font-size: 26rpx; }
.sheet-state.error { flex-direction: column; padding: 36rpx; color: #b91c1c; text-align: center; }
.retry-button { min-height: 66rpx; margin: 8rpx 0 0; padding: 0 24rpx; border: 1rpx solid #fecaca; border-radius: 8rpx; color: #b91c1c; background: #fff; font-size: 24rpx; }

.notice { display: flex; flex-direction: column; gap: 6rpx; margin-bottom: 18rpx; padding: 18rpx 20rpx; border: 1rpx solid; border-radius: 8rpx; font-size: 24rpx; line-height: 1.5; }
.notice.success { border-color: #bbf7d0; color: #15803d; background: #f0fdf4; }
.notice.warning { border-color: #fed7aa; color: #9a3412; background: #fff7ed; }
.notice.error { border-color: #fecaca; color: #b91c1c; background: #fef2f2; }

.summary-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12rpx; }
.summary-item { display: flex; min-width: 0; min-height: 104rpx; flex-direction: column; justify-content: center; gap: 7rpx; padding: 16rpx 18rpx; border: 1rpx solid #dbe3ee; border-radius: 8rpx; background: #f8fafc; box-sizing: border-box; }
.summary-item text { color: #64748b; font-size: 22rpx; }
.summary-item .strong { overflow: hidden; color: #5b3a08; font-size: 27rpx; text-overflow: ellipsis; white-space: nowrap; }
.context-row { display: flex; flex-wrap: wrap; gap: 10rpx; padding: 16rpx 2rpx 2rpx; }
.context-row text { padding: 6rpx 12rpx; border: 1rpx solid #bfdbfe; border-radius: 999rpx; color: #1d4ed8; background: #eff6ff; font-size: 21rpx; }

.section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 16rpx; margin: 28rpx 0 14rpx; }
.section-head > text:first-child { color: #172033; font-size: 27rpx; font-weight: 800; }
.section-head > text:last-child { color: #64748b; font-size: 21rpx; }
.line-list { display: flex; flex-direction: column; gap: 16rpx; }
.line-card { padding: 20rpx; border: 1rpx solid #dbe3ee; border-radius: 8rpx; background: #fff; }
.line-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 18rpx; padding-bottom: 16rpx; border-bottom: 1rpx solid #edf2f7; }
.line-head > view { display: flex; min-width: 0; flex-direction: column; gap: 5rpx; }
.line-no { color: #8a5a12; font-size: 22rpx; font-weight: 700; }
.line-material { overflow-wrap: anywhere; color: #172033; font-size: 27rpx; font-weight: 800; }
.line-spec { overflow-wrap: anywhere; color: #64748b; font-size: 22rpx; }
.line-quantity { flex: none; color: #334155; font-size: 24rpx; font-weight: 700; }
.field { display: flex; flex-direction: column; gap: 10rpx; margin-top: 18rpx; }
.field-label { color: #475569; font-size: 22rpx; font-weight: 600; }
.picker-box, .price-input, .readonly-value { display: flex; min-height: 72rpx; align-items: center; justify-content: space-between; padding: 0 18rpx; border: 1rpx solid #cbd5e1; border-radius: 8rpx; color: #172033; background: #fff; box-sizing: border-box; font-size: 24rpx; }
.picker-box.placeholder { color: #94a3b8; }
.price-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14rpx; margin-top: 18rpx; }
.price-cell { display: flex; min-width: 0; flex-direction: column; gap: 10rpx; }
.system-price { display: flex; min-height: 72rpx; align-items: center; overflow-wrap: anywhere; color: #7c4a03; font-size: 23rpx; }
.system-price.danger { color: #b91c1c; }
.price-input { width: 100%; }
.price-difference { color: #b45309; font-size: 21rpx; }
.line-footer { display: flex; min-height: 56rpx; align-items: flex-end; justify-content: space-between; gap: 16rpx; margin-top: 14rpx; color: #64748b; font-size: 22rpx; }
.line-footer .strong { color: #172033; font-size: 26rpx; }
.strong { font-weight: 700; }
.drawing-button { min-height: 54rpx; margin: 0; padding: 0 16rpx; border: 1rpx solid #bfdbfe; border-radius: 8rpx; color: #1d4ed8; background: #eff6ff; font-size: 22rpx; line-height: 54rpx; }
.empty-state { padding: 40rpx 20rpx; border: 1rpx dashed #cbd5e1; border-radius: 8rpx; color: #64748b; text-align: center; font-size: 24rpx; }

.approval-section, .progress-section, .execution-section { margin-top: 24rpx; padding-top: 2rpx; border-top: 1rpx solid #e2e8f0; }
.progress-row { display: flex; align-items: flex-start; gap: 14rpx; padding: 14rpx 4rpx; }
.progress-dot { flex: none; width: 16rpx; height: 16rpx; margin-top: 8rpx; border-radius: 50%; background: #cbd5e1; }
.progress-dot.success { background: #16a34a; }
.progress-dot.error { background: #dc2626; }
.progress-dot.active { background: #2563eb; }
.progress-row > view:last-child { display: flex; min-width: 0; flex-direction: column; gap: 4rpx; }
.progress-row text:first-child { color: #172033; font-size: 24rpx; font-weight: 700; }
.progress-row text:last-child { color: #64748b; font-size: 21rpx; }
.execution-row { display: flex; align-items: center; justify-content: space-between; gap: 18rpx; padding: 16rpx 18rpx; border: 1rpx solid #bbf7d0; border-radius: 8rpx; color: #166534; background: #f0fdf4; font-size: 23rpx; }
.execution-row + .execution-row { margin-top: 10rpx; }
.scroll-space { height: 32rpx; }

.sheet-actions { display: flex; flex: none; justify-content: flex-end; gap: 12rpx; padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #e2e8f0; background: #fff; }
.sheet-actions button { min-width: 0; min-height: 72rpx; margin: 0; padding: 0 20rpx; border-radius: 8rpx; font-size: 23rpx; line-height: 72rpx; white-space: nowrap; }
.secondary-button { border: 1rpx solid #cbd5e1; color: #334155; background: #fff; }
.secondary-button.claim { border-color: #93c5fd; color: #1d4ed8; background: #eff6ff; }
.primary-button { flex: 1; border: 1rpx solid #166534; color: #fff; background: #166534; }
.sheet-actions button[disabled] { opacity: .55; }
</style>
