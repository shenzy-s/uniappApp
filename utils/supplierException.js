export const SUPPLIER_EXCEPTION_DECISIONS = [
  { label: '退货', value: 'refund_return' },
  { label: '补价', value: 'supplement_price' },
  { label: '换货/补料', value: 'replacement' },
  { label: '其它', value: 'other' }
]

function normalizeSupplierExceptionDecision(value) {
  const decision = String(value || '').trim()
  return ['no_adjustment', 'partial_adjustment'].includes(decision) ? 'other' : decision
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function list(value) {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === 'object' && !Array.isArray(item)) : []
}

function firstValue(sources, ...keys) {
  for (const source of sources) {
    for (const key of keys) {
      const value = source?.[key]
      if (value !== undefined && value !== null && value !== '') return value
    }
  }
  return undefined
}

function firstText(sources, ...keys) {
  const value = firstValue(sources, ...keys)
  return value === undefined ? '' : String(value).trim()
}

function firstRecordList(sources, ...keys) {
  for (const source of sources) {
    for (const key of keys) {
      const rows = list(source?.[key])
      if (rows.length) return rows
    }
  }
  return []
}

function compact(values) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined && value !== null && value !== ''))
}

function dateOnly(value) {
  return String(value ?? '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] || ''
}

function booleanValue(value) {
  if (typeof value === 'boolean') return value
  if (value === 1 || value === '1') return true
  if (value === 0 || value === '0') return false
  const text = String(value ?? '').trim().toLowerCase()
  if (['true', 'yes'].includes(text)) return true
  if (['false', 'no'].includes(text)) return false
  return undefined
}

function sourceEvidenceDecision(sources) {
  const decision = firstText(
    sources,
    'serverDecision', 'server_decision',
    'serverDetermination', 'server_determination',
    'weightDecision', 'weight_decision',
    'weightConclusion', 'weight_conclusion',
    'weightJudgement', 'weight_judgement',
    'weightJudgment', 'weight_judgment',
    'weightResult', 'weight_result',
    'toleranceResult', 'tolerance_result'
  )
  if (decision) return { serverDecision: decision, decisionLabel: decision }

  const mismatchValue = firstValue(sources, 'weightMismatch', 'weight_mismatch')
  if (mismatchValue !== undefined) {
    const weightMismatch = booleanValue(mismatchValue)
    return compact({
      weightMismatch: weightMismatch ?? mismatchValue,
      decisionLabel: weightMismatch === undefined ? String(mismatchValue) : (weightMismatch ? '超出公差' : '公差内')
    })
  }

  const withinValue = firstValue(sources, 'withinTolerance', 'within_tolerance', 'tolerancePassed', 'tolerance_passed')
  if (withinValue === undefined) return {}
  const withinTolerance = booleanValue(withinValue)
  return compact({
    withinTolerance: withinTolerance ?? withinValue,
    decisionLabel: withinTolerance === undefined ? String(withinValue) : (withinTolerance ? '公差内' : '超出公差')
  })
}

export function normalizeSupplierExceptionSourceEvidence(value = {}, fallback = {}) {
  const source = record(value)
  const nested = record(source.sourceEvidence || source.source_evidence)
  const dimensions = record(nested.dimensions || nested.dimension || source.dimensions || source.dimension)
  const weight = record(nested.weight || nested.weightEvidence || nested.weight_evidence || source.weightEvidence || source.weight_evidence)
  const tolerance = record(nested.tolerance || nested.weightTolerance || nested.weight_tolerance || source.weightTolerance || source.weight_tolerance)
  const fallbackEvidence = record(fallback)
  const sources = [nested, dimensions, weight, tolerance, source]
  const evidence = compact({
    specification: firstText(sources, 'specification', 'spec', 'model'),
    length: firstValue(sources, 'length'),
    width: firstValue(sources, 'width'),
    height: firstValue(sources, 'height'),
    expectedWeight: firstValue(sources, 'expectedWeight', 'expected_weight', 'theoreticalWeight', 'theoretical_weight', 'originalWeight', 'original_weight'),
    actualWeight: firstValue(sources, 'actualWeight', 'actual_weight', 'receivedWeight', 'received_weight', 'inboundActualWeight', 'inbound_actual_weight'),
    weightDifference: firstValue(sources, 'weightDifference', 'weight_difference'),
    toleranceMinusKg: firstValue(sources, 'toleranceMinusKg', 'tolerance_minus_kg', 'weightToleranceMinusKg', 'weight_tolerance_minus_kg'),
    tolerancePlusKg: firstValue(sources, 'tolerancePlusKg', 'tolerance_plus_kg', 'weightTolerancePlusKg', 'weight_tolerance_plus_kg'),
    toleranceMinusPercent: firstValue(sources, 'toleranceMinusPercent', 'tolerance_minus_percent', 'weightToleranceMinusPercent', 'weight_tolerance_minus_percent', 'weightToleranceMinusPercentSnapshot', 'weight_tolerance_minus_percent_snapshot'),
    tolerancePlusPercent: firstValue(sources, 'tolerancePlusPercent', 'tolerance_plus_percent', 'weightTolerancePlusPercent', 'weight_tolerance_plus_percent', 'weightTolerancePlusPercentSnapshot', 'weight_tolerance_plus_percent_snapshot'),
    ...sourceEvidenceDecision(sources)
  })
  const merged = compact({ ...fallbackEvidence, ...evidence })
  return Object.keys(merged).length ? merged : undefined
}

function sourcesFor(row = {}) {
  const source = record(row)
  const negotiation = record(source.latestNegotiation || source.latest_negotiation || source.negotiation)
  const reply = record(negotiation.supplierReply || negotiation.supplier_reply || source.supplierReply || source.supplier_reply)
  return { source, negotiation, reply, sources: [negotiation, reply, source] }
}

function lineIdentity(line = {}, index = 0) {
  const sources = [record(line)]
  const detailId = firstText(sources, 'purchaseOrderDetailId', 'purchase_order_detail_id', 'orderDetailId', 'order_detail_id', 'detailId', 'detail_id')
  if (detailId) return `detail:${detailId}`
  const materialId = firstText(sources, 'materialId', 'material_id')
  if (materialId) return `material:${materialId}`
  const partId = firstText(sources, 'partId', 'part_id')
  if (partId) return `part:${partId}`
  const materialNo = firstText(sources, 'materialNo', 'material_no')
  const partNo = firstText(sources, 'partNo', 'part_no')
  if (materialNo || partNo) return `code:${materialNo}:${partNo}`
  return `line:${firstText(sources, 'id') || index + 1}`
}

function canonicalLine(line = {}, index = 0, fallbackEvidence = {}) {
  const sources = [record(line)]
  const purchaseOrderDetailId = firstValue(sources, 'purchaseOrderDetailId', 'purchase_order_detail_id', 'orderDetailId', 'order_detail_id', 'detailId', 'detail_id')
  const orderQuantity = firstValue(sources, 'orderQuantity', 'order_quantity', 'requestedQuantity', 'requested_quantity', 'currentQuantity', 'current_quantity', 'quantity')
  const sourceEvidence = normalizeSupplierExceptionSourceEvidence(line, fallbackEvidence)
  return compact({
    lineKey: lineIdentity(line, index),
    purchaseOrderDetailId,
    orderDetailId: firstValue(sources, 'orderDetailId', 'order_detail_id', 'purchaseOrderDetailId', 'purchase_order_detail_id', 'detailId', 'detail_id'),
    materialId: firstValue(sources, 'materialId', 'material_id'),
    materialNo: firstText(sources, 'materialNo', 'material_no'),
    materialName: firstText(sources, 'materialName', 'material_name', 'itemName', 'item_name'),
    partId: firstValue(sources, 'partId', 'part_id'),
    partNo: firstText(sources, 'partNo', 'part_no'),
    partName: firstText(sources, 'partName', 'part_name'),
    specification: sourceEvidence?.specification,
    length: sourceEvidence?.length,
    width: sourceEvidence?.width,
    height: sourceEvidence?.height,
    expectedWeight: sourceEvidence?.expectedWeight,
    actualWeight: sourceEvidence?.actualWeight,
    weightDifference: sourceEvidence?.weightDifference,
    toleranceMinusKg: sourceEvidence?.toleranceMinusKg,
    tolerancePlusKg: sourceEvidence?.tolerancePlusKg,
    toleranceMinusPercent: sourceEvidence?.toleranceMinusPercent,
    tolerancePlusPercent: sourceEvidence?.tolerancePlusPercent,
    weightMismatch: sourceEvidence?.weightMismatch,
    withinTolerance: sourceEvidence?.withinTolerance,
    serverDecision: sourceEvidence?.serverDecision,
    decisionLabel: sourceEvidence?.decisionLabel,
    sourceEvidence,
    unit: firstText(sources, 'unit', 'unitName', 'unit_name'),
    orderQuantity,
    requestedQuantity: firstValue(sources, 'requestedQuantity', 'requested_quantity', 'orderQuantity', 'order_quantity', 'quantity'),
    quantity: firstValue(sources, 'quantity', 'qty', 'supplierProposedQuantity', 'supplier_proposed_quantity', 'requestedQuantity', 'requested_quantity', 'affectedQty', 'affected_qty'),
    unitPrice: firstValue(sources, 'unitPrice', 'unit_price', 'supplierProposedUnitPrice', 'supplier_proposed_unit_price', 'price'),
    isExceptionMainDetail: firstValue(sources, 'isExceptionMainDetail', 'is_exception_main_detail')
  })
}

function sameLine(left = {}, right = {}) {
  return lineIdentity(left) === lineIdentity(right) || [
    ['purchaseOrderDetailId', 'purchase_order_detail_id', 'orderDetailId', 'order_detail_id'],
    ['materialId', 'material_id'],
    ['partId', 'part_id']
  ].some((keys) => {
    const leftValue = firstText([left], ...keys)
    return Boolean(leftValue && leftValue === firstText([right], ...keys))
  })
}

function lineLabel(line = {}, index = 0) {
  const material = [line.materialNo, line.materialName].filter(Boolean).join(' · ')
  const part = [line.partNo, line.partName].filter(Boolean).join(' · ')
  // Some ERP rows use the same code/name pair for both material and part.
  // Showing both fields makes the supplier see a misleading duplicated part.
  if (material && part && material === part) return material
  return [material, part].filter(Boolean).join(' / ') || `订单明细 ${index + 1}`
}

function lineModels(sources, affectedQty, fallbackEvidence = {}) {
  const negotiationLines = firstRecordList(sources, 'lineItems', 'line_items')
  const orderLines = firstRecordList(sources, 'orderLineOptions', 'order_line_options', 'orderLines', 'order_lines')
  const source = sources[sources.length - 1] || {}
  const fallback = compact({
    purchaseOrderDetailId: firstValue([source], 'purchaseOrderDetailId', 'purchase_order_detail_id', 'orderDetailId', 'order_detail_id'),
    orderDetailId: firstValue([source], 'orderDetailId', 'order_detail_id', 'purchaseOrderDetailId', 'purchase_order_detail_id'),
    materialId: firstValue([source], 'materialId', 'material_id'),
    materialNo: firstText([source], 'materialNo', 'material_no'),
    materialName: firstText([source], 'materialName', 'material_name'),
    partId: firstValue([source], 'partId', 'part_id'),
    partNo: firstText([source], 'partNo', 'part_no'),
    partName: firstText([source], 'partName', 'part_name'),
    sourceEvidence: normalizeSupplierExceptionSourceEvidence(source, fallbackEvidence),
    unit: firstText([source], 'unit', 'unitName', 'unit_name'),
    quantity: affectedQty
  })
  const optionRows = [...orderLines]
  for (const line of negotiationLines) {
    if (!optionRows.some((option) => sameLine(option, line))) optionRows.push(line)
  }
  if (!optionRows.length && Object.keys(fallback).length) optionRows.push(fallback)
  const options = optionRows.map((line, index) => {
    const isExceptionLine = sameLine(line, fallback) || firstValue([line], 'isExceptionMainDetail', 'is_exception_main_detail') === true
    const value = canonicalLine(line, index, isExceptionLine ? fallback.sourceEvidence : undefined)
    return { ...value, label: lineLabel(value, index) }
  })
  const initialSource = negotiationLines.length
    ? negotiationLines
    : (orderLines.filter((line) => firstValue([line], 'isExceptionMainDetail', 'is_exception_main_detail') === true).slice(0, 1).length
        ? orderLines.filter((line) => firstValue([line], 'isExceptionMainDetail', 'is_exception_main_detail') === true).slice(0, 1)
        : optionRows.slice(0, 1))
  const initialLines = initialSource.map((line, index) => {
    const isExceptionLine = sameLine(line, fallback) || firstValue([line], 'isExceptionMainDetail', 'is_exception_main_detail') === true
    const canonical = canonicalLine(line, index, isExceptionLine ? fallback.sourceEvidence : undefined)
    const option = options.find((item) => sameLine(item, line)) || options[0] || {}
    return {
      ...option,
      ...canonical,
      lineKey: option.lineKey || canonical.lineKey,
      quantity: canonical.quantity ?? affectedQty ?? option.quantity ?? option.orderQuantity ?? '',
      unitPrice: canonical.unitPrice ?? ''
    }
  })
  return { options, initialLines }
}

export function supplierExceptionEvidenceValue(value, suffix = '', signed = false) {
  if (value === undefined || value === null || value === '') return '-'
  const text = String(value).trim()
  if (!text) return '-'
  if (signed && Number.isFinite(Number(text)) && Number(text) > 0 && !text.startsWith('+')) return `+${text}${suffix}`
  return `${text}${suffix}`
}

function evidenceDimensionText(evidence = {}) {
  return [
    ['长', evidence.length],
    ['宽', evidence.width],
    ['高', evidence.height]
  ]
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([label, value]) => `${label} ${value}`)
    .join(' × ')
}

