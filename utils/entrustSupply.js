function list(value) { return Array.isArray(value) ? value : [] }
function text(value) { return value == null ? '' : String(value).trim() }
function number(value) { const result = Number(value); return Number.isFinite(result) ? result : 0 }

export function normalizeSupplyTasks(payload) {
  return list(payload).map((row) => ({
    id: row.id,
    partNo: text(row.part_no ?? row.partNo),
    partName: text(row.part_name ?? row.partName),
    moldCode: text(row.mold_code ?? row.moldCode),
    sourceType: text(row.source_type ?? row.sourceType),
    responsibleType: text(row.responsible_type ?? row.responsibleType),
    responsibleName: text(row.responsible_name ?? row.responsibleName),
    materialSupplierName: text(row.material_supplier_name ?? row.materialSupplierName),
    purchaseOrderNo: text(row.purchase_order_no ?? row.purchaseOrderNo),
    qty: number(row.qty),
    status: text(row.status),
    shippedAt: text(row.shipped_at ?? row.shippedAt),
    remark: text(row.remark),
  }))
}

export function normalizeShipments(payload) {
  return list(payload).map((row) => ({
    id: row.id,
    shipmentNo: text(row.shipment_no ?? row.shipmentNo),
    sourceType: text(row.source_type ?? row.sourceType),
    deliveryStatus: text(row.delivery_status ?? row.deliveryStatus),
    logisticsCompany: text(row.logistics_company ?? row.logisticsCompany),
    trackingNo: text(row.tracking_no ?? row.trackingNo),
    shippedAt: text(row.shipped_at ?? row.shippedAt),
    remark: text(row.remark),
    shipToName: text(row.ship_to_name ?? row.shipToName),
    shipToAddress: text(row.ship_to_address ?? row.shipToAddress),
    shipToContact: text(row.ship_to_contact ?? row.shipToContact),
    shipToPhone: text(row.ship_to_phone ?? row.shipToPhone),
    lines: list(row.lines).map((line) => ({
      id: line.id,
      partNo: text(line.part_no ?? line.partNo),
      partName: text(line.part_name ?? line.partName),
      qty: number(line.qty),
      receiptStatus: text(line.receipt_status ?? line.receiptStatus),
      receivedQty: number(line.received_qty ?? line.receivedQty),
      problemNote: text(line.problem_note ?? line.problemNote),
    })),
  }))
}

