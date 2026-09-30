<template>
  <uni-popup ref="popup" type="bottom" background-color="#ffffff" safe-area :is-mask-click="!submitting && !uploading" @change="handlePopupChange">
    <view class="sheet">
      <view class="sheet-head">
        <view class="sheet-head-copy">
          <text class="sheet-title">品质归档</text>
          <text class="sheet-subtitle">{{ repairTitle }}</text>
        </view>
        <button class="close-button" :disabled="submitting || uploading" @click="close">×</button>
      </view>
      <scroll-view class="sheet-body" scroll-y :show-scrollbar="true">
        <view class="archive-notice">
          {{ supplierSettlementFinal ? '供应商协商结论已经采购确认；请复核并归档本次分发记录。' : '上报方已确认方案可用，请填写归档说明并闭环异常。' }}
        </view>
        <text class="field-label">归档说明 *</text>
        <textarea v-model="form.comment" class="textarea" placeholder="请填写复检结论和归档原因" />
        <template v-if="!supplierSettlementFinal">
          <text class="field-label">影响金额</text>
          <input v-model="form.impactAmount" class="input" type="digit" placeholder="选填，不能小于 0" />
          <text class="field-label">是否扣款</text>
          <view class="segmented">
            <button :class="form.deductionRequired === 0 ? 'active' : ''" @click="form.deductionRequired = 0">不扣款</button>
            <button :class="form.deductionRequired === 1 ? 'active danger-choice' : ''" @click="form.deductionRequired = 1">扣款</button>
          </view>
          <template v-if="form.deductionRequired === 1">
            <text class="field-label">扣款金额 *</text>
            <input v-model="form.deductionAmount" class="input" type="digit" placeholder="必须大于 0" />
          </template>
        </template>
        <text class="field-label">归档附件</text>
        <text class="upload-hint">可选，最多 5 个</text>
        <view class="upload-list">
          <view v-for="(item, index) in form.attachments" :key="`${item.url}-${index}`">
            <text>{{ item.name || item.fileName }}</text>
            <button @click="removeAttachment(index)">删除</button>
          </view>
        </view>
        <button class="upload-btn" :disabled="uploading || form.attachments.length >= 5" @click="chooseAttachment">
          {{ uploading ? '上传中...' : form.attachments.length >= 5 ? '已达到上限' : '添加附件' }}
        </button>
      </scroll-view>
      <view class="sheet-footer">
        <button class="cancel-btn" :disabled="submitting || uploading" @click="close">取消</button>
        <button class="submit-btn" :disabled="submitting || uploading" @click="submit">{{ submitting ? '提交中...' : '确认归档' }}</button>
      </view>
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { exceptionApi } from '../api/quality/exception'
import { qualityRepairApi } from '../api/quality/repair'
import {
  QUALITY_STAGE_ATTACHMENT_EXTENSIONS,
  chooseFilesCompat,
  fileExtensionAllowed,
  filePickerErrorMessage,
  isFilePickerCancel,
  normalizeChosenFiles
} from '../utils/filePickerCompat'

const emit = defineEmits(['updated'])
const popup = ref(null)
const submitting = ref(false)
const uploading = ref(false)
const repairId = ref('')
const repairNo = ref('')
const supplierSettlementFinal = ref(false)
const form = reactive({ handlingResult: '', comment: '', impactAmount: '', deductionRequired: 0, deductionAmount: '', attachments: [], idempotencyKey: '' })
const repairTitle = computed(() => repairNo.value ? `整修单 ${repairNo.value}` : '品质分发单')