function evidenceToleranceText(get) {
  const minusKg = get('toleranceMinusKg')
  const plusKg = get('tolerancePlusKg')
  if (minusKg !== undefined || plusKg !== undefined) {
    const minus = minusKg === undefined ? '未提供' : supplierExceptionEvidenceValue(minusKg, ' KG')
    const plus = plusKg === undefined ? '未提供' : supplierExceptionEvidenceValue(plusKg, ' KG')
    return `少重 ${minus} · 多重 ${plus}`
  }
  const minusPercent = get('toleranceMinusPercent')
  const plusPercent = get('tolerancePlusPercent')
  if (minusPercent === undefined && plusPercent === undefined) return ''
  const minus = minusPercent === undefined ? '未提供' : supplierExceptionEvidenceValue(minusPercent, '%')
  const plus = plusPercent === undefined ? '未提供' : supplierExceptionEvidenceValue(plusPercent, '%')
  return `少重 ${minus} · 多重 ${plus}`
}

function evidenceDisplayRow(line, index, fallback = {}) {
  const value = record(line?.sourceEvidence)
  const fallbackValue = record(fallback)
  const get = (key) => value[key] !== undefined && value[key] !== null && value[key] !== '' ? value[key] : fallbackValue[key]
  return {
    key: line?.lineKey || line?.orderDetailId || `card-${index}`,
    label: line ? (line.label || lineLabel(line, index)) : '异常重量/尺寸',
    specification: get('specification'),
    dimension: evidenceDimensionText({ length: get('length'), width: get('width'), height: get('height') }),
    expectedWeight: get('expectedWeight'),
    actualWeight: get('actualWeight'),
    weightDifference: get('weightDifference'),
    tolerance: evidenceToleranceText(get),
    decision: get('decisionLabel') || get('serverDecision')
  }
}

