export function entrustRecord(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

export function entrustList(value) {
  return Array.isArray(value) ? value : []
}

export function entrustNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const result = Number(value)
  return Number.isFinite(result) ? result : null
}

export function entrustText(value) {
  return value == null ? '' : String(value).trim()
}

export function buyerQuoteAmountInputText(value, fallback = '0') {
  if (value === null || value === undefined || String(value).trim() === '') return fallback
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount < 0) return fallback
  return amount
    .toFixed(2)
    .replace(/(\.\d*?[1-9])0+$/, '$1')
    .replace(/\.0+$/, '')
}

export function buyerQuoteDecimalInputText(value) {
  const raw = value == null ? '' : String(value).trim()
  if (!raw) return ''
  if (/^(?:\d+(?:\.\d*)?|\.\d+)[eE][+-]?\d+$/.test(raw)) {
    return buyerQuoteAmountInputText(raw, '')
  }
  const cleaned = raw.replace(/[^\d.]/g, '')
  const dotIndex = cleaned.indexOf('.')
  if (dotIndex < 0) return cleaned
  const integer = cleaned.slice(0, dotIndex)
  const decimal = cleaned.slice(dotIndex + 1).replace(/\./g, '').slice(0, 2)
  return `${integer || '0'}.${decimal}`
}

function read(source, camel, snake, fallback = undefined) {
  const row = entrustRecord(source)
  if (row[camel] !== undefined) return row[camel]
  if (row[snake] !== undefined) return row[snake]
  return fallback
}

function unwrapData(payload) {
  const root = entrustRecord(payload)
  return Object.keys(entrustRecord(root.data)).length ? entrustRecord(root.data) : root
}

function normalizeQuoteLine(line) {
  const row = entrustRecord(line)
  const partNo = entrustText(read(row, 'partNo', 'part_no'))
  if (!partNo) return null
  return {
    partNo,
    unitPrice: entrustNumber(read(row, 'unitPrice', 'unit_price')),
    totalPrice: entrustNumber(read(row, 'totalPrice', 'total_price')),
  }
}

function normalizeQuote(row) {
  const source = entrustRecord(row)
  const invitationId = entrustNumber(read(source, 'invitationId', 'invitation_id'))
  if (invitationId == null) return null
  return {
    invitationId,
    supplierId: entrustNumber(read(source, 'supplierId', 'supplier_id')) || 0,
    supplierName: entrustText(read(source, 'supplierName', 'supplier_name')),
    invitationStatus: entrustText(read(source, 'invitationStatus', 'invitation_status')),
    quotationId: entrustNumber(read(source, 'quotationId', 'quotation_id')),
    quoteTotalAmount: entrustNumber(read(source, 'quoteTotalAmount', 'quote_total_amount')),
    rangeResult: entrustText(read(source, 'rangeResult', 'range_result')) || null,
    quotedAt: entrustText(read(source, 'quotedAt', 'quoted_at')) || null,
    lines: entrustList(source.lines).map(normalizeQuoteLine).filter(Boolean),
  }
}

function normalizePart(row, fallbackTotalAmount = undefined) {
  const source = entrustRecord(row)
  const partNo = entrustText(read(source, 'partNo', 'part_no'))
  if (!partNo) return null
  const processSource = source.processes ?? source.processes_json
  const processes = entrustList(processSource)
    .map((item) => typeof item === 'object'
      ? entrustText(item.name || item.processName || item.process_name || item.label)
      : entrustText(item))
    .filter(Boolean)
  const processFallback = entrustText(
    source.accountingProcessDisplay
      ?? source.accounting_process_display
      ?? source.accountingProcess
      ?? source.accounting_process
  )
  const referenceAmount = read(source, 'referenceTotalAmount', 'reference_total_amount')
  const resolvedReferenceAmount = referenceAmount !== null && referenceAmount !== undefined
    ? referenceAmount
    : (fallbackTotalAmount !== undefined ? fallbackTotalAmount : read(source, 'totalAmount', 'total_amount'))
  return {
    partNo,
    partName: entrustText(read(source, 'partName', 'part_name')),
    moldCode: entrustText(read(source, 'moldCode', 'mold_code', read(source, 'moldNo', 'mold_no'))),
    quantity: entrustNumber(read(source, 'quantity', 'order_qty', source.qty)) || 1,
    material: entrustText(source.material),
    spec: entrustText(source.spec),
    lengthVal: entrustNumber(read(source, 'lengthVal', 'length_val')),
    widthVal: entrustNumber(read(source, 'widthVal', 'width_val')),
    thicknessVal: entrustNumber(read(source, 'thicknessVal', 'thickness_val')),
    processes: processes.length ? processes : (processFallback ? [processFallback] : []),
    referenceTotalAmount: entrustNumber(resolvedReferenceAmount),
  }
}

