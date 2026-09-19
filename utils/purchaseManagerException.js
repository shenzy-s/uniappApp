import { normalizeSupplierExceptionCards } from './supplierException.js'

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function list(value) {
  return Array.isArray(value)
    ? value.filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    : []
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

function compact(values) {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined && value !== null && value !== '')
  )
}

function sourcesFor(card = {}) {
  const source = record(card.raw)
  const negotiation = record(source.latestNegotiation || source.latest_negotiation || source.negotiation)
  const reply = record(
    negotiation.supplierReply || negotiation.supplier_reply || source.supplierReply || source.supplier_reply
  )
  return [negotiation, reply, source]
}

function textId(value) {
  return value === undefined || value === null ? '' : String(value).trim()
}

function bindingKey(supplierId, orderId, orderDetailId) {
  const parts = [supplierId, orderId, orderDetailId].map(textId)
  return parts.every(Boolean) ? parts.join(':') : ''
}

function scalarId(value) {
  const text = textId(value)
  return /^\d+$/.test(text) && Number.isSafeInteger(Number(text)) ? Number(text) : text
}

function collaborationLabel(value) {
  if (value === 'deduction') return '扣款协商'
  if (value === 'supplier_choice') return '供应商方案协商'
  if (value === 'rectification') return '整改协同'
  return '供应商/加工方异常协同'
}

function handlingDecisionLabel(value) {
  const normalizedValue = ['no_adjustment', 'partial_adjustment'].includes(value) ? 'other' : value
  const labels = {
    refund_return: '退货',
    supplement_price: '补价',
    replacement: '换货/补料',
    other: '其它'
  }
  return labels[normalizedValue] || textId(value) || '-'
}

export function purchaseManagerExceptionStatusLabel(card = {}) {
  if (card.archived || ['archived', 'closed', 'completed', 'cancelled'].includes(card.status)) return '已归档'
  if (['pending_supplier', 'waiting_supplier_reply'].includes(card.status)) return '待供应商处理'
  if (card.status === 'waiting_internal_approval') return '审批中'
  if (['supplier_replied', 'buyer_reviewing'].includes(card.status)) return '采购处理中'
  if (['buyer_confirmed', 'supplier_acknowledged'].includes(card.status)) return '待采购执行'
  return '处理中'
}

function flattenLaunchOrders(launchOrders = []) {
  const options = []
  const seen = new Set()
  list(launchOrders).forEach((order) => {
    const supplierId = firstValue([order], 'supplierId', 'supplier_id')
    const supplierName = firstText([order], 'supplierName', 'supplier_name') || `供应商${textId(supplierId)}`
    const orderId = firstValue([order], 'orderId', 'order_id', 'purchaseOrderId', 'purchase_order_id')
    const orderNo = firstText([order], 'orderNo', 'order_no', 'purchaseOrderNo', 'purchase_order_no') || `采购单${textId(orderId)}`
    const moldNo = firstText([order], 'moldNo', 'mold_no')
    list(order.lines || order.line_items).forEach((line, index) => {
      const orderDetailId = firstValue(
        [line],
        'orderDetailId',
        'order_detail_id',
        'purchaseOrderDetailId',
        'purchase_order_detail_id',
        'id'
      )
      const value = bindingKey(supplierId, orderId, orderDetailId)
      if (!value || seen.has(value)) return
      seen.add(value)
      const lineNo = firstText([line], 'materialNo', 'material_no', 'partNo', 'part_no') || `明细${index + 1}`
      options.push({
        value,
        label: [supplierName, moldNo, orderNo, lineNo].filter(Boolean).join(' · '),
        supplierId,
        orderId,
        orderDetailId
      })
    })
  })
  return options
}

export function purchaseManagerExceptionBindingOptions(card = {}, launchOrders = []) {
  const options = flattenLaunchOrders(launchOrders)
  const currentValue = bindingKey(card.binding?.supplierId, card.binding?.orderId, card.binding?.orderDetailId)
  if (currentValue && !options.some((option) => option.value === currentValue)) {
    options.unshift({
      value: currentValue,
      label: [
        card.supplierName || `供应商${textId(card.binding?.supplierId)}`,
        card.moldNo && card.moldNo !== '-' ? card.moldNo : '',
        card.orderNo && card.orderNo !== '未绑定采购单' ? card.orderNo : `采购单${textId(card.binding?.orderId)}`,
        `明细${textId(card.binding?.orderDetailId)}`
      ].filter(Boolean).join(' · '),
      supplierId: card.binding?.supplierId,
      orderId: card.binding?.orderId,
      orderDetailId: card.binding?.orderDetailId,
      fallback: true
    })
  }
  return options
}