function evidenceDisplayRowHasValue(row = {}) {
  return Boolean(
    row.specification || row.dimension || row.expectedWeight !== undefined ||
    row.actualWeight !== undefined || row.weightDifference !== undefined ||
    row.tolerance || row.decision
  )
}

export function supplierExceptionEvidenceRows(card = {}) {
  const lineItems = list(card.lineItems)
  const initialLineItems = list(card.initialLineItems)
  const lines = lineItems.length ? lineItems : (initialLineItems.length ? initialLineItems : list(card.lineOptions))
  const bindingDetailId = String(card.binding?.orderDetailId ?? '').trim()
  const rows = lines.map((line, index) => {
    const lineDetailId = String(line.orderDetailId ?? line.purchaseOrderDetailId ?? '').trim()
    const isMainLine = lines.length === 1 || line.isExceptionMainDetail === true || Boolean(bindingDetailId && lineDetailId === bindingDetailId)
    return evidenceDisplayRow(line, index, isMainLine ? card.sourceEvidence : {})
  }).filter(evidenceDisplayRowHasValue)
  if (rows.length) return rows
  const row = evidenceDisplayRow(null, 0, card.sourceEvidence)
  return evidenceDisplayRowHasValue(row) ? [row] : []
}

export function supplierExceptionSettlementMode(decision) {
  switch (normalizeSupplierExceptionDecision(decision)) {
    case 'refund_return':
    case 'supplement_price':
      return 'total_amount'
    case 'replacement': return 'quantity_only'
    default: return 'none'
  }
}