function responseRows(payload) {
  if (Array.isArray(payload)) return payload
  const root = entrustRecord(payload)
  if (Array.isArray(root.rows)) return root.rows
  if (Array.isArray(root.data)) return root.data
  if (Array.isArray(root.data?.rows)) return root.data.rows
  return []
}

export function normalizeBuyerQuoteParts(payload) {
  return responseRows(payload).map((row) => normalizePart(row)).filter(Boolean)
}

export function normalizeBuyerQuoteView(payload) {
  const source = unwrapData(payload)
  const inquiryId = entrustNumber(read(source, 'inquiryId', 'inquiry_id'))
  if (inquiryId == null) return null
  return {
    inquiryId,
    projectId: entrustNumber(read(source, 'projectId', 'project_id')),
    projectNo: entrustText(read(source, 'projectNo', 'project_no')),
    projectName: entrustText(read(source, 'projectName', 'project_name')),
    outsourceType: entrustText(read(source, 'outsourceType', 'outsource_type')).toLowerCase(),
    status: entrustText(source.status),
    deliveryDate: entrustText(read(source, 'deliveryDate', 'delivery_date')) || null,
    deadline: entrustText(source.deadline) || null,
    referenceTotalAmount: entrustNumber(read(source, 'referenceTotalAmount', 'reference_total_amount')),
    ourQuoteAmount: entrustNumber(read(source, 'ourQuoteAmount', 'our_quote_amount')),
    autoAcceptMinAmount: entrustNumber(read(source, 'autoAcceptMinAmount', 'auto_accept_min_amount')),
    autoAcceptMaxAmount: entrustNumber(read(source, 'autoAcceptMaxAmount', 'auto_accept_max_amount')),
    finalDealAmount: entrustNumber(read(source, 'finalDealAmount', 'final_deal_amount')),
    quoteEditable: Boolean(read(source, 'quoteEditable', 'quote_editable')),
    quotes: entrustList(source.quotes).map(normalizeQuote).filter(Boolean),
    parts: entrustList(source.parts).map((part) => normalizePart(part)).filter(Boolean),
  }
}

export function normalizeBuyerQuotePendingRows(payload, mode = 'buyer_quote') {
  return responseRows(payload).map((row) => {
    const source = entrustRecord(row)
    const inquiryId = entrustNumber(read(source, 'inquiryId', 'inquiry_id'))
    if (inquiryId == null) return null
    return {
      mode,
      inquiryId,
      projectId: entrustNumber(read(source, 'projectId', 'project_id')),
      projectNo: entrustText(read(source, 'projectNo', 'project_no')),
      projectName: entrustText(read(source, 'projectName', 'project_name')),
      outsourceType: entrustText(read(source, 'outsourceType', 'outsource_type')).toLowerCase(),
      title: entrustText(source.title),
      deliveryDate: entrustText(read(source, 'deliveryDate', 'delivery_date')) || null,
      referenceTotalAmount: entrustNumber(read(source, 'referenceTotalAmount', 'reference_total_amount')),
      createdAt: entrustText(read(source, 'createdAt', 'created_at')) || null,
      overRangeCount: entrustNumber(read(source, 'overRangeCount', 'over_range_count')) || 0,
      lowestOverQuoteAmount: entrustNumber(read(source, 'lowestOverQuoteAmount', 'lowest_over_quote_amount')),
      finalDealAmount: entrustNumber(read(source, 'finalDealAmount', 'final_deal_amount')),
    }
  }).filter(Boolean)
}

