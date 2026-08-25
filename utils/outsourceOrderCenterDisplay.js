const UNKNOWN_MOLD = '未关联模号'
const UNKNOWN_BATCH = '未分批'

const TYPE_LABELS = Object.freeze({
  operation: '工序委外',
  process: '工序委外',
  part: '零件委外',
  mold: '模具委外'
})

const STAGE_LABELS = Object.freeze({
  pending_match: '待匹配',
  pending_accept: '待接单',
  accepted: '已接单',
  material_receiving: '待来料',
  producing: '生产中',
  shipping: '待发货',
  delivered: '已交付'
})

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function list(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.data?.rows)) return value.data.rows
  return []
}

function text(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

function numberOrNull(value) {
  if (value === undefined || value === null || value === '') return null
  const result = Number(value)
  return Number.isFinite(result) ? result : null
}

function normalizedTrace(raw = {}, index = 0) {
  const source = record(raw)
  return {
    ...source,
    traceKey: text(source.traceKey, source.trace_key, `outsource-trace-${index}`),
    projectId: numberOrNull(source.projectId ?? source.project_id),
    projectNo: text(source.projectNo, source.project_no),
    projectName: text(source.projectName, source.project_name),
    moldNo: text(source.moldNo, source.mold_no),
    orderNo: text(source.orderNo, source.order_no),
    orderId: numberOrNull(source.orderId ?? source.order_id),
    inquiryId: numberOrNull(source.inquiryId ?? source.inquiry_id),
    flowStatus: text(source.flowStatus, source.flow_status),
    flowStatusLabel: text(source.flowStatusLabel, source.flow_status_label),
    nextAction: text(source.nextAction, source.next_action),
    blocker: text(source.blocker, source.orchestrationError, source.orchestration_error),
    updatedAt: text(source.updatedAt, source.updated_at),
    events: list(source.events)
  }
}

export function splitOutsourceMoldBatch(moldNo = '') {
  const normalized = text(moldNo).split(/[、,，;/|]/)[0]?.trim().toUpperCase()
  if (!normalized || normalized === UNKNOWN_MOLD) {
    return { moldBase: UNKNOWN_MOLD, batchNo: UNKNOWN_BATCH, batchLabel: UNKNOWN_BATCH }
  }
  const match = normalized.match(/^(M\d{6})[.\-_]?(P\d+)\b/i)
  if (match) {
    const moldBase = match[1].toUpperCase()
    const batchNo = match[2].toUpperCase()
    return { moldBase, batchNo, batchLabel: `${moldBase}-${batchNo}` }
  }
  const base = normalized.match(/^(M\d{6})\b/i)
  if (base) return { moldBase: base[1].toUpperCase(), batchNo: UNKNOWN_BATCH, batchLabel: UNKNOWN_BATCH }
  return { moldBase: normalized, batchNo: UNKNOWN_BATCH, batchLabel: UNKNOWN_BATCH }
}

function traceTime(trace = {}) {
  const source = record(trace)
  const events = list(source.events)
  const latest = events[events.length - 1] || {}
  return text(source.updatedAt, source.updated_at, latest.occurredAt, latest.occurred_at)
}

function archiveState(row = {}) {
  const explicit = text(row.archiveState, row.archive_state).toLowerCase()
  if (explicit === 'archived') return 'archived'
  const status = text(row.status).toLowerCase()
  const stage = text(row.stage).toLowerCase()
  return ['closed', 'cancelled', 'canceled', 'completed', 'archived'].includes(status) || stage === 'delivered'
    ? 'archived'
    : 'active'
}

export function resolveOutsourceTypeLabel(row = {}) {
  const label = text(row.outsourceTypeLabel, row.outsource_type_label, row.context?.outsourceTypeLabel)
  if (label && !TYPE_LABELS[label.toLowerCase()]) return label
  const key = text(row.outsourceType, row.outsource_type, row.context?.outsourceType, label).toLowerCase()
  return TYPE_LABELS[key] || '待识别'
}

export function resolveOutsourceStatusLabel(row = {}) {
  const status = text(row.status).toLowerCase()
  if (status === 'rejected') return '已拒绝'
  if (status === 'cancelled' || status === 'canceled') return '已取消'
  const fulfillment = text(row.fulfillmentStatus, row.fulfillment_status).toLowerCase()
  if (fulfillment === 'delivered') return '已交付'
  if (fulfillment === 'shipped') return '已发货'
  if (fulfillment === 'partial') return '部分发货'
  const stage = text(row.stage).toLowerCase()
  const material = text(row.materialSupplyStatus, row.material_supply_status).toLowerCase()
  if (['accepted', 'material_receiving', 'producing'].includes(stage)) {
    if (material === 'not_shipped') return '原料待发货'
    if (material === 'partial') return '原料部分发货'
  }
  const rawLabel = text(row.statusLabel, row.status_label)
  const rawKey = rawLabel.toLowerCase()
  if (rawLabel && !STAGE_LABELS[rawKey] && !['open', 'closed'].includes(rawKey)) return rawLabel
  return STAGE_LABELS[stage] || STAGE_LABELS[rawKey] || (status === 'closed' ? '已关闭' : '进行中')
}

function rowFromSidebar({ mold, batch, typeNode, project, order, trace }) {
  const context = record(order.context)
  const parsed = splitOutsourceMoldBatch(text(context.moldNo, context.moldBase, mold.moldNo, mold.label, trace?.moldNo))
  const moldBase = text(context.moldBase, parsed.moldBase, mold.moldNo, mold.label, UNKNOWN_MOLD)
  const batchNo = text(context.batchNo, batch.batchNo, parsed.batchNo, UNKNOWN_BATCH)
  const batchLabel = text(batch.label, batchNo === UNKNOWN_BATCH ? UNKNOWN_BATCH : `${moldBase}-${batchNo}`)
  const orderNo = text(order.orderNo, context.orderNo)
  const orderId = text(order.orderId, context.orderId, trace?.orderId)
  const projectNo = text(project.projectNo, project.label, context.projectNo, trace?.projectNo, '未关联项目')
  const row = {
    key: orderNo ? `order:${orderNo}` : `project:${projectNo}:${moldBase}:${batchNo}`,
    moldBase,
    batchNo,
    batchLabel,
    projectNo,
    projectName: text(trace?.projectName),
    orderNo,
    orderId,
    orderLabel: orderNo || projectNo,
    supplierName: text(order.supplierName, context.supplierName),
    processName: text(order.processName, context.processName),
    outsourceType: text(typeNode.outsourceType, typeNode.key, context.outsourceType),
    outsourceTypeLabel: text(typeNode.label, context.outsourceTypeLabel),
    status: text(order.status, context.status),
    stage: text(order.stage, context.stage),
    statusLabel: text(order.statusLabel, trace?.flowStatusLabel),
    fulfillmentStatus: text(order.fulfillmentStatus, context.fulfillmentStatus),
    materialSupplyStatus: text(order.materialSupplyStatus, context.materialSupplyStatus),
    updatedAt: text(order.updatedAt, traceTime(trace)),
    deliveryDate: text(order.deliveryDate, context.deliveryDate),
    trace,
    archiveState: archiveState({ ...context, ...order })
  }
  row.statusLabel = resolveOutsourceStatusLabel(row)
  row.outsourceTypeLabel = resolveOutsourceTypeLabel(row)
  row.businessCategory = outsourceBusinessCategory(row)
  row.businessStageLabel = outsourceBusinessStageLabel(row)
  return row
}

function rowFromTrace(trace) {
  const parsed = splitOutsourceMoldBatch(trace.moldNo || trace.projectName)
  const row = {
    key: trace.orderNo ? `order:${trace.orderNo}` : `project:${trace.projectNo}:${parsed.moldBase}:${parsed.batchNo}`,
    moldBase: parsed.moldBase,
    batchNo: parsed.batchNo,
    batchLabel: parsed.batchLabel,
    projectNo: trace.projectNo || '未关联项目',
    projectName: trace.projectName,
    orderNo: trace.orderNo,
    orderId: trace.orderId ? String(trace.orderId) : '',
    orderLabel: trace.orderNo || trace.projectNo || '委外项目',
    supplierName: '',
    processName: '',
    outsourceType: '',
    outsourceTypeLabel: '待识别',
    status: '',
    stage: '',
    statusLabel: trace.flowStatusLabel || trace.flowStatus || '待跟进',
    fulfillmentStatus: '',
    materialSupplyStatus: '',
    updatedAt: traceTime(trace),
    deliveryDate: '',
    trace,
    archiveState: trace.flowStatus.toLowerCase() === 'delivered' ? 'archived' : 'active'
  }
  row.businessCategory = outsourceBusinessCategory(row)
  row.businessStageLabel = outsourceBusinessStageLabel(row)
  if (!row.statusLabel || /(编排|orchestration|流程更新)/i.test(row.statusLabel)) {
    row.statusLabel = row.businessStageLabel
  }
  return row
}

export function buildOutsourceOrderCenterRows(sidebarTree = {}, rawTraces = []) {
  const traces = list(rawTraces).map(normalizedTrace).filter((item) => item.projectNo)
  const traceByProject = new Map(traces.map((trace) => [trace.projectNo.toLowerCase(), trace]))
  const rows = []
  const seenKeys = new Set()
  const projectsWithRows = new Set()

  for (const mold of list(sidebarTree.molds)) {
    for (const batch of list(mold.batches)) {
      for (const typeNode of list(batch.types)) {
        for (const project of list(typeNode.projects)) {
          const projectNo = text(project.projectNo, project.label)
          for (const order of list(project.orders)) {
            const row = rowFromSidebar({
              mold: record(mold),
              batch: record(batch),
              typeNode: record(typeNode),
              project: record(project),
              order: record(order),
              trace: traceByProject.get(projectNo.toLowerCase()) || null
            })
            if (seenKeys.has(row.key)) continue
            seenKeys.add(row.key)
            projectsWithRows.add(row.projectNo.toLowerCase())
            rows.push(row)
          }
        }
      }
    }
  }

  for (const trace of traces) {
    if (projectsWithRows.has(trace.projectNo.toLowerCase())) continue
    const row = rowFromTrace(trace)
    if (!seenKeys.has(row.key)) rows.push(row)
  }
  return rows
}

export function outsourceBusinessCategory(row = {}) {
  if (text(row.status).toLowerCase() === 'rejected') return 'pending_order'
  if (row.archiveState === 'archived') return 'shipping'
  const stage = text(row.stage).toLowerCase()
  const flowStatus = text(row.trace?.flowStatus, row.trace?.flow_status).toLowerCase()
  if ([
    'pending_decision', 'pending_inquiry', 'pending_buyer_quote', 'pending_inquiry_send',
    'pending_quote', 'pending_final_price', 'pending_dispatch', 'pending_order', 'dispatch_exhausted'
  ].includes(flowStatus)) return 'pending_order'
  if (stage === 'shipping' || ['partial', 'shipped', 'delivered'].includes(text(row.fulfillmentStatus).toLowerCase())) return 'shipping'
  if (stage === 'material_receiving' || (
    ['accepted', 'producing'].includes(stage) && ['not_shipped', 'partial'].includes(text(row.materialSupplyStatus).toLowerCase())
  )) return 'material_pending'
  if (stage === 'producing') return 'producing'
  if (['pending_accept', 'accepted'].includes(stage) || row.orderNo) return 'ordered'
  return 'pending_order'
}

export function outsourceBusinessStageLabel(row = {}) {
  if (text(row.status).toLowerCase() === 'rejected') return '已拒绝'
  if (row.archiveState === 'archived') return '已交付'
  return {
    pending_order: '待下单',
    ordered: '已下单',
    material_pending: '原料待发货',
    producing: '加工中',
    shipping: '成品发货'
  }[outsourceBusinessCategory(row)] || '进行中'
}

export function filterOutsourceOrderRows(rows = [], { businessType = 'all', view = 'all' } = {}) {
  return list(rows).filter((row) => {
    if (view === 'active' && row.archiveState === 'archived') return false
    if (view === 'archived' && row.archiveState !== 'archived') return false
    if (view === 'archived') return businessType === 'all'
    return businessType === 'all' || row.businessCategory === businessType
  })
}

export function groupOutsourceOrderRows(rows = []) {
  const moldMap = new Map()
  for (const row of list(rows)) {
    const moldKey = text(row.moldBase, UNKNOWN_MOLD).toLowerCase()
    if (!moldMap.has(moldKey)) {
      moldMap.set(moldKey, { key: `mold:${moldKey}`, label: row.moldBase || UNKNOWN_MOLD, batches: [], orderCount: 0 })
    }
    const mold = moldMap.get(moldKey)
    const batchKey = `${moldKey}:${text(row.batchNo, UNKNOWN_BATCH).toLowerCase()}`
    let batch = mold.batches.find((item) => item.key === batchKey)
    if (!batch) {
      batch = { key: batchKey, label: row.batchLabel || row.batchNo || UNKNOWN_BATCH, batchNo: row.batchNo || UNKNOWN_BATCH, rows: [] }
      mold.batches.push(batch)
    }
    batch.rows.push(row)
    mold.orderCount += 1
  }
  const result = Array.from(moldMap.values())
  result.forEach((mold) => {
    mold.batches.sort((a, b) => batchSortKey(a.batchNo).localeCompare(batchSortKey(b.batchNo)))
    mold.batches.forEach((batch) => batch.rows.sort((a, b) => a.orderLabel.localeCompare(b.orderLabel)))
    mold.batchCount = mold.batches.length
  })
  return result.sort((a, b) => a.label.localeCompare(b.label))
}

function batchSortKey(batchNo = '') {
  const match = text(batchNo).toUpperCase().match(/^P(\d+)$/)
  if (match) return `0:${String(Number(match[1])).padStart(6, '0')}`
  if (batchNo === UNKNOWN_BATCH) return `2:${batchNo}`
  return `1:${batchNo}`
}

export function outsourceOrderMetrics(rows = []) {
  const normalized = list(rows)
  return {
    total: normalized.length,
    orderCount: normalized.length,
    projectCount: new Set(normalized.map((row) => row.projectNo).filter(Boolean)).size
  }
}

function partStatus(row = {}, owner = {}) {
  const stage = text(owner.stage).toLowerCase()
  const qty = Math.max(0, numberOrNull(row.order_qty ?? row.orderQty ?? row.qty ?? row.quantity) || 0)
  const shipped = Math.max(0, numberOrNull(row.product_shipped_qty ?? row.productShippedQty) || 0)
  const received = Math.max(0, numberOrNull(row.product_received_qty ?? row.productReceivedQty) || 0)
  const materialShipped = Math.max(0, numberOrNull(row.material_shipped_qty ?? row.materialShippedQty) || 0)
  const materialRequiredRaw = row.material_required ?? row.materialRequired
  const materialRequired = ![false, 0, '0'].includes(materialRequiredRaw)
  if (stage === 'delivered' || (qty > 0 && received >= qty)) return '已交付'
  if (qty > 0 && shipped >= qty) return '已发货'
  if (shipped > 0) return '部分发货'
  if (materialRequired && ['accepted', 'material_receiving', 'producing'].includes(stage)) {
    if (qty > 0 && materialShipped >= qty) return '原料已发货'
    if (materialShipped > 0) return '原料部分发货'
    return '原料待发货'
  }
  return text(row.statusLabel, row.status_label, owner.statusLabel, '生产中')
}

function partSpec(row = {}) {
  const direct = text(row.spec, row.specification, row['规格'])
  if (direct) return direct
  const values = [
    numberOrNull(row.length_val ?? row.lengthVal ?? row.length),
    numberOrNull(row.width_val ?? row.widthVal ?? row.width),
    numberOrNull(row.thickness_val ?? row.thicknessVal ?? row.thickness ?? row.height_val ?? row.heightVal ?? row.height)
  ]
  return values.every((value) => value === null) ? '' : values.map((value) => value === null ? '-' : String(value)).join(' × ')
}

function processesText(value) {
  if (Array.isArray(value)) {
    return value.map((item) => typeof item === 'string' ? item : text(item.name, item.processName, item.label)).filter(Boolean).join('、')
  }
  if (value && typeof value === 'object') return Object.values(value).map((item) => text(item)).filter(Boolean).join('、')
  return text(value)
}

export function normalizeOutsourceOrderDetail(payload = {}, owner = {}) {
  const rawOrder = record(payload.order)
  const operationMode = ['operation', 'process'].includes(text(owner.outsourceType).toLowerCase())
    || text(owner.outsourceTypeLabel).includes('工序')
  const partRows = list(payload.parts)
  const scopeRows = list(rawOrder.scope_json || rawOrder.scope_items || rawOrder.scopeItems)
  const sourceRows = partRows.length ? partRows : scopeRows
  const projectPriceMap = new Map()
  list(payload.projectParts).forEach((raw) => {
    const row = record(raw)
    const partNo = text(row.part_no, row.partNo).toUpperCase()
    const amount = numberOrNull(row.reference_total_amount ?? row.referenceTotalAmount ?? row.total_amount ?? row.totalAmount)
    if (partNo && amount !== null) projectPriceMap.set(partNo, amount)
  })
  const buyerQuote = record(payload.buyerQuote)
  const quotationId = numberOrNull(rawOrder.quotation_id ?? rawOrder.quotationId)
  const quotes = list(buyerQuote.quotes)
  const matchedQuote = quotes.find((raw) => quotationId !== null && numberOrNull(raw?.quotationId ?? raw?.quotation_id) === quotationId)
    || quotes.find((raw) => (numberOrNull(raw?.quoteTotalAmount ?? raw?.quote_total_amount) || 0) > 0)
    || {}
  const quoteLineMap = new Map()
  list(matchedQuote.lines).forEach((raw) => {
    const row = record(raw)
    const partNo = text(row.part_no, row.partNo).toUpperCase()
    const total = numberOrNull(row.total_price ?? row.totalPrice ?? row.quoteTotalAmount ?? row.quote_total_amount)
    const unit = numberOrNull(row.unit_price ?? row.unitPrice)
    const qty = numberOrNull(row.qty ?? row.quantity ?? row.order_qty ?? row.orderQty) || 1
    if (partNo && (total !== null || unit !== null)) quoteLineMap.set(partNo, total ?? unit * qty)
  })
  const parts = sourceRows.map((raw, index) => {
    const row = record(raw)
    const partNo = text(row.part_no, row.partNo, `零件${index + 1}`)
    return {
      key: `${partNo}:${index}`,
      partNo,
      partName: text(row.part_name, row.partName),
      spec: partSpec(row),
      processes: processesText(row.processes ?? row.processes_json ?? row.processesJson),
      qty: numberOrNull(row.order_qty ?? row.orderQty ?? row.qty ?? row.quantity),
      unit: text(row.unit, row.uom, '件'),
      statusLabel: partStatus(row, { ...owner, ...rawOrder }),
      referenceAmount: projectPriceMap.get(partNo.toUpperCase()) ?? null,
      supplierAmount: operationMode
        ? null
        : numberOrNull(row.total_price ?? row.totalPrice ?? row.quoteTotalAmount ?? row.quote_total_amount)
          ?? quoteLineMap.get(partNo.toUpperCase())
          ?? null
    }
  })
  const referenceFallback = Array.from(projectPriceMap.values()).reduce((sum, value) => sum + value, 0) || null
  const supplierFallback = numberOrNull(matchedQuote.quoteTotalAmount ?? matchedQuote.quote_total_amount)
    ?? numberOrNull(rawOrder.unit_price ?? rawOrder.unitPrice)
  return {
    orderNo: text(rawOrder.order_no, rawOrder.orderNo, owner.orderNo),
    projectNo: text(rawOrder.project_no, rawOrder.projectNo, owner.projectNo),
    processorName: text(rawOrder.supplier_name, rawOrder.supplierName, owner.supplierName, '待指定'),
    deliveryDate: text(rawOrder.delivery_date, rawOrder.deliveryDate, rawOrder.plan_delivery_date, owner.deliveryDate),
    statusLabel: resolveOutsourceStatusLabel({ ...owner, ...rawOrder }),
    parts,
    pricing: {
      referenceTotalAmount: numberOrNull(buyerQuote.referenceTotalAmount ?? buyerQuote.reference_total_amount) ?? referenceFallback,
      ourQuoteAmount: operationMode ? null : numberOrNull(buyerQuote.ourQuoteAmount ?? buyerQuote.our_quote_amount),
      supplierQuoteTotalAmount: operationMode
        ? null
        : numberOrNull(buyerQuote.supplierQuoteTotalAmount ?? buyerQuote.supplier_quote_total_amount) ?? supplierFallback,
      finalDealAmount: operationMode ? null : numberOrNull(buyerQuote.finalDealAmount ?? buyerQuote.final_deal_amount)
    }
  }
}

export function outsourceStatusTone(label = '') {
  const value = text(label)
  if (/(拒绝|取消|阻塞|异常)/.test(value)) return 'danger'
  if (/(待下单|待匹配|待处理|待发)/.test(value)) return 'warning'
  if (/(已交付|已发货|已下单|已接单|完成)/.test(value)) return 'success'
  return 'info'
}