export function supplierExceptionDecisionLabel(value) {
  const decision = normalizeSupplierExceptionDecision(value)
  return SUPPLIER_EXCEPTION_DECISIONS.find((item) => item.value === decision)?.label || decision || '-'
}

export function supplierExceptionStatusLabel(status, archived = false, subStatus = '', replacementDeliveryNo = '') {
  if (archived || ['archived', 'closed', 'completed'].includes(status)) return '已归档'
  if (['pending_supplier', 'waiting_supplier_reply'].includes(status)) return '待处理'
  if (status === 'waiting_internal_approval') return '采购方审批中'
  if (['supplier_replied', 'buyer_reviewing'].includes(status)) return '采购方处理中'
  if (['buyer_confirmed', 'supplier_acknowledged'].includes(status)) {
    if (String(subStatus).includes('补发') && !replacementDeliveryNo) return '待补货发货'
    if (replacementDeliveryNo) return '待采购归档'
    return '采购方处理中'
  }
  return '待协商'
}

function isArchived(sources, status) {
  const archiveStatus = firstText(sources, 'archiveStatus', 'archive_status').toLowerCase()
  const todoStatus = firstText(sources, 'todoStatus', 'todo_status').toLowerCase()
  return ['archived', 'closed', 'completed', 'cancelled'].includes(archiveStatus) ||
    ['done', 'closed', 'completed', 'cancelled'].includes(todoStatus) ||
    ['archived', 'closed', 'completed', 'cancelled'].includes(status)
}

