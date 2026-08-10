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
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : 0
}

function defaultMoney(value) {
  return `¥${numeric(value).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`
}

function nodeTime(rawNodes, type) {
  const node = list(rawNodes).find((item) => text(record(item).type) === type)
  return record(node).createdAt ?? record(node).created_at
}

export function reconcileDocumentChainExceptions(context = {}, detail = {}) {
  const source = record(context)
  const row = record(detail)
  const ledgerId = Number(row.ledgerId ?? row.ledger_id)
  const rowPartNo = text(row.partNo, row.part_no)
  const rowMaterialCode = text(row.materialCode, row.material_code)
  const groups = list(source.exceptions || source.exceptionGroups || source.exception_groups)
  if (!groups.length) return list(row.exceptions).map(record)
  return groups
    .map(record)
    .flatMap((group) => {
      const groupLedgerId = Number(group.ledgerId ?? group.ledger_id)
      const groupMatchesLedger = Number.isFinite(ledgerId) && ledgerId > 0 && groupLedgerId === ledgerId
      return list(group.items)
        .map(record)
        .filter((item) => {
          if (groupMatchesLedger) return true
          if (groupLedgerId > 0) return false
          return Boolean(
            (rowPartNo && text(item.partNo, item.part_no) === rowPartNo)
            || (rowMaterialCode && text(item.materialCode, item.material_code) === rowMaterialCode)
          )
        })
    })
}

