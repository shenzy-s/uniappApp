const ACTION_META = Object.freeze({
  manual: {
    title: '人工处理',
    description: '当前采购单需要人工介入处理。'
  },
  split: {
    title: '拆单处理',
    description: '当前采购申请还没有完成拆单。'
  },
  quote: {
    title: '报价处理',
    description: '查看供应商报价和报价状态。'
  },
  priceApproval: {
    title: '价格审批',
    description: '当前采购单等待价格审批处理。'
  },
  acceptance: {
    title: '供应商接单',
    description: '查看供应商接单状态。'
  },
  fulfillment: {
    title: '采购履约',
    description: '查看采购单发货、入库和图纸信息。'
  },
  readonly: {
    title: '采购单详情',
    description: '查看当前采购单的只读详情。'
  }
})

const ORDERED_KINDS = [
  'manual',
  'split',
  'quote',
  'priceApproval',
  'acceptance',
  'fulfillment'
]

function validKind(value) {
  return ORDERED_KINDS.includes(value) || value === 'readonly'
}

// Status meaning stays in the page's existing predicates. This helper owns only
// the single routing priority and the stable window metadata.
export function normalPurchaseOrderStatusKey(row = {}, context = {}) {
  void row
  const explicit = context.statusKey || context.kind
  if (validKind(explicit)) return explicit
  return ORDERED_KINDS.find((kind) => context[kind] === true) || 'readonly'
}

export function resolveNormalPurchaseOrderAction(row = {}, context = {}) {
  const kind = normalPurchaseOrderStatusKey(row, context)
  return {
    kind,
    ...ACTION_META[kind]
  }
}

export function normalPurchaseOrderActionMeta(kind = 'readonly') {
  return ACTION_META[kind] || ACTION_META.readonly
}