function allowedActions(sources) {
  const value = firstValue(sources, 'allowedActions', 'allowed_actions')
  const values = Array.isArray(value) ? value : [firstValue(sources, 'allowedAction', 'allowed_action')]
  return values.map((item) => String(item || '').trim()).filter(Boolean)
}

function fallbackExceptionNo(exceptionId) {
  return /^\d+$/.test(exceptionId) ? `EXC-${exceptionId.padStart(6, '0')}` : exceptionId || '待生成'
}

function cardFromRow(row = {}, index = 0) {
  const { source, negotiation, reply, sources } = sourcesFor(row)
  const exceptionId = firstText(sources, 'exceptionId', 'exception_id', 'businessId', 'business_id')
  if (!exceptionId) return null
  const status = firstText(sources, 'negotiationStatus', 'negotiation_status', 'status').toLowerCase() || 'waiting_procurement'
  const archived = isArchived(sources, status)
  const actions = allowedActions(sources)
  const affectedQty = firstValue(sources, 'affectedQty', 'affected_qty')
  const sourceEvidence = [...sources].reverse().reduce(
    (fallback, item) => normalizeSupplierExceptionSourceEvidence(item, fallback),
    undefined
  )
  const lines = lineModels(sources, affectedQty, sourceEvidence)
  const collaborationModeValue = firstText(sources, 'collaborationMode', 'collaboration_mode')
  const collaborationMode = ['supplier_choice', 'rectification', 'deduction'].includes(collaborationModeValue)
    ? collaborationModeValue
    : (firstText(sources, 'handleType', 'handle_type') === 'deduction' ? 'deduction' : 'rectification')
  const handlingDecision = firstText(sources, 'buyerConfirmedDecision', 'buyer_confirmed_decision', 'supplierProposedDecision', 'supplier_proposed_decision', 'decision') || 'replacement'
  const subStatus = firstText(sources, 'subStatus', 'sub_status')
  const replacementDeliveryNo = firstText(sources, 'replacementDeliveryNo', 'replacement_delivery_no')
  const orderLabel = firstText(sources, 'orderLabel', 'order_label') || '采购单'
  const partNo = firstText(sources, 'partNo', 'part_no', 'materialNo', 'material_no')
  const orderNo = firstText(sources, 'orderNo', 'order_no', 'purchaseOrderNo', 'purchase_order_no') || '未绑定采购单'
  const statusVersion = firstValue(sources, 'expectedVersion', 'expected_version', 'negotiationStatusVersion', 'negotiation_status_version', 'statusVersion', 'status_version') ?? 0
  const proposalVersion = firstValue(sources, 'proposalVersion', 'proposal_version') ?? 1
  return {
    id: `supplier-exception-${exceptionId}-${statusVersion}-${index}`,
    exceptionId,
    exceptionNo: firstText(sources, 'exceptionNo', 'exception_no') || fallbackExceptionNo(exceptionId),
    orderNo,
    partNo,
    moldNo: firstText(sources, 'moldNo', 'mold_no') || '-',
    supplierName: firstText(sources, 'supplierName', 'supplier_name', 'counterpartyName', 'counterparty_name') || '当前供应商',
    affectedQty: affectedQty ?? '-',
    unit: firstText(sources, 'unit', 'unitName', 'unit_name'),
    sourceEvidence,
    reason: firstText(sources, 'reason', 'description', 'remark') || '异常信息待核对',
    question: firstText(sources, 'question') || `请确认${orderLabel} ${orderNo}${partNo ? ` ${partNo}` : ''}的处理方案、影响数量、预计交期及金额调整。`,
    status,
    statusLabel: supplierExceptionStatusLabel(status, archived, subStatus, replacementDeliveryNo),
    subStatus,
    archived,
    archivedAt: firstText(sources, 'archivedAt', 'archived_at'),
    startedAt: firstText([negotiation], 'createdAt', 'created_at') || firstText([source], 'reportedAt', 'reported_at', 'createdAt', 'created_at'),
    originLabel: firstText(sources, 'originExceptionLabel', 'origin_exception_label'),
    collaborationMode,
    collaborationLabel: collaborationMode === 'deduction' ? '扣款协商' : collaborationMode === 'supplier_choice' ? '供应商方案协商' : '整改协同',
    handlingDecision,
    handlingDecisionLabel: supplierExceptionDecisionLabel(handlingDecision),
    actionable: !archived && (actions.includes('production_exception_supplier_reply') || ['pending_supplier', 'waiting_supplier_reply'].includes(status)),
    allowedActions: actions,
    conversationSessionId: firstText(sources, 'conversationSessionId', 'conversation_session_id', 'supplierSessionId', 'supplier_session_id'),
    replacementDeliveryNo,
    lineOptions: lines.options,
    initialLineItems: lines.initialLines,
    initialDeliveryDate: dateOnly(firstValue([reply, negotiation, source], 'supplierProposedDeliveryAt', 'supplier_proposed_delivery_at', 'orderDeliveryAt', 'order_delivery_at', 'expectedDeliveryAt', 'expected_delivery_at')),
    initialTaxIncluded: String(firstValue([reply, negotiation, source], 'supplierProposedTaxIncluded', 'supplier_proposed_tax_included') ?? '1') !== '0',
    initialCurrency: firstText([reply, negotiation, source], 'currency') || 'CNY',
    initialAmount: firstValue([reply, negotiation, source], 'supplierProposedAmount', 'supplier_proposed_amount') ?? '',
    initialRemark: firstText([reply, negotiation, source], 'supplierReplyRemark', 'supplier_reply_remark'),
    binding: compact({
      exceptionId: firstValue(sources, 'exceptionId', 'exception_id', 'businessId', 'business_id') ?? exceptionId,
      negotiationId: firstValue(sources, 'negotiationId', 'negotiation_id') ?? firstValue([negotiation], 'id'),
      orderId: firstValue(sources, 'orderId', 'order_id', 'purchaseOrderId', 'purchase_order_id'),
      orderType: firstValue(sources, 'orderType', 'order_type', 'relatedDocType', 'related_doc_type'),
      orderDetailId: firstValue(sources, 'orderDetailId', 'order_detail_id', 'purchaseOrderDetailId', 'purchase_order_detail_id'),
      supplierId: firstValue(sources, 'supplierId', 'supplier_id', 'partnerId', 'partner_id'),
      proposalVersion,
      expectedVersion: statusVersion,
      tenantId: firstValue(sources, 'tenantId', 'tenant_id')
    }),
    raw: row
  }
}