function managerCard(baseCard = {}, launchOrders = []) {
  const sources = sourcesFor(baseCard)
  const status = textId(baseCard.status).toLowerCase()
  const allowedActions = Array.isArray(baseCard.allowedActions) ? [...baseCard.allowedActions] : []
  const collaborationMode = firstText(sources, 'collaborationMode', 'collaboration_mode') || baseCard.collaborationMode
  const handlingDecision = firstText(
    sources,
    'buyerConfirmedDecision',
    'buyer_confirmed_decision',
    'supplierProposedDecision',
    'supplier_proposed_decision',
    'decision'
  ) || baseCard.handlingDecision
  const binding = compact({
    ...record(baseCard.binding),
    exceptionId: firstValue(sources, 'exceptionId', 'exception_id', 'businessId', 'business_id') ?? baseCard.binding?.exceptionId,
    negotiationId: firstValue(sources, 'negotiationId', 'negotiation_id') ?? baseCard.binding?.negotiationId,
    supplierId: firstValue(sources, 'supplierId', 'supplier_id', 'partnerId', 'partner_id') ?? baseCard.binding?.supplierId,
    orderId: firstValue(sources, 'orderId', 'order_id', 'purchaseOrderId', 'purchase_order_id') ?? baseCard.binding?.orderId,
    orderDetailId: firstValue(sources, 'orderDetailId', 'order_detail_id', 'purchaseOrderDetailId', 'purchase_order_detail_id') ?? baseCard.binding?.orderDetailId,
    expectedVersion: firstValue(sources, 'expectedVersion', 'expected_version', 'negotiationStatusVersion', 'negotiation_status_version', 'statusVersion', 'status_version') ?? baseCard.binding?.expectedVersion ?? 0,
    tenantId: firstValue(sources, 'tenantId', 'tenant_id') ?? baseCard.binding?.tenantId
  })
  const card = {
    ...baseCard,
    id: `purchase-manager-exception-${baseCard.exceptionId}`,
    status,
    archived: Boolean(baseCard.archived),
    allowedActions,
    actionable: !baseCard.archived && status === 'waiting_internal_approval' && allowedActions.includes('production_exception_internal_approval'),
    originLabel: firstText(sources, 'originExceptionLabel', 'origin_exception_label') || baseCard.originLabel || '业务异常',
    collaborationMode,
    collaborationLabel: collaborationLabel(collaborationMode),
    handlingDecision,
    handlingDecisionLabel: handlingDecisionLabel(handlingDecision),
    approvedAmount: firstValue(sources, 'buyerConfirmedAmount', 'buyer_confirmed_amount', 'settlementAmount', 'settlement_amount') ?? '',
    currency: firstText(sources, 'currency') || 'CNY',
    lineItems: Array.isArray(baseCard.initialLineItems) ? baseCard.initialLineItems.map((line) => ({ ...line })) : [],
    supplierReplyRemark: firstText(sources, 'supplierReplyRemark', 'supplier_reply_remark'),
    buyerConfirmedRemark: firstText(sources, 'buyerConfirmedRemark', 'buyer_confirmed_remark', 'supplierVisibleRemark', 'supplier_visible_remark'),
    binding
  }
  card.currentBindingKey = bindingKey(binding.supplierId, binding.orderId, binding.orderDetailId)
  card.bindingOptions = purchaseManagerExceptionBindingOptions(card, launchOrders)
  card.statusLabel = purchaseManagerExceptionStatusLabel(card)
  return card
}

export function normalizePurchaseManagerExceptionCards(rows = [], archiveMode = 'active', launchOrders = []) {
  return normalizeSupplierExceptionCards(rows, archiveMode).map((card) => managerCard(card, launchOrders))
}

export function createPurchaseManagerExceptionApprovalForm(card = {}) {
  return {
    approvalDecision: 'approve',
    approvalBindingKey: card.currentBindingKey || '',
    approvedAmount: card.approvedAmount ?? '',
    approvalReason: ''
  }
}

export function validatePurchaseManagerExceptionApproval(card = {}, form = {}) {
  if (!card.actionable) return '当前异常不可审批，请刷新后重试'
  if (!['approve', 'reject'].includes(form.approvalDecision)) return '请选择审批结论'
  const parts = String(form.approvalBindingKey || '').split(':').map((item) => item.trim())
  if (parts.length !== 3 || parts.some((item) => !item)) return '请选择扣款业务绑定'
  const amountText = String(form.approvedAmount ?? '').trim()
  if (amountText) {
    const amount = Number(amountText)
    if (!Number.isFinite(amount) || amount < 0) return '核准扣款金额必须是不小于 0 的数字'
  }
  if (!String(form.approvalReason || '').trim()) return '请填写审批意见'
  return ''
}

export function buildPurchaseManagerExceptionApprovalPayload(card = {}, form = {}) {
  const validationError = validatePurchaseManagerExceptionApproval(card, form)
  if (validationError) throw new Error(validationError)
  const [supplierId, orderId, orderDetailId] = String(form.approvalBindingKey).split(':').map(scalarId)
  const approvalReason = String(form.approvalReason).trim()
  const payload = compact({
    ...record(card.binding),
    supplierId,
    orderId,
    orderDetailId,
    approvalDecision: form.approvalDecision,
    approvalBindingKey: String(form.approvalBindingKey),
    approvalReason,
    rejectReason: form.approvalDecision === 'reject' ? approvalReason : undefined,
    idempotencyKey: `erp-exception:${card.exceptionId}:approval:${card.binding?.expectedVersion ?? 0}`
  })
  const amountText = String(form.approvedAmount ?? '').trim()
  if (amountText) payload.approvedAmount = Number(amountText)
  return payload
}
