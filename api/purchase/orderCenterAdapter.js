const EXCEPTION_STATUSES = new Set([
  'exception',
  'blocked',
  'failed',
  'route_failed',
  'route_partially_failed',
  'supplier_rejected',
  'delivery_exception',
  'quote_exception',
  'exception_reported',
  'supplier_exception_reported',
  'purchase_exception_reported',
  'delivery_exception_reported',
  'manual_required',
  'pending_transfer',
  'supplier_rejected_pending_transfer'
])

const COMPLETED_STATUSES = new Set([
  'completed',
  'closed',
  'done',
  'reconciled',
  'received',
  'inbound_completed',
  'fully_received'
])

const TRACKING_STATUSES = new Set([
  'accepted',
  'order_accepted',
  'supplier_order_accepted',
  'tracking',
  'followup',
  'shipping',
  'delivering',
  'arrival_pending',
  'partially_received',
  'submitted_to_erp',
  'quote_submitted_to_erp',
  'delivery_created',
  'supplier_delivery_created',
  'shipment_created'
])

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

export function purchaseOrderStableStatus(row = {}) {
  const payload = record(row.payload)
  return firstText(
    row.status,
    row.businessStage,
    row.business_stage,
    row.stage,
    payload.status,
    payload.businessStage,
    payload.business_stage
  ).toLowerCase()
}

export function purchaseOrderGroupKey(row = {}) {
  const status = purchaseOrderStableStatus(row)
  if (
    row.exception === true ||
    row.hasException === true ||
    row.has_exception === true ||
    row.blocked === true ||
    EXCEPTION_STATUSES.has(status)
  ) return 'exception'
  if (COMPLETED_STATUSES.has(status)) return 'completed'
  if (TRACKING_STATUSES.has(status)) return 'tracking'
  return 'pending'
}

export function purchaseOrderUpdatedAt(row = {}) {
  const payload = record(row.payload)
  return firstText(
    row.updatedAt,
    row.updated_at,
    row.createdAt,
    row.created_at,
    payload.updatedAt,
    payload.updated_at,
    payload.createdAt,
    payload.created_at
  )
}

export function purchaseOrderMatchesQueryAndDates(
  row = {},
  { keyword = '', dateFrom = '', dateTo = '' } = {}
) {
  const payload = record(row.payload)
  const normalizedKeyword = String(keyword || '').trim().toLowerCase()
  if (normalizedKeyword) {
    const searchable = [
      row.orderNo,
      row.order_no,
      row.purchaseOrderNo,
      row.purchase_order_no,
      row.requestNo,
      row.request_no,
      row.businessNo,
      row.business_no,
      row.designOrderNo,
      row.design_order_no,
      row.moldNo,
      row.mold_no,
      row.moldCode,
      row.projectNo,
      row.supplierName,
      row.supplier_name,
      payload.orderNo,
      payload.requestNo,
      payload.designOrderNo,
      payload.design_order_no,
      payload.moldNo,
      payload.projectNo,
      payload.supplierName,
      payload.supplier_name
    ].map((value) => firstText(value).toLowerCase())
    if (!searchable.some((value) => value.includes(normalizedKeyword))) return false
  }

  if (!dateFrom && !dateTo) return true
  const timestamp = new Date(purchaseOrderUpdatedAt(row)).getTime()
  if (Number.isNaN(timestamp)) return false
  if (dateFrom && timestamp < new Date(`${dateFrom}T00:00:00`).getTime()) return false
  if (dateTo && timestamp > new Date(`${dateTo}T23:59:59`).getTime()) return false
  return true
}
