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

function objectValues(...values) {
  return values.filter((value) => value && typeof value === 'object' && !Array.isArray(value))
}

function arrayValues(...values) {
  return values.filter(Array.isArray).flat()
}

export function purchaseOrderMoldNo(row = {}) {
  const visited = new Set()

  function fromRecord(source = {}) {
    if (!source || typeof source !== 'object' || visited.has(source)) return ''
    visited.add(source)

    const direct = firstText(
      source.moldNo,
      source.mold_no,
      source.moldNos,
      source.mold_nos,
      source.moldCode,
      source.mold_code,
      source.moldCodes,
      source.mold_codes,
      source.mouldNo,
      source.mould_no,
      source.mouldCode,
      source.mould_code,
      source.modelNo,
      source.model_no,
      source.modelCode,
      source.model_code
    )
    if (direct) return direct

    for (const child of objectValues(
      source.payload,
      source.identifiers,
      source.data,
      source.metadata,
      source.meta,
      source.business,
      source.context,
      source.trace,
      source.order,
      source.request,
      source.extra,
      source.detail
    )) {
      const nested = fromRecord(child)
      if (nested) return nested
    }

    for (const item of arrayValues(
      source.items,
      source.lines,
      source.details,
      source.rows,
      source.assignments,
      source.materials,
      source.events,
      source.children
    )) {
      const nested = fromRecord(item)
      if (nested) return nested
    }

    return ''
  }

  const direct = fromRecord(row)
  if (direct) return direct

  const inferred = firstText(
    row.title,
    row.subtitle,
    row.summary,
    row.description,
    row.businessNo,
    row.business_no,
    row.orderNo,
    row.order_no,
    row.purchaseOrderNo,
    row.purchase_order_no
  ).match(/\b[A-Z]{0,3}M?\d{5,}(?:[-._][A-Z0-9]+)*\b/i)?.[0]

  return inferred || ''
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
      purchaseOrderMoldNo(row),
      row.projectNo,
      row.supplierName,
      row.supplier_name,
      payload.orderNo,
      payload.requestNo,
      payload.designOrderNo,
      payload.design_order_no,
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