function text(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function hasSupplierSettlement(item = {}) {
  const order = record(item)
  const collaboration = record(order.supplierCollaboration || order.supplier_collaboration)
  const plan = record(order.dispatchPlan || order.dispatch_plan)
  const bindings = Array.isArray(plan.supplierBindings || plan.supplier_bindings) ? (plan.supplierBindings || plan.supplier_bindings) : []
  return Boolean(
    order.supplierSettlementFinal || order.supplier_settlement_final
      || collaboration.supplierId || collaboration.supplier_id
      || collaboration.purchaseOrderId || collaboration.purchase_order_id
      || plan.supplierRequired || plan.supplier_required
      || record(plan.supplierBinding || plan.supplier_binding).supplierId
      || bindings.some((binding) => record(binding).supplierId || record(binding).supplier_id)
  )
}

function createIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (token) => {
    const random = Math.floor(Math.random() * 16)
    return (token === 'x' ? random : (random & 0x3) | 0x8).toString(16)
  })
}

function reset(input = {}) {
  const item = record(input.item || input)
  repairId.value = text(input.repairId, input.repairOrderId, input.repair_order_id, item.repairOrderId, item.repair_order_id)
  repairNo.value = text(input.repairNo, input.repair_no, item.repairNo, item.repair_no)
  supplierSettlementFinal.value = Boolean(input.supplierSettlementFinal ?? input.supplier_settlement_final ?? hasSupplierSettlement(item))
  form.handlingResult = text(input.handlingResult, input.handling_result, item.handlingResult, item.handling_result, item.solutionContent, item.solution_content)
  form.comment = ''
  form.impactAmount = input.impactAmount ?? input.impact_amount ?? item.impactAmount ?? item.impact_amount ?? ''
  form.deductionRequired = Number(input.deductionRequired ?? input.deduction_required ?? item.deductionRequired ?? item.deduction_required) === 1 ? 1 : 0
  form.deductionAmount = input.deductionAmount ?? input.deduction_amount ?? item.deductionAmount ?? item.deduction_amount ?? ''
  form.attachments.splice(0, form.attachments.length)
  form.idempotencyKey = createIdempotencyKey()
}

function handlePopupChange(event) {
  if (!event?.show && !submitting.value && !uploading.value) form.comment = ''
}

function close() {
  if (submitting.value || uploading.value) return
  popup.value?.close()
}

async function open(input = {}) {
  reset(input)
  popup.value?.open?.('bottom')
}

function buildPayload() {
  const comment = text(form.comment)
  if (!comment) throw new Error('请填写归档说明')
  const payload = {
    comment,
    reason: comment,
    handlingResult: text(form.handlingResult) || '品质归档完成',
    attachments: form.attachments,
    idempotencyKey: form.idempotencyKey
  }
  if (!supplierSettlementFinal.value) {
    const impactAmount = form.impactAmount === '' ? undefined : Number(form.impactAmount)
    if (impactAmount !== undefined && (!Number.isFinite(impactAmount) || impactAmount < 0)) throw new Error('影响金额不能小于 0')
    payload.impactAmount = impactAmount
    payload.deductionRequired = form.deductionRequired
    payload.deductionAmount = form.deductionRequired === 1 ? Number(form.deductionAmount) : 0
    if (form.deductionRequired === 1 && (!Number.isFinite(payload.deductionAmount) || payload.deductionAmount <= 0)) throw new Error('扣款金额必须大于 0')
    if (impactAmount !== undefined && payload.deductionAmount > impactAmount) throw new Error('扣款金额不能大于影响金额')
  }
  return payload
}

