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

function numberOrNull(value) {
  if (value === undefined || value === null || text(value) === '') return null
  const result = Number(value)
  return Number.isFinite(result) ? result : null
}

function dateText(value) {
  return text(value).slice(0, 10)
}

function processText(value) {
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === 'string') return text(item)
      const source = record(item)
      return text(source.process_name || source.processName || source.name || source.code)
    }).filter(Boolean).join('、')
  }
  if (value && typeof value === 'object') {
    return processText(Object.values(value))
  }
  return text(value)
}

function normalizeScopeItem(raw) {
  const source = record(raw)
  const partNo = text(source.part_no || source.partNo)
  if (!partNo || partNo === '__QUOTE_META__') return null
  return {
    moldNo: text(source.mold_code || source.mold_no || source.moldNo),
    partNo,
    partName: text(source.part_name || source.partName),
    qty: Math.max(1, numberOrNull(source.qty || source.quantity) || 1),
    processes: processText(source.processes || source.processes_json || source.processesJson || source.process_list),
    spec: text(source.spec || source.specification)
  }
}

function normalizeQuoteLine(raw) {
  const source = record(raw)
  const partNo = text(source.part_no || source.partNo)
  if (!partNo || partNo === '__QUOTE_META__') return null
  const responseStatus = text(source.response_status || source.responseStatus, 'accept').toLowerCase()
  if (responseStatus === 'decline') return null
  return {
    partNo,
    partName: text(source.part_name || source.partName),
    qty: Math.max(1, numberOrNull(source.qty || source.quantity) || 1),
    unitPrice: numberOrNull(source.unit_price ?? source.unitPrice),
    totalPrice: numberOrNull(source.total_price ?? source.totalPrice),
    responseStatus,
    quoteMode: text(source.quote_mode || source.quoteMode)
  }
}

function supplierVisible(supplier) {
  if (supplier.hasEffectiveOrder || !supplier.quotationId) return false
  const status = supplier.invitationStatus.toLowerCase()
  if (status && status !== 'quoted') return false
  if (supplier.deliveryReviewStatus === 'pending' || supplier.deliveryExceeded) return true
  return !supplier.awardBlockedReason
}

function normalizeSupplier(raw) {
  const source = record(raw)
  const supplierId = numberOrNull(source.supplier_id ?? source.supplierId)
  if (supplierId === null) return null
  const taxValue = source.tax_included ?? source.taxIncluded
  const supplier = {
    supplierId,
    supplierName: text(source.supplier_name || source.supplierName, `加工方 #${supplierId}`),
    invitationId: numberOrNull(source.invitation_id ?? source.invitationId),
    quotationId: numberOrNull(source.quotation_id ?? source.quotationId),
    inquiryId: numberOrNull(source.request_id ?? source.requestId ?? source.inquiry_id ?? source.inquiryId),
    unitPrice: numberOrNull(source.unit_price ?? source.unitPrice),
    quoteDeliveryDate: dateText(source.quote_delivery_date ?? source.quoteDeliveryDate),
    requiredDeliveryDate: dateText(source.delivery_date ?? source.deliveryDate),
    deliveryReviewStatus: text(source.delivery_review_status || source.deliveryReviewStatus),
    deliveryExceeded: Boolean(source.delivery_exceeded ?? source.deliveryExceeded),
    quotedAt: text(source.quoted_at || source.quotedAt),
    note: text(source.note),
    invitationStatus: text(source.invitation_status || source.invitationStatus),
    hasEffectiveOrder: Boolean(source.has_effective_order ?? source.hasEffectiveOrder),
    awardBlockedReason: text(source.award_blocked_reason || source.awardBlockedReason),
    taxIncluded: taxValue === true || taxValue === false ? Boolean(taxValue) : null,
    lines: list(source.lines_json || source.linesJson).map(normalizeQuoteLine).filter(Boolean)
  }
  return supplierVisible(supplier) ? supplier : null
}

function responseRows(response) {
  if (Array.isArray(response)) return response
  const source = record(response)
  if (Array.isArray(source.rows)) return source.rows
  if (Array.isArray(source.data)) return source.data
  return list(record(source.data).rows)
}

export function normalizeOutsourceAwardRows(response) {
  return responseRows(response).map((raw) => {
    const source = record(raw)
    if (Boolean(source.has_order ?? source.hasOrder)) return null
    const projectId = numberOrNull(source.project_id ?? source.projectId)
    if (projectId === null) return null
    const suppliers = list(source.suppliers).map(normalizeSupplier).filter(Boolean)
    if (!suppliers.length) return null
    const firstInquiry = record(list(source.inquiries)[0])
    const inquiryId = numberOrNull(firstInquiry.id)
      ?? suppliers.find((item) => item.inquiryId !== null)?.inquiryId
      ?? null
    if (inquiryId === null) return null
    const requiredDeliveryDate = dateText(firstInquiry.delivery_date ?? firstInquiry.deliveryDate)
    const projectNo = text(source.project_no || source.projectNo)
    return {
      id: `outsource-award:${projectId}:${inquiryId}`,
      projectId,
      projectNo,
      projectName: text(source.project_name || source.projectName, projectNo || `项目 #${projectId}`),
      inquiryId,
      inquiryTitle: text(firstInquiry.title, projectNo || '待定标询价'),
      moldNos: text(source.mold_nos || source.moldNos),
      quotedSupplierCount: suppliers.length,
      scopeItems: list(firstInquiry.scope_json || firstInquiry.scopeJson).map(normalizeScopeItem).filter(Boolean),
      suppliers: suppliers.map((supplier) => ({
        ...supplier,
        inquiryId: supplier.inquiryId ?? inquiryId,
        requiredDeliveryDate: supplier.requiredDeliveryDate || requiredDeliveryDate
      }))
    }
  }).filter(Boolean)
}

export function buildOutsourceAwardDetailLines(row, supplier) {
  if (!supplier) return []
  const lineByPart = new Map(list(supplier.lines).map((line) => [line.partNo, line]))
  const isLump = text(supplier.note).includes('整单总价')
    || list(supplier.lines).some((line) => line.quoteMode === 'lump')
    || (list(supplier.lines).length > 0 && list(supplier.lines).every((line) => !(Number(line.unitPrice) > 0)))
  if (list(row?.scopeItems).length) {
    return row.scopeItems.map((scope) => {
      const quote = lineByPart.get(scope.partNo)
      const qty = quote?.qty || scope.qty || 1
      const unitPrice = isLump ? null : (quote?.unitPrice ?? null)
      return {
        ...scope,
        qty,
        unitPrice,
        totalPrice: isLump
          ? null
          : (quote?.totalPrice ?? (unitPrice === null ? null : Number((unitPrice * qty).toFixed(2)))),
        quoteMode: isLump ? 'lump' : text(quote?.quoteMode, 'item')
      }
    })
  }
  return list(supplier.lines).map((line) => ({
    moldNo: '',
    partNo: line.partNo,
    partName: line.partName,
    processes: '',
    spec: '',
    qty: line.qty,
    unitPrice: isLump ? null : line.unitPrice,
    totalPrice: isLump ? null : line.totalPrice,
    quoteMode: isLump ? 'lump' : text(line.quoteMode, 'item')
  }))
}

export function supplierDeliveryNeedsReview(supplier) {
  return Boolean(
    supplier
    && supplier.deliveryReviewStatus !== 'accepted'
    && supplier.deliveryExceeded
  )
}

export function formatAwardPrice(value) {
  const amount = Number(value)
  return Number.isFinite(amount) ? `CNY ${amount.toFixed(2)}` : '—'
}
