function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function list(value) {
  if (Array.isArray(value)) return value.filter((item) => item && typeof item === 'object' && !Array.isArray(item))
  return []
}

function text(...values) {
  const value = values.find((item) => item !== undefined && item !== null && String(item).trim())
  return value === undefined || value === null ? '' : String(value).trim()
}

function supplierIdentity(candidate = {}, index = 0) {
  return text(
    candidate.supplierId,
    candidate.supplier_id,
    candidate.partnerId,
    candidate.partner_id,
    candidate.vendorId,
    candidate.vendor_id,
    candidate.supplierCode,
    candidate.supplier_code,
    candidate.partnerCode,
    candidate.partner_code,
    candidate.vendorCode,
    candidate.vendor_code,
    candidate.supplierName,
    candidate.supplier_name,
    candidate.partnerName,
    candidate.partner_name,
    candidate.vendorName,
    candidate.vendor_name,
    candidate.id,
    `supplier:${index}`
  ).toLowerCase()
}

function candidateReply(candidate = {}) {
  return record(candidate.reply || candidate.quoteResult || candidate.quote_result)
}

function normalizeCandidate(candidate = {}) {
  const source = record(candidate)
  const reply = candidateReply(source)
  const payload = record(source.payload)
  const linePrices = list(
    reply.linePrices || reply.line_prices || source.linePrices || source.line_prices || payload.linePrices || payload.line_prices
  )
  return {
    ...payload,
    ...reply,
    ...source,
    linePrices,
    totalPrice: text(
      reply.totalPrice,
      reply.total_price,
      reply.finalConfirmedPrice,
      source.totalPrice,
      source.total_price,
      source.finalConfirmedPrice,
      source.final_confirmed_price
    ),
    supplierId: text(source.supplierId, source.supplier_id, source.partnerId, source.partner_id, payload.supplierId, payload.supplier_id),
    supplierName: text(source.supplierName, source.supplier_name, source.partnerName, source.partner_name, payload.supplierName, payload.supplier_name, reply.submittedBy),
    supplierCode: text(source.supplierCode, source.supplier_code, source.partnerCode, source.partner_code, payload.supplierCode, payload.supplier_code),
    quotedAt: text(source.quotedAt, source.quoted_at, source.repliedAt, source.replied_at, reply.quotedAt, reply.quoted_at, reply.submittedAt, reply.submitted_at),
    submittedAt: text(source.submittedAt, source.submitted_at, source.dispatchAt, source.dispatch_at, source.sentAt, source.sent_at)
  }
}

function hasQuoteEvidence(candidate = {}) {
  return Boolean(
    text(
      candidate.totalPrice,
      candidate.total_price,
      candidate.finalConfirmedPrice,
      candidate.final_confirmed_price,
      candidate.quoteAmount,
      candidate.quote_amount,
      candidate.amount,
      candidate.quotedAt,
      candidate.quoted_at,
      candidate.repliedAt,
      candidate.replied_at
    ) || list(candidate.linePrices || candidate.line_prices).some((line) => text(
      line.unitPrice,
      line.unit_price,
      line.quotedUnitPrice,
      line.quoted_unit_price,
      line.quotedPrice,
      line.quoted_price,
      line.price
    ))
  )
}

function mergeRecord(existing = {}, incoming = {}) {
  const merged = { ...existing, ...incoming }
  const preserveKeys = [
    'totalPrice', 'total_price', 'finalConfirmedPrice', 'final_confirmed_price',
    'quoteAmount', 'quote_amount', 'amount', 'quotedAt', 'quoted_at',
    'repliedAt', 'replied_at', 'submittedAt', 'submitted_at', 'deliveryDate', 'delivery_date',
    'promisedDeliveryDate', 'promised_delivery_date', 'deadlineAt', 'deadline_at',
    'linePrices', 'line_prices', 'reply'
  ]
  preserveKeys.forEach((key) => {
    if (!text(incoming[key]) && existing[key] !== undefined && existing[key] !== null && (text(existing[key]) || list(existing[key]).length)) {
      merged[key] = existing[key]
    }
  })
  const existingLines = list(existing.linePrices || existing.line_prices)
  const incomingLines = list(incoming.linePrices || incoming.line_prices)
  if (existingLines.length && !incomingLines.length) merged.linePrices = existingLines
  if (existing.reply && !incoming.reply) merged.reply = existing.reply
  return merged
}