export function normalizeInquiryCandidates(payload) {
  const source = unwrapData(payload)
  const groups = entrustRecord(source.groups)
  const result = []
  const seen = new Set()
  ;['A', 'B', 'C'].forEach((groupKey) => {
    entrustList(groups[groupKey]).forEach((row) => {
      const item = entrustRecord(row)
      const supplierId = entrustNumber(read(item, 'supplierId', 'supplier_id'))
      if (supplierId == null || seen.has(supplierId)) return
      seen.add(supplierId)
      const province = entrustText(item.province)
      const city = entrustText(item.city)
      result.push({
        supplierId,
        supplierName: entrustText(read(item, 'supplierName', 'supplier_name')) || `加工商#${supplierId}`,
        groupKey,
        region: [province, city].filter(Boolean).join(' '),
        coverageRatio: entrustNumber(read(item, 'coverageRatio', 'coverage_ratio')),
        inquiryStatus: entrustText(read(item, 'inquiryStatus', 'inquiry_status')),
      })
    })
  })
  return result
}

export function validateBuyerQuoteValues(values = {}) {
  const ourQuoteAmount = entrustNumber(values.ourQuoteAmount)
  const autoAcceptMaxAmount = entrustNumber(values.autoAcceptMaxAmount)
  if (ourQuoteAmount == null || autoAcceptMaxAmount == null) {
    return { valid: false, message: '请填写我方报价与直接接单上限' }
  }
  if (ourQuoteAmount <= 0 || autoAcceptMaxAmount <= 0) {
    return { valid: false, message: '报价与上限金额必须大于 0' }
  }
  return {
    valid: true,
    values: {
      ourQuoteAmount: Number(ourQuoteAmount.toFixed(2)),
      autoAcceptMaxAmount: Number(autoAcceptMaxAmount.toFixed(2)),
    },
  }
}

export function buyerQuoteRangeLabel(value) {
  return {
    in_range: '区间内',
    over_range: '超区间',
    range_unset: '未设置价格区间',
  }[entrustText(value)] || '待判定'
}

export function normalizeOutsourceApprovalDetail(payload) {
  const source = unwrapData(payload)
  const rows = entrustList(source.rows).map((row) => {
    const item = entrustRecord(row)
    return {
      moldCode: entrustText(read(item, 'moldCode', 'mold_code')),
      partNo: entrustText(read(item, 'partNo', 'part_no', read(item, 'materialNo', 'material_no'))),
      partName: entrustText(read(item, 'partName', 'part_name', read(item, 'materialName', 'material_name'))),
      material: entrustText(item.material ?? item.materialMark ?? item.material_mark),
      qty: entrustNumber(item.qty ?? item.quantity ?? item.orderQty ?? item.order_qty),
      spec: entrustText(item.spec ?? item.specification ?? item.specRaw ?? item.spec_raw),
      processes: entrustList(item.processes).length
        ? entrustList(item.processes).map((process) => {
            const detail = entrustRecord(process)
            return entrustText(detail.name ?? detail.processName ?? detail.process_name ?? detail.label ?? process)
          }).filter(Boolean).join('、')
        : entrustText(item.processes ?? item.processNames ?? item.process_names),
      schedulingReferenceAmount: entrustNumber(read(item, 'schedulingReferenceAmount', 'scheduling_reference_amount')),
      buyerQuoteAmount: entrustNumber(read(item, 'buyerQuoteAmount', 'buyer_quote_amount')),
      quoteUnitPrice: entrustNumber(read(item, 'quoteUnitPrice', 'quote_unit_price')),
      quoteTotalPrice: entrustNumber(read(item, 'quoteTotalPrice', 'quote_total_price')),
      finalDealAmount: entrustNumber(read(item, 'finalDealAmount', 'final_deal_amount')),
    }
  })
  return {
    order: entrustRecord(source.order),
    header: entrustRecord(source.header),
    rows,
    totals: entrustRecord(source.totals),
    meta: entrustRecord(source.meta),
  }
}

export function isOutsourceLumpSumPricing(payload) {
  const source = unwrapData(payload)
  const meta = entrustRecord(source.meta)
  const header = entrustRecord(source.header)
  const pricingMode = entrustText(
    read(meta, 'pricingMode', 'pricing_mode', read(header, 'pricingMode', 'pricing_mode'))
  ).toLowerCase()
  const pricingModeLabel = entrustText(
    read(meta, 'pricingModeLabel', 'pricing_mode_label', read(header, 'pricingModeLabel', 'pricing_mode_label'))
  )
  return Boolean(read(meta, 'isLumpSum', 'is_lump_sum'))
    || pricingMode === 'lump'
    || pricingMode === 'lump_sum'
    || pricingModeLabel.includes('整单')
}