export function normalizeSupplierExceptionCards(rows = [], archiveMode = 'active') {
  const unique = new Map()
  list(rows).forEach((row, index) => {
    const card = cardFromRow(row, index)
    if (card) unique.set(card.exceptionId, card)
  })
  return Array.from(unique.values()).filter((card) => (archiveMode === 'archived') === card.archived)
}

export function createSupplierExceptionReplyForm(card = {}) {
  const decision = normalizeSupplierExceptionDecision(card.handlingDecision) || 'replacement'
  return {
    decision,
    deliveryDate: card.initialDeliveryDate || '',
    taxIncluded: card.initialTaxIncluded !== false,
    currency: card.initialCurrency || 'CNY',
    overallAmount: card.initialAmount ?? '',
    returnAmountNegotiation: decision === 'refund_return' && Number(card.initialAmount || 0) > 0,
    remark: card.initialRemark || '',
    lineItems: (card.initialLineItems || []).map((line) => ({ ...line }))
  }
}

function hasFinancialAdjustment(form = {}) {
  const decision = normalizeSupplierExceptionDecision(form.decision)
  return decision === 'supplement_price' || (decision === 'refund_return' && form.returnAmountNegotiation === true)
}

export function supplierExceptionDecisionOptions(card = {}) {
  return ['deduction', 'supplier_choice'].includes(card.collaborationMode)
    ? SUPPLIER_EXCEPTION_DECISIONS
    : SUPPLIER_EXCEPTION_DECISIONS.filter((item) => ['replacement', 'other'].includes(item.value))
}