export function buildReconcileDocumentChain(
  detail = {},
  rawNodes = [],
  exceptions = [],
  { formatMoney = defaultMoney } = {}
) {
  const row = record(detail)
  const businessNodes = [
    {
      key: 'request',
      type: 'purchase_request',
      label: '采购申请',
      description: '业务需求已提交，作为本次采购的起点。',
      value: text(row.purchaseRequestNo, row.purchase_request_no),
      timeLabel: '申请时间'
    },
    {
      key: 'purchase',
      type: 'purchase_order',
      label: '采购下单',
      description: '采购订单已建立，用于确认采购内容与价格。',
      value: text(row.purchaseOrderNo, row.purchase_order_no),
      timeLabel: '下单时间'
    },
    {
      key: 'outsource',
      type: 'outsource_order',
      label: '委外任务',
      description: '委外加工任务已建立，用于跟踪加工交付。',
      value: text(row.outsourceOrderNo, row.outsource_order_no),
      timeLabel: '下单时间'
    },
    {
      key: 'delivery',
      type: 'delivery',
      label: '供应商发货',
      description: '供应商发货记录已关联到当前流水。',
      value: text(row.deliveryNo, row.delivery_no),
      timeLabel: '发货时间'
    },
    {
      key: 'inbound',
      type: 'inbound',
      label: '仓库入库',
      description: '仓库收货入库记录已关联到当前流水。',
      value: text(row.inboundNo, row.inbound_no),
      timeLabel: '入库时间'
    },
    {
      key: 'inspection',
      type: 'inspection',
      label: '品质检验',
      description: '品质检验记录已关联，可用于核对收货质量。',
      value: text(row.inspectionNo, row.inspection_no),
      timeLabel: '检验时间'
    },
    {
      key: 'return',
      type: 'return',
      label: '退货处理',
      description: '本批物料存在退货记录，对账时按业务规则扣减。',
      value: text(row.returnNo, row.return_no),
      timeLabel: '退货时间',
      tone: 'deduction',
      returnOffsetAmount: numeric(row.returnOffsetAmount ?? row.return_offset_amount)
    }
  ]
    .filter((item) => item.value)
    .map((item) => ({
      ...item,
      status: '已关联',
      tone: item.tone || 'linked',
      note: item.returnOffsetAmount > 0 ? `本次对账退货扣款 ${formatMoney(item.returnOffsetAmount)}` : '',
      occurredAt: nodeTime(rawNodes, item.type)
    }))

  const exceptionNodes = list(exceptions).map((raw, index) => {
    const item = record(raw)
    const type = text(item.type)
    const impactType = text(item.settlementImpactType, item.settlement_impact_type)
    const impactStatus = text(item.settlementImpactStatus, item.settlement_impact_status)
    const archiveStatus = text(item.archiveStatus, item.archive_status)
    const status = text(item.status)
    const decision = text(
      item.buyerConfirmedDecision,
      item.buyer_confirmed_decision,
      item.negotiationDecision,
      item.negotiation_decision,
      item.decision,
    ).toLowerCase()
    const amount = numeric(
      item.buyerConfirmedAmount
      ?? item.buyer_confirmed_amount
      ?? item.settlementAmount
      ?? item.settlement_amount
      ?? item.deductionAmount
      ?? item.deduction_amount
    )
    const deduction = decision === 'refund_return'
      || impactType === 'deduction'
      || ['supplier_refund', 'processor_refund'].includes(type)
    const decisionLabels = {
      refund_return: '退款/退货',
      supplement_price: '补价',
      replacement: '换货/补料',
      no_adjustment: '无需调整',
      partial_adjustment: '部分调整'
    }
    const label = decisionLabels[decision] || '品质异常处理'
    const archived = archiveStatus === 'archived'
    const completed = archived || status === 'closed'
    return {
      key: `exception-${text(item.id, index)}`,
      type: 'production_exception',
      label,
      description: text(
        item.handlingResult,
        item.handling_result,
        item.resolution,
        item.description,
        '异常处理事实已关联到当前流水。'
      ),
      value: text(
        item.relatedDocNo,
        item.related_doc_no,
        item.exceptionNo,
        item.exception_no,
        `异常记录 ${text(item.id, index + 1)}`
      ),
      status: archived ? '已归档' : (completed ? '已完成' : '处理中'),
      tone: deduction ? 'deduction' : 'exception',
      note: decision === 'supplement_price' && amount > 0
        ? `本次对账补价 ${formatMoney(amount)}`
        : decision === 'refund_return' && amount > 0
          ? `本次对账扣款 ${formatMoney(amount)}`
          : decision === 'replacement'
            ? '已确认换货/补料，不重复计入本次对账金额'
            : decision === 'no_adjustment' || impactType === 'none' || impactStatus === 'confirmed_no_adjustment'
              ? '已确认，不影响本次对账金额'
              : deduction && impactStatus === 'confirmed_to_reconcile' && amount > 0
                ? `本次对账扣款 ${formatMoney(amount)}`
                : '',
      timeLabel: archived ? '归档时间' : '处理时间',
      occurredAt: item.archivedAt ?? item.archived_at ?? item.createdAt ?? item.created_at
    }
  })

  const adjustmentNodes = list(row.adjustmentBreakdown ?? row.adjustment_breakdown)
    .map(record)
    .filter((item) => numeric(item.amount) > 0)
    .map((item, index) => ({
      key: `adjustment-${text(item.referenceNo, item.reference_no, index)}`,
      type: 'settlement_adjustment',
      label: text(item.label, '异常协商'),
      description: text(item.reason, '已确认计入本次对账'),
      value: text(item.referenceNo, item.reference_no, '关联调整记录'),
      status: '已确认',
      tone: 'deduction',
      note: `本次对账扣款 ${formatMoney(item.amount)}`,
      timeLabel: '处理时间',
      occurredAt: item.createdAt ?? item.created_at
    }))
  return [...businessNodes, ...exceptionNodes, ...adjustmentNodes]
}

export function reconcileDocumentChainNodeTitle(node = {}) {
  const source = record(node)
  return text(
    source.label,
    source.nodeName,
    source.node_name,
    source.documentTypeLabel,
    source.document_type_label,
    source.type,
    '单据节点'
  )
}

export function reconcileDocumentChainNodeNo(node = {}) {
  const source = record(node)
  return text(
    source.value,
    source.no,
    source.documentNo,
    source.document_no,
    source.businessNo,
    source.business_no,
    source.referenceNo,
    source.reference_no,
    '-'
  )
}

export function reconcileDocumentChainNodeStatus(node = {}) {
  const source = record(node)
  return text(source.statusLabel, source.status_label, source.status, '已关联')
}

export function reconcileDocumentChainNodeTime(node = {}) {
  const source = record(node)
  const value = text(
    source.occurredAt,
    source.occurred_at,
    source.occurTime,
    source.occur_time,
    source.createdAt,
    source.created_at,
    source.updatedAt,
    source.updated_at
  )
  if (!value) return `${text(source.timeLabel, '业务时间')} · 时间未记录`
  const normalized = value.replace('T', ' ').replace(/Z$/, '')
  return `${text(source.timeLabel, '业务时间')} · ${normalized.length >= 16 ? normalized.slice(0, 16) : normalized}`
}
