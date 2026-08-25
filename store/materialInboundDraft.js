import { ref } from 'vue'

const inboundDetails = ref([])

function inferProcessorDeliveryDetailId(item = {}) {
  if (item.processorDeliveryDetailId != null) return item.processorDeliveryDetailId
  const match = /^processor-(\d+)$/.exec(String(item.key || ''))
  return match ? Number(match[1]) : null
}

function normalizeDetails(details = []) {
  return (Array.isArray(details) ? details : [])
    .map((item, index) => ({
      ...item,
      key: item.key || `inbound-${item.processorDeliveryDetailId || item.supplierDeliveryDetailId || item.orderDetailId || item.materialId || index}`,
      orderId: item.orderId ?? null,
      orderNo: item.orderNo || '',
      orderDetailId: item.orderDetailId ?? null,
      supplierDeliveryId: item.supplierDeliveryId ?? null,
      supplierDeliveryDetailId: item.supplierDeliveryDetailId ?? null,
      processorDeliveryId: item.processorDeliveryId ?? null,
      processorDeliveryDetailId: inferProcessorDeliveryDetailId(item),
      outsourceOrderId: item.outsourceOrderId ?? null,
      outsourceScope: item.outsourceScope ?? '',
      isLastOperation: item.isLastOperation ?? null,
      processId: item.processId ?? null,
      processName: item.processName || '',
      operationId: item.operationId ?? null,
      operationName: item.operationName || '',
      deliveryNo: item.deliveryNo || '',
      batchNo: item.batchNo || '',
      materialId: item.materialId,
      materialNo: item.materialNo || '',
      materialName: item.materialName || '',
      materialMark: item.materialMark || '',
      specification: item.specification || '',
      unit: item.unit || '',
      length: item.length ?? null,
      width: item.width ?? null,
      height: item.height ?? null,
      unitWeight: item.unitWeight ?? null,
      weight: item.weight ?? null,
      actualWeight: item.actualWeight ?? null,
      weightDifference: item.weightDifference ?? null,
      weightMismatch: item.weightMismatch ?? null,
      weightToleranceMinusPercent: item.weightToleranceMinusPercent ?? null,
      weightTolerancePlusPercent: item.weightTolerancePlusPercent ?? null,
      weightToleranceMinusKg: item.weightToleranceMinusKg ?? null,
      weightTolerancePlusKg: item.weightTolerancePlusKg ?? null,
      partnerId: item.partnerId ?? null,
      supplierName: item.supplierName || '',
      orderQuantity: item.orderQuantity ?? 0,
      receivedQuantity: item.receivedQuantity ?? 0,
      returnQuantity: item.returnQuantity ?? 0,
      remainingQuantity: item.remainingQuantity ?? 0,
      moldId: item.moldId ?? null,
      moldNo: item.moldNo || '',
      partId: item.partId ?? null,
      partName: item.partName || '',
      quantityText: item.quantityText ?? '',
      unitPriceText: item.unitPriceText ?? '',
      remark: item.remark ?? '',
    }))
    .filter((item) => {
      const quantity = Number(item.quantityText ?? 0)
      return !Number.isNaN(quantity) && quantity > 0
    })
}

export function useMaterialInboundDraftStore() {
  function replaceInboundDetails(details = []) {
    inboundDetails.value = normalizeDetails(details)
  }

  function upsertInboundDetail(detail) {
    const normalized = normalizeDetails([detail])[0]
    if (!normalized) return

    const next = [...inboundDetails.value]
    const existingIndex = next.findIndex((item) => {
      if (normalized.processorDeliveryDetailId != null) {
        return String(item.processorDeliveryDetailId) === String(normalized.processorDeliveryDetailId)
      }
      if (normalized.supplierDeliveryDetailId != null) {
        return String(item.supplierDeliveryDetailId) === String(normalized.supplierDeliveryDetailId)
      }
      if (normalized.orderDetailId != null) {
        return String(item.orderDetailId) === String(normalized.orderDetailId)
      }
      return String(item.materialId) === String(normalized.materialId)
    })

    if (existingIndex >= 0) {
      next.splice(existingIndex, 1, {
        ...next[existingIndex],
        ...normalized,
        key: next[existingIndex].key || normalized.key,
      })
    } else {
      next.push(normalized)
    }

    inboundDetails.value = next
  }

  function clearInboundDetails() {
    inboundDetails.value = []
  }

  return {
    inboundDetails,
    replaceInboundDetails,
    upsertInboundDetail,
    clearInboundDetails,
  }
}
