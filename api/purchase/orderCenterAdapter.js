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

const TERMINAL_ORDER_STATUSES = new Set([
  ...COMPLETED_STATUSES,
  '3',
  '4',
  'cancelled',
  'canceled'
])

const ARCHIVED_EXCEPTION_STATUSES = new Set([
  'archived',
  'closed'
])

const RESOLVED_EXCEPTION_STATUSES = new Set([
  ...ARCHIVED_EXCEPTION_STATUSES,
  'resolved',
  'cancelled',
  'canceled',
  'completed'
])

const EXCEPTION_CONTEXT_KEYS = [
  'hasOpenException',
  'has_open_exception',
  'openExceptionCount',
  'open_exception_count',
  'exceptionHistory',
  'exception_history',
  'exceptionHistoryCount',
  'exception_history_count'
]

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

function firstDefined(sources, ...keys) {
  for (const source of sources) {
    for (const key of keys) {
      if (source?.[key] !== undefined && source?.[key] !== null) return source[key]
    }
  }
  return undefined
}

function nonNegativeNumber(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback
}

function booleanValue(value, fallback = false) {
  if (value === true || value === 1 || value === '1') return true
  if (value === false || value === 0 || value === '0') return false
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (normalized === 'true') return true
    if (normalized === 'false') return false
  }
  return fallback
}

