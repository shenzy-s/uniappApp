const FORMAL_REPLY_STATUSES = new Set([
  'quoted',
  'quote_replied',
  'quote_received',
  'quote_submitted',
  'submitted_to_erp'
])

const TOTAL_PRICE_KEYS = [
  'finalConfirmedPrice',
  'final_confirmed_price',
  'totalPrice',
  'total_price',
  'totalAmount',
  'total_amount',
  'quoteAmount',
  'quote_amount',
  'amount'
]

const LINE_PRICE_KEYS = [
  'unitPrice',
  'unit_price',
  'quotedUnitPrice',
  'quoted_unit_price',
  'quotedPrice',
  'quoted_price',
  'price'
]

const DETAIL_ID_KEYS = ['requestDetailId', 'request_detail_id']
const SUPPLIER_ID_KEYS = ['supplierId', 'supplier_id', 'partnerId', 'partner_id', 'orderSupplierId', 'order_supplier_id']
const SUPPLIER_CODE_KEYS = ['supplierCode', 'supplier_code', 'partnerCode', 'partner_code']
const SUPPLIER_NAME_KEYS = ['supplierName', 'supplier_name', 'partnerName', 'partner_name']
const DISPATCH_ID_KEYS = ['dispatchId', 'dispatch_id', 'erpDispatchId', 'erp_dispatch_id']

function sourceRecord(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstValue(records, keys) {
  for (const record of records.map(sourceRecord)) {
    for (const key of keys) {
      const value = record[key]
      if (value !== undefined && value !== null && String(value).trim() !== '') return value
    }
  }
  return null
}

function firstPositiveNumber(records, keys) {
  for (const record of records.map(sourceRecord)) {
    for (const key of keys) {
      const number = Number(record[key])
      if (Number.isFinite(number) && number > 0) return number
    }
  }
  return null
}

function recordRows(value) {
  return Array.isArray(value) ? value.map(sourceRecord).filter((item) => Object.keys(item).length) : []
}

function linePriceRows(record) {
  const source = sourceRecord(record)
  for (const rows of [recordRows(source.linePrices), recordRows(source.line_prices)]) {
    if (rows.some((line) => firstPositiveNumber([line], LINE_PRICE_KEYS) !== null)) return rows
  }
  return []
}

function normalizedIdentity(value) {
  return value === undefined || value === null ? '' : String(value).trim().toLowerCase()
}

function identityValues(record, keys) {
  const source = sourceRecord(record)
  return keys.map((key) => normalizedIdentity(source[key])).filter(Boolean)
}

export function formalQuoteReplyHasEvidence(reply = {}) {
  const source = sourceRecord(reply)
  if (!Object.keys(source).length) return false
  if (FORMAL_REPLY_STATUSES.has(normalizedIdentity(source.status))) return true
  if (firstPositiveNumber([source], TOTAL_PRICE_KEYS) !== null) return true
  if (firstPositiveNumber([source], LINE_PRICE_KEYS) !== null) return true
  return linePriceRows(source).some((line) => firstPositiveNumber([line], LINE_PRICE_KEYS) !== null)
}

export function formalQuoteDispatches(dispatches = []) {
  return recordRows(dispatches).filter((dispatch) => (
    normalizedIdentity(dispatch.status) === 'quote_replied' &&
    formalQuoteReplyHasEvidence(dispatch.reply)
  ))
}

export function formalQuoteDispatchForCandidate(dispatches = [], candidate = {}) {
  const formalDispatches = formalQuoteDispatches(dispatches)
  const source = sourceRecord(candidate)
  const candidateDispatchIds = new Set(identityValues(source, DISPATCH_ID_KEYS))
  if (source.reply || normalizedIdentity(source.id).startsWith('dispatch:')) {
    const candidateId = normalizedIdentity(source.id)
    if (candidateId) candidateDispatchIds.add(candidateId)
  }
  const dispatchMatch = formalDispatches.find((dispatch) => (
    [...identityValues(dispatch, DISPATCH_ID_KEYS), normalizedIdentity(dispatch.id)]
      .filter(Boolean)
      .some((value) => candidateDispatchIds.has(value))
  ))
  if (dispatchMatch) return dispatchMatch

  for (const keys of [SUPPLIER_ID_KEYS, SUPPLIER_CODE_KEYS, SUPPLIER_NAME_KEYS]) {
    const candidateValues = new Set(identityValues(source, keys))
    if (!candidateValues.size) continue
    const supplierMatch = formalDispatches.find((dispatch) => (
      identityValues(dispatch, keys).some((value) => candidateValues.has(value))
    ))
    if (supplierMatch) return supplierMatch
  }
  return null
}

function completeQuoteLineRows(reply = {}, details = []) {
  const detailIds = recordRows(details).map((detail) => firstValue([detail], DETAIL_ID_KEYS))
  if (!detailIds.length || detailIds.some((id) => id === null)) return []
  if (new Set(detailIds.map(String)).size !== detailIds.length) return []

  const lines = linePriceRows(reply)
  const linesByDetailId = new Map()
  for (const line of lines) {
    const detailId = firstValue([line], DETAIL_ID_KEYS)
    if (detailId === null || firstPositiveNumber([line], LINE_PRICE_KEYS) === null) return []
    const key = String(detailId)
    if (linesByDetailId.has(key)) return []
    linesByDetailId.set(key, line)
  }
  if (linesByDetailId.size !== detailIds.length) return []
  return detailIds.every((id) => linesByDetailId.has(String(id))) ? lines : []
}

export function hasCompleteFormalQuoteCandidate(dispatches = [], details = []) {
  return formalQuoteDispatches(dispatches).some((dispatch) => {
    const supplierId = firstValue([dispatch], SUPPLIER_ID_KEYS)
    return supplierId !== null && completeQuoteLineRows(dispatch.reply, details).length > 0
  })
}

export function quoteReplySummaryCount(records = []) {
  for (const record of records.map(sourceRecord)) {
    for (const key of ['quoteRepliedCount', 'quote_replied_count']) {
      const value = Number(record[key])
      if (Number.isFinite(value)) return Math.max(0, Math.trunc(value))
    }
  }
  return 0
}

export function buildQuoteCompareButtonState({
  approvalPending = false,
  approvalRequired = false,
  groupId = '',
  hasCandidate = false,
  hasEvidence = false,
  inCompareStage = false,
  replySummaryCount = 0
} = {}) {
  if (approvalRequired) {
    return {
      visible: true,
      enabled: Boolean(String(groupId || '').trim()),
      label: '提交审批',
      title: '读取 ERP 正式报价并选择价格审批人',
      requiresDetail: false
    }
  }
  if (approvalPending) {
    return { visible: false, enabled: false, label: '比价', title: '', requiresDetail: false }
  }

  const hasReplySummary = Number(replySummaryCount) > 0
  const visible = Boolean(inCompareStage && (hasCandidate || hasEvidence || hasReplySummary))
  const enabled = Boolean(inCompareStage && (hasCandidate || hasReplySummary))
  return {
    visible,
    enabled,
    label: '比价',
    title: hasCandidate
      ? '按最低总价供应商比价'
      : hasReplySummary
        ? '读取 ERP 完整报价明细并比价'
        : 'ERP 未返回完整报价明细',
    requiresDetail: !hasCandidate && hasReplySummary
  }
}
