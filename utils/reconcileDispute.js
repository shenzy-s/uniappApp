const INVOICE_ROUNDING_CENTS = 1000

function list(value) {
  return Array.isArray(value) ? value : []
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function text(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

function numeric(value) {
  if (value === undefined || value === null || String(value).trim() === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function cents(value) {
  const number = numeric(value)
  return number === null ? 0 : Math.round(number * 100)
}

function amount(centsValue) {
  return Math.round(centsValue) / 100
}

function invoiceCents(grossCents, adjustmentCents) {
  const baseCents = grossCents - adjustmentCents
  if (baseCents <= 0) return baseCents
  return baseCents - (baseCents % INVOICE_ROUNDING_CENTS)
}

function statementOf(detail = {}) {
  const source = record(detail)
  return record(source.statement && typeof source.statement === 'object' ? source.statement : source)
}

function disputesOf(detail = {}) {
  return list(record(detail).disputes)
}

function adjustmentRowsOf(detail = {}) {
  const source = record(detail)
  return list(source.adjustmentBreakdown || source.adjustment_breakdown)
}

function disputeDetailItems(dispute = {}) {
  const source = record(dispute)
  return list(source.detailItems || source.detail_items)
}

function disputeId(dispute = {}) {
  return Number(record(dispute).id || 0)
}

function detailId(value = {}) {
  const source = record(value)
  return text(source.detailId, source.detail_id, source.id)
}

function ledgerId(value = {}) {
  const source = record(value)
  return text(source.ledgerId, source.ledger_id)
}

function adjustmentLedgerIds(value = {}) {
  const source = record(value)
  return new Set([
    source.ledgerId,
    source.ledger_id,
    ...list(source.ledgerIds || source.ledger_ids)
  ].map((item) => text(item)).filter(Boolean))
}

function acceptedSupplierRows(detail = {}) {
  return adjustmentRowsOf(detail).filter((item) => text(item.kind).toLowerCase() === 'supplier_dispute_adjustment')
}

function sortedDisputes(detail = {}) {
  return disputesOf(detail)
    .slice()
    .sort((left, right) => {
      const idDifference = disputeId(left) - disputeId(right)
      if (idDifference) return idDifference
      return text(left.createdAt, left.created_at).localeCompare(text(right.createdAt, right.created_at))
    })
}

function disputeLineAdjustmentCents(item = {}) {
  const source = record(item)
  const original = numeric(source.originalAmountWithTax ?? source.original_amount_with_tax)
  const finalAmount = numeric(
    source.requestedFinalAmount
      ?? source.requested_final_amount
      ?? source.requestedAdjustmentAmount
      ?? source.requested_adjustment_amount
  )
  return original === null || finalAmount === null ? null : cents(original) - cents(finalAmount)
}

function acceptedLineAdjustmentMapBefore(detail = {}, beforeDispute = null) {
  const result = new Map()
  const beforeId = disputeId(beforeDispute)
  sortedDisputes(detail).forEach((dispute) => {
    if (beforeId && disputeId(dispute) >= beforeId) return
    if (reconcileDisputeStatus(dispute) !== 'accepted') return
    disputeDetailItems(dispute).forEach((item) => {
      const id = detailId(item)
      const adjustmentCents = disputeLineAdjustmentCents(item)
      if (id && adjustmentCents !== null) result.set(id, adjustmentCents)
    })
  })
  return result
}

function acceptedLineFinalAmountBefore(detail = {}, row = {}, beforeDispute = null) {
  const rowId = detailId(row)
  if (!rowId) return null
  let finalAmount = null
  const beforeId = disputeId(beforeDispute)
  sortedDisputes(detail).forEach((dispute) => {
    if (beforeId && disputeId(dispute) >= beforeId) return
    if (reconcileDisputeStatus(dispute) !== 'accepted') return
    const item = disputeDetailItems(dispute).find((candidate) => detailId(candidate) === rowId)
    const candidateAmount = numeric(
      item?.requestedFinalAmount
        ?? item?.requested_final_amount
        ?? item?.requestedAdjustmentAmount
        ?? item?.requested_adjustment_amount
    )
    if (candidateAmount !== null) finalAmount = candidateAmount
  })
  return finalAmount
}

function baseAdjustmentCents(detail = {}) {
  const rows = adjustmentRowsOf(detail)
  if (!rows.length) {
    const statement = statementOf(detail)
    return cents(statement.adjustmentAmount ?? statement.adjustment_amount)
  }
  return rows
    .filter((item) => text(item.kind).toLowerCase() !== 'supplier_dispute_adjustment')
    .reduce((sum, item) => sum + cents(item.amount), 0)
}

function effectiveAdjustmentBeforeDispute(detail = {}, beforeDispute = null) {
  let adjustmentCents = baseAdjustmentCents(detail)
  const lineAdjustments = new Map()
  const beforeId = disputeId(beforeDispute)
  sortedDisputes(detail).forEach((dispute) => {
    if (beforeId && disputeId(dispute) >= beforeId) return
    if (reconcileDisputeStatus(dispute) !== 'accepted') return
    const items = disputeDetailItems(dispute)
    if (items.length) {
      items.forEach((item) => {
        const id = detailId(item)
        const lineCents = disputeLineAdjustmentCents(item)
        if (id && lineCents !== null) lineAdjustments.set(id, lineCents)
      })
      adjustmentCents = baseAdjustmentCents(detail)
        + Array.from(lineAdjustments.values()).reduce((sum, value) => sum + value, 0)
      return
    }
    const requested = numeric(
      record(dispute).requestedAdjustmentAmount
        ?? record(dispute).requested_adjustment_amount
    )
    if (requested !== null) adjustmentCents = cents(requested)
  })
  return adjustmentCents
}

function adjustmentMatchesDetail(adjustment = {}, row = {}) {
  const adjustmentDetailId = detailId(adjustment)
  const rowDetailId = detailId(row)
  if (adjustmentDetailId && rowDetailId && adjustmentDetailId === rowDetailId) return true
  const rowLedgerId = ledgerId(row)
  return Boolean(rowLedgerId && adjustmentLedgerIds(adjustment).has(rowLedgerId))
}

function baseLineAdjustmentCents(detail = {}, row = {}) {
  const source = record(row)
  const explicit = numeric(source.adjustmentAmount ?? source.adjustment_amount)
  const matchingRows = adjustmentRowsOf(detail)
    .filter((item) => text(item.kind).toLowerCase() !== 'supplier_dispute_adjustment')
    .filter((item) => adjustmentMatchesDetail(item, row))
  if (matchingRows.length) return matchingRows.reduce((sum, item) => sum + cents(item.amount), 0)
  return explicit === null ? 0 : cents(explicit)
}

function baseLineFinalAmount(detail = {}, row = {}, originalAmount = null) {
  const original = originalAmount === null
    ? numeric(record(row).amountWithTax ?? record(row).amount_with_tax)
    : numeric(originalAmount)
  if (original === null) return null
  return amount(cents(original) - baseLineAdjustmentCents(detail, row))
}

export function reconcileDetailCurrentAmount(detail = {}, row = {}) {
  const acceptedRow = acceptedSupplierRows(detail).find((item) => adjustmentMatchesDetail(item, row)) || null
  const acceptedFinal = numeric(acceptedRow?.finalAmount ?? acceptedRow?.final_amount)
  return acceptedFinal ?? baseLineFinalAmount(detail, row)
}

export function latestReconcileDispute(detail = {}) {
  return sortedDisputes(detail).reverse()[0] || null
}

export function isSubmittedReconcileDisputePersisted(
  disputes = [],
  submittedDisputeId = 0,
  previousDisputeId = 0
) {
  const rows = list(disputes)
  const submittedId = Number(submittedDisputeId || 0)
  if (submittedId > 0) {
    return rows.some((item) => disputeId(item) === submittedId)
  }
  const previousId = Number(previousDisputeId || 0)
  return rows.reduce((latest, item) => Math.max(latest, disputeId(item)), 0) > previousId
}

export function reconcileDisputeStatus(dispute = {}) {
  return text(record(dispute).status).toLowerCase()
}

export function reconcileDisputeStatusLabel(dispute = {}) {
  const source = record(dispute)
  const labels = {
    submitted: '已提交，待采购主管复核',
    processing: '采购方处理中',
    accepted: '采购方已接受',
    rejected: '采购方未接受'
  }
  return text(source.statusLabel, source.status_label, labels[reconcileDisputeStatus(source)], source.status, '未提交')
}

export function reconcileDisputeScopeLabel(dispute = {}) {
  const source = record(dispute)
  const scope = text(source.disputeScope, source.dispute_scope).toLowerCase()
  if (scope === 'line') return '单条明细异议'
  if (scope === 'statement') return '整单异议'
  return disputeDetailItems(source).length ? '单条明细异议' : '整单异议'
}

export function reconcileDisputeLineComparison(detail = {}, row = {}) {
  const latest = latestReconcileDispute(detail)
  const rowId = detailId(row)
  const latestItem = disputeDetailItems(latest).find((item) => detailId(item) === rowId) || null
  const acceptedRow = acceptedSupplierRows(detail).find((item) => adjustmentMatchesDetail(item, row)) || null
  if (!latestItem && !acceptedRow) return null

  const sourceOriginal = numeric(
    latestItem?.originalAmountWithTax
      ?? latestItem?.original_amount_with_tax
      ?? acceptedRow?.originalAmount
      ?? acceptedRow?.original_amount
      ?? record(row).amountWithTax
      ?? record(row).amount_with_tax
  )
  const proposed = numeric(
    latestItem?.requestedFinalAmount
      ?? latestItem?.requested_final_amount
      ?? latestItem?.requestedAdjustmentAmount
      ?? latestItem?.requested_adjustment_amount
      ?? acceptedRow?.finalAmount
      ?? acceptedRow?.final_amount
  )
  const status = latestItem ? reconcileDisputeStatus(latest) : 'accepted'
  const baseFinal = baseLineFinalAmount(detail, row, sourceOriginal)
  const acceptedFinal = numeric(acceptedRow?.finalAmount ?? acceptedRow?.final_amount)
  const effective = acceptedFinal ?? (status === 'accepted' && latestItem ? proposed : baseFinal)
  const previousAcceptedFinal = latestItem
    ? acceptedLineFinalAmountBefore(detail, row, latest)
    : null
  const before = latestItem
    ? status === 'accepted'
      ? previousAcceptedFinal ?? baseFinal
      : effective
    : baseFinal
  return {
    dispute: latest,
    item: latestItem || acceptedRow,
    status,
    statusLabel: latestItem ? reconcileDisputeStatusLabel(latest) : '采购方已接受',
    reason: text(latestItem?.reason, acceptedRow?.reason, latest?.reason),
    originalAmount: before,
    sourceOriginalAmount: sourceOriginal,
    proposedAmount: proposed,
    effectiveAmount: effective,
    differenceAmount: before === null || proposed === null ? null : amount(cents(proposed) - cents(before)),
    hasAmount: before !== null && proposed !== null,
    accepted: status === 'accepted',
    rejected: status === 'rejected',
    pending: ['submitted', 'processing'].includes(status)
  }
}

export function reconcileDisputeStatementComparison(detail = {}) {
  const source = record(detail)
  const statement = statementOf(source)
  const latest = latestReconcileDispute(source)
  const grossCents = cents(statement.amountWithTax ?? statement.amount_with_tax)
  const currentAdjustmentCents = cents(statement.adjustmentAmount ?? statement.adjustment_amount)
  const explicitInvoice = numeric(statement.invoiceAmount ?? statement.invoice_amount)
  const effectiveCents = explicitInvoice === null
    ? invoiceCents(grossCents, currentAdjustmentCents)
    : cents(explicitInvoice)
  if (!latest) {
    return {
      hasDispute: false,
      hasAmount: false,
      beforeAmount: amount(effectiveCents),
      proposedAmount: amount(effectiveCents),
      effectiveAmount: amount(effectiveCents),
      differenceAmount: 0,
      status: '',
      statusLabel: '',
      scopeLabel: '',
      decisionText: ''
    }
  }

  const status = reconcileDisputeStatus(latest)
  const accepted = status === 'accepted'
  const rejected = status === 'rejected'
  const detailItems = disputeDetailItems(latest)
  const authoritativeBefore = numeric(latest.previousInvoiceAmount ?? latest.previous_invoice_amount)
  const authoritativeAfter = numeric(latest.proposedInvoiceAmount ?? latest.proposed_invoice_amount)
  const authoritativeDelta = numeric(latest.invoiceDelta ?? latest.invoice_delta)
  const wholeRequestedFinalAmount = reconcileWholeStatementRequestedFinalAmount(source)
  let beforeCents = effectiveCents
  let proposedCents = effectiveCents
  let differenceCents = 0
  let hasAmount = false

  if (authoritativeBefore !== null && authoritativeAfter !== null) {
    beforeCents = cents(authoritativeBefore)
    proposedCents = cents(authoritativeAfter)
    differenceCents = authoritativeDelta === null
      ? proposedCents - beforeCents
      : cents(authoritativeDelta)
    hasAmount = true
  } else if (wholeRequestedFinalAmount !== null) {
    hasAmount = true
    if (!accepted) proposedCents = cents(wholeRequestedFinalAmount)
    differenceCents = proposedCents - beforeCents
  } else if (detailItems.length) {
    const detailRows = list(source.details || source.rows)
    const latestId = disputeId(latest)
    const priorFinalByDetailId = new Map()
    sortedDisputes(source).forEach((dispute) => {
      if (disputeId(dispute) >= latestId || reconcileDisputeStatus(dispute) !== 'accepted') return
      disputeDetailItems(dispute).forEach((item) => {
        const id = detailId(item)
        const finalAmount = numeric(
          item.requestedFinalAmount
            ?? item.requested_final_amount
            ?? item.requestedAdjustmentAmount
            ?? item.requested_adjustment_amount
        )
        if (id && finalAmount !== null) priorFinalByDetailId.set(id, finalAmount)
      })
    })
    differenceCents = detailItems.reduce((sum, item) => {
      const id = detailId(item)
      const requestedFinal = numeric(
        item.requestedFinalAmount
          ?? item.requested_final_amount
          ?? item.requestedAdjustmentAmount
          ?? item.requested_adjustment_amount
      )
      if (!id || requestedFinal === null) return sum
      const detailRow = detailRows.find((row) => detailId(row) === id) || {}
      const original = numeric(
        item.originalAmountWithTax
          ?? item.original_amount_with_tax
          ?? detailRow.amountWithTax
          ?? detailRow.amount_with_tax
      )
      const comparison = priorFinalByDetailId.has(id)
        ? priorFinalByDetailId.get(id)
        : baseLineFinalAmount(source, detailRow, original)
      return comparison === null || comparison === undefined
        ? sum
        : sum + cents(requestedFinal) - cents(comparison)
    }, 0)
    hasAmount = detailItems.some((item) => numeric(
      item.requestedFinalAmount
        ?? item.requested_final_amount
        ?? item.requestedAdjustmentAmount
        ?? item.requested_adjustment_amount
    ) !== null)
    if (hasAmount) {
      if (accepted) beforeCents = effectiveCents - differenceCents
      else proposedCents = effectiveCents + differenceCents
    }
  }

  const decisionText = accepted
    ? '异议已采纳，当前按异议后金额对账'
    : rejected
      ? '异议未采纳，当前对账金额保持不变'
      : '异议待采购方复核，拟议金额尚未计入当前对账'
  return {
    hasDispute: true,
    hasAmount,
    dispute: latest,
    status,
    statusLabel: reconcileDisputeStatusLabel(latest),
    scopeLabel: reconcileDisputeScopeLabel(latest),
    beforeAmount: amount(beforeCents),
    proposedAmount: amount(proposedCents),
    effectiveAmount: amount(effectiveCents),
    differenceAmount: amount(differenceCents),
    requestedFinalAmount: wholeRequestedFinalAmount,
    accepted,
    rejected,
    pending: ['submitted', 'processing'].includes(status),
    decisionText
  }
}

export function reconcileWholeStatementRequestedFinalAmount(detail = {}) {
  const latest = latestReconcileDispute(detail)
  if (!latest) return null
  const scope = text(latest.disputeScope, latest.dispute_scope).toLowerCase()
  const items = disputeDetailItems(latest)
  if ((scope && scope !== 'statement') || (!scope && items.length)) return null
  return numeric(
    latest.requestedFinalAmount
      ?? latest.requested_final_amount
      ?? latest.requestedAdjustmentAmount
      ?? latest.requested_adjustment_amount
  )
}

export function reconcileWholeDraftComparison(statement = {}, requestedFinalAmount, semantics = 'final') {
  const source = statementOf(statement)
  const grossCents = cents(source.amountWithTax ?? source.amount_with_tax)
  const adjustmentCents = cents(source.adjustmentAmount ?? source.adjustment_amount)
  const explicitInvoice = numeric(source.invoiceAmount ?? source.invoice_amount)
  const beforeCents = explicitInvoice === null
    ? invoiceCents(grossCents, adjustmentCents)
    : cents(explicitInvoice)
  const requested = numeric(requestedFinalAmount)
  const afterCents = requested === null
    ? beforeCents
    : semantics === 'adjustment'
      ? invoiceCents(grossCents, cents(requested))
      : cents(requested)
  return {
    beforeAmount: amount(beforeCents),
    afterAmount: amount(afterCents),
    differenceAmount: amount(afterCents - beforeCents),
    requestedFinalAmount: requested,
    ...(semantics === 'adjustment' ? { requestedAdjustmentAmount: requested } : {})
  }
}

export function reconcileDisputeAttachmentRefs(
  detailItems = [],
  statementAttachments = []
) {
  const statementRefs = list(statementAttachments)
    .filter((attachment) => text(record(attachment).url))
    .map((attachment) => {
      const source = record(attachment)
      const size = numeric(source.size)
      return {
        name: text(source.name, '附件'),
        url: text(source.url),
        ...(text(source.contentType, source.content_type)
          ? { contentType: text(source.contentType, source.content_type) }
          : {}),
        ...(size !== null && size >= 0 ? { size } : {})
      }
    })
  const lineRefs = list(detailItems).flatMap((detailItem) => {
    const source = record(detailItem)
    const targetDetailId = Number(detailId(source))
    if (!Number.isInteger(targetDetailId) || targetDetailId <= 0) return []
    return list(source.attachments)
      .filter((attachment) => text(record(attachment).url))
      .map((attachment) => {
        const attachmentSource = record(attachment)
        const size = numeric(attachmentSource.size)
        return {
          detailId: targetDetailId,
          name: text(attachmentSource.name, '附件'),
          url: text(attachmentSource.url),
          ...(text(attachmentSource.contentType, attachmentSource.content_type)
            ? { contentType: text(attachmentSource.contentType, attachmentSource.content_type) }
            : {}),
          ...(size !== null && size >= 0 ? { size } : {})
        }
      })
  })
  const refs = [...statementRefs, ...lineRefs]
  if (refs.length > 5) throw new Error('一次异议最多上传 5 个附件')
  return refs
}

export function reconcileExternalDisputePayload(
  reasonInput = '',
  amountInput = '',
  detailItemsInput = [],
  statementAttachments = []
) {
  const reason = text(reasonInput)
  const amountText = text(amountInput)
  const requestedFinalAmount = amountText ? Number(amountText) : null
  if (amountText && !Number.isFinite(requestedFinalAmount)) {
    throw new Error('整单期望最终金额格式不正确。')
  }
  const detailItems = list(detailItemsInput).map((item) => {
    const source = record(item)
    const targetDetailId = Number(detailId(source))
    if (!Number.isInteger(targetDetailId) || targetDetailId <= 0) {
      throw new Error('当前明细缺少业务明细编号，无法提交单条异议')
    }
    const rawFinalAmount =
      source.requestedFinalAmount
      ?? source.requested_final_amount
      ?? source.requestedAdjustmentAmount
      ?? source.requested_adjustment_amount
    const hasFinalAmount =
      rawFinalAmount !== undefined
      && rawFinalAmount !== null
      && String(rawFinalAmount).trim() !== ''
    const finalAmount = hasFinalAmount ? Number(rawFinalAmount) : null
    if (hasFinalAmount && !Number.isFinite(finalAmount)) {
      throw new Error('异议后的最终金额格式不正确')
    }
    return {
      detailId: targetDetailId,
      ...(hasFinalAmount ? { requestedFinalAmount: finalAmount } : {}),
      reason: text(source.reason)
    }
  })
  if (detailItems.length && requestedFinalAmount !== null) {
    throw new Error('整单金额异议与单条异议不能同时提交')
  }
  return {
    scope: detailItems.length ? 'line' : 'statement',
    reason,
    detailIds: detailItems.map((item) => item.detailId),
    detailItems,
    requestedFinalAmount,
    attachmentRefs: reconcileDisputeAttachmentRefs(
      detailItemsInput,
      statementAttachments
    )
  }
}

export function reconcileExternalDisputeFingerprint(payload = {}) {
  return JSON.stringify(record(payload))
}

export function createReconcileDisputeIdempotencyKey(prefix = 'reconcile-dispute') {
  const randomUuid = globalThis?.crypto?.randomUUID
  const unique = typeof randomUuid === 'function'
    ? randomUuid.call(globalThis.crypto)
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
  return `${text(prefix, 'reconcile-dispute')}-${unique}`
}