export function validateSupplierExceptionReply(card = {}, form = {}) {
  if (!form.decision) return '请选择处理方式'
  if (['refund_return', 'replacement'].includes(normalizeSupplierExceptionDecision(form.decision)) && !dateOnly(form.deliveryDate)) return '请选择预计交期'
  if (!String(form.remark || '').trim()) return '请填写方案说明'
  const settlementMode = supplierExceptionSettlementMode(form.decision)
  const lineItems = list(form.lineItems)
  if (settlementMode !== 'none') {
    const invalidLine = !lineItems.length || lineItems.some((line) => {
      const quantity = Number(line.quantity)
      if (!line.lineKey || !Number.isFinite(quantity) || quantity <= 0 || !Number.isInteger(quantity)) return true
      return false
    })
    if (invalidLine) return '请至少保留一行物料/零件，并填写大于 0 的整数数量'
  }
  if (hasFinancialAdjustment(form) && !String(form.currency || '').trim()) return '请填写币种'
  if (hasFinancialAdjustment(form)) {
    const total = Number(form.overallAmount)
    if (!Number.isFinite(total) || total <= 0) {
      return normalizeSupplierExceptionDecision(form.decision) === 'refund_return'
        ? '请填写大于 0 的赔偿/补差金额'
        : '请填写大于 0 的协商总额'
    }
  }
  return ''
}

function submittedLine(line = {}) {
  return compact({
    lineKey: line.lineKey,
    purchaseOrderDetailId: line.purchaseOrderDetailId,
    orderDetailId: line.orderDetailId,
    materialId: line.materialId,
    materialNo: line.materialNo,
    materialName: line.materialName,
    partId: line.partId,
    partNo: line.partNo,
    partName: line.partName,
    specification: line.specification,
    requestedQuantity: line.requestedQuantity ?? line.orderQuantity,
    orderQuantity: line.orderQuantity,
    quantity: Number(line.quantity),
    unit: line.unit,
    isExceptionMainDetail: line.isExceptionMainDetail
  })
}

export function buildSupplierExceptionReplyPayload(card = {}, form = {}) {
  const validationError = validateSupplierExceptionReply(card, form)
  if (validationError) throw new Error(validationError)
  const settlementMode = supplierExceptionSettlementMode(form.decision)
  const lineItems = settlementMode === 'none'
    ? undefined
    : list(form.lineItems).map((line) => submittedLine(line))
  const payload = compact({
    ...(card.binding || {}),
    decision: form.decision,
    lineItems,
    supplierProposedDeliveryAt: dateOnly(form.deliveryDate),
    supplierReplyRemark: String(form.remark || '').trim(),
    idempotencyKey: `erp-exception:${card.exceptionId}:supplier-reply:${card.binding?.proposalVersion ?? 1}:${card.binding?.expectedVersion ?? 0}`
  })
  if (hasFinancialAdjustment(form)) {
    payload.currency = String(form.currency || '').trim().toUpperCase()
    payload.supplierProposedTaxIncluded = Boolean(form.taxIncluded)
    payload.supplierProposedAmount = Number(form.overallAmount)
  }
  return payload
}