async function submit() {
  if (submitting.value || uploading.value) return
  try {
    if (!repairId.value) throw new Error('缺少整修单 ID，无法归档')
    const payload = buildPayload()
    submitting.value = true
    await qualityRepairApi.archive(repairId.value, payload)
    popup.value?.close()
    emit('updated')
    uni.showToast({ title: '品质归档完成', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error?.message || '品质归档失败', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

async function chooseAttachment() {
  if (uploading.value || form.attachments.length >= 5) return
  uploading.value = true
  try {
    const chosen = await chooseFilesCompat({ count: 5 - form.attachments.length, extensions: QUALITY_STAGE_ATTACHMENT_EXTENSIONS })
    const picked = normalizeChosenFiles(chosen).slice(0, 5 - form.attachments.length)
    const files = picked.filter((file) => fileExtensionAllowed(file.name, QUALITY_STAGE_ATTACHMENT_EXTENSIONS))
    if (files.length < picked.length) uni.showToast({ title: '已忽略不在品质分发附件支持范围内的文件', icon: 'none' })
    for (const file of files) {
      const result = await exceptionApi.uploadAttachment(file.path, file.name)
      const url = text(result.fileName, result.url)
      if (!url || form.attachments.some((item) => item.url === url)) continue
      form.attachments.push({ name: file.name || result.fileName, fileName: result.fileName, url, previewUrl: result.url })
    }
  } catch (error) {
    if (!isFilePickerCancel(error)) uni.showToast({ title: filePickerErrorMessage(error), icon: 'none' })
  } finally {
    uploading.value = false
  }
}

function removeAttachment(index) {
  form.attachments.splice(index, 1)
}

defineExpose({ open, close })
</script>

<style scoped>
.sheet { width: 100%; max-height: 90vh; border-radius: 28rpx 28rpx 0 0; background: #fff; overflow: hidden; }
.sheet-head { padding: 22rpx 24rpx; border-bottom: 1rpx solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.sheet-head-copy { flex: 1; min-width: 0; }
.sheet-title, .sheet-subtitle { display: block; }
.sheet-title { color: #0f172a; font-size: 31rpx; font-weight: 900; }
.sheet-subtitle { margin-top: 5rpx; color: #64748b; font-size: 21rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.close-button { width: 58rpx; height: 58rpx; margin: 0; padding: 0; border: 0; background: #f1f5f9; color: #64748b; font-size: 38rpx; line-height: 54rpx; }
.sheet-body { max-height: calc(90vh - 220rpx); padding: 20rpx 24rpx; box-sizing: border-box; }
.archive-notice { padding: 16rpx; border-radius: 12rpx; background: #eff6ff; color: #1e40af; font-size: 21rpx; line-height: 1.5; }
.field-label { display: block; margin-top: 17rpx; color: #334155; font-size: 23rpx; font-weight: 800; }
.textarea, .input { width: 100%; margin-top: 8rpx; padding: 14rpx 16rpx; border: 1rpx solid #cbd5e1; border-radius: 14rpx; background: #fff; box-sizing: border-box; color: #0f172a; font-size: 24rpx; }
.textarea { height: 140rpx; }
.textarea.tall { height: 220rpx; }
.segmented { display: flex; gap: 10rpx; margin-top: 8rpx; }
.segmented button { flex: 1; height: 64rpx; margin: 0; border: 1rpx solid #cbd5e1; border-radius: 12rpx; background: #fff; color: #475569; font-size: 22rpx; }
.segmented button.active { border-color: #2563eb; background: #eff6ff; color: #1d4ed8; }
.segmented button.danger-choice.active { border-color: #dc2626; background: #fef2f2; color: #b91c1c; }
.upload-hint { display: block; margin-top: 6rpx; color: #64748b; font-size: 21rpx; }
.upload-list > view { display: flex; align-items: center; gap: 10rpx; margin-top: 10rpx; }
.upload-list text { flex: 1; min-width: 0; color: #475569; font-size: 21rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.upload-list button { width: auto; margin: 0; padding: 0; background: transparent; color: #dc2626; font-size: 21rpx; }
.upload-btn { width: 100%; height: 62rpx; margin: 10rpx 0 0; border: 1rpx dashed #93c5fd; border-radius: 12rpx; background: #eff6ff; color: #2563eb; font-size: 22rpx; }
.sheet-footer { display: flex; gap: 14rpx; padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #e2e8f0; }
.sheet-footer button { flex: 1; height: 74rpx; margin: 0; border-radius: 14rpx; font-size: 25rpx; font-weight: 900; }
.cancel-btn { background: #f1f5f9; color: #475569; }
.submit-btn { background: #2563eb; color: #fff; }
button::after { border: 0; }
button[disabled] { opacity: .5; }
</style>