function positiveInteger(value) {
  if (value === undefined || value === null || String(value).trim() === '') return null
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

function normalizedIntegerList(value) {
  const source = Array.isArray(value)
    ? value
    : (typeof value === 'string' ? value.split(',') : [])
  return [...new Set(source.map(positiveInteger).filter((item) => item !== null))]
}

function exceptionHistoryRows(sources) {
  for (const source of sources) {
    const value = source?.exceptionHistory ?? source?.exception_history
    if (Array.isArray(value)) return value
  }
  return []
}

function hasExceptionContext(row = {}) {
  return EXCEPTION_CONTEXT_KEYS.some((key) => Object.prototype.hasOwnProperty.call(row, key))
}

function exceptionRouteId(source, exceptionId) {
  const normalizedSource = firstText(source).toLowerCase().replace(/-/g, '_')
  if (normalizedSource !== 'production_exception') return ''
  const normalizedId = positiveInteger(exceptionId)
  return normalizedId === null ? '' : String(normalizedId)
}

export function normalizePurchaseOrderExceptionHistoryItem(row = {}) {
  const status = firstText(row.status, row.processStatus, row.process_status).toLowerCase()
  const archiveStatus = firstText(row.archiveStatus, row.archive_status).toLowerCase()
  const explicitArchived = row.isArchived ?? row.is_archived
  const explicitResolved = row.isResolved ?? row.is_resolved
  const isArchived = explicitArchived !== undefined
    ? booleanValue(explicitArchived)
    : ARCHIVED_EXCEPTION_STATUSES.has(status) || ARCHIVED_EXCEPTION_STATUSES.has(archiveStatus)
  const isResolved = explicitResolved !== undefined
    ? booleanValue(explicitResolved)
    : isArchived || RESOLVED_EXCEPTION_STATUSES.has(status)
  const exceptionId = positiveInteger(row.exceptionId ?? row.exception_id ?? row.id)
  const recordSource = firstText(row.recordSource, row.record_source).toLowerCase()

  return {
    ...row,
    exceptionId,
    exceptionNo: firstText(row.exceptionNo, row.exception_no, row.workId, row.work_id),
    source: firstText(row.source, row.sourceLabel, row.source_label),
    exceptionType: firstText(row.exceptionType, row.exception_type, row.type),
    exceptionTypeLabel: firstText(
      row.exceptionTypeLabel,
      row.exception_type_label,
      row.typeLabel,
      row.type_label
    ),
    moldNo: firstText(row.moldNo, row.mold_no),
    partNo: firstText(row.partNo, row.part_no, row.materialNo, row.material_no),
    status,
    statusLabel: firstText(row.statusLabel, row.status_label),
    isArchived,
    isResolved,
    description: firstText(row.description, row.remark, row.sourceMessage, row.source_message),
    handlingResult: firstText(
      row.handlingResult,
      row.handling_result,
      row.resolution,
      row.processRemark,
      row.process_remark
    ),
    occurredAt: firstText(row.occurredAt, row.occurred_at, row.createdAt, row.created_at),
    archivedAt: firstText(row.archivedAt, row.archived_at, row.closedAt, row.closed_at),
    recordSource,
    orderDetailId: positiveInteger(row.orderDetailId ?? row.order_detail_id),
    routeExceptionId: exceptionRouteId(recordSource, exceptionId)
  }
}

export function purchaseOrderIsTerminal(row = {}) {
  return TERMINAL_ORDER_STATUSES.has(purchaseOrderStableStatus(row))
}

export function purchaseOrderExceptionImpact(row = {}) {
  const sources = [
    record(row),
    record(row.exceptionImpact || row.exception_impact),
    record(row.payload),
    record(row.data)
  ]
  const openExceptionDetailIds = normalizedIntegerList(firstDefined(
    sources,
    'openExceptionDetailIds',
    'open_exception_detail_ids'
  ))
  const explicitOpenCount = firstDefined(sources, 'openExceptionCount', 'open_exception_count')
  const explicitHasOpen = firstDefined(sources, 'hasOpenException', 'has_open_exception')
  const fallbackOpenCount = booleanValue(explicitHasOpen) ? Math.max(openExceptionDetailIds.length, 1) : openExceptionDetailIds.length
  const openExceptionCount = Math.floor(nonNegativeNumber(explicitOpenCount, fallbackOpenCount))
  const hasOpenException = openExceptionCount > 0 || booleanValue(explicitHasOpen)
  const exceptionHistory = exceptionHistoryRows(sources).map(normalizePurchaseOrderExceptionHistoryItem)
  const historyCount = Math.floor(nonNegativeNumber(
    firstDefined(sources, 'exceptionHistoryCount', 'exception_history_count'),
    exceptionHistory.length
  ))
  const archivedCount = Math.floor(nonNegativeNumber(
    firstDefined(sources, 'archivedExceptionCount', 'archived_exception_count'),
    exceptionHistory.filter((item) => item.isArchived).length
  ))
  const resolvedCount = Math.floor(nonNegativeNumber(
    firstDefined(sources, 'resolvedExceptionCount', 'resolved_exception_count'),
    exceptionHistory.filter((item) => item.isResolved).length
  ))
  let historyStatus = firstText(
    firstDefined(sources, 'exceptionHistoryStatus', 'exception_history_status')
  ).toLowerCase()
  if (!historyStatus) {
    if (hasOpenException) historyStatus = 'active'
    else if (historyCount > 0 && archivedCount === historyCount) historyStatus = 'archived'
    else if (historyCount > 0 && resolvedCount === historyCount) historyStatus = 'resolved'
    else historyStatus = historyCount > 0 ? 'history' : 'none'
  }
  const historyStatusLabel = firstText(
    firstDefined(sources, 'exceptionHistoryStatusLabel', 'exception_history_status_label')
  )
  const rawDelayFlag = firstDefined(sources, 'isDelayed', 'is_delayed', 'delayed', 'delayFlag', 'delay_flag')
  const riskStatus = firstText(firstDefined(sources, 'deliveryRiskStatus', 'delivery_risk_status')).toLowerCase()

  return {
    hasOpenException,
    openExceptionCount,
    openExceptionDetailIds,
    openExceptionQuantity: nonNegativeNumber(
      firstDefined(sources, 'openExceptionQuantity', 'open_exception_quantity')
    ),
    hasExceptionHistory: historyCount > 0,
    exceptionHistoryCount: historyCount,
    archivedExceptionCount: archivedCount,
    resolvedExceptionCount: resolvedCount,
    exceptionHistoryStatus: historyStatus,
    exceptionHistoryStatusLabel: historyStatusLabel,
    exceptionHistory,
    exceptionHistoryTruncated: booleanValue(firstDefined(
      sources,
      'exceptionHistoryTruncated',
      'exception_history_truncated'
    )),
    isDelayed: rawDelayFlag === undefined ? riskStatus === 'overdue' : booleanValue(rawDelayFlag),
    isProgressBlocked: hasOpenException && !purchaseOrderIsTerminal(row)
  }
}

export function mergePurchaseOrderExceptionImpact(row = {}, impact = {}) {
  const merged = { ...record(row), ...record(impact) }
  return { ...record(row), ...purchaseOrderExceptionImpact(merged) }
}

export function mergePurchaseOrderExceptionRows(rows = [], impactRows = []) {
  const byId = new Map()
  const byNo = new Map()
  impactRows.filter((item) => item && typeof item === 'object').forEach((item) => {
    const id = positiveInteger(item.id ?? item.orderId ?? item.order_id)
    const orderNo = firstText(item.orderNo, item.order_no, item.purchaseOrderNo, item.purchase_order_no)
    if (id !== null) byId.set(id, item)
    if (orderNo) byNo.set(orderNo, item)
  })
  return rows.map((row) => {
    const id = positiveInteger(row?.id ?? row?.orderId ?? row?.order_id)
    const orderNo = firstText(row?.orderNo, row?.order_no, row?.purchaseOrderNo, row?.purchase_order_no)
    const impact = (id !== null && byId.get(id)) || byNo.get(orderNo)
    return {
      ...mergePurchaseOrderExceptionImpact(row, impact || {}),
      exceptionContextAvailable: Boolean(impact) || hasExceptionContext(row)
    }
  })
}

export function purchaseOrderExceptionRouteId(row = {}) {
  const normalized = normalizePurchaseOrderExceptionHistoryItem(row)
  return normalized.routeExceptionId
}

export function purchaseOrderDetailHasOpenException(order = {}, detail = {}) {
  const detailId = positiveInteger(detail.id ?? detail.orderDetailId ?? detail.order_detail_id)
  if (detailId === null) return false
  return purchaseOrderExceptionImpact(order).openExceptionDetailIds.includes(detailId)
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
  if (COMPLETED_STATUSES.has(status) || status === '3') return 'completed'
  const impact = purchaseOrderExceptionImpact(row)
  if (
    row.exception === true ||
    row.hasException === true ||
    row.has_exception === true ||
    row.blocked === true ||
    impact.isProgressBlocked ||
    EXCEPTION_STATUSES.has(status)
  ) return 'exception'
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