export function mergePurchaseQuoteCandidates(candidates = []) {
  const result = []
  const indexes = new Map()
  list(candidates).map(normalizeCandidate).forEach((candidate, index) => {
    const key = supplierIdentity(candidate, index)
    const existingIndex = indexes.get(key)
    if (existingIndex === undefined) {
      indexes.set(key, result.length)
      result.push(candidate)
      return
    }
    const existing = result[existingIndex]
    result[existingIndex] = hasQuoteEvidence(candidate)
      ? mergeRecord(existing, candidate)
      : mergeRecord(candidate, existing)
  })
  return result
}

function sourceRecords(source = {}) {
  const current = record(source)
  const payload = record(current.payload)
  const order = record(payload.order || current.order)
  const records = [current, payload, order, record(order.payload)]
  return records.filter((item) => Object.keys(item).length)
}

export function purchaseQuoteDetailCandidates(source = {}) {
  const rows = sourceRecords(source).flatMap((item) => [
    ...list(item.candidateSuppliers),
    ...list(item.candidate_suppliers),
    ...list(item.dispatches),
    ...list(item.assignments),
    ...list(item.supplierAssignments),
    ...list(item.supplier_assignments),
    ...list(item.supplierQueue),
    ...list(item.supplier_queue),
    ...list(item.quoteResults),
    ...list(item.quote_results),
    ...list(item.supplierQuotes),
    ...list(item.supplier_quotes),
    ...list(item.quotes)
  ])
  return mergePurchaseQuoteCandidates(rows)
}

export function mergePurchaseQuoteDetailSnapshot(snapshot = {}, detail = {}) {
  const base = record(snapshot)
  const basePayload = record(base.payload)
  const baseOrder = record(basePayload.order || base.order)
  const detailSource = record(detail)
  const detailPayload = record(detailSource.payload)
  const detailOrder = record(detailPayload.order || detailSource.order)
  const detailCandidates = purchaseQuoteDetailCandidates(detailSource)
  const baseCandidates = purchaseQuoteDetailCandidates(base)
  const candidates = mergePurchaseQuoteCandidates([...detailCandidates, ...baseCandidates])
  const dispatches = [
    ...list(detailSource.dispatches),
    ...list(detailPayload.dispatches),
    ...list(detailOrder.dispatches),
    ...list(base.dispatches),
    ...list(basePayload.dispatches),
    ...list(baseOrder.dispatches)
  ]
  const mergedPayload = {
    ...basePayload,
    candidateSuppliers: candidates,
    candidate_suppliers: candidates,
    quoteResults: candidates,
    quote_results: candidates,
    dispatches,
    order: {
      ...baseOrder,
      ...detailOrder,
      itemKey: text(detailSource.itemKey, detailSource.item_key, detailPayload.itemKey, detailPayload.item_key, base.itemKey, base.item_key, baseOrder.itemKey, baseOrder.item_key),
      item_key: text(detailSource.item_key, detailSource.itemKey, detailPayload.item_key, detailPayload.itemKey, base.item_key, base.itemKey, baseOrder.item_key, baseOrder.itemKey),
      candidateSuppliers: candidates,
      candidate_suppliers: candidates,
      quoteResults: candidates,
      quote_results: candidates,
      dispatches
    }
  }
  return {
    ...base,
    payload: mergedPayload,
    candidateSuppliers: candidates,
    candidate_suppliers: candidates,
    quoteResults: candidates,
    quote_results: candidates,
    dispatches
  }
}
