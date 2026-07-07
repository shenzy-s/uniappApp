import { ref } from 'vue'

const inboundDetails = ref([])

function normalizeDetails(details = []) {
  return (Array.isArray(details) ? details : [])
    .map((item, index) => ({
      key: item.key || `inbound-${item.orderDetailId || item.materialId || index}`,
      orderId: item.orderId ?? null,
      orderNo: item.orderNo || '',
      orderDetailId: item.orderDetailId ?? null,
      supplierDeliveryId: item.supplierDeliveryId ?? null,
      supplierDeliveryDetailId: item.supplierDeliveryDetailId ?? null,
      deliveryNo: item.deliveryNo || '',
      materialId: item.materialId,
      materialNo: item.materialNo || '',
      materialName: item.materialName || '',
      specification: item.specification || '',
      unit: item.unit || '',
      partnerId: item.partnerId ?? null,
      supplierName: item.supplierName || '',
      orderQuantity: item.orderQuantity ?? 0,
      receivedQuantity: item.receivedQuantity ?? 0,
      returnQuantity: item.returnQuantity ?? 0,
      remainingQuantity: item.remainingQuantity ?? 0,
      moldNo: item.moldNo || '',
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
